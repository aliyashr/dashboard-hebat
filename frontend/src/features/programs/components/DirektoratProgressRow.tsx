import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { DirektoratProgress } from '../lib/programStats';

export const STATUS_ITEMS = [
  {
    key: 'perumusan',
    label: 'Perumusan',
    color: 'bg-blue-700',
    textColor: 'text-blue-700',
    columnClass: 'sm:col-start-3',
  },
  {
    key: 'pelaksanaan',
    label: 'Pelaksanaan',
    color: 'bg-amber-400',
    textColor: 'text-amber-800',
    columnClass: 'sm:col-start-4',
  },
  {
    key: 'selesai',
    label: 'Selesai',
    color: 'bg-emerald-600',
    textColor: 'text-emerald-700',
    columnClass: 'sm:col-start-5',
  },
] as const;

/** Bar proporsional dengan jumlah status per direktorat. */
export const DirektoratProgressRow: React.FC<{ dir: DirektoratProgress; onDetail: () => void }> = ({ dir, onDetail }) => {
  const items = STATUS_ITEMS.map((item) => ({ ...item, count: dir[item.key] }));
  const total = items.reduce((sum, item) => sum + Math.max(0, item.count), 0);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[minmax(6rem,0.85fr)_minmax(6rem,1.4fr)_repeat(3,minmax(2rem,0.3fr))_auto] sm:gap-x-3">
      <div className="col-start-1 row-start-1 min-w-0">
        <span className="inline-flex max-w-full truncate rounded-full bg-[#eef3fb] px-3.5 py-1 text-[15px] font-semibold text-[#0b2447]" title={dir.name}>
          {dir.name}
        </span>
      </div>

      <div
        className="col-span-2 row-start-2 h-3 min-w-0 overflow-hidden rounded-full bg-slate-100 sm:col-span-4 sm:col-start-2 sm:row-start-1"
        role="img"
        aria-label={`${items.map((item) => `${item.count} ${item.label.toLowerCase()}`).join(', ')}`}
      >
        <div className="flex h-full w-full">
          {items.map((item, index) => (
            <div
              key={item.key}
              className={`h-full min-w-0 ${item.color}`}
              style={{ width: `${total > 0 ? (Math.max(0, item.count) / total) * 100 : 0}%` }}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onDetail}
        className="col-start-2 row-start-1 inline-flex items-center gap-1 self-center whitespace-nowrap text-base font-semibold text-blue-700 hover:text-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 sm:col-start-6 sm:row-start-1"
      >
        Detail <ArrowRight aria-hidden="true" size={16} />
      </button>

      <div className="col-span-2 row-start-3 grid grid-cols-3 gap-1 sm:col-start-2 sm:col-span-4 sm:row-start-2">
        {items.map((item) => (
          <div key={item.key} className="min-w-0 text-center">
            <span className={`text-base font-bold tabular-nums ${item.textColor}`}>{item.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
