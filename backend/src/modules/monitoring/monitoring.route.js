// File: monitoring.route.js  (dipasang di /api/monitoring oleh server.js)
// Milik Jalur F (Monitoring). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.7.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./monitoring.controller');

router.use(verifyToken, loadAccess);

router.get('/scope', controller.getScope);
router.get('/overview', controller.getOverview);
router.get('/attention/:kind', controller.getAttentionDetail);
router.get('/team/:unitId', controller.getTeam);
router.get('/trend', controller.getTrend);

module.exports = router;
