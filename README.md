# Dashboard Program Strategis Penelitian Ditjen Risbang (Kemdiktisaintek)

Backend Express + Prisma (PostgreSQL) yang sekaligus menyajikan UI React dari folder `frontend/`. Cukup satu perintah `npm start` di folder induk untuk menjalankan API dan UI.

## Menjalankan di Lokal

Prasyarat: Node.js 20+ dan PostgreSQL yang berjalan.

```powershell
# 1. Masuk ke folder induk proyek
cd dashboard-hebat-main

# 2. Siapkan environment (lalu sesuaikan DATABASE_URL & JWT_SECRET)
Copy-Item .env.example .env

# 3. Pasang dependensi backend
npm install

# 4. Siapkan database
npm run db:migrate
npm run db:seed

# 5. Jalankan (otomatis memasang dependensi & build frontend bila perlu)
npm start
```

Buka http://localhost:5000. Akun demo: `updater@lpdp.go.id` / `updater123` dan `supervisor@lpdp.go.id` / `supervisor123`.

## Cara Kerja `npm start`

1. `prestart` menjalankan `scripts/build-frontend.js`:
   - memasang `frontend/node_modules` jika belum ada;
   - membangun `frontend/dist` jika belum ada atau ada file sumber frontend yang lebih baru.
2. `server.js` menyajikan `/api/*`, `/uploads/*`, dan file hasil build React. Rute lain (misalnya `/programs`) diarahkan ke `index.html` agar React Router bekerja.

## Skrip

| Perintah | Fungsi |
| --- | --- |
| `npm start` | Build frontend bila perlu, lalu jalankan server di port 5000 |
| `npm run build` | Paksa build ulang frontend |
| `npm run dev:frontend` | Server pengembangan Vite (hot reload) di http://localhost:5173, API diproksikan ke port 5000 |
| `npm run db:migrate` / `npm run db:seed` | Terapkan migrasi / isi data awal |
| `npm test` | Unit test backend (Jest) |
| `npm run test:api` / `npm run test:flow` | Uji API dan alur dashboard terhadap database nyata |

Untuk pengembangan UI: jalankan `npm start` di satu terminal, lalu `npm run dev:frontend` di terminal lain.

## Struktur Proyek

```
dashboard-hebat-main/
├── server.js            Entry point: API + UI React
├── app.js
├── backend/src/         Routes, controllers, services, middleware
│   └── prisma/          Skema & migrasi database
├── seed.js              Data awal
├── scripts/             build-frontend.js
├── tests/               Uji API & alur
├── uploads/             Berkas unggahan (dibuat otomatis)
└── frontend/            Aplikasi React (lihat frontend/STRUKTUR.md)
```

Detail struktur komponen React dan panduan maintenance ada di [frontend/STRUKTUR.md](frontend/STRUKTUR.md).
