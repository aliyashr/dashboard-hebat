// Uji integrasi DB + browser Jalur B. Chrome/Edge lokal, tanpa library tambahan.
// node tests/program-queue.browser.js (sesudah build frontend).
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { todayJakarta, addDaysISO, isoToDbDate } = require('../backend/src/utils/period');
const output = path.resolve(__dirname, '../tmp/program-queue-browser');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class CDP {
  constructor(socket) {
    this.socket = socket; this.id = 0; this.pending = new Map(); this.errors = [];
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.method === 'Runtime.exceptionThrown') this.errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      const entry = this.pending.get(message.id);
      if (!entry) return;
      clearTimeout(entry.timeout); this.pending.delete(message.id);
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
  async screenshot(name) {
    const result = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(output, `${name}.png`), Buffer.from(result.data, 'base64'));
  }
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const executable = [process.env.BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((file) => file && fs.existsSync(file));
  assert.ok(executable, 'Chrome/Edge tidak ditemukan. Isi BROWSER_PATH.');
  const checks = [];
  const today = todayJakarta();
  const created = {};
  let server; let browser; let cdp;
  try {
    const masters = await prisma.stageMaster.findMany({ where: { scope: 'PROGRAM' }, orderBy: { order: 'asc' }, take: 2 });
    const proposalMasters = await prisma.stageMaster.findMany({ where: { scope: 'PROPOSAL' }, orderBy: { order: 'asc' }, take: 2 });
    assert.equal(masters.length, 2); assert.equal(proposalMasters.length, 2);
    created.program = await prisma.program.create({ data: {
      name: `Uji Browser Jalur B ${Date.now()}`, direktorat: 'DPPM', sumberDana: 'DAPT', tahunAnggaran: Number(today.slice(0, 4)),
      currentStageId: masters[0].id,
      stageSchedules: { create: [
        { stageMasterId: masters[0].id, plannedStart: isoToDbDate(addDaysISO(today, -5)), plannedEnd: isoToDbDate(addDaysISO(today, -1)) },
        { stageMasterId: masters[1].id, plannedStart: isoToDbDate(today), plannedEnd: isoToDbDate(today) },
        { isCustom: true, customOrder: masters[0].order, customName: 'Tahap custom untuk uji', customCategory: 'Perumusan',
          plannedStart: isoToDbDate(addDaysISO(today, -5)), plannedEnd: isoToDbDate(addDaysISO(today, -2)) },
      ] },
    } });
    created.institution = await prisma.perguruanTinggi.create({ data: { name: `Universitas Uji Jalur B ${Date.now()}` } });
    await prisma.proposal.createMany({ data: Array.from({ length: 101 }, (_, i) => ({
      id: `queue-browser-${created.program.id}-${i}`, programId: created.program.id, perguruanTinggiId: created.institution.id,
      judulRiset: `Proposal antrean ${i + 1}`, namaPeneliti: `Peneliti ${i + 1}`, danaDisetujui: 1000000,
      currentStageId: proposalMasters[0].id, currentStageEnteredAt: isoToDbDate(addDaysISO(today, -45)),
      createdAt: new Date(Date.now() - i * 1000),
    })) });
    const lastProposalId = `queue-browser-${created.program.id}-100`;
    await prisma.pencairan.create({ data: { proposalId: lastProposalId, tahap: 'TAHAP_1', jumlah: 700000, status: 'DIKEMBALIKAN_PMO', catatan: 'Lengkapi bukti sebelum pencairan.' } });
    created.reader = await prisma.user.create({ data: { name: 'Pembaca uji Jalur B', email: `queue-reader-${Date.now()}@example.test`, role: null,
      passwordHash: await bcrypt.hash('Queue-browser-password', 10), permissions: { create: { permission: 'PROGRAM_VIEW', scopeDirektorat: 'DPPM' } } } });
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const profile = fs.mkdtempSync(path.join(output, 'profile-'));
    browser = spawn(executable, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    const ws = await new Promise((resolve, reject) => {
      let log = ''; const timeout = setTimeout(() => reject(new Error('Chrome tidak tersedia dalam 15 detik')), 15000);
      browser.once('error', (error) => { clearTimeout(timeout); reject(error); });
      browser.stderr.on('data', (data) => { log += data.toString(); const match = log.match(/DevTools listening on (ws:\/\/\S+)/); if (match) { clearTimeout(timeout); resolve(match[1]); } });
    });
    const socket = new WebSocket(ws); await once(socket, 'open'); cdp = new CDP(socket);
    const target = await cdp.send('Target.createTarget', { url: 'about:blank' });
    cdp.sessionId = (await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    const query = (selector) => `document.querySelector(${JSON.stringify(selector)})`;
    const button = (name, root = 'document') => `Array.from(${root}.querySelectorAll('button')).find(el=>el.textContent.trim()===${JSON.stringify(name)})`;
    const goto = async (route) => { await cdp.send('Page.navigate', { url: `${base}${route}` }); await cdp.waitFor('document.readyState === "complete"'); };
    const queuePath = `/ruang-kerja/program/DPPM?program=${created.program.id}`;
    const apiQueue = `/api/program-queue/DPPM?program_id=${created.program.id}`;
    const liveQueue = `(async()=>{const r=await fetch(${JSON.stringify(apiQueue)},{headers:{Authorization:'Bearer '+localStorage.getItem('token')}});return (await r.json()).data})()`;
    await goto('/login');
    await cdp.waitFor(`!!(${query('#email')})`);
    await cdp.evaluate(`(() => {for(const [selector,value] of ${JSON.stringify([['#email', 'updater@gmail.com'], ['#password', 'updater123']])}){const el=document.querySelector(selector);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
    await cdp.click(query('button[type=submit]'));
    await cdp.waitFor('location.pathname === "/"'); // Tahap 3: login mendarat di Beranda
    await goto('/ruang-kerja');
    await cdp.waitFor('document.body.textContent.includes("Perlu update") && document.body.textContent.includes("Lihat antrean")');
    checks.push('Kartu Update Program memuat ringkasan nyata');
    await goto(queuePath);
    await cdp.waitFor(`!!(${query('#queue-overdue')}) && !!(${query('#queue-proposals')})`);
    const initial = await cdp.evaluate(liveQueue);
    assert.equal(initial.groups.overdue_stages.items.length, 2);
    assert.equal(initial.groups.due_stages.items.length, 1);
    assert.equal(initial.groups.proposals_need_move.items[0].proposal_count, 101);
    assert.equal(initial.groups.pencairan_need_action.items[0].proposal_count, 1);
    assert.equal(initial.programs.some((program) => program.id === created.program.id), true);
    await cdp.screenshot('queue-desktop');
    for (const period of ['Bulan ini', 'Semua', 'Minggu ini']) {
      await cdp.click(button(period));
      await cdp.waitFor(`!!(${query('#queue-overdue')})`);
    }
    checks.push('Empat kelompok, periode, filter program, dan hitungan API sesuai fixture');
    const overdueSection = `${query('#queue-overdue')}.closest('section')`;
    await cdp.click(button('Update tahap', overdueSection));
    await cdp.waitFor(`!!(${query('[role=dialog] input[type=date]')})`);
    await cdp.click(button('Selesai Hari Ini', query('[role=dialog]')));
    await cdp.waitFor(`(${liveQueue}).then(data=>data.groups.overdue_stages.items.length===1)`);
    await cdp.waitFor(`!!(${query('[role=dialog] input[type=file]')})`);
    await cdp.screenshot('stage-panel-completed');
    await cdp.click(query('button[aria-label="Tutup panel update"]'));
    checks.push('Form tahap bersama menyimpan realisasi, mengaktifkan dokumen, dan memperbarui antrean');
    await cdp.click(button('Update massal'));
    await cdp.waitFor(`document.querySelectorAll('[role=dialog] input[type=checkbox]').length===101`);
    await cdp.click(button('Pilih Semua Proposal', query('[role=dialog]')));
    await cdp.click(button('Terapkan Massal', query('[role=dialog]')));
    await cdp.waitFor(`(${liveQueue}).then(data=>data.groups.proposals_need_move.items.length===0)`);
    await cdp.waitFor(`!${query('#queue-proposals')}.closest('section').textContent.includes('Update massal')`);
    await cdp.click(query('button[aria-label="Tutup panel update"]'));
    checks.push('Form massal bersama memindahkan tepat 101 proposal, termasuk halaman kedua');
    await cdp.click(button('Buka pencairan'));
    await cdp.waitFor(`!!(${query('[role=dialog] select[aria-label="Status pencairan tahap I"]')})`);
    await cdp.evaluate(`(()=>{const el=${query('[role=dialog] select[aria-label="Status pencairan tahap I"]')};el.value='CAIR_KE_PT';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await cdp.waitFor(`(${liveQueue}).then(data=>data.groups.pencairan_need_action.items.length===0)`);
    await cdp.waitFor(`!${query('#queue-pencairan')}.closest('section').textContent.includes('Buka pencairan')`);
    await cdp.click(query('button[aria-label="Tutup panel update"]'));
    checks.push('Pencairan memakai form bersama, sumber proposal yang sama, dan invalidasi antrean');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp.waitFor(`!!(${query('button[aria-label="Buka menu"]')})`);
    assert.ok(await cdp.evaluate('document.documentElement.scrollWidth <= innerWidth'));
    await cdp.screenshot('queue-mobile');
    checks.push('Tampilan mobile tanpa overflow horizontal');
    await cdp.evaluate(`(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ email: created.reader.email, password: 'Queue-browser-password' })})});const d=await r.json();localStorage.setItem('token',d.token);localStorage.setItem('user',JSON.stringify(d.user));})()`);
    await goto(queuePath);
    await cdp.waitFor('location.pathname === "/"'); // guard tanpa akses -> Beranda
    assert.equal(await cdp.evaluate(`fetch('/api/program-queue/DPPM',{headers:{Authorization:'Bearer '+localStorage.getItem('token')}}).then(r=>r.status)`), 404);
    checks.push('Akun hanya baca ditolak oleh guard UI dan endpoint backend');
    assert.deepEqual(cdp.errors, []);
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ checks, javascript_errors: cdp.errors }, null, 2));
    for (const check of checks) console.log(`PASS ${check}`);
    console.log(`Jalur B: ${checks.length} kelompok uji browser/DB lolos.`);
  } catch (error) {
    if (cdp) {
      await cdp.screenshot('failure').catch(() => {});
      fs.writeFileSync(path.join(output, 'failure.json'), JSON.stringify({ error: error.message,
        page: await cdp.evaluate('({url:location.href,text:document.body.innerText})').catch(() => null), javascript_errors: cdp.errors }, null, 2));
    }
    throw error;
  } finally {
    if (cdp) { cdp.sessionId = undefined; await cdp.send('Browser.close').catch(() => {}); cdp.socket.close(); }
    if (browser && browser.exitCode === null) browser.kill();
    if (created.program) {
      await prisma.activityLog.deleteMany({ where: { programId: created.program.id } });
      await prisma.program.delete({ where: { id: created.program.id } });
    }
    if (created.institution) await prisma.perguruanTinggi.delete({ where: { id: created.institution.id } });
    if (created.reader) await prisma.user.delete({ where: { id: created.reader.id } });
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
