const { periodRange, todayJakarta, diffDaysISO, parsePeriod } = require('../backend/src/utils/period');

describe('utils/period (Asia/Jakarta, minggu Senin-Minggu)', () => {
  it('memakai tanggal Jakarta, bukan UTC', () => {
    // 2026-11-16 18:30 UTC = 2026-11-17 01:30 WIB
    expect(todayJakarta(new Date('2026-11-16T18:30:00Z'))).toBe('2026-11-17');
  });

  it('minggu ini: Senin s.d. Minggu', () => {
    // Senin, 16 November 2026 (WIB)
    expect(periodRange('week', new Date('2026-11-16T03:00:00Z'))).toEqual({ key: 'week', start: '2026-11-16', end: '2026-11-22' });
    // Minggu, 22 November 2026 (WIB) masih minggu yang sama
    expect(periodRange('week', new Date('2026-11-22T10:00:00Z'))).toEqual({ key: 'week', start: '2026-11-16', end: '2026-11-22' });
  });

  it('bulan ini dan semua', () => {
    expect(periodRange('month', new Date('2026-02-10T03:00:00Z'))).toEqual({ key: 'month', start: '2026-02-01', end: '2026-02-28' });
    expect(periodRange('all')).toEqual({ key: 'all', start: null, end: null });
  });

  it('utilitas lain', () => {
    expect(diffDaysISO('2026-11-12', '2026-11-16')).toBe(4);
    expect(parsePeriod('bulan')).toBe('week');
    expect(parsePeriod('month')).toBe('month');
  });
});
