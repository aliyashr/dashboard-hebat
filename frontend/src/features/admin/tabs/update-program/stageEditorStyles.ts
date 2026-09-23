import type { StageStatus } from '../../../../lib/stageStatus';

/** Kelas warna kartu/penanda/badge tahapan di panel updater, berdasarkan status. */
export const stageStyles = (s: StageStatus) => ({
  card: s.isOverdue
    ? 'bg-red-50/50 border-red-300 ring-1 ring-red-200'
    : s.isCompleted
    ? 'bg-white border-slate-200'
    : s.isCurrent
    ? 'bg-blue-50/40 border-blue-300'
    : 'bg-slate-50/60 border-slate-200',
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
    ? 'bg-red-100 text-red-800 font-extrabold'
    : s.isCurrent
    ? 'bg-blue-100 text-blue-800'
    : 'bg-slate-100 text-slate-500',
  label: s.isCompleted
    ? s.isLateCompleted
      ? 'Selesai (Terlambat)'
      : 'Selesai (Tepat Waktu)'
    : s.isOverdue
    ? 'Overdue (Melewati Target)'
    : s.isCurrent
    ? 'Sedang Berjalan'
    : 'Belum Mulai',
});
