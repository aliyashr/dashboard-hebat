import React from 'react';
import { Calendar, PlusCircle, RefreshCw } from 'lucide-react';
import type { FormStage } from './programDraft';
import { StageTargetCard } from './StageTargetCard';

/** Bagian 2 formulir: daftar tahapan beserta tanggal target. */
export const StageTimelineSection: React.FC<{
  stages: FormStage[];
  onAddCustom: () => void;
  onResetDefault: () => void;
  onDateChange: (key: string, date: string) => void;
  onRemove: (key: string) => void;
}> = ({ stages, onAddCustom, onResetDefault, onDateChange, onRemove }) => (
  <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
    <div className="flex flex-col gap-2 border-b border-slate-200 pb-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h4 className="text-xs font-black text-black uppercase tracking-wider flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-600" />
          2. Penetapan Timeline Rancangan ({stages.length} Tahapan)
        </h4>
        <p className="mt-0.5 text-[9px] text-slate-500">
          Tanggal target menjadi acuan deteksi <strong>overdue otomatis</strong>.
        </p>
      </div>
      <div className="flex items-center gap-2 self-start sm:self-auto">
        <button
          type="button"
          onClick={onAddCustom}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-100 px-3 py-1.5 text-[11px] font-bold text-blue-800 transition hover:bg-blue-200"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          Tahapan Kustom
        </button>
        <button
          type="button"
          onClick={onResetDefault}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-red-600 bg-white px-3 py-1.5 text-[11px] font-bold text-red-700 transition hover:bg-red-600 hover:text-white"
        >
          <RefreshCw className="w-3 h-3" />
          Reset Default
        </button>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
      {stages.map((stg, idx) => (
        <StageTargetCard
          key={stg.key}
          stage={stg}
          number={idx + 1}
          onDateChange={(date) => onDateChange(stg.key, date)}
          onRemove={() => onRemove(stg.key)}
        />
      ))}
    </div>
  </div>
);
