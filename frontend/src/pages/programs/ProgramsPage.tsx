import React, { useState, useEffect, useRef } from 'react';
import { Chart, ArcElement, Tooltip, Legend, DoughnutController } from 'chart.js';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { MOCK_PROGRAMS, ProgramItem, getProgramStages, ProgramStage } from '../../data/mockData';
import { Search, FileText, Download, CheckCircle, Clock, AlertTriangle, Eye, X, ChevronRight, Layers, FileSpreadsheet } from 'lucide-react';

Chart.register(DoughnutController, ArcElement, Tooltip, Legend);

export const ProgramsPage: React.FC = () => {
  const [programs] = useState<ProgramItem[]>(MOCK_PROGRAMS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDirektorat, setSelectedDirektorat] = useState('ALL');
  const [selectedSumberDana, setSelectedSumberDana] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  
  // Modal State
  const [selectedProgram, setSelectedProgram] = useState<ProgramItem | null>(null);
  const [modalTab, setModalTab] = useState<'timeline' | 'proposals'>('timeline');

  const chartCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  // Filtered Programs
  const filteredPrograms = programs.filter((p) => {
    const matchesSearch = p.nama_program.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.deskripsi.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.direktorat.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDir = selectedDirektorat === 'ALL' || p.direktorat === selectedDirektorat;
    const matchesDana = selectedSumberDana === 'ALL' || p.sumber_dana === selectedSumberDana;
    const matchesStatus = selectedStatus === 'ALL' || p.status.toUpperCase() === selectedStatus.toUpperCase();

    return matchesSearch && matchesDir && matchesDana && matchesStatus;
  });

  // Calculate Aggregates
  const totalCount = programs.length;
  const perumusanCount = programs.filter((p) => p.status === 'Perumusan').length;
  const pelaksanaanCount = programs.filter((p) => p.status === 'Pelaksanaan').length;
  const selesaiCount = programs.filter((p) => p.status === 'Selesai').length;

  // Breakdown Anggaran per Direktorat
  const dirBudgetMap: Record<string, number> = {};
  programs.forEach((p) => {
    dirBudgetMap[p.direktorat] = (dirBudgetMap[p.direktorat] || 0) + p.total_anggaran;
  });
  const totalAllBudget = Object.values(dirBudgetMap).reduce((a, b) => a + b, 0);

  // Breakdown Program Count per Direktorat
  const dirCountMap: Record<string, number> = {};
  programs.forEach((p) => {
    dirCountMap[p.direktorat] = (dirCountMap[p.direktorat] || 0) + 1;
  });

  // Initialize Donut Chart
  useEffect(() => {
    if (!chartCanvasRef.current) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const labels = Object.keys(dirBudgetMap);
    const data = Object.values(dirBudgetMap);
    const colors = ['#0284c7', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

    chartInstanceRef.current = new Chart(chartCanvasRef.current, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: colors.slice(0, labels.length),
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label: (item) => {
                const val = Number(item.raw) || 0;
                return ` Rp ${(val / 1e9).toFixed(2)} Miliar`;
              },
            },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
      }
    };
  }, [programs]);

  const openProgramModal = (prog: ProgramItem) => {
    setSelectedProgram(prog);
    setModalTab('timeline');
  };

  const closeModal = () => {
    setSelectedProgram(null);
  };

  const formatRupiah = (num: number) => {
    return 'Rp ' + num.toLocaleString('id-ID');
  };

  return (
    <DashboardLayout>
      {/* Header Halaman */}
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Dashboard & Direktori Program
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Kementerian Pendidikan Tinggi, Sains, dan Teknologi × Lembaga Pengelola Dana Pendidikan
        </p>
      </div>

      {/* 1. SECTION: METRIC CARDS */}
      <section className="space-y-6">
        <div className="text-xs font-bold text-slate-500 tracking-wider uppercase">
          DASHBOARD PROGRAM
        </div>

        {/* 4 Top Metric Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: TOTAL PROGRAM */}
          <div className="p-5 rounded-2xl shadow-sm text-white relative overflow-hidden flex flex-col justify-between h-32 bg-gradient-to-br from-blue-900 to-blue-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
                TOTAL PROGRAM
              </span>
              <div className="text-4xl font-extrabold mt-1">{totalCount}</div>
            </div>
            <span className="text-xs text-blue-200">seluruh direktorat</span>
          </div>

          {/* Card 2: PERUMUSAN */}
          <div className="p-5 rounded-2xl shadow-sm text-white relative overflow-hidden flex flex-col justify-between h-32 bg-gradient-to-br from-rose-900 to-rose-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-red-100">
                PERUMUSAN
              </span>
              <div className="text-4xl font-extrabold mt-1">{perumusanCount}</div>
            </div>
            <span className="text-xs text-red-200">program</span>
          </div>

          {/* Card 3: PELAKSANAAN */}
          <div className="p-5 rounded-2xl shadow-sm text-white relative overflow-hidden flex flex-col justify-between h-32 bg-gradient-to-br from-amber-900 to-amber-700">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-amber-100">
                PELAKSANAAN
              </span>
              <div className="text-4xl font-extrabold mt-1">{pelaksanaanCount}</div>
            </div>
            <span className="text-xs text-amber-100">program</span>
          </div>

          {/* Card 4: SELESAI */}
          <div className="p-5 rounded-2xl shadow-sm text-white relative overflow-hidden flex flex-col justify-between h-32 bg-gradient-to-br from-emerald-950 to-emerald-800">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-emerald-100">
                SELESAI
              </span>
              <div className="text-4xl font-extrabold mt-1">{selesaiCount}</div>
            </div>
            <div className="flex items-center justify-between text-xs text-emerald-200">
              <span>program</span>
              <button
                onClick={() => setSelectedStatus('SELESAI')}
                className="hover:text-white font-semibold flex items-center gap-1 cursor-pointer"
              >
                Detail &rarr;
              </button>
            </div>
          </div>
        </div>

        {/* 2 Middle Widget Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Widget 1: Sebaran Anggaran per Direktorat */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 text-sm mb-4">
              Sebaran Anggaran per Direktorat
            </h3>
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="w-36 h-36 relative shrink-0">
                <canvas ref={chartCanvasRef}></canvas>
              </div>
              <div className="flex-1 w-full space-y-2.5">
                {Object.entries(dirBudgetMap).map(([dirName, budget], idx) => {
                  const percentage = totalAllBudget > 0 ? ((budget / totalAllBudget) * 100).toFixed(1) : '0';
                  const colors = ['bg-sky-500', 'bg-emerald-500', 'bg-amber-500'];
                  return (
                    <div key={dirName} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full ${colors[idx % colors.length]}`}></span>
                        <span className="font-semibold text-slate-700">{dirName}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900">{percentage}%</span>
                        <span className="text-slate-400 text-[10px] ml-1">
                          ({(budget / 1e9).toFixed(1)} M)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Widget 2: Program Per Direktorat */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 text-sm mb-2">
              Program Per Direktorat
            </h3>
            <div className="space-y-3.5">
              {Object.entries(dirCountMap).map(([dirName, count]) => {
                const percent = (count / totalCount) * 100;
                return (
                  <div key={dirName} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-slate-700">{dirName}</span>
                      <span className="text-blue-700 font-bold">{count} Program</span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all duration-500"
                        style={{ width: `${percent}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. SECTION: PROGRAM DIRECTORY TABLE */}
      <section className="mt-8 bg-slate-200/60 p-6 rounded-3xl border border-slate-200">
        <div className="text-xs font-bold text-slate-500 tracking-wider uppercase mb-4">
          PROGRAM DIRECTORY
        </div>

        {/* Filters Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative min-w-[280px] flex-1 max-w-md">
              <input
                type="text"
                placeholder="Cari nama program, deskripsi, direktorat..."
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

            {/* Filter Sumber Dana */}
            <select
              value={selectedSumberDana}
              onChange={(e) => setSelectedSumberDana(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            >
              <option value="ALL">Semua Sumber Dana</option>
              <option value="DAPT">DAPT</option>
              <option value="DAPL">DAPL</option>
              <option value="DA">DA</option>
            </select>

            {/* Filter Status */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            >
              <option value="ALL">Semua Status</option>
              <option value="PERUMUSAN">Perumusan</option>
              <option value="PELAKSANAAN">Pelaksanaan</option>
              <option value="SELESAI">Selesai</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 font-semibold">
            Menampilkan <strong className="text-slate-800">{filteredPrograms.length}</strong> dari {programs.length} program
          </div>
        </div>

        {/* Programs Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3.5 w-12 text-center">No</th>
                  <th className="px-4 py-3.5">Nama Program</th>
                  <th className="px-4 py-3.5">Direktorat</th>
                  <th className="px-4 py-3.5">Sumber Dana</th>
                  <th className="px-4 py-3.5">Total Anggaran</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 w-32">Progress</th>
                  <th className="px-4 py-3.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPrograms.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                      Tidak ada data program yang sesuai dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredPrograms.map((prog, index) => {
                    return (
                      <tr
                        key={prog.id}
                        onClick={() => openProgramModal(prog)}
                        className="hover:bg-blue-50/60 transition-colors cursor-pointer group"
                      >
                        <td className="px-4 py-4 text-center font-bold text-slate-400">
                          {index + 1}
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-bold text-slate-900 text-sm group-hover:text-blue-700 transition-colors">
                            {prog.nama_program}
                          </div>
                          <div className="text-slate-500 text-[11px] line-clamp-1 mt-0.5">
                            {prog.deskripsi}
                          </div>
                          {prog.is_overdue && (
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                              <AlertTriangle className="w-3 h-3" />
                              Overdue / Terhambat di Tahap Review
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold text-[11px] border border-blue-200">
                            {prog.direktorat}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-semibold text-[11px] border border-purple-200">
                            {prog.sumber_dana}
                          </span>
                        </td>
                        <td className="px-4 py-4 font-bold text-slate-800">
                          {formatRupiah(prog.total_anggaran)}
                        </td>
                        <td className="px-4 py-4">
                          {prog.status === 'Selesai' && (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                              Selesai
                            </span>
                          )}
                          {prog.status === 'Pelaksanaan' && (
                            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                              Pelaksanaan
                            </span>
                          )}
                          {prog.status === 'Perumusan' && (
                            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold text-[11px]">
                              Perumusan
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                              <span>{prog.progress_percentage}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  prog.progress_percentage === 100
                                    ? 'bg-emerald-500'
                                    : prog.is_overdue
                                    ? 'bg-red-500'
                                    : 'bg-blue-600'
                                }`}
                                style={{ width: `${prog.progress_percentage}%` }}
                              ></div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openProgramModal(prog);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3. DRILLDOWN MODAL: 19-STAGE TIMELINE & 10 PROPOSALS */}
      {selectedProgram && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-700 text-xs font-bold">
                    {selectedProgram.direktorat}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-100 text-purple-700 text-xs font-bold">
                    {selectedProgram.sumber_dana}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    TA {selectedProgram.tahun_pelaksanaan}
                  </span>
                </div>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {selectedProgram.nama_program}
                </h2>
                <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
                  {selectedProgram.deskripsi}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Tabs Bar */}
            <div className="flex border-b border-slate-200 px-6 gap-6 bg-white">
              <button
                onClick={() => setModalTab('timeline')}
                className={`py-3.5 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
                  modalTab === 'timeline'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Clock className="w-4 h-4" />
                Timeline 19 Tahapan Pelaksanaan
              </button>
              <button
                onClick={() => setModalTab('proposals')}
                className={`py-3.5 text-xs font-bold border-b-2 transition flex items-center gap-2 cursor-pointer ${
                  modalTab === 'proposals'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Layers className="w-4 h-4" />
                Daftar 10 Proposal Terlampir ({selectedProgram.proposals.length})
              </button>
            </div>

            {/* Modal Content Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {modalTab === 'timeline' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span>
                      Progress Tahapan: <strong>{selectedProgram.progress_percentage}%</strong>
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Standar SOP 19 Tahapan Ditjen Risbang × LPDP
                    </span>
                  </div>

                  {/* 19-Stage Timeline List */}
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                    {getProgramStages(selectedProgram.current_stage_order, selectedProgram.is_overdue).map((stage) => {
                      return (
                        <div key={stage.order} className="relative group">
                          {/* Dot Indicator */}
                          <div
                            className={`absolute -left-[27px] top-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                              stage.status === 'COMPLETED'
                                ? 'bg-emerald-500 text-white'
                                : stage.status === 'IN_PROGRESS'
                                ? stage.isOverdue
                                  ? 'bg-red-500 text-white animate-pulse'
                                  : 'bg-blue-600 text-white animate-bounce'
                                : 'bg-slate-300 text-slate-600'
                            }`}
                          >
                            {stage.status === 'COMPLETED' ? '✓' : stage.order}
                          </div>

                          {/* Stage Content Card */}
                          <div
                            className={`p-4 rounded-2xl border transition-all ${
                              stage.status === 'IN_PROGRESS'
                                ? 'bg-blue-50/50 border-blue-300 shadow-sm'
                                : stage.status === 'COMPLETED'
                                ? 'bg-white border-slate-200'
                                : 'bg-slate-50/50 border-slate-100 opacity-60'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-bold text-slate-900">
                                  Tahap {stage.order}: {stage.name}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                  {stage.category}
                                </span>
                              </div>
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                  stage.status === 'COMPLETED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : stage.status === 'IN_PROGRESS'
                                    ? stage.isOverdue
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-blue-100 text-blue-800'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {stage.status === 'COMPLETED'
                                  ? 'Selesai'
                                  : stage.status === 'IN_PROGRESS'
                                  ? stage.isOverdue
                                    ? '⚠️ Terhambat / Overdue'
                                    : 'Sedang Berjalan'
                                  : 'Belum Mulai'}
                              </span>
                            </div>

                            <p className="text-xs text-slate-500 mt-1">{stage.notes}</p>

                            {/* Document Download Link */}
                            {stage.documentFile && (
                              <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                                <div className="flex items-center gap-1.5 text-xs text-blue-700 font-semibold">
                                  <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
                                  <span>{stage.documentFile}</span>
                                </div>
                                <a
                                  href={`http://localhost:5000/uploads/${stage.documentFile}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold transition"
                                >
                                  <Download className="w-3 h-3" />
                                  Unduh Dokumen
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {modalTab === 'proposals' && (
                <div className="space-y-3">
                  <div className="text-xs text-slate-500">
                    Daftar proposal riset yang disetujui dalam program{' '}
                    <strong className="text-slate-800">{selectedProgram.nama_program}</strong>:
                  </div>

                  <div className="space-y-2.5">
                    {selectedProgram.proposals.map((prop, idx) => {
                      return (
                        <div
                          key={idx}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2.5"
                        >
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center shrink-0">
                                {prop.no || idx + 1}
                              </span>
                              <h4 className="font-bold text-xs text-slate-900">{prop.judul}</h4>
                            </div>
                            <div className="flex items-center gap-2 pl-8 sm:pl-0">
                              <span className="font-extrabold text-xs text-slate-900">
                                {formatRupiah(prop.dana)}
                              </span>
                              <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                {prop.status}
                              </span>
                            </div>
                          </div>

                          {/* Ringkasan Proposal */}
                          <div className="pl-8 text-slate-600 text-xs leading-relaxed bg-white/70 p-2.5 rounded-xl border border-slate-200/60">
                            <strong className="text-slate-800 text-[11px] block mb-0.5">Ringkasan Penelitian:</strong>
                            {prop.ringkasan}
                          </div>

                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 pl-8">
                            <span>Ketua: <strong className="text-slate-700">{prop.peneliti}</strong></span>
                            <span>•</span>
                            <span>PT: <strong className="text-slate-700">{prop.pt}</strong></span>
                            <span>•</span>
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-200">
                              {prop.tag}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold text-[10px] border border-purple-200">
                              {prop.output}
                            </span>
                            {prop.target_luaran_detail && (
                              <span className="text-[10px] text-slate-600 italic">
                                ({prop.target_luaran_detail})
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={closeModal}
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
