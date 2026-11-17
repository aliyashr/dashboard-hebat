/*
 * Uji ujung-ke-ujung rencana kerja program (Program -> Milestone -> Sub-milestone -> Tugas) pada DB lokal.
 *
 *   npm run test:plan
 *
 * Membuat fixture sementara (2 program, 2 unit, beberapa akun), memeriksa relasi, progres, validasi
 * penugasan per direktorat, hak akses per peran (pengelola, pelihat, PIC, direktorat lain, tanpa izin),
 * dan proteksi berkas dokumen tugas. Semua fixture dan berkas dihapus di akhir.
 */
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { UPLOAD_DIR } = require('../backend/src/middlewares/upload.middleware');

const TAG = `plan-${Date.now()}`;
const PASSWORD = `Plan-${Date.now()}-pw`;
const SECRET = `RAHASIA-${TAG}`;
const created = { users: [], units: [], programs: [], files: [] };
const results = [];

const check = (label, ok, detail = '') => results.push({ label, ok: Boolean(ok), detail });
const expectStatus = (label, res, status) => check(label, res.status === status, `status ${res.status} ${res.status === status ? '' : res.text.slice(0, 200)}`);
const expectDenied = (label, res, allowed = [403, 404]) =>
  check(label, allowed.includes(res.status) && !res.text.includes(SECRET), `status ${res.status}${res.text.includes(SECRET) ? ' + DATA BOCOR' : ''}`);

async function call(api, route, { method = 'GET', token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${api}${route}`, { method, headers, body: form ?? (json !== undefined ? JSON.stringify(json) : undefined) });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, text: typeof data === 'string' ? data : JSON.stringify(data) };
}

async function makeUser(key, { memberships = [], permissions = [] } = {}) {
  const email = `${TAG}-${key}@example.test`;
  const user = await prisma.user.create({
    data: {
      name: `Plan ${key}`, email, passwordHash: await bcrypt.hash(PASSWORD, 10), role: null,
      permissions: { create: permissions.map(([permission, scopeDirektorat]) => ({ permission, scopeDirektorat })) },
      memberships: { create: memberships.map(([unitId, role]) => ({ unitId, role })) },
    },
  });
  created.users.push(user.id);
  return user;
}

async function makeUnit(code, name, parentCode) {
  const parent = await prisma.orgUnit.findUnique({ where: { code: parentCode } });
  const unit = await prisma.orgUnit.create({ data: { code, name, type: 'TIM', parentId: parent.id } });
  created.units.push(unit.id);
  return unit;
}

async function makeProgram(name, direktorat) {
  const program = await prisma.program.create({ data: { name, direktorat, sumberDana: 'DAPT', tahunAnggaran: 2026 } });
  created.programs.push(program.id);
  return program;
}

async function main() {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const api = `${origin}/api`;
  const login = async (user) => {
    const res = await call(api, '/login', { method: 'POST', json: { email: user.email, password: PASSWORD } });
    if (res.status !== 200) throw new Error(`login ${user.email}: ${res.status}`);
    return res.data.token;
  };

  try {
    // ------------------------------------------------------------------ fixture
    const unitDhk = await makeUnit(`${TAG}-dhk`, `Tim DHK ${TAG}`, 'dhk');
    const unitDppm = await makeUnit(`${TAG}-dppm`, `Tim DPPM ${TAG}`, 'dppm');
    const programDhk = await makeProgram(`Program ${SECRET}`, 'DHK');
    const programOther = await makeProgram(`Program lain ${SECRET}`, 'DHK');

    const users = {
      mgr: await makeUser('mgr', { permissions: [['PROGRAM_STAGE_UPDATE', 'DHK']] }),
      viewer: await makeUser('viewer', { permissions: [['PROGRAM_VIEW', 'DHK']] }),
      mgrDppm: await makeUser('mgrdppm', { permissions: [['PROGRAM_STAGE_UPDATE', 'DPPM']] }),
      pic: await makeUser('pic', { memberships: [[unitDhk.id, 'ANGGOTA']] }),
      outsider: await makeUser('outsider', { memberships: [[unitDppm.id, 'ANGGOTA']] }),
      noPerm: await makeUser('noperm'),
    };
    const T = {};
    for (const [key, user] of Object.entries(users)) T[key] = await login(user);

    // ------------------------------------------------------------------ struktur & validasi
    const ms = await call(api, `/program-plan/programs/${programDhk.id}/milestones`, { method: 'POST', token: T.mgr, json: { title: `Milestone ${SECRET}`, targetDate: '2026-12-31' } });
    expectStatus('pengelola membuat milestone', ms, 201);
    const msId = ms.data.data.id;
    const sub = await call(api, `/program-plan/milestones/${msId}/sub-milestones`, { method: 'POST', token: T.mgr, json: { title: `Sub ${SECRET}` } });
    expectStatus('pengelola membuat sub-milestone', sub, 201);
    const subId = sub.data.data.id;

    expectStatus('unit dari direktorat lain ditolak', await call(api, `/program-plan/sub-milestones/${subId}/tasks`, {
      method: 'POST', token: T.mgr, json: { title: 'X', assignedUnitId: unitDppm.id },
    }), 400);
    expectStatus('PIC bukan anggota unit ditolak', await call(api, `/program-plan/sub-milestones/${subId}/tasks`, {
      method: 'POST', token: T.mgr, json: { title: 'X', assignedUnitId: unitDhk.id, picUserId: users.outsider.id },
    }), 400);
    expectStatus('tanggal mulai setelah tenggat ditolak', await call(api, `/program-plan/sub-milestones/${subId}/tasks`, {
      method: 'POST', token: T.mgr, json: { title: 'X', startDate: '2026-12-02', dueDate: '2026-12-01' },
    }), 400);

    const task = await call(api, `/program-plan/sub-milestones/${subId}/tasks`, {
      method: 'POST', token: T.mgr,
      json: { title: `Tugas ${SECRET}`, priority: 'TINGGI', startDate: '2026-11-01', dueDate: '2000-01-01', assignedUnitId: unitDhk.id, picUserId: users.pic.id },
    });
    // dueDate di masa lalu ditolak karena start > due; ulangi dengan tanggal valid.
    check('validasi tanggal juga berlaku untuk tenggat lampau sebelum tanggal mulai', task.status === 400);
    const task1 = await call(api, `/program-plan/sub-milestones/${subId}/tasks`, {
      method: 'POST', token: T.mgr,
      json: { title: `Tugas ${SECRET}`, priority: 'TINGGI', dueDate: '2000-01-01', assignedUnitId: unitDhk.id, picUserId: users.pic.id },
    });
    expectStatus('pengelola membuat tugas di sub-milestone', task1, 201);
    const taskId = task1.data.data.id;
    check('tugas terlambat terdeteksi', task1.data.data.is_late === true);
    check('tugas tersimpan dengan unit & PIC', task1.data.data.assigned_unit?.id === unitDhk.id && task1.data.data.pic?.id === users.pic.id);

    const row = await prisma.programTask.findUnique({ where: { id: taskId }, include: { subMilestone: { include: { milestone: true } } } });
    check('relasi tugas -> sub-milestone -> milestone -> program', row.subMilestone.milestone.programId === programDhk.id);

    // ------------------------------------------------------------------ baca per peran
    const planMgr = await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.mgr });
    expectStatus('pengelola membaca rencana', planMgr, 200);
    check('progres program dihitung dari tugas', planMgr.data.data.progress.total === 1 && planMgr.data.data.progress.late === 1);
    check('pengelola punya can_manage', planMgr.data.data.capabilities.can_manage === true);

    const planViewer = await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.viewer });
    expectStatus('pelihat membaca rencana', planViewer, 200);
    check('pelihat tanpa can_manage & tanpa hak ubah tugas',
      planViewer.data.data.capabilities.can_manage === false
      && planViewer.data.data.milestones[0].sub_milestones[0].tasks[0].permissions.can_edit_fields.length === 0);

    expectDenied('pengelola DPPM tidak melihat rencana DHK', await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.mgrDppm }), [404]);
    expectDenied('tanpa izin tidak melihat rencana', await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.noPerm }), [403]);
    const planStaff = await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.pic });
    check('anggota tim DHK (kontributor) melihat rencana tanpa hak kelola', planStaff.status === 200
      && planStaff.data.data.capabilities.can_manage === false && planStaff.data.data.capabilities.can_contribute === true);
    expectDenied('anggota tim DHK tetap tidak melihat data program (anggaran/proposal)', await call(api, `/programs/${programDhk.id}/detail`, { token: T.pic }), [403]);
    expectDenied('anggota tim DPPM tidak melihat rencana DHK', await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.outsider }), [404]);
    expectDenied('assignee DHK tertutup untuk DPPM', await call(api, `/program-plan/programs/${programDhk.id}/assignees`, { token: T.mgrDppm }), [404]);

    const assignees = await call(api, `/program-plan/programs/${programDhk.id}/assignees`, { token: T.mgr });
    check('assignee hanya unit di bawah DHK', assignees.status === 200
      && assignees.data.data.units.some((u) => u.id === unitDhk.id)
      && !assignees.data.data.units.some((u) => u.id === unitDppm.id));

    // ------------------------------------------------------------------ mutasi per peran
    expectDenied('pelihat tidak boleh membuat milestone', await call(api, `/program-plan/programs/${programDhk.id}/milestones`, { method: 'POST', token: T.viewer, json: { title: 'x' } }), [403]);
    expectDenied('pengelola DPPM tidak boleh mengubah milestone DHK', await call(api, `/program-plan/milestones/${msId}`, { method: 'PATCH', token: T.mgrDppm, json: { title: 'x' } }), [404]);
    expectDenied('pengelola DPPM tidak boleh membuat tugas di DHK', await call(api, `/program-plan/sub-milestones/${subId}/tasks`, { method: 'POST', token: T.mgrDppm, json: { title: 'x' } }), [404]);
    expectDenied('pengelola DPPM tidak boleh mengubah tugas DHK', await call(api, `/program-plan/tasks/${taskId}`, { method: 'PATCH', token: T.mgrDppm, json: { status: 'SELESAI' } }), [404]);
    expectDenied('pelihat tidak boleh mengubah status', await call(api, `/program-plan/tasks/${taskId}`, { method: 'PATCH', token: T.viewer, json: { status: 'SELESAI' } }), [403]);
    expectDenied('anggota lain tidak boleh mengubah tugas', await call(api, `/program-plan/tasks/${taskId}`, { method: 'PATCH', token: T.outsider, json: { status: 'SELESAI' } }), [404]);

    // ------------------------------------------------------------------ kontributor menambah tugasnya sendiri
    const contributable = await call(api, '/program-plan/contributable-programs', { token: T.pic });
    check('daftar program kontributor memuat program DHK', contributable.status === 200 && contributable.data.data.some((p) => p.id === programDhk.id && p.can_manage === false));
    const contributableOut = await call(api, '/program-plan/contributable-programs', { token: T.outsider });
    check('daftar program anggota DPPM tidak memuat program DHK', contributableOut.status === 200 && !contributableOut.data.data.some((p) => p.id === programDhk.id));
    const contributableNone = await call(api, '/program-plan/contributable-programs', { token: T.noPerm });
    check('tanpa keanggotaan: tidak ada program', contributableNone.status === 200 && contributableNone.data.data.length === 0);

    expectDenied('kontributor tidak boleh membuat milestone', await call(api, `/program-plan/programs/${programDhk.id}/milestones`, { method: 'POST', token: T.pic, json: { title: 'x' } }), [403]);
    expectDenied('kontributor tidak boleh mengubah milestone', await call(api, `/program-plan/milestones/${msId}`, { method: 'PATCH', token: T.pic, json: { title: 'x' } }), [403]);
    expectDenied('kontributor tidak boleh mengubah sub-milestone buatan pengelola', await call(api, `/program-plan/sub-milestones/${subId}`, { method: 'PATCH', token: T.pic, json: { title: 'x' } }), [403]);
    expectDenied('anggota DPPM tidak boleh membuat sub-milestone di DHK', await call(api, `/program-plan/milestones/${msId}/sub-milestones`, { method: 'POST', token: T.outsider, json: { title: 'x' } }), [404]);

    const ownSub = await call(api, `/program-plan/milestones/${msId}/sub-milestones`, { method: 'POST', token: T.pic, json: { title: 'Sub buatan staf' } });
    expectStatus('kontributor membuat sub-milestone sendiri', ownSub, 201);
    check('sub-milestone buatannya boleh ia ubah', ownSub.data.data.permissions.can_edit === true);
    expectStatus('kontributor mengubah sub-milestone buatannya', await call(api, `/program-plan/sub-milestones/${ownSub.data.data.id}`, { method: 'PATCH', token: T.pic, json: { title: 'Sub staf (revisi)' } }), 200);

    expectDenied('kontributor tidak boleh menugaskan orang lain', await call(api, `/program-plan/sub-milestones/${ownSub.data.data.id}/tasks`, {
      method: 'POST', token: T.pic, json: { title: 'x', picUserId: users.mgr.id },
    }), [403]);
    const ownTask = await call(api, `/program-plan/sub-milestones/${subId}/tasks`, { method: 'POST', token: T.pic, json: { title: 'Tugas buatan staf', assignedUnitId: unitDhk.id } });
    expectStatus('kontributor menambah tugas sendiri di sub-milestone pengelola', ownTask, 201);
    check('PIC tugas kontributor otomatis dirinya', ownTask.data.data.pic?.id === users.pic.id);
    check('tugas buatan sendiri: semua field kecuali PIC, boleh dihapus', !ownTask.data.data.permissions.can_edit_fields.includes('picUserId')
      && ownTask.data.data.permissions.can_edit_fields.includes('dueDate') && ownTask.data.data.permissions.can_delete === true);
    expectStatus('kontributor memindah tugasnya ke sub-milestone buatannya', await call(api, `/program-plan/tasks/${ownTask.data.data.id}`, {
      method: 'PATCH', token: T.pic, json: { subMilestoneId: ownSub.data.data.id, dueDate: '2026-12-15', priority: 'TINGGI' },
    }), 200);
    expectStatus('unit yang bukan unitnya ditolak (PIC harus anggota unit)', await call(api, `/program-plan/sub-milestones/${subId}/tasks`, {
      method: 'POST', token: T.pic, json: { title: 'x', assignedUnitId: (await prisma.orgUnit.findFirst({ where: { code: { not: unitDhk.code }, parent: { code: 'dhk' }, isActive: true } })).id },
    }), 400);
    const myOwn = await call(api, '/program-plan/my-tasks', { token: T.pic });
    check('tugas buatan sendiri muncul di Tugas Saya', myOwn.data.data.program_tasks.some((t) => t.id === ownTask.data.data.id && t.sub_milestone.title === 'Sub staf (revisi)'));
    expectStatus('kontributor menghapus tugas buatannya', await call(api, `/program-plan/tasks/${ownTask.data.data.id}`, { method: 'DELETE', token: T.pic }), 200);
    expectStatus('kontributor menghapus sub-milestone buatannya', await call(api, `/program-plan/sub-milestones/${ownSub.data.data.id}`, { method: 'DELETE', token: T.pic }), 200);

    expectDenied('PIC tidak boleh mengubah tenggat', await call(api, `/program-plan/tasks/${taskId}`, { method: 'PATCH', token: T.pic, json: { dueDate: '2026-12-01' } }), [403]);
    expectDenied('PIC tidak boleh menghapus tugas', await call(api, `/program-plan/tasks/${taskId}`, { method: 'DELETE', token: T.pic }), [403]);

    const myBefore = await call(api, '/program-plan/my-tasks', { token: T.pic });
    check('Tugas Saya memuat tugas program PIC', myBefore.status === 200 && myBefore.data.data.program_tasks.some((t) => t.id === taskId && t.program.can_open === false));
    const myOther = await call(api, '/program-plan/my-tasks', { token: T.noPerm });
    check('Tugas Saya pengguna lain tidak memuat tugas itu', myOther.status === 200 && !myOther.text.includes(SECRET));

    const picDone = await call(api, `/program-plan/tasks/${taskId}`, { method: 'PATCH', token: T.pic, json: { status: 'SELESAI', description: 'selesai' } });
    expectStatus('PIC mengubah status & deskripsi', picDone, 200);
    check('completed_at terisi dan tidak lagi terlambat', Boolean(picDone.data.data.completed_at) && picDone.data.data.is_late === false);

    const planAfter = await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.mgr });
    const subAfter = planAfter.data.data.milestones[0].sub_milestones[0];
    check('progres sub-milestone, milestone, program 100%', subAfter.progress.percent === 100
      && planAfter.data.data.milestones[0].progress.percent === 100 && planAfter.data.data.progress.percent === 100);

    // ------------------------------------------------------------------ pindah & arsip
    const otherMs = await call(api, `/program-plan/programs/${programOther.id}/milestones`, { method: 'POST', token: T.mgr, json: { title: 'MS lain' } });
    const otherSub = await call(api, `/program-plan/milestones/${otherMs.data.data.id}/sub-milestones`, { method: 'POST', token: T.mgr, json: { title: 'Sub lain' } });
    expectStatus('tugas tidak bisa dipindah ke program lain', await call(api, `/program-plan/tasks/${taskId}`, { method: 'PATCH', token: T.mgr, json: { subMilestoneId: otherSub.data.data.id } }), 400);

    const active = await call(api, `/program-plan/sub-milestones/${subId}/tasks`, { method: 'POST', token: T.mgr, json: { title: 'Aktif' } });
    expectStatus('arsip sub-milestone dengan tugas aktif = 409', await call(api, `/program-plan/sub-milestones/${subId}`, { method: 'DELETE', token: T.mgr }), 409);
    expectStatus('arsip milestone dengan tugas aktif = 409', await call(api, `/program-plan/milestones/${msId}`, { method: 'DELETE', token: T.mgr }), 409);
    expectStatus('pengelola menghapus tugas aktif', await call(api, `/program-plan/tasks/${active.data.data.id}`, { method: 'DELETE', token: T.mgr }), 200);
    const planNoArchived = await call(api, `/program-plan/programs/${programDhk.id}`, { token: T.mgr });
    check('tugas terarsip tidak dihitung', planNoArchived.data.data.progress.total === 1);

    // ------------------------------------------------------------------ dokumen
    const form = new FormData();
    form.append('file', new Blob([`%PDF-1.4 ${TAG}`], { type: 'application/pdf' }), `${TAG}.pdf`);
    const upload = await call(api, `/program-plan/tasks/${taskId}/documents`, { method: 'POST', token: T.pic, form });
    expectStatus('PIC mengunggah dokumen tugas', upload, 201);
    const fileUrl = upload.data?.data?.file_url;
    if (fileUrl) created.files.push(path.basename(fileUrl));

    const formDenied = new FormData();
    formDenied.append('file', new Blob(['x'], { type: 'application/pdf' }), 'denied.pdf');
    const before = fs.readdirSync(UPLOAD_DIR).length;
    expectDenied('pengguna tak berwenang tidak bisa mengunggah', await call(api, `/program-plan/tasks/${taskId}/documents`, { method: 'POST', token: T.outsider, form: formDenied }), [404]);
    check('unggahan tak berwenang tidak menulis berkas', fs.readdirSync(UPLOAD_DIR).length === before);

    const download = (token) => fetch(`${origin}${fileUrl}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.status);
    check('PIC mengunduh dokumen', (await download(T.pic)) === 200);
    check('pengelola mengunduh dokumen', (await download(T.mgr)) === 200);
    check('direktorat lain tidak bisa mengunduh', (await download(T.mgrDppm)) === 404);
    check('tanpa izin tidak bisa mengunduh', (await download(T.noPerm)) === 404);

    const docId = upload.data?.data?.id;
    expectDenied('direktorat lain tidak bisa menghapus dokumen', await call(api, `/program-plan/task-documents/${docId}`, { method: 'DELETE', token: T.mgrDppm }), [404]);
    expectStatus('pengunggah menghapus dokumen', await call(api, `/program-plan/task-documents/${docId}`, { method: 'DELETE', token: T.pic }), 200);
    check('dokumen terarsip tidak bisa diunduh', (await download(T.mgr)) === 404);

    // ------------------------------------------------------------------ arsip berjenjang
    expectStatus('arsip milestone tanpa tugas aktif', await call(api, `/program-plan/milestones/${msId}`, { method: 'DELETE', token: T.mgr }), 200);
    const myAfter = await call(api, '/program-plan/my-tasks?include_done=true', { token: T.pic });
    check('tugas di milestone terarsip hilang dari Tugas Saya', !myAfter.data.data.program_tasks.some((t) => t.id === taskId));
    expectDenied('tugas di milestone terarsip tidak bisa diubah', await call(api, `/program-plan/tasks/${taskId}`, { method: 'PATCH', token: T.mgr, json: { title: 'x' } }), [404]);
    const preserved = await prisma.programTask.findUnique({ where: { id: taskId } });
    check('arsip tidak menghapus baris tugas (soft delete)', Boolean(preserved));
  } finally {
    server.close();
  }
}

async function cleanup() {
  for (const file of created.files) fs.rmSync(path.join(UPLOAD_DIR, file), { force: true });
  if (created.programs.length) {
    await prisma.activityLog.deleteMany({ where: { programId: { in: created.programs } } });
    await prisma.program.deleteMany({ where: { id: { in: created.programs } } }); // cascade ke milestone/sub/tugas/dokumen
  }
  if (created.users.length) {
    await prisma.activityLog.deleteMany({ where: { actorId: { in: created.users } } });
    await prisma.unitMembership.deleteMany({ where: { userId: { in: created.users } } });
    await prisma.userPermission.deleteMany({ where: { userId: { in: created.users } } });
    await prisma.user.deleteMany({ where: { id: { in: created.users } } });
  }
  for (const id of created.units) await prisma.orgUnit.delete({ where: { id } }).catch(() => {});
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } catch (error) {
      console.error('cleanup gagal:', error.message);
      process.exitCode = 1;
    }
    await prisma.$disconnect();
    const failed = results.filter((r) => !r.ok);
    for (const r of failed) console.error(`GAGAL  ${r.label}  (${r.detail})`);
    if (!results.length || failed.length) {
      console.error(`Rencana kerja: ${failed.length} dari ${results.length} pemeriksaan GAGAL.`);
      process.exitCode = 1;
    } else {
      console.log(`Rencana kerja lolos: ${results.length} pemeriksaan (relasi, progres, validasi, akses, dokumen).`);
    }
  });
