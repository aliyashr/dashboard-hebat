require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcrypt'); // Tetap pakai bcrypt agar tidak perlu install baru

// 1. Setup koneksi database dengan Adapter PG
const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// 2. Daftar 19 Tahap Baku
const STAGES = [
  { order: 1, name: 'Penetapan Anggaran', category: 'Penyiapan Dokumen' },
  { order: 2, name: 'Pengusulan RAB Program', category: 'Penyiapan Dokumen' },
  { order: 3, name: 'Penyusunan Dokumen Program (KAK, RAB, Juknis)', category: 'Penyiapan Dokumen' },
  { order: 4, name: 'Review APIP (Itjen)', category: 'Review' },
  { order: 5, name: 'Penandatanganan BAK', category: 'Penetapan' },
  { order: 6, name: 'Review Juknis oleh LPDP', category: 'Review' },
  { order: 7, name: 'No Objection Letter Juknis', category: 'Penetapan' },
  { order: 8, name: 'SK Dirjen Penetapan Juknis', category: 'Penetapan' },
  { order: 9, name: 'Call for Proposal', category: 'Penyiapan Dokumen' },
  { order: 10, name: 'Penyampaian Proposal', category: 'Penyiapan Dokumen' },
  { order: 11, name: 'Review Substansi (PMO)', category: 'Review' },
  { order: 12, name: 'Penetapan Penerima', category: 'Penetapan' },
  { order: 13, name: 'Review LPDP & No Objection Letter Penerima', category: 'Review' },
  { order: 14, name: 'SK Penerima (PMO)', category: 'Penetapan' },
  { order: 15, name: 'Kontrak Pendanaan', category: 'Penetapan' },
  { order: 16, name: 'Pencairan Tahap I (70%)', category: 'Pelaksanaan' },
  { order: 17, name: 'Pelaksanaan Program & Laporan Kemajuan', category: 'Pelaksanaan' },
  { order: 18, name: 'Monitoring & Pencairan Tahap II (30%)', category: 'Pelaksanaan' },
  { order: 19, name: 'Laporan Akhir & Review Keberlanjutan', category: 'Pelaksanaan' },
];

async function main() {
  console.log('Seeding 19 tahap master...');
  for (const stage of STAGES) {
    await prisma.stageMaster.upsert({
      where: { order: stage.order },
      update: stage,
      create: stage,
    });
  }

  console.log('Seeding user default...');
  const supervisorPass = await bcrypt.hash('supervisor123', 10);
  const updaterPass = await bcrypt.hash('updater123', 10);

  // Buat akun Supervisor
  await prisma.user.upsert({
    where: { email: 'supervisor@lpdp.go.id' },
    update: {},
    create: {
      name: 'Admin Supervisor',
      email: 'supervisor@lpdp.go.id',
      passwordHash: supervisorPass,
      role: 'SUPERVISOR',
    },
  });

  // Buat akun Updater
  await prisma.user.upsert({
    where: { email: 'updater@lpdp.go.id' },
    update: {},
    create: {
      name: 'Admin Updater',
      email: 'updater@lpdp.go.id',
      passwordHash: updaterPass,
      role: 'UPDATER',
    },
  });

  console.log('Seed selesai.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });