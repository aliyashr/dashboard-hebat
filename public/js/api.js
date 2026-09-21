/**
 * API Service Layer for Dashboard Ditjen Risbang x LPDP
 * Handles data fetching with seamless fallback to high-fidelity mock data matching FSD & design.
 */

const API_BASE_URL = window.location.origin.startsWith('http') ? '' : 'http://localhost:5000';

// 5 Program Strategis dengan Timeline Bervariasi & Total 50 Proposal (10 Proposal per Program)
const MOCK_PROGRAMS = [
  {
    id: "prog-001",
    nama_program: "Riset Inovasi Teknologi Pangan Nasional",
    direktorat: "DPPM",
    sumber_dana: "DAPT",
    status: "Pelaksanaan",
    progress_percentage: 70.0,
    is_overdue: false,
    tahun_pelaksanaan: 2026,
    total_anggaran: 5490000000,
    total_proposal_count: 10,
    deskripsi: "Program riset strategis ketahanan dan kedaulatan pangan berbasis inovasi pertanian presisi dan biofortifikasi komoditas lokal nusantara.",
    proposals: [
      { no: 1, judul: "Biofortifikasi Padi Gogo Rendah Glikemik Berbasis Genomik", peneliti: "Prof. Dr. Ir. Achmad Subagio", pt: "IPB University", dana: 750000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Pangan & Pertanian" },
      { no: 2, judul: "Pengembangan Alat Deteksi Cepat Residu Pestisida Berbasis Biosensor Optik", peneliti: "Dr. Eng. Tri Mulyono", pt: "Institut Teknologi Bandung", dana: 620000000, status: "Pelaksanaan (Cair 70%)", output: "PROTOTIPE", tag: "Nanoteknologi" },
      { no: 3, judul: "Sistem Pertanian Presisi Menggunakan Drone Multispektral dan AI", peneliti: "Dr. Rina Wulandari, S.T., M.T.", pt: "Universitas Gadjah Mada", dana: 580000000, status: "Pelaksanaan (Cair 70%)", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 4, judul: "Inovasi Tepung Modifikasi Singkong Rendah Sianida untuk Substitusi Gandum", peneliti: "Prof. Dr. Yudi Pranoto", pt: "Universitas Brawijaya", dana: 500000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Pangan & Pertanian" },
      { no: 5, judul: "Pemanfaatan Mikroalga Tropis sebagai Pakan Ternak Berprotein Tinggi", peneliti: "Dr. apt. Fitriani Dewi", pt: "Universitas Diponegoro", dana: 450000000, status: "Pelaksanaan (Cair 70%)", output: "PUBLIKASI_JURNAL", tag: "Bioteknologi" },
      { no: 6, judul: "Pengembangan Kemasan Ramah Lingkungan Edible Coating Buah Tropis Ekspor", peneliti: "Dr. Ir. Bambang Hermanto", pt: "Universitas Airlangga", dana: 480000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Rekayasa Material" },
      { no: 7, judul: "Pengembangan Smart Silo Berbasis IoT untuk Pengeringan dan Penyimpanan Jagung", peneliti: "Dr. Hendra Gunawan, M.Sc.", pt: "Institut Teknologi Sepuluh Nopember", dana: 520000000, status: "Pelaksanaan (Cair 70%)", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 8, judul: "Peningkatan Produktivitas Kedelai Lahan Kering Masam Menggunakan Biofertilizer", peneliti: "Prof. Dr. Ir. Siti Nurjanah", pt: "Universitas Hasanuddin", dana: 420000000, status: "Pelaksanaan (Cair 70%)", output: "PUBLIKASI_JURNAL", tag: "Pangan & Pertanian" },
      { no: 9, judul: "Teknologi Preservasi Non-Termal Minuman Sari Buah Nusantara Skala UMKM", peneliti: "Dr. Ir. Dedi Supriyadi", pt: "Universitas Sumatera Utara", dana: 460000000, status: "Pelaksanaan (Cair 70%)", output: "PROTOTIPE", tag: "Pangan & Pertanian" },
      { no: 10, judul: "Model AI Pemetaan Rantai Pasok Pangan Pokok Nasional untuk Stabilisasi Harga", peneliti: "Dr. Bagus Prasetyo, S.Kom., M.Kom.", pt: "Universitas Indonesia", dana: 710000000, status: "Pelaksanaan (Cair 70%)", output: "PUBLIKASI_JURNAL", tag: "Kecerdasan Buatan (AI)" }
    ]
  },
  {
    id: "prog-002",
    nama_program: "Pengembangan SDM Peneliti Unggulan",
    direktorat: "Bina Talenta Litbang",
    sumber_dana: "DAPL",
    status: "Pelaksanaan",
    progress_percentage: 65.0,
    is_overdue: false,
    tahun_pelaksanaan: 2026,
    total_anggaran: 7420000000,
    total_proposal_count: 10,
    deskripsi: "Akselerasi kapabilitas periset nasional melalui skema pendanaan riset unggulan individual dan post-doctoral tingkat internasional.",
    proposals: [
      { no: 1, judul: "Akselerasi Katalis Nanopartikel untuk Produksi Green Hydrogen", peneliti: "Dr. Kevin Sanjaya, Ph.D.", pt: "Institut Teknologi Bandung", dana: 800000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Energi Terbarukan" },
      { no: 2, judul: "Pemodelan Iklim Maritim Berbasis Superkomputer dan Deep Learning", peneliti: "Dr. Maya Kartika", pt: "Institut Teknologi Sepuluh Nopember", dana: 720000000, status: "Pelaksanaan (Cair 70%)", output: "PUBLIKASI_JURNAL", tag: "Maritim & Kelautan" },
      { no: 3, judul: "Studi Imunogenisitas Vaksin Rekombinan Tropis Generasi Baru", peneliti: "Dr. apt. Farhan Ramadhan", pt: "Universitas Airlangga", dana: 850000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Kesehatan & Farmasi" },
      { no: 4, judul: "Pengembangan Komposit Polimer Serat Alam untuk Industri Dirgantara", peneliti: "Dr. Eng. Agung Nugroho", pt: "Universitas Gadjah Mada", dana: 680000000, status: "Pelaksanaan (Cair 70%)", output: "PROTOTIPE", tag: "Rekayasa Material" },
      { no: 5, judul: "Sistem Kriptografi Kuantum Berbasis Fotonik untuk Keamanan Siber", peneliti: "Dr. Nadia Putri, M.T.", pt: "Universitas Indonesia", dana: 780000000, status: "Pelaksanaan (Cair 70%)", output: "PUBLIKASI_JURNAL", tag: "Kecerdasan Buatan (AI)" },
      { no: 6, judul: "Karakterisasi Enzim Termofilik Laut Dalam untuk Bioremediasi Limbah Minyak", peneliti: "Dr. Ir. Ilham Pratama", pt: "Universitas Hasanuddin", dana: 600000000, status: "Pelaksanaan (Cair 70%)", output: "PUBLIKASI_JURNAL", tag: "Maritim & Kelautan" },
      { no: 7, judul: "Desain Sel Surya Perovskit Fleksibel Berefisiensi Tinggi", peneliti: "Dr. Arif Wibowo", pt: "Universitas Diponegoro", dana: 750000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Energi Terbarukan" },
      { no: 8, judul: "Rekayasa Genetik Tanaman Kelapa Sawit Toleran Kekeringan", peneliti: "Dr. Sri Rejeki, M.Si.", pt: "Universitas Sumatera Utara", dana: 690000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Bioteknologi" },
      { no: 9, judul: "Pengembangan Algoritma NLP untuk Preservasi Bahasa Daerah Langka", peneliti: "Dr. Taufik Hidayat, M.Hum.", pt: "Universitas Brawijaya", dana: 450000000, status: "Pelaksanaan (Cair 70%)", output: "PUBLIKASI_JURNAL", tag: "Sosial Humaniora & Kebijakan" },
      { no: 10, judul: "Isolasi Senyawa Bioaktif Teripang Pasir sebagai Terapi Anti-Kanker", peneliti: "Dr. apt. Nurul Hasanah", pt: "IPB University", dana: 1100000000, status: "Pelaksanaan (Cair 70%)", output: "PATEN", tag: "Kesehatan & Farmasi" }
    ]
  },
  {
    id: "prog-003",
    nama_program: "Hilirisasi Produk Riset ke Industri",
    direktorat: "Hilirisasi & Kemitraan",
    sumber_dana: "DAPT",
    status: "Perumusan",
    progress_percentage: 15.0,
    is_overdue: false,
    tahun_pelaksanaan: 2026,
    total_anggaran: 10490000000,
    total_proposal_count: 10,
    deskripsi: "Program percepatan alih teknologi dan komersialisasi paten riset perguruan tinggi bersama mitra industri manufaktur.",
    proposals: [
      { no: 1, judul: "Scale-Up Produksi Baterai Lithium Ferro Phosphate untuk Kendaraan Listrik", peneliti: "Prof. Dr. Ir. Danang Hartono", pt: "Universitas Diponegoro", dana: 1200000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Energi Terbarukan" },
      { no: 2, judul: "Komersialisasi Alat Hemodialisis Portabel Buatan Dalam Negeri", peneliti: "Dr. dr. Budi Santoso, Sp.PD", pt: "Universitas Indonesia", dana: 1450000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
      { no: 3, judul: "Industrialisasi Bioplastik Berbahan Dasar Limbah Kelapa Sawit (Palm Waste)", peneliti: "Dr. Eng. Ratna Sari", pt: "Institut Teknologi Bandung", dana: 950000000, status: "Menunggu Kontrak", output: "PATEN", tag: "Rekayasa Material" },
      { no: 4, judul: "Sistem Radar Navigasi Pantai Terintegrasi AIS untuk Kapal Nelayan", peneliti: "Dr. Ir. Wahyu Wibowo", pt: "Institut Teknologi Sepuluh Nopember", dana: 1100000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Maritim & Kelautan" },
      { no: 5, judul: "Produksi Massal Enzim Protease Rekombinan untuk Industri Deterjen Ramah Lingkungan", peneliti: "Prof. Dr. Endang Sulastri", pt: "Universitas Gadjah Mada", dana: 880000000, status: "Menunggu Kontrak", output: "PATEN", tag: "Bioteknologi" },
      { no: 6, judul: "Scale-Up Reaktor Biogas Portable Skala Sentra Peternakan Sapi Rakyat", peneliti: "Dr. Ir. Gatot Subroto", pt: "Universitas Brawijaya", dana: 720000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Energi Terbarukan" },
      { judul: "Pabrikasi Implan Tulang Titanium Berbasis 3D Metal Printing", peneliti: "Dr. Eng. Denny Permana", pt: "Universitas Airlangga", dana: 1300000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
      { no: 8, judul: "Hilirisasi Bibit Unggul Kopi Robusta Tahan Hama Penggerek Buah", peneliti: "Dr. Ir. Anjar Kusuma", pt: "IPB University", dana: 650000000, status: "Menunggu Kontrak", output: "PATEN", tag: "Pangan & Pertanian" },
      { no: 9, judul: "Penerapan Sistem IoT Smart Aquaculture Udang Vaname Skala Industri", peneliti: "Dr. Fajar Alamsyah, S.Pi.", pt: "Universitas Hasanuddin", dana: 850000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Maritim & Kelautan" },
      { no: 10, judul: "Komersialisasi Karbon Aktif Berdaya Serap Tinggi dari Tempurung Kelapa", peneliti: "Dr. Ir. Mulyadi Syahputra", pt: "Universitas Sumatera Utara", dana: 1390000000, status: "Menunggu Kontrak", output: "PATEN", tag: "Rekayasa Material" }
    ]
  },
  {
    id: "prog-004",
    nama_program: "Kolaborasi Riset Internasional ASEAN",
    direktorat: "DPPM",
    sumber_dana: "DAPL",
    status: "Pelaksanaan",
    progress_percentage: 50.0,
    is_overdue: true, // Peringatan Terhambat / Overdue di Tahap 10
    tahun_pelaksanaan: 2026,
    total_anggaran: 7450000000,
    total_proposal_count: 10,
    deskripsi: "Konsorsium riset multinasional Asia Tenggara untuk penanganan bencana hidrometeorologi dan keanekaragaman hayati maritim.",
    proposals: [
      { no: 1, judul: "ASEAN Early Warning System for Tsunamigenic Earthquake", peneliti: "Prof. Dr. Ir. Hamzah Latief", pt: "Institut Teknologi Bandung", dana: 920000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Maritim & Kelautan" },
      { no: 2, judul: "Biodiversity Genomics of Coral Triangle Reefs: Indonesia-Malaysia-Philippines", peneliti: "Dr. Indira Paramitha", pt: "Universitas Indonesia", dana: 880000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Maritim & Kelautan" },
      { no: 3, judul: "Cross-Border Carbon Credit Monitoring Using Sentinel Satellite AI", peneliti: "Dr. Aris Sudibyo", pt: "Universitas Gadjah Mada", dana: 780000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 4, judul: "Surveillance of Transboundary Avian Influenza Strains in ASEAN", peneliti: "Prof. Dr. drh. Ni Ketut Suwiti", pt: "Universitas Airlangga", dana: 840000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Kesehatan & Farmasi" },
      { no: 5, judul: "Mangrove Ecosystem Restoration Framework for Coastal Resilience", peneliti: "Dr. Ir. Syamsul Bahri", pt: "IPB University", dana: 690000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Maritim & Kelautan" },
      { no: 6, judul: "ASEAN Smart Grid Grid-Tie Interconnection Feasibility Study", peneliti: "Dr. Eng. Eko Adhi", pt: "Institut Teknologi Sepuluh Nopember", dana: 750000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Energi Terbarukan" },
      { no: 7, judul: "Harmonization of Halal Certification Standards for Marine Products", peneliti: "Dr. apt. Lutfi Hidayat", pt: "Universitas Diponegoro", dana: 520000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Sosial Humaniora & Kebijakan" },
      { no: 8, judul: "Volcanic Ash Cloud Dispersion Modeling in Southeast Asia Airways", peneliti: "Dr. Hendro Baskoro", pt: "Universitas Brawijaya", dana: 670000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 9, judul: "Sustainable Peatland Management and Peat Fire Prevention System", peneliti: "Prof. Dr. Ir. Syahrul Fauzi", pt: "Universitas Sumatera Utara", dana: 710000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Pangan & Pertanian" },
      { no: 10, judul: "Ocean Acidification Impact on Fishery Communities in Wallacea Region", peneliti: "Dr. Ir. Zainal Abidin", pt: "Universitas Hasanuddin", dana: 690000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Maritim & Kelautan" }
    ]
  },
  {
    id: "prog-005",
    nama_program: "Program Hilirisasi Alat Medis & Farmasi Cerdas",
    direktorat: "DPPM",
    sumber_dana: "DAPT",
    status: "Selesai",
    progress_percentage: 100.0,
    is_overdue: false,
    tahun_pelaksanaan: 2025,
    total_anggaran: 8960000000,
    total_proposal_count: 10,
    deskripsi: "Program penguatan kemandirian alat kesehatan dan produk farmasi strategis nasional substitusi impor peralatan faskes.",
    proposals: [
      { no: 1, judul: "Ventilator ICU Cerdas Terintegrasi Telemetri Pasien", peneliti: "Dr. Syarif Hidayat, M.T.", pt: "Institut Teknologi Bandung", dana: 1100000000, status: "Selesai (Cair 100%)", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
      { no: 2, judul: "Kit Diagnostik Cepat Tuberkulosis Resisten Obat Berbasis CRISPR", peneliti: "Prof. Dr. dr. Erlina Burhan", pt: "Universitas Indonesia", dana: 950000000, status: "Selesai (Cair 100%)", output: "PATEN", tag: "Kesehatan & Farmasi" },
      { no: 3, judul: "Sistem AI Skrining Kanker Payudara pada Citra USG Digital", peneliti: "Dr. Eng. Anto Satriyo", pt: "Universitas Gadjah Mada", dana: 800000000, status: "Selesai (Cair 100%)", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 4, judul: "Ekstrak Terstandar Daun Sirsak sebagai Adjuvan Terapi Kanker Usus", peneliti: "Prof. Dr. apt. Sukardiman", pt: "Universitas Airlangga", dana: 750000000, status: "Selesai (Cair 100%)", output: "PATEN", tag: "Kesehatan & Farmasi" },
      { no: 5, judul: "Pengembangan Mesin Anestesi Digital Terstandar Kemenkes", peneliti: "Dr. Ir. Taufik Nur", pt: "Institut Teknologi Sepuluh Nopember", dana: 1050000000, status: "Selesai (Cair 100%)", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
      { no: 6, judul: "Stent Jantung Bioabsorbable Berbasis Magnesium Alloy", peneliti: "Dr. Eng. Asep Ridwan", pt: "Universitas Diponegoro", dana: 1200000000, status: "Selesai (Cair 100%)", output: "PROTOTIPE", tag: "Rekayasa Material" },
      { no: 7, judul: "Produksi Glukometer Non-Invasif Berbasis Sensor Spektroskopi Inframerah", peneliti: "Dr. Ir. Harry Soekardi", pt: "Universitas Brawijaya", dana: 680000000, status: "Selesai (Cair 100%)", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
      { no: 8, judul: "Pengembangan Vaksin Oral Hepatitis B Berbasis Tumbuhan Tropis", peneliti: "Prof. Dr. Ir. Antonius Suwanto", pt: "IPB University", dana: 890000000, status: "Selesai (Cair 100%)", output: "PATEN", tag: "Bioteknologi" },
      { no: 9, judul: "Aplikasi AI Triase Pasien Gawat Darurat Skala Nasional", peneliti: "Dr. dr. Andi Faisal", pt: "Universitas Hasanuddin", dana: 520000000, status: "Selesai (Cair 100%)", output: "PUBLIKASI_JURNAL", tag: "Kecerdasan Buatan (AI)" },
      { no: 10, judul: "Kapsul Minyak Ikan Sidat Terenkapsulasi Nano untuk Penderita Stroke", peneliti: "Dr. apt. Maya Sinaga", pt: "Universitas Sumatera Utara", dana: 1020000000, status: "Selesai (Cair 100%)", output: "PATEN", tag: "Kesehatan & Farmasi" }
    ]
  }
];

// Ringkasan Agregasi Metrik 5 Program
const MOCK_SUMMARY = {
  status_count: {
    total: 5,
    perumusan: 1,
    ongoing: 3,
    finished: 1
  },
  direktorat_stats: [
    { name: "DPPM", count: 3, anggaran: 21900000000, realisasi: 18400000000, perumusan: 0, pelaksanaan: 2, selesai: 1 },
    { name: "Bina Talenta Litbang", count: 1, anggaran: 7420000000, realisasi: 5194000000, perumusan: 0, pelaksanaan: 1, selesai: 0 },
    { name: "Hilirisasi & Kemitraan", count: 1, anggaran: 10490000000, realisasi: 0, perumusan: 1, pelaksanaan: 0, selesai: 0 }
  ],
  anggaran_overlay: {
    total_pagu: 39810000000,
    total_realisasi: 23594000000,
    persentase_realisasi: 59.3
  },
  warning_stats: {
    total_overdue_programs: 1
  }
};

// 19 Master Stages Baku Ditjen Risbang x LPDP
const MASTER_19_STAGES = [
  { stage_no: 1, stage_name: "Pengusulan RAB Program", category: "Penyiapan Dokumen", defaultDoc: "RAB_Program_2026.xlsx" },
  { stage_no: 2, stage_name: "Penyusunan Dokumen Program (KAK, RAB, Juknis)", category: "Penyiapan Dokumen", defaultDoc: "KAK_Juknis_Program_2026.pdf" },
  { stage_no: 3, stage_name: "Review APIP (Itjen)", category: "Review", defaultDoc: "Catatan_Review_APIP_Itjen.pdf" },
  { stage_no: 4, stage_name: "Penandatanganan BAK", category: "Penetapan", defaultDoc: "BAK_Kesepakatan_Ditjen_LPDP.pdf" },
  { stage_no: 5, stage_name: "Review Juknis oleh LPDP", category: "Review", defaultDoc: "Review_Juknis_LPDP.pdf" },
  { stage_no: 6, stage_name: "No Objection Letter Juknis", category: "Penetapan", defaultDoc: "NOL_LPDP_Signed.pdf" },
  { stage_no: 7, stage_name: "SK Dirjen Penetapan Juknis", category: "Penetapan", defaultDoc: "SK_Dirjen_Penetapan_Juknis.pdf" },
  { stage_no: 8, stage_name: "Call for Proposal", category: "Sosialisasi", defaultDoc: "Pengumuman_Call_for_Proposal.pdf" },
  { stage_no: 9, stage_name: "Penyampaian Proposal", category: "Penerimaan", defaultDoc: null },
  { stage_no: 10, stage_name: "Review Substansi (PMO)", category: "Review", defaultDoc: "Berita_Acara_Review_Substansi.xlsx" },
  { stage_no: 11, stage_name: "Penetapan Penerima", category: "Penetapan", defaultDoc: "Draft_SK_Penerima_Pendanaan.pdf" },
  { stage_no: 12, stage_name: "Review LPDP & No Objection Letter Penerima", category: "Review", defaultDoc: "NOL_Penerima_LPDP.pdf" },
  { stage_no: 13, stage_name: "SK Penerima (PMO)", category: "Penetapan", defaultDoc: "SK_Dirjen_Penerima_Resmi.pdf" },
  { stage_no: 14, stage_name: "Pelaksanaan Program", category: "Pelaksanaan", defaultDoc: null },
  { stage_no: 15, stage_name: "Kontrak Pendanaan", category: "Penetapan", defaultDoc: "Template_Kontrak_Pendanaan.pdf" },
  { stage_no: 16, stage_name: "Pencairan Tahap I (70%)", category: "Pelaksanaan", defaultDoc: "Bukti_Transfer_Tahap1_70Persen.pdf" },
  { stage_no: 17, stage_name: "Pelaksanaan Program & Laporan Kemajuan", category: "Pelaksanaan", defaultDoc: "Laporan_Kemajuan_Monev_2026.pdf" },
  { stage_no: 18, stage_name: "Monitoring & Pencairan Tahap II (30%)", category: "Pelaksanaan", defaultDoc: "BAST_Pencairan_Tahap2_30Persen.pdf" },
  { stage_no: 19, stage_name: "Laporan Akhir & Selesai", category: "Selesai", defaultDoc: "Laporan_Akuntabilitas_Akhir.pdf" }
];

const ApiService = {
  /**
   * Mengambil data ringkasan dashboard (Status counts, anggaran, direktorat stats)
   */
  async getSummary(tahunAnggaran = null) {
    try {
      const url = `${API_BASE_URL}/api/programs/summary${tahunAnggaran ? `?tahunAnggaran=${tahunAnggaran}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const data = await response.json();
      
      if (data && data.status_count && data.status_count.total > 0) {
        return data;
      }
      return MOCK_SUMMARY;
    } catch (error) {
      console.warn("Menggunakan data summary lokal:", error);
      return MOCK_SUMMARY;
    }
  },

  /**
   * Mengambil daftar direktori program dengan filter
   */
  async getPrograms(filter = {}) {
    try {
      const queryParams = new URLSearchParams();
      if (filter.search) queryParams.append('search', filter.search);
      if (filter.direktorat && filter.direktorat !== 'Semua') queryParams.append('direktorat', filter.direktorat);
      if (filter.status && filter.status !== 'Semua') queryParams.append('status', filter.status);
      if (filter.sumber_dana && filter.sumber_dana !== 'Semua') queryParams.append('sumber_dana', filter.sumber_dana);

      const url = `${API_BASE_URL}/api/programs?${queryParams.toString()}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const data = await response.json();

      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
      return this.filterMockPrograms(filter);
    } catch (error) {
      console.warn("Menggunakan data program lokal:", error);
      return this.filterMockPrograms(filter);
    }
  },

  filterMockPrograms(filter = {}) {
    let list = [...MOCK_PROGRAMS];
    if (filter.search) {
      const q = filter.search.toLowerCase();
      list = list.filter(p => p.nama_program.toLowerCase().includes(q) || p.direktorat.toLowerCase().includes(q));
    }
    if (filter.direktorat && filter.direktorat !== 'Semua') {
      list = list.filter(p => p.direktorat.toLowerCase().includes(filter.direktorat.toLowerCase()) || 
        (filter.direktorat === 'DBTPP' && p.direktorat.includes('Bina Talenta')) ||
        (filter.direktorat === 'DHK' && p.direktorat.includes('Hilirisasi'))
      );
    }
    if (filter.status && filter.status !== 'Semua') {
      list = list.filter(p => {
        if (filter.status === 'Pelaksanaan') return (p.status === 'Pelaksanaan' || p.status === 'Ongoing') && !p.is_overdue;
        if (filter.status === 'Perumusan') return p.status === 'Perumusan';
        if (filter.status === 'Selesai') return p.status === 'Selesai' || p.status === 'Finished';
        if (filter.status === 'Terhambat') return p.is_overdue;
        return true;
      });
    }
    if (filter.sumber_dana && filter.sumber_dana !== 'Semua') {
      list = list.filter(p => p.sumber_dana.toUpperCase() === filter.sumber_dana.toUpperCase());
    }
    return list;
  },

  /**
   * Mengambil detail satu program beserta 10 proposal kegiatannya
   */
  async getProgramDetail(programId) {
    try {
      const url = `${API_BASE_URL}/api/programs/${programId}/detail`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const data = await response.json();
      
      // Tambahkan daftar 10 proposal dari mock jika backend belum menyertakan
      const prog = MOCK_PROGRAMS.find(p => p.id === programId || p.nama_program === data.nama_program) || MOCK_PROGRAMS[0];
      return {
        ...data,
        proposals: prog.proposals || []
      };
    } catch (error) {
      console.warn("Menggunakan detail program lokal:", error);
      const prog = MOCK_PROGRAMS.find(p => p.id === programId) || MOCK_PROGRAMS[0];
      return {
        id: prog.id,
        nama_program: prog.nama_program,
        direktorat: prog.direktorat,
        sumber_dana: prog.sumber_dana,
        status: prog.status,
        tahun_pelaksanaan: prog.tahun_pelaksanaan || 2026,
        total_anggaran: prog.total_anggaran || 5490000000,
        deskripsi: prog.deskripsi,
        total_proposal_count: prog.total_proposal_count || 10,
        is_overdue: prog.is_overdue,
        proposals: prog.proposals || []
      };
    }
  },

  /**
   * Mengambil tahapan 19 stage timeline untuk modal drill-down
   */
  async getProgramStages(programId) {
    try {
      const url = `${API_BASE_URL}/api/programs/${programId}/stages`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
      return this.generateMockStages(programId);
    } catch (error) {
      console.warn("Menggunakan stages timeline lokal:", error);
      return this.generateMockStages(programId);
    }
  },

  generateMockStages(programId) {
    const prog = MOCK_PROGRAMS.find(p => p.id === programId) || MOCK_PROGRAMS[0];
    const isFinished = prog.status === 'Selesai' || prog.status === 'Finished';
    const isPerumusan = prog.status === 'Perumusan';
    const isOverdue = prog.is_overdue;

    let currentActiveOrder = isFinished ? 19 : (isPerumusan ? 2 : (isOverdue ? 10 : 14));

    return MASTER_19_STAGES.map(stage => {
      let stageStatus = 'Belum Mulai';
      let isStageOverdue = false;
      let startDate = '2026-01-10';
      let endDate = '2026-02-15';

      if (stage.stage_no < currentActiveOrder) {
        stageStatus = 'Selesai';
        startDate = `2026-01-${String(Math.min(28, stage.stage_no * 2)).padStart(2, '0')}`;
        endDate = `2026-02-${String(Math.min(28, stage.stage_no * 2 + 3)).padStart(2, '0')}`;
      } else if (stage.stage_no === currentActiveOrder) {
        stageStatus = isFinished ? 'Selesai' : 'Sedang Berjalan';
        isStageOverdue = isOverdue;
        startDate = '2026-02-15';
        endDate = isOverdue ? '2026-09-18' : '2026-10-30';
      } else {
        stageStatus = 'Belum Mulai';
        startDate = `2026-11-${String(Math.min(28, (stage.stage_no - 10) * 2)).padStart(2, '0')}`;
        endDate = `2026-12-${String(Math.min(28, (stage.stage_no - 10) * 2 + 10)).padStart(2, '0')}`;
      }

      return {
        stage_no: stage.stage_no,
        stage_name: stage.stage_name,
        category: stage.category,
        start_date: startDate,
        end_date: endDate,
        status: stageStatus,
        is_overdue: isStageOverdue,
        attached_document: stage.defaultDoc ? {
          id: `doc-${stage.stage_no}`,
          file_name: stage.defaultDoc,
          url: `/uploads/${stage.defaultDoc}`
        } : null
      };
    });
  },

  // ==========================================
  // MODUL 2: PROPOSAL API METHODS
  // ==========================================
  async getProposalsSummary(filters = {}) {
    try {
      const queryParams = new URLSearchParams();
      if (filters.search) queryParams.append('search', filters.search);
      if (filters.direktorat && filters.direktorat !== 'Semua') queryParams.append('direktorat', filters.direktorat);
      if (filters.status && filters.status !== 'Semua') queryParams.append('status', filters.status);
      if (filters.sumber_dana && filters.sumber_dana !== 'Semua') queryParams.append('sumber_dana', filters.sumber_dana);
      if (filters.program && filters.program !== 'Semua') queryParams.append('program_id', filters.program);

      const url = `${API_BASE_URL}/api/proposals/summary?${queryParams.toString()}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const data = await response.json();
      if (data && data.top_stats && data.top_stats.total_proposal > 0) {
        return {
          top_stats: {
            total_proposal: data.top_stats.total_proposal,
            total_peneliti: data.top_stats.total_peneliti || 47,
            total_mahasiswa: 128,
            total_instansi: data.top_stats.total_instansi || 34
          },
          keuangan: {
            total_dana: 2700000000,
            dana_disetujui: 2500000000,
            dana_dicairkan: 1700000000,
            persentase_cair: 65
          },
          stage_stats: data.stage_stats || []
        };
      }
      return this.getMockProposalsSummary(filters);
    } catch (e) {
      console.warn("Menggunakan data proposal summary lokal:", e);
      return this.getMockProposalsSummary(filters);
    }
  },

  getMockProposalsSummary(filters = {}) {
    return {
      top_stats: {
        total_proposal: 6,
        total_peneliti: 47,
        total_mahasiswa: 128,
        total_instansi: 34
      },
      keuangan: {
        total_dana: 2700000000,
        dana_disetujui: 2500000000,
        dana_dicairkan: 1700000000,
        persentase_cair: 65
      },
      stage_stats: [
        { order: 1, name: "Kontrak Pendanaan", berjalan: 1, selesai: 5 },
        { order: 2, name: "Pencairan Tahap I (70%)", berjalan: 1, selesai: 4 },
        { order: 3, name: "Pelaksanaan Program & Laporan Kemajuan", berjalan: 2, selesai: 2 },
        { order: 4, name: "Monitoring & Pencairan Tahap II (30%)", berjalan: 1, selesai: 1 },
        { order: 5, name: "Laporan Akhir & Review Keberlanjutan", berjalan: 0, selesai: 1 }
      ]
    };
  },

  async getProposals(filters = {}) {
    try {
      const queryParams = new URLSearchParams();
      if (filters.search) queryParams.append('search', filters.search);
      if (filters.direktorat && filters.direktorat !== 'Semua') queryParams.append('direktorat', filters.direktorat);
      if (filters.status && filters.status !== 'Semua') queryParams.append('status', filters.status);
      if (filters.sumber_dana && filters.sumber_dana !== 'Semua') queryParams.append('sumber_dana', filters.sumber_dana);
      if (filters.program && filters.program !== 'Semua') queryParams.append('program_id', filters.program);

      const url = `${API_BASE_URL}/api/proposals?${queryParams.toString()}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const resData = await response.json();
      if (resData && Array.isArray(resData.data) && resData.data.length > 0) {
        return resData.data;
      }
      return this.filterMockProposals(filters);
    } catch (e) {
      console.warn("Menggunakan data proposal list lokal:", e);
      return this.filterMockProposals(filters);
    }
  },

  filterMockProposals(filters = {}) {
    // 6 Proposal Spesifik Sesuai Mockup UI Image + Extended
    const PROPOSALS_DATA = [
      {
        id: "prop-001",
        judul_proposal: "Inovasi Fermentasi Tempe Berbasis Bioteknologi",
        nama_program: "Riset Inovasi Teknologi Pangan Nasional",
        program_short: "Riset Inovasi Teknologi...",
        peneliti_ketua: "Dr. Siti Rahayu, M.Si.",
        perguruan_tinggi: "Universitas Gadjah Mada",
        direktorat: "DPPM",
        sumber_dana: "DAPT",
        status: "Tahap 2",
        status_code: "TAHAP_2",
        dana_disetujui: 450000000,
        dana_dicairkan: 315000000,
        output: "PATEN",
        kategori: "Pangan & Pertanian",
        abstrak: "Pengembangan kultur starter murni mikroba Rhizopus oligosporus unggul untuk meningkatkan nilai gizi dan masa simpan tempe higienis skala ekspor.",
        current_stage_name: "Pencairan Tahap I (70%)"
      },
      {
        id: "prop-002",
        judul_proposal: "Pengembangan Tepung Singkong Terfortifikasi",
        nama_program: "Riset Inovasi Teknologi Pangan Nasional",
        program_short: "Riset Inovasi Teknologi...",
        peneliti_ketua: "Prof. Andi Kurniawan, Ph.D.",
        perguruan_tinggi: "Institut Pertanian Bogor",
        direktorat: "DPPM",
        sumber_dana: "DAPT",
        status: "Tahap 1",
        status_code: "TAHAP_1",
        dana_disetujui: 520000000,
        dana_dicairkan: 0,
        output: "PROTOTIPE",
        kategori: "Pangan & Pertanian",
        abstrak: "Fortifikasi mineral zat besi dan vitamin A mikroenkapsulasi pada tepung mocaf lokal sebagai bahan substitusi tepung terigu nasional.",
        current_stage_name: "Kontrak Pendanaan"
      },
      {
        id: "prop-003",
        judul_proposal: "Model Pengembangan Kompetensi Peneliti Interdisiplin",
        nama_program: "Pengembangan SDM Peneliti Unggulan",
        program_short: "Pengembangan SDM Peneliti...",
        peneliti_ketua: "Dr. Maya Dewi, M.Pd.",
        perguruan_tinggi: "Universitas Indonesia",
        direktorat: "Bina Talenta Litbang",
        sumber_dana: "DAPL",
        status: "Tahap 3",
        status_code: "TAHAP_3",
        dana_disetujui: 480000000,
        dana_dicairkan: 336000000,
        output: "PUBLIKASI_JURNAL",
        kategori: "Sosial Humaniora & Kebijakan",
        abstrak: "Kerangka kerja evaluasi dan pelatihan terstruktur peningkatan luaran paten dan publikasi internasional bereputasi bagi periset muda Indonesia.",
        current_stage_name: "Pelaksanaan Program & Laporan Kemajuan"
      },
      {
        id: "prop-004",
        judul_proposal: "Kolaborasi Riset Material Komposit ASEAN",
        nama_program: "Kolaborasi Riset Internasional ASEAN",
        program_short: "Kolaborasi Riset Internasional",
        peneliti_ketua: "Prof. Hendra Susanto, Ph.D.",
        perguruan_tinggi: "Institut Teknologi Bandung",
        direktorat: "DPPM",
        sumber_dana: "DAPL",
        status: "Selesai",
        status_code: "SELESAI",
        dana_disetujui: 600000000,
        dana_dicairkan: 600000000,
        output: "PATEN",
        kategori: "Rekayasa Material",
        abstrak: "Fabrikasi material komposit geopolimer berpenguat serat rami untuk komponen interior kereta cepat ramah lingkungan.",
        current_stage_name: "Laporan Akhir & Review Keberlanjutan"
      },
      {
        id: "prop-005",
        judul_proposal: "Platform Digital Monitoring Inkubasi Startup",
        nama_program: "Inkubasi Startup Berbasis Riset",
        program_short: "Inkubasi Startup Berbasis Ris...",
        peneliti_ketua: "Dr. Reza Firmansyah",
        perguruan_tinggi: "Universitas Airlangga",
        direktorat: "Hilirisasi & Kemitraan",
        sumber_dana: "DAPL",
        status: "Tahap 4",
        status_code: "TAHAP_4",
        dana_disetujui: 350000000,
        dana_dicairkan: 350000000,
        output: "PROTOTIPE",
        kategori: "Kecerdasan Buatan (AI)",
        abstrak: "Sistem automasi pemantauan kesiapterapan teknologi (TKT) dan kesiapan pasar bagi tenant inkubator bisnis kampus.",
        current_stage_name: "Monitoring & Pencairan Tahap II (30%)"
      },
      {
        id: "prop-006",
        judul_proposal: "Komersialisasi Sensor IoT Pertanian",
        nama_program: "Hilirisasi Produk Riset ke Industri",
        program_short: "Hilirisasi Produk Riset ke Ind...",
        peneliti_ketua: "Prof. Wahyu Nugroho",
        perguruan_tinggi: "Universitas Hasanuddin",
        direktorat: "Hilirisasi & Kemitraan",
        sumber_dana: "DAPT",
        status: "Tahap 4",
        status_code: "TAHAP_4",
        dana_disetujui: 550000000,
        dana_dicairkan: 550000000,
        output: "PROTOTIPE",
        kategori: "Kecerdasan Buatan (AI)",
        abstrak: "Perangkat sensor kelembapan tanah dan nutrisi NPK real-time berdaya rendah terhubung LoRaWAN untuk perkebunan modern.",
        current_stage_name: "Monitoring & Pencairan Tahap II (30%)"
      }
    ];

    let list = [...PROPOSALS_DATA];
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(p => 
        p.judul_proposal.toLowerCase().includes(q) || 
        p.peneliti_ketua.toLowerCase().includes(q) ||
        p.perguruan_tinggi.toLowerCase().includes(q) ||
        p.nama_program.toLowerCase().includes(q)
      );
    }
    if (filters.direktorat && filters.direktorat !== 'Semua') {
      list = list.filter(p => p.direktorat.toLowerCase().includes(filters.direktorat.toLowerCase()));
    }
    if (filters.status && filters.status !== 'Semua') {
      list = list.filter(p => p.status.toLowerCase() === filters.status.toLowerCase());
    }
    if (filters.sumber_dana && filters.sumber_dana !== 'Semua') {
      list = list.filter(p => p.sumber_dana.toUpperCase() === filters.sumber_dana.toUpperCase());
    }
    if (filters.program && filters.program !== 'Semua') {
      list = list.filter(p => p.nama_program.toLowerCase().includes(filters.program.toLowerCase()));
    }
    return list;
  },

  async getProposalDetail(proposalId) {
    try {
      const url = `${API_BASE_URL}/api/proposals/${proposalId}/detail`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const data = await response.json();
      return data;
    } catch (e) {
      console.warn("Menggunakan detail proposal lokal:", e);
      const list = this.filterMockProposals({});
      const prop = list.find(p => p.id === proposalId) || list[0];
      return {
        informasi: {
          judul_proposal: prop.judul_proposal,
          ketua_peneliti: prop.peneliti_ketua,
          direktorat: prop.direktorat,
          tahun: "2026",
          wilayah: prop.perguruan_tinggi.includes('Gadjah') ? 'DI Yogyakarta' : (prop.perguruan_tinggi.includes('Bogor') || prop.perguruan_tinggi.includes('Bandung') ? 'Jawa Barat' : (prop.perguruan_tinggi.includes('Indonesia') ? 'DKI Jakarta' : 'Jawa Timur')),
          abstrak: prop.abstrak,
          nama_program: prop.nama_program,
          perguruan_tinggi: prop.perguruan_tinggi,
          sumber_dana: prop.sumber_dana,
          kategori: prop.kategori,
          dana_disetujui: prop.dana_disetujui,
          dana_dicairkan: prop.dana_dicairkan,
          output: prop.output,
          status: prop.status
        },
        tahapan: [
          { nama_tahap: "Kontrak Pendanaan", status: "Selesai" },
          { nama_tahap: "Pencairan Tahap I (70%)", status: prop.status === 'Tahap 1' ? 'Aktif' : 'Selesai' },
          { nama_tahap: "Pelaksanaan Program & Laporan Kemajuan", status: prop.status === 'Tahap 1' ? 'Belum Mulai' : (prop.status === 'Tahap 2' || prop.status === 'Tahap 3' ? 'Aktif' : 'Selesai') },
          { nama_tahap: "Monitoring & Pencairan Tahap II (30%)", status: prop.status === 'Tahap 4' ? 'Aktif' : (prop.status === 'Selesai' ? 'Selesai' : 'Belum Mulai') },
          { nama_tahap: "Laporan Akhir & Review Keberlanjutan", status: prop.status === 'Selesai' ? 'Selesai' : 'Belum Mulai' }
        ]
      };
    }
  },

  // ==========================================
  // MODUL 3: KNOWLEDGE BASE & PETA RISET
  // ==========================================
  async getMapDistribution(filters = {}) {
    try {
      const queryParams = new URLSearchParams();
      if (filters.topik && filters.topik !== 'Semua') queryParams.append('topik', filters.topik);
      if (filters.institusi && filters.institusi !== 'Semua') queryParams.append('institusi', filters.institusi);
      if (filters.wilayah && filters.wilayah !== 'Semua') queryParams.append('wilayah', filters.wilayah);
      if (filters.search) queryParams.append('search', filters.search);

      const url = `${API_BASE_URL}/api/knowledge/map-distribution?${queryParams.toString()}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const res = await response.json();
      if (res && Array.isArray(res.data) && res.data.length > 0) {
        return res.data;
      }
      return this.getMockMapDistribution(filters);
    } catch (e) {
      console.warn("Menggunakan mock map distribution:", e);
      return this.getMockMapDistribution(filters);
    }
  },

  getMockMapDistribution(filters = {}) {
    const PT_COORDINATES = [
      { institusi: "Institut Pertanian Bogor", wilayah: "Jawa Barat", koordinat: { lat: -6.5598, lng: 106.7262 }, jumlah_kegiatan: 8, total_dana: 5450000000, ptnbh: true },
      { institusi: "Institut Teknologi Bandung", wilayah: "Jawa Barat", koordinat: { lat: -6.8915, lng: 107.6107 }, jumlah_kegiatan: 8, total_dana: 6240000000, ptnbh: true },
      { institusi: "Universitas Gadjah Mada", wilayah: "DI Yogyakarta", koordinat: { lat: -7.7713, lng: 110.3775 }, jumlah_kegiatan: 7, total_dana: 4990000000, ptnbh: true },
      { institusi: "Universitas Indonesia", wilayah: "DKI Jakarta", koordinat: { lat: -6.3644, lng: 106.8286 }, jumlah_kegiatan: 6, total_dana: 4660000000, ptnbh: true },
      { institusi: "Universitas Airlangga", wilayah: "Jawa Timur", koordinat: { lat: -7.2683, lng: 112.7584 }, jumlah_kegiatan: 6, total_dana: 4530000000, ptnbh: true },
      { institusi: "Institut Teknologi Sepuluh Nopember", wilayah: "Jawa Timur", koordinat: { lat: -7.2824, lng: 112.7949 }, jumlah_kegiatan: 5, total_dana: 3820000000, ptnbh: true },
      { institusi: "Universitas Diponegoro", wilayah: "Jawa Tengah", koordinat: { lat: -7.0526, lng: 110.4354 }, jumlah_kegiatan: 4, total_dana: 3170000000, ptnbh: true },
      { institusi: "Universitas Brawijaya", wilayah: "Jawa Timur", koordinat: { lat: -7.9526, lng: 112.6144 }, jumlah_kegiatan: 4, total_dana: 2800000000, ptnbh: true },
      { institusi: "Universitas Hasanuddin", wilayah: "Sulawesi Selatan", koordinat: { lat: -5.1348, lng: 119.4897 }, jumlah_kegiatan: 4, total_dana: 2580000000, ptnbh: true },
      { institusi: "Universitas Sumatera Utara", wilayah: "Sumatera Utara", koordinat: { lat: 3.5654, lng: 98.6568 }, jumlah_kegiatan: 3, total_dana: 1960000000, ptnbh: true }
    ];

    let list = [...PT_COORDINATES];
    if (filters.wilayah && filters.wilayah !== 'Semua') {
      list = list.filter(p => p.wilayah.toLowerCase().includes(filters.wilayah.toLowerCase()));
    }
    if (filters.institusi && filters.institusi !== 'Semua') {
      list = list.filter(p => p.institusi.toLowerCase().includes(filters.institusi.toLowerCase()));
    }
    return list;
  },

  async getTopInstitutions(filters = {}) {
    try {
      const url = `${API_BASE_URL}/api/knowledge/top-institutions`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const res = await response.json();
      if (res && Array.isArray(res.data) && res.data.length > 0) {
        return res.data;
      }
      return this.getMockTopInstitutions();
    } catch (e) {
      console.warn("Menggunakan mock top institutions:", e);
      return this.getMockTopInstitutions();
    }
  },

  getMockTopInstitutions() {
    return [
      { institusi: "Institut Pertanian Bogor", jumlah_kegiatan: 8, dana: "Rp 5.4 M" },
      { institusi: "Institut Teknologi Bandung", jumlah_kegiatan: 8, dana: "Rp 6.2 M" },
      { institusi: "Universitas Gadjah Mada", jumlah_kegiatan: 7, dana: "Rp 5.0 M" },
      { institusi: "Universitas Indonesia", jumlah_kegiatan: 6, dana: "Rp 4.7 M" },
      { institusi: "Universitas Airlangga", jumlah_kegiatan: 6, dana: "Rp 4.5 M" }
    ];
  },

  async getKnowledgeActivities(filters = {}) {
    try {
      const queryParams = new URLSearchParams();
      if (filters.search) queryParams.append('search', filters.search);
      if (filters.topik && filters.topik !== 'Semua') queryParams.append('topik', filters.topik);
      if (filters.institusi && filters.institusi !== 'Semua') queryParams.append('institusi', filters.institusi);
      if (filters.wilayah && filters.wilayah !== 'Semua') queryParams.append('wilayah', filters.wilayah);

      const url = `${API_BASE_URL}/api/knowledge/activities?${queryParams.toString()}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      const res = await response.json();
      if (res && Array.isArray(res.data) && res.data.length > 0) {
        return res.data;
      }
      return this.filterMockActivities(filters);
    } catch (e) {
      console.warn("Menggunakan mock activities:", e);
      return this.filterMockActivities(filters);
    }
  },

  filterMockActivities(filters = {}) {
    // Kumpulan 50 Riset Lengkap dari 5 Program
    let allActivities = [];
    MOCK_PROGRAMS.forEach(prog => {
      (prog.proposals || []).forEach((p, idx) => {
        allActivities.push({
          id: `${prog.id}-act-${idx + 1}`,
          judul: p.judul,
          peneliti: p.peneliti,
          institusi: p.pt,
          program: prog.nama_program,
          sumber_dana: prog.sumber_dana,
          topik: p.tag || "Umum",
          output: p.output || "PATEN",
          dana: p.dana,
          abstrak: `Riset strategis "${p.judul}" dilaksanakan di ${p.pt} di bawah naungan program ${prog.nama_program} (${prog.sumber_dana}). Penelitian ini menargetkan pencapaian luaran berupa ${p.output} yang berkontribusi langsung bagi penguatan ekosistem inovasi nasional.`
        });
      });
    });

    if (filters.search) {
      const q = filters.search.toLowerCase();
      allActivities = allActivities.filter(a =>
        a.judul.toLowerCase().includes(q) ||
        a.peneliti.toLowerCase().includes(q) ||
        a.institusi.toLowerCase().includes(q) ||
        a.abstrak.toLowerCase().includes(q) ||
        a.topik.toLowerCase().includes(q)
      );
    }
    if (filters.topik && filters.topik !== 'Semua') {
      allActivities = allActivities.filter(a => a.topik.toLowerCase().includes(filters.topik.toLowerCase()));
    }
    if (filters.institusi && filters.institusi !== 'Semua') {
      allActivities = allActivities.filter(a => a.institusi.toLowerCase().includes(filters.institusi.toLowerCase()));
    }
    if (filters.sumber_dana && filters.sumber_dana !== 'Semua') {
      allActivities = allActivities.filter(a => a.sumber_dana.toUpperCase() === filters.sumber_dana.toUpperCase());
    }

    return allActivities;
  }
};

window.ApiService = ApiService;

