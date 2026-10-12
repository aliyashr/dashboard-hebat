import React from 'react';
import { Search } from 'lucide-react';
import { ActiveFilterChips, type ActiveFilterChip } from '../../../components/ui/ActiveFilterChips';

export interface ProgramFilterState {
  search: string;
  direktorat: string;
  sumberDana: string;
  status: string;
}

const selectClass = (active: boolean) =>
  `border text-sm rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm ${
    active ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700'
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
}> = ({ value, onChange, direktoratOptions, shownCount, totalCount }) => {
  const activeFilters: ActiveFilterChip[] = [
    ...(value.search.trim() ? [{ key: 'search', label: `Cari: ${value.search.trim()}` }] : []),
    ...(value.direktorat !== 'ALL' ? [{ key: 'direktorat', label: value.direktorat }] : []),
    ...(value.status !== 'ALL'
      ? [{ key: 'status', label: PROGRAM_STATUS_LABELS[value.status] ?? value.status }]
      : []),
    ...(value.sumberDana !== 'ALL' ? [{ key: 'sumberDana', label: value.sumberDana }] : []),
  ];

  const removeFilter = (key: string) => {
    if (key === 'search') onChange({ search: '' });
    if (key === 'direktorat') onChange({ direktorat: 'ALL' });
    if (key === 'status') onChange({ status: 'ALL' });
    if (key === 'sumberDana') onChange({ sumberDana: 'ALL' });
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
          className={`w-full rounded-xl border py-2.5 pl-9 pr-4 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${value.search.trim() ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'}`}
        />
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
      </div>

      <select
        value={value.direktorat}
        onChange={(e) => onChange({ direktorat: e.target.value })}
        className={`${selectClass(value.direktorat !== 'ALL')} w-full sm:w-auto`}
      >
        <option value="ALL">Semua Direktorat</option>
        {direktoratOptions.map((dir) => (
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
        <option value="ALL">Semua Status</option>
        <option value="PERUMUSAN">Perumusan</option>
        <option value="PELAKSANAAN">Pelaksanaan</option>
        <option value="SELESAI">Selesai</option>
      </select>
    </div>

    <div className="w-full text-sm font-semibold text-slate-500 sm:w-auto">
      Menampilkan <strong className="text-slate-800">{shownCount}</strong> dari {totalCount} program
    </div>
    </div>
    <ActiveFilterChips
      filters={activeFilters}
      onRemove={removeFilter}
      onClearAll={() => onChange({ search: '', direktorat: 'ALL', sumberDana: 'ALL', status: 'ALL' })}
    />
  </div>
  );
};
