// Pemanggilan /api/monitoring (khusus admin).
import { api } from '../lib/api';
import { cleanParams } from '../lib/query';
import type { ActivityResponse, MonitoringFilterParams, OverdueResponse } from '../types/monitoring';

export async function fetchOverdueMilestones(params: MonitoringFilterParams = {}): Promise<OverdueResponse> {
  const { data } = await api.get('/monitoring/overdue-milestones', { params: cleanParams({ ...params }) });
  return data;
}

export async function fetchActivity(params: MonitoringFilterParams = {}): Promise<ActivityResponse> {
  const { data } = await api.get('/monitoring/activity', { params: cleanParams({ ...params }) });
  return data;
}
