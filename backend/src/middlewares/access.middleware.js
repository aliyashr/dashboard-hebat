// File: access.middleware.js
// Otorisasi berbasis keanggotaan unit + permission (ARSITEKTUR.md bagian 4).
// Dipasang SETELAH verifyToken. Semua middleware di sini memuat req.access bila belum ada.
const prisma = require('../config/prisma');
const {
  ALL,
  DIREKTORATS,
  PROGRAM_WRITE_PERMISSIONS,
  getAccessContext,
  scopeIncludes,
  scopeIsEmpty,
  scopeToFilter,
  mergeScopes,
} = require('../modules/access/access.services');

const DEFAULT_DENIED = 'Akses ditolak.';

function deny(res, status, message) {
  return res.status(status).json({ message });
}

async function ensureAccess(req) {
  if (req.access) return req.access;
  const userId = req.user?.id || req.user?.userId;
  req.access = await getAccessContext(userId);
  return req.access;
}

/** Memuat req.access. 401 bila akun tidak ditemukan/nonaktif (konsisten dengan verifyToken). */
async function loadAccess(req, res, next) {
  try {
    const access = await ensureAccess(req);
    if (!access) return deny(res, 401, 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.');
    return next();
  } catch (error) {
    return next(error);
  }
}

/** Cakupan direktorat sebuah permission ('ALL' | string[]). */
function permissionScope(access, permission) {
  if (permission === 'PROGRAM_VIEW_ANY') return access.programViewScope;
  if (permission === 'KNOWLEDGE_VIEW') return access.perm.KNOWLEDGE_VIEW ? ALL : [];
  return access.perm[permission] ?? [];
}

// ---------------------------------------------------------------------------
// Resolver direktorat untuk opsi { direktoratFrom }
// Mengembalikan direktorat (string), null bila objek tidak ada/terarsip.
// ---------------------------------------------------------------------------
const direktoratResolvers = {
  async program(req) {
    const program = await prisma.program.findFirst({
      where: { id: req.params.programId, archivedAt: null },
      select: { direktorat: true },
    });
    return program ? program.direktorat : null;
  },
  async proposal(req) {
    const proposal = await prisma.proposal.findFirst({
      where: { id: req.params.proposalId },
      select: { program: { select: { direktorat: true } } },
    });
    return proposal?.program ? proposal.program.direktorat : null;
  },
  /** Body { proposalIds: [] } — dicek SEMUA; mengembalikan array direktorat. */
  async proposals(req) {
    const ids = Array.isArray(req.body?.proposalIds) ? req.body.proposalIds.map(String) : [];
    if (ids.length === 0) return [];
    const rows = await prisma.proposal.findMany({
      where: { id: { in: ids } },
      select: { id: true, program: { select: { direktorat: true } } },
    });
    if (rows.length !== new Set(ids).size) return null;
    return rows.map((r) => r.program?.direktorat);
  },
  /** Body { direktorat } untuk pembuatan program. */
  async body(req) {
    return req.body?.direktorat ? String(req.body.direktorat).trim().toUpperCase() : null;
  },
};

/**
 * requirePermission(permission, options)
 *   permission      salah satu AppPermission, atau array (cukup salah satu), atau 'PROGRAM_VIEW_ANY'
 *                   (= cakupan lihat program gabungan: semua permission program + PIMPINAN).
 *   options.direktoratFrom  'program' | 'proposal' | 'proposals' | fungsi async (req) => direktorat|null
 *                   Bila cakupan pengguna ALL, pengecekan objek dilewati (identik dengan UPDATER lama).
 *                   Objek tidak ada -> 404. Objek terlihat (semua program terlihat) tetapi di luar cakupan
 *                   ubah -> 403 (redesign-milestone.md 4.3).
 *   options.deniedMessage   pesan 403 bila permission tidak dimiliki sama sekali.
 *   options.notFoundMessage pesan 404 untuk objek di luar cakupan.
 */
function requirePermission(permission, options = {}) {
  const permissions = Array.isArray(permission) ? permission : [permission];
  const {
    direktoratFrom,
    deniedMessage = DEFAULT_DENIED,
    notFoundMessage = 'Program tidak ditemukan.',
  } = options;

  return async (req, res, next) => {
    try {
      const access = await ensureAccess(req);
      if (!access) return deny(res, 401, 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.');

      const scope = mergeScopes(...permissions.map((p) => permissionScope(access, p)));
      if (scopeIsEmpty(scope)) return deny(res, 403, deniedMessage);
      req.permissionScope = scope;

      if (!direktoratFrom || scope === ALL) return next();

      const resolver = typeof direktoratFrom === 'function' ? direktoratFrom : direktoratResolvers[direktoratFrom];
      const resolved = await resolver(req);
      if (resolved === null || resolved === undefined) return deny(res, 404, notFoundMessage);
      const values = Array.isArray(resolved) ? resolved : [resolved];
      if (!values.every((d) => scopeIncludes(scope, d))) {
        const visible = values.every((d) => scopeIncludes(access.programViewScope, d));
        return visible ? deny(res, 403, deniedMessage) : deny(res, 404, notFoundMessage);
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

/** Lolos bila pengguna punya minimal satu permission UBAH program (cakupan apa pun). */
function requireAnyProgramWrite(options = {}) {
  return requirePermission(PROGRAM_WRITE_PERMISSIONS, options);
}

/**
 * requireUnitAccess(mode, { unitFrom })
 *   mode 'view'   unit terlihat (anggota, atau turunan unit tempat ia PIMPINAN)
 *   mode 'member' anggota langsung (KOORDINATOR/ANGGOTA)
 *   mode 'edit'   KOORDINATOR unit itu
 *   unitFrom      fungsi async (req) => unitId; default req.params.unitId
 * Unit tidak terlihat -> 404; terlihat tetapi tidak berwenang -> 403.
 */
function requireUnitAccess(mode = 'view', options = {}) {
  const { unitFrom = (req) => req.params.unitId } = options;
  return async (req, res, next) => {
    try {
      const access = await ensureAccess(req);
      if (!access) return deny(res, 401, 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.');
      const unitId = await unitFrom(req);
      if (!unitId || !access.visibleUnitIds.has(unitId)) return deny(res, 404, 'Unit tidak ditemukan.');
      if (mode === 'member' && !access.memberUnitIds.has(unitId)) {
        return deny(res, 403, 'Hanya anggota unit yang dapat melakukan aksi ini.');
      }
      if (mode === 'edit' && !access.editableUnitIds.has(unitId)) {
        return deny(res, 403, 'Hanya koordinator unit yang dapat melakukan aksi ini.');
      }
      req.unitId = unitId;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

async function requireSystemAdmin(req, res, next) {
  try {
    const access = await ensureAccess(req);
    if (!access) return deny(res, 401, 'Akun tidak aktif atau hak akses berubah. Silakan login kembali.');
    if (!access.isSystemAdmin) return deny(res, 403, 'Akses ditolak. Hanya admin sistem.');
    return next();
  } catch (error) {
    return next(error);
  }
}

/** Filter direktorat untuk service baca program/proposal (undefined | string | string[]). */
function programViewFilter(req) {
  return scopeToFilter(req.access.programViewScope);
}

/**
 * Actor yang diharapkan service admin lama (yang memeriksa actor.role === 'OPERATOR').
 * Cakupan ALL -> UPDATER; satu direktorat -> OPERATOR direktorat itu; beberapa direktorat ->
 * UPDATER (direktorat target WAJIB sudah divalidasi pemanggil, lihat assertDirektoratInScope).
 */
function toServiceActor(req, permission) {
  const access = req.access;
  const scope = permissionScope(access, permission);
  const base = { id: access.userId, userId: access.userId };
  if (scope === ALL) return { ...base, role: 'UPDATER', operatorDirektorat: null };
  if (scope.length === 1) return { ...base, role: 'OPERATOR', operatorDirektorat: scope[0] };
  return { ...base, role: 'UPDATER', operatorDirektorat: null };
}

module.exports = {
  DIREKTORATS,
  loadAccess,
  ensureAccess,
  requirePermission,
  requireAnyProgramWrite,
  requireUnitAccess,
  requireSystemAdmin,
  permissionScope,
  programViewFilter,
  toServiceActor,
  direktoratResolvers,
};
