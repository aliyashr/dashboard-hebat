# CLAUDE.md — Risbang Workspace

Aturan kerja untuk semua sesi (manusia atau AI) yang mengerjakan repo ini, terutama jalur paralel A sampai F.
Kontrak lengkap: `docs/risbang-workspace/ARSITEKTUR.md`. Status Tahap 0: `docs/risbang-workspace/selesai/tahap-0.md`.

## 1. Stack (wajib, jangan diganti)

| Lapisan | Teknologi |
|---|---|
| Frontend | React 19 + Vite + TypeScript + TanStack Query 5 + Tailwind 3 (`frontend/`). Ikon `lucide-react`, grafik Chart.js, peta Leaflet. |
| Backend | Node.js Express 5, **CommonJS**, pola `route -> controller -> services` per modul (`backend/src/modules/<modul>/`). |
| ORM / DB | Prisma 7 (driver adapter `pg`) ke PostgreSQL. Schema multi-file di `backend/src/prisma/schema/`. |
| AI | Python FastAPI `ai_orchestrator/` (tetap). |

Dilarang: Next.js, Supabase (Auth, RLS, realtime), library state management atau UI kit baru, dan **dependensi npm/pip baru** tanpa persetujuan.
Realtime tidak dipakai. Gunakan invalidasi TanStack Query, `refetchOnWindowFocus`, dan bila perlu polling ringan.

## 2. Perintah

```bash
npm install                 # backend + prisma generate (schema folder)
npm run db:migrate          # prisma migrate deploy (JANGAN pakai `prisma migrate dev`, lihat 5)
npm run db:seed             # seed lengkap (program contoh + organisasi); menimpa data contoh
npm run db:seed:org         # hanya struktur organisasi, permission role lama, akun Administrator, keanggotaan demo (idempoten)
npm start                   # build frontend bila perlu + server :5000
npm run dev:frontend        # Vite :5173 (proxy API ke :5000)

npm test                    # Jest (unit + kesetaraan akses); semuanya wajib lolos
npm run test:api            # smoke test semua route (DB nyata)
npm run test:flow           # alur admin & dashboard (DB nyata)
npm run test:access:record  # rekam perilaku otorisasi endpoint lama -> tmp/access-baseline.json
npm run test:access         # bandingkan dengan server acuan Git 7cd9ba7 + prasyarat keamanan (wajib SAMA)
npm run test:regression     # skenario MUTASI aturan bisnis lama vs acuan Git 7cd9ba7 (wajib SAMA)
npm run test:leak           # audit kebocoran akses semua endpoint baru dengan akun tidak berhak
npm run test:plan           # rencana kerja program: relasi, progres, validasi, akses, dokumen (DB nyata)
node tests/program-plan.browser.js  # UI Rencana Kerja + Tugas saya (setelah build)
npm run test:ai             # pengaman Text-to-SQL ASRI (python)
npm run test:browser        # Chrome/Edge headless lokal; sesudah build, BROWSER_PATH opsional

cd frontend && npx tsc --noEmit -p . && npm run build   # wajib lolos sebelum commit
```

Akun demo (seed): `updater@gmail.com/updater123`, `supervisor@gmail.com/supervisor123`, `dppm@gmail.com/dppm12345678`, `dhk@gmail.com/dhk123456789`, `dbtpp@gmail.com/dbtpp1234567`, admin sistem **Administrator** (akses penuh) `admin@gmail.com/admin12345678`, Pimpinan DPPM `pimpinan-dppm@gmail.com/pimpinandppm123`, Pimpinan Sekretariat `pimpinan-setditjen@gmail.com/pimpinansetditjen123`.

## 3. Model akses (ringkas, detail di ARSITEKTUR.md bagian 4)

- Tidak ada PIN. Akses berasal dari **admin sistem** (`isSystemAdmin` = akses penuh), **keanggotaan unit** (`UnitMembership`: PIMPINAN / KOORDINATOR / ANGGOTA) dan **permission** (`UserPermission` + cakupan direktorat DPPM/DHK/DBTPP atau null = semua). Penjelasan sederhana: `docs/risbang-workspace/hak-akses.md`.
- **Semua aturan akses dihitung di satu tempat: `buildAccessContext()`** (`modules/access/access.services.js`). Jangan menulis pengecekan "if admin" atau "if pimpinan" di controller/service; baca cakupan dari `req.access`.
- PIMPINAN hanya sah di unit DITJEN, DIREKTORAT, SEKRETARIAT, BAGIAN (`PIMPINAN_UNIT_TYPES`). Pimpinan hanya melihat; mengubah butuh izin program atau peran Koordinator.
- KOORDINATOR/ANGGOTA sebuah unit **melihat** (baca saja) semua unit di bawah direktorat/sekretariat yang sama; mengubah tetap hanya di unitnya sendiri. Struktur unit resmi ada di `seed-org.js` (`ORG_TREE`).
- To-do, Milestone, dan Update Program adalah modul terpisah dengan guard sendiri (milestone: hanya Koordinator dan admin).
- Rencana kerja program (`/api/program-plan`, ARSITEKTUR.md 5.9): lihat = `programViewScope` atau `programContributeScope`; kelola = `PROGRAM_STAGE_UPDATE`/`PROGRAM_MANAGE` direktorat program; kontributor (KOORDINATOR/ANGGOTA di bawah direktorat) menambah sub-milestone dan tugas untuk dirinya sendiri; PIC tugas boleh ubah status/deskripsi dan menambah dokumen.
- Backend: pakai `backend/src/middlewares/access.middleware.js`:
  - `loadAccess` setelah `verifyToken`; hasil di `req.access` (lihat `buildAccessContext`).
  - `requirePermission(permission | permission[], { direktoratFrom: 'program' | 'proposal' | 'proposals' | fn, deniedMessage, notFoundMessage })`.
  - `requireUnitAccess('view' | 'member' | 'edit', { unitFrom })`, `requireSystemAdmin`.
  - `programViewFilter(req)` untuk filter direktorat service baca, `toServiceActor(req, permission)` untuk service lama yang memeriksa `actor.role`.
- **Jangan** memeriksa `req.user.role` di kode baru. Role lama (`User.role`) hanya untuk kompatibilitas JWT dan ASRI.
- Frontend: `useAccess()` (`hooks/useAccess.ts`) untuk menyembunyikan menu dan tombol; guard route dengan `RequireAccess`. Pengecekan sebenarnya selalu di backend.
- Objek di luar cakupan dijawab **404** (bukan 403) agar tidak membocorkan keberadaan data.

## 4. Peta kepemilikan (siapa boleh mengubah apa)

| Jalur | Backend | Frontend |
|---|---|---|
| **A Kerja Tim** | `backend/src/modules/workspace/**`, `tests/workspace.*` | `src/features/workspace/**`, `src/services/workspace.ts`, `src/types/workspace.ts`, `src/hooks/queries/workspace.ts` |
| **B Update Program** | `backend/src/modules/program-queue/**`, `tests/program-queue.*` | `src/features/program-queue/**` (termasuk `ProgramQueueCards`, props final), `src/services/programQueue.ts`, `src/types/programQueue.ts`, `src/hooks/queries/programQueue.ts` |
| **C Pengaturan + Profil** | `backend/src/modules/org/**`, `backend/src/modules/profile/**`, `tests/org.*` | `src/features/settings/**`, `src/features/profile/**`, `src/services/{org,profile}.ts`, `src/types/org.ts`, `src/hooks/queries/{org,profile}.ts` |
| **D Program & Proposal** | Hanya **tambahan** di `modules/program/**`, `modules/proposal/**` (endpoint `documents`, `history`, field realisasi). Aturan bisnis tidak diubah. | `src/features/programs/**`, `src/features/proposals/**`, `src/services/{programs,proposals}.ts`, `src/types/api.ts` (aditif) |
| **E Beranda** (Tahap 2) | `backend/src/modules/home/**` | `src/features/home/**`, `src/services/home.ts`, `src/types/home.ts`, `src/hooks/queries/home.ts` |
| **Rencana kerja program** (17 Nov 2026) | `backend/src/modules/program-plan/**`, `tests/program-plan.*` | `src/features/program-plan/**` (tab `ProgramPlanTab` dipasang di detail program milik D, halaman Tugas saya), `src/services/programPlan.ts`, `src/types/programPlan.ts`, `src/hooks/queries/programPlan.ts` |
| **F Monitoring** (Tahap 2) | `backend/src/modules/monitoring/**` | `src/features/monitoring/**`, `src/services/monitoring.ts`, `src/types/monitoring.ts`, `src/hooks/queries/monitoring.ts` |

Ketergantungan baca antar jalur, lewat fungsi bersama (bukan endpoint):
- `modules/workspace/workspace.queries.js` (A, dipakai E dan F),
- `modules/program-queue/program-queue.queries.js` (B, dipakai E dan F, **satu-satunya definisi overdue** untuk fitur baru),
- `features/program-queue/components/ProgramQueueCards.tsx` (B, dipakai A dan E).

Setiap route stub di modul baru menjawab 501. Jalur pemilik mengganti handler di controller-nya **dan menambahkan guard per endpoint** sesuai kontrak.

## 5. File bersama yang DIBEKUKAN setelah Tahap 0

Tidak boleh diubah oleh jalur A sampai F. Perubahan hanya lewat permintaan (bagian 6).

- `backend/src/prisma/schema/**`, `backend/src/prisma/migrations/**`, `backend/src/prisma/seed-org.js`, `seed.js`, `prisma.config.ts`
- `server.js`, `backend/src/config/**`, `backend/src/middlewares/**`, `backend/src/lib/**`, `backend/src/utils/period.js`, `backend/src/utils/direktoratScope.js`
- `backend/src/modules/{access,admin,auth,ai,knowledge}/**`
- `ai_orchestrator/**`
- `frontend/src/App.tsx`, `src/app/**` (routes, navigation), `src/main.tsx`
- `src/components/**` (layout, auth, ui, copilot), `src/context/**`, `src/lib/**`
- `src/hooks/useAccess.ts`, `src/hooks/queries.ts` (lama), `src/hooks/useInvalidateDashboard.ts`, `src/services/access.ts`, `src/types/{access,auth,common}.ts`
- `src/features/program-forms/**`. Jalur D boleh memperbaiki bug dengan memberi tahu jalur B; API komponen (`index.ts`) tidak boleh diubah.
- `src/features/{knowledge,auth}/**`
- `package.json`, `frontend/package.json`, lockfile
- `docs/risbang-workspace/ARSITEKTUR.md`, `CLAUDE.md`

### Larangan migration

**Jalur A sampai F DILARANG membuat migration atau mengubah schema Prisma.** Semua tabel sudah dibuat di `20261116090000_workspace_foundation`; Tahap 3 menambah satu kolom (`20261116150000_tahap3_task_subdivision`). Rencana kerja program menambah 4 tabel baru (`20261117090000_program_plan_hierarchy`, `program-plan.prisma`, murni aditif). Jika butuh kolom atau index baru, ajukan permintaan. Jangan pernah menjalankan `prisma migrate dev`, `prisma db push`, atau `migrate reset`: DB berisi tabel `regulation_embeddings` (milik Python) di luar schema Prisma, dan perintah itu akan menghapus atau me-reset data.

## 6. Permintaan lintas jalur

Butuh perubahan di file milik jalur lain atau file beku? Jangan ubah sendiri. Tambahkan entri di
`docs/risbang-workspace/permintaan/<jalur-tujuan>.md` (mis. `tahap-0.md`, `jalur-b.md`) dengan format:

```markdown
## [YYYY-MM-DD] <judul singkat>
- Dari: Jalur X
- File/endpoint: path atau METHOD /api/...
- Kebutuhan: apa yang dibutuhkan dan kenapa
- Usulan kontrak: request/response atau props (snake_case untuk response)
- Status: BARU | DITERIMA | SELESAI | DITOLAK (alasan)
```

Sementara menunggu, pakai data tiruan di sisi sendiri. Jangan menyalin logika milik jalur lain.

## 7. Konvensi kode

- Backend: CommonJS. Error dilempar dengan `statusCode` (`notFound`/`badRequest`). Pesan berbahasa Indonesia.
  - Respons baru: `{ data }`, `{ data, meta }`, mutasi `{ message, data }`, error `{ message }`.
  - Request body camelCase, query string snake_case, response snake_case.
  - Tanggal `YYYY-MM-DD`, periode lewat `utils/period.js` (Asia/Jakarta, minggu Senin sampai Minggu).
  - Setiap mutasi mencatat `logActivity()` (`backend/src/lib/activityLog.js`) dengan `unitId` (data ruang kerja) atau `direktorat` + `programId` (data program).
  - Soft delete memakai `archivedAt` + `archivedById`.
- Frontend: halaman di `features/<fitur>/<Nama>Page.tsx` (hanya state + susunan). Komponen di `features/<fitur>/components/`. API di `services/<domain>.ts`, dibungkus hook di `hooks/queries/<domain>.ts` dengan `queryKeys` per domain. **Jangan menambah hook ke `hooks/queries.ts` bersama.**
- Halaman baru memakai `AppShell` (prop `header`). Halaman lama tetap memakai `DashboardLayout` (pembungkus `AppShell`).
- Wireframe (`docs/risbang-workspace/wireframe/`) hanya acuan tata letak, bukan gaya visual. Gaya ikuti token Tailwind yang ada (`brand-*`, biru `#17389a` sampai `#2557ce`).
- Aturan bisnis program yang sudah ada **tidak boleh berubah**: 15 tahap DAPT/DAPL, 11 tahap APBN, tahap custom, `recomputeProgramState`, `maybeMarkProgramSelesai`, NCE, impor Excel per baris, `ProposalStageHistory`, pencairan 70/30, `archivedAt`, proteksi `/uploads`.
- ASRI tidak boleh membaca tabel Risbang Workspace. Tabel di luar allowlist di `context_gatherer.py` otomatis diblokir. Jangan menambah tabel baru ke `db_schema.json`.

## 8. Sebelum selesai

1. `npm test`, `npm run test:api`, `npm run test:flow`: semua wajib lolos.
2. Bila menyentuh otorisasi atau aturan bisnis program: `npm run test:access` dan `npm run test:regression` harus **SAMA** terhadap server acuan independen dari Git, dan `npm run test:leak` lolos. Field aditif yang disetujui kontrak dikecualikan secara eksplisit di kedua pembanding (saat ini `total_realisasi` dan `serapan_percent` pada objek program). Acuan ada di `tests/helpers/legacyApp.js`; jangan mengganti ref-nya dengan versi terbaru untuk meloloskan tes. `test:access:record` hanya rekaman tambahan, bukan pengganti acuan Git.
3. `cd frontend && npx tsc --noEmit -p . && npm run build`.
4. Tulis ringkasan di `docs/risbang-workspace/selesai/<jalur>.md`.
5. Bila menyentuh navigasi, permission frontend, atau form bersama: `npm run test:browser` setelah build. Screenshot dan laporan ada di `tmp/browser-foundation/`. Tes membuat akun sementara dan menghapusnya kembali; tidak menyimpan perubahan program/proposal.
