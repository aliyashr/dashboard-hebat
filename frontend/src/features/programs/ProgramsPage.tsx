import React, { useMemo, useRef, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ErrorState } from '../../components/ui/QueryState';
import { useAuth } from '../../context/AuthContext';
import { usePrograms, useProgramSummary } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import { toMiliar } from '../../lib/format';
import type { ProgramListItem } from '../../types/api';
import { BudgetDistributionCard } from './components/BudgetDistributionCard';
import { DirektoratProgressCard } from './components/DirektoratProgressCard';
import { OperatorBudgetCard } from './components/OperatorBudgetCard';
import { OperatorProgramStatusCard } from './components/OperatorProgramStatusCard';
import { ProgramFilters, type ProgramFilterState } from './components/ProgramFilters';
import { ProgramSummaryCards } from './components/ProgramSummaryCards';
import { ProgramTable } from './components/ProgramTable';
import { ProgramDetailModal, type ProgramDetailTab } from './components/detail/ProgramDetailModal';
import { buildBudgetStats, buildDirektoratProgress } from './lib/programStats';
import { AdminNotification } from '../admin/components/AdminNotification';
import { useNotification } from '../admin/hooks/useNotification';
import { useArchiveProgram } from './useArchiveProgram';
import { getErrorMessage } from '../../lib/api';

const INITIAL_FILTERS: ProgramFilterState = { search: '', direktorat: 'ALL', sumberDana: 'ALL', status: 'ALL' };

export const ProgramsPage: React.FC = () => {
  const { user } = useAuth();
  const operatorDirektorat = user?.role === 'OPERATOR' ? user.operatorDirektorat : null;
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const { notification, notify, dismiss } = useNotification();
  const archiveMutation = useArchiveProgram();
  const updateFilters = (patch: Partial<ProgramFilterState>) => setFilters((f) => ({ ...f, ...patch }));
  const debouncedSearch = useDebounce(filters.search.trim());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<ProgramDetailTab>('timeline');
  const directoryRef = useRef<HTMLElement>(null);

  const summaryQuery = useProgramSummary();
  const allProgramsQuery = usePrograms();
  const filteredQuery = usePrograms({
    search: debouncedSearch,
    direktorat: filters.direktorat,
    sumber_dana: filters.sumberDana,
    status: filters.status,
  });

  const summary = summaryQuery.data;
  const programs = allProgramsQuery.data ?? [];
  const filteredPrograms = filteredQuery.data ?? [];
  const visiblePrograms = programs;
  const visibleFilteredPrograms = filteredPrograms;

  const direktoratOptions = useMemo(() => Array.from(new Set(programs.map((p) => p.direktorat))).sort(), [programs]);
  const budgetStats = useMemo(() => buildBudgetStats(summary), [summary]);
  const dirProgressStats = useMemo(() => buildDirektoratProgress(programs), [programs]);

  // Selalu ambil versi terbaru dari list agar modal ikut berubah setelah diedit
  const selectedProgram =
    programs.find((p) => p.id === selectedId) ?? filteredPrograms.find((p) => p.id === selectedId) ?? null;

  const openProgram = (prog: ProgramListItem) => {
    setSelectedId(prog.id);
    setModalTab('timeline');
  };

  const handleArchiveProgram = (program: ProgramListItem) => {
    archiveMutation.mutate(program.id, {
      onSuccess: () => {
        setSelectedId(null);
        notify('success', `Program "${program.nama_program}" berhasil diarsipkan.`);
      },
      onError: (error) => notify('error', getErrorMessage(error)),
    });
  };

  const scrollToDirectory = (patch: Partial<ProgramFilterState>) => {
    updateFilters(patch);
    directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <DashboardLayout>
      {notification && (
        <AdminNotification
          notification={notification}
          onDismiss={dismiss}
        />
      )}
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">Dashboard & Direktori Program</h1>
      </div>

      {/* 1. Kartu metrik & widget */}
      <section className="space-y-6">
        <div className="text-sm font-bold text-slate-500 tracking-wider uppercase">DASHBOARD PROGRAM</div>

        {summaryQuery.isError && (
          <ErrorState error={summaryQuery.error} onRetry={() => summaryQuery.refetch()} className="bg-red-50 rounded-2xl" />
        )}

        <ProgramSummaryCards
          summary={summary}
          isLoading={summaryQuery.isLoading}
          operatorDirektorat={operatorDirektorat}
          onShowAll={() => scrollToDirectory({ status: 'ALL', direktorat: 'ALL' })}
          onFilterStatus={(status) => scrollToDirectory({ status })}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {operatorDirektorat ? (
            <>
              <OperatorBudgetCard
                directorate={operatorDirektorat}
                stats={budgetStats}
                totalAnggaran={toMiliar(summary?.anggaran_overlay.total_pagu)}
                totalRealisasi={toMiliar(summary?.anggaran_overlay.total_realisasi)}
              />
              <OperatorProgramStatusCard
                directorate={operatorDirektorat}
                counts={summary?.status_count}
                isLoading={summaryQuery.isLoading}
                error={summaryQuery.error}
                onRetry={() => summaryQuery.refetch()}
                onFilterStatus={(status) => scrollToDirectory({ status })}
              />
            </>
          ) : (
            <>
              <BudgetDistributionCard
                stats={budgetStats}
                totalAnggaran={toMiliar(summary?.anggaran_overlay.total_pagu)}
                totalRealisasi={toMiliar(summary?.anggaran_overlay.total_realisasi)}
              />
              <DirektoratProgressCard
                stats={dirProgressStats}
                isLoading={allProgramsQuery.isLoading}
                isSuccess={allProgramsQuery.isSuccess}
                error={allProgramsQuery.error}
                onRetry={() => allProgramsQuery.refetch()}
                onSelectDirektorat={(direktorat) => scrollToDirectory({ direktorat })}
              />
            </>
          )}
        </div>
      </section>

      {/* 2. Direktori program */}
      <section ref={directoryRef} className="mt-8 scroll-mt-4 rounded-3xl border border-slate-200 bg-slate-200/60 p-4 sm:p-6">
        <div className="text-sm font-bold text-slate-500 tracking-wider uppercase mb-4">PROGRAM DIRECTORY</div>
        <ProgramFilters
          value={filters}
          onChange={updateFilters}
          direktoratOptions={direktoratOptions}
          shownCount={visibleFilteredPrograms.length}
          totalCount={visiblePrograms.length}
        />
        <ProgramTable
          programs={visibleFilteredPrograms}
          isLoading={filteredQuery.isLoading}
          error={filteredQuery.error}
          onRetry={() => filteredQuery.refetch()}
          onOpen={openProgram}
        />
      </section>

      {/* 3. Modal drill-down */}
      {selectedProgram && (
        <ProgramDetailModal
          program={selectedProgram}
          tab={modalTab}
          onTabChange={setModalTab}
          onClose={() => setSelectedId(null)}
          onDelete={() => handleArchiveProgram(selectedProgram)}
          notify={notify}
          isDeleting={archiveMutation.isPending}
        />
      )}
    </DashboardLayout>
  );
};
