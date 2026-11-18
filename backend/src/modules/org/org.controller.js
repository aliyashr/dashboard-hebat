// File: org.controller.js
// Milik Jalur C (Pengaturan).
// Konvensi respons (ARSITEKTUR.md 5.1): { data }, { data, meta }, mutasi { message, data }, error { message }.
const orgService = require('./org.services');

function sendError(res, error, defaultMsg = 'Terjadi kesalahan server.') {
  const statusCode = error.statusCode || 500;
  if (statusCode === 500) {
    console.error('Org controller error:', error);
  }
  const body = {
    message: statusCode === 500 ? defaultMsg : error.message,
  };
  if (error.data) {
    body.data = error.data;
  }
  return res.status(statusCode).json(body);
}

// -----------------------------------------------------------------------------
// 1. STRUKTUR ORGANISASI (OrgUnit)
// -----------------------------------------------------------------------------

async function listUnits(req, res) {
  try {
    const includeInactive = req.query.include_inactive === 'true' || req.query.include_inactive === '1';
    const data = await orgService.listUnits({ includeInactive });
    return res.status(200).json({ data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function createUnit(req, res) {
  try {
    const data = await orgService.createUnit(req.body, req.user.id);
    return res.status(201).json({ message: 'Unit organisasi berhasil dibuat.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function updateUnit(req, res) {
  try {
    const data = await orgService.updateUnit(req.params.id, req.body, req.user.id);
    return res.status(200).json({ message: 'Unit organisasi berhasil diperbarui.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function moveUnit(req, res) {
  try {
    const data = await orgService.moveUnit(req.params.id, req.body, req.user.id);
    return res.status(200).json({ message: 'Unit organisasi berhasil dipindahkan.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function deactivateUnit(req, res) {
  try {
    const data = await orgService.deactivateUnit(req.params.id, req.user.id);
    return res.status(200).json({ message: 'Unit organisasi berhasil dinonaktifkan.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function activateUnit(req, res) {
  try {
    const data = await orgService.activateUnit(req.params.id, req.user.id);
    return res.status(200).json({ message: 'Unit organisasi berhasil diaktifkan.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

// -----------------------------------------------------------------------------
// 2. KEANGGOTAAN UNIT (UnitMembership)
// -----------------------------------------------------------------------------

async function listMembers(req, res) {
  try {
    const data = await orgService.listMembers(req.params.id);
    return res.status(200).json({ data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function addMember(req, res) {
  try {
    const data = await orgService.addMember(req.params.id, req.body, req.user.id);
    return res.status(201).json({ message: 'Anggota unit berhasil ditambahkan.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function updateMembership(req, res) {
  try {
    const data = await orgService.updateMembership(req.params.id, req.body, req.user.id);
    return res.status(200).json({ message: 'Peran anggota berhasil diperbarui.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function removeMembership(req, res) {
  try {
    const force = req.query.force === 'true' || req.query.force === '1';
    const data = await orgService.removeMembership(req.params.id, { force }, req.user.id);
    return res.status(200).json({ message: 'Anggota berhasil dikeluarkan dari unit.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

// -----------------------------------------------------------------------------
// 3. PENGGUNA (User)
// -----------------------------------------------------------------------------

async function listUsers(req, res) {
  try {
    const result = await orgService.listUsers(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return sendError(res, err);
  }
}

async function createUser(req, res) {
  try {
    const data = await orgService.createUser(req.body, req.user.id);
    return res.status(201).json({ message: 'Pengguna berhasil ditambahkan.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function updateUser(req, res) {
  try {
    const data = await orgService.updateUser(req.params.id, req.body, req.user.id);
    return res.status(200).json({ message: 'Data pengguna berhasil diperbarui.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function resetPassword(req, res) {
  try {
    const data = await orgService.resetPassword(req.params.id, req.body, req.user.id);
    return res.status(200).json({ message: 'Kata sandi pengguna berhasil direset.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

// -----------------------------------------------------------------------------
// 4. PERMISSION & CAKUPAN
// -----------------------------------------------------------------------------

async function listPermissions(req, res) {
  try {
    const result = await orgService.listPermissions(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return sendError(res, err);
  }
}

async function replacePermissions(req, res) {
  try {
    const { permissions } = req.body || {};
    const data = await orgService.replacePermissions(req.params.id, permissions, req.user.id);
    return res.status(200).json({ message: 'Izin pengguna berhasil diperbarui.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

// -----------------------------------------------------------------------------
// 5. AUDIT LOG
// -----------------------------------------------------------------------------

async function listAuditLogs(req, res) {
  try {
    const result = await orgService.listAuditLogs(req.query);
    return res.status(200).json(result);
  } catch (err) {
    return sendError(res, err);
  }
}

// -----------------------------------------------------------------------------
// 6. PENGATURAN APLIKASI
// -----------------------------------------------------------------------------

async function getSettings(req, res) {
  try {
    const data = await orgService.getSettings();
    return res.status(200).json({ data });
  } catch (err) {
    return sendError(res, err);
  }
}

/** GET /api/app-info (publik): identitas aplikasi untuk judul tab dan footer. */
async function getAppInfo(req, res) {
  try {
    const data = await orgService.getPublicSettings();
    return res.status(200).json({ data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function updateSettings(req, res) {
  try {
    const data = await orgService.updateSettings(req.body, req.user.id);
    return res.status(200).json({ message: 'Pengaturan aplikasi berhasil disimpan.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

module.exports = {
  listUnits,
  createUnit,
  updateUnit,
  moveUnit,
  deactivateUnit,
  activateUnit,
  listMembers,
  addMember,
  updateMembership,
  removeMembership,
  listUsers,
  createUser,
  updateUser,
  resetPassword,
  listPermissions,
  replacePermissions,
  listAuditLogs,
  getSettings,
  getAppInfo,
  updateSettings,
};
