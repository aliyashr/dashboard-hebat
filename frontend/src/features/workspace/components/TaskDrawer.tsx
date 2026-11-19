// Panel samping detail / ubah to-do. Dipakai halaman tim dan Beranda.
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import { getErrorMessage } from '../../../lib/api';
import { useArchiveTask, usePicOptions, useTask, useUpdateTaskWithSync } from '../../../hooks/queries/workspace';
import type { BoardMilestone, StageCompletionOffer, TaskDetail, TaskEditableField, TaskPatch, WorkTaskStatus } from '../../../types/workspace';
import { KIND_LABEL } from './MilestoneCard';
import { SideDrawer, dateLabel, softInput } from './ui';

export const STATUS_LABEL: Record<WorkTaskStatus, string> = { BELUM_MULAI: 'Belum', BERJALAN: 'Berjalan', SELESAI: 'Selesai' };

const TaskEditor: React.FC<{
  task: TaskDetail;
  customMilestones: Pick<BoardMilestone, 'id' | 'title'>[];
  busy: boolean;
  onSave: (patch: TaskPatch) => void;
  onCancel: () => void;
}> = ({ task, customMilestones, busy, onSave, onCancel }) => {
  const pickers = usePicOptions(task.unit_id);
  const members = pickers.data ?? [];
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? '');
  const [picUserId, setPicUserId] = useState(task.pic?.id ?? '');
  const [supporterUserIds, setSupporterUserIds] = useState(task.supporters.map((p) => p.id));
  const [dueDate, setDueDate] = useState(task.due_date ?? '');
  const [milestoneId, setMilestoneId] = useState(task.milestone?.id ?? '');
  const allowed = task.permissions.can_edit_fields;
  const editable = (field: TaskEditableField) => allowed.includes(field);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const patch: TaskPatch = {};
    if (editable('title') && title.trim() !== task.title) patch.title = title.trim();
    if (editable('description') && description !== (task.description ?? '')) patch.description = description;
    if (editable('picUserId') && picUserId && picUserId !== task.pic?.id) patch.picUserId = picUserId;
    if (editable('supporterUserIds')) patch.supporterUserIds = supporterUserIds;
    if (editable('dueDate') && dueDate && dueDate !== task.due_date) patch.dueDate = dueDate;
    if (editable('milestoneId') && milestoneId && milestoneId !== task.milestone?.id) patch.milestoneId = milestoneId;
    onSave(patch);
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <h3 className="text-lg font-semibold text-[#0b2447]">Ubah to-do</h3>
      {editable('title') && <label className="block text-sm font-medium text-slate-700">Judul<input required value={title} onChange={(e) => setTitle(e.target.value)} className={`${softInput} mt-1`} /></label>}
      {editable('description') && <label className="block text-sm font-medium text-slate-700">Deskripsi<textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className={`${softInput} mt-1 resize-y`} /></label>}
      {editable('picUserId') && (
        <label className="block text-sm font-medium text-slate-700">PIC
          <select required value={picUserId} onChange={(e) => setPicUserId(e.target.value)} className={`${softInput} mt-1`}>
            <option value="">Pilih PIC</option>
            {members.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      {editable('supporterUserIds') && (
        <label className="block text-sm font-medium text-slate-700">Anggota pendukung
          <select multiple value={supporterUserIds} onChange={(e) => setSupporterUserIds(Array.from(e.target.selectedOptions, (o) => o.value))} className={`${softInput} mt-1 min-h-20`}>
            {members.filter((p) => p.id !== picUserId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <span className="mt-1 block text-xs font-normal text-slate-500">Gunakan Ctrl/Cmd untuk memilih beberapa orang.</span>
        </label>
      )}
      {editable('dueDate') && (
        <label className="block text-sm font-medium text-slate-700">Deadline
          <input required type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={`${softInput} mt-1`} />
          {task.follows_stage && <span className="mt-1 block text-xs font-normal text-slate-500">Saat ini mengikuti deadline tahap. Mengisi tanggal sendiri melepas ikatan itu.</span>}
        </label>
      )}
      {editable('milestoneId') && customMilestones.length > 1 && (
        <label className="block text-sm font-medium text-slate-700">Milestone
          <select value={milestoneId} onChange={(e) => setMilestoneId(e.target.value)} className={`${softInput} mt-1`}>
            {customMilestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </label>
      )}
      <div className="flex gap-2 pt-1">
        <Button type="submit" size="sm" isLoading={busy}>Simpan</Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>Batal</Button>
      </div>
    </form>
  );
};

export const TaskDrawer: React.FC<{
  taskId: string;
  customMilestones?: Pick<BoardMilestone, 'id' | 'title'>[];
  onClose: () => void;
  onMessage: (text: string, isError?: boolean) => void;
  onStageOffer?: (offer: StageCompletionOffer) => void;
}> = ({ taskId, customMilestones = [], onClose, onMessage, onStageOffer }) => {
  const query = useTask(taskId);
  const update = useUpdateTaskWithSync();
  const archive = useArchiveTask();
  const [editing, setEditing] = useState(false);
  const task = query.data as TaskDetail | undefined;

  const save = (patch: TaskPatch) => {
    if (!Object.keys(patch).length) { setEditing(false); return; }
    update.mutate({ taskId, patch }, {
      onSuccess: (result) => {
        setEditing(false);
        onMessage(result.warnings.length ? `To-do diperbarui. ${result.warnings.join(' ')}` : 'To-do diperbarui.');
        if (result.stage_completion_offer) onStageOffer?.(result.stage_completion_offer);
      },
      onError: (error) => onMessage(getErrorMessage(error), true),
    });
  };

  let body: React.ReactNode;
  if (query.isLoading) body = <LoadingState label="Memuat to-do..." />;
  else if (query.isError) body = <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  else if (!task) body = <EmptyState label="To-do tidak ditemukan." />;
  else if (editing) body = <TaskEditor task={task} customMilestones={customMilestones} busy={update.isPending} onSave={save} onCancel={() => setEditing(false)} />;
  else {
    const canEdit = task.permissions.can_edit_fields.some((f) => f !== 'status');
    body = (
      <div className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-700">{task.milestone ? KIND_LABEL[task.milestone.kind] : 'To-do'}</p>
          <h2 className="mt-1 text-lg font-semibold text-[#0b2447]">{task.title}</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{task.description || 'Tidak ada deskripsi.'}</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-xs text-slate-500">Status</dt><dd className="font-semibold">{STATUS_LABEL[task.status]}</dd></div>
          <div><dt className="text-xs text-slate-500">Tim</dt><dd className="font-semibold">{task.unit?.name ?? 'Belum ada tim'}</dd></div>
          <div><dt className="text-xs text-slate-500">PIC</dt><dd className="font-semibold">{task.pic?.name ?? 'Belum ada PIC'}</dd></div>
          <div><dt className="text-xs text-slate-500">Deadline</dt><dd className={`font-semibold ${task.is_late ? 'text-red-600' : ''}`}>{task.due_date ? dateLabel(task.due_date) : 'Belum ditentukan'}</dd></div>
          <div className="col-span-2"><dt className="text-xs text-slate-500">Milestone</dt><dd className="font-semibold">{task.milestone?.title ?? '-'}{task.milestone?.program_name && <span className="font-normal text-slate-500"> · {task.milestone.program_name}</span>}</dd></div>
        </dl>
        {task.supporters.length > 0 && <p className="text-sm text-slate-600">Pendukung: {task.supporters.map((p) => p.name).join(', ')}</p>}
        {task.unit_id && <Link to={`/ruang-kerja/tim/${task.unit_id}`} className="inline-block text-sm font-semibold text-blue-700 hover:underline">Buka halaman tim</Link>}
        {task.permissions.can_edit_fields.includes('status') && (
          <label className="block text-sm font-medium text-slate-700">
            Ubah status
            <select value={task.status} disabled={update.isPending} onChange={(e) => save({ status: e.target.value as WorkTaskStatus })} className={`${softInput} mt-1`}>
              {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
        {(canEdit || task.permissions.can_delete) && (
          <div className="flex flex-wrap gap-2">
            {canEdit && <Button size="sm" variant="outline" onClick={() => setEditing(true)}>Ubah</Button>}
            {task.permissions.can_delete && (
              <Button size="sm" variant="outline" className="text-rose-700" onClick={() => {
                if (!window.confirm('Arsipkan to-do ini?')) return;
                archive.mutate(taskId, { onSuccess: () => { onMessage('To-do diarsipkan.'); onClose(); }, onError: (error) => onMessage(getErrorMessage(error), true) });
              }}><Trash2 className="mr-1 h-4 w-4" /> Arsipkan</Button>
            )}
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
  }
  return <SideDrawer label="Detail to-do" onClose={onClose}>{body}</SideDrawer>;
};
