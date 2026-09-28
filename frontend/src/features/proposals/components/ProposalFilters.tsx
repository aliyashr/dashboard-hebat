import React from 'react';
import { Search } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../lib/format';
import type { OutputType } from '../../../types/api';

export interface ProposalFilterState {
  search: string;
  direktorat: string;
  institusi: string;
  output: string;
}

export interface ProposalFilterOptions {
  direktorat?: string[];
  institusi?: string[];
  luaran?: OutputType[];
}

const DEFAULT_LUARAN: OutputType[] = ['PATEN', 'PROTOTIPE', 'PUBLIKASI_JURNAL', 'LAINNYA'];
const selectClass =
  'bg-white border border-slate-200 text-slate-700 text-sm rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm';

const FilterSelect: React.FC<{
  value: string;
  onChange: (value: string) => void;
  allLabel: string;
  options: string[];
  label?: (value: string) => string;
  className?: string;
}> = ({ value, onChange, allLabel, options, label = (v) => v, className = '' }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)} className={`${selectClass}${className}`}>
    <option value="ALL">{allLabel}</option>
    {options.map((o) => (
      <option key={o} value={o}>
        {label(o)}
      </option>
    ))}
  </select>
);

/** Bar pencarian + filter direktorat, perguruan tinggi, dan luaran. */
export const ProposalFilters: React.FC<{
  value: ProposalFilterState;
  onChange: (patch: Partial<ProposalFilterState>) => void;
  options?: ProposalFilterOptions;
  shownCount: number;
  totalCount: number;
}> = ({ value, onChange, options, shownCount, totalCount }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
    <div className="flex w-full flex-1 flex-wrap items-center gap-3 sm:w-auto">
      <div className="relative w-full min-w-0 max-w-md flex-1 sm:min-w-[280px]">
        <input
          type="text"
          placeholder="Cari judul, abstrak, peneliti, PT, program..."
          value={value.search}
          onChange={(e) => onChange({ search: e.target.value })}
          className="w-full bg-white border border-slate-200 text-slate-800 text-base rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
        />
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
      </div>

      <FilterSelect
        value={value.direktorat}
        onChange={(direktorat) => onChange({ direktorat })}
        allLabel="Semua Direktorat"
        options={options?.direktorat ?? []}
      />
      <FilterSelect
        value={value.institusi}
        onChange={(institusi) => onChange({ institusi })}
        allLabel="Semua Perguruan Tinggi"
        options={options?.institusi ?? []}
        className=" max-w-[240px]"
      />
      <FilterSelect
        value={value.output}
        onChange={(output) => onChange({ output })}
        allLabel="Semua Luaran"
        options={options?.luaran ?? DEFAULT_LUARAN}
        label={(o) => OUTPUT_LABELS[o as OutputType] ?? o}
      />
    </div>

    <div className="w-full text-sm font-semibold text-slate-500 sm:w-auto">
      Menampilkan <strong className="text-slate-800">{shownCount}</strong> dari {totalCount} proposal
    </div>
  </div>
);
