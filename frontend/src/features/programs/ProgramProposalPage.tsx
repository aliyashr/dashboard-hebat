// Milik Jalur D. Halaman "Program & Proposal" (/program?tab=program|proposal) — versi Tahap 0.
// Menggabungkan ProgramsPage dan ProposalsPage yang sudah ada (tanpa diubah) lewat PageChrome,
// ditambah tombol aksi Panel Admin lama (/admin dihapus dari menu) yang tampil sesuai permission.
// Jalur D akan menata ulang halaman ini sesuai wf-3-program.
import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, FileSpreadsheet, FolderPlus, Layers, X } from 'lucide-react';
import { PageChromeProvider } from '../../components/layout/PageChrome';
import { useAccess } from '../../hooks/useAccess';
import { ProgramActionsPanel, type ProgramActionTabId } from '../program-forms';
import { ProgramsPage } from './ProgramsPage';
import { ProposalsPage } from '../proposals/ProposalsPage';
import type { ProgramScopeKey } from '../../types/access';
import { useRefreshProgramIndicators } from './hooks/useProgramRead';

const TITLE = (
  <>
    Program <span className="text-[#0a2c8b]">&amp; Proposal</span>
  </>
);

const ACTIONS: { id: ProgramActionTabId; label: string; icon: React.ElementType; requires: ProgramScopeKey[]; primary?: boolean }[] = [
  { id: 'create-program', label: 'Tambah program', icon: FolderPlus, requires: ['manage'], primary: true },
  { id: 'update-program', label: 'Update tahapan program', icon: Clock, requires: ['stage_update'] },
  { id: 'upload-proposals', label: 'Upload proposal (Excel)', icon: FileSpreadsheet, requires: ['proposal_upload'] },
  { id: 'update-proposals', label: 'Tahapan & pencairan proposal', icon: Layers, requires: ['proposal_stage_update', 'pencairan_update', 'proposal_upload'] },
];

export const ProgramProposalPage: React.FC = () => {
  useRefreshProgramIndicators();
  const [searchParams, setSearchParams] = useSearchParams();
  const { can } = useAccess();
  const tab = searchParams.get('tab') === 'proposal' ? 'proposal' : 'program';
  const aksiParam = searchParams.get('aksi');
  const availableActions = ACTIONS.filter((a) => a.requires.some((key) => can(key)));
  const openAction = aksiParam
    ? (availableActions.find((a) => a.id === aksiParam)?.id ?? availableActions[0]?.id)
    : undefined;

  const setAction = (id: ProgramActionTabId | null) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('aksi', id);
    else next.delete('aksi');
    setSearchParams(next);
  };

  const tabLink = (value: 'program' | 'proposal', label: string) => (
    <Link
      to={`/program?tab=${value}`}
      className={`rounded-t-lg px-5 py-2.5 text-sm font-bold transition ${
        tab === value ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:bg-white/60'
      }`}
    >
      {label}
    </Link>
  );

  const headerExtra = (
    <div className="flex flex-col gap-4">
      {availableActions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {availableActions.map((action) => {
            const Icon = action.icon;
            const active = openAction === action.id;
            return (
              <button
                key={action.id}
                type="button"
                onClick={() => setAction(active ? null : action.id)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition ${
                  active || action.primary
                    ? 'bg-blue-700 text-white hover:bg-blue-800'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {action.label}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex gap-2 border-b border-slate-200">
        {tabLink('program', 'Program')}
        {tabLink('proposal', 'Proposal')}
      </div>
    </div>
  );

  const beforeContent = openAction ? (
    <section className="mb-8 rounded-3xl border border-blue-200 bg-white p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-base font-extrabold text-slate-900">Aksi program & proposal</h2>
        <button
          type="button"
          onClick={() => setAction(null)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          <X className="h-4 w-4" />
          Tutup
        </button>
      </div>
      <ProgramActionsPanel key={openAction} initialTab={openAction} />
    </section>
  ) : null;

  return (
    <PageChromeProvider
      value={{
        title: TITLE,
        breadcrumb: ['Beranda', 'Program & Proposal', tab === 'proposal' ? 'Proposal' : 'Program'],
        description:
          tab === 'proposal'
            ? 'Pantau tahapan, status pencairan, dan ringkasan keuangan proposal.'
            : 'Pantau perumusan, pelaksanaan, anggaran, dan capaian program pendanaan.',
        headerExtra,
        beforeContent,
      }}
    >
      {tab === 'proposal' ? <ProposalsPage /> : <ProgramsPage />}
    </PageChromeProvider>
  );
};
