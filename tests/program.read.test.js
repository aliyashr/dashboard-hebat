jest.mock('../backend/src/config/prisma', () => ({
  program: { findFirst: jest.fn(), findMany: jest.fn() }, activityLog: { findMany: jest.fn() },
  user: { findUnique: jest.fn() }, userPermission: { findMany: jest.fn() },
  unitMembership: { findMany: jest.fn() }, orgUnit: { findMany: jest.fn() },
}));
const express = require('express');
const jwt = require('jsonwebtoken');
const prisma = require('../backend/src/config/prisma');
const services = require('../backend/src/modules/program/program.services');
const read = require('../backend/src/modules/program/program.read.services');
const router = require('../backend/src/modules/program/program.route');
const { getJwtSignOptions } = require('../backend/src/config/auth');
const d = (value) => new Date(`${value}T00:00:00Z`);
const actor = { id: 'actor', name: 'Pengelola' };
let programs;
const scopes = { reader: 'DPPM', other: 'DHK', all: null, admin: undefined };
function matches(program, where) {
  const scope = where.direktorat;
  return (!where.id || program.id === where.id) && program.archivedAt === null &&
    (!scope || (typeof scope === 'string' ? scope === program.direktorat : scope.in ? scope.in.includes(program.direktorat) : scope.equals === program.direktorat)) &&
    (!where.tahunAnggaran || where.tahunAnggaran === program.tahunAnggaran);
}
beforeEach(() => {
  jest.resetAllMocks();
  const finished = { id: 'schedule-done', stageMasterId: 1, stageMaster: { order: 1, name: 'Perumusan' },
    plannedStart: d('2026-11-01'), plannedEnd: d('2026-11-03'), actualEnd: d('2026-11-03'), actualStart: null,
    attachedDocument: { id: 'doc', fileName: 'Bukti.pdf', fileUrl: '/uploads/bukti.pdf', updatedAt: d('2026-11-03') },
    isRevised: true, revisedAt: d('2026-11-02'), revisedBy: actor, revisionReason: 'Menunggu persetujuan NCE' };
  const pending = { id: 'schedule-next', stageMasterId: 2, stageMaster: { order: 2, name: 'Pelaksanaan' },
    plannedStart: d('2026-11-04'), plannedEnd: d('2026-12-01'), actualEnd: null, actualStart: null,
    attachedDocument: { id: 'hidden-doc', fileName: 'Belum.pdf', fileUrl: '/uploads/belum.pdf', updatedAt: d('2026-11-03') } };
  programs = [{ id: 'program', name: 'Riset Terapan', direktorat: 'DPPM', sumberDana: 'DAPT', tahunAnggaran: 2026, fase: 'BERJALAN',
    pagu: 2000, archivedAt: null, deskripsi: 'Deskripsi', stageSchedules: [pending, finished],
    proposals: [{ id: 'proposal', danaDisetujui: 1000, pencairans: [
      { status: 'CAIR_KE_PT', jumlah: 700 }, { status: 'CAIR_KE_PENELITI', jumlah: 200 }, { status: 'VERIFIKASI_PMO', jumlah: 300 },
    ] }], documents: [{ type: 'KAK', status: 'ACCEPTED', fileUrl: '/uploads/kak.pdf', updatedAt: d('2026-11-04') }],
    stageHistory: [{ enteredAt: d('2026-11-01'), movedBy: actor, stageMaster: { name: 'Perumusan' } }],
    dataImports: [{ filename: 'Proposal.xlsx', status: 'SUCCESS', successRows: 3, failedRows: 1, createdAt: d('2026-11-04'), uploadedBy: actor }],
  }];
  prisma.program.findFirst.mockImplementation(async ({ where }) => programs.find((program) => matches(program, where)) || null);
  prisma.program.findMany.mockImplementation(async ({ where }) => programs.filter((program) => matches(program, where)));
  prisma.activityLog.findMany.mockResolvedValue([
    { id: 'activity', action: 'program.update', entityId: 'program', createdAt: d('2026-11-05'), actor, summary: 'Mengubah deskripsi program', metadata: {} },
    { id: 'archive', action: 'proposal.archive', entityId: 'proposal', createdAt: d('2026-11-04'), actor: null, summary: 'Mengarsipkan proposal', metadata: {} },
    { id: 'revision-duplicate', action: 'program.schedule.update', entityId: 'schedule-done', createdAt: d('2026-11-02'), actor,
      summary: 'Revisi target', metadata: { reason: 'Menunggu persetujuan NCE' } },
  ]);
  prisma.user.findUnique.mockImplementation(async ({ where }) => Object.hasOwn(scopes, where.id) ? {
    id: where.id, name: where.id, email: `${where.id}@test`, role: null, isActive: true, isSystemAdmin: where.id === 'admin',
  } : null);
  prisma.userPermission.findMany.mockImplementation(async ({ where }) => where.userId === 'admin' ? [] : [{ permission: 'PROGRAM_VIEW', scopeDirektorat: scopes[where.userId] }]);
  prisma.unitMembership.findMany.mockResolvedValue([]); prisma.orgUnit.findMany.mockResolvedValue([]);
});

describe('Tambahan realisasi yang aditif', () => {
  test('hanya status cair dijumlahkan; pagu resmi menjadi denominator', async () => {
    const [program] = await services.getProgramsList();
    expect(program).toMatchObject({ id: 'program', nama_program: 'Riset Terapan', total_anggaran: 2000,
      total_proposal_count: 1, total_realisasi: 900, serapan_percent: 45 });
    expect(prisma.program.findMany.mock.calls[0][0].include.proposals.where).toEqual({ archivedAt: null });
    expect(prisma.program.findMany.mock.calls[0][0].include.proposals.select.pencairans.where.status.in).toEqual(['CAIR_KE_PT', 'CAIR_KE_PENELITI']);
  });
  test('pagu kosong memakai jumlah dana proposal, sama dengan ringkasan existing', async () => {
    programs[0].pagu = null;
    expect(await services.getProgramDetail('program')).toMatchObject({ total_anggaran: 1000, total_dana_proposal: 1000,
      pagu: null, total_realisasi: 900, serapan_percent: 90 });
  });
  test('tanpa anggaran tidak menghasilkan Infinity/NaN', async () => {
    programs[0].pagu = 0; programs[0].proposals = [];
    expect(await services.getProgramDetail('program')).toMatchObject({ total_realisasi: 0, serapan_percent: 0 });
  });
  test('cakupan detail dan list tetap dibatasi direktorat', async () => {
    await expect(services.getProgramDetail('program', 'DHK')).rejects.toMatchObject({ statusCode: 404 });
    expect(await services.getProgramsList({ operatorDirektorat: 'DHK' })).toEqual([]);
  });
});

describe('Dokumen dan riwayat', () => {
  test('hanya dokumen tahap selesai; nomor tahap mengikuti urutan existing', async () => {
    const data = await read.getProgramDocuments('program', 'DPPM');
    expect(data.stage_documents).toEqual([{ id: 'doc', schedule_id: 'schedule-done', stage_no: 1,
      stage_name: 'Perumusan', file_name: 'Bukti.pdf', file_url: '/uploads/bukti.pdf', updated_at: d('2026-11-03').toISOString() }]);
    expect(data.program_documents[0]).toMatchObject({ type: 'KAK', status: 'ACCEPTED', file_url: '/uploads/kak.pdf' });
  });
  test('history menggabungkan sumber, mengurutkan terbaru, serta menjaga alasan/aktor', async () => {
    const data = await read.getProgramHistory('program', 'DPPM');
    expect(data.map((item) => item.kind).sort()).toEqual(['ACTIVITY', 'ARCHIVE', 'IMPORT', 'REVISION', 'STAGE_MOVE']);
    expect(data[0]).toMatchObject({ kind: 'ACTIVITY', actor, summary: 'Mengubah deskripsi program' });
    expect(data.find((item) => item.kind === 'REVISION')).toMatchObject({ actor, reason: 'Menunggu persetujuan NCE' });
    expect(data.find((item) => item.kind === 'IMPORT').summary).toContain('3 berhasil, 1 gagal');
    expect(data).toEqual([...data].sort((a, b) => b.at.localeCompare(a.at) || a.kind.localeCompare(b.kind)));
  });
  test('revisi lama di ActivityLog tetap ditampilkan meskipun revisi terakhir sudah berganti', async () => {
    prisma.activityLog.findMany.mockResolvedValue([{ action: 'program.schedule.update', entityId: 'schedule-done', createdAt: d('2026-10-01'),
      actor: null, summary: 'Revisi lama', metadata: { reason: 'Alasan sebelumnya' } }]);
    const data = await read.getProgramHistory('program', 'DPPM');
    expect(data.filter((item) => item.kind === 'REVISION')).toHaveLength(2);
    expect(data.find((item) => item.summary === 'Revisi lama')).toMatchObject({ actor: null, reason: 'Alasan sebelumnya' });
  });
  test.each(['getProgramDocuments', 'getProgramHistory'])('%s: tidak ada atau di luar scope -> 404', async (method) => {
    await expect(read[method]('unknown', 'DPPM')).rejects.toMatchObject({ statusCode: 404 });
    await expect(read[method]('program', 'DHK')).rejects.toMatchObject({ statusCode: 404 });
    expect(prisma.activityLog.findMany).not.toHaveBeenCalled();
  });
  test('program arsip tidak dapat dibuka melalui endpoint tambahan', async () => {
    programs[0].archivedAt = d('2026-11-06');
    await expect(read.getProgramDocuments('program', 'DPPM')).rejects.toMatchObject({ statusCode: 404 });
    await expect(read.getProgramHistory('program', 'DPPM')).rejects.toMatchObject({ statusCode: 404 });
  });
  test('data kosong tetap sesuai bentuk kontrak', async () => {
    programs[0].stageSchedules = []; programs[0].documents = []; programs[0].stageHistory = []; programs[0].dataImports = [];
    prisma.activityLog.findMany.mockResolvedValue([]);
    expect(await read.getProgramDocuments('program', ['DPPM', 'DHK'])).toEqual({ stage_documents: [], program_documents: [] });
    expect(await read.getProgramHistory('program')).toEqual([]);
  });
});

describe('Endpoint baru: Express + JWT + access asli, Prisma tiruan', () => {
  let server; let base;
  const tokens = new Map();
  beforeAll(async () => {
    process.env.JWT_SECRET ||= 'program-read-test-secret-at-least-32-characters';
    const app = express(); app.use('/api/programs', router);
    app.use((error, req, res, next) => res.status(error.statusCode || 500).json({ message: error.message }));
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    base = `http://127.0.0.1:${server.address().port}/api/programs`;
  });
  afterAll(async () => { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); });
  async function request(url, account) {
    if (account && !tokens.has(account)) tokens.set(account, jwt.sign({ userId: account, role: null }, process.env.JWT_SECRET, getJwtSignOptions()));
    const token = account && tokens.get(account);
    const response = await fetch(`${base}${url}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    return { status: response.status, body: await response.json() };
  }
  // Model baru (redesign-milestone.md 4): semua pengguna aktif melihat program semua direktorat.
  test.each(['documents', 'history'])('%s: tanpa token -> 401; pengguna aktif mana pun -> 200; admin -> 200; program tidak ada -> 404', async (endpoint) => {
    expect((await request(`/program/${endpoint}`)).status).toBe(401);
    const result = await request(`/program/${endpoint}`, 'reader');
    expect(result.status).toBe(200); expect(result.body).toHaveProperty('data');
    expect((await request(`/program/${endpoint}`, 'other')).status).toBe(200);
    expect((await request(`/program/${endpoint}`, 'admin')).status).toBe(200);
    expect((await request(`/unknown/${endpoint}`, 'all')).status).toBe(404);
  });
  test('filter tahun snake_case diteruskan ke filter existing', async () => {
    expect((await request('/?tahun_anggaran=2025', 'reader')).body).toEqual([]);
    expect((await request('/?tahun_anggaran=2026', 'reader')).body).toHaveLength(1);
    expect((await request('/?tahunAnggaran=2026', 'reader')).body).toHaveLength(1);
  });
  test('akun dinonaktifkan langsung menutup endpoint tanpa mengganti token', async () => {
    expect((await request('/program/history', 'reader')).status).toBe(200);
    const original = prisma.user.findUnique.getMockImplementation();
    prisma.user.findUnique.mockImplementation(async (args) => ({ ...(await original(args)), isActive: false }));
    expect((await request('/program/history', 'reader')).status).toBe(401);
    prisma.user.findUnique.mockImplementation(original);
  });
});
