import React from 'react';
import { useAuth } from '../../../context/AuthContext';

export const AdminHeader: React.FC = () => {
  const { user } = useAuth();
  const isOperator = user?.role === 'OPERATOR';

  if (!isOperator) return null;

  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Panel Pengelola Program</h1>
        <p className="text-xs text-slate-500 mt-1">Buat dan kelola program pada direktorat Anda.</p>
      </div>
    </div>
  );
};
