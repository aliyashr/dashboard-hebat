# Arsitektur Risbang Workspace

Status: **disetujui; fondasi Tahap 0 diimplementasikan**. Hasil verifikasi dan batas cakupan dicatat di `selesai/tahap-0.md`.
Tanggal audit: 16 November 2026. Basis kode: branch `workspace-dev` (commit `7cd9ba7`) **ditambah perubahan lokal yang belum di-commit** (lihat 1.1).

> **Perubahan 20 November 2026 (redesign milestone, BERLAKU):** semua pekerjaan, termasuk update program, dilakukan lewat to-do yang melekat ke milestone di Ruang Kerja. Model akses diganti (admin + unit utama + peran di tim, tanpa izin per pengguna dan tanpa PIMPINAN). Ruang Update Program, Monitoring berjenjang, dan Rencana Kerja Program dihapus. **Bagian 10 adalah kontrak yang berlaku.** Bagian 4 (model akses), 5.2 (sebagian), 5.3, 5.4, 5.6, 5.7, 5.9, dan 6 di bawah ini hanya catatan sejarah bila bertentangan dengan bagian 10. Rencana, keputusan pemilik, dan catatan implementasi: `redesign-milestone.md`.

> **Perubahan 17 November 2026 (rencana kerja program, disetujui pemilik Tahap 0):** keputusan 6 direvisi. Tugas Kerja Tim tetap tidak ditautkan ke program, tetapi kini ada hierarki terpisah **Program -> Milestone -> Sub-milestone -> Tugas** (bagian 5.9, migration `20261117090000_program_plan_hierarchy`, murni aditif). Ringkasan: `selesai/rencana-kerja-program.md`.

Dokumen ini adalah kontrak kerja untuk semua jalur (Tahap 0, A sampai F). Bagian yang bertanda **[KONTRAK]** tidak boleh diubah sepihak oleh satu jalur.

Daftar isi:

1. Hasil audit kode
2. Daftar fitur
3. Rancangan schema Prisma
4. Model akses dan matriks permission
5. Kontrak API
6. Peta route frontend
7. Peta kepemilikan file
8. Risiko
9. Pertanyaan untuk dikonfirmasi

---

## 1. Hasil audit kode

Semua isi bagian ini dicek langsung ke kode, bukan diambil dari dokumen konteks. Perbedaan dengan dokumen ditandai **⚠ BEDA**.

### 1.1 Kondisi repository

- Ada **18 file yang berubah tetapi belum di-commit** di working tree. Isinya perbaikan keamanan:
  - `/uploads` wajib login dan dibatasi per direktorat untuk OPERATOR.
  - Kode 401/403 dipisah di `auth.middleware.js`.
  - Route `/knowledge` di frontend dibatasi untuk SUPERVISOR/UPDATER.
  - Route `/api/ai/chat/history/:userId` dihapus.
  - Planner ASRI dibatasi ke direktorat untuk OPERATOR.
  - Komponen baru `ProtectedFileLink.tsx` dan fungsi `downloadProtectedFile` di `lib/api.ts`.

  Audit ini memakai kondisi working tree. **Perubahan ini harus di-commit sebelum Tahap 0 dimulai** (pertanyaan Q1).
- Repo melacak file yang seharusnya tidak ikut: `backup.sql`, `asri_memories/` (riwayat chat pengguna), dan `__pycache__/`.
- Belum ada `CLAUDE.md`. Tidak ada linter atau formatter yang dikonfigurasi di root.

### 1.2 Struktur folder (terverifikasi)

```
dashboard-hebat/
├── server.js                  Express: CORS, mount router, proteksi /uploads, SPA fallback, error handler
├── app.js                     (sisa lama, tidak dipakai server.js)
├── prisma.config.ts           konfigurasi Prisma 7
├── seed.js                    stage master 3 scope, 10 PTN, 5 program, akun demo
├── scripts/                   build-frontend.js, provision-operator-accounts.js, update-updater.js
├── tests/                     api.smoke.js, api.frontend-flow.js (DB nyata), *.service.test.js (Jest)
├── backend/src/
│   ├── config/                auth.js (JWT), prisma.js (adapter pg), env.js (kosong)
│   ├── middlewares/           auth, upload (multer), login-rate-limit, error
│   ├── modules/               admin, ai, auth, knowledge, program, proposal  (route/controller/services)
│   ├── routes/                index.js, auth.routes.js, upload.routes.js  (TIDAK di-mount oleh server.js)
│   ├── utils/                 timeline.js (dipakai), excelParser.js & responseHandler.js (kosong)
│   └── prisma/                schema.prisma, migrations/ (14 migrasi), ERD.svg
├── ai_orchestrator/           FastAPI (main.py, api/routes.py, services/, knowledge_base/)
└── frontend/                  React 19 + Vite 8 + TS 6 + TanStack Query 5 + Tailwind 3 + Chart.js + Leaflet
    └── src/ features/{auth,programs,proposals,knowledge,admin}, components/{auth,copilot,layout,ui},
             hooks/, services/, lib/, context/, types/
```

⚠ BEDA:
- `frontend/STRUKTUR.md` menyebut `SidebarBrand` dan `SidebarFooter`. Kedua file itu tidak ada.
- Navigasi saat ini **horizontal di header** (`DashboardHeader` + `SidebarNav`), bukan sidebar. Wireframe memakai sidebar kiri.

### 1.3 Prisma 7

| Item | Nilai |
|---|---|
| Lokasi schema | `backend/src/prisma/schema.prisma` |
| Konfigurasi | `prisma.config.ts` di root: `schema`, `migrations.path = backend/src/prisma/migrations`, `seed = node seed.js`, `datasource.url = env DATABASE_URL` |
| Generator | `prisma-client-js` (output default `node_modules/@prisma/client`) |
| Klien | `backend/src/config/prisma.js` memakai `PrismaPg` dan `pg.Pool` (driver adapter). Ada satu instance yang dibagi semua modul. |
| Perintah | `postinstall: prisma generate --schema=...`, `db:migrate: prisma migrate deploy`, `db:seed: node seed.js` |
| Konvensi | Model PascalCase, kolom camelCase, `@@map` ke snake_case jamak, id `uuid()` (kecuali `StageMaster` autoincrement), soft delete `archivedAt` + `archivedById` |

### 1.4 Schema saat ini (ringkas)

| Model | Catatan penting |
|---|---|
| `User` | `role Role` (wajib), `operatorDirektorat OperatorDirektorat?`, `isActive` |
| `StageMaster` | `scope StageScope (PROGRAM / PROGRAM_APBN / PROPOSAL)`, `@@unique([scope, order])`, `category` String |
| `Program` | `direktorat` **String bebas** (bukan enum), `sumberDana`, `fase`, `pagu?`, `currentStageId?`, `archivedAt` |
| `ProgramStageSchedule` | planned/actual start-end, `isRevised`, `revisionReason`, `revisedAt`, `revisedById`, `isCustom`, `customName`, `customCategory`, `customOrder`, `@@unique([programId, stageMasterId])` |
| `ProgramStageHistory` | `enteredAt`, `exitedAt`, `movedById` |
| `StageDocument` | 1:1 dengan schedule |
| `ProgramDocument` | RAB/JUKNIS/KAK + status |
| `ProgramCatalog`, `ProgramCatalogCategory`, `ProgramCatalogItem` | Katalog publik. Belum dipakai frontend. |
| `Proposal` | `danaDisetujui`, `currentStageId`, `currentStageEnteredAt`, `sourceRowData Json`, `importId`, `archivedAt` |
| `ProposalStageSchedule` | Ada di schema, tetapi tidak ada UI yang mengisinya |
| `ProposalStageHistory` | `movedById` |
| `ProposalOutput`, `ProposalTag`, `ResearchTag`, `PerguruanTinggi` | Data pendukung proposal |
| `Pencairan` | `@@unique([proposalId, tahap])`, `status`, `updatedById`, `updatedAt` |
| `DataImport` | Log impor Excel |
| `ChatSession`, `ChatMessage` | Riwayat ASRI |

Enum yang ada: `Role`, `OperatorDirektorat (DPPM, DHK, DBTPP)`, `SumberDana`, `ProgramFase`, `OutputType`, `TahapPencairan`, `StatusPencairan`, `ImportStatus`, `StageScope`, `DocumentType`, `DocumentStatus`, `CatalogPublicationStatus`, `CatalogOrganizer`, `ProgramCatalogItemType`.

**ActivityLog: tidak ada.** Jejak perubahan yang sudah tersedia tersebar di beberapa tempat:
- `ProgramStageHistory.movedById`
- `ProposalStageHistory.movedById`
- `ProgramStageSchedule.revisedById`, `revisedAt`, `revisionReason`
- `Pencairan.updatedById`, `updatedAt`
- `DataImport.uploadedById`
- `archivedById` di Program dan Proposal

Tidak ada log untuk edit field program, upload atau hapus dokumen, maupun tahap custom.

### 1.5 Endpoint (terverifikasi dari `server.js` dan `*.route.js`)

Format respons ada dua macam:
- **Baca** (`/programs`, `/proposals`, `/knowledge`): objek atau array mentah, snake_case.
- **Admin**: `{ message, data }`, dengan `data` berupa objek Prisma camelCase.

Error selalu `{ message }`. ⚠ BEDA: konteks menyebut "response API snake_case". Itu hanya berlaku untuk endpoint baca.

| Method & path | Middleware | Dipakai frontend? |
|---|---|---|
| POST `/api/login` | loginRateLimit | ya |
| GET `/api/programs/summary`, `/api/programs`, `/api/programs/list`, `/api/programs/:id/detail`, `/api/programs/:id/stages` | verifyToken. OPERATOR difilter `operatorDirektorat` di controller. | ya |
| GET `/api/proposals/summary`, `/filters`, `/`, `/list`, `/:id/detail` | verifyToken, isProposalViewer. OPERATOR difilter. | ya |
| GET `/api/knowledge/map-distribution`, `/top-institutions`, `/activities`, `/topics` | verifyToken, isSupervisorOrUpdater | ya |
| GET `/api/admin/stage-masters?scope=` | isUpdaterOrOperator | ya |
| POST `/api/admin/programs` | isUpdaterOrOperator (service memaksa direktorat operator) | ya |
| PATCH / DELETE `/api/admin/programs/:programId` | isUpdaterOrOperator, requireProgramScope | ya |
| POST / DELETE `/api/admin/programs/:programId/custom-stage[/:stageScheduleId]` | isUpdaterOrOperator, requireProgramScope | ya |
| POST `/api/admin/programs/:programId/proposals/upload` | **isUpdater**, requireProgramScope, excelUpload | ya |
| POST / DELETE `/api/admin/programs/:programId/stages/:stageId/document` (stageId = scheduleId, stageMasterId, atau customOrder) | isUpdaterOrOperator, requireProgramScope | ya |
| PUT `/api/admin/programs/:programId/schedules/:scheduleId` `{plannedEnd, actualEnd, reason}` | isUpdaterOrOperator, requireProgramScope | ya |
| PUT `/api/admin/programs/:programId/stages/:stageMasterId/realisasi` `{actualStart, actualEnd}` | isUpdaterOrOperator, requireProgramScope | **tidak** |
| PUT `/api/admin/programs/:programId/stages/:stageMasterId/revise` | isUpdaterOrOperator, requireProgramScope | **tidak** |
| PUT `/api/admin/programs/:programId/stage` | isUpdaterOrOperator, requireProgramScope | **tidak** |
| PUT `/api/admin/programs/:programId/documents/:type` | isUpdaterOrOperator, requireProgramScope | **tidak** |
| DELETE `/api/admin/proposals/bulk-archive`, `/api/admin/proposals/:proposalId` | isUpdater | ya |
| PUT `/api/admin/proposals/:proposalId/stage`, `/api/admin/proposals/bulk-stage` | isUpdater | ya |
| PUT `/api/admin/proposals/:proposalId/stages/:stageMasterId/schedule` dan `/realisasi` | isUpdater | **tidak** |
| PUT `/api/admin/proposals/:proposalId/pencairan/:tahap` | isUpdater | ya (hanya mengirim `status`) |
| GET `/api/ai/health`, `/proactive-summary`; `/sessions` CRUD; `/history` GET/DELETE; `/chat/history`; POST `/chat`, `/ask` | verifyToken (kecuali health) | ya |
| `/uploads/*` | verifyToken, file hanya tersedia jika `actualEnd` terisi, OPERATOR hanya untuk direktoratnya | ya (`downloadProtectedFile`) |

Catatan:
- Endpoint proposal di `/admin` **tidak memeriksa cakupan direktorat** sama sekali. Ini aman hari ini karena hanya UPDATER (cakupan semua) yang bisa memanggilnya.
- `backend/src/routes/*` tidak dipakai.

### 1.6 Auth dan role

- Login (`auth.service.js`) menandatangani JWT berisi `{ userId, role, operatorDirektorat }`.
- `verifyToken` mengecek setiap request ke DB: user aktif, `role` di DB harus sama dengan di token, dan untuk OPERATOR `operatorDirektorat` juga harus sama. Hasilnya `req.user = { id, userId, role, operatorDirektorat }`.
- Helper otorisasi yang ada:
  - `isUpdater`
  - `isUpdaterOrOperator`
  - `requireProgramScope` (UPDATER lolos; OPERATOR hanya untuk program aktif di direktoratnya, jika tidak dapat 404)
  - `isSupervisorOrUpdater`
  - `isProposalViewer`
- **Pengecekan role juga ada di dalam service**, bukan hanya di middleware:
  - `createProgram` memaksa `direktorat = actor.operatorDirektorat` jika OPERATOR.
  - `updateProgram` melarang OPERATOR memindahkan direktorat.
  - `archiveProgram` memfilter direktorat untuk OPERATOR.
  - Controller program, proposal, dan proactive-summary mengirim `operatorDirektorat` hanya jika `role === 'OPERATOR'`.

  Akibatnya, pengguna baru yang tidak punya role lama akan diperlakukan seperti UPDATER oleh service ini. Tahap 0 wajib memasang adapter (bagian 4.4).
- Frontend menyimpan `user` (email, role, name, operatorDirektorat) dan token di localStorage. `ProtectedRoute allowedRoles` mengarahkan ke `/programs`. Interceptor axios melakukan logout saat menerima 401.
- Pengecekan role di UI tersebar di:
  - `DashboardLayout` (showAdmin, showGlobalAnalytics)
  - `ProgramsPage` (kartu khusus operator)
  - `ProgramDetailModal` dan `ProgramDetailPage` (canEdit, canViewProposals)
  - `ProposalDetailHeader` (arsip hanya UPDATER)
  - `AdminUpdaterPage` (OPERATOR hanya melihat 2 tab)
  - `DashboardHeader`

⚠ BEDA (konteks dan rancangan dibandingkan dengan kode):
- OPERATOR **bisa mengarsipkan program** di direktoratnya. Ini tidak disebut di konteks.
- OPERATOR boleh membaca proposal di backend, tetapi frontend menyembunyikan tab Proposal di detail program untuk OPERATOR.
- `Program.direktorat` adalah String bebas, dan `DirektoratField` di UI punya tombol "Ketik direktorat lain". Ini bertentangan dengan keputusan 4 (hanya DPPM, DHK, DBTPP).
- Nama direktorat berbeda:
  - Rancangan: "Hilirisasi **dan Kemitraan**" dan "Bina Talenta **Penelitian dan Pengembangan**".
  - Knowledge ASRI (`01_organisasi...md`): "Hilirisasi **dan Komersialisasi**" dan "Bina Talenta **dan Peneliti Pemula**".

### 1.7 Aturan bisnis yang dipertahankan (lokasi kode)

| Aturan | Lokasi |
|---|---|
| Template tahap per sumber dana (`PROGRAM` 15 tahap, `PROGRAM_APBN` 11 tahap) | `admin.services.js` (`programStageScope`) dan `seed.js` |
| Tahap custom (urutan efektif `customOrder + 0.5`) | `program.services.js` (`effectiveOrder`, `sortSchedules`) |
| Fase dan tahap aktif | `admin.services.js` (`recomputeProgramState`) dan `program.services.js` (`resolveProgramStatus`). Label UI: Perumusan / Ongoing / Finished. |
| Program SELESAI otomatis | `maybeMarkProgramSelesai` (dipanggil dari `moveProposalStage`) |
| Revisi target wajib alasan (NCE) | `updateProgramSchedule` |
| Impor Excel, satu transaksi per baris, dicatat di `DataImport` | `uploadProposals` |
| Riwayat tahap proposal; bulk atomik | `moveProposalStage`, `bulkUpdateProposalStage` |
| Pencairan 70/30, tanggal cair otomatis | `updatePencairan` |
| Dokumen tahap hanya bisa diunggah setelah tahap selesai | `uploadStageDocument` |
| Arsip (soft delete) | `archiveProgram`, `archiveProposal(s)` |

⚠ BEDA: **aturan overdue tidak tunggal di kode.** Ada lima varian:

| Lokasi | Definisi |
|---|---|
| `getSummary.total_overdue_programs` | Program yang punya tahap dengan `actualStart` terisi, `actualEnd` kosong, dan `plannedEnd < now` |
| `evaluateSchedules` (kolom `is_overdue` di daftar program) | Hanya tahap aktif (tahap pertama yang belum selesai) yang `plannedEnd`-nya lewat |
| `getProgramStages.is_overdue` per tahap | Belum selesai dan `plannedEnd < now`, **atau** selesai setelah `plannedEnd` |
| `frontend/src/lib/stageStatus.ts` | Perbandingan string tanggal `today > planned_end` |
| `handleProactiveSummary` (fallback) | Semua tahap belum selesai yang `plannedEnd < now` |

Rancangan untuk antrean Update Program ada di 5.3 (Q8).

### 1.8 Frontend

- Router: `App.tsx`. Halaman: `/login`, `/programs`, `/programs/:id`, `/proposals`, `/knowledge`, `/admin`. `FloatingCopilot` muncul saat sudah login. Komponen `ProgramDetailPlaceholder` di `App.tsx` tidak dipakai.
- Data:
  - `services/*.ts` (axios `lib/api.ts`).
  - Hook TanStack Query di `hooks/queries.ts` dengan `queryKeys` terpusat.
  - `useInvalidateDashboard` menginvalidasi data programs, proposals, dan knowledge.
- Panel Admin (`features/admin`, sekitar 3.100 baris bersama `ProgramDetailPage`):

  | Tab | Komponen | Endpoint |
  |---|---|---|
  | `create-program` | `CreateProgramTab`, `ProgramMasterDataSection`, `StageTimelineSection`, `StageTargetCard`, `programDraft.ts` | POST `/admin/programs` (selalu `scheduleMode: 'MANUAL'`) |
  | `update-program` | `UpdateProgramTab`, `StageEditorCard`, `StageDateFields`, `StageDocumentBar`, `useProgramStageActions` | PUT schedules, custom-stage, document |
  | `upload-proposals` | `UploadProposalsTab`, `ExcelDropzone`, `excelProposals.ts` (template dan validasi di sisi klien) | POST upload |
  | `update-proposals` | `UpdateProposalsTab`, `ProposalProgressTable`, `BulkActionBar`, `PencairanSelect`, `useProposalProgressActions` | PUT stage, bulk-stage, pencairan |

  `EditProgramModal` (`features/programs/components/edit`) sudah dipakai bersama oleh halaman Program dan Panel Admin.
- ⚠ BEDA: form tahap saat ini **tidak punya field "Mulai aktual"**, dan `PUT schedules` tidak menerima `actualStart`. Wireframe 2c menampilkannya (Q9).

### 1.9 ASRI dan pemblokiran tabel

- Node meneruskan `{ query, user_id, user_role, operator_direktorat, program_id, history }` ke FastAPI.
- `context_gatherer.py`:
  - Hanya menerima query `SELECT`.
  - Kata kunci tulis (INSERT, UPDATE, DELETE, DROP, ALTER, TRUNCATE, EXEC) ditolak.
  - Ada **`FORBIDDEN_SQL_PATTERNS` (denylist)**: `users`, `passwordhash`, `chat_sessions`, `chat_messages`, `pg_*`, `information_schema`, `regulation_embeddings`.
  - Koneksi diset `readonly=True` (`database.py`).
  - Untuk OPERATOR, SQL bebas dimatikan dan hanya kueri berparameter yang difilter direktorat yang dipakai.
- `knowledge_base/db_schema.json` (kamus untuk planner) hanya mendeskripsikan 6 tabel: `programs`, `proposals`, `program_stage_schedules`, `stage_masters`, `perguruan_tinggis`, `pencairans`.
- **Celah:** karena pemblokiran berbasis denylist, tabel lain yang tidak terdaftar (`data_imports`, `program_stage_histories`, `stage_documents`, dan **semua tabel baru**) tetap bisa dibaca jika LLM menulis SQL ke tabel itu. Keputusan 14 tidak terpenuhi otomatis. Solusinya ada di 4.6.

---

## 2. Daftar fitur

| Fitur | Status | Catatan |
|---|---|---|
| Login email + password, JWT, rate limit | Dipertahankan | Payload JWT tetap, `role` boleh null |
| Research Knowledge | Dipertahankan | Hanya guard yang diganti ke `KNOWLEDGE_VIEW` |
| ASRI (chat, sesi, proactive summary, RAG, memori) | Dipertahankan | Ditambah pemetaan akses ke `user_role` dan pemblokiran tabel baru |
| Semua aturan bisnis di 1.7 | Dipertahankan | `admin.services.js` tidak diubah logikanya |
| Endpoint `/api/admin/*` | Dipertahankan (path sama) | Middleware diganti ke permission dengan perilaku setara |
| Kartu metrik, donut, progres per direktorat, tabel program dan proposal, modal detail | Dipakai ulang | Dipindah ke `/program` |
| Form Panel Admin (buat program, editor tahap, upload Excel, tahap proposal, pencairan), `EditProgramModal` | Dipakai ulang (diekstrak) | Jadi komponen bersama `features/program-forms` |
| `/programs`, `/proposals` | Direstrukturisasi | Jadi `/program` dengan dua tab; aksi tampil sesuai permission |
| `/programs/:id` | Direstrukturisasi | Jadi `/program/:id` dengan tab Timeline, Proposal, Dokumen, Riwayat |
| Navigasi header | Direstrukturisasi | Jadi `AppShell` dengan sidebar sesuai wireframe |
| `ProtectedRoute allowedRoles` | Direstrukturisasi | Jadi `RequireAccess` berbasis `/api/me/access` |
| Menu `/admin` | Dihapus | Redirect ke `/program`. Halaman tetap ada tanpa menu sampai Jalur D selesai. |
| Struktur organisasi, keanggotaan, permission, admin sistem | Baru | Tahap 0 dan Jalur C |
| Ruang Kerja: pilih ruang, Kerja Tim (to-do, milestone, kalender, tautan) | Baru | Jalur A |
| Ruang Update Program per direktorat | Baru | Jalur B (dihitung dari data, tanpa tabel baru) |
| Beranda | Baru | Jalur E |
| Monitoring | Baru | Jalur F |
| Pengaturan (pengguna, struktur, izin, audit, aplikasi), Profil | Baru | Jalur C |
| Activity log | Baru | Tahap 0 menyediakan helper, semua jalur menulis |
| Tab Riwayat dan Dokumen program | Baru (endpoint baca tambahan) | Jalur D |
| Endpoint yang tidak dipakai (`realisasi`, `revise`, `PUT stage`, `documents/:type`, jadwal dan realisasi proposal) | Dipertahankan apa adanya | Tidak dihapus agar kompatibel. Masuk daftar pembersihan nanti. |
| Katalog program (`ProgramCatalog*`) | Dipertahankan | Tidak disentuh |

---

## 3. Rancangan schema Prisma [KONTRAK]

Semua perubahan masuk **satu migrasi Tahap 0**: `2026111x000000_workspace_foundation`. Jalur A sampai F **tidak boleh** menambah migrasi sendiri (lihat 7.3).

### 3.1 Perubahan pada model yang ada

```prisma
model User {
  // ... kolom lama tetap
  role               Role?               // DIUBAH: nullable. Akun baru tidak wajib punya role lama.
  isSystemAdmin      Boolean             @default(false)   // BARU

  // relasi baru
  memberships        UnitMembership[]
  permissions        UserPermission[]    @relation("PermissionUser")
  permissionsGranted UserPermission[]    @relation("PermissionGrantedBy")
  picTasks           WorkTask[]          @relation("TaskPic")
  supportedTasks     WorkTaskSupporter[]
  createdTasks       WorkTask[]          @relation("TaskCreatedBy")
  activityLogs       ActivityLog[]
  // ... (relasi createdBy/archivedBy lain mengikuti model di bawah)
}
```

Akun lama tetap menyimpan `role` dan `operatorDirektorat` selama masa transisi. Keduanya **tidak lagi menjadi sumber otorisasi** setelah Tahap 0 (lihat 4.4), dan hanya dipakai untuk:
1. kecocokan JWT,
2. fallback pemetaan ASRI,
3. rollback.

### 3.2 Enum baru

```prisma
enum OrgUnitType     { DITJEN DIREKTORAT SEKRETARIAT SUBDIREKTORAT BAGIAN SUBBAGIAN TIM }
enum UnitMemberRole  { PIMPINAN KOORDINATOR ANGGOTA }
enum AppPermission {
  PROGRAM_VIEW            // usulan tambahan, lihat Q2
  PROGRAM_MANAGE
  PROGRAM_STAGE_UPDATE
  PROPOSAL_UPLOAD
  PROPOSAL_STAGE_UPDATE
  PENCAIRAN_UPDATE
  KNOWLEDGE_VIEW
}
enum WorkTaskStatus  { BELUM_MULAI BERJALAN SELESAI }
enum EditPolicy      { KOORDINATOR SEMUA_ANGGOTA }
enum LinkPlatform    { GOOGLE_DOCS GOOGLE_SHEETS GOOGLE_SLIDES GOOGLE_DRIVE GOOGLE_FORMS CANVA LAINNYA }
```

- Cakupan direktorat **memakai enum yang sudah ada, `OperatorDirektorat`** (DPPM, DHK, DBTPP), supaya tidak ada enum ganda.
- Nama `AppPermission` dipakai (bukan `Permission`) agar tidak bentrok dengan nama umum di kode.

### 3.3 Model baru

```prisma
model OrgUnit {
  id               String              @id @default(uuid())
  parentId         String?
  type             OrgUnitType
  name             String
  code             String              @unique            // slug stabil, mis. "dppm", "dppm-tim-riset"
  direktoratCode   OperatorDirektorat? @unique            // hanya unit DIREKTORAT pemilik program
  hasWorkspace     Boolean             @default(false)    // true = punya ruang Kerja Tim
  taskCreatePolicy EditPolicy          @default(SEMUA_ANGGOTA)   // lihat Q5
  sortOrder        Int                 @default(0)
  isActive         Boolean             @default(true)
  createdAt        DateTime            @default(now())
  updatedAt        DateTime            @updatedAt

  parent      OrgUnit?         @relation("OrgUnitTree", fields: [parentId], references: [id], onDelete: Restrict)
  children    OrgUnit[]        @relation("OrgUnitTree")
  memberships UnitMembership[]
  tasks       WorkTask[]
  milestones  Milestone[]
  linkGroups  WorkLinkGroup[]
  links       WorkLink[]

  @@index([parentId, sortOrder])
  @@map("org_units")
}

model UnitMembership {
  id        String         @id @default(uuid())
  userId    String
  unitId    String
  role      UnitMemberRole
  createdAt DateTime       @default(now())
  updatedAt DateTime       @updatedAt
  user      User           @relation(fields: [userId], references: [id], onDelete: Cascade)
  unit      OrgUnit        @relation(fields: [unitId], references: [id], onDelete: Cascade)

  @@unique([userId, unitId])          // satu peran per unit per pengguna
  @@index([unitId, role])
  @@map("unit_memberships")
}

model UserPermission {
  id              String              @id @default(uuid())
  userId          String
  permission      AppPermission
  scopeDirektorat OperatorDirektorat?           // null = semua direktorat
  grantedById     String?
  createdAt       DateTime            @default(now())
  user            User                @relation("PermissionUser", fields: [userId], references: [id], onDelete: Cascade)
  grantedBy       User?               @relation("PermissionGrantedBy", fields: [grantedById], references: [id], onDelete: SetNull)

  @@index([userId])
  @@map("user_permissions")
}
// Ditambah di migration.sql (Prisma tidak bisa menyatakan NULLS NOT DISTINCT; PostgreSQL 15+):
// CREATE UNIQUE INDEX user_permissions_user_perm_scope_key
//   ON user_permissions ("userId", permission, "scopeDirektorat") NULLS NOT DISTINCT;

model Milestone {
  id           String     @id @default(uuid())
  unitId       String
  title        String
  description  String?    @db.Text
  targetDate   DateTime   @db.Date
  sortOrder    Int        @default(0)
  createdById  String
  archivedAt   DateTime?
  archivedById String?
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  unit         OrgUnit    @relation(fields: [unitId], references: [id], onDelete: Restrict)
  tasks        WorkTask[]
  // relasi createdBy / archivedBy ke User

  @@index([unitId, archivedAt, targetDate])
  @@map("milestones")
}

model WorkTask {
  id           String              @id @default(uuid())
  unitId       String
  milestoneId  String?                        // opsional (keputusan 8)
  title        String
  description  String?             @db.Text
  picUserId    String                         // PIC utama wajib
  dueDate      DateTime?           @db.Date   // tanpa tenggat = hanya muncul di filter "Semua"
  status       WorkTaskStatus      @default(BELUM_MULAI)
  sortOrder    Int                 @default(0)
  completedAt  DateTime?                      // diisi saat status menjadi SELESAI, dikosongkan jika dibuka lagi
  createdById  String
  updatedById  String?
  archivedAt   DateTime?
  archivedById String?
  createdAt    DateTime            @default(now())
  updatedAt    DateTime            @updatedAt
  unit         OrgUnit             @relation(fields: [unitId], references: [id], onDelete: Restrict)
  milestone    Milestone?          @relation(fields: [milestoneId], references: [id], onDelete: SetNull)
  pic          User                @relation("TaskPic", fields: [picUserId], references: [id])
  createdBy    User                @relation("TaskCreatedBy", fields: [createdById], references: [id])
  supporters   WorkTaskSupporter[]

  @@index([unitId, archivedAt, sortOrder])
  @@index([picUserId, archivedAt, dueDate])
  @@index([milestoneId])
  @@map("work_tasks")
}

model WorkTaskSupporter {
  taskId    String
  userId    String
  createdAt DateTime @default(now())
  task      WorkTask @relation(fields: [taskId], references: [id], onDelete: Cascade)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@id([taskId, userId])
  @@index([userId])
  @@map("work_task_supporters")
}

model WorkLinkGroup {
  id           String     @id @default(uuid())
  unitId       String
  name         String
  sortOrder    Int        @default(0)
  editPolicy   EditPolicy @default(KOORDINATOR)
  archivedAt   DateTime?
  archivedById String?
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  unit         OrgUnit    @relation(fields: [unitId], references: [id], onDelete: Restrict)
  links        WorkLink[]

  @@index([unitId, archivedAt, sortOrder])
  @@map("work_link_groups")
}

model WorkLink {
  id           String         @id @default(uuid())
  unitId       String
  groupId      String?
  title        String
  url          String                       // wajib http(s)
  description  String?
  platform     LinkPlatform   @default(LAINNYA)   // dideteksi dari domain URL
  isPinned     Boolean        @default(false)
  sortOrder    Int            @default(0)
  editPolicy   EditPolicy?                  // null = ikut grup; tanpa grup = KOORDINATOR
  createdById  String
  archivedAt   DateTime?
  archivedById String?
  createdAt    DateTime       @default(now())
  updatedAt    DateTime       @updatedAt
  unit         OrgUnit        @relation(fields: [unitId], references: [id], onDelete: Restrict)
  group        WorkLinkGroup? @relation(fields: [groupId], references: [id], onDelete: SetNull)

  @@index([unitId, archivedAt, isPinned, sortOrder])
  @@map("work_links")
}

model ActivityLog {
  id         String    @id @default(uuid())
  actorId    String?
  action     String              // "task.create", "task.status", "milestone.create", "program.update",
                                  // "program.schedule.update", "proposal.stage.bulk", "pencairan.update", "org.member.add", ...
  entityType String              // "WorkTask" | "Milestone" | "WorkLink" | "Program" | "ProgramStageSchedule" | "Proposal" | "Pencairan" | "OrgUnit" | "User" | ...
  entityId   String
  unitId     String?             // untuk visibilitas data ruang kerja
  direktorat String?             // untuk visibilitas data program (DPPM/DHK/DBTPP)
  programId  String?
  summary    String              // kalimat siap tampil, mis. 'menyelesaikan tugas "Unggah KAK revisi"'
  metadata   Json?               // ringkasan perubahan {field: [lama, baru]}, jumlah item bulk, dll.
  createdAt  DateTime  @default(now())
  actor      User?     @relation(fields: [actorId], references: [id], onDelete: SetNull)

  @@index([createdAt])
  @@index([unitId, createdAt])
  @@index([direktorat, createdAt])
  @@index([entityType, entityId])
  @@index([actorId, createdAt])
  @@map("activity_logs")
}

model AppSetting {               // untuk tab Pengaturan > Aplikasi dan ambang antrean
  key         String   @id      // "queue.proposal_stale_days", "queue.pencairan_stale_days", "app.name"
  value       Json
  updatedById String?
  updatedAt   DateTime @updatedAt

  @@map("app_settings")
}
```

Keputusan desain:
- **Tanggal tenggat dan target memakai tipe `@db.Date`.** Periode Minggu Ini dan Bulan Ini dihitung di server dengan zona Asia/Jakarta. Satu minggu = Senin sampai Minggu (Q10).
- **"Hapus" berarti soft delete** (`archivedAt`) untuk tugas, milestone, tautan, dan grup tautan.
- **Unit tidak pernah dihapus**, hanya dinonaktifkan (`isActive`).
- Unit yang punya `direktoratCode` tidak bisa dinonaktifkan atau dipindah dari bawah DITJEN.
- **Unit DPPM, DHK, dan DBTPP dikaitkan ke program lewat `direktoratCode`, bukan foreign key.** `Program.direktorat` tetap berupa String. Normalisasi data program lama ada di risiko R5.
- **Satu peran per unit per pengguna.** Pengguna yang bertugas di beberapa unit mendapat beberapa baris keanggotaan.

### 3.4 Seed struktur organisasi awal (Tahap 0)

Dibuat oleh `seed-org.js`, dipanggil dari `seed.js`, bersifat idempoten, dan upsert berdasarkan `code`.

```
DITJEN  Direktorat Jenderal Riset dan Pengembangan (ditjen)
├── DIREKTORAT  DBTPP (dbtpp, direktoratCode=DBTPP)
│   ├── TIM  Tim Artikel Ilmiah · Tim Ekosistem Peneliti · Tim Kawasan Sains dan Teknologi · Tim Kompetensi
│   └── SUBBAGIAN  Subbagian Tata Usaha
├── DIREKTORAT  DHK (dhk, direktoratCode=DHK)
│   ├── BAGIAN  Bagian Keuangan dan Umum
│   ├── SUBDIREKTORAT  Sub Direktorat Kemitraan
│   ├── TIM  Tim Hilirisasi dan Industri · Tim Produk
│   └── SUBBAGIAN  Subbagian Tata Usaha
├── DIREKTORAT  DPPM (dppm, direktoratCode=DPPM)
│   ├── TIM  Tim Konsorsium · Tim Pengabdian kepada Masyarakat · Tim Riset
│   └── SUBBAGIAN  Subbagian Tata Usaha
└── SEKRETARIAT  Sekretariat Direktorat Jenderal (setditjen)
    ├── BAGIAN  Bagian Keuangan dan Umum · Bagian Program dan Pelaporan
    └── TIM  Tim Akuntansi dan Pelaporan · Tim Hukum, Tatalaksana, dan Administrasi Kepegawaian · Tim Keuangan
             Tim Komunikasi · Tim Logistik · Tim Perbendaharaan · Tim Tenaga Ahli Direktur Jenderal
```

- `hasWorkspace = true` untuk TIM, BAGIAN, SUBBAGIAN, dan SUBDIREKTORAT. Nilainya `false` untuk DITJEN, DIREKTORAT, dan SEKRETARIAT.
- Jabatan (Direktur, Sespim, Sekretaris Ditjen) **tidak dibuat sebagai unit**. Direktur menjadi keanggotaan `PIMPINAN` di unit direktoratnya (Q3).
- Seed akun demo dan pemetaan role lama dijelaskan di 4.5.

---

## 4. Model akses dan matriks permission

### 4.1 AccessContext (dihitung per request)

Middleware `loadAccess` dijalankan setelah `verifyToken`. Ia membaca `User`, `UserPermission`, dan `UnitMembership` (dengan pohon unit aktif), lalu menyusun `req.access`:

```
req.access = {
  userId, isSystemAdmin, legacyRole, legacyOperatorDirektorat,
  perm: {                       // nilai: 'ALL' | Set<'DPPM'|'DHK'|'DBTPP'> (kosong = tidak punya)
    PROGRAM_VIEW, PROGRAM_MANAGE, PROGRAM_STAGE_UPDATE, PROPOSAL_UPLOAD,
    PROPOSAL_STAGE_UPDATE, PENCAIRAN_UPDATE, KNOWLEDGE_VIEW (boolean)
  },
  programViewScope,             // gabungan, lihat 4.2
  memberships: [{ unitId, role, unitType, direktoratCode, path }],
  visibleUnitIds: Set,          // unit yang ruang kerjanya bisa DIBUKA
  editableUnitIds: Set,         // unit tempat ia KOORDINATOR
  memberUnitIds: Set,           // unit tempat ia KOORDINATOR atau ANGGOTA
  monitoring: { level: 'DITJEN'|'DIREKTORAT'|'TIM'|null, rootUnitIds: [] }
}
```

Data ini dihitung ulang setiap request dari database. Perubahan izin oleh admin langsung berlaku tanpa login ulang, sama seperti pengecekan `isActive` sekarang.

### 4.2 Aturan turunan

> **Diperbarui (model akses baru, 16 November 2026, `perubahan-akses.md`).** Admin sistem = akses penuh; Pimpinan hanya di DITJEN/DIREKTORAT/SEKRETARIAT/BAGIAN; Pimpinan Ditjen juga membuka Research Knowledge. Penjelasan sederhana: `hak-akses.md`. Semua aturan dihitung di satu tempat, `buildAccessContext()`.

- **Cakupan baca program** (`programViewScope`) adalah gabungan dari:
  - cakupan **semua** permission program (`PROGRAM_VIEW` dan semua permission ubah, karena hak ubah sudah termasuk hak lihat),
  - keanggotaan `PIMPINAN`: di unit DITJEN berarti `ALL`; di unit lain berarti direktorat pemilik program pada unit itu atau leluhurnya (Sekretariat dan turunannya: tidak ada),
  - admin sistem: `ALL`.

  Program, proposal, dan berkas `/uploads` hanya terlihat jika direktoratnya masuk cakupan ini.
- **Menu Program & Proposal** tampil jika `programViewScope` tidak kosong.
- **Research Knowledge** butuh `KNOWLEDGE_VIEW`, atau peran `PIMPINAN` di DITJEN, atau admin sistem.
- **Ruang Update Program untuk direktorat X** tampil jika pengguna punya minimal satu dari `PROGRAM_STAGE_UPDATE`, `PROPOSAL_STAGE_UPDATE`, atau `PENCAIRAN_UPDATE` dengan cakupan X atau semua. Setiap kelompok antrean hanya tampil untuk permission yang sesuai (5.3).
- **Unit yang terlihat (Kerja Tim):**
  - `PIMPINAN` di unit U (hanya bila U bertipe DITJEN, DIREKTORAT, SEKRETARIAT, atau BAGIAN; selain itu ditolak di Pengaturan dan diabaikan di konteks akses): U dan seluruh turunannya, baca saja.
  - `KOORDINATOR` atau `ANGGOTA` di U: U, ditambah **baca saja** semua unit di bawah DIREKTORAT/SEKRETARIAT terdekat dari U (17 November 2026: anggota tim melihat to-do semua tim satu direktorat). Hak ubah (`memberUnitIds`, `editableUnitIds`) tetap hanya U.
  - Leluhur unit hanya tampil sebagai nama di breadcrumb, tanpa isi.
  - Admin sistem melihat **dan** mengubah semua unit (sebagai koordinator di semua unit). Ini menggantikan Q6.
- **Monitoring:**
  - `PIMPINAN` di DITJEN: level DITJEN, semua unit.
  - `PIMPINAN` di DIREKTORAT, SEKRETARIAT, atau BAGIAN: level DIREKTORAT (artinya "unit pimpinan"), terkunci ke unitnya dan turunannya.
  - Admin sistem: level DITJEN, semua unit.
  - `KOORDINATOR`: level TIM untuk tim-tim miliknya.
  - Selain itu tidak punya akses.
  - Jika pengguna punya beberapa peran, dipakai cakupan terluas.
- **Pengaturan** hanya untuk `isSystemAdmin`. **Profil** untuk semua pengguna.
- **Admin sistem** (`isSystemAdmin`): semua permission program `ALL`, `KNOWLEDGE_VIEW`, semua unit terlihat, menjadi anggota, dan bisa diedit, Monitoring DITJEN, menu lengkap. Middleware dan service tidak memeriksa admin secara terpisah. Baris izin aslinya tidak diubah.
- **To-do, Milestone, Update Program** adalah modul terpisah: mutasi milestone dijaga `requireUnitAccess('edit')` di route (hanya Koordinator dan admin); To-do mengikuti kebijakan tim di service; Update Program hanya untuk pemegang izin update direktorat.

### 4.3 Matriks

Keterangan: L = lihat, U = ubah, "–" = tidak ada akses.

| Objek | Pimpinan Ditjen | Pimpinan Direktorat X | Koordinator Tim T | Anggota Tim T | Pengelola Program (permission, cakupan S) | Admin Sistem |
|---|---|---|---|---|---|---|
| Beranda | L (semua yang ia boleh lihat) | L | L | L | L | L |
| Kerja Tim T: daftar, detail tugas, milestone, kalender, tautan | L semua tim | L tim di bawah X | L | L | – (kecuali anggota) | – (kecuali anggota) |
| Membuat tugas di T | – ¹ | – ¹ | U | U jika `taskCreatePolicy = SEMUA_ANGGOTA` | – | – |
| Mengubah tugas di T | – | – | U semua field, hapus, ubah urutan | Tugas yang ia PIC atau pendukung: status dan deskripsi. Tugas buatannya sendiri: semua field dan hapus. | – | – |
| Milestone di T | L | L | U (buat, ubah, hapus jika tidak ada tugas aktif) | L | – | – |
| Tautan di T | L | L | U semua | U jika `editPolicy` tautan atau grupnya `SEMUA_ANGGOTA`; menambah tautan ke grup seperti itu | – | – |
| Ruang Update Program direktorat D | L ² | L ² | – | – | U untuk D ∈ S (kelompok sesuai permission) | – |
| Program & Proposal (lihat) | L semua | L direktorat X | – ³ | – ³ | L direktorat ∈ S | – ³ |
| Buat / edit / arsip program | – | – | – | – | `PROGRAM_MANAGE` di S | – |
| Jadwal tahap, NCE, tahap custom, dokumen tahap | – | – | – | – | `PROGRAM_STAGE_UPDATE` di S | – |
| Upload Excel proposal, arsip proposal | – | – | – | – | `PROPOSAL_UPLOAD` di S (Q4) | – |
| Pindah tahap proposal (satuan / massal) | – | – | – | – | `PROPOSAL_STAGE_UPDATE` di S | – |
| Pencairan | – | – | – | – | `PENCAIRAN_UPDATE` di S | – |
| Research Knowledge | butuh `KNOWLEDGE_VIEW` | butuh `KNOWLEDGE_VIEW` | butuh `KNOWLEDGE_VIEW` | butuh `KNOWLEDGE_VIEW` | butuh `KNOWLEDGE_VIEW` | butuh `KNOWLEDGE_VIEW` |
| Monitoring | L semua level | L direktorat X ke bawah | L level tim T | – | – | – |
| Pengaturan (pengguna, struktur, keanggotaan, izin, audit, aplikasi) | – | – | – | – | – | U |
| Profil sendiri (nama, kata sandi; melihat keanggotaan dan izin) | U | U | U | U | U | U |

Catatan matriks:
1. Pimpinan baca saja kecuali punya peran lain di unit itu. Apakah Pimpinan direktorat boleh menugaskan pekerjaan ke tim di bawahnya masih ditanyakan di Q7.
2. "Pimpinan melihat Update Program" ini usulan: tampil baca saja, tanpa tombol form. Bisa dimatikan.
3. Bisa melihat jika juga punya `PROGRAM_VIEW` atau permission program lain.

**PIC dan pendukung** harus anggota langsung unit tersebut (KOORDINATOR atau ANGGOTA). Tidak ada lagi PIC berupa nama yang diketik manual seperti di KSTI.

### 4.4 Kesetaraan dengan endpoint lama (Tahap 0)

Path endpoint tidak berubah. Middleware lama diimplementasikan ulang di atas `req.access`:

| Middleware lama | Pengganti |
|---|---|
| `isUpdater` (upload proposal) | `requirePerm('PROPOSAL_UPLOAD')` + cakupan program dari `:programId` |
| `isUpdater` (arsip proposal, satuan dan bulk) | `requirePerm('PROPOSAL_UPLOAD')` + cakupan program dari proposal (Q4) |
| `isUpdater` (stage, bulk-stage, schedule dan realisasi proposal) | `requirePerm('PROPOSAL_STAGE_UPDATE')` + cakupan program dari proposal. Bulk ditolak seluruhnya jika ada satu proposal di luar cakupan. |
| `isUpdater` (pencairan) | `requirePerm('PENCAIRAN_UPDATE')` + cakupan program dari proposal |
| `isUpdaterOrOperator` (POST, PATCH, DELETE program) | `requirePerm('PROGRAM_MANAGE')` + cakupan |
| `isUpdaterOrOperator` (custom-stage, schedules, realisasi, revise, PUT stage, document, documents/:type) | `requirePerm('PROGRAM_STAGE_UPDATE')` + cakupan |
| `isUpdaterOrOperator` (stage-masters) | punya minimal satu permission program ubah |
| `requireProgramScope` | `requireProgramInScope(perm)`: 404 jika program tidak ada, sudah diarsip, atau di luar cakupan (sama dengan sekarang) |
| `isSupervisorOrUpdater` (knowledge) | `requirePerm('KNOWLEDGE_VIEW')` |
| `isProposalViewer`, `verifyToken` (baca program) | `programViewScope` tidak kosong; filter direktorat = cakupan |

**Adapter actor.** Service admin tetap memeriksa `actor.role === 'OPERATOR'`. Controller membentuk actor dari akses supaya logika service tidak perlu diubah:

```
toServiceActor(access, permission, targetDirektorat?) =
  cakupan permission == ALL      → { role: 'UPDATER', userId }
  cakupan = satu direktorat D    → { role: 'OPERATOR', operatorDirektorat: D, userId }
  cakupan > 1 direktorat         → controller memvalidasi targetDirektorat ∈ cakupan
                                   (program lama dari middleware, direktorat baru dari body),
                                   lalu → { role: 'UPDATER', userId }
```

**Filter baca.** Parameter `operatorDirektorat` di `program.services`, `proposal.services`, dan fallback `ai.controller` digeneralisasi menjadi `string | string[] | undefined` (`where.direktorat = { in: [...] }`). Ini perubahan mekanis tanpa mengubah aturan bisnis, dilindungi oleh tes yang sudah ada ditambah tes kesetaraan.

**`/uploads`.** Pengecekan role OPERATOR diganti dengan "direktorat program ∈ `programViewScope`".

**JWT dan `verifyToken`.** `role` di token boleh null. Pengecekannya menjadi `(dbRole ?? null) === (tokenRole ?? null)`. Pengecekan `operatorDirektorat` tetap berlaku hanya jika `role === 'OPERATOR'`.

**Tes wajib Tahap 0.** Untuk setiap akun demo (SUPERVISOR, UPDATER, OPERATOR per direktorat) dan setiap endpoint di 1.5, status HTTP dan isi data harus identik antara sebelum dan sesudah. Tes ditulis sebagai tabel di `tests/access.equivalence.test.js`.

### 4.5 Pemetaan role lama (migrasi data Tahap 0)

| Role lama | `UserPermission` yang dibuat |
|---|---|
| UPDATER | `PROGRAM_VIEW`, `PROGRAM_MANAGE`, `PROGRAM_STAGE_UPDATE`, `PROPOSAL_UPLOAD`, `PROPOSAL_STAGE_UPDATE`, `PENCAIRAN_UPDATE` dengan cakupan null (semua), ditambah `KNOWLEDGE_VIEW` |
| OPERATOR (D) | `PROGRAM_VIEW`, `PROGRAM_MANAGE`, `PROGRAM_STAGE_UPDATE` dengan cakupan D |
| SUPERVISOR | `PROGRAM_VIEW` (semua) dan `KNOWLEDGE_VIEW` |

- Ditulis di `migration.sql` sebagai `INSERT ... SELECT` dari `users`, idempoten. `seed.js` juga diperbarui untuk akun demo.
- `isSystemAdmin` **tidak** diisi otomatis. Hanya akun demo `updater@lpdp.go.id` yang di-seed sebagai admin di lingkungan dev (Q11).
- Akun lama tidak otomatis menjadi anggota unit mana pun. Admin menambahkan keanggotaan lewat Pengaturan.

### 4.6 ASRI (keputusan 14)

1. Di `context_gatherer.py`, `sanitize_and_execute_custom_sql` diubah dari denylist menjadi **allowlist tabel**. Hanya tabel di `db_schema.json` yang boleh muncul setelah `FROM` dan `JOIN`. Denylist lama tetap dipertahankan sebagai lapisan kedua.
2. Pola tabel baru ditambahkan ke `FORBIDDEN_SQL_PATTERNS`: `org_units`, `unit_memberships`, `user_permissions`, `work_tasks`, `work_task_supporters`, `milestones`, `work_link_groups`, `work_links`, `activity_logs`, `app_settings`.
3. `db_schema.json` tidak diubah.
4. Tes Python: query yang menyentuh tabel baru harus mengembalikan `None`.
5. Pemetaan akses ke payload ASRI (di `ai.controller.js`):
   - `programViewScope = ALL` dikirim sebagai `user_role = SUPERVISOR`.
   - Tepat satu direktorat dikirim sebagai `user_role = OPERATOR` dengan `operator_direktorat = D`. Untuk akun lama, hasilnya sama dengan sekarang.
   - Lebih dari satu direktorat atau kosong dikirim sebagai `OPERATOR` dengan `operator_direktorat = "__TANPA_DIREKTORAT__"`. Akibatnya ASRI hanya menjawab regulasi atau umum, tanpa data program (R4).

   Ini tidak mengubah FastAPI selain langkah 1 dan 2.

---

## 5. Kontrak API [KONTRAK]

### 5.1 Konvensi untuk semua endpoint baru

- Prefix `/api`. Semua butuh `verifyToken` + `loadAccess`.
- **Request body memakai camelCase** (mengikuti `/admin` yang sudah ada). **Query string memakai snake_case.** **Response memakai snake_case.**
- Bentuk respons:
  - Baca tunggal: `{ "data": {...} }`
  - Daftar: `{ "data": [...], "meta": { "page", "limit", "total" } }` (`meta` hanya jika berpaginasi)
  - Mutasi: `{ "message": "...", "data": {...} }`
  - Error: `{ "message": "..." }`
- Kode status:
  - `400` validasi
  - `401` sesi tidak berlaku
  - `403` punya akses baca tetapi tidak boleh mengubah
  - `404` objek tidak ada atau di luar cakupan baca (pola yang sama dengan `requireProgramScope`)
  - `409` konflik aturan (milestone masih punya tugas aktif, unit pemilik program, dan sejenisnya)
- Tanggal ditulis sebagai `"YYYY-MM-DD"`. Timestamp ditulis sebagai ISO 8601 UTC.
- Parameter `period` bernilai `week`, `month`, atau `all` (default `week`), dihitung dengan zona Asia/Jakarta, Senin sampai Minggu.
- Referensi pengguna selalu berbentuk `{ "id", "name" }`.
- Setiap mutasi menulis `ActivityLog` lewat helper `logActivity()`.

### 5.2 Akses (Tahap 0)

**GET `/api/me/access`**. Semua pengguna yang login.

```json
{ "data": {
  "user": { "id": "…", "name": "…", "email": "…", "is_system_admin": false,
            "legacy_role": "OPERATOR", "legacy_operator_direktorat": "DPPM" },
  "permissions": [ { "permission": "PROGRAM_MANAGE", "scope": "DPPM" } ],
  "program_scope": {
    "view": ["DPPM"], "manage": ["DPPM"], "stage_update": ["DPPM"],
    "proposal_upload": [], "proposal_stage_update": [], "pencairan_update": []
  },
  "can_view_knowledge": false,
  "memberships": [ { "unit_id": "…", "unit_name": "Tim Riset", "unit_type": "TIM", "role": "KOORDINATOR",
                     "direktorat_code": null, "path": [ { "id": "…", "name": "DPPM" } ] } ],
  "program_queue_direktorats": ["DPPM"],
  "monitoring": { "level": "TIM", "root_unit_ids": ["…"] },
  "menu": { "beranda": true, "ruang_kerja": true, "program": true, "monitoring": true,
            "knowledge": false, "pengaturan": false }
} }
```

Nilai cakupan adalah `"ALL"` atau array kode direktorat. Array kosong berarti tidak punya akses.

### 5.3 Jalur A: Kerja Tim, `/api/workspace`

| Method & path | Request | Respons `data` | Pengecekan |
|---|---|---|---|
| GET `/workspace/units?search=` | – | `{ my_teams: [UnitCard], groups: [{ unit_id, name, type, teams: [UnitCard] }] }`. Grup per DIREKTORAT atau SEKRETARIAT. | Hanya unit di `visibleUnitIds` dengan `hasWorkspace` dan aktif |
| GET `/workspace/units/:unitId` | – | `UnitHeader` | unit ∈ visible |
| GET `/workspace/units/:unitId/members` | – | `[{ id, name, role }]` | unit ∈ visible |
| GET `/workspace/units/:unitId/tasks` | query: `period, search, pic_user_id, milestone_id, status, sort=sort_order\|due_date\|status, page, limit` | `[Task]` + `meta`, ditambah `counts: { total, done, late }` | visible |
| POST `/workspace/units/:unitId/tasks` | `{ title, description?, picUserId, supporterUserIds?: [], dueDate?, milestoneId? }` | `Task` | KOORDINATOR, atau ANGGOTA jika `taskCreatePolicy = SEMUA_ANGGOTA`. PIC dan pendukung harus anggota unit. Milestone harus milik unit yang sama. |
| GET `/workspace/tasks/:taskId` | – | `Task` + `activity: [Activity]` (10 terakhir) | unit tugas ∈ visible |
| PATCH `/workspace/tasks/:taskId` | sebagian dari `{ title, description, picUserId, supporterUserIds, dueDate, milestoneId, status }` | `Task` | Per field sesuai 4.3. Field yang tidak diizinkan dijawab 403 dengan daftar field. |
| DELETE `/workspace/tasks/:taskId` | – | `{ id, archived_at }` | KOORDINATOR, atau pembuat tugas |
| PUT `/workspace/units/:unitId/tasks/order` | `{ taskIds: [..] }` (urutan baru untuk tugas yang terlihat) | `{ updated: n }` | Siapa pun yang boleh membuat tugas di unit |
| GET `/workspace/units/:unitId/milestones` | `include_archived?` | `[Milestone]` | visible |
| POST `/workspace/units/:unitId/milestones` | `{ title, description?, targetDate }` | `Milestone` | KOORDINATOR |
| PATCH `/workspace/milestones/:id` | sebagian dari `{ title, description, targetDate, sortOrder }` | `Milestone` | KOORDINATOR |
| DELETE `/workspace/milestones/:id` | – | `{ id, archived_at }` | KOORDINATOR. **409** jika masih ada tugas tidak terarsip yang belum SELESAI. |
| GET `/workspace/units/:unitId/calendar` | query: `from, to` (maksimal 62 hari), `pic_user_id` | `[{ type: "TASK"\|"MILESTONE", id, title, date, status, is_late, pic? }]` | visible |
| GET `/workspace/units/:unitId/links` | – | `{ pinned: [Link], groups: [{ id, name, edit_policy, can_edit, links: [Link] }], ungrouped: [Link] }` | visible |
| POST `/workspace/units/:unitId/link-groups` · PATCH / DELETE `/workspace/link-groups/:id` | `{ name, editPolicy? }` | `LinkGroup` | KOORDINATOR |
| POST `/workspace/units/:unitId/links` | `{ title, url, description?, groupId?, isPinned?, editPolicy? }` | `Link` | KOORDINATOR, atau ANGGOTA jika grup `SEMUA_ANGGOTA`. `isPinned` dan `editPolicy` hanya KOORDINATOR. |
| PATCH / DELETE `/workspace/links/:id` | sebagian | `Link` | Sesuai `editPolicy` efektif. `isPinned` hanya KOORDINATOR. |
| PUT `/workspace/units/:unitId/links/order` | `{ groupId?: string, linkIds: [] }` | `{ updated }` | KOORDINATOR |

Bentuk objek:

```
UnitCard   = { id, name, code, type, parent_name, my_role: "KOORDINATOR"|"ANGGOTA"|"PIMPINAN"|null,
               access: "EDIT"|"READ", progress: { total, done, percent, late } }      // progres = semua tugas aktif tidak terarsip
UnitHeader = UnitCard + { path: [{id,name}], coordinators: [UserRef], member_count,
               capabilities: { can_create_task, can_manage_milestones, can_manage_links, can_reorder } }
Task       = { id, unit_id, title, description, status, pic: UserRef, supporters: [UserRef],
               due_date, is_late, milestone: { id, title, is_archived } | null, sort_order,
               completed_at, created_by: UserRef, created_at, updated_at,
               permissions: { can_edit_fields: ["status","description",...], can_delete } }
Milestone  = { id, unit_id, title, description, target_date, sort_order,
               progress: { total, done, percent }, is_late, active_task_count, can_delete }
Link       = { id, title, url, description, platform, is_pinned, group_id, sort_order,
               edit_policy_effective, can_edit, created_by: UserRef }
```

- `is_late` untuk tugas: belum SELESAI dan `due_date < hari ini` (Jakarta).
- `is_late` untuk milestone: `target_date < hari ini` dan progres belum 100% (atau ada tugas belum selesai).

A juga menyediakan fungsi baca `workspace.queries.js` (`listTasksForUser`, `countTasksByUnit`, `trendByWeek`). Fungsi ini dipakai oleh E dan F, bukan endpoint.

### 5.4 Jalur B: Update Program, `/api/program-queue`

| Method & path | Query | Respons `data` | Pengecekan |
|---|---|---|---|
| GET `/program-queue/summary` | `period` | `[{ direktorat, name, counts: { overdue_stages, due_stages, proposal_programs, proposals_need_move, pencairan_need_action } }]` | Hanya direktorat di `program_queue_direktorats`. Hitungan kelompok yang tidak boleh dilihat bernilai `null`. |
| GET `/program-queue/:direktorat` | `period, program_id?` | `Queue` (di bawah) | direktorat ∈ `program_queue_direktorats`, selain itu 404 |
| GET `/program-queue/by-program` | `program_ids=a,b,c` | `{ "<program_id>": { overdue_stages, due_stages } }` | Hanya program dalam `programViewScope`. Dipakai kolom "Update jatuh tempo" di D. |

```
Queue = {
  direktorat, period: { key, start, end },
  programs: [{ id, name }],
  groups: {
    overdue_stages:        { visible, items: [StageItem & { days_late }] },
    due_stages:            { visible, items: [StageItem & { days_left }] },
    proposals_need_move:   { visible, items: [{ program_id, program_name, stage_master_id, stage_name, stage_order,
                                                proposal_count, max_days_in_stage, proposal_ids: [] }] },
    pencairan_need_action: { visible, items: [{ program_id, program_name, tahap, status, proposal_count,
                                                proposals: [{ id, judul_riset, nama_peneliti, status, catatan,
                                                              updated_at, days_in_status }] }] }
  }
}
StageItem = { program_id, program_name, sumber_dana, schedule_id, stage_master_id, stage_no, stage_name,
              is_custom, planned_start, planned_end, actual_start }
```

Definisi kelompok (dihitung saat request, tanpa tabel baru):

1. **Tahapan overdue** (`visible` jika `PROGRAM_STAGE_UPDATE`): `ProgramStageSchedule` dengan `actualEnd = null` dan `plannedEnd < awal hari ini` (Jakarta), program tidak diarsip, `program.direktorat = D`. Mencakup tahap custom. Tidak dipengaruhi `period`. Ini sama dengan varian `getProgramStages` untuk tahap yang belum selesai (Q8).
2. **Jatuh tempo** (`PROGRAM_STAGE_UPDATE`): `actualEnd = null` dan `plannedEnd` antara hari ini dan akhir periode. Untuk `period = all`: semua yang `plannedEnd ≥ hari ini`, dibatasi 100 item.
3. **Proposal perlu pindah tahap** (`PROPOSAL_STAGE_UPDATE`): proposal tidak diarsip, tahap saat ini bukan tahap PROPOSAL terakhir, dan memenuhi salah satu:
   - sudah `AppSetting queue.proposal_stale_days` hari (default 30) sejak `currentStageEnteredAt`, atau
   - `ProposalStageSchedule.plannedEnd` untuk tahap saat ini sudah lewat.

   Dikelompokkan per program dan tahap (Q12).
4. **Pencairan perlu tindak lanjut** (`PENCAIRAN_UPDATE`): status `DIKEMBALIKAN_PMO` atau `DIKEMBALIKAN_LPDP`, atau status `MENUNGGU_PENCAIRAN`, `VERIFIKASI_PMO`, `VERIFIKASI_LPDP` yang tidak berubah lebih dari `queue.pencairan_stale_days` hari (default 14). Dikelompokkan per program, tahap, dan status (Q12).

Catatan pelaksanaan (Tahap 3, dari implementasi Jalur B; rincian di `backend/src/modules/program-queue/README.md`):

- "Hari ini" dan umur (hari dalam tahap/status) dihitung dalam hari kalender Asia/Jakarta. Tanggal rancangan jadwal dibandingkan dalam format tanggal yang sama dengan `getProgramStages`.
- Proposal: ambang umur memakai **minimal** `queue.proposal_stale_days` hari. Pemicu jadwal hanya jadwal **tahap aktif** proposal yang belum selesai dan targetnya lewat; jadwal tahap lain tidak dihitung.
- Pencairan: status menunggu atau verifikasi masuk setelah **lebih dari** `queue.pencairan_stale_days` hari. Status cair tidak pernah masuk.
- Setting yang tidak ada atau bukan bilangan bulat positif memakai default (30 dan 14). Modul antrean tidak menulis ulang setting.
- Program dan proposal yang diarsip dikeluarkan dari semua kelompok. Modul antrean hanya membaca; `recomputeProgramState` tidak dipanggil.

**Aksi dari panel samping** memakai endpoint lama tanpa perubahan path:

| Aksi | Endpoint |
|---|---|
| Data form | GET `/api/programs/:id/stages` |
| Simpan tanggal, target, NCE | PUT `/api/admin/programs/:id/schedules/:scheduleId` |
| Upload / hapus dokumen | POST / DELETE `/api/admin/programs/:id/stages/:scheduleId/document` |
| Update massal proposal | GET `/api/proposals?program_id=` lalu PUT `/api/admin/proposals/bulk-stage` |
| Buka pencairan | PUT `/api/admin/proposals/:id/pencairan/:tahap` |

Setelah aksi berhasil, cache `programQueue`, `programs`, dan `proposals` diinvalidasi.

### 5.5 Jalur C: Organisasi dan Pengaturan, `/api/org` (semua butuh `isSystemAdmin`); Profil, `/api/me`

| Method & path | Request | Respons `data` | Aturan |
|---|---|---|---|
| GET `/org/units` | query `include_inactive` | Pohon `[{ id, parent_id, type, name, code, direktorat_code, has_workspace, task_create_policy, sort_order, is_active, member_count, active_task_count, children: [...] }]` | – |
| POST `/org/units` | `{ parentId, type, name, code?, hasWorkspace?, taskCreatePolicy?, sortOrder? }` | Unit | `parentId` wajib (kecuali tidak ada DITJEN). `code` dibuat otomatis dari nama jika kosong. `direktoratCode` **tidak bisa** diisi lewat API (hanya seed), supaya pemilik program tetap tiga direktorat. |
| PATCH `/org/units/:id` | sebagian dari `{ name, type, hasWorkspace, taskCreatePolicy, sortOrder }` | Unit | `type` unit ber-`direktoratCode` tidak bisa diubah |
| PUT `/org/units/:id/move` | `{ parentId, sortOrder? }` | Unit | Tidak boleh membentuk siklus. Unit ber-`direktoratCode` tidak bisa dipindah (409). |
| POST `/org/units/:id/deactivate` · `/activate` | – | Unit | Unit ber-`direktoratCode` tidak bisa dinonaktifkan (409). Menonaktifkan unit menyembunyikan ruang kerjanya; datanya tetap ada. |
| GET `/org/units/:id/members` | – | `[{ membership_id, user: UserRef, email, role, other_units: [{ unit_id, name, role }] }]` | – |
| POST `/org/units/:id/members` | `{ userId, role }` | Membership | 409 jika sudah menjadi anggota |
| PATCH `/org/memberships/:id` | `{ role }` | Membership | – |
| DELETE `/org/memberships/:id` | query `force?` | `{ id }` | **409** jika pengguna masih PIC tugas aktif di unit itu, kecuali `force=true` (tugas tetap ada, PIC ditandai "bukan anggota") (Q13) |
| GET `/org/users` | `search, is_active, page, limit` | `[{ id, name, email, is_active, is_system_admin, legacy_role, memberships_count, permissions_summary }]` + `meta` | – |
| POST `/org/users` | `{ name, email, password, isSystemAdmin? }` | User | Email unik dan dinormalisasi. Kata sandi minimal 8 karakter, hash bcrypt. |
| PATCH `/org/users/:id` | sebagian dari `{ name, isActive, isSystemAdmin }` | User | Tidak bisa menonaktifkan diri sendiri atau mencabut admin terakhir (409) |
| POST `/org/users/:id/reset-password` | `{ password }` | `{ id }` | – |
| GET `/org/permissions` | `search, page` | `[{ user: UserRef, permissions: [{ permission, scope }] }]` | – |
| PUT `/org/users/:id/permissions` | `{ permissions: [{ permission, scopeDirektorat: "DPPM"\|"DHK"\|"DBTPP"\|null }] }` | Set baru | Mengganti seluruh set. Cakupan hanya boleh tiga direktorat atau null. |
| GET `/org/audit-logs` | `actor_id, action, entity_type, unit_id, from, to, page, limit` | `[{ id, actor: UserRef, action, entity_type, entity_id, summary, metadata, created_at }]` + `meta` | – |
| GET / PUT `/org/settings` | PUT: `{ "<key>": value }` | `{ "<key>": value }` | Hanya key yang terdaftar |
| GET `/me/profile` | – | `{ id, name, email, memberships: [...], permissions: [...] }` | Semua pengguna |
| PATCH `/me/profile` | `{ name }` | profile | Semua pengguna |
| PUT `/me/password` | `{ currentPassword, newPassword }` | `{ ok: true }` | Kata sandi lama wajib cocok, dibatasi rate limit |

### 5.6 Jalur E: Beranda, `/api/home` (Tahap 2)

| Method & path | Query | Respons `data` |
|---|---|---|
| GET `/home/summary` | `period=week\|month` | `{ greeting: { name, date, memberships_label }, task_stats: { active, done, late, due_3_days } }`. Tugas tim tempat pengguna menjadi PIC atau pendukung **ditambah tugas program (rencana kerja) tempat pengguna menjadi PIC** (18 Nov 2026, definisi bersama `program-plan.queries.js`). Rinciannya: `active` = belum selesai dengan tenggat dalam periode atau terlambat; `done` = `completedAt` dalam periode; `late` = belum selesai dan tenggat < hari ini; `due_3_days` = belum selesai dengan tenggat antara hari ini dan hari ini + 3. |
| GET `/home/my-work` | `period` | `{ team_tasks: [Task (ringkas) & { unit_name }], milestones: [{ id, unit_id, unit_name, title, target_date, progress, is_late, days_left }] (tambahan: milestone tim keanggotaan saya, belum 100%, target <= hari ini + 7), program_updates: [{ kind: "STAGE_OVERDUE"\|"STAGE_DUE", program_id, program_name, schedule_id, stage_name, direktorat, date, days_late }] }`. Urutan: terlambat dulu, lalu tenggat terdekat. Maksimal 10 per kelompok. `program_updates` hanya untuk `program_queue_direktorats` dan kelompok yang terlihat. Tambahan 18 Nov 2026 (aditif): `program_tasks: [{ id, program_id, program_name, direktorat, title, status, due_date, is_late, milestone_title, sub_milestone_title }]` (PIC, belum selesai, filter tenggat sama dengan `team_tasks`), `totals.program_tasks`, dan `program_update_summary: [{ direktorat, overdue, due }]`. Beranda menampilkan satu kartu program: antrean Update Program (ringkasan per direktorat + 3 paling mendesak) bila pengguna punya izin tahapan, selain itu kartu perhatian dari `/home/attention`; daftar tahap overdue tidak lagi tampil dua kali. |
| GET `/home/attention` | – | `{ overdue_stages: [StageItem (5 teratas)], proposals_need_update: [{ program_id, program_name, stage_name, proposal_count }], pencairan: [{ program_id, program_name, status, count }] }`. Hanya program di `programViewScope`, dengan definisi yang sama seperti 5.4. |
| GET `/home/activity` | `limit=20` | `[{ id, actor: UserRef, summary, entity_type, entity_id, link, created_at }]`. `ActivityLog` dengan `unitId ∈ visibleUnitIds` atau `direktorat ∈ programViewScope`. |

Tombol akses cepat dihitung di frontend dari `/api/me/access`. Tidak ada endpoint khusus.

### 5.7 Jalur F: Monitoring, `/api/monitoring` (Tahap 2)

| Method & path | Query | Respons `data` |
|---|---|---|
| GET `/monitoring/scope` | – | `{ level, root_units: [{ id, name, type }], selectable: { DITJEN: bool, DIREKTORAT: [unit], TIM: [unit] } }` |
| GET `/monitoring/overview` | `unit_id` (default akar cakupan), `month=YYYY-MM` | `{ unit: { id, name, type }, breadcrumb: [...], level, attention: { overdue_stages, late_tasks, late_milestones, returned_pencairan }, rows: [{ unit_id, name, type, task_progress: { total, done, percent }, late_tasks, holds_programs, programs_active, overdue_stages, serapan_percent, can_drill }] }` |
| GET `/monitoring/attention/:kind` | `unit_id, month`; `kind` ∈ `overdue_stages, late_tasks, late_milestones, returned_pencairan` | `[...]` item detail sesuai jenisnya |
| GET `/monitoring/team/:unitId` | `month` | `{ by_pic: [{ user: UserRef, total, done, late, state: "ON_TRACK"\|"LATE" }], milestones: [Milestone] }` |
| GET `/monitoring/trend` | `unit_id, weeks=8` | `[{ week_start, done, late }]` |

Aturan:
- **Angka to-do, milestone, dan update program ditampilkan terpisah** (mis. `late_tasks`, `late_milestones`, `overdue_stages`), tidak dijumlahkan menjadi satu angka "pekerjaan".
- Cakupan: admin dan Pimpinan Ditjen semua unit; pimpinan lain unitnya dan turunannya; Koordinator timnya (lihat 4.2). Router sudah dijaga `requireMonitoringLevel`.
- Progres tugas sebuah unit dihitung dari tugas di unit itu dan semua turunannya dengan tenggat dalam bulan terpilih (Q14).
- `holds_programs` bernilai true hanya untuk unit ber-`direktoratCode`. Kolom program bernilai `null` untuk unit lain; UI menulis "Tidak memegang program". Di level TIM tidak ada kolom program.
- `serapan_percent` memakai rumus yang sama dengan `getSummary.direktorat_stats`: realisasi dari pencairan berstatus `CAIR_KE_PT` atau `CAIR_KE_PENELITI`, dibagi anggaran (pagu, atau jumlah dana proposal jika pagu kosong).
- `overdue_stages` memakai definisi 5.4.

Pengecekan: `unit_id` harus berada di dalam cakupan monitoring pengguna. Jika tidak, 404.

### 5.8 Jalur D: Program dan Proposal, peta tombol ke endpoint

| Tombol / bagian | Permission (direktorat program) | Endpoint |
|---|---|---|
| Daftar program, kartu metrik, donut, progres | `programViewScope` | GET `/api/programs`, `/api/programs/summary` |
| Kolom Serapan | idem | GET `/api/programs`. **Usulan tambahan:** field `total_realisasi` dan `serapan_percent` di setiap item. |
| Kolom Update jatuh tempo | idem | GET `/api/program-queue/by-program` (B) |
| Detail: header (pemilik, sumber dana, pagu, realisasi) | idem | GET `/api/programs/:id/detail`. **Usulan tambahan:** `total_realisasi`. |
| Tab Timeline | idem | GET `/api/programs/:id/stages` |
| Tab Proposal (+ ringkasan per tahap) | idem | GET `/api/proposals?program_id=`, GET `/api/proposals/summary?program_id=` (`stage_stats`) |
| Tab Dokumen | idem | **Baru:** GET `/api/programs/:id/documents` → `{ stage_documents: [...], program_documents: [{ type, status, file_url, updated_at }] }` |
| Tab Riwayat | idem | **Baru:** GET `/api/programs/:id/history` → `[{ kind: "STAGE_MOVE"\|"REVISION"\|"IMPORT"\|"ARCHIVE"\|"ACTIVITY", at, actor: UserRef, summary, reason }]` (dari `ProgramStageHistory`, kolom revisi, `DataImport`, `ActivityLog`) |
| + Tambah program | `PROGRAM_MANAGE` | GET `/api/admin/stage-masters`, POST `/api/admin/programs`. Pilihan direktorat dibatasi DPPM, DHK, DBTPP ∩ cakupan. |
| Edit program | `PROGRAM_MANAGE` | PATCH `/api/admin/programs/:id` |
| Arsip program | `PROGRAM_MANAGE` | DELETE `/api/admin/programs/:id` |
| Update tahapan (panel), revisi NCE | `PROGRAM_STAGE_UPDATE` | PUT `/api/admin/programs/:id/schedules/:scheduleId` |
| Tambah / hapus tahap custom | `PROGRAM_STAGE_UPDATE` | POST / DELETE `/api/admin/programs/:id/custom-stage[/:scheduleId]` |
| Upload / hapus dokumen tahap | `PROGRAM_STAGE_UPDATE` | POST / DELETE `/api/admin/programs/:id/stages/:scheduleId/document` |
| Unduh dokumen | `programViewScope` | GET `/uploads/<file>` lewat `downloadProtectedFile` |
| Upload proposal (Excel) | `PROPOSAL_UPLOAD` | POST `/api/admin/programs/:id/proposals/upload` |
| Arsip proposal (satuan / massal) | `PROPOSAL_UPLOAD` (Q4) | DELETE `/api/admin/proposals/:id`, `/api/admin/proposals/bulk-archive` |
| Ubah tahap proposal (satuan / massal) | `PROPOSAL_STAGE_UPDATE` | PUT `/api/admin/proposals/:id/stage`, `/api/admin/proposals/bulk-stage` |
| Ubah pencairan | `PENCAIRAN_UPDATE` | PUT `/api/admin/proposals/:id/pencairan/:tahap` |
| Tab Proposal (halaman), detail proposal | `programViewScope` | GET `/api/proposals/summary`, `/filters`, `/`, `/:id/detail` |

Endpoint tambahan dan field tambahan ini **bersifat aditif**: field lama tidak diubah atau dihapus. D menulisnya di `program.services.js` atau modul program tanpa menyentuh fungsi aturan bisnis.

---

### 5.9 Rencana kerja program, `/api/program-plan` (17 November 2026)

Hierarki: **Risbang -> Direktorat (DPPM, DHK, DBTPP) -> Program -> Milestone -> Sub-milestone -> Tugas**. Sub-direktorat = unit aktif turunan dari unit `DIREKTORAT` pemilik program (`OrgUnit.direktoratCode`): Subdirektorat, Tim, Bagian, Subbagian. Terpisah dari Kerja Tim (5.3), yang tetap berbasis unit dan tidak berubah.

Schema (`program-plan.prisma`): `ProgramMilestone(programId)`, `ProgramSubMilestone(milestoneId)`, `ProgramTask(subMilestoneId, status WorkTaskStatus, priority RENDAH|SEDANG|TINGGI, startDate, dueDate, assignedUnitId?, picUserId?, completedAt)`, `ProgramTaskDocument(taskId, fileUrl unik)`. Tugas **wajib** berada di tepat satu sub-milestone (FK non-null). Direktorat tidak diduplikasi; selalu diturunkan dari `Program.direktorat`. **Progres tidak disimpan**: dihitung dari tugas tidak terarsip di setiap respons. Soft delete `archivedAt` di semua level; baca selalu menyaring rantai induk yang terarsip.

Akses (dibaca dari `req.access`; satu-satunya tambahan di `buildAccessContext` adalah `programContributeScope`):
- **Lihat**: direktorat program ∈ `programViewScope`, atau pengguna kontributor direktorat itu. Di luar cakupan -> 404.
- **Kontributor** (`programContributeScope`): KOORDINATOR/ANGGOTA di unit direktorat pemilik atau turunannya (bukan PIMPINAN; admin = ALL). Melihat rencana kerja program direktoratnya (bukan data program lain: anggaran, proposal tetap butuh `programViewScope`), **menambah sub-milestone**, dan **menambah tugas untuk dirinya sendiri** (PIC dipaksa dirinya; menugaskan orang lain -> 403). Sub-milestone dan tugas buatannya boleh ia ubah/hapus (semua field tugas kecuali PIC). Milestone tetap hanya pengelola.
- **Kelola** (milestone, sub-milestone, tugas, hapus, penugasan): `PROGRAM_STAGE_UPDATE` atau `PROGRAM_MANAGE` dengan cakupan direktorat program.
- **PIC tugas**: boleh mengubah `status` dan `description` serta menambah dokumen tugasnya, walaupun tanpa cakupan lihat program (tugas tampil di Tugas saya, pohon rencana tetap tertutup). Field lain dijawab 403 dengan daftar field.
- Dokumen: unduh `/uploads/...` bila cakupan lihat program atau PIC tugas; hapus oleh pengelola atau pengunggah.

| Method & path | Request | Respons `data` | Pengecekan |
|---|---|---|---|
| GET `/program-plan/my-tasks?include_done=` | – | `{ program_tasks: [Task + program{can_open}, milestone, sub_milestone], team_tasks: [...] }` | login; tugas program dengan saya sebagai PIC; tugas Kerja Tim lewat `listTasksForUser` (unit terlihat) |
| GET `/program-plan/contributable-programs` | – | `[{ id, name, direktorat, tahun_anggaran, can_manage }]` | login; program tempat pengguna pengelola atau kontributor |
| GET `/program-plan/programs/:programId` | – | `{ program, progress, capabilities: { can_manage, can_contribute }, milestones: [Milestone{ progress, sub_milestones: [Sub{ permissions: { can_edit, can_delete }, progress, tasks: [Task] }] }] }` | lihat |
| GET `/program-plan/programs/:programId/assignees` | – | `{ direktorat_unit, units: [{ id, name, type, members }] }` | lihat |
| POST `/program-plan/programs/:programId/milestones` · PATCH / DELETE `/program-plan/milestones/:id` | `{ title, description?, targetDate?, sortOrder? }` | `Milestone` | kelola; DELETE **409** bila ada tugas belum SELESAI |
| POST `/program-plan/milestones/:id/sub-milestones` · PATCH / DELETE `/program-plan/sub-milestones/:id` | sama | `SubMilestone` | POST: kelola atau kontributor; PATCH/DELETE: kelola atau pembuatnya; DELETE **409** bila ada tugas belum SELESAI |
| POST `/program-plan/sub-milestones/:id/tasks` | `{ title, description?, status?, priority?, startDate?, dueDate?, assignedUnitId?, picUserId? }` | `Task` | kelola; kontributor untuk dirinya sendiri |
| PATCH `/program-plan/tasks/:id` | sebagian dari body di atas + `subMilestoneId` (pindah, hanya dalam program yang sama) | `Task` | kelola, atau PIC (status/deskripsi) |
| DELETE `/program-plan/tasks/:id` | – | `{ id, archived_at }` | kelola, atau pembuat tugas (kontributor) |
| POST `/program-plan/tasks/:id/documents` (multipart `file`, maks. 10 MB) · DELETE `/program-plan/task-documents/:id` | – | `Document` | kelola atau PIC; hak diperiksa **sebelum** berkas ditulis |

Validasi: unit penugasan harus turunan aktif direktorat pemilik program; bila unit diisi, PIC harus anggota aktif unit itu, bila tidak, anggota direktorat atau sub-unitnya; `startDate <= dueDate`; `completedAt` hanya berubah saat status benar-benar berubah. `is_late` = belum SELESAI dan `due_date` < hari ini (Jakarta). Setiap mutasi mencatat `logActivity` dengan `direktorat` + `programId` (tampil di Riwayat program). ASRI tidak membaca tabel ini (di luar allowlist).

Data lama: 2 milestone dan 7 tugas Kerja Tim **tidak dipindahkan** (milik unit, tanpa tautan program yang bisa diturunkan). Keduanya tetap di Kerja Tim dan muncul di Tugas saya.

## 6. Peta route frontend

| Route | Halaman | Jalur | Guard (dari `/api/me/access`) |
|---|---|---|---|
| `/login` | Login (sudah ada) | – | publik |
| `/` | Beranda | E (Tahap 0: placeholder) | login |
| `/ruang-kerja` | Pilih ruang kerja (2a) | A (+ kartu dari B) | login |
| `/ruang-kerja/tim/:unitId?tab=todo\|milestone\|kalender\|tautan&task=:id` | Kerja Tim (2b) | A | unit terlihat (404 dari API berarti halaman "tidak ditemukan") |
| `/ruang-kerja/program/:direktorat?period=&program=` | Update Program (2c) | B | direktorat ∈ `program_queue_direktorats` |
| `/program?tab=program\|proposal` | Program & Proposal (3) | D | `menu.program` |
| `/program/:id?tab=timeline\|rencana\|proposal\|dokumen\|riwayat` | Detail program (tab `rencana` = rencana kerja, 5.9) | D | `menu.program` |
| `/ruang-kerja/tugas-saya` | Tugas saya (tugas program sebagai PIC + tugas Kerja Tim) | Rencana kerja | login |
| `/monitoring?unit=&month=` | Monitoring (4) | F (Tahap 0: placeholder) | `menu.monitoring` |
| `/knowledge` | Research Knowledge (tidak diubah) | – | `menu.knowledge` |
| `/pengaturan?tab=pengguna\|struktur\|izin\|audit\|aplikasi` | Pengaturan (5) | C | `menu.pengaturan` |
| `/profil` | Profil | C | login |

Redirect (client-side, di router):

| Lama | Baru |
|---|---|
| `/programs` | `/program?tab=program` |
| `/programs/:id` | `/program/:id` |
| `/proposals` | `/program?tab=proposal` |
| `/admin` | Dihapus di Tahap 3 (jatuh ke `*` -> `/`). Aksi tersedia di `/program?aksi=...` |
| `*` | `/` |

- Rute tanpa akses diarahkan ke `/`, tidak lagi ke `/programs`.
- **Masa transisi:**
  - Selama E belum selesai, `/` mengarah ke `/program` (flag `HOME_ENABLED` di `app/routes.tsx`).
    Akun tanpa `menu.program` diarahkan ke `/pengaturan` jika admin sistem, atau `/ruang-kerja` untuk akun lainnya, agar guard tidak membentuk redirect berulang.
  - Sesuai instruksi implementasi Tahap 0, `/admin` dialihkan ke `/program?tab=program&aksi=1`. Panel aksi lama tersedia melalui form bersama pada halaman tersebut, sehingga seluruh aksi tetap dapat dipakai selama D belum selesai.
  - **Tahap 3:** masa transisi berakhir. `HOME_ENABLED = true` (Beranda aktif di `/`), dan route `/admin` beserta kode Panel Admin lama dihapus.

Layout:
- `AppShell` menggantikan `DashboardLayout`. Sidebar sesuai wireframe: 5 menu utama, lalu Pengaturan dan Profil di bawah. ASRI tetap floating.
- **17 November 2026 (desain ulang, referensi KSTI):** sidebar kiri diganti **rail ikon bulat di kanan** (`AppRail` di `components/layout/AppTopNav.tsx`; label pil biru saat hover, avatar akun di bawah berisi Profil/Keluar) dan bilah atas "Buka menu" di mobile. Logo institusi di atas konten, latar terang dengan bentuk biru lembut, kartu memakai kelas `.panel` (`index.css`). Token Tailwind: font Poppins, `text-xs` 13px dan `text-sm` 15px, sudut lebih bulat, bobot `extrabold`/`black` = 700. Tombol ASRI digeser selebar rail lewat variabel CSS `--app-rail`.
- `DashboardLayout` dipertahankan sebagai pembungkus tipis yang merender `AppShell`, supaya halaman lama tidak perlu diubah di Tahap 0.
- Gaya visual mengikuti token Tailwind yang sudah ada (`brand-*`, font). Wireframe bukan acuan gaya.

---

## 7. Peta kepemilikan file

### 7.1 Tahap 0 (fondasi, dikerjakan satu jalur sebelum A sampai F mulai)

Backend:
- `backend/src/prisma/schema.prisma`, `backend/src/prisma/migrations/2026111x000000_workspace_foundation/migration.sql`
- `seed.js` (akun demo dan permission), `backend/src/prisma/seed-org.js` (struktur organisasi)
- `backend/src/modules/access/` (`access.route.js`, `access.controller.js`, `access.services.js`): `/api/me/access`
- `backend/src/middlewares/access.middleware.js`: `loadAccess`, `requirePerm`, `requireProgramInScope`, `requireProposalInScope`, `toServiceActor`
- `backend/src/middlewares/auth.middleware.js`: role boleh null; helper lama menjadi pembungkus yang memanggil versi akses baru
- `backend/src/lib/activityLog.js` (`logActivity`), `backend/src/utils/period.js` (rentang Jakarta)
- Pengganti middleware di `admin.route.js`, `program.route.js`, `proposal.route.js`, `knowledge.route.js`
- `admin.controller.js`: adapter actor dan panggilan `logActivity` setelah sukses. **`admin.services.js` tidak diubah.**
- `program.controller.js`, `proposal.controller.js`, `program.services.js`, `proposal.services.js`: parameter cakupan menjadi array (perubahan mekanis)
- `ai.controller.js`: pemetaan akses ke `user_role`
- `server.js`: mount `/api/me`, `/api/workspace`, `/api/program-queue`, `/api/org`, `/api/home`, `/api/monitoring`; pengecekan cakupan di `/uploads`
- Stub modul berisi route lengkap sesuai kontrak dengan controller yang menjawab `501 { message: "Belum diimplementasikan" }`: `modules/{workspace,program-queue,org,profile,home,monitoring}/`
- `tests/access.equivalence.test.js`, `tests/access.services.test.js`

ASRI:
- `ai_orchestrator/services/context_gatherer.py` (allowlist dan pola tabel baru)
- `ai_orchestrator/test_sql_guard.py`

Frontend:
- `src/App.tsx` (hanya provider) dan `src/app/routes.tsx` (seluruh rute dan redirect)
- `src/app/navigation.ts` (konfigurasi menu)
- `src/components/layout/AppShell.tsx`, `AppSidebar.tsx`; `DashboardLayout.tsx` menjadi pembungkus
- `src/components/auth/RequireAccess.tsx` (menggantikan `allowedRoles`)
- `src/hooks/useAccess.ts`, `src/services/access.ts`, `src/types/access.ts`, `src/types/auth.ts` (role boleh null)
- Kerangka kosong sesuai kontrak, yang kemudian diisi oleh jalurnya masing-masing:
  - `src/services/{workspace,programQueue,org,profile,home,monitoring}.ts`
  - `src/types/{workspace,programQueue,org,home,monitoring}.ts`
  - `src/hooks/queries/{workspace,programQueue,org,profile,home,monitoring}.ts`
- Placeholder halaman `src/features/{home,workspace,program-queue,monitoring,settings,profile}/<Nama>Page.tsx`
- **Ekstraksi form admin** ke `src/features/program-forms/`:
  - `ProgramCreateForm`
  - `ProgramEditForm` (dipindah dari `programs/components/edit`)
  - `StageUpdatePanel` (dari `StageEditorCard`, `StageDateFields`, `StageDocumentBar`, `useProgramStageActions`)
  - `CustomStageModal`
  - `ProposalUploadForm`
  - `ProposalStageForm` dan `ProposalBulkStageBar`
  - `PencairanForm`
  - `index.ts`

  Komponen ini menerima `programId` atau `scheduleId` sebagai props dan tidak bergantung pada tab admin. `AdminUpdaterPage` diubah agar memakai komponen hasil ekstraksi, dengan tampilan yang tetap sama.

Lain-lain:
- `CLAUDE.md` di root: konvensi, aturan jalur, file beku, perintah tes.

### 7.2 Jalur A sampai F

| Jalur | Backend (milik penuh) | Frontend (milik penuh) | Bergantung pada |
|---|---|---|---|
| **A: Kerja Tim** | `backend/src/modules/workspace/**` (termasuk `workspace.queries.js`), `tests/workspace.*.test.js` | `src/features/workspace/**` (`WorkspaceHomePage` 2a, `TeamWorkspacePage` 2b, tab To-do, Milestone, Kalender, Tautan, panel detail tugas), `src/services/workspace.ts`, `src/types/workspace.ts`, `src/hooks/queries/workspace.ts` | `ProgramQueueCards` dari B (impor di 2a) |
| **B: Update Program** | `backend/src/modules/program-queue/**`, `tests/program-queue.*.test.js` | `src/features/program-queue/**` (`ProgramQueuePage` 2c, `ProgramQueueCards` untuk 2a), `src/services/programQueue.ts`, `src/types/programQueue.ts`, `src/hooks/queries/programQueue.ts` | `features/program-forms` (beku) |
| **C: Pengaturan + Profil** | `backend/src/modules/org/**`, `backend/src/modules/profile/**`, `tests/org.*.test.js` | `src/features/settings/**`, `src/features/profile/**`, `src/services/{org,profile}.ts`, `src/types/org.ts`, `src/hooks/queries/{org,profile}.ts` | – |
| **D: Program & Proposal** | Hanya **tambahan** di `backend/src/modules/program/**` dan `proposal/**` (endpoint `documents`, `history`, field realisasi). Fungsi aturan bisnis dan `admin/**` tidak boleh diubah. | `src/features/programs/**`, `src/features/proposals/**`, `src/services/{programs,proposals}.ts`, `src/types/api.ts` (aditif). Menghapus `src/features/admin/**` dan redirect `/admin` di akhir jalur. | `program-forms`, B (`by-program`) |
| **E: Beranda** (Tahap 2) | `backend/src/modules/home/**` | `src/features/home/**`, `src/services/home.ts`, `src/types/home.ts`, `src/hooks/queries/home.ts` | `workspace.queries.js` (A), logika antrean (B, lewat `program-queue.queries.js`) |
| **F: Monitoring** (Tahap 2) | `backend/src/modules/monitoring/**` | `src/features/monitoring/**`, `src/services/monitoring.ts`, `src/types/monitoring.ts`, `src/hooks/queries/monitoring.ts` | `workspace.queries.js` (A), `program-queue.queries.js` (B), `program.services.getSummary` |

Agar E dan F tidak menulis ulang logika, B juga menyediakan `program-queue.queries.js` (fungsi baca yang dipakai bersama).

### 7.3 File bersama yang dibekukan setelah Tahap 0

File berikut **tidak boleh diubah oleh jalur A sampai F**. Perubahan harus lewat permintaan ke pemilik Tahap 0 dan dicatat di `CLAUDE.md`.

- `backend/src/prisma/schema.prisma` dan seluruh `migrations/`. Jika ada jalur yang butuh kolom baru, usulkan sebagai migrasi koordinasi tunggal.
- `seed.js`, `backend/src/prisma/seed-org.js`
- `server.js`, `backend/src/config/**`
- `backend/src/middlewares/**` (auth, access, upload, rate limit, error)
- `backend/src/modules/access/**`, `backend/src/lib/activityLog.js`, `backend/src/utils/period.js`
- `backend/src/modules/admin/**`, `backend/src/modules/auth/**`, `backend/src/modules/ai/**`, `backend/src/modules/knowledge/**`
- `ai_orchestrator/**`
- `frontend/src/App.tsx`, `src/app/**` (routes, navigation), `src/components/layout/**`, `src/components/auth/**`, `src/components/ui/**`, `src/components/copilot/**`
- `src/hooks/useAccess.ts`, `src/hooks/queries.ts` (lama), `src/hooks/useInvalidateDashboard.ts`, `src/lib/**`, `src/context/**`, `src/services/access.ts`, `src/types/{access,auth}.ts`
- `src/features/program-forms/**` (perbaikan bug boleh oleh D dengan pemberitahuan; perubahan API komponen tidak boleh)
- `src/features/knowledge/**`, `src/features/auth/**`
- `package.json`, `frontend/package.json`, `package-lock.json` (tidak menambah dependensi)
- `docs/risbang-workspace/ARSITEKTUR.md`, `CLAUDE.md`

Penambahan `queryKeys` dilakukan di file `hooks/queries/<domain>.ts` milik masing-masing jalur, tidak di `hooks/queries.ts`.

---

## 8. Risiko

| # | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| R1 | **Kompatibilitas endpoint lama.** Pengecekan role tersebar di service (`actor.role === 'OPERATOR'`) dan controller. Pengguna baru tanpa role bisa diperlakukan seperti UPDATER. | Kebocoran hak (pengguna bercakupan DPPM bisa membuat program DHK) | Adapter `toServiceActor` dan validasi direktorat di controller (4.4). Tes kesetaraan per akun dan per endpoint. Tes negatif untuk pengguna tanpa role. |
| R2 | **Migrasi data role.** Role lama bisa dibaca dari dua sumber (kolom `role` dan `UserPermission`). | Izin admin di Pengaturan tidak berlaku jika ada kode yang masih membaca `role` | Setelah Tahap 0, `role` hanya dibaca oleh `verifyToken` dan adapter ASRI (diperiksa dengan grep di review). Migrasi idempoten. Rollback: kolom `role` tidak dihapus. |
| R3 | **JWT lama.** Token lama tetap berisi role. | Tidak ada masalah selama role DB tidak berubah | Mengubah role lama lewat Pengaturan tidak didukung. Admin hanya mengubah permission, jadi token tidak perlu dibatalkan. |
| R4 | **ASRI.** Allowlist bisa memblokir query sah ke tabel lama yang tidak ada di `db_schema.json` (mis. `program_stage_histories`). Pengguna dengan cakupan beberapa direktorat kehilangan data di ASRI. | Jawaban ASRI berkurang untuk kasus tepi | Daftar allowlist awal = 6 tabel di `db_schema.json` + `program_stage_histories` + `proposal_stage_histories` (tanpa join ke `users` dari SQL bebas). Pengguna multi-direktorat dicatat sebagai keterbatasan sampai Fase 5. Pesan ASRI menyebut alasannya. |
| R5 | **`Program.direktorat` berupa String bebas.** Data produksi mungkin berisi nilai di luar DPPM, DHK, DBTPP (atau huruf kecil). | Program "yatim": tidak masuk cakupan siapa pun dan tidak masuk antrean | Tahap 0 menjalankan skrip audit (`SELECT direktorat, COUNT(*) ...`) sebelum migrasi. Nilai di luar tiga kode dilaporkan untuk dipetakan manual (Q15). D menghapus opsi "Ketik direktorat lain". Validasi backend untuk program baru diusulkan (Q15). |
| R6 | **Data organisasi awal** belum final. Jabatan gabungan dan Sespim belum jelas. | Struktur salah, ruang kerja yatim | `code` unik dan stabil, seed idempoten, semua bisa diubah lewat Pengaturan. Tidak ada keanggotaan yang di-seed selain akun demo. |
| R7 | **Perubahan lokal belum di-commit** (perbaikan keamanan). | Tahap 0 dibangun di atas kode yang tidak ada di remote; mudah hilang | Commit dulu (Q1) |
| R8 | **Aturan overdue ganda** (lima varian). | Angka antrean, Beranda, Monitoring, dan kartu dashboard bisa berbeda | Satu definisi untuk fitur baru (5.4), ditulis sebagai fungsi tunggal di `program-queue.queries.js`. Kartu dashboard lama tidak diubah. Perbedaannya didokumentasikan. |
| R9 | **Ekstraksi form admin** menyentuh sekitar 3.000 baris UI. | Regresi pada Panel Admin | Ekstraksi tanpa mengubah perilaku, dengan pemeriksaan manual per tab + `tsc` + build. `/admin` dipertahankan sampai D selesai. |
| R10 | **Performa** perhitungan antrean dan monitoring saat request. | Lambat jika program dan proposal banyak | Index yang sudah ada di schedules dan proposals. `staleTime` 60 detik dan `refetchOnWindowFocus`. Evaluasi view atau materialisasi di Fase 5. |
| R11 | **Activity log** program hanya dicatat dari controller, sehingga aksi lewat skrip atau seed tidak tercatat. | Riwayat tidak lengkap | Tab Riwayat menggabungkan tabel history yang sudah ada dengan `ActivityLog` (5.8) |
| R12 | **`NULLS NOT DISTINCT`** butuh PostgreSQL 15+. | Migrasi gagal di PostgreSQL lama | docker-compose memakai v15. Versi produksi (Railway) perlu dicek. Alternatifnya partial unique index (`WHERE "scopeDirektorat" IS NULL`). |

---

## 9. Pertanyaan yang perlu dikonfirmasi

1. **Commit perubahan lokal.** Boleh 18 file perbaikan keamanan yang belum di-commit (lihat 1.1) di-commit dulu sebagai dasar Tahap 0? Siapa penulisnya, dan apakah masuk ke `workspace-dev`?
2. **Permission `PROGRAM_VIEW`.** Daftar permission yang dikunci tidak punya hak lihat program saja, padahal SUPERVISOR harus bisa "melihat semua program dan proposal" lewat permission. Usulan: tambah `PROGRAM_VIEW` (dengan cakupan). Alternatifnya, hak lihat hanya berasal dari keanggotaan PIMPINAN, sehingga akun SUPERVISOR lama harus dijadikan PIMPINAN di unit DITJEN. Pilih yang mana?
3. **Jabatan.** Direktur dan Sekretaris Ditjen dijadikan keanggotaan PIMPINAN di unit direktorat atau sekretariat. Bagaimana dengan **Sespim** dan "penugasan gabungan": cukup PIMPINAN, ANGGOTA unit direktorat, atau tidak dimodelkan?
4. **Arsip proposal** saat ini hanya untuk UPDATER. Permission mana yang berhak? Usulan: `PROPOSAL_UPLOAD`.
5. **Siapa yang boleh membuat tugas.** Usulan: diatur per unit (`taskCreatePolicy`), dengan default semua anggota. Setuju, atau dikunci hanya koordinator?
6. **Admin sistem** otomatis melihat isi semua ruang kerja tim (baca saja), atau tidak (usulan: tidak)?
7. **Pimpinan direktorat** hanya melihat, atau boleh membuat dan menugaskan tugas di tim bawahannya?
8. **Definisi overdue** untuk antrean, Beranda, dan Monitoring: "semua tahap yang belum selesai dan target selesainya sudah lewat", termasuk tahap yang belum dimulai dan tahap custom. Setuju?
9. **"Mulai aktual"** di form 2c tidak didukung `PUT schedules`. Usulan: tambah field opsional `actualStart` di endpoint itu (aditif, dikerjakan di Tahap 0). Selain itu, unggah dokumen hanya bisa setelah tahap selesai (aturan yang sudah ada), jadi tombol unggah di form baru aktif setelah selesai aktual disimpan. Setuju?
10. **Minggu** dihitung Senin sampai Minggu dalam zona Asia/Jakarta?
11. **Admin sistem awal.** Siapa? Apakah akun UPDATER lama otomatis dijadikan admin?
12. **Ambang antrean.** Proposal dianggap "perlu pindah tahap" setelah berapa hari di satu tahap (usulan 30)? Pencairan dianggap "tertahan" setelah berapa hari tanpa perubahan status (usulan 14)? Nilai ini disimpan di Pengaturan > Aplikasi.
13. **Mengeluarkan anggota** yang masih menjadi PIC tugas aktif: ditolak sampai tugas dialihkan, atau diizinkan dengan tanda?
14. **Progres tugas di Monitoring** dihitung dari tugas yang tenggatnya jatuh di bulan terpilih (usulan), atau dari semua tugas aktif?
15. **Direktorat program.** Boleh backend menolak direktorat selain DPPM, DHK, DBTPP saat membuat atau mengedit program? Ini mengubah perilaku lama untuk UPDATER, yang sekarang bisa mengetik nama bebas. Bagaimana memetakan data lama di luar tiga kode?
16. **Nama resmi direktorat** untuk DHK dan DBTPP. Mana yang benar (lihat 1.6)? Knowledge ASRI ikut diperbarui atau tidak?
17. **Tim Keuangan dan Tim Perbendaharaan** (Sekretariat) perlu `PENCAIRAN_UPDATE`? Permission ini bisa diberikan ke pengguna mana pun tanpa mengaitkannya ke unit, jadi tidak memengaruhi rancangan. Pertanyaannya hanya soal data awal.
18. **Login.** Tetap email dan kata sandi (rancangan ini mengasumsikan ya, SSO tidak dirancang)?
19. **Wireframe.** Rancangan bagian 16 menyebut `wf-2b-todo/milestone/kalender/tautan.png`, tetapi yang ada hanya `wf-2b-ruang-kerja-tim.png.png`. Tab Milestone, Kalender, dan Tautan dirancang dari teks saja. Apakah ada wireframe tambahan? File `prompt-claude-code-risbang-workspace.md` yang dirujuk juga tidak ada di repo.
20. **Tugas tanpa tenggat** boleh (hanya tampil di filter "Semua"), atau tenggat wajib diisi?


---

## 10. Redesign milestone (berlaku sejak 20 November 2026) [KONTRAK]

Rincian, alasan, dan keputusan pemilik: `redesign-milestone.md`. Bahasa sederhana: `hak-akses.md`.

### 10.1 Model akses (`buildAccessContext`, satu tempat)

| Field `req.access` | Isi |
|---|---|
| `isSystemAdmin` | Admin (pimpinan Ditjen): akses penuh |
| `mainUnit` | Unit utama pengguna non-admin (DIREKTORAT DPPM/DHK/DBTPP atau SEKRETARIAT), diturunkan dari tim-timnya. Lebih dari satu = null (fail-closed) |
| `programViewScope` | `ALL` untuk semua pengguna aktif |
| `programWriteScope` | Admin dan Setditjen `ALL`; direktorat = `[kode]`; tanpa unit = `[]` |
| `perm.*` | Nama permission lama sebagai nama aksi; nilai = `programWriteScope`; `KNOWLEDGE_VIEW` = true |
| `visibleUnitIds` | Unit utama sendiri + turunannya; Setditjen juga ketiga direktorat; admin semua |
| `memberUnitIds` / `editableUnitIds` | Tim tempat ia anggota / koordinator (admin: semua) |
| `menu` | Monitoring dan Pengaturan hanya admin; menu lain semua pengguna |

Tidak terlihat = 404; terlihat tetapi tidak boleh diubah = 403. `UserPermission` tidak dibaca (tabel dibiarkan). Peran PIMPINAN diabaikan.

### 10.2 Schema

- `Milestone`: `kind` (`TAHAP_PROGRAM` | `TAHAP_PROPOSAL` | `CUSTOM`), `unitId?`, `programId?`, `stageScheduleId?` (unik), `proposalStageMasterId?`, `targetDate?`, `createdById?`. CHECK per jenis di migration.
- `WorkTask`: `milestoneId` wajib (cascade), `unitId?` (null = belum ada tim), `picUserId?` (wajib bila ada tim), `dueDate?` wajib kecuali `followsStage`, `createdById?` (null = sistem).
- Migration: `20261120090000_milestone_redesign` (dengan backfill), `20261120100000_work_task_milestone_cascade`, `20261120110000_drop_program_plan`.

### 10.3 Aturan engine (`modules/milestone`)

- Program dibuat: milestone untuk setiap tahap (termasuk custom) + enam tahap proposal + satu to-do otomatis per tahap (kecuali tahap "Selesai"), di transaksi `createProgram`. Tahap custom ditambah/dihapus dan program diarsipkan ikut menyesuaikan.
- Progres: rata-rata to-do aktif (0/50/100); `TAHAP_PROPOSAL` dari persentase proposal aktif yang mencapai tahap itu. Terlambat = lewat deadline, progres < 100, tahap belum selesai.
- To-do pertama BERJALAN/SELESAI mengisi `actualStart` tahap; progres 100 memberi tawaran konfirmasi; konfirmasi memanggil `updateProgramSchedule({ actualEnd })`. Revisi deadline tahap lewat `updateProgramSchedule({ plannedEnd, reason })` (NCE wajib). Upload proposal pertama memulai tahap Pelaksanaan Program bila kosong.
- Tim yang sah untuk to-do milestone program direktorat D: tim di D atau tim Setditjen. CUSTOM: hanya tim pemilik.

### 10.4 Endpoint

| Endpoint | Akses |
|---|---|
| `GET /api/workspace/main-units`, `/main-units/:id/teams`, `/units/:id/board` | Unit/tim terlihat |
| `GET /api/workspace/units/:id/pic-options` (id + nama) | Tim terlihat |
| `GET /api/workspace/units/:id/members` | Admin |
| `GET`, `PATCH`, `DELETE /api/workspace/milestones/:id` | Terlihat; ubah CUSTOM = koordinator; deadline TAHAP_PROGRAM = cakupan ubah program |
| `POST /api/workspace/milestones/:id/tasks`, `POST /api/workspace/tasks/:id/assign`, `POST /api/workspace/milestones/:id/complete-stage` | Sesuai 10.3 |
| `GET /api/programs/:id/milestones` | Semua pembaca program |
| `GET /api/home?unit_id=` | Login; `unit_id` khusus admin |
| `GET /api/monitoring/overdue-milestones`, `/activity` | Admin |

Dihapus: `/api/program-queue/*`, `/api/program-plan/*`, endpoint Monitoring dan Beranda lama, `/api/org/permissions`, `PUT /api/org/users/:id/permissions`.

### 10.5 Route frontend

`/` Beranda · `/ruang-kerja` unit utama · `/ruang-kerja/unit/:id` daftar tim · `/ruang-kerja/tim/:id` halaman tim (satu halaman tanpa tab) · `/program`, `/program/:id` (tab Milestone) · `/knowledge` · `/monitoring` dan `/pengaturan` (admin). Route lama `/ruang-kerja/tugas-saya` dan `/ruang-kerja/program/:direktorat` dialihkan.
