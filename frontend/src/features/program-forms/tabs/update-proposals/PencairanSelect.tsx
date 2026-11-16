import React from 'react';
import { isCair, PENCAIRAN_LABELS } from '../../../../lib/format';
import type { ProposalListItem, StatusPencairan, TahapPencairan } from '../../../../types/api';
import { useAccess } from '../../../../hooks/useAccess';

const PENCAIRAN_OPTIONS = Object.keys(PENCAIRAN_LABELS) as StatusPencairan[];

export const PencairanSelect: React.FC<{
  proposal: ProposalListItem;
  tahap: TahapPencairan;
  disabled?: boolean;
  onChange: (status: StatusPencairan) => void;
}> = ({ proposal, tahap, disabled, onChange }) => {
  const { can } = useAccess();
  const current = proposal.pencairan[tahap]?.status ?? '';
  if (!can('pencairan_update', proposal.direktorat)) {
    return <span>{current ? PENCAIRAN_LABELS[current] : 'Belum diajukan'}</span>;
  }
  return (
    <select
      aria-label={`Status pencairan ${tahap === 'TAHAP_1' ? 'tahap I' : 'tahap II'}`}
      value={current}
      disabled={disabled}
      onChange={(e) => e.target.value && onChange(e.target.value as StatusPencairan)}
      className={`w-full border rounded-lg px-2 py-1 text-[11px] font-bold focus:outline-none focus:ring-2 focus:ring-blue-500 ${
        isCair(current) ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-100 border-slate-200 text-slate-700'
      }`}
    >
      {!current && <option value="">Belum diajukan</option>}
      {PENCAIRAN_OPTIONS.map((s) => (
        <option key={s} value={s}>
          {PENCAIRAN_LABELS[s]}
        </option>
      ))}
    </select>
  );
};
