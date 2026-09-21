import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { LogOut, User as UserIcon, ShieldCheck } from 'lucide-react';
import { DitjenRisetbangLogo } from '../../components/ui/BrandingLogos';

export const ProgramsPage: React.FC = () => {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Header Bar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-4">
          <DitjenRisetbangLogo />
          <div className="h-5 w-px bg-slate-200" />
          <h1 className="text-base font-semibold text-slate-800">
            Dashboard & Direktori Program
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
            <UserIcon className="w-4 h-4 text-brand-600" />
            <span className="font-medium text-slate-700">{user?.email}</span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-100 text-blue-700 font-semibold text-[10px]">
              <ShieldCheck className="w-3 h-3" />
              {user?.role}
            </span>
          </div>

          <Button variant="outline" size="sm" onClick={logout} className="gap-1.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200">
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
        <div className="p-8 rounded-2xl bg-white border border-slate-200 shadow-sm text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Login Berhasil!
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Anda telah berhasil masuk ke sistem sebagai <strong className="text-slate-800">{user?.role}</strong> ({user?.email}). Modul dashboard program berikutnya siap diintegrasikan.
          </p>
        </div>
      </main>
    </div>
  );
};

