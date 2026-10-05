// File: tests/program.service.test.js
const programService = require('../backend/src/modules/program/program.services');
const prisma = require('../backend/src/config/prisma');

// --- MOCKING PRISMA & DEPENDENCIES ---
jest.mock('../backend/src/config/prisma', () => ({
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
      prisma.program.count.mockResolvedValueOnce(2);

      prisma.program.findMany.mockResolvedValueOnce([
        {
          id: 'prog-1',
          direktorat: 'DPPM',
          fase: 'BERJALAN',
          stageSchedules: [
            { actualEnd: new Date('2026-09-01') },
            { actualEnd: new Date('2026-09-15') },
          ],
          proposals: [{ danaDisetujui: 15100000000 }],
        },
        {
          id: 'prog-2',
          direktorat: 'Bina Talenta Litbang',
          fase: 'PERUMUSAN',
          stageSchedules: [],
          proposals: [{ danaDisetujui: 13700000000 }],
        },
        {
          id: 'prog-3',
          direktorat: 'Hilirisasi & Kemitraan',
          fase: 'BERJALAN',
          stageSchedules: [{ actualEnd: null }],
          proposals: [{ danaDisetujui: 9900000000 }],
        },
      ]);

      prisma.pencairan.aggregate.mockResolvedValueOnce({
        _sum: { jumlah: 38700000000 },
      });

      prisma.program.count.mockResolvedValueOnce(2);

      const result = await programService.getSummary();

      expect(result).toMatchObject({
        status_count: { total: 3, perumusan: 1, ongoing: 1, finished: 1 },
        direktorat_stats: [
          { name: 'DPPM', count: 1, anggaran: 15100000000 },
          { name: 'Bina Talenta Litbang', count: 1, anggaran: 13700000000 },
          { name: 'Hilirisasi & Kemitraan', count: 1, anggaran: 9900000000 },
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
          name: 'Riset Inovasi Teknologi Pangan Nasional',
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

    it('SUCCESS: Status menjadi Finished ketika semua tahapan telah selesai', async () => {
      prisma.program.findMany.mockResolvedValueOnce([
        {
          id: 'prog-finished-stages',
          name: 'Riset Energi Bersih',
          direktorat: 'DPPM',
          sumberDana: 'DAPT',
          fase: 'BERJALAN',
          stageSchedules: [
            { actualEnd: new Date('2026-09-01'), stageMaster: { order: 1, name: 'Tahap 1' } },
            { actualEnd: new Date('2026-09-15'), stageMaster: { order: 2, name: 'Tahap 2' } },
          ],
        },
      ]);

      const result = await programService.getProgramsList();

      expect(result[0].status).toBe('Finished');
      expect(result[0].progress_percentage).toBe(100);
      expect(result[0].tahap_aktif).toEqual({ nomor: 2, nama: 'Selesai' });
    });

    it('SUCCESS: Filter SELESAI mencakup program berjalan dengan semua tahapan selesai', async () => {
      prisma.program.findMany.mockResolvedValueOnce([
        {
          id: 'prog-finished-stages',
          name: 'Riset Energi Bersih',
          direktorat: 'DPPM',
          sumberDana: 'DAPT',
          fase: 'BERJALAN',
          stageSchedules: [
            { actualEnd: new Date('2026-09-01'), stageMaster: { order: 1, name: 'Tahap 1' } },
          ],
        },
        {
          id: 'prog-active',
          name: 'Riset Energi Terbarukan',
          direktorat: 'DPPM',
          sumberDana: 'DAPT',
          fase: 'BERJALAN',
          stageSchedules: [{ actualEnd: null, stageMaster: { order: 1, name: 'Tahap 1' } }],
        },
      ]);

      const result = await programService.getProgramsList({ status: 'SELESAI' });

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('prog-finished-stages');
      expect(result[0].status).toBe('Finished');
    });

    it('TEST CASE: Filter ?sumber_dana=DAPT benar-benar hanya mengembalikan program DAPT', async () => {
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

    it('APBN dapat dipakai sebagai filter sumber dana', async () => {
      prisma.program.findMany.mockResolvedValueOnce([]);

      await programService.getProgramsList({ sumber_dana: 'APBN' });

      expect(prisma.program.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ sumberDana: 'APBN' }) }),
      );
    });

    it('SUCCESS: Menghitung progress_percentage dari (tahapan selesai / total) * 100', async () => {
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

      expect(result[0].progress_percentage).toBe(50.0);
      expect(result[0].is_overdue).toBe(false);
    });
  });

  // =========================================================================
  // 3. GET /api/programs/:id/detail
  // =========================================================================
  describe('getProgramDetail', () => {
    it('SUCCESS: Mengembalikan informasi dasar program & total_proposal_count', async () => {
      const mockProgram = {
        id: 'prog-uuid-1',
        name: 'Riset Inovasi Teknologi Pangan Nasional',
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
        nama_program: 'Riset Inovasi Teknologi Pangan Nasional',
        direktorat: 'DPPM',
        sumber_dana: 'DAPT',
        status: 'Ongoing',
        tahun_pelaksanaan: 2026,
        total_anggaran: 1250000000,
        deskripsi: expect.stringContaining('Riset Inovasi Teknologi Pangan Nasional'),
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
            attachedDocument: null,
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

