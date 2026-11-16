import React from 'react';
import { ChevronRight } from 'lucide-react';
import { EmptyState } from '../../../components/ui/QueryState';
import type { MonitoringOverview, MonitoringTeam } from '../../../types/monitoring';

export const Progress: React.FC<{ total: number; done: number; percent: number }> = ({ total, done, percent }) => (
  <div className="min-w-32">
    <div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="text-slate-500">{done}/{total} selesai</span><strong className="text-blue-800">{percent}%</strong></div>
    <div role="progressbar" aria-label="Progres tugas" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{ width: `${percent}%` }} /></div>
  </div>
);

export const UnitTable: React.FC<{ data: MonitoringOverview; onSelect: (id: string) => void }> = ({ data, onSelect }) => {
  // Di direktorat, baris tim hanya memiliki data tugas. Di Ditjen, Sekretariat
  // mengisi satu sel keterangan, tanpa angka program yang menyesatkan.
  const showPrograms = data.level !== 'TIM' && data.rows.some((row) => row.holds_programs || row.type === 'SEKRETARIAT');
  return <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div className="border-b border-slate-100 p-5"><h2 className="font-bold text-slate-900">Per unit</h2><p className="mt-1 text-xs text-slate-500">Pilih unit untuk melihat tingkat di bawahnya.</p></div>
    {!data.rows.length ? <EmptyState label="Tidak ada unit di bawah cakupan ini." /> : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Unit</th><th className="px-5 py-3">Progres tugas</th><th className="px-5 py-3">Terlambat</th>{showPrograms && <><th className="px-5 py-3">Program aktif</th><th className="px-5 py-3">Tahap overdue</th><th className="px-5 py-3">Serapan</th></>}<th className="px-5 py-3"><span className="sr-only">Detail</span></th></tr></thead>
      <tbody className="divide-y divide-slate-100">{data.rows.map((row) => <tr key={row.unit_id} onClick={() => row.can_drill && onSelect(row.unit_id)} className={row.can_drill ? 'cursor-pointer hover:bg-blue-50/60' : ''}>
        <td className="px-5 py-4 font-semibold text-slate-800">{row.name}</td><td className="px-5 py-4"><Progress {...row.task_progress} /></td>
        <td className="px-5 py-4"><span className={`rounded-lg px-2 py-1 text-xs font-bold ${row.late_tasks ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-500'}`}>{row.late_tasks}</span></td>
        {showPrograms && (row.holds_programs ? <><td className="px-5 py-4">{row.programs_active}</td><td className="px-5 py-4">{row.overdue_stages}</td><td className="px-5 py-4 font-semibold text-blue-800">{row.serapan_percent?.toLocaleString('id-ID')}%</td></> : <td colSpan={3} className="px-5 py-4 text-xs text-slate-500">Tidak memegang program</td>)}
        <td className="px-5 py-4">{row.can_drill && <button type="button" onClick={(event) => { event.stopPropagation(); onSelect(row.unit_id); }} aria-label={`Buka ${row.name}`} className="inline-flex items-center gap-1 font-bold text-blue-700">Buka<ChevronRight className="h-4 w-4" /></button>}</td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
};

export const TeamPanel: React.FC<{ data: MonitoringTeam }> = ({ data }) => <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
  <h2 className="font-bold text-slate-900">Tugas per PIC</h2>
  {!data.by_pic.length ? <EmptyState label="Belum ada tugas bertenggat pada bulan ini." /> : <ul className="mt-4 divide-y divide-slate-100">{data.by_pic.map((item) => <li key={item.user.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
    <div><p className="text-sm font-semibold text-slate-800">{item.user.name}</p><p className="mt-1 text-xs text-slate-500">{item.total} tugas · {item.done} selesai</p></div>
    <span className={`rounded-lg px-2 py-1 text-xs font-bold ${item.state === 'LATE' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>{item.late ? `${item.late} terlambat` : 'Sesuai jadwal'}</span>
  </li>)}</ul>}
  <h3 className="mt-6 border-t border-slate-100 pt-5 text-sm font-bold text-slate-800">Progres milestone</h3>
  {!data.milestones.length ? <EmptyState label="Tidak ada target milestone pada bulan ini." /> : <ul className="mt-3 space-y-4">{data.milestones.map((item) => <li key={item.id}>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-semibold text-slate-700">{item.title}</span><span className={item.is_late ? 'font-bold text-red-700' : 'text-slate-500'}>{item.target_date}{item.is_late && ' · Lewat target'}</span></div><Progress {...item.progress} />
  </li>)}</ul>}
</section>;
