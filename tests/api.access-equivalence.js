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
