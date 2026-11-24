# =============================================================================
# Image layanan WEB (Railway): Express API + UI React (frontend/dist) dalam satu proses.
# Dibangun dari root repo. Lihat docs/deploy-railway.md.
# =============================================================================
FROM node:22-slim

# openssl dibutuhkan Prisma; ca-certificates untuk koneksi TLS ke Postgres.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 1) Dependensi backend. Schema Prisma disalin dulu karena `postinstall` menjalankan `prisma generate`.
#    Dependensi dev ikut dipasang karena CLI `prisma` (devDependency) dipakai `prisma migrate deploy`
#    pada tahap pre-deploy.
COPY package.json package-lock.json prisma.config.ts ./
COPY backend/src/prisma ./backend/src/prisma
RUN npm ci

# 2) Dependensi frontend (lapisan terpisah agar cache awet bila hanya kode yang berubah).
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN cd frontend && npm ci

# 3) Kode sumber, lalu build UI React. node_modules frontend dihapus setelah build
#    (tidak dipakai saat runtime) supaya image lebih kecil.
COPY . .
RUN cd frontend && npm run build && rm -rf node_modules

# Folder unggahan; di Railway folder ini ditimpa volume persisten (mount path /app/uploads).
RUN mkdir -p /app/uploads

ENV NODE_ENV=production
EXPOSE 5000

# Langsung `node server.js` (bukan `npm start`): `prestart` akan mencoba build ulang frontend
# padahal node_modules frontend sudah dihapus. UI sudah dibangun di langkah 3.
CMD ["node", "server.js"]
