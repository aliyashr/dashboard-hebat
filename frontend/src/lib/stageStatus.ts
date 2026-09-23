import type { ProgramStage } from '../types/api';

export interface StageStatus {
  isCompleted: boolean;
  /** Selesai, tetapi setelah tanggal target. */
  isLateCompleted: boolean;
  /** Belum selesai dan sudah melewati tanggal target. */
  isOverdue: boolean;
  isCurrent: boolean;
}

/** Status sebuah tahapan program relatif terhadap tanggal hari ini (YYYY-MM-DD). */
export function getStageStatus(stage: ProgramStage, today: string): StageStatus {
  const target = stage.planned_end ?? '';
  const isCompleted = !!stage.actual_end;
  return {
    isCompleted,
    isLateCompleted: isCompleted && !!target && stage.actual_end! > target,
    isOverdue: !isCompleted && !!target && today > target,
    isCurrent: stage.is_current,
  };
}
