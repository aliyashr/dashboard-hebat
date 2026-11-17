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
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0b2447] text-sm font-semibold text-white">
            2
          </span>
          <div>
            <h4 className="text-lg font-semibold text-[#0b2447]">
              Jadwal tahapan ({stages.length} tahap)
            </h4>
            <p className="mt-0.5 text-sm text-slate-500">
              Tanggal target sudah terisi otomatis; ubah bila perlu. Target dipakai untuk mendeteksi keterlambatan.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 self-start pl-11 sm:pl-0">
          <button
            type="button"
            onClick={onAddCustom}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            Tahap kustom
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reset jadwal
          </button>
        </div>
      </div>

      {/* 2-Column Grid of Stage Cards */}
      <ol className="space-y-2 rounded-[24px] bg-[#eef3fb] p-2">
        {visibleStages.map((stg, idx) => (
          <StageTargetCard
            key={stg.key}
            stage={stg}
            number={idx + 1}
            onDateChange={(date) => onDateChange(stg.key, date)}
            onRemove={() => onRemove(stg.key)}
          />
        ))}
      </ol>

      {/* Expand/Collapse Button */}
      {remainingCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#eef3fb] px-4 py-3 text-sm font-semibold text-[#0b2447] transition hover:bg-[#e3eefd]"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-200 ${
              showAll ? 'rotate-180' : ''
            }`}
          />
          <span>
            {showAll
              ? 'Tampilkan lebih sedikit'
              : `Tampilkan ${remainingCount} tahapan lainnya`}
          </span>
        </button>
      )}
    </div>
  );
};
