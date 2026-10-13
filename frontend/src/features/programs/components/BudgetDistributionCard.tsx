import React from 'react';
import type { BudgetStat } from '../lib/programStats';

const formatMiliar = (value: number) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  return `Rp ${safeValue.toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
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
  const directorateOrder = ['DPPM', 'DHK', 'DBTPP'];
  const orderedStats = [...stats].sort((a, b) => {
    const orderA = directorateOrder.indexOf(a.name.toUpperCase());
    const orderB = directorateOrder.indexOf(b.name.toUpperCase());
    return (orderA === -1 ? directorateOrder.length : orderA)
      - (orderB === -1 ? directorateOrder.length : orderB);
  });

  return (
    <div className="flex h-full min-w-0 flex-col rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
    <div className="mb-5">
      <h3 className="text-lg font-bold text-slate-900">Sebaran Anggaran per Direktorat</h3>
      <p className="text-sm text-slate-500">Anggaran dan realisasi tiap direktorat</p>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full min-w-[580px] text-left">
        <thead className="border-b border-slate-200 text-sm font-bold uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="px-2 py-3 pr-3 font-bold sm:px-3">Direktorat</th>
            <th scope="col" className="px-2 py-3 text-right font-bold sm:px-3">Anggaran</th>
            <th scope="col" className="px-2 py-3 text-right font-bold sm:px-3">Realisasi</th>
            <th scope="col" className="px-2 py-3 pl-3 font-bold sm:px-3">Persentase</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {orderedStats.map((item) => {
            const percentage = realizationPercentage(item.anggaran, item.realisasi);

            return (
              <tr key={item.code} className="transition-colors hover:bg-slate-50">
                <th scope="row" className="px-2 py-2 pr-3 sm:px-3">
                  <span className="inline-flex max-w-full truncate rounded-lg bg-slate-100 px-3 py-1 text-base font-bold text-slate-700" title={item.name}>{item.name}</span>
                </th>
                <td className="whitespace-nowrap px-2 py-2 text-right text-base font-bold text-blue-700 sm:px-3">{formatMiliar(item.anggaran)}</td>
                <td className="whitespace-nowrap px-2 py-2 text-right text-base font-bold text-[#daa620] sm:px-3">{formatMiliar(item.realisasi)}</td>
                <td className="px-2 py-2 pl-3 sm:px-3">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-20 shrink-0 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`${percentage.toFixed(1)}% terealisasi`}>
                      <div className={`h-full rounded-full ${percentage >= 100 ? 'bg-emerald-600' : 'bg-blue-700'}`} style={{ width: `${percentage}%` }} />
                    </div>
                    <span className={`whitespace-nowrap text-base font-bold tabular-nums ${percentage >= 100 ? 'text-emerald-700' : 'text-slate-600'}`}>{percentage.toFixed(1)}%</span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t border-slate-200 bg-slate-50 text-slate-900">
          <tr>
            <th scope="row" className="rounded-bl-xl px-2 py-2 pr-3 text-left text-base font-extrabold sm:px-3">Total</th>
            <td className="whitespace-nowrap px-2 py-2 text-right text-base font-extrabold text-slate-900 sm:px-3">{formatMiliar(totalAnggaran)}</td>
            <td className="whitespace-nowrap px-2 py-2 text-right text-base font-extrabold text-slate-900 sm:px-3">{formatMiliar(totalRealisasi)}</td>
            <td className="rounded-br-xl px-2 py-2 pl-3 sm:px-3">
              <div className="flex items-center gap-2">
                <div className="h-2 w-20 shrink-0 overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`${totalPercentage.toFixed(1)}% terealisasi`}>
                  <div className="h-full rounded-full bg-slate-900" style={{ width: `${totalPercentage}%` }} />
                </div>
                <span className="whitespace-nowrap text-base font-extrabold tabular-nums">{totalPercentage.toFixed(1)}%</span>
              </div>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
  );
};
