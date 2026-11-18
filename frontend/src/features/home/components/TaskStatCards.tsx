import React from 'react';
import { AlarmClock, CircleAlert, CircleCheckBig, ListTodo } from 'lucide-react';
import type { HomeTaskStats } from '../../../types/home';

const CARDS: { key: keyof HomeTaskStats; label: string; hint: string; icon: React.ElementType }[] = [
  { key: 'active', label: 'Tugas aktif', hint: 'Belum selesai, tenggat dalam periode atau sudah lewat', icon: ListTodo },
  { key: 'done', label: 'Selesai', hint: 'Diselesaikan dalam periode ini', icon: CircleCheckBig },
  { key: 'late', label: 'Terlambat', hint: 'Belum selesai dan tenggat sudah lewat', icon: CircleAlert },
  { key: 'due_3_days', label: 'Tenggat 3 hari lagi', hint: 'Tenggat hari ini sampai 3 hari ke depan', icon: AlarmClock },
];

/**
 * Empat ubin angka tugas dalam satu keluarga warna: ubin pertama navy sebagai sorotan,
 * sisanya putih dengan ikon biru lembut. Merah hanya muncul bila ada tugas terlambat.
 */
export const TaskStatCards: React.FC<{ stats?: HomeTaskStats; loading: boolean }> = ({ stats, loading }) => (
  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-busy={loading}>
    {CARDS.map((card, index) => {
      const value = stats?.[card.key];
      const Icon = card.icon;
      const primary = index === 0;
      const alert = card.key === 'late' && (value ?? 0) > 0;
      const tile = primary
        ? 'bg-gradient-to-br from-[#0b2447] to-[#1e4fae] text-white'
        : 'bg-white shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)]';
      const iconBox = primary ? 'bg-white/15 text-white' : alert ? 'bg-rose-50 text-rose-600' : 'bg-[#eef3fb] text-blue-600';
      const number = primary ? 'text-white' : alert ? 'text-rose-600' : 'text-[#0b2447]';
      return (
        <div key={card.key} title={card.hint} className={`flex items-center gap-4 rounded-[28px] p-5 ${tile}`}>
          <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${iconBox}`}>
            <Icon className="h-6 w-6" strokeWidth={2} />
          </span>
          <span className="min-w-0">
            <span className={`block text-3xl font-semibold tabular-nums leading-tight sm:text-4xl ${number}`}>
              {loading && value === undefined ? <span className={`inline-block h-9 w-10 animate-pulse rounded-lg ${primary ? 'bg-white/20' : 'bg-slate-100'}`} /> : value ?? '-'}
            </span>
            <span className={`block text-[15px] ${primary ? 'text-blue-100' : 'text-slate-500'}`}>{card.label}</span>
          </span>
        </div>
      );
    })}
  </div>
);
