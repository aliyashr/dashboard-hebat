import React from 'react';
import { Award } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { TopInstitution } from '../../../types/api';

const TopInstitutionItem: React.FC<{
  inst: TopInstitution;
  rank: number;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ inst, rank, isSelected, onSelect }) => {
  const isRankOne = rank === 1;

  return (
    <div
      onClick={onSelect}
      className={`p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
        isSelected
          ? 'bg-blue-50 border-blue-400 shadow-sm'
          : isRankOne
          ? 'bg-[#fef9c3]/50 border-[#fde68a] hover:bg-[#fef9c3]/70'
          : 'bg-[#f8faff] border-slate-200/80 hover:bg-slate-50'
      }`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            isRankOne
              ? 'bg-[#f59e0b] text-white shadow-2xs'
              : 'bg-[#eff6ff] text-[#2563eb]'
          }`}
        >
          {rank}
        </span>
        <div className="min-w-0">
          <div className="font-bold text-xs sm:text-sm text-slate-900 truncate" title={inst.institusi}>
            {inst.institusi}
          </div>
          <div className="text-xs text-slate-500 truncate mt-0.5">{inst.wilayah}</div>
        </div>
      </div>
      <div className="text-right shrink-0 pl-3">
        <span className="font-black text-sm sm:text-base text-blue-700 block tabular-nums">
          {inst.jumlah_kegiatan}
        </span>
        <span className="text-xs text-slate-500 block font-normal -mt-0.5">Riset</span>
      </div>
    </div>
  );
};

/** Card lima institusi dengan riset terbanyak (urut jumlah riset, bukan penilaian kinerja). */
export const TopInstitutionsCard: React.FC<{
  institutions: TopInstitution[];
  isLoading: boolean;
  isSuccess: boolean;
  error: unknown;
  onRetry: () => void;
  selected: string | null;
  onSelect: (institusi: string) => void;
}> = ({ institutions, isLoading, isSuccess, error, onRetry, selected, onSelect }) => (
  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
    <div>
      <div className="flex items-center gap-3 mb-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fef3c7] text-[#92400e]">
          <Award className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <h3 className="font-bold text-slate-900 text-base sm:text-lg">
          Institusi dengan riset terbanyak
        </h3>
      </div>

      <div className="space-y-3">
        {isLoading && <LoadingState />}
        {!!error && <ErrorState error={error} onRetry={onRetry} />}
        {isSuccess && institutions.length === 0 && <EmptyState label="Belum ada data institusi." />}
        {institutions.map((inst, idx) => (
          <TopInstitutionItem
            key={inst.institusi}
            inst={inst}
            rank={idx + 1}
            isSelected={selected === inst.institusi}
            onSelect={() => onSelect(inst.institusi)}
          />
        ))}
      </div>
    </div>
  </div>
);
