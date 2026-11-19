# Jalur A — Kerja Tim

Implementasi Kerja Tim selesai tanpa perubahan schema atau migration. API `/api/workspace` menyediakan daftar unit yang dapat diakses, header dan anggota unit, tugas, milestone, kalender, serta grup dan tautan kerja. Akses unit diverifikasi dengan middleware; aturan peran mengendalikan pembuatan dan perubahan tugas, milestone, serta tautan. Perubahan data dicatat ke `ActivityLog`, tanggal/periode memakai tanggal Jakarta, dan penghapusan dilakukan secara soft delete.

Frontend `/ruang-kerja` menampilkan Update Program, Tim saya, dan tim yang terlihat per direktorat/sekretariat. Halaman tim menyediakan tab To-do dengan filter dan pengurutan drag-and-drop, panel detail tugas, pengelolaan milestone, kalender harian/mingguan/bulanan, serta CRUD tautan dan grup.

Validasi: `npm test` dan build frontend lulus. `npm run test:api` dan `npm run test:flow` tidak dapat melewati login data uji pada database yang dikonfigurasi (HTTP 401: email atau kata sandi salah).

## [2026-11-17] Desain ulang halaman Tim + dua perbaikan bug

- Halaman Tim tidak lagi memakai tab. Satu halaman berisi kolom **To-do | Milestone | Link list** berdampingan, lalu **Timeline** mingguan (Senin–Minggu); detail/ubah tugas di panel samping. Komponen di `features/workspace/components/` (`TodoPanel`, `MilestonePanel`, `LinkPanel`, `TimelinePanel`, `ui`). Tautan lama `?tab=milestone|kalender|tautan` kini menggulir ke bagian itu; `?task=` membuka panel samping; `?aksi=tambah-tugas` tetap membuka form.
- Filter To-do: pil status (Semua/Belum/Berjalan/Selesai), "Tugas saya", milestone, cari, periode. Kotak centang menandai selesai/berjalan. Urutan manual (drag) hanya aktif tanpa filter.
- Bug: `getUnitHeader` menukar hasil kueri anggota dan subdivisi (koordinator kosong, `member_count` salah, pilihan subdivisi rusak). Diperbaiki + tes regresi.
- Bug: arsip grup tautan memanggil service tanpa konteks akses (selalu 500). Diperbaiki + `tests/workspace.controller.test.js`.

## Desain ulang halaman Ruang Kerja (19 Nov 2026)

- Banner "Tugas saya" dihapus dari `/ruang-kerja` (daftar tugas pribadi ada di Beranda; rute `/ruang-kerja/tugas-saya` tetap ada).
- Bagian **Tim** menjadi satu daftar per grup organisasi (direktorat/sekretariat). Tim saya didahulukan, bercincin biru, berlabel "Tim saya". Tim lain di grup yang sama memakai kartu yang sama.
  - Isi kartu: nama, induk (bila berbeda dari grup), progres minimal (bar + "x/y tugas selesai" atau "Belum ada tugas"), panah buka. Seluruh kartu adalah tautan ke `/ruang-kerja/tim/:id`.
  - Kolom pencarian muncul bila tim > 6 atau sedang dipakai.
- `GET /workspace/units` (aditif): setiap kartu unit membawa `group: { id, name, type } | null` (direktorat/sekretariat terdekat), agar tim saya bisa ditempatkan di grupnya. `my_teams` dan `groups` tidak berubah.
- Desktop: Tim (3fr) dan Update Program (2fr) berdampingan; tanpa izin antrean, Tim memakai lebar penuh.
- **Sinyal perhatian di kartu tim (19 Nov 2026):**
  - "N tugas terlambat" (merah) muncul hanya bila ada (`progress.late`).
  - "Diperbarui hari ini / kemarin / N hari lalu / N minggu lalu" dihitung dari aktivitas terakhir, per hari Jakarta; tooltip menampilkan tanggal-jam lengkap.
  - "Tidak ada aktivitas 30+ hari" berwarna kuning. Tim yang belum pernah punya aktivitas tidak diberi label (bukan peringatan).
  - `GET /workspace/units` (aditif): `last_activity_at` per kartu = `max(ActivityLog.createdAt)` per `unitId` (`groupBy`, memakai indeks `[unitId, createdAt]`).
- **Ringkasan tim & Milestone mendatang (19 Nov 2026):**
  - Kartu tim = ringkasan kondisi pekerjaan:
    - tiga angka Aktif / Selesai / Terlambat (merah hanya bila > 0);
    - milestone terdekat (target ≥ hari ini) dengan "Hari ini/Besok/N hari lagi" (kuning bila ≤ 3 hari);
    - aktivitas terakhir.
    - Tim tanpa tugas dan milestone cukup satu baris "Belum ada tugas dan milestone." Isi kartu di bawah kepala memakai lebar penuh.
  - Bagian baru **Milestone mendatang** (kolom kanan, di bawah Update Program):
    - pilihan 7/14 hari (default 14), dikelompokkan per tim (tim saya lebih dulu, lalu target terdekat);
    - tiap baris: tanggal, sisa hari, progres tugas, tautan ke tab milestone tim.
  - API (aditif): `GET /workspace/units` menambah `next_milestone`. Endpoint baru `GET /workspace/upcoming-milestones?days=7|14` → `{ days, start, end, total, teams: [{ unit, mine, milestones }] }`, disaring ke `visibleUnitIds`, validasi 400 untuk nilai lain.
  - Tes: 3 kasus service + 1 kasus HTTP. `test:leak` mencakup endpoint baru (akun tak berhak tidak melihat milestone tim X).
- **Revisi kartu tim (19 Nov 2026):** atas permintaan pengguna, kartu tim cukup nama (+ induk bila berbeda dari grup, penanda "Tim saya", panah). Klik membuka `/ruang-kerja/tim/:id` (to-do, milestone, tautan).
  - Angka tugas, milestone terdekat, dan aktivitas terakhir dihapus dari kartu.
  - Field `last_activity_at` dan `next_milestone` di `GET /workspace/units` ikut dihapus (tidak ada pemakai); `group` tetap.
  - Bagian **Milestone mendatang** tetap.
