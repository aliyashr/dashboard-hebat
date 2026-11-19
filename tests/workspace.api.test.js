jest.mock('../backend/src/config/prisma', () => ({
  workTask: { findFirst: jest.fn() },
  milestone: { findFirst: jest.fn() },
  workLinkGroup: { findFirst: jest.fn() },
  workLink: { findFirst: jest.fn() },
}));

jest.mock('../backend/src/middlewares/auth.middleware', () => ({
  verifyToken: (req, res, next) => {
    req.user = { id: 'user-1' };
    next();
  },
}));

jest.mock('../backend/src/middlewares/access.middleware', () => ({
  loadAccess: (req, res, next) => {
    req.access = { userId: 'user-1', visibleUnitIds: new Set(['unit-1']), memberUnitIds: new Set(['unit-1']) };
    next();
  },
  requireUnitAccess: jest.fn(() => (req, res, next) => {
    req.unitId = req.params.unitId;
    next();
  }),
  requireSystemAdmin: (req, res) => res.status(403).json({ message: 'Akses ditolak. Hanya admin sistem.' }),
}));

jest.mock('../backend/src/modules/milestone/milestone.services', () => ({ completeStage: jest.fn() }));

jest.mock('../backend/src/modules/workspace/workspace.services', () => ({
  listUnits: jest.fn(),
  listUpcomingMilestones: jest.fn(),
  getUnitHeader: jest.fn(),
  listMembers: jest.fn(),
  listPicOptions: jest.fn(),
  createTaskInMilestone: jest.fn(),
  assignTask: jest.fn(),
  getMilestoneDetail: jest.fn(),
  listTasks: jest.fn(),
  createTask: jest.fn(),
  reorderTasks: jest.fn(),
  getTask: jest.fn(),
  updateTask: jest.fn(),
  archiveTask: jest.fn(),
  listMilestones: jest.fn(),
  createMilestone: jest.fn(),
  updateMilestone: jest.fn(),
  archiveMilestone: jest.fn(),
  getCalendar: jest.fn(),
  listLinks: jest.fn(),
  createLinkGroup: jest.fn(),
  updateLinkGroup: jest.fn(),
  archiveLinkGroup: jest.fn(),
  createLink: jest.fn(),
  updateLink: jest.fn(),
  archiveLink: jest.fn(),
  reorderLinks: jest.fn(),
}));

const express = require('express');
const controller = require('../backend/src/modules/workspace/workspace.services');
const { requireUnitAccess } = require('../backend/src/middlewares/access.middleware');
const milestoneService = require('../backend/src/modules/milestone/milestone.services');
const router = require('../backend/src/modules/workspace/workspace.route');
const unitGuardCount = requireUnitAccess.mock.calls.length;

const app = express();
app.use(express.json());
app.use('/api/workspace', router);
app.use((error, req, res, next) => {
  res.status(error.statusCode || 500).json({ message: error.message });
});

let server;
let baseUrl;

beforeAll(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/workspace`;
});

afterAll(async () => {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

beforeEach(() => {
  jest.clearAllMocks();
});

describe('kontrak endpoint /api/workspace', () => {
  it('milestone mendatang: default 14 hari, meneruskan ?days dan cakupan akses', async () => {
    controller.listUpcomingMilestones.mockResolvedValue({ days: 14, teams: [] });
    const response = await fetch(`${baseUrl}/upcoming-milestones`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { days: 14, teams: [] } });
    await fetch(`${baseUrl}/upcoming-milestones?days=7`);
    expect(controller.listUpcomingMilestones.mock.calls.map((call) => call[1])).toEqual([14, '7']);
    expect(controller.listUpcomingMilestones).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1' }), 14);
  });

  it('mengirim daftar tugas bersama meta dan hitungan di level respons yang sama', async () => {
    const result = { data: [{ id: 'task-1' }], meta: { page: 1, limit: 50, total: 1 }, counts: { total: 1, done: 0, late: 0 } };
    controller.listTasks.mockResolvedValue(result);

    const response = await fetch(`${baseUrl}/units/unit-1/tasks?period=month&search=laporan`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(result);
    expect(controller.listTasks).toHaveBeenCalledWith(
      'unit-1',
      expect.objectContaining({ userId: 'user-1' }),
      expect.objectContaining({ period: 'month', search: 'laporan' }),
    );
  });

  it('membuat tugas dengan respons mutasi dan status 201', async () => {
    controller.createTask.mockResolvedValue({ id: 'task-2', title: 'Tugas baru' });

    const response = await fetch(`${baseUrl}/units/unit-1/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Tugas baru', picUserId: 'user-1' }),
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      message: 'Tugas berhasil dibuat.',
      data: { id: 'task-2', title: 'Tugas baru' },
    });
  });

  it('menjaga format error bahasa Indonesia dari service', async () => {
    controller.getUnitHeader.mockRejectedValue(Object.assign(new Error('Unit tidak ditemukan.'), { statusCode: 404 }));

    const response = await fetch(`${baseUrl}/units/hidden-unit`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: 'Unit tidak ditemukan.' });
  });

  it('to-do dibuat di milestone (201), assign dan konfirmasi tahap diteruskan ke service', async () => {
    controller.createTaskInMilestone.mockResolvedValue({ id: 'task-3', warnings: [] });
    const created = await fetch(`${baseUrl}/milestones/m-1/tasks`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Cek KAK', dueDate: '2026-11-30' }),
    });
    expect(created.status).toBe(201);
    expect(controller.createTaskInMilestone).toHaveBeenCalledWith('m-1', expect.objectContaining({ userId: 'user-1' }), { title: 'Cek KAK', dueDate: '2026-11-30' });

    controller.assignTask.mockResolvedValue({ id: 'task-3', unit_id: 'unit-1' });
    const assigned = await fetch(`${baseUrl}/tasks/task-3/assign`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ unitId: 'unit-1' }),
    });
    expect(assigned.status).toBe(200);

    milestoneService.completeStage.mockResolvedValue({ id: 'm-1', stage_done: true });
    const done = await fetch(`${baseUrl}/milestones/m-1/complete-stage`, { method: 'POST' });
    expect(done.status).toBe(200);
    expect(milestoneService.completeStage).toHaveBeenCalledWith('m-1', expect.objectContaining({ userId: 'user-1' }));
  });

  it('daftar anggota lengkap khusus admin; picker PIC terbuka bagi yang melihat tim', async () => {
    expect((await fetch(`${baseUrl}/units/unit-1/members`)).status).toBe(403);
    controller.listPicOptions.mockResolvedValue([{ id: 'u1', name: 'Budi' }]);
    const picker = await fetch(`${baseUrl}/units/unit-1/pic-options`);
    expect(await picker.json()).toEqual({ data: [{ id: 'u1', name: 'Budi' }] });
  });

  it('memasang guard visibilitas unit pada endpoint yang membaca atau mengubah data', () => {
    expect(unitGuardCount).toBeGreaterThanOrEqual(4);
  });
});
