import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type {
  Paginated,
  ProposalDetail,
  ProposalFilterOptions,
  ProposalListItem,
  ProposalSummary,
} from '../types/api';

export interface ProposalFilters {
  search?: string;
  program_id?: string;
  direktorat?: string;
  sumber_dana?: string;
  institusi?: string;
  output?: string;
  tahun?: string | number;
}

export async function fetchProposalSummary(filters: ProposalFilters = {}): Promise<ProposalSummary> {
  const { data } = await api.get<ProposalSummary>('/proposals/summary', { params: cleanParams({ ...filters }) });
  return data;
}

export async function fetchProposals(
  filters: ProposalFilters & { page?: number; limit?: number } = {},
): Promise<Paginated<ProposalListItem>> {
  const { data } = await api.get<Paginated<ProposalListItem>>('/proposals', { params: cleanParams({ ...filters }) });
  return data;
}

export async function fetchProposalDetail(id: string): Promise<ProposalDetail> {
  const { data } = await api.get<ProposalDetail>(`/proposals/${id}/detail`);
  return data;
}

export async function fetchProposalFilterOptions(): Promise<ProposalFilterOptions> {
  const { data } = await api.get<ProposalFilterOptions>('/proposals/filters');
  return data;
}
