import React from 'react';
import type { BudgetStat } from '../lib/programStats';
import { DIREKTORATS } from '../../../types/access';
import { formatPercent } from '../../../lib/format';

/** Nilai dalam miliar tanpa "Rp" (satuan Rp sudah di judul kolom), mis. "33,9 M". */
const formatMiliar = (value: number) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `${safeValue.toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
};

const realizationPercentage = (anggaran: number, realisasi: number) => {
  if (!Number.isFinite(anggaran) || !Number.isFinite(realisasi) || anggaran <= 0) return 0;
  return Math.min(100, Math.max(0, (realisasi / anggaran) * 100));
};

/** Card "Sebaran Anggaran per Direktorat" dalam tabel anggaran dan realisasi. */
export const BudgetDistributionCard: React.FC<{
  stats: BudgetStat[];
  totalAnggaran: number;
  totalRealisasi: number;
}> = ({ stats, totalAnggaran, totalRealisasi }) => {
  const totalPercentage = realizationPercentage(totalAnggaran, totalRealisasi);
  const directorateOrder: string[] = DIREKTORATS;
  const orderedStats = [...stats].sort((a, b) => {
    const orderA = directorateOrder.indexOf(a.name.toUpperCase());
    const orderB = directorateOrder.indexOf(b.name.toUpperCase());
    return (orderA === -1 ? directorateOrder.length : orderA)
      - (orderB === -1 ? directorateOrder.length : orderB);
  });

  return (
    <div className="flex h-full min-w-0 flex-col panel panel-accent p-5 sm:p-7">
    <div className="mb-5">
      <h3 className="text-xl font-semibold tracking-tight text-[#0b2447]">Sebaran Anggaran per Direktorat</h3>
      <p className="text-sm text-slate-500">Anggaran dan realisasi tiap direktorat</p>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full min-w-[580px] text-center">
        <thead className="border-b border-slate-100 text-sm font-medium text-slate-500">
          <tr>
            <th scope="col" className="px-3 py-3 text-center font-bold">Direktorat</th>
            <th scope="col" className="px-3 py-3 text-center font-bold">Anggaran (Rp)</th>
            <th scope="col" className="px-3 py-3 text-center font-bold">Realisasi (Rp)</th>
            <th scope="col" className="px-3 py-3 text-center font-bold">Persentase</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {orderedStats.map((item) => {
            const percentage = realizationPercentage(item.anggaran, item.realisasi);

            return (
              <tr key={item.code} className="transition-colors hover:bg-slate-50">
                <th scope="row" className="px-3 py-3 text-center text-[15px] font-semibold text-[#0b2447]">
                  <span className="block truncate" title={item.name}>{item.name}</span>
                </th>
                <td className="whitespace-nowrap px-3 py-3 text-center text-base font-semibold tabular-nums text-[#0b2447]">{formatMiliar(item.anggaran)}</td>
                <td className="whitespace-nowrap px-3 py-3 text-center text-base font-semibold tabular-nums text-[#0b2447]">{formatMiliar(item.realisasi)}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center justify-center gap-2">
                    <div className="h-2 w-20 shrink-0 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`${formatPercent(percentage)} terealisasi`}>
                      <div className={`h-full rounded-full ${percentage >= 100 ? 'bg-[#0b2447]' : 'bg-brand-600'}`} style={{ width: `${percentage}%` }} />
                    </div>
                    <span className="w-14 whitespace-nowrap text-right text-base font-semibold tabular-nums text-[#0b2447]">{formatPercent(percentage)}</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="bg-[#f4f7fc] text-slate-900">
          <tr>
            <th scope="row" className="rounded-bl-xl px-3 py-3 text-center text-base font-bold text-[#0b2447]">Total</th>
            <td className="whitespace-nowrap px-3 py-3 text-center text-base font-bold tabular-nums text-[#0b2447]">{formatMiliar(totalAnggaran)}</td>
            <td className="whitespace-nowrap px-3 py-3 text-center text-base font-bold tabular-nums text-[#0b2447]">{formatMiliar(totalRealisasi)}</td>
            <td className="rounded-br-xl px-3 py-3">
              <div className="flex items-center justify-center gap-2">
                <div className="h-2 w-20 shrink-0 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`${formatPercent(totalPercentage)} terealisasi`}>
                  <div className="h-full rounded-full bg-[#0b2447]" style={{ width: `${totalPercentage}%` }} />
                </div>
                <span className="w-14 whitespace-nowrap text-right text-base font-bold tabular-nums text-[#0b2447]">{formatPercent(totalPercentage)}</span>
              </div>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
  );
};
