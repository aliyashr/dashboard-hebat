import React from 'react';
import { Trash2 } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { FormStage } from './programDraft';

/** Kartu satu tahapan pada formulir buat program: nama, kategori, target tanggal. */
export const StageTargetCard: React.FC<{
  stage: FormStage;
  number: number;
  onDateChange: (date: string) => void;
  onRemove: () => void;
}> = ({ stage: stg, number, onDateChange, onRemove }) => (
  <div
    className={`p-3 rounded-xl border flex flex-col justify-between gap-2 transition ${
      stg.isCustom ? 'bg-purple-50/40 border-purple-200 ring-1 ring-purple-100' : 'bg-white border-slate-200'
    }`}
  >
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2">
        <span
          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
            stg.isCustom ? 'bg-purple-600 text-white' : 'bg-blue-100 text-blue-700'
          }`}
        >
          {number}
        </span>
        <span className="text-xs font-bold text-slate-800 line-clamp-1">{stg.name}</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {stg.isCustom && (
          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">Kustom</span>
        )}
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{stg.category}</span>
        {stg.isCustom && (
          <button
            type="button"
            onClick={onRemove}
            title="Hapus tahapan kustom ini"
            className="w-5 h-5 rounded hover:bg-red-100 text-red-600 flex items-center justify-center transition cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>

    <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
      <div className="text-[11px] text-slate-500">
        Target:{' '}
        <strong className={stg.isCustom ? 'text-purple-700' : 'text-blue-700'}>{formatIndoDate(stg.targetDate)}</strong>
      </div>
      <input
        type="date"
        required
        value={stg.targetDate}
        onChange={(e) => onDateChange(e.target.value)}
        className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
    </div>
  </div>
);
