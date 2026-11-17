/*
 * Uji browser tab "Rencana Kerja" dan halaman "Tugas saya" (Chrome/Edge headless lokal, setelah build frontend).
 *
 *   node tests/program-plan.browser.js      (BROWSER_PATH opsional)
 *
 * Fixture sementara: 1 program DHK, 1 tim di bawah DHK, 1 akun pengelola (PROGRAM_STAGE_UPDATE DHK + anggota tim).
 * Semua dibuat lewat UI (milestone, sub-milestone, tugas), lalu dihapus. Screenshot: tmp/program-plan-browser/.
 */
require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const bcrypt = require('bcryptjs');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { todayJakarta, addDaysISO } = require('../backend/src/utils/period');

const output = path.resolve(__dirname, '../tmp/program-plan-browser');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const TAG = `planui-${Date.now()}`;
const PASSWORD = `PlanUi-${Date.now()}-pw`;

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
  async waitFor(expression, label = expression) {
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) { if (await this.evaluate(expression)) return; await sleep(100); }
    throw new Error(`Browser timeout: ${label}`);
  }
  async click(expression) { await this.waitFor(`!!(${expression})`); await this.evaluate(`(${expression}).click()`); }
  async screenshot(name) {
    const result = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(output, `${name}.png`), Buffer.from(result.data, 'base64'));
  }
}

// Ekspresi DOM
const button = (name, root = 'document') => `Array.from(${root}.querySelectorAll('button')).find(el=>el.textContent.trim()===${JSON.stringify(name)})`;
// Cocokkan teks label (simpul teks pertama) persis; tidak terpengaruh teks opsi select di dalam label.
const byLabel = (text) => `Array.from(document.querySelectorAll('section[role=dialog] label')).find(l=>l.firstChild?.textContent.trim()===${JSON.stringify(text)})?.querySelector('input,textarea,select')`;
const setValue = (el, value) => `(()=>{const el=${el};const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`;
const bodyHas = (text) => `document.body.textContent.includes(${JSON.stringify(text)})`;

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const executable = [process.env.BROWSER_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((file) => file && fs.existsSync(file));
  assert.ok(executable, 'Chrome/Edge tidak ditemukan. Isi BROWSER_PATH.');
  const checks = [];
  const created = {};
  let server; let browser; let cdp;
  try {
    const dhk = await prisma.orgUnit.findUnique({ where: { code: 'dhk' } });
    created.unit = await prisma.orgUnit.create({ data: { code: `${TAG}-tim`, name: `Tim Uji Rencana ${TAG}`, type: 'TIM', parentId: dhk.id } });
    created.program = await prisma.program.create({ data: { name: `Program Uji Rencana ${TAG}`, direktorat: 'DHK', sumberDana: 'DAPT', tahunAnggaran: 2026 } });
    created.user = await prisma.user.create({ data: {
      name: `Pengelola ${TAG}`, email: `${TAG}@example.test`, role: null, passwordHash: await bcrypt.hash(PASSWORD, 10),
      permissions: { create: { permission: 'PROGRAM_STAGE_UPDATE', scopeDirektorat: 'DHK' } },
      memberships: { create: { unitId: created.unit.id, role: 'ANGGOTA' } },
    } });
    created.staff = await prisma.user.create({ data: {
      name: `Staf ${TAG}`, email: `${TAG}-staf@example.test`, role: null, passwordHash: await bcrypt.hash(PASSWORD, 10),
      memberships: { create: { unitId: created.unit.id, role: 'ANGGOTA' } },
    } });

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
    const goto = async (route) => { await cdp.send('Page.navigate', { url: `${base}${route}` }); await cdp.waitFor('document.readyState === "complete"'); };
    const fill = async (prefix, value) => { await cdp.waitFor(`!!(${byLabel(prefix)})`, `field ${prefix}`); await cdp.evaluate(setValue(byLabel(prefix), value)); };
    const submitDialog = () => cdp.click(`document.querySelector('section[role=dialog] button[type=submit]')`);
    const dialogClosed = () => cdp.waitFor(`!document.querySelector('section[role=dialog]')`, 'dialog tertutup');

    // Login
    await goto('/login');
    await cdp.waitFor(`!!document.querySelector('#email')`);
    await cdp.evaluate(`(()=>{for(const [s,v] of ${JSON.stringify([['#email', created.user.email], ['#password', PASSWORD]])}){const el=document.querySelector(s);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
    await cdp.click(`document.querySelector('button[type=submit]')`);
    await cdp.waitFor('location.pathname === "/"', 'login');

    // Tab Rencana Kerja kosong
    await goto(`/program/${created.program.id}?tab=rencana`);
    await cdp.waitFor(bodyHas('Belum ada milestone'), 'empty state');
    checks.push('Tab Rencana Kerja tampil dengan empty state untuk pengelola');

    // Milestone -> Sub-milestone -> Tugas, semua di tempat
    await cdp.click(button('Milestone'));
    await fill('Judul', 'Persiapan pelaksanaan');
    await fill('Target (opsional)', addDaysISO(todayJakarta(), 30));
    await submitDialog(); await dialogClosed();
    await cdp.waitFor(bodyHas('1. Persiapan pelaksanaan'), 'milestone tampil');
    await cdp.click(button('Tambah sub-milestone'));
    await fill('Judul', 'Penyusunan dokumen');
    await submitDialog(); await dialogClosed();
    await cdp.waitFor(bodyHas('Penyusunan dokumen') + ' && ' + bodyHas('Belum ada tugas.'), 'sub-milestone terbuka');
    checks.push('Milestone dan sub-milestone dibuat tanpa pindah halaman');

    await cdp.click(button('Tambah tugas'));
    await fill('Judul', 'Susun KAK revisi');
    await fill('Tanggal mulai', addDaysISO(todayJakarta(), -3));
    await fill('Tenggat', addDaysISO(todayJakarta(), -5));
    await submitDialog();
    await cdp.waitFor(`document.querySelector('section[role=dialog] [role=alert]')?.textContent.includes('Tanggal mulai tidak boleh setelah tenggat')`, 'validasi tanggal');
    checks.push('Validasi tanggal mulai > tenggat tampil di dalam dialog');
    await fill('Tenggat', addDaysISO(todayJakarta(), -1));
    await fill('Prioritas', 'TINGGI');
    const unitLabel = 'Subdivisi / unit (opsional)';
    await cdp.waitFor(`${byLabel('Sub-milestone')}?.value !== ''`, 'sub-milestone terpilih otomatis');
    await cdp.waitFor(`Array.from(${byLabel(unitLabel)}.options).some(o=>o.value===${JSON.stringify(created.unit.id)})`, 'unit DHK tersedia');
    const foreignUnit = await cdp.evaluate(`Array.from(${byLabel(unitLabel)}.options).some(o=>o.textContent.includes('Tim Riset'))`);
    assert.equal(foreignUnit, false, 'unit DPPM tidak boleh muncul di pilihan unit program DHK');
    await fill(unitLabel, created.unit.id);
    await cdp.waitFor(`Array.from(${byLabel('PIC')}.options).some(o=>o.value===${JSON.stringify(created.user.id)})`, 'PIC anggota unit');
    await fill('PIC', created.user.id);
    await submitDialog(); await dialogClosed();
    await cdp.waitFor(bodyHas('Susun KAK revisi') + ' && ' + bodyHas('terlambat'), 'tugas tampil terlambat');
    const before = await cdp.evaluate(`document.querySelector('[aria-label^="Progres program"]').getAttribute('aria-label')`);
    assert.match(before, /0%, 0 dari 1/);
    checks.push('Tugas dibuat inline dengan unit DHK & PIC; unit direktorat lain tidak ditawarkan');
    await cdp.screenshot('01-rencana-kerja');

    // Ubah status langsung dari baris -> progres naik di semua level
    await cdp.evaluate(setValue(`document.querySelector('select[aria-label="Status tugas Susun KAK revisi"]')`, 'SELESAI'));
    await cdp.waitFor(`document.querySelector('[aria-label^="Progres program"]').getAttribute('aria-label').includes('100%')`, 'progres program 100%');
    const levels = await cdp.evaluate(`['Progres program','Progres milestone','Progres sub-milestone'].map(p=>document.querySelector('[aria-label^="'+p+'"]').getAttribute('aria-label'))`);
    assert.ok(levels.every((label) => label.includes('100%')), levels.join(' | '));
    checks.push('Status diubah inline; progres sub-milestone, milestone, program ikut 100%');

    // Collapse / expand
    await cdp.click(`document.querySelector('button[aria-controls^="milestone-"]')`);
    await cdp.waitFor(`!${bodyHas('Penyusunan dokumen')}`, 'milestone tertutup');
    await cdp.click(`document.querySelector('button[aria-controls^="milestone-"]')`);
    await cdp.waitFor(bodyHas('Penyusunan dokumen'), 'milestone terbuka');
    checks.push('Milestone dapat dilipat dan dibuka');

    // Tugas saya
    await goto('/ruang-kerja/tugas-saya');
    await cdp.waitFor(bodyHas('Tugas program'), 'halaman tugas saya');
    await cdp.click(`Array.from(document.querySelectorAll('label')).find(l=>l.textContent.includes('sudah selesai'))?.querySelector('input')`);
    await cdp.waitFor(bodyHas('Susun KAK revisi') + ' && ' + bodyHas('Persiapan pelaksanaan › Penyusunan dokumen'), 'tugas di Tugas saya');
    checks.push('Tugas saya memuat tugas program lintas hierarki');
    await cdp.screenshot('02-tugas-saya');

    // Hapus tugas dari Tugas saya
    await cdp.click(`document.querySelector('button[aria-label="Hapus tugas Susun KAK revisi"]')`);
    await cdp.click(button('Hapus'));
    await cdp.waitFor(`!${bodyHas('Susun KAK revisi')}`, 'tugas terhapus');
    const archived = await prisma.programTask.findFirst({ where: { title: 'Susun KAK revisi', subMilestone: { milestone: { programId: created.program.id } } } });
    assert.ok(archived?.archivedAt, 'tugas diarsipkan (soft delete), bukan dihapus');
    checks.push('Hapus tugas = arsip (soft delete)');

    // Staf (anggota tim DHK, tanpa permission program) menambah tugasnya sendiri dari Tugas saya,
    // termasuk membuat sub-milestone baru di form.
    await cdp.evaluate('localStorage.clear()');
    await goto('/login');
    await cdp.waitFor(`!!document.querySelector('#email')`);
    await cdp.evaluate(`(()=>{for(const [s,v] of ${JSON.stringify([['#email', created.staff.email], ['#password', PASSWORD]])}){const el=document.querySelector(s);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,v);el.dispatchEvent(new Event('input',{bubbles:true}));}})()`);
    await cdp.click(`document.querySelector('button[type=submit]')`);
    await cdp.waitFor('location.pathname === "/"', 'login staf');
    await goto('/ruang-kerja/tugas-saya');
    await cdp.click(button('Tambah tugas'));
    await cdp.waitFor(`Array.from(${byLabel('Program')}?.options||[]).some(o=>o.value===${JSON.stringify(created.program.id)})`, 'program DHK di daftar');
    await fill('Program', created.program.id);
    await cdp.waitFor(`Array.from(${byLabel('Milestone')}?.options||[]).length > 1`, 'milestone dimuat');
    await cdp.waitFor(`${byLabel('Milestone')}.value !== ''`, 'milestone tunggal terpilih');
    await fill('Sub-milestone', '__baru__');
    await fill('Judul sub-milestone baru', 'Koordinasi internal');
    await fill('Judul', 'Siapkan bahan rapat');
    await cdp.click(button('Tambah to-do lain dengan pengaturan sama'));
    await fill('Judul to-do', 'Kirim undangan rapat');
    const picText = await cdp.evaluate(`${byLabel('PIC')}.value`);
    assert.match(picText, /\(saya\)/, 'PIC staf terkunci ke dirinya');
    await cdp.screenshot('03-staf-tambah-tugas');
    await submitDialog(); await dialogClosed();
    await cdp.waitFor(bodyHas('Siapkan bahan rapat') + ' && ' + bodyHas('Kirim undangan rapat') + ' && ' + bodyHas('Persiapan pelaksanaan › Koordinasi internal'), 'tugas staf tampil');
    const staffTasks = await prisma.programTask.findMany({ where: { createdById: created.staff.id, archivedAt: null }, include: { subMilestone: true } });
    assert.equal(staffTasks.length, 2);
    assert.ok(staffTasks.every((t) => t.picUserId === created.staff.id && t.subMilestone.title === 'Koordinasi internal'));
    checks.push('Staf tanpa permission program menambah 2 tugas sendiri + sub-milestone baru dari Tugas saya');
    await cdp.screenshot('04-staf-tugas-saya');

    assert.deepEqual(cdp.errors, [], `Galat JavaScript: ${cdp.errors.join('\n')}`);
    for (const c of checks) console.log(`PASS ${c}`);
    console.log(`Rencana kerja (browser): ${checks.length} pemeriksaan lolos. Screenshot: tmp/program-plan-browser/`);
  } finally {
    if (cdp) cdp.socket.close();
    if (browser) browser.kill();
    if (server) server.close();
    if (created.program) {
      await prisma.activityLog.deleteMany({ where: { programId: created.program.id } });
      await prisma.program.delete({ where: { id: created.program.id } });
    }
    for (const user of [created.user, created.staff].filter(Boolean)) {
      await prisma.activityLog.deleteMany({ where: { actorId: user.id } });
      await prisma.unitMembership.deleteMany({ where: { userId: user.id } });
      await prisma.userPermission.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
    if (created.unit) await prisma.orgUnit.delete({ where: { id: created.unit.id } }).catch(() => {});
    await prisma.$disconnect();
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
