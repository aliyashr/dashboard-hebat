// Pemanggilan /api/workspace (Jalur A, ARSITEKTUR.md 5.3). Endpoint menjawab 501 sampai Jalur A selesai.
import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type { MutationResponse, UserRef } from '../types/common';
import type {
  AssignInput,
  BoardMilestone,
  MainUnitCard,
  MainUnitTeams,
  MilestoneTaskInput,
  TaskUpdateResult,
  TeamBoard,
  CalendarEvent,
  LinkGroupInput,
  LinkInput,
  Milestone,
  MilestoneInput,
  Task,
  TaskDetail,
  TaskInput,
  TaskListParams,
  TaskListResponse,
  TaskPatch,
  UnitHeader,
  UnitMember,
  WorkLink,
  WorkLinkGroup,
  UpcomingMilestonesResponse,
  WorkLinksResponse,
  WorkspaceUnitsResponse,
} from '../types/workspace';

const base = '/workspace';

export async function fetchUpcomingMilestones(days: 7 | 14 = 14): Promise<UpcomingMilestonesResponse> {
  const { data } = await api.get(`${base}/upcoming-milestones`, { params: { days } });
  return data.data;
}

export async function fetchWorkspaceUnits(search?: string): Promise<WorkspaceUnitsResponse> {
  const { data } = await api.get(`${base}/units`, { params: cleanParams({ search }) });
  return data.data;
}

export async function fetchUnitHeader(unitId: string): Promise<UnitHeader> {
  const { data } = await api.get(`${base}/units/${unitId}`);
  return data.data;
}

export async function fetchUnitMembers(unitId: string): Promise<UnitMember[]> {
  const { data } = await api.get(`${base}/units/${unitId}/members`);
  return data.data;
}

export async function fetchTasks(unitId: string, params: TaskListParams = {}): Promise<TaskListResponse> {
  const { data } = await api.get(`${base}/units/${unitId}/tasks`, { params: cleanParams({ ...params }) });
  return data;
}

export async function createTask(unitId: string, input: TaskInput): Promise<Task> {
  const { data } = await api.post<MutationResponse<Task>>(`${base}/units/${unitId}/tasks`, input);
  return data.data;
}

export async function reorderTasks(unitId: string, taskIds: string[]): Promise<{ updated: number }> {
  const { data } = await api.put(`${base}/units/${unitId}/tasks/order`, { taskIds });
  return data.data;
}

export async function fetchTask(taskId: string): Promise<TaskDetail> {
  const { data } = await api.get(`${base}/tasks/${taskId}`);
  return data.data;
}

export async function updateTask(taskId: string, patch: TaskPatch): Promise<Task> {
  const { data } = await api.patch<MutationResponse<Task>>(`${base}/tasks/${taskId}`, patch);
  return data.data;
}

export async function archiveTask(taskId: string): Promise<{ id: string; archived_at: string }> {
  const { data } = await api.delete(`${base}/tasks/${taskId}`);
  return data.data;
}

export async function fetchMilestones(unitId: string, includeArchived = false): Promise<Milestone[]> {
  const { data } = await api.get(`${base}/units/${unitId}/milestones`, {
    params: cleanParams({ include_archived: includeArchived || undefined }),
  });
  return data.data;
}

export async function createMilestone(unitId: string, input: MilestoneInput): Promise<Milestone> {
  const { data } = await api.post<MutationResponse<Milestone>>(`${base}/units/${unitId}/milestones`, input);
  return data.data;
}

export async function updateMilestone(id: string, patch: Partial<MilestoneInput>): Promise<Milestone> {
  const { data } = await api.patch<MutationResponse<Milestone>>(`${base}/milestones/${id}`, patch);
  return data.data;
}

export async function archiveMilestone(id: string): Promise<{ id: string; archived_at: string }> {
  const { data } = await api.delete(`${base}/milestones/${id}`);
  return data.data;
}

export async function fetchCalendar(
  unitId: string,
  params: { from: string; to: string; pic_user_id?: string },
): Promise<CalendarEvent[]> {
  const { data } = await api.get(`${base}/units/${unitId}/calendar`, { params: cleanParams(params) });
  return data.data;
}

export async function fetchLinks(unitId: string): Promise<WorkLinksResponse> {
  const { data } = await api.get(`${base}/units/${unitId}/links`);
  return data.data;
}

export async function createLinkGroup(unitId: string, input: LinkGroupInput): Promise<WorkLinkGroup> {
  const { data } = await api.post<MutationResponse<WorkLinkGroup>>(`${base}/units/${unitId}/link-groups`, input);
  return data.data;
}

export async function updateLinkGroup(id: string, patch: Partial<LinkGroupInput>): Promise<WorkLinkGroup> {
  const { data } = await api.patch<MutationResponse<WorkLinkGroup>>(`${base}/link-groups/${id}`, patch);
  return data.data;
}

export async function archiveLinkGroup(id: string): Promise<{ id: string }> {
  const { data } = await api.delete(`${base}/link-groups/${id}`);
  return data.data;
}

export async function createLink(unitId: string, input: LinkInput): Promise<WorkLink> {
  const { data } = await api.post<MutationResponse<WorkLink>>(`${base}/units/${unitId}/links`, input);
  return data.data;
}

export async function updateLink(id: string, patch: Partial<LinkInput>): Promise<WorkLink> {
  const { data } = await api.patch<MutationResponse<WorkLink>>(`${base}/links/${id}`, patch);
  return data.data;
}

export async function archiveLink(id: string): Promise<{ id: string }> {
  const { data } = await api.delete(`${base}/links/${id}`);
  return data.data;
}

export async function reorderLinks(unitId: string, linkIds: string[], groupId?: string | null): Promise<{ updated: number }> {
  const { data } = await api.put(`${base}/units/${unitId}/links/order`, { groupId: groupId ?? null, linkIds });
  return data.data;
}

// ---------------------------------------------------------------------------
// Redesign milestone: Ruang Kerja bertingkat, board tim, aksi milestone
// ---------------------------------------------------------------------------

export async function fetchMainUnits(): Promise<MainUnitCard[]> {
  const { data } = await api.get(`${base}/main-units`);
  return data.data;
}

export async function fetchMainUnitTeams(unitId: string): Promise<MainUnitTeams> {
  const { data } = await api.get(`${base}/main-units/${unitId}/teams`);
  return data.data;
}

export async function fetchTeamBoard(unitId: string): Promise<TeamBoard> {
  const { data } = await api.get(`${base}/units/${unitId}/board`);
  return data.data;
}

export async function fetchMilestone(id: string): Promise<BoardMilestone> {
  const { data } = await api.get(`${base}/milestones/${id}`);
  return data.data;
}

export async function createMilestoneTask(milestoneId: string, input: MilestoneTaskInput): Promise<Task & { warnings: string[] }> {
  const { data } = await api.post<MutationResponse<Task & { warnings: string[] }>>(`${base}/milestones/${milestoneId}/tasks`, input);
  return data.data;
}

export async function assignTask(taskId: string, input: AssignInput): Promise<Task> {
  const { data } = await api.post<MutationResponse<Task>>(`${base}/tasks/${taskId}/assign`, input);
  return data.data;
}

export async function completeStage(milestoneId: string): Promise<BoardMilestone> {
  const { data } = await api.post<MutationResponse<BoardMilestone>>(`${base}/milestones/${milestoneId}/complete-stage`);
  return data.data;
}

export async function reviseStageDeadline(milestoneId: string, targetDate: string, reason: string): Promise<BoardMilestone> {
  const { data } = await api.patch<MutationResponse<BoardMilestone>>(`${base}/milestones/${milestoneId}`, { targetDate, reason });
  return data.data;
}

export async function updateTaskWithSync(taskId: string, patch: TaskPatch): Promise<TaskUpdateResult> {
  const { data } = await api.patch<MutationResponse<TaskUpdateResult>>(`${base}/tasks/${taskId}`, patch);
  return data.data;
}

export async function fetchPicOptions(unitId: string): Promise<UserRef[]> {
  const { data } = await api.get(`${base}/units/${unitId}/pic-options`);
  return data.data;
}
