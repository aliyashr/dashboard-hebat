// File: workspace.route.js  (dipasang di /api/workspace oleh server.js)
// Milik Jalur A (Kerja Tim). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.3.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const controller = require('./workspace.controller');

router.use(verifyToken, loadAccess);

router.get('/units', controller.listUnits);
router.get('/units/:unitId', controller.getUnit);
router.get('/units/:unitId/members', controller.listUnitMembers);
router.get('/units/:unitId/tasks', controller.listTasks);
router.post('/units/:unitId/tasks', controller.createTask);
router.put('/units/:unitId/tasks/order', controller.reorderTasks);
router.get('/tasks/:taskId', controller.getTask);
router.patch('/tasks/:taskId', controller.updateTask);
router.delete('/tasks/:taskId', controller.archiveTask);
router.get('/units/:unitId/milestones', controller.listMilestones);
router.post('/units/:unitId/milestones', controller.createMilestone);
router.patch('/milestones/:id', controller.updateMilestone);
router.delete('/milestones/:id', controller.archiveMilestone);
router.get('/units/:unitId/calendar', controller.getCalendar);
router.get('/units/:unitId/links', controller.listLinks);
router.post('/units/:unitId/link-groups', controller.createLinkGroup);
router.patch('/link-groups/:id', controller.updateLinkGroup);
router.delete('/link-groups/:id', controller.archiveLinkGroup);
router.post('/units/:unitId/links', controller.createLink);
router.patch('/links/:id', controller.updateLink);
router.delete('/links/:id', controller.archiveLink);
router.put('/units/:unitId/links/order', controller.reorderLinks);

module.exports = router;
