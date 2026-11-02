import React from 'react';
import { ChevronLeft, ChevronRight, FileText, Layers, MapPin, Settings } from 'lucide-react';
import { useDashboardNavigation } from '../DashboardNavigationContext';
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
  compact?: boolean;
}> = ({ showAdmin, showGlobalAnalytics, showOperatorProposals = false, compact = false }) => {
  const { startIndex, setStartIndex } = useDashboardNavigation();
  const menuItems = [
    ...MAIN_MENU.filter((item) =>
      item.to === '/programs' ||
      showGlobalAnalytics ||
      (showOperatorProposals && item.to === '/proposals')
    ),
    ...(showAdmin ? [ADMIN_MENU] : []),
  ];
  const lastStartIndex = Math.max(menuItems.length - 2, 0);
  const visibleStartIndex = Math.min(startIndex, lastStartIndex);
  const visibleItems = compact ? menuItems.slice(visibleStartIndex, visibleStartIndex + 2) : menuItems;

  return (
    <nav aria-label="Navigasi utama" className={`flex min-w-0 items-end overflow-visible ${compact ? 'h-14 justify-end gap-1.5' : 'h-14 gap-1.5 sm:gap-2'}`}>
      {compact && menuItems.length > 2 && (
        <button
          type="button"
          aria-label="Lihat halaman sebelumnya"
          title="Lihat halaman sebelumnya"
          disabled={visibleStartIndex === 0}
          onClick={() => setStartIndex((index) => Math.max(Math.min(index, lastStartIndex) - 1, 0))}
          className="self-center inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      {visibleItems.map((item) => (
        <SidebarNavItem key={item.to} {...item} compact={compact} />
      ))}
      {compact && menuItems.length > 2 && (
        <button
          type="button"
          aria-label="Lihat halaman berikutnya"
          title="Lihat halaman berikutnya"
          disabled={visibleStartIndex >= lastStartIndex}
          onClick={() => setStartIndex((index) => Math.min(Math.min(index, lastStartIndex) + 1, lastStartIndex))}
          className="self-center inline-flex h-9 w-8 shrink-0 items-center justify-center rounded-md text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </nav>
  );
};
