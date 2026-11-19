// Ruang Kerja: fokus pada dua hal, yaitu tempat bekerja (Tim, cukup nama; detail ada di halaman tim) dan yang perlu
// perhatian (Update Program + Milestone mendatang 7/14 hari).
// - Tim: satu daftar per grup organisasi (direktorat/sekretariat). Tim saya didahulukan dan diberi penanda "Tim saya";
//   tim lain di grup yang sama memakai kartu yang sama (bisa dibuka, hak ubah tetap dicek backend).
// - Update Program: satu baris per direktorat antrean (ProgramQueueCards, Jalur B).
// Tugas pribadi tidak ditampilkan di sini (sudah ada di Beranda).
import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { ProgramQueueCards } from '../program-queue/components/ProgramQueueCards';
import { UpcomingMilestones } from './components/UpcomingMilestones';
import { useDebounce } from '../../hooks/useDebounce';
import { useWorkspaceUnits } from '../../hooks/queries/workspace';
import { useAccess } from '../../hooks/useAccess';
import type { UnitCard, WorkspaceUnitsResponse } from '../../types/workspace';

interface TeamGroup {
  id: string;
  name: string;
  hasMine: boolean;
  teams: (UnitCard & { mine: boolean })[];
}

/**
 * Gabungkan tim saya dan tim lain ke grup organisasinya.
 * Urutan: grup berisi tim saya lebih dulu, lalu urutan backend; di dalam grup, tim saya lebih dulu.
 */
function buildGroups(data: WorkspaceUnitsResponse | undefined): TeamGroup[] {
  if (!data) return [];
  const map = new Map<string, TeamGroup>();
  const add = (unit: UnitCard, mine: boolean, fallback?: { id: string; name: string }) => {
    const group = unit.group ?? fallback ?? null;
    const id = group?.id ?? 'lainnya';
    if (!map.has(id)) map.set(id, { id, name: group?.name ?? 'Unit lain', hasMine: false, teams: [] });
    const entry = map.get(id)!;
    if (entry.teams.some((t) => t.id === unit.id)) return;
    entry.teams.push({ ...unit, mine });
    if (mine) entry.hasMine = true;
  };
  data.my_teams.forEach((unit) => add(unit, true));
  data.groups.forEach((g) => g.teams.forEach((unit) => add(unit, false, { id: g.unit_id, name: g.name })));
  const groups = [...map.values()];
  groups.forEach((g) => g.teams.sort((a, b) => Number(b.mine) - Number(a.mine)));
  return groups.sort((a, b) => Number(b.hasMine) - Number(a.hasMine));
}

/** Kartu tim: cukup nama (dan penanda tim saya); klik membuka ruang kerja tim (to-do, milestone, tautan). */
const TeamItem: React.FC<{ unit: UnitCard & { mine: boolean }; groupName: string }> = ({ unit, groupName }) => {
  const subtitle = unit.parent_name && unit.parent_name !== groupName ? unit.parent_name : null;
  return (
    <li>
      <Link
        to={`/ruang-kerja/tim/${unit.id}`}
        aria-label={`Buka ruang kerja ${unit.name}${unit.mine ? ' (tim saya)' : ''}`}
        className={`group flex h-full min-w-0 items-center gap-3 rounded-3xl bg-white px-4 py-3.5 transition hover:shadow-md hover:shadow-blue-200/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 ${
          unit.mine ? 'ring-2 ring-blue-300' : ''
        }`}
      >
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${unit.mine ? 'bg-blue-600 text-white' : 'bg-[#eef3fb] text-blue-700'}`}>
          <Users className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[16px] font-semibold leading-snug text-[#0b2447] group-hover:text-blue-700">{unit.name}</span>
          {subtitle && <span className="block truncate text-sm text-slate-500">{subtitle}</span>}
        </span>
        {unit.mine && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">Tim saya</span>}
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-700" aria-hidden />
      </Link>
    </li>
  );
};

export const WorkspaceHomePage: React.FC = () => {
  const { access } = useAccess();
  const [search, setSearch] = useState('');
  const query = useWorkspaceUnits(useDebounce(search.trim()));
  const groups = useMemo(() => buildGroups(query.data), [query.data]);
  const teamCount = groups.reduce((sum, g) => sum + g.teams.length, 0);
  const hasQueue = (access?.program_queue_direktorats.length ?? 0) > 0;
  // Pencarian hanya ditampilkan bila timnya cukup banyak (atau sedang dipakai).
  const showSearch = Boolean(search) || teamCount > 6;

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja'],
        title: 'Ruang Kerja',
        description: 'Buka ruang kerja tim Anda dan pantau antrean update program.',
      }}
    >
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="teams-heading" className="min-w-0 rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="teams-heading" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Tim</h2>
              <p className="mt-1 text-[15px] text-slate-500">Pilih tim untuk membuka to-do, milestone, dan tautannya.</p>
            </div>
            {showSearch && (
              <label className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari tim atau unit..."
                  aria-label="Cari tim atau unit"
                  className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 text-[15px] focus:border-blue-400 focus:outline-none focus:ring-4 focus:ring-blue-100"
                />
              </label>
            )}
          </div>

          {query.isLoading ? (
            <LoadingState label="Memuat tim..." />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : groups.length === 0 ? (
            <p className="rounded-3xl bg-white/70 p-6 text-[15px] text-slate-500">
              {search ? 'Tidak ada tim yang cocok dengan pencarian.' : 'Anda belum terdaftar sebagai anggota tim. Hubungi admin untuk ditambahkan ke tim.'}
            </p>
          ) : (
            <div className="space-y-7">
              {groups.map((group) => (
                <section key={group.id} aria-labelledby={`group-${group.id}`}>
                  <h3 id={`group-${group.id}`} className="mb-3 flex items-baseline gap-2 px-1 text-[17px] font-semibold text-[#0b2447]">
                    {group.name}
                    <span className="whitespace-nowrap text-sm font-normal text-slate-500">{group.teams.length} tim</span>
                  </h3>
                  <ul className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                    {group.teams.map((unit) => <TeamItem key={unit.id} unit={unit} groupName={group.name} />)}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>

        {/* Kolom kanan: yang perlu perhatian (antrean program dan milestone mendatang). */}
        <div className="min-w-0 space-y-6">
          {hasQueue && (
            <section aria-labelledby="program-queue-heading" className="min-w-0 rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
              <div className="mb-5">
                <h2 id="program-queue-heading" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Update Program</h2>
                <p className="mt-1 text-[15px] text-slate-500">Jumlah program yang perlu ditindaklanjuti di tiap direktorat.</p>
              </div>
              <ProgramQueueCards variant="full" />
            </section>
          )}
          <UpcomingMilestones />
        </div>
      </div>
    </AppShell>
  );
};
