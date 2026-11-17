# Rencana kerja program (17 November 2026)

Branch `program-hierarchy`. Dikerjakan sebagai pemilik Tahap 0 atas persetujuan eksplisit (migration + file beku).
Kontrak: `ARSITEKTUR.md` 5.9.

## Keputusan

| Pertanyaan | Keputusan |
|---|---|
| Kerja Tim (tugas berbasis unit) | **Dipertahankan apa adanya.** Hierarki program adalah tabel baru; Kerja Tim, Beranda, Monitoring tidak berubah. |
| "Sub-direktorat" | Setiap unit aktif turunan direktorat pemilik program (Subdirektorat, Tim, Bagian, Subbagian). DPPM dan DBTPP tidak punya unit bertipe SUBDIREKTORAT. |
| Hak ubah | `PROGRAM_STAGE_UPDATE` atau `PROGRAM_MANAGE` direktorat program; PIC tugas: status, deskripsi, dokumen. |
| Data lama | 2 milestone dan 7 tugas Kerja Tim **tidak dimigrasikan**: milik unit tim, tanpa tautan ke program yang bisa diturunkan. Tidak ada baris yang dihapus atau digandakan. |

## Revisi: staf menambah tugasnya sendiri (17 November 2026)

- Konteks akses mendapat `programContributeScope`: KOORDINATOR/ANGGOTA di unit direktorat pemilik program atau turunannya. Respons `/api/me/access` tidak berubah.
- Kontributor melihat rencana kerja program direktoratnya, menambah sub-milestone, dan menambah tugas untuk dirinya sendiri (PIC otomatis dirinya). Sub-milestone dan tugas buatannya boleh ia ubah/hapus; milestone tetap hanya pengelola. Data program lain (anggaran, proposal) tetap tertutup.
- Form "Tambah tugas" baru mengikuti form Kerja Tim: pilih program, milestone, sub-milestone (atau "+ Buat sub-milestone baru" di tempat), beberapa to-do dengan pengaturan sama, PIC, subdivisi, prioritas, tanggal mulai, tenggat, status. Tersedia di tab Rencana Kerja (tombol "Tugas", "+" per sub-milestone, "Tambah tugas") dan di halaman Tugas saya (untuk staf tanpa menu Program).

## Perubahan

- Schema: `backend/src/prisma/schema/program-plan.prisma` (4 tabel, 1 enum) + relasi balik di `schema.prisma`/`org.prisma`.
  Migration `20261117090000_program_plan_hierarchy` dihasilkan dengan `prisma migrate diff` schema-ke-schema (tanpa menyentuh DB) dan diterapkan dengan `npm run db:migrate`. Hanya `CREATE TYPE/TABLE/INDEX` dan FK; tidak ada `ALTER`/`DROP` pada tabel lama.
- Backend: `modules/program-plan/` (route, controller, services), dipasang di `server.js` sebagai `/api/program-plan`; proteksi `/uploads` diperluas untuk dokumen tugas.
- Frontend: tab **Rencana Kerja** di detail program (milestone dan sub-milestone dapat dilipat, tugas dikelola di tempat: tambah, ubah, hapus, tugaskan unit/PIC, ubah status langsung dari baris, dokumen), halaman **Tugas saya** `/ruang-kerja/tugas-saya` (kartu masuk di Ruang Kerja).
- Progres di tiga level dihitung server dari tugas; tidak ada kolom progres.

## Catatan lingkungan lokal

- DB lokal belum menerapkan `20261116150000_tahap3_task_subdivision` (kolom `work_tasks.subdivisionId` tidak ada, sehingga mutasi Kerja Tim gagal). `npm run db:migrate` menerapkannya bersama migration baru.
- `npm run db:seed:org` dijalankan (idempoten) karena akun demo Pimpinan yang dibutuhkan `test:access` belum ada.
- `tests/api.smoke.js` dan `tests/api.frontend-flow.js` masih memakai `updater@lpdp.go.id`/`supervisor@lpdp.go.id`, sedangkan akun seed adalah `@gmail.com` (CLAUDE.md). Keduanya lolos bila email diganti; berkas tes tidak diubah.

## Verifikasi

| Perintah | Hasil |
|---|---|
| `npm test` | 21 suite, 323 tes lolos (termasuk 23 tes `program-plan.services.test.js`) |
| `npm run test:plan` | 73 pemeriksaan lolos (relasi, progres 3 level, validasi direktorat/PIC/tanggal, akses 6 peran, kontributor, 409, dokumen, soft delete) |
| `node tests/program-plan.browser.js` | 9 pemeriksaan UI lolos (termasuk staf menambah 2 tugas + sub-milestone baru), tanpa galat JavaScript |
| `npm run test:access` | SAMA 666/666 + 56 pemeriksaan model akses |
| `npm run test:regression` | SAMA 120/120 |
| `npm run test:leak` | 284 pemeriksaan lolos |
| `npm run test:api`, `npm run test:flow` | lolos dengan akun `@gmail.com` (lihat catatan) |
| `npm run test:ai`, `npm run test:browser` | lolos |
| `npx tsc --noEmit -p . && npm run build` (frontend) | lolos |

## Belum dicakup

- Urutan manual (drag) milestone/sub-milestone/tugas: `sortOrder` diisi otomatis; PATCH milestone/sub-milestone menerima `sortOrder`, belum ada UI.
- Monitoring dan Beranda belum menampilkan progres rencana kerja program.
