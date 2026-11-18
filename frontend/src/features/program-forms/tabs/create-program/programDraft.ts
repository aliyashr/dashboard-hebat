import type { StageMaster } from '../../../../types/api';
import { DIREKTORATS } from '../../../../types/access';

export interface FormStage {
  key: string;
  /** order master untuk tahap standar, atau order master yang mendahului untuk tahap kustom */
  stageOrder: number;
  name: string;
  category: string;
  targetDate: string;
  isCustom: boolean;
}

export interface ProgramDraft {
  nama_program: string;
  direktorat: string;
  sumber_dana: 'DAPT' | 'DAPL' | 'APBN';
  tahun_pelaksanaan: number;
  pagu: string;
  deskripsi: string;
}

export const emptyProgram = (year: number): ProgramDraft => ({
  nama_program: '',
  direktorat: DIREKTORATS[0],
  sumber_dana: 'DAPT',
  tahun_pelaksanaan: year,
  pagu: '',
  deskripsi: '',
});

/** Target default: disebar merata sepanjang tahun anggaran (akhir tiap ~3,5 pekan). */
export function defaultStages(masters: StageMaster[], year: number): FormStage[] {
  const start = new Date(Date.UTC(year, 0, 1)).getTime();
  const span = 360 * 86_400_000;
  return masters.map((m, i) => ({
    key: `m-${m.id}`,
    stageOrder: m.order,
    name: m.name,
    category: m.category,
    targetDate: new Date(start + Math.round(((i + 1) / masters.length) * span)).toISOString().slice(0, 10),
    isCustom: false,
  }));
}

/** Urutkan: tahap standar menurut order, tahap kustom tepat setelah tahap yang dipilih. */
export function sortStages(stages: FormStage[]): FormStage[] {
  const weight = (s: FormStage) => s.stageOrder + (s.isCustom ? 0.5 : 0);
  return [...stages].sort((a, b) => weight(a) - weight(b));
}

/** Validasi form; mengembalikan pesan error atau null jika valid. */
export function validateDraft(program: ProgramDraft, stages: FormStage[]): string | null {
  if (!program.nama_program.trim()) return 'Nama program wajib diisi.';
  const missing = stages.find((s) => !s.targetDate);
  if (missing) return `Target untuk tahap "${missing.name}" wajib ditentukan.`;
  const pagu = parsePagu(program.pagu);
  if (pagu !== null && (!Number.isFinite(pagu) || pagu < 0)) return 'Pagu anggaran tidak valid.';
  return null;
}

export const parsePagu = (pagu: string) => (pagu === '' ? null : Number(pagu));

/** Bentuk payload API `createProgram` dari isi formulir. */
export function toCreatePayload(program: ProgramDraft, stages: FormStage[]) {
  return {
    name: program.nama_program.trim(),
    direktorat: program.direktorat,
    sumberDana: program.sumber_dana,
    tahunAnggaran: Number(program.tahun_pelaksanaan),
    pagu: parsePagu(program.pagu),
    deskripsi: program.deskripsi.trim() || undefined,
    stages: stages.map((s) => ({
      stageOrder: s.stageOrder,
      targetDate: s.targetDate,
      ...(s.isCustom ? { isCustom: true, name: s.name, category: s.category } : {}),
    })),
  };
}
