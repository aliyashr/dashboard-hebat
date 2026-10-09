import React from 'react';
import { Trash2 } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { FormStage } from './programDraft';

const getCategoryBadgeClass = (category: string) => {
  switch (category) {
    case 'Penyiapan Dokumen':
      return 'bg-[#fef3c7] text-[#92400e]';
    case 'Review':
      return 'bg-[#dbeafe] text-[#1e40af]';
    case 'Penetapan':
      return 'bg-[#1e3a8a] text-white';
    case 'Sosialisasi':
      return 'bg-[#f59e0b] text-white';
    default:
      return 'bg-slate-100 text-slate-700';
  }
};

/** Kartu satu tahapan pada formulir buat program: nama, kategori, target tanggal. */
export const StageTargetCard: React.FC<{
  stage: FormStage;
  number: number;
  onDateChange: (date: string) => void;
  onRemove: () => void;
}> = ({ stage: stg, number, onDateChange, onRemove }) => (
  <div
    className={`p-4 rounded-xl border flex flex-col justify-between gap-3.5 transition shadow-2xs ${
      stg.isCustom
        ? 'bg-purple-50/30 border-purple-200'
        : 'bg-white border-slate-200/80 hover:border-blue-200'
    }`}
  >
    {/* Header row: Number + Title + Category Badge */}
    <div className="flex items-start justify-between gap-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`h-6 w-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
            stg.isCustom ? 'bg-purple-600 text-white' : 'bg-blue-100 text-blue-700'
          }`}
        >
          {number}
        </span>
        <span className="text-xs sm:text-sm font-bold text-slate-800 line-clamp-1" title={stg.name}>
          {stg.name}
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {stg.isCustom && (
          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
            Kustom
          </span>
        )}
        <span
          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${getCategoryBadgeClass(
            stg.category,
          )}`}
        >
          {stg.category}
        </span>
        {stg.isCustom && (
          <button
            type="button"
            onClick={onRemove}
            title="Hapus tahapan kustom ini"
            className="h-6 w-6 rounded hover:bg-red-50 text-red-600 flex items-center justify-center transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>

    {/* Bottom row: Target Date display + Date Input */}
    <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100/80">
      <div className="text-xs text-slate-400">
        Target:{' '}
        <span className="font-bold text-slate-700 ml-1">
          {formatIndoDate(stg.targetDate)}
        </span>
      </div>
      <input
        type="date"
        required
        value={stg.targetDate}
        onChange={(e) => onDateChange(e.target.value)}
        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
      />
    </div>
  </div>
);
