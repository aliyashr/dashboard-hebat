/*
 * End-to-end smoke test for every current API route.
 * Run manually: node tests/api.smoke.js
 * It creates one program, one import, and one proposal, then deletes its test data.
 */
require('dotenv').config();

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'local-api-smoke-test-secret-that-is-at-least-32-characters';
}

const XLSX = require('xlsx');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');

let httpServer;
let programId;
let importId;
let testInstitutionName;

function assertStatus(response, expectedStatus, label) {
  if (response.status !== expectedStatus) {
    throw new Error(`${label}: expected ${expectedStatus}, received ${response.status}. ${JSON.stringify(response.body)}`);
  }
}

async function request(baseUrl, path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await response.json() : await response.text();
  return { status: response.status, body };
}

async function main() {
  httpServer = await new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
  const port = httpServer.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api`;
  const now = Date.now();
  testInstitutionName = `Universitas API Test ${now}`;

  try {
    const invalidLogin = await request(baseUrl, '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'missing@example.test', password: 'not-a-real-password' }),
    });
    assertStatus(invalidLogin, 401, 'POST /api/login (invalid credentials)');

    const login = await request(baseUrl, '/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'updater@lpdp.go.id', password: 'updater123' }),
    });
    assertStatus(login, 200, 'POST /api/login');
    const headers = { Authorization: `Bearer ${login.body.token}` };

    const publicChecks = [
      '/programs/summary',
      '/programs',
      '/programs/list',
      '/proposals/summary',
      '/proposals?page=1&limit=10',
      '/proposals/list?page=1&limit=10',
      '/knowledge/map-distribution',
      '/knowledge/top-institutions',
      '/knowledge/activities?page=1&limit=10',
      '/knowledge/topics',
      '/proposals/filters',
    ];
    for (const path of publicChecks) {
      const unauthenticated = await request(baseUrl, path);
      assertStatus(unauthenticated, 401, `GET /api${path} (without token)`);
      const result = await request(baseUrl, path, { headers });
      assertStatus(result, 200, `GET /api${path}`);
    }

    const noToken = await request(baseUrl, '/admin/programs', { method: 'POST' });
    assertStatus(noToken, 401, 'POST /api/admin/programs (without token)');

    const [programStages, proposalStages] = await Promise.all([
      prisma.stageMaster.findMany({ where: { scope: 'PROGRAM' }, orderBy: { order: 'asc' } }),
      prisma.stageMaster.findMany({ where: { scope: 'PROPOSAL' }, orderBy: { order: 'asc' } }),
    ]);
    if (programStages.length === 0 || proposalStages.length < 2) {
      throw new Error('Stage master belum tersedia. Jalankan node seed.js terlebih dahulu.');
    }

    const createProgram = await request(baseUrl, '/admin/programs', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: `API Smoke Test ${now}`,
        direktorat: 'DPPM',
        sumberDana: 'DAPT',
        tahunAnggaran: 2026,
        scheduleMode: 'DURASI',
        startDate: '2026-01-01',
        stages: programStages.map((stage) => ({ stageOrder: stage.order, durasiHari: 1 })),
      }),
    });
    assertStatus(createProgram, 201, 'POST /api/admin/programs');
    programId = createProgram.body.data.id;

    const firstProgramStage = programStages[0];
    const programStageUpdate = await request(baseUrl, `/admin/programs/${programId}/stage`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ stageMasterId: firstProgramStage.id, enteredAt: '2026-01-01T00:00:00.000Z' }),
    });
    assertStatus(programStageUpdate, 200, 'PUT /api/admin/programs/:programId/stage');

    const programRealisasi = await request(baseUrl, `/admin/programs/${programId}/stages/${firstProgramStage.id}/realisasi`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualStart: '2026-01-01T00:00:00.000Z', actualEnd: '2026-01-02T00:00:00.000Z' }),
    });
    assertStatus(programRealisasi, 200, 'PUT /api/admin/programs/:programId/stages/:stageMasterId/realisasi');

    const programRevision = await request(baseUrl, `/admin/programs/${programId}/stages/${firstProgramStage.id}/revise`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ plannedEnd: '2026-01-03T00:00:00.000Z', reason: 'API smoke test' }),
    });
    assertStatus(programRevision, 200, 'PUT /api/admin/programs/:programId/stages/:stageMasterId/revise');

    const documentUpdate = await request(baseUrl, `/admin/programs/${programId}/documents/RAB`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'REVIEWED', fileUrl: 'https://example.test/rab.pdf' }),
    });
    assertStatus(documentUpdate, 200, 'PUT /api/admin/programs/:programId/documents/:type');

    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet([{
      nama_perguruan_tinggi: testInstitutionName,
      judul_riset: 'Riset uji API',
      nama_peneliti: 'Peneliti Uji',
      dana_disetujui: 1000000,
      abstrak: 'Data sementara untuk smoke test.',
    }]);
    XLSX.utils.book_append_sheet(workbook, sheet, 'Proposals');
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    const form = new FormData();
    form.append('file', new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), 'api-smoke.xlsx');
    const upload = await request(baseUrl, `/admin/programs/${programId}/proposals/upload`, {
      method: 'POST', headers, body: form,
    });
    assertStatus(upload, 200, 'POST /api/admin/programs/:programId/proposals/upload');
    importId = upload.body.data.importId;
    const proposalId = upload.body.data.proposals[0].id;

    const firstProposalStage = proposalStages[0];
    const secondProposalStage = proposalStages[1];
    const proposalSchedule = await request(baseUrl, `/admin/proposals/${proposalId}/stages/${firstProposalStage.id}/schedule`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ plannedStart: '2026-02-01T00:00:00.000Z', plannedEnd: '2026-02-02T00:00:00.000Z' }),
    });
    assertStatus(proposalSchedule, 200, 'PUT /api/admin/proposals/:proposalId/stages/:stageMasterId/schedule');

    const proposalRealisasi = await request(baseUrl, `/admin/proposals/${proposalId}/stages/${firstProposalStage.id}/realisasi`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ actualStart: '2026-02-01T00:00:00.000Z', actualEnd: '2026-02-02T00:00:00.000Z' }),
    });
    assertStatus(proposalRealisasi, 200, 'PUT /api/admin/proposals/:proposalId/stages/:stageMasterId/realisasi');

    const proposalStageUpdate = await request(baseUrl, `/admin/proposals/${proposalId}/stage`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ newStageMasterId: secondProposalStage.id }),
    });
    assertStatus(proposalStageUpdate, 200, 'PUT /api/admin/proposals/:proposalId/stage');

    const bulkStageUpdate = await request(baseUrl, '/admin/proposals/bulk-stage', {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ proposalIds: [proposalId], newStageMasterId: secondProposalStage.id }),
    });
    assertStatus(bulkStageUpdate, 200, 'PUT /api/admin/proposals/bulk-stage');

    const pencairan = await request(baseUrl, `/admin/proposals/${proposalId}/pencairan/TAHAP_1`, {
      method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'CAIR_KE_PT', tanggalCair: '2026-02-03T00:00:00.000Z', catatan: 'API smoke test' }),
    });
    assertStatus(pencairan, 200, 'PUT /api/admin/proposals/:proposalId/pencairan/:tahap');

    const detailChecks = [
      `/programs/${programId}/detail`,
      `/programs/${programId}/stages`,
      `/proposals/${proposalId}/detail`,
      `/proposals?program_id=${programId}&page=1&limit=10`,
      `/proposals/summary?program_id=${programId}`,
      `/knowledge/map-distribution?institusi=Universitas%20API%20Test`,
      `/knowledge/top-institutions?institusi=Universitas%20API%20Test`,
      `/knowledge/activities?institusi=Universitas%20API%20Test&page=1&limit=10`,
    ];
    for (const path of detailChecks) {
      const result = await request(baseUrl, path, { headers });
      assertStatus(result, 200, `GET /api${path}`);
    }

    console.log('API smoke test passed: all current routes returned expected responses.');
  } finally {
    if (programId) await prisma.program.delete({ where: { id: programId } });
    if (importId) await prisma.dataImport.delete({ where: { id: importId } });
    if (testInstitutionName) {
      await prisma.perguruanTinggi.deleteMany({ where: { name: testInstitutionName } });
    }
    if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('API smoke test failed:', error);
  process.exitCode = 1;
});
