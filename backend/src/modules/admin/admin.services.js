// File: admin.service.js
const XLSX = require('xlsx');
const prisma = require('../../config/prisma');; // Sesuaikan path ini dengan letak file prisma.js kamu

function notFound(msg) {
  const err = new Error(msg);
  err.statusCode = 404;
  return err;
}
function badRequest(msg) {
  const err = new Error(msg);
  err.statusCode = 400;
  return err;
}

// ----------------------------------------------------------------------------
// a. BUAT PROGRAM BARU
// ----------------------------------------------------------------------------
async function createProgram({
  name,
  direktorat,
  sumberDana,
  tahunAnggaran,
  scheduleMode,
  startDate,
  stages,
}) {
  const stageMasters = await prisma.stageMaster.findMany({ orderBy: { order: 'asc' } });
  if (stageMasters.length === 0) {
    throw badRequest('Master 19 tahap belum di-seed. Jalankan prisma:seed terlebih dahulu.');
  }

  const scheduleData = buildStageSchedules({ scheduleMode, startDate, stages, stageMasters });

  return prisma.$transaction(async (tx) => {
    const program = await tx.program.create({
      data: { name, direktorat, sumberDana, tahunAnggaran, fase: 'PERUMUSAN' },
    });

    await tx.programStageSchedule.createMany({
      data: scheduleData.map((s) => ({ ...s, programId: program.id })),
    });

    return tx.program.findUnique({
      where: { id: program.id },
      include: { stageSchedules: { include: { stageMaster: true } } },
    });
  });
}

function buildStageSchedules({ scheduleMode, startDate, stages, stageMasters }) {
  const stageMasterByOrder = new Map(stageMasters.map((sm) => [sm.order, sm]));

  if (scheduleMode === 'MANUAL') {
    return stages.map((s) => {
      const sm = stageMasterByOrder.get(s.stageOrder);
      if (!sm) throw badRequest(`Tahap dengan order ${s.stageOrder} tidak ditemukan.`);
      return {
        stageMasterId: sm.id,
        plannedStart: new Date(s.plannedStart),
        plannedEnd: new Date(s.plannedEnd),
      };
    });
  }

  if (scheduleMode === 'DURASI') {
    if (!startDate) throw badRequest('startDate wajib diisi untuk mode DURASI.');
    let cursor = new Date(startDate);
    return stages
      .sort((a, b) => a.stageOrder - b.stageOrder)
      .map((s) => {
        const sm = stageMasterByOrder.get(s.stageOrder);
        if (!sm) throw badRequest(`Tahap dengan order ${s.stageOrder} tidak ditemukan.`);
        const plannedStart = new Date(cursor);
        const plannedEnd = addDays(plannedStart, s.durasiHari);
        cursor = new Date(plannedEnd); 
        return { stageMasterId: sm.id, plannedStart, plannedEnd };
      });
  }

  throw badRequest('scheduleMode harus DURASI atau MANUAL.');
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

// ----------------------------------------------------------------------------
// b. UPLOAD DAFTAR PROPOSAL (Excel)
// ----------------------------------------------------------------------------
async function uploadProposals(programId, fileBuffer) {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) throw notFound('Program tidak ditemukan.');

  const firstStage = await prisma.stageMaster.findFirst({ orderBy: { order: 'asc' } });
  if (!firstStage) throw badRequest('Master tahap belum di-seed.');

  const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: null });

  if (rows.length === 0) throw badRequest('File Excel kosong atau format tidak sesuai.');

  const created = await prisma.$transaction(async (tx) => {
    const results = [];
    for (const row of rows) {
      const ptName = String(row.nama_perguruan_tinggi || '').trim();
      if (!ptName) continue;

      const pt = await tx.perguruanTinggi.upsert({
        where: { name: ptName },
        update: {},
        create: { name: ptName },
      });

      const proposal = await tx.proposal.create({
        data: {
          programId,
          perguruanTinggiId: pt.id,
          judulRiset: row.judul_riset,
          namaPeneliti: row.nama_peneliti,
          danaDiajukan: row.dana_diajukan ? Number(row.dana_diajukan) : null,
          danaDisetujui: Number(row.dana_disetujui || 0),
          abstrak: row.abstrak || null,
          currentStageId: firstStage.id,
        },
      });

      await tx.proposalStageHistory.create({
        data: { proposalId: proposal.id, stageMasterId: firstStage.id },
      });

      results.push(proposal);
    }
    return results;
  });

  return { jumlahDiimpor: created.length, proposals: created };
}

// ----------------------------------------------------------------------------
// c. UPDATE BERKALA
// ----------------------------------------------------------------------------
async function updateProgramStageRealisasi(programId, stageMasterId, { actualStart, actualEnd }) {
  const schedule = await prisma.programStageSchedule.findUnique({
    where: { programId_stageMasterId: { programId, stageMasterId: Number(stageMasterId) } },
  });
  if (!schedule) throw notFound('Jadwal tahap tidak ditemukan untuk program ini.');

  return prisma.programStageSchedule.update({
    where: { id: schedule.id },
    data: {
      ...(actualStart ? { actualStart: new Date(actualStart) } : {}),
      ...(actualEnd ? { actualEnd: new Date(actualEnd) } : {}),
    },
  });
}

async function reviseDeadline(programId, stageMasterId, { plannedStart, plannedEnd, reason, revisedById }) {
  if (!reason) throw badRequest('Alasan revisi wajib diisi untuk perpanjangan waktu (NCE).');

  const schedule = await prisma.programStageSchedule.findUnique({
    where: { programId_stageMasterId: { programId, stageMasterId: Number(stageMasterId) } },
  });
  if (!schedule) throw notFound('Jadwal tahap tidak ditemukan untuk program ini.');

  return prisma.programStageSchedule.update({
    where: { id: schedule.id },
    data: {
      ...(plannedStart ? { plannedStart: new Date(plannedStart) } : {}),
      ...(plannedEnd ? { plannedEnd: new Date(plannedEnd) } : {}),
      isRevised: true,
      revisionReason: reason,
      revisedAt: new Date(),
      revisedById,
    },
  });
}

async function updateProposalStage(proposalId, newStageMasterId, movedById) {
  return prisma.$transaction(async (tx) => {
    const proposal = await tx.proposal.findUnique({ where: { id: proposalId } });
    if (!proposal) throw notFound('Proposal tidak ditemukan.');

    await tx.proposalStageHistory.updateMany({
      where: { proposalId, exitedAt: null },
      data: { exitedAt: new Date() },
    });

    await tx.proposalStageHistory.create({
      data: { proposalId, stageMasterId: Number(newStageMasterId), movedById },
    });

    return tx.proposal.update({
      where: { id: proposalId },
      data: { currentStageId: Number(newStageMasterId), currentStageEnteredAt: new Date() },
    });
  });
}

async function bulkUpdateProposalStage(proposalIds, newStageMasterId, movedById) {
  const results = [];
  for (const id of proposalIds) {
    results.push(await updateProposalStage(id, newStageMasterId, movedById));
  }
  return results;
}

async function updatePencairan(proposalId, tahap, { status, tanggalPengajuan, tanggalCair, catatan, updatedById }) {
  return prisma.pencairan.upsert({
    where: { proposalId_tahap: { proposalId, tahap } },
    update: {
      status,
      ...(tanggalPengajuan ? { tanggalPengajuan: new Date(tanggalPengajuan) } : {}),
      ...(tanggalCair ? { tanggalCair: new Date(tanggalCair) } : {}),
      catatan,
      updatedById,
    },
    create: {
      proposalId,
      tahap,
      status: status || 'MENUNGGU_PENGAJUAN',
      jumlah: 0, 
      updatedById,
    },
  });
}

module.exports = {
  createProgram,
  uploadProposals,
  updateProgramStageRealisasi,
  reviseDeadline,
  updateProposalStage,
  bulkUpdateProposalStage,
  updatePencairan,
};