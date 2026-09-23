import React, { useState, useEffect, useRef } from 'react';
import { Chart, ArcElement, Tooltip, Legend, DoughnutController } from 'chart.js';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ProgramItem, getProgramStages, ProgramStage, formatIndoDate } from '../../data/mockData';
import { usePrograms } from '../../context/ProgramContext';
import {
  Search,
  FileText,
  Download,
  Clock,
  AlertTriangle,
  Eye,
  X,
  Layers,
  Calendar,
  CalendarCheck,
  ShieldCheck,
  FileCheck,
  AlertCircle,
  CheckCircle2,
  FolderCheck,
} from 'lucide-react';

Chart.register(DoughnutController, ArcElement, Tooltip, Legend);

export const ProgramsPage: React.FC = () => {
  const { programs } = usePrograms();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDirektorat, setSelectedDirektorat] = useState('ALL');
  const [selectedSumberDana, setSelectedSumberDana] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  
  // Modal State
  const [selectedProgram, setSelectedProgram] = useState<ProgramItem | null>(null);
  const [modalTab, setModalTab] = useState<'timeline' | 'proposals'>('timeline');

  // Supervisor Document Inspection State
  const [selectedDocumentForInspection, setSelectedDocumentForInspection] = useState<{ program: ProgramItem; stage: ProgramStage } | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'TERVERIFIKASI' | 'MENUNGGU_REVISI' | 'CATATAN_PEMERIKSA'>('TERVERIFIKASI');
  const [supervisorNotes, setSupervisorNotes] = useState<string>('Dokumen telah diperiksa dan sesuai dengan ketentuan SOP serta KAK Program.');
  const [auditNotification, setAuditNotification] = useState<string | null>(null);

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

  // Budget and Realization data per Direktorat
  const budgetStats = [
    { code: 'DPPM', name: 'DPPM', anggaran: 15.1, realisasi: 13.0, color: '#1d4ed8', lightColor: '#93c5fd' },
    { code: 'DBTPP', name: 'Bina Talenta Litbang', anggaran: 13.7, realisasi: 12.0, color: '#eab308', lightColor: '#fef08a' },
    { code: 'DHK', name: 'Hilirisasi & Kemitraan', anggaran: 9.9, realisasi: 9.9, color: '#0284c7', lightColor: '#bae6fd' },
  ];

  const totalAnggaranAll = budgetStats.reduce((a, b) => a + b.anggaran, 0);
  const totalRealisasiAll = budgetStats.reduce((a, b) => a + b.realisasi, 0);

  // Program Breakdown per Direktorat (Status Distribution for Stacked Bars)
  const dirProgressStats = [
    {
      code: 'DPPM',
      name: 'DPPM',
      total: 3,
      perumusan: 1,
      pelaksanaan: 1,
      selesai: 1,
    },
    {
      code: 'DBTPP',
      name: 'Bina Talenta Litbang',
      total: 2,
      perumusan: 0,
      pelaksanaan: 2,
      selesai: 0,
    },
    {
      code: 'DHK',
      name: 'Hilirisasi & Kemitraan',
      total: 3,
      perumusan: 1,
      pelaksanaan: 1,
      selesai: 1,
    },
  ];

  // Initialize Pie / Donut Chart with 6 overlay slices in 3 color shades
  useEffect(() => {
    if (!chartCanvasRef.current) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    // 6 slices: Realisasi vs Sisa Pagu for each of the 3 Direktorat
    const labels = [
      'DPPM (Realisasi)',
      'DPPM (Sisa Pagu)',
      'DBTPP (Realisasi)',
      'DBTPP (Sisa Pagu)',
      'DHK (Realisasi)',
      'DHK (Sisa Pagu)',
    ];

    const data = [
      13.0, // DPPM Realisasi
      2.1,  // DPPM Sisa Pagu (15.1 - 13.0)
      12.0, // DBTPP Realisasi
      1.7,  // DBTPP Sisa Pagu (13.7 - 12.0)
      9.9,  // DHK Realisasi
      0.0,  // DHK Sisa Pagu (9.9 - 9.9)
    ];

    const backgroundColors = [
      '#1d4ed8', // DPPM Realisasi (Deep Blue)
      '#60a5fa', // DPPM Sisa (Light Blue)
      '#eab308', // DBTPP Realisasi (Yellow)
      '#fde047', // DBTPP Sisa (Light Yellow)
      '#0284c7', // DHK Realisasi (Sky Blue)
      '#7dd3fc', // DHK Sisa (Light Sky Blue)
    ];

    chartInstanceRef.current = new Chart(chartCanvasRef.current, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data,
            backgroundColor: backgroundColors,
            borderWidth: 2,
            borderColor: '#ffffff',
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            callbacks: {
              label: (item) => {
                const val = Number(item.raw) || 0;
                return ` ${item.label}: Rp ${val.toFixed(1)} Miliar`;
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
  }, []);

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
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
          Dashboard & Direktori Program
        </h1>
      </div>

      {/* 1. SECTION: METRIC CARDS */}
      <section className="space-y-6">
        <div className="text-sm font-bold text-slate-500 tracking-wider uppercase">
          DASHBOARD PROGRAM
        </div>

        {/* 4 Top Metric Summary Cards (Sesuai Gambar Mockup) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: TOTAL PROGRAM */}
          <div className="p-5 rounded-2xl shadow-md text-white flex flex-col justify-between h-32 bg-gradient-to-br from-[#164fd1] via-[#123da8] to-[#0b286f]">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-blue-100">
                TOTAL PROGRAM
              </span>
              <div className="text-4xl font-black mt-1">8</div>
              <div className="text-4xl font-black mt-1">{totalCount}</div>
            </div>
            <div className="flex items-center justify-between text-xs text-blue-100 font-medium">
              <span>seluruh direktorat</span>
              <button
                onClick={() => {
                  setSelectedStatus('ALL');
                  setSelectedDirektorat('ALL');
                }}
                className="text-white hover:text-[#102f78] font-bold flex items-center gap-1 cursor-pointer"
              >
                Detail &rarr;
              </button>
            </div>
          </div>

          {/* Card 2: PERUMUSAN */}
          <div className="p-5 rounded-2xl shadow-md text-white flex flex-col justify-between h-32 bg-gradient-to-br from-[#e64545] via-[#bd2028] to-[#780f19]">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-red-100">
                PERUMUSAN
              </span>
              <div className="text-4xl font-black mt-1">2</div>
              <div className="text-4xl font-black mt-1">{perumusanCount}</div>
            </div>
            <div className="flex items-center justify-between text-xs text-red-100 font-medium">
              <span>program</span>
              <button
                onClick={() => setSelectedStatus('PERUMUSAN')}
                className="text-white hover:text-[#102f78] font-bold flex items-center gap-1 cursor-pointer"
              >
                Detail &rarr;
              </button>
            </div>
          </div>

          {/* Card 3: PELAKSANAAN */}
          <div className="p-5 rounded-2xl shadow-md text-white flex flex-col justify-between h-32 bg-gradient-to-br from-[#d5d936] via-[#a8a914] to-[#626400]">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-amber-100">
                PELAKSANAAN
              </span>
              <div className="text-4xl font-black mt-1">4</div>
              <div className="text-4xl font-black mt-1">{pelaksanaanCount}</div>
            </div>
            <div className="flex items-center justify-between text-xs text-amber-100 font-medium">
              <span>program</span>
              <button
                onClick={() => setSelectedStatus('PELAKSANAAN')}
                className="text-white hover:text-[#102f78] font-bold flex items-center gap-1 cursor-pointer"
              >
                Detail &rarr;
              </button>
            </div>
          </div>

          {/* Card 4: SELESAI */}
          <div className="p-5 rounded-2xl shadow-md text-white flex flex-col justify-between h-32 bg-gradient-to-br from-[#10b963] via-[#078545] to-[#03572f]">
            <div>
              <span className="text-[11px] font-bold tracking-wider uppercase text-emerald-100">
                SELESAI
              </span>
              <div className="text-4xl font-black mt-1">2</div>
              <div className="text-4xl font-black mt-1">{selesaiCount}</div>
            </div>
            <div className="flex items-center justify-between text-xs text-emerald-100 font-medium">
              <span>program</span>
              <button
                onClick={() => setSelectedStatus('SELESAI')}
                className="text-white hover:text-[#102f78] font-bold flex items-center gap-1 cursor-pointer"
              >
                Detail &rarr;
              </button>
            </div>
          </div>
        </div>

        {/* 2 Middle Widget Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Widget 1: Sebaran Anggaran per Direktorat (Overlay Pie/Donut Chart & 2 Columns) */}
          <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 text-base mb-4">
              Sebaran Anggaran per Direktorat
            </h3>
            
            <div className="flex flex-col sm:flex-row items-center gap-5">
              {/* Donut Chart with Overlay Shades */}
              <div className="w-36 h-36 relative shrink-0">
                <canvas ref={chartCanvasRef}></canvas>
              </div>

              {/* 2-Column Legend Table (Anggaran vs Realisasi) */}
              <div className="flex-1 w-full grid grid-cols-2 gap-4 text-sm">
                {/* Column 1: Anggaran */}
                <div>
                  <span className="font-bold text-slate-500 block mb-2 text-xs">Anggaran</span>
                  <div className="space-y-1.5">
                    {budgetStats.map((item) => (
                      <div key={item.code} className="flex items-center justify-between">
                        <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0"></span>
                          {item.code}
                        </span>
                        <span className="font-bold text-slate-900 text-xs">
                          Rp {item.anggaran.toFixed(1)} M
                        </span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-bold">
                      <span className="text-slate-500 text-xs">Total</span>
                      <span className="text-slate-900 text-xs">
                        Rp {totalAnggaranAll.toFixed(1)} M
                      </span>
                    </div>
                  </div>
                </div>

                {/* Column 2: Realisasi */}
                <div>
                  <span className="font-bold text-slate-500 block mb-2 text-xs">Realisasi</span>
                  <div className="space-y-1.5">
                    {budgetStats.map((item) => (
                      <div key={item.code} className="flex items-center justify-between">
                        <span className="text-slate-600 flex items-center gap-1.5 font-medium">
                          <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>
                          {item.code}
                        </span>
                        <span className="font-bold text-slate-900 text-xs">
                          Rp {item.realisasi.toFixed(item.realisasi % 1 === 0 ? 0 : 1)} M
                        </span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between font-bold">
                      <span className="text-slate-500 text-xs">Total Realisasi</span>
                      <span className="text-slate-900 text-xs">
                        Rp {totalRealisasiAll.toFixed(1)} M
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Widget 2: Program Per Direktorat (Stacked Bar dengan Urutan Status) */}
          <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
            <h3 className="font-extrabold text-slate-900 text-base mb-4">
              Program Per Direktorat
            </h3>
            
            <div className="space-y-4">
              {dirProgressStats.map((dir) => {
                const totalInDir = dir.total;
                const pPerumusan = (dir.perumusan / totalInDir) * 100;
                const pPelaksanaan = (dir.pelaksanaan / totalInDir) * 100;
                const pSelesai = (dir.selesai / totalInDir) * 100;

                return (
                  <div key={dir.code} className="flex items-center gap-3">
                    {/* Left Pill with Blue Capsule */}
                    <div className="w-40 sm:w-44 shrink-0 bg-[#0044ee] text-white text-sm font-bold px-3.5 py-1.5 rounded-full text-center truncate shadow-sm">
                      {dir.name}
                    </div>

                    {/* Stacked Horizontal Bar Container */}
                    <div className="flex-1 flex flex-col">
                      <div className="relative w-full h-7 bg-[#0044ee] rounded-full p-1 flex items-center shadow-inner">
                        {/* Segment 1: Perumusan (Red) */}
                        {dir.perumusan > 0 && (
                          <div
                            className="h-full bg-[#ef4444] rounded-l-full flex items-center justify-center text-xs font-black transition-all"
                            style={{ width: `${pPerumusan}%` }}
                            title={`Perumusan: ${dir.perumusan} program`}
                          ></div>
                        )}

                        {/* Segment 2: Pelaksanaan (Yellow) */}
                        {dir.pelaksanaan > 0 && (
                          <div
                            className={`h-full bg-[#eab308] flex items-center justify-center text-xs font-black transition-all ${
                              dir.perumusan === 0 ? 'rounded-l-full' : ''
                            } ${dir.selesai === 0 ? 'rounded-r-full' : ''}`}
                            style={{ width: `${pPelaksanaan}%` }}
                            title={`Pelaksanaan: ${dir.pelaksanaan} program`}
                          ></div>
                        )}

                        {/* Segment 3: Selesai (Green) */}
                        {dir.selesai > 0 && (
                          <div
                            className="h-full bg-[#22c55e] rounded-r-full flex items-center justify-center text-xs font-black transition-all"
                            style={{ width: `${pSelesai}%` }}
                            title={`Selesai: ${dir.selesai} program`}
                          ></div>
                        )}

                        {/* Total Count inside Right Pill of Bar */}
                        <div className="absolute right-3 text-white font-extrabold text-sm">
                          {dir.total}
                        </div>
                      </div>

                      {/* Number Labels Below Bar Segments */}
                      <div className="flex text-xs font-bold text-slate-700 px-2 mt-0.5">
                        {dir.perumusan > 0 && (
                          <div style={{ width: `${pPerumusan}%` }} className="text-center">
                            {dir.perumusan}
                          </div>
                        )}
                        {dir.pelaksanaan > 0 && (
                          <div style={{ width: `${pPelaksanaan}%` }} className="text-center">
                            {dir.pelaksanaan}
                          </div>
                        )}
                        {dir.selesai > 0 && (
                          <div style={{ width: `${pSelesai}%` }} className="text-center">
                            {dir.selesai}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Detail Link */}
                    <button
                      onClick={() => setSelectedDirektorat(dir.name)}
                      className="shrink-0 cursor-pointer rounded-md bg-white px-2 py-1 text-sm font-bold text-[#174699] hover:bg-[#102f78] hover:text-white"
                    >
                      Detail &rarr;
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 2. SECTION: PROGRAM DIRECTORY TABLE */}
      <section className="mt-8 bg-slate-200/60 p-6 rounded-3xl border border-slate-200">
        <div className="text-sm font-bold text-slate-500 tracking-wider uppercase mb-4">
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
                className="w-full bg-white border border-slate-200 text-base rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
            </div>

            {/* Filter Direktorat */}
            <select
              value={selectedDirektorat}
              onChange={(e) => setSelectedDirektorat(e.target.value)}
              className="bg-white border border-slate-200 text-sm rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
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

          <div className="text-sm text-slate-500 font-semibold">
            Menampilkan <strong className="text-slate-800">{filteredPrograms.length}</strong> dari {programs.length} program
          </div>
        </div>

        {/* Programs Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-xs">
                <tr>
                  <th className="px-4 py-3.5 w-12 text-center">No</th>
                  <th className="px-4 py-3.5">Nama Program</th>
                  <th className="px-4 py-3.5">Direktorat</th>
                  <th className="px-4 py-3.5">Sumber Dana</th>
                  <th className="px-4 py-3.5">Total Anggaran</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 w-28">Progress</th>
                  <th className="px-4 py-3.5 text-center">Berkas Bukti</th>
                  <th className="px-4 py-3.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPrograms.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-12 text-center text-slate-400">
                      Tidak ada data program yang sesuai dengan filter pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredPrograms.map((prog, index) => {
                    const allStgs = getProgramStages(prog);
                    const docCount = allStgs.filter((s) => !!s.documentFile).length;
                    const totalStgs = allStgs.length;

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
                          <div className="font-bold text-slate-900 text-base group-hover:text-blue-700 transition-colors">
                            {prog.nama_program}
                          </div>
                          <div className="text-slate-500 text-xs line-clamp-1 mt-0.5">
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
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold text-xs border border-blue-200">
                            {prog.direktorat}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-semibold text-xs border border-purple-200">
                            {prog.sumber_dana}
                          </span>
                        </td>
                        <td className="px-4 py-4 font-bold text-slate-800">
                          {formatRupiah(prog.total_anggaran)}
                        </td>
                        <td className="px-4 py-4">
                          {prog.status === 'Selesai' && (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs">
                              Selesai
                            </span>
                          )}
                          {prog.status === 'Pelaksanaan' && (
                            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-xs">
                              Pelaksanaan
                            </span>
                          )}
                          {prog.status === 'Perumusan' && (
                            <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-bold text-xs">
                              Perumusan
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold text-slate-600">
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
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              docCount === totalStgs
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : docCount > 0
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            <FileCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>{docCount}/{totalStgs} Berkas</span>
                          </span>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openProgramModal(prog);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-[#174699] font-semibold text-sm shadow-sm transition hover:bg-[#102f78] hover:text-white"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail & Audit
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
                      Progress Tahapan: <strong>{selectedProgram.progress_percentage}%</strong> ({getProgramStages(selectedProgram).length} Tahapan)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Standar SOP & Tahapan Program Ditjen Risbang × LPDP
                    </span>
                  </div>

                  {/* SOP & Custom Timeline List */}
                  <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                    {getProgramStages(selectedProgram).map((stage) => {
                      const isCompleted = !!stage.actualDate;
                      const isLateCompleted = isCompleted && stage.actualDate! > stage.targetDate;
                      const isOverdueUncompleted = !isCompleted && '2026-09-22' > stage.targetDate;
                      const isCurrent = selectedProgram.current_stage_order === stage.order;

                      return (
                        <div key={stage.order} className="relative group">
                          {/* Dot Indicator */}
                          <div
                            className={`absolute -left-[27px] top-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                              isCompleted
                                ? isLateCompleted
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-emerald-500 text-white'
                                : isOverdueUncompleted
                                ? 'bg-red-500 text-white animate-pulse'
                                : isCurrent
                                ? 'bg-blue-600 text-white animate-bounce'
                                : stage.isCustom
                                ? 'bg-purple-500 text-white'
                                : 'bg-slate-300 text-slate-600'
                            }`}
                          >
                            {isCompleted ? '✓' : stage.order}
                          </div>

                          {/* Stage Content Card */}
                          <div
                            className={`p-4 rounded-2xl border transition-all ${
                              isOverdueUncompleted
                                ? 'bg-red-50/40 border-red-300 shadow-xs'
                                : isCurrent
                                ? 'bg-blue-50/50 border-blue-300 shadow-xs'
                                : stage.isCustom
                                ? 'bg-purple-50/30 border-purple-200'
                                : isCompleted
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
                                {stage.isCustom && (
                                  <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-extrabold">
                                    Tahap Tambahan
                                  </span>
                                )}
                              </div>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                  isCompleted
                                    ? isLateCompleted
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                    : isOverdueUncompleted
                                    ? 'bg-red-100 text-red-800 font-extrabold animate-pulse'
                                    : isCurrent
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {isCompleted
                                  ? isLateCompleted
                                    ? 'Selesai (Terlambat)'
                                    : '✓ Selesai (Tepat Waktu)'
                                  : isOverdueUncompleted
                                  ? '⚠️ Overdue (Melewati Target)'
                                  : isCurrent
                                  ? 'Sedang Berjalan'
                                  : 'Belum Mulai'}
                              </span>
                            </div>

                            {/* Target Date vs Realization Date */}
                            <div className="mt-2.5 pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              <div className="flex items-center gap-1.5 text-slate-600">
                                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                                <span>Target Rancangan: <strong className="text-slate-800">{formatIndoDate(stage.targetDate)}</strong></span>
                              </div>
                              <div className="flex items-center gap-1.5 text-slate-600">
                                <CalendarCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Realisasi Selesai: <strong className={isCompleted ? 'text-emerald-700' : 'text-slate-400'}>{stage.actualDate ? formatIndoDate(stage.actualDate) : 'Belum selesai'}</strong></span>
                              </div>
                            </div>

                            <p className="text-xs text-slate-500 mt-2">{stage.notes}</p>

                            {/* Document Inspection & Download Section */}
                            <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50/70 p-3 rounded-xl">
                              <div className="flex items-center gap-2">
                                {stage.documentFile ? (
                                  <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                      <FileCheck className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                                        <span>{stage.documentFile}</span>
                                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[10px]">
                                          ✓ Berkas Tersedia
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-slate-500 mt-0.5">
                                        Lampiran Resmi SOP & Bukti Pelaksanaan
                                      </div>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                                    <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                                    <span>Belum ada dokumen bukti yang dilampirkan oleh Updater</span>
                                  </div>
                                )}
                              </div>

                              {stage.documentFile && (
                                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedDocumentForInspection({ program: selectedProgram, stage });
                                      setVerificationStatus('TERVERIFIKASI');
                                      setSupervisorNotes('Dokumen telah diperiksa dan sah sesuai ketentuan SOP.');
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold shadow-sm transition cursor-pointer"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    Cek & Audit Berkas
                                  </button>
                                  <a
                                    href={`http://localhost:5000/uploads/${stage.documentFile}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold border border-slate-200 transition"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    Unduh
                                  </a>
                                </div>
                              )}
                            </div>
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
                className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. SUPERVISOR DOCUMENT AUDIT & INSPECTION MODAL */}
      {selectedDocumentForInspection && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full flex flex-col shadow-2xl overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-blue-50/70">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Audit & Pemeriksaan Dokumen Bukti
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Panel Verifikasi Supervisor Ditjen Risbang × LPDP
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedDocumentForInspection(null)}
                className="w-8 h-8 rounded-full bg-slate-200 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              {auditNotification && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{auditNotification}</span>
                </div>
              )}

              {/* Program & Stage Info Card */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <span className="text-[10px] font-black text-blue-700 uppercase tracking-wider">
                  Informasi Program & Tahapan
                </span>
                <div className="text-xs text-slate-800 space-y-1">
                  <div>
                    Program: <strong>{selectedDocumentForInspection.program.nama_program}</strong> ({selectedDocumentForInspection.program.direktorat} - {selectedDocumentForInspection.program.sumber_dana})
                  </div>
                  <div>
                    Tahapan: <strong>Tahap {selectedDocumentForInspection.stage.order}: {selectedDocumentForInspection.stage.name}</strong>
                  </div>
                  <div>
                    Kategori: <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">{selectedDocumentForInspection.stage.category}</span>
                  </div>
                </div>
              </div>

              {/* File Inspection Card */}
              <div className="p-4 rounded-2xl border border-blue-200 bg-blue-50/40 space-y-3">
                <span className="text-[10px] font-black text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  Berkas Terlampir
                </span>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-blue-100 shadow-2xs">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                      {selectedDocumentForInspection.stage.documentFile?.endsWith('.pdf') ? 'PDF' : selectedDocumentForInspection.stage.documentFile?.endsWith('.xlsx') ? 'XLS' : 'DOC'}
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">
                        {selectedDocumentForInspection.stage.documentFile}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                        <span>Ukuran: {selectedDocumentForInspection.stage.documentSize || '1.4 MB'}</span>
                        <span>•</span>
                        <span>Diupload: {selectedDocumentForInspection.stage.documentUploadedAt ? formatIndoDate(selectedDocumentForInspection.stage.documentUploadedAt) : '22 Sep 2026'}</span>
                      </div>
                    </div>
                  </div>

                  <a
                    href={`http://localhost:5000/uploads/${selectedDocumentForInspection.stage.documentFile}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh Berkas
                  </a>
                </div>
              </div>

              {/* Supervisor Verification Controls */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <span className="text-[10px] font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <FolderCheck className="w-3.5 h-3.5 text-blue-600" />
                  Hasil Audit & Status Pemeriksaan Supervisor
                </span>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Pilih Keputusan Audit:</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setVerificationStatus('TERVERIFIKASI')}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        verificationStatus === 'TERVERIFIKASI'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Terverifikasi Sah
                    </button>

                    <button
                      type="button"
                      onClick={() => setVerificationStatus('MENUNGGU_REVISI')}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        verificationStatus === 'MENUNGGU_REVISI'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      Perlu Revisi
                    </button>

                    <button
                      type="button"
                      onClick={() => setVerificationStatus('CATATAN_PEMERIKSA')}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                        verificationStatus === 'CATATAN_PEMERIKSA'
                          ? 'bg-purple-600 text-white border-purple-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Beri Catatan
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Catatan Hasil Audit Supervisor:</label>
                  <textarea
                    rows={3}
                    value={supervisorNotes}
                    onChange={(e) => setSupervisorNotes(e.target.value)}
                    className="w-full bg-white border border-slate-200 rounded-xl p-3 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Tuliskan catatan verifikasi kesesuaian berkas..."
                  ></textarea>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-semibold">
                Status Audit: <strong>{verificationStatus}</strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedDocumentForInspection(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition cursor-pointer"
                >
                  Tutup
                </button>
                <button
                  onClick={() => {
                    setAuditNotification(`Audit dokumen "${selectedDocumentForInspection.stage.documentFile}" berhasil disimpan dengan status "${verificationStatus}"!`);
                    setTimeout(() => {
                      setSelectedDocumentForInspection(null);
                      setAuditNotification(null);
                    }, 1200);
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Simpan Verifikasi Dokumen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
