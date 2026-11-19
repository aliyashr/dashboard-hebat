// Beranda (redesign-milestone.md D.1): kontrak HTTP GET /api/home: wajib login, meneruskan req.access dan
// filter ?unit_id=, respons { data }, error service diteruskan.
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
jest.mock('../backend/src/modules/home/home.services', () => ({ getHome: jest.fn() }));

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
afterAll(async () => { await new Promise((resolve) => server.close(resolve)); });
beforeEach(() => jest.clearAllMocks());

describe('GET /api/home', () => {
  it('tanpa token 401', async () => {
    expect((await get('/', false)).status).toBe(401);
    expect(services.getHome).not.toHaveBeenCalled();
  });

  it('meneruskan req.access tanpa filter, respons { data }', async () => {
    services.getHome.mockResolvedValue({ today: '2026-11-19', tasks: [], milestones: [] });
    const res = await get('/');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { today: '2026-11-19', tasks: [], milestones: [] } });
    expect(services.getHome).toHaveBeenCalledWith(expect.objectContaining({ marker: 'access-ctx' }), { unitId: undefined });
  });

  it('meneruskan filter unit_id (admin)', async () => {
    services.getHome.mockResolvedValue({});
    await get('/?unit_id=unit-9');
    expect(services.getHome).toHaveBeenCalledWith(expect.anything(), { unitId: 'unit-9' });
  });

  it('error service diteruskan (mis. filter unit oleh non-admin = 403)', async () => {
    services.getHome.mockRejectedValue(Object.assign(new Error('Filter unit hanya untuk admin.'), { statusCode: 403 }));
    const res = await get('/?unit_id=x');
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ message: 'Filter unit hanya untuk admin.' });
  });
});
