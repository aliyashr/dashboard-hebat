// File: home.route.js  (dipasang di /api/home oleh server.js)
// Milik Jalur E (Beranda). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.6.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./home.controller');

router.use(verifyToken, loadAccess);

router.get('/summary', controller.getSummary);
router.get('/my-work', controller.getMyWork);
router.get('/attention', controller.getAttention);
router.get('/activity', controller.getActivity);

module.exports = router;
