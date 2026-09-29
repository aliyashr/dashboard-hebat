import React, { useEffect, useState } from 'react';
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
import { AdminNotification } from '../admin/components/AdminNotification';
import { useNotification } from '../admin/hooks/useNotification';

const INITIAL_FILTERS: ProposalFilterState = {
  search: '',
  direktorat: 'ALL',
  institusi: 'ALL',
  output: 'ALL',
};

export const ProposalsPage: React.FC = () => {
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const updateFilters = (patch: Partial<ProposalFilterState>) =>
    setFilters((f) => ({ ...f, ...patch }));

  const debouncedSearch = useDebounce(filters.search.trim());

  const [page, setPage] = useState(1);
  const [selectedProposal, setSelectedProposal] = useState<ProposalListItem | null>(null);
  const [mockDeletedProposalId, setMockDeletedProposalId] = useState<string | null>(null);

  const { notification, notify, dismiss } = useNotification();

  // Kembali ke halaman 1 setiap kali filter berubah
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filters.direktorat, filters.institusi, filters.output]);

  const optionsQuery = useProposalFilterOptions();
  const summaryQuery = useProposalSummary();

  const listQuery = useProposals({
    search: debouncedSearch,
    direktorat: filters.direktorat,
    institusi: filters.institusi,
    output: filters.output,
    page,
    limit: PAGE_SIZE,
  });

  const summary = summaryQuery.data;
  const meta = listQuery.data?.meta;

  const visibleProposals = (listQuery.data?.data ?? []).filter(
    (proposal) => proposal.id !== mockDeletedProposalId
  );

  const visibleShownCount = Math.max(
    0,
    (meta?.total_data ?? 0) - (mockDeletedProposalId ? 1 : 0)
  );

  const visibleTotalCount = Math.max(
    0,
    (summary?.top_stats.total_proposal ?? 0) - (mockDeletedProposalId ? 1 : 0)
  );

  const handleMockDeleteProposal = (proposal: ProposalListItem) => {
    setMockDeletedProposalId(proposal.id);
    setSelectedProposal(null);

    notify('success', 'Proposal berhasil dihapus', {
      label: 'Undo',
      onClick: () => {
        setMockDeletedProposalId(null);
        notify('success', 'Penghapusan proposal dibatalkan');
      },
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
          <div className="mb-6">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              Dashboard & Direktori Proposal Kegiatan
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Kementerian Pendidikan Tinggi, Sains, dan Teknologi × Lembaga Pengelola Dana Pendidikan
            </p>
          </div>

          {/* 1. Ringkasan */}
          <section className="space-y-6">
            <div className="text-xs font-bold text-slate-500 tracking-wider uppercase">
              RINGKASAN KEGIATAN & REALISASI KEUANGAN
            </div>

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

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <FinancialStatsCard keuangan={summary?.keuangan} />
              <StageStatusCard
                stages={summary?.stage_stats ?? []}
                isLoading={summaryQuery.isLoading}
              />
            </div>
          </section>
        </div>

        {/* 2. Direktori proposal */}
        <section className="mt-8 rounded-3xl border border-slate-200 bg-slate-200/60 p-4 sm:p-6">
          <div className="mb-4 text-sm font-bold uppercase tracking-wider text-slate-500">
            PROPOSAL DIRECTORY
          </div>

          <ProposalFilters
            value={filters}
            onChange={updateFilters}
            options={optionsQuery.data}
            shownCount={visibleShownCount}
            totalCount={visibleTotalCount}
          />

          <ProposalTable
            proposals={visibleProposals}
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
        </section>

        {selectedProposal && (
          <ProposalDetailModal
            proposal={selectedProposal}
            onClose={() => setSelectedProposal(null)}
            onDelete={() => handleMockDeleteProposal(selectedProposal)}
          />
        )}
      </div>
    </DashboardLayout>
  );
};