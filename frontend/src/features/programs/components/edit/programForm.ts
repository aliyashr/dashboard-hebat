import type { ProgramDetail } from '../../../../types/api';
import type { UpdateProgramInput } from '../../../../services/admin';

export interface ProgramFormState {
  name: string;
  direktorat: string;
  sumberDana: 'DAPT' | 'DAPL' | 'APBN';
  tahunAnggaran: string;
  /** Angka tanpa pemisah; kosong = tidak ada pagu. */
  pagu: string;
  deskripsi: string;
}

const roundPagu = (pagu: number | null) => (pagu === null ? null : Math.round(pagu));

export function formFromDetail(detail: ProgramDetail): ProgramFormState {
  return {
    name: detail.nama_program,
    direktorat: detail.direktorat,
    sumberDana: detail.sumber_dana,
    tahunAnggaran: String(detail.tahun_pelaksanaan),
    pagu: detail.pagu === null ? '' : String(Math.round(detail.pagu)),
    deskripsi: detail.deskripsi ?? '',
  };
}

/** Validasi isian; mengembalikan pesan error atau null. */
export function validateForm(form: ProgramFormState): string | null {
  if (!form.name.trim()) return 'Nama program wajib diisi.';
  if (!form.direktorat.trim()) return 'Direktorat wajib diisi.';
  const tahun = Number(form.tahunAnggaran);
  if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) return 'Tahun anggaran harus 2000–2100.';
  if (form.pagu.trim() !== '' && (!Number.isFinite(Number(form.pagu)) || Number(form.pagu) < 0)) {
    return 'Pagu harus berupa angka positif.';
  }
  return null;
}

/** Hanya field yang berubah dibanding data server (untuk PATCH). */
export function buildChanges(form: ProgramFormState, detail: ProgramDetail): UpdateProgramInput {
  const changes: UpdateProgramInput = {};
  if (form.name.trim() !== detail.nama_program) changes.name = form.name.trim();
  if (form.direktorat.trim() !== detail.direktorat) changes.direktorat = form.direktorat.trim();
  if (form.sumberDana !== detail.sumber_dana) changes.sumberDana = form.sumberDana;
  if (Number(form.tahunAnggaran) !== detail.tahun_pelaksanaan) changes.tahunAnggaran = Number(form.tahunAnggaran);
  const newPagu = form.pagu.trim() === '' ? null : Number(form.pagu);
  if (newPagu !== roundPagu(detail.pagu)) changes.pagu = newPagu;
  if (form.deskripsi.trim() !== (detail.deskripsi ?? '')) changes.deskripsi = form.deskripsi.trim() || null;
  return changes;
}
