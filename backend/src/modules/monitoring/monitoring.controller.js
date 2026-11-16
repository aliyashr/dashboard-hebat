const services = require('./monitoring.services');
const handler = (fn) => async (req, res, next) => {
  try { res.json({ data: await fn(req) }); } catch (error) { next(error); }
};

module.exports = {
  getScope: handler((req) => services.getScope(req.access)),
  getOverview: handler((req) => services.getOverview(req.access, req.query)),
  getAttentionDetail: handler((req) => services.getAttentionDetail(req.access, req.params.kind, req.query)),
  getTeam: handler((req) => services.getTeam(req.access, req.params.unitId, req.query)),
  getTrend: handler((req) => services.getTrend(req.access, req.query)),
};
