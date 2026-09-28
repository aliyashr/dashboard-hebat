import React from 'react';
import { Calendar, CalendarCheck } from 'lucide-react';
import { formatIndoDate } from '../../../../lib/format';
import { getStageStatus, type StageStatus } from '../../../../lib/stageStatus';
import type { ProgramStage } from '../../../../types/api';
import { StageDocumentInfo } from './StageDocumentInfo';

type Status = StageStatus & { isCustom: boolean };

const dotClass = (s: Status) =>
  s.isCompleted
    ? s.isLateCompleted
      ? 'bg-amber-500 text-white'
      : 'bg-emerald-500 text-white'
    : s.isOverdue
    ? 'bg-red-500 text-white animate-pulse'
    : s.isCurrent
    ? 'bg-blue-600 text-white animate-bounce'
    : s.isCustom
    ? 'bg-purple-500 text-white'
    : 'bg-slate-300 text-slate-600';

const cardClass = (s: Status) =>
  s.isOverdue
    ? 'bg-red-50/40 border-red-300 shadow-xs'
    : s.isCurrent
    ? 'bg-blue-50/50 border-blue-300 shadow-xs'
    : s.isCustom
    ? 'bg-purple-50/30 border-purple-200'
    : s.isCompleted
    ? 'bg-white border-slate-200'
    : 'bg-slate-50/50 border-slate-100 opacity-60';

const badge = (s: Status): [string, string] =>
  s.isCompleted
    ? s.isLateCompleted
      ? ['bg-amber-100 text-amber-800', 'Selesai (Terlambat)']
      : ['bg-emerald-100 text-emerald-800', '✓ Selesai (Tepat Waktu)']
    : s.isOverdue
    ? ['bg-red-100 text-red-800 font-extrabold animate-pulse', '⚠️ Overdue (Melewati Target)']
    : s.isCurrent
    ? ['bg-blue-100 text-blue-800', 'Sedang Berjalan']
    : ['bg-slate-100 text-slate-500', 'Belum Mulai'];

/** Satu tahapan pada timeline modal detail program (read-only). */
export const TimelineStageItem: React.FC<{ stage: ProgramStage; today: string }> = ({ stage, today }) => {
  const status: Status = { ...getStageStatus(stage, today), isCustom: stage.is_custom };
  const [badgeClass, badgeLabel] = badge(status);

  return (
    <div className="relative group">
      <div
        className={`absolute -left-[27px] top-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${dotClass(status)}`}
      >
        {status.isCompleted ? '✓' : stage.stage_no}
      </div>

      <div className={`p-4 rounded-2xl border transition-all ${cardClass(status)}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="min-w-0 break-words text-xs font-bold text-slate-900">
              Tahap {stage.stage_no}: {stage.stage_name}
            </span>
            <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">{stage.category}</span>
            {stage.is_custom && (
              <span className="shrink-0 rounded bg-purple-100 px-2 py-0.5 text-[10px] font-extrabold text-purple-700">Tahap Tambahan</span>
            )}
          </div>
          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeClass}`}>{badgeLabel}</span>
        </div>

        <div className="mt-2.5 pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <div className="flex items-center gap-1.5 text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-blue-600" />
            <span>
              Target Rancangan: <strong className="text-slate-800">{formatIndoDate(stage.planned_end)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-600">
            <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>
              Realisasi Selesai:{' '}
              <strong className={status.isCompleted ? 'text-emerald-700' : 'text-slate-400'}>
                {stage.actual_end ? formatIndoDate(stage.actual_end) : 'Belum selesai'}
              </strong>
            </span>
          </div>
        </div>

        {stage.is_revised && stage.revision_reason && (
          <p className="text-xs text-amber-700 mt-2">Target direvisi: {stage.revision_reason}</p>
        )}

        <StageDocumentInfo doc={stage.attached_document} isCompleted={status.isCompleted} />
      </div>
    </div>
  );
};
