/* Uji browser Chrome/Edge headless melalui CDP bawaan, tanpa dependensi npm baru.
 * Jalankan sesudah build: npm run test:browser
 * BROWSER_PATH opsional. Screenshot di tmp/browser-foundation/ (tidak di-commit).
 */
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');
const XLSX = require('xlsx');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const output = path.resolve(__dirname, '../tmp/browser-foundation');

class CDP {
  constructor(socket) {
    this.socket = socket;
    this.sequence = 0;
    this.pending = new Map();
    this.errors = [];
    socket.addEventListener('message', (event) => {
      const data = JSON.parse(event.data);
      if (data.id) {
        const entry = this.pending.get(data.id);
        if (!entry) return;
        this.pending.delete(data.id);
        clearTimeout(entry.timer);
        if (data.error) entry.reject(new Error(data.error.message));
        else entry.resolve(data.result);
      }
      if (data.method === 'Runtime.exceptionThrown') {
        this.errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
      }
    });
  }
  send(method, params = {}, sessionId = this.sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++this.sequence;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 15000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
  async evaluate(expression) {
    const response = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    return response.result.value;
  }
  async waitFor(expression, label = expression) {
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      if (await this.evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`Browser timeout: ${label}. URL: ${await this.evaluate('location.href')}`);
  }
  async click(expression) {
    await this.waitFor(`!!(${expression})`);
    await this.evaluate(`(${expression}).click()`);
  }
  async screenshot(name) {
    const result = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(output, `${name}.png`), Buffer.from(result.data, 'base64'));
  }
}

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const executable = [process.env.BROWSER_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((candidate) => candidate && fs.existsSync(candidate));
  assert.ok(executable, 'Chrome/Edge tidak ditemukan; isi BROWSER_PATH.');
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const profile = fs.mkdtempSync(path.join(output, 'profile-'));
  let browser;
  let cdp;
  const users = [];
  const checks = [];
  try {
    browser = spawn(executable, ['--headless=new', '--remote-debugging-port=0',
      `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
      '--disable-background-networking', '--disable-extensions', 'about:blank'], {
      windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'],
    });
    const wsUrl = await new Promise((resolve, reject) => {
      let log = '';
      const timeout = setTimeout(() => reject(new Error('Chrome tidak menyediakan CDP dalam 15 detik')), 15000);
      browser.once('error', (error) => { clearTimeout(timeout); reject(error); });
      browser.stderr.on('data', (data) => {
        log += data.toString();
        const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) { clearTimeout(timeout); resolve(match[1]); }
      });
    });
    const socket = new WebSocket(wsUrl);
    await once(socket, 'open');
    cdp = new CDP(socket);
    const target = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const attached = await cdp.send('Target.attachToTarget', { targetId: target.targetId, flatten: true });
    cdp.sessionId = attached.sessionId;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    const buttons = 'Array.from(document.querySelectorAll("button"))';
    const select = (css) => `document.querySelector(${JSON.stringify(css)})`;
    const button = (text) => `${buttons}.find(el => el.textContent.trim().endsWith(${JSON.stringify(text)}))`;
    const hasLink = (href) => `!!document.querySelector('[data-app-nav] a[href="${href}"]')`;
    const goto = async (route) => {
      await cdp.send('Page.navigate', { url: `${base}${route}` });
      await cdp.waitFor('document.readyState === "complete"');
    };
    // Tahap 3: Beranda aktif (HOME_ENABLED), semua akun mendarat di "/".
    const login = async (email, password, destination = '/') => {
      await goto('/login');
      await cdp.evaluate('localStorage.clear(); sessionStorage.clear()');
      await goto('/login');
      await cdp.waitFor('!!document.querySelector("#email")');
      await cdp.evaluate(`(() => {
        for (const [selector, value] of ${JSON.stringify([['#email', email], ['#password', password]])}) {
          const input = document.querySelector(selector);
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
          input.dispatchEvent(new Event('input', {bubbles:true}));
        }
      })()`);
      await cdp.click('document.querySelector("button[type=submit]")');
      await cdp.waitFor(`location.pathname === ${JSON.stringify(destination)} && !!document.querySelector('[data-app-nav]')`, `login ${email}`);
    };
    const programs = await prisma.program.findMany({ where: { archivedAt: null }, select: { id: true, direktorat: true } });
    const dppm = programs.find((program) => program.direktorat === 'DPPM');
    assert.ok(dppm, 'Program DPPM diperlukan untuk pengujian browser.');

    await login('updater@gmail.com', 'updater123');
    await cdp.waitFor(hasLink('/knowledge'), 'menu knowledge updater'); // Beranda tampil sebelum /api/me/access selesai
    assert.equal(await cdp.evaluate(hasLink('/pengaturan')), false);
    for (const [old, tab] of [['/programs', 'program'], ['/proposals', 'proposal']]) {
      await goto(old);
      await cdp.waitFor(`location.pathname === '/program' && new URLSearchParams(location.search).get('tab') === '${tab}'`);
    }
    // Panel Admin lama dihapus (Tahap 3): /admin tidak lagi punya route, jatuh ke Beranda.
    await goto('/admin');
    await cdp.waitFor(`location.pathname === '/' && document.body.textContent.includes('Lihat semua tugas')`);
    await goto('/program?tab=program&aksi=create-program');
    // Tambah program dibuka sebagai pop-up (dialog), bukan tab panel.
    await cdp.waitFor(`location.pathname === '/program' && !!document.querySelector('[role=dialog][aria-labelledby=create-program-title]')`);
    await cdp.screenshot('updater-program-actions');
    await goto('/program?aksi=upload-proposals');
    await cdp.waitFor(`!!(${select('input[type="file"][accept=".xlsx,.xls"]')})`);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([
      { nama_perguruan_tinggi: 'Universitas Browser', judul_riset: 'Pratinjau Proposal Browser', nama_peneliti: 'Peneliti Browser', dana_disetujui: 'Rp 1.000.000' },
      { nama_perguruan_tinggi: '', judul_riset: 'Baris tidak valid', nama_peneliti: 'Peneliti Browser' },
    ]), 'Proposal');
    const excelPath = path.join(output, 'preview.xlsx');
    XLSX.writeFile(workbook, excelPath);
    const document = await cdp.send('DOM.getDocument');
    const input = await cdp.send('DOM.querySelector', { nodeId: document.root.nodeId, selector: 'input[type="file"][accept=".xlsx,.xls"]' });
    await cdp.send('DOM.setFileInputFiles', { nodeId: input.nodeId, files: [excelPath] });
    await cdp.waitFor('document.body.textContent.includes("Pratinjau Proposal Browser") && document.body.textContent.includes("Baris 3:")');
    await cdp.screenshot('excel-preview');
    checks.push('Upload Excel: pratinjau baris valid dan validasi baris tidak lengkap (tanpa impor data)');
    await goto(`/programs/${dppm.id}`);
    await cdp.waitFor(`location.pathname === '/program/${dppm.id}' && !!(${button('Edit Detail')})`);
    await cdp.click(button('Edit Detail'));
    await cdp.waitFor('!!document.querySelector("#ep-name")');
    assert.ok(await cdp.evaluate('document.body.textContent.includes("Update Progres Setiap Tahapan")'));
    await cdp.click('document.querySelector("[role=dialog] button[aria-label=Tutup]")');
    await cdp.click(select('button[aria-label="Buka ASRI - Asisten Riset Indonesia"]'));
    await cdp.waitFor('!!document.querySelector("textarea[placeholder*=ASRI]") || !!document.querySelector("input[placeholder*=ASRI]")');
    await cdp.screenshot('program-detail-asri');
    await cdp.click(select('button[title="Tutup ASRI"]'));
    await goto('/knowledge');
    await cdp.waitFor('!!document.querySelector("main") && document.body.textContent.includes("Research Knowledge")');
    checks.push('UPDATER: login UI, navigasi header, redirect lama, modal edit, knowledge, panel ASRI');

    await login('supervisor@gmail.com', 'supervisor123');
    await goto(`/program/${dppm.id}`);
    await cdp.waitFor(`!!(${select('nav[aria-label="Program tabs"]')})`);
    assert.equal(await cdp.evaluate(`!!(${button('Edit Detail')})`), false);
    assert.equal(await cdp.evaluate(`!!(${button('Hapus')})`), false);
    checks.push('SUPERVISOR: tombol mutasi tersembunyi');

    for (const [email, password, direktorat] of [
      ['dppm@gmail.com', 'dppm12345678', 'DPPM'], ['dhk@gmail.com', 'dhk123456789', 'DHK'], ['dbtpp@gmail.com', 'dbtpp1234567', 'DBTPP'],
    ]) {
      await login(email, password);
      assert.equal(await cdp.evaluate(hasLink('/knowledge')), false);
      assert.equal(await cdp.evaluate(`!!(${button('Upload proposal (Excel)')})`), false);
      await goto(`/ruang-kerja/program/${direktorat}`);
      await cdp.waitFor(`!!document.querySelector('main') && document.body.textContent.includes('Update Program ${direktorat}')`);
      checks.push(`${direktorat}: login dan menu sesuai akses`);
    }

    // Model akses baru: admin sistem (Administrator) = akses penuh, semua menu terbuka.
    await login('admin@gmail.com', 'admin12345678');
    await cdp.waitFor(hasLink('/pengaturan'), 'menu pengaturan Administrator');
    for (const link of ['/program', '/monitoring', '/knowledge']) await cdp.waitFor(hasLink(link), `menu ${link} Administrator`);
    await goto('/program');
    await cdp.waitFor(`location.pathname === '/program' && document.body.textContent.includes('Tambah program')`, 'Administrator membuka Program dengan tombol aksi');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await cdp.click(select('button[aria-label="Buka menu"]'));
    await cdp.waitFor(hasLink('/profil'));
    await cdp.screenshot('pm-mobile-menu');
    checks.push('Administrator (admin penuh): semua menu, Program & Proposal dengan aksi, menu mobile');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    for (const [key, permission] of [['manager', 'PROGRAM_MANAGE'], ['reader', 'PROGRAM_VIEW']]) {
      const email = `foundation-browser-${key}-${Date.now()}@example.test`;
      const password = `Foundation-${Date.now()}`;
      const user = await prisma.user.create({ data: { name: `Browser ${key}`, email,
        passwordHash: await bcrypt.hash(password, 10), role: null,
        permissions: { create: { permission, scopeDirektorat: 'DPPM' } },
      } });
      users.push(user.id);
      await login(email, password);
      await goto(`/program/${dppm.id}`);
      await cdp.waitFor(`!!(${select('nav[aria-label="Program tabs"]')})`);
      assert.equal(await cdp.evaluate(`!!(${button('Edit Detail')})`), key === 'manager');
      if (key === 'manager') {
        await cdp.click(button('Edit Detail'));
        await cdp.waitFor('!!document.querySelector("#ep-name")');
        assert.equal(await cdp.evaluate('document.body.textContent.includes("Update Progres Setiap Tahapan")'), false);
        const directories = await cdp.evaluate('Array.from(document.querySelectorAll("[role=dialog] select option")).map(el=>el.value)');
        assert.ok(!directories.includes('DHK') && !directories.includes('DBTPP'));
        await cdp.screenshot('permission-only-manager');
      }
      checks.push(`role null / ${permission} DPPM: aksi sesuai permission, tanpa akses tahap tambahan`);
    }
    for (const [key, permissions] of [
      ['mixed', [{ permission: 'PENCAIRAN_UPDATE', scopeDirektorat: 'DPPM' }, { permission: 'PROPOSAL_STAGE_UPDATE', scopeDirektorat: 'DHK' }]],
      ['archive', [{ permission: 'PROPOSAL_UPLOAD', scopeDirektorat: 'DPPM' }]],
    ]) {
      const email = `foundation-browser-${key}-${Date.now()}@example.test`;
      const password = `Foundation-${Date.now()}`;
      const user = await prisma.user.create({ data: { name: `Browser ${key}`, email,
        passwordHash: await bcrypt.hash(password, 10), role: null,
        permissions: { create: permissions },
      } });
      users.push(user.id);
      await login(email, password);
      await goto('/program?aksi=update-proposals');
      await cdp.click(`${buttons}.find(el => el.textContent.trim().startsWith('Semua Proposal'))`);
      await cdp.waitFor('!!document.querySelector("tr[data-proposal-id]")');
      const proposal = await prisma.proposal.findFirst({
        where: { archivedAt: null, program: { archivedAt: null, direktorat: 'DPPM' } }, select: { id: true },
      });
      assert.ok(proposal, 'Proposal DPPM diperlukan untuk tes permission per baris.');
      const row = `tr[data-proposal-id="${proposal.id}"]`;
      await cdp.waitFor(`!!(${select(row)})`);
      assert.equal(await cdp.evaluate(`!!(${select(`${row} select[aria-label="Tahap proposal"]`)})`), false);
      const disbursementControls = await cdp.evaluate(`document.querySelectorAll(${JSON.stringify(`${row} select[aria-label^="Status pencairan"]`)}).length`);
      assert.equal(disbursementControls, key === 'mixed' ? 2 : 0);
      if (key === 'mixed') {
        const other = await prisma.proposal.findFirst({
          where: { archivedAt: null, program: { archivedAt: null, direktorat: 'DHK' } }, select: { id: true },
        });
        assert.ok(other, 'Proposal DHK diperlukan untuk tes permission per baris.');
        const otherRow = `tr[data-proposal-id="${other.id}"]`;
        assert.ok(await cdp.evaluate(`!!(${select(`${otherRow} select[aria-label="Tahap proposal"]`)})`));
        assert.equal(await cdp.evaluate(`document.querySelectorAll(${JSON.stringify(`${otherRow} select[aria-label^="Status pencairan"]`)}).length`), 0);
        await cdp.click(select(`${row} input[type=checkbox]`));
        assert.equal(await cdp.evaluate(`!!(${button('Terapkan Massal')})`), false);
      } else {
        assert.ok(await cdp.evaluate(`!!(${button('Hapus Proposal')})`));
      }
      checks.push(`role null / ${key}: permission tahap, pencairan, arsip, dan aksi massal per direktorat`);
    }
    assert.deepEqual(cdp.errors, [], 'Tidak boleh ada exception JavaScript di browser');
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify({ checks, javascript_errors: cdp.errors }, null, 2));
    for (const check of checks) console.log(`PASS ${check}`);
    console.log(`Browser foundation: ${checks.length} kelompok pemeriksaan lolos. Screenshot: tmp/browser-foundation/`);
  } catch (error) {
    if (cdp) {
      await cdp.screenshot('failure').catch(() => {});
      const details = await cdp.evaluate('({url:location.href, text:document.body.innerText})').catch(() => ({}));
      fs.writeFileSync(path.join(output, 'failure.json'), JSON.stringify({ error: error.message, ...details, javascript_errors: cdp.errors }, null, 2));
    }
    throw error;
  } finally {
    if (cdp) {
      cdp.sessionId = undefined;
      await cdp.send('Browser.close').catch(() => {});
      cdp.socket.close();
    }
    if (browser && browser.exitCode === null) browser.kill();
    if (users.length) await prisma.user.deleteMany({ where: { id: { in: users } } });
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
