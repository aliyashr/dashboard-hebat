import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const AdminHeader: React.FC = () => (
  <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
    <div>
      <div className="flex items-center gap-2">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Panel Pengelola Data & Updater</h1>
        <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" />
          Role: UPDATER
        </span>
      </div>
      <p className="text-xs text-slate-500 mt-1">
        Buat program baru, kelola jadwal tahapan SOP, unggah proposal dari Excel, serta perbarui tahap dan pencairan dana.
        Semua perubahan langsung tersimpan di server.
      </p>
    </div>
  </div>
);
