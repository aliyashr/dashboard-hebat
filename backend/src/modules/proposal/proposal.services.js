// File: proposal.services.js
const prisma = require('../../config/prisma');
const { direktoratFilter } = require('../../utils/direktoratScope');

const OUTPUT_TYPES = ['PATEN', 'PUBLIKASI_JURNAL', 'PROTOTIPE', 'LAINNYA'];
const CAIR_STATUSES = ['CAIR_KE_PT', 'CAIR_KE_PENELITI'];

function mapPencairan(pencairans = []) {
  const result = { TAHAP_1: null, TAHAP_2: null };
  for (const c of pencairans) {
    result[c.tahap] = {
      status: c.status,
      jumlah: Number(c.jumlah || 0),
      tanggal_cair: c.tanggalCair ? new Date(c.tanggalCair).toISOString().split('T')[0] : null,
      catatan: c.catatan || null,
    };
  }
  return result;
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
 * Reusable helper untuk membangun Prisma where object secara kondisional
 * Digunakan oleh summary, list (table), dan count query
 */
function buildProposalWhere(filters = {}) {
  const {
    search,
    program_id,
    programId,
    direktorat,
    status,
    sumber_dana,
    sumberDana,
    institusi,
    output,
    tahun,
    operatorDirektorat,
  } = filters;
  const where = {
    archivedAt: null,
    program: { archivedAt: null },
  };
  const andConditions = [];

  if (operatorDirektorat) {
    andConditions.push({
      program: {
        archivedAt: null,
        direktorat: direktoratFilter(operatorDirektorat, { insensitive: true }),
      },
    });
  }

  // Filter: search (Global Search dengan operator OR case-insensitive)
  if (search && search.trim()) {
    const keyword = search.trim();
    andConditions.push({
      OR: [
        { judulRiset: { contains: keyword, mode: 'insensitive' } },
        { namaPeneliti: { contains: keyword, mode: 'insensitive' } },
        { program: { name: { contains: keyword, mode: 'insensitive' } } },
        { perguruanTinggi: { name: { contains: keyword, mode: 'insensitive' } } },
        { abstrak: { contains: keyword, mode: 'insensitive' } },
      ],
    });
  }

  // Filter: institusi (nama perguruan tinggi persis)
  if (institusi && institusi.trim()) {
    andConditions.push({
      perguruanTinggi: { name: { equals: institusi.trim(), mode: 'insensitive' } },
    });
  }

  // Filter: jenis luaran (ProposalOutput.type)
  if (output && output.trim()) {
    const upperOutput = output.trim().toUpperCase();
    if (OUTPUT_TYPES.includes(upperOutput)) {
      andConditions.push({ outputs: { some: { type: upperOutput } } });
    }
  }

  // Filter: tahun anggaran program
  if (tahun && Number(tahun)) {
    andConditions.push({ program: { tahunAnggaran: Number(tahun) } });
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
        direktorat: { equals: direktorat.trim(), mode: 'insensitive' },
      },
    });
  }

  // Filter: sumber_dana (relasi ke model program enum DAPT / DAPL)
  const dana = sumber_dana || sumberDana;
  if (dana && dana.trim()) {
    const upperDana = dana.trim().toUpperCase();
    if (['DAPT', 'DAPL', 'APBN'].includes(upperDana)) {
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
  const [totalProposal, distinctPeneliti, distinctInstansi, danaAgg, cairAgg, distinctProgram] = await Promise.all([
    prisma.proposal.count({ where }),
    prisma.proposal.groupBy({
      by: ['namaPeneliti'],
      where,
    }),
    prisma.proposal.groupBy({
      by: ['perguruanTinggiId'],
      where,
    }),
    prisma.proposal.aggregate({ _sum: { danaDisetujui: true }, where }),
    prisma.pencairan.groupBy({
      by: ['tahap'],
      _sum: { jumlah: true },
      where: { status: { in: CAIR_STATUSES }, proposal: where },
    }),
    prisma.proposal.groupBy({ by: ['programId'], where }),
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
      stage_id: stage.id,
      order: stage.order,
      selesai,
      berjalan,
    };
  });

  const totalDana = Number(danaAgg?._sum?.danaDisetujui || 0);
  // Dana cair per tahap pencairan (TAHAP_1 = 70%, TAHAP_2 = 30%).
  const cairPerTahap = (tahap) =>
    Number((cairAgg || []).find((row) => row.tahap === tahap)?._sum?.jumlah || 0);
  const cairTahap1 = cairPerTahap('TAHAP_1');
  const cairTahap2 = cairPerTahap('TAHAP_2');
  const totalCair = cairTahap1 + cairTahap2;

  return {
    top_stats: {
      total_proposal: totalProposal,
      total_peneliti: distinctPeneliti.length,
      total_instansi: distinctInstansi.length,
      total_program: (distinctProgram || []).length,
    },
    keuangan: {
      total_dana_disetujui: totalDana,
      total_dana_cair: totalCair,
      total_cair_tahap_1: cairTahap1,
      total_cair_tahap_2: cairTahap2,
      total_belum_cair: Math.max(0, totalDana - totalCair),
      persentase_cair: totalDana > 0 ? Number(((totalCair / totalDana) * 100).toFixed(1)) : 0,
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
            id: true,
            order: true,
            name: true,
          },
        },
        outputs: { select: { type: true, description: true } },
        tags: { include: { tag: { select: { name: true } } } },
        pencairans: true,
      },
      orderBy: [{ createdAt: 'desc' }, { judulRiset: 'asc' }],
    }),
  ]);

  const totalPages = Math.ceil(totalData / parsedLimit) || 1;
  const lastOrder = 20;

  const data = proposals.map((p) => {
    let status = 'Aktif';
    if (p.program?.fase === 'SELESAI' || (p.currentStage && p.currentStage.order >= lastOrder)) {
      status = 'Selesai';
    }

    return {
      id: p.id,
      judul_proposal: p.judulRiset,
      nama_program: p.program?.name || '-',
      program_id: p.programId,
      peneliti_ketua: p.namaPeneliti,
      perguruan_tinggi: p.perguruanTinggi?.name || '-',
      direktorat: p.program?.direktorat || '-',
      sumber_dana: p.program?.sumberDana || '-',
      status,
      dana_disetujui: Number(p.danaDisetujui || 0),
      abstrak: p.abstrak || '',
      luaran: (p.outputs || []).map((o) => o.type),
      kategori: (p.tags || []).map((t) => t.tag?.name).filter(Boolean),
      tahap: p.currentStage
        ? { id: p.currentStage.id, order: p.currentStage.order, nama: p.currentStage.name }
        : null,
      pencairan: mapPencairan(p.pencairans || []),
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
async function getProposalDetail(proposalId, operatorDirektorat) {
  if (!proposalId) {
    throw badRequest('Proposal ID wajib disertakan.');
  }

  const proposal = await prisma.proposal.findFirst({
    where: {
      id: proposalId,
      archivedAt: null,
      ...(operatorDirektorat && {
        program: { direktorat: direktoratFilter(operatorDirektorat, { insensitive: true }) },
      }),
    },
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
      outputs: true,
      pencairans: true,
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

  // Ekstrak tag kategori pertama (tanpa nilai karangan jika kosong)
  const kategori = proposal.tags?.[0]?.tag?.name || null;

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
      stage_id: stage.id,
      order: stage.order,
      nama_tahap: stage.name,
      status: stageStatus,
      planned_end: schedule?.plannedEnd ? new Date(schedule.plannedEnd).toISOString().split('T')[0] : null,
      actual_end: schedule?.actualEnd ? new Date(schedule.actualEnd).toISOString().split('T')[0] : null,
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
      program_id: proposal.programId,
      dana_disetujui: Number(proposal.danaDisetujui || 0),
      luaran: (proposal.outputs || []).map((o) => ({ type: o.type, description: o.description || null })),
      tags: (proposal.tags || []).map((t) => t.tag?.name).filter(Boolean),
      data_tambahan: proposal.sourceRowData || null,
    },
    tahapan,
    pencairan: mapPencairan(proposal.pencairans || []),
  };
}

/**
 * 4. GET /api/proposals/filters
 * Opsi dropdown filter yang berasal dari data nyata di database.
 */
async function getProposalFilterOptions(operatorDirektorat) {
  const programWhere = {
    archivedAt: null,
    ...(operatorDirektorat && {
      direktorat: direktoratFilter(operatorDirektorat, { insensitive: true }),
    }),
  };
  const institutionWhere = {
    proposals: {
      some: {
        archivedAt: null,
        program: {
          archivedAt: null,
          ...(operatorDirektorat && {
            direktorat: direktoratFilter(operatorDirektorat, { insensitive: true }),
          }),
        },
      },
    },
  };
  const [programs, institutions, stages] = await Promise.all([
    prisma.program.findMany({
      where: programWhere,
      select: { id: true, name: true, direktorat: true, tahunAnggaran: true },
      orderBy: { name: 'asc' },
    }),
    prisma.perguruanTinggi.findMany({
      where: institutionWhere,
      select: { name: true },
      orderBy: { name: 'asc' },
    }),
    prisma.stageMaster.findMany({
      where: { scope: 'PROPOSAL' },
      orderBy: { order: 'asc' },
      select: { id: true, order: true, name: true },
    }),
  ]);

  return {
    direktorat: Array.from(new Set(programs.map((p) => p.direktorat))).sort(),
    institusi: institutions.map((i) => i.name),
    program: programs.map((p) => ({ id: p.id, nama: p.name, direktorat: p.direktorat })),
    tahun: Array.from(new Set(programs.map((p) => p.tahunAnggaran))).sort(),
    luaran: OUTPUT_TYPES,
    tahapan: stages.map((s) => ({ id: s.id, order: s.order, nama: s.name })),
  };
}

module.exports = {
  getProposalFilterOptions,
  buildProposalWhere,
  getProposalsSummary,
  getProposalsList,
  getProposalDetail,
};

