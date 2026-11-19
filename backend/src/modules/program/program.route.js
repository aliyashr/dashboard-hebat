// File: program.route.js
const express = require('express');
const router = express.Router();
const programController = require('./program.controller');
const { verifyToken, MESSAGES } = require('../../middlewares/auth.middleware');
const { loadAccess, requirePermission } = require('../../middlewares/access.middleware');

// Semua pengguna dengan cakupan lihat program (permission program apa pun atau PIMPINAN).
// Data difilter ke cakupan direktorat pengguna di controller (programViewFilter).
router.use(verifyToken, loadAccess, requirePermission('PROGRAM_VIEW_ANY', { deniedMessage: MESSAGES.denied }));

// ROUTES: PROGRAM DASHBOARD (MODUL 1)

// 1. GET /api/programs/summary - Ringkasan metrik dashboard, grafik direktorat & realisasi
router.get('/summary', programController.getSummary);

// 2. GET /api/programs - Daftar direktori program tabel bawah (?search, ?direktorat, ?status, ?sumber_dana)
router.get('/', programController.getProgramsList);
router.get('/list', programController.getProgramsList); // Alias untuk kompatibilitas

// 3. GET /api/programs/:id/detail - Informasi dasar & total proposal
router.get('/:id/detail', programController.getProgramDetail);

// 4. GET /api/programs/:id/stages - Timeline vertikal tahapan & lampiran dokumen stage
router.get('/:id/stages', programController.getProgramStages);
router.get('/:id/documents', programController.getProgramDocuments);
router.get('/:id/history', programController.getProgramHistory);
// Info milestone per tahap (redesign-milestone.md D.3): progres, jumlah to-do, tautan ke ruang kerja.
router.get('/:id/milestones', programController.getProgramMilestones);

module.exports = router;
