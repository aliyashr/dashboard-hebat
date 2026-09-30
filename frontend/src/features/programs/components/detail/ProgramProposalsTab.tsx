import React from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProposals } from '../../../../hooks/queries';
import type { ProgramListItem } from '../../../../types/api';
import { ProgramProposalItem } from './ProgramProposalItem';

export const ProgramProposalsTab: React.FC<{ program: ProgramListItem }> = ({ program }) => {
  const proposalsQuery = useProposals({ program_id: program.id, limit: 100 });
  const proposals = proposalsQuery.data?.data ?? [];
  const total = proposalsQuery.data?.meta.total_data ?? 0;

  return (
    <div className="space-y-3 pl-6">
      <div className="text-xs text-slate-500">
        Daftar proposal riset yang disetujui dalam program <strong className="text-slate-800">{program.nama_program}</strong>:
      </div>

      {proposalsQuery.isLoading && <LoadingState label="Memuat proposal..." />}
      {proposalsQuery.isError && <ErrorState error={proposalsQuery.error} onRetry={() => proposalsQuery.refetch()} />}
      {proposalsQuery.isSuccess && proposals.length === 0 && <EmptyState label="Program ini belum memiliki proposal." />}

      <div className="space-y-2.5">
        {proposals.map((prop, idx) => (
          <ProgramProposalItem key={prop.id} proposal={prop} index={idx} />
        ))}
      </div>
      {total > proposals.length && (
        <p className="text-[11px] text-slate-400">
          Menampilkan {proposals.length} dari {total} proposal. Lihat selengkapnya di halaman Direktori Proposal.
        </p>
      )}
    </div>
  );
};
