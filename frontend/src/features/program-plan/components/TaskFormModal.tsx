import React, { useMemo, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import type { UserRef } from '../../../types/common';
import type {
  PlanAssignees,
  ProgramTask,
  ProgramTaskField,
  ProgramTaskInput,
  ProgramTaskPatch,
  ProgramTaskPriority,
  ProgramTaskStatus,
} from '../../../types/programPlan';
import { PRIORITY_LABEL, PlanDialog, STATUS_LABEL, inputClass, labelClass } from './planShared';

const ALL_FIELDS: ProgramTaskField[] = ['title', 'description', 'status', 'priority', 'startDate', 'dueDate', 'assignedUnitId', 'picUserId', 'subMilestoneId'];

/** Calon PIC: anggota unit terpilih, atau semua anggota direktorat & sub-unitnya bila unit kosong. */
export function picOptions(assignees: PlanAssignees | undefined, unitId: string): UserRef[] {
  if (!assignees) return [];
  if (unitId) return assignees.units.find((u) => u.id === unitId)?.members ?? [];
  const seen = new Map<string, UserRef>();
  for (const person of [...(assignees.direktorat_unit?.members ?? []), ...assignees.units.flatMap((u) => u.members)]) {
    if (!seen.has(person.id)) seen.set(person.id, person);
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/**
 * Tambah atau ubah tugas. Saat mengubah, hanya field di `permissions.can_edit_fields` yang aktif dan
 * hanya field yang berubah yang dikirim (PIC tanpa hak kelola cukup mengubah status & deskripsi).
 */
export const TaskFormModal: React.FC<{
  task?: ProgramTask;
  context: string;
  assignees?: PlanAssignees;
  assigneesLoading?: boolean;
  subMilestones?: { id: string; label: string }[];
  busy: boolean;
  error?: string | null;
  onCreate?: (input: ProgramTaskInput) => void;
  onUpdate?: (patch: ProgramTaskPatch) => void;
  onClose: () => void;
}> = ({ task, context, assignees, assigneesLoading, subMilestones = [], busy, error, onCreate, onUpdate, onClose }) => {
  const editable = useMemo(() => new Set(task ? task.permissions.can_edit_fields : ALL_FIELDS), [task]);
  const can = (field: ProgramTaskField) => editable.has(field);

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<ProgramTaskStatus>(task?.status ?? 'BELUM_MULAI');
  const [priority, setPriority] = useState<ProgramTaskPriority>(task?.priority ?? 'SEDANG');
  const [startDate, setStartDate] = useState(task?.start_date ?? '');
  const [dueDate, setDueDate] = useState(task?.due_date ?? '');
  const [unitId, setUnitId] = useState(task?.assigned_unit?.id ?? '');
  const [picUserId, setPicUserId] = useState(task?.pic?.id ?? '');
  const [subMilestoneId, setSubMilestoneId] = useState(task?.sub_milestone_id ?? '');
  const [localError, setLocalError] = useState('');

  const people = picOptions(assignees, unitId);
  const currentPicMissing = Boolean(task?.pic && picUserId === task.pic.id && !people.some((p) => p.id === picUserId));

  const changeUnit = (next: string) => {
    setUnitId(next);
    // PIC harus anggota unit yang ditugaskan; kosongkan bila tidak lagi cocok.
    if (picUserId && !picOptions(assignees, next).some((p) => p.id === picUserId)) setPicUserId('');
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (startDate && dueDate && startDate > dueDate) {
      setLocalError('Tanggal mulai tidak boleh setelah tenggat.');
      return;
    }
    setLocalError('');
    const values: ProgramTaskInput & { subMilestoneId?: string } = {
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      startDate: startDate || null,
      dueDate: dueDate || null,
      assignedUnitId: unitId || null,
      picUserId: picUserId || null,
    };
    if (!task) {
      onCreate?.(values);
      return;
    }
    const original: Record<string, unknown> = {
      title: task.title, description: task.description, status: task.status, priority: task.priority,
      startDate: task.start_date, dueDate: task.due_date, assignedUnitId: task.assigned_unit?.id ?? null,
      picUserId: task.pic?.id ?? null, subMilestoneId: task.sub_milestone_id,
    };
    const next: Record<string, unknown> = { ...values, subMilestoneId };
    const patch: Record<string, unknown> = {};
    for (const field of ALL_FIELDS) {
      if (can(field) && next[field] !== original[field]) patch[field] = next[field];
    }
    if (!Object.keys(patch).length) {
      onClose();
      return;
    }
    onUpdate?.(patch as ProgramTaskPatch);
  };

  return (
    <PlanDialog
      title={task ? 'Ubah tugas' : 'Tambah tugas'}
      subtitle={context}
      busy={busy}
      error={localError || error}
      onClose={onClose}
      onSubmit={submit}
      footer={(
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Batal</Button>
          <Button type="submit" isLoading={busy}>Simpan</Button>
        </>
      )}
    >
      <label className={labelClass}>
        Judul
        <input autoFocus required maxLength={300} disabled={!can('title')} value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} />
      </label>
      <label className={labelClass}>
        Deskripsi (opsional)
        <textarea rows={3} disabled={!can('description')} value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} resize-y`} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Status
          <select disabled={!can('status')} value={status} onChange={(e) => setStatus(e.target.value as ProgramTaskStatus)} className={inputClass}>
            {(Object.keys(STATUS_LABEL) as ProgramTaskStatus[]).map((key) => <option key={key} value={key}>{STATUS_LABEL[key]}</option>)}
          </select>
        </label>
        <label className={labelClass}>
          Prioritas
          <select disabled={!can('priority')} value={priority} onChange={(e) => setPriority(e.target.value as ProgramTaskPriority)} className={inputClass}>
            {(Object.keys(PRIORITY_LABEL) as ProgramTaskPriority[]).map((key) => <option key={key} value={key}>{PRIORITY_LABEL[key]}</option>)}
          </select>
        </label>
        <label className={labelClass}>
          Tanggal mulai
          <input type="date" disabled={!can('startDate')} value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Tenggat
          <input type="date" disabled={!can('dueDate')} value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
        </label>
      </div>
      <label className={labelClass}>
        Sub-direktorat / unit (opsional)
        <select disabled={!can('assignedUnitId') || assigneesLoading} value={unitId} onChange={(e) => changeUnit(e.target.value)} className={inputClass}>
          <option value="">Tanpa unit</option>
          {task?.assigned_unit && !assignees?.units.some((u) => u.id === task.assigned_unit?.id) && (
            <option value={task.assigned_unit.id}>{task.assigned_unit.name} (tidak aktif)</option>
          )}
          {(assignees?.units ?? []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <span className="mt-1 block text-xs font-normal text-slate-500">Hanya unit di bawah direktorat pemilik program.</span>
      </label>
      <label className={labelClass}>
        PIC (opsional)
        <select disabled={!can('picUserId') || assigneesLoading} value={picUserId} onChange={(e) => setPicUserId(e.target.value)} className={inputClass}>
          <option value="">{assigneesLoading ? 'Memuat anggota...' : 'Belum ditentukan'}</option>
          {currentPicMissing && task?.pic && <option value={task.pic.id}>{task.pic.name}</option>}
          {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {!assigneesLoading && can('picUserId') && people.length === 0 && (
          <span className="mt-1 block text-xs font-normal text-amber-700">Belum ada anggota aktif pada unit ini.</span>
        )}
      </label>
      {task && can('subMilestoneId') && subMilestones.length > 1 && (
        <label className={labelClass}>
          Sub-milestone
          <select value={subMilestoneId} onChange={(e) => setSubMilestoneId(e.target.value)} className={inputClass}>
            {subMilestones.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </label>
      )}
    </PlanDialog>
  );
};
