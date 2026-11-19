import React from 'react';
import { useProposalSummary } from '../../../../hooks/queries';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';

export const ProgramProposalSummary: React.FC<{ programId: string; direktorat: string }> = ({ programId, direktorat }) => {
  const query = useProposalSummary({ program_id: programId });
  return <aside className="self-start rounded-[28px] bg-[#eef3fb] p-5 sm:p-6">
    <h2 className="text-lg font-semibold text-[#0b2447]">Proposal per tahap</h2><p className="mt-0.5 text-sm text-slate-500">Jumlah proposal yang sedang berada di tiap tahap.</p>
    {query.isLoading ? <LoadingState /> : query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : <dl className="my-4 space-y-2">{query.data?.stage_stats.map((stage) => <div key={stage.stage_id} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-2.5 text-sm"><dt className="text-slate-600">{stage.tahap}</dt><dd className={`min-w-8 rounded-full px-2.5 py-0.5 text-center font-semibold tabular-nums ${stage.berjalan ? 'bg-blue-50 text-blue-700' : 'text-slate-400'}`}>{stage.berjalan}</dd></div>)}</dl>}
  </aside>;
};
