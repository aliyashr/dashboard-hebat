import React from 'react';
import { FileText, Layers, MapPin, Settings } from 'lucide-react';
import { SidebarNavItem, type NavItemConfig } from './SidebarNavItem';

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
};

/** Menu utama; Panel Admin hanya untuk role UPDATER / ADMIN. */
export const SidebarNav: React.FC<{
  showAdmin: boolean;
  showGlobalAnalytics: boolean;
  showOperatorProposals?: boolean;
}> = ({ showAdmin, showGlobalAnalytics, showOperatorProposals = false }) => (
  <nav aria-label="Navigasi utama" className="flex h-14 min-w-0 items-end gap-1.5 overflow-visible sm:gap-2">
    {MAIN_MENU.filter((item) =>
      item.to === '/programs' ||
      showGlobalAnalytics ||
      (showOperatorProposals && item.to === '/proposals')
    ).map((item) => (
      <SidebarNavItem key={item.to} {...item} />
    ))}
    {showAdmin && <SidebarNavItem {...ADMIN_MENU} />}
  </nav>
);
