import React from 'react';
import { AlarmClock, CircleAlert, CircleCheckBig, ListTodo } from 'lucide-react';
import type { HomeTaskStats } from '../../../types/home';

const CARDS: { key: keyof HomeTaskStats; label: string; hint: string; icon: React.ElementType; tile: string; iconBox: string }[] = [
  { key: 'active', label: 'Tugas aktif', hint: 'Belum selesai, tenggat dalam periode atau sudah lewat', icon: ListTodo, tile: 'bg-[#e3eefd]', iconBox: 'bg-blue-400 text-white' },
  { key: 'done', label: 'Selesai', hint: 'Diselesaikan dalam periode ini', icon: CircleCheckBig, tile: 'bg-emerald-50', iconBox: 'bg-emerald-500 text-white' },
  { key: 'late', label: 'Terlambat', hint: 'Belum selesai dan tenggat sudah lewat', icon: CircleAlert, tile: 'bg-rose-50', iconBox: 'bg-rose-500 text-white' },
  { key: 'due_3_days', label: 'Tenggat 3 hari lagi', hint: 'Tenggat hari ini sampai 3 hari ke depan', icon: AlarmClock, tile: 'bg-amber-50', iconBox: 'bg-amber-400 text-white' },
];

/** Empat ubin angka tugas (PIC atau pendukung), berwarna lembut dengan ikon. */
export const TaskStatCards: React.FC<{ stats?: HomeTaskStats; loading: boolean }> = ({ stats, loading }) => (
  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy={loading}>
    {CARDS.map((card) => {
      const value = stats?.[card.key];
      const Icon = card.icon;
      const alert = card.key === 'late' && (value ?? 0) > 0;
      return (
        <div key={card.key} title={card.hint} className={`flex items-center gap-4 rounded-[28px] p-5 ${card.tile} ${alert ? 'ring-2 ring-rose-200' : ''}`}>
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${card.iconBox}`}>
            <Icon className="h-6 w-6" strokeWidth={2} />
          </span>
          <span className="min-w-0">
            <span className={`block text-3xl font-semibold tabular-nums leading-tight sm:text-4xl ${alert ? 'text-rose-700' : 'text-[#0b2447]'}`}>
              {loading && value === undefined ? <span className="inline-block h-9 w-10 animate-pulse rounded-lg bg-white/70" /> : value ?? '-'}
            </span>
            <span className="block text-[15px] text-slate-600">{card.label}</span>
          </span>
        </div>
      );
    })}
  </div>
);
