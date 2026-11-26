jest.mock('../backend/src/config/prisma', () => ({
  activityLog: { findMany: jest.fn() },
  orgUnit: { findMany: jest.fn() },
}));

const prisma = require('../backend/src/config/prisma');
const { getActivity, relevantWhere, parseSince, linkFor, MAX_LOOKBACK_MS } = require('../backend/src/modules/home/home.activity');

const access = (overrides = {}) => ({
  userId: 'me',
  isSystemAdmin: false,
  memberUnitIds: new Set(['tim-riset']),
  programWriteScope: ['DPPM'],
  ...overrides,
});
const since = new Date('2026-11-26T10:00:00Z');

describe('relevantWhere: siapa mendapat notifikasi', () => {
  test('selalu tanpa aktivitas sendiri dan tanpa log sistem', () => {
    const where = relevantWhere(access(), since);
    expect(where.NOT).toEqual({ actorId: 'me' });
    expect(where.actorId).toEqual({ not: null });
    expect(where.createdAt).toEqual({ gt: since });
  });

  test('pengguna direktorat: tim sendiri atau program direktorat sendiri', () => {
    expect(relevantWhere(access(), since).OR).toEqual([
      { unitId: { in: ['tim-riset'] } },
      { programId: { not: null }, direktorat: { in: ['DPPM'] } },
    ]);
  });

  test('Setditjen (cakupan ubah ALL): semua aktivitas program', () => {
    const where = relevantWhere(access({ programWriteScope: 'ALL', memberUnitIds: new Set(['sespim']) }), since);
    expect(where.OR).toContainEqual({ programId: { not: null } });
  });

  test('admin: semua aktivitas (tanpa OR)', () => {
    expect(relevantWhere(access({ isSystemAdmin: true }), since).OR).toBeUndefined();
  });

  test('tanpa tim dan tanpa hak ubah: tidak ada notifikasi', () => {
    expect(relevantWhere(access({ memberUnitIds: new Set(), programWriteScope: [] }), since)).toBeNull();
  });
});

describe('parseSince', () => {
  const now = new Date('2026-11-26T12:00:00Z');
  test('kosong atau tidak valid = null (hanya titik awal)', () => {
    expect(parseSince(undefined, now)).toBeNull();
    expect(parseSince('bukan-tanggal', now)).toBeNull();
  });
  test('dibatasi paling jauh 1 jam ke belakang dan tidak melewati sekarang', () => {
    expect(parseSince('2026-11-20T00:00:00Z', now).getTime()).toBe(now.getTime() - MAX_LOOKBACK_MS);
    expect(parseSince('2026-12-01T00:00:00Z', now).getTime()).toBe(now.getTime());
  });
});

describe('linkFor', () => {
  const ws = new Set(['tim-riset']);
  test.each([
    [{ entityType: 'WorkTask', entityId: 't1', unitId: 'tim-riset' }, '/ruang-kerja/tim/tim-riset?task=t1'],
    [{ entityType: 'Milestone', entityId: 'm1', unitId: 'tim-riset' }, '/ruang-kerja/tim/tim-riset?milestone=m1'],
    [{ entityType: 'Program', entityId: 'p1', programId: 'p1' }, '/program/p1'],
    [{ entityType: 'WorkTask', entityId: 't2', unitId: 'direktorat-dppm', programId: 'p1' }, '/program/p1'],
    [{ entityType: 'OrgUnit', entityId: 'u1', unitId: 'unit-lain' }, null],
  ])('%o', (log, expected) => {
    expect(linkFor(log, ws)).toBe(expected);
  });
});

describe('getActivity', () => {
  beforeEach(() => {
    prisma.activityLog.findMany.mockReset();
    prisma.orgUnit.findMany.mockReset();
  });

  test('tanpa since: hanya server_time, tidak membaca log', async () => {
    const result = await getActivity(access(), {});
    expect(result.items).toEqual([]);
    expect(typeof result.server_time).toBe('string');
    expect(prisma.activityLog.findMany).not.toHaveBeenCalled();
  });

  test('mengembalikan aktivitas urut lama ke baru dengan tautan', async () => {
    const recent = new Date().toISOString();
    prisma.activityLog.findMany.mockResolvedValue([
      { id: 'b', actorId: 'x', actor: { id: 'x', name: 'Budi' }, action: 'task.status', entityType: 'WorkTask', entityId: 't1', unitId: 'tim-riset', programId: null, summary: 'menyelesaikan to-do "A"', createdAt: new Date() },
      { id: 'a', actorId: 'x', actor: { id: 'x', name: 'Budi' }, action: 'task.create', entityType: 'WorkTask', entityId: 't1', unitId: 'tim-riset', programId: null, summary: 'membuat to-do "A"', createdAt: new Date(Date.now() - 1000) },
    ]);
    prisma.orgUnit.findMany.mockResolvedValue([{ id: 'tim-riset' }]);
    const result = await getActivity(access(), { since: recent });
    expect(result.items.map((i) => i.id)).toEqual(['a', 'b']);
    expect(result.items[0]).toMatchObject({ actor: { name: 'Budi' }, link: '/ruang-kerja/tim/tim-riset?task=t1' });
  });
});
