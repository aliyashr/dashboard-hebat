// File: activityLog.js
// Pencatat ActivityLog bersama (Beranda > Aktivitas terbaru, Pengaturan > Audit log, Riwayat program).
// Tidak pernah melempar error: kegagalan mencatat log tidak boleh menggagalkan aksi pengguna.
const prisma = require('../config/prisma');

/**
 * @param {object} entry
 * @param {string|null} entry.actorId
 * @param {string} entry.action      mis. "task.create", "program.schedule.update"
 * @param {string} entry.entityType  mis. "WorkTask", "Program", "ProgramStageSchedule"
 * @param {string} entry.entityId
 * @param {string} entry.summary     kalimat siap tampil, mis. 'memperbarui jadwal tahap "NOL Juknis"'
 * @param {string} [entry.unitId]    untuk visibilitas data ruang kerja
 * @param {string} [entry.direktorat] untuk visibilitas data program
 * @param {string} [entry.programId]
 * @param {object} [entry.metadata]
 * @param {object} [client]          prisma atau transaksi (tx)
 */
async function logActivity(entry, client = prisma) {
  try {
    if (!entry || !entry.action || !entry.entityType || !entry.entityId || !entry.summary) return null;
    return await client.activityLog.create({
      data: {
        actorId: entry.actorId || null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: String(entry.entityId),
        summary: String(entry.summary).slice(0, 500),
        unitId: entry.unitId || null,
        direktorat: entry.direktorat ? String(entry.direktorat).toUpperCase() : null,
        programId: entry.programId || null,
        metadata: entry.metadata ?? undefined,
      },
    });
  } catch (error) {
    console.error('[activityLog] gagal mencatat:', error.message);
    return null;
  }
}

/** Versi fire-and-forget untuk dipanggil setelah respons dikirim. */
function logActivityLater(entry) {
  setImmediate(() => {
    logActivity(entry);
  });
}

module.exports = { logActivity, logActivityLater };
