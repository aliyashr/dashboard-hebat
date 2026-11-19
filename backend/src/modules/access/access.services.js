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
/** Tipe unit utama (redesign-milestone.md 4.3). */
const MAIN_UNIT_TYPES = ['DIREKTORAT', 'SEKRETARIAT'];
/** Peran di tim. PIMPINAN tidak dipakai lagi. */
const TEAM_ROLES = ['KOORDINATOR', 'ANGGOTA'];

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
 * Model akses (redesign-milestone.md bagian 4, 19 November 2026).
 * - Admin (isSystemAdmin): akses penuh.
 * - Pengguna lain berada di satu UNIT UTAMA (DIREKTORAT DPPM/DHK/DBTPP atau SEKRETARIAT) lewat tim-timnya,
 *   dengan peran KOORDINATOR atau ANGGOTA per tim. Peran PIMPINAN tidak dipakai lagi (diabaikan).
 * - Semua pengguna aktif MELIHAT semua program. Hak UBAH program diturunkan dari unit utama:
 *   direktorat sendiri, Setditjen = semua, admin = semua. UserPermission tidak dibaca lagi.
 *
 * @param {object} input
 * @param {object} input.user         { id, name, email, role, operatorDirektorat, isSystemAdmin }
 * @param {Array}  input.memberships  [{ unitId, role }]
 * @param {Array}  input.units        unit aktif: [{ id, parentId, type, name, code, direktoratCode, hasWorkspace }]
 */
function buildAccessContext({ user, memberships = [], units = [] }) {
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
  /** Unit utama = unit itu sendiri atau leluhur terdekat bertipe DIREKTORAT/SEKRETARIAT. */
  const mainUnitOf = (unitId) => {
    let unit = unitById.get(unitId);
    while (unit) {
      if (MAIN_UNIT_TYPES.includes(unit.type)) return unit;
      unit = unitById.get(unit.parentId);
    }
    return null;
  };
  const isSystemAdmin = Boolean(user.isSystemAdmin);

  /** Unit DIREKTORAT pemilik program per kode (DPPM -> id unit). */
  const direktoratUnitIds = {};
  for (const u of units) if (u.direktoratCode) direktoratUnitIds[u.direktoratCode] = u.id;
  const mainUnits = units.filter((u) => MAIN_UNIT_TYPES.includes(u.type));
  const secretariatIds = mainUnits.filter((u) => u.type === 'SEKRETARIAT').map((u) => u.id);

  // 1. Keanggotaan tim (unit aktif, peran KOORDINATOR/ANGGOTA)
  const activeMemberships = memberships
    .filter((m) => unitById.has(m.unitId) && TEAM_ROLES.includes(m.role))
    .map((m) => {
      const unit = unitById.get(m.unitId);
      const main = mainUnitOf(unit.id);
      return {
        unitId: unit.id,
        unitName: unit.name,
        unitCode: unit.code,
        unitType: unit.type,
        direktoratCode: main?.direktoratCode || null,
        mainUnitId: main?.id || null,
        hasWorkspace: Boolean(unit.hasWorkspace),
        role: m.role,
        path: pathOf(unit.id),
      };
    });

  // 2. Unit utama: harus tepat satu. Data yang melanggar (dicegah Pengaturan) diperlakukan fail-closed.
  const mainIds = [...new Set(activeMemberships.map((m) => m.mainUnitId).filter(Boolean))];
  const mainUnit = !isSystemAdmin && mainIds.length === 1 ? unitById.get(mainIds[0]) : null;
  const usableMemberships = isSystemAdmin || mainUnit ? activeMemberships : [];
  const isSecretariat = mainUnit?.type === 'SEKRETARIAT';

  // 3. Cakupan program
  const programViewScope = ALL;
  const programWriteScope = isSystemAdmin || isSecretariat
    ? ALL
    : mainUnit?.direktoratCode ? normalizeScope([mainUnit.direktoratCode]) : [];
  const perm = { PROGRAM_VIEW: ALL, KNOWLEDGE_VIEW: true };
  for (const p of PROGRAM_WRITE_PERMISSIONS) perm[p] = programWriteScope;

  // 4. Ruang kerja
  const visibleUnitIds = new Set();
  const editableUnitIds = new Set();
  const memberUnitIds = new Set();
  if (isSystemAdmin) {
    for (const id of unitById.keys()) {
      visibleUnitIds.add(id);
      memberUnitIds.add(id);
      editableUnitIds.add(id);
    }
  } else if (mainUnit) {
    const viewRoots = [mainUnit.id, ...(isSecretariat ? mainUnits.filter((u) => u.type === 'DIREKTORAT').map((u) => u.id) : [])];
    for (const root of viewRoots) {
      visibleUnitIds.add(root);
      for (const id of descendantsOf(root)) visibleUnitIds.add(id);
    }
    for (const m of usableMemberships) {
      memberUnitIds.add(m.unitId);
      if (m.role === 'KOORDINATOR') editableUnitIds.add(m.unitId);
    }
  }

  return {
    userId: user.id,
    user: { id: user.id, name: user.name, email: user.email },
    isSystemAdmin,
    legacyRole: user.role || null,
    legacyOperatorDirektorat: user.operatorDirektorat || null,
    mainUnit: mainUnit
      ? { id: mainUnit.id, name: mainUnit.name, code: mainUnit.code, type: mainUnit.type, direktoratCode: mainUnit.direktoratCode || null }
      : null,
    perm,
    programViewScope,
    programWriteScope,
    /** Kompatibilitas modul rencana kerja program (dihapus di R7). */
    programContributeScope: programWriteScope,
    direktoratUnitIds,
    secretariatIds,
    memberships: usableMemberships,
    visibleUnitIds,
    editableUnitIds,
    memberUnitIds,
    /** Kompatibilitas modul monitoring/update program lama (diganti di R6/R7). */
    monitoring: isSystemAdmin
      ? { level: 'DITJEN', rootUnitIds: units.filter((u) => u.type === 'DITJEN' || !u.parentId).map((u) => u.id) }
      : { level: null, rootUnitIds: [] },
    programQueueDirektorats: programWriteScope === ALL ? [...DIREKTORATS] : programWriteScope,
    menu: {
      beranda: true,
      ruang_kerja: true,
      program: true,
      knowledge: true,
      monitoring: isSystemAdmin,
      pengaturan: isSystemAdmin,
    },
  };
}

// ---------------------------------------------------------------------------
// Pemuatan dari database
// ---------------------------------------------------------------------------
async function getAccessContext(userId) {
  if (!userId) return null;
  const [user, memberships, units] = await Promise.all([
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
  return buildAccessContext({ user, memberships, units });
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
    main_unit: ctx.mainUnit
      ? { id: ctx.mainUnit.id, name: ctx.mainUnit.name, code: ctx.mainUnit.code, type: ctx.mainUnit.type, direktorat_code: ctx.mainUnit.direktoratCode }
      : null,
    program_scope: {
      view: scopeOut(ctx.programViewScope),
      write: scopeOut(ctx.programWriteScope),
      // Kunci lama dipertahankan (bernilai sama dengan write) agar frontend lama tetap bekerja selama transisi.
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
      main_unit_id: m.mainUnitId,
      path: m.path.map((p) => ({ id: p.id, name: p.name })),
    })),
    program_queue_direktorats: ctx.programQueueDirektorats,
    monitoring: { level: ctx.monitoring.level, root_unit_ids: ctx.monitoring.rootUnitIds },
    menu: ctx.menu,
  };
}

/**
 * Peran yang dikirim ke ASRI (ARSITEKTUR.md 4.6). ASRI belum diubah (keputusan Q9): akun lama tetap memakai
 * role lamanya; akun baru dibatasi ke cakupan UBAH program (setara cakupan lihat lama), bukan cakupan lihat baru.
 */
function toAiRole(ctx) {
  if (ctx.legacyRole) {
    return {
      user_role: ctx.legacyRole,
      operator_direktorat: ctx.legacyRole === 'OPERATOR' ? ctx.legacyOperatorDirektorat : null,
    };
  }
  if (ctx.programWriteScope === ALL) return { user_role: 'SUPERVISOR', operator_direktorat: null };
  if (ctx.programWriteScope.length === 1) {
    return { user_role: 'OPERATOR', operator_direktorat: ctx.programWriteScope[0] };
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
  MAIN_UNIT_TYPES,
  TEAM_ROLES,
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
