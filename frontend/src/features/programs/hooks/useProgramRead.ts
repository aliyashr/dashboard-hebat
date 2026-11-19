import { useQuery } from '@tanstack/react-query';
import { fetchProgramDocuments, fetchProgramHistory } from '../../../services/programs';
import { queryKeys } from '../../../hooks/queries';

export const useProgramDocuments = (id: string, enabled = true) => useQuery({
  queryKey: [...queryKeys.programs, 'documents', id], queryFn: () => fetchProgramDocuments(id), enabled: !!id && enabled,
});

export const useProgramHistory = (id: string, enabled = true) => useQuery({
  queryKey: [...queryKeys.programs, 'history', id], queryFn: () => fetchProgramHistory(id), enabled: !!id && enabled,
});
