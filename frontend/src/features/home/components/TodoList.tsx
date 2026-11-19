// To-do (bagian utama Beranda), gaya sama dengan panel To-do Kerja Tim: panel lembut, progres, pil status,
// filter milestone, kartu tugas putih dengan centang. Urutan: terlambat, hari ini, 7 hari ke depan, mendatang.
// Filter dipegang HomePage agar kalender memakai himpunan tugas yang sama.
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Pencil } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import { useAccess } from '../../../hooks/useAccess';
import { useUpdateProgramTask } from '../../../hooks/queries/programPlan';
import { useUpdateTask } from '../../../hooks/queries/workspace';
import { getErrorMessage } from '../../../lib/api';
import type { HomeTaskItem } from '../../../types/home';
import type { WorkTaskStatus } from '../../../types/workspace';
import { AddButton, ProgressLine, Segmented, softInput } from '../../workspace/components/ui';
import { dueLabel } from '../lib/homeFormat';
import {
  BUCKET_LABEL, bucketOf, type BucketKey, type MilestoneOption, type StatusFilter, type TaskFilters, taskContext, taskKey,
} from '../lib/homeTasks';

export const MY_TASKS_PATH = '/ruang-kerja/tugas-saya';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'Semua' },
  { value: 'BELUM_MULAI', label: 'Belum' },
  { value: 'BERJALAN', label: 'Berjalan' },
  { value: 'SELESAI', label: 'Selesai' },
];
const STATUS_CHIP: Record<WorkTaskStatus, { label: string; className: string }> = {
  BELUM_MULAI: { label: 'Belum mulai', className: 'bg-slate-100 text-slate-600' },
  BERJALAN: { label: 'Berjalan', className: 'bg-blue-50 text-blue-700' },
  SELESAI: { label: 'Selesai', className: 'bg-emerald-50 text-emerald-700' },
};

/** Tujuan tombol tambah: satu tim langsung ke form tambah tugas, lebih dari satu pilih tim dulu (sama dengan Akses cepat lama). */
function useCreateTaskPath(): string | null {
  const { access } = useAccess();
  const teams = (access?.memberships ?? []).filter((m) => m.has_workspace && (m.role === 'KOORDINATOR' || m.role === 'ANGGOTA'));
  if (!teams.length) return null;
  return teams.length === 1 ? `/ruang-kerja/tim/${teams[0].unit_id}?aksi=tambah-tugas` : '/ruang-kerja';
}

export const TaskCard: React.FC<{
  task: HomeTaskItem;
  today: string;
  busy?: boolean;
  onToggleDone?: (task: HomeTaskItem) => void;
}> = ({ task, today, busy = false, onToggleDone }) => {
  const done = task.status === 'SELESAI';
  const bucket = bucketOf(task, today);
  const context = taskContext(task);
  return (
    <li className={`group flex items-start gap-3 rounded-3xl bg-white px-4 py-4 transition hover:shadow-md hover:shadow-blue-200/40 ${bucket === 'late' ? 'ring-1 ring-red-200' : ''}`}>
      {onToggleDone && (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${done ? 'Tandai belum selesai' : 'Tandai selesai'}: ${task.title}`}
          disabled={busy}
          onClick={() => onToggleDone(task)}
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
            done ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-300 bg-white hover:border-blue-400'
          } disabled:cursor-wait disabled:opacity-50`}
        >
          {done && <Check className="h-4 w-4" strokeWidth={3} />}
        </button>
      )}
      <Link to={task.link} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 rounded-lg">
        <span className={`block text-[16px] font-medium leading-snug ${done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{task.title}</span>
        <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-slate-500">
          {task.milestone && <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{task.milestone.title}</span>}
          {context && <span>{context}</span>}
          {task.due_date && (
            <span className={bucket === 'late' ? 'font-semibold text-red-600' : bucket === 'today' ? 'font-semibold text-amber-700' : ''}>
              · {dueLabel(task.due_date, today, done)}
            </span>
          )}
          {!done && (
            <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${bucket === 'late' ? 'bg-red-50 text-red-700' : STATUS_CHIP[task.status].className}`}>
              {bucket === 'late' ? 'Terlambat' : STATUS_CHIP[task.status].label}
            </span>
          )}
        </span>
      </Link>
      <Link
        to={task.link}
        aria-label={`Buka tugas ${task.title}`}
        className="rounded-full p-2 text-slate-500 opacity-70 transition hover:bg-slate-100 hover:text-blue-700 group-hover:opacity-100"
      >
        <Pencil className="h-[18px] w-[18px]" />
      </Link>
    </li>
  );
};

export const TodoList: React.FC<{
  /** Tugas yang sudah difilter dan diurutkan. */
  tasks: HomeTaskItem[];
  /** Semua tugas (sebelum filter) untuk progres. */
  allTasks: HomeTaskItem[];
  today: string;
  filters: TaskFilters;
  milestoneOptions: MilestoneOption[];
  onFiltersChange: (next: TaskFilters) => void;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ tasks, allTasks, today, filters, milestoneOptions, onFiltersChange, isLoading, error, onRetry }) => {
  const navigate = useNavigate();
  const createPath = useCreateTaskPath();
  const updateTeamTask = useUpdateTask();
  const updateProgramTask = useUpdateProgramTask();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);

  const done = allTasks.filter((t) => t.status === 'SELESAI').length;
  const total = allTasks.length;
  const percent = total ? Math.round((done * 100) / total) : 0;
  const lateCount = allTasks.filter((t) => bucketOf(t, today) === 'late').length;
  const groups = [...new Set(milestoneOptions.map((o) => o.group))];

  const toggleDone = (task: HomeTaskItem) => {
    const status: WorkTaskStatus = task.status === 'SELESAI' ? 'BERJALAN' : 'SELESAI';
    const options = {
      onError: (err: unknown) => setToggleError(getErrorMessage(err)),
      onSettled: () => setBusyKey(null),
    };
    setToggleError(null);
    setBusyKey(taskKey(task));
    if (task.source === 'team') updateTeamTask.mutate({ taskId: task.id, patch: { status } }, options);
    else updateProgramTask.mutate({ id: task.id, patch: { status } }, options);
  };

  // Sisipkan label kelompok kecil setiap kali kelompok tenggat berganti.
  const rows: React.ReactNode[] = [];
  let previous: BucketKey | null = null;
  for (const task of tasks) {
    const bucket = bucketOf(task, today);
    if (bucket !== previous) {
      rows.push(
        <li key={`h-${bucket}`} className={`px-2 pt-2 text-xs font-semibold uppercase tracking-wide first:pt-0 ${bucket === 'late' ? 'text-red-600' : 'text-slate-500'}`}>
          {BUCKET_LABEL[bucket]}
        </li>,
      );
      previous = bucket;
    }
    rows.push(<TaskCard key={taskKey(task)} task={task} today={today} busy={busyKey === taskKey(task)} onToggleDone={toggleDone} />);
  }

  return (
    <section id="todo" aria-labelledby="home-todo" className="flex min-w-0 flex-col rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="home-todo" className="text-2xl font-semibold tracking-tight text-[#0b2447]">To-do</h2>
          <p className="mt-1 text-[15px] text-slate-500">
            Tugas saya · {done} dari {total} selesai
            {lateCount > 0 && <span className="font-semibold text-red-600"> · {lateCount} terlambat</span>}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex-1"><ProgressLine percent={percent} /></div>
            <span className="text-sm font-semibold text-slate-700">{percent}%</span>
          </div>
        </div>
        {createPath && <AddButton label="Tambah tugas" onClick={() => navigate(createPath)} />}
      </div>

      <div className="space-y-3">
        <Segmented label="Filter status tugas" options={STATUS_OPTIONS} value={filters.status} onChange={(status) => onFiltersChange({ ...filters, status })} />
        <select
          value={filters.milestone}
          onChange={(e) => onFiltersChange({ ...filters, milestone: e.target.value })}
          aria-label="Filter milestone"
          className={softInput}
        >
          <option value="">Semua milestone</option>
          {groups.map((group) => {
            const render = milestoneOptions.filter((o) => o.group === group).map((o) => <option key={o.value} value={o.value}>{o.label}</option>);
            return group ? <optgroup key={group} label={group}>{render}</optgroup> : <React.Fragment key="none">{render}</React.Fragment>;
          })}
        </select>
      </div>

      {toggleError && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-700">Status tugas gagal diubah: {toggleError}</p>
      )}

      <div className="mt-5 max-h-[620px] min-h-[200px] overflow-y-auto pr-1">
        {isLoading ? <LoadingState label="Memuat tugas..." />
          : error ? <ErrorState error={error} onRetry={onRetry} />
            : tasks.length ? <ul className="space-y-3">{rows}</ul>
              : <EmptyState label={total ? 'Tidak ada tugas pada filter ini.' : 'Belum ada tugas untuk Anda.'} className="rounded-3xl bg-white/60" />}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 px-1 text-sm text-slate-500">
        <span>{tasks.length} tugas</span>
        <Link to={MY_TASKS_PATH} className="font-semibold text-blue-700 hover:underline">Lihat semua tugas</Link>
      </div>
    </section>
  );
};
