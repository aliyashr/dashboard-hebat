# Panduan Deploy ke Railway

Panduan ini menjelaskan cara men-deploy Dashboard Risbang (database, backend + frontend, dan chatbot ASRI) ke [Railway](https://railway.com), dari nol sampai bisa dipakai.

## 1. Gambaran arsitektur

Satu project Railway berisi tiga layanan:

| Layanan | Isi | Dibangun dari | Akses |
|---|---|---|---|
| **Postgres** | Database PostgreSQL | Template Railway | Private (hanya dari dalam project) |
| **web** | Express API + UI React dalam satu proses | `Dockerfile` + `railway.json` | Publik (domain `*.up.railway.app`) |
| **asri** | Chatbot ASRI (Python FastAPI) | `deploy/asri.Dockerfile` + `deploy/railway.asri.json` | Private (hanya dipanggil oleh **web**) |

```
Browser ──HTTPS──▶ web (Express + React) ──private network──▶ asri (FastAPI) ──▶ LLM (endpoint eksternal)
                         │                                      │
                         └──────────────▶ Postgres ◀────────────┘
                         │
                         └── volume /app/uploads (berkas unggahan)
```

File konfigurasi yang dipakai (sudah ada di repo):

| File | Fungsi |
|---|---|
| `Dockerfile` | Image **web**: pasang dependensi, `prisma generate`, build UI React, jalankan `node server.js`. |
| `railway.json` | Konfigurasi **web**: build dari `Dockerfile`, migrasi database otomatis sebelum deploy, health check. |
| `deploy/asri.Dockerfile` | Image **asri**: Python 3.12, FastAPI, `uvicorn`. |
| `deploy/railway.asri.json` | Konfigurasi **asri**: build dari `deploy/asri.Dockerfile`, health check `/api/ai/health`. |
| `.dockerignore` | Mencegah `.env`, `node_modules`, `uploads`, dan `.venv` ikut masuk ke image. |

## 2. Persiapan

1. **Akun Railway** yang terhubung ke GitHub. Pastikan Railway diberi akses ke repo `dashboard-hebat`.
2. **Branch yang akan di-deploy** sudah berisi file konfigurasi di atas dan sudah di-push ke GitHub.
3. **Railway CLI** (untuk seed awal dan melihat log):
   ```powershell
   npm install -g @railway/cli
   railway login
   ```
4. **Siapkan `JWT_SECRET`** baru (minimal 32 karakter, jangan pakai yang ada di `.env` lokal):
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
5. **Endpoint LLM untuk ASRI.** Di laptop, ASRI memakai Ollama lokal. Di Railway, Ollama tidak disarankan (lambat di CPU dan butuh RAM besar). Siapkan endpoint LLM yang kompatibel dengan API OpenAI, misalnya server vLLM sendiri. Bila datanya tidak boleh keluar ke penyedia luar negeri, gunakan server LLM milik instansi.

## 3. Langkah deploy

### Langkah 1: Buat project dan database

1. Di dashboard Railway, klik **New Project** → **Deploy PostgreSQL**.
   - Opsional: pakai template **pgvector** bila ingin pencarian regulasi ASRI memakai ekstensi `vector`. Tanpa pgvector, ASRI otomatis memakai fungsi kosinus SQL biasa.
2. Ubah nama layanan menjadi **Postgres** (nama ini dipakai di variabel `${{Postgres.DATABASE_URL}}`).

### Langkah 2: Layanan web (backend + frontend)

1. Di project yang sama, klik **+ Create** → **GitHub Repo** → pilih `dashboard-hebat`.
2. Buka layanan baru itu → **Settings**:
   - **Service Name**: `web`
   - **Source → Branch**: pilih branch yang akan di-deploy (mis. `main` atau `workspace-dev`).
   - **Config-as-code**: biarkan default (`/railway.json` di root terbaca otomatis).
3. Buka tab **Variables**, isi:

   | Variabel | Nilai |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `JWT_SECRET` | nilai acak dari Persiapan nomor 4 |
   | `JWT_EXPIRES_IN` | `1d` |
   | `JWT_ISSUER` | `lpdp-dashboard-api` |
   | `JWT_AUDIENCE` | `lpdp-dashboard-client` |
   | `LOGIN_RATE_LIMIT_WINDOW_MS` | `900000` |
   | `LOGIN_RATE_LIMIT_MAX_ATTEMPTS` | `5` |
   | `AI_SERVICE_HOST` | `${{asri.RAILWAY_PRIVATE_DOMAIN}}` (isi setelah Langkah 3) |
   | `AI_SERVICE_PORT` | `8001` |
   | `CORS_ORIGIN` | domain publik web, mis. `https://web-production-xxxx.up.railway.app` (isi setelah domain dibuat di poin 5) |
   | `GOOGLE_CLIENT_ID` | opsional, Client ID OAuth untuk tombol **Masuk dengan Google** (lihat Langkah 6). Kosongkan bila tidak dipakai. |

   `PORT` tidak perlu diisi; Railway mengisinya otomatis dan `server.js` sudah membacanya.

4. **Volume untuk berkas unggahan.** Tanpa volume, berkas yang diunggah (bukti tahapan, dokumen) hilang setiap kali deploy ulang.
   - Klik kanan layanan `web` → **Attach Volume** → **Mount path**: `/app/uploads`.
5. **Domain publik.** **Settings → Networking → Generate Domain**. Salin domain itu ke variabel `CORS_ORIGIN` (dengan `https://`, tanpa garis miring di akhir).
6. Klik **Deploy**. Urutannya:
   1. Build image dari `Dockerfile` (pasang dependensi, build UI React).
   2. **Pre-deploy**: `npx prisma migrate deploy` menjalankan semua migration di `backend/src/prisma/migrations`.
   3. Start: `node server.js`, lalu health check ke `/login`.

### Langkah 3: Layanan asri (chatbot)

1. Klik **+ Create** → **GitHub Repo** → pilih `dashboard-hebat` lagi (repo yang sama).
2. **Settings**:
   - **Service Name**: `asri` (nama ini dipakai di `${{asri.RAILWAY_PRIVATE_DOMAIN}}`).
   - **Source → Branch**: sama dengan layanan web.
   - **Config-as-code → Railway Config File**: isi `/deploy/railway.asri.json`.
   - **Networking**: jangan buat domain publik. ASRI cukup dipanggil oleh web lewat private network.
3. Tab **Variables**:

   | Variabel | Nilai |
   |---|---|
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `PORT` | `8001` |
   | `VLLM_BASE_URL` | URL endpoint LLM yang kompatibel OpenAI, diakhiri `/v1` |
   | `OPENAI_API_KEY` | API key endpoint LLM (isi `EMPTY` bila server tidak memakai key) |
   | `LLM_MODEL` | nama model di endpoint tersebut, mis. `google/gemma-4-12b-it` |
   | `STRICT_LLM_ONLY` | `true` (Ollama tidak tersedia di Railway, jadi jangan coba fallback) |

4. Opsional: **Attach Volume** dengan mount path `/data` agar memori jangka panjang ASRI tidak hilang saat deploy ulang.
5. Klik **Deploy**. Health check memanggil `/api/ai/health`.
6. Kembali ke layanan **web**, pastikan `AI_SERVICE_HOST` = `${{asri.RAILWAY_PRIVATE_DOMAIN}}`, lalu **Redeploy** web.

### Langkah 4: Isi data awal (sekali saja)

Migration hanya membuat tabel. Akun admin, struktur organisasi, dan tahapan master diisi lewat seed. Jalankan **di dalam container web** agar berkas contoh dari seed tersimpan di volume:

```powershell
cd C:\Users\satur\Documents\Dashboard
railway link          # pilih project dan environment
railway ssh --service web
```

Di dalam shell container:

```sh
npm run db:seed:org   # struktur organisasi, akun admin, tim demo, milestone (aman diulang)
```

Opsional, **hanya untuk demo**: `npm run db:seed` mengisi program dan proposal contoh, dan **menimpa** data contoh yang sudah ada. Jangan jalankan di database yang sudah berisi data asli.

`npm run db:seed` sekaligus menjalankan `db:seed:demo`: 8 program tambahan (APBN, tahap custom, NCE, terlambat, selesai, terarsip), proposal di keenam tahap dengan semua status pencairan, milestone dan to-do ruang kerja, tautan, dan log aktivitas. Akun demo tetap lima akun di README.md (tidak ada akun tambahan). `npm run db:seed:demo` bisa dijalankan ulang sendiri untuk mengembalikan data demo ke kondisi awal.

Di Railway login email/kata sandi **dimatikan** (`NODE_ENV=production`), jadi akun demo seed tidak bisa dipakai untuk masuk. Semua orang masuk lewat Google lalu PIN (Langkah 6). Karena belum ada admin yang bisa membuka Pengaturan, isi PIN pertama kali dari container yang sama:

```sh
node -e "const s=require('./backend/src/modules/onboarding/onboarding.services');const p=require('./backend/src/config/prisma');(async()=>{for(const[d,pin]of[['DPPM','19528'],['DHK','46373'],['DBTPP','78434'],['SETDITJEN','94156'],['ADMIN','90170']])await s.setPin(null,d,{pin});console.log('PIN tersimpan');await p.\$disconnect()})()"
```

Lalu masuk dengan Google dan gunakan PIN Admin untuk menjadi Administrator.

### Langkah 5: Cek hasil deploy

- [ ] Buka domain web → halaman login tampil.
- [ ] Login sebagai admin berhasil.
- [ ] Beranda, Program & Proposal, dan Ruang Kerja memuat data.
- [ ] Unggah berkas bukti di satu tahapan, **Redeploy** web, lalu pastikan berkasnya masih bisa diunduh (volume bekerja).
- [ ] Buka ASRI di pojok kanan bawah dan ajukan satu pertanyaan.

### Langkah 6: Login dengan Google dan PIN

Di Railway **satu-satunya cara masuk adalah Google** (login email/kata sandi mati karena `NODE_ENV=production`; nyalakan hanya bila perlu dengan variabel `PASSWORD_LOGIN_ENABLED=true`):
- **Email sudah terdaftar** (sudah pernah bergabung): langsung masuk.
- **Email baru**: akun dibuat otomatis, lalu halaman **Bergabung**: isi nama dan **PIN**. Unit dikenali dari PIN: PIN DPPM/DHK/DBTPP/Setditjen -> pilih tim, menjadi Anggota; PIN Admin -> langsung Administrator. PIN hanya diminta sekali. Sebelum bergabung, akun itu tidak bisa membuka data apa pun.
- PIN diatur admin di **Pengaturan > PIN Bergabung** (tepat 5 digit, berbeda untuk tiap unit). PIN pertama diisi dari container (Langkah 4). Lima kali PIN salah mengunci akun selama 15 menit.

1. Buka [Google Cloud Console](https://console.cloud.google.com), buat atau pilih project.
2. **APIs & Services → OAuth consent screen**:
   - **User type**: **External**, atau **Internal** bila hanya akun Google Workspace instansi yang boleh masuk.
   - Isi nama aplikasi dan email dukungan. **Scopes** cukup `openid`, `email`, `profile`.
   - Selama status aplikasi masih **Testing**, hanya email yang dimasukkan di **Test users** yang bisa masuk. Klik **Publish app** agar semua akun bisa (scope di atas tidak perlu verifikasi Google).
3. **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - **Application type**: **Web application**.
   - **Authorized JavaScript origins**: domain web Railway (mis. `https://web-production-xxxx.up.railway.app`), ditambah `http://localhost:5173` dan `http://localhost:5000` untuk pengembangan lokal.
   - **Authorized redirect URIs**: kosongkan (tombol memakai mode popup).
4. Salin **Client ID** (`xxxx.apps.googleusercontent.com`) ke variabel `GOOGLE_CLIENT_ID` layanan **web**, lalu **Deploy**. Client Secret tidak dipakai.
5. Buka halaman login; tombol **Masuk dengan Google** muncul di bawah formulir. Untuk lokal, isi `GOOGLE_CLIENT_ID` yang sama di `.env` lalu restart server.
6. Masuk dengan Google, gabung memakai PIN Admin, lalu buka **Pengaturan > PIN Bergabung** bila ingin mengganti PIN. Bagikan PIN ke pegawai masing-masing unit.

## 4. Update aplikasi

Setiap `git push` ke branch yang dipilih otomatis memicu build dan deploy ulang kedua layanan. Migration baru (bila ada) dijalankan otomatis oleh pre-deploy web sebelum server baru menyala; bila migration gagal, versi lama tetap berjalan.

## 5. Larangan

- **Jangan** menjalankan `prisma migrate dev`, `prisma db push`, atau `prisma migrate reset` ke database Railway. Database berisi tabel `regulation_embeddings` milik ASRI di luar schema Prisma, dan perintah itu bisa menghapus atau me-reset data. Migration baru hanya lewat koordinasi Tahap 0 (lihat `CLAUDE.md` bagian 5).
- **Jangan** menyimpan `.env` lokal ke repo. Semua rahasia diisi di tab Variables Railway.

## 6. Mengatasi masalah

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Deploy web gagal dengan pesan `JWT_SECRET wajib diisi dan minimal 32 karakter.` | `JWT_SECRET` kosong atau terlalu pendek | Isi ulang dengan nilai dari Persiapan nomor 4. |
| Pre-deploy gagal di `prisma migrate deploy` | `DATABASE_URL` salah atau Postgres belum siap | Pastikan nilainya `${{Postgres.DATABASE_URL}}` dan layanan Postgres berstatus aktif, lalu Redeploy. |
| Login email ditolak: "Login dengan email dan kata sandi dinonaktifkan" | Memang dimatikan di production | Masuk dengan Google. Untuk sementara bisa diaktifkan dengan `PASSWORD_LOGIN_ENABLED=true`. |
| Halaman Bergabung: "PIN belum diatur admin" | Belum ada PIN di database Railway | Jalankan perintah isi PIN di Langkah 4. |
| Login gagal dengan pesan `Origin tidak diizinkan oleh CORS.` | `CORS_ORIGIN` belum diisi domain web | Isi `CORS_ORIGIN` dengan domain web (pakai `https://`), Redeploy. |
| Berkas unggahan hilang setelah deploy | Volume belum dipasang | Pasang volume di `/app/uploads` (Langkah 2 poin 4). |
| ASRI menjawab error / tidak merespons | `AI_SERVICE_HOST` salah, layanan asri mati, atau endpoint LLM tidak terjangkau | Cek log asri (`railway logs --service asri`), pastikan `AI_SERVICE_HOST` = `${{asri.RAILWAY_PRIVATE_DOMAIN}}` dan `AI_SERVICE_PORT` = `8001`, dan `VLLM_BASE_URL` bisa diakses dari internet. |
| Tombol Google tidak muncul | `GOOGLE_CLIENT_ID` kosong | Isi variabelnya, Redeploy web. |
| Popup Google menampilkan `Error 400: origin_mismatch` / `The given origin is not allowed` | Domain belum ada di **Authorized JavaScript origins** | Tambahkan domain persis (dengan `https://`, tanpa garis miring akhir). Perubahan di Google bisa butuh beberapa menit. |
| Halaman Gabung: direktorat tidak bisa dipilih ("PIN belum diaktifkan admin") | PIN direktorat itu belum diisi | Admin mengisi PIN di Pengaturan > PIN Direktorat. |
| Halaman Gabung: "Terlalu banyak PIN salah" | 5 PIN salah dalam 15 menit | Tunggu 15 menit atau minta PIN yang benar ke admin. |
| Login Google: "Akun ini dinonaktifkan admin" | Akun dinonaktifkan di Pengaturan | Admin mengaktifkan kembali akun itu. |
| Build asri gagal | Dependensi Python | Lihat log build; daftar paket ada di `ai_orchestrator/requirements.txt` ditambah `openai` dan `numpy` di `deploy/asri.Dockerfile`. |

Melihat log dari terminal:

```powershell
railway logs --service web
railway logs --service asri
```

## 7. Catatan

- Kedua Dockerfile belum diuji build di komputer lokal (Docker Desktop tidak berjalan saat file dibuat). Build pertama di Railway sekaligus menjadi uji; periksa log build bila gagal.
- `ai_orchestrator/requirements.txt` belum mencantumkan `openai` dan `numpy` yang dipakai kode ASRI. Untuk sementara keduanya dipasang di `deploy/asri.Dockerfile`; sebaiknya ditambahkan ke `requirements.txt` lewat koordinasi Tahap 0 (folder `ai_orchestrator` termasuk file beku).
- `docker-compose.yml` di root hanya untuk database lokal dan tidak dipakai Railway.
