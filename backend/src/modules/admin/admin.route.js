// File: admin.route.js
const express = require('express');
const router = express.Router();
const { excelUpload, documentUpload } = require('../../middlewares/upload.middleware');

// Middleware pengaman (sebaiknya dipindah ke file tersendiri, misal: auth.middleware.js)
const { verifyToken, isUpdater } = require('../../middlewares/auth.middleware'); 

const adminController = require('./admin.controller');


// HANYA BISA DIAKSES OLEH ADMIN UPDATER
router.use(verifyToken, isUpdater);

// ROUTES: MASTER DATA
router.get('/stage-masters', adminController.getStageMasters);

// ==========================================
// ROUTES: PROGRAM
// ==========================================
router.post('/programs', adminController.createProgram);
router.patch('/programs/:programId', adminController.updateProgram);
router.delete('/programs/:programId', adminController.archiveProgram);
router.post('/programs/:programId/custom-stage', adminController.addCustomProgramStage);
router.delete('/programs/:programId/custom-stage/:stageScheduleId', adminController.deleteCustomProgramStage);
router.post('/programs/:programId/proposals/upload', excelUpload, adminController.uploadProposals);
router.post('/programs/:programId/stages/:stageId/document', documentUpload, adminController.uploadStageDocument);
router.delete('/programs/:programId/stages/:stageId/document', adminController.deleteStageDocument);
router.put('/programs/:programId/schedules/:scheduleId', adminController.updateProgramSchedule);
router.put('/programs/:programId/stages/:stageMasterId/realisasi', adminController.updateProgramStageRealisasi);
router.put('/programs/:programId/stages/:stageMasterId/revise', adminController.reviseDeadline);
router.put('/programs/:programId/stage', adminController.updateProgramStage);

// ROUTES: DOKUMEN PROGRAM
// Asumsi 'type' adalah string sesuai enum seperti 'RAB', 'JUKNIS', 'KAK'
router.put('/programs/:programId/documents/:type', adminController.upsertProgramDocument);


// ==========================================
// ROUTES: PROPOSAL
// ==========================================
router.delete('/proposals/:proposalId', adminController.archiveProposal);
router.put('/proposals/:proposalId/stage', adminController.updateProposalStage);
router.put('/proposals/bulk-stage', adminController.bulkUpdateProposalStage);

// ROUTES: JADWAL & REALISASI TAHAP PROPOSAL
router.put('/proposals/:proposalId/stages/:stageMasterId/schedule', adminController.setProposalStageSchedule);
router.put('/proposals/:proposalId/stages/:stageMasterId/realisasi', adminController.updateProposalStageRealisasi);


// ==========================================
// ROUTES: PENCAIRAN
// ==========================================
// Asumsi 'tahap' adalah string seperti 'TAHAP_1' atau 'TAHAP_2'
router.put('/proposals/:proposalId/pencairan/:tahap', adminController.updatePencairan);

module.exports = router;