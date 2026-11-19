// Pemanggilan /api/home (Beranda, redesign-milestone.md D.1).
import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type { HomeData } from '../types/home';

export async function fetchHome(unitId?: string): Promise<HomeData> {
  const { data } = await api.get('/home', { params: cleanParams({ unit_id: unitId }) });
  return data.data;
}
