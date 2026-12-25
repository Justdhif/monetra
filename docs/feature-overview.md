# Feature Overview

Monetra adalah aplikasi personal finance yang berfokus pada Balance First, cash flow clarity, dan data integrity.

## Landing Page

Halaman publik tersedia di `/landing-page` untuk menjelaskan fitur Monetra dan menawarkan pemasangan PWA. Route aplikasi yang dilindungi mengarahkan pengunjung tanpa sesi ke landing page; login tetap tersedia di `/login`.

## Core Features

### Dashboard

- Total balance seluruh akun aktif
- Ringkasan income, expense, dan net cash flow
- Cash flow chart berdasarkan periode
- Daftar akun dan transaksi terbaru

### Accounts

- Account list with search and status/type filters
- Desktop account details at `/accounts/[accountId]`, displayed beside the account list
- Desktop split view with the account list beside the selected account details
- Full-screen account detail layer on mobile without changing the URL, covering the bottom navigation
- Bank, cash, e-wallet, dan jenis akun lainnya
- Initial balance dan koreksi saldo
- Pengarsipan akun
- Pengelompokan berdasarkan mata uang

### Transactions

- Income
- Expense
- Transfer antar akun
- Koreksi saldo
- Riwayat, pencarian, filter, edit, dan delete
- Lampiran transaksi privat

### Categories

- Category masuk dan keluar
- Category aktif dan arsip
- Pengelompokan pengeluaran untuk insight

### Budgets

- Anggaran berdasarkan kategori
- Periode anggaran
- Pembacaan progress dan status

### Insights and Reports

- Perbandingan periode
- Category spending leaders
- Cash flow summary
- Ekspor laporan CSV
- Backup JSON privat

### Authentication

- Login dan logout melalui Neon Auth/Better Auth
- Route protection pada aplikasi
- User ownership menjadi sumber otorisasi
- Protected API untuk data dan lampiran privat

## PWA and Offline

Monetra menyediakan web manifest dan service worker. Shell offline dan asset statis yang aman dapat dicache, tetapi aplikasi tidak melakukan cache API, halaman autentikasi, atau data finansial privat.

Penulisan transaksi secara offline tidak tersedia pada MVP.

## WhatsApp

WhatsApp Cloud API dapat digunakan untuk:

- Mendaftar akun dan kategori
- Membuat draft transaksi
- Mengubah dan menghapus transaksi
- Mengelola budget
- Meminta insight periode
- Mengajukan pertanyaan finansial dan membuat draft perubahan dengan bahasa natural melalui Groq
- Membaca struk/screenshot dan mentranskripsikan audio menjadi preview transaksi melalui Groq

Setiap mutation finansial memerlukan preview dan konfirmasi eksplisit. Asisten hanya berjalan untuk nomor yang sudah terhubung, dan akses datanya dibatasi ke user yang terkait. Detail setup dan catatan privasi tersedia di [WhatsApp Cloud API Setup](./whatsapp-cloud-api-setup.md).
