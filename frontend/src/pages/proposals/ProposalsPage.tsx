import React, { useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { MOCK_PROGRAMS, ProposalItem } from '../../data/mockData';
import { Search, Eye, X, CheckCircle, Clock, AlertCircle, FileText, Download, Building2, User } from 'lucide-react';

export const ProposalsPage: React.FC = () => {
  // Collect all proposals across all programs
  const allProposals: (ProposalItem & { program_name: string; direktorat: string; sumber_dana: string })[] = [];
  MOCK_PROGRAMS.forEach((p) => {
    p.proposals.forEach((prop, idx) => {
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
      p.program_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDir = selectedDirektorat === 'ALL' || p.direktorat === selectedDirektorat;
    const matchesPT = selectedPT === 'ALL' || p.pt === selectedPT;
    const matchesOutput = selectedOutput === 'ALL' || p.output === selectedOutput;

    return matchesSearch && matchesDir && matchesPT && matchesOutput;
  });

  // Calculate Aggregates
  const totalProposalCount = allProposals.length;
  const totalResearchers = Array.from(new Set(allProposals.map((p) => p.peneliti))).length;
  const totalUniversities = uniquePTs.length;
  const totalBudgetRequested = allProposals.reduce((a, b) => a + b.dana, 0);
  const totalDisbursed = allProposals
    .filter((p) => p.status.includes('Cair') || p.status === 'Selesai')
    .reduce((a, b) => a + b.dana * 0.7, 0);
  const disbursementPercentage = totalBudgetRequested > 0 ? ((totalDisbursed / totalBudgetRequested) * 100).toFixed(0) : '0';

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

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: TOTAL PROPOSAL */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-gradient-to-br from-blue-900 to-blue-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
                PROPOSAL AKTIF
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalProposalCount}</div>
            </div>
            <span className="text-xs text-blue-200">5 program strategis</span>
          </div>

          {/* Card 2: PENELITI TERLIBAT */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-gradient-to-br from-indigo-900 to-indigo-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-indigo-100">
                PENELITI TERLIBAT
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalResearchers}</div>
            </div>
            <span className="text-xs text-indigo-200">dosen & periset nasional</span>
          </div>

          {/* Card 3: PERGURUAN TINGGI */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-gradient-to-br from-teal-900 to-teal-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-teal-100">
                PERGURUAN TINGGI
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalUniversities}</div>
            </div>
            <span className="text-xs text-teal-200">PTNBH & PTN se-Indonesia</span>
          </div>

          {/* Card 4: REALISASI PENCAIRAN */}
          <div className="p-5 rounded-2xl shadow-sm text-white flex flex-col justify-between h-32 bg-gradient-to-br from-emerald-950 to-emerald-800">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-emerald-100">
                PROGRESS PENCAIRAN
              </span>
              <div className="text-4xl font-extrabold mt-1">{disbursementPercentage}%</div>
            </div>
            <div className="flex items-center justify-between text-xs text-emerald-200">
              <span>{formatRupiah(totalDisbursed)}</span>
              <span className="font-semibold text-[10px]">dari {formatRupiah(totalBudgetRequested)}</span>
            </div>
          </div>
        </div>

        {/* Financial Progress Widget */}
        <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Status Realisasi Anggaran Proposal (Tahap I 70% & Tahap II 30%)</span>
            <span className="text-blue-700">{formatRupiah(totalDisbursed)} / {formatRupiah(totalBudgetRequested)}</span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
            <div
              className="bg-emerald-500 h-full transition-all duration-500"
              style={{ width: `${disbursementPercentage}%` }}
              title="Tahap I Dicairkan (70%)"
            ></div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              Dana Tersalurkan (Tahap 1 / Selesai): <strong>{formatRupiah(totalDisbursed)}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300"></span>
              Sisa Komitmen Tahap 2: <strong>{formatRupiah(totalBudgetRequested - totalDisbursed)}</strong>
            </span>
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
                placeholder="Cari judul proposal, peneliti, perguruan tinggi..."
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
              <option value="ALL">Semua Jenis Luaran</option>
              <option value="PATEN">Paten</option>
              <option value="PROTOTIPE">Prototipe</option>
              <option value="PUBLIKASI_JURNAL">Publikasi Jurnal</option>
              <option value="KEBIJAKAN">Kebijakan</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 font-semibold">
            Menampilkan <strong className="text-slate-800">{filteredProposals.length}</strong> dari {totalProposalCount} proposal
          </div>
        </div>

        {/* Proposals Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3.5 w-12 text-center">No</th>
                  <th className="px-4 py-3.5 min-w-[240px]">Judul & Peneliti</th>
                  <th className="px-4 py-3.5">Perguruan Tinggi</th>
                  <th className="px-4 py-3.5">Program Payung</th>
                  <th className="px-4 py-3.5">Dana Usulan</th>
                  <th className="px-4 py-3.5">Luaran</th>
                  <th className="px-4 py-3.5">Status Tahapan</th>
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
                        <div className="text-slate-500 text-[11px] mt-0.5 flex items-center gap-1.5">
                          <User className="w-3 h-3 text-slate-400" />
                          <span>{prop.peneliti}</span>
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
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-200">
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

      {/* 3. PROPOSAL DRILLDOWN MODAL */}
      {selectedProposal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold">
                    {selectedProposal.direktorat}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 text-xs font-bold">
                    {selectedProposal.output}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-700 text-xs font-bold">
                    {selectedProposal.tag}
                  </span>
                </div>
                <h2 className="text-base font-extrabold text-slate-900 mt-2">
                  {selectedProposal.judul}
                </h2>
              </div>
              <button
                onClick={() => setSelectedProposal(null)}
                className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">KETUA PENELITI</span>
                  <span className="font-extrabold text-slate-800">{selectedProposal.peneliti}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">PERGURUAN TINGGI</span>
                  <span className="font-extrabold text-slate-800">{selectedProposal.pt}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">PROGRAM PAYUNG</span>
                  <span className="font-extrabold text-slate-800">{selectedProposal.program_name}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">TOTAL PENDANAAN</span>
                  <span className="font-extrabold text-emerald-700 text-sm">
                    {formatRupiah(selectedProposal.dana)}
                  </span>
                </div>
              </div>

              {/* 5-Stage Proposal Lifecycle */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 text-xs">Tahapan Pelaksanaan & Pencairan Dana</h4>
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
                        stg.done ? 'bg-emerald-50/50 border-emerald-200 text-slate-800' : 'bg-slate-50 border-slate-100 text-slate-400'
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
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline"
                        >
                          <Download className="w-3 h-3" />
                          Dokumen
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
