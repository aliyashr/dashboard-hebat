// File: backend/src/modules/knowledge/test.js
const knowledgeService = require('./knowledge.services');
const prisma = require('../../config/prisma');

// --- MOCKING PRISMA & DEPENDENCIES ---
jest.mock('../../config/prisma', () => ({
  proposal: {
    groupBy: jest.fn(),
    count: jest.fn(),
    findMany: jest.fn(),
  },
  perguruanTinggi: {
    findMany: jest.fn(),
  },
  proposalOutput: {
    findMany: jest.fn().mockResolvedValue([]),
  },
  researchTag: {
    findMany: jest.fn(),
  },
}));

describe('Modul Knowledge Base & Peta Riset - Unit Testing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // 1. FILTER BUILDER TESTING
  // =========================================================================
  describe('buildKnowledgeWhere (Conditional Filter Builder)', () => {
    it('TEST CASE: Filter topik membangun klausa tags.some.tag.name case-insensitive', () => {
      const where = knowledgeService.buildKnowledgeWhere({ topik: 'Pertanian' });

      expect(where).toEqual({
        archivedAt: null,
        program: { archivedAt: null },
        AND: [
          {
            tags: {
              some: {
                tag: {
                  name: {
                    contains: 'Pertanian',
                    mode: 'insensitive',
                  },
                },
              },
            },
          },
        ],
      });
    });

    it('TEST CASE: Kombinasi filter topik, institusi, dan wilayah digabungkan dengan operator AND', () => {
      const where = knowledgeService.buildKnowledgeWhere({
        topik: 'Pangan',
        institusi: 'IPB',
        wilayah: 'Jawa Barat',
      });

      expect(where).toMatchObject({ archivedAt: null, program: { archivedAt: null } });
      expect(where.AND).toHaveLength(3);
      expect(where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            perguruanTinggi: { name: { equals: 'IPB', mode: 'insensitive' } },
          }),
          expect.objectContaining({
            perguruanTinggi: { province: { contains: 'Jawa Barat', mode: 'insensitive' } },
          }),
        ])
      );
    });
  });

  // =========================================================================
  // 2. GET /api/knowledge/top-institutions
  // =========================================================================
  describe('getTopInstitutions', () => {
    it('TEST CASE: Memastikan hasil dibatasi maksimal 5 data (take: 5) dan terurut descending', async () => {
      // Mock groupBy proposal
      const mockTopGroups = [
        { perguruanTinggiId: 'pt-1', _count: { id: 921 } },
        { perguruanTinggiId: 'pt-2', _count: { id: 585 } },
        { perguruanTinggiId: 'pt-3', _count: { id: 492 } },
        { perguruanTinggiId: 'pt-4', _count: { id: 326 } },
        { perguruanTinggiId: 'pt-5', _count: { id: 219 } },
      ];

      prisma.proposal.groupBy.mockResolvedValueOnce(mockTopGroups);

      // Mock detail nama PerguruanTinggi
      prisma.perguruanTinggi.findMany.mockResolvedValueOnce([
        { id: 'pt-1', name: 'Universitas Gadjah Mada' },
        { id: 'pt-2', name: 'Institut Pertanian Bogor' },
        { id: 'pt-3', name: 'Universitas Indonesia' },
        { id: 'pt-4', name: 'Institut Teknologi Bandung' },
        { id: 'pt-5', name: 'Universitas Hasanuddin' },
      ]);

      const result = await knowledgeService.getTopInstitutions({ topik: 'Teknologi' });

      // Verifikasi query parameter groupBy Prisma
      expect(prisma.proposal.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['perguruanTinggiId'],
          orderBy: { _count: { id: 'desc' } },
          take: 5,
        })
      );

      // Verifikasi output
      expect(result.data).toHaveLength(5);
      expect(result.data[0]).toMatchObject({
        institusi: 'Universitas Gadjah Mada',
        jumlah_kegiatan: 921,
      });
      expect(result.data[4]).toMatchObject({
        institusi: 'Universitas Hasanuddin',
        jumlah_kegiatan: 219,
      });

      // Verifikasi urutan menurun
      for (let i = 0; i < result.data.length - 1; i++) {
        expect(result.data[i].jumlah_kegiatan).toBeGreaterThanOrEqual(
          result.data[i + 1].jumlah_kegiatan
        );
      }
    });

    it('SUCCESS: Mengembalikan array kosong jika tidak ada data kegiatan', async () => {
      prisma.proposal.groupBy.mockResolvedValueOnce([]);

      const result = await knowledgeService.getTopInstitutions();
      expect(result).toEqual({ data: [] });
    });
  });

  // =========================================================================
  // 3. GET /api/knowledge/map-distribution
  // =========================================================================
  describe('getMapDistribution', () => {
    it('SUCCESS: Mengembalikan sebaran agregasi kegiatan beserta koordinat jika tersedia', async () => {
      const mockGroups = [
        { perguruanTinggiId: 'pt-ipb', _count: { id: 369 } },
        { perguruanTinggiId: 'pt-ub', _count: { id: 249 } },
      ];

      prisma.proposal.groupBy.mockResolvedValueOnce(mockGroups);

      prisma.perguruanTinggi.findMany.mockResolvedValueOnce([
        {
          id: 'pt-ipb',
          name: 'Institut Pertanian Bogor',
          province: 'Jawa Barat',
          latitude: -6.5911,
          longitude: 106.7242,
        },
        {
          id: 'pt-ub',
          name: 'Universitas Brawijaya',
          province: 'Jawa Timur',
          latitude: -7.9525,
          longitude: 112.6144,
        },
      ]);

      const result = await knowledgeService.getMapDistribution({ wilayah: 'Jawa' });

      expect(result.data).toHaveLength(2);
      expect(result.data[0]).toMatchObject({
        wilayah: 'Jawa Barat',
        institusi: 'Institut Pertanian Bogor',
        koordinat: { lat: -6.5911, lng: 106.7242 },
        jumlah_kegiatan: 369,
      });
      expect(result.data[1]).toMatchObject({
        wilayah: 'Jawa Timur',
        institusi: 'Universitas Brawijaya',
        koordinat: { lat: -7.9525, lng: 112.6144 },
        jumlah_kegiatan: 249,
      });
    });
  });

  // =========================================================================
  // 4. GET /api/knowledge/activities
  // =========================================================================
  describe('getActivities', () => {
    it('SUCCESS: Mengembalikan daftar detail kegiatan dengan paginasi', async () => {
      prisma.proposal.count.mockResolvedValueOnce(369);

      const mockProposals = [
        {
          id: 'prop-uuid-1',
          judulRiset: 'Inovasi Pertanian Lahan Kering',
          namaPeneliti: 'Dr. Ahmad',
          abstrak: 'Penelitian ini berfokus pada efisiensi air...',
          perguruanTinggi: {
            name: 'Institut Pertanian Bogor',
            province: 'Jawa Barat',
          },
          tags: [
            { tag: { name: 'Pertanian' } },
          ],
        },
      ];

      prisma.proposal.findMany.mockResolvedValueOnce(mockProposals);

      const result = await knowledgeService.getActivities({
        institusi: 'IPB',
        topik: 'Pertanian',
        page: 1,
        limit: 10,
      });

      expect(result.meta).toEqual({
        total_data: 369,
        current_page: 1,
        total_pages: 37,
        limit: 10,
      });

      expect(result.data[0]).toMatchObject({
        id: 'prop-uuid-1',
        judul: 'Inovasi Pertanian Lahan Kering',
        peneliti: 'Dr. Ahmad',
        institusi: 'Institut Pertanian Bogor',
        topik: 'Pertanian',
        abstrak: 'Penelitian ini berfokus pada efisiensi air...',
      });
    });
  });
});

