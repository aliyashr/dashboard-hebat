/**
 * Controller for Modul 3: Peta & Knowledge Base Penelitian
 * Handles interactive Leaflet.js map, geospatial clustering, research explorer cards, and detail modal.
 */

document.addEventListener('DOMContentLoaded', () => {
  initKnowledgeModule();
});

let leafletMapInstance = null;
let mapMarkersGroup = null;
let currentKnowledgeFilters = {
  search: '',
  topik: 'Semua',
  institusi: 'Semua',
  wilayah: 'Semua',
  sumber_dana: 'Semua'
};

async function initKnowledgeModule() {
  initLeafletMap();
  setupKnowledgeFilters();
  setupKnowledgeSearch();
  setupKnowledgeModal();
  await loadMapAndInstitutions();
  await loadResearchActivities();
}

/**
 * Inisialisasi Peta Interaktif Leaflet.js
 */
function initLeafletMap() {
  const mapContainer = document.getElementById('knowledgeMap');
  if (!mapContainer || typeof L === 'undefined') return;

  // Koordinat Pusat Indonesia
  leafletMapInstance = L.map('knowledgeMap', {
    center: [-2.5489, 118.0149],
    zoom: 5,
    minZoom: 4,
    maxZoom: 14,
    zoomControl: true,
    attributionControl: false
  });

  // Basemap Tile Layer (CartoDB Positron / OSM clean)
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(leafletMapInstance);

  mapMarkersGroup = L.layerGroup().addTo(leafletMapInstance);
}

/**
 * Format Rupiah
 */
function formatRupiahShort(amount) {
  if (!amount || isNaN(amount)) return 'Rp 0';
  const num = Number(amount);
  if (num >= 1000000000) {
    return `Rp ${(num / 1000000000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`;
  }
  if (num >= 1000000) {
    return `Rp ${(num / 1000000).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Jt`;
  }
  return `Rp ${num.toLocaleString('id-ID')}`;
}

function formatRupiahFull(amount) {
  if (!amount || isNaN(amount)) return 'Rp 0';
  return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

/**
 * 1. Muat Titik Sebaran Peta & Top 5 Institusi
 */
async function loadMapAndInstitutions() {
  const [mapData, topInst] = await Promise.all([
    ApiService.getMapDistribution(currentKnowledgeFilters),
    ApiService.getTopInstitutions(currentKnowledgeFilters)
  ]);

  // Render Marker pada Peta
  renderMapMarkers(mapData);

  // Render Panel Top 5 Institusi
  renderTopInstitutionsWidget(topInst);

  // Update Summary Metric Badges
  updateGeographicSummary(mapData);
}

function renderMapMarkers(points) {
  if (!mapMarkersGroup || !leafletMapInstance) return;
  mapMarkersGroup.clearLayers();

  if (!points || points.length === 0) return;

  points.forEach(pt => {
    if (!pt.koordinat || !pt.koordinat.lat || !pt.koordinat.lng) return;

    const count = pt.jumlah_kegiatan || 1;
    const radius = Math.min(22, Math.max(12, count * 2.5));

    // Custom HTML Marker Pin
    const customIcon = L.divIcon({
      className: 'custom-map-pin',
      html: `
        <div class="relative flex items-center justify-center">
          <div class="w-8 h-8 rounded-full bg-blue-600/20 animate-ping absolute"></div>
          <div class="w-7 h-7 rounded-full bg-blue-600 border-2 border-white shadow-lg text-white font-extrabold text-[11px] flex items-center justify-center hover:scale-110 hover:bg-blue-700 transition-all cursor-pointer">
            ${count}
          </div>
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });

    const marker = L.marker([pt.koordinat.lat, pt.koordinat.lng], { icon: customIcon });

    const popupHtml = `
      <div class="p-2 font-sans text-left">
        <div class="flex items-center gap-1.5 mb-1">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">${pt.wilayah || 'Indonesia'}</span>
          ${pt.ptnbh ? '<span class="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">PTNBH</span>' : ''}
        </div>
        <h4 class="font-bold text-slate-900 text-xs mb-1">${pt.institusi}</h4>
        <div class="text-[11px] text-slate-600 space-y-0.5 mb-2">
          <div>Jumlah Riset: <strong class="text-blue-700">${count} Proposal Didanai</strong></div>
          <div>Total Dana: <strong class="text-emerald-700">${formatRupiahShort(pt.total_dana || count * 650000000)}</strong></div>
        </div>
        <button onclick="filterByInstitution('${pt.institusi}')" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] py-1.5 px-3 rounded-lg transition-colors text-center block">
          Lihat Riset Institusi Ini &darr;
        </button>
      </div>
    `;

    marker.bindPopup(popupHtml, { maxWidth: 260 });
    mapMarkersGroup.addLayer(marker);
  });
}

function renderTopInstitutionsWidget(institutions) {
  const container = document.getElementById('top-institutions-container');
  if (!container) return;

  let html = '';
  (institutions || []).forEach((inst, idx) => {
    html += `
      <div class="flex items-center justify-between py-2 border-b border-slate-100 last:border-b-0 text-xs hover:bg-slate-50 px-2 rounded-lg transition-colors cursor-pointer" onclick="filterByInstitution('${inst.institusi}')">
        <div class="flex items-center gap-2.5">
          <span class="w-5 h-5 rounded-full ${idx === 0 ? 'bg-amber-400 text-slate-900 font-black' : (idx === 1 ? 'bg-slate-300 text-slate-800 font-bold' : (idx === 2 ? 'bg-amber-600 text-white font-bold' : 'bg-slate-100 text-slate-600 font-semibold'))} flex items-center justify-center text-[10px] shrink-0">
            ${idx + 1}
          </span>
          <span class="font-bold text-slate-800 truncate max-w-[170px]" title="${inst.institusi}">${inst.institusi}</span>
        </div>
        <div class="flex items-center gap-2">
          <span class="font-bold text-blue-700 text-xs">${inst.jumlah_kegiatan} Riset</span>
          <svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/></svg>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

function updateGeographicSummary(points) {
  const totalPt = points ? points.length : 10;
  const totalRiset = points ? points.reduce((s, p) => s + (p.jumlah_kegiatan || 0), 0) : 50;
  const totalDana = points ? points.reduce((s, p) => s + (p.total_dana || p.jumlah_kegiatan * 650000000), 0) : 39810000000;

  const totalPtElem = document.getElementById('geo-total-pt');
  const totalRisetElem = document.getElementById('geo-total-riset');
  const totalDanaElem = document.getElementById('geo-total-dana');

  if (totalPtElem) totalPtElem.textContent = `${totalPt} PT`;
  if (totalRisetElem) totalRisetElem.textContent = `${totalRiset} Riset`;
  if (totalDanaElem) totalDanaElem.textContent = formatRupiahShort(totalDana);
}

/**
 * 2. Explorer Riset & Knowledge Base Cards
 */
async function loadResearchActivities() {
  const gridContainer = document.getElementById('knowledge-cards-grid');
  const countDisplay = document.getElementById('knowledge-count-display');
  if (!gridContainer) return;

  gridContainer.innerHTML = `
    <div class="col-span-full py-12 text-center text-slate-400">
      <svg class="animate-spin h-7 w-7 mx-auto text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>
      Memuat knowledge base penelitian...
    </div>
  `;

  const activities = await ApiService.getKnowledgeActivities(currentKnowledgeFilters);

  if (countDisplay) {
    countDisplay.textContent = `Menampilkan ${activities.length} Riset Strategis`;
  }

  if (!activities || activities.length === 0) {
    gridContainer.innerHTML = `
      <div class="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200">
        <p class="font-bold text-slate-700">Tidak ada penelitian yang sesuai dengan kata kunci atau filter.</p>
        <p class="text-xs text-slate-400 mt-1">Coba gunakan kata kunci pencarian yang lebih umum atau reset filter.</p>
      </div>
    `;
    return;
  }

  let cardsHtml = '';
  activities.forEach(act => {
    let outputColor = 'bg-amber-100 text-amber-800';
    if (act.output === 'PROTOTIPE') outputColor = 'bg-purple-100 text-purple-800';
    if (act.output === 'PUBLIKASI_JURNAL') outputColor = 'bg-emerald-100 text-emerald-800';

    cardsHtml += `
      <div class="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between group cursor-pointer" onclick="openKnowledgeDetailModal('${act.id}')">
        <div>
          <!-- Header Card: Tag & Output Badge -->
          <div class="flex items-center justify-between gap-2 mb-2.5">
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-100">
              ${act.topik}
            </span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${outputColor}">
              ${act.output}
            </span>
          </div>

          <!-- Judul Riset -->
          <h3 class="font-extrabold text-slate-900 text-sm leading-snug group-hover:text-blue-600 transition-colors mb-2 line-clamp-2">
            ${act.judul}
          </h3>

          <!-- Peneliti & Institusi -->
          <div class="text-xs text-slate-600 space-y-1 mb-3">
            <div class="flex items-center gap-1.5 font-semibold text-slate-800">
              <svg class="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>
              <span class="truncate">${act.peneliti}</span>
            </div>
            <div class="flex items-center gap-1.5 text-slate-500">
              <svg class="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/></svg>
              <span class="truncate">${act.institusi}</span>
            </div>
          </div>

          <!-- Snippet Abstrak -->
          <p class="text-xs text-slate-500 line-clamp-3 leading-relaxed mb-4">
            ${act.abstrak}
          </p>
        </div>

        <!-- Footer Card: Dana & Detail Button -->
        <div class="pt-3 border-t border-slate-100 flex items-center justify-between">
          <div>
            <span class="text-[10px] text-slate-400 block font-medium">Dana Disetujui</span>
            <span class="font-bold text-slate-900 text-xs">${formatRupiahShort(act.dana || 500000000)}</span>
          </div>

          <button onclick="event.stopPropagation(); openKnowledgeDetailModal('${act.id}')" class="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-xl transition-colors">
            Detail Riset &rarr;
          </button>
        </div>
      </div>
    `;
  });

  gridContainer.innerHTML = cardsHtml;
}

/**
 * Filter Events
 */
function setupKnowledgeFilters() {
  const configs = [
    { btnId: 'btn-filter-know-topik', menuId: 'menu-filter-know-topik', key: 'topik', labelId: 'label-filter-know-topik', defaultLabel: 'Bidang Riset' },
    { btnId: 'btn-filter-know-dana', menuId: 'menu-filter-know-dana', key: 'sumber_dana', labelId: 'label-filter-know-dana', defaultLabel: 'Sumber Dana' },
    { btnId: 'btn-filter-know-wilayah', menuId: 'menu-filter-know-wilayah', key: 'wilayah', labelId: 'label-filter-know-wilayah', defaultLabel: 'Wilayah' }
  ];

  configs.forEach(cfg => {
    const btn = document.getElementById(cfg.btnId);
    const menu = document.getElementById(cfg.menuId);
    const label = document.getElementById(cfg.labelId);

    if (btn && menu) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        configs.forEach(c => {
          if (c.menuId !== cfg.menuId) {
            document.getElementById(c.menuId)?.classList.remove('show');
          }
        });
        menu.classList.toggle('show');
      });

      menu.querySelectorAll('.filter-dropdown-item').forEach(item => {
        item.addEventListener('click', () => {
          const val = item.getAttribute('data-value');
          currentKnowledgeFilters[cfg.key] = val;
          if (label) {
            label.textContent = val === 'Semua' ? cfg.defaultLabel : val;
          }
          menu.querySelectorAll('.filter-dropdown-item').forEach(i => i.classList.remove('active'));
          item.classList.add('active');
          menu.classList.remove('show');
          loadMapAndInstitutions();
          loadResearchActivities();
        });
      });
    }
  });

  document.addEventListener('click', () => {
    document.querySelectorAll('.filter-dropdown-menu').forEach(m => m.classList.remove('show'));
  });
}

function setupKnowledgeSearch() {
  const input = document.getElementById('search-knowledge-input');
  if (input) {
    let debounce;
    input.addEventListener('input', (e) => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        currentKnowledgeFilters.search = e.target.value.trim();
        loadMapAndInstitutions();
        loadResearchActivities();
      }, 300);
    });
  }
}

function filterByInstitution(instName) {
  currentKnowledgeFilters.institusi = instName;
  loadResearchActivities();
  document.getElementById('knowledge-explorer-section')?.scrollIntoView({ behavior: 'smooth' });
}

/**
 * 3. Modal Drill-down Detail Riset Knowledge
 */
function openKnowledgeDetailModal(activityId) {
  const modal = document.getElementById('knowledgeDetailModal');
  const modalContent = document.getElementById('knowledge-modal-inner-content');
  if (!modal || !modalContent) return;

  modal.classList.remove('hidden');

  // Ambil data activity dari mock/list
  const activities = ApiService.filterMockActivities({});
  const act = activities.find(a => a.id === activityId) || activities[0];

  modalContent.innerHTML = `
    <div class="p-6 border-b border-slate-100 bg-slate-50/50 rounded-t-2xl">
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">${act.topik}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700">${act.sumber_dana || 'DAPT'}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">${act.output}</span>
        </div>
        <span class="text-xs font-semibold text-slate-500">Program: ${act.program || 'Riset Strategis Nasional'}</span>
      </div>
      <h2 class="text-xl font-extrabold text-slate-900 leading-snug">${act.judul}</h2>
      
      <div class="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <div><strong>Ketua Peneliti:</strong> ${act.peneliti}</div>
        <div>&bull;</div>
        <div><strong>Institusi:</strong> ${act.institusi}</div>
        <div>&bull;</div>
        <div><strong>Dana Disetujui:</strong> <span class="text-blue-700 font-bold">${formatRupiahFull(act.dana || 650000000)}</span></div>
      </div>
    </div>

    <div class="p-6 space-y-5 bg-slate-50/30">
      <div class="bg-white p-4 rounded-xl border border-slate-200">
        <h4 class="font-bold text-xs uppercase tracking-wider text-slate-400 mb-2">Abstrak & Urgensi Penelitian</h4>
        <p class="text-xs text-slate-700 leading-relaxed">${act.abstrak}</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="bg-white p-4 rounded-xl border border-slate-200">
          <h4 class="font-bold text-xs uppercase tracking-wider text-slate-400 mb-2">Target Luaran Utama</h4>
          <div class="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
            ${act.output} Teruji & Terdaftar di DJKI / Jurnal Bereputasi
          </div>
        </div>
        <div class="bg-white p-4 rounded-xl border border-slate-200">
          <h4 class="font-bold text-xs uppercase tracking-wider text-slate-400 mb-2">Tingkat Kesiapterapan (TKT)</h4>
          <div class="flex items-center gap-2 text-xs font-semibold text-slate-800">
            <span class="w-2 h-2 rounded-full bg-blue-500"></span>
            Target Capaian: TKT 6 - 7 (Komersialisasi Industri)
          </div>
        </div>
      </div>
    </div>
  `;
}

function setupKnowledgeModal() {
  const modal = document.getElementById('knowledgeDetailModal');
  const closeBtn = document.getElementById('closeKnowledgeModalBtn');
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
  }
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  }
}

window.openKnowledgeDetailModal = openKnowledgeDetailModal;
window.filterByInstitution = filterByInstitution;

