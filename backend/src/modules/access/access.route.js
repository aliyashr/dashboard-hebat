// File: access.route.js  (dipasang di /api/me)
const express = require('express');
const router = express.Router();
const { verifyToken } = require('../../middlewares/auth.middleware');
const { loadAccess } = require('../../middlewares/access.middleware');
const accessController = require('./access.controller');

router.get('/access', verifyToken, loadAccess, accessController.getMyAccess);

module.exports = router;
