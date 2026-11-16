// File: profile.route.js  (dipasang di /api/me oleh server.js)
// Milik Jalur C (Profil). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.5.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./profile.controller');

router.use(verifyToken, loadAccess);

router.get('/profile', controller.getProfile);
router.patch('/profile', controller.updateProfile);
router.put('/password', controller.changePassword);

module.exports = router;
