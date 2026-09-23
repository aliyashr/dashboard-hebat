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
  <div className="space-y-4 bg-blue-50/40 p-5 rounded-2xl border border-blue-200/80">
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-blue-100 pb-3">
      <div>
        <h4 className="text-xs font-black text-blue-900 uppercase tracking-wider flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-600" />
          2. Penetapan Timeline Rancangan ({stages.length} Tahapan)
        </h4>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Tanggal target menjadi acuan deteksi <strong>overdue otomatis</strong>.
        </p>
      </div>
      <div className="flex items-center gap-2 self-start sm:self-auto">
        <button
          type="button"
          onClick={onAddCustom}
          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5 shadow-sm"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          Tahapan Kustom
        </button>
        <button
          type="button"
          onClick={onResetDefault}
          className="px-3 py-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-800 text-[11px] font-bold transition cursor-pointer flex items-center gap-1.5"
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
