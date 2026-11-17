# Jalur A — Kerja Tim

Implementasi Kerja Tim selesai tanpa perubahan schema atau migration. API `/api/workspace` menyediakan daftar unit yang dapat diakses, header dan anggota unit, tugas, milestone, kalender, serta grup dan tautan kerja. Akses unit diverifikasi dengan middleware; aturan peran mengendalikan pembuatan dan perubahan tugas, milestone, serta tautan. Perubahan data dicatat ke `ActivityLog`, tanggal/periode memakai tanggal Jakarta, dan penghapusan dilakukan secara soft delete.

Frontend `/ruang-kerja` menampilkan Update Program, Tim saya, dan tim yang terlihat per direktorat/sekretariat. Halaman tim menyediakan tab To-do dengan filter dan pengurutan drag-and-drop, panel detail tugas, pengelolaan milestone, kalender harian/mingguan/bulanan, serta CRUD tautan dan grup.

Validasi: `npm test` dan build frontend lulus. `npm run test:api` dan `npm run test:flow` tidak dapat melewati login data uji pada database yang dikonfigurasi (HTTP 401: email atau kata sandi salah).

## [2026-11-17] Desain ulang halaman Tim + dua perbaikan bug

- Halaman Tim tidak lagi memakai tab. Satu halaman berisi kolom **To-do | Milestone | Link list** berdampingan, lalu **Timeline** mingguan (Senin–Minggu); detail/ubah tugas di panel samping. Komponen di `features/workspace/components/` (`TodoPanel`, `MilestonePanel`, `LinkPanel`, `TimelinePanel`, `ui`). Tautan lama `?tab=milestone|kalender|tautan` kini menggulir ke bagian itu; `?task=` membuka panel samping; `?aksi=tambah-tugas` tetap membuka form.
- Filter To-do: pil status (Semua/Belum/Berjalan/Selesai), "Tugas saya", milestone, cari, periode. Kotak centang menandai selesai/berjalan. Urutan manual (drag) hanya aktif tanpa filter.
- Bug: `getUnitHeader` menukar hasil kueri anggota dan subdivisi (koordinator kosong, `member_count` salah, pilihan subdivisi rusak). Diperbaiki + tes regresi.
- Bug: arsip grup tautan memanggil service tanpa konteks akses (selalu 500). Diperbaiki + `tests/workspace.controller.test.js`.
