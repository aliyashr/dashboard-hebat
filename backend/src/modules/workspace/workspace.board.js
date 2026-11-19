// File: workspace.board.js
// Ruang Kerja bertingkat (redesign-milestone.md bagian D.2): unit utama -> daftar tim -> halaman tim (board).
// Akses mengikuti AccessContext: unit/tim tidak terlihat = 404.
const prisma = require('../../config/prisma');
const ws = require('./workspace.services');
const ms = require('../milestone/milestone.services');
const rules = require('../milestone/milestone.rules');
const { todayJakarta } = require('../../utils/period');

const MAIN_UNIT_TYPES = ['DIREKTORAT', 'SEKRETARIAT'];
const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const visible = (a, id) => a.isSystemAdmin || a.visibleUnitIds.has(id);

/** Statistik to-do aktif per tim: progres 0/50/100, jumlah selesai, terlambat. */
async function teamStats(teamIds) {
  const stats = new Map(teamIds.map((id) => [id, { total: 0, done: 0, running: 0, percent: 0, late: 0 }]));
  if (!teamIds.length) return stats;
  const rows = await prisma.workTask.findMany({
    where: { unitId: { in: teamIds }, archivedAt: null },
    select: { unitId: true, status: true, dueDate: true, followsStage: true, milestone: { select: { stageSchedule: { select: { plannedEnd: true } } } } },
  });
  const byTeam = new Map();
  for (const t of rows) {
    if (!byTeam.has(t.unitId)) byTeam.set(t.unitId, []);
    byTeam.get(t.unitId).push(t);
  }
  for (const [id, tasks] of byTeam) {
    const p = rules.taskProgress(tasks);
    stats.set(id, { ...p, late: tasks.filter((t) => ws.lateTask(t)).length });
  }
  return stats;
}

function sumStats(list) {
  const total = list.reduce((n, s) => n + s.total, 0);
  const weighted = list.reduce((n, s) => n + s.percent * s.total, 0);
  return {
    total,
    done: list.reduce((n, s) => n + s.done, 0),
    late: list.reduce((n, s) => n + s.late, 0),
    percent: total ? Math.round(weighted / total) : 0,
  };
}

async function teamsOf(mainUnitIds) {
  return prisma.orgUnit.findMany({
    where: { parentId: { in: mainUnitIds }, isActive: true, hasWorkspace: true },
    select: { id: true, name: true, type: true, parentId: true, sortOrder: true, taskCreatePolicy: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
}

/** GET /workspace/main-units: kartu unit utama yang boleh diakses. */
async function listMainUnits(a) {
  const units = await prisma.orgUnit.findMany({
    where: { type: { in: MAIN_UNIT_TYPES }, isActive: true },
    select: { id: true, name: true, code: true, type: true, direktoratCode: true, sortOrder: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const allowed = units.filter((u) => visible(a, u.id));
  const teams = (await teamsOf(allowed.map((u) => u.id))).filter((t) => visible(a, t.id));
  const stats = await teamStats(teams.map((t) => t.id));
  return allowed
    .map((u) => {
      const own = teams.filter((t) => t.parentId === u.id);
      const mine = a.mainUnit?.id === u.id;
      return {
        id: u.id,
        name: u.name,
        code: u.code,
        type: u.type,
        direktorat_code: u.direktoratCode || null,
        team_count: own.length,
        mine,
        access: a.isSystemAdmin || mine ? 'EDIT' : 'READ',
        progress: sumStats(own.map((t) => stats.get(t.id))),
      };
    })
    .sort((x, y) => Number(y.mine) - Number(x.mine));
}

/** GET /workspace/main-units/:unitId/teams: daftar tim di unit utama. */
async function listTeams(mainUnitId, a) {
  const main = await prisma.orgUnit.findFirst({
    where: { id: String(mainUnitId), type: { in: MAIN_UNIT_TYPES }, isActive: true },
    select: { id: true, name: true, code: true, type: true, direktoratCode: true },
  });
  if (!main || !visible(a, main.id)) throw fail('Unit tidak ditemukan.', 404);
  const teams = (await teamsOf([main.id])).filter((t) => visible(a, t.id));
  const ids = teams.map((t) => t.id);
  const [stats, memberships] = await Promise.all([
    teamStats(ids),
    prisma.unitMembership.findMany({
      where: { unitId: { in: ids }, role: { in: ['KOORDINATOR', 'ANGGOTA'] }, user: { isActive: true } },
      select: { unitId: true, role: true, user: { select: { id: true, name: true } } },
    }),
  ]);
  return {
    unit: { id: main.id, name: main.name, code: main.code, type: main.type, direktorat_code: main.direktoratCode || null },
    teams: teams.map((t) => {
      const members = memberships.filter((m) => m.unitId === t.id);
      return {
        id: t.id,
        name: t.name,
        type: t.type,
        my_role: a.memberships.find((m) => m.unitId === t.id)?.role || null,
        access: a.isSystemAdmin || a.memberUnitIds.has(t.id) ? 'EDIT' : 'READ',
        member_count: members.length,
        coordinators: members.filter((m) => m.role === 'KOORDINATOR').map((m) => ({ id: m.user.id, name: m.user.name })),
        progress: stats.get(t.id),
      };
    }),
  };
}

/**
 * GET /workspace/units/:unitId/board: seluruh data halaman tim (satu halaman, tanpa tab).
 * - Tim direktorat D: semua milestone program D + milestone custom tim.
 * - Tim Setditjen: milestone program yang to-do-nya dipegang tim ini + milestone custom tim.
 * - To-do belum ada tim: dari program D (tim direktorat) atau ketiga direktorat (tim Setditjen, keputusan Q12).
 * Filter periode dan PIC dilakukan di frontend agar perpindahan filter instan.
 */
async function getBoard(unitId, a) {
  const header = await ws.getUnitHeader(unitId, a);
  const team = await ms.loadTeam(unitId);
  if (!team) throw fail('Unit tidak ditemukan.', 404);
  const isDirektoratTeam = team.mainUnitType === 'DIREKTORAT' && team.mainDirektoratCode;
  const activeProgram = { archivedAt: null, ...(isDirektoratTeam ? { direktorat: team.mainDirektoratCode } : {}) };

  const [programMilestones, customMilestones, main] = await Promise.all([
    prisma.milestone.findMany({
      where: {
        programId: { not: null },
        archivedAt: null,
        program: activeProgram,
        ...(isDirektoratTeam ? {} : { tasks: { some: { unitId, archivedAt: null } } }),
      },
      include: ms.milestoneInclude,
      orderBy: [{ sortOrder: 'asc' }],
    }),
    prisma.milestone.findMany({
      where: { unitId, kind: 'CUSTOM', archivedAt: null },
      include: ms.milestoneInclude,
      orderBy: [{ targetDate: 'asc' }, { sortOrder: 'asc' }],
    }),
    team.mainUnitId ? prisma.orgUnit.findUnique({ where: { id: team.mainUnitId }, select: { id: true, name: true, type: true, direktoratCode: true } }) : null,
  ]);
  const all = [...programMilestones, ...customMilestones];
  const [described, tasks, unassigned, stats, picOptions] = await Promise.all([
    ms.describeMany(all, a),
    prisma.workTask.findMany({
      // Semua to-do milestone (termasuk yang belum ada tim) agar daftar sejalan dengan progres.
      where: { milestoneId: { in: all.map((m) => m.id) }, archivedAt: null },
      include: ws.taskInclude,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    }),
    prisma.workTask.findMany({
      where: { unitId: null, archivedAt: null, status: { not: 'SELESAI' }, milestone: { archivedAt: null, program: activeProgram } },
      include: ws.taskInclude,
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    }),
    teamStats([unitId]),
    ws.listPicOptions(unitId, a),
  ]);

  const tasksByMilestone = new Map();
  for (const t of tasks) {
    if (!ws.taskVisible(t, a)) continue;
    if (!tasksByMilestone.has(t.milestoneId)) tasksByMilestone.set(t.milestoneId, []);
    tasksByMilestone.get(t.milestoneId).push({ ...ws.taskOut(t, a), own_team: t.unitId === unitId });
  }
  const withTasks = (m) => ({ ...m, tasks: tasksByMilestone.get(m.id) || [] });

  const groups = new Map();
  for (const m of described.filter((d) => d.kind !== 'CUSTOM')) {
    if (!groups.has(m.program.id)) groups.set(m.program.id, { program: m.program, milestones: [] });
    groups.get(m.program.id).milestones.push(withTasks(m));
  }
  const programGroups = [...groups.values()]
    .map((g) => {
      const stages = g.milestones.filter((m) => m.kind === 'TAHAP_PROGRAM');
      return {
        ...g,
        late_count: g.milestones.filter((m) => m.is_late).length,
        stages_done: stages.filter((m) => m.stage_done).length,
        stages_total: stages.length,
      };
    })
    .sort((x, y) => x.program.name.localeCompare(y.program.name));

  const isCoordinator = a.isSystemAdmin || a.editableUnitIds.has(unitId);
  return {
    today: todayJakarta(),
    unit: {
      ...header,
      main_unit: main ? { id: main.id, name: main.name, type: main.type, direktorat_code: main.direktoratCode || null } : null,
    },
    progress: stats.get(unitId),
    can: {
      edit: a.isSystemAdmin || a.memberUnitIds.has(unitId),
      manage: isCoordinator,
      create_task: header.capabilities.can_create_task,
    },
    program_groups: programGroups,
    custom_milestones: described.filter((d) => d.kind === 'CUSTOM').map(withTasks),
    unassigned_tasks: unassigned.filter((t) => ws.taskVisible(t, a)).map((t) => ws.taskOut(t, a)),
    pic_options: picOptions,
  };
}

module.exports = { listMainUnits, listTeams, getBoard, teamStats, sumStats };
