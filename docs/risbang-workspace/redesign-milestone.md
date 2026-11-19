# Redesign Milestone dan To-do: Rencana R0

Status: **R0 disetujui 19 November 2026.** Implementasi R1 sampai R7 mengikuti keputusan di bawah.

## Keputusan pemilik (19 November 2026)

Data yang ada masih dummy, jadi migrasi boleh mengatur data langsung. Jawaban atas pertanyaan bagian 11:

| No | Keputusan |
|---|---|
| Q1 | Modul Rencana Kerja Program dihentikan. Data dummy, tidak dipindahkan. UI, endpoint, test, dan tabelnya dihapus di R7 |
| Q2 | `user_permissions` tidak dibaca lagi; UI dan endpoint izin dihapus. Tabel dibiarkan sampai migration penghapusan terpisah |
| Q3 | Tahap "Selesai" menjadi milestone tanpa to-do otomatis |
| Q4 | Aturan Kontrak Pendanaan ditambahkan: upload proposal pertama mengisi `actualStart` tahap Pelaksanaan Program bila masih kosong, lewat `updateProgramSchedule` |
| Q5 | Progres Pencairan Tahap I/II dari posisi tahap proposal (sesuai prompt) |
| Q6 | Aturan lama dibiarkan |
| Q7 | "Tugas Umum" berdeadline 31 Desember tahun berjalan |
| Q8 | Status awal to-do otomatis diambil dari tahap |
| Q9 | **ASRI tidak diubah.** `toAiRole` tetap memberi akun lama role lamanya dan akun baru dibatasi ke cakupan ubah, seperti sebelumnya |
| Q10 | **Setditjen punya hak ubah semua program**, termasuk memicu perubahan tahap |
| Q11 | Semua anggota tim di direktorat mendapat hak ubah program direktorat itu (sesuai prompt) |
| Q12 | Halaman tim Setditjen menampilkan to-do belum ada tim dari ketiga direktorat |
| Q13 | Kolom subdivisi dibiarkan |
| Q14 | Tidak ada kaitan dengan LPDP (LPDP hanya sumber dana). Akun `@lpdp.go.id` dihapus dari seed dan dinonaktifkan. `pimpinan-dppm` menjadi pengguna DPPM, `pimpinan-setditjen` menjadi pengguna Setditjen |
| Q15 | Halaman "Tugas saya" dihapus, digantikan timeline Beranda |
| Q16 | File prompt dirapikan menjadi `prompt-redesign-milestone.md` |

---

Rencana awal (R0):
Sumber instruksi: `docs/risbang-workspace/prompt-redesign-milestone.md` (blok prompt pertama).
Dasar audit: branch `workspace-dev` pada commit `1083120` (19 November 2026), database lokal hasil seed.

Inti redesign: semua pekerjaan, termasuk update program, dilakukan lewat to-do yang melekat ke milestone di Ruang Kerja. Keputusan lama berikut **dibatalkan**:

| Keputusan lama | Lokasi | Diganti dengan |
|---|---|---|
| Keputusan 6: tugas tim tidak ditautkan ke program | ARSITEKTUR.md 3, `workspace.prisma` | To-do melekat ke milestone, milestone bisa milik program |
| Keputusan 8: milestone tugas opsional | ARSITEKTUR.md 3.3 | Setiap to-do wajib punya milestone |
| Ruang Update Program per direktorat | ARSITEKTUR.md 5.4, modul `program-queue` | Milestone TAHAP_PROGRAM dan TAHAP_PROPOSAL di halaman tim |
| Monitoring berjenjang (Ditjen, direktorat, tim) | ARSITEKTUR.md 5.7, modul `monitoring` | Monitoring khusus admin: milestone terlambat + log aktivitas |
| Izin program per pengguna (`UserPermission`) | ARSITEKTUR.md 4 | Hak diturunkan dari unit |
| Peran PIMPINAN berbasis posisi | ARSITEKTUR.md 4.2 | Admin (pimpinan Ditjen) + Koordinator/Anggota di tim |
| Rencana kerja program (Program, Milestone, Sub-milestone, Tugas) | ARSITEKTUR.md 5.9, modul `program-plan` | Lihat pertanyaan Q1 |

Catatan tata kelola: hampir semua file yang disentuh termasuk **file beku** di CLAUDE.md bagian 5 (schema, migration, seed, `access`, `middlewares`, `App.tsx`, `app/routes`, `navigation`). Redesign ini diperlakukan sebagai perubahan Tahap 0. Aturan "test:access wajib SAMA terhadap Git 7cd9ba7" juga harus diubah (bagian 9).

---

## 1. Kondisi kode sekarang yang terdampak

### 1.1 Data di database lokal (19 Nov)

| Data | Jumlah |
|---|---|
| Program (aktif) | 6 (5) |
| Proposal | 53 |
| Milestone tim (`milestones`) | 0 |
| To-do tim (`work_tasks`), tanpa milestone | 0, 0 |
| Tahap custom program | 0 |
| Unit / pengguna / baris `user_permissions` | 34 / 10 / 27 |

Tabel rencana kerja program (`program_milestones` dst.) **belum ada** di database lokal karena migration `20261117090000_program_plan_hierarchy` belum diterapkan. Data produksi belum diperiksa (lihat Q1 dan Q12).

### 1.2 Backend

| Modul / file | Kondisi sekarang | Dampak redesign |
|---|---|---|
| `modules/access/access.services.js` (`buildAccessContext`, `getAccessContext`) | Akses dari `isSystemAdmin` + `UserPermission` per direktorat + `UnitMembership` (PIMPINAN/KOORDINATOR/ANGGOTA). Menghitung `programViewScope`, `programContributeScope`, `visibleUnitIds`, `editableUnitIds`, `monitoring.level`, `programQueueDirektorats`, `menu` | **Ditulis ulang** (R2). Tetap satu tempat aturan akses |
| `middlewares/access.middleware.js` | `requirePermission` menjawab **404** bila objek di luar cakupan; `requireUnitAccess` view/member/edit; `toServiceActor` memetakan ke actor UPDATER/OPERATOR untuk service lama | Nama permission dipertahankan, cakupannya dihitung dari unit. Objek **terlihat tapi tidak boleh diubah** menjadi **403** (sekarang 404) |
| `modules/admin/admin.services.js` | Semua aturan bisnis program dan proposal (lihat 1.4) | **Tidak diubah aturannya.** Ditambah hook opsional `tx` agar engine milestone berjalan di transaksi yang sama (bagian 3.4) |
| `modules/admin/admin.route.js` | Guard `requirePermission(PROGRAM_MANAGE / PROGRAM_STAGE_UPDATE / PROPOSAL_* / PENCAIRAN_UPDATE)` | Route tetap, guard memakai cakupan baru |
| `modules/workspace/**` | To-do (`WorkTask`, `milestoneId` opsional, `unitId` dan `picUserId` wajib), milestone tim (`Milestone`, `unitId` wajib), tautan, kalender | **Diperluas**: jenis milestone, to-do wajib milestone, to-do tanpa tim, sinkron tahap |
| `modules/program-queue/**` | Ruang Update Program + **satu-satunya definisi overdue** untuk fitur baru (`program-queue.queries.js`, memakai `getTimelineStatus`) | Ruang Update Program **dihapus** (R7). Fungsi overdue tahap dipindah ke modul bersama dan tetap dipakai |
| `modules/monitoring/**` | Monitoring berjenjang (`/scope`, `/overview`, `/attention/:kind`, `/team/:unitId`, `/trend`) | **Diganti** dua endpoint admin (R6) |
| `modules/home/**` | Baru diubah Aliya di `1083120` (kalender tenggat, daftar to-do, update program) | **Disusun ulang** (R4). Komponen kalender dan daftar to-do yang baru bisa dipakai ulang |
| `modules/program-plan/**` | Hierarki Program, Milestone, Sub-milestone, Tugas + dokumen tugas, halaman "Tugas saya" | Tumpang tindih dengan redesign. Usulan: dihentikan (Q1) |
| `modules/org/**` | Pengaturan admin, termasuk `GET /org/permissions` dan `PUT /org/users/:id/permissions` | Endpoint izin dihapus, validasi keanggotaan "satu unit utama" ditambah |
| `modules/ai/**`, `toAiRole` | Akun lama memakai role lamanya; akun baru dipetakan dari `programViewScope` | Lihat Q9 |
| `lib/activityLog.js` | Sudah mencatat aksi program (`program.*`, `proposal.*`, `pencairan.update`) dengan `direktorat` + `programId`, dan aksi ruang kerja dengan `unitId` | Cukup untuk log Monitoring. Aksi baru: `milestone.*`, `task.assign`, `stage.complete.confirm` |

### 1.3 Frontend

| Bagian | Kondisi sekarang | Dampak |
|---|---|---|
| `app/navigation.ts`, `app/routes.tsx` | 5 menu; menu diatur `menu` dari `/api/me/access`; route `/ruang-kerja/program/:direktorat`, `/ruang-kerja/tugas-saya` | Menu baru (bagian 4.1), route Ruang Kerja bertingkat (bagian 8) |
| `features/workspace/**` | `TeamWorkspacePage` sudah satu halaman gulir (bukan tab lagi, `?tab=` hanya untuk tautan lama). Panel: `TodoPanel`, `MilestonePanel`, `TimelinePanel`, `LinkPanel` | Disusun ulang di sekitar milestone. `LinkPanel` dan `TimelinePanel` dipakai ulang |
| `features/program-queue/**` | Halaman Update Program, `ProgramQueueCards` dipakai Beranda dan Ruang Kerja | Dihapus (R7) |
| `features/program-plan/**` | Tab "Rencana" di detail program, halaman Tugas saya | Mengikuti Q1 |
| `features/programs/**` | Daftar, detail, timeline, dokumen, proposal, form update tahap proposal satuan/massal, form pencairan | Tetap. Gating tombol diganti, ditambah info milestone per tahap |
| `features/settings/components/PermissionsTab.tsx`, `AccessGuide.tsx` | UI izin program per pengguna | Dihapus bila Q2 disetujui |

### 1.4 Aturan bisnis yang dipertahankan (lokasi, hasil baca kode)

| Aturan | Lokasi |
|---|---|
| 15 tahap DAPT/DAPL, 11 tahap APBN | `stage_masters` scope `PROGRAM` / `PROGRAM_APBN`, `createProgram` + `buildStageSchedules` |
| Tahap custom | `addCustomProgramStage`, `deleteCustomProgramStage` (hapus permanen baris jadwal) |
| Fase PERUMUSAN/BERJALAN/SELESAI | `recomputeProgramState` (dipanggil `updateProgramSchedule`) dan `updateProgramStage` |
| Overdue tahap | `getTimelineStatus(...) === 'TERLAMBAT'` di `utils/timeline`, dipakai `program-queue.queries.js` |
| Program selesai | `maybeMarkProgramSelesai`, dipanggil `moveProposalStage` |
| Revisi target wajib NCE | `updateProgramSchedule` (plannedEnd berubah tanpa `reason` = 400), `reviseDeadline` (tanpa `reason` = 400) |
| Impor Excel per baris | `uploadProposals`, satu transaksi per baris |
| Riwayat tahap proposal | `moveProposalStage` menulis `ProposalStageHistory` |
| Pencairan 70/30 | `updatePencairan`, `TAHAP_PENCAIRAN` |
| Soft delete | `archivedAt` + `archivedById` |
| Proteksi `/uploads` | `uploadStageDocument` (dokumen tahap hanya bila tahap sudah selesai), middleware upload |

---

## 2. Pemetaan tahap proposal ke tahap program (hasil verifikasi kode)

### 2.1 Daftar tahap dari database

| Scope | Urutan | Nama | Kategori |
|---|---|---|---|
| PROGRAM (DAPT/DAPL) | 1 sampai 13 | Pengusulan RAB ... SK Penerima (PMO) | Penyiapan Dokumen, Review, Penetapan, Sosialisasi, Penerimaan |
| PROGRAM | 14 | Pelaksanaan Program | Pelaksanaan |
| PROGRAM | 15 | Selesai | Selesai |
| PROGRAM_APBN | 1 sampai 9 | Penyusunan Dokumen KAK ... SK Penerima (PMO) | |
| PROGRAM_APBN | 10 | **Pelaksanaan Program** (bukan "Pelaksanaan" seperti tertulis di prompt) | Pelaksanaan |
| PROGRAM_APBN | 11 | Selesai | Selesai |
| PROPOSAL | 16 | Kontrak Pendanaan | Penetapan |
| PROPOSAL | 17 | Pencairan Tahap I (70%) | Pelaksanaan |
| PROPOSAL | 18 | Pelaksanaan Program | Pelaksanaan |
| PROPOSAL | 19 | Laporan Kemajuan & Monitoring | Pelaksanaan |
| PROPOSAL | 20 | Pencairan Tahap II (30%) | Pelaksanaan |
| PROPOSAL | 21 | Laporan Akhir | Pelaksanaan |

### 2.2 Aturan yang SUDAH ADA di kode

| Pemicu | Efek ke tahap program | Lokasi |
|---|---|---|
| Upload Excel proposal | Proposal dibuat di tahap pertama PROPOSAL (Kontrak Pendanaan). **Tidak ada** efek ke tahap program | `uploadProposals` |
| Pindah tahap proposal (satuan/massal) | Hanya `ProposalStageHistory` dan `ProposalStageSchedule` milik proposal itu | `moveProposalStage` |
| Proposal dipindah ke **Laporan Akhir** dan **semua** proposal program itu sudah di Laporan Akhir | Tahap program ber-kategori `Pelaksanaan` (urutan 14 DAPT/DAPL, 10 APBN) mendapat `actualEnd`; tahap `Selesai` mendapat `actualStart` dan `actualEnd` hari ini; riwayat tahap program ditulis; fase = SELESAI | `maybeMarkProgramSelesai` |
| Pilih tahap akhir "Selesai" lewat `PUT /programs/:id/stage` | Ditolak 400 bila masih ada proposal yang belum di Laporan Akhir | `updateProgramStage` |
| Semua tahap program selesai | Fase SELESAI hanya bila semua proposal di Laporan Akhir, selain itu BERJALAN | `recomputeProgramState` |
| Update pencairan | **Tidak ada** efek ke tahap proposal maupun tahap program | `updatePencairan` |

### 2.3 Aturan yang TIDAK ada (dari prompt, perlu keputusan)

- **"Proposal pertama masuk Kontrak Pendanaan mengisi actualStart tahap Pelaksanaan Program" tidak ada di kode.** Proposal masuk Kontrak Pendanaan lewat upload Excel, dan upload tidak menyentuh tahap program. Menambahkannya berarti aturan bisnis baru, dan `test:regression` akan berbeda pada langkah upload. Lihat Q4.
- Pencairan tidak terhubung ke tahap mana pun. Lihat Q5.

### 2.4 Temuan yang perlu diketahui (tidak diubah)

- `maybeMarkProgramSelesai` dan `recomputeProgramState` menghitung proposal yang belum di Laporan Akhir **termasuk proposal terarsip** (tidak ada filter `archivedAt`). Sementara progres TAHAP_PROPOSAL di prompt memakai proposal aktif saja. Akibatnya bisa terjadi milestone Laporan Akhir 100% tetapi program tidak selesai. Ini aturan lama (bagian E), jadi tidak diubah. Lihat Q6.
- Nama "Pelaksanaan Program" dipakai di tahap program (14 / APBN 10) **dan** tahap proposal (18). UI akan menambah awalan jenis, mis. "Tahap program: Pelaksanaan Program" dan "Proposal: Pelaksanaan Program".
- `updateProgramStageRealisasi` (`PUT .../stages/:id/realisasi`) dan `reviseDeadline` (`PUT .../stages/:id/revise`) **tidak** memanggil `recomputeProgramState`. Yang memanggilnya `updateProgramSchedule` (`PUT .../schedules/:scheduleId`). Engine milestone akan memakai `updateProgramSchedule`, karena itu jalur yang menjaga fase dan tahap aktif.
- `updateProgramSchedule` saat mengisi `actualEnd` juga mengisi `actualStart` bila kosong. Ini perilaku lama, ikut terpakai.

---

## 3. Perubahan schema dan rencana migrasi data

### 3.1 Schema (satu migration R1, nama usulan `20261120090000_milestone_redesign`)

**Enum baru**

```prisma
enum MilestoneKind {
  TAHAP_PROGRAM
  TAHAP_PROPOSAL
  CUSTOM
}
```

**`Milestone` (tabel `milestones`, diperluas)**

| Kolom | Sekarang | Sesudah | Keterangan |
|---|---|---|---|
| `kind` | | `MilestoneKind @default(CUSTOM)` | |
| `unitId` | wajib | **opsional** | Diisi untuk CUSTOM; null untuk milestone program |
| `programId` | | `String?` FK `programs` | Untuk TAHAP_PROGRAM dan TAHAP_PROPOSAL |
| `stageScheduleId` | | `String? @unique` FK `program_stage_schedules`, `onDelete: SetNull` | TAHAP_PROGRAM. **Deadline dibaca dari sini, tidak disalin** |
| `proposalStageMasterId` | | `Int?` FK `stage_masters` | TAHAP_PROPOSAL (id tahap 16 sampai 21) |
| `targetDate` | wajib | **opsional** | Wajib untuk CUSTOM (dicek service + CHECK) |
| `createdById` | wajib | **opsional** | null = dibuat sistem (milestone program) |

Batasan database (SQL mentah di migration, karena Prisma tidak punya CHECK):

- `kind = 'CUSTOM'` mewajibkan `unitId`, `targetDate` terisi dan `programId` kosong.
- `kind = 'TAHAP_PROGRAM'` mewajibkan `programId` dan `stageScheduleId` (kecuali sudah diarsipkan).
- `kind = 'TAHAP_PROPOSAL'` mewajibkan `programId` dan `proposalStageMasterId`.
- Indeks unik parsial `(programId, proposalStageMasterId) WHERE kind = 'TAHAP_PROPOSAL' AND archivedAt IS NULL`.

**`WorkTask` (tabel `work_tasks`, diperluas)**

| Kolom | Sekarang | Sesudah | Keterangan |
|---|---|---|---|
| `milestoneId` | opsional | **wajib** (setelah backfill) | `onDelete` dari SetNull menjadi Restrict |
| `unitId` | wajib | **opsional** | null = "belum ada tim", hanya untuk milestone program |
| `picUserId` | wajib | **opsional** | Wajib bila `unitId` terisi (CHECK) |
| `dueDate` | opsional | **wajib**, kecuali to-do otomatis tahap | Lihat `followsStage` |
| `followsStage` | | `Boolean @default(false)` | true = to-do otomatis tahap. Deadline-nya dibaca dari `plannedEnd` tahap (satu sumber). Begitu koordinator mengisi deadline sendiri, `followsStage` menjadi false |
| `subdivisionId` | opsional | tetap | Struktur sekarang datar (semua tim langsung di bawah unit utama), sehingga kolom ini hampir tidak terpakai. Dibiarkan (lihat Q13) |

CHECK: `unitId IS NOT NULL OR picUserId IS NULL`, `dueDate IS NOT NULL OR followsStage`.

**`OrgUnit`, `UnitMembership`**: tidak ada kolom baru. "Unit utama" diturunkan dari induk tim (unit bertipe DIREKTORAT atau SEKRETARIAT). Enum `PIMPINAN` dibiarkan agar data lama tidak rusak, tetapi tidak bisa dipilih lagi di Pengaturan.

**`UserPermission`**: tidak diubah di R1 (bagian 5.3).

**Program-plan**: tidak disentuh di R1 (Q1).

Semua tabel yang berubah atau baru tidak ada di allowlist ASRI (`TEXT_TO_SQL_ALLOWED_TABLES`), jadi otomatis tetap diblokir. `db_schema.json` tidak diubah.

### 3.2 Backfill (SQL di migration yang sama, berjalan sekali di setiap database lewat `npm run db:migrate`)

Urutan di dalam satu migration:

1. **Milestone tim lama menjadi CUSTOM.** Cukup lewat default kolom `kind`. Unit, target, dan to-do-nya tidak berubah.
2. **To-do lama tanpa milestone** masuk ke milestone CUSTOM baru **"Tugas Umum"**, satu per tim yang punya to-do seperti itu.
   - Deadline usulan: **31 Desember tahun berjalan** (2026-12-31). Alasannya, "Tugas Umum" hanya wadah, dan to-do yang deadline-nya melewati milestone tetap diizinkan dengan peringatan. Alternatif: deadline to-do terakhir di tim itu (Q7).
   - `createdById` = pembuat to-do tertua di tim itu.
3. **To-do lama tanpa deadline** mendapat deadline milestone-nya.
4. **Milestone program** untuk setiap program **aktif** (tidak diarsipkan):
   - Satu TAHAP_PROGRAM per baris `program_stage_schedules` (termasuk tahap custom).
   - Enam TAHAP_PROPOSAL (tahap 16 sampai 21).
   - Satu to-do otomatis per milestone TAHAP_PROGRAM: judul = nama tahap, `unitId` = null, `picUserId` = null, `followsStage` = true. Usulan status awal diambil dari tahap: `actualEnd` terisi = SELESAI (`completedAt` = `actualEnd`), `actualStart` terisi = BERJALAN, selain itu BELUM_MULAI. Tanpa ini, tahap yang sudah selesai akan tampil 0% (Q8).
   - Usulan: tahap akhir "Selesai" tetap mendapat milestone, **tanpa** to-do otomatis, karena tahap ini diisi otomatis oleh `maybeMarkProgramSelesai` (Q3).
5. Program yang sudah diarsipkan tidak di-backfill.

Tanggal: `plannedEnd` bertipe timestamp UTC, kolom ruang kerja bertipe DATE. Konversi memakai tanggal UTC yang sama dengan yang ditampilkan endpoint lama (`toISOString().slice(0, 10)`).

Perkiraan volume: program DAPT/DAPL = 15 + 6 = 21 milestone dan 14 to-do otomatis; APBN = 11 + 6 = 17 milestone dan 10 to-do.

### 3.3 Seed akun demo (R1)

`seed-org.js` diperbarui mengikuti pemetaan di bagian 6. `UserPermission` akun demo tidak lagi dibuat. Seed tetap idempoten dan tetap memindahkan akun lama di tempat (id tetap).

### 3.4 Hook milestone di service program (R2)

Agar data tetap satu sumber dan berada di transaksi yang sama, fungsi berikut di `admin.services.js` mendapat parameter tambahan opsional (aditif, perilaku lama tidak berubah bila tidak dipakai):

| Service | Hook milestone |
|---|---|
| `createProgram` | Buat milestone TAHAP_PROGRAM, TAHAP_PROPOSAL, dan to-do otomatis di transaksi yang sama |
| `addCustomProgramStage` | Buat milestone + to-do otomatis |
| `deleteCustomProgramStage` | Arsipkan milestone dan to-do-nya sebelum baris jadwal dihapus |
| `archiveProgram` | Arsipkan semua milestone dan to-do program itu |
| `updateProgramSchedule` | Tidak perlu hook: deadline dibaca langsung dari jadwal |

`test:regression` membuktikan aturan bisnis tetap sama setelah hook dipasang.

---

## 4. Model akses baru

### 4.1 Menu

| Menu | Admin | Pengguna DPPM/DHK/DBTPP | Pengguna Setditjen |
|---|---|---|---|
| Beranda | ya | ya | ya |
| Ruang Kerja | ya | ya | ya |
| Program | ya | ya | ya |
| Research Knowledge | ya | ya | ya |
| Monitoring | ya | tidak (403) | tidak (403) |
| Pengaturan | ya | tidak (403) | tidak (403) |

### 4.2 Hak per jenis akun

| Hak | Admin | Pengguna direktorat X (DPPM/DHK/DBTPP) | Pengguna Setditjen |
|---|---|---|---|
| Ruang kerja yang terlihat | Semua unit dan tim | Tim di direktorat X saja. Unit lain = 404 | Tim Setditjen + melihat tim ketiga direktorat |
| Ruang kerja yang bisa diubah | Semua | Tim tempat ia anggota, sesuai peran | Tim Setditjen tempat ia anggota. Tim direktorat = baca saja (403 saat mengubah) |
| Lihat program dan proposal | Semua | **Semua** program ketiga direktorat | Semua |
| Ubah program, tahapan, proposal, tahap proposal, pencairan | Semua | Program direktorat X saja. Program lain = **403** | Semua program |
| Milestone program dan to-do-nya | Semua | Milestone program direktorat X (tampil di semua tim X) | Lihat semua; to-do yang di-assign ke tim Setditjen bisa dikerjakan |
| Picu perubahan tahap dari milestone | Ya | Ya untuk program X | Ya (punya hak ubah semua program, lihat Q10) |
| Research Knowledge | Ya | Ya | Ya |
| Daftar anggota, unit, akun | Ya | Tidak. Hanya picker PIC (id + nama) | Tidak. Hanya picker PIC |
| Monitoring, Pengaturan | Ya | 403 | 403 |

Di dalam tim (berlaku untuk semua tim):

| Aksi | Koordinator | Anggota |
|---|---|---|
| Buat, ubah, arsipkan, urutkan to-do | Semua to-do tim | Membuat bila kebijakan tim `SEMUA_ANGGOTA` |
| Ubah status dan deskripsi to-do | Semua to-do tim | To-do tempat ia PIC atau pendukung |
| Ambil / assign to-do "belum ada tim" | Ya | Tidak |
| Buat, ubah, arsipkan milestone CUSTOM | Ya | Tidak |
| Kelola tautan | Ya | Sesuai `editPolicy` tautan (sekarang) |

### 4.3 Aturan teknis

- Satu tempat: `getAccessContext` / `buildAccessContext`. Tidak ada "if admin" di controller.
- **Unit utama** pengguna = induk bertipe DIREKTORAT atau SEKRETARIAT dari tim-tim tempat ia menjadi anggota. Pengaturan menolak keanggotaan yang membuat pengguna non-admin punya dua unit utama.
- **Cakupan ubah program** = `direktoratCode` unit utama (DPPM/DHK/DBTPP); Setditjen = semua; admin = semua; tanpa keanggotaan = kosong.
- **Cakupan lihat program** = semua untuk setiap pengguna aktif.
- Nama permission lama (`PROGRAM_MANAGE`, `PROGRAM_STAGE_UPDATE`, `PROPOSAL_UPLOAD`, `PROPOSAL_STAGE_UPDATE`, `PENCAIRAN_UPDATE`) **tetap dipakai sebagai nama aksi** di route, tetapi semuanya bernilai cakupan ubah di atas. Dengan begitu route `admin.route.js` hampir tidak berubah.
- `requirePermission`: objek tidak ada = 404; objek ada (semua program terlihat) tetapi di luar cakupan ubah = **403**.
- `requireUnitAccess`: unit tidak terlihat = 404; terlihat tetapi tidak boleh diubah = 403.
- Peran: semua anggota tim direktorat X mendapat hak ubah program X, **termasuk Anggota** dan tim seperti Sespim atau Tata Usaha. Ini mengikuti prompt, tetapi perlu dikonfirmasi (Q11).

### 4.4 Izin program per pengguna (pilihan paling aman)

Usulan: **tabel `user_permissions` dibiarkan, tidak dibaca lagi.**

1. R2: `getAccessContext` berhenti membaca `UserPermission`. Hak hanya dari unit.
2. R6/R7: UI tab Izin, `GET /api/org/permissions`, dan `PUT /api/org/users/:id/permissions` dihapus.
3. Penghapusan tabel dilakukan di migration terpisah setelah redesign stabil di produksi.

Alasan: tidak ada data yang hilang, rollback cukup dengan mengembalikan kode, dan migration R1 tetap kecil. Menghapus tabel sekarang tidak memberi keuntungan keamanan karena tabel itu sudah tidak dibaca.

---

## 5. Engine milestone (ringkas, diimplementasi di R2)

| Aturan | Rincian |
|---|---|
| Progres TAHAP_PROGRAM dan CUSTOM | Rata-rata to-do aktif: BELUM 0, BERJALAN 50, SELESAI 100. Tanpa to-do aktif = 0 |
| Progres TAHAP_PROPOSAL | Persentase proposal aktif program itu yang tahapnya sudah mencapai atau melewati tahap milestone (perbandingan `order`). To-do tidak dihitung. Tanpa proposal = "Belum ada proposal" |
| Label "Tahap selesai" | Tahap punya `actualEnd`, berapa pun progres to-do |
| Terlambat | Lewat deadline dan progres < 100, kecuali tahap sudah selesai. TAHAP_PROGRAM memakai `getTimelineStatus` yang sama dengan definisi overdue sekarang |
| Deadline TAHAP_PROGRAM | `plannedEnd` jadwal (dibaca, bukan disalin) |
| Ubah deadline TAHAP_PROGRAM | `updateProgramSchedule({ plannedEnd, reason })`. Tanpa alasan NCE = 400 (aturan lama) |
| To-do pertama jadi BERJALAN | Bila `actualStart` tahap kosong: `updateProgramSchedule({ actualStart: hari ini })` |
| To-do terakhir selesai dan progres 100 | Respons PATCH to-do berisi `stage_completion_offer`. UI menampilkan "Tandai tahap <nama> selesai?" |
| Dikonfirmasi | `POST /milestones/:id/complete-stage` memanggil `updateProgramSchedule({ actualEnd: tanggal to-do terakhir selesai })`, yang menjalankan `recomputeProgramState` |
| Ditolak | Tidak ada perubahan. Banner tawaran tampil selama progres 100 dan tahap belum selesai (dihitung, tidak disimpan) |
| To-do dibuka lagi setelah tahap selesai | Tahap tidak dibuka ulang. Milestone menampilkan catatan |
| Hak memicu perubahan tahap | Cakupan ubah program. Pengguna tanpa hak tetap bisa mengubah status to-do bila berhak di timnya, tetapi tanpa efek ke tahap dan tanpa tawaran |
| Assign tim | Milestone program X: tim mana pun di X atau tim Setditjen. Tim direktorat lain = 400. Milestone CUSTOM: hanya tim pemilik |
| Deadline to-do melewati deadline milestone | Diizinkan, respons berisi `warnings` |

Catatan: `maybeMarkProgramSelesai` tetap dipicu oleh pindah tahap proposal ke Laporan Akhir (lewat tombol cepat "Update tahap proposal" yang memakai form yang sudah ada). Jalur `complete-stage` memakai `recomputeProgramState`.

---

## 6. Pemetaan akun demo lama

| Akun | Sekarang | Sesudah (usulan) | Perbedaan perilaku |
|---|---|---|---|
| `admin@gmail.com` (dulu `pm@gmail.com`) | Admin sistem | Admin | Tidak berubah |
| `supervisor@gmail.com` | Pimpinan Ditjen, izin lihat semua program + Knowledge, **tanpa** aksi | **Admin** | Sekarang bisa **mengubah** semuanya dan membuka Pengaturan |
| `updater@gmail.com` | Semua izin program (semua direktorat), Anggota Bagian Program dan Pelaporan | Pengguna Setditjen, Anggota Bagian Program dan Pelaporan | Hak ubah program tetap semua. Kehilangan ruang Update Program (dihapus). Mendapat lihat ruang kerja tim ketiga direktorat |
| `dppm@gmail.com` | Lihat/kelola/update tahapan DPPM; Koordinator Tim Riset, Anggota Tim Konsorsium | Pengguna DPPM, keanggotaan sama | **Melihat** program DHK dan DBTPP (dulu 404). **Mendapat** upload proposal, update tahap proposal, pencairan DPPM. **Mendapat** Research Knowledge |
| `dhk@gmail.com`, `dbtpp@gmail.com` | Sama seperti dppm untuk direktoratnya | Pengguna direktorat masing-masing | Sama seperti dppm |
| `pimpinan-dppm@gmail.com` | Pimpinan DPPM (lihat saja) | Belum ditentukan (Q14) | |
| `pimpinan-setditjen@gmail.com` | Pimpinan Sekretariat (lihat saja) | Belum ditentukan (Q14) | |
| `supervisor@lpdp.go.id`, `updater@lpdp.go.id` | Akun dari `seed.js` lama, tanpa keanggotaan | Sama seperti padanannya di atas | Tanpa keanggotaan unit, updater lpdp **tidak punya hak ubah** di model baru sampai diberi tim Setditjen (Q14) |

---

## 7. Endpoint

### 7.1 Baru

| Method dan path | Akses | Isi |
|---|---|---|
| `GET /api/workspace/main-units` | Login | Kartu unit utama yang boleh diakses + jumlah tim + progres ringkas |
| `GET /api/workspace/main-units/:unitId/teams` | Unit utama terlihat | Daftar tim + progres |
| `GET /api/workspace/units/:unitId/board?period=&pic_id=` | Tim terlihat | Data halaman tim: header, milestone program per program, milestone custom, to-do per milestone, to-do belum ada tim, flag `can_edit` per item |
| `GET /api/workspace/units/:unitId/pic-options` | Tim terlihat | `[{ id, name }]` anggota tim saja |
| `GET /api/workspace/milestones/:id` | Milestone terlihat | Detail + progres + `stage_done` + `stage_completion_offer` + tombol cepat yang relevan |
| `POST /api/workspace/milestones/:id/tasks` | Sesuai aturan tim | Buat to-do di milestone (body `unitId` untuk milestone program) |
| `POST /api/workspace/tasks/:id/assign` | Koordinator tim tujuan | Ambil / assign to-do belum ada tim ke tim + PIC |
| `POST /api/workspace/milestones/:id/complete-stage` | Cakupan ubah program | Konfirmasi tahap selesai |
| `GET /api/programs/:id/milestones` | Lihat program | Per tahap: progres milestone, jumlah to-do, tautan ke milestone |
| `GET /api/home/calendar?from=&to=` | Login | To-do tim pengguna per deadline |
| `GET /api/home/timeline` | Login | To-do mendatang per tanggal, PIC pengguna di atas, tanda terlambat |
| `GET /api/home/milestones?unit_id=` | Login (`unit_id` khusus admin) | Milestone tim pengguna + progres |
| `GET /api/monitoring/overdue-milestones` | Admin | Milestone lewat deadline semua jenis |
| `GET /api/monitoring/activity?unit_id=&from=&to=` | Admin | Log aktivitas terfilter |

### 7.2 Diubah

| Endpoint | Perubahan |
|---|---|
| `GET /api/me/access` | Hilang: `permissions`, `program_queue_direktorats`, `monitoring.level`. Baru: `main_unit`, `program_scope.view` = ALL, `program_scope.write`, `menu` baru. Kunci lama `program_scope.manage` dst. dipertahankan bernilai sama dengan `write` selama transisi |
| Semua `/api/admin/*` | Guard memakai cakupan ubah dari unit. Program terlihat tetapi bukan milik = **403** (dulu 404) |
| `POST /api/admin/programs`, `.../custom-stage`, `DELETE .../custom-stage/:id`, `DELETE /api/admin/programs/:id` | Ikut membuat atau mengarsipkan milestone (hook) |
| `GET /api/programs*`, `GET /api/proposals*` | Semua pengguna melihat semua direktorat |
| `GET /api/workspace/units` | Hanya untuk kompatibilitas, diganti `main-units` |
| `GET /api/workspace/units/:unitId/members` | **Khusus admin** |
| `POST /api/workspace/units/:unitId/tasks` | `milestoneId` wajib (tanpa milestone = 400) |
| `PATCH /api/workspace/tasks/:id` | Sinkron `actualStart`, respons berisi `stage_completion_offer` dan `warnings` |
| `POST /api/workspace/units/:unitId/milestones` | Membuat CUSTOM, `targetDate` wajib |
| `PATCH /api/workspace/milestones/:id` | CUSTOM: judul/deskripsi/target. TAHAP_PROGRAM: deadline lewat `updateProgramSchedule` + alasan NCE wajib |
| `GET /api/knowledge/*` | Semua pengguna |
| `POST/PATCH /api/org/units/:id/members`, `PATCH /api/org/memberships/:id` | Validasi satu unit utama; peran hanya KOORDINATOR/ANGGOTA |
| `GET /api/ai/*` (payload ASRI) | Lihat Q9 |

### 7.3 Dihapus (R7)

| Endpoint | Alasan |
|---|---|
| `GET /api/program-queue/summary`, `/by-program`, `/:direktorat` | Ruang Update Program dihapus |
| `GET /api/monitoring/scope`, `/overview`, `/attention/:kind`, `/team/:unitId`, `/trend` | Monitoring berjenjang dihapus |
| `GET /api/home/summary`, `/my-work`, `/tasks`, `/program-updates`, `/attention`, `/activity` | Diganti 7.1 (bagian yang sama bisa dipakai ulang di implementasi) |
| `GET /api/workspace/upcoming-milestones`, `GET /api/workspace/units/:unitId/calendar` | Masuk ke `board` dan Beranda |
| `GET /api/org/permissions`, `PUT /api/org/users/:id/permissions` | Izin diturunkan dari unit |
| Semua `/api/program-plan/*` (15 endpoint) | Bila Q1 disetujui |

---

## 8. Route frontend

| Route | Isi |
|---|---|
| `/` | Beranda: kalender, timeline to-do, milestone tim; admin tanpa tim: ringkasan semua unit + filter |
| `/ruang-kerja` | Kartu unit utama |
| `/ruang-kerja/unit/:unitId` | Daftar tim di unit itu |
| `/ruang-kerja/tim/:unitId` | Halaman tim satu halaman (tanpa tab) |
| `/program`, `/program/:id` | Tetap, ditambah info milestone per tahap |
| `/knowledge` | Tetap |
| `/monitoring`, `/pengaturan` | Khusus admin |
| Dihapus | `/ruang-kerja/program/:direktorat`, `/ruang-kerja/tugas-saya` (digantikan timeline Beranda) |

---

## 9. Test yang ekspektasinya berubah

| Test | Perubahan | Alasan |
|---|---|---|
| `tests/api.access-equivalence.js` (`test:access`) | Bagian "kesetaraan dengan Git 7cd9ba7" **dihentikan** untuk otorisasi. Diganti matriks ekspektasi baru (bagian G prompt). Prasyarat keamanan (token, akun nonaktif) tetap | Model akses berubah dengan sengaja: operator melihat semua program dan mendapat hak proposal/pencairan, supervisor menjadi admin |
| `tests/access.equivalence.test.js`, `tests/helpers/legacyAccess.js` | Dihapus atau diganti | Sama |
| `tests/api.business-regression.js` (`test:regression`) | **Tetap membandingkan dengan 7cd9ba7** untuk semua langkah aturan bisnis. Langkah yang hanya menguji penolakan akses OPERATOR/SUPERVISOR dipindah ke test akses baru. Respons objek program ditambah pengecualian aditif bila ada field baru | Aturan bisnis bagian E tidak boleh berubah. Bila Q4 disetujui, langkah upload proposal akan berbeda dan dicatat sebagai perbedaan disengaja |
| `tests/program.compatibility.js` | Sama dengan regression: bentuk respons dibandingkan, hak akses tidak | |
| `tests/access.services.test.js` | Ditulis ulang | `buildAccessContext` baru |
| `tests/api.access-leak.js` (`test:leak`) | Endpoint baru dan yang berubah ditambahkan; endpoint yang dihapus dikeluarkan | Bagian G prompt |
| `tests/workspace.*` | Diperluas: milestone wajib, assign, picker PIC, sinkron tahap | |
| `tests/home.*` | Ditulis ulang | Beranda baru |
| `tests/monitoring.*` | Ditulis ulang | Monitoring admin |
| `tests/program-queue.*` | Dihapus | Modul dihapus |
| `tests/program-plan.*` | Dihapus bila Q1 disetujui | |
| `tests/org.test.js`, `tests/org.smoke.js` | Bagian izin dihapus, validasi unit utama ditambah | |
| `tests/browser.foundation.js` | Menu per jenis akun, halaman tim tanpa tab | |
| `tests/api.smoke.js`, `tests/api.frontend-flow.js` | Daftar route diperbarui | |
| **Baru** `tests/milestone.*.test.js` | Pembentukan otomatis, progres 0/50/100, progres proposal, sinkron, NCE, assign, hak lihat saja | Bagian G prompt |

CLAUDE.md bagian 8 butir 2 ("test:access wajib SAMA terhadap 7cd9ba7") diubah menjadi: test:regression wajib SAMA untuk aturan bisnis, test:access wajib lolos terhadap matriks model baru.

---

## 10. Risiko

| Risiko | Mitigasi |
|---|---|
| Halaman tim DPPM berisi semua milestone semua program DPPM (sekitar 21 per program) | Milestone program dikelompokkan per program dan tertutup secara default; filter Minggu ini / Bulan ini aktif secara default |
| Akun operator dan supervisor tiba-tiba punya hak lebih besar | Daftar perbedaan di bagian 6 disampaikan ke pengguna sebelum rilis |
| Migration mengubah kolom wajib (`milestoneId`, `dueDate`) | Backfill dijalankan di migration yang sama sebelum `SET NOT NULL`; diuji di salinan database |
| `deleteCustomProgramStage` menghapus permanen baris jadwal | FK `SetNull` + hook mengarsipkan milestone lebih dulu |
| Perubahan Beranda Aliya di `1083120` (sehari sebelumnya) akan digantikan | Komponen kalender dan daftar to-do dipakai ulang di R4 |
| Rencana kerja program mungkin sudah dipakai di produksi | Periksa data sebelum R1 (Q1, Q12) |

---

## 11. Pertanyaan untuk Anda

**Q1. Modul Rencana Kerja Program (`program-plan`).** Modul ini (Program, Milestone, Sub-milestone, Tugas, 17 Nov) tumpang tindih dengan redesign. Usulan: hentikan modul, hapus UI dan endpoint di R7, biarkan tabelnya sampai ada migration penghapusan terpisah. Apakah sudah ada data nyata di modul ini di produksi? Bila ada, perlu dipindahkan ke to-do (di milestone CUSTOM "Rencana Kerja <program>")?

**Q2. Izin program per pengguna.** Setuju tabel `user_permissions` dibiarkan tetapi tidak dibaca lagi, dan baru dihapus di migration terpisah (bagian 4.4)?

**Q3. Tahap akhir "Selesai".** Tahap ini diisi otomatis oleh `maybeMarkProgramSelesai`. Usulan: tetap jadi milestone, **tanpa** to-do otomatis. Setuju?

**Q4. Aturan "proposal pertama masuk Kontrak Pendanaan mengisi actualStart Pelaksanaan Program".** Aturan ini **tidak ada** di kode. Mau ditambahkan sebagai aturan baru? Bila ya, pemicunya upload Excel (proposal langsung masuk Kontrak Pendanaan), dan perbedaan ini dicatat di test:regression.

**Q5. Progres milestone Pencairan Tahap I dan II.** Prompt memakai posisi tahap proposal. Pencairan juga punya status sendiri (`CAIR_KE_PT`, `CAIR_KE_PENELITI`). Progres dihitung dari tahap proposal (sesuai prompt) atau dari status pencairan yang sudah cair?

**Q6. Proposal terarsip.** `maybeMarkProgramSelesai` ikut menghitung proposal terarsip, progres TAHAP_PROPOSAL tidak. Dibiarkan sesuai aturan lama, atau aturan lama diubah agar proposal terarsip diabaikan? (Mengubahnya melanggar bagian E, jadi defaultnya dibiarkan.)

**Q7. Deadline milestone "Tugas Umum".** 31 Desember tahun berjalan, atau deadline to-do terakhir di tim itu?

**Q8. Status awal to-do otomatis hasil backfill.** Diambil dari tahap (selesai = SELESAI, sudah mulai = BERJALAN), atau semua BELUM_MULAI?

**Q9. ASRI.** Karena semua pengguna melihat semua program, apakah ASRI juga boleh menjawab data program semua direktorat untuk semua pengguna? Sekarang akun operator lama dibatasi ke direktoratnya di ASRI.

**Q10. Setditjen dan perubahan tahap.** Bagian B.2 memberi Setditjen hak ubah semua program, tetapi bagian C.6 menyebut "anggota tim Setditjen yang hanya punya hak lihat tidak boleh" memicu perubahan tahap. Usulan: anggota Setditjen **boleh** memicu perubahan tahap (mengikuti B.2), dan larangan hanya berlaku untuk pengguna direktorat lain. Benar?

**Q11. Hak ubah program untuk semua anggota direktorat.** Sesuai prompt, semua anggota tim mana pun di DPPM (termasuk Anggota, Sespim, Tata Usaha) bisa mengubah program, proposal, dan pencairan DPPM. Apakah ini memang diinginkan, atau hak ubah program hanya untuk Koordinator?

**Q12. To-do "belum ada tim" di halaman tim Setditjen.** To-do program DPPM boleh diambil tim Setditjen. Apakah bagian "To-do belum ada tim" di halaman tim Setditjen menampilkan to-do semua program ketiga direktorat? Volumenya bisa besar.

**Q13. Kolom subdivisi to-do (Tahap 3).** Struktur sekarang datar, jadi kolom ini hampir tidak terpakai. Dibiarkan atau dihapus di R7?

**Q14. Akun tanpa padanan jelas.** `pimpinan-dppm@gmail.com`, `pimpinan-setditjen@gmail.com`, dan akun `@lpdp.go.id`: dijadikan apa? Usulan: kedua akun pimpinan menjadi admin (karena admin dipegang pimpinan), akun `@lpdp.go.id` dihapus dari seed karena duplikat.

**Q15. Halaman "Tugas saya".** Dihapus dan digantikan timeline to-do di Beranda?

**Q16. Pembaruan dokumen di luar R7.** File prompt bernama `prompt-redesign-milestone.md .md` (ada spasi dan `.md` ganda) dan belum di-commit. Rapikan namanya saat commit R1?

---

## 12. Catatan implementasi

### R1 (commit `4ac4c4a`)

- Migration `20261120090000_milestone_redesign` ditulis manual dan backfill berjalan di dalamnya. Pembentukan milestone program untuk data baru memakai `modules/milestone/milestone.sync.js` (idempoten, dipanggil seed dan hook program).
- Seed: supervisor menjadi admin, keanggotaan PIMPINAN dihapus, akun pimpinan menjadi Koordinator tim Sespim di unitnya, akun `@lpdp.go.id` dinonaktifkan.

### R2

- **Deadline milestone TAHAP_PROPOSAL**: `plannedEnd` terakhir jadwal tahap itu (`ProposalStageSchedule`) di antara proposal aktif program. Bila belum ada jadwal, milestone tidak punya deadline dan tidak pernah dihitung terlambat.
- **Tombol cepat pencairan** dikenali dari nama tahap proposal ("Pencairan Tahap I" = TAHAP_1, "Pencairan Tahap II" = TAHAP_2).
- **Sinkron actualStart** dipicu saat to-do berubah ke BERJALAN **atau langsung ke SELESAI** (to-do yang dicentang selesai tanpa melewati BERJALAN juga berarti tahap sudah dimulai).
- **To-do otomatis tahap tidak bisa dihapus**. Koordinator bisa mengambil, meng-assign, dan mengubah deadline-nya (sejak itu deadline-nya tidak lagi mengikuti `plannedEnd`).
- **Assign**: koordinator tim mana pun yang memenuhi syarat (tim di direktorat pemilik atau tim Setditjen) dan admin boleh mengambil atau meng-assign to-do milestone program. Koordinator tim pemegang boleh melepasnya.
- Migration `20261120100000_work_task_milestone_cascade`: FK `work_tasks.milestoneId` menjadi `ON DELETE CASCADE`. Aplikasi tetap memakai soft delete; cascade hanya berlaku saat program dihapus permanen (pembersihan data uji).
- `test:regression` tetap dibandingkan dengan Git `7cd9ba7`, kini hanya dengan akun UPDATER (pengguna Setditjen) yang haknya sama di kedua model. Hasil: SAMA, 51 langkah. Hak akses akun lain diuji di `test:milestone` dan `tests/access.services.test.js`.
- Test model lama dihapus: `access.equivalence.test.js`, `helpers/legacyAccess.js`, `home.services.test.js`, `program-queue.test.js`, `monitoring.test.js`. Pengganti Beranda dan Monitoring ditulis di R4 dan R6. `test:access` dan `test:leak` ditulis ulang di R7.

### R3 sampai R7

- R3 (`7f9d6f4`): Ruang Kerja bertingkat dan halaman tim satu halaman. Tahap program yang sudah selesai dilipat agar fokus pada tahap berjalan, terlambat, dan mendatang.
- R4 (`cec6a47`): Beranda baru (`GET /api/home`).
- R5 (`13574e2`): tab Milestone di detail program, tombol cepat proposal/pencairan memakai `ProposalProgressForm` dengan prop aditif `stageFilter`.
- R6 (`f8f5376`): Monitoring admin dan Pengaturan tanpa izin per pengguna.
- R7: modul `program-queue` dan `program-plan` dihapus (migration `20261120110000_drop_program_plan`), field kompatibilitas akses dihapus, kolom "Update Jatuh Tempo" di tabel program dihapus, `test:access` dan `test:leak` ditulis ulang, tes browser diganti, dokumen diperbarui.
- ASRI tidak diubah. Tabel milestone dan to-do tidak ada di allowlist Text-to-SQL sehingga tetap terblokir.
