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
  <section className="rounded-xl border border-slate-100 bg-slate-50/50 p-3">
    <h3 className="mb-1 flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">
      <span className="flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5 text-blue-700" aria-hidden />
        {title}
      </span>
      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-extrabold text-slate-900 ring-1 ring-slate-200" aria-label={`${count} item`}>
        {count}
      </span>
    </h3>
    {hasItems ? <ul>{children}</ul> : <p className="py-2 text-sm text-slate-500">{empty}</p>}
    {more && <p className="mt-1 text-xs text-slate-500">{more}</p>}
  </section>
);

const TaskRow: React.FC<{ task: HomeTask; today: string }> = ({ task, today }) => (
  <RowLink to={`/ruang-kerja/tim/${task.unit_id}?task=${task.id}`} label={`Buka tugas ${task.title}`}>
    <span className="min-w-0 flex-1">
      <span className="block truncate font-medium text-slate-900">{task.title}</span>
      <span className="block truncate text-xs text-slate-500 sm:hidden">{task.unit_name}</span>
    </span>
    <span className="hidden max-w-[10rem] truncate text-xs text-slate-500 sm:block">{task.unit_name}</span>
    <span className={`w-20 shrink-0 text-right text-xs ${task.is_late ? 'font-bold text-red-700' : 'text-slate-600'}`}>
      {dueLabel(task.due_date, today)}
    </span>
    {task.is_late ? <Badge tone="red">Terlambat</Badge> : <Badge tone={task.status === 'BERJALAN' ? 'blue' : 'slate'}>{STATUS_LABEL[task.status]}</Badge>}
  </RowLink>
);

const MilestoneRow: React.FC<{ milestone: HomeMilestone }> = ({ milestone }) => (
  <RowLink to={`/ruang-kerja/tim/${milestone.unit_id}?tab=milestone`} label={`Buka milestone ${milestone.title}`}>
    <span className="min-w-0 flex-1">
      <span className="block truncate font-medium text-slate-900">{milestone.title}</span>
      <span className="block truncate text-xs text-slate-500">
        {milestone.unit_name} · {milestone.progress.done}/{milestone.progress.total} tugas selesai ({milestone.progress.percent}%)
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
        <span className="block truncate font-medium text-slate-900">
          {item.program_name} · {item.stage_name}
        </span>
        <span className="block text-xs text-slate-500">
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
        <div className="space-y-3">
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
