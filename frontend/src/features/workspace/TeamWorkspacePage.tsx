import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Plus, Trash2, X } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { getErrorMessage } from '../../lib/api';
import { useAccess } from '../../hooks/useAccess';
import { TodoPanel, type StatusFilter } from './components/TodoPanel';
import { MilestonePanel } from './components/MilestonePanel';
import { LinkPanel } from './components/LinkPanel';
import { TimelinePanel } from './components/TimelinePanel';
import { SideDrawer } from './components/ui';
import {
  useArchiveLink,
  useArchiveLinkGroup,
  useArchiveMilestone,
  useArchiveTask,
  useCalendar,
  useCreateLink,
  useCreateLinkGroup,
  useCreateMilestone,
  useCreateTask,
  useLinks,
  useMilestones,
  useReorderTasks,
  useTask,
  useTasks,
  useUnitHeader,
  useUnitMembers,
  useUpdateLink,
  useUpdateLinkGroup,
  useUpdateMilestone,
  useUpdateTask,
} from '../../hooks/queries/workspace';
import type {
  Milestone,
  Task,
  TaskEditableField,
  TaskInput,
  TaskListParams,
  TaskPatch,
  WorkTaskStatus,
} from '../../types/workspace';

const todayISO = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const moveDate = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
};
const dateLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric',
});

function calendarRange(anchor: string, mode: 'hari' | 'minggu' | 'bulan') {
  if (mode === 'hari') return { from: anchor, to: anchor };
  const date = new Date(`${anchor}T12:00:00`);
  if (mode === 'minggu') {
    const weekday = (date.getDay() + 6) % 7;
    return { from: moveDate(anchor, -weekday), to: moveDate(anchor, 6 - weekday) };
  }
  const from = new Date(date.getFullYear(), date.getMonth(), 1, 12);
  const to = new Date(date.getFullYear(), date.getMonth() + 1, 0, 12);
  const format = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  return { from: format(from), to: format(to) };
}

const statusLabel: Record<WorkTaskStatus, string> = {
  BELUM_MULAI: 'Belum dimulai',
  BERJALAN: 'Berjalan',
  SELESAI: 'Selesai',
};

type TaskDraft = Pick<TaskInput, 'title' | 'description'>;
type SharedTaskSettings = Omit<TaskInput, 'title' | 'description'>;

const TaskCreateDialog: React.FC<{
  unitName: string;
  members: { id: string; name: string }[];
  milestones: Milestone[];
  subdivisions: { id: string; name: string }[];
  busy: boolean;
  onSave: (tasks: TaskDraft[], settings: SharedTaskSettings) => Promise<void>;
  onCancel: () => void;
}> = ({ unitName, members, milestones, subdivisions, busy, onSave, onCancel }) => {
  const [tasks, setTasks] = useState<TaskDraft[]>([{ title: '', description: '' }]);
  const [picUserId, setPicUserId] = useState('');
  const [supporterUserIds, setSupporterUserIds] = useState<string[]>([]);
  const [milestoneId, setMilestoneId] = useState('');
  const [subdivisionId, setSubdivisionId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<WorkTaskStatus>('BELUM_MULAI');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void onSave(tasks.map((task) => ({ title: task.title.trim(), description: task.description })), {
      picUserId,
      supporterUserIds,
      milestoneId: milestoneId || null,
      subdivisionId: subdivisionId || null,
      dueDate: dueDate || null,
      status,
    });
  };

  const inputClass = 'mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
  const labelClass = 'block text-sm font-medium text-slate-700';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onCancel();
    }}>
      <section role="dialog" aria-modal="true" aria-labelledby="create-task-title" className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 id="create-task-title" className="text-lg font-bold text-slate-900">Tambah tugas {unitName}</h2>
              <p className="mt-1 text-xs text-slate-500">Tugas tambahan akan memakai pengaturan yang sama.</p>
            </div>
            <button type="button" onClick={onCancel} disabled={busy} aria-label="Tutup form" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {tasks.map((task, index) => (
              <div key={index} className="space-y-3">
                {index > 0 && (
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                    <h3 className="text-sm font-bold text-slate-800">To-do {index + 1}</h3>
                    <button type="button" onClick={() => setTasks((current) => current.filter((_, taskIndex) => taskIndex !== index))} aria-label={`Hapus to-do ${index + 1}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <label className={labelClass}>
                  {index === 0 ? 'Judul' : 'Judul to-do'}
                  <input autoFocus={index === 0} required maxLength={200} value={task.title} onChange={(event) => setTasks((current) => current.map((item, taskIndex) => taskIndex === index ? { ...item, title: event.target.value } : item))} className={inputClass} />
                </label>
                <label className={labelClass}>
                  Deskripsi (opsional)
                  <textarea rows={2} value={task.description} onChange={(event) => setTasks((current) => current.map((item, taskIndex) => taskIndex === index ? { ...item, description: event.target.value } : item))} className={`${inputClass} resize-y`} />
                </label>
              </div>
            ))}

            <button type="button" onClick={() => setTasks((current) => [...current, { title: '', description: '' }])} className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700">
              <Plus className="h-4 w-4" /> Tambah to-do lain dengan pengaturan sama
            </button>

            <label className={labelClass}>
              PIC
              <select required value={picUserId} onChange={(event) => setPicUserId(event.target.value)} className={inputClass}>
                <option value="">Pilih PIC</option>
                {members.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label className={labelClass}>
              Anggota pendukung (opsional)
              <select multiple value={supporterUserIds} onChange={(event) => setSupporterUserIds(Array.from(event.target.selectedOptions, (option) => option.value))} className={`${inputClass} min-h-20`}>
                {members.filter((person) => person.id !== picUserId).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
              <span className="mt-1 block text-xs font-normal text-slate-500">Gunakan Ctrl/Cmd untuk memilih beberapa anggota.</span>
            </label>
            {subdivisions.length > 0 && (
              <label className={labelClass}>
                Subdivisi (opsional)
                <select value={subdivisionId} onChange={(event) => setSubdivisionId(event.target.value)} className={inputClass}>
                  <option value="">Tanpa subdivisi</option>
                  {subdivisions.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
                </select>
              </label>
            )}
            <label className={labelClass}>
              Milestone
              <select value={milestoneId} onChange={(event) => setMilestoneId(event.target.value)} className={inputClass}>
                <option value="">Pilih milestone</option>
                {milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{milestone.title}</option>)}
              </select>
            </label>
            <label className={labelClass}>
              Tenggat
              <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={inputClass} />
            </label>
            <label className={labelClass}>
              Status
              <select value={status} onChange={(event) => setStatus(event.target.value as WorkTaskStatus)} className={inputClass}>
                <option value="BELUM_MULAI">Belum</option>
                <option value="BERJALAN">Berjalan</option>
                <option value="SELESAI">Selesai</option>
              </select>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
            <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Batal</Button>
            <Button type="submit" isLoading={busy}>Simpan</Button>
          </div>
        </form>
      </section>
    </div>
  );
};

const TaskEditor: React.FC<{
  task?: Task;
  members: { id: string; name: string }[];
  milestones: Milestone[];
  subdivisions?: { id: string; name: string }[];
  allowedFields?: TaskEditableField[];
  busy: boolean;
  onSave: (input: TaskInput | TaskPatch) => void;
  onCancel: () => void;
}> = ({ task, members, milestones, subdivisions = [], allowedFields, busy, onSave, onCancel }) => {
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [picUserId, setPicUserId] = useState(task?.pic.id ?? '');
  const [supporterUserIds, setSupporterUserIds] = useState(task?.supporters.map((person) => person.id) ?? []);
  const [dueDate, setDueDate] = useState(task?.due_date ?? '');
  const [milestoneId, setMilestoneId] = useState(task?.milestone?.id ?? '');
  const [subdivisionId, setSubdivisionId] = useState(task?.subdivision?.id ?? '');
  const editable = (field: TaskEditableField) => !task || allowedFields?.includes(field);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (task) {
      const patch: TaskPatch = {};
      if (editable('title')) patch.title = title.trim();
      if (editable('description')) patch.description = description;
      if (editable('picUserId')) patch.picUserId = picUserId;
      if (editable('supporterUserIds')) patch.supporterUserIds = supporterUserIds;
      if (editable('dueDate')) patch.dueDate = dueDate || null;
      if (editable('milestoneId')) patch.milestoneId = milestoneId || null;
      if (editable('subdivisionId') && (subdivisions.length > 0 || task.subdivision)) patch.subdivisionId = subdivisionId || null;
      onSave(patch);
    } else {
      onSave({ title: title.trim(), description, picUserId, supporterUserIds, dueDate: dueDate || null, milestoneId: milestoneId || null, subdivisionId: subdivisionId || null });
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/50 p-4">
      <h3 className="font-bold text-slate-900">{task ? 'Ubah tugas' : 'Tugas baru'}</h3>
      {editable('title') && (
        <label className="block text-xs font-semibold text-slate-600">
          Judul
          <input required value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
        </label>
      )}
      {editable('description') ? (
        <label className="block text-xs font-semibold text-slate-600">
          Deskripsi
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
        </label>
      ) : task?.description ? <p className="whitespace-pre-wrap text-sm text-slate-600">{task.description}</p> : null}
      {editable('picUserId') && (
        <label className="block text-xs font-semibold text-slate-600">
          PIC utama
          <select required value={picUserId} onChange={(e) => setPicUserId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="">Pilih PIC</option>
            {members.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
      )}
      {editable('supporterUserIds') && (
        <label className="block text-xs font-semibold text-slate-600">
          Anggota pendukung
          <select multiple value={supporterUserIds} onChange={(e) => setSupporterUserIds(Array.from(e.target.selectedOptions, (option) => option.value))} className="mt-1 min-h-20 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            {members.filter((person) => person.id !== picUserId).map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
          <span className="mt-1 block font-normal">Gunakan Ctrl/Cmd untuk memilih beberapa orang.</span>
        </label>
      )}
      {editable('dueDate') && (
        <label className="block text-xs font-semibold text-slate-600">
          Tenggat
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
        </label>
      )}
      {editable('milestoneId') && (
        <label className="block text-xs font-semibold text-slate-600">
          Milestone (opsional)
          <select value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="">Tanpa milestone</option>
            {milestones.map((milestone) => <option key={milestone.id} value={milestone.id}>{milestone.title}</option>)}
          </select>
        </label>
      )}
      {editable('subdivisionId') && (subdivisions.length > 0 || task?.subdivision) && (
        <label className="block text-xs font-semibold text-slate-600">
          Subdivisi (opsional)
          <select value={subdivisionId} onChange={(e) => setSubdivisionId(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="">Tanpa subdivisi</option>
            {task?.subdivision && !subdivisions.some((unit) => unit.id === task.subdivision?.id) && <option value={task.subdivision.id}>{task.subdivision.name} (nonaktif)</option>}
            {subdivisions.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </select>
        </label>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" isLoading={busy}>Simpan</Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>Batal</Button>
      </div>
    </form>
  );
};

export const TeamWorkspacePage: React.FC = () => {
  const { unitId = '' } = useParams<{ unitId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { access } = useAccess();
  const headerQuery = useUnitHeader(unitId);
  const membersQuery = useUnitMembers(unitId);
  const milestoneQuery = useMilestones(unitId);
  const linksQuery = useLinks(unitId);
  const unit = headerQuery.data;
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<NonNullable<TaskListParams['period']>>('week');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [mineOnly, setMineOnly] = useState(false);
  const [milestoneFilter, setMilestoneFilter] = useState('');
  const [editingTask, setEditingTask] = useState<Task | null | undefined>(undefined);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const selectedTaskId = searchParams.get('task');
  const selectedTaskQuery = useTask(selectedTaskId);
  const myId = access?.user.id;
  const taskQuery = useTasks(unitId, {
    period,
    search: search.trim() || undefined,
    pic_user_id: mineOnly && myId ? myId : undefined,
    milestone_id: milestoneFilter || undefined,
    status: status === 'ALL' ? undefined : status,
    sort: 'sort_order',
    limit: 100,
  });
  const createTaskMutation = useCreateTask();
  const updateTaskMutation = useUpdateTask();
  const archiveTaskMutation = useArchiveTask();
  const reorderTaskMutation = useReorderTasks();
  const createMilestoneMutation = useCreateMilestone();
  const updateMilestoneMutation = useUpdateMilestone();
  const archiveMilestoneMutation = useArchiveMilestone();
  const createLinkGroupMutation = useCreateLinkGroup();
  const updateLinkGroupMutation = useUpdateLinkGroup();
  const archiveLinkGroupMutation = useArchiveLinkGroup();
  const createLinkMutation = useCreateLink();
  const updateLinkMutation = useUpdateLink();
  const archiveLinkMutation = useArchiveLink();
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);

  const selectTask = (taskId?: string) => {
    const params = new URLSearchParams(searchParams);
    if (taskId) params.set('task', taskId);
    else params.delete('task');
    setSearchParams(params);
    setEditingTask(undefined);
  };
  // ?aksi=tambah-tugas (dari Akses cepat Beranda): buka form bila boleh, lalu hapus parameter dari URL.
  const canCreateTask = !!unit?.capabilities.can_create_task;
  useEffect(() => {
    if (searchParams.get('aksi') !== 'tambah-tugas' || !unit) return;
    if (canCreateTask) setCreateTaskOpen(true);
    const params = new URLSearchParams(searchParams);
    params.delete('aksi');
    setSearchParams(params, { replace: true });
  }, [searchParams, setSearchParams, unit, canCreateTask]);
  // Tautan lama ?tab=milestone|kalender|tautan|todo: gulir ke bagian yang sesuai (tidak ada tab lagi).
  const requestedTab = searchParams.get('tab');
  useEffect(() => {
    if (!unit || !requestedTab) return;
    const target = document.getElementById(requestedTab);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [unit, requestedTab]);

  const reportError = (error: unknown) => { setMessage(getErrorMessage(error)); setMessageIsError(true); };
  const reportSuccess = (text: string) => { setMessage(text); setMessageIsError(false); };
  /** Jalankan mutasi; true bila berhasil (dipakai dialog untuk menutup diri). */
  const attempt = async (action: () => Promise<unknown>, success: string) => {
    try { await action(); reportSuccess(success); return true; } catch (error) { reportError(error); return false; }
  };
  const members = membersQuery.data ?? [];
  const milestones = milestoneQuery.data ?? [];
  const tasks = taskQuery.data?.data ?? [];

  const saveTask = (input: TaskInput | TaskPatch) => {
    if (editingTask) {
      updateTaskMutation.mutate({ taskId: editingTask.id, patch: input }, {
        onSuccess: () => { setEditingTask(undefined); reportSuccess('Tugas berhasil diperbarui.'); },
        onError: reportError,
      });
    }
  };
  const createTasks = async (drafts: TaskDraft[], settings: SharedTaskSettings) => {
    let created = 0;
    for (const draft of drafts) {
      try {
        await createTaskMutation.mutateAsync({ unitId, input: { ...draft, ...settings } });
        created++;
      } catch (error) {
        if (created > 0) {
          setCreateTaskOpen(false);
          reportError(new Error(`${created} tugas berhasil dibuat, tetapi tugas berikutnya gagal: ${getErrorMessage(error)}`));
        } else {
          reportError(error);
        }
        return;
      }
    }
    setCreateTaskOpen(false);
    reportSuccess(`${created} tugas berhasil dibuat.`);
  };
  const toggleDone = (task: Task) => updateTaskMutation.mutate(
    { taskId: task.id, patch: { status: task.status === 'SELESAI' ? 'BERJALAN' : 'SELESAI' } },
    { onError: reportError },
  );

  // Timeline mingguan (Senin–Minggu), tanggal acuan dari ?date=.
  const today = todayISO();
  const calendarAnchor = searchParams.get('date') || today;
  const range = calendarRange(calendarAnchor, 'minggu');
  const calendarQuery = useCalendar(unitId, range.from, range.to, mineOnly && myId ? myId : undefined);
  const setCalendarDate = (date: string) => {
    const params = new URLSearchParams(searchParams);
    if (date === today) params.delete('date'); else params.set('date', date);
    setSearchParams(params, { replace: true });
  };

  if (headerQuery.isLoading) return <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Memuat tim...' }}><LoadingState /></AppShell>;
  if (headerQuery.isError || !unit) return (
    <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Tim tidak ditemukan' }}>
      <ErrorState error={headerQuery.error ?? new Error('Unit tidak ditemukan.')} onRetry={() => void headerQuery.refetch()} />
      <Link to="/ruang-kerja" className="text-sm font-semibold text-blue-700 hover:underline">Kembali ke Ruang Kerja</Link>
    </AppShell>
  );

  const unitPath = unit.path ?? [];
  const drawerOpen = editingTask !== undefined || !!selectedTaskId;
  const closeDrawer = () => (editingTask !== undefined && selectedTaskId ? setEditingTask(undefined) : selectTask(undefined));

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', ...unitPath.slice(1, -1).map((item) => item.name), unit.name],
        title: unit.name,
        description: (
          <>
            {unit.access === 'READ' && <span className="mr-2 inline-flex rounded-full bg-amber-100 px-3 py-0.5 align-middle text-sm font-semibold text-amber-800">Hanya lihat</span>}
            {unit.member_count} anggota
            {unit.coordinators.length > 0 && <> · Koordinator {unit.coordinators.map((person) => person.name).join(', ')}</>}
            {unit.progress.late > 0 && <> · <span className="font-semibold text-red-600">{unit.progress.late} tugas terlambat</span></>}
          </>
        ),
      }}
    >
      {message && (
        <div role={messageIsError ? 'alert' : 'status'} className={`mb-6 flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 text-[15px] ${messageIsError ? 'bg-rose-50 text-rose-900' : 'bg-emerald-50 text-emerald-900'}`}>
          {message}<button type="button" onClick={() => { setMessage(''); setMessageIsError(false); }} aria-label="Tutup notifikasi" className="text-lg leading-none">×</button>
        </div>
      )}
      {membersQuery.isError && <ErrorState error={membersQuery.error} onRetry={() => void membersQuery.refetch()} />}

      <div className="space-y-6">
        <div className="grid items-start gap-6 lg:grid-cols-2 2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.9fr)]">
          <TodoPanel
            progress={unit.progress}
            tasks={tasks}
            loading={taskQuery.isLoading}
            error={taskQuery.error}
            onRetry={() => void taskQuery.refetch()}
            status={status}
            onStatus={setStatus}
            mineOnly={mineOnly}
            onMineOnly={setMineOnly}
            milestones={milestones}
            milestoneId={milestoneFilter}
            onMilestone={setMilestoneFilter}
            period={period}
            onPeriod={setPeriod}
            search={search}
            onSearch={setSearch}
            canCreate={canCreateTask}
            onCreate={() => { selectTask(undefined); setCreateTaskOpen(true); }}
            selectedId={selectedTaskId}
            onSelect={selectTask}
            onToggleDone={toggleDone}
            canReorder={!!unit.capabilities.can_reorder && status === 'ALL' && !mineOnly && !milestoneFilter && !search.trim()}
            onReorder={(taskIds) => reorderTaskMutation.mutate({ unitId, taskIds }, { onError: reportError })}
          />
          <MilestonePanel
            milestones={milestones}
            loading={milestoneQuery.isLoading}
            error={milestoneQuery.error}
            onRetry={() => void milestoneQuery.refetch()}
            canManage={!!unit.capabilities.can_manage_milestones}
            busy={createMilestoneMutation.isPending || updateMilestoneMutation.isPending || archiveMilestoneMutation.isPending}
            subtitle={`Target ${unit.name}`}
            onSave={(input, milestone) => attempt(
              () => (milestone ? updateMilestoneMutation.mutateAsync({ id: milestone.id, patch: input }) : createMilestoneMutation.mutateAsync({ unitId, input })),
              milestone ? 'Milestone berhasil diperbarui.' : 'Milestone berhasil dibuat.',
            )}
            onDelete={(milestone) => attempt(() => archiveMilestoneMutation.mutateAsync(milestone.id), 'Milestone berhasil diarsipkan.')}
          />
          <LinkPanel
            data={linksQuery.data}
            loading={linksQuery.isLoading}
            error={linksQuery.error}
            onRetry={() => void linksQuery.refetch()}
            canManage={!!unit.capabilities.can_manage_links}
            onCreateGroup={(name, editPolicy) => attempt(() => createLinkGroupMutation.mutateAsync({ unitId, input: { name, editPolicy } }), 'Grup tautan berhasil dibuat.')}
            onUpdateGroup={(id, patch) => attempt(() => updateLinkGroupMutation.mutateAsync({ id, patch }), 'Grup tautan diperbarui.')}
            onDeleteGroup={(id) => attempt(() => archiveLinkGroupMutation.mutateAsync(id), 'Grup tautan diarsipkan.')}
            onCreateLink={(input) => attempt(() => createLinkMutation.mutateAsync({ unitId, input }), 'Tautan berhasil ditambahkan.')}
            onUpdateLink={(id, patch) => attempt(() => updateLinkMutation.mutateAsync({ id, patch }), 'Tautan diperbarui.')}
            onDeleteLink={(id) => attempt(() => archiveLinkMutation.mutateAsync(id), 'Tautan diarsipkan.')}
          />
        </div>

        <TimelinePanel
          from={range.from}
          today={today}
          events={calendarQuery.data ?? []}
          loading={calendarQuery.isLoading}
          error={calendarQuery.error}
          onRetry={() => void calendarQuery.refetch()}
          onShift={(direction) => setCalendarDate(moveDate(range.from, direction * 7))}
          onToday={() => setCalendarDate(today)}
          onSelectTask={selectTask}
        />
      </div>

      {drawerOpen && (
        <SideDrawer label={editingTask !== undefined ? 'Ubah tugas' : 'Detail tugas'} onClose={closeDrawer}>
          {editingTask !== undefined ? (
            <TaskEditor
              task={editingTask ?? undefined}
              members={members}
              milestones={milestones}
              subdivisions={unit.subdivisions ?? []}
              allowedFields={editingTask?.permissions.can_edit_fields}
              busy={createTaskMutation.isPending || updateTaskMutation.isPending}
              onSave={saveTask}
              onCancel={() => setEditingTask(undefined)}
            />
          ) : (
            <TaskDetailPanel
              task={selectedTaskQuery.data}
              isLoading={selectedTaskQuery.isLoading}
              error={selectedTaskQuery.error}
              canEdit={!!selectedTaskQuery.data?.permissions.can_edit_fields.some((field) => field !== 'status')}
              canDelete={!!selectedTaskQuery.data?.permissions.can_delete}
              onEdit={() => selectedTaskQuery.data && setEditingTask(selectedTaskQuery.data)}
              onDelete={() => {
                if (selectedTaskId && window.confirm('Arsipkan tugas ini?')) archiveTaskMutation.mutate(selectedTaskId, {
                  onSuccess: () => { selectTask(undefined); reportSuccess('Tugas berhasil diarsipkan.'); },
                  onError: reportError,
                });
              }}
              onRetry={() => void selectedTaskQuery.refetch()}
              onStatus={(next) => selectedTaskId && updateTaskMutation.mutate({ taskId: selectedTaskId, patch: { status: next } }, { onError: reportError })}
            />
          )}
        </SideDrawer>
      )}

      {createTaskOpen && (
        <TaskCreateDialog
          unitName={unit.name}
          members={members}
          milestones={milestones}
          subdivisions={unit.subdivisions ?? []}
          busy={createTaskMutation.isPending}
          onSave={createTasks}
          onCancel={() => { if (!createTaskMutation.isPending) setCreateTaskOpen(false); }}
        />
      )}
    </AppShell>
  );
};

const TaskDetailPanel: React.FC<{
  task?: Task & { activity?: { id: string; summary: string; created_at: string }[] };
  isLoading: boolean;
  error: unknown;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onRetry: () => void;
  onStatus: (status: WorkTaskStatus) => void;
}> = ({ task, isLoading, error, canEdit, canDelete, onEdit, onDelete, onRetry, onStatus }) => {
  if (isLoading) return <LoadingState label="Memuat detail tugas..." />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (!task) return <EmptyState label="Tugas tidak ditemukan." />;
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-blue-700">Detail tugas</p>
        <h2 className="mt-1 text-lg font-bold text-slate-900">{task.title}</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{task.description || 'Tidak ada deskripsi.'}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-xs text-slate-500">Status</dt><dd className="font-semibold">{statusLabel[task.status]}</dd></div>
        <div><dt className="text-xs text-slate-500">PIC utama</dt><dd className="font-semibold">{task.pic.name}</dd></div>
        <div><dt className="text-xs text-slate-500">Tenggat</dt><dd className="font-semibold">{task.due_date ? dateLabel(task.due_date) : 'Belum ditentukan'}</dd></div>
        <div><dt className="text-xs text-slate-500">Milestone</dt><dd className="font-semibold">{task.milestone?.title ?? '—'}</dd></div>
        {task.subdivision && <div><dt className="text-xs text-slate-500">Subdivisi</dt><dd className="font-semibold">{task.subdivision.name}</dd></div>}
      </dl>
      {task.supporters.length > 0 && <p className="text-sm text-slate-600">Pendukung: {task.supporters.map((person) => person.name).join(', ')}</p>}
      {task.permissions.can_edit_fields.includes('status') && (
        <label className="block text-xs font-semibold text-slate-600">
          Perbarui status
          <select value={task.status} onChange={(event) => onStatus(event.target.value as WorkTaskStatus)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
      {(canEdit || canDelete) && (
        <div className="flex flex-wrap gap-2">
          {canEdit && <Button size="sm" variant="outline" onClick={onEdit}>Ubah</Button>}
          {canDelete && <Button size="sm" variant="outline" className="text-rose-700" onClick={onDelete}><Trash2 className="mr-1 h-4 w-4" /> Arsipkan</Button>}
        </div>
      )}
      {!!task.activity?.length && (
        <div className="border-t border-slate-100 pt-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Aktivitas terbaru</h3>
          <ul className="mt-2 space-y-2">{task.activity.map((item) => <li key={item.id} className="text-xs text-slate-600">{item.summary}<span className="ml-1 text-slate-400">{new Date(item.created_at).toLocaleString('id-ID')}</span></li>)}</ul>
        </div>
      )}
    </div>
  );
};
