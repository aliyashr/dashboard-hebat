const prisma = require('../../config/prisma');
const { DIREKTORATS, scopeIncludes } = require('../access/access.services');
const { periodRange, todayJakarta } = require('../../utils/period');
const queries = require('./program-queue.queries');

const GROUP_PERMISSIONS = {
  overdue_stages: 'PROGRAM_STAGE_UPDATE', due_stages: 'PROGRAM_STAGE_UPDATE',
  proposals_need_move: 'PROPOSAL_STAGE_UPDATE', pencairan_need_action: 'PENCAIRAN_UPDATE',
};

function failure(statusCode, message) { return Object.assign(new Error(message), { statusCode }); }
function can(access, permission, direktorat) { return scopeIncludes(access.perm[permission] || [], direktorat); }
function availableDirektorats(access) {
  return DIREKTORATS.filter((direktorat) => Object.values(GROUP_PERMISSIONS).some((permission) => can(access, permission, direktorat)));
}

async function getQueue(access, direktorat, { period = 'week', programId, now = new Date() } = {}) {
  if (!availableDirektorats(access).includes(direktorat)) throw failure(404, 'Ruang Update Program tidak ditemukan.');
  const programs = await prisma.program.findMany({
    where: queries.programWhere([direktorat]), select: { id: true, name: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  if (programId && !programs.some((program) => program.id === programId)) throw failure(404, 'Program tidak ditemukan.');
  const range = periodRange(period, now);
  const options = { programId, today: todayJakarta(now), period: range };
  const settings = await queries.queueSettings();
  if (can(access, 'PROGRAM_STAGE_UPDATE', direktorat)) options.stageItems = await queries.stageItems([direktorat], options);
  const results = await Promise.all(Object.entries(GROUP_PERMISSIONS).map(async ([group, permission]) => {
    if (!can(access, permission, direktorat)) return [group, { visible: false, items: [] }];
    const fn = { overdue_stages: queries.overdueStages, due_stages: queries.dueStages,
      proposals_need_move: queries.proposalsNeedMove, pencairan_need_action: queries.pencairanNeedAction }[group];
    const staleDays = group === 'proposals_need_move' ? settings.proposal_stale_days : settings.pencairan_stale_days;
    return [group, { visible: true, items: await fn([direktorat], { ...options, staleDays }) }];
  }));
  return { direktorat, period: range, programs, groups: Object.fromEntries(results) };
}

async function getSummary(access, options = {}) {
  return Promise.all(availableDirektorats(access).map(async (direktorat) => {
    const { groups } = await getQueue(access, direktorat, options);
    // Program unik di semua kelompok yang terlihat (tahap overdue/jatuh tempo, proposal, pencairan).
    const programIds = new Set(Object.values(groups).filter((g) => g.visible).flatMap((g) => g.items.map((item) => item.program_id)));
    // Tahap paling lama terlambat (hari); null bila tidak boleh melihat tahapan atau tidak ada yang terlambat.
    const overdue = groups.overdue_stages;
    const oldestOverdueDays = overdue.visible && overdue.items.length ? Math.max(...overdue.items.map((item) => item.days_late)) : null;
    return { direktorat, name: direktorat, program_count: programIds.size, oldest_overdue_days: oldestOverdueDays, counts: {
      overdue_stages: groups.overdue_stages.visible ? groups.overdue_stages.items.length : null,
      due_stages: groups.due_stages.visible ? groups.due_stages.items.length : null,
      proposal_programs: groups.proposals_need_move.visible ? new Set(groups.proposals_need_move.items.map((item) => item.program_id)).size : null,
      proposals_need_move: groups.proposals_need_move.visible ? groups.proposals_need_move.items.reduce((sum, item) => sum + item.proposal_count, 0) : null,
      pencairan_need_action: groups.pencairan_need_action.visible ? groups.pencairan_need_action.items.reduce((sum, item) => sum + item.proposal_count, 0) : null,
    } };
  }));
}

async function getCountsByProgram(access, programIds, { now = new Date() } = {}) {
  const programs = await prisma.program.findMany({
    where: { ...queries.programWhere(access.programViewScope), id: { in: programIds } }, select: { id: true },
  });
  const result = Object.fromEntries(programs.map((program) => [program.id, { overdue_stages: 0, due_stages: 0 }]));
  // Batasi kueri ke ID yang sudah lolos scope. Program tidak dikenal/di luar scope dihilangkan.
  if (!programs.length) return result;
  const options = { today: todayJakarta(now), period: periodRange('week', now) };
  options.stageItems = await queries.stageItems(access.programViewScope, { ...options, programIds: programs.map((program) => program.id) });
  for (const [group, items] of await Promise.all([
    queries.overdueStages(access.programViewScope, options).then((items) => ['overdue_stages', items]),
    queries.dueStages(access.programViewScope, options).then((items) => ['due_stages', items]),
  ])) for (const item of items) result[item.program_id][group] += 1;
  return result;
}

module.exports = { getQueue, getSummary, getCountsByProgram, availableDirektorats };
