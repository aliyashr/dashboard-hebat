// Jalur E (Beranda): kontrak HTTP /api/home — wajib login, validasi query, bentuk respons { data }.
jest.mock('../backend/src/middlewares/auth.middleware', () => ({
  verifyToken: (req, res, next) => {
    if (req.headers.authorization !== 'Bearer ok') return res.status(401).json({ message: 'Token tidak ditemukan!' });
    req.user = { id: 'user-1' };
    return next();
  },
}));
jest.mock('../backend/src/middlewares/access.middleware', () => ({
  loadAccess: (req, res, next) => {
    req.access = { userId: 'user-1', marker: 'access-ctx' };
    next();
  },
}));
jest.mock('../backend/src/modules/home/home.services', () => ({
  getSummary: jest.fn(),
  getMyWork: jest.fn(),
  getTasks: jest.fn(),
  getProgramUpdates: jest.fn(),
  getAttention: jest.fn(),
  getActivity: jest.fn(),
}));

const express = require('express');
const services = require('../backend/src/modules/home/home.services');
const router = require('../backend/src/modules/home/home.route');

const app = express();
app.use('/api/home', router);
app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));

let server;
let baseUrl;
const get = (path, auth = true) => fetch(`${baseUrl}${path}`, { headers: auth ? { Authorization: 'Bearer ok' } : {} });

beforeAll(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api/home`;
});
afterAll(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => jest.clearAllMocks());

describe('/api/home', () => {
  it.each(['/summary', '/my-work', '/tasks', '/program-updates', '/attention', '/activity'])('%s wajib login', async (path) => {
    const response = await get(path, false);
    expect(response.status).toBe(401);
  });

  it('summary: default week, meneruskan req.access, respons { data }', async () => {
    services.getSummary.mockResolvedValue({ task_stats: { active: 1 } });
    const response = await get('/summary');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { task_stats: { active: 1 } } });
    expect(services.getSummary).toHaveBeenCalledWith(expect.objectContaining({ marker: 'access-ctx' }), { period: 'week' });
  });

  it('summary menolak period=all dan nilai tak dikenal (400, bahasa Indonesia)', async () => {
    for (const period of ['all', 'tahun']) {
      const response = await get(`/summary?period=${period}`);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ message: 'Periode harus week atau month.' });
    }
    expect(services.getSummary).not.toHaveBeenCalled();
  });

  it('my-work menerima week, month, all', async () => {
    services.getMyWork.mockResolvedValue({ team_tasks: [], program_updates: [] });
    for (const period of ['week', 'month', 'all']) {
      expect((await get(`/my-work?period=${period}`)).status).toBe(200);
    }
    expect(services.getMyWork.mock.calls.map((call) => call[1].period)).toEqual(['week', 'month', 'all']);
    const bad = await get('/my-work?period=x');
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ message: 'Periode harus week, month atau all.' });
  });

  it('activity: limit default 20, rentang 1-50', async () => {
    services.getActivity.mockResolvedValue([]);
    expect((await get('/activity')).status).toBe(200);
    expect((await get('/activity?limit=5')).status).toBe(200);
    expect(services.getActivity.mock.calls.map((call) => call[1].limit)).toEqual([20, 5]);
    for (const limit of ['0', '51', 'abc', '2.5']) {
      expect((await get(`/activity?limit=${limit}`)).status).toBe(400);
    }
  });

  it('tasks dan program-updates meneruskan req.access, respons { data }', async () => {
    services.getTasks.mockResolvedValue({ today: '2026-11-16', items: [] });
    services.getProgramUpdates.mockResolvedValue({ mode: 'none', groups: [] });
    const tasks = await get('/tasks');
    expect(tasks.status).toBe(200);
    expect(await tasks.json()).toEqual({ data: { today: '2026-11-16', items: [] } });
    expect((await get('/program-updates')).status).toBe(200);
    expect(services.getTasks).toHaveBeenCalledWith(expect.objectContaining({ marker: 'access-ctx' }));
    expect(services.getProgramUpdates).toHaveBeenCalledWith(expect.objectContaining({ marker: 'access-ctx' }));
  });

  it('attention meneruskan error service', async () => {
    services.getAttention.mockRejectedValue(Object.assign(new Error('Gagal memuat.'), { statusCode: 500 }));
    const response = await get('/attention');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ message: 'Gagal memuat.' });
  });
});
