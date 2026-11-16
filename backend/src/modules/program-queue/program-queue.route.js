// File: program-queue.route.js  (dipasang di /api/program-queue oleh server.js)
// Milik Jalur B (Update Program). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.4.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./program-queue.controller');

router.use(verifyToken, loadAccess);

router.get('/summary', controller.getSummary);
router.get('/by-program', controller.getCountsByProgram);
router.get('/:direktorat', controller.getQueue);

module.exports = router;
