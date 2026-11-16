# Struktur Frontend (React + Vite)

React 19 + TypeScript + TanStack Query 5 + Tailwind 3. Ikon `lucide-react`, grafik Chart.js, peta Leaflet. Tidak ada library state management atau UI kit lain.
Aturan kerja dan file yang dibekukan: `/CLAUDE.md`. Kontrak API: `docs/risbang-workspace/ARSITEKTUR.md` bagian 5. Diperbarui pada Tahap 3 (16 November 2026).

Frontend disusun per fitur. Halaman hanya berisi state, query, dan susunan komponen. Setiap card, tabel, modal, dan formulir berada di file komponennya sendiri.

## Route dan menu

Semua route ada di `src/app/routes.tsx`; menu sidebar ada di `src/app/navigation.ts`.

| Route | Halaman | Fitur (jalur) | Syarat akses (`/api/me/access`) |
|---|---|---|---|
| `/login` | `features/auth/LoginPage.tsx` | – | – |
| `/` | `features/home/HomePage.tsx` (Beranda) | E | login |
| `/ruang-kerja` | `features/workspace/WorkspaceHomePage.tsx` | A | login |
| `/ruang-kerja/tim/:unitId` (`?tab=todo\|milestone\|kalender\|tautan`, `?task=`, `?aksi=tambah-tugas`) | `features/workspace/TeamWorkspacePage.tsx` | A | unit terlihat (backend 404 bila tidak) |
| `/ruang-kerja/program/:direktorat` (`?period=`, `?program=`) | `features/program-queue/ProgramQueuePage.tsx` | B | `program_queue_direktorats` memuat direktorat |
| `/program?tab=program\|proposal` (`&aksi=create-program\|update-program\|upload-proposals\|update-proposals`) | `features/programs/ProgramProposalPage.tsx` | D | `menu.program` |
| `/program/:id` (`?tab=timeline\|proposal\|dokumen\|riwayat`) | `features/programs/components/detail/ProgramDetailPage.tsx` | D | `menu.program` |
| `/monitoring` (`?unit=`, `?month=YYYY-MM`) | `features/monitoring/MonitoringPage.tsx` | F | `menu.monitoring` (admin, pimpinan, koordinator) |
| `/knowledge` | `features/knowledge/KnowledgePage.tsx` | – | `menu.knowledge` |
| `/pengaturan` (`?tab=pengguna\|struktur\|izin\|audit\|aplikasi`) | `features/settings/SettingsPage.tsx` | C | admin sistem |
| `/profil` | `features/profile/ProfilePage.tsx` | C | login |

- Route lama `/programs` dan `/proposals` dialihkan ke `/program?tab=...`, sedangkan `/programs/:id` ke `/program/:id`.
- **Panel Admin lama (`/admin`) sudah dihapus pada Tahap 3.** Seluruh aksinya ada di `/program?aksi=...` (form bersama), dan URL `/admin` kini jatuh ke Beranda.
- Route tanpa akses dialihkan ke `/`. Menyembunyikan menu hanya kenyamanan; pengecekan sebenarnya selalu di backend.

## Peta folder

```
src/
├── main.tsx, App.tsx              QueryClient, AuthProvider, router
├── app/
│   ├── routes.tsx                 Semua route + redirect lama (HOME_ENABLED = true)
│   └── navigation.ts              MAIN_MENU, SETTINGS_MENU
├── components/
│   ├── auth/RequireAccess.tsx     Guard route berbasis /api/me/access (menu | allow)
│   ├── layout/                    AppShell (sidebar + drawer mobile), AppSidebar, PageHeader,
│   │                              PageChrome (sisipan header/panel untuk halaman lama), DashboardLayout
│   │                              (pembungkus AppShell untuk halaman lama), DashboardFooter
│   ├── copilot/                   ASRI (FloatingCopilot, BotMessageCard)
│   └── ui/                        Button, Input, Alert, QueryState (Loading/Error/Empty), Pagination,
│                                  ConfirmModal, ProtectedFileLink (unduh /uploads dengan token), dll.
├── context/AuthContext.tsx        Token & user; logout membersihkan cache query
├── hooks/
│   ├── useAccess.ts               useAccess(): access, can(permission, direktorat?), scope()
│   ├── queries.ts                 Hook lama (program, proposal, knowledge). JANGAN ditambah.
│   ├── queries/<domain>.ts        Hook per domain: home, workspace, programQueue, org, profile, monitoring
│   ├── useInvalidateDashboard.ts  Invalidasi program, proposal, knowledge, dan Beranda setelah mutasi
│   └── useDebounce.ts, useCopilotChat.ts
├── services/<domain>.ts           Pemanggilan API: access, admin, programs, proposals, knowledge, ai,
│                                  home, workspace, programQueue, org, profile, monitoring
├── types/<domain>.ts              Tipe kontrak API (response snake_case)
├── lib/                           api.ts (axios + token), format.ts, stageStatus.ts, query.ts, ...
└── features/
    ├── auth/                      Login
    ├── home/                      Beranda: HomePage + components/ (TaskStatCards, MyWorkCard,
    │                              AttentionCard, QuickActions, ActivityFeed, HomeSection) + lib/homeFormat.ts
    ├── workspace/                 Ruang Kerja: daftar tim, halaman tim (to-do, milestone, kalender, tautan,
    │                              panel detail tugas, form tugas termasuk subdivisi)
    ├── program-queue/             Update Program per direktorat; components/ProgramQueueCards.tsx (props final,
    │                              dipakai Ruang Kerja), QueueActionPanel, QueueSection
    ├── programs/                  Program & Proposal: ProgramProposalPage, ProgramsPage (kartu metrik, donut,
    │                              progres per direktorat, tabel), detail/ (header, Timeline, Proposal,
    │                              Dokumen, Riwayat, aksi terkunci ke program), hooks/useProgramRead.ts
    ├── proposals/                 Tab Proposal: ringkasan, statistik keuangan, tabel berpaginasi, modal detail
    ├── program-forms/             FORM BERSAMA (beku). Impor hanya dari index.ts:
    │                              ProgramActionsPanel, ProgramCreateForm, ProgramStageUpdateForm (target/NCE,
    │                              mulai aktual, realisasi, dokumen, tahap kustom), ProposalUploadForm,
    │                              ProposalProgressForm, PencairanForm, ProgramEditModal, ...
    ├── knowledge/                 Peta institusi, topik, kartu riset
    ├── settings/                  Pengaturan: UsersTab, OrgStructureTab, PermissionsTab, AuditLogsTab, AppSettingsTab
    ├── profile/                   Profil & ganti kata sandi
    └── monitoring/                Monitoring: MonitoringPage + components/ (AttentionPanel, MonitoringPanels, MonitoringTrend)
```

## Aturan penempatan file

| Jenis kode | Lokasi |
|---|---|
| Halaman (route) | `features/<fitur>/<Nama>Page.tsx`: hanya state, query, dan susunan komponen |
| Card, tabel, modal, form | `features/<fitur>/components/` (subfolder `detail/`, `edit/` untuk modal besar) |
| Logika murni (hitung, format, validasi) | `features/<fitur>/lib/` |
| Pemanggilan API | `services/<domain>.ts`, dibungkus hook di `hooks/queries/<domain>.ts` dengan `<domain>Keys` |
| Dipakai 2 fitur atau lebih | `components/ui`, `hooks/`, atau `lib/` (file bersama, beku; ubah lewat permintaan) |
| Aksi program/proposal | Form bersama `features/program-forms` (jangan membuat form pengganti) |

## Pola penting

- **Akses:** `const { access, can } = useAccess();`
  - `can('stage_update', 'DPPM')` untuk satu direktorat; `can('manage')` untuk cakupan apa pun.
  - Menu dan tombol disembunyikan bila tidak berhak. Backend tetap menolak dengan 403/404.
- **Invalidasi setelah mutasi:**
  - Ruang Kerja: invalidasi `workspaceKeys.all` + `homeKeys.all`.
  - Antrean: `useInvalidateProgramQueue()`.
  - Form bersama: `useInvalidateDashboard()`, yang juga menyegarkan Beranda.
- **Tanggal:** API memakai `YYYY-MM-DD` dengan "hari ini" menurut Asia/Jakarta. Minggu dihitung Senin sampai Minggu.
- **Unduhan berkas:** selalu lewat `ProtectedFileLink`, karena `/uploads` wajib login dan dicek cakupannya. Jangan meneruskan token ke URL eksternal.
- **Tampilan:** ikuti token Tailwind yang ada (`brand-*`, biru `#17389a` sampai `#2557ce`). Wireframe di `docs/risbang-workspace/wireframe/` hanya acuan tata letak.
- **Layar kecil:**
  - Di bawah breakpoint `lg`, sidebar menjadi drawer (tombol "Buka menu").
  - Bungkus tabel lebar dengan kontainer `overflow-x-auto`.
  - Untuk kolom grid yang berisi teks panjang, pakai `grid-cols-[minmax(0,1fr)]` atau `min-w-0`.

## Menambah fitur

1. Buat `features/<fitur>/<Nama>Page.tsx` dan folder `components/`.
2. Tambahkan service di `services/<domain>.ts`, tipe di `types/<domain>.ts`, dan hook di `hooks/queries/<domain>.ts`.
3. Daftarkan route di `app/routes.tsx` dan menu di `app/navigation.ts`. Keduanya file bersama: ajukan permintaan sesuai `CLAUDE.md` bagian 6.
4. Halaman baru memakai `AppShell` dengan prop `header`.

## Pemeriksaan sebelum commit

```bash
cd frontend
npx tsc --noEmit -p .   # cek tipe
npm run build           # build produksi
cd ..
npm run test:browser    # bila menyentuh navigasi, permission, atau form bersama
```
