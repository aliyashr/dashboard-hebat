// Bentuk data respons backend (/api/*). Sumber kebenaran: backend/src/modules/*/*.services.js

export type ProgramStatusApi = 'Perumusan' | 'Ongoing' | 'Finished';
export type ProgramStatus = 'Perumusan' | 'Pelaksanaan' | 'Selesai';
export type OutputType = 'PATEN' | 'PROTOTIPE' | 'PUBLIKASI_JURNAL' | 'LAINNYA';
export type SumberDana = 'DAPT' | 'DAPL' | 'APBN';
export type TahapPencairan = 'TAHAP_1' | 'TAHAP_2';
export type StatusPencairan =
  | 'MENUNGGU_PENCAIRAN'
  | 'VERIFIKASI_PMO'
  | 'DIKEMBALIKAN_PMO'
  | 'VERIFIKASI_LPDP'
  | 'DIKEMBALIKAN_LPDP'
  | 'CAIR_KE_PT'
  | 'CAIR_KE_PENELITI';

export interface ProgramSummary {
  status_count: { total: number; perumusan: number; ongoing: number; finished: number };
  direktorat_stats: { name: string; count: number; anggaran: number; realisasi: number }[];
  anggaran_overlay: { total_pagu: number; total_realisasi: number; persentase_realisasi: number };
  warning_stats: { total_overdue_programs: number };
}

export interface ProgramListItem {
  total_realisasi?: number;
  serapan_percent?: number;
  id: string;
  nama_program: string;
  direktorat: string;
  sumber_dana: SumberDana;
  status: ProgramStatus;
  progress_percentage: number;
  is_overdue: boolean;
  tahun_pelaksanaan: number;
  total_anggaran: number;
  total_proposal_count: number;
  deskripsi: string | null;
  total_tahapan: number;
  tahapan_selesai: number;
  tahap_aktif: { nomor: number; nama: string } | null;
}

export interface ProgramDetail {
  total_realisasi?: number;
  serapan_percent?: number;
  id: string;
  nama_program: string;
  direktorat: string;
  sumber_dana: SumberDana;
  status: ProgramStatus;
  tahun_pelaksanaan: number;
  total_anggaran: number;
  total_dana_proposal: number;
  pagu: number | null;
  deskripsi: string | null;
  total_proposal_count: number;
}

export interface ProgramStage {
  schedule_id: string;
  stage_master_id: number | null;
  stage_no: number;
  master_order: number | null;
  custom_after_order: number | null;
  stage_name: string;
  category: string;
  is_custom: boolean;
  is_current: boolean;
  planned_start: string | null;
  planned_end: string | null;
  actual_start: string | null;
  actual_end: string | null;
  is_revised: boolean;
  revision_reason: string | null;
  status: string;
  is_overdue: boolean;
  attached_document: { id: string; file_name: string; url: string; uploaded_at: string } | null;
}

export interface ProgramDocuments {
  stage_documents: { id: string; schedule_id: string; stage_no: number; stage_name: string; file_name: string; file_url: string; updated_at: string }[];
  program_documents: { type: string; status: string; file_url: string | null; updated_at: string }[];
}

export interface ProgramHistoryEntry {
  kind: 'STAGE_MOVE' | 'REVISION' | 'IMPORT' | 'ARCHIVE' | 'ACTIVITY';
  at: string;
  actor: { id: string; name: string } | null;
  summary: string;
  reason: string | null;
}

export interface PencairanInfo {
  status: StatusPencairan;
  jumlah: number;
  tanggal_cair: string | null;
  catatan: string | null;
}

export interface ProposalListItem {
  id: string;
  judul_proposal: string;
  nama_program: string;
  program_id: string;
  peneliti_ketua: string;
  perguruan_tinggi: string;
  direktorat: string;
  sumber_dana: SumberDana;
  status: string;
  dana_disetujui: number;
  abstrak: string;
  luaran: OutputType[];
  kategori: string[];
  tahap: { id: number; order: number; nama: string } | null;
  pencairan: Partial<Record<TahapPencairan, PencairanInfo | null>>;
}

export interface Paginated<T> {
  data: T[];
  meta: { total_data: number; current_page: number; total_pages: number; limit: number };
}

export interface ProposalSummary {
  top_stats: { total_proposal: number; total_peneliti: number; total_instansi: number; total_program: number };
  keuangan: {
    total_dana_disetujui: number;
    total_dana_cair: number;
    total_cair_tahap_1?: number;
    total_cair_tahap_2?: number;
    total_belum_cair?: number;
    persentase_cair: number;
  };
  stage_stats: { tahap: string; stage_id: number; order: number; selesai: number; berjalan: number }[];
}

export interface ProposalDetail {
  informasi: {
    judul_proposal: string;
    ketua_peneliti: string;
    direktorat: string;
    tahun: string;
    wilayah: string;
    abstrak: string;
    nama_program: string;
    perguruan_tinggi: string;
    sumber_dana: string;
    kategori: string | null;
    program_id: string;
    dana_disetujui: number;
    luaran: { type: OutputType; description: string | null }[];
    tags: string[];
    data_tambahan: Record<string, unknown> | null;
  };
  tahapan: {
    stage_id: number;
    order: number;
    nama_tahap: string;
    status: 'Selesai' | 'Aktif' | 'Belum Mulai' | string;
    planned_end: string | null;
    actual_end: string | null;
  }[];
  pencairan: Partial<Record<TahapPencairan, PencairanInfo | null>>;
}

export interface ProposalFilterOptions {
  direktorat: string[];
  institusi: string[];
  program: { id: string; nama: string; direktorat: string }[];
  tahun: number[];
  luaran: OutputType[];
  tahapan: { id: number; order: number; nama: string }[];
}

export interface MapPoint {
  wilayah: string;
  institusi: string;
  jumlah_kegiatan: number;
  luaran: Partial<Record<OutputType, number>>;
  koordinat?: { lat: number; lng: number };
}

export interface TopInstitution {
  institusi: string;
  wilayah: string;
  jumlah_kegiatan: number;
}

export interface KnowledgeActivity {
  id: string;
  judul: string;
  peneliti: string;
  institusi: string;
  topik: string;
  abstrak: string;
  wilayah: string;
  luaran: OutputType[];
  program: string;
  program_id: string | null;
  direktorat: string;
}

export interface KnowledgeTopics {
  total: number;
  data: { nama: string; jumlah: number }[];
}

export interface StageMaster {
  id: number;
  order: number;
  name: string;
  category: string;
  scope: 'PROGRAM' | 'PROGRAM_APBN' | 'PROPOSAL';
}

export interface UploadProposalResult {
  importId: string;
  jumlahDiimpor: number;
  jumlahGagal: number;
  /** Contoh: "Baris 4: kolom judul_riset kosong" */
  errors: string[];
}
