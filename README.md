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

## Deployment ke Cloudflare Workers & CI/CD GitHub

1. Jalankan skrip provisioning (membutuhkan login `wrangler login` sekali):

   ```bash
   pnpm run cf:provision
   ```

   Skrip akan membuat D1 database `spensadahub-db`, R2 bucket `spensadahub-assets`, memperbarui `database_id` di `wrangler.jsonc`, dan menerapkan migrasi SQL remote.
2. Tambahkan **GitHub Repository Secrets** pada _Settings → Secrets and variables → Actions_:
   - `CLOUDFLARE_API_TOKEN` (izin _Edit Cloudflare Workers_, _D1 Edit_, _Workers R2 Storage Edit_)
   - `CLOUDFLARE_ACCOUNT_ID`
3. Untuk mengaktifkan **S3 Presigned URL R2**, **Google OAuth**, **Cloudflare Turnstile**, atau **Custom Subdomain** (`hub.smp1dawekudus.sch.id`), set secrets di Cloudflare Workers via `pnpm exec wrangler secret put <NAMA_SECRET>` (lihat daftar di `.dev.vars.example`) dan atur CORS bucket R2 agar mengizinkan origin domain sekolah untuk metode `PUT`.
4. Setiap Pull Request otomatis diverifikasi oleh `.github/workflows/ci.yml`, dan setiap push ke `main` otomatis menerapkan migrasi D1 remote serta men-deploy ke Cloudflare Workers via `.github/workflows/deploy.yml`.
