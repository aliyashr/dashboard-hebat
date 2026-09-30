import React, { useRef, useState, useEffect } from 'react';
import { LogOut, ShieldCheck, ChevronDown, Settings, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { UserRole } from '../../types/auth';

// ── helpers ──────────────────────────────────────────────────────────────────
const ROLE_LABEL: Record<UserRole, string> = {
  SUPERVISOR: 'Supervisor',
  UPDATER: 'Updater',
  OPERATOR: 'Operator',
};

const ROLE_COLOR: Record<UserRole, string> = {
  SUPERVISOR: 'bg-sky-100 text-sky-700 ring-sky-200',
  UPDATER: 'bg-amber-100 text-amber-700 ring-amber-200',
  OPERATOR: 'bg-violet-100 text-violet-700 ring-violet-200',
};

const AVATAR_BG: Record<UserRole, string> = {
  SUPERVISOR: 'bg-sky-600',
  UPDATER: 'bg-amber-500',
  OPERATOR: 'bg-violet-600',
};

const AVATAR_INIT: Record<UserRole, string> = {
  SUPERVISOR: 'SP',
  UPDATER: 'UP',
  OPERATOR: 'OP',
};

// ── UserMenu ──────────────────────────────────────────────────────────────────
const UserMenu: React.FC<{ onLogout: () => void }> = ({ onLogout }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const role = (user?.role ?? 'SUPERVISOR') as UserRole;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const roleLabel =
    role === 'OPERATOR' && user?.operatorDirektorat
      ? `Operator ${user.operatorDirektorat}`
      : ROLE_LABEL[role];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-haspopup="true"
        aria-expanded={open}
        className="flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white ${AVATAR_BG[role]}`}>
          {AVATAR_INIT[role]}
        </span>
        <span className="hidden flex-col items-start text-left sm:flex">
          <span className="max-w-[160px] truncate text-sm font-bold text-slate-800 leading-tight">
            {user?.name ?? user?.email ?? 'Pengguna'}
          </span>
          <span className={`mt-0.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ring-1 ${ROLE_COLOR[role]}`}>
            <ShieldCheck className="h-3 w-3" />
            {roleLabel}
          </span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 origin-top-right rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl ring-1 ring-black/5">
          <div className="px-3 py-2 mb-1 border-b border-slate-100">
            <p className="truncate text-sm font-extrabold text-slate-800">{user?.name ?? user?.email ?? 'Pengguna'}</p>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
          </div>
          <button type="button" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50">
            <Settings className="h-4 w-4 text-slate-400" /> Pengaturan
          </button>
          <button type="button" onClick={() => { setOpen(false); onLogout(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50">
            <LogOut className="h-4 w-4" /> Keluar
          </button>
        </div>
      )}
    </div>
  );
};

// ── AppHeader ─────────────────────────────────────────────────────────────────
export const AppHeader: React.FC<{ onMenuClick: () => void }> = ({ onMenuClick }) => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 flex h-20 shrink-0 items-center gap-4 border-b border-slate-200 bg-white/95 px-5 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80 sm:px-8">
      {/* Hamburger — mobile only */}
      <button type="button" aria-label="Buka menu navigasi" onClick={onMenuClick} className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden">
        <Menu className="h-6 w-6" />
      </button>

      {/* Logos */}
      <div className="flex shrink-0 items-center gap-3">
        <img src="/logos/risbang.png" alt="Ditjen Risbang" className="h-11 w-auto max-w-[96px] object-contain" />
        <img src="/logos/lpdp.png" alt="LPDP" className="h-11 w-auto max-w-[96px] object-contain" />
      </div>

      {/* Divider */}
      <div aria-hidden="true" className="h-9 w-px shrink-0 bg-slate-200" />

      {/* Wordmark */}
      <p className="min-w-0 flex-1 truncate text-lg font-extrabold text-blue-900">
        Dashboard Penelitian
      </p>

      {/* User */}
      <UserMenu onLogout={() => { logout(); navigate('/login'); }} />
    </header>
  );
};
