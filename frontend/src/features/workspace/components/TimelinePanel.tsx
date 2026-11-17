import React from 'react';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import { ErrorState } from '../../../components/ui/QueryState';
import type { CalendarEvent } from '../../../types/workspace';

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Timeline mingguan (Senin–Minggu): kartu per hari berisi tenggat tugas dan target milestone. */
export const TimelinePanel: React.FC<{
  from: string;
  today: string;
  events: CalendarEvent[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onShift: (direction: -1 | 1) => void;
  onToday: () => void;
  onSelectTask: (id: string) => void;
}> = ({ from, today, events, loading, error, onRetry, onShift, onToday, onSelectTask }) => {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const label = (iso: string, withYear = false) => new Date(`${iso}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) });
  const inThisWeek = days.includes(today);

  return (
    <section id="kalender" aria-labelledby="kalender-title" className="scroll-mt-6 rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="kalender-title" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Timeline</h2>
          <p className="mt-1 text-[15px] text-slate-500">{label(days[0])} sampai {label(days[6], true)}</p>
        </div>
        <div className="flex items-center gap-2">
          {!inThisWeek && <button type="button" onClick={onToday} className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">Minggu ini</button>}
          <button type="button" onClick={() => onShift(-1)} aria-label="Minggu sebelumnya" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"><ChevronLeft className="h-5 w-5" /></button>
          <button type="button" onClick={() => onShift(1)} aria-label="Minggu berikutnya" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>

      {error ? <ErrorState error={error} onRetry={onRetry} /> : (
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <ol className="grid min-w-[840px] grid-cols-7 gap-3" aria-busy={loading}>
            {days.map((day, i) => {
              const isToday = day === today;
              const items = events.filter((e) => e.date === day);
              return (
                <li key={day} aria-current={isToday ? 'date' : undefined} className={`flex min-h-[220px] flex-col rounded-[24px] bg-white p-3 ${isToday ? 'ring-2 ring-blue-400' : ''}`}>
                  <div className="mb-3 flex items-center justify-between px-1">
                    <span className={`text-sm ${isToday ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>{DAY_NAMES[i]}</span>
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[15px] font-semibold ${isToday ? 'bg-blue-400 text-white' : 'text-slate-800'}`}>{Number(day.slice(8))}</span>
                  </div>
                  <ul className="space-y-1.5">
                    {items.map((event) => (
                      <li key={`${event.type}-${event.id}`}>
                        {event.type === 'TASK' ? (
                          <button
                            type="button"
                            onClick={() => onSelectTask(event.id)}
                            title={`${event.title}${event.pic ? ` · ${event.pic.name}` : ''}`}
                            className={`w-full rounded-xl px-2.5 py-1.5 text-left text-xs font-medium leading-snug transition hover:brightness-95 ${
                              event.status === 'SELESAI' ? 'bg-emerald-50 text-emerald-800 line-through decoration-emerald-400'
                                : event.is_late ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-800'
                            }`}
                          >
                            <span className="line-clamp-2">{event.title}</span>
                          </button>
                        ) : (
                          <span title={event.title} className={`flex items-start gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold leading-snug ${event.is_late ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
                            <Flag className="mt-0.5 h-3 w-3 shrink-0" /><span className="line-clamp-2">{event.title}</span>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
};
