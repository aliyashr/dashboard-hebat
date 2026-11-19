Baca CLAUDE.md, docs/risbang-workspace/ARSITEKTUR.md, dan kode yang sudah ada sekarang. Branch induk: workspace-dev.

STACK (WAJIB, JANGAN DIGANTI): React 19 + Vite + TypeScript + TanStack Query + Tailwind di frontend; Express 5 CommonJS + Prisma 7 + PostgreSQL di backend; FastAPI ai_orchestrator tetap. Jangan pakai Next.js, Supabase, atau library baru tanpa izin saya.

Ini REDESIGN UX dan alur. Tujuannya supaya pengguna tidak bingung: semua pekerjaan, termasuk update program, dilakukan lewat to-do yang melekat ke milestone di Ruang Kerja. Keputusan sebelumnya yang memisahkan "Update Program" dari kerja tim DIBATALKAN.

=====================================================================
A. MENU
=====================================================================
- Semua pengguna: Beranda, Ruang Kerja, Program, Research Knowledge.
- Khusus admin: Monitoring dan Pengaturan.
- Hapus: ruang "Update Program per direktorat", Monitoring berjenjang untuk pimpinan, dan tab di halaman tim.

=====================================================================
B. MODEL AKSES (MENGGANTIKAN MODEL SEBELUMNYA)
=====================================================================
1. ADMIN (dipegang pimpinan Ditjen)
   - Akses penuh, lihat dan ubah semuanya: semua unit, semua ruang kerja, semua program dan proposal, Monitoring, Pengaturan.
   - HANYA admin yang bisa melihat dan mengatur daftar anggota, unit, dan akun.
   - Implementasikan di satu tempat (getAccessContext), jangan menyebar "if admin" di controller.

2. UNIT UTAMA: DPPM, DHK, DBTPP, dan Setditjen
   Setiap pengguna non-admin berada di satu unit utama dan satu atau lebih tim di bawahnya, dengan peran Koordinator atau Anggota di tiap tim.

   Pengguna DPPM / DHK / DBTPP:
   - Ruang Kerja: hanya tim di direktoratnya.
   - Program: MELIHAT semua program ketiga direktorat. MENGUBAH (program, tahapan, proposal, tahap proposal, pencairan) hanya program direktoratnya sendiri.

   Pengguna Setditjen:
   - Ruang Kerja: tim Setditjen, plus MELIHAT ruang kerja tim ketiga direktorat.
   - Program: melihat DAN mengubah semua program ketiga direktorat.

   Di dalam tim:
   - Koordinator: kelola semua to-do dan milestone custom timnya, assign to-do ke tim, atur tautan.
   - Anggota: ubah status dan deskripsi to-do yang ia PIC/pendukungnya. Boleh membuat to-do kalau kebijakan tim mengizinkan.

   Semua pengguna boleh membuka Research Knowledge.

3. DAFTAR ANGGOTA
   - Halaman daftar dan kelola anggota hanya untuk admin.
   - Pengguna biasa tetap bisa memilih nama PIC dari tim tempat to-do itu berada (endpoint picker yang hanya mengembalikan id dan nama anggota tim tersebut, tanpa email atau data lain).

4. IZIN PROGRAM
   Hak ubah program sekarang DITURUNKAN dari unit (direktorat sendiri / Setditjen / admin). Tabel izin program per pengguna yang lama boleh dihapus atau dibiarkan tidak dipakai. Usulkan pilihan yang paling aman di rencana R0.

5. PEMETAAN AKUN LAMA (usulan, konfirmasi di R0)
   - supervisor → admin
   - updater → pengguna Setditjen (Bagian Program dan Pelaporan)
   - operator dppm / dhk / dbtpp → pengguna direktorat masing-masing
   - pm → admin
   Perilaku akun ini memang BERUBAH sesuai model baru. Tulis perbedaannya di rencana.

Semua batasan dicek di backend. Akses ditolak = 403, data di luar cakupan lihat = 404.

=====================================================================
C. MILESTONE DAN TO-DO (INTI REDESIGN)
=====================================================================
1. JENIS MILESTONE
   - TAHAP_PROGRAM: satu per tahap program (termasuk tahap custom). Terhubung ke ProgramStageSchedule.
   - TAHAP_PROPOSAL: enam per program, untuk tahap proposal order 16 sampai 21 (Kontrak Pendanaan, Pencairan Tahap I, Pelaksanaan, Laporan Kemajuan & Monev, Pencairan Tahap II, Laporan Akhir).
   - CUSTOM: dibuat tim sendiri di luar program, misalnya pekerjaan harian atau bulanan.

2. ATURAN MILESTONE PROGRAM (TAHAP_PROGRAM dan TAHAP_PROPOSAL)
   - SATU milestone bersama per tahap, BUKAN digandakan per tim.
   - Tampil di semua tim di direktorat pemilik program, dan bisa dilihat Setditjen serta admin. Progresnya sama di semua tempat.
   - Dibuat OTOMATIS saat program dibuat, saat tahap custom ditambah, dan diarsipkan saat program diarsipkan.
   - Deadline milestone TAHAP_PROGRAM = plannedEnd tahap itu. Baca langsung dari ProgramStageSchedule (referensi, bukan salinan), atau sinkronkan dalam transaksi yang sama. Datanya harus tetap satu sumber.
   - Mengubah deadline milestone TAHAP_PROGRAM = merevisi plannedEnd lewat service revisi yang sudah ada, dan WAJIB alasan NCE.
   - Setiap milestone TAHAP_PROGRAM otomatis mendapat 1 to-do. Judulnya nama tahap, deadline-nya plannedEnd, dan statusnya "belum ada tim". To-do ini tampil di semua tim direktorat itu, dan koordinator mana pun bisa mengambil atau meng-assign-nya.
   - Buat migrasi backfill untuk program yang sudah ada.

3. ATURAN MILESTONE CUSTOM
   - Dibuat koordinator tim (atau admin) lewat tombol "+ Milestone".
   - Deadline wajib.
   - Hanya tampil di tim pembuatnya.

4. ATURAN TO-DO
   - SETIAP to-do WAJIB melekat ke satu milestone.
   - Field: judul, deskripsi, tim, PIC (anggota tim itu), pendukung, deadline (wajib), status BELUM / BERJALAN / SELESAI, urutan.
   - Tim yang boleh di-assign:
     - to-do di milestone program DPPM → tim mana pun di DPPM atau tim Setditjen,
     - tidak boleh lintas direktorat (tim DHK tidak boleh mengambil to-do program DPPM),
     - to-do di milestone CUSTOM → hanya tim pemilik milestone.
   - Deadline to-do yang melewati deadline milestone boleh, tapi tampilkan peringatan.
   - Soft delete (archivedAt), sesuai konvensi existing.

5. PROGRES MILESTONE
   - TAHAP_PROGRAM dan CUSTOM: rata-rata to-do aktif, dengan BELUM = 0, BERJALAN = 50, SELESAI = 100.
   - TAHAP_PROPOSAL: persentase proposal (aktif, tidak diarsipkan) di program itu yang sudah mencapai atau melewati tahap tersebut. BUKAN dari to-do. To-do di milestone ini tetap boleh ada untuk koordinasi, tapi tidak mempengaruhi progres.
   - Milestone lewat deadline dan progres < 100 = TERLAMBAT.

6. SINKRON TO-DO KE TAHAPAN PROGRAM
   - To-do pertama di milestone TAHAP_PROGRAM diubah ke BERJALAN → actualStart tahap terisi hari ini (kalau masih kosong).
   - Saat to-do terakhir diselesaikan dan progres mencapai 100 → tampilkan konfirmasi satu klik "Tandai tahap <nama> selesai?".
     - Kalau dikonfirmasi: actualEnd diisi tanggal to-do terakhir selesai, LEWAT service realisasi yang sudah ada, supaya recomputeProgramState, maybeMarkProgramSelesai, dan aturan /uploads tetap berjalan.
     - Kalau ditolak: tahap belum selesai, dan milestone menampilkan banner tawaran yang sama.
   - To-do dibuka lagi setelah tahap selesai → tahap TIDAK otomatis dibuka ulang. Tampilkan catatan saja.
   - Tahap diselesaikan langsung dari halaman Program → milestone menampilkan label "Tahap selesai" meskipun masih ada to-do terbuka.
   - Hanya pengguna yang berhak mengubah program itu yang bisa memicu perubahan tahap. Anggota tim Setditjen atau direktorat lain yang hanya punya hak lihat tidak boleh.

7. PROPOSAL DAN PENCAIRAN DARI MILESTONE
   - Milestone TAHAP_PROPOSAL punya tombol cepat "Update tahap proposal". Tombol itu membuka form update tahap proposal (satuan dan massal) yang SUDAH ADA, terfilter ke tahap tersebut.
   - Milestone Pencairan Tahap I dan II juga punya tombol cepat "Update pencairan" yang memakai form pencairan yang SUDAH ADA.
   - Tombol hanya tampil untuk direktorat pemilik program, Setditjen, dan admin.
   - Update tahap proposal ikut meng-update tahapan program yang bersinggungan. Di R0, verifikasi aturan yang sudah ada di kode lalu tuliskan pemetaannya. Minimal:
     - proposal pertama masuk Kontrak Pendanaan → tahap "Pelaksanaan Program" (DAPT/DAPL) atau "Pelaksanaan" (APBN) mendapat actualStart,
     - semua proposal masuk Laporan Akhir → program selesai (maybeMarkProgramSelesai yang sudah ada).
     Jangan mengarang aturan lain. Kalau ada yang perlu diputuskan, tulis sebagai pertanyaan.
   - Tahap custom program tetap didukung dan otomatis jadi milestone.

=====================================================================
D. HALAMAN
=====================================================================
1. BERANDA (semua pengguna)
   - Paling atas: kalender (bulan/minggu) berisi to-do dari tim-tim pengguna sesuai deadline. Klik item membuka detail to-do.
   - Di bawahnya: timeline to-do, yaitu daftar to-do mendatang dikelompokkan per tanggal. To-do yang PIC-nya pengguna ditaruh paling atas, dan yang terlambat ditandai.
   - Lalu: milestone tim pengguna (program dan custom) dengan progres, deadline, dan tanda terlambat.
   - Admin tanpa tim melihat ringkasan semua unit, dengan filter unit/tim.
   - Minim grafik.

2. RUANG KERJA
   - /ruang-kerja: kartu unit utama yang boleh diakses (DPPM, DHK, DBTPP, Setditjen).
   - Klik unit → daftar tim di unit itu.
   - Klik tim → halaman tim.
   - HALAMAN TIM = SATU HALAMAN, TANPA TAB. Isinya:
     a. Header: nama tim, unit, progres tim.
     b. Milestone (bagian utama): milestone program dikelompokkan per program, lalu milestone custom. Tiap milestone bisa dibuka dan berisi checklist to-do: centang = SELESAI, dan ada cara cepat mengubah ke BERJALAN. Ada tombol tambah to-do langsung di bawah milestone, tombol cepat proposal/pencairan kalau relevan, dan banner konfirmasi tahap selesai.
     c. "To-do belum ada tim" dari milestone program, dengan tombol ambil/assign untuk koordinator.
     d. Timeline jadwal: milestone dan to-do berdasarkan deadline, tampilan minggu/bulan.
     e. Daftar tautan kerja (grup, deskripsi, pin).
     f. Filter: Minggu ini / Bulan ini / Semua, dan PIC.
     g. Tombol "+ Milestone" untuk milestone custom.
   - Pengguna yang hanya punya hak lihat (misalnya Setditjen di ruang kerja DPPM) melihat halaman yang sama tanpa tombol ubah.

3. PROGRAM
   - Pertahankan tampilan dan fitur yang ada: daftar, filter, detail, timeline, dokumen, proposal, ringkasan, dan semua aturan bisnis.
   - Tombol ubah hanya untuk direktorat pemilik, Setditjen, dan admin. Direktorat lain hanya melihat.
   - Di detail program, tampilkan setiap tahap beserta progres milestone, jumlah to-do, dan tautan ke milestone di ruang kerja.
   - Membuat program tetap memakai form yang ada. Setelah disimpan, milestone dan to-do otomatisnya langsung terbentuk.

4. RESEARCH KNOWLEDGE: tidak diubah.

5. MONITORING (khusus admin)
   - Daftar milestone yang LEWAT DEADLINE (semua jenis): unit, tim, program (kalau ada), deadline, berapa hari terlambat, progres, dan tautan ke milestone.
   - Log aktivitas: perubahan status to-do, milestone dibuat atau selesai, update tahap program, update tahap proposal, update pencairan. Bisa difilter per unit, tim, dan rentang tanggal, supaya progres tiap tim terlihat.

6. PENGATURAN (khusus admin)
   - Struktur unit dan tim, akun pengguna, keanggotaan (unit utama, tim, peran Koordinator/Anggota), kebijakan tim (anggota boleh membuat to-do atau tidak), dan audit log.
   - Hapus UI izin program per pengguna kalau di R0 diputuskan izin diturunkan dari unit.

=====================================================================
E. ATURAN YANG TIDAK BOLEH BERUBAH
=====================================================================
15 tahap DAPT/DAPL, 11 tahap APBN, tahap custom, fase PERUMUSAN/BERJALAN/SELESAI dan recomputeProgramState, aturan overdue, maybeMarkProgramSelesai, revisi target wajib NCE, impor Excel per baris dalam transaksi, ProposalStageHistory, pencairan 70/30 dan alur statusnya, soft delete archivedAt, proteksi /uploads. Semua perubahan tahap lewat milestone WAJIB memanggil service yang sudah ada, bukan menulis langsung ke tabel.

ASRI: semua tabel baru atau yang berubah tetap diblokir dari Text-to-SQL.

=====================================================================
F. LANGKAH KERJA
=====================================================================
R0. AUDIT DAN RENCANA (JANGAN CODING)
    Tulis docs/risbang-workspace/redesign-milestone.md berisi:
    - kondisi kode sekarang yang terdampak,
    - perubahan schema dan rencana migrasi data: backfill milestone program; milestone tim lama jadi CUSTOM; to-do lama tanpa milestone dimasukkan ke milestone CUSTOM "Tugas Umum" per tim (usulkan deadline-nya),
    - model akses baru dalam bentuk tabel per jenis akun,
    - pemetaan akun demo lama ke model baru,
    - pemetaan tahap proposal ke tahap program yang bersinggungan (hasil verifikasi kode),
    - endpoint baru, yang diubah, dan yang dihapus,
    - test yang ekspektasinya berubah dan alasannya,
    - pertanyaan untuk saya.
    BERHENTI dan tunggu persetujuan.

R1. Schema, migrasi, backfill, seed akun demo baru. Commit.
R2. Modul akses baru + engine milestone (pembuatan otomatis, progres, sinkron tahap, aturan assign tim) + test unit-nya. Commit.
R3. Ruang Kerja: halaman unit, daftar tim, halaman tim satu halaman. Commit.
R4. Beranda. Commit.
R5. Program: gating tombol baru, info milestone di detail, tombol cepat proposal/pencairan di milestone memakai form yang ada. Commit.
R6. Monitoring dan Pengaturan admin. Commit.
R7. Bersih-bersih: hapus Update Program, Monitoring berjenjang, tab tim, dan kode yang tidak dipakai. Perbarui CLAUDE.md, ARSITEKTUR.md, dokumen hak akses (bahasa sederhana, tanpa em-dash), dan README. Commit.

Setiap langkah: npm test dan build frontend harus lolos sebelum commit.

=====================================================================
G. TEST WAJIB
=====================================================================
- Regresi semua aturan bisnis di bagian E.
- Akses: admin penuh; DPPM lihat program DHK tapi 403 saat mengubah; Setditjen ubah program DPPM; DPPM tidak bisa membuka ruang kerja DHK; Setditjen bisa melihat ruang kerja DPPM tapi tidak mengubahnya; non-admin tidak bisa membuka Monitoring, Pengaturan, atau daftar anggota; picker PIC hanya mengembalikan id dan nama.
- Milestone: program baru membentuk milestone untuk semua tahap + 6 tahap proposal + 1 to-do per tahap program; tahap custom membentuk milestone; hitung progres 0/50/100; progres TAHAP_PROPOSAL dari proposal.
- Sinkron: to-do BERJALAN mengisi actualStart; konfirmasi selesai mengisi actualEnd lewat service; ditolak tidak mengubah apa pun; revisi deadline tanpa NCE ditolak; pengguna yang hanya punya hak lihat tidak bisa memicu perubahan tahap.
- Assign: tim DHK ditolak mengambil to-do program DPPM; tim Setditjen boleh; to-do milestone CUSTOM tidak bisa dipindah ke tim lain; to-do tanpa milestone ditolak.
- Kebocoran: perbarui test:leak untuk semua endpoint baru dan yang berubah.