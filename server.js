process.on('exit', (code) => console.log('>>> PROCESS EXIT, code:', code));
process.on('unhandledRejection', (err) => console.error('>>> UNHANDLED REJECTION:', err));
process.on('uncaughtException', (err) => console.error('>>> UNCAUGHT EXCEPTION:', err));

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { assertAuthConfiguration } = require('./backend/src/config/auth');
const authRoutes = require('./backend/src/modules/auth/auth.route');

assertAuthConfiguration();

const path = require('path');

const app = express();
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error('Origin tidak diizinkan oleh CORS.'));
  },
}));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

app.use('/api', authRoutes);

// ROUTER MODULES
const adminRoutes = require('./backend/src/modules/admin/admin.route'); 
app.use('/api/admin', adminRoutes);

const programRoutes = require('./backend/src/modules/program/program.route');
app.use('/api/programs', programRoutes);

const proposalRoutes = require('./backend/src/modules/proposal/proposal.route');
app.use('/api/proposals', proposalRoutes);

const knowledgeRoutes = require('./backend/src/modules/knowledge/knowledge.route');
app.use('/api/knowledge', knowledgeRoutes);

// Fallback route for SPA static pages
app.use((req, res) => {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ message: 'Endpoint tidak ditemukan' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server Backend berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
