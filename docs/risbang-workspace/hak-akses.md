# Hak akses Risbang Workspace

Dokumen ini menjelaskan siapa bisa melihat dan mengubah apa. Bahasanya sengaja sederhana. Rincian teknis ada di `redesign-milestone.md` bagian 4 dan `ARSITEKTUR.md` bagian 10.

Berlaku sejak 20 November 2026.

## 1. Gambaran singkat

Hak akses seseorang ditentukan oleh dua hal:

1. **Admin atau bukan.** Admin dipegang pimpinan Ditjen dan bisa melakukan semuanya.
2. **Unit utama dan peran di tim.** Pengguna lain berada di satu unit utama (DPPM, DHK, DBTPP, atau Setditjen) lewat satu atau lebih tim di bawahnya. Di tiap tim ia menjadi Koordinator atau Anggota.

Tidak ada lagi izin program per orang. Hak mengubah program mengikuti unit utama.

Semua pengaturan unit, tim, akun, dan keanggotaan dilakukan admin di menu **Pengaturan**.

## 2. Menu

| Menu | Admin | Pengguna DPPM, DHK, DBTPP | Pengguna Setditjen |
|---|---|---|---|
| Beranda | Ya | Ya | Ya |
| Ruang Kerja | Ya | Ya | Ya |
| Program | Ya | Ya | Ya |
| Research Knowledge | Ya | Ya | Ya |
| Monitoring | Ya | Tidak | Tidak |
| Pengaturan | Ya | Tidak | Tidak |

## 3. Siapa bisa apa

| Hal | Admin | Pengguna DPPM, DHK, DBTPP | Pengguna Setditjen |
|---|---|---|---|
| Ruang kerja yang bisa dibuka | Semua tim | Tim di direktoratnya saja | Tim Setditjen, dan melihat tim ketiga direktorat |
| Ruang kerja yang bisa diubah | Semua tim | Tim tempat ia menjadi anggota | Tim Setditjen tempat ia menjadi anggota. Tim direktorat hanya dilihat |
| Melihat program dan proposal | Semua | Semua program ketiga direktorat | Semua |
| Mengubah program, tahapan, proposal, tahap proposal, pencairan | Semua | Program direktoratnya saja | Semua program |
| Research Knowledge | Ya | Ya | Ya |
| Daftar anggota, unit, akun | Ya | Tidak. Hanya bisa memilih nama PIC dari tim | Tidak. Hanya bisa memilih nama PIC dari tim |

Semua anggota tim di sebuah direktorat, baik Koordinator maupun Anggota, boleh mengubah program direktorat itu.

## 4. Di dalam tim

| Aksi | Koordinator | Anggota |
|---|---|---|
| Membuat, mengubah, menghapus, mengurutkan to-do | Semua to-do tim | Membuat to-do bila kebijakan tim mengizinkan |
| Mengubah status dan deskripsi to-do | Semua to-do tim | To-do tempat ia menjadi PIC atau pendukung |
| Mengambil atau meng-assign to-do milestone program | Ya | Tidak |
| Membuat dan mengubah milestone tim (custom) | Ya | Tidak |
| Mengelola tautan kerja | Ya | Sesuai kebijakan tautan |

Kebijakan tim ("semua anggota boleh membuat to-do" atau "hanya koordinator") diatur admin di Pengaturan.

## 5. Milestone dan to-do

Semua pekerjaan dilakukan lewat to-do yang melekat ke milestone di Ruang Kerja.

| Jenis milestone | Dibuat oleh | Tampil di |
|---|---|---|
| Tahap program | Sistem, otomatis untuk setiap tahap program | Semua tim di direktorat pemilik program. Setditjen dan admin juga bisa melihat |
| Tahap proposal | Sistem, enam per program (Kontrak Pendanaan sampai Laporan Akhir) | Sama seperti tahap program |
| Milestone tim (custom) | Koordinator tim atau admin | Tim pembuatnya saja |

Aturan penting:

- Setiap to-do wajib melekat ke satu milestone dan wajib punya deadline.
- To-do milestone program DPPM boleh dipegang tim DPPM mana pun atau tim Setditjen. Tim DHK tidak boleh. Aturan yang sama berlaku untuk DHK dan DBTPP.
- To-do milestone tim hanya untuk tim pemiliknya.
- Setiap tahap program otomatis mendapat satu to-do yang belum dipegang tim. Koordinator mana pun yang memenuhi syarat bisa mengambilnya.
- Saat to-do pertama mulai dikerjakan, tahap program dicatat mulai. Saat semua to-do selesai, sistem menawarkan "Tandai tahap selesai?". Tahap baru dianggap selesai setelah dikonfirmasi oleh orang yang berhak mengubah program itu.
- Mengubah deadline milestone tahap program sama dengan merevisi target tahap, dan wajib mengisi alasan (NCE).

## 6. Jawaban sistem saat akses ditolak

- **Tidak ditemukan (404):** data di luar yang boleh dilihat. Keberadaannya pun tidak dibuka. Contoh: pengguna DPPM membuka ruang kerja DHK.
- **Akses ditolak (403):** data terlihat tetapi tidak boleh diubah. Contoh: pengguna DPPM mengubah program DHK, atau pengguna Setditjen menambah milestone di tim DPPM.

## 7. ASRI (asisten AI)

ASRI hanya membaca data yang boleh dilihat penanya di aplikasi. Aturannya sama dengan bagian 3 sampai 5.

| Data | Yang terbaca ASRI |
|---|---|
| Program, proposal, jadwal tahap, pencairan | Semua (program yang diarsipkan tidak ikut) |
| Tim, to-do, milestone tim, tautan | Tim yang ruang kerjanya boleh dilihat penanya |
| Milestone tahap program dan tahap proposal | Program milik direktorat yang ruang kerjanya boleh dilihat penanya |
| Anggota tim | Tim tempat penanya menjadi anggota (admin: semua) |
| Pengguna | Nama saja, tanpa email dan kata sandi |
| Log aktivitas | Khusus admin |
| Riwayat chat orang lain, izin lama, pengaturan aplikasi | Tidak pernah |

ASRI bisa menjawab pertanyaan tentang "saya" dan "tim saya" (misalnya "to-do saya yang terlambat"), karena ia tahu siapa penanya, unit utamanya, dan tim-timnya.

ASRI mengingat percakapan dalam satu sesi. Riwayatnya diambil dari sesi obrolan penanya sendiri yang tersimpan di database.

## 8. Akun demo

| Akun | Kata sandi | Jenis | Yang ia alami |
|---|---|---|---|
| `admin@gmail.com` | `admin12345678` | Admin | Semua menu, melihat dan mengubah semuanya |
| `setditjen@gmail.com` | `setditjen1234` | Setditjen, Koordinator Sespim Sesditjen | Mengubah semua program, melihat ruang kerja ketiga direktorat, mengelola timnya |
| `dppm@gmail.com` | `dppm12345678` | DPPM, Koordinator Tim Riset dan Anggota Tim Konsorsium | Ruang kerja DPPM, mengubah program DPPM, melihat program lain |
| `dhk@gmail.com` | `dhk123456789` | DHK, Koordinator Tim Produk | Ruang kerja DHK, mengubah program DHK |
| `dbtpp@gmail.com` | `dbtpp1234567` | DBTPP, Koordinator Tim Kompetensi | Ruang kerja DBTPP, mengubah program DBTPP |

Perilaku ini diuji otomatis dengan `npm run test:access`, `npm run test:leak`, `npm run test:milestone`, `npm run test:asri`, dan `npm run test:browser`.
