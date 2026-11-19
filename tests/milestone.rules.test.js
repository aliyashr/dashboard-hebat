// Uji unit aturan engine milestone (redesign-milestone.md bagian 5).
jest.mock('../backend/src/config/prisma', () => ({}));

const rules = require('../backend/src/modules/milestone/milestone.rules');
const { userOf, adminAccess, accessFor } = require('./helpers/access');

const task = (status) => ({ status });

describe('progres TAHAP_PROGRAM dan CUSTOM (rata-rata to-do aktif)', () => {
  it('BELUM = 0, BERJALAN = 50, SELESAI = 100', () => {
    expect(rules.taskProgress([task('BELUM_MULAI')]).percent).toBe(0);
    expect(rules.taskProgress([task('BERJALAN')]).percent).toBe(50);
    expect(rules.taskProgress([task('SELESAI')]).percent).toBe(100);
    expect(rules.taskProgress([task('SELESAI'), task('BERJALAN'), task('BELUM_MULAI')]).percent).toBe(50);
    expect(rules.taskProgress([task('SELESAI'), task('BERJALAN')])).toEqual({ total: 2, done: 1, running: 1, percent: 75 });
  });

  it('tanpa to-do aktif = 0', () => {
    expect(rules.taskProgress([]).percent).toBe(0);
  });
});

describe('progres TAHAP_PROPOSAL (dari posisi proposal, bukan to-do)', () => {
  it('persentase proposal yang mencapai atau melewati tahap milestone', () => {
    // Tahap 17 (Pencairan Tahap I): proposal di 16, 17, 18, 21 -> 3 dari 4
    expect(rules.proposalProgress(17, [16, 17, 18, 21])).toEqual({ total: 4, reached: 3, percent: 75 });
    expect(rules.proposalProgress(21, [21, 21])).toMatchObject({ percent: 100 });
  });

  it('tanpa proposal = 0', () => {
    expect(rules.proposalProgress(16, [])).toEqual({ total: 0, reached: 0, percent: 0 });
  });
});

describe('terlambat', () => {
  it('lewat deadline dan progres < 100 = terlambat', () => {
    expect(rules.isLate({ deadline: '2026-11-10', percent: 50, today: '2026-11-19' })).toBe(true);
    expect(rules.daysLate('2026-11-10', '2026-11-19')).toBe(9);
  });

  it('hari deadline belum terlambat; progres 100 atau tahap selesai tidak terlambat; tanpa deadline tidak terlambat', () => {
    expect(rules.isLate({ deadline: '2026-11-19', percent: 0, today: '2026-11-19' })).toBe(false);
    expect(rules.isLate({ deadline: '2026-11-10', percent: 100, today: '2026-11-19' })).toBe(false);
    expect(rules.isLate({ deadline: '2026-11-10', percent: 0, stageDone: true, today: '2026-11-19' })).toBe(false);
    expect(rules.isLate({ deadline: null, percent: 0, today: '2026-11-19' })).toBe(false);
  });
});

describe('hak memicu perubahan tahap', () => {
  it('direktorat pemilik, Setditjen, dan admin boleh; direktorat lain dan pengguna tanpa unit tidak', () => {
    expect(rules.canWriteProgram(userOf('DPPM'), 'DPPM')).toBe(true);
    expect(rules.canWriteProgram(userOf('SET'), 'DPPM')).toBe(true);
    expect(rules.canWriteProgram(adminAccess(), 'DBTPP')).toBe(true);
    expect(rules.canWriteProgram(userOf('DHK'), 'DPPM')).toBe(false);
    expect(rules.canWriteProgram(accessFor(), 'DPPM')).toBe(false);
  });
});

describe('tim yang boleh memegang to-do', () => {
  const programDppm = { kind: 'TAHAP_PROGRAM', unitId: null, direktorat: 'DPPM' };
  const team = (id, mainUnitType, mainDirektoratCode = null) => ({ id, mainUnitType, mainDirektoratCode });

  it('milestone program DPPM: tim DPPM dan tim Setditjen boleh', () => {
    expect(rules.teamEligible(programDppm, team('dppm-riset', 'DIREKTORAT', 'DPPM'))).toBe(true);
    expect(rules.teamEligible(programDppm, team('set-keu', 'SEKRETARIAT'))).toBe(true);
  });

  it('tim DHK ditolak mengambil to-do program DPPM', () => {
    expect(rules.teamEligible(programDppm, team('dhk-produk', 'DIREKTORAT', 'DHK'))).toBe(false);
  });

  it('milestone CUSTOM: hanya tim pemilik', () => {
    const custom = { kind: 'CUSTOM', unitId: 'dppm-riset', direktorat: null };
    expect(rules.teamEligible(custom, team('dppm-riset', 'DIREKTORAT', 'DPPM'))).toBe(true);
    expect(rules.teamEligible(custom, team('dppm-konsorsium', 'DIREKTORAT', 'DPPM'))).toBe(false);
    expect(rules.teamEligible(custom, team('set-keu', 'SEKRETARIAT'))).toBe(false);
  });
});

describe('peringatan deadline dan tawaran tahap selesai', () => {
  it('deadline to-do melewati milestone: diizinkan dengan peringatan', () => {
    expect(rules.dueDateWarnings('2026-12-01', '2026-11-30')).toHaveLength(1);
    expect(rules.dueDateWarnings('2026-11-30', '2026-11-30')).toEqual([]);
    expect(rules.dueDateWarnings('2026-12-01', null)).toEqual([]);
  });

  it('tawaran hanya untuk TAHAP_PROGRAM, progres 100, tahap belum selesai, dan pengguna berhak', () => {
    const base = { kind: 'TAHAP_PROGRAM', percent: 100, stageDone: false, canWrite: true, lastCompletedDate: '2026-11-18', stageName: 'Review APIP', milestoneId: 'm1' };
    expect(rules.stageCompletionOffer(base)).toEqual({ milestone_id: 'm1', stage_name: 'Review APIP', actual_end: '2026-11-18' });
    expect(rules.stageCompletionOffer({ ...base, percent: 50 })).toBeNull();
    expect(rules.stageCompletionOffer({ ...base, stageDone: true })).toBeNull();
    expect(rules.stageCompletionOffer({ ...base, canWrite: false })).toBeNull();
    expect(rules.stageCompletionOffer({ ...base, kind: 'CUSTOM' })).toBeNull();
  });
});
