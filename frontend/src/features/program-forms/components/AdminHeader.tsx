import React from 'react';
import { useAccess } from '../../../hooks/useAccess';

/** Judul untuk pengelola program satu direktorat (dulu: akun OPERATOR). */
export const AdminHeader: React.FC = () => {
  const { scope } = useAccess();
  const manage = scope('manage');
  const singleDirektorat = manage !== undefined && manage !== 'ALL' && manage.length === 1;

  if (!singleDirektorat) return null;

  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Panel Pengelola Program</h1>
        <p className="text-xs text-slate-500 mt-1">Buat dan kelola program pada direktorat Anda.</p>
      </div>
    </div>
  );
};
