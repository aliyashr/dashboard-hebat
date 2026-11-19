// Browser + DB Jalur F, tanpa dependensi tambahan. Jalankan sesudah build frontend.
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { getJwtSignOptions } = require('../backend/src/config/auth');
const output = path.resolve(__dirname, '../tmp/monitoring-browser');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Browser {
  constructor(socket) {
    this.socket = socket; this.id = 0; this.pending = new Map(); this.errors = [];
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.method === 'Runtime.exceptionThrown') this.errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      const entry = this.pending.get(message.id); if (!entry) return;
      this.pending.delete(message.id); clearTimeout(entry.timeout);
      if (message.error) entry.reject(new Error(message.error.message)); else entry.resolve(message.result);
    });
  }
  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      const timeout = setTimeout(() => { this.pending.delete(id); reject(new Error(`CDP timeout ${method}`)); }, 20000);
      this.pending.set(id, { resolve, reject, timeout });
      this.socket.send(JSON.stringify({ id, method, params, sessionId: this.sessionId }));
    });
  }
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  async waitFor(expression) {
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) { if (await this.evaluate(expression)) return; await sleep(100); }
    throw new Error(`Browser timeout: ${expression}`);
  }
  async click(expression) { await this.waitFor(`!!(${expression})`); await this.evaluate(`(${expression}).click()`); }
  async screenshot(name) { const data = await this.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(output, `${name}.png`), Buffer.from(data.data, 'base64')); }
}

const { todayJakarta, addDaysISO } = require('../backend/src/utils/period');
const workspaceQueries = require('../backend/src/modules/workspace/workspace.queries');
const queueQueries = require('../backend/src/modules/program-queue/program-queue.queries');
const programServices = require('../backend/src/modules/program/program.services');
const date = (s) => new Date(`${s}T00:00:00Z`);

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const executable = [process.env.BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((p) => p && fs.existsSync(p));
  assert.ok(executable, 'Chrome/Edge diperlukan, atau isi BROWSER_PATH.');
  const made = { users: [], units: [] }, checks = [];
  let server, processBrowser, browser;
  const today = todayJakarta(), due = addDaysISO(today, -1), month = due.slice(0, 7), suffix = Date.now();
  try {
    const units = await prisma.orgUnit.findMany({ where: { isActive: true } });
    const ditjen = units.find((u) => u.type === 'DITJEN'), dppm = units.find((u) => u.direktoratCode === 'DPPM'), dhk = units.find((u) => u.direktoratCode === 'DHK');
    assert.ok(ditjen && dppm && dhk, 'Struktur organisasi fondasi diperlukan.');
    const createTeam = async (parent, name) => {
      const u = await prisma.orgUnit.create({ data: { parentId: parent.id, type: 'TIM', name, code: `test-f-${made.units.length}-${suffix}`, hasWorkspace: true } });
      made.units.push(u); return u;
    };
    const team = await createTeam(dppm, 'Tim Uji Monitoring F'), other = await createTeam(dhk, 'Tim Lain Monitoring F');
    const password = 'Monitoring-F-password';
    const createUser = async (label, unit, role, extra = {}) => {
      const u = await prisma.user.create({ data: { name: `Uji F ${label}`, email: `monitoring-f-${label}-${suffix}@example.test`, passwordHash: await bcrypt.hash(password, 4), role: null,
        ...(unit ? { memberships: { create: { unitId: unit.id, role } } } : {}), ...extra } }); made.users.push(u); return u;
    };
    const leader = await createUser('leader', ditjen, 'PIMPINAN');
    const director = await createUser('director', dppm, 'PIMPINAN');
    const coordinator = await createUser('coordinator', team, 'KOORDINATOR');
    const member = await createUser('member', team, 'ANGGOTA');
    const admin = await createUser('admin', null, null, { isSystemAdmin: true });
    made.milestone = await prisma.milestone.create({ data: { unitId: team.id, title: 'Target Uji Monitoring', targetDate: date(due), createdById: coordinator.id } });
    await prisma.workTask.createMany({ data: [
      ...Array.from({ length: 102 }, (_, i) => ({ unitId: team.id, title: `Tugas Uji F ${i}`, dueDate: date(due), status: i === 0 ? 'SELESAI' : 'BERJALAN', completedAt: i === 0 ? new Date() : null, picUserId: coordinator.id, createdById: coordinator.id, milestoneId: made.milestone.id })),
      { unitId: team.id, title: 'Tanpa tenggat', picUserId: coordinator.id, createdById: coordinator.id },
      { unitId: team.id, title: 'Di luar bulan', dueDate: date(addDaysISO(`${month}-01`, -1)), picUserId: coordinator.id, createdById: coordinator.id },
      { unitId: team.id, title: 'Arsip tersembunyi', dueDate: date(due), picUserId: coordinator.id, createdById: coordinator.id, archivedAt: new Date() },
      { unitId: other.id, title: 'Rahasia tim lain', dueDate: date(due), picUserId: member.id, createdById: member.id },
    ] });
    const master = await prisma.stageMaster.findFirst({ where: { scope: 'PROGRAM' }, orderBy: { order: 'asc' } });
    const proposalMaster = await prisma.stageMaster.findFirst({ where: { scope: 'PROPOSAL' }, orderBy: { order: 'asc' } });
    made.program = await prisma.program.create({ data: { name: `Program Uji Monitoring ${suffix}`, direktorat: 'DPPM', sumberDana: 'DAPT', fase: 'BERJALAN', tahunAnggaran: Number(month.slice(0, 4)), pagu: null, currentStageId: master.id,
      stageSchedules: { create: [
        { isCustom: true, customName: 'Target custom F', plannedStart: date(addDaysISO(due, -3)), plannedEnd: date(due) },
        { stageMasterId: master.id, plannedStart: date(addDaysISO(due, -10)), plannedEnd: date(addDaysISO(due, -5)), actualStart: date(addDaysISO(due, -10)), actualEnd: date(due) },
      ] } } });
    made.institution = await prisma.perguruanTinggi.create({ data: { name: `Universitas Monitoring ${suffix}` } });
    made.proposal = await prisma.proposal.create({ data: { programId: made.program.id, perguruanTinggiId: made.institution.id, judulRiset: 'Riset Uji Monitoring', namaPeneliti: 'Peneliti F', danaDisetujui: 1000, currentStageId: proposalMaster.id,
      pencairans: { create: [{ tahap: 'TAHAP_1', status: 'CAIR_KE_PT', jumlah: 700 }, { tahap: 'TAHAP_2', status: 'DIKEMBALIKAN_LPDP', jumlah: 300, catatan: 'Perlu revisi uji F' }] } } });
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const tokenFor = (u) => jwt.sign({ userId: u.id, role: null }, process.env.JWT_SECRET, getJwtSignOptions());
    const api = async (url, u = leader) => { const r = await fetch(`${base}/api/monitoring${url}`, { headers: { Authorization: `Bearer ${tokenFor(u)}` } }); return { status: r.status, body: await r.json() }; };
    const query = `unit_id=${team.id}&month=${month}`;
    const overview = await api(`/overview?${query}`, coordinator);
    assert.equal(overview.status, 200); assert.equal(overview.body.data.level, 'TIM');
    assert.deepEqual(overview.body.data.attention, { overdue_stages: 0, late_tasks: 101, late_milestones: 1, returned_pencairan: 0 });
    assert.equal((await api(`/attention/late_tasks?${query}`, coordinator)).body.data.length, 101);
    const teamData = (await api(`/team/${team.id}?month=${month}`, coordinator)).body.data;
    assert.deepEqual(teamData.by_pic[0], { user: { id: coordinator.id, name: coordinator.name }, total: 102, done: 1, late: 101, state: 'LATE' });
    assert.deepEqual(teamData.milestones[0].progress, { total: 102, done: 1, percent: 1 });
    assert.equal(teamData.milestones[0].can_delete, false);
    const expectedTrend = await workspaceQueries.trendByWeek([team.id], { weeks: 8 });
    assert.deepEqual((await api(`/trend?unit_id=${team.id}`, coordinator)).body.data, expectedTrend);
    checks.push('DB nyata: tugas 102 item, pagination, arsip, tanpa tenggat, bulan, PIC, milestone, tren A');
    const full = (await api(`/overview?unit_id=${ditjen.id}&month=${month}`)).body.data;
    const row = full.rows.find((r) => r.unit_id === dppm.id);
    const summary = await programServices.getSummary({ operatorDirektorat: ['DPPM'] });
    const stats = summary.direktorat_stats[0];
    assert.equal(row.programs_active, summary.status_count.perumusan + summary.status_count.ongoing);
    assert.equal(row.serapan_percent, stats.anggaran ? Number((stats.realisasi * 100 / stats.anggaran).toFixed(1)) : 0);
    assert.equal(row.overdue_stages, (await queueQueries.overdueStages(['DPPM'])).length);
    const overdue = (await api(`/attention/overdue_stages?unit_id=${dppm.id}&month=${month}`, director)).body.data;
    assert.equal(overdue.filter((s) => s.program_id === made.program.id).length, 1);
    const returned = (await api(`/attention/returned_pencairan?unit_id=${dppm.id}&month=${month}`, director)).body.data;
    assert.equal(returned.filter((p) => p.id === made.proposal.id).length, 1);
    assert.equal(returned.find((p) => p.id === made.proposal.id).tahap, 'TAHAP_2');
    assert.ok(full.rows.some((r) => r.type === 'SEKRETARIAT' && !r.holds_programs && r.serapan_percent === null));
    checks.push('DB nyata: overdue custom memakai B; program aktif/serapan memakai ringkasan existing; pencairan dikembalikan');
    for (const path of ['/scope', `/overview?${query}`, `/team/${team.id}`, '/trend', `/attention/late_tasks?${query}`]) assert.equal((await api(path, member)).status, 403);
    // Model akses baru: admin sistem = akses penuh, Monitoring semua cakupan.
    for (const path of ['/scope', `/overview?${query}`, `/team/${team.id}`, '/trend', `/attention/late_tasks?${query}`]) assert.equal((await api(path, admin)).status, 200);
    for (const path of [`/overview?unit_id=${other.id}`, `/team/${other.id}`, `/trend?unit_id=${dppm.id}`, `/attention/late_tasks?unit_id=${other.id}`]) assert.equal((await api(path, coordinator)).status, 404);
    assert.equal((await api(`/overview?unit_id=${dhk.id}`, director)).status, 404);
    checks.push('DB nyata: pimpinan, direktur, koordinator, anggota (403), admin (akses penuh 200); scope unit lain 404');
    const profile = fs.mkdtempSync(path.join(output, 'profile-'));
    processBrowser = spawn(executable, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-background-networking', 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    const ws = await new Promise((resolve, reject) => { let log = ''; const timeout = setTimeout(() => reject(new Error('Chrome tidak tersedia')), 15000);
      processBrowser.once('error', (e) => { clearTimeout(timeout); reject(e); });
      processBrowser.stderr.on('data', (data) => { log += data; const match = log.match(/DevTools listening on (ws:\/\/\S+)/); if (match) { clearTimeout(timeout); resolve(match[1]); } }); });
    const socket = new WebSocket(ws); await once(socket, 'open'); browser = new Browser(socket);
    const target = await browser.send('Target.createTarget', { url: 'about:blank' });
    browser.sessionId = (await browser.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
    await browser.send('Page.enable'); await browser.send('Runtime.enable');
    await browser.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    const q = (s) => `document.querySelector(${JSON.stringify(s)})`;
    const button = (text) => `Array.from(document.querySelectorAll('button')).find(el=>el.textContent.trim()===${JSON.stringify(text)})`;
    const goto = async (url) => { await browser.send('Page.navigate', { url: `${base}${url}` }); await browser.waitFor('document.readyState === "complete"'); };
    const login = async (u) => {
      await goto('/login');
      const status = await browser.evaluate(`(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ email: u.email, password })})});const d=await r.json();localStorage.setItem('token',d.token);localStorage.setItem('user',JSON.stringify(d.user));return r.status;})()`);
      assert.equal(status, 200);
    };
    await login(leader); await goto(`/monitoring?month=${month}`);
    await browser.waitFor(`!!(${q('nav[aria-label="Jejak cakupan"]')})`);
    assert.equal(await browser.evaluate(`${q('select[aria-label="Cakupan Monitoring"]')}.value`), ditjen.id);
    assert.ok(await browser.evaluate('document.body.textContent.includes("Tidak memegang program")'));
    await browser.screenshot('ditjen');
    await browser.click(q(`button[aria-label="Buka ${dppm.name}"]`));
    await browser.waitFor(`new URLSearchParams(location.search).get('unit')===${JSON.stringify(dppm.id)} && !!(${q(`button[aria-label="Buka ${team.name}"]`)})`);
    await browser.screenshot('direktorat');
    await browser.click(q(`button[aria-label="Buka ${team.name}"]`));
    await browser.waitFor('document.body.textContent.includes("Tugas per PIC") && document.body.textContent.includes("101 terlambat")');
    assert.equal(await browser.evaluate('Array.from(document.querySelectorAll("th")).some(el=>el.textContent.includes("Program aktif"))'), false);
    assert.equal(await browser.evaluate('document.querySelectorAll("canvas").length'), 1);
    await browser.screenshot('tim');
    await browser.click(`Array.from(document.querySelectorAll('button')).find(el=>el.textContent.includes('Tugas terlambat'))`);
    await browser.waitFor(`!!(${q('dialog[open]')}) && ${q('dialog')}.querySelectorAll('li').length===101`);
    assert.equal(await browser.evaluate(`${q('dialog')}.querySelectorAll('a').length`), 101);
    await browser.screenshot('attention');
    await browser.click(q('button[aria-label="Tutup rincian"]'));
    assert.equal(await browser.evaluate(`!!(${q('dialog[open]')})`), false);
    await browser.evaluate(`(()=>{const el=${q('input[aria-label="Bulan Monitoring"]')};Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'2001-02');el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await browser.waitFor('document.body.textContent.includes("Belum ada tugas bertenggat pada bulan ini.")');
    assert.equal(await browser.evaluate('new URLSearchParams(location.search).get("month")'), '2001-02');
    checks.push('Browser: drill-down Ditjen → Direktorat → Tim, satu grafik, detail 101 tugas, filter bulan kosong');
    await login(director); await goto(`/monitoring?month=${month}`);
    await browser.waitFor(`!!(${q('nav[aria-label="Jejak cakupan"]')})`);
    const options = await browser.evaluate(`Array.from(${q('select[aria-label="Cakupan Monitoring"]')}.options).map(o=>o.value)`);
    assert.ok(options.includes(dppm.id) && options.includes(team.id)); assert.ok(!options.includes(ditjen.id) && !options.includes(dhk.id));
    await login(coordinator); await goto(`/monitoring?month=${month}`);
    await browser.waitFor('document.body.textContent.includes("101 terlambat")');
    assert.deepEqual(await browser.evaluate(`Array.from(${q('select[aria-label="Cakupan Monitoring"]')}.options).map(o=>o.value)`), [team.id]);
    await browser.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await browser.waitFor(`!!(${q('button[aria-label="Buka menu"]')})`);
    assert.ok(await browser.evaluate('document.documentElement.scrollWidth<=innerWidth'));
    await browser.screenshot('mobile');
    await login(member); await goto(`/monitoring?month=${month}`);
    // Tahap 3: guard tanpa akses mengalihkan ke Beranda (/).
    await browser.waitFor('location.pathname === "/" && document.body.textContent.includes("Lihat semua tugas")');
    assert.equal(await browser.evaluate('Array.from(document.querySelectorAll("a")).some(a=>a.getAttribute("href")==="/monitoring")'), false);
    checks.push('Browser: pilihan terkunci direktur/koordinator; menu dan URL anggota ditolak; mobile tanpa overflow');
    assert.deepEqual(browser.errors, []);
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ checks, javascript_errors: browser.errors }, null, 2));
    checks.forEach((check) => console.log(`PASS ${check}`));
    console.log(`Jalur F: ${checks.length} kelompok pemeriksaan browser/DB lolos.`);
  } catch (error) {
    if (browser) { await browser.screenshot('failure').catch(() => {}); fs.writeFileSync(path.join(output, 'failure.json'), JSON.stringify({ error: error.message, page: await browser.evaluate('({url:location.href,text:document.body.innerText})').catch(() => null), javascript_errors: browser.errors }, null, 2)); }
    throw error;
  } finally {
    if (browser) { browser.sessionId = undefined; await browser.send('Browser.close').catch(() => {}); browser.socket.close(); }
    if (processBrowser && processBrowser.exitCode === null) processBrowser.kill();
    if (made.units.length) {
      const ids = made.units.map((u) => u.id);
      await prisma.workTask.deleteMany({ where: { unitId: { in: ids } } });
      await prisma.milestone.deleteMany({ where: { unitId: { in: ids } } });
    }
    if (made.program) await prisma.program.delete({ where: { id: made.program.id } });
    if (made.institution) await prisma.perguruanTinggi.delete({ where: { id: made.institution.id } });
    for (const user of made.users) await prisma.user.delete({ where: { id: user.id } });
    for (const unit of [...made.units].reverse()) await prisma.orgUnit.delete({ where: { id: unit.id } });
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    await prisma.$disconnect();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
