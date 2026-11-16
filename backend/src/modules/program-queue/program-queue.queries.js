// Fungsi baca bersama B/E/F. Tidak mengubah fase, jadwal, proposal, atau pencairan.
const prisma = require('../../config/prisma');
const { DIREKTORATS } = require('../access/access.services');
const { sortSchedules } = require('../program/program.services');
const { getTimelineStatus } = require('../../utils/timeline');
const { todayJakarta, toJakartaDate, periodRange, isoToDbDate, diffDaysISO } = require('../../utils/period');

const DEFAULTS = { proposal_stale_days: 30, pencairan_stale_days: 14 };

function programWhere(scope, programId) {
  const values = scope === 'ALL' ? DIREKTORATS : Array.isArray(scope) ? scope : [scope];
  return {
    archivedAt: null,
    direktorat: { in: values.filter((value) => DIREKTORATS.includes(value)) },
    ...(programId ? { id: programId } : {}),
  };
}

async function queueSettings() {
  const rows = await prisma.appSetting.findMany({
    where: { key: { in: Object.keys(DEFAULTS).map((key) => `queue.${key}`) } },
    select: { key: true, value: true },
  });
  const settings = { ...DEFAULTS };
  for (const row of rows) {
    const key = row.key.replace(/^queue\./, '');
    if (Object.hasOwn(settings, key) && Number.isSafeInteger(row.value) && row.value >= 1) settings[key] = row.value;
  }
  return settings;
}

// Jadwal aplikasi menyimpan tanggal rancangan sebagai DateTime UTC dan endpoint
// lama menampilkannya dengan YYYY-MM-DD UTC. Batas "hari ini" berasal dari Jakarta.
const scheduleDate = (value) => value ? new Date(value).toISOString().slice(0, 10) : null;

async function stageItems(scope, { programId, programIds, today = todayJakarta() } = {}) {
  const programs = await prisma.program.findMany({
    where: { ...programWhere(scope, programId), ...(programIds ? { id: { in: programIds } } : {}) },
    select: {
      id: true, name: true, sumberDana: true,
      stageSchedules: { include: { stageMaster: true } },
    },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
  return programs.flatMap((program) => sortSchedules(program.stageSchedules).map((stage, index) => ({
    program_id: program.id,
    program_name: program.name,
    sumber_dana: program.sumberDana,
    schedule_id: stage.id,
    stage_master_id: stage.stageMasterId ?? null,
    stage_no: index + 1,
    stage_name: stage.stageMaster?.name || stage.customName || '',
    is_custom: Boolean(stage.isCustom),
    planned_start: scheduleDate(stage.plannedStart),
    planned_end: scheduleDate(stage.plannedEnd),
    actual_start: scheduleDate(stage.actualStart),
    // Metadata internal saja, tidak dikirim sebagai bagian StageItem.
    _done: Boolean(stage.actualEnd),
    _late: getTimelineStatus({ ...stage, plannedEnd: isoToDbDate(scheduleDate(stage.plannedEnd)) }, isoToDbDate(today)) === 'TERLAMBAT',
  })));
}

function publicStage({ _done, _late, ...item }) { return item; }
const stageOrder = (a, b) => a.planned_end.localeCompare(b.planned_end) ||
  a.program_name.localeCompare(b.program_name) || a.stage_no - b.stage_no || a.schedule_id.localeCompare(b.schedule_id);

async function overdueStages(scope, options = {}) {
  const today = options.today || todayJakarta(options.now);
  const stages = options.stageItems || await stageItems(scope, { ...options, today });
  return stages.filter((stage) => !stage._done && stage._late).sort(stageOrder)
    .map((stage) => ({ ...publicStage(stage), days_late: diffDaysISO(stage.planned_end, today) }));
}

async function dueStages(scope, options = {}) {
  const today = options.today || todayJakarta(options.now);
  const clock = options.now || new Date(`${today}T12:00:00+07:00`);
  const period = typeof options.period === 'object' ? options.period : periodRange(options.period || 'week', clock);
  const stages = options.stageItems || await stageItems(scope, { ...options, today });
  const due = stages.filter((stage) => !stage._done && stage.planned_end >= today && (!period.end || stage.planned_end <= period.end))
    .sort(stageOrder);
  return (period.key === 'all' ? due.slice(0, 100) : due)
    .map((stage) => ({ ...publicStage(stage), days_left: diffDaysISO(today, stage.planned_end) }));
}

async function proposalsNeedMove(scope, options = {}) {
  const today = options.today || todayJakarta(options.now);
  const staleDays = options.staleDays ?? (await queueSettings()).proposal_stale_days;
  const lastStage = await prisma.stageMaster.findFirst({ where: { scope: 'PROPOSAL' }, orderBy: { order: 'desc' }, select: { order: true } });
  if (!lastStage) return [];
  const proposals = await prisma.proposal.findMany({
    where: { archivedAt: null, program: programWhere(scope, options.programId), currentStage: { scope: 'PROPOSAL', order: { lt: lastStage.order } } },
    select: {
      id: true, programId: true, currentStageId: true, currentStageEnteredAt: true,
      program: { select: { name: true } }, currentStage: { select: { id: true, name: true, order: true } },
      stageSchedules: { where: { actualEnd: null }, select: { stageMasterId: true, plannedEnd: true } },
    },
    orderBy: [{ programId: 'asc' }, { currentStageId: 'asc' }, { id: 'asc' }],
  });
  const groups = new Map();
  for (const proposal of proposals) {
    const days = Math.max(0, diffDaysISO(toJakartaDate(proposal.currentStageEnteredAt), today));
    const late = proposal.stageSchedules.some((schedule) => schedule.stageMasterId === proposal.currentStageId && scheduleDate(schedule.plannedEnd) < today);
    if (days < staleDays && !late) continue;
    const key = `${proposal.programId}:${proposal.currentStageId}`;
    if (!groups.has(key)) groups.set(key, {
      program_id: proposal.programId, program_name: proposal.program.name,
      stage_master_id: proposal.currentStageId, stage_name: proposal.currentStage.name, stage_order: proposal.currentStage.order,
      proposal_count: 0, max_days_in_stage: 0, proposal_ids: [],
    });
    const group = groups.get(key);
    group.proposal_count += 1;
    group.max_days_in_stage = Math.max(group.max_days_in_stage, days);
    group.proposal_ids.push(proposal.id);
  }
  return [...groups.values()].sort((a, b) => b.max_days_in_stage - a.max_days_in_stage || a.program_name.localeCompare(b.program_name) || a.stage_order - b.stage_order);
}

async function pencairanNeedAction(scope, options = {}) {
  const today = options.today || todayJakarta(options.now);
  const staleDays = options.staleDays ?? (await queueSettings()).pencairan_stale_days;
  const returned = ['DIKEMBALIKAN_PMO', 'DIKEMBALIKAN_LPDP'];
  const pending = ['MENUNGGU_PENCAIRAN', 'VERIFIKASI_PMO', 'VERIFIKASI_LPDP'];
  const rows = await prisma.pencairan.findMany({
    where: { status: { in: [...returned, ...pending] }, proposal: { archivedAt: null, program: programWhere(scope, options.programId) } },
    select: {
      proposalId: true, tahap: true, status: true, catatan: true, updatedAt: true,
      proposal: { select: { judulRiset: true, namaPeneliti: true, programId: true, program: { select: { name: true } } } },
    },
    orderBy: [{ updatedAt: 'asc' }, { proposalId: 'asc' }, { tahap: 'asc' }],
  });
  const groups = new Map();
  for (const row of rows) {
    const days = Math.max(0, diffDaysISO(toJakartaDate(row.updatedAt), today));
    if (!returned.includes(row.status) && days <= staleDays) continue;
    const key = `${row.proposal.programId}:${row.tahap}:${row.status}`;
    if (!groups.has(key)) groups.set(key, {
      program_id: row.proposal.programId, program_name: row.proposal.program.name,
      tahap: row.tahap, status: row.status, proposal_count: 0, proposals: [],
    });
    const group = groups.get(key);
    group.proposal_count += 1;
    group.proposals.push({
      id: row.proposalId, judul_riset: row.proposal.judulRiset, nama_peneliti: row.proposal.namaPeneliti,
      status: row.status, catatan: row.catatan, updated_at: row.updatedAt.toISOString(), days_in_status: days,
    });
  }
  return [...groups.values()];
}

module.exports = { overdueStages, dueStages, proposalsNeedMove, pencairanNeedAction, queueSettings, stageItems, programWhere };
