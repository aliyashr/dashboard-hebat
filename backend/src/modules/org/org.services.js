// File: org.services.js
// Milik Jalur C (Pengaturan). Logika bisnis organisasi, pengguna, permission, audit log, dan pengaturan.
// Kontrak: docs/risbang-workspace/ARSITEKTUR.md bagian 5.5.
const bcrypt = require('bcryptjs');
const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');

const VALID_UNIT_TYPES = ['DITJEN', 'DIREKTORAT', 'SEKRETARIAT', 'SUBDIREKTORAT', 'BAGIAN', 'SUBBAGIAN', 'TIM'];
/** Peran di tim (redesign-milestone.md 4): PIMPINAN tidak dipakai lagi. */
const VALID_MEMBER_ROLES = ['KOORDINATOR', 'ANGGOTA'];
const MAIN_UNIT_TYPES = ['DIREKTORAT', 'SEKRETARIAT'];

/** Unit utama (DIREKTORAT/SEKRETARIAT terdekat ke atas) dari sebuah unit. */
async function mainUnitOf(unitId) {
  let unit = await prisma.orgUnit.findUnique({ where: { id: unitId }, select: { id: true, type: true, parentId: true, name: true } });
  while (unit && !MAIN_UNIT_TYPES.includes(unit.type)) {
    unit = unit.parentId ? await prisma.orgUnit.findUnique({ where: { id: unit.parentId }, select: { id: true, type: true, parentId: true, name: true } }) : null;
  }
  return unit;
}

/**
 * Keanggotaan hanya di tim (unit ruang kerja di bawah unit utama), dan pengguna non-admin hanya boleh berada di
 * SATU unit utama (DPPM, DHK, DBTPP, atau Setditjen).
 */
async function assertTeamMembership(unit, user) {
  if (!unit.hasWorkspace || MAIN_UNIT_TYPES.includes(unit.type) || unit.type === 'DITJEN') {
    throw badRequest('Keanggotaan hanya bisa diberikan di tim. Pilih tim di bawah DPPM, DHK, DBTPP, atau Setditjen.');
  }
  const main = await mainUnitOf(unit.id);
  if (!main) throw badRequest('Tim ini tidak berada di bawah unit utama mana pun.');
  if (user.isSystemAdmin) return;
  const others = await prisma.unitMembership.findMany({ where: { userId: user.id, unitId: { not: unit.id } }, select: { unitId: true } });
  for (const other of others) {
    const otherMain = await mainUnitOf(other.unitId);
    if (otherMain && otherMain.id !== main.id) {
      throw conflict(`Pengguna sudah berada di unit utama "${otherMain.name}". Satu pengguna hanya boleh berada di satu unit utama.`);
    }
  }
}
const { PIMPINAN_UNIT_TYPES } = require('../access/access.services');
const PIMPINAN_TYPE_MESSAGE = 'Peran Pimpinan hanya untuk unit Ditjen, Direktorat, Sekretariat, atau Bagian. Gunakan Koordinator untuk unit ini.';
const VALID_PERMISSIONS = [
  'PROGRAM_VIEW',
  'PROGRAM_MANAGE',
  'PROGRAM_STAGE_UPDATE',
  'PROPOSAL_UPLOAD',
  'PROPOSAL_STAGE_UPDATE',
  'PENCAIRAN_UPDATE',
  'KNOWLEDGE_VIEW',
];
const { DIREKTORATS: VALID_SCOPES } = require('../../config/direktorat');
const VALID_POLICIES = ['KOORDINATOR', 'SEMUA_ANGGOTA'];

function badRequest(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

function notFound(message) {
  const err = new Error(message);
  err.statusCode = 404;
  return err;
}

function conflict(message, data = undefined) {
  const err = new Error(message);
  err.statusCode = 409;
  if (data) err.data = data;
  return err;
}

function formatUnitNode(u) {
  return {
    id: u.id,
    parent_id: u.parentId ?? null,
    type: u.type,
    name: u.name,
    code: u.code,
    direktorat_code: u.direktoratCode ?? null,
    has_workspace: Boolean(u.hasWorkspace),
    task_create_policy: u.taskCreatePolicy,
    sort_order: u.sortOrder,
    is_active: Boolean(u.isActive),
    member_count: u._count?.memberships ?? 0,
    active_task_count: u._count?.tasks ?? 0,
    children: [],
  };
}

// -----------------------------------------------------------------------------
// 1. UNIT ORGANISASI
// -----------------------------------------------------------------------------

async function listUnits({ includeInactive = false } = {}) {
  const units = await prisma.orgUnit.findMany({
    where: includeInactive ? {} : { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          memberships: true,
          tasks: { where: { archivedAt: null, status: { not: 'SELESAI' } } },
        },
      },
    },
  });

  const nodeMap = new Map();
  const roots = [];

  for (const u of units) {
    nodeMap.set(u.id, formatUnitNode(u));
  }

  for (const u of units) {
    const node = nodeMap.get(u.id);
    if (u.parentId && nodeMap.has(u.parentId)) {
      nodeMap.get(u.parentId).children.push(node);
    } else {
      roots.push(node);
    }
  }

  return roots;
}

async function createUnit(data, actorId) {
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!name) throw badRequest('Nama unit wajib diisi.');

  const type = data.type ? String(data.type).toUpperCase() : '';
  if (!VALID_UNIT_TYPES.includes(type)) {
    throw badRequest(`Tipe unit tidak valid. Pilihan: ${VALID_UNIT_TYPES.join(', ')}.`);
  }

  let parentId = data.parentId ? String(data.parentId).trim() : null;
  if (parentId) {
    const parent = await prisma.orgUnit.findUnique({ where: { id: parentId } });
    if (!parent) throw notFound('Unit induk (parentId) tidak ditemukan.');
  } else {
    // Jika ada unit berakar DITJEN, unit baru selain DITJEN harus punya parentId
    const rootCount = await prisma.orgUnit.count();
    if (rootCount > 0 && type !== 'DITJEN') {
      throw badRequest('Unit induk (parentId) wajib dipilih.');
    }
  }

  // Generate code jika belum ada
  let baseCode = (typeof data.code === 'string' && data.code.trim())
    ? data.code.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-')
    : name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/(^-|-$)/g, '');
  if (!baseCode) baseCode = 'unit';

  let code = baseCode;
  let counter = 1;
  while (await prisma.orgUnit.findUnique({ where: { code } })) {
    counter += 1;
    code = `${baseCode}-${counter}`;
  }

  const defaultHasWorkspace = ['TIM', 'BAGIAN', 'SUBBAGIAN', 'SUBDIREKTORAT'].includes(type);
  const hasWorkspace = typeof data.hasWorkspace === 'boolean' ? data.hasWorkspace : defaultHasWorkspace;

  const taskCreatePolicy = VALID_POLICIES.includes(data.taskCreatePolicy) ? data.taskCreatePolicy : 'SEMUA_ANGGOTA';
  const sortOrder = Number.isInteger(data.sortOrder) ? data.sortOrder : 0;

  const created = await prisma.orgUnit.create({
    data: {
      parentId,
      type,
      name,
      code,
      direktoratCode: null, // direktoratCode tidak bisa diisi lewat API
      hasWorkspace,
      taskCreatePolicy,
      sortOrder,
      isActive: true,
    },
    include: {
      _count: {
        select: { memberships: true, tasks: true },
      },
    },
  });

  await logActivity({
    actorId,
    action: 'org.unit.create',
    entityType: 'OrgUnit',
    entityId: created.id,
    unitId: created.id,
    summary: `menambahkan unit "${created.name}" (${created.type})`,
    metadata: { name: created.name, type: created.type, code: created.code },
  });

  return formatUnitNode(created);
}

async function updateUnit(id, patch, actorId) {
  const unit = await prisma.orgUnit.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          memberships: true,
          tasks: { where: { archivedAt: null, status: { not: 'SELESAI' } } },
        },
      },
    },
  });
  if (!unit) throw notFound('Unit tidak ditemukan.');

  const updateData = {};

  if (patch.name !== undefined) {
    const name = String(patch.name).trim();
    if (!name) throw badRequest('Nama unit tidak boleh kosong.');
    updateData.name = name;
  }

  if (patch.type !== undefined) {
    const type = String(patch.type).toUpperCase();
    if (!VALID_UNIT_TYPES.includes(type)) {
      throw badRequest(`Tipe unit tidak valid. Pilihan: ${VALID_UNIT_TYPES.join(', ')}.`);
    }
    if (unit.direktoratCode && type !== unit.type) {
      throw conflict('Tipe unit direktorat program tidak dapat diubah.');
    }
    if (type !== unit.type && !PIMPINAN_UNIT_TYPES.includes(type)) {
      const pimpinanCount = await prisma.unitMembership.count({ where: { unitId: id, role: 'PIMPINAN' } });
      if (pimpinanCount > 0) {
        throw conflict('Unit ini masih memiliki Pimpinan. Ubah peran Pimpinan menjadi Koordinator sebelum mengganti tipe unit.');
      }
    }
    updateData.type = type;
  }

  if (typeof patch.hasWorkspace === 'boolean') {
    updateData.hasWorkspace = patch.hasWorkspace;
  }

  if (patch.taskCreatePolicy !== undefined) {
    if (!VALID_POLICIES.includes(patch.taskCreatePolicy)) {
      throw badRequest(`Kebijakan tugas tidak valid. Pilihan: ${VALID_POLICIES.join(', ')}.`);
    }
    updateData.taskCreatePolicy = patch.taskCreatePolicy;
  }

  if (patch.sortOrder !== undefined) {
    updateData.sortOrder = Number(patch.sortOrder) || 0;
  }

  const updated = await prisma.orgUnit.update({
    where: { id },
    data: updateData,
    include: {
      _count: {
        select: {
          memberships: true,
          tasks: { where: { archivedAt: null, status: { not: 'SELESAI' } } },
        },
      },
    },
  });

  await logActivity({
    actorId,
    action: 'org.unit.update',
    entityType: 'OrgUnit',
    entityId: updated.id,
    unitId: updated.id,
    summary: `memperbarui unit "${updated.name}"`,
    metadata: updateData,
  });

  return formatUnitNode(updated);
}

async function isDescendant(possibleParentId, rootId) {
  let currentId = possibleParentId;
  const visited = new Set();
  while (currentId) {
    if (currentId === rootId) return true;
    if (visited.has(currentId)) break;
    visited.add(currentId);
    const parent = await prisma.orgUnit.findUnique({
      where: { id: currentId },
      select: { parentId: true },
    });
    currentId = parent?.parentId ?? null;
  }
  return false;
}

async function moveUnit(id, { parentId, sortOrder }, actorId) {
  const unit = await prisma.orgUnit.findUnique({ where: { id } });
  if (!unit) throw notFound('Unit tidak ditemukan.');

  if (unit.direktoratCode) {
    throw conflict('Unit direktorat program tidak dapat dipindahkan.');
  }

  if (!parentId) throw badRequest('Unit induk tujuan (parentId) wajib diisi.');
  if (parentId === id) throw badRequest('Unit tidak dapat menjadi induk bagi dirinya sendiri.');

  const parent = await prisma.orgUnit.findUnique({ where: { id: parentId } });
  if (!parent) throw notFound('Unit induk tujuan tidak ditemukan.');

  const cycle = await isDescendant(parentId, id);
  if (cycle) {
    throw conflict('Tidak dapat memindahkan unit ke bawah keturunannya sendiri.');
  }

  const updated = await prisma.orgUnit.update({
    where: { id },
    data: {
      parentId,
      sortOrder: sortOrder !== undefined ? Number(sortOrder) || 0 : unit.sortOrder,
    },
    include: {
      _count: {
        select: {
          memberships: true,
          tasks: { where: { archivedAt: null, status: { not: 'SELESAI' } } },
        },
      },
    },
  });

  await logActivity({
    actorId,
    action: 'org.unit.move',
    entityType: 'OrgUnit',
    entityId: updated.id,
    unitId: updated.id,
    summary: `memindahkan unit "${updated.name}" ke bawah "${parent.name}"`,
    metadata: { parentId, parentName: parent.name },
  });

  return formatUnitNode(updated);
}

async function deactivateUnit(id, actorId) {
  const unit = await prisma.orgUnit.findUnique({ where: { id } });
  if (!unit) throw notFound('Unit tidak ditemukan.');

  if (unit.direktoratCode) {
    throw conflict('Unit direktorat program tidak dapat dinonaktifkan.');
  }

  const updated = await prisma.orgUnit.update({
    where: { id },
    data: { isActive: false },
    include: {
      _count: {
        select: {
          memberships: true,
          tasks: { where: { archivedAt: null, status: { not: 'SELESAI' } } },
        },
      },
    },
  });

  await logActivity({
    actorId,
    action: 'org.unit.deactivate',
    entityType: 'OrgUnit',
    entityId: updated.id,
    unitId: updated.id,
    summary: `menonaktifkan unit "${updated.name}"`,
  });

  return formatUnitNode(updated);
}

async function activateUnit(id, actorId) {
  const unit = await prisma.orgUnit.findUnique({ where: { id } });
  if (!unit) throw notFound('Unit tidak ditemukan.');

  const updated = await prisma.orgUnit.update({
    where: { id },
    data: { isActive: true },
    include: {
      _count: {
        select: {
          memberships: true,
          tasks: { where: { archivedAt: null, status: { not: 'SELESAI' } } },
        },
      },
    },
  });

  await logActivity({
    actorId,
    action: 'org.unit.activate',
    entityType: 'OrgUnit',
    entityId: updated.id,
    unitId: updated.id,
    summary: `mengaktifkan unit "${updated.name}"`,
  });

  return formatUnitNode(updated);
}

// -----------------------------------------------------------------------------
// 2. KEANGGOTAAN UNIT
// -----------------------------------------------------------------------------

async function listMembers(unitId) {
  const unit = await prisma.orgUnit.findUnique({ where: { id: unitId } });
  if (!unit) throw notFound('Unit tidak ditemukan.');

  const members = await prisma.unitMembership.findMany({
    where: { unitId },
    include: {
      user: {
        select: { id: true, name: true, email: true, isActive: true },
      },
    },
    orderBy: [{ role: 'asc' }, { user: { name: 'asc' } }],
  });

  const userIds = members.map((m) => m.userId);
  const otherMemberships = userIds.length > 0
    ? await prisma.unitMembership.findMany({
        where: { userId: { in: userIds }, unitId: { not: unitId } },
        include: { unit: { select: { id: true, name: true } } },
      })
    : [];

  return members.map((m) => {
    const others = otherMemberships
      .filter((om) => om.userId === m.userId)
      .map((om) => ({ unit_id: om.unit.id, name: om.unit.name, role: om.role }));

    return {
      membership_id: m.id,
      user: { id: m.user.id, name: m.user.name },
      email: m.user.email,
      role: m.role,
      other_units: others,
    };
  });
}

async function addMember(unitId, { userId, role }, actorId) {
  const unit = await prisma.orgUnit.findUnique({ where: { id: unitId } });
  if (!unit) throw notFound('Unit tidak ditemukan.');

  if (!userId) throw badRequest('Pengguna (userId) wajib dipilih.');
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('Pengguna tidak ditemukan.');

  const upperRole = role ? String(role).toUpperCase() : '';
  if (!VALID_MEMBER_ROLES.includes(upperRole)) {
    throw badRequest(`Peran tidak valid. Pilihan: ${VALID_MEMBER_ROLES.join(', ')}.`);
  }
  await assertTeamMembership(unit, user);

  const existing = await prisma.unitMembership.findUnique({
    where: { userId_unitId: { userId, unitId } },
  });
  if (existing) {
    throw conflict('Pengguna sudah menjadi anggota unit ini.');
  }

  const membership = await prisma.unitMembership.create({
    data: {
      unitId,
      userId,
      role: upperRole,
    },
    include: {
      user: { select: { id: true, name: true, email: true } },
      unit: { select: { id: true, name: true } },
    },
  });

  await logActivity({
    actorId,
    action: 'org.member.add',
    entityType: 'UnitMembership',
    entityId: membership.id,
    unitId,
    summary: `menambahkan ${membership.user.name} sebagai ${membership.role} di "${unit.name}"`,
    metadata: { userId, role: membership.role },
  });

  return {
    membership_id: membership.id,
    user: { id: membership.user.id, name: membership.user.name },
    email: membership.user.email,
    role: membership.role,
    unit_id: unitId,
  };
}

async function updateMembership(id, { role }, actorId) {
  const membership = await prisma.unitMembership.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      unit: { select: { id: true, name: true, type: true } },
    },
  });
  if (!membership) throw notFound('Keanggotaan tidak ditemukan.');

  const upperRole = role ? String(role).toUpperCase() : '';
  if (!VALID_MEMBER_ROLES.includes(upperRole)) {
    throw badRequest(`Peran tidak valid. Pilihan: ${VALID_MEMBER_ROLES.join(', ')}.`);
  }
  const updated = await prisma.unitMembership.update({
    where: { id },
    data: { role: upperRole },
    include: {
      user: { select: { id: true, name: true, email: true } },
      unit: { select: { id: true, name: true } },
    },
  });

  await logActivity({
    actorId,
    action: 'org.member.update_role',
    entityType: 'UnitMembership',
    entityId: id,
    unitId: membership.unitId,
    summary: `mengubah peran ${membership.user.name} di "${membership.unit.name}" menjadi ${upperRole}`,
    metadata: { oldRole: membership.role, newRole: upperRole },
  });

  return {
    membership_id: updated.id,
    user: { id: updated.user.id, name: updated.user.name },
    email: updated.user.email,
    role: updated.role,
    unit_id: updated.unitId,
  };
}

function formatUserResponse(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    is_active: user.isActive,
    is_system_admin: Boolean(user.isSystemAdmin),
    legacy_role: user.role ?? null,
    memberships_count: user._count?.memberships ?? 0,
    permissions_summary: (user.permissions || []).map((perm) => ({
      permission: perm.permission,
      scope: perm.scopeDirektorat ?? null,
    })),
  };
}

async function removeMembership(id, forceInput = false, actorId) {
  const force = typeof forceInput === 'boolean' ? forceInput : Boolean(forceInput?.force);
  const membership = await prisma.unitMembership.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      unit: { select: { id: true, name: true, type: true } },
    },
  });
  if (!membership) throw notFound('Keanggotaan tidak ditemukan.');

  if (!force) {
    const activeTasksCount = await prisma.workTask.count({
      where: {
        unitId: membership.unitId,
        picUserId: membership.userId,
        archivedAt: null,
        status: { not: 'SELESAI' },
      },
    });
    if (activeTasksCount > 0) {
      throw conflict(
        `Pengguna masih menjadi PIC pada ${activeTasksCount} tugas aktif di unit ini. Gunakan force=true untuk tetap mengeluarkan.`,
        { active_task_count: activeTasksCount }
      );
    }
  }

  await prisma.unitMembership.delete({ where: { id } });

  await logActivity({
    actorId,
    action: 'org.member.remove',
    entityType: 'UnitMembership',
    entityId: id,
    unitId: membership.unitId,
    summary: `mengeluarkan ${membership.user.name} dari "${membership.unit.name}"`,
    metadata: { force, userId: membership.userId },
  });

  return { id };
}

// -----------------------------------------------------------------------------
// 3. PENGGUNA (USERS)
// -----------------------------------------------------------------------------

async function listUsers({ search, isActive, page = 1, limit = 20 } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (p - 1) * l;

  const where = {};
  if (search && String(search).trim()) {
    const s = String(search).trim();
    where.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { email: { contains: s, mode: 'insensitive' } },
    ];
  }

  if (isActive !== undefined && isActive !== null && isActive !== '') {
    where.isActive = String(isActive) === 'true';
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: l,
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { memberships: true } },
        permissions: { select: { permission: true, scopeDirektorat: true } },
      },
    }),
  ]);

  // Hak ubah program dan unit utama dihitung dari model akses yang berlaku (satu sumber aturan),
  // karena izin lama (UserPermission) tidak dibaca lagi. permissions_summary dipertahankan untuk kompatibilitas.
  const { getAccessContext, ALL } = require('../access/access.services');
  const contexts = await Promise.all(users.map((u) => getAccessContext(u.id).catch(() => null)));
  const data = users.map((u, i) => {
    const ctx = contexts[i];
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      is_active: u.isActive,
      is_system_admin: u.isSystemAdmin,
      legacy_role: u.role,
      memberships_count: u._count.memberships,
      main_unit: ctx?.mainUnit ? { name: ctx.mainUnit.name, direktorat_code: ctx.mainUnit.direktoratCode ?? null } : null,
      program_write: !ctx ? [] : ctx.programWriteScope === ALL ? 'ALL' : [...ctx.programWriteScope],
      permissions_summary: u.permissions.map((perm) => ({
        permission: perm.permission,
        scope: perm.scopeDirektorat ?? null,
      })),
    };
  });

  return {
    data,
    meta: {
      page: p,
      limit: l,
      total,
      total_pages: Math.ceil(total / l),
    },
  };
}

async function createUser(input, actorId) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) throw badRequest('Nama pengguna wajib diisi.');

  const emailRaw = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  if (!emailRaw || !/^\S+@\S+\.\S+$/.test(emailRaw)) {
    throw badRequest('Format email tidak valid.');
  }

  const password = typeof input.password === 'string' ? input.password : '';
  if (!password || password.length < 8) {
    throw badRequest('Kata sandi minimal 8 karakter.');
  }

  const existing = await prisma.user.findUnique({ where: { email: emailRaw } });
  if (existing) {
    throw conflict('Email sudah terdaftar.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const isSystemAdmin = Boolean(input.isSystemAdmin);

  const user = await prisma.user.create({
    data: {
      name,
      email: emailRaw,
      passwordHash,
      isSystemAdmin,
      isActive: true,
      role: null,
    },
    include: {
      _count: { select: { memberships: true } },
      permissions: { select: { permission: true, scopeDirektorat: true } },
    },
  });

  await logActivity({
    actorId,
    action: 'org.user.create',
    entityType: 'User',
    entityId: user.id,
    summary: `membuat akun pengguna "${user.name}" (${user.email})${isSystemAdmin ? ' [Admin Sistem]' : ''}`,
    metadata: { email: user.email, isSystemAdmin },
  });

  return formatUserResponse(user);
}

async function updateUser(id, patch, actorId) {
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      _count: { select: { memberships: true } },
      permissions: { select: { permission: true, scopeDirektorat: true } },
    },
  });
  if (!user) throw notFound('Pengguna tidak ditemukan.');

  const updateData = {};

  if (patch.name !== undefined) {
    const name = String(patch.name).trim();
    if (!name) throw badRequest('Nama tidak boleh kosong.');
    updateData.name = name;
  }

  if (typeof patch.isActive === 'boolean') {
    if (id === actorId && patch.isActive === false) {
      throw conflict('Tidak dapat menonaktifkan akun sendiri.');
    }
    updateData.isActive = patch.isActive;
  }

  if (typeof patch.isSystemAdmin === 'boolean') {
    updateData.isSystemAdmin = patch.isSystemAdmin;
  }

  // Jika mencabut status admin atau menonaktifkan pengguna yang saat ini admin sistem
  const isRevokingAdmin = user.isSystemAdmin && updateData.isSystemAdmin === false;
  const isDeactivatingAdmin = user.isSystemAdmin && updateData.isActive === false;
  if (isRevokingAdmin || isDeactivatingAdmin) {
    const remainingAdmins = await prisma.user.count({
      where: {
        isSystemAdmin: true,
        isActive: true,
        id: { not: id },
      },
    });
    if (remainingAdmins === 0) {
      throw conflict('Tidak dapat mencabut status admin atau menonaktifkan admin sistem terakhir.');
    }
  }

  const updated = await prisma.user.update({
    where: { id },
    data: updateData,
    include: {
      _count: { select: { memberships: true } },
      permissions: { select: { permission: true, scopeDirektorat: true } },
    },
  });

  await logActivity({
    actorId,
    action: 'org.user.update',
    entityType: 'User',
    entityId: id,
    summary: `memperbarui data pengguna "${updated.name}" (${updated.email})`,
    metadata: updateData,
  });

  return formatUserResponse(updated);
}

async function resetPassword(id, passwordInput, actorId) {
  const password = typeof passwordInput === 'object' && passwordInput !== null
    ? passwordInput.password
    : passwordInput;
  if (typeof password !== 'string' || password.length < 8) {
    throw badRequest('Kata sandi minimal 8 karakter.');
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw notFound('Pengguna tidak ditemukan.');

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.update({
    where: { id },
    data: { passwordHash },
  });

  await logActivity({
    actorId,
    action: 'org.user.reset_password',
    entityType: 'User',
    entityId: id,
    summary: `mereset kata sandi pengguna "${user.name}" (${user.email})`,
  });

  return { id };
}

// -----------------------------------------------------------------------------
// 4. PERMISSION
// -----------------------------------------------------------------------------

async function listPermissions({ search, page = 1, limit = 20 } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (p - 1) * l;

  const where = {};
  if (search && String(search).trim()) {
    const s = String(search).trim();
    where.OR = [
      { name: { contains: s, mode: 'insensitive' } },
      { email: { contains: s, mode: 'insensitive' } },
    ];
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: l,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        permissions: {
          select: { permission: true, scopeDirektorat: true },
          orderBy: { permission: 'asc' },
        },
      },
    }),
  ]);

  const data = users.map((u) => ({
    user: { id: u.id, name: u.name, email: u.email },
    permissions: u.permissions.map((perm) => ({
      permission: perm.permission,
      scope: perm.scopeDirektorat ?? null,
    })),
  }));

  return {
    data,
    meta: {
      page: p,
      limit: l,
      total,
      total_pages: Math.ceil(total / l),
    },
  };
}

async function replacePermissions(userId, permissionsList, actorId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw notFound('Pengguna tidak ditemukan.');

  if (!Array.isArray(permissionsList)) {
    throw badRequest('Daftar permissions harus berupa array.');
  }

  const cleaned = [];
  const seen = new Set();

  for (const item of permissionsList) {
    if (!item || !item.permission) continue;
    const perm = String(item.permission).toUpperCase();
    if (!VALID_PERMISSIONS.includes(perm)) {
      throw badRequest(`Permission tidak valid: "${item.permission}".`);
    }

    let scope = item.scopeDirektorat ? String(item.scopeDirektorat).toUpperCase() : null;
    if (scope !== null && !VALID_SCOPES.includes(scope)) {
      throw badRequest(`Cakupan direktorat tidak valid: "${item.scopeDirektorat}". Pilihan: DPPM, DHK, DBTPP, atau null (semua).`);
    }

    const key = `${perm}:${scope ?? 'ALL'}`;
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push({
        userId,
        permission: perm,
        scopeDirektorat: scope,
        grantedById: actorId,
      });
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.userPermission.deleteMany({ where: { userId } });
    if (cleaned.length > 0) {
      await tx.userPermission.createMany({ data: cleaned });
    }
  });

  await logActivity({
    actorId,
    action: 'org.permissions.replace',
    entityType: 'User',
    entityId: userId,
    summary: `memperbarui izin untuk pengguna "${user.name}" (${cleaned.length} izin)`,
    metadata: { count: cleaned.length, permissions: cleaned.map((c) => ({ p: c.permission, s: c.scopeDirektorat })) },
  });

  return cleaned.map((c) => ({
    permission: c.permission,
    scope: c.scopeDirektorat ?? null,
  }));
}

// -----------------------------------------------------------------------------
// 5. AUDIT LOG
// -----------------------------------------------------------------------------

async function listAuditLogs({ actor_id, action, entity_type, unit_id, from, to, page = 1, limit = 20 } = {}) {
  const p = Math.max(1, parseInt(page, 10) || 1);
  const l = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (p - 1) * l;

  const where = {};
  if (actor_id) where.actorId = String(actor_id);
  if (action) where.action = { contains: String(action), mode: 'insensitive' };
  if (entity_type) where.entityType = String(entity_type);
  if (unit_id) where.unitId = String(unit_id);

  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      where.createdAt.lte = toDate;
    }
  }

  const [total, logs] = await Promise.all([
    prisma.activityLog.count({ where }),
    prisma.activityLog.findMany({
      where,
      skip,
      take: l,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    }),
  ]);

  const data = logs.map((log) => ({
    id: log.id,
    actor: log.actor ? { id: log.actor.id, name: log.actor.name } : null,
    action: log.action,
    entity_type: log.entityType,
    entity_id: log.entityId,
    summary: log.summary,
    metadata: log.metadata ?? null,
    created_at: log.createdAt.toISOString(),
  }));

  return {
    data,
    meta: {
      page: p,
      limit: l,
      total,
      total_pages: Math.ceil(total / l),
    },
  };
}

// -----------------------------------------------------------------------------
// 6. PENGATURAN APLIKASI
// -----------------------------------------------------------------------------

const { DEFAULT_SETTINGS, PUBLIC_SETTING_KEYS } = require('../../config/appSettings');

async function getSettings() {
  const rows = await prisma.appSetting.findMany();
  const result = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    result[r.key] = r.value;
  }
  return result;
}

async function getPublicSettings() {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: PUBLIC_SETTING_KEYS } } });
  const result = {};
  for (const key of PUBLIC_SETTING_KEYS) result[key] = DEFAULT_SETTINGS[key];
  for (const r of rows) {
    // String kosong disimpan admin = sembunyikan baris itu; selain string diabaikan (pakai default).
    if (typeof r.value === 'string') result[r.key] = r.value.trim();
  }
  return result;
}

async function updateSettings(patch, actorId) {
  if (!patch || typeof patch !== 'object') {
    throw badRequest('Payload pengaturan harus berupa objek.');
  }

  const entries = Object.entries(patch);
  for (const [key, val] of entries) {
    if (typeof key !== 'string' || !key.trim()) continue;
    await prisma.appSetting.upsert({
      where: { key },
      update: { value: val, updatedById: actorId },
      create: { key, value: val, updatedById: actorId },
    });
  }

  await logActivity({
    actorId,
    action: 'org.settings.update',
    entityType: 'AppSetting',
    entityId: 'global',
    summary: 'memperbarui pengaturan aplikasi',
    metadata: patch,
  });

  return getSettings();
}

module.exports = {
  listUnits,
  createUnit,
  updateUnit,
  moveUnit,
  deactivateUnit,
  activateUnit,
  listMembers,
  addMember,
  updateMembership,
  removeMembership,
  listUsers,
  createUser,
  updateUser,
  resetPassword,
  listPermissions,
  replacePermissions,
  listAuditLogs,
  getSettings,
  getPublicSettings,
  updateSettings,
};
