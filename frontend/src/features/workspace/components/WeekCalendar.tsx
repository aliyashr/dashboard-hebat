// Kalender 7 hari (Senin sampai Minggu) di bagian atas halaman tim: milestone dan to-do berdasarkan deadline.
// Data sama dengan BoardTimeline (dari board), tanpa permintaan tambahan.
import React from 'react';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import type { ISODate } from '../../../types/common';
import { addDaysISO, mondayOf, type TimelineItem } from './BoardTimeline';

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MAX_ITEMS = 6;
const fmt = (day: ISODate, options: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00`).toLocaleDateString('id-ID', options);

export const WeekCalendar: React.FC<{
  items: TimelineItem[];
  today: ISODate;
  anchor: ISODate;
  onAnchor: (anchor: ISODate) => void;
  onSelectTask: (id: string) => void;
}> = ({ items, today, anchor, onAnchor, onSelectTask }) => {
  const start = mondayOf(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
  const sameMonth = days[0].slice(0, 7) === days[6].slice(0, 7);
  const label = `${fmt(days[0], sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'long' })} sampai ${fmt(days[6], { day: 'numeric', month: 'long', year: 'numeric' })}`;

  return (
    <section id="timeline" aria-labelledby="timeline-title" className="scroll-mt-6 rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="timeline-title" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Timeline</h2>
          <p className="mt-1 text-[15px] text-slate-500">{label}</p>
        </div>
        <div className="flex items-center gap-2">
          {!days.includes(today) && (
            <button type="button" onClick={() => onAnchor(today)} className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
              Minggu ini
            </button>
          )}
          <button type="button" onClick={() => onAnchor(addDaysISO(start, -7))} aria-label="Minggu sebelumnya" className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => onAnchor(addDaysISO(start, 7))} aria-label="Minggu berikutnya" className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <ol className="grid min-w-[840px] grid-cols-7 gap-2.5">
          {days.map((day, index) => {
            const isToday = day === today;
            const dayItems = items.filter((item) => item.date === day);
            return (
              <li
                key={day}
                aria-current={isToday ? 'date' : undefined}
                aria-label={fmt(day, { weekday: 'long', day: 'numeric', month: 'long' })}
                className={`flex min-h-[240px] flex-col rounded-[22px] bg-white p-3 ${isToday ? 'ring-2 ring-blue-400' : ''}`}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className={`text-sm ${isToday ? 'font-semibold text-[#0b2447]' : 'text-slate-500'}`}>{DAY_NAMES[index]}</span>
                  <span className={`flex h-8 min-w-8 items-center justify-center rounded-full px-1 text-[15px] font-semibold ${isToday ? 'bg-blue-400 text-white' : 'text-[#0b2447]'}`}>
                    {Number(day.slice(8))}
                  </span>
                </div>
                <ul className="space-y-1">
                  {dayItems.slice(0, MAX_ITEMS).map((item) => (
                    <li key={`${item.type}-${item.id}`}>
                      {item.type === 'TASK' ? (
                        <button
                          type="button"
                          onClick={() => onSelectTask(item.id)}
                          title={item.title}
                          className={`w-full rounded-lg px-2 py-1 text-left text-[11px] font-medium leading-snug ${item.done ? 'bg-emerald-50 text-emerald-800 line-through' : item.late ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-800'}`}
                        >
                          <span className="line-clamp-2">{item.title}</span>
                        </button>
                      ) : (
                        <span title={item.title} className={`flex items-start gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold leading-snug ${item.done ? 'bg-emerald-50 text-emerald-800' : item.late ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'}`}>
                          <Flag className="mt-0.5 h-3 w-3 shrink-0" />
                          <span className="line-clamp-2">{item.title}</span>
                        </span>
                      )}
                    </li>
                  ))}
                  {dayItems.length > MAX_ITEMS && <li className="px-2 text-[11px] text-slate-500">+{dayItems.length - MAX_ITEMS} lainnya</li>}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};
