import React from 'react';
import { FileText, Layers, MapPin, Settings } from 'lucide-react';
import { SidebarNavItem, type NavItemConfig } from './SidebarNavItem';
import type { OperatorDirektorat } from '../../../types/auth';

const MAIN_MENU: NavItemConfig[] = [
  { to: '/programs', label: 'Program', description: 'Dashboard & Direktori', icon: FileText, bold: true },
  { to: '/proposals', label: 'Proposal', description: 'Dashboard & Direktori', icon: Layers },
  { to: '/knowledge', label: 'Research Knowledge', description: 'Peta & Distribusi Riset', icon: MapPin },
];

const ADMIN_MENU: NavItemConfig = {
  to: '/admin',
  label: 'Panel Admin',
  description: 'Kelola & Update Data',
  icon: Settings,
  badge: 'Updater',
};

/** Menu utama; Panel Admin hanya untuk role UPDATER / ADMIN. */
export const SidebarNav: React.FC<{
  showAdmin: boolean;
  showGlobalAnalytics: boolean;
  operatorDirektorat?: OperatorDirektorat | null;
}> = ({ showAdmin, showGlobalAnalytics, operatorDirektorat }) => (
  <nav aria-label="Navigasi utama" className="flex min-w-0 items-center gap-2 overflow-x-auto py-1">
    {MAIN_MENU.filter((item) => showGlobalAnalytics || item.to === '/programs').map((item) => (
      <SidebarNavItem key={item.to} {...item} />
    ))}
    {showAdmin && (
      <SidebarNavItem
        {...ADMIN_MENU}
        badge={operatorDirektorat ? `Operator ${operatorDirektorat}` : 'Updater'}
      />
    )}
  </nav>
);
