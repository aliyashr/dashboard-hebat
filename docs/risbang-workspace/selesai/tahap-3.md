# Tahap 3: Integrasi, pembersihan, dan audit (selesai)

Tanggal: 16 November 2026 · Branch: `tahap-3`, dibuat dari `jalur-e` (yaitu `workspace-dev` setelah Jalur A sampai D digabung, ditambah Jalur E). **Belum di-commit.**

> **Jalur F (Monitoring) belum dikerjakan.** Tidak ada branch atau ringkasan Jalur F. Endpoint `/api/monitoring` masih stub 501. Tahap 3 hanya menambahkan guard router agar stub itu tidak bisa dipanggil sembarang pengguna (lihat bagian 4).

## 1. Ringkasan hasil

| Pemeriksaan | Hasil |
|---|---|
| `npm test` (Jest) | **19 suite, 223/223 lolos** |
| `npm run test:api` · `test:flow` | lolos · lolos |
| `npm run test:access` (endpoint lama vs server acuan Git `7cd9ba7`) | **SAMA: 396/396** |
| `npm run test:regression` (**baru**, skenario mutasi vs acuan Git) | **SAMA: 120 langkah** (66×200, 5×201, 7×400, 2×401, 13×403, 27×404) |
| `npm run test:leak` (**baru**, audit kebocoran akses) | **258 pemeriksaan lolos** (249 penolakan + 9 kontrol positif), tanpa data bocor, fixture bersih |
| `npm run test:ai` (ASRI) | 5/5 lolos |
| `npm run test:browser` · `tests/program-queue.browser.js` · `tests/program.browser.js` | 11 · 7 · 6 kelompok lolos |
| Layar 390px, 23 halaman (Chrome headless) | Tanpa scroll horizontal, semua tabel bisa di-scroll, menu drawer bertumpuk, tanpa error JS |
| `npx tsc --noEmit` + `npm run build` | lolos |
| `prisma migrate deploy` di DB lokal dan di DB kosong sementara (dibuat lalu dihapus) | lolos (17 migration) |

## 2. Permintaan lintas jalur (semua SELESAI)

Satu-satunya migration Tahap 3: **`20261116150000_tahap3_task_subdivision`**. Isinya hanya aditif: kolom nullable `work_tasks.subdivisionId`, FK ke `org_units` dengan `ON DELETE SET NULL`, dan sebuah index. SQL dibuat dengan `prisma migrate diff`, bukan `migrate dev`.

| Dari → ke | Permintaan | Penyelesaian |
|---|---|---|
| A → Tahap 0 | Subdivisi tugas | Lihat catatan subdivisi di bawah tabel. |
| E → Tahap 0 | `HOME_ENABLED` | `true`. Login dan guard tanpa akses kini mendarat di Beranda. |
| E → Tahap 0 | Invalidasi Beranda setelah form bersama | `useInvalidateDashboard` + `homeKeys.all` |
| E → A | `?aksi=tambah-tugas` | Halaman tim membuka modal bila `can_create_task`, lalu parameter dihapus. Akses cepat Beranda memakainya. |
| E → A | Invalidasi Beranda setelah mutasi tugas | Semua mutasi Ruang Kerja |
| E → A | `listTasksForUser` | Opsi `includeOverdue` (default `false`, perilaku lama tetap) |
| B → Tahap 0 | Kriteria antrean di ARSITEKTUR | Catatan pelaksanaan di ARSITEKTUR.md 5.4 |
| B → Tahap 0 | Mulai aktual di form tahap bersama | Kolom "Mulai Aktual (opsional)" di `StageDateFields` + `setActualStart`. Props pemanggil tidak berubah. Validasi tetap di backend. |
| E → B | Invalidasi Beranda setelah aksi antrean | `useInvalidateProgramQueue` |
| D → B | Hitungan antrean di tabel program | Aktif setelah B dan D digabung. Tes browser D kini mencocokkan sel dengan API B. |
| D → Tahap 0 | Unduh dokumen program | Lihat catatan `/uploads` di bawah tabel. |

**Subdivisi tugas (A → Tahap 0):**
- Backend menerima `subdivisionId` hanya untuk unit anak langsung yang aktif; selain itu 400.
- Header unit memuat `subdivisions`, dan tugas memuat `subdivision: { id, name } | null`.
- Field ini bisa diubah koordinator atau pembuat tugas.
- Form tambah dan ubah tugas menampilkan pilihan subdivisi bila unit punya anak.

**Unduh dokumen program (D → Tahap 0):** `/uploads` kini mengenali `ProgramDocument` bila berkas **bukan** dokumen tahap.
- Dokumen program boleh diunduh bila programnya dalam `programViewScope`; di luar cakupan 404.
- Aturan dokumen tahap (hanya setelah tahap selesai) tidak berubah.
- Tab Dokumen menampilkan tautan unduh untuk semua dokumen program bertautan `/uploads/...`.

## 3. Pembersihan Panel Admin lama

- Dihapus:
  - route frontend `/admin` (dulu redirect ke `/program?aksi=1`); URL itu kini jatuh ke `*` → Beranda;
  - entri `/admin` di `LEGACY_REDIRECTS`;
  - `hooks/useDirektoratOptions.ts`, sisa pilihan direktorat bebas Panel Admin yang tidak lagi diimpor.
- Diperiksa dengan analisis impor dari `main.tsx`. Tidak ada lagi `AdminUpdaterPage` atau folder `features/admin`; keduanya sudah dipindah ke `features/program-forms` di Tahap 0.
- Yang **tetap** (bukan kode mati):
  - `AdminHeader`, `AdminTabNav`, dan `AdminBlueHeader` masih dipakai form bersama `ProgramActionsPanel`;
  - `services/admin.ts` dan endpoint `/api/admin/*` adalah API aksi program yang dipakai form bersama.
- Endpoint backend `/api/admin/*` tidak dihapus, termasuk yang tidak dipanggil UI: `.../stages/:id/realisasi`, `.../revise`, `.../stage`, `.../documents/:type`. Endpoint itu kontrak API lama yang diperiksa `test:access`; menghapusnya mengubah perilaku "sebelum pengembangan".
- Tes disesuaikan:
  - `browser.foundation.js` dan `program-queue.browser.js` kini mendarat di `/`, dan `/admin` diharapkan jatuh ke Beranda;
  - `program.browser.js` kini mengharapkan angka antrean nyata, bukan "-".

## 4. Audit kebocoran akses (`tests/api.access-leak.js`)

**Fixture sementara:**
- Unit X (DPPM) dengan kebijakan tambah tugas KOORDINATOR, beserta subunitnya; unit Z (DPPM); unit Y (DHK).
- Program DPPM dengan dokumen program, serta tugas, milestone, grup tautan, dan tautan di unit X.

**Akun yang tidak berhak:**
- anggota tim lain (Y, DHK);
- anggota biasa di tim yang sama (X);
- Pimpinan DHK;
- operator DHK (semua permission program DHK);
- pengguna tanpa permission maupun keanggotaan.

**Yang diuji:**
- **Ruang Kerja:** semua endpoint unit, tugas, milestone, grup tautan, tautan, dan urutan. Juga batasan field anggota (hanya deskripsi/status tugas yang ia PIC-i) dan subdivisi dari unit lain (400).
- **Update Program:** antrean direktorat lain (404); `by-program` membuang program di luar cakupan.
- **Pengaturan:** 16 endpoint `/api/org`, plus upaya eskalasi hak (jadikan diri admin, beri diri permission, reset sandi orang lain). Semuanya 403.
- **Profil:** PATCH tidak bisa mengubah email atau status admin; ganti sandi wajib sandi lama yang benar.
- **Beranda:** keempat endpoint tidak memuat data unit X atau program DPPM bagi akun yang tidak berhak.
- **Program (Jalur D):** `detail`, `stages`, `documents`, dan `history` di luar cakupan dijawab 404.
- **`/uploads`:** dokumen program di luar cakupan 404, tanpa token 401.
- **Monitoring:** semua endpoint 403 untuk akun tanpa level monitoring.
- **Tanpa token:** 401 di semua modul baru.

**Setiap respons diperiksa:** status wajib 403/404 (atau 400/401 sesuai kasus), dan isinya tidak boleh memuat penanda `RAHASIA-*`. Ini sengaja penanda, bukan data sungguhan: semua data fixture diberi penanda tersebut agar kebocoran mudah dideteksi.

**Celah yang ditemukan dan ditutup:** stub `/api/monitoring` bisa dipanggil semua pengguna login (menjawab 501). Kini ada guard router `requireMonitoringLevel` (403 bila `access.monitoring.level` kosong). Jalur F tetap wajib menambah guard per endpoint, misalnya `requireUnitAccess` untuk `/team/:unitId`.

## 5. Regresi aturan bisnis (`tests/api.business-regression.js`)

Skenario yang sama dijalankan ke server acuan Git `7cd9ba7` lalu ke server sekarang, pada DB lokal yang sama dan dengan data uji dibersihkan di antaranya. Isi respons dinormalkan: UUID diganti urutan kemunculan, timestamp diganti `<ts>`, dan nama berkas unggahan diseragamkan. Kedua transkrip dibandingkan langkah per langkah.

**Akun:** UPDATER, OPERATOR DPPM, OPERATOR DHK, OPERATOR DBTPP, dan SUPERVISOR. **Cakupan:**
- **Program:** buat program (15 tahap DAPT + tahap kustom); direktorat operator dikunci ke direktoratnya; supervisor ditolak.
- **Baca per akun:** detail, timeline, fase, tahap aktif, dan status overdue.
- **Tahapan:** edit detail; realisasi tahap yang menggeser tahap aktif (`recomputeProgramState`); revisi target tanpa dan dengan alasan (NCE).
- **Dokumen tahap:** tipe salah ditolak, unggahan sebelum tahap selesai ditolak; `/uploads` untuk 5 akun dan anonim, sebelum dan sesudah tahap dibuka kembali.
- **Impor Excel per baris:** 2 baris berhasil dan 1 gagal; hak per akun.
- **Proposal:** pindah tahap dengan scope salah, massal atomik (ID salah = tidak ada yang berubah), massal, dan satuan; riwayat tahap di detail.
- **Pencairan:** 70% / 30% dan status tidak valid.
- **Arsip:** proposal dan program, lalu daftar, detail, dan ringkasan program per akun.

`test:access` dan `test:regression` hanya mengecualikan field aditif yang disetujui kontrak Jalur D (`total_realisasi`, `serapan_percent`), dan hanya pada objek program. Field lama bernama sama, misalnya `anggaran_overlay.total_realisasi` di `/api/programs/summary`, tetap dibandingkan. Acuan Git juga diperbaiki: snapshot `upload.middleware` kini menulis ke `uploads/` repo, seperti saat versi lama berjalan.

## 6. ASRI

- Allowlist Text-to-SQL tetap: 10 tabel Risbang Workspace dan `_prisma_migrations` diblokir, dan tabel lain di luar allowlist juga ikut diblokir otomatis.
- `ai_orchestrator/knowledge_base/db_schema.json` tidak memuat tabel atau kolom baru.
- Migration Tahap 3 hanya menambah kolom di `work_tasks`, tabel yang sudah diblokir.
- `test:ai` 5/5 lolos. Tidak ada file `ai_orchestrator/` yang diubah.

## 7. Layar kecil

23 halaman diperiksa di lebar 390px (halaman login dan akun UPDATER, SUPERVISOR, PM; termasuk semua tab Pengaturan, tab tim, dan tab detail program). Hasilnya:
- tidak ada scroll horizontal;
- setiap `<table>` muat di layar atau berada di kontainer `overflow-x-auto`;
- menu sidebar menjadi drawer bertumpuk;
- tidak ada exception JS.

Screenshot (lokal, tidak di-commit) ada di folder scratchpad sesi ini, `mobile/` dan `desk/`.

## 8. Dokumentasi

- `README.md` ditulis ulang: fitur, prasyarat PostgreSQL 15+ (index `NULLS NOT DISTINCT`), larangan `migrate dev`, akun demo, semua skrip tes, dan struktur.
- `frontend/STRUKTUR.md` ditulis ulang: route dan syarat akses, peta folder terkini, pola akses/invalidasi/tanggal/unduhan/layar kecil, serta cara menambah fitur.
- `CLAUDE.md`: perintah `test:regression` dan `test:leak`, migration Tahap 3, serta aturan pengecualian field aditif.
- `ARSITEKTUR.md`: catatan kriteria antrean (5.4) dan akhir masa transisi route.
- `package.json`: skrip `test:regression` dan `test:leak`. Tidak ada dependensi baru.

## 9. Ditunda (di luar cakupan Risbang Workspace tahap ini)

| Fitur | Catatan untuk tahap berikutnya |
|---|---|
| **Notifikasi** (in-app/email untuk tenggat, tugas baru, antrean) | Belum ada tabel notifikasi atau penjadwal. Sumber data sudah tersedia: `ActivityLog`, `program-queue.queries.js`, tenggat `WorkTask`. Butuh keputusan kanal (in-app, email) dan job terjadwal. |
| **Tugas berulang** | `WorkTask` belum punya pola pengulangan. Perlu kolom/tabel aturan berulang dan generator instans; kalender dan Beranda sudah membaca `dueDate` per tugas. |
| **Ekspor laporan kerja** (PDF/Excel per tim atau periode) | Data tersedia lewat `workspace.queries.js` (`countTasksByUnit`, `trendByWeek`) dan `ActivityLog`. `xlsx` sudah menjadi dependensi backend; PDF butuh keputusan library. |
| **ASRI untuk data ruang kerja** | Sengaja diblokir. Bila dibuka, harus lewat endpoint yang menegakkan `req.access` (bukan Text-to-SQL langsung), dan `db_schema.json` tetap tanpa tabel workspace. |
| **Jalur F: Monitoring** | Belum dikerjakan. Kontrak di ARSITEKTUR.md 5.7, dan fungsi baca bersama sudah tersedia (`workspace.queries.js`, `program-queue.queries.js`). Stub kini dijaga level monitoring. |

## 10. Catatan lain

- **Kode mati di luar Panel Admin, tidak dihapus:** `components/ui/BrandingLogos.tsx`, `features/auth/components/DemoAccounts.tsx`, `features/programs/components/detail/{TimelineStageItem,StageDocumentInfo}.tsx`. Belum ada keputusan pemiliknya; layak dibersihkan bersama Jalur D dan pemilik login.
- Karena Beranda tampil sebelum `/api/me/access` selesai dimuat, menu sidebar bisa muncul sesaat setelah halaman. `browser.foundation.js` kini menunggu menu, bukan memeriksanya seketika.
- Tidak ada unit dengan ruang kerja yang memiliki subunit di seed saat ini, sehingga pilihan subdivisi baru tampil setelah admin menambah subunit lewat Pengaturan. Validasinya sudah diuji di `test:leak`.
- Branch `tahap-3` memuat perubahan Jalur E (belum di-commit di `jalur-e`) dan Tahap 3. Saran: commit terpisah (E dulu, lalu Tahap 3), tanpa atribusi AI.
