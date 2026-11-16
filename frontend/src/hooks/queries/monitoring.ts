// Hook TanStack Query /api/monitoring (milik Jalur F).
import { useQuery } from '@tanstack/react-query';
import {
  fetchMonitoringAttention,
  fetchMonitoringOverview,
  fetchMonitoringScope,
  fetchMonitoringTeam,
  fetchMonitoringTrend,
} from '../../services/monitoring';
import type { MonitoringAttentionKind, MonitoringParams } from '../../types/monitoring';

export const monitoringKeys = {
  all: ['monitoring'] as const,
  scope: ['monitoring', 'scope'] as const,
  overview: (params: MonitoringParams) => ['monitoring', 'overview', params] as const,
  attention: (kind: MonitoringAttentionKind, params: MonitoringParams) => ['monitoring', 'attention', kind, params] as const,
  team: (unitId: string, month?: string) => ['monitoring', 'team', unitId, month ?? ''] as const,
  trend: (unitId?: string, weeks?: number) => ['monitoring', 'trend', unitId ?? '', weeks ?? 8] as const,
};

const live = { staleTime: 60_000, refetchOnWindowFocus: true } as const;

export const useMonitoringScope = () => useQuery({ queryKey: monitoringKeys.scope, queryFn: fetchMonitoringScope, staleTime: 5 * 60_000 });

export const useMonitoringOverview = (params: MonitoringParams = {}, enabled = true) =>
  useQuery({ queryKey: monitoringKeys.overview(params), queryFn: () => fetchMonitoringOverview(params), enabled, ...live });

export const useMonitoringAttention = (kind: MonitoringAttentionKind | null, params: MonitoringParams = {}) =>
  useQuery({
    queryKey: monitoringKeys.attention(kind ?? 'overdue_stages', params),
    queryFn: () => fetchMonitoringAttention(kind as MonitoringAttentionKind, params),
    enabled: !!kind,
    ...live,
  });

export const useMonitoringTeam = (unitId?: string, month?: string) =>
  useQuery({ queryKey: monitoringKeys.team(unitId ?? '', month), queryFn: () => fetchMonitoringTeam(unitId as string, month), enabled: !!unitId, ...live });

export const useMonitoringTrend = (unitId?: string, weeks = 8, enabled = true) =>
  useQuery({ queryKey: monitoringKeys.trend(unitId, weeks), queryFn: () => fetchMonitoringTrend(unitId, weeks), enabled, ...live });
