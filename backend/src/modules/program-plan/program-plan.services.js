// File: program-plan.services.js
// Rencana kerja program: Program -> Milestone -> Sub-milestone -> Tugas (+ dokumen pendukung).
// Terpisah dari Kerja Tim (modules/workspace) yang tetap berbasis unit.
//
// Akses (dibaca dari req.access, dihitung di buildAccessContext):
//   lihat       : direktorat program ada di access.programViewScope, ATAU pengguna kontributor (di bawah)
//   kontributor : KOORDINATOR/ANGGOTA di unit direktorat pemilik atau turunannya (access.programContributeScope):
//                 melihat rencana kerja, menambah sub-milestone, dan menambah tugas untuk DIRINYA SENDIRI;
//                 sub-milestone & tugas buatannya boleh ia ubah/hapus.
//   kelola      : PROGRAM_STAGE_UPDATE atau PROGRAM_MANAGE dengan cakupan direktorat program
//   PIC         : PIC tugas boleh mengubah status & deskripsi serta menambah dokumen tugasnya,
//                 walaupun tidak punya cakupan lihat program (tugas tampil di "Tugas Saya").
// Objek di luar cakupan dijawab 404. Progres tidak disimpan; selalu dihitung dari tugas.
const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');
const { DIREKTORATS, scopeIncludes } = require('../access/access.services');
const { todayJakarta, isoToDbDate } = require('../../utils/period');
const { removeUploadedFile } = require('../../middlewares/upload.middleware');
const { listTasksForUser } = require('../workspace/workspace.queries');

const STATUSES = ['BELUM_MULAI', 'BERJALAN', 'SELESAI'];
const PRIORITIES = ['RENDAH', 'SEDANG', 'TINGGI'];
const MANAGER_FIELDS = ['title', 'description', 'status', 'priority', 'startDate', 'dueDate', 'assignedUnitId', 'picUserId', 'subMilestoneId'];
const PIC_FIELDS = ['status', 'description'];
/** Pembuat tugas (kontributor): semua field kecuali PIC (tugas kontributor selalu miliknya sendiri). */
const CREATOR_FIELDS = MANAGER_FIELDS.filter((field) => field !== 'picUserId');
const MAX_TITLE = 300;

// ---------------------------------------------------------------------------
// Utilitas
// ---------------------------------------------------------------------------
const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const userRef = (u) => (u ? { id: u.id, name: u.name } : null);
const isoDate = (v) => (v ? new Date(v).toISOString().slice(0, 10) : null);
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function assertObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail('Data yang dikirim tidak valid.');
  return value;
}

function parseTitle(value, label) {
  const title = typeof value === 'string' ? value.trim() : '';
  if (!title) throw fail(`Judul ${label} wajib diisi.`);
  if (title.length > MAX_TITLE) throw fail(`Judul ${label} maksimal ${MAX_TITLE} karakter.`);
  return title;
}

function parseText(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw fail('Deskripsi tidak valid.');
  return value.trim() || null;
}

/** "YYYY-MM-DD" -> Date (kolom @db.Date); kosong -> null. */
function parseDate(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const text = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw fail(`Format tanggal ${label} tidak valid (YYYY-MM-DD).`);
  const date = isoToDbDate(text);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) throw fail(`Tanggal ${label} tidak valid.`);
  return date;
}

function parseEnum(value, allowed, label) {
  if (!allowed.includes(value)) throw fail(`${label} tidak valid.`);
  return value;
}

function parseOptionalId(value, label) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.length > 128) throw fail(`${label} tidak valid.`);
  return value;
}

function progressOf(tasks, today = todayJakarta()) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'SELESAI').length;
  const late = tasks.filter((t) => isLate(t, today)).length;
  return { total, done, late, percent: total ? Math.round((done * 100) / total) : 0 };
}

function isLate(task, today = todayJakarta()) {
  return task.status !== 'SELESAI' && Boolean(task.dueDate) && isoDate(task.dueDate) < today;
}

// ---------------------------------------------------------------------------
// Konteks akses per program
// ---------------------------------------------------------------------------
function canView(access, direktorat) {
  return scopeIncludes(access.programViewScope, direktorat);
}

function canContribute(access, direktorat) {
  return scopeIncludes(access.programContributeScope || [], direktorat);
}

/** Boleh membuka rencana kerja: cakupan lihat program, kontributor, atau pengelola. */
function canSeePlan(access, direktorat) {
  return canView(access, direktorat) || canContribute(access, direktorat) || canManage(access, direktorat);
}

function canManage(access, direktorat) {
  return scopeIncludes(access.perm.PROGRAM_STAGE_UPDATE || [], direktorat)
    || scopeIncludes(access.perm.PROGRAM_MANAGE || [], direktorat);
}

async function loadProgram(programId, access, { requireManage = false } = {}) {
  const program = await prisma.program.findFirst({
    where: { id: String(programId), archivedAt: null },
    select: { id: true, name: true, direktorat: true },
  });
  if (!program || !canSeePlan(access, program.direktorat)) throw fail('Program tidak ditemukan.', 404);
  if (requireManage && !canManage(access, program.direktorat)) {
    throw fail('Anda tidak berwenang mengelola rencana kerja program ini.', 403);
  }
  return program;
}

/**
 * Unit yang boleh ditugaskan: semua unit aktif turunan dari unit DIREKTORAT pemilik program
 * (sub-direktorat, tim, bagian, subbagian). Unit direktorat sendiri tidak termasuk.
 */
async function assignableUnits(direktorat) {
  const code = String(direktorat || '').trim().toUpperCase();
  const units = await prisma.orgUnit.findMany({
    where: { isActive: true },
    select: { id: true, parentId: true, name: true, type: true, direktoratCode: true, sortOrder: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const root = units.find((u) => u.direktoratCode === code);
  if (!root) return { root: null, units: [] };
  const children = new Map();
  for (const u of units) {
    if (!children.has(u.parentId)) children.set(u.parentId, []);
    children.get(u.parentId).push(u);
  }
  const out = [];
  const stack = [...(children.get(root.id) || [])].reverse();
  while (stack.length) {
    const unit = stack.pop();
    out.push(unit);
    stack.push(...[...(children.get(unit.id) || [])].reverse());
  }
  return { root, units: out };
}

/** Validasi kombinasi akhir unit + PIC terhadap direktorat program. */
async function assertAssignment(direktorat, assignedUnitId, picUserId) {
  if (!assignedUnitId && !picUserId) return;
  const { root, units } = await assignableUnits(direktorat);
  const unitIds = new Set(units.map((u) => u.id));
  if (assignedUnitId && !unitIds.has(assignedUnitId)) {
    throw fail('Unit penugasan harus sub-unit aktif dari direktorat pemilik program.');
  }
  if (!picUserId) return;
  const allowedUnits = assignedUnitId ? [assignedUnitId] : [...(root ? [root.id] : []), ...unitIds];
  const membership = await prisma.unitMembership.findFirst({
    where: { userId: picUserId, unitId: { in: allowedUnits }, user: { isActive: true } },
    select: { id: true },
  });
  if (!membership) {
    throw fail(assignedUnitId
      ? 'PIC harus anggota aktif unit yang ditugaskan.'
      : 'PIC harus anggota aktif direktorat pemilik program atau sub-unitnya.');
  }
}

// ---------------------------------------------------------------------------
// Serialisasi
// ---------------------------------------------------------------------------
const taskInclude = {
  pic: { select: { id: true, name: true } },
  assignedUnit: { select: { id: true, name: true, type: true } },
  createdBy: { select: { id: true, name: true } },
  documents: {
    where: { archivedAt: null },
    include: { uploadedBy: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  },
};

function taskPermissions(task, access, direktorat) {
  const manager = canManage(access, direktorat);
  const creator = task.createdById === access.userId && canContribute(access, direktorat);
  const pic = Boolean(task.picUserId) && task.picUserId === access.userId;
  return {
    can_edit_fields: manager ? MANAGER_FIELDS : creator ? CREATOR_FIELDS : pic ? PIC_FIELDS : [],
    can_delete: manager || creator,
    can_add_documents: manager || creator || pic,
  };
}

function subMilestoneCanEdit(sub, access, direktorat) {
  return canManage(access, direktorat) || (sub.createdById === access.userId && canContribute(access, direktorat));
}

function documentOut(doc, access, direktorat) {
  return {
    id: doc.id,
    file_name: doc.fileName,
    file_url: doc.fileUrl,
    uploaded_by: userRef(doc.uploadedBy),
    created_at: doc.createdAt.toISOString(),
    can_delete: canManage(access, direktorat) || (Boolean(doc.uploadedById) && doc.uploadedById === access.userId),
  };
}

function taskOut(task, access, direktorat, today = todayJakarta()) {
  return {
    id: task.id,
    sub_milestone_id: task.subMilestoneId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    start_date: isoDate(task.startDate),
    due_date: isoDate(task.dueDate),
    is_late: isLate(task, today),
    assigned_unit: task.assignedUnit ? { id: task.assignedUnit.id, name: task.assignedUnit.name, type: task.assignedUnit.type } : null,
    pic: userRef(task.pic),
    sort_order: task.sortOrder,
    completed_at: task.completedAt ? task.completedAt.toISOString() : null,
    documents: (task.documents || []).map((d) => documentOut(d, access, direktorat)),
    created_by: userRef(task.createdBy),
    created_at: task.createdAt.toISOString(),
    updated_at: task.updatedAt.toISOString(),
    permissions: taskPermissions(task, access, direktorat),
  };
}

function subMilestoneOut(sub, access, direktorat, today) {
  const tasks = sub.tasks || [];
  return {
    id: sub.id,
    milestone_id: sub.milestoneId,
    title: sub.title,
    description: sub.description,
    target_date: isoDate(sub.targetDate),
    sort_order: sub.sortOrder,
    permissions: { can_edit: subMilestoneCanEdit(sub, access, direktorat), can_delete: subMilestoneCanEdit(sub, access, direktorat) },
    progress: progressOf(tasks, today),
    tasks: tasks.map((t) => taskOut(t, access, direktorat, today)),
  };
}

function milestoneOut(milestone, access, direktorat, today) {
  const subs = milestone.subMilestones || [];
  return {
    id: milestone.id,
    program_id: milestone.programId,
    title: milestone.title,
    description: milestone.description,
    target_date: isoDate(milestone.targetDate),
    sort_order: milestone.sortOrder,
    progress: progressOf(subs.flatMap((s) => s.tasks || []), today),
    sub_milestones: subs.map((s) => subMilestoneOut(s, access, direktorat, today)),
  };
}

const activeTasks = { where: { archivedAt: null }, include: taskInclude, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] };
const activeSubs = { where: { archivedAt: null }, include: { tasks: activeTasks }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] };

// ---------------------------------------------------------------------------
// Baca
// ---------------------------------------------------------------------------
async function getPlan(programId, access) {
  const program = await loadProgram(programId, access);
  const milestones = await prisma.programMilestone.findMany({
    where: { programId: program.id, archivedAt: null },
    include: { subMilestones: activeSubs },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  const today = todayJakarta();
  const allTasks = milestones.flatMap((m) => m.subMilestones.flatMap((s) => s.tasks));
  return {
    program: { id: program.id, name: program.name, direktorat: program.direktorat },
    progress: progressOf(allTasks, today),
    capabilities: {
      can_manage: canManage(access, program.direktorat),
      can_contribute: canManage(access, program.direktorat) || canContribute(access, program.direktorat),
    },
    milestones: milestones.map((m) => milestoneOut(m, access, program.direktorat, today)),
  };
}

/** Unit yang boleh ditugaskan beserta anggota aktifnya (calon PIC). */
async function getAssignees(programId, access) {
  const program = await loadProgram(programId, access);
  const { root, units } = await assignableUnits(program.direktorat);
  const ids = [...(root ? [root.id] : []), ...units.map((u) => u.id)];
  const memberships = await prisma.unitMembership.findMany({
    where: { unitId: { in: ids }, user: { isActive: true } },
    select: { unitId: true, user: { select: { id: true, name: true } } },
    orderBy: { user: { name: 'asc' } },
  });
  const membersOf = (unitId) => memberships.filter((m) => m.unitId === unitId).map((m) => userRef(m.user));
  return {
    direktorat_unit: root ? { id: root.id, name: root.name, members: membersOf(root.id) } : null,
    units: units.map((u) => ({ id: u.id, name: u.name, type: u.type, members: membersOf(u.id) })),
  };
}

/** Tugas saya: tugas program dengan saya sebagai PIC, ditambah tugas Kerja Tim (PIC/pendukung). */
async function getMyTasks(access, { includeDone = false } = {}) {
  const today = todayJakarta();
  const rows = await prisma.programTask.findMany({
    where: {
      picUserId: access.userId,
      archivedAt: null,
      ...(includeDone ? {} : { status: { not: 'SELESAI' } }),
      subMilestone: { archivedAt: null, milestone: { archivedAt: null, program: { archivedAt: null } } },
    },
    include: {
      ...taskInclude,
      subMilestone: {
        select: {
          id: true, title: true,
          milestone: { select: { id: true, title: true, program: { select: { id: true, name: true, direktorat: true } } } },
        },
      },
    },
    orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    take: 200,
  });
  const programTasks = rows.map((t) => {
    const program = t.subMilestone.milestone.program;
    return {
      ...taskOut(t, access, program.direktorat, today),
      program: { id: program.id, name: program.name, direktorat: program.direktorat, can_open: canView(access, program.direktorat) },
      milestone: { id: t.subMilestone.milestone.id, title: t.subMilestone.milestone.title },
      sub_milestone: { id: t.subMilestone.id, title: t.subMilestone.title },
    };
  });

  // Kerja Tim lewat fungsi baca bersama Jalur A (hanya unit yang terlihat).
  const teamRows = await listTasksForUser(access.userId, { period: 'all', limit: 100 });
  const teamTasks = teamRows
    .filter((t) => access.visibleUnitIds.has(t.unitId))
    .map((t) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      due_date: isoDate(t.dueDate),
      is_late: isLate(t, today),
      unit: t.unit ? { id: t.unit.id, name: t.unit.name } : null,
      is_pic: t.picUserId === access.userId,
    }));

  return { program_tasks: programTasks, team_tasks: teamTasks };
}

/** Program tempat pengguna boleh menambah tugas (pengelola atau kontributor), untuk form "Tambah tugas". */
async function getContributablePrograms(access) {
  const codes = DIREKTORATS.filter((d) => canManage(access, d) || canContribute(access, d));
  if (!codes.length) return [];
  const programs = await prisma.program.findMany({
    where: { archivedAt: null },
    select: { id: true, name: true, direktorat: true, tahunAnggaran: true },
    orderBy: [{ tahunAnggaran: 'desc' }, { name: 'asc' }],
  });
  // Program.direktorat bertipe string bebas; saring dengan aturan cakupan yang sama dengan endpoint lain.
  return programs
    .filter((p) => canManage(access, p.direktorat) || canContribute(access, p.direktorat))
    .map((p) => ({ id: p.id, name: p.name, direktorat: p.direktorat, tahun_anggaran: p.tahunAnggaran, can_manage: canManage(access, p.direktorat) }));
}

// ---------------------------------------------------------------------------
// Milestone
// ---------------------------------------------------------------------------
async function nextSort(model, where) {
  const max = await prisma[model].aggregate({ where: { ...where, archivedAt: null }, _max: { sortOrder: true } });
  return (max._max.sortOrder || 0) + 1;
}

function parseNodePatch(body, label) {
  const data = {};
  if (has(body, 'title')) data.title = parseTitle(body.title, label);
  if (has(body, 'description')) data.description = parseText(body.description);
  if (has(body, 'targetDate')) data.targetDate = parseDate(body.targetDate, 'target');
  if (has(body, 'sortOrder')) {
    const order = Number(body.sortOrder);
    if (!Number.isInteger(order) || order < 0) throw fail(`Urutan ${label} tidak valid.`);
    data.sortOrder = order;
  }
  return data;
}

/** mode 'manage' = pengelola; 'contribute' = pengelola atau kontributor. */
async function loadMilestone(id, access, { mode = 'manage' } = {}) {
  const milestone = await prisma.programMilestone.findFirst({
    where: { id: String(id), archivedAt: null, program: { archivedAt: null } },
    include: { program: { select: { id: true, name: true, direktorat: true } } },
  });
  const direktorat = milestone?.program.direktorat;
  if (!milestone || !canSeePlan(access, direktorat)) throw fail('Milestone tidak ditemukan.', 404);
  const allowed = mode === 'manage'
    ? canManage(access, direktorat)
    : canManage(access, direktorat) || canContribute(access, direktorat);
  if (!allowed) throw fail('Anda tidak berwenang mengelola rencana kerja program ini.', 403);
  return milestone;
}

async function reloadMilestone(id, access, direktorat) {
  const m = await prisma.programMilestone.findUnique({ where: { id }, include: { subMilestones: activeSubs } });
  return milestoneOut(m, access, direktorat, todayJakarta());
}

async function createMilestone(programId, access, body) {
  body = assertObject(body);
  const program = await loadProgram(programId, access, { requireManage: true });
  const title = parseTitle(body.title, 'milestone');
  const milestone = await prisma.programMilestone.create({
    data: {
      programId: program.id,
      title,
      description: parseText(body.description),
      targetDate: parseDate(body.targetDate, 'target'),
      sortOrder: await nextSort('programMilestone', { programId: program.id }),
      createdById: access.userId,
    },
  });
  await logActivity({
    actorId: access.userId, action: 'program_plan.milestone.create', entityType: 'ProgramMilestone', entityId: milestone.id,
    direktorat: program.direktorat, programId: program.id, summary: `membuat milestone "${title}" pada program "${program.name}"`,
  });
  return reloadMilestone(milestone.id, access, program.direktorat);
}

async function updateMilestone(id, access, body) {
  body = assertObject(body);
  const milestone = await loadMilestone(id, access);
  const data = parseNodePatch(body, 'milestone');
  if (!Object.keys(data).length) throw fail('Tidak ada perubahan yang dikirim.');
  await prisma.programMilestone.update({ where: { id: milestone.id }, data });
  await logActivity({
    actorId: access.userId, action: 'program_plan.milestone.update', entityType: 'ProgramMilestone', entityId: milestone.id,
    direktorat: milestone.program.direktorat, programId: milestone.programId,
    summary: `memperbarui milestone "${data.title || milestone.title}"`, metadata: { fields: Object.keys(data) },
  });
  return reloadMilestone(milestone.id, access, milestone.program.direktorat);
}

async function archiveMilestone(id, access) {
  const milestone = await loadMilestone(id, access);
  const active = await prisma.programTask.count({
    where: { archivedAt: null, status: { not: 'SELESAI' }, subMilestone: { milestoneId: milestone.id, archivedAt: null } },
  });
  if (active > 0) throw fail('Milestone masih memiliki tugas yang belum selesai.', 409);
  const now = new Date();
  await prisma.programMilestone.update({ where: { id: milestone.id }, data: { archivedAt: now, archivedById: access.userId } });
  await logActivity({
    actorId: access.userId, action: 'program_plan.milestone.archive', entityType: 'ProgramMilestone', entityId: milestone.id,
    direktorat: milestone.program.direktorat, programId: milestone.programId, summary: `mengarsipkan milestone "${milestone.title}"`,
  });
  return { id: milestone.id, archived_at: now.toISOString() };
}

// ---------------------------------------------------------------------------
// Sub-milestone
// ---------------------------------------------------------------------------
/** mode 'edit' = pengelola atau pembuat sub-milestone (kontributor); 'contribute' = pengelola atau kontributor. */
async function loadSubMilestone(id, access, { mode = 'edit' } = {}) {
  const sub = await prisma.programSubMilestone.findFirst({
    where: { id: String(id), archivedAt: null, milestone: { archivedAt: null, program: { archivedAt: null } } },
    include: { milestone: { select: { id: true, title: true, programId: true, program: { select: { id: true, name: true, direktorat: true } } } } },
  });
  const direktorat = sub?.milestone.program.direktorat;
  if (!sub || !canSeePlan(access, direktorat)) throw fail('Sub-milestone tidak ditemukan.', 404);
  const allowed = mode === 'edit'
    ? subMilestoneCanEdit(sub, access, direktorat)
    : canManage(access, direktorat) || canContribute(access, direktorat);
  if (!allowed) {
    throw fail(mode === 'edit'
      ? 'Hanya pengelola program atau pembuat sub-milestone yang dapat mengubahnya.'
      : 'Anda tidak berwenang menambah tugas pada program ini.', 403);
  }
  return sub;
}

async function reloadSubMilestone(id, access, direktorat) {
  const sub = await prisma.programSubMilestone.findUnique({ where: { id }, include: { tasks: activeTasks } });
  return subMilestoneOut(sub, access, direktorat, todayJakarta());
}

async function createSubMilestone(milestoneId, access, body) {
  body = assertObject(body);
  const milestone = await loadMilestone(milestoneId, access, { mode: 'contribute' });
  const title = parseTitle(body.title, 'sub-milestone');
  const sub = await prisma.programSubMilestone.create({
    data: {
      milestoneId: milestone.id,
      title,
      description: parseText(body.description),
      targetDate: parseDate(body.targetDate, 'target'),
      sortOrder: await nextSort('programSubMilestone', { milestoneId: milestone.id }),
      createdById: access.userId,
    },
  });
  await logActivity({
    actorId: access.userId, action: 'program_plan.sub_milestone.create', entityType: 'ProgramSubMilestone', entityId: sub.id,
    direktorat: milestone.program.direktorat, programId: milestone.programId,
    summary: `membuat sub-milestone "${title}" pada milestone "${milestone.title}"`,
  });
  return reloadSubMilestone(sub.id, access, milestone.program.direktorat);
}

async function updateSubMilestone(id, access, body) {
  body = assertObject(body);
  const sub = await loadSubMilestone(id, access);
  const data = parseNodePatch(body, 'sub-milestone');
  if (!Object.keys(data).length) throw fail('Tidak ada perubahan yang dikirim.');
  await prisma.programSubMilestone.update({ where: { id: sub.id }, data });
  await logActivity({
    actorId: access.userId, action: 'program_plan.sub_milestone.update', entityType: 'ProgramSubMilestone', entityId: sub.id,
    direktorat: sub.milestone.program.direktorat, programId: sub.milestone.programId,
    summary: `memperbarui sub-milestone "${data.title || sub.title}"`, metadata: { fields: Object.keys(data) },
  });
  return reloadSubMilestone(sub.id, access, sub.milestone.program.direktorat);
}

async function archiveSubMilestone(id, access) {
  const sub = await loadSubMilestone(id, access);
  const active = await prisma.programTask.count({ where: { subMilestoneId: sub.id, archivedAt: null, status: { not: 'SELESAI' } } });
  if (active > 0) throw fail('Sub-milestone masih memiliki tugas yang belum selesai.', 409);
  const now = new Date();
  await prisma.programSubMilestone.update({ where: { id: sub.id }, data: { archivedAt: now, archivedById: access.userId } });
  await logActivity({
    actorId: access.userId, action: 'program_plan.sub_milestone.archive', entityType: 'ProgramSubMilestone', entityId: sub.id,
    direktorat: sub.milestone.program.direktorat, programId: sub.milestone.programId, summary: `mengarsipkan sub-milestone "${sub.title}"`,
  });
  return { id: sub.id, archived_at: now.toISOString() };
}

// ---------------------------------------------------------------------------
// Tugas
// ---------------------------------------------------------------------------
const taskContextInclude = {
  ...taskInclude,
  subMilestone: {
    select: {
      id: true, title: true, archivedAt: true,
      milestone: { select: { id: true, archivedAt: true, programId: true, program: { select: { id: true, name: true, direktorat: true, archivedAt: true } } } },
    },
  },
};

/** Tugas yang boleh disentuh pengguna: dalam cakupan lihat program, atau ia PIC-nya. */
async function loadTask(id, access) {
  const task = await prisma.programTask.findFirst({
    where: {
      id: String(id),
      archivedAt: null,
      subMilestone: { archivedAt: null, milestone: { archivedAt: null, program: { archivedAt: null } } },
    },
    include: taskContextInclude,
  });
  const direktorat = task?.subMilestone.milestone.program.direktorat;
  if (!task || (!canSeePlan(access, direktorat) && task.picUserId !== access.userId)) throw fail('Tugas tidak ditemukan.', 404);
  return { task, direktorat, program: task.subMilestone.milestone.program };
}

function checkDates(startDate, dueDate) {
  if (startDate && dueDate && startDate > dueDate) throw fail('Tanggal mulai tidak boleh setelah tenggat.');
}

async function reloadTask(id, access, direktorat) {
  const task = await prisma.programTask.findUnique({ where: { id }, include: taskInclude });
  return taskOut(task, access, direktorat);
}

async function createTask(subMilestoneId, access, body) {
  body = assertObject(body);
  const sub = await loadSubMilestone(subMilestoneId, access, { mode: 'contribute' });
  const { program } = sub.milestone;
  const title = parseTitle(body.title, 'tugas');
  const status = body.status === undefined ? 'BELUM_MULAI' : parseEnum(body.status, STATUSES, 'Status tugas');
  const priority = body.priority === undefined ? 'SEDANG' : parseEnum(body.priority, PRIORITIES, 'Prioritas tugas');
  const startDate = parseDate(body.startDate, 'mulai');
  const dueDate = parseDate(body.dueDate, 'tenggat');
  checkDates(startDate, dueDate);
  const assignedUnitId = parseOptionalId(body.assignedUnitId, 'Unit penugasan');
  let picUserId = parseOptionalId(body.picUserId, 'PIC');
  if (!canManage(access, program.direktorat)) {
    // Kontributor menambah tugasnya sendiri: PIC selalu dirinya.
    if (picUserId && picUserId !== access.userId) throw fail('Anda hanya dapat menambahkan tugas untuk diri sendiri.', 403);
    picUserId = access.userId;
  }
  await assertAssignment(program.direktorat, assignedUnitId, picUserId);

  const task = await prisma.programTask.create({
    data: {
      subMilestoneId: sub.id,
      title,
      description: parseText(body.description),
      status,
      priority,
      startDate,
      dueDate,
      assignedUnitId,
      picUserId,
      completedAt: status === 'SELESAI' ? new Date() : null,
      sortOrder: await nextSort('programTask', { subMilestoneId: sub.id }),
      createdById: access.userId,
    },
  });
  await logActivity({
    actorId: access.userId, action: 'program_plan.task.create', entityType: 'ProgramTask', entityId: task.id,
    direktorat: program.direktorat, programId: program.id, summary: `membuat tugas "${title}" pada sub-milestone "${sub.title}"`,
  });
  return reloadTask(task.id, access, program.direktorat);
}

async function updateTask(id, access, body) {
  body = assertObject(body);
  const { task, direktorat, program } = await loadTask(id, access);
  const perms = taskPermissions(task, access, direktorat);
  const submitted = MANAGER_FIELDS.filter((k) => has(body, k));
  if (!submitted.length) throw fail('Tidak ada perubahan yang dikirim.');
  const denied = submitted.filter((k) => !perms.can_edit_fields.includes(k));
  if (denied.length) throw fail(`Anda tidak berwenang mengubah field: ${denied.join(', ')}.`, 403);

  const data = { updatedById: access.userId };
  if (has(body, 'title')) data.title = parseTitle(body.title, 'tugas');
  if (has(body, 'description')) data.description = parseText(body.description);
  if (has(body, 'priority')) data.priority = parseEnum(body.priority, PRIORITIES, 'Prioritas tugas');
  if (has(body, 'status')) {
    data.status = parseEnum(body.status, STATUSES, 'Status tugas');
    if (data.status !== task.status) data.completedAt = data.status === 'SELESAI' ? new Date() : null;
  }
  if (has(body, 'startDate')) data.startDate = parseDate(body.startDate, 'mulai');
  if (has(body, 'dueDate')) data.dueDate = parseDate(body.dueDate, 'tenggat');
  checkDates(has(data, 'startDate') ? data.startDate : task.startDate, has(data, 'dueDate') ? data.dueDate : task.dueDate);

  if (has(body, 'assignedUnitId') || has(body, 'picUserId')) {
    const unitId = has(body, 'assignedUnitId') ? parseOptionalId(body.assignedUnitId, 'Unit penugasan') : task.assignedUnitId;
    const picId = has(body, 'picUserId') ? parseOptionalId(body.picUserId, 'PIC') : task.picUserId;
    await assertAssignment(direktorat, unitId, picId);
    data.assignedUnitId = unitId;
    data.picUserId = picId;
  }

  if (has(body, 'subMilestoneId')) {
    const targetId = parseOptionalId(body.subMilestoneId, 'Sub-milestone');
    if (!targetId) throw fail('Tugas wajib berada di satu sub-milestone.');
    if (targetId !== task.subMilestoneId) {
      const target = await prisma.programSubMilestone.findFirst({
        where: { id: targetId, archivedAt: null, milestone: { archivedAt: null, programId: program.id } },
        select: { id: true },
      });
      if (!target) throw fail('Sub-milestone tujuan harus milik program yang sama.');
      data.subMilestoneId = target.id;
      data.sortOrder = await nextSort('programTask', { subMilestoneId: target.id });
    }
  }

  await prisma.programTask.update({ where: { id: task.id }, data });
  await logActivity({
    actorId: access.userId,
    action: has(body, 'status') ? 'program_plan.task.status' : 'program_plan.task.update',
    entityType: 'ProgramTask', entityId: task.id, direktorat, programId: program.id,
    summary: has(body, 'status') && submitted.length === 1
      ? `mengubah status tugas "${task.title}" menjadi ${data.status}`
      : `memperbarui tugas "${data.title || task.title}"`,
    metadata: { fields: submitted },
  });
  return reloadTask(task.id, access, direktorat);
}

async function archiveTask(id, access) {
  const { task, direktorat, program } = await loadTask(id, access);
  if (!taskPermissions(task, access, direktorat).can_delete) throw fail('Anda tidak berwenang menghapus tugas ini.', 403);
  const now = new Date();
  await prisma.programTask.update({ where: { id: task.id }, data: { archivedAt: now, archivedById: access.userId } });
  await logActivity({
    actorId: access.userId, action: 'program_plan.task.archive', entityType: 'ProgramTask', entityId: task.id,
    direktorat, programId: program.id, summary: `mengarsipkan tugas "${task.title}"`,
  });
  return { id: task.id, archived_at: now.toISOString() };
}

// ---------------------------------------------------------------------------
// Dokumen pendukung tugas
// ---------------------------------------------------------------------------
/** Dipanggil SEBELUM multer agar pengguna tak berwenang tidak dapat menulis berkas ke disk. */
async function assertCanAddDocument(taskId, access) {
  const { task, direktorat } = await loadTask(taskId, access);
  if (!taskPermissions(task, access, direktorat).can_add_documents) {
    throw fail('Anda tidak berwenang menambah dokumen pada tugas ini.', 403);
  }
}

async function addDocument(taskId, access, file) {
  if (!file) throw fail('Berkas wajib diunggah.');
  const fileUrl = `/uploads/${file.filename}`;
  try {
    const { task, direktorat, program } = await loadTask(taskId, access);
    if (!taskPermissions(task, access, direktorat).can_add_documents) {
      throw fail('Anda tidak berwenang menambah dokumen pada tugas ini.', 403);
    }
    const fileName = String(file.originalname || file.filename).slice(0, 255);
    const doc = await prisma.programTaskDocument.create({
      data: { taskId: task.id, fileName, fileUrl, uploadedById: access.userId },
      include: { uploadedBy: { select: { id: true, name: true } } },
    });
    await logActivity({
      actorId: access.userId, action: 'program_plan.task.document.add', entityType: 'ProgramTaskDocument', entityId: doc.id,
      direktorat, programId: program.id, summary: `mengunggah dokumen "${fileName}" pada tugas "${task.title}"`,
    });
    return documentOut(doc, access, direktorat);
  } catch (error) {
    removeUploadedFile(fileUrl);
    throw error;
  }
}

async function archiveDocument(id, access) {
  const doc = await prisma.programTaskDocument.findFirst({ where: { id: String(id), archivedAt: null }, select: { id: true, taskId: true, fileName: true, uploadedById: true } });
  if (!doc) throw fail('Dokumen tidak ditemukan.', 404);
  let ctx;
  try {
    ctx = await loadTask(doc.taskId, access);
  } catch (error) {
    if (error.statusCode === 404) throw fail('Dokumen tidak ditemukan.', 404);
    throw error;
  }
  const allowed = canManage(access, ctx.direktorat) || doc.uploadedById === access.userId;
  if (!allowed) throw fail('Anda tidak berwenang menghapus dokumen ini.', 403);
  const now = new Date();
  // Berkas fisik dipertahankan (soft delete); akses /uploads ditutup karena dokumen terarsip.
  await prisma.programTaskDocument.update({ where: { id: doc.id }, data: { archivedAt: now, archivedById: access.userId } });
  await logActivity({
    actorId: access.userId, action: 'program_plan.task.document.archive', entityType: 'ProgramTaskDocument', entityId: doc.id,
    direktorat: ctx.direktorat, programId: ctx.program.id, summary: `menghapus dokumen "${doc.fileName}" dari tugas "${ctx.task.title}"`,
  });
  return { id: doc.id, archived_at: now.toISOString() };
}

/** Untuk proteksi /uploads di server.js: apakah pengguna boleh mengunduh dokumen tugas ini. */
async function canDownloadTaskDocument(fileUrl, access) {
  const doc = await prisma.programTaskDocument.findFirst({
    where: { fileUrl, archivedAt: null },
    select: { task: { select: { picUserId: true, subMilestone: { select: { milestone: { select: { program: { select: { direktorat: true } } } } } } } } },
  });
  if (!doc) return null;
  return canSeePlan(access, doc.task.subMilestone.milestone.program.direktorat) || doc.task.picUserId === access.userId;
}

module.exports = {
  getPlan,
  getAssignees,
  getMyTasks,
  getContributablePrograms,
  createMilestone,
  updateMilestone,
  archiveMilestone,
  createSubMilestone,
  updateSubMilestone,
  archiveSubMilestone,
  createTask,
  updateTask,
  archiveTask,
  assertCanAddDocument,
  addDocument,
  archiveDocument,
  canDownloadTaskDocument,
  // diekspor untuk unit test
  progressOf,
  assignableUnits,
};
