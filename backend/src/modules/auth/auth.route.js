const express = require('express');
const authController = require('./auth.controller');
const { loginRateLimit } = require('../../middlewares/login-rate-limit.middleware');

const router = express.Router();

router.post('/login', loginRateLimit, authController.login);
router.get('/auth/config', authController.getAuthConfig);
router.post('/auth/google', loginRateLimit, authController.loginWithGoogle);

module.exports = router;
