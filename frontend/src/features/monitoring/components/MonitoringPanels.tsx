import React from 'react';
import { ChevronRight, Users } from 'lucide-react';
import { EmptyState } from '../../../components/ui/QueryState';
import type { MonitoringOverview, MonitoringTeam } from '../../../types/monitoring';

export const Progress: React.FC<{ total: number; done: number; percent: number }> = ({ total, done, percent }) => (
  <div className="min-w-32">
    <div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="text-slate-500">{done}/{total} selesai</span><strong className="font-semibold text-[#0b2447]">{percent}%</strong></div>
    <div role="progressbar" aria-label="Progres tugas" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${percent === 100 ? 'bg-emerald-500' : 'bg-blue-500'}`} style={{ width: `${percent}%` }} /></div>
  </div>
);

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');

export const UnitTable: React.FC<{ data: MonitoringOverview; onSelect: (id: string) => void }> = ({ data, onSelect }) => {
  // Di direktorat, baris tim hanya memiliki data tugas. Di Ditjen, Sekretariat
  // mengisi satu sel keterangan, tanpa angka program yang menyesatkan.
  const showPrograms = data.level !== 'TIM' && data.rows.some((row) => row.holds_programs || row.type === 'SEKRETARIAT');
  return <section className="soft-panel p-5 sm:p-7">
    <div className="mb-5"><h2 className="text-2xl font-semibold tracking-tight text-[#0b2447]">Per unit</h2><p className="mt-1 text-[15px] text-slate-500">Klik unit untuk melihat tingkat di bawahnya.</p></div>
    {!data.rows.length ? <EmptyState label="Tidak ada unit di bawah cakupan ini." className="rounded-3xl bg-white/70" /> : <div className="overflow-hidden rounded-[24px] bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-[#eaf1fc] text-sm font-semibold text-[#0b2447]/70"><tr><th className="px-5 py-3.5">Unit</th><th className="px-5 py-3.5">Progres tugas</th><th className="px-5 py-3.5">Terlambat</th>{showPrograms && <><th className="px-5 py-3.5">Program aktif</th><th className="px-5 py-3.5">Tahap overdue</th><th className="px-5 py-3.5">Serapan</th></>}<th className="px-5 py-3.5"><span className="sr-only">Detail</span></th></tr></thead>
      <tbody className="divide-y divide-slate-100/80">{data.rows.map((row) => <tr key={row.unit_id} onClick={() => row.can_drill && onSelect(row.unit_id)} className={row.can_drill ? 'group cursor-pointer transition-colors hover:bg-[#f6f9fe]' : ''}>
        <td className="px-5 py-4"><span className="flex items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef3fb] text-blue-600"><Users className="h-4 w-4" /></span><span className="font-semibold text-[#0b2447] group-hover:text-blue-700">{row.name}</span></span></td>
        <td className="px-5 py-4"><Progress {...row.task_progress} /></td>
        <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.late_tasks ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-500'}`}>{row.late_tasks}</span></td>
        {showPrograms && (row.holds_programs ? <>
          <td className="px-5 py-4 font-medium text-slate-700">{row.programs_active}</td>
          <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.overdue_stages ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-500'}`}>{row.overdue_stages}</span></td>
          <td className="px-5 py-4"><span className="font-semibold text-emerald-700">{row.serapan_percent?.toLocaleString('id-ID')}%</span></td>
        </> : <td colSpan={3} className="px-5 py-4 text-sm text-slate-400">Tidak memegang program</td>)}
        <td className="px-5 py-4 text-right">{row.can_drill && <button type="button" onClick={(event) => { event.stopPropagation(); onSelect(row.unit_id); }} aria-label={`Buka ${row.name}`} className="inline-flex items-center gap-1 rounded-full bg-[#eef3fb] px-3.5 py-1.5 text-sm font-semibold text-[#0b2447] transition hover:bg-[#e3eefd]">Buka<ChevronRight className="h-4 w-4" /></button>}</td>
      </tr>)}</tbody>
    </table></div></div>}
  </section>;
};

export const TeamPanel: React.FC<{ data: MonitoringTeam }> = ({ data }) => <section className="soft-panel p-5 sm:p-7">
  <h2 className="text-2xl font-semibold tracking-tight text-[#0b2447]">Tugas per PIC</h2>
  {!data.by_pic.length ? <EmptyState label="Belum ada tugas bertenggat pada bulan ini." className="mt-4 rounded-3xl bg-white/70" /> : <ul className="mt-4 space-y-2">{data.by_pic.map((item) => <li key={item.user.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
    <span className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d8e7fd] text-sm font-semibold text-[#0b2447]">{initials(item.user.name)}</span><span><p className="text-[15px] font-semibold text-[#0b2447]">{item.user.name}</p><p className="text-sm text-slate-500">{item.total} tugas · {item.done} selesai</p></span></span>
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.state === 'LATE' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.late ? `${item.late} terlambat` : 'Sesuai jadwal'}</span>
  </li>)}</ul>}
  <h3 className="mt-7 text-lg font-semibold text-[#0b2447]">Progres milestone</h3>
  {!data.milestones.length ? <EmptyState label="Tidak ada target milestone pada bulan ini." className="mt-3 rounded-3xl bg-white/70" /> : <ul className="mt-3 space-y-2">{data.milestones.map((item) => <li key={item.id} className="rounded-2xl bg-white px-4 py-3">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold text-[#0b2447]">{item.title}</span><span className={item.is_late ? 'rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700' : 'text-xs text-slate-500'}>{new Date(`${item.target_date}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}{item.is_late && ' · Lewat target'}</span></div><Progress {...item.progress} />
  </li>)}</ul>}
</section>;
