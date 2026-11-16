// File: knowledge.route.js
const express = require('express');
const router = express.Router();
const knowledgeController = require('./knowledge.controller');
const { verifyToken, MESSAGES } = require('../../middlewares/auth.middleware');
const { loadAccess, requirePermission } = require('../../middlewares/access.middleware');

// Research Knowledge: permission KNOWLEDGE_VIEW (dulu SUPERVISOR/UPDATER).
router.use(verifyToken, loadAccess, requirePermission('KNOWLEDGE_VIEW', { deniedMessage: MESSAGES.denied }));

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

