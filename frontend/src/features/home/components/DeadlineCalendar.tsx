// Timeline tenggat (bagian bawah Beranda), gaya sama dengan Timeline Kerja Tim: kartu putih per hari.
// Isi: tugas yang SAMA dengan To-do (sudah difilter) + target milestone tim saya (ikon bendera).
// Tampilan Minggu/Bulan. Klik tanggal untuk melihat tugas dan milestone pada hari itu.
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag } from 'lucide-react';
import { ErrorState } from '../../../components/ui/QueryState';
import type { HomeTaskItem, HomeTeamMilestone } from '../../../types/home';
import { ProgressLine, Segmented } from '../../workspace/components/ui';
import { addDays, addMonths, dayMonth, firstOfMonth, longDate, mondayOf, monthYear } from '../lib/homeFormat';
import { bucketOf, taskKey } from '../lib/homeTasks';
import { TaskCard } from './TodoList';

type View = 'week' | 'month';
type Entry =
  | { kind: 'milestone'; key: string; title: string; link: string; tone: string; milestone: HomeTeamMilestone }
  | { kind: 'task'; key: string; title: string; link: string; tone: string; task: HomeTaskItem };

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const VIEW_OPTIONS: { value: View; label: string }[] = [{ value: 'week', label: 'Minggu' }, { value: 'month', label: 'Bulan' }];
const roundButton = 'flex h-11 w-11 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';

function gridDays(view: View, anchor: string): string[] {
  if (view === 'week') {
    const start = mondayOf(anchor);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }
  const first = firstOfMonth(anchor);
  const last = addDays(addMonths(first, 1), -1);
  const end = addDays(mondayOf(last), 6);
  const days: string[] = [];
  for (let day = mondayOf(first); day <= end; day = addDays(day, 1)) days.push(day);
  return days;
}

const DONE_TONE = 'bg-emerald-50 text-emerald-800 line-through decoration-emerald-400';
const LATE_TONE = 'bg-red-50 text-red-700';
const taskTone = (task: HomeTaskItem, today: string) =>
  task.status === 'SELESAI' ? DONE_TONE : bucketOf(task, today) === 'late' ? LATE_TONE : 'bg-blue-50 text-blue-800';
const milestoneTone = (m: HomeTeamMilestone) =>
  m.is_complete ? DONE_TONE : m.is_late ? LATE_TONE : 'bg-amber-50 text-amber-800';

const MilestoneCard: React.FC<{ milestone: HomeTeamMilestone }> = ({ milestone }) => (
  <li className="flex items-start gap-3 rounded-3xl bg-white px-4 py-4 transition hover:shadow-md hover:shadow-blue-200/40">
    <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${milestone.is_late ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
      <Flag className="h-[18px] w-[18px]" aria-hidden />
    </span>
    <Link to={milestone.link} className="min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300">
      <span className="block text-[16px] font-medium leading-snug text-slate-900">{milestone.title}</span>
      <span className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
        <span>Milestone tim · {milestone.unit.name}</span>
        {milestone.is_late && <span className="font-semibold text-red-600">· Terlambat</span>}
      </span>
      <span className="mt-2 flex items-center gap-3">
        <span className="flex-1"><ProgressLine percent={milestone.progress.percent} /></span>
        <span className="text-xs font-semibold text-slate-600">{milestone.progress.done}/{milestone.progress.total} tugas</span>
      </span>
    </Link>
  </li>
);

export const DeadlineCalendar: React.FC<{
  tasks: HomeTaskItem[];
  milestones: HomeTeamMilestone[];
  today: string;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ tasks, milestones, today, isLoading, error, onRetry }) => {
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);

  // Milestone dulu (patokan tim), lalu tugas.
  const byDate = useMemo(() => {
    const map = new Map<string, Entry[]>();
    const push = (date: string, entry: Entry) => map.set(date, [...(map.get(date) ?? []), entry]);
    for (const m of milestones) {
      push(m.target_date, { kind: 'milestone', key: `m:${m.id}`, title: m.title, link: m.link, tone: milestoneTone(m), milestone: m });
    }
    for (const task of tasks) {
      if (task.due_date) push(task.due_date, { kind: 'task', key: taskKey(task), title: task.title, link: task.link, tone: taskTone(task, today), task });
    }
    return map;
  }, [tasks, milestones, today]);

  const days = gridDays(view, anchor);
  const month = anchor.slice(0, 7);
  const inRange = view === 'week' ? days.includes(today) : month === today.slice(0, 7);
  const subtitle = view === 'month'
    ? monthYear(anchor)
    : `${dayMonth(days[0], days[0].slice(0, 4) !== days[6].slice(0, 4))} sampai ${dayMonth(days[6])}`;
  const selectedEntries = byDate.get(selected) ?? [];
  const perCard = view === 'week' ? 6 : 2;

  const move = (step: number) => {
    const next = view === 'week' ? addDays(mondayOf(anchor), step * 7) : addMonths(anchor, step);
    setAnchor(next);
    setSelected(next);
  };
  const goToday = () => { setAnchor(today); setSelected(today); };
  const changeView = (next: View) => { setView(next); setAnchor(selected); };

  return (
    <section id="kalender" aria-labelledby="home-calendar" className="rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="home-calendar" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Timeline</h2>
          <p className="mt-1 text-[15px] text-slate-500" aria-live="polite">{subtitle}</p>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500" aria-label="Keterangan">
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-blue-400" aria-hidden /> Tugas</li>
            {milestones.length > 0 && <li className="flex items-center gap-1.5"><Flag className="h-3.5 w-3.5 text-amber-600" aria-hidden /> Milestone tim</li>}
            <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-red-400" aria-hidden /> Terlambat</li>
          </ul>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-[200px]"><Segmented label="Tampilan kalender" options={VIEW_OPTIONS} value={view} onChange={changeView} /></div>
          {!inRange && (
            <button type="button" onClick={goToday} className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
              {view === 'week' ? 'Minggu ini' : 'Bulan ini'}
            </button>
          )}
          <button type="button" onClick={() => move(-1)} aria-label={view === 'week' ? 'Minggu sebelumnya' : 'Bulan sebelumnya'} className={roundButton}>
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => move(1)} aria-label={view === 'week' ? 'Minggu berikutnya' : 'Bulan berikutnya'} className={roundButton}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      {error && tasks.length === 0 ? <ErrorState error={error} onRetry={onRetry} /> : (
        <>
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            {view === 'month' && (
              <div className="mb-2 grid min-w-[840px] grid-cols-7 gap-3 px-1 text-sm text-slate-500" aria-hidden>
                {DAY_NAMES.map((name) => <span key={name} className="px-3">{name}</span>)}
              </div>
            )}
            <ol className="grid min-w-[840px] grid-cols-7 gap-3" aria-busy={isLoading}>
              {days.map((day) => {
                const entries = byDate.get(day) ?? [];
                const isToday = day === today;
                const isSelected = day === selected;
                const outside = view === 'month' && day.slice(0, 7) !== month;
                const hasLate = entries.some((e) => e.tone === LATE_TONE);
                const taskCount = entries.filter((e) => e.kind === 'task').length;
                const milestoneCount = entries.length - taskCount;
                const dow = DAY_NAMES[(new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7];
                const summary = [taskCount && `${taskCount} tugas`, milestoneCount && `${milestoneCount} milestone`].filter(Boolean).join(', ');
                return (
                  <li
                    key={day}
                    aria-current={isToday ? 'date' : undefined}
                    onClick={() => setSelected(day)}
                    className={`flex cursor-pointer flex-col bg-white p-3 transition hover:shadow-md hover:shadow-blue-200/40 ${
                      view === 'week' ? 'min-h-[220px] rounded-[24px]' : 'min-h-[112px] rounded-[20px]'
                    } ${isSelected ? 'ring-2 ring-blue-400' : entries.length ? 'ring-1 ring-blue-200' : ''} ${outside ? 'opacity-50' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={(event) => { event.stopPropagation(); setSelected(day); }}
                      aria-pressed={isSelected}
                      aria-label={`${longDate(day)}, ${summary || 'tidak ada tenggat'}`}
                      className="mb-2 flex items-center justify-between rounded-xl px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                    >
                      <span className={`text-sm ${isToday ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>
                        {view === 'week' ? dow : entries.length ? (
                          <span className={`inline-flex h-2 w-2 rounded-full ${hasLate ? 'bg-red-500' : 'bg-blue-400'}`} aria-hidden />
                        ) : null}
                      </span>
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[15px] font-semibold ${isToday ? 'bg-blue-400 text-white' : 'text-slate-800'}`}>
                        {Number(day.slice(8))}
                      </span>
                    </button>
                    <ul className="space-y-1.5">
                      {entries.slice(0, perCard).map((entry) => (
                        <li key={entry.key}>
                          <Link
                            to={entry.link}
                            onClick={(event) => event.stopPropagation()}
                            title={entry.kind === 'milestone' ? `Milestone: ${entry.title}` : entry.title}
                            className={`flex items-start gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium leading-snug transition hover:brightness-95 ${entry.tone}`}
                          >
                            {entry.kind === 'milestone' && <Flag className="mt-0.5 h-3 w-3 shrink-0" aria-label="Milestone" />}
                            <span className={view === 'week' ? 'line-clamp-2' : 'line-clamp-1'}>{entry.title}</span>
                          </Link>
                        </li>
                      ))}
                      {entries.length > perCard && <li className="px-2.5 text-xs font-medium text-slate-500">+{entries.length - perCard} lainnya</li>}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="mt-5">
            <h3 className="px-1 text-[16px] font-semibold text-[#0b2447]">{longDate(selected)}</h3>
            {selectedEntries.length ? (
              <ul className="mt-3 grid gap-3 md:grid-cols-2">
                {selectedEntries.map((entry) => entry.kind === 'milestone'
                  ? <MilestoneCard key={entry.key} milestone={entry.milestone} />
                  : <TaskCard key={entry.key} task={entry.task} today={today} />)}
              </ul>
            ) : (
              <p className="mt-2 rounded-3xl bg-white/60 px-4 py-3.5 text-[15px] text-slate-500">Tidak ada tugas atau milestone pada tanggal ini.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
};
