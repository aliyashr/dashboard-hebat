// Milik Jalur E. Beranda (/): fokus pada apa yang perlu dikerjakan.
//  1. To-do saya (utama): tugas tim + tugas rencana kerja program, urut tenggat, filter milestone & status.
//  2. Update Program (samping, desktop): program per direktorat yang tahapannya perlu diperbarui.
//  3. Kalender tenggat (bawah): tugas yang SAMA dengan To-do (satu query + filter yang sama).
// Semua data disaring backend (/api/home/tasks, /api/home/program-updates) ke cakupan pengguna.
import React, { useMemo, useState } from 'react';
import { AppShell } from '../../components/layout/AppShell';
import { useAccess } from '../../hooks/useAccess';
import { useHomeProgramUpdates, useHomeTasks } from '../../hooks/queries/home';
import { DeadlineCalendar } from './components/DeadlineCalendar';
import { ProgramUpdates } from './components/ProgramUpdates';
import { TodoList } from './components/TodoList';
import { jakartaToday, longDate } from './lib/homeFormat';
import { applyFilters, DEFAULT_FILTERS, filterTeamMilestones, milestoneOptions, sortTasks, type TaskFilters } from './lib/homeTasks';

export const HomePage: React.FC = () => {
  const { access } = useAccess();
  const tasksQuery = useHomeTasks();
  const updatesQuery = useHomeProgramUpdates();
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS);

  const today = tasksQuery.data?.today ?? jakartaToday();
  const allTasks = useMemo(() => tasksQuery.data?.items ?? [], [tasksQuery.data]);
  const options = useMemo(() => milestoneOptions(allTasks), [allTasks]);
  const tasks = useMemo(() => sortTasks(applyFilters(allTasks, filters), today), [allTasks, filters, today]);
  const teamMilestones = useMemo(
    () => filterTeamMilestones(tasksQuery.data?.milestones ?? [], filters),
    [tasksQuery.data, filters],
  );

  // Sebelum data datang, tebak dari menu agar tata letak tidak melompat; setelahnya ikuti backend.
  const showUpdates = updatesQuery.data ? updatesQuery.data.mode !== 'none' : Boolean(access?.menu.program);
  const taskLoading = tasksQuery.isPending;
  const taskError = tasksQuery.isError && !tasksQuery.data ? tasksQuery.error : null;
  const retryTasks = () => void tasksQuery.refetch();

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="px-1">
          <h1 className="text-3xl font-bold tracking-tight text-[#0b2447] sm:text-4xl lg:text-5xl">
            Halo{access?.user.name ? <>, <span className="text-[#2f80ed]">{access.user.name}</span></> : ''}
          </h1>
          <p className="mt-2 text-base text-slate-500 sm:text-lg">{longDate(today)}</p>
        </header>

        <div className={`grid grid-cols-1 items-start gap-6 ${showUpdates ? 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' : ''}`}>
          <TodoList
            tasks={tasks}
            allTasks={allTasks}
            today={today}
            filters={filters}
            milestoneOptions={options}
            onFiltersChange={setFilters}
            isLoading={taskLoading}
            error={taskError}
            onRetry={retryTasks}
          />
          {showUpdates && (
            <ProgramUpdates
              data={updatesQuery.data}
              today={today}
              isLoading={updatesQuery.isPending}
              error={updatesQuery.error}
              onRetry={() => void updatesQuery.refetch()}
            />
          )}
        </div>

        <DeadlineCalendar tasks={tasks} milestones={teamMilestones} today={today} isLoading={taskLoading} error={taskError} onRetry={retryTasks} />
      </div>
    </AppShell>
  );
};
