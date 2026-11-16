# Jalur A — Kerja Tim

Implementasi Kerja Tim selesai tanpa perubahan schema atau migration. API `/api/workspace` menyediakan daftar unit yang dapat diakses, header dan anggota unit, tugas, milestone, kalender, serta grup dan tautan kerja. Akses unit diverifikasi dengan middleware; aturan peran mengendalikan pembuatan dan perubahan tugas, milestone, serta tautan. Perubahan data dicatat ke `ActivityLog`, tanggal/periode memakai tanggal Jakarta, dan penghapusan dilakukan secara soft delete.

Frontend `/ruang-kerja` menampilkan Update Program, Tim saya, dan tim yang terlihat per direktorat/sekretariat. Halaman tim menyediakan tab To-do dengan filter dan pengurutan drag-and-drop, panel detail tugas, pengelolaan milestone, kalender harian/mingguan/bulanan, serta CRUD tautan dan grup.

Validasi: `npm test` dan build frontend lulus. `npm run test:api` dan `npm run test:flow` tidak dapat melewati login data uji pada database yang dikonfigurasi (HTTP 401: email atau kata sandi salah).
