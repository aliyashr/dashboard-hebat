import React from 'react';
import { Wallet } from 'lucide-react';
import { formatIndoDate, formatRupiah, isCair, PENCAIRAN_LABELS } from '../../../../lib/format';
import type { PencairanInfo, ProposalDetail } from '../../../../types/api';

const PencairanRow: React.FC<{ label: string; info?: PencairanInfo | null }> = ({ label, info }) => (
    <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-white">
    <div className="space-y-1.5">
      <div className="font-bold text-slate-800 text-xs">{label}</div>
      <div className="text-[11px] leading-relaxed text-slate-500">
        {info ? formatRupiah(info.jumlah) : 'Belum diajukan'}
        {info?.tanggal_cair ? ` • cair ${formatIndoDate(info.tanggal_cair)}` : ''}
      </div>
    </div>
    <span
      className={`px-2.5 py-1 rounded-full font-bold text-[10px] ${
        info && isCair(info.status) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
      }`}
    >
      {info ? PENCAIRAN_LABELS[info.status] ?? info.status : '-'}
    </span>
  </div>
);

/** Status pencairan dana Tahap I (70%) dan Tahap II (30%). */
export const ProposalDisbursement: React.FC<{ pencairan: ProposalDetail['pencairan'] }> = ({ pencairan }) => (
  <div className="space-y-2">
    <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
      <Wallet className="w-4 h-4 text-blue-600" />
      Pencairan Dana
    </h4>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <PencairanRow label="Tahap I (70%)" info={pencairan.TAHAP_1} />
      <PencairanRow label="Tahap II (30%)" info={pencairan.TAHAP_2} />
    </div>
  </div>
);
