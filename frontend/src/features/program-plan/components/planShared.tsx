// Label, gaya, dan komponen kecil bersama untuk rencana kerja program.
import React from 'react';
import { X } from 'lucide-react';
import type { PlanProgress, ProgramTaskPriority, ProgramTaskStatus } from '../../../types/programPlan';

export const STATUS_LABEL: Record<ProgramTaskStatus, string> = {
  BELUM_MULAI: 'Belum dimulai',
  BERJALAN: 'Berjalan',
  SELESAI: 'Selesai',
};

export const STATUS_STYLE: Record<ProgramTaskStatus, string> = {
  BELUM_MULAI: 'border-slate-200 bg-slate-50 text-slate-700',
  BERJALAN: 'border-blue-200 bg-blue-50 text-blue-800',
  SELESAI: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

export const PRIORITY_LABEL: Record<ProgramTaskPriority, string> = { RENDAH: 'Rendah', SEDANG: 'Sedang', TINGGI: 'Tinggi' };

export const PRIORITY_STYLE: Record<ProgramTaskPriority, string> = {
  RENDAH: 'bg-slate-100 text-slate-600',
  SEDANG: 'bg-amber-50 text-amber-800',
  TINGGI: 'bg-rose-50 text-rose-700',
};

export const inputClass = 'mt-1 w-full rounded-xl border border-blue-100 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500';
export const labelClass = 'block text-sm font-medium text-slate-700';

export const formatDate = (value: string | null) =>
  value ? new Date(`${value}T12:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

/** Bilah progres; angka berasal dari server (tidak dihitung ulang di klien). */
export const PlanProgressBar: React.FC<{ progress: PlanProgress; label?: string; size?: 'sm' | 'md' }> = ({ progress, label, size = 'sm' }) => (
  <div className="min-w-[8rem]" aria-label={`${label ?? 'Progres'}: ${progress.percent}%, ${progress.done} dari ${progress.total} tugas selesai`}>
    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
      <span>{progress.done}/{progress.total} tugas</span>
      <span className="font-bold text-slate-700">{progress.percent}%</span>
    </div>
    <div className={`mt-1 overflow-hidden rounded-full bg-slate-100 ${size === 'md' ? 'h-2.5' : 'h-1.5'}`}>
      <div
        className={`h-full rounded-full ${progress.percent === 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
        style={{ width: `${progress.percent}%` }}
      />
    </div>
    {progress.late > 0 && <p className="mt-1 text-xs font-semibold text-rose-700">{progress.late} terlambat</p>}
  </div>
);

/** Kerangka dialog yang sama dengan Kerja Tim (klik latar = tutup kecuali sedang menyimpan). */
export const PlanDialog: React.FC<{
  title: string;
  subtitle?: string;
  busy?: boolean;
  /** Galat simpan dari server, ditampilkan di dalam dialog. */
  error?: string | null;
  onClose: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
  onSubmit: (event: React.FormEvent) => void;
}> = ({ title, subtitle, busy, error, onClose, children, footer, onSubmit }) => (
  <div
    className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-3 backdrop-blur-sm sm:p-6"
    role="presentation"
    onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
  >
    <section role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-1 truncate text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Tutup form" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          {children}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">{footer}</div>
      </form>
    </section>
  </div>
);
