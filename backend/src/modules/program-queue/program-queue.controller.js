const services = require('./program-queue.services');

function invalid(message) { return Object.assign(new Error(message), { statusCode: 400 }); }
function periodFrom(query) {
  const period = query.period === undefined ? 'week' : query.period;
  if (!['week', 'month', 'all'].includes(period)) throw invalid('Periode harus week, month, atau all.');
  return period;
}
function programFrom(query) {
  if (query.program_id === undefined || query.program_id === '') return undefined;
  if (typeof query.program_id !== 'string' || query.program_id.trim().length > 128 || !query.program_id.trim()) throw invalid('Filter program tidak valid.');
  return query.program_id.trim();
}

exports.getSummary = async (req, res, next) => {
  try { return res.json({ data: await services.getSummary(req.access, { period: periodFrom(req.query) }) }); }
  catch (error) { return next(error); }
};
exports.getQueue = async (req, res, next) => {
  try {
    const direktorat = req.params.direktorat.trim().toUpperCase();
    return res.json({ data: await services.getQueue(req.access, direktorat, { period: periodFrom(req.query), programId: programFrom(req.query) }) });
  } catch (error) { return next(error); }
};
exports.getCountsByProgram = async (req, res, next) => {
  try {
    if (typeof req.query.program_ids !== 'string') throw invalid('Parameter program_ids wajib diisi.');
    const ids = [...new Set(req.query.program_ids.split(',').map((id) => id.trim()))];
    if (!ids.length || ids.length > 100 || ids.some((id) => !id || id.length > 128)) throw invalid('Isi program_ids dengan 1 sampai 100 ID program.');
    return res.json({ data: await services.getCountsByProgram(req.access, ids) });
  } catch (error) { return next(error); }
};
