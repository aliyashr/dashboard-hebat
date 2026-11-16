// Pemanggilan /api/me/profile dan /api/me/password (Jalur C, ARSITEKTUR.md 5.5).
import { api } from '../lib/api';
import type { MyProfile } from '../types/org';

export async function fetchMyProfile(): Promise<MyProfile> {
  const { data } = await api.get('/me/profile');
  return data.data;
}

export async function updateMyProfile(patch: { name: string }): Promise<MyProfile> {
  const { data } = await api.patch('/me/profile', patch);
  return data.data;
}

export async function changeMyPassword(currentPassword: string, newPassword: string): Promise<{ ok: true }> {
  const { data } = await api.put('/me/password', { currentPassword, newPassword });
  return data.data;
}
