// File: admin.controller.js
const path = require('path');
const adminService = require('./admin.services');
const { removeUploadedFile } = require('../../middlewares/upload.middleware');

// a. BUAT PROGRAM BARU
async function createProgram(req, res) {
  try {
    const program = await adminService.createProgram(req.body, req.user);
    res.status(201).json({ message: 'Program berhasil dibuat', data: program });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

async function archiveProposal(req, res) {
  try {
    const result = await adminService.archiveProposal(req.params.proposalId, req.user.userId);
    res.status(200).json({ message: 'Proposal berhasil diarsipkan', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

async function archiveProposals(req, res) {
  try {
    const result = await adminService.archiveProposals(req.body?.proposalIds, req.user.userId);
    res.status(200).json({
      message: 'Proposal berhasil diarsipkan',
      data: result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

// a2. EDIT DETAIL PROGRAM
async function updateProgram(req, res) {
  try {
    const program = await adminService.updateProgram(req.params.programId, req.body, req.user);
    res.status(200).json({ message: 'Detail program berhasil diperbarui', data: program });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

async function archiveProgram(req, res) {
  try {
    const result = await adminService.archiveProgram(req.params.programId, req.user.userId, req.user);
    res.status(200).json({ message: 'Program berhasil diarsipkan', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

// b. UPLOAD DAFTAR PROPOSAL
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
    res.status(200).json({ message: 'Upload proposal berhasil', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

// c. UPDATE BERKALA PROGRAM
async function updateProgramStageRealisasi(req, res) {
  try {
    const { programId, stageMasterId } = req.params;
    const result = await adminService.updateProgramStageRealisasi(programId, stageMasterId, req.body);
    res.status(200).json({ message: 'Realisasi tahap program berhasil diupdate', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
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
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
  }
}

// d. DOKUMEN PROGRAM (RAB, Juknis, KAK)
async function upsertProgramDocument(req, res) {
  try {
    const { programId, type } = req.params;
    const result = await adminService.upsertProgramDocument(programId, type, req.body);
    res.status(200).json({ message: `Dokumen ${type} berhasil diupdate`, data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
  }
}

// e. PROPOSAL STAGES & JADWAL
async function updateProposalStage(req, res) {
  try {
    const { proposalId } = req.params;
    const { newStageMasterId } = req.body;
    const movedById = req.user.userId;

    const result = await adminService.updateProposalStage(proposalId, newStageMasterId, movedById);
    res.status(200).json({ message: 'Tahap proposal berhasil dipindah', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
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
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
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
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
  }
}

// Mencatat realisasi (actualStart / actualEnd) tahap proposal
async function updateProposalStageRealisasi(req, res) {
  try {
    const { proposalId, stageMasterId } = req.params;
    const result = await adminService.updateProposalStageRealisasi(proposalId, stageMasterId, req.body);
    res.status(200).json({ message: 'Realisasi tahap proposal berhasil diupdate', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
  }
}

// f. PENCAIRAN
async function updatePencairan(req, res) {
  try {
    const { proposalId, tahap } = req.params;
    const updatedById = req.user.userId;

    const result = await adminService.updatePencairan(proposalId, tahap, { ...req.body, updatedById });
    res.status(200).json({ message: 'Status pencairan berhasil diupdate', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message });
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
  } catch (error) {
    const statusCode = error.statusCode || 500;

    res.status(statusCode).json({
      message: error.message || 'Terjadi kesalahan internal',
    });
  }
}

async function addCustomProgramStage(req, res) {
  try {
    const { programId } = req.params;
    const result = await adminService.addCustomProgramStage(programId, req.body);
    res.status(201).json({ message: 'Tahapan kustom berhasil ditambahkan', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

async function deleteCustomProgramStage(req, res) {
  try {
    const { programId, stageScheduleId } = req.params;
    const result = await adminService.deleteCustomProgramStage(programId, stageScheduleId);
    res.status(200).json({ message: result.message || 'Tahapan kustom berhasil dihapus' });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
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
  } catch (error) {
    if (req.file) removeUploadedFile(`/uploads/${req.file.filename}`);
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

async function deleteStageDocument(req, res) {
  try {
    const { programId, stageId } = req.params;
    const result = await adminService.deleteStageDocument(programId, stageId);
    removeUploadedFile(result.removedUrl);
    res.status(200).json({ message: 'Berkas tahapan berhasil dihapus' });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

async function updateProgramSchedule(req, res) {
  try {
    const { programId, scheduleId } = req.params;
    const { plannedEnd, actualEnd, reason } = req.body || {};
    const result = await adminService.updateProgramSchedule(programId, scheduleId, {
      plannedEnd,
      actualEnd,
      reason,
      revisedById: req.user.userId,
    });
    res.status(200).json({ message: 'Jadwal tahapan berhasil diperbarui', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

async function getStageMasters(req, res) {
  try {
    const result = await adminService.getStageMasters(req.query.scope);
    res.status(200).json({ data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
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
  updatePencairan
};