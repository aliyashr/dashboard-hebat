import React from 'react';
import { formatRupiah } from '../../../lib/format';
import type { ProposalSummary } from '../../../types/api';

const StatLine: React.FC<{ label: string; value: string; valueClass: string }> = ({ label, value, valueClass }) => (
  <div className="flex items-center justify-between">
    <span className="text-slate-600 font-medium">{label}</span>
    <span className={`font-bold ${valueClass} text-sm`}>{value}</span>
  </div>
);

/** Card "Statistik Keuangan": dana disetujui, sudah cair, sisa, dan progress pencairan. */
export const FinancialStatsCard: React.FC<{ keuangan?: ProposalSummary['keuangan'] }> = ({ keuangan }) => {
  const disetujui = keuangan?.total_dana_disetujui ?? 0;
  const cair = keuangan?.total_dana_cair ?? 0;
  const persen = keuangan?.persentase_cair ?? 0;

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
      <div>
        <h3 className="font-extrabold text-slate-900 text-sm mb-4">Statistik Keuangan</h3>
        <div className="space-y-2.5 text-xs">
          <StatLine label="Total Dana Disetujui" value={formatRupiah(keuangan?.total_dana_disetujui)} valueClass="text-blue-700" />
          <StatLine label="Dana Sudah Cair (Tahap I + II)" value={formatRupiah(keuangan?.total_dana_cair)} valueClass="text-emerald-600" />
          <StatLine label="Sisa Belum Cair" value={formatRupiah(Math.max(0, disetujui - cair))} valueClass="text-slate-900" />
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100">
        <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium mb-1">
          <span>Persentase Dana Dicairkan</span>
          <span className="font-bold text-slate-600">{persen}%</span>
        </div>
        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, persen)}%` }}
          ></div>
        </div>
      </div>
    </div>
  );
};
