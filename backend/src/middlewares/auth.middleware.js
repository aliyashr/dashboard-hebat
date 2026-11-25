const jwt = require('jsonwebtoken');
const { getJwtSecret, getJwtVerifyOptions } = require('../config/auth');
const prisma = require('../config/prisma');
const { requirePermission, ensureAccess } = require('./access.middleware');
const { DIREKTORATS } = require('../config/direktorat');

const OPERATOR_DIREKTORAT = new Set(DIREKTORATS);

/** Endpoint yang tetap boleh dibuka akun Google yang belum memasukkan PIN direktorat. */
const JOIN_ALLOWED_PREFIXES = ['/api/me/access', '/api/onboarding'];
const JOIN_REQUIRED_MESSAGE = 'Akun belum bergabung ke direktorat. Masukkan PIN direktorat terlebih dahulu.';

/**
 * Akun pendingJoin tanpa keanggotaan diblokir (403 JOIN_REQUIRED) dari semua data kecuali JOIN_ALLOWED_PREFIXES.
 * Bila admin sudah memasukkannya ke tim lewat Pengaturan, penanda dibersihkan dan akses normal berlaku.
 */
async function isJoinBlocked(req, userId, user) {
  if (!user.pendingJoin || user.isSystemAdmin) return false;
  const memberships = await prisma.unitMembership.count({ where: { userId } });
  if (memberships > 0) {
    await prisma.user.update({ where: { id: userId }, data: { pendingJoin: false } });
    return false;
  }
  const path = (req.originalUrl || '').split('?')[0];
  return !JOIN_ALLOWED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

// Pesan 403 lama dipertahankan persis (dipakai juga oleh route yang sudah memakai permission).
const MESSAGES = {
  updaterOnly: 'Akses ditolak! Hanya Admin Updater yang diizinkan.',
  updaterOrOperator: 'Akses ditolak! Hanya updater atau operator yang diizinkan.',
  denied: 'Akses ditolak.',
};

/**
 * Verifikasi JWT + cek ulang akun di DB setiap request.
 * `role` boleh null untuk akun baru Risbang Workspace (otorisasi memakai permission).
 * Akun lama: role di token harus sama dengan role di DB, dan OPERATOR harus punya direktorat yang sama.
 */
const verifyToken = (req, res, next) => {
  const authHeader = req.get('authorization');
  const [scheme, token] = authHeader ? authHeader.split(' ') : [];

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Akses ditolak! Token tidak ditemukan.' });
  }

  // 401 = sesi tidak berlaku (frontend akan logout otomatis); 403 = hak akses tidak cukup.
  jwt.verify(token, getJwtSecret(), getJwtVerifyOptions(), (err, decoded) => {
    if (err) {
      return res.status(401).json({ message: 'Token tidak valid atau sudah kedaluwarsa!' });
    }
    if (!decoded?.userId || !('role' in decoded)) {
      return res.status(401).json({ message: 'Token tidak memiliki data pengguna yang valid.' });
    }
    prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { role: true, operatorDirektorat: true, isActive: true, isSystemAdmin: true, pendingJoin: true },
    }).then(async (user) => {
      if (!user?.isActive || (user.role ?? null) !== (decoded.role ?? null)) {
        return res.status(401).json({ message: 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.' });
      }
      if (user.role === 'OPERATOR' && !OPERATOR_DIREKTORAT.has(user.operatorDirektorat)) {
        return res.status(403).json({ message: 'Akun operator tidak memiliki direktorat yang valid.' });
      }
      if (user.role === 'OPERATOR' && decoded.operatorDirektorat !== user.operatorDirektorat) {
        return res.status(401).json({ message: 'Cakupan akun berubah. Silakan login kembali.' });
      }
      if (await isJoinBlocked(req, decoded.userId, user)) {
        return res.status(403).json({ message: JOIN_REQUIRED_MESSAGE, code: 'JOIN_REQUIRED' });
      }
      req.user = {
        id: decoded.userId,
        userId: decoded.userId,
        ...decoded,
        role: user.role ?? null,
        operatorDirektorat: user.operatorDirektorat || null,
      };
      return next();
    }).catch(next);
  });
};

// ---------------------------------------------------------------------------
// Middleware lama, diimplementasikan ulang di atas permission (ARSITEKTUR.md 4.4).
// Untuk akun lama (UPDATER/OPERATOR/SUPERVISOR yang sudah dipetakan) hasilnya identik.
// Route baru sebaiknya memakai requirePermission dari access.middleware secara langsung.
// ---------------------------------------------------------------------------

/** Dulu: role === 'UPDATER'. Kini: punya semua permission ubah program dengan cakupan semua direktorat. */
const UPDATER_PERMISSIONS = ['PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE', 'PROPOSAL_UPLOAD', 'PROPOSAL_STAGE_UPDATE', 'PENCAIRAN_UPDATE'];
const isUpdater = async (req, res, next) => {
  try {
    const access = await ensureAccess(req);
    if (!access) return res.status(401).json({ message: 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.' });
    if (!UPDATER_PERMISSIONS.every((p) => access.perm[p] === 'ALL')) {
      return res.status(403).json({ message: MESSAGES.updaterOnly });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

/** Dulu: role UPDATER atau OPERATOR. Kini: punya kelola program atau update tahapan program. */
const isUpdaterOrOperator = requirePermission(['PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE'], {
  deniedMessage: MESSAGES.updaterOrOperator,
});

/** Dulu: UPDATER lolos; OPERATOR hanya program aktif di direktoratnya (404). */
const requireProgramScope = requirePermission(['PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE'], {
  direktoratFrom: 'program',
  deniedMessage: MESSAGES.denied,
});

/** Dulu: SUPERVISOR atau UPDATER. Kini: KNOWLEDGE_VIEW. */
const isSupervisorOrUpdater = requirePermission('KNOWLEDGE_VIEW', { deniedMessage: MESSAGES.denied });

/** Dulu: semua role lama. Kini: punya cakupan lihat program. */
const isProposalViewer = requirePermission('PROGRAM_VIEW_ANY', { deniedMessage: MESSAGES.denied });

module.exports = {
  MESSAGES,
  verifyToken,
  isUpdater,
  isUpdaterOrOperator,
  requireProgramScope,
  isSupervisorOrUpdater,
  isProposalViewer,
};
