// File: home.controller.js
// Milik Jalur E (Beranda). Kontrak: ARSITEKTUR.md bagian 5.6.
// Konvensi respons (ARSITEKTUR.md 5.1): { data }, error { message }.
// Semua endpoint hanya membaca data milik/terlihat oleh pengguna login (req.access); tidak ada permission khusus.
const services = require('./home.services');

function invalid(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function periodFrom(query, allowed = ['week', 'month', 'all']) {
  const period = query.period === undefined || query.period === '' ? 'week' : query.period;
  if (!allowed.includes(period)) {
    const list = allowed.length > 1 ? `${allowed.slice(0, -1).join(', ')} atau ${allowed.at(-1)}` : allowed[0];
    throw invalid(`Periode harus ${list}.`);
  }
  return period;
}

function limitFrom(query) {
  if (query.limit === undefined || query.limit === '') return 20;
  const limit = Number(query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw invalid('Limit harus bilangan bulat 1 sampai 50.');
  return limit;
}

const handle = (fn) => async (req, res, next) => {
  try {
    return res.json({ data: await fn(req) });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getSummary: handle((req) => services.getSummary(req.access, { period: periodFrom(req.query, ['week', 'month']) })),
  getMyWork: handle((req) => services.getMyWork(req.access, { period: periodFrom(req.query) })),
  getTasks: handle((req) => services.getTasks(req.access)),
  getProgramUpdates: handle((req) => services.getProgramUpdates(req.access)),
  getAttention: handle((req) => services.getAttention(req.access)),
  getActivity: handle((req) => services.getActivity(req.access, { limit: limitFrom(req.query) })),
};
