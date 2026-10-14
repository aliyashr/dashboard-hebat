const jwt = require('jsonwebtoken');
const { getJwtSecret, getJwtVerifyOptions } = require('../config/auth');
const prisma = require('../config/prisma');

const OPERATOR_DIREKTORAT = new Set(['DPPM', 'DHK', 'DBTPP']);

const verifyToken = (req, res, next) => {
  const authHeader = req.get('authorization');
  const [scheme, token] = authHeader ? authHeader.split(' ') : [];

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Akses ditolak! Token tidak ditemukan.' });
  }

  jwt.verify(token, getJwtSecret(), getJwtVerifyOptions(), (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: 'Token tidak valid atau sudah kedaluwarsa!' });
    }
    if (!decoded?.userId || !decoded?.role) {
      return res.status(403).json({ message: 'Token tidak memiliki data pengguna yang valid.' });
    }
    prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { role: true, operatorDirektorat: true, isActive: true },
    }).then((user) => {
      if (!user?.isActive || user.role !== decoded.role) {
        return res.status(403).json({ message: 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.' });
      }
      if (user.role === 'OPERATOR' && !OPERATOR_DIREKTORAT.has(user.operatorDirektorat)) {
        return res.status(403).json({ message: 'Akun operator tidak memiliki direktorat yang valid.' });
      }
      if (user.role === 'OPERATOR' && decoded.operatorDirektorat !== user.operatorDirektorat) {
        return res.status(403).json({ message: 'Cakupan akun berubah. Silakan login kembali.' });
      }
      req.user = { id: decoded.userId, userId: decoded.userId, ...decoded, operatorDirektorat: user.operatorDirektorat || null };
      return next();
    }).catch(next);
  });
};

const isUpdater = (req, res, next) => {
  if (req.user.role !== 'UPDATER') {
    return res.status(403).json({ message: 'Akses ditolak! Hanya Admin Updater yang diizinkan.' });
  }
  next();
};

const isUpdaterOrOperator = (req, res, next) => {
  if (!['UPDATER', 'OPERATOR'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Akses ditolak! Hanya updater atau operator yang diizinkan.' });
  }
  if (req.user.role === 'OPERATOR' && !OPERATOR_DIREKTORAT.has(req.user.operatorDirektorat)) {
    return res.status(403).json({ message: 'Akun operator tidak memiliki direktorat yang valid.' });
  }
  next();
};

const requireProgramScope = async (req, res, next) => {
  if (req.user.role === 'UPDATER') return next();
  if (req.user.role !== 'OPERATOR' || !OPERATOR_DIREKTORAT.has(req.user.operatorDirektorat)) {
    return res.status(403).json({ message: 'Akses ditolak.' });
  }

  try {
    const program = await prisma.program.findFirst({
      where: {
        id: req.params.programId,
        direktorat: req.user.operatorDirektorat,
        archivedAt: null,
      },
      select: { id: true },
    });
    if (!program) return res.status(404).json({ message: 'Program tidak ditemukan.' });
    return next();
  } catch (error) {
    return next(error);
  }
};

const isSupervisorOrUpdater = (req, res, next) => {
  if (!['SUPERVISOR', 'UPDATER'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Akses ditolak.' });
  }
  next();
};

const isProposalViewer = (req, res, next) => {
  if (!['SUPERVISOR', 'UPDATER', 'OPERATOR'].includes(req.user.role)) {
    return res.status(403).json({ message: 'Akses ditolak.' });
  }
  if (req.user.role === 'OPERATOR' && !OPERATOR_DIREKTORAT.has(req.user.operatorDirektorat)) {
    return res.status(403).json({ message: 'Akun operator tidak memiliki direktorat yang valid.' });
  }
  next();
};

module.exports = { verifyToken, isUpdater, isUpdaterOrOperator, requireProgramScope, isSupervisorOrUpdater, isProposalViewer };
