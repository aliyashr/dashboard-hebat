import React from 'react';
import type { ProgramListItem } from '../../../types/api';

/** Dropdown pemilihan program yang dipakai di beberapa tab admin. */
export const ProgramSelect: React.FC<{
  programs: ProgramListItem[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
  showProposalCount?: boolean;
}> = ({ programs, value, onChange, label, showProposalCount }) => (
  <div className="w-full min-w-0 sm:min-w-[280px]">
    {label && <label className="text-[10px] font-bold text-slate-400 block mb-1 uppercase">{label}</label>}
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
    >
      {programs.length === 0 && <option value="">Belum ada program</option>}
      {programs.map((p) => (
        <option key={p.id} value={p.id}>
          {p.nama_program} (
          {showProposalCount ? `${p.total_proposal_count} proposal` : `${p.direktorat} - ${p.sumber_dana}`})
        </option>
      ))}
    </select>
  </div>
);
