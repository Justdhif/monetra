# Database

Monetra menggunakan Neon PostgreSQL melalui Drizzle ORM.

## Schema Sources

Schema TypeScript didefinisikan di `src/infrastructure/database/schema/`:

| File | Entity |
| --- | --- |
| `user_profile.schema.ts` | Profil dan preferensi pengguna |
| `financial_account.schema.ts` | Akun bank, cash, e-wallet, dan account lainnya |
| `category.schema.ts` | Kategori pemasukan dan pengeluaran |
| `transaction.schema.ts` | Pemasukan, pengeluaran, transfer, dan koreksi |
| `transaction_attachment.schema.ts` | Lampiran transaksi privat |
| `budget.schema.ts` | Anggaran dan periode |
| `whatsapp.schema.ts` | Linking, pending action, idempotency, konteks percakapan singkat, dan draft media WhatsApp sementara |

Schema utama diekspor dari `src/infrastructure/database/schema/index.ts`.

## Migration Workflow

1. Perbarui schema Drizzle.
2. Jalankan `npm run db:generate`.
3. Tinjau SQL yang dibuat di `drizzle/`.
4. Terapkan dengan `npm run db:migrate`.
5. Verifikasi aplikasi terhadap schema yang baru.

Jangan membuat file migration secara manual. Jangan mengubah migration yang telah diterapkan tanpa proses yang terkontrol.

## Financial Rules

- Semua operasi data dibatasi oleh user/session yang sedang login.
- Nilai uang disimpan dalam bentuk decimal-safe.
- Pemasukan menaikkan saldo akun tujuan.
- Pengeluaran menurunkan saldo akun sumber.
- Transfer memindahkan saldo antara dua akun berbeda dengan mata uang yang sama.
- Koreksi mengikuti arah `naik` atau `turun`.
- Budget kategori dihitung dari transaksi expense dalam kategori dan periode yang sesuai.
- Budget transaksi dapat dipilih ulang untuk beberapa expense; tautannya harus sesuai mata uang akun dan tanggal transaksi.
- Penghapusan budget transaksi melepas semua tautan expense terkait secara atomik.
- Update dan delete transaksi tidak boleh meninggalkan saldo atau cash flow tidak konsisten.
- Lampiran hanya dapat diakses oleh pemilik transaksi.

## Balance Calculation

Saldo akun dihitung dari initial balance dan seluruh transaksi yang memengaruhi akun tersebut. Total balance adalah penjumlahan saldo seluruh akun aktif dengan mata uang yang sama atau konversi yang didefinisikan oleh aturan preference.

Perhitungan dan aturan lengkap tersedia di:

- [Database Schema Specification](../.agents/database-schema.md)
- [Drizzle Schema Implementation](../.agents/drizzle-schema.md)
