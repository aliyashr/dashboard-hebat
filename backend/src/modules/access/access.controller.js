// File: access.controller.js
const { toAccessResponse } = require('./access.services');

/** GET /api/me/access — ringkasan hak akses pengguna login (ARSITEKTUR.md 5.2). */
async function getMyAccess(req, res) {
  try {
    return res.status(200).json({ data: toAccessResponse(req.access) });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

module.exports = { getMyAccess };
