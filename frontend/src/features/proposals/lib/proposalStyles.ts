/** Warna badge luaran per jenis output. */
export const OUTPUT_BADGE: Record<string, string> = {
  PROTOTIPE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PATEN: 'bg-blue-50 text-blue-700 border-blue-200',
  PUBLIKASI_JURNAL: 'bg-purple-50 text-purple-700 border-purple-200',
  LAINNYA: 'bg-slate-50 text-slate-700 border-slate-200',
};

/** Warna badge status proposal berdasarkan nama tahap. */
export function statusBadge(status: string) {
  if (status === 'Selesai') return 'bg-emerald-100 text-emerald-800';
  if (status.includes('Pelaksanaan') || status.includes('Pencairan') || status.includes('Monitoring')) {
    return 'bg-amber-100 text-amber-800';
  }
  return 'bg-rose-100 text-rose-800';
}

export const PAGE_SIZE = 20;
