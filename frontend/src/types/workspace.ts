// Kontrak /api/workspace (ARSITEKTUR.md 5.3; redesign milestone: docs/risbang-workspace/redesign-milestone.md).
import type { ISODate, ISODateTime, PageMeta, Period, UserRef } from './common';
import type { Direktorat, UnitMemberRole, UnitType } from './access';

export type WorkTaskStatus = 'BELUM_MULAI' | 'BERJALAN' | 'SELESAI';
export type EditPolicy = 'KOORDINATOR' | 'SEMUA_ANGGOTA';
export type LinkPlatform = 'GOOGLE_DOCS' | 'GOOGLE_SHEETS' | 'GOOGLE_SLIDES' | 'GOOGLE_DRIVE' | 'GOOGLE_FORMS' | 'CANVA' | 'LAINNYA';

export interface UnitProgress {
  total: number;
  done: number;
  percent: number;
  late: number;
}

export interface UnitCard {
  id: string;
  name: string;
  code: string;
  type: UnitType;
  parent_name: string | null;
  my_role: UnitMemberRole | null;
  access: 'EDIT' | 'READ';
  progress: UnitProgress;
  /** Grup organisasi terdekat (direktorat/sekretariat); hanya diisi oleh GET /workspace/units. */
  group?: { id: string; name: string; type: UnitType } | null;
}

/** Ringkasan milestone dengan target mendatang (GET /workspace/upcoming-milestones). */
export interface UpcomingMilestone {
  id: string;
  title: string;
  target_date: ISODate;
  /** 0 = hari ini. */
  days_left: number;
  progress: { total: number; done: number; percent: number };
  is_complete: boolean;
}

/** GET /workspace/upcoming-milestones?days=7|14 */
export interface UpcomingMilestonesResponse {
  days: 7 | 14;
  start: ISODate;
  end: ISODate;
  total: number;
  teams: { unit: { id: string; name: string }; mine: boolean; milestones: UpcomingMilestone[] }[];
}

export interface WorkspaceUnitsResponse {
  my_teams: UnitCard[];
  groups: { unit_id: string; name: string; type: UnitType; teams: UnitCard[] }[];
}

export interface UnitHeader extends UnitCard {
  path: { id: string; name: string }[];
  coordinators: UserRef[];
  /** Unit anak aktif yang bisa dipilih sebagai subdivisi tugas (Tahap 3). */
  subdivisions: { id: string; name: string }[];
  member_count: number;
  capabilities: {
    can_create_task: boolean;
    can_manage_milestones: boolean;
    can_manage_links: boolean;
    can_reorder: boolean;
  };
}

export interface UnitMember extends UserRef {
  role: UnitMemberRole;
}

export type TaskEditableField = 'title' | 'description' | 'picUserId' | 'supporterUserIds' | 'dueDate' | 'milestoneId' | 'subdivisionId' | 'status';

export type MilestoneKind = 'TAHAP_PROGRAM' | 'TAHAP_PROPOSAL' | 'CUSTOM';

export interface Task {
  id: string;
  /** null = "belum ada tim" (to-do milestone program yang belum diambil). */
  unit_id: string | null;
  unit: { id: string; name: string } | null;
  title: string;
  description: string | null;
  status: WorkTaskStatus;
  pic: UserRef | null;
  supporters: UserRef[];
  due_date: ISODate | null;
  /** To-do otomatis tahap: deadline mengikuti plannedEnd tahap. */
  follows_stage: boolean;
  is_late: boolean;
  milestone: {
    id: string;
    title: string;
    kind: MilestoneKind;
    program_id: string | null;
    program_name: string | null;
    direktorat: Direktorat | null;
    is_archived: boolean;
  } | null;
  subdivision: { id: string; name: string } | null;
  sort_order: number;
  completed_at: ISODateTime | null;
  created_by: UserRef;
  created_at: ISODateTime;
  updated_at: ISODateTime;
  permissions: { can_edit_fields: TaskEditableField[]; can_delete: boolean; can_assign: boolean };
  /** Hanya di board: to-do milik tim yang sedang dibuka. */
  own_team?: boolean;
}

/** Respons PATCH to-do: hasil sinkron tahap program dan peringatan deadline. */
export interface TaskUpdateResult extends Task {
  warnings: string[];
  stage_started: boolean;
  stage_completion_offer: StageCompletionOffer | null;
}

export interface StageCompletionOffer {
  milestone_id: string;
  stage_name: string;
  actual_end: ISODate;
}

export interface ActivityItem {
  id: string;
  actor: UserRef | null;
  summary: string;
  created_at: ISODateTime;
}

export interface TaskDetail extends Task {
  activity: ActivityItem[];
}

export interface TaskListParams {
  period?: Period;
  search?: string;
  pic_user_id?: string;
  milestone_id?: string;
  status?: WorkTaskStatus;
  sort?: 'sort_order' | 'due_date' | 'status';
  page?: number;
  limit?: number;
}

export interface TaskListResponse {
  data: Task[];
  meta?: PageMeta;
  counts: { total: number; done: number; late: number };
}

export interface TaskInput {
  title: string;
  description?: string;
  picUserId: string;
  supporterUserIds?: string[];
  dueDate?: ISODate | null;
  milestoneId?: string | null;
  subdivisionId?: string | null;
  status?: WorkTaskStatus;
}

export type TaskPatch = Partial<TaskInput & { status: WorkTaskStatus }>;

export interface Milestone {
  id: string;
  unit_id: string;
  title: string;
  description: string | null;
  target_date: ISODate;
  sort_order: number;
  progress: { total: number; done: number; percent: number };
  is_late: boolean;
  active_task_count: number;
  can_delete: boolean;
}

export interface MilestoneInput {
  title: string;
  description?: string;
  targetDate: ISODate;
  sortOrder?: number;
}

export interface CalendarEvent {
  type: 'TASK' | 'MILESTONE';
  id: string;
  title: string;
  date: ISODate;
  status: WorkTaskStatus | null;
  is_late: boolean;
  pic?: UserRef;
}

export interface WorkLink {
  id: string;
  title: string;
  url: string;
  description: string | null;
  platform: LinkPlatform;
  is_pinned: boolean;
  group_id: string | null;
  sort_order: number;
  edit_policy_effective: EditPolicy;
  can_edit: boolean;
  created_by: UserRef;
}

export interface WorkLinkGroup {
  id: string;
  name: string;
  edit_policy: EditPolicy;
  can_edit: boolean;
  links: WorkLink[];
}

export interface WorkLinksResponse {
  pinned: WorkLink[];
  groups: WorkLinkGroup[];
  ungrouped: WorkLink[];
}

export interface LinkInput {
  title: string;
  url: string;
  description?: string;
  groupId?: string | null;
  isPinned?: boolean;
  editPolicy?: EditPolicy | null;
}

export interface LinkGroupInput {
  name: string;
  editPolicy?: EditPolicy;
}

// ---------------------------------------------------------------------------
// Redesign milestone: unit utama, tim, board halaman tim
// ---------------------------------------------------------------------------

export interface WorkProgress {
  total: number;
  done: number;
  percent: number;
  late: number;
  running?: number;
}

/** GET /workspace/main-units */
export interface MainUnitCard {
  id: string;
  name: string;
  code: string;
  type: 'DIREKTORAT' | 'SEKRETARIAT';
  direktorat_code: Direktorat | null;
  team_count: number;
  mine: boolean;
  access: 'EDIT' | 'READ';
  progress: WorkProgress;
}

/** GET /workspace/main-units/:unitId/teams */
export interface MainUnitTeams {
  unit: { id: string; name: string; code: string; type: 'DIREKTORAT' | 'SEKRETARIAT'; direktorat_code: Direktorat | null };
  teams: {
    id: string;
    name: string;
    type: UnitType;
    my_role: UnitMemberRole | null;
    access: 'EDIT' | 'READ';
    member_count: number;
    coordinators: UserRef[];
    progress: WorkProgress;
  }[];
}

export interface BoardMilestone {
  id: string;
  kind: MilestoneKind;
  title: string;
  description: string | null;
  unit: { id: string; name: string } | null;
  program: { id: string; name: string; direktorat: Direktorat; sumber_dana: string } | null;
  stage: {
    schedule_id: string;
    name: string;
    category: string | null;
    planned_end: ISODate | null;
    actual_start: ISODate | null;
    actual_end: ISODate | null;
    is_custom: boolean;
  } | null;
  proposal_stage: { id: number; name: string; order: number } | null;
  pencairan_tahap: 'TAHAP_1' | 'TAHAP_2' | null;
  deadline: ISODate | null;
  progress:
    | { source: 'TODO'; percent: number; total: number; done: number; running: number }
    | { source: 'PROPOSAL'; percent: number; proposal_total: number; proposal_reached: number };
  stage_done: boolean;
  is_late: boolean;
  days_late: number;
  reopened_note: boolean;
  stage_completion_offer: StageCompletionOffer | null;
  sort_order: number;
  can: {
    edit: boolean;
    archive: boolean;
    revise_deadline: boolean;
    complete_stage: boolean;
    assign: boolean;
    update_proposal: boolean;
    update_pencairan: boolean;
  };
  tasks: Task[];
}

export interface BoardProgramGroup {
  program: NonNullable<BoardMilestone['program']>;
  milestones: BoardMilestone[];
  late_count: number;
  stages_done: number;
  stages_total: number;
}

/** GET /workspace/units/:unitId/board */
export interface TeamBoard {
  today: ISODate;
  unit: UnitHeader & { main_unit: { id: string; name: string; type: UnitType; direktorat_code: Direktorat | null } | null };
  progress: WorkProgress;
  can: { edit: boolean; manage: boolean; create_task: boolean };
  program_groups: BoardProgramGroup[];
  custom_milestones: BoardMilestone[];
  unassigned_tasks: Task[];
  pic_options: UserRef[];
}

/** POST /workspace/milestones/:id/tasks */
export interface MilestoneTaskInput {
  title: string;
  description?: string;
  unitId?: string | null;
  picUserId?: string | null;
  supporterUserIds?: string[];
  dueDate: ISODate;
  status?: WorkTaskStatus;
}

/** POST /workspace/tasks/:id/assign */
export interface AssignInput {
  unitId: string | null;
  picUserId?: string | null;
  supporterUserIds?: string[];
}
