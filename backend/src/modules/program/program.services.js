// File: program.services.js
const prisma = require('../../config/prisma');
const { direktoratFilter, inDirektoratScope } = require('../../utils/direktoratScope');

// Catatan: parameter `operatorDirektorat` di modul ini adalah filter cakupan direktorat
// (undefined | string | string[]) dari programViewFilter(req). Nilai string = perilaku lama OPERATOR.

const CAIR_STATUSES = ['CAIR_KE_PT', 'CAIR_KE_PENELITI'];

// Aditif untuk Jalur D; mengikuti sumber realisasi dan denominator getSummary.
function financialFields(program) {
  const total = (program.proposals || []).reduce((sum, proposal) => sum + (proposal.pencairans || [])
    .filter((row) => CAIR_STATUSES.includes(row.status)).reduce((amount, row) => amount + Number(row.jumlah || 0), 0), 0);
  const anggaran = resolveAnggaran(program);
  return { total_realisasi: total, serapan_percent: anggaran > 0 ? Number((total / anggaran * 100).toFixed(1)) : 0 };
}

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

/**
 * Format tanggal Date ke string YYYY-MM-DD
 */
function formatDate(date) {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().split('T')[0];
}

/**
 * Normalisasi status ProgramFase enum ke representasi string UI
 */
function mapFaseToStatus(fase) {
  switch (fase) {
    case 'PERUMUSAN':
      return 'Perumusan';
    case 'BERJALAN':
      return 'Ongoing';
    case 'SELESAI':
      return 'Finished';
    default:
      return 'Ongoing';
  }
}

/**
 * Normalisasi string status dari query param ke ProgramFase enum
 */
function mapStatusToFase(status) {
  if (!status) return undefined;
  const upper = String(status).toUpperCase();
  if (upper === 'PERUMUSAN') return 'PERUMUSAN';
  if (upper === 'ONGOING' || upper === 'BERJALAN' || upper === 'PELAKSANAAN') return 'BERJALAN';
  if (upper === 'FINISHED' || upper === 'SELESAI') return 'SELESAI';
  return undefined;
}

function resolveProgramStatus(fase, stageSchedules = []) {
  const completedStages = stageSchedules.filter(
    (schedule) => schedule.actualEnd !== null && schedule.actualEnd !== undefined,
  ).length;

  if (stageSchedules.length > 0 && completedStages === stageSchedules.length) {
    return 'Finished';
  }

  const skPenerimaCompleted = stageSchedules.some((schedule) => {
    const stageName = schedule.stageMaster?.name || schedule.customName || '';
    return stageName.toUpperCase().includes('SK PENERIMA') && schedule.actualEnd != null;
  });

  if (skPenerimaCompleted) return 'Ongoing';

  // Fase tersimpan bisa tertinggal setelah jadwal tahap diubah. Status selesai
  // hanya valid jika seluruh jadwal selesai; selain itu hitung dari tahap aktif.
  if (fase === 'SELESAI' && stageSchedules.length > 0) {
    const current = sortSchedules(stageSchedules).find(
      (schedule) => schedule.actualEnd === null || schedule.actualEnd === undefined,
    );
    const category = current?.stageMaster?.category || current?.customCategory || '';
    return ['Pelaksanaan', 'Selesai'].includes(category) ? 'Ongoing' : 'Perumusan';
  }

  return mapFaseToStatus(fase);
}

/**
 * Urutan efektif sebuah jadwal tahap. Tahap standar memakai order master,
 * tahap kustom memakai customOrder (= disisipkan SETELAH tahap dengan order
 * tersebut), sehingga diberi tambahan 0.5 agar muncul sesudahnya.
 */
function effectiveOrder(schedule) {
  if (schedule.stageMaster && typeof schedule.stageMaster.order === 'number') {
    return schedule.stageMaster.order;
  }
  const base = Number(schedule.customOrder);
  return (Number.isFinite(base) ? base : 999) + 0.5;
}

function sortSchedules(schedules = []) {
  return [...schedules].sort((a, b) => {
    const diff = effectiveOrder(a) - effectiveOrder(b);
    if (diff !== 0) return diff;
    return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
  });
}

function sumDana(proposals = []) {
  return proposals.reduce((sum, p) => sum + Number(p.danaDisetujui || 0), 0);
}

/** Pagu resmi program jika diisi, jika tidak jumlah dana proposal. */
function resolveAnggaran(program) {
  if (program.pagu !== null && program.pagu !== undefined) {
    return Number(program.pagu);
  }
  return sumDana(program.proposals || []);
}

/**
 * 1. GET /api/programs/summary
 * Menyajikan data untuk deretan card atas dan grafik di dashboard:
 * - status_count: { total, perumusan, ongoing, finished }
 * - direktorat_stats: [ { name, count, anggaran, realisasi } ]
 * - anggaran_overlay: { total_pagu, total_realisasi, persentase_realisasi }
 * - warning_stats: { total_overdue_programs }
 */
async function getSummary(filters = {}) {
  const now = new Date();
  const where = { archivedAt: null };

  if (filters.operatorDirektorat) {
    where.direktorat = direktoratFilter(filters.operatorDirektorat);
  }

  if (filters.tahunAnggaran) {
    where.tahunAnggaran = Number(filters.tahunAnggaran);
  }

  // A. Status, pagu, dan realisasi per direktorat
  const programsWithProposals = await prisma.program.findMany({
    where,
    select: {
      id: true,
      direktorat: true,
      pagu: true,
      fase: true,
      stageSchedules: {
        select: {
          actualEnd: true,
          stageMaster: { select: { name: true } },
          customName: true,
        },
      },
      proposals: {
        where: { archivedAt: null },
        select: {
          danaDisetujui: true,
          pencairans: {
            where: { status: { in: CAIR_STATUSES } },
            select: { jumlah: true },
          },
        },
      },
    },
  });

  const direktoratMap = new Map();
  let totalPagu = 0;
  let totalRealisasiDirektorat = 0;
  const statusCount = {
    total: programsWithProposals.length,
    perumusan: 0,
    ongoing: 0,
    finished: 0,
  };

  for (const prog of programsWithProposals) {
    const status = resolveProgramStatus(prog.fase, prog.stageSchedules || []);
    if (status === 'Perumusan') statusCount.perumusan += 1;
    else if (status === 'Finished') statusCount.finished += 1;
    else statusCount.ongoing += 1;

    const dirName = prog.direktorat || 'Lainnya';
    const progAnggaran = resolveAnggaran(prog);
    const progRealisasi = (prog.proposals || []).reduce(
      (sum, p) =>
        sum + (p.pencairans || []).reduce((s, c) => s + Number(c.jumlah || 0), 0),
      0
    );
    totalPagu += progAnggaran;
    totalRealisasiDirektorat += progRealisasi;

    if (!direktoratMap.has(dirName)) {
      direktoratMap.set(dirName, { name: dirName, count: 0, anggaran: 0, realisasi: 0 });
    }
    const stat = direktoratMap.get(dirName);
    stat.count += 1;
    stat.anggaran += progAnggaran;
    stat.realisasi += progRealisasi;
  }

  const direktoratStats = Array.from(direktoratMap.values());

  // C. Anggaran Overlay — realisasi HANYA dari pencairan yang benar-benar cair.
  const cairAgg = await prisma.pencairan.aggregate({
    _sum: { jumlah: true },
    where: {
      status: { in: CAIR_STATUSES },
      proposal: {
        archivedAt: null,
        program: {
          archivedAt: null,
          ...(filters.operatorDirektorat ? { direktorat: direktoratFilter(filters.operatorDirektorat) } : {}),
          ...(filters.tahunAnggaran ? { tahunAnggaran: Number(filters.tahunAnggaran) } : {}),
        },
      },
    },
  });

  const totalRealisasi = Number(cairAgg?._sum?.jumlah ?? totalRealisasiDirektorat ?? 0);

  const persentaseRealisasi =
    totalPagu > 0 ? Number(((totalRealisasi / totalPagu) * 100).toFixed(1)) : 0;

  // D. Warning Stats (total_overdue_programs)
  const totalOverduePrograms = await prisma.program.count({
    where: {
      ...where,
      stageSchedules: {
        some: {
          actualStart: { not: null },
          actualEnd: null,
          plannedEnd: { lt: now },
        },
      },
    },
  });

  return {
    status_count: {
      ...statusCount,
    },
    direktorat_stats: direktoratStats,
    anggaran_overlay: {
      total_pagu: totalPagu,
      total_realisasi: totalRealisasi,
      persentase_realisasi: persentaseRealisasi,
    },
    warning_stats: {
      total_overdue_programs: totalOverduePrograms,
    },
  };
}

/**
 * Hitung progres, tahap aktif, dan status overdue dari daftar jadwal.
 * Tahap aktif = tahap pertama (berdasarkan urutan efektif) yang belum selesai.
 */
function evaluateSchedules(schedules, now = new Date()) {
  const sorted = sortSchedules(schedules);
  const totalStages = sorted.length;
  const finishedCount = sorted.filter((s) => s.actualEnd !== null && s.actualEnd !== undefined).length;
  const currentIndex = sorted.findIndex((s) => !s.actualEnd);
  const current = currentIndex >= 0 ? sorted[currentIndex] : null;

  let isOverdue = false;
  if (current) {
    if (current.actualStart) {
      isOverdue = new Date(current.plannedEnd) < now;
    } else {
      isOverdue = new Date(current.plannedStart) < now && new Date(current.plannedEnd) < now;
    }
  }

  return {
    sorted,
    totalStages,
    finishedCount,
    currentStageNumber: current ? currentIndex + 1 : totalStages,
    currentStageName: current ? current.stageMaster?.name || current.customName || '' : 'Selesai',
    isOverdue,
  };
}

/**
 * 2. GET /api/programs
 * Menampilkan daftar direktori program untuk tabel dashboard
 * Query filter: ?search=keyword&direktorat=DPPM&status=Ongoing&sumber_dana=DAPT
 */
async function getProgramsList(filter = {}) {
  const { search, direktorat, status, sumber_dana, sumberDana, tahunAnggaran, operatorDirektorat } = filter;
  const now = new Date();
  const where = { archivedAt: null };

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { deskripsi: { contains: search, mode: 'insensitive' } },
      { direktorat: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (direktorat) {
    if (operatorDirektorat && !inDirektoratScope(operatorDirektorat, direktorat)) return [];
    where.direktorat = { equals: direktorat, mode: 'insensitive' };
  }

  if (operatorDirektorat) {
    // Satu direktorat: perilaku lama (selalu dikunci ke direktorat akun).
    // Beberapa direktorat: pakai filter ?direktorat bila ada (sudah dicek di atas), selain itu semua cakupan.
    if (!Array.isArray(operatorDirektorat)) where.direktorat = operatorDirektorat;
    else if (!direktorat) where.direktorat = direktoratFilter(operatorDirektorat);
  }

  const requestedFase = mapStatusToFase(status);

  const dana = sumber_dana || sumberDana;
  if (dana) {
    const upperDana = String(dana).trim().toUpperCase();
    if (['DAPT', 'DAPL', 'APBN'].includes(upperDana)) {
      where.sumberDana = upperDana;
    }
  }

  if (tahunAnggaran) {
    where.tahunAnggaran = Number(tahunAnggaran);
  }

  const programs = await prisma.program.findMany({
    where,
    include: {
      stageSchedules: {
        include: { stageMaster: { select: { order: true, name: true } } },
      },
      proposals: { where: { archivedAt: null }, select: {
        danaDisetujui: true, pencairans: { where: { status: { in: CAIR_STATUSES } }, select: { jumlah: true, status: true } },
      } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const result = programs.map((program) => {
    const evaluation = evaluateSchedules(program.stageSchedules || [], now);
    const progressPercentage =
      evaluation.totalStages > 0
        ? Number(((evaluation.finishedCount / evaluation.totalStages) * 100).toFixed(1))
        : 0;

    return {
      id: program.id,
      nama_program: program.name,
      direktorat: program.direktorat,
      sumber_dana: program.sumberDana,
      status: resolveProgramStatus(program.fase, program.stageSchedules || []),
      progress_percentage: progressPercentage,
      is_overdue: evaluation.isOverdue,
      tahun_pelaksanaan: program.tahunAnggaran,
      total_anggaran: resolveAnggaran(program),
      ...financialFields(program),
      total_proposal_count: (program.proposals || []).length,
      deskripsi: program.deskripsi || '',
      total_tahapan: evaluation.totalStages,
      tahapan_selesai: evaluation.finishedCount,
      tahap_aktif: {
        nomor: evaluation.currentStageNumber,
        nama: evaluation.currentStageName,
      },
    };
  });

  return requestedFase
    ? result.filter((program) => mapStatusToFase(program.status) === requestedFase)
    : result;
}

/**
 * 3. GET /api/programs/:id/detail
 * Menarik informasi dasar program & total_proposal_count
 */
async function getProgramDetail(programId, operatorDirektorat) {
  if (!programId) {
    throw badRequest('Program ID wajib disertakan.');
  }

  const program = await prisma.program.findFirst({
    where: { id: programId, archivedAt: null, ...(operatorDirektorat ? { direktorat: direktoratFilter(operatorDirektorat) } : {}) },
    include: {
      proposals: {
        where: { archivedAt: null },
        select: {
          id: true,
          danaDisetujui: true,
          pencairans: { where: { status: { in: CAIR_STATUSES } }, select: { jumlah: true, status: true } },
        },
      },
    },
  });

  if (!program) {
    throw notFound('Program tidak ditemukan.');
  }

  return {
    id: program.id,
    nama_program: program.name,
    direktorat: program.direktorat,
    sumber_dana: program.sumberDana,
    status: mapFaseToStatus(program.fase),
    tahun_pelaksanaan: program.tahunAnggaran,
    total_anggaran: resolveAnggaran(program),
    total_dana_proposal: sumDana(program.proposals || []),
    ...financialFields(program),
    pagu: program.pagu !== null && program.pagu !== undefined ? Number(program.pagu) : null,
    deskripsi:
      program.deskripsi ||
      `Program ${program.name} di bawah naungan Direktorat ${program.direktorat} dengan sumber pendanaan ${program.sumberDana}.`,
    total_proposal_count: (program.proposals || []).length,
  };
}

/**
 * 4. GET /api/programs/:id/stages
 * Menampilkan timeline vertikal tahapan program beserta dokumen terlampir pada stage
 */
async function getProgramStages(programId, operatorDirektorat) {
  if (!programId) {
    throw badRequest('Program ID wajib disertakan.');
  }

  const now = new Date();

  const program = await prisma.program.findFirst({
    where: { id: programId, archivedAt: null, ...(operatorDirektorat ? { direktorat: direktoratFilter(operatorDirektorat) } : {}) },
    include: {
      stageSchedules: {
        include: {
          stageMaster: true,
          attachedDocument: true,
        },
      },
    },
  });

  if (!program) {
    throw notFound('Program tidak ditemukan.');
  }

  const sorted = sortSchedules(program.stageSchedules || []);
  const currentIndex = sorted.findIndex((s) => !s.actualEnd);

  return sorted.map((schedule, index) => {
    const plannedStart = schedule.plannedStart;
    const plannedEnd = schedule.plannedEnd;
    const actualStart = schedule.actualStart;
    const actualEnd = schedule.actualEnd;

    let status = 'Belum Mulai';
    let isOverdue = false;

    if (actualEnd) {
      status = 'Selesai';
      if (new Date(actualEnd) > new Date(plannedEnd)) {
        isOverdue = true;
      }
    } else if (actualStart || index === currentIndex) {
      status = 'Sedang Berjalan';
      if (now > new Date(plannedEnd)) {
        isOverdue = true;
      }
    } else if (now > new Date(plannedEnd)) {
      isOverdue = true;
    }

    const doc = schedule.attachedDocument;
    const attachedDocument = actualEnd && doc
      ? {
          id: doc.id,
          file_name: doc.fileName,
          url: doc.fileUrl,
          uploaded_at: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null,
        }
      : null;

    return {
      schedule_id: schedule.id,
      stage_master_id: schedule.stageMasterId ?? null,
      stage_no: index + 1,
      master_order: schedule.stageMaster?.order ?? null,
      custom_after_order: schedule.isCustom ? schedule.customOrder ?? null : null,
      stage_name: schedule.stageMaster?.name || schedule.customName || '',
      category: schedule.stageMaster?.category || schedule.customCategory || null,
      is_custom: Boolean(schedule.isCustom),
      is_current: index === currentIndex,
      start_date: formatDate(actualStart || plannedStart),
      end_date: formatDate(actualEnd || plannedEnd),
      planned_start: formatDate(plannedStart),
      planned_end: formatDate(plannedEnd),
      actual_start: formatDate(actualStart),
      actual_end: formatDate(actualEnd),
      is_revised: Boolean(schedule.isRevised),
      revision_reason: schedule.revisionReason || null,
      status,
      is_overdue: isOverdue,
      attached_document: attachedDocument,
    };
  });
}

module.exports = {
  getSummary,
  getProgramsList,
  getProgramDetail,
  getProgramStages,
  // util yang dipakai modul admin
  sortSchedules,
  effectiveOrder,
};
