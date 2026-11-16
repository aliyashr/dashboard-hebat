// File: proposal.controller.js
const proposalService = require('./proposal.services');
const { programViewFilter } = require('../../middlewares/access.middleware');

const getOperatorScope = (req) =>
  programViewFilter(req);

/**
 * 1. GET /api/proposals/summary
 * Statistik dashboard atas yang reaktif terhadap filter aktif
 */
async function getSummary(req, res) {
  try {
    const { search, program_id, programId, direktorat, status, sumber_dana, sumberDana, institusi, output, tahun } =
      req.query;

    const summary = await proposalService.getProposalsSummary({
      search,
      program_id,
      programId,
      direktorat,
      status,
      sumber_dana,
      sumberDana,
      institusi,
      output,
      tahun,
      operatorDirektorat: getOperatorScope(req),
    });

    return res.status(200).json(summary);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 2. GET /api/proposals
 * Menampilkan daftar direktori proposal untuk tabel dengan paginasi
 */
async function getProposalsList(req, res) {
  try {
    const {
      search,
      program_id,
      programId,
      direktorat,
      status,
      sumber_dana,
      sumberDana,
      institusi,
      output,
      tahun,
      page,
      limit,
    } = req.query;

    const list = await proposalService.getProposalsList({
      search,
      program_id,
      programId,
      direktorat,
      status,
      sumber_dana,
      sumberDana,
      institusi,
      output,
      tahun,
      page,
      limit,
      operatorDirektorat: getOperatorScope(req),
    });

    return res.status(200).json(list);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 3. GET /api/proposals/:id/detail
 * Detail informasi proposal dan status tahapan
 */
async function getProposalDetail(req, res) {
  try {
    const { id } = req.params;
    const detail = await proposalService.getProposalDetail(id, getOperatorScope(req));
    return res.status(200).json(detail);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 4. GET /api/proposals/filters
 */
async function getFilterOptions(req, res) {
  try {
    const result = await proposalService.getProposalFilterOptions(getOperatorScope(req));
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

module.exports = {
  getFilterOptions,
  getSummary,
  getProposalsList,
  getProposalDetail,
};

