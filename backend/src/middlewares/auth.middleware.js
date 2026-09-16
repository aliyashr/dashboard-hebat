const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'RAHASIA_NEGARA_123';

const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Akses ditolak! Token tidak ditemukan.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).json({ message: 'Token tidak valid atau sudah kedaluwarsa!' });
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