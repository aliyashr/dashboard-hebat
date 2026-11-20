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
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
    <div className="flex min-w-0 items-start gap-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${dotClass}`}>
        {isCompleted ? '✓' : stg.stage_no}
      </span>
      <div className="min-w-0">
        <span className="block break-words text-lg font-semibold leading-snug text-[#0b2447] sm:text-xl">
          {stg.stage_name}
        </span>
        {/* Keterangan "Tahap N · kategori" dihapus (duplikat); badge status hanya untuk tahap
            yang belum selesai karena tahap selesai sudah ditandai ceklis. */}
        {(!isCompleted || stg.is_custom || stg.is_revised) && (
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
        {!isCompleted && (
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>{badgeLabel}</span>
        )}
        {stg.is_custom && (
          <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-semibold text-violet-700">
            Tahap Tambahan
          </span>
        )}
        {stg.is_revised && (
          <span
            className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800"
            title={stg.revision_reason ?? undefined}
          >
            Target direvisi
          </span>
        )}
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
          className="inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-slate-100 px-4 py-1.5 text-sm font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Batalkan selesai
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
