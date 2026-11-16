// File: knowledge.services.js
const prisma = require('../../config/prisma');

const OUTPUT_TYPES = ['PATEN', 'PUBLIKASI_JURNAL', 'PROTOTIPE', 'LAINNYA'];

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
 * Reusable helper untuk membangun objek where Prisma secara kondisional
 * Digunakan secara konsisten oleh map-distribution, top-institutions, dan activities
 */
function buildKnowledgeWhere(filters = {}) {
  const { topik, institusi, wilayah, search, output } = filters;
  // Proposal arsip dan proposal di bawah program arsip tidak ikut ditampilkan
  const where = { archivedAt: null, program: { archivedAt: null } };
  const andConditions = [];

  // Filter: topik (relasi many-to-many ProposalTag -> ResearchTag)
  if (topik && topik.trim()) {
    const topicKeyword = topik.trim();
    andConditions.push({
      tags: {
        some: {
          tag: {
            name: {
              contains: topicKeyword,
              mode: 'insensitive',
            },
          },
        },
      },
    });
  }

  // Filter: institusi / perguruan tinggi
  if (institusi && institusi.trim()) {
    const instKeyword = institusi.trim();
    andConditions.push({
      perguruanTinggi: {
        name: {
          equals: instKeyword,
          mode: 'insensitive',
        },
      },
    });
  }

  // Filter: wilayah / provinsi
  if (wilayah && wilayah.trim()) {
    const regionKeyword = wilayah.trim();
    andConditions.push({
      perguruanTinggi: {
        province: {
          contains: regionKeyword,
          mode: 'insensitive',
        },
      },
    });
  }

  // Filter: jenis luaran inovasi
  if (output && output.trim() && OUTPUT_TYPES.includes(output.trim().toUpperCase())) {
    andConditions.push({ outputs: { some: { type: output.trim().toUpperCase() } } });
  }

  // Filter: search (Global search di judul, peneliti, abstrak)
  if (search && search.trim()) {
    const keyword = search.trim();
    andConditions.push({
      OR: [
        { judulRiset: { contains: keyword, mode: 'insensitive' } },
        { namaPeneliti: { contains: keyword, mode: 'insensitive' } },
        { abstrak: { contains: keyword, mode: 'insensitive' } },
        { perguruanTinggi: { name: { contains: keyword, mode: 'insensitive' } } },
      ],
    });
  }

  if (andConditions.length > 0) {
    where.AND = andConditions;
  }

  return where;
}

/**
 * 1. GET /api/knowledge/map-distribution
 * Agregasi jumlah kegiatan berdasarkan perguruan tinggi / wilayah untuk titik klaster peta
 */
async function getMapDistribution(filters = {}) {
  const where = buildKnowledgeWhere(filters);

  // Group by perguruanTinggiId untuk menghitung jumlah kegiatan per institusi
  const groupedInstitutions = await prisma.proposal.groupBy({
    by: ['perguruanTinggiId'],
    where,
    _count: {
      id: true,
    },
    orderBy: {
      _count: {
        id: 'desc',
      },
    },
  });

  if (groupedInstitutions.length === 0) {
    return { data: [] };
  }

  // Ambil detail PerguruanTinggi (nama, wilayah/provinsi, latitude, longitude)
  const ptIds = groupedInstitutions.map((g) => g.perguruanTinggiId);
  const ptDetails = await prisma.perguruanTinggi.findMany({
    where: {
      id: { in: ptIds },
    },
    select: {
      id: true,
      name: true,
      province: true,
      latitude: true,
      longitude: true,
    },
  });

  const ptMap = new Map(ptDetails.map((pt) => [pt.id, pt]));

  // Hitung jenis luaran per institusi (untuk popup peta)
  const outputRows = await prisma.proposalOutput.findMany({
    where: { proposal: { AND: [where, { perguruanTinggiId: { in: ptIds } }] } },
    select: { type: true, proposal: { select: { perguruanTinggiId: true } } },
  });
  const luaranMap = new Map();
  for (const row of outputRows || []) {
    const key = row.proposal?.perguruanTinggiId;
    if (!key) continue;
    if (!luaranMap.has(key)) luaranMap.set(key, {});
    const counts = luaranMap.get(key);
    counts[row.type] = (counts[row.type] || 0) + 1;
  }

  const data = groupedInstitutions.map((group) => {
    const pt = ptMap.get(group.perguruanTinggiId);
    const item = {
      wilayah: pt?.province || '-',
      institusi: pt?.name || 'Institusi Tidak Diketahui',
      jumlah_kegiatan: group._count.id,
      luaran: luaranMap.get(group.perguruanTinggiId) || {},
    };

    // Sertakan koordinat jika tersedia di database
    if (pt && pt.latitude !== null && pt.longitude !== null && pt.latitude !== undefined && pt.longitude !== undefined) {
      item.koordinat = {
        lat: pt.latitude,
        lng: pt.longitude,
      };
    }

    return item;
  });

  return { data };
}

/**
 * 2. GET /api/knowledge/top-institutions
 * Data untuk bar chart Top 5 Institusi dengan jumlah kegiatan terbanyak
 */
async function getTopInstitutions(filters = {}) {
  const where = buildKnowledgeWhere(filters);

  // Group by perguruanTinggiId, diurutkan descending, dibatasi maksimal 5 (take: 5)
  const topGroups = await prisma.proposal.groupBy({
    by: ['perguruanTinggiId'],
    where,
    _count: {
      id: true,
    },
    orderBy: {
      _count: {
        id: 'desc',
      },
    },
    take: 5,
  });

  if (topGroups.length === 0) {
    return { data: [] };
  }

  const ptIds = topGroups.map((g) => g.perguruanTinggiId);
  const ptDetails = await prisma.perguruanTinggi.findMany({
    where: {
      id: { in: ptIds },
    },
    select: {
      id: true,
      name: true,
      province: true,
    },
  });

  const ptMap = new Map(ptDetails.map((pt) => [pt.id, pt]));

  const data = topGroups.map((group) => ({
    institusi: ptMap.get(group.perguruanTinggiId)?.name || 'Institusi Tidak Diketahui',
    wilayah: ptMap.get(group.perguruanTinggiId)?.province || '-',
    jumlah_kegiatan: group._count.id,
  }));

  return { data };
}

/**
 * 3. GET /api/knowledge/activities
 * Menyajikan detail kegiatan/penelitian (saat titik peta diklik) dengan paginasi
 */
async function getActivities(queryParams = {}) {
  const { page = 1, limit = 10 } = queryParams;

  const parsedPage = Math.max(1, parseInt(page, 10) || 1);
  const parsedLimit = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
  const skip = (parsedPage - 1) * parsedLimit;

  const where = buildKnowledgeWhere(queryParams);

  const [totalData, proposals] = await Promise.all([
    prisma.proposal.count({ where }),
    prisma.proposal.findMany({
      where,
      skip,
      take: parsedLimit,
      include: {
        perguruanTinggi: {
          select: {
            name: true,
            province: true,
          },
        },
        tags: {
          include: {
            tag: {
              select: {
                name: true,
              },
            },
          },
        },
        outputs: { select: { type: true } },
        program: { select: { id: true, name: true, direktorat: true } },
      },
      orderBy: [{ createdAt: 'desc' }, { judulRiset: 'asc' }],
    }),
  ]);

  const totalPages = Math.ceil(totalData / parsedLimit) || 1;

  const activeTopik = queryParams.topik ? queryParams.topik.trim().toLowerCase() : null;

  const data = proposals.map((p) => {
    let matchedTag = null;
    if (activeTopik && p.tags) {
      matchedTag = p.tags.find((t) => t.tag?.name?.toLowerCase().includes(activeTopik));
    }
    const topikName = matchedTag?.tag?.name || p.tags?.[0]?.tag?.name || 'Umum';

    return {
      id: p.id,
      judul: p.judulRiset,
      peneliti: p.namaPeneliti,
      institusi: p.perguruanTinggi?.name || '-',
      topik: topikName,
      abstrak: p.abstrak || '-',
      wilayah: p.perguruanTinggi?.province || '-',
      luaran: (p.outputs || []).map((o) => o.type),
      program: p.program?.name || '-',
      program_id: p.program?.id || null,
      direktorat: p.program?.direktorat || '-',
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
 * 4. GET /api/knowledge/topics
 * Daftar topik riset (ResearchTag) beserta jumlah proposal sesuai filter aktif
 * (filter topik sendiri diabaikan agar semua pilihan tetap terlihat).
 */
async function getTopics(filters = {}) {
  const where = buildKnowledgeWhere({ ...filters, topik: undefined });
  const tags = await prisma.researchTag.findMany({
    select: {
      name: true,
      _count: { select: { proposals: { where: { proposal: where } } } },
    },
    orderBy: { name: 'asc' },
  });
  const total = await prisma.proposal.count({ where });

  return {
    total,
    data: tags.map((t) => ({ nama: t.name, jumlah: t._count?.proposals || 0 })),
  };
}

module.exports = {
  getTopics,
  buildKnowledgeWhere,
  getMapDistribution,
  getTopInstitutions,
  getActivities,
};

