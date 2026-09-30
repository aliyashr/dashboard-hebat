// File: proposal.route.js
const express = require('express');
const router = express.Router();
const proposalController = require('./proposal.controller');
const { verifyToken, isSupervisorOrUpdater } = require('../../middlewares/auth.middleware');

// Seluruh data proposal (nama peneliti, dana, pencairan) hanya untuk pengguna login.
router.use(verifyToken, isSupervisorOrUpdater);

// ==========================================
// ROUTES: PROPOSAL DASHBOARD (MODUL 2)
// ==========================================

// 1. GET /api/proposals/summary - Statistik dashboard atas (reaktif terhadap query filter)
router.get('/summary', proposalController.getSummary);
router.get('/filters', proposalController.getFilterOptions);

// 2. GET /api/proposals - Direktori tabel proposal dengan paginasi & filter dinamis
router.get('/', proposalController.getProposalsList);
router.get('/list', proposalController.getProposalsList); // Alias untuk fleksibilitas

// 3. GET /api/proposals/:id/detail - Detail tunggal proposal & status tahapan
router.get('/:id/detail', proposalController.getProposalDetail);

module.exports = router;

