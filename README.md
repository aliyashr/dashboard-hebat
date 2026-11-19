# Risbang Workspace: Dashboard Program Strategis Ditjen Risbang (Kemdiktisaintek)

Satu aplikasi untuk kerja harian Ditjen Risbang:

- **Beranda:** tugas saya, update program jatuh tempo, program yang perlu perhatian, dan aktivitas terbaru.
- **Ruang Kerja:** to-do, milestone, kalender, dan tautan per tim, ditambah ruang **Update Program** per direktorat.
- **Program & Proposal:** tahapan, fase, NCE, dokumen, impor Excel, tahap proposal, dan pencairan.
- **Research Knowledge** dan asisten **ASRI**.
- **Pengaturan:** pengguna, struktur organisasi, izin, audit log, dan setelan aplikasi.

Backend Express 5 (CommonJS) + Prisma 7 (PostgreSQL) sekaligus menyajikan UI React (Vite + TypeScript + TanStack Query) dari `frontend/`. Asisten AI berjalan sebagai layanan Python FastAPI terpisah di `ai_orchestrator/`.

Aturan kerja, peta kepemilikan kode, dan larangan (wajib dibaca sebelum mengubah kode): [CLAUDE.md](CLAUDE.md). Rancangan dan kontrak API: [docs/risbang-workspace/ARSITEKTUR.md](docs/risbang-workspace/ARSITEKTUR.md).

## Menjalankan di lokal

Prasyarat: Node.js 20+ dan PostgreSQL 15+ (migration memakai index `NULLS NOT DISTINCT`; lokal memakai 16). Python 3 hanya bila ingin menjalankan ASRI (`ai_orchestrator/`).

```powershell
Copy-Item .env.example .env   # sesuaikan DATABASE_URL & JWT_SECRET
npm install                    # dependensi backend + prisma generate (schema folder)
npm run db:migrate             # prisma migrate deploy
npm run db:seed                # program contoh + struktur organisasi + akun demo
npm start                      # build frontend bila perlu, lalu server di :5000
```

Buka http://localhost:5000. Untuk pengembangan UI: `npm start` di satu terminal dan `npm run dev:frontend` (Vite :5173, API diproksikan ke :5000) di terminal lain.

> **Jangan** menjalankan `prisma migrate dev`, `prisma db push`, atau `prisma migrate reset`. Database berisi tabel `regulation_embeddings` milik layanan Python di luar schema Prisma, dan perintah tersebut akan menghapus atau me-reset data. Perubahan schema dibuat dengan `prisma migrate diff` lalu diterapkan dengan `npm run db:migrate`.

### Akun demo

| Akun | Kata sandi | Akses |
|---|---|---|
| `admin@gmail.com` · `supervisor@gmail.com` | `admin12345678` · `supervisor123` | Admin: akses penuh, termasuk Monitoring dan Pengaturan |
| `updater@gmail.com` · `pimpinan-setditjen@gmail.com` | `updater123` · `pimpinansetditjen123` | Setditjen: mengubah semua program, melihat ruang kerja ketiga direktorat |
| `dppm@gmail.com` · `pimpinan-dppm@gmail.com` | `dppm12345678` · `pimpinandppm123` | DPPM: ruang kerja DPPM, mengubah program DPPM, melihat program lain |
| `dhk@gmail.com` · `dbtpp@gmail.com` | `dhk123456789` · `dbtpp1234567` | DHK / DBTPP: sama seperti DPPM untuk direktoratnya |

Akses berasal dari **admin** atau **unit utama** pengguna (DPPM, DHK, DBTPP, Setditjen) dan **peran di tim** (Koordinator, Anggota), diatur di menu Pengaturan. Semua pekerjaan dilakukan lewat to-do yang melekat ke milestone di Ruang Kerja; setiap tahap program otomatis menjadi milestone. Penjelasan lengkap: [docs/risbang-workspace/hak-akses.md](docs/risbang-workspace/hak-akses.md).

## Skrip

| Perintah | Fungsi |
|---|---|
| `npm start` / `npm run build` | Jalankan server (build frontend bila perlu) / paksa build ulang frontend |
| `npm run dev:frontend` | Vite dev server dengan hot reload |
| `npm run db:migrate` · `db:seed` · `db:seed:org` | Terapkan migration · seed lengkap · struktur organisasi, akun admin, keanggotaan demo, milestone program (idempoten) |
| `npm test` | Unit test Jest (model akses, aturan milestone, service, Ruang Kerja, Beranda, organisasi) |
| `npm run test:api` · `test:flow` | Smoke test semua route · alur admin dan dashboard (DB nyata) |
| `npm run test:access` | Matriks akses model baru per jenis akun |
| `npm run test:regression` | Skenario mutasi aturan bisnis (tahapan, fase, NCE, dokumen, Excel, pencairan, arsip) dibandingkan dengan acuan Git `7cd9ba7` (wajib SAMA) |
| `npm run test:leak` | Audit kebocoran akses semua endpoint baru dan yang berubah |
| `npm run test:milestone` | Engine milestone: pembentukan otomatis, progres, sinkron tahap, assign, akses |
| `npm run test:browser` | Uji browser headless (Chrome/Edge lokal; `BROWSER_PATH` opsional) |
| `npm run test:ai` | Pengaman Text-to-SQL ASRI (Python) |

Tes yang memakai DB nyata membuat data uji sementara dan menghapusnya kembali.

## Struktur proyek

```
dashboard-hebat/
├── server.js                  Entry point: /api/*, /uploads/* (terproteksi), UI React
├── seed.js                    Data contoh (memanggil backend/src/prisma/seed-org.js)
├── prisma.config.ts           Schema folder: backend/src/prisma/schema
├── backend/src/
│   ├── middlewares/           auth (JWT) + access (permission & keanggotaan unit)
│   ├── modules/<modul>/       route -> controller -> services
│   │   ├── access/            GET /api/me/access, konteks akses
│   │   ├── program/ proposal/ admin/ knowledge/ ai/ auth/   (modul lama)
│   │   ├── workspace/         Ruang Kerja tim             (Jalur A)
│   │   ├── program-queue/     Antrean Update Program       (Jalur B)
│   │   ├── org/ profile/      Pengaturan & Profil          (Jalur C)
│   │   ├── home/              Beranda                      (Jalur E)
│   │   └── monitoring/        Monitoring per unit (hanya baca)  (Jalur F)
│   ├── lib/                   activityLog, notImplemented
│   ├── utils/                 period (Asia/Jakarta), direktoratScope, timeline
│   └── prisma/schema/         schema.prisma, org.prisma, workspace.prisma + migrations/
├── ai_orchestrator/           ASRI (FastAPI). Tabel Risbang Workspace diblokir dari Text-to-SQL
├── tests/                     Jest (*.test.js) + skrip DB nyata (api.*.js, *.browser.js)
├── docs/risbang-workspace/    ARSITEKTUR, wireframe, permintaan lintas jalur, ringkasan per tahap
├── uploads/                   Berkas unggahan (hanya lewat /uploads dengan login & cakupan)
└── frontend/                  React (lihat frontend/STRUKTUR.md)
```

Detail struktur frontend dan panduan menambah fitur: [frontend/STRUKTUR.md](frontend/STRUKTUR.md). Status pengembangan: `docs/risbang-workspace/selesai/` (Tahap 0, Jalur A sampai E, Tahap 3).
