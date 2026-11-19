// Hook TanStack Query /api/monitoring (khusus admin).
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchActivity, fetchOverdueMilestones } from '../../services/monitoring';
import type { MonitoringFilterParams } from '../../types/monitoring';

export const monitoringKeys = {
  all: ['monitoring'] as const,
  overdue: (params: MonitoringFilterParams) => ['monitoring', 'overdue', params] as const,
  activity: (params: MonitoringFilterParams) => ['monitoring', 'activity', params] as const,
};

const live = { staleTime: 60_000, refetchOnWindowFocus: true } as const;

export const useOverdueMilestones = (params: MonitoringFilterParams) =>
  useQuery({ queryKey: monitoringKeys.overdue(params), queryFn: () => fetchOverdueMilestones(params), placeholderData: keepPreviousData, ...live });

export const useActivity = (params: MonitoringFilterParams) =>
  useQuery({ queryKey: monitoringKeys.activity(params), queryFn: () => fetchActivity(params), placeholderData: keepPreviousData, ...live });
