// Kontrak /api/onboarding (login Google + PIN direktorat).
import type { Direktorat, UnitType } from './access';

/** Sasaran PIN: tiga direktorat, Setditjen, atau Admin (menjadi Administrator). */
export type JoinTargetCode = Direktorat | 'SETDITJEN' | 'ADMIN';

export interface JoinOptions {
  join_required: boolean;
  direktorats: { code: JoinTargetCode; name: string; pin_active: boolean }[];
}

export interface JoinTeam {
  id: string;
  name: string;
  type: UnitType;
}

export interface VerifyPinResult {
  direktorat: JoinTargetCode;
  direktorat_name: string;
  /** ADMIN = bergabung sebagai Administrator (tanpa tim); TEAM = pilih tim. */
  kind: 'ADMIN' | 'TEAM';
  teams: JoinTeam[];
}

export interface JoinInput {
  pin: string;
  /** Wajib kecuali PIN Admin. */
  unitId?: string;
  /** Nama tampilan (opsional, menggantikan nama dari Google). */
  name?: string;
  /** Opsional: tanpa ini sasaran dikenali dari PIN. */
  direktorat?: JoinTargetCode;
}

export interface JoinResult {
  unit_id: string | null;
  unit_name: string;
  direktorat: JoinTargetCode;
}

export interface JoinPinStatus {
  direktorat: JoinTargetCode;
  unit_id: string;
  name: string;
  pin_active: boolean;
  updated_at: string | null;
}
