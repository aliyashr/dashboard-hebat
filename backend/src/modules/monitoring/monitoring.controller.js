// File: monitoring.controller.js
// Monitoring khusus admin (redesign-milestone.md D.5).
const services = require('./monitoring.services');

const handle = (fn) => async (req, res, next) => {
  try {
    return res.json(await fn(req));
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getOverdueMilestones: handle(async (req) => {
    const { filters, data } = await services.getOverdueMilestones(req.access, req.query);
    return { data, meta: { filters } };
  }),
  getActivity: handle(async (req) => {
    const { filters, data, meta } = await services.getActivity(req.access, req.query);
    return { data, meta: { ...meta, filters } };
  }),
};
