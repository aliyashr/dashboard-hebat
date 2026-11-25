# Login dengan Google (24 November 2026)

Dikerjakan atas persetujuan pemilik Tahap 0 (menyentuh `modules/auth/**` dan `features/auth/**`).

## Ringkasan
- Tombol **Masuk dengan Google** (Google Identity Services, mode popup) di halaman login, tampil hanya bila `GOOGLE_CLIENT_ID` diisi.
- Tidak ada dependensi baru: skrip GIS dimuat dari `accounts.google.com`; ID token diverifikasi di backend dengan JWKS Google + `crypto` + `jsonwebtoken`.
- Hanya akun yang sudah ada (email sama) dan aktif yang bisa masuk; tidak ada pendaftaran otomatis karena hak akses ditentukan keanggotaan tim. JWT yang diterbitkan sama dengan login password.
- Tidak ada migration atau perubahan schema.

## Kontrak
- `GET /api/auth/config` (publik) -> `{ data: { google_client_id: string | null } }`
- `POST /api/auth/google` body `{ credential }` -> sama dengan `POST /api/login` (`{ message, token, user }`).
  - 400 token kosong; 401 token tidak sah/kedaluwarsa/email belum terverifikasi; 403 akun belum terdaftar/nonaktif; 503 `GOOGLE_CLIENT_ID` kosong atau Google tidak terjangkau.
  - Memakai `loginRateLimit` (kunci per IP).

## Berkas
- Backend: `modules/auth/google.verify.js` (baru), `auth.service.js` (`issueSession`, `loginWithGoogle`), `auth.controller.js`, `auth.route.js`.
- Frontend: `features/auth/components/GoogleSignInButton.tsx` (baru), `LoginForm.tsx`, `useLoginMutation.ts` (`useGoogleLoginMutation`, `useAuthConfig`).
- Tes: `tests/auth.google.test.js` (kunci RSA uji: token sah, audience/issuer/kunci/kid salah, kedaluwarsa, email belum terverifikasi, HS256, akun tidak terdaftar/nonaktif).
- Dokumen: `.env.example`, `docs/deploy-railway.md` Langkah 6.

## Verifikasi
- `npm test` 213/213, `npm run test:api` dan `npm run test:flow` lolos.
- `cd frontend && npx tsc --noEmit -p . && npm run build` lolos.
- Uji manual endpoint di server sementara: config, token tidak sah (401), token kosong (400), login password tetap berhasil.
- Belum diuji dengan akun Google sungguhan (butuh Client ID dari Google Cloud Console).
