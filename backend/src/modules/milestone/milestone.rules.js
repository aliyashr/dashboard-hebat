// File: milestone.rules.js
// Aturan murni engine milestone (redesign-milestone.md bagian 5). Tanpa akses database agar mudah diuji.
const { ALL, scopeIncludes } = require('../access/access.services');

const TASK_STATUSES = ['BELUM_MULAI', 'BERJALAN', 'SELESAI'];
/** Bobot progres to-do: BELUM 0, BERJALAN 50, SELESAI 100. */
const TASK_SCORE = { BELUM_MULAI: 0, BERJALAN: 50, SELESAI: 100 };
const PROGRAM_KINDS = ['TAHAP_PROGRAM', 'TAHAP_PROPOSAL'];

const isProgramKind = (kind) => PROGRAM_KINDS.includes(kind);

/** Progres dari to-do aktif (rata-rata bobot). Tanpa to-do aktif = 0. */
function taskProgress(tasks = []) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'SELESAI').length;
  const running = tasks.filter((t) => t.status === 'BERJALAN').length;
  const percent = total ? Math.round(tasks.reduce((sum, t) => sum + (TASK_SCORE[t.status] ?? 0), 0) / total) : 0;
  return { total, done, running, percent };
}

/**
 * Progres TAHAP_PROPOSAL: persentase proposal aktif yang tahapnya sudah mencapai atau melewati tahap milestone.
 * @param {number} stageOrder         order tahap milestone (16 sampai 21)
 * @param {number[]} proposalOrders   order tahap saat ini setiap proposal aktif program itu
 */
function proposalProgress(stageOrder, proposalOrders = []) {
  const total = proposalOrders.length;
  const reached = proposalOrders.filter((order) => order >= stageOrder).length;
  return { total, reached, percent: total ? Math.round((reached * 100) / total) : 0 };
}

/**
 * Milestone terlambat: deadline sudah lewat (hari ini > deadline, sama dengan definisi overdue tahap lama),
 * progres < 100, dan tahapnya belum selesai.
 */
function isLate({ deadline, percent, stageDone = false, today }) {
  if (!deadline || stageDone) return false;
  return percent < 100 && today > deadline;
}

/** Selisih hari (deadline sampai hari ini) untuk tanggal ISO YYYY-MM-DD. Positif = terlambat. */
function daysLate(deadline, today) {
  if (!deadline) return 0;
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${deadline}T00:00:00Z`)) / 86400000);
}

/** Pengguna boleh memicu perubahan tahap / proposal / pencairan program direktorat ini. */
function canWriteProgram(access, direktorat) {
  if (!access) return false;
  return access.programWriteScope === ALL || scopeIncludes(access.programWriteScope, direktorat);
}

/**
 * Tim yang boleh memegang to-do sebuah milestone.
 * - Milestone program direktorat D: tim di bawah unit utama D atau tim Setditjen. Lintas direktorat ditolak.
 * - Milestone CUSTOM: hanya tim pemilik milestone.
 * @param {object} milestone { kind, unitId, direktorat }
 * @param {object} team      { id, mainUnitType, mainDirektoratCode }
 */
function teamEligible(milestone, team) {
  if (!team) return false;
  if (milestone.kind === 'CUSTOM') return team.id === milestone.unitId;
  if (team.mainUnitType === 'SEKRETARIAT') return true;
  return Boolean(milestone.direktorat) && team.mainDirektoratCode === milestone.direktorat;
}

/** Peringatan deadline to-do melewati deadline milestone (diizinkan, hanya peringatan). */
function dueDateWarnings(dueDate, milestoneDeadline) {
  if (dueDate && milestoneDeadline && dueDate > milestoneDeadline) {
    return [`Deadline to-do (${dueDate}) melewati deadline milestone (${milestoneDeadline}).`];
  }
  return [];
}

/**
 * Tawaran "Tandai tahap selesai?": hanya milestone TAHAP_PROGRAM, progres 100, tahap belum selesai,
 * dan pengguna berhak mengubah program. Tanggal selesai = tanggal to-do terakhir diselesaikan.
 */
function stageCompletionOffer({ kind, percent, stageDone, canWrite, lastCompletedDate, stageName, milestoneId }) {
  if (kind !== 'TAHAP_PROGRAM' || stageDone || !canWrite || percent < 100 || !lastCompletedDate) return null;
  return { milestone_id: milestoneId, stage_name: stageName, actual_end: lastCompletedDate };
}

module.exports = {
  TASK_STATUSES,
  TASK_SCORE,
  PROGRAM_KINDS,
  isProgramKind,
  taskProgress,
  proposalProgress,
  isLate,
  daysLate,
  canWriteProgram,
  teamEligible,
  dueDateWarnings,
  stageCompletionOffer,
};
