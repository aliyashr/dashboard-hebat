// File: home.activity.js
// Notifikasi kecil "ada yang memperbarui" (tanpa realtime: frontend polling ringan, CLAUDE.md bagian 1).
// GET /api/home/activity?since=<ISO> -> aktivitas pengguna LAIN sejak `since` yang relevan bagi pengguna:
//   - admin: semua aktivitas;
//   - lainnya: aktivitas di tim yang ia ikuti (unitId), atau di program yang boleh ia ubah (direktorat unit utama;
//     Setditjen = semua program).
// Tanpa `since` hanya mengembalikan server_time sebagai titik awal (tidak ada notifikasi lama yang muncul).
const prisma = require('../../config/prisma');
const { ALL } = require('../access/access.services');

const MAX_ITEMS = 20;
/** `since` paling jauh 1 jam ke belakang, agar tab yang lama ditinggal tidak membanjiri notifikasi. */
const MAX_LOOKBACK_MS = 60 * 60 * 1000;

function parseSince(value, now) {
  if (!value) return null;
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return null;
  const floor = new Date(now.getTime() - MAX_LOOKBACK_MS);
  return date < floor ? floor : date > now ? now : date;
}

/** Filter Prisma untuk aktivitas yang relevan bagi pengguna (tanpa aktivitasnya sendiri). */
function relevantWhere(access, since) {
  const base = { createdAt: { gt: since }, actorId: { not: null }, NOT: { actorId: access.userId } };
  if (access.isSystemAdmin) return base;
  const or = [];
  const teams = [...access.memberUnitIds];
  if (teams.length) or.push({ unitId: { in: teams } });
  const write = access.programWriteScope;
  if (write === ALL) or.push({ programId: { not: null } });
  else if (write.length) or.push({ programId: { not: null }, direktorat: { in: write } });
  if (!or.length) return null;
  return { ...base, OR: or };
}

/** Tautan tujuan saat notifikasi diklik. */
function linkFor(log, workspaceUnitIds) {
  const team = log.unitId && workspaceUnitIds.has(log.unitId) ? log.unitId : null;
  if (log.entityType === 'WorkTask' && team) return `/ruang-kerja/tim/${team}?task=${log.entityId}`;
  if (log.entityType === 'Milestone' && team) return `/ruang-kerja/tim/${team}?milestone=${log.entityId}`;
  if (log.programId) return `/program/${log.programId}`;
  if (team) return `/ruang-kerja/tim/${team}`;
  return null;
}

async function getActivity(access, { since } = {}) {
  const now = new Date();
  const from = parseSince(since, now);
  if (!from) return { items: [], server_time: now.toISOString() };
  const where = relevantWhere(access, from);
  if (!where) return { items: [], server_time: now.toISOString() };

  const logs = await prisma.activityLog.findMany({
    where: { ...where, createdAt: { gt: from, lte: now } },
    include: { actor: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: MAX_ITEMS,
  });
  const unitIds = [...new Set(logs.map((l) => l.unitId).filter(Boolean))];
  const workspaceUnits = unitIds.length
    ? await prisma.orgUnit.findMany({ where: { id: { in: unitIds }, hasWorkspace: true }, select: { id: true } })
    : [];
  const workspaceUnitIds = new Set(workspaceUnits.map((u) => u.id));

  return {
    items: logs.reverse().map((log) => ({
      id: log.id,
      actor: log.actor ? { id: log.actor.id, name: log.actor.name } : null,
      action: log.action,
      summary: log.summary,
      created_at: log.createdAt.toISOString(),
      link: linkFor(log, workspaceUnitIds),
    })),
    server_time: now.toISOString(),
  };
}

module.exports = { getActivity, relevantWhere, parseSince, linkFor, MAX_LOOKBACK_MS };
