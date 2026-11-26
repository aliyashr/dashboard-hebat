// Pemanggilan /api/home (Beranda, redesign-milestone.md D.1).
import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type { ActivityFeed, HomeData } from '../types/home';

export async function fetchHome(unitId?: string): Promise<HomeData> {
  const { data } = await api.get('/home', { params: cleanParams({ unit_id: unitId }) });
  return data.data;
}

/** Aktivitas pengguna lain sejak `since`. Tanpa `since` hanya mengembalikan server_time sebagai titik awal. */
export async function fetchActivity(since?: string): Promise<ActivityFeed> {
  const { data } = await api.get('/home/activity', { params: cleanParams({ since }) });
  return data.data;
}
