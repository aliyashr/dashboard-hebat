// Pemanggilan /api/onboarding: bergabung ke direktorat dengan PIN (akun Google baru) dan pengaturan PIN (admin).
import { api } from '../lib/api';
import type { MutationResponse } from '../types/common';
import type { Direktorat } from '../types/access';
import type { JoinInput, JoinOptions, JoinPinStatus, JoinResult, VerifyPinResult } from '../types/onboarding';

export async function fetchJoinOptions(): Promise<JoinOptions> {
  const { data } = await api.get('/onboarding/options');
  return data.data;
}

/** Direktorat dikenali dari PIN (PIN unik per direktorat). */
export async function verifyJoinPin(pin: string): Promise<VerifyPinResult> {
  const { data } = await api.post('/onboarding/verify', { pin });
  return data.data;
}

export async function joinDirektorat(input: JoinInput): Promise<JoinResult> {
  const { data } = await api.post<MutationResponse<JoinResult>>('/onboarding/join', input);
  return data.data;
}

export async function fetchJoinPins(): Promise<JoinPinStatus[]> {
  const { data } = await api.get('/onboarding/pins');
  return data.data;
}

export async function setJoinPin(direktorat: Direktorat, pin: string | null): Promise<{ direktorat: Direktorat; pin_active: boolean }> {
  const { data } = await api.put(`/onboarding/pins/${direktorat}`, { pin });
  return data.data;
}
