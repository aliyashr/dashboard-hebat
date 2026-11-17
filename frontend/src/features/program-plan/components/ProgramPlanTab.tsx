import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, ClipboardList, Flag, ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';
import { Alert } from '../../../components/ui/Alert';
import { Button } from '../../../components/ui/Button';
import { ConfirmModal } from '../../../components/ui/ConfirmModal';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import { getErrorMessage } from '../../../lib/api';
import {
  useArchivePlanMilestone,
  useArchiveSubMilestone,
  useCreatePlanMilestone,
  useCreateSubMilestone,
  usePlanAssignees,
  useProgramPlan,
  useUpdatePlanMilestone,
  useUpdateSubMilestone,
} from '../../../hooks/queries/programPlan';
import type { PlanNodeInput, ProgramMilestone, ProgramSubMilestone, ProgramTask } from '../../../types/programPlan';
import { useFlash, useTaskActions } from '../useTaskActions';
import { PlanNodeForm } from './PlanNodeForm';
import { PlanProgressBar, formatDate } from './planShared';
import { TaskFormModal } from './TaskFormModal';
import { ProgramTaskCreateModal } from './ProgramTaskCreateModal';
import { TaskRow } from './TaskRow';

type Dialog =
  | { kind: 'milestone'; milestone?: ProgramMilestone }
  | { kind: 'sub'; milestone: ProgramMilestone; sub?: ProgramSubMilestone }
  | { kind: 'task'; sub: ProgramSubMilestone; milestone: ProgramMilestone; task: ProgramTask }
  | { kind: 'create-task'; subId?: string }
  | null;
type Removal = { kind: 'milestone'; milestone: ProgramMilestone } | { kind: 'sub'; sub: ProgramSubMilestone } | null;

const toggle = (set: Set<string>, id: string) => {
  const next = new Set(set);
  if (next.has(id)) next.delete(id); else next.add(id);
  return next;
};

/** Tab "Rencana Kerja" pada detail program: Milestone -> Sub-milestone -> Tugas, semua dikelola di tempat. */
export const ProgramPlanTab: React.FC<{ programId: string }> = ({ programId }) => {
  const planQuery = useProgramPlan(programId);
  const plan = planQuery.data;
  const canManage = Boolean(plan?.capabilities.can_manage);
  const canContribute = Boolean(plan?.capabilities.can_contribute);

  const [openMilestones, setOpenMilestones] = useState<Set<string> | null>(null);
  const [openSubs, setOpenSubs] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<Dialog>(null);
  const [removal, setRemoval] = useState<Removal>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const openDialog = (next: Dialog) => { setDialogError(null); setDialog(next); };
  const { flash, notify, clear } = useFlash();
  const actions = useTaskActions(notify);

  // Assignee dimuat hanya saat form tugas dibuka.
  const assigneesQuery = usePlanAssignees(programId, dialog?.kind === 'task');

  const createMilestone = useCreatePlanMilestone();
  const updateMilestone = useUpdatePlanMilestone();
  const archiveMilestone = useArchivePlanMilestone();
  const createSub = useCreateSubMilestone();
  const updateSub = useUpdateSubMilestone();
  const archiveSub = useArchiveSubMilestone();

  // Default: milestone pertama terbuka.
  const expandedMilestones = openMilestones ?? new Set(plan?.milestones[0] ? [plan.milestones[0].id] : []);

  const subOptions = useMemo(() => (plan?.milestones ?? []).flatMap((m) =>
    m.sub_milestones.map((s) => ({ id: s.id, label: `${m.title} › ${s.title}` }))), [plan]);

  const save = async (action: () => Promise<unknown>, message: string) => {
    try {
      await action();
      notify('success', message);
      setDialog(null);
    } catch (error) {
      setDialogError(getErrorMessage(error));
    }
  };

  const saveNode = (input: PlanNodeInput) => {
    if (dialog?.kind === 'milestone') {
      return dialog.milestone
        ? save(() => updateMilestone.mutateAsync({ id: dialog.milestone!.id, patch: input }), 'Milestone diperbarui.')
        : save(async () => {
          const created = await createMilestone.mutateAsync({ programId, input });
          setOpenMilestones(new Set([...expandedMilestones, created.id]));
        }, 'Milestone dibuat.');
    }
    if (dialog?.kind === 'sub') {
      return dialog.sub
        ? save(() => updateSub.mutateAsync({ id: dialog.sub!.id, patch: input }), 'Sub-milestone diperbarui.')
        : save(async () => {
          const created = await createSub.mutateAsync({ milestoneId: dialog.milestone.id, input });
          setOpenSubs((s) => new Set([...s, created.id]));
        }, 'Sub-milestone dibuat.');
    }
    return undefined;
  };

  if (planQuery.isLoading) return <LoadingState label="Memuat rencana kerja..." />;
  if (planQuery.isError || !plan) return <ErrorState error={planQuery.error} onRetry={() => void planQuery.refetch()} />;

  const nodeBusy = createMilestone.isPending || updateMilestone.isPending || createSub.isPending || updateSub.isPending;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900"><ListChecks className="h-5 w-5 text-blue-700" /> Rencana kerja</h2>
          <p className="mt-1 text-sm text-slate-500">Milestone, sub-milestone, dan tugas program. Progres dihitung dari tugas.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-56"><PlanProgressBar progress={plan.progress} label="Progres program" size="md" /></div>
          <Link to="/ruang-kerja/tugas-saya" className="text-sm font-semibold text-blue-700 hover:underline">Tugas saya</Link>
          {canManage && <Button size="sm" variant="outline" onClick={() => openDialog({ kind: 'milestone' })}><Plus className="mr-1.5 h-4 w-4" />Milestone</Button>}
          {canContribute && plan.milestones.length > 0 && <Button size="sm" onClick={() => openDialog({ kind: 'create-task' })}><Plus className="mr-1.5 h-4 w-4" />Tugas</Button>}
        </div>
      </div>

      {flash && (
        <div onClick={clear} role="presentation"><Alert variant={flash.variant}>{flash.message}</Alert></div>
      )}

      {plan.milestones.length === 0 ? (
        <EmptyState label={canManage
          ? 'Belum ada milestone. Tambahkan milestone pertama untuk mulai menyusun tugas.'
          : canContribute ? 'Belum ada milestone. Pengelola program perlu menambahkan milestone sebelum tugas dapat ditambahkan.' : 'Rencana kerja program ini belum disusun.'} />
      ) : (
        <ol className="space-y-3">
          {plan.milestones.map((milestone, index) => {
            const open = expandedMilestones.has(milestone.id);
            const panelId = `milestone-${milestone.id}`;
            return (
              <li key={milestone.id} className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenMilestones(toggle(expandedMilestones, milestone.id))}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {open ? <ChevronDown className="h-5 w-5 shrink-0 text-slate-500" /> : <ChevronRight className="h-5 w-5 shrink-0 text-slate-500" />}
                    <Flag className="h-4 w-4 shrink-0 text-blue-700" />
                    <span className="min-w-0">
                      <span className="block truncate font-bold text-slate-900">{index + 1}. {milestone.title}</span>
                      <span className="block text-xs text-slate-500">
                        {milestone.sub_milestones.length} sub-milestone{milestone.target_date ? ` · target ${formatDate(milestone.target_date)}` : ''}
                      </span>
                    </span>
                  </button>
                  <div className="w-44"><PlanProgressBar progress={milestone.progress} label={`Progres milestone ${milestone.title}`} /></div>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button type="button" aria-label={`Ubah milestone ${milestone.title}`} onClick={() => openDialog({ kind: 'milestone', milestone })} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"><Pencil className="h-4 w-4" /></button>
                      <button type="button" aria-label={`Hapus milestone ${milestone.title}`} onClick={() => setRemoval({ kind: 'milestone', milestone })} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>

                {open && (
                  <div id={panelId} className="space-y-3 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                    {milestone.description && <p className="text-sm text-slate-600">{milestone.description}</p>}
                    {milestone.sub_milestones.length === 0 && (
                      <p className="text-sm text-slate-500">Belum ada sub-milestone. Tugas selalu berada di dalam sub-milestone.</p>
                    )}
                    {milestone.sub_milestones.map((sub) => {
                      const subOpen = openSubs.has(sub.id);
                      const subPanel = `sub-${sub.id}`;
                      return (
                        <section key={sub.id} className="rounded-xl border border-slate-200 bg-white">
                          <div className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                            <button type="button" aria-expanded={subOpen} aria-controls={subPanel} onClick={() => setOpenSubs((s) => toggle(s, sub.id))} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                              {subOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />}
                              <ClipboardList className="h-4 w-4 shrink-0 text-slate-500" />
                              <span className="min-w-0">
                                <span className="block truncate text-sm font-semibold text-slate-900">{sub.title}</span>
                                <span className="block text-xs text-slate-500">
                                  {sub.tasks.length} tugas{sub.target_date ? ` · target ${formatDate(sub.target_date)}` : ''}
                                </span>
                              </span>
                            </button>
                            <div className="w-40"><PlanProgressBar progress={sub.progress} label={`Progres sub-milestone ${sub.title}`} /></div>
                            <div className="flex items-center gap-1">
                              {canContribute && <button type="button" aria-label={`Tambah tugas di ${sub.title}`} onClick={() => openDialog({ kind: 'create-task', subId: sub.id })} className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700"><Plus className="h-4 w-4" /></button>}
                              {sub.permissions.can_edit && <button type="button" aria-label={`Ubah sub-milestone ${sub.title}`} onClick={() => openDialog({ kind: 'sub', milestone, sub })} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-700"><Pencil className="h-4 w-4" /></button>}
                              {sub.permissions.can_delete && <button type="button" aria-label={`Hapus sub-milestone ${sub.title}`} onClick={() => setRemoval({ kind: 'sub', sub })} className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>}
                            </div>
                          </div>
                          {subOpen && (
                            <div id={subPanel} className="space-y-2 border-t border-slate-100 px-3 py-3">
                              {sub.description && <p className="text-sm text-slate-600">{sub.description}</p>}
                              {sub.tasks.length ? (
                                <ul className="space-y-2">
                                  {sub.tasks.map((task) => (
                                    <TaskRow
                                      key={task.id}
                                      task={task}
                                      busy={actions.busyTaskId === task.id}
                                      onStatus={(status) => void actions.setStatus(task, status)}
                                      onEdit={() => openDialog({ kind: 'task', sub, milestone, task })}
                                      onDelete={() => actions.askDeleteTask(task)}
                                      onUpload={(file) => void actions.upload(task, file)}
                                      onDeleteDocument={actions.askDeleteDocument}
                                    />
                                  ))}
                                </ul>
                              ) : <p className="text-sm text-slate-500">Belum ada tugas.</p>}
                              {canContribute && (
                                <button type="button" onClick={() => openDialog({ kind: 'create-task', subId: sub.id })} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700">
                                  <Plus className="h-4 w-4" /> Tambah tugas
                                </button>
                              )}
                            </div>
                          )}
                        </section>
                      );
                    })}
                    {canContribute && (
                      <button type="button" onClick={() => openDialog({ kind: 'sub', milestone })} className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline">
                        <Plus className="h-4 w-4" /> Tambah sub-milestone
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {(dialog?.kind === 'milestone' || dialog?.kind === 'sub') && (
        <PlanNodeForm
          kind={dialog.kind === 'milestone' ? 'milestone' : 'sub-milestone'}
          context={dialog.kind === 'sub' ? `Milestone: ${dialog.milestone.title}` : plan.program.name}
          initial={dialog.kind === 'milestone' ? dialog.milestone : dialog.sub}
          busy={nodeBusy}
          error={dialogError}
          onSave={(input) => void saveNode(input)}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === 'task' && (
        <TaskFormModal
          task={dialog.task}
          context={`${dialog.milestone.title} › ${dialog.sub.title}`}
          assignees={assigneesQuery.data}
          assigneesLoading={assigneesQuery.isLoading}
          subMilestones={subOptions}
          busy={actions.isSaving}
          error={dialogError}
          onUpdate={async (patch) => {
            const failed = await actions.patchTask(dialog.task!, patch, 'Tugas diperbarui.', true);
            if (failed) setDialogError(failed); else setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {dialog?.kind === 'create-task' && (
        <ProgramTaskCreateModal
          programId={programId}
          subMilestoneId={dialog.subId}
          onCreated={(message, subId) => {
            notify('success', message);
            const owner = plan.milestones.find((m) => m.sub_milestones.some((s) => s.id === subId));
            if (owner) setOpenMilestones(new Set([...expandedMilestones, owner.id]));
            setOpenSubs((s) => new Set([...s, subId]));
          }}
          onClose={() => setDialog(null)}
        />
      )}

      {removal && (
        <ConfirmModal
          open
          busy={archiveMilestone.isPending || archiveSub.isPending}
          title={removal.kind === 'milestone' ? 'Hapus milestone?' : 'Hapus sub-milestone?'}
          message={removal.kind === 'milestone'
            ? <>Milestone <strong>{removal.milestone.title}</strong> beserta isinya akan diarsipkan. Hanya bisa bila tidak ada tugas yang belum selesai.</>
            : <>Sub-milestone <strong>{removal.sub.title}</strong> beserta tugasnya akan diarsipkan. Hanya bisa bila tidak ada tugas yang belum selesai.</>}
          onCancel={() => setRemoval(null)}
          onConfirm={async () => {
            try {
              if (removal.kind === 'milestone') await archiveMilestone.mutateAsync(removal.milestone.id);
              else await archiveSub.mutateAsync(removal.sub.id);
              notify('success', removal.kind === 'milestone' ? 'Milestone dihapus.' : 'Sub-milestone dihapus.');
            } catch (error) {
              notify('error', getErrorMessage(error));
            }
            setRemoval(null);
          }}
        />
      )}

      {actions.confirm}
    </div>
  );
};
