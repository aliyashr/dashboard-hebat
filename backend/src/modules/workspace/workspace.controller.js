const service = require('./workspace.services');
const milestoneService = require('../milestone/milestone.services');
const board = require('./workspace.board');
const run = (fn, status = 200, message = 'Berhasil.') => async (req, res, next) => {
  try { const data = await fn(req); return res.status(status).json(status === 200 ? { data } : { message, data }); }
  catch (error) { return next(error); }
};
const a = (r) => r.access;
module.exports = {
  listUnits:run(r=>service.listUnits(a(r),r.query.search)),listMainUnits:run(r=>board.listMainUnits(a(r))),listTeams:run(r=>board.listTeams(r.params.unitId,a(r))),getBoard:run(r=>board.getBoard(r.params.unitId,a(r))),listUpcomingMilestones:run(r=>service.listUpcomingMilestones(a(r),r.query.days??14)),getUnit:run(r=>service.getUnitHeader(r.params.unitId,a(r))),listUnitMembers:run(r=>service.listMembers(r.params.unitId,a(r))),listPicOptions:run(r=>service.listPicOptions(r.params.unitId,a(r))),
  listTasks:async (req,res,next)=>{try{return res.json(await service.listTasks(req.params.unitId,a(req),req.query));}catch(error){return next(error);}},
  createTask:run(r=>service.createTask(r.params.unitId,a(r),r.body),201,'Tugas berhasil dibuat.'),reorderTasks:run(r=>service.reorderTasks(r.params.unitId,a(r),r.body.taskIds)),
  getTask:run(r=>service.getTask(r.params.taskId,a(r))),updateTask:run(r=>service.updateTask(r.params.taskId,a(r),r.body)),archiveTask:run(r=>service.archiveTask(r.params.taskId,a(r))),assignTask:run(r=>service.assignTask(r.params.taskId,a(r),r.body)),
  listMilestones:run(r=>service.listMilestones(r.params.unitId,a(r),r.query.include_archived==='true')),createMilestone:run(r=>service.createMilestone(r.params.unitId,a(r),r.body),201,'Milestone berhasil dibuat.'),updateMilestone:run(r=>service.updateMilestone(r.params.id,a(r),r.body)),archiveMilestone:run(r=>service.archiveMilestone(r.params.id,a(r))),getMilestone:run(r=>service.getMilestoneDetail(r.params.id,a(r))),createMilestoneTask:run(r=>service.createTaskInMilestone(r.params.id,a(r),r.body),201,'To-do berhasil dibuat.'),completeStage:run(r=>milestoneService.completeStage(r.params.id,a(r))),
  getCalendar:run(r=>service.getCalendar(r.params.unitId,a(r),r.query)),listLinks:run(r=>service.listLinks(r.params.unitId,a(r))),createLinkGroup:run(r=>service.createLinkGroup(r.params.unitId,a(r),r.body),201,'Grup tautan berhasil dibuat.'),updateLinkGroup:run(r=>service.updateLinkGroup(r.params.id,a(r),r.body)),archiveLinkGroup:run(r=>service.archiveLinkGroup(r.params.id,a(r))),
  createLink:run(r=>service.createLink(r.params.unitId,a(r),r.body),201,'Tautan berhasil dibuat.'),updateLink:run(r=>service.updateLink(r.params.id,a(r),r.body)),archiveLink:run(r=>service.archiveLink(r.params.id,a(r))),reorderLinks:run(r=>service.reorderLinks(r.params.unitId,a(r),r.body.linkIds,r.body.groupId)),
};
