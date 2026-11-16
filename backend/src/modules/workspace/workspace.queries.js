// File: workspace.queries.js
// Milik Jalur A. Fungsi BACA bersama untuk Jalur E (Beranda) dan F (Monitoring), bukan endpoint.
// Tanda tangan yang disepakati (ARSITEKTUR.md 5.3), diimplementasikan oleh Jalur A:
//   listTasksForUser(userId, { period, limit })  -> Task[] (PIC atau pendukung)
//   countTasksByUnit(unitIds, { from, to })     -> Map<unitId, { total, done, late }>
//   trendByWeek(unitIds, { weeks })             -> [{ week_start, done, late }]
module.exports = {};
