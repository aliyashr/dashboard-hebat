# Tahap 0: Fondasi (selesai)

Tanggal: 16 November 2026 · Branch: `workspace-dev`.
Implementasi fondasi beserta perbaikan keamanan yang mendahuluinya dicatat bersama dalam commit Tahap 0 atas instruksi pengguna.
Acuan: `docs/risbang-workspace/ARSITEKTUR.md` (disetujui). Aturan kerja jalur paralel: `/CLAUDE.md`.

---

## 1. Hasil verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `prisma validate` (schema multi-file) | valid |
| `prisma migrate deploy` di DB lokal (`lpdp_db`) | 2 migration baru diterapkan, status "up to date" |
| `migrate deploy` di DB kosong sementara (dibuat lalu dihapus) | berhasil dari nol |
| Pembanding endpoint lama (`npm run test:access`): 5 akun demo, status + isi respons, terhadap server acuan Git independen | **396/396 identik**; acuan dibangun ulang dari `7cd9ba7` + prasyarat keamanan, lihat bagian 6 |
| Jest (`npm test`) | **111/111 lolos**, 12 suite. Ekspektasi dan fixture empat tes lama sudah diperbaiki tanpa mengubah logika bisnis. |
| Jest kesetaraan rantai middleware (`tests/access.equivalence.test.js`) | 1.750 kombinasi route × akun × objek identik dengan logika middleware lama |
| `npm run test:api` (smoke) | lolos |
| `npm run test:flow` | lolos (2 penyesuaian tes, lihat 5.1 dan 5.2) |
| `npm run test:ai` (pengaman Text-to-SQL) | 5/5 lolos. Live: query ke `work_tasks` ditolak, `programs` tetap jalan. |
| `npx tsc --noEmit` + `npm run build` frontend | lolos |
| Cek langsung server | login akun demo + PM, `/api/me/access` sesuai, stub 501, `/api/org` 403 untuk non-admin, semua route SPA baru dan route lama menyajikan aplikasi |
| `npm run test:browser` | **11 kelompok pemeriksaan lolos**: Chrome headless, login melalui UI, redirect, sidebar desktop/mobile, form edit, pratinjau Excel, permission akun role null dan cakupan campuran; tanpa exception JavaScript |

**Verifikasi browser:** tes CDP memakai Chrome/Edge lokal, tanpa dependensi npm tambahan. Screenshot di `tmp/browser-foundation/` sudah diperiksa untuk panel aksi, sidebar mobile, dan modal akun berbasis permission. Tes Excel memeriksa pratinjau dan penolakan baris tidak lengkap; mutasi program/proposal, NCE, dokumen, dan pencairan diuji oleh `test:api` dan `test:flow`. Panel ASRI dibuka di browser; kualitas jawaban model AI eksternal tidak termasuk verifikasi fondasi ini.

---

## 2. Schema dan migration

- Schema dipecah (Prisma 7 multi-file) di `backend/src/prisma/schema/`:
  - `schema.prisma`: generator, datasource, model lama. Di `User`: `role` menjadi nullable, tambah `isSystemAdmin`.
  - `org.prisma`: `OrgUnit`, `UnitMembership`, `UserPermission`, `ActivityLog`, `AppSetting`, beserta enum.
  - `workspace.prisma`: `Milestone`, `WorkTask`, `WorkTaskSupporter`, `WorkLinkGroup`, `WorkLink`, beserta enum.
- `prisma.config.ts` dan `postinstall` sekarang menunjuk folder `backend/src/prisma/schema`. Dockerfile tidak perlu diubah karena sudah menyalin seluruh `backend/src/prisma`.
- Migration:
  - `20261116080000_baseline_chat_tables`: **di luar rencana, perbaikan celah lama.** Tabel `chat_sessions`/`chat_messages` sebelumnya dibuat lewat `db push` tanpa migration, sehingga DB baru tidak memilikinya. Migration ini idempoten dan tidak mengubah apa pun di DB yang sudah punya tabelnya.
  - `20261116090000_workspace_foundation`: **satu-satunya migration** semua tabel baru jalur A sampai F, ditambah index unik `NULLS NOT DISTINCT` untuk `user_permissions` dan pemetaan role lama ke permission.
- Migration dibuat dengan `prisma migrate diff` (schema ke schema), **bukan** `migrate dev`, karena DB lokal berisi `regulation_embeddings` (tabel Python) yang akan ikut dihapus oleh `migrate dev`.

## 3. Backend

- `modules/access/`:
  - `getAccessContext(userId)` dan fungsi murni `buildAccessContext()`;
  - `GET /api/me/access`;
  - `toAiRole()`: akun lama tetap mengirim role lamanya ke ASRI.
- `middlewares/access.middleware.js`:
  - `loadAccess`, `requirePermission(permission, { direktoratFrom })`, `requireUnitAccess('view'|'member'|'edit')`, `requireSystemAdmin`;
  - `programViewFilter`, `toServiceActor`.
- `middlewares/auth.middleware.js`:
  - `verifyToken` menerima role null;
  - `isUpdater`, `isUpdaterOrOperator`, `requireProgramScope`, `isSupervisorOrUpdater`, `isProposalViewer` diimplementasikan ulang di atas permission.
- Route admin, program, proposal, dan knowledge memakai permission spesifik. Pesan 403/404 lama dipertahankan persis. Path tidak berubah.
- `admin.controller.js`:
  - actor untuk service dibentuk dari permission;
  - validasi direktorat (5.1);
  - `ActivityLog` dicatat setelah setiap aksi berhasil.
  - `admin.services.js` hanya mendapat satu tambahan aditif (5.3).
- Service baca program/proposal: filter direktorat kini menerima satu nilai (perilaku lama) atau daftar (`utils/direktoratScope.js`).
- `server.js`:
  - mount `/api/me`, `/api/workspace`, `/api/program-queue`, `/api/org`, `/api/home`, `/api/monitoring`;
  - `/uploads` memakai cakupan lihat program.
- Stub modul `workspace`, `program-queue`, `org`, `profile`, `home`, `monitoring`: 56 route sesuai kontrak, semuanya menjawab 501. `/api/org` sudah dijaga `requireSystemAdmin`.
- File bersama baru:
  - `lib/activityLog.js`, `lib/notImplemented.js`;
  - `utils/period.js` (Asia/Jakarta, minggu Senin sampai Minggu);
  - `workspace.queries.js` dan `program-queue.queries.js` (tanda tangan fungsi bersama untuk E dan F).
- Seed `backend/src/prisma/seed-org.js` (`npm run db:seed:org`, dipanggil juga oleh `seed.js`, idempoten):
  - 28 unit struktur organisasi (Rancangan bagian 2);
  - pemetaan role lama untuk semua user;
  - akun admin **PM**;
  - keanggotaan untuk akun demo;
  - `AppSetting` default (ambang antrean 30/14 hari).
- Seed penuh (`seed.js`) **tidak** dijalankan di DB lokal Anda, karena akan meng-upsert ulang program contoh. Yang dijalankan hanya `seed-org.js`.

## 4. Frontend dan ASRI

- `app/routes.tsx` (semua route + redirect), `app/navigation.ts`.
  - `HOME_ENABLED = false`: `/` menuju `/program` selama Jalur E belum selesai. PM menuju `/pengaturan`; akun tanpa akses program/admin menuju `/ruang-kerja`.
- `AppShell` + `AppSidebar`: sidebar sesuai wireframe, drawer di mobile, docking ASRI tetap berfungsi.
- `RequireAccess` + `useAccess` (cache dibersihkan saat logout).
- `DashboardLayout` menjadi pembungkus `AppShell`, sehingga halaman lama tidak diubah. `PageChrome` dipakai untuk menyisipkan tab dan panel.
- Komponen header dan navigasi lama dan `ProtectedRoute` dihapus.
- Route `/programs`, `/programs/:id`, `/proposals`, dan `/admin` dialihkan. `/admin` membuka panel aksi di `/program`.
- **Form bersama** `features/program-forms/` (dipindah dari `features/admin`, API publik di `index.ts`):
  - `ProgramActionsPanel` (4 tab Panel Admin lama, disaring permission);
  - `ProgramCreateForm`, `ProgramStageUpdateForm`, `ProposalUploadForm`, `ProposalProgressForm`, `ProgramEditModal`.
  - API komponen juga menyediakan `ProgramEditForm`, `StageUpdatePanel`, `ProposalStageForm`, `ProposalBulkStageBar`, dan `PencairanForm`.
  - Form edit (`components/edit/**`) dan `useArchiveProgram` dipindahkan ke folder bersama; tidak ada impor dari folder milik Jalur D.
  - Halaman detail program/proposal memakai `useAccess`, termasuk akun `role: null`. Kontrol jadwal disembunyikan dari pengelola yang hanya memiliki `PROGRAM_MANAGE`. Kontrol tahap/pencairan per baris dan aksi massal mengikuti cakupan direktorat masing-masing permission; `PROPOSAL_UPLOAD` juga bisa membuka pengelolaan arsip proposal.
  - Tambahan: prop opsional `programId`, dan kontrol yang disaring permission per direktorat.
  - Validasi tidak berubah, kecuali pilihan direktorat (5.1).
- `/program` (`ProgramProposalPage`, milik D): tab Program/Proposal (halaman lama) + tombol aksi sesuai permission. Semua fitur Panel Admin lama bisa diakses dari sini.
- Placeholder per jalur: Beranda (E), Ruang Kerja + Kerja Tim (A), Update Program (B, sudah memakai form bersama), Monitoring (F), Pengaturan dan Profil (C).
  - `ProgramQueueCards` (B) sudah punya props final untuk dipakai A dan E.
- Tipe, service, dan hook query per domain (`types/`, `services/`, `hooks/queries/<domain>.ts`) sesuai kontrak API.
- ASRI (`context_gatherer.py`):
  - 10 tabel baru ditambahkan ke `FORBIDDEN_SQL_PATTERNS`;
  - pengaman tambahan: tabel publik apa pun di luar allowlist tabel lama otomatis diblokir (fail-closed);
  - `db_schema.json` tidak diubah.
- `CLAUDE.md`, `docs/risbang-workspace/permintaan/` (README + satu file per jalur). `frontend/STRUKTUR.md` diberi catatan pembaruan.

---

## 5. Perubahan perilaku yang disengaja

### 5.1 Direktorat program hanya DPPM, DHK, DBTPP (keputusan 4, Q15)

- Backend menolak direktorat lain (400) saat buat atau edit program oleh pengguna bercakupan semua direktorat. Huruf kecil dinormalkan (`dppm` menjadi `DPPM`).
- Perilaku OPERATOR lama tidak berubah: direktoratnya tetap dikunci oleh service.
- UI: opsi "Ketik direktorat lain" dihapus.
- `tests/api.frontend-flow.js` sebelumnya menguji edit dengan direktorat bebas `'Bina Talenta Litbang'`. Tes kini memakai `DBTPP` dan menambah pengecekan bahwa teks bebas ditolak.
- Tidak ada data lokal yang terdampak (semua program berdirektorat DPPM/DHK/DBTPP).

### 5.2 Tes unduh `/uploads` diberi token

`/uploads` wajib login sejak perbaikan keamanan lokal yang **sudah ada sebelum Tahap 0** (belum di-commit). Flow test masih mengunduh tanpa token, jadi gagal. Tes kini memakai token dan menambah pengecekan bahwa tanpa token hasilnya 401.

### 5.3 Tambahan aditif

- `PUT /api/admin/programs/:id/schedules/:scheduleId` menerima `actualStart` opsional (Q9, untuk field "Mulai aktual" di wireframe 2c). Tanpa field itu, perilakunya sama.
- Permission `PROGRAM_VIEW` ditambahkan (Q2) untuk hak lihat tanpa ubah (SUPERVISOR).
- Arsip proposal memakai `PROPOSAL_UPLOAD` (Q4).

## 6. Catatan dan sisa pekerjaan

1. **Empat kegagalan Jest sudah ditutup.** Tes proposal kini mengharapkan penyembunyian proposal milik program arsip. Fixture ringkasan program memakai fase/jadwal pada hasil `findMany`, sesuai sumber status aplikasi; mock empat `count` yang sudah tidak digunakan dihapus. Logika bisnis backend tidak diubah untuk meloloskan tes.
2. **Drift schema lama** (bukan dari Tahap 0), terlihat di `migrate diff`:
   - kolom `catatan` di `program_stage_histories`/`proposal_stage_histories` ada di migration tetapi tidak ada di schema;
   - satu nama index terpotong;
   - di DB lokal: default `updatedAt` pada `chat_sessions`.

   Selain itu, index `user_permissions_userId_permission_scopeDirektorat_key` sengaja tidak dikenal Prisma. Karena itu **jangan jalankan `prisma migrate dev`**; aturan ini sudah dicatat di CLAUDE.md.
3. **Akun PM** (`pm@gmail.com` / `pm12345678`) hanya admin sistem: menu Pengaturan, tanpa akses lihat program atau ruang kerja (sesuai Q6). Jika PM juga harus melihat semua program atau semua unit, tambahkan `PROGRAM_VIEW` atau keanggotaan PIMPINAN Ditjen lewat Pengaturan setelah Jalur C selesai (atau minta ubah seed).
4. `ProgramQueuePage` (placeholder B) menampilkan form bersama untuk semua program dalam cakupan, belum disaring per direktorat di URL. Jalur B yang menuntaskannya.
5. Tab Riwayat dan Dokumen di detail program, kolom serapan, dan "update jatuh tempo" adalah pekerjaan Jalur D.
6. **Asal bukti kesetaraan:** rekaman asli `tmp/access-baseline.json` yang disebut laporan awal sudah tidak tersedia saat audit lanjutan. `test:access` sekarang membangun server acuan dari commit tetap `7cd9ba7`, dengan tiga prasyarat keamanan yang tercatat sebelum Tahap 0: status sesi 401, filter arsip knowledge, dan login/cakupan direktorat pada `/uploads`. Server lama dan baru dipanggil pada DB yang sama dalam satu proses tes. Seluruh status dan hash JSON dibandingkan; hanya root path sumber pada pesan error Prisma yang dinormalkan karena server acuan berjalan dari folder sementara. Hasilnya 396/396 identik. Rekonstruksi ini tidak diklaim sebagai pemulihan rekaman asli. Helper sumber dan ref ikut di-commit agar tes dapat diulang tanpa file lokal tersembunyi.
7. **Halaman lama sudah memakai permission.** Tidak ada lagi pemeriksaan `user.role` untuk tombol program/proposal. Akun role null, pengelola tanpa izin jadwal, izin tahap/pencairan berbeda direktorat, serta izin upload/arsip saja diuji melalui browser.
8. **Batas Tahap 0:** endpoint baru tetap stub 501 dan halaman A sampai F tetap placeholder sesuai penugasan. PM tetap admin sistem saja. Tidak ada migration baru pada penyelesaian lanjutan ini. `migrate deploy` lokal diverifikasi ulang: tidak ada migration tertunda.
