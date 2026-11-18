// File: program-plan.queries.js
// Fungsi baca bersama rencana kerja program (dipakai modul lain, mis. Beranda), bukan endpoint.
// Satu-satunya definisi "tugas program milik saya": saya PIC, tugas dan seluruh induknya (sub-milestone,
// milestone, program) tidak diarsipkan. Tugas program tidak memiliki "pendukung".
const prisma = require('../../config/prisma');

/** Klausa where tugas program aktif dengan PIC `userId`. `extra` digabung (mis. status, dueDate). */
function picTaskWhere(userId, extra = {}) {
  return {
    picUserId: userId,
    archivedAt: null,
    subMilestone: { archivedAt: null, milestone: { archivedAt: null, program: { archivedAt: null } } },
    ...extra,
  };
}

/** Tugas program milik PIC. `select` wajib agar pemanggil hanya mengambil kolom yang diperlukan. */
async function listPicTasks(userId, { where = {}, select, take } = {}) {
  if (!userId) return [];
  return prisma.programTask.findMany({ where: picTaskWhere(userId, where), select, ...(take ? { take } : {}) });
}

module.exports = { picTaskWhere, listPicTasks };
