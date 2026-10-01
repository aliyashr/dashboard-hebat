import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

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
import {
  ProgramFilters,
  type ProgramFilterState,
} from './components/ProgramFilters';
import { ProgramSummaryCards } from './components/ProgramSummaryCards';
import { ProgramTable } from './components/ProgramTable';

import {
  buildBudgetStats,
  buildDirektoratProgress,
} from './lib/programStats';

const INITIAL_FILTERS: ProgramFilterState = {
  search: '',
  direktorat: 'ALL',
  sumberDana: 'ALL',
  status: 'ALL',
};

export const ProgramsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const operatorDirektorat =
    user?.role === 'OPERATOR'
      ? user.operatorDirektorat
      : null;

  const [filters, setFilters] =
    useState<ProgramFilterState>(
      INITIAL_FILTERS,
    );

  const directoryRef =
    useRef<HTMLElement>(null);

  const updateFilters = (
    patch: Partial<ProgramFilterState>,
  ) => {
    setFilters((current) => ({
      ...current,
      ...patch,
    }));
  };

  const debouncedSearch = useDebounce(
    filters.search.trim(),
  );

  const summaryQuery =
    useProgramSummary();

  const allProgramsQuery =
    usePrograms();

  const filteredQuery = usePrograms({
    search: debouncedSearch,
    direktorat: filters.direktorat,
    sumber_dana: filters.sumberDana,
    status: filters.status,
  });

  const summary =
    summaryQuery.data;

  const programs =
    allProgramsQuery.data ?? [];

  const filteredPrograms =
    filteredQuery.data ?? [];

  const visiblePrograms =
    programs;

  const visibleFilteredPrograms =
    filteredPrograms;

  const direktoratOptions = useMemo(
    () =>
      Array.from(
        new Set(
          programs.map(
            (program) =>
              program.direktorat,
          ),
        ),
      ).sort(),
    [programs],
  );

  const budgetStats = useMemo(
    () => buildBudgetStats(summary),
    [summary],
  );

  const dirProgressStats = useMemo(
    () =>
      buildDirektoratProgress(
        programs,
      ),
    [programs],
  );

  /**
   * DETAIL PROGRAM
   *
   * Sebelumnya:
   * - setSelectedId(...)
   * - membuka ProgramDetailModal
   *
   * Sekarang:
   * - langsung pindah ke halaman
   *   /programs/:id
   */
  const openProgram = (
    program: ProgramListItem,
  ) => {
    navigate(
      `/programs/${program.id}`,
    );
  };

  const scrollToDirectory = (
    patch: Partial<ProgramFilterState>,
  ) => {
    updateFilters(patch);

    directoryRef.current?.scrollIntoView(
      {
        behavior: 'smooth',
        block: 'start',
      },
    );
  };

  return (
    <DashboardLayout>
      {/* =====================================================
          HEADER
      ====================================================== */}
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Direktori Program Kegiatan
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Lihat ringkasan dan detail program
          kegiatan Direktorat Jenderal Riset
          dan Pengembangan
        </p>
      </div>

      {/* =====================================================
          1. KARTU METRIK & WIDGET
      ====================================================== */}
      <section className="space-y-4">

        {summaryQuery.isError && (
          <ErrorState
            error={summaryQuery.error}
            onRetry={() =>
              summaryQuery.refetch()
            }
            className="rounded-2xl bg-red-50"
          />
        )}

        <ProgramSummaryCards
          summary={summary}
          isLoading={
            summaryQuery.isLoading
          }
          operatorDirektorat={
            operatorDirektorat
          }
          onShowAll={() =>
            scrollToDirectory({
              status: 'ALL',
              direktorat: 'ALL',
            })
          }
          onFilterStatus={(status) =>
            scrollToDirectory({
              status,
            })
          }
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">

          {operatorDirektorat ? (
            <>
              <OperatorBudgetCard
                directorate={
                  operatorDirektorat
                }
                stats={budgetStats}
                totalAnggaran={toMiliar(
                  summary?.anggaran_overlay
                    .total_pagu,
                )}
                totalRealisasi={toMiliar(
                  summary?.anggaran_overlay
                    .total_realisasi,
                )}
              />

              <OperatorProgramStatusCard
                directorate={
                  operatorDirektorat
                }
                counts={
                  summary?.status_count
                }
                isLoading={
                  summaryQuery.isLoading
                }
                error={
                  summaryQuery.error
                }
                onRetry={() =>
                  summaryQuery.refetch()
                }
                onFilterStatus={(
                  status,
                ) =>
                  scrollToDirectory({
                    status,
                  })
                }
              />
            </>
          ) : (
            <>
              <BudgetDistributionCard
                stats={budgetStats}
                totalAnggaran={toMiliar(
                  summary?.anggaran_overlay
                    .total_pagu,
                )}
                totalRealisasi={toMiliar(
                  summary?.anggaran_overlay
                    .total_realisasi,
                )}
              />

              <DirektoratProgressCard
                stats={dirProgressStats}
                isLoading={
                  allProgramsQuery.isLoading
                }
                isSuccess={
                  allProgramsQuery.isSuccess
                }
                error={
                  allProgramsQuery.error
                }
                onRetry={() =>
                  allProgramsQuery.refetch()
                }
                onSelectDirektorat={(
                  direktorat,
                ) =>
                  scrollToDirectory({
                    direktorat,
                  })
                }
              />
            </>
          )}

        </div>
      </section>

      {/* =====================================================
          2. DIREKTORI PROGRAM
      ====================================================== */}
      <section
        ref={directoryRef}
        className="mt-4 scroll-mt-4 rounded-3xl border border-slate-200 bg-slate-200/60 p-4 sm:p-6"
      >
        <ProgramFilters
          value={filters}
          onChange={updateFilters}
          direktoratOptions={
            direktoratOptions
          }
          shownCount={
            visibleFilteredPrograms.length
          }
          totalCount={
            visiblePrograms.length
          }
        />

        <ProgramTable
          programs={
            visibleFilteredPrograms
          }
          isLoading={
            filteredQuery.isLoading
          }
          error={
            filteredQuery.error
          }
          onRetry={() =>
            filteredQuery.refetch()
          }
          onOpen={openProgram}
        />
      </section>
    </DashboardLayout>
  );
};

export default ProgramsPage;