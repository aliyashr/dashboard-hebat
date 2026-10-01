import React from 'react';
import { Menu, ShieldCheck, X } from 'lucide-react';
import type { User as AuthUser } from '../../types/auth';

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
  isSidebarOpen: boolean;
  onToggleMenu: () => void;
}> = ({ user, isSidebarOpen, onToggleMenu }) => (
  <header className="sticky top-0 z-50 flex h-[108px] shrink-0 flex-col justify-center gap-1 border-b border-slate-200 bg-white/95 px-4 py-2 shadow-sm backdrop-blur sm:h-20 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 lg:px-8">
    <div className="flex min-w-0 items-center gap-3">
      <button
        type="button"
        aria-label={isSidebarOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
        onClick={onToggleMenu}
        className="shrink-0 rounded-lg bg-white p-2 text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-slate-50 lg:hidden"
      >
        {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <img
          src="/logos/risbang.png"
          alt="Ditjen Risbang"
          className="h-9 w-auto max-w-[72px] shrink-0 object-contain sm:h-11 sm:max-w-[100px]"
        />
        <div className="min-w-0 border-l border-slate-200 pl-2 sm:pl-3">
          <h1 className="text-lg font-extrabold leading-tight text-slate-900 sm:text-2xl">Dashboard Penelitian</h1>
          <p className="mt-0.5 hidden text-xs font-medium leading-tight text-slate-500 sm:block">
            Direktorat Jenderal Riset dan Pengembangan
          </p>
        </div>
      </div>
    </div>

    <div className="ml-auto flex min-w-0 max-w-full items-center gap-2 sm:gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-700 text-[11px] font-extrabold text-white sm:h-10 sm:w-10">
        {getInitials(user)}
      </div>
      <div className="min-w-0">
        <div className="max-w-[180px] truncate text-xs font-extrabold leading-tight text-slate-900 sm:max-w-[240px] sm:text-sm" title={user?.email}>
          {user?.name || user?.email || 'Pengguna'}
        </div>
        <div className="mt-1 inline-flex max-w-full items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[9px] font-bold text-blue-800 sm:text-[10px]">
          <ShieldCheck className="h-3 w-3 shrink-0" />
          <span className="truncate">{getRoleLabel(user)}</span>
        </div>
      </div>
    </div>
  </header>
);