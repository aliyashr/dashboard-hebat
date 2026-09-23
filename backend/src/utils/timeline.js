function getTimelineStatus(schedule, now = new Date()) {
if (!schedule) {
    return 'BELUM_DIATUR';
}

if (schedule.actualEnd) {
    return 'SELESAI';
}

if (now > schedule.plannedEnd) {
    return 'TERLAMBAT';
}

return 'ON_TRACK';
}

module.exports = {
getTimelineStatus,
};