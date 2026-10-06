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
    <div className="relative w-full min-w-0 max-w-md flex-1 sm:min-w-[280px]">
      <input
        type="text"
        placeholder="Cari riset, kata kunci, inovasi, peneliti..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className="w-full bg-white border border-slate-200 text-slate-800 text-base sm:text-lg rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
      />
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
    </div>

    <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-start">
      <select
        value={output}
        onChange={(e) => onOutputChange(e.target.value)}
        className="min-w-0 flex-1 bg-white border border-slate-200 text-slate-700 text-sm sm:text-base rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm sm:flex-none"
      >
        <option value="ALL">Semua Luaran Inovasi</option>
        {Object.entries(OUTPUT_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <span className="text-sm sm:text-base text-slate-500 font-semibold">
        <strong className="text-slate-800">{total}</strong> riset
      </span>
    </div>
  </div>
);
