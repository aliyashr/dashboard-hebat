import React from 'react';
import { Link } from 'react-router-dom';
import { useProposalSummary } from '../../../../hooks/queries';
import { useAccess } from '../../../../hooks/useAccess';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';

export const ProgramProposalSummary: React.FC<{ programId: string; direktorat: string }> = ({ programId, direktorat }) => {
  const query = useProposalSummary({ program_id: programId });
  const { access } = useAccess();
  const queueAllowed = access?.program_queue_direktorats.includes(direktorat as never);
  return <aside className="self-start rounded-2xl border border-blue-100 bg-blue-50/50 p-5">
    <h2 className="text-sm font-extrabold text-blue-950">Ringkasan proposal per tahap</h2>
    {query.isLoading ? <LoadingState /> : query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : <dl className="my-4 space-y-3">{query.data?.stage_stats.map((stage) => <div key={stage.stage_id} className="flex items-start justify-between gap-3 text-xs"><dt className="text-slate-600">{stage.tahap}</dt><dd className="font-extrabold tabular-nums text-blue-900">{stage.berjalan}</dd></div>)}</dl>}
    {queueAllowed && <Link to={`/ruang-kerja/program/${direktorat}?program=${programId}`} className="mt-3 inline-block text-xs font-bold text-blue-800 underline underline-offset-2">Buka Update Program {direktorat}</Link>}
  </aside>;
};
