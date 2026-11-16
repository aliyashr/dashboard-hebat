import React from 'react';
import { CheckSquare, ClipboardList } from 'lucide-react';
import { EmptyState, ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { Period } from '../../../types/common';
import type { HomeMyWork, HomeProgramUpdate, HomeTask } from '../../../types/home';
import { dueLabel, shortDate } from '../lib/homeFormat';
import { Badge, HomeSection, RowLink, SubHeading } from './HomeSection';

const STATUS_LABEL = { BELUM_MULAI: 'Belum mulai', BERJALAN: 'Berjalan', SELESAI: 'Selesai' } as const;

const TaskRow: React.FC<{ task: HomeTask; today: string }> = ({ task, today }) => (
  <RowLink to={`/ruang-kerja/tim/${task.unit_id}?task=${task.id}`} label={`Buka tugas ${task.title}`}>
    <CheckSquare className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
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

const UpdateRow: React.FC<{ item: HomeProgramUpdate; period: Period }> = ({ item, period }) => {
  const overdue = item.kind === 'STAGE_OVERDUE';
  return (
    <RowLink
      to={`/ruang-kerja/program/${item.direktorat}?period=${period}&program=${item.program_id}`}
      label={`Buka antrean Update Program ${item.direktorat} untuk ${item.program_name}`}
    >
      <ClipboardList className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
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

export const MyWorkCard: React.FC<{
  data?: HomeMyWork;
  today: string;
  period: Period;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ data, today, period, isLoading, error, onRetry }) => {
  const showUpdates = (data?.program_update_direktorats.length ?? 0) > 0;
  const moreTasks = (data?.totals.team_tasks ?? 0) - (data?.team_tasks.length ?? 0);
  const moreUpdates = (data?.totals.program_updates ?? 0) - (data?.program_updates.length ?? 0);

  return (
    <HomeSection title="Pekerjaan saya" titleId="home-my-work" moreTo="/ruang-kerja">
      {isLoading && !data ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : data && !showUpdates && data.team_tasks.length === 0 ? (
        <EmptyState label="Tidak ada tugas Anda yang jatuh tempo pada periode ini." className="py-6" />
      ) : data ? (
        <>
          <SubHeading>Tugas tim</SubHeading>
          {data.team_tasks.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">Tidak ada tugas Anda yang jatuh tempo pada periode ini.</p>
          ) : (
            <ul>{data.team_tasks.map((task) => <TaskRow key={task.id} task={task} today={today} />)}</ul>
          )}
          {moreTasks > 0 && <p className="mt-1 text-xs text-slate-500">dan {moreTasks} tugas lainnya di Ruang Kerja.</p>}

          {showUpdates && (
            <>
              <SubHeading>Update program jatuh tempo</SubHeading>
              {data.program_updates.length === 0 ? (
                <p className="py-3 text-sm text-slate-500">Tidak ada tahapan program yang overdue atau jatuh tempo.</p>
              ) : (
                <ul>{data.program_updates.map((item) => <UpdateRow key={`${item.kind}-${item.schedule_id}`} item={item} period={period} />)}</ul>
              )}
              {moreUpdates > 0 && (
                <p className="mt-1 text-xs text-slate-500">
                  dan {moreUpdates} tahapan lainnya di ruang Update Program {data.program_update_direktorats.join(', ')}.
                </p>
              )}
            </>
          )}
        </>
      ) : null}
    </HomeSection>
  );
};
