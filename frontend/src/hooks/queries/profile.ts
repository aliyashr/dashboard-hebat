// Hook TanStack Query /api/me/profile (milik Jalur C).
import { useQuery } from '@tanstack/react-query';
import { fetchMyProfile } from '../../services/profile';

export const profileKeys = {
  me: ['me', 'profile'] as const,
};

export const useMyProfile = () => useQuery({ queryKey: profileKeys.me, queryFn: fetchMyProfile });
