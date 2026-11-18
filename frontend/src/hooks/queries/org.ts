// Hook TanStack Query /api/org (milik Jalur C).
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addOrgUnitMember,
  createOrgUnit,
  createOrgUser,
  fetchAppInfo,
  fetchAppSettings,
  fetchAuditLogs,
  fetchOrgUnitMembers,
  fetchOrgUnits,
  fetchOrgUsers,
  fetchPermissions,
  moveOrgUnit,
  removeMembership,
  replaceUserPermissions,
  resetOrgUserPassword,
  setOrgUnitActive,
  updateAppSettings,
  updateMembership,
  updateOrgUnit,
  updateOrgUser,
} from '../../services/org';
import type {
  AppSettings,
  AuditLogParams,
  OrgUnitInput,
  OrgUnitPatch,
  OrgUserInput,
  OrgUserPatch,
  PermissionsInput,
} from '../../types/org';
import type { UnitMemberRole } from '../../types/access';

export const orgKeys = {
  all: ['org'] as const,
  units: (includeInactive: boolean) => ['org', 'units', includeInactive] as const,
  members: (unitId: string) => ['org', 'units', unitId, 'members'] as const,
  users: (params: object) => ['org', 'users', params] as const,
  permissions: (params: object) => ['org', 'permissions', params] as const,
  audit: (params: AuditLogParams) => ['org', 'audit', params] as const,
  settings: ['org', 'settings'] as const,
};

// --- Queries ---

export const useOrgUnits = (includeInactive = false) =>
  useQuery({ queryKey: orgKeys.units(includeInactive), queryFn: () => fetchOrgUnits(includeInactive) });

export const useOrgUnitMembers = (unitId?: string) =>
  useQuery({
    queryKey: orgKeys.members(unitId ?? ''),
    queryFn: () => fetchOrgUnitMembers(unitId as string),
    enabled: !!unitId,
  });

export const useOrgUsers = (params: { search?: string; is_active?: boolean; page?: number; limit?: number } = {}) =>
  useQuery({ queryKey: orgKeys.users(params), queryFn: () => fetchOrgUsers(params), placeholderData: keepPreviousData });

export const usePermissionsGrid = (params: { search?: string; page?: number } = {}) =>
  useQuery({
    queryKey: orgKeys.permissions(params),
    queryFn: () => fetchPermissions(params),
    placeholderData: keepPreviousData,
  });

export const useAuditLogs = (params: AuditLogParams = {}) =>
  useQuery({ queryKey: orgKeys.audit(params), queryFn: () => fetchAuditLogs(params), placeholderData: keepPreviousData });

export const useAppSettings = () => useQuery({ queryKey: orgKeys.settings, queryFn: fetchAppSettings });

/** Identitas aplikasi (publik, semua pengguna). Jarang berubah, jadi di-cache lama. */
export const appInfoKey = ['app-info'] as const;
export const useAppInfo = () =>
  useQuery({ queryKey: appInfoKey, queryFn: fetchAppInfo, staleTime: 30 * 60 * 1000, retry: 1 });

/** Muat ulang data Pengaturan + hak akses pengguna (izin bisa berubah). */
export function useInvalidateOrg() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orgKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['me'] }),
    ]);
}

// --- Mutations ---

export function useCreateOrgUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OrgUnitInput) => createOrgUnit(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.all });
    },
  });
}

export function useUpdateOrgUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: OrgUnitPatch }) => updateOrgUnit(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.all });
    },
  });
}

export function useMoveOrgUnit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, parentId, sortOrder }: { id: string; parentId: string; sortOrder?: number }) =>
      moveOrgUnit(id, parentId, sortOrder),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.all });
    },
  });
}

export function useSetOrgUnitActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setOrgUnitActive(id, active),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.all });
    },
  });
}

export function useAddOrgUnitMember() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ unitId, userId, role }: { unitId: string; userId: string; role: UnitMemberRole }) =>
      addOrgUnitMember(unitId, userId, role),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: orgKeys.members(vars.unitId) });
      qc.invalidateQueries({ queryKey: ['org', 'units'] });
    },
  });
}

export function useUpdateMembership() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: UnitMemberRole }) => updateMembership(id, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.all });
    },
  });
}

export function useRemoveMembership() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, force }: { id: string; force?: boolean }) => removeMembership(id, force),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.all });
    },
  });
}

export function useCreateOrgUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OrgUserInput) => createOrgUser(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org', 'users'] });
      qc.invalidateQueries({ queryKey: ['org', 'permissions'] });
    },
  });
}

export function useUpdateOrgUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: OrgUserPatch }) => updateOrgUser(id, patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org', 'users'] });
      qc.invalidateQueries({ queryKey: ['org', 'permissions'] });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useResetOrgUserPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => resetOrgUserPassword(id, password),
  });
}

export function useReplaceUserPermissions() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, input }: { userId: string; input: PermissionsInput }) =>
      replaceUserPermissions(userId, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org', 'permissions'] });
      qc.invalidateQueries({ queryKey: ['org', 'users'] });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useUpdateAppSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: AppSettings) => updateAppSettings(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: orgKeys.settings });
      qc.invalidateQueries({ queryKey: appInfoKey });
    },
  });
}
