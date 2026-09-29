import { useMutation } from '@tanstack/react-query';
import { useInvalidateDashboard } from '../../hooks/useInvalidateDashboard';
import { archiveProposal } from '../../services/admin';

export function useArchiveProposal() {
  const invalidate = useInvalidateDashboard();

  return useMutation({
    mutationFn: archiveProposal,
    onSuccess: invalidate,
  });
}