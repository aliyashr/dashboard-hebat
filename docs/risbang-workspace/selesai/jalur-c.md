# Jalur C: Pengaturan (Admin) dan Profil (selesai)

Tanggal: 16 November 2026 · Branch: `workspace-dev`.
Acuan: `docs/risbang-workspace/ARSITEKTUR.md` bagian 5.5, wireframe `wf-5-pengaturan.png.png`, dan `/CLAUDE.md`.

---

## 1. Hasil Verifikasi

| Pemeriksaan | Hasil | Keterangan |
|---|---|---|
| Jest Unit Testing (`npm test`) | **141/141 lolos** (13 test suites) | Suite baru `tests/org.test.js` (30 test cases) menguji seluruh aturan bisnis unit organisasi, keanggotaan, pengguna, permission, audit log, pengaturan, dan profil |
| Live API Smoke Testing (`node tests/org.smoke.js`) | **Lolos (9/9 langkah)** | Menguji guard `requireSystemAdmin`, login PM (200), login Updater (403), pohon unit, daftar pengguna, izin, audit log, pengaturan, dan profil mandiri terhadap database PostgreSQL nyata |
| Smoke Test Eksisting (`npm run test:api`) | **Lolos** | Seluruh rute API eksisting tetap berjalan stabil |
| E2E Flow Eksisting (`npm run test:flow`) | **Lolos** | Seluruh alur kerja dashboard dan updater tetap berjalan sempurna |
| Typecheck & Frontend Build (`npm run build`) | **Lolos** | `tsc && vite build` bersih tanpa error TypeScript (`dist` ter-generate sempurna) |
| Batasan File Bersama | **Patuhi 100%** | Tidak ada modifikasi pada file bersama (`schema.prisma`, `migrations/`, `modules/access/**`, `server.js`, `AppShell.tsx`, shared forms). Hanya file milik Jalur C yang diubah/dibuat. |

---

## 2. Implementasi Backend

### 2.1 Modul Organisasi (`backend/src/modules/org/`)
- **Struktur Organisasi (`OrgUnit`)**:
  - `GET /api/org/units`: Mendukung query `include_inactive`. Menghasilkan pohon hierarki lengkap dengan agregasi `member_count` dan `active_task_count` (tugas aktif yang belum selesai).
  - `POST /api/org/units`: Membuat unit baru dengan validasi tipe (`DITJEN`, `DIREKTORAT`, `SEKRETARIAT`, `SUBDIREKTORAT`, `BAGIAN`, `SUBBAGIAN`, `TIM`). Kode unit dibuat otomatis (slug) jika tidak disediakan. Field `direktoratCode` dilindungi dari API pengguna.
  - `PATCH /api/org/units/:id`: Memperbarui nama, tipe, status ruang kerja, kebijakan pembuatan tugas, dan urutan. Unit bertipe direktorat program (`direktoratCode` DPPM/DHK/DBTPP) ditolak (409) jika diubah tipenya.
  - `PUT /api/org/units/:id/move`: Memindahkan induk unit dengan deteksi siklus (`isDescendant`). Unit bertipe direktorat program ditolak (409) jika dipindahkan.
  - `POST /api/org/units/:id/deactivate` & `activate`: Mengubah status aktif unit. Unit bertipe direktorat program dilindungi dari penonaktifan (409).
- **Keanggotaan Unit (`UnitMembership`)**:
  - `GET /api/org/units/:id/members`: Menampilkan seluruh anggota unit dengan informasi user dan daftar unit lain yang diikutinya (`other_units`).
  - `POST /api/org/units/:id/members`: Menambahkan anggota dengan peran `PIMPINAN`, `KOORDINATOR`, atau `ANGGOTA`. Mencegah duplikasi keanggotaan (409).
  - `PATCH /api/org/memberships/:id`: Mengubah peran anggota di dalam unit.
  - `DELETE /api/org/memberships/:id`: Mengeluarkan anggota dari unit. Jika pengguna masih menjadi PIC pada tugas aktif di unit tersebut dan tanpa `force=true`, API menolak dengan status 409 dan mengembalikan jumlah tugas aktif. Jika `force=true`, anggota tetap dikeluarkan dan tugas tetap tersimpan (PIC ditandai bukan anggota).
- **Manajemen Pengguna (`User`)**:
  - `GET /api/org/users`: Pagination dan pencarian nama/email pengguna, filter status aktif, menghitung jumlah unit dan ringkasan izin.
  - `POST /api/org/users`: Membuat pengguna baru dengan email dinormalisasi (`lowercase`, `trim`), password minimal 8 karakter (dihash dengan bcrypt).
  - `PATCH /api/org/users/:id`: Memperbarui nama, status aktif, dan admin sistem. Mencegah pengguna menonaktifkan akunnya sendiri (409) dan mencegah pencabutan status admin sistem terakhir (409).
  - `POST /api/org/users/:id/reset-password`: Mereset kata sandi dengan validasi minimal 8 karakter.
- **Perizinan Program & Cakupan (`UserPermission`)**:
  - `GET /api/org/permissions`: Matriks perizinan per pengguna dengan pagination dan pencarian.
  - `PUT /api/org/users/:id/permissions`: Mengganti seluruh permission pengguna secara transaksional (`$transaction`). Memvalidasi enum `AppPermission` dan membatasi cakupan direktorat hanya pada `DPPM`, `DHK`, `DBTPP`, atau `null` (Semua).
- **Audit Log (`ActivityLog`)**:
  - `GET /api/org/audit-logs`: Menyajikan log aktivitas sistem dengan pagination dan filter: pelaku (`actor_id`), aksi (`action`), entitas (`entity_type`), unit (`unit_id`), dan rentang tanggal (`from`/`to`).
  - Setiap mutasi pada unit, keanggotaan, user, izin, dan pengaturan secara otomatis mencatat `logActivity`.
- **Pengaturan Global (`AppSetting`)**:
  - `GET /api/org/settings`: Mengambil konfigurasi global aplikasi (`app.name`, `queue.proposal_stale_days`, `queue.pencairan_stale_days`).
  - `PUT /api/org/settings`: Menyimpan dan meng-upsert parameter konfigurasi global.

### 2.2 Modul Profil (`backend/src/modules/profile/`)
- `GET /api/me/profile`: Mengembalikan data profil diri, daftar keanggotaan unit beserta perannya, dan daftar izin program untuk seluruh pengguna terotentikasi.
- `PATCH /api/me/profile`: Memperbarui nama lengkap profil mandiri dan mencatat activity log.
- `PUT /api/me/password`: Mengubah kata sandi akun mandiri. Memverifikasi kata sandi saat ini, memvalidasi panjang minimal 8 karakter, menerapkan rate limit (maksimal 5 kali percobaan salah dalam rentang 15 menit, status 429), serta mencatat activity log.

---

## 3. Implementasi Frontend

### 3.1 Halaman Pengaturan (`/pengaturan`)
Terbagi dalam 5 tab interaktif sesuai wireframe `wf-5-pengaturan.png.png`:
1. **Tab Pengguna (`UsersTab.tsx`)**:
   - Pencarian real-time nama dan email pengguna.
   - Filter segmented control: Semua, Aktif, Nonaktif.
   - Tabel pengguna dengan badge status aktif, badge admin sistem, jumlah unit, dan ringkasan izin.
   - Modal Tambah Pengguna Baru (nama, email, password, toggle admin sistem).
   - Modal Ubah Pengguna (nama, toggle aktif, toggle admin sistem).
   - Modal Reset Kata Sandi.
   - Paginasi.
2. **Tab Struktur & Keanggotaan (`OrgStructureTab.tsx`)**:
   - Layout dua panel (split view):
     - **Panel Kiri (Pohon Unit)**: Hierarki unit organisasi interaktif dengan expand/collapse, badge tipe, badge direktorat, badge nonaktif, tombol tambah unit, tambah sub-unit, ubah unit, pindah induk (cycle-prevention), dan toggle aktif/nonaktif.
     - **Panel Kanan (Anggota Unit)**: Detail unit terpilih, tombol tambah anggota, tabel anggota dengan dropdown pemilihan peran instan (`PIMPINAN`, `KOORDINATOR`, `ANGGOTA`), daftar unit lain yang diikuti, dan tombol keluarkan anggota dengan konfirmasi pencegahan tugas aktif (`force remove dialog`).
3. **Tab Izin (`PermissionsTab.tsx`)**:
   - Matriks perizinan berbentuk tabel per pengguna dengan pencarian.
   - Checkbox untuk masing-masing izin: `PROGRAM_VIEW`, `PROGRAM_MANAGE`, `PROGRAM_STAGE_UPDATE`, `PROPOSAL_UPLOAD`, `PROPOSAL_STAGE_UPDATE`, `PENCAIRAN_UPDATE`, `KNOWLEDGE_VIEW`.
   - Selector cakupan direktorat (`Semua`, `DPPM`, `DHK`, `DBTPP`) untuk izin program yang dicentang.
   - Status draft lokal per baris dan tombol "Simpan" per baris pengguna.
4. **Tab Audit Log (`AuditLogsTab.tsx`)**:
   - Filter bar untuk rentang tanggal (dari/sampai), teks aksi, dan dropdown tipe entitas (`User`, `OrgUnit`, `UnitMembership`, `UserPermission`, `AppSetting`).
   - Tabel aktivitas yang rapi dengan waktu lokal, pelaku, tag aksi, entitas, dan ringkasan.
   - Accordion detail metadata JSON untuk melihat rincian perubahan.
5. **Tab Aplikasi (`AppSettingsTab.tsx`)**:
   - Formulir pengaturan nama aplikasi/instansi.
   - Konfigurasi ambang hari antrean proposal stale (default: 30 hari).
   - Konfigurasi ambang hari antrean pencairan stale (default: 14 hari).
   - Penjelasan fungsional tiap konfigurasi dan tombol simpan.

### 3.2 Halaman Profil (`/profil`)
- Menampilkan informasi akun dan data diri.
- Formulir interaktif pembaruan nama profil dengan alert umpan balik.
- Formulir interaktif pengubahan kata sandi akun mandiri (kata sandi saat ini, baru, dan konfirmasi) dengan penanganan pesan error lengkap dan rate limiting.
- Tampilan daftar tim & unit organisasi saya (read-only).
- Tampilan daftar izin program saya beserta cakupan direktoratnya (read-only).
- Bersih dari fitur usang "tambah akses pakai PIN".

---

## 4. Daftar Berkas yang Diubah / Dibuat

```
backend/
├── src/modules/org/
│   ├── org.controller.js            (Implementasi seluruh handler endpoint organisasi & pengaturan)
│   └── org.services.js              (Implementasi logika bisnis lengkap, validasi, dan log activity)
└── src/modules/profile/
    ├── profile.controller.js        (Implementasi handler profil & ubah password)
    └── profile.services.js          (Implementasi profil, bcrypt change password, rate limiting)

frontend/
├── src/features/profile/
│   └── ProfilePage.tsx              (Halaman profil lengkap: data diri, ubah nama, ubah password, unit & izin)
├── src/features/settings/
│   ├── SettingsPage.tsx             (Halaman pengaturan utama dengan 5 tab interaktif)
│   └── components/
│       ├── AppSettingsTab.tsx       (Formulir pengaturan global & ambang antrean)
│       ├── AuditLogsTab.tsx         (Tabel & filter audit log aktivitas sistem)
│       ├── OrgStructureTab.tsx      (Dua panel: pohon unit di kiri, anggota di kanan)
│       ├── PermissionsTab.tsx       (Matriks izin program & cakupan direktorat)
│       └── UsersTab.tsx             (Pengelolaan akun pengguna, modal tambah, ubah, reset password)
├── src/hooks/queries/
│   ├── org.ts                       (Queries & mutations lengkap untuk /api/org)
│   └── profile.ts                   (Queries & mutations untuk /api/me/profile & password)

tests/
├── org.test.js                      (Suite unit test lengkap Jest untuk org dan profile services - 30 tests)
└── org.smoke.js                     (Suite pengujian smoke integrasi API terhadap database PostgreSQL nyata)
```
