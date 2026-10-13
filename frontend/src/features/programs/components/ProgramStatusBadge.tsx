import React from 'react';
import type { ProgramStatus } from '../../../types/api';

const STATUS_CLASS: Record<ProgramStatus, string> = {
  Selesai: 'bg-emerald-100/90 border border-emerald-300 text-emerald-700',
  Pelaksanaan: 'bg-amber-100/90 border border-amber-300 text-[#daa620]',
  Perumusan: 'bg-blue-100/90 border border-blue-300 text-blue-700',
};

export const ProgramStatusBadge: React.FC<{
  status: ProgramStatus;
  activeStage: { nomor: number; nama: string } | null;
  variant?: 'status' | 'neutral';
}> = ({ status, activeStage, variant = 'status' }) =>
  status ? (
    <div className="flex flex-col items-start gap-1">
      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-bold ${variant === 'neutral' ? 'border-slate-200 bg-slate-100 text-slate-700' : STATUS_CLASS[status]}`}>
        {status}
      </span>
      {status === 'Pelaksanaan' && activeStage && (
        <span
          className="block max-w-[180px] truncate text-[11px] font-semibold leading-tight text-slate-500"
          title={`Tahap ${activeStage.nomor}: ${activeStage.nama}`}
        >
          Tahap {activeStage.nomor}: {activeStage.nama}
        </span>
      )}
    </div>
  ) : null;
