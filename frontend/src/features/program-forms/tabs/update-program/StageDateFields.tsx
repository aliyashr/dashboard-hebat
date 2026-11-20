import React from 'react';
import { formatIndoDate } from '../../../../lib/format';
import type { StageStatus } from '../../../../lib/stageStatus';
import type { ProgramStage } from '../../../../types/api';
import { DateCommitInput } from '../../shared';

const dateInputBase =
  'min-w-0 flex-1 rounded-xl px-3 py-2 text-[15px] font-medium text-slate-800 focus:outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100';
const fieldBox = 'space-y-1.5 rounded-2xl bg-[#f4f7fc] p-3';
const fieldLabel = 'flex items-center gap-1.5 text-sm font-medium text-slate-600';

/** Target rancangan (revisi), mulai aktual (opsional), dan tanggal realisasi selesai. */
export const StageDateFields: React.FC<{
  stage: ProgramStage;
  status: StageStatus;
  today: string;
  resetToken: number;
  onReviseTarget: (value: string) => boolean;
  onSetActual: (value: string | null) => void;
  /** Opsional: bila tidak diisi, kolom "Mulai aktual" tidak ditampilkan. */
  onSetActualStart?: (value: string | null) => void;
}> = ({ stage: stg, status, today, resetToken, onReviseTarget, onSetActual, onSetActualStart }) => {
  const target = stg.planned_end ?? '';
  const { isCompleted } = status;

  return (
    <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${onSetActualStart ? 'xl:grid-cols-3' : ''}`}>
      <div className={fieldBox}>
        <label className={fieldLabel}>
          Target rancangan
        </label>
        <div className="flex min-w-0 items-center gap-2">
          <DateCommitInput
            key={`t-${resetToken}`}
            value={target}
            onCommit={onReviseTarget}
            className={`bg-white border border-slate-200 ${dateInputBase}`}
          />
        </div>
        {stg.is_revised && stg.revision_reason && (
          <p className="text-sm text-amber-700">Alasan revisi: {stg.revision_reason}</p>
        )}
      </div>

      {onSetActualStart && (
        <div className={fieldBox}>
          <label className={fieldLabel}>
            Mulai aktual (opsional)
          </label>
          <div className="flex min-w-0 items-center gap-2">
            <DateCommitInput
              key={`s-${resetToken}`}
              value={stg.actual_start}
              onCommit={(v) => onSetActualStart(v || null)}
              className={`bg-white border border-slate-200 ${dateInputBase}`}
            />
          </div>
        </div>
      )}

      <div className={fieldBox}>
        <div className={fieldLabel}>
          Selesai pada
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <DateCommitInput
            key={`a-${resetToken}`}
            value={stg.actual_end}
            onCommit={(v) => onSetActual(v || null)}
            className={`bg-white border border-slate-200 ${dateInputBase}`}
          />
          {!isCompleted && (
            <button
              type="button"
              onClick={() => onSetActual(today)}
              title={`Tandai selesai hari ini (${formatIndoDate(today)})`}
              className="min-h-10 shrink-0 cursor-pointer rounded-full bg-[#0b2447] px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
            >
              Selesai Hari Ini
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
