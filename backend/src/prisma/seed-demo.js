/*
 * Seed DATA DUMMY LENGKAP untuk demo semua fitur. Idempoten: data demo lama dihapus lalu dibuat ulang.
 *
 *   npm run db:seed:demo      (butuh tahap master, PT, tag, dan organisasi: jalankan `npm run db:seed` sekali dulu)
 *   dipanggil juga di akhir seed.js
 *
 * Melengkapi seed.js (5 program DAPT/DAPL) dengan:
 *   - Program: APBN (11 tahap) + tahap custom, setiap fase (PERUMUSAN/BERJALAN/SELESAI), tahap terlambat,
 *     revisi jadwal (NCE), tanggal buka pendaftaran, pagu, dokumen program berbagai status, program terarsip.
 *   - Proposal: tersebar di enam tahap proposal, jadwal + riwayat tahap proposal, banyak luaran/tag,
 *     semua status pencairan (verifikasi, dikembalikan, cair), proposal terarsip, impor Excel (sukses/gagal).
 *   - Ruang kerja (hanya akun demo README.md): to-do otomatis yang di-assign ke tim, to-do manual di milestone
 *     program, milestone CUSTOM per tim, to-do terlambat/minggu ini/selesai, grup tautan + tautan
 *     (berbagai platform, disematkan), log aktivitas, contoh sesi ASRI.
 *
 * Penanda data demo: nama program di DEMO_PROGRAMS, judul milestone CUSTOM di
 * DEMO_TEAMS, URL tautan https://.../demo-risbang-..., metadata log { seed: 'demo' }.
 * Data asli lain tidak disentuh. Jangan jalankan di database produksi yang sudah berisi data asli
 * kecuali memang ingin menambah data contoh.
 */
require('dotenv').config();
const { ensureProgramMilestones } = require('../modules/milestone/milestone.sync');

const DAY = 24 * 60 * 60 * 1000;
const DEMO_CHAT_TITLE = 'Program DPPM yang terlambat';

// Tanggal "hari ini" zona Asia/Jakarta, disimpan sebagai tengah malam UTC (kolom DATE).
const TODAY = new Date(`${new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)}T00:00:00.000Z`);
const day = (offset) => new Date(TODAY.getTime() + offset * DAY);

// ---------------------------------------------------------------------------
// Akun: hanya lima akun demo di README.md (dibuat seed.js / seed-org.js). Tidak ada akun tambahan.
// Data ruang kerja dipasang ke tim yang sudah mereka miliki (seed-org.js DEMO_MEMBERSHIPS):
//   dppm: KOORDINATOR dppm-tim-riset, ANGGOTA dppm-tim-konsorsium; dhk: dhk-tim-produk;
//   dbtpp: dbtpp-tim-kompetensi; setditjen: setditjen-sespim-sesditjen.
// ---------------------------------------------------------------------------
const BASE_USERS = { admin: 'admin@gmail.com', setditjen: 'setditjen@gmail.com', dppm: 'dppm@gmail.com', dhk: 'dhk@gmail.com', dbtpp: 'dbtpp@gmail.com' };

/** Akun tambahan versi awal seed-demo; dihapus bila masih ada. */
const RETIRED_DEMO_DOMAIN = '@demo.risbang.id';

// ---------------------------------------------------------------------------
// Program demo
// ---------------------------------------------------------------------------
const EXTRA_PTS = [
  { name: 'Universitas Andalas', isPTNBH: true, province: 'Sumatera Barat', latitude: -0.9145, longitude: 100.4608 },
  { name: 'Universitas Udayana', isPTNBH: false, province: 'Bali', latitude: -8.7984, longitude: 115.1735 },
  { name: 'Universitas Mulawarman', isPTNBH: false, province: 'Kalimantan Timur', latitude: -0.4675, longitude: 117.1565 },
  { name: 'Universitas Sam Ratulangi', isPTNBH: false, province: 'Sulawesi Utara', latitude: 1.4583, longitude: 124.8226 },
  { name: 'Universitas Cenderawasih', isPTNBH: false, province: 'Papua', latitude: -2.5856, longitude: 140.6689 },
  { name: 'Politeknik Negeri Bandung', isPTNBH: false, province: 'Jawa Barat', latitude: -6.8718, longitude: 107.5737 },
];

const RESEARCHERS = [
  'Dr. Ahmad Fauzi, M.T.', 'Prof. Dr. Ratna Dewi', 'Dr. Yusuf Rahman', 'Dr. Intan Permatasari, M.Si.', 'Dr. Eng. Bima Aditya',
  'Prof. Dr. Ir. Kartini Wahyu', 'Dr. Rizky Ramadhan', 'Dr. apt. Laila Fitri', 'Dr. Gede Wirawan', 'Dr. Nur Aisyah, M.Kes.',
  'Dr. Ir. Samuel Lumban', 'Dr. Theresia Wenda', 'Dr. Eng. Arief Budiman', 'Prof. Dr. Made Suarjana',
];

/**
 * stage: order tahap aktif (scope PROGRAM untuk DAPT/DAPL, PROGRAM_APBN untuk APBN).
 * proposalStages: order tahap proposal (16-21) per proposal; kosong = belum ada proposal.
 */
const DEMO_PROGRAMS = [
  {
    key: 'rki', name: 'Riset Kolaborasi Indonesia 2027', direktorat: 'DPPM', sumberDana: 'DAPT', tahunAnggaran: 2027,
    pagu: 25_000_000_000, stage: 8, applicationOpens: true, revisedStage: 6,
    deskripsi: 'Riset kolaborasi antarperguruan tinggi dalam negeri dan mitra luar negeri. Pendaftaran proposal sedang dibuka.',
    documents: { RAB: 'ACCEPTED', KAK: 'ACCEPTED', JUKNIS: 'REVIEWED' },
    proposalStages: [],
  },
  {
    key: 'pdkn', name: 'Penelitian Dasar Kompetitif Nasional', direktorat: 'DPPM', sumberDana: 'APBN', tahunAnggaran: 2026,
    pagu: 12_500_000_000, stage: 10, customStage: { name: 'Klarifikasi Anggaran dengan Biro Perencanaan', after: 8, category: 'Penetapan' },
    deskripsi: 'Pendanaan penelitian dasar bersumber APBN untuk dosen perguruan tinggi negeri dan swasta.',
    documents: { RAB: 'ACCEPTED', KAK: 'ACCEPTED', JUKNIS: 'ACCEPTED' },
    proposalStages: [16, 17, 17, 18, 18, 18, 19, 19, 20, 21], withImport: true,
    topics: ['Model Matematika Penyebaran Demam Berdarah', 'Struktur Kristal Mineral Laterit Sulawesi', 'Fonologi Bahasa Daerah Papua Pegunungan', 'Dinamika Arus Lintas Indonesia', 'Mekanisme Resistensi Antibiotik Bakteri Tanah', 'Termodinamika Larutan Garam Ionik', 'Filogenetik Anggrek Endemik Kalimantan', 'Teori Graf untuk Jaringan Listrik Desa', 'Geokimia Air Panas Bumi Flores', 'Etnobotani Tanaman Obat Bali'],
  },
  {
    key: 'desa', name: 'Pengabdian Masyarakat Berbasis Desa Binaan', direktorat: 'DPPM', sumberDana: 'DAPL', tahunAnggaran: 2026,
    pagu: 8_000_000_000, stage: 14, overdue: true,
    deskripsi: 'Pendampingan desa binaan oleh perguruan tinggi untuk ekonomi lokal, kesehatan, dan energi bersih.',
    documents: { RAB: 'ACCEPTED', KAK: 'ACCEPTED', JUKNIS: 'ACCEPTED' },
    proposalStages: [17, 17, 18, 19, 19, 20, 20, 21],
    topics: ['Digitalisasi Pemasaran Kopi Desa Wisata', 'Pengolahan Sampah Plastik Menjadi Paving Block', 'Posyandu Digital Pencegahan Stunting', 'PLTS Komunal untuk Desa Terpencil', 'Budidaya Rumput Laut Pesisir Terpadu', 'Sanitasi Berbasis Masyarakat di Bantaran Sungai', 'Penguatan BUMDes Melalui Aplikasi Keuangan', 'Pelatihan Kerajinan Tenun untuk Ekspor'],
  },
  {
    key: 'mf', name: 'Matching Fund Kemitraan Industri', direktorat: 'DHK', sumberDana: 'DAPT', tahunAnggaran: 2026,
    pagu: 30_000_000_000, stage: 14, failedImport: true,
    deskripsi: 'Pendanaan bersama (matching fund) perguruan tinggi dan mitra industri untuk produk siap pasar.',
    documents: { RAB: 'ACCEPTED', KAK: 'ACCEPTED', JUKNIS: 'ACCEPTED', LAINNYA: 'REVIEWED' },
    proposalStages: [16, 16, 17, 17, 17, 18, 19, 20, 20, 20, 21], archiveOneProposal: true,
    topics: ['Baterai Natrium-Ion untuk Motor Listrik', 'Pakan Ikan Fermentasi Maggot', 'Kemasan Biodegradable Pati Sagu', 'Sensor Kualitas Udara Murah', 'Robot Pemanen Sawit Semi Otomatis', 'Pupuk Hayati Cair Berbasis Konsorsium Mikroba', 'Panel Akustik Serat Kelapa', 'Alat Pengering Gabah Tenaga Surya', 'Obat Herbal Terstandar Diabetes', 'Platform Telemedisin Puskesmas', 'Cat Antikorosi Berbasis Nano Silika'],
  },
  {
    key: 'startup', name: 'Inkubasi Startup Berbasis Riset', direktorat: 'DHK', sumberDana: 'APBN', tahunAnggaran: 2027,
    pagu: 6_000_000_000, stage: 3, overdue: true,
    deskripsi: 'Inkubasi dan pendanaan awal perusahaan rintisan yang lahir dari hasil riset perguruan tinggi.',
    documents: { RAB: 'REVIEWED', KAK: 'DRAFTING', JUKNIS: 'DRAFTING' },
    proposalStages: [],
  },
  {
    key: 'postdoc', name: 'Beasiswa Riset Pascadoktoral', direktorat: 'DBTPP', sumberDana: 'DAPL', tahunAnggaran: 2026,
    pagu: 10_000_000_000, stage: 14,
    deskripsi: 'Penempatan peneliti pascadoktoral di pusat riset perguruan tinggi untuk memperkuat talenta riset.',
    documents: { RAB: 'ACCEPTED', KAK: 'ACCEPTED', JUKNIS: 'ACCEPTED' },
    proposalStages: [16, 17, 18, 18, 19, 21],
    topics: ['Material Superkapasitor dari Biomassa', 'Genomik Populasi Ternak Lokal', 'Pemodelan Banjir Rob Pantura', 'Kecerdasan Buatan untuk Diagnosis Malaria', 'Katalis Konversi CO2 Menjadi Metanol', 'Epidemiologi Penyakit Tidak Menular di Desa'],
  },
  {
    key: 'kst', name: 'Penguatan Kawasan Sains dan Teknologi', direktorat: 'DBTPP', sumberDana: 'APBN', tahunAnggaran: 2025,
    pagu: 15_000_000_000, stage: 'SELESAI',
    deskripsi: 'Penguatan kawasan sains dan teknologi di perguruan tinggi sebagai simpul inovasi daerah. Program telah selesai.',
    documents: { RAB: 'ACCEPTED', KAK: 'ACCEPTED', JUKNIS: 'ACCEPTED' },
    proposalStages: [21, 21, 21, 21, 21],
    topics: ['Science Techno Park Agro Maritim', 'Pusat Inovasi Industri Kreatif', 'Kawasan Teknologi Energi Panas Bumi', 'Inkubator Teknologi Pangan Fungsional', 'Pusat Unggulan Teknologi Kelautan'],
  },
  {
    key: 'arsip', name: 'Insentif Artikel Ilmiah 2025 (Dibatalkan)', direktorat: 'DBTPP', sumberDana: 'DAPT', tahunAnggaran: 2025,
    pagu: 2_000_000_000, stage: 4, archived: true,
    deskripsi: 'Program dibatalkan karena digabung dengan skema insentif publikasi baru. Contoh program terarsip.',
    documents: { RAB: 'DRAFTING' },
    proposalStages: [],
  },
];

const OUTPUT_TYPES = ['PUBLIKASI_JURNAL', 'PATEN', 'PROTOTIPE', 'LAINNYA'];
const T1_PENDING = ['VERIFIKASI_PMO', 'VERIFIKASI_LPDP', 'DIKEMBALIKAN_PMO'];
const T2_PENDING = ['VERIFIKASI_PMO', 'DIKEMBALIKAN_LPDP', 'VERIFIKASI_LPDP'];

// ---------------------------------------------------------------------------
// Ruang kerja: milestone CUSTOM per tim. due = hari dari hari ini; status default BELUM_MULAI.
// ---------------------------------------------------------------------------
const DEMO_TEAMS = [
  {
    unit: 'dppm-tim-riset', coordinator: 'dppm',
    milestones: [
      {
        title: 'Monev Lapangan Semester II', target: 21, description: 'Kunjungan monitoring dan evaluasi ke penerima pendanaan.',
        tasks: [
          { title: 'Susun jadwal kunjungan monev', pic: 'dppm', due: -10, status: 'SELESAI' },
          { title: 'Kirim surat tugas tim monev', pic: 'dppm', due: -3, status: 'BERJALAN' },
          { title: 'Siapkan instrumen penilaian kemajuan', pic: 'dppm', due: 2, status: 'BERJALAN' },
          { title: 'Rekap hasil monev per perguruan tinggi', pic: 'dppm', due: 18 },
        ],
      },
      {
        title: 'Penyusunan Laporan Kinerja Triwulan IV', target: 35,
        tasks: [
          { title: 'Kumpulkan data capaian luaran', pic: 'dppm', due: 10 },
          { title: 'Draft narasi laporan kinerja', pic: 'dppm', due: 28 },
        ],
      },
    ],
    archivedMilestone: { title: 'Rapat Koordinasi Awal Tahun (dibatalkan)', target: -40 },
  },
  {
    // dppm hanya ANGGOTA di tim ini: contoh tampilan anggota (milestone dibuat admin).
    unit: 'dppm-tim-konsorsium', coordinator: 'admin',
    milestones: [{
      title: 'Sosialisasi Skema Konsorsium Riset', target: 14,
      tasks: [
        { title: 'Siapkan materi presentasi sosialisasi', pic: 'dppm', due: -1, status: 'BERJALAN' },
        { title: 'Undang perwakilan perguruan tinggi', pic: 'dppm', due: 4 },
        { title: 'Pesan ruang rapat dan konsumsi', pic: 'dppm', due: -20, status: 'SELESAI' },
      ],
    }],
  },
  {
    unit: 'dhk-tim-produk', coordinator: 'dhk',
    milestones: [
      {
        title: 'Pameran Produk Inovasi Nasional', target: 30, description: 'Kurasi produk hasil riset untuk pameran akhir tahun.',
        tasks: [
          { title: 'Kurasi 20 produk unggulan', pic: 'dhk', due: 7, status: 'BERJALAN' },
          { title: 'Desain katalog produk', pic: 'dhk', due: -2 },
          { title: 'Koordinasi logistik booth', pic: 'dhk', due: 25 },
        ],
      },
      {
        title: 'Temu Bisnis Perguruan Tinggi dan Industri', target: 45,
        tasks: [
          { title: 'Petakan kebutuhan teknologi industri mitra', pic: 'dhk', due: 12, status: 'BERJALAN' },
          { title: 'Evaluasi temu bisnis tahun lalu', pic: 'dhk', due: -15, status: 'SELESAI' },
        ],
      },
    ],
  },
  {
    unit: 'dbtpp-tim-kompetensi', coordinator: 'dbtpp',
    milestones: [
      {
        title: 'Pelatihan Penulisan Proposal Kompetitif', target: 10,
        tasks: [
          { title: 'Finalisasi kurikulum pelatihan', pic: 'dbtpp', due: 1, status: 'BERJALAN' },
          { title: 'Konfirmasi narasumber', pic: 'dbtpp', due: -4 },
          { title: 'Buka pendaftaran peserta', pic: 'dbtpp', due: -12, status: 'SELESAI' },
        ],
      },
      {
        title: 'Klinik Publikasi Internasional', target: 60,
        tasks: [
          { title: 'Kurasi jurnal sasaran bereputasi', pic: 'dbtpp', due: 15 },
          { title: 'Kontrak reviewer eksternal', pic: 'dbtpp', due: 30 },
        ],
      },
    ],
  },
  {
    unit: 'setditjen-sespim-sesditjen', coordinator: 'setditjen',
    milestones: [
      {
        title: 'Rapat Pimpinan Bulanan Desember', target: 8,
        tasks: [
          { title: 'Kumpulkan bahan paparan dari tiap direktorat', pic: 'setditjen', due: 5, status: 'BERJALAN' },
          { title: 'Susun notula rapat bulan lalu', pic: 'setditjen', due: -6, status: 'SELESAI' },
        ],
      },
      {
        title: 'Tutup Buku Anggaran 2026', target: 36, description: 'Rekonsiliasi realisasi anggaran dan pencairan akhir tahun.',
        tasks: [
          { title: 'Rekonsiliasi pencairan tahap I semua program', pic: 'setditjen', due: 9, status: 'BERJALAN' },
          { title: 'Verifikasi SPJ perjalanan dinas', pic: 'setditjen', due: -5 },
          { title: 'Laporan realisasi anggaran semester II', pic: 'setditjen', due: 30 },
        ],
      },
    ],
  },
];

const DEMO_LINKS = [
  {
    unit: 'dppm-tim-riset', group: 'Dokumen Kerja Tim Riset', editPolicy: 'SEMUA_ANGGOTA', createdBy: 'dppm',
    links: [
      { title: 'Rekap Penerima Pendanaan 2026', url: 'https://docs.google.com/spreadsheets/d/demo-risbang-rekap-penerima', pinned: true },
      { title: 'Template Laporan Monev', url: 'https://docs.google.com/document/d/demo-risbang-template-monev' },
      { title: 'Folder Berkas Kontrak', url: 'https://drive.google.com/drive/folders/demo-risbang-kontrak' },
    ],
    loose: [{ title: 'Formulir Kendala Penerima', url: 'https://docs.google.com/forms/d/demo-risbang-kendala', description: 'Diisi peneliti bila ada kendala pelaksanaan.' }],
  },
  {
    unit: 'dhk-tim-produk', group: 'Materi Pameran', editPolicy: 'KOORDINATOR', createdBy: 'dhk',
    links: [
      { title: 'Desain Katalog Produk', url: 'https://www.canva.com/design/demo-risbang-katalog', pinned: true },
      { title: 'Paparan Produk Unggulan', url: 'https://docs.google.com/presentation/d/demo-risbang-paparan' },
    ],
  },
  {
    unit: 'dbtpp-tim-kompetensi', group: 'Pelatihan', editPolicy: 'SEMUA_ANGGOTA', createdBy: 'dbtpp',
    links: [
      { title: 'Daftar Peserta Pelatihan', url: 'https://docs.google.com/spreadsheets/d/demo-risbang-peserta' },
      { title: 'Rekaman Sesi Pelatihan', url: 'https://www.youtube.com/watch?v=demo-risbang-sesi1' },
    ],
  },
  {
    unit: 'setditjen-sespim-sesditjen', group: 'Keuangan', editPolicy: 'KOORDINATOR', createdBy: 'setditjen',
    links: [
      { title: 'Realisasi Anggaran per Direktorat', url: 'https://docs.google.com/spreadsheets/d/demo-risbang-realisasi', pinned: true },
      { title: 'Folder SPJ 2026', url: 'https://drive.google.com/drive/folders/demo-risbang-spj' },
    ],
  },
];

function detectPlatform(url) {
  if (url.includes('docs.google.com/document')) return 'GOOGLE_DOCS';
  if (url.includes('docs.google.com/spreadsheets')) return 'GOOGLE_SHEETS';
  if (url.includes('docs.google.com/presentation')) return 'GOOGLE_SLIDES';
  if (url.includes('docs.google.com/forms')) return 'GOOGLE_FORMS';
  if (url.includes('drive.google.com')) return 'GOOGLE_DRIVE';
  if (url.includes('canva.com')) return 'CANVA';
  return 'LAINNYA';
}

// ---------------------------------------------------------------------------
// Pembersihan data demo lama
// ---------------------------------------------------------------------------
async function cleanup(prisma, unitIds) {
  const programs = await prisma.program.findMany({ where: { name: { in: DEMO_PROGRAMS.map((p) => p.name) } }, select: { id: true } });
  const programIds = programs.map((p) => p.id);
  const customTitles = DEMO_TEAMS.flatMap((t) => [...t.milestones.map((m) => m.title), ...(t.archivedMilestone ? [t.archivedMilestone.title] : [])]);

  await prisma.activityLog.deleteMany({ where: { metadata: { path: ['seed'], equals: 'demo' } } });
  await prisma.milestone.deleteMany({ where: { kind: 'CUSTOM', unitId: { in: unitIds }, title: { in: customTitles } } });
  await prisma.workLink.deleteMany({ where: { url: { contains: 'demo-risbang-' } } });
  await prisma.workLinkGroup.deleteMany({ where: { unitId: { in: unitIds }, name: { in: DEMO_LINKS.map((l) => l.group) } } });
  await prisma.chatSession.deleteMany({ where: { title: DEMO_CHAT_TITLE, user: { email: BASE_USERS.dppm } } });
  if (programIds.length) {
    await prisma.proposal.updateMany({ where: { programId: { in: programIds } }, data: { importId: null } });
    await prisma.dataImport.deleteMany({ where: { programId: { in: programIds } } });
    await prisma.program.deleteMany({ where: { id: { in: programIds } } });
  }
  // Akun tambahan versi awal (rina.dppm@demo.risbang.id dst.): rujukan opsional otomatis dikosongkan (SET NULL),
  // keanggotaan dan chat ikut terhapus (CASCADE).
  const retired = await prisma.user.deleteMany({ where: { email: { endsWith: RETIRED_DEMO_DOMAIN } } });
  if (retired.count) console.log(`[seed-demo]   ${retired.count} akun @demo.risbang.id dihapus.`);
  return programIds.length;
}

// ---------------------------------------------------------------------------
// Program, tahapan, proposal
// ---------------------------------------------------------------------------
async function createProgram(prisma, def, ctx) {
  const scope = def.sumberDana === 'APBN' ? 'PROGRAM_APBN' : 'PROGRAM';
  const stages = ctx.stages[scope];
  const lastOrder = stages[stages.length - 1].order;
  const finished = def.stage === 'SELESAI';
  const currentOrder = finished ? lastOrder : def.stage;
  const STEP = 20;

  // Tahap aktif berjalan sejak 5 hari lalu (atau sudah lewat target bila overdue); program selesai berakhir 60 hari lalu.
  const anchor = finished
    ? day(-60 - lastOrder * STEP)
    : day(-(currentOrder - 1) * STEP - (def.overdue ? STEP + 7 : 5));

  const currentStage = stages.find((s) => s.order === currentOrder);
  const fase = finished ? 'SELESAI' : ['Pelaksanaan', 'Selesai'].includes(currentStage.category) ? 'BERJALAN' : 'PERUMUSAN';
  const enteredAt = new Date(anchor.getTime() + (currentOrder - 1) * STEP * DAY);

  const program = await prisma.program.create({
    data: {
      name: def.name, direktorat: def.direktorat, sumberDana: def.sumberDana, tahunAnggaran: def.tahunAnggaran,
      fase, pagu: def.pagu, deskripsi: def.deskripsi, currentStageId: currentStage.id, currentStageEnteredAt: enteredAt,
      ...(def.archived ? { archivedAt: day(-30), archivedById: ctx.users.admin } : {}),
    },
  });

  for (const [type, status] of Object.entries(def.documents || {})) {
    await prisma.programDocument.create({
      data: { programId: program.id, type, status, fileUrl: status === 'DRAFTING' ? null : `/uploads/${type}_${def.key}_demo.pdf` },
    });
  }

  const owner = ctx.users[def.direktorat.toLowerCase()];
  for (const stage of stages) {
    const plannedStart = new Date(anchor.getTime() + (stage.order - 1) * STEP * DAY);
    const plannedEnd = new Date(plannedStart.getTime() + (STEP - 1) * DAY);
    const done = finished || stage.order < currentOrder;
    const active = !finished && stage.order === currentOrder;
    const isRevised = def.revisedStage === stage.order;
    await prisma.programStageSchedule.create({
      data: {
        programId: program.id, stageMasterId: stage.id, plannedStart,
        plannedEnd: isRevised ? new Date(plannedEnd.getTime() + 7 * DAY) : plannedEnd,
        actualStart: done || active ? plannedStart : null,
        actualEnd: done ? new Date(plannedEnd.getTime() - ((stage.order % 3) - 1) * DAY) : null,
        applicationOpensAt: def.applicationOpens && stage.name === 'Call for Proposal' ? plannedStart : null,
        ...(isRevised ? { isRevised: true, revisionReason: 'Menunggu tanggapan LPDP atas revisi juknis (NCE 7 hari).', revisedAt: plannedEnd, revisedById: owner } : {}),
        ...(done && stage.order % 4 === 1 ? { attachedDocument: { create: { fileName: `Bukti_${stage.name.replace(/[^A-Za-z0-9]+/g, '_')}.pdf`, fileUrl: '/uploads/Laporan_Akuntabilitas_Program.pdf' } } } : {}),
      },
    });
    if (done || active) {
      await prisma.programStageHistory.create({
        data: { programId: program.id, stageMasterId: stage.id, enteredAt: plannedStart, exitedAt: done ? plannedEnd : null, movedById: owner },
      });
    }
  }

  if (def.customStage) {
    const after = stages.find((s) => s.order === def.customStage.after);
    const start = new Date(anchor.getTime() + (after.order - 1) * STEP * DAY + 10 * DAY);
    await prisma.programStageSchedule.create({
      data: {
        programId: program.id, isCustom: true, customName: def.customStage.name, customCategory: def.customStage.category,
        customOrder: def.customStage.after, plannedStart: start, plannedEnd: new Date(start.getTime() + 7 * DAY),
        actualStart: start, actualEnd: new Date(start.getTime() + 6 * DAY),
      },
    });
  }

  let importId = null;
  if (def.withImport || def.failedImport) {
    const total = def.withImport ? def.proposalStages.length : 12;
    const imp = await prisma.dataImport.create({
      data: {
        filename: `Penerima_${def.key}_2026.xlsx`, fileUrl: null, programId: program.id, uploadedById: owner,
        status: def.withImport ? 'SUCCESS' : 'FAILED', totalRows: total,
        successRows: def.withImport ? total : 0, failedRows: def.withImport ? 0 : total,
        errorLog: def.withImport ? null : 'Baris 2-13: kolom "Perguruan Tinggi" kosong atau tidak dikenali.',
        createdAt: day(-25),
      },
    });
    if (def.withImport) importId = imp.id;
  }

  // Proposal
  const pelaksanaan = stages.find((s) => s.category === 'Pelaksanaan');
  const proposalStart = new Date(anchor.getTime() + (pelaksanaan.order - 1) * STEP * DAY);
  const proposals = [];
  for (const [i, stageOrder] of def.proposalStages.entries()) {
    const pt = ctx.pts[(i * 3 + def.key.length) % ctx.pts.length];
    const dana = (350 + ((i * 137 + def.key.length * 53) % 900)) * 1_000_000;
    const current = ctx.proposalStages.find((s) => s.order === stageOrder);
    const proposal = await prisma.proposal.create({
      data: {
        programId: program.id, perguruanTinggiId: pt.id, judulRiset: def.topics[i],
        namaPeneliti: RESEARCHERS[(i + def.key.length) % RESEARCHERS.length], danaDisetujui: dana,
        abstrak: `${def.topics[i]}: kegiatan ${def.sumberDana} di ${pt.name} dengan target luaran terukur dan dampak langsung bagi mitra.`,
        sourceRowData: { nidn: `00${String(10000000 + i * 7919 + def.key.length * 104729).slice(0, 8)}`, durasi_bulan: 12, skema: def.name },
        importId, currentStageId: current.id, currentStageEnteredAt: proposalStart,
        ...(def.archiveOneProposal && i === def.proposalStages.length - 1 ? { archivedAt: day(-12), archivedById: owner } : {}),
        outputs: {
          create: [
            { type: OUTPUT_TYPES[i % 4], description: 'Luaran wajib sesuai kontrak.' },
            ...(i % 2 === 0 ? [{ type: OUTPUT_TYPES[(i + 1) % 4], description: 'Luaran tambahan.' }] : []),
          ],
        },
        tags: { create: [...new Set([ctx.tags[i % ctx.tags.length], ctx.tags[(i + 3) % ctx.tags.length]])].map((tagId) => ({ tagId })) },
      },
    });
    proposals.push(proposal);

    // Jadwal dan riwayat enam tahap proposal
    for (const [j, ps] of ctx.proposalStages.entries()) {
      const start = new Date(proposalStart.getTime() + j * 30 * DAY);
      const end = new Date(start.getTime() + 29 * DAY);
      const passed = ps.order < stageOrder || (finished && ps.order <= stageOrder);
      const isCurrent = ps.order === stageOrder;
      await prisma.proposalStageSchedule.create({
        data: { proposalId: proposal.id, stageMasterId: ps.id, plannedStart: start, plannedEnd: end, actualStart: passed || isCurrent ? start : null, actualEnd: passed ? end : null },
      });
      if (passed || isCurrent) {
        await prisma.proposalStageHistory.create({
          data: { proposalId: proposal.id, stageMasterId: ps.id, enteredAt: start, exitedAt: passed && !isCurrent ? end : null, movedById: owner },
        });
      }
    }

    // Pencairan 70/30
    const cairStatus = def.sumberDana === 'DAPL' ? 'CAIR_KE_PENELITI' : 'CAIR_KE_PT';
    const t1 = stageOrder >= 18 ? cairStatus : stageOrder === 17 ? T1_PENDING[i % 3] : 'MENUNGGU_PENCAIRAN';
    const t2 = stageOrder >= 21 ? cairStatus : stageOrder === 20 ? T2_PENDING[i % 3] : 'MENUNGGU_PENCAIRAN';
    await prisma.pencairan.createMany({
      data: [
        { proposalId: proposal.id, tahap: 'TAHAP_1', jumlah: dana * 0.7, status: t1, tanggalCair: t1 === cairStatus ? new Date(proposalStart.getTime() + 45 * DAY) : null, catatan: t1.startsWith('DIKEMBALIKAN') ? 'Rekening penerima tidak sesuai kontrak, mohon diperbaiki.' : 'Pencairan 70% setelah kontrak.', updatedById: owner },
        { proposalId: proposal.id, tahap: 'TAHAP_2', jumlah: dana * 0.3, status: t2, tanggalCair: t2 === cairStatus ? new Date(proposalStart.getTime() + 150 * DAY) : null, catatan: t2.startsWith('DIKEMBALIKAN') ? 'Laporan kemajuan belum lengkap.' : 'Pencairan 30% setelah laporan kemajuan.', updatedById: owner },
      ],
    });
  }

  if (!def.archived) await ensureProgramMilestones(prisma, program.id);
  return { program, proposals, fase };
}

// ---------------------------------------------------------------------------
// Ruang kerja
// ---------------------------------------------------------------------------
function taskStatusData(status, due) {
  if (status === 'SELESAI') return { status, completedAt: day(Math.min(due, 0) - 1) };
  return { status: status || 'BELUM_MULAI', completedAt: null };
}

async function createTask(prisma, ctx, { unitCode, milestoneId, title, pic, due, status, supporters = [], createdBy, description }) {
  const task = await prisma.workTask.create({
    data: {
      unitId: ctx.units[unitCode], milestoneId, title, description: description || null, picUserId: ctx.users[pic],
      dueDate: day(due), ...taskStatusData(status, due), createdById: ctx.users[createdBy], updatedById: ctx.users[pic],
      supporters: { create: supporters.map((key) => ({ userId: ctx.users[key] })) },
    },
  });
  ctx.logs.push({
    actor: status === 'SELESAI' ? pic : createdBy, action: status === 'SELESAI' ? 'task.status' : 'task.create', entityType: 'WorkTask',
    entityId: task.id, unitId: ctx.units[unitCode], summary: status === 'SELESAI' ? `menyelesaikan to-do "${title}"` : `membuat to-do "${title}"`,
  });
  return task;
}

async function seedWorkspace(prisma, ctx, programs) {
  let tasks = 0;
  for (const team of DEMO_TEAMS) {
    const unitId = ctx.units[team.unit];
    for (const [index, m] of team.milestones.entries()) {
      const milestone = await prisma.milestone.create({
        data: { kind: 'CUSTOM', unitId, title: m.title, description: m.description || null, targetDate: day(m.target), sortOrder: index, createdById: ctx.users[team.coordinator] },
      });
      ctx.logs.push({ actor: team.coordinator, action: 'milestone.create', entityType: 'Milestone', entityId: milestone.id, unitId, summary: `membuat milestone "${m.title}"` });
      for (const t of m.tasks) {
        await createTask(prisma, ctx, { ...t, unitCode: team.unit, milestoneId: milestone.id, createdBy: team.coordinator });
        tasks += 1;
      }
    }
    if (team.archivedMilestone) {
      const archived = await prisma.milestone.create({
        data: { kind: 'CUSTOM', unitId, title: team.archivedMilestone.title, targetDate: day(team.archivedMilestone.target), createdById: ctx.users[team.coordinator], archivedAt: day(-35), archivedById: ctx.users[team.coordinator] },
      });
      await prisma.workTask.create({
        data: { unitId, milestoneId: archived.id, title: 'Siapkan undangan rakor', picUserId: ctx.users[team.coordinator], dueDate: day(-45), createdById: ctx.users[team.coordinator], archivedAt: day(-35), archivedById: ctx.users[team.coordinator] },
      });
    }
  }

  // Milestone program: assign to-do otomatis tahap aktif ke tim, tambah to-do manual, dan to-do lintas Setditjen.
  const PROGRAM_TEAM = { DPPM: ['dppm-tim-riset', 'dppm'], DHK: ['dhk-tim-produk', 'dhk'], DBTPP: ['dbtpp-tim-kompetensi', 'dbtpp'] };
  for (const { program, def } of programs) {
    if (def.archived || def.stage === 'SELESAI') continue;
    const [unitCode, coordinator] = PROGRAM_TEAM[def.direktorat];

    const active = await prisma.milestone.findFirst({
      where: { programId: program.id, kind: 'TAHAP_PROGRAM', stageSchedule: { actualStart: { not: null }, actualEnd: null } },
      include: { tasks: true },
    });
    if (active) {
      const auto = active.tasks.find((t) => t.followsStage);
      if (auto) {
        await prisma.workTask.update({ where: { id: auto.id }, data: { unitId: ctx.units[unitCode], picUserId: ctx.users[coordinator] } });
        ctx.logs.push({ actor: coordinator, action: 'task.assign', entityType: 'WorkTask', entityId: auto.id, unitId: ctx.units[unitCode], direktorat: def.direktorat, programId: program.id, summary: `mengambil to-do "${auto.title}" untuk ${def.name}` });
      }
      await createTask(prisma, ctx, { unitCode, milestoneId: active.id, title: `Koordinasi internal: ${active.title}`, pic: coordinator, due: 3, status: 'BERJALAN', createdBy: coordinator, description: 'To-do manual di milestone tahap program.' });
      tasks += 1;
    }

    if (def.proposalStages.length) {
      const pencairan1 = await prisma.milestone.findFirst({ where: { programId: program.id, kind: 'TAHAP_PROPOSAL', title: { contains: 'Tahap I (' } } });
      const laporan = await prisma.milestone.findFirst({ where: { programId: program.id, kind: 'TAHAP_PROPOSAL', title: { contains: 'Kemajuan' } } });
      if (pencairan1) {
        await createTask(prisma, ctx, { unitCode: 'setditjen-sespim-sesditjen', milestoneId: pencairan1.id, title: `Verifikasi berkas pencairan tahap I ${def.name}`, pic: 'setditjen', due: -2, status: 'BERJALAN', createdBy: 'setditjen' });
        tasks += 1;
      }
      if (laporan) {
        await createTask(prisma, ctx, { unitCode, milestoneId: laporan.id, title: 'Rekap laporan kemajuan penerima', pic: coordinator, due: 14, createdBy: coordinator });
        tasks += 1;
      }
    }
  }

  // Tautan kerja
  let links = 0;
  for (const def of DEMO_LINKS) {
    const unitId = ctx.units[def.unit];
    const group = await prisma.workLinkGroup.create({ data: { unitId, name: def.group, editPolicy: def.editPolicy } });
    for (const [index, l] of def.links.entries()) {
      await prisma.workLink.create({ data: { unitId, groupId: group.id, title: l.title, url: l.url, platform: detectPlatform(l.url), isPinned: Boolean(l.pinned), sortOrder: index, createdById: ctx.users[def.createdBy] } });
      links += 1;
    }
    for (const [index, l] of (def.loose || []).entries()) {
      await prisma.workLink.create({ data: { unitId, title: l.title, url: l.url, description: l.description || null, platform: detectPlatform(l.url), isPinned: true, sortOrder: index, createdById: ctx.users[def.createdBy] } });
      links += 1;
    }
    ctx.logs.push({ actor: def.createdBy, action: 'link.create', entityType: 'WorkLink', entityId: group.id, unitId, summary: `menambahkan tautan ke grup "${def.group}"` });
  }
  return { tasks, links };
}

// ---------------------------------------------------------------------------
// Utama
// ---------------------------------------------------------------------------
async function seedDemo(prisma) {
  console.log('[seed-demo] Memeriksa data dasar...');
  const stageRows = await prisma.stageMaster.findMany({ orderBy: { order: 'asc' } });
  const stages = { PROGRAM: [], PROGRAM_APBN: [], PROPOSAL: [] };
  for (const s of stageRows) stages[s.scope].push(s);
  if (!stages.PROGRAM.length || !stages.PROGRAM_APBN.length || stages.PROPOSAL.length !== 6) {
    throw new Error('Tahap master belum lengkap. Jalankan `npm run db:seed` terlebih dahulu.');
  }
  const unitCodes = [...new Set([...DEMO_TEAMS.map((t) => t.unit), ...DEMO_LINKS.map((l) => l.unit)])];
  const unitRows = await prisma.orgUnit.findMany({ where: { code: { in: unitCodes } }, select: { id: true, code: true } });
  if (unitRows.length !== unitCodes.length) throw new Error('Struktur organisasi belum ada. Jalankan `npm run db:seed:org` terlebih dahulu.');
  const units = Object.fromEntries(unitRows.map((u) => [u.code, u.id]));

  const users = {};
  for (const [key, email] of Object.entries(BASE_USERS)) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) throw new Error(`Akun ${email} belum ada. Jalankan \`npm run db:seed\` terlebih dahulu.`);
    users[key] = user.id;
  }

  console.log('[seed-demo] Menghapus data demo lama...');
  const removed = await cleanup(prisma, Object.values(units));
  if (removed) console.log(`[seed-demo]   ${removed} program demo lama dihapus.`);

  console.log('[seed-demo] Perguruan tinggi tambahan...');
  for (const pt of EXTRA_PTS) await prisma.perguruanTinggi.upsert({ where: { name: pt.name }, create: pt, update: pt });
  const pts = await prisma.perguruanTinggi.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } });
  const tags = (await prisma.researchTag.findMany({ orderBy: { name: 'asc' }, select: { id: true } })).map((t) => t.id);
  if (!tags.length) throw new Error('Tag riset belum ada. Jalankan `npm run db:seed` terlebih dahulu.');

  const ctx = { stages, proposalStages: stages.PROPOSAL, users, units, pts, tags, logs: [] };

  console.log('[seed-demo] Program, tahapan, proposal, pencairan...');
  const created = [];
  let proposalCount = 0;
  for (const def of DEMO_PROGRAMS) {
    const result = await createProgram(prisma, def, ctx);
    created.push({ ...result, def });
    proposalCount += result.proposals.length;
    const owner = def.direktorat.toLowerCase();
    ctx.logs.push({ actor: owner, action: 'program.create', entityType: 'Program', entityId: result.program.id, direktorat: def.direktorat, programId: result.program.id, summary: `menambahkan program "${def.name}"` });
    if (def.revisedStage) ctx.logs.push({ actor: owner, action: 'program.schedule.update', entityType: 'Program', entityId: result.program.id, direktorat: def.direktorat, programId: result.program.id, summary: `merevisi target tahap (NCE) di "${def.name}"` });
    if (def.withImport) ctx.logs.push({ actor: owner, action: 'proposal.upload', entityType: 'Program', entityId: result.program.id, direktorat: def.direktorat, programId: result.program.id, summary: `mengimpor ${def.proposalStages.length} proposal ke "${def.name}"` });
    if (result.proposals.length) ctx.logs.push({ actor: 'setditjen', action: 'pencairan.update', entityType: 'Proposal', entityId: result.proposals[0].id, direktorat: def.direktorat, programId: result.program.id, summary: `memperbarui status pencairan "${result.proposals[0].judulRiset}"` });
    if (def.archived) ctx.logs.push({ actor: 'admin', action: 'program.archive', entityType: 'Program', entityId: result.program.id, direktorat: def.direktorat, programId: result.program.id, summary: `mengarsipkan program "${def.name}"` });
    console.log(`[seed-demo]   ${def.name} (${def.direktorat}, ${def.sumberDana}, ${result.fase}${def.archived ? ', terarsip' : ''}): ${result.proposals.length} proposal`);
  }

  console.log('[seed-demo] Ruang kerja: milestone, to-do, tautan...');
  const workspace = await seedWorkspace(prisma, ctx, created);

  console.log('[seed-demo] Log aktivitas dan contoh sesi ASRI...');
  // Disebar ke 14 hari terakhir, terbaru di akhir.
  const logCount = ctx.logs.length;
  await prisma.activityLog.createMany({
    data: ctx.logs.map((log, i) => ({
      actorId: users[log.actor] || null, action: log.action, entityType: log.entityType, entityId: String(log.entityId),
      unitId: log.unitId || null, direktorat: log.direktorat || null, programId: log.programId || null, summary: log.summary,
      metadata: { seed: 'demo' }, createdAt: new Date(Date.now() - (logCount - i) * (14 * DAY / Math.max(logCount, 1))),
    })),
  });
  await prisma.chatSession.create({
    data: {
      userId: users.dppm, title: DEMO_CHAT_TITLE,
      messages: {
        create: [
          { userId: users.dppm, sender: 'user', content: 'Program DPPM mana saja yang tahapannya terlambat?' },
          { userId: users.dppm, sender: 'bot', content: 'Program "Pengabdian Masyarakat Berbasis Desa Binaan" berada di tahap Pelaksanaan Program dan sudah melewati target tahap.', intent: 'program_status' },
        ],
      },
    },
  });

  console.log(`[seed-demo] Selesai: ${created.length} program, ${proposalCount} proposal, ${workspace.tasks} to-do manual, ${workspace.links} tautan, ${logCount} log.`);
  console.log('[seed-demo] Akun demo sama dengan README.md (admin, setditjen, dppm, dhk, dbtpp).');
}

module.exports = { seedDemo, DEMO_PROGRAMS };

if (require.main === module) {
  const prisma = require('../config/prisma');
  seedDemo(prisma)
    .catch((err) => {
      console.error('[seed-demo] Gagal:', err.message);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
