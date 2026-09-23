import React from 'react';
import { Trash2 } from 'lucide-react';
import type { ProgramStage } from '../../../../types/api';

export const StageEditorHeader: React.FC<{
  stage: ProgramStage;
  isCompleted: boolean;
  dotClass: string;
  badgeClass: string;
  badgeLabel: string;
  onDeleteCustom: () => void;
}> = ({ stage: stg, isCompleted, dotClass, badgeClass, badgeLabel, onDeleteCustom }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5 mb-3">
    <div className="flex items-center gap-2.5">
      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${dotClass}`}>
        {isCompleted ? '✓' : stg.stage_no}
      </span>
      <div>
        <span className="text-xs font-extrabold text-slate-900">
          Tahap {stg.stage_no}: {stg.stage_name}
        </span>
        <span className="ml-2 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">{stg.category}</span>
        {stg.is_custom && (
          <span className="ml-1.5 px-2 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-extrabold">
            Tahap Tambahan
          </span>
        )}
        {stg.is_revised && (
          <span
            className="ml-1.5 px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-extrabold"
            title={stg.revision_reason ?? undefined}
          >
            Target Direvisi
          </span>
        )}
      </div>
    </div>

    <div className="flex items-center gap-2 self-start sm:self-auto">
      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeClass}`}>{badgeLabel}</span>
      {stg.is_custom && (
        <button
          type="button"
          onClick={onDeleteCustom}
          title="Hapus tahapan tambahan ini"
          className="p-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  </div>
);
