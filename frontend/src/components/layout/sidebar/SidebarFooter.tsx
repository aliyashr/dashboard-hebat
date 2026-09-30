import React from 'react';
import { LogOut, Settings, ShieldCheck } from 'lucide-react';
import type { User as AuthUser } from '../../../types/auth';

const UserCard: React.FC<{ user: AuthUser | null }> = ({ user }) => (
  <div className="flex items-center gap-3 p-3 bg-white border border-white rounded-xl text-slate-800">
    <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">
      {user?.role === 'SUPERVISOR' ? 'SP' : user?.role === 'OPERATOR' ? 'OP' : 'UP'}
    </div>
    <div className="overflow-hidden">
      <div className="font-extrabold text-xs text-slate-900 truncate leading-tight" title={user?.email}>
        {user?.name || user?.email || 'Pengguna'}
      </div>
      <div className="flex items-center gap-1 mt-0.5">
        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-bold text-[9px]">
          <ShieldCheck className="w-2.5 h-2.5 mr-0.5" />
          {user?.role === 'OPERATOR' && user.operatorDirektorat
            ? `OPERATOR ${user.operatorDirektorat}`
            : user?.role || 'SUPERVISOR'}
        </span>
      </div>
    </div>
  </div>
);

/** Bagian bawah sidebar: keluar, pengaturan, kartu pengguna, branding. */
export const SidebarFooter: React.FC<{ user: AuthUser | null; onLogout: () => void }> = ({ user, onLogout }) => (
  <div className="p-4 space-y-3">
    <div className="space-y-2">
      <button
        onClick={onLogout}
        className="group w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-600 hover:text-white border border-red-200 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
      >
        <LogOut className="w-4 h-4 text-red-600 group-hover:text-white" />
        Keluar
      </button>
    </div>

    <button
      type="button"
      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-white border border-white/70 rounded-lg transition-colors cursor-pointer"
    >
      <Settings className="w-4 h-4 text-slate-500" />
      Pengaturan
    </button>

    <UserCard user={user} />

    <div className="flex items-center justify-center gap-4 border-t border-slate-100 pt-4">
      <img src="/logos/risbang.png" alt="Ditjen Risbang" className="h-10 w-auto max-w-[110px] object-contain" />
      <img src="/logos/lpdp.png" alt="LPDP" className="h-10 w-auto max-w-[110px] object-contain" />
    </div>
  </div>
);
