// Beranda (redesign-milestone.md D.1), minim grafik:
//  1. Kalender (minggu/bulan) berisi to-do tim-tim pengguna sesuai deadline; klik membuka detail to-do.
//  2. Timeline to-do: to-do mendatang per tanggal mulai hari ini, PIC pengguna paling atas.
//  2b. To-do terlambat: kolom tersendiri di tengah, PIC pengguna paling atas lalu yang paling lama terlambat.
//  3. Milestone tim pengguna (program dan custom): timeline vertikal dengan garis "Hari ini", bisa digulir; klik = to-do terfilter.
// Admin tanpa tim melihat ringkasan semua unit dengan filter unit/tim.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CircleDot, UserRound } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAccess } from '../../hooks/useAccess';
import { useHome } from '../../hooks/queries/home';
import type { HomeData, HomeTask } from '../../types/home';
import { BoardTimeline, type TimelineItem } from '../workspace/components/BoardTimeline';
import { KIND_LABEL } from '../workspace/components/MilestoneCard';
import { TaskDrawer } from '../workspace/components/TaskDrawer';
import { SoftPanel, dateLabel, softInput } from '../workspace/components/ui';
import type { BoardMilestone } from '../../types/workspace';

const dayHeading = (date: string, today: string) => {
  if (date === today) return 'Hari ini';
  const tomorrow = new Date(`${today}T12:00:00`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const t = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  if (date === t) return 'Besok';
  return new Date(`${date}T12:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
};

const TaskLine: React.FC<{ task: HomeTask; onOpen: (id: string) => void; note?: string }> = ({ task, onOpen, note }) => (
  <li>
    <button type="button" onClick={() => onOpen(task.id)} className="flex w-full items-start gap-3 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-slate-200/80 transition hover:ring-blue-300">
      {task.mine ? <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-label="PIC saya" /> : <span className="mt-0.5 h-4 w-4 shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-semibold ${task.is_late ? 'text-red-700' : 'text-slate-800'}`}>{task.title}</span>
        <span className="mt-0.5 block text-xs text-slate-500">
          {task.unit?.name}{task.pic && ` · ${task.pic.name}`}{task.milestone && ` · ${task.milestone.program_name ?? task.milestone.title}`}
        </span>
        {note && <span className="mt-1 block text-xs font-semibold text-red-600">{note}</span>}
      </span>
      {task.status === 'BERJALAN' && <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">Berjalan</span>}
    </button>
  </li>
);

const byMine = (a: HomeTask, b: HomeTask) => Number(b.mine) - Number(a.mine);
const openTasks = (data: HomeData) => data.tasks.filter((t) => t.status !== 'SELESAI' && t.due_date);

/** Selisih hari kalender antara dua tanggal YYYY-MM-DD. */
const daysBetween = (from: string, to: string) =>
  Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86_400_000);

/** To-do terlambat (kolom tengah): PIC pengguna paling atas, lalu yang paling lama terlambat. */
const OverdueTodos: React.FC<{ data: HomeData; onOpen: (id: string) => void }> = ({ data, onOpen }) => {
  const late = openTasks(data)
    .filter((t) => t.is_late)
    .sort((a, b) => byMine(a, b) || (a.due_date as string).localeCompare(b.due_date as string));
  return (
    <SoftPanel id="todo-terlambat" title="To-do terlambat" subtitle="Melewati deadline dan belum selesai. To-do dengan PIC Anda ditaruh paling atas.">
      {late.length === 0 ? <EmptyState label="Tidak ada to-do yang terlambat." className="px-4 text-center" /> : (
        <ul className="-mr-2 max-h-[560px] space-y-2 overflow-y-auto pr-2">
          {late.map((t) => {
            const days = daysBetween(t.due_date as string, data.today);
            return <TaskLine key={t.id} task={t} onOpen={onOpen} note={`Terlambat ${days} hari · deadline ${shortDate(t.due_date as string)}`} />;
          })}
        </ul>
      )}
    </SoftPanel>
  );
};

/** Timeline to-do mendatang mulai Hari ini, per tanggal; dalam satu tanggal PIC pengguna paling atas. Yang terlambat ada di kolom tersendiri. */
const TodoTimeline: React.FC<{ data: HomeData; onOpen: (id: string) => void }> = ({ data, onOpen }) => {
  const upcoming = openTasks(data).filter((t) => !t.is_late);
  const dates = [...new Set(upcoming.map((t) => t.due_date as string))].sort().slice(0, 14);
  return (
    <SoftPanel id="timeline-todo" title="Timeline to-do" subtitle="To-do mendatang dari tim Anda, mulai hari ini. To-do dengan PIC Anda ditaruh paling atas.">
      {upcoming.length === 0 ? <EmptyState label="Tidak ada to-do mendatang di tim Anda. To-do baru dibuat dari halaman tim di Ruang Kerja." className="px-4 text-center" /> : (
        <div className="-mr-2 max-h-[560px] space-y-5 overflow-y-auto pr-2">
          {dates.map((date) => (
            <section key={date}>
              <h3 className="mb-2 text-sm font-semibold capitalize text-slate-700">{dayHeading(date, data.today)}</h3>
              <ul className="space-y-2">{upcoming.filter((t) => t.due_date === date).sort(byMine).map((t) => <TaskLine key={t.id} task={t} onOpen={onOpen} />)}</ul>
            </section>
          ))}
        </div>
      )}
    </SoftPanel>
  );
};

// Klik milestone membuka halaman tim dengan to-do terfilter ke milestone itu (?milestone=).
const milestoneLink = (m: Omit<BoardMilestone, 'tasks'>, teamId?: string) => {
  const team = m.kind === 'CUSTOM' && m.unit ? m.unit.id : teamId;
  return team ? `/ruang-kerja/tim/${team}?milestone=${m.id}` : `/program/${m.program?.id}`;
};
const shortDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });

/** Milestone tim sebagai timeline vertikal (gaya kolom Milestone halaman tim) dengan garis "Hari ini", bisa digulir. */
const MilestoneList: React.FC<{ data: HomeData; teamId?: string }> = ({ data, teamId }) => {
  const scroller = useRef<HTMLDivElement>(null);
  const todayMarker = useRef<HTMLLIElement>(null);
  const sorted = useMemo(
    () => [...data.milestones].sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') || a.sort_order - b.sort_order),
    [data.milestones],
  );
  const todayIndex = sorted.findIndex((m) => (m.deadline ?? '9999') > data.today);
  useEffect(() => {
    if (scroller.current && todayMarker.current) {
      scroller.current.scrollTop = Math.max(0, todayMarker.current.offsetTop - scroller.current.clientHeight / 3);
    }
  }, [sorted.length]);

  const marker = (
    <li key="today" ref={todayMarker} className="flex items-center gap-2 py-2" aria-label={`Hari ini ${dateLabel(data.today)}`}>
      <span className="h-px flex-1 border-t-2 border-dashed border-red-500" />
      <span className="text-xs font-semibold text-red-600">Hari ini · {shortDate(data.today)}</span>
    </li>
  );

  return (
    <SoftPanel id="milestone-saya" title="Milestone tim" subtitle="Belum selesai: yang terlambat dan deadline 60 hari ke depan. Klik untuk melihat to-do-nya.">
      {sorted.length === 0 ? <EmptyState label="Tidak ada milestone yang perlu diperhatikan." /> : (
        <div ref={scroller} className="-mr-2 max-h-[560px] overflow-y-auto pr-2">
          <ol className="relative">
            {sorted.map((m, index) => {
              const Icon = m.is_late ? AlertCircle : CircleDot;
              const date = m.deadline ? dateLabel(m.deadline) : 'tanpa deadline';
              const status = m.is_late ? date : `${m.progress.percent > 0 ? 'Berjalan' : 'Belum mulai'} · ${date}`;
              return (
                <React.Fragment key={m.id}>
                  {index === todayIndex && marker}
                  <li className="relative pb-4 pl-8">
                    {index < sorted.length - 1 && <span aria-hidden="true" className="absolute left-[11px] top-7 h-full border-l-2 border-dashed border-slate-300" />}
                    <Icon className={`absolute left-0 top-1 h-6 w-6 bg-[#eef3fb] ${m.is_late ? 'text-red-500' : 'text-slate-500'}`} />
                    <Link to={milestoneLink(m, teamId)} className="block rounded-2xl px-3 py-2 transition hover:bg-white/70">
                      <span className="flex items-start gap-2">
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold leading-snug text-[#0b2447]">{m.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">
                            {KIND_LABEL[m.kind]} · {m.program ? `${m.program.name} (${m.program.direktorat})` : m.unit?.name}
                          </span>
                          <span className={`mt-0.5 block text-sm ${m.is_late ? 'font-semibold text-red-600' : 'text-slate-500'}`}>{status}</span>
                        </span>
                        <span className="shrink-0 pt-0.5 text-[15px] font-semibold text-slate-800">{m.progress.percent}%</span>
                      </span>
                      {m.progress.percent > 0 && (
                        <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-200/80"><span className="block h-full rounded-full bg-[#0b2447]" style={{ width: `${m.progress.percent}%` }} /></span>
                      )}
                    </Link>
                  </li>
                </React.Fragment>
              );
            })}
            {todayIndex === -1 && marker}
          </ol>
        </div>
      )}
    </SoftPanel>
  );
};

export const HomePage: React.FC = () => {
  const { access } = useAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const unitFilter = searchParams.get('unit') || undefined;
  const query = useHome(unitFilter);
  const data = query.data;
  const [mode, setMode] = useState<'week' | 'month'>('month');
  const [anchor, setAnchor] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  // Pesan sukses hilang sendiri setelah 3 detik; pesan galat tetap sampai ditutup.
  useEffect(() => {
    if (!message || message.error) return undefined;
    const timer = window.setTimeout(() => setMessage(null), 3000);
    return () => window.clearTimeout(timer);
  }, [message]);
  const selectedTask = searchParams.get('task');
  const setParam = (key: string, value?: string) => {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(key, value); else params.delete(key);
    setSearchParams(params, { replace: key === 'unit' });
  };

  const calendarItems = useMemo<TimelineItem[]>(() => (data ? [
    ...data.tasks.filter((t) => t.due_date).map((t) => ({ type: 'TASK' as const, id: t.id, title: t.title, date: t.due_date as string, done: t.status === 'SELESAI', late: t.is_late })),
    ...data.milestones.filter((m) => m.deadline).map((m) => ({ type: 'MILESTONE' as const, id: m.id, title: m.title, date: m.deadline as string, done: false, late: m.is_late })),
  ] : []), [data]);

  const firstTeam = access?.memberships.find((m) => m.has_workspace)?.unit_id;
  const name = access?.user.name?.split(' ')[0];

  return (
    <AppShell header={{ title: name ? `Halo, ${name}` : 'Beranda', description: 'Pekerjaan tim Anda: kalender, to-do mendatang, dan milestone.' }}>
      {message && (
        <div role={message.error ? 'alert' : 'status'} className={`mb-6 flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-[15px] ${message.error ? 'bg-rose-50 text-rose-900' : 'bg-emerald-50 text-emerald-900'}`}>
          {message.text}<button type="button" onClick={() => setMessage(null)} aria-label="Tutup notifikasi" className="text-lg leading-none">×</button>
        </div>
      )}
      {query.isLoading ? <LoadingState /> : query.isError || !data ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : (
        <div className="space-y-6">
          {data.scope.mode === 'ADMIN' && (
            <section className="flex flex-wrap items-center gap-3 rounded-[24px] bg-white p-4 ring-1 ring-slate-200/70">
              <span className="text-sm font-semibold text-slate-700">Ringkasan admin</span>
              <select aria-label="Filter unit atau tim" value={unitFilter ?? ''} onChange={(e) => setParam('unit', e.target.value || undefined)} className={`${softInput} w-auto min-w-[280px]`}>
                <option value="">Semua unit ({data.scope.team_count} tim)</option>
                {data.scope.filters.map((u) => (
                  <optgroup key={u.id} label={u.name}>
                    <option value={u.id}>Seluruh {u.direktorat_code ?? 'Setditjen'}</option>
                    {u.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </section>
          )}
          {data.scope.mode === 'TEAMS' && data.scope.team_count === 0 && (
            <EmptyState label="Anda belum tergabung di tim mana pun. Hubungi admin untuk didaftarkan ke tim." />
          )}
          <BoardTimeline
            title="Kalender to-do"
            items={calendarItems}
            today={data.today}
            anchor={anchor ?? data.today}
            mode={mode}
            onMode={setMode}
            onAnchor={setAnchor}
            onSelectTask={(id) => setParam('task', id)}
          />
          <div className="grid items-start gap-6 lg:grid-cols-2 2xl:grid-cols-3">
            <TodoTimeline data={data} onOpen={(id) => setParam('task', id)} />
            <OverdueTodos data={data} onOpen={(id) => setParam('task', id)} />
            <MilestoneList data={data} teamId={firstTeam} />
          </div>
        </div>
      )}
      {selectedTask && (
        <TaskDrawer taskId={selectedTask} onClose={() => setParam('task')} onMessage={(text, error = false) => setMessage({ text, error })} />
      )}
    </AppShell>
  );
};
