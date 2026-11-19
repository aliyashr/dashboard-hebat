const adminService = require('./admin.services');
const prisma = require('../../config/prisma');

// Hook milestone diuji terpisah (tests/milestone.*); di sini cukup dipastikan aturan bisnis program tetap sama.
jest.mock('../milestone/milestone.sync', () => ({
  ensureProgramMilestones: jest.fn(),
  ensureStageMilestone: jest.fn(),
  archiveProgramMilestones: jest.fn(),
  archiveStageMilestone: jest.fn(),
}));
jest.mock('../../config/prisma', () => ({
  $transaction: jest.fn(),
  stageMaster: { findMany: jest.fn(), findFirst: jest.fn(), findUnique: jest.fn() },
  program: { findUnique: jest.fn(), update: jest.fn() },
  programStageSchedule: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn(), create: jest.fn(), createMany: jest.fn(), delete: jest.fn() },
  stageDocument: { upsert: jest.fn(), findUnique: jest.fn() },
}));

describe('Custom Stage Admin Services Testing', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((callback) => callback(prisma));
  });

  describe('createProgram with custom stages', () => {
    it('SUCCESS: Seharusnya berhasil membuat program dengan campuran tahapan default dan kustom (MANUAL)', async () => {
      prisma.stageMaster.findMany.mockResolvedValue([
        { id: 1, order: 1, name: 'Tahap 1' },
        { id: 2, order: 2, name: 'Tahap 2' },
      ]);

      prisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          program: { create: jest.fn().mockResolvedValue({ id: 'prog-custom-1' }) },
          programStageSchedule: { createMany: jest.fn().mockResolvedValue({ count: 3 }) },
          program: {
            findUnique: jest.fn().mockResolvedValue({
              id: 'prog-custom-1',
              name: 'Program Riset Khusus',
              stageSchedules: [],
            }),
          },
        };
        return {
          id: 'prog-custom-1',
          name: 'Program Riset Khusus',
          stageSchedules: [],
        };
      });

      const input = {
        name: 'Program Riset Khusus',
        direktorat: 'DPPM',
        sumberDana: 'DAPT',
        tahunAnggaran: 2026,
        scheduleMode: 'MANUAL',
        stages: [
          { stageOrder: 1, plannedStart: '2026-01-01', plannedEnd: '2026-01-15' },
          { isCustom: true, name: 'Uji Klinis Etik', category: 'Review', stageOrder: 2, plannedStart: '2026-01-16', plannedEnd: '2026-01-25' },
          { stageOrder: 2, plannedStart: '2026-01-26', plannedEnd: '2026-02-10' },
        ],
      };

      const result = await adminService.createProgram(input);
      expect(result).toHaveProperty('id', 'prog-custom-1');
    });
  });

  describe('addCustomProgramStage', () => {
    it('SUCCESS: Menambahkan tahapan kustom baru ke program yang sudah ada', async () => {
      prisma.program.findUnique.mockResolvedValue({ id: 'prog-1', name: 'Program A' });
      prisma.programStageSchedule.create.mockResolvedValue({
        id: 'stage-sch-custom',
        programId: 'prog-1',
        isCustom: true,
        customName: 'FGD Pakar Eksternal',
        customCategory: 'Review',
        customOrder: 16,
      });

      const result = await adminService.addCustomProgramStage('prog-1', {
        name: 'FGD Pakar Eksternal',
        category: 'Review',
        order: 16,
        targetDate: '2026-06-01',
      });

      expect(prisma.programStageSchedule.create).toHaveBeenCalled();
      expect(result.isCustom).toBe(true);
      expect(result.customName).toBe('FGD Pakar Eksternal');
    });

    it('FAILED: Error jika program tidak ditemukan', async () => {
      prisma.program.findUnique.mockResolvedValue(null);

      await expect(
        adminService.addCustomProgramStage('invalid-prog', { name: 'Custom' })
      ).rejects.toThrow('Program tidak ditemukan.');
    });
  });

  describe('deleteCustomProgramStage', () => {
    it('SUCCESS: Berhasil menghapus tahapan kustom', async () => {
      prisma.programStageSchedule.findUnique.mockResolvedValue({
        id: 'sch-1',
        programId: 'prog-1',
        isCustom: true,
      });
      prisma.programStageSchedule.delete.mockResolvedValue({ id: 'sch-1' });

      const result = await adminService.deleteCustomProgramStage('prog-1', 'sch-1');
      expect(prisma.programStageSchedule.delete).toHaveBeenCalledWith({ where: { id: 'sch-1' } });
      expect(result.success).toBe(true);
    });

    it('FAILED: Menolak jika bukan tahapan kustom (tahapan default SOP)', async () => {
      prisma.programStageSchedule.findUnique.mockResolvedValue({
        id: 'sch-default',
        programId: 'prog-1',
        isCustom: false,
      });

      await expect(
        adminService.deleteCustomProgramStage('prog-1', 'sch-default')
      ).rejects.toThrow('Hanya tahapan kustom/tambahan yang dapat dihapus dari alur SOP program.');
    });
  });

  describe('uploadStageDocument', () => {
    it('SUCCESS: Berhasil mengunggah dokumen bukti/SOP pada tahapan program', async () => {
      prisma.programStageSchedule.findFirst.mockResolvedValue({
        id: 'sch-stage-1',
        programId: 'prog-1',
        stageMasterId: 1,
        actualEnd: new Date('2026-01-10'),
      });

      prisma.stageDocument.upsert.mockResolvedValue({
        id: 'doc-1',
        stageScheduleId: 'sch-stage-1',
        fileName: 'BAK_Kesepakatan_2026.pdf',
        fileUrl: '/uploads/BAK_Kesepakatan_2026.pdf',
      });

      const result = await adminService.uploadStageDocument('prog-1', 1, {
        fileName: 'BAK_Kesepakatan_2026.pdf',
        fileUrl: '/uploads/BAK_Kesepakatan_2026.pdf',
      });

      expect(prisma.stageDocument.upsert).toHaveBeenCalled();
      expect(result.fileName).toBe('BAK_Kesepakatan_2026.pdf');
      expect(result.fileUrl).toBe('/uploads/BAK_Kesepakatan_2026.pdf');
    });

    it('FAILED: Menolak unggahan selama tahapan belum selesai', async () => {
      prisma.programStageSchedule.findFirst.mockResolvedValue({
        id: 'sch-stage-1',
        programId: 'prog-1',
        stageMasterId: 1,
        actualEnd: null,
      });

      await expect(
        adminService.uploadStageDocument('prog-1', 1, {
          fileName: 'Bukti.pdf',
          fileUrl: '/uploads/bukti.pdf',
        })
      ).rejects.toThrow('Berkas hanya dapat diunggah setelah tahapan selesai.');
      expect(prisma.stageDocument.upsert).not.toHaveBeenCalled();
    });

    it('FAILED: Error jika fileName tidak diberikan', async () => {
      await expect(
        adminService.uploadStageDocument('prog-1', 1, {})
      ).rejects.toThrow('Nama berkas (fileName) wajib disertakan.');
    });

    it('FAILED: Error jika tahapan program tidak ditemukan', async () => {
      prisma.programStageSchedule.findFirst.mockResolvedValue(null);

      await expect(
        adminService.uploadStageDocument('prog-1', 99, { fileName: 'Dokumen.pdf', fileUrl: '/uploads/x.pdf' })
      ).rejects.toThrow('Jadwal tahapan program tidak ditemukan.');
    });
  });
});
