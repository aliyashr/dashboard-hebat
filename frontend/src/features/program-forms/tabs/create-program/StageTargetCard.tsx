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
  <li className={`flex flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center ${stg.isCustom ? 'bg-violet-50' : 'bg-white'}`}>
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${stg.isCustom ? 'bg-violet-500 text-white' : 'bg-[#eef3fb] text-[#0b2447]'}`}>
      {number}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-[15px] font-medium leading-snug text-slate-900">{stg.name}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {stg.category}
        {stg.isCustom && <span className="rounded-full bg-violet-100 px-2 py-0.5 font-semibold text-violet-700">Kustom</span>}
      </span>
    </span>
    <span className="flex items-center gap-2">
      <label className="sr-only" htmlFor={`target-${stg.key}`}>Target {stg.name}</label>
      <input
        id={`target-${stg.key}`}
        type="date"
        required
        value={stg.targetDate}
        onChange={(e) => onDateChange(e.target.value)}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 focus:border-blue-400 focus:outline-none focus:ring-4 focus:ring-blue-100"
      />
      {stg.isCustom && (
        <button type="button" onClick={onRemove} aria-label={`Hapus tahapan kustom ${stg.name}`} className="flex h-9 w-9 items-center justify-center rounded-full text-rose-600 transition hover:bg-rose-50">
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </span>
  </li>
);
