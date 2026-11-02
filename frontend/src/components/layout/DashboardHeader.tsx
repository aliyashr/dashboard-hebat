import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react';
import type { User as AuthUser } from '../../types/auth';
import { SidebarNav } from './sidebar/SidebarNav';

const getRoleLabel = (user: AuthUser | null) =>
  user?.role === 'OPERATOR' && user.operatorDirektorat
    ? `OPERATOR ${user.operatorDirektorat}`
    : user?.role || 'SUPERVISOR';

const getInitials = (user: AuthUser | null) => {
  if (user?.role === 'SUPERVISOR') return 'SP';
  if (user?.role === 'OPERATOR') return 'OP';
  return 'UP';
};

export const DashboardHeader: React.FC<{
  user: AuthUser | null;
  onLogout: () => void;
  showAdmin: boolean;
  showGlobalAnalytics: boolean;
  showOperatorProposals: boolean;
  compact: boolean;
  compactNav: boolean;
}> = ({ user, onLogout, showAdmin, showGlobalAnalytics, showOperatorProposals, compact, compactNav }) => {
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isProfileMenuOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsProfileMenuOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  return (
    <header className="sticky top-0 z-20 flex shrink-0 bg-white/95 px-4 pt-4 pb-4 backdrop-blur sm:px-6 lg:px-8">
      <div className={`flex w-full min-w-0 items-center ${compact ? 'flex-wrap gap-x-2 gap-y-2 xl:flex-nowrap' : 'flex-wrap gap-x-4 gap-y-2'}`}>
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <img
            src="/logos/logo-kemdiktisaintek.png"
            alt="Kemdiktisaintek"
            className={`h-auto max-h-11 shrink-0 object-contain ${compactNav ? 'w-[clamp(64px,14vw,120px)]' : 'w-[clamp(96px,12vw,156px)]'}`}
          />
          <div className="shrink-0 border-l border-slate-300/60 pl-2 sm:pl-3">
            <img
              src="/logos/Logo-Tersier-White-Background-1024x396.png"
              alt="Logo Tersier"
              className={`h-auto max-h-14 shrink-0 object-contain ${compactNav ? 'w-[clamp(44px,9vw,76px)]' : 'w-[clamp(96px,13vw,168px)]'}`}
            />
          </div>
          <div className="shrink-0 border-l border-slate-300/60 pl-2 sm:pl-3">
            <img
              src="/logos/logo-risbang.webp"
              alt="Ditjen Risbang"
              className={`h-8 w-auto shrink-0 object-contain ${compactNav ? 'max-w-[56px] sm:max-w-[76px]' : 'max-w-[64px] sm:h-10 sm:max-w-[84px] lg:h-11 lg:max-w-[100px]'}`}
            />
          </div>
        </div>

        <div className={`ml-auto min-w-0 ${compactNav ? (compact ? 'flex-1 basis-[calc(100%-3rem)] xl:basis-auto' : 'basis-full') : ''}`}>
          <SidebarNav
            showAdmin={showAdmin}
            showGlobalAnalytics={showGlobalAnalytics}
            showOperatorProposals={showOperatorProposals}
            compact={compactNav}
          />
        </div>

        <div className={`relative shrink-0 ${compact ? 'ml-0' : compactNav ? 'ml-auto' : 'ml-4'}`} ref={profileMenuRef}>
          <button
            type="button"
            aria-label={`Buka profil ${user?.name || user?.email || 'Pengguna'}`}
            aria-haspopup="menu"
            aria-expanded={isProfileMenuOpen}
            onClick={() => setIsProfileMenuOpen((open) => !open)}
            className={compact
              ? 'inline-flex h-10 w-10 items-center justify-center rounded-full p-0 transition hover:ring-2 hover:ring-blue-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600'
              : 'inline-flex h-14 max-w-full items-center gap-2 rounded-lg p-1 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600'}
          >
            <span className={`flex shrink-0 items-center justify-center rounded-full bg-blue-700 text-[11px] font-extrabold text-white ${compact ? 'h-10 w-10' : 'h-9 w-9 sm:h-10 sm:w-10'}`}>
              {getInitials(user)}
            </span>
            {!compact && (
              <>
                <span className="min-w-0">
                  <span className="block max-w-[140px] truncate text-xs font-extrabold leading-tight text-slate-900 sm:max-w-[200px] sm:text-sm" title={user?.email}>
                    {user?.name || user?.email || 'Pengguna'}
                  </span>
                  <span className="mt-1 inline-flex max-w-full items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-800 sm:text-[10px]">
                    <ShieldCheck className="h-3 w-3 shrink-0" />
                    <span className="truncate">{getRoleLabel(user)}</span>
                  </span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${isProfileMenuOpen ? 'rotate-180' : ''}`} />
              </>
            )}
          </button>

          {isProfileMenuOpen && (
            <div role="menu" aria-label="Menu profil" className="absolute right-0 top-full z-10 mt-2 w-60 rounded-lg border border-slate-200 bg-white p-1 shadow-lg">
              {compact && (
                <>
                  <div role="presentation" className="px-3 py-2">
                    <span className="block truncate text-sm font-bold text-slate-900">
                      {user?.name || user?.email || 'Pengguna'}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-800">
                      <ShieldCheck className="h-3 w-3 shrink-0" />
                      {getRoleLabel(user)}
                    </span>
                  </div>
                  <div className="my-1 border-t border-slate-100" />
                </>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  onLogout();
                }}
                className="flex min-h-10 w-full items-center gap-2 rounded-md px-3 text-sm font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                Keluar
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
