// File: seed.js
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const { seedOrg } = require('./backend/src/prisma/seed-org');
// 1. Setup koneksi database dengan Adapter PG
const connectionString = process.env.DATABASE_URL || 'postgresql://admin:password123@localhost:5432/lpdp_db';
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// =========================================================================
// DATA MASTER TAHAPAN
// =========================================================================
const PROGRAM_STAGES = [
  { order: 1, name: 'Pengusulan RAB Program', category: 'Penyiapan Dokumen', defaultDoc: 'RAB_Program_2026.xlsx' },
  { order: 2, name: 'Penyusunan Dokumen Program (KAK, RAB, Juknis)', category: 'Penyiapan Dokumen', defaultDoc: 'KAK_Juknis_Program_2026.pdf' },
  { order: 3, name: 'Review APIP (Itjen)', category: 'Review', defaultDoc: 'Catatan_Review_APIP_Itjen.pdf' },
  { order: 4, name: 'Penandatanganan BAK', category: 'Penetapan', defaultDoc: 'BAK_Kesepakatan_Ditjen_LPDP.pdf' },
  { order: 5, name: 'Review Juknis oleh LPDP', category: 'Review', defaultDoc: 'Review_Juknis_LPDP.pdf' },
  { order: 6, name: 'No Objection Letter Juknis', category: 'Penetapan', defaultDoc: 'NOL_LPDP_Signed.pdf' },
  { order: 7, name: 'SK Dirjen Penetapan Juknis', category: 'Penetapan', defaultDoc: 'SK_Dirjen_Penetapan_Juknis.pdf' },
  { order: 8, name: 'Call for Proposal', category: 'Sosialisasi', defaultDoc: 'Pengumuman_Call_for_Proposal.pdf' },
  { order: 9, name: 'Penyampaian Proposal', category: 'Penerimaan', defaultDoc: null },
  { order: 10, name: 'Review Substansi (PMO)', category: 'Review', defaultDoc: 'Berita_Acara_Review_Substansi.xlsx' },
  { order: 11, name: 'Penetapan Penerima', category: 'Penetapan', defaultDoc: 'Draft_SK_Penerima_Pendanaan.pdf' },
  { order: 12, name: 'Review LPDP & No Objection Letter Penerima', category: 'Review', defaultDoc: 'NOL_Penerima_LPDP.pdf' },
  { order: 13, name: 'SK Penerima (PMO)', category: 'Penetapan', defaultDoc: 'SK_Dirjen_Penerima_Resmi.pdf' },
  { order: 14, name: 'Pelaksanaan Program', category: 'Pelaksanaan', defaultDoc: null },
  { order: 15, name: 'Selesai', category: 'Selesai', defaultDoc: 'Laporan_Akuntabilitas_Program.pdf' },
];

const PROPOSAL_STAGES = [
  { order: 16, name: 'Kontrak Pendanaan', category: 'Penetapan' },
  { order: 17, name: 'Pencairan Tahap I (70%)', category: 'Pelaksanaan' },
  { order: 18, name: 'Pelaksanaan Program', category: 'Pelaksanaan' },
  { order: 19, name: 'Laporan Kemajuan & Monitoring', category: 'Pelaksanaan' },
  { order: 20, name: 'Pencairan Tahap II (30%)', category: 'Pelaksanaan' },
  { order: 21, name: 'Laporan Akhir', category: 'Pelaksanaan' },
];

const APBN_PROGRAM_STAGES = [
  { order: 1, name: 'Penyusunan Dokumen KAK', category: 'Penyiapan Dokumen' },
  { order: 2, name: 'Penyusunan Dokumen RAB', category: 'Penyiapan Dokumen' },
  { order: 3, name: 'Penyusunan Dokumen Juknis', category: 'Penyiapan Dokumen' },
  { order: 4, name: 'Panduan', category: 'Penyiapan Dokumen' },
  { order: 5, name: 'Call for Proposal', category: 'Sosialisasi' },
  { order: 6, name: 'Penyampaian Proposal', category: 'Penerimaan' },
  { order: 7, name: 'Review Substansi (PMO)', category: 'Review' },
  { order: 8, name: 'Penetapan Penerima', category: 'Penetapan' },
  { order: 9, name: 'SK Penerima (PMO)', category: 'Penetapan' },
  { order: 10, name: 'Pelaksanaan Program', category: 'Pelaksanaan' },
  { order: 11, name: 'Selesai', category: 'Selesai' },
];

// =========================================================================
// DATA MASTER PERGURUAN TINGGI & TAGS
// =========================================================================
const MASTER_PTS = [
  { name: 'Universitas Indonesia', isPTNBH: true, province: 'DKI Jakarta', latitude: -6.3644, longitude: 106.8286 },
  { name: 'Institut Teknologi Bandung', isPTNBH: true, province: 'Jawa Barat', latitude: -6.8915, longitude: 107.6107 },
  { name: 'Universitas Gadjah Mada', isPTNBH: true, province: 'DI Yogyakarta', latitude: -7.7713, longitude: 110.3775 },
  { name: 'IPB University', isPTNBH: true, province: 'Jawa Barat', latitude: -6.5598, longitude: 106.7262 },
  { name: 'Institut Teknologi Sepuluh Nopember', isPTNBH: true, province: 'Jawa Timur', latitude: -7.2824, longitude: 112.7949 },
  { name: 'Universitas Airlangga', isPTNBH: true, province: 'Jawa Timur', latitude: -7.2683, longitude: 112.7584 },
  { name: 'Universitas Diponegoro', isPTNBH: true, province: 'Jawa Tengah', latitude: -7.0526, longitude: 110.4354 },
  { name: 'Universitas Brawijaya', isPTNBH: true, province: 'Jawa Timur', latitude: -7.9526, longitude: 112.6144 },
  { name: 'Universitas Hasanuddin', isPTNBH: true, province: 'Sulawesi Selatan', latitude: -5.1348, longitude: 119.4897 },
  { name: 'Universitas Sumatera Utara', isPTNBH: true, province: 'Sumatera Utara', latitude: 3.5654, longitude: 98.6568 }
];

const RESEARCH_TAGS = [
  'Pangan & Pertanian',
  'Kecerdasan Buatan (AI)',
  'Energi Terbarukan',
  'Kesehatan & Farmasi',
  'Maritim & Kelautan',
  'Nanoteknologi',
  'Rekayasa Material',
  'Sosial Humaniora & Kebijakan',
  'Bioteknologi',
  'Industri Pertahanan'
];

// =========================================================================
// 5 PROGRAM STRATEGIS DENGAN TIMELINE BERVARIASI
// =========================================================================
const DUMMY_PROGRAMS = [
  {
    name: 'Riset Inovasi Teknologi Pangan Nasional',
    direktorat: 'DPPM',
    sumberDana: 'DAPT',
    tahunAnggaran: 2026,
    fase: 'BERJALAN', // Ongoing di tahap 14
    currentStageOrder: 14,
    deskripsi: 'Program riset strategis ketahanan dan kedaulatan pangan berbasis inovasi pertanian presisi dan biofortifikasi komoditas lokal.',
    proposalPrefix: 'Pangan',
    proposals: [
      { judul: 'Biofortifikasi Padi Gogo Rendah Glikemik Berbasis Genomik', peneliti: 'Prof. Dr. Ir. Achmad Subagio', pt: 'IPB University', dana: 750000000, output: 'PATEN', tag: 'Pangan & Pertanian' },
      { judul: 'Pengembangan Alat Deteksi Cepat Residu Pestisida Berbasis Biosensor Optik', peneliti: 'Dr. Eng. Tri Mulyono', pt: 'Institut Teknologi Bandung', dana: 620000000, output: 'PROTOTIPE', tag: 'Nanoteknologi' },
      { judul: 'Sistem Pertanian Presisi Menggunakan Drone Multispektral dan AI', peneliti: 'Dr. Rina Wulandari, S.T., M.T.', pt: 'Universitas Gadjah Mada', dana: 580000000, output: 'PROTOTIPE', tag: 'Kecerdasan Buatan (AI)' },
      { judul: 'Inovasi Tepung Modifikasi Singkong Rendah Sianida untuk Substitusi Gandum', peneliti: 'Prof. Dr. Yudi Pranoto', pt: 'Universitas Brawijaya', dana: 500000000, output: 'PATEN', tag: 'Pangan & Pertanian' },
      { judul: 'Pemanfaatan Mikroalga Tropis sebagai Pakan Ternak Berprotein Tinggi', peneliti: 'Dr. apt. Fitriani Dewi', pt: 'Universitas Diponegoro', dana: 450000000, output: 'PUBLIKASI_JURNAL', tag: 'Bioteknologi' },
      { judul: 'Pengembangan Kemasan Ramah Lingkungan Edible Coating Buah Tropis Ekspor', peneliti: 'Dr. Ir. Bambang Hermanto', pt: 'Universitas Airlangga', dana: 480000000, output: 'PATEN', tag: 'Rekayasa Material' },
      { judul: 'Pengembangan Smart Silo Berbasis IoT untuk Pengeringan dan Penyimpanan Jagung', peneliti: 'Dr. Hendra Gunawan, M.Sc.', pt: 'Institut Teknologi Sepuluh Nopember', dana: 520000000, output: 'PROTOTIPE', tag: 'Kecerdasan Buatan (AI)' },
      { judul: 'Peningkatan Produktivitas Kedelai Lahan Kering Masam Menggunakan Biofertilizer', peneliti: 'Prof. Dr. Ir. Siti Nurjanah', pt: 'Universitas Hasanuddin', dana: 420000000, output: 'PUBLIKASI_JURNAL', tag: 'Pangan & Pertanian' },
      { judul: 'Teknologi Preservasi Non-Termal Minuman Sari Buah Nusantara Skala UMKM', peneliti: 'Dr. Ir. Dedi Supriyadi', pt: 'Universitas Sumatera Utara', dana: 460000000, output: 'PROTOTIPE', tag: 'Pangan & Pertanian' },
      { judul: 'Model AI Pemetaan Rantai Pasok Pangan Pokok Nasional untuk Stabilisasi Harga', peneliti: 'Dr. Bagus Prasetyo, S.Kom., M.Kom.', pt: 'Universitas Indonesia', dana: 510000000, output: 'PUBLIKASI_JURNAL', tag: 'Kecerdasan Buatan (AI)' },
    ]
  },
  {
    name: 'Pengembangan SDM Peneliti Unggulan',
    direktorat: 'DBTPP',
    sumberDana: 'DAPL',
    tahunAnggaran: 2026,
    fase: 'BERJALAN', // Ongoing di tahap 14
    currentStageOrder: 14,
    deskripsi: 'Akselerasi kapabilitas periset nasional melalui skema pendanaan post-doctoral dan riset kolaboratif tingkat tinggi.',
    proposalPrefix: 'Talenta',
    proposals: [
      { judul: 'Akselerasi Katalis Nanopartikel untuk Produksi Green Hydrogen', peneliti: 'Dr. Kevin Sanjaya, Ph.D.', pt: 'Institut Teknologi Bandung', dana: 800000000, output: 'PATEN', tag: 'Energi Terbarukan' },
      { judul: 'Pemodelan Iklim Maritim Berbasis Superkomputer dan Deep Learning', peneliti: 'Dr. Maya Kartika', pt: 'Institut Teknologi Sepuluh Nopember', dana: 720000000, output: 'PUBLIKASI_JURNAL', tag: 'Maritim & Kelautan' },
      { judul: 'Studi Imunogenisitas Vaksin Rekombinan Tropis Generasi Baru', peneliti: 'Dr. apt. Farhan Ramadhan', pt: 'Universitas Airlangga', dana: 850000000, output: 'PATEN', tag: 'Kesehatan & Farmasi' },
      { judul: 'Pengembangan Komposit Polimer Serat Alam untuk Industri Dirgantara', peneliti: 'Dr. Eng. Agung Nugroho', pt: 'Universitas Gadjah Mada', dana: 680000000, output: 'PROTOTIPE', tag: 'Rekayasa Material' },
      { judul: 'Sistem Kriptografi Kuantum Berbasis Fotonik untuk Keamanan Siber', peneliti: 'Dr. Nadia Putri, M.T.', pt: 'Universitas Indonesia', dana: 780000000, output: 'PUBLIKASI_JURNAL', tag: 'Kecerdasan Buatan (AI)' },
      { judul: 'Karakterisasi Enzim Termofilik Laut Dalam untuk Bioremediasi Limbah Minyak', peneliti: 'Dr. Ir. Ilham Pratama', pt: 'Universitas Hasanuddin', dana: 600000000, output: 'PUBLIKASI_JURNAL', tag: 'Maritim & Kelautan' },
      { judul: 'Desain Sel Surya Perovskit Fleksibel Berefisiensi Tinggi', peneliti: 'Dr. Arif Wibowo', pt: 'Universitas Diponegoro', dana: 750000000, output: 'PATEN', tag: 'Energi Terbarukan' },
      { judul: 'Rekayasa Genetik Tanaman Kelapa Sawit Toleran Kekeringan', peneliti: 'Dr. Sri Rejeki, M.Si.', pt: 'Universitas Sumatera Utara', dana: 690000000, output: 'PATEN', tag: 'Bioteknologi' },
      { judul: 'Pengembangan Algoritma NLP untuk Preservasi Bahasa Daerah Langka', peneliti: 'Dr. Taufik Hidayat, M.Hum.', pt: 'Universitas Brawijaya', dana: 450000000, output: 'PUBLIKASI_JURNAL', tag: 'Sosial Humaniora & Kebijakan' },
      { judul: 'Isolasi Senyawa Bioaktif Teripang Pasir sebagai Terapi Anti-Kanker', peneliti: 'Dr. apt. Nurul Hasanah', pt: 'IPB University', dana: 820000000, output: 'PATEN', tag: 'Kesehatan & Farmasi' },
    ]
  },
  {
    name: 'Hilirisasi Produk Riset ke Industri',
    direktorat: 'DHK',
    sumberDana: 'DAPT',
    tahunAnggaran: 2026,
    fase: 'PERUMUSAN', // Tahap Perumusan (Order 2)
    currentStageOrder: 2,
    deskripsi: 'Program percepatan alih teknologi dan hilirisasi paten riset unggulan perguruan tinggi menuju industri manufaktur.',
    proposalPrefix: 'Hilirisasi',
    proposals: [
      { judul: 'Scale-Up Produksi Baterai Lithium Ferro Phosphate untuk Kendaraan Listrik', peneliti: 'Prof. Dr. Ir. Danang Hartono', pt: 'Universitas Diponegoro', dana: 1200000000, output: 'PROTOTIPE', tag: 'Energi Terbarukan' },
      { judul: 'Komersialisasi Alat Hemodialisis Portabel Buatan Dalam Negeri', peneliti: 'Dr. dr. Budi Santoso, Sp.PD', pt: 'Universitas Indonesia', dana: 1450000000, output: 'PROTOTIPE', tag: 'Kesehatan & Farmasi' },
      { judul: 'Industrialisasi Bioplastik Berbahan Dasar Limbah Kelapa Sawit (Palm Waste)', peneliti: 'Dr. Eng. Ratna Sari', pt: 'Institut Teknologi Bandung', dana: 950000000, output: 'PATEN', tag: 'Rekayasa Material' },
      { judul: 'Sistem Radar Navigasi Pantai Terintegrasi AIS untuk Kapal Nelayan', peneliti: 'Dr. Ir. Wahyu Wibowo', pt: 'Institut Teknologi Sepuluh Nopember', dana: 1100000000, output: 'PROTOTIPE', tag: 'Maritim & Kelautan' },
      { judul: 'Produksi Massal Enzim Protease Rekombinan untuk Industri Deterjen Ramah Lingkungan', peneliti: 'Prof. Dr. Endang Sulastri', pt: 'Universitas Gadjah Mada', dana: 880000000, output: 'PATEN', tag: 'Bioteknologi' },
      { judul: 'Scale-Up Reaktor Biogas Portable Skala Sentra Peternakan Sapi Rakyat', peneliti: 'Dr. Ir. Gatot Subroto', pt: 'Universitas Brawijaya', dana: 720000000, output: 'PROTOTIPE', tag: 'Energi Terbarukan' },
      { judul: 'Pabrikasi Implan Tulang Titanium Berbasis 3D Metal Printing', peneliti: 'Dr. Eng. Denny Permana', pt: 'Universitas Airlangga', dana: 1300000000, output: 'PROTOTIPE', tag: 'Kesehatan & Farmasi' },
      { judul: 'Hilirisasi Bibit Unggul Kopi Robusta Tahan Hama Penggerek Buah', peneliti: 'Dr. Ir. Anjar Kusuma', pt: 'IPB University', dana: 650000000, output: 'PATEN', tag: 'Pangan & Pertanian' },
      { judul: 'Penerapan Sistem IoT Smart Aquaculture Udang Vaname Skala Industri', peneliti: 'Dr. Fajar Alamsyah, S.Pi.', pt: 'Universitas Hasanuddin', dana: 850000000, output: 'PROTOTIPE', tag: 'Maritim & Kelautan' },
      { judul: 'Komersialisasi Karbon Aktif Berdaya Serap Tinggi dari Tempurung Kelapa', peneliti: 'Dr. Ir. Mulyadi Syahputra', pt: 'Universitas Sumatera Utara', dana: 790000000, output: 'PATEN', tag: 'Rekayasa Material' },
    ]
  },
  {
    name: 'Kolaborasi Riset Internasional ASEAN',
    direktorat: 'DPPM',
    sumberDana: 'DAPL',
    tahunAnggaran: 2026,
    fase: 'BERJALAN', // Tahap 10 (Review PMO) yang TERHAMBAT (Overdue)
    currentStageOrder: 10,
    isOverdueDemo: true,
    deskripsi: 'Konsorsium riset multinasional Asia Tenggara untuk penanganan bencana hidrometeorologi dan keanekaragaman hayati maritim.',
    proposalPrefix: 'ASEAN',
    proposals: [
      { judul: 'ASEAN Early Warning System for Tsunamigenic Earthquake', peneliti: 'Prof. Dr. Ir. Hamzah Latief', pt: 'Institut Teknologi Bandung', dana: 920000000, output: 'PROTOTIPE', tag: 'Maritim & Kelautan' },
      { judul: 'Biodiversity Genomics of Coral Triangle Reefs: Indonesia-Malaysia-Philippines', peneliti: 'Dr. Indira Paramitha', pt: 'Universitas Indonesia', dana: 880000000, output: 'PUBLIKASI_JURNAL', tag: 'Maritim & Kelautan' },
      { judul: 'Cross-Border Carbon Credit Monitoring Using Sentinel Satellite AI', peneliti: 'Dr. Aris Sudibyo', pt: 'Universitas Gadjah Mada', dana: 780000000, output: 'PROTOTIPE', tag: 'Kecerdasan Buatan (AI)' },
      { judul: 'Surveillance of Transboundary Avian Influenza Strains in ASEAN', peneliti: 'Prof. Dr. drh. Ni Ketut Suwiti', pt: 'Universitas Airlangga', dana: 840000000, output: 'PUBLIKASI_JURNAL', tag: 'Kesehatan & Farmasi' },
      { judul: 'Mangrove Ecosystem Restoration Framework for Coastal Resilience', peneliti: 'Dr. Ir. Syamsul Bahri', pt: 'IPB University', dana: 690000000, output: 'PUBLIKASI_JURNAL', tag: 'Maritim & Kelautan' },
      { judul: 'ASEAN Smart Grid Grid-Tie Interconnection Feasibility Study', peneliti: 'Dr. Eng. Eko Adhi', pt: 'Institut Teknologi Sepuluh Nopember', dana: 750000000, output: 'PUBLIKASI_JURNAL', tag: 'Energi Terbarukan' },
      { judul: 'Harmonization of Halal Certification Standards for Marine Products', peneliti: 'Dr. apt. Lutfi Hidayat', pt: 'Universitas Diponegoro', dana: 520000000, output: 'PUBLIKASI_JURNAL', tag: 'Sosial Humaniora & Kebijakan' },
      { judul: 'Volcanic Ash Cloud Dispersion Modeling in Southeast Asia Airways', peneliti: 'Dr. Hendro Baskoro', pt: 'Universitas Brawijaya', dana: 670000000, output: 'PROTOTIPE', tag: 'Kecerdasan Buatan (AI)' },
      { judul: 'Sustainable Peatland Management and Peat Fire Prevention System', peneliti: 'Prof. Dr. Ir. Syahrul Fauzi', pt: 'Universitas Sumatera Utara', dana: 710000000, output: 'PROTOTIPE', tag: 'Pangan & Pertanian' },
      { judul: 'Ocean Acidification Impact on Fishery Communities in Wallacea Region', peneliti: 'Dr. Ir. Zainal Abidin', pt: 'Universitas Hasanuddin', dana: 640000000, output: 'PUBLIKASI_JURNAL', tag: 'Maritim & Kelautan' },
    ]
  },
  {
    name: 'Program Hilirisasi Alat Medis & Farmasi Cerdas',
    direktorat: 'DPPM',
    sumberDana: 'DAPT',
    tahunAnggaran: 2025,
    fase: 'SELESAI', // Selesai 100% (Tahap 15)
    currentStageOrder: 15,
    deskripsi: 'Program penguatan kemandirian alat kesehatan dan obat nasional untuk substitusi impor peralatan medis faskes.',
    proposalPrefix: 'Alkes',
    proposals: [
      { judul: 'Ventilator ICU Cerdas Terintegrasi Telemetri Pasien', peneliti: 'Dr. Syarif Hidayat, M.T.', pt: 'Institut Teknologi Bandung', dana: 1100000000, output: 'PROTOTIPE', tag: 'Kesehatan & Farmasi' },
      { judul: 'Kit Diagnostik Cepat Tuberkulosis Resisten Obat Berbasis CRISPR', peneliti: 'Prof. Dr. dr. Erlina Burhan', pt: 'Universitas Indonesia', dana: 950000000, output: 'PATEN', tag: 'Kesehatan & Farmasi' },
      { judul: 'Sistem AI Skrining Kanker Payudara pada Citra USG Digital', peneliti: 'Dr. Eng. Anto Satriyo', pt: 'Universitas Gadjah Mada', dana: 800000000, output: 'PROTOTIPE', tag: 'Kecerdasan Buatan (AI)' },
      { judul: 'Ekstrak Terstandar Daun Sirsak sebagai Adjuvan Terapi Kanker Usus', peneliti: 'Prof. Dr. apt. Sukardiman', pt: 'Universitas Airlangga', dana: 750000000, output: 'PATEN', tag: 'Kesehatan & Farmasi' },
      { judul: 'Pengembangan Mesin Anestesi Digital Terstandar Kemenkes', peneliti: 'Dr. Ir. Taufik Nur', pt: 'Institut Teknologi Sepuluh Nopember', dana: 1050000000, output: 'PROTOTIPE', tag: 'Kesehatan & Farmasi' },
      { judul: 'Stent Jantung Bioabsorbable Berbasis Magnesium Alloy', peneliti: 'Dr. Eng. Asep Ridwan', pt: 'Universitas Diponegoro', dana: 1200000000, output: 'PROTOTIPE', tag: 'Rekayasa Material' },
      { judul: 'Produksi Glukometer Non-Invasif Berbasis Sensor Spektroskopi Inframerah', peneliti: 'Dr. Ir. Harry Soekardi', pt: 'Universitas Brawijaya', dana: 680000000, output: 'PROTOTIPE', tag: 'Kesehatan & Farmasi' },
      { judul: 'Pengembangan Vaksin Oral Hepatitis B Berbasis Tumbuhan Tropis', peneliti: 'Prof. Dr. Ir. Antonius Suwanto', pt: 'IPB University', dana: 890000000, output: 'PATEN', tag: 'Bioteknologi' },
      { judul: 'Aplikasi AI Triase Pasien Gawat Darurat Skala Nasional', peneliti: 'Dr. dr. Andi Faisal', pt: 'Universitas Hasanuddin', dana: 520000000, output: 'PUBLIKASI_JURNAL', tag: 'Kecerdasan Buatan (AI)' },
      { judul: 'Kapsul Minyak Ikan Sidat Terenkapsulasi Nano untuk Penderita Stroke', peneliti: 'Dr. apt. Maya Sinaga', pt: 'Universitas Sumatera Utara', dana: 620000000, output: 'PATEN', tag: 'Kesehatan & Farmasi' },
    ]
  }
];

// =========================================================================
// HELPER: BUAT FILE DUMMY FISIK DI FOLDER uploads/ (disajikan server di /uploads)
// =========================================================================
const UPLOADS_DIR = path.join(__dirname, 'uploads');

function writeDummyFile(filename) {
  const filePath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(filePath)) {
    const content = `DOKUMEN RESMI DITJEN RISBANG KEMDIKTISAINTEK\nNama Dokumen: ${filename}\nStatus: Dokumen Sah Terverifikasi\nTanggal: ${new Date().toISOString()}`;
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(filePath, content, 'utf8');
  }
}

function createDummyPhysicalFiles() {
  const uploadsDir = UPLOADS_DIR;
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const sampleFiles = [
    'RAB_Program_2026.xlsx',
    'KAK_Juknis_Program_2026.pdf',
    'Catatan_Review_APIP_Itjen.pdf',
    'BAK_Kesepakatan_Ditjen_LPDP.pdf',
    'Review_Juknis_LPDP.pdf',
    'NOL_LPDP_Signed.pdf',
    'SK_Dirjen_Penetapan_Juknis.pdf',
    'Pengumuman_Call_for_Proposal.pdf',
    'Berita_Acara_Review_Substansi.xlsx',
    'Draft_SK_Penerima_Pendanaan.pdf',
    'NOL_Penerima_LPDP.pdf',
    'SK_Dirjen_Penerima_Resmi.pdf',
    'Laporan_Akuntabilitas_Program.pdf',
    'Template_Kontrak_Pendanaan.pdf',
    'Bukti_Transfer_Tahap1_70Persen.pdf',
    'Laporan_Kemajuan_Monev_2026.pdf',
    'BAST_Pencairan_Tahap2_30Persen.pdf',
    'Laporan_Akuntabilitas_Akhir.pdf'
  ];

  for (const filename of sampleFiles) {
    const filePath = path.join(uploadsDir, filename);
    if (!fs.existsSync(filePath)) {
      const content = `DOKUMEN RESMI DITJEN RISBANG KEMDIKTISAINTEK\nNama Dokumen: ${filename}\nStatus: Dokumen Sah Terverifikasi\nTanggal: ${new Date().toISOString()}`;
      fs.writeFileSync(filePath, content, 'utf8');
    }
  }
  console.log('Dummy file dokumen terlampir berhasil dibuat di uploads/.');
}

// =========================================================================
// MAIN SEED FUNCTION
// =========================================================================
async function main() {
  console.log('=== MEMULAI SEEDING DATA DUMMY 5 PROGRAM & 50 PROPOSAL ===');
  createDummyPhysicalFiles();

  // 1. Seed Master Stages
  console.log('1. Seeding Master Stages...');
  for (const s of PROGRAM_STAGES) {
    await prisma.stageMaster.upsert({
      where: { scope_order: { scope: 'PROGRAM', order: s.order } },
      update: { name: s.name, category: s.category },
      create: { order: s.order, name: s.name, category: s.category, scope: 'PROGRAM' },
    });
  }
  for (const s of PROPOSAL_STAGES) {
    await prisma.stageMaster.upsert({
      where: { scope_order: { scope: 'PROPOSAL', order: s.order } },
      update: { name: s.name, category: s.category },
      create: { order: s.order, name: s.name, category: s.category, scope: 'PROPOSAL' },
    });
  }
  for (const s of APBN_PROGRAM_STAGES) {
    await prisma.stageMaster.upsert({
      where: { scope_order: { scope: 'PROGRAM_APBN', order: s.order } },
      update: { name: s.name, category: s.category },
      create: { order: s.order, name: s.name, category: s.category, scope: 'PROGRAM_APBN' },
    });
  }

  // 2. Seed Default Users
  console.log('2. Seeding Users (Supervisor & Updater)...');
  const supervisorPass = await bcrypt.hash('supervisor123', 10);
  const updaterPass = await bcrypt.hash('updater123', 10);
  const dppmPass = await bcrypt.hash('dppm12345678', 10);
  const dhkPass = await bcrypt.hash('dhk123456789', 10);
  const dbtppPass = await bcrypt.hash('dbtpp1234567', 10);

  const supervisor = await prisma.user.upsert({
    where: { email: 'supervisor@gmail.com' },
    update: { passwordHash: supervisorPass, name: 'Admin Supervisor', role: 'SUPERVISOR', isActive: true },
    create: {
      name: 'Admin Supervisor',
      email: 'supervisor@gmail.com',
      passwordHash: supervisorPass,
      role: 'SUPERVISOR',
    },
  });

  const updater = await prisma.user.upsert({
    where: { email: 'updater@gmail.com' },
    update: { passwordHash: updaterPass, name: 'Admin Updater', role: 'UPDATER', isActive: true },
    create: {
      name: 'Admin Updater',
      email: 'updater@gmail.com',
      passwordHash: updaterPass,
      role: 'UPDATER',
    },
  });

const dppm = await prisma.user.upsert({
  where: { email: 'dppm@gmail.com' },
  update: {
    passwordHash: dppmPass,
    name: 'Operator DPPM',
    role: 'OPERATOR',
    operatorDirektorat: 'DPPM',
    isActive: true,
  },
  create: {
    name: 'Operator DPPM',
    email: 'dppm@gmail.com',
    passwordHash: dppmPass,
    role: 'OPERATOR',
    operatorDirektorat: 'DPPM',
  },
});

const dhk = await prisma.user.upsert({
  where: { email: 'dhk@gmail.com' },
  update: {
    passwordHash: dhkPass,
    name: 'Operator DHK',
    role: 'OPERATOR',
    operatorDirektorat: 'DHK',
    isActive: true,
  },
  create: {
    name: 'Operator DHK',
    email: 'dhk@gmail.com',
    passwordHash: dhkPass,
    role: 'OPERATOR',
    operatorDirektorat: 'DHK',
  },
});

const dbtpp = await prisma.user.upsert({
  where: { email: 'dbtpp@gmail.com' },
  update: {
    passwordHash: dbtppPass,
    name: 'Operator DBTPP',
    role: 'OPERATOR',
    operatorDirektorat: 'DBTPP',
  },
  create: {
    name: 'Operator DBTPP',
    email: 'dbtpp@gmail.com',
    passwordHash: dbtppPass,
    role: 'OPERATOR',
    operatorDirektorat: 'DBTPP',
  },
});

  // 3. Seed Master PT
  console.log('3. Seeding Perguruan Tinggi...');
  const ptMap = new Map();
  for (const pt of MASTER_PTS) {
    const createdPT = await prisma.perguruanTinggi.upsert({
      where: { name: pt.name },
      update: pt,
      create: pt,
    });
    ptMap.set(pt.name, createdPT.id);
  }

  // 4. Seed Research Tags
  console.log('4. Seeding Research Tags...');
  const tagMap = new Map();
  for (const tagName of RESEARCH_TAGS) {
    const createdTag = await prisma.researchTag.upsert({
      where: { name: tagName },
      update: {},
      create: { name: tagName },
    });
    tagMap.set(tagName, createdTag.id);
  }

  // 5. Seed 5 Programs & 10 Proposals Each
  console.log('5. Seeding 5 Program & 50 Proposal Kegiatan...');
  const programStagesFromDb = await prisma.stageMaster.findMany({ where: { scope: 'PROGRAM' } });
  const proposalStagesFromDb = await prisma.stageMaster.findMany({ where: { scope: 'PROPOSAL' } });

  const now = new Date();

  for (const progData of DUMMY_PROGRAMS) {
    console.log(` -> Memproses Program: ${progData.name} (${progData.direktorat})`);

    // Cari current stage ID
    const currentStageMaster = programStagesFromDb.find(s => s.order === progData.currentStageOrder) || programStagesFromDb[0];

    // Buat atau Update Program
    let existingProgram = await prisma.program.findFirst({
      where: { name: progData.name }
    });

    if (!existingProgram) {
      existingProgram = await prisma.program.create({
        data: {
          name: progData.name,
          direktorat: progData.direktorat,
          sumberDana: progData.sumberDana,
          tahunAnggaran: progData.tahunAnggaran,
          fase: progData.fase,
          deskripsi: progData.deskripsi || null,
          currentStageId: currentStageMaster.id,
          currentStageEnteredAt: new Date('2026-01-15')
        }
      });
    }

    const programId = existingProgram.id;

    // A. Seed Program Documents (RAB, JUKNIS, KAK)
    const docTypes = ['RAB', 'JUKNIS', 'KAK'];
    for (const docType of docTypes) {
      await prisma.programDocument.upsert({
        where: { programId_type: { programId, type: docType } },
        update: { status: progData.fase === 'PERUMUSAN' ? 'DRAFTING' : 'ACCEPTED' },
        create: {
          programId,
          type: docType,
          status: progData.fase === 'PERUMUSAN' ? 'DRAFTING' : 'ACCEPTED',
          fileUrl: `/uploads/${docType}_${progData.name.replace(/\s+/g, '_')}.pdf`
        }
      });
      writeDummyFile(`${docType}_${progData.name.replace(/\s+/g, '_')}.pdf`);
    }

    // B. Seed Stage Schedules for Program (15 Tahapan)
    for (const stage of PROGRAM_STAGES) {
      const stageMaster = programStagesFromDb.find(s => s.order === stage.order);
      if (!stageMaster) continue;

      let plannedStart = new Date('2026-01-01');
      let plannedEnd = new Date('2026-01-20');
      let actualStart = null;
      let actualEnd = null;

      plannedStart.setDate(plannedStart.getDate() + (stage.order - 1) * 15);
      plannedEnd.setDate(plannedEnd.getDate() + stage.order * 15);

      if (progData.fase === 'SELESAI') {
        actualStart = new Date(plannedStart);
        actualEnd = new Date(plannedEnd);
      } else if (progData.fase === 'PERUMUSAN') {
        if (stage.order < progData.currentStageOrder) {
          actualStart = new Date(plannedStart);
          actualEnd = new Date(plannedEnd);
        } else if (stage.order === progData.currentStageOrder) {
          actualStart = new Date(plannedStart);
          actualEnd = null;
        }
      } else { // BERJALAN
        if (stage.order < progData.currentStageOrder) {
          actualStart = new Date(plannedStart);
          actualEnd = new Date(plannedEnd);
        } else if (stage.order === progData.currentStageOrder) {
          actualStart = new Date(plannedStart);
          if (progData.isOverdueDemo) {
            // Simulasi overdue: deadline kemarin
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 2);
            plannedEnd = yesterday;
          }
          actualEnd = null;
        }
      }

      const schedule = await prisma.programStageSchedule.upsert({
        where: { programId_stageMasterId: { programId, stageMasterId: stageMaster.id } },
        update: { plannedStart, plannedEnd, actualStart, actualEnd },
        create: {
          programId,
          stageMasterId: stageMaster.id,
          plannedStart,
          plannedEnd,
          actualStart,
          actualEnd,
        }
      });

      // Lampirkan dokumen stage jika ada
      if (stage.defaultDoc) {
        await prisma.stageDocument.upsert({
          where: { stageScheduleId: schedule.id },
          update: { fileName: stage.defaultDoc, fileUrl: `/uploads/${stage.defaultDoc}` },
          create: {
            stageScheduleId: schedule.id,
            fileName: stage.defaultDoc,
            fileUrl: `/uploads/${stage.defaultDoc}`
          }
        });
      }
    }

    // C. Seed 10 Proposal per Program
    const propStage16 = proposalStagesFromDb.find(s => s.order === 16) || proposalStagesFromDb[0];
    const propStage17 = proposalStagesFromDb.find(s => s.order === 17) || proposalStagesFromDb[0];
    const propStage20 = proposalStagesFromDb.find(s => s.order === 20) || proposalStagesFromDb[0];

    for (let i = 0; i < progData.proposals.length; i++) {
      const p = progData.proposals[i];
      const ptId = ptMap.get(p.pt) || Array.from(ptMap.values())[0];
      const tagId = tagMap.get(p.tag) || Array.from(tagMap.values())[0];

      let propCurrentStage = propStage16;
      if (progData.fase === 'SELESAI') {
        propCurrentStage = propStage20;
      } else if (progData.fase === 'BERJALAN') {
        propCurrentStage = propStage17;
      }

      // Cari atau buat proposal
      let proposal = await prisma.proposal.findFirst({
        where: { programId, judulRiset: p.judul }
      });

      if (!proposal) {
        proposal = await prisma.proposal.create({
          data: {
            programId,
            perguruanTinggiId: ptId,
            judulRiset: p.judul,
            namaPeneliti: p.peneliti,
            danaDisetujui: p.dana,
            abstrak: `Penelitian strategis ${p.judul} yang dipimpin oleh ${p.peneliti} di ${p.pt}. Riset ini bertujuan menghasilkan ${p.output} yang aplikatif dan memberikan dampak hilirisasi langsung bagi perekonomian nasional.`,
            sourceRowData: {
              fakultas: 'Fakultas Teknik / MIPA',
              nidn: `00${Math.floor(10000000 + Math.random() * 90000000)}`,
              durasi_bulan: 12,
              skema: progData.sumberDana
            },
            currentStageId: propCurrentStage.id,
          }
        });
      }

      // Output Proposal
      await prisma.proposalOutput.deleteMany({ where: { proposalId: proposal.id } });
      await prisma.proposalOutput.create({
        data: {
          proposalId: proposal.id,
          type: p.output,
          description: `Target luaran berupa ${p.output} terdaftar dan teruji.`
        }
      });

      // Tags Proposal
      await prisma.proposalTag.deleteMany({ where: { proposalId: proposal.id } });
      await prisma.proposalTag.create({
        data: {
          proposalId: proposal.id,
          tagId: tagId
        }
      });

      // Pencairan Dana (Tahap 1 70% dan Tahap 2 30%)
      const danaTotal = Number(p.dana);
      const cairTahap1 = danaTotal * 0.7;
      const cairTahap2 = danaTotal * 0.3;

      const isCair1 = progData.fase === 'BERJALAN' || progData.fase === 'SELESAI';
      const isCair2 = progData.fase === 'SELESAI';

      await prisma.pencairan.upsert({
        where: { proposalId_tahap: { proposalId: proposal.id, tahap: 'TAHAP_1' } },
        update: {
          status: isCair1 ? (progData.sumberDana === 'DAPT' ? 'CAIR_KE_PT' : 'CAIR_KE_PENELITI') : 'MENUNGGU_PENCAIRAN',
          tanggalCair: isCair1 ? new Date('2026-03-01') : null
        },
        create: {
          proposalId: proposal.id,
          tahap: 'TAHAP_1',
          jumlah: cairTahap1,
          status: isCair1 ? (progData.sumberDana === 'DAPT' ? 'CAIR_KE_PT' : 'CAIR_KE_PENELITI') : 'MENUNGGU_PENCAIRAN',
          tanggalCair: isCair1 ? new Date('2026-03-01') : null,
          catatan: 'Pencairan 70% Tahap Awal Kontrak'
        }
      });

      await prisma.pencairan.upsert({
        where: { proposalId_tahap: { proposalId: proposal.id, tahap: 'TAHAP_2' } },
        update: {
          status: isCair2 ? (progData.sumberDana === 'DAPT' ? 'CAIR_KE_PT' : 'CAIR_KE_PENELITI') : 'MENUNGGU_PENCAIRAN',
          tanggalCair: isCair2 ? new Date('2026-08-15') : null
        },
        create: {
          proposalId: proposal.id,
          tahap: 'TAHAP_2',
          jumlah: cairTahap2,
          status: isCair2 ? (progData.sumberDana === 'DAPT' ? 'CAIR_KE_PT' : 'CAIR_KE_PENELITI') : 'MENUNGGU_PENCAIRAN',
          tanggalCair: isCair2 ? new Date('2026-08-15') : null,
          catatan: 'Pencairan 30% Setelah Evaluasi Laporan Kemajuan'
        }
      });
    }
  }

  // 6. Risbang Workspace: struktur organisasi, permission, admin PM, keanggotaan demo
  console.log('6. Seeding Risbang Workspace (organisasi & akses)...');
  await seedOrg(prisma);

  console.log('=== SEEDING BERHASIL DISELESAIKAN (5 PROGRAM & 50 PROPOSAL) ===');
}

main()
  .catch((e) => {
    console.error('Error saat seeding:', e);
    // Masih tetap buat dummy files fisik jika db offline
    createDummyPhysicalFiles();
  })
  .finally(async () => {
    await prisma.$disconnect();
  });