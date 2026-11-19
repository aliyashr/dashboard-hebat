// Hook TanStack Query /api/home (Beranda).
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchHome } from '../../services/home';

export const homeKeys = {
  all: ['home'] as const,
  home: (unitId?: string) => ['home', unitId ?? ''] as const,
};

// Beranda tidak memakai realtime: data segar saat fokus kembali ke tab, plus polling ringan 2 menit.
const live = { staleTime: 60_000, refetchOnWindowFocus: true, refetchInterval: 120_000 } as const;

export const useHome = (unitId?: string) =>
  useQuery({ queryKey: homeKeys.home(unitId), queryFn: () => fetchHome(unitId), placeholderData: keepPreviousData, ...live });
