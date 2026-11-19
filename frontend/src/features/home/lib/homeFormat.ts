// Format tanggal khusus Beranda. Semua tanggal "YYYY-MM-DD" (kalender Asia/Jakarta) diolah sebagai UTC murni
// agar tidak bergeser oleh zona waktu peramban.
const DAY_MS = 86_400_000;

const parseISODate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);
const fmt = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' });

/** Hari ini menurut Asia/Jakarta, "YYYY-MM-DD". */
export const jakartaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

/** "Senin, 16 November 2026". */
export const longDate = (iso: string) => fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(parseISODate(iso));

/** "Rab, 18 Nov". */
export const shortDate = (iso: string) => fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(parseISODate(iso));

/** "18 November 2026" (tanpa tahun bila withYear false). */
export const dayMonth = (iso: string, withYear = true) =>
  fmt({ day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) }).format(parseISODate(iso));

/** "November 2026". */
export const monthYear = (iso: string) => fmt({ month: 'long', year: 'numeric' }).format(parseISODate(iso));

/** Selisih hari kalender (b - a). */
export const diffDays = (a: string, b: string) => Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / DAY_MS);

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Senin pada minggu tanggal tersebut (minggu Senin sampai Minggu, sama dengan utils/period.js). */
export function mondayOf(iso: string): string {
  const dow = parseISODate(iso).getUTCDay();
  return addDays(iso, dow === 0 ? -6 : 1 - dow);
}

export const firstOfMonth = (iso: string) => `${iso.slice(0, 7)}-01`;

export function addMonths(iso: string, months: number): string {
  const d = parseISODate(firstOfMonth(iso));
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** Label tenggat singkat relatif terhadap hari ini. */
export function dueLabel(due: string | null, today: string, done = false): string {
  if (!due) return 'Tanpa tenggat';
  const diff = diffDays(today, due);
  if (!done && diff < 0) return `Terlambat ${-diff} hari`;
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Besok';
  return shortDate(due);
}

