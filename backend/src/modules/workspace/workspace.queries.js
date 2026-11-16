// File: workspace.queries.js
// Milik Jalur A. Fungsi BACA bersama untuk Jalur E (Beranda) dan F (Monitoring), bukan endpoint.
// Tanda tangan yang disepakati (ARSITEKTUR.md 5.3), diimplementasikan oleh Jalur A:
//   listTasksForUser(userId, { period, limit, includeOverdue }) -> Task[] (PIC atau pendukung)
//     includeOverdue (Tahap 3): sertakan tugas belum selesai yang tenggatnya sebelum awal periode.
//   countTasksByUnit(unitIds, { from, to })     -> Map<unitId, { total, done, late }>
//   trendByWeek(unitIds, { weeks })             -> [{ week_start, done, late }]
const prisma = require('../../config/prisma');
const { listTasks } = require('./workspace.services');

async function listTasksForUser(userId, { period = 'week', limit = 20, includeOverdue = false } = {}) {
  const where = { archivedAt: null, status: { not: 'SELESAI' }, OR: [{ picUserId: userId }, { supporters: { some: { userId } } }] };
  if (period !== 'all') {
    const today = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()) + 'T00:00:00.000Z');
    const day = (today.getUTCDay() + 6) % 7;
    const start = new Date(today); start.setUTCDate(today.getUTCDate() - (period === 'week' ? day : today.getUTCDate() - 1));
    const end = new Date(start); end.setUTCDate(start.getUTCDate() + (period === 'week' ? 6 : new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate() - 1));
    where.dueDate = includeOverdue ? { lte: end } : { gte: start, lte: end };
  }
  return prisma.workTask.findMany({ where, include: { pic: { select: { id: true, name: true } }, unit: { select: { id: true, name: true } } }, orderBy: [{ dueDate: 'asc' }, { sortOrder: 'asc' }], take: Math.min(Number(limit) || 20, 100) });
}

async function countTasksByUnit(unitIds, { from, to } = {}) {
  const rows = await prisma.workTask.findMany({ where: { unitId: { in: unitIds }, archivedAt: null, ...(from || to ? { dueDate: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } } : {}) }, select: { unitId: true, status: true, dueDate: true } });
  const today = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()) + 'T00:00:00.000Z');
  const map = new Map(unitIds.map(id => [id, { total: 0, done: 0, late: 0 }]));
  for (const task of rows) { const item = map.get(task.unitId); item.total++; if (task.status === 'SELESAI') item.done++; if (task.status !== 'SELESAI' && task.dueDate && task.dueDate < today) item.late++; }
  return map;
}

async function trendByWeek(unitIds, { weeks = 8 } = {}) {
  const end = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()) + 'T00:00:00.000Z');
  const monday = new Date(end); monday.setUTCDate(end.getUTCDate() - (end.getUTCDay() + 6) % 7);
  const start = new Date(monday); start.setUTCDate(start.getUTCDate() - (Math.max(1, Number(weeks) || 8) - 1) * 7);
  const rows = await prisma.workTask.findMany({ where: { unitId: { in: unitIds }, archivedAt: null, completedAt: { gte: start } }, select: { completedAt: true, status: true, dueDate: true } });
  const out = [];
  for (let cursor = new Date(start); cursor <= monday; cursor.setUTCDate(cursor.getUTCDate() + 7)) {
    const next = new Date(cursor); next.setUTCDate(next.getUTCDate() + 7);
    const tasks = rows.filter(t => t.completedAt >= cursor && t.completedAt < next);
    out.push({ week_start: cursor.toISOString().slice(0, 10), done: tasks.filter(t => t.status === 'SELESAI').length, late: tasks.filter(t => t.status === 'SELESAI' && t.dueDate && t.dueDate < t.completedAt).length });
  }
  return out;
}

module.exports = { listTasksForUser, countTasksByUnit, trendByWeek };
