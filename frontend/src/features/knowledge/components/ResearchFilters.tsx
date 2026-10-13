import React from 'react';
import { Search } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../lib/format';

export const ResearchFilters: React.FC<{
  search: string;
  onSearchChange: (value: string) => void;
  output: string;
  onOutputChange: (value: string) => void;
  total: number;
}> = ({ search, onSearchChange, output, onOutputChange, total }) => (
  <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
    {/* Search Input */}
    <div className="relative w-full min-w-0 max-w-md flex-1 sm:min-w-[280px]">
      <input
        type="text"
        placeholder="Cari riset, kata kunci, inovasi, peneliti..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-xs sm:text-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 shadow-2xs ${search.trim() ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-slate-800'}`}
      />
      <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
    </div>

    {/* Filter Dropdown & Total Counter */}
    <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
      <select
        value={output}
        onChange={(e) => onOutputChange(e.target.value)}
        className={`min-w-0 flex-1 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 shadow-2xs sm:flex-none cursor-pointer ${output !== 'ALL' ? 'border-blue-500 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white text-blue-900'}`}
      >
        <option value="ALL">Semua Luaran Inovasi</option>
        {Object.entries(OUTPUT_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <span className="shrink-0 text-xs sm:text-sm font-medium text-slate-500">
        <strong className="font-extrabold text-blue-950">{total}</strong> riset
      </span>
    </div>
  </div>
);
