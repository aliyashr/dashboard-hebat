// File: program.controller.js
const programService = require('./program.services');

// 1. GET /api/programs/summary
async function getSummary(req, res) {
  try {
    const { tahunAnggaran } = req.query;
    const summary = await programService.getSummary({
      tahunAnggaran,
      operatorDirektorat: req.user.role === 'OPERATOR' ? req.user.operatorDirektorat : undefined,
    });
    return res.status(200).json(summary);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

// 2. GET /api/programs
async function getProgramsList(req, res) {
  try {
    const { search, direktorat, status, sumber_dana, sumberDana, tahunAnggaran } = req.query;
    const list = await programService.getProgramsList({
      search,
      direktorat,
      status,
      sumber_dana,
      sumberDana,
      tahunAnggaran,
      operatorDirektorat: req.user.role === 'OPERATOR' ? req.user.operatorDirektorat : undefined,
    });
    return res.status(200).json(list);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

// 3. GET /api/programs/:id/detail
async function getProgramDetail(req, res) {
  try {
    const { id } = req.params;
    const detail = await programService.getProgramDetail(
      id,
      req.user.role === 'OPERATOR' ? req.user.operatorDirektorat : undefined,
    );
    return res.status(200).json(detail);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

// 4. GET /api/programs/:id/stages
async function getProgramStages(req, res) {
  try {
    const { id } = req.params;
    const stages = await programService.getProgramStages(
      id,
      req.user.role === 'OPERATOR' ? req.user.operatorDirektorat : undefined,
    );
    return res.status(200).json(stages);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

module.exports = {
  getSummary,
  getProgramsList,
  getProgramDetail,
  getProgramStages,
};
