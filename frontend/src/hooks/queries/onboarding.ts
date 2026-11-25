// Hook TanStack Query /api/onboarding.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { accessQueryKey } from '../useAccess';
import { fetchJoinOptions, fetchJoinPins, joinDirektorat, setJoinPin, verifyJoinPin } from '../../services/onboarding';
import type { Direktorat } from '../../types/access';
import type { JoinInput } from '../../types/onboarding';

export const onboardingKeys = {
  options: ['onboarding', 'options'] as const,
  pins: ['onboarding', 'pins'] as const,
};

export function useJoinOptions(enabled = true) {
  return useQuery({ queryKey: onboardingKeys.options, queryFn: fetchJoinOptions, enabled, staleTime: 0 });
}

export function useVerifyJoinPin() {
  return useMutation({ mutationFn: ({ direktorat, pin }: { direktorat: Direktorat; pin: string }) => verifyJoinPin(direktorat, pin) });
}

export function useJoinDirektorat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: JoinInput) => joinDirektorat(input),
    onSuccess: async () => {
      // Hak akses berubah total setelah bergabung: muat ulang semua data.
      await queryClient.invalidateQueries({ queryKey: accessQueryKey });
      await queryClient.invalidateQueries();
    },
  });
}

export function useJoinPins() {
  return useQuery({ queryKey: onboardingKeys.pins, queryFn: fetchJoinPins });
}

export function useSetJoinPin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ direktorat, pin }: { direktorat: Direktorat; pin: string | null }) => setJoinPin(direktorat, pin),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: onboardingKeys.pins }),
  });
}
