import React from 'react';
import { FileText, Layers3, University, UserRound } from 'lucide-react';
import type { ProposalSummary } from '../../../types/api';

/** Ringkasan metrik proposal dalam empat kartu yang responsif. */
export const ProposalSummaryCards: React.FC<{ summary?: ProposalSummary; isLoading: boolean }> = ({ summary, isLoading }) => {
  const value = (n: number | undefined) => (isLoading ? '…' : n ?? 0);
  const cards = [
    { label: 'JUMLAH PROPOSAL', value: value(summary?.top_stats.total_proposal), note: 'Proposal terdanai', Icon: FileText, iconStyle: 'bg-[#417fca] text-white shadow-2xs' },
    { label: 'PENELITI / DOSEN', value: value(summary?.top_stats.total_peneliti), note: 'Ketua peneliti', Icon: UserRound, iconStyle: 'bg-blue-700 text-blue-50/90 shadow-2xs' },
    { label: 'PROGRAM', value: value(summary?.top_stats.total_program), note: 'Program berjalan', Icon: Layers3, iconStyle: 'bg-[#fabf24] text-amber-50/90 shadow-2xs' },
    { label: 'PERGURUAN TINGGI', value: value(summary?.top_stats.total_instansi), note: 'Institusi pelaksana', Icon: University, iconStyle: 'bg-emerald-700 text-emerald-50/90 shadow-2xs' },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="flex min-h-32 items-center gap-4 rounded-[20px] border border-[#D6E1FB] bg-[#FFFFFF] p-5 shadow-sm">
          <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${card.iconStyle}`}>
            <card.Icon aria-hidden="true" size={24} strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <span className="block text-xs font-bold uppercase tracking-wide text-slate-600">{card.label}</span>
            <div className="mt-0.5 text-3xl font-extrabold leading-tight text-slate-900">{card.value}</div>
            <span className="mt-1 block text-sm text-slate-600">{card.note}</span>
          </div>
        </div>
      ))}
    </div>
  );
};
