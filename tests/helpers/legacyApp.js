// Acuan independen sebelum Tahap 0. Jangan mengganti ref ini dengan HEAD terkini.
// Snapshot asli tmp/access-baseline.json tidak tersedia lagi. Karena itu server
// pembanding dibangun ulang dari Git, ditambah prasyarat keamanan yang sudah
// tercatat di ARSITEKTUR.md 1.1 (401 sesi, arsip knowledge, proteksi /uploads).
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');

const LEGACY_REF = '7cd9ba7';
const ROOT = path.resolve(__dirname, '../..');

function createLegacyApp() {
  const snapshot = path.join(ROOT, 'tmp', `access-legacy-${LEGACY_REF}`);
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', LEGACY_REF, 'backend/src'], {
    cwd: ROOT, encoding: 'utf8', windowsHide: true,
  }).trim().split('\n').filter((file) => file.endsWith('.js') && !file.endsWith('/test.js') && !file.endsWith('.test.js'));
  for (const file of files) {
    let source = execFileSync('git', ['show', `${LEGACY_REF}:${file}`], {
      cwd: ROOT, encoding: 'utf8', windowsHide: true,
    });
    if (file.endsWith('/auth.middleware.js')) {
      for (const message of [
        'Token tidak valid atau sudah kedaluwarsa!',
        'Token tidak memiliki data pengguna yang valid.',
        'Akun tidak aktif atau hak akses berubah. Silakan login kembali.',
        'Cakupan akun berubah. Silakan login kembali.',
      ]) {
        source = source.replace(`res.status(403).json({ message: '${message}' })`,
          `res.status(401).json({ message: '${message}' })`);
      }
    }
    if (file.endsWith('/upload.middleware.js')) {
      // Snapshot berada di tmp/; arahkan folder unggahan ke uploads/ repo seperti saat versi lama berjalan.
      source = source.replace("path.resolve(__dirname, '../../../uploads')", JSON.stringify(path.join(ROOT, 'uploads')));
    }
    if (file.endsWith('/knowledge.services.js')) {
      source = source.replace('const where = {};',
        'const where = { archivedAt: null, program: { archivedAt: null } };');
    }
    const target = path.join(snapshot, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, source);
  }
  const fromSnapshot = (file) => require(path.join(snapshot, 'backend/src', file));
  const prisma = fromSnapshot('config/prisma.js');
  const { verifyToken } = fromSnapshot('middlewares/auth.middleware.js');
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  for (const [prefix, domain] of [
    ['/api', 'auth'], ['/api/admin', 'admin'], ['/api/programs', 'program'],
    ['/api/proposals', 'proposal'], ['/api/knowledge', 'knowledge'], ['/api/ai', 'ai'],
  ]) {
    app.use(prefix, fromSnapshot(`modules/${domain}/${domain}.route.js`));
  }
  app.use('/uploads', verifyToken, async (req, res, next) => {
    try {
      const fileName = path.basename(req.path);
      const document = await prisma.stageDocument.findFirst({
        where: { fileUrl: `/uploads/${fileName}` },
        select: { stageSchedule: { select: { actualEnd: true, program: { select: { direktorat: true } } } } },
      });
      if (!document?.stageSchedule?.actualEnd) {
        return res.status(404).json({ message: 'Berkas tidak tersedia sebelum tahapan selesai.' });
      }
      if (req.user.role === 'OPERATOR' && document.stageSchedule.program.direktorat !== req.user.operatorDirektorat) {
        return res.status(404).json({ message: 'Berkas tidak ditemukan' });
      }
      return next();
    } catch (error) { return next(error); }
  });
  app.use('/uploads', express.static(path.join(ROOT, 'uploads')));
  app.use((req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));
  app.use((error, req, res, next) => {
    const status = error.statusCode || error.status || 500;
    res.status(status).json({ message: status >= 500 ? 'Terjadi kesalahan internal' : error.message });
  });
  return { app, prisma, ref: LEGACY_REF, snapshot, root: ROOT };
}

module.exports = { createLegacyApp, LEGACY_REF };
