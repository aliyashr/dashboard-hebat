// File: monitoring.route.js  (dipasang di /api/monitoring oleh server.js)
// Milik Jalur F (Monitoring). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.7.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./monitoring.controller');
const { assertMonitoring } = require('./monitoring.services');

router.use(verifyToken, loadAccess);
router.use((req, res, next) => {
  try { assertMonitoring(req.access); next(); } catch (error) { next(error); }
});

router.get('/scope', controller.getScope);
router.get('/overview', controller.getOverview);
router.get('/attention/:kind', controller.getAttentionDetail);
router.get('/team/:unitId', controller.getTeam);
router.get('/trend', controller.getTrend);

module.exports = router;
