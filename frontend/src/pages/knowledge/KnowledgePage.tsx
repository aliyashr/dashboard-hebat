import React, { useState, useEffect, useRef } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { ProposalItem } from '../../data/mockData';
import { usePrograms } from '../../context/ProgramContext';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Search, MapPin, Award, X, Building2, User } from 'lucide-react';

interface UniversityData {
  name: string;
  lat: number;
  lng: number;
  province: string;
  totalResearch: number;
  patenCount: number;
  prototipeCount: number;
  jurnalCount: number;
}

const UNIVERSITIES_GEO: Record<string, { lat: number; lng: number; province: string }> = {
  'Institut Teknologi Bandung': { lat: -6.8915, lng: 107.6107, province: 'Jawa Barat' },
  'Universitas Indonesia': { lat: -6.3644, lng: 106.8286, province: 'DKI Jakarta' },
  'Universitas Gadjah Mada': { lat: -7.7713, lng: 110.3775, province: 'DI Yogyakarta' },
  'Institut Teknologi Sepuluh Nopember': { lat: -7.2824, lng: 112.7949, province: 'Jawa Timur' },
  'Universitas Airlangga': { lat: -7.2683, lng: 112.7584, province: 'Jawa Timur' },
  'IPB University': { lat: -6.5598, lng: 106.7262, province: 'Jawa Barat' },
  'Universitas Diponegoro': { lat: -7.0526, lng: 110.4354, province: 'Jawa Tengah' },
  'Universitas Brawijaya': { lat: -7.9526, lng: 112.6144, province: 'Jawa Timur' },
  'Universitas Hasanuddin': { lat: -5.1348, lng: 119.4897, province: 'Sulawesi Selatan' },
  'Universitas Sumatera Utara': { lat: 3.5654, lng: 98.6568, province: 'Sumatera Utara' },
};

const ALL_TAGS = [
  'Pangan & Pertanian',
  'Kecerdasan Buatan (AI)',
  'Energi Terbarukan',
  'Kesehatan & Farmasi',
  'Maritim & Kelautan',
  'Nanoteknologi',
  'Rekayasa Material',
  'Sosial Humaniora & Kebijakan',
  'Bioteknologi',
];

export const KnowledgePage: React.FC = () => {
  const { programs } = usePrograms();

  // Aggregate all proposals
  const allResearches: (ProposalItem & { program_name: string; direktorat: string })[] = [];
  programs.forEach((p) => {
    p.proposals.forEach((prop) => {
      allResearches.push({
        ...prop,
        program_name: p.nama_program,
        direktorat: p.direktorat,
      });
    });
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedOutput, setSelectedOutput] = useState('ALL');
  const [selectedUniversity, setSelectedUniversity] = useState<string | null>(null);
  const [selectedResearch, setSelectedResearch] = useState<typeof allResearches[0] | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);

  // Compute University aggregates
  const univStats: Record<string, UniversityData> = {};
  Object.entries(UNIVERSITIES_GEO).forEach(([univName, geo]) => {
    univStats[univName] = {
      name: univName,
      lat: geo.lat,
      lng: geo.lng,
      province: geo.province,
      totalResearch: 0,
      patenCount: 0,
      prototipeCount: 0,
      jurnalCount: 0,
    };
  });

  allResearches.forEach((r) => {
    if (univStats[r.pt]) {
      univStats[r.pt].totalResearch += 1;
      if (r.output === 'PATEN') univStats[r.pt].patenCount += 1;
      if (r.output === 'PROTOTIPE') univStats[r.pt].prototipeCount += 1;
      if (r.output === 'PUBLIKASI_JURNAL') univStats[r.pt].jurnalCount += 1;
    }
  });

  const topInstitutions = Object.values(univStats)
    .sort((a, b) => b.totalResearch - a.totalResearch)
    .slice(0, 5);

  // Filtered Researches
  const filteredResearches = allResearches.filter((r) => {
    const matchesSearch =
      r.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.peneliti.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.pt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.tag.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTag = !selectedTag || r.tag === selectedTag;
    const matchesOutput = selectedOutput === 'ALL' || r.output === selectedOutput;
    const matchesUniv = !selectedUniversity || r.pt === selectedUniversity;

    return matchesSearch && matchesTag && matchesOutput && matchesUniv;
  });

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [-2.5489, 118.0149], // Center of Indonesia
        zoom: 5,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    // Add Markers for Universities
    Object.values(univStats).forEach((u) => {
      const isSelected = selectedUniversity === u.name;
      const customIcon = L.divIcon({
        className: 'custom-leaflet-pin',
        html: `
          <div style="
            background: ${isSelected ? '#dc2626' : '#2563eb'};
            color: white;
            padding: 4px 8px;
            border-radius: 9999px;
            font-size: 11px;
            font-weight: bold;
            box-shadow: 0 4px 6px -1px rgba(0,0,0,0.3);
            border: 2px solid white;
            display: flex;
            align-items: center;
            gap: 4px;
            cursor: pointer;
            white-space: nowrap;
          ">
            <span>🏛️ ${u.name.split(' ')[0]}</span>
            <span style="background: rgba(255,255,255,0.3); padding: 1px 5px; border-radius: 9999px; font-size: 9px;">${u.totalResearch}</span>
          </div>
        `,
        iconSize: [100, 30],
        iconAnchor: [50, 15],
      });

      const marker = L.marker([u.lat, u.lng], { icon: customIcon }).addTo(map);

      marker.bindPopup(`
        <div style="font-family: sans-serif; font-size: 12px; min-width: 180px;">
          <strong style="color: #1e3a8a; font-size: 13px;">${u.name}</strong><br/>
          <span style="color: #64748b;">${u.province}</span>
          <hr style="margin: 6px 0; border: none; border-top: 1px solid #e2e8f0;"/>
          <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
            <span>Total Riset:</span> <strong>${u.totalResearch} Riset</strong>
          </div>
          <div style="display: flex; justify-content: space-between; margin-bottom: 2px;">
            <span>Paten:</span> <strong style="color: #2563eb;">${u.patenCount}</strong>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span>Prototipe:</span> <strong style="color: #059669;">${u.prototipeCount}</strong>
          </div>
        </div>
      `);

      marker.on('click', () => {
        setSelectedUniversity(u.name);
      });

      markersRef.current.push(marker);
    });
  }, [selectedUniversity]);

  return (
    <DashboardLayout>
      {/* Header Halaman */}
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Peta & Knowledge Base Penelitian Strategis
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Sebaran Institusi Perguruan Tinggi, Pemetaan Topik Riset, dan Direktori Luaran Inovasi
        </p>
      </div>

      {/* 1. MAP & TOP INSTITUTIONS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Interactive Map */}
        <div className="lg:col-span-2 bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600" />
              Peta Persebaran Perguruan Tinggi Riset
            </h3>
            {selectedUniversity && (
              <button
                onClick={() => setSelectedUniversity(null)}
                className="text-xs text-blue-600 font-bold hover:underline flex items-center gap-1"
              >
                Reset Pilihan ({selectedUniversity})
              </button>
            )}
          </div>
          <div
            ref={mapContainerRef}
            className="w-full h-80 rounded-2xl overflow-hidden border border-slate-200 shadow-inner z-10"
          ></div>
          <div className="text-[11px] text-slate-400 mt-2 text-center">
            Klik pin institusi pada peta untuk memfilter kartu riset di bawah.
          </div>
        </div>

        {/* Top 5 Institutions Ranking */}
        <div className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2 mb-4">
              <Award className="w-4 h-4 text-amber-500" />
              Top 5 Institusi Berkinerja Riset
            </h3>
            <div className="space-y-3">
              {topInstitutions.map((inst, idx) => (
                <div
                  key={inst.name}
                  onClick={() => setSelectedUniversity(inst.name)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                    selectedUniversity === inst.name
                      ? 'bg-blue-50 border-blue-400 shadow-sm'
                      : 'bg-slate-50/70 border-slate-100 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${
                        idx === 0
                          ? 'bg-amber-400 text-slate-900'
                          : idx === 1
                          ? 'bg-slate-300 text-slate-800'
                          : idx === 2
                          ? 'bg-amber-700 text-white'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-xs text-slate-900 line-clamp-1">
                        {inst.name}
                      </div>
                      <div className="text-[10px] text-slate-400">{inst.province}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-xs text-blue-700">
                      {inst.totalResearch}
                    </span>
                    <span className="text-[10px] text-slate-400 block">Riset</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. RESEARCH TOPICS TAGS PILLS */}
      <div className="mb-6 space-y-2">
        <div className="text-xs font-bold text-slate-500 tracking-wider uppercase">
          EKSPLORASI BIDANG TOPIK PENELITIAN
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedTag(null)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
              !selectedTag
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Semua Bidang ({allResearches.length})
          </button>
          {ALL_TAGS.map((tag) => {
            const count = allResearches.filter((r) => r.tag === tag).length;
            const isSelected = selectedTag === tag;
            return (
              <button
                key={tag}
                onClick={() => setSelectedTag(isSelected ? null : tag)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-bold'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tag} <span className="opacity-60 text-[10px] ml-1">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. RESEARCH EXPLORER CARDS */}
      <section className="bg-slate-200/60 p-6 rounded-3xl border border-slate-200">
        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="relative min-w-[280px] flex-1 max-w-md">
            <input
              type="text"
              placeholder="Cari riset, kata kunci, inovasi, peneliti..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-slate-200 text-slate-800 text-sm rounded-xl pl-9 pr-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={selectedOutput}
              onChange={(e) => setSelectedOutput(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs rounded-xl px-3 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm"
            >
              <option value="ALL">Semua Luaran Inovasi</option>
              <option value="PATEN">Paten</option>
              <option value="PROTOTIPE">Prototipe</option>
              <option value="PUBLIKASI_JURNAL">Publikasi Jurnal</option>
              <option value="KEBIJAKAN">Kebijakan</option>
            </select>
          </div>
        </div>

        {/* Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredResearches.length === 0 ? (
            <div className="col-span-full p-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
              Tidak ada penelitian yang sesuai dengan kriteria filter.
            </div>
          ) : (
            filteredResearches.map((r, idx) => (
              <div
                key={idx}
                onClick={() => setSelectedResearch(r)}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-400 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] border border-blue-200">
                      {r.tag}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold text-[10px] border border-purple-200">
                      {r.output}
                    </span>
                  </div>

                  <h4 className="font-bold text-xs text-slate-900 line-clamp-2 group-hover:text-blue-700 transition">
                    {r.judul}
                  </h4>

                  {/* Ringkasan Riset Preview */}
                  <p className="text-slate-500 text-[11px] line-clamp-2 leading-relaxed">
                    {r.ringkasan}
                  </p>

                  <div className="space-y-1 text-[11px] text-slate-500 pt-1">
                    <div className="flex items-center gap-1.5">
                      <User className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="line-clamp-1 font-medium">{r.peneliti}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                      <span className="line-clamp-1 font-medium text-slate-700">{r.pt}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 line-clamp-1">{r.program_name}</span>
                  <span className="text-blue-600 font-bold flex items-center gap-1 shrink-0">
                    Detail &rarr;
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 4. DETAIL MODAL */}
      {selectedResearch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-xl w-full flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-start justify-between bg-slate-50/70">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold">
                    {selectedResearch.tag}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-bold">
                    {selectedResearch.output}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 mt-2">
                  {selectedResearch.judul}
                </h3>
              </div>
              <button
                onClick={() => setSelectedResearch(null)}
                className="w-9 h-9 rounded-full bg-slate-200/70 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition shrink-0 ml-3"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs overflow-y-auto max-h-[70vh]">
              {/* Ringkasan Riset */}
              <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-1.5">
                <strong className="text-blue-900 font-extrabold text-xs block">
                  Ringkasan & Abstrak Inovasi:
                </strong>
                <p className="text-slate-700 leading-relaxed">
                  {selectedResearch.ringkasan}
                </p>
                {selectedResearch.target_luaran_detail && (
                  <div className="mt-2 pt-2 border-t border-blue-200/70 text-[11px] text-blue-900">
                    <strong>Target Spesifikasi:</strong> {selectedResearch.target_luaran_detail}
                  </div>
                )}
              </div>

              <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">PENELITI UTAMA</span>
                  <span className="font-extrabold text-slate-800">{selectedResearch.peneliti}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">PERGURUAN TINGGI</span>
                  <span className="font-extrabold text-slate-800">{selectedResearch.pt}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold block text-[10px]">PROGRAM STRATEGIS</span>
                  <span className="font-extrabold text-slate-800">{selectedResearch.program_name}</span>
                </div>
                {selectedResearch.mitra_industri && (
                  <div>
                    <span className="text-slate-400 font-bold block text-[10px]">MITRA INDUSTRI</span>
                    <span className="font-bold text-blue-900">{selectedResearch.mitra_industri}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setSelectedResearch(null)}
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

