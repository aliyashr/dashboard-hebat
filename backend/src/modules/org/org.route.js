// File: org.route.js  (dipasang di /api/org oleh server.js)
// Milik Jalur C (Pengaturan). Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.5.
// Tahap 0: semua endpoint terdaftar dan menjawab 501. Jalur pemilik mengganti handler di controller
// dan menambahkan guard per endpoint (requirePermission / requireUnitAccess) sesuai kontrak.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess, requireSystemAdmin } = require('../../middlewares/access.middleware');
const controller = require('./org.controller');

router.use(verifyToken, loadAccess, requireSystemAdmin);

router.get('/units', controller.listUnits);
router.post('/units', controller.createUnit);
router.patch('/units/:id', controller.updateUnit);
router.put('/units/:id/move', controller.moveUnit);
router.post('/units/:id/deactivate', controller.deactivateUnit);
router.post('/units/:id/activate', controller.activateUnit);
router.get('/units/:id/members', controller.listMembers);
router.post('/units/:id/members', controller.addMember);
router.patch('/memberships/:id', controller.updateMembership);
router.delete('/memberships/:id', controller.removeMembership);
router.get('/users', controller.listUsers);
router.post('/users', controller.createUser);
router.patch('/users/:id', controller.updateUser);
router.post('/users/:id/reset-password', controller.resetPassword);
// Izin program per pengguna dihapus: hak diturunkan dari unit (redesign-milestone.md 4.4).
router.get('/audit-logs', controller.listAuditLogs);
router.get('/settings', controller.getSettings);
router.put('/settings', controller.updateSettings);

module.exports = router;
