import React, { useState } from 'react';
import { ErrorState, LoadingState } from '../../../../components/ui/QueryState';
import { useProposalDetail } from '../../../../hooks/queries';
import type { ProposalListItem } from '../../../../types/api';
import { ProposalAbstractCard } from './ProposalAbstractCard';
import { ProposalDetailHeader } from './ProposalDetailHeader';
import { ProposalDisbursement } from './ProposalDisbursement';
import { ProposalInfoGrid } from './ProposalInfoGrid';
import { ProposalStageList } from './ProposalStageList';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';

/** Modal detail proposal: abstrak, informasi, tahapan, dan pencairan. */
export const ProposalDetailModal: React.FC<{
  proposal: ProposalListItem;
  onClose: () => void;
  onDelete: () => void;
}> = ({ proposal, onClose, onDelete }) => {
  const detailQuery = useProposalDetail(proposal.id);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const detail = detailQuery.data;
  const info = detail?.informasi;

  const handleMockDelete = () => {
    console.log('[MOCK DELETE PROPOSAL]', {
      proposalId: proposal.id,
      proposalTitle: proposal.judul_proposal,
    });

    setDeleteOpen(false);
    onDelete();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
        <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
          <ProposalDetailHeader
            proposal={proposal}
            tahun={info?.tahun}
            onClose={onClose}
            onDelete={() => setDeleteOpen(true)}
          />

          <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
            {detailQuery.isLoading && <LoadingState label="Memuat detail proposal..." />}
            {detailQuery.isError && <ErrorState error={detailQuery.error} onRetry={() => detailQuery.refetch()} />}

            {detail && info && (
              <>
                <ProposalAbstractCard info={info} />
                <ProposalInfoGrid info={info} />
                <ProposalStageList stages={detail.tahapan} />
                <ProposalDisbursement pencairan={detail.pencairan} />
              </>
            )}
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={deleteOpen}
        title="Hapus Proposal?"
        message={
          <>
            Apakah Anda ingin menghapus proposal{' '}
            <strong className="font-bold text-slate-700">
              {proposal.judul_proposal}
            </strong>
            ?
          </>
        }
        confirmLabel="Hapus Proposal"
        onConfirm={handleMockDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </>
  );
};