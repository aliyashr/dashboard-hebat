import { useQueryClient } from '@tanstack/react-query';
import { queryKeys } from './queries';

/** Muat ulang semua data dashboard (program, proposal, knowledge) setelah ada perubahan. */
export function useInvalidateDashboard() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.programs }),
      queryClient.invalidateQueries({ queryKey: queryKeys.proposals }),
      queryClient.invalidateQueries({ queryKey: queryKeys.knowledge }),
    ]);
}
