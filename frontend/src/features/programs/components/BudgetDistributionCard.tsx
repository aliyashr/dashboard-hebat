import React from 'react';
import type { BudgetStat } from '../lib/programStats';
import { BudgetDonutChart } from './BudgetDonutChart';

const LegendColumn: React.FC<{
  title: string;
  stats: BudgetStat[];
  dotColor: (item: BudgetStat) => string;
  value: (item: BudgetStat) => string;
  totalLabel: string;
  total: number;
}> = ({ title, stats, dotColor, value, totalLabel, total }) => (
  <div>
    <span className="font-bold text-slate-500 block mb-2 text-xs">{title}</span>
    <div className="space-y-1.5">
      {stats.map((item) => (
        <div key={item.code} className="flex items-center justify-between">
          <span className="text-slate-600 flex items-center gap-1.5 font-medium">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dotColor(item) }}></span>
            {item.code}
          </span>
          <span className="font-bold text-slate-900 text-xs">{value(item)}</span>
        </div>
      ))}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-bold">
        <span className="text-slate-500 text-xs">{totalLabel}</span>
        <span className="text-slate-900 text-xs">Rp {total.toFixed(1)} M</span>
      </div>
    </div>
  </div>
);

/** Card "Sebaran Anggaran per Direktorat": donut + legenda anggaran & realisasi. */
export const BudgetDistributionCard: React.FC<{
  stats: BudgetStat[];
  totalAnggaran: number;
  totalRealisasi: number;
}> = ({ stats, totalAnggaran, totalRealisasi }) => (
  <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
    <h3 className="font-extrabold text-slate-900 text-base mb-4">Sebaran Anggaran per Direktorat</h3>

    <div className="flex flex-col sm:flex-row items-center gap-5">
      <BudgetDonutChart stats={stats} />

      <div className="flex-1 w-full grid grid-cols-2 gap-4 text-sm">
        <LegendColumn
          title="Anggaran"
          stats={stats}
          dotColor={(item) => item.color}
          value={(item) => `Rp ${item.anggaran.toFixed(1)} M`}
          totalLabel="Total"
          total={totalAnggaran}
        />
        <LegendColumn
          title="Realisasi"
          stats={stats}
          dotColor={(item) => item.lightColor}
          value={(item) => `Rp ${item.realisasi.toFixed(item.realisasi % 1 === 0 ? 0 : 1)} M`}
          totalLabel="Total Realisasi"
          total={totalRealisasi}
        />
      </div>
    </div>
  </div>
);
