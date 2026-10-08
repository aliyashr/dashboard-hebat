import React from 'react';
import { FileText, LogOut, Settings, ShieldCheck } from 'lucide-react';
import { NavLink } from 'react-router-dom';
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
  isOperator: boolean;
  onLogout: () => void;
}> = ({ user, isOperator, onLogout }) => (
  <header className="sticky top-0 z-50 flex shrink-0 flex-col gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:px-6 lg:px-8">
    <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:flex-nowrap">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <img
            src="/logos/logo-kemdiktisaintek.png"
            alt="Kemdiktisaintek"
            className="h-auto w-[clamp(108px,14vw,176px)] max-h-11 shrink-0 object-contain"
          />
          <img
            src="/logos/risbang.png"
            alt="Ditjen Risbang"
            className="h-8 w-auto max-w-[64px] shrink-0 object-contain sm:h-10 sm:max-w-[84px] lg:h-11 lg:max-w-[100px]"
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
        <button
          type="button"
          onClick={onLogout}
          aria-label="Keluar"
          title="Keluar"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-full border border-red-200 text-xs font-bold text-red-700 transition hover:bg-red-50 sm:h-10 sm:w-auto sm:px-3"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </div>

    {isOperator && (
      <nav aria-label="Navigasi operator" className="flex min-w-0 items-center gap-1.5 border-t border-slate-100 pt-2 sm:gap-3">
        <NavLink
          to="/programs"
          className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold transition sm:min-h-12 sm:gap-2 sm:px-5 sm:text-sm ${isActive ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
        >
          <FileText className="h-4 w-4 shrink-0" />
          Program
        </NavLink>
        <NavLink
          to="/admin"
          className={({ isActive }) => `inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold transition sm:min-h-12 sm:gap-2 sm:px-5 sm:text-sm ${isActive ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`}
        >
          <Settings className="h-4 w-4 shrink-0" />
          Panel Admin
        </NavLink>
      </nav>
    )}
  </header>
);