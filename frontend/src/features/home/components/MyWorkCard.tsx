// "Pekerjaan saya": dua blok terpisah, yaitu Tugas saya (tugas tim + tugas program, satu daftar berurut
// tenggat dengan label sumber) dan Milestone tim saya. Antrean Update Program TIDAK ditampilkan di sini
// agar tidak dobel dengan kartu program di sebelahnya (ProgramFocusCard).
import React from 'react';
import { Link } from 'react-router-dom';
import { CheckSquare, Flag } from 'lucide-react';
import { ErrorState, LoadingState } from '../../../components/ui/QueryState';
import type { HomeMilestone, HomeMyWork, HomeProgramTask, HomeTask } from '../../../types/home';
import { dueLabel, shortDate } from '../lib/homeFormat';
import { Badge, HomeSection, RowLink } from './HomeSection';

const STATUS_LABEL = { BELUM_MULAI: 'Belum mulai', BERJALAN: 'Berjalan', SELESAI: 'Selesai' } as const;
/** Jumlah tugas gabungan yang tampil di Beranda; sisanya di halaman Tugas saya. */
const MAX_TASKS = 10;
const MY_TASKS_PATH = '/ruang-kerja/tugas-saya';

type MyTaskItem =
  | { source: 'team'; key: string; due: string | null; title: string; task: HomeTask }
  | { source: 'program'; key: string; due: string | null; title: string; task: HomeProgramTask };

/** Gabungkan tugas tim dan tugas program: terlambat/tenggat terdekat dulu, tanpa tenggat paling akhir. */
export function mergeMyTasks(team: HomeTask[], program: HomeProgramTask[]): MyTaskItem[] {
  const items: MyTaskItem[] = [
    ...team.map((task) => ({ source: 'team' as const, key: `t-${task.id}`, due: task.due_date, title: task.title, task })),
    ...program.map((task) => ({ source: 'program' as const, key: `p-${task.id}`, due: task.due_date, title: task.title, task })),
  ];
  return items.sort((a, b) => (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31') || a.title.localeCompare(b.title, 'id'));
}

const WorkBlock: React.FC<{
  title: string;
  count: number;
  icon: React.ElementType;
  empty: string;
  more?: React.ReactNode;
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

const SourceChip: React.FC<{ source: 'team' | 'program' }> = ({ source }) => (
  <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${source === 'program' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>
    {source === 'program' ? 'Program' : 'Tim'}
  </span>
);

const TaskItemRow: React.FC<{ item: MyTaskItem; today: string }> = ({ item, today }) => {
  const { task } = item;
  const to = item.source === 'team' ? `/ruang-kerja/tim/${item.task.unit_id}?task=${item.task.id}` : MY_TASKS_PATH;
  const where = item.source === 'team' ? item.task.unit_name : item.task.program_name;
  return (
    <RowLink to={to} label={`Buka tugas ${task.title}`}>
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${task.is_late ? 'bg-red-500' : task.status === 'BERJALAN' ? 'bg-blue-400' : 'bg-slate-300'}`} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium text-slate-900">{task.title}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm text-slate-500">
          <SourceChip source={item.source} />
          <span className="min-w-0 truncate">{where}</span>
          <span aria-hidden>·</span>
          <span className={task.is_late ? 'font-semibold text-red-600' : ''}>{dueLabel(task.due_date, today)}</span>
        </span>
      </span>
      {task.is_late ? <Badge tone="red">Terlambat</Badge> : <Badge tone={task.status === 'BERJALAN' ? 'blue' : 'slate'}>{STATUS_LABEL[task.status]}</Badge>}
    </RowLink>
  );
};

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

export const MyWorkCard: React.FC<{
  data?: HomeMyWork;
  today: string;
  isLoading: boolean;
  error: unknown;
  onRetry: () => void;
}> = ({ data, today, isLoading, error, onRetry }) => {
  const tasks = data ? mergeMyTasks(data.team_tasks, data.program_tasks ?? []).slice(0, MAX_TASKS) : [];
  const taskTotal = data ? data.totals.team_tasks + (data.totals.program_tasks ?? 0) : 0;
  const milestones = data?.milestones ?? [];
  const milestoneTotal = data?.totals.milestones ?? 0;

  return (
    <HomeSection title="Pekerjaan saya" titleId="home-my-work" moreTo={MY_TASKS_PATH} moreLabel="Tugas saya">
      {isLoading && !data ? (
        <LoadingState />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : data ? (
        <div className="space-y-6">
          <WorkBlock
            title="Tugas saya"
            icon={CheckSquare}
            count={taskTotal}
            hasItems={tasks.length > 0}
            empty="Tidak ada tugas tim atau tugas program Anda yang jatuh tempo pada periode ini."
            more={taskTotal > tasks.length ? <>dan {taskTotal - tasks.length} lainnya di <Link to={MY_TASKS_PATH} className="font-semibold text-blue-700 hover:underline">Tugas saya</Link>.</> : null}
          >
            {tasks.map((item) => <TaskItemRow key={item.key} item={item} today={today} />)}
          </WorkBlock>

          <WorkBlock
            title="Milestone tim saya"
            icon={Flag}
            count={milestoneTotal}
            hasItems={milestones.length > 0}
            empty="Tidak ada milestone tim yang mendekati target atau terlambat."
            more={milestoneTotal > milestones.length ? `dan ${milestoneTotal - milestones.length} lainnya di halaman tim.` : null}
          >
            {milestones.map((milestone) => <MilestoneRow key={milestone.id} milestone={milestone} />)}
          </WorkBlock>
        </div>
      ) : null}
    </HomeSection>
  );
};
