jest.mock('../backend/src/config/prisma', () => ({
  orgUnit: { findFirst: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
  unitMembership: { findMany: jest.fn() },
  workTask: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn(), aggregate: jest.fn(), create: jest.fn(), update: jest.fn() },
  workTaskSupporter: { deleteMany: jest.fn() },
  milestone: { findFirst: jest.fn(), findMany: jest.fn(), aggregate: jest.fn(), create: jest.fn(), update: jest.fn() },
  workLinkGroup: { findFirst: jest.fn(), findMany: jest.fn(), aggregate: jest.fn(), create: jest.fn(), update: jest.fn() },
  workLink: { findFirst: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  activityLog: { findMany: jest.fn() },
  $transaction: jest.fn(),
}));

jest.mock('../backend/src/lib/activityLog', () => ({
  logActivity: jest.fn().mockResolvedValue(null),
}));

const prisma = require('../backend/src/config/prisma');
const service = require('../backend/src/modules/workspace/workspace.services');
const { logActivity } = require('../backend/src/lib/activityLog');

const memberAccess = (overrides = {}) => ({
  userId: 'member-1',
  memberships: [{ unitId: 'unit-1', role: 'ANGGOTA' }],
  visibleUnitIds: new Set(['unit-1']),
  editableUnitIds: new Set(),
  memberUnitIds: new Set(['unit-1']),
  ...overrides,
});
const unit = { id: 'unit-1', isActive: true, hasWorkspace: true, taskCreatePolicy: 'SEMUA_ANGGOTA' };
/** Milestone CUSTOM milik unit-1 (redesign: setiap to-do wajib melekat ke milestone). */
const customMilestone = { id: 'ms-1', kind: 'CUSTOM', unitId: 'unit-1', programId: null, title: 'Milestone', targetDate: new Date('2026-12-31T00:00:00.000Z'), tasks: [], program: null };

beforeEach(() => {
  jest.clearAllMocks();
  prisma.orgUnit.findFirst.mockResolvedValue(unit);
});

describe('milestone mendatang', () => {
  const NOW = new Date('2026-11-16T03:00:00Z'); // Senin 16 Nov 2026, 10.00 WIB
  const d = (iso) => new Date(`${iso}T00:00:00.000Z`);
  const ms = (id, unitId, target, statuses = []) => ({
    id, unitId, title: `Milestone ${id}`, targetDate: d(target), tasks: statuses.map((status) => ({ status })),
  });
  beforeEach(() => { jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate'] }); });
  afterEach(() => { jest.useRealTimers(); });

  it('listUpcomingMilestones: rentang 7/14 hari, hanya unit terlihat, dikelompokkan per tim, tim saya dulu', async () => {
    const access = memberAccess({ visibleUnitIds: new Set(['unit-1', 'unit-2']) });
    prisma.orgUnit.findMany.mockResolvedValue([{ id: 'unit-2', name: 'Tim Lain' }, { id: 'unit-1', name: 'Tim Riset' }]);
    prisma.milestone.findMany.mockResolvedValue([
      ms('a', 'unit-2', '2026-11-17'),
      ms('b', 'unit-1', '2026-11-25', ['SELESAI']),
      ms('c', 'unit-1', '2026-11-28'),
    ]);

    const result = await service.listUpcomingMilestones(access, '14');

    expect(prisma.orgUnit.findMany.mock.calls[0][0].where).toEqual({ id: { in: ['unit-1', 'unit-2'] }, isActive: true, hasWorkspace: true });
    expect(prisma.milestone.findMany.mock.calls[0][0].where.targetDate).toEqual({ gte: d('2026-11-16'), lte: d('2026-11-30') });
    expect(result).toMatchObject({ days: 14, start: '2026-11-16', end: '2026-11-30', total: 3 });
    expect(result.teams.map((t) => [t.unit.id, t.mine, t.milestones.map((m) => m.id)])).toEqual([
      ['unit-1', true, ['b', 'c']],
      ['unit-2', false, ['a']],
    ]);
    expect(result.teams[0].milestones[0]).toMatchObject({ days_left: 9, is_complete: true });
  });

  it('listUpcomingMilestones menolak rentang selain 7 atau 14', async () => {
    await expect(service.listUpcomingMilestones(memberAccess(), '30')).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('daftar ruang kerja (listUnits)', () => {
  it('kartu membawa grup organisasinya (direktorat/sekretariat terdekat)', async () => {
    const dppm = { id: 'dppm', name: 'DPPM', type: 'DIREKTORAT', parent: null };
    prisma.orgUnit.findMany.mockResolvedValue([
      { id: 'unit-1', name: 'Tim Riset', code: 'riset', type: 'TIM', parent: dppm },
      { id: 'unit-2', name: 'Tim Lain', code: 'lain', type: 'TIM', parent: dppm },
    ]);
    prisma.workTask.findMany.mockResolvedValue([]);
    const access = memberAccess({ visibleUnitIds: new Set(['unit-1', 'unit-2']) });

    const result = await service.listUnits(access);

    expect(result.my_teams).toHaveLength(1);
    expect(result.my_teams[0]).toMatchObject({
      id: 'unit-1', group: { id: 'dppm', name: 'DPPM', type: 'DIREKTORAT' },
    });
    expect(result.groups[0].teams[0]).toMatchObject({ id: 'unit-2', group: { id: 'dppm' } });
  });
});

describe('aturan Kerja Tim', () => {
  it('header unit: koordinator & jumlah anggota dari keanggotaan, subdivisi dari unit anak', async () => {
    prisma.orgUnit.findFirst.mockResolvedValue({ ...unit, name: 'Tim', code: 'tim', type: 'TIM', parentId: null, parent: null });
    prisma.workTask.findMany.mockResolvedValue([]);
    prisma.orgUnit.findMany.mockResolvedValue([{ id: 'sub-1', name: 'Subbagian A' }]);
    prisma.unitMembership.findMany.mockResolvedValue([
      { role: 'KOORDINATOR', user: { id: 'k1', name: 'Koordinator' } },
      { role: 'ANGGOTA', user: { id: 'a1', name: 'Anggota' } },
    ]);
    const header = await service.getUnitHeader('unit-1', memberAccess());
    expect(header.coordinators).toEqual([{ id: 'k1', name: 'Koordinator' }]);
    expect(header.member_count).toBe(2);
    expect(header.subdivisions).toEqual([{ id: 'sub-1', name: 'Subbagian A' }]);
  });

  it('menghitung periode minggu dan bulan sesuai tanggal Jakarta dan mengembalikan meta', async () => {
    prisma.workTask.findMany.mockResolvedValue([]);
    prisma.workTask.count.mockResolvedValue(0);

    const result = await service.listTasks('unit-1', memberAccess(), { period: 'week', page: '1', limit: '25' });
    const where = prisma.workTask.findMany.mock.calls[0][0].where;
    // Tenggat efektif: dueDate, atau plannedEnd tahap untuk to-do otomatis (followsStage).
    const range = where.AND[0].OR[0].dueDate;
    expect(where.AND[0].OR[1]).toMatchObject({ dueDate: null, followsStage: true, milestone: { stageSchedule: { plannedEnd: range } } });
    const start = range.gte;
    const end = range.lte;

    expect(result).toEqual({ data: [], meta: { page: 1, limit: 25, total: 0 }, counts: { total: 0, done: 0, late: 0 } });
    expect(start.getUTCDay()).toBe(1);
    expect((end - start) / 86_400_000).toBe(6);
  });

  it('menolak nilai periode yang tidak dikenal dan tidak melewati filter tenggat', async () => {
    await expect(service.listTasks('unit-1', memberAccess(), { period: 'quarter' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Periode tugas tidak valid.' });
    expect(prisma.workTask.findMany).not.toHaveBeenCalled();
  });

  it('menolak to-do tanpa milestone', async () => {
    await expect(service.createTask('unit-1', memberAccess(), { title: 'Tugas', picUserId: 'member-1', dueDate: '2026-11-30' }))
      .rejects.toMatchObject({ statusCode: 400, message: expect.stringContaining('Milestone wajib') });
    expect(prisma.workTask.create).not.toHaveBeenCalled();
  });

  it('menolak to-do tanpa deadline', async () => {
    prisma.milestone.findFirst.mockResolvedValue(customMilestone);
    await expect(service.createTask('unit-1', memberAccess(), { title: 'Tugas', picUserId: 'member-1', milestoneId: 'ms-1' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Deadline to-do wajib diisi.' });
  });

  it('mengizinkan anggota membuat tugas hanya saat kebijakan unit mengizinkan', async () => {
    prisma.orgUnit.findFirst.mockResolvedValue({ ...unit, taskCreatePolicy: 'KOORDINATOR' });
    prisma.milestone.findFirst.mockResolvedValue(customMilestone);

    await expect(service.createTask('unit-1', memberAccess(), { title: 'Tugas', picUserId: 'member-1', milestoneId: 'ms-1', dueDate: '2026-11-30' }))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(prisma.workTask.create).not.toHaveBeenCalled();
  });

  it('menolak status awal tugas yang tidak valid', async () => {
    prisma.milestone.findFirst.mockResolvedValue(customMilestone);
    await expect(service.createTask('unit-1', memberAccess(), {
      title: 'Tugas',
      picUserId: 'member-1',
      milestoneId: 'ms-1',
      dueDate: '2026-11-30',
      status: 'DIBATALKAN',
    })).rejects.toMatchObject({ statusCode: 400, message: 'Status tugas tidak valid.' });
    expect(prisma.workTask.create).not.toHaveBeenCalled();
  });

  it('menyimpan status awal dan waktu selesai saat tugas dibuat selesai', async () => {
    prisma.milestone.findFirst.mockResolvedValue(customMilestone);
    prisma.unitMembership.findMany.mockResolvedValue([{ userId: 'member-1' }]);
    prisma.workTask.aggregate.mockResolvedValue({ _max: { sortOrder: 0 } });
    const now = new Date();
    prisma.workTask.create.mockResolvedValue({
      id: 'task-1',
      unitId: 'unit-1',
      title: 'Tugas selesai',
      description: null,
      status: 'SELESAI',
      pic: { id: 'member-1', name: 'Anggota' },
      picUserId: 'member-1',
      supporters: [],
      dueDate: null,
      milestone: null,
      sortOrder: 1,
      completedAt: now,
      createdBy: { id: 'member-1', name: 'Anggota' },
      createdById: 'member-1',
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.createTask('unit-1', memberAccess(), {
      title: 'Tugas selesai',
      picUserId: 'member-1',
      milestoneId: 'ms-1',
      dueDate: '2027-01-05',
      status: 'SELESAI',
    });

    expect(prisma.workTask.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'SELESAI', completedAt: expect.any(Date), milestoneId: 'ms-1', unitId: 'unit-1' }),
    }));
    // Deadline to-do melewati deadline milestone: diizinkan dengan peringatan.
    expect(result.warnings).toHaveLength(1);
  });

  // 26 Nov 2026: semua anggota tim boleh mengubah isi to-do timnya (bukan hanya PIC). Pengguna yang hanya
  // melihat tim (mis. Setditjen di tim direktorat) tetap tidak boleh mengubah.
  it('pengguna yang hanya melihat tim (bukan anggota) tidak boleh mengubah judul to-do', async () => {
    prisma.workTask.findFirst.mockResolvedValue({
      id: 'task-1',
      unitId: 'unit-1',
      createdById: 'other-user',
      picUserId: 'other-user',
      supporters: [],
      milestone: customMilestone,
    });
    const viewer = memberAccess({ userId: 'viewer-1', memberships: [], memberUnitIds: new Set() });

    await expect(service.updateTask('task-1', viewer, { title: 'Judul baru' }))
      .rejects.toMatchObject({ statusCode: 403, message: expect.stringContaining('title') });
    expect(prisma.workTask.update).not.toHaveBeenCalled();
  });

  it('menolak penghapusan milestone yang masih memiliki tugas aktif', async () => {
    prisma.milestone.findFirst.mockResolvedValue({
      id: 'milestone-1',
      kind: 'CUSTOM',
      unitId: 'unit-1',
      title: 'Milestone',
      targetDate: new Date('2026-12-01T00:00:00.000Z'),
      tasks: [{ status: 'BERJALAN' }],
    });
    const coordinatorAccess = memberAccess({
      memberships: [{ unitId: 'unit-1', role: 'KOORDINATOR' }],
      editableUnitIds: new Set(['unit-1']),
    });

    await expect(service.archiveMilestone('milestone-1', coordinatorAccess))
      .rejects.toMatchObject({ statusCode: 409, message: 'Milestone masih memiliki tugas aktif.' });
    expect(prisma.milestone.update).not.toHaveBeenCalled();
  });

  it('menjaga urutan tugas yang tidak tampil saat mengurutkan hasil terfilter', async () => {
    prisma.workTask.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }]);
    prisma.workTask.update.mockResolvedValue({});
    prisma.$transaction.mockResolvedValue([]);

    await service.reorderTasks('unit-1', memberAccess(), ['d', 'b']);

    const updates = prisma.workTask.update.mock.calls.map(([arg]) => ({
      id: arg.where.id,
      sortOrder: arg.data.sortOrder,
    }));
    expect(updates).toEqual([
      { id: 'a', sortOrder: 1 },
      { id: 'd', sortOrder: 2 },
      { id: 'c', sortOrder: 3 },
      { id: 'b', sortOrder: 4 },
    ]);
  });

  it('menolak tanggal kalender yang tidak valid sebelum menulis ke database', async () => {
    prisma.workTask.findFirst.mockResolvedValue({
      id: 'task-1',
      unitId: 'unit-1',
      createdById: 'member-1',
      picUserId: 'member-1',
      supporters: [],
    });

    await expect(service.updateTask('task-1', memberAccess(), { dueDate: '2026-02-31' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Tanggal tidak valid.' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('to-do otomatis tahap program tidak bisa dihapus', async () => {
    prisma.workTask.findFirst.mockResolvedValue({
      id: 'task-auto', unitId: 'unit-1', title: 'Review APIP', createdById: null, followsStage: true, picUserId: null, supporters: [],
      milestone: { id: 'ms-p', kind: 'TAHAP_PROGRAM', programId: 'p1', program: { direktorat: 'DPPM' } },
    });
    const coordinatorAccess = memberAccess({ memberships: [{ unitId: 'unit-1', role: 'KOORDINATOR' }], editableUnitIds: new Set(['unit-1']) });
    await expect(service.archiveTask('task-auto', coordinatorAccess))
      .rejects.toMatchObject({ statusCode: 403, message: 'To-do otomatis tahap program tidak bisa dihapus.' });
  });

  it('melakukan soft delete tugas dan mencatat aktivitas', async () => {
    prisma.workTask.findFirst.mockResolvedValue({
      id: 'task-1',
      unitId: 'unit-1',
      title: 'Tugas uji',
      createdById: 'member-1',
      picUserId: 'member-1',
      supporters: [],
    });
    prisma.workTask.update.mockResolvedValue({});

    const result = await service.archiveTask('task-1', memberAccess());

    expect(result).toMatchObject({ id: 'task-1' });
    expect(prisma.workTask.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'task-1' },
      data: expect.objectContaining({ archivedById: 'member-1', archivedAt: expect.any(Date) }),
    }));
    expect(logActivity).toHaveBeenCalledWith(expect.objectContaining({
      action: 'task.archive',
      entityType: 'WorkTask',
      unitId: 'unit-1',
    }));
  });
});
