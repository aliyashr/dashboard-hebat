import React, { useState } from 'react';
import { ChevronDown, PlusCircle, RefreshCw } from 'lucide-react';
import type { FormStage } from './programDraft';
import { StageTargetCard } from './StageTargetCard';

/** Bagian 2 formulir: daftar tahapan beserta tanggal target. */
export const StageTimelineSection: React.FC<{
  stages: FormStage[];
  onAddCustom: () => void;
  onResetDefault: () => void;
  onDateChange: (key: string, date: string) => void;
  onRemove: (key: string) => void;
}> = ({ stages, onAddCustom, onResetDefault, onDateChange, onRemove }) => {
  const [showAll, setShowAll] = useState(false);

  const visibleStages = showAll ? stages : stages.slice(0, 8);
  const remainingCount = Math.max(0, stages.length - 8);

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f59e0b] text-xs font-black text-white">
            2
          </span>
          <div>
            <h4 className="text-sm font-bold text-slate-900 sm:text-base">
              Penetapan Timeline Rancangan ({stages.length} Tahapan)
            </h4>
            <p className="mt-0.5 text-xs text-slate-400">
              Tanggal target menjadi acuan deteksi overdue otomatis.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onAddCustom}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-100"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Tahapan Kustom
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reset Default
          </button>
        </div>
      </div>

      {/* 2-Column Grid of Stage Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {visibleStages.map((stg, idx) => (
          <StageTargetCard
            key={stg.key}
            stage={stg}
            number={idx + 1}
            onDateChange={(date) => onDateChange(stg.key, date)}
            onRemove={() => onRemove(stg.key)}
          />
        ))}
      </div>

      {/* Expand/Collapse Button */}
      {remainingCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="w-full cursor-pointer rounded-xl border border-amber-200/70 bg-[#fef9c3]/70 py-2.5 px-4 text-xs font-semibold text-amber-900 transition hover:bg-[#fef9c3] flex items-center justify-center gap-2 shadow-2xs"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              showAll ? 'rotate-180' : ''
            }`}
          />
          <span>
            {showAll
              ? 'Tampilkan lebih sedikit'
              : `Gulir untuk melihat ${remainingCount} tahapan lainnya`}
          </span>
        </button>
      )}
    </div>
  );
};
