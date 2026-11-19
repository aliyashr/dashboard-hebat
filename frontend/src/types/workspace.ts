// Kontrak /api/workspace (Jalur A, ARSITEKTUR.md 5.3).
import type { ISODate, ISODateTime, PageMeta, Period, UserRef } from './common';
import type { UnitMemberRole, UnitType } from './access';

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

export interface Task {
  id: string;
  unit_id: string;
  title: string;
  description: string | null;
  status: WorkTaskStatus;
  pic: UserRef;
  supporters: UserRef[];
  due_date: ISODate | null;
  is_late: boolean;
  milestone: { id: string; title: string; is_archived: boolean } | null;
  subdivision: { id: string; name: string } | null;
  sort_order: number;
  completed_at: ISODateTime | null;
  created_by: UserRef;
  created_at: ISODateTime;
  updated_at: ISODateTime;
  permissions: { can_edit_fields: TaskEditableField[]; can_delete: boolean };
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
