import React from 'react';
import { Calendar, CalendarCheck, CalendarClock } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { StageStatus } from '../../../../lib/stageStatus';
import type { ProgramStage } from '../../../../types/api';
import { DateCommitInput } from '../../shared';

const dateInputBase =
  'min-w-0 flex-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500';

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
    <div className={`grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 ${onSetActualStart ? 'xl:grid-cols-3' : ''}`}>
      <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
        <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-blue-600" />
          Target Timeline Rancangan:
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
          <p className="text-[10px] text-amber-700">Alasan revisi: {stg.revision_reason}</p>
        )}
      </div>

      {onSetActualStart && (
        <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
          <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
            <CalendarClock className="w-3.5 h-3.5 text-indigo-600" />
            Mulai Aktual (opsional):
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

      <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-bold text-slate-600">
          <span className="flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            Tanggal Realisasi Penyelesaian:
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <DateCommitInput
            key={`a-${resetToken}`}
            value={stg.actual_end}
            onCommit={(v) => onSetActual(v || null)}
            className={`border ${dateInputBase} ${
              isCompleted ? 'bg-emerald-50/50 border-emerald-300' : 'bg-white border-slate-200'
            }`}
          />
          {!isCompleted && (
            <button
              type="button"
              onClick={() => onSetActual(today)}
              title={`Tandai selesai hari ini (${formatIndoDate(today)})`}
              className="min-h-9 shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-emerald-700 cursor-pointer"
            >
              Selesai Hari Ini
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
