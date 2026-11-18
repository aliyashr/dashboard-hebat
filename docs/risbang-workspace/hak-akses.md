# Hak akses Risbang Workspace

Dokumen ini menjelaskan siapa bisa melihat dan mengubah apa. Bahasanya sengaja sederhana. Rincian teknis ada di `ARSITEKTUR.md` bagian 4.

Akses seseorang dirakit dari tiga hal yang bisa digabung:

1. **Admin sistem** (ya atau tidak)
2. **Peran di unit** (Pimpinan, Koordinator, Anggota)
3. **Izin program per direktorat** (DPPM, DHK, DBTPP, atau semua)

Semua diatur admin di menu **Pengaturan**. Ringkasan singkatnya juga tampil di Pengaturan, di tab Struktur dan tab Izin.

## 1. Admin sistem: akses penuh

Admin sistem bisa melihat **dan** mengubah semuanya:

- semua unit dan semua ruang kerja tim (To-do, Milestone, Tautan);
- semua program dan proposal beserta semua aksinya (tambah, edit, tahapan, upload Excel, tahap proposal, pencairan, arsip);
- ruang Update Program untuk ketiga direktorat;
- Research Knowledge dan Monitoring untuk semua cakupan;
- Pengaturan: pengguna, struktur organisasi, izin, audit log, dan setelan aplikasi.

Admin bisa menambah, mengubah, memindah, dan menonaktifkan unit kerja (direktorat, sekretariat, bagian, subbagian, tim) dari Pengaturan tanpa mengubah kode. Pengecualiannya: tiga direktorat pemilik program (DPPM, DHK, DBTPP) tidak bisa dipindah atau dinonaktifkan, supaya program selalu punya pemilik.

Semua perubahan yang dibuat admin tetap tercatat di audit log.

Satu catatan: admin tidak otomatis menjadi anggota tim. Karena itu admin tidak muncul sebagai pilihan PIC tugas, kecuali ia memang ditambahkan sebagai anggota tim itu.

## 2. Peran di unit

### Pimpinan

Peran Pimpinan **hanya** bisa diberikan di unit bertipe Ditjen, Direktorat, Sekretariat, atau Bagian. Untuk Tim, Subbagian, dan Subdirektorat, pakai Koordinator. Aturan ini dicek di sistem; Pengaturan tidak menawarkan pilihan Pimpinan untuk unit lain.

Apa yang dilihat Pimpinan tergantung posisi unitnya:

| Posisi | Unit dan ruang kerja tim | Program dan proposal | Lainnya |
|---|---|---|---|
| Pimpinan Ditjen | Semua unit dan semua tim | Semua program ketiga direktorat | Research Knowledge, Monitoring semua cakupan |
| Pimpinan Direktorat (mis. DPPM) | Direktoratnya dan semua unit atau tim di bawahnya | Hanya program direktorat itu | Monitoring untuk unitnya |
| Pimpinan Bagian di bawah sebuah direktorat | Bagiannya dan semua unit di bawahnya | Hanya program direktorat induknya | Monitoring untuk unitnya |
| Pimpinan Sekretariat, atau Bagian di bawah Sekretariat | Unitnya dan semua unit di bawahnya | **Tidak ada**, karena Sekretariat tidak memegang program | Monitoring untuk unitnya |

- "Di bawahnya" berarti semua turunan dalam pohon organisasi, berapa pun dalamnya.
- Pimpinan **hanya melihat**. Untuk mengubah program, ia perlu izin program. Untuk mengubah isi tim, ia perlu menjadi Koordinator tim itu.
- Akses Pimpinan dihitung dari posisinya, bukan disimpan sebagai izin. Kalau peran Pimpinan dicabut, aksesnya hilang saat itu juga.

### Koordinator

Untuk tim, juga subbagian dan subdirektorat.

- **To-do:** membuat, mengubah, mengarsipkan, dan mengurutkan semua tugas di timnya.
- **Milestone:** satu-satunya peran (selain admin) yang boleh membuat, mengubah, dan mengarsipkan milestone.
- **Tautan:** mengelola grup tautan dan tautan.
- Monitoring untuk timnya.

### Melihat tim lain di direktorat yang sama (berlaku untuk Koordinator dan Anggota)

Koordinator dan anggota sebuah tim **bisa melihat** ruang kerja (to-do, milestone, kalender, tautan) **semua tim lain di direktorat atau sekretariat yang sama**. Contoh: anggota Tim Produk melihat Tim Hilirisasi dan Industri, Sub Direktorat Kemitraan, Sub Bagian Tata Usaha DHK, dan unit DHK lainnya. Mereka tidak melihat tim di direktorat lain.

Ini hanya **melihat**. Membuat, mengubah, dan menghapus tetap hanya di timnya sendiri. Tim lain tampil di Ruang Kerja pada bagian "Tim lain yang bisa Anda pantau".

### Anggota

- Melihat ruang kerja timnya (dan, baca saja, tim lain di direktorat yang sama).
- Mengubah deskripsi dan status tugas tempat ia menjadi PIC atau pendukung.
- Membuat tugas bila kebijakan tim mengizinkan semua anggota membuat tugas.
- Tidak bisa mengelola milestone.

## 3. Izin program (per direktorat)

| Izin | Gunanya |
|---|---|
| Lihat program | Membuka Program & Proposal (hanya baca) |
| Kelola program | Tambah, edit, dan arsipkan program |
| Update tahapan program | Isi realisasi tahap, revisi target (NCE), mulai aktual, dokumen tahap, tahap kustom |
| Upload proposal | Impor Excel dan arsipkan proposal |
| Update tahap proposal | Pindahkan proposal antartahap, satuan atau massal |
| Update pencairan | Ubah status pencairan tahap 1 (70%) dan tahap 2 (30%) |
| Lihat knowledge | Membuka Research Knowledge |

Setiap izin bisa dibatasi ke satu direktorat atau beberapa, atau berlaku untuk semua direktorat.

Siapa pun yang punya izin update tahapan, update tahap proposal, atau update pencairan di sebuah direktorat otomatis mendapat ruang **Update Program** direktorat itu.

## 4. To-do, Milestone, dan Update Program itu terpisah

Ketiganya modul yang berbeda, masing-masing dengan halaman dan aturan ubahnya sendiri.

| Modul | Tempat | Siapa yang boleh mengubah |
|---|---|---|
| To-do | Tab To-do di halaman tim | Koordinator; Anggota sesuai kebijakan tim; admin |
| Milestone | Tab Milestone di halaman tim | Hanya Koordinator tim dan admin |
| Update Program | Ruang Update Program per direktorat | Hanya pemegang izin update di direktorat itu, dan admin |

- Tab Milestone hanya menampilkan progres dari tugas yang terhubung. Tugas tetap dibuat dan diubah di To-do.
- Di Beranda, "Pekerjaan saya" punya tiga blok terpisah, masing-masing dengan jumlahnya sendiri:
  - **Tugas saya:** tugas tempat saya PIC atau pendukung.
  - **Milestone tim saya:** milestone di tim saya yang targetnya dalam 7 hari atau sudah terlambat, dan belum selesai.
  - **Update Program jatuh tempo:** hanya tampil kalau saya punya izin update tahapan.
- Monitoring menampilkan angka ketiganya secara terpisah (tahapan program overdue, tugas terlambat, milestone lewat target), tidak dijumlahkan.

## 5. Peran bisa digabung

Satu orang boleh punya beberapa peran dan izin. Cakupan akhirnya adalah gabungan semuanya. Contoh: Pimpinan DPPM yang juga Koordinator sebuah tim di Sekretariat, dan punya izin update pencairan DHK, akan:

- melihat program DPPM (dari peran Pimpinan) dan DHK (dari izin);
- melihat semua tim di bawah DPPM;
- mengelola tim Sekretariatnya;
- mendapat ruang Update Program DHK.

Data di luar cakupan dijawab "tidak ditemukan" oleh sistem, supaya keberadaannya pun tidak terbuka.

## 6. Akun demo

| Akun | Kata sandi | Kombinasinya | Yang ia alami |
|---|---|---|---|
| `admin@gmail.com` | `admin12345678` | Admin sistem | Semua menu. Melihat dan mengubah semuanya. |
| `supervisor@gmail.com` | `supervisor123` | Pimpinan Ditjen (ditambah izin lama "lihat semua program" dan Knowledge) | Melihat semua program dan semua tim, Research Knowledge, Monitoring. Tanpa tombol aksi. |
| `pimpinan-dppm@gmail.com` | `pimpinandppm123` | Pimpinan DPPM | Melihat program DPPM saja (DHK dan DBTPP tidak ditemukan), semua tim di bawah DPPM, Monitoring DPPM. Tanpa aksi. |
| `pimpinan-setditjen@gmail.com` | `pimpinansetditjen123` | Pimpinan Sekretariat Ditjen | Tanpa menu Program. Melihat 2 Bagian dan 7 Tim di bawah Sekretariat, Monitoring Sekretariat. |
| `updater@gmail.com` | `updater123` | Semua izin program untuk semua direktorat; Anggota Bagian Program dan Pelaporan | Semua tombol aksi program, Update Program ketiga direktorat, Research Knowledge |
| `dppm@gmail.com`, `dhk@gmail.com`, `dbtpp@gmail.com` | `dppm12345678`, `dhk123456789`, `dbtpp1234567` | Lihat, kelola, dan update tahapan untuk direktoratnya; Koordinator atau Anggota tim di direktoratnya | Program direktoratnya saja, Update Program direktoratnya, ruang kerja timnya |

Akun lama (updater, operator per direktorat, supervisor) berperilaku sama seperti sebelum Risbang Workspace dibangun. Ini diuji otomatis dengan `npm run test:access` dan `npm run test:regression`.
