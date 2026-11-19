// File: workspace.route.js  (dipasang di /api/workspace oleh server.js)
// Milik Jalur A (Kerja Tim). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.3.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess, requireUnitAccess } = require('../../middlewares/access.middleware');
const prisma = require('../../config/prisma');
const controller = require('./workspace.controller');

router.use(verifyToken, loadAccess);

router.get('/units', controller.listUnits);
// Data disaring ke access.visibleUnitIds di service (sama dengan /units).
router.get('/upcoming-milestones', controller.listUpcomingMilestones);
const viewUnit = requireUnitAccess('view');
const memberUnit = requireUnitAccess('member');
// Milestone: hanya Koordinator unit (dan admin, lewat editableUnitIds di konteks akses). Modul terpisah dari To-do.
const coordinatorUnit = requireUnitAccess('edit');
const taskUnit = requireUnitAccess('view', {
  unitFrom: async (req) => (await prisma.workTask.findFirst({
    where: { id: req.params.taskId, archivedAt: null },
    select: { unitId: true },
  }))?.unitId,
});
const milestoneUnit = requireUnitAccess('edit', {
  unitFrom: async (req) => (await prisma.milestone.findFirst({
    where: { id: req.params.id, archivedAt: null },
    select: { unitId: true },
  }))?.unitId,
});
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
router.get('/units/:unitId/members', viewUnit, controller.listUnitMembers);
router.get('/units/:unitId/tasks', viewUnit, controller.listTasks);
router.post('/units/:unitId/tasks', viewUnit, controller.createTask);
router.put('/units/:unitId/tasks/order', memberUnit, controller.reorderTasks);
router.get('/tasks/:taskId', taskUnit, controller.getTask);
router.patch('/tasks/:taskId', taskUnit, controller.updateTask);
router.delete('/tasks/:taskId', taskUnit, controller.archiveTask);
router.get('/units/:unitId/milestones', viewUnit, controller.listMilestones);
router.post('/units/:unitId/milestones', coordinatorUnit, controller.createMilestone);
router.patch('/milestones/:id', milestoneUnit, controller.updateMilestone);
router.delete('/milestones/:id', milestoneUnit, controller.archiveMilestone);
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
