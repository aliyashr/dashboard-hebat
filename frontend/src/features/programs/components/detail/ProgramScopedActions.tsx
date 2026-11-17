import React, { useState } from 'react';
import { useAccess } from '../../../../hooks/useAccess';
import { ProgramActionsPanel, type ProgramActionTabId } from '../../../program-forms';
import type { ProgramScopeKey } from '../../../../types/access';

const ACTIONS: { id: ProgramActionTabId; label: string; permissions: ProgramScopeKey[] }[] = [
  { id: 'update-program', label: 'Update tahapan', permissions: ['stage_update'] },
  { id: 'upload-proposals', label: 'Upload proposal', permissions: ['proposal_upload'] },
  { id: 'update-proposals', label: 'Tahapan & pencairan proposal', permissions: ['proposal_stage_update', 'pencairan_update', 'proposal_upload'] },
];

export const ProgramScopedActions: React.FC<{ programId: string; direktorat: string }> = ({ programId, direktorat }) => {
  const { can } = useAccess();
  const [active, setActive] = useState<ProgramActionTabId | null>(null);
  const available = ACTIONS.filter((action) => action.permissions.some((permission) => can(permission, direktorat)));
  const selected = available.find((action) => action.id === active);
  if (!available.length) return null;
  return <section className="panel p-4 sm:p-5">
    <div className="flex flex-wrap gap-2">{available.map((action) => <button key={action.id} type="button" onClick={() => setActive(active === action.id ? null : action.id)} aria-expanded={active === action.id} className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${active === action.id ? 'bg-[#0b2447] text-white shadow' : 'bg-[#eef3fb] text-[#0b2447] hover:bg-[#e3eefd]'}`}>{action.label}</button>)}</div>
    {selected && <div className="mt-5"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-xl font-semibold tracking-tight text-[#0b2447]">{selected.label}</h2><button type="button" onClick={() => setActive(null)} className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200">Tutup aksi</button></div><ProgramActionsPanel key={selected.id} initialTab={selected.id} tabs={[selected.id]} programId={programId} /></div>}
  </section>;
};
