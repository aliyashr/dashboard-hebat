// Uji kesetaraan otorisasi endpoint lama (ARSITEKTUR.md 4.4).
// Untuk setiap route di admin/program/proposal/knowledge router dan setiap akun lama, hasil rantai
// middleware BARU (permission) dibandingkan dengan "oracle": logika middleware LAMA yang disalin
// apa adanya dari versi sebelum Tahap 0 (isUpdater, isUpdaterOrOperator, requireProgramScope,
// isSupervisorOrUpdater, isProposalViewer). Hasil = 'NEXT' (lolos ke controller) atau {status, message}.

const mockPrograms = [
  { id: 'p-dppm', direktorat: 'DPPM', archivedAt: null },
  { id: 'p-dhk', direktorat: 'DHK', archivedAt: null },
  { id: 'p-dbtpp', direktorat: 'DBTPP', archivedAt: null },
  { id: 'p-dppm-arsip', direktorat: 'DPPM', archivedAt: new Date('2026-01-01') },
];
const mockProposals = [
  { id: 'pr-dppm', programId: 'p-dppm' },
  { id: 'pr-dhk', programId: 'p-dhk' },
];

jest.mock('../backend/src/config/prisma', () => {
  const findProgram = (where) =>
    mockPrograms.find(
      (p) =>
        p.id === where.id &&
        (where.archivedAt === null ? p.archivedAt === null : true) &&
        (where.direktorat === undefined || p.direktorat === where.direktorat),
    ) || null;
  const programOf = (proposal) => mockPrograms.find((p) => p.id === proposal.programId);
  return {
    program: {
      findFirst: jest.fn(async ({ where }) => {
        const p = findProgram(where);
        return p ? { id: p.id, direktorat: p.direktorat } : null;
      }),
    },
    proposal: {
      findFirst: jest.fn(async ({ where }) => {
        const pr = mockProposals.find((x) => x.id === where.id);
        return pr ? { program: { direktorat: programOf(pr).direktorat } } : null;
      }),
      findMany: jest.fn(async ({ where }) =>
        mockProposals.filter((x) => where.id.in.includes(x.id)).map((x) => ({
          id: x.id,
          program: { direktorat: programOf(x).direktorat },
        })),
      ),
    },
  };
});

const { legacyAccess, customAccess } = require('./helpers/legacyAccess');

// ---------------------------------------------------------------------------
// ORACLE: middleware lama (salinan logika sebelum Tahap 0)
// ---------------------------------------------------------------------------
const OLD_MSG = {
  updaterOnly: 'Akses ditolak! Hanya Admin Updater yang diizinkan.',
  updaterOrOperator: 'Akses ditolak! Hanya updater atau operator yang diizinkan.',
  denied: 'Akses ditolak.',
};
const old = {
  isUpdater: (user) => (user.role !== 'UPDATER' ? { status: 403, message: OLD_MSG.updaterOnly } : null),
  isUpdaterOrOperator: (user) =>
    !['UPDATER', 'OPERATOR'].includes(user.role) ? { status: 403, message: OLD_MSG.updaterOrOperator } : null,
  requireProgramScope: (user, req) => {
    if (user.role === 'UPDATER') return null;
    if (user.role !== 'OPERATOR') return { status: 403, message: OLD_MSG.denied };
    const p = mockPrograms.find((x) => x.id === req.params.programId && x.direktorat === user.operatorDirektorat && !x.archivedAt);
    return p ? null : { status: 404, message: 'Program tidak ditemukan.' };
  },
  isSupervisorOrUpdater: (user) =>
    !['SUPERVISOR', 'UPDATER'].includes(user.role) ? { status: 403, message: OLD_MSG.denied } : null,
  isProposalViewer: (user) =>
    !['SUPERVISOR', 'UPDATER', 'OPERATOR'].includes(user.role) ? { status: 403, message: OLD_MSG.denied } : null,
};

// Rantai lama per route (dari admin.route.js / *.route.js sebelum Tahap 0)
const PROGRAM_SCOPED = ['isUpdaterOrOperator', 'requireProgramScope'];
const OLD_CHAINS = {
  admin: {
    'get /stage-masters': ['isUpdaterOrOperator'],
    'post /programs': ['isUpdaterOrOperator'],
    'patch /programs/:programId': PROGRAM_SCOPED,
    'delete /programs/:programId': PROGRAM_SCOPED,
    'post /programs/:programId/custom-stage': PROGRAM_SCOPED,
    'delete /programs/:programId/custom-stage/:stageScheduleId': PROGRAM_SCOPED,
    'post /programs/:programId/proposals/upload': ['isUpdater', 'requireProgramScope'],
    'post /programs/:programId/stages/:stageId/document': PROGRAM_SCOPED,
    'delete /programs/:programId/stages/:stageId/document': PROGRAM_SCOPED,
    'put /programs/:programId/schedules/:scheduleId': PROGRAM_SCOPED,
    'put /programs/:programId/stages/:stageMasterId/realisasi': PROGRAM_SCOPED,
    'put /programs/:programId/stages/:stageMasterId/revise': PROGRAM_SCOPED,
    'put /programs/:programId/stage': PROGRAM_SCOPED,
    'put /programs/:programId/documents/:type': PROGRAM_SCOPED,
    'delete /proposals/bulk-archive': ['isUpdater'],
    'delete /proposals/:proposalId': ['isUpdater'],
    'put /proposals/:proposalId/stage': ['isUpdater'],
    'put /proposals/bulk-stage': ['isUpdater'],
    'put /proposals/:proposalId/stages/:stageMasterId/schedule': ['isUpdater'],
    'put /proposals/:proposalId/stages/:stageMasterId/realisasi': ['isUpdater'],
    'put /proposals/:proposalId/pencairan/:tahap': ['isUpdater'],
  },
  program: { '*': [] },
  proposal: { '*': ['isProposalViewer'] },
  knowledge: { '*': ['isSupervisorOrUpdater'] },
};

function runOld(chain, user, req) {
  for (const name of chain) {
    const result = old[name](user, req);
    if (result) return result;
  }
  return 'NEXT';
}

// ---------------------------------------------------------------------------
// Menjalankan rantai middleware BARU dari router express yang sebenarnya
// ---------------------------------------------------------------------------
const { excelUpload, documentUpload } = require('../backend/src/middlewares/upload.middleware');
const UPLOAD_MIDDLEWARES = [excelUpload, documentUpload];

function routeEntries(router) {
  const entries = [];
  for (const layer of router.stack) {
    if (!layer.route) continue;
    const method = Object.keys(layer.route.methods)[0];
    // Middleware route = semua handle kecuali handler terakhir (controller). Multer dilewati.
    const handles = layer.route.stack.map((s) => s.handle);
    const middlewares = handles.slice(0, -1).filter((h) => !UPLOAD_MIDDLEWARES.includes(h));
    entries.push({ key: `${method} ${layer.route.path}`, method, path: layer.route.path, middlewares, useLayers: [] });
  }
  // Middleware router.use (selain verifyToken & loadAccess yang digantikan req.access buatan)
  const useLayers = router.stack
    .filter((l) => !l.route)
    .map((l) => l.handle)
    .filter((h) => !['verifyToken', 'loadAccess'].includes(h.name));
  return entries.map((e) => ({ ...e, middlewares: [...useLayers, ...e.middlewares] }));
}

async function runNew(middlewares, access, req) {
  const r = { ...req, access, user: { id: access.userId, userId: access.userId, role: access.legacyRole } };
  for (const mw of middlewares) {
    let outcome = null;
    const res = {
      status(code) {
        outcome = { status: code };
        return this;
      },
      json(body) {
        outcome.message = body.message;
        return this;
      },
    };
    let calledNext = false;
    await mw(r, res, (err) => {
      if (err) throw err;
      calledNext = true;
    });
    if (!calledNext) return outcome;
  }
  return 'NEXT';
}

function paramsFor(path, programId, proposalId) {
  const params = {};
  for (const m of path.matchAll(/:(\w+)/g)) {
    const name = m[1];
    if (name === 'programId') params.programId = programId;
    else if (name === 'proposalId') params.proposalId = proposalId;
    else params[name] = 'x';
  }
  return params;
}

const LEGACY_USERS = [
  { label: 'SUPERVISOR', role: 'SUPERVISOR', dir: null },
  { label: 'UPDATER', role: 'UPDATER', dir: null },
  { label: 'OPERATOR_DPPM', role: 'OPERATOR', dir: 'DPPM' },
  { label: 'OPERATOR_DHK', role: 'OPERATOR', dir: 'DHK' },
  { label: 'OPERATOR_DBTPP', role: 'OPERATOR', dir: 'DBTPP' },
];

const ROUTERS = {
  admin: require('../backend/src/modules/admin/admin.route'),
  program: require('../backend/src/modules/program/program.route'),
  proposal: require('../backend/src/modules/proposal/proposal.route'),
  knowledge: require('../backend/src/modules/knowledge/knowledge.route'),
};

describe('kesetaraan otorisasi endpoint lama untuk akun lama', () => {
  const cases = [];
  for (const [moduleName, router] of Object.entries(ROUTERS)) {
    for (const entry of routeEntries(router)) {
      const chain = OLD_CHAINS[moduleName][entry.key] ?? OLD_CHAINS[moduleName]['*'];
      if (!chain) throw new Error(`Rantai lama untuk ${moduleName} ${entry.key} belum didefinisikan`);
      for (const user of LEGACY_USERS) {
        for (const programId of ['p-dppm', 'p-dhk', 'p-dbtpp', 'p-dppm-arsip', 'p-tidak-ada']) {
          for (const proposalId of ['pr-dppm', 'pr-dhk']) {
            cases.push({ moduleName, entry, chain, user, programId, proposalId });
          }
        }
      }
    }
  }

  it(`semua kombinasi route x akun x objek identik (${cases.length} kasus)`, async () => {
    const mismatches = [];
    const outcomes = new Set();
    for (const c of cases) {
      const req = {
        params: paramsFor(c.entry.path, c.programId, c.proposalId),
        body: { proposalIds: [c.proposalId] },
      };
      const userOld = { role: c.user.role, operatorDirektorat: c.user.dir };
      const expected = runOld(c.chain, userOld, req);
      const actual = await runNew(c.entry.middlewares, legacyAccess(c.user.role, c.user.dir), req);
      outcomes.add(expected === 'NEXT' ? 'NEXT' : expected.status);
      if (JSON.stringify(expected) !== JSON.stringify(actual)) {
        mismatches.push(`${c.moduleName} ${c.entry.key} ${c.user.label} ${c.programId}/${c.proposalId}: lama=${JSON.stringify(expected)} baru=${JSON.stringify(actual)}`);
      }
    }
    expect(mismatches).toEqual([]);
    // Pastikan uji tidak kosong: oracle menghasilkan lolos, 403, dan 404.
    expect([...outcomes].sort()).toEqual([403, 404, 'NEXT'].sort());
  });

  it('setiap route admin punya rantai lama di oracle (tidak ada route terlewat)', () => {
    const keys = routeEntries(ROUTERS.admin).map((e) => e.key).sort();
    expect(keys).toEqual(Object.keys(OLD_CHAINS.admin).sort());
  });
});

describe('akun baru tanpa role lama', () => {
  const adminEntries = Object.fromEntries(routeEntries(ROUTERS.admin).map((e) => [e.key, e]));
  const run = (key, access, params, body = {}) => runNew(adminEntries[key].middlewares, access, { params, body });

  it('PROGRAM_MANAGE cakupan DPPM+DHK: boleh edit program DHK, tidak untuk DBTPP (404)', async () => {
    const access = customAccess({
      permissions: [
        { permission: 'PROGRAM_MANAGE', scopeDirektorat: 'DPPM' },
        { permission: 'PROGRAM_MANAGE', scopeDirektorat: 'DHK' },
      ],
    });
    expect(await run('patch /programs/:programId', access, { programId: 'p-dhk' })).toBe('NEXT');
    expect(await run('patch /programs/:programId', access, { programId: 'p-dbtpp' })).toEqual({
      status: 404,
      message: 'Program tidak ditemukan.',
    });
    // tidak punya update tahapan
    expect(await run('put /programs/:programId/schedules/:scheduleId', access, { programId: 'p-dhk', scheduleId: 'x' })).toEqual({
      status: 403,
      message: OLD_MSG.updaterOrOperator,
    });
  });

  it('PENCAIRAN_UPDATE cakupan DHK: hanya proposal di program DHK', async () => {
    const access = customAccess({ permissions: [{ permission: 'PENCAIRAN_UPDATE', scopeDirektorat: 'DHK' }] });
    const key = 'put /proposals/:proposalId/pencairan/:tahap';
    expect(await run(key, access, { proposalId: 'pr-dhk', tahap: 'TAHAP_1' })).toBe('NEXT');
    expect(await run(key, access, { proposalId: 'pr-dppm', tahap: 'TAHAP_1' })).toEqual({
      status: 404,
      message: 'Proposal tidak ditemukan.',
    });
    expect(await run('put /proposals/:proposalId/stage', access, { proposalId: 'pr-dhk' })).toEqual({
      status: 403,
      message: OLD_MSG.updaterOnly,
    });
  });

  it('PROPOSAL_STAGE_UPDATE bulk: ditolak bila ada satu proposal di luar cakupan', async () => {
    const access = customAccess({ permissions: [{ permission: 'PROPOSAL_STAGE_UPDATE', scopeDirektorat: 'DPPM' }] });
    const key = 'put /proposals/bulk-stage';
    expect(await run(key, access, {}, { proposalIds: ['pr-dppm'] })).toBe('NEXT');
    expect(await run(key, access, {}, { proposalIds: ['pr-dppm', 'pr-dhk'] })).toEqual({
      status: 404,
      message: 'Proposal tidak ditemukan.',
    });
  });

  it('anggota tim tanpa permission: tidak bisa membaca program, proposal, knowledge', async () => {
    const access = customAccess({});
    const [programs] = routeEntries(ROUTERS.program);
    const [proposals] = routeEntries(ROUTERS.proposal);
    const [knowledge] = routeEntries(ROUTERS.knowledge);
    for (const entry of [programs, proposals, knowledge]) {
      expect(await runNew(entry.middlewares, access, { params: {}, body: {} })).toEqual({ status: 403, message: OLD_MSG.denied });
    }
  });
});
