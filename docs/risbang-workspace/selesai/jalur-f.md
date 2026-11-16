# Jalur F — Monitoring

Implementasi pada branch `jalur-f`, worktree `dashboard-hebat-jalur-f`, dari basis integrasi `workspace-dev` commit `43b21af` (A, B, C, dan D sudah tergabung). Branch lokal `main` pada saat mulai masih tertinggal; perubahan Jalur E di worktree utama tidak disentuh.

## Hasil

- Lima endpoint baca `/api/monitoring` tersedia sesuai kontrak 5.7: `scope`, `overview`, `attention/:kind`, `team/:unitId`, dan `trend`.
- JWT dan `loadAccess` existing tetap dipakai. Guard Monitoring juga diterapkan di service sehingga pemanggilan langsung tidak melewati pemeriksaan akses. Pimpinan Ditjen dapat membaca seluruh pohon aktif; pimpinan direktorat/Sekretariat terbatas akar keanggotaannya dan turunan; koordinator hanya unit yang dikoordinasikan. Beberapa keanggotaan koordinator didukung. Permission program ALL atau admin sistem tidak memperluas cakupan Monitoring.
- Pengguna tanpa cakupan Monitoring ditolak 403. Unit tidak ada, nonaktif, atau di luar cakupan dijawab 404. Breadcrumb dan opsi pemilih tidak membocorkan unit di luar cakupan. Tidak ada endpoint mutasi.
- `unit_id` menentukan cakupan, level diturunkan dari jenis unit; default akar cakupan pertama. `month` divalidasi YYYY-MM; default bulan Jakarta saat ini. `weeks` divalidasi bilangan bulat 1–52; default 8.
- Overview menjumlahkan progres tugas pada unit dan seluruh turunannya berdasarkan tenggat di bulan terpilih. Tugas arsip dan tanpa tenggat dikecualikan. Koordinator tidak mewarisi tugas unit lain di bawah/atas unitnya.
- Perhatian tugas terlambat dan milestone lewat target mengikuti bulan terpilih; milestone mengikuti bulan tanggal target. Tahapan overdue dan pencairan dikembalikan mengikuti kondisi saat ini, tidak menghilangkan tunggakan bulan sebelumnya. Jumlah pencairan adalah jumlah entri proposal/tahap dikembalikan, bukan jumlah kelompok program.
- Baris program hanya memiliki angka untuk pemilik DPPM/DHK/DBTPP. Program aktif = perumusan + berjalan dari status existing. Serapan memakai realisasi dan anggaran dari `getSummary.direktorat_stats`, dibulatkan satu desimal; anggaran nol menghasilkan 0. Sekretariat mendapat `holds_programs: false` dan kolom program null, ditampilkan sebagai **Tidak memegang program**. Kolom program tidak muncul pada tabel tim.
- Panel tim mengelompokkan tugas bulan terpilih menurut PIC utama, menampilkan jumlah, selesai, terlambat, serta keadaan sesuai jadwal/terlambat. Milestone memakai progres dari A dan selalu `can_delete: false` dalam respons Monitoring.
- Rincian perhatian mengembalikan daftar yang sejalan dengan jumlah kotaknya. Pagination sumber tugas dibaca sampai tuntas, termasuk kasus lebih dari 100 tugas.

## Reuse lintas jalur

Tidak ada penyalinan aturan bisnis program atau perubahan pada sumber lain:

- A `workspace.queries.countTasksByUnit` untuk agregasi tugas dan `trendByWeek` untuk tren.
- A `workspace.services.listTasks` untuk serialisasi/aturan terlambat detail dan PIC; `listMilestones` untuk progres/aturan milestone.
- B `program-queue.queries.overdueStages` sebagai sumber tunggal overdue, termasuk tahap belum dimulai dan custom; `pencairanNeedAction` untuk pencairan, disaring ke DIKEMBALIKAN_PMO/DIKEMBALIKAN_LPDP.
- Service program existing `getSummary` untuk program aktif, realisasi, dan denominator anggaran (pagu, atau dana proposal jika pagu kosong). Tidak memakai warning legacy sebagai definisi overdue baru.

Pemanggilan sumber program dilakukan setelah cakupan Monitoring diperiksa dan diturunkan menjadi direktorat yang benar-benar berada di bawah unit terpilih. Koordinator tim tidak mendapat program direktorat induknya melalui endpoint Monitoring.

## Frontend

- `/monitoring?unit=&month=` memakai AppShell dan gaya UI existing. Pemilih cakupan hanya memuat pilihan berizin, pilihan bulan dapat dibagikan lewat URL, dan terdapat tombol muat ulang.
- Empat kotak perhatian pada level Ditjen/direktorat; pada level tim hanya tugas dan milestone. Klik kotak membuka panel dialog baca dengan daftar detail, tautan terkait, dukungan Escape, dan pengembalian fokus setelah ditutup.
- Tabel per unit dapat ditelusuri dengan klik baris atau tombol Buka; breadcrumb membawa kembali satu atau beberapa tingkat. Direktur tidak mendapat pilihan Ditjen/direktorat lain, koordinator hanya timnya.
- Pada tim tersedia panel PIC dan progres milestone. Satu grafik Chart.js menampilkan tugas selesai dan bagian tugas selesai terlambat selama delapan minggu hingga minggu ini; periode grafik mengikuti kontrak `weeks`, bukan filter bulan. Data tabel alternatif tersedia untuk aksesibilitas.
- Query per domain memakai TanStack Query, staleTime 60 detik, dan refetch saat fokus kembali. Data cakupan lama tidak dipertahankan sebagai placeholder ketika unit berubah. Ada keadaan loading, kosong, error/retry, serta pemulihan URL tidak valid.
- Tidak ada form baru, perubahan navigasi bersama, atau aksi tulis di Monitoring. Tautan tugas memakai `task=<id>` pada ruang tim; tautan program/proposal menuju menu D existing.

## Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test -- --runInBand` | **251/251 lolos**, 18 suite; **51 tes Jalur F** |
| `npm run test:api` | Lolos |
| `npm run test:flow` | Lolos |
| `npm --prefix frontend run build` | TypeScript dan Vite lolos; peringatan ukuran bundle existing tetap ada |
| `npm run test:browser` | **11 kelompok lolos** |
| `node tests/monitoring.browser.js` | **5 kelompok browser/DB lolos** |
| `node tests/program.compatibility.js` | **90 respons baca sama**: status dan seluruh field lama identik dengan referensi Git independen |
| `npm run test:access` | **Gagal: 26/396 perbedaan hash**, terkait dua field aditif D pada respons program; tidak disembunyikan atau mengubah acuannya |
| `git diff --check` | Lolos |

Tes F memakai middleware JWT dan access asli dengan akun role null: pimpinan Ditjen, direktur dengan permission program ALL, koordinator, beberapa tim, anggota, pemilik permission tanpa keanggotaan, dan admin sistem. Mencakup pencabutan keanggotaan dengan JWT yang sama, batas cakupan, unit nonaktif, input bulan/minggu invalid, tahun kabisat, agregasi turunan, keadaan PIC, angka perhatian/detail, pagination >100, dan penolakan metode mutasi.

Tes browser/DB membuat fixture sementara 102 tugas pada tim DPPM, tugas di tim lain, tanpa tenggat, di luar bulan, arsip, milestone, program dengan pagu kosong, proposal, pencairan cair/dikembalikan, serta tahap custom overdue dan tahap selesai. Angka program/serapan/overdue dibandingkan langsung dengan sumber domain A/B/program. Pengujian juga mencakup login nyata, drill-down, panel 101 tugas terlambat, filter bulan kosong, pilihan akses, penolakan menu/URL anggota, satu canvas grafik, dan ponsel 390px tanpa overflow halaman. Seluruh fixture dibersihkan dalam `finally`.

Tidak ada exception JavaScript. Screenshot desktop, direktorat, tim, rincian, dan ponsel disimpan di `tmp/monitoring-browser/` dan sudah diperiksa.

## Permintaan dan batasan

Dicatat di `docs/risbang-workspace/permintaan/jalur-f.md`:

1. **Helper tren A:** masih membandingkan DATE UTC dengan timestamp penyelesaian dan memakai batas minggu UTC. Penyelesaian pada hari tenggat dapat masuk seri terlambat; Senin dini hari Jakarta dapat masuk minggu sebelumnya. F memakai helper itu tanpa mengubah/menyalin aturan, sehingga ketepatan seri pada batas kalender menunggu perbaikan A. Angka perhatian tugas aktif memakai helper terpisah dan tidak terdampak masalah tren ini.
2. **Pembanding hash fondasi:** perlu mengakomodasi hanya dua field D yang disepakati (`total_realisasi`, `serapan_percent`) tanpa mengganti referensi Git independen. Pembanding D membuktikan field lama tetap sama. File tes bersama tidak diubah.
3. **Optimasi baca rentang tugas A:** saat ini detail dan PIC membaca seluruh halaman periode all lalu menyaring tanggal. Perilaku benar dan tidak terpotong, tetapi dapat lebih mahal pada unit dengan riwayat besar. Helper rentang eksplisit di A diajukan untuk optimasi berikutnya.

Schema/migration, access, middleware bersama, AppShell, router bersama, server.js, komponen form bersama, package/lockfile, dan file jalur lain tidak diubah. Tidak ada dependensi baru. Junction dependensi/uploads dan `.env` lokal tidak dilacak Git. Tidak menjalankan migrasi atau seed.
