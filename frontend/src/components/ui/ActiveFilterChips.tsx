import React from 'react';
import { X } from 'lucide-react';

export interface ActiveFilterChip {
  key: string;
  label: string;
}

export const ActiveFilterChips: React.FC<{
  filters: ActiveFilterChip[];
  onRemove: (key: string) => void;
  onClearAll: () => void;
}> = ({ filters, onRemove, onClearAll }) => {
  if (filters.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter aktif">
      {filters.map((filter) => (
        <button
          key={filter.key}
          type="button"
          onClick={() => onRemove(filter.key)}
          aria-label={`Hapus filter ${filter.label}`}
          className="inline-flex max-w-full items-center gap-1 rounded-full border border-blue-700 bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-blue-800"
        >
          <span className="min-w-0 truncate">{filter.label}</span>
          <X aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="text-xs font-semibold text-slate-600 transition hover:text-blue-700 hover:underline"
      >
        Hapus Semua
      </button>
    </div>
  );
};
