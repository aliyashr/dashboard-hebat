/*
 * Uji kesetaraan akses endpoint lama (sebelum vs sesudah model permission Tahap 0).
 *
 *   npm run test:access:record   (= --record tmp/access-baseline.json) rekam perilaku saat ini
 *   npm run test:access          (= --verify-legacy) bandingkan server referensi Git dan server sekarang
 *   node tests/api.access-equivalence.js --compare tmp/access-baseline.json
 * Rekam SEBELUM mengubah otorisasi, bandingkan SESUDAHNYA. Hasil bergantung isi DB lokal.
 *
 * Skrip ini TIDAK mengubah data: semua permintaan tulis dikirim dengan body kosong
 * atau ID palsu sehingga berhenti di validasi/otorisasi. Yang dibandingkan adalah
 * status HTTP dan isi respons (JSON) per akun demo per endpoint.
 * Membutuhkan DB lokal yang sudah di-seed (akun demo di seed.js).
 */
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');

const ACCOUNTS = [
  { key: 'SUPERVISOR', email: 'supervisor@gmail.com', password: 'supervisor123' },
  { key: 'UPDATER', email: 'updater@gmail.com', password: 'updater123' },
  { key: 'OPERATOR_DPPM', email: 'dppm@gmail.com', password: 'dppm12345678' },
  { key: 'OPERATOR_DHK', email: 'dhk@gmail.com', password: 'dhk123456789' },
  { key: 'OPERATOR_DBTPP', email: 'dbtpp@gmail.com', password: 'dbtpp1234567' },
];

const FAKE_ID = '00000000-0000-4000-8000-000000000000';

function hash(value) {
  return crypto.createHash('sha1').update(JSON.stringify(value)).digest('hex').slice(0, 12);
}

// Field aditif yang disetujui kontrak (Jalur D: item program pada GET /api/programs, /list, /:id/detail).
// Dikeluarkan dari objek PROGRAM (punya nama_program) pada respons server SEKARANG sebelum di-hash.
// Field lama bernama sama di tempat lain (mis. anggaran_overlay.total_realisasi pada /summary) tetap dibandingkan.
const ADDITIVE_FIELDS = new Set(['total_realisasi', 'serapan_percent']);
function withoutAdditive(value) {
  if (Array.isArray(value)) return value.map(withoutAdditive);
  if (value && typeof value === 'object') {
    const isProgram = Object.hasOwn(value, 'nama_program') && !Object.hasOwn(value, 'judul_proposal');
    return Object.fromEntries(Object.entries(value)
      .filter(([key]) => !(isProgram && ADDITIVE_FIELDS.has(key)))
      .map(([key, v]) => [key, withoutAdditive(v)]));
  }
  return value;
}

async function request(baseUrl, path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data };
}

async function buildCases() {
  const programs = await prisma.program.findMany({
    where: { archivedAt: null },
    select: { id: true, direktorat: true },
    orderBy: { createdAt: 'asc' },
  });
  const proposals = [];
  for (const dir of ['DPPM', 'DHK', 'DBTPP']) {
    const p = await prisma.proposal.findFirst({
      where: { archivedAt: null, program: { direktorat: dir, archivedAt: null } },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    if (p) proposals.push({ id: p.id, dir });
  }
  const doc = await prisma.stageDocument.findFirst({ select: { fileUrl: true } });

  const cases = [
    ['GET', '/api/programs/summary'],
    ['GET', '/api/programs'],
    ['GET', '/api/programs?direktorat=DHK'],
    ['GET', '/api/programs/list?status=Perumusan'],
    ['GET', '/api/proposals/summary'],
    ['GET', '/api/proposals/filters'],
    ['GET', '/api/proposals?limit=5'],
    ['GET', '/api/proposals?direktorat=DPPM&limit=5'],
    ['GET', '/api/knowledge/map-distribution'],
    ['GET', '/api/knowledge/top-institutions'],
    ['GET', '/api/knowledge/activities?limit=5'],
    ['GET', '/api/knowledge/topics'],
    ['GET', '/api/admin/stage-masters?scope=PROGRAM'],
    ['GET', '/api/ai/sessions'],
    ['POST', '/api/admin/programs', {}],
    ['DELETE', `/api/admin/programs/${FAKE_ID}`],
    ['PUT', `/api/admin/programs/${FAKE_ID}/documents/RAB`, {}],
    ['PUT', `/api/admin/programs/${FAKE_ID}/stages/1/realisasi`, {}],
    ['PUT', `/api/admin/programs/${FAKE_ID}/stages/1/revise`, {}],
    ['DELETE', `/api/admin/proposals/${FAKE_ID}`],
    ['DELETE', '/api/admin/proposals/bulk-archive', { proposalIds: [] }],
    ['PUT', '/api/admin/proposals/bulk-stage', { proposalIds: [] }],
    ['PUT', `/api/admin/proposals/${FAKE_ID}/stages/1/schedule`, {}],
    ['PUT', `/api/admin/proposals/${FAKE_ID}/stages/1/realisasi`, {}],
  ];

  for (const p of programs) {
    cases.push(['GET', `/api/programs/${p.id}/detail`]);
    cases.push(['GET', `/api/programs/${p.id}/stages`]);
    cases.push(['PATCH', `/api/admin/programs/${p.id}`, {}]);
    cases.push(['PUT', `/api/admin/programs/${p.id}/schedules/${FAKE_ID}`, {}]);
    cases.push(['DELETE', `/api/admin/programs/${p.id}/custom-stage/${FAKE_ID}`]);
    cases.push(['DELETE', `/api/admin/programs/${p.id}/stages/${FAKE_ID}/document`]);
    cases.push(['POST', `/api/admin/programs/${p.id}/stages/${FAKE_ID}/document`]);
    cases.push(['POST', `/api/admin/programs/${p.id}/proposals/upload`]);
    cases.push(['PUT', `/api/admin/programs/${p.id}/stage`, {}]);
  }
  for (const p of proposals) {
    cases.push(['GET', `/api/proposals/${p.id}/detail`]);
    cases.push(['PUT', `/api/admin/proposals/${p.id}/stage`, {}]);
    cases.push(['PUT', `/api/admin/proposals/${p.id}/pencairan/TAHAP_X`, {}]);
  }
  if (doc) cases.push(['GET', doc.fileUrl]);
  return { cases, programs };
}

// ---------------------------------------------------------------------------
// Bagian 2: MODEL AKSES (admin penuh, pimpinan berbasis posisi). Ekspektasi eksplisit, tidak
// dibandingkan dengan acuan Git karena versi lama tidak punya peran ini. Tidak mengubah data:
// panggilan tulis dikirim dengan body tidak valid sehingga yang berhak berhenti di validasi (400).
// Butuh akun demo dari `npm run db:seed:org`.
// ---------------------------------------------------------------------------
const MODEL_ACCOUNTS = {
  ADMIN: ['pm@gmail.com', 'pm12345678'],
  PIMPINAN_DITJEN: ['supervisor@gmail.com', 'supervisor123'],
  PIMPINAN_DPPM: ['pimpinan-dppm@gmail.com', 'pimpinandppm123'],
  PIMPINAN_SETDITJEN: ['pimpinan-setditjen@gmail.com', 'pimpinansetditjen123'],
  UPDATER: ['updater@gmail.com', 'updater123'],
};

async function verifyAccessModel(baseUrl) {
  const failures = [];
  let count = 0;
  const tokens = {};
  for (const [key, [email, password]] of Object.entries(MODEL_ACCOUNTS)) {
    const login = await request(baseUrl, '/api/login', { method: 'POST', body: { email, password } });
    if (login.status !== 200) throw new Error(`Login ${key} gagal (${login.status}). Jalankan npm run db:seed:org.`);
    tokens[key] = login.data.token;
  }
  const expectStatus = async (label, account, method, urlPath, expected, body) => {
    count += 1;
    const res = await request(baseUrl, urlPath, { method, token: tokens[account], body });
    const ok = Array.isArray(expected) ? expected.includes(res.status) : res.status === expected;
    if (!ok) failures.push(`${account} ${label}: ${res.status} (harus ${expected})`);
    return res;
  };
  const programOf = async (direktorat) => (await prisma.program.findFirst({ where: { archivedAt: null, direktorat }, select: { id: true } }))?.id;
  const unitId = async (code) => (await prisma.orgUnit.findUnique({ where: { code }, select: { id: true } }))?.id;
  const P = { DPPM: await programOf('DPPM'), DHK: await programOf('DHK'), DBTPP: await programOf('DBTPP') };
  const U = {
    dppmTim: await unitId('dppm-tim-riset'), dhkTim: await unitId('dhk-tim-produk'),
    setTim: await unitId('setditjen-tim-keuangan'), setBagian: await unitId('setditjen-bagian-program-dan-pelaporan'),
  };
  const pimpinanDppmId = (await prisma.user.findUnique({ where: { email: MODEL_ACCOUNTS.PIMPINAN_DPPM[0] }, select: { id: true } })).id;

  // Program: detail per direktorat
  const programExpect = {
    ADMIN: { DPPM: 200, DHK: 200, DBTPP: 200 },
    PIMPINAN_DITJEN: { DPPM: 200, DHK: 200, DBTPP: 200 },
    PIMPINAN_DPPM: { DPPM: 200, DHK: 404, DBTPP: 404 },
    PIMPINAN_SETDITJEN: { DPPM: [403, 404], DHK: [403, 404], DBTPP: [403, 404] },
  };
  for (const [account, byDir] of Object.entries(programExpect)) {
    for (const [dir, expected] of Object.entries(byDir)) {
      if (P[dir]) await expectStatus(`GET program ${dir}`, account, 'GET', `/api/programs/${P[dir]}/detail`, expected);
    }
  }
  const dppmList = await expectStatus('GET /api/programs', 'PIMPINAN_DPPM', 'GET', '/api/programs', 200);
  count += 1;
  if (!Array.isArray(dppmList.data) || dppmList.data.some((p) => p.direktorat !== 'DPPM')) failures.push('PIMPINAN_DPPM daftar program memuat direktorat lain');

  // Ruang kerja: unit di bawah posisi
  const unitExpect = {
    ADMIN: { dppmTim: 200, dhkTim: 200, setTim: 200 },
    PIMPINAN_DITJEN: { dppmTim: 200, dhkTim: 200, setTim: 200 },
    PIMPINAN_DPPM: { dppmTim: 200, dhkTim: 404, setTim: 404 },
    PIMPINAN_SETDITJEN: { dppmTim: 404, dhkTim: 404, setTim: 200, setBagian: 200 },
  };
  for (const [account, byUnit] of Object.entries(unitExpect)) {
    for (const [key, expected] of Object.entries(byUnit)) {
      await expectStatus(`GET unit ${key}`, account, 'GET', `/api/workspace/units/${U[key]}`, expected);
    }
  }

  // Ubah: admin lolos guard (400 validasi), pimpinan hanya melihat (403)
  await expectStatus('POST milestone tim DHK', 'ADMIN', 'POST', `/api/workspace/units/${U.dhkTim}/milestones`, 400, {});
  await expectStatus('POST tugas tim DHK', 'ADMIN', 'POST', `/api/workspace/units/${U.dhkTim}/tasks`, 400, {});
  await expectStatus('POST milestone tim DPPM', 'PIMPINAN_DPPM', 'POST', `/api/workspace/units/${U.dppmTim}/milestones`, 403, {});
  await expectStatus('POST tugas tim DPPM', 'PIMPINAN_DPPM', 'POST', `/api/workspace/units/${U.dppmTim}/tasks`, 403, { title: 'x', picUserId: pimpinanDppmId });
  await expectStatus('POST milestone tim Setditjen', 'PIMPINAN_DITJEN', 'POST', `/api/workspace/units/${U.setTim}/milestones`, 403, {});
  if (P.DHK) {
    await expectStatus('PATCH program DHK', 'ADMIN', 'PATCH', `/api/admin/programs/${P.DHK}`, 400, { name: '  ' });
    await expectStatus('PATCH program DHK', 'PIMPINAN_DITJEN', 'PATCH', `/api/admin/programs/${P.DHK}`, 403, { name: '  ' });
  }
  if (P.DPPM) await expectStatus('PATCH program DPPM', 'PIMPINAN_DPPM', 'PATCH', `/api/admin/programs/${P.DPPM}`, 403, { name: '  ' });

  // Update Program, Knowledge, Pengaturan, Monitoring
  await expectStatus('GET antrean DHK', 'ADMIN', 'GET', '/api/program-queue/DHK', 200);
  await expectStatus('GET antrean DPPM', 'PIMPINAN_DPPM', 'GET', '/api/program-queue/DPPM', 404);
  await expectStatus('GET knowledge', 'ADMIN', 'GET', '/api/knowledge/topics', 200);
  await expectStatus('GET knowledge', 'PIMPINAN_DITJEN', 'GET', '/api/knowledge/topics', 200);
  await expectStatus('GET knowledge', 'PIMPINAN_DPPM', 'GET', '/api/knowledge/topics', 403);
  await expectStatus('GET /api/org/units', 'ADMIN', 'GET', '/api/org/units', 200);
  await expectStatus('GET /api/org/units', 'PIMPINAN_DITJEN', 'GET', '/api/org/units', 403);
  for (const account of ['ADMIN', 'PIMPINAN_DITJEN', 'PIMPINAN_DPPM', 'PIMPINAN_SETDITJEN']) {
    await expectStatus('GET monitoring (lolos guard, stub)', account, 'GET', '/api/monitoring/scope', 501);
  }
  await expectStatus('GET monitoring', 'UPDATER', 'GET', '/api/monitoring/scope', 403);

  // Peran Pimpinan di unit Tim ditolak (tidak mengubah data)
  await expectStatus('Pimpinan di unit Tim', 'ADMIN', 'POST', `/api/org/units/${U.dppmTim}/members`, 400, { userId: pimpinanDppmId, role: 'PIMPINAN' });

  // Menu dari /api/me/access
  const menus = {
    ADMIN: { program: true, monitoring: true, knowledge: true, pengaturan: true },
    PIMPINAN_DITJEN: { program: true, monitoring: true, knowledge: true, pengaturan: false },
    PIMPINAN_DPPM: { program: true, monitoring: true, knowledge: false, pengaturan: false },
    PIMPINAN_SETDITJEN: { program: false, monitoring: true, knowledge: false, pengaturan: false },
  };
  for (const [account, expected] of Object.entries(menus)) {
    const res = await expectStatus('GET /api/me/access', account, 'GET', '/api/me/access', 200);
    count += 1;
    for (const [key, value] of Object.entries(expected)) {
      if (res.data?.data?.menu?.[key] !== value) failures.push(`${account} menu.${key} = ${res.data?.data?.menu?.[key]} (harus ${value})`);
    }
  }

  if (failures.length) {
    console.error(`MODEL AKSES: ${failures.length} dari ${count} pemeriksaan GAGAL`);
    for (const f of failures) console.error('  ' + f);
    process.exitCode = 1;
  } else {
    console.log(`MODEL AKSES: ${count} pemeriksaan sesuai (admin penuh, Pimpinan Ditjen, Pimpinan DPPM, Pimpinan Sekretariat, Pimpinan di unit Tim ditolak).`);
  }
}

async function main() {
  const [mode, file] = process.argv.slice(2);
  if (!['--record', '--compare', '--verify-legacy'].includes(mode) || mode !== '--verify-legacy' && !file) {
    console.error('Pemakaian: node tests/api.access-equivalence.js --verify-legacy | --record|--compare <file.json>');
    process.exit(2);
  }

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const result = {};
  let legacy;
  let legacyServer;
  let referenceUrl;
  const reference = {};

  try {
    if (mode === '--verify-legacy') {
      legacy = require('./helpers/legacyApp').createLegacyApp();
      legacyServer = await new Promise((resolve) => {
        const s = legacy.app.listen(0, '127.0.0.1', () => resolve(s));
      });
      referenceUrl = `http://127.0.0.1:${legacyServer.address().port}`;
    }
    const { cases, programs } = await buildCases();
    // label program per urutan + direktorat agar laporan mudah dibaca
    const label = (urlPath) =>
      programs.reduce((acc, p, i) => acc.split(p.id).join(`<P${i}:${p.direktorat}>`), urlPath);

    for (const account of ACCOUNTS) {
      const login = await request(baseUrl, '/api/login', {
        method: 'POST',
        body: { email: account.email, password: account.password },
      });
      if (login.status !== 200) throw new Error(`Login ${account.email} gagal: ${login.status}`);
      const token = login.data.token;
      const legacyLogin = referenceUrl && await request(referenceUrl, '/api/login', {
        method: 'POST', body: { email: account.email, password: account.password },
      });
      if (legacyLogin && legacyLogin.status !== 200) throw new Error(`Login referensi ${account.key} gagal`);

      // tanpa token selalu 401
      for (const [method, path, body] of cases) {
        const res = await request(baseUrl, path, { method, token, body });
        const isFile = typeof res.data === 'string' && res.status === 200;
        result[`${account.key} ${method} ${label(path)}`] = {
          status: res.status,
          body: isFile ? 'FILE' : hash(withoutAdditive(res.data)),
          message: typeof res.data === 'object' && res.data ? res.data.message ?? null : null,
        };
        if (referenceUrl) {
          const before = await request(referenceUrl, path, { method, token: legacyLogin.data.token, body });
          // Prisma menyertakan path sumber absolut pada error. Hanya root folder
          // snapshot yang dinormalkan; status, pesan, baris, dan data tetap dibandingkan.
          if (typeof before.data?.message === 'string') {
            before.data.message = before.data.message.split(legacy.snapshot).join(legacy.root);
          }
          reference[`${account.key} ${method} ${label(path)}`] = {
            status: before.status,
            body: typeof before.data === 'string' && before.status === 200 ? 'FILE' : hash(before.data),
            message: typeof before.data === 'object' && before.data ? before.data.message ?? null : null,
          };
        }
      }
    }
    const anon = await request(baseUrl, '/api/programs');
    result['ANON GET /api/programs'] = { status: anon.status, body: hash(anon.data), message: anon.data.message };
    if (referenceUrl) {
      const before = await request(referenceUrl, '/api/programs');
      reference['ANON GET /api/programs'] = { status: before.status, body: hash(before.data), message: before.data.message };
      const output = path.join(__dirname, '../tmp/access-baseline.json');
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, JSON.stringify(reference, null, 2));
      console.log(`Acuan dibangun ulang dari ${legacy.ref} + prasyarat keamanan; bukan rekaman asli yang hilang.`);
    }

    if (mode === '--verify-legacy') await verifyAccessModel(baseUrl);

    if (mode === '--record') {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify(result, null, 2));
      console.log(`Terekam ${Object.keys(result).length} kasus ke ${file}`);
    } else {
      const baseline = referenceUrl ? reference : JSON.parse(fs.readFileSync(file, 'utf8'));
      const diffs = [];
      for (const key of new Set([...Object.keys(baseline), ...Object.keys(result)])) {
        const a = baseline[key];
        const b = result[key];
        if (!a || !b || a.status !== b.status || a.body !== b.body) diffs.push({ key, before: a, after: b });
      }
      if (diffs.length) {
        console.error(`BEDA: ${diffs.length} dari ${Object.keys(baseline).length} kasus`);
        for (const d of diffs) console.error(JSON.stringify(d));
        process.exitCode = 1;
      } else {
        console.log(`SAMA: ${Object.keys(result).length} kasus identik dengan ${referenceUrl ? 'server referensi Git' : 'rekaman'}.`);
      }
    }
  } finally {
    server.close();
    if (legacyServer) legacyServer.close();
    if (legacy) await legacy.prisma.$disconnect();
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
