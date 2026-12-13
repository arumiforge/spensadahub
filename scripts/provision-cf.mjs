#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const wranglerPath = path.join(root, "wrangler.jsonc");
const dryRun = process.argv.includes("--dry-run");
const skipMigrate = process.argv.includes("--skip-migrate");

const DB_NAME = "spensadahub-db";
const BUCKET_NAME = "spensadahub-assets";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const cfEnv = {
  ...process.env,
  CI: "true",
  WRANGLER_SEND_METRICS: "false",
};

function runCapture(cmd, { quiet = false } = {}) {
  console.log(`\n> ${cmd}`);
  if (dryRun) return "";
  try {
    const out = execSync(cmd, {
      cwd: root,
      encoding: "utf8",
      env: cfEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (!quiet && out?.trim()) {
      process.stdout.write(out);
    }
    return out;
  } catch (err) {
    const stdout = typeof err?.stdout === "string" ? err.stdout : String(err?.stdout ?? "");
    const stderr = typeof err?.stderr === "string" ? err.stderr : String(err?.stderr ?? "");
    if (!quiet) {
      if (stdout.trim()) process.stdout.write(stdout);
      if (stderr.trim()) process.stderr.write(stderr);
    }
    const wrapped = new Error(`${err?.message ?? "Command failed"}\n${stdout}\n${stderr}`);
    wrapped.combinedOutput = `${stdout}\n${stderr}\n${err?.message ?? ""}`;
    throw wrapped;
  }
}

function runInherited(cmd) {
  console.log(`\n> ${cmd}`);
  if (dryRun) return;
  execSync(cmd, {
    cwd: root,
    encoding: "utf8",
    env: cfEnv,
    stdio: "inherit",
  });
}

function parseD1UuidFromJson(rawJson) {
  try {
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return "";
    const found = parsed.find((d) => d?.name === DB_NAME);
    return typeof found?.uuid === "string" ? found.uuid.trim() : "";
  } catch {
    return "";
  }
}

function parseD1UuidFromText(text) {
  const match =
    text.match(/"database_id"\s*:\s*"([0-9a-f-]{36})"/i) ??
    text.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
  return match?.[1]?.trim() ?? "";
}

console.log("=== SPENSADA HUB — Cloudflare Workers Provisioning Helper ===");
console.log(dryRun ? "Mode: DRY RUN (tidak mengubah akun Cloudflare)" : "Mode: LIVE PROVISIONING");

// 1. D1 Auto-Provision (spensadahub-db)
let dbId = "";
if (dryRun) {
  runCapture("pnpm exec wrangler d1 list --json");
  runCapture(`pnpm exec wrangler d1 create ${DB_NAME} --location apac --update-config=false`);
} else {
  try {
    const listOut = runCapture("pnpm exec wrangler d1 list --json", { quiet: true });
    dbId = parseD1UuidFromJson(listOut);
    if (dbId) {
      console.log(`Database D1 '${DB_NAME}' sudah ada (uuid: ${dbId}).`);
    }
  } catch (err) {
    console.warn(`Peringatan saat membaca daftar D1 awal: ${err.message}`);
  }

  if (!dbId) {
    try {
      const createOut = runCapture(
        `pnpm exec wrangler d1 create ${DB_NAME} --location apac --update-config=false`,
      );
      dbId = parseD1UuidFromText(createOut);
    } catch (err) {
      const combined = String(err?.combinedOutput ?? err?.message ?? "");
      if (!/already exists|7406/i.test(combined)) {
        console.error(
          "\nGagal mendapatkan database_id D1. Pastikan CLOUDFLARE_API_TOKEN memiliki izin Account -> D1 -> Edit.",
        );
        process.exit(1);
      }
    }

    if (!dbId) {
      try {
        const listOutAfter = runCapture("pnpm exec wrangler d1 list --json", { quiet: true });
        dbId = parseD1UuidFromJson(listOutAfter);
      } catch {
        // handled by validation below
      }
    }
  }

  if (!UUID_REGEX.test(dbId)) {
    console.error(
      "\nGagal mendapatkan database_id D1. Pastikan CLOUDFLARE_API_TOKEN memiliki izin Account -> D1 -> Edit.",
    );
    process.exit(1);
  }

  const content = fs.readFileSync(wranglerPath, "utf8");
  const updated = content.replace(/"database_id"\s*:\s*"[^"]+"/, `"database_id": "${dbId}"`);
  fs.writeFileSync(wranglerPath, updated, "utf8");
  console.log(`Updated database_id in wrangler.jsonc -> ${dbId}`);
}

// 2. R2 Auto-Provision (spensadahub-assets)
if (dryRun) {
  runCapture(`pnpm exec wrangler r2 bucket info ${BUCKET_NAME}`);
  runCapture(
    `pnpm exec wrangler r2 bucket create ${BUCKET_NAME} --location apac --update-config=false`,
  );
} else {
  let bucketExists = false;
  try {
    runCapture(`pnpm exec wrangler r2 bucket info ${BUCKET_NAME}`, { quiet: true });
    bucketExists = true;
    console.log(`Bucket R2 '${BUCKET_NAME}' sudah ada (digunakan kembali).`);
  } catch {
    bucketExists = false;
  }

  if (!bucketExists) {
    try {
      runCapture(
        `pnpm exec wrangler r2 bucket create ${BUCKET_NAME} --location apac --update-config=false`,
      );
      console.log(`Bucket R2 '${BUCKET_NAME}' berhasil dibuat.`);
    } catch (err) {
      const combined = String(err?.combinedOutput ?? err?.message ?? "");
      if (/10004|already exists/i.test(combined)) {
        console.log(`Bucket R2 '${BUCKET_NAME}' sudah ada (melanjutkan).`);
      } else if (/10042|enable r2|subscription/i.test(combined)) {
        console.error(
          "\nR2 belum diaktifkan di akun Cloudflare. Buka Cloudflare Dashboard -> R2 Object Storage -> aktifkan R2 Free Plan (gratis 10 GB/bulan) satu kali di browser, lalu klik Re-run jobs di GitHub Actions.",
        );
        process.exit(1);
      } else {
        console.error(`\nGagal membuat bucket R2 '${BUCKET_NAME}':\n${combined}`);
        console.error(
          "Pastikan CLOUDFLARE_API_TOKEN memiliki izin Account -> Workers R2 Storage -> Edit.",
        );
        process.exit(1);
      }
    }
  }
}

// 3. Apply Remote D1 Migrations
if (!skipMigrate) {
  runInherited(`pnpm exec wrangler d1 migrations apply ${DB_NAME} --remote`);
} else {
  console.log("\nMelewati migrasi D1 jarak jauh (--skip-migrate).");
}

console.log(`
=== Langkah Selanjutnya untuk Deploy & CI/CD GitHub ===
1. Tambahkan 2 GitHub Repository Secrets (Settings -> Secrets and variables -> Actions):
   - CLOUDFLARE_API_TOKEN  (izin Workers Scripts Edit + D1 Edit + Workers R2 Storage Edit + Account Settings Read)
   - CLOUDFLARE_ACCOUNT_ID

2. Push ke branch 'main' atau jalankan workflow "Deploy to Cloudflare Workers" -> Run workflow!
   (Opsional di Cloudflare Dashboard Worker -> Variables and Secrets jika ingin mengaktifkan Google OAuth / S3 Presigned R2: lihat .dev.vars.example)
`);
