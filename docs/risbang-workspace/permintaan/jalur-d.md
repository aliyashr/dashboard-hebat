# Permintaan untuk jalur-d

## [2026-11-16] Integrasi hitungan antrean dari Jalur B
- Dari: Jalur D
- File/endpoint: `GET /api/program-queue/by-program?program_ids=...` (milik Jalur B).
- Kebutuhan: branch dasar D masih fondasi `b77250f`; endpoint ini menjawab 501. Implementasi B sudah ada terpisah pada branch `jalur-b` (`7d819f2`), tetapi tidak digabung sepihak ke branch D.
- Usulan kontrak: pertahankan response `{ data: { [program_id]: { overdue_stages, due_stages } } }` yang sudah disepakati. Halaman D membaca service/key query B existing, membagi request per 100 ID, dan menampilkan `-` untuk 501/404. Angka akan aktif setelah branch B diintegrasikan tanpa perubahan file B oleh D.
- Status: BARU — menunggu integrasi branch oleh koordinator.

## [2026-11-16] Unduhan dokumen program yang tidak terikat dokumen tahap
- Dari: Jalur D
- File/endpoint: `/uploads` di `server.js` (file bersama milik Tahap 0).
- Kebutuhan: guard uploads existing hanya mengenali `StageDocument`. URL yang hanya terdaftar pada `ProgramDocument` belum dapat diunduh lewat jalur terproteksi itu.
- Usulan kontrak: pemilik Tahap 0 menambahkan resolusi `ProgramDocument` dengan validasi `programViewScope`. Sementara itu tab Dokumen D menampilkan metadata/status dokumen program, serta unduhan dokumen tahap yang sudah selesai. Dokumen program hanya diberi tautan unduh jika URL-nya juga merupakan dokumen tahap yang tersedia. URL eksternal tidak diteruskan ke pengunduh bertoken.
- Status: BARU.
