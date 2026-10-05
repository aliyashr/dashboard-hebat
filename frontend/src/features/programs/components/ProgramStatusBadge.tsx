import React from 'react';
import type { ProgramStatus } from '../../../types/api';

const STATUS_CLASS: Record<ProgramStatus, string> = {
  Selesai: 'bg-[#fdc400] text-amber-800',
  Pelaksanaan: 'bg-[#fae912] text-amber-800',
  Perumusan: 'bg-[#0088dd] text-white',
};

export const ProgramStatusBadge: React.FC<{
  status: ProgramStatus;
  activeStage: { nomor: number; nama: string } | null;
}> = ({ status, activeStage }) =>
  STATUS_CLASS[status] ? (
    <div className="flex flex-col items-start gap-1">
      <span className={`rounded-full px-2.5 py-1 ${STATUS_CLASS[status]} text-xs font-bold`}>{status}</span>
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
