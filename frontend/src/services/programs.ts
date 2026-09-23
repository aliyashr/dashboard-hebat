import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type {
  ProgramDetail,
  ProgramListItem,
  ProgramStage,
  ProgramStatus,
  ProgramStatusApi,
  ProgramSummary,
} from '../types/api';

const STATUS_MAP: Record<ProgramStatusApi, ProgramStatus> = {
  Perumusan: 'Perumusan',
  Ongoing: 'Pelaksanaan',
  Finished: 'Selesai',
};

export function mapProgramStatus(status: string): ProgramStatus {
  return STATUS_MAP[status as ProgramStatusApi] ?? (status as ProgramStatus);
}

export interface ProgramFilters {
  search?: string;
  direktorat?: string;
  sumber_dana?: string;
  /** PERUMUSAN | PELAKSANAAN | SELESAI */
  status?: string;
}

export async function fetchProgramSummary(): Promise<ProgramSummary> {
  const { data } = await api.get<ProgramSummary>('/programs/summary');
  return data;
}

export async function fetchPrograms(filters: ProgramFilters = {}): Promise<ProgramListItem[]> {
  const { data } = await api.get<ProgramListItem[]>('/programs', { params: cleanParams({ ...filters }) });
  return data.map((p) => ({ ...p, status: mapProgramStatus(p.status) }));
}

export async function fetchProgramDetail(id: string): Promise<ProgramDetail> {
  const { data } = await api.get<ProgramDetail>(`/programs/${id}/detail`);
  return { ...data, status: mapProgramStatus(data.status) };
}

export async function fetchProgramStages(id: string): Promise<ProgramStage[]> {
  const { data } = await api.get<ProgramStage[]>(`/programs/${id}/stages`);
  return data;
}
