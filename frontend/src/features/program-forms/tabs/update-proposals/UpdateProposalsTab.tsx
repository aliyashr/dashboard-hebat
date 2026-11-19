import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { getErrorMessage } from '../../../../lib/api';
import { useInvalidateDashboard } from '../../../../hooks/useInvalidateDashboard';
import { archiveProposals } from '../../../../services/admin';
import {
  ErrorState,
  EmptyState,
  LoadingState,
} from '../../../../components/ui/QueryState';
import {
  usePrograms,
  useProposals,
  useStageMasters,
} from '../../../../hooks/queries';
import { type Notify } from '../../shared';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';
import { BulkActionBar } from './BulkActionBar';
import { ProposalProgressTable } from './ProposalProgressTable';
import { useProposalProgressActions } from './useProposalProgressActions';
import { ProgramPicker } from '../../shared/ProgramPicker';
import { filterByScope, scopeHas, scopeIsEmpty, useAccess } from '../../../../hooks/useAccess';
import type { DirektoratScope } from '../../../../types/access';

function unionScope(a?: DirektoratScope, b?: DirektoratScope): DirektoratScope {
  if (a === 'ALL' || b === 'ALL') return 'ALL';
  return Array.from(new Set([...(a ?? []), ...(b ?? [])]));
}

/**
 * Tab 4: pindah tahap proposal (massal/individual) dan status pencairan dana.
 * `programId` (opsional): program dikunci, tanpa langkah pilih program (dipakai ruang Update Program & halaman Program).
 * Kontrol dibatasi permission per direktorat program: PROPOSAL_STAGE_UPDATE (pindah tahap),
 * PENCAIRAN_UPDATE (pencairan), PROPOSAL_UPLOAD (arsip). UPDATER lama punya semuanya -> tampilan sama.
 */
/**
 * `stageFilter` (opsional, aditif 20 Nov 2026, dari tombol cepat milestone tahap proposal): hanya proposal yang belum
 * mencapai tahap itu yang ditampilkan, dan target pindah massal langsung terisi tahap itu.
 */
export const UpdateProposalsTab: React.FC<{ notify: Notify; programId?: string; stageFilter?: { id: number; order: number; name: string } }> = ({ notify, programId: lockedProgramId, stageFilter }) => {
  const invalidate = useInvalidateDashboard();
  const programsQuery = usePrograms();
  const { scope } = useAccess();
  const stageScope = scope('proposal_stage_update');
  const pencairanScope = scope('pencairan_update');
  const archiveScope = scope('proposal_upload');
  const programs = filterByScope(programsQuery.data ?? [], unionScope(unionScope(stageScope, pencairanScope), archiveScope));

  const stagesQuery = useStageMasters('PROPOSAL');
  const proposalStages = stagesQuery.data ?? [];

  const [programId, setProgramId] = useState(lockedProgramId ?? '');
  const programDirektorat = programs.find((p) => p.id === programId)?.direktorat;
  // Mode "semua proposal": kontrol aktif bila cakupan mencakup semua direktorat (perilaku lama UPDATER).
  const capabilityFor = (s?: DirektoratScope) =>
    programDirektorat ? scopeHas(s, programDirektorat) : s === 'ALL' || !scopeIsEmpty(s);

  const actions = useProposalProgressActions(proposalStages, notify, {
    canMoveStage: capabilityFor(stageScope),
    canUpdatePencairan: capabilityFor(pencairanScope),
  });
  const canArchive = capabilityFor(archiveScope);

  const [showAllProposals, setShowAllProposals] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStageId, setBulkStageId] = useState<number | ''>(stageFilter?.id ?? '');

  // State khusus untuk fitur hapus proposal.
  const [deleteSelectedIds, setDeleteSelectedIds] = useState<string[]>([]);
  const [deletePopupOpen, setDeletePopupOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const selectedProgram = programs.find(
    (program) => program.id === programId
  );

  const useAllProposals = showAllProposals;

  const proposalsQuery = useProposals(
    {
      ...(programId ? { program_id: programId } : {}),
      limit: 100,
    },
    {
      enabled: useAllProposals || !!programId,
    }
  );

  const proposals = proposalsQuery.data?.data ?? [];
  const visibleProposals = proposals.filter((proposal) =>
    [stageScope, pencairanScope, archiveScope].some((s) => scopeHas(s, proposal.direktorat))
    && (!stageFilter || (proposal.tahap?.order ?? 0) < stageFilter.order),
  );
  const archivableProposals = visibleProposals.filter((proposal) => scopeHas(archiveScope, proposal.direktorat));
  const canMoveSelection = actions.canMoveStage && (selectedIds.length === 0 ||
    visibleProposals.filter((proposal) => selectedIds.includes(proposal.id))
      .every((proposal) => scopeHas(stageScope, proposal.direktorat)));

  const allSelected =
    visibleProposals.length > 0 && selectedIds.length === visibleProposals.length;

  const toggleAll = () =>
    setSelectedIds(
      allSelected ? [] : visibleProposals.map((proposal) => proposal.id)
    );

  const toggleOne = (id: string) =>
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );

  // =========================
  // DELETE PROPOSAL
  // =========================

  const allDeleteSelected =
    archivableProposals.length > 0 &&
    deleteSelectedIds.length === archivableProposals.length;

  const toggleDeleteAll = () => {
    setDeleteSelectedIds(
      allDeleteSelected
        ? []
        : archivableProposals.map((proposal) => proposal.id)
    );
  };

  const toggleDeleteOne = (id: string) => {
    setDeleteSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );
  };

  const handleArchiveSelected = async () => {
    const proposalIds = [...new Set(deleteSelectedIds)];
    if (proposalIds.length === 0) return;

    setIsArchiving(true);
    try {
      const result = await archiveProposals(proposalIds);
      await invalidate();
      setSelectedIds((prev) => prev.filter((id) => !proposalIds.includes(id)));
      setDeleteSelectedIds([]);
      setDeleteConfirmOpen(false);
      setDeletePopupOpen(false);
      notify('success', `${result.count} proposal berhasil diarsipkan`);
    } catch (error) {
      notify('error', getErrorMessage(error));
    } finally {
      setIsArchiving(false);
    }
  };

  const handleSelectProgram = (id: string) => {
    setProgramId(id);
    setShowAllProposals(false);
    setSelectedIds([]);
    setDeleteSelectedIds([]);
  };

  const handleSelectAllProposals = () => {
    setProgramId('');
    setShowAllProposals(true);
    setSelectedIds([]);
    setDeleteSelectedIds([]);
  };

  const handleBackToProgramSelection = () => {
    setProgramId(lockedProgramId ?? '');
    setShowAllProposals(false);
    setSelectedIds([]);
    setDeleteSelectedIds([]);
  };

  if (programsQuery.isLoading || stagesQuery.isLoading) {
    return <LoadingState />;
  }

  if (programsQuery.isError) {
    return (
      <ErrorState
        error={programsQuery.error}
        onRetry={() => programsQuery.refetch()}
      />
    );
  }

  if (stagesQuery.isError) {
    return (
      <ErrorState
        error={stagesQuery.error}
        onRetry={() => stagesQuery.refetch()}
      />
    );
  }

  const hasSelectedTarget = !!programId || showAllProposals;

  return (
    <>
      <div className="admin-program-form w-full max-w-none space-y-5 soft-panel p-5 sm:p-7">
        {hasSelectedTarget && !lockedProgramId && (
          <button
            type="button"
            onClick={handleBackToProgramSelection}
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Pilih program lain
          </button>
        )}
        {/* =========================
            PEMILIHAN PROGRAM
            ========================= */}
        {!hasSelectedTarget && (
          <ProgramPicker
            programs={programs}
            onSelect={handleSelectProgram}
            title="Pilih program"
            description="Pilih program untuk mengelola tahapan dan pencairan proposalnya, atau buka semua proposal sekaligus."
            renderMeta={(program) => <>{program.direktorat} · {program.sumber_dana} · {program.tahun_pelaksanaan}</>}
            renderAside={(program) => (
              <span className="shrink-0 rounded-full bg-[#eef3fb] px-3 py-1 text-sm font-semibold text-[#0b2447]">{program.total_proposal_count ?? 0} proposal</span>
            )}
            topAction={(
              <button
                type="button"
                onClick={handleSelectAllProposals}
                className="group flex w-full items-center justify-between gap-4 rounded-[22px] bg-[#0b2447] px-5 py-4 text-left text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
              >
                <span className="min-w-0">
                  <span className="block text-[16px] font-semibold">Semua Proposal</span>
                  <span className="mt-0.5 block text-sm text-blue-100">Lihat dan kelola seluruh proposal tanpa memilih program</span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 transition group-hover:translate-x-0.5" />
              </button>
            )}
          />
        )}

        {/* =========================
            TARGET YANG SEDANG DIPILIH
            ========================= */}
        {hasSelectedTarget && (
          <>
            <div className="rounded-[28px] bg-gradient-to-r from-[#0b2447] to-[#1e4fae] px-6 py-5 text-white shadow-lg shadow-blue-900/15">
              <h4 className="break-words text-2xl font-semibold tracking-tight">
                {showAllProposals
                  ? 'Seluruh Proposal'
                  : selectedProgram?.nama_program}
              </h4>
              {!showAllProposals && selectedProgram && (
                <div className="mt-1 text-sm text-blue-100">
                  {selectedProgram.direktorat} · {selectedProgram.sumber_dana}
                </div>
              )}
            </div>

            <BulkActionBar
              selectedCount={selectedIds.length}
              allSelected={allSelected}
              hasProposals={proposals.length > 0}
              onToggleAll={toggleAll}
              onDelete={() => {
                setDeleteSelectedIds(
                  selectedIds.filter((id) =>
                    archivableProposals.some(
                      (proposal) => proposal.id === id
                    )
                  )
                );
                setDeletePopupOpen(true);
              }}
              deleteDisabled={visibleProposals.length === 0}
              canDelete={canArchive && archivableProposals.length > 0}
              canMove={canMoveSelection}
              stages={proposalStages}
              stageId={bulkStageId}
              onStageChange={setBulkStageId}
              busy={actions.busy}
              saving={actions.isBulkSaving}
              onApply={() =>
                actions.moveMany(
                  selectedIds,
                  Number(bulkStageId),
                  () => setSelectedIds([])
                )
              }
            />

            <ProposalProgressTable
              proposals={visibleProposals}
              total={visibleProposals.length}
              stages={proposalStages}
              isLoading={proposalsQuery.isLoading}
              error={proposalsQuery.error}
              onRetry={() => proposalsQuery.refetch()}
              selectedIds={selectedIds}
              allSelected={allSelected}
              onToggleAll={toggleAll}
              onToggleOne={toggleOne}
              actions={actions}
            />
          </>
        )}
      </div>

      {/* Popup pilih proposal yang akan dihapus */}
      {deletePopupOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-proposal-title"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 p-5">
              <div>
                <h3
                  id="delete-proposal-title"
                  className="text-base font-extrabold text-slate-900"
                >
                  Hapus Proposal
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Pilih proposal yang akan diarsipkan dari daftar.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDeletePopupOpen(false);
                  setDeleteSelectedIds([]);
                }}
                aria-label="Tutup"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200/70 text-slate-700 transition hover:bg-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="border-b border-slate-100 px-5 py-3">
              <label className="flex cursor-pointer items-center gap-3 text-xs font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={allDeleteSelected}
                  onChange={toggleDeleteAll}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Pilih Semua Proposal
              </label>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <div className="space-y-2">
                {archivableProposals.map((proposal) => {
                  const checked = deleteSelectedIds.includes(proposal.id);

                  return (
                    <label
                      key={proposal.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
                        checked
                          ? 'border-red-300 bg-red-50/60'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDeleteOne(proposal.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-red-600 focus:ring-red-500"
                      />

                      <div className="min-w-0">
                        <div className="text-xs font-normal leading-relaxed text-slate-900">
                          {proposal.judul_proposal}
                        </div>

                        <div className="mt-1 text-xs text-slate-500">
                          {proposal.direktorat}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs font-semibold text-slate-500">
                {deleteSelectedIds.length > 0
                  ? `${deleteSelectedIds.length} proposal dipilih`
                  : 'Belum ada proposal dipilih'}
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setDeletePopupOpen(false);
                    setDeleteSelectedIds([]);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-100 sm:w-auto"
                >
                  Batal
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (deleteSelectedIds.length === 0) return;

                    setDeletePopupOpen(false);
                    setDeleteConfirmOpen(true);
                  }}
                  disabled={deleteSelectedIds.length === 0}
                  className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  Hapus {deleteSelectedIds.length} Proposal
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Konfirmasi penghapusan */}
      <ConfirmModal
        open={deleteConfirmOpen}
        title="Arsipkan Proposal?"
        message={
          <>
            Proposal terpilih akan disembunyikan dari daftar, tetapi datanya tetap tersimpan. Lanjutkan mengarsipkan{' '}
            <strong className="font-bold text-slate-700">
              {deleteSelectedIds.length} proposal
            </strong>
            ?
          </>
        }
        confirmLabel="Arsipkan Proposal"
        onConfirm={handleArchiveSelected}
        busy={isArchiving}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setDeletePopupOpen(true);
        }}
      />
    </>
  );
};
