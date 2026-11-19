// Akun sementara untuk tes yang butuh jenis pengguna di luar akun demo (mis. role lama UPDATER untuk
// pembanding Git 7cd9ba7, atau Anggota Setditjen yang bukan koordinator). Dihapus kembali setelah tes.
const bcrypt = require('bcryptjs');

const PASSWORD = 'Tes-Sementara-123';

/**
 * @param {import('@prisma/client').PrismaClient} prisma
 * @param {{ email: string, name?: string, role?: 'UPDATER'|'SUPERVISOR'|'OPERATOR'|null, memberships?: { unitCode: string, role: 'KOORDINATOR'|'ANGGOTA' }[] }} spec
 */
async function createTempUser(prisma, { email, name = email, role = null, memberships = [] }) {
  await deleteTempUsers(prisma, [email]);
  const user = await prisma.user.create({
    data: { email, name, role, passwordHash: await bcrypt.hash(PASSWORD, 10), isActive: true },
  });
  for (const m of memberships) {
    const unit = await prisma.orgUnit.findUnique({ where: { code: m.unitCode }, select: { id: true } });
    if (!unit) throw new Error(`Unit ${m.unitCode} tidak ditemukan. Jalankan npm run db:seed:org.`);
    await prisma.unitMembership.create({ data: { userId: user.id, unitId: unit.id, role: m.role } });
  }
  return { ...user, password: PASSWORD };
}

/** Hapus akun sementara. Data uji buatannya sudah harus dihapus tes sebelumnya (impor Excel memakai FK RESTRICT). */
async function deleteTempUsers(prisma, emails) {
  const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
  if (!users.length) return;
  const ids = users.map((u) => u.id);
  await prisma.workLink.deleteMany({ where: { createdById: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

module.exports = { createTempUser, deleteTempUsers, PASSWORD };
