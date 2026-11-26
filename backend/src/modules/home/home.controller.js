// File: home.controller.js
// Beranda (redesign-milestone.md D.1). Respons { data }, error { message }.
const services = require('./home.services');
const activity = require('./home.activity');

module.exports = {
  getHome: async (req, res, next) => {
    try {
      return res.json({ data: await services.getHome(req.access, { unitId: req.query.unit_id || undefined }) });
    } catch (error) {
      return next(error);
    }
  },
  getActivity: async (req, res, next) => {
    try {
      return res.json({ data: await activity.getActivity(req.access, { since: req.query.since || undefined }) });
    } catch (error) {
      return next(error);
    }
  },
};
