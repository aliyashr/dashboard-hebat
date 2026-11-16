import React from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProposals } from '../../../../hooks/queries';
import type { ProgramListItem } from '../../../../types/api';
import { ProgramProposalItem } from './ProgramProposalItem';

export const ProgramProposalsTab: React.FC<{ program: ProgramListItem }> = ({ program }) => {
  const proposalsQuery = useProposals({ program_id: program.id, limit: 100 });
  const proposals = proposalsQuery.data?.data ?? [];
  const total = proposalsQuery.data?.meta.total_data ?? 0;
  const visibleProposals = proposals.slice(0, 5);
  const proposalFilters = new URLSearchParams({
    program_id: program.id,
    direktorat: program.direktorat,
  });

  return (
    <div className="space-y-3">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Daftar Proposal Terlampir</h2>
          <p className="mt-1 text-sm text-slate-500">
            Proposal yang tercatat dalam program <strong className="text-slate-700">{program.nama_program}</strong>.
          </p>
        </div>
        {total > 5 && (
          <Link
            to={`/program?tab=proposal&${proposalFilters.toString()}#proposal-directory`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
          >
            Lihat proposal selengkapnya
          </Link>
        )}
      </div>
      {proposalsQuery.isLoading && <LoadingState label="Memuat proposal..." />}
      {proposalsQuery.isError && <ErrorState error={proposalsQuery.error} onRetry={() => proposalsQuery.refetch()} />}
      {proposalsQuery.isSuccess && proposals.length === 0 && <EmptyState label="Program ini belum memiliki proposal." />}

      <div className="space-y-2.5">
        {visibleProposals.map((prop, idx) => (
          <ProgramProposalItem key={prop.id} proposal={prop} index={idx} />
        ))}
      </div>
      {total > visibleProposals.length && (
        <p className="text-xs text-slate-400">
          Menampilkan {visibleProposals.length} dari {total} proposal.
        </p>
      )}
    </div>
  );
};
