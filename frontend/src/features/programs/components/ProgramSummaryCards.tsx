import React from 'react';
import type { ProgramSummary } from '../../../types/api';

interface SummaryCardConfig {
  label: string;
  count: number;
  description: string;
  onDetail: () => void;
  textColor: string;
  background: string;
}

const SummaryCard: React.FC<SummaryCardConfig & { isLoading: boolean }> = ({
  label,
  count,
  description,
  onDetail,
  textColor,
  background,
  isLoading,
}) => (
  <div className={`min-h-36 p-5 rounded-2xl shadow-md text-white flex flex-col gap-3 ${background}`}>
    <span className={`text-[14px] font-bold tracking-wider uppercase ${textColor}`}>{label}</span>
    <div className="flex flex-1 items-center justify-start">
      <span className="text-5xl leading-none font-black tabular-nums">{isLoading ? '…' : count}</span>
    </div>
    <div className={`flex items-center justify-between text-sm font-medium ${textColor}`}>
      <span>{description}</span>
      <button onClick={onDetail} className="text-white hover:text-slate-200 font-bold flex items-center gap-1 cursor-pointer">
        Detail <span aria-hidden="true">&rarr;</span>
      </button>
    </div>
  </div>
);

/** 4 kartu metrik teratas: total, perumusan, pelaksanaan, selesai. */
export const ProgramSummaryCards: React.FC<{
  summary?: ProgramSummary;
  isLoading: boolean;
  operatorDirektorat?: string | null;
  onShowAll: () => void;
  onFilterStatus: (status: 'PERUMUSAN' | 'PELAKSANAAN' | 'SELESAI') => void;
}> = ({ summary, isLoading, operatorDirektorat, onShowAll, onFilterStatus }) => {
  const cards: SummaryCardConfig[] = [
    {
      label: operatorDirektorat ? `PROGRAM ${operatorDirektorat}` : 'TOTAL PROGRAM',
      count: summary?.status_count.total ?? 0,
      description: operatorDirektorat ? 'direktorat Anda' : 'seluruh direktorat',
      onDetail: onShowAll,
      textColor: 'text-white-100',
      background: 'bg-gradient-to-br from-[#164fd1] via-[#123da8] to-[#0b286f]',
    },
    {
      label: 'PERUMUSAN',
      count: summary?.status_count.perumusan ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('PERUMUSAN'),
      textColor: 'text-white-100',
      background: 'bg-gradient-to-br from-[#0088dd] to-[#00509d]',
    },
    {
      label: 'PELAKSANAAN',
      count: summary?.status_count.ongoing ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('PELAKSANAAN'),
      textColor: 'text-white-100',
      background: 'bg-gradient-to-br from-[#fae912] to-[#bebe16]',
    },
    {
      label: 'SELESAI',
      count: summary?.status_count.finished ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('SELESAI'),
      textColor: 'text-white-100',
      background: 'bg-gradient-to-br from-[#fdc400] to-[#e1bd04]',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <SummaryCard key={card.label} {...card} isLoading={isLoading} />
      ))}
    </div>
  );
};
