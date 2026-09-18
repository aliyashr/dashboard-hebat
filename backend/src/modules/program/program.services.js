// File: program.services.js
const prisma = require('../../config/prisma');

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
  if (upper === 'ONGOING' || upper === 'BERJALAN') return 'BERJALAN';
  if (upper === 'FINISHED' || upper === 'SELESAI') return 'SELESAI';
  return undefined;
}

/**
 * 1. GET /api/programs/summary
 * Menyajikan data untuk deretan card atas dan grafik di dashboard:
 * - status_count: { total, perumusan, ongoing, finished }
 * - direktorat_stats: [ { name, count, anggaran } ]
 * - anggaran_overlay: { total_pagu, total_realisasi, persentase_realisasi }
 * - warning_stats: { total_overdue_programs }
 */
async function getSummary(filters = {}) {
  const now = new Date();
  const where = {};

  if (filters.tahunAnggaran) {
    where.tahunAnggaran = Number(filters.tahunAnggaran);
  }

  // A. Status Count
  const [total, perumusan, ongoing, finished] = await Promise.all([
    prisma.program.count({ where }),
    prisma.program.count({ where: { ...where, fase: 'PERUMUSAN' } }),
    prisma.program.count({ where: { ...where, fase: 'BERJALAN' } }),
    prisma.program.count({ where: { ...where, fase: 'SELESAI' } }),
  ]);

  // B. Direktorat Stats & Pagu
  const programsWithProposals = await prisma.program.findMany({
    where,
    select: {
      id: true,
      direktorat: true,
      proposals: {
        select: {
          danaDisetujui: true,
        },
      },
    },
  });

  const direktoratMap = new Map();
  let totalPagu = 0;

  for (const prog of programsWithProposals) {
    const dirName = prog.direktorat || 'Lainnya';
    const progAnggaran = (prog.proposals || []).reduce(
      (sum, p) => sum + Number(p.danaDisetujui || 0),
      0
    );
    totalPagu += progAnggaran;

    if (!direktoratMap.has(dirName)) {
      direktoratMap.set(dirName, { name: dirName, count: 0, anggaran: 0 });
    }
    const stat = direktoratMap.get(dirName);
    stat.count += 1;
    stat.anggaran += progAnggaran;
  }

  const direktoratStats = Array.from(direktoratMap.values());

  // C. Anggaran Overlay (Realisasi dari model Pencairan)
  const cairAgg = await prisma.pencairan.aggregate({
    _sum: { jumlah: true },
    where: {
      status: { in: ['CAIR_KE_PT', 'CAIR_KE_PENELITI'] },
      ...(filters.tahunAnggaran
        ? { proposal: { program: { tahunAnggaran: Number(filters.tahunAnggaran) } } }
        : {}),
    },
  });

  let totalRealisasi = Number(cairAgg?._sum?.jumlah || 0);
  if (totalRealisasi === 0) {
    const allCair = await prisma.pencairan.aggregate({
      _sum: { jumlah: true },
      where: filters.tahunAnggaran
        ? { proposal: { program: { tahunAnggaran: Number(filters.tahunAnggaran) } } }
        : {},
    });
    totalRealisasi = Number(allCair?._sum?.jumlah || 0);
  }

  const persentaseRealisasi =
    totalPagu > 0 ? Number(((totalRealisasi / totalPagu) * 100).toFixed(1)) : 0;

  // D. Warning Stats (total_overdue_programs)
  // Mencari program yang memiliki setidaknya 1 tahapan aktif (ongoing) di mana current_date > planned_end_date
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
      total,
      perumusan,
      ongoing,
      finished,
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
 * 2. GET /api/programs
 * Menampilkan daftar direktori program untuk tabel dashboard
 * Query filter: ?search=keyword&direktorat=DPPM&status=Ongoing&sumber_dana=DAPT
 */
async function getProgramsList(filter = {}) {
  const { search, direktorat, status, sumber_dana, sumberDana, tahunAnggaran } = filter;
  const now = new Date();
  const where = {};

  if (search) {
    where.name = { contains: search, mode: 'insensitive' };
  }

  if (direktorat) {
    where.direktorat = { contains: direktorat, mode: 'insensitive' };
  }

  const requestedFase = mapStatusToFase(status);
  if (requestedFase) {
    where.fase = requestedFase;
  }

  const dana = sumber_dana || sumberDana;
  if (dana) {
    const upperDana = String(dana).trim().toUpperCase();
    if (['DAPT', 'DAPL'].includes(upperDana)) {
      where.sumberDana = upperDana;
    }
  }

  if (tahunAnggaran) {
    where.tahunAnggaran = Number(tahunAnggaran);
  }

  const totalMasterStages = await prisma.stageMaster.count({
    where: { scope: 'PROGRAM' },
  });

  const programs = await prisma.program.findMany({
    where,
    include: {
      stageSchedules: {
        orderBy: {
          stageMaster: {
            order: 'asc',
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return programs.map((program) => {
    const schedules = program.stageSchedules || [];
    const totalStages = schedules.length > 0 ? schedules.length : totalMasterStages || 15;
    const finishedCount = schedules.filter((s) => s.actualEnd !== null).length;

    // progress_percentage = (jumlah tahapan selesai / total tahapan) * 100
    const progressPercentage =
      totalStages > 0 ? Number(((finishedCount / totalStages) * 100).toFixed(1)) : 0;

    // is_overdue bernilai true jika tahapan yang sedang berjalan (in-progress) sudah melewati deadline
    const ongoingSchedule = schedules.find(
      (s) => s.actualStart !== null && s.actualEnd === null
    );

    let isOverdue = false;
    if (ongoingSchedule) {
      if (new Date(ongoingSchedule.plannedEnd) < now) {
        isOverdue = true;
      }
    } else {
      // Jika belum ada tahapan yang ditandai actualStart, periksa tahapan pertama yang belum selesai
      const firstPending = schedules.find((s) => s.actualEnd === null);
      if (firstPending && new Date(firstPending.plannedStart) < now) {
        isOverdue = true;
      }
    }

    return {
      id: program.id,
      nama_program: program.name,
      direktorat: program.direktorat,
      sumber_dana: program.sumberDana,
      status: mapFaseToStatus(program.fase),
      progress_percentage: progressPercentage,
      is_overdue: isOverdue,
    };
  });
}

/**
 * 3. GET /api/programs/:id/detail
 * Menarik informasi dasar program & total_proposal_count
 */
async function getProgramDetail(programId) {
  if (!programId) {
    throw badRequest('Program ID wajib disertakan.');
  }

  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      proposals: {
        select: {
          id: true,
          danaDisetujui: true,
        },
      },
    },
  });

  if (!program) {
    throw notFound('Program tidak ditemukan.');
  }

  const totalAnggaran = (program.proposals || []).reduce(
    (sum, p) => sum + Number(p.danaDisetujui || 0),
    0
  );

  return {
    id: program.id,
    nama_program: program.name,
    direktorat: program.direktorat,
    sumber_dana: program.sumberDana,
    status: mapFaseToStatus(program.fase),
    tahun_pelaksanaan: program.tahunAnggaran,
    total_anggaran: totalAnggaran,
    deskripsi: `Program ${program.name} di bawah naungan Direktorat ${program.direktorat} dengan sumber pendanaan ${program.sumberDana}.`,
    total_proposal_count: (program.proposals || []).length,
  };
}

/**
 * 4. GET /api/programs/:id/stages
 * Menampilkan timeline vertikal tahapan program beserta dokumen terlampir pada stage
 */
async function getProgramStages(programId) {
  if (!programId) {
    throw badRequest('Program ID wajib disertakan.');
  }

  const now = new Date();

  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      stageSchedules: {
        include: {
          stageMaster: true,
          attachedDocument: true,
        },
        orderBy: {
          stageMaster: {
            order: 'asc',
          },
        },
      },
    },
  });

  if (!program) {
    throw notFound('Program tidak ditemukan.');
  }

  return (program.stageSchedules || []).map((schedule) => {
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
    } else if (actualStart) {
      status = 'Sedang Berjalan';
      if (now > new Date(plannedEnd)) {
        isOverdue = true;
      }
    } else {
      status = 'Belum Mulai';
      if (now > new Date(plannedStart)) {
        isOverdue = true;
      }
    }

    const doc = schedule.attachedDocument;
    const attachedDocument = doc
      ? {
          id: doc.id,
          file_name: doc.fileName,
          url: doc.fileUrl,
        }
      : null;

    return {
      stage_no: schedule.stageMaster?.order || 0,
      stage_name: schedule.stageMaster?.name || '',
      start_date: formatDate(actualStart || plannedStart),
      end_date: formatDate(actualEnd || plannedEnd),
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
};
