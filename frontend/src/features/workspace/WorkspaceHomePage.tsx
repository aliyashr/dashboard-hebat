// /ruang-kerja: kartu unit utama yang boleh diakses (DPPM, DHK, DBTPP, Setditjen). Redesign-milestone.md D.2.
import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2 } from 'lucide-react';
import { AppShell } from '../../components/layout/AppShell';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/QueryState';
import { useMainUnits } from '../../hooks/queries/workspace';
import { ProgressLine } from './components/ui';

export const WorkspaceHomePage: React.FC = () => {
  const query = useMainUnits();
  const units = query.data ?? [];

  return (
    <AppShell header={{ breadcrumb: ['Ruang Kerja'], title: 'Ruang Kerja', description: 'Pilih unit, lalu tim. Semua pekerjaan dilakukan lewat to-do di milestone tim.' }}>
      {query.isLoading ? <LoadingState /> : query.isError ? <ErrorState error={query.error} onRetry={() => void query.refetch()} /> : units.length === 0 ? (
        <EmptyState label="Anda belum tergabung di tim mana pun. Hubungi admin untuk didaftarkan ke tim." />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {units.map((unit) => (
            <li key={unit.id}>
              <Link to={`/ruang-kerja/unit/${unit.id}`} className="group flex h-full flex-col rounded-[28px] bg-white p-6 shadow-[0_12px_36px_-22px_rgba(30,90,230,0.35)] ring-1 ring-slate-200/70 transition hover:-translate-y-0.5 hover:ring-blue-300">
                <span className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700"><Building2 className="h-5 w-5" /></span>
                  {unit.mine ? (
                    <span className="rounded-full bg-blue-100 px-3 py-0.5 text-xs font-semibold text-blue-800">Unit saya</span>
                  ) : unit.access === 'READ' && (
                    <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-800">Hanya lihat</span>
                  )}
                </span>
                <span className="mt-4 text-lg font-semibold leading-snug text-[#0b2447]">{unit.name}</span>
                <span className="mt-1 text-sm text-slate-500">{unit.team_count} tim</span>
                <span className="mt-auto pt-5">
                  <span className="flex items-center justify-between text-sm"><span className="text-slate-500">Progres to-do</span><span className="font-semibold text-slate-800">{unit.progress.percent}%</span></span>
                  <span className="mt-2 block"><ProgressLine percent={unit.progress.percent} /></span>
                  <span className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>{unit.progress.done} dari {unit.progress.total} selesai{unit.progress.late > 0 && <span className="font-semibold text-red-600"> · {unit.progress.late} terlambat</span>}</span>
                    <ArrowRight className="h-4 w-4 text-blue-600 transition group-hover:translate-x-0.5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  );
};
