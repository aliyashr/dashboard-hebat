import React from 'react';
import { Building2, Eye, GraduationCap, User } from 'lucide-react';
import { formatRupiah, OUTPUT_LABELS } from '../../../lib/format';
import { RESEARCH_CATEGORY_BADGE } from '../../../lib/categoryBadge';
import type { ProposalListItem } from '../../../types/api';
import { OUTPUT_BADGE } from '../lib/proposalStyles';

const TitleCell: React.FC<{ prop: ProposalListItem }> = ({ prop }) => (
  <td className="break-words px-3 py-4 align-top">
    <div title={prop.judul_proposal} className="line-clamp-2 break-words text-[16px] font-semibold leading-snug text-[#0b2447] transition-colors group-hover:text-blue-700">{prop.judul_proposal}</div>
    <div className="mt-1.5 grid min-w-0 gap-1 text-sm leading-relaxed text-slate-600">
      <span title={prop.peneliti_ketua} className="flex min-w-0 items-center gap-1 font-medium text-slate-600">
        <User className="h-3 w-3 shrink-0 text-slate-400" />
        <span className="truncate">{prop.peneliti_ketua}</span>
      </span>
      {prop.kategori.length > 0 && (
        <span title={prop.kategori.join(', ')} className={`flex w-fit min-w-0 max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${RESEARCH_CATEGORY_BADGE}`}>
          <GraduationCap className="h-3 w-3 shrink-0" />
          <span className="truncate">{prop.kategori.join(', ')}</span>
        </span>
      )}
    </div>
  </td>
);

const OutputBadges: React.FC<{ luaran: ProposalListItem['luaran'] }> = ({ luaran }) => (
  <div className="flex flex-wrap gap-1">
    {luaran.length === 0 && <span className="text-slate-400">-</span>}
    {luaran.map((o) => (
      <span key={o} title={OUTPUT_LABELS[o] ?? o} className={`max-w-full truncate rounded-full border-0 px-2.5 py-0.5 text-xs font-semibold leading-tight ${OUTPUT_BADGE[o] ?? OUTPUT_BADGE.LAINNYA}`}>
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
  <tr onClick={() => onOpen(prop)} className="group cursor-pointer transition-colors hover:bg-[#f6f9fe]">
    <td className="px-1 py-4 text-center align-top text-sm font-medium text-slate-400">{rowNumber}</td>
    <TitleCell prop={prop} />
    <td className="break-words px-3 py-4 align-top">
      <span title={prop.perguruan_tinggi} className="flex min-w-0 items-start gap-1.5 break-words text-sm font-medium leading-relaxed text-slate-700">
        <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span className="min-w-0 break-words">{prop.perguruan_tinggi}</span>
      </span>
    </td>
    <td className="break-words px-3 py-4 align-top">
      <span title={prop.nama_program} className="line-clamp-2 break-words text-sm font-medium leading-relaxed text-slate-700">{prop.nama_program}</span>
      <span title={prop.direktorat} className="mt-1.5 inline-flex max-w-full truncate rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">{prop.direktorat}</span>
    </td>
    <td className="px-3 py-4 align-top text-[15px] font-semibold leading-relaxed text-[#0b2447]">
      <span title={formatRupiah(prop.dana_disetujui)} className="block whitespace-nowrap">{formatRupiah(prop.dana_disetujui)}</span>
    </td>
    <td className="px-3 py-4 align-top">
      <OutputBadges luaran={prop.luaran} />
    </td>
    <td className="break-words px-3 py-4 align-top">
      <span
        title={prop.tahap?.nama ?? prop.status}
        className="inline-block max-w-full rounded-2xl bg-indigo-50 px-3 py-1 text-left text-xs font-semibold leading-snug text-indigo-700"
      >
        {prop.tahap?.nama ?? prop.status}
      </span>
    </td>
    <td className="px-1 py-4 text-center align-top">
      <button
        onClick={(e) => {
          e.stopPropagation();
          onOpen(prop);
        }}
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-[#0b2447] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
      >
        <Eye className="h-3.5 w-3.5" />
        Detail
      </button>
    </td>
  </tr>
);
