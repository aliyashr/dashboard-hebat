import React from 'react';
import { ArrowRight, CheckCircle2, Clock3, FileText, Layers3, type LucideIcon } from 'lucide-react';
import type { ProgramSummary } from '../../../types/api';

interface SummaryCardConfig {
  label: string;
  count: number;
  description: string;
  onDetail: () => void;
  Icon: LucideIcon;
  iconStyle: string;
  tile: string;
}

const SummaryCard: React.FC<SummaryCardConfig & { isLoading: boolean }> = ({
  label,
  count,
  description,
  onDetail,
  Icon,
  iconStyle,
  tile,
  isLoading,
}) => (
  <div className={`flex min-h-36 items-center gap-4 rounded-[28px] p-5 ${tile}`}>
    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm ${iconStyle}`}>
      <Icon aria-hidden="true" size={25} strokeWidth={2} />
    </div>
    <div className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-medium text-slate-600" title={label}>{label}</span>
      <span className="mt-0.5 block text-4xl font-semibold leading-tight tabular-nums text-[#0b2447]">{isLoading ? '…' : count}</span>
      <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-sm text-slate-500">{description}</span>
        <button type="button" onClick={onDetail} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/80 px-3 py-1 text-sm font-semibold text-blue-700 shadow-sm hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
          Detail <ArrowRight aria-hidden="true" size={15} />
        </button>
      </div>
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
      label: operatorDirektorat ? `Program ${operatorDirektorat}` : 'Total program',
      count: summary?.status_count.total ?? 0,
      description: operatorDirektorat ? 'direktorat Anda' : 'seluruh direktorat',
      onDetail: onShowAll,
      Icon: Layers3,
      iconStyle: 'bg-blue-400 text-white',
      tile: 'bg-[#e3eefd]',
    },
    {
      label: 'Perumusan',
      count: summary?.status_count.perumusan ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('PERUMUSAN'),
      Icon: FileText,
      iconStyle: 'bg-indigo-500 text-white',
      tile: 'bg-indigo-50',
    },
    {
      label: 'Pelaksanaan',
      count: summary?.status_count.ongoing ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('PELAKSANAAN'),
      Icon: Clock3,
      iconStyle: 'bg-amber-400 text-white',
      tile: 'bg-amber-50',
    },
    {
      label: 'Selesai',
      count: summary?.status_count.finished ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('SELESAI'),
      Icon: CheckCircle2,
      iconStyle: 'bg-emerald-500 text-white',
      tile: 'bg-emerald-50',
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <SummaryCard key={card.label} {...card} isLoading={isLoading} />
      ))}
    </div>
  );
};
