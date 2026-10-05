import React from 'react';
import { LoadingState } from '../../../components/ui/QueryState';
import type { ProposalSummary } from '../../../types/api';

/** Card "Status Proposal per Tahap": jumlah selesai & berjalan tiap tahap. */
export const StageStatusCard: React.FC<{ stages: ProposalSummary['stage_stats']; isLoading: boolean }> = ({
  stages,
  isLoading,
}) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
    <h3 className="font-extrabold text-slate-900 text-sm mb-2">Status Proposal per Tahap</h3>
    {isLoading && <LoadingState />}
    <div className="space-y-2 text-xs">
      {stages.map((stg, i) => (
        <div key={stg.stage_id} className="grid grid-cols-1 gap-1.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-3">
          <span className="min-w-0 break-words text-slate-600 font-medium">
            Tahap {i + 1}: {stg.tahap}
          </span>
          <span className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
            <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md" title="Sudah melewati tahap ini">
              {stg.selesai} selesai
            </span>
            <span className="font-bold text-[#2958da] bg-[#d4e4f7] border border-[#2958da]-300 px-2 py-0.5 rounded-md" title="Sedang berada di tahap ini">
              {stg.berjalan} berjalan
            </span>
          </span>
        </div>
      ))}
    </div>
  </div>
);
