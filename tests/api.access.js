/*
 * Matriks akses model baru (redesign-milestone.md bagian 4 dan G).
 *
 *   npm run test:access     (database nyata, akun demo seed-org; tidak mengubah data)
 *
 * Menggantikan kesetaraan dengan server acuan Git 7cd9ba7: model akses sengaja berubah. Aturan bisnis
 * program tetap dibandingkan dengan 7cd9ba7 di test:regression.
 */
require('dotenv').config();

const assert = require('assert/strict');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');

const ACCOUNTS = {
  admin: ['admin@gmail.com', 'admin12345678'],
  supervisor: ['supervisor@gmail.com', 'supervisor123'],
  set: ['updater@gmail.com', 'updater123'],
  dppm: ['dppm@gmail.com', 'dppm12345678'],
  dhk: ['dhk@gmail.com', 'dhk123456789'],
};
const results = [];
const tokens = {};
let base;

async function call(route, { method = 'GET', as, json, token } = {}) {
  const headers = {};
  const bearer = token ?? (as ? tokens[as] : null);
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${route}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, data: type.includes('application/json') ? await res.json() : null };
}
async function check(name, fn) {
  try { await fn(); results.push(['OK', name]); } catch (error) { results.push(['GAGAL', `${name}: ${error.message}`]); }
}

async function main() {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
  for (const [key, [email, password]] of Object.entries(ACCOUNTS)) {
    const login = await call('/login', { method: 'POST', json: { email, password } });
    if (login.status !== 200) throw new Error(`Login ${key} gagal (${login.status}). Jalankan npm run db:seed:org.`);
    tokens[key] = login.data.token;
  }
  const unit = async (code) => (await prisma.orgUnit.findUnique({ where: { code }, select: { id: true } })).id;
  const programOf = async (direktorat) => (await prisma.program.findFirst({ where: { direktorat, archivedAt: null }, select: { id: true } })).id;
  const sameName = async (id) => ({ name: (await prisma.program.findUnique({ where: { id }, select: { name: true } })).name });
  const ids = {
    dppmTeam: await unit('dppm-tim-riset'),
    dhkTeam: await unit('dhk-tim-produk'),
    dhkMain: await unit('dhk'),
    dppmProgram: await programOf('DPPM'),
    dhkProgram: await programOf('DHK'),
  };

  // --- Prasyarat keamanan
  await check('tanpa token / token rusak = 401', async () => {
    assert.equal((await call('/me/access')).status, 401);
    assert.equal((await call('/me/access', { token: 'rusak' })).status, 401);
    assert.equal((await call('/programs')).status, 401);
  });

  // --- Menu per jenis akun
  await check('menu: admin dan supervisor penuh; pengguna unit tanpa Monitoring/Pengaturan', async () => {
    const full = { beranda: true, ruang_kerja: true, program: true, knowledge: true, monitoring: true, pengaturan: true };
    const unitUser = { ...full, monitoring: false, pengaturan: false };
    for (const key of ['admin', 'supervisor']) assert.deepEqual((await call('/me/access', { as: key })).data.data.menu, full, key);
    for (const key of ['set', 'dppm', 'dhk']) assert.deepEqual((await call('/me/access', { as: key })).data.data.menu, unitUser, key);
  });
  await check('unit utama dan cakupan ubah dari unit', async () => {
    assert.equal((await call('/me/access', { as: 'set' })).data.data.program_scope.write, 'ALL');
    assert.deepEqual((await call('/me/access', { as: 'dppm' })).data.data.program_scope.write, ['DPPM']);
    assert.equal((await call('/me/access', { as: 'dppm' })).data.data.main_unit.direktorat_code, 'DPPM');
    assert.equal((await call('/me/access', { as: 'dhk' })).data.data.program_scope.view, 'ALL');
  });

  // --- Program
  await check('admin mengubah program mana pun', async () => {
    assert.equal((await call(`/admin/programs/${ids.dhkProgram}`, { method: 'PATCH', as: 'admin', json: await sameName(ids.dhkProgram) })).status, 200);
  });
  await check('DPPM melihat program DHK (200) tetapi 403 saat mengubah', async () => {
    assert.equal((await call(`/programs/${ids.dhkProgram}/detail`, { as: 'dppm' })).status, 200);
    assert.equal((await call(`/programs/${ids.dhkProgram}/stages`, { as: 'dppm' })).status, 200);
    assert.equal((await call(`/admin/programs/${ids.dhkProgram}`, { method: 'PATCH', as: 'dppm', json: await sameName(ids.dhkProgram) })).status, 403);
    assert.equal((await call(`/admin/programs/${ids.dppmProgram}`, { method: 'PATCH', as: 'dppm', json: await sameName(ids.dppmProgram) })).status, 200);
  });
  await check('Setditjen mengubah program DPPM (200)', async () => {
    assert.equal((await call(`/admin/programs/${ids.dppmProgram}`, { method: 'PATCH', as: 'set', json: await sameName(ids.dppmProgram) })).status, 200);
  });
  await check('program tidak ada = 404 untuk semua', async () => {
    const fake = '00000000-0000-4000-8000-000000000000';
    assert.equal((await call(`/admin/programs/${fake}`, { method: 'PATCH', as: 'dppm', json: {} })).status, 404);
    assert.equal((await call(`/programs/${fake}/milestones`, { as: 'dppm' })).status, 404);
  });
  await check('semua pengguna membuka Research Knowledge', async () => {
    for (const key of ['set', 'dppm', 'dhk']) assert.equal((await call('/knowledge/topics', { as: key })).status, 200, key);
  });

  // --- Ruang kerja
  await check('DPPM tidak bisa membuka ruang kerja DHK (404)', async () => {
    assert.equal((await call(`/workspace/units/${ids.dhkTeam}/board`, { as: 'dppm' })).status, 404);
    assert.equal((await call(`/workspace/main-units/${ids.dhkMain}/teams`, { as: 'dppm' })).status, 404);
    const units = (await call('/workspace/main-units', { as: 'dppm' })).data.data.map((u) => u.code);
    assert.deepEqual(units, ['dppm']);
  });
  await check('Setditjen melihat ruang kerja DPPM tetapi tidak mengubahnya', async () => {
    const board = await call(`/workspace/units/${ids.dppmTeam}/board`, { as: 'set' });
    assert.equal(board.status, 200);
    assert.deepEqual(board.data.data.can, { edit: false, manage: false, create_task: false });
    assert.equal((await call(`/workspace/units/${ids.dppmTeam}/milestones`, { method: 'POST', as: 'set', json: { title: 'x', targetDate: '2027-01-01' } })).status, 403);
    assert.equal((await call(`/workspace/units/${ids.dppmTeam}/link-groups`, { method: 'POST', as: 'set', json: { name: 'x' } })).status, 403);
  });
  await check('non-admin tidak bisa membuka Monitoring, Pengaturan, atau daftar anggota (403)', async () => {
    for (const key of ['set', 'dppm', 'dhk']) {
      assert.equal((await call('/monitoring/overdue-milestones', { as: key })).status, 403, `${key} monitoring`);
      assert.equal((await call('/monitoring/activity', { as: key })).status, 403, `${key} aktivitas`);
      assert.equal((await call('/org/users', { as: key })).status, 403, `${key} org`);
      assert.equal((await call(`/workspace/units/${ids.dppmTeam}/members`, { as: key })).status, 403, `${key} anggota`);
    }
    assert.equal((await call('/monitoring/overdue-milestones', { as: 'admin' })).status, 200);
    assert.equal((await call('/org/users', { as: 'supervisor' })).status, 200);
  });
  await check('picker PIC hanya mengembalikan id dan nama', async () => {
    const res = await call(`/workspace/units/${ids.dppmTeam}/pic-options`, { as: 'dppm' });
    assert.equal(res.status, 200);
    assert.ok(res.data.data.every((row) => Object.keys(row).sort().join() === 'id,name'));
  });
  await check('Beranda: filter unit hanya untuk admin', async () => {
    assert.equal((await call(`/home?unit_id=${ids.dhkMain}`, { as: 'dppm' })).status, 403);
    assert.equal((await call(`/home?unit_id=${ids.dhkMain}`, { as: 'admin' })).status, 200);
  });

  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  for (const [status, name] of results) console.log(`${status.padEnd(5)} ${name}`);
  const failed = results.filter(([s]) => s !== 'OK').length;
  console.log(`\nMatriks akses: ${results.length - failed} dari ${results.length} lolos.`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
