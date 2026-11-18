// Timeline minggu ini di Beranda (gaya referensi KSTI): tujuh kartu hari berisi tenggat tugas saya (tim + program),
// target milestone tim, dan tahap Update Program. Data berasal dari /api/home/my-work yang sudah disaring backend.
import React from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Flag } from 'lucide-react';
import type { HomeMyWork } from '../../../types/home';

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const addDays = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (iso: string) => {
  const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
  return addDays(iso, dow === 0 ? -6 : 1 - dow);
};
const fullDate = (iso: string, withYear = false) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) });

type Item = { key: string; to: string; title: string; kind: 'task' | 'milestone' | 'update'; tone: string };

export const HomeTimeline: React.FC<{ data?: HomeMyWork; today: string }> = ({ data, today }) => {
  const start = mondayOf(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const items: (Item & { date: string })[] = [
    ...(data?.team_tasks ?? []).filter((t) => t.due_date).map((t) => ({
      key: `t-${t.id}`, date: t.due_date as string, to: `/ruang-kerja/tim/${t.unit_id}?task=${t.id}`, title: t.title, kind: 'task' as const,
      tone: t.is_late ? 'bg-red-50 text-red-700' : t.status === 'BERJALAN' ? 'bg-blue-50 text-blue-800' : 'bg-slate-100 text-slate-700',
    })),
    ...(data?.program_tasks ?? []).filter((t) => t.due_date).map((t) => ({
      key: `p-${t.id}`, date: t.due_date as string, to: '/ruang-kerja/tugas-saya', title: t.title, kind: 'task' as const,
      tone: t.is_late ? 'bg-red-50 text-red-700' : t.status === 'BERJALAN' ? 'bg-blue-50 text-blue-800' : 'bg-slate-100 text-slate-700',
    })),
    ...(data?.milestones ?? []).map((m) => ({
      key: `m-${m.id}`, date: m.target_date, to: `/ruang-kerja/tim/${m.unit_id}?tab=milestone`, title: m.title, kind: 'milestone' as const,
      tone: m.is_late ? 'bg-red-50 text-red-700' : 'bg-[#0b2447]/10 text-[#0b2447]',
    })),
    ...(data?.program_updates ?? []).map((u) => ({
      key: `u-${u.kind}-${u.schedule_id}`, date: u.date, to: `/ruang-kerja/program/${u.direktorat}?program=${u.program_id}`,
      title: `${u.program_name} · ${u.stage_name}`, kind: 'update' as const,
      tone: u.kind === 'STAGE_OVERDUE' ? 'bg-red-50 text-red-700' : 'bg-sky-50 text-sky-800',
    })),
  ];

  return (
    <section aria-labelledby="home-timeline" className="rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="home-timeline" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Timeline</h2>
          <p className="mt-1 text-[15px] text-slate-500">{fullDate(days[0])} sampai {fullDate(days[6], true)}</p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500" aria-label="Keterangan">
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-400" /> Tugas</li>
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#0b2447]" /> Milestone</li>
          <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Update Program</li>
        </ul>
      </div>
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <ol className="grid min-w-[840px] grid-cols-7 gap-3">
          {days.map((day, i) => {
            const isToday = day === today;
            const dayItems = items.filter((item) => item.date === day);
            return (
              <li key={day} aria-current={isToday ? 'date' : undefined} className={`flex min-h-[200px] flex-col rounded-[24px] bg-white p-3 ${isToday ? 'ring-2 ring-blue-400' : ''}`}>
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className={`text-sm ${isToday ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>{DAY_NAMES[i]}</span>
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[15px] font-semibold ${isToday ? 'bg-blue-400 text-white' : 'text-slate-800'}`}>{Number(day.slice(8))}</span>
                </div>
                <ul className="space-y-1.5">
                  {dayItems.map((item) => (
                    <li key={item.key}>
                      <Link to={item.to} title={item.title} className={`flex items-start gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium leading-snug transition hover:brightness-95 ${item.tone}`}>
                        {item.kind === 'milestone' && <Flag className="mt-0.5 h-3 w-3 shrink-0" />}
                        {item.kind === 'update' && <ClipboardList className="mt-0.5 h-3 w-3 shrink-0" />}
                        <span className="line-clamp-2">{item.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
};
