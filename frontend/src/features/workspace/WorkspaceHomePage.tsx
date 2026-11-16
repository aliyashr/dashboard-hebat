// Milik Jalur A. Halaman pilih ruang kerja (wf-2a). Placeholder Tahap 0.
import React from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { PlaceholderPanel } from '../../components/ui/PlaceholderPanel';
import { useAccess } from '../../hooks/useAccess';
import { ProgramQueueCards } from '../program-queue/components/ProgramQueueCards';

const ROLE_LABEL = { PIMPINAN: 'Pimpinan', KOORDINATOR: 'Koordinator', ANGGOTA: 'Anggota' } as const;

export const WorkspaceHomePage: React.FC = () => {
  const { access } = useAccess();
  const myTeams = (access?.memberships ?? []).filter((m) => m.has_workspace && m.role !== 'PIMPINAN');
  const hasQueue = (access?.program_queue_direktorats.length ?? 0) > 0;

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja'],
        title: 'Pilih ruang kerja',
        description: 'Update Program per direktorat dan Kerja Tim. Keduanya tidak saling bertaut.',
      }}
    >
      <div className="space-y-8">
        {hasQueue && (
          <section>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Update Program (per direktorat)</h2>
            <ProgramQueueCards variant="full" />
          </section>
        )}

        <section>
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">Kerja tim: tim saya</h2>
          {myTeams.length === 0 ? (
            <p className="text-sm text-slate-500">Anda belum terdaftar sebagai anggota tim. Hubungi admin (PM) untuk ditambahkan.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {myTeams.map((m) => (
                <Link
                  key={m.unit_id}
                  to={`/ruang-kerja/tim/${m.unit_id}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow"
                >
                  <span className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <Users className="h-4 w-4 text-blue-700" />
                    {m.unit_name}
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {m.path.map((p) => p.name).slice(1).join(' › ') || '-'} · {ROLE_LABEL[m.role]}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>

        <PlaceholderPanel jalur="A" title="Semua tim yang bisa diakses" wireframe="wf-2a-ruang-kerja.png.png">
          <p>Daftar tim per direktorat/sekretariat dengan progres dan pencarian (GET /api/workspace/units).</p>
        </PlaceholderPanel>
      </div>
    </AppShell>
  );
};
