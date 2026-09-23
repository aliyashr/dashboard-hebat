import React from 'react';
import { Calendar, CalendarCheck } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import type { StageStatus } from '../../../../lib/stageStatus';
import type { ProgramStage } from '../../../../types/api';
import { DateCommitInput } from '../../shared';

const dateInputBase =
  'rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 flex-1';

/** Dua kolom: target rancangan (revisi) dan tanggal realisasi. */
export const StageDateFields: React.FC<{
  stage: ProgramStage;
  status: StageStatus;
  today: string;
  resetToken: number;
  onReviseTarget: (value: string) => boolean;
  onSetActual: (value: string | null) => void;
}> = ({ stage: stg, status, today, resetToken, onReviseTarget, onSetActual }) => {
  const target = stg.planned_end ?? '';
  const { isCompleted, isLateCompleted } = status;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
      <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
        <label className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-blue-600" />
          Target Timeline Rancangan:
        </label>
        <div className="flex items-center gap-2">
          <DateCommitInput
            key={`t-${resetToken}`}
            value={target}
            onCommit={onReviseTarget}
            className={`bg-white border border-slate-200 ${dateInputBase}`}
          />
          <span className="text-[11px] text-slate-500 font-bold shrink-0">({formatIndoDate(target)})</span>
        </div>
        {stg.is_revised && stg.revision_reason && (
          <p className="text-[10px] text-amber-700">Alasan revisi: {stg.revision_reason}</p>
        )}
      </div>

      <div className="space-y-1 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
        <label className="text-[11px] font-bold text-slate-600 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            Tanggal Realisasi Penyelesaian:
          </span>
          {isCompleted && (
            <span className="text-[10px] text-emerald-700 font-extrabold">{isLateCompleted ? 'Terlambat' : 'Aman'}</span>
          )}
        </label>
        <div className="flex items-center gap-2">
          <DateCommitInput
            key={`a-${resetToken}`}
            value={stg.actual_end}
            onCommit={(v) => onSetActual(v || null)}
            className={`border ${dateInputBase} ${
              isCompleted ? 'bg-emerald-50/50 border-emerald-300' : 'bg-white border-slate-200'
            }`}
          />
          {isCompleted ? (
            <button
              type="button"
              onClick={() => onSetActual(null)}
              title="Kembalikan ke belum selesai"
              className="px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-bold transition shrink-0 cursor-pointer"
            >
              Reset
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSetActual(today)}
              title={`Tandai selesai hari ini (${formatIndoDate(today)})`}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition shrink-0 cursor-pointer"
            >
              Selesai Hari Ini
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
