import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { isAxiosError } from 'axios';
import { fetchProgramDocuments, fetchProgramHistory } from '../../../services/programs';
import { fetchProgramQueueCountsByProgram } from '../../../services/programQueue';
import { queryKeys } from '../../../hooks/queries';
import { programQueueKeys } from '../../../hooks/queries/programQueue';
import type { ProgramQueueCountsByProgram } from '../../../types/programQueue';

export const useProgramDocuments = (id: string, enabled = true) => useQuery({
  queryKey: [...queryKeys.programs, 'documents', id], queryFn: () => fetchProgramDocuments(id), enabled: !!id && enabled,
});

export const useProgramHistory = (id: string, enabled = true) => useQuery({
  queryKey: [...queryKeys.programs, 'history', id], queryFn: () => fetchProgramHistory(id), enabled: !!id && enabled,
});

/** Jalur B dapat digabung kemudian; 501/404 berarti angka belum tersedia, bukan nol. */
export function useProgramQueueIndicators(ids: string[]) {
  return useQuery({
    queryKey: programQueueKeys.byProgram(ids),
    queryFn: async () => {
      try {
        const chunks = Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) => ids.slice(index * 100, index * 100 + 100));
        const parts = await Promise.all(chunks.map(fetchProgramQueueCountsByProgram));
        return Object.assign({} as ProgramQueueCountsByProgram, ...parts);
      }
      catch (error) {
        if (isAxiosError(error) && [404, 501].includes(error.response?.status ?? 0)) return null;
        throw error;
      }
    },
    enabled: ids.length > 0,
    staleTime: 60000,
    retry: false,
    refetchOnWindowFocus: true,
  });
}

/** Form bersama menginvalidasi program/proposal; indikator B ikut diperbarui di halaman D. */
export function useRefreshProgramIndicators() {
  const client = useQueryClient();
  useEffect(() => client.getMutationCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'success') {
      void client.invalidateQueries({ queryKey: programQueueKeys.all });
    }
  }), [client]);
}
