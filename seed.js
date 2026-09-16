require('dotenv/config');
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

const bcrypt = require('bcrypt');

async function main() {
  const emailAdmin = 'admin@gmail.com';
  const passwordPlain = 'sudirman123'; // Password yang akan kita gunakan untuk login nanti

  // Cek apakah admin sudah ada agar tidak duplikat
  const existingAdmin = await prisma.user.findUnique({
    where: { email: emailAdmin }
  });

  if (existingAdmin) {
    console.log('Akun Admin sudah ada di database. Tidak perlu dibuat lagi.');
    return;
  }

  // Enkripsi password menggunakan bcrypt
  const saltRounds = 10;
  const hashedPassword = await bcrypt.hash(passwordPlain, saltRounds);

  // 3. Masukkan data Admin ke database
  const admin = await prisma.user.create({
    data: {
      name: 'Super Admin LPDP',
      email: emailAdmin,
      passwordHash: hashedPassword,
      role: 'ADMIN',
      isActive: true
    }
  });

  console.log('AKUN ADMIN BERHASIL DIBUAT');
  console.log(`Email    : ${admin.email}`);
  console.log(`Password : ${passwordPlain}`);
}

// Menjalankan fungsi utama dan menutup koneksi database setelah selesai
main()
  .catch((e) => {
    console.error('Error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });