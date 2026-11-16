import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { Button } from '../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { getErrorMessage } from '../../lib/api';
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
  CalendarEvent,
  EditPolicy,
  LinkInput,
  Milestone,
  Task,
  TaskEditableField,
  TaskInput,
  TaskListParams,
  TaskPatch,
  WorkTaskStatus,
} from '../../types/workspace';

const TABS = [
  { id: 'todo', label: 'To-do' },
  { id: 'milestone', label: 'Milestone' },
  { id: 'kalender', label: 'Kalender' },
  { id: 'tautan', label: 'Tautan' },
] as const;
type TabId = (typeof TABS)[number]['id'];

const todayISO = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const moveDate = (date: string, days: number) => {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() + days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
};
const shiftCalendar = (date: string, mode: 'hari' | 'minggu' | 'bulan', direction: -1 | 1) => {
  if (mode === 'hari') return moveDate(date, direction);
  if (mode === 'minggu') return moveDate(date, direction * 7);
  const value = new Date(`${date}T12:00:00`);
  value.setDate(1);
  value.setMonth(value.getMonth() + direction);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-01`;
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
  const headerQuery = useUnitHeader(unitId);
  const membersQuery = useUnitMembers(unitId);
  const milestoneQuery = useMilestones(unitId);
  const linksQuery = useLinks(unitId);
  const active = TABS.find((tab) => tab.id === searchParams.get('tab'))?.id ?? 'todo';
  const unit = headerQuery.data;
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<TaskListParams['period']>('week');
  const [picFilter, setPicFilter] = useState('');
  const [sort, setSort] = useState<TaskListParams['sort']>('sort_order');
  const [editingTask, setEditingTask] = useState<Task | null | undefined>(undefined);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const selectedTaskId = searchParams.get('task');
  const selectedTaskQuery = useTask(selectedTaskId);
  const taskQuery = useTasks(unitId, { period, search: search.trim() || undefined, pic_user_id: picFilter || undefined, sort, limit: 100 });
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

  const openTab = (tab: TabId) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', tab);
    setSearchParams(params);
  };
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
  const reportError = (error: unknown) => { setMessage(getErrorMessage(error)); setMessageIsError(true); };
  const reportSuccess = (text: string) => { setMessage(text); setMessageIsError(false); };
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
  const saveMilestone = (event: React.FormEvent<HTMLFormElement>, milestone?: Milestone) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      title: String(form.get('title') ?? '').trim(),
      description: String(form.get('description') ?? ''),
      targetDate: String(form.get('targetDate') ?? ''),
    };
    const options = {
      onSuccess: () => reportSuccess(milestone ? 'Milestone berhasil diperbarui.' : 'Milestone berhasil dibuat.'),
      onError: reportError,
    };
    if (milestone) updateMilestoneMutation.mutate({ id: milestone.id, patch: input }, options);
    else createMilestoneMutation.mutate({ unitId, input }, options);
    event.currentTarget.reset();
  };

  const unitPath = unit?.path ?? [];
  const requestedCalendarMode = searchParams.get('view');
  const calendarMode = requestedCalendarMode === 'hari' || requestedCalendarMode === 'bulan' ? requestedCalendarMode : 'minggu';
  const calendarAnchor = searchParams.get('date') || todayISO();
  const range = calendarRange(calendarAnchor, calendarMode);
  const calendarQuery = useCalendar(unitId, range.from, range.to, picFilter || undefined);
  const setCalendar = (mode: 'hari' | 'minggu' | 'bulan', date = calendarAnchor) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', 'kalender');
    params.set('view', mode);
    params.set('date', date);
    setSearchParams(params);
  };

  const renderWorkspace = () => {
    if (active === 'todo') {
      return (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.8fr)]">
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Daftar tugas</h2>
                <p className="text-sm text-slate-500">{taskQuery.data?.counts.total ?? 0} tugas · {taskQuery.data?.counts.late ?? 0} terlambat</p>
              </div>
              {unit?.capabilities.can_create_task && (
                <Button size="sm" onClick={() => { selectTask(undefined); setCreateTaskOpen(true); }}>
                  <Plus className="mr-1.5 h-4 w-4" /> Tambah tugas
                </Button>
              )}
            </div>
            <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari tugas..." aria-label="Cari tugas" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
              <select value={period} onChange={(e) => setPeriod(e.target.value as TaskListParams['period'])} aria-label="Periode tugas" className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <option value="week">Minggu ini</option><option value="month">Bulan ini</option><option value="all">Semua tenggat</option>
              </select>
              <select value={picFilter} onChange={(e) => setPicFilter(e.target.value)} aria-label="Filter PIC" className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <option value="">Semua PIC</option>{members.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as TaskListParams['sort'])} aria-label="Urutkan tugas" className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
                <option value="sort_order">Urutan manual</option><option value="due_date">Tenggat</option><option value="status">Status</option>
              </select>
            </div>
            {taskQuery.isLoading ? <LoadingState label="Memuat tugas..." /> : taskQuery.isError ? <ErrorState error={taskQuery.error} onRetry={() => void taskQuery.refetch()} /> : tasks.length ? (
              <TaskList
                tasks={tasks}
                selectedId={selectedTaskId}
                canReorder={!!unit?.capabilities.can_reorder && sort === 'sort_order'}
                onSelect={selectTask}
                onReorder={(taskIds) => reorderTaskMutation.mutate({ unitId, taskIds }, { onError: reportError })}
              />
            ) : <EmptyState label="Belum ada tugas pada filter ini." />}
          </section>
          <aside className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-label="Detail tugas">
            {editingTask !== undefined ? (
              <TaskEditor
                task={editingTask ?? undefined}
                members={members}
                milestones={milestones}
                subdivisions={unit?.subdivisions ?? []}
                allowedFields={editingTask?.permissions.can_edit_fields}
                busy={createTaskMutation.isPending || updateTaskMutation.isPending}
                onSave={saveTask}
                onCancel={() => setEditingTask(undefined)}
              />
            ) : selectedTaskId ? (
              <TaskDetailPanel
                task={selectedTaskQuery.data}
                isLoading={selectedTaskQuery.isLoading}
                error={selectedTaskQuery.error}
                canEdit={!!selectedTaskQuery.data?.permissions.can_edit_fields.some((field) => field !== 'status')}
                canDelete={!!selectedTaskQuery.data?.permissions.can_delete}
                onEdit={() => selectedTaskQuery.data && setEditingTask(selectedTaskQuery.data)}
                onDelete={() => {
                  if (window.confirm('Arsipkan tugas ini?')) archiveTaskMutation.mutate(selectedTaskId, {
                    onSuccess: () => { selectTask(undefined); reportSuccess('Tugas berhasil diarsipkan.'); },
                    onError: reportError,
                  });
                }}
                onRetry={() => void selectedTaskQuery.refetch()}
                onStatus={(status) => updateTaskMutation.mutate({ taskId: selectedTaskId, patch: { status } }, { onError: reportError })}
              />
            ) : (
              <div className="flex min-h-48 flex-col items-center justify-center text-center text-slate-500">
                <ClipboardList className="mb-2 h-8 w-8 text-blue-700" />
                <p className="font-semibold">Pilih tugas untuk melihat detail</p>
                <p className="mt-1 text-xs">PIC, tenggat, milestone, dan aktivitas tugas akan tampil di sini.</p>
              </div>
            )}
          </aside>
        </div>
      );
    }

    if (active === 'milestone') {
      return (
        <MilestoneTab
          milestones={milestones}
          loading={milestoneQuery.isLoading}
          error={milestoneQuery.error}
          canManage={!!unit?.capabilities.can_manage_milestones}
          busy={createMilestoneMutation.isPending || updateMilestoneMutation.isPending}
          onRetry={() => void milestoneQuery.refetch()}
          onSubmit={saveMilestone}
          onDelete={(milestone) => {
            if (window.confirm(`Arsipkan milestone "${milestone.title}"?`)) archiveMilestoneMutation.mutate(milestone.id, {
              onSuccess: () => reportSuccess('Milestone berhasil diarsipkan.'),
              onError: reportError,
            });
          }}
        />
      );
    }

    if (active === 'kalender') {
      return (
        <CalendarTab
          mode={calendarMode}
          anchor={calendarAnchor}
          from={range.from}
          to={range.to}
          events={calendarQuery.data ?? []}
          loading={calendarQuery.isLoading}
          error={calendarQuery.error}
          members={members}
          pic={picFilter}
          onPic={setPicFilter}
          onMode={setCalendar}
          onRetry={() => void calendarQuery.refetch()}
        />
      );
    }

    return (
      <LinksTab
        data={linksQuery.data}
        loading={linksQuery.isLoading}
        error={linksQuery.error}
        canManage={!!unit?.capabilities.can_manage_links}
        onRetry={() => void linksQuery.refetch()}
        onCreateGroup={(name, editPolicy) => createLinkGroupMutation.mutate({ unitId, input: { name, editPolicy } }, { onSuccess: () => reportSuccess('Grup tautan berhasil dibuat.'), onError: reportError })}
        onUpdateGroup={(id, patch) => updateLinkGroupMutation.mutate({ id, patch }, { onSuccess: () => reportSuccess('Grup tautan diperbarui.'), onError: reportError })}
        onDeleteGroup={(id) => archiveLinkGroupMutation.mutate(id, { onSuccess: () => reportSuccess('Grup tautan diarsipkan.'), onError: reportError })}
        onCreateLink={(input) => createLinkMutation.mutate({ unitId, input }, { onSuccess: () => reportSuccess('Tautan berhasil ditambahkan.'), onError: reportError })}
        onUpdateLink={(id, patch) => updateLinkMutation.mutate({ id, patch }, { onSuccess: () => reportSuccess('Tautan diperbarui.'), onError: reportError })}
        onDeleteLink={(id) => archiveLinkMutation.mutate(id, { onSuccess: () => reportSuccess('Tautan diarsipkan.'), onError: reportError })}
      />
    );
  };

  if (headerQuery.isLoading) return <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Memuat tim...' }}><LoadingState /></AppShell>;
  if (headerQuery.isError || !unit) return (
    <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Tim tidak ditemukan' }}>
      <ErrorState error={headerQuery.error ?? new Error('Unit tidak ditemukan.')} onRetry={() => void headerQuery.refetch()} />
      <Link to="/ruang-kerja" className="text-sm font-semibold text-blue-700 hover:underline">Kembali ke Ruang Kerja</Link>
    </AppShell>
  );

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', ...unitPath.slice(1, -1).map((item) => item.name), unit.name],
        title: unit.name,
        description: `${unit.progress.percent}% tugas selesai · ${unit.progress.late} terlambat`,
        extra: (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-slate-600">
                {unit.progress.done} dari {unit.progress.total} tugas selesai
                {unit.coordinators.length > 0 && <span> · Koordinator: {unit.coordinators.map((person) => person.name).join(', ')}</span>}
              </div>
              <div className="h-2 w-40 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${unit.progress.percent}%` }} />
              </div>
            </div>
            <nav aria-label="Tab ruang kerja tim" className="flex gap-1 overflow-x-auto border-b border-slate-200">
              {TABS.map((tab) => (
                <button key={tab.id} type="button" onClick={() => openTab(tab.id)} aria-current={active === tab.id ? 'page' : undefined}
                  className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${active === tab.id ? 'border-blue-700 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-900'}`}>
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        ),
      }}
    >
      {message && (
        <div role={messageIsError ? 'alert' : 'status'} className={`mb-4 flex items-center justify-between rounded-xl px-4 py-3 text-sm ${messageIsError ? 'bg-rose-50 text-rose-900' : 'bg-blue-50 text-blue-900'}`}>
          {message}<button type="button" onClick={() => { setMessage(''); setMessageIsError(false); }} aria-label="Tutup notifikasi">×</button>
        </div>
      )}
      {membersQuery.isError && <ErrorState error={membersQuery.error} onRetry={() => void membersQuery.refetch()} />}
      {renderWorkspace()}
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

const TaskList: React.FC<{
  tasks: Task[];
  selectedId: string | null;
  canReorder: boolean;
  onSelect: (id?: string) => void;
  onReorder: (ids: string[]) => void;
}> = ({ tasks, selectedId, canReorder, onSelect, onReorder }) => {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  return (
    <ul className="space-y-2">
      {tasks.map((task) => (
        <li key={task.id} draggable={canReorder} onDragStart={() => setDraggedId(task.id)} onDragEnd={() => setDraggedId(null)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={() => {
            if (!draggedId || draggedId === task.id) return;
            const ids = tasks.map((item) => item.id);
            const from = ids.indexOf(draggedId);
            const to = ids.indexOf(task.id);
            ids.splice(to, 0, ids.splice(from, 1)[0]);
            onReorder(ids);
            setDraggedId(null);
          }}
          className={`cursor-grab rounded-xl border p-3 transition ${selectedId === task.id ? 'border-blue-400 bg-blue-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}
        >
          <button type="button" onClick={() => onSelect(task.id)} className="w-full text-left">
            <span className="flex items-start justify-between gap-3">
              <span className="font-semibold text-slate-900">{task.title}</span>
              <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-bold ${task.status === 'SELESAI' ? 'bg-emerald-50 text-emerald-700' : task.is_late ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
                {task.is_late ? 'Terlambat' : statusLabel[task.status]}
              </span>
            </span>
            <span className="mt-1 block text-xs text-slate-500">
              {task.pic.name}{task.due_date ? ` · Tenggat ${dateLabel(task.due_date)}` : ' · Tanpa tenggat'}
              {task.milestone ? ` · ${task.milestone.title}` : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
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

const MilestoneTab: React.FC<{
  milestones: Milestone[];
  loading: boolean;
  error: unknown;
  canManage: boolean;
  busy: boolean;
  onRetry: () => void;
  onSubmit: (event: React.FormEvent<HTMLFormElement>, milestone?: Milestone) => void;
  onDelete: (milestone: Milestone) => void;
}> = ({ milestones, loading, error, canManage, busy, onRetry, onSubmit, onDelete }) => {
  const [editing, setEditing] = useState<Milestone | null>(null);
  const [creating, setCreating] = useState(false);
  if (loading) return <LoadingState label="Memuat milestone..." />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <div><h2 className="text-lg font-bold text-slate-900">Milestone</h2><p className="text-sm text-slate-500">Target dan progres dari tugas yang terhubung. Tugas dibuat dan diubah di tab To-do; milestone hanya dikelola koordinator.</p></div>
        {canManage && <Button size="sm" onClick={() => { setEditing(null); setCreating(!creating); }}><Plus className="mr-1 h-4 w-4" /> Tambah</Button>}
      </div>
      {(creating || editing) && (
        <form key={editing?.id ?? 'new'} onSubmit={(event) => { onSubmit(event, editing ?? undefined); setCreating(false); setEditing(null); }} className="mb-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">Judul<input required name="title" defaultValue={editing?.title} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-600">Target tanggal<input required type="date" name="targetDate" defaultValue={editing?.target_date} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Deskripsi<textarea name="description" rows={2} defaultValue={editing?.description ?? ''} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <div className="sm:col-span-2"><Button type="submit" size="sm" isLoading={busy}>Simpan</Button> <Button type="button" size="sm" variant="outline" onClick={() => { setEditing(null); setCreating(false); }}>Batal</Button></div>
        </form>
      )}
      {milestones.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {milestones.map((milestone) => (
            <article key={milestone.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="font-bold text-slate-900">{milestone.title}</h3><p className="mt-1 text-xs text-slate-500">Target {dateLabel(milestone.target_date)}</p></div>
                {milestone.is_late && <span className="rounded-full bg-rose-50 px-2 py-1 text-xs font-bold text-rose-700">Terlambat</span>}
              </div>
              {milestone.description && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">{milestone.description}</p>}
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500"><span>{milestone.progress.done}/{milestone.progress.total} tugas</span><strong>{milestone.progress.percent}%</strong></div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-blue-600" style={{ width: `${milestone.progress.percent}%` }} /></div>
              {canManage && <div className="mt-3 flex gap-2"><Button size="sm" variant="outline" onClick={() => { setCreating(false); setEditing(milestone); }}>Ubah</Button><Button size="sm" variant="outline" disabled={!milestone.can_delete} title={!milestone.can_delete ? 'Masih ada tugas aktif' : undefined} onClick={() => onDelete(milestone)}>Arsipkan</Button></div>}
            </article>
          ))}
        </div>
      ) : <EmptyState label="Belum ada milestone." />}
    </section>
  );
};

const CalendarTab: React.FC<{
  mode: 'hari' | 'minggu' | 'bulan';
  anchor: string;
  from: string;
  to: string;
  events: CalendarEvent[];
  loading: boolean;
  error: unknown;
  members: { id: string; name: string }[];
  pic: string;
  onPic: (id: string) => void;
  onMode: (mode: 'hari' | 'minggu' | 'bulan', date?: string) => void;
  onRetry: () => void;
}> = ({ mode, anchor, from, to, events, loading, error, members, pic, onPic, onMode, onRetry }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-bold text-slate-900">Kalender kerja</h2><p className="text-sm text-slate-500">{dateLabel(from)}{to !== from ? ` – ${dateLabel(to)}` : ''}</p></div>
      <div className="flex flex-wrap gap-2">
        <select value={mode} onChange={(e) => onMode(e.target.value as typeof mode)} aria-label="Tampilan kalender" className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="hari">Harian</option><option value="minggu">Mingguan</option><option value="bulan">Bulanan</option></select>
        <input type="date" value={anchor} onChange={(e) => onMode(mode, e.target.value)} aria-label="Tanggal kalender" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
        <button type="button" onClick={() => onMode(mode, shiftCalendar(anchor, mode, -1))} aria-label="Periode sebelumnya" className="rounded-lg border border-slate-200 p-2"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" onClick={() => onMode(mode, shiftCalendar(anchor, mode, 1))} aria-label="Periode berikutnya" className="rounded-lg border border-slate-200 p-2"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
    <div className="mt-4 max-w-xs"><select value={pic} onChange={(e) => onPic(e.target.value)} aria-label="Filter PIC kalender" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="">Semua PIC</option>{members.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></div>
    {loading ? <LoadingState label="Memuat kalender..." /> : error ? <ErrorState error={error} onRetry={onRetry} /> : events.length ? (
      <ul className="mt-4 divide-y divide-slate-100">
        {events.map((event) => <li key={`${event.type}-${event.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-blue-700" /><span><strong className="block text-sm text-slate-900">{event.title}</strong><span className="text-xs text-slate-500">{event.type === 'TASK' ? `Tugas · ${event.pic?.name ?? ''} · ${event.status ? statusLabel[event.status] : ''}` : 'Milestone'}</span></span></span>
          <span className="text-sm font-semibold text-slate-700">{dateLabel(event.date)}{event.is_late && <span className="ml-2 text-xs text-rose-700">Terlambat</span>}</span>
        </li>)}
      </ul>
    ) : <EmptyState label="Tidak ada tenggat atau milestone pada rentang ini." />}
  </section>
);

const LinksTab: React.FC<{
  data?: import('../../types/workspace').WorkLinksResponse;
  loading: boolean;
  error: unknown;
  canManage: boolean;
  onRetry: () => void;
  onCreateGroup: (name: string, policy: EditPolicy) => void;
  onUpdateGroup: (id: string, patch: { name?: string; editPolicy?: EditPolicy }) => void;
  onDeleteGroup: (id: string) => void;
  onCreateLink: (input: LinkInput) => void;
  onUpdateLink: (id: string, patch: Partial<LinkInput>) => void;
  onDeleteLink: (id: string) => void;
}> = ({ data, loading, error, canManage, onRetry, onCreateGroup, onUpdateGroup, onDeleteGroup, onCreateLink, onUpdateLink, onDeleteLink }) => {
  const [groupName, setGroupName] = useState('');
  const [groupPolicy, setGroupPolicy] = useState<EditPolicy>('KOORDINATOR');
  const [editingGroup, setEditingGroup] = useState<string | null>(null);
  const [linkDraft, setLinkDraft] = useState<Partial<LinkInput> & { id?: string }>({});
  const canAdd = canManage || !!data?.groups.some((group) => group.edit_policy === 'SEMUA_ANGGOTA');
  const startLink = (link?: { id: string; title: string; url: string; description: string | null; group_id: string | null; is_pinned: boolean; edit_policy_effective: EditPolicy }) =>
    setLinkDraft(link ? { id: link.id, title: link.title, url: link.url, description: link.description ?? '', groupId: link.group_id, isPinned: link.is_pinned, editPolicy: null } : {
      title: '',
      url: '',
      description: '',
      groupId: canManage ? '' : data?.groups.find((group) => group.edit_policy === 'SEMUA_ANGGOTA')?.id ?? '',
      isPinned: false,
      editPolicy: null,
    });
  const submitLink = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input: LinkInput = {
      title: String(form.get('title') ?? '').trim(),
      url: String(form.get('url') ?? '').trim(),
      description: String(form.get('description') ?? ''),
    };
    if (canManage || !linkDraft.id) input.groupId = String(form.get('groupId') ?? '') || null;
    if (canManage) {
      input.isPinned = form.get('isPinned') === 'on';
      input.editPolicy = String(form.get('editPolicy') ?? '') ? form.get('editPolicy') as EditPolicy : null;
    }
    if (linkDraft.id) onUpdateLink(linkDraft.id, input);
    else onCreateLink(input);
    setLinkDraft({});
  };
  const linkItem = (link: NonNullable<typeof data>['pinned'][number]) => (
    <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
      <span className="min-w-0"><a href={link.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline">{link.title}<ExternalLink className="h-3 w-3" /></a>{link.description && <span className="block text-xs text-slate-500">{link.description}</span>}</span>
      {link.can_edit && <span className="flex gap-2"><Button size="sm" variant="outline" onClick={() => startLink(link)}>Ubah</Button><Button size="sm" variant="outline" onClick={() => { if (window.confirm('Arsipkan tautan ini?')) onDeleteLink(link.id); }}>Hapus</Button></span>}
    </li>
  );
  if (loading) return <LoadingState label="Memuat tautan..." />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-bold text-slate-900">Tautan kerja</h2><p className="text-sm text-slate-500">Dokumen dan layanan yang digunakan tim.</p></div>
        {canManage && <form onSubmit={(event) => { event.preventDefault(); if (groupName.trim()) onCreateGroup(groupName.trim(), groupPolicy); setGroupName(''); }} className="flex flex-wrap gap-2"><input value={groupName} onChange={(e) => setGroupName(e.target.value)} required placeholder="Nama grup baru" className="rounded-lg border border-slate-200 px-3 py-2 text-sm" /><select value={groupPolicy} onChange={(e) => setGroupPolicy(e.target.value as EditPolicy)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="KOORDINATOR">Koordinator mengedit</option><option value="SEMUA_ANGGOTA">Semua anggota mengedit</option></select><Button size="sm" type="submit">Buat grup</Button></form>}
      </div>
      {linkDraft.title !== undefined && canAdd && (
        <form onSubmit={submitLink} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-slate-600">Judul<input required name="title" value={linkDraft.title ?? ''} onChange={(e) => setLinkDraft({ ...linkDraft, title: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          <label className="text-xs font-semibold text-slate-600">URL<input required type="url" name="url" value={linkDraft.url ?? ''} onChange={(e) => setLinkDraft({ ...linkDraft, url: e.target.value })} placeholder="https://" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
          {(canManage || !linkDraft.id) && <label className="text-xs font-semibold text-slate-600">Grup<select required={!canManage && !linkDraft.id} name="groupId" value={linkDraft.groupId ?? ''} onChange={(e) => setLinkDraft({ ...linkDraft, groupId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">{canManage && <option value="">Tanpa grup</option>}{data?.groups.filter((group) => canManage || group.edit_policy === 'SEMUA_ANGGOTA').map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label>}
          {canManage && <label className="text-xs font-semibold text-slate-600">Kebijakan edit<select name="editPolicy" value={linkDraft.editPolicy ?? ''} onChange={(e) => setLinkDraft({ ...linkDraft, editPolicy: e.target.value as EditPolicy || null })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="">Ikuti grup</option><option value="KOORDINATOR">Koordinator</option><option value="SEMUA_ANGGOTA">Semua anggota</option></select></label>}
          <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Deskripsi<textarea name="description" value={linkDraft.description ?? ''} onChange={(e) => setLinkDraft({ ...linkDraft, description: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" rows={2} /></label>
          {canManage && <label className="flex items-center gap-2 text-sm text-slate-700"><input name="isPinned" type="checkbox" checked={!!linkDraft.isPinned} onChange={(e) => setLinkDraft({ ...linkDraft, isPinned: e.target.checked })} /> Pin tautan</label>}
          <div className="flex gap-2"><Button type="submit" size="sm">Simpan tautan</Button><Button type="button" size="sm" variant="outline" onClick={() => setLinkDraft({})}>Batal</Button></div>
        </form>
      )}
      {canAdd && <Button size="sm" variant="outline" onClick={() => startLink()}>Tambah tautan</Button>}
      {!!data?.pinned.length && <div><h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Disematkan</h3><ul className="space-y-2">{data.pinned.map(linkItem)}</ul></div>}
      {data?.groups.map((group) => (
        <div key={group.id} className="rounded-xl border border-slate-100 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            {editingGroup === group.id ? <form onSubmit={(event) => { event.preventDefault(); const f = new FormData(event.currentTarget); onUpdateGroup(group.id, { name: String(f.get('name')), editPolicy: f.get('editPolicy') as EditPolicy }); setEditingGroup(null); }} className="flex flex-wrap gap-2"><input name="name" defaultValue={group.name} required className="rounded-lg border border-slate-200 px-3 py-2 text-sm" /><select name="editPolicy" defaultValue={group.edit_policy} className="rounded-lg border border-slate-200 px-3 py-2 text-sm"><option value="KOORDINATOR">Koordinator mengedit</option><option value="SEMUA_ANGGOTA">Semua anggota mengedit</option></select><Button size="sm">Simpan</Button><Button type="button" size="sm" variant="outline" onClick={() => setEditingGroup(null)}>Batal</Button></form> : <h3 className="font-bold text-slate-900">{group.name}</h3>}
            {group.can_edit && editingGroup !== group.id && <span className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setEditingGroup(group.id)}>Ubah grup</Button><Button size="sm" variant="outline" onClick={() => { if (window.confirm('Arsipkan grup ini? Tautan di dalamnya tetap tersimpan tanpa grup.')) onDeleteGroup(group.id); }}>Hapus grup</Button></span>}
          </div>
          {group.links.length ? <ul className="space-y-2">{group.links.map(linkItem)}</ul> : <p className="text-xs text-slate-400">Belum ada tautan pada grup ini.</p>}
        </div>
      ))}
      {!!data?.ungrouped.length && <div><h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">Tanpa grup</h3><ul className="space-y-2">{data.ungrouped.map(linkItem)}</ul></div>}
      {!data?.groups.length && !data?.ungrouped.length && <EmptyState label="Belum ada tautan kerja." />}
    </section>
  );
};
