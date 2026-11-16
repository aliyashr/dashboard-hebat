// Kontrak /api/monitoring (Jalur F, ARSITEKTUR.md 5.7).
import type { MonitoringLevel, UnitType } from './access';
import type { ISODate, UserRef } from './common';
import type { Milestone } from './workspace';
import type { Task } from './workspace';
import type { StageItem, PencairanActionItem } from './programQueue';

export interface MonitoringUnitRef {
  id: string;
  name: string;
  type: UnitType;
}

export interface MonitoringScope {
  level: MonitoringLevel | null;
  root_units: MonitoringUnitRef[];
  selectable: { DITJEN: boolean; DIREKTORAT: MonitoringUnitRef[]; TIM: MonitoringUnitRef[] };
}

export interface MonitoringRow {
  unit_id: string;
  name: string;
  type: UnitType;
  task_progress: { total: number; done: number; percent: number };
  late_tasks: number;
  holds_programs: boolean;
  programs_active: number | null;
  overdue_stages: number | null;
  serapan_percent: number | null;
  can_drill: boolean;
}

export interface MonitoringOverview {
  unit: MonitoringUnitRef;
  breadcrumb: MonitoringUnitRef[];
  level: MonitoringLevel;
  attention: { overdue_stages: number; late_tasks: number; late_milestones: number; returned_pencairan: number };
  rows: MonitoringRow[];
}

export type MonitoringAttentionKind = 'overdue_stages' | 'late_tasks' | 'late_milestones' | 'returned_pencairan';

export type MonitoringAttentionItem = (StageItem & { days_late: number })
  | Pick<Task, 'id' | 'unit_id' | 'title' | 'status' | 'pic' | 'due_date' | 'is_late'>
  | Milestone
  | (PencairanActionItem['proposals'][number] & Pick<PencairanActionItem, 'program_id' | 'program_name' | 'tahap'>);

export interface MonitoringTeam {
  by_pic: { user: UserRef; total: number; done: number; late: number; state: 'ON_TRACK' | 'LATE' }[];
  milestones: Milestone[];
}

export interface MonitoringTrendPoint {
  week_start: ISODate;
  done: number;
  late: number;
}

export interface MonitoringParams {
  unit_id?: string;
  /** "YYYY-MM" */
  month?: string;
}
