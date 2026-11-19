// File: admin.controller.js
// Respons (status & body) TIDAK berubah dibanding sebelum Tahap 0.
// Tambahan Tahap 0 (ARSITEKTUR.md 4.4):
//   - actor untuk service dibentuk dari permission (toServiceActor), sehingga service lama yang
//     memeriksa actor.role === 'OPERATOR' tetap berperilaku sama untuk akun lama;
//   - validasi direktorat program (hanya DPPM/DHK/DBTPP dan harus di dalam cakupan pengguna);
//   - ActivityLog dicatat setelah aksi berhasil (tidak memengaruhi respons).
const path = require('path');
const prisma = require('../../config/prisma');
const adminService = require('./admin.services');
const milestoneService = require('../milestone/milestone.services');
const { removeUploadedFile } = require('../../middlewares/upload.middleware');
const { toServiceActor, permissionScope, DIREKTORATS } = require('../../middlewares/access.middleware');
const { scopeIncludes } = require('../access/access.services');
const { logActivity } = require('../../lib/activityLog');

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------
function sendError(res, error, fallback = 'Terjadi kesalahan internal') {
  const statusCode = error.statusCode || 500;
  res.status(statusCode).json({ message: error.message || fallback });
}

function sendErrorNoFallback(res, error) {
  const statusCode = error.statusCode || 500;
  res.status(statusCode).json({ message: error.message });
}

/**
 * Validasi `direktorat` di body (buat/edit program).
 * - Actor satu direktorat (OPERATOR lama): tidak dicek di sini; service lama memaksa/menolak (perilaku identik).
 * - Selain itu: hanya DPPM/DHK/DBTPP (keputusan 4, ARSITEKTUR Q15) dan harus di dalam cakupan PROGRAM_MANAGE.
 * Mengembalikan objek error { status, message } atau null.
 */
function checkBodyDirektorat(req) {
  const raw = req.body?.direktorat;
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const actor = toServiceActor(req, 'PROGRAM_MANAGE');
  if (actor.role === 'OPERATOR') return null;
  const upper = String(raw).trim().toUpperCase();
  if (!DIREKTORATS.includes(upper)) {
    return { status: 400, message: 'Direktorat program harus salah satu dari DPPM, DHK, atau DBTPP.' };
  }
  if (!scopeIncludes(permissionScope(req.access, 'PROGRAM_MANAGE'), upper)) {
    return { status: 403, message: 'Anda tidak memiliki izin mengelola program di direktorat tersebut.' };
  }
  req.body.direktorat = upper;
  return null;
}

function actorId(req) {
  return req.user?.userId || req.user?.id || null;
}

async function programContext(programId) {
  if (!programId) return null;
  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true, name: true, direktorat: true },
  });
  return program;
}

async function proposalContext(proposalId) {
  if (!proposalId) return null;
  return prisma.proposal.findUnique({
    where: { id: proposalId },
    select: { id: true, judulRiset: true, programId: true, program: { select: { name: true, direktorat: true } } },
  });
}

/** Catat aktivitas setelah respons terkirim; builder boleh async dan boleh mengembalikan null. */
function logAfter(builder) {
  setImmediate(async () => {
    try {
      const entry = await builder();
      if (entry) await logActivity(entry);
    } catch (error) {
      console.error('[activityLog] gagal menyusun log:', error.message);
    }
  });
}

function programLog(req, programId, action, summaryFn, extra = {}) {
  logAfter(async () => {
    const program = await programContext(programId);
    if (!program) return null;
    return {
      actorId: actorId(req),
      action,
      entityType: extra.entityType || 'Program',
      entityId: extra.entityId || program.id,
      programId: program.id,
      direktorat: program.direktorat,
      summary: summaryFn(program),
      metadata: extra.metadata,
    };
  });
}

function proposalLog(req, proposalId, action, summaryFn, metadata) {
  logAfter(async () => {
    const proposal = await proposalContext(proposalId);
    if (!proposal) return null;
    return {
      actorId: actorId(req),
      action,
      entityType: 'Proposal',
      entityId: proposal.id,
      programId: proposal.programId,
      direktorat: proposal.program?.direktorat,
      summary: summaryFn(proposal),
      metadata,
    };
  });
}

/** Log ringkas untuk aksi massal: satu baris per program. */
function bulkProposalLog(req, proposalIds, action, summaryFn, metadata) {
  logAfter(async () => {
    const rows = await prisma.proposal.findMany({
      where: { id: { in: proposalIds.map(String) } },
      select: { programId: true, program: { select: { name: true, direktorat: true } } },
    });
    const byProgram = new Map();
    for (const row of rows) {
      const current = byProgram.get(row.programId) || { program: row.program, count: 0 };
      current.count += 1;
      byProgram.set(row.programId, current);
    }
    for (const [programId, { program, count }] of byProgram) {
      await logActivity({
        actorId: actorId(req),
        action,
        entityType: 'Program',
        entityId: programId,
        programId,
        direktorat: program?.direktorat,
        summary: summaryFn(count, program),
        metadata,
      });
    }
    return null;
  });
}

// ---------------------------------------------------------------------------
// a. PROGRAM
// ---------------------------------------------------------------------------
async function createProgram(req, res) {
  try {
    const invalid = checkBodyDirektorat(req);
    if (invalid) return res.status(invalid.status).json({ message: invalid.message });
    const program = await adminService.createProgram(req.body, toServiceActor(req, 'PROGRAM_MANAGE'));
    res.status(201).json({ message: 'Program berhasil dibuat', data: program });
    programLog(req, program.id, 'program.create', (p) => `membuat program "${p.name}"`);
  } catch (error) {
    sendError(res, error);
  }
}

async function updateProgram(req, res) {
  try {
    const invalid = checkBodyDirektorat(req);
    if (invalid) return res.status(invalid.status).json({ message: invalid.message });
    const program = await adminService.updateProgram(req.params.programId, req.body, toServiceActor(req, 'PROGRAM_MANAGE'));
    res.status(200).json({ message: 'Detail program berhasil diperbarui', data: program });
    programLog(req, req.params.programId, 'program.update', (p) => `mengubah detail program "${p.name}"`, {
      metadata: { fields: Object.keys(req.body || {}) },
    });
  } catch (error) {
    sendError(res, error);
  }
}

async function archiveProgram(req, res) {
  try {
    const result = await adminService.archiveProgram(req.params.programId, req.user.userId, toServiceActor(req, 'PROGRAM_MANAGE'));
    res.status(200).json({ message: 'Program berhasil diarsipkan', data: result });
    programLog(req, req.params.programId, 'program.archive', (p) => `mengarsipkan program "${p.name}"`);
  } catch (error) {
    sendError(res, error);
  }
}

// ---------------------------------------------------------------------------
// a3. PROPOSAL: ARSIP
// ---------------------------------------------------------------------------
async function archiveProposal(req, res) {
  try {
    const result = await adminService.archiveProposal(req.params.proposalId, req.user.userId);
    res.status(200).json({ message: 'Proposal berhasil diarsipkan', data: result });
    proposalLog(req, req.params.proposalId, 'proposal.archive', (p) => `mengarsipkan proposal "${p.judulRiset}"`);
  } catch (error) {
    sendError(res, error);
  }
}

async function archiveProposals(req, res) {
  try {
    const result = await adminService.archiveProposals(req.body?.proposalIds, req.user.userId);
    res.status(200).json({
      message: 'Proposal berhasil diarsipkan',
      data: result,
    });
    bulkProposalLog(req, req.body.proposalIds, 'proposal.archive.bulk', (count, program) =>
      `mengarsipkan ${count} proposal di program "${program?.name || '-'}"`,
    );
  } catch (error) {
    sendError(res, error);
  }
}

// ---------------------------------------------------------------------------
// b. UPLOAD DAFTAR PROPOSAL
// ---------------------------------------------------------------------------
async function uploadProposals(req, res) {
  try {
    const { programId } = req.params;
    const fileBuffer = req.file?.buffer;
    const filename = req.file?.originalname || 'upload.xlsx'; // Mengambil nama asli file
    const uploadedById = req.user.userId; // Mengambil ID admin yang upload

    if (!fileBuffer) {
      return res.status(400).json({ message: 'File Excel tidak ditemukan' });
    }

    // Meneruskan filename dan uploadedById ke services
    const result = await adminService.uploadProposals(programId, fileBuffer, { filename, uploadedById });
    // Keputusan Q4: proposal pertama masuk Kontrak Pendanaan memulai tahap Pelaksanaan Program (bila kosong).
    if (result?.jumlahDiimpor > 0) {
      try {
        await milestoneService.onProposalsUploaded(programId, uploadedById);
      } catch (hookError) {
        console.error('[milestone] gagal memulai tahap Pelaksanaan:', hookError.message);
      }
    }
    res.status(200).json({ message: 'Upload proposal berhasil', data: result });
    programLog(req, programId, 'proposal.upload', (p) => `mengunggah ${result.jumlahDiimpor} proposal ke program "${p.name}"`, {
      metadata: { importId: result.importId, berhasil: result.jumlahDiimpor, gagal: result.jumlahGagal, filename },
    });
  } catch (error) {
    sendError(res, error);
  }
}

// ---------------------------------------------------------------------------
// c. UPDATE BERKALA PROGRAM
// ---------------------------------------------------------------------------
async function updateProgramStageRealisasi(req, res) {
  try {
    const { programId, stageMasterId } = req.params;
    const result = await adminService.updateProgramStageRealisasi(programId, stageMasterId, req.body);
    res.status(200).json({ message: 'Realisasi tahap program berhasil diupdate', data: result });
    programLog(req, programId, 'program.stage.realisasi', (p) => `memperbarui realisasi tahap program "${p.name}"`, {
      entityType: 'ProgramStageSchedule',
      entityId: result?.id,
    });
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

async function reviseDeadline(req, res) {
  try {
    const { programId, stageMasterId } = req.params;
    const revisedById = req.user.userId;

    const result = await adminService.reviseDeadline(programId, stageMasterId, {
      ...req.body,
      revisedById,
    });
    res.status(200).json({ message: 'Deadline program berhasil direvisi (NCE)', data: result });
    programLog(req, programId, 'program.stage.revise', (p) => `merevisi target tahap program "${p.name}" (NCE)`, {
      entityType: 'ProgramStageSchedule',
      entityId: result?.id,
      metadata: { reason: req.body?.reason },
    });
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

// d. DOKUMEN PROGRAM (RAB, Juknis, KAK)
async function upsertProgramDocument(req, res) {
  try {
    const { programId, type } = req.params;
    const result = await adminService.upsertProgramDocument(programId, type, req.body);
    res.status(200).json({ message: `Dokumen ${type} berhasil diupdate`, data: result });
    programLog(req, programId, 'program.document.update', (p) => `memperbarui dokumen ${type} program "${p.name}"`);
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

// ---------------------------------------------------------------------------
// e. PROPOSAL STAGES & JADWAL
// ---------------------------------------------------------------------------
async function updateProposalStage(req, res) {
  try {
    const { proposalId } = req.params;
    const { newStageMasterId } = req.body;
    const movedById = req.user.userId;

    const result = await adminService.updateProposalStage(proposalId, newStageMasterId, movedById);
    res.status(200).json({ message: 'Tahap proposal berhasil dipindah', data: result });
    proposalLog(req, proposalId, 'proposal.stage', (p) => `memindahkan tahap proposal "${p.judulRiset}"`, {
      newStageMasterId,
    });
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

async function bulkUpdateProposalStage(req, res) {
  try {
    const { proposalIds, newStageMasterId } = req.body;
    const movedById = req.user.userId;

    if (!Array.isArray(proposalIds) || proposalIds.length === 0) {
      return res.status(400).json({ message: 'proposalIds harus berupa array dan tidak boleh kosong' });
    }

    const result = await adminService.bulkUpdateProposalStage(proposalIds, newStageMasterId, movedById);
    res.status(200).json({ message: 'Bulk update tahap proposal berhasil', data: result });
    bulkProposalLog(req, proposalIds, 'proposal.stage.bulk', (count, program) =>
      `memindahkan ${count} proposal di program "${program?.name || '-'}" ke tahap baru`, { newStageMasterId },
    );
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

// Menetapkan atau merevisi deadline (NCE) untuk tahap proposal tertentu
async function setProposalStageSchedule(req, res) {
  try {
    const { proposalId, stageMasterId } = req.params;
    const revisedById = req.user.userId;

    const result = await adminService.setProposalStageSchedule(proposalId, stageMasterId, {
      ...req.body,
      revisedById,
    });
    res.status(200).json({ message: 'Jadwal tahap proposal berhasil diatur', data: result });
    proposalLog(req, proposalId, 'proposal.schedule', (p) => `mengatur jadwal tahap proposal "${p.judulRiset}"`);
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

// Mencatat realisasi (actualStart / actualEnd) tahap proposal
async function updateProposalStageRealisasi(req, res) {
  try {
    const { proposalId, stageMasterId } = req.params;
    const result = await adminService.updateProposalStageRealisasi(proposalId, stageMasterId, req.body);
    res.status(200).json({ message: 'Realisasi tahap proposal berhasil diupdate', data: result });
    proposalLog(req, proposalId, 'proposal.realisasi', (p) => `memperbarui realisasi tahap proposal "${p.judulRiset}"`);
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

// ---------------------------------------------------------------------------
// f. PENCAIRAN
// ---------------------------------------------------------------------------
async function updatePencairan(req, res) {
  try {
    const { proposalId, tahap } = req.params;
    const updatedById = req.user.userId;

    const result = await adminService.updatePencairan(proposalId, tahap, { ...req.body, updatedById });
    res.status(200).json({ message: 'Status pencairan berhasil diupdate', data: result });
    logAfter(async () => {
      const proposal = await proposalContext(proposalId);
      if (!proposal) return null;
      return {
        actorId: actorId(req),
        action: 'pencairan.update',
        entityType: 'Pencairan',
        entityId: result.id,
        programId: proposal.programId,
        direktorat: proposal.program?.direktorat,
        summary: `mengubah status pencairan ${tahap.replace('_', ' ')} proposal "${proposal.judulRiset}" menjadi ${result.status}`,
        metadata: { proposalId, tahap, status: result.status },
      };
    });
  } catch (error) {
    sendErrorNoFallback(res, error);
  }
}

async function updateProgramStage(req, res) {
  try {
    const { programId } = req.params;
    const { stageMasterId, enteredAt } = req.body;
    const movedById = req.user.userId;

    if (!stageMasterId) {
      return res.status(400).json({
        message: 'stageMasterId wajib diisi',
      });
    }

    const result = await adminService.updateProgramStage(
      programId,
      stageMasterId,
      movedById,
      enteredAt
    );

    res.status(200).json({
      message: 'Tahap program berhasil diupdate',
      data: result,
    });
    programLog(req, programId, 'program.stage.move', (p) => `memindahkan tahap aktif program "${p.name}"`);
  } catch (error) {
    sendError(res, error);
  }
}

async function addCustomProgramStage(req, res) {
  try {
    const { programId } = req.params;
    const result = await adminService.addCustomProgramStage(programId, req.body);
    res.status(201).json({ message: 'Tahapan kustom berhasil ditambahkan', data: result });
    programLog(req, programId, 'program.stage.custom.add', (p) => `menambah tahapan "${req.body?.name || 'kustom'}" di program "${p.name}"`, {
      entityType: 'ProgramStageSchedule',
      entityId: result?.id,
    });
  } catch (error) {
    sendError(res, error);
  }
}

async function deleteCustomProgramStage(req, res) {
  try {
    const { programId, stageScheduleId } = req.params;
    const result = await adminService.deleteCustomProgramStage(programId, stageScheduleId);
    res.status(200).json({ message: result.message || 'Tahapan kustom berhasil dihapus' });
    programLog(req, programId, 'program.stage.custom.delete', (p) => `menghapus tahapan kustom di program "${p.name}"`, {
      entityType: 'ProgramStageSchedule',
      entityId: stageScheduleId,
    });
  } catch (error) {
    sendError(res, error);
  }
}

async function uploadStageDocument(req, res) {
  try {
    const { programId, stageId } = req.params;
    if (!req.file) {
      return res.status(400).json({ message: 'Berkas wajib disertakan' });
    }

    const fileName = path.basename(req.file.originalname || 'dokumen');
    const fileUrl = `/uploads/${req.file.filename}`;

    const result = await adminService.uploadStageDocument(programId, stageId, { fileName, fileUrl });
    if (result.previousUrl) removeUploadedFile(result.previousUrl);
    res.status(200).json({ message: 'Berkas tahapan program berhasil diunggah', data: result });
    programLog(req, programId, 'program.document.upload', (p) => `mengunggah dokumen "${fileName}" di program "${p.name}"`, {
      entityType: 'ProgramStageSchedule',
      entityId: stageId,
    });
  } catch (error) {
    if (req.file) removeUploadedFile(`/uploads/${req.file.filename}`);
    sendError(res, error);
  }
}

async function deleteStageDocument(req, res) {
  try {
    const { programId, stageId } = req.params;
    const result = await adminService.deleteStageDocument(programId, stageId);
    removeUploadedFile(result.removedUrl);
    res.status(200).json({ message: 'Berkas tahapan berhasil dihapus' });
    programLog(req, programId, 'program.document.delete', (p) => `menghapus dokumen tahapan di program "${p.name}"`, {
      entityType: 'ProgramStageSchedule',
      entityId: stageId,
    });
  } catch (error) {
    sendError(res, error);
  }
}

async function updateProgramSchedule(req, res) {
  try {
    const { programId, scheduleId } = req.params;
    const { plannedEnd, actualStart, actualEnd, reason } = req.body || {};
    const result = await adminService.updateProgramSchedule(programId, scheduleId, {
      plannedEnd,
      actualStart,
      actualEnd,
      reason,
      revisedById: req.user.userId,
    });
    res.status(200).json({ message: 'Jadwal tahapan berhasil diperbarui', data: result });
    programLog(req, programId, 'program.schedule.update', (p) => `memperbarui jadwal tahapan program "${p.name}"`, {
      entityType: 'ProgramStageSchedule',
      entityId: scheduleId,
      metadata: {
        fields: ['plannedEnd', 'actualStart', 'actualEnd'].filter((k) => req.body?.[k] !== undefined),
        reason: reason || undefined,
      },
    });
  } catch (error) {
    sendError(res, error);
  }
}

async function getStageMasters(req, res) {
  try {
    const result = await adminService.getStageMasters(req.query.scope);
    res.status(200).json({ data: result });
  } catch (error) {
    sendError(res, error);
  }
}

module.exports = {
  getStageMasters,
  updateProgramSchedule,
  deleteStageDocument,
  createProgram,
  updateProgram,
  archiveProgram,
  archiveProposal,
  archiveProposals,
  uploadProposals,
  updateProgramStage,
  updateProgramStageRealisasi,
  reviseDeadline,
  addCustomProgramStage,
  deleteCustomProgramStage,
  uploadStageDocument,
  upsertProgramDocument,
  updateProposalStage,
  bulkUpdateProposalStage,
  setProposalStageSchedule,
  updateProposalStageRealisasi,
  updatePencairan,
};
