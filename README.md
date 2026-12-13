# SPENSADA HUB

**Official Design & Publication Center — SMP Negeri 1 Dawe Kudus (_PRIMA_)**
_Simple for Teachers. Powerful for Admins. Consistent for the School._

SPENSADA HUB adalah portal internal resmi SMP Negeri 1 Dawe Kudus untuk mengelola katalog template Canva sekolah, Brand Guidelines, kalender kegiatan tahunan (Juli–Juni), kebutuhan desain, penugasan PIC guru, serta monitoring progres publikasi.

> **Prinsip Utama:**
> **SPENSADA HUB = Management + Discovery** | **Canva = Creation + Editing**

---

## Arsitektur 100% Serverless Cloudflare (Tanpa VPS)

Aplikasi dirancang berjalan penuh secara _native_ di **Cloudflare Workers (`workerd`)** dan **Cloudflare Free Plan** tanpa VPS maupun dependensi binary Node.js:

- **Frontend**: React 19 + Vite + Tailwind CSS v4 (100% Light Mode _Clean Institutional Navy & Slate_, Installable PWA), disajikan gratis melalui **Cloudflare Workers Static Assets** (`not_found_handling: "single-page-application"`).
- **Backend API**: Hono.js + Hono RPC (`hc<AppType>`) + Zod v4 (`run_worker_first: ["/api/*"]`).
- **Database**: **Cloudflare D1** (SQLite + **FTS5** full-text search) + **Drizzle ORM** dengan 23 tabel relasional & migrasi terversi di `drizzle/`.
- **Object Storage (S3-Compatible)**: **Cloudflare R2** private bucket:
  - Kompresi preview otomatis di browser Admin menjadi 2 varian WebP (`thumb` & `full`, rasio asli utuh).
  - Upload via **S3 Presigned PUT URL (`aws4fetch`)** saat kredensial R2 diset, atau fallback otomatis lewat Worker R2 binding (`env.BUCKET`) saat pengembangan lokal.
  - Akses baca gambar diproteksi login + `ETag` (`304 Not Modified`) + `Cache-Control: private, immutable`.
  - Kebijakan ketat: Preview template **tidak dapat diunduh**, sedangkan aset Brand Kit resmi (Logo SVG/PNG) mendukung unduhan + sanitasi SVG anti-XSS.
- **Keamanan & Zona Waktu**: WebCrypto PBKDF2-SHA256 (35.000 iterasi, `< 3 ms` CPU), cookie sesi `HttpOnly; SameSite=Lax`, rate limit login IP, dukungan opsional Google OAuth (whitelist email) & Cloudflare Turnstile, serta seluruh kalkulasi deadline & Cron dikunci ke **`Asia/Jakarta` (WIB)**.
- **Cron Otomatis (`0 0 * * *` UTC = `07:00 WIB`)**: Pengingat H-3 / H-1 / Terlambat, pembersihan upload R2 gantung (`> 24 jam`), dan rotasi audit log (`> 365 hari`).

---

## Pengembangan Lokal (`workerd`)

1. Instal dependensi & generate tipe runtime Cloudflare:

   ```bash
   pnpm install
   pnpm run cf-typegen
   ```
2. Terapkan migrasi D1 lokal:

   ```bash
   pnpm run db:migrate:local
   ```
3. (Opsional) Salin `.dev.vars.example` menjadi `.dev.vars` jika ingin menguji Google OAuth atau Turnstile lokal.
4. Jalankan server pengembangan (`Vite + @cloudflare/vite-plugin` di runtime `workerd` asli):

   ```bash
   pnpm run dev
   ```
5. Buka `http://localhost:5173`. Karena database masih kosong, Anda akan langsung diarahkan ke wizard **`/setup`** sekali pakai untuk membuat akun **Super Admin** pertama sekaligus mengisi data awal SMP Negeri 1 Dawe TA 2026/2027.

---

## Pengujian & Quality Gate

```bash
pnpm run typecheck   # TypeScript strict check (client, server, shared, tests)
pnpm run lint        # Biome lint & formatting check
pnpm run test        # Integration tests di workerd asli (@cloudflare/vitest-pool-workers)
pnpm run build       # Build Static Assets + Worker bundle ke dist/
```

---

## Deployment Otomatis ke Cloudflare Workers (100% Tanpa Terminal Lokal)

Anda tidak perlu menjalankan perintah apa pun secara lokal — cukup lakukan lewat browser:

1. **Aktifkan Layanan Dasar di Cloudflare Dashboard** (sekali saja):
   - Buka menu **Workers & Pages** dan pastikan subdomain gratis `*.workers.dev` sudah aktif.
   - Buka menu **R2 Object Storage** dan klik **Activate / Get Started (Free Plan)** agar bucket R2 otomatis dapat dibuat via API.
2. **Buat API Token & Ambil Account ID di Browser**:
   - **Account ID**: salin dari **Workers & Pages → Overview** (panel kanan _Account ID_).
   - **API Token**: buka **My Profile → API Tokens → Create Token → Use template "Edit Cloudflare Workers"**, lalu pada bagian **Permissions** tambahkan:
     - `Account` | `Workers Scripts` | `Edit`
     - `Account` | `Account Settings` | `Read`
     - `Account` | **`D1`** | **`Edit`**
     - `Account` | **`Workers R2 Storage`** | **`Edit`**
3. **Tambahkan 2 GitHub Repository Secrets** (`Settings → Secrets and variables → Actions → New repository secret`):
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
4. **Deploy Otomatis**:
   - Setiap push ke `main` (atau klik manual **Actions → Deploy to Cloudflare Workers → Run workflow**) akan otomatis:
     1. Menjalankan typecheck, lint, test di `workerd`, dan build,
     2. Membuat D1 (`spensadahub-db`) & R2 (`spensadahub-assets`) jika belum ada (`scripts/provision-cf.mjs --skip-migrate`),
     3. Menerapkan migrasi D1 remote,
     4. Men-deploy Worker + React SPA dengan `--keep-vars`.
5. **Pengaturan Opsional di Dashboard Cloudflare**:
   - Untuk mengaktifkan **Google OAuth**, **Cloudflare Turnstile**, atau **S3 Presigned R2**, tambahkan secret/variable langsung dari **Cloudflare Dashboard → Workers & Pages → spensadahub → Settings → Variables and Secrets** (daftar lengkap variabel tersedia di `.dev.vars.example`). Karena deploy memakai `--keep-vars`, pengaturan di dashboard tidak akan tertimpa.
   - _(Opsi CLI lokal)_ Jika sewaktu-waktu ingin provisioning langsung dari terminal lokal, jalankan `pnpm exec wrangler login && pnpm run cf:provision`.
