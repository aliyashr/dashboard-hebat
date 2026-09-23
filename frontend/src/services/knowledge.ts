import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type { KnowledgeActivity, KnowledgeTopics, MapPoint, Paginated, TopInstitution } from '../types/api';

export interface KnowledgeFilters {
  topik?: string;
  institusi?: string;
  wilayah?: string;
  search?: string;
  output?: string;
}

export async function fetchMapDistribution(filters: KnowledgeFilters = {}): Promise<MapPoint[]> {
  const { data } = await api.get<{ data: MapPoint[] }>('/knowledge/map-distribution', {
    params: cleanParams({ ...filters }),
  });
  return data.data;
}

export async function fetchTopInstitutions(filters: KnowledgeFilters = {}): Promise<TopInstitution[]> {
  const { data } = await api.get<{ data: TopInstitution[] }>('/knowledge/top-institutions', {
    params: cleanParams({ ...filters }),
  });
  return data.data;
}

export async function fetchTopics(filters: KnowledgeFilters = {}): Promise<KnowledgeTopics> {
  const { data } = await api.get<KnowledgeTopics>('/knowledge/topics', { params: cleanParams({ ...filters }) });
  return data;
}

export async function fetchActivities(
  filters: KnowledgeFilters & { page?: number; limit?: number } = {},
): Promise<Paginated<KnowledgeActivity>> {
  const { data } = await api.get<Paginated<KnowledgeActivity>>('/knowledge/activities', {
    params: cleanParams({ ...filters }),
  });
  return data;
}
