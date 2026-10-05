import React from 'react';
import type { ProposalSummary } from '../../../types/api';

/** 4 kartu biru: jumlah proposal, peneliti, program, perguruan tinggi. */
export const ProposalSummaryCards: React.FC<{ summary?: ProposalSummary; isLoading: boolean }> = ({ summary, isLoading }) => {
  const value = (n: number | undefined) => (isLoading ? '…' : n ?? 0);
  const cards = [
    { label: 'JUMLAH PROPOSAL', value: value(summary?.top_stats.total_proposal), note: 'Proposal terdanai', background: 'bg-gradient-to-br from-[#164fd1] via-[#123da8] to-[#0b286f]' },
    { label: 'PENELITI / DOSEN', value: value(summary?.top_stats.total_peneliti), note: 'Ketua peneliti', background: 'bg-gradient-to-br from-[#0088dd] to-[#00509d]' },
    { label: 'PROGRAM', value: value(summary?.top_stats.total_program), note: 'Program payung', background: 'bg-gradient-to-br from-[#fae912] to-[#bebe16]' },
    { label: 'PERGURUAN TINGGI', value: value(summary?.top_stats.total_instansi), note: 'Institusi pelaksana', background: 'bg-gradient-to-br from-[#fdc400] to-[#e1bd04]' },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div key={card.label} className={`p-5 rounded-2xl shadow-lg text-white flex flex-col justify-between h-32 ${card.background}`}>
          <div>
            <span className="text-[11px] font-bold tracking-wider uppercase text-white">{card.label}</span>
            <div className="text-4xl font-extrabold mt-1">{card.value}</div>
          </div>
          <span className="text-xs text-white">{card.note}</span>
        </div>
      ))}
    </div>
  );
};
