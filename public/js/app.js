/**
 * App Controller for Dashboard & Direktori Program
 * Handles UI interactions, Chart.js visualizations, filtering, and timeline modal.
 */

document.addEventListener('DOMContentLoaded', () => {
  initDashboard();
});

let donutChartInstance = null;
let currentFilters = {
  search: '',
  direktorat: 'Semua',
  status: 'Semua',
  sumber_dana: 'Semua'
};

async function initDashboard() {
  setupFilterDropdowns();
  setupSearchInput();
  setupModalEvents();
  await loadSummaryData();
  await loadProgramsTable();
}

/**
 * Format Anggaran ke format Rupiah singkat (Miliar / Juta)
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

/**
 * Format Anggaran Rupiah Lengkap
 */
function formatRupiahFull(amount) {
  if (!amount || isNaN(amount)) return 'Rp 0';
  return `Rp ${Number(amount).toLocaleString('id-ID')}`;
}

/**
 * 1. Muat data summary, update 4 metric cards dan visualisasi grafik
 */
async function loadSummaryData() {
  const summary = await ApiService.getSummary();
  
  // Render 4 Summary Cards
  const statusCount = summary.status_count || {};
  document.getElementById('card-total-count').textContent = statusCount.total || 0;
  document.getElementById('card-perumusan-count').textContent = statusCount.perumusan || 0;
  document.getElementById('card-pelaksanaan-count').textContent = statusCount.ongoing || 0;
  document.getElementById('card-selesai-count').textContent = statusCount.finished || 0;

  // Render Donut Chart & Legend
  renderDonutChart(summary);

  // Render Horizontal Segmented Progress Bars (Program Per Direktorat)
  renderDirektoratBars(summary);
}

/**
 * Render Donut Chart Sebaran Anggaran per Direktorat
 */
function renderDonutChart(summary) {
  const ctx = document.getElementById('anggaranDonutChart');
  if (!ctx) return;

  const stats = summary.direktorat_stats || [
    { name: "DPPM", anggaran: 15100000000, realisasi: 13000000000 },
    { name: "DBTPP", anggaran: 13700000000, realisasi: 12000000000 },
    { name: "DHK", anggaran: 9900000000, realisasi: 9900000000 }
  ];

  const labels = stats.map(s => s.name);
  const dataValues = stats.map(s => s.anggaran);
  const backgroundColors = ['#1D4ED8', '#F59E0B', '#0284C7', '#8B5CF6', '#10B981'];

  if (donutChartInstance) {
    donutChartInstance.destroy();
  }

  donutChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: dataValues,
        backgroundColor: backgroundColors.slice(0, labels.length),
        borderWidth: 2,
        borderColor: '#FFFFFF',
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: function(context) {
              const val = context.parsed;
              return ` ${context.label}: ${formatRupiahShort(val)}`;
            }
          }
        }
      }
    }
  });

  // Render Legend
  const legendContainer = document.getElementById('anggaran-legend-container');
  if (legendContainer) {
    let html = `
      <div class="grid grid-cols-2 gap-4 text-xs">
        <div>
          <span class="text-slate-400 font-semibold block mb-2">Anggaran</span>
          <div class="space-y-1.5">
    `;

    stats.forEach((item, idx) => {
      const color = backgroundColors[idx % backgroundColors.length];
      const dirDisplayName = item.name.includes('Bina Talenta') ? 'DBTPP' : (item.name.includes('Hilirisasi') ? 'DHK' : item.name);
      html += `
        <div class="flex items-center justify-between gap-2">
          <span class="flex items-center gap-1.5 text-slate-700 font-medium">
            <span class="w-2.5 h-2.5 rounded-full inline-block" style="background-color: ${color}"></span>
            ${dirDisplayName}
          </span>
          <span class="font-bold text-slate-900">${formatRupiahShort(item.anggaran)}</span>
        </div>
      `;
    });

    const overlay = summary.anggaran_overlay || { total_pagu: 38700000000, total_realisasi: 34900000000 };
    html += `
          <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 mt-2 font-semibold">
            <span class="text-slate-500">Total</span>
            <span class="text-slate-900 font-bold">${formatRupiahShort(overlay.total_pagu)}</span>
          </div>
        </div>
      </div>
      <div>
        <span class="text-slate-400 font-semibold block mb-2">Realisasi</span>
        <div class="space-y-1.5">
    `;

    stats.forEach((item, idx) => {
      const color = backgroundColors[idx % backgroundColors.length];
      const dirDisplayName = item.name.includes('Bina Talenta') ? 'DBTPP' : (item.name.includes('Hilirisasi') ? 'DHK' : item.name);
      const realisasiVal = item.realisasi || item.anggaran * 0.9;
      html += `
        <div class="flex items-center justify-between gap-2">
          <span class="flex items-center gap-1.5 text-slate-700 font-medium">
            <span class="w-2.5 h-2.5 rounded-full inline-block" style="background-color: ${color}"></span>
            ${dirDisplayName}
          </span>
          <span class="font-bold text-slate-900">${formatRupiahShort(realisasiVal)}</span>
        </div>
      `;
    });

    html += `
          <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 mt-2 font-semibold">
            <span class="text-slate-500">Total Realisasi</span>
            <span class="text-slate-900 font-bold">${formatRupiahShort(overlay.total_realisasi)}</span>
          </div>
        </div>
      </div>
    </div>
    `;

    legendContainer.innerHTML = html;
  }
}

/**
 * Render Segmented Progress Bars (Program Per Direktorat)
 */
function renderDirektoratBars(summary) {
  const container = document.getElementById('direktorat-bars-container');
  if (!container) return;

  const stats = summary.direktorat_stats || [
    { name: "DPPM", count: 3, perumusan: 1, pelaksanaan: 1, selesai: 1 },
    { name: "Bina Talenta Litbang", count: 2, perumusan: 0, pelaksanaan: 1, selesai: 1 },
    { name: "Hilirisasi & Kemitraan", count: 3, perumusan: 1, pelaksanaan: 2, selesai: 0 }
  ];

  let html = '';
  stats.forEach(item => {
    const total = item.count || (item.perumusan + item.pelaksanaan + item.selesai) || 1;
    const perumusanWidth = ((item.perumusan || 1) / total) * 100;
    const pelaksanaanWidth = ((item.pelaksanaan || 1) / total) * 100;
    const selesaiWidth = ((item.selesai || 1) / total) * 100;

    html += `
      <div class="flex items-center justify-between gap-3 text-sm py-1.5">
        <div class="w-36 font-semibold text-slate-800 truncate" title="${item.name}">${item.name}</div>
        <div class="flex-1 flex flex-col">
          <div class="h-3 w-full bg-slate-100 rounded-full flex overflow-hidden p-0.5 gap-0.5">
            ${item.perumusan > 0 ? `<div style="width: ${perumusanWidth}%" class="bg-red-500 rounded-full" title="Perumusan: ${item.perumusan}"></div>` : ''}
            ${item.pelaksanaan > 0 ? `<div style="width: ${pelaksanaanWidth}%" class="bg-amber-400 rounded-full" title="Pelaksanaan: ${item.pelaksanaan}"></div>` : ''}
            ${item.selesai > 0 ? `<div style="width: ${selesaiWidth}%" class="bg-emerald-500 rounded-full" title="Selesai: ${item.selesai}"></div>` : ''}
          </div>
          <div class="flex justify-between px-1 text-[10px] text-slate-400 mt-0.5">
            <span>${item.perumusan || 0}</span>
            <span>${item.pelaksanaan || 0}</span>
            <span>${item.selesai || 0}</span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <span class="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center">${item.count}</span>
          <button onclick="filterByDirektorat('${item.name}')" class="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center">
            Detail &rarr;
          </button>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
}

/**
 * 2. Muat dan Render Data Table Direktori Program
 */
async function loadProgramsTable() {
  const tableBody = document.getElementById('programs-table-body');
  const countBadge = document.getElementById('program-count-display');
  if (!tableBody) return;

  tableBody.innerHTML = `
    <tr>
      <td colspan="6" class="text-center py-8 text-slate-400">
        <svg class="animate-spin h-6 w-6 mx-auto text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
        </svg>
        Memuat direktori program...
      </td>
    </tr>
  `;

  const programs = await ApiService.getPrograms(currentFilters);

  if (countBadge) {
    countBadge.textContent = `Menampilkan ${programs.length} program`;
  }

  if (!programs || programs.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="6" class="text-center py-10 text-slate-400">
          <p class="font-medium text-slate-600">Tidak ada program yang sesuai dengan filter.</p>
          <p class="text-xs mt-1">Coba sesuaikan kata kunci pencarian atau reset filter.</p>
        </td>
      </tr>
    `;
    return;
  }

  let rowsHtml = '';
  programs.forEach((prog, index) => {
    // Normalisasi Status Badge
    let statusClass = 'status-pill-pelaksanaan';
    let dotClass = 'bg-amber-500';
    let statusLabel = prog.status || 'Pelaksanaan';

    if (prog.is_overdue) {
      statusClass = 'status-pill-terhambat';
      dotClass = 'bg-orange-600';
      statusLabel = 'Terhambat';
    } else if (statusLabel === 'Perumusan') {
      statusClass = 'status-pill-perumusan';
      dotClass = 'bg-red-500';
    } else if (statusLabel === 'Selesai' || statusLabel === 'Finished') {
      statusClass = 'status-pill-selesai';
      dotClass = 'bg-emerald-500';
      statusLabel = 'Selesai';
    } else {
      statusClass = 'status-pill-pelaksanaan';
      dotClass = 'bg-amber-500';
      statusLabel = 'Pelaksanaan';
    }

    rowsHtml += `
      <tr class="hover:bg-slate-50/80 transition-colors border-b border-slate-100 last:border-b-0 cursor-pointer" onclick="openProgramDetailModal('${prog.id}')">
        <td class="py-4 px-4 text-xs font-semibold text-slate-400 text-center">${index + 1}</td>
        <td class="py-4 px-4">
          <div class="font-bold text-slate-900 text-sm hover:text-blue-600 transition-colors">${prog.nama_program}</div>
        </td>
        <td class="py-4 px-4">
          <span class="direktorat-pill">${prog.direktorat}</span>
        </td>
        <td class="py-4 px-4 text-center">
          <span class="sumber-dana-tag font-bold">${prog.sumber_dana}</span>
        </td>
        <td class="py-4 px-4">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${statusClass}">
            <span class="w-2 h-2 rounded-full ${dotClass}"></span>
            ${statusLabel}
          </span>
        </td>
        <td class="py-4 px-4 text-right">
          <button onclick="event.stopPropagation(); openProgramDetailModal('${prog.id}')" class="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-600 transition-colors px-2 py-1 rounded hover:bg-blue-50">
            <svg class="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            Detail
          </button>
        </td>
      </tr>
    `;
  });

  tableBody.innerHTML = rowsHtml;
}

/**
 * Filter Events Setup
 */
function setupFilterDropdowns() {
  const dropdownConfigs = [
    { btnId: 'btn-filter-direktorat', menuId: 'menu-filter-direktorat', key: 'direktorat', labelId: 'label-filter-direktorat', defaultLabel: 'Direktorat' },
    { btnId: 'btn-filter-status', menuId: 'menu-filter-status', key: 'status', labelId: 'label-filter-status', defaultLabel: 'Status' },
    { btnId: 'btn-filter-dana', menuId: 'menu-filter-dana', key: 'sumber_dana', labelId: 'label-filter-dana', defaultLabel: 'Sumber Dana' },
  ];

  dropdownConfigs.forEach(cfg => {
    const btn = document.getElementById(cfg.btnId);
    const menu = document.getElementById(cfg.menuId);
    const label = document.getElementById(cfg.labelId);

    if (btn && menu) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        // Close others
        dropdownConfigs.forEach(c => {
          if (c.menuId !== cfg.menuId) {
            document.getElementById(c.menuId)?.classList.remove('show');
          }
        });
        menu.classList.toggle('show');
      });

      menu.querySelectorAll('.filter-dropdown-item').forEach(item => {
        item.addEventListener('click', () => {
          const val = item.getAttribute('data-value');
          currentFilters[cfg.key] = val;
          if (label) {
            label.textContent = val === 'Semua' ? cfg.defaultLabel : val;
          }
          menu.querySelectorAll('.filter-dropdown-item').forEach(i => i.classList.remove('active'));
          item.classList.add('active');
          menu.classList.remove('show');
          loadProgramsTable();
        });
      });
    }
  });

  // Close menus when clicking outside
  document.addEventListener('click', () => {
    document.querySelectorAll('.filter-dropdown-menu').forEach(m => m.classList.remove('show'));
  });
}

function setupSearchInput() {
  const searchInput = document.getElementById('search-program-input');
  if (searchInput) {
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        currentFilters.search = e.target.value.trim();
        loadProgramsTable();
      }, 300);
    });
  }
}

function filterByDirektorat(dirName) {
  currentFilters.direktorat = dirName;
  const label = document.getElementById('label-filter-direktorat');
  if (label) label.textContent = dirName;
  loadProgramsTable();
  document.getElementById('program-directory-section')?.scrollIntoView({ behavior: 'smooth' });
}

function filterByStatus(statusName) {
  currentFilters.status = statusName;
  const label = document.getElementById('label-filter-status');
  if (label) label.textContent = statusName;
  loadProgramsTable();
  document.getElementById('program-directory-section')?.scrollIntoView({ behavior: 'smooth' });
}

/**
 * 3. Modal Drill-down Detail Program & 19 Stages Timeline
 */
async function openProgramDetailModal(programId) {
  const modal = document.getElementById('programDetailModal');
  const modalContent = document.getElementById('modal-inner-content');
  if (!modal || !modalContent) return;

  modal.classList.remove('hidden');
  modalContent.innerHTML = `
    <div class="py-12 text-center text-slate-400">
      <svg class="animate-spin h-8 w-8 mx-auto text-blue-600 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>
      Memuat rincian timeline dan dokumen program...
    </div>
  `;

  const [detail, stages] = await Promise.all([
    ApiService.getProgramDetail(programId),
    ApiService.getProgramStages(programId)
  ]);

  renderModalContent(detail, stages);
}

function renderModalContent(detail, stages) {
  const modalContent = document.getElementById('modal-inner-content');
  if (!modalContent) return;

  const isOverdue = detail.is_overdue || stages.some(s => s.is_overdue);

  let stagesHtml = '';
  stages.forEach(stage => {
    let badgeColor = 'bg-slate-100 text-slate-600 border-slate-200';
    let icon = `
      <div class="w-8 h-8 rounded-full bg-slate-200 text-slate-600 font-bold text-xs flex items-center justify-center">
        ${stage.stage_no}
      </div>
    `;

    if (stage.status === 'Selesai') {
      badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
      icon = `
        <div class="w-8 h-8 rounded-full bg-emerald-500 text-white font-bold text-xs flex items-center justify-center shadow">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
        </div>
      `;
    } else if (stage.status === 'Sedang Berjalan') {
      if (stage.is_overdue) {
        badgeColor = 'bg-orange-50 text-orange-800 border-orange-200';
        icon = `
          <div class="w-8 h-8 rounded-full bg-orange-500 text-white font-bold text-xs flex items-center justify-center ring-4 ring-orange-100 animate-pulse">
            ${stage.stage_no}
          </div>
        `;
      } else {
        badgeColor = 'bg-blue-50 text-blue-700 border-blue-200';
        icon = `
          <div class="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center ring-4 ring-blue-100">
            ${stage.stage_no}
          </div>
        `;
      }
    }

    const hasDoc = stage.attached_document && stage.attached_document.file_name;

    stagesHtml += `
      <div class="timeline-step ${stage.status === 'Selesai' ? 'completed' : (stage.status === 'Sedang Berjalan' ? 'in-progress' : '')} flex gap-4 pb-6">
        <div class="flex-shrink-0 pt-0.5">${icon}</div>
        <div class="flex-1 bg-white border border-slate-200 rounded-xl p-4 shadow-sm hover:border-blue-300 transition-colors">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">${stage.category || 'Tahapan'}</span>
              <h4 class="font-bold text-slate-900 text-sm">${stage.stage_name}</h4>
            </div>
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeColor}">
              ${stage.is_overdue ? '⚠️ Terhambat' : stage.status}
            </span>
          </div>

          <div class="mt-3 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 border-t border-slate-100 pt-3">
            <div class="flex items-center gap-4">
              <span><strong>Mulai:</strong> ${stage.start_date || '-'}</span>
              <span><strong>Batas Akhir:</strong> ${stage.end_date || '-'}</span>
            </div>

            ${hasDoc ? `
              <a href="${stage.attached_document.url}" target="_blank" download class="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-800 font-semibold bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition-colors">
                <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                ${stage.attached_document.file_name}
              </a>
            ` : '<span class="text-slate-400 italic">Belum ada lampiran dokumen</span>'}
          </div>
        </div>
      </div>
    `;
  });

  // Render 10 Proposal Kegiatan Table
  const proposals = detail.proposals || [];
  let proposalsHtml = '';
  if (proposals.length > 0) {
    proposals.forEach((p, idx) => {
      proposalsHtml += `
        <tr class="hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0 text-xs">
          <td class="py-3.5 px-3 text-center font-bold text-slate-400">${idx + 1}</td>
          <td class="py-3.5 px-3">
            <div class="font-bold text-slate-900 text-sm">${p.judul}</div>
            <div class="text-slate-500 mt-0.5">Peneliti: <span class="font-semibold text-slate-700">${p.peneliti}</span></div>
          </td>
          <td class="py-3.5 px-3">
            <span class="font-semibold text-blue-800 bg-blue-50 px-2 py-0.5 rounded">${p.pt}</span>
          </td>
          <td class="py-3.5 px-3 font-bold text-slate-900 text-right">
            ${formatRupiahFull(p.dana)}
          </td>
          <td class="py-3.5 px-3 text-center">
            <span class="px-2 py-0.5 rounded-full font-bold text-[10px] ${p.output === 'PATEN' ? 'bg-amber-100 text-amber-800' : (p.output === 'PROTOTIPE' ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800')}">${p.output}</span>
            <div class="text-[10px] text-slate-400 mt-0.5">${p.tag || ''}</div>
          </td>
          <td class="py-3.5 px-3 text-center">
            <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">${p.status || 'Aktif'}</span>
          </td>
        </tr>
      `;
    });
  } else {
    proposalsHtml = `
      <tr>
        <td colspan="6" class="text-center py-6 text-slate-400">Belum ada proposal terdata.</td>
      </tr>
    `;
  }

  modalContent.innerHTML = `
    <!-- Header Modal -->
    <div class="p-6 border-b border-slate-100 bg-slate-50/50 rounded-t-2xl">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div class="flex items-center gap-2">
          <span class="direktorat-pill">${detail.direktorat}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700">${detail.sumber_dana}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-200 text-slate-700">Tahun ${detail.tahun_pelaksanaan || 2026}</span>
        </div>
        ${isOverdue ? `
          <div class="flex items-center gap-1.5 px-3 py-1 bg-red-100 border border-red-200 text-red-700 rounded-full text-xs font-bold">
            <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>
            Status: Terhambat (Melewati Batas Waktu Tahapan)
          </div>
        ` : ''}
      </div>
      <h2 class="text-xl font-extrabold text-slate-900">${detail.nama_program}</h2>
      <p class="text-sm text-slate-500 mt-1">${detail.deskripsi || ''}</p>

      <!-- Key Metrics Overview Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">
        <div class="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span class="text-xs font-semibold text-slate-400 block">Total Anggaran Disetujui</span>
          <span class="text-lg font-bold text-blue-700 mt-1 block">${formatRupiahFull(detail.total_anggaran)}</span>
        </div>
        <div class="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span class="text-xs font-semibold text-slate-400 block">Total Proposal Tergabung</span>
          <span class="text-lg font-bold text-slate-900 mt-1 block">${detail.total_proposal_count || 10} Proposal Kegiatan</span>
        </div>
        <div class="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
          <span class="text-xs font-semibold text-slate-400 block">Status Pelaksanaan</span>
          <span class="text-lg font-bold text-emerald-600 mt-1 block">${detail.status}</span>
        </div>
      </div>
    </div>

    <!-- Navigation Tabs in Modal -->
    <div class="px-6 pt-4 bg-slate-50 border-b border-slate-200 flex items-center gap-4">
      <button id="tab-btn-timeline" onclick="switchModalTab('timeline')" class="pb-3 border-b-2 border-blue-600 text-blue-700 font-bold text-sm flex items-center gap-2">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
        Timeline 19 Tahapan Baku & Dokumen
      </button>
      <button id="tab-btn-proposals" onclick="switchModalTab('proposals')" class="pb-3 border-b-2 border-transparent text-slate-500 hover:text-slate-900 font-semibold text-sm flex items-center gap-2">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
        Daftar 10 Proposal Kegiatan (${proposals.length || 10})
      </button>
    </div>

    <!-- Tab 1: 19 Stages Timeline Flow -->
    <div id="tab-content-timeline" class="p-6 bg-slate-50/30">
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-extrabold text-slate-900 text-base">Timeline 19 Tahapan Baku Program & Realisasi</h3>
        <span class="text-xs text-slate-500 font-medium">Aturan Bisnis Sesuai FSD Ditjen Risbang × LPDP</span>
      </div>

      <div class="mt-4">
        ${stagesHtml}
      </div>
    </div>

    <!-- Tab 2: 10 Proposal Kegiatan Table -->
    <div id="tab-content-proposals" class="hidden p-6 bg-white">
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-extrabold text-slate-900 text-base">Daftar 10 Proposal Kegiatan Riset Tergabung</h3>
        <span class="text-xs text-slate-500 font-medium">Data Terverifikasi Lolos Pendanaan</span>
      </div>

      <div class="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-400">
              <th class="py-3 px-3 text-center w-10">NO</th>
              <th class="py-3 px-3">JUDUL RISET & PENELITI</th>
              <th class="py-3 px-3">INSTANSI (PT)</th>
              <th class="py-3 px-3 text-right">DANA DISETUJUI</th>
              <th class="py-3 px-3 text-center">TARGET LUARAN</th>
              <th class="py-3 px-3 text-center">STATUS PENCAIRAN</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            ${proposalsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function switchModalTab(tabName) {
  const tabTimelineBtn = document.getElementById('tab-btn-timeline');
  const tabProposalsBtn = document.getElementById('tab-btn-proposals');
  const contentTimeline = document.getElementById('tab-content-timeline');
  const contentProposals = document.getElementById('tab-content-proposals');

  if (tabName === 'timeline') {
    tabTimelineBtn.className = "pb-3 border-b-2 border-blue-600 text-blue-700 font-bold text-sm flex items-center gap-2";
    tabProposalsBtn.className = "pb-3 border-b-2 border-transparent text-slate-500 hover:text-slate-900 font-semibold text-sm flex items-center gap-2";
    contentTimeline.classList.remove('hidden');
    contentProposals.classList.add('hidden');
  } else {
    tabTimelineBtn.className = "pb-3 border-b-2 border-transparent text-slate-500 hover:text-slate-900 font-semibold text-sm flex items-center gap-2";
    tabProposalsBtn.className = "pb-3 border-b-2 border-blue-600 text-blue-700 font-bold text-sm flex items-center gap-2";
    contentTimeline.classList.add('hidden');
    contentProposals.classList.remove('hidden');
  }
}

function setupModalEvents() {
  const modal = document.getElementById('programDetailModal');
  const closeBtn = document.getElementById('closeModalBtn');
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
  }
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  }
}

window.openProgramDetailModal = openProgramDetailModal;
window.filterByDirektorat = filterByDirektorat;
window.switchModalTab = switchModalTab;

