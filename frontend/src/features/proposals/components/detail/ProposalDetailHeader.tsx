import React from 'react';
import { X } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../../lib/format';
import { OUTPUT_BADGE } from '../../../../lib/outputBadge';
import { RESEARCH_CATEGORY_BADGE } from '../../../../lib/categoryBadge';
import type { ProposalListItem } from '../../../../types/api';
import { useAccess } from '../../../../hooks/useAccess';

const Chip: React.FC<{ className: string; children: React.ReactNode }> = ({ className, children }) => (
  <span className={`px-2.5 py-0.5 rounded-lg ${className} text-xs font-bold`}>{children}</span>
);

export const ProposalDetailHeader: React.FC<{
  proposal: ProposalListItem;
  onClose: () => void;
  onDelete: () => void;
}> = ({
  proposal,
  onClose,
  onDelete,
}) => {
  const { can } = useAccess();

  return (
    <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 p-6 pb-3">
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <Chip className="border border-slate-300 bg-slate-100 text-slate-600">{proposal.direktorat}</Chip>
        {proposal.luaran.map((o) => (
          <Chip key={o} className={`border ${OUTPUT_BADGE[o] ?? OUTPUT_BADGE.LAINNYA}`}>
            {OUTPUT_LABELS[o] ?? o}
          </Chip>
        ))}
        {proposal.kategori.map((k) => (
          <Chip key={k} className={RESEARCH_CATEGORY_BADGE}>
            {k}
          </Chip>
        ))}
      </div>
      <h2 className="mt-3 text-base font-extrabold leading-snug text-slate-900 sm:text-lg">{proposal.judul_proposal}</h2>
    </div>
      <div className="ml-3 flex shrink-0 items-center gap-2">
        {can('proposal_upload', proposal.direktorat) && (
          <button
            type="button"
            onClick={onDelete}
            className="rounded-xl border border-red-300 bg-white px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50"
          >
            Hapus
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200/70 text-slate-700 transition hover:bg-slate-300"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};
