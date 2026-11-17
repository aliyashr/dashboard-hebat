import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ListChecks, Search, Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { ProgramQueueCards } from '../program-queue/components/ProgramQueueCards';
import { useDebounce } from '../../hooks/useDebounce';
import { useWorkspaceUnits } from '../../hooks/queries/workspace';
import { useAccess } from '../../hooks/useAccess';
import type { UnitCard } from '../../types/workspace';

const ROLE_LABEL = { PIMPINAN: 'Pimpinan', KOORDINATOR: 'Koordinator', ANGGOTA: 'Anggota' } as const;

const UnitCardView: React.FC<{ unit: UnitCard }> = ({ unit }) => (
  <Link
    to={`/ruang-kerja/tim/${unit.id}`}
    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-blue-300 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
  >
    <span className="flex items-start justify-between gap-3">
      <span className="flex items-center gap-2 text-base font-bold text-slate-900">
        <Users className="h-4 w-4 shrink-0 text-blue-700" />
        {unit.name}
      </span>
      {unit.my_role && (
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
          {ROLE_LABEL[unit.my_role]}
        </span>
      )}
    </span>
    <span className="mt-4 flex items-center justify-between text-xs text-slate-500">
      <span>{unit.progress.done} dari {unit.progress.total} tugas selesai</span>
      <span>{unit.progress.percent}%</span>
    </span>
    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-100">
      <span
        className="block h-full rounded-full bg-blue-600"
        style={{ width: `${unit.progress.percent}%` }}
      />
    </span>
    {unit.progress.late > 0 && (
      <span className="mt-2 block text-xs font-semibold text-rose-700">
        {unit.progress.late} tugas terlambat
      </span>
    )}
  </Link>
);

export const WorkspaceHomePage: React.FC = () => {
  const { access } = useAccess();
  const [search, setSearch] = useState('');
  const query = useWorkspaceUnits(useDebounce(search.trim()));
  const myTeams = query.data?.my_teams ?? [];
  const groups = query.data?.groups ?? [];
  const hasQueue = (access?.program_queue_direktorats.length ?? 0) > 0;

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja'],
        title: 'Pilih ruang kerja',
        description: 'Akses tim dan pembaruan program yang tersedia untuk Anda.',
      }}
    >
      <div className="space-y-8">
        <Link
          to="/ruang-kerja/tugas-saya"
          className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-sm transition hover:border-blue-300 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <ListChecks className="h-5 w-5 shrink-0 text-blue-700" />
          <span>
            <span className="block font-bold text-slate-900">Tugas saya</span>
            <span className="block text-slate-600">Tugas program yang Anda pegang sebagai PIC dan tugas tim Anda.</span>
          </span>
        </Link>

        {hasQueue && (
          <section aria-labelledby="program-queue-heading">
            <h2 id="program-queue-heading" className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              Update Program
            </h2>
            <ProgramQueueCards variant="full" />
          </section>
        )}

        <section aria-labelledby="my-teams-heading">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="my-teams-heading" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tim saya
              </h2>
              <p className="mt-1 text-sm text-slate-500">Unit tempat Anda menjadi koordinator atau anggota.</p>
            </div>
            <label className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari tim atau unit..."
                aria-label="Cari tim atau unit"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
          </div>

          {query.isLoading ? (
            <LoadingState label="Memuat ruang kerja..." />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : myTeams.length ? (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {myTeams.map((unit) => <UnitCardView key={unit.id} unit={unit} />)}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
              {search ? 'Tidak ada tim yang cocok dengan pencarian.' : 'Anda belum terdaftar sebagai anggota tim.'}
            </p>
          )}
        </section>

        {!query.isLoading && !query.isError && groups.map((group) => (
          <section key={group.unit_id} aria-labelledby={`group-${group.unit_id}`}>
            <h2 id={`group-${group.unit_id}`} className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
              {group.name}
            </h2>
            {group.teams.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.teams.map((unit) => <UnitCardView key={unit.id} unit={unit} />)}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Belum ada tim yang dapat ditampilkan.</p>
            )}
          </section>
        ))}
      </div>
    </AppShell>
  );
};
