const programService = require('../services/program.service');

/**
 * 1. GET /api/programs/summary
 * Menampilkan 4 metrik ringkasan program dashboard
 */
async function getSummary(req, res) {
  try {
    const summary = await programService.getSummary();
    return res.status(200).json(summary);
  } catch (error) {
    console.error('Error fetching program summary:', error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 2. GET /api/programs/list
 * Menampilkan daftar program berdasarkan fase / filter
 */
async function getProgramsList(req, res) {
  try {
    const { fase, sumberDana, search } = req.query;
    const list = await programService.getProgramsList({ fase, sumberDana, search });
    return res.status(200).json(list);
  } catch (error) {
    console.error('Error fetching programs list:', error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 3. GET /api/programs/:id/timeline
 * Menampilkan drill-down timeline tahapan rencana vs realisasi suatu program
 */
async function getProgramTimeline(req, res) {
  try {
    const { id } = req.params;
    const timeline = await programService.getProgramTimeline(id);
    return res.status(200).json(timeline);
  } catch (error) {
    console.error(`Error fetching timeline for program ${req.params.id}:`, error);
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

module.exports = {
  getSummary,
  getProgramsList,
  getProgramTimeline,
};

