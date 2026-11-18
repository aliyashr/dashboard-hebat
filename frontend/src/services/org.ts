// Pemanggilan /api/org (Jalur C, ARSITEKTUR.md 5.5). Hanya admin sistem. Endpoint menjawab 501 sampai Jalur C selesai.
import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type { ListResponse, MutationResponse } from '../types/common';
import type { UnitMemberRole } from '../types/access';
import type {
  AppInfo,
  AppSettings,
  AuditLogItem,
  AuditLogParams,
  OrgMember,
  OrgUnitInput,
  OrgUnitNode,
  OrgUnitPatch,
  OrgUser,
  OrgUserInput,
  OrgUserPatch,
  PermissionGrant,
  PermissionsInput,
  UserPermissionsRow,
} from '../types/org';

export async function fetchOrgUnits(includeInactive = false): Promise<OrgUnitNode[]> {
  const { data } = await api.get('/org/units', { params: cleanParams({ include_inactive: includeInactive || undefined }) });
  return data.data;
}

export async function createOrgUnit(input: OrgUnitInput): Promise<OrgUnitNode> {
  const { data } = await api.post<MutationResponse<OrgUnitNode>>('/org/units', input);
  return data.data;
}

export async function updateOrgUnit(id: string, patch: OrgUnitPatch): Promise<OrgUnitNode> {
  const { data } = await api.patch<MutationResponse<OrgUnitNode>>(`/org/units/${id}`, patch);
  return data.data;
}

export async function moveOrgUnit(id: string, parentId: string, sortOrder?: number): Promise<OrgUnitNode> {
  const { data } = await api.put<MutationResponse<OrgUnitNode>>(`/org/units/${id}/move`, { parentId, sortOrder });
  return data.data;
}

export async function setOrgUnitActive(id: string, active: boolean): Promise<OrgUnitNode> {
  const { data } = await api.post<MutationResponse<OrgUnitNode>>(`/org/units/${id}/${active ? 'activate' : 'deactivate'}`);
  return data.data;
}

export async function fetchOrgUnitMembers(id: string): Promise<OrgMember[]> {
  const { data } = await api.get(`/org/units/${id}/members`);
  return data.data;
}

export async function addOrgUnitMember(id: string, userId: string, role: UnitMemberRole) {
  const { data } = await api.post(`/org/units/${id}/members`, { userId, role });
  return data.data;
}

export async function updateMembership(id: string, role: UnitMemberRole) {
  const { data } = await api.patch(`/org/memberships/${id}`, { role });
  return data.data;
}

export async function removeMembership(id: string, force = false): Promise<{ id: string }> {
  const { data } = await api.delete(`/org/memberships/${id}`, { params: cleanParams({ force: force || undefined }) });
  return data.data;
}

export async function fetchOrgUsers(params: { search?: string; is_active?: boolean; page?: number; limit?: number } = {}): Promise<ListResponse<OrgUser>> {
  const { data } = await api.get('/org/users', { params: cleanParams({ ...params }) });
  return data;
}

export async function createOrgUser(input: OrgUserInput): Promise<OrgUser> {
  const { data } = await api.post<MutationResponse<OrgUser>>('/org/users', input);
  return data.data;
}

export async function updateOrgUser(id: string, patch: OrgUserPatch): Promise<OrgUser> {
  const { data } = await api.patch<MutationResponse<OrgUser>>(`/org/users/${id}`, patch);
  return data.data;
}

export async function resetOrgUserPassword(id: string, password: string): Promise<{ id: string }> {
  const { data } = await api.post(`/org/users/${id}/reset-password`, { password });
  return data.data;
}

export async function fetchPermissions(params: { search?: string; page?: number } = {}): Promise<ListResponse<UserPermissionsRow>> {
  const { data } = await api.get('/org/permissions', { params: cleanParams({ ...params }) });
  return data;
}

export async function replaceUserPermissions(userId: string, input: PermissionsInput): Promise<PermissionGrant[]> {
  const { data } = await api.put(`/org/users/${userId}/permissions`, input);
  return data.data;
}

export async function fetchAuditLogs(params: AuditLogParams = {}): Promise<ListResponse<AuditLogItem>> {
  const { data } = await api.get('/org/audit-logs', { params: cleanParams({ ...params }) });
  return data;
}

/** Publik (tanpa login): identitas aplikasi untuk judul tab dan footer. */
export async function fetchAppInfo(): Promise<AppInfo> {
  const { data } = await api.get('/app-info');
  return data.data;
}

export async function fetchAppSettings(): Promise<AppSettings> {
  const { data } = await api.get('/org/settings');
  return data.data;
}

export async function updateAppSettings(patch: AppSettings): Promise<AppSettings> {
  const { data } = await api.put('/org/settings', patch);
  return data.data;
}
