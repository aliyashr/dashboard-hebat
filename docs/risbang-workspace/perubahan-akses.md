# Rencana perubahan model akses

Status: **SELESAI** (langkah 2). Disetujui 16 November 2026 dengan semua usulan di bagian 7. ASRI tidak diubah dan akan dibangun terpisah.
Tanggal: 16 November 2026 · Dasar: `workspace-dev` (`77a5e49`) · Branch: `perubahan-akses` (belum di-commit).

## 0. Hasil implementasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test` (Jest) | 19 suite, **244/244 lolos** (21 tes baru: model akses, validasi Pimpinan, admin di antrean/program, blok milestone Beranda) |
| `npm run test:access` | Akun lama **SAMA 396/396** dengan acuan Git, ditambah **56 pemeriksaan model akses** (admin penuh, Pimpinan Ditjen, Pimpinan DPPM, Pimpinan Sekretariat, Pimpinan di unit Tim ditolak), semuanya sesuai |
| `npm run test:regression` | **SAMA 120 langkah**, ekspektasi akun lama tidak berubah (6 kali berturut-turut) |
| `npm run test:leak` | **284 pemeriksaan lolos** (269 penolakan, 15 kontrol positif), fixture bersih |
| `test:api`, `test:flow`, `test:browser`, browser Jalur B dan D, `program.compatibility.js`, `test:ai` | lolos |
| `npx tsc --noEmit` + `npm run build` | lolos |
| `npm run db:seed:org` | akun `pimpinan-dppm` dan `pimpinan-setditjen` dibuat, idempoten |

Catatan pelaksanaan:
- **Supervisor:** ekspektasi `test:regression` dan `test:access` **tidak berubah**. Ia sudah Pimpinan Ditjen, dan baris izin lamanya tetap ada.
- **`test:regression` diperbaiki agar stabil.** Respons "buat program" mengembalikan `stageSchedules` dalam urutan baris PostgreSQL yang tidak pasti (sama di versi lama dan sekarang). Normalizer tes kini mengurutkan array itu sebelum menomori UUID. Perilaku aplikasi tidak diubah.
- Tidak ada migration dan tidak ada perubahan aturan bisnis program, proposal, atau pencairan.
- **Monitoring:** hanya cakupan dan kontraknya yang disiapkan (ARSITEKTUR 5.7: angka to-do, milestone, dan update program terpisah). Layarnya menunggu Jalur F.

---

## 1. Hasil audit: kondisi sekarang

Semua hak akses dihitung di satu fungsi, `buildAccessContext()` di `backend/src/modules/access/access.services.js`. Fungsi itu dipanggil `getAccessContext()` dan disimpan di `req.access`. Semua middleware dan service membaca hasilnya. Yang dihitung:

- `perm`: cakupan per izin program (`ALL` atau daftar direktorat) dan `KNOWLEDGE_VIEW`.
- `programViewScope`: gabungan semua izin program, ditambah cakupan dari peran Pimpinan.
- `visibleUnitIds`, `memberUnitIds`, `editableUnitIds`: unit yang boleh dilihat, unit tempat ia anggota, dan unit tempat ia koordinator.
- `monitoring.level`, `programQueueDirektorats`, dan `menu`.

| Aturan | Sekarang | Model baru |
|---|---|---|
| Admin sistem | Hanya menu Pengaturan; tidak melihat program maupun isi tim | **Akses penuh** |
| Pimpinan Ditjen | Semua unit (lihat), semua program (lihat), Monitoring level DITJEN | Sama, **ditambah Research Knowledge** |
| Pimpinan Direktorat, Sekretariat, atau Bagian | Unit sendiri dan semua turunannya (lihat). Program milik direktorat unit itu atau leluhurnya. Sekretariat tanpa program. | **Sudah sesuai**, tidak berubah |
| Pimpinan di unit Tim, Subbagian, atau Subdirektorat | Diizinkan (tidak divalidasi) | **Ditolak** di backend dan di form Pengaturan |
| Pimpinan mengubah isi tim atau program | Tidak bisa (hanya melihat) | Tetap tidak bisa (sesuai asumsi Anda) |
| Akses lihat program untuk pimpinan | Sudah diturunkan dari posisi, bukan baris izin | Tetap |

**To-do, Milestone, dan Update Program** sudah terpisah:
- **API:** `/api/workspace/units/:id/tasks` dan `/api/workspace/tasks/:id` untuk To-do; `/api/workspace/units/:id/milestones` dan `/api/workspace/milestones/:id` untuk Milestone; `/api/program-queue/*` untuk Update Program.
- **UI:** tab To-do, tab Milestone, dan halaman `/ruang-kerja/program/:direktorat`. Tab Milestone hanya menampilkan progres tugas dan tidak mengedit tugas. Form tugas hanya memilih milestone yang ditautkan; mengelola milestone tetap di tab Milestone.

Yang belum tegas:
- Hak ubah milestone baru dicek di service, belum di route.
- Beranda "Pekerjaan saya" baru punya dua kelompok (tugas dan update program), belum ada blok milestone.
- Monitoring (Jalur F) masih stub 501.

Data lokal: hanya ada satu peran Pimpinan (`supervisor@gmail.com` di Ditjen). Tidak ada Pimpinan di unit Tim, jadi validasi baru tidak membatalkan data yang ada.

## 2. Model baru, diterapkan di satu tempat

### 2.1 Admin sistem (di `buildAccessContext`, tidak ada `if admin` di controller)

Bila `user.isSystemAdmin`:

| Kunci konteks | Nilai untuk admin |
|---|---|
| `perm.PROGRAM_*` (6 izin) | `ALL` |
| `perm.KNOWLEDGE_VIEW` | `true` |
| `programViewScope`, `programQueueDirektorats` | `ALL` / `[DPPM, DHK, DBTPP]` |
| `visibleUnitIds`, `memberUnitIds`, `editableUnitIds` | **semua unit aktif** |
| `monitoring` | `{ level: 'DITJEN', rootUnitIds: [unit DITJEN] }` |
| `menu` | semua `true` |

Akibatnya, semua middleware dan service yang sudah ada otomatis mengizinkan admin:
- `requirePermission`, `requireUnitAccess('view' | 'member' | 'edit')`, dan `toServiceActor` (cakupan ALL dipetakan ke perilaku UPDATER lama);
- pengecekan koordinator di service Ruang Kerja, antrean Jalur B, Beranda, dan guard Monitoring.

Tidak ada controller yang perlu diubah untuk admin.

Pengecualian yang **tetap berlaku untuk admin**, karena aturan data dan bukan hak akses:
- PIC atau pendukung tugas harus anggota unit. Admin tidak otomatis menjadi anggota di data, sehingga tidak muncul sebagai pilihan PIC.
- Unit pemilik program (DPPM, DHK, DBTPP) tidak bisa dipindah atau dinonaktifkan, dan `direktoratCode` tidak bisa diisi lewat API, agar tiga pemilik program tetap utuh. Unit lain (sekretariat, bagian, subbagian, tim, direktorat baru tanpa program) bisa ditambah, diubah, dipindah, dan dinonaktifkan dari Pengaturan, tanpa mengubah kode.
- Semua mutasi admin tetap tercatat di `ActivityLog` dengan `actorId` admin. Program, proposal, Ruang Kerja, dan Pengaturan sudah mencatat log.

ASRI untuk admin: `toAiRole` memberi `SUPERVISOR` (baca program semua direktorat). Tabel Ruang Kerja tetap diblokir untuk ASRI.

### 2.2 Pimpinan

- Konstanta baru `PIMPINAN_UNIT_TYPES = ['DITJEN', 'DIREKTORAT', 'SEKRETARIAT', 'BAGIAN']`.
- `buildAccessContext`: peran Pimpinan di unit bertipe lain **diabaikan sebagai pimpinan** (fail-closed). Ia hanya melihat unit itu sendiri, tanpa turunan dan tanpa program. Ini berjaga-jaga bila data lama atau impor melanggar aturan.
- Pimpinan Ditjen ditambah `KNOWLEDGE_VIEW`. Pimpinan lain tidak.
- Turunan pohon (berapa pun dalamnya), program direktorat dari unit atau leluhurnya, dan Sekretariat tanpa program: **tidak berubah** (sudah benar).
- Monitoring: Ditjen untuk semua cakupan; pimpinan lain untuk unit dan turunannya (`rootUnitIds`). Nama level `DIREKTORAT` dipertahankan agar tipe frontend tidak berubah, tetapi artinya didokumentasikan sebagai "unit pimpinan".

**Validasi di backend** (`org.services.js`), dengan 400 dan pesan Indonesia:
- `POST /org/units/:id/members` dan `PATCH /org/memberships/:id` menolak peran `PIMPINAN` bila tipe unit bukan salah satu dari empat tipe di atas.
- `PATCH /org/units/:id` menolak mengubah tipe unit menjadi tipe yang tidak boleh punya Pimpinan selama unit itu masih punya Pimpinan (409).

**Validasi di frontend** (`OrgStructureTab.tsx`): pilihan "Pimpinan" disembunyikan untuk unit bertipe Tim, Subbagian, dan Subdirektorat. Ada keterangan "Gunakan Koordinator untuk unit ini".

### 2.3 To-do, Milestone, Update Program dipisah tegas

| Modul | API | Hak ubah | Perubahan |
|---|---|---|---|
| To-do | `/api/workspace/units/:id/tasks`, `/api/workspace/tasks/:id` | Koordinator; Anggota sesuai kebijakan tim (PIC/pendukung: deskripsi dan status; buat tugas bila "semua anggota"); admin | Tetap (sudah di service) |
| Milestone | `/api/workspace/units/:id/milestones`, `/api/workspace/milestones/:id` | Hanya Koordinator dan admin | **Guard route baru** `requireUnitAccess('edit')` untuk POST, PATCH, DELETE. Pengecekan di service tetap sebagai lapis kedua. |
| Update Program | `/api/program-queue/*` (baca) + aksi lewat `/api/admin/*` | Pemegang izin update di direktorat itu, dan admin | Tetap. Tidak ada jalur dari Ruang Kerja ke aksi program. |

**UI:** tab To-do dan Milestone sudah terpisah. Tambahan: teks di tab Milestone menegaskan bahwa progres dihitung dari tugas dan tugas diubah di To-do. Tidak ada tombol ubah tugas di Milestone.

**Beranda, "Pekerjaan saya" dipecah menjadi tiga blok**, masing-masing dengan judul dan jumlahnya sendiri:
- a. **Tugas saya:** sama dengan `team_tasks` sekarang.
- b. **Milestone tim saya:** baru. Milestone di unit tempat saya Koordinator atau Anggota, belum 100%, dan target ≤ hari ini + 7 hari (termasuk yang terlambat). Urutan: terlambat dulu, lalu target terdekat; maksimal 10.
- c. **Update Program jatuh tempo:** sama dengan `program_updates` sekarang; hanya tampil bila punya izin tahapan.

API `GET /api/home/my-work` mendapat field aditif `milestones` dan `totals.milestones`.

**Monitoring:** Jalur F belum dikerjakan, jadi tidak ada layar yang bisa diubah. Yang dilakukan:
- kontrak ARSITEKTUR 5.7 ditegaskan: angka to-do, milestone, dan update program adalah **field terpisah**, bukan satu angka "pekerjaan";
- cakupan Monitoring per peran di atas diterapkan di konteks akses.

## 3. Akun demo (seed)

| Akun | Kata sandi | Isi |
|---|---|---|
| `pm@gmail.com` | `pm12345678` (tetap) | Admin sistem. Kini melihat dan mengubah semuanya. |
| `supervisor@gmail.com` | tetap | Pimpinan Ditjen (sudah). Baris izin lama `PROGRAM_VIEW` + `KNOWLEDGE_VIEW` dari role SUPERVISOR tetap ada untuk kompatibilitas, sehingga hasilnya identik. |
| `pimpinan-dppm@gmail.com` (**baru**) | `pimpinandppm123` | Pimpinan unit DPPM. Tanpa izin program dan tanpa role lama. |
| `pimpinan-setditjen@gmail.com` (**baru**) | `pimpinansetditjen123` | Pimpinan Sekretariat Ditjen. Tanpa izin program. |
| `updater`, `dppm`, `dhk`, `dbtpp`, dan akun `@lpdp.go.id` | tetap | Tidak berubah |

Seed tetap idempoten (`npm run db:seed:org`).

## 4. Perilaku lama vs baru per jenis akun

| Akun | Lama | Baru |
|---|---|---|
| **pm (admin)** | Menu Beranda, Ruang Kerja (kosong), Pengaturan. Program 403; antrean 404; unit tim 404. | Semua menu, termasuk Program, Monitoring, dan Knowledge. Semua program dan proposal bisa dilihat dan diubah. Update Program untuk 3 direktorat. Semua tim bisa dilihat dan diubah: buat tugas, kelola milestone dan tautan. Unduh `/uploads` sesuai aturan tahap. |
| **supervisor (Pimpinan Ditjen)** | Lihat semua program, semua unit, Knowledge (dari izin lama), Monitoring DITJEN | **Sama.** Endpoint lama identik. |
| **pimpinan-dppm (baru)** | (belum ada) | Beranda; Ruang Kerja: DPPM dan semua tim di bawahnya (lihat saja); Program dan proposal DPPM (lihat saja), DHK/DBTPP 404; Monitoring cakupan DPPM. Tanpa Knowledge, tanpa Update Program, tanpa Pengaturan. |
| **pimpinan-setditjen (baru)** | (belum ada) | Beranda; Ruang Kerja: Sekretariat, 2 Bagian, dan 7 Tim di bawahnya (lihat saja); **tanpa menu Program** (semua program 404); Monitoring cakupan Sekretariat. |
| **updater** | Semua izin program, anggota Bagian Program dan Pelaporan | **Sama** |
| **dppm, dhk, dbtpp** | Izin program direktoratnya; koordinator/anggota tim | **Sama** |
| Akun baru lewat Pengaturan | Pimpinan bisa diberikan di unit apa pun | Pimpinan hanya di Ditjen, Direktorat, Sekretariat, atau Bagian |

## 5. File yang diubah

**Backend**
- `backend/src/modules/access/access.services.js`: admin penuh, `PIMPINAN_UNIT_TYPES`, Knowledge untuk Pimpinan Ditjen, pimpinan di tipe tidak sah diabaikan. **Satu-satunya tempat logika akses.**
- `backend/src/modules/org/org.services.js`: validasi peran Pimpinan per tipe unit; blokir ubah tipe unit yang masih punya Pimpinan.
- `backend/src/modules/workspace/workspace.route.js`: guard `edit` untuk mutasi milestone.
- `backend/src/modules/home/home.services.js` dan `home.controller.js`: blok `milestones` di `my-work`.
- `backend/src/prisma/seed-org.js`: dua akun pimpinan baru dan keanggotaannya.
- Tidak ada migration. Tidak ada perubahan aturan bisnis program, proposal, atau pencairan.

**Frontend**
- `features/settings/components/OrgStructureTab.tsx`: pilihan peran per tipe unit.
- `features/settings/components/AccessGuide.tsx` (baru): ringkasan model akses, ditampilkan di Pengaturan.
- `features/home/components/MyWorkCard.tsx` (tiga blok) dan `types/home.ts`.
- `features/workspace/TeamWorkspacePage.tsx`: teks penegas di tab Milestone.
- `components/layout/AppSidebar.tsx`: label "Admin Sistem" tetap; label "Pimpinan · <unit>" untuk akun pimpinan baru (sudah ada).
- `frontend/src/types/access.ts`: tidak berubah (kontrak `/api/me/access` sama).

**Dokumen**
- `docs/risbang-workspace/hak-akses.md` (**baru**): penjelasan hak akses dengan bahasa sederhana, tanpa em-dash. Sebelumnya penjelasan ini hanya ada di percakapan dan tersebar di ARSITEKTUR bagian 4.
- `ARSITEKTUR.md` bagian 4 dan 5.7, `CLAUDE.md` bagian 3, `README.md` (tabel akun demo).

## 6. Test yang ekspektasinya berubah

| Test | Ekspektasi lama | Ekspektasi baru dan alasannya |
|---|---|---|
| `tests/access.services.test.js` ("admin sistem") | Admin hanya punya cakupan dari izinnya | Admin `ALL` di semua izin, semua unit terlihat dan bisa diedit, menu lengkap. Ditambah kasus Pimpinan di tipe tidak sah dan Knowledge Pimpinan Ditjen. |
| `tests/program-queue.test.js` (akun `admin`) | Admin tanpa izin: antrean 404, `by-program` 403 | Admin membuka antrean semua direktorat (200). Kasus "pembaca program" tetap 404. |
| `tests/program.read.test.js` (akun `admin`) | Admin tanpa izin: `documents`/`history` 403 | 200 |
| `tests/home.services.test.js` | Memakai `isSystemAdmin` sebagai contoh pengguna tanpa akses | Diganti pengguna tanpa peran. Ditambah kasus admin dan blok milestone. |
| `tests/org.test.js` | Pimpinan bisa ditambahkan di unit apa pun | Ditambah: Pimpinan di Tim/Subbagian/Subdirektorat 400; ubah tipe unit ber-Pimpinan 409 |
| `tests/browser.foundation.js` (PM) | PM tanpa menu Program; `/program` dialihkan ke `/` | PM punya menu Program dan Monitoring; `/program` terbuka |
| `npm run test:access` | 396 kasus akun lama vs acuan Git | **Tetap SAMA** (akun lama tidak berubah). Ditambah bagian baru "model akses" dengan ekspektasi eksplisit: admin penuh, Pimpinan Ditjen, Pimpinan DPPM (DPPM 200; DHK/DBTPP 404; tim di bawah DPPM terlihat; tim DHK 404), Pimpinan Sekretariat (semua program 404 atau 403; tim di bawah Sekretariat terlihat), dan Pimpinan di unit Tim ditolak 400. Bagian ini tidak dibandingkan dengan acuan Git, karena versi lama tidak punya peran ini. |
| `npm run test:regression` | 120 langkah sama untuk updater, operator, supervisor | **Tetap SAMA, tanpa perubahan ekspektasi.** Supervisor sudah Pimpinan Ditjen dan izin lamanya tetap, sehingga hasilnya identik. |
| `npm run test:leak` | 258 pemeriksaan | Ditambah: anggota tidak bisa membuat/mengubah/menghapus milestone; koordinator tanpa izin program ditolak di `/program-queue/*` dan aksi `/api/admin/*`; pimpinan tidak bisa mengubah tugas, milestone, atau tautan tim di bawahnya; Pimpinan DPPM tidak melihat tim DHK; Pimpinan Sekretariat tidak melihat program. Kontrol positif: admin bisa mengubah tim mana pun. |

Lainnya tetap harus lolos tanpa perubahan: `access.equivalence.test.js` (1.750 kombinasi akun lama), `program.compatibility.js`, `test:api`, `test:flow`, tes browser B dan D, dan build frontend.

## 7. Keputusan (semua disetujui; ASRI ditunda)

1. **Subdirektorat dan Subbagian.** Sesuai instruksi, Pimpinan hanya boleh di Ditjen, Direktorat, Sekretariat, dan Bagian, sehingga Subdirektorat (mis. Sub Direktorat Kemitraan DHK) dan Subbagian memakai Koordinator. Setuju?
2. **Ambang "milestone mendekati target"** di Beranda: 7 hari ke depan, ditambah yang sudah terlambat. Setuju, atau mau dijadikan setelan di Pengaturan?
3. **Ringkasan di Pengaturan.** Saat ini Pengaturan hanya punya satu kalimat di tab Izin, belum ada ringkasan model akses. Rencana saya menambah kartu ringkasan singkat di atas tab Izin dan Struktur. Setuju?
4. **Admin dan ASRI.** Admin diperlakukan ASRI sebagai SUPERVISOR (baca semua program), tanpa akses data Ruang Kerja. Setuju?
5. **Monitoring.** Hanya cakupan dan kontraknya yang disiapkan; layar Monitoring tetap menunggu Jalur F. Atau mau sekalian dikerjakan sekarang?
