import React from 'react';
import { formatRupiah, OUTPUT_LABELS } from '../../../../lib/format';
import type { ProposalListItem } from '../../../../types/api';

export const ProgramProposalItem: React.FC<{ proposal: ProposalListItem; index: number }> = ({ proposal: prop, index }) => (
  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2.5">
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
          {index + 1}
        </span>
        <h4 className="font-bold text-xs text-slate-900">{prop.judul_proposal}</h4>
      </div>
      <div className="flex items-center gap-2 pl-8 sm:pl-0">
        <span className="font-extrabold text-xs text-slate-900">{formatRupiah(prop.dana_disetujui)}</span>
        <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
          {prop.tahap?.nama ?? prop.status}
        </span>
      </div>
    </div>

    {prop.abstrak && prop.abstrak !== '-' && (
      <div className="pl-8 text-slate-600 text-xs leading-relaxed bg-white/70 p-2.5 rounded-xl border border-slate-200/60">
        <strong className="text-slate-800 text-[11px] block mb-0.5">Ringkasan Penelitian:</strong>
        {prop.abstrak}
      </div>
    )}

    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 pl-8">
      <span>
        Ketua: <strong className="text-slate-700">{prop.peneliti_ketua}</strong>
      </span>
      <span>•</span>
      <span>
        PT: <strong className="text-slate-700">{prop.perguruan_tinggi}</strong>
      </span>
      {prop.kategori.map((tag) => (
        <span key={tag} className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-200">
          {tag}
        </span>
      ))}
      {prop.luaran.map((out) => (
        <span key={out} className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold text-[10px] border border-purple-200">
          {OUTPUT_LABELS[out] ?? out}
        </span>
      ))}
    </div>
  </div>
);
