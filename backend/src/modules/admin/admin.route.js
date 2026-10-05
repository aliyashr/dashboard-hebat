// File: admin.route.js
const express = require('express');
const router = express.Router();
const { excelUpload, documentUpload } = require('../../middlewares/upload.middleware');

// Middleware pengaman (sebaiknya dipindah ke file tersendiri, misal: auth.middleware.js)
const {
	verifyToken,
	isUpdater,
	isUpdaterOrOperator,
	requireProgramScope,
} = require('../../middlewares/auth.middleware');

const adminController = require('./admin.controller');


// HANYA BISA DIAKSES OLEH ADMIN UPDATER
router.use(verifyToken);

// ROUTES: MASTER DATA
router.get('/stage-masters', isUpdaterOrOperator, adminController.getStageMasters);

// ==========================================
// ROUTES: PROGRAM
// ==========================================
router.post('/programs', isUpdaterOrOperator, adminController.createProgram);
router.patch('/programs/:programId', isUpdaterOrOperator, requireProgramScope, adminController.updateProgram);
router.delete('/programs/:programId', isUpdaterOrOperator, requireProgramScope, adminController.archiveProgram);
router.post('/programs/:programId/custom-stage', isUpdaterOrOperator, requireProgramScope, adminController.addCustomProgramStage);
router.delete('/programs/:programId/custom-stage/:stageScheduleId', isUpdaterOrOperator, requireProgramScope, adminController.deleteCustomProgramStage);
router.post('/programs/:programId/proposals/upload', isUpdater, requireProgramScope, excelUpload, adminController.uploadProposals);
router.post('/programs/:programId/stages/:stageId/document', isUpdaterOrOperator, requireProgramScope, documentUpload, adminController.uploadStageDocument);
router.delete('/programs/:programId/stages/:stageId/document', isUpdaterOrOperator, requireProgramScope, adminController.deleteStageDocument);
router.put('/programs/:programId/schedules/:scheduleId', isUpdaterOrOperator, requireProgramScope, adminController.updateProgramSchedule);
router.put('/programs/:programId/stages/:stageMasterId/realisasi', isUpdaterOrOperator, requireProgramScope, adminController.updateProgramStageRealisasi);
router.put('/programs/:programId/stages/:stageMasterId/revise', isUpdaterOrOperator, requireProgramScope, adminController.reviseDeadline);
router.put('/programs/:programId/stage', isUpdaterOrOperator, requireProgramScope, adminController.updateProgramStage);

// ROUTES: DOKUMEN PROGRAM
// Asumsi 'type' adalah string sesuai enum seperti 'RAB', 'JUKNIS', 'KAK'
router.put('/programs/:programId/documents/:type', isUpdaterOrOperator, requireProgramScope, adminController.upsertProgramDocument);


// ==========================================
// ROUTES: PROPOSAL
// ==========================================
router.delete('/proposals/bulk-archive', isUpdater, adminController.archiveProposals);
router.delete('/proposals/:proposalId', isUpdater, adminController.archiveProposal);
router.put('/proposals/:proposalId/stage', isUpdater, adminController.updateProposalStage);
router.put('/proposals/bulk-stage', isUpdater, adminController.bulkUpdateProposalStage);

// ROUTES: JADWAL & REALISASI TAHAP PROPOSAL
router.put('/proposals/:proposalId/stages/:stageMasterId/schedule', isUpdater, adminController.setProposalStageSchedule);
router.put('/proposals/:proposalId/stages/:stageMasterId/realisasi', isUpdater, adminController.updateProposalStageRealisasi);


// ==========================================
// ROUTES: PENCAIRAN
// ==========================================
// Asumsi 'tahap' adalah string seperti 'TAHAP_1' atau 'TAHAP_2'
router.put('/proposals/:proposalId/pencairan/:tahap', isUpdater, adminController.updatePencairan);

module.exports = router;