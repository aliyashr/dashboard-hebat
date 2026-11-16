// Hook TanStack Query /api/me/profile dan /api/me/password (milik Jalur C).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { changeMyPassword, fetchMyProfile, updateMyProfile } from '../../services/profile';

export const profileKeys = {
  me: ['me', 'profile'] as const,
};

export const useMyProfile = () =>
  useQuery({
    queryKey: profileKeys.me,
    queryFn: fetchMyProfile,
  });

export function useUpdateMyProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: { name: string }) => updateMyProfile(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: profileKeys.me });
      qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useChangeMyPassword() {
  return useMutation({
    mutationFn: ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) =>
      changeMyPassword(currentPassword, newPassword),
  });
}
