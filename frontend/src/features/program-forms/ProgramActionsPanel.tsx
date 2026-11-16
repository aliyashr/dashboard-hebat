import React, { useState } from 'react';
import { Clock, FileSpreadsheet, FolderPlus, Layers } from 'lucide-react';
import { LoadingState } from '../../components/ui/QueryState';
import { useAccess } from '../../hooks/useAccess';
import type { ProgramScopeKey } from '../../types/access';
import { AdminHeader } from './components/AdminHeader';
import { AdminNotification } from './components/AdminNotification';
import { type AdminTab, AdminTabNav } from './components/AdminTabNav';
import { useNotification } from './hooks/useNotification';
import type { Notify } from './shared';
import { CreateProgramTab } from './tabs/create-program/CreateProgramTab';
import { UpdateProgramTab } from './tabs/update-program/UpdateProgramTab';
import { UpdateProposalsTab } from './tabs/update-proposals/UpdateProposalsTab';
import { UploadProposalsTab } from './tabs/upload-proposals/UploadProposalsTab';

export type ProgramActionTabId = 'create-program' | 'update-program' | 'upload-proposals' | 'update-proposals';

type TabConfig = AdminTab<ProgramActionTabId> & {
  component: React.FC<{ notify: Notify; programId?: string }>;
  /** Tab tampil bila pengguna punya salah satu permission ini (cakupan apa pun). */
  requires: ProgramScopeKey[];
};

const TABS: TabConfig[] = [
  { id: 'create-program', label: 'Buat Program Baru', icon: FolderPlus, component: CreateProgramTab, requires: ['manage'] },
  { id: 'update-program', label: 'Update Tahapan & Progres Program', icon: Clock, component: UpdateProgramTab, requires: ['stage_update'] },
  { id: 'upload-proposals', label: 'Upload Proposal (Excel)', icon: FileSpreadsheet, component: UploadProposalsTab, requires: ['proposal_upload'] },
  {
    id: 'update-proposals',
    label: 'Update Tahapan & Pencairan Proposal',
    icon: Layers,
    component: UpdateProposalsTab,
    requires: ['proposal_stage_update', 'pencairan_update', 'proposal_upload'],
  },
];

/**
 * Isi Panel Admin lama (4 tab) sebagai komponen bersama tanpa layout halaman.
 * Tab disaring dari permission (/api/me/access): akun OPERATOR lama tetap hanya melihat
 * "Buat Program Baru" dan "Update Tahapan", UPDATER melihat keempatnya — sama seperti sebelumnya.
 */
export const ProgramActionsPanel: React.FC<{
  initialTab?: ProgramActionTabId;
  /** Kunci semua tab ke satu program (kecuali "Buat Program Baru"). */
  programId?: string;
  /** Batasi tab yang ditampilkan (mis. hanya 'update-program'). */
  tabs?: ProgramActionTabId[];
}> = ({ initialTab, programId, tabs }) => {
  const { notification, notify, dismiss } = useNotification();
  const { can, isLoading } = useAccess();
  const availableTabs = TABS.filter(
    (tab) => (!tabs || tabs.includes(tab.id)) && tab.requires.some((key) => can(key)),
  );
  const [activeTab, setActiveTab] = useState<ProgramActionTabId | undefined>(initialTab);

  if (isLoading) return <LoadingState label="Memuat hak akses..." />;
  if (availableTabs.length === 0) return null;

  const activeConfig = availableTabs.find((tab) => tab.id === activeTab) ?? availableTabs[0];
  const ActiveTab = activeConfig.component;

  return (
    <div className="font-scale-up">
      <AdminHeader />
      {notification && <AdminNotification notification={notification} onDismiss={dismiss} />}
      {availableTabs.length > 1 && <AdminTabNav tabs={availableTabs} active={activeConfig.id} onChange={setActiveTab} />}
      <ActiveTab key={`${activeConfig.id}-${programId ?? ''}`} notify={notify} programId={programId} />
    </div>
  );
};
