jest.mock('../backend/src/config/prisma', () => ({
  orgUnit: { findMany: jest.fn() }, user: { findUnique: jest.fn() },
  userPermission: { findMany: jest.fn() }, unitMembership: { findMany: jest.fn() },
}));
jest.mock('../backend/src/modules/workspace/workspace.queries', () => ({ countTasksByUnit: jest.fn(), trendByWeek: jest.fn() }));
jest.mock('../backend/src/modules/workspace/workspace.services', () => ({ listTasks: jest.fn(), listMilestones: jest.fn() }));
jest.mock('../backend/src/modules/program-queue/program-queue.queries', () => ({ overdueStages: jest.fn(), pencairanNeedAction: jest.fn() }));
jest.mock('../backend/src/modules/program/program.services', () => ({ getSummary: jest.fn() }));
const express = require('express');
const jwt = require('jsonwebtoken');
const prisma = require('../backend/src/config/prisma');
const tasks = require('../backend/src/modules/workspace/workspace.queries');
const workspace = require('../backend/src/modules/workspace/workspace.services');
const queue = require('../backend/src/modules/program-queue/program-queue.queries');
const programs = require('../backend/src/modules/program/program.services');
const { getJwtSignOptions } = require('../backend/src/config/auth');
const router = require('../backend/src/modules/monitoring/monitoring.route');
const { buildAccessContext } = require('../backend/src/modules/access/access.services');
const services = require('../backend/src/modules/monitoring/monitoring.services');

const unit = (id, parentId, type, direktoratCode = null, hasWorkspace = false) => ({ id, parentId, name: id, code: id, type, direktoratCode, hasWorkspace, isActive: true });
const units = [unit('ditjen', null, 'DITJEN'), unit('dppm', 'ditjen', 'DIREKTORAT', 'DPPM'), unit('dhk', 'ditjen', 'DIREKTORAT', 'DHK'),
  unit('dbtpp', 'ditjen', 'DIREKTORAT', 'DBTPP'), unit('sekretariat', 'ditjen', 'SEKRETARIAT'),
  unit('tim-a', 'dppm', 'TIM', null, true), unit('tim-b', 'dppm', 'TIM', null, true), unit('tim-c', 'dhk', 'TIM', null, true),
  unit('bagian', 'sekretariat', 'BAGIAN', null, true), unit('subbagian', 'bagian', 'SUBBAGIAN', null, true)];
let accounts;
const userFor = (id) => accounts[id] && ({ id, name: id, email: `${id}@test`, role: null, isActive: true, isSystemAdmin: !!accounts[id].admin });
const membershipsFor = (id) => (accounts[id]?.memberships || []).map(([unitId, role]) => ({ unitId, role }));
const permissionsFor = (id) => (accounts[id]?.permissions || []).map(([permission, scopeDirektorat]) => ({ permission, scopeDirektorat }));
const accessFor = (id) => buildAccessContext({ user: userFor(id), units, memberships: membershipsFor(id), permissions: permissionsFor(id) });
const milestone = { id: 'milestone-a', unit_id: 'tim-a', title: 'Target November', target_date: '2026-11-10', is_late: true, progress: { total: 2, done: 1, percent: 50 }, can_delete: true };
const task = (id, due_date, status = 'BERJALAN', is_late = true) => ({ id, unit_id: 'tim-a', title: id, due_date, status, is_late, pic: { id: 'pic', name: 'PIC A' } });

beforeEach(() => {
  jest.clearAllMocks();
  accounts = {
    leader: { memberships: [['ditjen', 'PIMPINAN']] }, director: { memberships: [['dppm', 'PIMPINAN']], permissions: [['PROGRAM_VIEW', null]] },
    coordinator: { memberships: [['tim-a', 'KOORDINATOR']], permissions: [['PROGRAM_MANAGE', null]] },
    multi: { memberships: [['tim-a', 'KOORDINATOR'], ['tim-c', 'KOORDINATOR']] },
    secretary: { memberships: [['sekretariat', 'PIMPINAN']] },
    member: { memberships: [['tim-a', 'ANGGOTA']] }, updater: { permissions: [['PROGRAM_MANAGE', null]] }, admin: { admin: true },
  };
  prisma.orgUnit.findMany.mockResolvedValue(units);
  prisma.user.findUnique.mockImplementation(async ({ where }) => userFor(where.id));
  prisma.unitMembership.findMany.mockImplementation(async ({ where }) => membershipsFor(where.userId));
  prisma.userPermission.findMany.mockImplementation(async ({ where }) => permissionsFor(where.userId));
  tasks.countTasksByUnit.mockImplementation(async (ids) => new Map(ids.map((id) => [id, id === 'tim-a' ? { total: 4, done: 1, late: 2 } : id === 'tim-b' ? { total: 1, done: 1, late: 0 } : { total: 0, done: 0, late: 0 }])));
  tasks.trendByWeek.mockResolvedValue([{ week_start: '2026-11-09', done: 2, late: 1 }]);
  workspace.listMilestones.mockImplementation(async (id) => id === 'tim-a' ? [milestone, { ...milestone, id: 'old', target_date: '2026-10-10' }, { ...milestone, id: 'done', is_late: false }] : []);
  workspace.listTasks.mockImplementation(async (id) => ({ data: id === 'tim-a' ? [task('late', '2026-11-01'), task('late-2', '2026-11-10'), task('today', '2026-11-16', 'BERJALAN', false), task('done', '2026-11-30', 'SELESAI', false), task('old', '2026-10-31'), task('no-due', null)] : [], meta: { total: id === 'tim-a' ? 6 : 0 } }));
  queue.overdueStages.mockImplementation(async (scope) => scope.includes('DPPM') ? [{ schedule_id: 'stage-a', program_id: 'program-a', planned_end: '2026-10-01' }] : []);
  queue.pencairanNeedAction.mockImplementation(async (scope) => scope.includes('DPPM') ? [
    { program_id: 'program-a', program_name: 'Program A', tahap: 'TAHAP_1', status: 'DIKEMBALIKAN_PMO', proposals: [{ id: 'proposal-a', status: 'DIKEMBALIKAN_PMO' }, { id: 'proposal-b', status: 'DIKEMBALIKAN_PMO' }] },
    { program_id: 'program-a', program_name: 'Program A', tahap: 'TAHAP_2', status: 'DIKEMBALIKAN_LPDP', proposals: [{ id: 'proposal-a', status: 'DIKEMBALIKAN_LPDP' }] },
    { program_id: 'program-a', status: 'MENUNGGU_PENCAIRAN', proposals: [{ id: 'pending' }] },
  ] : []);
  programs.getSummary.mockImplementation(async ({ operatorDirektorat }) => ({ status_count: { perumusan: 1, ongoing: 2, finished: 3 }, direktorat_stats: [{ name: operatorDirektorat[0], anggaran: operatorDirektorat[0] === 'DBTPP' ? 0 : 300, realisasi: 100 }] }));
});

describe('Monitoring: agregasi melalui fungsi baca pemilik domain', () => {
  test('Ditjen menjumlahkan seluruh turunan, dan Sekretariat tidak memiliki angka program', async () => {
    const data = await services.getOverview(accessFor('leader'), { month: '2026-11' });
    expect(data.attention).toEqual({ overdue_stages: 1, late_tasks: 2, late_milestones: 1, returned_pencairan: 3 });
    expect(data.rows.find((r) => r.unit_id === 'dppm')).toMatchObject({ task_progress: { total: 5, done: 2, percent: 40 }, programs_active: 3, serapan_percent: 33.3, overdue_stages: 1 });
    expect(data.rows.find((r) => r.unit_id === 'dbtpp').serapan_percent).toBe(0);
    expect(data.rows.find((r) => r.unit_id === 'sekretariat')).toMatchObject({ holds_programs: false, programs_active: null, overdue_stages: null, serapan_percent: null });
    expect(tasks.countTasksByUnit).toHaveBeenCalledWith(expect.arrayContaining(['tim-a', 'subbagian']), { from: '2026-11-01', to: '2026-11-30' });
  });
  test('pimpinan direktorat terkunci meski punya permission program ALL', async () => {
    const scope = await services.getScope(accessFor('director'));
    expect(scope.selectable.DITJEN).toBe(false);
    expect(scope.selectable.TIM.map((u) => u.id)).toEqual(['tim-a', 'tim-b']);
    const data = await services.getOverview(accessFor('director'), { month: '2026-11' });
    expect(data.breadcrumb.map((u) => u.id)).toEqual(['dppm']);
    expect(data.rows.every((r) => r.programs_active === null)).toBe(true);
    expect(queue.overdueStages).toHaveBeenCalledWith(['DPPM']);
  });
  test('koordinator tidak mewarisi data program direktorat dan hanya membuka timnya', async () => {
    const data = await services.getOverview(accessFor('coordinator'), { month: '2026-11' });
    expect(data.level).toBe('TIM'); expect(data.rows).toEqual([]);
    expect(data.attention).toMatchObject({ overdue_stages: 0, returned_pencairan: 0 });
    expect(queue.overdueStages).not.toHaveBeenCalled(); expect(programs.getSummary).not.toHaveBeenCalled();
    expect((await services.getScope(accessFor('coordinator'))).selectable.TIM.map((u) => u.id)).toEqual(['tim-a']);
  });
  test('tim: PIC utama, bulan terpilih, milestone baca saja; tanpa tenggat dikecualikan', async () => {
    const data = await services.getTeam(accessFor('leader'), 'tim-a', { month: '2026-11' });
    expect(data.by_pic).toEqual([{ user: { id: 'pic', name: 'PIC A' }, total: 4, done: 1, late: 2, state: 'LATE' }]);
    expect(data.milestones).toHaveLength(2); expect(data.milestones.every((m) => !m.can_delete)).toBe(true);
    const detail = await services.getAttentionDetail(accessFor('leader'), 'late_tasks', { month: '2026-11' });
    expect(detail.map((t) => t.id)).toEqual(['late', 'late-2']);
    expect(detail[0]).not.toHaveProperty('permissions');
  });
  test('detail milestone dan pencairan sejalan dengan jumlah perhatian', async () => {
    const access = accessFor('leader'), query = { month: '2026-11' };
    const data = await services.getOverview(access, query);
    for (const kind of ['overdue_stages', 'late_tasks', 'late_milestones', 'returned_pencairan']) {
      expect(await services.getAttentionDetail(access, kind, query)).toHaveLength(data.attention[kind]);
    }
    expect((await services.getAttentionDetail(access, 'returned_pencairan', query)).map((r) => r.tahap)).toEqual(['TAHAP_1', 'TAHAP_1', 'TAHAP_2']);
  });
  test('detail tidak terpotong pada 100 tugas', async () => {
    workspace.listTasks.mockImplementation(async (id, access, { page }) => ({ data: Array.from({ length: page === 1 ? 100 : 1 }, (_, i) => task(`t-${page}-${i}`, '2026-11-01')), meta: { total: 101 } }));
    expect(await services.getAttentionDetail(accessFor('coordinator'), 'late_tasks', { month: '2026-11' })).toHaveLength(101);
  });
  test('bulan kabisat memakai batas kalender yang benar', async () => {
    await services.getOverview(accessFor('coordinator'), { month: '2028-02' });
    expect(tasks.countTasksByUnit).toHaveBeenCalledWith(['tim-a'], { from: '2028-02-01', to: '2028-02-29' });
  });
  test('tren langsung meneruskan subtree dan jumlah minggu ke A', async () => {
    const data = await services.getTrend(accessFor('secretary'), { weeks: '4' });
    expect(tasks.trendByWeek).toHaveBeenCalledWith(['sekretariat', 'bagian', 'subbagian'], { weeks: 4 });
    expect(data).toEqual([{ week_start: '2026-11-09', done: 2, late: 1 }]);
  });
  test('koordinator Bagian hanya memantau unitnya, bukan Subbagian lain', async () => {
    accounts.coordinator.memberships = [['bagian', 'KOORDINATOR']];
    const access = accessFor('coordinator');
    const scope = await services.getScope(access);
    expect(scope.selectable.TIM.map((u) => u.id)).toEqual(['bagian']);
    const overview = await services.getOverview(access, { month: '2026-11' });
    expect(overview.rows).toEqual([]);
    expect(tasks.countTasksByUnit).toHaveBeenCalledWith(['bagian'], expect.any(Object));
    await expect(services.getTeam(access, 'subbagian')).rejects.toMatchObject({ statusCode: 404 });
  });
  test('PIC sesuai jadwal, target selesai, dan bulan kosong tidak ditandai terlambat', async () => {
    workspace.listTasks.mockResolvedValue({ data: [task('done', '2026-11-12', 'SELESAI', false)], meta: { total: 1 } });
    const data = await services.getTeam(accessFor('coordinator'), 'tim-a', { month: '2026-11' });
    expect(data.by_pic[0]).toMatchObject({ total: 1, done: 1, late: 0, state: 'ON_TRACK' });
    const empty = await services.getTeam(accessFor('coordinator'), 'tim-a', { month: '2001-02' });
    expect(empty).toEqual({ by_pic: [], milestones: [] });
  });
});

describe('Endpoint HTTP memakai JWT, loadAccess, dan buildAccessContext asli', () => {
  let server, base;
  const tokens = new Map();
  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'monitoring-tests-secret-at-least-32-characters';
    const app = express(); app.use('/api/monitoring', router);
    app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    base = `http://127.0.0.1:${server.address().port}/api/monitoring`;
  });
  afterAll(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
  async function request(path, account, method = 'GET') {
    if (account && !tokens.has(account)) tokens.set(account, jwt.sign({ userId: account, role: null }, process.env.JWT_SECRET, getJwtSignOptions()));
    const response = await fetch(`${base}${path}`, { method, headers: account ? { Authorization: `Bearer ${tokens.get(account)}` } : {} });
    return { status: response.status, body: response.headers.get('content-type')?.includes('json') ? await response.json() : null };
  }
  const paths = ['/scope', '/overview?month=2026-11', '/attention/late_tasks?month=2026-11', '/team/tim-a?month=2026-11', '/trend'];
  test.each(paths)('tanpa sesi: %s ditolak 401', async (path) => expect((await request(path)).status).toBe(401));
  test.each(['member', 'updater'])('%s ditolak pada semua endpoint, tanpa membaca isi domain', async (account) => {
    for (const path of paths) expect((await request(path, account)).status).toBe(403);
    expect(tasks.countTasksByUnit).not.toHaveBeenCalled(); expect(workspace.listTasks).not.toHaveBeenCalled(); expect(queue.overdueStages).not.toHaveBeenCalled();
  });
  // Model akses baru: admin sistem = akses penuh, Monitoring level DITJEN (dihitung di buildAccessContext).
  test.each(paths)('admin sistem: %s lolos 200 dengan envelope data', async (path) => {
    const result = await request(path, 'admin'); expect(result.status).toBe(200); expect(result.body).toHaveProperty('data');
  });
  test.each(paths)('pimpinan Ditjen: %s lolos 200 dengan envelope data', async (path) => {
    const result = await request(path, 'leader'); expect(result.status).toBe(200); expect(result.body).toHaveProperty('data');
  });
  test.each(['/overview?unit_id=dhk', '/attention/overdue_stages?unit_id=ditjen', '/team/tim-c', '/trend?unit_id=sekretariat', '/overview?unit_id=missing'])('direktur scope 404: %s', async (path) => expect((await request(path, 'director')).status).toBe(404));
  test.each(['/overview?unit_id=dppm', '/attention/late_tasks?unit_id=tim-b', '/team/tim-c', '/trend?unit_id=ditjen'])('koordinator scope 404: %s', async (path) => expect((await request(path, 'coordinator')).status).toBe(404));
  test('multi-tim memilih akar sendiri tanpa dapat naik ke direktorat', async () => {
    expect((await request('/scope', 'multi')).body.data.root_units.map((u) => u.id)).toEqual(['tim-a', 'tim-c']);
    expect((await request('/team/tim-c?month=2026-11', 'multi')).status).toBe(200);
    expect((await request('/overview?unit_id=dppm', 'multi')).status).toBe(404);
  });
  test.each(['/overview?month=2026-13', '/overview?month=2026-1', '/overview?month=', '/overview?month=0000-01', '/overview?month=2026-11&month=2026-12', '/attention/unknown', '/team/ditjen', '/trend?weeks=0', '/trend?weeks=53', '/trend?weeks=1.5', '/trend?weeks=abc', '/trend?weeks=1&weeks=2'])('validasi input %s', async (path) => expect((await request(path, 'leader')).status).toBe(path === '/team/ditjen' ? 404 : 400));
  test('pencabutan keanggotaan berlaku dengan JWT yang sama', async () => {
    expect((await request('/scope', 'director')).status).toBe(200);
    accounts.director.memberships = [];
    expect((await request('/scope', 'director')).status).toBe(403);
  });
  test('unit nonaktif tidak dapat dibaca, termasuk oleh Ditjen', async () => {
    prisma.orgUnit.findMany.mockResolvedValue(units.filter((u) => u.id !== 'tim-a'));
    expect((await request('/team/tim-a', 'leader')).status).toBe(404);
  });
  test.each(['POST', 'PUT', 'PATCH', 'DELETE'])('endpoint tidak menyediakan mutasi %s', async (method) => expect((await request('/overview', 'leader', method)).status).toBe(404));
});
