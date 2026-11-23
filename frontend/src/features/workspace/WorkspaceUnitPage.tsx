// /ruang-kerja/unit/:unitId: daftar tim di unit utama. Redesign-milestone.md D.2.
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Users } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useMainUnitTeams } from '../../hooks/queries/workspace';
import { ProgressLine } from './components/ui';

const ROLE_LABEL = { KOORDINATOR: 'Koordinator', ANGGOTA: 'Anggota', PIMPINAN: 'Pimpinan' } as const;

export const WorkspaceUnitPage: React.FC = () => {
  const { unitId = '' } = useParams<{ unitId: string }>();
  const query = useMainUnitTeams(unitId);
  const data = query.data;

  if (query.isLoading) return <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Memuat unit...' }}><LoadingState /></AppShell>;
  if (query.isError || !data) return (
    <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Unit tidak ditemukan' }}>
      <ErrorState error={query.error ?? new Error('Unit tidak ditemukan.')} onRetry={() => void query.refetch()} />
      <Link to="/ruang-kerja" className="text-sm font-semibold text-blue-700 hover:underline">Kembali ke Ruang Kerja</Link>
    </AppShell>
  );

  const mine = data.teams.filter((t) => t.my_role);
  const others = data.teams.filter((t) => !t.my_role);
  const card = (team: (typeof data.teams)[number]) => (
    <li key={team.id}>
      <Link to={`/ruang-kerja/tim/${team.id}`} className="group flex h-full flex-col rounded-[24px] bg-white p-5 ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:ring-blue-300">
        <span className="flex items-start justify-between gap-3">
          <span className="text-base font-semibold leading-snug text-[#0b2447]">{team.name}</span>
          {team.my_role ? (
            <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">{ROLE_LABEL[team.my_role]}</span>
          ) : team.access === 'READ' && (
            <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Hanya lihat</span>
          )}
        </span>
        <span className="mt-1 flex items-center gap-1 text-sm text-slate-500"><Users className="h-3.5 w-3.5" /> {team.member_count} anggota{team.coordinators.length > 0 && ` · ${team.coordinators.map((c) => c.name).join(', ')}`}</span>
        <span className="mt-auto pt-4">
          <span className="flex items-center justify-between text-sm"><span className="text-slate-500">{team.progress.done} dari {team.progress.total} to-do</span><span className="font-semibold text-slate-800">{team.progress.percent}%</span></span>
          <span className="mt-2 block"><ProgressLine percent={team.progress.percent} /></span>
          <span className="mt-2 flex items-center justify-between text-xs">
            <span className={team.progress.late > 0 ? 'font-semibold text-red-600' : 'text-slate-400'}>{team.progress.late > 0 ? `${team.progress.late} terlambat` : 'Tidak ada yang terlambat'}</span>
            <ArrowRight className="h-4 w-4 text-blue-600 transition group-hover:translate-x-0.5" />
          </span>
        </span>
      </Link>
    </li>
  );

  return (
    <AppShell header={{ breadcrumb: ['Ruang Kerja', data.unit.name], title: data.unit.name, description: `${data.teams.length} tim` }}>
      {data.teams.length === 0 ? <EmptyState label="Unit ini belum punya tim. Admin dapat menambahkan tim di Pengaturan, Struktur &amp; Keanggotaan." className="px-4 text-center" /> : (
        <div className="space-y-8">
          {mine.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-[#0b2447]">Tim saya</h2>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{mine.map(card)}</ul>
            </section>
          )}
          {others.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-[#0b2447]">{mine.length ? 'Tim lain' : 'Tim'}</h2>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{others.map(card)}</ul>
            </section>
          )}
        </div>
      )}
    </AppShell>
  );
};
