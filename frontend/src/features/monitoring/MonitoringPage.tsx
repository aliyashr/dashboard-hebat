import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlarmClock, Banknote, ChevronRight, CircleAlert, Flag, RefreshCw } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useMonitoringOverview, useMonitoringScope, useMonitoringTeam, useMonitoringTrend } from '../../hooks/queries/monitoring';
import type { MonitoringAttentionKind } from '../../types/monitoring';
import { AttentionPanel, ATTENTION_LABELS } from './components/AttentionPanel';
import { TeamPanel, UnitTable } from './components/MonitoringPanels';
import { MonitoringTrend } from './components/MonitoringTrend';

/** Ubin perhatian: warna lembut per jenis (senada Beranda & Update Program). */
const ATTENTION_STYLE: Record<MonitoringAttentionKind, { icon: React.ElementType; tile: string; iconBg: string }> = {
  late_tasks: { icon: CircleAlert, tile: 'bg-rose-50', iconBg: 'bg-rose-500' },
  late_milestones: { icon: Flag, tile: 'bg-amber-50', iconBg: 'bg-amber-400' },
  overdue_stages: { icon: AlarmClock, tile: 'bg-[#e3eefd]', iconBg: 'bg-blue-500' },
  returned_pencairan: { icon: Banknote, tile: 'bg-violet-50', iconBg: 'bg-violet-500' },
};
const inputClass = 'mt-2 block w-full rounded-2xl border border-transparent bg-[#eef3fb] px-4 py-3 text-[15px] font-medium text-slate-800 focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100';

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4 rounded-[32px] bg-white p-5 shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)] sm:p-6">
        <label className="w-full min-w-0 text-sm font-medium text-slate-600 sm:w-auto sm:flex-1">Cakupan
          <select aria-label="Cakupan Monitoring" value={unitId || ''} onChange={(event) => chooseUnit(event.target.value)} disabled={!scope.isSuccess} className={`${inputClass} max-w-xl`}>
            {!selectable && <option value="">Memuat cakupan...</option>}
            {canDitjen && <optgroup label="Ditjen">{selectable.root_units.filter((unit) => unit.type === 'DITJEN').map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</optgroup>}
            {!!selectable?.selectable.DIREKTORAT.length && <optgroup label="Direktorat / Sekretariat">{selectable.selectable.DIREKTORAT.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</optgroup>}
            {!!selectable?.selectable.TIM.length && <optgroup label="Tim / unit kerja">{selectable.selectable.TIM.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</optgroup>}
            {data && ![...(selectable?.root_units || []), ...(selectable?.selectable.DIREKTORAT || []), ...(selectable?.selectable.TIM || [])].some((u) => u.id === data.unit.id) && <option value={data.unit.id}>{data.unit.name}</option>}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-600">Bulan<input aria-label="Bulan Monitoring" type="month" min="1000-01" max="9999-12" value={month} onChange={(event) => select('month', event.target.value)} className={inputClass} /></label>
        <button type="button" aria-label="Muat ulang Monitoring" disabled={refreshing || !data} onClick={refresh} className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eef3fb] text-blue-700 transition hover:bg-blue-100 disabled:opacity-50"><RefreshCw className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} /></button>
      </div>
      {scope.isError ? <ErrorState error={scope.error} onRetry={() => scope.refetch()} /> : scope.isPending || overview.isPending ? <LoadingState label="Menghitung progres dan perhatian..." /> : overview.isError ? <div><ErrorState error={overview.error} onRetry={() => overview.refetch()} /><button type="button" onClick={() => { setAttention(null); setParams({}); }} className="text-sm font-bold text-blue-700">Kembali ke cakupan awal</button></div> : data && <>
        <nav aria-label="Jejak cakupan" className="flex flex-wrap items-center gap-1.5 text-sm">{data.breadcrumb.map((unit, i) => <React.Fragment key={unit.id}>{i > 0 && <ChevronRight className="h-4 w-4 text-slate-400" />}<button type="button" onClick={() => chooseUnit(unit.id)} aria-current={unit.id === data.unit.id ? 'location' : undefined} className={`rounded-full px-3.5 py-1.5 transition ${unit.id === data.unit.id ? 'bg-[#0b2447] font-semibold text-white' : 'bg-white font-medium text-blue-700 shadow-sm hover:bg-blue-50'}`}>{unit.name}</button></React.Fragment>)}</nav>
        <section aria-labelledby="attention-heading"><h2 id="attention-heading" className="mb-4 text-2xl font-semibold tracking-tight text-[#0b2447]">Perlu perhatian</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{(Object.keys(ATTENTION_LABELS) as MonitoringAttentionKind[]).filter((kind) => data.level !== 'TIM' || !['overdue_stages', 'returned_pencairan'].includes(kind)).map((kind) => {
            const style = ATTENTION_STYLE[kind]; const Icon = style.icon; const count = data.attention[kind];
            return <button key={kind} type="button" onClick={() => setAttention(kind)} className={`flex items-center gap-4 rounded-[28px] p-5 text-left transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 ${count ? style.tile : 'bg-white shadow-sm'}`}>
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm ${count ? style.iconBg : 'bg-slate-300'}`}><Icon className="h-6 w-6" /></span>
              <span className="min-w-0"><strong className="block text-3xl font-semibold tabular-nums leading-tight text-[#0b2447]">{count}</strong><span className="block text-sm leading-snug text-slate-600">{ATTENTION_LABELS[kind]}</span><span className="mt-1 block text-xs font-semibold text-blue-700">Lihat rincian →</span></span>
            </button>;
          })}</div>
        </section>
        <p className="px-1 text-sm leading-relaxed text-slate-500">Tugas dihitung berdasarkan tenggat pada bulan terpilih, milestone berdasarkan tanggal target. Program aktif mencakup perumusan dan berjalan; overdue, pencairan, dan serapan menampilkan kondisi saat ini.</p>
        {(data.level !== 'TIM' || data.rows.length > 0) && <UnitTable data={data} onSelect={chooseUnit} />}
        <div className={`grid items-start gap-6 ${data.level === 'TIM' ? 'xl:grid-cols-2' : ''}`}>
          {data.level === 'TIM' && <div>{team.isPending ? <LoadingState label="Memuat progres tim..." /> : team.isError ? <ErrorState error={team.error} onRetry={() => team.refetch()} /> : team.data ? <TeamPanel data={team.data} /> : <EmptyState label="Tidak ada data tim." />}</div>}
          <section className="min-w-0 rounded-[32px] bg-white p-5 shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)] sm:p-7"><h2 className="text-2xl font-semibold tracking-tight text-[#0b2447]">Tren tugas per minggu</h2><p className="mt-1 text-[15px] text-slate-500">Delapan minggu hingga minggu ini. Seri terlambat adalah bagian tugas selesai yang melewati tenggat, mengikuti data Kerja Tim.</p>{trend.isPending ? <LoadingState /> : trend.isError ? <ErrorState error={trend.error} onRetry={() => trend.refetch()} /> : trend.data && <MonitoringTrend points={trend.data} />}</section>
        </div>
      </>}
    </div>
    {attention && data && <AttentionPanel key={`${attention}:${unitId}:${month}`} kind={attention} params={filters} onClose={() => setAttention(null)} />}
  </AppShell>;
};
