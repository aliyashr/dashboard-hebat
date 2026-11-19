// "Milestone mendatang" di halaman Ruang Kerja: milestone yang jatuh tempo dalam 7 atau 14 hari ke depan,
// dikelompokkan per tim (tim saya lebih dulu). Data: GET /workspace/upcoming-milestones (disaring ke tim yang terlihat).
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Flag } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import { useUpcomingMilestones } from '../../../hooks/queries/workspace';
import type { UpcomingMilestone } from '../../../types/workspace';
import { Segmented } from './ui';

type Span = 7 | 14;
const SPAN_OPTIONS: { value: '7' | '14'; label: string }[] = [{ value: '7', label: '7 hari' }, { value: '14', label: '14 hari' }];

const fmt = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('id-ID', { ...options, timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

/** "Hari ini", "Besok", atau "N hari lagi". */
export const daysLeftLabel = (days: number) => (days <= 0 ? 'Hari ini' : days === 1 ? 'Besok' : `${days} hari lagi`);
/** Warna sisa waktu: kuning bila <= 3 hari, selain itu netral. */
export const daysLeftTone = (m: UpcomingMilestone) =>
  m.is_complete ? 'text-emerald-700' : m.days_left <= 3 ? 'font-semibold text-amber-700' : 'text-slate-500';

const MilestoneRow: React.FC<{ milestone: UpcomingMilestone; unitId: string }> = ({ milestone, unitId }) => (
  <li>
    <Link
      to={`/ruang-kerja/tim/${unitId}?tab=milestone`}
      className="group flex items-start gap-3 rounded-2xl bg-white px-4 py-3 transition hover:shadow-md hover:shadow-blue-200/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200"
    >
      <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${milestone.is_complete ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-700'}`}>
        {milestone.is_complete ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <Flag className="h-4 w-4" aria-hidden />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[15px] font-medium leading-snug text-slate-900 group-hover:text-blue-700">{milestone.title}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <span className="text-slate-500">{fmt(milestone.target_date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          <span className={daysLeftTone(milestone)}>· {milestone.is_complete ? 'Selesai' : daysLeftLabel(milestone.days_left)}</span>
        </span>
        {milestone.progress.total > 0 && (
          <span className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
            <span className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100" aria-hidden>
              <span className={`block h-full rounded-full ${milestone.is_complete ? 'bg-emerald-500' : 'bg-blue-600'}`} style={{ width: `${milestone.progress.percent}%` }} />
            </span>
            {milestone.progress.done}/{milestone.progress.total} tugas selesai
          </span>
        )}
      </span>
    </Link>
  </li>
);

export const UpcomingMilestones: React.FC = () => {
  const [span, setSpan] = useState<Span>(14);
  const query = useUpcomingMilestones(span);
  const data = query.data;
  const range = data ? `${fmt(data.start, { day: 'numeric', month: 'short' })} – ${fmt(data.end, { day: 'numeric', month: 'short', year: 'numeric' })}` : null;

  return (
    <section aria-labelledby="upcoming-milestones-heading" className="min-w-0 rounded-[32px] bg-[#eef3fb] p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="upcoming-milestones-heading" className="text-2xl font-semibold tracking-tight text-[#0b2447]">Milestone mendatang</h2>
          <p className="mt-1 text-[15px] text-slate-500">
            {range ? <>Jatuh tempo {range}{data ? ` · ${data.total} milestone` : ''}</> : 'Target milestone tim dalam waktu dekat.'}
          </p>
        </div>
        <div className="w-[180px]">
          <Segmented label="Rentang milestone" options={SPAN_OPTIONS} value={String(span) as '7' | '14'} onChange={(v) => setSpan(Number(v) as Span)} />
        </div>
      </div>

      {query.isPending ? (
        <LoadingState label="Memuat milestone..." />
      ) : query.isError && !data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : data && data.teams.length ? (
        <div className="max-h-[640px] space-y-5 overflow-y-auto pr-1" aria-busy={query.isFetching}>
          {data.teams.map((team) => (
            <section key={team.unit.id} aria-labelledby={`ms-team-${team.unit.id}`}>
              <h3 id={`ms-team-${team.unit.id}`} className="mb-2 flex items-center gap-2 px-1 text-[15px] font-semibold text-[#0b2447]">
                <Link to={`/ruang-kerja/tim/${team.unit.id}?tab=milestone`} className="min-w-0 truncate hover:text-blue-700 hover:underline">{team.unit.name}</Link>
                {team.mine && <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">Tim saya</span>}
                <span className="ml-auto shrink-0 text-xs font-normal text-slate-500">{team.milestones.length} milestone</span>
              </h3>
              <ul className="space-y-2">
                {team.milestones.map((m) => <MilestoneRow key={m.id} milestone={m} unitId={team.unit.id} />)}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="flex items-center gap-2 rounded-3xl bg-white/60 px-4 py-3.5 text-[15px] text-slate-500">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
          Tidak ada milestone yang jatuh tempo dalam {span} hari ke depan.
        </p>
      )}
    </section>
  );
};
