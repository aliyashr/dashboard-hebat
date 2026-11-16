# Jalur D — Program & Proposal

Tanggal: 16 November 2026, Asia/Jakarta.
Branch `jalur-d`, worktree `dashboard-hebat-jalur-d`, dasar fondasi `b77250f`.

## Perubahan frontend

- Menu `/program` tetap menggabungkan Program dan Proposal melalui kerangka/provider fondasi. Tombol aksi memakai form bersama Tahap 0 dan permission dari `useAccess`.
- Direktori program: pencarian, pilihan direktorat terbatas DPPM/DHK/DBTPP sesuai cakupan, sumber dana, fase, dan tahun. Tabel menampilkan tahap aktif, fase, serapan/realisasi, serta update jatuh tempo. Anggaran dan progres per program tetap ditampilkan di dalam sel nama program. Seluruh program hasil filter dapat dibuka, tanpa pemotongan diam-diam pada 20 program.
- Kartu metrik, anggaran/donut, progres per direktorat, dan komponen lama dipertahankan. Modal ringkasan program kembali dapat dibuka melalui tombol Ringkasan; Detail menuju halaman program.
- Detail program: header pemilik direktorat, sumber dana, tahun, pagu dan realisasi; tab **Timeline, Proposal, Dokumen, Riwayat** mengikuti query URL. Informasi program serta ringkasan dana/pencairan lama tetap tersedia melalui bagian informasi yang dapat dibuka.
- Timeline tetap memakai komponen existing, dengan panel ringkasan jumlah proposal di tahap aktif masing-masing dan tautan Update Program bagi pemilik permission direktorat itu.
- Dokumen tahap selesai dapat diunduh memakai link terproteksi existing. Dokumen program menampilkan jenis, status, dan waktu pembaruan. URL eksternal tidak diteruskan ke pengunduh bertoken.
- Riwayat mencakup perpindahan tahap, revisi/NCE beserta alasan dan aktor, impor, serta aktivitas/arsip. Waktu tampil dalam zona Jakarta. Tersedia filter revisi/NCE.
- Aksi pada detail dikunci ke `programId`, dan tombol hanya muncul jika permission mencakup direktorat program tersebut. Komponen edit, jadwal, Excel, tahap proposal, dan pencairan berasal dari API publik `program-forms`. Hook pada folder D ikut menginvalidasi indikator antrean setelah mutasi form bersama berhasil.
- Halaman Proposal lama dipertahankan: kartu ringkasan, statistik keuangan, status tahap, filter, pagination, serta modal abstrak/informasi/tahapan/pencairan. Impor privat notifikasi form dibersihkan menjadi impor API publik. Tidak ada penggunaan halaman fitur admin lama. Folder admin sudah tidak ada pada dasar fondasi; Jalur D tidak menghapus folder tersebut.

## Tambahan backend dan alasannya

Semua perubahan hanya pada modul program, bersifat baca/aditif:

1. `GET /api/programs` dan `/:id/detail` mendapat `total_realisasi` dan `serapan_percent`. Diperlukan untuk kolom/header serapan tanpa memuat seluruh proposal dari browser. Jumlah hanya berasal dari pencairan `CAIR_KE_PT`/`CAIR_KE_PENELITI` pada proposal aktif. Denominator mengikuti `resolveAnggaran` existing: pagu atau jumlah dana proposal jika pagu kosong. Persen dibulatkan satu angka desimal, sama dengan ringkasan existing. Seluruh field lama tetap sama.
2. `GET /api/programs/:id/documents` mengembalikan `{ data: { stage_documents, program_documents } }` dari tabel existing. Dokumen tahap belum selesai tidak ditampilkan.
3. `GET /api/programs/:id/history` mengembalikan `{ data: [...] }` dari `ProgramStageHistory`, jadwal revisi, `DataImport`, dan `ActivityLog`. Jejak revisi terakhir yang juga ada di ActivityLog tidak digandakan; alasan revisi lebih lama tetap tersedia dari log.
4. Alias query `tahun_anggaran` diteruskan ke filter tahun existing. Alias lama `tahunAnggaran` tetap berfungsi.

Endpoint tambahan melewati middleware JWT + access existing, lalu mencari program aktif dalam cakupan lihat sebelum membaca dokumen/riwayat. Program tidak ada, arsip, atau di luar scope dijawab 404; admin sistem tanpa hak program tidak otomatis diberi akses. Tidak ada perubahan endpoint mutasi, aturan fase/tahapan, NCE, impor Excel, pencairan, atau arsip. Modul proposal backend tidak diubah.

## Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test -- --runInBand` | **126/126 lolos**, 13 suite; termasuk 15 tes baru Jalur D |
| `npm run test:api` | Lolos |
| `npm run test:flow` | Lolos |
| `npm --prefix frontend run build` | TypeScript dan Vite lolos |
| `node tests/program.compatibility.js` | **90 respons baca dibandingkan** untuk 5 akun demo: status dan seluruh field lama identik dengan server acuan Git |
| `npm run test:browser` | **11 kelompok uji fondasi lolos** |
| `node tests/program.browser.js` | **6 kelompok uji browser/DB Jalur D lolos** |
| `git diff --check` | Lolos |

Pembanding hash penuh `test:access` fondasi menganggap tambahan field sebagai perbedaan. Karena kontrak D secara eksplisit mengizinkan dua field tersebut, pembanding D hanya mengeluarkan `total_realisasi` dan `serapan_percent` dari respons program yang mendapat tambahan, lalu membandingkan semua field lama secara mendalam. Referensi, tes bersama, dan seluruh field respons lain tidak diubah.

Tes baru meliputi scope dan pencabutan permission pada JWT yang sama, program arsip, dokumen tahap belum selesai, urutan/aktor/alasan NCE, impor, deduplikasi revisi, sumber realisasi, pagu kosong/nol, dan alias tahun. Tes browser memakai fixture DB sementara: 21 proposal dengan pagination, dokumen terproteksi, revisi, realisasi, serta akun `role: null` yang mengelola DHK tetapi hanya melihat DPPM. Semua fixture dibersihkan. Tidak ada exception JavaScript. Screenshot di `tmp/program-browser/` sudah diperiksa untuk tabel, detail, riwayat, dan mobile.

## Koordinasi lintas jalur

- Dasar branch D masih memiliki stub B. Kolom antrean menampilkan `-` pada 501/404; pembaca API membagi request per 100 ID dan akan memakai angka nyata setelah branch B digabung. Tidak ada penyalinan logika antrean B. Permintaan integrasi dicatat di `permintaan/jalur-d.md`.
- Guard `/uploads` bersama saat ini hanya mengenali dokumen tahap. Dokumen program yang URL-nya belum terikat dokumen tahap ditampilkan sebagai metadata/status; tautan unduh baru tersedia bila URL tersebut sudah dapat diunduh melalui dokumen tahap. Dukungan unduhan program terpisah diajukan kepada pemilik Tahap 0 pada dokumen permintaan yang sama.
- Schema, migration, access, router bersama, AppShell, server.js, form bersama, package/lockfile, dan source jalur lain tidak diubah. Dependensi dan uploads lokal dipakai melalui junction di worktree; `.env` lokal tidak dilacak Git.
