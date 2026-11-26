// File: milestone.services.js
// Engine milestone (redesign-milestone.md bagian 5): visibilitas, progres, sinkron to-do ke tahap program,
// konfirmasi tahap selesai, revisi deadline (NCE), dan aturan upload proposal ke tahap Pelaksanaan.
// Semua perubahan tahap memanggil service program yang SUDAH ADA (updateProgramSchedule), bukan menulis tabel.
const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');
const { todayJakarta, toJakartaDate } = require('../../utils/period');
const adminService = require('../admin/admin.services');
const rules = require('./milestone.rules');

const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const isoDate = (v) => (v ? new Date(v).toISOString().slice(0, 10) : null);

const milestoneInclude = {
  program: { select: { id: true, name: true, direktorat: true, sumberDana: true, archivedAt: true } },
  stageSchedule: {
    select: {
      id: true, plannedEnd: true, actualStart: true, actualEnd: true, isCustom: true, customName: true,
      stageMaster: { select: { name: true, category: true, order: true } },
    },
  },
  proposalStage: { select: { id: true, name: true, order: true } },
  unit: { select: { id: true, name: true, taskCreatePolicy: true } },
  tasks: { where: { archivedAt: null }, select: { id: true, status: true, completedAt: true, unitId: true } },
};

/** Unit DIREKTORAT pemilik program terlihat oleh pengguna (anggota direktorat itu, Setditjen, admin). */
function canViewProgramWorkspace(a, direktorat) {
  if (a.isSystemAdmin) return true;
  const unitId = a.direktoratUnitIds?.[direktorat];
  return Boolean(unitId && a.visibleUnitIds.has(unitId));
}

function canViewMilestone(a, m) {
  if (!m) return false;
  if (m.kind === 'CUSTOM') return a.isSystemAdmin || a.visibleUnitIds.has(m.unitId);
  if (!m.program || m.program.archivedAt) return false;
  return canViewProgramWorkspace(a, m.program.direktorat);
}

/** Milestone aktif yang terlihat; selain itu 404. */
async function loadMilestone(id, a, { include = milestoneInclude } = {}) {
  const m = await prisma.milestone.findFirst({ where: { id: String(id), archivedAt: null }, include });
  if (!canViewMilestone(a, m)) throw fail('Milestone tidak ditemukan.', 404);
  return m;
}

/** Tim (unit ruang kerja aktif) + unit utamanya, untuk aturan assign. */
async function loadTeam(unitId) {
  if (!unitId || typeof unitId !== 'string') return null;
  const unit = await prisma.orgUnit.findFirst({
    where: { id: unitId, isActive: true, hasWorkspace: true },
    select: { id: true, name: true, taskCreatePolicy: true, parent: { select: { id: true, type: true, direktoratCode: true, parent: { select: { id: true, type: true, direktoratCode: true } } } } },
  });
  if (!unit) return null;
  let main = unit.parent;
  while (main && !['DIREKTORAT', 'SEKRETARIAT'].includes(main.type)) main = main.parent;
  return { ...unit, mainUnitId: main?.id || null, mainUnitType: main?.type || null, mainDirektoratCode: main?.direktoratCode || null };
}

/** Deskriptor milestone untuk aturan murni. */
const ruleMilestone = (m) => ({ kind: m.kind, unitId: m.unitId, direktorat: m.program?.direktorat || null });

/** Koordinator salah satu tim yang boleh memegang to-do milestone ini. */
function isEligibleCoordinator(a, m) {
  if (a.isSystemAdmin) return true;
  return a.memberships.some((ms) => ms.role === 'KOORDINATOR' && rules.teamEligible(ruleMilestone(m), {
    id: ms.unitId,
    mainUnitType: a.mainUnit?.type || null,
    mainDirektoratCode: ms.direktoratCode,
  }));
}

const stageNameOf = (m) => m.stageSchedule?.stageMaster?.name || m.stageSchedule?.customName || m.title;

/** Data pendukung progres TAHAP_PROPOSAL: posisi proposal aktif + deadline terakhir per tahap. */
async function proposalStats(programIds) {
  const orders = new Map();
  const deadlines = new Map();
  if (!programIds.length) return { orders, deadlines };
  const [proposals, schedules] = await Promise.all([
    prisma.proposal.findMany({
      where: { programId: { in: programIds }, archivedAt: null },
      select: { programId: true, currentStage: { select: { order: true } } },
    }),
    prisma.proposalStageSchedule.findMany({
      where: { proposal: { programId: { in: programIds }, archivedAt: null } },
      select: { stageMasterId: true, plannedEnd: true, proposal: { select: { programId: true } } },
    }),
  ]);
  for (const p of proposals) {
    if (!orders.has(p.programId)) orders.set(p.programId, []);
    orders.get(p.programId).push(p.currentStage?.order ?? 0);
  }
  for (const s of schedules) {
    const key = `${s.proposal.programId}:${s.stageMasterId}`;
    const value = isoDate(s.plannedEnd);
    if (!deadlines.has(key) || deadlines.get(key) < value) deadlines.set(key, value);
  }
  return { orders, deadlines };
}

/** Tahap pencairan yang diwakili milestone TAHAP_PROPOSAL (tombol cepat "Update pencairan"). */
function pencairanTahapOf(m) {
  const name = m.proposalStage?.name || '';
  if (/^Pencairan Tahap II\b/i.test(name)) return 'TAHAP_2';
  if (/^Pencairan Tahap I\b/i.test(name)) return 'TAHAP_1';
  return null;
}

/**
 * Bentuk keluaran milestone (snake_case). `stats` dari proposalStats untuk program terkait.
 * Tidak berisi daftar to-do; pemanggil menambahkannya bila perlu.
 */
function describe(m, a, stats, today = todayJakarta()) {
  const canWrite = m.program ? rules.canWriteProgram(a, m.program.direktorat) : false;
  const isCustom = m.kind === 'CUSTOM';
  const stageDone = m.kind === 'TAHAP_PROGRAM' ? Boolean(m.stageSchedule?.actualEnd) : false;

  let progress;
  let deadline;
  if (m.kind === 'TAHAP_PROPOSAL') {
    const p = rules.proposalProgress(m.proposalStage?.order ?? 0, stats?.orders.get(m.programId) || []);
    progress = { source: 'PROPOSAL', percent: p.percent, proposal_total: p.total, proposal_reached: p.reached };
    deadline = stats?.deadlines.get(`${m.programId}:${m.proposalStageMasterId}`) || null;
  } else {
    const p = rules.taskProgress(m.tasks || []);
    progress = { source: 'TODO', percent: p.percent, total: p.total, done: p.done, running: p.running };
    deadline = m.kind === 'TAHAP_PROGRAM' ? isoDate(m.stageSchedule?.plannedEnd) : isoDate(m.targetDate);
  }
  const late = rules.isLate({ deadline, percent: progress.percent, stageDone, today });
  const completedDates = (m.tasks || []).filter((t) => t.status === 'SELESAI' && t.completedAt).map((t) => toJakartaDate(t.completedAt)).sort();
  const coordinatorHere = isCustom && (a.isSystemAdmin || a.editableUnitIds.has(m.unitId));
  // Mengubah milestone custom: semua anggota tim (26 Nov 2026). Mengarsipkan tetap koordinator.
  const memberHere = isCustom && (coordinatorHere || a.memberUnitIds.has(m.unitId));
  const pencairanTahap = m.kind === 'TAHAP_PROPOSAL' ? pencairanTahapOf(m) : null;

  return {
    id: m.id,
    kind: m.kind,
    title: m.title,
    description: m.description || null,
    unit: m.unit ? { id: m.unit.id, name: m.unit.name } : null,
    program: m.program ? { id: m.program.id, name: m.program.name, direktorat: m.program.direktorat, sumber_dana: m.program.sumberDana } : null,
    stage: m.kind === 'TAHAP_PROGRAM' && m.stageSchedule
      ? {
          schedule_id: m.stageSchedule.id,
          name: stageNameOf(m),
          category: m.stageSchedule.stageMaster?.category || null,
          planned_end: isoDate(m.stageSchedule.plannedEnd),
          actual_start: isoDate(m.stageSchedule.actualStart),
          actual_end: isoDate(m.stageSchedule.actualEnd),
          is_custom: Boolean(m.stageSchedule.isCustom),
        }
      : null,
    proposal_stage: m.proposalStage ? { id: m.proposalStage.id, name: m.proposalStage.name, order: m.proposalStage.order } : null,
    pencairan_tahap: pencairanTahap,
    deadline,
    progress,
    stage_done: stageDone,
    is_late: late,
    days_late: late ? rules.daysLate(deadline, today) : 0,
    /** Tahap sudah selesai tetapi masih ada to-do terbuka (tahap tidak dibuka ulang otomatis). */
    reopened_note: stageDone && (m.tasks || []).some((t) => t.status !== 'SELESAI'),
    stage_completion_offer: rules.stageCompletionOffer({
      kind: m.kind, percent: progress.percent, stageDone, canWrite,
      lastCompletedDate: completedDates[completedDates.length - 1] || null, stageName: stageNameOf(m), milestoneId: m.id,
    }),
    sort_order: m.sortOrder,
    can: {
      edit: memberHere,
      archive: coordinatorHere,
      revise_deadline: m.kind === 'TAHAP_PROGRAM' && canWrite,
      complete_stage: m.kind === 'TAHAP_PROGRAM' && canWrite && !stageDone,
      assign: !isCustom && isEligibleCoordinator(a, m),
      update_proposal: m.kind === 'TAHAP_PROPOSAL' && canWrite,
      update_pencairan: Boolean(pencairanTahap) && canWrite,
    },
  };
}

/** Deskripsikan banyak milestone sekaligus (satu kueri statistik proposal). */
async function describeMany(milestones, a) {
  const programIds = [...new Set(milestones.filter((m) => m.kind === 'TAHAP_PROPOSAL').map((m) => m.programId))];
  const stats = await proposalStats(programIds);
  const today = todayJakarta();
  return milestones.map((m) => describe(m, a, stats, today));
}

async function getMilestone(id, a) {
  const m = await loadMilestone(id, a);
  return (await describeMany([m], a))[0];
}

/**
 * Dipanggil setelah status to-do berubah. Untuk milestone TAHAP_PROGRAM dan pengguna yang berhak mengubah
 * program: to-do pertama yang mulai dikerjakan mengisi actualStart tahap (bila kosong). Mengembalikan
 * tawaran konfirmasi tahap selesai bila progres mencapai 100.
 */
async function afterTaskStatusChange(milestoneId, newStatus, a) {
  const m = await prisma.milestone.findUnique({ where: { id: milestoneId }, include: milestoneInclude });
  if (!m || m.kind !== 'TAHAP_PROGRAM' || !m.stageSchedule || !m.program || m.program.archivedAt) {
    return { stage_started: false, stage_completion_offer: null };
  }
  const canWrite = rules.canWriteProgram(a, m.program.direktorat);
  let stageStarted = false;
  if (canWrite && ['BERJALAN', 'SELESAI'].includes(newStatus) && !m.stageSchedule.actualStart && !m.stageSchedule.actualEnd) {
    await adminService.updateProgramSchedule(m.programId, m.stageSchedule.id, { actualStart: todayJakarta(), revisedById: a.userId });
    await logActivity({
      actorId: a.userId, action: 'program.stage.start', entityType: 'ProgramStageSchedule', entityId: m.stageSchedule.id,
      direktorat: m.program.direktorat, programId: m.programId,
      summary: `memulai tahap "${stageNameOf(m)}" dari to-do`,
    });
    stageStarted = true;
    m.stageSchedule.actualStart = new Date();
  }
  const described = describe(m, a, null);
  return { stage_started: stageStarted, stage_completion_offer: described.stage_completion_offer };
}

/** Konfirmasi "Tandai tahap selesai": actualEnd = tanggal to-do terakhir selesai, lewat updateProgramSchedule. */
async function completeStage(id, a) {
  const m = await loadMilestone(id, a);
  if (m.kind !== 'TAHAP_PROGRAM' || !m.stageSchedule) throw fail('Hanya milestone tahap program yang bisa menandai tahap selesai.');
  if (!rules.canWriteProgram(a, m.program.direktorat)) throw fail('Anda tidak berwenang mengubah tahapan program ini.', 403);
  const d = describe(m, a, null);
  if (d.stage_done) throw fail('Tahap ini sudah selesai.', 409);
  if (!d.stage_completion_offer) throw fail('Tahap belum bisa ditandai selesai: semua to-do harus selesai.', 409);
  await adminService.updateProgramSchedule(m.programId, m.stageSchedule.id, {
    actualEnd: d.stage_completion_offer.actual_end,
    revisedById: a.userId,
  });
  await logActivity({
    actorId: a.userId, action: 'program.stage.complete', entityType: 'ProgramStageSchedule', entityId: m.stageSchedule.id,
    direktorat: m.program.direktorat, programId: m.programId,
    summary: `menandai tahap "${stageNameOf(m)}" selesai dari milestone`,
  });
  return getMilestone(id, a);
}

/** Ubah deadline milestone TAHAP_PROGRAM = revisi plannedEnd lewat updateProgramSchedule (alasan NCE wajib). */
async function reviseStageDeadline(id, a, { targetDate, reason }) {
  const m = await loadMilestone(id, a);
  if (m.kind !== 'TAHAP_PROGRAM' || !m.stageSchedule) throw fail('Deadline milestone ini tidak bisa diubah langsung.');
  if (!rules.canWriteProgram(a, m.program.direktorat)) throw fail('Anda tidak berwenang mengubah tahapan program ini.', 403);
  if (!targetDate) throw fail('Deadline baru wajib diisi.');
  await adminService.updateProgramSchedule(m.programId, m.stageSchedule.id, { plannedEnd: targetDate, reason, revisedById: a.userId });
  await logActivity({
    actorId: a.userId, action: 'program.stage.revise', entityType: 'ProgramStageSchedule', entityId: m.stageSchedule.id,
    direktorat: m.program.direktorat, programId: m.programId,
    summary: `merevisi deadline tahap "${stageNameOf(m)}" menjadi ${targetDate}`, metadata: { reason },
  });
  return getMilestone(id, a);
}

/**
 * Aturan Q4: proposal pertama masuk Kontrak Pendanaan (lewat upload Excel) mengisi actualStart tahap
 * Pelaksanaan Program bila masih kosong. Lewat updateProgramSchedule agar recomputeProgramState berjalan.
 */
async function onProposalsUploaded(programId, actorId) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true, direktorat: true, archivedAt: true, _count: { select: { proposals: { where: { archivedAt: null } } } } },
  });
  if (!program || program.archivedAt || program._count.proposals === 0) return false;
  const schedule = await prisma.programStageSchedule.findFirst({
    where: { programId, stageMaster: { category: 'Pelaksanaan' }, actualStart: null, actualEnd: null },
    include: { stageMaster: { select: { name: true } } },
  });
  if (!schedule) return false;
  await adminService.updateProgramSchedule(programId, schedule.id, { actualStart: todayJakarta(), revisedById: actorId });
  await logActivity({
    actorId, action: 'program.stage.start', entityType: 'ProgramStageSchedule', entityId: schedule.id,
    direktorat: program.direktorat, programId,
    summary: `memulai tahap "${schedule.stageMaster?.name}" karena proposal masuk Kontrak Pendanaan`,
  });
  return true;
}

/**
 * GET /api/programs/:id/milestones: info milestone per tahap untuk detail program (semua pembaca program).
 * Tautan ruang kerja hanya diisi bila pengguna boleh membuka ruang kerja direktorat itu.
 */
async function programMilestones(programId, a) {
  const program = await prisma.program.findFirst({ where: { id: String(programId), archivedAt: null }, select: { id: true, direktorat: true } });
  if (!program) throw fail('Program tidak ditemukan.', 404);
  const rows = await prisma.milestone.findMany({
    where: { programId: program.id, archivedAt: null },
    include: milestoneInclude,
    orderBy: [{ sortOrder: 'asc' }],
  });
  const tasks = await prisma.workTask.groupBy({
    by: ['milestoneId', 'status'],
    where: { milestoneId: { in: rows.map((m) => m.id) }, archivedAt: null },
    _count: true,
  });
  const unassigned = await prisma.workTask.groupBy({
    by: ['milestoneId'],
    where: { milestoneId: { in: rows.map((m) => m.id) }, archivedAt: null, unitId: null, status: { not: 'SELESAI' } },
    _count: true,
  });
  // Tim pengguna yang memegang to-do program ini: tim di direktorat pemilik atau tim Setditjen.
  const myTeam = a.memberships.find((m) => m.hasWorkspace && (m.direktoratCode === program.direktorat || a.mainUnit?.type === 'SEKRETARIAT'));
  const canOpenWorkspace = canViewProgramWorkspace(a, program.direktorat);
  const described = await describeMany(rows, a);
  return {
    workspace_link: myTeam
      ? `/ruang-kerja/tim/${myTeam.unitId}`
      : canOpenWorkspace && a.direktoratUnitIds?.[program.direktorat] ? `/ruang-kerja/unit/${a.direktoratUnitIds[program.direktorat]}` : null,
    milestones: described.map((m) => {
      const counts = tasks.filter((t) => t.milestoneId === m.id);
      const total = counts.reduce((n, t) => n + t._count, 0);
      return {
        id: m.id,
        kind: m.kind,
        title: m.title,
        schedule_id: m.stage?.schedule_id ?? null,
        proposal_stage_id: m.proposal_stage?.id ?? null,
        deadline: m.deadline,
        progress: m.progress,
        stage_done: m.stage_done,
        is_late: m.is_late,
        days_late: m.days_late,
        todo: {
          total,
          done: counts.filter((t) => t.status === 'SELESAI').reduce((n, t) => n + t._count, 0),
          unassigned: unassigned.find((u) => u.milestoneId === m.id)?._count ?? 0,
        },
      };
    }),
  };
}

module.exports = {
  programMilestones,
  milestoneInclude,
  canViewProgramWorkspace,
  canViewMilestone,
  loadMilestone,
  loadTeam,
  ruleMilestone,
  isEligibleCoordinator,
  proposalStats,
  describe,
  describeMany,
  getMilestone,
  afterTaskStatusChange,
  completeStage,
  reviseStageDeadline,
  onProposalsUploaded,
};
