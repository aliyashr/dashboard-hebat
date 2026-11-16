import { useQuery } from '@tanstack/react-query';
import { fetchProposals } from '../../../services/proposals';
import { programQueueKeys } from '../../../hooks/queries/programQueue';
import type { ProposalListItem } from '../../../types/api';

/** Muat detail dari sumber proposal lama, termasuk kelompok di atas 100 baris. */
export function useQueueProposals(programId: string, proposalIds: string[]) {
  return useQuery({
    queryKey: [...programQueueKeys.all, 'proposal-details', programId, [...proposalIds].sort().join(',')],
    queryFn: async () => {
      const ids = new Set(proposalIds);
      const found: ProposalListItem[] = [];
      let page = 1;
      let pages = 1;
      do {
        const result = await fetchProposals({ program_id: programId, page, limit: 100 });
        found.push(...result.data.filter((proposal) => ids.has(proposal.id)));
        pages = result.meta.total_pages;
        page += 1;
      } while (page <= pages && found.length < ids.size);
      return found;
    },
    enabled: proposalIds.length > 0,
    staleTime: 0,
  });
}
