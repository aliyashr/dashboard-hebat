// File: workspace.route.js  (dipasang di /api/workspace oleh server.js)
// Milik Jalur A (Kerja Tim). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.3.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess, requireUnitAccess, requireSystemAdmin } = require('../../middlewares/access.middleware');
const prisma = require('../../config/prisma');
const controller = require('./workspace.controller');

router.use(verifyToken, loadAccess);

router.get('/units', controller.listUnits);
// Ruang Kerja bertingkat: unit utama -> tim -> halaman tim (akses dicek di service, tidak terlihat = 404).
router.get('/main-units', controller.listMainUnits);
router.get('/main-units/:unitId/teams', controller.listTeams);
// Data disaring ke access.visibleUnitIds di service (sama dengan /units).
router.get('/upcoming-milestones', controller.listUpcomingMilestones);
const viewUnit = requireUnitAccess('view');
const memberUnit = requireUnitAccess('member');
// Milestone: hanya Koordinator unit (dan admin, lewat editableUnitIds di konteks akses). Modul terpisah dari To-do.
const coordinatorUnit = requireUnitAccess('edit');
// To-do dan milestone: akses dicek di service (to-do program bisa tanpa tim, milestone program tanpa unit).
// Tidak terlihat = 404, terlihat tetapi tidak berwenang = 403 (redesign-milestone.md 4.3).
const groupUnit = requireUnitAccess('view', {
  unitFrom: async (req) => (await prisma.workLinkGroup.findFirst({
    where: { id: req.params.id, archivedAt: null },
    select: { unitId: true },
  }))?.unitId,
});
const linkUnit = requireUnitAccess('view', {
  unitFrom: async (req) => (await prisma.workLink.findFirst({
    where: { id: req.params.id, archivedAt: null },
    select: { unitId: true },
  }))?.unitId,
});

router.get('/units/:unitId', viewUnit, controller.getUnit);
router.get('/units/:unitId/board', viewUnit, controller.getBoard);
// Daftar anggota lengkap khusus admin; pengguna lain memakai picker PIC (id + nama saja).
router.get('/units/:unitId/members', requireSystemAdmin, controller.listUnitMembers);
router.get('/units/:unitId/pic-options', viewUnit, controller.listPicOptions);
router.get('/units/:unitId/tasks', viewUnit, controller.listTasks);
router.post('/units/:unitId/tasks', viewUnit, controller.createTask);
router.put('/units/:unitId/tasks/order', memberUnit, controller.reorderTasks);
router.get('/tasks/:taskId', controller.getTask);
router.patch('/tasks/:taskId', controller.updateTask);
router.delete('/tasks/:taskId', controller.archiveTask);
router.post('/tasks/:taskId/assign', controller.assignTask);
router.get('/units/:unitId/milestones', viewUnit, controller.listMilestones);
router.post('/units/:unitId/milestones', coordinatorUnit, controller.createMilestone);
router.get('/milestones/:id', controller.getMilestone);
router.patch('/milestones/:id', controller.updateMilestone);
router.delete('/milestones/:id', controller.archiveMilestone);
router.post('/milestones/:id/tasks', controller.createMilestoneTask);
router.post('/milestones/:id/complete-stage', controller.completeStage);
router.get('/units/:unitId/calendar', viewUnit, controller.getCalendar);
router.get('/units/:unitId/links', viewUnit, controller.listLinks);
router.post('/units/:unitId/link-groups', viewUnit, controller.createLinkGroup);
router.patch('/link-groups/:id', groupUnit, controller.updateLinkGroup);
router.delete('/link-groups/:id', groupUnit, controller.archiveLinkGroup);
router.post('/units/:unitId/links', viewUnit, controller.createLink);
router.patch('/links/:id', linkUnit, controller.updateLink);
router.delete('/links/:id', linkUnit, controller.archiveLink);
router.put('/units/:unitId/links/order', memberUnit, controller.reorderLinks);

module.exports = router;
