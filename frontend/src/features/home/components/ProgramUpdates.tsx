// Update Program (bagian kedua Beranda), gaya & ukuran huruf selaras dengan To-do dan Timeline:
// panel lembut, kartu putih, dikelompokkan per direktorat.
//  - mode 'update' (antrean Update Program): per izin di direktorat itu, tahapan overdue + jatuh tempo minggu ini
//    (tombol "Update"), proposal perlu pindah tahap, dan pencairan perlu tindak lanjut (kartu tautan ke antrean).
//  - mode 'view'   (hanya lihat program): tahap overdue, tombol "Lihat" ke detail program.
// Data disaring backend (/api/home/program-updates) ke cakupan pengguna.
import React from 'react';
import { Link } from 'react-router-dom';
import { Banknote, CheckCircle2, ChevronRight, FileStack } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { HomeProgramUpdateGroup, HomeProgramUpdateProgram, HomeProgramUpdates } from '../../../types/home';
import { dueLabel } from '../lib/homeFormat';

const queuePath = (direktorat: string, programId?: string) =>
  `/ruang-kerja/program/${direktorat}?period=week${programId ? `&program=${programId}` : ''}`;

const ProgramCard: React.FC<{ item: HomeProgramUpdateProgram; direktorat: string; canUpdate: boolean; today: string }> = ({
  item, direktorat, canUpdate, today,
}) => {
  const to = canUpdate ? queuePath(direktorat, item.program_id) : `/program/${item.program_id}`;
  const others = item.pending_stages - 1;
  return (
    <li className="flex items-start gap-3 rounded-3xl bg-white px-4 py-4 transition hover:shadow-md hover:shadow-blue-200/40">
      <div className="min-w-0 flex-1">
        <Link to={to} title={item.program_name} className="line-clamp-2 text-[16px] font-medium leading-snug text-slate-900 hover:text-blue-700">
          {item.program_name}
        </Link>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm text-slate-500">
          <span className="rounded-lg bg-[#eef3fb] px-2 py-0.5 text-xs font-semibold text-[#0b2447]">{item.stage_name}</span>
          {others > 0 && <span>+{others} tahap</span>}
          <span className={`whitespace-nowrap ${item.is_overdue ? 'font-semibold text-red-600' : ''}`}>
            {item.is_overdue ? `Lewat ${item.days_late} hari` : dueLabel(item.date, today)}
          </span>
        </p>
      </div>
      <Link
        to={to}
        aria-label={`${canUpdate ? 'Update' : 'Lihat'} ${item.program_name}`}
        className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 ${
          canUpdate ? 'bg-[#0b2447] text-white hover:bg-blue-800' : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50'
        }`}
      >
        {canUpdate ? 'Update' : 'Lihat'}
      </Link>
    </li>
  );
};

/** Kartu ringkasan grup antrean (proposal / pencairan): seluruh kartu adalah tautan ke halaman Update Program. */
const QueueCard: React.FC<{ icon: React.ElementType; title: string; to: string; tone: 'red' | 'normal'; children: React.ReactNode }> = ({
  icon: Icon, title, to, tone, children,
}) => (
  <li>
    <Link
      to={to}
      className="group flex items-center gap-3 rounded-3xl bg-white px-4 py-4 transition hover:shadow-md hover:shadow-blue-200/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
    >
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${tone === 'red' ? 'bg-red-50 text-red-600' : 'bg-[#eef3fb] text-blue-700'}`}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-medium leading-snug text-slate-900 group-hover:text-blue-700">{title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-500">{children}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-700" aria-hidden />
    </Link>
  </li>
);

const DirektoratGroup: React.FC<{ group: HomeProgramUpdateGroup; canUpdate: boolean; today: string }> = ({ group, canUpdate, today }) => {
  const rest = group.program_count - group.programs.length;
  const proposals = group.proposals && group.proposals.proposal_count > 0 ? group.proposals : null;
  const pencairan = group.pencairan && group.pencairan.proposal_count > 0 ? group.pencairan : null;
  const nothing = group.program_count === 0 && !proposals && !pencairan;
  const queue = queuePath(group.direktorat);
  return (
    <section aria-labelledby={`pu-${group.direktorat}`}>
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <h3 id={`pu-${group.direktorat}`} className="text-[16px] font-semibold text-[#0b2447]">{group.direktorat}</h3>
        {canUpdate && !nothing && (
          <Link to={queue} className="text-sm font-semibold text-blue-700 hover:underline">Buka antrean</Link>
        )}
      </div>
      {nothing ? (
        <p className="flex items-center gap-2 rounded-3xl bg-white/60 px-4 py-3.5 text-[15px] text-slate-500">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
          {canUpdate ? 'Tidak ada yang perlu ditindaklanjuti.' : 'Tidak ada tahapan yang terlambat.'}
        </p>
      ) : (
        <>
          <ul className="space-y-3">
            {group.programs.map((item) => (
              <ProgramCard key={item.program_id} item={item} direktorat={group.direktorat} canUpdate={canUpdate} today={today} />
            ))}
          </ul>
          {rest > 0 && (
            <p className="mt-2 px-1 text-sm text-slate-500">
              {canUpdate
                ? <Link to={queue} className="font-semibold text-blue-700 hover:underline">+{rest} program lainnya</Link>
                : `+${rest} program lainnya`}
            </p>
          )}
          {(proposals || pencairan) && (
            <ul className={`space-y-3 ${group.program_count > 0 ? 'mt-3' : ''}`}>
              {proposals && (
                <QueueCard icon={FileStack} title="Proposal perlu pindah tahap" to={queue} tone="normal">
                  <span className="whitespace-nowrap">{proposals.proposal_count} proposal di {proposals.stage_count} tahap</span>
                  <span className="whitespace-nowrap">· terlama {proposals.max_days_in_stage} hari</span>
                </QueueCard>
              )}
              {pencairan && (
                <QueueCard icon={Banknote} title="Pencairan perlu tindak lanjut" to={queue} tone={pencairan.returned_count > 0 ? 'red' : 'normal'}>
                  <span className="whitespace-nowrap">{pencairan.proposal_count} proposal</span>
                  {pencairan.returned_count > 0 && (
                    <span className="whitespace-nowrap font-semibold text-red-600">· {pencairan.returned_count} dikembalikan PMO/LPDP</span>
                  )}
                </QueueCard>
              )}
            </ul>
          )}
        </>
      )}
    </section>
  );
};

/** Subjudul sesuai jenis tindak lanjut yang memang boleh dikerjakan pengguna. */
function subtitleFor(data?: HomeProgramUpdates): string {
  if (!data || data.mode === 'view') return 'Tahapan program yang melewati target.';
  const kinds = [
    data.groups.some((g) => g.can_update_stages) && 'tahapan',
    data.groups.some((g) => g.proposals) && 'proposal',
    data.groups.some((g) => g.pencairan) && 'pencairan',
  ].filter(Boolean) as string[];
  const list = kinds.length > 1 ? `${kinds.slice(0, -1).join(', ')} dan ${kinds.at(-1)}` : kinds[0] ?? 'program';
  return `${list.charAt(0).toUpperCase()}${list.slice(1)} yang perlu Anda tindak lanjuti.`;
}

export const ProgramUpdates: React.FC<{
  data?: HomeProgramUpdates;
  today: string;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ data, today, isLoading, error, onRetry }) => {
  const canUpdate = data?.mode === 'update';
  return (
    <section aria-labelledby="home-program-updates" className="flex min-w-0 flex-col rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5">
        <h2 id="home-program-updates" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Update Program</h2>
        <p className="mt-1 text-[15px] text-slate-500">{subtitleFor(data)}</p>
      </div>
      {isLoading && !data ? <LoadingState label="Memuat program..." />
        : error && !data ? <ErrorState error={error} onRetry={onRetry} />
          : data ? (
            <div className="max-h-[820px] space-y-6 overflow-y-auto pr-1">
              {data.groups.map((group) => <DirektoratGroup key={group.direktorat} group={group} canUpdate={canUpdate} today={today} />)}
            </div>
          ) : null}
    </section>
  );
};
