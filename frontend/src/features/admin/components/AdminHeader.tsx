import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';

export const AdminHeader: React.FC = () => {
  const { user } = useAuth();
  const isOperator = user?.role === 'OPERATOR';

  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
    <div>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          {isOperator ? 'Panel Pengelola Program' : 'Panel Admin Pengelolaan Data'}
        </h1>
        <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1">
        </span>
      </div>
      <p className="text-xs text-slate-500 mt-1">
        {isOperator
          ? 'Buat dan kelola program pada direktorat Anda. '
          : 'Kelola data program dan kegiatan dari seluruh direktorat. '}
         Semua perubahan langsung tersimpan di server.
      </p>
    </div>
    </div>
  );
};
