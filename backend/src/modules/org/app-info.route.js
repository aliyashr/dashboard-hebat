// File: app-info.route.js  (dipasang di /api/app-info oleh server.js)
// Publik (tanpa login): hanya kunci pengaturan `app.*` (nama aplikasi, deskripsi, instansi, alamat)
// yang diatur admin di Pengaturan > Aplikasi. Dipakai judul tab browser dan footer.
const express = require('express');
const router = express.Router();
const controller = require('./org.controller');

router.get('/', controller.getAppInfo);

module.exports = router;
