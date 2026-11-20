// File: backend/src/modules/proposal/test.js
const proposalService = require('./proposal.services');
const prisma = require('../../config/prisma');

// --- MOCKING PRISMA & DEPENDENCIES ---
jest.mock('../../config/prisma', () => ({
  proposal: {
    count: jest.fn(),
    aggregate: jest.fn(),
    groupBy: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
  },
  stageMaster: {
    findMany: jest.fn(),
  },
  pencairan: {
    aggregate: jest.fn(),
    groupBy: jest.fn(),
  },
}));

describe('Modul Proposal - Unit Testing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // 1. FILTER BUILDER & SEARCH OR OPERATOR TESTING
  // =========================================================================
  describe('buildProposalWhere (Conditional Filter Builder)', () => {
    it('TEST CASE: Global search menghasilkan operator OR dengan mode insensitive di 4 kolom', () => {
      const where = proposalService.buildProposalWhere({ search: 'Tempe' });

      expect(where).toEqual({
        archivedAt: null,
        program: { archivedAt: null },
        AND: [
          {
            OR: [
              { judulRiset: { contains: 'Tempe', mode: 'insensitive' } },
              { namaPeneliti: { contains: 'Tempe', mode: 'insensitive' } },
              { program: { name: { contains: 'Tempe', mode: 'insensitive' } } },
              { perguruanTinggi: { name: { contains: 'Tempe', mode: 'insensitive' } } },
              { abstrak: { contains: 'Tempe', mode: 'insensitive' } },
            ],
          },
        ],
      });
    });

    it('TEST CASE: Kombinasi search, program_id, direktorat, dan sumber_dana bekerja dengan operator AND', () => {
      const where = proposalService.buildProposalWhere({
        search: 'Bioteknologi',
        program_id: 'prog-123',
        direktorat: 'DPPM',
        sumber_dana: 'DAPT',
      });

      expect(where.AND).toHaveLength(4);
      expect(where.AND).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ programId: 'prog-123' }),
          expect.objectContaining({ program: { direktorat: { equals: 'DPPM', mode: 'insensitive' } } }),
          expect.objectContaining({ program: { sumberDana: 'DAPT' } }),
        ])
      );
    });

    it('SCOPE: Filter direktorat client tidak dapat menggantikan direktorat operator', () => {
      const where = proposalService.buildProposalWhere({
        direktorat: 'DHK',
        operatorDirektorat: 'DPPM',
      });

      expect(where.AND).toEqual(expect.arrayContaining([
        { program: { archivedAt: null, direktorat: { equals: 'DPPM', mode: 'insensitive' } } },
        { program: { direktorat: { equals: 'DHK', mode: 'insensitive' } } },
      ]));
    });
  });

  // =========================================================================
  // 2. GET /api/proposals/summary
  // =========================================================================
  describe('getProposalsSummary', () => {
    it('SUCCESS: Mengembalikan top_stats (distinct peneliti & instansi) dan stage_stats', async () => {
      // Mock count proposal
      prisma.proposal.count.mockResolvedValueOnce(6);

      // Mock groupBy peneliti
      prisma.proposal.groupBy
        .mockResolvedValueOnce([
          { namaPeneliti: 'Dr. Siti' },
          { namaPeneliti: 'Prof. Budi' },
        ]) // distinct peneliti: 2
        .mockResolvedValueOnce([
          { perguruanTinggiId: 'pt-ugm' },
          { perguruanTinggiId: 'pt-itb' },
          { perguruanTinggiId: 'pt-ui' },
        ])
        .mockResolvedValueOnce([{ programId: 'prog-1' }, { programId: 'prog-2' }]);
      prisma.proposal.aggregate.mockResolvedValueOnce({ _sum: { danaDisetujui: 1000 } });
      prisma.pencairan.groupBy.mockResolvedValueOnce([
        { tahap: 'TAHAP_1', _sum: { jumlah: 500 } },
        { tahap: 'TAHAP_2', _sum: { jumlah: 200 } },
      ]);

      // Mock stage master scope PROPOSAL
      prisma.stageMaster.findMany.mockResolvedValueOnce([
        { id: 16, order: 16, name: 'Kontrak Pendanaan' },
        { id: 17, order: 17, name: 'Pencairan Tahap I (70%)' },
        { id: 18, order: 18, name: 'Pelaksanaan Program' },
        { id: 19, order: 19, name: 'Laporan Kemajuan & Monitoring' },
        { id: 21, order: 20, name: 'Pencairan Tahap II (30%)' },
        { id: 20, order: 21, name: 'Laporan Akhir' },
      ]);

      // Mock proposals list for stage calculation
      prisma.proposal.findMany.mockResolvedValueOnce([
        {
          id: 'prop-1',
          currentStage: { id: 17, order: 17 },
          stageSchedules: [
            { stageMasterId: 16, actualStart: new Date(), actualEnd: new Date() },
            { stageMasterId: 17, actualStart: new Date(), actualEnd: null },
          ],
        },
      ]);

      const result = await proposalService.getProposalsSummary({ sumber_dana: 'DAPT' });

      expect(result).toEqual({
        top_stats: {
          total_proposal: 6,
          total_peneliti: 2,
          total_instansi: 3,
          total_program: 2,
        },
        keuangan: {
          total_dana_disetujui: 1000,
          total_dana_cair: 700,
          total_cair_tahap_1: 500,
          total_cair_tahap_2: 200,
          total_belum_cair: 300,
          persentase_cair: 70,
        },
        stage_stats: [
          { tahap: 'Kontrak Pendanaan', stage_id: 16, order: 16, selesai: 1, berjalan: 0 },
          { tahap: 'Pencairan Tahap I (70%)', stage_id: 17, order: 17, selesai: 0, berjalan: 1 },
          { tahap: 'Pelaksanaan Program', stage_id: 18, order: 18, selesai: 0, berjalan: 0 },
          { tahap: 'Laporan Kemajuan & Monitoring', stage_id: 19, order: 19, selesai: 0, berjalan: 0 },
          { tahap: 'Pencairan Tahap II (30%)', stage_id: 21, order: 20, selesai: 0, berjalan: 0 },
          { tahap: 'Laporan Akhir', stage_id: 20, order: 21, selesai: 0, berjalan: 0 },
        ],
      });
    });
  });

  // =========================================================================
  // 3. GET /api/proposals (Paginasi & Direktori)
  // =========================================================================
  describe('getProposalsList', () => {
    it('TEST CASE: Paginasi (limit & skip) mengembalikan data dan meta yang akurat', async () => {
      prisma.proposal.count.mockResolvedValueOnce(125);

      const mockProposals = [
        {
          id: 'prop-uuid-1',
          judulRiset: 'Inovasi Fermentasi Tempe Kedelai Lokal',
          namaPeneliti: 'Dr. Siti Rahayu, M.Si.',
          program: {
            name: 'Riset Inovasi Pangan',
            direktorat: 'DPPM',
            sumberDana: 'DAPT',
            fase: 'BERJALAN',
          },
          perguruanTinggi: {
            name: 'Universitas Gadjah Mada',
          },
          currentStage: {
            order: 17,
            name: 'Pencairan Tahap I (70%)',
          },
        },
      ];

      prisma.proposal.findMany.mockResolvedValueOnce(mockProposals);

      const result = await proposalService.getProposalsList({ page: 2, limit: 10 });

      expect(prisma.proposal.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        })
      );

      expect(result.meta).toEqual({
        total_data: 125,
        current_page: 2,
        total_pages: 13,
        limit: 10,
      });

      expect(result.data[0]).toMatchObject({
        id: 'prop-uuid-1',
        judul_proposal: 'Inovasi Fermentasi Tempe Kedelai Lokal',
        nama_program: 'Riset Inovasi Pangan',
        peneliti_ketua: 'Dr. Siti Rahayu, M.Si.',
        perguruan_tinggi: 'Universitas Gadjah Mada',
        direktorat: 'DPPM',
        sumber_dana: 'DAPT',
        status: 'Aktif',
      });
    });
  });

  // =========================================================================
  // 4. GET /api/proposals/:id/detail
  // =========================================================================
  describe('getProposalDetail', () => {
    it('SCOPE: Hanya mengembalikan detail dari direktorat operator', async () => {
      prisma.proposal.findFirst.mockResolvedValueOnce(null);

      await expect(proposalService.getProposalDetail('proposal-1', 'DPPM')).rejects.toMatchObject({
        statusCode: 404,
      });

      expect(prisma.proposal.findFirst).toHaveBeenCalledWith(expect.objectContaining({
        where: {
          id: 'proposal-1',
          archivedAt: null,
          program: { direktorat: { equals: 'DPPM', mode: 'insensitive' } },
        },
      }));
    });

    it('SUCCESS: Menyajikan informasi detail dan tahapan TANPA tanggal', async () => {
      const mockProposal = {
        id: 'prop-uuid-1',
        judulRiset: 'Inovasi Fermentasi Tempe Kedelai Lokal',
        namaPeneliti: 'Dr. Siti Rahayu, M.Si.',
        abstrak: 'Pengembangan metode fermentasi higienis...',
        program: {
          name: 'Riset Inovasi Pangan',
          direktorat: 'DPPM',
          sumberDana: 'DAPT',
          tahunAnggaran: 2024,
        },
        perguruanTinggi: {
          name: 'UGM',
          province: 'Jawa Tengah',
        },
        currentStage: {
          id: 17,
          order: 17,
          category: 'Pangan & Pertanian',
        },
        tags: [
          { tag: { name: 'Pangan & Pertanian' } },
        ],
        stageSchedules: [
          {
            stageMasterId: 16,
            actualStart: new Date('2024-01-01'),
            actualEnd: new Date('2024-01-15'),
          },
          {
            stageMasterId: 17,
            actualStart: new Date('2024-01-16'),
            actualEnd: null,
          },
        ],
      };

      prisma.proposal.findFirst.mockResolvedValueOnce(mockProposal);

      prisma.stageMaster.findMany.mockResolvedValueOnce([
        { id: 16, order: 16, name: 'Kontrak Pendanaan' },
        { id: 17, order: 17, name: 'Pelaksanaan Program' },
      ]);

      const result = await proposalService.getProposalDetail('prop-uuid-1');

      expect(result.informasi).toMatchObject({
        judul_proposal: 'Inovasi Fermentasi Tempe Kedelai Lokal',
        ketua_peneliti: 'Dr. Siti Rahayu, M.Si.',
        direktorat: 'DPPM',
        tahun: '2024',
        wilayah: 'Jawa Tengah',
        abstrak: 'Pengembangan metode fermentasi higienis...',
        nama_program: 'Riset Inovasi Pangan',
        perguruan_tinggi: 'UGM',
        sumber_dana: 'DAPT',
        kategori: 'Pangan & Pertanian',
      });

      expect(result.tahapan).toMatchObject([
        { nama_tahap: 'Kontrak Pendanaan', status: 'Selesai' },
        { nama_tahap: 'Pelaksanaan Program', status: 'Aktif' },
      ]);

      // Verifikasi tidak ada field tanggal di array tahapan
      expect(result.tahapan[0]).not.toHaveProperty('start_date');
      expect(result.tahapan[0]).not.toHaveProperty('end_date');
    });

    it('FAILED: Melempar error 404 jika proposal tidak ditemukan', async () => {
      prisma.proposal.findFirst.mockResolvedValueOnce(null);

      await expect(proposalService.getProposalDetail('unknown-id')).rejects.toThrow(
        'Proposal tidak ditemukan.'
      );
    });
  });
});

