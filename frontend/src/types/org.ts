// Kontrak /api/org dan /api/me/profile (Jalur C, ARSITEKTUR.md 5.5).
import type { AppPermission, Direktorat, UnitMemberRole, UnitType } from './access';
import type { ISODateTime, UserRef } from './common';
import type { EditPolicy } from './workspace';

export interface OrgUnitNode {
  id: string;
  parent_id: string | null;
  type: UnitType;
  name: string;
  code: string;
  direktorat_code: Direktorat | null;
  has_workspace: boolean;
  task_create_policy: EditPolicy;
  sort_order: number;
  is_active: boolean;
  member_count: number;
  active_task_count: number;
  children: OrgUnitNode[];
}

export interface OrgUnitInput {
  parentId: string;
  type: UnitType;
  name: string;
  code?: string;
  hasWorkspace?: boolean;
  taskCreatePolicy?: EditPolicy;
  sortOrder?: number;
}

export type OrgUnitPatch = Partial<Pick<OrgUnitInput, 'name' | 'type' | 'hasWorkspace' | 'taskCreatePolicy' | 'sortOrder'>>;

export interface OrgMember {
  membership_id: string;
  user: UserRef;
  email: string;
  role: UnitMemberRole;
  other_units: { unit_id: string; name: string; role: UnitMemberRole }[];
}

export interface PermissionGrant {
  permission: AppPermission;
  scope: Direktorat | null;
}

export interface OrgUser {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  is_system_admin: boolean;
  legacy_role: 'SUPERVISOR' | 'UPDATER' | 'OPERATOR' | null;
  memberships_count: number;
  /** Unit utama dari keanggotaan tim (null bila belum punya unit). */
  main_unit?: { name: string; direktorat_code: string | null } | null;
  /** Hak ubah program menurut model akses: semua direktorat atau daftar kode direktorat. */
  program_write?: 'ALL' | string[];
  /** Izin lama (tidak dipakai lagi untuk akses). */
  permissions_summary: PermissionGrant[];
}

export interface OrgUserInput {
  name: string;
  email: string;
  password: string;
  isSystemAdmin?: boolean;
}

export type OrgUserPatch = Partial<{ name: string; isActive: boolean; isSystemAdmin: boolean }>;

export interface UserPermissionsRow {
  user: UserRef;
  permissions: PermissionGrant[];
}

export interface PermissionsInput {
  permissions: { permission: AppPermission; scopeDirektorat: Direktorat | null }[];
}

export interface AuditLogItem {
  id: string;
  actor: UserRef | null;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  metadata: Record<string, unknown> | null;
  created_at: ISODateTime;
}

export interface AuditLogParams {
  actor_id?: string;
  action?: string;
  entity_type?: string;
  unit_id?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

/** Key AppSetting yang terdaftar. */
/** GET /api/app-info (publik): identitas aplikasi dari Pengaturan > Aplikasi. */
export interface AppInfo {
  'app.name': string;
  'app.description': string;
  'app.institution_unit': string;
  'app.institution_name': string;
  'app.address': string;
}

export interface AppSettings {
  'app.name'?: string;
  'queue.proposal_stale_days'?: number;
  'queue.pencairan_stale_days'?: number;
  [key: string]: unknown;
}

export interface MyProfile {
  id: string;
  name: string;
  email: string;
  memberships: { unit_id: string; unit_name: string; role: UnitMemberRole }[];
  permissions: PermissionGrant[];
}
