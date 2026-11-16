// Tipe umum kontrak API Risbang Workspace (ARSITEKTUR.md 5.1). File bersama, beku setelah Tahap 0.

export interface UserRef {
  id: string;
  name: string;
}

/** Filter periode berdasarkan tenggat (Asia/Jakarta, minggu Senin-Minggu). */
export type Period = 'week' | 'month' | 'all';

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}

/** GET tunggal: { data } */
export interface DataResponse<T> {
  data: T;
}

/** GET daftar: { data, meta? } */
export interface ListResponse<T> {
  data: T[];
  meta?: PageMeta;
}

/** Mutasi: { message, data } */
export interface MutationResponse<T> {
  message: string;
  data: T;
}

/** Tanggal "YYYY-MM-DD". */
export type ISODate = string;
/** Timestamp ISO 8601 UTC. */
export type ISODateTime = string;
