import React, { useState } from 'react';
import { CheckCircle2, Circle, CircleDot, Pencil } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { Milestone } from '../../../types/workspace';
import { AddButton, ProgressLine, SoftDialog, dateLabel, softInput } from './ui';

export type MilestoneInputValues = { title: string; description: string; targetDate: string };

function stateOf(m: Milestone) {
  if (m.progress.total === 0) return { label: 'Belum ada to-do', icon: Circle, color: 'text-slate-300' };
  if (m.progress.percent === 100) return { label: 'Selesai', icon: CheckCircle2, color: 'text-emerald-600' };
  if (m.progress.done > 0) return { label: 'Berjalan', icon: CircleDot, color: 'text-[#0b2447]' };
  return { label: 'Belum mulai', icon: Circle, color: 'text-slate-400' };
}

/** Panel Milestone: garis waktu vertikal dengan status, persentase, dan bilah progres. */
export const MilestonePanel: React.FC<{
  milestones: Milestone[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  canManage: boolean;
  busy: boolean;
  subtitle: string;
  onSave: (values: MilestoneInputValues, milestone?: Milestone) => Promise<boolean>;
  onDelete: (milestone: Milestone) => Promise<boolean>;
}> = ({ milestones, loading, error, onRetry, canManage, busy, subtitle, onSave, onDelete }) => {
  const [editing, setEditing] = useState<Milestone | null | undefined>(undefined);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const ok = await onSave({
      title: String(form.get('title') ?? '').trim(),
      description: String(form.get('description') ?? ''),
      targetDate: String(form.get('targetDate') ?? ''),
    }, editing ?? undefined);
    if (ok) setEditing(undefined);
  };

  return (
    <section id="milestone" aria-labelledby="milestone-title" className="flex min-w-0 scroll-mt-6 flex-col rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="milestone-title" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Milestone tim</h2>
          <p className="mt-1 text-[15px] text-slate-500">{subtitle}</p>
        </div>
        {canManage && <AddButton label="Tambah milestone" onClick={() => setEditing(null)} />}
      </div>

      <div className="max-h-[720px] min-h-[200px] overflow-y-auto pr-1">
        {loading ? <LoadingState label="Memuat milestone..." /> : error ? <ErrorState error={error} onRetry={onRetry} /> : milestones.length ? (
          <ol className="relative">
            {milestones.map((milestone, index) => {
              const state = stateOf(milestone);
              const Icon = state.icon;
              const last = index === milestones.length - 1;
              const showBar = milestone.progress.percent > 0 && milestone.progress.percent < 100;
              return (
                <li key={milestone.id} className="relative flex gap-3 pb-6 last:pb-0">
                  {!last && <span aria-hidden className="absolute left-[11px] top-7 h-[calc(100%-1.25rem)] border-l-2 border-dashed border-slate-300" />}
                  <Icon className={`relative mt-0.5 h-6 w-6 shrink-0 bg-[#eef3fb] ${state.color}`} strokeWidth={2} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-[16px] font-semibold leading-snug text-[#0b2447]">{milestone.title}</p>
                        <p className={`mt-1 text-sm ${milestone.is_late ? 'font-semibold text-red-600' : 'text-slate-500'}`}>
                          {milestone.is_late ? 'Terlambat' : state.label} · {dateLabel(milestone.target_date)}
                        </p>
                      </div>
                      <span className="pt-0.5 text-[15px] font-semibold text-[#0b2447]">{milestone.progress.percent}%</span>
                      {canManage && (
                        <button type="button" onClick={() => setEditing(milestone)} aria-label={`Ubah milestone ${milestone.title}`} className="rounded-full p-1.5 text-slate-500 hover:bg-white hover:text-blue-700">
                          <Pencil className="h-[18px] w-[18px]" />
                        </button>
                      )}
                    </div>
                    {showBar && <div className="mt-3"><ProgressLine percent={milestone.progress.percent} tone="navy" /></div>}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : <EmptyState label="Belum ada milestone." className="rounded-3xl bg-white/60" />}
      </div>

      {editing !== undefined && (
        <SoftDialog title={editing ? 'Ubah milestone' : 'Tambah milestone'} onClose={() => setEditing(undefined)}>
          <form onSubmit={(e) => void submit(e)} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">Judul<input required name="title" defaultValue={editing?.title} className={`${softInput} mt-1`} /></label>
            <label className="block text-sm font-medium text-slate-700">Target tanggal<input required type="date" name="targetDate" defaultValue={editing?.target_date} className={`${softInput} mt-1`} /></label>
            <label className="block text-sm font-medium text-slate-700">Deskripsi<textarea name="description" rows={3} defaultValue={editing?.description ?? ''} className={`${softInput} mt-1`} /></label>
            {editing && <p className="text-sm text-slate-500">{editing.progress.done}/{editing.progress.total} tugas selesai{editing.active_task_count ? ` · ${editing.active_task_count} tugas aktif` : ''}</p>}
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              {editing ? (
                <Button
                  type="button"
                  variant="outline"
                  className="text-rose-700"
                  disabled={!editing.can_delete || busy}
                  title={!editing.can_delete ? 'Masih ada tugas aktif' : undefined}
                  onClick={async () => { if (window.confirm(`Arsipkan milestone "${editing.title}"?`) && await onDelete(editing)) setEditing(undefined); }}
                >
                  Arsipkan
                </Button>
              ) : <span />}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setEditing(undefined)}>Batal</Button>
                <Button type="submit" isLoading={busy}>Simpan</Button>
              </div>
            </div>
          </form>
        </SoftDialog>
      )}
    </section>
  );
};
