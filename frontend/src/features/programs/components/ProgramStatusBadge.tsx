import React from 'react';
import type { ProgramStatus } from '../../../types/api';

const STATUS_CLASS: Record<ProgramStatus, string> = {
  Selesai: 'bg-gradient-to-br from-[#fdc400] to-[#e1bd04]',
  Pelaksanaan: 'bg-gradient-to-br from-[#fae912] to-[#bebe16]',
  Perumusan: 'bg-gradient-to-br from-[#0088dd] to-[#00509d]',
};

export const ProgramStatusBadge: React.FC<{
  status: ProgramStatus;
  activeStage: { nomor: number; nama: string } | null;
}> = ({ status, activeStage }) =>
  status ? (
    <div className="flex flex-col items-start gap-1">
      <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[10px] font-bold text-white ${STATUS_CLASS[status]}`}>
        {status.toLocaleUpperCase('id')}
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
