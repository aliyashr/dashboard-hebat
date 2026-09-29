import React from 'react';
import { X } from 'lucide-react';
import { OUTPUT_LABELS } from '../../../../lib/format';
import type { ProposalListItem } from '../../../../types/api';
import { useAuth } from '../../../../context/AuthContext';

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
}) => {
  const { user } = useAuth();

  return (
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
      <div className="ml-3 flex shrink-0 items-center gap-2">
        {user?.role === 'UPDATER' && (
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
