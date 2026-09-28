import React from 'react';
import type { BudgetStat } from '../lib/programStats';

const formatMiliar = (value: number) => `Rp ${value.toFixed(value % 1 === 0 ? 0 : 1)} M`;

const realizationPercentage = (item: BudgetStat) => (item.anggaran > 0 ? (item.realisasi / item.anggaran) * 100 : 0);

/** Card "Sebaran Anggaran per Direktorat" dalam tabel anggaran dan realisasi. */
export const BudgetDistributionCard: React.FC<{
  stats: BudgetStat[];
  totalAnggaran: number;
  totalRealisasi: number;
}> = ({ stats, totalAnggaran, totalRealisasi }) => (
  <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
    <h3 className="font-extrabold text-slate-900 text-base mb-4">Sebaran Anggaran per Direktorat</h3>

    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="border-b border-blue-100 bg-blue-50/70 text-xs uppercase tracking-wide text-blue-900">
          <tr>
            <th scope="col" className="px-3 py-3 pr-4 font-extrabold">Direktorat</th>
            <th scope="col" className="px-4 py-3 text-right font-extrabold">Anggaran</th>
            <th scope="col" className="px-4 py-3 text-right font-extrabold">Realisasi</th>
            <th scope="col" className="px-3 py-3 pl-4 text-right font-extrabold">Realisasi (%)</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {stats.map((item) => (
            <tr key={item.code} className="transition-colors hover:bg-slate-50">
              <th scope="row" className="py-3 pr-4 font-extrabold text-blue-900">{item.name}</th>
              <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-700">{formatMiliar(item.anggaran)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-emerald-700">{formatMiliar(item.realisasi)}</td>
              <td className="py-3 pl-4 text-right">
                <span className="inline-flex rounded-full bg-blue-100 px-2 py-1 font-extrabold text-blue-800">
                  {realizationPercentage(item).toFixed(1)}%
                </span>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t border-slate-200 bg-slate-50">
          <tr>
            <th scope="row" className="py-3 pr-4 text-left font-extrabold text-slate-900">Total</th>
            <td className="px-4 py-3 text-right font-extrabold text-slate-900">{formatMiliar(totalAnggaran)}</td>
            <td className="px-4 py-3 text-right font-extrabold text-emerald-800">{formatMiliar(totalRealisasi)}</td>
            <td className="py-3 pl-4 text-right font-extrabold text-blue-900">
              {totalAnggaran > 0 ? ((totalRealisasi / totalAnggaran) * 100).toFixed(1) : '0.0'}%
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  </div>
);
