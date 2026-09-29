import React from 'react';
import { X } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../../lib/format';
import type { ProposalListItem } from '../../../../types/api';

const Chip: React.FC<{ className: string; children: React.ReactNode }> = ({ className, children }) => (
  <span className={`px-2.5 py-0.5 rounded-lg ${className} text-xs font-bold`}>{children}</span>
);

export const ProposalDetailHeader: React.FC<{
  proposal: ProposalListItem;
  tahun?: string;
  onClose: () => void;
  onDelete: () => void;
}> = ({
  proposal,
  tahun,
  onClose,
  onDelete,
}) => (
  <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <Chip className="bg-blue-100 text-blue-700">{proposal.direktorat}</Chip>
        {proposal.luaran.map((o) => (
          <Chip key={o} className="bg-emerald-100 text-emerald-700">
            {OUTPUT_LABELS[o] ?? o}
          </Chip>
        ))}
        {proposal.kategori.map((k) => (
          <Chip key={k} className="bg-purple-100 text-purple-700">
            {k}
          </Chip>
        ))}
        {tahun && <Chip className="bg-amber-100 text-amber-800">TA {tahun}</Chip>}
      </div>
      <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-2 leading-snug">{proposal.judul_proposal}</h2>
    </div>
    <button
      onClick={onDelete}
      className="px-3 py-2 rounded-xl bg-white border border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold flex items-center gap-1.5 transition"
    >
      Hapus
    </button>
    <button
      onClick={onClose}
      aria-label="Tutup"
      className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition shrink-0 ml-3"
    >
      <X className="w-5 h-5" />
    </button>
  </div>
);
