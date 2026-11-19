// File: program.controller.js
const programService = require('./program.services');
const readService = require('./program.read.services');
const { programViewFilter } = require('../../middlewares/access.middleware');

// 1. GET /api/programs/summary
async function getSummary(req, res) {
  try {
    const { tahunAnggaran } = req.query;
    const summary = await programService.getSummary({
      tahunAnggaran,
      operatorDirektorat: programViewFilter(req),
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
    const { search, direktorat, status, sumber_dana, sumberDana, tahunAnggaran, tahun_anggaran } = req.query;
    const list = await programService.getProgramsList({
      search,
      direktorat,
      status,
      sumber_dana,
      sumberDana,
      tahunAnggaran: tahun_anggaran || tahunAnggaran,
      operatorDirektorat: programViewFilter(req),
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
      programViewFilter(req),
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
      programViewFilter(req),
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
  getProgramDocuments: async (req, res, next) => {
    try { return res.json({ data: await readService.getProgramDocuments(req.params.id, programViewFilter(req)) }); }
    catch (error) { return next(error); }
  },
  getProgramMilestones: async (req, res, next) => {
    try { return res.json({ data: await require('../milestone/milestone.services').programMilestones(req.params.id, req.access) }); }
    catch (error) { return next(error); }
  },
  getProgramHistory: async (req, res, next) => {
    try { return res.json({ data: await readService.getProgramHistory(req.params.id, programViewFilter(req)) }); }
    catch (error) { return next(error); }
  },
};
