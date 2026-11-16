import React from 'react';
import type { HomeTaskStats } from '../../../types/home';

const CARDS: { key: keyof HomeTaskStats; label: string; hint: string }[] = [
  { key: 'active', label: 'Tugas aktif', hint: 'Belum selesai, tenggat dalam periode atau sudah lewat' },
  { key: 'done', label: 'Selesai', hint: 'Diselesaikan dalam periode ini' },
  { key: 'late', label: 'Terlambat', hint: 'Belum selesai dan tenggat sudah lewat' },
  { key: 'due_3_days', label: 'Tenggat 3 hari lagi', hint: 'Tenggat hari ini sampai 3 hari ke depan' },
];

/** Empat kotak angka tugas tempat pengguna menjadi PIC atau pendukung. */
export const TaskStatCards: React.FC<{ stats?: HomeTaskStats; loading: boolean }> = ({ stats, loading }) => (
  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy={loading}>
    {CARDS.map((card) => {
      const value = stats?.[card.key];
      const alert = card.key === 'late' && (value ?? 0) > 0;
      return (
        <div
          key={card.key}
          title={card.hint}
          className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${alert ? 'border-red-300 ring-1 ring-red-200' : 'border-slate-200'}`}
        >
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{card.label}</p>
          <p className={`mt-1 text-3xl font-extrabold tabular-nums ${alert ? 'text-red-700' : 'text-slate-950'}`}>
            {loading && value === undefined ? <span className="inline-block h-8 w-10 animate-pulse rounded bg-slate-100" /> : value ?? '-'}
          </p>
        </div>
      );
    })}
  </div>
);
