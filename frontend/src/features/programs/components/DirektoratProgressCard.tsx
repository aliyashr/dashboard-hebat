import React from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { DirektoratProgress } from '../lib/programStats';
import { DirektoratProgressRow } from './DirektoratProgressRow';

/** Card "Program Per Direktorat". */
export const DirektoratProgressCard: React.FC<{
  stats: DirektoratProgress[];
  isLoading: boolean;
  isSuccess: boolean;
  error: unknown;
  onRetry: () => void;
  onSelectDirektorat: (name: string) => void;
}> = ({ stats, isLoading, isSuccess, error, onRetry, onSelectDirektorat }) => (
  <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
    <h3 className="font-extrabold text-slate-900 text-base mb-4">Program Per Direktorat</h3>

    <div className="space-y-4">
      {isLoading && <LoadingState />}
      {!!error && <ErrorState error={error} onRetry={onRetry} />}
      {isSuccess && stats.length === 0 && <EmptyState label="Belum ada program." />}
      {stats.map((dir) => (
        <DirektoratProgressRow key={dir.code} dir={dir} onDetail={() => onSelectDirektorat(dir.name)} />
      ))}
    </div>
  </div>
);
