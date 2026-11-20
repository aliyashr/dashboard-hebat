import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { DirektoratProgress } from '../lib/programStats';

/** Warna status: abu (perumusan), biru utama (pelaksanaan), navy (selesai); tanpa biru muda. */
export const STATUS_ITEMS = [
  { key: 'perumusan', label: 'Perumusan', color: 'bg-slate-400' },
  { key: 'pelaksanaan', label: 'Pelaksanaan', color: 'bg-brand-600' },
  { key: 'selesai', label: 'Selesai', color: 'bg-[#0b2447]' },
] as const;

/**
 * Satu direktorat: nama + total + tombol detail, bar komposisi selebar kartu,
 * lalu jumlah per status (label menyatu dengan angka, jadi tidak perlu legenda terpisah).
 */
export const DirektoratProgressRow: React.FC<{ dir: DirektoratProgress; onDetail: () => void }> = ({ dir, onDetail }) => {
  const items = STATUS_ITEMS.map((item) => ({ ...item, count: Math.max(0, dir[item.key]) }));
  const total = items.reduce((sum, item) => sum + item.count, 0);

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-baseline gap-2">
          <span className="truncate text-base font-semibold text-[#0b2447]" title={dir.name}>{dir.name}</span>
          <span className="shrink-0 text-sm text-slate-500">{total} program</span>
        </div>
        <button
          type="button"
          onClick={onDetail}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-semibold text-brand-700 hover:text-brand-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Detail <ArrowRight aria-hidden="true" size={15} />
        </button>
      </div>

      <div
        className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
        role="img"
        aria-label={items.map((item) => `${item.count} ${item.label.toLowerCase()}`).join(', ')}
      >
        {items.map((item) => (
          <div
            key={item.key}
            className={`h-full ${item.color}`}
            style={{ width: `${total > 0 ? (item.count / total) * 100 : 0}%` }}
          />
        ))}
      </div>

      <dl className="mt-2.5 grid grid-cols-3 gap-3">
        {items.map((item) => (
          <div key={item.key} className="flex min-w-0 items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${item.color}`} aria-hidden="true" />
            <dt className="truncate text-sm text-slate-500">{item.label}</dt>
            <dd className="text-sm font-semibold tabular-nums text-[#0b2447]">{item.count}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
};
