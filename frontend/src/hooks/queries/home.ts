// Hook TanStack Query /api/home (milik Jalur E).
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchHomeActivity, fetchHomeAttention, fetchHomeMyWork, fetchHomeSummary } from '../../services/home';
import type { Period } from '../../types/common';

export const homeKeys = {
  all: ['home'] as const,
  summary: (period: string) => ['home', 'summary', period] as const,
  myWork: (period: Period) => ['home', 'my-work', period] as const,
  attention: ['home', 'attention'] as const,
  activity: (limit: number) => ['home', 'activity', limit] as const,
};

// Beranda tidak memakai realtime: data segar saat fokus kembali ke tab, plus polling ringan 2 menit.
const live = { staleTime: 60_000, refetchOnWindowFocus: true, refetchInterval: 120_000 } as const;

export const useHomeSummary = (period: Exclude<Period, 'all'> = 'week') =>
  useQuery({ queryKey: homeKeys.summary(period), queryFn: () => fetchHomeSummary(period), placeholderData: keepPreviousData, ...live });

export const useHomeMyWork = (period: Period = 'week') =>
  useQuery({ queryKey: homeKeys.myWork(period), queryFn: () => fetchHomeMyWork(period), placeholderData: keepPreviousData, ...live });

/** `enabled` false bila kartu perhatian tidak ditampilkan (mis. pengguna punya antrean Update Program sendiri). */
export const useHomeAttention = (enabled = true) =>
  useQuery({ queryKey: homeKeys.attention, queryFn: fetchHomeAttention, enabled, ...live });

export const useHomeActivity = (limit = 20) =>
  useQuery({ queryKey: homeKeys.activity(limit), queryFn: () => fetchHomeActivity(limit), ...live });
