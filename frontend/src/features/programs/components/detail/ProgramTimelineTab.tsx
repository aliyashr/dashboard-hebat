import React from 'react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProgramStages } from '../../../../hooks/queries';
import { todayISO } from '../../../../lib/format';
import type { ProgramListItem } from '../../../../types/api';
import { TimelineStageItem } from './TimelineStageItem';

export const ProgramTimelineTab: React.FC<{ program: ProgramListItem }> = ({ program }) => {
  const today = todayISO();
  const stagesQuery = useProgramStages(program.id);
  const stages = stagesQuery.data ?? [];

  return (
    <div className="space-y-4 pl-6 pr-0">
      <div className="mb-2 flex flex-col gap-1 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span className="min-w-0 break-words">
          Progress Tahapan: <strong>{program.progress_percentage}%</strong> ({stages.length} Tahapan)
        </span>

        <span className="text-[11px] text-slate-400 sm:text-right">
          {program.sumber_dana === 'APBN'
            ? 'Tahapan Program APBN'
            : 'Standar SOP & Tahapan Program Ditjen Risbang × LPDP'}
        </span>
      </div>

      {stagesQuery.isLoading && <LoadingState label="Memuat tahapan..." />}

      {stagesQuery.isError && (
        <ErrorState
          error={stagesQuery.error}
          onRetry={() => stagesQuery.refetch()}
        />
      )}

      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {stages.map((stage) => (
          <TimelineStageItem
            key={stage.schedule_id}
            stage={stage}
            today={today}
          />
        ))}
      </div>
    </div>
  );
};