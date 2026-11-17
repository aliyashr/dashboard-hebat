jest.mock('../backend/src/config/prisma', () => ({
  program: { findFirst: jest.fn() },
  orgUnit: { findMany: jest.fn() },
  unitMembership: { findFirst: jest.fn(), findMany: jest.fn() },
  programMilestone: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), aggregate: jest.fn(), create: jest.fn(), update: jest.fn() },
  programSubMilestone: { findFirst: jest.fn(), findUnique: jest.fn(), aggregate: jest.fn(), create: jest.fn(), update: jest.fn() },
  programTask: { findFirst: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), aggregate: jest.fn(), count: jest.fn(), create: jest.fn(), update: jest.fn() },
  programTaskDocument: { findFirst: jest.fn(), create: jest.fn(), update: jest.fn() },
}));
jest.mock('../backend/src/lib/activityLog', () => ({ logActivity: jest.fn().mockResolvedValue(null) }));
jest.mock('../backend/src/modules/workspace/workspace.queries', () => ({ listTasksForUser: jest.fn().mockResolvedValue([]) }));

const prisma = require('../backend/src/config/prisma');
const service = require('../backend/src/modules/program-plan/program-plan.services');
const { logActivity } = require('../backend/src/lib/activityLog');

// Pohon unit: DHK -> (Subdit Kemitraan -> Tim A), DPPM -> Tim Riset
const UNITS = [
  { id: 'dhk', parentId: 'ditjen', name: 'DHK', type: 'DIREKTORAT', direktoratCode: 'DHK', sortOrder: 0 },
  { id: 'subdit', parentId: 'dhk', name: 'Subdit Kemitraan', type: 'SUBDIREKTORAT', direktoratCode: null, sortOrder: 0 },
  { id: 'tim-a', parentId: 'subdit', name: 'Tim A', type: 'TIM', direktoratCode: null, sortOrder: 0 },
  { id: 'dppm', parentId: 'ditjen', name: 'DPPM', type: 'DIREKTORAT', direktoratCode: 'DPPM', sortOrder: 1 },
  { id: 'tim-riset', parentId: 'dppm', name: 'Tim Riset', type: 'TIM', direktoratCode: null, sortOrder: 0 },
];

const access = (overrides = {}) => ({
  userId: 'user-1',
  programViewScope: ['DHK'],
  perm: { PROGRAM_STAGE_UPDATE: ['DHK'], PROGRAM_MANAGE: [] },
  visibleUnitIds: new Set(),
  ...overrides,
});
const viewer = (overrides = {}) => access({ perm: { PROGRAM_STAGE_UPDATE: [], PROGRAM_MANAGE: [] }, ...overrides });

const subMilestone = {
  id: 'sub-1', title: 'Sub 1',
  milestone: { id: 'ms-1', title: 'MS 1', programId: 'prog-1', program: { id: 'prog-1', name: 'Program DHK', direktorat: 'DHK' } },
};
const now = new Date('2026-11-17T03:00:00Z');
const taskRow = (overrides = {}) => ({
  id: 'task-1', subMilestoneId: 'sub-1', title: 'Tugas', description: null, status: 'BELUM_MULAI', priority: 'SEDANG',
  startDate: null, dueDate: null, assignedUnitId: null, picUserId: null, sortOrder: 1, completedAt: null,
  createdAt: now, updatedAt: now, documents: [], pic: null, assignedUnit: null, createdBy: { id: 'user-1', name: 'U' },
  subMilestone: { id: 'sub-1', title: 'Sub 1', milestone: { id: 'ms-1', programId: 'prog-1', program: { id: 'prog-1', name: 'Program DHK', direktorat: 'DHK' } } },
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.orgUnit.findMany.mockResolvedValue(UNITS);
  prisma.programSubMilestone.findFirst.mockResolvedValue(subMilestone);
  prisma.programTask.aggregate.mockResolvedValue({ _max: { sortOrder: 2 } });
  prisma.programTask.create.mockImplementation(async ({ data }) => ({ id: 'task-new', ...data }));
  prisma.programTask.findUnique.mockImplementation(async () => taskRow());
  prisma.programTask.update.mockResolvedValue({});
});

describe('progres dihitung dari tugas', () => {
  it('menghitung total, selesai, terlambat, dan persen', () => {
    const tasks = [
      { status: 'SELESAI', dueDate: null },
      { status: 'BERJALAN', dueDate: new Date('2000-01-01T00:00:00Z') },
      { status: 'BELUM_MULAI', dueDate: null },
      { status: 'SELESAI', dueDate: new Date('2000-01-01T00:00:00Z') },
    ];
    expect(service.progressOf(tasks, '2026-11-17')).toEqual({ total: 4, done: 2, late: 1, percent: 50 });
    expect(service.progressOf([], '2026-11-17')).toEqual({ total: 0, done: 0, late: 0, percent: 0 });
  });

  it('unit penugasan = semua turunan aktif direktorat pemilik, tanpa direktorat lain', async () => {
    const { root, units } = await service.assignableUnits('dhk');
    expect(root.id).toBe('dhk');
    expect(units.map((u) => u.id)).toEqual(['subdit', 'tim-a']);
  });
});

describe('membuat tugas', () => {
  it('menolak unit penugasan dari direktorat lain', async () => {
    await expect(service.createTask('sub-1', access(), { title: 'X', assignedUnitId: 'tim-riset' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Unit penugasan harus sub-unit aktif dari direktorat pemilik program.' });
    expect(prisma.programTask.create).not.toHaveBeenCalled();
  });

  it('menolak PIC yang bukan anggota unit yang ditugaskan', async () => {
    prisma.unitMembership.findFirst.mockResolvedValue(null);
    await expect(service.createTask('sub-1', access(), { title: 'X', assignedUnitId: 'tim-a', picUserId: 'user-9' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'PIC harus anggota aktif unit yang ditugaskan.' });
    expect(prisma.unitMembership.findFirst.mock.calls[0][0].where.unitId).toEqual({ in: ['tim-a'] });
  });

  it('tanpa unit, PIC boleh anggota direktorat atau sub-unitnya', async () => {
    prisma.unitMembership.findFirst.mockResolvedValue({ id: 'm-1' });
    await service.createTask('sub-1', access(), { title: 'X', picUserId: 'user-2' });
    expect(prisma.unitMembership.findFirst.mock.calls[0][0].where.unitId).toEqual({ in: ['dhk', 'subdit', 'tim-a'] });
  });

  it('menyimpan prioritas, tanggal, sub-milestone, dan mencatat aktivitas program', async () => {
    prisma.unitMembership.findFirst.mockResolvedValue({ id: 'm-1' });
    await service.createTask('sub-1', access(), {
      title: '  Susun KAK ', priority: 'TINGGI', startDate: '2026-11-01', dueDate: '2026-11-30', assignedUnitId: 'subdit', picUserId: 'user-2', status: 'SELESAI',
    });
    const data = prisma.programTask.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ subMilestoneId: 'sub-1', title: 'Susun KAK', priority: 'TINGGI', assignedUnitId: 'subdit', picUserId: 'user-2', sortOrder: 3 });
    expect(data.completedAt).toBeInstanceOf(Date);
    expect(data.startDate.toISOString().slice(0, 10)).toBe('2026-11-01');
    expect(logActivity).toHaveBeenCalledWith(expect.objectContaining({ direktorat: 'DHK', programId: 'prog-1', entityType: 'ProgramTask' }));
  });

  it('menolak tanggal mulai setelah tenggat dan prioritas tidak dikenal', async () => {
    await expect(service.createTask('sub-1', access(), { title: 'X', startDate: '2026-12-02', dueDate: '2026-12-01' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Tanggal mulai tidak boleh setelah tenggat.' });
    await expect(service.createTask('sub-1', access(), { title: 'X', priority: 'DARURAT' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Prioritas tugas tidak valid.' });
  });

  it('pemegang cakupan lihat saja tidak boleh membuat tugas; di luar cakupan dijawab 404', async () => {
    await expect(service.createTask('sub-1', viewer(), { title: 'X' })).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.createTask('sub-1', access({ programViewScope: ['DPPM'], perm: { PROGRAM_STAGE_UPDATE: ['DPPM'] } }), { title: 'X' }))
      .rejects.toMatchObject({ statusCode: 404, message: 'Sub-milestone tidak ditemukan.' });
  });
});

describe('kontributor (anggota unit di bawah direktorat)', () => {
  const contributor = (overrides = {}) => viewer({ userId: 'staff-1', programViewScope: [], programContributeScope: ['DHK'], ...overrides });

  it('menambah tugas untuk dirinya sendiri; PIC otomatis dirinya', async () => {
    prisma.unitMembership.findFirst.mockResolvedValue({ id: 'm-1' });
    await service.createTask('sub-1', contributor(), { title: 'Tugas saya', assignedUnitId: 'tim-a' });
    expect(prisma.programTask.create.mock.calls[0][0].data).toMatchObject({ picUserId: 'staff-1', assignedUnitId: 'tim-a', createdById: 'staff-1' });
  });

  it('tidak boleh menugaskan orang lain', async () => {
    await expect(service.createTask('sub-1', contributor(), { title: 'X', picUserId: 'user-2' }))
      .rejects.toMatchObject({ statusCode: 403, message: 'Anda hanya dapat menambahkan tugas untuk diri sendiri.' });
    expect(prisma.programTask.create).not.toHaveBeenCalled();
  });

  it('kontributor direktorat lain dijawab 404', async () => {
    await expect(service.createTask('sub-1', contributor({ programContributeScope: ['DPPM'] }), { title: 'X' }))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  it('boleh membuat sub-milestone, tetapi tidak membuat/mengubah milestone', async () => {
    prisma.programMilestone.findFirst.mockResolvedValue({ id: 'ms-1', title: 'MS', programId: 'prog-1', program: subMilestone.milestone.program });
    prisma.programSubMilestone.aggregate.mockResolvedValue({ _max: { sortOrder: 0 } });
    prisma.programSubMilestone.create.mockResolvedValue({ id: 'sub-new' });
    prisma.programSubMilestone.findUnique.mockResolvedValue({ id: 'sub-new', milestoneId: 'ms-1', title: 'Baru', createdById: 'staff-1', sortOrder: 1, tasks: [] });
    const created = await service.createSubMilestone('ms-1', contributor(), { title: 'Baru' });
    expect(created.permissions).toEqual({ can_edit: true, can_delete: true });
    await expect(service.updateMilestone('ms-1', contributor(), { title: 'x' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('hanya boleh mengubah sub-milestone buatannya sendiri', async () => {
    prisma.programSubMilestone.findFirst.mockResolvedValue({ ...subMilestone, createdById: 'orang-lain' });
    await expect(service.updateSubMilestone('sub-1', contributor(), { title: 'x' })).rejects.toMatchObject({ statusCode: 403 });
  });

  it('tugas buatannya: semua field kecuali PIC, dan boleh dihapus', async () => {
    prisma.programTask.findFirst.mockResolvedValue(taskRow({ createdById: 'staff-1', picUserId: 'staff-1' }));
    await service.updateTask('task-1', contributor(), { dueDate: '2026-12-01', priority: 'TINGGI' });
    await expect(service.updateTask('task-1', contributor(), { picUserId: 'user-2' }))
      .rejects.toMatchObject({ statusCode: 403, message: 'Anda tidak berwenang mengubah field: picUserId.' });
    await expect(service.archiveTask('task-1', contributor())).resolves.toMatchObject({ id: 'task-1' });
  });

  it('tugas orang lain di direktorat yang sama hanya bisa dilihat', async () => {
    prisma.programTask.findFirst.mockResolvedValue(taskRow({ createdById: 'orang-lain', picUserId: 'orang-lain' }));
    await expect(service.updateTask('task-1', contributor(), { status: 'SELESAI' })).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.archiveTask('task-1', contributor())).rejects.toMatchObject({ statusCode: 403 });
  });
});

describe('mengubah tugas', () => {
  it('PIC tanpa cakupan program hanya boleh status dan deskripsi', async () => {
    prisma.programTask.findFirst.mockResolvedValue(taskRow({ picUserId: 'pic-1' }));
    const pic = viewer({ userId: 'pic-1', programViewScope: [] });

    await service.updateTask('task-1', pic, { status: 'BERJALAN', description: 'progres' });
    expect(prisma.programTask.update.mock.calls[0][0].data).toMatchObject({ status: 'BERJALAN', description: 'progres', completedAt: null });

    await expect(service.updateTask('task-1', pic, { dueDate: '2026-12-01' }))
      .rejects.toMatchObject({ statusCode: 403, message: 'Anda tidak berwenang mengubah field: dueDate.' });
  });

  it('pengguna di luar cakupan dan bukan PIC dijawab 404', async () => {
    prisma.programTask.findFirst.mockResolvedValue(taskRow({ picUserId: 'pic-1' }));
    await expect(service.updateTask('task-1', viewer({ userId: 'other', programViewScope: ['DPPM'] }), { status: 'SELESAI' }))
      .rejects.toMatchObject({ statusCode: 404 });
  });

  it('completedAt hanya berubah saat status benar-benar berubah', async () => {
    const done = new Date('2026-11-10T00:00:00Z');
    prisma.programTask.findFirst.mockResolvedValue(taskRow({ status: 'SELESAI', completedAt: done }));
    await service.updateTask('task-1', access(), { status: 'SELESAI', title: 'Baru' });
    expect(prisma.programTask.update.mock.calls[0][0].data).not.toHaveProperty('completedAt');
  });

  it('memindah tugas hanya ke sub-milestone pada program yang sama', async () => {
    prisma.programTask.findFirst.mockResolvedValue(taskRow());
    prisma.programSubMilestone.findFirst.mockResolvedValueOnce(null);
    await expect(service.updateTask('task-1', access(), { subMilestoneId: 'sub-lain' }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Sub-milestone tujuan harus milik program yang sama.' });
    const where = prisma.programSubMilestone.findFirst.mock.calls[0][0].where;
    expect(where.milestone.programId).toBe('prog-1');

    await expect(service.updateTask('task-1', access(), { subMilestoneId: null }))
      .rejects.toMatchObject({ statusCode: 400, message: 'Tugas wajib berada di satu sub-milestone.' });
  });

  it('mengganti unit memvalidasi ulang PIC lama terhadap unit baru', async () => {
    prisma.programTask.findFirst.mockResolvedValue(taskRow({ picUserId: 'user-2', assignedUnitId: 'subdit' }));
    prisma.unitMembership.findFirst.mockResolvedValue(null);
    await expect(service.updateTask('task-1', access(), { assignedUnitId: 'tim-a' }))
      .rejects.toMatchObject({ message: 'PIC harus anggota aktif unit yang ditugaskan.' });
    expect(prisma.unitMembership.findFirst.mock.calls[0][0].where).toMatchObject({ userId: 'user-2', unitId: { in: ['tim-a'] } });
  });

  it('PIC tidak boleh menghapus tugas', async () => {
    prisma.programTask.findFirst.mockResolvedValue(taskRow({ picUserId: 'pic-1' }));
    await expect(service.archiveTask('task-1', viewer({ userId: 'pic-1', programViewScope: ['DHK'] })))
      .rejects.toMatchObject({ statusCode: 403 });
  });
});

describe('arsip milestone & sub-milestone', () => {
  it('409 bila masih ada tugas belum selesai', async () => {
    prisma.programMilestone.findFirst.mockResolvedValue({ id: 'ms-1', title: 'MS', programId: 'prog-1', program: subMilestone.milestone.program });
    prisma.programTask.count.mockResolvedValue(1);
    await expect(service.archiveMilestone('ms-1', access())).rejects.toMatchObject({ statusCode: 409 });
    await expect(service.archiveSubMilestone('sub-1', access())).rejects.toMatchObject({ statusCode: 409 });
    expect(prisma.programMilestone.update).not.toHaveBeenCalled();
    expect(prisma.programSubMilestone.update).not.toHaveBeenCalled();
  });
});

describe('tugas saya', () => {
  it('hanya tugas dengan saya sebagai PIC dan rantai induk tidak terarsip', async () => {
    prisma.programTask.findMany.mockResolvedValue([]);
    await service.getMyTasks(access({ userId: 'pic-1' }));
    const where = prisma.programTask.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      picUserId: 'pic-1', archivedAt: null, status: { not: 'SELESAI' },
      subMilestone: { archivedAt: null, milestone: { archivedAt: null, program: { archivedAt: null } } },
    });
  });
});
