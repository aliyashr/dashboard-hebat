// Kontrak GET /api/me/access (ARSITEKTUR.md 5.2). File bersama, beku setelah Tahap 0.

export type Direktorat = 'DPPM' | 'DHK' | 'DBTPP';
export const DIREKTORATS: Direktorat[] = ['DPPM', 'DHK', 'DBTPP'];
/** Satu-satunya daftar direktorat di frontend (cermin enum Prisma OperatorDirektorat). */
export const isDirektorat = (value: unknown): value is Direktorat =>
  typeof value === 'string' && (DIREKTORATS as string[]).includes(value);

/** 'ALL' = semua direktorat; array kosong = tidak punya akses. */
export type DirektoratScope = 'ALL' | Direktorat[];

export type AppPermission =
  | 'PROGRAM_VIEW'
  | 'PROGRAM_MANAGE'
  | 'PROGRAM_STAGE_UPDATE'
  | 'PROPOSAL_UPLOAD'
  | 'PROPOSAL_STAGE_UPDATE'
  | 'PENCAIRAN_UPDATE'
  | 'KNOWLEDGE_VIEW';

export type UnitType = 'DITJEN' | 'DIREKTORAT' | 'SEKRETARIAT' | 'SUBDIREKTORAT' | 'BAGIAN' | 'SUBBAGIAN' | 'TIM';
export type UnitMemberRole = 'PIMPINAN' | 'KOORDINATOR' | 'ANGGOTA';
export type MonitoringLevel = 'DITJEN' | 'DIREKTORAT' | 'TIM';

export interface UnitRef {
  id: string;
  name: string;
}

export interface AccessMembership {
  unit_id: string;
  unit_name: string;
  unit_code: string;
  unit_type: UnitType;
  has_workspace: boolean;
  role: UnitMemberRole;
  direktorat_code: Direktorat | null;
  path: UnitRef[];
}

export interface ProgramScopes {
  view: DirektoratScope;
  manage: DirektoratScope;
  stage_update: DirektoratScope;
  proposal_upload: DirektoratScope;
  proposal_stage_update: DirektoratScope;
  pencairan_update: DirektoratScope;
}

export type ProgramScopeKey = keyof ProgramScopes;

export interface MenuAccess {
  beranda: boolean;
  ruang_kerja: boolean;
  program: boolean;
  monitoring: boolean;
  knowledge: boolean;
  pengaturan: boolean;
}

export interface MyAccess {
  user: {
    id: string;
    name: string;
    email: string;
    is_system_admin: boolean;
    legacy_role: 'SUPERVISOR' | 'UPDATER' | 'OPERATOR' | null;
    legacy_operator_direktorat: Direktorat | null;
  };
  permissions: { permission: AppPermission; scope: Direktorat | null }[];
  program_scope: ProgramScopes;
  can_view_knowledge: boolean;
  memberships: AccessMembership[];
  program_queue_direktorats: Direktorat[];
  monitoring: { level: MonitoringLevel | null; root_unit_ids: string[] };
  menu: MenuAccess;
}
