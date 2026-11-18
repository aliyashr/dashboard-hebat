// Hook TanStack Query /api/program-plan (rencana kerja program).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '../queries';
import { homeKeys } from './home';
import {
  archivePlanMilestone,
  archiveProgramTask,
  archiveSubMilestone,
  archiveTaskDocument,
  createPlanMilestone,
  createProgramTask,
  createSubMilestone,
  fetchContributablePrograms,
  fetchMyTasks,
  fetchPlanAssignees,
  fetchProgramPlan,
  updatePlanMilestone,
  updateProgramTask,
  updateSubMilestone,
  uploadTaskDocument,
} from '../../services/programPlan';
import type { PlanNodeInput, ProgramTaskInput, ProgramTaskPatch } from '../../types/programPlan';

export const programPlanKeys = {
  all: ['program-plan'] as const,
  plan: (programId: string) => ['program-plan', 'program', programId] as const,
  assignees: (programId: string) => ['program-plan', 'program', programId, 'assignees'] as const,
  myTasks: (includeDone: boolean) => ['program-plan', 'my-tasks', includeDone] as const,
  contributable: ['program-plan', 'contributable-programs'] as const,
};

const live = { staleTime: 30_000, refetchOnWindowFocus: true } as const;

export const useProgramPlan = (programId?: string) =>
  useQuery({ queryKey: programPlanKeys.plan(programId ?? ''), queryFn: () => fetchProgramPlan(programId as string), enabled: !!programId, ...live });

export const usePlanAssignees = (programId?: string, enabled = true) =>
  useQuery({ queryKey: programPlanKeys.assignees(programId ?? ''), queryFn: () => fetchPlanAssignees(programId as string), enabled: !!programId && enabled, staleTime: 5 * 60_000 });

export const useMyTasks = (includeDone = false) =>
  useQuery({ queryKey: programPlanKeys.myTasks(includeDone), queryFn: () => fetchMyTasks(includeDone), ...live });

export const useContributablePrograms = (enabled = true) =>
  useQuery({ queryKey: programPlanKeys.contributable, queryFn: fetchContributablePrograms, enabled, staleTime: 5 * 60_000 });

/** Setiap mutasi menyegarkan pohon rencana, Tugas Saya, Beranda (tugas program ikut dihitung), dan riwayat program. */
function usePlanMutation<TData, TVariables>(mutationFn: (variables: TVariables) => Promise<TData>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all([
      queryClient.invalidateQueries({ queryKey: programPlanKeys.all }),
      queryClient.invalidateQueries({ queryKey: [...queryKeys.programs, 'history'] }),
      queryClient.invalidateQueries({ queryKey: homeKeys.all }),
    ]),
  });
}

export const useCreatePlanMilestone = () =>
  usePlanMutation(({ programId, input }: { programId: string; input: PlanNodeInput }) => createPlanMilestone(programId, input));
export const useUpdatePlanMilestone = () =>
  usePlanMutation(({ id, patch }: { id: string; patch: Partial<PlanNodeInput> }) => updatePlanMilestone(id, patch));
export const useArchivePlanMilestone = () => usePlanMutation((id: string) => archivePlanMilestone(id));

export const useCreateSubMilestone = () =>
  usePlanMutation(({ milestoneId, input }: { milestoneId: string; input: PlanNodeInput }) => createSubMilestone(milestoneId, input));
export const useUpdateSubMilestone = () =>
  usePlanMutation(({ id, patch }: { id: string; patch: Partial<PlanNodeInput> }) => updateSubMilestone(id, patch));
export const useArchiveSubMilestone = () => usePlanMutation((id: string) => archiveSubMilestone(id));

export const useCreateProgramTask = () =>
  usePlanMutation(({ subMilestoneId, input }: { subMilestoneId: string; input: ProgramTaskInput }) => createProgramTask(subMilestoneId, input));
export const useUpdateProgramTask = () =>
  usePlanMutation(({ id, patch }: { id: string; patch: ProgramTaskPatch }) => updateProgramTask(id, patch));
export const useArchiveProgramTask = () => usePlanMutation((id: string) => archiveProgramTask(id));

export const useUploadTaskDocument = () =>
  usePlanMutation(({ taskId, file }: { taskId: string; file: File }) => uploadTaskDocument(taskId, file));
export const useArchiveTaskDocument = () => usePlanMutation((id: string) => archiveTaskDocument(id));
