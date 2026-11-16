const prisma = require('../../config/prisma');
const workspace = require('../workspace/workspace.services');
const taskQueries = require('../workspace/workspace.queries');
const queue = require('../program-queue/program-queue.queries');
const programs = require('../program/program.services');
const { DIREKTORATS } = require('../access/access.services');
const { todayJakarta } = require('../../utils/period');

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const unitRef = ({ id, name, type }) => ({ id, name, type });
const levelOf = (unit) => unit.type === 'DITJEN' ? 'DITJEN' : ['DIREKTORAT', 'SEKRETARIAT'].includes(unit.type) ? 'DIREKTORAT' : 'TIM';
const isTeam = (unit) => levelOf(unit) === 'TIM' && unit.hasWorkspace;
const kinds = ['overdue_stages', 'late_tasks', 'late_milestones', 'returned_pencairan'];

function assertMonitoring(access) {
  if (!access?.monitoring?.level || !access.monitoring.rootUnitIds.length) throw fail('Anda tidak memiliki akses Monitoring.', 403);
}

function monthRange(value) {
  const month = value === undefined ? todayJakarta().slice(0, 7) : value;
  if (typeof month !== 'string' || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) throw fail('Bulan harus berformat YYYY-MM.');
  const [year, number] = month.split('-').map(Number);
  return { from: `${month}-01`, to: new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10) };
}

// Akses memakai akar Monitoring, bukan visibleUnitIds atau permission program
// tambahan yang mungkin lebih luas. Hanya pohon unit aktif yang dibaca.
async function scopeContext(access, requestedId) {
  assertMonitoring(access);
  if (requestedId !== undefined && (typeof requestedId !== 'string' || !requestedId.trim())) throw fail('Unit tidak valid.');
  const units = await prisma.orgUnit.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] });
  const byId = new Map(units.map((unit) => [unit.id, unit]));
  const children = new Map();
  for (const unit of units) {
    if (!children.has(unit.parentId)) children.set(unit.parentId, []);
    children.get(unit.parentId).push(unit);
  }
  const subtree = (id) => {
    const result = [], seen = new Set(), stack = [byId.get(id)].filter(Boolean);
    while (stack.length) {
      const unit = stack.shift();
      if (seen.has(unit.id)) continue;
      seen.add(unit.id); result.push(unit); stack.push(...(children.get(unit.id) || []));
    }
    return result;
  };
  const roots = access.monitoring.rootUnitIds.map((id) => byId.get(id)).filter(Boolean);
  const allowed = new Set(roots.flatMap((unit) => access.monitoring.level === 'TIM' ? [unit.id] : subtree(unit.id).map((child) => child.id)));
  const unit = byId.get(requestedId ?? roots[0]?.id);
  if (!unit || !allowed.has(unit.id)) throw fail('Unit tidak ditemukan.', 404);
  const scopedChildren = new Map([...children].map(([id, rows]) => [id, rows.filter((child) => allowed.has(child.id))]));
  return { units, byId, children: scopedChildren, subtree: (id) => subtree(id).filter((child) => allowed.has(child.id)), roots, allowed, unit };
}

function programScope(units) {
  // Program melekat pada direktorat, tidak diwariskan ke tim bawahnya.
  return [...new Set(units.filter((u) => ['DIREKTORAT', 'SEKRETARIAT'].includes(u.type))
    .map((u) => u.direktoratCode).filter((code) => DIREKTORATS.includes(code)))];
}

async function getScope(access) {
  const ctx = await scopeContext(access);
  return { level: access.monitoring.level, root_units: ctx.roots.map(unitRef), selectable: {
    DITJEN: ctx.units.some((u) => ctx.allowed.has(u.id) && u.type === 'DITJEN'),
    DIREKTORAT: ctx.units.filter((u) => ctx.allowed.has(u.id) && levelOf(u) === 'DIREKTORAT').map(unitRef),
    TIM: ctx.units.filter((u) => ctx.allowed.has(u.id) && isTeam(u)).map(unitRef),
  } };
}

async function milestonesFor(units, access, range) {
  const lists = await Promise.all(units.filter(isTeam).map((u) => workspace.listMilestones(u.id, access, false)));
  return lists.flat().filter((m) => m.target_date >= range.from && m.target_date <= range.to).map((m) => ({ ...m, can_delete: false }));
}

// Serialisasi dan aturan terlambat berasal dari A. Baca seluruh halaman agar
// detail/PIC tidak terpotong pada 100 tugas, lalu terapkan bulan terpilih.
async function tasksFor(units, access, range) {
  const lists = await Promise.all(units.filter(isTeam).map(async (unit) => {
    const tasks = [];
    for (let page = 1; ; page += 1) {
      const result = await workspace.listTasks(unit.id, access, { period: 'all', page, limit: 100, sort: 'due_date' });
      tasks.push(...result.data);
      if (page * 100 >= result.meta.total) break;
    }
    return tasks.filter((t) => t.due_date && t.due_date >= range.from && t.due_date <= range.to)
      .map((t) => ({ id: t.id, unit_id: t.unit_id, title: t.title, status: t.status, pic: t.pic, due_date: t.due_date, is_late: t.is_late }));
  }));
  return lists.flat();
}

async function programAttention(scope) {
  if (!scope.length) return { overdue_stages: [], returned_pencairan: [] };
  const [stages, groups] = await Promise.all([queue.overdueStages(scope), queue.pencairanNeedAction(scope)]);
  const returned = groups.filter((g) => ['DIKEMBALIKAN_PMO', 'DIKEMBALIKAN_LPDP'].includes(g.status))
    .flatMap((g) => g.proposals.map((proposal) => ({ ...proposal, program_id: g.program_id, program_name: g.program_name, tahap: g.tahap })));
  return { overdue_stages: stages, returned_pencairan: returned };
}

function taskProgress(counts, units) {
  const total = units.reduce((sum, u) => sum + (counts.get(u.id)?.total || 0), 0);
  const done = units.reduce((sum, u) => sum + (counts.get(u.id)?.done || 0), 0);
  const late = units.reduce((sum, u) => sum + (counts.get(u.id)?.late || 0), 0);
  return { progress: { total, done, percent: total ? Math.round(done * 100 / total) : 0 }, late };
}

async function getOverview(access, query = {}) {
  const ctx = await scopeContext(access, query.unit_id);
  const range = monthRange(query.month), units = ctx.subtree(ctx.unit.id);
  const [counts, milestones, attention] = await Promise.all([
    taskQueries.countTasksByUnit(units.map((u) => u.id), range),
    milestonesFor(units, access, range), programAttention(programScope(units)),
  ]);
  const rows = await Promise.all((ctx.children.get(ctx.unit.id) || []).map(async (unit) => {
    const scope = programScope([unit]);
    const stats = scope.length ? await programs.getSummary({ operatorDirektorat: scope }) : null;
    const stageCount = scope.length ? (await queue.overdueStages(scope)).length : null;
    const { progress, late } = taskProgress(counts, ctx.subtree(unit.id));
    const budget = stats?.direktorat_stats.reduce((sum, row) => sum + row.anggaran, 0) || 0;
    const actual = stats?.direktorat_stats.reduce((sum, row) => sum + row.realisasi, 0) || 0;
    return { unit_id: unit.id, name: unit.name, type: unit.type, task_progress: progress, late_tasks: late,
      holds_programs: !!scope.length, programs_active: stats ? stats.status_count.perumusan + stats.status_count.ongoing : null,
      overdue_stages: stageCount, serapan_percent: stats ? (budget > 0 ? Number((actual * 100 / budget).toFixed(1)) : 0) : null,
      can_drill: isTeam(unit) || !!ctx.children.get(unit.id)?.length };
  }));
  const breadcrumb = [], visited = new Set();
  let cursor = ctx.unit;
  while (cursor && ctx.allowed.has(cursor.id) && !visited.has(cursor.id)) {
    visited.add(cursor.id); breadcrumb.unshift(unitRef(cursor)); cursor = ctx.byId.get(cursor.parentId);
  }
  return { unit: unitRef(ctx.unit), breadcrumb, level: levelOf(ctx.unit), rows, attention: {
    overdue_stages: attention.overdue_stages.length, late_tasks: taskProgress(counts, units).late,
    late_milestones: milestones.filter((m) => m.is_late).length, returned_pencairan: attention.returned_pencairan.length,
  } };
}

async function getAttentionDetail(access, kind, query = {}) {
  const ctx = await scopeContext(access, query.unit_id);
  if (!kinds.includes(kind)) throw fail('Jenis perhatian tidak valid.');
  const range = monthRange(query.month), units = ctx.subtree(ctx.unit.id);
  if (kind === 'late_tasks') return (await tasksFor(units, access, range)).filter((t) => t.is_late);
  if (kind === 'late_milestones') return (await milestonesFor(units, access, range)).filter((m) => m.is_late);
  return (await programAttention(programScope(units)))[kind];
}

async function getTeam(access, unitId, query = {}) {
  const ctx = await scopeContext(access, unitId);
  if (!isTeam(ctx.unit)) throw fail('Tim tidak ditemukan.', 404);
  const range = monthRange(query.month);
  const [tasks, milestones] = await Promise.all([tasksFor([ctx.unit], access, range), milestonesFor([ctx.unit], access, range)]);
  const byPic = new Map();
  for (const task of tasks) {
    if (!byPic.has(task.pic.id)) byPic.set(task.pic.id, { user: task.pic, total: 0, done: 0, late: 0, state: 'ON_TRACK' });
    const item = byPic.get(task.pic.id);
    item.total++; if (task.status === 'SELESAI') item.done++;
    if (task.is_late) { item.late++; item.state = 'LATE'; }
  }
  return { by_pic: [...byPic.values()].sort((a, b) => b.late - a.late || a.user.name.localeCompare(b.user.name)), milestones };
}

async function getTrend(access, query = {}) {
  const ctx = await scopeContext(access, query.unit_id);
  const weeks = query.weeks === undefined ? 8 : Number(query.weeks);
  if ((query.weeks !== undefined && (typeof query.weeks !== 'string' || !/^\d+$/.test(query.weeks))) || !Number.isInteger(weeks) || weeks < 1 || weeks > 52) throw fail('Jumlah minggu harus antara 1 dan 52.');
  return taskQueries.trendByWeek(ctx.subtree(ctx.unit.id).map((u) => u.id), { weeks });
}

module.exports = { assertMonitoring, getScope, getOverview, getAttentionDetail, getTeam, getTrend };
