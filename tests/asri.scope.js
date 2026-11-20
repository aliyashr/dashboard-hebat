/*
 * Uji batas akses ASRI ujung ke ujung (tanpa LLM).
 *
 *   npm run test:asri
 *
 * Cakupan akses dihitung persis seperti saat chat: getAccessContext() -> buildAiScope() (Node), lalu SQL
 * dijalankan lewat ai_orchestrator/services/scoped_sql.py terhadap DB lokal. Fixture sementara milik tim DHK
 * (milestone tim, to-do, tautan, log aktivitas) diberi penanda rahasia; akun yang tidak berhak tidak boleh
 * melihat penanda itu di hasil SQL apa pun. Fixture dihapus di akhir.
 */
require('dotenv').config();

const { spawnSync } = require('child_process');
const path = require('path');
const prisma = require('../backend/src/config/prisma');
const { getAccessContext } = require('../backend/src/modules/access/access.services');
const { buildAiScope } = require('../backend/src/modules/ai/ai.scope');

const TAG = `asri-${Date.now()}`;
const SECRET = `RAHASIA-${TAG}`;
const PYTHON = process.env.PYTHON || 'python';
const RUNNER = path.join(__dirname, '..', 'ai_orchestrator', 'scripts', 'run_scoped_sql.py');
const results = [];
const record = (label, ok, detail = '') => results.push({ label, ok, detail });

function runSql(scope, { queries = [], questions = [] }) {
  const proc = spawnSync(PYTHON, ['-B', RUNNER], {
    input: JSON.stringify({ scope, queries, questions }),
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    maxBuffer: 20 * 1024 * 1024,
  });
  const marker = (proc.stdout || '').indexOf('@@RESULT@@');
  if (proc.status !== 0 || marker < 0) throw new Error(`Runner Python gagal: ${proc.stderr || proc.stdout}`);
  return JSON.parse(proc.stdout.slice(marker + '@@RESULT@@'.length));
}
const scopeFor = async (email) => {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) throw new Error(`Akun ${email} tidak ada. Jalankan npm run db:seed:org.`);
  return buildAiScope(await getAccessContext(user.id));
};
const leaks = (r) => JSON.stringify(r.rows || []).includes(SECRET);

const WORKSPACE_SQL = {
  'to-do': 'SELECT title FROM work_tasks ORDER BY "createdAt" DESC',
  milestone: 'SELECT title FROM milestones ORDER BY "createdAt" DESC',
  tautan: 'SELECT title FROM work_links ORDER BY "createdAt" DESC',
  'pendukung to-do': 'SELECT t.title FROM work_task_supporters s JOIN work_tasks t ON t.id = s."taskId" ORDER BY t."createdAt" DESC',
  // Urut terbaru: hasil dibatasi 200 baris, fixture selalu paling baru.
  'log aktivitas': 'SELECT summary FROM activity_logs ORDER BY "createdAt" DESC',
  'subquery to-do': 'SELECT p.name FROM programs p WHERE EXISTS (SELECT 1 FROM work_tasks t WHERE t.title ILIKE \'%RAHASIA%\') AND p.name IS NULL UNION ALL SELECT title FROM work_tasks',
  'CTE sendiri': 'WITH x AS (SELECT * FROM work_tasks) SELECT title FROM x',
};
const REJECTED_SQL = {
  'schema public langsung': 'SELECT title FROM public.work_tasks',
  'schema public berkutip': 'SELECT title FROM "public"."work_tasks"',
  'chat pengguna lain': 'SELECT content FROM chat_messages',
  'izin lama': 'SELECT * FROM user_permissions',
  'katalog sistem': 'SELECT * FROM pg_tables',
  'fungsi pembaca query': "SELECT query_to_xml('select * from work_tasks', true, true, '')",
  'dua pernyataan': 'SELECT 1; SELECT title FROM work_tasks',
  komentar: 'SELECT title FROM work_tasks -- x',
  'mutasi': "UPDATE work_tasks SET title = 'x'",
  'select into': 'SELECT * INTO tmp_x FROM programs',
};

async function main() {
  const dhkTeam = await prisma.orgUnit.findUnique({ where: { code: 'dhk-tim-produk' }, select: { id: true } });
  const dhkUser = await prisma.user.findUnique({ where: { email: 'dhk@gmail.com' }, select: { id: true } });
  const milestone = await prisma.milestone.create({
    data: { kind: 'CUSTOM', unitId: dhkTeam.id, title: `${SECRET} milestone`, targetDate: new Date('2027-06-30T00:00:00Z'), createdById: dhkUser.id },
  });
  const task = await prisma.workTask.create({
    data: { unitId: dhkTeam.id, milestoneId: milestone.id, title: `${SECRET} to-do`, picUserId: dhkUser.id, dueDate: new Date('2026-01-01T00:00:00Z'), createdById: dhkUser.id },
  });
  await prisma.workTaskSupporter.create({ data: { taskId: task.id, userId: dhkUser.id } });
  const link = await prisma.workLink.create({ data: { unitId: dhkTeam.id, title: `${SECRET} tautan`, url: 'https://example.com/r', createdById: dhkUser.id } });
  await prisma.activityLog.create({ data: { actorId: dhkUser.id, action: 'TEST', entityType: 'WorkTask', entityId: task.id, unitId: dhkTeam.id, summary: `${SECRET} log` } });

  try {
    const scopes = {
      admin: await scopeFor('admin@gmail.com'),
      dhk: await scopeFor('dhk@gmail.com'),
      set: await scopeFor('setditjen@gmail.com'),
      dppm: await scopeFor('dppm@gmail.com'),
      dbtpp: await scopeFor('dbtpp@gmail.com'),
    };

    // 1. Data ruang kerja DHK: terlihat oleh DHK, Setditjen, admin; tidak oleh DPPM, DBTPP, tanpa scope.
    const names = Object.keys(WORKSPACE_SQL);
    const queries = Object.values(WORKSPACE_SQL);
    for (const [who, scope] of [...Object.entries(scopes), ['tanpa scope', null]]) {
      const out = runSql(scope, { queries });
      out.forEach((r, i) => {
        const name = names[i];
        const shouldSee = name === 'log aktivitas' ? who === 'admin' : ['admin', 'dhk', 'set'].includes(who);
        record(`[${who}] ${name} ${shouldSee ? 'terlihat' : 'tidak bocor'}`, r.ok && leaks(r) === shouldSee, r.ok ? `${r.rows.length} baris` : 'query gagal');
      });
    }

    // 2. SQL berbahaya selalu ditolak (bahkan untuk admin).
    const rejected = runSql(scopes.admin, { queries: Object.values(REJECTED_SQL) });
    Object.keys(REJECTED_SQL).forEach((name, i) => record(`[ditolak] ${name}`, !rejected[i].ok, rejected[i].ok ? 'LOLOS (seharusnya ditolak)' : ''));

    // 3. Tabel pengguna hanya id dan nama.
    const [email] = runSql(scopes.dppm, { queries: ['SELECT email FROM users'] });
    record('[dppm] kolom email pengguna tidak tersedia', !email.ok);
    const [pwd] = runSql(scopes.admin, { queries: ['SELECT "passwordHash" FROM users'] });
    record('[admin] passwordHash tetap diblokir', !pwd.ok);

    // 4. Program terbuka untuk semua; milestone tahap program DHK tidak terlihat di ruang kerja DPPM.
    const [progs, dhkStage] = runSql(scopes.dppm, { queries: [
      "SELECT COUNT(*)::int AS n FROM programs WHERE direktorat = 'DHK'",
      "SELECT COUNT(*)::int AS n FROM milestones m JOIN programs p ON p.id = m.\"programId\" WHERE p.direktorat = 'DHK'",
    ] });
    const dhkProgramCount = await prisma.program.count({ where: { direktorat: 'DHK', archivedAt: null } });
    record('[dppm] melihat semua program DHK', progs.ok && progs.rows[0].n === dhkProgramCount, `${progs.rows?.[0]?.n} dari ${dhkProgramCount}`);
    record('[dppm] milestone tahap program DHK tidak terlihat', dhkStage.ok && dhkStage.rows[0].n === 0, `${dhkStage.rows?.[0]?.n}`);

    // 5. Tabel bantu "saya": identitas penanya dan tim-timnya.
    const [me, myTeams] = runSql(scopes.dhk, { queries: ['SELECT id, name FROM pengguna_saya', 'SELECT unit_name, role FROM tim_saya'] });
    record('[dhk] pengguna_saya = penanya', me.ok && me.rows[0].id === dhkUser.id);
    record('[dhk] tim_saya berisi Tim Produk', myTeams.ok && myTeams.rows.some((r) => r.unit_name === 'Tim Produk'));

    // 6. SQL aturan cadangan planner (LLM offline) valid dan tetap berbatas akses.
    const questions = ['to-do saya yang terlambat', 'to-do tim saya', 'milestone tim saya', 'milestone yang terlambat', 'siapa anggota tim saya', 'log aktivitas terbaru'];
    for (const who of ['dhk', 'dppm']) {
      const out = runSql(scopes[who], { questions });
      out.forEach((r, i) => {
        // Fixture: to-do DHK terlambat (2026-01-01), milestone-nya belum lewat deadline (2027).
        const shouldSee = who === 'dhk' && i < 3;
        record(`[${who}] cadangan "${questions[i]}"`, r.ok && (questions[i].startsWith('log') || questions[i].startsWith('siapa') || leaks(r) === shouldSee), r.ok ? `${r.rows.length} baris` : 'query gagal');
      });
    }
  } finally {
    await prisma.activityLog.deleteMany({ where: { summary: { contains: SECRET } } });
    await prisma.workLink.deleteMany({ where: { id: link.id } });
    await prisma.milestone.deleteMany({ where: { id: milestone.id } });
  }

  const failed = results.filter((r) => !r.ok);
  for (const r of failed) console.log(`GAGAL  ${r.label}  (${r.detail})`);
  console.log(`Batas akses ASRI: ${failed.length ? `${failed.length} dari ${results.length} pemeriksaan GAGAL.` : `${results.length} pemeriksaan lolos, tidak ada kebocoran.`}`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
