# Monetra

Monetra adalah Progressive Web App untuk mengelola keuangan pribadi. Aplikasi ini memusatkan pencatatan pemasukan, pengeluaran, transfer, saldo akun, anggaran, laporan, dan integrasi WhatsApp dalam satu workspace yang privat dan responsif.

## Documentation

Gunakan dokumentasi berikut sebagai sumber referensi pengembangan dan operasional:

| Dokumen | Tujuan |
| --- | --- |
| [Getting Started](./docs/getting-started.md) | Persyaratan, instalasi, konfigurasi, dan menjalankan Monetra secara lokal |
| [Architecture](./docs/architecture.md) | Lapisan aplikasi, struktur folder, alur dependency, dan pola implementasi |
| [Database](./docs/database.md) | Schema Drizzle, migration, perhitungan saldo, dan aturan integritas data |
| [Development](./docs/development.md) | Perintah proyek, testing, quality checks, dan konvensi pengembangan |
| [Feature Overview](./docs/feature-overview.md) | Fitur produk, navigasi, PWA, keamanan, dan status cakupan saat ini |
| [WhatsApp Cloud API](./docs/whatsapp-cloud-api-setup.md) | Konfigurasi Meta, webhook, environment variables, dan pengujian lokal |
| [Product Requirements](./PRD.md) | Visi produk, kebutuhan fungsional, roadmap, dan acceptance criteria |

## Tech Stack

- Next.js App Router dan React
- TypeScript
- Tailwind CSS dan shadcn/ui
- Neon PostgreSQL
- Drizzle ORM dan Drizzle Kit
- Better Auth melalui Neon Auth
- Neon Object Storage untuk lampiran
- Progressive Web App dengan service worker
- WhatsApp Cloud API

## Core Features

- Dashboard saldo dan ringkasan arus kas
- Akun keuangan, kategori, pemasukan, pengeluaran, dan transfer
- Koreksi saldo serta riwayat transaksi
- Anggaran dan insight periode keuangan
- Laporan dengan ekspor CSV dan backup JSON
- Lampiran transaksi privat
- Autentikasi, otorisasi per pemilik data, dan route protection
- Pengelolaan transaksi dan insight melalui WhatsApp dengan kode konfirmasi

## Quick Start

Persyaratan minimum:

- Node.js 20.9 atau lebih baru
- npm
- Database Neon PostgreSQL
- Konfigurasi Better Auth/Neon Auth

```powershell
npm install
Copy-Item .env.example .env.local
npm run db:generate
npm run db:migrate
npm run dev
```

Lengkapi environment variables yang diperlukan sebelum menjalankan aplikasi. Detail konfigurasi tersedia di [Getting Started](./docs/getting-started.md).

## Local URLs

| URL | Kegunaan |
| --- | --- |
| `http://localhost:3000` | Halaman aplikasi utama; tanpa sesi akan diarahkan ke landing page |
| `http://localhost:3000/landing-page` | Landing page publik dan tombol pemasangan PWA |
| `http://localhost:3000/login` | Halaman login |
| `http://localhost:3000/api/health` | Health endpoint |

## Quality Checks

```powershell
npm test
npm run lint
npm run typecheck
npm run build
```

Jalankan pemeriksaan yang relevan dengan perubahan sebelum membuat commit atau mengirim ke deployment.
