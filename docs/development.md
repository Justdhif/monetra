# Development

Dokumen ini merangkum workflow development untuk Monetra.

## Project Commands

```powershell
npm run dev
npm test
npm run lint
npm run typecheck
npm run build
npm run db:generate
npm run db:migrate
```

## Before Completing a Change

1. Jalankan test atau target yang paling kecil untuk perubahan tersebut.
2. Jalankan `npm run lint`.
3. Jalankan `npm run typecheck`.
4. Jalankan `npm run build` untuk perubahan lintas aplikasi.
5. Periksa perubahan file dan migration yang dihasilkan.

## Testing

Test saat ini mencakup:

- Unit dan Node test untuk domain finansial
- Schema dan validator test
- WhatsApp command parsing test

Tambahkan test hanya untuk behavior yang diperkenalkan atau diperbaiki. Jangan menambahi test-only methods pada production code.

## Code Conventions

- Nama file umum menggunakan `kebab-case`.
- Nama file database menggunakan `snake_case`.
- Nama framework yang diwajibkan seperti `page.tsx`, `layout.tsx`, dan `route.ts` tidak diubah.
- Gunakan strict TypeScript dan hindari `any`.
- Business logic tidak boleh berada di React component.
- Database access tidak boleh berada di presentation layer.
- Gunakan Next.js `Link` untuk navigasi.
- Gunakan Next.js `Image` untuk asset yang didukung.

## UI Conventions

- `components/ui/` hanya berisi shadcn/ui primitives.
- `components/custom-ui/` berisi komponen khusus Monetra.
- `components/views/` berisi view page-level.
- Skeleton route berada di `components/custom-ui/skeletons/`.
- Gunakan Tailwind CSS utilities yang valid untuk Tailwind CSS 4.3.3 yang terpasang.

## Pull Request Checklist

- Perubahan sesuai PRD dan technical specification.
- Tidak ada credential atau secret yang dikomit.
- Tidak ada migration manual.
- Dokumentasi terkait diperbarui.
- Test dan pemeriksaan statis lulus.
- Perubahan database compatibel dengan data yang sudah ada.
