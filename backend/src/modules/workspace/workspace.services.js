const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');
const ms = require('../milestone/milestone.services');
const rules = require('../milestone/milestone.rules');

const userRef = (u) => u && ({ id: u.id, name: u.name });
const jakartaToday = () => new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()) + 'T00:00:00.000Z');
const dateOnly = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const value = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw fail('Format tanggal tidak valid.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw fail('Tanggal tidak valid.');
  return date;
};
const isoDate = (v) => v ? new Date(v).toISOString().slice(0, 10) : null;
const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const assertObject = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail('Data yang dikirim tidak valid.');
  return value;
};
const unitRoles = (a, id) => a.memberships.filter((m) => m.unitId === id).map((m) => m.role);
const visible = (a, id) => a.visibleUnitIds.has(id);
const coordinator = (a, id) => a.editableUnitIds.has(id);
const member = (a, id) => a.memberUnitIds.has(id);
async function getUnit(id, a, status = 404) {
  const unit = await prisma.orgUnit.findFirst({
    where: { id, isActive: true, hasWorkspace: true },
    include: { parent: { select: { name: true } } },
  });
  if (!unit || !visible(a, id)) throw fail('Unit tidak ditemukan.', status);
  return unit;
}
/** Deadline efektif: to-do otomatis tahap (followsStage) memakai plannedEnd tahap selama belum diisi manual. */
function effectiveDue(t) { return t.dueDate || (t.followsStage ? t.milestone?.stageSchedule?.plannedEnd : null) || null; }
function lateTask(t) { const d = effectiveDue(t); return t.status !== 'SELESAI' && d && new Date(d) < jakartaToday(); }
/** Filter Prisma tenggat (dueDate, atau plannedEnd tahap untuk to-do otomatis). */
const dueWhere = (range) => ({ OR: [{ dueDate: range }, { dueDate: null, followsStage: true, milestone: { stageSchedule: { plannedEnd: range } } }] });
const isSystemTask = (t) => t.followsStage && !t.createdById;
/** To-do terlihat bila timnya terlihat, atau milestone-nya terlihat (to-do program tanpa tim / tim lain). */
function taskVisible(t, a) {
  if (!t) return false;
  if (a.isSystemAdmin) return true;
  if (t.unitId && visible(a, t.unitId)) return true;
  return ms.canViewMilestone(a, t.milestone);
}
function taskPermissions(t, a) {
  const m = t.milestone;
  const programTask = m && m.kind !== 'CUSTOM';
  const canAssign = Boolean(programTask && (ms.isEligibleCoordinator(a, m) || (t.unitId && coordinator(a, t.unitId))));
  if (!t.unitId) return { can_edit_fields: [], can_delete: false, can_assign: canAssign, roles: [] };
  const roles = unitRoles(a, t.unitId);
  const own = t.createdById === a.userId;
  const assigned = t.picUserId === a.userId || t.supporters?.some((x) => x.userId === a.userId);
  const full = ['title', 'description', 'picUserId', 'supporterUserIds', 'dueDate', 'subdivisionId', 'status', ...(programTask ? [] : ['milestoneId'])];
  // Semua anggota tim (koordinator maupun anggota) boleh mengubah isi dan status to-do timnya (26 Nov 2026).
  // Menghapus to-do tetap koordinator atau pembuatnya.
  const fields = coordinator(a, t.unitId) || own || member(a, t.unitId) ? full : assigned ? ['description', 'status'] : [];
  return { can_edit_fields: fields, can_delete: (coordinator(a, t.unitId) || own) && !isSystemTask(t), can_assign: canAssign, roles };
}
function taskOut(t, a) {
  const p = taskPermissions(t, a);
  const m = t.milestone;
  return {
    id: t.id, unit_id: t.unitId, unit: t.unit ? { id: t.unit.id, name: t.unit.name } : null,
    title: t.title, description: t.description, status: t.status, pic: userRef(t.pic),
    supporters: (t.supporters || []).map((x) => userRef(x.user)),
    due_date: isoDate(effectiveDue(t)), follows_stage: Boolean(t.followsStage), is_late: Boolean(lateTask(t)),
    milestone: m ? {
      id: m.id, title: m.title, kind: m.kind, program_id: m.programId || null,
      program_name: m.program?.name || null, direktorat: m.program?.direktorat || null, is_archived: Boolean(m.archivedAt),
    } : null,
    subdivision: t.subdivision ? { id: t.subdivision.id, name: t.subdivision.name } : null,
    sort_order: t.sortOrder, completed_at: t.completedAt?.toISOString() || null, created_by: userRef(t.createdBy),
    created_at: t.createdAt.toISOString(), updated_at: t.updatedAt.toISOString(),
    permissions: { can_edit_fields: p.can_edit_fields, can_delete: p.can_delete, can_assign: p.can_assign },
  };
}
const taskInclude = {
  unit: { select: { id: true, name: true } },
  pic: { select: { id: true, name: true } },
  supporters: { include: { user: { select: { id: true, name: true } } } },
  milestone: {
    select: {
      id: true, title: true, kind: true, unitId: true, programId: true, archivedAt: true,
      program: { select: { id: true, name: true, direktorat: true, archivedAt: true } },
      stageSchedule: { select: { plannedEnd: true } },
    },
  },
  subdivision: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
};
async function unitProgress(unitIds) {
  const rows = await prisma.workTask.findMany({ where:{unitId:{in:unitIds},archivedAt:null}, select:{unitId:true,status:true,dueDate:true} });
  const map = new Map(unitIds.map(id=>[id,{total:0,done:0,percent:0,late:0}]));
  for (const t of rows) { const p=map.get(t.unitId); p.total++; if(t.status==='SELESAI')p.done++; if(lateTask(t))p.late++; }
  for(const p of map.values())p.percent=p.total?Math.round(p.done*100/p.total):0;
  return map;
}
function unitCard(u, a, progress) {
  const role=unitRoles(a,u.id)[0]||null;
  return {id:u.id,name:u.name,code:u.code,type:u.type,parent_name:u.parent?.name||null,my_role:role,access:member(a,u.id)?'EDIT':'READ',progress:progress.get(u.id)||{total:0,done:0,percent:0,late:0}};
}
// ---------------------------------------------------------------------------
// Milestone mendatang (daftar "Milestone mendatang" di halaman Ruang Kerja)
// ---------------------------------------------------------------------------
const DAY_MS = 86400000;
const UPCOMING_DAYS = [7, 14];

/** Milestone aktif dengan target >= hari ini (Jakarta), opsional sampai `until`, beserta progres tugasnya. */
async function upcomingMilestoneRows(unitIds, { until } = {}) {
  if (!unitIds.length) return [];
  const today = jakartaToday();
  return prisma.milestone.findMany({
    where: { unitId: { in: unitIds }, archivedAt: null, targetDate: { gte: today, ...(until ? { lte: until } : {}) } },
    select: { id: true, unitId: true, title: true, targetDate: true, tasks: { where: { archivedAt: null }, select: { status: true } } },
    orderBy: [{ targetDate: 'asc' }, { title: 'asc' }],
  });
}

function milestoneSummary(m) {
  const total = m.tasks.length;
  const done = m.tasks.filter((t) => t.status === 'SELESAI').length;
  return {
    id: m.id,
    title: m.title,
    target_date: isoDate(m.targetDate),
    days_left: Math.round((Date.parse(`${isoDate(m.targetDate)}T00:00:00.000Z`) - jakartaToday().getTime()) / DAY_MS),
    progress: { total, done, percent: total ? Math.round((done * 100) / total) : 0 },
    is_complete: total > 0 && done === total,
  };
}

/**
 * Milestone yang jatuh tempo dalam `days` hari ke depan (termasuk hari ini) di semua tim yang terlihat,
 * dikelompokkan per tim. Tim saya lebih dulu, lalu tim dengan milestone paling dekat.
 */
async function listUpcomingMilestones(a, days = 14) {
  const span = Number(days);
  if (!UPCOMING_DAYS.includes(span)) throw fail('Rentang hari harus 7 atau 14.');
  const today = jakartaToday();
  const until = new Date(today.getTime() + span * DAY_MS);
  const units = await prisma.orgUnit.findMany({
    where: { id: { in: [...a.visibleUnitIds] }, isActive: true, hasWorkspace: true },
    select: { id: true, name: true },
  });
  const rows = await upcomingMilestoneRows(units.map((u) => u.id), { until });
  const byUnit = new Map();
  for (const m of rows) {
    if (!byUnit.has(m.unitId)) byUnit.set(m.unitId, []);
    byUnit.get(m.unitId).push(milestoneSummary(m));
  }
  const teams = units
    .filter((u) => byUnit.has(u.id))
    .map((u) => ({ unit: { id: u.id, name: u.name }, mine: member(a, u.id), milestones: byUnit.get(u.id) }))
    .sort((x, y) => Number(y.mine) - Number(x.mine)
      || x.milestones[0].target_date.localeCompare(y.milestones[0].target_date)
      || x.unit.name.localeCompare(y.unit.name));
  return { days: span, start: isoDate(today), end: isoDate(until), total: rows.length, teams };
}

async function listUnits(a, search='') {
  const units=await prisma.orgUnit.findMany({where:{id:{in:[...a.visibleUnitIds]},isActive:true,hasWorkspace:true},include:{parent:{select:{id:true,name:true,type:true,parent:{select:{id:true,name:true,type:true,parent:{select:{id:true,name:true,type:true,parent:{select:{id:true,name:true,type:true}}}}}}}}},orderBy:[{sortOrder:'asc'},{name:'asc'}]});
  const q=String(search).trim().toLocaleLowerCase();
  const filtered=q?units.filter(u=>{
    const names=[u.name];
    let parent=u.parent;
    while(parent){names.push(parent.name);parent=parent.parent;}
    return names.join(' ').toLocaleLowerCase().includes(q);
  }):units;
  const ids=filtered.map(u=>u.id);
  const progress=await unitProgress(ids);
  // Grup organisasi (direktorat/sekretariat terdekat) tiap unit; ikut dikirim sebagai `group` (aditif).
  const groupOf=(u)=>{let group=u.parent;while(group && !['DIREKTORAT','SEKRETARIAT'].includes(group.type)) group=group.parent;return group;};
  // Aditif: `group` (grup organisasi terdekat) agar tim saya dan tim lain bisa disusun per grup.
  const card=(u)=>{const g=groupOf(u);return {...unitCard(u,a,progress),group:g?{id:g.id,name:g.name,type:g.type}:null};};
  const myTeams=filtered.filter(u=>member(a,u.id)).map(card);
  const groupsMap=new Map();
  for(const u of filtered.filter(u=>!member(a,u.id))){
    const group=groupOf(u);
    if(!group) continue;
    if(!groupsMap.has(group.id))groupsMap.set(group.id,{unit_id:group.id,name:group.name,type:group.type,teams:[]});
    groupsMap.get(group.id).teams.push(card(u));
  }
  return {my_teams:myTeams,groups:[...groupsMap.values()]};
}
async function getUnitHeader(id,a){
  const u=await getUnit(id,a);
  // Urutan hasil harus sama dengan urutan kueri: [progres, subdivisi (unit anak), keanggotaan].
  const [progress,subdivisions,members]=await Promise.all([
    unitProgress([id]),
    prisma.orgUnit.findMany({where:{parentId:id,isActive:true},select:{id:true,name:true},orderBy:[{sortOrder:'asc'},{name:'asc'}]}),
    prisma.unitMembership.findMany({where:{unitId:id,user:{isActive:true}},include:{user:{select:{id:true,name:true}}},orderBy:{user:{name:'asc'}}}),
  ]);
  const path=[];
  let parentId=u.parentId;
  while(parentId){
    const parent=await prisma.orgUnit.findUnique({where:{id:parentId},select:{id:true,name:true,parentId:true}});
    if(!parent) break;
    path.unshift({id:parent.id,name:parent.name});
    parentId=parent.parentId;
  }
  return {...unitCard(u,a,progress),path:[...path,{id:u.id,name:u.name}],coordinators:members.filter(m=>m.role==='KOORDINATOR').map(m=>userRef(m.user)),member_count:members.length,subdivisions:subdivisions.map(x=>({id:x.id,name:x.name})),capabilities:{can_create_task:coordinator(a,id)||(member(a,id)&&u.taskCreatePolicy==='SEMUA_ANGGOTA'),can_manage_milestones:coordinator(a,id),can_manage_links:coordinator(a,id),can_reorder:coordinator(a,id)||(member(a,id)&&u.taskCreatePolicy==='SEMUA_ANGGOTA')}};
}
/** Daftar anggota lengkap (khusus admin, dijaga route). */
async function listMembers(id, a) {
  await getUnit(id, a);
  const rows = await prisma.unitMembership.findMany({
    where: { unitId: id, role: { in: ['KOORDINATOR', 'ANGGOTA'] }, user: { isActive: true } },
    include: { user: { select: { id: true, name: true } } },
    orderBy: { user: { name: 'asc' } },
  });
  return rows.map((m) => ({ ...userRef(m.user), role: m.role }));
}
/** Picker PIC: hanya id dan nama anggota aktif tim itu (redesign-milestone.md 4.2). */
async function listPicOptions(id, a) {
  await getUnit(id, a);
  const rows = await prisma.unitMembership.findMany({
    where: { unitId: id, role: { in: ['KOORDINATOR', 'ANGGOTA'] }, user: { isActive: true } },
    select: { user: { select: { id: true, name: true } } },
    orderBy: { user: { name: 'asc' } },
  });
  return rows.map((m) => ({ id: m.user.id, name: m.user.name }));
}
function periodBounds(period='week'){
  if(period==='all')return {};
  const now=jakartaToday();
  const day=(now.getUTCDay()+6)%7;
  const start=new Date(now);
  start.setUTCDate(now.getUTCDate()-(period==='week'?day:now.getUTCDate()-1));
  const end=period==='week'?new Date(start):new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0));
  if(period==='week')end.setUTCDate(start.getUTCDate()+6);
  return {gte:start,lte:end};
}
async function listTasks(id, a, q = {}) {
  await getUnit(id, a);
  const period = q.period || 'week';
  if (!['week', 'month', 'all'].includes(period)) throw fail('Periode tugas tidak valid.');
  if (q.sort && !['sort_order', 'due_date', 'status'].includes(q.sort)) throw fail('Pengurutan tugas tidak valid.');
  if (q.status && !rules.TASK_STATUSES.includes(q.status)) throw fail('Status tugas tidak valid.');
  const and = [];
  if (period !== 'all') and.push(dueWhere(periodBounds(period)));
  if (q.pic_user_id) and.push({ OR: [{ picUserId: q.pic_user_id }, { supporters: { some: { userId: q.pic_user_id } } }] });
  if (q.search) {
    const search = String(q.search).trim();
    if (search) and.push({ OR: [{ title: { contains: search, mode: 'insensitive' } }, { description: { contains: search, mode: 'insensitive' } }] });
  }
  const where = {
    unitId: id,
    archivedAt: null,
    ...(q.milestone_id ? { milestoneId: q.milestone_id } : {}),
    ...(q.status ? { status: q.status } : {}),
    ...(and.length ? { AND: and } : {}),
  };
  const page = Math.max(1, Number.parseInt(q.page, 10) || 1);
  const limit = Math.min(Math.max(1, Number.parseInt(q.limit, 10) || 50), 100);
  const orderBy = q.sort === 'due_date' ? [{ dueDate: 'asc' }, { sortOrder: 'asc' }]
    : q.sort === 'status' ? [{ status: 'asc' }, { sortOrder: 'asc' }]
      : [{ sortOrder: 'asc' }, { createdAt: 'desc' }];
  const [rows, total, done, late] = await Promise.all([
    prisma.workTask.findMany({ where, include: taskInclude, orderBy, skip: (page - 1) * limit, take: limit }),
    prisma.workTask.count({ where }),
    prisma.workTask.count({ where: { ...where, status: 'SELESAI' } }),
    prisma.workTask.count({ where: { ...where, status: { not: 'SELESAI' }, AND: [...and, dueWhere({ lt: jakartaToday() })] } }),
  ]);
  return { data: rows.map((t) => taskOut(t, a)), meta: { page, limit, total }, counts: { total, done, late } };
}
async function assertMembers(unitId, ids) {
  if (!Array.isArray(ids)) throw fail('Daftar anggota tidak valid.');
  const unique = [...new Set(ids)];
  if (unique.length !== ids.length) throw fail('Anggota pendukung tidak boleh duplikat.');
  const rows = await prisma.unitMembership.findMany({
    where: { unitId, userId: { in: unique }, role: { in: ['KOORDINATOR', 'ANGGOTA'] }, user: { isActive: true } },
    select: { userId: true },
  });
  if (rows.length !== unique.length) throw fail('PIC dan anggota pendukung harus anggota aktif unit.');
}
// Subdivisi = unit anak langsung yang aktif dari unit pemilik tugas (Tahap 3).
async function assertSubdivision(unitId, subdivisionId) {
  if (subdivisionId === null || subdivisionId === undefined || subdivisionId === '') return null;
  if (typeof subdivisionId !== 'string') throw fail('Subdivisi tidak valid.');
  const sub = await prisma.orgUnit.findFirst({ where: { id: subdivisionId, parentId: unitId, isActive: true }, select: { id: true } });
  if (!sub) throw fail('Subdivisi tidak valid untuk unit ini.');
  return sub.id;
}
async function loadTask(id, a) {
  const t = await prisma.workTask.findFirst({ where: { id: String(id), archivedAt: null }, include: taskInclude });
  if (!taskVisible(t, a)) throw fail('Tugas tidak ditemukan.', 404);
  return t;
}
const activityScope = (m, unitId) => ({ unitId: unitId || null, direktorat: m?.program?.direktorat || null, programId: m?.programId || null });
async function milestoneDeadline(m, a) { return (await ms.describeMany([m], a))[0].deadline; }

/** POST /units/:unitId/tasks (kompatibilitas): milestone wajib. */
async function createTask(unitId, a, b) {
  b = assertObject(b);
  if (!b.milestoneId) throw fail('Milestone wajib dipilih. Setiap to-do harus melekat ke satu milestone.');
  return createTaskInMilestone(b.milestoneId, a, { ...b, unitId });
}

/**
 * POST /milestones/:id/tasks.
 * - Milestone CUSTOM: hanya tim pemilik milestone.
 * - Milestone program direktorat D: tim di bawah D atau tim Setditjen (lintas direktorat ditolak).
 *   Tanpa tim = "belum ada tim" (pemegang hak ubah program atau koordinator tim yang memenuhi syarat).
 */
async function createTaskInMilestone(milestoneId, a, b) {
  b = assertObject(b);
  const m = await ms.loadMilestone(milestoneId, a);
  const isCustom = m.kind === 'CUSTOM';
  if (isCustom && b.unitId && b.unitId !== m.unitId) throw fail('To-do milestone custom hanya untuk tim pemilik milestone.');
  const unitId = isCustom ? m.unitId : (b.unitId || null);
  if (!b.title?.trim()) throw fail('Judul to-do wajib diisi.');
  const dueDate = dateOnly(b.dueDate);
  if (!dueDate) throw fail('Deadline to-do wajib diisi.');
  if (b.status !== undefined && !rules.TASK_STATUSES.includes(b.status)) throw fail('Status tugas tidak valid.');
  const supporters = b.supporterUserIds ?? [];
  let subdivisionId = null;
  if (unitId) {
    const team = await ms.loadTeam(unitId);
    if (!team || !rules.teamEligible(ms.ruleMilestone(m), team)) throw fail('Tim ini tidak boleh memegang to-do milestone ini.');
    if (!coordinator(a, unitId) && !(member(a, unitId) && team.taskCreatePolicy === 'SEMUA_ANGGOTA')) {
      throw fail('Anda tidak berwenang membuat to-do di tim ini.', 403);
    }
    if (!b.picUserId) throw fail('PIC wajib dipilih dari anggota tim.');
    await assertMembers(unitId, [b.picUserId, ...supporters]);
    subdivisionId = await assertSubdivision(unitId, b.subdivisionId);
  } else {
    if (!rules.canWriteProgram(a, m.program?.direktorat) && !ms.isEligibleCoordinator(a, m)) {
      throw fail('Anda tidak berwenang membuat to-do di milestone ini.', 403);
    }
    if (b.picUserId || supporters.length) throw fail('Pilih tim terlebih dahulu sebelum memilih PIC.');
  }
  const sort = await prisma.workTask.aggregate({ where: { milestoneId: m.id, archivedAt: null }, _max: { sortOrder: true } });
  const t = await prisma.workTask.create({
    data: {
      unitId,
      milestoneId: m.id,
      title: b.title.trim(),
      description: b.description || null,
      picUserId: unitId ? b.picUserId : null,
      dueDate,
      subdivisionId,
      status: b.status || 'BELUM_MULAI',
      completedAt: b.status === 'SELESAI' ? new Date() : null,
      createdById: a.userId,
      sortOrder: (sort._max.sortOrder || 0) + 1,
      supporters: { create: unitId ? supporters.map((userId) => ({ userId })) : [] },
    },
    include: taskInclude,
  });
  await logActivity({
    actorId: a.userId, action: 'task.create', entityType: 'WorkTask', entityId: t.id, ...activityScope(m, unitId),
    summary: `membuat to-do "${t.title}" di milestone "${m.title}"`,
  });
  return { ...taskOut(t, a), warnings: rules.dueDateWarnings(isoDate(dueDate), await milestoneDeadline(m, a)) };
}

/** POST /tasks/:id/assign: ambil, assign, atau lepas to-do milestone program. */
async function assignTask(id, a, b) {
  b = assertObject(b);
  const t = await loadTask(id, a);
  const m = t.milestone;
  if (m.kind === 'CUSTOM') throw fail('To-do milestone custom tidak bisa dipindah ke tim lain.');
  if (!taskPermissions(t, a).can_assign) throw fail('Hanya koordinator yang dapat mengambil atau meng-assign to-do.', 403);
  const unitId = b.unitId || null;
  const supporters = b.supporterUserIds ?? [];
  if (unitId) {
    const team = await ms.loadTeam(unitId);
    if (!team || !rules.teamEligible(ms.ruleMilestone(m), team)) throw fail('Tim ini tidak boleh memegang to-do milestone ini.');
    if (b.picUserId) await assertMembers(unitId, [b.picUserId, ...supporters]);
    else if (supporters.length) throw fail('Pilih PIC sebelum anggota pendukung.');
  } else if (b.picUserId || supporters.length) {
    throw fail('Pilih tim terlebih dahulu sebelum memilih PIC.');
  }
  const updated = await prisma.$transaction(async (tx) => {
    await tx.workTaskSupporter.deleteMany({ where: { taskId: t.id } });
    return tx.workTask.update({
      where: { id: t.id },
      data: {
        unitId,
        picUserId: unitId ? (b.picUserId || null) : null,
        subdivisionId: null,
        updatedById: a.userId,
        supporters: { create: unitId && b.picUserId ? supporters.map((userId) => ({ userId })) : [] },
      },
      include: taskInclude,
    });
  });
  const team = unitId ? await prisma.orgUnit.findUnique({ where: { id: unitId }, select: { name: true } }) : null;
  await logActivity({
    actorId: a.userId, action: 'task.assign', entityType: 'WorkTask', entityId: t.id, ...activityScope(m, unitId || t.unitId),
    summary: team ? `meng-assign to-do "${t.title}" ke ${team.name}` : `melepas to-do "${t.title}" dari tim`,
  });
  return taskOut(updated, a);
}

async function getTask(id, a) {
  const t = await loadTask(id, a);
  const activity = await prisma.activityLog.findMany({
    where: { entityType: 'WorkTask', entityId: t.id },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  return { ...taskOut(t, a), activity: activity.map((x) => ({ id: x.id, actor: userRef(x.actor), summary: x.summary, created_at: x.createdAt.toISOString() })) };
}

async function updateTask(id, a, b) {
  b = assertObject(b);
  const t = await loadTask(id, a);
  const p = taskPermissions(t, a);
  const map = { title: 'title', description: 'description', picUserId: 'picUserId', supporterUserIds: 'supporterUserIds', dueDate: 'dueDate', milestoneId: 'milestoneId', subdivisionId: 'subdivisionId', status: 'status' };
  const submitted = Object.keys(map).filter((k) => Object.hasOwn(b, k));
  const denied = submitted.filter((k) => !p.can_edit_fields.includes(k));
  if (denied.length) throw fail(`Anda tidak berwenang mengubah field: ${denied.join(', ')}.`, 403);
  if (submitted.length === 0) throw fail('Tidak ada perubahan yang dikirim.');
  if (b.title !== undefined && !String(b.title).trim()) throw fail('Judul tugas wajib diisi.');
  if (b.status !== undefined && !rules.TASK_STATUSES.includes(b.status)) throw fail('Status tugas tidak valid.');
  if (b.dueDate !== undefined && !b.dueDate) throw fail('Deadline to-do wajib diisi.');
  if (b.picUserId !== undefined && !b.picUserId) throw fail('PIC wajib dipilih dari anggota tim.');
  if (b.picUserId !== undefined || b.supporterUserIds !== undefined) {
    const ids = [b.picUserId || t.picUserId, ...(b.supporterUserIds ?? t.supporters.map((x) => x.userId))].filter(Boolean);
    await assertMembers(t.unitId, ids);
  }
  if (b.milestoneId !== undefined) {
    const target = b.milestoneId
      ? await prisma.milestone.findFirst({ where: { id: b.milestoneId, kind: 'CUSTOM', unitId: t.unitId, archivedAt: null } })
      : null;
    if (!target) throw fail('To-do hanya bisa dipindah ke milestone custom lain di tim yang sama.');
  }
  if (Object.hasOwn(b, 'subdivisionId')) b.subdivisionId = await assertSubdivision(t.unitId, b.subdivisionId);
  const data = { updatedById: a.userId };
  for (const k of submitted) {
    if (k === 'supporterUserIds') continue;
    data[map[k]] = k === 'dueDate' ? dateOnly(b[k]) : k === 'subdivisionId' ? (b[k] || null) : k === 'title' ? String(b[k]).trim() : b[k];
  }
  // Deadline diisi manual: to-do otomatis tidak lagi mengikuti plannedEnd tahap.
  if (b.dueDate !== undefined && t.followsStage) data.followsStage = false;
  const statusChanged = b.status !== undefined && b.status !== t.status;
  if (b.status !== undefined) data.completedAt = b.status === 'SELESAI' ? (t.status === 'SELESAI' ? t.completedAt : new Date()) : null;
  const updated = await prisma.$transaction(async (tx) => {
    if (submitted.includes('supporterUserIds')) await tx.workTaskSupporter.deleteMany({ where: { taskId: t.id } });
    return tx.workTask.update({
      where: { id: t.id },
      data: { ...data, ...(submitted.includes('supporterUserIds') ? { supporters: { create: b.supporterUserIds.map((userId) => ({ userId })) } } : {}) },
      include: taskInclude,
    });
  });
  await logActivity({
    actorId: a.userId, action: b.status !== undefined ? 'task.status' : 'task.update', entityType: 'WorkTask', entityId: t.id,
    ...activityScope(t.milestone, t.unitId),
    summary: b.status !== undefined ? `mengubah status to-do "${t.title}" menjadi ${b.status}` : `memperbarui to-do "${t.title}"`,
    metadata: { fields: submitted },
  });
  // Sinkron tahap program (to-do mulai -> actualStart; progres 100 -> tawaran konfirmasi tahap selesai).
  const sync = statusChanged
    ? await ms.afterTaskStatusChange(t.milestoneId, b.status, a)
    : { stage_started: false, stage_completion_offer: null };
  const warnings = b.dueDate
    ? rules.dueDateWarnings(isoDate(data.dueDate), await milestoneDeadline(await ms.loadMilestone(t.milestoneId, a), a))
    : [];
  return { ...taskOut(updated, a), warnings, ...sync };
}

async function archiveTask(id, a) {
  const t = await loadTask(id, a);
  if (!taskPermissions(t, a).can_delete) {
    throw fail(isSystemTask(t) ? 'To-do otomatis tahap program tidak bisa dihapus.' : 'Anda tidak berwenang menghapus tugas.', 403);
  }
  const now = new Date();
  await prisma.workTask.update({ where: { id: t.id }, data: { archivedAt: now, archivedById: a.userId } });
  await logActivity({
    actorId: a.userId, action: 'task.archive', entityType: 'WorkTask', entityId: t.id, ...activityScope(t.milestone, t.unitId),
    summary: `mengarsipkan to-do "${t.title}"`,
  });
  return { id: t.id, archived_at: now.toISOString() };
}

// ---------------------------------------------------------------------------
// Milestone CUSTOM milik tim (milestone program dikelola engine di modules/milestone)
// ---------------------------------------------------------------------------
async function listMilestones(id, a, includeArchived) {
  await getUnit(id, a);
  const rows = await prisma.milestone.findMany({
    where: { unitId: id, kind: 'CUSTOM', ...(includeArchived ? {} : { archivedAt: null }) },
    include: ms.milestoneInclude,
    orderBy: [{ sortOrder: 'asc' }, { targetDate: 'asc' }],
  });
  return ms.describeMany(rows, a);
}
async function createMilestone(id, a, b) {
  b = assertObject(b);
  await getUnit(id, a);
  if (!coordinator(a, id)) throw fail('Hanya koordinator yang dapat mengelola milestone.', 403);
  if (!b.title?.trim()) throw fail('Judul milestone wajib diisi.');
  const targetDate = dateOnly(b.targetDate);
  if (!targetDate) throw fail('Deadline milestone wajib diisi.');
  const max = await prisma.milestone.aggregate({ where: { unitId: id, archivedAt: null }, _max: { sortOrder: true } });
  const m = await prisma.milestone.create({
    data: { kind: 'CUSTOM', unitId: id, title: b.title.trim(), description: b.description || null, targetDate, sortOrder: b.sortOrder ?? ((max._max.sortOrder || 0) + 1), createdById: a.userId },
    include: ms.milestoneInclude,
  });
  await logActivity({ actorId: a.userId, action: 'milestone.create', entityType: 'Milestone', entityId: m.id, unitId: id, summary: `membuat milestone "${m.title}"` });
  return (await ms.describeMany([m], a))[0];
}
/** CUSTOM: semua anggota tim boleh mengubah (membuat/mengarsipkan tetap koordinator). TAHAP_PROGRAM: hanya deadline, lewat revisi plannedEnd (alasan NCE wajib). */
async function updateMilestone(id, a, b) {
  b = assertObject(b);
  const m = await ms.loadMilestone(id, a);
  if (m.kind === 'TAHAP_PROGRAM') {
    const other = Object.keys(b).filter((k) => !['targetDate', 'reason'].includes(k));
    if (other.length) throw fail('Milestone tahap program dibuat otomatis. Hanya deadline yang bisa direvisi.');
    return ms.reviseStageDeadline(id, a, { targetDate: b.targetDate, reason: b.reason });
  }
  if (m.kind !== 'CUSTOM') throw fail('Milestone tahap proposal dibuat otomatis dan tidak bisa diubah.');
  if (!coordinator(a, m.unitId) && !member(a, m.unitId)) throw fail('Hanya anggota tim yang dapat mengubah milestone.', 403);
  const data = {};
  if (b.title !== undefined) { data.title = String(b.title).trim(); if (!data.title) throw fail('Judul milestone wajib diisi.'); }
  if (b.description !== undefined) data.description = b.description || null;
  if (b.targetDate !== undefined) { data.targetDate = dateOnly(b.targetDate); if (!data.targetDate) throw fail('Deadline milestone wajib diisi.'); }
  if (b.sortOrder !== undefined) {
    data.sortOrder = Number(b.sortOrder);
    if (!Number.isInteger(data.sortOrder) || data.sortOrder < 0) throw fail('Urutan milestone tidak valid.');
  }
  if (!Object.keys(data).length) throw fail('Tidak ada perubahan yang dikirim.');
  const u = await prisma.milestone.update({ where: { id: m.id }, data, include: ms.milestoneInclude });
  await logActivity({ actorId: a.userId, action: 'milestone.update', entityType: 'Milestone', entityId: m.id, unitId: m.unitId, summary: `memperbarui milestone "${m.title}"` });
  return (await ms.describeMany([u], a))[0];
}
async function archiveMilestone(id, a) {
  const m = await ms.loadMilestone(id, a);
  if (m.kind !== 'CUSTOM') throw fail('Milestone program diarsipkan otomatis bersama programnya.');
  if (!coordinator(a, m.unitId)) throw fail('Hanya koordinator yang dapat mengelola milestone.', 403);
  if (m.tasks.some((t) => t.status !== 'SELESAI')) throw fail('Milestone masih memiliki tugas aktif.', 409);
  const now = new Date();
  await prisma.milestone.update({ where: { id: m.id }, data: { archivedAt: now, archivedById: a.userId } });
  await logActivity({ actorId: a.userId, action: 'milestone.archive', entityType: 'Milestone', entityId: m.id, unitId: m.unitId, summary: `mengarsipkan milestone "${m.title}"` });
  return { id: m.id, archived_at: now.toISOString() };
}
/** GET /milestones/:id: deskripsi milestone + to-do yang terlihat. */
async function getMilestoneDetail(id, a) {
  const described = await ms.getMilestone(id, a);
  const tasks = await prisma.workTask.findMany({
    where: { milestoneId: described.id, archivedAt: null },
    include: taskInclude,
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  return { ...described, tasks: tasks.filter((t) => taskVisible(t, a)).map((t) => taskOut(t, a)) };
}
async function getCalendar(id, a, q) {
  await getUnit(id, a);
  const from = dateOnly(q.from);
  const to = dateOnly(q.to);
  if (!from || !to || to < from || ((to - from) / 86400000) > 61) throw fail('Rentang kalender wajib valid dan maksimal 62 hari.');
  const picFilter = q.pic_user_id ? [{ OR: [{ picUserId: q.pic_user_id }, { supporters: { some: { userId: q.pic_user_id } } }] }] : [];
  const [tasks, miles] = await Promise.all([
    prisma.workTask.findMany({ where: { unitId: id, archivedAt: null, AND: [dueWhere({ gte: from, lte: to }), ...picFilter] }, include: taskInclude }),
    prisma.milestone.findMany({ where: { unitId: id, kind: 'CUSTOM', archivedAt: null, targetDate: { gte: from, lte: to } }, include: ms.milestoneInclude }),
  ]);
  const described = await ms.describeMany(miles, a);
  return [
    ...tasks.map((t) => ({ type: 'TASK', id: t.id, title: t.title, date: isoDate(effectiveDue(t)), status: t.status, is_late: Boolean(lateTask(t)), pic: userRef(t.pic) })),
    ...described.map((m) => ({ type: 'MILESTONE', id: m.id, title: m.title, date: m.deadline, status: null, is_late: m.is_late })),
  ].sort((x, y) => x.date.localeCompare(y.date));
}
function effectivePolicy(l,g){return l.editPolicy||g?.editPolicy||'KOORDINATOR';}
function linkOut(l,a,g){return{id:l.id,title:l.title,url:l.url,description:l.description,platform:l.platform,is_pinned:l.isPinned,group_id:l.groupId,sort_order:l.sortOrder,edit_policy_effective:effectivePolicy(l,g),can_edit:coordinator(a,l.unitId)||member(a,l.unitId)&&effectivePolicy(l,g)==='SEMUA_ANGGOTA',created_by:userRef(l.createdBy)};}
async function listLinks(id,a){await getUnit(id,a);const [groups,links]=await Promise.all([prisma.workLinkGroup.findMany({where:{unitId:id,archivedAt:null},orderBy:{sortOrder:'asc'}}),prisma.workLink.findMany({where:{unitId:id,archivedAt:null},include:{createdBy:{select:{id:true,name:true}}},orderBy:[{isPinned:'desc'},{sortOrder:'asc'}]})]);const gm=new Map(groups.map(g=>[g.id,g]));const out=links.map(l=>linkOut(l,a,gm.get(l.groupId)));return{pinned:out.filter(l=>l.is_pinned),groups:groups.map(g=>({id:g.id,name:g.name,edit_policy:g.editPolicy,can_edit:coordinator(a,id),links:out.filter(l=>l.group_id===g.id)})),ungrouped:out.filter(l=>!l.group_id)};}
async function createLinkGroup(id,a,b){b=assertObject(b);await getUnit(id,a);if(!coordinator(a,id))throw fail('Hanya koordinator yang dapat mengelola grup tautan.',403);if(!b.name?.trim())throw fail('Nama grup wajib diisi.');if(b.editPolicy&&!['KOORDINATOR','SEMUA_ANGGOTA'].includes(b.editPolicy))throw fail('Kebijakan edit grup tidak valid.');const max=await prisma.workLinkGroup.aggregate({where:{unitId:id,archivedAt:null},_max:{sortOrder:true}});const g=await prisma.workLinkGroup.create({data:{unitId:id,name:b.name.trim(),editPolicy:b.editPolicy||'KOORDINATOR',sortOrder:(max._max.sortOrder||0)+1}});await logActivity({actorId:a.userId,action:'link_group.create',entityType:'WorkLinkGroup',entityId:g.id,unitId:id,summary:`membuat grup tautan "${g.name}"`});return{id:g.id,name:g.name,edit_policy:g.editPolicy,can_edit:true,links:[]};}
async function loadGroup(id,a){const g=await prisma.workLinkGroup.findFirst({where:{id,archivedAt:null}});if(!g||!visible(a,g.unitId))throw fail('Grup tautan tidak ditemukan.',404);return g;}
async function updateLinkGroup(id,a,b){b=assertObject(b);const g=await loadGroup(id,a);if(!coordinator(a,g.unitId))throw fail('Hanya koordinator yang dapat mengelola grup tautan.',403);const data={};if(b.name!==undefined){data.name=String(b.name).trim();if(!data.name)throw fail('Nama grup wajib diisi.');}if(b.editPolicy!==undefined){if(!['KOORDINATOR','SEMUA_ANGGOTA'].includes(b.editPolicy))throw fail('Kebijakan edit grup tidak valid.');data.editPolicy=b.editPolicy;}if(!Object.keys(data).length)throw fail('Tidak ada perubahan yang dikirim.');const u=await prisma.workLinkGroup.update({where:{id},data});await logActivity({actorId:a.userId,action:'link_group.update',entityType:'WorkLinkGroup',entityId:id,unitId:g.unitId,summary:`memperbarui grup tautan "${g.name}"`});return{id:u.id,name:u.name,edit_policy:u.editPolicy,can_edit:true,links:[]};}
async function archiveLinkGroup(id,a){const g=await loadGroup(id,a);if(!coordinator(a,g.unitId))throw fail('Hanya koordinator yang dapat mengelola grup tautan.',403);await prisma.$transaction([prisma.workLinkGroup.update({where:{id},data:{archivedAt:new Date(),archivedById:a.userId}}),prisma.workLink.updateMany({where:{groupId:id,archivedAt:null},data:{groupId:null}})]);await logActivity({actorId:a.userId,action:'link_group.archive',entityType:'WorkLinkGroup',entityId:id,unitId:g.unitId,summary:`mengarsipkan grup tautan "${g.name}"`});return{id};}
async function loadLink(id,a){const l=await prisma.workLink.findFirst({where:{id,archivedAt:null},include:{createdBy:{select:{id:true,name:true}},group:true}});if(!l||!visible(a,l.unitId))throw fail('Tautan tidak ditemukan.',404);return l;}
function linkCanEdit(l,a){return coordinator(a,l.unitId)||member(a,l.unitId)&&effectivePolicy(l,l.group)==='SEMUA_ANGGOTA';}
function parseHttpUrl(value){
  let url;
  try { url=new URL(value); } catch { throw fail('URL tautan tidak valid.'); }
  if(!['http:','https:'].includes(url.protocol))throw fail('URL harus menggunakan http:// atau https://.');
  return url;
}
function platformFor(url){
  const parsed=parseHttpUrl(url);
  const host=parsed.hostname.toLowerCase();
  if(host==='docs.google.com'&&parsed.pathname.startsWith('/spreadsheets'))return'GOOGLE_SHEETS';
  if(host==='docs.google.com'&&parsed.pathname.startsWith('/presentation'))return'GOOGLE_SLIDES';
  if(host==='docs.google.com'&&parsed.pathname.startsWith('/forms'))return'GOOGLE_FORMS';
  if(host==='docs.google.com')return'GOOGLE_DOCS';
  if(host==='drive.google.com')return'GOOGLE_DRIVE';
  if(host==='canva.com'||host.endsWith('.canva.com'))return'CANVA';
  return'LAINNYA';
}
async function createLink(id,a,b){
  b=assertObject(b);
  const unit=await getUnit(id,a);
  if(!b.title?.trim())throw fail('Judul tautan wajib diisi.');
  let g=null;
  if(b.groupId){
    g=await prisma.workLinkGroup.findFirst({where:{id:b.groupId,unitId:id,archivedAt:null}});
    if(!g)throw fail('Grup tautan tidak ditemukan.');
  }
  if(!coordinator(a,id)&&!(member(a,id)&&g?.editPolicy==='SEMUA_ANGGOTA'))throw fail('Anda tidak berwenang menambahkan tautan.',403);
  if((b.isPinned!==undefined||b.editPolicy!==undefined)&&!coordinator(a,id))throw fail('Hanya koordinator yang dapat mengatur pin dan kebijakan edit.',403);
  if(b.editPolicy!==undefined&&b.editPolicy!==null&&!['KOORDINATOR','SEMUA_ANGGOTA'].includes(b.editPolicy))throw fail('Kebijakan edit tautan tidak valid.');
  const url=parseHttpUrl(b.url);
  const l=await prisma.workLink.create({data:{unitId:id,groupId:b.groupId||null,title:b.title.trim(),url:url.toString(),description:b.description||null,platform:platformFor(url.toString()),isPinned:Boolean(b.isPinned),editPolicy:b.editPolicy||null,createdById:a.userId},include:{createdBy:{select:{id:true,name:true}},group:true}});
  await logActivity({actorId:a.userId,action:'link.create',entityType:'WorkLink',entityId:l.id,unitId:id,summary:`menambahkan tautan "${l.title}"`});
  return linkOut(l,a,g);
}
async function updateLink(id,a,b){
  b=assertObject(b);
  const l=await loadLink(id,a);
  if(!linkCanEdit(l,a))throw fail('Anda tidak berwenang mengubah tautan ini.',403);
  if((b.isPinned!==undefined||b.editPolicy!==undefined)&&!coordinator(a,l.unitId))throw fail('Hanya koordinator yang dapat mengatur pin dan kebijakan edit.',403);
  if(!coordinator(a,l.unitId)&&b.groupId!==undefined&&b.groupId!==l.groupId)throw fail('Anggota tidak dapat memindahkan tautan ke grup lain.',403);
  const data={};
  for(const k of ['title','url','description','groupId','isPinned','editPolicy'])if(b[k]!==undefined)data[k]=b[k];
  if(data.title!==undefined){data.title=String(data.title).trim();if(!data.title)throw fail('Judul tautan wajib diisi.');}
  if(data.url!==undefined){const url=parseHttpUrl(data.url);data.url=url.toString();data.platform=platformFor(data.url);}
  if(data.editPolicy!==undefined&&data.editPolicy!==null&&!['KOORDINATOR','SEMUA_ANGGOTA'].includes(data.editPolicy))throw fail('Kebijakan edit tautan tidak valid.');
  if(data.groupId){
    const g=await prisma.workLinkGroup.findFirst({where:{id:data.groupId,unitId:l.unitId,archivedAt:null}});
    if(!g)throw fail('Grup tautan tidak ditemukan.');
  }
  if(!Object.keys(data).length)throw fail('Tidak ada perubahan yang dikirim.');
  const u=await prisma.workLink.update({where:{id},data,include:{createdBy:{select:{id:true,name:true}},group:true}});
  await logActivity({actorId:a.userId,action:'link.update',entityType:'WorkLink',entityId:id,unitId:l.unitId,summary:`memperbarui tautan "${l.title}"`});
  return linkOut(u,a,u.group);
}
async function archiveLink(id,a){const l=await loadLink(id,a);if(!linkCanEdit(l,a))throw fail('Anda tidak berwenang menghapus tautan ini.',403);await prisma.workLink.update({where:{id},data:{archivedAt:new Date(),archivedById:a.userId}});await logActivity({actorId:a.userId,action:'link.archive',entityType:'WorkLink',entityId:id,unitId:l.unitId,summary:`mengarsipkan tautan "${l.title}"`});return{id};}
async function reorderTasks(id,a,ids){
  const u=await getUnit(id,a);
  if(!coordinator(a,id)&&!(member(a,id)&&u.taskCreatePolicy==='SEMUA_ANGGOTA'))throw fail('Anda tidak berwenang mengurutkan tugas.',403);
  if(!Array.isArray(ids)||ids.length!==new Set(ids).size)throw fail('Daftar tugas tidak valid.');
  const all=await prisma.workTask.findMany({where:{unitId:id,archivedAt:null},orderBy:[{sortOrder:'asc'},{createdAt:'asc'}],select:{id:true}});
  const allIds=all.map(task=>task.id);
  if(ids.some(taskId=>!allIds.includes(taskId)))throw fail('Urutan berisi tugas yang tidak valid.');
  const positions=ids.map(taskId=>allIds.indexOf(taskId)).sort((left,right)=>left-right);
  positions.forEach((position,index)=>{allIds[position]=ids[index];});
  await prisma.$transaction(allIds.map((taskId,index)=>prisma.workTask.update({where:{id:taskId},data:{sortOrder:index+1,updatedById:a.userId}})));
  await logActivity({actorId:a.userId,action:'task.reorder',entityType:'OrgUnit',entityId:id,unitId:id,summary:'mengubah urutan tugas'});
  return{updated:ids.length};
}
async function reorderLinks(id,a,ids,groupId){
  await getUnit(id,a);
  if(!coordinator(a,id))throw fail('Hanya koordinator yang dapat mengurutkan tautan.',403);
  if(!Array.isArray(ids))throw fail('Daftar tautan tidak valid.');
  const rows=await prisma.workLink.findMany({where:{id:{in:ids},unitId:id,archivedAt:null,groupId:groupId??null},select:{id:true}});
  if(rows.length!==ids.length||rows.length!==new Set(ids).size)throw fail('Urutan berisi tautan yang tidak valid.');
  await prisma.$transaction(ids.map((linkId,i)=>prisma.workLink.update({where:{id:linkId},data:{sortOrder:i+1}})));
  await logActivity({actorId:a.userId,action:'link.reorder',entityType:'OrgUnit',entityId:id,unitId:id,summary:'mengubah urutan tautan'});
  return{updated:ids.length};
}

module.exports = {
  listUnits, listUpcomingMilestones, getUnitHeader, listMembers, listPicOptions,
  listTasks, createTask, createTaskInMilestone, assignTask, reorderTasks, getTask, updateTask, archiveTask,
  listMilestones, createMilestone, updateMilestone, archiveMilestone, getMilestoneDetail, getCalendar,
  listLinks, createLinkGroup, updateLinkGroup, archiveLinkGroup, createLink, updateLink, archiveLink, reorderLinks,
  // Dipakai modul lain (board, Beranda, Monitoring)
  taskOut, taskInclude, taskVisible, effectiveDue, lateTask, dueWhere, periodBounds, getUnit,
};
