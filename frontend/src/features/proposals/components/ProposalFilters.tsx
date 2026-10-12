import React from 'react';
import { Search } from 'lucide-react';
import { ActiveFilterChips, type ActiveFilterChip } from '../../../components/ui/ActiveFilterChips';
import { OUTPUT_LABELS } from '../../../lib/format';
import type { OutputType } from '../../../types/api';

export interface ProposalFilterState {
  search: string;
  program_id: string;
  direktorat: string;
  institusi: string;
  output: string;
}

export interface ProposalFilterOptions {
  direktorat?: string[];
  institusi?: string[];
  program?: { id: string; nama: string; direktorat?: string }[];
  luaran?: OutputType[];
}

const DEFAULT_LUARAN: OutputType[] = ['PATEN', 'PROTOTIPE', 'PUBLIKASI_JURNAL', 'LAINNYA'];
const selectClass = (active: boolean) =>
  `border text-sm rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm ${
    active ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-700'
  }`;

const FilterSelect: React.FC<{
  value: string;
  onChange: (value: string) => void;
  allLabel: string;
  options: { value: string; label: string }[];
  className?: string;
  active?: boolean;
}> = ({ value, onChange, allLabel, options, className = '', active = false }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={`${selectClass(active)} ${className}`}>
    <option value="ALL">{allLabel}</option>
    {options.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ))}
  </select>
);

/** Bar pencarian + filter program, direktorat, perguruan tinggi, dan luaran. */
export const ProposalFilters: React.FC<{
  value: ProposalFilterState;
  onChange: (patch: Partial<ProposalFilterState>) => void;
  options?: ProposalFilterOptions;
  shownCount: number;
  totalCount: number;
}> = ({ value, onChange, options, shownCount, totalCount }) => {
  // Filter program sesuai direktorat jika direktorat dipilih
  const availablePrograms = React.useMemo(() => {
    const list = options?.program ?? [];
    if (!value.direktorat || value.direktorat === 'ALL') {
      return list;
    }
    return list.filter((p) => p.direktorat === value.direktorat);
  }, [options?.program, value.direktorat]);

  const selectedProgram = options?.program?.find((program) => program.id === value.program_id);
  const activeFilters: ActiveFilterChip[] = [
    ...(value.search.trim() ? [{ key: 'search', label: `Cari: ${value.search.trim()}` }] : []),
    ...(value.program_id !== 'ALL' ? [{ key: 'program_id', label: selectedProgram?.nama ?? value.program_id }] : []),
    ...(value.direktorat !== 'ALL' ? [{ key: 'direktorat', label: value.direktorat }] : []),
    ...(value.institusi !== 'ALL' ? [{ key: 'institusi', label: value.institusi }] : []),
    ...(value.output !== 'ALL' ? [{ key: 'output', label: OUTPUT_LABELS[value.output as OutputType] ?? value.output }] : []),
  ];

  const removeFilter = (key: string) => {
    if (key === 'search') onChange({ search: '' });
    if (key === 'program_id') onChange({ program_id: 'ALL' });
    if (key === 'direktorat') onChange({ direktorat: 'ALL' });
    if (key === 'institusi') onChange({ institusi: 'ALL' });
    if (key === 'output') onChange({ output: 'ALL' });
  };

  return (
    <div className="mb-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex w-full flex-1 flex-wrap items-center gap-3 sm:w-auto">
        <div className="relative w-full min-w-0 max-w-md flex-1 sm:min-w-[280px]">
          <input
            type="text"
            placeholder="Cari judul, abstrak, peneliti, PT, program..."
            value={value.search}
            onChange={(e) => onChange({ search: e.target.value })}
            className={`w-full rounded-xl border py-2.5 pl-9 pr-4 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${value.search.trim() ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-800'}`}
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
        </div>

        <FilterSelect
          value={value.program_id}
          onChange={(program_id) => {
            // Jika user memilih program tertentu, kita bisa sinkronkan direktorat jika program memiliki direktorat dan direktorat saat ini ALL
            const selectedProg = options?.program?.find((p) => p.id === program_id);
            if (selectedProg && value.direktorat === 'ALL' && selectedProg.direktorat) {
              onChange({ program_id, direktorat: selectedProg.direktorat });
            } else {
              onChange({ program_id });
            }
          }}
          allLabel="Semua Program"
          options={availablePrograms.map((p) => ({ value: p.id, label: p.nama }))}
          className=" max-w-[260px] truncate"
          active={value.program_id !== 'ALL'}
        />

        <FilterSelect
          value={value.direktorat}
          onChange={(direktorat) => {
            // Jika direktorat berganti dan program saat ini tidak cocok dengan direktorat baru, reset program_id
            if (value.program_id !== 'ALL' && direktorat !== 'ALL') {
              const currentProg = options?.program?.find((p) => p.id === value.program_id);
              if (currentProg && currentProg.direktorat !== direktorat) {
                onChange({ direktorat, program_id: 'ALL' });
                return;
              }
            }
            onChange({ direktorat });
          }}
          allLabel="Semua Direktorat"
          options={(options?.direktorat ?? []).map((d) => ({ value: d, label: d }))}
          active={value.direktorat !== 'ALL'}
        />
        <FilterSelect
          value={value.institusi}
          onChange={(institusi) => onChange({ institusi })}
          allLabel="Semua Perguruan Tinggi"
          options={(options?.institusi ?? []).map((i) => ({ value: i, label: i }))}
          className=" max-w-[240px]"
          active={value.institusi !== 'ALL'}
        />
        <FilterSelect
          value={value.output}
          onChange={(output) => onChange({ output })}
          allLabel="Semua Luaran"
          options={(options?.luaran ?? DEFAULT_LUARAN).map((o) => ({
            value: o,
            label: OUTPUT_LABELS[o as OutputType] ?? o,
          }))}
          active={value.output !== 'ALL'}
        />
      </div>

      <div className="w-full text-sm font-semibold text-slate-500 sm:w-auto">
        Menampilkan <strong className="text-slate-800">{shownCount}</strong> dari {totalCount} proposal
      </div>
      </div>
      <ActiveFilterChips
        filters={activeFilters}
        onRemove={removeFilter}
        onClearAll={() => onChange({ search: '', program_id: 'ALL', direktorat: 'ALL', institusi: 'ALL', output: 'ALL' })}
      />
    </div>
  );
};
