import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchProgramDetail,
  fetchProgramStages,
  fetchPrograms,
  fetchProgramSummary,
  type ProgramFilters,
} from '../services/programs';
import {
  fetchProposalDetail,
  fetchProposalFilterOptions,
  fetchProposals,
  fetchProposalSummary,
  type ProposalFilters,
} from '../services/proposals';
import {
  fetchActivities,
  fetchMapDistribution,
  fetchTopics,
  fetchTopInstitutions,
  type KnowledgeFilters,
} from '../services/knowledge';
import { fetchStageMasters } from '../services/admin';

/** Kunci query terpusat, dipakai juga untuk invalidasi setelah mutasi. */
export const queryKeys = {
  programs: ['programs'] as const,
  proposals: ['proposals'] as const,
  knowledge: ['knowledge'] as const,
  stageMasters: ['stage-masters'] as const,
};

export const useProgramSummary = () =>
  useQuery({ queryKey: [...queryKeys.programs, 'summary'], queryFn: fetchProgramSummary });

export const usePrograms = (filters: ProgramFilters = {}) =>
  useQuery({
    queryKey: [...queryKeys.programs, 'list', filters],
    queryFn: () => fetchPrograms(filters),
    placeholderData: keepPreviousData,
  });

export const useProgramDetail = (id?: string | null) =>
  useQuery({
    queryKey: [...queryKeys.programs, 'detail', id],
    queryFn: () => fetchProgramDetail(id as string),
    enabled: !!id,
  });

export const useProgramStages = (id?: string | null) =>
  useQuery({
    queryKey: [...queryKeys.programs, 'stages', id],
    queryFn: () => fetchProgramStages(id as string),
    enabled: !!id,
  });

export const useProposalSummary = (filters: ProposalFilters = {}) =>
  useQuery({
    queryKey: [...queryKeys.proposals, 'summary', filters],
    queryFn: () => fetchProposalSummary(filters),
    placeholderData: keepPreviousData,
  });

export const useProposals = (
  filters: ProposalFilters & { page?: number; limit?: number } = {},
  options: { enabled?: boolean } = {},
) =>
  useQuery({
    queryKey: [...queryKeys.proposals, 'list', filters],
    queryFn: () => fetchProposals(filters),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });

export const useProposalDetail = (id?: string | null) =>
  useQuery({
    queryKey: [...queryKeys.proposals, 'detail', id],
    queryFn: () => fetchProposalDetail(id as string),
    enabled: !!id,
  });

export const useProposalFilterOptions = () =>
  useQuery({
    queryKey: [...queryKeys.proposals, 'filters'],
    queryFn: fetchProposalFilterOptions,
    staleTime: 5 * 60_000,
  });

export const useMapDistribution = (filters: KnowledgeFilters) =>
  useQuery({
    queryKey: [...queryKeys.knowledge, 'map', filters],
    queryFn: () => fetchMapDistribution(filters),
    placeholderData: keepPreviousData,
  });

export const useTopInstitutions = (filters: KnowledgeFilters) =>
  useQuery({
    queryKey: [...queryKeys.knowledge, 'top', filters],
    queryFn: () => fetchTopInstitutions(filters),
    placeholderData: keepPreviousData,
  });

export const useTopics = (filters: KnowledgeFilters) =>
  useQuery({
    queryKey: [...queryKeys.knowledge, 'topics', filters],
    queryFn: () => fetchTopics(filters),
    placeholderData: keepPreviousData,
  });

export const useActivities = (filters: KnowledgeFilters & { page?: number; limit?: number }) =>
  useQuery({
    queryKey: [...queryKeys.knowledge, 'activities', filters],
    queryFn: () => fetchActivities(filters),
    placeholderData: keepPreviousData,
  });

export const useStageMasters = (scope: 'PROGRAM' | 'PROGRAM_APBN' | 'PROPOSAL') =>
  useQuery({
    queryKey: [...queryKeys.stageMasters, scope],
    queryFn: () => fetchStageMasters(scope),
    staleTime: Infinity,
  });
