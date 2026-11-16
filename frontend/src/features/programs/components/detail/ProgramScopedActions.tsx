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
  return <section className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
    <div className="flex flex-wrap gap-2">{available.map((action) => <button key={action.id} type="button" onClick={() => setActive(active === action.id ? null : action.id)} aria-expanded={active === action.id} className={`rounded-xl border px-4 py-2 text-xs font-bold ${active === action.id ? 'border-blue-700 bg-blue-700 text-white' : 'border-blue-200 bg-white text-blue-800 hover:bg-blue-50'}`}>{action.label}</button>)}</div>
    {selected && <div className="mt-4 border-t border-slate-100 pt-4"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold text-slate-900">{selected.label}</h2><button type="button" onClick={() => setActive(null)} className="text-xs font-bold text-slate-500">Tutup aksi</button></div><ProgramActionsPanel key={selected.id} initialTab={selected.id} tabs={[selected.id]} programId={programId} /></div>}
  </section>;
};
