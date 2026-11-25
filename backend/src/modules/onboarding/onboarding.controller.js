// File: onboarding.controller.js
const service = require('./onboarding.services');

function sendError(res, error) {
  const statusCode = error.statusCode || 500;
  if (statusCode === 500) console.error('Onboarding error:', error);
  return res.status(statusCode).json({ message: statusCode === 500 ? 'Terjadi kesalahan server.' : error.message });
}

const userId = (req) => req.user.id || req.user.userId;
const actor = (req) => ({ userId: userId(req), ip: req.ip });

async function getOptions(req, res) {
  try {
    return res.status(200).json({ data: await service.getOptions(userId(req)) });
  } catch (err) {
    return sendError(res, err);
  }
}

async function verifyPin(req, res) {
  try {
    return res.status(200).json({ data: await service.verifyPin(actor(req), req.body || {}) });
  } catch (err) {
    return sendError(res, err);
  }
}

async function join(req, res) {
  try {
    const data = await service.join(actor(req), req.body || {});
    return res.status(200).json({ message: `Berhasil bergabung ke ${data.unit_name}.`, data });
  } catch (err) {
    return sendError(res, err);
  }
}

async function listPins(req, res) {
  try {
    return res.status(200).json({ data: await service.listPins() });
  } catch (err) {
    return sendError(res, err);
  }
}

async function setPin(req, res) {
  try {
    const data = await service.setPin(userId(req), req.params.direktorat, req.body || {});
    return res.status(200).json({ message: data.pin_active ? 'PIN direktorat disimpan.' : 'PIN direktorat dinonaktifkan.', data });
  } catch (err) {
    return sendError(res, err);
  }
}

module.exports = { getOptions, verifyPin, join, listPins, setPin };
