// File: knowledge.controller.js
const knowledgeService = require('./knowledge.services');

/**
 * 1. GET /api/knowledge/map-distribution
 * Mengembalikan data agregasi jumlah kegiatan per wilayah/institusi untuk bubble cluster peta
 */
async function getMapDistribution(req, res) {
  try {
    const { topik, institusi, wilayah, search, output } = req.query;
    const result = await knowledgeService.getMapDistribution({ topik, institusi, wilayah, search, output });
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 2. GET /api/knowledge/top-institutions
 * Menyajikan data untuk grafik bar chart Top 5 Institusi dengan kegiatan terbanyak
 */
async function getTopInstitutions(req, res) {
  try {
    const { topik, institusi, wilayah, search, output } = req.query;
    const result = await knowledgeService.getTopInstitutions({ topik, institusi, wilayah, search, output });
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 3. GET /api/knowledge/activities
 * Menyajikan detail kegiatan/penelitian saat titik wilayah/institusi di peta diklik
 */
async function getActivities(req, res) {
  try {
    const { wilayah, institusi, topik, search, output, page, limit } = req.query;
    const result = await knowledgeService.getActivities({
      wilayah,
      institusi,
      topik,
      search,
      output,
      page,
      limit,
    });
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

/**
 * 4. GET /api/knowledge/topics
 */
async function getTopics(req, res) {
  try {
    const { institusi, wilayah, search, output } = req.query;
    const result = await knowledgeService.getTopics({ institusi, wilayah, search, output });
    return res.status(200).json(result);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan server' });
  }
}

module.exports = {
  getTopics,
  getMapDistribution,
  getTopInstitutions,
  getActivities,
};

