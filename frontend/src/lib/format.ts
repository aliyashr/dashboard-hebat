/** Format angka menjadi "Rp 1.250.000". */
export function formatRupiah(value: number | null | undefined): string {
  return 'Rp ' + Math.round(Number(value) || 0).toLocaleString('id-ID');
}

/** Nilai rupiah dalam satuan miliar (angka). */
export function toMiliar(value: number | null | undefined): number {
  return (Number(value) || 0) / 1_000_000_000;
}

/** "Rp 12,4 M" */
export function formatMiliar(value: number | null | undefined, digits = 1): string {
  return `Rp ${toMiliar(value).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: digits })} M`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** "2026-09-22" atau ISO string -> "22 Sep 2026". */
/** Persen gaya Indonesia: 82,1% atau 70% (koma desimal, tanpa ,0), selaras dengan format rupiah dan miliar. */
export function formatPercent(value: number | null | undefined, digits = 1): string {
  const n = Number(value) || 0;
  return `${n.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: digits })}%`;
}

export function formatIndoDate(value: string | null | undefined): string {
  if (!value) return '-';
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return '-';
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** Tanggal hari ini dalam format YYYY-MM-DD (zona waktu lokal). */
export function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export const OUTPUT_LABELS: Record<string, string> = {
  PATEN: 'Paten',
  PROTOTIPE: 'Prototipe',
  PUBLIKASI_JURNAL: 'Publikasi Jurnal',
  LAINNYA: 'Lainnya',
};

export const PENCAIRAN_LABELS: Record<string, string> = {
  MENUNGGU_PENCAIRAN: 'Menunggu Pencairan',
  VERIFIKASI_PMO: 'Verifikasi PMO',
  DIKEMBALIKAN_PMO: 'Dikembalikan PMO',
  VERIFIKASI_LPDP: 'Verifikasi LPDP',
  DIKEMBALIKAN_LPDP: 'Dikembalikan LPDP',
  CAIR_KE_PT: 'Cair ke PT',
  CAIR_KE_PENELITI: 'Cair ke Peneliti',
};

export function isCair(status?: string | null): boolean {
  return status === 'CAIR_KE_PT' || status === 'CAIR_KE_PENELITI';
}

/** Escape teks sebelum disisipkan ke HTML mentah (mis. popup Leaflet). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
