/*
 * Seed Risbang Workspace (Tahap 0). Idempoten: aman dijalankan berulang.
 *
 *   node backend/src/prisma/seed-org.js      (berdiri sendiri, tidak menyentuh data program)
 *   dipanggil juga di akhir seed.js
 *
 * Isi:
 *   1. Struktur organisasi awal (Rancangan Risbang Workspace bagian 2), upsert berdasarkan `code`.
 *   2. Akun admin (isSystemAdmin): Administrator dan supervisor (redesign-milestone.md bagian 6).
 *   3. Keanggotaan tim untuk akun demo. Hak diturunkan dari unit; UserPermission tidak dibuat lagi.
 *   4. Milestone program (TAHAP_PROGRAM, TAHAP_PROPOSAL) untuk program aktif yang belum punya.
 *   5. Nilai default AppSetting.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');

// type, name, hasWorkspace default per type (ARSITEKTUR.md 3.4)
const WORKSPACE_TYPES = new Set(['TIM', 'BAGIAN', 'SUBBAGIAN', 'SUBDIREKTORAT']);

// Struktur resmi (daftar unit per direktorat, 17 November 2026). Urutan = urutan tampil.
// `code` eksplisit + `previousNames` dipakai untuk unit yang namanya diganti: kode tetap (tidak terbentuk unit
// duplikat) dan nama hanya diperbarui bila masih memakai nama lama (nama ubahan admin tidak ditimpa).
const ORG_TREE = {
  code: 'ditjen',
  type: 'DITJEN',
  name: 'Direktorat Jenderal Riset dan Pengembangan',
  children: [
    {
      code: 'setditjen',
      type: 'SEKRETARIAT',
      name: 'Sekretariat Direktorat Jenderal Riset dan Pengembangan',
      previousNames: ['Sekretariat Direktorat Jenderal'],
      children: [
        { type: 'BAGIAN', name: 'Bagian Program dan Pelaporan' },
        { type: 'BAGIAN', name: 'Bagian Keuangan dan Umum' },
        { type: 'TIM', name: 'Tim Keuangan' },
        { type: 'TIM', name: 'Tim Perbendaharaan' },
        { type: 'TIM', name: 'Tim Logistik' },
        { type: 'TIM', name: 'Tim Akuntansi dan Pelaporan' },
        { type: 'TIM', name: 'Tim Hukum, Tatalaksana, dan Administrasi Kepegawaian' },
        { type: 'TIM', name: 'Tim Komunikasi' },
        { type: 'TIM', name: 'Tim Tenaga Ahli Direktur Jenderal' },
        { type: 'TIM', name: 'Sespim Dirjen' },
        { type: 'TIM', name: 'Sespim Sesditjen' },
        { type: 'TIM', name: 'Sespim Dirjen Risbang' },
      ],
    },
    {
      code: 'dppm',
      type: 'DIREKTORAT',
      name: 'Direktorat Penelitian dan Pengabdian kepada Masyarakat (DPPM)',
      direktoratCode: 'DPPM',
      children: [
        { type: 'TIM', name: 'Tim Riset' },
        { type: 'TIM', name: 'Tim Pengabdian kepada Masyarakat' },
        { type: 'TIM', name: 'Tim Konsorsium' },
        { code: 'dppm-subbagian-tata-usaha', type: 'SUBBAGIAN', name: 'Sub Bagian Tata Usaha DPPM', previousNames: ['Subbagian Tata Usaha'] },
        { type: 'TIM', name: 'Sespim Direktur PPM' },
      ],
    },
    {
      code: 'dhk',
      type: 'DIREKTORAT',
      name: 'Direktorat Hilirisasi dan Kemitraan (DHK)',
      direktoratCode: 'DHK',
      children: [
        { type: 'SUBDIREKTORAT', name: 'Sub Direktorat Kemitraan' },
        { type: 'TIM', name: 'Tim Produk' },
        { type: 'TIM', name: 'Tim Hilirisasi dan Industri' },
        { code: 'dhk-subbagian-tata-usaha', type: 'SUBBAGIAN', name: 'Sub Bagian Tata Usaha DHK', previousNames: ['Subbagian Tata Usaha'] },
        { type: 'BAGIAN', name: 'Bagian Keuangan dan Umum' },
        { type: 'TIM', name: 'Sespim Direktur HK' },
      ],
    },
    {
      code: 'dbtpp',
      type: 'DIREKTORAT',
      name: 'Direktorat Bina Talenta Penelitian dan Pengembangan (DBTPP)',
      direktoratCode: 'DBTPP',
      children: [
        { type: 'TIM', name: 'Tim Kompetensi' },
        { type: 'TIM', name: 'Tim Ekosistem Peneliti' },
        { type: 'TIM', name: 'Tim Artikel Ilmiah' },
        { type: 'TIM', name: 'Tim Kawasan Sains dan Teknologi' },
        { code: 'dbtpp-subbagian-tata-usaha', type: 'SUBBAGIAN', name: 'Sub Bagian Tata Usaha DBTPP', previousNames: ['Subbagian Tata Usaha'] },
        { type: 'TIM', name: 'Sespim Direktur BTPP' },
      ],
    },
  ],
};

const LEGACY_ROLE_PERMISSIONS = {
  UPDATER: {
    scoped: false,
    permissions: [
      'PROGRAM_VIEW',
      'PROGRAM_MANAGE',
      'PROGRAM_STAGE_UPDATE',
      'PROPOSAL_UPLOAD',
      'PROPOSAL_STAGE_UPDATE',
      'PENCAIRAN_UPDATE',
      'KNOWLEDGE_VIEW',
    ],
  },
  OPERATOR: { scoped: true, permissions: ['PROGRAM_VIEW', 'PROGRAM_MANAGE', 'PROGRAM_STAGE_UPDATE'] },
  SUPERVISOR: { scoped: false, permissions: ['PROGRAM_VIEW', 'KNOWLEDGE_VIEW'] },
};

const ADMIN_ACCOUNT = { email: 'admin@gmail.com', password: 'admin12345678', name: 'Administrator' };
/** Email akun admin sebelum diganti nama (dulu "Project Management (PM)"). Dipindahkan ke ADMIN_ACCOUNT saat seed. */
const LEGACY_ADMIN_EMAIL = 'pm@gmail.com';

/**
 * Akun lama yang dihapus (20 Nov 2026): supervisor dan updater (hak penuh kini di Administrator), pimpinan-dppm
 * (cukup dppm@gmail.com), dan semua akun @lpdp.go.id (aplikasi untuk umum, LPDP hanya sumber dana).
 * Akun demo yang tersisa: admin, setditjen, dppm, dhk, dbtpp.
 */
const RETIRED_EMAILS = ['supervisor@gmail.com', 'updater@gmail.com', 'pimpinan-dppm@gmail.com'];
const RETIRED_EMAIL_DOMAIN = '@lpdp.go.id';

// Akun demo tambahan (dibuat bila belum ada). Hak diturunkan dari keanggotaan tim di bawah.
// previousEmail: akun lama yang diganti di tempat (id tetap) agar data buatannya tetap tersambung.
const DEMO_ACCOUNTS = [
  { email: 'setditjen@gmail.com', password: 'setditjen1234', name: 'Pengguna Setditjen', previousEmail: 'pimpinan-setditjen@gmail.com' },
];

// Keanggotaan contoh: setiap pengguna non-admin berada di satu unit utama lewat timnya.
const DEMO_MEMBERSHIPS = [
  { email: 'dppm@gmail.com', unitCode: 'dppm-tim-riset', role: 'KOORDINATOR' },
  { email: 'dppm@gmail.com', unitCode: 'dppm-tim-konsorsium', role: 'ANGGOTA' },
  { email: 'dhk@gmail.com', unitCode: 'dhk-tim-produk', role: 'KOORDINATOR' },
  { email: 'dbtpp@gmail.com', unitCode: 'dbtpp-tim-kompetensi', role: 'KOORDINATOR' },
  { email: 'setditjen@gmail.com', unitCode: 'setditjen-sespim-sesditjen', role: 'KOORDINATOR' },
];


const { DEFAULT_SETTINGS, LEGACY_SEEDED_VALUES } = require('../config/appSettings');
const { ensureProgramMilestones } = require('../modules/milestone/milestone.sync');

function slugify(text) {
  return String(text)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function upsertUnit(prisma, node, parentId, parentCode, sortOrder) {
  const code = node.code || `${parentCode}-${slugify(node.name)}`;
  const data = {
    parentId,
    type: node.type,
    name: node.name,
    direktoratCode: node.direktoratCode || null,
    hasWorkspace: node.hasWorkspace ?? WORKSPACE_TYPES.has(node.type),
    sortOrder,
  };
  // Nama dan susunan yang sudah diubah admin lewat Pengaturan tidak ditimpa:
  // update hanya mengisi kolom yang menjaga identitas unit pemilik program.
  const unit = await prisma.orgUnit.upsert({
    where: { code },
    create: { code, ...data },
    update: { type: data.type, direktoratCode: data.direktoratCode },
  });
  // Nama resmi baru: hanya menggantikan nama lama yang dikenal (bukan nama yang sudah diubah admin).
  if (node.previousNames?.includes(unit.name) && unit.name !== node.name) {
    await prisma.orgUnit.update({ where: { id: unit.id }, data: { name: node.name } });
  }
  let count = 1;
  for (const [index, child] of (node.children || []).entries()) {
    count += await upsertUnit(prisma, child, unit.id, code, index);
  }
  return count;
}

async function syncLegacyPermissions(prisma) {
  const users = await prisma.user.findMany({
    where: { role: { not: null } },
    select: { id: true, role: true, operatorDirektorat: true },
  });
  let created = 0;
  for (const user of users) {
    const mapping = LEGACY_ROLE_PERMISSIONS[user.role];
    if (!mapping) continue;
    if (mapping.scoped && !user.operatorDirektorat) continue;
    const scopeDirektorat = mapping.scoped ? user.operatorDirektorat : null;
    for (const permission of mapping.permissions) {
      const exists = await prisma.userPermission.findFirst({
        where: { userId: user.id, permission, scopeDirektorat },
        select: { id: true },
      });
      if (!exists) {
        await prisma.userPermission.create({ data: { userId: user.id, permission, scopeDirektorat } });
        created += 1;
      }
    }
  }
  return created;
}

async function seedOrg(prisma) {
  console.log('[seed-org] Struktur organisasi...');
  const units = await upsertUnit(prisma, ORG_TREE, null, '', 0);
  console.log(`[seed-org]   ${units} unit.`);

  console.log(`[seed-org] Akun admin sistem (${ADMIN_ACCOUNT.email})...`);
  let existingAdmin = await prisma.user.findUnique({ where: { email: ADMIN_ACCOUNT.email } });
  if (!existingAdmin) {
    // Akun lama pm@gmail.com diganti di tempat (id tetap) agar audit log dan data buatannya tetap tersambung.
    const legacy = await prisma.user.findUnique({ where: { email: LEGACY_ADMIN_EMAIL } });
    if (legacy) {
      existingAdmin = await prisma.user.update({
        where: { id: legacy.id },
        data: { email: ADMIN_ACCOUNT.email, name: ADMIN_ACCOUNT.name, passwordHash: await bcrypt.hash(ADMIN_ACCOUNT.password, 10) },
      });
      console.log(`[seed-org]   ${LEGACY_ADMIN_EMAIL} diganti menjadi ${ADMIN_ACCOUNT.email}.`);
    }
  }
  if (existingAdmin) {
    await prisma.user.update({ where: { id: existingAdmin.id }, data: { isSystemAdmin: true, isActive: true } });
  } else {
    await prisma.user.create({
      data: {
        email: ADMIN_ACCOUNT.email,
        name: ADMIN_ACCOUNT.name,
        passwordHash: await bcrypt.hash(ADMIN_ACCOUNT.password, 10),
        role: null,
        isSystemAdmin: true,
      },
    });
  }

  // Akun lama dihapus. Data yang wajib punya pemilik (impor Excel, tautan) dialihkan ke admin; rujukan lain
  // (riwayat, log aktivitas) dikosongkan otomatis oleh FK SET NULL, keanggotaan dan chat ikut terhapus.
  const retired = await prisma.user.findMany({
    where: { OR: [{ email: { in: RETIRED_EMAILS } }, { email: { endsWith: RETIRED_EMAIL_DOMAIN } }] },
    select: { id: true, email: true },
  });
  if (retired.length) {
    const admin = await prisma.user.findUnique({ where: { email: ADMIN_ACCOUNT.email }, select: { id: true } });
    const ids = retired.map((u) => u.id);
    await prisma.$transaction([
      prisma.dataImport.updateMany({ where: { uploadedById: { in: ids } }, data: { uploadedById: admin.id } }),
      prisma.workLink.updateMany({ where: { createdById: { in: ids } }, data: { createdById: admin.id } }),
      prisma.user.deleteMany({ where: { id: { in: ids } } }),
    ]);
    console.log(`[seed-org]   akun lama dihapus: ${retired.map((u) => u.email).join(', ')}.`);
  }

  console.log('[seed-org] Akun demo...');
  for (const account of DEMO_ACCOUNTS) {
    const existing = await prisma.user.findUnique({ where: { email: account.email } });
    const previous = !existing && account.previousEmail
      ? await prisma.user.findUnique({ where: { email: account.previousEmail } })
      : null;
    if (previous) {
      await prisma.user.update({
        where: { id: previous.id },
        data: { email: account.email, name: account.name, passwordHash: await bcrypt.hash(account.password, 10) },
      });
      console.log(`[seed-org]   ${account.previousEmail} diganti menjadi ${account.email}.`);
    } else if (!existing) {
      await prisma.user.create({
        data: { email: account.email, name: account.name, passwordHash: await bcrypt.hash(account.password, 10), role: null },
      });
    }
  }

  console.log('[seed-org] Keanggotaan akun demo...');
  // Model baru tidak memakai peran PIMPINAN (redesign-milestone.md bagian 4).
  const removed = await prisma.unitMembership.deleteMany({ where: { role: 'PIMPINAN' } });
  if (removed.count) console.log(`[seed-org]   ${removed.count} keanggotaan PIMPINAN dihapus.`);
  for (const m of DEMO_MEMBERSHIPS) {
    const [user, unit] = await Promise.all([
      prisma.user.findUnique({ where: { email: m.email }, select: { id: true } }),
      prisma.orgUnit.findUnique({ where: { code: m.unitCode }, select: { id: true } }),
    ]);
    if (!user || !unit) continue;
    await prisma.unitMembership.upsert({
      where: { userId_unitId: { userId: user.id, unitId: unit.id } },
      create: { userId: user.id, unitId: unit.id, role: m.role },
      update: {},
    });
  }

  console.log('[seed-org] Milestone program...');
  const programs = await prisma.program.findMany({ where: { archivedAt: null }, select: { id: true } });
  let milestones = 0;
  for (const program of programs) {
    milestones += await prisma.$transaction((tx) => ensureProgramMilestones(tx, program.id));
  }
  console.log(`[seed-org]   ${milestones} milestone baru untuk ${programs.length} program aktif.`);

  console.log('[seed-org] Pengaturan aplikasi default...');
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: {} });
  }
  // Nilai bawaan lama yang belum pernah diubah admin ikut diperbarui ke default baru.
  for (const [key, oldValue] of Object.entries(LEGACY_SEEDED_VALUES)) {
    await prisma.appSetting.updateMany({ where: { key, value: { equals: oldValue } }, data: { value: DEFAULT_SETTINGS[key] } });
  }
}

module.exports = { seedOrg, syncLegacyPermissions, ORG_TREE, LEGACY_ROLE_PERMISSIONS, ADMIN_ACCOUNT, DEMO_ACCOUNTS, DEMO_MEMBERSHIPS };

if (require.main === module) {
  const prisma = require('../config/prisma');
  seedOrg(prisma)
    .then(() => console.log('[seed-org] Selesai.'))
    .catch((err) => {
      console.error('[seed-org] Gagal:', err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
