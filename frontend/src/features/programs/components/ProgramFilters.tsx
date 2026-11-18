import React from 'react';
import { Search } from 'lucide-react';
import { isDirektorat } from '../../../types/access';
import { ActiveFilterChips, type ActiveFilterChip } from '../../../components/ui/ActiveFilterChips';

export interface ProgramFilterState {
  search: string;
  direktorat: string;
  sumberDana: string;
  status: string;
  tahun: string;
}

const selectClass = (active: boolean) =>
  `border text-[15px] rounded-2xl px-4 py-3 font-medium focus:outline-none focus:ring-4 focus:ring-blue-100 ${
    active ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-transparent bg-white text-slate-700'
  }`;
const PROGRAM_STATUS_LABELS: Record<string, string> = {
  PERUMUSAN: 'Perumusan',
  PELAKSANAAN: 'Pelaksanaan',
  SELESAI: 'Selesai',
};

/** Bar pencarian + filter direktorat, sumber dana, dan status. */
export const ProgramFilters: React.FC<{
  value: ProgramFilterState;
  onChange: (patch: Partial<ProgramFilterState>) => void;
  direktoratOptions: string[];
  shownCount: number;
  totalCount: number;
  yearOptions?: number[];
}> = ({ value, onChange, direktoratOptions, shownCount, totalCount, yearOptions = [] }) => {
  const activeFilters: ActiveFilterChip[] = [
    ...(value.search.trim() ? [{ key: 'search', label: `Cari: ${value.search.trim()}` }] : []),
    ...(value.direktorat !== 'ALL' ? [{ key: 'direktorat', label: value.direktorat }] : []),
    ...(value.status !== 'ALL'
      ? [{ key: 'status', label: PROGRAM_STATUS_LABELS[value.status] ?? value.status }]
      : []),
    ...(value.sumberDana !== 'ALL' ? [{ key: 'sumberDana', label: value.sumberDana }] : []),
    ...(value.tahun !== 'ALL' ? [{ key: 'tahun', label: `Tahun: ${value.tahun}` }] : []),
  ];

  const removeFilter = (key: string) => {
    if (key === 'search') onChange({ search: '' });
    if (key === 'direktorat') onChange({ direktorat: 'ALL' });
    if (key === 'status') onChange({ status: 'ALL' });
    if (key === 'sumberDana') onChange({ sumberDana: 'ALL' });
    if (key === 'tahun') onChange({ tahun: 'ALL' });
  };

  return (
  <div className="mb-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-4">
    <div className="flex w-full flex-1 flex-wrap items-center gap-3 sm:w-auto">
      <div className="relative w-full min-w-0 max-w-md flex-1 sm:min-w-[280px]">
        <input
          type="text"
          placeholder="Cari nama program, deskripsi, direktorat..."
          value={value.search}
          onChange={(e) => onChange({ search: e.target.value })}
          className={`w-full rounded-2xl border py-3 pl-10 pr-4 text-[15px] focus:outline-none focus:ring-4 focus:ring-blue-100 ${value.search.trim() ? 'border-blue-300 bg-blue-50' : 'border-transparent bg-white'}`}
        />
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      </div>

      <select
        aria-label="Filter direktorat program"
        value={value.direktorat}
        onChange={(e) => onChange({ direktorat: e.target.value })}
        className={`${selectClass(value.direktorat !== 'ALL')} w-full sm:w-auto`}
      >
        <option value="ALL">Semua Direktorat</option>
        {direktoratOptions.filter(isDirektorat).map((dir) => (
          <option key={dir} value={dir}>
            {dir}
          </option>
        ))}
      </select>

      <select value={value.sumberDana} onChange={(e) => onChange({ sumberDana: e.target.value })} className={selectClass(value.sumberDana !== 'ALL')}>
        <option value="ALL">Semua Sumber Dana</option>
        <option value="DAPT">DAPT</option>
        <option value="DAPL">DAPL</option>
        <option value="APBN">APBN</option>
      </select>

      <select value={value.status} onChange={(e) => onChange({ status: e.target.value })} className={selectClass(value.status !== 'ALL')}>
        <option value="ALL">Semua Fase</option>
        <option value="PERUMUSAN">Perumusan</option>
        <option value="PELAKSANAAN">Pelaksanaan</option>
        <option value="SELESAI">Selesai</option>
      </select>
      <select aria-label="Filter tahun program" value={value.tahun} onChange={(event) => onChange({ tahun: event.target.value })} className={selectClass(value.tahun !== 'ALL')}>
        <option value="ALL">Semua Tahun</option>
        {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
      </select>
    </div>

    <div className="w-full text-sm font-semibold text-slate-500 sm:w-auto">
      Menampilkan <strong className="text-slate-800">{shownCount}</strong> dari {totalCount} program
    </div>
    </div>
    <ActiveFilterChips
      filters={activeFilters}
      onRemove={removeFilter}
      onClearAll={() => onChange({ search: '', direktorat: 'ALL', sumberDana: 'ALL', status: 'ALL', tahun: 'ALL' })}
    />
  </div>
  );
};
