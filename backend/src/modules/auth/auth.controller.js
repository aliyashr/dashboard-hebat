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

/**
 * Login email/password. Mati di production (hanya login Google) kecuali PASSWORD_LOGIN_ENABLED=true;
 * hidup di lokal/tes (NODE_ENV bukan production) kecuali PASSWORD_LOGIN_ENABLED=false.
 */
function isPasswordLoginEnabled() {
  const flag = (process.env.PASSWORD_LOGIN_ENABLED || '').trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

async function login(req, res) {
  if (!isPasswordLoginEnabled()) {
    return res.status(403).json({ message: 'Login dengan email dan kata sandi dinonaktifkan. Gunakan Masuk dengan Google.' });
  }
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
  return res.status(200).json({ data: { google_client_id: getGoogleClientId(), password_login: isPasswordLoginEnabled() } });
}

module.exports = { login, loginWithGoogle, getAuthConfig, isPasswordLoginEnabled };
