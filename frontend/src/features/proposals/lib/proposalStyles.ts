export { OUTPUT_BADGE } from '../../../lib/outputBadge';

/** Warna badge status proposal berdasarkan nama tahap. */
export function statusBadge(status: string) {
  if (status === 'Selesai') return 'bg-[#0b2447]/10 text-[#0b2447]';
  if (status.includes('Pelaksanaan') || status.includes('Pencairan') || status.includes('Monitoring')) {
    return 'bg-blue-50 text-blue-700';
  }
  return 'bg-slate-100 text-slate-600';
}

export const PAGE_SIZE = 20;
