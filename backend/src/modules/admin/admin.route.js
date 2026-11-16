// File: admin.route.js
// Path endpoint TIDAK berubah. Otorisasi memakai permission (ARSITEKTUR.md 4.4); untuk akun lama
// hasilnya identik dengan isUpdater / isUpdaterOrOperator / requireProgramScope sebelumnya
// (dibuktikan oleh tests/access.equivalence.test.js dan tests/api.access-equivalence.js).
const express = require('express');
const router = express.Router();
const { excelUpload, documentUpload } = require('../../middlewares/upload.middleware');
const { verifyToken, MESSAGES } = require('../../middlewares/auth.middleware');
const { loadAccess, requirePermission, requireAnyProgramWrite } = require('../../middlewares/access.middleware');

const adminController = require('./admin.controller');

const PROPOSAL_NOT_FOUND = 'Proposal tidak ditemukan.';

// Kelola program (buat/edit/arsip)
const canManageProgram = requirePermission('PROGRAM_MANAGE', {
  direktoratFrom: 'program',
  deniedMessage: MESSAGES.updaterOrOperator,
});
// Jadwal tahap, NCE, tahap custom, dokumen tahap
const canUpdateProgramStage = requirePermission('PROGRAM_STAGE_UPDATE', {
  direktoratFrom: 'program',
  deniedMessage: MESSAGES.updaterOrOperator,
});
const canUploadProposal = requirePermission('PROPOSAL_UPLOAD', {
  direktoratFrom: 'program',
  deniedMessage: MESSAGES.updaterOnly,
});
// Arsip proposal (ARSITEKTUR.md Q4: PROPOSAL_UPLOAD)
const canArchiveProposal = requirePermission('PROPOSAL_UPLOAD', {
  direktoratFrom: 'proposal',
  deniedMessage: MESSAGES.updaterOnly,
  notFoundMessage: PROPOSAL_NOT_FOUND,
});
const canArchiveProposals = requirePermission('PROPOSAL_UPLOAD', {
  direktoratFrom: 'proposals',
  deniedMessage: MESSAGES.updaterOnly,
  notFoundMessage: PROPOSAL_NOT_FOUND,
});
const canUpdateProposalStage = requirePermission('PROPOSAL_STAGE_UPDATE', {
  direktoratFrom: 'proposal',
  deniedMessage: MESSAGES.updaterOnly,
  notFoundMessage: PROPOSAL_NOT_FOUND,
});
const canBulkUpdateProposalStage = requirePermission('PROPOSAL_STAGE_UPDATE', {
  direktoratFrom: 'proposals',
  deniedMessage: MESSAGES.updaterOnly,
  notFoundMessage: PROPOSAL_NOT_FOUND,
});
const canUpdatePencairan = requirePermission('PENCAIRAN_UPDATE', {
  direktoratFrom: 'proposal',
  deniedMessage: MESSAGES.updaterOnly,
  notFoundMessage: PROPOSAL_NOT_FOUND,
});

router.use(verifyToken, loadAccess);

// ROUTES: MASTER DATA
router.get('/stage-masters', requireAnyProgramWrite({ deniedMessage: MESSAGES.updaterOrOperator }), adminController.getStageMasters);

// ==========================================
// ROUTES: PROGRAM
// ==========================================
router.post('/programs', requirePermission('PROGRAM_MANAGE', { deniedMessage: MESSAGES.updaterOrOperator }), adminController.createProgram);
router.patch('/programs/:programId', canManageProgram, adminController.updateProgram);
router.delete('/programs/:programId', canManageProgram, adminController.archiveProgram);
router.post('/programs/:programId/custom-stage', canUpdateProgramStage, adminController.addCustomProgramStage);
router.delete('/programs/:programId/custom-stage/:stageScheduleId', canUpdateProgramStage, adminController.deleteCustomProgramStage);
router.post('/programs/:programId/proposals/upload', canUploadProposal, excelUpload, adminController.uploadProposals);
router.post('/programs/:programId/stages/:stageId/document', canUpdateProgramStage, documentUpload, adminController.uploadStageDocument);
router.delete('/programs/:programId/stages/:stageId/document', canUpdateProgramStage, adminController.deleteStageDocument);
router.put('/programs/:programId/schedules/:scheduleId', canUpdateProgramStage, adminController.updateProgramSchedule);
router.put('/programs/:programId/stages/:stageMasterId/realisasi', canUpdateProgramStage, adminController.updateProgramStageRealisasi);
router.put('/programs/:programId/stages/:stageMasterId/revise', canUpdateProgramStage, adminController.reviseDeadline);
router.put('/programs/:programId/stage', canUpdateProgramStage, adminController.updateProgramStage);

// ROUTES: DOKUMEN PROGRAM ('type' = RAB | JUKNIS | KAK | LAINNYA)
router.put('/programs/:programId/documents/:type', canUpdateProgramStage, adminController.upsertProgramDocument);

// ==========================================
// ROUTES: PROPOSAL
// ==========================================
router.delete('/proposals/bulk-archive', canArchiveProposals, adminController.archiveProposals);
router.delete('/proposals/:proposalId', canArchiveProposal, adminController.archiveProposal);
router.put('/proposals/:proposalId/stage', canUpdateProposalStage, adminController.updateProposalStage);
router.put('/proposals/bulk-stage', canBulkUpdateProposalStage, adminController.bulkUpdateProposalStage);

// ROUTES: JADWAL & REALISASI TAHAP PROPOSAL
router.put('/proposals/:proposalId/stages/:stageMasterId/schedule', canUpdateProposalStage, adminController.setProposalStageSchedule);
router.put('/proposals/:proposalId/stages/:stageMasterId/realisasi', canUpdateProposalStage, adminController.updateProposalStageRealisasi);

// ==========================================
// ROUTES: PENCAIRAN ('tahap' = TAHAP_1 | TAHAP_2)
// ==========================================
router.put('/proposals/:proposalId/pencairan/:tahap', canUpdatePencairan, adminController.updatePencairan);

module.exports = router;
