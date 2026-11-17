// File: program-plan.controller.js
const service = require('./program-plan.services');

/** GET -> { data }; mutasi -> { message, data }. Error diteruskan ke handler umum server.js. */
const handle = (fn, { status = 200, message } = {}) => async (req, res, next) => {
  try {
    const data = await fn(req);
    return res.status(status).json(message ? { message, data } : { data });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getMyTasks: handle((req) => service.getMyTasks(req.access, { includeDone: req.query.include_done === 'true' })),
  getContributablePrograms: handle((req) => service.getContributablePrograms(req.access)),
  getPlan: handle((req) => service.getPlan(req.params.programId, req.access)),
  getAssignees: handle((req) => service.getAssignees(req.params.programId, req.access)),

  createMilestone: handle((req) => service.createMilestone(req.params.programId, req.access, req.body), { status: 201, message: 'Milestone berhasil dibuat.' }),
  updateMilestone: handle((req) => service.updateMilestone(req.params.id, req.access, req.body), { message: 'Milestone berhasil diperbarui.' }),
  archiveMilestone: handle((req) => service.archiveMilestone(req.params.id, req.access), { message: 'Milestone berhasil dihapus.' }),

  createSubMilestone: handle((req) => service.createSubMilestone(req.params.id, req.access, req.body), { status: 201, message: 'Sub-milestone berhasil dibuat.' }),
  updateSubMilestone: handle((req) => service.updateSubMilestone(req.params.id, req.access, req.body), { message: 'Sub-milestone berhasil diperbarui.' }),
  archiveSubMilestone: handle((req) => service.archiveSubMilestone(req.params.id, req.access), { message: 'Sub-milestone berhasil dihapus.' }),

  createTask: handle((req) => service.createTask(req.params.id, req.access, req.body), { status: 201, message: 'Tugas berhasil dibuat.' }),
  updateTask: handle((req) => service.updateTask(req.params.id, req.access, req.body), { message: 'Tugas berhasil diperbarui.' }),
  archiveTask: handle((req) => service.archiveTask(req.params.id, req.access), { message: 'Tugas berhasil dihapus.' }),

  async guardAddDocument(req, res, next) {
    try {
      await service.assertCanAddDocument(req.params.id, req.access);
      return next();
    } catch (error) {
      return next(error);
    }
  },
  addDocument: handle((req) => service.addDocument(req.params.id, req.access, req.file), { status: 201, message: 'Dokumen berhasil diunggah.' }),
  archiveDocument: handle((req) => service.archiveDocument(req.params.id, req.access), { message: 'Dokumen berhasil dihapus.' }),
};
