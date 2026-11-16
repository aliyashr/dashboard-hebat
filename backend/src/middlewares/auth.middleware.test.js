const jwt = require('jsonwebtoken');

jest.mock('../config/prisma', () => ({
  user: { findUnique: jest.fn() },
  program: { findFirst: jest.fn() },
}));

const prisma = require('../config/prisma');
const { verifyToken, requireProgramScope, isProposalViewer } = require('./auth.middleware');
const { legacyAccess } = require('../../../tests/helpers/legacyAccess');

const JWT_SECRET = 'operator-scope-test-secret-at-least-32-characters';
process.env.JWT_SECRET = JWT_SECRET;

function createToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    issuer: 'lpdp-dashboard-api',
    audience: 'lpdp-dashboard-client',
  });
}

function createResponse() {
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  return response;
}

describe('operator authorization scope', () => {
  beforeEach(() => jest.clearAllMocks());

  it('memakai direktorat akun dari database yang cocok dengan token', async () => {
    prisma.user.findUnique.mockResolvedValue({
      role: 'OPERATOR',
      operatorDirektorat: 'DPPM',
      isActive: true,
    });
    const token = createToken({ userId: 'operator-1', role: 'OPERATOR', operatorDirektorat: 'DPPM' });
    const request = {
      get: () => `Bearer ${token}`,
    };
    const response = createResponse();
    const next = jest.fn();

    verifyToken(request, response, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(next).toHaveBeenCalledTimes(1);
    expect(request.user.operatorDirektorat).toBe('DPPM');
  });

  it('menolak token dengan direktorat lama setelah scope akun berubah', async () => {
    prisma.user.findUnique.mockResolvedValue({
      role: 'OPERATOR',
      operatorDirektorat: 'DHK',
      isActive: true,
    });
    const token = createToken({ userId: 'operator-1', role: 'OPERATOR', operatorDirektorat: 'DPPM' });
    const request = {
      get: () => `Bearer ${token}`,
    };
    const response = createResponse();
    const next = jest.fn();

    verifyToken(request, response, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(401);
  });

  // Sejak Tahap 0 middleware lama dihitung dari permission (req.access). Akses akun lama dibangun
  // dari pemetaan role -> permission yang sama dengan migration (tests/helpers/legacyAccess.js).
  it('hanya meloloskan operator ke program yang direktoratnya sama dengan scope akun', async () => {
    prisma.program.findFirst.mockResolvedValue({ direktorat: 'DPPM' });
    const request = {
      user: { role: 'OPERATOR', operatorDirektorat: 'DPPM' },
      access: legacyAccess('OPERATOR', 'DPPM'),
      params: { programId: 'program-1' },
    };
    const response = createResponse();
    const next = jest.fn();

    await requireProgramScope(request, response, next);

    expect(prisma.program.findFirst).toHaveBeenCalledWith({
      where: { id: 'program-1', archivedAt: null },
      select: { direktorat: true },
    });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('menolak operator untuk program di direktorat lain dengan 404', async () => {
    prisma.program.findFirst.mockResolvedValue({ direktorat: 'DHK' });
    const request = {
      user: { role: 'OPERATOR', operatorDirektorat: 'DPPM' },
      access: legacyAccess('OPERATOR', 'DPPM'),
      params: { programId: 'program-dhk' },
    };
    const response = createResponse();
    const next = jest.fn();

    await requireProgramScope(request, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(404);
  });

  it('mengizinkan operator dengan direktorat valid untuk membaca proposal', async () => {
    const request = { user: { role: 'OPERATOR', operatorDirektorat: 'DPPM' }, access: legacyAccess('OPERATOR', 'DPPM') };
    const response = createResponse();
    const next = jest.fn();

    await isProposalViewer(request, response, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(response.status).not.toHaveBeenCalled();
  });

  it('menolak operator tanpa direktorat valid untuk membaca proposal', async () => {
    const request = { user: { role: 'OPERATOR', operatorDirektorat: null }, access: legacyAccess('OPERATOR', null) };
    const response = createResponse();
    const next = jest.fn();

    await isProposalViewer(request, response, next);

    expect(next).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(403);
  });

  it('menerima token akun baru dengan role null', async () => {
    prisma.user.findUnique.mockResolvedValue({ role: null, operatorDirektorat: null, isActive: true });
    const token = createToken({ userId: 'user-baru', role: null, operatorDirektorat: null });
    const request = { get: () => `Bearer ${token}` };
    const response = createResponse();
    const next = jest.fn();

    verifyToken(request, response, next);
    await new Promise((resolve) => setImmediate(resolve));

    expect(next).toHaveBeenCalledTimes(1);
    expect(request.user.role).toBeNull();
  });
});