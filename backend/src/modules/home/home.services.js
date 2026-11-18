// File: home.services.js
// Milik Jalur E (Beranda). Kontrak: ARSITEKTUR.md bagian 5.6.
// Semua fungsi menerima `access` (req.access dari loadAccess) dan hanya mengembalikan data dalam cakupan pengguna:
//  - tugas tim: PIC atau pendukung, di unit yang terlihat (access.visibleUnitIds);
//  - tugas program: saya PIC (definisi bersama program-plan.queries.js), dihitung bersama tugas tim di "Tugas saya";
//  - antrean program: direktorat yang punya PROGRAM_STAGE_UPDATE (sama dengan grup "tahapan" Jalur B);
//  - perhatian & aktivitas program: access.programViewScope.
// Definisi overdue / proposal / pencairan TIDAK ditulis ulang: dipakai dari program-queue.queries.js (Jalur B).
const prisma = require('../../config/prisma');
const { DIREKTORATS, ALL, scopeIncludes, scopeIsEmpty } = require('../access/access.services');
const queueQueries = require('../program-queue/program-queue.queries');
const planQueries = require('../program-plan/program-plan.queries');
const { todayJakarta, periodRange, addDaysISO, diffDaysISO, isoToDbDate } = require('../../utils/period');

const MAX_PER_GROUP = 10;
/** Milestone dianggap "mendekati target" bila target <= hari ini + 7 hari (termasuk yang terlambat). */
const MILESTONE_SOON_DAYS = 7;
const ATTENTION_LIMIT = 5;
const ROLE_LABEL = { PIMPINAN: 'Pimpinan', KOORDINATOR: 'Koordinator', ANGGOTA: 'Anggota' };

const WORKSPACE_ENTITY_TYPES = ['WorkTask', 'Milestone', 'WorkLink', 'WorkLinkGroup'];
const PROGRAM_ENTITY_TYPES = ['Program', 'ProgramStageSchedule', 'Proposal', 'Pencairan'];

const isoDate = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);
const userRef = (user) => (user ? { id: user.id, name: user.name } : null);

/** Daftar kode direktorat dari sebuah cakupan ('ALL' | string[]). */
function scopeList(scope) {
  if (scope === ALL) return [...DIREKTORATS];
  return Array.isArray(scope) ? scope.filter((d) => DIREKTORATS.includes(d)) : [];
}

/** Rentang periode Beranda. Nilai selain week/month/all ditolak di controller. */
function rangeFor(period, now) {
  return periodRange(period, now);
}

// ---------------------------------------------------------------------------
// Tugas milik pengguna (PIC atau pendukung)
// ---------------------------------------------------------------------------
function myTaskWhere(access) {
  return {
    archivedAt: null,
    unitId: { in: [...(access.visibleUnitIds || [])] },
    unit: { isActive: true, hasWorkspace: true },
    OR: [{ picUserId: access.userId }, { supporters: { some: { userId: access.userId } } }],
  };
}

async function loadMyTasks(access, select) {
  if (!access.visibleUnitIds || access.visibleUnitIds.size === 0) return [];
  return prisma.workTask.findMany({ where: myTaskWhere(access), select });
}

/**
 * Hitung kotak angka Beranda (fungsi murni agar mudah diuji).
 * active   = belum selesai, tenggat dalam periode atau sudah lewat (periode 'all': semua yang belum selesai)
 * done     = completedAt dalam periode (Jakarta)
 * late     = belum selesai dan tenggat < hari ini
 * due_3_days = belum selesai, hari ini <= tenggat <= hari ini + 3
 */
function computeTaskStats(tasks, { today, range }) {
  const in3 = addDaysISO(today, 3);
  const inRange = (d) => d && (!range.start || d >= range.start) && (!range.end || d <= range.end);
  const stats = { active: 0, done: 0, late: 0, due_3_days: 0 };
  for (const task of tasks) {
    const due = isoDate(task.dueDate);
    if (task.status === 'SELESAI') {
      const completed = task.completedAt ? toJakarta(task.completedAt) : null;
      if (range.key === 'all' ? true : inRange(completed)) stats.done += 1;
      continue;
    }
    const late = Boolean(due && due < today);
    if (late) stats.late += 1;
    if (due && due >= today && due <= in3) stats.due_3_days += 1;
    if (range.key === 'all' || late || inRange(due)) stats.active += 1;
  }
  return stats;
}

function toJakarta(date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(date));
}

async function membershipsLabel(access) {
  const memberships = access.memberships || [];
  const parts = memberships.map((m) => `${m.unitName} (${ROLE_LABEL[m.role] || m.role})`);

  // Direktorat dari unit keanggotaan (unit itu sendiri atau leluhurnya yang memiliki direktoratCode).
  const codes = new Set(memberships.map((m) => m.direktoratCode).filter(Boolean));
  const ancestorIds = [...new Set(memberships.flatMap((m) => (m.path || []).map((p) => p.id)))];
  if (ancestorIds.length) {
    const owners = await prisma.orgUnit.findMany({
      where: { id: { in: ancestorIds }, direktoratCode: { not: null } },
      select: { direktoratCode: true },
    });
    owners.forEach((u) => codes.add(u.direktoratCode));
  }
  DIREKTORATS.filter((d) => codes.has(d)).forEach((d) => parts.push(d));
  return parts.join(' · ');
}

async function getSummary(access, { period = 'week', now = new Date() } = {}) {
  const today = todayJakarta(now);
  const range = rangeFor(period, now);
  const statSelect = { status: true, dueDate: true, completedAt: true };
  const [teamTasks, programTasks, label] = await Promise.all([
    loadMyTasks(access, statSelect),
    planQueries.listPicTasks(access.userId, { select: statSelect }),
    membershipsLabel(access),
  ]);
  return {
    greeting: { name: access.user?.name || '', date: today, memberships_label: label },
    period: { key: range.key, start: range.start, end: range.end },
    // Tugas tim + tugas program (PIC): satu hitungan "Tugas saya".
    task_stats: computeTaskStats([...teamTasks, ...programTasks], { today, range }),
  };
}

// ---------------------------------------------------------------------------
// Pekerjaan saya
// ---------------------------------------------------------------------------
/** Urutan: terlambat dulu (paling lama terlambat di atas), lalu tenggat terdekat, tanpa tenggat paling akhir. */
function compareByDue(a, b) {
  const da = a.due_date || '9999-12-31';
  const db = b.due_date || '9999-12-31';
  return da.localeCompare(db) || a.title.localeCompare(b.title);
}

function taskSummary(task, today) {
  const due = isoDate(task.dueDate);
  return {
    id: task.id,
    unit_id: task.unitId,
    unit_name: task.unit?.name || '',
    title: task.title,
    status: task.status,
    pic: userRef(task.pic),
    due_date: due,
    is_late: Boolean(task.status !== 'SELESAI' && due && due < today),
    milestone: task.milestone ? { id: task.milestone.id, title: task.milestone.title } : null,
  };
}

/** Filter tenggat "Pekerjaan saya": tenggat sampai akhir periode, termasuk yang sudah lewat (terlambat). */
function dueFilterFor(range) {
  return range.key === 'all' ? {} : { dueDate: { not: null, lte: isoToDbDate(range.end) } };
}

async function myTeamTasks(access, { today, range }) {
  if (!access.visibleUnitIds || access.visibleUnitIds.size === 0) return { items: [], total: 0 };
  const dueFilter = dueFilterFor(range);
  const rows = await prisma.workTask.findMany({
    where: { ...myTaskWhere(access), status: { not: 'SELESAI' }, ...dueFilter },
    select: {
      id: true, unitId: true, title: true, status: true, dueDate: true,
      unit: { select: { name: true } },
      pic: { select: { id: true, name: true } },
      milestone: { select: { id: true, title: true } },
    },
  });
  const items = rows.map((t) => taskSummary(t, today)).sort(compareByDue);
  return { items: items.slice(0, MAX_PER_GROUP), total: items.length };
}

/** Tugas program yang saya pegang sebagai PIC, belum selesai, dengan filter tenggat yang sama dengan tugas tim. */
async function myProgramTasks(access, { today, range }) {
  const rows = await planQueries.listPicTasks(access.userId, {
    where: { status: { not: 'SELESAI' }, ...dueFilterFor(range) },
    select: {
      id: true, title: true, status: true, dueDate: true,
      subMilestone: { select: { title: true, milestone: { select: { title: true, program: { select: { id: true, name: true, direktorat: true } } } } } },
    },
  });
  const items = rows.map((t) => {
    const due = isoDate(t.dueDate);
    const program = t.subMilestone.milestone.program;
    return {
      id: t.id,
      program_id: program.id,
      program_name: program.name,
      direktorat: program.direktorat,
      title: t.title,
      status: t.status,
      due_date: due,
      is_late: Boolean(due && due < today),
      milestone_title: t.subMilestone.milestone.title,
      sub_milestone_title: t.subMilestone.title,
    };
  }).sort(compareByDue);
  return { items: items.slice(0, MAX_PER_GROUP), total: items.length };
}

async function myProgramUpdates(access, { today, range }) {
  const direktorats = (access.programQueueDirektorats || [])
    .filter((d) => scopeIncludes(access.perm?.PROGRAM_STAGE_UPDATE || [], d));
  const perDirektorat = await Promise.all(direktorats.map(async (direktorat) => {
    const stageItems = await queueQueries.stageItems([direktorat], { today });
    const options = { today, period: range, stageItems };
    const [overdue, due] = await Promise.all([
      queueQueries.overdueStages([direktorat], options),
      queueQueries.dueStages([direktorat], options),
    ]);
    return {
      summary: { direktorat, overdue: overdue.length, due: due.length },
      items: [
        ...overdue.map((s) => ({ ...updateItem(s, direktorat, 'STAGE_OVERDUE'), days_late: s.days_late })),
        ...due.map((s) => ({ ...updateItem(s, direktorat, 'STAGE_DUE'), days_late: 0, days_left: s.days_left })),
      ],
    };
  }));
  const items = perDirektorat.flatMap((d) => d.items).sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'STAGE_OVERDUE' ? -1 : 1;
    return a.date.localeCompare(b.date) || a.program_name.localeCompare(b.program_name);
  });
  return { items: items.slice(0, MAX_PER_GROUP), total: items.length, direktorats, summary: perDirektorat.map((d) => d.summary) };
}

function updateItem(stage, direktorat, kind) {
  return {
    kind,
    program_id: stage.program_id,
    program_name: stage.program_name,
    schedule_id: stage.schedule_id,
    stage_name: stage.stage_name,
    direktorat,
    date: stage.planned_end,
  };
}

/**
 * Milestone tim saya: unit tempat pengguna KOORDINATOR/ANGGOTA (keanggotaan nyata, bukan cakupan admin),
 * belum 100% dan target <= hari ini + MILESTONE_SOON_DAYS (termasuk yang terlambat).
 * Terpisah dari tugas: hanya menampilkan progres; pengeditan tugas tetap di To-do.
 */
async function myMilestones(access, { today }) {
  const unitIds = [...new Set((access.memberships || [])
    .filter((m) => m.role === 'KOORDINATOR' || m.role === 'ANGGOTA')
    .map((m) => m.unitId)
    .filter((id) => access.visibleUnitIds?.has(id)))];
  if (!unitIds.length) return { items: [], total: 0 };
  const rows = await prisma.milestone.findMany({
    where: {
      unitId: { in: unitIds },
      archivedAt: null,
      unit: { isActive: true, hasWorkspace: true },
      targetDate: { lte: isoToDbDate(addDaysISO(today, MILESTONE_SOON_DAYS)) },
    },
    select: {
      id: true, unitId: true, title: true, targetDate: true,
      unit: { select: { name: true } },
      tasks: { where: { archivedAt: null }, select: { status: true } },
    },
  });
  const items = rows.map((m) => {
    const total = m.tasks.length;
    const done = m.tasks.filter((t) => t.status === 'SELESAI').length;
    const percent = total ? Math.round((done * 100) / total) : 0;
    const target = isoDate(m.targetDate);
    return {
      id: m.id,
      unit_id: m.unitId,
      unit_name: m.unit?.name || '',
      title: m.title,
      target_date: target,
      progress: { total, done, percent },
      is_late: target < today,
      days_left: diffDaysISO(today, target),
    };
  })
    .filter((m) => m.progress.percent < 100)
    .sort((a, b) => a.target_date.localeCompare(b.target_date) || a.title.localeCompare(b.title));
  return { items: items.slice(0, MAX_PER_GROUP), total: items.length };
}

async function getMyWork(access, { period = 'week', now = new Date() } = {}) {
  const today = todayJakarta(now);
  const range = rangeFor(period, now);
  const [tasks, programTasks, milestones, updates] = await Promise.all([
    myTeamTasks(access, { today, range }),
    myProgramTasks(access, { today, range }),
    myMilestones(access, { today }),
    myProgramUpdates(access, { today, range }),
  ]);
  return {
    team_tasks: tasks.items,
    program_tasks: programTasks.items,
    milestones: milestones.items,
    program_updates: updates.items,
    totals: {
      team_tasks: tasks.total,
      program_tasks: programTasks.total,
      milestones: milestones.total,
      program_updates: updates.total,
    },
    program_update_direktorats: updates.direktorats,
    program_update_summary: updates.summary,
  };
}

// ---------------------------------------------------------------------------
// Program yang perlu perhatian
// ---------------------------------------------------------------------------
async function getAttention(access, { now = new Date() } = {}) {
  const empty = {
    overdue_stages: [], proposals_need_update: [], pencairan: [],
    totals: { overdue_stages: 0, proposals_need_update: 0, pencairan: 0 },
  };
  if (scopeIsEmpty(access.programViewScope)) return empty;
  const scope = scopeList(access.programViewScope);
  if (!scope.length) return empty;

  const today = todayJakarta(now);
  const [overdue, proposals, pencairan] = await Promise.all([
    queueQueries.overdueStages(scope, { today }),
    queueQueries.proposalsNeedMove(scope, { today }),
    queueQueries.pencairanNeedAction(scope, { today }),
  ]);

  // Urutan: tahap paling lama terlambat lebih dulu.
  const overdueSorted = [...overdue].sort((a, b) => b.days_late - a.days_late || a.program_name.localeCompare(b.program_name));
  const proposalItems = proposals.map((g) => ({
    program_id: g.program_id,
    program_name: g.program_name,
    stage_name: g.stage_name,
    proposal_count: g.proposal_count,
    max_days_in_stage: g.max_days_in_stage,
  }));
  // Dikembalikan (PMO/LPDP) didahulukan, lalu jumlah terbanyak.
  const returned = (status) => (status.startsWith('DIKEMBALIKAN') ? 0 : 1);
  const pencairanItems = pencairan
    .map((g) => ({ program_id: g.program_id, program_name: g.program_name, tahap: g.tahap, status: g.status, count: g.proposal_count }))
    .sort((a, b) => returned(a.status) - returned(b.status) || b.count - a.count || a.program_name.localeCompare(b.program_name));

  return {
    overdue_stages: overdueSorted.slice(0, ATTENTION_LIMIT),
    proposals_need_update: proposalItems.slice(0, ATTENTION_LIMIT),
    pencairan: pencairanItems.slice(0, ATTENTION_LIMIT),
    totals: {
      overdue_stages: overdue.length,
      proposals_need_update: proposalItems.reduce((sum, g) => sum + g.proposal_count, 0),
      pencairan: pencairanItems.reduce((sum, g) => sum + g.count, 0),
    },
  };
}

// ---------------------------------------------------------------------------
// Aktivitas terbaru
// ---------------------------------------------------------------------------
function activityLink(log) {
  if (WORKSPACE_ENTITY_TYPES.includes(log.entityType) && log.unitId) {
    const base = `/ruang-kerja/tim/${log.unitId}`;
    if (log.entityType === 'WorkTask') return log.action === 'task.archive' ? base : `${base}?task=${log.entityId}`;
    if (log.entityType === 'Milestone') return `${base}?tab=milestone`;
    return `${base}?tab=tautan`;
  }
  if (log.entityType === 'OrgUnit' && log.unitId) return `/ruang-kerja/tim/${log.unitId}`;
  if (PROGRAM_ENTITY_TYPES.includes(log.entityType)) {
    if (log.programId) return `/program/${log.programId}`;
    return log.entityType === 'Proposal' ? '/program?tab=proposal' : '/program';
  }
  return null;
}

function activityWhere(access) {
  const or = [];
  const unitIds = [...(access.visibleUnitIds || [])];
  if (unitIds.length) {
    // Data ruang kerja (termasuk "mengubah urutan tugas" yang dicatat pada OrgUnit oleh Jalur A).
    or.push({ unitId: { in: unitIds }, entityType: { in: WORKSPACE_ENTITY_TYPES } });
    or.push({ unitId: { in: unitIds }, entityType: 'OrgUnit', action: { startsWith: 'task.' } });
  }
  const direktorats = scopeList(access.programViewScope);
  if (direktorats.length) {
    or.push({ direktorat: { in: direktorats }, entityType: { in: PROGRAM_ENTITY_TYPES } });
  }
  return or.length ? { OR: or } : null;
}

async function getActivity(access, { limit = 20 } = {}) {
  const take = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const where = activityWhere(access);
  const direktorats = scopeList(access.programViewScope);

  const [logs, histories] = await Promise.all([
    where
      ? prisma.activityLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
        select: {
          id: true, action: true, entityType: true, entityId: true, unitId: true, programId: true,
          summary: true, createdAt: true, actor: { select: { id: true, name: true } },
        },
      })
      : [],
    direktorats.length
      ? prisma.programStageHistory.findMany({
        where: { program: { archivedAt: null, direktorat: { in: direktorats } } },
        orderBy: [{ enteredAt: 'desc' }, { id: 'desc' }],
        take,
        select: {
          id: true, programId: true, enteredAt: true,
          program: { select: { name: true } },
          stageMaster: { select: { name: true } },
          movedBy: { select: { id: true, name: true } },
        },
      })
      : [],
  ]);

  const items = [
    ...logs.map((log) => ({
      id: log.id,
      actor: userRef(log.actor),
      summary: log.summary,
      entity_type: log.entityType,
      entity_id: log.entityId,
      link: activityLink(log),
      created_at: log.createdAt.toISOString(),
    })),
    ...histories.map((h) => ({
      id: `stage-history:${h.id}`,
      actor: userRef(h.movedBy),
      summary: h.movedBy
        ? `memindahkan program "${h.program.name}" ke tahap "${h.stageMaster.name}"`
        : `Program "${h.program.name}" memasuki tahap "${h.stageMaster.name}"`,
      entity_type: 'ProgramStageHistory',
      entity_id: h.id,
      link: `/program/${h.programId}`,
      created_at: h.enteredAt.toISOString(),
    })),
  ];
  return items
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
    .slice(0, take);
}

module.exports = {
  getSummary,
  getMyWork,
  getAttention,
  getActivity,
  // diekspor untuk tes
  computeTaskStats,
  activityLink,
  activityWhere,

};
