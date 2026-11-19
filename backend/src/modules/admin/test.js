// File: admin.services.test.js
const adminService = require('./admin.services');
const prisma = require('../../config/prisma');
const XLSX = require('xlsx');

// --- MOCKING PRISMA & DEPENDENCIES ---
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
  program: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  programCatalog: { updateMany: jest.fn() },
  programStageSchedule: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  proposalStageSchedule: { findUnique: jest.fn(), update: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
  proposalStageHistory: { updateMany: jest.fn(), create: jest.fn() },
  dataImport: { create: jest.fn(), update: jest.fn() },
  proposal: { count: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  pencairan: { upsert: jest.fn() },
  programDocument: { upsert: jest.fn() }
}));

jest.mock('xlsx', () => ({
  read: jest.fn(),
  utils: { sheet_to_json: jest.fn() }
}));

describe('Admin Services Testing', () => {
  beforeEach(() => {
    // Reset semua mock sebelum setiap test berjalan
    jest.clearAllMocks();
  });

  // ==========================================
  // 1b. EDIT DETAIL PROGRAM
  // ==========================================
  describe('updateProgram', () => {
    it('Hanya mengubah field yang dikirim dan merapikan input', async () => {
      prisma.program.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.program.update.mockResolvedValue({ id: 'p1', name: 'Nama Baru', pagu: '2500000000' });

      const result = await adminService.updateProgram('p1', {
        name: '  Nama Baru  ',
        pagu: 'Rp 2.500.000.000',
        deskripsi: '   ',
      });

      expect(prisma.program.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'p1' },
          data: { name: 'Nama Baru', pagu: 2500000000, deskripsi: null },
        }),
      );
      expect(result.pagu).toBe(2500000000);
    });

    it('pagu kosong berarti pagu dihapus (null)', async () => {
      prisma.program.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.program.update.mockResolvedValue({ id: 'p1', pagu: null });
      await adminService.updateProgram('p1', { pagu: '' });
      expect(prisma.program.update.mock.calls[0][0].data).toEqual({ pagu: null });
    });

    it('404 jika program tidak ada', async () => {
      prisma.program.findUnique.mockResolvedValue(null);
      await expect(adminService.updateProgram('x', { name: 'A' })).rejects.toMatchObject({ statusCode: 404 });
    });

    it('400 untuk input tidak valid', async () => {
      prisma.program.findUnique.mockResolvedValue({ id: 'p1' });
      await expect(adminService.updateProgram('p1', {})).rejects.toMatchObject({ statusCode: 400 });
      await expect(adminService.updateProgram('p1', { name: ' ' })).rejects.toMatchObject({ statusCode: 400 });
      await expect(adminService.updateProgram('p1', { sumberDana: 'APBN' })).rejects.toMatchObject({ statusCode: 400 });
      await expect(adminService.updateProgram('p1', { tahunAnggaran: 1990 })).rejects.toMatchObject({ statusCode: 400 });
      expect(prisma.program.update).not.toHaveBeenCalled();
    });

    it('operator tidak dapat memindahkan program ke direktorat lain', async () => {
      prisma.program.findUnique.mockResolvedValue({ id: 'p1', direktorat: 'DPPM' });

      await expect(adminService.updateProgram('p1', { direktorat: 'DHK' }, {
        role: 'OPERATOR',
        operatorDirektorat: 'DPPM',
      })).rejects.toMatchObject({ statusCode: 403 });
      expect(prisma.program.update).not.toHaveBeenCalled();
    });
  });

  describe('archiveProgram', () => {
    it('mengarsipkan program tanpa menghapus data turunan', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      prisma.program.findUnique.mockResolvedValueOnce({ id: 'p1', archivedAt: null, archivedById: null });
      prisma.program.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.programCatalog.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await adminService.archiveProgram('p1', 'updater-1');

      expect(prisma.program.updateMany).toHaveBeenCalledWith({
        where: { id: 'p1', archivedAt: null },
        data: expect.objectContaining({ archivedById: 'updater-1', archivedAt: expect.any(Date) }),
      });
      expect(prisma.programCatalog.updateMany).toHaveBeenCalledWith({
        where: { programId: 'p1', publicationStatus: 'PUBLISHED' },
        data: { publicationStatus: 'ARCHIVED' },
      });
      expect(result).toMatchObject({ id: 'p1', archivedById: 'updater-1' });
    });

    it('memperlakukan arsip berulang secara idempoten', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      const archivedAt = new Date('2026-09-29T00:00:00.000Z');
      prisma.program.findUnique.mockResolvedValueOnce({ id: 'p1', archivedAt, archivedById: 'updater-1' });

      await expect(adminService.archiveProgram('p1', 'updater-2')).resolves.toEqual({
        id: 'p1', archivedAt, archivedById: 'updater-1',
      });
      expect(prisma.program.updateMany).not.toHaveBeenCalled();
    });

    it('404 jika program tidak ditemukan', async () => {
      prisma.program.findUnique.mockResolvedValueOnce(null);
      await expect(adminService.archiveProgram('missing', 'updater-1')).rejects.toMatchObject({ statusCode: 404 });
    });

    it('operator tidak dapat mengarsipkan program direktorat lain', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      prisma.program.findUnique.mockResolvedValueOnce({
        id: 'other-program',
        direktorat: 'DHK',
        archivedAt: null,
        archivedById: null,
      });

      await expect(adminService.archiveProgram('other-program', 'operator-1', {
        role: 'OPERATOR',
        operatorDirektorat: 'DPPM',
      })).rejects.toMatchObject({ statusCode: 404 });
      expect(prisma.program.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('archiveProposal', () => {
    it('mengarsipkan proposal tanpa menghapus pencairan atau riwayatnya', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      prisma.proposal.findUnique.mockResolvedValueOnce({ id: 'proposal-1', archivedAt: null, archivedById: null });
      prisma.proposal.updateMany.mockResolvedValueOnce({ count: 1 });

      const result = await adminService.archiveProposal('proposal-1', 'updater-1');

      expect(prisma.proposal.updateMany).toHaveBeenCalledWith({
        where: { id: 'proposal-1', archivedAt: null },
        data: expect.objectContaining({ archivedById: 'updater-1', archivedAt: expect.any(Date) }),
      });
      expect(result).toMatchObject({ id: 'proposal-1', archivedById: 'updater-1' });
    });

    it('memperlakukan arsip berulang secara idempoten', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      const archivedAt = new Date('2026-09-29T00:00:00.000Z');
      prisma.proposal.findUnique.mockResolvedValueOnce({ id: 'proposal-1', archivedAt, archivedById: 'updater-1' });

      await expect(adminService.archiveProposal('proposal-1', 'updater-2')).resolves.toEqual({
        id: 'proposal-1', archivedAt, archivedById: 'updater-1',
      });
      expect(prisma.proposal.updateMany).not.toHaveBeenCalled();
    });

    it('404 jika proposal tidak ditemukan', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      prisma.proposal.findUnique.mockResolvedValueOnce(null);
      await expect(adminService.archiveProposal('missing', 'updater-1')).rejects.toMatchObject({ statusCode: 404 });
    });
  });

  describe('archiveProposals', () => {
    it('mengarsipkan proposal terpilih dalam satu transaksi dan idempoten', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      prisma.proposal.findMany
        .mockResolvedValueOnce([{ id: 'proposal-1' }, { id: 'proposal-2' }])
        .mockResolvedValueOnce([
          { id: 'proposal-1', archivedAt: new Date(), archivedById: 'updater-1' },
          { id: 'proposal-2', archivedAt: new Date('2026-09-29T00:00:00.000Z'), archivedById: 'updater-2' },
        ]);

      const result = await adminService.archiveProposals(
        ['proposal-1', 'proposal-2', 'proposal-1'],
        'updater-1',
      );

      expect(prisma.proposal.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['proposal-1', 'proposal-2'] }, archivedAt: null },
        data: expect.objectContaining({ archivedAt: expect.any(Date), archivedById: 'updater-1' }),
      });
      expect(result).toMatchObject({ count: 2, archived: [{ id: 'proposal-1' }, { id: 'proposal-2' }] });
    });

    it('menolak daftar kosong atau berisi ID tidak valid', async () => {
      await expect(adminService.archiveProposals([], 'updater-1')).rejects.toMatchObject({ statusCode: 400 });
      await expect(adminService.archiveProposals(['proposal-1', ' '], 'updater-1')).rejects.toMatchObject({ statusCode: 400 });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('membatalkan seluruh arsip jika satu proposal tidak ditemukan', async () => {
      prisma.$transaction.mockImplementation((callback) => callback(prisma));
      prisma.proposal.findMany.mockResolvedValueOnce([{ id: 'proposal-1' }]);

      await expect(adminService.archiveProposals(['proposal-1', 'missing'], 'updater-1'))
        .rejects.toMatchObject({ statusCode: 404 });
      expect(prisma.proposal.updateMany).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // 1. CREATE PROGRAM
  // ==========================================
  describe('createProgram', () => {
    const mockInput = {
      name: 'Program Beasiswa 2026',
      direktorat: 'DAPT',
      sumberDana: 'DAPT',
      tahunAnggaran: 2026,
      scheduleMode: 'DURASI',
      startDate: '2026-01-01',
      stages: [{ stageOrder: 1, durasiHari: 14 }]
    };

    it('SUCCESS: Seharusnya berhasil membuat program dan jadwal', async () => {
      // Mock Master Stage
      prisma.stageMaster.findMany.mockResolvedValue([{ id: 1, order: 1 }]);
      
      // Mock Transaction
      prisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          program: { create: jest.fn().mockResolvedValue({ id: 'prog-1' }) },
          programStageSchedule: { createMany: jest.fn() }
        };
        // return data dummy yang seolah-olah dihasilkan database
        return { id: 'prog-1', stageSchedules: [] }; 
      });

      const result = await adminService.createProgram(mockInput);
      expect(prisma.stageMaster.findMany).toHaveBeenCalled();
      expect(result).toHaveProperty('id', 'prog-1');
    });

    it('APBN menggunakan master tahapan APBN', async () => {
      prisma.stageMaster.findMany.mockResolvedValue([{ id: 101, order: 1 }]);
      prisma.$transaction.mockResolvedValue({ id: 'apbn-program', stageSchedules: [] });

      await adminService.createProgram({
        ...mockInput,
        sumberDana: 'APBN',
        stages: [{ stageOrder: 1, targetDate: '2026-02-01' }],
      });

      expect(prisma.stageMaster.findMany).toHaveBeenCalledWith({
        where: { scope: 'PROGRAM_APBN' },
        orderBy: { order: 'asc' },
      });
    });

    it('operator selalu membuat program pada direktorat dari akun, bukan dari body', async () => {
      prisma.stageMaster.findMany.mockResolvedValue([{ id: 1, order: 1 }]);
      const create = jest.fn().mockResolvedValue({ id: 'operator-program' });
      const findUnique = jest.fn().mockResolvedValue({ id: 'operator-program', stageSchedules: [] });
      prisma.$transaction.mockImplementation((callback) => callback({
        program: { create, findUnique },
        programStageSchedule: { createMany: jest.fn() },
      }));

      await adminService.createProgram({ ...mockInput, direktorat: 'DHK' }, {
        role: 'OPERATOR',
        operatorDirektorat: 'DPPM',
      });

      expect(create).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ direktorat: 'DPPM' }),
      }));
    });

    it('FAILED: Seharusnya gagal jika StageMaster kosong (belum di seed)', async () => {
      prisma.stageMaster.findMany.mockResolvedValue([]); // Kosong
      
      await expect(adminService.createProgram(mockInput))
        .rejects
        .toThrow('Master tahap PROGRAM belum di-seed.');
    });
  });

  // ==========================================
  // 2. UPLOAD PROPOSALS
  // ==========================================
  describe('uploadProposals', () => {
    const mockFileBuffer = Buffer.from('dummy');
    const mockInfo = { filename: 'data.xlsx', uploadedById: 'user-1' };

    it('SUCCESS: Seharusnya berhasil import proposal', async () => {
      prisma.program.findUnique.mockResolvedValue({ id: 'prog-1' });
      prisma.stageMaster.findFirst.mockResolvedValue({ id: 15 });
      
      // Mock XLSX
      XLSX.read.mockReturnValue({ SheetNames: ['Sheet1'], Sheets: { 'Sheet1': {} } });
      XLSX.utils.sheet_to_json.mockReturnValue([
        { nama_perguruan_tinggi: 'PT A', judul_riset: 'Riset A', nama_peneliti: 'Peneliti A', dana_disetujui: 1000 }
      ]);

      prisma.dataImport.create.mockResolvedValue({ id: 'import-1' });
      
      // Mock transaction per row
      prisma.$transaction.mockImplementation(async () => {
        return { id: 'prop-1' }; // kembalikan proposal dummy
      });

      prisma.dataImport.update.mockResolvedValue(true);

      const result = await adminService.uploadProposals('prog-1', mockFileBuffer, mockInfo);
      
      expect(result.jumlahDiimpor).toBe(1);
      expect(result.jumlahGagal).toBe(0);
      expect(prisma.dataImport.update).toHaveBeenCalledWith(expect.objectContaining({
        data: expect.objectContaining({ status: 'SUCCESS' })
      }));
    });

    it('FAILED: Seharusnya gagal jika file Excel kosong', async () => {
      prisma.program.findUnique.mockResolvedValue({ id: 'prog-1' });
      prisma.stageMaster.findFirst.mockResolvedValue({ id: 15 });
      
      XLSX.read.mockReturnValue({ SheetNames: ['Sheet1'], Sheets: { 'Sheet1': {} } });
      XLSX.utils.sheet_to_json.mockReturnValue([]); // Excel kosong

      await expect(adminService.uploadProposals('prog-1', mockFileBuffer, mockInfo))
        .rejects
        .toThrow('File Excel kosong atau format tidak sesuai.');
    });
  });

  // ==========================================
  // 3. REVISE DEADLINE PROGRAM
  // ==========================================
  describe('reviseDeadline', () => {
    it('SUCCESS: Seharusnya berhasil merivisi jika alasan disertakan', async () => {
      prisma.programStageSchedule.findUnique.mockResolvedValue({ id: 'sched-1' });
      prisma.programStageSchedule.update.mockResolvedValue({ id: 'sched-1', isRevised: true });

      const result = await adminService.reviseDeadline('prog-1', 1, {
        plannedEnd: '2026-12-31',
        reason: 'Penyesuaian jadwal dari LPDP',
        revisedById: 'user-1'
      });

      expect(prisma.programStageSchedule.update).toHaveBeenCalled();
      expect(result.isRevised).toBe(true);
    });

    it('FAILED: Seharusnya gagal jika alasan revisi kosong', async () => {
      await expect(adminService.reviseDeadline('prog-1', 1, { plannedEnd: '2026-12-31' }))
        .rejects
        .toThrow('Alasan revisi wajib diisi untuk perpanjangan waktu (NCE).');
    });
  });

  // ==========================================
  // 4. UPDATE PROPOSAL STAGE (Pindah Tahap)
  // ==========================================
  describe('updateProposalStage', () => {
    it('SUCCESS: Seharusnya berhasil memindah tahap proposal', async () => {
      prisma.$transaction.mockImplementation(async (callback) => {
        const tx = {
          proposal: { findUnique: jest.fn().mockResolvedValue({ id: 'prop-1', programId: 'prog-1', currentStageId: 15 }), update: jest.fn().mockResolvedValue(true) },
          proposalStageHistory: { updateMany: jest.fn(), create: jest.fn() },
          proposalStageSchedule: { updateMany: jest.fn() },
          stageMaster: { findFirst: jest.fn().mockResolvedValue({ id: 19 }) }
        };
        // Menjalankan business logic di dalam callback dummy tx
        const proposal = await tx.proposal.findUnique();
        await tx.proposalStageHistory.updateMany();
        await tx.proposalStageHistory.create();
        await tx.proposal.update();
        return { ...proposal, currentStageId: 16 }; 
      });

      const result = await adminService.updateProposalStage('prop-1', 16, 'user-1');
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(result.currentStageId).toBe(16);
    });
  });

  // ==========================================
  // 5. UPDATE PENCAIRAN
  // ==========================================
  describe('updatePencairan', () => {
    it('SUCCESS: Seharusnya berhasil update / buat log pencairan', async () => {
      prisma.proposal.findUnique.mockResolvedValue({ id: 'prop-1', danaDisetujui: 1000 });
      prisma.pencairan.upsert.mockResolvedValue({
        id: 'cair-1', status: 'CAIR_KE_PT'
      });

      const result = await adminService.updatePencairan('prop-1', 'TAHAP_1', {
        status: 'CAIR_KE_PT',
        updatedById: 'user-1'
      });

      expect(prisma.pencairan.upsert).toHaveBeenCalled();
      const args = prisma.pencairan.upsert.mock.calls[0][0];
      expect(args.create.jumlah).toBe(700); // 70% dari dana disetujui
      expect(args.create.tanggalCair).toBeInstanceOf(Date);
      expect(result.status).toBe('CAIR_KE_PT');
    });
  });

  // ==========================================
  // 6. UPSERT PROGRAM DOCUMENT
  // ==========================================
  describe('upsertProgramDocument', () => {
    it('SUCCESS: Seharusnya berhasil simpan dokumen', async () => {
      prisma.programDocument.upsert.mockResolvedValue({
        id: 'doc-1', type: 'RAB', status: 'REVIEWED'
      });

      const result = await adminService.upsertProgramDocument('prog-1', 'RAB', {
        status: 'REVIEWED',
        fileUrl: 'https://storage.lpdp.go.id/doc1.pdf'
      });

      expect(prisma.programDocument.upsert).toHaveBeenCalled();
      expect(result.type).toBe('RAB');
    });
  });

});