import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown, ListChecks, Search, Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { ErrorState, LoadingState } from '../../components/ui/QueryState';
import { ProgramQueueCards } from '../program-queue/components/ProgramQueueCards';
import { useDebounce } from '../../hooks/useDebounce';
import { useWorkspaceUnits } from '../../hooks/queries/workspace';
import { useMyTasks } from '../../hooks/queries/programPlan';
import { useAccess } from '../../hooks/useAccess';
import type { UnitCard } from '../../types/workspace';

const ROLE_LABEL = { PIMPINAN: 'Pimpinan', KOORDINATOR: 'Koordinator', ANGGOTA: 'Anggota' } as const;

const SectionHeader: React.FC<{ id: string; title: string; description: string; children?: React.ReactNode }> = ({ id, title, description, children }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h2 id={id} className="text-2xl font-semibold tracking-tight text-[#0b2447]">{title}</h2>
      <p className="mt-1 text-[15px] text-slate-500">{description}</p>
    </div>
    {children}
  </div>
);

const UnitCardView: React.FC<{ unit: UnitCard }> = ({ unit }) => (
  <Link
    to={`/ruang-kerja/tim/${unit.id}`}
    className="group flex flex-col rounded-[28px] bg-white p-5 shadow-[0_14px_40px_-26px_rgba(30,90,230,0.4)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_44px_-20px_rgba(30,90,230,0.45)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
  >
    <span className="flex items-start justify-between gap-3">
      <span className="flex min-w-0 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e3eefd] text-blue-600"><Users className="h-5 w-5" /></span>
        <span className="min-w-0">
          <span className="line-clamp-2 text-[17px] font-semibold leading-snug text-[#0b2447]">{unit.name}</span>
          {unit.parent_name && <span className="block truncate text-sm text-slate-500">{unit.parent_name}</span>}
        </span>
      </span>
      {unit.my_role && <span className="shrink-0 rounded-full bg-[#eef3fb] px-3 py-1 text-xs font-semibold text-[#0b2447]">{ROLE_LABEL[unit.my_role]}</span>}
    </span>
    <span className="mt-5 flex items-center justify-between text-sm text-slate-500">
      <span>{unit.progress.done} dari {unit.progress.total} tugas selesai</span>
      <span className="font-semibold text-[#0b2447]">{unit.progress.percent}%</span>
    </span>
    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-100">
      <span className="block h-full rounded-full bg-blue-600" style={{ width: `${unit.progress.percent}%` }} />
    </span>
    <span className="mt-3 flex items-center justify-between text-sm">
      {unit.progress.late > 0
        ? <span className="font-semibold text-red-600">{unit.progress.late} tugas terlambat</span>
        : <span className="text-emerald-600">Tidak ada yang terlambat</span>}
      <span className="inline-flex items-center gap-1 font-semibold text-blue-700 opacity-0 transition group-hover:opacity-100">Buka <ArrowRight className="h-4 w-4" /></span>
    </span>
  </Link>
);

/** Kartu ringkas tim lain (baca saja): nama, progres singkat; klik untuk membuka to-do, milestone, dan tautan. */
const TeamLink: React.FC<{ unit: UnitCard }> = ({ unit }) => (
  <Link
    to={`/ruang-kerja/tim/${unit.id}`}
    className="group flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm transition hover:-translate-y-px hover:shadow-md hover:shadow-blue-200/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
  >
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef3fb] text-slate-600"><Users className="h-4 w-4" /></span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[15px] font-semibold text-[#0b2447]" title={unit.name}>{unit.name}</span>
      <span className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-blue-500" style={{ width: `${unit.progress.percent}%` }} /></span>
        {unit.progress.done}/{unit.progress.total} selesai
        {unit.progress.late > 0 && <span className="font-semibold text-red-600">· {unit.progress.late} terlambat</span>}
      </span>
    </span>
    <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
  </Link>
);

/** Pintu masuk "Tugas saya" dengan ringkasan jumlah tugas lintas program dan tim. */
const MyTasksEntry: React.FC = () => {
  const query = useMyTasks(false);
  const programTasks = query.data?.program_tasks ?? [];
  const teamTasks = query.data?.team_tasks ?? [];
  const total = programTasks.length + teamTasks.length;
  const late = programTasks.filter((t) => t.is_late).length + teamTasks.filter((t) => t.is_late).length;
  return (
    <Link
      to="/ruang-kerja/tugas-saya"
      className="group flex flex-wrap items-center gap-5 rounded-[32px] bg-gradient-to-r from-[#0b2447] to-[#1e4fae] p-6 text-white shadow-lg shadow-blue-900/20 transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 sm:p-7"
    >
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15"><ListChecks className="h-7 w-7" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-2xl font-semibold tracking-tight">Tugas saya</span>
        <span className="mt-1 block text-[15px] text-blue-100">Semua tugas Anda dari program dan tim, dalam satu daftar.</span>
      </span>
      <span className="flex items-center gap-3">
        <span className="rounded-2xl bg-white/15 px-4 py-2 text-center">
          <span className="block text-2xl font-semibold tabular-nums">{query.isLoading ? '…' : total}</span>
          <span className="block text-xs text-blue-100">belum selesai</span>
        </span>
        <span className={`rounded-2xl px-4 py-2 text-center ${late ? 'bg-red-500/90' : 'bg-white/15'}`}>
          <span className="block text-2xl font-semibold tabular-nums">{query.isLoading ? '…' : late}</span>
          <span className="block text-xs text-blue-100">terlambat</span>
        </span>
        <ArrowRight className="h-6 w-6 transition group-hover:translate-x-1" />
      </span>
    </Link>
  );
};

export const WorkspaceHomePage: React.FC = () => {
  const { access } = useAccess();
  const [search, setSearch] = useState('');
  const query = useWorkspaceUnits(useDebounce(search.trim()));
  const myTeams = query.data?.my_teams ?? [];
  const groups = query.data?.groups ?? [];
  // Grup direktorat/sekretariat tempat pengguna menjadi koordinator/anggota: ditampilkan di bagian "Tim saya".
  const myGroupIds = new Set((access?.memberships ?? []).filter((m) => m.role !== 'PIMPINAN').flatMap((m) => m.path.map((p) => p.id)));
  const ownGroups = groups.filter((g) => myGroupIds.has(g.unit_id) && g.teams.length > 0);
  const otherGroups = groups.filter((g) => !ownGroups.includes(g));
  const hasQueue = (access?.program_queue_direktorats.length ?? 0) > 0;

  const searchBox = (
    <label className="relative w-full sm:max-w-sm">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Cari tim atau unit..."
        aria-label="Cari tim atau unit"
        className="w-full rounded-2xl border border-transparent bg-white py-3 pl-11 pr-4 text-[15px] shadow-sm focus:border-blue-300 focus:outline-none focus:ring-4 focus:ring-blue-100"
      />
    </label>
  );

  return (
    <AppShell
      header={{
        breadcrumb: ['Ruang Kerja'],
        title: 'Ruang Kerja',
        description: 'Pilih tempat Anda bekerja hari ini: tugas pribadi, tim, atau antrean update program.',
      }}
    >
      <div className="space-y-8">
        <MyTasksEntry />

        <section aria-labelledby="my-teams-heading" className="soft-panel p-5 sm:p-7">
          <SectionHeader id="my-teams-heading" title="Tim saya" description="Klik nama tim untuk membuka to-do, milestone, dan tautannya.">
            {searchBox}
          </SectionHeader>
          {query.isLoading ? (
            <LoadingState label="Memuat ruang kerja..." />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : myTeams.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {myTeams.map((unit) => <UnitCardView key={unit.id} unit={unit} />)}
            </div>
          ) : (
            <p className="rounded-3xl bg-white/70 p-6 text-[15px] text-slate-500">
              {search ? 'Tidak ada tim yang cocok dengan pencarian.' : 'Anda belum terdaftar sebagai anggota tim. Hubungi admin untuk ditambahkan ke tim.'}
            </p>
          )}

          {!query.isLoading && !query.isError && ownGroups.map((group) => (
            <div key={group.unit_id} className="mt-7">
              <h3 id={`group-${group.unit_id}`} className="text-[17px] font-semibold text-[#0b2447]">Tim lain di {group.name}</h3>
              <p className="mt-0.5 text-sm text-slate-500">Anda bisa melihat to-do, milestone, dan tautan tim-tim ini (hanya baca).</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.teams.map((unit) => <TeamLink key={unit.id} unit={unit} />)}
              </div>
            </div>
          ))}
        </section>

        {hasQueue && (
          <section aria-labelledby="program-queue-heading" className="rounded-[32px] bg-[#d8e7fd] p-5 sm:p-7">
            <SectionHeader id="program-queue-heading" title="Update Program" description="Tahapan, proposal, dan pencairan yang perlu ditindaklanjuti di tiap direktorat." />
            <ProgramQueueCards variant="full" />
          </section>
        )}

        {!query.isLoading && !query.isError && otherGroups.length > 0 && (
          <section aria-labelledby="other-teams-heading" className="soft-panel p-5 sm:p-7">
            <SectionHeader id="other-teams-heading" title="Tim lain yang bisa Anda pantau" description="Hanya baca, sesuai peran Anda. Klik nama unit untuk membuka atau menutup daftarnya." />
            <div className="space-y-3">
              {otherGroups.map((group, index) => (
                <details key={group.unit_id} open={index === 0 || !!search} className="group/details rounded-[28px] bg-white/70 p-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-[22px] px-4 py-3 hover:bg-white">
                    <span id={`group-${group.unit_id}`} className="text-[17px] font-semibold text-[#0b2447]">{group.name}</span>
                    <span className="flex items-center gap-3 text-sm text-slate-500">
                      {group.teams.length} tim
                      <ChevronDown className="h-5 w-5 transition group-open/details:rotate-180" />
                    </span>
                  </summary>
                  <div className="p-3 pt-2">
                    {group.teams.length ? (
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {group.teams.map((unit) => <UnitCardView key={unit.id} unit={unit} />)}
                      </div>
                    ) : (
                      <p className="text-[15px] text-slate-500">Belum ada tim yang dapat ditampilkan.</p>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
};
