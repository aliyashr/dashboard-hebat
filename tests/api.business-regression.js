/*
 * Uji regresi aturan bisnis program & proposal (Tahap 3).
 *
 *   npm run test:regression
 *
 * Skenario MUTASI yang sama dijalankan dua kali pada database lokal yang sama:
 *   1. ke server acuan Git 7cd9ba7 (sebelum Risbang Workspace, tests/helpers/legacyApp.js),
 *   2. ke server sekarang (server.js),
 * dengan data uji dibersihkan di antara keduanya. Setiap langkah mencatat status HTTP dan isi
 * respons yang dinormalkan (UUID -> urutan kemunculan, timestamp -> <ts>, nama berkas unggahan),
 * lalu kedua transkrip dibandingkan langkah per langkah. Hasil wajib SAMA.
 *
 * Cakupan: tahapan (15 tahap DAPT, tahap kustom), fase & tahap aktif (recomputeProgramState),
 * overdue/status timeline, revisi target/NCE, dokumen tahap & proteksi /uploads, impor Excel per baris,
 * riwayat tahap proposal, pindah tahap satuan & massal (atomik), pencairan 70/30, arsip proposal & program.
 *
 * Sejak redesign milestone (19 November 2026, redesign-milestone.md bagian 9) skenario hanya memakai akun
 * UPDATER (pengguna Setditjen), yang haknya SAMA di kedua model (ubah semua program). Hak akses OPERATOR dan
 * SUPERVISOR sengaja berubah dan diuji di test:milestone dan tests/access.services.test.js, bukan di sini.
 *
 * Perbedaan yang DISENGAJA dan terdokumentasi (dikecualikan dari pembandingan):
 *   - field aditif Jalur D pada objek program (punya nama_program): total_realisasi, serapan_percent;
 *   - keputusan 4 (Tahap 0): direktorat teks bebas ditolak 400 (diuji terpisah di test:flow).
 */
require('dotenv').config();

const XLSX = require('xlsx');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { createLegacyApp } = require('./helpers/legacyApp');
const { createTempUser, deleteTempUsers, PASSWORD } = require('./helpers/tempUsers');

// Akun sementara: role lama UPDATER (hak ubah semua program di server acuan 7cd9ba7) dan anggota tim Setditjen
// (hak ubah semua program di model baru). Dibuat di awal tes dan dihapus di akhir.
const REGRESSION_EMAIL = 'regresi-updater@test.local';
const ACCOUNTS = {
  UPDATER: [REGRESSION_EMAIL, PASSWORD],
};
const NAME_PREFIX = 'Regresi Tahap 3';
const PT_NAME = 'Universitas Regresi Tahap 3';
const TAG_NAME = 'Topik Regresi Tahap 3';
const EXCEL_NAME = 'regresi-tahap3.xlsx';
const ADDITIVE_FIELDS = new Set(['total_realisasi', 'serapan_percent']);
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const ISO_TS = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;
const UPLOAD = /\/uploads\/[A-Za-z0-9_.-]+/g;

// Prisma mengembalikan relasi tanpa orderBy (mis. stageSchedules pada respons buat program) dalam urutan
// baris PostgreSQL yang tidak pasti, di versi lama maupun sekarang. Urutkan dengan kunci stabil SEBELUM UUID
// dinomori, agar nomor pengganti tidak bergeser. Isi tetap dibandingkan utuh.
const stageKey = (s) => `${String(s.stageMaster?.order ?? '').padStart(3, '0')}|${String(s.customOrder ?? '').padStart(3, '0')}|${s.customName ?? ''}`;
function sortUnordered(value) {
  if (Array.isArray(value)) return value.map(sortUnordered);
  if (value && typeof value === 'object') {
    const out = Object.fromEntries(Object.entries(value).map(([key, v]) => [key, sortUnordered(v)]));
    if (Array.isArray(out.stageSchedules)) out.stageSchedules = [...out.stageSchedules].sort((a, b) => stageKey(a).localeCompare(stageKey(b)));
    return out;
  }
  return value;
}

function normalizer() {
  const ids = new Map();
  const str = (value) => value
    .replace(UUID, (id) => {
      if (!ids.has(id)) ids.set(id, `<id${ids.size}>`);
      return ids.get(id);
    })
    .replace(ISO_TS, '<ts>')
    .replace(UPLOAD, '/uploads/<file>');
  const walk = (value) => {
    if (Array.isArray(value)) return value.map(walk);
    if (value && typeof value === 'object') {
      const isProgram = Object.hasOwn(value, 'nama_program') && !Object.hasOwn(value, 'judul_proposal');
      return Object.fromEntries(Object.entries(value)
        .filter(([key]) => !(isProgram && ADDITIVE_FIELDS.has(key)))
        .map(([key, v]) => [str(key), walk(v)]));
    }
    return typeof value === 'string' ? str(value) : value;
  };
  return walk;
}

async function call(base, route, { method = 'GET', token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(`${base}${route}`, { method, headers, body });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : (res.status === 200 ? 'FILE' : await res.text());
  return { status: res.status, data };
}

function excelForm() {
  const sheet = XLSX.utils.json_to_sheet([
    { nama_perguruan_tinggi: PT_NAME, judul_riset: 'Riset Regresi Satu', nama_peneliti: 'Dr. Regresi Satu',
      dana_disetujui: 'Rp 1.000.000.000', abstrak: 'Abstrak regresi', target_luaran: 'Paten Sederhana', bidang_fokus: TAG_NAME },
    { nama_perguruan_tinggi: PT_NAME, judul_riset: 'Riset Regresi Dua', nama_peneliti: 'Dr. Regresi Dua',
      dana_disetujui: 500000000, target_luaran: 'PROTOTIPE' },
    { nama_perguruan_tinggi: '', judul_riset: 'Baris gagal', nama_peneliti: 'X' },
  ]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Proposal');
  const form = new FormData();
  form.append('file', new Blob([XLSX.write(book, { type: 'buffer', bookType: 'xlsx' })]), EXCEL_NAME);
  return form;
}

function pdfForm(name = 'Bukti Regresi.pdf') {
  const form = new FormData();
  form.append('file', new Blob(['%PDF-1.4 regresi'], { type: 'application/pdf' }), name);
  return form;
}

/** Skenario lengkap. Mengembalikan transkrip langkah. */
async function scenario(origin) {
  const api = `${origin}/api`;
  const walk = normalizer();
  const transcript = [];
  const rec = (label, res) => {
    transcript.push({ label, status: res.status, body: walk(sortUnordered(res.data)) });
    return res;
  };

  const tokens = {};
  for (const [key, [email, password]] of Object.entries(ACCOUNTS)) {
    const login = await call(api, '/login', { method: 'POST', json: { email, password } });
    if (login.status !== 200) throw new Error(`Login ${key} gagal di ${origin}: ${login.status}`);
    tokens[key] = login.data.token;
  }
  const U = tokens.UPDATER;
  const each = async (label, route, options = {}) => {
    for (const key of Object.keys(ACCOUNTS)) rec(`${label} [${key}]`, await call(api, route, { ...options, token: tokens[key] }));
  };
  const file = async (label, url) => {
    for (const key of Object.keys(ACCOUNTS)) {
      const res = await call(origin, url, { token: tokens[key] });
      rec(`${label} [${key}]`, { status: res.status, data: res.status === 200 ? 'FILE' : res.data });
    }
    rec(`${label} [ANON]`, await call(origin, url));
  };

  const masters = rec('stage-masters PROGRAM', await call(api, '/admin/stage-masters?scope=PROGRAM', { token: U }));
  const proposalMasters = rec('stage-masters PROPOSAL', await call(api, '/admin/stage-masters?scope=PROPOSAL', { token: U }));
  const stages = masters.data.data.map((m, i) => ({ stageOrder: m.order, targetDate: `2026-${String(Math.min(12, i + 1)).padStart(2, '0')}-15` }));
  stages.splice(3, 0, { isCustom: true, stageOrder: 3, name: 'Rapat Koordinasi Regresi', category: 'Review', targetDate: '2026-03-20' });

  // --- Buat program: UPDATER (DPPM), operator DPPM mencoba DHK (dikunci ke direktoratnya), supervisor ditolak
  const programBody = (name, direktorat) => ({
    name, direktorat, sumberDana: 'DAPT', tahunAnggaran: 2026, scheduleMode: 'MANUAL', pagu: 2500000000, deskripsi: 'Regresi', stages,
  });
  const created = rec('create program [UPDATER]', await call(api, '/admin/programs', { method: 'POST', token: U, json: programBody(`${NAME_PREFIX} A`, 'DPPM') }));
  const programId = created.data?.data?.id;
  if (!programId) throw new Error(`Program uji gagal dibuat di ${origin}: ${JSON.stringify(created.data)}`);
  rec('create program invalid [UPDATER]', await call(api, '/admin/programs', { method: 'POST', token: U, json: { name: '', direktorat: 'DPPM', sumberDana: 'XXX', tahunAnggaran: 2026, stages: [] } }));
  const createdB = rec('create program B DHK [UPDATER]', await call(api, '/admin/programs', { method: 'POST', token: U, json: programBody(`${NAME_PREFIX} B`, 'DHK') }));
  const programB = createdB.data?.data?.id;

  // --- Baca: detail, timeline (fase, tahap aktif, overdue), ringkasan
  await each('detail A', `/programs/${programId}/detail`);
  await each('stages A', `/programs/${programId}/stages`);
  await each('detail B', `/programs/${programB}/detail`);

  // --- Edit detail program
  await each('patch A deskripsi', `/admin/programs/${programId}`, { method: 'PATCH', json: { deskripsi: 'Regresi diubah' } });
  rec('patch A invalid [UPDATER]', await call(api, `/admin/programs/${programId}`, { method: 'PATCH', token: U, json: { name: '  ' } }));

  // --- Tahapan: realisasi tahap 1 (operator DPPM), tahap aktif & fase dihitung ulang
  const timeline = await call(api, `/programs/${programId}/stages`, { token: U });
  const [s1, s2] = timeline.data;
  for (const key of ['UPDATER']) {
    rec(`realisasi tahap 1 [${key}]`, await call(api, `/admin/programs/${programId}/schedules/${s1.schedule_id}`, { method: 'PUT', token: tokens[key], json: { actualEnd: '2026-01-10' } }));
  }
  rec('stages A setelah realisasi', await call(api, `/programs/${programId}/stages`, { token: U }));
  rec('detail A setelah realisasi', await call(api, `/programs/${programId}/detail`, { token: U }));

  // --- NCE / revisi target
  rec('revisi tanpa alasan', await call(api, `/admin/programs/${programId}/schedules/${s2.schedule_id}`, { method: 'PUT', token: U, json: { plannedEnd: '2026-05-01' } }));
  rec('revisi dengan alasan', await call(api, `/admin/programs/${programId}/schedules/${s2.schedule_id}`, { method: 'PUT', token: U, json: { plannedEnd: '2026-05-01', reason: 'Menunggu review APIP' } }));
  rec('stages A setelah NCE', await call(api, `/programs/${programId}/stages`, { token: U }));

  // --- Dokumen tahap & proteksi /uploads
  rec('upload dokumen tipe salah', await call(api, `/admin/programs/${programId}/stages/${s2.schedule_id}/document`, {
    method: 'POST', token: U, form: (() => { const f = new FormData(); f.append('file', new Blob(['echo hi']), 'script.sh'); return f; })(),
  }));
  rec('upload dokumen sebelum tahap selesai', await call(api, `/admin/programs/${programId}/stages/${s2.schedule_id}/document`, { method: 'POST', token: U, form: pdfForm() }));
  const uploaded = rec('upload dokumen tahap 1 selesai', await call(api, `/admin/programs/${programId}/stages/${s1.schedule_id}/document`, { method: 'POST', token: U, form: pdfForm() }));
  const fileUrl = uploaded.data?.data?.fileUrl;
  if (fileUrl) {
    await file('unduh dokumen tahap selesai', fileUrl);
    rec('buka kembali tahap 1', await call(api, `/admin/programs/${programId}/schedules/${s1.schedule_id}`, { method: 'PUT', token: U, json: { actualEnd: null } }));
    rec('stages A setelah dibuka kembali', await call(api, `/programs/${programId}/stages`, { token: U }));
    await file('unduh dokumen tahap dibuka kembali', fileUrl);
    rec('hapus dokumen', await call(api, `/admin/programs/${programId}/stages/${s1.schedule_id}/document`, { method: 'DELETE', token: U }));
  }

  // --- Tahap kustom
  const custom = rec('tambah tahap kustom', await call(api, `/admin/programs/${programId}/custom-stage`, {
    method: 'POST', token: U, json: { name: 'Tahap Kustom Regresi', category: 'Pelaksanaan', order: 14, targetDate: '2026-11-01' },
  }));
  rec('stages A dengan tahap kustom', await call(api, `/programs/${programId}/stages`, { token: U }));
  if (custom.data?.data?.id) {
    rec('hapus tahap kustom', await call(api, `/admin/programs/${programId}/custom-stage/${custom.data.data.id}`, { method: 'DELETE', token: U }));
  }

  // --- Impor Excel per baris (UPDATER boleh; lainnya sesuai aturan lama)
  for (const key of ['UPDATER']) {
    rec(`impor excel [${key}]`, await call(api, `/admin/programs/${programId}/proposals/upload`, { method: 'POST', token: tokens[key], form: excelForm() }));
  }
  const list = rec('proposal program A', await call(api, `/proposals?program_id=${programId}&limit=100`, { token: U }));
  await each('proposal program A per akun', `/proposals?program_id=${programId}&limit=100`);
  const ids = (list.data.data || []).map((p) => p.id);
  const one = (list.data.data || []).find((p) => p.judul_proposal === 'Riset Regresi Satu');
  const [, second, third] = proposalMasters.data.data;

  // --- Pindah tahap proposal: scope salah, massal atomik, satuan, riwayat
  if (one) {
    rec('pindah ke tahap PROGRAM ditolak', await call(api, `/admin/proposals/${one.id}/stage`, { method: 'PUT', token: U, json: { newStageMasterId: masters.data.data[0].id } }));
    rec('bulk dengan id salah (atomik)', await call(api, '/admin/proposals/bulk-stage', { method: 'PUT', token: U, json: { proposalIds: [...ids, '00000000-0000-0000-0000-000000000000'], newStageMasterId: second.id } }));
    rec('proposal setelah bulk gagal', await call(api, `/proposals?program_id=${programId}&limit=100`, { token: U }));
    for (const key of ['UPDATER']) {
      rec(`bulk pindah tahap [${key}]`, await call(api, '/admin/proposals/bulk-stage', { method: 'PUT', token: tokens[key], json: { proposalIds: ids, newStageMasterId: second.id } }));
    }
    rec('pindah tahap satuan', await call(api, `/admin/proposals/${one.id}/stage`, { method: 'PUT', token: U, json: { newStageMasterId: third.id } }));
    await each('detail proposal (riwayat tahap)', `/proposals/${one.id}/detail`);

    // --- Pencairan 70/30
    for (const key of ['UPDATER']) {
      rec(`pencairan tahap 1 [${key}]`, await call(api, `/admin/proposals/${one.id}/pencairan/TAHAP_1`, { method: 'PUT', token: tokens[key], json: { status: 'CAIR_KE_PT' } }));
    }
    rec('pencairan tahap 2', await call(api, `/admin/proposals/${one.id}/pencairan/TAHAP_2`, { method: 'PUT', token: U, json: { status: 'MENUNGGU_PENCAIRAN' } }));
    rec('pencairan status salah', await call(api, `/admin/proposals/${one.id}/pencairan/TAHAP_1`, { method: 'PUT', token: U, json: { status: 'NGAWUR' } }));
    rec('detail proposal setelah pencairan', await call(api, `/proposals/${one.id}/detail`, { token: U }));
    await each('ringkasan proposal program A', `/proposals/summary?program_id=${programId}`);

    // --- Arsip proposal
    for (const key of ['UPDATER']) {
      rec(`arsip proposal [${key}]`, await call(api, `/admin/proposals/${one.id}`, { method: 'DELETE', token: tokens[key] }));
    }
    rec('proposal setelah arsip', await call(api, `/proposals?program_id=${programId}&limit=100`, { token: U }));
    rec('detail proposal terarsip', await call(api, `/proposals/${one.id}/detail`, { token: U }));
  }

  // --- Arsip program B (DHK): operator DPPM/DBTPP ditolak, UPDATER boleh, lalu hilang dari daftar
  for (const key of ['UPDATER']) {
    rec(`arsip program B [${key}]`, await call(api, `/admin/programs/${programB}`, { method: 'DELETE', token: tokens[key] }));
  }
  await each('detail B setelah arsip', `/programs/${programB}/detail`);
  await each('daftar program', '/programs');
  await each('ringkasan program', '/programs/summary');
  await each('daftar program (list)', '/programs/list');
  return transcript;
}

async function cleanup() {
  const programs = await prisma.program.findMany({ where: { name: { startsWith: NAME_PREFIX } }, select: { id: true } });
  const ids = programs.map((p) => p.id);
  if (ids.length) {
    // Milestone program dan to-do-nya (redesign milestone) dihapus lebih dulu (FK work_tasks -> milestones).
    await prisma.workTask.deleteMany({ where: { milestone: { programId: { in: ids } } } });
    await prisma.milestone.deleteMany({ where: { programId: { in: ids } } });
    await prisma.activityLog.deleteMany({ where: { programId: { in: ids } } });
    await prisma.dataImport.deleteMany({ where: { programId: { in: ids } } });
    await prisma.program.deleteMany({ where: { id: { in: ids } } });
  }
  await prisma.dataImport.deleteMany({ where: { programId: null, filename: EXCEL_NAME } });
  await prisma.perguruanTinggi.deleteMany({ where: { name: PT_NAME } });
  await prisma.researchTag.deleteMany({ where: { name: TAG_NAME } });
}

const listen = (server) => new Promise((resolve) => { const s = server.listen(0, '127.0.0.1', () => resolve(s)); });

async function main() {
  const legacy = createLegacyApp();
  const legacyServer = await listen(legacy.app);
  const currentServer = await listen(app);
  try {
    await cleanup();
    await createTempUser(prisma, {
      email: REGRESSION_EMAIL,
      name: 'Regresi Updater',
      role: 'UPDATER',
      memberships: [{ unitCode: 'setditjen-bagian-program-dan-pelaporan', role: 'ANGGOTA' }],
    });
    const before = await scenario(`http://127.0.0.1:${legacyServer.address().port}`);
    await cleanup();
    const after = await scenario(`http://127.0.0.1:${currentServer.address().port}`);
    if (process.env.REGRESSION_DUMP) {
      require('fs').writeFileSync(process.env.REGRESSION_DUMP, JSON.stringify({ before, after }, null, 1));
    }
    const diffs = [];
    for (let i = 0; i < Math.max(before.length, after.length); i += 1) {
      const a = before[i];
      const b = after[i];
      if (!a || !b || a.label !== b.label || a.status !== b.status || JSON.stringify(a.body) !== JSON.stringify(b.body)) {
        diffs.push({ step: i, label: a?.label ?? b?.label, before: a && { status: a.status, body: a.body }, after: b && { status: b.status, body: b.body } });
      }
    }
    if (diffs.length) {
      console.error(`BEDA: ${diffs.length} dari ${before.length} langkah.`);
      for (const d of diffs.slice(0, 20)) console.error(JSON.stringify(d).slice(0, 1500));
      process.exitCode = 1;
    } else {
      const statuses = after.reduce((acc, step) => ({ ...acc, [step.status]: (acc[step.status] || 0) + 1 }), {});
      console.log(`SAMA: ${after.length} langkah mutasi & baca identik dengan server acuan Git ${legacy.ref}. Status: ${JSON.stringify(statuses)}`);
    }
  } finally {
    await cleanup().catch((error) => console.error('cleanup:', error.message));
    await deleteTempUsers(prisma, [REGRESSION_EMAIL]).catch((error) => console.error('cleanup akun:', error.message));
    legacyServer.close();
    currentServer.close();
    await legacy.prisma.$disconnect();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
