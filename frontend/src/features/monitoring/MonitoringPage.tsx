import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronRight, RefreshCw } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useMonitoringOverview, useMonitoringScope, useMonitoringTeam, useMonitoringTrend } from '../../hooks/queries/monitoring';
import type { MonitoringAttentionKind } from '../../types/monitoring';
import { AttentionPanel, ATTENTION_LABELS } from './components/AttentionPanel';
import { TeamPanel, UnitTable } from './components/MonitoringPanels';
import { MonitoringTrend } from './components/MonitoringTrend';

const currentMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);

export const MonitoringPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const scope = useMonitoringScope();
  const unitId = params.get('unit') || scope.data?.root_units[0]?.id;
  const month = params.get('month') ?? currentMonth();
  const filters = { unit_id: unitId, month };
  const overview = useMonitoringOverview(filters, scope.isSuccess && !!unitId);
  const data = overview.data;
  const team = useMonitoringTeam(data?.level === 'TIM' ? data.unit.id : undefined, month);
  const trend = useMonitoringTrend(data?.unit.id, 8, !!data);
  const [attention, setAttention] = useState<MonitoringAttentionKind | null>(null);
  const select = (key: string, value: string) => {
    setAttention(null);
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  };
  const chooseUnit = (id: string) => select('unit', id);
  const selectable = scope.data;
  const canDitjen = selectable?.selectable.DITJEN;
  const refreshing = overview.isFetching || trend.isFetching || team.isFetching;
  const refresh = () => { void overview.refetch(); if (data) void trend.refetch(); if (data?.level === 'TIM') void team.refetch(); };

  return <AppShell header={{ breadcrumb: ['Monitoring'], title: data?.unit.name || 'Monitoring', description: 'Pantau progres kerja dan program dalam cakupan Anda. Akses baca saja.' }}>
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label className="w-full min-w-0 text-xs font-bold text-slate-600 sm:w-auto sm:flex-1">Cakupan
          <select aria-label="Cakupan Monitoring" value={unitId || ''} onChange={(event) => chooseUnit(event.target.value)} disabled={!scope.isSuccess} className="mt-2 block min-h-10 w-full max-w-lg rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800">
            {!selectable && <option value="">Memuat cakupan...</option>}
            {canDitjen && <optgroup label="Ditjen">{selectable.root_units.filter((unit) => unit.type === 'DITJEN').map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</optgroup>}
            {!!selectable?.selectable.DIREKTORAT.length && <optgroup label="Direktorat / Sekretariat">{selectable.selectable.DIREKTORAT.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</optgroup>}
            {!!selectable?.selectable.TIM.length && <optgroup label="Tim / unit kerja">{selectable.selectable.TIM.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</optgroup>}
            {data && ![...(selectable?.root_units || []), ...(selectable?.selectable.DIREKTORAT || []), ...(selectable?.selectable.TIM || [])].some((u) => u.id === data.unit.id) && <option value={data.unit.id}>{data.unit.name}</option>}
          </select>
        </label>
        <label className="text-xs font-bold text-slate-600">Periode tugas &amp; milestone<input aria-label="Bulan Monitoring" type="month" min="1000-01" max="9999-12" value={month} onChange={(event) => select('month', event.target.value)} className="mt-2 block min-h-10 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-800" /></label>
        <button type="button" aria-label="Muat ulang Monitoring" disabled={refreshing || !data} onClick={refresh} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-blue-700 hover:bg-blue-50 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} /></button>
      </div>
      {scope.isError ? <ErrorState error={scope.error} onRetry={() => scope.refetch()} /> : scope.isPending || overview.isPending ? <LoadingState label="Menghitung progres dan perhatian..." /> : overview.isError ? <div><ErrorState error={overview.error} onRetry={() => overview.refetch()} /><button type="button" onClick={() => { setAttention(null); setParams({}); }} className="text-sm font-bold text-blue-700">Kembali ke cakupan awal</button></div> : data && <>
        <nav aria-label="Jejak cakupan" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">{data.breadcrumb.map((unit, i) => <React.Fragment key={unit.id}>{i > 0 && <ChevronRight className="h-3 w-3" />}<button type="button" onClick={() => chooseUnit(unit.id)} aria-current={unit.id === data.unit.id ? 'location' : undefined} className={unit.id === data.unit.id ? 'font-bold text-slate-800' : 'text-blue-700 hover:underline'}>{unit.name}</button></React.Fragment>)}</nav>
        <section aria-labelledby="attention-heading"><h2 id="attention-heading" className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Perlu perhatian</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{(Object.keys(ATTENTION_LABELS) as MonitoringAttentionKind[]).filter((kind) => data.level !== 'TIM' || !['overdue_stages', 'returned_pencairan'].includes(kind)).map((kind) => <button key={kind} type="button" onClick={() => setAttention(kind)} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:border-blue-300 hover:shadow-md focus-visible:outline-blue-600">
            <div className="flex items-center justify-between"><strong className={`text-3xl ${data.attention[kind] ? 'text-red-700' : 'text-slate-800'}`}>{data.attention[kind]}</strong><AlertTriangle className={`h-5 w-5 ${data.attention[kind] ? 'text-amber-500' : 'text-slate-300'}`} /></div><p className="mt-2 text-xs font-semibold text-slate-600">{ATTENTION_LABELS[kind]}</p>
          </button>)}</div>
        </section>
        <p className="text-xs leading-relaxed text-slate-500">Tugas dihitung berdasarkan tenggat pada bulan terpilih, milestone berdasarkan tanggal target. Program aktif mencakup perumusan dan berjalan; overdue, pencairan, dan serapan menampilkan kondisi saat ini.</p>
        {(data.level !== 'TIM' || data.rows.length > 0) && <UnitTable data={data} onSelect={chooseUnit} />}
        <div className={`grid gap-5 ${data.level === 'TIM' ? 'xl:grid-cols-2' : ''}`}>
          {data.level === 'TIM' && <div>{team.isPending ? <LoadingState label="Memuat progres tim..." /> : team.isError ? <ErrorState error={team.error} onRetry={() => team.refetch()} /> : team.data ? <TeamPanel data={team.data} /> : <EmptyState label="Tidak ada data tim." />}</div>}
          <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold text-slate-900">Tren tugas per minggu</h2><p className="mt-1 text-xs text-slate-500">Delapan minggu hingga minggu ini. Seri terlambat adalah bagian tugas selesai yang melewati tenggat, mengikuti data Kerja Tim.</p>{trend.isPending ? <LoadingState /> : trend.isError ? <ErrorState error={trend.error} onRetry={() => trend.refetch()} /> : trend.data && <MonitoringTrend points={trend.data} />}</section>
        </div>
      </>}
    </div>
    {attention && data && <AttentionPanel key={`${attention}:${unitId}:${month}`} kind={attention} params={filters} onClose={() => setAttention(null)} />}
  </AppShell>;
};
