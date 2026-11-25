const authService = require('./auth.service');
const { getGoogleClientId } = require('./google.verify');
const { recordFailedLogin, clearLoginAttempts } = require('../../middlewares/login-rate-limit.middleware');

function sendError(res, error, label) {
  const statusCode = error.statusCode || 500;
  if (statusCode === 500) console.error(`Error ${label}:`, error);
  return res.status(statusCode).json({
    message: statusCode === 500 ? 'Terjadi kesalahan server.' : error.message,
  });
}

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
    return sendError(res, error, 'login');
  }
}

async function loginWithGoogle(req, res) {
  try {
    const result = await authService.loginWithGoogle(req.body || {});
    clearLoginAttempts(req.loginRateLimitKey);
    return res.status(200).json({ message: 'Login berhasil.', ...result });
  } catch (error) {
    if (error.statusCode === 401 || error.statusCode === 403) recordFailedLogin(req.loginRateLimitKey);
    return sendError(res, error, 'login Google');
  }
}

/** Konfigurasi publik halaman login (Client ID Google tidak rahasia). */
function getAuthConfig(req, res) {
  return res.status(200).json({ data: { google_client_id: getGoogleClientId() } });
}

module.exports = { login, loginWithGoogle, getAuthConfig };
