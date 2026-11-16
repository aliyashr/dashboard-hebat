// Pemanggilan /api/monitoring (Jalur F, ARSITEKTUR.md 5.7). Endpoint menjawab 501 sampai Jalur F selesai.
import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type {
  MonitoringAttentionKind,
  MonitoringOverview,
  MonitoringParams,
  MonitoringScope,
  MonitoringTeam,
  MonitoringTrendPoint,
} from '../types/monitoring';

export async function fetchMonitoringScope(): Promise<MonitoringScope> {
  const { data } = await api.get('/monitoring/scope');
  return data.data;
}

export async function fetchMonitoringOverview(params: MonitoringParams = {}): Promise<MonitoringOverview> {
  const { data } = await api.get('/monitoring/overview', { params: cleanParams({ ...params }) });
  return data.data;
}

export async function fetchMonitoringAttention(kind: MonitoringAttentionKind, params: MonitoringParams = {}): Promise<unknown[]> {
  const { data } = await api.get(`/monitoring/attention/${kind}`, { params: cleanParams({ ...params }) });
  return data.data;
}

export async function fetchMonitoringTeam(unitId: string, month?: string): Promise<MonitoringTeam> {
  const { data } = await api.get(`/monitoring/team/${unitId}`, { params: cleanParams({ month }) });
  return data.data;
}

export async function fetchMonitoringTrend(unitId?: string, weeks = 8): Promise<MonitoringTrendPoint[]> {
  const { data } = await api.get('/monitoring/trend', { params: cleanParams({ unit_id: unitId, weeks }) });
  return data.data;
}
