// Timeline jadwal halaman tim (redesign-milestone.md D.2d): milestone dan to-do berdasarkan deadline,
// tampilan minggu atau bulan. Data diambil dari board (tanpa permintaan tambahan).
import React from 'react';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import type { ISODate } from '../../../types/common';
import { Segmented } from './ui';

export interface TimelineItem {
  type: 'TASK' | 'MILESTONE';
  id: string;
  title: string;
  date: ISODate;
  done: boolean;
  late: boolean;
}

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDaysISO = (value: ISODate, days: number) => {
  const d = new Date(`${value}T12:00:00`);
  d.setDate(d.getDate() + days);
  return iso(d);
};
export const mondayOf = (value: ISODate) => {
  const d = new Date(`${value}T12:00:00`);
  return addDaysISO(value, -((d.getDay() + 6) % 7));
};

/** Hari-hari yang ditampilkan: minggu = 7 hari; bulan = grid Senin sampai Minggu yang menutupi bulan itu. */
function daysFor(anchor: ISODate, mode: 'week' | 'month') {
  if (mode === 'week') {
    const start = mondayOf(anchor);
    return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  }
  const d = new Date(`${anchor}T12:00:00`);
  const first = iso(new Date(d.getFullYear(), d.getMonth(), 1, 12));
  const last = iso(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
  const start = mondayOf(first);
  const days: ISODate[] = [];
  for (let day = start; day <= last || days.length % 7 !== 0; day = addDaysISO(day, 1)) days.push(day);
  return days;
}

export const BoardTimeline: React.FC<{
  title?: string;
  items: TimelineItem[];
  today: ISODate;
  anchor: ISODate;
  mode: 'week' | 'month';
  onMode: (mode: 'week' | 'month') => void;
  onAnchor: (anchor: ISODate) => void;
  onSelectTask: (id: string) => void;
}> = ({ title = 'Timeline jadwal', items, today, anchor, mode, onMode, onAnchor, onSelectTask }) => {
  const days = daysFor(anchor, mode);
  const month = new Date(`${anchor}T12:00:00`).getMonth();
  const label = mode === 'week'
    ? `${new Date(`${days[0]}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long' })} sampai ${new Date(`${days[6]}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
    : new Date(`${anchor}T12:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  const shift = (direction: -1 | 1) => {
    if (mode === 'week') return onAnchor(addDaysISO(anchor, direction * 7));
    const d = new Date(`${anchor}T12:00:00`);
    return onAnchor(iso(new Date(d.getFullYear(), d.getMonth() + direction, 1, 12)));
  };

  return (
    <section id="timeline" aria-labelledby="timeline-title" className="scroll-mt-6 rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="timeline-title" className="text-2xl font-semibold tracking-tight text-[#0b2447]">{title}</h2>
          <p className="mt-1 text-[15px] text-slate-500">{label}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Tampilan timeline" value={mode} onChange={onMode} options={[{ value: 'week', label: 'Minggu' }, { value: 'month', label: 'Bulan' }]} />
          <button type="button" onClick={() => onAnchor(today)} className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">Hari ini</button>
          <button type="button" onClick={() => shift(-1)} aria-label="Sebelumnya" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => shift(1)} aria-label="Berikutnya" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <div className="grid min-w-[840px] grid-cols-7 gap-2">
          {DAY_NAMES.map((name) => <div key={name} className="px-2 text-xs font-semibold text-slate-500">{name}</div>)}
          {days.map((day) => {
            const dayItems = items.filter((item) => item.date === day);
            const outside = mode === 'month' && new Date(`${day}T12:00:00`).getMonth() !== month;
            const isToday = day === today;
            return (
              <div key={day} aria-current={isToday ? 'date' : undefined} className={`flex flex-col rounded-2xl bg-white p-2 ${mode === 'week' ? 'min-h-[200px]' : 'min-h-[110px]'} ${isToday ? 'ring-2 ring-blue-400' : ''} ${outside ? 'opacity-40' : ''}`}>
                <span className={`mb-1.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ${isToday ? 'bg-blue-400 text-white' : 'text-slate-700'}`}>{Number(day.slice(8))}</span>
                <ul className="space-y-1">
                  {dayItems.slice(0, mode === 'week' ? 12 : 3).map((item) => (
                    <li key={`${item.type}-${item.id}`}>
                      {item.type === 'TASK' ? (
                        <button type="button" onClick={() => onSelectTask(item.id)} title={item.title} className={`w-full rounded-lg px-2 py-1 text-left text-[11px] font-medium leading-snug ${item.done ? 'bg-emerald-50 text-emerald-800 line-through' : item.late ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-800'}`}>
                          <span className="line-clamp-2">{item.title}</span>
                        </button>
                      ) : (
                        <span title={item.title} className={`flex items-start gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold leading-snug ${item.done ? 'bg-emerald-50 text-emerald-800' : item.late ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
                          <Flag className="mt-0.5 h-3 w-3 shrink-0" /><span className="line-clamp-2">{item.title}</span>
                        </span>
                      )}
                    </li>
                  ))}
                  {dayItems.length > (mode === 'week' ? 12 : 3) && <li className="px-2 text-[11px] text-slate-500">+{dayItems.length - (mode === 'week' ? 12 : 3)} lainnya</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
