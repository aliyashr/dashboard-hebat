// File: admin.route.js
const express = require('express');
const router = express.Router();
const multer = require('multer');

// Middleware pengaman yang kamu buat di server.js (sebaiknya dipindah ke file tersendiri, misal: auth.middleware.js)
const { verifyToken, isUpdater } = require('../../middlewares/auth.middleware'); 

const adminController = require('./admin.controller');

// Konfigurasi Multer (Menyimpan file sementara di memori agar buffer bisa dibaca xlsx)
const upload = multer({ storage: multer.memoryStorage() });

// Semua route di bawah ini diamankan, HANYA BISA DIAKSES OLEH ADMIN UPDATER
router.use(verifyToken, isUpdater);

// ROUTES: PROGRAM
router.post('/programs', adminController.createProgram);
router.post('/programs/:programId/proposals/upload', upload.single('file'), adminController.uploadProposals);
router.put('/programs/:programId/stages/:stageMasterId/realisasi', adminController.updateProgramStageRealisasi);
router.put('/programs/:programId/stages/:stageMasterId/revise', adminController.reviseDeadline);

// ROUTES: PROPOSAL
router.put('/proposals/:proposalId/stage', adminController.updateProposalStage);
router.put('/proposals/bulk-stage', adminController.bulkUpdateProposalStage);

// ROUTES: PENCAIRAN
// Asumsi 'tahap' adalah string seperti 'TAHAP_1' atau 'TAHAP_2'
router.put('/proposals/:proposalId/pencairan/:tahap', adminController.updatePencairan);

module.exports = router;