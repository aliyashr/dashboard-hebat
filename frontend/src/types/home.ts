// Kontrak /api/home (Jalur E, ARSITEKTUR.md 5.6).
import type { Direktorat } from './access';
import type { ISODate, ISODateTime, UserRef } from './common';
import type { StatusPencairan } from './api';
import type { StageItem } from './programQueue';
import type { Task } from './workspace';

export interface HomeSummary {
  greeting: { name: string; date: ISODate; memberships_label: string };
  task_stats: { active: number; done: number; late: number; due_3_days: number };
}

export interface HomeProgramUpdate {
  kind: 'STAGE_OVERDUE' | 'STAGE_DUE';
  program_id: string;
  program_name: string;
  schedule_id: string;
  stage_name: string;
  direktorat: Direktorat;
  date: ISODate;
  days_late: number;
}

export interface HomeMyWork {
  team_tasks: (Task & { unit_name: string })[];
  program_updates: HomeProgramUpdate[];
}

export interface HomeAttention {
  overdue_stages: (StageItem & { days_late?: number })[];
  proposals_need_update: { program_id: string; program_name: string; stage_name: string; proposal_count: number }[];
  pencairan: { program_id: string; program_name: string; status: StatusPencairan; count: number }[];
}

export interface HomeActivityItem {
  id: string;
  actor: UserRef | null;
  summary: string;
  entity_type: string;
  entity_id: string;
  link: string | null;
  created_at: ISODateTime;
}
