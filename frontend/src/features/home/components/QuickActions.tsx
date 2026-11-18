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

  // Update tahapan program: satu pintu, yaitu antrean Update Program (sama dengan kartu program di Beranda).
  const queueDirektorats = access.program_queue_direktorats.filter((d) => can('stage_update', d));
  if (queueDirektorats.length > 0) {
    actions.push({
      id: 'update-program',
      label: 'Update Program',
      icon: Clock,
      to: queueDirektorats.length === 1 ? `/ruang-kerja/program/${queueDirektorats[0]}?period=all` : '/ruang-kerja',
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
    <section aria-labelledby="home-quick" className="rounded-[32px] bg-gradient-to-br from-[#d8e7fd] to-[#eef3fb] p-5 sm:p-7">
      <h2 id="home-quick" className="mb-4 text-2xl font-semibold tracking-tight text-[#0b2447]">Akses cepat</h2>
      <div className="flex flex-wrap gap-3">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.id}
              to={action.to}
              className={`inline-flex min-h-12 items-center gap-2.5 rounded-full px-5 py-2.5 text-[15px] font-semibold shadow-sm transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 ${
                action.primary
                  ? 'bg-[#0b2447] text-white hover:bg-blue-800'
                  : 'bg-white text-[#0b2447] hover:shadow-md hover:shadow-blue-200/60'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden />
              {action.label}
            </Link>
          );
        })}
      </div>
    </section>
  );
};
