import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChevronRight, Search } from 'lucide-react';
import { EmptyState } from '../../../components/ui/QueryState';
import type { ProgramListItem } from '../../../types/api';

type Filter = 'ALL' | 'OVERDUE' | string;

/** Ringkasan kanan default: posisi tahap + bilah progres. */
const StageProgress: React.FC<{ p: ProgramListItem }> = ({ p }) => (
  <span className="hidden w-36 shrink-0 sm:block">
    <span className="flex justify-between text-xs text-slate-500"><span>{p.tahapan_selesai}/{p.total_tahapan} tahap</span><span className="font-semibold text-[#0b2447]">{p.progress_percentage}%</span></span>
    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100">
      <span className={`block h-full rounded-full ${p.is_overdue ? 'bg-rose-500' : p.progress_percentage === 100 ? 'bg-emerald-500' : 'bg-blue-600'}`} style={{ width: `${p.progress_percentage}%` }} />
    </span>
  </span>
);

/**
 * Pemilih program bersama (Update tahapan program & Update proposal): pencarian, saringan direktorat/overdue,
 * dan daftar ringkas yang digulir di dalam kotak (tidak menampilkan semua program sekaligus).
 * Program overdue diletakkan paling atas.
 */
export const ProgramPicker: React.FC<{
  programs: ProgramListItem[];
  onSelect: (id: string) => void;
  title?: string;
  description?: string;
  /** Pilihan tambahan di atas daftar (mis. "Semua Proposal"). */
  topAction?: React.ReactNode;
  /** Isi sisi kanan tiap baris; default posisi tahap & progres. */
  renderAside?: (program: ProgramListItem) => React.ReactNode;
  /** Baris kedua tiap program; default direktorat · sumber dana · tahun · tahap aktif. */
  renderMeta?: (program: ProgramListItem) => React.ReactNode;
}> = ({ programs, onSelect, title = 'Pilih program', description = 'Pilih program yang tahapannya ingin Anda perbarui. Program yang terlambat ditampilkan paling atas.', topAction, renderAside, renderMeta }) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const direktorats = useMemo(() => [...new Set(programs.map((p) => p.direktorat))].sort(), [programs]);
  const overdueCount = programs.filter((p) => p.is_overdue).length;

  const q = search.trim().toLocaleLowerCase('id');
  const shown = programs
    .filter((p) => filter === 'ALL' || (filter === 'OVERDUE' ? p.is_overdue : p.direktorat === filter))
    .filter((p) => !q || [p.nama_program, p.direktorat, p.sumber_dana, String(p.tahun_pelaksanaan)].some((v) => v.toLocaleLowerCase('id').includes(q)))
    .sort((a, b) => Number(b.is_overdue) - Number(a.is_overdue) || a.nama_program.localeCompare(b.nama_program, 'id'));

  const chip = (value: Filter, label: string, extra?: React.ReactNode) => (
    <button
      key={value}
      type="button"
      aria-pressed={filter === value}
      onClick={() => setFilter(value)}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm transition ${filter === value ? 'bg-[#0b2447] font-semibold text-white' : 'bg-white font-medium text-slate-600 hover:bg-slate-100'}`}
    >
      {label}{extra}
    </button>
  );

  return (
    <section aria-label={title} className="space-y-4">
      <div>
        <h3 className="text-2xl font-semibold tracking-tight text-[#0b2447]">{title}</h3>
        <p className="mt-1 text-[15px] text-slate-500">{description}</p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <label className="relative block flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <span className="sr-only">Cari program</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari nama program atau tahun..."
            className="w-full rounded-2xl border border-transparent bg-white py-3 pl-11 pr-4 text-[15px] text-slate-800 shadow-sm outline-none placeholder:text-slate-400 focus:border-blue-300 focus:ring-4 focus:ring-blue-100"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Saring program">
          {chip('ALL', 'Semua')}
          {overdueCount > 0 && chip('OVERDUE', 'Overdue', <span className="rounded-full bg-rose-500 px-1.5 text-xs font-semibold text-white">{overdueCount}</span>)}
          {direktorats.length > 1 && direktorats.map((d) => chip(d, d))}
        </div>
      </div>

      {topAction}

      <div className="flex items-center justify-between px-1 text-sm text-slate-500">
        <span className="font-medium">Program</span>
        <span>{shown.length} dari {programs.length}</span>
      </div>

      {shown.length === 0 ? (
        <EmptyState label="Tidak ada program yang cocok." className="rounded-3xl bg-white/70" />
      ) : (
        <ul className="max-h-[480px] space-y-2 overflow-y-auto rounded-[24px] pr-1" tabIndex={0} aria-label="Daftar program (gulir untuk melihat lainnya)">
          {shown.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onSelect(p.id)}
                className="group flex w-full items-center gap-4 rounded-[22px] bg-white px-5 py-4 text-left shadow-sm transition hover:shadow-md hover:shadow-blue-200/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[16px] font-semibold text-[#0b2447]">{p.nama_program}</span>
                    {p.is_overdue && <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700"><AlertTriangle className="h-3 w-3" /> Overdue</span>}
                  </span>
                  <span className="mt-1 block text-sm text-slate-500">
                    {renderMeta ? renderMeta(p) : <>{p.direktorat} · {p.sumber_dana} · {p.tahun_pelaksanaan}{p.tahap_aktif && <> · Tahap aktif: <span className="text-slate-700">{p.tahap_aktif.nomor}. {p.tahap_aktif.nama}</span></>}</>}
                  </span>
                </span>
                {renderAside ? renderAside(p) : <StageProgress p={p} />}
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
