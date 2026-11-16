import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ErrorState } from '../../components/ui/QueryState';
import { useProposalFilterOptions, useProposals, useProposalSummary } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import type { ProposalListItem } from '../../types/api';
import { FinancialStatsCard } from './components/FinancialStatsCard';
import { ProposalFilters, type ProposalFilterState } from './components/ProposalFilters';
import { ProposalSummaryCards } from './components/ProposalSummaryCards';
import { ProposalTable } from './components/ProposalTable';
import { StageStatusCard } from './components/StageStatusCard';
import { ProposalDetailModal } from './components/detail/ProposalDetailModal';
import { PAGE_SIZE } from './lib/proposalStyles';
import { AdminNotification } from '../program-forms/components/AdminNotification';
import { useNotification } from '../program-forms/hooks/useNotification';
import { useArchiveProposal } from './useArchiveProposal';
import { getErrorMessage } from '../../lib/api';

const INITIAL_FILTERS: ProposalFilterState = {
  search: '',
  program_id: 'ALL',
  direktorat: 'ALL',
  institusi: 'ALL',
  output: 'ALL',
};

export const ProposalsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState<ProposalFilterState>(() => ({
    ...INITIAL_FILTERS,
    program_id: searchParams.get('program_id') || INITIAL_FILTERS.program_id,
    direktorat: searchParams.get('direktorat') || INITIAL_FILTERS.direktorat,
  }));

  useEffect(() => {
    if (window.location.hash !== '#proposal-directory') return;

    requestAnimationFrame(() => {
      document.getElementById('proposal-directory')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  }, []);

  const updateFilters = (patch: Partial<ProposalFilterState>) =>
    setFilters((f) => ({ ...f, ...patch }));

  const debouncedSearch = useDebounce(filters.search.trim());

  const [page, setPage] = useState(1);
  const [selectedProposal, setSelectedProposal] = useState<ProposalListItem | null>(null);

  const { notification, notify, dismiss } = useNotification();
  const archiveMutation = useArchiveProposal();

  // Kembali ke halaman 1 setiap kali filter berubah
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filters.program_id, filters.direktorat, filters.institusi, filters.output]);

  const optionsQuery = useProposalFilterOptions();
  const summaryQuery = useProposalSummary();

  const listQuery = useProposals({
    search: debouncedSearch,
    program_id: filters.program_id === 'ALL' ? undefined : filters.program_id,
    direktorat: filters.direktorat,
    institusi: filters.institusi,
    output: filters.output,
    page,
    limit: PAGE_SIZE,
  });

  const summary = summaryQuery.data;
  const meta = listQuery.data?.meta;

  const handleArchiveProposal = (proposal: ProposalListItem) => {
    archiveMutation.mutate(proposal.id, {
      onSuccess: () => {
        setSelectedProposal(null);
        notify('success', `Proposal "${proposal.judul_proposal}" berhasil diarsipkan.`);
      },
      onError: (error) => notify('error', getErrorMessage(error)),
    });
  };

  return (
    <DashboardLayout>
      <div>
        {notification && (
          <AdminNotification
            notification={notification}
            onDismiss={dismiss}
          />
        )}

        <div className="font-scale-up">
          {/* 1. Ringkasan */}
          <section className="space-y-4">

            {summaryQuery.isError && (
              <ErrorState
                error={summaryQuery.error}
                onRetry={() => summaryQuery.refetch()}
                className="bg-red-50 rounded-2xl"
              />
            )}

            <ProposalSummaryCards
              summary={summary}
              isLoading={summaryQuery.isLoading}
            />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.1fr)]">
              <FinancialStatsCard keuangan={summary?.keuangan} />
              <StageStatusCard
                stages={summary?.stage_stats ?? []}
                isLoading={summaryQuery.isLoading}
              />
            </div>
          </section>
        </div>

        {/* 2. Direktori proposal */}
        <section id="proposal-directory" className="mt-4 scroll-mt-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6">

          <ProposalFilters
            value={filters}
            onChange={updateFilters}
            options={optionsQuery.data}
            shownCount={meta?.total_data ?? 0}
            totalCount={summary?.top_stats.total_proposal ?? 0}
          />

          <div className="font-scale-up">
            <ProposalTable
              proposals={listQuery.data?.data ?? []}
              firstRowNumber={(page - 1) * PAGE_SIZE + 1}
              isLoading={listQuery.isLoading}
              isRefreshing={listQuery.isFetching && !listQuery.isLoading}
              error={listQuery.error}
              onRetry={() => listQuery.refetch()}
              onOpen={setSelectedProposal}
              page={meta?.current_page ?? page}
              totalPages={meta?.total_pages ?? 0}
              onPageChange={setPage}
            />
          </div>
        </section>

        {selectedProposal && (
          <ProposalDetailModal
            proposal={selectedProposal}
            onClose={() => setSelectedProposal(null)}
            onDelete={() => handleArchiveProposal(selectedProposal)}
            isDeleting={archiveMutation.isPending}
          />
        )}
      </div>
    </DashboardLayout>
  );
};
