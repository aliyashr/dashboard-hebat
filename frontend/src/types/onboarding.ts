// Kontrak /api/onboarding (login Google + PIN direktorat).
import type { Direktorat, UnitType } from './access';

export interface JoinOptions {
  join_required: boolean;
  direktorats: { code: Direktorat; name: string; pin_active: boolean }[];
}

export interface JoinTeam {
  id: string;
  name: string;
  type: UnitType;
}

export interface VerifyPinResult {
  direktorat: Direktorat;
  direktorat_name: string;
  teams: JoinTeam[];
}

export interface JoinInput {
  pin: string;
  unitId: string;
  /** Nama tampilan (opsional, menggantikan nama dari Google). */
  name?: string;
  /** Opsional: tanpa ini direktorat dikenali dari PIN. */
  direktorat?: Direktorat;
}

export interface JoinResult {
  unit_id: string;
  unit_name: string;
  direktorat: Direktorat;
}

export interface JoinPinStatus {
  direktorat: Direktorat;
  unit_id: string;
  name: string;
  pin_active: boolean;
  updated_at: string | null;
}
