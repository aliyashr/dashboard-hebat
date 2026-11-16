import { api } from '../lib/api';
import type { MyAccess } from '../types/access';

/** GET /api/me/access */
export async function fetchMyAccess(): Promise<MyAccess> {
  const { data } = await api.get<{ data: MyAccess }>('/me/access');
  return data.data;
}
