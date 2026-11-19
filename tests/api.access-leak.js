/*
 * Audit kebocoran akses endpoint baru Risbang Workspace (Tahap 3).
 *
 *   npm run test:leak
 *
 * Membuat fixture sementara di DB lokal (unit, akun, tugas, milestone, tautan, program, dokumen program),
 * lalu memanggil SETIAP endpoint baru dengan akun yang TIDAK berhak:
 *   - anggota tim lain (unit DHK), anggota biasa di tim yang sama, operator direktorat lain,
 *   - pengguna tanpa permission/keanggotaan, dan non-admin ke /api/org.
 * Setiap panggilan wajib ditolak backend (401/403/404, atau 400 untuk validasi cakupan) dan responsnya
 * tidak boleh memuat data fixture. Kontrol positif memastikan akun yang berhak memang bisa (tes tidak kosong).
 * Semua fixture dihapus di akhir.
 */
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { UPLOAD_DIR } = require('../backend/src/middlewares/upload.middleware');

const TAG = `leak-${Date.now()}`;
const PASSWORD = `Leak-${Date.now()}-pw`;
const FAKE = '00000000-0000-4000-8000-000000000000';
const SECRET = `RAHASIA-${TAG}`; // muncul di judul semua data fixture; tidak boleh bocor
const DOC_FILE = `${TAG}.pdf`;

const results = [];
const created = { users: [], units: [], programs: [] };

function record(label, ok, detail) {
  results.push({ label, ok, detail });
}

async function call(base, route, { method = 'GET', token, json } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${base}${route}`, { method, headers, body: json !== undefined ? JSON.stringify(json) : undefined });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, text: typeof data === 'string' ? data : JSON.stringify(data) };
}

/** Wajib ditolak: status di `allowed` dan tidak memuat penanda rahasia. */
function denied(label, res, allowed = [403, 404]) {
  const leaked = res.text.includes(SECRET);
  record(label, allowed.includes(res.status) && !leaked, `status ${res.status}${leaked ? ' + DATA BOCOR' : ''}`);
}
/** Kontrol positif. */
function allowedCall(label, res, status = 200, predicate = () => true) {
  record(`[kontrol] ${label}`, res.status === status && predicate(res), `status ${res.status}`);
}
/** 200 tetapi tanpa data fixture (daftar yang disaring). */
function filtered(label, res) {
  const leaked = res.text.includes(SECRET);
  record(label, res.status === 200 && !leaked, `status ${res.status}${leaked ? ' + DATA BOCOR' : ''}`);
}

async function makeUnit(code, name, parentCode, extra = {}) {
  const parent = await prisma.orgUnit.findUnique({ where: { code: parentCode } });
  const unit = await prisma.orgUnit.create({ data: { code, name, type: 'TIM', parentId: parent.id, hasWorkspace: true, ...extra } });
  created.units.push(unit.id);
  return unit;
}

async function makeUser(key, { memberships = [], permissions = [], isSystemAdmin = false } = {}) {
  const email = `${TAG}-${key}@example.test`;
  const user = await prisma.user.create({
    data: {
      name: `Leak ${key}`, email, passwordHash: await bcrypt.hash(PASSWORD, 10), role: null, isSystemAdmin,
      permissions: { create: permissions.map(([permission, scopeDirektorat]) => ({ permission, scopeDirektorat })) },
      memberships: { create: memberships.map(([unitId, role]) => ({ unitId, role })) },
    },
  });
  created.users.push(user.id);
  return { ...user, email };
}

async function main() {
  const server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const api = `${origin}/api`;
  const login = async (email, password = PASSWORD) => {
    const res = await call(api, '/login', { method: 'POST', json: { email, password } });
    if (res.status !== 200) throw new Error(`login ${email}: ${res.status}`);
    return res.data.token;
  };

  try {
    // ---------------------------------------------------------------- fixture
    const unitX = await makeUnit(`${TAG}-x`, `Tim X ${SECRET}`, 'dppm', { taskCreatePolicy: 'KOORDINATOR' });
    const subX = await prisma.orgUnit.create({ data: { code: `${TAG}-x-sub`, name: `Sub X ${SECRET}`, type: 'SUBBAGIAN', parentId: unitX.id } });
    created.units.unshift(subX.id);
    const unitZ = await makeUnit(`${TAG}-z`, `Tim Z ${SECRET}`, 'dppm');
    const unitY = await makeUnit(`${TAG}-y`, `Tim Y ${TAG}`, 'dhk');
    const dhkUnit = await prisma.orgUnit.findUnique({ where: { code: 'dhk' } });

    const coordX = await makeUser('coordx', { memberships: [[unitX.id, 'KOORDINATOR']] });
    const memberX = await makeUser('memberx', { memberships: [[unitX.id, 'ANGGOTA']] });
    const memberY = await makeUser('membery', { memberships: [[unitY.id, 'ANGGOTA']] });
    const pimpinanDhk = await makeUser('pimpinandhk', { memberships: [[dhkUnit.id, 'PIMPINAN']] });
    const opDhk = await makeUser('opdhk', { permissions: [['PROGRAM_VIEW', 'DHK'], ['PROGRAM_MANAGE', 'DHK'], ['PROGRAM_STAGE_UPDATE', 'DHK'], ['PROPOSAL_STAGE_UPDATE', 'DHK'], ['PENCAIRAN_UPDATE', 'DHK']] });
    const noPerm = await makeUser('noperm');
    const dppmUnit = await prisma.orgUnit.findUnique({ where: { code: 'dppm' } });
    const setUnit = await prisma.orgUnit.findUnique({ where: { code: 'setditjen' } });
    const pimpinanDppm = await makeUser('pimpinandppm', { memberships: [[dppmUnit.id, 'PIMPINAN']] });
    const pimpinanSet = await makeUser('pimpinanset', { memberships: [[setUnit.id, 'PIMPINAN']] });
    const admin = await makeUser('admin', { isSystemAdmin: true });

    const T = {};
    for (const [key, user] of Object.entries({ coordX, memberX, memberY, pimpinanDhk, opDhk, noPerm, pimpinanDppm, pimpinanSet, admin })) T[key] = await login(user.email);
    T.updater = await login('updater@gmail.com', 'updater123');

    // Data ruang kerja X dibuat lewat API (sekaligus menulis ActivityLog unit X)
    const t1 = await call(api, `/workspace/units/${unitX.id}/tasks`, { method: 'POST', token: T.coordX, json: { title: `Tugas 1 ${SECRET}`, picUserId: memberX.id, dueDate: '2026-11-10' } });
    const t2 = await call(api, `/workspace/units/${unitX.id}/tasks`, { method: 'POST', token: T.coordX, json: { title: `Tugas 2 ${SECRET}`, picUserId: coordX.id } });
    const m1 = await call(api, `/workspace/units/${unitX.id}/milestones`, { method: 'POST', token: T.coordX, json: { title: `Milestone ${SECRET}`, targetDate: '2026-12-01' } });
    const g1 = await call(api, `/workspace/units/${unitX.id}/link-groups`, { method: 'POST', token: T.coordX, json: { name: `Grup ${SECRET}` } });
    const l1 = await call(api, `/workspace/units/${unitX.id}/links`, { method: 'POST', token: T.coordX, json: { title: `Tautan ${SECRET}`, url: 'https://docs.google.com/document/d/leak' } });
    allowedCall('koordinator membuat tugas', t1, 201);
    allowedCall('koordinator membuat milestone/grup/tautan', { status: [m1, g1, l1].every((r) => r.status === 201) ? 201 : 500 }, 201);
    const task1 = t1.data.data.id;
    const task2 = t2.data.data.id;
    const milestone = m1.data.data.id;
    const group = g1.data.data.id;
    const link = l1.data.data.id;

    // Program DPPM + dokumen program (di luar cakupan opDhk)
    const masters = await call(api, '/admin/stage-masters?scope=PROGRAM', { token: T.updater });
    const program = await call(api, '/admin/programs', { method: 'POST', token: T.updater, json: {
      name: `Program ${SECRET}`, direktorat: 'DPPM', sumberDana: 'DAPT', tahunAnggaran: 2026, scheduleMode: 'MANUAL', pagu: 1000000,
      stages: masters.data.data.map((m) => ({ stageOrder: m.order, targetDate: '2026-12-15' })),
    } });
    const programId = program.data.data.id;
    created.programs.push(programId);
    fs.writeFileSync(path.join(UPLOAD_DIR, DOC_FILE), '%PDF-1.4 leak');
    await call(api, `/admin/programs/${programId}/documents/KAK`, { method: 'PUT', token: T.updater, json: { status: 'REVIEWED', fileUrl: `/uploads/${DOC_FILE}` } });

    // ------------------------------------------------------------- workspace
    allowedCall('koordinator melihat unit X', await call(api, `/workspace/units/${unitX.id}`, { token: T.coordX }));
    allowedCall('koordinator melihat milestone mendatang X', await call(api, '/workspace/upcoming-milestones?days=14', { token: T.coordX }),
      // Hanya bentuk respons: milestone X (target 2026-12-01) keluar dari rentang setelah tanggal itu.
      200, (res) => Array.isArray(res.data.data.teams));
    allowedCall('anggota X melihat tugas 1', await call(api, `/workspace/tasks/${task1}`, { token: T.memberX }));
    for (const who of ['memberY', 'noPerm', 'opDhk', 'pimpinanDhk']) {
      filtered(`[${who}] daftar unit tanpa unit X`, await call(api, '/workspace/units', { token: T[who] }));
      filtered(`[${who}] milestone mendatang tanpa milestone X`, await call(api, '/workspace/upcoming-milestones?days=14', { token: T[who] }));
      for (const route of ['', '/members', '/tasks?period=all', '/milestones', '/calendar?from=2026-11-01&to=2026-12-31', '/links']) {
        denied(`[${who}] GET /workspace/units/X${route}`, await call(api, `/workspace/units/${unitX.id}${route}`, { token: T[who] }));
      }
      denied(`[${who}] POST tugas di X`, await call(api, `/workspace/units/${unitX.id}/tasks`, { method: 'POST', token: T[who], json: { title: 'x', picUserId: T[who] && coordX.id } }));
      denied(`[${who}] PUT urutan tugas X`, await call(api, `/workspace/units/${unitX.id}/tasks/order`, { method: 'PUT', token: T[who], json: { taskIds: [task1, task2] } }));
      denied(`[${who}] GET tugas 1`, await call(api, `/workspace/tasks/${task1}`, { token: T[who] }));
      denied(`[${who}] PATCH tugas 1`, await call(api, `/workspace/tasks/${task1}`, { method: 'PATCH', token: T[who], json: { status: 'SELESAI' } }));
      denied(`[${who}] DELETE tugas 1`, await call(api, `/workspace/tasks/${task1}`, { method: 'DELETE', token: T[who] }));
      denied(`[${who}] POST milestone X`, await call(api, `/workspace/units/${unitX.id}/milestones`, { method: 'POST', token: T[who], json: { title: 'x', targetDate: '2026-12-01' } }));
      denied(`[${who}] PATCH milestone`, await call(api, `/workspace/milestones/${milestone}`, { method: 'PATCH', token: T[who], json: { title: 'x' } }));
      denied(`[${who}] DELETE milestone`, await call(api, `/workspace/milestones/${milestone}`, { method: 'DELETE', token: T[who] }));
      denied(`[${who}] POST grup tautan X`, await call(api, `/workspace/units/${unitX.id}/link-groups`, { method: 'POST', token: T[who], json: { name: 'x' } }));
      denied(`[${who}] PATCH grup tautan`, await call(api, `/workspace/link-groups/${group}`, { method: 'PATCH', token: T[who], json: { name: 'x' } }));
      denied(`[${who}] DELETE grup tautan`, await call(api, `/workspace/link-groups/${group}`, { method: 'DELETE', token: T[who] }));
      denied(`[${who}] POST tautan X`, await call(api, `/workspace/units/${unitX.id}/links`, { method: 'POST', token: T[who], json: { title: 'x', url: 'https://example.com' } }));
      denied(`[${who}] PATCH tautan`, await call(api, `/workspace/links/${link}`, { method: 'PATCH', token: T[who], json: { title: 'x' } }));
      denied(`[${who}] DELETE tautan`, await call(api, `/workspace/links/${link}`, { method: 'DELETE', token: T[who] }));
      denied(`[${who}] PUT urutan tautan X`, await call(api, `/workspace/units/${unitX.id}/links/order`, { method: 'PUT', token: T[who], json: { linkIds: [link] } }));
    }
    // Anggota biasa di tim yang sama: hanya deskripsi/status tugas yang ia PIC-i
    denied('[memberX] buat tugas (kebijakan KOORDINATOR)', await call(api, `/workspace/units/${unitX.id}/tasks`, { method: 'POST', token: T.memberX, json: { title: 'x', picUserId: memberX.id } }));
    denied('[memberX] ubah judul tugas yang ia PIC-i', await call(api, `/workspace/tasks/${task1}`, { method: 'PATCH', token: T.memberX, json: { title: 'x' } }));
    denied('[memberX] ubah tugas orang lain', await call(api, `/workspace/tasks/${task2}`, { method: 'PATCH', token: T.memberX, json: { status: 'SELESAI' } }));
    denied('[memberX] arsipkan tugas', await call(api, `/workspace/tasks/${task1}`, { method: 'DELETE', token: T.memberX }));
    denied('[memberX] kelola milestone', await call(api, `/workspace/milestones/${milestone}`, { method: 'PATCH', token: T.memberX, json: { title: 'x' } }));
    denied('[memberX] buat grup tautan', await call(api, `/workspace/units/${unitX.id}/link-groups`, { method: 'POST', token: T.memberX, json: { name: 'x' } }));
    denied('[memberX] ubah tautan koordinator', await call(api, `/workspace/links/${link}`, { method: 'PATCH', token: T.memberX, json: { title: 'x' } }));
    denied('[memberX] ubah subdivisi tugas', await call(api, `/workspace/tasks/${task1}`, { method: 'PATCH', token: T.memberX, json: { subdivisionId: subX.id } }));
    allowedCall('anggota X ubah status tugas yang ia PIC-i', await call(api, `/workspace/tasks/${task1}`, { method: 'PATCH', token: T.memberX, json: { status: 'BERJALAN' } }));
    // Subdivisi harus unit anak dari unit tugas
    denied('[coordX] subdivisi dari unit lain', await call(api, `/workspace/tasks/${task2}`, { method: 'PATCH', token: T.coordX, json: { subdivisionId: unitZ.id } }), [400]);
    denied('[coordX] subdivisi = unit DHK', await call(api, `/workspace/units/${unitX.id}/tasks`, { method: 'POST', token: T.coordX, json: { title: 'x', picUserId: coordX.id, subdivisionId: unitY.id } }), [400]);
    allowedCall('koordinator memilih subdivisi anak unit', await call(api, `/workspace/tasks/${task2}`, { method: 'PATCH', token: T.coordX, json: { subdivisionId: subX.id } }), 200,
      (res) => res.data.data.subdivision?.id === subX.id);

// ------------------------------------- model akses baru: tiga modul terpisah
    // Pimpinan DPPM (unit X ada di bawah DPPM): melihat, tetapi tidak mengubah isi tim.
    allowedCall('Pimpinan DPPM melihat tim X (turunan)', await call(api, `/workspace/units/${unitX.id}`, { token: T.pimpinanDppm }));
    allowedCall('Pimpinan DPPM melihat tugas tim X', await call(api, `/workspace/tasks/${task1}`, { token: T.pimpinanDppm }));
    denied('[pimpinanDppm] ubah status tugas tim di bawahnya', await call(api, `/workspace/tasks/${task1}`, { method: 'PATCH', token: T.pimpinanDppm, json: { status: 'SELESAI' } }), [403]);
    denied('[pimpinanDppm] arsipkan tugas tim di bawahnya', await call(api, `/workspace/tasks/${task1}`, { method: 'DELETE', token: T.pimpinanDppm }), [403]);
    denied('[pimpinanDppm] buat tugas di tim di bawahnya', await call(api, `/workspace/units/${unitX.id}/tasks`, { method: 'POST', token: T.pimpinanDppm, json: { title: 'x', picUserId: coordX.id } }), [403]);
    denied('[pimpinanDppm] urutkan tugas', await call(api, `/workspace/units/${unitX.id}/tasks/order`, { method: 'PUT', token: T.pimpinanDppm, json: { taskIds: [task1, task2] } }), [403]);
    denied('[pimpinanDppm] buat milestone', await call(api, `/workspace/units/${unitX.id}/milestones`, { method: 'POST', token: T.pimpinanDppm, json: { title: 'x', targetDate: '2026-12-01' } }), [403]);
    denied('[pimpinanDppm] ubah milestone', await call(api, `/workspace/milestones/${milestone}`, { method: 'PATCH', token: T.pimpinanDppm, json: { title: 'x' } }), [403]);
    denied('[pimpinanDppm] ubah tautan', await call(api, `/workspace/links/${link}`, { method: 'PATCH', token: T.pimpinanDppm, json: { title: 'x' } }), [403]);
    denied('[pimpinanDppm] tidak melihat tim DHK', await call(api, `/workspace/units/${unitY.id}`, { token: T.pimpinanDppm }), [404]);
    // Anggota: To-do sesuai kebijakan, Milestone tidak sama sekali.
    denied('[memberX] buat milestone', await call(api, `/workspace/units/${unitX.id}/milestones`, { method: 'POST', token: T.memberX, json: { title: 'x', targetDate: '2026-12-01' } }), [403]);
    denied('[memberX] arsipkan milestone', await call(api, `/workspace/milestones/${milestone}`, { method: 'DELETE', token: T.memberX }), [403]);
    // Koordinator tanpa izin program: tidak bisa memakai Update Program.
    denied('[coordX] antrean Update Program DPPM', await call(api, '/program-queue/DPPM', { token: T.coordX }), [404]);
    filtered('[coordX] ringkasan antrean kosong', await call(api, '/program-queue/summary', { token: T.coordX }));
    denied('[coordX] update tahap program (aksi antrean)', await call(api, `/admin/programs/${programId}/schedules/${FAKE}`, { method: 'PUT', token: T.coordX, json: { actualEnd: '2026-11-01' } }), [403]);
    denied('[coordX] pindah tahap proposal massal', await call(api, '/admin/proposals/bulk-stage', { method: 'PUT', token: T.coordX, json: { proposalIds: [FAKE], newStageMasterId: 1 } }), [403]);
    denied('[coordX] update pencairan', await call(api, `/admin/proposals/${FAKE}/pencairan/TAHAP_1`, { method: 'PUT', token: T.coordX, json: { status: 'CAIR_KE_PT' } }), [403]);
    // Pimpinan Sekretariat: tidak melihat program apa pun.
    for (const route of ['detail', 'stages', 'documents', 'history']) {
      denied(`[pimpinanSet] GET /programs/DPPM/${route}`, await call(api, `/programs/${programId}/${route}`, { token: T.pimpinanSet }));
    }
    denied('[pimpinanSet] daftar program', await call(api, '/programs', { token: T.pimpinanSet }), [403]);
    // Admin sistem: kontrol positif akses penuh lewat konteks akses (tanpa keanggotaan/izin).
    allowedCall('admin mengubah status tugas tim mana pun', await call(api, `/workspace/tasks/${task2}`, { method: 'PATCH', token: T.admin, json: { status: 'BERJALAN' } }));
    const adminMilestone = await call(api, `/workspace/units/${unitX.id}/milestones`, { method: 'POST', token: T.admin, json: { title: `Milestone admin ${SECRET}`, targetDate: '2026-12-10' } });
    allowedCall('admin membuat milestone di tim mana pun', adminMilestone, 201);
    allowedCall('admin membuka antrean DPPM', await call(api, '/program-queue/DPPM', { token: T.admin }));
    allowedCall('admin membaca riwayat program DPPM', await call(api, `/programs/${programId}/history`, { token: T.admin }));

    // --------------------------------------------------------- program-queue
    for (const who of ['opDhk', 'noPerm', 'memberX', 'pimpinanDhk']) {
      denied(`[${who}] GET /program-queue/DPPM`, await call(api, '/program-queue/DPPM', { token: T[who] }), [404]);
    }
    filtered('[noPerm] ringkasan antrean kosong', await call(api, '/program-queue/summary', { token: T.noPerm }));
    const byProgram = await call(api, `/program-queue/by-program?program_ids=${programId}`, { token: T.opDhk });
    record('[opDhk] by-program membuang program DPPM', byProgram.status === 200 && !Object.hasOwn(byProgram.data.data || {}, programId), `status ${byProgram.status}`);
    denied('[noPerm] by-program', await call(api, `/program-queue/by-program?program_ids=${programId}`, { token: T.noPerm }));
    allowedCall('operator DHK membuka antrean DHK', await call(api, '/program-queue/DHK', { token: T.opDhk }));

    // ------------------------------------------------------------------ org
    const orgCalls = [
      ['GET', '/org/units'], ['POST', '/org/units', { parentId: dhkUnit.id, type: 'TIM', name: 'x' }],
      ['PATCH', `/org/units/${unitX.id}`, { name: 'x' }], ['PUT', `/org/units/${unitX.id}/move`, { parentId: dhkUnit.id }],
      ['POST', `/org/units/${unitX.id}/deactivate`], ['POST', `/org/units/${unitX.id}/activate`],
      ['GET', `/org/units/${unitX.id}/members`], ['POST', `/org/units/${unitX.id}/members`, { userId: memberY.id, role: 'KOORDINATOR' }],
      ['PATCH', `/org/memberships/${FAKE}`, { role: 'KOORDINATOR' }], ['DELETE', `/org/memberships/${FAKE}`],
      ['GET', '/org/users'], ['POST', '/org/users', { name: 'x', email: `${TAG}-x@example.test`, password: 'xxxxxxxxxx' }],
      ['GET', '/org/permissions'], ['GET', '/org/audit-logs'], ['GET', '/org/settings'], ['PUT', '/org/settings', { 'queue.proposal_stale_days': 1 }],
    ];
    for (const who of ['coordX', 'opDhk', 'noPerm', 'pimpinanDhk']) {
      for (const [method, route, json] of orgCalls) denied(`[${who}] ${method} ${route.replace(unitX.id, 'X')}`, await call(api, route, { method, token: T[who], json }), [403]);
      // eskalasi hak: memberi diri sendiri admin / permission
      const self = await prisma.user.findUnique({ where: { email: `${TAG}-${who.toLowerCase()}@example.test` }, select: { id: true } });
      denied(`[${who}] jadikan diri admin`, await call(api, `/org/users/${self.id}`, { method: 'PATCH', token: T[who], json: { isSystemAdmin: true } }), [403]);
      denied(`[${who}] beri diri permission`, await call(api, `/org/users/${self.id}/permissions`, { method: 'PUT', token: T[who], json: { permissions: [{ permission: 'PROGRAM_MANAGE', scopeDirektorat: null }] } }), [403]);
      denied(`[${who}] reset sandi orang lain`, await call(api, `/org/users/${memberY.id}/reset-password`, { method: 'POST', token: T[who], json: { password: 'Diganti-12345' } }), [403]);
    }

    // -------------------------------------------------------------- profile
    await call(api, '/me/profile', { method: 'PATCH', token: T.noPerm, json: { name: 'Leak noperm', email: 'hijack@example.test', isSystemAdmin: true } });
    const me = await call(api, '/me/access', { token: T.noPerm });
    record('[noPerm] PATCH profil tidak bisa ubah email/admin', me.status === 200 && me.data.data?.user?.is_system_admin === false
      && (await prisma.user.findUnique({ where: { id: noPerm.id } })).email === noPerm.email, `admin=${me.data.data?.user?.is_system_admin}`);
    denied('[noPerm] ganti sandi tanpa sandi lama yang benar', await call(api, '/me/password', { method: 'PUT', token: T.noPerm, json: { currentPassword: 'salah-total', newPassword: 'Baru-123456789' } }), [400, 401, 403]);
    const myProfile = await call(api, '/me/profile', { token: T.memberY });
    record('[memberY] profil hanya milik sendiri', myProfile.status === 200 && myProfile.data.data?.id === memberY.id && !myProfile.text.includes(SECRET), `status ${myProfile.status}`);

    // ----------------------------------------------------------------- home
    for (const who of ['memberY', 'noPerm', 'opDhk', 'pimpinanDhk']) {
      for (const route of ['/home/summary', '/home/my-work?period=all', '/home/tasks', '/home/program-updates', '/home/attention', '/home/activity?limit=50']) {
        filtered(`[${who}] GET ${route} tanpa data X / program DPPM`, await call(api, route, { token: T[who] }));
      }
    }
    const memberXWork = await call(api, '/home/my-work?period=week', { token: T.memberX });
    allowedCall('anggota X melihat tugasnya di Beranda', memberXWork, 200, (res) => res.data.data.team_tasks.some((t) => t.id === task1));
    const memberXTasks = await call(api, '/home/tasks', { token: T.memberX });
    allowedCall('anggota X melihat tugasnya di To-do Beranda', memberXTasks, 200, (res) => res.data.data.items.some((t) => t.id === task1));

    // ------------------------------------------------- program (Jalur D) & uploads
    for (const who of ['opDhk', 'noPerm', 'memberX', 'pimpinanDhk']) {
      for (const route of ['detail', 'stages', 'documents', 'history']) {
        denied(`[${who}] GET /programs/DPPM/${route}`, await call(api, `/programs/${programId}/${route}`, { token: T[who] }));
      }
      denied(`[${who}] unduh dokumen program DPPM`, await call(origin, `/uploads/${DOC_FILE}`, { token: T[who] }));
    }
    denied('[anon] unduh dokumen program', await call(origin, `/uploads/${DOC_FILE}`), [401]);
    allowedCall('updater mengunduh dokumen program', await call(origin, `/uploads/${DOC_FILE}`, { token: T.updater }));

    // ----------------------------------------------------------- monitoring
    for (const who of ['memberX', 'memberY', 'noPerm', 'opDhk']) {
      for (const route of ['/scope', '/overview', '/attention/overdue', `/team/${unitX.id}`, '/trend']) {
        denied(`[${who}] GET /monitoring${route.replace(unitX.id, 'X')}`, await call(api, `/monitoring${route}`, { token: T[who] }), [403]);
      }
    }

    // ------------------------------------------------------- tanpa token
    for (const route of ['/workspace/units', '/program-queue/summary', '/org/units', '/home/summary', '/me/profile', '/me/access', '/monitoring/scope', `/programs/${programId}/history`]) {
      denied(`[anon] GET ${route}`, await call(api, route.replace(programId, programId)), [401]);
    }
  } finally {
    server.close();
  }
}

async function cleanup() {
  fs.rmSync(path.join(UPLOAD_DIR, DOC_FILE), { force: true });
  const userIds = created.users;
  const unitIds = created.units;
  if (created.programs.length) {
    await prisma.activityLog.deleteMany({ where: { programId: { in: created.programs } } });
    await prisma.program.deleteMany({ where: { id: { in: created.programs } } });
  }
  if (unitIds.length) {
    await prisma.activityLog.deleteMany({ where: { unitId: { in: unitIds } } });
    await prisma.workLink.deleteMany({ where: { unitId: { in: unitIds } } });
    await prisma.workLinkGroup.deleteMany({ where: { unitId: { in: unitIds } } });
    await prisma.workTaskSupporter.deleteMany({ where: { task: { unitId: { in: unitIds } } } });
    await prisma.workTask.deleteMany({ where: { unitId: { in: unitIds } } });
    await prisma.milestone.deleteMany({ where: { unitId: { in: unitIds } } });
    await prisma.unitMembership.deleteMany({ where: { unitId: { in: unitIds } } });
  }
  if (userIds.length) {
    await prisma.activityLog.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.unitMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.userPermission.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  for (const id of unitIds) await prisma.orgUnit.delete({ where: { id } }).catch(() => {});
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
    const controls = results.filter((r) => r.label.startsWith('[kontrol]'));
    for (const r of failed) console.error(`GAGAL  ${r.label}  (${r.detail})`);
    if (!results.length || failed.length) {
      console.error(`Audit akses: ${failed.length} dari ${results.length} pemeriksaan GAGAL.`);
      process.exitCode = 1;
    } else {
      console.log(`Audit akses lolos: ${results.length} pemeriksaan (${results.length - controls.length} penolakan, ${controls.length} kontrol positif). Tidak ada data bocor.`);
    }
  });
