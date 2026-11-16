import React from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Clock, FileSpreadsheet, FolderPlus, Plus } from 'lucide-react';
import { useAccess } from '../../../hooks/useAccess';
import type { ProgramScopeKey } from '../../../types/access';

interface QuickAction {
  id: string;
  label: string;
  to: string;
  icon: React.ElementType;
  primary?: boolean;
}

/** Aksi program membuka form bersama (ProgramActionsPanel) di /program lewat ?aksi=. */
const PROGRAM_ACTIONS: (Omit<QuickAction, 'to'> & { requires: ProgramScopeKey; tab: 'program' | 'proposal'; aksi: string })[] = [
  { id: 'create-program', label: 'Tambah program', icon: FolderPlus, requires: 'manage', tab: 'program', aksi: 'create-program' },
  { id: 'upload-proposals', label: 'Upload proposal', icon: FileSpreadsheet, requires: 'proposal_upload', tab: 'proposal', aksi: 'upload-proposals' },
  { id: 'update-program', label: 'Update tahapan program', icon: Clock, requires: 'stage_update', tab: 'program', aksi: 'update-program' },
  { id: 'update-pencairan', label: 'Update pencairan', icon: Banknote, requires: 'pencairan_update', tab: 'proposal', aksi: 'update-proposals' },
];

/**
 * Tombol akses cepat. Setiap tombol hanya muncul bila pengguna punya izinnya (dari /api/me/access).
 * Penyembunyian ini hanya kenyamanan; backend tetap memeriksa setiap aksi.
 */
export function useQuickActions(): QuickAction[] {
  const { access, can } = useAccess();
  if (!access) return [];
  const actions: QuickAction[] = [];

  // Tambah tugas: anggota/koordinator tim yang punya ruang kerja. Kebijakan tambah tugas per unit diperiksa backend Jalur A.
  const teams = access.memberships.filter((m) => m.has_workspace && (m.role === 'KOORDINATOR' || m.role === 'ANGGOTA'));
  if (teams.length > 0) {
    actions.push({
      id: 'create-task',
      label: 'Tambah tugas',
      icon: Plus,
      primary: true,
      // Satu tim: langsung buka form tambah tugas (?aksi=tambah-tugas, Jalur A). Lebih dari satu: pilih tim dulu.
      to: teams.length === 1 ? `/ruang-kerja/tim/${teams[0].unit_id}?aksi=tambah-tugas` : '/ruang-kerja',
    });
  }

  for (const action of PROGRAM_ACTIONS) {
    if (!can(action.requires)) continue;
    actions.push({ id: action.id, label: action.label, icon: action.icon, to: `/program?tab=${action.tab}&aksi=${action.aksi}` });
  }
  return actions;
}

export const QuickActions: React.FC = () => {
  const actions = useQuickActions();
  if (actions.length === 0) return null;
  return (
    <section aria-labelledby="home-quick" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 id="home-quick" className="mb-3 text-base font-bold text-slate-900">Akses cepat</h2>
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.id}
              to={action.to}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                action.primary
                  ? 'bg-blue-700 text-white hover:bg-blue-800'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden />
              {action.label}
            </Link>
          );
        })}
      </div>
    </section>
  );
};
