export interface ProposalItem {
  no?: number;
  judul: string;
  peneliti: string;
  pt: string;
  dana: number;
  status: string;
  output: 'PATEN' | 'PROTOTIPE' | 'PUBLIKASI_JURNAL' | 'KEBIJAKAN';
  tag: string;
  ringkasan: string;
  target_luaran_detail?: string;
  tim_peneliti?: string[];
  jumlah_mahasiswa?: number;
  mitra_industri?: string;
  lokasi_riset?: string;
  pencairan_tahap1?: number;
  pencairan_tahap2?: number;
  sk_nomor?: string;
  kontrak_nomor?: string;
}

export interface ProgramStage {
  id?: string;
  order: number;
  name: string;
  category: 'Penyiapan Dokumen' | 'Review' | 'Penetapan' | 'Sosialisasi' | 'Penerimaan' | 'Pelaksanaan' | 'Selesai';
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';
  targetDate: string;
  actualDate: string | null;
  documentFile: string | null;
  documentUrl?: string | null;
  documentUploadedAt?: string | null;
  documentSize?: string | null;
  documentVerified?: boolean;
  notes: string;
  isOverdue?: boolean;
  isCustom?: boolean;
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
  { order: 1, name: 'Pengusulan RAB Program', category: 'Penyiapan Dokumen', targetDate: '2026-01-15', documentFile: 'RAB_Program_2026.xlsx', notes: 'Rencana Anggaran Biaya awal program' },
  { order: 2, name: 'Penyusunan Dokumen Program (KAK, RAB, Juknis)', category: 'Penyiapan Dokumen', targetDate: '2026-01-28', documentFile: 'KAK_Juknis_Program_2026.pdf', notes: 'Draft kerangka acuan kerja & petunjuk teknis' },
  { order: 3, name: 'Review APIP (Itjen)', category: 'Review', targetDate: '2026-02-10', documentFile: 'Catatan_Review_APIP_Itjen.pdf', notes: 'Pemeriksaan kepatuhan tata kelola anggaran' },
  { order: 4, name: 'Penandatanganan BAK', category: 'Penetapan', targetDate: '2026-02-18', documentFile: 'BAK_Kesepakatan_Ditjen_LPDP.pdf', notes: 'Berita Acara Kesepakatan Ditjen & LPDP' },
  { order: 5, name: 'Review Juknis oleh LPDP', category: 'Review', targetDate: '2026-02-25', documentFile: 'Review_Juknis_LPDP.pdf', notes: 'Pemeriksaan substansi juknis penyaluran dana' },
  { order: 6, name: 'No Objection Letter Juknis', category: 'Penetapan', targetDate: '2026-03-02', documentFile: 'NOL_LPDP_Signed.pdf', notes: 'Surat persetujuan resmi dari LPDP' },
  { order: 7, name: 'SK Dirjen Penetapan Juknis', category: 'Penetapan', targetDate: '2026-03-08', documentFile: 'SK_Dirjen_Penetapan_Juknis.pdf', notes: 'Surat Keputusan Direktur Jenderal' },
  { order: 8, name: 'Call for Proposal', category: 'Sosialisasi', targetDate: '2026-03-15', documentFile: 'Pengumuman_Call_for_Proposal.pdf', notes: 'Pembukaan pendaftaran proposal riset nasional' },
  { order: 9, name: 'Penyampaian Proposal', category: 'Penerimaan', targetDate: '2026-04-05', documentFile: null, notes: 'Batas akhir penerimaan berkas pengusul' },
  { order: 10, name: 'Review Substansi (PMO)', category: 'Review', targetDate: '2026-04-20', documentFile: 'Berita_Acara_Review_Substansi.xlsx', notes: 'Penilaian kelayakan ilmiah & komersialisasi' },
  { order: 11, name: 'Penetapan Penerima', category: 'Penetapan', targetDate: '2026-04-30', documentFile: 'Draft_SK_Penerima_Pendanaan.pdf', notes: 'Sidang pleno penentuan peraih pendanaan' },
  { order: 12, name: 'Review LPDP & No Objection Letter Penerima', category: 'Review', targetDate: '2026-05-10', documentFile: 'NOL_Penerima_LPDP.pdf', notes: 'Verifikasi kelayakan administratif dari LPDP' },
  { order: 13, name: 'SK Penerima (PMO)', category: 'Penetapan', targetDate: '2026-05-15', documentFile: 'SK_Dirjen_Penerima_Resmi.pdf', notes: 'Penerbitan SK resmi daftar awardee penelitian' },
  { order: 14, name: 'Pelaksanaan Program', category: 'Pelaksanaan', targetDate: '2026-10-01', documentFile: null, notes: 'Monitoring dan eksekusi riset di perguruan tinggi' },
  { order: 15, name: 'Selesai', category: 'Selesai', targetDate: '2026-12-15', documentFile: 'Laporan_Akuntabilitas_Program.pdf', notes: 'Laporan akhir akuntabilitas & penutupan tahun anggaran' },
];

export function formatIndoDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  try {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const y = parts[0];
    const m = parseInt(parts[1], 10);
    const d = parseInt(parts[2], 10);
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    if (m >= 1 && m <= 12) {
      return `${d} ${months[m - 1]} ${y}`;
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

export function reorderStages(stages: ProgramStage[]): ProgramStage[] {
  return stages.map((stg, idx) => ({
    ...stg,
    order: idx + 1,
  }));
}

export function generateProgramStages(
  targetYear: number = 2026,
  customTargetDates?: { [order: number]: string }
): ProgramStage[] {
  return MASTER_PROGRAM_STAGES.map((s) => {
    let target = s.targetDate;
    if (targetYear !== 2026) {
      target = target.replace('2026', String(targetYear));
    }
    if (customTargetDates && customTargetDates[s.order]) {
      target = customTargetDates[s.order];
    }
    return {
      ...s,
      targetDate: target,
      actualDate: null,
      status: s.order === 1 ? 'IN_PROGRESS' : 'PENDING',
      isOverdue: false,
      isCustom: false,
    };
  });
}

export function recalculateProgramState(
  stages: ProgramStage[],
  todayStr: string = '2026-09-22'
): {
  stages: ProgramStage[];
  is_overdue: boolean;
  current_stage_order: number;
  progress_percentage: number;
  status: 'Perumusan' | 'Pelaksanaan' | 'Selesai';
} {
  let hasOverdue = false;
  let completedCount = 0;
  const totalStages = stages.length;
  let firstUncompletedOrder = totalStages > 0 ? stages[totalStages - 1].order : 1;
  let foundFirstUncompleted = false;

  const evaluatedStages = stages.map((stg) => {
    let stageStatus: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' = stg.status;
    let stageOverdue = false;

    if (stg.actualDate) {
      stageStatus = 'COMPLETED';
      completedCount++;
      // Jika diisi sesudah target rancangan -> terlambat
      if (stg.actualDate > stg.targetDate) {
        stageOverdue = true;
      }
    } else {
      if (!foundFirstUncompleted) {
        stageStatus = 'IN_PROGRESS';
        firstUncompletedOrder = stg.order;
        foundFirstUncompleted = true;
      } else {
        stageStatus = 'PENDING';
      }

      // Overdue otomatis jika hari ini telah melewati target rancangan dan belum ada tanggal realisasi
      if (todayStr > stg.targetDate) {
        stageOverdue = true;
        hasOverdue = true;
      }
    }

    return {
      ...stg,
      status: stageStatus,
      isOverdue: stageOverdue,
    };
  });

  const allCompleted = totalStages > 0 && completedCount === totalStages;
  const currentOrder = allCompleted ? (stages[totalStages - 1]?.order || totalStages) : firstUncompletedOrder;
  const progressPercentage = totalStages > 0 ? Math.min(100, Math.round((completedCount / totalStages) * 100)) : 0;

  let status: 'Perumusan' | 'Pelaksanaan' | 'Selesai' = 'Pelaksanaan';
  if (allCompleted) {
    status = 'Selesai';
  } else if (currentOrder <= Math.max(1, Math.floor(totalStages / 2))) {
    status = 'Perumusan';
  } else {
    status = 'Pelaksanaan';
  }

  return {
    stages: evaluatedStages,
    is_overdue: hasOverdue,
    current_stage_order: currentOrder,
    progress_percentage: progressPercentage,
    status,
  };
}

export function buildMockProgramStages(
  completedUpToOrder: number,
  isOverdueCurrent: boolean = false,
  year: number = 2026
): ProgramStage[] {
  return MASTER_PROGRAM_STAGES.map((s) => {
    const target = s.targetDate.replace('2026', String(year));
    let actualDate: string | null = null;
    let status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' = 'PENDING';
    let isOverdue = false;

    if (s.order <= completedUpToOrder) {
      status = 'COMPLETED';
      actualDate = target; // Selesai tepat waktu sesuai rancangan
    } else if (s.order === completedUpToOrder + 1) {
      status = 'IN_PROGRESS';
      actualDate = null;
      if (isOverdueCurrent) {
        isOverdue = true;
      }
    } else {
      status = 'PENDING';
      actualDate = null;
    }

    return {
      ...s,
      targetDate: target,
      actualDate,
      status,
      isOverdue,
    };
  });
}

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
    stages: buildMockProgramStages(13, false, 2026),
    proposals: [
      {
        no: 1,
        judul: "Biofortifikasi Padi Gogo Rendah Glikemik Berbasis Genomik",
        peneliti: "Prof. Dr. Ir. Achmad Subagio",
        pt: "IPB University",
        dana: 750000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Pangan & Pertanian",
        ringkasan: "Penelitian ini mengembangkan galur padi gogo varietas lokal unggul dengan indeks glikemik rendah (<55) dan kandungan zinc tinggi melalui pemuliaan genomik molekuler untuk mencegah stunting dan diabetes.",
        target_luaran_detail: "Paten Terdaftar DJKI & 2 Varietas Galur Harapan Padi Gogo",
        tim_peneliti: ["Dr. Ir. Suwarno, M.Si.", "Dr. apt. Maya Indrawati", "Dr. Budi Setiawan, M.Sc."],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Sang Hyang Seri (Persero)",
        lokasi_riset: "Pusat Riset Bioteknologi Tropika IPB, Bogor"
      },
      {
        no: 2,
        judul: "Pengembangan Alat Deteksi Cepat Residu Pestisida Berbasis Biosensor Optik",
        peneliti: "Dr. Eng. Tri Mulyono",
        pt: "Institut Teknologi Bandung",
        dana: 620000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PROTOTIPE",
        tag: "Nanoteknologi",
        ringkasan: "Mengembangkan prototipe instrumen portabel berbasis Surface Plasmon Resonance (SPR) dan nanolapis emas untuk mendeteksi residu pestisida organofosfat pada sayuran segar dalam waktu kurang dari 3 menit.",
        target_luaran_detail: "Prototipe Teruji TRL 7 (Handheld Scanner siap sertifikasi)",
        tim_peneliti: ["Dr. Muhammad Ihsan, S.T., M.T.", "Dr. apt. Rian Pratama"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Labda Inovasi Pertanian",
        lokasi_riset: "Lab Rekayasa Sensor Nano ITB, Bandung"
      },
      {
        no: 3,
        judul: "Sistem Pertanian Presisi Menggunakan Drone Multispektral dan AI",
        peneliti: "Dr. Rina Wulandari, S.T., M.T.",
        pt: "Universitas Gadjah Mada",
        dana: 580000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PROTOTIPE",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Integrasi sensor multispektral UAV dan model deep learning Convolutional Neural Network untuk pemetaan hara tanah N-P-K, deteksi penyakit tanaman padi, dan penyemprotan pupuk presisi otomatis.",
        target_luaran_detail: "Prototipe Drone Smart Sprayer & Software Cloud Agro-AI (TRL 6)",
        tim_peneliti: ["Dr. Eng. Heri Prasetyo", "Dr. Ir. Triyono, M.P."],
        jumlah_mahasiswa: 5,
        mitra_industri: "PT Inovasi Tani Nusantara",
        lokasi_riset: "Agro Technology Park UGM, Sleman"
      },
      {
        no: 4,
        judul: "Inovasi Tepung Modifikasi Singkong Rendah Sianida untuk Substitusi Gandum",
        peneliti: "Prof. Dr. Yudi Pranoto",
        pt: "Universitas Brawijaya",
        dana: 500000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Pangan & Pertanian",
        ringkasan: "Teknologi modifikasi enzimatis dan fermentasi mikroorganisme lokal untuk memproduksi tepung singkong berprotein tinggi dengan sifat elastisitas menyerupai gluten untuk substitusi terigu hingga 60%.",
        target_luaran_detail: "Paten Proses Fermentasi Singkong & Sertifikasi Halal/BPOM",
        tim_peneliti: ["Dr. Ir. Sri Kumalaningsih", "Dr. Aji Sutrisno"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Koperasi Produsen Tepung Nusantara Malang",
        lokasi_riset: "Lab Teknologi Pangan UB, Malang"
      },
      {
        no: 5,
        judul: "Pemanfaatan Mikroalga Tropis sebagai Pakan Ternak Berprotein Tinggi",
        peneliti: "Dr. apt. Fitriani Dewi",
        pt: "Universitas Diponegoro",
        dana: 450000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PUBLIKASI_JURNAL",
        tag: "Bioteknologi",
        ringkasan: "Kultivasi Spirulina dan Chlorella air tawar skala fotobioreaktor terbuka untuk menghasilkan biomassa kaya asam amino esensial dan antioksidan guna meningkatkan imunitas unggas broiler komersial.",
        target_luaran_detail: "2 Artikel Jurnal Internasional Terindeks Scopus Q1",
        tim_peneliti: ["Prof. Dr. Ir. Hadiyanto, M.Sc.", "Dr. Slamet Widodo"],
        jumlah_mahasiswa: 2,
        mitra_industri: "PT Charoen Pokphand Indonesia",
        lokasi_riset: "Center of Biomass & Algae Research Undip, Semarang"
      },
      {
        no: 6,
        judul: "Pengembangan Kemasan Ramah Lingkungan Edible Coating Buah Tropis Ekspor",
        peneliti: "Dr. Ir. Bambang Hermanto",
        pt: "Universitas Airlangga",
        dana: 480000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Rekayasa Material",
        ringkasan: "Formulasi pelapis ramah lingkungan berbasis kitosan limbah kulit udang dan ekstrak minyak atsiri serai wangi untuk memperpanjang masa simpan buah mangga dan manggis ekspor hingga 35 hari.",
        target_luaran_detail: "Paten Komposisi Edible Coating Nanokitosan",
        tim_peneliti: ["Dr. Mochammad Amin Alamsjah", "Dr. apt. Pratiwi Trisunu"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Bumi Nusantara Hortikultura",
        lokasi_riset: "Lab Nanomaterial Fakultas Perikanan Unair, Surabaya"
      },
      {
        no: 7,
        judul: "Pengembangan Smart Silo Berbasis IoT untuk Pengeringan dan Penyimpanan Jagung",
        peneliti: "Dr. Hendra Gunawan, M.Sc.",
        pt: "Institut Teknologi Sepuluh Nopember",
        dana: 520000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PROTOTIPE",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Rancang bangun silo mini cerdas berkapasitas 5 ton dengan sensor kelembaban, temperatur, dan gas CO2 otomatis serta pemanas pompa kalor hemat energi untuk mencegah kontaminasi aflatoksin.",
        target_luaran_detail: "Prototipe Smart Silo IoT TRL 7 Siap Pasang di Sentra Jagung",
        tim_peneliti: ["Dr. Ir. Rusdhianto Effendie", "Dr. Eng. Trihono"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Gabungan Kelompok Tani Jagung Jawa Timur",
        lokasi_riset: "Pusat Unggulan Iptek Mekatronika ITS, Surabaya"
      },
      {
        no: 8,
        judul: "Peningkatan Produktivitas Kedelai Lahan Kering Masam Menggunakan Biofertilizer",
        peneliti: "Prof. Dr. Ir. Siti Nurjanah",
        pt: "Universitas Hasanuddin",
        dana: 420000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PUBLIKASI_JURNAL",
        tag: "Pangan & Pertanian",
        ringkasan: "Isolasi dan formulasi konsorsium bakteri penambat nitrogen (Rhizobium) dan pelarut fosfat toleran asam untuk meningkatkan hasil panen kedelai varietas Anjasmoro di lahan kering marjinal.",
        target_luaran_detail: "1 Publikasi Scopus Q1 & 1 Formula Konsorsium Pupuk Hayati",
        tim_peneliti: ["Dr. Ir. Elkawakib Syam'un", "Dr. Muhammad Jayadi"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Dinas Pertanian Tanaman Pangan Sulawesi Selatan",
        lokasi_riset: "Lab Kesuburan Tanah Unhas, Makassar"
      },
      {
        no: 9,
        judul: "Teknologi Preservasi Non-Termal Minuman Sari Buah Nusantara Skala UMKM",
        peneliti: "Dr. Ir. Dedi Supriyadi",
        pt: "Universitas Sumatera Utara",
        dana: 460000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PROTOTIPE",
        tag: "Pangan & Pertanian",
        ringkasan: "Rancang bangun mesin pasteurisasi non-termal Pulsed Electric Field (PEF) kontinu berdaya rendah untuk memperpanjang daya simpan sari buah markisa dan jeruk tanpa merusak kandungan vitamin C.",
        target_luaran_detail: "Prototipe Mesin PEF Portable TRL 6 untuk UMKM Olahan Buah",
        tim_peneliti: ["Dr. Ir. Elisa Julianti", "Dr. Eng. Rahmad Hidayat"],
        jumlah_mahasiswa: 2,
        mitra_industri: "Asosiasi UMKM Olahan Buah Berastagi",
        lokasi_riset: "Lab Rekayasa Proses Hasil Pertanian USU, Medan"
      },
      {
        no: 10,
        judul: "Model AI Pemetaan Rantai Pasok Pangan Pokok Nasional untuk Stabilisasi Harga",
        peneliti: "Dr. Bagus Prasetyo, S.Kom., M.Kom.",
        pt: "Universitas Indonesia",
        dana: 710000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PUBLIKASI_JURNAL",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Pengembangan sistem predictive analytics berbasis Big Data lalu lintas komoditas beras, cabai, dan bawang untuk memprediksi lonjakan inflasi pangan dan rekomendasi distribusi antardaerah.",
        target_luaran_detail: "2 Publikasi IEEE Access & Dashboard Early Warning System Pangan",
        tim_peneliti: ["Prof. Dr. Petrus Mursanto", "Dr. Ir. Harry Suharitno"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Badan Pangan Nasional (BAPANAS)",
        lokasi_riset: "Fakultas Ilmu Komputer UI, Depok"
      }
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
    stages: buildMockProgramStages(13, false, 2026),
    proposals: [
      {
        no: 1,
        judul: "Akselerasi Katalis Nanopartikel untuk Produksi Green Hydrogen",
        peneliti: "Dr. Kevin Sanjaya, Ph.D.",
        pt: "Institut Teknologi Bandung",
        dana: 800000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Energi Terbarukan",
        ringkasan: "Sintesis katalis bifungsional paduan nikel-kobalt berbasis grafena untuk elektrokatalisis pemecahan molekul air laut secara efisien tanpa memerlukan desalinisasi awal.",
        target_luaran_detail: "Paten Terdaftar & Prototipe Sel Elektroliser 1 kW",
        tim_peneliti: ["Dr. Eng. Yanuardi", "Dr. apt. Fitra"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Pertamina Power Indonesia",
        lokasi_riset: "Pusat Riset Energi Baru Terbarukan ITB, Bandung"
      },
      {
        no: 2,
        judul: "Pemodelan Iklim Maritim Berbasis Superkomputer dan Deep Learning",
        peneliti: "Dr. Maya Kartika",
        pt: "Institut Teknologi Sepuluh Nopember",
        dana: 720000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PUBLIKASI_JURNAL",
        tag: "Maritim & Kelautan",
        ringkasan: "Simulasi dinamika laut-atmosfer Samudera Hindia untuk memprediksi anomali Indian Ocean Dipole (IOD) dan El Niño secara spasial tinggi menggunakan jaringan saraf tiruan Physics-Informed (PINN).",
        target_luaran_detail: "2 Publikasi Q1 Nature Climate Change / JGR Oceans",
        tim_peneliti: ["Prof. Dr. Ketut Buda Artana", "Dr. Dedi Budi"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Badan Meteorologi Klimatologi dan Geofisika (BMKG)",
        lokasi_riset: "Laboratorium Oseanografi Komputasi ITS, Surabaya"
      },
      {
        no: 3,
        judul: "Studi Imunogenisitas Vaksin Rekombinan Tropis Generasi Baru",
        peneliti: "Dr. apt. Farhan Ramadhan",
        pt: "Universitas Airlangga",
        dana: 850000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Kesehatan & Farmasi",
        ringkasan: "Pengembangan platform vaksin subunit rekombinan berbasis protein virus Dengue tetravalen dengan adjuvant nanopartikel lipid untuk perlindungan menyeluruh terhadap 4 serotipe DBD.",
        target_luaran_detail: "Paten Vaksin Subunit Rekombinan DBD & Data Uji Pre-Klinis",
        tim_peneliti: ["Prof. Dr. Ni Nyoman Tri Puspaningsih", "Dr. dr. Aryati, Sp.PK"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Bio Farma (Persero)",
        lokasi_riset: "Institute of Tropical Disease (ITD) Unair, Surabaya"
      },
      {
        no: 4,
        judul: "Pengembangan Komposit Polimer Serat Alam untuk Industri Dirgantara",
        peneliti: "Dr. Eng. Agung Nugroho",
        pt: "Universitas Gadjah Mada",
        dana: 680000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PROTOTIPE",
        tag: "Rekayasa Material",
        ringkasan: "Pemanfaatan serat rami dan serat nanaselulosa bambu terinfiltrasi resin epoksi bio-based tahan api untuk komponen interior kabin pesawat terbang tanpa awak (UAV).",
        target_luaran_detail: "Prototipe Panel Komposit Bersertifikasi Uji Tarik & Bakar (TRL 6)",
        tim_peneliti: ["Dr. Gesang Nugroho", "Dr. Kusmono"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Dirgantara Indonesia (PTDI)",
        lokasi_riset: "Lab Material Teknik Mesin UGM, Yogyakarta"
      },
      {
        no: 5,
        judul: "Sistem Kriptografi Kuantum Berbasis Fotonik untuk Keamanan Siber",
        peneliti: "Dr. Nadia Putri, M.T.",
        pt: "Universitas Indonesia",
        dana: 780000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PUBLIKASI_JURNAL",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Implementasi Quantum Key Distribution (QKD) protokol BB84 menggunakan sumber foton tunggal terintegrasi serat optik untuk mengamankan transmisi data perbankan dari ancaman komputer kuantum.",
        target_luaran_detail: "2 Publikasi Jurnal Q1 IEEE Transactions & Prototipe Modul QKD",
        tim_peneliti: ["Prof. Dr. Ir. Kalamullah Ramli", "Dr. Muhammad Salman"],
        jumlah_mahasiswa: 2,
        mitra_industri: "Badan Siber dan Sandi Negara (BSSN)",
        lokasi_riset: "Pusat Kajian Rekayasa Fotonik UI, Depok"
      },
      {
        no: 6,
        judul: "Karakterisasi Enzim Termofilik Laut Dalam untuk Bioremediasi Limbah Minyak",
        peneliti: "Dr. Ir. Ilham Pratama",
        pt: "Universitas Hasanuddin",
        dana: 600000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PUBLIKASI_JURNAL",
        tag: "Maritim & Kelautan",
        ringkasan: "Eksplorasi enzim lipase dan alkana hidroksilase dari bakteri termofilik palung laut Sulawesi untuk degradasi cepat tumpahan minyak mentah di perairan laut tropis.",
        target_luaran_detail: "1 Artikel Jurnal Scopus Q1 & Konsorsium Isolat Bakteri Laut",
        tim_peneliti: ["Dr. Magdalena Litaay", "Dr. Ambeng"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Pertamina Hulu Energi",
        lokasi_riset: "Lab Mikrobiologi Laut Unhas, Makassar"
      },
      {
        no: 7,
        judul: "Desain Sel Surya Perovskit Fleksibel Berefisiensi Tinggi",
        peneliti: "Dr. Arif Wibowo",
        pt: "Universitas Diponegoro",
        dana: 750000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Energi Terbarukan",
        ringkasan: "Fabrikasi sel surya tandem perovskit-silikon dengan substrat polimer fleksibel dan efisiensi konversi daya di atas 23% untuk aplikasi smart wearable and building integrated PV.",
        target_luaran_detail: "Paten Sel Surya Fleksibel & Panel Prototipe 20W",
        tim_peneliti: ["Dr. Eng. Eko Hidayat", "Dr. Agus Subagio"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Surya Utama Nuansa",
        lokasi_riset: "Lab Fisika Material Semikonduktor Undip, Semarang"
      },
      {
        no: 8,
        judul: "Rekayasa Genetik Tanaman Kelapa Sawit Toleran Kekeringan",
        peneliti: "Dr. Sri Rejeki, M.Si.",
        pt: "Universitas Sumatera Utara",
        dana: 690000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Bioteknologi",
        ringkasan: "Aplikasi teknologi CRISPR-Cas9 untuk menyunting gen pengatur transpirasi stomata pada bibit kelapa sawit DxP guna meningkatkan ketahanan tanaman saat anomali kemarau panjang.",
        target_luaran_detail: "Paten Bibit Sawit CRISPR & 100 Klon Bibit Siap Uji Lapangan",
        tim_peneliti: ["Prof. Dr. Ir. Rosmayati", "Dr. Diana Sofia"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Pusat Penelitian Kelapa Sawit (PPKS) Medan",
        lokasi_riset: "Pusat Unggulan Iptek Bioteknologi USU, Medan"
      },
      {
        no: 9,
        judul: "Pengembangan Algoritma NLP untuk Preservasi Bahasa Daerah Langka",
        peneliti: "Dr. Taufik Hidayat, M.Hum.",
        pt: "Universitas Brawijaya",
        dana: 450000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PUBLIKASI_JURNAL",
        tag: "Sosial Humaniora & Kebijakan",
        ringkasan: "Pembangunan korpus linguistik digital dan model penerjemah suara-ke-teks otomatis untuk 5 bahasa daerah di Maluku dan Papua yang terancam punah berbasis Transformer.",
        target_luaran_detail: "2 Jurnal Internasional & Aplikasi Digital Kamus Suara Terbuka",
        tim_peneliti: ["Dr. Agus Darmawan", "Dr. Putu Ayu"],
        jumlah_mahasiswa: 5,
        mitra_industri: "Badan Pengembangan dan Pembinaan Bahasa",
        lokasi_riset: "Pusat Kajian Humaniora Digital UB, Malang"
      },
      {
        no: 10,
        judul: "Isolasi Senyawa Bioaktif Teripang Pasir sebagai Terapi Anti-Kanker",
        peneliti: "Dr. apt. Nurul Hasanah",
        pt: "IPB University",
        dana: 1100000000,
        status: "Pelaksanaan (Cair 70%)",
        output: "PATEN",
        tag: "Kesehatan & Farmasi",
        ringkasan: "Ekstraksi bertingkat dan fraksinasi glikosida triterpen dari teripang pasir (Holothuria scabra) perairan Indonesia Timur yang memiliki efikasi sitotoksik spesifik terhadap sel kanker payudara.",
        target_luaran_detail: "Paten Senyawa Fraksi Murni Teripang & Formulasi Kapsul Nutrasetikal",
        tim_peneliti: ["Prof. Dr. Ir. Kustiariyah Tarman", "Dr. drh. Bambang Pontjo"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Kimia Farma Tbk",
        lokasi_riset: "Departemen Hasil Perairan Fakultas Perikanan IPB, Bogor"
      }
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
    stages: buildMockProgramStages(1, false, 2026),
    proposals: [
      {
        no: 1,
        judul: "Scale-Up Produksi Baterai Lithium Ferro Phosphate untuk Kendaraan Listrik",
        peneliti: "Prof. Dr. Ir. Danang Hartono",
        pt: "Universitas Diponegoro",
        dana: 1200000000,
        status: "Menunggu Kontrak",
        output: "PROTOTIPE",
        tag: "Energi Terbarukan",
        ringkasan: "Pembangunan lini produksi percontohan (pilot plant) baterai LFP berkapasitas 50 kWh per bulan menggunakan bahan prekursor fosfat dan besi lokal untuk memasok industri motor listrik nasional.",
        target_luaran_detail: "Prototipe Battery Pack 72V 40Ah TRL 8 & Uji Laik Industri",
        tim_peneliti: ["Dr. Jaka Nugraha", "Dr. Eng. Wahyudi"],
        jumlah_mahasiswa: 6,
        mitra_industri: "PT Gesits Motor Nusantara",
        lokasi_riset: "Integrated Battery Testing Lab Undip, Semarang"
      },
      {
        no: 2,
        judul: "Komersialisasi Alat Hemodialisis Portabel Buatan Dalam Negeri",
        peneliti: "Dr. dr. Budi Santoso, Sp.PD",
        pt: "Universitas Indonesia",
        dana: 1450000000,
        status: "Menunggu Kontrak",
        output: "PROTOTIPE",
        tag: "Kesehatan & Farmasi",
        ringkasan: "Penyempurnaan mesin cuci darah miniatur dengan membran dialiser serat berongga lokal untuk meningkatkan akses terapi gagal ginjal di rumah sakit tipe C dan daerah terpencil.",
        target_luaran_detail: "Prototipe Alat Hemodialisis TRL 8 & Izin Edar Kemenkes RI",
        tim_peneliti: ["Dr. Eng. Ahmad Fauzi", "Dr. dr. Suhendro, Sp.PD"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Kalbe Farma Tbk",
        lokasi_riset: "Pusat Teknologi Kedokteran FKUI-FTUI, Jakarta"
      },
      {
        no: 3,
        judul: "Industrialisasi Bioplastik Berbahan Dasar Limbah Kelapa Sawit (Palm Waste)",
        peneliti: "Dr. Eng. Ratna Sari",
        pt: "Institut Teknologi Bandung",
        dana: 950000000,
        status: "Menunggu Kontrak",
        output: "PATEN",
        tag: "Rekayasa Material",
        ringkasan: "Konversi tandan kosong kelapa sawit menjadi selulosa mikrokristalin sebagai filler polimer Polyhydroxyalkanoates (PHA) yang terurai 100% di tanah dalam 90 hari.",
        target_luaran_detail: "Paten Formula Resin Bioplastik & Pilot Line Kapasitas 1 Ton/Bulan",
        tim_peneliti: ["Prof. Dr. Ir. Subagjo", "Dr. Melati"],
        jumlah_mahasiswa: 5,
        mitra_industri: "PT Chandra Asri Petrochemical Tbk",
        lokasi_riset: "Pusat Rekayasa Katalis ITB, Bandung"
      },
      {
        no: 4,
        judul: "Sistem Radar Navigasi Pantai Terintegrasi AIS untuk Kapal Nelayan",
        peneliti: "Dr. Ir. Wahyu Wibowo",
        pt: "Institut Teknologi Sepuluh Nopember",
        dana: 1100000000,
        status: "Menunggu Kontrak",
        output: "PROTOTIPE",
        tag: "Maritim & Kelautan",
        ringkasan: "Fabrikasi perangkat solid-state radar navigasi berbiaya rendah dengan jangkauan 24 mil laut terintegrasi transponder AIS otomatis untuk keselamatan pelayaran armada nelayan tradisional.",
        target_luaran_detail: "Prototipe Radar Marine Compact TRL 8 Bersertifikasi BKI",
        tim_peneliti: ["Dr. Gamantyo Hendrantoro", "Dr. Wiwiek Hendrowati"],
        jumlah_mahasiswa: 5,
        mitra_industri: "PT PAL Indonesia (Persero)",
        lokasi_riset: "Lab Radar & Telekomunikasi Kelautan ITS, Surabaya"
      },
      {
        no: 5,
        judul: "Produksi Massal Enzim Protease Rekombinan untuk Industri Deterjen Ramah Lingkungan",
        peneliti: "Prof. Dr. Endang Sulastri",
        pt: "Universitas Gadjah Mada",
        dana: 880000000,
        status: "Menunggu Kontrak",
        output: "PATEN",
        tag: "Bioteknologi",
        ringkasan: "Optimasi fermentasi skala bioreaktor 1.000 liter untuk memproduksi enzim subtilisin protease termostabil dari Bacillus licheniformis sebagai pengganti surfaktan kimia fosfat.",
        target_luaran_detail: "Paten Enzim Deterjen Bio & Master Cell Bank Halal",
        tim_peneliti: ["Dr. Tri Joko Raharjo", "Dr. Nanung Agus"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Wings Surya",
        lokasi_riset: "Pusat Studi Bioteknologi UGM, Sleman"
      },
      {
        no: 6,
        judul: "Scale-Up Reaktor Biogas Portable Skala Sentra Peternakan Sapi Rakyat",
        peneliti: "Dr. Ir. Gatot Subroto",
        pt: "Universitas Brawijaya",
        dana: 720000000,
        status: "Menunggu Kontrak",
        output: "PROTOTIPE",
        tag: "Energi Terbarukan",
        ringkasan: "Penerapan digester anaerobik termodifikasi membran fleksibel polietilena dengan sistem pemurnian gas metana H2S removal untuk memasok energi listrik mandiri 10 kW di desa peternak.",
        target_luaran_detail: "Prototipe Unit Biogas 50 m3 Terpasang di 3 Sentra Ternak",
        tim_peneliti: ["Dr. Eng. Eko Siswanto", "Dr. Mustofa Lutfi"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Koperasi Unit Desa Peternakan Sapi Pujon",
        lokasi_riset: "Stasiun Riset Peternakan Cangar UB, Batu"
      },
      {
        no: 7,
        judul: "Pabrikasi Implan Tulang Titanium Berbasis 3D Metal Printing",
        peneliti: "Dr. Eng. Denny Permana",
        pt: "Universitas Airlangga",
        dana: 1300000000,
        status: "Menunggu Kontrak",
        output: "PROTOTIPE",
        tag: "Kesehatan & Farmasi",
        ringkasan: "Produksi implan tulang kranial dan maksilofasial yang disesuaikan secara presisi (customized) dengan anatomi pasien menggunakan mesin Selective Laser Melting (SLM) serbuk titanium Ti6Al4V ELI medis.",
        target_luaran_detail: "Prototipe Implan Metal 3D TRL 8 & Uji Biokompatibilitas In-Vivo",
        tim_peneliti: ["Dr. dr. Dwikora Novembri Utomo, Sp.OT", "Dr. Prihartini Widiyanti"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Kimia Farma Sungwun Pharmacopia",
        lokasi_riset: "Biomaterial Research Center Unair, Surabaya"
      },
      {
        no: 8,
        judul: "Hilirisasi Bibit Unggul Kopi Robusta Tahan Hama Penggerek Buah",
        peneliti: "Dr. Ir. Anjar Kusuma",
        pt: "IPB University",
        dana: 650000000,
        status: "Menunggu Kontrak",
        output: "PATEN",
        tag: "Pangan & Pertanian",
        ringkasan: "Perbanyakan massal bibit kopi robusta klon unggul toleran hama Hypothenemus hampei menggunakan bioreaktor embriogenesis somatik (SE) otomatis untuk merejuvenasi perkebunan rakyat.",
        target_luaran_detail: "Paten Protokol Bioreaktor SE Kopi & 50.000 Bibit Bersertifikat",
        tim_peneliti: ["Dr. Ir. Nurul Khumaida", "Dr. Darda Efendi"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Perkebunan Nusantara XII",
        lokasi_riset: "Kultur Jaringan Tanaman PUI IPB, Bogor"
      },
      {
        no: 9,
        judul: "Penerapan Sistem IoT Smart Aquaculture Udang Vaname Skala Industri",
        peneliti: "Dr. Fajar Alamsyah, S.Pi.",
        pt: "Universitas Hasanuddin",
        dana: 850000000,
        status: "Menunggu Kontrak",
        output: "PROTOTIPE",
        tag: "Maritim & Kelautan",
        ringkasan: "Sistem aerasi cerdas otomatis berbasis sensor dissolved oxygen terhubung LoRaWAN dan autofeeder bertenaga surya untuk menaikkan survival rate (SR) tambak udang intensif hingga >85%.",
        target_luaran_detail: "Prototipe Smart Tambak IoT TRL 8 Terpasang di 10 Hektar Tambak",
        tim_peneliti: ["Prof. Dr. Ir. Haryati", "Dr. Indar"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Central Proteina Prima (CP Prima)",
        lokasi_riset: "Tambak Pendidikan & Riset Maritim Unhas, Barru"
      },
      {
        no: 10,
        judul: "Komersialisasi Karbon Aktif Berdaya Serap Tinggi dari Tempurung Kelapa",
        peneliti: "Dr. Ir. Mulyadi Syahputra",
        pt: "Universitas Sumatera Utara",
        dana: 1390000000,
        status: "Menunggu Kontrak",
        output: "PATEN",
        tag: "Rekayasa Material",
        ringkasan: "Aktivasi termal-kimia uap superheated pada arang tempurung kelapa untuk memproduksi karbon aktif bernilai iodine number >1100 mg/g standar industri pemurnian emas dan farmasi.",
        target_luaran_detail: "Paten Reaktor Aktivator Fluidized Bed & Izin Standar SNI",
        tim_peneliti: ["Dr. Eng. Halimatuddahliana", "Dr. Renita Manurung"],
        jumlah_mahasiswa: 5,
        mitra_industri: "PT Sumatera Karbon Sejahtera",
        lokasi_riset: "Lab Teknologi Minyak & Karbon USU, Medan"
      }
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
    stages: buildMockProgramStages(9, true, 2026),
    proposals: [
      {
        no: 1,
        judul: "ASEAN Early Warning System for Tsunamigenic Earthquake",
        peneliti: "Prof. Dr. Ir. Hamzah Latief",
        pt: "Institut Teknologi Bandung",
        dana: 920000000,
        status: "Menunggu Review Substansi",
        output: "PROTOTIPE",
        tag: "Maritim & Kelautan",
        ringkasan: "Pengembangan jaringan ocean bottom pressure sensor dan algoritma inverse tsunami modeling real-time untuk memotong waktu diseminasi peringatan dini tsunami Selat Sunda dan Megathrust Mentawai.",
        target_luaran_detail: "Prototipe Sensor Bawah Laut & Platform Web GIS Peringatan Dini (TRL 6)",
        tim_peneliti: ["Dr. Eng. Nono Agus Santoso", "Dr. Irwan Meilano"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Earthquake Research Institute (ERI) & BMKG",
        lokasi_riset: "Pusat Penelitian Mitigasi Bencana ITB, Bandung"
      },
      {
        no: 2,
        judul: "Biodiversity Genomics of Coral Triangle Reefs: Indonesia-Malaysia-Philippines",
        peneliti: "Dr. Indira Paramitha",
        pt: "Universitas Indonesia",
        dana: 880000000,
        status: "Menunggu Review Substansi",
        output: "PUBLIKASI_JURNAL",
        tag: "Maritim & Kelautan",
        ringkasan: "Sekuensing metagenomik eDNA air laut untuk memetakan konektivitas larva terumbu karang dan spesies kunci terancam punah di kawasan Segitiga Terumbu Karang (Coral Triangle).",
        target_luaran_detail: "3 Publikasi Scopus Q1 & Peta Atlas Genomik Maritim ASEAN",
        tim_peneliti: ["Prof. Dr. Jatna Supriatna", "Dr. rer. nat. Andhika"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Coral Triangle Center (CTC)",
        lokasi_riset: "Pusat Riset Perubahan Iklim UI, Depok"
      },
      {
        no: 3,
        judul: "Cross-Border Carbon Credit Monitoring Using Sentinel Satellite AI",
        peneliti: "Dr. Aris Sudibyo",
        pt: "Universitas Gadjah Mada",
        dana: 780000000,
        status: "Menunggu Review Substansi",
        output: "PROTOTIPE",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Estimasi cadangan biomassa atas permukaan (Above Ground Biomass) hutan tropis Kalimantan dan Sumatra berbasis fusi citra radar SAR Sentinel-1 dan optik Sentinel-2 terverifikasi LiDAR.",
        target_luaran_detail: "Prototipe Platform MRV Karbon Terakreditasi Verra (TRL 6)",
        tim_peneliti: ["Dr. Sigit Heru Murti", "Dr. Nur Mohammad Farda"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Bursa Karbon Indonesia (IDXCarbon)",
        lokasi_riset: "Lab Geospasial Fakultas Geografi UGM, Yogyakarta"
      },
      {
        no: 4,
        judul: "Tuberculosis Drug Resistance Mapping Across Southeast Asia",
        peneliti: "Dr. dr. Melati Indah, Sp.P",
        pt: "Universitas Airlangga",
        dana: 840000000,
        status: "Menunggu Review Substansi",
        output: "PATEN",
        tag: "Kesehatan & Farmasi",
        ringkasan: "Panel diagnostik multiplex PCR cepat untuk mendeteksi 12 mutasi resistensi obat lini pertama dan kedua Mycobacterium tuberculosis pada populasi pasien di Indonesia, Vietnam, dan Thailand.",
        target_luaran_detail: "Paten Kit Diagnostik TB-MDR & Data Surveilans Genomik",
        tim_peneliti: ["Prof. Dr. Soedarsono, Sp.P", "Dr. apt. Maria"],
        jumlah_mahasiswa: 3,
        mitra_industri: "World Health Organization (WHO) SEARO",
        lokasi_riset: "Pusat Riset Tuberkulosis Unair, Surabaya"
      },
      {
        no: 5,
        judul: "Renewable Microgrid Optimization for Archipelagic Remote Islands",
        peneliti: "Dr. Eng. Fikri Ramadhan",
        pt: "Institut Teknologi Sepuluh Nopember",
        dana: 690000000,
        status: "Menunggu Review Substansi",
        output: "PROTOTIPE",
        tag: "Energi Terbarukan",
        ringkasan: "Sistem manajemen energi cerdas (EMS) berbasis reinforcement learning untuk mengoptimalkan operasi PLTS atap, baterai penyimpanan, dan generator diesel cadangan di pulau-pulau 3T.",
        target_luaran_detail: "Prototipe Kontroler Smart Microgrid TRL 6 Terpasang di Kepulauan Bawean",
        tim_peneliti: ["Prof. Dr. Ir. Adi Soeprijanto", "Dr. Dedet Candra"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT PLN (Persero) Puslitbang",
        lokasi_riset: "Lab Sistem Tenaga Listrik ITS, Surabaya"
      },
      {
        no: 6,
        judul: "Sustainable Mangrove Ecosystem Restoration in Sunda Shelf",
        peneliti: "Dr. Ir. Hendra Saputra",
        pt: "IPB University",
        dana: 590000000,
        status: "Menunggu Review Substansi",
        output: "PUBLIKASI_JURNAL",
        tag: "Maritim & Kelautan",
        ringkasan: "Model rehabilitasi ekosistem mangrove pesisir berlumpur menggunakan bibit ter-enkapsulasi hidrogel nutrisi dan bio-tangki penahan ombak ramah lingkungan.",
        target_luaran_detail: "2 Publikasi Scopus Q1 & Panduan Standar Restorasi Mangrove",
        tim_peneliti: ["Dr. Ir. Riza Arief Putranto", "Dr. Fredinan Yulianda"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Badan Restorasi Gambut dan Mangrove (BRGM)",
        lokasi_riset: "Pusat Kajian Sumberdaya Pesisir & Lautan IPB, Bogor"
      },
      {
        no: 7,
        judul: "ASEAN Geo-Economic Policy Framework on Critical Minerals",
        peneliti: "Prof. Dr. Agus Salim, M.Ec.",
        pt: "Universitas Diponegoro",
        dana: 520000000,
        status: "Menunggu Review Substansi",
        output: "KEBIJAKAN",
        tag: "Sosial Humaniora & Kebijakan",
        ringkasan: "Penyusunan naskah kebijakan integrasi rantai pasok mineral strategis (nikel, bauksit, timah) antar-negara ASEAN untuk meningkatkan posisi tawar dalam peta transisi energi global.",
        target_luaran_detail: "Policy Brief Resmi Rekomendasi KTT ASEAN & Buku Analisis Dampak Ekonomi",
        tim_peneliti: ["Dr. FX Sugiyanto", "Dr. Akhmad Syakir"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Sekretariat ASEAN & Kementerian ESDM RI",
        lokasi_riset: "Pusat Studi Ekonomi Pembangunan Undip, Semarang"
      },
      {
        no: 8,
        judul: "Volcanic Ash Impact Modeling on Aviation Security in Circum-Pacific Belt",
        peneliti: "Dr. Joko Susilo",
        pt: "Universitas Brawijaya",
        dana: 610000000,
        status: "Menunggu Review Substansi",
        output: "PROTOTIPE",
        tag: "Maritim & Kelautan",
        ringkasan: "Simulasi trajektori sebaran abu vulkanik letusan gunung berapi menggunakan integrasi model atmosfer WRF-Chem dan citra satelit Himawari-9 untuk mitigasi keselamatan rute penerbangan.",
        target_luaran_detail: "Prototipe Volcanic Ash Advisory System Real-Time TRL 6",
        tim_peneliti: ["Dr. Eng. Alwafi Pujiraharjo", "Dr. Sukir Maryanto"],
        jumlah_mahasiswa: 3,
        mitra_industri: "AirNav Indonesia & Pusat Vulkanologi (PVMBG)",
        lokasi_riset: "Lab Geofisika Kebencanaan UB, Malang"
      },
      {
        no: 9,
        judul: "Deep Sea Microbial Enzymes for Industrial Textile Biowaste Treatment",
        peneliti: "Dr. apt. Fitriah",
        pt: "Universitas Hasanuddin",
        dana: 730000000,
        status: "Menunggu Review Substansi",
        output: "PATEN",
        tag: "Bioteknologi",
        ringkasan: "Aplikasi enzim lakase dan azo-reduktase dari mikroba ekstremofil perairan dalam untuk dekolorisasi dan detoksifikasi limbah pewarna sintetis industri tekstil tanpa residu beracun.",
        target_luaran_detail: "Paten Formulasi Konsorsium Bioremediasi Limbah Azo",
        tim_peneliti: ["Dr. Herlina Rante", "Dr. Muhammad Nasrum"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Asosiasi Pertekstilan Indonesia (API)",
        lokasi_riset: "Fakultas Farmasi Unhas, Makassar"
      },
      {
        no: 10,
        judul: "Smart Coastal Flood Defense Using AI Sensor Buoy Network",
        peneliti: "Dr. Ir. Tengku Rizal",
        pt: "Universitas Sumatera Utara",
        dana: 890000000,
        status: "Menunggu Review Substansi",
        output: "PROTOTIPE",
        tag: "Maritim & Kelautan",
        ringkasan: "Jaringan pelampung sensor (buoy) cerdas pemantau pasang surut dan gelombang air laut berbasis AI untuk peringatan dini banjir rob otomatis pada permukiman pesisir pantai timur Sumatra.",
        target_luaran_detail: "Prototipe 5 Unit Smart Buoy IoT Terintegrasi Sirine Otomatis (TRL 7)",
        tim_peneliti: ["Dr. Eng. Taufiq Bin Nur", "Dr. Ir. Miswar Siregar"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Badan Penanggulangan Bencana Daerah (BPBD) Sumatera Utara",
        lokasi_riset: "Stasiun Penelitian Kelautan Belawan USU, Medan"
      }
    ]
  },
  {
    id: "prog-005",
    nama_program: "Riset Unggulan Strategis AI & Semikonduktor Nasional",
    direktorat: "DPPM",
    sumber_dana: "DAPT",
    status: "Selesai",
    progress_percentage: 100.0,
    is_overdue: false,
    tahun_pelaksanaan: 2026,
    total_anggaran: 12500000000,
    total_proposal_count: 10,
    current_stage_order: 15,
    deskripsi: "Kemandirian teknologi komponen mikroelektronika, chip semikonduktor, dan model bahasa dasar kecerdasan buatan Indonesia.",
    stages: buildMockProgramStages(15, false, 2026),
    proposals: [
      {
        no: 1,
        judul: "Perancangan RISC-V SoC Chip untuk Edge Computing & Smart Metering",
        peneliti: "Prof. Dr. Ir. Trio Adiono",
        pt: "Institut Teknologi Bandung",
        dana: 1800000000,
        status: "Selesai",
        output: "PATEN",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Desain dan fabrikasi chip semikonduktor berbasis arsitektur terbuka RISC-V 32-bit dengan akselerator kriptografi hardware terintegrasi untuk perangkat smart grid PLN dan sensor cerdas.",
        target_luaran_detail: "Paten Arsitektur Chip RISC-V & Prototipe Wafer Silikon Teruji TRL 9",
        tim_peneliti: ["Dr. Eng. Syifaul Fuada", "Dr. Amy Hamidah"],
        jumlah_mahasiswa: 6,
        mitra_industri: "PT Industri Telekomunikasi Indonesia (INTI)",
        lokasi_riset: "PUI Mikroelektronika ITB, Bandung"
      },
      {
        no: 2,
        judul: "Large Language Model Bahasa Daerah Nusantara dengan 70B Parameter",
        peneliti: "Dr. Ir. Hendra Prasetya, M.Sc.",
        pt: "Universitas Indonesia",
        dana: 1650000000,
        status: "Selesai",
        output: "PUBLIKASI_JURNAL",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Pre-training dan fine-tuning model bahasa generatif kecerdasan buatan fondasi Indonesia dengan 70 miliar parameter yang menguasai Bahasa Indonesia formal, bahasa gaul, dan 12 bahasa daerah utama.",
        target_luaran_detail: "3 Publikasi Konferensi Top-Tier (ACL/NeurIPS) & Open Weights Model",
        tim_peneliti: ["Dr. Mirna Adriani", "Dr. Eng. Aswan Supriyadi"],
        jumlah_mahasiswa: 8,
        mitra_industri: "PT Telekomunikasi Selular (Telkomsel)",
        lokasi_riset: "High Performance Computing Lab UI, Depok"
      },
      {
        no: 3,
        judul: "Fabrikasi Sensor GaN (Gallium Nitride) untuk Deteksi Gas Beracun Industri",
        peneliti: "Dr. Eng. Eko Suhartono",
        pt: "Universitas Gadjah Mada",
        dana: 1300000000,
        status: "Selesai",
        output: "PATEN",
        tag: "Rekayasa Material",
        ringkasan: "Pembuatan High Electron Mobility Transistor (HEMT) berbasis material semikonduktor Gallium Nitride pita energi lebar untuk deteksi kebocoran gas metana, NO2, dan amonia pada temperatur tinggi hingga 400°C.",
        target_luaran_detail: "Paten Sensor Gas Semikonduktor GaN TRL 8 Siap Pasang di Pabrik Kimia",
        tim_peneliti: ["Dr. Kuwat Triyana", "Dr. Sholihun"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT Pupuk Indonesia (Persero)",
        lokasi_riset: "Lab Semikonduktor & Fisika Material UGM, Yogyakarta"
      },
      {
        no: 4,
        judul: "AI Autonomous Surface Vehicle untuk Pemetaan Batimetri Selat Malaka",
        peneliti: "Dr. Ir. Surya Darma",
        pt: "Institut Teknologi Sepuluh Nopember",
        dana: 1400000000,
        status: "Selesai",
        output: "PROTOTIPE",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Kapal tanpa awak otonom bertenaga hibrida surya-baterai dilengkapi Multibeam Echo Sounder dan AI obstacle avoidance untuk pemetaan kontur dasar laut dan keselamatan alur pelayaran internasional.",
        target_luaran_detail: "Prototipe Kapal Otonom TRL 9 & Peta Batimetri Selat Malaka 1:5000",
        tim_peneliti: ["Dr. Eng. Rudy Dikairono", "Dr. Totok R. Biyanto"],
        jumlah_mahasiswa: 5,
        mitra_industri: "Pusat Hidro-Oseanografi TNI AL (Pushidrosal)",
        lokasi_riset: "Lab Robotika & Kendali Otonom Kelautan ITS, Surabaya"
      },
      {
        no: 5,
        judul: "Sistem Rekam Medis Pintar Multimodal AI Terintegrasi SATUSEHAT",
        peneliti: "Dr. dr. Anita Rahmawati, Sp.Rad.",
        pt: "Universitas Airlangga",
        dana: 1100000000,
        status: "Selesai",
        output: "PROTOTIPE",
        tag: "Kesehatan & Farmasi",
        ringkasan: "Sistem Computer-Aided Diagnosis (CAD) berbasis deep learning multimodal untuk analisis otomatis citra Rontgen Thorax, CT-Scan paru, dan resume medis dokter dengan akurasi klinis >96%.",
        target_luaran_detail: "Software AI Medical Imaging Terintegrasi SATUSEHAT Kemenkes TRL 9",
        tim_peneliti: ["Dr. Alfian Pramudita", "Dr. dr. Paulus Sugianto, Sp.S"],
        jumlah_mahasiswa: 4,
        mitra_industri: "RSUD Dr. Soetomo Surabaya",
        lokasi_riset: "Pusat AI Medis Rumah Sakit Unair, Surabaya"
      },
      {
        no: 6,
        judul: "Material Substrat Keramik Piezoelektrik untuk Transduser Ultrasonik Medis",
        peneliti: "Dr. Arif Budiman",
        pt: "Universitas Diponegoro",
        dana: 950000000,
        status: "Selesai",
        output: "PATEN",
        tag: "Rekayasa Material",
        ringkasan: "Sintesis material piezoelektrik bebas timbal (Lead-Free KNN: Potassium Sodium Niobate) dengan sifat piezoelektrik tinggi untuk probe USG medis yang aman bagi lingkungan dan ramah bio-kompatibel.",
        target_luaran_detail: "Paten Formula Keramik Bebas Timbal & Probe USG 3.5 MHz",
        tim_peneliti: ["Prof. Dr. Wahyu Setia Budi", "Dr. Zaenul Muhlisin"],
        jumlah_mahasiswa: 3,
        mitra_industri: "PT Rekayasa Medika Nusantara",
        lokasi_riset: "Lab Fisika Radiasi & Material Medis Undip, Semarang"
      },
      {
        no: 7,
        judul: "AI Computer Vision untuk Klasifikasi Kualitas Kopi Specialty Ekspor Otomatis",
        peneliti: "Dr. Ir. Ahmad Faozan",
        pt: "Universitas Brawijaya",
        dana: 880000000,
        status: "Selesai",
        output: "PROTOTIPE",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Mesin penyortir biji kopi cerdas berkecepatan tinggi (100 kg/jam) yang mendeteksi cacat fisik, serangga, dan kelembaban biji kopi secara simultan menggunakan kamera hyperspectral dan Edge AI.",
        target_luaran_detail: "Prototipe Sorter Kopi Hyperspectral TRL 9 & Standard SCA Certification",
        tim_peneliti: ["Dr. Eng. Mochamad Syamsiro", "Dr. Sucipto"],
        jumlah_mahasiswa: 4,
        mitra_industri: "Pusat Penelitian Kopi dan Kakao Indonesia (Puslitkoka)",
        lokasi_riset: "Lab Mekatronika Agroindustri UB, Malang"
      },
      {
        no: 8,
        judul: "Sistem AI Deteksi Dini Kebakaran Hutan Berbasis Citra Satelit LAPAN & IoT",
        peneliti: "Dr. Nurul Ikhsan, S.Si., M.Si.",
        pt: "IPB University",
        dana: 1150000000,
        status: "Selesai",
        output: "PROTOTIPE",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Integrasi prediksi hotspot satelit Himawari/MODIS dan jaringan sensor kelembaban tanah gambut nirkabel bawah permukaan untuk mendeteksi potensi kebakaran sebelum api muncul ke permukaan.",
        target_luaran_detail: "Platform EWS Karhutla Terhubung BNPB & 20 Unit Smart Gambut Sensor",
        tim_peneliti: ["Prof. Dr. Ir. Bambang Hero Saharjo", "Dr. Imas Sukaesih Sitanggang"],
        jumlah_mahasiswa: 5,
        mitra_industri: "Kementerian Lingkungan Hidup dan Kehutanan (KLHK)",
        lokasi_riset: "Pusat Kajian Bencana & Kebakaran Hutan IPB, Bogor"
      },
      {
        no: 9,
        judul: "Model AI Prediksi Panen Jagung Berbasis Variabel Cuaca & Citra Drone",
        peneliti: "Dr. Muhammad Yusran",
        pt: "Universitas Hasanuddin",
        dana: 920000000,
        status: "Selesai",
        output: "PUBLIKASI_JURNAL",
        tag: "Kecerdasan Buatan (AI)",
        ringkasan: "Model estimasi produktivitas panen jagung per hektar dengan margin error <5% berbasis kombinasi indeks vegetasi NDVI drone, data cuaca harian, dan soil moisture data.",
        target_luaran_detail: "2 Publikasi Scopus Q1 Elsevier Computers & Electronics in Agriculture",
        tim_peneliti: ["Dr. Ir. Muh. Jayadi", "Dr. Eng. Armin"],
        jumlah_mahasiswa: 3,
        mitra_industri: "Dinas Ketahanan Pangan Sulawesi Selatan",
        lokasi_riset: "Lab Sistem Cerdas & Agroteknologi Unhas, Makassar"
      },
      {
        no: 10,
        judul: "Sistem Cerdas Pengendali Turbin Angin Lepas Pantai Berbasis AI Neuro-Fuzzy",
        peneliti: "Dr. Faisal Basri, S.T., M.T.",
        pt: "Universitas Sumatera Utara",
        dana: 1350000000,
        status: "Selesai",
        output: "PROTOTIPE",
        tag: "Energi Terbarukan",
        ringkasan: "Algoritma kendali adaptif Maximum Power Point Tracking (MPPT) dan pitch control turbin angin terapung lepas pantai 50 kW untuk mengatasi turbulensi angin monsun Selat Malaka.",
        target_luaran_detail: "Prototipe Turbin Angin Offshore 50 kW & Sistem Kontroler Cerdas (TRL 8)",
        tim_peneliti: ["Dr. Fahmi", "Dr. Eng. Himsar Ambarita"],
        jumlah_mahasiswa: 4,
        mitra_industri: "PT PLN Nusantara Power",
        lokasi_riset: "Pusat Riset Energi Baru Terbarukan USU, Medan"
      }
    ]
  }
];

export function getProgramStages(
  progOrOrder: ProgramItem | number,
  isOverdueFlag?: boolean
): ProgramStage[] {
  if (typeof progOrOrder === 'object') {
    if (progOrOrder.stages && progOrOrder.stages.length > 0) {
      return progOrOrder.stages;
    }
    const currentOrder = progOrOrder.current_stage_order;
    const isOverdue = progOrOrder.is_overdue;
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

  const currentOrder = progOrOrder;
  const isOverdue = !!isOverdueFlag;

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
