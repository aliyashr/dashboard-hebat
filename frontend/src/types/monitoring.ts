// Kontrak /api/monitoring (khusus admin, redesign-milestone.md D.5).
import type { Direktorat } from './access';
import type { ISODate, ISODateTime, PageMeta, UserRef } from './common';
import type { MilestoneKind } from './workspace';

export interface MonitoringUnitFilter {
  id: string;
  name: string;
  type: 'DIREKTORAT' | 'SEKRETARIAT';
  direktorat_code: Direktorat | null;
  teams: { id: string; name: string }[];
}

export interface OverdueMilestone {
  id: string;
  kind: MilestoneKind;
  title: string;
  unit: { id: string; name: string } | null;
  teams: { id: string; name: string }[];
  program: { id: string; name: string; direktorat: Direktorat; sumber_dana: string } | null;
  deadline: ISODate | null;
  days_late: number;
  progress: number;
  link: string;
}

export interface ActivityRow {
  id: string;
  action: string;
  summary: string;
  actor: UserRef | null;
  team: { id: string; name: string | null } | null;
  direktorat: string | null;
  program_id: string | null;
  created_at: ISODateTime;
}

export interface MonitoringFilterParams {
  unit_id?: string;
  team_id?: string;
  from?: ISODate;
  to?: ISODate;
  page?: number;
}

export type OverdueResponse = { data: OverdueMilestone[]; meta: { filters: MonitoringUnitFilter[] } };
export type ActivityResponse = { data: ActivityRow[]; meta: PageMeta & { filters: MonitoringUnitFilter[] } };
