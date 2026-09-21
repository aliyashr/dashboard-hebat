const express = require('express');
const authController = require('./auth.controller');
const { loginRateLimit } = require('../../middlewares/login-rate-limit.middleware');

const router = express.Router();

router.post('/login', loginRateLimit, authController.login);

module.exports = router;
