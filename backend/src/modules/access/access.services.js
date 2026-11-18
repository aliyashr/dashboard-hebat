// File: access.services.js
// Model akses Risbang Workspace (ARSITEKTUR.md bagian 4).
//
// Cakupan direktorat direpresentasikan sebagai:
//   'ALL'                     semua direktorat
//   ['DPPM', 'DHK', ...]      daftar direktorat (terurut, unik); [] = tidak punya akses
const prisma = require('../../config/prisma');
const { DIREKTORATS } = require('../../config/direktorat');
const ALL = 'ALL';

const PROGRAM_PERMISSIONS = [
  'PROGRAM_VIEW',
  'PROGRAM_MANAGE',
  'PROGRAM_STAGE_UPDATE',
  'PROPOSAL_UPLOAD',
  'PROPOSAL_STAGE_UPDATE',
  'PENCAIRAN_UPDATE',
];
/** Permission yang memberi hak UBAH data program (semuanya juga memberi hak lihat). */
const PROGRAM_WRITE_PERMISSIONS = PROGRAM_PERMISSIONS.filter((p) => p !== 'PROGRAM_VIEW');
/** Permission yang membuat ruang Update Program sebuah direktorat tampil (5.4). */
const QUEUE_PERMISSIONS = ['PROGRAM_STAGE_UPDATE', 'PROPOSAL_STAGE_UPDATE', 'PENCAIRAN_UPDATE'];
const ALL_PERMISSIONS = [...PROGRAM_PERMISSIONS, 'KNOWLEDGE_VIEW'];
/** Tipe unit yang boleh punya peran PIMPINAN. Tim, Subbagian, Subdirektorat memakai KOORDINATOR. */
const PIMPINAN_UNIT_TYPES = ['DITJEN', 'DIREKTORAT', 'SEKRETARIAT', 'BAGIAN'];

// ---------------------------------------------------------------------------
// Utilitas cakupan
// ---------------------------------------------------------------------------
function normalizeScope(scope) {
  if (scope === ALL) return ALL;
  const list = Array.from(new Set((scope || []).filter((d) => DIREKTORATS.includes(d))));
  if (list.length === DIREKTORATS.length) return ALL;
  return DIREKTORATS.filter((d) => list.includes(d));
}

function mergeScopes(...scopes) {
  if (scopes.some((s) => s === ALL)) return ALL;
  return normalizeScope(scopes.flat());
}

function scopeIncludes(scope, direktorat) {
  if (scope === ALL) return true;
  if (!direktorat) return false;
  return scope.includes(String(direktorat).trim().toUpperCase());
}

function scopeIsEmpty(scope) {
  return scope !== ALL && scope.length === 0;
}

/**
 * Bentuk filter direktorat untuk service lama (parameter `operatorDirektorat`):
 * undefined = tanpa filter (ALL), string = satu direktorat (identik dengan perilaku OPERATOR lama),
 * array = beberapa direktorat.
 */
function scopeToFilter(scope) {
  if (scope === ALL) return undefined;
  if (scope.length === 1) return scope[0];
  return scope;
}

// ---------------------------------------------------------------------------
// Penyusunan AccessContext (fungsi murni, mudah diuji)
// ---------------------------------------------------------------------------
/**
 * @param {object} input
 * @param {object} input.user         { id, name, email, role, operatorDirektorat, isSystemAdmin }
 * @param {Array}  input.permissions  [{ permission, scopeDirektorat }]
 * @param {Array}  input.memberships  [{ unitId, role }]
 * @param {Array}  input.units        unit aktif: [{ id, parentId, type, name, code, direktoratCode, hasWorkspace }]
 */
function buildAccessContext({ user, permissions = [], memberships = [], units = [] }) {
  const unitById = new Map(units.map((u) => [u.id, u]));
  const childrenOf = new Map();
  for (const u of units) {
    if (!childrenOf.has(u.parentId)) childrenOf.set(u.parentId, []);
    childrenOf.get(u.parentId).push(u.id);
  }
  const descendantsOf = (unitId) => {
    const out = [];
    const stack = [...(childrenOf.get(unitId) || [])];
    while (stack.length) {
      const id = stack.pop();
      out.push(id);
      stack.push(...(childrenOf.get(id) || []));
    }
    return out;
  };
  const pathOf = (unitId) => {
    const path = [];
    let current = unitById.get(unitById.get(unitId)?.parentId);
    while (current) {
      path.unshift({ id: current.id, name: current.name, type: current.type });
      current = unitById.get(current.parentId);
    }
    return path;
  };

  // 1. Permission per jenis -> cakupan
  const perm = {};
  for (const p of PROGRAM_PERMISSIONS) {
    const rows = permissions.filter((row) => row.permission === p);
    perm[p] = rows.some((row) => row.scopeDirektorat === null || row.scopeDirektorat === undefined)
      ? ALL
      : normalizeScope(rows.map((row) => row.scopeDirektorat));
  }
  perm.KNOWLEDGE_VIEW = permissions.some((row) => row.permission === 'KNOWLEDGE_VIEW');

  // Admin sistem = akses penuh. Satu-satunya tempat aturan ini; middleware dan service
  // cukup membaca cakupan di konteks (tidak ada pengecekan "if admin" di controller).
  const isSystemAdmin = Boolean(user.isSystemAdmin);
  if (isSystemAdmin) {
    for (const p of PROGRAM_PERMISSIONS) perm[p] = ALL;
    perm.KNOWLEDGE_VIEW = true;
  }

  // 2. Keanggotaan (hanya unit aktif)
  const activeMemberships = memberships
    .filter((m) => unitById.has(m.unitId))
    .map((m) => {
      const unit = unitById.get(m.unitId);
      return {
        unitId: unit.id,
        unitName: unit.name,
        unitCode: unit.code,
        unitType: unit.type,
        direktoratCode: unit.direktoratCode || null,
        hasWorkspace: Boolean(unit.hasWorkspace),
        role: m.role,
        path: pathOf(unit.id),
      };
    });

  // Peran PIMPINAN hanya sah di DITJEN/DIREKTORAT/SEKRETARIAT/BAGIAN (divalidasi juga di Pengaturan).
  // Data yang melanggar diperlakukan fail-closed: hanya melihat unit itu sendiri, tanpa turunan/program.
  const isPimpinan = (m) => m.role === 'PIMPINAN' && PIMPINAN_UNIT_TYPES.includes(m.unitType);

  // 3. Cakupan lihat program = semua permission program + PIMPINAN (Ditjen -> ALL, unit lain -> direktorat
  //    pemilik program pada unit itu atau leluhurnya; Sekretariat dan turunannya -> tidak ada).
  const pimpinanScopes = activeMemberships
    .filter(isPimpinan)
    .map((m) => {
      if (m.unitType === 'DITJEN') return ALL;
      // Pimpinan unit di bawah sebuah direktorat pemilik program juga melihat program direktorat itu.
      const owner = [{ id: m.unitId }, ...m.path].map((p) => unitById.get(p.id)).find((u) => u?.direktoratCode);
      return owner ? [owner.direktoratCode] : [];
    });
  const programViewScope = mergeScopes(...PROGRAM_PERMISSIONS.map((p) => perm[p]), ...pimpinanScopes);

  // 3b. Kontributor rencana kerja program (ARSITEKTUR.md 5.9): KOORDINATOR/ANGGOTA di unit direktorat pemilik
  //     program atau turunannya boleh melihat rencana kerja program direktorat itu dan menambah tugasnya sendiri.
  //     Tidak memberi akses ke data program lain (anggaran, proposal) dan tidak mengubah programViewScope.
  const ownerDirektorat = (m) => [{ id: m.unitId }, ...m.path].map((p) => unitById.get(p.id)).find((u) => u?.direktoratCode)?.direktoratCode;
  const programContributeScope = isSystemAdmin
    ? ALL
    : normalizeScope(activeMemberships
      .filter((m) => m.role === 'KOORDINATOR' || m.role === 'ANGGOTA')
      .map(ownerDirektorat)
      .filter(Boolean));

  // 4. Visibilitas unit
  // Direktorat/Sekretariat terdekat (unit itu sendiri atau leluhurnya) = kelompok kerja satu direktorat.
  const DIREKTORAT_GROUP_TYPES = ['DIREKTORAT', 'SEKRETARIAT'];
  const directorateRootOf = (unitId) => {
    let unit = unitById.get(unitId);
    while (unit) {
      if (DIREKTORAT_GROUP_TYPES.includes(unit.type)) return unit.id;
      unit = unitById.get(unit.parentId);
    }
    return null;
  };
  const visibleUnitIds = new Set();
  const editableUnitIds = new Set();
  const memberUnitIds = new Set();
  for (const m of activeMemberships) {
    visibleUnitIds.add(m.unitId);
    if (isPimpinan(m)) {
      for (const id of descendantsOf(m.unitId)) visibleUnitIds.add(id);
    } else if (m.role !== 'PIMPINAN') {
      memberUnitIds.add(m.unitId);
      if (m.role === 'KOORDINATOR') editableUnitIds.add(m.unitId);
      // Anggota/koordinator melihat (baca saja) semua tim di direktorat/sekretariat yang sama.
      // Mengubah tetap hanya di unitnya sendiri (memberUnitIds/editableUnitIds tidak berubah).
      const root = directorateRootOf(m.unitId);
      if (root) {
        visibleUnitIds.add(root);
        for (const id of descendantsOf(root)) visibleUnitIds.add(id);
      }
    }
  }

  if (isSystemAdmin) {
    for (const id of unitById.keys()) {
      visibleUnitIds.add(id);
      memberUnitIds.add(id);
      editableUnitIds.add(id);
    }
  }

  // Pimpinan Ditjen juga membuka Research Knowledge.
  if (activeMemberships.some((m) => isPimpinan(m) && m.unitType === 'DITJEN')) perm.KNOWLEDGE_VIEW = true;

  // 5. Monitoring: cakupan terluas. Level DIREKTORAT = pimpinan unit (direktorat, sekretariat, bagian).
  let monitoring = { level: null, rootUnitIds: [] };
  const pimpinan = activeMemberships.filter(isPimpinan);
  const ditjen = pimpinan.filter((m) => m.unitType === 'DITJEN');
  if (ditjen.length) {
    monitoring = { level: 'DITJEN', rootUnitIds: ditjen.map((m) => m.unitId) };
  } else if (pimpinan.length) {
    monitoring = { level: 'DIREKTORAT', rootUnitIds: pimpinan.map((m) => m.unitId) };
  } else {
    const koordinator = activeMemberships.filter((m) => m.role === 'KOORDINATOR');
    if (koordinator.length) monitoring = { level: 'TIM', rootUnitIds: koordinator.map((m) => m.unitId) };
  }
  if (isSystemAdmin) {
    const roots = units.filter((u) => u.type === 'DITJEN' || !u.parentId).map((u) => u.id);
    monitoring = { level: 'DITJEN', rootUnitIds: roots };
  }

  // 6. Ruang Update Program
  const queueScope = mergeScopes(...QUEUE_PERMISSIONS.map((p) => perm[p]));
  const programQueueDirektorats = queueScope === ALL ? [...DIREKTORATS] : queueScope;

  return {
    userId: user.id,
    user: { id: user.id, name: user.name, email: user.email },
    isSystemAdmin,
    legacyRole: user.role || null,
    legacyOperatorDirektorat: user.operatorDirektorat || null,
    permissionRows: permissions.map((row) => ({ permission: row.permission, scope: row.scopeDirektorat ?? null })),
    perm,
    programViewScope,
    programContributeScope,
    memberships: activeMemberships,
    visibleUnitIds,
    editableUnitIds,
    memberUnitIds,
    monitoring,
    programQueueDirektorats,
    menu: {
      beranda: true,
      ruang_kerja: true,
      program: !scopeIsEmpty(programViewScope),
      monitoring: monitoring.level !== null,
      knowledge: perm.KNOWLEDGE_VIEW,
      pengaturan: isSystemAdmin,
    },
  };
}

// ---------------------------------------------------------------------------
// Pemuatan dari database
// ---------------------------------------------------------------------------
async function getAccessContext(userId) {
  if (!userId) return null;
  const [user, permissions, memberships, units] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        operatorDirektorat: true,
        isActive: true,
        isSystemAdmin: true,
      },
    }),
    prisma.userPermission.findMany({
      where: { userId },
      select: { permission: true, scopeDirektorat: true },
    }),
    prisma.unitMembership.findMany({
      where: { userId },
      select: { unitId: true, role: true },
    }),
    prisma.orgUnit.findMany({
      where: { isActive: true },
      select: {
        id: true,
        parentId: true,
        type: true,
        name: true,
        code: true,
        direktoratCode: true,
        hasWorkspace: true,
      },
    }),
  ]);
  if (!user || !user.isActive) return null;
  return buildAccessContext({ user, permissions, memberships, units });
}

/** Bentuk respons GET /api/me/access (snake_case, ARSITEKTUR.md 5.2). */
function toAccessResponse(ctx) {
  const scopeOut = (scope) => (scope === ALL ? ALL : scope);
  return {
    user: {
      id: ctx.user.id,
      name: ctx.user.name,
      email: ctx.user.email,
      is_system_admin: ctx.isSystemAdmin,
      legacy_role: ctx.legacyRole,
      legacy_operator_direktorat: ctx.legacyOperatorDirektorat,
    },
    permissions: ctx.permissionRows,
    program_scope: {
      view: scopeOut(ctx.programViewScope),
      manage: scopeOut(ctx.perm.PROGRAM_MANAGE),
      stage_update: scopeOut(ctx.perm.PROGRAM_STAGE_UPDATE),
      proposal_upload: scopeOut(ctx.perm.PROPOSAL_UPLOAD),
      proposal_stage_update: scopeOut(ctx.perm.PROPOSAL_STAGE_UPDATE),
      pencairan_update: scopeOut(ctx.perm.PENCAIRAN_UPDATE),
    },
    can_view_knowledge: ctx.perm.KNOWLEDGE_VIEW,
    memberships: ctx.memberships.map((m) => ({
      unit_id: m.unitId,
      unit_name: m.unitName,
      unit_code: m.unitCode,
      unit_type: m.unitType,
      has_workspace: m.hasWorkspace,
      role: m.role,
      direktorat_code: m.direktoratCode,
      path: m.path.map((p) => ({ id: p.id, name: p.name })),
    })),
    program_queue_direktorats: ctx.programQueueDirektorats,
    monitoring: { level: ctx.monitoring.level, root_unit_ids: ctx.monitoring.rootUnitIds },
    menu: ctx.menu,
  };
}

/**
 * Peran yang dikirim ke ASRI (ARSITEKTUR.md 4.6). Akun lama tetap memakai role lamanya
 * sehingga perilaku ASRI tidak berubah; akun baru dipetakan dari cakupan lihat program.
 */
function toAiRole(ctx) {
  if (ctx.legacyRole) {
    return {
      user_role: ctx.legacyRole,
      operator_direktorat: ctx.legacyRole === 'OPERATOR' ? ctx.legacyOperatorDirektorat : null,
    };
  }
  if (ctx.programViewScope === ALL) return { user_role: 'SUPERVISOR', operator_direktorat: null };
  if (ctx.programViewScope.length === 1) {
    return { user_role: 'OPERATOR', operator_direktorat: ctx.programViewScope[0] };
  }
  return { user_role: 'OPERATOR', operator_direktorat: '__TANPA_DIREKTORAT__' };
}

module.exports = {
  ALL,
  DIREKTORATS,
  PROGRAM_PERMISSIONS,
  PROGRAM_WRITE_PERMISSIONS,
  QUEUE_PERMISSIONS,
  ALL_PERMISSIONS,
  PIMPINAN_UNIT_TYPES,
  normalizeScope,
  mergeScopes,
  scopeIncludes,
  scopeIsEmpty,
  scopeToFilter,
  buildAccessContext,
  getAccessContext,
  toAccessResponse,
  toAiRole,
};
