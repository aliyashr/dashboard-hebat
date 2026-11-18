import React from 'react';
import { Trash2 } from 'lucide-react';
import type { FormStage } from './programDraft';

/** Baris satu tahapan pada formulir buat program: nomor, nama, kategori, dan tanggal target. */
export const StageTargetCard: React.FC<{
  stage: FormStage;
  number: number;
  onDateChange: (date: string) => void;
  onRemove: () => void;
}> = ({ stage: stg, number, onDateChange, onRemove }) => (
  <li className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
    <span className="min-w-0 flex-1">
      <span className="block break-words text-sm font-medium text-slate-800">{number}. {stg.name}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {stg.category}
        {stg.isCustom && <span className="rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">Kustom</span>}
      </span>
    </span>
    <span className="flex items-center gap-2">
      <label className="text-xs font-medium text-slate-500" htmlFor={`target-${stg.key}`}>
        Target<span className="sr-only"> {stg.name}</span>
      </label>
      <input
        id={`target-${stg.key}`}
        type="date"
        required
        value={stg.targetDate}
        onChange={(e) => onDateChange(e.target.value)}
        className="w-full rounded-xl border border-blue-100 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-40"
      />
      {stg.isCustom && (
        <button type="button" onClick={onRemove} aria-label={`Hapus tahapan kustom ${stg.name}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </span>
  </li>
);
