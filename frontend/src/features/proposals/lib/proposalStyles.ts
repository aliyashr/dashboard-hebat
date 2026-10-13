export { OUTPUT_BADGE } from '../../../lib/outputBadge';

/** Warna badge status proposal berdasarkan nama tahap. */
export function statusBadge(status: string) {
  if (status === 'Selesai') return 'bg-emerald-100 text-emerald-800';
  if (status.includes('Pelaksanaan') || status.includes('Pencairan') || status.includes('Monitoring')) {
    return 'bg-amber-100 text-amber-800';
  }
  return 'bg-rose-100 text-rose-800';
}

export const PAGE_SIZE = 20;
