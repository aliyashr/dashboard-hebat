// File: home.route.js  (dipasang di /api/home oleh server.js)
// Milik Jalur E (Beranda). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.6.
// Semua endpoint hanya untuk pengguna login. Tidak ada permission tambahan: setiap service membatasi data
// ke cakupan req.access (tugas PIC/pendukung, unit terlihat, programViewScope, izin antrean).
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./home.controller');

router.use(verifyToken, loadAccess);

router.get('/summary', controller.getSummary);
router.get('/my-work', controller.getMyWork);
router.get('/tasks', controller.getTasks);
router.get('/program-updates', controller.getProgramUpdates);
router.get('/attention', controller.getAttention);
router.get('/activity', controller.getActivity);

module.exports = router;
