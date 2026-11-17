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
/** Ubin ringkasan di atas halaman; klik untuk menggulir ke kelompoknya. */
const TILES: { group: GroupKey; target: string; label: string; icon: React.ElementType; tile: string; iconBg: string }[] = [
  { group: 'overdue_stages', target: 'queue-overdue', label: 'Tahapan overdue', icon: CircleAlert, tile: 'bg-rose-50', iconBg: 'bg-rose-500' },
  { group: 'due_stages', target: 'queue-due', label: 'Tahapan jatuh tempo', icon: AlarmClock, tile: 'bg-amber-50', iconBg: 'bg-amber-400' },
  { group: 'proposals_need_move', target: 'queue-proposals', label: 'Kelompok proposal perlu pindah', icon: FileStack, tile: 'bg-[#e3eefd]', iconBg: 'bg-blue-500' },
  { group: 'pencairan_need_action', target: 'queue-pencairan', label: 'Pencairan perlu tindak lanjut', icon: Banknote, tile: 'bg-violet-50', iconBg: 'bg-violet-500' },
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
        {groups && (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {TILES.filter((tile) => groups[tile.group].visible).map((tile) => {
              const Icon = tile.icon;
              const count = groups[tile.group].items.length;
              return (
                <button key={tile.group} type="button" onClick={() => document.getElementById(tile.target)?.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                  className={`flex items-center gap-4 rounded-[28px] p-5 text-left transition hover:-translate-y-0.5 ${tile.tile}`}>
                  <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${tile.iconBg}`}><Icon className="h-6 w-6" /></span>
                  <span className="min-w-0">
                    <span className="block text-3xl font-semibold tabular-nums leading-tight text-[#0b2447]">{loading ? '…' : count}</span>
                    <span className="block text-sm leading-snug text-slate-600">{tile.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <div className="flex flex-col gap-4 rounded-[32px] bg-white p-5 shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)] sm:p-6 lg:flex-row lg:items-end lg:justify-between">
          <fieldset><legend className="mb-2 text-sm font-medium text-slate-600">Periode jatuh tempo</legend>
            <div className="inline-flex rounded-2xl bg-[#eef3fb] p-1.5">{PERIODS.map((item) => (
              <button key={item.key} type="button" aria-pressed={period === item.key} onClick={() => updateFilter('period', item.key)}
                className={`rounded-xl px-5 py-2 text-[15px] transition ${period === item.key ? 'bg-[#0b2447] font-semibold text-white shadow' : 'font-medium text-slate-600 hover:bg-white'}`}>{item.label}</button>
            ))}</div>
          </fieldset>
          <div className="flex flex-1 flex-wrap items-end gap-3 lg:max-w-xl">
            <label className="block min-w-0 flex-1 text-sm font-medium text-slate-600">Program
              <select aria-label="Filter program" value={programId || ''} onChange={(event) => updateFilter('program', event.target.value)} className="mt-2 block w-full rounded-2xl border border-transparent bg-[#eef3fb] px-4 py-3 text-[15px] font-medium text-slate-800 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100">
                <option value="">Semua program {code}</option>
                {data?.programs.map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}
              </select>
            </label>
            <button type="button" aria-label="Muat ulang antrean" disabled={query.isFetching} onClick={() => void query.refetch()} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef3fb] text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"><RefreshCw className={`h-5 w-5 ${query.isFetching ? 'animate-spin' : ''}`} /></button>
          </div>
        </div>
        <p className="px-1 text-sm leading-relaxed text-slate-500">Periode hanya berlaku untuk tahapan jatuh tempo. Tahapan overdue, proposal yang tertahan, dan pencairan yang perlu perhatian selalu ditampilkan agar tidak terlewat.</p>
        {loading ? <LoadingState label="Menghitung antrean update..." /> : query.isError ? <div>
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
          {programId && <button type="button" onClick={() => updateFilter('program', '')} className="text-sm font-bold text-blue-700">Tampilkan semua program</button>}
        </div> : groups && (
          <div className="grid gap-6">
            {groups.overdue_stages.visible && <QueueSection id="queue-overdue" title="Tahapan overdue" description="Tahap yang sudah melewati target dan belum diselesaikan." tone="red" count={groups.overdue_stages.items.length}>
              {groups.overdue_stages.items.map((item) => <QueueRow key={item.schedule_id} title={item.program_name} description={`${item.stage_no}. ${item.stage_name}${item.is_custom ? ' · Tahap custom' : ''}`} badge={`Lewat ${item.days_late} hari`} action="Update tahap" onAction={() => setSelection({ kind: 'stage', item })} />)}
            </QueueSection>}
            {groups.due_stages.visible && <QueueSection id="queue-due" title={`Tahapan jatuh tempo${period === 'week' ? ' minggu ini' : period === 'month' ? ' bulan ini' : ''}`} tone="amber" description="Tahap dengan target dalam periode yang dipilih." count={groups.due_stages.items.length}>
              {groups.due_stages.items.map((item) => <QueueRow key={item.schedule_id} title={item.program_name} description={`${item.stage_no}. ${item.stage_name}`} badge={item.days_left === 0 ? 'Jatuh tempo hari ini' : `${item.days_left} hari lagi · ${item.planned_end}`} action="Update tahap" onAction={() => setSelection({ kind: 'stage', item })} />)}
            </QueueSection>}
            {groups.proposals_need_move.visible && <QueueSection id="queue-proposals" title="Proposal perlu pindah tahap" description="Proposal yang tertahan lama di satu tahap. Pindahkan sekaligus dengan update massal." count={groups.proposals_need_move.items.length}>
              {groups.proposals_need_move.items.map((item) => <QueueRow key={`${item.program_id}:${item.stage_master_id}`} title={item.program_name} description={`${item.proposal_count} proposal di ${item.stage_name}`} badge={`Paling lama ${item.max_days_in_stage} hari di tahap ini`} action="Update massal" onAction={() => setSelection({ kind: 'proposals', item })} />)}
            </QueueSection>}
            {groups.pencairan_need_action.visible && <QueueSection id="queue-pencairan" title="Pencairan perlu tindak lanjut" tone="violet" description="Pencairan yang dikembalikan atau terlalu lama di satu status." count={groups.pencairan_need_action.items.length}>
              {groups.pencairan_need_action.items.map((item) => <QueueRow key={`${item.program_id}:${item.tahap}:${item.status}`} title={item.program_name} description={`${item.proposal_count} pencairan ${item.tahap === 'TAHAP_1' ? 'Tahap I (70%)' : 'Tahap II (30%)'} · ${PENCAIRAN_LABELS[item.status]}`} action="Buka pencairan" onAction={() => setSelection({ kind: 'pencairan', item })} />)}
            </QueueSection>}
            {!Object.values(groups).some((group) => group.visible) && <EmptyState label="Tidak ada kelompok antrean yang dapat Anda buka." />}
          </div>
        )}
        <div className="rounded-[24px] bg-[#eef3fb] p-5 text-sm leading-relaxed text-slate-600">Antrean ini dihitung dari jadwal dan status pada <Link to="/program" className="font-bold text-blue-800 underline underline-offset-2">Program &amp; Proposal</Link>. Pembaruan dari kedua halaman memakai data yang sama.{period === 'all' && ' Maksimal 100 tahapan jatuh tempo terdekat ditampilkan.'}</div>
      </div>
      {selection && <QueueActionPanel key={`${selection.kind}:${selection.item.program_id}:${selection.kind === 'stage' ? selection.item.schedule_id : selection.kind === 'proposals' ? selection.item.stage_master_id : `${selection.item.tahap}:${selection.item.status}`}`} selection={selection} direktorat={code} notify={notify} onClose={closePanel} />}
    </AppShell>
  );
};
