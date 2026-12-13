#!/usr/bin/env node
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const wranglerPath = path.join(root, "wrangler.jsonc");
const dryRun = process.argv.includes("--dry-run");

function run(cmd) {
  console.log(`\n> ${cmd}`);
  if (dryRun) return "";
  return execSync(cmd, { cwd: root, encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] });
}

console.log("=== SPENSADA HUB — Cloudflare Workers Provisioning Helper ===");
console.log(dryRun ? "Mode: DRY RUN (tidak mengubah akun Cloudflare)" : "Mode: LIVE PROVISIONING");

// 1. Create or reuse D1 Database
let dbId = "";
if (!dryRun) {
  try {
    const out = run("pnpm exec wrangler d1 create spensadahub-db");
    const match =
      out.match(/"database_id"\s*:\s*"([0-9a-f-]{36})"/i) ??
      out.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i);
    if (match?.[1]) dbId = match[1];
  } catch {
    console.log("Database spensadahub-db mungkin sudah ada. Memeriksa daftar D1...");
    const listOut = run("pnpm exec wrangler d1 list --json");
    const parsed = JSON.parse(listOut);
    const found = Array.isArray(parsed) ? parsed.find((d) => d.name === "spensadahub-db") : null;
    if (found?.uuid) dbId = found.uuid;
  }

  if (dbId) {
    const content = fs.readFileSync(wranglerPath, "utf8");
    const updated = content.replace(/"database_id"\s*:\s*"[^"]+"/, `"database_id": "${dbId}"`);
    fs.writeFileSync(wranglerPath, updated, "utf8");
    console.log(`Updated database_id in wrangler.jsonc -> ${dbId}`);
  } else {
    console.warn(
      "Peringatan: Tidak berhasil membaca database_id otomatis. Periksa wrangler.jsonc.",
    );
  }
} else {
  run("pnpm exec wrangler d1 create spensadahub-db");
}

// 2. Create R2 Bucket
if (!dryRun) {
  try {
    run("pnpm exec wrangler r2 bucket create spensadahub-assets");
  } catch {
    console.log("Bucket R2 spensadahub-assets kemungkinan sudah ada (melanjutkan).");
  }
} else {
  run("pnpm exec wrangler r2 bucket create spensadahub-assets");
}

// 3. Apply Remote D1 Migrations
run("pnpm exec wrangler d1 migrations apply spensadahub-db --remote");

console.log(`
=== Langkah Selanjutnya untuk Deploy & CI/CD GitHub ===
1. Set secret minimal di Cloudflare Workers (opsional jika ingin Login Google / S3 Presigned R2):
   - pnpm exec wrangler secret put SESSION_SECRET
   - pnpm exec wrangler secret put INITIAL_ADMIN_EMAIL
   - pnpm exec wrangler secret put GOOGLE_CLIENT_ID
   - pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET
   - pnpm exec wrangler secret put R2_ACCOUNT_ID
   - pnpm exec wrangler secret put R2_ACCESS_KEY_ID
   - pnpm exec wrangler secret put R2_SECRET_ACCESS_KEY

2. Tambahkan GitHub Repository Secrets (Settings -> Secrets and variables -> Actions):
   - CLOUDFLARE_API_TOKEN  (izin Edit Cloudflare Workers + D1 + R2)
   - CLOUDFLARE_ACCOUNT_ID

3. Push ke branch 'main' untuk auto-migrate D1 & auto-deploy ke Cloudflare Workers!
`);
