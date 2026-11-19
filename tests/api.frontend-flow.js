/*
 * End-to-end test untuk alur yang dipakai frontend React (Admin Updater + dashboard).
 * Butuh database nyata yang sudah di-migrate & di-seed.
 * Jalankan: npm run test:flow
 * Semua data uji dihapus kembali di akhir.
 */
require('dotenv').config();

if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'local-api-flow-test-secret-that-is-at-least-32-characters';
}

const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const app = require('../server');
const prisma = require('../backend/src/config/prisma');
const { UPLOAD_DIR } = require('../backend/src/middlewares/upload.middleware');

let httpServer;
let programId;
const PT_NAME = 'Universitas Uji Alur Frontend';
const TAG_NAME = 'Topik Uji Alur Frontend';

function assert(condition, label, detail) {
  if (!condition) throw new Error(`${label} ${detail ? JSON.stringify(detail) : ''}`);
}

async function call(baseUrl, route, { method = 'GET', token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const response = await fetch(`${baseUrl}${route}`, { method, headers, body });
  const type = response.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await response.json() : await response.text();
  return { status: response.status, data };
}

async function main() {
  httpServer = await new Promise((resolve) => {
    const server = app.listen(0, () => resolve(server));
  });
  const baseUrl = `http://127.0.0.1:${httpServer.address().port}/api`;

  // --- Login dua role
  const updater = await call(baseUrl, '/login', {
    method: 'POST',
    json: { email: 'admin@gmail.com', password: 'admin12345678' },
  });
  assert(updater.status === 200 && updater.data.user.name, 'login updater', updater.data);
  const token = updater.data.token;

  const supervisor = await call(baseUrl, '/login', {
    method: 'POST',
    // Model baru: supervisor kini admin; pembanding "tanpa hak ubah" memakai pengguna DHK pada program DPPM.
    json: { email: 'dhk@gmail.com', password: 'dhk123456789' },
  });
  const supToken = supervisor.data.token;
  const dirMasters = await call(baseUrl, '/admin/stage-masters', { token: supToken });
  assert(dirMasters.status === 200, 'pengguna direktorat boleh membuka master tahap', dirMasters);
  const supRead = await call(baseUrl, '/programs', { token: supToken });
  assert(supRead.status === 200, 'pengguna DHK boleh baca semua program', supRead.status);

  // --- Master tahap
  const masters = await call(baseUrl, '/admin/stage-masters?scope=PROGRAM', { token });
  assert(masters.status === 200 && masters.data.data.length >= 15, 'stage masters PROGRAM', masters.data);
  const proposalMasters = await call(baseUrl, '/admin/stage-masters?scope=PROPOSAL', { token });
  const firstProposalStage = proposalMasters.data.data[0];
  const secondProposalStage = proposalMasters.data.data[1];

  // --- Buat program (dengan pagu, deskripsi, dan satu tahap kustom)
  const stages = masters.data.data.map((m, i) => ({
    stageOrder: m.order,
    targetDate: `2026-${String(Math.min(12, i + 1)).padStart(2, '0')}-15`,
  }));
  stages.splice(3, 0, {
    isCustom: true,
    stageOrder: 3,
    name: 'Rapat Koordinasi Uji',
    category: 'Review',
    targetDate: '2026-03-20',
  });
  const created = await call(baseUrl, '/admin/programs', {
    method: 'POST',
    token,
    json: {
      name: 'Program Uji Alur Frontend',
      direktorat: 'DPPM',
      sumberDana: 'DAPT',
      tahunAnggaran: 2026,
      scheduleMode: 'MANUAL',
      pagu: 2500000000,
      deskripsi: 'Program uji otomatis.',
      stages,
    },
  });
  assert(created.status === 201, 'create program', created.data);
  programId = created.data.data.id;

  const invalid = await call(baseUrl, '/admin/programs', {
    method: 'POST',
    token,
    json: { name: '', direktorat: 'DPPM', sumberDana: 'XXX', tahunAnggaran: 2026, stages: [] },
  });
  assert(invalid.status === 400, 'validasi create program', invalid);

  // --- Detail & timeline: pagu dipakai, tahap kustom muncul setelah tahap 3
  const detail = await call(baseUrl, `/programs/${programId}/detail`, { token });
  assert(detail.data.total_anggaran === 2500000000, 'pagu dipakai sebagai total anggaran', detail.data);
  // --- Edit detail program (PATCH sebagian)
  // Tahap 0 (keputusan 4): direktorat pemilik program hanya DPPM, DHK, DBTPP; teks bebas ditolak.
  const freeTextDirektorat = await call(baseUrl, `/admin/programs/${programId}`, {
    method: 'PATCH',
    token,
    json: { direktorat: 'Bina Talenta Litbang' },
  });
  assert(freeTextDirektorat.status === 400, 'direktorat teks bebas ditolak', freeTextDirektorat.data);
  const edited = await call(baseUrl, `/admin/programs/${programId}`, {
    method: 'PATCH',
    token,
    json: { direktorat: 'dbtpp', sumberDana: 'DAPL', tahunAnggaran: 2027, pagu: 3000000000, deskripsi: 'Deskripsi hasil edit' },
  });
  assert(edited.status === 200, 'edit detail program', edited.data);
  const editedDetail = await call(baseUrl, `/programs/${programId}/detail`, { token });
  assert(
    editedDetail.data.direktorat === 'DBTPP' &&
      editedDetail.data.sumber_dana === 'DAPL' &&
      editedDetail.data.tahun_pelaksanaan === 2027 &&
      editedDetail.data.total_anggaran === 3000000000 &&
      editedDetail.data.deskripsi === 'Deskripsi hasil edit',
    'hasil edit tampil di detail',
    editedDetail.data,
  );
  const badEdit = await call(baseUrl, `/admin/programs/${programId}`, { method: 'PATCH', token, json: { name: '  ' } });
  assert(badEdit.status === 400, 'validasi edit program', badEdit);
  const supEdit = await call(baseUrl, `/admin/programs/${programId}`, { method: 'PATCH', token: supToken, json: { name: 'x' } });
  assert(supEdit.status === 403, 'pengguna DHK tidak boleh edit program DPPM (403)', supEdit);

  let timeline = await call(baseUrl, `/programs/${programId}/stages`, { token });
  assert(timeline.data.length === 16, 'timeline 16 tahap', timeline.data.length);
  assert(timeline.data[3].is_custom && timeline.data[3].stage_name === 'Rapat Koordinasi Uji', 'urutan tahap kustom', timeline.data[3]);
  assert(timeline.data[0].is_current, 'tahap pertama aktif', timeline.data[0]);

  // --- Selesaikan tahap 1, lalu tahap 2 harus jadi aktif
  const s1 = timeline.data[0];
  const done = await call(baseUrl, `/admin/programs/${programId}/schedules/${s1.schedule_id}`, {
    method: 'PUT',
    token,
    json: { actualEnd: '2026-01-10' },
  });
  assert(done.status === 200, 'realisasi tahap 1', done.data);
  timeline = await call(baseUrl, `/programs/${programId}/stages`, { token });
  assert(timeline.data[0].actual_end === '2026-01-10' && timeline.data[1].is_current, 'tahap 2 aktif', timeline.data.slice(0, 2));

  // --- Ubah target tanpa alasan -> 400, dengan alasan -> 200
  const noReason = await call(baseUrl, `/admin/programs/${programId}/schedules/${timeline.data[1].schedule_id}`, {
    method: 'PUT',
    token,
    json: { plannedEnd: '2026-05-01' },
  });
  assert(noReason.status === 400, 'revisi target wajib alasan', noReason);
  const withReason = await call(baseUrl, `/admin/programs/${programId}/schedules/${timeline.data[1].schedule_id}`, {
    method: 'PUT',
    token,
    json: { plannedEnd: '2026-05-01', reason: 'Menunggu review APIP' },
  });
  assert(withReason.status === 200 && withReason.data.data.isRevised, 'revisi target', withReason.data);

  // --- Batalkan realisasi tahap 1
  const undo = await call(baseUrl, `/admin/programs/${programId}/schedules/${s1.schedule_id}`, {
    method: 'PUT',
    token,
    json: { actualEnd: null },
  });
  assert(undo.status === 200 && undo.data.data.actualEnd === null, 'batalkan realisasi', undo.data);

  // --- Upload dokumen bukti: tipe ditolak, PDF diterima & tersimpan di disk, lalu dihapus
  const badForm = new FormData();
  badForm.append('file', new Blob(['echo hi']), 'script.sh');
  const bad = await call(baseUrl, `/admin/programs/${programId}/stages/${s1.schedule_id}/document`, {
    method: 'POST',
    token,
    form: badForm,
  });
  assert(bad.status === 400, 'tolak tipe berkas', bad);

  const prematureForm = new FormData();
  prematureForm.append('file', new Blob(['%PDF-1.4 uji'], { type: 'application/pdf' }), 'Bukti.pdf');
  const prematureUpload = await call(baseUrl, `/admin/programs/${programId}/stages/${s1.schedule_id}/document`, {
    method: 'POST',
    token,
    form: prematureForm,
  });
  assert(prematureUpload.status === 400, 'tolak unggahan sebelum tahap selesai', prematureUpload);

  const completeForUpload = await call(baseUrl, `/admin/programs/${programId}/schedules/${s1.schedule_id}`, {
    method: 'PUT',
    token,
    json: { actualEnd: '2026-01-10' },
  });
  assert(completeForUpload.status === 200, 'selesaikan tahap sebelum unggah bukti', completeForUpload.data);

  const pdfForm = new FormData();
  pdfForm.append('file', new Blob(['%PDF-1.4 uji'], { type: 'application/pdf' }), 'Bukti RAB.pdf');
  const uploaded = await call(baseUrl, `/admin/programs/${programId}/stages/${s1.schedule_id}/document`, {
    method: 'POST',
    token,
    form: pdfForm,
  });
  assert(uploaded.status === 200, 'upload dokumen', uploaded.data);
  const storedPath = path.join(UPLOAD_DIR, path.basename(uploaded.data.data.fileUrl));
  assert(fs.existsSync(storedPath), 'berkas tersimpan di disk', storedPath);
  // /uploads wajib login (perbaikan keamanan): tanpa token 401, dengan token 200.
  const anonymous = await fetch(`${baseUrl.replace('/api', '')}${uploaded.data.data.fileUrl}`);
  assert(anonymous.status === 401, 'berkas tidak bisa diunduh tanpa login', anonymous.status);
  const served = await fetch(`${baseUrl.replace('/api', '')}${uploaded.data.data.fileUrl}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert(served.status === 200, 'berkas bisa diunduh', served.status);

  const reopenStage = await call(baseUrl, `/admin/programs/${programId}/schedules/${s1.schedule_id}`, {
    method: 'PUT',
    token,
    json: { actualEnd: null },
  });
  assert(reopenStage.status === 200, 'buka kembali tahap', reopenStage.data);
  const reopenedTimeline = await call(baseUrl, `/programs/${programId}/stages`, { token });
  assert(reopenedTimeline.data[0].attached_document === null, 'dokumen disembunyikan untuk tahap yang belum selesai', reopenedTimeline.data[0]);
  const hiddenDownload = await fetch(`${baseUrl.replace('/api', '')}${uploaded.data.data.fileUrl}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert(hiddenDownload.status === 404, 'unduhan ditolak setelah tahap dibuka kembali', hiddenDownload.status);

  const removed = await call(baseUrl, `/admin/programs/${programId}/stages/${s1.schedule_id}/document`, {
    method: 'DELETE',
    token,
  });
  assert(removed.status === 200, 'hapus dokumen', removed.data);
  await new Promise((r) => setTimeout(r, 100));
  assert(!fs.existsSync(storedPath), 'berkas terhapus dari disk', storedPath);

  // --- Tambah & hapus tahap kustom pada program berjalan
  const custom = await call(baseUrl, `/admin/programs/${programId}/custom-stage`, {
    method: 'POST',
    token,
    json: { name: 'Tahap Kustom Kedua', category: 'Pelaksanaan', order: 14, targetDate: '2026-11-01' },
  });
  assert(custom.status === 201, 'tambah tahap kustom', custom.data);
  const delCustom = await call(baseUrl, `/admin/programs/${programId}/custom-stage/${custom.data.data.id}`, {
    method: 'DELETE',
    token,
  });
  assert(delCustom.status === 200, 'hapus tahap kustom', delCustom.data);

  // --- Upload Excel: format Rupiah, target luaran, bidang fokus
  const sheet = XLSX.utils.json_to_sheet([
    {
      nama_perguruan_tinggi: PT_NAME,
      judul_riset: 'Riset Uji Satu',
      nama_peneliti: 'Dr. Uji Satu',
      dana_disetujui: 'Rp 1.000.000.000',
      abstrak: 'Abstrak uji satu',
      target_luaran: 'Paten Sederhana',
      bidang_fokus: TAG_NAME,
    },
    {
      nama_perguruan_tinggi: PT_NAME,
      judul_riset: 'Riset Uji Dua',
      nama_peneliti: 'Dr. Uji Dua',
      dana_disetujui: 500000000,
      target_luaran: 'PROTOTIPE',
    },
    { nama_perguruan_tinggi: '', judul_riset: 'Baris gagal', nama_peneliti: 'X' },
  ]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Proposal');
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  const excelForm = new FormData();
  excelForm.append('file', new Blob([buffer]), 'proposal-uji.xlsx');
  const imported = await call(baseUrl, `/admin/programs/${programId}/proposals/upload`, {
    method: 'POST',
    token,
    form: excelForm,
  });
  assert(imported.status === 200 && imported.data.data.jumlahDiimpor === 2 && imported.data.data.jumlahGagal === 1, 'upload excel', imported.data);

  const list = await call(baseUrl, `/proposals?program_id=${programId}&limit=100`, { token });
  const one = list.data.data.find((p) => p.judul_proposal === 'Riset Uji Satu');
  assert(one && one.dana_disetujui === 1000000000, 'parse dana Rupiah', one);
  assert(one.luaran.includes('PATEN') && one.kategori.includes(TAG_NAME), 'luaran & kategori', one);
  assert(one.tahap && one.tahap.id === firstProposalStage.id, 'tahap awal proposal', one.tahap);

  const byOutput = await call(baseUrl, `/proposals?program_id=${programId}&output=PROTOTIPE`, { token });
  assert(byOutput.data.data.length === 1, 'filter luaran', byOutput.data.meta);
  const byPt = await call(baseUrl, `/proposals?institusi=${encodeURIComponent(PT_NAME)}`, { token });
  assert(byPt.data.data.length === 2, 'filter institusi', byPt.data.meta);

  // --- Pindah tahap: tahap PROGRAM ditolak, bulk atomik
  const wrongScope = await call(baseUrl, `/admin/proposals/${one.id}/stage`, {
    method: 'PUT',
    token,
    json: { newStageMasterId: masters.data.data[0].id },
  });
  assert(wrongScope.status === 400, 'tolak tahap PROGRAM', wrongScope);

  const ids = list.data.data.map((p) => p.id);
  const bulkFail = await call(baseUrl, '/admin/proposals/bulk-stage', {
    method: 'PUT',
    token,
    json: { proposalIds: [...ids, '00000000-0000-0000-0000-000000000000'], newStageMasterId: secondProposalStage.id },
  });
  assert(bulkFail.status === 404, 'bulk gagal bila ada id salah', bulkFail);
  const afterFail = await call(baseUrl, `/proposals?program_id=${programId}&limit=100`, { token });
  assert(afterFail.data.data.every((p) => p.tahap.id === firstProposalStage.id), 'bulk atomik (tidak ada yang berubah)', afterFail.data.data.map((p) => p.tahap));

  const bulk = await call(baseUrl, '/admin/proposals/bulk-stage', {
    method: 'PUT',
    token,
    json: { proposalIds: ids, newStageMasterId: secondProposalStage.id },
  });
  assert(bulk.status === 200 && bulk.data.data.length === 2, 'bulk update', bulk.data);

  // --- Pencairan: nominal otomatis 70%, tanggal cair otomatis
  const cair = await call(baseUrl, `/admin/proposals/${one.id}/pencairan/TAHAP_1`, {
    method: 'PUT',
    token,
    json: { status: 'CAIR_KE_PT' },
  });
  assert(cair.status === 200 && Number(cair.data.data.jumlah) === 700000000 && cair.data.data.tanggalCair, 'pencairan 70%', cair.data);
  const badStatus = await call(baseUrl, `/admin/proposals/${one.id}/pencairan/TAHAP_1`, {
    method: 'PUT',
    token,
    json: { status: 'NGAWUR' },
  });
  assert(badStatus.status === 400, 'validasi status pencairan', badStatus);

  const summary = await call(baseUrl, `/proposals/summary?program_id=${programId}`, { token });
  assert(summary.data.keuangan.total_dana_disetujui === 1500000000 && summary.data.keuangan.total_dana_cair === 700000000, 'ringkasan keuangan', summary.data.keuangan);

  const proposalDetail = await call(baseUrl, `/proposals/${one.id}/detail`, { token });
  assert(proposalDetail.data.pencairan.TAHAP_1.status === 'CAIR_KE_PT', 'detail pencairan', proposalDetail.data.pencairan);
  assert(proposalDetail.data.informasi.data_tambahan, 'data tambahan Excel', proposalDetail.data.informasi);

  // --- Peta riset
  const topics = await call(baseUrl, `/knowledge/topics?institusi=${encodeURIComponent(PT_NAME)}`, { token });
  const topic = topics.data.data.find((t) => t.nama === TAG_NAME);
  assert(topic && topic.jumlah === 1 && topics.data.total === 2, 'topik riset', topics.data);
  const map = await call(baseUrl, `/knowledge/map-distribution?institusi=${encodeURIComponent(PT_NAME)}`, { token });
  assert(map.data.data[0].luaran.PATEN === 1 && map.data.data[0].luaran.PROTOTIPE === 1, 'luaran per institusi', map.data);

  console.log('Frontend flow test passed: seluruh alur admin & dashboard bekerja dengan database nyata.');
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      if (programId) await prisma.program.delete({ where: { id: programId } }).catch(() => {});
      await prisma.dataImport.deleteMany({ where: { programId: null, filename: 'proposal-uji.xlsx' } });
      await prisma.perguruanTinggi.deleteMany({ where: { name: PT_NAME } });
      await prisma.researchTag.deleteMany({ where: { name: TAG_NAME } });
    } finally {
      if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
      await prisma.$disconnect();
    }
  });
