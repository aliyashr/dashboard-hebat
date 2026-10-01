import React from 'react';
import { LogOut } from 'lucide-react';

/** Footer sidebar hanya berisi aksi keluar. */
export const SidebarFooter: React.FC<{ onLogout: () => void }> = ({ onLogout }) => (
  <div className="p-4">
    <button
      onClick={onLogout}
      className="group w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-600 hover:text-white border border-red-200 hover:border-red-600 rounded-lg transition-colors cursor-pointer"
    >
      <LogOut className="w-4 h-4 text-red-600 group-hover:text-white" />
      Keluar
    </button>
  </div>
);
