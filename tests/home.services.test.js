// Jalur E (Beranda): aturan hitung dan pembatasan cakupan /api/home di level service.
jest.mock('../backend/src/config/prisma', () => ({
  workTask: { findMany: jest.fn() },
  programTask: { findMany: jest.fn() },
  milestone: { findMany: jest.fn() },
  orgUnit: { findMany: jest.fn() },
  activityLog: { findMany: jest.fn() },
  programStageHistory: { findMany: jest.fn() },
}));
jest.mock('../backend/src/modules/program-queue/program-queue.queries', () => ({
  stageItems: jest.fn(),
  overdueStages: jest.fn(),
  dueStages: jest.fn(),
  proposalsNeedMove: jest.fn(),
  pencairanNeedAction: jest.fn(),
}));

const prisma = require('../backend/src/config/prisma');
const queue = require('../backend/src/modules/program-queue/program-queue.queries');
const { buildAccessContext } = require('../backend/src/modules/access/access.services');
const home = require('../backend/src/modules/home/home.services');

const NOW = new Date('2026-11-16T03:00:00Z'); // Senin 16 Nov 2026, 10.00 WIB
const TODAY = '2026-11-16';
const d = (iso) => new Date(`${iso}T00:00:00.000Z`);

const UNITS = [
  { id: 'ditjen', parentId: null, name: 'Ditjen', code: 'ditjen', type: 'DITJEN', direktoratCode: null, hasWorkspace: false },
  { id: 'dppm', parentId: 'ditjen', name: 'DPPM', code: 'dppm', type: 'DIREKTORAT', direktoratCode: 'DPPM', hasWorkspace: false },
  { id: 'tim-riset', parentId: 'dppm', name: 'Tim Riset', code: 'tim-riset', type: 'TIM', direktoratCode: null, hasWorkspace: true },
  { id: 'tim-lain', parentId: 'dppm', name: 'Tim Lain', code: 'tim-lain', type: 'TIM', direktoratCode: null, hasWorkspace: true },
];

function accessFor({ permissions = [], memberships = [], isSystemAdmin = false } = {}) {
  return buildAccessContext({
    user: { id: 'u1', name: 'Pengguna Uji', email: 'u1@test', role: null, isSystemAdmin },
    permissions: permissions.map(([permission, scopeDirektorat]) => ({ permission, scopeDirektorat })),
    memberships: memberships.map(([unitId, role]) => ({ unitId, role })),
    units: UNITS,
  });
}

const stage = (id, program, end, extra = {}) => ({
  program_id: program, program_name: `Program ${program}`, schedule_id: id, stage_name: `Tahap ${id}`, planned_end: end, ...extra,
});

beforeEach(() => {
  jest.resetAllMocks();
  prisma.workTask.findMany.mockResolvedValue([]);
  prisma.programTask.findMany.mockResolvedValue([]);
  prisma.milestone.findMany.mockResolvedValue([]);
  prisma.orgUnit.findMany.mockResolvedValue([]);
  prisma.activityLog.findMany.mockResolvedValue([]);
  prisma.programStageHistory.findMany.mockResolvedValue([]);
  queue.stageItems.mockResolvedValue([]);
  queue.overdueStages.mockResolvedValue([]);
  queue.dueStages.mockResolvedValue([]);
  queue.proposalsNeedMove.mockResolvedValue([]);
  queue.pencairanNeedAction.mockResolvedValue([]);
});

describe('computeTaskStats', () => {
  const range = { key: 'week', start: '2026-11-16', end: '2026-11-22' };
  const tasks = [
    { status: 'BERJALAN', dueDate: d('2026-11-10'), completedAt: null }, // terlambat (di luar periode) -> aktif + late
    { status: 'BELUM_MULAI', dueDate: d('2026-11-16'), completedAt: null }, // hari ini -> aktif + 3 hari
    { status: 'BERJALAN', dueDate: d('2026-11-19'), completedAt: null }, // +3 hari -> aktif + 3 hari
    { status: 'BERJALAN', dueDate: d('2026-11-20'), completedAt: null }, // +4 hari -> aktif saja
    { status: 'BERJALAN', dueDate: d('2026-12-05'), completedAt: null }, // di luar periode -> tidak dihitung
    { status: 'BERJALAN', dueDate: null, completedAt: null }, // tanpa tenggat -> tidak dihitung
    { status: 'SELESAI', dueDate: d('2026-11-01'), completedAt: new Date('2026-11-15T18:00:00Z') }, // 17 Nov 01.00 WIB -> done
    { status: 'SELESAI', dueDate: d('2026-11-01'), completedAt: new Date('2026-11-15T16:00:00Z') }, // 15 Nov 23.00 WIB -> bukan periode
  ];

  it('mengikuti definisi kontrak 5.6 dengan tanggal Jakarta', () => {
    expect(home.computeTaskStats(tasks, { today: TODAY, range })).toEqual({ active: 4, done: 1, late: 1, due_3_days: 2 });
  });

  it('bulan ini memperluas tugas aktif dan selesai', () => {
    const month = { key: 'month', start: '2026-11-01', end: '2026-11-30' };
    expect(home.computeTaskStats(tasks, { today: TODAY, range: month })).toEqual({ active: 4, done: 2, late: 1, due_3_days: 2 });
  });
});

describe('getSummary', () => {
  it('hanya menghitung tugas PIC/pendukung di unit yang terlihat dan menyusun label unit + direktorat', async () => {
    const access = accessFor({ memberships: [['tim-riset', 'KOORDINATOR']] });
    prisma.orgUnit.findMany.mockResolvedValue([{ direktoratCode: 'DPPM' }]);
    prisma.workTask.findMany.mockResolvedValue([{ status: 'BERJALAN', dueDate: d('2026-11-10'), completedAt: null }]);

    const result = await home.getSummary(access, { period: 'week', now: NOW });

    expect(result.greeting).toEqual({ name: 'Pengguna Uji', date: TODAY, memberships_label: 'Tim Riset (Koordinator) · DPPM' });
    expect(result.task_stats).toEqual({ active: 1, done: 0, late: 1, due_3_days: 0 });
    const { where } = prisma.workTask.findMany.mock.calls[0][0];
    expect(where.archivedAt).toBeNull();
    // Unit terlihat = semua tim satu direktorat (baca); tugas tetap hanya yang PIC/pendukungnya pengguna.
    expect(where.unitId.in.sort()).toEqual(['dppm', 'tim-lain', 'tim-riset']);
    expect(where.OR).toEqual([{ picUserId: 'u1' }, { supporters: { some: { userId: 'u1' } } }]);
  });

  it('tugas program (saya PIC) ikut dihitung dalam angka "Tugas saya"', async () => {
    const access = accessFor({ memberships: [['tim-riset', 'ANGGOTA']] });
    prisma.workTask.findMany.mockResolvedValue([{ status: 'BERJALAN', dueDate: d('2026-11-18'), completedAt: null }]);
    prisma.programTask.findMany.mockResolvedValue([
      { status: 'BELUM_MULAI', dueDate: d('2026-11-12'), completedAt: null },
      { status: 'SELESAI', dueDate: d('2026-11-12'), completedAt: new Date('2026-11-16T02:00:00Z') },
    ]);

    const result = await home.getSummary(access, { period: 'week', now: NOW });

    expect(result.task_stats).toEqual({ active: 2, done: 1, late: 1, due_3_days: 1 });
    const { where } = prisma.programTask.findMany.mock.calls[0][0];
    expect(where.picUserId).toBe('u1');
    expect(where.archivedAt).toBeNull();
    expect(where.subMilestone).toEqual({ archivedAt: null, milestone: { archivedAt: null, program: { archivedAt: null } } });
  });

  it('pengguna tanpa unit tidak membaca tugas tim sama sekali', async () => {
    const result = await home.getSummary(accessFor(), { period: 'week', now: NOW });
    expect(prisma.workTask.findMany).not.toHaveBeenCalled();
    expect(result.task_stats).toEqual({ active: 0, done: 0, late: 0, due_3_days: 0 });
    expect(result.greeting.memberships_label).toBe('');
  });
});

describe('getMyWork', () => {
  const taskRow = (id, due, status = 'BERJALAN') => ({
    id, unitId: 'tim-riset', title: `Tugas ${id}`, status, dueDate: due ? d(due) : null,
    unit: { name: 'Tim Riset' }, pic: { id: 'u1', name: 'Pengguna Uji' }, milestone: null,
  });

  it('tugas: terlambat dulu lalu tenggat terdekat, maksimal 10, total dikirim', async () => {
    const access = accessFor({ memberships: [['tim-riset', 'ANGGOTA']] });
    const rows = [taskRow('c', '2026-11-20'), taskRow('a', '2026-11-02'), taskRow('b', '2026-11-16')];
    for (let i = 0; i < 9; i += 1) rows.push(taskRow(`x${i}`, '2026-11-21'));
    prisma.workTask.findMany.mockResolvedValue(rows);

    const result = await home.getMyWork(access, { period: 'week', now: NOW });

    expect(result.team_tasks).toHaveLength(10);
    expect(result.team_tasks.slice(0, 3).map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(result.team_tasks[0]).toMatchObject({ is_late: true, unit_name: 'Tim Riset', due_date: '2026-11-02' });
    expect(result.totals.team_tasks).toBe(12);
    const { where } = prisma.workTask.findMany.mock.calls[0][0];
    expect(where.status).toEqual({ not: 'SELESAI' });
    expect(where.dueDate.lte).toEqual(d('2026-11-22')); // akhir minggu; tanpa batas bawah agar yang terlambat ikut
    expect(where.dueDate.gte).toBeUndefined();
  });

  it('update program hanya untuk direktorat dengan PROGRAM_STAGE_UPDATE; overdue lebih dulu', async () => {
    const access = accessFor({ permissions: [['PROGRAM_STAGE_UPDATE', 'DPPM'], ['PENCAIRAN_UPDATE', 'DHK']] });
    queue.overdueStages.mockResolvedValue([{ ...stage('s1', 'p1', '2026-11-10'), days_late: 6 }]);
    queue.dueStages.mockResolvedValue([
      { ...stage('s3', 'p1', '2026-11-20'), days_left: 4 },
      { ...stage('s2', 'p2', '2026-11-17'), days_left: 1 },
    ]);

    const result = await home.getMyWork(access, { period: 'week', now: NOW });

    expect(queue.stageItems).toHaveBeenCalledTimes(1);
    expect(queue.stageItems).toHaveBeenCalledWith(['DPPM'], { today: TODAY });
    expect(queue.overdueStages.mock.calls[0][0]).toEqual(['DPPM']);
    expect(result.program_update_direktorats).toEqual(['DPPM']);
    expect(result.program_updates.map((u) => [u.kind, u.schedule_id])).toEqual([
      ['STAGE_OVERDUE', 's1'], ['STAGE_DUE', 's2'], ['STAGE_DUE', 's3'],
    ]);
    expect(result.program_updates[0]).toEqual({
      kind: 'STAGE_OVERDUE', program_id: 'p1', program_name: 'Program p1', schedule_id: 's1',
      stage_name: 'Tahap s1', direktorat: 'DPPM', date: '2026-11-10', days_late: 6,
    });
  });

  it('tugas program: hanya PIC, belum selesai, tenggat s.d. akhir periode, diurutkan dan dibatasi 10', async () => {
    const access = accessFor();
    const row = (id, due) => ({
      id, title: `Tugas ${id}`, status: 'BERJALAN', dueDate: d(due),
      subMilestone: { title: 'Sub A', milestone: { title: 'Milestone A', program: { id: 'p1', name: 'Program p1', direktorat: 'DPPM' } } },
    });
    const rows = [row('b', '2026-11-20'), row('a', '2026-11-03')];
    for (let i = 0; i < 10; i += 1) rows.push(row(`x${i}`, '2026-11-21'));
    prisma.programTask.findMany.mockResolvedValue(rows);

    const result = await home.getMyWork(access, { period: 'week', now: NOW });

    expect(result.program_tasks).toHaveLength(10);
    expect(result.totals.program_tasks).toBe(12);
    expect(result.program_tasks[0]).toEqual({
      id: 'a', program_id: 'p1', program_name: 'Program p1', direktorat: 'DPPM', title: 'Tugas a', status: 'BERJALAN',
      due_date: '2026-11-03', is_late: true, milestone_title: 'Milestone A', sub_milestone_title: 'Sub A',
    });
    const { where } = prisma.programTask.findMany.mock.calls[0][0];
    expect(where.picUserId).toBe('u1');
    expect(where.status).toEqual({ not: 'SELESAI' });
    expect(where.dueDate.lte).toEqual(d('2026-11-22'));
  });

  it('ringkasan antrean per direktorat menghitung overdue dan jatuh tempo', async () => {
    const access = accessFor({ permissions: [['PROGRAM_STAGE_UPDATE', 'DPPM']] });
    queue.overdueStages.mockResolvedValue([{ ...stage('s1', 'p1', '2026-11-10'), days_late: 6 }, { ...stage('s4', 'p3', '2026-11-11'), days_late: 5 }]);
    queue.dueStages.mockResolvedValue([{ ...stage('s2', 'p2', '2026-11-17'), days_left: 1 }]);
    const result = await home.getMyWork(access, { period: 'week', now: NOW });
    expect(result.program_update_summary).toEqual([{ direktorat: 'DPPM', overdue: 2, due: 1 }]);
  });

  it('tanpa izin tahapan tidak memanggil antrean program sama sekali', async () => {
    const access = accessFor({ permissions: [['PROGRAM_VIEW', null], ['PENCAIRAN_UPDATE', 'DHK']] });
    const result = await home.getMyWork(access, { period: 'month', now: NOW });
    expect(queue.stageItems).not.toHaveBeenCalled();
    expect(result.program_updates).toEqual([]);
    expect(result.program_update_direktorats).toEqual([]);
    expect(result.program_update_summary).toEqual([]);
  });
});

describe('getAttention', () => {
  it('memakai programViewScope dan membatasi 5 teratas', async () => {
    const access = accessFor({ permissions: [['PROGRAM_VIEW', 'DPPM']] });
    queue.overdueStages.mockResolvedValue(
      Array.from({ length: 7 }, (_, i) => ({ ...stage(`s${i}`, `p${i}`, '2026-11-01'), days_late: i + 1 })),
    );
    queue.proposalsNeedMove.mockResolvedValue([
      { program_id: 'p1', program_name: 'A', stage_name: 'Kontrak', proposal_count: 18, max_days_in_stage: 40, proposal_ids: ['x'] },
    ]);
    queue.pencairanNeedAction.mockResolvedValue([
      { program_id: 'p1', program_name: 'A', tahap: 'TAHAP_1', status: 'VERIFIKASI_PMO', proposal_count: 5, proposals: [] },
      { program_id: 'p2', program_name: 'B', tahap: 'TAHAP_1', status: 'DIKEMBALIKAN_PMO', proposal_count: 3, proposals: [] },
    ]);

    const result = await home.getAttention(access, { now: NOW });

    for (const fn of [queue.overdueStages, queue.proposalsNeedMove, queue.pencairanNeedAction]) {
      expect(fn.mock.calls[0][0]).toEqual(['DPPM']);
    }
    expect(result.overdue_stages).toHaveLength(5);
    expect(result.overdue_stages[0].days_late).toBe(7); // paling lama terlambat di atas
    expect(result.proposals_need_update).toEqual([
      { program_id: 'p1', program_name: 'A', stage_name: 'Kontrak', proposal_count: 18, max_days_in_stage: 40 },
    ]);
    expect(result.pencairan.map((p) => p.status)).toEqual(['DIKEMBALIKAN_PMO', 'VERIFIKASI_PMO']);
    expect(result.totals).toEqual({ overdue_stages: 7, proposals_need_update: 18, pencairan: 8 });
  });

  it('pengguna tanpa cakupan program mendapat daftar kosong tanpa query', async () => {
    const result = await home.getAttention(accessFor(), { now: NOW });
    expect(queue.overdueStages).not.toHaveBeenCalled();
    expect(result.overdue_stages).toEqual([]);
    expect(result.totals).toEqual({ overdue_stages: 0, proposals_need_update: 0, pencairan: 0 });
  });

  it('cakupan semua direktorat diterjemahkan ke tiga kode', async () => {
    await home.getAttention(accessFor({ permissions: [['PROGRAM_VIEW', null]] }), { now: NOW });
    expect(queue.overdueStages.mock.calls[0][0]).toEqual(['DPPM', 'DHK', 'DBTPP']);
  });
});

describe('model akses baru di Beranda', () => {
  it('milestone tim saya: hanya unit keanggotaan, belum 100%, target <= +7 hari, terlambat dulu', async () => {
    const access = accessFor({ memberships: [['tim-riset', 'ANGGOTA']] });
    prisma.milestone.findMany.mockResolvedValue([
      { id: 'm-soon', unitId: 'tim-riset', title: 'B Evaluasi', targetDate: d('2026-11-20'), unit: { name: 'Tim Riset' }, tasks: [{ status: 'SELESAI' }, { status: 'BERJALAN' }] },
      { id: 'm-late', unitId: 'tim-riset', title: 'A Laporan', targetDate: d('2026-11-12'), unit: { name: 'Tim Riset' }, tasks: [{ status: 'BERJALAN' }] },
      { id: 'm-done', unitId: 'tim-riset', title: 'Selesai', targetDate: d('2026-11-18'), unit: { name: 'Tim Riset' }, tasks: [{ status: 'SELESAI' }] },
    ]);
    const result = await home.getMyWork(access, { period: 'week', now: NOW });
    expect(result.milestones.map((m) => m.id)).toEqual(['m-late', 'm-soon']);
    expect(result.milestones[0]).toMatchObject({ is_late: true, days_left: -4, progress: { total: 1, done: 0, percent: 0 } });
    expect(result.milestones[1]).toMatchObject({ is_late: false, days_left: 4, progress: { total: 2, done: 1, percent: 50 } });
    expect(result.totals.milestones).toBe(2);
    const { where } = prisma.milestone.findMany.mock.calls[0][0];
    expect(where.unitId.in).toEqual(['tim-riset']);
    expect(where.targetDate.lte).toEqual(d('2026-11-23'));
    // Tiga blok terpisah, tidak digabung.
    expect(Object.keys(result)).toEqual(expect.arrayContaining(['team_tasks', 'milestones', 'program_updates']));
  });

  it('pimpinan tidak mendapat blok milestone dari unit di bawahnya (bukan tim saya)', async () => {
    await home.getMyWork(accessFor({ memberships: [['dppm', 'PIMPINAN']] }), { period: 'week', now: NOW });
    expect(prisma.milestone.findMany).not.toHaveBeenCalled();
  });

  it('admin sistem: perhatian program memakai semua direktorat', async () => {
    await home.getAttention(accessFor({ isSystemAdmin: true }), { now: NOW });
    expect(queue.overdueStages.mock.calls[0][0]).toEqual(['DPPM', 'DHK', 'DBTPP']);
  });
});

describe('getActivity', () => {
  it('membatasi ActivityLog ke unit terlihat dan direktorat dalam cakupan', async () => {
    const access = accessFor({ permissions: [['PROGRAM_VIEW', 'DHK']], memberships: [['tim-riset', 'ANGGOTA']] });
    await home.getActivity(access, { limit: 20 });
    const { where, take } = prisma.activityLog.findMany.mock.calls[0][0];
    expect(take).toBe(20);
    expect(where.OR).toEqual([
      // Aktivitas ruang kerja: semua tim di direktorat yang sama (aturan baca satu direktorat).
      { unitId: { in: ['tim-riset', 'dppm', 'tim-lain'] }, entityType: { in: ['WorkTask', 'Milestone', 'WorkLink', 'WorkLinkGroup'] } },
      { unitId: { in: ['tim-riset', 'dppm', 'tim-lain'] }, entityType: 'OrgUnit', action: { startsWith: 'task.' } },
      { direktorat: { in: ['DHK'] }, entityType: { in: ['Program', 'ProgramStageSchedule', 'Proposal', 'Pencairan'] } },
    ]);
    expect(prisma.programStageHistory.findMany.mock.calls[0][0].where).toEqual({
      program: { archivedAt: null, direktorat: { in: ['DHK'] } },
    });
  });

  it('tanpa unit dan tanpa cakupan program: tidak ada query, hasil kosong', async () => {
    const result = await home.getActivity(accessFor(), {});
    expect(prisma.activityLog.findMany).not.toHaveBeenCalled();
    expect(prisma.programStageHistory.findMany).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  it('menggabungkan log dan riwayat tahapan, urut terbaru, dengan tautan detail', async () => {
    const access = accessFor({ permissions: [['PROGRAM_VIEW', null]], memberships: [['tim-riset', 'ANGGOTA']] });
    prisma.activityLog.findMany.mockResolvedValue([
      { id: 'l1', action: 'task.update', entityType: 'WorkTask', entityId: 't1', unitId: 'tim-riset', programId: null,
        summary: 'memperbarui tugas "A"', createdAt: new Date('2026-11-16T02:00:00Z'), actor: { id: 'u2', name: 'Budi' } },
      { id: 'l2', action: 'program.schedule.update', entityType: 'ProgramStageSchedule', entityId: 's1', unitId: null,
        programId: 'p1', summary: 'memperbarui jadwal', createdAt: new Date('2026-11-15T02:00:00Z'), actor: null },
    ]);
    prisma.programStageHistory.findMany.mockResolvedValue([
      { id: 'h1', programId: 'p9', enteredAt: new Date('2026-11-16T01:00:00Z'), program: { name: 'Riset Pangan' },
        stageMaster: { name: 'Review' }, movedBy: { id: 'u3', name: 'Sari' } },
    ]);

    const result = await home.getActivity(access, { limit: 2 });

    expect(result.map((r) => r.id)).toEqual(['l1', 'stage-history:h1']);
    expect(result[0]).toMatchObject({ actor: { id: 'u2', name: 'Budi' }, link: '/ruang-kerja/tim/tim-riset?task=t1' });
    expect(result[1]).toMatchObject({
      summary: 'memindahkan program "Riset Pangan" ke tahap "Review"', link: '/program/p9', entity_type: 'ProgramStageHistory',
    });
  });

  it('tautan per jenis entitas', () => {
    expect(home.activityLink({ entityType: 'Milestone', unitId: 'u', entityId: 'm' })).toBe('/ruang-kerja/tim/u?tab=milestone');
    expect(home.activityLink({ entityType: 'WorkLink', unitId: 'u', entityId: 'l' })).toBe('/ruang-kerja/tim/u?tab=tautan');
    expect(home.activityLink({ entityType: 'WorkTask', action: 'task.archive', unitId: 'u', entityId: 't' })).toBe('/ruang-kerja/tim/u');
    expect(home.activityLink({ entityType: 'Proposal', programId: null, entityId: 'x' })).toBe('/program?tab=proposal');
    expect(home.activityLink({ entityType: 'User', entityId: 'x' })).toBeNull();
  });
});
