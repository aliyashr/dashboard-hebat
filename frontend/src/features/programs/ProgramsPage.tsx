import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ErrorState } from '../../components/ui/QueryState';
import { useAccess } from '../../hooks/useAccess';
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
import { ProgramDetailModal, type ProgramDetailTab } from './components/detail/ProgramDetailModal';
import { AdminNotification, useNotification, useArchiveProgram } from '../program-forms';
import { useProgramQueueIndicators } from './hooks/useProgramRead';
import { getErrorMessage } from '../../lib/api';

import {
  buildBudgetStats,
  buildDirektoratProgress,
} from './lib/programStats';

const INITIAL_FILTERS: ProgramFilterState = {
  search: '',
  direktorat: 'ALL',
  sumberDana: 'ALL',
  status: 'ALL',
  tahun: 'ALL',
};

export const ProgramsPage: React.FC = () => {
  const { scope } = useAccess();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<ProgramListItem | null>(null);
  const [previewTab, setPreviewTab] = useState<ProgramDetailTab>('timeline');
  const { notification, notify, dismiss } = useNotification();
  const archive = useArchiveProgram();

  const viewScope = scope('view');
  const operatorDirektorat = viewScope !== 'ALL' && viewScope?.length === 1 ? viewScope[0] : null;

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
    tahun_anggaran: filters.tahun === 'ALL' ? undefined : filters.tahun,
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
  const queue = useProgramQueueIndicators(visibleFilteredPrograms.map((program) => program.id));
  const years = useMemo(() => [...new Set(programs.map((program) => program.tahun_pelaksanaan))].sort((a, b) => b - a), [programs]);

  const direktoratOptions = useMemo(
    () =>
      ['DPPM', 'DHK', 'DBTPP'].filter((dir) => viewScope === 'ALL' || viewScope?.includes(dir as never)),
    [viewScope],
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
      `/program/${program.id}`,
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
      {notification && <AdminNotification notification={notification} onDismiss={dismiss} />}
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

        <div className="grid grid-cols-1 items-stretch gap-5 2xl:grid-cols-2">
          {operatorDirektorat ? (
            <>
              <div className="min-w-0">
                <OperatorBudgetCard
                  directorate={operatorDirektorat}
                  stats={budgetStats}
                  totalAnggaran={toMiliar(
                    summary?.anggaran_overlay.total_pagu,
                  )}
                  totalRealisasi={toMiliar(
                    summary?.anggaran_overlay.total_realisasi,
                  )}
                />
              </div>

              <div className="min-w-0">
                <OperatorProgramStatusCard
                  directorate={operatorDirektorat}
                  counts={summary?.status_count}
                  isLoading={summaryQuery.isLoading}
                  error={summaryQuery.error}
                  onRetry={() => summaryQuery.refetch()}
                  onFilterStatus={(status) =>
                    scrollToDirectory({
                      status,
                    })
                  }
                />
              </div>
            </>
          ) : (
            <>
              <div className="min-w-0">
                <BudgetDistributionCard
                  stats={budgetStats}
                  totalAnggaran={toMiliar(
                    summary?.anggaran_overlay.total_pagu,
                  )}
                  totalRealisasi={toMiliar(
                    summary?.anggaran_overlay.total_realisasi,
                  )}
                />
              </div>

              <div className="min-w-0">
                <DirektoratProgressCard
                  stats={dirProgressStats}
                  isLoading={allProgramsQuery.isLoading}
                  isSuccess={allProgramsQuery.isSuccess}
                  error={allProgramsQuery.error}
                  onRetry={() => allProgramsQuery.refetch()}
                  onSelectDirektorat={(direktorat) =>
                    scrollToDirectory({
                      direktorat,
                    })
                  }
                />
              </div>
            </>
          )}
        </div>
      </section>

      {/* =====================================================
          2. DIREKTORI PROGRAM
      ====================================================== */}
      <section
        ref={directoryRef}
        className="mt-4 scroll-mt-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6"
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
          yearOptions={years}
        />

        <div className="font-scale-up">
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
            onPreview={(program) => { setPreviewTab('timeline'); setPreview(program); }}
            queueCounts={queue.data}
          />
        </div>
      </section>
      {preview && <ProgramDetailModal program={preview} tab={previewTab} onTabChange={setPreviewTab} onClose={() => setPreview(null)}
        notify={notify} isDeleting={archive.isPending} onDelete={() => archive.mutate(preview.id, {
          onSuccess: () => { setPreview(null); notify('success', 'Program berhasil diarsipkan.'); },
          onError: (error) => notify('error', getErrorMessage(error)),
        })} />}
    </DashboardLayout>
  );
};

export default ProgramsPage;
