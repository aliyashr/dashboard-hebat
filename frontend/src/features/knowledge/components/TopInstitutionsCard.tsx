import React from 'react';
import { Award } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { TopInstitution } from '../../../types/api';

const RANK_CLASS = ['bg-amber-400 text-slate-900', 'bg-slate-300 text-slate-800', 'bg-amber-700 text-white'];

const TopInstitutionItem: React.FC<{
  inst: TopInstitution;
  rank: number;
  isSelected: boolean;
  onSelect: () => void;
}> = ({ inst, rank, isSelected, onSelect }) => (
  <div
    onClick={onSelect}
    className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
      isSelected ? 'bg-blue-50 border-blue-400 shadow-sm' : 'bg-slate-50/70 border-slate-100 hover:bg-slate-100'
    }`}
  >
    <div className="flex items-center gap-3">
      <span
        className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
          RANK_CLASS[rank - 1] ?? 'bg-slate-200 text-slate-600'
        }`}
      >
        {rank}
      </span>
      <div>
        <div className="font-bold text-xs text-slate-900 line-clamp-1">{inst.institusi}</div>
        <div className="text-[10px] text-slate-400">{inst.wilayah}</div>
      </div>
    </div>
    <div className="text-right">
      <span className="font-extrabold text-xs text-blue-700">{inst.jumlah_kegiatan}</span>
      <span className="text-[10px] text-slate-400 block">Riset</span>
    </div>
  </div>
);

/** Card "Top 5 Institusi Berkinerja Riset". */
export const TopInstitutionsCard: React.FC<{
  institutions: TopInstitution[];
  isLoading: boolean;
  isSuccess: boolean;
  error: unknown;
  onRetry: () => void;
  selected: string | null;
  onSelect: (institusi: string) => void;
}> = ({ institutions, isLoading, isSuccess, error, onRetry, selected, onSelect }) => (
  <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
    <div>
      <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2 mb-4">
        <Award className="w-4 h-4 text-amber-500" />
        Top 5 Institusi Berkinerja Riset
      </h3>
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
