/*
 * Uji integrasi login Google + PIN direktorat (akun pendingJoin), database nyata.
 *
 *   npm run test:onboarding
 *
 * Akun menunggu PIN dibuat langsung di database (token Google sungguhan tidak bisa dibuat di tes; verifikasi
 * token Google diuji di tests/auth.google.test.js). PIN DPPM diubah sementara lalu dikembalikan seperti semula.
 */
require('dotenv').config();

const assert = require('assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { getJwtSecret, getJwtSignOptions } = require('../backend/src/config/auth');
const onboarding = require('../backend/src/modules/onboarding/onboarding.services');
const { createTempUser, deleteTempUsers } = require('./helpers/tempUsers');

const PENDING = 'uji-onboarding-pending@test.local';
const PENDING_2 = 'uji-onboarding-pending2@test.local';
const PENDING_SET = 'uji-onboarding-setditjen@test.local';
const PENDING_ADMIN = 'uji-onboarding-admin@test.local';
const NO_TEAM = 'uji-onboarding-tanpa-tim@test.local';
const TEMP_EMAILS = [PENDING, PENDING_2, PENDING_SET, PENDING_ADMIN, NO_TEAM];
const PIN = '24681';
const PIN_SET = '35792';
const PIN_ADMIN = '46803';

let base;
const tokens = {};
const results = [];

async function call(route, { method = 'GET', as, json, raw = false } = {}) {
  const headers = {};
  if (as) headers.Authorization = `Bearer ${tokens[as]}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${raw ? base.replace(/\/api$/, '') : base}${route}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, data: type.includes('application/json') ? await res.json() : await res.text() };
}

async function check(name, fn) {
  try {
    await fn();
    results.push(['OK', name]);
  } catch (error) {
    results.push(['GAGAL', `${name}: ${error.message}`]);
  }
}

async function login(key, email, password) {
  const res = await call('/login', { method: 'POST', json: { email, password } });
  assert.equal(res.status, 200, `login ${email}`);
  tokens[key] = res.data.token;
}

async function pendingUser(key, email) {
  const user = await createTempUser(prisma, { email, name: `Uji ${key}` });
  await prisma.user.update({ where: { id: user.id }, data: { pendingJoin: true } });
  tokens[key] = jwt.sign({ userId: user.id, role: null, operatorDirektorat: null }, getJwtSecret(), getJwtSignOptions());
  return user;
}

async function main() {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;

  // Semua PIN asli disimpan lalu dikembalikan di akhir.
  const originalPins = await prisma.unitJoinPin.findMany();
  const timRiset = await prisma.orgUnit.findUnique({ where: { code: 'dppm-tim-riset' }, select: { id: true } });
  const timProdukDhk = await prisma.orgUnit.findUnique({ where: { code: 'dhk-tim-produk' }, select: { id: true } });

  await deleteTempUsers(prisma, TEMP_EMAILS);
  await login('admin', 'admin@gmail.com', 'admin12345678');
  await login('dppm', 'dppm@gmail.com', 'dppm12345678');
  const pending = await pendingUser('pending', PENDING);
  await pendingUser('pending2', PENDING_2);
  const pendingSet = await pendingUser('pendingSet', PENDING_SET);
  const pendingAdmin = await pendingUser('pendingAdmin', PENDING_ADMIN);
  const noTeam = await createTempUser(prisma, { email: NO_TEAM });
  await login('noTeam', NO_TEAM, noTeam.password);

  // 1. Akun menunggu PIN diblokir dari data
  await check('akun menunggu PIN: data program, beranda, ruang kerja, ASRI, dan berkas diblokir (403 JOIN_REQUIRED)', async () => {
    for (const route of ['/programs', '/proposals', '/home', '/workspace/units', '/ai/sessions', '/knowledge']) {
      const res = await call(route, { as: 'pending' });
      assert.equal(res.status, 403, route);
      assert.equal(res.data.code, 'JOIN_REQUIRED', route);
    }
    const file = await call('/uploads/RAB_Program_2026.xlsx', { as: 'pending', raw: true });
    assert.equal(file.status, 403);
  });
  await check('akun menunggu PIN: /me/access dan /onboarding/options tetap terbuka dengan join_required', async () => {
    const access = await call('/me/access', { as: 'pending' });
    assert.equal(access.status, 200);
    assert.equal(access.data.data.join_required, true);
    const options = await call('/onboarding/options', { as: 'pending' });
    assert.equal(options.status, 200);
    assert.equal(options.data.data.join_required, true);
    assert.deepEqual(options.data.data.direktorats.map((d) => d.code), ['DPPM', 'DHK', 'DBTPP', 'SETDITJEN', 'ADMIN']);
  });
  await check('aturan lama tetap: akun tanpa tim yang dibuat admin (bukan pendingJoin) tetap melihat program', async () => {
    assert.equal((await call('/programs', { as: 'noTeam' })).status, 200);
    assert.equal((await call('/me/access', { as: 'noTeam' })).data.data.join_required, false);
  });

  // 2. Pengaturan PIN oleh admin
  await check('hanya admin yang bisa mengatur PIN; format tepat 5 digit; hash tidak pernah dikirim', async () => {
    assert.equal((await call('/onboarding/pins', { as: 'dppm' })).status, 403);
    assert.equal((await call('/onboarding/pins/DPPM', { method: 'PUT', as: 'dppm', json: { pin: PIN } })).status, 403);
    assert.equal((await call('/onboarding/pins/DPPM', { method: 'PUT', as: 'admin', json: { pin: '12a45' } })).status, 400);
    assert.equal((await call('/onboarding/pins/DPPM', { method: 'PUT', as: 'admin', json: { pin: '1234' } })).status, 400, 'PIN 4 digit harus ditolak');
    assert.equal((await call('/onboarding/pins/DPPM', { method: 'PUT', as: 'admin', json: { pin: '123456' } })).status, 400, 'PIN 6 digit harus ditolak');
    assert.equal((await call('/onboarding/pins/XYZ', { method: 'PUT', as: 'admin', json: { pin: PIN } })).status, 400);
    assert.equal((await call('/onboarding/pins/DPPM', { method: 'PUT', as: 'admin', json: { pin: PIN } })).status, 200);
    const list = await call('/onboarding/pins', { as: 'admin' });
    assert.equal(list.status, 200);
    assert.equal(list.data.data.find((p) => p.direktorat === 'DPPM').pin_active, true);
    assert.ok(!JSON.stringify(list.data).includes('$2'), 'hash bcrypt bocor di respons');
  });

  // 3. Verifikasi PIN dan bergabung
  await check('PIN salah ditolak 403; PIN benar mengembalikan tim direktorat itu saja', async () => {
    const wrong = await call('/onboarding/verify', { method: 'POST', as: 'pending', json: { direktorat: 'DPPM', pin: '00000' } });
    assert.equal(wrong.status, 403);
    const ok = await call('/onboarding/verify', { method: 'POST', as: 'pending', json: { direktorat: 'DPPM', pin: PIN } });
    assert.equal(ok.status, 200);
    const ids = ok.data.data.teams.map((t) => t.id);
    assert.ok(ids.includes(timRiset.id));
    assert.ok(!ids.includes(timProdukDhk.id));
  });
  await check('PIN tanpa memilih direktorat: direktorat dikenali dari PIN', async () => {
    const res = await call('/onboarding/verify', { method: 'POST', as: 'pending', json: { pin: PIN } });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.direktorat, 'DPPM');
    assert.ok(res.data.data.teams.some((team) => team.id === timRiset.id));
    assert.equal((await call('/onboarding/verify', { method: 'POST', as: 'pending', json: { pin: '00001' } })).status, 403);
  });
  await check('PIN yang sama untuk dua direktorat ditolak 400', async () => {
    const dhkUnit = await prisma.orgUnit.findFirst({ where: { direktoratCode: 'DHK' }, select: { id: true } });
    const dhkBefore = await prisma.unitJoinPin.findUnique({ where: { unitId: dhkUnit.id } });
    const res = await call('/onboarding/pins/DHK', { method: 'PUT', as: 'admin', json: { pin: PIN } });
    assert.equal(res.status, 400);
    const dhkAfter = await prisma.unitJoinPin.findUnique({ where: { unitId: dhkUnit.id } });
    assert.equal(dhkAfter?.pinHash ?? null, dhkBefore?.pinHash ?? null, 'PIN DHK tidak boleh berubah');
  });
  await check('bergabung ke tim direktorat lain ditolak 400', async () => {
    const res = await call('/onboarding/join', { method: 'POST', as: 'pending', json: { direktorat: 'DPPM', pin: PIN, unitId: timProdukDhk.id } });
    assert.equal(res.status, 400);
  });
  await check('bergabung: menjadi ANGGOTA tim, penanda hilang, hak ubah program = DPPM saja', async () => {
    const res = await call('/onboarding/join', { method: 'POST', as: 'pending', json: { pin: PIN, unitId: timRiset.id, name: '  Sinta   Wardani ' } });
    assert.equal(res.status, 200);
    assert.equal((await prisma.user.findUnique({ where: { id: pending.id } })).name, 'Sinta Wardani');
    const membership = await prisma.unitMembership.findFirst({ where: { userId: pending.id } });
    assert.equal(membership.unitId, timRiset.id);
    assert.equal(membership.role, 'ANGGOTA');
    assert.equal((await prisma.user.findUnique({ where: { id: pending.id } })).pendingJoin, false);
    const access = (await call('/me/access', { as: 'pending' })).data.data;
    assert.equal(access.join_required, false);
    assert.equal(access.main_unit.direktorat_code, 'DPPM');
    assert.deepEqual(access.program_scope.write, ['DPPM']);
    assert.equal((await call('/programs', { as: 'pending' })).status, 200);
    assert.ok(await prisma.activityLog.findFirst({ where: { actorId: pending.id, action: 'org.member.join' } }));
  });
  await check('bergabung kedua kali ditolak 409', async () => {
    const res = await call('/onboarding/verify', { method: 'POST', as: 'pending', json: { direktorat: 'DPPM', pin: PIN } });
    assert.equal(res.status, 409);
  });

  // 4. PIN Setditjen dan Admin
  await check('PIN Setditjen: pilih tim Sekretariat, hak ubah semua program', async () => {
    assert.equal((await call('/onboarding/pins/SETDITJEN', { method: 'PUT', as: 'admin', json: { pin: PIN_SET } })).status, 200);
    const verify = await call('/onboarding/verify', { method: 'POST', as: 'pendingSet', json: { pin: PIN_SET } });
    assert.equal(verify.status, 200);
    assert.equal(verify.data.data.direktorat, 'SETDITJEN');
    const team = verify.data.data.teams.find((t) => t.name === 'Sespim Sesditjen');
    assert.ok(team, 'tim Sespim Sesditjen ada');
    assert.ok(!verify.data.data.teams.some((t) => t.id === timRiset.id), 'tim direktorat tidak ikut');
    assert.equal((await call('/onboarding/join', { method: 'POST', as: 'pendingSet', json: { pin: PIN_SET, unitId: team.id } })).status, 200);
    const access = (await call('/me/access', { as: 'pendingSet' })).data.data;
    assert.equal(access.main_unit.type, 'SEKRETARIAT');
    assert.equal(access.program_scope.write, 'ALL');
    assert.equal(access.user.is_system_admin, false);
    assert.equal((await prisma.unitMembership.findFirst({ where: { userId: pendingSet.id } })).role, 'ANGGOTA');
  });
  await check('PIN Admin: menjadi Administrator tanpa tim; Pengaturan terbuka', async () => {
    assert.equal((await call('/onboarding/pins/ADMIN', { method: 'PUT', as: 'admin', json: { pin: PIN_ADMIN } })).status, 200);
    const verify = await call('/onboarding/verify', { method: 'POST', as: 'pendingAdmin', json: { pin: PIN_ADMIN } });
    assert.equal(verify.status, 200);
    assert.equal(verify.data.data.kind, 'ADMIN');
    assert.deepEqual(verify.data.data.teams, []);
    assert.equal((await call('/onboarding/join', { method: 'POST', as: 'pendingAdmin', json: { pin: PIN_ADMIN, name: 'Admin Baru' } })).status, 200);
    const user = await prisma.user.findUnique({ where: { id: pendingAdmin.id } });
    assert.equal(user.isSystemAdmin, true);
    assert.equal(user.pendingJoin, false);
    assert.equal(await prisma.unitMembership.count({ where: { userId: pendingAdmin.id } }), 0);
    assert.equal((await call('/onboarding/pins', { as: 'pendingAdmin' })).status, 200);
    assert.equal((await call('/me/access', { as: 'pendingAdmin' })).data.data.menu.pengaturan, true);
  });
  await check('PIN Admin tidak boleh sama dengan PIN direktorat (400)', async () => {
    assert.equal((await call('/onboarding/pins/ADMIN', { method: 'PUT', as: 'admin', json: { pin: PIN } })).status, 400);
  });

  // 5. Pembatas tebakan PIN
  await check('5 PIN salah mengunci akun 15 menit (429), meskipun PIN berikutnya benar', async () => {
    onboarding.resetFailures();
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await call('/onboarding/verify', { method: 'POST', as: 'pending2', json: { direktorat: 'DPPM', pin: `1111${i}` } })).status, 403);
    }
    const locked = await call('/onboarding/verify', { method: 'POST', as: 'pending2', json: { direktorat: 'DPPM', pin: PIN } });
    assert.equal(locked.status, 429);
    onboarding.resetFailures();
  });
  await check('PIN dinonaktifkan admin: verifikasi ditolak dengan pesan PIN belum aktif', async () => {
    assert.equal((await call('/onboarding/pins/DPPM', { method: 'PUT', as: 'admin', json: { pin: null } })).status, 200);
    const res = await call('/onboarding/verify', { method: 'POST', as: 'pending2', json: { direktorat: 'DPPM', pin: PIN } });
    assert.equal(res.status, 403);
    assert.match(res.data.message, /belum diaktifkan/);
  });

  // Kembalikan semua PIN seperti semula dan hapus data uji.
  await prisma.unitJoinPin.deleteMany();
  if (originalPins.length) await prisma.unitJoinPin.createMany({ data: originalPins });
  await prisma.activityLog.deleteMany({ where: { action: { startsWith: 'org.join_pin.' }, createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) } } });
  await prisma.activityLog.deleteMany({ where: { actor: { email: { in: TEMP_EMAILS } } } });
  await deleteTempUsers(prisma, TEMP_EMAILS);
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));

  for (const [status, name] of results) console.log(`${status.padEnd(5)} ${name}`);
  const failed = results.filter(([status]) => status !== 'OK').length;
  console.log(`\nUji onboarding: ${results.length - failed} dari ${results.length} lolos.`);
  process.exitCode = failed ? 1 : 0;
}

main()
  .catch(async (error) => {
    console.error(error);
    process.exitCode = 1;
    await prisma.activityLog.deleteMany({ where: { actor: { email: { in: TEMP_EMAILS } } } }).catch(() => {});
    await deleteTempUsers(prisma, TEMP_EMAILS).catch(() => {});
  })
  .finally(() => prisma.$disconnect());
