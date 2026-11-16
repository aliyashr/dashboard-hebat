import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from './queries';
import { homeKeys } from './queries/home';

/** Muat ulang semua data dashboard (program, proposal, knowledge, Beranda) setelah ada perubahan. */
export function useInvalidateDashboard() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.programs }),
      queryClient.invalidateQueries({ queryKey: queryKeys.proposals }),
      queryClient.invalidateQueries({ queryKey: queryKeys.knowledge }),
      queryClient.invalidateQueries({ queryKey: homeKeys.all }),
    ]);
}
