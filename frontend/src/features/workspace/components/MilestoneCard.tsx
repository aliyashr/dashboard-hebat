// Kartu milestone di halaman tim (redesign-milestone.md D.2b): checklist to-do, tambah to-do,
// banner konfirmasi tahap selesai, revisi deadline tahap (NCE), dan tombol cepat proposal/pencairan.
import React, { useState } from 'react';
import { AlertTriangle, CalendarClock, Check, ChevronDown, ChevronRight, CircleDot, Flag, Play, Plus, Wallet, Layers } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import type { UserRef } from '../../../types/common';
import type { BoardMilestone, Task, WorkTaskStatus } from '../../../types/workspace';
import { ProgressLine, dateLabel, softInput } from './ui';

export const KIND_LABEL: Record<BoardMilestone['kind'], string> = {
  TAHAP_PROGRAM: 'Tahap program',
  TAHAP_PROPOSAL: 'Tahap proposal',
  CUSTOM: 'Milestone tim',
};

export interface NewTaskValues {
  title: string;
  picUserId: string;
  dueDate: string;
}

export const StatusBadge: React.FC<{ milestone: BoardMilestone }> = ({ milestone }) => {
  if (milestone.stage_done) return <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">Tahap selesai</span>;
  if (milestone.is_late) return <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Terlambat {milestone.days_late} hari</span>;
  if (milestone.progress.percent >= 100) return <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">Selesai</span>;
  return null;
};

const TaskRow: React.FC<{
  task: Task;
  onOpen: (id: string) => void;
  onStatus: (task: Task, status: WorkTaskStatus) => void;
  busy: boolean;
}> = ({ task, onOpen, onStatus, busy }) => {
  const canStatus = task.permissions.can_edit_fields.includes('status');
  const done = task.status === 'SELESAI';
  return (
    <li className={`flex items-start gap-3 rounded-2xl bg-white px-3 py-2.5 ring-1 ${task.own_team === false ? 'ring-slate-100 opacity-80' : 'ring-slate-200'}`}>
      <button
        type="button"
        disabled={!canStatus || busy}
        onClick={() => onStatus(task, done ? 'BERJALAN' : 'SELESAI')}
        aria-label={done ? `Buka lagi ${task.title}` : `Tandai selesai ${task.title}`}
        aria-pressed={done}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
          done ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300 bg-white hover:border-blue-500'
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
      </button>
      <button type="button" onClick={() => onOpen(task.id)} className="min-w-0 flex-1 text-left">
        <span className={`block text-sm font-medium ${done ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</span>
        <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-slate-500">
          {!task.unit && <span className="font-semibold text-amber-700">Belum ada tim</span>}
          {task.unit && task.own_team === false && <span className="font-semibold text-slate-600">{task.unit.name}</span>}
          {task.unit && <span>{task.pic ? task.pic.name : 'Belum ada PIC'}</span>}
          {task.due_date && <span className={task.is_late ? 'font-semibold text-red-600' : ''}>{dateLabel(task.due_date)}</span>}
          {task.status === 'BERJALAN' && <span className="font-semibold text-blue-700">Berjalan</span>}
        </span>
      </button>
      {canStatus && task.status === 'BELUM_MULAI' && (
        <button type="button" disabled={busy} onClick={() => onStatus(task, 'BERJALAN')} className="flex shrink-0 items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50">
          <Play className="h-3 w-3" /> Mulai
        </button>
      )}
    </li>
  );
};

export const MilestoneCard: React.FC<{
  milestone: BoardMilestone;
  defaultOpen?: boolean;
  canCreateTask: boolean;
  picOptions: UserRef[];
  busy: boolean;
  onOpenTask: (id: string) => void;
  onTaskStatus: (task: Task, status: WorkTaskStatus) => void;
  onCreateTask: (milestone: BoardMilestone, values: NewTaskValues) => Promise<boolean>;
  onCompleteStage: (milestone: BoardMilestone) => void;
  onReviseDeadline: (milestone: BoardMilestone) => void;
  onEditCustom?: (milestone: BoardMilestone) => void;
  onUpdateProposal?: (milestone: BoardMilestone) => void;
  onUpdatePencairan?: (milestone: BoardMilestone) => void;
}> = ({ milestone, defaultOpen = false, canCreateTask, picOptions, busy, onOpenTask, onTaskStatus, onCreateTask, onCompleteStage, onReviseDeadline, onEditCustom, onUpdateProposal, onUpdatePencairan }) => {
  const [open, setOpen] = useState(defaultOpen);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<NewTaskValues>({ title: '', picUserId: '', dueDate: milestone.deadline ?? '' });
  const m = milestone;
  const fromProposal = m.progress.source === 'PROPOSAL';
  const summary = m.progress.source === 'PROPOSAL'
    ? (m.progress.proposal_total ? `${m.progress.proposal_reached} dari ${m.progress.proposal_total} proposal` : 'Belum ada proposal')
    : `${m.progress.done} dari ${m.progress.total} to-do selesai`;
  const overDeadline = draft.dueDate && m.deadline && draft.dueDate > m.deadline;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const ok = await onCreateTask(m, { ...draft, title: draft.title.trim() });
    if (ok) { setDraft({ title: '', picUserId: draft.picUserId, dueDate: m.deadline ?? '' }); setAdding(false); }
  };

  return (
    <article className={`rounded-[24px] bg-white p-4 ring-1 sm:p-5 ${m.is_late ? 'ring-red-200' : 'ring-slate-200/80'}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-start gap-3 text-left">
        <span className="mt-1 text-slate-400">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">{KIND_LABEL[m.kind]}</span>
            <StatusBadge milestone={m} />
          </span>
          <span className="mt-1 block text-base font-semibold text-[#0b2447]">{m.title}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span className="flex items-center gap-1"><Flag className="h-3 w-3" />{m.deadline ? dateLabel(m.deadline) : 'Tanpa deadline'}</span>
            <span>{summary}</span>
          </span>
        </span>
        <span className="w-24 shrink-0 pt-1 text-right">
          <span className="block text-sm font-semibold text-slate-800">{m.progress.percent}%</span>
          <span className="mt-1 block"><ProgressLine percent={m.progress.percent} tone={m.stage_done ? 'navy' : 'blue'} /></span>
        </span>
      </button>

      {open && (
        <div className="mt-4 space-y-3 pl-7">
          {m.stage_completion_offer && (
            <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <span>Semua to-do selesai. Tandai tahap <strong>{m.stage_completion_offer.stage_name}</strong> selesai per {dateLabel(m.stage_completion_offer.actual_end)}?</span>
              <Button size="sm" isLoading={busy} onClick={() => onCompleteStage(m)}>Tandai tahap selesai</Button>
            </div>
          )}
          {m.reopened_note && (
            <p className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" /> Tahap sudah selesai, tetapi masih ada to-do yang dibuka lagi. Tahap tidak dibuka ulang otomatis.
            </p>
          )}
          {fromProposal && (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <CircleDot className="h-3.5 w-3.5" /> Progres dihitung dari posisi proposal, bukan dari to-do.
            </p>
          )}

          {(m.can.revise_deadline || m.can.update_proposal || m.can.update_pencairan || (m.can.edit && onEditCustom)) && (
            <div className="flex flex-wrap gap-2">
              {m.can.revise_deadline && (
                <button type="button" onClick={() => onReviseDeadline(m)} className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">
                  <CalendarClock className="h-3.5 w-3.5" /> Revisi deadline (NCE)
                </button>
              )}
              {m.can.update_proposal && onUpdateProposal && (
                <button type="button" onClick={() => onUpdateProposal(m)} className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                  <Layers className="h-3.5 w-3.5" /> Update tahap proposal
                </button>
              )}
              {m.can.update_pencairan && onUpdatePencairan && (
                <button type="button" onClick={() => onUpdatePencairan(m)} className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                  <Wallet className="h-3.5 w-3.5" /> Update pencairan
                </button>
              )}
              {m.can.edit && onEditCustom && (
                <button type="button" onClick={() => onEditCustom(m)} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200">Ubah milestone</button>
              )}
            </div>
          )}

          {m.tasks.length > 0 ? (
            <ul className="space-y-2">
              {m.tasks.map((task) => <TaskRow key={task.id} task={task} onOpen={onOpenTask} onStatus={onTaskStatus} busy={busy} />)}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">{fromProposal ? 'Belum ada to-do koordinasi.' : 'Belum ada to-do di milestone ini.'}</p>
          )}

          {canCreateTask && (adding ? (
            <form onSubmit={submit} className="grid gap-2 rounded-2xl bg-[#eef3fb] p-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <input required autoFocus maxLength={200} placeholder="Judul to-do" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={softInput} aria-label="Judul to-do" />
              <select required value={draft.picUserId} onChange={(e) => setDraft({ ...draft, picUserId: e.target.value })} className={softInput} aria-label="PIC">
                <option value="">PIC</option>
                {picOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input required type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} className={softInput} aria-label="Deadline" />
              <div className="flex gap-2">
                <Button type="submit" size="sm" isLoading={busy}>Simpan</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setAdding(false)}>Batal</Button>
              </div>
              {overDeadline && <p className="text-xs text-amber-700 sm:col-span-4">Deadline to-do melewati deadline milestone ({dateLabel(m.deadline as string)}). Tetap bisa disimpan.</p>}
            </form>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-semibold text-blue-700 hover:bg-blue-50">
              <Plus className="h-4 w-4" /> Tambah to-do
            </button>
          ))}
        </div>
      )}
    </article>
  );
};
