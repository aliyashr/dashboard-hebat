import React from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { ProgramStage } from '../../../../types/api';

export const StageEditorHeader: React.FC<{
  stage: ProgramStage;
  isCompleted: boolean;
  dotClass: string;
  badgeClass: string;
  badgeLabel: string;
  onResetActual: () => void;
  onDeleteCustom: () => void;
}> = ({ stage: stg, isCompleted, dotClass, badgeClass, badgeLabel, onResetActual, onDeleteCustom }) => (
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
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}>{badgeLabel}</span>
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

    <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-auto">
      {isCompleted && (
        <button
          type="button"
          onClick={onResetActual}
          title="Kembalikan ke belum selesai"
          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-[11px] font-bold text-red-700 transition hover:bg-red-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      )}
      {stg.is_custom && (
        <button
          type="button"
          onClick={onDeleteCustom}
          title="Hapus tahapan tambahan ini"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-red-200 text-red-700 transition hover:bg-red-50 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  </div>
);
