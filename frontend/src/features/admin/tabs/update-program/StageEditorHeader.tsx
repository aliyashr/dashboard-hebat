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
    <div className="flex flex-col gap-2 border-b border-slate-100 pb-2.5 mb-3 sm:flex-row sm:items-start sm:justify-between">
    <div className="flex min-w-0 items-start gap-2.5">
      <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${dotClass}`}>
        {isCompleted ? '✓' : stg.stage_no}
      </span>
      <div className="min-w-0 flex flex-wrap items-center gap-x-1.5 gap-y-1">
        <span className="break-words text-xs font-extrabold text-slate-900">
          Tahap {stg.stage_no}: {stg.stage_name}
        </span>
        <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{stg.category}</span>
        {stg.is_custom && (
          <span className="shrink-0 rounded bg-purple-100 px-2 py-0.5 text-[10px] font-extrabold text-purple-700">
            Tahap Tambahan
          </span>
        )}
        {stg.is_revised && (
          <span
            className="shrink-0 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800"
            title={stg.revision_reason ?? undefined}
          >
            Target Direvisi
          </span>
        )}
      </div>
    </div>

    <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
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
