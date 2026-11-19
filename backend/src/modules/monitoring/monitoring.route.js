// File: monitoring.route.js  (dipasang di /api/monitoring oleh server.js)
// Monitoring khusus admin (redesign-milestone.md D.5). Non-admin = 403.
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess, requireSystemAdmin } = require('../../middlewares/access.middleware');
const controller = require('./monitoring.controller');

router.use(verifyToken, loadAccess, requireSystemAdmin);

router.get('/overdue-milestones', controller.getOverdueMilestones);
router.get('/activity', controller.getActivity);

module.exports = router;
