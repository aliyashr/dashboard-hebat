// Pemanggilan /api/onboarding: bergabung ke direktorat dengan PIN (akun Google baru) dan pengaturan PIN (admin).
import { api } from '../lib/api';
import type { MutationResponse } from '../types/common';
import type { JoinInput, JoinOptions, JoinPinStatus, JoinResult, JoinTargetCode, VerifyPinResult } from '../types/onboarding';

export async function fetchJoinOptions(): Promise<JoinOptions> {
  const { data } = await api.get('/onboarding/options');
  return data.data;
}

/** Sasaran (direktorat, Setditjen, atau Admin) dikenali dari PIN (PIN unik). */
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

export async function setJoinPin(direktorat: JoinTargetCode, pin: string | null): Promise<{ direktorat: JoinTargetCode; pin_active: boolean }> {
  const { data } = await api.put(`/onboarding/pins/${direktorat}`, { pin });
  return data.data;
}
