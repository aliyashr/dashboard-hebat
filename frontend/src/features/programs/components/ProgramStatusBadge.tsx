import React from 'react';
import type { ProgramStatus } from '../../../types/api';

const STATUS_CLASS: Record<ProgramStatus, string> = {
  Selesai: 'bg-[#0b2447]/10 text-[#0b2447]',
  Pelaksanaan: 'bg-blue-50 text-blue-700',
  Perumusan: 'bg-slate-100 text-slate-600',
};

export const ProgramStatusBadge: React.FC<{
  status: ProgramStatus;
  activeStage: { nomor: number; nama: string } | null;
  variant?: 'status' | 'neutral';
}> = ({ status, activeStage, variant = 'status' }) =>
  status ? (
    <div className="flex flex-col items-start gap-1">
      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${variant === 'neutral' ? 'bg-slate-100 text-slate-700' : STATUS_CLASS[status]}`}>
        {status}
      </span>
      {status === 'Pelaksanaan' && activeStage && (
        <span
          className="block max-w-[180px] truncate text-xs font-semibold leading-tight text-slate-500"
          title={`Tahap ${activeStage.nomor}: ${activeStage.nama}`}
        >
          Tahap {activeStage.nomor}: {activeStage.nama}
        </span>
      )}
    </div>
  ) : null;
