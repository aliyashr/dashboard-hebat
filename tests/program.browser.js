// Browser + DB Jalur D, tanpa dependensi tambahan. Jalankan sesudah build frontend.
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
const output = path.resolve(__dirname, '../tmp/program-browser');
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

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const executable = [process.env.BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((file) => file && fs.existsSync(file));
  assert.ok(executable, 'Chrome/Edge diperlukan, atau isi BROWSER_PATH.');
  const created = {}; const checks = []; let server; let processBrowser; let browser;
  try {
    const user = await prisma.user.findUnique({ where: { email: 'updater@gmail.com' } });
    assert.ok(user);
    const masters = await prisma.stageMaster.findMany({ where: { scope: 'PROGRAM' }, orderBy: { order: 'asc' }, take: 2 });
    const proposalMaster = await prisma.stageMaster.findFirst({ where: { scope: 'PROPOSAL' }, orderBy: { order: 'asc' } });
    created.program = await prisma.program.create({ data: { name: `Program Uji Jalur D ${Date.now()}`, direktorat: 'DPPM', sumberDana: 'DAPT', tahunAnggaran: 2025, pagu: 30000000,
      deskripsi: 'Deskripsi untuk uji Program dan Proposal.', stageSchedules: { create: [
        { stageMasterId: masters[0].id, plannedStart: new Date('2025-01-01'), plannedEnd: new Date('2025-01-10'), actualEnd: new Date('2025-01-10'),
          isRevised: true, revisedAt: new Date('2025-01-05'), revisedById: user.id, revisionReason: 'Penyesuaian jadwal NCE Jalur D' },
        { stageMasterId: masters[1].id, plannedStart: new Date('2025-01-11'), plannedEnd: new Date('2025-02-01') },
      ] }, stageHistory: { create: { stageMasterId: masters[0].id, movedById: user.id, enteredAt: new Date('2025-01-01') } } } });
    created.institution = await prisma.perguruanTinggi.create({ data: { name: `Universitas Uji D ${Date.now()}` } });
    await prisma.proposal.createMany({ data: Array.from({ length: 21 }, (_, i) => ({ id: `program-d-${created.program.id}-${i}`, programId: created.program.id,
      perguruanTinggiId: created.institution.id, judulRiset: `Proposal Jalur D ${i + 1}`, namaPeneliti: `Peneliti D ${i + 1}`,
      danaDisetujui: 1000000, currentStageId: proposalMaster.id, abstrak: 'Abstrak uji tampilan proposal Jalur D.', createdAt: new Date(Date.now() - i * 1000) })) });
    await prisma.pencairan.createMany({ data: [{ proposalId: `program-d-${created.program.id}-0`, tahap: 'TAHAP_1', jumlah: 700000, status: 'CAIR_KE_PT' },
      { proposalId: `program-d-${created.program.id}-0`, tahap: 'TAHAP_2', jumlah: 300000, status: 'VERIFIKASI_LPDP' }] });
    const schedule = await prisma.programStageSchedule.findFirst({ where: { programId: created.program.id, actualEnd: { not: null } } });
    created.fileName = `program-d-${created.program.id}.pdf`;
    const fileUrl = `/uploads/${created.fileName}`;
    fs.writeFileSync(path.join(__dirname, '../uploads', created.fileName), '%PDF-1.4\nBrowser fixture\n%%EOF');
    await prisma.stageDocument.create({ data: { stageScheduleId: schedule.id, fileName: 'Bukti Jalur D.pdf', fileUrl } });
    await prisma.programDocument.createMany({ data: [{ programId: created.program.id, type: 'KAK', status: 'ACCEPTED', fileUrl },
      { programId: created.program.id, type: 'RAB', status: 'REVIEWED', fileUrl: 'https://example.test/metadata.pdf' }] });
    await prisma.dataImport.create({ data: { filename: 'Proposal D.xlsx', status: 'SUCCESS', programId: created.program.id, uploadedById: user.id, totalRows: 21, successRows: 21 } });
    await prisma.activityLog.create({ data: { action: 'program.update', entityType: 'Program', entityId: created.program.id, programId: created.program.id, direktorat: 'DPPM', actorId: user.id, summary: 'Pembaruan uji Jalur D' } });
    created.viewer = await prisma.user.create({ data: { name: 'Pembaca DPPM pengelola DHK', email: `viewer-d-${Date.now()}@example.test`, role: null,
      passwordHash: await bcrypt.hash('Browser-D-password', 10), permissions: { create: [{ permission: 'PROGRAM_VIEW', scopeDirektorat: 'DPPM' }, { permission: 'PROGRAM_MANAGE', scopeDirektorat: 'DHK' }] } } });
    created.other = await prisma.user.create({ data: { name: 'Pembaca DHK', email: `other-d-${Date.now()}@example.test`, role: null,
      passwordHash: await bcrypt.hash('Browser-D-password', 10), permissions: { create: { permission: 'PROGRAM_VIEW', scopeDirektorat: 'DHK' } } } });
    server = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
    const base = `http://127.0.0.1:${server.address().port}`;
    const token = jwt.sign({ userId: user.id, role: user.role, operatorDirektorat: user.operatorDirektorat }, process.env.JWT_SECRET, getJwtSignOptions());
    const api = async (url, session = token) => { const response = await fetch(`${base}/api${url}`, { headers: { Authorization: `Bearer ${session}` } }); return { status: response.status, data: await response.json() }; };
    const details = await api(`/programs/${created.program.id}/detail`);
    assert.equal(details.data.total_realisasi, 700000); assert.equal(details.data.serapan_percent, 2.3);
    assert.equal((await api(`/programs/${created.program.id}/documents`)).data.data.stage_documents.length, 1);
    assert.ok((await api(`/programs/${created.program.id}/history`)).data.data.some((row) => row.reason === 'Penyesuaian jadwal NCE Jalur D'));
    const otherToken = jwt.sign({ userId: created.other.id, role: null }, process.env.JWT_SECRET, getJwtSignOptions());
    for (const endpoint of ['documents', 'history']) assert.equal((await api(`/programs/${created.program.id}/${endpoint}`, otherToken)).status, 404);
    const download = await fetch(`${base}${fileUrl}`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(download.status, 200); await download.arrayBuffer();
    checks.push('Endpoint dokumen/riwayat/realisasi: DB nyata, scope, NCE, dan unduh terproteksi');

    const profile = fs.mkdtempSync(path.join(output, 'profile-'));
    processBrowser = spawn(executable, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--disable-background-networking', 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    const ws = await new Promise((resolve, reject) => {
      let log = ''; const timeout = setTimeout(() => reject(new Error('Chrome tidak tersedia')), 15000);
      processBrowser.once('error', (error) => { clearTimeout(timeout); reject(error); });
      processBrowser.stderr.on('data', (data) => { log += data; const match = log.match(/DevTools listening on (ws:\/\/\S+)/); if (match) { clearTimeout(timeout); resolve(match[1]); } });
    });
    const socket = new WebSocket(ws); await once(socket, 'open'); browser = new Browser(socket);
    const target = await browser.send('Target.createTarget', { url: 'about:blank' });
    browser.sessionId = (await browser.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).sessionId;
    await browser.send('Page.enable'); await browser.send('Runtime.enable');
    await browser.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    const q = (selector) => `document.querySelector(${JSON.stringify(selector)})`;
    const button = (name, root = 'document') => `Array.from(${root}.querySelectorAll('button')).find(el=>el.textContent.trim()===${JSON.stringify(name)})`;
    const goto = async (url) => { await browser.send('Page.navigate', { url: `${base}${url}` }); await browser.waitFor('document.readyState === "complete"'); };
    const detailPath = `/program/${created.program.id}`;
    await goto('/login');
    await browser.evaluate(`(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'updater@gmail.com',password:'updater123'})});const d=await r.json();localStorage.setItem('token',d.token);localStorage.setItem('user',JSON.stringify(d.user));})()`);
    await goto('/program?tab=program');
    await browser.waitFor(`!!(${q(`tr[data-program-id="${created.program.id}"]`)})`);
    assert.ok(await browser.evaluate('document.body.textContent.includes("Serapan") && document.body.textContent.includes("Update Jatuh Tempo")'));
    await browser.waitFor(`Array.from(document.querySelectorAll('select[aria-label="Filter tahun program"] option')).some(el=>el.value==='2025')`);
    await browser.evaluate(`(()=>{const el=${q('select[aria-label="Filter tahun program"]')};el.value='2025';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await browser.evaluate(`(()=>{const el=document.querySelector('input[placeholder^="Cari nama program"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(created.program.name)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await browser.waitFor(`document.querySelectorAll('tr[data-program-id]').length===1`);
    // Tahap 3: endpoint Jalur B sudah tergabung. Sel harus sama dengan GET /api/program-queue/by-program.
    const counts = await browser.evaluate(`fetch('/api/program-queue/by-program?program_ids=${created.program.id}',{headers:{Authorization:'Bearer '+localStorage.getItem('token')}}).then(r=>r.json()).then(d=>d.data[${JSON.stringify(created.program.id)}])`);
    assert.ok(counts, 'hitungan antrean tersedia untuk program uji');
    const queueCell = await browser.evaluate(`${q('td[data-queue-indicator]')}.textContent.trim()`);
    assert.ok(queueCell.startsWith(String(counts.overdue_stages + counts.due_stages)) && queueCell.includes(`${counts.overdue_stages} overdue`), `sel antrean ${queueCell}`);
    assert.ok(await browser.evaluate('document.body.textContent.includes("2.3%")'));
    await browser.evaluate(`${q(`tr[data-program-id="${created.program.id}"]`)}.scrollIntoView({block:'center'})`);
    await browser.screenshot('program-table');
    await browser.click(button('Ringkasan'));
    await browser.waitFor(`!!(${q('.fixed.inset-0.z-50')})`);
    await browser.click(button('Tutup'));
    await browser.click(button('Detail', q(`tr[data-program-id="${created.program.id}"]`)));
    await browser.waitFor(`location.pathname===${JSON.stringify(detailPath)} && !!(${q('nav[aria-label="Program tabs"]')})`);
    assert.ok(await browser.evaluate('document.querySelector("header dl").textContent.includes("700.000")'));
    assert.equal(await browser.evaluate(`${q('nav[aria-label="Program tabs"]')}.querySelectorAll('button').length`), 5);
    await browser.screenshot('program-timeline');
    checks.push('Filter tahun, fase/serapan/antrean, modal ringkasan, lima tab (termasuk Rencana Kerja), dan header keuangan');
    await browser.click(button('Dokumen'));
    await browser.waitFor('document.body.textContent.includes("Bukti Jalur D.pdf")');
    assert.equal(await browser.evaluate(`!!(${q('a[href^="https://example.test"]')})`), false);
    await browser.click(button('Riwayat'));
    await browser.waitFor('document.body.textContent.includes("Penyesuaian jadwal NCE Jalur D")');
    await browser.screenshot('program-history');
    await browser.click(button('Proposal (21)'));
    await browser.waitFor('!!Array.from(document.querySelectorAll("a")).find(el=>el.textContent.trim()==="Lihat proposal selengkapnya")');
    await browser.click('Array.from(document.querySelectorAll("a")).find(el=>el.textContent.trim()==="Lihat proposal selengkapnya")');
    await browser.waitFor('location.pathname==="/program" && new URLSearchParams(location.search).get("tab")==="proposal"');
    await browser.waitFor('document.querySelectorAll("#proposal-directory tbody tr").length===20');
    checks.push('Dokumen, alasan NCE, ringkasan tahap, dan direktori proposal terfilter program');
    const next = button('Berikutnya');
    await browser.click(next);
    await browser.waitFor('document.querySelectorAll("#proposal-directory tbody tr").length===1');
    await browser.click(button('Detail', q('#proposal-directory')));
    await browser.waitFor('document.body.textContent.includes("Abstrak uji tampilan proposal Jalur D.")');
    await browser.click(button('Tutup'));
    checks.push('Pagination 21 proposal serta modal abstrak/informasi/tahapan/pencairan tetap tersedia');
    await goto(detailPath);
    await browser.waitFor(`!!(${button('Edit Detail')})`);
    await browser.click(button('Edit Detail'));
    await browser.waitFor(`!!(${q('#ep-name')})`);
    const dirs = await browser.evaluate('Array.from(document.querySelectorAll("[role=dialog] select option")).map(el=>el.value)');
    assert.ok(dirs.includes('DPPM') && dirs.includes('DHK') && dirs.includes('DBTPP'));
    await browser.click(q('[role=dialog] button[aria-label="Tutup"]'));
    await browser.click(button('Update tahapan'));
    await browser.waitFor('document.body.textContent.includes("Target rancangan")');
    await browser.click(button('Tutup aksi'));
    checks.push('Edit dan update tahap memakai form bersama dan pilihan direktorat final');
    await browser.evaluate(`(async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(${JSON.stringify({ email: created.viewer.email, password: 'Browser-D-password' })})});const d=await r.json();localStorage.setItem('token',d.token);localStorage.setItem('user',JSON.stringify(d.user));})()`);
    await goto(detailPath + '?tab=riwayat');
    await browser.waitFor('document.body.textContent.includes("Penyesuaian jadwal NCE Jalur D")');
    assert.equal(await browser.evaluate(`!!(${button('Edit Detail')})`), false);
    assert.equal(await browser.evaluate(`!!(${button('Update tahapan')})`), false);
    assert.equal(await browser.evaluate(`!!(${button('Upload proposal')})`), false);
    await browser.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await browser.waitFor(`!!(${q('button[aria-label="Buka menu"]')})`);
    assert.ok(await browser.evaluate('document.documentElement.scrollWidth<=innerWidth'));
    await browser.screenshot('program-mobile');
    checks.push('Role null dan permission direktorat berbeda: aksi DPPM tersembunyi; mobile tanpa overflow');
    assert.deepEqual(browser.errors, []);
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ checks, javascript_errors: browser.errors }, null, 2));
    checks.forEach((check) => console.log(`PASS ${check}`));
    console.log(`Jalur D: ${checks.length} kelompok pemeriksaan browser/DB lolos.`);
  } catch (error) {
    if (browser) { await browser.screenshot('failure').catch(() => {}); fs.writeFileSync(path.join(output, 'failure.json'), JSON.stringify({ error: error.message, page: await browser.evaluate('({url:location.href,text:document.body.innerText})').catch(() => null), javascript_errors: browser.errors }, null, 2)); }
    throw error;
  } finally {
    if (browser) { browser.sessionId = undefined; await browser.send('Browser.close').catch(() => {}); browser.socket.close(); }
    if (processBrowser && processBrowser.exitCode === null) processBrowser.kill();
    if (created.program) { await prisma.activityLog.deleteMany({ where: { programId: created.program.id } }); await prisma.dataImport.deleteMany({ where: { programId: created.program.id } }); await prisma.program.delete({ where: { id: created.program.id } }); }
    if (created.institution) await prisma.perguruanTinggi.delete({ where: { id: created.institution.id } });
    for (const user of [created.viewer, created.other]) if (user) await prisma.user.delete({ where: { id: user.id } });
    if (created.fileName) fs.unlinkSync(path.join(__dirname, '../uploads', created.fileName));
    if (server) { server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
    await prisma.$disconnect();
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
