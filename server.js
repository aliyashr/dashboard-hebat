require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');

// ==========================================
// SETUP PRISMA & EXPRESS
// ==========================================
const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'RAHASIA_NEGARA_123';

// ==========================================
// ENDPOINT: LOGIN 
// ==========================================
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) return res.status(401).json({ message: 'Email tidak ditemukan!' });

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) return res.status(401).json({ message: 'Password salah!' });

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });

    res.json({
      message: 'Login Berhasil',
      token,
      user: { email: user.email, role: user.role }
    });
  } catch (error) {
    console.error("Error login:", error);
    res.status(500).json({ message: 'Terjadi kesalahan server' });
  }
});

// ==========================================
// ROUTER MODULES
// ==========================================
// Pastikan path ini sesuai dengan tempat kamu menyimpan admin.route.js
const adminRoutes = require('./backend/src/modules/admin/admin.route'); 
app.use('/api/admin', adminRoutes);

// ==========================================
// JALANKAN SERVER
// ==========================================
const PORT = 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server Backend berjalan di http://localhost:${PORT}`);
});