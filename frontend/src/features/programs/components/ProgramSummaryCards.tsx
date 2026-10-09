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
}

const SummaryCard: React.FC<SummaryCardConfig & { isLoading: boolean }> = ({
  label,
  count,
  description,
  onDetail,
  Icon,
  iconStyle,
  isLoading,
}) => (
  <div className="flex min-h-36 items-center gap-4 rounded-[20px] border border-[#D6E1FB] bg-[#EEF3FF] p-5 shadow-sm">
    <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${iconStyle}`}>
      <Icon aria-hidden="true" size={25} strokeWidth={2.2} />
    </div>
    <div className="min-w-0 flex-1">
      <span className="block truncate text-sm font-bold uppercase tracking-wide text-slate-600" title={label}>{label}</span>
      <span className="mt-0.5 block text-4xl font-extrabold leading-tight tabular-nums text-slate-900">{isLoading ? '…' : count}</span>
      <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-base text-slate-600">{description}</span>
        <button type="button" onClick={onDetail} className="inline-flex shrink-0 items-center gap-1 text-base font-semibold text-blue-700 hover:text-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
          Detail <ArrowRight aria-hidden="true" size={16} />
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
      label: operatorDirektorat ? `PROGRAM ${operatorDirektorat}` : 'TOTAL PROGRAM',
      count: summary?.status_count.total ?? 0,
      description: operatorDirektorat ? 'direktorat Anda' : 'seluruh direktorat',
      onDetail: onShowAll,
      Icon: Layers3,
      iconStyle: 'bg-white/80 text-blue-700 shadow-2xs',
    },
    {
      label: 'PERUMUSAN',
      count: summary?.status_count.perumusan ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('PERUMUSAN'),
      Icon: FileText,
      iconStyle: 'bg-blue-50/90 text-blue-700 shadow-2xs',
    },
    {
      label: 'PELAKSANAAN',
      count: summary?.status_count.ongoing ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('PELAKSANAAN'),
      Icon: Clock3,
      iconStyle: 'bg-amber-50/90 text-amber-700 shadow-2xs',
    },
    {
      label: 'SELESAI',
      count: summary?.status_count.finished ?? 0,
      description: 'program',
      onDetail: () => onFilterStatus('SELESAI'),
      Icon: CheckCircle2,
      iconStyle: 'bg-emerald-50/90 text-emerald-700 shadow-2xs',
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
