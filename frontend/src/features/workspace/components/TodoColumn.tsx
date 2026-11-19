// Kolom To-do halaman tim (gaya referensi KSTI): progres, filter status / tugas saya / milestone, checklist.
// Filter milestone tersambung dengan kolom Milestone (klik milestone = filter di sini).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pencil, Play, Plus, Trash2, User, X } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import type { UserRef } from '../../../types/common';
import type { BoardMilestone, Task, WorkTaskStatus } from '../../../types/workspace';
import { AddButton, ProgressLine, Segmented, SoftDialog, SoftPanel, dateLabel, softInput } from './ui';

type StatusFilter = 'ALL' | WorkTaskStatus;

export interface NewTodoItem {
  title: string;
  description: string;
}
/** Satu kali simpan: pengaturan bersama + satu atau beberapa to-do (judul, deskripsi). */
export interface NewTodoValues {
  milestoneId: string;
  picUserId: string;
  dueDate: string;
  items: NewTodoItem[];
}

const STATUS_CHIP: Record<WorkTaskStatus, string> = {
  BELUM_MULAI: 'bg-slate-100 text-slate-600',
  BERJALAN: 'bg-blue-50 text-blue-700',
  SELESAI: 'bg-emerald-50 text-emerald-700',
};
const STATUS_LABEL: Record<WorkTaskStatus, string> = { BELUM_MULAI: 'Belum', BERJALAN: 'Berjalan', SELESAI: 'Selesai' };

const TodoRow: React.FC<{
  task: Task;
  milestone?: BoardMilestone;
  busy: boolean;
  onOpen: (id: string) => void;
  onStatus: (task: Task, status: WorkTaskStatus) => void;
  onTake?: (task: Task) => void;
}> = ({ task, milestone, busy, onOpen, onStatus, onTake }) => {
  const done = task.status === 'SELESAI';
  const canStatus = task.permissions.can_edit_fields.includes('status');
  const chipTone = milestone?.kind === 'CUSTOM' ? 'bg-amber-100 text-amber-900' : 'bg-teal-100 text-teal-900';
  return (
    <li className="flex items-start gap-3 border-b border-slate-200/70 py-3 last:border-0">
      <button
        type="button"
        disabled={!canStatus || busy}
        onClick={() => onStatus(task, done ? 'BERJALAN' : 'SELESAI')}
        aria-label={done ? `Buka lagi ${task.title}` : `Tandai selesai ${task.title}`}
        aria-pressed={done}
        className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${done ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-300 bg-white hover:border-blue-500'} disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {done && <Check className="h-4 w-4" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1">
        <button type="button" onClick={() => onOpen(task.id)} className={`text-left text-[15px] leading-snug ${done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</button>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {milestone && <span className={`max-w-[200px] truncate rounded-md px-2 py-0.5 font-semibold ${chipTone}`} title={milestone.title}>{milestone.title}</span>}
          {!task.unit ? <span className="font-semibold text-amber-700">Belum ada tim</span> : <span className="text-slate-500">{task.pic?.name ?? 'Belum ada PIC'}</span>}
          {task.due_date && <span className={task.is_late ? 'font-semibold text-red-600' : 'text-slate-500'}>· {dateLabel(task.due_date)}</span>}
          {!done && <span className={`rounded-md px-1.5 py-0.5 font-semibold ${STATUS_CHIP[task.status]}`}>{STATUS_LABEL[task.status]}</span>}
        </div>
        {(onTake || (canStatus && task.status === 'BELUM_MULAI')) && (
          <div className="mt-2 flex gap-2">
            {canStatus && task.status === 'BELUM_MULAI' && (
              <button type="button" disabled={busy} onClick={() => onStatus(task, 'BERJALAN')} className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"><Play className="h-3 w-3" /> Mulai</button>
            )}
            {onTake && <button type="button" disabled={busy} onClick={() => onTake(task)} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50">Ambil ke tim ini</button>}
          </div>
        )}
      </div>
      <button type="button" onClick={() => onOpen(task.id)} aria-label={`Buka ${task.title}`} className="shrink-0 rounded-full p-1.5 text-slate-500 hover:bg-white hover:text-blue-700"><Pencil className="h-4 w-4" /></button>
    </li>
  );
};

/**
 * Form to-do baru. Milestone, PIC, dan deadline berlaku untuk semua to-do di form; judul dan deskripsi per to-do.
 * "Tambah to-do lain dengan pengaturan sama" menambah baris judul/deskripsi sehingga beberapa to-do dibuat sekaligus.
 */
const TodoCreateDialog: React.FC<{
  milestones: BoardMilestone[];
  defaultMilestoneId: string | null;
  picOptions: UserRef[];
  busy: boolean;
  onSave: (values: NewTodoValues) => Promise<boolean>;
  onClose: () => void;
}> = ({ milestones, defaultMilestoneId, picOptions, busy, onSave, onClose }) => {
  const open = milestones.filter((m) => m.kind === 'CUSTOM' || !m.stage_done);
  const initial = open.find((m) => m.id === defaultMilestoneId) ?? open[0];
  const [shared, setShared] = useState({ milestoneId: initial?.id ?? '', picUserId: '', dueDate: initial?.deadline ?? '' });
  const [items, setItems] = useState<NewTodoItem[]>([{ title: '', description: '' }]);
  const lastTitle = useRef<HTMLInputElement>(null);
  const chosen = milestones.find((m) => m.id === shared.milestoneId);
  const groups = useMemo(() => {
    const map = new Map<string, BoardMilestone[]>();
    for (const m of open) {
      const key = m.kind === 'CUSTOM' ? 'Milestone tim' : m.program?.name ?? 'Program';
      if (!map.has(key)) map.set(key, []);
      map.get(key)?.push(m);
    }
    return [...map.entries()];
  }, [open]);
  // Fokus ke judul baris terakhir (saat dibuka dan setiap kali baris ditambah).
  useEffect(() => { lastTitle.current?.focus(); }, [items.length]);
  const setItem = (index: number, patch: Partial<NewTodoItem>) => setItems((list) => list.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const filled = items.map((i) => ({ title: i.title.trim(), description: i.description.trim() })).filter((i) => i.title);
    if (filled.length && (await onSave({ ...shared, items: filled }))) onClose();
  };
  const many = items.length > 1;
  return (
    <SoftDialog title="To-do baru" onClose={onClose}>
      {open.length === 0 ? <p className="text-sm text-slate-600">Belum ada milestone yang terbuka. Buat milestone tim terlebih dahulu.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-3">
            {items.map((item, index) => (
              <div key={index} className={`space-y-3 ${many ? 'rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/80' : ''}`}>
                <label className="block text-sm font-medium text-slate-700">
                  <span className="flex items-center justify-between">
                    {many ? `Judul to-do ${index + 1}` : 'Judul'}
                    {many && (
                      <button type="button" onClick={() => setItems((list) => list.filter((_, i) => i !== index))} aria-label={`Hapus to-do ${index + 1}`} className="rounded-full p-1 text-slate-400 hover:bg-white hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </span>
                  <input ref={index === items.length - 1 ? lastTitle : undefined} required maxLength={200} value={item.title} onChange={(e) => setItem(index, { title: e.target.value })} className={`${softInput} mt-1`} />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Deskripsi (opsional)
                  <textarea rows={2} maxLength={2000} value={item.description} onChange={(e) => setItem(index, { description: e.target.value })} className={`${softInput} mt-1 resize-y`} />
                </label>
              </div>
            ))}
            <button type="button" onClick={() => setItems((list) => [...list, { title: '', description: '' }])} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:border-blue-300 hover:text-blue-700">
              <Plus className="h-4 w-4" /> Tambah to-do lain dengan pengaturan sama
            </button>
          </div>
          <p className="text-xs text-slate-500">Pengaturan di bawah berlaku untuk {many ? `semua ${items.length} to-do` : 'to-do ini'}.</p>
          <label className="block text-sm font-medium text-slate-700">
            Milestone
            <select required value={shared.milestoneId} onChange={(e) => { const m = milestones.find((x) => x.id === e.target.value); setShared({ ...shared, milestoneId: e.target.value, dueDate: shared.dueDate || m?.deadline || '' }); }} className={`${softInput} mt-1`}>
              {groups.map(([label, list]) => (
                <optgroup key={label} label={label}>{list.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</optgroup>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            PIC (penanggung jawab)
            <select required value={shared.picUserId} onChange={(e) => setShared({ ...shared, picUserId: e.target.value })} className={`${softInput} mt-1`}>
              <option value="">Pilih anggota tim</option>
              {picOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">Deadline<input required type="date" value={shared.dueDate} onChange={(e) => setShared({ ...shared, dueDate: e.target.value })} className={`${softInput} mt-1`} /></label>
          {chosen?.deadline && shared.dueDate > chosen.deadline && <p className="text-xs text-amber-700">Deadline melewati deadline milestone ({dateLabel(chosen.deadline)}). Tetap bisa disimpan.</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Batal</Button>
            <Button type="submit" isLoading={busy}>{many ? `Simpan ${items.length} to-do` : 'Simpan'}</Button>
          </div>
        </form>
      )}
    </SoftDialog>
  );
};

export const TodoColumn: React.FC<{
  tasks: Task[];
  milestones: BoardMilestone[];
  selectedMilestone: BoardMilestone | null;
  onSelectMilestone: (id: string | null) => void;
  myId?: string;
  picOptions: UserRef[];
  canCreate: boolean;
  busy: boolean;
  onOpen: (id: string) => void;
  onStatus: (task: Task, status: WorkTaskStatus) => void;
  onCreate: (values: NewTodoValues) => Promise<boolean>;
  onTake: (task: Task) => void;
}> = ({ tasks, milestones, selectedMilestone, onSelectMilestone, myId, picOptions, canCreate, busy, onOpen, onStatus, onCreate, onTake }) => {
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const [mine, setMine] = useState(false);
  const [creating, setCreating] = useState(false);
  const byId = useMemo(() => new Map(milestones.map((m) => [m.id, m])), [milestones]);

  // To-do tim ini; bila milestone dipilih, ikut tampilkan to-do milestone itu yang belum ada tim (bisa diambil).
  const own = tasks.filter((t) => t.own_team);
  const scoped = selectedMilestone
    ? [...own.filter((t) => t.milestone?.id === selectedMilestone.id), ...selectedMilestone.tasks.filter((t) => !t.unit && t.status !== 'SELESAI')]
    : own;
  const visible = scoped
    .filter((t) => status === 'ALL' || t.status === status)
    .filter((t) => !mine || t.pic?.id === myId || t.supporters.some((s) => s.id === myId))
    .sort((a, b) => Number(a.status === 'SELESAI') - Number(b.status === 'SELESAI') || (a.due_date ?? '9999').localeCompare(b.due_date ?? '9999'));
  const done = scoped.filter((t) => t.status === 'SELESAI').length;
  const percent = scoped.length ? Math.round((done * 100) / scoped.length) : 0;
  const otherTeams = selectedMilestone ? selectedMilestone.tasks.filter((t) => t.unit && !t.own_team).length : 0;

  return (
    <SoftPanel
      id="todo"
      title="To-do"
      subtitle={`${done} dari ${scoped.length} selesai`}
      action={canCreate ? <AddButton label="Tambah to-do" onClick={() => setCreating(true)} /> : undefined}
    >
      <div className="mb-4 flex items-center gap-3"><div className="flex-1"><ProgressLine percent={percent} /></div><span className="text-sm font-semibold text-slate-700">{percent}%</span></div>
      <div className="space-y-3">
        <Segmented label="Filter status to-do" value={status} onChange={setStatus} options={[{ value: 'ALL', label: 'Semua' }, { value: 'BELUM_MULAI', label: 'Belum' }, { value: 'BERJALAN', label: 'Berjalan' }, { value: 'SELESAI', label: 'Selesai' }]} />
        <div className="flex gap-2">
          <button type="button" aria-pressed={mine} onClick={() => setMine((v) => !v)} className={`flex shrink-0 items-center gap-2 rounded-2xl px-4 py-3 text-[15px] ring-1 transition ${mine ? 'bg-[#0b2447] text-white ring-[#0b2447]' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`}><User className="h-4 w-4" /> Tugas saya</button>
          <select aria-label="Filter milestone" value={selectedMilestone?.id ?? ''} onChange={(e) => onSelectMilestone(e.target.value || null)} className={`${softInput} min-w-0`}>
            <option value="">Semua milestone</option>
            {milestones.filter((m) => m.tasks.some((t) => t.own_team) || m.id === selectedMilestone?.id).map((m) => <option key={m.id} value={m.id}>{m.title}{m.program ? ` (${m.program.name})` : ''}</option>)}
          </select>
        </div>
        {selectedMilestone && (
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm ring-1 ring-blue-200">
            <span className="min-w-0 truncate text-slate-700">Milestone: <strong>{selectedMilestone.title}</strong>{otherTeams > 0 && <span className="text-slate-500"> · {otherTeams} to-do dipegang tim lain</span>}</span>
            <button type="button" onClick={() => onSelectMilestone(null)} aria-label="Hapus filter milestone" className="shrink-0 rounded-full p-1 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>
        )}
      </div>
      <div className="-mr-2 mt-3 max-h-[560px] overflow-y-auto pr-2">
        {visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">{selectedMilestone ? 'Belum ada to-do tim ini di milestone ini.' : 'Tidak ada to-do pada filter ini.'}</p>
        ) : (
          <ul>
            {visible.map((t) => (
              <TodoRow key={t.id} task={t} milestone={t.milestone ? byId.get(t.milestone.id) : undefined} busy={busy} onOpen={onOpen} onStatus={onStatus} onTake={!t.unit && t.permissions.can_assign ? onTake : undefined} />
            ))}
          </ul>
        )}
      </div>
      {creating && (
        <TodoCreateDialog milestones={milestones} defaultMilestoneId={selectedMilestone?.id ?? null} picOptions={picOptions} busy={busy} onSave={onCreate} onClose={() => setCreating(false)} />
      )}
    </SoftPanel>
  );
};
