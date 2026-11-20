// Cakupan akses ASRI. Dihitung dari buildAccessContext() (satu sumber aturan akses aplikasi) lalu dikirim
// ke FastAPI sebagai `access_scope`. FastAPI memakai nilai ini untuk menyaring tabel ruang kerja sebelum SQL
// buatan LLM dijalankan (ai_orchestrator/services/scoped_sql.py). Tanpa scope, data ruang kerja tertutup.
const prisma = require('../../config/prisma');

/** Direktorat yang milestone program-nya boleh dilihat di ruang kerja (sama dengan canViewProgramWorkspace). */
function workspaceDirektorats(access) {
  return Object.entries(access.direktoratUnitIds || {})
    .filter(([, unitId]) => access.isSystemAdmin || access.visibleUnitIds.has(unitId))
    .map(([code]) => code);
}

function buildAiScope(access) {
  if (!access) return null;
  return {
    user_id: String(access.userId),
    user_name: access.user?.name || '',
    is_admin: Boolean(access.isSystemAdmin),
    main_unit_name: access.mainUnit?.name || null,
    main_unit_direktorat: access.mainUnit?.direktoratCode || null,
    memberships: (access.memberships || []).map((m) => ({ unit_id: m.unitId, unit_name: m.unitName, role: m.role })),
    visible_unit_ids: [...access.visibleUnitIds],
    member_unit_ids: [...access.memberUnitIds],
    workspace_direktorats: workspaceDirektorats(access),
  };
}

/**
 * Memori sesi: giliran terakhir dari sesi obrolan pengguna di database (bukan dari klien), tanpa pesan yang
 * baru saja disimpan. Hanya sesi milik pengguna itu sendiri.
 */
async function loadSessionHistory(userId, sessionId, { limit = 8, excludeId = null } = {}) {
  if (!userId || !sessionId) return [];
  const rows = await prisma.chatMessage.findMany({
    where: { sessionId, userId, ...(excludeId ? { id: { not: excludeId } } : {}) },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { sender: true, content: true },
  });
  return rows
    .reverse()
    .filter((m) => m.content && m.content.trim())
    .map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.content.slice(0, 600) }));
}

module.exports = { buildAiScope, loadSessionHistory, workspaceDirektorats };
