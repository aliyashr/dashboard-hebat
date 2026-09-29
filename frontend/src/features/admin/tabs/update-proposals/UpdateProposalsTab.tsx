import React, { useEffect, useState } from 'react';
import { Layers, X } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import {
  usePrograms,
  useProposals,
  useStageMasters,
} from '../../../../hooks/queries';
import { type Notify, ProgramSelect } from '../../shared';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';
import { BulkActionBar } from './BulkActionBar';
import { ProposalProgressTable } from './ProposalProgressTable';
import { useProposalProgressActions } from './useProposalProgressActions';

/** Tab 4: pindah tahap proposal (massal/individual) dan status pencairan dana. */
export const UpdateProposalsTab: React.FC<{ notify: Notify }> = ({ notify }) => {
  const programsQuery = usePrograms();
  const programs = programsQuery.data ?? [];

  const stagesQuery = useStageMasters('PROPOSAL');
  const proposalStages = stagesQuery.data ?? [];

  const actions = useProposalProgressActions(proposalStages, notify);

  const [programId, setProgramId] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStageId, setBulkStageId] = useState<number | ''>('');

  // State khusus untuk fitur hapus proposal.
  const [deleteSelectedIds, setDeleteSelectedIds] = useState<string[]>([]);
  const [deletePopupOpen, setDeletePopupOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [mockDeletedIds, setMockDeletedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!programId && programs.length) {
      setProgramId(programs[0].id);
    }
  }, [programs, programId]);

  useEffect(() => {
    if (bulkStageId === '' && proposalStages.length) {
      setBulkStageId(proposalStages[0].id);
    }
  }, [proposalStages, bulkStageId]);

  const proposalsQuery = useProposals(
    {
      program_id: programId,
      limit: 100,
    },
    {
      enabled: !!programId,
    }
  );

  const proposals = proposalsQuery.data?.data ?? [];

  const visibleProposals = proposals.filter(
    (proposal) => !mockDeletedIds.includes(proposal.id)
  );

  const allSelected =
    proposals.length > 0 && selectedIds.length === proposals.length;

  const toggleAll = () =>
    setSelectedIds(
      allSelected ? [] : proposals.map((proposal) => proposal.id)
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
    visibleProposals.length > 0 &&
    deleteSelectedIds.length === visibleProposals.length;

  const toggleDeleteAll = () => {
    setDeleteSelectedIds(
      allDeleteSelected
        ? []
        : visibleProposals.map((proposal) => proposal.id)
    );
  };

  const toggleDeleteOne = (id: string) => {
    setDeleteSelectedIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );
  };

  const handleMockDelete = () => {
    const idsToDelete = [...deleteSelectedIds];

    setMockDeletedIds((prev) => [
      ...prev,
      ...idsToDelete.filter((id) => !prev.includes(id)),
    ]);

    setSelectedIds((prev) =>
      prev.filter((id) => !idsToDelete.includes(id))
    );

    setDeleteSelectedIds([]);
    setDeleteConfirmOpen(false);

    notify('success', 'Proposal berhasil dihapus', {
      label: 'Undo',
      onClick: () => {
        setMockDeletedIds((prev) =>
          prev.filter((id) => !idsToDelete.includes(id))
        );

        notify('success', 'Penghapusan proposal dibatalkan');
      },
    });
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

  return (
    <>
      <div className="w-full max-w-none space-y-6 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Layers className="h-5 w-5 text-blue-600" />
              Update Massal & Individual Progres Proposal (
              {proposalStages.length} Tahapan)
            </h3>

            <p className="mt-0.5 text-xs text-slate-500">
              Pilih program, centang proposal, lalu pindahkan tahap atau ubah
              status pencairan dana.
            </p>
          </div>

          <ProgramSelect
            programs={programs}
            value={programId}
            showProposalCount
            onChange={(id) => {
              setProgramId(id);
              setSelectedIds([]);
              setDeleteSelectedIds([]);
            }}
          />
        </div>

        <BulkActionBar
          selectedCount={selectedIds.length}
          allSelected={allSelected}
          hasProposals={proposals.length > 0}
          onToggleAll={toggleAll}
          onDelete={() => {
            setDeleteSelectedIds(
              selectedIds.filter((id) =>
              visibleProposals.some((proposal) => proposal.id === id)
              )
            );
            setDeletePopupOpen(true);
        }}
          deleteDisabled={visibleProposals.length === 0}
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
                  Pilih proposal yang ingin dihapus dari daftar.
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
                {visibleProposals.map((proposal) => {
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
                        <div className="text-xs font-extrabold leading-relaxed text-slate-900">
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
        title="Hapus Proposal?"
        message={
          <>
            Apakah Anda yakin ingin menghapus{' '}
            <strong className="font-bold text-slate-700">
              {deleteSelectedIds.length} proposal
            </strong>
            ?
          </>
        }
        confirmLabel="Hapus Proposal"
        onConfirm={handleMockDelete}
        onCancel={() => {
          setDeleteConfirmOpen(false);
          setDeletePopupOpen(true);
        }}
      />
    </>
  );
};