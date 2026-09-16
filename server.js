require('dotenv').config();
const bcrypt = require('bcrypt');
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

// SETUP PRISMA DRIVER ADAPTER
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');

// Mengambil DATABASE_URL dari file .env
const connectionString = process.env.DATABASE_URL; 
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

// Inisialisasi Express & Prisma (masukkan adapter ke sini)
const app = express();
const prisma = new PrismaClient({ adapter });

// MIDDLEWARE
app.use(cors()); 
app.use(express.json()); 

const JWT_SECRET = process.env.JWT_SECRET || 'RAHASIA_NEGARA_123'; 

// ENDPOINT: API LOGIN
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Cari user berdasarkan email
    const user = await prisma.user.findUnique({
      where: { email: email }
    });

    if (!user) {
      return res.status(401).json({ message: 'Email tidak ditemukan!' });
    }
    // 2. Cocokkan password 
    // 2. Cocokkan password menggunakan bcrypt
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    
    if (!isMatch) {
      return res.status(401).json({ message: 'Password salah!' });
    }

    // 3. Buat Token JWT
    const token = jwt.sign(
      { userId: user.id, role: user.role }, 
      JWT_SECRET, 
      { expiresIn: '1d' }
    );

    // 4. Kirim respon sukses
    res.json({
      message: 'Login Berhasil',
      token: token,
      user: {
        email: user.email,
        role: user.role 
      }
    });

  } catch (error) {
    console.error("Error saat login:", error);
    res.status(500).json({ message: 'Terjadi kesalahan pada server' });
  }
});

// JALANKAN SERVER
const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Server Backend berjalan di http://localhost:${PORT}`);
});