// Hook TanStack Query /api/workspace (milik Jalur A). Mutasi ditambahkan Jalur A di file ini.
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchCalendar,
  fetchLinks,
  fetchMilestones,
  fetchTask,
  fetchTasks,
  fetchUnitHeader,
  fetchUnitMembers,
  fetchWorkspaceUnits,
} from '../../services/workspace';
import type { TaskListParams } from '../../types/workspace';

export const workspaceKeys = {
  all: ['workspace'] as const,
  units: (search?: string) => ['workspace', 'units', search ?? ''] as const,
  unit: (unitId: string) => ['workspace', 'unit', unitId] as const,
  members: (unitId: string) => ['workspace', 'unit', unitId, 'members'] as const,
  tasks: (unitId: string, params: TaskListParams = {}) => ['workspace', 'unit', unitId, 'tasks', params] as const,
  task: (taskId: string) => ['workspace', 'task', taskId] as const,
  milestones: (unitId: string) => ['workspace', 'unit', unitId, 'milestones'] as const,
  calendar: (unitId: string, from: string, to: string, pic?: string) =>
    ['workspace', 'unit', unitId, 'calendar', from, to, pic ?? ''] as const,
  links: (unitId: string) => ['workspace', 'unit', unitId, 'links'] as const,
};

const live = { staleTime: 30_000, refetchOnWindowFocus: true } as const;

export const useWorkspaceUnits = (search?: string) =>
  useQuery({ queryKey: workspaceKeys.units(search), queryFn: () => fetchWorkspaceUnits(search), placeholderData: keepPreviousData, ...live });

export const useUnitHeader = (unitId?: string) =>
  useQuery({ queryKey: workspaceKeys.unit(unitId ?? ''), queryFn: () => fetchUnitHeader(unitId as string), enabled: !!unitId, ...live });

export const useUnitMembers = (unitId?: string) =>
  useQuery({ queryKey: workspaceKeys.members(unitId ?? ''), queryFn: () => fetchUnitMembers(unitId as string), enabled: !!unitId, staleTime: 5 * 60_000 });

export const useTasks = (unitId: string | undefined, params: TaskListParams = {}) =>
  useQuery({
    queryKey: workspaceKeys.tasks(unitId ?? '', params),
    queryFn: () => fetchTasks(unitId as string, params),
    enabled: !!unitId,
    placeholderData: keepPreviousData,
    ...live,
  });

export const useTask = (taskId?: string | null) =>
  useQuery({ queryKey: workspaceKeys.task(taskId ?? ''), queryFn: () => fetchTask(taskId as string), enabled: !!taskId, ...live });

export const useMilestones = (unitId?: string) =>
  useQuery({ queryKey: workspaceKeys.milestones(unitId ?? ''), queryFn: () => fetchMilestones(unitId as string), enabled: !!unitId, ...live });

export const useCalendar = (unitId: string | undefined, from: string, to: string, picUserId?: string) =>
  useQuery({
    queryKey: workspaceKeys.calendar(unitId ?? '', from, to, picUserId),
    queryFn: () => fetchCalendar(unitId as string, { from, to, pic_user_id: picUserId }),
    enabled: !!unitId,
    ...live,
  });

export const useLinks = (unitId?: string) =>
  useQuery({ queryKey: workspaceKeys.links(unitId ?? ''), queryFn: () => fetchLinks(unitId as string), enabled: !!unitId, ...live });

/** Muat ulang semua data Ruang Kerja (dipakai setelah mutasi). */
export function useInvalidateWorkspace() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
}
