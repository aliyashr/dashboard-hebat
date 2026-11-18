import React, { useState } from 'react';
import { ChevronDown, Plus, RefreshCw } from 'lucide-react';
import type { FormStage } from './programDraft';
import { StageTargetCard } from './StageTargetCard';

const PREVIEW = 8;

/** Bagian 2 formulir: daftar tahapan beserta tanggal target (gaya sama dengan form Tambah tugas). */
export const StageTimelineSection: React.FC<{
  stages: FormStage[];
  onAddCustom: () => void;
  onResetDefault: () => void;
  onDateChange: (key: string, date: string) => void;
  onRemove: (key: string) => void;
}> = ({ stages, onAddCustom, onResetDefault, onDateChange, onRemove }) => {
  const [showAll, setShowAll] = useState(false);
  const visibleStages = showAll ? stages : stages.slice(0, PREVIEW);
  const remainingCount = Math.max(0, stages.length - PREVIEW);

  return (
    <section className="space-y-3 border-t border-slate-100 pt-4" aria-labelledby="cp-stages-title">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 id="cp-stages-title" className="text-sm font-bold text-slate-800">2. Jadwal tahapan ({stages.length} tahap)</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Tanggal target sudah terisi otomatis; ubah bila perlu. Target dipakai untuk mendeteksi keterlambatan.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDefault}
          className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reset jadwal
        </button>
      </div>

      <ol className="space-y-2">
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

      {remainingCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((prev) => !prev)}
          aria-expanded={showAll}
          className="flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50"
        >
          <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${showAll ? 'rotate-180' : ''}`} />
          {showAll ? 'Tampilkan lebih sedikit' : `Tampilkan ${remainingCount} tahapan lainnya`}
        </button>
      )}

      {/* Sama dengan "Tambah to-do lain" di form Tambah tugas. */}
      <button
        type="button"
        onClick={onAddCustom}
        className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700"
      >
        <Plus className="h-4 w-4" /> Tambah tahap kustom
      </button>
    </section>
  );
};
