// Hook TanStack Query /api/workspace (milik Jalur A). Mutasi ditambahkan Jalur A di file ini.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { homeKeys } from './home';
import {
  assignTask,
  completeStage,
  createMilestoneTask,
  fetchMainUnitTeams,
  fetchMainUnits,
  fetchPicOptions,
  fetchTeamBoard,
  reviseStageDeadline,
  updateTaskWithSync,
  archiveLink,
  archiveLinkGroup,
  archiveMilestone,
  archiveTask,
  createLink,
  createLinkGroup,
  createMilestone,
  createTask,
  fetchCalendar,
  fetchLinks,
  fetchMilestones,
  fetchTask,
  fetchTasks,
  fetchUnitHeader,
  fetchUnitMembers,
  fetchUpcomingMilestones,
  fetchWorkspaceUnits,
  reorderLinks,
  reorderTasks,
  updateLink,
  updateLinkGroup,
  updateMilestone,
  updateTask,
} from '../../services/workspace';
import type {
  AssignInput,
  MilestoneTaskInput,
  LinkGroupInput,
  LinkInput,
  MilestoneInput,
  TaskListParams,
  TaskPatch,
} from '../../types/workspace';

export const workspaceKeys = {
  all: ['workspace'] as const,
  units: (search?: string) => ['workspace', 'units', search ?? ''] as const,
  upcomingMilestones: (days: number) => ['workspace', 'upcoming-milestones', days] as const,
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

export const useUpcomingMilestones = (days: 7 | 14) =>
  useQuery({ queryKey: workspaceKeys.upcomingMilestones(days), queryFn: () => fetchUpcomingMilestones(days), placeholderData: keepPreviousData, ...live });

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
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: workspaceKeys.all }),
    queryClient.invalidateQueries({ queryKey: homeKeys.all }),
  ]);
}

function useWorkspaceMutation<TData, TVariables>(mutationFn: (variables: TVariables) => Promise<TData>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    // Beranda (Jalur E) memakai tugas yang sama; segarkan bersama Ruang Kerja.
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all }),
      queryClient.invalidateQueries({ queryKey: homeKeys.all }),
    ]),
  });
}

export const useCreateTask = () =>
  useWorkspaceMutation(({ unitId, input }: { unitId: string; input: Parameters<typeof createTask>[1] }) => createTask(unitId, input));

export const useUpdateTask = () =>
  useWorkspaceMutation(({ taskId, patch }: { taskId: string; patch: TaskPatch }) => updateTask(taskId, patch));

export const useArchiveTask = () =>
  useWorkspaceMutation((taskId: string) => archiveTask(taskId));

export const useReorderTasks = () =>
  useWorkspaceMutation(({ unitId, taskIds }: { unitId: string; taskIds: string[] }) => reorderTasks(unitId, taskIds));

export const useCreateMilestone = () =>
  useWorkspaceMutation(({ unitId, input }: { unitId: string; input: MilestoneInput }) => createMilestone(unitId, input));

export const useUpdateMilestone = () =>
  useWorkspaceMutation(({ id, patch }: { id: string; patch: Partial<MilestoneInput> }) => updateMilestone(id, patch));

export const useArchiveMilestone = () =>
  useWorkspaceMutation((id: string) => archiveMilestone(id));

export const useCreateLinkGroup = () =>
  useWorkspaceMutation(({ unitId, input }: { unitId: string; input: LinkGroupInput }) => createLinkGroup(unitId, input));

export const useUpdateLinkGroup = () =>
  useWorkspaceMutation(({ id, patch }: { id: string; patch: Partial<LinkGroupInput> }) => updateLinkGroup(id, patch));

export const useArchiveLinkGroup = () =>
  useWorkspaceMutation((id: string) => archiveLinkGroup(id));

export const useCreateLink = () =>
  useWorkspaceMutation(({ unitId, input }: { unitId: string; input: LinkInput }) => createLink(unitId, input));

export const useUpdateLink = () =>
  useWorkspaceMutation(({ id, patch }: { id: string; patch: Partial<LinkInput> }) => updateLink(id, patch));

export const useArchiveLink = () =>
  useWorkspaceMutation((id: string) => archiveLink(id));

export const useReorderLinks = () =>
  useWorkspaceMutation(({ unitId, linkIds, groupId }: { unitId: string; linkIds: string[]; groupId?: string | null }) =>
    reorderLinks(unitId, linkIds, groupId),
  );

// ---------------------------------------------------------------------------
// Redesign milestone: Ruang Kerja bertingkat dan board tim
// ---------------------------------------------------------------------------

export const boardKeys = {
  mainUnits: ['workspace', 'main-units'] as const,
  teams: (unitId: string) => ['workspace', 'main-units', unitId, 'teams'] as const,
  board: (unitId: string) => ['workspace', 'unit', unitId, 'board'] as const,
  milestone: (id: string) => ['workspace', 'milestone', id] as const,
  picOptions: (unitId: string) => ['workspace', 'unit', unitId, 'pic-options'] as const,
};

export const useMainUnits = () =>
  useQuery({ queryKey: boardKeys.mainUnits, queryFn: fetchMainUnits, ...live });

export const useMainUnitTeams = (unitId?: string) =>
  useQuery({ queryKey: boardKeys.teams(unitId ?? ''), queryFn: () => fetchMainUnitTeams(unitId as string), enabled: !!unitId, ...live });

export const useTeamBoard = (unitId?: string) =>
  useQuery({ queryKey: boardKeys.board(unitId ?? ''), queryFn: () => fetchTeamBoard(unitId as string), enabled: !!unitId, ...live });

export const usePicOptions = (unitId?: string | null) =>
  useQuery({ queryKey: boardKeys.picOptions(unitId ?? ''), queryFn: () => fetchPicOptions(unitId as string), enabled: !!unitId, staleTime: 5 * 60_000 });

/** Mutasi yang bisa mengubah tahap program: segarkan juga data program (timeline, fase). */
function useMilestoneMutation<TData, TVariables>(mutationFn: (variables: TVariables) => Promise<TData>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all }),
      queryClient.invalidateQueries({ queryKey: homeKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['programs'] }),
    ]),
  });
}

export const useCreateMilestoneTask = () =>
  useMilestoneMutation(({ milestoneId, input }: { milestoneId: string; input: MilestoneTaskInput }) => createMilestoneTask(milestoneId, input));

export const useAssignTask = () =>
  useMilestoneMutation(({ taskId, input }: { taskId: string; input: AssignInput }) => assignTask(taskId, input));

export const useUpdateTaskWithSync = () =>
  useMilestoneMutation(({ taskId, patch }: { taskId: string; patch: TaskPatch }) => updateTaskWithSync(taskId, patch));

export const useCompleteStage = () =>
  useMilestoneMutation((milestoneId: string) => completeStage(milestoneId));

export const useReviseStageDeadline = () =>
  useMilestoneMutation(({ milestoneId, targetDate, reason }: { milestoneId: string; targetDate: string; reason: string }) =>
    reviseStageDeadline(milestoneId, targetDate, reason));
