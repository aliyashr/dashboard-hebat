// File: admin.service.js
const XLSX = require('xlsx');
const prisma = require('../../config/prisma'); // Sesuaikan path ini dengan letak file prisma.js kamu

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
  // FIX: filter scope PROGRAM — order sekarang cuma unik per (scope, order),
  // kalau tidak difilter bisa ke-mix sama tahap PROPOSAL yang order-nya
  // tumpang tindih (15 & 16 dipakai di kedua scope).
  const stageMasters = await prisma.stageMaster.findMany({
    where: { scope: 'PROGRAM' },
    orderBy: { order: 'asc' },
  });
  if (stageMasters.length === 0) {
    throw badRequest('Master tahap PROGRAM belum di-seed. Jalankan prisma:seed terlebih dahulu.');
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
      if (s.isCustom) {
        return {
          stageMasterId: null,
          isCustom: true,
          customName: s.name || s.customName || 'Tahapan Tambahan',
          customCategory: s.category || s.customCategory || 'Review',
          customOrder: s.stageOrder || s.order || null,
          plannedStart: new Date(s.plannedStart || s.targetDate || new Date()),
          plannedEnd: new Date(s.plannedEnd || s.targetDate || new Date()),
        };
      }
      const sm = stageMasterByOrder.get(s.stageOrder || s.order);
      if (!sm) throw badRequest(`Tahap PROGRAM dengan order ${s.stageOrder || s.order} tidak ditemukan.`);
      return {
        stageMasterId: sm.id,
        isCustom: false,
        plannedStart: new Date(s.plannedStart || s.targetDate || new Date()),
        plannedEnd: new Date(s.plannedEnd || s.targetDate || new Date()),
      };
    });
  }

  if (scheduleMode === 'DURASI') {
    if (!startDate) throw badRequest('startDate wajib diisi untuk mode DURASI.');
    let cursor = new Date(startDate);
    return stages
      .sort((a, b) => (a.stageOrder || a.order) - (b.stageOrder || b.order))
      .map((s) => {
        if (s.isCustom) {
          const plannedStart = new Date(cursor);
          const plannedEnd = addDays(plannedStart, s.durasiHari || 7);
          cursor = new Date(plannedEnd);
          return {
            stageMasterId: null,
            isCustom: true,
            customName: s.name || s.customName || 'Tahapan Tambahan',
            customCategory: s.category || s.customCategory || 'Review',
            customOrder: s.stageOrder || s.order || null,
            plannedStart,
            plannedEnd,
          };
        }
        const sm = stageMasterByOrder.get(s.stageOrder || s.order);
        if (!sm) throw badRequest(`Tahap PROGRAM dengan order ${s.stageOrder || s.order} tidak ditemukan.`);
        const plannedStart = new Date(cursor);
        const plannedEnd = addDays(plannedStart, s.durasiHari || 7);
        cursor = new Date(plannedEnd);
        return { stageMasterId: sm.id, isCustom: false, plannedStart, plannedEnd };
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

/**
 * REVISI: sekarang menerima { filename, uploadedById } supaya batch upload
 * ini tercatat sebagai satu DataImport (bisa dilacak balik: program mana,
 * siapa yang upload, berapa baris sukses/gagal). Setiap baris diproses satu
 * per satu (bukan satu transaksi besar) supaya baris yang error tidak
 * membatalkan baris lain yang valid — konsisten dengan field
 * successRows/failedRows di DataImport.
 */
async function uploadProposals(programId, fileBuffer, { filename, uploadedById }) {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) throw notFound('Program tidak ditemukan.');

  // FIX: proposal bergerak di tahap PROPOSAL, bukan PROGRAM.
  // Tahap pertama proposal = order terkecil di scope PROPOSAL
  // (sesuai seed: order 15 "Kontrak Pendanaan").
  const firstStage = await prisma.stageMaster.findFirst({
    where: { scope: 'PROPOSAL' },
    orderBy: { order: 'asc' },
  });
  if (!firstStage) throw badRequest('Master tahap PROPOSAL belum di-seed.');

  const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: null });

  if (rows.length === 0) throw badRequest('File Excel kosong atau format tidak sesuai.');

  // BARU: catat batch upload ini sebagai DataImport
  const dataImport = await prisma.dataImport.create({
    data: {
      filename,
      status: 'PROCESSING',
      totalRows: rows.length,
      programId,
      uploadedById,
    },
  });

  const created = [];
  const errors = [];

  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2; // baris 1 = header
    try {
      const ptName = String(row.nama_perguruan_tinggi || '').trim();
      if (!ptName) throw new Error('kolom nama_perguruan_tinggi kosong');
      if (!row.judul_riset) throw new Error('kolom judul_riset kosong');
      if (!row.nama_peneliti) throw new Error('kolom nama_peneliti kosong');

      const proposal = await prisma.$transaction(async (tx) => {
        const pt = await tx.perguruanTinggi.upsert({
          where: { name: ptName },
          update: {},
          create: { name: ptName },
        });

        const p = await tx.proposal.create({
          data: {
            programId,
            perguruanTinggiId: pt.id,
            judulRiset: row.judul_riset,
            namaPeneliti: row.nama_peneliti,
            // FIX: danaDiajukan dihapus dari schema — tidak ada proses pengajuan
            danaDisetujui: Number(row.dana_disetujui || 0),
            abstrak: row.abstrak || null,
            // BARU: simpan seluruh kolom asli baris Excel apa adanya, supaya
            // kolom tambahan (NIDN, fakultas, dll.) tidak hilang walau belum
            // ada field khususnya di database.
            sourceRowData: row,
            importId: dataImport.id,
            currentStageId: firstStage.id,
          },
        });

        await tx.proposalStageHistory.create({
          data: { proposalId: p.id, stageMasterId: firstStage.id },
        });

        return p;
      });

      created.push(proposal);
    } catch (err) {
      errors.push(`Baris ${rowNumber}: ${err.message}`);
    }
  }

  await prisma.dataImport.update({
    where: { id: dataImport.id },
    data: {
      successRows: created.length,
      failedRows: errors.length,
      errorLog: errors.length ? errors.join('\n') : null,
      status: created.length > 0 ? 'SUCCESS' : 'FAILED',
    },
  });

  return {
    importId: dataImport.id,
    jumlahDiimpor: created.length,
    jumlahGagal: errors.length,
    errors,
    proposals: created,
  };
}

// ----------------------------------------------------------------------------
// c. UPDATE BERKALA — PROGRAM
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

// ----------------------------------------------------------------------------
// c. UPDATE BERKALA — PROPOSAL (BARU)
// Konsepnya sama persis dengan jadwal program: plannedEnd = deadline tahap
// ini untuk proposal, actualStart/actualEnd = realisasi. Kalau proposal
// masih "mogok" di tahap ini setelah plannedEnd lewat -> dianggap telat
// (dihitung di service dashboard/proposal, bukan disimpan manual di sini).
// ----------------------------------------------------------------------------

/**
 * Set deadline tahap proposal. Kalau jadwal untuk (proposal, tahap) itu
 * belum ada -> dibuat baru (wajib isi plannedEnd). Kalau sudah ada dan mau
 * diubah -> wajib isi `reason` (analog NCE), sama seperti reviseDeadline
 * di level program.
 */
async function setProposalStageSchedule(
  proposalId,
  stageMasterId,
  { plannedStart, plannedEnd, reason, revisedById }
) {
  const existing = await prisma.proposalStageSchedule.findUnique({
    where: { proposalId_stageMasterId: { proposalId, stageMasterId: Number(stageMasterId) } },
  });

  if (existing) {
    if (!reason) {
      throw badRequest('Alasan revisi wajib diisi untuk mengubah deadline yang sudah ada (NCE).');
    }
    return prisma.proposalStageSchedule.update({
      where: { id: existing.id },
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

  if (!plannedEnd) {
    throw badRequest('plannedEnd wajib diisi saat membuat jadwal tahap proposal baru.');
  }

  return prisma.proposalStageSchedule.create({
    data: {
      proposalId,
      stageMasterId: Number(stageMasterId),
      plannedStart: plannedStart ? new Date(plannedStart) : null,
      plannedEnd: new Date(plannedEnd),
    },
  });
}

/** Catat realisasi actualStart/actualEnd tahap proposal (jadwalnya harus sudah ada). */
async function updateProposalStageRealisasi(proposalId, stageMasterId, { actualStart, actualEnd }) {
  const schedule = await prisma.proposalStageSchedule.findUnique({
    where: { proposalId_stageMasterId: { proposalId, stageMasterId: Number(stageMasterId) } },
  });
  if (!schedule) {
    throw notFound(
      'Jadwal tahap belum ada untuk proposal ini. Set deadline dulu lewat setProposalStageSchedule.'
    );
  }

  return prisma.proposalStageSchedule.update({
    where: { id: schedule.id },
    data: {
      ...(actualStart ? { actualStart: new Date(actualStart) } : {}),
      ...(actualEnd ? { actualEnd: new Date(actualEnd) } : {}),
    },
  });
}

// ----------------------------------------------------------------------------
// PINDAH TAHAP PROPOSAL
// ----------------------------------------------------------------------------

async function updateProposalStage(proposalId, newStageMasterId, movedById) {
  return prisma.$transaction(async (tx) => {
    const proposal = await tx.proposal.findUnique({ where: { id: proposalId } });
    if (!proposal) throw notFound('Proposal tidak ditemukan.');

    const oldStageId = proposal.currentStageId;
    const newId = Number(newStageMasterId);

    await tx.proposalStageHistory.updateMany({
      where: { proposalId, exitedAt: null },
      data: { exitedAt: new Date() },
    });

    await tx.proposalStageHistory.create({
      data: { proposalId, stageMasterId: newId, movedById },
    });

    // BARU: kalau ada ProposalStageSchedule untuk tahap lama/baru, ikut catat
    // actualEnd/actualStart -- supaya updater tidak perlu input dua kali
    // (pindah tahap + update realisasi terpisah).
    await tx.proposalStageSchedule.updateMany({
      where: { proposalId, stageMasterId: oldStageId, actualEnd: null },
      data: { actualEnd: new Date() },
    });
    await tx.proposalStageSchedule.updateMany({
      where: { proposalId, stageMasterId: newId, actualStart: null },
      data: { actualStart: new Date() },
    });

    const updated = await tx.proposal.update({
      where: { id: proposalId },
      data: { currentStageId: newId, currentStageEnteredAt: new Date() },
    });

    // BARU: aturan bisnis dari schema — program dianggap SELESAI kalau
    // SEMUA proposalnya sudah sampai tahap proposal terakhir (Laporan Akhir).
    await maybeMarkProgramSelesai(tx, proposal.programId, newId);

    return updated;
  });
}

async function bulkUpdateProposalStage(proposalIds, newStageMasterId, movedById) {
  const results = [];
  for (const id of proposalIds) {
    results.push(await updateProposalStage(id, newStageMasterId, movedById));
  }
  return results;
}

// ----------------------------------------------------------------------------
// PENCAIRAN
// ----------------------------------------------------------------------------

/** FIX: tanggalPengajuan dihapus, default status jadi MENUNGGU_PENCAIRAN. */
async function updatePencairan(proposalId, tahap, { status, tanggalCair, catatan, updatedById }) {
  return prisma.pencairan.upsert({
    where: { proposalId_tahap: { proposalId, tahap } },
    update: {
      status,
      ...(tanggalCair ? { tanggalCair: new Date(tanggalCair) } : {}),
      catatan,
      updatedById,
    },
    create: {
      proposalId,
      tahap,
      status: status || 'MENUNGGU_PENCAIRAN',
      jumlah: 0,
      updatedById,
    },
  });
}

// ----------------------------------------------------------------------------
// DOKUMEN PROGRAM (RAB, JUKNIS, KAK) — BARU
// ----------------------------------------------------------------------------

/** Buat/update status dokumen program: DRAFTING -> REVIEWED -> ACCEPTED. */
async function upsertProgramDocument(programId, type, { status, fileUrl }) {
  return prisma.programDocument.upsert({
    where: { programId_type: { programId, type } },
    update: {
      ...(status ? { status } : {}),
      ...(fileUrl !== undefined ? { fileUrl } : {}),
    },
    create: {
      programId,
      type,
      status: status || 'DRAFTING',
      fileUrl: fileUrl || null,
    },
  });
}

async function updateProgramStage(
  programId,
  newStageMasterId,
  movedById,
  enteredAt = new Date()
) {
  return prisma.$transaction(async (tx) => {
    const program = await tx.program.findUnique({
      where: { id: programId },
    });

    if (!program) {
      throw notFound('Program tidak ditemukan.');
    }

    const newStage = await tx.stageMaster.findUnique({
      where: {
        id: Number(newStageMasterId),
      },
    });

    if (!newStage || newStage.scope !== 'PROGRAM') {
      throw badRequest('Stage yang dipilih bukan stage PROGRAM.');
    }

    const oldStageId = program.currentStageId;

    // Stage "SELESAI" tidak boleh dipilih sembarangan.
    if (newStage.order === 15) {
      const lastProposalStage = await tx.stageMaster.findFirst({
        where: { scope: 'PROPOSAL' },
        orderBy: { order: 'desc' },
      });

      if (!lastProposalStage) {
        throw badRequest('Master tahap PROPOSAL belum di-seed atau tidak ditemukan.');
      }

      const unfinished = await tx.proposal.count({
        where: {
          programId,
          currentStageId: {
            not: lastProposalStage.id,
          },
        },
      });

      if (unfinished > 0) {
        throw badRequest(
          'Program belum dapat ditandai selesai karena masih ada proposal yang belum mencapai Laporan Akhir.'
        );
      }
    }

    const enteredDate = new Date(enteredAt);

    // Tutup stage sebelumnya
    if (oldStageId) {
      await tx.programStageSchedule.updateMany({
        where: {
          programId,
          stageMasterId: oldStageId,
          actualEnd: null,
        },
        data: {
          actualEnd: enteredDate,
        },
      });

      await tx.programStageHistory.updateMany({
        where: {
          programId,
          exitedAt: null,
        },
        data: {
          exitedAt: enteredDate,
        },
      });
    }

    // Buka stage baru
    await tx.programStageSchedule.updateMany({
      where: {
        programId,
        stageMasterId: newStage.id,
        actualStart: null,
      },
      data: {
        actualStart: enteredDate,
      },
    });

    // Simpan histori perpindahan
    await tx.programStageHistory.create({
      data: {
        programId,
        stageMasterId: newStage.id,
        enteredAt: enteredDate,
        movedById,
      },
    });

    // Tentukan fase program
    let fase = 'PERUMUSAN';

    if (newStage.order === 14) {
      fase = 'BERJALAN';
    }

    if (newStage.order === 15) {
      fase = 'SELESAI';
    }

    return tx.program.update({
      where: { id: programId },
      data: {
        currentStageId: newStage.id,
        currentStageEnteredAt: enteredDate,
        fase,
      },
    });
  });
}

async function maybeMarkProgramSelesai(tx, programId, newProposalStageId) {
  const lastProposalStage = await tx.stageMaster.findFirst({
    where: { scope: 'PROPOSAL' },
    orderBy: { order: 'desc' },
  });

  if (!lastProposalStage) {
    return;
  }

  if (lastProposalStage.id !== newProposalStageId) {
    return;
  }

  const unfinished = await tx.proposal.count({
    where: {
      programId,
      currentStageId: {
        not: lastProposalStage.id,
      },
    },
  });

  if (unfinished > 0) {
    return;
  }

  const selesaiStage = await tx.stageMaster.findFirst({
    where: {
      scope: 'PROGRAM',
      order: 15,
    },
  });

  if (!selesaiStage) {
    throw badRequest('Tahap PROGRAM terakhir (order 15) tidak ditemukan.');
  }

  const now = new Date();

  // Tutup stage Pelaksanaan PROGRAM 15
  const pelaksanaanStage = await tx.stageMaster.findFirst({
    where: {
      scope: 'PROGRAM',
      order: 14,
    },
  });

  if (pelaksanaanStage) {
    await tx.programStageSchedule.updateMany({
      where: {
        programId,
        stageMasterId: pelaksanaanStage.id,
        actualEnd: null,
      },
      data: {
        actualEnd: now,
      },
    });
  }

  // Buka dan langsung selesaikan stage 16
  await tx.programStageSchedule.updateMany({
    where: {
      programId,
      stageMasterId: selesaiStage.id,
    },
    data: {
      actualStart: now,
      actualEnd: now,
    },
  });

  await tx.programStageHistory.updateMany({
    where: {
      programId,
      exitedAt: null,
    },
    data: {
      exitedAt: now,
    },
  });

  await tx.programStageHistory.create({
    data: {
      programId,
      stageMasterId: selesaiStage.id,
      enteredAt: now,
    },
  });

  await tx.program.update({
    where: { id: programId },
    data: {
      fase: 'SELESAI',
      currentStageId: selesaiStage.id,
      currentStageEnteredAt: now,
    },
  });
}

// ----------------------------------------------------------------------------
// TAMBAH TAHAPAN KUSTOM KE PROGRAM
// ----------------------------------------------------------------------------
async function addCustomProgramStage(programId, { name, category, order, targetDate, plannedStart, plannedEnd }) {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) throw notFound('Program tidak ditemukan.');

  const startDate = plannedStart ? new Date(plannedStart) : targetDate ? new Date(targetDate) : new Date();
  const endDate = plannedEnd ? new Date(plannedEnd) : targetDate ? new Date(targetDate) : new Date();

  return prisma.programStageSchedule.create({
    data: {
      programId,
      isCustom: true,
      customName: name || 'Tahapan Tambahan',
      customCategory: category || 'Pelaksanaan',
      customOrder: Number(order) || 16,
      plannedStart: startDate,
      plannedEnd: endDate,
    },
  });
}

// ----------------------------------------------------------------------------
// HAPUS TAHAPAN KUSTOM DARI PROGRAM
// ----------------------------------------------------------------------------
async function deleteCustomProgramStage(programId, stageScheduleId) {
  const schedule = await prisma.programStageSchedule.findUnique({
    where: { id: stageScheduleId },
  });
  if (!schedule || schedule.programId !== programId) {
    throw notFound('Jadwal tahapan program tidak ditemukan.');
  }
  if (!schedule.isCustom) {
    throw badRequest('Hanya tahapan kustom/tambahan yang dapat dihapus dari alur SOP program.');
  }

  await prisma.programStageSchedule.delete({
    where: { id: stageScheduleId },
  });

  return { success: true, message: 'Tahapan kustom berhasil dihapus.' };
}

// ----------------------------------------------------------------------------
// UPLOAD / ATTACH DOKUMEN BUKTI TAHAPAN PROGRAM
// ----------------------------------------------------------------------------
async function uploadStageDocument(programId, stageIdentifier, { fileName, fileUrl }) {
  if (!fileName) throw badRequest('Nama berkas (fileName) wajib disertakan.');

  // stageIdentifier bisa berupa ID Schedule (UUID), atau stageMasterId / customOrder (Number)
  const isNumeric = !isNaN(stageIdentifier);

  const schedule = await prisma.programStageSchedule.findFirst({
    where: {
      programId,
      OR: [
        { id: String(stageIdentifier) },
        ...(isNumeric
          ? [
              { stageMasterId: Number(stageIdentifier) },
              { customOrder: Number(stageIdentifier) },
            ]
          : []),
      ],
    },
  });

  if (!schedule) {
    throw notFound('Jadwal tahapan program tidak ditemukan.');
  }

  const resolvedUrl = fileUrl || `/uploads/${fileName}`;

  const doc = await prisma.stageDocument.upsert({
    where: { stageScheduleId: schedule.id },
    update: {
      fileName,
      fileUrl: resolvedUrl,
      updatedAt: new Date(),
    },
    create: {
      stageScheduleId: schedule.id,
      fileName,
      fileUrl: resolvedUrl,
    },
  });

  return {
    ...doc,
    scheduleId: schedule.id,
    programId,
  };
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
  setProposalStageSchedule,
  updateProposalStageRealisasi,
  updateProposalStage,
  bulkUpdateProposalStage,
  updatePencairan,
  upsertProgramDocument,
};