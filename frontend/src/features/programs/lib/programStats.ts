import { toMiliar } from '../../../lib/format';
import type { ProgramListItem, ProgramSummary } from '../../../types/api';

/** Warna per direktorat: `color` = realisasi, `lightColor` = sisa pagu. */
export const DIRECTORATE_COLORS = [
  { color: '#1d4ed8', lightColor: '#93c5fd' },
  { color: '#eab308', lightColor: '#fef08a' },
  { color: '#0284c7', lightColor: '#bae6fd' },
  { color: '#16a34a', lightColor: '#86efac' },
  { color: '#c026d3', lightColor: '#f0abfc' },
];

export interface BudgetStat {
  code: string;
  name: string;
  /** Dalam miliar rupiah. */
  anggaran: number;
  realisasi: number;
  color: string;
  lightColor: string;
}

export function buildBudgetStats(summary?: ProgramSummary): BudgetStat[] {
  return (summary?.direktorat_stats ?? []).map((item, index) => ({
    code: item.name,
    name: item.name,
    anggaran: toMiliar(item.anggaran),
    realisasi: toMiliar(item.realisasi),
    ...DIRECTORATE_COLORS[index % DIRECTORATE_COLORS.length],
  }));
}

export interface DirektoratProgress {
  code: string;
  name: string;
  total: number;
  perumusan: number;
  pelaksanaan: number;
  selesai: number;
}

/** Sebaran status program per direktorat (dari daftar program tanpa filter). */
export function buildDirektoratProgress(programs: ProgramListItem[]): DirektoratProgress[] {
  const stats = new Map<string, Omit<DirektoratProgress, 'code' | 'name'>>();
  for (const program of programs) {
    const current = stats.get(program.direktorat) ?? { total: 0, perumusan: 0, pelaksanaan: 0, selesai: 0 };
    current.total += 1;
    current[program.status.toLowerCase() as 'perumusan' | 'pelaksanaan' | 'selesai'] += 1;
    stats.set(program.direktorat, current);
  }
  return Array.from(stats).map(([name, values]) => ({ code: name, name, ...values }));
}
