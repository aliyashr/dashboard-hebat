// File: backend/src/modules/ai/ai.route.js
const express = require('express');
const router = express.Router();
const aiController = require('./ai.controller');
const { verifyToken } = require('../../middlewares/auth.middleware');

// Public health check endpoint
router.get('/health', aiController.handleAIHealth);

// Proactive summary / history endpoint (Zero local storage policy - dynamically generated)
router.get('/proactive-summary', verifyToken, aiController.handleProactiveSummary);
router.get('/history', verifyToken, aiController.handleProactiveSummary);

// Authenticated AI chat & reasoning endpoint
router.post('/chat', verifyToken, aiController.handleAIChat);
router.post('/ask', verifyToken, aiController.handleAIChat);

module.exports = router;
