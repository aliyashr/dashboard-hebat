import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { useAccess } from '../../../hooks/useAccess';
import { getErrorMessage } from '../../../lib/api';
import {
  useContributablePrograms,
  useCreateProgramTask,
  useCreateSubMilestone,
  usePlanAssignees,
  useProgramPlan,
} from '../../../hooks/queries/programPlan';
import type { ProgramTaskPriority, ProgramTaskStatus } from '../../../types/programPlan';
import { PRIORITY_LABEL, PlanDialog, STATUS_LABEL, inputClass, labelClass } from './planShared';
import { picOptions } from './TaskFormModal';

const NEW_SUB = '__baru__';
type TodoDraft = { title: string; description: string };

/**
 * Tambah tugas (seperti form Kerja Tim): pilih program, milestone, dan sub-milestone (atau buat sub-milestone
 * baru di tempat), lalu satu atau beberapa to-do dengan pengaturan yang sama.
 * Pengelola program boleh memilih PIC; kontributor selalu menjadi PIC tugasnya sendiri.
 */
export const ProgramTaskCreateModal: React.FC<{
  programId?: string;
  subMilestoneId?: string;
  onCreated: (message: string, subMilestoneId: string) => void;
  onClose: () => void;
}> = ({ programId: presetProgram, subMilestoneId: presetSub, onCreated, onClose }) => {
  const { access } = useAccess();
  const me = access?.user;
  const programsQuery = useContributablePrograms(!presetProgram);
  const [programId, setProgramId] = useState(presetProgram ?? '');
  const planQuery = useProgramPlan(programId || undefined);
  const plan = planQuery.data;
  const assigneesQuery = usePlanAssignees(programId || undefined);
  const createSub = useCreateSubMilestone();
  const createTask = useCreateProgramTask();

  const [milestoneId, setMilestoneId] = useState('');
  const [subId, setSubId] = useState(presetSub ?? '');
  const [newSubTitle, setNewSubTitle] = useState('');
  const [todos, setTodos] = useState<TodoDraft[]>([{ title: '', description: '' }]);
  const [picUserId, setPicUserId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [priority, setPriority] = useState<ProgramTaskPriority>('SEDANG');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<ProgramTaskStatus>('BELUM_MULAI');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canManage = Boolean(plan?.capabilities.can_manage);
  const milestones = plan?.milestones ?? [];
  const milestone = milestones.find((m) => m.id === milestoneId);

  // Sub-milestone awal (dari tombol "+" di baris sub-milestone): pilih milestone induknya.
  useEffect(() => {
    if (!plan || milestoneId) return;
    const owner = presetSub ? plan.milestones.find((m) => m.sub_milestones.some((s) => s.id === presetSub)) : undefined;
    if (owner) setMilestoneId(owner.id);
    else if (plan.milestones.length === 1) setMilestoneId(plan.milestones[0].id);
  }, [plan, presetSub, milestoneId]);

  // Kontributor: PIC = dirinya; unit hanya unit tempat ia menjadi anggota.
  const units = useMemo(() => {
    const all = assigneesQuery.data?.units ?? [];
    return canManage ? all : all.filter((u) => u.members.some((p) => p.id === me?.id));
  }, [assigneesQuery.data, canManage, me?.id]);
  const people = canManage ? picOptions(assigneesQuery.data, unitId) : [];

  const changeProgram = (next: string) => {
    setProgramId(next); setMilestoneId(''); setSubId(''); setUnitId(''); setPicUserId('');
  };
  const changeUnit = (next: string) => {
    setUnitId(next);
    if (picUserId && !picOptions(assigneesQuery.data, next).some((p) => p.id === picUserId)) setPicUserId('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!programId || !milestoneId) return setError('Pilih program dan milestone.');
    if (!subId) return setError('Pilih sub-milestone atau buat sub-milestone baru.');
    if (subId === NEW_SUB && !newSubTitle.trim()) return setError('Isi judul sub-milestone baru.');
    if (startDate && dueDate && startDate > dueDate) return setError('Tanggal mulai tidak boleh setelah tenggat.');
    const rows = todos.filter((t) => t.title.trim());
    if (!rows.length) return setError('Isi judul tugas.');

    setBusy(true);
    let targetSub = subId;
    let created = 0;
    try {
      if (subId === NEW_SUB) {
        const sub = await createSub.mutateAsync({ milestoneId, input: { title: newSubTitle.trim() } });
        targetSub = sub.id;
        setSubId(sub.id); // bila tugas gagal, jangan membuat sub-milestone dua kali saat mencoba lagi
        setNewSubTitle('');
      }
      for (const todo of rows) {
        await createTask.mutateAsync({
          subMilestoneId: targetSub,
          input: {
            title: todo.title.trim(),
            description: todo.description.trim() || null,
            status, priority,
            startDate: startDate || null,
            dueDate: dueDate || null,
            assignedUnitId: unitId || null,
            ...(canManage ? { picUserId: picUserId || null } : {}),
          },
        });
        created += 1;
      }
      onCreated(created > 1 ? `${created} tugas dibuat.` : 'Tugas dibuat.', targetSub);
      onClose();
    } catch (err) {
      // Hapus to-do yang sudah tersimpan dari form agar tidak tersimpan dua kali.
      if (created) setTodos(rows.slice(created));
      setError(`${created ? `${created} tugas tersimpan. ` : ''}${getErrorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const contextLabel = presetProgram && plan ? plan.program.name : 'Tugas masuk ke satu sub-milestone program.';

  return (
    <PlanDialog
      title="Tambah tugas"
      subtitle={contextLabel}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={(e) => void submit(e)}
      footer={(
        <>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Batal</Button>
          <Button type="submit" isLoading={busy}>Simpan</Button>
        </>
      )}
    >
      {!presetProgram && (
        <label className={labelClass}>
          Program
          <select required value={programId} onChange={(e) => changeProgram(e.target.value)} className={inputClass} disabled={programsQuery.isLoading}>
            <option value="">{programsQuery.isLoading ? 'Memuat program...' : 'Pilih program'}</option>
            {(programsQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.direktorat} {p.tahun_anggaran})</option>)}
          </select>
        </label>
      )}

      {programId && planQuery.isLoading && <p className="text-sm text-slate-500">Memuat milestone...</p>}
      {programId && plan && milestones.length === 0 && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Program ini belum punya milestone. Minta pengelola program menambahkan milestone terlebih dahulu.</p>
      )}

      {milestones.length > 0 && (
        <>
          <label className={labelClass}>
            Milestone
            <select required value={milestoneId} onChange={(e) => { setMilestoneId(e.target.value); setSubId(''); }} className={inputClass}>
              <option value="">Pilih milestone</option>
              {milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
            </select>
          </label>
          <label className={labelClass}>
            Sub-milestone
            <select required value={subId} disabled={!milestone} onChange={(e) => setSubId(e.target.value)} className={inputClass}>
              <option value="">{milestone ? 'Pilih sub-milestone' : 'Pilih milestone dulu'}</option>
              {(milestone?.sub_milestones ?? []).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              {milestone && <option value={NEW_SUB}>+ Buat sub-milestone baru</option>}
            </select>
          </label>
          {subId === NEW_SUB && (
            <label className={labelClass}>
              Judul sub-milestone baru
              <input autoFocus maxLength={300} value={newSubTitle} onChange={(e) => setNewSubTitle(e.target.value)} className={inputClass} />
            </label>
          )}
        </>
      )}

      {todos.map((todo, index) => (
        <div key={index} className="space-y-3">
          {index > 0 && (
            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <h3 className="text-sm font-bold text-slate-800">To-do {index + 1}</h3>
              <button type="button" onClick={() => setTodos((list) => list.filter((_, i) => i !== index))} aria-label={`Hapus to-do ${index + 1}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
          <label className={labelClass}>
            {index === 0 ? 'Judul' : 'Judul to-do'}
            <input required={index === 0} maxLength={300} value={todo.title} onChange={(e) => setTodos((list) => list.map((t, i) => (i === index ? { ...t, title: e.target.value } : t)))} className={inputClass} />
          </label>
          <label className={labelClass}>
            Deskripsi (opsional)
            <textarea rows={2} value={todo.description} onChange={(e) => setTodos((list) => list.map((t, i) => (i === index ? { ...t, description: e.target.value } : t)))} className={`${inputClass} resize-y`} />
          </label>
        </div>
      ))}
      <button type="button" onClick={() => setTodos((list) => [...list, { title: '', description: '' }])} className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700">
        <Plus className="h-4 w-4" /> Tambah to-do lain dengan pengaturan sama
      </button>

      <label className={labelClass}>
        PIC
        {canManage ? (
          <select value={picUserId} onChange={(e) => setPicUserId(e.target.value)} className={inputClass} disabled={assigneesQuery.isLoading}>
            <option value="">Belum ditentukan</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        ) : (
          <>
            <input value={me ? `${me.name} (saya)` : 'Saya'} disabled className={inputClass} />
            <span className="mt-1 block text-xs font-normal text-slate-500">Tugas yang Anda tambahkan menjadi tugas Anda sendiri.</span>
          </>
        )}
      </label>
      <label className={labelClass}>
        Subdivisi / unit (opsional)
        <select value={unitId} onChange={(e) => changeUnit(e.target.value)} className={inputClass} disabled={!programId || assigneesQuery.isLoading}>
          <option value="">Tanpa subdivisi</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}>
          Prioritas
          <select value={priority} onChange={(e) => setPriority(e.target.value as ProgramTaskPriority)} className={inputClass}>
            {(Object.keys(PRIORITY_LABEL) as ProgramTaskPriority[]).map((k) => <option key={k} value={k}>{PRIORITY_LABEL[k]}</option>)}
          </select>
        </label>
        <label className={labelClass}>
          Status
          <select value={status} onChange={(e) => setStatus(e.target.value as ProgramTaskStatus)} className={inputClass}>
            {(Object.keys(STATUS_LABEL) as ProgramTaskStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
          </select>
        </label>
        <label className={labelClass}>
          Tanggal mulai
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Tenggat
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputClass} />
        </label>
      </div>
    </PlanDialog>
  );
};
