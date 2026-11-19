// File: milestone.sync.js
// Pembentukan dan pengarsipan milestone program (redesign-milestone.md bagian 3 dan 5).
// Semua fungsi menerima `tx` (Prisma client atau transaksi) agar bisa dipanggil di transaksi yang sama
// dengan service program yang sudah ada. Idempoten: aman dipanggil berulang.

/** Kategori tahap akhir program; tahap ini tidak mendapat to-do otomatis (diisi maybeMarkProgramSelesai). */
const FINAL_STAGE_CATEGORY = 'Selesai';

const stageName = (schedule) => schedule.stageMaster?.name || schedule.customName || 'Tahapan Tambahan';
const stageOrder = (schedule) => schedule.stageMaster?.order ?? schedule.customOrder ?? 99;
const stageCategory = (schedule) => schedule.stageMaster?.category || schedule.customCategory || '';

/** Status awal to-do otomatis mengikuti realisasi tahap (keputusan Q8). */
function initialTaskStatus(schedule) {
  if (schedule.actualEnd) return { status: 'SELESAI', completedAt: schedule.actualEnd };
  if (schedule.actualStart) return { status: 'BERJALAN', completedAt: null };
  return { status: 'BELUM_MULAI', completedAt: null };
}

/** Buat milestone TAHAP_PROGRAM (+ to-do otomatis) untuk satu jadwal tahap bila belum ada. */
async function ensureStageMilestone(tx, schedule) {
  const existing = await tx.milestone.findUnique({ where: { stageScheduleId: schedule.id }, select: { id: true } });
  if (existing) return { created: false, milestoneId: existing.id };

  const milestone = await tx.milestone.create({
    data: {
      kind: 'TAHAP_PROGRAM',
      programId: schedule.programId,
      stageScheduleId: schedule.id,
      title: stageName(schedule),
      sortOrder: stageOrder(schedule),
    },
    select: { id: true },
  });

  if (stageCategory(schedule) !== FINAL_STAGE_CATEGORY) {
    await tx.workTask.create({
      data: {
        milestoneId: milestone.id,
        title: stageName(schedule),
        followsStage: true,
        ...initialTaskStatus(schedule),
      },
    });
  }
  return { created: true, milestoneId: milestone.id };
}

/**
 * Pastikan program aktif punya milestone TAHAP_PROGRAM untuk setiap tahap dan enam TAHAP_PROPOSAL.
 * Program terarsip dilewati. Mengembalikan jumlah milestone yang dibuat.
 */
async function ensureProgramMilestones(tx, programId) {
  const program = await tx.program.findUnique({
    where: { id: programId },
    select: { id: true, archivedAt: true, stageSchedules: { include: { stageMaster: true } } },
  });
  if (!program || program.archivedAt) return 0;

  let created = 0;
  for (const schedule of program.stageSchedules) {
    if ((await ensureStageMilestone(tx, schedule)).created) created += 1;
  }

  const proposalStages = await tx.stageMaster.findMany({ where: { scope: 'PROPOSAL' }, orderBy: { order: 'asc' } });
  const existing = await tx.milestone.findMany({
    where: { programId, kind: 'TAHAP_PROPOSAL', archivedAt: null },
    select: { proposalStageMasterId: true },
  });
  const have = new Set(existing.map((m) => m.proposalStageMasterId));
  for (const stage of proposalStages) {
    if (have.has(stage.id)) continue;
    await tx.milestone.create({
      data: {
        kind: 'TAHAP_PROPOSAL',
        programId,
        proposalStageMasterId: stage.id,
        title: stage.name,
        sortOrder: 100 + stage.order,
      },
    });
    created += 1;
  }
  return created;
}

/** Arsipkan milestone dan to-do aktif sesuai filter milestone. */
async function archiveMilestonesWhere(tx, where, archivedById = null) {
  const milestones = await tx.milestone.findMany({ where: { ...where, archivedAt: null }, select: { id: true } });
  if (milestones.length === 0) return 0;
  const ids = milestones.map((m) => m.id);
  const archivedAt = new Date();
  await tx.workTask.updateMany({
    where: { milestoneId: { in: ids }, archivedAt: null },
    data: { archivedAt, archivedById },
  });
  await tx.milestone.updateMany({ where: { id: { in: ids } }, data: { archivedAt, archivedById } });
  return ids.length;
}

/** Program diarsipkan: semua milestone program dan to-do-nya ikut diarsipkan. */
function archiveProgramMilestones(tx, programId, archivedById = null) {
  return archiveMilestonesWhere(tx, { programId }, archivedById);
}

/** Tahap custom dihapus: milestone tahap itu diarsipkan sebelum baris jadwal dihapus. */
function archiveStageMilestone(tx, stageScheduleId, archivedById = null) {
  return archiveMilestonesWhere(tx, { stageScheduleId }, archivedById);
}

module.exports = {
  FINAL_STAGE_CATEGORY,
  ensureStageMilestone,
  ensureProgramMilestones,
  archiveProgramMilestones,
  archiveStageMilestone,
};
