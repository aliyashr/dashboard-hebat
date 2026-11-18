// Satu kartu program di Beranda (menggantikan daftar "Update Program jatuh tempo" + "Program yang perlu
// perhatian" yang dulu menampilkan tahap overdue yang sama dua kali).
//  - Pengguna dengan antrean Update Program (PROGRAM_STAGE_UPDATE): ringkasan per direktorat + 3 paling mendesak,
//    daftar lengkap ada di halaman Update Program.
//  - Pengguna yang hanya melihat program (mis. pimpinan): angka perhatian + 3 tahap overdue teratas.
import React from 'react';
import { ChevronRight } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { Period } from '../../../types/common';
import type { HomeAttention, HomeMyWork } from '../../../types/home';
import { shortDate } from '../lib/homeFormat';
import { Badge, HomeSection, RowLink, SubHeading } from './HomeSection';

const TOP = 3;
const PERIOD_LABEL: Record<Period, string> = { week: 'minggu ini', month: 'bulan ini', all: '' };

const queuePath = (direktorat: string, period: Period, programId?: string) =>
  `/ruang-kerja/program/${direktorat}?period=${period}${programId ? `&program=${programId}` : ''}`;

/** Mode antrean: hanya data /api/home/my-work (cakupan PROGRAM_STAGE_UPDATE). */
const QueueContent: React.FC<{ data: HomeMyWork; period: Period }> = ({ data, period }) => {
  const summary = data.program_update_summary ?? [];
  const urgent = data.program_updates.slice(0, TOP);
  const nothing = summary.every((s) => s.overdue === 0 && s.due === 0);
  return (
    <>
      <ul className="space-y-2" aria-label="Antrean per direktorat">
        {summary.map((s) => (
          <RowLink key={s.direktorat} to={queuePath(s.direktorat, period)} label={`Buka Update Program ${s.direktorat}`}>
            <span className="rounded-full bg-[#eef3fb] px-3 py-1 text-sm font-semibold text-[#0b2447]">{s.direktorat}</span>
            <span className="min-w-0 flex-1 text-sm text-slate-600">
              <span className={s.overdue ? 'font-semibold text-red-600' : ''}>{s.overdue} overdue</span>
              <span aria-hidden> · </span>
              {s.due} jatuh tempo {PERIOD_LABEL[period]}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          </RowLink>
        ))}
      </ul>
      {nothing ? (
        <p className="mt-4 rounded-2xl bg-white/60 px-4 py-3.5 text-[15px] text-slate-500">Tidak ada tahapan yang overdue atau jatuh tempo.</p>
      ) : (
        <>
          <SubHeading>Paling mendesak</SubHeading>
          <ul className="space-y-2">
            {urgent.map((item) => (
              <RowLink
                key={`${item.kind}-${item.schedule_id}`}
                to={queuePath(item.direktorat, period, item.program_id)}
                label={`Update ${item.program_name}, ${item.stage_name}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 font-medium text-slate-900">{item.program_name}</span>
                  <span className="mt-0.5 block truncate text-sm text-slate-500">{item.stage_name}</span>
                </span>
                {item.kind === 'STAGE_OVERDUE' ? <Badge tone="red">lewat {item.days_late} hari</Badge> : <Badge tone="blue">{shortDate(item.date)}</Badge>}
              </RowLink>
            ))}
          </ul>
        </>
      )}
    </>
  );
};

/** Mode pantau: hanya data /api/home/attention (cakupan lihat program). */
const AttentionContent: React.FC<{ data: HomeAttention }> = ({ data }) => {
  const stats = [
    { label: 'Tahap overdue', value: data.totals.overdue_stages, alert: data.totals.overdue_stages > 0 },
    { label: 'Proposal tertahan', value: data.totals.proposals_need_update, alert: false },
    { label: 'Pencairan', value: data.totals.pencairan, alert: false },
  ];
  return (
    <>
      <dl className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl bg-white px-3 py-3">
            <dt className="text-xs text-slate-500">{s.label}</dt>
            <dd className={`mt-0.5 text-2xl font-semibold tabular-nums ${s.alert ? 'text-red-600' : 'text-[#0b2447]'}`}>{s.value}</dd>
          </div>
        ))}
      </dl>
      {data.overdue_stages.length > 0 ? (
        <>
          <SubHeading>Paling lama terlambat</SubHeading>
          <ul className="space-y-2">
            {data.overdue_stages.slice(0, TOP).map((stage) => (
              <RowLink key={stage.schedule_id} to={`/program/${stage.program_id}`} label={`Buka program ${stage.program_name}`}>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 font-medium text-slate-900">{stage.program_name}</span>
                  <span className="mt-0.5 block truncate text-sm text-slate-500">{stage.stage_name}</span>
                </span>
                <Badge tone="red">lewat {stage.days_late} hari</Badge>
              </RowLink>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 rounded-2xl bg-white/60 px-4 py-3.5 text-[15px] text-slate-500">Tidak ada tahap program yang overdue.</p>
      )}
    </>
  );
};

export const ProgramFocusCard: React.FC<
  | { mode: 'queue'; period: Period; data?: HomeMyWork; isLoading: boolean; error: unknown; onRetry: () => void; monitoringPath?: never }
  | { mode: 'attention'; period?: never; data?: HomeAttention; isLoading: boolean; error: unknown; onRetry: () => void; monitoringPath: string }
> = (props) => {
  const { mode, isLoading, error, onRetry } = props;
  const body = isLoading && !props.data ? <LoadingState />
    : error && !props.data ? <ErrorState error={error} onRetry={onRetry} />
      : props.mode === 'queue' && props.data ? <QueueContent data={props.data} period={props.period} />
        : props.mode === 'attention' && props.data ? <AttentionContent data={props.data} />
          : null;

  if (mode === 'queue') {
    const first = props.data?.program_update_direktorats[0];
    return (
      <HomeSection
        title="Update Program"
        titleId="home-program-focus"
        subtitle="Tahapan program yang perlu Anda perbarui."
        moreTo={first ? queuePath(first, props.period) : undefined}
        moreLabel="Buka antrean"
      >
        {body}
      </HomeSection>
    );
  }
  return (
    <HomeSection
      title="Program yang perlu perhatian"
      titleId="home-program-focus"
      subtitle="Ringkasan program yang dapat Anda lihat."
      moreTo={props.monitoringPath}
      moreLabel="Lihat detail"
    >
      {body}
    </HomeSection>
  );
};
