# SPENSADA HUB

**Official Design & Publication Center — SMP Negeri 1 Dawe Kudus (_PRIMA_)**
_Simple for Teachers. Powerful for Admins. Consistent for the School._

SPENSADA HUB is the official internal portal of SMP Negeri 1 Dawe Kudus for managing the school's Canva template catalog, Brand Guidelines, annual academic event calendar (July–June), design checklists, teacher PIC assignments, and publication progress tracking.

> **Core Principle:**
> **SPENSADA HUB = Management + Discovery** | **Canva = Creation + Editing**

---

## 100% Serverless Cloudflare Architecture (Zero VPS)

Built to run natively on **Cloudflare Workers (`workerd`)** and the **Cloudflare Free Plan** with no VPS or Node.js runtime dependencies:

- **Frontend**: React 19 + Vite + Tailwind CSS v4 (strict monochrome black-and-white enterprise console design, installable PWA), served via **Cloudflare Workers Static Assets** (`not_found_handling: "single-page-application"`).
- **Backend API**: Hono.js + Hono RPC (`hc<AppType>`) + Zod v4 (`run_worker_first: ["/api/*"]`).
- **Database**: **Cloudflare D1** (SQLite + **FTS5** full-text search) + **Drizzle ORM** with versioned SQL migrations in `drizzle/`.
- **Object Storage (S3-Compatible)**: **Cloudflare R2** private bucket:
  - Automatic client-side preview compression into 2 WebP variants (`thumb` & `full`, original aspect ratio preserved).
  - Direct upload via **S3 Presigned PUT URL (`aws4fetch`)** when R2 S3 credentials are set, or seamless fallback through the Worker R2 binding (`env.BUCKET`).
  - Image reads are session-protected with `ETag` (`304 Not Modified`) and `Cache-Control: private, immutable`.
  - Strict asset policy: Template previews **cannot be downloaded** as files, while official Brand Kit assets (SVG/PNG logos) support sanitized downloads with anti-XSS SVG scrubbing.
- **Security & Timezone**: WebCrypto PBKDF2-SHA256 (`35,000` iterations, `< 3 ms` CPU), `HttpOnly; SameSite=Lax` session cookies, IP login rate-limiting, optional Google OAuth (email whitelist) & Cloudflare Turnstile, with all deadlines and Cron jobs pinned to **`Asia/Jakarta` (WIB)**.
- **Scheduled Cron (`0 0 * * *` UTC = `07:00 WIB`)**: Daily D-3 / D-1 / Overdue reminders, orphan pending R2 cleanup (`> 24h`), and audit log rotation (`> 365 days`).

---

## Local Development (`workerd`)

1. Install dependencies and generate Cloudflare runtime types:

   ```bash
   pnpm install
   pnpm run cf-typegen
   ```
2. Apply local D1 migrations:

   ```bash
   pnpm run db:migrate:local
   ```
3. (Optional) Copy `.dev.vars.example` to `.dev.vars` to test Google OAuth or Turnstile locally.
4. Start the local dev server (`Vite + @cloudflare/vite-plugin` in native `workerd`):

   ```bash
   pnpm run dev
   ```
5. Open `http://localhost:5173`. On an empty database, you will be redirected to the one-time **`/setup`** wizard to create the first **Super Admin** account and seed SMP Negeri 1 Dawe AY 2026/2027 data.

---

## Verification & Quality Gates

```bash
pnpm run typecheck   # Strict TypeScript check (client, server, shared, tests)
pnpm run lint        # Biome lint & formatting check
pnpm run test        # Full-stack integration tests in native workerd (@cloudflare/vitest-pool-workers)
pnpm run build       # Build Static Assets + Worker bundle into dist/
```

---

## Automated Cloudflare Workers Deployment (Zero Local CLI Needed)

You never need to run deployment commands locally — configure once in your browser:

1. **Enable Base Services in Cloudflare Dashboard** (one-time):
   - Open **Workers & Pages** and make sure your `*.workers.dev` subdomain is active.
   - Open **R2 Object Storage** and click **Activate / Get Started (Free Plan)** so R2 buckets can be provisioned via API.
2. **Create an API Token & Copy Account ID**:
   - **Account ID**: copy from **Workers & Pages → Overview** (_Account ID_ sidebar).
   - **API Token**: open **My Profile → API Tokens → Create Token → Use template "Edit Cloudflare Workers"**, and ensure **Permissions** include:
     - `Account` | `Workers Scripts` | `Edit`
     - `Account` | `Account Settings` | `Read`
     - `Account` | **`D1`** | **`Edit`**
     - `Account` | **`Workers R2 Storage`** | **`Edit`**
3. **Add 2 GitHub Repository Secrets** (`Settings → Secrets and variables → Actions → New repository secret`):
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
4. **Automatic Deploy**:
   - Every push to `main` (or manual **Actions → Deploy to Cloudflare Workers → Run workflow**) automatically:
     1. Runs typecheck, lint, `workerd` integration tests, and production build,
     2. Provisions D1 (`spensadahub-db`) & R2 (`spensadahub-assets`) if missing (`scripts/provision-cf.mjs --skip-migrate`),
     3. Applies remote D1 migrations,
     4. Deploys the Worker + React SPA with `--keep-vars`.
5. **Optional Dashboard Secrets**:
   - To enable **Google OAuth**, **Cloudflare Turnstile**, or **S3 Presigned R2**, add environment variables/secrets under **Cloudflare Dashboard → Workers & Pages → spensadahub → Settings → Variables and Secrets** (see `.dev.vars.example`). Using `--keep-vars` ensures dashboard secrets are never overwritten.
   - _(Optional CLI)_ To provision directly from a local terminal, run `pnpm exec wrangler login && pnpm run cf:provision`.
