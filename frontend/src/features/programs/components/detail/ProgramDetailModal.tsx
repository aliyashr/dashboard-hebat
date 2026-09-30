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
  isDeleting?: boolean;
}> = ({ program, tab, onTabChange, onClose, onDelete, isDeleting = false }) => {
  const { user } = useAuth();

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const stageCount = useProgramStages(program.id).data?.length;

  const canEdit = user?.role === 'UPDATER' || user?.role === 'OPERATOR';
  const canViewProposals = user?.role !== 'OPERATOR';

  const handleArchive = () => {
    onDelete();
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
        <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">

          <ProgramDetailHeader
            program={program}
            canEdit={canEdit}
            onEdit={() => setEditOpen(true)}
            onDelete={() => setDeleteOpen(true)}
            onClose={onClose}
          />

          {editOpen && (
            <EditProgramModal
              programId={program.id}
              operatorDirektorat={user?.role === 'OPERATOR' ? user.operatorDirektorat : null}
              onClose={() => setEditOpen(false)}
            />
          )}

          <div className="flex border-b border-slate-200 px-6 gap-6 bg-white">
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
            </strong>{' '}akan diarsipkan dan disembunyikan dari daftar aktif serta katalog publik. Data dan riwayatnya tetap tersimpan.
          </>
        }
        confirmLabel="Hapus Program"
        onConfirm={handleArchive}
        onCancel={() => setDeleteOpen(false)}
        busy={isDeleting}
      />
    </>
  );
};