// File: monitoring.services.js
// Monitoring khusus admin (redesign-milestone.md D.5):
//  1. Daftar milestone yang LEWAT DEADLINE (semua jenis) dengan unit, tim, program, keterlambatan, progres, tautan.
//  2. Log aktivitas (to-do, milestone, tahap program, tahap proposal, pencairan) dengan filter unit, tim, tanggal.
const prisma = require('../../config/prisma');
const ms = require('../milestone/milestone.services');

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Aksi yang menunjukkan progres kerja tim (ActivityLog.action). */
const PROGRESS_ACTIONS = [
  'task.create', 'task.status', 'task.assign',
  'milestone.create', 'milestone.update', 'milestone.archive',
  'program.stage.start', 'program.stage.complete', 'program.stage.revise',
  'program.schedule.update', 'program.stage.move', 'program.stage.realisasi',
  'proposal.stage', 'proposal.stage.bulk', 'pencairan.update',
];

/** Unit utama + tim (dipakai filter). */
async function unitTree() {
  const mainUnits = await prisma.orgUnit.findMany({
    where: { type: { in: ['DIREKTORAT', 'SEKRETARIAT'] }, isActive: true },
    select: { id: true, name: true, type: true, direktoratCode: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  const teams = await prisma.orgUnit.findMany({
    where: { parentId: { in: mainUnits.map((u) => u.id) }, isActive: true, hasWorkspace: true },
    select: { id: true, name: true, parentId: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  return mainUnits.map((u) => ({
    id: u.id, name: u.name, type: u.type, direktorat_code: u.direktoratCode || null,
    teams: teams.filter((t) => t.parentId === u.id).map((t) => ({ id: t.id, name: t.name })),
  }));
}

/** Filter ?unit_id= (unit utama) / ?team_id= menjadi { teamIds, direktorat }. */
function resolveFilter(tree, { unitId, teamId }) {
  if (teamId) {
    const owner = tree.find((u) => u.teams.some((t) => t.id === teamId));
    if (!owner) throw fail('Tim tidak ditemukan.', 404);
    return { teamIds: [teamId], direktorat: null, owner };
  }
  if (unitId) {
    const owner = tree.find((u) => u.id === unitId);
    if (!owner) throw fail('Unit tidak ditemukan.', 404);
    return { teamIds: owner.teams.map((t) => t.id), direktorat: owner.direktorat_code, owner };
  }
  return null;
}

/** GET /api/monitoring/overdue-milestones?unit_id=&team_id= */
async function getOverdueMilestones(a, query = {}) {
  const tree = await unitTree();
  const filter = resolveFilter(tree, { unitId: query.unit_id, teamId: query.team_id });
  const where = { archivedAt: null, OR: [{ programId: null }, { program: { archivedAt: null } }] };
  if (filter) {
    where.AND = [{
      OR: [
        { kind: 'CUSTOM', unitId: { in: filter.teamIds } },
        ...(filter.direktorat ? [{ program: { direktorat: filter.direktorat } }] : []),
        { programId: { not: null }, tasks: { some: { unitId: { in: filter.teamIds }, archivedAt: null } } },
      ],
    }];
  }
  const rows = await prisma.milestone.findMany({ where, include: ms.milestoneInclude });
  const late = (await ms.describeMany(rows, a)).filter((m) => m.is_late);

  // Tim pemegang to-do milestone program (untuk kolom "tim").
  const holders = await prisma.workTask.findMany({
    where: { milestoneId: { in: late.map((m) => m.id) }, archivedAt: null, unitId: { not: null } },
    select: { milestoneId: true, unit: { select: { id: true, name: true } } },
    distinct: ['milestoneId', 'unitId'],
  });
  const mainOfDirektorat = Object.fromEntries(tree.filter((u) => u.direktorat_code).map((u) => [u.direktorat_code, u]));
  const mainOfTeam = new Map(tree.flatMap((u) => u.teams.map((t) => [t.id, u])));

  const data = late
    .map((m) => {
      const teams = m.kind === 'CUSTOM' ? [m.unit] : holders.filter((h) => h.milestoneId === m.id).map((h) => h.unit);
      const main = m.kind === 'CUSTOM' ? mainOfTeam.get(m.unit?.id) : mainOfDirektorat[m.program?.direktorat];
      return {
        id: m.id,
        kind: m.kind,
        title: m.title,
        unit: main ? { id: main.id, name: main.name } : null,
        teams: teams.filter(Boolean),
        program: m.program,
        deadline: m.deadline,
        days_late: m.days_late,
        progress: m.progress.percent,
        link: m.kind === 'CUSTOM' ? `/ruang-kerja/tim/${m.unit.id}` : `/program/${m.program.id}?tab=milestone`,
      };
    })
    .sort((x, y) => y.days_late - x.days_late);
  return { filters: tree, data };
}

/** GET /api/monitoring/activity?unit_id=&team_id=&from=&to=&page= */
async function getActivity(a, query = {}) {
  const tree = await unitTree();
  const filter = resolveFilter(tree, { unitId: query.unit_id, teamId: query.team_id });
  for (const key of ['from', 'to']) {
    if (query[key] && !DATE.test(query[key])) throw fail('Format tanggal harus YYYY-MM-DD.');
  }
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = 50;
  const where = { action: { in: PROGRESS_ACTIONS } };
  if (query.from || query.to) {
    where.createdAt = {
      ...(query.from ? { gte: new Date(`${query.from}T00:00:00+07:00`) } : {}),
      ...(query.to ? { lte: new Date(`${query.to}T23:59:59.999+07:00`) } : {}),
    };
  }
  if (filter) {
    // Aksi ruang kerja tercatat dengan unitId tim; aksi program tercatat dengan direktorat (filter unit utama).
    where.OR = [
      { unitId: { in: filter.teamIds } },
      ...(filter.direktorat && !query.team_id ? [{ unitId: null, direktorat: filter.direktorat }] : []),
    ];
  }
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.activityLog.count({ where }),
  ]);
  const teamName = new Map(tree.flatMap((u) => u.teams.map((t) => [t.id, t.name])));
  return {
    filters: tree,
    data: rows.map((r) => ({
      id: r.id,
      action: r.action,
      summary: r.summary,
      actor: r.actor ? { id: r.actor.id, name: r.actor.name } : null,
      team: r.unitId ? { id: r.unitId, name: teamName.get(r.unitId) || null } : null,
      direktorat: r.direktorat,
      program_id: r.programId,
      created_at: r.createdAt.toISOString(),
    })),
    meta: { page, limit, total },
  };
}

module.exports = { getOverdueMilestones, getActivity, PROGRESS_ACTIONS };
