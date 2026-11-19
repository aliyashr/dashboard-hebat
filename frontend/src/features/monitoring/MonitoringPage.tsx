// Monitoring khusus admin (redesign-milestone.md D.5):
//  1. Milestone lewat deadline (semua jenis): unit, tim, program, deadline, hari terlambat, progres, tautan.
//  2. Log aktivitas per unit/tim dan rentang tanggal, supaya progres tiap tim terlihat.
// Kedua daftar dibatasi tingginya dan digulir di dalam panel (kepala tabel menempel saat digulir).
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useActivity, useOverdueMilestones } from '../../hooks/queries/monitoring';
import type { MonitoringUnitFilter } from '../../types/monitoring';
import { KIND_LABEL } from '../workspace/components/MilestoneCard';
import { ProgressLine, SoftPanel, dateLabel, softInput } from '../workspace/components/ui';

/** Pilihan gabungan: "unit:<id>" (unit utama) atau "team:<id>". */
const UnitSelect: React.FC<{ filters: MonitoringUnitFilter[]; value: string; onChange: (value: string) => void }> = ({ filters, value, onChange }) => (
  <select aria-label="Filter unit atau tim" value={value} onChange={(e) => onChange(e.target.value)} className={`${softInput} w-auto min-w-[260px]`}>
    <option value="">Semua unit</option>
    {filters.map((u) => (
      <optgroup key={u.id} label={u.name}>
        <option value={`unit:${u.id}`}>Seluruh {u.direktorat_code ?? 'Setditjen'}</option>
        {u.teams.map((t) => <option key={t.id} value={`team:${t.id}`}>{t.name}</option>)}
      </optgroup>
    ))}
  </select>
);

const toParams = (value: string) => (value.startsWith('unit:') ? { unit_id: value.slice(5) } : value.startsWith('team:') ? { team_id: value.slice(5) } : {});

export const MonitoringPage: React.FC = () => {
  const [overdueUnit, setOverdueUnit] = useState('');
  const [activityUnit, setActivityUnit] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const overdue = useOverdueMilestones(toParams(overdueUnit));
  const activityParams = useMemo(() => ({ ...toParams(activityUnit), from: from || undefined, to: to || undefined, page }), [activityUnit, from, to, page]);
  const activity = useActivity(activityParams);
  const filters = overdue.data?.meta.filters ?? activity.data?.meta.filters ?? [];
  const totalPages = activity.data ? Math.max(1, Math.ceil(activity.data.meta.total / activity.data.meta.limit)) : 1;

  return (
    <AppShell header={{ breadcrumb: ['Monitoring'], title: 'Monitoring', description: 'Milestone yang lewat deadline dan log aktivitas tim. Khusus admin.' }}>
      <div className="space-y-6">
        <SoftPanel
          id="terlambat"
          title="Milestone lewat deadline"
          subtitle={overdue.data ? `${overdue.data.data.length} milestone, paling lama terlambat di atas` : undefined}
          action={<UnitSelect filters={filters} value={overdueUnit} onChange={setOverdueUnit} />}
        >
          {overdue.isLoading ? <LoadingState /> : overdue.isError ? <ErrorState error={overdue.error} onRetry={() => void overdue.refetch()} /> : !overdue.data?.data.length ? (
            <EmptyState label="Tidak ada milestone yang lewat deadline." />
          ) : (
            <div className="max-h-[520px] overflow-auto rounded-2xl bg-white ring-1 ring-slate-200/80">
              <table className="w-full min-w-[880px] text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-slate-100 bg-white text-xs font-bold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Milestone</th>
                    <th className="px-4 py-3">Unit / tim</th>
                    <th className="px-4 py-3">Program</th>
                    <th className="px-4 py-3">Deadline</th>
                    <th className="px-4 py-3 text-right">Terlambat</th>
                    <th className="px-4 py-3">Progres</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {overdue.data.data.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3"><span className="block text-[11px] font-bold uppercase tracking-wider text-blue-700">{KIND_LABEL[m.kind]}</span><span className="font-semibold text-slate-800">{m.title}</span></td>
                      <td className="px-4 py-3 text-slate-600"><span className="block">{m.unit?.name ?? '-'}</span><span className="text-xs text-slate-500">{m.teams.length ? m.teams.map((t) => t.name).join(', ') : 'Belum ada tim'}</span></td>
                      <td className="px-4 py-3 text-slate-600">{m.program?.name ?? '-'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">{m.deadline ? dateLabel(m.deadline) : '-'}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-red-600">{m.days_late} hari</td>
                      <td className="w-36 px-4 py-3"><span className="text-xs font-semibold text-slate-700">{m.progress}%</span><ProgressLine percent={m.progress} /></td>
                      <td className="px-4 py-3"><Link to={m.link} className="text-sm font-semibold text-blue-700 hover:underline">Buka</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SoftPanel>

        <SoftPanel id="aktivitas" title="Log aktivitas" subtitle="Status to-do, milestone, tahap program, tahap proposal, dan pencairan">
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <UnitSelect filters={filters} value={activityUnit} onChange={(v) => { setActivityUnit(v); setPage(1); }} />
            <label className="text-xs font-semibold text-slate-600">Dari<input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={`${softInput} mt-1 w-auto`} /></label>
            <label className="text-xs font-semibold text-slate-600">Sampai<input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={`${softInput} mt-1 w-auto`} /></label>
          </div>
          {activity.isLoading ? <LoadingState /> : activity.isError ? <ErrorState error={activity.error} onRetry={() => void activity.refetch()} /> : !activity.data?.data.length ? (
            <EmptyState label="Belum ada aktivitas pada filter ini." />
          ) : (
            <>
              <ul aria-label="Daftar aktivitas" className="max-h-[520px] divide-y divide-slate-100 overflow-y-auto rounded-2xl bg-white ring-1 ring-slate-200/80">
                {activity.data.data.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                    <span className="min-w-0 flex-1"><span className="font-semibold text-slate-800">{row.actor?.name ?? 'Sistem'}</span> <span className="text-slate-600">{row.summary}</span></span>
                    <span className="text-xs text-slate-500">{row.team?.name ?? row.direktorat ?? ''} · {new Date(row.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
                <span>{activity.data.meta.total} aktivitas</span>
                <span className="flex items-center gap-2">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-full bg-white px-3 py-1.5 ring-1 ring-slate-200 disabled:opacity-40">Sebelumnya</button>
                  <span>Halaman {page} dari {totalPages}</span>
                  <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-full bg-white px-3 py-1.5 ring-1 ring-slate-200 disabled:opacity-40">Berikutnya</button>
                </span>
              </div>
            </>
          )}
        </SoftPanel>
      </div>
    </AppShell>
  );
};
