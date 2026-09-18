// File: proposal.services.js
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
 * Reusable helper untuk membangun Prisma where object secara kondisional
 * Digunakan oleh summary, list (table), dan count query
 */
function buildProposalWhere(filters = {}) {
  const { search, program_id, programId, direktorat, status, sumber_dana, sumberDana } = filters;
  const where = {};
  const andConditions = [];

  // Filter: search (Global Search dengan operator OR case-insensitive)
  if (search && search.trim()) {
    const keyword = search.trim();
    andConditions.push({
      OR: [
        { judulRiset: { contains: keyword, mode: 'insensitive' } },
        { namaPeneliti: { contains: keyword, mode: 'insensitive' } },
        { program: { name: { contains: keyword, mode: 'insensitive' } } },
        { perguruanTinggi: { name: { contains: keyword, mode: 'insensitive' } } },
      ],
    });
  }

  // Filter: program_id
  const progId = program_id || programId;
  if (progId) {
    andConditions.push({ programId: progId });
  }

  // Filter: direktorat (relasi ke model program)
  if (direktorat && direktorat.trim()) {
    andConditions.push({
      program: {
        direktorat: { contains: direktorat.trim(), mode: 'insensitive' },
      },
    });
  }

  // Filter: sumber_dana (relasi ke model program enum DAPT / DAPL)
  const dana = sumber_dana || sumberDana;
  if (dana && dana.trim()) {
    const upperDana = dana.trim().toUpperCase();
    if (['DAPT', 'DAPL'].includes(upperDana)) {
      andConditions.push({
        program: {
          sumberDana: upperDana,
        },
      });
    }
  }

  // Filter: status (Aktif / Selesai)
  if (status && status.trim()) {
    const statusUpper = status.trim().toUpperCase();
    if (statusUpper === 'SELESAI' || statusUpper === 'FINISHED') {
      andConditions.push({
        OR: [
          { program: { fase: 'SELESAI' } },
          { currentStage: { order: { gte: 20 } } },
        ],
      });
    } else if (statusUpper === 'AKTIF' || statusUpper === 'ONGOING') {
      andConditions.push({
        program: { fase: { not: 'SELESAI' } },
      });
    }
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  return where;
}

/**
 * 1. GET /api/proposals/summary
 * Menyajikan statistik dinamis (reaktif terhadap filter aktif):
 * - top_stats: { total_proposal, total_peneliti, total_instansi }
 * - stage_stats: [ { tahap, selesai, berjalan } ]
 */
async function getProposalsSummary(filters = {}) {
  const where = buildProposalWhere(filters);

  // A. Top Stats: total_proposal, distinct peneliti, distinct instansi
  const [totalProposal, distinctPeneliti, distinctInstansi] = await Promise.all([
    prisma.proposal.count({ where }),
    prisma.proposal.groupBy({
      by: ['namaPeneliti'],
      where,
    }),
    prisma.proposal.groupBy({
      by: ['perguruanTinggiId'],
      where,
    }),
  ]);

  // B. Master Stage Proposal (scope: PROPOSAL, order 16-20)
  const proposalStages = await prisma.stageMaster.findMany({
    where: { scope: 'PROPOSAL' },
    orderBy: { order: 'asc' },
  });

  // Ambil proposal yang tersaring filter beserta currentStage
  const proposals = await prisma.proposal.findMany({
    where,
    select: {
      id: true,
      currentStageId: true,
      currentStage: {
        select: {
          id: true,
          order: true,
        },
      },
      stageSchedules: {
        select: {
          stageMasterId: true,
          actualStart: true,
          actualEnd: true,
        },
      },
    },
  });

  // Hitung selesai & berjalan per tahap
  const stageStats = proposalStages.map((stage) => {
    let selesai = 0;
    let berjalan = 0;

    for (const p of proposals) {
      const schedule = (p.stageSchedules || []).find((s) => s.stageMasterId === stage.id);

      if (schedule && schedule.actualEnd) {
        selesai += 1;
      } else if (schedule && schedule.actualStart && !schedule.actualEnd) {
        berjalan += 1;
      } else if (p.currentStage) {
        if (p.currentStage.order > stage.order) {
          selesai += 1;
        } else if (p.currentStage.order === stage.order) {
          berjalan += 1;
        }
      }
    }

    return {
      tahap: stage.name,
      selesai,
      berjalan,
    };
  });

  return {
    top_stats: {
      total_proposal: totalProposal,
      total_peneliti: distinctPeneliti.length,
      total_instansi: distinctInstansi.length,
    },
    stage_stats: stageStats,
  };
}

/**
 * 2. GET /api/proposals
 * Menampilkan daftar direktori proposal untuk tabel dengan dukungan paginasi & filter dinamis
 */
async function getProposalsList(queryParams = {}) {
  const { page = 1, limit = 10 } = queryParams;

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
  const skip = (parsedPage - 1) * parsedLimit;

  const where = buildProposalWhere(queryParams);

  const [totalData, proposals] = await Promise.all([
    prisma.proposal.count({ where }),
    prisma.proposal.findMany({
      where,
      skip,
      take: parsedLimit,
      include: {
        program: {
          select: {
            name: true,
            direktorat: true,
            sumberDana: true,
            fase: true,
          },
        },
        perguruanTinggi: {
          select: {
            name: true,
          },
        },
        currentStage: {
          select: {
            order: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  const totalPages = Math.ceil(totalData / parsedLimit) || 1;

  const data = proposals.map((p) => {
    let status = 'Aktif';
    if (p.program?.fase === 'SELESAI' || (p.currentStage && p.currentStage.order >= 20)) {
      status = 'Selesai';
    }

    return {
      id: p.id,
      judul_proposal: p.judulRiset,
      nama_program: p.program?.name || '-',
      peneliti_ketua: p.namaPeneliti,
      perguruan_tinggi: p.perguruanTinggi?.name || '-',
      direktorat: p.program?.direktorat || '-',
      sumber_dana: p.program?.sumberDana || '-',
      status,
    };
  });

  return {
    data,
    meta: {
      total_data: totalData,
      current_page: parsedPage,
      total_pages: totalPages,
      limit: parsedLimit,
    },
  };
}

/**
 * 3. GET /api/proposals/:id/detail
 * Menyajikan seluruh informasi spesifik dari satu proposal (informasi umum & tahapan)
 */
async function getProposalDetail(proposalId) {
  if (!proposalId) {
    throw badRequest('Proposal ID wajib disertakan.');
  }

  const proposal = await prisma.proposal.findUnique({
    where: { id: proposalId },
    include: {
      program: true,
      perguruanTinggi: true,
      currentStage: true,
      tags: {
        include: {
          tag: true,
        },
      },
      stageSchedules: {
        include: {
          stageMaster: true,
        },
      },
    },
  });

  if (!proposal) {
    throw notFound('Proposal tidak ditemukan.');
  }

  // Master tahapan PROPOSAL
  const proposalStages = await prisma.stageMaster.findMany({
    where: { scope: 'PROPOSAL' },
    orderBy: { order: 'asc' },
  });

  // Ekstrak tag kategori pertama atau default
  const kategori =
    proposal.tags?.[0]?.tag?.name ||
    proposal.currentStage?.category ||
    'Pangan & Pertanian';

  // Format array tahapan (nama_tahap, status) - TANPA data tanggal
  const currentOrder = proposal.currentStage?.order || 16;

  const tahapan = proposalStages.map((stage) => {
    const schedule = (proposal.stageSchedules || []).find(
      (s) => s.stageMasterId === stage.id
    );

    let stageStatus = 'Belum Mulai';
    if (schedule && schedule.actualEnd) {
      stageStatus = 'Selesai';
    } else if (schedule && schedule.actualStart && !schedule.actualEnd) {
      stageStatus = 'Aktif';
    } else if (currentOrder > stage.order) {
      stageStatus = 'Selesai';
    } else if (currentOrder === stage.order) {
      stageStatus = 'Aktif';
    }

    return {
      nama_tahap: stage.name,
      status: stageStatus,
    };
  });

  return {
    informasi: {
      judul_proposal: proposal.judulRiset,
      ketua_peneliti: proposal.namaPeneliti,
      direktorat: proposal.program?.direktorat || '-',
      tahun: String(proposal.program?.tahunAnggaran || ''),
      wilayah: proposal.perguruanTinggi?.province || '-',
      abstrak: proposal.abstrak || '-',
      nama_program: proposal.program?.name || '-',
      perguruan_tinggi: proposal.perguruanTinggi?.name || '-',
      sumber_dana: proposal.program?.sumberDana || '-',
      kategori,
    },
    tahapan,
  };
}

module.exports = {
  buildProposalWhere,
  getProposalsSummary,
  getProposalsList,
  getProposalDetail,
};

