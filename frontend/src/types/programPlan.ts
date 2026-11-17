// Kontrak /api/program-plan: Program -> Milestone -> Sub-milestone -> Tugas.
import type { ISODate, ISODateTime, UserRef } from './common';
import type { UnitType } from './access';
import type { WorkTaskStatus } from './workspace';

export type ProgramTaskStatus = WorkTaskStatus;
export type ProgramTaskPriority = 'RENDAH' | 'SEDANG' | 'TINGGI';
export type ProgramTaskField =
  | 'title' | 'description' | 'status' | 'priority' | 'startDate' | 'dueDate' | 'assignedUnitId' | 'picUserId' | 'subMilestoneId';

/** Progres selalu dihitung server dari tugas tidak terarsip. */
export interface PlanProgress {
  total: number;
  done: number;
  late: number;
  percent: number;
}

export interface ProgramTaskDocument {
  id: string;
  file_name: string;
  file_url: string;
  uploaded_by: UserRef | null;
  created_at: ISODateTime;
  can_delete: boolean;
}

export interface ProgramTask {
  id: string;
  sub_milestone_id: string;
  title: string;
  description: string | null;
  status: ProgramTaskStatus;
  priority: ProgramTaskPriority;
  start_date: ISODate | null;
  due_date: ISODate | null;
  is_late: boolean;
  assigned_unit: { id: string; name: string; type: UnitType } | null;
  pic: UserRef | null;
  sort_order: number;
  completed_at: ISODateTime | null;
  documents: ProgramTaskDocument[];
  created_by: UserRef;
  created_at: ISODateTime;
  updated_at: ISODateTime;
  permissions: { can_edit_fields: ProgramTaskField[]; can_delete: boolean; can_add_documents: boolean };
}

export interface ProgramSubMilestone {
  id: string;
  milestone_id: string;
  title: string;
  description: string | null;
  target_date: ISODate | null;
  sort_order: number;
  /** Pengelola program, atau kontributor yang membuat sub-milestone ini. */
  permissions: { can_edit: boolean; can_delete: boolean };
  progress: PlanProgress;
  tasks: ProgramTask[];
}

export interface ProgramMilestone {
  id: string;
  program_id: string;
  title: string;
  description: string | null;
  target_date: ISODate | null;
  sort_order: number;
  progress: PlanProgress;
  sub_milestones: ProgramSubMilestone[];
}

export interface ProgramPlan {
  program: { id: string; name: string; direktorat: string };
  progress: PlanProgress;
  /** can_manage: kelola semua; can_contribute: tambah sub-milestone & tugas untuk diri sendiri (termasuk pengelola). */
  capabilities: { can_manage: boolean; can_contribute: boolean };
  milestones: ProgramMilestone[];
}

export interface PlanAssignees {
  direktorat_unit: { id: string; name: string; members: UserRef[] } | null;
  units: { id: string; name: string; type: UnitType; members: UserRef[] }[];
}

/** Body milestone / sub-milestone (camelCase). */
export interface PlanNodeInput {
  title: string;
  description?: string | null;
  targetDate?: ISODate | null;
}

export interface ProgramTaskInput {
  title: string;
  description?: string | null;
  status?: ProgramTaskStatus;
  priority?: ProgramTaskPriority;
  startDate?: ISODate | null;
  dueDate?: ISODate | null;
  assignedUnitId?: string | null;
  picUserId?: string | null;
}

export type ProgramTaskPatch = Partial<ProgramTaskInput> & { subMilestoneId?: string };

export interface ContributableProgram {
  id: string;
  name: string;
  direktorat: string;
  tahun_anggaran: number;
  can_manage: boolean;
}

export interface MyProgramTask extends ProgramTask {
  program: { id: string; name: string; direktorat: string; can_open: boolean };
  milestone: { id: string; title: string };
  sub_milestone: { id: string; title: string };
}

export interface MyTeamTask {
  id: string;
  title: string;
  status: WorkTaskStatus;
  due_date: ISODate | null;
  is_late: boolean;
  unit: { id: string; name: string } | null;
  is_pic: boolean;
}

export interface MyTasksResponse {
  program_tasks: MyProgramTask[];
  team_tasks: MyTeamTask[];
}
