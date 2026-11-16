import React, { useState } from 'react';
import { ArrowLeft, Clock, ArrowRight, Layers, Search, X } from 'lucide-react';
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
import { AdminBlueHeader } from '../../components/AdminBlueHeader';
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
export const UpdateProposalsTab: React.FC<{ notify: Notify; programId?: string }> = ({ notify, programId: lockedProgramId }) => {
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

  const [programSearch, setProgramSearch] = useState('');
  const [showAllProposals, setShowAllProposals] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStageId, setBulkStageId] = useState<number | ''>('');

  // State khusus untuk fitur hapus proposal.
  const [deleteSelectedIds, setDeleteSelectedIds] = useState<string[]>([]);
  const [deletePopupOpen, setDeletePopupOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);

  const selectedProgram = programs.find(
    (program) => program.id === programId
  );

  const normalizedSearch = programSearch.trim().toLocaleLowerCase('id');

  const matchingPrograms = programs.filter((program) =>
    [
      program.nama_program,
      program.direktorat,
      program.sumber_dana,
      String(program.tahun_pelaksanaan),
    ].some((value) =>
      value.toLocaleLowerCase('id').includes(normalizedSearch)
    )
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
    [stageScope, pencairanScope, archiveScope].some((s) => scopeHas(s, proposal.direktorat)),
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
    setProgramSearch('');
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
    setProgramSearch('');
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
      <div className="admin-program-form w-full max-w-none space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        {/* Header utama — hanya muncul setelah program/proposal dipilih */}
        {hasSelectedTarget && (
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <Layers className="h-5 w-5 text-blue-600" />
                Update Massal &amp; Individual Progres Proposal ({proposalStages.length} Tahapan)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Pilih program, centang proposal, lalu pindahkan tahap atau ubah status pencairan dana.
              </p>
            </div>
              {!lockedProgramId && (
              <button
                type="button"
                onClick={handleBackToProgramSelection}
                className="inline-flex min-h-10 items-center justify-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:self-auto"
              >
                <ArrowLeft className="h-4 w-4" />
                Pilih Program Lain
              </button>
              )}
          </div>
        )}
        {/* =========================
            PEMILIHAN PROGRAM
            ========================= */}
        {!hasSelectedTarget && (
          <section
            aria-label="Pilih program untuk update proposal atau lihat semua"
            className="space-y-3"
          >
            <AdminBlueHeader
              title={<span className="flex items-center gap-2"><Clock className="h-5 w-5 shrink-0 text-white" />Pilih Program untuk Update Proposal</span>}
              description="Pilih program, lalu kelola detail dan tahapan proposalnya."
            />

            {/* Pencarian program */}
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

              <span className="sr-only">Cari program</span>

              <input
                type="search"
                value={programSearch}
                onChange={(event) => setProgramSearch(event.target.value)}
                placeholder="Cari nama program, direktorat, atau tahun..."
                className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </label>

            {/* Semua Proposal */}
            <button
              type="button"
              onClick={handleSelectAllProposals}
              className="group flex min-h-24 w-full items-center justify-between gap-4 rounded-xl border border-blue-200 bg-[#f8fafc] bg-gradient-to-r px-5 py-4 text-left shadow-sm transition hover:from-blue-900/95 hover:via-blue-800/90 hover:to-blue-700/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span className="min-w-0">
                <span className="block text-base font-bold text-blue-950 transition-colors group-hover:text-white">
                  Semua Proposal
                </span>
                <span className="mt-1 block text-xs text-slate-600 transition-colors group-hover:text-blue-100">
                  Lihat dan kelola seluruh proposal tanpa memilih program
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-blue-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
            </button>

            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold">Program aktif</span>
              <span>
                {matchingPrograms.length} dari {programs.length}
              </span>
            </div>

            {matchingPrograms.length === 0 ? (
              <EmptyState label="Tidak ada program yang cocok dengan pencarian." />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {matchingPrograms.map((program) => (
                  <button
                    key={program.id}
                    type="button"
                    onClick={() => handleSelectProgram(program.id)}
                    className="group flex min-h-24 w-full items-center justify-between gap-4 rounded-xl border border-blue-200 bg-[#f8fafc] bg-gradient-to-r px-4 py-3 text-left text-blue-950 shadow-sm transition hover:from-blue-900/95 hover:via-blue-800/90 hover:to-blue-700/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-base font-bold text-blue-950 transition-colors group-hover:text-white">
                        {program.nama_program}
                      </span>

                      <span className="mt-1 block text-xs text-slate-600 transition-colors group-hover:text-blue-100">
                        {program.direktorat}{' '}
                        <span aria-hidden="true">·</span>{' '}
                        {program.sumber_dana}{' '}
                      </span>

                      <span className="mt-1 block truncate text-xs text-slate-600 transition-colors group-hover:text-blue-100">
                        {program.total_proposal_count ?? 0} proposal
                      </span>
                    </span>

                    <ArrowRight className="h-4 w-4 shrink-0 text-blue-500 transition group-hover:translate-x-0.5 group-hover:text-white" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* =========================
            TARGET YANG SEDANG DIPILIH
            ========================= */}
        {hasSelectedTarget && (
          <>
            <div className="relative isolate overflow-hidden rounded-2xl border border-blue-200 bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] px-5 py-4 text-white shadow-md">
              <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/5 blur-xl" />
              <div aria-hidden="true" className="pointer-events-none absolute right-10 top-1/2 h-36 w-36 -translate-y-1/2 rounded-full border border-white/10 bg-white/5" />
              <h4 className="relative break-words text-lg font-extrabold">
                {showAllProposals
                  ? 'Seluruh Proposal'
                  : selectedProgram?.nama_program}
              </h4>
              {!showAllProposals && selectedProgram && (
                <div className="relative mt-2 text-xs text-blue-100">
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

                        <div className="mt-1 text-[11px] text-slate-500">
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
