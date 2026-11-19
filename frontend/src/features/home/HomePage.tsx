// Beranda (redesign-milestone.md D.1), minim grafik:
//  1. Kalender (minggu/bulan) berisi to-do tim-tim pengguna sesuai deadline; klik membuka detail to-do.
//  2. Timeline to-do: to-do mendatang per tanggal, PIC pengguna paling atas, yang terlambat ditandai.
//  3. Milestone tim pengguna (program dan custom): progres, deadline, tanda terlambat.
// Admin tanpa tim melihat ringkasan semua unit dengan filter unit/tim.
import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, Flag, UserRound } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useAccess } from '../../hooks/useAccess';
import { useHome } from '../../hooks/queries/home';
import type { HomeData, HomeTask } from '../../types/home';
import { BoardTimeline, type TimelineItem } from '../workspace/components/BoardTimeline';
import { KIND_LABEL, StatusBadge } from '../workspace/components/MilestoneCard';
import { TaskDrawer } from '../workspace/components/TaskDrawer';
import { ProgressLine, SoftPanel, dateLabel, softInput } from '../workspace/components/ui';
import type { BoardMilestone } from '../../types/workspace';

const dayHeading = (date: string, today: string) => {
  if (date === today) return 'Hari ini';
  const tomorrow = new Date(`${today}T12:00:00`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const t = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  if (date === t) return 'Besok';
  return new Date(`${date}T12:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
};

const TaskLine: React.FC<{ task: HomeTask; onOpen: (id: string) => void }> = ({ task, onOpen }) => (
  <li>
    <button type="button" onClick={() => onOpen(task.id)} className="flex w-full items-start gap-3 rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-slate-200/80 transition hover:ring-blue-300">
      {task.mine ? <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-label="PIC saya" /> : <span className="mt-0.5 h-4 w-4 shrink-0" />}
      <span className="min-w-0 flex-1">
        <span className={`block text-sm font-semibold ${task.is_late ? 'text-red-700' : 'text-slate-800'}`}>{task.title}</span>
        <span className="mt-0.5 block text-xs text-slate-500">
          {task.unit?.name}{task.pic && ` · ${task.pic.name}`}{task.milestone && ` · ${task.milestone.program_name ?? task.milestone.title}`}
        </span>
      </span>
      {task.is_late && <span className="shrink-0 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Terlambat</span>}
      {!task.is_late && task.status === 'BERJALAN' && <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">Berjalan</span>}
    </button>
  </li>
);

/** Timeline to-do mendatang: terlambat lebih dulu, lalu per tanggal; dalam satu tanggal PIC pengguna paling atas. */
const TodoTimeline: React.FC<{ data: HomeData; onOpen: (id: string) => void }> = ({ data, onOpen }) => {
  const open = data.tasks.filter((t) => t.status !== 'SELESAI' && t.due_date);
  const byMine = (a: HomeTask, b: HomeTask) => Number(b.mine) - Number(a.mine);
  const late = open.filter((t) => t.is_late).sort((a, b) => byMine(a, b) || (a.due_date as string).localeCompare(b.due_date as string));
  const upcoming = open.filter((t) => !t.is_late);
  const dates = [...new Set(upcoming.map((t) => t.due_date as string))].sort().slice(0, 14);
  return (
    <SoftPanel id="timeline-todo" title="Timeline to-do" subtitle="To-do mendatang dari tim Anda. To-do dengan PIC Anda ditaruh paling atas.">
      {open.length === 0 ? <EmptyState label="Tidak ada to-do terbuka." /> : (
        <div className="space-y-5">
          {late.length > 0 && (
            <section>
              <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-red-700"><AlertTriangle className="h-4 w-4" /> Terlambat ({late.length})</h3>
              <ul className="space-y-2">{late.map((t) => <TaskLine key={t.id} task={t} onOpen={onOpen} />)}</ul>
            </section>
          )}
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

const milestoneLink = (m: Omit<BoardMilestone, 'tasks'>, teamId?: string) =>
  m.kind === 'CUSTOM' && m.unit ? `/ruang-kerja/tim/${m.unit.id}` : teamId ? `/ruang-kerja/tim/${teamId}` : `/program/${m.program?.id}`;

const MilestoneList: React.FC<{ data: HomeData; teamId?: string }> = ({ data, teamId }) => (
  <SoftPanel id="milestone-saya" title="Milestone tim" subtitle="Belum selesai: terlambat lebih dulu, lalu deadline terdekat (60 hari ke depan)">
    {data.milestones.length === 0 ? <EmptyState label="Tidak ada milestone yang perlu diperhatikan." /> : (
      <ul className="grid gap-3 lg:grid-cols-2">
        {data.milestones.map((m) => (
          <li key={m.id}>
            <Link to={milestoneLink(m, teamId)} className={`flex h-full flex-col rounded-[24px] bg-white p-4 ring-1 transition hover:ring-blue-300 ${m.is_late ? 'ring-red-200' : 'ring-slate-200/80'}`}>
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">{KIND_LABEL[m.kind]}</span>
                <StatusBadge milestone={{ ...m, tasks: [] }} />
              </span>
              <span className="mt-1 text-base font-semibold text-[#0b2447]">{m.title}</span>
              <span className="text-xs text-slate-500">{m.program ? `${m.program.name} (${m.program.direktorat})` : m.unit?.name}</span>
              <span className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1"><Flag className="h-3 w-3" />{m.deadline ? dateLabel(m.deadline) : 'Tanpa deadline'}</span>
                <span className="font-semibold text-slate-800">{m.progress.percent}%</span>
              </span>
              <span className="mt-1.5 block"><ProgressLine percent={m.progress.percent} /></span>
            </Link>
          </li>
        ))}
      </ul>
    )}
  </SoftPanel>
);

export const HomePage: React.FC = () => {
  const { access } = useAccess();
  const [searchParams, setSearchParams] = useSearchParams();
  const unitFilter = searchParams.get('unit') || undefined;
  const query = useHome(unitFilter);
  const data = query.data;
  const [mode, setMode] = useState<'week' | 'month'>('month');
  const [anchor, setAnchor] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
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
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <TodoTimeline data={data} onOpen={(id) => setParam('task', id)} />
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
