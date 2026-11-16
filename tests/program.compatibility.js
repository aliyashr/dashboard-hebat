// Jalur D menambah dua field baca yang disetujui arsitektur. Bandingkan seluruh
// field lama terhadap server Git fondasi; jangan mengubah acuan bersama.
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { createLegacyApp } = require('./helpers/legacyApp');
const accounts = [['supervisor@gmail.com', 'supervisor123'], ['updater@gmail.com', 'updater123'],
  ['dppm@gmail.com', 'dppm12345678'], ['dhk@gmail.com', 'dhk123456789'], ['dbtpp@gmail.com', 'dbtpp1234567']];
async function start(app) { return new Promise((resolve) => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); }); }
async function request(base, url, token, credentials) {
  const response = await fetch(`${base}${url}`, { method: credentials ? 'POST' : 'GET',
    headers: credentials ? { 'Content-Type': 'application/json' } : token ? { Authorization: `Bearer ${token}` } : {},
    body: credentials ? JSON.stringify(credentials) : undefined });
  return { status: response.status, data: await response.json() };
}
async function main() {
  const legacy = createLegacyApp(); const servers = [];
  try {
    servers.push(await start(legacy.app), await start(app));
    const bases = servers.map((server) => `http://127.0.0.1:${server.address().port}`);
    const programs = await prisma.program.findMany({ where: { archivedAt: null }, select: { id: true } });
    const paths = ['/api/programs', '/api/programs/list', '/api/programs/summary', '/api/programs?direktorat=DHK',
      '/api/programs?tahunAnggaran=2026', '/api/proposals?limit=5', '/api/proposals/summary', '/api/proposals/filters',
      ...programs.flatMap((program) => [`/api/programs/${program.id}/detail`, `/api/programs/${program.id}/stages`])];
    let count = 0;
    for (const [email, password] of accounts) {
      const logins = await Promise.all(bases.map((base) => request(base, '/api/login', undefined, { email, password })));
      assert.ok(logins.every((login) => login.status === 200), `Login ${email}`);
      for (const path of paths) {
        const [before, after] = await Promise.all(bases.map((base, index) => request(base, path, logins[index].data.token)));
        assert.equal(after.status, before.status, `${email} ${path}`);
        const additive = after.status === 200 && (/^\/api\/programs(?:\/list)?(?:\?|$)/.test(path) || /^\/api\/programs\/[^/]+\/detail$/.test(path));
        let data = after.data;
        if (additive) {
          const originalFields = ({ total_realisasi, serapan_percent, ...fields }) => {
            assert.ok(Number.isFinite(total_realisasi)); assert.ok(Number.isFinite(serapan_percent));
            return fields;
          };
          data = Array.isArray(data) ? data.map(originalFields) : originalFields(data);
        }
        assert.deepEqual(data, before.data, `${email} ${path}: field lama harus identik`);
        count += 1;
      }
    }
    console.log(`SAMA: ${count} respons baca; seluruh status dan field lama identik. Hanya total_realisasi dan serapan_percent ditambahkan.`);
  } finally {
    for (const server of servers) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    await legacy.prisma.$disconnect(); await prisma.$disconnect();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
