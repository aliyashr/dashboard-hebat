const bcrypt = require('bcryptjs');
const prisma = require('../backend/src/config/prisma');

const OPERATORS = [
  { directorate: 'DPPM', name: 'Operator DPPM' },
  { directorate: 'DHK', name: 'Operator DHK' },
  { directorate: 'DBTPP', name: 'Operator DBTPP' },
];

async function main() {
  const accounts = OPERATORS.map(({ directorate, name }) => {
    const prefix = `OPERATOR_${directorate}`;
    const email = process.env[`${prefix}_EMAIL`]?.trim().toLowerCase();
    const password = process.env[`${prefix}_PASSWORD`];

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      throw new Error(`Email untuk Operator ${directorate} tidak valid.`);
    }
    if (!password || password.length < 12 || password.length > 1024) {
      throw new Error(`Password Operator ${directorate} harus berisi 12-1024 karakter.`);
    }

    return { directorate, name, email, password };
  });

  const existingAccounts = await prisma.user.findMany({
    where: { email: { in: accounts.map((account) => account.email) } },
    select: { email: true },
  });
  if (existingAccounts.length > 0) {
    throw new Error(`Email sudah terdaftar: ${existingAccounts.map((account) => account.email).join(', ')}`);
  }

  const createdAccounts = [];
  try {
    for (const account of accounts) {
      const passwordHash = await bcrypt.hash(account.password, 12);
      const user = await prisma.user.create({
        data: {
          name: account.name,
          email: account.email,
          passwordHash,
          role: 'OPERATOR',
          operatorDirektorat: account.directorate,
          isActive: true,
        },
        select: { id: true, name: true, email: true, role: true, operatorDirektorat: true },
      });
      createdAccounts.push(user);
    }

    console.log('Akun operator berhasil dibuat:');
    for (const user of createdAccounts) {
      console.log(`- ${user.name}: ${user.email} (${user.operatorDirektorat})`);
    }
  } catch (error) {
    if (createdAccounts.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdAccounts.map((user) => user.id) } } });
    }
    throw error;
  }
}

main()
  .catch((error) => {
    console.error(error.message || 'Gagal membuat akun operator.');
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });