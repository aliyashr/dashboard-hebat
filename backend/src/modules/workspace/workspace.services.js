const prisma = require('../../config/prisma');
const { logActivity } = require('../../lib/activityLog');

const userRef = (u) => u && ({ id: u.id, name: u.name });
const jakartaToday = () => new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date()) + 'T00:00:00.000Z');
const dateOnly = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const value = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw fail('Format tanggal tidak valid.');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw fail('Tanggal tidak valid.');
  return date;
};
const isoDate = (v) => v ? new Date(v).toISOString().slice(0, 10) : null;
const fail = (message, statusCode = 400) => Object.assign(new Error(message), { statusCode });
const assertObject = (value) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw fail('Data yang dikirim tidak valid.');
  return value;
};
const unitRoles = (a, id) => a.memberships.filter((m) => m.unitId === id).map((m) => m.role);
const visible = (a, id) => a.visibleUnitIds.has(id);
const coordinator = (a, id) => a.editableUnitIds.has(id);
const member = (a, id) => a.memberUnitIds.has(id);
async function getUnit(id, a, status = 404) {
  const unit = await prisma.orgUnit.findFirst({
    where: { id, isActive: true, hasWorkspace: true },
    include: { parent: { select: { name: true } } },
  });
  if (!unit || !visible(a, id)) throw fail('Unit tidak ditemukan.', status);
  return unit;
}
function lateTask(t) { return t.status !== 'SELESAI' && t.dueDate && t.dueDate < jakartaToday(); }
function taskPermissions(t, a) {
  const roles = unitRoles(a, t.unitId);
  const own = t.createdById === a.userId;
  const assigned = t.picUserId === a.userId || t.supporters?.some((s) => s.userId === a.userId);
  return { can_edit_fields: coordinator(a, t.unitId) ? ['title','description','picUserId','supporterUserIds','dueDate','milestoneId','subdivisionId','status'] : own ? ['title','description','picUserId','supporterUserIds','dueDate','milestoneId','subdivisionId','status'] : assigned ? ['description','status'] : [], can_delete: coordinator(a, t.unitId) || own, roles };
}
function taskOut(t, a) {
  const p = taskPermissions(t, a);
  return { id:t.id, unit_id:t.unitId, title:t.title, description:t.description, status:t.status, pic:userRef(t.pic), supporters:(t.supporters||[]).map(x=>userRef(x.user)), due_date:isoDate(t.dueDate), is_late:Boolean(lateTask(t)), milestone:t.milestone?{id:t.milestone.id,title:t.milestone.title,is_archived:Boolean(t.milestone.archivedAt)}:null, subdivision:t.subdivision?{id:t.subdivision.id,name:t.subdivision.name}:null, sort_order:t.sortOrder, completed_at:t.completedAt?.toISOString()||null, created_by:userRef(t.createdBy), created_at:t.createdAt.toISOString(), updated_at:t.updatedAt.toISOString(), permissions:{can_edit_fields:p.can_edit_fields,can_delete:p.can_delete} };
}
const taskInclude = { pic:{select:{id:true,name:true}}, supporters:{include:{user:{select:{id:true,name:true}}}}, milestone:{select:{id:true,title:true,archivedAt:true}}, subdivision:{select:{id:true,name:true}}, createdBy:{select:{id:true,name:true}} };
async function unitProgress(unitIds) {
  const rows = await prisma.workTask.findMany({ where:{unitId:{in:unitIds},archivedAt:null}, select:{unitId:true,status:true,dueDate:true} });
  const map = new Map(unitIds.map(id=>[id,{total:0,done:0,percent:0,late:0}]));
  for (const t of rows) { const p=map.get(t.unitId); p.total++; if(t.status==='SELESAI')p.done++; if(lateTask(t))p.late++; }
  for(const p of map.values())p.percent=p.total?Math.round(p.done*100/p.total):0;
  return map;
}
function unitCard(u, a, progress) {
  const role=unitRoles(a,u.id)[0]||null;
  return {id:u.id,name:u.name,code:u.code,type:u.type,parent_name:u.parent?.name||null,my_role:role,access:member(a,u.id)?'EDIT':'READ',progress:progress.get(u.id)||{total:0,done:0,percent:0,late:0}};
}
// ---------------------------------------------------------------------------
// Milestone mendatang (daftar "Milestone mendatang" di halaman Ruang Kerja)
// ---------------------------------------------------------------------------
const DAY_MS = 86400000;
const UPCOMING_DAYS = [7, 14];

/** Milestone aktif dengan target >= hari ini (Jakarta), opsional sampai `until`, beserta progres tugasnya. */
async function upcomingMilestoneRows(unitIds, { until } = {}) {
  if (!unitIds.length) return [];
  const today = jakartaToday();
  return prisma.milestone.findMany({
    where: { unitId: { in: unitIds }, archivedAt: null, targetDate: { gte: today, ...(until ? { lte: until } : {}) } },
    select: { id: true, unitId: true, title: true, targetDate: true, tasks: { where: { archivedAt: null }, select: { status: true } } },
    orderBy: [{ targetDate: 'asc' }, { title: 'asc' }],
  });
}

function milestoneSummary(m) {
  const total = m.tasks.length;
  const done = m.tasks.filter((t) => t.status === 'SELESAI').length;
  return {
    id: m.id,
    title: m.title,
    target_date: isoDate(m.targetDate),
    days_left: Math.round((Date.parse(`${isoDate(m.targetDate)}T00:00:00.000Z`) - jakartaToday().getTime()) / DAY_MS),
    progress: { total, done, percent: total ? Math.round((done * 100) / total) : 0 },
    is_complete: total > 0 && done === total,
  };
}

/**
 * Milestone yang jatuh tempo dalam `days` hari ke depan (termasuk hari ini) di semua tim yang terlihat,
 * dikelompokkan per tim. Tim saya lebih dulu, lalu tim dengan milestone paling dekat.
 */
async function listUpcomingMilestones(a, days = 14) {
  const span = Number(days);
  if (!UPCOMING_DAYS.includes(span)) throw fail('Rentang hari harus 7 atau 14.');
  const today = jakartaToday();
  const until = new Date(today.getTime() + span * DAY_MS);
  const units = await prisma.orgUnit.findMany({
    where: { id: { in: [...a.visibleUnitIds] }, isActive: true, hasWorkspace: true },
    select: { id: true, name: true },
  });
  const rows = await upcomingMilestoneRows(units.map((u) => u.id), { until });
  const byUnit = new Map();
  for (const m of rows) {
    if (!byUnit.has(m.unitId)) byUnit.set(m.unitId, []);
    byUnit.get(m.unitId).push(milestoneSummary(m));
  }
  const teams = units
    .filter((u) => byUnit.has(u.id))
    .map((u) => ({ unit: { id: u.id, name: u.name }, mine: member(a, u.id), milestones: byUnit.get(u.id) }))
    .sort((x, y) => Number(y.mine) - Number(x.mine)
      || x.milestones[0].target_date.localeCompare(y.milestones[0].target_date)
      || x.unit.name.localeCompare(y.unit.name));
  return { days: span, start: isoDate(today), end: isoDate(until), total: rows.length, teams };
}

async function listUnits(a, search='') {
  const units=await prisma.orgUnit.findMany({where:{id:{in:[...a.visibleUnitIds]},isActive:true,hasWorkspace:true},include:{parent:{select:{id:true,name:true,type:true,parent:{select:{id:true,name:true,type:true,parent:{select:{id:true,name:true,type:true,parent:{select:{id:true,name:true,type:true}}}}}}}}},orderBy:[{sortOrder:'asc'},{name:'asc'}]});
  const q=String(search).trim().toLocaleLowerCase();
  const filtered=q?units.filter(u=>{
    const names=[u.name];
    let parent=u.parent;
    while(parent){names.push(parent.name);parent=parent.parent;}
    return names.join(' ').toLocaleLowerCase().includes(q);
  }):units;
  const ids=filtered.map(u=>u.id);
  const progress=await unitProgress(ids);
  // Grup organisasi (direktorat/sekretariat terdekat) tiap unit; ikut dikirim sebagai `group` (aditif).
  const groupOf=(u)=>{let group=u.parent;while(group && !['DIREKTORAT','SEKRETARIAT'].includes(group.type)) group=group.parent;return group;};
  // Aditif: `group` (grup organisasi terdekat) agar tim saya dan tim lain bisa disusun per grup.
  const card=(u)=>{const g=groupOf(u);return {...unitCard(u,a,progress),group:g?{id:g.id,name:g.name,type:g.type}:null};};
  const myTeams=filtered.filter(u=>member(a,u.id)).map(card);
  const groupsMap=new Map();
  for(const u of filtered.filter(u=>!member(a,u.id))){
    const group=groupOf(u);
    if(!group) continue;
    if(!groupsMap.has(group.id))groupsMap.set(group.id,{unit_id:group.id,name:group.name,type:group.type,teams:[]});
    groupsMap.get(group.id).teams.push(card(u));
  }
  return {my_teams:myTeams,groups:[...groupsMap.values()]};
}
async function getUnitHeader(id,a){
  const u=await getUnit(id,a);
  // Urutan hasil harus sama dengan urutan kueri: [progres, subdivisi (unit anak), keanggotaan].
  const [progress,subdivisions,members]=await Promise.all([
    unitProgress([id]),
    prisma.orgUnit.findMany({where:{parentId:id,isActive:true},select:{id:true,name:true},orderBy:[{sortOrder:'asc'},{name:'asc'}]}),
    prisma.unitMembership.findMany({where:{unitId:id,user:{isActive:true}},include:{user:{select:{id:true,name:true}}},orderBy:{user:{name:'asc'}}}),
  ]);
  const path=[];
  let parentId=u.parentId;
  while(parentId){
    const parent=await prisma.orgUnit.findUnique({where:{id:parentId},select:{id:true,name:true,parentId:true}});
    if(!parent) break;
    path.unshift({id:parent.id,name:parent.name});
    parentId=parent.parentId;
  }
  return {...unitCard(u,a,progress),path:[...path,{id:u.id,name:u.name}],coordinators:members.filter(m=>m.role==='KOORDINATOR').map(m=>userRef(m.user)),member_count:members.length,subdivisions:subdivisions.map(x=>({id:x.id,name:x.name})),capabilities:{can_create_task:coordinator(a,id)||(member(a,id)&&u.taskCreatePolicy==='SEMUA_ANGGOTA'),can_manage_milestones:coordinator(a,id),can_manage_links:coordinator(a,id),can_reorder:coordinator(a,id)||(member(a,id)&&u.taskCreatePolicy==='SEMUA_ANGGOTA')}};
}
async function listMembers(id,a){await getUnit(id,a);return (await prisma.unitMembership.findMany({where:{unitId:id,user:{isActive:true}},include:{user:{select:{id:true,name:true}}},orderBy:{user:{name:'asc'}}})).map(m=>({...userRef(m.user),role:m.role}));}
function periodBounds(period='week'){
  if(period==='all')return {};
  const now=jakartaToday();
  const day=(now.getUTCDay()+6)%7;
  const start=new Date(now);
  start.setUTCDate(now.getUTCDate()-(period==='week'?day:now.getUTCDate()-1));
  const end=period==='week'?new Date(start):new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0));
  if(period==='week')end.setUTCDate(start.getUTCDate()+6);
  return {gte:start,lte:end};
}
async function listTasks(id,a,q={}){
  await getUnit(id,a);
  const period=q.period||'week';
  if(!['week','month','all'].includes(period))throw fail('Periode tugas tidak valid.');
  if(q.sort&&!['sort_order','due_date','status'].includes(q.sort))throw fail('Pengurutan tugas tidak valid.');
  if(q.status&&!['BELUM_MULAI','BERJALAN','SELESAI'].includes(q.status))throw fail('Status tugas tidak valid.');
  const where={unitId:id,archivedAt:null};
  if(period!=='all')where.dueDate=periodBounds(period);
  if(q.pic_user_id)where.OR=[{picUserId:q.pic_user_id},{supporters:{some:{userId:q.pic_user_id}}}];
  if(q.milestone_id)where.milestoneId=q.milestone_id;
  if(q.status)where.status=q.status;
  if(q.search){
    const search=String(q.search).trim();
    if(search)where.AND=[{OR:[{title:{contains:search,mode:'insensitive'}},{description:{contains:search,mode:'insensitive'}}]}];
  }
  const page=Math.max(1,Number.parseInt(q.page,10)||1);
  const limit=Math.min(Math.max(1,Number.parseInt(q.limit,10)||50),100);
  const [rows,total,done,late]=await Promise.all([
    prisma.workTask.findMany({where,include:taskInclude,orderBy:q.sort==='due_date'?[{dueDate:'asc'},{sortOrder:'asc'}]:q.sort==='status'?[{status:'asc'},{sortOrder:'asc'}]:[{sortOrder:'asc'},{createdAt:'desc'}],skip:(page-1)*limit,take:limit}),
    prisma.workTask.count({where}),
    prisma.workTask.count({where:{...where,status:'SELESAI'}}),
    prisma.workTask.count({where:{...where,status:{not:'SELESAI'},dueDate:{lt:jakartaToday()}}}),
  ]);
  return {data:rows.map(t=>taskOut(t,a)),meta:{page,limit,total},counts:{total,done,late}};
}
async function assertMembers(unitId, ids){
  if(!Array.isArray(ids))throw fail('Daftar anggota tidak valid.');
  const unique=[...new Set(ids)];
  if(unique.length!==ids.length)throw fail('Anggota pendukung tidak boleh duplikat.');
  const rows=await prisma.unitMembership.findMany({where:{unitId,userId:{in:unique},role:{in:['KOORDINATOR','ANGGOTA']},user:{isActive:true}},select:{userId:true}});
  if(rows.length!==unique.length)throw fail('PIC dan anggota pendukung harus anggota aktif unit.');
}
// Subdivisi = unit anak langsung yang aktif dari unit pemilik tugas (Tahap 3).
async function assertSubdivision(unitId,subdivisionId){
  if(subdivisionId===null||subdivisionId===undefined||subdivisionId==='')return null;
  if(typeof subdivisionId!=='string')throw fail('Subdivisi tidak valid.');
  const s=await prisma.orgUnit.findFirst({where:{id:subdivisionId,parentId:unitId,isActive:true},select:{id:true}});
  if(!s)throw fail('Subdivisi tidak valid untuk unit ini.');
  return s.id;
}
async function loadTask(id,a){const t=await prisma.workTask.findFirst({where:{id,archivedAt:null},include:taskInclude});if(!t||!visible(a,t.unitId))throw fail('Tugas tidak ditemukan.',404);return t;}
async function createTask(id,a,b){
  b=assertObject(b);
  const u=await getUnit(id,a);
  if(!coordinator(a,id)&&!(member(a,id)&&u.taskCreatePolicy==='SEMUA_ANGGOTA'))throw fail('Anda tidak berwenang membuat tugas.',403);
  if(!b.title?.trim()||!b.picUserId)throw fail('Judul dan PIC utama wajib diisi.');
  if(b.status!==undefined&&!['BELUM_MULAI','BERJALAN','SELESAI'].includes(b.status))throw fail('Status tugas tidak valid.');
  const supporters=b.supporterUserIds??[];
  await assertMembers(id,[b.picUserId,...supporters]);
  if(b.milestoneId){
    const m=await prisma.milestone.findFirst({where:{id:b.milestoneId,unitId:id,archivedAt:null}});
    if(!m)throw fail('Milestone tidak ditemukan.');
  }
  const subdivisionId=await assertSubdivision(id,b.subdivisionId);
  const sort=await prisma.workTask.aggregate({where:{unitId:id,archivedAt:null},_max:{sortOrder:true}});
  const t=await prisma.workTask.create({
    data:{unitId:id,title:b.title.trim(),description:b.description||null,picUserId:b.picUserId,dueDate:dateOnly(b.dueDate),milestoneId:b.milestoneId||null,subdivisionId,status:b.status||'BELUM_MULAI',completedAt:b.status==='SELESAI'?new Date():null,createdById:a.userId,sortOrder:(sort._max.sortOrder||0)+1,supporters:{create:supporters.map(userId=>({userId}))}},
    include:taskInclude,
  });
  await logActivity({actorId:a.userId,action:'task.create',entityType:'WorkTask',entityId:t.id,unitId:id,summary:`membuat tugas "${t.title}"`});
  return taskOut(t,a);
}
async function getTask(id,a){const t=await loadTask(id,a);const activity=await prisma.activityLog.findMany({where:{entityType:'WorkTask',entityId:id,unitId:t.unitId},include:{actor:{select:{id:true,name:true}}},orderBy:{createdAt:'desc'},take:10});return {...taskOut(t,a),activity:activity.map(x=>({id:x.id,actor:userRef(x.actor),summary:x.summary,created_at:x.createdAt.toISOString()}))};}
async function updateTask(id,a,b){
  b=assertObject(b);
  const t=await loadTask(id,a);
  const p=taskPermissions(t,a);
  const map={title:'title',description:'description',picUserId:'picUserId',supporterUserIds:'supporterUserIds',dueDate:'dueDate',milestoneId:'milestoneId',subdivisionId:'subdivisionId',status:'status'};
  const submitted=Object.keys(map).filter(k=>Object.hasOwn(b,k));
  const denied=submitted.filter(k=>!p.can_edit_fields.includes(k));
  if(denied.length)throw fail(`Anda tidak berwenang mengubah field: ${denied.join(', ')}.`,403);
  if(submitted.length===0)throw fail('Tidak ada perubahan yang dikirim.');
  if(b.title!==undefined&&!String(b.title).trim())throw fail('Judul tugas wajib diisi.');
  if(b.status!==undefined&&!['BELUM_MULAI','BERJALAN','SELESAI'].includes(b.status))throw fail('Status tugas tidak valid.');
  if(b.picUserId!==undefined||b.supporterUserIds!==undefined){
    await assertMembers(t.unitId,[b.picUserId||t.picUserId,...(b.supporterUserIds??t.supporters.map(s=>s.userId))]);
  }
  if(b.milestoneId){
    const m=await prisma.milestone.findFirst({where:{id:b.milestoneId,unitId:t.unitId,archivedAt:null}});
    if(!m)throw fail('Milestone tidak ditemukan.');
  }
  if(Object.hasOwn(b,'subdivisionId'))b.subdivisionId=await assertSubdivision(t.unitId,b.subdivisionId);
  const data={updatedById:a.userId};
  for(const k of submitted){
    if(k==='supporterUserIds')continue;
    data[map[k]]=k==='dueDate'?dateOnly(b[k]):(k==='milestoneId'||k==='subdivisionId')?(b[k]||null):k==='title'?String(b[k]).trim():b[k];
  }
  if(b.status!==undefined)data.completedAt=b.status==='SELESAI'?new Date():null;
  const updated=await prisma.$transaction(async tx=>{
    if(submitted.includes('supporterUserIds'))await tx.workTaskSupporter.deleteMany({where:{taskId:id}});
    return tx.workTask.update({
      where:{id},
      data:{...data,...(submitted.includes('supporterUserIds')?{supporters:{create:b.supporterUserIds.map(userId=>({userId}))}}:{})},
      include:taskInclude,
    });
  });
  const action=b.status!==undefined?'task.status':'task.update';
  await logActivity({actorId:a.userId,action,entityType:'WorkTask',entityId:id,unitId:t.unitId,summary:`memperbarui tugas "${t.title}"`,metadata:{fields:submitted}});
  return taskOut(updated,a);
}
async function archiveTask(id,a){const t=await loadTask(id,a);if(!taskPermissions(t,a).can_delete)throw fail('Anda tidak berwenang menghapus tugas.',403);const now=new Date();await prisma.workTask.update({where:{id},data:{archivedAt:now,archivedById:a.userId}});await logActivity({actorId:a.userId,action:'task.archive',entityType:'WorkTask',entityId:id,unitId:t.unitId,summary:`mengarsipkan tugas "${t.title}"`});return{id,archived_at:now.toISOString()};}
function milestoneOut(m){const ts=m.tasks||[];const total=ts.length,done=ts.filter(t=>t.status==='SELESAI').length,percent=total?Math.round(done*100/total):0;return{id:m.id,unit_id:m.unitId,title:m.title,description:m.description,target_date:isoDate(m.targetDate),sort_order:m.sortOrder,progress:{total,done,percent},is_late:m.targetDate<jakartaToday()&&percent<100,active_task_count:ts.filter(t=>t.status!=='SELESAI').length,can_delete:!ts.some(t=>t.status!=='SELESAI')};}
const milestoneInclude={tasks:{where:{archivedAt:null},select:{status:true}}};
async function listMilestones(id,a,includeArchived){await getUnit(id,a);return(await prisma.milestone.findMany({where:{unitId:id,...(includeArchived?{}:{archivedAt:null})},include:milestoneInclude,orderBy:[{sortOrder:'asc'},{targetDate:'asc'}]})).map(milestoneOut);}
async function createMilestone(id,a,b){b=assertObject(b);await getUnit(id,a);if(!coordinator(a,id))throw fail('Hanya koordinator yang dapat mengelola milestone.',403);if(!b.title?.trim()||!b.targetDate)throw fail('Judul dan tanggal target wajib diisi.');const targetDate=dateOnly(b.targetDate);const max=await prisma.milestone.aggregate({where:{unitId:id,archivedAt:null},_max:{sortOrder:true}});const m=await prisma.milestone.create({data:{unitId:id,title:b.title.trim(),description:b.description||null,targetDate,sortOrder:b.sortOrder??((max._max.sortOrder||0)+1),createdById:a.userId},include:milestoneInclude});await logActivity({actorId:a.userId,action:'milestone.create',entityType:'Milestone',entityId:m.id,unitId:id,summary:`membuat milestone "${m.title}"`});return milestoneOut(m);}
async function loadMilestone(id,a){const m=await prisma.milestone.findFirst({where:{id,archivedAt:null},include:milestoneInclude});if(!m||!visible(a,m.unitId))throw fail('Milestone tidak ditemukan.',404);return m;}
async function updateMilestone(id,a,b){b=assertObject(b);const m=await loadMilestone(id,a);if(!coordinator(a,m.unitId))throw fail('Hanya koordinator yang dapat mengelola milestone.',403);const data={};if(b.title!==undefined){data.title=String(b.title).trim();if(!data.title)throw fail('Judul milestone wajib diisi.');}if(b.description!==undefined)data.description=b.description||null;if(b.targetDate!==undefined){data.targetDate=dateOnly(b.targetDate);if(!data.targetDate)throw fail('Tanggal target wajib diisi.');}if(b.sortOrder!==undefined){data.sortOrder=Number(b.sortOrder);if(!Number.isInteger(data.sortOrder)||data.sortOrder<0)throw fail('Urutan milestone tidak valid.');}if(!Object.keys(data).length)throw fail('Tidak ada perubahan yang dikirim.');const u=await prisma.milestone.update({where:{id},data,include:milestoneInclude});await logActivity({actorId:a.userId,action:'milestone.update',entityType:'Milestone',entityId:id,unitId:m.unitId,summary:`memperbarui milestone "${m.title}"`});return milestoneOut(u);}
async function archiveMilestone(id,a){const m=await loadMilestone(id,a);if(!coordinator(a,m.unitId))throw fail('Hanya koordinator yang dapat mengelola milestone.',403);if(m.tasks.some(t=>t.status!=='SELESAI'))throw fail('Milestone masih memiliki tugas aktif.',409);const now=new Date();await prisma.milestone.update({where:{id},data:{archivedAt:now,archivedById:a.userId}});await logActivity({actorId:a.userId,action:'milestone.archive',entityType:'Milestone',entityId:id,unitId:m.unitId,summary:`mengarsipkan milestone "${m.title}"`});return{id,archived_at:now.toISOString()};}
async function getCalendar(id,a,q){await getUnit(id,a);const from=dateOnly(q.from),to=dateOnly(q.to);if(!from||!to||to<from||((to-from)/86400000)>61)throw fail('Rentang kalender wajib valid dan maksimal 62 hari.');const [tasks,miles]=await Promise.all([prisma.workTask.findMany({where:{unitId:id,archivedAt:null,dueDate:{gte:from,lte:to},...(q.pic_user_id?{OR:[{picUserId:q.pic_user_id},{supporters:{some:{userId:q.pic_user_id}}}]}:{})},include:taskInclude}),prisma.milestone.findMany({where:{unitId:id,archivedAt:null,targetDate:{gte:from,lte:to}},include:milestoneInclude})]);return [...tasks.map(t=>({type:'TASK',id:t.id,title:t.title,date:isoDate(t.dueDate),status:t.status,is_late:Boolean(lateTask(t)),pic:userRef(t.pic)})),...miles.map(m=>({type:'MILESTONE',id:m.id,title:m.title,date:isoDate(m.targetDate),status:null,is_late:milestoneOut(m).is_late}))].sort((x,y)=>x.date.localeCompare(y.date));}
function effectivePolicy(l,g){return l.editPolicy||g?.editPolicy||'KOORDINATOR';}
function linkOut(l,a,g){return{id:l.id,title:l.title,url:l.url,description:l.description,platform:l.platform,is_pinned:l.isPinned,group_id:l.groupId,sort_order:l.sortOrder,edit_policy_effective:effectivePolicy(l,g),can_edit:coordinator(a,l.unitId)||member(a,l.unitId)&&effectivePolicy(l,g)==='SEMUA_ANGGOTA',created_by:userRef(l.createdBy)};}
async function listLinks(id,a){await getUnit(id,a);const [groups,links]=await Promise.all([prisma.workLinkGroup.findMany({where:{unitId:id,archivedAt:null},orderBy:{sortOrder:'asc'}}),prisma.workLink.findMany({where:{unitId:id,archivedAt:null},include:{createdBy:{select:{id:true,name:true}}},orderBy:[{isPinned:'desc'},{sortOrder:'asc'}]})]);const gm=new Map(groups.map(g=>[g.id,g]));const out=links.map(l=>linkOut(l,a,gm.get(l.groupId)));return{pinned:out.filter(l=>l.is_pinned),groups:groups.map(g=>({id:g.id,name:g.name,edit_policy:g.editPolicy,can_edit:coordinator(a,id),links:out.filter(l=>l.group_id===g.id)})),ungrouped:out.filter(l=>!l.group_id)};}
async function createLinkGroup(id,a,b){b=assertObject(b);await getUnit(id,a);if(!coordinator(a,id))throw fail('Hanya koordinator yang dapat mengelola grup tautan.',403);if(!b.name?.trim())throw fail('Nama grup wajib diisi.');if(b.editPolicy&&!['KOORDINATOR','SEMUA_ANGGOTA'].includes(b.editPolicy))throw fail('Kebijakan edit grup tidak valid.');const max=await prisma.workLinkGroup.aggregate({where:{unitId:id,archivedAt:null},_max:{sortOrder:true}});const g=await prisma.workLinkGroup.create({data:{unitId:id,name:b.name.trim(),editPolicy:b.editPolicy||'KOORDINATOR',sortOrder:(max._max.sortOrder||0)+1}});await logActivity({actorId:a.userId,action:'link_group.create',entityType:'WorkLinkGroup',entityId:g.id,unitId:id,summary:`membuat grup tautan "${g.name}"`});return{id:g.id,name:g.name,edit_policy:g.editPolicy,can_edit:true,links:[]};}
async function loadGroup(id,a){const g=await prisma.workLinkGroup.findFirst({where:{id,archivedAt:null}});if(!g||!visible(a,g.unitId))throw fail('Grup tautan tidak ditemukan.',404);return g;}
async function updateLinkGroup(id,a,b){b=assertObject(b);const g=await loadGroup(id,a);if(!coordinator(a,g.unitId))throw fail('Hanya koordinator yang dapat mengelola grup tautan.',403);const data={};if(b.name!==undefined){data.name=String(b.name).trim();if(!data.name)throw fail('Nama grup wajib diisi.');}if(b.editPolicy!==undefined){if(!['KOORDINATOR','SEMUA_ANGGOTA'].includes(b.editPolicy))throw fail('Kebijakan edit grup tidak valid.');data.editPolicy=b.editPolicy;}if(!Object.keys(data).length)throw fail('Tidak ada perubahan yang dikirim.');const u=await prisma.workLinkGroup.update({where:{id},data});await logActivity({actorId:a.userId,action:'link_group.update',entityType:'WorkLinkGroup',entityId:id,unitId:g.unitId,summary:`memperbarui grup tautan "${g.name}"`});return{id:u.id,name:u.name,edit_policy:u.editPolicy,can_edit:true,links:[]};}
async function archiveLinkGroup(id,a){const g=await loadGroup(id,a);if(!coordinator(a,g.unitId))throw fail('Hanya koordinator yang dapat mengelola grup tautan.',403);await prisma.$transaction([prisma.workLinkGroup.update({where:{id},data:{archivedAt:new Date(),archivedById:a.userId}}),prisma.workLink.updateMany({where:{groupId:id,archivedAt:null},data:{groupId:null}})]);await logActivity({actorId:a.userId,action:'link_group.archive',entityType:'WorkLinkGroup',entityId:id,unitId:g.unitId,summary:`mengarsipkan grup tautan "${g.name}"`});return{id};}
async function loadLink(id,a){const l=await prisma.workLink.findFirst({where:{id,archivedAt:null},include:{createdBy:{select:{id:true,name:true}},group:true}});if(!l||!visible(a,l.unitId))throw fail('Tautan tidak ditemukan.',404);return l;}
function linkCanEdit(l,a){return coordinator(a,l.unitId)||member(a,l.unitId)&&effectivePolicy(l,l.group)==='SEMUA_ANGGOTA';}
function parseHttpUrl(value){
  let url;
  try { url=new URL(value); } catch { throw fail('URL tautan tidak valid.'); }
  if(!['http:','https:'].includes(url.protocol))throw fail('URL harus menggunakan http:// atau https://.');
  return url;
}
function platformFor(url){
  const parsed=parseHttpUrl(url);
  const host=parsed.hostname.toLowerCase();
  if(host==='docs.google.com'&&parsed.pathname.startsWith('/spreadsheets'))return'GOOGLE_SHEETS';
  if(host==='docs.google.com'&&parsed.pathname.startsWith('/presentation'))return'GOOGLE_SLIDES';
  if(host==='docs.google.com'&&parsed.pathname.startsWith('/forms'))return'GOOGLE_FORMS';
  if(host==='docs.google.com')return'GOOGLE_DOCS';
  if(host==='drive.google.com')return'GOOGLE_DRIVE';
  if(host==='canva.com'||host.endsWith('.canva.com'))return'CANVA';
  return'LAINNYA';
}
async function createLink(id,a,b){
  b=assertObject(b);
  const unit=await getUnit(id,a);
  if(!b.title?.trim())throw fail('Judul tautan wajib diisi.');
  let g=null;
  if(b.groupId){
    g=await prisma.workLinkGroup.findFirst({where:{id:b.groupId,unitId:id,archivedAt:null}});
    if(!g)throw fail('Grup tautan tidak ditemukan.');
  }
  if(!coordinator(a,id)&&!(member(a,id)&&g?.editPolicy==='SEMUA_ANGGOTA'))throw fail('Anda tidak berwenang menambahkan tautan.',403);
  if((b.isPinned!==undefined||b.editPolicy!==undefined)&&!coordinator(a,id))throw fail('Hanya koordinator yang dapat mengatur pin dan kebijakan edit.',403);
  if(b.editPolicy!==undefined&&b.editPolicy!==null&&!['KOORDINATOR','SEMUA_ANGGOTA'].includes(b.editPolicy))throw fail('Kebijakan edit tautan tidak valid.');
  const url=parseHttpUrl(b.url);
  const l=await prisma.workLink.create({data:{unitId:id,groupId:b.groupId||null,title:b.title.trim(),url:url.toString(),description:b.description||null,platform:platformFor(url.toString()),isPinned:Boolean(b.isPinned),editPolicy:b.editPolicy||null,createdById:a.userId},include:{createdBy:{select:{id:true,name:true}},group:true}});
  await logActivity({actorId:a.userId,action:'link.create',entityType:'WorkLink',entityId:l.id,unitId:id,summary:`menambahkan tautan "${l.title}"`});
  return linkOut(l,a,g);
}
async function updateLink(id,a,b){
  b=assertObject(b);
  const l=await loadLink(id,a);
  if(!linkCanEdit(l,a))throw fail('Anda tidak berwenang mengubah tautan ini.',403);
  if((b.isPinned!==undefined||b.editPolicy!==undefined)&&!coordinator(a,l.unitId))throw fail('Hanya koordinator yang dapat mengatur pin dan kebijakan edit.',403);
  if(!coordinator(a,l.unitId)&&b.groupId!==undefined&&b.groupId!==l.groupId)throw fail('Anggota tidak dapat memindahkan tautan ke grup lain.',403);
  const data={};
  for(const k of ['title','url','description','groupId','isPinned','editPolicy'])if(b[k]!==undefined)data[k]=b[k];
  if(data.title!==undefined){data.title=String(data.title).trim();if(!data.title)throw fail('Judul tautan wajib diisi.');}
  if(data.url!==undefined){const url=parseHttpUrl(data.url);data.url=url.toString();data.platform=platformFor(data.url);}
  if(data.editPolicy!==undefined&&data.editPolicy!==null&&!['KOORDINATOR','SEMUA_ANGGOTA'].includes(data.editPolicy))throw fail('Kebijakan edit tautan tidak valid.');
  if(data.groupId){
    const g=await prisma.workLinkGroup.findFirst({where:{id:data.groupId,unitId:l.unitId,archivedAt:null}});
    if(!g)throw fail('Grup tautan tidak ditemukan.');
  }
  if(!Object.keys(data).length)throw fail('Tidak ada perubahan yang dikirim.');
  const u=await prisma.workLink.update({where:{id},data,include:{createdBy:{select:{id:true,name:true}},group:true}});
  await logActivity({actorId:a.userId,action:'link.update',entityType:'WorkLink',entityId:id,unitId:l.unitId,summary:`memperbarui tautan "${l.title}"`});
  return linkOut(u,a,u.group);
}
async function archiveLink(id,a){const l=await loadLink(id,a);if(!linkCanEdit(l,a))throw fail('Anda tidak berwenang menghapus tautan ini.',403);await prisma.workLink.update({where:{id},data:{archivedAt:new Date(),archivedById:a.userId}});await logActivity({actorId:a.userId,action:'link.archive',entityType:'WorkLink',entityId:id,unitId:l.unitId,summary:`mengarsipkan tautan "${l.title}"`});return{id};}
async function reorderTasks(id,a,ids){
  const u=await getUnit(id,a);
  if(!coordinator(a,id)&&!(member(a,id)&&u.taskCreatePolicy==='SEMUA_ANGGOTA'))throw fail('Anda tidak berwenang mengurutkan tugas.',403);
  if(!Array.isArray(ids)||ids.length!==new Set(ids).size)throw fail('Daftar tugas tidak valid.');
  const all=await prisma.workTask.findMany({where:{unitId:id,archivedAt:null},orderBy:[{sortOrder:'asc'},{createdAt:'asc'}],select:{id:true}});
  const allIds=all.map(task=>task.id);
  if(ids.some(taskId=>!allIds.includes(taskId)))throw fail('Urutan berisi tugas yang tidak valid.');
  const positions=ids.map(taskId=>allIds.indexOf(taskId)).sort((left,right)=>left-right);
  positions.forEach((position,index)=>{allIds[position]=ids[index];});
  await prisma.$transaction(allIds.map((taskId,index)=>prisma.workTask.update({where:{id:taskId},data:{sortOrder:index+1,updatedById:a.userId}})));
  await logActivity({actorId:a.userId,action:'task.reorder',entityType:'OrgUnit',entityId:id,unitId:id,summary:'mengubah urutan tugas'});
  return{updated:ids.length};
}
async function reorderLinks(id,a,ids,groupId){
  await getUnit(id,a);
  if(!coordinator(a,id))throw fail('Hanya koordinator yang dapat mengurutkan tautan.',403);
  if(!Array.isArray(ids))throw fail('Daftar tautan tidak valid.');
  const rows=await prisma.workLink.findMany({where:{id:{in:ids},unitId:id,archivedAt:null,groupId:groupId??null},select:{id:true}});
  if(rows.length!==ids.length||rows.length!==new Set(ids).size)throw fail('Urutan berisi tautan yang tidak valid.');
  await prisma.$transaction(ids.map((linkId,i)=>prisma.workLink.update({where:{id:linkId},data:{sortOrder:i+1}})));
  await logActivity({actorId:a.userId,action:'link.reorder',entityType:'OrgUnit',entityId:id,unitId:id,summary:'mengubah urutan tautan'});
  return{updated:ids.length};
}

module.exports={listUnits,listUpcomingMilestones,getUnitHeader,listMembers,listTasks,createTask,reorderTasks,getTask,updateTask,archiveTask,listMilestones,createMilestone,updateMilestone,archiveMilestone,getCalendar,listLinks,createLinkGroup,updateLinkGroup,archiveLinkGroup,createLink,updateLink,archiveLink,reorderLinks};
