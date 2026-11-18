// Hook TanStack Query /api/program-queue (milik Jalur B).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchProgramQueue,
  fetchProgramQueueCountsByProgram,
  fetchProgramQueueSummary,
} from '../../services/programQueue';
import { DIREKTORATS, type Direktorat } from '../../types/access';
import type { Period } from '../../types/common';
import { queryKeys } from '../queries';
import { homeKeys } from './home';

export const programQueueKeys = {
  all: ['program-queue'] as const,
  summary: (period: Period) => ['program-queue', 'summary', period] as const,
  queue: (direktorat: Direktorat, period: Period, programId?: string) =>
    ['program-queue', 'queue', direktorat, period, programId ?? ''] as const,
  byProgram: (programIds: string[]) => ['program-queue', 'by-program', [...programIds].sort().join(',')] as const,
};

const live = { staleTime: 60_000, refetchOnWindowFocus: true } as const;

export const useProgramQueueSummary = (period: Period = 'week', options: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: programQueueKeys.summary(period),
    queryFn: () => fetchProgramQueueSummary(period),
    enabled: options.enabled ?? true,
    ...live,
  });

export const useProgramQueue = (direktorat: Direktorat | undefined, period: Period = 'week', programId?: string) =>
  useQuery({
    queryKey: programQueueKeys.queue(direktorat ?? DIREKTORATS[0], period, programId),
    queryFn: () => fetchProgramQueue(direktorat as Direktorat, { period, program_id: programId }),
    enabled: !!direktorat,
    placeholderData: (previous, previousQuery) => previousQuery?.queryKey[2] === direktorat ? previous : undefined,
    ...live,
  });

export const useProgramQueueCountsByProgram = (programIds: string[]) =>
  useQuery({
    queryKey: programQueueKeys.byProgram(programIds),
    queryFn: () => fetchProgramQueueCountsByProgram(programIds),
    enabled: programIds.length > 0,
    ...live,
  });

/** Panggil setelah aksi update tahap/proposal/pencairan agar antrean dihitung ulang. */
export function useInvalidateProgramQueue() {
  const queryClient = useQueryClient();
  return () => Promise.all([
    queryClient.invalidateQueries({ queryKey: programQueueKeys.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.programs }),
    queryClient.invalidateQueries({ queryKey: queryKeys.proposals }),
    queryClient.invalidateQueries({ queryKey: homeKeys.all }),
  ]);
}
