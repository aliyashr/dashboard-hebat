/*
 * Uji browser alur utama model baru (redesign-milestone.md): menu per jenis akun, Ruang Kerja bertingkat,
 * halaman tim tanpa tab, hak lihat/ubah di Program dan Ruang Kerja, tampilan mobile.
 *   npm run test:browser   (setelah build; Chrome/Edge lokal, BROWSER_PATH opsional)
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
    const dppmProgram = programs.find((program) => program.direktorat === 'DPPM');
    assert.ok(dppmProgram, 'Program DPPM diperlukan untuk pengujian browser.');
    const unitId = async (code) => (await prisma.orgUnit.findUnique({ where: { code }, select: { id: true } })).id;
    const dppmTeam = await unitId('dppm-tim-riset');
    const dppmMain = await unitId('dppm');
    const text = (value) => `document.body.textContent.includes(${JSON.stringify(value)})`;

    // Admin: semua menu, Monitoring dan Pengaturan khusus admin.
    await login('admin@gmail.com', 'admin12345678');
    for (const link of ['/ruang-kerja', '/program', '/knowledge', '/monitoring', '/pengaturan']) await cdp.waitFor(hasLink(link), `menu ${link} admin`);
    await cdp.waitFor(text('Ringkasan admin'), 'Beranda admin dengan filter unit');
    await goto('/monitoring');
    await cdp.waitFor(`${text('Milestone lewat deadline')} && ${text('Log aktivitas')}`, 'Monitoring admin');
    await cdp.screenshot('admin-monitoring');
    await goto('/pengaturan');
    await cdp.waitFor(`${text('Struktur & Keanggotaan')} && !Array.from(document.querySelectorAll('button')).some((b) => b.textContent.trim() === 'Izin')`, 'Pengaturan tanpa tab Izin');
    checks.push('Admin: semua menu, Beranda ringkasan unit, Monitoring, Pengaturan tanpa tab Izin');

    // Pengguna DPPM: tanpa Monitoring/Pengaturan, Ruang Kerja bertingkat, halaman tim satu halaman.
    await login('dppm@gmail.com', 'dppm12345678');
    await cdp.waitFor(hasLink('/knowledge'), 'menu knowledge DPPM');
    assert.equal(await cdp.evaluate(hasLink('/monitoring')), false, 'DPPM tanpa menu Monitoring');
    assert.equal(await cdp.evaluate(hasLink('/pengaturan')), false, 'DPPM tanpa menu Pengaturan');
    // Beranda: milestone tim berupa timeline vertikal yang bisa digulir; klik = halaman tim dengan to-do terfilter.
    await cdp.waitFor(`!!document.querySelector('#milestone-saya ol') && !!document.querySelector('#milestone-saya [aria-label^="Hari ini"]')`, 'Beranda: timeline milestone dengan garis Hari ini');
    await cdp.evaluate("document.querySelector('#milestone-saya').scrollIntoView()");
    await cdp.screenshot('dppm-beranda');
    await cdp.click('document.querySelector("#milestone-saya ol a")');
    await cdp.waitFor(`location.search.includes('milestone=') && !!document.querySelector("button[aria-label='Hapus filter milestone']")`, 'klik milestone Beranda membuka to-do terfilter');
    await goto('/ruang-kerja');
    await cdp.waitFor(`!!document.querySelector('a[href="/ruang-kerja/unit/${dppmMain}"]')`, 'kartu unit DPPM');
    await goto(`/ruang-kerja/unit/${dppmMain}`);
    await cdp.waitFor(`!!document.querySelector('a[href="/ruang-kerja/tim/${dppmTeam}"]')`, 'daftar tim DPPM');
    await goto(`/ruang-kerja/tim/${dppmTeam}`);
    await cdp.waitFor(`!!document.querySelector('#todo') && !!document.querySelector('#milestone') && ${text('Link list')} && ${text('To-do belum ada tim')} && document.querySelectorAll('#timeline ol > li').length === 7 && !!document.querySelector('header [aria-label^="Progres "]')`, 'halaman tim: kalender 7 hari, progres di header, kolom To-do, Milestone, Link list');
    // Breadcrumb bisa diklik: Ruang Kerja dan unit utama menjadi tautan, nama tim (halaman ini) tidak.
    await cdp.waitFor(`!!document.querySelector('nav[aria-label="Breadcrumb"] a[href="/ruang-kerja"]') && !!document.querySelector('nav[aria-label="Breadcrumb"] a[href="/ruang-kerja/unit/${dppmMain}"]') && !!document.querySelector('nav[aria-label="Breadcrumb"] [aria-current="page"]')`, 'breadcrumb halaman tim bisa diklik');
    assert.equal(await cdp.evaluate('document.querySelectorAll("[role=tab]").length'), 0, 'halaman tim tanpa tab');
    await cdp.waitFor(`!!document.querySelector("button[aria-label='Tambah milestone tim']")`, 'tombol + Milestone koordinator');
    // Klik milestone = filter kolom To-do ke milestone itu.
    await cdp.click('document.querySelector("#milestone button[aria-pressed]")');
    await cdp.waitFor(`!!document.querySelector("button[aria-label='Hapus filter milestone']")`, 'filter To-do mengikuti milestone yang diklik');
    await cdp.screenshot('dppm-halaman-tim');
    // Form to-do: beberapa to-do sekaligus dengan pengaturan sama (judul + deskripsi per to-do).
    const tag = `browser-multi-${Date.now()}`;
    const fill = (selector, value) => `(() => { const el = ${selector}; const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); })()`;
    try {
      await cdp.click(`document.querySelector("button[aria-label='Tambah to-do']")`);
      await cdp.waitFor(text('Tambah to-do lain dengan pengaturan sama'), 'form to-do baru');
      await cdp.click(`Array.from(document.querySelectorAll('[role=dialog] button')).find((b) => b.textContent.includes('Tambah to-do lain'))`);
      await cdp.waitFor(`document.querySelectorAll('[role=dialog] textarea').length === 2`, 'baris to-do kedua');
      const dlg = `document.querySelector('[role=dialog]')`;
      await cdp.evaluate(fill(`${dlg}.querySelectorAll('input:not([type])')[0]`, `${tag} satu`));
      await cdp.evaluate(fill(`${dlg}.querySelectorAll('textarea')[0]`, 'deskripsi satu'));
      await cdp.evaluate(fill(`${dlg}.querySelectorAll('input:not([type])')[1]`, `${tag} dua`));
      await cdp.evaluate(fill(`${dlg}.querySelectorAll('select')[1]`, await cdp.evaluate(`${dlg}.querySelectorAll('select')[1].options[1].value`)));
      await cdp.evaluate(fill(`${dlg}.querySelector('input[type=date]')`, '2027-01-15'));
      await cdp.screenshot('form-todo-multi');
      await cdp.click(`Array.from(${dlg}.querySelectorAll('button')).find((b) => b.textContent.includes('Simpan 2 to-do'))`);
      await cdp.waitFor(text('2 to-do berhasil dibuat'), 'dua to-do tersimpan sekaligus');
      const made = await prisma.workTask.findMany({ where: { title: { startsWith: tag } }, select: { description: true } });
      assert.equal(made.length, 2, 'dua to-do dibuat');
      assert.ok(made.some((t) => t.description === 'deskripsi satu'), 'deskripsi tersimpan');
    } finally {
      await prisma.workTask.deleteMany({ where: { title: { startsWith: tag } } });
      await prisma.activityLog.deleteMany({ where: { summary: { contains: tag } } });
    }
    await goto(`/program/${dppmProgram.id}?tab=milestone`);
    await cdp.waitFor(`${text('Tahap program')} && ${text('Tahap proposal')}`, 'tab Milestone di detail program');
    await cdp.waitFor(`${buttons}.some((b) => b.textContent.includes('Edit Detail'))`, 'DPPM bisa mengubah program DPPM');
    checks.push('DPPM: tanpa Monitoring/Pengaturan, unit -> tim -> halaman tim tanpa tab, tab Milestone program, tombol ubah program DPPM');

    // Pengguna DHK: melihat program DPPM tanpa tombol ubah, tidak bisa membuka ruang kerja DPPM.
    await login('dhk@gmail.com', 'dhk123456789');
    await goto(`/program/${dppmProgram.id}`);
    // Tab bawaan detail program = Ringkasan (informasi, dana, pencairan).
    await cdp.waitFor(text('Informasi Program'), 'DHK membuka detail program DPPM');
    assert.equal(await cdp.evaluate(`${buttons}.some((b) => b.textContent.includes('Edit Detail'))`), false, 'DHK tanpa tombol Edit Detail program DPPM');
    await goto(`/ruang-kerja/tim/${dppmTeam}`);
    await cdp.waitFor(text('Tim tidak ditemukan'), 'DHK tidak bisa membuka ruang kerja DPPM');
    checks.push('DHK: melihat program DPPM tanpa tombol ubah, ruang kerja DPPM tidak ditemukan');

    // Pengguna Setditjen: melihat ruang kerja DPPM tanpa tombol ubah.
    await login('setditjen@gmail.com', 'setditjen1234');
    await goto(`/ruang-kerja/tim/${dppmTeam}`);
    await cdp.waitFor(`${text('Hanya lihat')} && !!document.querySelector('#milestone')`, 'Setditjen melihat tim DPPM');
    assert.equal(await cdp.evaluate(`!!document.querySelector("button[aria-label='Tambah milestone tim']")`), false, 'Setditjen tanpa tombol + Milestone');
    await cdp.screenshot('setditjen-tim-dppm');
    checks.push('Setditjen: melihat ruang kerja DPPM (Hanya lihat), tanpa tombol ubah');

    // Mobile: tanpa overflow horizontal di halaman tim.
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await goto(`/ruang-kerja/tim/${dppmTeam}`);
    await cdp.waitFor('!!document.querySelector("#milestone")', 'halaman tim mobile');
    assert.ok(await cdp.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'), 'halaman tim mobile tanpa overflow horizontal');
    await cdp.screenshot('mobile-halaman-tim');
    checks.push('Mobile: halaman tim tanpa overflow horizontal');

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
