// Pemanggilan /api/program-queue (Jalur B, ARSITEKTUR.md 5.4). Endpoint menjawab 501 sampai Jalur B selesai.
import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type { Direktorat } from '../types/access';
import type { Period } from '../types/common';
import type { ProgramQueue, ProgramQueueCountsByProgram, ProgramQueueSummaryItem } from '../types/programQueue';

export async function fetchProgramQueueSummary(period: Period = 'week'): Promise<ProgramQueueSummaryItem[]> {
  const { data } = await api.get('/program-queue/summary', { params: { period } });
  return data.data;
}

export async function fetchProgramQueue(
  direktorat: Direktorat,
  params: { period?: Period; program_id?: string } = {},
): Promise<ProgramQueue> {
  const { data } = await api.get(`/program-queue/${direktorat}`, { params: cleanParams({ ...params }) });
  return data.data;
}

export async function fetchProgramQueueCountsByProgram(programIds: string[]): Promise<ProgramQueueCountsByProgram> {
  const { data } = await api.get('/program-queue/by-program', { params: { program_ids: programIds.join(',') } });
  return data.data;
}
