import type { StageStatus } from '../../../../lib/stageStatus';

/** Kelas warna kartu/penanda/badge tahapan di panel updater, berdasarkan status. */
export const stageStyles = (s: StageStatus) => ({
  card: s.isOverdue
    ? 'bg-white ring-2 ring-rose-200'
    : s.isCurrent
    ? 'bg-white ring-2 ring-blue-200'
    : 'bg-white',
  dot: s.isCompleted
    ? s.isLateCompleted
      ? 'bg-amber-500 text-white'
      : 'bg-emerald-500 text-white'
    : s.isOverdue
    ? 'bg-red-600 text-white'
    : s.isCurrent
    ? 'bg-blue-600 text-white'
    : 'bg-slate-200 text-slate-600',
  badge: s.isCompleted
    ? s.isLateCompleted
      ? 'bg-amber-100 text-amber-800'
      : 'bg-emerald-100 text-emerald-800'
    : s.isOverdue
    ? 'bg-rose-100 text-rose-700'
    : s.isCurrent
    ? 'bg-blue-100 text-blue-800'
    : 'bg-slate-100 text-slate-500',
  label: s.isCompleted
    ? s.isLateCompleted
      ? 'Selesai (Terlambat)'
      : 'Selesai'
    : s.isOverdue
    ? 'Overdue'
    : s.isCurrent
    ? 'Sedang Berjalan'
    : 'Belum Mulai',
});
