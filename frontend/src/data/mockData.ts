export interface ProposalItem {
  no?: number;
  judul: string;
  peneliti: string;
  pt: string;
  dana: number;
  status: string;
  output: 'PATEN' | 'PROTOTIPE' | 'PUBLIKASI_JURNAL' | 'KEBIJAKAN';
  tag: string;
  pencairan_tahap1?: number;
  pencairan_tahap2?: number;
  sk_nomor?: string;
  kontrak_nomor?: string;
  catatan?: string;
}

export interface ProgramStage {
  order: number;
  name: string;
  category: 'Penyiapan Dokumen' | 'Review' | 'Penetapan' | 'Sosialisasi' | 'Penerimaan' | 'Pelaksanaan' | 'Selesai';
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';
  targetDate: string;
  actualDate: string | null;
  documentFile: string | null;
  notes: string;
  isOverdue?: boolean;
}

export interface ProgramItem {
  id: string;
  nama_program: string;
  direktorat: string;
  sumber_dana: string;
  status: 'Perumusan' | 'Pelaksanaan' | 'Selesai';
  progress_percentage: number;
  is_overdue: boolean;
  tahun_pelaksanaan: number;
  total_anggaran: number;
  total_proposal_count: number;
  deskripsi: string;
  current_stage_order: number;
  proposals: ProposalItem[];
  stages?: ProgramStage[];
}

export const MASTER_PROGRAM_STAGES: Omit<ProgramStage, 'status' | 'actualDate' | 'isOverdue'>[] = [
  { order: 1, name: 'Pengusulan RAB Program', category: 'Penyiapan Dokumen', targetDate: '15 Jan 2026', documentFile: 'RAB_Program_2026.xlsx', notes: 'Rencana Anggaran Biaya awal program' },
  { order: 2, name: 'Penyusunan Dokumen Program (KAK, RAB, Juknis)', category: 'Penyiapan Dokumen', targetDate: '28 Jan 2026', documentFile: 'KAK_Juknis_Program_2026.pdf', notes: 'Draft kerangka acuan kerja & petunjuk teknis' },
  { order: 3, name: 'Review APIP (Itjen)', category: 'Review', targetDate: '10 Feb 2026', documentFile: 'Catatan_Review_APIP_Itjen.pdf', notes: 'Pemeriksaan kepatuhan tata kelola anggaran' },
  { order: 4, name: 'Penandatanganan BAK', category: 'Penetapan', targetDate: '18 Feb 2026', documentFile: 'BAK_Kesepakatan_Ditjen_LPDP.pdf', notes: 'Berita Acara Kesepakatan Ditjen & LPDP' },
  { order: 5, name: 'Review Juknis oleh LPDP', category: 'Review', targetDate: '25 Feb 2026', documentFile: 'Review_Juknis_LPDP.pdf', notes: 'Pemeriksaan substansi juknis penyaluran dana' },
  { order: 6, name: 'No Objection Letter Juknis', category: 'Penetapan', targetDate: '02 Mar 2026', documentFile: 'NOL_LPDP_Signed.pdf', notes: 'Surat persetujuan resmi dari LPDP' },
  { order: 7, name: 'SK Dirjen Penetapan Juknis', category: 'Penetapan', targetDate: '08 Mar 2026', documentFile: 'SK_Dirjen_Penetapan_Juknis.pdf', notes: 'Surat Keputusan Direktur Jenderal' },
  { order: 8, name: 'Call for Proposal', category: 'Sosialisasi', targetDate: '15 Mar 2026', documentFile: 'Pengumuman_Call_for_Proposal.pdf', notes: 'Pembukaan pendaftaran proposal riset nasional' },
  { order: 9, name: 'Penyampaian Proposal', category: 'Penerimaan', targetDate: '05 Apr 2026', documentFile: null, notes: 'Batas akhir penerimaan berkas pengusul' },
  { order: 10, name: 'Review Substansi (PMO)', category: 'Review', targetDate: '20 Apr 2026', documentFile: 'Berita_Acara_Review_Substansi.xlsx', notes: 'Penilaian kelayakan ilmiah & komersialisasi' },
  { order: 11, name: 'Penetapan Penerima', category: 'Penetapan', targetDate: '30 Apr 2026', documentFile: 'Draft_SK_Penerima_Pendanaan.pdf', notes: 'Sidang pleno penentuan peraih pendanaan' },
  { order: 12, name: 'Review LPDP & No Objection Letter Penerima', category: 'Review', targetDate: '10 Mei 2026', documentFile: 'NOL_Penerima_LPDP.pdf', notes: 'Verifikasi kelayakan administratif dari LPDP' },
  { order: 13, name: 'SK Penerima (PMO)', category: 'Penetapan', targetDate: '15 Mei 2026', documentFile: 'SK_Dirjen_Penerima_Resmi.pdf', notes: 'Penerbitan SK resmi daftar awardee penelitian' },
  { order: 14, name: 'Pelaksanaan Program', category: 'Pelaksanaan', targetDate: '01 Jun 2026', documentFile: null, notes: 'Monitoring dan eksekusi riset di perguruan tinggi' },
  { order: 15, name: 'Selesai', category: 'Selesai', targetDate: '15 Des 2026', documentFile: 'Laporan_Akuntabilitas_Program.pdf', notes: 'Laporan akhir akuntabilitas & penutupan tahun anggaran' },
];

export const MOCK_PROGRAMS: ProgramItem[] = [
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
    current_stage_order: 14,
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
    current_stage_order: 14,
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
    current_stage_order: 2,
    deskripsi: "Program percepatan alih teknologi dan komersialisasi paten riset perguruan tinggi bersama mitra industri manufaktur.",
    proposals: [
      { no: 1, judul: "Scale-Up Produksi Baterai Lithium Ferro Phosphate untuk Kendaraan Listrik", peneliti: "Prof. Dr. Ir. Danang Hartono", pt: "Universitas Diponegoro", dana: 1200000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Energi Terbarukan" },
      { no: 2, judul: "Komersialisasi Alat Hemodialisis Portabel Buatan Dalam Negeri", peneliti: "Dr. dr. Budi Santoso, Sp.PD", pt: "Universitas Indonesia", dana: 1450000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
      { no: 3, judul: "Industrialisasi Bioplastik Berbahan Dasar Limbah Kelapa Sawit (Palm Waste)", peneliti: "Dr. Eng. Ratna Sari", pt: "Institut Teknologi Bandung", dana: 950000000, status: "Menunggu Kontrak", output: "PATEN", tag: "Rekayasa Material" },
      { no: 4, judul: "Sistem Radar Navigasi Pantai Terintegrasi AIS untuk Kapal Nelayan", peneliti: "Dr. Ir. Wahyu Wibowo", pt: "Institut Teknologi Sepuluh Nopember", dana: 1100000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Maritim & Kelautan" },
      { no: 5, judul: "Produksi Massal Enzim Protease Rekombinan untuk Industri Deterjen Ramah Lingkungan", peneliti: "Prof. Dr. Endang Sulastri", pt: "Universitas Gadjah Mada", dana: 880000000, status: "Menunggu Kontrak", output: "PATEN", tag: "Bioteknologi" },
      { no: 6, judul: "Scale-Up Reaktor Biogas Portable Skala Sentra Peternakan Sapi Rakyat", peneliti: "Dr. Ir. Gatot Subroto", pt: "Universitas Brawijaya", dana: 720000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Energi Terbarukan" },
      { no: 7, judul: "Pabrikasi Implan Tulang Titanium Berbasis 3D Metal Printing", peneliti: "Dr. Eng. Denny Permana", pt: "Universitas Airlangga", dana: 1300000000, status: "Menunggu Kontrak", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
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
    is_overdue: true,
    tahun_pelaksanaan: 2026,
    total_anggaran: 7450000000,
    total_proposal_count: 10,
    current_stage_order: 10,
    deskripsi: "Konsorsium riset multinasional Asia Tenggara untuk penanganan bencana hidrometeorologi dan keanekaragaman hayati maritim.",
    proposals: [
      { no: 1, judul: "ASEAN Early Warning System for Tsunamigenic Earthquake", peneliti: "Prof. Dr. Ir. Hamzah Latief", pt: "Institut Teknologi Bandung", dana: 920000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Maritim & Kelautan" },
      { no: 2, judul: "Biodiversity Genomics of Coral Triangle Reefs: Indonesia-Malaysia-Philippines", peneliti: "Dr. Indira Paramitha", pt: "Universitas Indonesia", dana: 880000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Maritim & Kelautan" },
      { no: 3, judul: "Cross-Border Carbon Credit Monitoring Using Sentinel Satellite AI", peneliti: "Dr. Aris Sudibyo", pt: "Universitas Gadjah Mada", dana: 780000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 4, judul: "Tuberculosis Drug Resistance Mapping Across Southeast Asia", peneliti: "Dr. dr. Melati Indah, Sp.P", pt: "Universitas Airlangga", dana: 840000000, status: "Menunggu Review Substansi", output: "PATEN", tag: "Kesehatan & Farmasi" },
      { no: 5, judul: "Renewable Microgrid Optimization for Archipelagic Remote Islands", peneliti: "Dr. Eng. Fikri Ramadhan", pt: "Institut Teknologi Sepuluh Nopember", dana: 690000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Energi Terbarukan" },
      { no: 6, judul: "Sustainable Mangrove Ecosystem Restoration in Sunda Shelf", peneliti: "Dr. Ir. Hendra Saputra", pt: "IPB University", dana: 590000000, status: "Menunggu Review Substansi", output: "PUBLIKASI_JURNAL", tag: "Maritim & Kelautan" },
      { no: 7, judul: "ASEAN Geo-Economic Policy Framework on Critical Minerals", peneliti: "Prof. Dr. Agus Salim, M.Ec.", pt: "Universitas Diponegoro", dana: 520000000, status: "Menunggu Review Substansi", output: "KEBIJAKAN", tag: "Sosial Humaniora & Kebijakan" },
      { no: 8, judul: "Volcanic Ash Impact Modeling on Aviation Security in Circum-Pacific Belt", peneliti: "Dr. Joko Susilo", pt: "Universitas Brawijaya", dana: 610000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Maritim & Kelautan" },
      { no: 9, judul: "Deep Sea Microbial Enzymes for Industrial Textile Biowaste Treatment", peneliti: "Dr. apt. Fitriah", pt: "Universitas Hasanuddin", dana: 730000000, status: "Menunggu Review Substansi", output: "PATEN", tag: "Bioteknologi" },
      { no: 10, judul: "Smart Coastal Flood Defense Using AI Sensor Buoy Network", peneliti: "Dr. Ir. Tengku Rizal", pt: "Universitas Sumatera Utara", dana: 890000000, status: "Menunggu Review Substansi", output: "PROTOTIPE", tag: "Maritim & Kelautan" }
    ]
  },
  {
    id: "prog-005",
    nama_program: "Riset Unggulan Strategis AI & Semikonduktor Nasional",
    direktorat: "DPPM",
    sumber_dana: "DA",
    status: "Selesai",
    progress_percentage: 100.0,
    is_overdue: false,
    tahun_pelaksanaan: 2026,
    total_anggaran: 12500000000,
    total_proposal_count: 10,
    current_stage_order: 15,
    deskripsi: "Kemandirian teknologi komponen mikroelektronika, chip semikonduktor, dan model bahasa dasar kecerdasan buatan Indonesia.",
    proposals: [
      { no: 1, judul: "Perancangan RISC-V SoC Chip untuk Edge Computing & Smart Metering", peneliti: "Prof. Dr. Ir. Trio Adiono", pt: "Institut Teknologi Bandung", dana: 1800000000, status: "Selesai", output: "PATEN", tag: "Kecerdasan Buatan (AI)" },
      { no: 2, judul: "Large Language Model Bahasa Daerah Nusantara dengan 70B Parameter", peneliti: "Dr. Ir. Hendra Prasetya, M.Sc.", pt: "Universitas Indonesia", dana: 1650000000, status: "Selesai", output: "PUBLIKASI_JURNAL", tag: "Kecerdasan Buatan (AI)" },
      { no: 3, judul: "Fabrikasi Sensor GaN (Gallium Nitride) untuk Deteksi Gas Beracun Industri", peneliti: "Dr. Eng. Eko Suhartono", pt: "Universitas Gadjah Mada", dana: 1300000000, status: "Selesai", output: "PATEN", tag: "Rekayasa Material" },
      { no: 4, judul: "AI Autonomous Surface Vehicle untuk Pemetaan Batimetri Selat Malaka", peneliti: "Dr. Ir. Surya Darma", pt: "Institut Teknologi Sepuluh Nopember", dana: 1400000000, status: "Selesai", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 5, judul: "Sistem Rekam Medis Pintar Multimodal AI Terintegrasi SATUSEHAT", peneliti: "Dr. dr. Anita Rahmawati, Sp.Rad.", pt: "Universitas Airlangga", dana: 1100000000, status: "Selesai", output: "PROTOTIPE", tag: "Kesehatan & Farmasi" },
      { no: 6, judul: "Material Substrat Keramik Piezoelektrik untuk Transduser Ultrasonik Medis", peneliti: "Dr. Arif Budiman", pt: "Universitas Diponegoro", dana: 950000000, status: "Selesai", output: "PATEN", tag: "Rekayasa Material" },
      { no: 7, judul: "AI Computer Vision untuk Klasifikasi Kualitas Kopi Specialty Ekspor Otomatis", peneliti: "Dr. Ir. Ahmad Faozan", pt: "Universitas Brawijaya", dana: 880000000, status: "Selesai", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 8, judul: "Sistem AI Deteksi Dini Kebakaran Hutan Berbasis Citra Satelit LAPAN & IoT", peneliti: "Dr. Nurul Ikhsan, S.Si., M.Si.", pt: "IPB University", dana: 1150000000, status: "Selesai", output: "PROTOTIPE", tag: "Kecerdasan Buatan (AI)" },
      { no: 9, judul: "Model AI Prediksi Panen Jagung Berbasis Variabel Cuaca & Citra Drone", peneliti: "Dr. Muhammad Yusran", pt: "Universitas Hasanuddin", dana: 920000000, status: "Selesai", output: "PUBLIKASI_JURNAL", tag: "Kecerdasan Buatan (AI)" },
      { no: 10, judul: "Sistem Cerdas Pengendali Turbin Angin Lepas Pantai Berbasis AI Neuro-Fuzzy", peneliti: "Dr. Faisal Basri, S.T., M.T.", pt: "Universitas Sumatera Utara", dana: 1350000000, status: "Selesai", output: "PROTOTIPE", tag: "Energi Terbarukan" }
    ]
  }
];

export function getProgramStages(currentOrder: number, isOverdue: boolean): ProgramStage[] {
  return MASTER_PROGRAM_STAGES.map((s) => {
    let status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' = 'PENDING';
    let actualDate: string | null = null;
    let overdueFlag = false;

    if (s.order < currentOrder) {
      status = 'COMPLETED';
      actualDate = s.targetDate;
    } else if (s.order === currentOrder) {
      status = 'IN_PROGRESS';
      actualDate = null;
      if (isOverdue) overdueFlag = true;
    }

    return {
      ...s,
      status,
      actualDate,
      isOverdue: overdueFlag,
    };
  });
}
