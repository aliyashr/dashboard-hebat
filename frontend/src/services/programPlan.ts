// Pemanggilan /api/program-plan (rencana kerja program).
import { api } from '../lib/api';
import type { MutationResponse } from '../types/common';
import type {
  ContributableProgram,
  MyTasksResponse,
  PlanAssignees,
  PlanNodeInput,
  ProgramMilestone,
  ProgramPlan,
  ProgramSubMilestone,
  ProgramTask,
  ProgramTaskDocument,
  ProgramTaskInput,
  ProgramTaskPatch,
} from '../types/programPlan';

const base = '/program-plan';
type Archived = { id: string; archived_at: string };

export async function fetchProgramPlan(programId: string): Promise<ProgramPlan> {
  const { data } = await api.get(`${base}/programs/${programId}`);
  return data.data;
}

export async function fetchPlanAssignees(programId: string): Promise<PlanAssignees> {
  const { data } = await api.get(`${base}/programs/${programId}/assignees`);
  return data.data;
}

export async function fetchMyTasks(includeDone = false): Promise<MyTasksResponse> {
  const { data } = await api.get(`${base}/my-tasks`, { params: includeDone ? { include_done: 'true' } : {} });
  return data.data;
}

export async function fetchContributablePrograms(): Promise<ContributableProgram[]> {
  const { data } = await api.get(`${base}/contributable-programs`);
  return data.data;
}

export async function createPlanMilestone(programId: string, input: PlanNodeInput): Promise<ProgramMilestone> {
  const { data } = await api.post<MutationResponse<ProgramMilestone>>(`${base}/programs/${programId}/milestones`, input);
  return data.data;
}

export async function updatePlanMilestone(id: string, patch: Partial<PlanNodeInput>): Promise<ProgramMilestone> {
  const { data } = await api.patch<MutationResponse<ProgramMilestone>>(`${base}/milestones/${id}`, patch);
  return data.data;
}

export async function archivePlanMilestone(id: string): Promise<Archived> {
  const { data } = await api.delete(`${base}/milestones/${id}`);
  return data.data;
}

export async function createSubMilestone(milestoneId: string, input: PlanNodeInput): Promise<ProgramSubMilestone> {
  const { data } = await api.post<MutationResponse<ProgramSubMilestone>>(`${base}/milestones/${milestoneId}/sub-milestones`, input);
  return data.data;
}

export async function updateSubMilestone(id: string, patch: Partial<PlanNodeInput>): Promise<ProgramSubMilestone> {
  const { data } = await api.patch<MutationResponse<ProgramSubMilestone>>(`${base}/sub-milestones/${id}`, patch);
  return data.data;
}

export async function archiveSubMilestone(id: string): Promise<Archived> {
  const { data } = await api.delete(`${base}/sub-milestones/${id}`);
  return data.data;
}

export async function createProgramTask(subMilestoneId: string, input: ProgramTaskInput): Promise<ProgramTask> {
  const { data } = await api.post<MutationResponse<ProgramTask>>(`${base}/sub-milestones/${subMilestoneId}/tasks`, input);
  return data.data;
}

export async function updateProgramTask(id: string, patch: ProgramTaskPatch): Promise<ProgramTask> {
  const { data } = await api.patch<MutationResponse<ProgramTask>>(`${base}/tasks/${id}`, patch);
  return data.data;
}

export async function archiveProgramTask(id: string): Promise<Archived> {
  const { data } = await api.delete(`${base}/tasks/${id}`);
  return data.data;
}

export async function uploadTaskDocument(taskId: string, file: File): Promise<ProgramTaskDocument> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post<MutationResponse<ProgramTaskDocument>>(`${base}/tasks/${taskId}/documents`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data;
}

export async function archiveTaskDocument(id: string): Promise<Archived> {
  const { data } = await api.delete(`${base}/task-documents/${id}`);
  return data.data;
}
