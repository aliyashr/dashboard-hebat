import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { ErrorState, EmptyState, LoadingState } from '../../../components/ui/QueryState';
import { useProgramStages, useStageMasters } from '../../../hooks/queries';
import { useInvalidateProgramQueue } from '../../../hooks/queries/programQueue';
import { useAccess } from '../../../hooks/useAccess';
import { getErrorMessage } from '../../../lib/api';
import { todayISO } from '../../../lib/format';
import { bulkUpdateProposalStage, updatePencairan } from '../../../services/admin';
import { StageUpdatePanel, useProgramStageActions, ProposalBulkStageBar, PencairanForm, type Notify } from '../../program-forms';
import type { Direktorat } from '../../../types/access';
import type { StatusPencairan } from '../../../types/api';
import type { PencairanActionItem, ProposalMoveItem, StageItem } from '../../../types/programQueue';
import { useQueueProposals } from '../hooks/useQueueForms';

export type QueueSelection = { kind: 'stage'; item: StageItem } | { kind: 'proposals'; item: ProposalMoveItem } | { kind: 'pencairan'; item: PencairanActionItem };

const StageForm: React.FC<{ item: StageItem; notify: Notify }> = ({ item, notify }) => {
  const query = useProgramStages(item.program_id);
  const actions = useProgramStageActions(item.program_id, notify, () => {});
  const stage = query.data?.find((row) => row.schedule_id === item.schedule_id);
  if (query.isLoading) return <LoadingState label="Memuat tahap..." />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (!stage) return <EmptyState label="Tahap ini sudah tidak tersedia." />;
  return <StageUpdatePanel stage={stage} today={todayISO()} actions={actions} />;
};

const ProposalForm: React.FC<{ item: ProposalMoveItem; notify: Notify }> = ({ item, notify }) => {
  const stages = useStageMasters('PROPOSAL');
  const details = useQueueProposals(item.program_id, item.proposal_ids);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [stageId, setStageId] = useState<number | ''>('');
  const eligible = (details.data ?? []).filter((proposal) => proposal.tahap?.id === item.stage_master_id);
  const ids = eligible.map((proposal) => proposal.id);
  const selected = selectedIds.filter((id) => ids.includes(id));
  const target = stageId || stages.data?.find((stage) => stage.order > item.stage_order)?.id || stages.data?.[0]?.id || '';
  const save = useMutation({
    mutationFn: () => bulkUpdateProposalStage(selected, Number(target)),
    onSuccess: () => { setSelectedIds([]); notify('success', 'Tahap proposal terpilih berhasil diperbarui.'); },
    onError: (error) => notify('error', getErrorMessage(error)),
  });
  if (stages.isLoading || details.isLoading) return <LoadingState label="Memuat proposal..." />;
  if (stages.isError || details.isError) return <ErrorState error={stages.error || details.error} onRetry={() => { void stages.refetch(); void details.refetch(); }} />;
  if (!ids.length) return <EmptyState label="Proposal pada kelompok ini sudah berpindah tahap atau diarsipkan." />;
  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-slate-600">{ids.length} proposal di tahap <strong>{item.stage_name}</strong>. Pilih proposal yang akan dipindahkan.</p>
      <ProposalBulkStageBar selectedCount={selected.length} allSelected={selected.length === ids.length} hasProposals={!!ids.length}
        onToggleAll={() => setSelectedIds(selected.length === ids.length ? [] : ids)} onDelete={() => {}} canDelete={false}
        stages={stages.data ?? []} stageId={target} onStageChange={setStageId} busy={save.isPending} saving={save.isPending}
        onApply={() => { if (selected.length && target) save.mutate(); }} />
      <div className="max-h-80 space-y-2 overflow-y-auto">
        {eligible.map((proposal) => (
          <label key={proposal.id} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
            <input type="checkbox" className="mt-1 rounded text-blue-600" checked={selected.includes(proposal.id)} disabled={save.isPending}
              onChange={() => setSelectedIds((current) => current.includes(proposal.id) ? current.filter((id) => id !== proposal.id) : [...current, proposal.id])} />
            <span><span className="block font-semibold text-slate-900">{proposal.judul_proposal}</span><span className="text-xs text-slate-500">{proposal.peneliti_ketua}</span></span>
          </label>
        ))}
      </div>
    </div>
  );
};

const PencairanPanel: React.FC<{ item: PencairanActionItem; notify: Notify }> = ({ item, notify }) => {
  const details = useQueueProposals(item.program_id, item.proposals.map((proposal) => proposal.id));
  const save = useMutation({
    mutationFn: ({ proposalId, status }: { proposalId: string; status: StatusPencairan }) => updatePencairan(proposalId, item.tahap, status),
    onSuccess: () => notify('success', 'Status pencairan berhasil diperbarui.'),
    onError: (error) => notify('error', getErrorMessage(error)),
  });
  if (details.isLoading) return <LoadingState label="Memuat pencairan..." />;
  if (details.isError) return <ErrorState error={details.error} onRetry={() => details.refetch()} />;
  return <div className="space-y-3">{details.data?.map((proposal) => (
    <div key={proposal.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-bold text-slate-900">{proposal.judul_proposal}</p>
      <p className="text-xs text-slate-500">{proposal.peneliti_ketua}</p>
      {proposal.pencairan[item.tahap]?.catatan && <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{proposal.pencairan[item.tahap]?.catatan}</p>}
      <PencairanForm proposal={proposal} tahap={item.tahap} disabled={save.isPending} onChange={(status) => save.mutate({ proposalId: proposal.id, status })} />
    </div>
  ))}{!details.data?.length && <EmptyState label="Proposal sudah tidak tersedia." />}</div>;
};

export const QueueActionPanel: React.FC<{ selection: QueueSelection; direktorat: Direktorat; notify: Notify; onClose: () => void }> = ({ selection, direktorat, notify, onClose }) => {
  const { can } = useAccess();
  const refresh = useInvalidateProgramQueue();
  const root = useRef<HTMLElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const permission = selection.kind === 'stage' ? 'stage_update' : selection.kind === 'proposals' ? 'proposal_stage_update' : 'pencairan_update';
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    close.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab') return;
      const controls = Array.from(root.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]') ?? []);
      const first = controls[0]; const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus(); };
  }, [onClose]);
  const report: Notify = (type, message, action) => {
    notify(type, message, action);
    if (type === 'success') void refresh();
  };
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside ref={root} role="dialog" aria-modal="true" aria-labelledby="queue-panel-title" className="flex h-dvh w-full max-w-2xl flex-col border-l border-slate-200 bg-slate-50 shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 bg-white p-5">
          <div><p className="text-xs font-bold uppercase tracking-wider text-blue-700">{direktorat} · {selection.kind === 'stage' ? 'Update tahap' : selection.kind === 'proposals' ? 'Update massal proposal' : 'Pencairan'}</p>
            <h2 id="queue-panel-title" className="mt-2 text-lg font-extrabold text-slate-900">{selection.item.program_name}</h2>
            {selection.kind === 'stage' && <p className="mt-1 text-sm text-slate-500">Tahap {selection.item.stage_no}: {selection.item.stage_name}</p>}
          </div>
          <button ref={close} type="button" aria-label="Tutup panel update" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {!can(permission, direktorat) ? <p role="alert" className="text-sm text-red-700">Anda tidak memiliki izin untuk tindakan ini.</p>
            : selection.kind === 'stage' ? <StageForm item={selection.item} notify={report} />
            : selection.kind === 'proposals' ? <ProposalForm item={selection.item} notify={report} />
            : <PencairanPanel item={selection.item} notify={report} />}
        </div>
      </aside>
    </div>
  );
};
