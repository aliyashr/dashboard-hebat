import React from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { DirektoratProgress } from '../lib/programStats';
import { DirektoratProgressRow } from './DirektoratProgressRow';

/** Card "Program per Direktorat": daftar direktorat dengan bar komposisi status program. */
export const DirektoratProgressCard: React.FC<{
  stats: DirektoratProgress[];
  isLoading: boolean;
  isSuccess: boolean;
  error: unknown;
  onRetry: () => void;
  onSelectDirektorat: (name: string) => void;
}> = ({ stats, isLoading, isSuccess, error, onRetry, onSelectDirektorat }) => (
  <div className="flex h-full min-w-0 flex-col panel panel-accent p-5 sm:p-7">
    <div className="mb-5">
      <h3 className="text-xl font-semibold tracking-tight text-[#0b2447]">Program per Direktorat</h3>
      <p className="text-sm text-slate-500">Sebaran program berdasarkan tahap</p>
    </div>

    {isLoading && <LoadingState />}
    {!!error && <ErrorState error={error} onRetry={onRetry} />}
    {isSuccess && stats.length === 0 && <EmptyState label="Belum ada program." />}
    {stats.length > 0 && (
      <ul className="divide-y divide-slate-100">
        {stats.map((dir) => (
          <DirektoratProgressRow key={dir.code} dir={dir} onDetail={() => onSelectDirektorat(dir.name)} />
        ))}
      </ul>
    )}
  </div>
);
