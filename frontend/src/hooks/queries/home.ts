// Hook TanStack Query /api/home (milik Jalur E).
import { useQuery } from '@tanstack/react-query';
import { fetchHomeActivity, fetchHomeAttention, fetchHomeMyWork, fetchHomeSummary } from '../../services/home';
import type { Period } from '../../types/common';

export const homeKeys = {
  all: ['home'] as const,
  summary: (period: string) => ['home', 'summary', period] as const,
  myWork: (period: Period) => ['home', 'my-work', period] as const,
  attention: ['home', 'attention'] as const,
  activity: (limit: number) => ['home', 'activity', limit] as const,
};

const live = { staleTime: 60_000, refetchOnWindowFocus: true } as const;

export const useHomeSummary = (period: Exclude<Period, 'all'> = 'week') =>
  useQuery({ queryKey: homeKeys.summary(period), queryFn: () => fetchHomeSummary(period), ...live });

export const useHomeMyWork = (period: Period = 'week') =>
  useQuery({ queryKey: homeKeys.myWork(period), queryFn: () => fetchHomeMyWork(period), ...live });

export const useHomeAttention = () => useQuery({ queryKey: homeKeys.attention, queryFn: fetchHomeAttention, ...live });

export const useHomeActivity = (limit = 20) =>
  useQuery({ queryKey: homeKeys.activity(limit), queryFn: () => fetchHomeActivity(limit), ...live });
