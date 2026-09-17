const express = require('express');
const router = express.Router();
const programController = require('../controllers/program.controller');

// 1. GET /api/programs/summary - Ringkasan 4 metrik dashboard
router.get('/summary', programController.getSummary);

// 2. GET /api/programs/list - Daftar program beserta status & progres
router.get('/list', programController.getProgramsList);
router.get('/', programController.getProgramsList);

// 3. GET /api/programs/:id/timeline - Timeline rencana vs realisasi tahapan program
router.get('/:id/timeline', programController.getProgramTimeline);

module.exports = router;

