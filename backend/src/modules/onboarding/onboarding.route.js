// File: onboarding.route.js  (dipasang di /api/onboarding)
// Akun Google yang belum bergabung boleh membuka route ini (lihat JOIN_ALLOWED_PREFIXES di auth.middleware.js).
const express = require('express');
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess, requireSystemAdmin } = require('../../middlewares/access.middleware');
const controller = require('./onboarding.controller');

const router = express.Router();
router.use(verifyToken);

router.get('/options', controller.getOptions);
router.post('/verify', controller.verifyPin);
router.post('/join', controller.join);

// Pengaturan PIN (admin)
router.get('/pins', loadAccess, requireSystemAdmin, controller.listPins);
router.put('/pins/:direktorat', loadAccess, requireSystemAdmin, controller.setPin);

module.exports = router;
