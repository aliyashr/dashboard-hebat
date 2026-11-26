/*
 * Uji integrasi engine milestone + model akses baru (redesign-milestone.md, bagian G prompt).
 *
 *   npm run test:milestone     (database nyata; data uji dibuat lalu dihapus)
 *
 * Akun demo hasil seed-org: admin@gmail.com (admin), akun sementara Setditjen ber-peran Anggota,
 * dppm@gmail.com (DPPM, Koordinator Tim Riset), dhk@gmail.com (DHK, Koordinator Tim Produk).
 */
require('dotenv').config();

const assert = require('assert/strict');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { todayJakarta } = require('../backend/src/utils/period');
const { createTempUser, deleteTempUsers, PASSWORD } = require('./helpers/tempUsers');

/** Pengguna Setditjen yang Anggota (bukan koordinator) untuk menguji assign 403. */
const SET_MEMBER_EMAIL = 'uji-milestone-setditjen@test.local';

const NAME = `__UJI_MILESTONE_${Date.now()}`;
const ACCOUNTS = {
  admin: ['admin@gmail.com', 'admin12345678'],
  set: [SET_MEMBER_EMAIL, PASSWORD],
  dppm: ['dppm@gmail.com', 'dppm12345678'],
  dhk: ['dhk@gmail.com', 'dhk123456789'],
};

let base;
const tokens = {};
const results = [];

async function call(route, { method = 'GET', as, json } = {}) {
  const headers = {};
  if (as) headers.Authorization = `Bearer ${tokens[as]}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${route}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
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

const unitId = async (code) => (await prisma.orgUnit.findUnique({ where: { code }, select: { id: true } })).id;

async function cleanup() {
  const programs = await prisma.program.findMany({ where: { name: { startsWith: '__UJI_MILESTONE_' } }, select: { id: true } });
  const ids = programs.map((p) => p.id);
  const unitCustom = await prisma.milestone.findMany({ where: { title: { startsWith: '__UJI_MILESTONE_' } }, select: { id: true } });
  const milestoneIds = [
    ...(await prisma.milestone.findMany({ where: { programId: { in: ids } }, select: { id: true } })).map((m) => m.id),
    ...unitCustom.map((m) => m.id),
  ];
  await prisma.workTaskSupporter.deleteMany({ where: { task: { milestoneId: { in: milestoneIds } } } });
  await prisma.workTask.deleteMany({ where: { milestoneId: { in: milestoneIds } } });
  await prisma.milestone.deleteMany({ where: { id: { in: milestoneIds } } });
  await prisma.activityLog.deleteMany({ where: { programId: { in: ids } } });
  await prisma.activityLog.deleteMany({ where: { summary: { contains: '__UJI_MILESTONE_' } } });
  await prisma.program.deleteMany({ where: { id: { in: ids } } });
}

async function main() {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
  await cleanup();
  await createTempUser(prisma, {
    email: SET_MEMBER_EMAIL,
    name: 'Uji Milestone Setditjen',
    memberships: [{ unitCode: 'setditjen-bagian-program-dan-pelaporan', role: 'ANGGOTA' }],
  });

  for (const [key, [email, password]] of Object.entries(ACCOUNTS)) {
    const login = await call('/login', { method: 'POST', json: { email, password } });
    if (login.status !== 200) throw new Error(`Login ${key} gagal (${login.status}). Jalankan npm run db:seed:org.`);
    tokens[key] = login.data.token;
  }
  const team = {
    dppmRiset: await unitId('dppm-tim-riset'),
    dppmKonsorsium: await unitId('dppm-tim-konsorsium'),
    dhkProduk: await unitId('dhk-tim-produk'),
    setProgram: await unitId('setditjen-bagian-program-dan-pelaporan'),
    setKeuangan: await unitId('setditjen-tim-keuangan'),
  };
  const dppmUser = await prisma.user.findUnique({ where: { email: 'dppm@gmail.com' }, select: { id: true } });

  // --- Program baru membentuk milestone otomatis -------------------------------------------
  const masters = await call('/admin/stage-masters?scope=PROGRAM', { as: 'set' });
  const stages = masters.data.data.map((m, i) => ({ stageOrder: m.order, targetDate: `2027-${String(Math.min(12, i + 1)).padStart(2, '0')}-15` }));
  const created = await call('/admin/programs', {
    method: 'POST', as: 'set',
    json: { name: `${NAME} DPPM`, direktorat: 'DPPM', sumberDana: 'DAPT', tahunAnggaran: 2027, scheduleMode: 'MANUAL', stages },
  });
  const programId = created.data?.data?.id;
  const milestones = () => prisma.milestone.findMany({
    where: { programId, archivedAt: null },
    include: { tasks: { where: { archivedAt: null } }, stageSchedule: { include: { stageMaster: true } } },
    orderBy: { sortOrder: 'asc' },
  });

  await check('Setditjen membuat program DPPM (201)', async () => assert.equal(created.status, 201, JSON.stringify(created.data)));
  await check('program baru: 15 milestone tahap + 6 tahap proposal + 14 to-do otomatis (tahap Selesai tanpa to-do)', async () => {
    const list = await milestones();
    assert.equal(list.filter((m) => m.kind === 'TAHAP_PROGRAM').length, 15);
    assert.equal(list.filter((m) => m.kind === 'TAHAP_PROPOSAL').length, 6);
    const autoTasks = list.flatMap((m) => m.tasks).filter((t) => t.followsStage);
    assert.equal(autoTasks.length, 14);
    assert.ok(autoTasks.every((t) => t.unitId === null && t.picUserId === null));
  });

  const [first, second, third] = (await milestones()).filter((m) => m.kind === 'TAHAP_PROGRAM');
  const firstTask = first.tasks[0];

  // --- Akses ------------------------------------------------------------------------------
  await check('DPPM melihat program DHK (200) tetapi 403 saat mengubah', async () => {
    const other = await prisma.program.findFirst({ where: { direktorat: 'DHK', archivedAt: null }, select: { id: true } });
    assert.equal((await call(`/programs/${other.id}/detail`, { as: 'dppm' })).status, 200);
    assert.equal((await call(`/admin/programs/${other.id}`, { method: 'PATCH', as: 'dppm', json: { deskripsi: 'x' } })).status, 403);
  });
  await check('Setditjen mengubah program DPPM (200)', async () => {
    assert.equal((await call(`/admin/programs/${programId}`, { method: 'PATCH', as: 'set', json: { deskripsi: 'Diubah Setditjen' } })).status, 200);
  });
  await check('DPPM tidak bisa membuka ruang kerja DHK (404)', async () => {
    assert.equal((await call(`/workspace/units/${team.dhkProduk}`, { as: 'dppm' })).status, 404);
    assert.equal((await call(`/workspace/milestones/${first.id}`, { as: 'dhk' })).status, 404);
  });
  await check('Setditjen melihat ruang kerja DPPM (200) tetapi tidak bisa mengubahnya (403)', async () => {
    assert.equal((await call(`/workspace/units/${team.dppmRiset}`, { as: 'set' })).status, 200);
    const res = await call(`/workspace/units/${team.dppmRiset}/milestones`, { method: 'POST', as: 'set', json: { title: `${NAME} X`, targetDate: '2027-01-01' } });
    assert.equal(res.status, 403);
  });
  await check('non-admin tidak bisa membuka Pengaturan, Monitoring, atau daftar anggota (403)', async () => {
    assert.equal((await call('/org/units', { as: 'dppm' })).status, 403);
    assert.equal((await call('/monitoring/overdue-milestones', { as: 'dppm' })).status, 403);
    assert.equal((await call('/monitoring/overdue-milestones', { as: 'admin' })).status, 200);
    assert.equal((await call(`/workspace/units/${team.dppmRiset}/members`, { as: 'dppm' })).status, 403);
    assert.equal((await call(`/workspace/units/${team.dppmRiset}/members`, { as: 'admin' })).status, 200);
  });
  await check('picker PIC hanya mengembalikan id dan nama', async () => {
    const res = await call(`/workspace/units/${team.dppmRiset}/pic-options`, { as: 'dppm' });
    assert.equal(res.status, 200);
    assert.ok(res.data.data.length > 0);
    assert.ok(res.data.data.every((row) => Object.keys(row).sort().join() === 'id,name'));
  });

  // --- Assign -----------------------------------------------------------------------------
  await check('tim DHK ditolak mengambil to-do program DPPM (400)', async () => {
    const res = await call(`/workspace/tasks/${second.tasks[0].id}/assign`, { method: 'POST', as: 'admin', json: { unitId: team.dhkProduk } });
    assert.equal(res.status, 400);
  });
  await check('tim Setditjen boleh memegang to-do program DPPM', async () => {
    const res = await call(`/workspace/tasks/${second.tasks[0].id}/assign`, { method: 'POST', as: 'admin', json: { unitId: team.setKeuangan } });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal(res.data.data.unit_id, team.setKeuangan);
  });
  await check('anggota (bukan koordinator) tidak bisa meng-assign (403)', async () => {
    const res = await call(`/workspace/tasks/${third.tasks[0].id}/assign`, { method: 'POST', as: 'set', json: { unitId: team.setProgram } });
    assert.equal(res.status, 403);
  });
  await check('koordinator DPPM mengambil to-do ke timnya dengan PIC', async () => {
    const res = await call(`/workspace/tasks/${firstTask.id}/assign`, { method: 'POST', as: 'dppm', json: { unitId: team.dppmRiset, picUserId: dppmUser.id } });
    assert.equal(res.status, 200, JSON.stringify(res.data));
  });

  // --- Sinkron tahap ----------------------------------------------------------------------
  await check('to-do BERJALAN mengisi actualStart tahap', async () => {
    const res = await call(`/workspace/tasks/${firstTask.id}`, { method: 'PATCH', as: 'dppm', json: { status: 'BERJALAN' } });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal(res.data.data.stage_started, true);
    const schedule = await prisma.programStageSchedule.findUnique({ where: { id: first.stageScheduleId } });
    assert.equal(schedule.actualStart.toISOString().slice(0, 10), todayJakarta());
  });
  await check('to-do terakhir selesai: tawaran konfirmasi; ditolak tidak mengubah apa pun', async () => {
    const res = await call(`/workspace/tasks/${firstTask.id}`, { method: 'PATCH', as: 'dppm', json: { status: 'SELESAI' } });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.stage_completion_offer?.milestone_id, first.id);
    const schedule = await prisma.programStageSchedule.findUnique({ where: { id: first.stageScheduleId } });
    assert.equal(schedule.actualEnd, null);
    const detail = await call(`/workspace/milestones/${first.id}`, { as: 'dppm' });
    assert.ok(detail.data.data.stage_completion_offer, 'banner tawaran tetap tampil');
  });
  await check('pengguna di luar direktorat tidak bisa memicu perubahan tahap (404)', async () => {
    assert.equal((await call(`/workspace/milestones/${first.id}/complete-stage`, { method: 'POST', as: 'dhk' })).status, 404);
  });
  await check('konfirmasi mengisi actualEnd lewat service dan menjalankan recomputeProgramState', async () => {
    const res = await call(`/workspace/milestones/${first.id}/complete-stage`, { method: 'POST', as: 'dppm' });
    assert.equal(res.status, 200, JSON.stringify(res.data));
    assert.equal(res.data.data.stage_done, true);
    const schedule = await prisma.programStageSchedule.findUnique({ where: { id: first.stageScheduleId } });
    assert.equal(schedule.actualEnd.toISOString().slice(0, 10), todayJakarta());
    const program = await prisma.program.findUnique({ where: { id: programId }, select: { currentStageId: true } });
    assert.equal(program.currentStageId, second.stageSchedule.stageMasterId, 'tahap aktif maju ke tahap berikutnya');
  });
  await check('to-do dibuka lagi: tahap tidak dibuka ulang, milestone memberi catatan', async () => {
    await call(`/workspace/tasks/${firstTask.id}`, { method: 'PATCH', as: 'dppm', json: { status: 'BERJALAN' } });
    const schedule = await prisma.programStageSchedule.findUnique({ where: { id: first.stageScheduleId } });
    assert.ok(schedule.actualEnd);
    const detail = await call(`/workspace/milestones/${first.id}`, { as: 'dppm' });
    assert.equal(detail.data.data.reopened_note, true);
  });
  await check('revisi deadline tahap tanpa alasan NCE ditolak (400); dengan alasan diterima', async () => {
    const without = await call(`/workspace/milestones/${third.id}`, { method: 'PATCH', as: 'dppm', json: { targetDate: '2027-12-30' } });
    assert.equal(without.status, 400);
    const withReason = await call(`/workspace/milestones/${third.id}`, { method: 'PATCH', as: 'dppm', json: { targetDate: '2027-12-30', reason: 'NCE uji' } });
    assert.equal(withReason.status, 200, JSON.stringify(withReason.data));
    assert.equal(withReason.data.data.deadline, '2027-12-30');
    const autoTask = await call(`/workspace/tasks/${third.tasks[0].id}`, { as: 'dppm' });
    assert.equal(autoTask.data.data.due_date, '2027-12-30', 'to-do otomatis mengikuti plannedEnd');
  });

  // --- Milestone CUSTOM -------------------------------------------------------------------
  await check('milestone CUSTOM: deadline wajib; to-do tanpa milestone ditolak; tidak bisa dipindah tim', async () => {
    const noDeadline = await call(`/workspace/units/${team.dppmRiset}/milestones`, { method: 'POST', as: 'dppm', json: { title: `${NAME} custom` } });
    assert.equal(noDeadline.status, 400);
    const custom = await call(`/workspace/units/${team.dppmRiset}/milestones`, { method: 'POST', as: 'dppm', json: { title: `${NAME} custom`, targetDate: '2027-02-01' } });
    assert.equal(custom.status, 201);
    const noMilestone = await call(`/workspace/units/${team.dppmRiset}/tasks`, { method: 'POST', as: 'dppm', json: { title: 'x', picUserId: dppmUser.id, dueDate: '2027-01-10' } });
    assert.equal(noMilestone.status, 400);
    const task = await call(`/workspace/milestones/${custom.data.data.id}/tasks`, { method: 'POST', as: 'dppm', json: { title: 'Rapat', picUserId: dppmUser.id, dueDate: '2027-03-01' } });
    assert.equal(task.status, 201);
    assert.equal(task.data.data.warnings.length, 1, 'deadline melewati milestone: peringatan');
    const otherTeam = await call(`/workspace/milestones/${custom.data.data.id}/tasks`, { method: 'POST', as: 'admin', json: { title: 'x', unitId: team.dppmKonsorsium, picUserId: dppmUser.id, dueDate: '2027-01-10' } });
    assert.equal(otherTeam.status, 400);
    const move = await call(`/workspace/tasks/${task.data.data.id}/assign`, { method: 'POST', as: 'dppm', json: { unitId: team.dppmKonsorsium } });
    assert.equal(move.status, 400);
  });

  // 26 Nov 2026: semua anggota tim (bukan hanya koordinator/PIC) boleh mengubah to-do dan milestone custom timnya.
  // dppm@gmail.com hanya ANGGOTA di Tim Konsorsium; dhk@gmail.com bukan anggota tim itu.
  await check('anggota tim (bukan koordinator, bukan PIC) boleh mengubah to-do dan milestone custom timnya; orang luar tidak', async () => {
    const custom = await call(`/workspace/units/${team.dppmKonsorsium}/milestones`, { method: 'POST', as: 'admin', json: { title: `${NAME} konsorsium`, targetDate: '2027-04-01' } });
    assert.equal(custom.status, 201);
    assert.equal(custom.data.data.can.archive, true, 'admin');
    const adminUser = await prisma.user.findUnique({ where: { email: 'admin@gmail.com' }, select: { id: true } });
    const task = await call(`/workspace/milestones/${custom.data.data.id}/tasks`, { method: 'POST', as: 'admin', json: { title: 'Awal', unitId: team.dppmKonsorsium, picUserId: dppmUser.id, dueDate: '2027-03-01' } });
    assert.equal(task.status, 201);
    // PIC dialihkan supaya dppm bukan PIC dan bukan pembuat.
    await prisma.workTask.update({ where: { id: task.data.data.id }, data: { picUserId: null } });

    const detail = await call(`/workspace/milestones/${custom.data.data.id}`, { as: 'dppm' });
    assert.equal(detail.data.data.can.edit, true, 'anggota boleh ubah milestone');
    assert.equal(detail.data.data.can.archive, false, 'mengarsipkan tetap koordinator');
    assert.equal((await call(`/workspace/milestones/${custom.data.data.id}`, { method: 'PATCH', as: 'dppm', json: { title: `${NAME} konsorsium diubah` } })).status, 200);
    const editTask = await call(`/workspace/tasks/${task.data.data.id}`, { method: 'PATCH', as: 'dppm', json: { title: 'Diubah anggota', status: 'BERJALAN' } });
    assert.equal(editTask.status, 200, JSON.stringify(editTask.data));
    assert.equal(editTask.data.data.title, 'Diubah anggota');
    assert.equal((await call(`/workspace/milestones/${custom.data.data.id}`, { method: 'DELETE', as: 'dppm' })).status, 403, 'anggota tidak boleh mengarsipkan');

    const outsider = await call(`/workspace/tasks/${task.data.data.id}`, { method: 'PATCH', as: 'dhk', json: { title: 'x' } });
    assert.ok([403, 404].includes(outsider.status), `orang luar ${outsider.status}`);
    const outsiderMs = await call(`/workspace/milestones/${custom.data.data.id}`, { method: 'PATCH', as: 'dhk', json: { title: 'x' } });
    assert.ok([403, 404].includes(outsiderMs.status), `orang luar milestone ${outsiderMs.status}`);
    assert.ok(adminUser);
  });

  // --- Tahap custom dan arsip -------------------------------------------------------------
  await check('tahap custom membentuk milestone; dihapus = milestone diarsipkan', async () => {
    const added = await call(`/admin/programs/${programId}/custom-stage`, { method: 'POST', as: 'dppm', json: { name: 'Rapat Khusus', category: 'Review', order: 5, targetDate: '2027-05-20' } });
    assert.equal(added.status, 201, JSON.stringify(added.data));
    const scheduleId = added.data.data.id;
    const milestone = await prisma.milestone.findUnique({ where: { stageScheduleId: scheduleId }, include: { tasks: true } });
    assert.ok(milestone && milestone.kind === 'TAHAP_PROGRAM' && milestone.tasks.length === 1);
    const removed = await call(`/admin/programs/${programId}/custom-stage/${scheduleId}`, { method: 'DELETE', as: 'dppm' });
    assert.equal(removed.status, 200);
    const after = await prisma.milestone.findUnique({ where: { id: milestone.id } });
    assert.ok(after.archivedAt && after.stageScheduleId === null);
  });
  await check('program diarsipkan: semua milestone dan to-do ikut diarsipkan', async () => {
    assert.equal((await call(`/admin/programs/${programId}`, { method: 'DELETE', as: 'dppm' })).status, 200);
    assert.equal((await milestones()).length, 0);
    assert.equal(await prisma.workTask.count({ where: { milestone: { programId }, archivedAt: null } }), 0);
  });

  await cleanup();
  await deleteTempUsers(prisma, [SET_MEMBER_EMAIL]);
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));

  for (const [status, name] of results) console.log(`${status.padEnd(5)} ${name}`);
  const failed = results.filter(([status]) => status !== 'OK').length;
  console.log(`\nUji milestone: ${results.length - failed} dari ${results.length} lolos.`);
  process.exitCode = failed ? 1 : 0;
}

main()
  .catch(async (error) => {
    console.error(error);
    process.exitCode = 1;
    await cleanup().catch(() => {});
    await deleteTempUsers(prisma, [SET_MEMBER_EMAIL]).catch(() => {});
  })
  .finally(() => prisma.$disconnect());
