import React from 'react';
import { LoadingState } from '../../../components/ui/QueryState';
import type { ProposalSummary } from '../../../types/api';

/** Card "Status Proposal per Tahap": jumlah selesai & berjalan tiap tahap. */
export const StageStatusCard: React.FC<{ stages: ProposalSummary['stage_stats']; isLoading: boolean }> = ({
  stages,
  isLoading,
}) => {
  const maxCount = Math.max(0, ...stages.map((stage) => stage.selesai + stage.berjalan));

  return (
    <div className="min-w-0 rounded-[20px] border border-slate-200 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Status Proposal per Tahap</h3>
          <p className="text-sm text-slate-500">Jumlah proposal yang selesai dan masih berjalan di tiap tahap</p>
        </div>
        <div className="flex items-center gap-4 text-sm text-slate-600" aria-label="Keterangan status">
          <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-blue-700" />Selesai</span>
          <span className="flex items-center gap-2 text-amber-600"><span className="h-2.5 w-2.5 rounded-full bg-amber-400" />Berjalan</span>
        </div>
      </div>
      {isLoading && <LoadingState />}
      {!isLoading && stages.length === 0 && (
        <p className="py-8 text-center text-sm text-slate-500">Belum ada data status proposal.</p>
      )}
      {stages.length > 0 && (
        <div className="divide-y divide-slate-200">
          {stages.map((stage, index) => {
            const selesaiWidth = maxCount ? (stage.selesai / maxCount) * 100 : 0;
            const berjalanWidth = maxCount ? (stage.berjalan / maxCount) * 100 : 0;

            return (
              <div key={stage.stage_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[minmax(120px,0.9fr)_minmax(70px,1fr)_auto] sm:gap-x-3">
                <div className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">{index + 1}</span>
                  <span className="min-w-0 break-words text-sm font-semibold leading-snug text-slate-800">{stage.tahap}</span>
                </div>
                <div
                  className="flex h-2.5 min-w-0 overflow-hidden rounded-full bg-slate-100"
                  role="img"
                  aria-label={`${stage.selesai} selesai, ${stage.berjalan} berjalan`}
                >
                  <span className="h-full bg-blue-700" style={{ width: `${selesaiWidth}%` }} />
                  <span className="h-full bg-amber-400" style={{ width: `${berjalanWidth}%` }} />
                </div>
                <div className="flex justify-end gap-3 text-sm sm:min-w-[170px]">
                  <span className="whitespace-nowrap"><strong className="text-blue-700">{stage.selesai}</strong> <span className="text-slate-500">selesai</span></span>
                  <span className="whitespace-nowrap"><strong className="text-amber-600">{stage.berjalan}</strong> <span className="text-amber-600">berjalan</span></span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
