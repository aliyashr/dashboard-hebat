// File: home.route.js  (dipasang di /api/home oleh server.js)
// Beranda (redesign-milestone.md D.1). Hanya untuk pengguna login; data dibatasi ke tim pengguna
// (admin: semua tim, filter ?unit_id= untuk unit utama atau tim).
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./home.controller');

router.use(verifyToken, loadAccess);

router.get('/', controller.getHome);
// Notifikasi aktivitas pengguna lain (polling ringan dari frontend).
router.get('/activity', controller.getActivity);

module.exports = router;
