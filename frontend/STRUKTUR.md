# Struktur Frontend (React + Vite)

Frontend disusun per fitur (feature-based). Setiap halaman hanya berisi state dan susunan komponen, sedangkan setiap card, tabel, modal, dan formulir berada di file komponen sendiri. Tampilan tidak berubah dari desain sebelumnya; className Tailwind dipindahkan apa adanya.

## Peta Folder

```
src/
├── App.tsx                     Rute: /login, /programs, /proposals, /knowledge, /admin
├── main.tsx
├── index.css
│
├── features/                   Satu folder per fitur / halaman
│   ├── auth/
│   │   ├── LoginPage.tsx
│   │   ├── useLoginMutation.ts
│   │   └── components/         LoginHero, LoginForm, DemoAccounts
│   │
│   ├── programs/               Halaman "Program"
│   │   ├── ProgramsPage.tsx
│   │   ├── lib/programStats.ts         Hitung sebaran anggaran & progres per direktorat
│   │   └── components/
│   │       ├── ProgramSummaryCards.tsx     4 kartu metrik (Total, Perumusan, Pelaksanaan, Selesai)
│   │       ├── BudgetDistributionCard.tsx  Card "Sebaran Anggaran per Direktorat"
│   │       ├── BudgetDonutChart.tsx        Grafik donut Chart.js
│   │       ├── DirektoratProgressCard.tsx  Card "Program Per Direktorat"
│   │       ├── DirektoratProgressRow.tsx   Satu baris bar bertumpuk
│   │       ├── ProgramFilters.tsx          Pencarian + filter
│   │       ├── ProgramTable.tsx / ProgramTableRow.tsx / ProgramStatusBadge.tsx
│   │       ├── detail/                     Modal detail program
│   │       │   ├── ProgramDetailModal.tsx  (header, tab, footer)
│   │       │   ├── ProgramDetailHeader.tsx
│   │       │   ├── ProgramTimelineTab.tsx / TimelineStageItem.tsx / StageDocumentInfo.tsx
│   │       │   └── ProgramProposalsTab.tsx / ProgramProposalItem.tsx
│   │       └── edit/                       Modal "Edit Detail Program" (dipakai juga oleh Admin)
│   │           ├── EditProgramModal.tsx
│   │           ├── EditProgramForm.tsx / DirektoratField.tsx
│   │           └── programForm.ts          Validasi & deteksi perubahan (PATCH)
│   │
│   ├── proposals/              Halaman "Proposal"
│   │   ├── ProposalsPage.tsx
│   │   ├── lib/proposalStyles.ts          Warna badge luaran/status, ukuran halaman
│   │   └── components/
│   │       ├── ProposalSummaryCards.tsx / FinancialStatsCard.tsx / StageStatusCard.tsx
│   │       ├── ProposalFilters.tsx / ProposalTable.tsx / ProposalTableRow.tsx
│   │       └── detail/   ProposalDetailModal, ProposalDetailHeader, ProposalAbstractCard,
│   │                     ProposalInfoGrid, ProposalStageList, ProposalDisbursement
│   │
│   ├── knowledge/              Halaman "Research Knowledge"
│   │   ├── KnowledgePage.tsx
│   │   ├── lib/mapMarkers.ts              Label, ikon pin, dan popup peta
│   │   └── components/
│   │       ├── InstitutionMapCard.tsx / InstitutionMap.tsx (Leaflet)
│   │       ├── TopInstitutionsCard.tsx / TopicChips.tsx
│   │       ├── ResearchFilters.tsx / ResearchGrid.tsx / ResearchCard.tsx
│   │       └── ResearchDetailModal.tsx
│   │
│   └── admin/                  Halaman "Panel Admin" (khusus UPDATER)
│       ├── AdminUpdaterPage.tsx           Daftar tab + notifikasi
│       ├── components/                    AdminHeader, AdminNotification, AdminTabNav
│       ├── hooks/useNotification.ts
│       ├── shared/                        Dipakai lintas tab: ProgramSelect, DateCommitInput,
│       │                                  CustomStageModal, tipe Notify, STAGE_CATEGORIES
│       └── tabs/
│           ├── create-program/   CreateProgramTab, ProgramMasterDataSection,
│           │                     StageTimelineSection, StageTargetCard, programDraft.ts
│           ├── update-program/   UpdateProgramTab, SelectedProgramCard, StageEditorCard,
│           │                     StageEditorHeader, StageDateFields, StageDocumentBar,
│           │                     stageEditorStyles.ts, useProgramStageActions.ts
│           ├── upload-proposals/ UploadProposalsTab, ExcelDropzone, ImportMessages,
│           │                     ProposalPreviewTable, excelProposals.ts
│           └── update-proposals/ UpdateProposalsTab, BulkActionBar, ProposalProgressTable,
│                                 ProposalProgressRow, PencairanSelect, StageOptions,
│                                 useProposalProgressActions.ts
│
├── components/                 Komponen umum lintas fitur
│   ├── auth/ProtectedRoute.tsx
│   ├── layout/DashboardLayout.tsx
│   ├── layout/sidebar/         SidebarBrand, SidebarNav, SidebarNavItem, SidebarFooter
│   └── ui/                     Alert, Button, Input, PasswordInput, BrandingLogos, FormField,
│                               QueryState (Loading/Error/Empty), TableStateRow, Pagination
│
├── hooks/                      queries.ts (TanStack Query), useDebounce,
│                               useDirektoratOptions, useInvalidateDashboard
├── services/                   Pemanggilan API per domain (programs, proposals, knowledge, admin)
├── lib/                        api.ts (axios), format.ts, query.ts, stageStatus.ts
├── context/AuthContext.tsx
└── types/                      Tipe data API & auth
```

## Aturan Penempatan File

| Jenis kode | Lokasi |
| --- | --- |
| Halaman (rute) | `features/<fitur>/<Nama>Page.tsx` — hanya state, query, dan susunan komponen |
| Card, tabel, modal, formulir | `features/<fitur>/components/` (subfolder `detail/`, `edit/` untuk modal besar) |
| Logika murni (hitung, validasi, format payload) | `features/<fitur>/lib/` atau file `.ts` di folder tab |
| Aksi/mutasi yang panjang | Hook `use<Sesuatu>Actions.ts` di samping komponennya |
| Dipakai oleh 2 fitur atau lebih | `components/ui`, `hooks/`, atau `lib/` |
| Pemanggilan API | `services/` lalu dibungkus di `hooks/queries.ts` |

## Panduan Maintenance

### Perubahan Parsial

- Ubah tampilan satu card: buka file card-nya saja, misalnya `features/programs/components/BudgetDistributionCard.tsx`.
- Ubah warna status tahapan di panel admin: `features/admin/tabs/update-program/stageEditorStyles.ts`.
- Ubah aturan overdue/terlambat: `lib/stageStatus.ts` (dipakai timeline modal dan panel admin).
- Ubah kolom template Excel: `features/admin/tabs/upload-proposals/excelProposals.ts`.
- Ubah menu sidebar: array `MAIN_MENU` di `components/layout/sidebar/SidebarNav.tsx`.

### Menambah Fitur Baru

1. Buat `features/<fitur-baru>/<Nama>Page.tsx` dan folder `components/`.
2. Tambahkan fungsi API di `services/` dan hook di `hooks/queries.ts`.
3. Daftarkan rute di `App.tsx` dan menu di `SidebarNav.tsx`.

### Menambah Tab Admin

Buat folder baru di `features/admin/tabs/`, lalu tambahkan satu entri pada array `TABS` di `AdminUpdaterPage.tsx`.

## Pemeriksaan Sebelum Commit

```bash
cd frontend
npx tsc --noEmit -p .   # cek tipe
npm run build           # pastikan build produksi berhasil
```
