import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, FolderKanban, Plus, Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Alert } from '../../components/ui/Alert';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useContributablePrograms, useMyTasks, usePlanAssignees } from '../../hooks/queries/programPlan';
import type { MyProgramTask } from '../../types/programPlan';
import { STATUS_LABEL, STATUS_STYLE, formatDate } from './components/planShared';
import { TaskFormModal } from './components/TaskFormModal';
import { ProgramTaskCreateModal } from './components/ProgramTaskCreateModal';
import { TaskRow } from './components/TaskRow';
import { useFlash, useTaskActions } from './useTaskActions';

/** Tugas Saya: tugas program (saya PIC) lintas program + tugas Kerja Tim (PIC/pendukung). */
export const MyTasksPage: React.FC = () => {
  const [includeDone, setIncludeDone] = useState(false);
  const query = useMyTasks(includeDone);
  const { flash, notify, clear } = useFlash();
  const actions = useTaskActions(notify);
  const [editing, setEditing] = useState<MyProgramTask | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const contributable = useContributablePrograms();
  const canAdd = (contributable.data?.length ?? 0) > 0;
  const assigneesQuery = usePlanAssignees(editing?.program.id, Boolean(editing?.program.can_open));

  const byProgram = useMemo(() => {
    const groups = new Map<string, { program: MyProgramTask['program']; tasks: MyProgramTask[] }>();
    for (const task of query.data?.program_tasks ?? []) {
      if (!groups.has(task.program.id)) groups.set(task.program.id, { program: task.program, tasks: [] });
      groups.get(task.program.id)!.tasks.push(task);
    }
    return [...groups.values()];
  }, [query.data]);

  const teamTasks = query.data?.team_tasks ?? [];
  const lateCount = (query.data?.program_tasks ?? []).filter((t) => t.is_late).length + teamTasks.filter((t) => t.is_late).length;

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', 'Tugas saya'],
        title: 'Tugas saya',
        description: 'Tugas program yang Anda pegang sebagai PIC dan tugas tim Anda, dalam satu tempat.',
      }}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            {query.data ? <>{query.data.program_tasks.length + teamTasks.length} tugas{lateCount ? <> · <span className="font-semibold text-rose-700">{lateCount} terlambat</span></> : null}</> : ' '}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={includeDone} onChange={(e) => setIncludeDone(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-blue-600" />
              Tampilkan tugas program yang sudah selesai
            </label>
            {canAdd && <Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" />Tambah tugas</Button>}
          </div>
        </div>

        {flash && <div onClick={clear} role="presentation"><Alert variant={flash.variant}>{flash.message}</Alert></div>}

        {query.isLoading ? <LoadingState label="Memuat tugas..." /> : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : (
          <>
            <section aria-labelledby="my-program-tasks" className="space-y-3">
              <h2 id="my-program-tasks" className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <FolderKanban className="h-4 w-4" /> Tugas program
              </h2>
              {byProgram.length === 0 ? (
                <EmptyState label={canAdd ? 'Belum ada tugas program. Gunakan "Tambah tugas" untuk menambahkan tugas Anda sendiri.' : 'Tidak ada tugas program yang ditugaskan kepada Anda.'} className="rounded-2xl border border-dashed border-slate-300 bg-white" />
              ) : byProgram.map(({ program, tasks }) => (
                <div key={program.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900">
                      {program.name} <span className="ml-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800">{program.direktorat}</span>
                    </h3>
                    {program.can_open && (
                      <Link to={`/program/${program.id}?tab=rencana`} className="text-sm font-semibold text-blue-700 hover:underline">Buka rencana kerja</Link>
                    )}
                  </div>
                  <ul className="space-y-2">
                    {tasks.map((task) => (
                      <TaskRow
                        key={task.id}
                        task={task}
                        busy={actions.busyTaskId === task.id}
                        context={<>{task.milestone.title} › {task.sub_milestone.title}</>}
                        onStatus={(status) => void actions.setStatus(task, status)}
                        onEdit={() => { setEditError(null); setEditing(task); }}
                        onDelete={() => actions.askDeleteTask(task)}
                        onUpload={(file) => void actions.upload(task, file)}
                        onDeleteDocument={actions.askDeleteDocument}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            <section aria-labelledby="my-team-tasks" className="space-y-3">
              <h2 id="my-team-tasks" className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                <Users className="h-4 w-4" /> Tugas tim (belum selesai)
              </h2>
              {teamTasks.length === 0 ? (
                <EmptyState label="Tidak ada tugas tim yang belum selesai." className="rounded-2xl border border-dashed border-slate-300 bg-white" />
              ) : (
                <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
                  {teamTasks.map((task) => (
                    <li key={task.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900">{task.title}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{task.unit?.name}{task.is_pic ? ' · PIC' : ' · Pendukung'}</p>
                      </div>
                      {task.due_date && (
                        <span className={`inline-flex items-center gap-1 text-xs ${task.is_late ? 'font-semibold text-rose-700' : 'text-slate-500'}`}>
                          <CalendarDays className="h-3.5 w-3.5" />{formatDate(task.due_date)}{task.is_late && ' · terlambat'}
                        </span>
                      )}
                      <span className={`rounded-lg border px-2 py-1 text-xs font-semibold ${STATUS_STYLE[task.status]}`}>{STATUS_LABEL[task.status]}</span>
                      {task.unit && <Link to={`/ruang-kerja/tim/${task.unit.id}`} className="text-sm font-semibold text-blue-700 hover:underline">Buka tim</Link>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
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
