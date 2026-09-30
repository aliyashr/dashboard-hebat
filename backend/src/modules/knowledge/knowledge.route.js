// File: knowledge.route.js
const express = require('express');
const router = express.Router();
const knowledgeController = require('./knowledge.controller');
const { verifyToken, isSupervisorOrUpdater } = require('../../middlewares/auth.middleware');

router.use(verifyToken, isSupervisorOrUpdater);

// ==========================================
// ROUTES: KNOWLEDGE BASE & PETA RISET (MODUL 3)
// ==========================================

// 1. Agregasi sebaran data peta (bubble clusters)
router.get('/map-distribution', knowledgeController.getMapDistribution);

// 2. Bar chart Top 5 Institusi dengan penelitian terbanyak
router.get('/top-institutions', knowledgeController.getTopInstitutions);

// 3. Detail daftar kegiatan/penelitian untuk drill-down peta
router.get('/activities', knowledgeController.getActivities);

// 4. Daftar topik riset + jumlah proposal
router.get('/topics', knowledgeController.getTopics);

module.exports = router;

