import React from 'react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import { formatPercent } from '../../../lib/format';

const STATUS_ITEMS = [
  { key: 'perumusan', label: 'Perumusan', filter: 'PERUMUSAN', color: 'bg-blue-200' },
  { key: 'ongoing', label: 'Pelaksanaan', filter: 'PELAKSANAAN', color: 'bg-blue-500' },
  { key: 'finished', label: 'Selesai', filter: 'SELESAI', color: 'bg-[#0b2447]' },
] as const;

type StatusCounts = { total: number; perumusan: number; ongoing: number; finished: number };

export const OperatorProgramStatusCard: React.FC<{
  directorate: string;
  counts?: StatusCounts;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
  onFilterStatus: (status: 'PERUMUSAN' | 'PELAKSANAAN' | 'SELESAI') => void;
}> = ({ directorate, counts, isLoading, error, onRetry, onFilterStatus }) => {
  const total = counts?.total ?? 0;

  return (
    <section className="lg:col-span-7 flex min-w-0 flex-col panel panel-accent p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-blue-700">{directorate}</p>
          <h3 className="mt-1 text-xl font-semibold tracking-tight text-[#0b2447]">Komposisi Status Program</h3>
        </div>
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-right">
          <p className="text-xs font-bold text-slate-500">Total program</p>
          <p className="text-xl font-bold leading-tight tabular-nums text-[#0b2447]">{isLoading ? '…' : total}</p>
        </div>
      </div>

      {isLoading && <div className="mt-4"><LoadingState /></div>}
      {!!error && <div className="mt-4"><ErrorState error={error} onRetry={onRetry} /></div>}

      {!isLoading && !error && (
        <>
          <div
            className="mt-5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100"
            role="img"
            aria-label={`Komposisi ${total} program ${directorate} berdasarkan status`}
          >
            {STATUS_ITEMS.map((item) => {
              const count = counts?.[item.key] ?? 0;
              return (
                <span
                  key={item.key}
                  className={`h-full ${item.color}`}
                  style={{ width: `${total > 0 ? (count / total) * 100 : 0}%` }}
                />
              );
            })}
          </div>

          <div className="mt-4 grid grid-cols-3 gap-1 sm:gap-2">
            {STATUS_ITEMS.map((item) => {
              const count = counts?.[item.key] ?? 0;
              const percentage = total > 0 ? (count / total) * 100 : 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onFilterStatus(item.filter)}
                  className="min-w-0 rounded-lg px-1 py-2 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:px-2"
                  aria-label={`Tampilkan ${count} program berstatus ${item.label}`}
                >
                  <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-600 sm:text-sm">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${item.color}`} aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <span className="mt-1 block text-lg font-bold tabular-nums text-[#0b2447] sm:text-xl">{count}</span>
                  <span className="block text-xs font-medium tabular-nums text-slate-500 sm:text-xs">{formatPercent(percentage)}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};