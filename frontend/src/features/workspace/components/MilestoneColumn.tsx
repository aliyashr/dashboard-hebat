// Kolom Milestone halaman tim (gaya timeline vertikal seperti referensi KSTI): ikon status, persen, tanggal, bar
// progres, garis "Hari ini". Klik milestone = filter kolom To-do ke milestone itu; aksi milestone tampil saat dipilih.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CalendarClock, CheckCircle2, CircleDot, Layers, Pencil, Wallet } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import type { BoardMilestone } from '../../../types/workspace';
import { AddButton, SoftPanel, dateLabel, softInput } from './ui';

const isDone = (m: BoardMilestone) => m.stage_done || m.progress.percent >= 100;
const statusText = (m: BoardMilestone) => {
  const date = m.deadline ? dateLabel(m.deadline) : 'tanpa deadline';
  if (isDone(m)) return `Selesai · ${date}`;
  if (m.is_late) return date; // terlambat cukup ditandai warna merah
  if (m.progress.percent > 0) return `Berjalan · ${date}`;
  return `Belum mulai · ${date}`;
};
const subtitleOf = (m: BoardMilestone) =>
  m.kind === 'CUSTOM' ? 'Milestone tim' : `${m.kind === 'TAHAP_PROPOSAL' ? 'Tahap proposal' : 'Tahap program'} · ${m.program?.name ?? ''}`;

export const MilestoneColumn: React.FC<{
  milestones: BoardMilestone[];
  programs: { id: string; name: string }[];
  programFilter: string;
  onProgramFilter: (value: string) => void;
  today: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  canCreate: boolean;
  busy: boolean;
  onCreate: () => void;
  onEditCustom: (m: BoardMilestone) => void;
  onReviseDeadline: (m: BoardMilestone) => void;
  onCompleteStage: (m: BoardMilestone) => void;
  onUpdateProposal: (m: BoardMilestone) => void;
  onUpdatePencairan: (m: BoardMilestone) => void;
}> = ({ milestones, programs, programFilter, onProgramFilter, today, selectedId, onSelect, canCreate, busy, onCreate, onEditCustom, onReviseDeadline, onCompleteStage, onUpdateProposal, onUpdatePencairan }) => {
  const scroller = useRef<HTMLDivElement>(null);
  const todayMarker = useRef<HTMLLIElement>(null);
  const [showDone, setShowDone] = useState(false);
  const all = useMemo(
    () => [...milestones].sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') || a.sort_order - b.sort_order),
    [milestones],
  );
  // Milestone selesai dilipat agar fokus pada yang berjalan, terlambat, dan mendatang (yang dipilih tetap tampil).
  const doneCount = all.filter((m) => isDone(m) && !m.reopened_note).length;
  const sorted = showDone ? all : all.filter((m) => !isDone(m) || m.reopened_note || m.id === selectedId);
  const todayIndex = sorted.findIndex((m) => (m.deadline ?? '9999') > today);

  // Gulir ke garis "Hari ini" agar milestone yang relevan langsung terlihat.
  useEffect(() => {
    if (scroller.current && todayMarker.current) {
      scroller.current.scrollTop = Math.max(0, todayMarker.current.offsetTop - scroller.current.clientHeight / 2);
    }
  }, [programFilter, sorted.length, showDone]);

  const marker = (
    <li key="today" ref={todayMarker} className="flex items-center gap-2 py-2" aria-label={`Hari ini ${dateLabel(today)}`}>
      <span className="h-px flex-1 border-t-2 border-dashed border-red-500" />
      <span className="text-xs font-semibold text-red-600">Hari ini · {new Date(`${today}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}</span>
    </li>
  );

  return (
    <SoftPanel
      id="milestone"
      title="Milestone"
      subtitle="Tahap program, tahap proposal, dan milestone tim. Klik untuk memfilter to-do."
      action={canCreate ? <AddButton label="Tambah milestone tim" onClick={onCreate} /> : undefined}
    >
      <select aria-label="Filter program milestone" value={programFilter} onChange={(e) => onProgramFilter(e.target.value)} className={`${softInput} mb-4`}>
        <option value="">Semua milestone</option>
        <option value="custom">Milestone tim saja</option>
        {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>

      {doneCount > 0 && (
        <button type="button" onClick={() => setShowDone((v) => !v)} className="mb-3 text-sm font-semibold text-blue-700 hover:underline">
          {showDone ? 'Sembunyikan milestone selesai' : `Tampilkan ${doneCount} milestone selesai`}
        </button>
      )}
      <div ref={scroller} className="-mr-2 max-h-[640px] overflow-y-auto pr-2">
        {sorted.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Belum ada milestone.</p>
        ) : (
          <ol className="relative">
            {sorted.map((m, index) => {
              const done = isDone(m);
              const selected = selectedId === m.id;
              const Icon = done ? CheckCircle2 : m.is_late ? AlertCircle : CircleDot;
              const iconTone = done ? 'text-emerald-500' : m.is_late ? 'text-red-500' : 'text-slate-500';
              const canPencil = (m.kind === 'CUSTOM' && m.can.edit) || m.can.revise_deadline;
              return (
                <React.Fragment key={m.id}>
                  {index === todayIndex && marker}
                  <li className="relative pb-4 pl-8">
                    {index < sorted.length - 1 && <span aria-hidden="true" className="absolute left-[11px] top-7 h-full border-l-2 border-dashed border-slate-300" />}
                    <Icon className={`absolute left-0 top-1 h-6 w-6 bg-[#eef3fb] ${iconTone}`} />
                    <div className={`rounded-2xl px-3 py-2 transition ${selected ? 'bg-white ring-2 ring-blue-400' : 'hover:bg-white/70'}`}>
                      <div className="flex items-start gap-2">
                        <button type="button" onClick={() => onSelect(selected ? null : m.id)} aria-pressed={selected} className="min-w-0 flex-1 text-left">
                          <span className="block text-[15px] font-semibold leading-snug text-[#0b2447]">{m.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-slate-500">{subtitleOf(m)}</span>
                          <span className={`mt-0.5 block text-sm ${m.is_late ? 'font-semibold text-red-600' : 'text-slate-500'}`}>{statusText(m)}</span>
                        </button>
                        <span className="shrink-0 pt-0.5 text-[15px] font-semibold text-slate-800">{m.progress.percent}%</span>
                        {canPencil && (
                          <button
                            type="button"
                            aria-label={m.kind === 'CUSTOM' ? `Ubah ${m.title}` : `Revisi deadline ${m.title}`}
                            onClick={() => (m.kind === 'CUSTOM' ? onEditCustom(m) : onReviseDeadline(m))}
                            className="shrink-0 rounded-full p-1.5 text-slate-500 hover:bg-white hover:text-blue-700"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      {!done && m.progress.percent > 0 && (
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200/80"><div className="h-full rounded-full bg-[#0b2447]" style={{ width: `${m.progress.percent}%` }} /></div>
                      )}

                      {selected && (
                        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                          {m.stage_completion_offer && (
                            <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
                              Semua to-do selesai. Tandai tahap <strong>{m.stage_completion_offer.stage_name}</strong> selesai?
                              <Button size="sm" className="mt-2" isLoading={busy} onClick={() => onCompleteStage(m)}>Tandai tahap selesai</Button>
                            </div>
                          )}
                          {m.reopened_note && <p className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900">Tahap sudah selesai, tetapi ada to-do yang dibuka lagi. Tahap tidak dibuka ulang otomatis.</p>}
                          {m.progress.source === 'PROPOSAL' && (
                            <p className="text-xs text-slate-500">
                              Progres dari posisi proposal: {m.progress.proposal_total ? `${m.progress.proposal_reached} dari ${m.progress.proposal_total} proposal` : 'belum ada proposal'}.
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2">
                            {m.can.revise_deadline && (
                              <button type="button" onClick={() => onReviseDeadline(m)} className="flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"><CalendarClock className="h-3.5 w-3.5" /> Revisi deadline (NCE)</button>
                            )}
                            {m.can.update_proposal && (
                              <button type="button" onClick={() => onUpdateProposal(m)} className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"><Layers className="h-3.5 w-3.5" /> Update tahap proposal</button>
                            )}
                            {m.can.update_pencairan && (
                              <button type="button" onClick={() => onUpdatePencairan(m)} className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"><Wallet className="h-3.5 w-3.5" /> Update pencairan</button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                </React.Fragment>
              );
            })}
            {todayIndex === -1 && marker}
          </ol>
        )}
      </div>
    </SoftPanel>
  );
};
