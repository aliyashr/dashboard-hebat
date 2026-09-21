const authService = require('./auth.service');
const { recordFailedLogin, clearLoginAttempts } = require('../../middlewares/login-rate-limit.middleware');

async function login(req, res) {
  try {
    const result = await authService.login(req.body || {});
    clearLoginAttempts(req.loginRateLimitKey);

    return res.status(200).json({
      message: 'Login berhasil.',
      ...result,
    });
  } catch (error) {
    if (error instanceof authService.InvalidCredentialsError) {
      recordFailedLogin(req.loginRateLimitKey);
    }

    const statusCode = error.statusCode || 500;
    if (statusCode === 500) console.error('Error login:', error);
    return res.status(statusCode).json({
      message: statusCode === 500 ? 'Terjadi kesalahan server.' : error.message,
    });
  }
}

module.exports = { login };
