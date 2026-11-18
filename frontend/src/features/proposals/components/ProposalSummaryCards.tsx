import React from 'react';
import { FileText, Layers3, University, UserRound } from 'lucide-react';
import type { ProposalSummary } from '../../../types/api';

/** Ringkasan metrik proposal dalam empat kartu yang responsif. */
export const ProposalSummaryCards: React.FC<{ summary?: ProposalSummary; isLoading: boolean }> = ({ summary, isLoading }) => {
  const value = (n: number | undefined) => (isLoading ? '…' : n ?? 0);
  const cards = [
    { label: 'Jumlah proposal', value: value(summary?.top_stats.total_proposal), note: 'Proposal terdanai', Icon: FileText, iconStyle: 'bg-white/15 text-white', tile: 'bg-gradient-to-br from-[#0b2447] to-[#1e4fae] [&_.tile-label]:text-blue-100 [&_.tile-value]:text-white [&_.tile-desc]:text-blue-100' },
    { label: 'Peneliti / dosen', value: value(summary?.top_stats.total_peneliti), note: 'Ketua peneliti', Icon: UserRound, iconStyle: 'bg-blue-50 text-blue-600', tile: 'bg-white shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)]' },
    { label: 'Program', value: value(summary?.top_stats.total_program), note: 'Program berjalan', Icon: Layers3, iconStyle: 'bg-blue-50 text-blue-600', tile: 'bg-white shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)]' },
    { label: 'Perguruan tinggi', value: value(summary?.top_stats.total_instansi), note: 'Institusi pelaksana', Icon: University, iconStyle: 'bg-blue-50 text-blue-600', tile: 'bg-white shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)]' },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className={`flex min-h-32 items-center gap-4 rounded-[28px] p-5 ${card.tile}`}>
          <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm ${card.iconStyle}`}>
            <card.Icon aria-hidden="true" size={24} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <span className="tile-label block text-[15px] font-medium text-slate-600">{card.label}</span>
            <div className="tile-value mt-0.5 text-3xl font-semibold leading-tight text-[#0b2447]">{card.value}</div>
            <span className="tile-desc mt-1 block text-sm text-slate-500">{card.note}</span>
          </div>
        </div>
      ))}
    </div>
  );
};
