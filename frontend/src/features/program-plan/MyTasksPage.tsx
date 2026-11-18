import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, FolderKanban, Plus, Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useContributablePrograms, useMyTasks, usePlanAssignees } from '../../hooks/queries/programPlan';
import type { MyProgramTask, MyTeamTask } from '../../types/programPlan';
import { STATUS_LABEL, STATUS_STYLE, formatDate } from './components/planShared';
import { TaskFormModal } from './components/TaskFormModal';
import { ProgramTaskCreateModal } from './components/ProgramTaskCreateModal';
import { TaskRow } from './components/TaskRow';
import { useFlash, useTaskActions } from './useTaskActions';

type SourceFilter = 'all' | 'program' | 'team';
const FILTERS: { key: SourceFilter; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'program', label: 'Tugas program' },
  { key: 'team', label: 'Tugas tim' },
];

type Item =
  | { source: 'program'; due: string | null; title: string; task: MyProgramTask }
  | { source: 'team'; due: string | null; title: string; task: MyTeamTask };

/** Satu daftar berurut: belum selesai dulu, lalu tenggat terlambat/terdekat, tanpa tenggat paling akhir. */
function mergeTasks(program: MyProgramTask[], team: MyTeamTask[]): Item[] {
  const items: Item[] = [
    ...program.map((task) => ({ source: 'program' as const, due: task.due_date, title: task.title, task })),
    ...team.map((task) => ({ source: 'team' as const, due: task.due_date, title: task.title, task })),
  ];
  const done = (item: Item) => Number(item.task.status === 'SELESAI');
  return items.sort((a, b) => done(a) - done(b)
    || (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31')
    || a.title.localeCompare(b.title, 'id'));
}

const SourceChip: React.FC<{ source: 'program' | 'team' }> = ({ source }) => (
  <span className={`mr-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${source === 'program' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
    {source === 'program' ? <FolderKanban className="h-3 w-3" aria-hidden /> : <Users className="h-3 w-3" aria-hidden />}
    {source === 'program' ? 'Program' : 'Tim'}
  </span>
);

const ProgramContext: React.FC<{ task: MyProgramTask }> = ({ task }) => (
  <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
    <SourceChip source="program" />
    <span>{task.program.name} <span className="text-slate-400">({task.program.direktorat})</span> ›</span>
    <span>{task.milestone.title} › {task.sub_milestone.title}</span>
    {task.program.can_open && (
      <Link to={`/program/${task.program.id}?tab=rencana`} className="ml-1 font-semibold text-blue-700 hover:underline">Buka rencana kerja</Link>
    )}
  </span>
);

/** Tugas Kerja Tim (dibaca dari ruang kerja tim); diubah di halaman timnya. */
const TeamTaskRow: React.FC<{ task: MyTeamTask }> = ({ task }) => (
  <li className={`rounded-xl border bg-white ${task.is_late ? 'border-rose-200' : 'border-slate-200'}`}>
    <div className="flex flex-wrap items-start gap-3 py-2.5 pl-10 pr-3">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{task.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-slate-500">
          <SourceChip source="team" />
          <span>{task.unit?.name ?? 'Tim'} · {task.is_pic ? 'PIC' : 'Pendukung'}</span>
        </div>
        {task.due_date && (
          <p className={`mt-1 inline-flex items-center gap-1 text-xs ${task.is_late ? 'font-semibold text-rose-700' : 'text-slate-500'}`}>
            <CalendarDays className="h-3.5 w-3.5" aria-hidden />{formatDate(task.due_date)}{task.is_late && ' · terlambat'}
          </p>
        )}
      </div>
      <span className={`rounded-lg border px-2 py-1 text-xs font-semibold ${STATUS_STYLE[task.status]}`}>{STATUS_LABEL[task.status]}</span>
      {task.unit && <Link to={`/ruang-kerja/tim/${task.unit.id}?task=${task.id}`} className="text-sm font-semibold text-blue-700 hover:underline">Buka di tim</Link>}
    </div>
  </li>
);

/**
 * Tugas saya: SATU daftar gabungan tugas program (saya PIC) dan tugas Kerja Tim (PIC/pendukung, belum selesai),
 * berlabel sumber dan bisa disaring. Tugas program dikelola di tempat; tugas tim dibuka di halaman timnya.
 */
export const MyTasksPage: React.FC = () => {
  const [includeDone, setIncludeDone] = useState(false);
  const [filter, setFilter] = useState<SourceFilter>('all');
  const query = useMyTasks(includeDone);
  const { flash, notify, clear } = useFlash();
  const actions = useTaskActions(notify);
  const [editing, setEditing] = useState<MyProgramTask | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const contributable = useContributablePrograms();
  const canAdd = (contributable.data?.length ?? 0) > 0;
  const assigneesQuery = usePlanAssignees(editing?.program.id, Boolean(editing?.program.can_open));

  const programTasks = useMemo(() => query.data?.program_tasks ?? [], [query.data]);
  const teamTasks = useMemo(() => query.data?.team_tasks ?? [], [query.data]);
  const lateCount = programTasks.filter((t) => t.is_late).length + teamTasks.filter((t) => t.is_late).length;
  const shown = useMemo(
    () => mergeTasks(filter === 'team' ? [] : programTasks, filter === 'program' ? [] : teamTasks),
    [filter, programTasks, teamTasks],
  );
  const countFor = (key: SourceFilter) => (key === 'all' ? programTasks.length + teamTasks.length : key === 'program' ? programTasks.length : teamTasks.length);

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', 'Tugas saya'],
        title: 'Tugas saya',
        description: 'Semua tugas Anda dalam satu daftar: tugas program (Anda PIC) dan tugas tim (PIC atau pendukung).',
      }}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-[28px] bg-white p-4 shadow-[0_14px_40px_-28px_rgba(30,90,230,0.45)] sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex w-fit flex-wrap rounded-full bg-[#eef3fb] p-1" role="group" aria-label="Sumber tugas">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-4 py-2 text-sm transition ${filter === f.key ? 'bg-[#0b2447] font-semibold text-white shadow-sm' : 'font-medium text-slate-600 hover:text-[#0b2447]'}`}
              >
                {f.label}{query.data && <span className="ml-1.5 tabular-nums opacity-70">{countFor(f.key)}</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {lateCount > 0 && <span className="text-sm font-semibold text-rose-600">{lateCount} terlambat</span>}
            <label className="inline-flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={includeDone} onChange={(e) => setIncludeDone(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-blue-600" />
              Tampilkan tugas program yang sudah selesai
            </label>
            {canAdd && <Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" />Tambah tugas</Button>}
          </div>
        </div>

        {flash && <div onClick={clear} role="presentation"><Alert variant={flash.variant}>{flash.message}</Alert></div>}

        {query.isLoading ? <LoadingState label="Memuat tugas..." /> : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : shown.length === 0 ? (
          <EmptyState
            label={filter === 'team'
              ? 'Tidak ada tugas tim yang belum selesai.'
              : canAdd ? 'Belum ada tugas. Gunakan "Tambah tugas" untuk menambahkan tugas program Anda sendiri.' : 'Tidak ada tugas yang ditugaskan kepada Anda.'}
            className="rounded-[28px] bg-white/70"
          />
        ) : (
          <ul className="space-y-2" aria-label="Daftar tugas saya">
            {shown.map((item) => (item.source === 'program' ? (
              <TaskRow
                key={`p-${item.task.id}`}
                task={item.task}
                busy={actions.busyTaskId === item.task.id}
                context={<ProgramContext task={item.task} />}
                onStatus={(status) => void actions.setStatus(item.task, status)}
                onEdit={() => { setEditError(null); setEditing(item.task); }}
                onDelete={() => actions.askDeleteTask(item.task)}
                onUpload={(file) => void actions.upload(item.task, file)}
                onDeleteDocument={actions.askDeleteDocument}
              />
            ) : (
              <TeamTaskRow key={`t-${item.task.id}`} task={item.task} />
            )))}
          </ul>
        )}
      </div>

      {editing && (
        <TaskFormModal
          task={editing}
          context={`${editing.program.name} › ${editing.milestone.title} › ${editing.sub_milestone.title}`}
          assignees={assigneesQuery.data}
          assigneesLoading={assigneesQuery.isLoading && Boolean(editing.program.can_open)}
          busy={actions.isSaving}
          error={editError}
          onUpdate={async (patch) => {
            const failed = await actions.patchTask(editing, patch, 'Tugas diperbarui.', true);
            if (failed) setEditError(failed); else setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
      {creating && (
        <ProgramTaskCreateModal
          onCreated={(message) => notify('success', message)}
          onClose={() => setCreating(false)}
        />
      )}
      {actions.confirm}
    </AppShell>
  );
};
