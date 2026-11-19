// Kontrak /api/home (Jalur E, ARSITEKTUR.md 5.6).
// Field bertanda "tambahan" bersifat aditif terhadap kontrak (lihat docs/risbang-workspace/selesai/jalur-e.md).
import type { Direktorat } from './access';
import type { ISODate, ISODateTime, Period, UserRef } from './common';
import type { StatusPencairan } from './api';
import type { StageItem } from './programQueue';
import type { WorkTaskStatus } from './workspace';

export interface HomeTaskStats {
  active: number;
  done: number;
  late: number;
  due_3_days: number;
}

export interface HomeSummary {
  greeting: { name: string; date: ISODate; memberships_label: string };
  /** tambahan: rentang periode yang dipakai (Asia/Jakarta). */
  period: { key: Period; start: ISODate | null; end: ISODate | null };
  task_stats: HomeTaskStats;
}

/** Tugas (ringkas) tempat pengguna menjadi PIC atau pendukung. */
export interface HomeTask {
  id: string;
  unit_id: string;
  unit_name: string;
  title: string;
  status: WorkTaskStatus;
  pic: UserRef | null;
  due_date: ISODate | null;
  is_late: boolean;
  milestone: { id: string; title: string } | null;
}

export interface HomeProgramUpdate {
  kind: 'STAGE_OVERDUE' | 'STAGE_DUE';
  program_id: string;
  program_name: string;
  schedule_id: string;
  stage_name: string;
  direktorat: Direktorat;
  /** Target selesai tahap. */
  date: ISODate;
  days_late: number;
  /** tambahan, hanya STAGE_DUE. */
  days_left?: number;
}

/** Milestone tim saya yang mendekati target (<= 7 hari) atau terlambat, belum 100%. */
export interface HomeMilestone {
  id: string;
  unit_id: string;
  unit_name: string;
  title: string;
  target_date: ISODate;
  progress: { total: number; done: number; percent: number };
  is_late: boolean;
  /** Negatif bila terlambat. */
  days_left: number;
}

/** tambahan: tugas rencana kerja program tempat saya PIC (belum selesai, tenggat s.d. akhir periode). */
export interface HomeProgramTask {
  id: string;
  program_id: string;
  program_name: string;
  direktorat: Direktorat;
  title: string;
  status: WorkTaskStatus;
  due_date: ISODate | null;
  is_late: boolean;
  milestone_title: string;
  sub_milestone_title: string;
}

/** tambahan: jumlah tahapan per direktorat antrean Update Program. */
export interface HomeProgramUpdateSummary {
  direktorat: Direktorat;
  overdue: number;
  due: number;
}

export interface HomeMyWork {
  team_tasks: HomeTask[];
  /** tambahan */
  program_tasks: HomeProgramTask[];
  milestones: HomeMilestone[];
  program_updates: HomeProgramUpdate[];
  /** tambahan: jumlah sebelum dibatasi 10 per kelompok. */
  totals: { team_tasks: number; program_tasks: number; milestones: number; program_updates: number };
  /** tambahan: direktorat yang antrean tahapannya dihitung (PROGRAM_STAGE_UPDATE). */
  program_update_direktorats: Direktorat[];
  /** tambahan: ringkasan antrean per direktorat (urutan sama dengan program_update_direktorats). */
  program_update_summary: HomeProgramUpdateSummary[];
}

export interface HomeAttention {
  overdue_stages: (StageItem & { days_late: number })[];
  proposals_need_update: {
    program_id: string;
    program_name: string;
    stage_name: string;
    proposal_count: number;
    max_days_in_stage: number;
  }[];
  pencairan: { program_id: string; program_name: string; tahap: string; status: StatusPencairan; count: number }[];
  /** tambahan: total seluruh item (bukan hanya 5 teratas). */
  totals: { overdue_stages: number; proposals_need_update: number; pencairan: number };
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

/** GET /api/home/tasks: satu sumber untuk daftar To-do dan kalender tenggat Beranda. */
export interface HomeTaskItem {
  id: string;
  source: 'team' | 'program';
  title: string;
  status: WorkTaskStatus;
  due_date: ISODate | null;
  is_late: boolean;
  is_pic: boolean;
  program: { id: string; name: string; direktorat: Direktorat } | null;
  unit: { id: string; name: string } | null;
  milestone: { id: string; title: string } | null;
  sub_milestone_title?: string;
  /** Rute frontend untuk membuka detail tugas. */
  link: string;
}

/** Target milestone tim saya (keanggotaan Koordinator/Anggota), ditampilkan di Timeline Beranda. */
export interface HomeTeamMilestone {
  id: string;
  title: string;
  target_date: ISODate;
  unit: { id: string; name: string };
  progress: { total: number; done: number; percent: number };
  is_complete: boolean;
  is_late: boolean;
  link: string;
}

export interface HomeTasks {
  today: ISODate;
  items: HomeTaskItem[];
  milestones: HomeTeamMilestone[];
}

/** GET /api/home/program-updates: program per direktorat yang tahapannya perlu diperbarui. */
export interface HomeProgramUpdateProgram {
  program_id: string;
  program_name: string;
  schedule_id: string;
  /** Tahap tertunda paling awal. */
  stage_name: string;
  /** Target selesai tahap. */
  date: ISODate;
  is_overdue: boolean;
  days_late: number;
  /** Jumlah tahap tertunda program ini (termasuk stage_name). */
  pending_stages: number;
}

export interface HomeProgramUpdateGroup {
  direktorat: Direktorat;
  /** false bila pengguna tidak punya izin update tahapan di direktorat ini (kartu program tidak ditampilkan). */
  can_update_stages: boolean;
  stage_count: number;
  overdue_count: number;
  program_count: number;
  /** Maksimal 5 program teratas; sisanya di antrean Update Program. */
  programs: HomeProgramUpdateProgram[];
  /** Grup "Proposal perlu pindah tahap" antrean; null = tanpa izin PROPOSAL_STAGE_UPDATE. */
  proposals: { proposal_count: number; stage_count: number; max_days_in_stage: number } | null;
  /** Grup "Pencairan perlu tindak lanjut" antrean; null = tanpa izin PENCAIRAN_UPDATE. */
  pencairan: { proposal_count: number; returned_count: number } | null;
}

export interface HomeProgramUpdates {
  /** update: punya izin update tahapan; view: hanya lihat (tahap overdue); none: tanpa cakupan program. */
  mode: 'update' | 'view' | 'none';
  period: { start: ISODate | null; end: ISODate | null };
  groups: HomeProgramUpdateGroup[];
}
