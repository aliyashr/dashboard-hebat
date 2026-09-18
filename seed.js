require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcrypt'); 

// 1. Setup koneksi database dengan Adapter PG
const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// 2. Daftar tahap PROGRAM (order 2-14 tetap sama seperti sebelumnya,
//    lalu ditutup dengan order 15 "Pelaksanaan" & order 16 "Selesai" —
//    detail proses eksekusi & pencairan sekarang dilacak di level
//    PROPOSAL, bukan lagi di tahap program).
const PROGRAM_STAGES = [
  
  { order: 1, name: 'Pengusulan RAB Program', category: 'Penyiapan Dokumen' },
  { order: 2, name: 'Penyusunan Dokumen Program (KAK, RAB, Juknis)', category: 'Penyiapan Dokumen' },
  { order: 3, name: 'Review APIP (Itjen)', category: 'Review' },
  { order: 4, name: 'Penandatanganan BAK', category: 'Penetapan' },
  { order: 5, name: 'Review Juknis oleh LPDP', category: 'Review' },
  { order: 6, name: 'No Objection Letter Juknis', category: 'Penetapan' },
  { order: 7, name: 'SK Dirjen Penetapan Juknis', category: 'Penetapan' },
  { order: 8, name: 'Call for Proposal', category: 'Penyiapan Dokumen' },
  { order: 9, name: 'Penyampaian Proposal', category: 'Penyiapan Dokumen' },
  { order: 10, name: 'Review Substansi (PMO)', category: 'Review' },
  { order: 11, name: 'Penetapan Penerima', category: 'Penetapan' },
  { order: 12, name: 'Review LPDP & No Objection Letter Penerima', category: 'Review' },
  { order: 13, name: 'SK Penerima (PMO)', category: 'Penetapan' },
  { order: 14, name: 'Pelaksanaan Program', category: 'Pelaksanaan' },
  { order: 15, name: 'Selesai', category: 'Selesai' },
];

const PROPOSAL_STAGES = [
  { order: 16, name: 'Kontrak Pendanaan', category: 'Penetapan' },
  { order: 17, name: 'Pencairan Tahap I (70%)', category: 'Pelaksanaan' },
  { order: 18, name: 'Pelaksanaan Program & Laporan Kemajuan', category: 'Pelaksanaan' },
  { order: 19, name: 'Monitoring & Pencairan Tahap II (30%)', category: 'Pelaksanaan' },
  { order: 20, name: 'Laporan Akhir & Review Keberlanjutan', category: 'Pelaksanaan' },
];

async function seedStages(stages, scope) {
  for (const stage of stages) {
    await prisma.stageMaster.upsert({
      where: { scope_order: { scope, order: stage.order } },
      update: { name: stage.name, category: stage.category },
      create: { ...stage, scope },
    });
  }
}

async function main() {
  console.log('Seeding tahap master PROGRAM (order 1-15)...');
  await seedStages(PROGRAM_STAGES, 'PROGRAM');

  console.log('Seeding tahap master PROPOSAL (order 16-20)...');
  await seedStages(PROPOSAL_STAGES, 'PROPOSAL');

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