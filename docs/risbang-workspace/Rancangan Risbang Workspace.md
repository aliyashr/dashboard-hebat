# Rancangan Pengembangan Risbang Workspace

Versi revisi, 16 November 2026. Dokumen ini menggantikan brief awal dan sudah memuat semua keputusan yang disepakati saat penyusunan wireframe.

---

## 1. Konteks dan Tujuan

Aplikasi **Dashboard Program Strategis Ditjen Risbang** yang sudah berjalan akan dikembangkan menjadi platform terintegrasi bernama sementara **Risbang Workspace**.

Aplikasi yang ada saat ini memonitor program riset strategis: tahapan program, proposal penelitian, pencairan dana, Research Knowledge, dan asisten AI ASRI.

Dari Sistem Manajemen Kepanitiaan KSTI 2026 diambil **konsep** manajemen pekerjaannya: ruang kerja per tim, to-do, milestone, kalender, tautan kerja, dan pemantauan progres. Teknologi KSTI (Next.js, Supabase) **tidak** dibawa.

**Tujuan utama:** satu platform tempat seluruh unit Ditjen Risbang mengelola pekerjaan rutin sekaligus memantau dan memperbarui program riset, dengan alur yang sederhana dan tidak membingungkan.

Prinsip:

1. Setelah login, pengguna langsung tahu pekerjaan dan tanggung jawabnya.
2. Setiap tim punya ruang kerja sendiri, dan setiap direktorat pemilik program punya ruang Update Program sendiri.
3. Pimpinan bisa memantau progres semua unit di bawah kewenangannya.
4. Kerja rutin tim dan update program dipisah supaya aturan bisnisnya tidak bercampur.
5. Navigasi sesederhana mungkin, dengan sesedikit mungkin menu dan langkah.
6. Tidak ada duplikasi data atau fitur. Data program tetap satu sumber.
7. Semua aturan bisnis Dashboard Program Strategis yang sudah berjalan dipertahankan.

---

## 2. Struktur Organisasi

Hierarki utama: **Direktorat Jenderal Riset dan Pengembangan**, dengan empat unit di bawahnya.

### A. Direktorat Bina Talenta Penelitian dan Pengembangan (DBTPP)
- Tim Artikel Ilmiah
- Tim Ekosistem Peneliti
- Tim Kawasan Sains dan Teknologi
- Tim Kompetensi
- Direktur, Sespim Direktur, Subbagian Tata Usaha

### B. Direktorat Hilirisasi dan Kemitraan (DHK)
- Bagian Keuangan dan Umum
- Sub Direktorat Kemitraan
- Tim Hilirisasi dan Industri
- Tim Produk
- Direktur, Sespim Direktur, Subbagian Tata Usaha

### C. Direktorat Penelitian dan Pengabdian kepada Masyarakat (DPPM)
- Tim Konsorsium
- Tim Pengabdian kepada Masyarakat
- Tim Riset
- Direktur, Sespim Direktur, Subbagian Tata Usaha

### D. Sekretariat Direktorat Jenderal
- Bagian Keuangan dan Umum
- Bagian Program dan Pelaporan
- Tim Akuntansi dan Pelaporan
- Tim Hukum, Tatalaksana, dan Administrasi Kepegawaian
- Tim Keuangan
- Tim Komunikasi
- Tim Logistik
- Tim Perbendaharaan
- Tim Tenaga Ahli Direktur Jenderal
- Sekretaris Ditjen, Sespim, dan beberapa penugasan gabungan

**Catatan:**
- Daftar ini struktur awal. Jabatan atau penugasan gabungan tidak otomatis menjadi tim kerja. Admin harus bisa mengonfigurasi unit, subunit, dan tim lewat aplikasi tanpa mengubah kode.
- **Hanya DPPM, DHK, dan DBTPP yang memiliki program.** Sekretariat tidak memiliki program.

---

## 3. Peran dan Hak Akses

Struktur organisasi dipisahkan dari kewenangan aplikasi. Akses ditentukan oleh **keanggotaan unit** dan **permission** yang ditetapkan admin. **Tidak ada PIN** seperti di KSTI.

### Peran keanggotaan (per unit)

| Peran | Kewenangan |
|---|---|
| **Pimpinan** (di unit Ditjen atau direktorat) | Melihat semua unit di bawahnya, termasuk progres kerja dan program. Hanya baca, kecuali punya peran atau permission lain. |
| **Koordinator tim** | Mengelola ruang kerja timnya: tugas, milestone, PIC, tautan. Memantau progres anggota. |
| **Anggota tim** | Melihat ruang kerja timnya. Mengubah tugas yang dia PIC atau pendukung, sesuai aturan tim. |

Satu pengguna boleh menjadi anggota beberapa unit dengan peran berbeda.

### Permission program (per pengguna, dengan cakupan direktorat)

- Kelola program (buat dan edit)
- Update tahapan program
- Upload proposal
- Update tahapan proposal
- Update pencairan
- Lihat Research Knowledge

Cakupan permission hanya bisa diisi **DPPM, DHK, DBTPP, atau Semua**.

### Admin sistem

Mengelola akun, struktur organisasi, keanggotaan, permission, audit log, dan pengaturan aplikasi.

### Pemetaan role lama

| Role lama | Menjadi |
|---|---|
| UPDATER | Semua permission program, cakupan Semua |
| OPERATOR | Kelola program + update tahapan program, cakupan direktoratnya. Tanpa upload proposal, pencairan, dan Knowledge (sama seperti sekarang). |
| SUPERVISOR | Tanpa permission ubah, bisa melihat semua program, proposal, dan Knowledge |

Endpoint yang sudah ada harus berperilaku sama persis setelah pemetaan ini.

---

## 4. Navigasi

Menu utama:

1. **Beranda**
2. **Ruang Kerja**
3. **Program & Proposal**
4. **Research Knowledge**
5. **Monitoring**

Tambahan:
- **Pengaturan**, hanya tampil untuk admin.
- **Profil**.
- **ASRI** sebagai floating assistant di semua halaman.

Aturan:
- Menu dan tombol yang tidak sesuai kewenangan pengguna tidak ditampilkan. Pengecekan tetap dilakukan di backend.
- Tidak ada menu terpisah untuk setiap direktorat, tim, to-do, milestone, atau kalender.
- **Menu Panel Admin lama dihapus.** Aksinya pindah ke halaman Program & Proposal dan ruang Update Program.

### Asal tiap menu

| Menu baru | Status | Asal |
|---|---|---|
| Beranda | Baru | Ide Beranda KSTI, tanpa hitung mundur hari H |
| Ruang Kerja | Diubah | /divisi KSTI. Divisi menjadi tim, PIN menjadi keanggotaan. Ditambah ruang Update Program per direktorat. |
| Program & Proposal | Diubah | /programs, /proposals, dan aksi dari /admin |
| Monitoring | Baru | /proyek KSTI dan kartu metrik /programs |
| Research Knowledge | Tetap | /knowledge |
| Pengaturan | Diubah | /pm KSTI dan pengelolaan akun |
| Profil | Diubah | Tanpa fitur tambah akses pakai PIN |

### Yang tidak dibawa dari KSTI

- PIN divisi dan pembatasan percobaan PIN
- Hitung mundur hari H dan pengaturan acara
- Data Produk Pameran (khusus KSTI)
- Peran Pemantau (digantikan peran Pimpinan)

---

## 5. Beranda

Halaman pertama setelah login. Isinya hanya apa yang perlu diperhatikan pengguna. Minim grafik.

**Ringkasan pekerjaan** (bisa difilter Minggu Ini atau Bulan Ini)
- Tugas aktif, selesai, terlambat, dan tenggat dalam 3 hari.

**Pekerjaan saya**, dalam dua kelompok terpisah:
1. **Tugas tim**: tugas yang menjadikan pengguna PIC atau pendukung.
2. **Update program jatuh tempo**: diambil dari ruang Update Program, hanya untuk direktorat yang pengguna punya permission-nya.

Urutan: yang terlambat dulu, lalu tenggat terdekat.

**Program yang perlu perhatian** (hanya program yang boleh dilihat pengguna)
- Tahapan program overdue.
- Proposal yang perlu diperbarui.
- Pencairan yang perlu ditindaklanjuti.

**Akses cepat**, tiap tombol hanya muncul bila pengguna punya kewenangannya:
- Tambah tugas, tambah program, upload proposal, update tahapan program, update pencairan.

**Aktivitas terbaru**
- Perubahan tugas dan milestone, pembaruan tahapan program, pembaruan proposal. Hanya untuk unit dan program yang boleh dilihat pengguna.

---

## 6. Ruang Kerja

Ruang Kerja punya **dua jenis ruang yang tidak saling bertaut**.

### Halaman pilih ruang kerja

Isinya, dari atas ke bawah:
1. **Update Program**: kartu per direktorat (DPPM, DHK, DBTPP), hanya untuk pengguna yang punya permission program di direktorat itu. Kartu menampilkan jumlah tahap overdue, tahap jatuh tempo, proposal, dan pencairan yang perlu tindak lanjut.
2. **Tim saya**: tim tempat pengguna menjadi anggota atau koordinator.
3. **Semua tim yang bisa diakses**, dikelompokkan per direktorat atau sekretariat, dengan pencarian.

Tim yang tidak bisa diakses tidak ditampilkan.

### A. Ruang Update Program (per direktorat)

Antrean "apa yang perlu di-update sekarang" untuk satu direktorat.

- **Tidak ada tugas yang diketik manual.** Semua dihitung otomatis dari jadwal tahapan program, status proposal, dan status pencairan.
- Filter: Minggu Ini, Bulan Ini, Semua, dan pilih program.
- Empat kelompok:
  1. Tahapan overdue (aturan overdue yang sudah ada).
  2. Tahapan jatuh tempo pada periode (berdasarkan target selesai).
  3. Proposal yang perlu pindah tahap.
  4. Pencairan yang dikembalikan atau tertahan.
- Klik item membuka **form yang sama** dengan di menu Program & Proposal, di panel samping. Data tetap satu sumber.

Workflow:
1. Pengelola program membuka Update Program direktoratnya.
2. Melihat apa yang overdue atau jatuh tempo minggu ini.
3. Membuka item, mengisi tanggal aktual, revisi target dengan alasan NCE bila perlu, atau mengunggah dokumen.
4. Item hilang dari antrean setelah selesai, dan status program dihitung ulang dengan aturan yang sudah ada.

### B. Ruang Kerja Tim

Adaptasi dari ruang kerja divisi KSTI. Alamatnya mengikuti pola Ruang Kerja › DPPM › Tim Riset.

Header menampilkan koordinator, jumlah anggota, peran pengguna, dan progres tim.

#### Tab To-do
- Tambah, edit, dan hapus tugas (soft delete).
- Judul, deskripsi, PIC utama, anggota pendukung, tenggat.
- Status: Belum Mulai, Berjalan, Selesai.
- Milestone **opsional**. Pekerjaan rutin boleh tanpa milestone.
- Filter Minggu Ini, Bulan Ini, Semua. Pencarian, filter PIC, pengurutan.
- Urutan bisa digeser dengan drag-and-drop.
- Detail tugas tampil di panel samping.
- **Tugas tim tidak ditautkan ke program, tahapan, atau proposal** di versi ini.
  - Direvisi 17 November 2026: tugas tim tetap tidak ditautkan, tetapi ada rencana kerja program terpisah (Program -> Milestone -> Sub-milestone -> Tugas). Lihat ARSITEKTUR.md 5.9.

#### Tab Milestone
- Judul, deskripsi, target tanggal, ditampilkan sebagai garis waktu.
- Progres dihitung otomatis dari tugas di dalamnya.
- Milestone yang lewat target dan belum selesai ditandai terlambat.
- Milestone yang masih punya tugas aktif tidak bisa dihapus.

#### Tab Kalender
- Tampilan harian, mingguan, dan bulanan.
- Tenggat tugas dan target milestone.
- Filter PIC dan periode. Klik agenda membuka detailnya.

#### Tab Tautan
- Google Docs, Sheets, Slides, Drive, Forms, Canva, dan lainnya.
- Bisa dikelompokkan, diberi deskripsi, dan disematkan.
- Bisa diatur siapa yang boleh mengubah: koordinator saja atau semua anggota.

Workflow:
1. Koordinator membuat milestone bila perlu.
2. Koordinator atau anggota berwenang membuat tugas, menentukan PIC dan tenggat.
3. PIC memperbarui status.
4. Progres tim dan milestone terhitung otomatis.

---

## 7. Pekerjaan Mingguan dan Bulanan

Satu sistem tugas saja, tanpa modul terpisah.

- Tampilan Minggu Ini, Bulan Ini, Semua, berdasarkan tenggat (zona waktu Asia/Jakarta).
- Cara filter yang sama dipakai di ruang Update Program, dengan dasar target selesai tahapan.
- Milestone dipakai untuk target yang lebih besar.

Contoh:

Milestone: Evaluasi Program November 2026
- Minggu 1: Pengumpulan laporan
- Minggu 2: Validasi data
- Minggu 3: Evaluasi capaian
- Minggu 4: Finalisasi laporan

Tugas berulang otomatis **belum** dibuat di versi awal.

---

## 8. Program & Proposal

Menu ini menggabungkan halaman /programs, /programs/:id, /proposals, dan aksi Panel Admin lama. **Aturan bisnis tidak berubah.**

**Kepemilikan:** setiap program dimiliki satu direktorat, yaitu DPPM, DHK, atau DBTPP. Program tidak ditempel ke tim.

### Tab Program
- Daftar program dengan pencarian dan filter (direktorat, sumber dana, fase, tahun).
- Kolom tahap aktif, fase, serapan, dan jumlah update jatuh tempo.
- Kartu metrik, sebaran anggaran, dan progres per direktorat tetap ada.
- Detail program: pemilik direktorat, sumber dana, pagu, realisasi. Tab Timeline, Proposal, Dokumen, dan Riwayat (revisi jadwal beserta alasan NCE).
- Ringkasan proposal per tahap, dengan tautan ke ruang Update Program direktorat pemiliknya.

### Tab Proposal
- Ringkasan, statistik keuangan, status per tahap.
- Daftar proposal dengan filter program dan institusi, berpaginasi.
- Detail: abstrak, info, tahapan, pencairan, luaran, riwayat.

### Aksi (hanya tampil bila punya permission untuk direktorat program itu)
- Tambah dan edit program.
- Update tahapan program dan revisi jadwal.
- Upload Excel proposal.
- Update tahapan proposal, satuan dan massal.
- Update pencairan.

Form untuk aksi-aksi ini sama dengan yang dipakai di ruang Update Program.

### Aturan yang dipertahankan
- 15 tahapan DAPT/DAPL, 11 tahapan APBN, dan tahapan custom.
- Fase Perumusan, Berjalan, Selesai beserta cara perhitungannya.
- Aturan overdue dan aturan penyelesaian program.
- Revisi target wajib alasan NCE.
- Impor Excel per baris dalam transaksi sendiri, beserta catatan impornya.
- Riwayat tahapan proposal.
- Pencairan 70/30 dan alur statusnya.
- Arsip (soft delete), bukan hapus permanen.
- Proteksi file /uploads.

---

## 9. Hubungan Ruang Kerja dan Program

Supaya tidak bertabrakan, keduanya dipisah tegas:

1. **Update program** dikerjakan di ruang Update Program direktorat atau di menu Program & Proposal. Keduanya memakai data dan form yang sama.
2. **Kerja rutin tim** dikerjakan di Ruang Kerja Tim.
3. Tugas tim **tidak** ditautkan ke program di versi ini. Dengan begitu tidak ada risiko pengguna mendapat akses ke data program hanya karena bisa melihat sebuah tugas.
4. Menyelesaikan tugas tim tidak pernah mengubah status tahapan program.
5. Keduanya bertemu hanya di **Beranda** (dua kelompok di "Pekerjaan saya") dan di **Monitoring**.
6. Tautan tugas ke program bisa ditambahkan nanti sebagai label opsional bila memang dibutuhkan.

---

## 10. Monitoring

Halaman ringkasan untuk pimpinan dan koordinator. Utamakan yang butuh perhatian, bukan banyak grafik.

### Akses
- Pimpinan Ditjen: semua unit, hanya baca.
- Pimpinan direktorat: terkunci di direktoratnya.
- Koordinator: hanya timnya.
- Pengguna lain tidak bisa membuka Monitoring.

### Isi
- Pilih cakupan (Ditjen, Direktorat, Tim) dan periode.
- **Perlu perhatian**: tahapan overdue, tugas terlambat, milestone lewat target, pencairan dikembalikan. Klik untuk melihat detailnya.
- **Tabel per unit**: progres tugas, jumlah terlambat, program aktif, tahap overdue, serapan.
  - Kolom program hanya untuk DPPM, DHK, DBTPP.
  - Baris Sekretariat ditulis "Tidak memegang program".
  - Di level tim tidak ada kolom program.
- Klik baris untuk turun satu level.
- **Level tim**: tugas per PIC dan progres milestone.
- Satu grafik tren: tugas selesai dibanding terlambat per minggu.

---

## 11. Research Knowledge

Tidak diubah pada tahap awal: peta persebaran institusi, top institusi, topik penelitian, katalog riset, dan detail penelitian.

---

## 12. ASRI

Arsitektur AI tetap: FastAPI, Gemma lewat vLLM, Text-to-SQL, RAG regulasi, memori jangka panjang, ringkasan eksekutif, dan analisis kendala.

- Tabel baru (organisasi, keanggotaan, tugas, milestone, tautan) **diblokir** dari Text-to-SQL sampai ada integrasi resmi.
- Integrasi data Ruang Kerja masuk pengembangan lanjutan, dengan aturan akses yang sama dengan aplikasi. Contoh pertanyaan nanti:
  - Apa pekerjaan Tim Riset yang belum selesai minggu ini?
  - Tim mana yang punya tugas overdue terbanyak?
  - Program apa yang mengalami keterlambatan?
  - Buatkan ringkasan progres DPPM bulan ini.

---

## 13. Pengaturan (admin)

- **Pengguna**: tambah, nonaktifkan, tetapkan admin.
- **Struktur organisasi**: pohon unit yang bisa ditambah, diubah, dipindah, dan dinonaktifkan. Unit yang masih punya anggota atau tugas aktif hanya bisa dinonaktifkan.
- **Keanggotaan**: anggota per unit dengan peran Pimpinan, Koordinator, atau Anggota.
- **Izin**: permission program per pengguna beserta cakupan direktoratnya.
- **Audit log**: siapa mengubah apa, bisa difilter.
- **Aplikasi**: pengaturan umum.

---

## 14. Teknologi

Arsitektur yang ada dipertahankan:

- Frontend: React 19, Vite, TypeScript, TanStack Query, Tailwind, Chart.js, Leaflet.
- Backend: Node.js Express 5 (CommonJS), pola route, controller, services per modul.
- Database: PostgreSQL lewat Prisma 7.
- AI: Python FastAPI (ai_orchestrator).
- Auth: JWT yang sudah ada, dengan pengecekan akses berbasis keanggotaan dan permission di backend.

Tidak memakai Next.js, Supabase, atau RLS Supabase dari aplikasi KSTI. Realtime tidak wajib. Cukup invalidasi data dan refresh berkala.

---

## 15. Prioritas Pengembangan

### Fase 1: Fondasi
- Audit aplikasi yang ada.
- Struktur organisasi, keanggotaan, permission, dan pemetaan role lama.
- Navigasi baru, dengan Panel Admin dilebur.

### Fase 2: Ruang Kerja
- Kerja Tim: to-do, milestone, kalender, tautan, filter mingguan dan bulanan.
- Update Program per direktorat.

### Fase 3: Program & Proposal dan Pengaturan
- Penggabungan menu Program & Proposal dengan aksi berbasis permission.
- Halaman Pengaturan dan Profil.

### Fase 4: Beranda dan Monitoring
- Beranda personal dan akses cepat.
- Monitoring dengan drill-down Ditjen, Direktorat, Tim.

### Fase 5: Lanjutan
- Notifikasi.
- Tugas berulang.
- Ekspor laporan kerja.
- ASRI untuk data Ruang Kerja.
- Ringkasan otomatis.
- (Opsional) tautan tugas tim ke program.

Urutan eksekusi teknisnya, termasuk pembagian jalur paralel, ada di file `prompt-claude-code-risbang-workspace.md`.

---

## 16. Rujukan Wireframe

Wireframe hitam putih hanya untuk tata letak dan alur, bukan gaya visual. Teks dalam kurung siku adalah contoh data.

| File | Halaman |
|---|---|
| wf-0-navigasi.png | Peta perubahan navigasi |
| wf-1-beranda.png | Beranda |
| wf-2a-ruang-kerja.png | Pilih ruang kerja |
| wf-2b-todo.png, wf-2b-milestone.png, wf-2b-kalender.png, wf-2b-tautan.png | Ruang Kerja Tim |
| wf-2c-update-program.png | Update Program per direktorat |
| wf-3-program.png | Program & Proposal |
| wf-4-monitoring.png | Monitoring |
| wf-5-pengaturan.png | Pengaturan |

---

## 17. Hal yang Masih Perlu Dikonfirmasi

1. **Struktur organisasi final**: mana yang benar-benar tim kerja dan mana yang hanya jabatan atau penugasan gabungan.
2. **Akses tim Sekretariat ke pencairan**: apakah Tim Keuangan atau Tim Perbendaharaan perlu permission update pencairan untuk direktorat tertentu?
3. **Kriteria "proposal perlu pindah tahap"**: misalnya lebih dari sekian hari di satu tahap. Berapa batasnya?
4. **Siapa yang boleh membuat tugas**: hanya koordinator, atau semua anggota tim?
5. **Pimpinan direktorat**: cukup melihat, atau boleh juga menugaskan pekerjaan ke tim di direktoratnya?
6. **Akun pengguna**: tetap login email dan password seperti sekarang, atau perlu SSO instansi?