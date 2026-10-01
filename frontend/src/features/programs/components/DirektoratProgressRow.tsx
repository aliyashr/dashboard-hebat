import React from 'react';
import type { DirektoratProgress } from '../lib/programStats';

const STATUS_ITEMS = [
  {
    key: 'perumusan',
    label: 'Perumusan',
    color: 'bg-gradient-to-br from-[#EF4444] via-[#a82f02] to-[#ce2500]',
  },
  {
    key: 'pelaksanaan',
    label: 'Pelaksanaan',
    color: 'bg-gradient-to-br from-[#fae912] via-[#f7e244] to-[#bebe16]',
  },
  {
    key: 'selesai',
    label: 'Selesai',
    color: 'bg-gradient-to-br from-[#10b963] via-[#078545] to-[#00b36d]',
  },
] as const;

/** Bar proporsional dengan jumlah status yang sejajar pada kolom tetap. */
export const DirektoratProgressRow: React.FC<{ dir: DirektoratProgress; onDetail: () => void }> = ({ dir, onDetail }) => {
  const items = STATUS_ITEMS.map((item) => ({ ...item, count: dir[item.key] }));
  const firstActive = items.findIndex((item) => item.count > 0);
  const lastActive = items.reduce((lastIndex, item, index) => (item.count > 0 ? index : lastIndex), -1);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 sm:grid-cols-[minmax(6rem,8rem)_minmax(0,1fr)_auto] sm:gap-x-3">
      <div className="col-start-1 row-start-1 min-w-0 rounded-full border border-[#174699] bg-white px-2 py-1 text-center text-xs font-bold text-[#174699] shadow-sm sm:px-3 sm:text-sm">
        {dir.name}
      </div>

      <div className="col-span-2 row-start-2 relative h-7 min-w-0 overflow-hidden rounded-full bg-slate-100 shadow-inner sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <div className="flex h-full w-full">
          {items.map((item, index) => (
            <div
              key={item.key}
              className={`h-full min-w-0 transition-all ${item.color} ${
                index === firstActive ? 'rounded-l-full' : ''
              } ${index === lastActive ? 'rounded-r-full' : ''}`}
              style={{ width: `${dir.total > 0 ? (item.count / dir.total) * 100 : 0}%` }}
              title={`${item.label}: ${item.count} program`}
            />
          ))}
        </div>
        <div className="absolute inset-y-0 right-0 flex items-center bg-slate-900/15 px-2 text-xs font-extrabold tabular-nums text-white">
          {dir.total}
        </div>
      </div>

      <button
        type="button"
        onClick={onDetail}
        className="col-start-2 row-start-1 self-center shrink-0 cursor-pointer rounded-md bg-white px-1.5 py-1 text-xs font-bold text-[#174699] hover:bg-[#102f78] hover:text-white sm:col-start-3 sm:row-start-1 sm:px-2 sm:text-sm"
      >
        Detail &rarr;
      </button>

      <div className="col-span-2 row-start-3 grid grid-cols-3 gap-1 sm:col-span-1 sm:col-start-2 sm:row-start-2">
        {items.map((item) => (
          <div key={item.key} className="min-w-0 text-center">
            <div className="flex items-center justify-center gap-1 text-[9px] font-semibold leading-tight text-slate-500 sm:text-[10px]">
              <span className={`h-2 w-2 shrink-0 rounded-full ${item.color}`} aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </div>
            <div className="text-xs font-bold tabular-nums text-slate-800">{item.count}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
