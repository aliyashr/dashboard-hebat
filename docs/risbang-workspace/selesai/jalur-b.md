# Jalur B — Update Program per direktorat

Tanggal: 16 November 2026, Asia/Jakarta.
Branch: `jalur-b`, worktree `dashboard-hebat-jalur-b`, dasar fondasi `b77250f`.

## Implementasi

- Tiga endpoint baca `/api/program-queue/summary`, `/api/program-queue/:direktorat`, dan `/api/program-queue/by-program` sudah diimplementasikan tanpa mengubah router/server bersama.
- Akses berasal dari modul access existing. Ruang antrean membutuhkan salah satu permission update yang mencakup direktorat; admin sistem dan pemilik izin lihat saja tidak otomatis mendapat akses. Data kelompok dan hitungan yang tidak diizinkan disembunyikan di backend (`visible: false`, `items: []`, hitungan ringkasan `null`). `by-program` memakai cakupan lihat dan menghilangkan ID di luar cakupan.
- Empat kelompok dihitung dari jadwal, proposal, dan pencairan existing. Program/proposal arsip dikeluarkan. Nomor dan sisipan tahap memakai `sortSchedules` existing; status terlambat memakai `getTimelineStatus` existing. Tidak ada pemanggilan fungsi yang menghitung ulang dan menulis fase program dari endpoint baca.
- Periode mengikuti kalender Jakarta; hanya daftar jatuh tempo yang dipengaruhi periode. Overdue tetap tampil. `all` membatasi jatuh tempo ke 100 tahap terdekat.
- Proposal minimal 30 hari di tahap yang belum terakhir, atau melewati jadwal tahap aktif. Pencairan dikembalikan langsung masuk; menunggu/verifikasi masuk setelah lebih dari 14 hari. Ambang mengikuti AppSetting; rincian dan API fungsi baca bersama B/E/F ada di `backend/src/modules/program-queue/README.md`.
- Halaman `/ruang-kerja/program/:direktorat` menyediakan filter periode/program, empat daftar, status kosong/error/muat ulang, dan panel samping. URL mempertahankan filter. Pergantian direktorat/periode/program menutup panel lama.
- Panel menggunakan komponen bersama Tahap 0: `StageUpdatePanel`, `useProgramStageActions`, `ProposalBulkStageBar`, `PencairanForm`. Tidak ada form bisnis pengganti. Proposal kelompok dimuat lintas halaman, sehingga aksi tidak terpotong pada 100 baris.
- Setelah simpan, query antrean, kartu, hitungan per program, program, dan proposal diinvalidasi. Aksi tetap memakai endpoint admin lama dan validasi existing.
- Kartu `ProgramQueueCards` kini memuat ringkasan nyata, menyembunyikan kelompok tanpa izin, mengikuti periode, dan mempertahankan seluruh props final Tahap 0. Pemanggil A dan E tidak perlu mengganti API komponen.

## Hasil verifikasi

| Perintah | Hasil |
|---|---|
| `npm test -- --runInBand` | **141/141 lolos**, 13 suite; termasuk 30 tes Jalur B |
| `npm run test:api` | Lolos |
| `npm run test:flow` | Lolos |
| `npm run test:access` | **396/396 identik** dengan server acuan Git fondasi |
| `npm --prefix frontend run build` | TypeScript dan Vite lolos |
| `npm run test:browser` | **11 kelompok pemeriksaan fondasi lolos** |
| `node tests/program-queue.browser.js` | **7 kelompok pemeriksaan browser/DB Jalur B lolos** |
| `git diff --check` | Lolos |

Tes baru mencakup JWT dan middleware asli pada endpoint HTTP (Prisma tiruan), izin yang dicabut tanpa mengganti token, scope campuran, pembaca/admin, validasi query, data arsip, tahap custom, kalender Jakarta, batas 30/14 hari, nilai setting, konsistensi ringkasan, dan batas 100 tahap.

Tes browser memakai DB lokal nyata dengan fixture sementara: menyelesaikan tahap custom melalui form bersama, memindahkan tepat 101 proposal lintas dua halaman, mengubah pencairan, memeriksa invalidasi tampilan, kartu, filter, penolakan pembaca, dan viewport mobile. Fixture dibersihkan kembali. Screenshot di `tmp/program-queue-browser/` diperiksa untuk daftar desktop, panel tahap, dan mobile. Tidak ada exception JavaScript.

Pengujian dalam worktree memakai junction lokal untuk dependensi dan berkas uploads serta salinan `.env` yang diabaikan Git. File konfigurasi aplikasi tidak diubah. Pemeriksaan kesetaraan dijalankan dengan berkas unggahan yang sama seperti worktree utama.

## Batas kepemilikan dan permintaan

Seluruh perubahan source berada di folder/file milik Jalur B dan tes `program-queue.*`. Tidak ada perubahan schema, migration, modul access, AppShell, router bersama, server.js, package/lockfile, form bersama, atau file source jalur lain. Worktree utama tetap terpisah.

Permintaan di `docs/risbang-workspace/permintaan/jalur-b.md`:

1. Pencatatan detail kriteria ke bagian 5.4 `ARSITEKTUR.md` oleh pemilik Tahap 0. Dokumen bersama tetap dibekukan; sementara kriterianya tercatat di README modul B, dengan kontrak yang sama.
2. Field **Mulai aktual** di wireframe belum diekspos oleh form tahap bersama, meskipun endpoint backend existing mendukungnya. B memakai kemampuan form bersama yang tersedia: target/NCE, selesai aktual, dan dokumen. Penambahan kontrol/hook bersama diajukan kepada pemilik Tahap 0.

## Penyederhanaan ProgramQueueCards (19 Nov 2026)

- Props tidak berubah. Tampilan menjadi satu baris per direktorat:
  - angka utama = jumlah program yang perlu ditindaklanjuti;
  - status "Perlu update" (titik kuning) atau "Tidak ada antrean" (ikon centang hijau, tanpa angka nol);
  - satu aksi "Lihat antrean".
  - Kotak metrik (tahap overdue, jatuh tempo, proposal, pencairan) dihapus dari kartu; rinciannya tetap di halaman antrean.
- `GET /program-queue/summary` (aditif): `program_count` per direktorat = program unik di semua kelompok yang terlihat oleh pengguna. `counts` tetap ada.
- Tes: `program-queue.test.js` memeriksa `program_count` = program unik antrean. `program-queue.browser.js` menunggu "Perlu update" + "Lihat antrean" (teks metrik lama sudah tidak ada).
- **Tingkat urgensi (19 Nov 2026):** `GET /program-queue/summary` menambah `oldest_overdue_days` (tahap paling lama terlambat; `null` bila tidak boleh melihat tahapan atau tidak ada yang terlambat). Baris direktorat menampilkan "Terlama lewat N hari" (merah) di bawah "Perlu update".
