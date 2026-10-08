import React from 'react';
import { BudgetDonutChart } from './BudgetDonutChart';
import type { BudgetStat } from '../lib/programStats';

const formatMiliar = (value: number) => `Rp ${value.toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;

export const OperatorBudgetCard: React.FC<{
  directorate: string;
  stats: BudgetStat[];
  totalAnggaran: number;
  totalRealisasi: number;
}> = ({ directorate, stats, totalAnggaran, totalRealisasi }) => {
  const realizationRate = totalAnggaran > 0 ? (totalRealisasi / totalAnggaran) * 100 : 0;
  const remainingBudget = Math.max(0, totalAnggaran - totalRealisasi);
  const budgetStat = stats.find((item) => item.code === directorate) ?? {
    code: directorate,
    name: directorate,
    anggaran: totalAnggaran,
    realisasi: totalRealisasi,
    color: '#0f766e',
    lightColor: '#99f6e4',
  };
  const chartStat = { ...budgetStat, anggaran: totalAnggaran, realisasi: totalRealisasi };

  return (
    <section className="lg:col-span-5 flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-700">{directorate}</p>
        <h3 className="mt-1 text-lg font-extrabold text-slate-900 sm:text-xl">Realisasi Anggaran</h3>
        <p className="mt-1 text-sm text-slate-500">Perbandingan realisasi terhadap total pagu direktorat.</p>
      </div>

      <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
        <div className="relative h-36 w-36 shrink-0" aria-label={`Realisasi ${realizationRate.toFixed(1)} persen`}>
          {totalAnggaran > 0 ? (
            <BudgetDonutChart stats={[chartStat]} />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-full border-[14px] border-slate-100 text-center text-[10px] font-semibold text-slate-400">
              Belum ada pagu
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-black leading-none tabular-nums text-slate-900">{realizationRate.toFixed(0)}%</span>
            <span className="mt-1 text-[10px] font-semibold uppercase text-slate-500">Realisasi</span>
          </div>
        </div>

        <dl className="grid w-full min-w-0 flex-1 grid-cols-1 gap-3">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <dt className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-teal-700" aria-hidden="true" />
              <span className="truncate">Realisasi</span>
            </dt>
            <dd className="shrink-0 text-right text-sm font-extrabold tabular-nums text-slate-900">{formatMiliar(totalRealisasi)}</dd>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3">
            <dt className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-teal-200" aria-hidden="true" />
              <span className="truncate">Sisa pagu</span>
            </dt>
            <dd className="shrink-0 text-right text-sm font-extrabold tabular-nums text-slate-900">{formatMiliar(remainingBudget)}</dd>
          </div>
          <div className="flex min-w-0 items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <dt className="truncate text-sm font-semibold text-slate-600">Total anggaran</dt>
            <dd className="shrink-0 text-right text-sm font-extrabold tabular-nums text-slate-900">{formatMiliar(totalAnggaran)}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
};