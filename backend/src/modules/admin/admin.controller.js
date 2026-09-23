// File: admin.controller.js
const adminService = require('./admin.services');

// a. BUAT PROGRAM BARU
async function createProgram(req, res) {
  try {
    const program = await adminService.createProgram(req.body);
    res.status(201).json({ message: 'Program berhasil dibuat', data: program });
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
    const fileName = req.file?.originalname || req.body?.fileName;
    const fileUrl = req.body?.fileUrl || (req.file ? `/uploads/${req.file.originalname}` : undefined);

    if (!fileName) {
      return res.status(400).json({ message: 'Berkas atau nama berkas wajib disertakan' });
    }

    const result = await adminService.uploadStageDocument(programId, stageId, { fileName, fileUrl });
    res.status(200).json({ message: 'Berkas tahapan program berhasil diunggah', data: result });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Terjadi kesalahan internal' });
  }
}

module.exports = {
  createProgram,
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