// File: profile.controller.js
// Milik Jalur C (Profil).
// Konvensi respons (ARSITEKTUR.md 5.1): { data }, { data, meta }, mutasi { message, data }, error { message }.
const profileService = require('./profile.services');

function sendError(res, error, defaultMsg = 'Terjadi kesalahan server.') {
  const statusCode = error.statusCode || 500;
  if (statusCode === 500) {
    console.error('Profile controller error:', error);
  }
  return res.status(statusCode).json({
    message: statusCode === 500 ? defaultMsg : error.message,
  });
}

async function getProfile(req, res) {
  try {
    const data = await profileService.getProfile(req.user.id);
    return res.status(200).json({ data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function updateProfile(req, res) {
  try {
    const data = await profileService.updateProfile(req.user.id, req.body || {});
    return res.status(200).json({ message: 'Profil berhasil diperbarui.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function changePassword(req, res) {
  try {
    const data = await profileService.changePassword(req.user.id, req.body || {});
    return res.status(200).json({ message: 'Kata sandi berhasil diubah.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
};
