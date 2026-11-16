// File: monitoring.route.js  (dipasang di /api/monitoring oleh server.js)
// Milik Jalur F (Monitoring). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.7.
// Handler masih stub 501 (Jalur F belum dikerjakan). Tahap 3 menambahkan guard router: hanya pengguna
// dengan level monitoring (PIMPINAN Ditjen/Direktorat atau KOORDINATOR) yang boleh memanggil endpoint ini.
// Jalur F tetap wajib menambahkan guard per endpoint (mis. requireUnitAccess untuk /team/:unitId).
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./monitoring.controller');

function requireMonitoringLevel(req, res, next) {
  if (!req.access?.monitoring?.level) {
    return res.status(403).json({ message: 'Akses ditolak. Monitoring hanya untuk pimpinan dan koordinator.' });
  }
  return next();
}

router.use(verifyToken, loadAccess, requireMonitoringLevel);

router.get('/scope', controller.getScope);
router.get('/overview', controller.getOverview);
router.get('/attention/:kind', controller.getAttentionDetail);
router.get('/team/:unitId', controller.getTeam);
router.get('/trend', controller.getTrend);

module.exports = router;
