// File: admin.service.js
const XLSX = require('xlsx');
const prisma = require('../../config/prisma'); // Sesuaikan path ini dengan letak file prisma.js kamu
// Hook milestone (redesign-milestone.md 3.4): aditif, dijalankan di transaksi yang sama. Aturan bisnis tidak berubah.
const milestoneSync = require('../milestone/milestone.sync');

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

const SUMBER_DANA = ['DAPT', 'DAPL', 'APBN'];
const TAHAP_PENCAIRAN = { TAHAP_1: 0.7, TAHAP_2: 0.3 };
const STATUS_PENCAIRAN = [
  'MENUNGGU_PENCAIRAN',
  'VERIFIKASI_PMO',
  'DIKEMBALIKAN_PMO',
  'VERIFIKASI_LPDP',
  'DIKEMBALIKAN_LPDP',
  'CAIR_KE_PT',
  'CAIR_KE_PENELITI',
];

function programStageScope(sumberDana) {
  return sumberDana === 'APBN' ? 'PROGRAM_APBN' : 'PROGRAM';
}

function isFinalProgramStage(stage) {
  return stage?.category === 'Selesai';
}

function parseDate(value, fieldName) {
  const d = new Date(value);
  if (isNaN(d.getTime())) throw badRequest(`Tanggal ${fieldName} tidak valid.`);
  return d;
}

/** Ubah "Rp 1.250.000.000" / "1250000000" / 1.25e9 menjadi angka. */
function parseRupiah(value) {
  if (value === null || value === undefined || value === '') return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const digits = String(value).replace(/[^0-9,]/g, '').replace(',', '.');
  const n = Number(digits);
  return Number.isFinite(n) ? n : 0;
}

function mapOutputType(raw) {
  if (!raw) return null;
  const upper = String(raw).toUpperCase().trim();
  if (upper.includes('PATEN')) return 'PATEN';
  if (upper.includes('JURNAL') || upper.includes('PUBLIKASI')) return 'PUBLIKASI_JURNAL';
  if (upper.includes('PROTOTIPE') || upper.includes('PROTOTYPE')) return 'PROTOTIPE';
  return 'LAINNYA';
}

async function createProgram({
  name,
  direktorat,
  sumberDana,
  tahunAnggaran,
  scheduleMode,
  startDate,
  stages,
  pagu,
  deskripsi,
}, actor = {}) {
  const operatorDirectorate = actor.role === 'OPERATOR' ? actor.operatorDirektorat : null;
  if (actor.role === 'OPERATOR' && !require('../../config/direktorat').isDirektorat(operatorDirectorate)) {
    throw badRequest('Direktorat akun operator tidak valid.');
  }
  if (operatorDirectorate) direktorat = operatorDirectorate;
  if (!name || !String(name).trim()) throw badRequest('Nama program wajib diisi.');
  if (!direktorat || !String(direktorat).trim()) throw badRequest('Direktorat wajib diisi.');
  if (!SUMBER_DANA.includes(sumberDana)) throw badRequest('sumberDana harus DAPT, DAPL, atau APBN.');
  const tahun = Number(tahunAnggaran);
  if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
    throw badRequest('tahunAnggaran tidak valid.');
  }
  if (!Array.isArray(stages) || stages.length === 0) {
    throw badRequest('Daftar tahapan (stages) wajib diisi.');
  }
  const paguValue = pagu === undefined || pagu === null || pagu === '' ? null : parseRupiah(pagu);
  if (paguValue !== null && paguValue < 0) throw badRequest('Pagu tidak boleh negatif.');

  // FIX: filter scope PROGRAM — order sekarang cuma unik per (scope, order),
  // kalau tidak difilter bisa ke-mix sama tahap PROPOSAL yang order-nya
  // tumpang tindih (15 & 16 dipakai di kedua scope).
  const stageMasters = await prisma.stageMaster.findMany({
    where: { scope: programStageScope(sumberDana) },
    orderBy: { order: 'asc' },
  });
  if (stageMasters.length === 0) {
    throw badRequest('Master tahap PROGRAM belum di-seed. Jalankan prisma:seed terlebih dahulu.');
  }

  const scheduleData = buildStageSchedules({ scheduleMode, startDate, stages, stageMasters });
  const firstStandard = scheduleData
    .filter((s) => !s.isCustom)
    .map((s) => stageMasters.find((sm) => sm.id === s.stageMasterId))
    .filter(Boolean)
    .sort((a, b) => a.order - b.order)[0];

  return prisma.$transaction(async (tx) => {
    const program = await tx.program.create({
      data: {
        name: String(name).trim(),
        direktorat: String(direktorat).trim(),
        sumberDana,
        tahunAnggaran: tahun,
        fase: 'PERUMUSAN',
        pagu: paguValue,
        deskripsi: deskripsi ? String(deskripsi).trim() : null,
        currentStageId: firstStandard ? firstStandard.id : null,
        currentStageEnteredAt: firstStandard ? new Date() : null,
      },
    });

    await tx.programStageSchedule.createMany({
      data: scheduleData.map((s) => ({ ...s, programId: program.id })),
    });
    await milestoneSync.ensureProgramMilestones(tx, program.id);

    return tx.program.findUnique({
      where: { id: program.id },
      include: { stageSchedules: { include: { stageMaster: true } } },
    });
  });
}

async function archiveProposal(proposalId, archivedById) {
  if (!proposalId) throw badRequest('Proposal ID wajib disertakan.');

  return prisma.$transaction(async (tx) => {
    const existing = await tx.proposal.findUnique({
      where: { id: proposalId },
      select: { id: true, archivedAt: true, archivedById: true },
    });
    if (!existing) throw notFound('Proposal tidak ditemukan.');

    if (existing.archivedAt) {
      return { id: existing.id, archivedAt: existing.archivedAt, archivedById: existing.archivedById };
    }

    const archivedAt = new Date();
    const result = await tx.proposal.updateMany({
      where: { id: proposalId, archivedAt: null },
      data: { archivedAt, archivedById },
    });

    if (result.count === 0) {
      const archivedProposal = await tx.proposal.findUnique({
        where: { id: proposalId },
        select: { id: true, archivedAt: true, archivedById: true },
      });
      if (!archivedProposal) throw notFound('Proposal tidak ditemukan.');
      return {
        id: archivedProposal.id,
        archivedAt: archivedProposal.archivedAt,
        archivedById: archivedProposal.archivedById,
      };
    }

    return { id: proposalId, archivedAt, archivedById };
  });
}

async function archiveProposals(proposalIds, archivedById) {
  if (!Array.isArray(proposalIds) || proposalIds.length === 0) {
    throw badRequest('Pilih minimal satu proposal untuk diarsipkan.');
  }

  const ids = [...new Set(proposalIds.map((id) => typeof id === 'string' ? id.trim() : ''))];
  if (ids.some((id) => !id)) {
    throw badRequest('Daftar ID proposal tidak valid.');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.proposal.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    if (existing.length !== ids.length) {
      throw notFound('Satu atau beberapa proposal tidak ditemukan.');
    }

    await tx.proposal.updateMany({
      where: { id: { in: ids }, archivedAt: null },
      data: { archivedAt: new Date(), archivedById },
    });

    const archived = await tx.proposal.findMany({
      where: { id: { in: ids } },
      select: { id: true, archivedAt: true, archivedById: true },
    });

    return { archived, count: archived.length };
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
          plannedStart: parseDate(s.plannedStart || s.targetDate || new Date(), 'target tahapan'),
          plannedEnd: parseDate(s.plannedEnd || s.targetDate || new Date(), 'target tahapan'),
        };
      }
      const sm = stageMasterByOrder.get(s.stageOrder || s.order);
      if (!sm) throw badRequest(`Tahap PROGRAM dengan order ${s.stageOrder || s.order} tidak ditemukan.`);
      return {
        stageMasterId: sm.id,
        isCustom: false,
        plannedStart: parseDate(s.plannedStart || s.targetDate || new Date(), 'target tahapan'),
        plannedEnd: parseDate(s.plannedEnd || s.targetDate || new Date(), 'target tahapan'),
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
// a2. EDIT DETAIL PROGRAM (update sebagian: hanya field yang dikirim yang diubah)
// ----------------------------------------------------------------------------
const EDITABLE_PROGRAM_FIELDS = ['name', 'direktorat', 'sumberDana', 'tahunAnggaran', 'pagu', 'deskripsi'];

async function updateProgram(programId, body = {}, actor = {}) {
  const existing = await prisma.program.findUnique({
    where: { id: programId },
    select: { id: true, direktorat: true, sumberDana: true },
  });
  if (!existing) throw notFound('Program tidak ditemukan.');
  if (actor.role === 'OPERATOR' && existing.direktorat !== actor.operatorDirektorat) {
    throw notFound('Program tidak ditemukan.');
  }
  if (actor.role === 'OPERATOR' && body.direktorat !== undefined && body.direktorat !== actor.operatorDirektorat) {
    const error = new Error('Operator tidak dapat memindahkan program ke direktorat lain.');
    error.statusCode = 403;
    throw error;
  }

  const provided = EDITABLE_PROGRAM_FIELDS.filter((f) => body[f] !== undefined);
  if (provided.length === 0) {
    throw badRequest(`Tidak ada data yang diubah. Field yang bisa diedit: ${EDITABLE_PROGRAM_FIELDS.join(', ')}.`);
  }

  const data = {};
  if (body.name !== undefined) {
    const name = String(body.name ?? '').trim();
    if (!name) throw badRequest('Nama program wajib diisi.');
    if (name.length > 255) throw badRequest('Nama program maksimal 255 karakter.');
    data.name = name;
  }
  if (body.direktorat !== undefined) {
    const direktorat = String(body.direktorat ?? '').trim();
    if (!direktorat) throw badRequest('Direktorat wajib diisi.');
    data.direktorat = direktorat;
  }
  if (body.sumberDana !== undefined) {
    if (!SUMBER_DANA.includes(body.sumberDana)) throw badRequest('sumberDana harus DAPT, DAPL, atau APBN.');
    if (programStageScope(body.sumberDana) !== programStageScope(existing.sumberDana)) {
      throw badRequest('Sumber dana tidak dapat diubah karena program sudah memakai template tahapan yang berbeda.');
    }
    data.sumberDana = body.sumberDana;
  }
  if (body.tahunAnggaran !== undefined) {
    const tahun = Number(body.tahunAnggaran);
    if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) throw badRequest('tahunAnggaran tidak valid.');
    data.tahunAnggaran = tahun;
  }
  if (body.pagu !== undefined) {
    // null / '' = hapus pagu, dashboard kembali memakai total dana proposal
    const paguValue = body.pagu === null || body.pagu === '' ? null : parseRupiah(body.pagu);
    if (paguValue !== null && paguValue < 0) throw badRequest('Pagu tidak boleh negatif.');
    data.pagu = paguValue;
  }
  if (body.deskripsi !== undefined) {
    const deskripsi = body.deskripsi === null ? '' : String(body.deskripsi).trim();
    data.deskripsi = deskripsi || null;
  }

  const updated = await prisma.program.update({
    where: { id: programId },
    data,
    select: {
      id: true,
      name: true,
      direktorat: true,
      sumberDana: true,
      tahunAnggaran: true,
      pagu: true,
      deskripsi: true,
      updatedAt: true,
    },
  });
  return { ...updated, pagu: updated.pagu === null ? null : Number(updated.pagu) };
}

async function archiveProgram(programId, archivedById, actor = {}) {
  if (!programId) throw badRequest('Program ID wajib disertakan.');

  return prisma.$transaction(async (tx) => {
    const existing = await tx.program.findUnique({
      where: { id: programId },
        select: { id: true, direktorat: true, archivedAt: true, archivedById: true },
    });
    if (!existing) throw notFound('Program tidak ditemukan.');
    if (actor.role === 'OPERATOR' && existing.direktorat !== actor.operatorDirektorat) {
      throw notFound('Program tidak ditemukan.');
    }

    if (existing.archivedAt) {
      return { id: existing.id, archivedAt: existing.archivedAt, archivedById: existing.archivedById };
    }

    const archivedAt = new Date();
    const result = await tx.program.updateMany({
      where: {
        id: programId,
        archivedAt: null,
        ...(actor.role === 'OPERATOR' ? { direktorat: actor.operatorDirektorat } : {}),
      },
      data: { archivedAt, archivedById },
    });

    if (result.count === 0) {
      const archivedProgram = await tx.program.findUnique({
        where: { id: programId },
        select: { id: true, archivedAt: true, archivedById: true },
      });
      if (!archivedProgram) throw notFound('Program tidak ditemukan.');
      return {
        id: archivedProgram.id,
        archivedAt: archivedProgram.archivedAt,
        archivedById: archivedProgram.archivedById,
      };
    }

    await tx.programCatalog.updateMany({
      where: { programId, publicationStatus: 'PUBLISHED' },
      data: { publicationStatus: 'ARCHIVED' },
    });
    await milestoneSync.archiveProgramMilestones(tx, programId, archivedById);

    return { id: programId, archivedAt, archivedById };
  });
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
            judulRiset: String(row.judul_riset).trim(),
            namaPeneliti: String(row.nama_peneliti).trim(),
            // FIX: danaDiajukan dihapus dari schema — tidak ada proses pengajuan
            danaDisetujui: parseRupiah(row.dana_disetujui),
            abstrak: row.abstrak ? String(row.abstrak) : null,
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

        // Target luaran (PATEN / PROTOTIPE / PUBLIKASI_JURNAL / LAINNYA)
        const outputType = mapOutputType(row.target_luaran);
        if (outputType) {
          await tx.proposalOutput.create({
            data: { proposalId: p.id, type: outputType, description: String(row.target_luaran).trim() },
          });
        }

        // Bidang fokus -> tag riset
        const tagName = row.bidang_fokus ? String(row.bidang_fokus).trim() : '';
        if (tagName) {
          const tag = await tx.researchTag.upsert({
            where: { name: tagName },
            update: {},
            create: { name: tagName },
          });
          await tx.proposalTag.create({ data: { proposalId: p.id, tagId: tag.id } });
        }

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

async function moveProposalStage(tx, proposalId, newStageMasterId, movedById) {
  const newId = Number(newStageMasterId);
  const newStage = Number.isInteger(newId)
    ? await tx.stageMaster.findUnique({ where: { id: newId } })
    : null;
  if (!newStage || newStage.scope !== 'PROPOSAL') {
    throw badRequest('Tahap tujuan tidak valid atau bukan tahap PROPOSAL.');
  }

  const proposal = await tx.proposal.findUnique({ where: { id: proposalId } });
  if (!proposal) throw notFound('Proposal tidak ditemukan.');

  const oldStageId = proposal.currentStageId;
  if (oldStageId === newId) return proposal;

  const now = new Date();

  await tx.proposalStageHistory.updateMany({
    where: { proposalId, exitedAt: null },
    data: { exitedAt: now },
  });

  await tx.proposalStageHistory.create({
    data: { proposalId, stageMasterId: newId, movedById },
  });

  // Kalau ada ProposalStageSchedule untuk tahap lama/baru, ikut catat
  // actualEnd/actualStart -- supaya updater tidak perlu input dua kali.
  await tx.proposalStageSchedule.updateMany({
    where: { proposalId, stageMasterId: oldStageId, actualEnd: null },
    data: { actualEnd: now },
  });
  await tx.proposalStageSchedule.updateMany({
    where: { proposalId, stageMasterId: newId, actualStart: null },
    data: { actualStart: now },
  });

  const updated = await tx.proposal.update({
    where: { id: proposalId },
    data: { currentStageId: newId, currentStageEnteredAt: now },
  });

  // Aturan bisnis: program dianggap SELESAI kalau SEMUA proposalnya sudah
  // sampai tahap proposal terakhir (Laporan Akhir).
  await maybeMarkProgramSelesai(tx, proposal.programId, newId);

  return updated;
}

async function updateProposalStage(proposalId, newStageMasterId, movedById) {
  return prisma.$transaction((tx) => moveProposalStage(tx, proposalId, newStageMasterId, movedById));
}

/** Bulk update bersifat atomik: gagal satu, batal semua. */
async function bulkUpdateProposalStage(proposalIds, newStageMasterId, movedById) {
  return prisma.$transaction(async (tx) => {
    const results = [];
    for (const id of proposalIds) {
      results.push(await moveProposalStage(tx, id, newStageMasterId, movedById));
    }
    return results;
  });
}

// ----------------------------------------------------------------------------
// PENCAIRAN
// ----------------------------------------------------------------------------

/**
 * Buat/ubah status pencairan per tahap. Nominal dihitung otomatis dari dana
 * disetujui (Tahap 1 = 70%, Tahap 2 = 30%) jika tidak dikirim. Tanggal cair
 * terisi otomatis saat status menjadi CAIR_KE_PT / CAIR_KE_PENELITI.
 */
async function updatePencairan(proposalId, tahap, { status, tanggalCair, catatan, jumlah, updatedById }) {
  if (!Object.prototype.hasOwnProperty.call(TAHAP_PENCAIRAN, tahap)) {
    throw badRequest('Tahap pencairan harus TAHAP_1 atau TAHAP_2.');
  }
  if (status !== undefined && !STATUS_PENCAIRAN.includes(status)) {
    throw badRequest('Status pencairan tidak valid.');
  }

  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    select: { id: true, danaDisetujui: true },
  });
  if (!proposal) throw notFound('Proposal tidak ditemukan.');

  const isCair = status === 'CAIR_KE_PT' || status === 'CAIR_KE_PENELITI';
  const resolvedTanggal = tanggalCair
    ? parseDate(tanggalCair, 'cair')
    : isCair
    ? new Date()
    : status
    ? null
    : undefined;
  const defaultJumlah = Number(proposal.danaDisetujui || 0) * TAHAP_PENCAIRAN[tahap];
  const resolvedJumlah = jumlah !== undefined && jumlah !== null && jumlah !== '' ? parseRupiah(jumlah) : undefined;

  return prisma.pencairan.upsert({
    where: { proposalId_tahap: { proposalId, tahap } },
    update: {
      ...(status ? { status } : {}),
      ...(resolvedTanggal !== undefined ? { tanggalCair: resolvedTanggal } : {}),
      ...(catatan !== undefined ? { catatan } : {}),
      ...(resolvedJumlah !== undefined ? { jumlah: resolvedJumlah } : {}),
      updatedById,
    },
    create: {
      proposalId,
      tahap,
      status: status || 'MENUNGGU_PENCAIRAN',
      jumlah: resolvedJumlah !== undefined ? resolvedJumlah : defaultJumlah,
      tanggalCair: resolvedTanggal || null,
      catatan: catatan || null,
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

    if (!newStage || newStage.scope !== programStageScope(program.sumberDana)) {
      throw badRequest('Tahap yang dipilih tidak sesuai dengan sumber dana program.');
    }

    const oldStageId = program.currentStageId;

    // Stage "SELESAI" tidak boleh dipilih sembarangan.
    if (isFinalProgramStage(newStage)) {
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

    if (newStage.category === 'Pelaksanaan') {
      fase = 'BERJALAN';
    }

    if (isFinalProgramStage(newStage)) {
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

  const program = await tx.program.findUnique({
    where: { id: programId },
    select: { sumberDana: true },
  });
  if (!program) return;
  const scope = programStageScope(program.sumberDana);

  const selesaiStage = await tx.stageMaster.findFirst({
    where: {
      scope,
      category: 'Selesai',
    },
  });

  if (!selesaiStage) {
    throw badRequest('Tahap akhir program belum diatur untuk sumber dana ini.');
  }

  const now = new Date();

  // Tutup tahap pelaksanaan sebelum membuka tahap akhir.
  const pelaksanaanStage = await tx.stageMaster.findFirst({
    where: {
      scope,
      category: 'Pelaksanaan',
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

  // Buka dan langsung selesaikan tahap akhir.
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

  return prisma.$transaction(async (tx) => {
    const schedule = await tx.programStageSchedule.create({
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
    if (!program.archivedAt) await milestoneSync.ensureStageMilestone(tx, schedule);
    return schedule;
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

  await prisma.$transaction(async (tx) => {
    await milestoneSync.archiveStageMilestone(tx, stageScheduleId);
    await tx.programStageSchedule.delete({ where: { id: stageScheduleId } });
  });

  return { success: true, message: 'Tahapan kustom berhasil dihapus.' };
}

// ----------------------------------------------------------------------------
// UPLOAD / ATTACH DOKUMEN BUKTI TAHAPAN PROGRAM
// ----------------------------------------------------------------------------
async function findProgramSchedule(programId, stageIdentifier) {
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
    include: { attachedDocument: true },
  });

  if (!schedule) {
    throw notFound('Jadwal tahapan program tidak ditemukan.');
  }
  return schedule;
}

async function uploadStageDocument(programId, stageIdentifier, { fileName, fileUrl }) {
  if (!fileName) throw badRequest('Nama berkas (fileName) wajib disertakan.');
  if (!fileUrl || !String(fileUrl).startsWith('/uploads/')) {
    throw badRequest('Berkas wajib diunggah melalui formulir unggah.');
  }

  const schedule = await findProgramSchedule(programId, stageIdentifier);
  if (!schedule.actualEnd) {
    throw badRequest('Berkas hanya dapat diunggah setelah tahapan selesai.');
  }
  const previousUrl = schedule.attachedDocument?.fileUrl || null;

  const doc = await prisma.stageDocument.upsert({
    where: { stageScheduleId: schedule.id },
    update: {
      fileName,
      fileUrl,
      updatedAt: new Date(),
    },
    create: {
      stageScheduleId: schedule.id,
      fileName,
      fileUrl,
    },
  });

  return {
    ...doc,
    scheduleId: schedule.id,
    programId,
    previousUrl: previousUrl !== fileUrl ? previousUrl : null,
  };
}

async function deleteStageDocument(programId, stageIdentifier) {
  const schedule = await findProgramSchedule(programId, stageIdentifier);
  if (!schedule.attachedDocument) throw notFound('Tahapan ini belum memiliki dokumen.');
  await prisma.stageDocument.delete({ where: { stageScheduleId: schedule.id } });
  return { success: true, removedUrl: schedule.attachedDocument.fileUrl };
}

// ----------------------------------------------------------------------------
// UPDATE JADWAL TAHAP PROGRAM (berlaku untuk tahap standar & kustom)
// ----------------------------------------------------------------------------

/**
 * Ubah target (plannedEnd) dan/atau realisasi (actualEnd) satu jadwal tahap.
 * - Mengubah target wajib menyertakan alasan (analog NCE).
 * - actualEnd: string tanggal untuk menandai selesai, null untuk membatalkan.
 * Setelah itu posisi tahap aktif & fase program dihitung ulang.
 */
async function updateProgramSchedule(programId, scheduleId, { plannedEnd, actualStart, actualEnd, reason, revisedById }) {
  const schedule = await prisma.programStageSchedule.findUnique({ where: { id: scheduleId } });
  if (!schedule || schedule.programId !== programId) {
    throw notFound('Jadwal tahapan program tidak ditemukan.');
  }

  const data = {};

  if (plannedEnd !== undefined) {
    const newEnd = parseDate(plannedEnd, 'target');
    const changed = new Date(schedule.plannedEnd).getTime() !== newEnd.getTime();
    if (changed) {
      if (!reason || !String(reason).trim()) {
        throw badRequest('Alasan revisi wajib diisi untuk mengubah target tahapan (NCE).');
      }
      data.plannedEnd = newEnd;
      if (new Date(schedule.plannedStart) > newEnd) data.plannedStart = newEnd;
      data.isRevised = true;
      data.revisionReason = String(reason).trim();
      data.revisedAt = new Date();
      data.revisedById = revisedById || null;
    }
  }

  if (actualEnd !== undefined) {
    if (actualEnd === null || actualEnd === '') {
      data.actualEnd = null;
    } else {
      const end = parseDate(actualEnd, 'realisasi');
      data.actualEnd = end;
      if (!schedule.actualStart) data.actualStart = end < new Date(schedule.plannedStart) ? end : new Date(schedule.plannedStart);
    }
  }

  // Tahap 0 (aditif, ARSITEKTUR Q9): "Mulai aktual" opsional. Bila tidak dikirim, perilaku sama seperti sebelumnya.
  if (actualStart !== undefined) {
    if (actualStart === null || actualStart === '') {
      data.actualStart = null;
    } else {
      data.actualStart = parseDate(actualStart, 'mulai aktual');
    }
    const effectiveEnd = data.actualEnd !== undefined ? data.actualEnd : schedule.actualEnd;
    if (data.actualStart && effectiveEnd && data.actualStart > new Date(effectiveEnd)) {
      throw badRequest('Tanggal mulai aktual tidak boleh setelah tanggal selesai aktual.');
    }
  }

  if (Object.keys(data).length === 0) {
    return prisma.programStageSchedule.findUnique({ where: { id: scheduleId } });
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.programStageSchedule.update({ where: { id: scheduleId }, data });
    await recomputeProgramState(tx, programId, revisedById);
    return updated;
  });
}

/**
 * Hitung ulang tahap aktif & fase program berdasarkan jadwal:
 * tahap aktif = tahap standar pertama yang belum selesai.
 * - kategori selain Pelaksanaan/Selesai -> PERUMUSAN
 * - kategori Pelaksanaan/Selesai -> BERJALAN
 * - semua tahap selesai & semua proposal sudah Laporan Akhir -> SELESAI
 */
async function recomputeProgramState(tx, programId, movedById) {
  const schedules = await tx.programStageSchedule.findMany({
    where: { programId },
    include: { stageMaster: true },
  });
  const program = await tx.program.findUnique({ where: { id: programId } });
  if (!program) return;

  const standard = schedules
    .filter((s) => s.stageMaster)
    .sort((a, b) => a.stageMaster.order - b.stageMaster.order);
  const current = standard.find((s) => !s.actualEnd) || null;
  const allDone = schedules.every((s) => s.actualEnd);

  let fase = 'PERUMUSAN';
  let currentStageId = program.currentStageId;

  if (current) {
    currentStageId = current.stageMasterId;
    fase = ['Pelaksanaan', 'Selesai'].includes(current.stageMaster.category) ? 'BERJALAN' : 'PERUMUSAN';
  } else if (standard.length) {
    currentStageId = standard[standard.length - 1].stageMasterId;
    fase = 'BERJALAN';
    if (allDone) {
      const lastProposalStage = await tx.stageMaster.findFirst({
        where: { scope: 'PROPOSAL' },
        orderBy: { order: 'desc' },
      });
      const unfinished = lastProposalStage
        ? await tx.proposal.count({
            where: { programId, currentStageId: { not: lastProposalStage.id } },
          })
        : 0;
      fase = unfinished === 0 ? 'SELESAI' : 'BERJALAN';
    }
  }

  const stageChanged = currentStageId !== program.currentStageId;
  if (stageChanged && currentStageId) {
    const now = new Date();
    await tx.programStageHistory.updateMany({
      where: { programId, exitedAt: null },
      data: { exitedAt: now },
    });
    await tx.programStageHistory.create({
      data: { programId, stageMasterId: currentStageId, enteredAt: now, movedById: movedById || null },
    });
  }

  if (stageChanged || fase !== program.fase) {
    await tx.program.update({
      where: { id: programId },
      data: {
        fase,
        currentStageId,
        ...(stageChanged ? { currentStageEnteredAt: new Date() } : {}),
      },
    });
  }
}

// ----------------------------------------------------------------------------
// MASTER TAHAP (untuk dropdown frontend)
// ----------------------------------------------------------------------------
async function getStageMasters(scope) {
  const where = {};
  if (scope) {
    const upper = String(scope).toUpperCase();
    if (!['PROGRAM', 'PROGRAM_APBN', 'PROPOSAL'].includes(upper)) {
      throw badRequest('scope harus PROGRAM, PROGRAM_APBN, atau PROPOSAL.');
    }
    where.scope = upper;
  }
  return prisma.stageMaster.findMany({ where, orderBy: [{ scope: 'asc' }, { order: 'asc' }] });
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
  setProposalStageSchedule,
  updateProposalStageRealisasi,
  updateProposalStage,
  bulkUpdateProposalStage,
  updatePencairan,
  upsertProgramDocument,
};