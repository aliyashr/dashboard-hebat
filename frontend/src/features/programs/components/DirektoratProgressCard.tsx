import React from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { DirektoratProgress } from '../lib/programStats';
import { DirektoratProgressRow, STATUS_ITEMS } from './DirektoratProgressRow';

/** Card "Program Per Direktorat". */
export const DirektoratProgressCard: React.FC<{
  stats: DirektoratProgress[];
  isLoading: boolean;
  isSuccess: boolean;
  error: unknown;
  onRetry: () => void;
  onSelectDirektorat: (name: string) => void;
}> = ({ stats, isLoading, isSuccess, error, onRetry, onSelectDirektorat }) => (
  <div className="flex h-full min-w-0 flex-col panel p-5 sm:p-7">
    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
      <div>
        <h3 className="text-xl font-semibold tracking-tight text-[#0b2447]">Program per Direktorat</h3>
        <p className="text-base text-slate-500">Sebaran program berdasarkan tahap</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-slate-500" aria-label="Legenda status program">
        {STATUS_ITEMS.map((item) => (
          <span key={item.key} className="flex items-center gap-3">
            <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} aria-hidden="true" />
            {item.label}
          </span>
        ))}
      </div>
    </div>

    <div className="divide-y divide-slate-100">
      {isLoading && <LoadingState />}
      {!!error && <ErrorState error={error} onRetry={onRetry} />}
      {isSuccess && stats.length === 0 && <EmptyState label="Belum ada program." />}
      {stats.map((dir) => (
        <DirektoratProgressRow key={dir.code} dir={dir} onDetail={() => onSelectDirektorat(dir.name)} />
      ))}
    </div>
  </div>
);
