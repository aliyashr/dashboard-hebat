require('dotenv').config();

const bcrypt = require('bcryptjs');
const prisma = require('../backend/src/config/prisma');

async function main() {
  const oldEmail = 'updater@lpdp.go.id';
  const newEmail = 'updater@gmail.com';
  const newPassword = 'updater123';

  const oldUser = await prisma.user.findUnique({
    where: { email: oldEmail },
    select: { id: true, email: true, role: true },
  });

  if (!oldUser) {
    throw new Error(
      `Akun lama ${oldEmail} tidak ditemukan. Tidak ada data yang diubah.`
    );
  }

  const existingNewEmail = await prisma.user.findUnique({
    where: { email: newEmail },
    select: { id: true },
  });

  if (existingNewEmail && existingNewEmail.id !== oldUser.id) {
    throw new Error(
      `Email ${newEmail} sudah digunakan akun lain. Tidak ada data yang diubah.`
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);

  const updated = await prisma.user.update({
    where: { id: oldUser.id },
    data: {
      email: newEmail,
      passwordHash,
      name: 'Admin Updater',
      role: 'UPDATER',
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  console.log('Akun updater berhasil diperbarui:', updated);
}

main()
  .catch((error) => {
    console.error('Gagal memperbarui akun updater:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });