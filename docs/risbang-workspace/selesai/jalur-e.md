# Jalur E: Beranda (selesai)

Tanggal: 16 November 2026 · Branch: `jalur-e` (dari `workspace-dev` setelah A–D digabung) · Wireframe: `wf-1-beranda`.

> **Agar Beranda tampil di `/`:** `HOME_ENABLED` di `frontend/src/app/routes.tsx` (file beku) harus diubah menjadi `true` saat penggabungan. Permintaannya ada di `permintaan/tahap-0.md`.

## 1. Hasil verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | 19 suite, **223/223 lolos** (termasuk 23 tes baru Jalur E) |
| `tests/home.services.test.js` (baru) | Definisi kotak angka, urutan "Pekerjaan saya", pembatasan izin antrean, cakupan perhatian, filter aktivitas, tautan |
| `tests/home.api.test.js` (baru) | Wajib login (401), validasi `period`/`limit` (400, pesan Indonesia), bentuk `{ data }` |
| `npm run test:api`, `npm run test:flow` | lolos |
| `npx tsc --noEmit` + `npm run build` | lolos |
| Cek langsung server | 4 endpoint diuji dengan akun UPDATER, SUPERVISOR, DPPM, PM; tanpa token 401 |
| Cek browser headless (Chrome, flag `HOME_ENABLED` dinyalakan sementara lalu dikembalikan) | Desktop 1400px dan ponsel 390px tanpa scroll horizontal, tanpa error konsol. Akun DPPM dengan 4 tugas sementara (dibuat lalu dihapus langsung lewat Prisma, tanpa log aktivitas): angka 3 aktif / 1 selesai / 1 terlambat / 1 tenggat 3 hari, sesuai definisi. PM (tanpa unit dan program) hanya melihat Pekerjaan saya dan Aktivitas. |

`npm run test:access` tidak dijalankan ulang: Jalur E tidak menyentuh otorisasi endpoint lama.

## 2. Backend `/api/home` (`backend/src/modules/home/`)

Semua endpoint: `verifyToken` + `loadAccess` (sudah dari Tahap 0). Tidak ada permission khusus. Setiap service membatasi data ke `req.access`.

| Endpoint | Isi | Pembatasan |
|---|---|---|
| GET `/summary?period=week\|month` | sapaan (nama, tanggal Jakarta, "Unit (Peran) · ... · DPPM"), 4 angka tugas | Tugas tidak diarsip, pengguna PIC **atau** pendukung, unit dalam `visibleUnitIds` dan aktif |
| GET `/my-work?period=week\|month\|all` | `team_tasks` (maks. 10) dan `program_updates` (maks. 10) | Tugas: belum selesai, tenggat ≤ akhir periode (yang terlambat dari periode lalu ikut). Update program: hanya direktorat dengan `PROGRAM_STAGE_UPDATE`, memakai `overdueStages`/`dueStages` Jalur B |
| GET `/attention` | 5 teratas tahap overdue, proposal perlu update, pencairan | `programViewScope`. Definisi dari `program-queue.queries.js` (B), tidak ditulis ulang |
| GET `/activity?limit=1..50` | `ActivityLog` + `ProgramStageHistory`, digabung dan diurut terbaru | Log ruang kerja: `unitId ∈ visibleUnitIds` dan jenis entitas ruang kerja. Log program: `direktorat ∈ programViewScope`. Log organisasi/pengguna (Pengaturan) tidak pernah tampil |

Definisi angka (kontrak 5.6, tanggal Asia/Jakarta):
- `active`: belum selesai, tenggat dalam periode **atau** sudah lewat.
- `done`: `completedAt` dalam periode.
- `late`: belum selesai, tenggat < hari ini.
- `due_3_days`: belum selesai, hari ini ≤ tenggat ≤ hari ini + 3.

Urutan "Pekerjaan saya": terlambat dulu, lalu tenggat terdekat. Tugas tanpa tenggat hanya muncul pada `period=all`, di urutan terakhir. Update program: `STAGE_OVERDUE` dulu, lalu `STAGE_DUE` berdasarkan tanggal.

**Tambahan aditif terhadap kontrak 5.6** (tidak mengubah field yang sudah ada):
- `summary.period { key, start, end }`.
- `my-work.totals`, `my-work.program_update_direktorats`, `program_updates[].days_left` (khusus `STAGE_DUE`).
- `attention.totals`, `proposals_need_update[].max_days_in_stage`, `pencairan[].tahap`.
- `team_tasks[]` memakai bentuk tugas ringkas (`id, unit_id, unit_name, title, status, pic, due_date, is_late, milestone`), sesuai "Task (ringkas)" di kontrak.

Validasi: `summary` hanya `week`/`month` (sesuai kontrak), `my-work` juga menerima `all`, `limit` aktivitas 1–50. Nilai lain menghasilkan 400 dengan pesan berbahasa Indonesia.

Fungsi milik jalur lain hanya **diimpor**: `program-queue.queries.js` (B) dan `access.services.js`. `workspace.queries.listTasksForUser` (A) tidak dipakai karena tidak memuat tugas terlambat dari periode sebelumnya. Query tugas ditulis di modul home (lihat permintaan ke A).

## 3. Frontend (`/`)

- `features/home/HomePage.tsx`: tanggal + sapaan (pagi/siang/sore/malam waktu Jakarta), unit dan peran, filter **Minggu ini / Bulan ini** (disimpan di `?period=`).
- `components/`:
  - `TaskStatCards`: 4 kotak angka; kotak Terlambat diberi warna merah bila > 0.
  - `MyWorkCard`: kelompok **Tugas tim** dan **Update program jatuh tempo**. Kelompok kedua hanya tampil bila punya izin tahapan.
  - `AttentionCard`: hanya tampil bila pengguna punya menu Program.
  - `QuickActions`: tombol dihitung dari `/api/me/access`.
  - `ActivityFeed`, `HomeSection`.
- `lib/homeFormat.ts`: format tanggal dan waktu relatif.
- Setiap item bisa diklik:
  - tugas → `/ruang-kerja/tim/:unitId?task=:id` (panel detail tugas Jalur A);
  - update program → `/ruang-kerja/program/:D?period=..&program=:id` (antrean B, tersaring ke program);
  - perhatian → `/program/:id`;
  - aktivitas → tautan dari backend (tugas, milestone, tautan, atau detail program).
- Akses cepat (setiap tombol hanya muncul bila punya izinnya):
  - **Tambah tugas**: anggota atau koordinator tim yang punya ruang kerja → halaman tim (satu tim) atau `/ruang-kerja`.
  - **Tambah program** (`manage`), **Upload proposal** (`proposal_upload`), **Update tahapan program** (`stage_update`), **Update pencairan** (`pencairan_update`) → `/program?aksi=...`, yang membuka **form bersama** `ProgramActionsPanel`.
- Tanpa grafik. Data diperbarui dengan `refetchOnWindowFocus`, polling ringan 2 menit, dan `keepPreviousData` saat ganti periode.
- `types/home.ts`, `services/home.ts`, `hooks/queries/home.ts` diperbarui (milik E).

## 4. Permintaan lintas jalur yang dibuat

| Ke | Isi |
|---|---|
| Tahap 0 | Ubah `HOME_ENABLED` menjadi `true` (wajib agar Beranda tampil). Tambah invalidasi `['home']` di `useInvalidateDashboard`. |
| A | `?aksi=tambah-tugas` untuk membuka form tambah tugas langsung. Invalidasi `['home']` setelah mutasi tugas. Catatan tentang `listTasksForUser`. |
| B | Invalidasi `['home']` setelah aksi antrean. |

## 5. Catatan

- Checkbox pada baris tugas di wireframe tidak dibuat. Menandai selesai dilakukan dari panel detail tugas (Jalur A), agar aturan edit tugas tetap satu tempat.
- `ProgramQueueCards` tidak ditampilkan di Beranda. Wireframe menggantinya dengan kelompok "Update program jatuh tempo" di Pekerjaan saya.
- Aktivitas dari `ProgramStageHistory` bisa berdampingan dengan log "memindahkan tahap aktif program" dari `ActivityLog`. Keduanya sumber yang diminta, dengan kalimat berbeda.
- Belum ada data tugas ruang kerja di DB lokal. Angka tugas pada akun demo akan 0 sampai tim membuat tugas.

## Penyederhanaan 18 Nov 2026

- **Overdue tidak lagi dobel di Beranda.** Blok "Update Program jatuh tempo" di Pekerjaan saya dan kartu "Program yang perlu perhatian" diganti satu `ProgramFocusCard`:
  - pengguna dengan izin tahapan (`program_queue_direktorats` + `stage_update`): ringkasan antrean per direktorat (overdue, jatuh tempo) + 3 paling mendesak, tombol ke halaman Update Program;
  - pengguna yang hanya melihat program: tiga angka perhatian + 3 tahap paling lama terlambat. `/home/attention` hanya dipanggil pada mode ini.
- **Tugas saya = tugas tim + tugas program.** `GET /home/my-work` menambah `program_tasks`, `totals.program_tasks`, `program_update_summary`; `task_stats` di `/home/summary` ikut menghitung tugas program (PIC). Definisi "tugas program milik saya" ada di satu tempat: `modules/program-plan/program-plan.queries.js` (dipakai juga `getMyTasks`). Mutasi rencana kerja menginvalidasi `['home']`.
- Halaman `/ruang-kerja/tugas-saya` menjadi satu daftar gabungan berurut tenggat dengan label sumber (Program/Tim) dan saringan Semua / Tugas program / Tugas tim.
- **Satu pintu update tahapan.** Tombol "Update tahapan program" dihapus dari header Program & Proposal dan Akses cepat; tempatnya antrean Update Program (Ruang Kerja) atau detail program. Tautan lama `/program?aksi=update-program` dialihkan ke antrean. "Update tahapan & pencairan" proposal lintas program kini tombol kontekstual di tab Proposal (`?aksi=update-proposals` tetap berlaku).
- Penamaan: panel tim "Milestone tim", rencana kerja "Milestone program".
- Tes: `tests/home.services.test.js` +3 kasus (tugas program di angka & daftar, ringkasan antrean). Jest 329/329, test:plan 73/73, test:leak 284/284, 5 tes browser lolos.

## Desain ulang Beranda 19 Nov 2026

Tujuan: pengguna langsung tahu apa yang harus dikerjakan. Urutan: **To-do saya** (utama) → **Update Program** (samping, desktop) → **Kalender tenggat** (bawah).

- **Dihapus dari Beranda:** sapaan besar + filter periode, 4 kotak angka, Milestone tim saya, Timeline mingguan, Akses cepat, Aktivitas terbaru. Komponennya dihapus (`ActivityFeed`, `TaskStatCards`, `HomeTimeline`, `QuickActions`, `MyWorkCard`, `ProgramFocusCard`). Endpoint lamanya (`/home/summary`, `/my-work`, `/attention`, `/activity`) **tetap ada**, tidak diubah.
- **Endpoint baru (aditif, hanya baca, cakupan `req.access`):**
  - `GET /home/tasks` → `{ today, items: HomeTaskItem[] }`: tugas tim (PIC/pendukung, unit terlihat) + tugas rencana kerja program (PIC), semua status. Tugas selesai hanya yang tenggat/tanggal selesainya ≤ 90 hari lalu. Maks 300 per sumber. Setiap item membawa `program`, `unit`, `milestone`, dan `link` detail (program di luar `programViewScope` → `/ruang-kerja/tugas-saya`).
  - `GET /home/program-updates` → `{ mode, period, groups }`. `update`: direktorat antrean dengan `PROGRAM_STAGE_UPDATE` (overdue + jatuh tempo minggu ini, definisi dari `program-queue.queries.js`). `view`: hanya lihat program, tahap overdue di `programViewScope`. `none`: kosong, bagian disembunyikan. Satu baris per program (tahap tertunda paling awal + `pending_stages`), maks 5 per direktorat.
- **To-do dan kalender satu sumber:** satu query `['home','tasks']` + satu state filter di `HomePage`. Kalender selalu menampilkan himpunan tugas yang sama dengan daftar. Mutasi tugas/rencana kerja sudah menginvalidasi `['home']`.
- To-do: urutan Terlambat → Hari ini → 7 hari ke depan → Mendatang → Tanpa tenggat. Filter status (Aktif / Belum / Berjalan / Selesai) dan milestone (dikelompokkan per program/tim). Maks 8 baris, tautan "Lihat semua tugas".
- Kalender: tampilan Bulan/Minggu, navigasi + "Hari ini", tanggal bertenggat disorot (merah bila ada yang terlambat), klik tanggal → daftar tugas hari itu.
- Tes: `home.services.test.js` +5 kasus, `home.api.test.js` +1 kasus (+ wajib login untuk 2 route baru), `api.access-leak.js` mencakup 2 route baru (293 pemeriksaan lolos). Tes browser yang menunggu teks "Pekerjaan saya" diganti "To-do saya".
- Catatan: `test:api` dan `test:flow` gagal login di DB lokal **sebelum maupun sesudah** perubahan ini (`updater@lpdp.go.id` tidak ada di DB). Ini bukan regresi Beranda.
- **Revisi tampilan (19 Nov 2026):** To-do dan Timeline memakai gaya panel Kerja Tim. Primitif dipakai ulang dari `features/workspace/components/ui.tsx` (Jalur A) tanpa diubah: `Segmented`, `ProgressLine`, `AddButton`, `softInput`.
  - To-do: progres "x dari y selesai", pil Semua/Belum/Berjalan/Selesai (default Semua), filter milestone, kartu tugas putih dengan centang.
  - Centang memakai `useUpdateTask` (tugas tim) dan `useUpdateProgramTask` (tugas program). Semua tugas Beranda milik PIC/pendukung, yang memang boleh mengubah status. Backend tetap memeriksa.
  - Tombol + mengarah ke form tambah tugas tim.
  - Timeline: kartu hari putih (Minggu/Bulan), chip tugas, daftar tugas tanggal terpilih.
  - Update Program diselaraskan: judul 2xl, teks 15/16px, kartu putih per program.
- **Tambahan 19 Nov 2026: proposal, pencairan, milestone tim.**
  - `GET /home/program-updates`: mode `update` sekarang memakai seluruh direktorat antrean (`programQueueDirektorats`: izin tahapan, proposal, atau pencairan). Setiap kelompok diisi hanya bila pengguna punya izinnya di direktorat itu, sama dengan `GROUP_PERMISSIONS` Jalur B.
    - Field baru per kelompok: `can_update_stages`, `proposals` (`proposal_count`, `stage_count`, `max_days_in_stage`; `null` = tanpa `PROPOSAL_STAGE_UPDATE`), `pencairan` (`proposal_count`, `returned_count`; `null` = tanpa `PENCAIRAN_UPDATE`).
    - Definisi dan ambang hari diambil dari `program-queue.queries.js` + `queueSettings()`; tidak ada logika baru.
  - UI: kartu "Proposal perlu pindah tahap" dan "Pencairan perlu tindak lanjut" (label & ikon sama dengan halaman antrean, seluruh kartu tautan ke antrean). Jumlah "dikembalikan PMO/LPDP" disorot merah. Kosong semua → "Tidak ada yang perlu ditindaklanjuti."
  - `GET /home/tasks` menambah `milestones`: milestone tim saya (keanggotaan Koordinator/Anggota, sama dengan blok milestone lama), target −90 s.d. +365 hari, dengan progres, `is_late`, `is_complete`.
  - Timeline menampilkannya sebagai chip bendera (kuning; merah bila terlambat; hijau bila selesai) + kartu progres di daftar tanggal terpilih, dengan keterangan warna. Mengikuti filter milestone To-do.
  - Tes: +2 kasus (izin proposal/pencairan per direktorat, milestone tim), Jest 340/340, test:leak 293 lolos.
