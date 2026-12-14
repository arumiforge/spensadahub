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
console.log(dryRun ? "Mode: DRY RUN (no Cloudflare account changes)" : "Mode: LIVE PROVISIONING");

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
      console.log(`D1 database '${DB_NAME}' already exists (uuid: ${dbId}).`);
    }
  } catch (err) {
    console.warn(`Warning while listing existing D1 databases: ${err.message}`);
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
          "\nFailed to resolve D1 database_id. Ensure CLOUDFLARE_API_TOKEN has Account -> D1 -> Edit permission.",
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
      "\nFailed to resolve D1 database_id. Ensure CLOUDFLARE_API_TOKEN has Account -> D1 -> Edit permission.",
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
    console.log(`R2 bucket '${BUCKET_NAME}' already exists (reusing).`);
  } catch {
    bucketExists = false;
  }

  if (!bucketExists) {
    try {
      runCapture(
        `pnpm exec wrangler r2 bucket create ${BUCKET_NAME} --location apac --update-config=false`,
      );
      console.log(`Created R2 bucket '${BUCKET_NAME}'.`);
    } catch (err) {
      const combined = String(err?.combinedOutput ?? err?.message ?? "");
      if (/10004|already exists/i.test(combined)) {
        console.log(`R2 bucket '${BUCKET_NAME}' already exists (continuing).`);
      } else if (/10042|enable r2|subscription/i.test(combined)) {
        console.error(
          "\nR2 is not enabled on this Cloudflare account yet. Open Cloudflare Dashboard -> R2 Object Storage -> enable the R2 Free Plan (10 GB/month free) once in your browser, then click Re-run jobs in GitHub Actions.",
        );
        process.exit(1);
      } else {
        console.error(`\nFailed to create R2 bucket '${BUCKET_NAME}':\n${combined}`);
        console.error(
          "Ensure CLOUDFLARE_API_TOKEN has Account -> Workers R2 Storage -> Edit permission.",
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
  console.log("\nSkipping remote D1 migrations (--skip-migrate).");
}

console.log(`
=== Next Steps for GitHub CI/CD & Deployment ===
1. Add 2 GitHub Repository Secrets (Settings -> Secrets and variables -> Actions):
   - CLOUDFLARE_API_TOKEN  (Workers Scripts Edit + D1 Edit + Workers R2 Storage Edit + Account Settings Read)
   - CLOUDFLARE_ACCOUNT_ID

2. Push to 'main' or trigger "Deploy to Cloudflare Workers" -> Run workflow!
   (Optional in Cloudflare Dashboard Worker -> Variables and Secrets for Google OAuth / S3 Presigned R2: see .dev.vars.example)
`);
