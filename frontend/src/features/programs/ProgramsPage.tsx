import React, { useMemo, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ErrorState } from '../../components/ui/QueryState';
import { usePrograms, useProgramSummary } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import { toMiliar } from '../../lib/format';
import type { ProgramListItem } from '../../types/api';
import { BudgetDistributionCard } from './components/BudgetDistributionCard';
import { DirektoratProgressCard } from './components/DirektoratProgressCard';
import { ProgramFilters, type ProgramFilterState } from './components/ProgramFilters';
import { ProgramSummaryCards } from './components/ProgramSummaryCards';
import { ProgramTable } from './components/ProgramTable';
import { ProgramDetailModal, type ProgramDetailTab } from './components/detail/ProgramDetailModal';
import { buildBudgetStats, buildDirektoratProgress } from './lib/programStats';

const INITIAL_FILTERS: ProgramFilterState = { search: '', direktorat: 'ALL', sumberDana: 'ALL', status: 'ALL' };

export const ProgramsPage: React.FC = () => {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const updateFilters = (patch: Partial<ProgramFilterState>) => setFilters((f) => ({ ...f, ...patch }));
  const debouncedSearch = useDebounce(filters.search.trim());

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<ProgramDetailTab>('timeline');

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

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Dashboard & Direktori Program</h1>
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
          onShowAll={() => updateFilters({ status: 'ALL', direktorat: 'ALL' })}
          onFilterStatus={(status) => updateFilters({ status })}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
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
            onSelectDirektorat={(direktorat) => updateFilters({ direktorat })}
          />
        </div>
      </section>

      {/* 2. Direktori program */}
      <section className="mt-8 bg-slate-200/60 p-6 rounded-3xl border border-slate-200">
        <div className="text-sm font-bold text-slate-500 tracking-wider uppercase mb-4">PROGRAM DIRECTORY</div>
        <ProgramFilters
          value={filters}
          onChange={updateFilters}
          direktoratOptions={direktoratOptions}
          shownCount={filteredPrograms.length}
          totalCount={programs.length}
        />
        <ProgramTable
          programs={filteredPrograms}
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
        />
      )}
    </DashboardLayout>
  );
};
