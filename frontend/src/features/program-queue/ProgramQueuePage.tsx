import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { AdminNotification, useNotification } from '../program-forms';
import { useProgramQueue } from '../../hooks/queries/programQueue';
import { PENCAIRAN_LABELS } from '../../lib/format';
import type { Direktorat } from '../../types/access';
import type { Period } from '../../types/common';
import { QueueSection, QueueRow } from './components/QueueSection';
import { QueueActionPanel, type QueueSelection } from './components/QueueActionPanel';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'week', label: 'Minggu ini' }, { key: 'month', label: 'Bulan ini' }, { key: 'all', label: 'Semua' },
];

export const ProgramQueuePage: React.FC = () => {
  const { direktorat = '' } = useParams<{ direktorat: string }>();
  const code = direktorat.toUpperCase() as Direktorat;
  const [params, setParams] = useSearchParams();
  const requestedPeriod = params.get('period');
  const period: Period = requestedPeriod === 'month' || requestedPeriod === 'all' ? requestedPeriod : 'week';
  const programId = params.get('program') || undefined;
  const query = useProgramQueue(code, period, programId);
  const [selection, setSelection] = useState<QueueSelection | null>(null);
  useEffect(() => setSelection(null), [code, period, programId]);
  const closePanel = useCallback(() => setSelection(null), []);
  const { notification, notify, dismiss } = useNotification();
  const updateFilter = (key: string, value: string) => {
    closePanel();
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  };
  const data = query.data;
  const groups = data?.groups;
  const loading = query.isPending || query.isPlaceholderData;

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja', code, 'Update Program'],
        title: `Update Program ${code}`,
        description: 'Tahapan, proposal, dan pencairan yang perlu Anda tindak lanjuti.',
      }}
    >
      {notification && <AdminNotification notification={notification} onDismiss={dismiss} />}
      <div className="space-y-6">
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:flex-row xl:items-end xl:justify-between">
          <fieldset><legend className="mb-2 text-xs font-bold text-slate-600">Periode jatuh tempo</legend>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">{PERIODS.map((item) => (
              <button key={item.key} type="button" aria-pressed={period === item.key} onClick={() => updateFilter('period', item.key)}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${period === item.key ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-600 hover:bg-white'}`}>{item.label}</button>
            ))}</div>
          </fieldset>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block min-w-0 flex-1 text-xs font-bold text-slate-600">Program
              <select aria-label="Filter program" value={programId || ''} onChange={(event) => updateFilter('program', event.target.value)} className="mt-2 block min-h-10 w-full max-w-md rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800">
                <option value="">Semua program {code}</option>
                {data?.programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
              </select>
            </label>
            <button type="button" aria-label="Muat ulang antrean" disabled={query.isFetching} onClick={() => void query.refetch()} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-blue-700 hover:bg-blue-50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} /></button>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">Periode berlaku untuk tahapan jatuh tempo. Tahapan overdue, proposal yang tertahan, dan pencairan yang perlu perhatian tetap ditampilkan agar tidak terlewat.</p>
        {loading ? <LoadingState label="Menghitung antrean update..." /> : query.isError ? <div>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
          {programId && <button type="button" onClick={() => updateFilter('program', '')} className="text-sm font-bold text-blue-700">Tampilkan semua program</button>}
        </div> : groups && (
          <div className="grid gap-5">
            {groups.overdue_stages.visible && <QueueSection id="queue-overdue" title="Tahapan overdue" tone="red" count={groups.overdue_stages.items.length}>
              {groups.overdue_stages.items.map((item) => <QueueRow key={item.schedule_id} title={item.program_name} description={`${item.stage_no}. ${item.stage_name}${item.is_custom ? ' · Tahap custom' : ''}`} badge={`Lewat ${item.days_late} hari`} action="Update tahap" onAction={() => setSelection({ kind: 'stage', item })} />)}
            </QueueSection>}
            {groups.due_stages.visible && <QueueSection id="queue-due" title={`Tahapan jatuh tempo${period === 'week' ? ' minggu ini' : period === 'month' ? ' bulan ini' : ''}`} tone="amber" count={groups.due_stages.items.length}>
              {groups.due_stages.items.map((item) => <QueueRow key={item.schedule_id} title={item.program_name} description={`${item.stage_no}. ${item.stage_name}`} badge={item.days_left === 0 ? 'Jatuh tempo hari ini' : `${item.days_left} hari lagi · ${item.planned_end}`} action="Update tahap" onAction={() => setSelection({ kind: 'stage', item })} />)}
            </QueueSection>}
            {groups.proposals_need_move.visible && <QueueSection id="queue-proposals" title="Proposal perlu pindah tahap" count={groups.proposals_need_move.items.length}>
              {groups.proposals_need_move.items.map((item) => <QueueRow key={`${item.program_id}:${item.stage_master_id}`} title={item.program_name} description={`${item.proposal_count} proposal di ${item.stage_name}`} badge={`Paling lama ${item.max_days_in_stage} hari di tahap ini`} action="Update massal" onAction={() => setSelection({ kind: 'proposals', item })} />)}
            </QueueSection>}
            {groups.pencairan_need_action.visible && <QueueSection id="queue-pencairan" title="Pencairan perlu tindak lanjut" count={groups.pencairan_need_action.items.length}>
              {groups.pencairan_need_action.items.map((item) => <QueueRow key={`${item.program_id}:${item.tahap}:${item.status}`} title={item.program_name} description={`${item.proposal_count} pencairan ${item.tahap === 'TAHAP_1' ? 'Tahap I (70%)' : 'Tahap II (30%)'} · ${PENCAIRAN_LABELS[item.status]}`} action="Buka pencairan" onAction={() => setSelection({ kind: 'pencairan', item })} />)}
            </QueueSection>}
            {!Object.values(groups).some((group) => group.visible) && <EmptyState label="Tidak ada kelompok antrean yang dapat Anda buka." />}
          </div>
        )}
        <div className="rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-xs leading-relaxed text-slate-600">Antrean ini dihitung dari jadwal dan status pada <Link to="/program" className="font-bold text-blue-800 underline underline-offset-2">Program &amp; Proposal</Link>. Pembaruan dari kedua halaman memakai data yang sama.{period === 'all' && ' Maksimal 100 tahapan jatuh tempo terdekat ditampilkan.'}</div>
      </div>
      {selection && <QueueActionPanel key={`${selection.kind}:${selection.item.program_id}:${selection.kind === 'stage' ? selection.item.schedule_id : selection.kind === 'proposals' ? selection.item.stage_master_id : `${selection.item.tahap}:${selection.item.status}`}`} selection={selection} direktorat={code} notify={notify} onClose={closePanel} />}
    </AppShell>
  );
};
