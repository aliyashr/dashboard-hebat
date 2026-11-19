// File: home.services.js
// Beranda (redesign-milestone.md D.1): kalender dan timeline to-do dari tim-tim pengguna, lalu milestone tim
// pengguna (program dan custom) dengan progres, deadline, dan tanda terlambat.
// Admin tanpa tim melihat ringkasan semua unit, bisa difilter per unit utama atau tim.
const prisma = require('../../config/prisma');
const ws = require('../workspace/workspace.services');
const ms = require('../milestone/milestone.services');
const { todayJakarta, addDaysISO, isoToDbDate } = require('../../utils/period');

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
/** To-do selesai tetap tampil di kalender sampai sekian hari setelah selesai. */
const DONE_WINDOW_DAYS = 45;
/** Milestone yang ditampilkan: terlambat, atau deadline dalam sekian hari ke depan. */
const MILESTONE_HORIZON_DAYS = 60;

async function workspaceTeams(where = {}) {
  return prisma.orgUnit.findMany({
    where: { isActive: true, hasWorkspace: true, ...where },
    select: { id: true, name: true, parentId: true, sortOrder: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
}

/** Cakupan Beranda: tim pengguna; admin = semua tim, atau tim di unit/tim yang dipilih. */
async function resolveScope(a, { unitId } = {}) {
  const ownTeams = a.memberships.filter((m) => m.hasWorkspace).map((m) => m.unitId);
  if (!a.isSystemAdmin || (ownTeams.length && !unitId)) {
    if (unitId) throw fail('Filter unit hanya untuk admin.', 403);
    const mainType = a.mainUnit?.type || null;
    return { mode: 'TEAMS', teamIds: ownTeams, direktorat: a.mainUnit?.direktoratCode || null, mainType };
  }
  const mainUnits = await prisma.orgUnit.findMany({
    where: { type: { in: ['DIREKTORAT', 'SEKRETARIAT'] }, isActive: true },
    select: { id: true, name: true, type: true, direktoratCode: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const teams = await workspaceTeams({ parentId: { in: mainUnits.map((u) => u.id) } });
  const filters = mainUnits.map((u) => ({
    id: u.id, name: u.name, type: u.type, direktorat_code: u.direktoratCode || null,
    teams: teams.filter((t) => t.parentId === u.id).map((t) => ({ id: t.id, name: t.name })),
  }));
  let teamIds = teams.map((t) => t.id);
  let direktorat = null;
  let mainType = null;
  if (unitId) {
    const main = mainUnits.find((u) => u.id === unitId);
    const team = teams.find((t) => t.id === unitId);
    if (!main && !team) throw fail('Unit tidak ditemukan.', 404);
    const owner = main || mainUnits.find((u) => u.id === team.parentId);
    teamIds = main ? teams.filter((t) => t.parentId === main.id).map((t) => t.id) : [team.id];
    direktorat = owner?.direktoratCode || null;
    mainType = owner?.type || null;
  }
  return { mode: 'ADMIN', teamIds, direktorat, mainType, all: !unitId, filters, selected: unitId || null };
}

/**
 * GET /api/home?unit_id=
 * - tasks: to-do tim dalam cakupan (terbuka, atau selesai dalam 45 hari terakhir), ditandai `mine` bila PIC/pendukung.
 * - milestones: milestone tim dalam cakupan yang belum selesai dan terlambat atau ber-deadline <= 60 hari ke depan.
 */
async function getHome(a, { unitId } = {}) {
  const today = todayJakarta();
  const scope = await resolveScope(a, { unitId });
  const doneSince = isoToDbDate(addDaysISO(today, -DONE_WINDOW_DAYS));

  const programWhere = scope.mode === 'ADMIN' && scope.all
    ? { archivedAt: null }
    : scope.mainType === 'DIREKTORAT' && scope.direktorat
      ? { archivedAt: null, direktorat: scope.direktorat }
      : null;

  const [tasks, customMilestones, programMilestones] = await Promise.all([
    scope.teamIds.length ? prisma.workTask.findMany({
      where: {
        unitId: { in: scope.teamIds },
        archivedAt: null,
        milestone: { archivedAt: null },
        OR: [{ status: { not: 'SELESAI' } }, { completedAt: { gte: doneSince } }],
      },
      include: ws.taskInclude,
      orderBy: [{ dueDate: 'asc' }, { sortOrder: 'asc' }],
    }) : [],
    scope.teamIds.length ? prisma.milestone.findMany({
      where: { kind: 'CUSTOM', unitId: { in: scope.teamIds }, archivedAt: null },
      include: ms.milestoneInclude,
    }) : [],
    prisma.milestone.findMany({
      where: {
        programId: { not: null },
        archivedAt: null,
        // Tim direktorat: semua milestone program direktoratnya. Tim Setditjen: hanya yang to-do-nya dipegang timnya.
        ...(programWhere
          ? { program: programWhere }
          : { program: { archivedAt: null }, tasks: { some: { unitId: { in: scope.teamIds }, archivedAt: null } } }),
      },
      include: ms.milestoneInclude,
    }),
  ]);

  const horizon = addDaysISO(today, MILESTONE_HORIZON_DAYS);
  const described = await ms.describeMany([...programMilestones, ...customMilestones], a);
  const milestones = described
    .filter((m) => !m.stage_done && m.progress.percent < 100 && (m.is_late || (m.deadline && m.deadline <= horizon)))
    .sort((x, y) => Number(y.is_late) - Number(x.is_late) || (x.deadline || '9999').localeCompare(y.deadline || '9999'));

  const me = a.userId;
  return {
    today,
    scope: scope.mode === 'ADMIN'
      ? { mode: 'ADMIN', selected: scope.selected, filters: scope.filters, team_count: scope.teamIds.length }
      : { mode: 'TEAMS', team_count: scope.teamIds.length },
    tasks: tasks.map((t) => ({
      ...ws.taskOut(t, a),
      mine: t.picUserId === me || (t.supporters || []).some((s) => s.userId === me),
    })),
    milestones: milestones.map((m) => ({ ...m, tasks: undefined })),
  };
}

module.exports = { getHome };
