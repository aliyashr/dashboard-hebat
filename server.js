process.on('exit', (code) => console.log('>>> PROCESS EXIT, code:', code));
process.on('unhandledRejection', (err) => console.error('>>> UNHANDLED REJECTION:', err));
process.on('uncaughtException', (err) => console.error('>>> UNCAUGHT EXCEPTION:', err));

require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { assertAuthConfiguration } = require('./backend/src/config/auth');
const { verifyToken } = require('./backend/src/middlewares/auth.middleware');
const { loadAccess } = require('./backend/src/middlewares/access.middleware');
const { scopeIncludes } = require('./backend/src/modules/access/access.services');
const prisma = require('./backend/src/config/prisma');
const { canDownloadTaskDocument } = require('./backend/src/modules/program-plan/program-plan.services');

assertAuthConfiguration();

// Lokasi aset
const FRONTEND_DIST = path.join(__dirname, 'frontend', 'dist'); // hasil `npm run build` React
const UPLOAD_DIR = path.join(__dirname, 'uploads'); // berkas unggahan updater + contoh dari seed

const app = express();
app.set('trust proxy', 1);

// --- CORS -------------------------------------------------------------------
// Origin di CORS_ORIGIN diizinkan (mis. Vite dev server :5173). Permintaan dari
// origin yang sama dengan server (UI React yang disajikan Express) selalu diizinkan.
const allowedOrigins = (process.env.CORS_ORIGIN || 'https://golden-sawine-cced66.netlify.app/login')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const sameOrigin = origin && origin === `${req.protocol}://${req.get('host')}`;
    if (!origin || sameOrigin || allowedOrigins.includes(origin)) {
      return callback(null, { origin: true });
    }
    const err = new Error('Origin tidak diizinkan oleh CORS.');
    err.statusCode = 403;
    return callback(err);
  }),
);
app.use(express.json());

// --- API ----------------------------------------------------------------------
app.use('/api', require('./backend/src/modules/auth/auth.route'));
app.use('/api/admin', require('./backend/src/modules/admin/admin.route'));
app.use('/api/programs', require('./backend/src/modules/program/program.route'));
app.use('/api/proposals', require('./backend/src/modules/proposal/proposal.route'));
app.use('/api/knowledge', require('./backend/src/modules/knowledge/knowledge.route'));
app.use('/api/ai', require('./backend/src/modules/ai/ai.route'));
// --- Risbang Workspace (Tahap 0; ARSITEKTUR.md bagian 5) ---------------------------
app.use('/api/me', require('./backend/src/modules/access/access.route')); // GET /api/me/access
app.use('/api/me', require('./backend/src/modules/profile/profile.route')); // Jalur C: /profile, /password
app.use('/api/workspace', require('./backend/src/modules/workspace/workspace.route')); // Jalur A
app.use('/api/program-queue', require('./backend/src/modules/program-queue/program-queue.route')); // Jalur B
app.use('/api/org', require('./backend/src/modules/org/org.route')); // Jalur C
app.use('/api/app-info', require('./backend/src/modules/org/app-info.route')); // publik: identitas aplikasi (Pengaturan > Aplikasi)
app.use('/api/home', require('./backend/src/modules/home/home.route')); // Jalur E
app.use('/api/monitoring', require('./backend/src/modules/monitoring/monitoring.route')); // Jalur F
app.use('/api/program-plan', require('./backend/src/modules/program-plan/program-plan.route')); // Rencana kerja program
app.use('/api', (req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));

// --- Berkas unggahan ----------------------------------------------------------
// Wajib login; hanya untuk program di dalam cakupan lihat program pengguna
// (akun lama: OPERATOR hanya direktoratnya, SUPERVISOR/UPDATER semua).
// Dokumen tahap: hanya setelah tahap selesai. Dokumen program: cukup dalam cakupan lihat program.
app.use('/uploads', verifyToken, loadAccess, async (req, res, next) => {
  const fileName = path.basename(req.path);
  if (!fileName || fileName === '.' || fileName === '..') {
    return res.status(404).json({ message: 'Berkas tidak ditemukan' });
  }

  try {
    const fileUrl = `/uploads/${fileName}`;
    const document = await prisma.stageDocument.findFirst({
      where: { fileUrl },
      select: {
        stageSchedule: { select: { actualEnd: true, program: { select: { direktorat: true } } } },
      },
    });
    if (!document) {
      // Tahap 3 (permintaan Jalur D): dokumen program (KAK/RAB/Juknis) yang tidak terikat dokumen tahap.
      // Aturan dokumen tahap di bawah tidak berubah; berkas yang juga dokumen tahap tetap mengikuti aturan tahap.
      const programDocuments = await prisma.programDocument.findMany({
        where: { fileUrl },
        select: { program: { select: { direktorat: true } } },
      });
      if (programDocuments.some((doc) => scopeIncludes(req.access.programViewScope, doc.program?.direktorat))) {
        return next();
      }
      if (programDocuments.length) return res.status(404).json({ message: 'Berkas tidak ditemukan' });
      // Dokumen pendukung tugas rencana kerja program: cakupan lihat program atau PIC tugas.
      const taskDocumentAllowed = await canDownloadTaskDocument(fileUrl, req.access);
      if (taskDocumentAllowed === true) return next();
      if (taskDocumentAllowed === false) return res.status(404).json({ message: 'Berkas tidak ditemukan' });
    }
    if (!document?.stageSchedule?.actualEnd) {
      return res.status(404).json({ message: 'Berkas tidak tersedia sebelum tahapan selesai.' });
    }
    if (!scopeIncludes(req.access.programViewScope, document.stageSchedule.program?.direktorat)) {
      return res.status(404).json({ message: 'Berkas tidak ditemukan' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
});
app.use('/uploads', express.static(UPLOAD_DIR));
app.use('/uploads', (req, res) => res.status(404).json({ message: 'Berkas tidak ditemukan' }));

// --- Frontend React (SPA) -------------------------------------------------------
const indexHtml = path.join(FRONTEND_DIST, 'index.html');
app.use(express.static(FRONTEND_DIST, { index: false, maxAge: '1h' }));
app.use((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(404).json({ message: 'Endpoint tidak ditemukan' });
  }
  // Berkas statis (.js, .css, .png, ...) yang tidak ada -> 404, bukan index.html
  if (path.extname(req.path)) {
    return res.status(404).type('text/plain').send('Berkas tidak ditemukan');
  }
  if (!fs.existsSync(indexHtml)) {
    return res
      .status(503)
      .type('text/plain')
      .send('Frontend belum di-build. Jalankan "npm run build" (atau "npm start") di folder induk.');
  }
  // Semua rute non-API (/login, /programs, /admin, ...) ditangani React Router
  res.set('Cache-Control', 'no-cache');
  return res.sendFile(indexHtml);
});

// --- Penanganan error umum (mis. CORS ditolak, JSON body rusak) ------------------
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.statusCode || err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Terjadi kesalahan internal' : err.message });
});

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`running server ${PORT} (API + UI React)`);
  });
}

module.exports = app;
