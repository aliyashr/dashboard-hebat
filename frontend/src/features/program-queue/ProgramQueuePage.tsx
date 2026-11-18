import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlarmClock, Banknote, CircleAlert, FileStack, RefreshCw } from 'lucide-react';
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

type GroupKey = 'overdue_stages' | 'due_stages' | 'proposals_need_move' | 'pencairan_need_action';
/** Ringkasan di atas halaman; klik untuk menggulir ke kelompoknya. Merah hanya untuk overdue yang > 0. */
const TILES: { group: GroupKey; target: string; label: string; icon: React.ElementType }[] = [
  { group: 'overdue_stages', target: 'queue-overdue', label: 'Tahapan overdue', icon: CircleAlert },
  { group: 'due_stages', target: 'queue-due', label: 'Tahapan jatuh tempo', icon: AlarmClock },
  { group: 'proposals_need_move', target: 'queue-proposals', label: 'Proposal perlu pindah', icon: FileStack },
  { group: 'pencairan_need_action', target: 'queue-pencairan', label: 'Pencairan perlu tindak lanjut', icon: Banknote },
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
        <div className="overflow-hidden rounded-[28px] bg-white shadow-[0_14px_40px_-28px_rgba(30,90,230,0.45)]">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <fieldset><legend className="sr-only">Periode jatuh tempo</legend>
              <div className="inline-flex rounded-full bg-[#eef3fb] p-1">{PERIODS.map((item) => (
                <button key={item.key} type="button" aria-pressed={period === item.key} onClick={() => updateFilter('period', item.key)}
                  className={`rounded-full px-4 py-2 text-sm transition ${period === item.key ? 'bg-[#0b2447] font-semibold text-white shadow-sm' : 'font-medium text-slate-600 hover:text-[#0b2447]'}`}>{item.label}</button>
              ))}</div>
            </fieldset>
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-md">
              <select aria-label="Filter program" value={programId || ''} onChange={(event) => updateFilter('program', event.target.value)} className="block min-w-0 flex-1 truncate rounded-full border border-transparent bg-[#eef3fb] px-4 py-2.5 text-sm font-medium text-slate-700 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100">
                <option value="">Semua program {code}</option>
                {data?.programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
              </select>
              <button type="button" aria-label="Muat ulang antrean" title="Muat ulang" disabled={query.isFetching} onClick={() => void query.refetch()} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#eef3fb] text-[#0b2447] transition hover:bg-blue-100 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} /></button>
            </div>
          </div>
          {groups && (
            <div className="grid grid-cols-2 border-t border-slate-100 lg:grid-cols-4">
              {TILES.filter((tile) => groups[tile.group].visible).map((tile) => {
                const Icon = tile.icon;
                const count = groups[tile.group].items.length;
                const alert = tile.group === 'overdue_stages' && count > 0;
                return (
                  <button key={tile.group} type="button" onClick={() => document.getElementById(tile.target)?.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                    className="flex items-center gap-3 border-slate-100 px-5 py-4 text-left transition hover:bg-[#f7f9fd] [&:not(:last-child)]:border-r">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${alert ? 'bg-rose-50 text-rose-600' : 'bg-[#eef3fb] text-blue-600'}`}><Icon className="h-5 w-5" /></span>
                    <span className="min-w-0">
                      <span className={`block text-2xl font-semibold tabular-nums leading-tight ${alert ? 'text-rose-600' : 'text-[#0b2447]'}`}>{loading ? '…' : count}</span>
                      <span className="block text-sm leading-snug text-slate-500">{tile.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {loading ? <LoadingState label="Menghitung antrean update..." /> : query.isError ? <div>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
          {programId && <button type="button" onClick={() => updateFilter('program', '')} className="text-sm font-bold text-blue-700">Tampilkan semua program</button>}
        </div> : groups && (
          <div className="grid gap-6">
            {groups.overdue_stages.visible && <QueueSection id="queue-overdue" title="Tahapan overdue" description="Tahap yang sudah melewati target dan belum diselesaikan." tone="red" count={groups.overdue_stages.items.length}>
              {groups.overdue_stages.items.map((item) => <QueueRow key={item.schedule_id} title={item.program_name} description={`${item.stage_no}. ${item.stage_name}${item.is_custom ? ' · Tahap custom' : ''}`} badge={`Lewat ${item.days_late} hari`} action="Update tahap" onAction={() => setSelection({ kind: 'stage', item })} />)}
            </QueueSection>}
            {groups.due_stages.visible && <QueueSection id="queue-due" title={`Tahapan jatuh tempo${period === 'week' ? ' minggu ini' : period === 'month' ? ' bulan ini' : ''}`} tone="blue" description="Tahap dengan target dalam periode yang dipilih." count={groups.due_stages.items.length}>
              {groups.due_stages.items.map((item) => <QueueRow key={item.schedule_id} title={item.program_name} description={`${item.stage_no}. ${item.stage_name}`} badge={item.days_left === 0 ? 'Jatuh tempo hari ini' : `${item.days_left} hari lagi · ${item.planned_end}`} action="Update tahap" onAction={() => setSelection({ kind: 'stage', item })} />)}
            </QueueSection>}
            {groups.proposals_need_move.visible && <QueueSection id="queue-proposals" title="Proposal perlu pindah tahap" tone="blue" description="Proposal yang tertahan lama di satu tahap. Pindahkan sekaligus dengan update massal." count={groups.proposals_need_move.items.length}>
              {groups.proposals_need_move.items.map((item) => <QueueRow key={`${item.program_id}:${item.stage_master_id}`} title={item.program_name} description={`${item.proposal_count} proposal di ${item.stage_name}`} badge={`Paling lama ${item.max_days_in_stage} hari di tahap ini`} action="Update massal" onAction={() => setSelection({ kind: 'proposals', item })} />)}
            </QueueSection>}
            {groups.pencairan_need_action.visible && <QueueSection id="queue-pencairan" title="Pencairan perlu tindak lanjut" tone="navy" description="Pencairan yang dikembalikan atau terlalu lama di satu status." count={groups.pencairan_need_action.items.length}>
              {groups.pencairan_need_action.items.map((item) => <QueueRow key={`${item.program_id}:${item.tahap}:${item.status}`} title={item.program_name} description={`${item.proposal_count} pencairan ${item.tahap === 'TAHAP_1' ? 'Tahap I (70%)' : 'Tahap II (30%)'} · ${PENCAIRAN_LABELS[item.status]}`} action="Buka pencairan" onAction={() => setSelection({ kind: 'pencairan', item })} />)}
            </QueueSection>}
            {!Object.values(groups).some((group) => group.visible) && <EmptyState label="Tidak ada kelompok antrean yang dapat Anda buka." />}
          </div>
        )}
        <p className="px-1 text-sm leading-relaxed text-slate-500">Periode hanya berlaku untuk tahapan jatuh tempo; overdue, proposal tertahan, dan pencairan selalu ditampilkan. Tahap yang belum masuk antrean diperbarui dari halaman detail program di <Link to="/program" className="font-semibold text-blue-700 hover:underline">Program &amp; Proposal</Link>.{period === 'all' && ' Maksimal 100 tahapan jatuh tempo terdekat ditampilkan.'}</p>
      </div>
      {selection && <QueueActionPanel key={`${selection.kind}:${selection.item.program_id}:${selection.kind === 'stage' ? selection.item.schedule_id : selection.kind === 'proposals' ? selection.item.stage_master_id : `${selection.item.tahap}:${selection.item.status}`}`} selection={selection} direktorat={code} notify={notify} onClose={closePanel} />}
    </AppShell>
  );
};
