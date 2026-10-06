import React from 'react';
import type { ProgramStatus } from '../../../types/api';

const STATUS_CLASS: Record<ProgramStatus, string> = {
  Selesai: 'border-emerald-400 bg-emerald-100 text-emerald-800',
  Pelaksanaan: 'border-[#bebe16] bg-[#fae912] text-amber-800',
  Perumusan: 'border-blue-200 bg-blue-50 text-blue-700',
};

export const ProgramStatusBadge: React.FC<{
  status: ProgramStatus;
  activeStage: { nomor: number; nama: string } | null;
}> = ({ status, activeStage }) =>
  status ? (
    <div className="flex flex-col items-start gap-1">
      <span className={`inline-block rounded-lg border px-2.5 py-1 text-xs font-normal ${STATUS_CLASS[status]}`}>
        {status.toLocaleUpperCase('id')}
      </span>
      {status === 'Pelaksanaan' && activeStage && (
        <span
          className="block max-w-[180px] truncate text-[14px] font-semibold leading-tight text-slate-500"
          title={`Tahap ${activeStage.nomor}: ${activeStage.nama}`}
        >
          Tahap {activeStage.nomor}: {activeStage.nama}
        </span>
      )}
    </div>
  ) : null;
