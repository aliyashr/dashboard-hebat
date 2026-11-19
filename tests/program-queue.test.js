jest.mock('../backend/src/config/prisma', () => ({
  program: { findMany: jest.fn() }, proposal: { findMany: jest.fn() }, pencairan: { findMany: jest.fn() },
  stageMaster: { findFirst: jest.fn() }, appSetting: { findMany: jest.fn() },
  user: { findUnique: jest.fn() }, userPermission: { findMany: jest.fn() },
  unitMembership: { findMany: jest.fn() }, orgUnit: { findMany: jest.fn() },
}));

const express = require('express');
const jwt = require('jsonwebtoken');
const prisma = require('../backend/src/config/prisma');
const queries = require('../backend/src/modules/program-queue/program-queue.queries');
const services = require('../backend/src/modules/program-queue/program-queue.services');
const { getJwtSignOptions } = require('../backend/src/config/auth');
const { buildAccessContext } = require('../backend/src/modules/access/access.services');
const router = require('../backend/src/modules/program-queue/program-queue.route');

const date = (value) => new Date(`${value}T00:00:00Z`);
const NOW = new Date('2026-11-15T17:30:00Z'); // Senin 16 November di Jakarta, masih Minggu di UTC.
let programs;
let proposals;
let pencairans;
const accounts = {
  stage: { permissions: [['PROGRAM_STAGE_UPDATE', 'DPPM']] },
  mixed: { permissions: [['PENCAIRAN_UPDATE', 'DPPM'], ['PROPOSAL_STAGE_UPDATE', 'DHK']] },
  reader: { permissions: [['PROGRAM_VIEW', 'DPPM']] },
  admin: { permissions: [], isSystemAdmin: true },
  all: { permissions: ['PROGRAM_VIEW', 'PROGRAM_STAGE_UPDATE', 'PROPOSAL_STAGE_UPDATE', 'PENCAIRAN_UPDATE'].map((permission) => [permission, null]) },
};
const userFor = (id) => accounts[id] && ({ id, name: id, email: `${id}@test`, role: null, operatorDirektorat: null, isActive: true, isSystemAdmin: !!accounts[id].isSystemAdmin });
const permissionRows = (id) => accounts[id].permissions.map(([permission, scopeDirektorat]) => ({ permission, scopeDirektorat }));
const accessFor = (id) => buildAccessContext({ user: userFor(id), permissions: permissionRows(id) });
const inScope = (program, where) => program.archivedAt === null &&
  (!where.direktorat || where.direktorat.in.includes(program.direktorat)) &&
  (!where.id || (typeof where.id === 'string' ? where.id === program.id : where.id.in.includes(program.id)));

function stage(id, order, end, extra = {}) {
  return { id, stageMasterId: order, plannedStart: date('2026-11-01'), plannedEnd: date(end),
    actualEnd: null, actualStart: null, createdAt: date('2026-01-01'), isCustom: false,
    stageMaster: { id: order, order, name: `Tahap ${order}`, scope: 'PROGRAM' }, ...extra };
}
function proposal(id, programId, enteredAt = '2026-10-17', extra = {}) {
  return { id, programId, archivedAt: null, currentStageId: 10,
    currentStageEnteredAt: date(enteredAt), currentStage: { id: 10, order: 1, name: 'Kontrak', scope: 'PROPOSAL' },
    program: programs.find((program) => program.id === programId), stageSchedules: [], ...extra };
}
function pencairan(id, status, updated, extra = {}) {
  return { proposalId: id, status, tahap: 'TAHAP_1', updatedAt: date(updated), catatan: 'Perbaiki dokumen',
    proposal: { ...proposal(id, 'p-dppm'), judulRiset: id, namaPeneliti: 'Peneliti' }, ...extra };
}

beforeEach(() => {
  jest.resetAllMocks();
  programs = [
    { id: 'p-dppm', name: 'Program DPPM', sumberDana: 'DAPT', direktorat: 'DPPM', archivedAt: null, stageSchedules: [
      stage('next', 5, '2026-11-23'), stage('done', 1, '2026-11-10', { actualEnd: date('2026-11-12') }),
      stage('overdue', 2, '2026-11-15'), stage('custom', null, '2026-11-14', { isCustom: true, stageMasterId: null, stageMaster: null, customOrder: 2, customName: 'Tahap kustom' }),
      stage('today', 3, '2026-11-16'), stage('sunday', 4, '2026-11-22'),
    ] },
    { id: 'p-dhk', name: 'Program DHK', sumberDana: 'APBN', direktorat: 'DHK', archivedAt: null, stageSchedules: [stage('dhk', 1, '2026-11-10')] },
    { id: 'p-archived', name: 'Arsip', sumberDana: 'DAPL', direktorat: 'DPPM', archivedAt: date('2026-10-01'), stageSchedules: [stage('archived', 1, '2026-01-01')] },
  ];
  proposals = [proposal('old', 'p-dppm'), proposal('young', 'p-dppm', '2026-11-15'),
    proposal('deadline', 'p-dppm', '2026-11-15', { stageSchedules: [{ stageMasterId: 10, plannedEnd: date('2026-11-15') }] }),
    proposal('other-deadline', 'p-dppm', '2026-11-15', { stageSchedules: [{ stageMasterId: 11, plannedEnd: date('2026-11-10') }] }),
    proposal('final', 'p-dppm', '2026-01-01', { currentStageId: 12, currentStage: { id: 12, order: 3, scope: 'PROPOSAL', name: 'Selesai' } }),
    proposal('archived-proposal', 'p-dppm', '2026-01-01', { archivedAt: date('2026-10-01') }),
    proposal('archived-program', 'p-archived', '2026-01-01'), proposal('dhk-proposal', 'p-dhk'),
  ];
  pencairans = [pencairan('returned', 'DIKEMBALIKAN_PMO', '2026-11-16'),
    pencairan('lpdp', 'DIKEMBALIKAN_LPDP', '2026-11-16'), pencairan('stale', 'MENUNGGU_PENCAIRAN', '2026-11-01'),
    pencairan('exact14', 'MENUNGGU_PENCAIRAN', '2026-11-02'), pencairan('verify', 'VERIFIKASI_PMO', '2026-11-01'),
    pencairan('verify-lpdp', 'VERIFIKASI_LPDP', '2026-11-01'), pencairan('paid', 'CAIR_KE_PT', '2026-01-01'),
    pencairan('paid2', 'CAIR_KE_PENELITI', '2026-01-01'), pencairan('archived', 'DIKEMBALIKAN_PMO', '2026-11-01', {
      proposal: { ...proposal('archived', 'p-dppm'), archivedAt: date('2026-10-01') },
    })];
  prisma.program.findMany.mockImplementation(async ({ where, select }) => programs.filter((program) => inScope(program, where))
    .map((program) => Object.fromEntries(Object.keys(select).map((key) => [key, program[key]]))));
  prisma.proposal.findMany.mockImplementation(async ({ where }) => proposals.filter((row) => row.archivedAt === null && inScope(row.program, where.program) && row.currentStage.order < where.currentStage.order.lt));
  prisma.pencairan.findMany.mockImplementation(async ({ where }) => pencairans.filter((row) => where.status.in.includes(row.status) && row.proposal.archivedAt === null && inScope(row.proposal.program, where.proposal.program)));
  prisma.stageMaster.findFirst.mockResolvedValue({ order: 3 });
  prisma.appSetting.findMany.mockResolvedValue([]);
  prisma.user.findUnique.mockImplementation(async ({ where }) => userFor(where.id));
  prisma.userPermission.findMany.mockImplementation(async ({ where }) => permissionRows(where.userId));
  prisma.unitMembership.findMany.mockResolvedValue([]);
  prisma.orgUnit.findMany.mockResolvedValue([]);
});

describe('Antrean: kalender, tahap custom, dan data arsip', () => {
  test('overdue mencakup tahap belum dimulai/custom; selesai terlambat tidak ikut', async () => {
    const items = await queries.overdueStages(['DPPM'], { now: NOW });
    expect(items.map((row) => row.schedule_id)).toEqual(['custom', 'overdue']);
    expect(items[0]).toMatchObject({ stage_no: 3, is_custom: true, days_late: 2, stage_master_id: null });
    expect(items[1]).toMatchObject({ stage_no: 2, actual_start: null, days_late: 1 });
    expect(items[0]).not.toHaveProperty('_done');
  });
  test('minggu Jakarta: hari ini dan Minggu termasuk, Senin depan tidak', async () => {
    const items = await queries.dueStages(['DPPM'], { period: 'week', now: NOW });
    expect(items.map((row) => [row.schedule_id, row.days_left])).toEqual([['today', 0], ['sunday', 6]]);
  });
  test('kontrak fungsi E/F: today menentukan periode walau now tidak diberikan', async () => {
    const items = await queries.dueStages(['DPPM'], { period: 'week', today: '2026-11-23' });
    expect(items.map((row) => row.schedule_id)).toEqual(['next']);
  });
  test('bulan mencakup Senin berikutnya; overdue tetap sama untuk semua periode', async () => {
    expect((await queries.dueStages(['DPPM'], { period: 'month', now: NOW })).map((item) => item.schedule_id)).toEqual(['today', 'sunday', 'next']);
    const a = await services.getQueue(accessFor('stage'), 'DPPM', { period: 'week', now: NOW });
    const b = await services.getQueue(accessFor('stage'), 'DPPM', { period: 'all', now: NOW });
    expect(a.groups.overdue_stages).toEqual(b.groups.overdue_stages);
  });
  test('semua membatasi jatuh tempo 100 terdekat, tanpa memangkas nomor tahap', async () => {
    programs[0].stageSchedules = Array.from({ length: 105 }, (_, i) => stage(`future-${i}`, i + 1, '2026-11-30'));
    const items = await queries.dueStages(['DPPM'], { period: 'all', now: NOW });
    expect(items).toHaveLength(100);
    expect(items[99].stage_no).toBe(100);
  });
  test('daftar kosong dan cakupan kosong tidak mengembalikan data direktorat lain', async () => {
    expect(await queries.overdueStages([], { now: NOW })).toEqual([]);
    expect(await queries.dueStages(['DBTPP'], { now: NOW })).toEqual([]);
  });
});

describe('Proposal dan pencairan yang perlu perhatian', () => {
  test('proposal tepat 30 hari atau jadwal tahap aktif lewat; terminal/arsip/tahap lain tidak ikut', async () => {
    const items = await queries.proposalsNeedMove(['DPPM'], { now: NOW });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ proposal_count: 2, max_days_in_stage: 30, proposal_ids: ['old', 'deadline'] });
  });
  test('ambang AppSetting digunakan oleh query yang diekspor ke E/F', async () => {
    prisma.appSetting.findMany.mockResolvedValue([{ key: 'queue.proposal_stale_days', value: 31 }]);
    expect((await queries.proposalsNeedMove(['DPPM'], { now: NOW }))[0].proposal_ids).toEqual(['deadline']);
  });
  test('setting rusak tidak merusak antrean dan memakai default', async () => {
    prisma.appSetting.findMany.mockResolvedValue([{ key: 'queue.proposal_stale_days', value: -1 }, { key: 'queue.pencairan_stale_days', value: '14' }]);
    expect(await queries.queueSettings()).toEqual({ proposal_stale_days: 30, pencairan_stale_days: 14 });
  });
  test('dikembalikan langsung ikut; menunggu/verifikasi harus lebih dari 14 hari; cair/arsip tidak ikut', async () => {
    const items = await queries.pencairanNeedAction(['DPPM'], { now: NOW });
    expect(items.flatMap((group) => group.proposals.map((item) => item.id))).toEqual(['returned', 'lpdp', 'stale', 'verify', 'verify-lpdp']);
    expect(items.find((item) => item.status === 'MENUNGGU_PENCAIRAN')).toMatchObject({ proposal_count: 1, proposals: [{ days_in_status: 15 }] });
  });
  test('setting pencairan dan pemisahan tahap/status digunakan', async () => {
    pencairans.push(pencairan('returned2', 'DIKEMBALIKAN_PMO', '2026-11-16', { tahap: 'TAHAP_2' }));
    const items = await queries.pencairanNeedAction(['DPPM'], { now: NOW, staleDays: 15 });
    expect(items).toHaveLength(3);
    expect(items.map((item) => item.tahap)).toContain('TAHAP_2');
  });
});

describe('Cakupan dan kesamaan ringkasan', () => {
  test('izin berbeda per direktorat memisahkan kelompok dan tidak membocorkan hitungan', async () => {
    const dppm = await services.getQueue(accessFor('mixed'), 'DPPM', { now: NOW });
    expect(dppm.groups.overdue_stages).toEqual({ visible: false, items: [] });
    expect(dppm.groups.proposals_need_move).toEqual({ visible: false, items: [] });
    expect(dppm.groups.pencairan_need_action.visible).toBe(true);
    const summary = await services.getSummary(accessFor('mixed'), { now: NOW });
    expect(summary.map((item) => item.direktorat)).toEqual(['DPPM', 'DHK']);
    expect(summary[0].counts).toMatchObject({ overdue_stages: null, due_stages: null, proposals_need_move: null, pencairan_need_action: 5 });
    expect(summary[1].counts).toMatchObject({ overdue_stages: null, proposals_need_move: 1, pencairan_need_action: null });
  });
  test('filter program di luar direktorat atau arsip dijawab 404', async () => {
    await expect(services.getQueue(accessFor('stage'), 'DPPM', { programId: 'p-dhk' })).rejects.toMatchObject({ statusCode: 404 });
    await expect(services.getQueue(accessFor('stage'), 'DPPM', { programId: 'p-archived' })).rejects.toMatchObject({ statusCode: 404 });
  });
  test('pembaca program tidak otomatis berhak membuka antrean', async () => {
    expect(await services.getSummary(accessFor('reader'))).toEqual([]);
    await expect(services.getQueue(accessFor('reader'), 'DPPM')).rejects.toMatchObject({ statusCode: 404 });
  });
  test('admin sistem (model akses baru): antrean ketiga direktorat terbuka tanpa baris izin', async () => {
    expect((await services.getSummary(accessFor('admin'), { now: NOW })).map((s) => s.direktorat)).toEqual(['DPPM', 'DHK', 'DBTPP']);
    await expect(services.getQueue(accessFor('admin'), 'DPPM', { now: NOW })).resolves.toMatchObject({ direktorat: 'DPPM' });
  });
  test('by-program tersedia bagi pembaca; ID di luar cakupan, tidak ada, dan arsip dihilangkan', async () => {
    const result = await services.getCountsByProgram(accessFor('reader'), ['p-dppm', 'p-dhk', 'p-archived', 'missing'], { now: NOW });
    expect(result).toEqual({ 'p-dppm': { overdue_stages: 2, due_stages: 2 } });
  });
  test('angka kartu dan by-program sama dengan antrean', async () => {
    const queue = await services.getQueue(accessFor('stage'), 'DPPM', { now: NOW });
    const summary = await services.getSummary(accessFor('stage'), { now: NOW });
    expect(summary[0].counts.overdue_stages).toBe(queue.groups.overdue_stages.items.length);
    expect(summary[0].counts.due_stages).toBe(queue.groups.due_stages.items.length);
    // program_count: program unik dari semua kelompok yang terlihat.
    const ids = new Set(Object.values(queue.groups).filter((g) => g.visible).flatMap((g) => g.items.map((i) => i.program_id)));
    expect(summary[0].program_count).toBe(ids.size);
    const lateDays = queue.groups.overdue_stages.items.map((i) => i.days_late);
    expect(summary[0].oldest_overdue_days).toBe(lateDays.length ? Math.max(...lateDays) : null);
  });
});

describe('Endpoint HTTP: JWT dan middleware asli + Prisma tiruan', () => {
  let server;
  let base;
  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'program-queue-test-secret-at-least-32-characters';
    const app = express();
    app.use('/api/program-queue', router);
    app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    base = `http://127.0.0.1:${server.address().port}/api/program-queue`;
  });
  afterAll(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
  async function request(path, account) {
    const token = account && jwt.sign({ userId: account, role: null }, process.env.JWT_SECRET, getJwtSignOptions());
    const response = await fetch(`${base}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    return { status: response.status, body: await response.json() };
  }
  test.each(['/summary', '/DPPM', '/by-program?program_ids=p-dppm'])('tanpa token: %s -> 401', async (path) => {
    expect((await request(path)).status).toBe(401);
  });
  test('direktorat benar lolos dan scope lain 404, termasuk token role null', async () => {
    const result = await request('/DPPM', 'stage');
    expect(result.status).toBe(200);
    expect(result.body.data.groups.proposals_need_move).toEqual({ visible: false, items: [] });
    expect((await request('/DHK', 'stage')).status).toBe(404);
    expect((await request('/unknown', 'all')).status).toBe(404);
  });
  test('reader: tidak membuka direktorat lewat URL', async () => {
    expect((await request('/DPPM', 'reader')).status).toBe(404);
    expect((await request('/summary', 'reader')).body.data).toEqual([]);
  });
  test('admin sistem: membuka antrean direktorat mana pun', async () => {
    expect((await request('/DPPM', 'admin')).status).toBe(200);
    expect((await request('/summary', 'admin')).body.data).toHaveLength(3);
  });
  test('route statis summary dan by-program tidak tertangkap parameter direktorat', async () => {
    expect((await request('/summary?period=month', 'mixed')).body.data).toHaveLength(2);
    const result = await request('/by-program?program_ids=p-dppm,p-dhk,p-archived,missing', 'reader');
    expect(result.status).toBe(200);
    expect(Object.keys(result.body.data)).toEqual(['p-dppm']);
    expect((await request('/by-program?program_ids=p-dppm', 'admin')).status).toBe(200);
  });
  test.each(['/DPPM?period=year', '/summary?period=year', '/DPPM?program_id=p-dhk', '/by-program', '/by-program?program_ids=,'])('validasi %s', async (path) => {
    expect((await request(path, 'stage')).status).toBe(path.includes('program_id=p-dhk') ? 404 : 400);
  });
  test('permission yang dicabut langsung berlaku pada token yang sama', async () => {
    expect((await request('/DPPM', 'stage')).status).toBe(200);
    prisma.userPermission.findMany.mockResolvedValue([]);
    expect((await request('/DPPM', 'stage')).status).toBe(404);
  });
  test('lebih dari 100 ID ditolak', async () => {
    expect((await request(`/by-program?program_ids=${Array.from({ length: 101 }, (_, i) => `p-${i}`).join(',')}`, 'all')).status).toBe(400);
  });
});
