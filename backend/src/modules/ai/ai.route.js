// File: backend/src/modules/ai/ai.route.js
const express = require('express');
const router = express.Router();
const aiController = require('./ai.controller');
const { verifyToken } = require('../../middlewares/auth.middleware');

// Public health check endpoint
router.get('/health', aiController.handleAIHealth);

// Proactive summary endpoint
router.get('/proactive-summary', verifyToken, aiController.handleProactiveSummary);

// Sesi percakapan per akun (seperti ChatGPT)
router.get('/sessions', verifyToken, aiController.handleGetSessions);
router.post('/sessions', verifyToken, aiController.handleCreateSession);
router.get('/sessions/:sessionId/messages', verifyToken, aiController.handleGetSessionMessages);
router.delete('/sessions/:sessionId', verifyToken, aiController.handleDeleteSession);
router.patch('/sessions/:sessionId', verifyToken, aiController.handleUpdateSessionTitle);

// Riwayat chat persisten legacy fallback (PostgreSQL)
router.get('/history', verifyToken, aiController.handleGetChatHistory);
router.delete('/history', verifyToken, aiController.handleClearChatHistory);

// Riwayat chat terisolasi long-term memory (agent-memory via FastAPI)
router.get('/chat/history', verifyToken, aiController.handleGetMemoryChatHistory);
router.get('/chat/history/:userId', verifyToken, aiController.handleGetMemoryChatHistory);

// Authenticated AI chat & reasoning endpoint
router.post('/chat', verifyToken, aiController.handleAIChat);
router.post('/ask', verifyToken, aiController.handleAIChat);

module.exports = router;


