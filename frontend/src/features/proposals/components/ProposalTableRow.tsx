import React from 'react';
import { Building2, Eye, User } from 'lucide-react';
import { formatRupiah, OUTPUT_LABELS } from '../../../lib/format';
import type { ProposalListItem } from '../../../types/api';
import { OUTPUT_BADGE, statusBadge } from '../lib/proposalStyles';

const TitleCell: React.FC<{ prop: ProposalListItem }> = ({ prop }) => (
  <td className="px-4 py-4">
    <div className="font-bold text-slate-900 text-xs group-hover:text-blue-700 transition-colors">{prop.judul_proposal}</div>
    {prop.abstrak && prop.abstrak !== '-' && (
      <div className="text-slate-500 text-[11px] line-clamp-2 mt-1 leading-relaxed">{prop.abstrak}</div>
    )}
    <div className="text-slate-600 text-[10px] mt-1.5 flex flex-wrap items-center gap-2">
      <span className="font-semibold text-slate-700 flex items-center gap-1">
        <User className="w-3 h-3 text-slate-400" />
        {prop.peneliti_ketua}
      </span>
      {prop.kategori.length > 0 && (
        <>
          <span>•</span>
          <span className="text-blue-700 font-bold">{prop.kategori.join(', ')}</span>
        </>
      )}
    </div>
  </td>
);

const OutputBadges: React.FC<{ luaran: ProposalListItem['luaran'] }> = ({ luaran }) => (
  <div className="flex flex-wrap gap-1">
    {luaran.length === 0 && <span className="text-slate-400">-</span>}
    {luaran.map((o) => (
      <span key={o} className={`px-2 py-0.5 rounded font-bold text-[10px] border ${OUTPUT_BADGE[o] ?? OUTPUT_BADGE.LAINNYA}`}>
        {OUTPUT_LABELS[o] ?? o}
      </span>
    ))}
  </div>
);

export const ProposalTableRow: React.FC<{
  proposal: ProposalListItem;
  rowNumber: number;
  onOpen: (proposal: ProposalListItem) => void;
}> = ({ proposal: prop, rowNumber, onOpen }) => (
  <tr onClick={() => onOpen(prop)} className="hover:bg-blue-50/60 transition-colors cursor-pointer group">
    <td className="px-4 py-4 text-center font-bold text-slate-400">{rowNumber}</td>
    <TitleCell prop={prop} />
    <td className="px-4 py-4">
      <span className="inline-flex items-center gap-1 text-slate-700 font-semibold text-xs">
        <Building2 className="w-3.5 h-3.5 text-slate-400" />
        {prop.perguruan_tinggi}
      </span>
    </td>
    <td className="px-4 py-4">
      <span className="text-[11px] font-semibold text-slate-600 block line-clamp-1">{prop.nama_program}</span>
      <span className="text-[10px] text-blue-700 font-bold">{prop.direktorat}</span>
    </td>
    <td className="px-4 py-4 font-bold text-slate-800 whitespace-nowrap">{formatRupiah(prop.dana_disetujui)}</td>
    <td className="px-4 py-4">
      <OutputBadges luaran={prop.luaran} />
    </td>
    <td className="px-4 py-4">
      <span className={`px-2.5 py-1 rounded-full font-bold text-[10px] ${statusBadge(prop.status)}`}>
        {prop.tahap?.nama ?? prop.status}
      </span>
    </td>
    <td className="px-4 py-4 text-center">
      <button
        onClick={(e) => {
          e.stopPropagation();
          onOpen(prop);
        }}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition"
      >
        <Eye className="w-3.5 h-3.5" />
        Detail
      </button>
    </td>
  </tr>
);
