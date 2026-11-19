// Kontrak /api/program-queue (Jalur B, ARSITEKTUR.md 5.4).
import type { Direktorat } from './access';
import type { ISODate, ISODateTime, Period } from './common';
import type { SumberDana, StatusPencairan, TahapPencairan } from './api';

export interface ProgramQueueCounts {
  overdue_stages: number | null;
  due_stages: number | null;
  proposal_programs: number | null;
  proposals_need_move: number | null;
  pencairan_need_action: number | null;
}

export interface ProgramQueueSummaryItem {
  direktorat: Direktorat;
  name: string;
  /** Jumlah program unik yang perlu ditindaklanjuti (semua kelompok yang terlihat). */
  program_count: number;
  /** Tahap paling lama terlambat (hari); null = tidak ada / tidak boleh melihat tahapan. */
  oldest_overdue_days: number | null;
  counts: ProgramQueueCounts;
}

export interface StageItem {
  program_id: string;
  program_name: string;
  sumber_dana: SumberDana;
  schedule_id: string;
  stage_master_id: number | null;
  stage_no: number;
  stage_name: string;
  is_custom: boolean;
  planned_start: ISODate;
  planned_end: ISODate;
  actual_start: ISODate | null;
}

export interface QueueGroup<T> {
  visible: boolean;
  items: T[];
}

export interface ProposalMoveItem {
  program_id: string;
  program_name: string;
  stage_master_id: number;
  stage_name: string;
  stage_order: number;
  proposal_count: number;
  max_days_in_stage: number;
  proposal_ids: string[];
}

export interface PencairanActionItem {
  program_id: string;
  program_name: string;
  tahap: TahapPencairan;
  status: StatusPencairan;
  proposal_count: number;
  proposals: {
    id: string;
    judul_riset: string;
    nama_peneliti: string;
    status: StatusPencairan;
    catatan: string | null;
    updated_at: ISODateTime;
    days_in_status: number;
  }[];
}

export interface ProgramQueue {
  direktorat: Direktorat;
  period: { key: Period; start: ISODate | null; end: ISODate | null };
  programs: { id: string; name: string }[];
  groups: {
    overdue_stages: QueueGroup<StageItem & { days_late: number }>;
    due_stages: QueueGroup<StageItem & { days_left: number }>;
    proposals_need_move: QueueGroup<ProposalMoveItem>;
    pencairan_need_action: QueueGroup<PencairanActionItem>;
  };
}

/** GET /api/program-queue/by-program -> { [program_id]: counts } */
export type ProgramQueueCountsByProgram = Record<string, { overdue_stages: number; due_stages: number }>;
