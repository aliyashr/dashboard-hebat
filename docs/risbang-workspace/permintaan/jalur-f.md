# Permintaan dari Jalur F

## [2026-11-16] Kalender tren tugas bersama
- Dari: Jalur F
- Tujuan: Jalur A
- File/endpoint: `backend/src/modules/workspace/workspace.queries.js`, `trendByWeek`
- Kebutuhan: helper saat ini membandingkan `dueDate` (DATE pada tengah malam UTC) langsung dengan `completedAt` (timestamp). Tugas bertenggat 2026-11-16 yang selesai 2026-11-16 pukul 08.00 Jakarta ikut seri terlambat, walaupun masih pada tanggal tenggat. Batas Senin juga memakai 00.00 UTC, sehingga penyelesaian Senin 00.00–06.59 Jakarta masuk minggu sebelumnya.
- Usulan kontrak: tanda tangan dan respons tetap `trendByWeek(unitIds, { weeks }) -> [{ week_start, done, late }]`; bandingkan tanggal tenggat dan tanggal selesai dalam kalender Jakarta, serta kelompokkan timestamp menurut Senin–Minggu Jakarta. Tambahkan tes selesai pada hari tenggat dan batas Minggu/Senin.
- Solusi sementara F: memanggil helper A tanpa mengubah atau menyalin aturan. Grafik berlabel "Selesai" dan "Selesai terlambat" sesuai makna seri A. Tidak mengklaim seri kedua sebagai jumlah tugas aktif terlambat. Angka perhatian tugas aktif tidak memakai helper tren dan tetap sesuai A `countTasksByUnit`.
- Status: BARU. Ketepatan seri terlambat pada batas hari/minggu menunggu perbaikan pada sumber A.

## [2026-11-16] Pembanding akses fondasi setelah field aditif Jalur D
- Dari: Jalur F
- Tujuan: pemilik Tahap 0 / integrasi
- File/endpoint: `tests/api.access-equivalence.js`, GET `/api/programs`, `/api/programs/list`, `/api/programs/:id/detail`
- Kebutuhan: `npm run test:access` pada basis integrasi menghasilkan 26 perbedaan dari 396 kasus karena field aditif Jalur D `total_realisasi` dan `serapan_percent`. Status tetap sama. F tidak mengubah endpoint program atau pembanding bersama.
- Usulan kontrak: pertahankan referensi Git independen 7cd9ba7; pembanding boleh mengabaikan hanya dua field baru pada endpoint yang disepakati, lalu tetap membandingkan seluruh field lama dan status. Jangan memperbarui referensi agar kegagalan tersembunyi.
- Solusi sementara F: menjalankan pembanding milik D `node tests/program.compatibility.js`; 90 respons baca memiliki status dan seluruh field lama identik. Pembanding hash fondasi tetap dilaporkan gagal, tidak ditandai lolos.
- Status: SELESAI (Tahap 3). `test:access` kini mengecualikan hanya `total_realisasi` dan `serapan_percent` pada objek program, lalu membandingkan semua field lama; hasil SAMA 396/396 terhadap acuan Git 7cd9ba7.

## [2026-11-16] Optimasi pembacaan tugas lintas bulan
- Dari: Jalur F
- Tujuan: Jalur A
- File/endpoint: fungsi baca `workspace.services.listTasks` / `workspace.queries.js`
- Kebutuhan: detail perhatian dan agregasi PIC untuk bulan lampau memerlukan rentang tanggal eksplisit. `listTasks` hanya menerima periode relatif saat ini. `countTasksByUnit` sudah menerima `from`/`to`.
- Usulan kontrak: helper baca tugas berdasarkan `unitIds` dan `{ from, to }` dengan serialisasi dan `is_late` yang sama dengan A, mendukung pagination.
- Solusi sementara F: membaca seluruh halaman `listTasks(period: 'all', limit: 100)`, lalu menyaring tanggal tenggat bulan terpilih. Tidak memotong diam-diam setelah 100 tugas, tidak menghitung ulang aturan terlambat. Dapat lebih mahal pada unit dengan riwayat tugas besar.
- Status: BARU (optimasi; perilaku fitur F tersedia).
