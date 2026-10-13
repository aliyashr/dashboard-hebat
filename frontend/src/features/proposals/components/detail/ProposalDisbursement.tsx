
import React from 'react';
import { Wallet } from 'lucide-react';
import {
  formatIndoDate,
  formatRupiah,
  isCair,
  PENCAIRAN_LABELS,
} from '../../../../lib/format';
import type {
  PencairanInfo,
  ProposalDetail,
} from '../../../../types/api';

const PencairanRow: React.FC<{
  label: string;
  info?: PencairanInfo | null;
}> = ({ label, info }) => (
  <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3">
    <div className="text-xs font-bold text-slate-800">
      {label}
    </div>

    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-2">
      <div className="min-w-0 flex-1 text-[11px] leading-relaxed text-slate-500">
        {info ? formatRupiah(info.jumlah) : 'Belum diajukan'}
        {info?.tanggal_cair
          ? ` • cair ${formatIndoDate(info.tanggal_cair)}`
          : ''}
      </div>

      <span
        className={`w-fit shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-[9px] font-bold ${
          info && isCair(info.status)
            ? 'bg-emerald-100 text-emerald-800'
            : 'bg-slate-100 text-slate-600'
        }`}
      >
        {info ? PENCAIRAN_LABELS[info.status] ?? info.status : '-'}
      </span>
    </div>
  </div>
);

/** Status pencairan dana Tahap I (70%) dan Tahap II (30%). */
export const ProposalDisbursement: React.FC<{
  pencairan: ProposalDetail['pencairan'];
}> = ({ pencairan }) => (
  <div className="space-y-2">
    <h4 className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
      <Wallet className="h-4 w-4 text-blue-600" />
      Pencairan Dana
    </h4>

    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <PencairanRow
        label="Tahap I (70%)"
        info={pencairan.TAHAP_1}
      />

      <PencairanRow
        label="Tahap II (30%)"
        info={pencairan.TAHAP_2}
      />
    </div>
  </div>
);

export default ProposalDisbursement;