// File: backend/src/modules/program/test.js
const programService = require('./program.services');
const prisma = require('../../config/prisma');

// --- MOCKING PRISMA & DEPENDENCIES ---
jest.mock('../../config/prisma', () => ({
  program: {
    count: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
  },
  proposal: {
    aggregate: jest.fn(),
  },
  pencairan: {
    aggregate: jest.fn(),
  },
  stageMaster: {
    count: jest.fn(),
    findMany: jest.fn(),
    findUnique: jest.fn(),
  },
}));

describe('Modul Program - Unit Testing (Dashboard & Timeline)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // 1. GET /api/programs/summary
  // =========================================================================
  describe('getSummary', () => {
    it('SUCCESS: Mengembalikan status_count, direktorat_stats, anggaran_overlay, dan warning_stats', async () => {
      // Mock status count
      prisma.program.count
        .mockResolvedValueOnce(8) // total
        .mockResolvedValueOnce(2) // perumusan
        .mockResolvedValueOnce(4) // ongoing
        .mockResolvedValueOnce(2); // finished

      // Mock direktorat stats
      prisma.program.findMany.mockResolvedValueOnce([
        {
          id: 'prog-1',
          direktorat: 'DPPM',
          proposals: [{ danaDisetujui: 15100000000 }],
        },
        {
          id: 'prog-2',
          direktorat: 'DBTPP',
          proposals: [{ danaDisetujui: 13700000000 }],
        },
        {
          id: 'prog-3',
          direktorat: 'DHK',
          proposals: [{ danaDisetujui: 9900000000 }],
        },
      ]);

      // Mock realisasi pencairan
      prisma.pencairan.aggregate.mockResolvedValueOnce({
        _sum: { jumlah: 38700000000 },
      });

      // Mock warning overdue count
      prisma.program.count.mockResolvedValueOnce(2);

      const result = await programService.getSummary();

      expect(result).toMatchObject({
        status_count: { total: 8, perumusan: 2, ongoing: 4, finished: 2 },
        direktorat_stats: [
          { name: 'DPPM', count: 1, anggaran: 15100000000 },
          { name: 'DBTPP', count: 1, anggaran: 13700000000 },
          { name: 'DHK', count: 1, anggaran: 9900000000 },
        ],
        anggaran_overlay: {
          total_pagu: 38700000000,
          total_realisasi: 38700000000,
          persentase_realisasi: 100.0,
        },
        warning_stats: {
          total_overdue_programs: 2,
        },
      });
    });
  });

  // =========================================================================
  // 2. GET /api/programs (List & Filter)
  // =========================================================================
  describe('getProgramsList', () => {
    it('TEST CASE: Tahapan dengan end_date kemarin menghasilkan is_overdue: true', async () => {
      prisma.stageMaster.count.mockResolvedValue(15);

      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const pastStartDate = new Date();
      pastStartDate.setDate(pastStartDate.getDate() - 10);

      const mockPrograms = [
        {
          id: 'prog-overdue',
          name: 'Riset AI Terapan',
          direktorat: 'DPPM',
          sumberDana: 'DAPT',
          fase: 'BERJALAN',
          stageSchedules: [
            {
              id: 'sched-1',
              plannedStart: pastStartDate,
              plannedEnd: yesterday, // Deadline kemarin
              actualStart: pastStartDate,
              actualEnd: null, // Sedang berjalan tapi belum selesai
            },
          ],
        },
      ];

      prisma.program.findMany.mockResolvedValueOnce(mockPrograms);

      const result = await programService.getProgramsList();

      expect(result).toHaveLength(1);
      expect(result[0].is_overdue).toBe(true);
      expect(result[0].status).toBe('Ongoing');
    });

    it('mengubah status menjadi Ongoing setelah tahap SK Penerima selesai', async () => {
      prisma.program.findMany.mockResolvedValueOnce([
        {
          id: 'prog-sk-penerima',
          name: 'Program Tahap Penerima',
          direktorat: 'DPPM',
          sumberDana: 'APBN',
          fase: 'PERUMUSAN',
          stageSchedules: [
            {
              actualStart: new Date('2026-09-01'),
              actualEnd: new Date('2026-09-10'),
              stageMaster: { order: 9, name: 'SK Penerima (PMO)' },
            },
            {
              actualStart: null,
              actualEnd: null,
              stageMaster: { order: 10, name: 'Pelaksanaan Program' },
            },
          ],
        },
      ]);

      const result = await programService.getProgramsList();

      expect(result[0].status).toBe('Ongoing');
    });

    it('TEST CASE: Filter sumber_dana=DAPT hanya query program DAPT', async () => {
      prisma.stageMaster.count.mockResolvedValue(15);
      prisma.program.findMany.mockResolvedValueOnce([]);

      await programService.getProgramsList({ sumber_dana: 'DAPT' });

      expect(prisma.program.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            archivedAt: null,
            sumberDana: 'DAPT',
          }),
        })
      );
    });

    it('operator hanya mendapat program dari direktorat pada token', async () => {
      prisma.program.findMany.mockResolvedValueOnce([]);

      await programService.getProgramsList({ operatorDirektorat: 'DPPM', direktorat: 'DPPM' });

      expect(prisma.program.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ archivedAt: null, direktorat: 'DPPM' }),
      }));
    });

    it('filter direktorat dari request tidak dapat memperluas scope operator', async () => {
      await expect(programService.getProgramsList({
        operatorDirektorat: 'DPPM',
        direktorat: 'DHK',
      })).resolves.toEqual([]);
      expect(prisma.program.findMany).not.toHaveBeenCalled();
    });

    it('SUCCESS: Menghitung progress_percentage dengan benar', async () => {
      prisma.stageMaster.count.mockResolvedValue(4);

      const mockPrograms = [
        {
          id: 'prog-progress',
          name: 'Riset Energi Bersih',
          direktorat: 'DPPM',
          sumberDana: 'DAPT',
          fase: 'BERJALAN',
          stageSchedules: [
            { actualStart: new Date(), actualEnd: new Date(), plannedStart: new Date(), plannedEnd: new Date() },
            { actualStart: new Date(), actualEnd: new Date(), plannedStart: new Date(), plannedEnd: new Date() },
            { actualStart: new Date(), actualEnd: null, plannedStart: new Date(), plannedEnd: new Date('2099-01-01') },
            { actualStart: null, actualEnd: null, plannedStart: new Date('2099-01-01'), plannedEnd: new Date('2099-02-01') },
          ],
        },
      ];

      prisma.program.findMany.mockResolvedValueOnce(mockPrograms);

      const result = await programService.getProgramsList();

      expect(result[0].progress_percentage).toBe(50.0); // 2 selesai dari 4 total
      expect(result[0].is_overdue).toBe(false);
    });
  });

  // =========================================================================
  // 3. GET /api/programs/:id/detail
  // =========================================================================
  describe('getProgramDetail', () => {
    it('SUCCESS: Mengembalikan data detail program beserta total_proposal_count', async () => {
      const mockProgram = {
        id: 'prog-uuid-1',
        name: 'Riset Inovasi Pangan',
        direktorat: 'DPPM',
        sumberDana: 'DAPT',
        fase: 'BERJALAN',
        tahunAnggaran: 2026,
        proposals: [
          { id: 'prop-1', danaDisetujui: 500000000 },
          { id: 'prop-2', danaDisetujui: 750000000 },
        ],
      };

      prisma.program.findFirst.mockResolvedValueOnce(mockProgram);

      const result = await programService.getProgramDetail('prog-uuid-1');

      expect(result).toMatchObject({
        id: 'prog-uuid-1',
        nama_program: 'Riset Inovasi Pangan',
        direktorat: 'DPPM',
        sumber_dana: 'DAPT',
        status: 'Ongoing',
        tahun_pelaksanaan: 2026,
        total_anggaran: 1250000000,
        deskripsi: expect.stringContaining('Riset Inovasi Pangan'),
        total_proposal_count: 2,
      });
    });

    it('FAILED: Melempar error 404 jika program tidak ditemukan', async () => {
      prisma.program.findFirst.mockResolvedValueOnce(null);

      await expect(programService.getProgramDetail('unknown-id')).rejects.toThrow(
        'Program tidak ditemukan.'
      );
    });
  });

  // =========================================================================
  // 4. GET /api/programs/:id/stages
  // =========================================================================
  describe('getProgramStages', () => {
    it('SUCCESS: Mengembalikan tahapan dengan dokumen terlampir (attached_document) dan status overdue', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const mockProgram = {
        id: 'prog-1',
        stageSchedules: [
          {
            id: 'sched-1',
            stageMaster: { id: 1, order: 1, name: 'Pengusulan RAB Program' },
            plannedStart: new Date('2024-01-01'),
            plannedEnd: new Date('2024-02-28'),
            actualStart: new Date('2024-01-01'),
            actualEnd: new Date('2024-02-28'),
            attachedDocument: {
              id: 'doc-uuid-1',
              fileName: 'RAB_Draft.pdf',
              fileUrl: '/uploads/rab_draft.pdf',
            },
          },
          {
            id: 'sched-2',
            stageMaster: { id: 2, order: 2, name: 'Review APIP' },
            plannedStart: new Date('2024-03-01'),
            plannedEnd: yesterday, // Overdue
            actualStart: new Date('2024-03-01'),
            actualEnd: null,
            attachedDocument: {
              id: 'doc-uuid-2',
              fileName: 'Review_APIP.pdf',
              fileUrl: '/uploads/review_apip.pdf',
            },
          },
        ],
      };

      prisma.program.findFirst.mockResolvedValueOnce(mockProgram);

      const result = await programService.getProgramStages('prog-1');

      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        stage_no: 1,
        stage_name: 'Pengusulan RAB Program',
        start_date: '2024-01-01',
        end_date: '2024-02-28',
        status: 'Selesai',
        is_overdue: false,
        attached_document: {
          id: 'doc-uuid-1',
          file_name: 'RAB_Draft.pdf',
          url: '/uploads/rab_draft.pdf',
        },
      });

      expect(result[1].is_overdue).toBe(true);
      expect(result[1].status).toBe('Sedang Berjalan');
      expect(result[1].attached_document).toBeNull();
    });
  });
});
