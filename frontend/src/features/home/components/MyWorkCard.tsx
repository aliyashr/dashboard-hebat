// "Pekerjaan saya": tiga blok TERPISAH (Tugas saya, Milestone tim saya, Update Program jatuh tempo),
// masing-masing dengan judul dan jumlahnya sendiri. Tidak digabung menjadi satu daftar.
import React from 'react';
import { CheckSquare, ClipboardList, Flag } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { Period } from '../../../types/common';
import type { HomeMilestone, HomeMyWork, HomeProgramUpdate, HomeTask } from '../../../types/home';
import { dueLabel, shortDate } from '../lib/homeFormat';
import { Badge, HomeSection, RowLink } from './HomeSection';

const STATUS_LABEL = { BELUM_MULAI: 'Belum mulai', BERJALAN: 'Berjalan', SELESAI: 'Selesai' } as const;

const WorkBlock: React.FC<{
  title: string;
  count: number;
  icon: React.ElementType;
  empty: string;
  more?: string | null;
  children: React.ReactNode;
  hasItems: boolean;
}> = ({ title, count, icon: Icon, empty, more, children, hasItems }) => (
  <section>
    <h3 className="mb-2.5 flex items-center justify-between gap-2 px-1 text-[16px] font-semibold text-[#0b2447]">
      <span className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-blue-600 shadow-sm"><Icon className="h-4 w-4" aria-hidden /></span>
        {title}
      </span>
      <span className="rounded-full bg-[#0b2447] px-2.5 py-0.5 text-xs font-semibold text-white" aria-label={`${count} item`}>
        {count}
      </span>
    </h3>
    {hasItems ? <ul className="space-y-2">{children}</ul> : <p className="rounded-2xl bg-white/60 px-4 py-3.5 text-[15px] text-slate-500">{empty}</p>}
    {more && <p className="mt-2 px-1 text-sm text-slate-500">{more}</p>}
  </section>
);

const TaskRow: React.FC<{ task: HomeTask; today: string }> = ({ task, today }) => (
  <RowLink to={`/ruang-kerja/tim/${task.unit_id}?task=${task.id}`} label={`Buka tugas ${task.title}`}>
    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${task.is_late ? 'bg-red-500' : task.status === 'BERJALAN' ? 'bg-blue-400' : 'bg-slate-300'}`} aria-hidden />
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2 font-medium text-slate-900">{task.title}</span>
      <span className="mt-0.5 block text-sm text-slate-500">
        {task.unit_name} · <span className={task.is_late ? 'font-semibold text-red-600' : ''}>{dueLabel(task.due_date, today)}</span>
      </span>
    </span>
    {task.is_late ? <Badge tone="red">Terlambat</Badge> : <Badge tone={task.status === 'BERJALAN' ? 'blue' : 'slate'}>{STATUS_LABEL[task.status]}</Badge>}
  </RowLink>
);

const MilestoneRow: React.FC<{ milestone: HomeMilestone }> = ({ milestone }) => (
  <RowLink to={`/ruang-kerja/tim/${milestone.unit_id}?tab=milestone`} label={`Buka milestone ${milestone.title}`}>
    <span className="min-w-0 flex-1">
      <span className="line-clamp-2 font-medium text-slate-900">{milestone.title}</span>
      <span className="mt-0.5 block text-sm text-slate-500">
        {milestone.unit_name} · {milestone.progress.done}/{milestone.progress.total} tugas selesai ({milestone.progress.percent}%)
      </span>
      <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-100">
        <span className="block h-full rounded-full bg-[#0b2447]" style={{ width: `${milestone.progress.percent}%` }} />
      </span>
    </span>
    {milestone.is_late
      ? <Badge tone="red">Terlambat {Math.abs(milestone.days_left)} hari</Badge>
      : <Badge tone="amber">{milestone.days_left === 0 ? 'Hari ini' : shortDate(milestone.target_date)}</Badge>}
  </RowLink>
);

const UpdateRow: React.FC<{ item: HomeProgramUpdate; period: Period }> = ({ item, period }) => {
  const overdue = item.kind === 'STAGE_OVERDUE';
  return (
    <RowLink
      to={`/ruang-kerja/program/${item.direktorat}?period=${period}&program=${item.program_id}`}
      label={`Buka antrean Update Program ${item.direktorat} untuk ${item.program_name}`}
    >
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium text-slate-900">
          {item.program_name} · {item.stage_name}
        </span>
        <span className="mt-0.5 block text-sm text-slate-500">
          Update Program {item.direktorat}
          {overdue ? ` · terlambat ${item.days_late} hari` : ''}
        </span>
      </span>
      {overdue ? <Badge tone="red">Overdue</Badge> : <Badge tone="amber">{shortDate(item.date)}</Badge>}
    </RowLink>
  );
};

const moreText = (total: number, shown: number, where: string) => (total > shown ? `dan ${total - shown} lainnya di ${where}.` : null);

export const MyWorkCard: React.FC<{
  data?: HomeMyWork;
  today: string;
  period: Period;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ data, today, period, isLoading, error, onRetry }) => {
  const showUpdates = (data?.program_update_direktorats.length ?? 0) > 0;

  return (
    <HomeSection title="Pekerjaan saya" titleId="home-my-work" moreTo="/ruang-kerja">
      {isLoading && !data ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : data ? (
        <div className="space-y-6">
          <WorkBlock
            title="Tugas saya"
            icon={CheckSquare}
            count={data.totals.team_tasks}
            hasItems={data.team_tasks.length > 0}
            empty="Tidak ada tugas Anda yang jatuh tempo pada periode ini."
            more={moreText(data.totals.team_tasks, data.team_tasks.length, 'Ruang Kerja')}
          >
            {data.team_tasks.map((task) => <TaskRow key={task.id} task={task} today={today} />)}
          </WorkBlock>

          <WorkBlock
            title="Milestone tim saya"
            icon={Flag}
            count={data.totals.milestones ?? 0}
            hasItems={(data.milestones ?? []).length > 0}
            empty="Tidak ada milestone tim yang mendekati target atau terlambat."
            more={moreText(data.totals.milestones ?? 0, (data.milestones ?? []).length, 'tab Milestone tim')}
          >
            {(data.milestones ?? []).map((milestone) => <MilestoneRow key={milestone.id} milestone={milestone} />)}
          </WorkBlock>

          {showUpdates && (
            <WorkBlock
              title="Update Program jatuh tempo"
              icon={ClipboardList}
              count={data.totals.program_updates}
              hasItems={data.program_updates.length > 0}
              empty="Tidak ada tahapan program yang overdue atau jatuh tempo."
              more={moreText(data.totals.program_updates, data.program_updates.length, `ruang Update Program ${data.program_update_direktorats.join(', ')}`)}
            >
              {data.program_updates.map((item) => <UpdateRow key={`${item.kind}-${item.schedule_id}`} item={item} period={period} />)}
            </WorkBlock>
          )}
        </div>
      ) : null}
    </HomeSection>
  );
};
