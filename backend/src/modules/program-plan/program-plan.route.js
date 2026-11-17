// File: program-plan.route.js  (dipasang di /api/program-plan oleh server.js)
// Aturan: ARSITEKTUR.md 5.9.
// Rencana kerja program: Program -> Milestone -> Sub-milestone -> Tugas.
// Guard route memeriksa cakupan + direktorat objek (404 bila di luar cakupan); service memeriksa ulang
// dan menangani aturan kontributor (tugas untuk diri sendiri) dan PIC (status/deskripsi & dokumen).
const express = require('express');
const router = express.Router();
const prisma = require('../../config/prisma');
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess, requirePermission, ensureAccess, direktoratResolvers } = require('../../middlewares/access.middleware');
const { mergeScopes, scopeIncludes, scopeIsEmpty } = require('../access/access.services');
const { documentUpload } = require('../../middlewares/upload.middleware');
const controller = require('./program-plan.controller');

const MANAGE = ['PROGRAM_STAGE_UPDATE', 'PROGRAM_MANAGE'];
const DENIED = 'Anda tidak berwenang mengelola rencana kerja program.';

const activeProgram = { archivedAt: null };
const resolvers = {
  async milestone(req) {
    const row = await prisma.programMilestone.findFirst({
      where: { id: req.params.id, archivedAt: null, program: activeProgram },
      select: { program: { select: { direktorat: true } } },
    });
    return row ? row.program.direktorat : null;
  },
  async subMilestone(req) {
    const row = await prisma.programSubMilestone.findFirst({
      where: { id: req.params.id, archivedAt: null, milestone: { archivedAt: null, program: activeProgram } },
      select: { milestone: { select: { program: { select: { direktorat: true } } } } },
    });
    return row ? row.milestone.program.direktorat : null;
  },
  async task(req) {
    const row = await prisma.programTask.findFirst({
      where: { id: req.params.id, archivedAt: null, subMilestone: { archivedAt: null, milestone: { archivedAt: null, program: activeProgram } } },
      select: { subMilestone: { select: { milestone: { select: { program: { select: { direktorat: true } } } } } } },
    });
    return row ? row.subMilestone.milestone.program.direktorat : null;
  },
};

/**
 * Akses rencana kerja: cakupan lihat program ATAU kontributor direktorat (KOORDINATOR/ANGGOTA di bawahnya).
 * Tanpa keduanya sama sekali -> 403; objek di luar cakupan -> 404. Hak lebih rinci diperiksa service.
 */
function requirePlanAccess(resolve, notFoundMessage) {
  return async (req, res, next) => {
    try {
      const access = await ensureAccess(req);
      if (!access) return res.status(401).json({ message: 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.' });
      const scope = mergeScopes(access.programViewScope, access.programContributeScope || []);
      if (scopeIsEmpty(scope)) return res.status(403).json({ message: 'Akses ditolak.' });
      const direktorat = await resolve(req);
      if (!direktorat || !scopeIncludes(scope, direktorat)) return res.status(404).json({ message: notFoundMessage });
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

const viewProgram = requirePlanAccess(direktoratResolvers.program, 'Program tidak ditemukan.');
const planMilestone = requirePlanAccess(resolvers.milestone, 'Milestone tidak ditemukan.');
const planSubMilestone = requirePlanAccess(resolvers.subMilestone, 'Sub-milestone tidak ditemukan.');
const planTask = requirePlanAccess(resolvers.task, 'Tugas tidak ditemukan.');
const manageProgram = requirePermission(MANAGE, { direktoratFrom: 'program', deniedMessage: DENIED });
const manageMilestone = requirePermission(MANAGE, { direktoratFrom: resolvers.milestone, deniedMessage: DENIED, notFoundMessage: 'Milestone tidak ditemukan.' });

router.use(verifyToken, loadAccess);

// Semua pengguna login: tugas yang ia PIC (program) + tugas Kerja Tim-nya; program tempat ia boleh menambah tugas.
router.get('/my-tasks', controller.getMyTasks);
router.get('/contributable-programs', controller.getContributablePrograms);

router.get('/programs/:programId', viewProgram, controller.getPlan);
router.get('/programs/:programId/assignees', viewProgram, controller.getAssignees);
router.post('/programs/:programId/milestones', manageProgram, controller.createMilestone);

router.patch('/milestones/:id', manageMilestone, controller.updateMilestone);
router.delete('/milestones/:id', manageMilestone, controller.archiveMilestone);
// Sub-milestone & tugas: pengelola, atau kontributor (sub-milestone/tugas buatannya; tugas untuk dirinya sendiri).
router.post('/milestones/:id/sub-milestones', planMilestone, controller.createSubMilestone);

router.patch('/sub-milestones/:id', planSubMilestone, controller.updateSubMilestone);
router.delete('/sub-milestones/:id', planSubMilestone, controller.archiveSubMilestone);
router.post('/sub-milestones/:id/tasks', planSubMilestone, controller.createTask);

// PATCH tugas & dokumen: pengelola program ATAU PIC tugas (diperiksa di service, 404 bila di luar cakupan).
router.patch('/tasks/:id', controller.updateTask);
router.delete('/tasks/:id', planTask, controller.archiveTask);
router.post('/tasks/:id/documents', controller.guardAddDocument, documentUpload, controller.addDocument);
router.delete('/task-documents/:id', controller.archiveDocument);

module.exports = router;
