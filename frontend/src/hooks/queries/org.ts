// Hook TanStack Query /api/org (milik Jalur C). Mutasi ditambahkan Jalur C di file ini.
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchAppSettings,
  fetchAuditLogs,
  fetchOrgUnitMembers,
  fetchOrgUnits,
  fetchOrgUsers,
  fetchPermissions,
} from '../../services/org';
import type { AuditLogParams } from '../../types/org';

export const orgKeys = {
  all: ['org'] as const,
  units: (includeInactive: boolean) => ['org', 'units', includeInactive] as const,
  members: (unitId: string) => ['org', 'units', unitId, 'members'] as const,
  users: (params: object) => ['org', 'users', params] as const,
  permissions: (params: object) => ['org', 'permissions', params] as const,
  audit: (params: AuditLogParams) => ['org', 'audit', params] as const,
  settings: ['org', 'settings'] as const,
};

export const useOrgUnits = (includeInactive = false) =>
  useQuery({ queryKey: orgKeys.units(includeInactive), queryFn: () => fetchOrgUnits(includeInactive) });

export const useOrgUnitMembers = (unitId?: string) =>
  useQuery({ queryKey: orgKeys.members(unitId ?? ''), queryFn: () => fetchOrgUnitMembers(unitId as string), enabled: !!unitId });

export const useOrgUsers = (params: { search?: string; is_active?: boolean; page?: number; limit?: number } = {}) =>
  useQuery({ queryKey: orgKeys.users(params), queryFn: () => fetchOrgUsers(params), placeholderData: keepPreviousData });

export const usePermissionsGrid = (params: { search?: string; page?: number } = {}) =>
  useQuery({ queryKey: orgKeys.permissions(params), queryFn: () => fetchPermissions(params), placeholderData: keepPreviousData });

export const useAuditLogs = (params: AuditLogParams = {}) =>
  useQuery({ queryKey: orgKeys.audit(params), queryFn: () => fetchAuditLogs(params), placeholderData: keepPreviousData });

export const useAppSettings = () => useQuery({ queryKey: orgKeys.settings, queryFn: fetchAppSettings });

/** Muat ulang data Pengaturan + hak akses pengguna (izin bisa berubah). */
export function useInvalidateOrg() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: orgKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['me'] }),
    ]);
}
