require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { assertAuthConfiguration } = require('./backend/src/config/auth');
const authRoutes = require('./backend/src/modules/auth/auth.route');

assertAuthConfiguration();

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

const PORT = 5000;
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server Backend berjalan di http://localhost:${PORT}`);
  });
}

module.exports = app;
