import React, { useState } from 'react';
import { Clock, Layers } from 'lucide-react';
import { ConfirmModal } from '../../../../components/ui/ConfirmModal';
import { useAuth } from '../../../../context/AuthContext';
import { useProgramStages } from '../../../../hooks/queries';
import type { ProgramListItem } from '../../../../types/api';
import { EditProgramModal } from '../edit/EditProgramModal';
import { ProgramDetailHeader } from './ProgramDetailHeader';
import { ProgramProposalsTab } from './ProgramProposalsTab';
import { ProgramTimelineTab } from './ProgramTimelineTab';
import type { Notify } from '../../../admin/shared';

export type ProgramDetailTab = 'timeline' | 'proposals';

const TabButton: React.FC<{
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ active, onClick, children }) => (
  <button
    onClick={onClick}
    className={`py-3.5 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
      active
        ? 'border-blue-600 text-blue-600'
        : 'border-transparent text-slate-500 hover:text-slate-800'
    }`}
  >
    {children}
  </button>
);

/** Modal drill-down program: timeline tahapan & daftar proposal. */
export const ProgramDetailModal: React.FC<{
  program: ProgramListItem;
  tab: ProgramDetailTab;
  onTabChange: (tab: ProgramDetailTab) => void;
  onClose: () => void;
  onDelete: () => void;
  notify: Notify;
  isDeleting?: boolean;
}> = ({
  program,
  tab,
  onTabChange,
  onClose,
  onDelete,
  notify,
  isDeleting = false,
}) => {
  const { user } = useAuth();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);

  const stagesQuery = useProgramStages(program.id);
  const stages = stagesQuery.data ?? [];

  const stageCount = stages.length;

  const canEdit = user?.role === 'UPDATER' || user?.role === 'OPERATOR';
  const canViewProposals = user?.role !== 'OPERATOR';

  const releaseReadyStage = stages.find(
    (stage) => ['SK Dirjen Penetapan Juknis', 'Panduan'].includes(stage.stage_name),
  );

  const callForProposalStage = stages.find((stage) => stage.stage_name === 'Call for Proposal');

  const canReleaseProgram =
    Boolean(releaseReadyStage?.actual_end) ||
    Boolean(callForProposalStage?.is_current);

  const handleArchive = () => {
    onDelete();
  };

  const handleMockRelease = () => {
    setReleaseOpen(false);
    notify('success', 'Program berhasil dirilis');
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">

          <ProgramDetailHeader
            program={program}
            canEdit={canEdit}
            canRelease={canReleaseProgram}
            onEdit={() => setEditOpen(true)}
            onDelete={() => setDeleteOpen(true)}
            onRelease={() => setReleaseOpen(true)}
            onBack={onClose}
          />

          {editOpen && (
            <EditProgramModal
              programId={program.id}
              operatorDirektorat={
                user?.role === 'OPERATOR'
                  ? user.operatorDirektorat
                  : null
              }
              onClose={() => setEditOpen(false)}
            />
          )}

          <div className="flex border-b border-slate-200 pl-12 pr-6 gap-6 bg-white">
            <TabButton
              active={tab === 'timeline'}
              onClick={() => onTabChange('timeline')}
            >
              <Clock className="w-4 h-4" />
              Timeline {stageCount || program.total_tahapan} Tahapan Pelaksanaan
            </TabButton>

            {canViewProposals && (
              <TabButton
                active={tab === 'proposals'}
                onClick={() => onTabChange('proposals')}
              >
                <Layers className="w-4 h-4" />
                Daftar Proposal Terlampir ({program.total_proposal_count})
              </TabButton>
            )}
          </div>

          <div className="p-6 overflow-y-auto flex-1 space-y-4">
            {tab === 'timeline' && (
              <ProgramTimelineTab program={program} />
            )}

            {tab === 'proposals' && (
              <ProgramProposalsTab program={program} />
            )}
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={deleteOpen}
        title="Hapus Program?"
        message={
          <>
            Program{' '}
            <strong className="font-bold text-slate-700">
              {program.nama_program}
            </strong>{' '}
            akan diarsipkan dan disembunyikan dari daftar aktif serta
            katalog publik. Data dan riwayatnya tetap tersimpan.
          </>
        }
        confirmLabel="Hapus Program"
        onConfirm={handleArchive}
        onCancel={() => setDeleteOpen(false)}
        busy={isDeleting}
      />

      <ConfirmModal
        open={releaseOpen}
        title="Rilis Program ke Website Publik?"
        message={
          <>
            Program yang sudah dirilis dapat dilihat dan diakses oleh publik.
          </>
        }
        confirmLabel="Rilis"
        confirmButtonClassName="w-full rounded-xl border border-[#a8dc61] bg-[#d1fae5] px-4 py-2.5 text-xs font-bold text-[#0a6249] shadow-sm transition hover:bg-[#b9ed6c] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        onConfirm={handleMockRelease}
        onCancel={() => setReleaseOpen(false)}
      />
    </>
  );
};
