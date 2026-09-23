import React from 'react';
import type { ProgramStatus } from '../../../types/api';

const STATUS_CLASS: Record<ProgramStatus, string> = {
  Selesai: 'bg-emerald-100 text-emerald-800',
  Pelaksanaan: 'bg-amber-100 text-amber-800',
  Perumusan: 'bg-rose-100 text-rose-800',
};

export const ProgramStatusBadge: React.FC<{ status: ProgramStatus }> = ({ status }) =>
  STATUS_CLASS[status] ? (
    <span className={`px-2.5 py-1 rounded-full ${STATUS_CLASS[status]} font-bold text-xs`}>{status}</span>
  ) : null;
