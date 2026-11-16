// Format tanggal & waktu khusus Beranda (Asia/Jakarta).
const TZ = 'Asia/Jakarta';
const DAY_MS = 86_400_000;

const parseISODate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);

/** "Senin, 16 November 2026" dari "YYYY-MM-DD". */
export function longDate(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(parseISODate(iso));
}

/** "Rab, 18 Nov" dari "YYYY-MM-DD". */
export function shortDate(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(parseISODate(iso));
}

/** Selisih hari kalender (b - a). */
export function diffDays(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / DAY_MS);
}

/** Label tenggat relatif terhadap hari ini: "Hari ini", "Besok", "Kemarin", atau "Rab, 18 Nov". */
export function dueLabel(due: string | null, today: string): string {
  if (!due) return 'Tanpa tenggat';
  const diff = diffDays(today, due);
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Besok';
  if (diff === -1) return 'Kemarin';
  return shortDate(due);
}

/** Sapaan berdasarkan jam di Jakarta. */
export function greetingWord(now = new Date()): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: TZ }).format(now));
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

/** "baru saja", "10 menit lalu", "1 jam lalu", "Kemarin", "3 hari lalu", lalu tanggal. */
export function relativeTime(isoDateTime: string, now = new Date()): string {
  const then = new Date(isoDateTime);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return 'baru saja';
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const fmt = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
  const days = diffDays(fmt(then), fmt(now));
  if (days <= 1) return 'Kemarin';
  if (days < 7) return `${days} hari lalu`;
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ }).format(then);
}
