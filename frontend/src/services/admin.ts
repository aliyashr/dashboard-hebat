import { api } from '../lib/api';
import type { StageMaster, StatusPencairan, SumberDana, TahapPencairan, UploadProposalResult } from '../types/api';

export interface CreateProgramStageInput {
  stageOrder: number;
  targetDate: string;
  isCustom?: boolean;
  name?: string;
  category?: string;
}

export interface CreateProgramInput {
  name: string;
  direktorat: string;
  sumberDana: SumberDana;
  tahunAnggaran: number;
  pagu?: number | null;
  deskripsi?: string;
  stages: CreateProgramStageInput[];
}

export async function fetchStageMasters(scope: StageMaster['scope']): Promise<StageMaster[]> {
  const { data } = await api.get<{ data: StageMaster[] }>('/admin/stage-masters', { params: { scope } });
  return data.data;
}

export async function createProgram(input: CreateProgramInput) {
  const { data } = await api.post('/admin/programs', { ...input, scheduleMode: 'MANUAL' });
  return data.data as { id: string; name: string };
}

/** Semua field opsional: hanya field yang dikirim yang diubah di server. */
export interface UpdateProgramInput {
  name?: string;
  direktorat?: string;
  sumberDana?: SumberDana;
  tahunAnggaran?: number;
  /** null = hapus pagu (dashboard memakai total dana proposal). */
  pagu?: number | null;
  deskripsi?: string | null;
}

export async function updateProgram(programId: string, input: UpdateProgramInput) {
  const { data } = await api.patch(`/admin/programs/${programId}`, input);
  return data.data as { id: string; name: string };
}

export async function archiveProgram(programId: string) {
  const { data } = await api.delete(`/admin/programs/${programId}`);
  return data.data as { id: string; archivedAt: string; archivedById: string };
}

export async function archiveProposal(proposalId: string) {
  const { data } = await api.delete(`/admin/proposals/${proposalId}`);
  return data.data as { id: string; archivedAt: string; archivedById: string };
}

export async function archiveProposals(proposalIds: string[]) {
  const { data } = await api.delete('/admin/proposals/bulk-archive', {
    data: { proposalIds },
  });
  return data.data as {
    archived: Array<{ id: string; archivedAt: string; archivedById: string }>;
    count: number;
  };
}

export async function updateProgramSchedule(
  programId: string,
  scheduleId: string,
  body: { plannedEnd?: string; actualStart?: string | null; actualEnd?: string | null; reason?: string },
) {
  const { data } = await api.put(`/admin/programs/${programId}/schedules/${scheduleId}`, body);
  return data.data;
}

export async function addCustomStage(
  programId: string,
  body: { name: string; category: string; order: number; targetDate: string },
) {
  const { data } = await api.post(`/admin/programs/${programId}/custom-stage`, body);
  return data.data;
}

export async function deleteCustomStage(programId: string, scheduleId: string) {
  await api.delete(`/admin/programs/${programId}/custom-stage/${scheduleId}`);
}

export async function uploadStageDocument(programId: string, scheduleId: string, file: File) {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post(`/admin/programs/${programId}/stages/${scheduleId}/document`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data;
}

export async function deleteStageDocument(programId: string, scheduleId: string) {
  await api.delete(`/admin/programs/${programId}/stages/${scheduleId}/document`);
}

export async function uploadProposalExcel(programId: string, file: File): Promise<UploadProposalResult> {
  const form = new FormData();
  form.append('file', file);
  const { data } = await api.post(`/admin/programs/${programId}/proposals/upload`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.data;
}

export async function updateProposalStage(proposalId: string, newStageMasterId: number) {
  const { data } = await api.put(`/admin/proposals/${proposalId}/stage`, { newStageMasterId });
  return data.data;
}

export async function bulkUpdateProposalStage(proposalIds: string[], newStageMasterId: number) {
  const { data } = await api.put('/admin/proposals/bulk-stage', { proposalIds, newStageMasterId });
  return data.data;
}

export async function updatePencairan(proposalId: string, tahap: TahapPencairan, status: StatusPencairan) {
  const { data } = await api.put(`/admin/proposals/${proposalId}/pencairan/${tahap}`, { status });
  return data.data;
}
