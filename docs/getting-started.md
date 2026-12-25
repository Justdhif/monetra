# Getting Started

Dokumen ini menjelaskan cara menyiapkan Monetra untuk pengembangan lokal.

## Prerequisites

- Node.js 20.9 atau lebih baru
- npm
- Database PostgreSQL yang dikelola oleh Neon
- URL dan credential Neon Auth/Better Auth

## Installation

```powershell
npm install
Copy-Item .env.example .env.local
```

Jangan commit `.env.local` atau credential apa pun.

## Environment Variables

Lengkapi variabel minimum berikut:

| Variable | Required | Kegunaan |
| --- | --- | --- |
| `DATABASE_URL` | Ya | Koneksi Neon PostgreSQL untuk aplikasi dan Drizzle |
| `BETTER_AUTH_SECRET` | Ya | Secret auth dengan panjang minimum 32 karakter |
| `BETTER_AUTH_URL` | Ya | Base URL layanan Neon Auth/Better Auth |
| `BETTER_AUTH_JWKS_URL` | Opsional | Endpoint JWKS auth |
| `NEXT_PUBLIC_APP_URL` | Opsional | URL aplikasi yang digunakan untuk referensi public |

Untuk lampiran, konfigurasi S3-compatible/Neon Object Storage menggunakan:

- `AWS_ENDPOINT_URL_S3`
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `NEON_STORAGE_BUCKET`
- `NEON_PRIVATE_STORAGE_BUCKET`
- `NEON_PUBLIC_STORAGE_BUCKET`

Untuk WhatsApp, lihat [WhatsApp Cloud API Setup](./whatsapp-cloud-api-setup.md).

## Database Setup

Schema source berada di `src/infrastructure/database/schema/`. Setelah mengubah schema, jalankan Drizzle Kit:

```powershell
npm run db:generate
npm run db:migrate
```

Tinjau SQL yang dihasilkan di folder `drizzle/` sebelum migration diterapkan. Jangan membuat atau mengubah migration secara manual.

## Development Server

```powershell
npm run dev
```

Buka `http://localhost:3000`. Tanpa sesi, route aplikasi yang dilindungi akan mengarah ke `http://localhost:3000/landing-page`. Halaman login tersedia di `http://localhost:3000/login`.

## Available Commands

| Command | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan server development |
| `npm test` | Menjalankan Node test suite |
| `npm run lint` | Menjalankan ESLint |
| `npm run typecheck` | Memeriksa TypeScript tanpa emit |
| `npm run build` | Membuat production build |
| `npm run start` | Menjalankan production build |
| `npm run db:generate` | Membuat migration Drizzle |
| `npm run db:migrate` | Menjalankan migration Drizzle |
