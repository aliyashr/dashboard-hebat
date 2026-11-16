import { useMutation } from '@tanstack/react-query';
import { archiveProgram } from '../../../services/admin';
import { useInvalidateDashboard } from '../../../hooks/useInvalidateDashboard';

export function useArchiveProgram() {
  const invalidate = useInvalidateDashboard();

  return useMutation({
    mutationFn: archiveProgram,
    onSuccess: invalidate,
  });
}
