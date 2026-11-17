import React, { useState } from 'react';
import { Check, Pencil, Search, User } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { Milestone, Task, TaskListParams, WorkTaskStatus } from '../../../types/workspace';
import { AddButton, ProgressLine, Segmented, dateLabel, softInput } from './ui';

export type StatusFilter = 'ALL' | WorkTaskStatus;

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

const TaskItem: React.FC<{
  task: Task;
  selected: boolean;
  draggable: boolean;
  onSelect: () => void;
  onToggleDone: () => void;
  dragHandlers: Pick<React.HTMLAttributes<HTMLLIElement>, 'onDragStart' | 'onDragEnd' | 'onDragOver' | 'onDrop'>;
}> = ({ task, selected, draggable, onSelect, onToggleDone, dragHandlers }) => {
  const done = task.status === 'SELESAI';
  const canToggle = task.permissions.can_edit_fields.includes('status');
  const canEdit = task.permissions.can_edit_fields.length > 0;
  return (
    <li
      draggable={draggable}
      {...dragHandlers}
      className={`group flex items-start gap-3 rounded-3xl bg-white px-4 py-4 transition ${selected ? 'ring-2 ring-blue-300' : 'hover:shadow-md hover:shadow-blue-200/40'} ${draggable ? 'cursor-grab' : ''}`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${done ? 'Tandai belum selesai' : 'Tandai selesai'}: ${task.title}`}
        disabled={!canToggle}
        onClick={onToggleDone}
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
          done ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-300 bg-white hover:border-blue-400'
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {done && <Check className="h-4 w-4" strokeWidth={3} />}
      </button>
      <button type="button" onClick={onSelect} className="min-w-0 flex-1 text-left">
        <span className={`block text-[16px] font-medium leading-snug ${done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{task.title}</span>
        <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-slate-500">
          {task.subdivision && <span className="rounded-lg bg-amber-100/80 px-2 py-0.5 text-xs font-semibold text-amber-800">{task.subdivision.name}</span>}
          {task.milestone && <span className="rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{task.milestone.title}</span>}
          <span>{task.pic.name}</span>
          {task.due_date && <span className={task.is_late ? 'font-semibold text-red-600' : ''}>· {dateLabel(task.due_date)}</span>}
          {!done && <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${task.is_late ? 'bg-red-50 text-red-700' : STATUS_CHIP[task.status].className}`}>{task.is_late ? 'Terlambat' : STATUS_CHIP[task.status].label}</span>}
        </span>
      </button>
      {canEdit && (
        <button type="button" onClick={onSelect} aria-label={`Buka tugas ${task.title}`} className="rounded-full p-2 text-slate-500 opacity-70 transition hover:bg-slate-100 hover:text-blue-700 group-hover:opacity-100">
          <Pencil className="h-[18px] w-[18px]" />
        </button>
      )}
    </li>
  );
};

/** Panel To-do: progres tim, filter pil, dan daftar tugas yang bisa dicentang. */
export const TodoPanel: React.FC<{
  progress: { done: number; total: number; percent: number };
  tasks: Task[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  status: StatusFilter;
  onStatus: (value: StatusFilter) => void;
  mineOnly: boolean;
  onMineOnly: (value: boolean) => void;
  milestones: Milestone[];
  milestoneId: string;
  onMilestone: (id: string) => void;
  period: NonNullable<TaskListParams['period']>;
  onPeriod: (value: NonNullable<TaskListParams['period']>) => void;
  search: string;
  onSearch: (value: string) => void;
  canCreate: boolean;
  onCreate: () => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggleDone: (task: Task) => void;
  canReorder: boolean;
  onReorder: (ids: string[]) => void;
}> = (props) => {
  const { progress, tasks, loading, error, onRetry, canReorder, onReorder } = props;
  const [draggedId, setDraggedId] = useState<string | null>(null);

  return (
    <section id="todo" aria-labelledby="todo-title" className="flex min-w-0 scroll-mt-6 flex-col rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h2 id="todo-title" className="text-2xl font-semibold tracking-tight text-[#0b2447]">To-do</h2>
          <p className="mt-1 text-[15px] text-slate-500">{progress.done} dari {progress.total} selesai</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex-1"><ProgressLine percent={progress.percent} /></div>
            <span className="text-sm font-semibold text-slate-700">{progress.percent}%</span>
          </div>
        </div>
        {props.canCreate && <AddButton label="Tambah tugas" onClick={props.onCreate} />}
      </div>

      <div className="space-y-3">
        <Segmented label="Filter status tugas" options={STATUS_OPTIONS} value={props.status} onChange={props.onStatus} />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={props.mineOnly}
            onClick={() => props.onMineOnly(!props.mineOnly)}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-[15px] font-medium transition ${props.mineOnly ? 'bg-[#0b2447] text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200/80 hover:bg-slate-50'}`}
          >
            <User className="h-4 w-4" /> Tugas saya
          </button>
          <select value={props.milestoneId} onChange={(e) => props.onMilestone(e.target.value)} aria-label="Filter milestone" className={`${softInput} min-w-[10rem] flex-1`}>
            <option value="">Semua milestone</option>
            {props.milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-[10rem] flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={props.search} onChange={(e) => props.onSearch(e.target.value)} placeholder="Cari tugas..." aria-label="Cari tugas" className={`${softInput} pl-10`} />
          </label>
          <select value={props.period} onChange={(e) => props.onPeriod(e.target.value as NonNullable<TaskListParams['period']>)} aria-label="Periode tugas" className={`${softInput} w-auto`}>
            <option value="week">Minggu ini</option>
            <option value="month">Bulan ini</option>
            <option value="all">Semua tenggat</option>
          </select>
        </div>
      </div>

      <div className="mt-5 max-h-[620px] min-h-[200px] overflow-y-auto pr-1">
        {loading ? <LoadingState label="Memuat tugas..." /> : error ? <ErrorState error={error} onRetry={onRetry} /> : tasks.length ? (
          <ul className="space-y-3">
            {tasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                selected={props.selectedId === task.id}
                draggable={canReorder}
                onSelect={() => props.onSelect(task.id)}
                onToggleDone={() => props.onToggleDone(task)}
                dragHandlers={{
                  onDragStart: () => setDraggedId(task.id),
                  onDragEnd: () => setDraggedId(null),
                  onDragOver: (event) => event.preventDefault(),
                  onDrop: () => {
                    if (!draggedId || draggedId === task.id) return;
                    const ids = tasks.map((item) => item.id);
                    ids.splice(ids.indexOf(task.id), 0, ids.splice(ids.indexOf(draggedId), 1)[0]);
                    onReorder(ids);
                    setDraggedId(null);
                  },
                }}
              />
            ))}
          </ul>
        ) : <EmptyState label="Belum ada tugas pada filter ini." className="rounded-3xl bg-white/60" />}
      </div>
    </section>
  );
};
