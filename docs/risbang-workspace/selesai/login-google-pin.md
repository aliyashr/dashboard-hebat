# Login Google + PIN direktorat (25 November 2026)

Lanjutan `login-google.md`. Keputusan pengguna: PIN diminta **sekali**, pengguna **memilih tim sendiri** (ANGGOTA),
PIN hanya untuk **DPPM, DHK, DBTPP** (Setditjen lewat admin), PIN diatur **admin di Pengaturan**.

## Alur
1. Login Google. Email terdaftar -> masuk seperti biasa. Email baru -> akun dibuat (`pendingJoin = true`, password acak, `role = null`), respons login `user.joinRequired = true`, frontend ke `/gabung`.
2. `/gabung` (tata letak: judul "Workspace Risbang" + kartu Bergabung): isi Nama dan PIN 5 kotak. Direktorat dikenali dari PIN (`POST /api/onboarding/verify { pin }`), lalu pilih tim (`POST /api/onboarding/join { pin, unitId, name }`). Membership ANGGOTA dibuat, nama diperbarui, `pendingJoin = false`, log `org.member.join`.
3. Sejak itu hak akses mengikuti `buildAccessContext()` biasa: lihat semua program, ubah program direktoratnya, ruang kerja timnya.

## Pengaman
- `verifyToken`: akun `pendingJoin` tanpa keanggotaan -> 403 `{ code: 'JOIN_REQUIRED' }` untuk semua endpoint (termasuk `/uploads`, ASRI) kecuali `/api/me/access` dan `/api/onboarding/*`. Bila admin sudah memasukkannya ke tim, penanda dibersihkan otomatis.
- Akun tanpa tim yang dibuat admin (bukan `pendingJoin`) tidak berubah: tetap melihat program (aturan lama, `access.services.test.js`).
- PIN tepat 5 digit dan unik antar direktorat (admin ditolak bila sama dengan PIN direktorat lain, karena direktorat dikenali dari PIN), hanya hash bcrypt di tabel `unit_join_pins` (bukan kolom `org_units`, karena CTE ASRI `org_units` memakai `SELECT *`; tabel baru otomatis ditolak guard ASRI).
- Batas tebakan di memori proses: 5 salah per akun dan 20 salah per IP per 15 menit -> 429.
- `GET/PUT /api/onboarding/pins` hanya admin; hash tidak pernah dikirim.

## Kontrak
- `GET /api/onboarding/options` -> `{ data: { join_required, direktorats: [{ code, name, pin_active }] } }`
- `POST /api/onboarding/verify { pin, direktorat? }` -> `{ data: { direktorat, direktorat_name, teams: [{ id, name, type }] } }` (409 bila sudah tergabung)
- `POST /api/onboarding/join { pin, unitId, name?, direktorat? }` -> `{ message, data: { unit_id, unit_name, direktorat } }`
- `GET /api/onboarding/pins` (admin) -> `{ data: [{ direktorat, unit_id, name, pin_active, updated_at }] }`
- `PUT /api/onboarding/pins/:direktorat { pin }` (admin; `pin: null` = nonaktifkan)
- `GET /api/me/access` menambah `join_required`.

## Berkas
- Migration `20261125090000_google_join_pin` (manual): kolom `users.pendingJoin`, tabel `unit_join_pins`.
- Backend: `modules/onboarding/**` (baru), `auth.service.js`, `middlewares/auth.middleware.js`, `access.services.js`, `server.js`.
- Frontend: `features/onboarding/JoinDirektoratPage.tsx`, `features/settings/components/JoinPinsTab.tsx`, `services/onboarding.ts`, `hooks/queries/onboarding.ts`, `types/onboarding.ts`, `app/routes.tsx` (`/gabung`), `RequireAccess.tsx`, `App.tsx` (ASRI disembunyikan), `useLoginMutation.ts`.
- Tes: `tests/onboarding.api.js` (`npm run test:onboarding`), `tests/auth.google.test.js` diperbarui.

## Verifikasi
- `npm test` 214/214; `test:api`, `test:flow`, `test:access` 13/13, `test:milestone` 21/21, `test:leak` 49, `test:asri` 70, `test:onboarding` 12/12, `test:browser` lolos.
- `test:regression`: 1 BEDA di langkah 42 (ringkasan proposal) karena field tambahan `total_cair_tahap_1/2`, `total_belum_cair` dari perubahan kartu Statistik Keuangan sebelumnya; nilai lama sama, bukan dari perubahan ini.
- `prisma migrate diff` DB -> schema: hanya index `user_permissions` yang memang di luar Prisma.
- Screenshot manual: halaman Gabung (desktop dan 390px tanpa overflow), tab PIN Direktorat.

## Pembaruan: login hanya Google, PIN Setditjen dan Admin
- Production (`NODE_ENV=production`): `POST /api/login` 403 dan form email/kata sandi disembunyikan (`GET /api/auth/config` mengirim `password_login`). Lokal/tes tetap aktif; override `PASSWORD_LOGIN_ENABLED=true|false`.
- Sasaran PIN: DPPM, DHK, DBTPP, SETDITJEN (unit SEKRETARIAT, pilih tim, ANGGOTA, ubah semua program), ADMIN (unit DITJEN, langsung `isSystemAdmin`, tanpa tim). PIN unik antar sasaran. Tidak ada migration baru.
- Pesan "PIN belum diatur admin" bila belum ada satu pun PIN.
- Tes: `tests/auth.password-gate.test.js`, `test:onboarding` 15/15 (Setditjen, Admin, PIN Admin kembar ditolak).
