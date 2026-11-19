// Logika daftar tugas Beranda (dipakai bersama oleh To-do dan kalender agar selalu sinkron).
import type { HomeTaskItem, HomeTeamMilestone } from '../../../types/home';
import { diffDays } from './homeFormat';

export type StatusFilter = 'ALL' | 'BELUM_MULAI' | 'BERJALAN' | 'SELESAI';
export const NO_MILESTONE = '__none__';

export interface TaskFilters {
  status: StatusFilter;
  /** '' = semua milestone, NO_MILESTONE = tugas tanpa milestone, selain itu `${source}:${milestoneId}`. */
  milestone: string;
}

export const DEFAULT_FILTERS: TaskFilters = { status: 'ALL', milestone: '' };

export const milestoneKey = (task: HomeTaskItem) => (task.milestone ? `${task.source}:${task.milestone.id}` : NO_MILESTONE);
export const taskKey = (task: HomeTaskItem) => `${task.source}:${task.id}`;
/** Konteks tugas: nama program, atau nama tim untuk tugas Kerja Tim. */
export const taskContext = (task: HomeTaskItem) => task.program?.name ?? task.unit?.name ?? '';

export interface MilestoneOption {
  value: string;
  label: string;
  group: string;
}

/** Pilihan filter milestone dari tugas yang ada, dikelompokkan per program/tim. */
export function milestoneOptions(tasks: HomeTaskItem[]): MilestoneOption[] {
  const map = new Map<string, MilestoneOption>();
  let hasNone = false;
  for (const task of tasks) {
    if (!task.milestone) { hasNone = true; continue; }
    const value = milestoneKey(task);
    if (!map.has(value)) map.set(value, { value, label: task.milestone.title, group: taskContext(task) || 'Lainnya' });
  }
  const options = [...map.values()].sort((a, b) => a.group.localeCompare(b.group, 'id') || a.label.localeCompare(b.label, 'id'));
  if (hasNone) options.push({ value: NO_MILESTONE, label: 'Tanpa milestone', group: '' });
  return options;
}

export function applyFilters(tasks: HomeTaskItem[], filters: TaskFilters): HomeTaskItem[] {
  return tasks.filter((task) => {
    if (filters.status !== 'ALL' && task.status !== filters.status) return false;
    return !filters.milestone || milestoneKey(task) === filters.milestone;
  });
}

const byDueAsc = (a: HomeTaskItem, b: HomeTaskItem) =>
  (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31') || a.title.localeCompare(b.title, 'id');

export type BucketKey = 'late' | 'today' | 'soon' | 'later' | 'none' | 'done';
export const BUCKET_LABEL: Record<BucketKey, string> = {
  late: 'Terlambat',
  today: 'Hari ini',
  soon: '7 hari ke depan',
  later: 'Mendatang',
  none: 'Tanpa tenggat',
  done: 'Selesai',
};

/** Hari ke depan yang dianggap "mendekati tenggat". */
export const SOON_DAYS = 7;

export function bucketOf(task: HomeTaskItem, today: string): BucketKey {
  if (task.status === 'SELESAI') return 'done';
  if (!task.due_date) return 'none';
  const diff = diffDays(today, task.due_date);
  if (diff < 0) return 'late';
  if (diff === 0) return 'today';
  return diff <= SOON_DAYS ? 'soon' : 'later';
}

const BUCKET_ORDER: BucketKey[] = ['late', 'today', 'soon', 'later', 'none', 'done'];

/**
 * Urutan To-do: terlambat (paling lama dulu), hari ini, 7 hari ke depan, mendatang, tanpa tenggat.
 * Tugas selesai: tenggat terbaru di atas.
 */
export function sortTasks(tasks: HomeTaskItem[], today: string): HomeTaskItem[] {
  return [...tasks].sort((a, b) => {
    const ba = BUCKET_ORDER.indexOf(bucketOf(a, today));
    const bb = BUCKET_ORDER.indexOf(bucketOf(b, today));
    if (ba !== bb) return ba - bb;
    return ba === BUCKET_ORDER.indexOf('done') ? byDueAsc(b, a) : byDueAsc(a, b);
  });
}

/** Milestone tim di Timeline mengikuti filter milestone To-do (filter status tidak berlaku untuk milestone). */
export function filterTeamMilestones(milestones: HomeTeamMilestone[], filters: TaskFilters): HomeTeamMilestone[] {
  if (!filters.milestone) return milestones;
  return milestones.filter((m) => `team:${m.id}` === filters.milestone);
}
