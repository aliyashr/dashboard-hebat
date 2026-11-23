import React from 'react';
import { CreditCard } from 'lucide-react';
import { formatRupiah, formatPercent } from '../../../lib/format';
import type { ProposalSummary } from '../../../types/api';

type Segment = { key: string; label: string; hint?: string; value: number; dot: string; bar: string; pctText: string };

const pctOf = (value: number, total: number) => (total > 0 ? Math.min(100, Math.max(0, (value / total) * 100)) : 0);

/** Card "Statistik Keuangan": total dana disetujui, cair tahap 1, cair tahap 2, dan belum cair. */
export const FinancialStatsCard: React.FC<{ keuangan?: ProposalSummary['keuangan'] }> = ({ keuangan }) => {
  const disetujui = keuangan?.total_dana_disetujui ?? 0;
  const cair = keuangan?.total_dana_cair ?? 0;
  const tahap1 = keuangan?.total_cair_tahap_1 ?? 0;
  const tahap2 = keuangan?.total_cair_tahap_2 ?? 0;
  const belumCair = keuangan?.total_belum_cair ?? Math.max(0, disetujui - cair);
  const persenCair = pctOf(cair, disetujui);

  const segments: Segment[] = [
    { key: 't1', label: 'Cair Tahap 1', hint: '70%', value: tahap1, dot: 'bg-sky-300', bar: 'bg-sky-300', pctText: 'text-blue-600' },
    { key: 't2', label: 'Cair Tahap 2', hint: '30%', value: tahap2, dot: 'bg-brand-500', bar: 'bg-brand-400', pctText: 'text-blue-600' },
    { key: 'sisa', label: 'Belum Cair', value: belumCair, dot: 'bg-slate-300', bar: '', pctText: 'text-slate-500' },
  ];

  return (
    <div className="flex min-w-0 flex-col panel panel-accent p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <CreditCard className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <h3 className="text-xl font-semibold tracking-tight text-[#0b2447]">Statistik Keuangan</h3>
      </div>

      {/* Total dana disetujui + komposisi pencairan */}
      <div className="mt-5 rounded-[24px] bg-gradient-to-br from-[#0b2447] to-[#1e4fae] p-5 text-white shadow-sm sm:p-6">
        <p className="text-xs font-medium text-white/80 sm:text-sm">Total Dana Disetujui</p>
        <p className="mt-1 break-words text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">
          {formatRupiah(disetujui)}
        </p>
        <div
          className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-white/25"
          role="img"
          aria-label={segments.map((s) => `${s.label} ${formatPercent(pctOf(s.value, disetujui))}`).join(', ')}
        >
          {segments
            .filter((s) => s.bar)
            .map((s) => (
              <span
                key={s.key}
                className={`h-full transition-[width] duration-500 ${s.bar}`}
                style={{ width: `${pctOf(s.value, disetujui)}%` }}
              />
            ))}
        </div>
        <p className="mt-2 text-xs font-medium text-white/80 sm:text-sm">
          {formatPercent(persenCair)} dana sudah dicairkan ({formatRupiah(cair)})
        </p>
      </div>

      {/* Rincian per tahap pencairan */}
      <dl className="mt-4 divide-y divide-slate-100">
        {segments.map((s) => (
          <div key={s.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 last:pb-0">
            <dt className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} aria-hidden="true" />
              <span>
                {s.label}
                {s.hint && <span className="font-normal text-slate-400"> ({s.hint})</span>}
              </span>
            </dt>
            <dd className="flex items-center gap-4 text-sm font-bold sm:text-base">
              <span className="tabular-nums text-[#0b2447]">{formatRupiah(s.value)}</span>
              <span className={`min-w-[52px] text-right tabular-nums ${s.pctText}`}>
                {formatPercent(pctOf(s.value, disetujui))}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};
