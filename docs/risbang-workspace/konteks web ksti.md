nah sekarang pahami yg webku ini



## Sistem Manajemen Kepanitiaan KSTI 2026

**Apa ini:** web internal untuk panitia KSTI 2026. Isinya to-do, milestone, kalender tenggat, dan tautan kerja per divisi, ditambah dashboard data produk pameran. Perubahan dari satu orang langsung muncul di layar anggota lain (realtime).

**Teknologi:**

- Next.js 16 (App Router), React 19, Tailwind CSS 4, shadcn/ui (base-ui), dan TanStack Query.
- Supabase sebagai database Postgres, untuk login, dan untuk realtime.
- Deploy di Vercel.
- Semua aturan akses dijaga di database (Row Level Security dan fungsi SQL), bukan hanya di tampilan.

### Divisi dan peran

**Divisi.** Ada lima divisi, masing-masing dengan subdivisi yang dipakai sebagai label to-do:

| Divisi                            | Subdivisi                                                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Project Management (PM)           | tidak ada                                                                                                                                                                                        |
| Kesekretariatan dan Data          | Kesekretariatan, Data                                                                                                                                                                            |
| Keuangan, Kemitraan, dan Logistik | Keuangan, Kemitraan, Logistik                                                                                                                                                                    |
| Media, Humas, dan Protokol        | Media, Humas, Protokol                                                                                                                                                                           |
| Materi dan Acara                  | Materi, Acara, serta rincian per mata acara: Plenary, In3 Forum, Hackathon Demo Day, Pameran, Business Clinic, Business Matching, Diskusi Panel Ahli, Innovation Tour, Tennovex, Robot Challenge |

**Peran:**

- **Anggota:** bisa mengubah data divisi asalnya. Divisi lain yang dibuka dengan PIN hanya bisa dilihat. Satu akun bisa punya divisi tambahan.
- **PM:** anggota divisi Project Management. PM bisa melihat dan mengubah semua divisi tanpa PIN, serta membuka Halaman PM.
- **Pemantau:** tidak punya divisi dan hanya bisa melihat Papan Kerja Panitia.

### Cara masuk dan akses

1. Login hanya dengan akun Google.
2. Akun baru memasukkan PIN divisi satu kali untuk mendaftar. PIN yang cocok menentukan divisi asalnya. PIN Project Management menjadikan akun itu PM.
3. Di setiap sesi login, divisi harus dibuka dengan PIN, termasuk divisi asal. Saat logout, semua divisi terkunci lagi.
4. Keamanan PIN:
   - PIN disimpan sebagai hash bcrypt dan tidak pernah dikirim ke browser.
   - Maksimal 5 kali salah per akun dalam 15 menit.
   - Pendaftaran baru dihentikan sementara kalau ada 50 PIN salah dari semua akun dalam 15 menit.

### Halaman

**Beranda.** Sapaan, countdown ke hari H (nama acara, tanggal, jam, dan lokasi diatur PM), dan timeline milestone.

**Halaman divisi (`/divisi/[slug]`):**

- **To-do:**
  - Isinya judul, deskripsi, PIC (akun anggota atau nama yang diketik manual), subdivisi, tenggat, dan status (belum, berjalan, selesai).
  - Setiap to-do wajib masuk ke satu milestone. Bisa menambah beberapa to-do sekaligus, dan urutannya bisa digeser dengan drag-and-drop.
- **Milestone:**
  - Isinya judul, deskripsi, dan tanggal target, ditampilkan sebagai garis waktu tegak.
  - Progresnya dihitung dari to-do di dalamnya, dan bisa difilter per subdivisi.
  - Milestone yang masih punya to-do tidak bisa dihapus.
- **Kalender:** tenggat to-do dan target milestone, dengan tampilan harian, mingguan, atau bulanan.
- **Tautan kerja:**
  - Tombol bergaya Linktree ke Google Docs, Sheets, Slides, Forms, Drive, Canva, YouTube, Instagram, TikTok, dan lainnya.
  - Tautan bisa dikelompokkan, diberi deskripsi, dan disematkan.
  - Untuk konten media, ada platform, status terbit (draf, dijadwalkan, terbit), dan tanggal terbit.
  - Tautan bisa dikunci per divisi.

**Papan Kerja Panitia (`/proyek`).** Gabungan to-do, kalender, dan milestone seluruh divisi, plus progres keseluruhan dan per divisi.

**Data Produk Pameran (`/produk`).** Hanya untuk divisi Kesekretariatan dan Data serta PM, karena berisi kontak inventor. Ada dua tab:

- **Produk GRHA (termasuk Prime STeP):**
  - Isinya kode, institusi, nama produk, status display (Sudah, Belum, Batal Display, atau belum diisi), keterangan, cek featured, konfirmasi, inventor, WhatsApp, email, bidang, klaster, deskripsi, lokasi dan detail lokasi, tanggal kedatangan, catatan, tipe produk, kategori ukuran, tapak unit, dan tautan video.
  - Ringkasannya menampilkan persentase "sudah display" (produk yang batal tidak masuk hitungan), beserta jumlah per status yang bisa diklik untuk memfilter tabel.
- **Produk Tennovex:**
  - Isinya institusi, nama, kehadiran (Hadir, Tidak Hadir, Batal Display, atau belum konfirmasi), keterangan, bidang, lokasi dan booth, tipe produk, ukuran, dan tautan video.
  - Ringkasannya menampilkan persentase kehadiran.
- **Berlaku di kedua tab:**
  - Pencarian dan filter, paginasi, form tambah atau edit, dan hapus.
  - Status bisa diubah langsung di tabel.
  - Export ke XLSX dan CSV.
  - Data awalnya diimpor dari Excel panitia lewat SQL.

**Halaman PM (`/pm`):**

- **PIN divisi:** ganti PIN, termasuk PIN Pemantau.
- **Anggota:** atur divisi utama dan divisi tambahan, atau keluarkan anggota.
- **Acara:** atur nama acara, tanggal dan jam hari H, serta lokasi.
- **Log aktivitas:** siapa mengubah apa.
- **Ekspor data:** ekspor CSV untuk tugas, milestone, dan tautan. Tautan yang terhapus bisa dipulihkan dalam 7 hari.

**Profil.** Melihat akses divisi dan menambah akses divisi dengan PIN.