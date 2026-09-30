import React, { useState } from 'react';
import { Clock, FileSpreadsheet, FolderPlus, Layers } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { AdminHeader } from './components/AdminHeader';
import { AdminNotification } from './components/AdminNotification';
import { type AdminTab, AdminTabNav } from './components/AdminTabNav';
import { useNotification } from './hooks/useNotification';
import type { Notify } from './shared';
import { CreateProgramTab } from './tabs/create-program/CreateProgramTab';
import { UpdateProgramTab } from './tabs/update-program/UpdateProgramTab';
import { UpdateProposalsTab } from './tabs/update-proposals/UpdateProposalsTab';
import { UploadProposalsTab } from './tabs/upload-proposals/UploadProposalsTab';

type TabId = 'create-program' | 'update-program' | 'upload-proposals' | 'update-proposals';

const TABS: (AdminTab<TabId> & { component: React.FC<{ notify: Notify }> })[] = [
  { id: 'create-program', label: '1. Buat Program Baru', icon: FolderPlus, component: CreateProgramTab },
  { id: 'update-program', label: '2. Update Tahapan & Progres Program', icon: Clock, component: UpdateProgramTab },
  { id: 'upload-proposals', label: '3. Upload Proposal (Excel)', icon: FileSpreadsheet, component: UploadProposalsTab },
  { id: 'update-proposals', label: '4. Update Tahapan & Pencairan Proposal', icon: Layers, component: UpdateProposalsTab },
];

export const AdminUpdaterPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('create-program');
  const { notification, notify, dismiss } = useNotification();
  const ActiveTab = TABS.find((t) => t.id === activeTab)!.component;

  return (
    <DashboardLayout>
      <div className="font-scale-up">
      <AdminHeader />
      {notification && <AdminNotification notification={notification} onDismiss={dismiss} />}
      <AdminTabNav tabs={TABS} active={activeTab} onChange={setActiveTab} />
      <ActiveTab notify={notify} />
      </div>
    </DashboardLayout>
  );
};
