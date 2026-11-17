// Milik Jalur D. Halaman "Program & Proposal" (/program?tab=program|proposal) — versi Tahap 0.
// Menggabungkan ProgramsPage dan ProposalsPage yang sudah ada (tanpa diubah) lewat PageChrome,
// ditambah tombol aksi Panel Admin lama (/admin dihapus dari menu) yang tampil sesuai permission.
// Jalur D akan menata ulang halaman ini sesuai wf-3-program.
import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, FileSpreadsheet, FolderPlus, Layers, X } from 'lucide-react';
import { PageChromeProvider } from '../../components/layout/PageChrome';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useAccess } from '../../hooks/useAccess';
import { AdminNotification, ProgramActionsPanel, ProgramCreateDialog, useNotification, type ProgramActionTabId } from '../program-forms';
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

  const { notification, notify, dismiss } = useNotification();
  // "Tambah program" dibuka sebagai pop-up; aksi lain tetap di panel bawah judul.
  const creating = openAction === 'create-program';
  const panelAction = creating ? undefined : openAction;
  const setAction = (id: ProgramActionTabId | null) => {
    const next = new URLSearchParams(searchParams);
    if (id) next.set('aksi', id);
    else next.delete('aksi');
    setSearchParams(next);
  };

  const tabLink = (value: 'program' | 'proposal', label: string) => (
    <Link
      to={`/program?tab=${value}`}
      aria-current={tab === value ? 'page' : undefined}
      className={`rounded-xl px-6 py-2.5 text-[15px] transition ${
        tab === value ? 'bg-[#0b2447] font-semibold text-white shadow' : 'font-medium text-slate-600 hover:bg-slate-100'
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
                aria-pressed={active}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold shadow-sm transition hover:-translate-y-0.5 ${
                  active
                    ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                    : action.primary
                      ? 'bg-[#0b2447] text-white hover:bg-blue-800'
                      : 'bg-white text-[#0b2447] hover:shadow-md hover:shadow-blue-200/60'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {action.label}
              </button>
            );
          })}
        </div>
      )}
      {!panelAction && <nav aria-label="Tampilan Program & Proposal" className="inline-flex w-fit rounded-2xl bg-white p-1.5 ring-1 ring-slate-200/80">
        {tabLink('program', 'Program')}
        {tabLink('proposal', 'Proposal')}
      </nav>}
    </div>
  );

  const beforeContent = panelAction ? (
    <section className="mb-8 soft-panel p-4 sm:p-7">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight text-[#0b2447]">Aksi program &amp; proposal</h2>
        <button
          type="button"
          onClick={() => setAction(null)}
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <X className="h-4 w-4" />
          Tutup
        </button>
      </div>
      <ProgramActionsPanel key={panelAction} initialTab={panelAction} tabs={['update-program', 'upload-proposals', 'update-proposals']} />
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
      {notification && <div className="fixed right-6 top-6 z-[90] w-full max-w-md"><AdminNotification notification={notification} onDismiss={dismiss} /></div>}
      {/* Saat aksi (update tahapan, upload, pencairan) terbuka, halaman hanya berisi panel aksi itu. */}
      {panelAction ? <DashboardLayout>{null}</DashboardLayout> : tab === 'proposal' ? <ProposalsPage /> : <ProgramsPage />}
      {creating && <ProgramCreateDialog notify={notify} onClose={() => setAction(null)} />}
    </PageChromeProvider>
  );
};
