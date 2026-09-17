const prisma = require('../config/prisma');

/**
 * Format tanggal ke format YYYY-MM-DD
 */
function formatDate(date) {
  if (!date) return null;
  const d = new Date(date);
  return d.toISOString().split('T')[0];
}

/**
 * 1. GET /api/programs/summary
 * Menampilkan 4 metrik utama dashboard ringkasan program:
 * - total_programs (perumusan, berjalan, selesai)
 * - funding_source (dapt, dapl)
 * - total_anggaran_tersalurkan (agregasi _sum dari pencairan proposal)
 * - total_terhambat (jumlah program dengan tahap in-progress melebihi plannedEnd)
 */
async function getSummary() {
  const now = new Date();

  // 1. Metrik Total Program berdasarkan Fase
  const [perumusan, berjalan, selesai] = await Promise.all([
    prisma.program.count({ where: { fase: 'PERUMUSAN' } }),
    prisma.program.count({ where: { fase: 'BERJALAN' } }),
    prisma.program.count({ where: { fase: 'SELESAI' } }),
  ]);

  // 2. Metrik Sumber Dana (DAPT / DAPL)
  const [dapt, dapl] = await Promise.all([
    prisma.program.count({ where: { sumberDana: 'DAPT' } }),
    prisma.program.count({ where: { sumberDana: 'DAPL' } }),
  ]);

  // 3. Total Anggaran Tersalurkan
  // Menghitung _sum nominal pencairan di model Pencairan proposal (status pencairan cair)
  const cairAgg = await prisma.pencairan.aggregate({
    _sum: {
      jumlah: true,
    },
    where: {
      status: {
        in: ['CAIR_KE_PT', 'CAIR_KE_PENELITI'],
      },
    },
  });

  // Jika tidak ada filter status pencairan atau nilainya 0, coba periksa semua pencairan yang sudah tercatat
  let totalAnggaranTersalurkan = Number(cairAgg._sum.jumlah || 0);
  if (totalAnggaranTersalurkan === 0) {
    const allPencairan = await prisma.pencairan.aggregate({
      _sum: { jumlah: true },
    });
    totalAnggaranTersalurkan = Number(allPencairan._sum.jumlah || 0);
  }

  // 4. Total Terhambat
  // Program di mana tanggal hari ini melebihi tenggat waktu (plannedEnd) pada tahap yang berstatus in-progress
  // Tahap in-progress didefinisikan: actualStart != null && actualEnd == null
  const totalTerhambat = await prisma.program.count({
    where: {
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
    total_programs: {
      perumusan,
      berjalan,
      selesai,
    },
    funding_source: {
      dapt,
      dapl,
    },
    total_anggaran_tersalurkan: totalAnggaranTersalurkan,
    total_terhambat: totalTerhambat,
  };
}

/**
 * 2. GET /api/programs/list
 * Menampilkan daftar program dengan informasi progres dan status
 */
async function getProgramsList(filter = {}) {
  const { fase, sumberDana, search } = filter;
  const now = new Date();

  const where = {};
  if (fase) where.fase = fase;
  if (sumberDana) where.sumberDana = sumberDana;
  if (search) {
    where.name = { contains: search, mode: 'insensitive' };
  }

  // Ambil total master stage PROGRAM sebagai acuan default total_stages
  const totalMasterStages = await prisma.stageMaster.count({
    where: { scope: 'PROGRAM' },
  });

  const programs = await prisma.program.findMany({
    where,
    include: {
      stageSchedules: {
        include: {
          stageMaster: true,
        },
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
    const totalStages = schedules.length > 0 ? schedules.length : totalMasterStages;

    // Menentukan tahapan saat ini (current stage):
    // Prioritas 1: Tahap yang sedang berjalan (actualStart != null && actualEnd == null)
    // Prioritas 2: Tahap pertama yang belum selesai (actualEnd == null)
    // Prioritas 3: Tahap terakhir jika semua telah selesai
    let currentSchedule = schedules.find((s) => s.actualStart !== null && s.actualEnd === null);
    if (!currentSchedule) {
      currentSchedule = schedules.find((s) => s.actualEnd === null) || schedules[schedules.length - 1];
    }

    const currentStageName = currentSchedule?.stageMaster?.name || 'Belum Ditentukan';
    const progressIndex = currentSchedule?.stageMaster?.order || 1;

    // Evaluasi Status Program: "On Track" | "Terhambat" | "Selesai"
    let status = 'On Track';
    if (program.fase === 'SELESAI') {
      status = 'Selesai';
    } else if (currentSchedule) {
      if (currentSchedule.actualStart && !currentSchedule.actualEnd && new Date(currentSchedule.plannedEnd) < now) {
        status = 'Terhambat';
      } else if (!currentSchedule.actualStart && new Date(currentSchedule.plannedStart) < now) {
        status = 'Terhambat';
      }
    }

    return {
      id: program.id,
      nama_program: program.name,
      sumber_dana: program.sumberDana,
      current_stage_name: currentStageName,
      progress_index: progressIndex,
      total_stages: totalStages,
      status,
    };
  });
}

/**
 * 3. GET /api/programs/:id/timeline
 * Menampilkan drill-down jadwal (rencana vs realisasi) untuk seluruh tahapan program spesifik
 */
async function getProgramTimeline(programId) {
  const now = new Date();

  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      stageSchedules: {
        include: {
          stageMaster: true,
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
    const error = new Error('Program tidak ditemukan');
    error.statusCode = 404;
    throw error;
  }

  let isProgramLate = false;

  const stages = (program.stageSchedules || []).map((schedule) => {
    const plannedStart = schedule.plannedStart;
    const plannedEnd = schedule.plannedEnd;
    const actualStart = schedule.actualStart;
    const actualEnd = schedule.actualEnd;

    let stageStatus = 'Belum Mulai';

    if (actualEnd) {
      if (new Date(actualEnd) <= new Date(plannedEnd)) {
        stageStatus = 'Selesai Tepat Waktu';
      } else {
        stageStatus = 'Selesai Terlambat';
        isProgramLate = true;
      }
    } else if (actualStart) {
      if (now > new Date(plannedEnd)) {
        stageStatus = 'Terhambat';
        isProgramLate = true;
      } else {
        stageStatus = 'Sedang Berjalan';
      }
    } else {
      if (now > new Date(plannedStart)) {
        stageStatus = 'Belum Mulai (Terlambat)';
        isProgramLate = true;
      } else {
        stageStatus = 'Belum Mulai';
      }
    }

    return {
      stage_no: schedule.stageMaster?.order || 0,
      stage_name: schedule.stageMaster?.name || '',
      planned_start: formatDate(plannedStart),
      planned_end: formatDate(plannedEnd),
      actual_start: formatDate(actualStart),
      actual_end: formatDate(actualEnd),
      status: stageStatus,
    };
  });

  // Jika ada tahapan in-progress yang terhambat, tandai program terlambat
  const hasInProgressDelay = stages.some((s) => s.status === 'Terhambat' || s.status === 'Belum Mulai (Terlambat)');
  if (hasInProgressDelay) {
    isProgramLate = true;
  }

  return {
    program_name: program.name,
    is_late: isProgramLate,
    stages,
  };
}

module.exports = {
  getSummary,
  getProgramsList,
  getProgramTimeline,
};

