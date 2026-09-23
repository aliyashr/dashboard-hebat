const jwt = require('jsonwebtoken');
const { getJwtSecret, getJwtVerifyOptions } = require('../config/auth');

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
    req.user = decoded; 
    next(); 
  });
};

const isUpdater = (req, res, next) => {
  if (req.user.role !== 'UPDATER') {
    return res.status(403).json({ message: 'Akses ditolak! Hanya Admin Updater yang diizinkan.' });
  }
  next();
};

module.exports = { verifyToken, isUpdater };
