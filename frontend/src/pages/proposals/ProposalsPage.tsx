import React, { useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ProposalItem } from '../../data/mockData';
import { usePrograms } from '../../context/ProgramContext';
import {
  Search,
  Eye,
  X,
  Building2,
  User,
  Users,
  Download,
  Sparkles,
  Clock3
} from 'lucide-react';

export const ProposalsPage: React.FC = () => {
  const { programs } = usePrograms();

  // Collect all proposals across all programs
  const allProposals: (ProposalItem & { program_name: string; direktorat: string; sumber_dana: string })[] = [];
  programs.forEach((p) => {
    p.proposals.forEach((prop) => {
      allProposals.push({
        ...prop,
        no: allProposals.length + 1,
        program_name: p.nama_program,
        direktorat: p.direktorat,
        sumber_dana: p.sumber_dana,
      });
    });
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDirektorat, setSelectedDirektorat] = useState('ALL');
  const [selectedPT, setSelectedPT] = useState('ALL');
  const [selectedOutput, setSelectedOutput] = useState('ALL');
  const [selectedProposal, setSelectedProposal] = useState<typeof allProposals[0] | null>(null);

  // List of unique PT
  const uniquePTs = Array.from(new Set(allProposals.map((p) => p.pt)));

  // Filtered Proposals
  const filteredProposals = allProposals.filter((p) => {
    const matchesSearch =
      p.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.peneliti.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.pt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.program_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.ringkasan.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDir = selectedDirektorat === 'ALL' || p.direktorat === selectedDirektorat;
    const matchesPT = selectedPT === 'ALL' || p.pt === selectedPT;
    const matchesOutput = selectedOutput === 'ALL' || p.output === selectedOutput;

    return matchesSearch && matchesDir && matchesPT && matchesOutput;
  });

  // Calculate Aggregates
  const totalProposalCount = allProposals.length;
  const totalResearchers = Array.from(new Set(allProposals.map((p) => p.peneliti))).length;
  const totalStudents = allProposals.reduce((a, b) => a + (b.jumlah_mahasiswa || 3), 0);
  const totalUniversities = uniquePTs.length;
  const totalBudgetRequested = allProposals.reduce((a, b) => a + b.dana, 0);
  const totalDisbursed = allProposals
    .filter((p) => p.status.includes('Cair') || p.status === 'Selesai')
    .reduce((a, b) => a + b.dana * 0.7, 0);
  const disbursementPercentage =
    totalBudgetRequested > 0 ? ((totalDisbursed / totalBudgetRequested) * 100).toFixed(0) : '0';

  const formatRupiah = (num: number) => {
    return 'Rp ' + num.toLocaleString('id-ID');
  };

  return (
    <DashboardLayout>
      {/* Header Halaman */}
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Dashboard & Direktori Proposal Kegiatan
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Kementerian Pendidikan Tinggi, Sains, dan Teknologi × Lembaga Pengelola Dana Pendidikan
        </p>
      </div>

      {/* 1. TOP STATS CARDS */}
      <section className="space-y-6">
        <div className="text-xs font-bold text-slate-500 tracking-wider uppercase">
          RINGKASAN KEGIATAN & REALISASI KEUANGAN
        </div>

        {/* 4 Summary Cards (Deep Blue Kemdiktisaintek Style) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: JUMLAH PROPOSAL */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-blue-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
                JUMLAH PROPOSAL
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalProposalCount}</div>
            </div>
            <span className="text-xs text-blue-200">5 program strategis</span>
          </div>

          {/* Card 2: PENELITI / DOSEN */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-blue-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
                PENELITI / DOSEN
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalResearchers}</div>
            </div>
            <span className="text-xs text-blue-200">dosen & periset nasional</span>
          </div>

          {/* Card 3: MAHASISWA */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-blue-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
                MAHASISWA
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalStudents}</div>
            </div>
            <span className="text-xs text-blue-200">asisten riset & MBKM</span>
          </div>

          {/* Card 4: PERGURUAN TINGGI */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-blue-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
                PERGURUAN TINGGI
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalUniversities}</div>
            </div>
            <span className="text-xs text-blue-200">PTNBH & PTN se-Indonesia</span>
          </div>
        </div>

        {/* 2 Middle Widget Cards: Statistik Keuangan & Status Tahapan Proposal */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Widget 1: Statistik Keuangan */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm mb-4">Statistik Keuangan</h3>
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Total Dana Usulan</span>
                  <span className="font-bold text-slate-900 text-sm">
                    {formatRupiah(totalBudgetRequested)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Dana Disetujui</span>
                  <span className="font-bold text-blue-700 text-sm">
                    {formatRupiah(totalBudgetRequested * 0.95)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Dana Dicairkan (Tahap 1 70%)</span>
                  <span className="font-bold text-emerald-600 text-sm">
                    {formatRupiah(totalDisbursed)}
                  </span>
                </div>
              </div>
            </div>

            {/* Progress Bar Dana Dicairkan */}
            <div className="mt-4 pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium mb-1">
                <span>Persentase Dana Dicairkan</span>
                <span className="font-bold text-slate-600">{disbursementPercentage}%</span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                  style={{ width: `${disbursementPercentage}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* Widget 2: Status 5 Tahapan Proposal */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 text-sm mb-2">Status Proposal</h3>
            <div className="space-y-2 text-xs">
              {[
                { name: 'Tahap 1: Kontrak Pendanaan', count: allProposals.length, pct: 100, color: 'bg-emerald-500' },
                { name: 'Tahap 2: Pencairan Tahap I (70%)', count: allProposals.filter((p) => p.status.includes('Cair') || p.status === 'Selesai').length, pct: 80, color: 'bg-emerald-500' },
                { name: 'Tahap 3: Pelaksanaan & Monev', count: allProposals.filter((p) => p.status.includes('Pelaksanaan')).length, pct: 60, color: 'bg-amber-500' },
                { name: 'Tahap 4: Pencairan Tahap II (30%)', count: allProposals.filter((p) => p.status === 'Selesai').length, pct: 20, color: 'bg-blue-600' },
                { name: 'Tahap 5: Laporan Akhir Selesai', count: allProposals.filter((p) => p.status === 'Selesai').length, pct: 20, color: 'bg-emerald-600' },
              ].map((stg, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-slate-600 font-medium">{stg.name}</span>
                  <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded-md">
                    {stg.count} Proposal
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. DIRECTORY TABLE */}
      <section className="mt-8 bg-slate-200/60 p-6 rounded-3xl border border-slate-200">
        <div className="text-xs font-bold text-slate-500 tracking-wider uppercase mb-4">
          PROPOSAL DIRECTORY
        </div>

        {/* Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative min-w-[280px] flex-1 max-w-md">
              <input
                type="text"
                placeholder="Cari judul, ringkasan riset, peneliti, PT..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-slate-200 text-slate-800 text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            </div>

            {/* Filter Direktorat */}
            <select
              value={selectedDirektorat}
              onChange={(e) => setSelectedDirektorat(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            >
              <option value="ALL">Semua Direktorat</option>
              <option value="DPPM">DPPM</option>
              <option value="Hilirisasi & Kemitraan">Hilirisasi & Kemitraan</option>
              <option value="Bina Talenta Litbang">Bina Talenta Litbang</option>
            </select>

            {/* Filter PT */}
            <select
              value={selectedPT}
              onChange={(e) => setSelectedPT(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            >
              <option value="ALL">Semua Perguruan Tinggi</option>
              {uniquePTs.map((pt) => (
                <option key={pt} value={pt}>
                  {pt}
                </option>
              ))}
            </select>

            {/* Filter Output */}
            <select
              value={selectedOutput}
              onChange={(e) => setSelectedOutput(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            >
              <option value="ALL">Semua Luaran</option>
              <option value="PROTOTIPE">Prototipe</option>
              <option value="PATEN">Paten</option>
              <option value="PUBLIKASI_JURNAL">Publikasi Jurnal</option>
              <option value="KEBIJAKAN">Kebijakan</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 font-semibold">
            Menampilkan <strong className="text-slate-800">{filteredProposals.length}</strong> dari{' '}
            {totalProposalCount} proposal
          </div>
        </div>

        {/* Proposals Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[15px]">
                <tr>
                  <th className="px-4 py-3.5 w-12 text-center">No</th>
                  <th className="px-4 py-3.5 min-w-[280px]">Judul Proposal & Ringkasan</th>
                  <th className="px-4 py-3.5">Perguruan Tinggi</th>
                  <th className="px-4 py-3.5">Program</th>
                  <th className="px-4 py-3.5">Dana Usulan</th>
                  <th className="px-4 py-3.5">Luaran</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProposals.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                      Tidak ada data proposal yang sesuai dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredProposals.map((prop, idx) => (
                    <tr
                      key={idx}
                      onClick={() => setSelectedProposal(prop)}
                      className="hover:bg-blue-50/60 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-4 text-center font-bold text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-bold text-slate-900 text-xs group-hover:text-blue-700 transition-colors">
                          {prop.judul}
                        </div>
                        {/* Ringkasan Singkat / Preview Abstrak */}
                        <div className="text-slate-500 text-[11px] line-clamp-2 mt-1 leading-relaxed">
                          {prop.ringkasan}
                        </div>
                        <div className="text-slate-600 text-[10px] mt-1.5 flex items-center gap-2">
                          <span className="font-semibold text-slate-700 flex items-center gap-1">
                            <User className="w-3 h-3 text-slate-400" />
                            {prop.peneliti}
                          </span>
                          <span>•</span>
                          <span className="text-blue-700 font-bold">{prop.tag}</span>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex items-center gap-1 text-slate-700 font-semibold text-xs">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          {prop.pt}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-[11px] font-semibold text-slate-600 block line-clamp-1">
                          {prop.program_name}
                        </span>
                        <span className="text-[10px] text-blue-700 font-bold">{prop.direktorat}</span>
                      </td>
                      <td className="px-4 py-4 font-bold text-slate-800">
                        {formatRupiah(prop.dana)}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] border ${
                            prop.output === 'PROTOTIPE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : prop.output === 'PATEN'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : 'bg-purple-50 text-purple-700 border-purple-200'
                          }`}
                        >
                          {prop.output}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`px-2.5 py-1 rounded-full font-bold text-[10px] ${
                            prop.status.includes('Pelaksanaan')
                              ? 'bg-amber-100 text-amber-800'
                              : prop.status === 'Selesai'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {prop.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProposal(prop);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. PROPOSAL DRILLDOWN MODAL DENGAN RINGKASAN LENGKAP */}
      {selectedProposal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold">
                    {selectedProposal.direktorat}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-bold">
                    {selectedProposal.output}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-700 text-xs font-bold">
                    {selectedProposal.tag}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-bold">
                    TA 2026
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-2 leading-snug">
                  {selectedProposal.judul}
                </h2>
              </div>
              <button
                onClick={() => setSelectedProposal(null)}
                className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition shrink-0 ml-3"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-5 text-xs">
              {/* SECTION: RINGKASAN & ABSTRAK PROPOSAL */}
              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2">
                <div className="flex items-center gap-2 text-blue-900 font-extrabold text-xs">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  <span>Ringkasan & Abstrak Penelitian</span>
                </div>
                <p className="text-slate-700 text-xs leading-relaxed">
                  {selectedProposal.ringkasan}
                </p>
                {selectedProposal.target_luaran_detail && (
                  <div className="mt-2 pt-2 border-t border-blue-200/70 flex items-start gap-2">
                    <span className="font-bold text-blue-900 shrink-0">Target Luaran:</span>
                    <span className="text-blue-800 font-medium">
                      {selectedProposal.target_luaran_detail}
                    </span>
                  </div>
                )}
              </div>

              {/* Grid Info Peneliti & Institusi */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-slate-400 font-bold block text-[10px] uppercase">
                    Ketua Peneliti
                  </span>
                  <span className="font-extrabold text-slate-800 text-xs">
                    {selectedProposal.peneliti}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px] uppercase">
                    Perguruan Tinggi
                  </span>
                  <span className="font-extrabold text-slate-800 text-xs">
                    {selectedProposal.pt}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px] uppercase">
                    Program Payung
                  </span>
                  <span className="font-extrabold text-slate-800 text-xs">
                    {selectedProposal.program_name}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px] uppercase">
                    Total Pendanaan
                  </span>
                  <span className="font-extrabold text-emerald-700 text-sm">
                    {formatRupiah(selectedProposal.dana)}
                  </span>
                </div>

                {selectedProposal.mitra_industri && (
                  <div className="col-span-full pt-2 border-t border-slate-200">
                    <span className="text-slate-400 font-bold block text-[10px] uppercase">
                      Mitra Industri / Pengguna Hasil Riset
                    </span>
                    <span className="font-bold text-blue-900 text-xs">
                      {selectedProposal.mitra_industri}
                    </span>
                  </div>
                )}

                {selectedProposal.lokasi_riset && (
                  <div className="col-span-full">
                    <span className="text-slate-400 font-bold block text-[10px] uppercase">
                      Laboratorium / Lokasi Riset
                    </span>
                    <span className="font-medium text-slate-700 text-xs">
                      {selectedProposal.lokasi_riset}
                    </span>
                  </div>
                )}
              </div>

              {/* Tim Peneliti & Mahasiswa */}
              {selectedProposal.tim_peneliti && selectedProposal.tim_peneliti.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-blue-600" />
                    Anggota Tim Peneliti & Mahasiswa Terlibat
                  </h4>
                  <div className="p-3 bg-white border border-slate-200 rounded-xl space-y-1.5">
                    <div className="flex flex-wrap gap-1.5">
                      {selectedProposal.tim_peneliti.map((member, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-medium"
                        >
                          {member}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-500 pt-1">
                      Melibatkan{' '}
                      <strong className="text-blue-700">
                        {selectedProposal.jumlah_mahasiswa || 3} Mahasiswa
                      </strong>{' '}
                      (S1/S2/S3) dalam skema MBKM Riset & Asistensi Laboratorium.
                    </div>
                  </div>
                </div>
              )}

              {/* 5-Stage Lifecycle Status */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                  <Clock3 className="w-4 h-4 text-emerald-600" />
                  Tahapan Pelaksanaan & Pencairan Dana
                </h4>
                <div className="space-y-2">
                  {[
                    { no: 1, name: 'Kontrak Pendanaan & SK Penerima', done: true, doc: 'Template_Kontrak_Pendanaan.pdf' },
                    { no: 2, name: 'Pencairan Dana Tahap I (70%)', done: selectedProposal.status.includes('Cair') || selectedProposal.status === 'Selesai', doc: 'Bukti_Transfer_Tahap1_70Persen.pdf' },
                    { no: 3, name: 'Pelaksanaan Riset & Laporan Kemajuan Monev', done: selectedProposal.status.includes('Cair') || selectedProposal.status === 'Selesai', doc: 'Laporan_Kemajuan_Monev_2026.pdf' },
                    { no: 4, name: 'Monitoring Lapangan & Pencairan Tahap II (30%)', done: selectedProposal.status === 'Selesai', doc: 'BAST_Pencairan_Tahap2_30Persen.pdf' },
                    { no: 5, name: 'Laporan Akhir & Keberlanjutan Luaran', done: selectedProposal.status === 'Selesai', doc: 'Laporan_Akuntabilitas_Akhir.pdf' },
                  ].map((stg) => (
                    <div
                      key={stg.no}
                      className={`p-3 rounded-xl border flex items-center justify-between ${
                        stg.done
                          ? 'bg-emerald-50/50 border-emerald-200 text-slate-800'
                          : 'bg-slate-50 border-slate-100 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            stg.done ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {stg.done ? '✓' : stg.no}
                        </span>
                        <span className="font-semibold text-xs">{stg.name}</span>
                      </div>
                      {stg.done && (
                        <a
                          href={`http://localhost:5000/uploads/${stg.doc}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:underline"
                        >
                          <Download className="w-3 h-3" />
                          Unduh Dokumen
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedProposal(null)}
                className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
