// Rentang periode "Minggu Ini" / "Bulan Ini" / "Semua" berdasarkan tanggal di zona Asia/Jakarta
// (ARSITEKTUR.md 5.1, Q10: minggu = Senin s.d. Minggu). Dipakai Jalur A, B, E, F. File bersama, beku.
// Semua tanggal dikembalikan sebagai string "YYYY-MM-DD" (cocok dengan kolom @db.Date).

const TIME_ZONE = 'Asia/Jakarta';

/** "YYYY-MM-DD" untuk sebuah Date pada zona Asia/Jakarta. */
function toJakartaDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Hari ini (Asia/Jakarta) sebagai "YYYY-MM-DD". */
function todayJakarta(now = new Date()) {
  return toJakartaDate(now);
}

/** Tambah n hari pada "YYYY-MM-DD" (aritmetika kalender, tanpa zona). */
function addDaysISO(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Selisih hari (b - a) antara dua "YYYY-MM-DD". */
function diffDaysISO(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * @param {'week'|'month'|'all'} period
 * @returns {{ key: string, start: string|null, end: string|null }} batas inklusif; 'all' -> null/null
 */
function periodRange(period = 'week', now = new Date()) {
  const today = todayJakarta(now);
  if (period === 'all') return { key: 'all', start: null, end: null };
  if (period === 'month') {
    const [y, m] = today.split('-').map(Number);
    const start = `${y}-${String(m).padStart(2, '0')}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { key: 'month', start, end: `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}` };
  }
  // week: Senin s.d. Minggu
  const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Minggu
  const offsetToMonday = dow === 0 ? -6 : 1 - dow;
  const start = addDaysISO(today, offsetToMonday);
  return { key: 'week', start, end: addDaysISO(start, 6) };
}

/** Normalisasi query ?period= (nilai tak dikenal -> default). */
function parsePeriod(value, fallback = 'week') {
  return ['week', 'month', 'all'].includes(value) ? value : fallback;
}

/** "YYYY-MM-DD" -> Date UTC tengah malam, untuk filter Prisma pada kolom @db.Date. */
function isoToDbDate(isoDate) {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

module.exports = {
  TIME_ZONE,
  toJakartaDate,
  todayJakarta,
  addDaysISO,
  diffDaysISO,
  periodRange,
  parsePeriod,
  isoToDbDate,
};
