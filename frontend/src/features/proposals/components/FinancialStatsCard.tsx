import React from 'react';
import { CreditCard } from 'lucide-react';
import { formatRupiah } from '../../../lib/format';
import type { ProposalSummary } from '../../../types/api';

/** Card "Statistik Keuangan": dana disetujui, sudah cair, sisa, dan progress pencairan. */
export const FinancialStatsCard: React.FC<{ keuangan?: ProposalSummary['keuangan'] }> = ({ keuangan }) => {
  const disetujui = keuangan?.total_dana_disetujui ?? 0;
  const cair = keuangan?.total_dana_cair ?? 0;
  const persen = Number.isFinite(keuangan?.persentase_cair) ? keuangan?.persentase_cair ?? 0 : 0;
  const persenCair = Math.min(100, Math.max(0, persen));
  const persenSisa = Math.max(0, 100 - persenCair);
  const sisa = Math.max(0, disetujui - cair);

  return (
    <div className="flex min-w-0 flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7">
      {/* Card Header: Icon + Title */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#fef3c7] text-[#92400e]">
          <CreditCard className="h-5 w-5" strokeWidth={2.2} />
        </div>
        <h3 className="text-base font-bold text-slate-900 sm:text-lg">
          Statistik Keuangan
        </h3>
      </div>

      {/* Inner Hero Card (Vibrant Royal Blue) */}
      <div className="mt-6 rounded-2xl bg-gradient-to-r from-[#17389a] via-[#1d48be] to-[#2557ce] p-6 text-white shadow-sm sm:p-7">
        <p className="text-xs font-medium text-white/80 sm:text-sm">
          Total Dana Disetujui
        </p>
        <p className="mt-1 break-words text-2xl font-black leading-tight tracking-tight sm:text-3xl lg:text-4xl text-white">
          {formatRupiah(disetujui)}
        </p>

        {/* Progress Bar */}
        <div className="mt-5">
          <div
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/25 sm:h-3"
            role="img"
            aria-label={`${persenCair.toFixed(1)}% dana sudah dicairkan`}
          >
            <div
              className="h-full rounded-full bg-[#fbc02d] transition-[width] duration-500"
              style={{ width: `${persenCair}%` }}
            />
          </div>
          <p className="mt-2.5 text-xs font-medium text-white/80 sm:text-sm">
            {persenCair.toFixed(1)}% dana sudah dicairkan
          </p>
        </div>
      </div>

      {/* Breakdown Rows */}
      <div className="mt-6 divide-y divide-slate-100">
        {/* Row 1: Dana Sudah Cair */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5 first:pt-0">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#f59e0b]" aria-hidden="true" />
            <span>
              Dana Sudah Cair <span className="font-normal text-slate-400">(Tahap I + II)</span>
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm font-bold sm:text-base">
            <span className="tabular-nums text-slate-900">{formatRupiah(cair)}</span>
            <span className="tabular-nums text-[#b45309] sm:min-w-[48px] text-right">
              {persenCair.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Row 2: Sisa Belum Cair */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3.5 last:pb-0">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-slate-800">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#2563eb]" aria-hidden="true" />
            <span>Sisa Belum Cair</span>
          </div>
          <div className="flex items-center gap-4 text-sm font-bold sm:text-base">
            <span className="tabular-nums text-slate-900">{formatRupiah(sisa)}</span>
            <span className="tabular-nums text-blue-600 sm:min-w-[48px] text-right">
              {persenSisa.toFixed(1)}%
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
