const crypto = require('crypto');
const jwt = require('jsonwebtoken');

jest.mock('../backend/src/config/prisma', () => ({
  user: { findUnique: jest.fn(), create: jest.fn() },
  unitMembership: { count: jest.fn() },
}));

const prisma = require('../backend/src/config/prisma');
const { verifyGoogleCredential, resetGoogleKeyCache } = require('../backend/src/modules/auth/google.verify');
const authService = require('../backend/src/modules/auth/auth.service');

const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const KID = 'kunci-uji';
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const otherPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

function fakeFetch() {
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: KID, alg: 'RS256', use: 'sig' };
  return jest.fn(async () => ({
    ok: true,
    status: 200,
    headers: { get: () => 'public, max-age=600' },
    json: async () => ({ keys: [jwk] }),
  }));
}

function signToken(claims = {}, { key = privateKey, kid = KID, expiresIn = '5m' } = {}) {
  return jwt.sign(
    { email: 'Admin@Gmail.com', email_verified: true, name: 'Admin', ...claims },
    key,
    { algorithm: 'RS256', keyid: kid, audience: CLIENT_ID, issuer: 'https://accounts.google.com', subject: '123', expiresIn },
  );
}

beforeAll(() => {
  process.env.JWT_SECRET ||= 'auth-google-test-secret-at-least-32-characters';
});

beforeEach(() => {
  resetGoogleKeyCache();
  prisma.user.findUnique.mockReset();
  prisma.user.create.mockReset();
  prisma.unitMembership.count.mockReset();
});

describe('verifyGoogleCredential', () => {
  test('token sah mengembalikan email huruf kecil', async () => {
    const result = await verifyGoogleCredential(signToken(), { clientId: CLIENT_ID, fetchImpl: fakeFetch() });
    expect(result.email).toBe('admin@gmail.com');
  });

  test('kunci publik di-cache', async () => {
    const fetchImpl = fakeFetch();
    await verifyGoogleCredential(signToken(), { clientId: CLIENT_ID, fetchImpl });
    await verifyGoogleCredential(signToken(), { clientId: CLIENT_ID, fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['audience lain', () => jwt.sign({ email: 'a@b.co', email_verified: true }, privateKey, { algorithm: 'RS256', keyid: KID, audience: 'lain', issuer: 'accounts.google.com' })],
    ['issuer lain', () => jwt.sign({ email: 'a@b.co', email_verified: true }, privateKey, { algorithm: 'RS256', keyid: KID, audience: CLIENT_ID, issuer: 'https://evil.example' })],
    ['tanda tangan kunci lain', () => signToken({}, { key: otherPair.privateKey })],
    ['kid tidak dikenal', () => signToken({}, { kid: 'tidak-ada' })],
    ['kedaluwarsa', () => signToken({}, { expiresIn: -10 })],
    ['email belum terverifikasi', () => signToken({ email_verified: false })],
    ['HS256 dengan secret', () => jwt.sign({ email: 'a@b.co', email_verified: true }, 'secret', { algorithm: 'HS256', keyid: KID, audience: CLIENT_ID, issuer: 'accounts.google.com' })],
  ])('menolak token: %s', async (_label, makeToken) => {
    await expect(verifyGoogleCredential(makeToken(), { clientId: CLIENT_ID, fetchImpl: fakeFetch() }))
      .rejects.toMatchObject({ statusCode: 401 });
  });

  test('tanpa GOOGLE_CLIENT_ID mengembalikan 503', async () => {
    await expect(verifyGoogleCredential(signToken(), { clientId: null, fetchImpl: fakeFetch() }))
      .rejects.toMatchObject({ statusCode: 503 });
  });

  test('token kosong mengembalikan 400', async () => {
    await expect(verifyGoogleCredential('', { clientId: CLIENT_ID, fetchImpl: fakeFetch() }))
      .rejects.toMatchObject({ statusCode: 400 });
  });
});

describe('authService.loginWithGoogle', () => {
  test('akun terdaftar dan aktif mendapat JWT aplikasi', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'admin@gmail.com', name: 'Admin', role: null, isActive: true });
    const result = await authService.loginWithGoogle({ credential: signToken() }, { clientId: CLIENT_ID, fetchImpl: fakeFetch() });
    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { email: 'admin@gmail.com' } });
    expect(jwt.decode(result.token).userId).toBe('u1');
    expect(result.user.email).toBe('admin@gmail.com');
  });

  test('email belum terdaftar dibuatkan akun menunggu PIN (joinRequired)', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(async ({ data }) => ({ id: 'baru', isActive: true, isSystemAdmin: false, ...data }));
    prisma.unitMembership.count.mockResolvedValue(0);
    const result = await authService.loginWithGoogle({ credential: signToken({ name: 'Pengguna Baru' }) }, { clientId: CLIENT_ID, fetchImpl: fakeFetch() });
    const { data } = prisma.user.create.mock.calls[0][0];
    expect(data).toMatchObject({ email: 'admin@gmail.com', name: 'Pengguna Baru', role: null, pendingJoin: true });
    expect(data.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(result.user.joinRequired).toBe(true);
  });

  test('akun menunggu PIN yang sudah dimasukkan admin ke tim tidak lagi joinRequired', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u3', email: 'admin@gmail.com', role: null, isActive: true, pendingJoin: true });
    prisma.unitMembership.count.mockResolvedValue(1);
    const result = await authService.loginWithGoogle({ credential: signToken() }, { clientId: CLIENT_ID, fetchImpl: fakeFetch() });
    expect(result.user.joinRequired).toBeUndefined();
  });

  test('akun nonaktif ditolak 403', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'u2', email: 'admin@gmail.com', role: null, isActive: false });
    await expect(authService.loginWithGoogle({ credential: signToken() }, { clientId: CLIENT_ID, fetchImpl: fakeFetch() }))
      .rejects.toMatchObject({ statusCode: 403 });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });
});
