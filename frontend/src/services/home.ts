// Pemanggilan /api/home (Jalur E, ARSITEKTUR.md 5.6). Endpoint menjawab 501 sampai Jalur E selesai.
import { api } from '../lib/api';
import type { Period } from '../types/common';
import type { HomeActivityItem, HomeAttention, HomeMyWork, HomeSummary } from '../types/home';

export async function fetchHomeSummary(period: Exclude<Period, 'all'> = 'week'): Promise<HomeSummary> {
  const { data } = await api.get('/home/summary', { params: { period } });
  return data.data;
}

export async function fetchHomeMyWork(period: Period = 'week'): Promise<HomeMyWork> {
  const { data } = await api.get('/home/my-work', { params: { period } });
  return data.data;
}

export async function fetchHomeAttention(): Promise<HomeAttention> {
  const { data } = await api.get('/home/attention');
  return data.data;
}

export async function fetchHomeActivity(limit = 20): Promise<HomeActivityItem[]> {
  const { data } = await api.get('/home/activity', { params: { limit } });
  return data.data;
}
