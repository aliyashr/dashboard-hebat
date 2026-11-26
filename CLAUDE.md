# CLAUDE.md — Risbang Workspace

Aturan kerja untuk semua sesi (manusia atau AI) yang mengerjakan repo ini, terutama jalur paralel A sampai F.
Kontrak lengkap: `docs/risbang-workspace/ARSITEKTUR.md` (bagian 10 = model yang berlaku sejak redesign milestone 20 November 2026). Rencana dan keputusan redesign: `docs/risbang-workspace/redesign-milestone.md`.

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
npm run db:seed:org         # struktur organisasi, akun admin, keanggotaan tim demo, milestone program (idempoten)
npm run db:seed:demo        # data dummy lengkap semua fitur (APBN, proposal per tahap, ruang kerja, log); idempoten, dipanggil juga oleh db:seed
npm start                   # build frontend bila perlu + server :5000
npm run dev:frontend        # Vite :5173 (proxy API ke :5000)

npm test                    # Jest (unit + kesetaraan akses); semuanya wajib lolos
npm run test:api            # smoke test semua route (DB nyata)
npm run test:flow           # alur admin & dashboard (DB nyata)
npm run test:access         # matriks akses model baru per jenis akun (DB nyata, tidak mengubah data)
npm run test:regression     # skenario MUTASI aturan bisnis program vs acuan Git 7cd9ba7 (wajib SAMA)
npm run test:leak           # audit kebocoran semua endpoint baru/berubah dengan akun tidak berhak
npm run test:milestone      # engine milestone: pembentukan otomatis, progres, sinkron tahap, assign, akses (DB nyata)
npm run test:onboarding     # login Google + PIN direktorat: blokir akun menunggu PIN, gabung tim, batas tebakan (DB nyata)
npm run test:ai             # pengaman Text-to-SQL ASRI (python, tanpa DB)
npm run test:asri           # batas akses ASRI ujung ke ujung per akun demo (DB nyata + python, tanpa LLM)
npm run test:browser        # Chrome/Edge headless lokal; sesudah build, BROWSER_PATH opsional

cd frontend && npx tsc --noEmit -p . && npm run build   # wajib lolos sebelum commit
```

Akun demo (seed): admin `admin@gmail.com/admin12345678`; Setditjen `setditjen@gmail.com/setditjen1234`; DPPM `dppm@gmail.com/dppm12345678`; DHK `dhk@gmail.com/dhk123456789`; DBTPP `dbtpp@gmail.com/dbtpp1234567`. Rincian: `docs/risbang-workspace/hak-akses.md`.

## 3. Model akses (ringkas, detail di ARSITEKTUR.md bagian 10 dan redesign-milestone.md bagian 4)

- **Admin** (`isSystemAdmin`, dipegang pimpinan Ditjen): akses penuh, termasuk Monitoring dan Pengaturan. Hanya admin yang melihat dan mengatur daftar anggota, unit, dan akun.
- **Pengguna lain** berada di SATU unit utama (DIREKTORAT DPPM/DHK/DBTPP atau SEKRETARIAT) lewat tim-timnya, dengan peran **KOORDINATOR** atau **ANGGOTA** per tim. Keanggotaan hanya di tim. Peran PIMPINAN dan tabel `UserPermission` tidak dipakai lagi (tabel dibiarkan, tidak dibaca).
- **Program**: semua pengguna MELIHAT semua program. Hak UBAH (program, tahapan, proposal, tahap proposal, pencairan) = direktorat unit utama sendiri; Setditjen = semua; admin = semua. Nama permission lama (`PROGRAM_MANAGE` dst.) tetap dipakai sebagai nama aksi di route, nilainya cakupan ubah dari unit.
- **Ruang kerja**: tim di unit utama sendiri; Setditjen juga melihat (baca saja) tim ketiga direktorat. Koordinator membuat dan mengarsipkan milestone custom, menghapus to-do, assign, dan mengelola tautan. Sejak 26 November 2026 **semua anggota tim** (Koordinator maupun Anggota) boleh mengubah isi dan status semua to-do timnya serta mengubah milestone custom timnya (bukan hanya PIC/pendukung). Pengguna yang hanya melihat tim (Setditjen di tim direktorat) tetap baca saja.
- **Semua aturan akses dihitung di satu tempat: `buildAccessContext()`** (`modules/access/access.services.js`). Jangan menulis "if admin" di controller/service; baca dari `req.access` (`programWriteScope`, `visibleUnitIds`, `editableUnitIds`, `memberUnitIds`, `mainUnit`).
- Backend: `backend/src/middlewares/access.middleware.js` (`loadAccess`, `requirePermission`, `requireUnitAccess`, `requireSystemAdmin`, `toServiceActor`). Akses to-do dan milestone dicek di service (to-do program bisa tanpa tim).
- Tidak terlihat = **404**; terlihat tetapi tidak boleh diubah = **403** (mis. pengguna DPPM mengubah program DHK).
- **Jangan** memeriksa `req.user.role` di kode baru. Role lama hanya untuk JWT.
- **Login Google + PIN** (`modules/onboarding/**`): di production hanya login Google (`/api/login` password 403 kecuali `PASSWORD_LOGIN_ENABLED=true`; lokal/tes tetap aktif). Email Google yang belum terdaftar dibuatkan akun `pendingJoin`. Selama belum punya tim, `verifyToken` menolak semua endpoint (403 `JOIN_REQUIRED`) kecuali `/api/me/access` dan `/api/onboarding`. Pengguna memasukkan PIN; sasaran dikenali dari PIN: DPPM/DHK/DBTPP/Setditjen -> pilih tim sebagai ANGGOTA, ADMIN -> `isSystemAdmin` (PIN diatur admin di Pengaturan > PIN Bergabung, hash bcrypt di `unit_join_pins`, sengaja di luar `org_units` agar tidak terbaca ASRI), PIN Setditjen di unit SEKRETARIAT, PIN Admin di unit DITJEN). Hanya sekali. Akun tanpa tim yang dibuat admin tetap mengikuti aturan lama (melihat program).
- Frontend: `useAccess()` untuk menyembunyikan menu/tombol; pengecekan sebenarnya selalu di backend.

### Milestone dan to-do (engine: `backend/src/modules/milestone/`)

- Jenis: `TAHAP_PROGRAM` (satu per tahap, deadline = `plannedEnd` jadwal, dibaca bukan disalin), `TAHAP_PROPOSAL` (enam per program, progres dari posisi proposal), `CUSTOM` (milik satu tim, deadline wajib).
- Setiap to-do wajib melekat ke milestone dan wajib deadline (kecuali to-do otomatis tahap yang mengikuti `plannedEnd`). To-do milestone program boleh tanpa tim; tim yang sah = tim direktorat pemilik atau tim Setditjen.
- Pembentukan/pengarsipan milestone program lewat hook di `admin.services.js` (`milestone.sync.js`, transaksi yang sama). Perubahan tahap dari milestone WAJIB lewat `updateProgramSchedule`, bukan menulis tabel langsung.

## 4. Peta modul

| Area | Backend | Frontend |
|---|---|---|
| Ruang Kerja (to-do, milestone custom, board tim, tautan) | `modules/workspace/**` (`workspace.board.js` = unit utama, tim, board) | `features/workspace/**`, `services/workspace.ts`, `types/workspace.ts`, `hooks/queries/workspace.ts` |
| Engine milestone | `modules/milestone/**` (`milestone.rules.js` murni, `milestone.services.js`, `milestone.sync.js`) | dipakai `features/workspace`, `features/home`, tab Milestone program |
| Pengaturan + Profil | `modules/org/**`, `modules/profile/**` | `features/settings/**`, `features/profile/**` |
| Program & Proposal | `modules/program/**`, `modules/proposal/**`, `modules/admin/**` | `features/programs/**`, `features/proposals/**`, `features/program-forms/**` |
| Beranda | `modules/home/**` (`GET /api/home`) | `features/home/**` |
| Monitoring (admin) | `modules/monitoring/**` | `features/monitoring/**` |

Modul Update Program (`program-queue`), Monitoring berjenjang, dan Rencana Kerja Program (`program-plan`) sudah dihapus (redesign milestone R7).

## 5. File bersama yang DIBEKUKAN setelah Tahap 0

Perubahan hanya lewat koordinasi pemilik Tahap 0 (bagian 6).

- `backend/src/prisma/schema/**`, `backend/src/prisma/migrations/**`, `backend/src/prisma/seed-org.js`, `seed.js`, `prisma.config.ts`
- `server.js`, `backend/src/config/**`, `backend/src/middlewares/**`, `backend/src/lib/**`, `backend/src/utils/period.js`, `backend/src/utils/direktoratScope.js`
- `backend/src/modules/{access,admin,auth,ai,knowledge}/**`
- `ai_orchestrator/**`
- `frontend/src/App.tsx`, `src/app/**` (routes, navigation), `src/main.tsx`
- `src/components/**` (layout, auth, ui, copilot), `src/context/**`, `src/lib/**`
- `src/hooks/useAccess.ts`, `src/hooks/queries.ts` (lama), `src/hooks/useInvalidateDashboard.ts`, `src/services/access.ts`, `src/types/{access,auth,common}.ts`
- `src/features/program-forms/**`. API komponen (`index.ts`) hanya boleh bertambah (prop opsional), tidak berubah.
- `src/features/{knowledge,auth}/**`
- `package.json`, `frontend/package.json`, lockfile
- `docs/risbang-workspace/ARSITEKTUR.md`, `CLAUDE.md`

### Larangan migration

**Migration hanya lewat koordinasi Tahap 0.** Redesign milestone menambah `20261120090000_milestone_redesign` (jenis milestone, to-do wajib milestone, backfill), `20261120100000_work_task_milestone_cascade`, dan `20261120110000_drop_program_plan`; login Google menambah `20261125090000_google_join_pin`. Migration ditulis manual (bukan `migrate diff` mentah) agar tidak menyentuh `regulation_embeddings` dan index `user_permissions`. Jangan pernah menjalankan `prisma migrate dev`, `prisma db push`, atau `migrate reset`: DB berisi tabel `regulation_embeddings` (milik Python) di luar schema Prisma, dan perintah itu akan menghapus atau me-reset data.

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
- ASRI (20 November 2026) mengikuti model akses baru. Node mengirim `access_scope` dari `buildAccessContext()` (`modules/ai/ai.scope.js`); SQL buatan LLM dijalankan lewat `ai_orchestrator/services/scoped_sql.py`, yang mendefinisikan ulang tabel ruang kerja, `users` (id, nama saja), dan `activity_logs` (khusus admin) sebagai CTE berbatas akses dengan nama yang sama. Rujukan `public.<tabel>`, tabel chat/izin/pengaturan, katalog sistem, dan tabel di luar allowlist selalu ditolak. Tabel baru yang boleh dibaca ASRI wajib ditambahkan ke `SCOPED_TABLES` (bila perlu disaring) atau `OPEN_TABLES`, ke `db_schema.json`, dan diuji di `test:asri`. Memori sesi diambil Node dari `chat_messages` sesi pengguna sendiri.

## 8. Sebelum selesai

1. `npm test`, `npm run test:api`, `npm run test:flow`: semua wajib lolos.
2. Bila menyentuh otorisasi, milestone, atau aturan bisnis program: `npm run test:access`, `npm run test:leak`, `npm run test:milestone` lolos, dan `npm run test:regression` **SAMA** terhadap server acuan Git `7cd9ba7` (`tests/helpers/legacyApp.js`; jangan mengganti ref-nya untuk meloloskan tes). Regresi memakai akun sementara ber-role lama UPDATER yang juga anggota tim Setditjen, sehingga haknya sama di kedua model; hak akses diuji di `test:access`.
3. `cd frontend && npx tsc --noEmit -p . && npm run build`.
4. Catat ringkasan di `docs/risbang-workspace/selesai/` atau di dokumen rencana terkait.
5. Bila menyentuh navigasi, halaman tim, atau hak tombol: `npm run test:browser` setelah build. Screenshot di `tmp/browser-foundation/`.
