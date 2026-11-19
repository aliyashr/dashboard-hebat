/*
 * Audit kebocoran akses endpoint baru dan yang berubah (redesign-milestone.md bagian G).
 *
 *   npm run test:leak
 *
 * Fixture sementara di DB lokal milik tim DHK (milestone custom, to-do, tautan) dengan penanda rahasia di judulnya.
 * Setiap endpoint dipanggil dengan akun yang TIDAK berhak:
 *   - pengguna DPPM ke data DHK (tidak terlihat = 404, atau 403 untuk daftar khusus admin),
 *   - pengguna Setditjen (melihat ruang kerja DHK) yang mencoba mengubah (403),
 *   - tanpa token (401).
 * Respons penolakan dan daftar yang disaring tidak boleh memuat penanda rahasia. Kontrol positif memastikan akun
 * yang berhak memang bisa (tes tidak kosong). Semua fixture dihapus di akhir.
 */
require('dotenv').config();

const app = require('../server');
const prisma = require('../backend/src/config/prisma');

const TAG = `leak-${Date.now()}`;
const SECRET = `RAHASIA-${TAG}`;
const ACCOUNTS = {
  admin: ['admin@gmail.com', 'admin12345678'],
  set: ['pimpinan-setditjen@gmail.com', 'pimpinansetditjen123'],
  dppm: ['dppm@gmail.com', 'dppm12345678'],
  dhk: ['dhk@gmail.com', 'dhk123456789'],
};
const results = [];
const tokens = {};
let base;

async function call(route, { method = 'GET', as, json } = {}) {
  const headers = {};
  if (as) headers.Authorization = `Bearer ${tokens[as]}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${route}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await res.text();
  return { status: res.status, text };
}
const record = (label, ok, detail) => results.push({ label, ok, detail });
/** Wajib ditolak: status di `allowed` dan tanpa penanda rahasia. */
const denied = (label, res, allowed = [403, 404]) => {
  const leaked = res.text.includes(SECRET);
  record(label, allowed.includes(res.status) && !leaked, `status ${res.status}${leaked ? ' + DATA BOCOR' : ''}`);
};
/** 200 tetapi tanpa data fixture. */
const filtered = (label, res) => {
  const leaked = res.text.includes(SECRET);
  record(label, res.status === 200 && !leaked, `status ${res.status}${leaked ? ' + DATA BOCOR' : ''}`);
};
const control = (label, res, predicate = () => true) => record(`[kontrol] ${label}`, res.status === 200 && predicate(res), `status ${res.status}`);

async function main() {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
  for (const [key, [email, password]] of Object.entries(ACCOUNTS)) {
    const login = await call('/login', { method: 'POST', json: { email, password } });
    if (login.status !== 200) throw new Error(`Login ${key} gagal (${login.status}). Jalankan npm run db:seed:org.`);
    tokens[key] = JSON.parse(login.text).token;
  }

  // --- Fixture tim DHK
  const dhkTeam = await prisma.orgUnit.findUnique({ where: { code: 'dhk-tim-produk' }, select: { id: true } });
  const dhkMain = await prisma.orgUnit.findUnique({ where: { code: 'dhk' }, select: { id: true } });
  const dhkUser = await prisma.user.findUnique({ where: { email: 'dhk@gmail.com' }, select: { id: true } });
  const milestone = await prisma.milestone.create({
    data: { kind: 'CUSTOM', unitId: dhkTeam.id, title: `${SECRET} milestone`, targetDate: new Date('2027-06-30T00:00:00Z'), createdById: dhkUser.id },
  });
  const task = await prisma.workTask.create({
    data: { unitId: dhkTeam.id, milestoneId: milestone.id, title: `${SECRET} to-do`, picUserId: dhkUser.id, dueDate: new Date('2027-06-01T00:00:00Z'), createdById: dhkUser.id },
  });
  const link = await prisma.workLink.create({
    data: { unitId: dhkTeam.id, title: `${SECRET} tautan`, url: 'https://example.com/rahasia', createdById: dhkUser.id },
  });
  const dhkProgramMilestone = await prisma.milestone.findFirst({
    where: { kind: 'TAHAP_PROGRAM', archivedAt: null, program: { direktorat: 'DHK', archivedAt: null } },
    include: { tasks: { where: { archivedAt: null }, take: 1 } },
  });

  try {
    // --- Kontrol positif
    control('DHK melihat board timnya dengan data fixture', await call(`/workspace/units/${dhkTeam.id}/board`, { as: 'dhk' }), (r) => r.text.includes(SECRET));
    control('admin melihat milestone fixture', await call(`/workspace/milestones/${milestone.id}`, { as: 'admin' }), (r) => r.text.includes(SECRET));

    // --- Tanpa token
    for (const route of ['/workspace/main-units', `/workspace/units/${dhkTeam.id}/board`, `/workspace/milestones/${milestone.id}`, '/home', '/monitoring/activity', `/programs/${dhkProgramMilestone.programId}/milestones`]) {
      denied(`[anon] GET ${route.replace(/[0-9a-f-]{36}/g, ':id')}`, await call(route), [401]);
    }

    // --- Pengguna DPPM ke data DHK: tidak terlihat (404) atau khusus admin (403)
    const dppmCalls = [
      ['GET', `/workspace/main-units/${dhkMain.id}/teams`],
      ['GET', `/workspace/units/${dhkTeam.id}`],
      ['GET', `/workspace/units/${dhkTeam.id}/board`],
      ['GET', `/workspace/units/${dhkTeam.id}/pic-options`],
      ['GET', `/workspace/units/${dhkTeam.id}/tasks`],
      ['GET', `/workspace/units/${dhkTeam.id}/milestones`],
      ['GET', `/workspace/units/${dhkTeam.id}/links`],
      ['GET', `/workspace/units/${dhkTeam.id}/members`],
      ['GET', `/workspace/milestones/${milestone.id}`],
      ['PATCH', `/workspace/milestones/${milestone.id}`, { title: 'x' }],
      ['DELETE', `/workspace/milestones/${milestone.id}`],
      ['POST', `/workspace/milestones/${milestone.id}/tasks`, { title: 'x', dueDate: '2027-01-01' }],
      ['GET', `/workspace/tasks/${task.id}`],
      ['PATCH', `/workspace/tasks/${task.id}`, { status: 'SELESAI' }],
      ['POST', `/workspace/tasks/${task.id}/assign`, { unitId: null }],
      ['DELETE', `/workspace/tasks/${task.id}`],
      ['PATCH', `/workspace/links/${link.id}`, { title: 'x' }],
      ['GET', `/workspace/milestones/${dhkProgramMilestone.id}`],
      ['POST', `/workspace/milestones/${dhkProgramMilestone.id}/complete-stage`],
      ['PATCH', `/workspace/milestones/${dhkProgramMilestone.id}`, { targetDate: '2027-12-31', reason: 'x' }],
      ...(dhkProgramMilestone.tasks[0] ? [['POST', `/workspace/tasks/${dhkProgramMilestone.tasks[0].id}/assign`, { unitId: null }]] : []),
      ['PATCH', `/admin/programs/${dhkProgramMilestone.programId}`, { deskripsi: 'x' }],
      ['GET', '/monitoring/overdue-milestones'],
      ['GET', '/monitoring/activity'],
      ['GET', `/home?unit_id=${dhkTeam.id}`],
      ['GET', '/org/users'],
    ];
    for (const [method, route, json] of dppmCalls) {
      denied(`[DPPM] ${method} ${route.replace(/[0-9a-f-]{36}/g, ':id')}`, await call(route, { method, as: 'dppm', json }));
    }
    const unchanged = await prisma.workTask.findUnique({ where: { id: task.id }, select: { status: true, archivedAt: true } });
    record('[DPPM] to-do DHK tidak berubah setelah percobaan', unchanged.status === 'BELUM_MULAI' && !unchanged.archivedAt, JSON.stringify(unchanged));

    // --- Daftar yang disaring untuk DPPM
    filtered('[DPPM] GET /workspace/main-units', await call('/workspace/main-units', { as: 'dppm' }));
    filtered('[DPPM] GET /home', await call('/home', { as: 'dppm' }));
    const dppmTeam = await prisma.orgUnit.findUnique({ where: { code: 'dppm-tim-riset' }, select: { id: true } });
    filtered('[DPPM] GET /workspace/units/:timDPPM/board', await call(`/workspace/units/${dppmTeam.id}/board`, { as: 'dppm' }));
    const programInfo = await call(`/programs/${dhkProgramMilestone.programId}/milestones`, { as: 'dppm' });
    record('[DPPM] info milestone program DHK terbaca tanpa tautan ruang kerja', programInfo.status === 200 && JSON.parse(programInfo.text).data.workspace_link === null, `status ${programInfo.status}`);

    // --- Setditjen: melihat ruang kerja DHK, tidak mengubah
    control('Setditjen melihat board DHK', await call(`/workspace/units/${dhkTeam.id}/board`, { as: 'set' }));
    for (const [method, route, json] of [
      ['PATCH', `/workspace/milestones/${milestone.id}`, { title: 'x' }],
      ['DELETE', `/workspace/milestones/${milestone.id}`],
      ['POST', `/workspace/milestones/${milestone.id}/tasks`, { title: 'x', unitId: dhkTeam.id, picUserId: dhkUser.id, dueDate: '2027-01-01' }],
      ['PATCH', `/workspace/tasks/${task.id}`, { status: 'SELESAI' }],
      ['DELETE', `/workspace/tasks/${task.id}`],
      ['POST', `/workspace/units/${dhkTeam.id}/milestones`, { title: 'x', targetDate: '2027-01-01' }],
      ['POST', `/workspace/units/${dhkTeam.id}/links`, { title: 'x', url: 'https://example.com' }],
      ['PATCH', `/workspace/links/${link.id}`, { title: 'x' }],
      ['GET', `/workspace/units/${dhkTeam.id}/members`],
    ]) {
      denied(`[Setditjen] ${method} ${route.replace(/[0-9a-f-]{36}/g, ':id')}`, await call(route, { method, as: 'set', json }), [403]);
    }
  } finally {
    await prisma.workLink.deleteMany({ where: { id: link.id } });
    await prisma.milestone.deleteMany({ where: { id: milestone.id } });
    await prisma.activityLog.deleteMany({ where: { summary: { contains: SECRET } } });
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }

  const failed = results.filter((r) => !r.ok);
  for (const r of failed) console.log(`GAGAL  ${r.label}  (${r.detail})`);
  console.log(`Audit akses: ${failed.length ? `${failed.length} dari ${results.length} pemeriksaan GAGAL.` : `${results.length} pemeriksaan lolos, tidak ada kebocoran.`}`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
