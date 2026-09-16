require('dotenv').config(); // Membaca file .env
const express = require('express');
const cors = require('cors');

const app = express();

// Middleware bawaan
app.use(cors());
app.use(express.json()); // Agar bisa menerima body berupa JSON
app.use(express.urlencoded({ extended: true })); 

// Route pengujian (Test URL)
app.get('/', (req, res) => {
     res.json({ 
    status: 'success', 
    message: '🚀 API Dashboard Monitoring LPDP Berjalan Lancar!' 
    });
});

// Menyalakan server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server berhasil menyala di http://localhost:${PORT}`);
});