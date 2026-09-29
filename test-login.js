require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('./backend/src/config/prisma');

async function test() {
  const email = 'updater@lpdp.go.id';
  const password = 'updater123';

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    console.log('❌ User TIDAK DITEMUKAN dengan email:', email);
    return;
  }

  console.log('✅ User ditemukan:', user.email, '| role:', user.role, '| isActive:', user.isActive);
  console.log('Hash di database:', user.passwordHash);

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  console.log('Password cocok?', isMatch);
}

test()
  .catch((e) => console.error('ERROR:', e))
  .finally(() => prisma.$disconnect());