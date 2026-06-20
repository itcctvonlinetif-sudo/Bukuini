# bukuini

Platform media sosial seperti Facebook untuk pengguna Indonesia, dengan warna dasar orange, chat real-time, dan tampilan modern.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — jalankan API server (port 8080)
- `pnpm --filter @workspace/bukuini run dev` — jalankan frontend (port 26084)
- `pnpm run typecheck` — typecheck semua package
- `pnpm run build` — typecheck + build semua package
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks dan Zod schemas dari OpenAPI spec
- `pnpm --filter @workspace/db run push` — push perubahan schema DB (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + TailwindCSS + shadcn/ui + Wouter
- API: Express 5
- Auth: Clerk (email dengan verifikasi)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (dari OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — Sumber kebenaran untuk semua kontrak API
- `lib/db/src/schema/` — Skema database Drizzle
- `artifacts/api-server/src/routes/` — Route handler Express
- `artifacts/api-server/src/middlewares/` — Clerk auth middleware
- `artifacts/bukuini/src/` — Frontend React app

## Architecture decisions

- Clerk Auth untuk autentikasi email dengan verifikasi (SMS/HP belum didukung Clerk)
- JIT (Just-In-Time) user provisioning: user dibuat di DB lokal saat pertama kali login via Clerk
- Polling 2 detik untuk chat real-time (bisa ditingkatkan ke WebSocket di masa depan)
- OpenAPI-first: spec di `lib/api-spec/openapi.yaml` adalah sumber kebenaran, generate hooks dan Zod schemas

## Product

- Landing page untuk pengguna baru (bahasa Indonesia)
- Registrasi & login via email dengan verifikasi (Clerk Auth)
- Feed berita dari postingan teman
- Buat postingan teks/foto, like, komentar
- Sistem pertemanan: kirim/terima/tolak request
- Chat langsung antar pengguna (polling real-time)
- Halaman profil dengan foto cover, bio, statistik
- Notifikasi: like, komentar, permintaan teman

## User preferences

- Warna dasar: orange (#f97316)
- Bahasa UI: Indonesia
- Desain mirip Facebook namun lebih hangat dan personal

## Setup Lokal Ubuntu (Non-Replit)

Jalankan sekali setelah clone dari git:

```bash
# 1. Salin template env dan isi nilainya
cp .env.example .env
nano .env   # atau editor lainnya

# 2. Jalankan setup otomatis
chmod +x setup-local.sh && ./setup-local.sh
```

Yang perlu diisi di `.env`:
- `DATABASE_URL` — koneksi PostgreSQL lokal (`postgresql://user:pass@localhost:5432/bukuini`)
- `CLERK_SECRET_KEY` + `CLERK_PUBLISHABLE_KEY` + `VITE_CLERK_PUBLISHABLE_KEY` — dari https://clerk.com → buat akun & aplikasi baru → Dashboard → API Keys

Cara jalankan setelah setup:

```bash
# Terminal 1 — API server
PORT=8080 node --enable-source-maps artifacts/api-server/dist/index.mjs

# Terminal 2 — Frontend dev
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/bukuini run dev

# Atau pakai PM2 (production):
npm install -g pm2
pm2 start ecosystem.config.cjs
pm2 save && pm2 startup   # auto-start saat reboot
```

Persiapan PostgreSQL di Ubuntu:
```bash
sudo apt-get install postgresql postgresql-client
sudo -u postgres createuser --interactive   # buat user
sudo -u postgres createdb bukuini           # buat database
```

## Gotchas

- Jangan jalankan `pnpm dev` di root workspace — gunakan `--filter` per package
- Setelah mengubah `lib/api-spec/openapi.yaml`, selalu jalankan `codegen` sebelum menggunakan tipe baru
- SMS/nomor HP tidak didukung Clerk — hanya email dengan verifikasi
- Clerk development keys (pk_test_...) tidak cocok untuk production; di Replit, publish app otomatis pakai live keys; di Ubuntu lokal, pakai keys dari clerk.com
- Jangan commit file `.env` ke git — sudah di-ignore di `.gitignore`

## Pointers

- Lihat skill `pnpm-workspace` untuk struktur workspace, TypeScript setup, dan detail package
- Lihat skill `clerk-auth` untuk konfigurasi dan troubleshooting Clerk Auth
