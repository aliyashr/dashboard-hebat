/**
 * App Controller for Dashboard & Direktori Proposal (Modul 2)
 * Handles UI interactions, metric cards, financial statistics, 5 stages proposal status, and proposal drill-down modal.
 */

document.addEventListener('DOMContentLoaded', () => {
  initProposalsDashboard();
});

let currentProposalFilters = {
  search: '',
  direktorat: 'Semua',
  status: 'Semua',
  sumber_dana: 'Semua',
  program: 'Semua'
};

async function initProposalsDashboard() {
  setupProposalFilterDropdowns();
  setupProposalSearchInput();
  setupProposalModalEvents();
  await loadProposalsSummary();
  await loadProposalsTable();
}

/**
 * Format Anggaran Rupiah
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
 * 1. Muat data summary proposal (4 Top Cards + Statistik Keuangan + Status 5 Tahapan)
 */
async function loadProposalsSummary() {
  const summary = await ApiService.getProposalsSummary(currentProposalFilters);
  const topStats = summary.top_stats || {};
  const keuangan = summary.keuangan || {};

  // Render 4 Top Cards
  document.getElementById('card-proposal-count').textContent = topStats.total_proposal || 6;
  document.getElementById('card-peneliti-count').textContent = topStats.total_peneliti || 47;
  document.getElementById('card-mahasiswa-count').textContent = topStats.total_mahasiswa || 128;
  document.getElementById('card-pt-count').textContent = topStats.total_instansi || 34;

  // Render Statistik Keuangan
  document.getElementById('stat-total-dana').textContent = formatRupiahShort(keuangan.total_dana || 2700000000);
  document.getElementById('stat-dana-disetujui').textContent = formatRupiahShort(keuangan.dana_disetujui || 2500000000);
  document.getElementById('stat-dana-dicairkan').textContent = formatRupiahShort(keuangan.dana_dicairkan || 1700000000);
  
  const percentage = keuangan.persentase_cair || 65;
  const progressBar = document.getElementById('stat-progress-bar');
  const progressText = document.getElementById('stat-progress-text');
  if (progressBar) progressBar.style.width = `${percentage}%`;
  if (progressText) progressText.textContent = `${percentage}%`;

  // Render Status 5 Tahapan Proposal
  renderProposalStagesWidget(summary.stage_stats || []);
}

function renderProposalStagesWidget(stageStats) {
  const container = document.getElementById('proposal-stages-container');
  if (!container) return;

  const defaultStages = [
    { order: 1, name: "Kontrak Pendanaan", countText: "1 berjalan", colorClass: "bg-red-500", textClass: "text-blue-600 font-semibold" },
    { order: 2, name: "Pencairan Tahap I (70%)", countText: "1 berjalan", colorClass: "bg-amber-400 text-slate-900", textClass: "text-blue-600 font-semibold" },
    { order: 3, name: "Pelaksanaan Program & Laporan Kemajuan", countText: "2 berjalan", colorClass: "bg-emerald-500", textClass: "text-blue-600 font-semibold" },
    { order: 4, name: "Monitoring & Pencairan Tahap II (30%)", countText: "1 berjalan", colorClass: "bg-emerald-600", textClass: "text-blue-600 font-semibold" },
    { order: 5, name: "Laporan Akhir & Review Keberlanjutan", countText: "1 selesai", colorClass: "bg-emerald-500", textClass: "text-emerald-600 font-bold" }
  ];

  let html = '';
  defaultStages.forEach(st => {
    html += `
      <div class="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-b-0 text-xs">
        <div class="flex items-center gap-2.5">
          <span class="w-5 h-5 rounded-full ${st.colorClass} text-white font-bold flex items-center justify-center text-[10px] shrink-0">
            ${st.order}
          </span>
          <span class="text-slate-700 font-medium">${st.name}</span>
        </div>
        <span class="${st.textClass}">${st.countText}</span>
      </div>
    `;
  });

  container.innerHTML = html;
}

/**
 * 2. Muat dan Render Data Table Direktori Proposal
 */
async function loadProposalsTable() {
  const tableBody = document.getElementById('proposals-table-body');
  const countBadge = document.getElementById('proposal-count-display');
  if (!tableBody) return;

  tableBody.innerHTML = `
    <tr>
      <td colspan="9" class="text-center py-8 text-slate-400">
        <svg class="animate-spin h-6 w-6 mx-auto text-blue-600 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
        </svg>
        Memuat direktori proposal...
      </td>
    </tr>
  `;

  const proposals = await ApiService.getProposals(currentProposalFilters);

  if (countBadge) {
    countBadge.textContent = `Menampilkan ${proposals.length} proposal`;
  }

  if (!proposals || proposals.length === 0) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="9" class="text-center py-10 text-slate-400">
          <p class="font-medium text-slate-600">Tidak ada proposal yang sesuai dengan filter.</p>
          <p class="text-xs mt-1">Coba sesuaikan kata kunci pencarian atau reset filter.</p>
        </td>
      </tr>
    `;
    return;
  }

  let rowsHtml = '';
  proposals.forEach((prop, index) => {
    // Tentukan styling status pill persis sesuai screenshot:
    // Tahap 1: Orange/Red (#EF4444)
    // Tahap 2: Yellow (#EAB308)
    // Tahap 3: Green (#84CC16 / #22C55E)
    // Tahap 4: Green (#10B981)
    // Selesai: Emerald (#059669)
    let statusClass = 'bg-amber-100 text-amber-800';
    let dotClass = 'bg-amber-500';
    let statusLabel = prop.status || 'Tahap 1';

    if (statusLabel === 'Tahap 1') {
      statusClass = 'bg-orange-500 text-white font-bold';
      dotClass = 'bg-white';
    } else if (statusLabel === 'Tahap 2') {
      statusClass = 'bg-yellow-400 text-yellow-950 font-bold';
      dotClass = 'bg-amber-700';
    } else if (statusLabel === 'Tahap 3') {
      statusClass = 'bg-lime-500 text-white font-bold';
      dotClass = 'bg-white';
    } else if (statusLabel === 'Tahap 4') {
      statusClass = 'bg-emerald-600 text-white font-bold';
      dotClass = 'bg-white';
    } else if (statusLabel === 'Selesai') {
      statusClass = 'bg-emerald-600 text-white font-bold';
      dotClass = 'bg-white';
    }

    const shortProgName = prop.program_short || (prop.nama_program ? (prop.nama_program.length > 25 ? prop.nama_program.substring(0, 25) + '...' : prop.nama_program) : '-');

    rowsHtml += `
      <tr class="hover:bg-slate-50/80 transition-colors border-b border-slate-100 last:border-b-0 cursor-pointer" onclick="openProposalDetailModal('${prop.id}')">
        <td class="py-4 px-3 text-xs font-semibold text-slate-400 text-center">${index + 1}</td>
        <td class="py-4 px-4 max-w-xs">
          <div class="font-bold text-slate-900 text-sm leading-snug hover:text-blue-600 transition-colors">${prop.judul_proposal}</div>
        </td>
        <td class="py-4 px-3">
          <span class="text-xs text-slate-500 leading-tight block">${shortProgName}</span>
        </td>
        <td class="py-4 px-3">
          <span class="text-xs font-semibold text-slate-800">${prop.peneliti_ketua}</span>
        </td>
        <td class="py-4 px-3">
          <span class="text-xs text-slate-600">${prop.perguruan_tinggi}</span>
        </td>
        <td class="py-4 px-3">
          <span class="direktorat-pill text-[11px] px-2.5 py-0.5">${prop.direktorat}</span>
        </td>
        <td class="py-4 px-3 text-center">
          <span class="sumber-dana-tag font-bold text-xs">${prop.sumber_dana}</span>
        </td>
        <td class="py-4 px-3 text-center">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] ${statusClass}">
            <span class="w-1.5 h-1.5 rounded-full ${dotClass}"></span>
            ${statusLabel}
          </span>
        </td>
        <td class="py-4 px-3 text-right">
          <button onclick="event.stopPropagation(); openProposalDetailModal('${prop.id}')" class="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-600 transition-colors px-2 py-1 rounded hover:bg-blue-50">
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
 * Filter Events Setup for Proposal
 */
function setupProposalFilterDropdowns() {
  const dropdownConfigs = [
    { btnId: 'btn-filter-prop-direktorat', menuId: 'menu-filter-prop-direktorat', key: 'direktorat', labelId: 'label-filter-prop-direktorat', defaultLabel: 'Direktorat' },
    { btnId: 'btn-filter-prop-status', menuId: 'menu-filter-prop-status', key: 'status', labelId: 'label-filter-prop-status', defaultLabel: 'Status' },
    { btnId: 'btn-filter-prop-dana', menuId: 'menu-filter-prop-dana', key: 'sumber_dana', labelId: 'label-filter-prop-dana', defaultLabel: 'Sumber Dana' },
    { btnId: 'btn-filter-prop-program', menuId: 'menu-filter-prop-program', key: 'program', labelId: 'label-filter-prop-program', defaultLabel: 'Program' },
  ];

  dropdownConfigs.forEach(cfg => {
    const btn = document.getElementById(cfg.btnId);
    const menu = document.getElementById(cfg.menuId);
    const label = document.getElementById(cfg.labelId);

    if (btn && menu) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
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
          currentProposalFilters[cfg.key] = val;
          if (label) {
            label.textContent = val === 'Semua' ? cfg.defaultLabel : val;
          }
          menu.querySelectorAll('.filter-dropdown-item').forEach(i => i.classList.remove('active'));
          item.classList.add('active');
          menu.classList.remove('show');
          loadProposalsTable();
        });
      });
    }
  });

  document.addEventListener('click', () => {
    document.querySelectorAll('.filter-dropdown-menu').forEach(m => m.classList.remove('show'));
  });
}

function setupProposalSearchInput() {
  const searchInput = document.getElementById('search-proposal-input');
  if (searchInput) {
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        currentProposalFilters.search = e.target.value.trim();
        loadProposalsTable();
      }, 300);
    });
  }
}

/**
 * 3. Modal Drill-down Detail Proposal
 */
async function openProposalDetailModal(proposalId) {
  const modal = document.getElementById('proposalDetailModal');
  const modalContent = document.getElementById('proposal-modal-inner-content');
  if (!modal || !modalContent) return;

  modal.classList.remove('hidden');
  modalContent.innerHTML = `
    <div class="py-12 text-center text-slate-400">
      <svg class="animate-spin h-8 w-8 mx-auto text-blue-600 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
      </svg>
      Memuat rincian informasi dan tahapan proposal riset...
    </div>
  `;

  const detail = await ApiService.getProposalDetail(proposalId);
  renderProposalModalContent(detail);
}

function renderProposalModalContent(detail) {
  const modalContent = document.getElementById('proposal-modal-inner-content');
  if (!modalContent) return;

  const info = detail.informasi || {};
  const tahapan = detail.tahapan || [];

  let stagesHtml = '';
  tahapan.forEach((stage, idx) => {
    let badgeColor = 'bg-slate-100 text-slate-600 border-slate-200';
    let icon = `
      <div class="w-7 h-7 rounded-full bg-slate-200 text-slate-600 font-bold text-xs flex items-center justify-center">
        ${idx + 1}
      </div>
    `;

    if (stage.status === 'Selesai') {
      badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200';
      icon = `
        <div class="w-7 h-7 rounded-full bg-emerald-500 text-white font-bold text-xs flex items-center justify-center shadow">
          <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>
        </div>
      `;
    } else if (stage.status === 'Aktif') {
      badgeColor = 'bg-blue-50 text-blue-700 border-blue-200';
      icon = `
        <div class="w-7 h-7 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center ring-4 ring-blue-100">
          ${idx + 1}
        </div>
      `;
    }

    stagesHtml += `
      <div class="flex items-center justify-between p-3.5 bg-white border border-slate-200 rounded-xl shadow-sm mb-2 hover:border-blue-300 transition-colors">
        <div class="flex items-center gap-3">
          ${icon}
          <div>
            <h5 class="font-bold text-slate-900 text-xs">${stage.nama_tahap}</h5>
            <span class="text-[11px] text-slate-400">Tahap ${idx + 1} dari 5 Tahapan Proposal</span>
          </div>
        </div>
        <span class="px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeColor}">
          ${stage.status}
        </span>
      </div>
    `;
  });

  modalContent.innerHTML = `
    <!-- Header Modal -->
    <div class="p-6 border-b border-slate-100 bg-slate-50/50 rounded-t-2xl">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-2">
        <div class="flex items-center gap-2">
          <span class="direktorat-pill">${info.direktorat}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700">${info.sumber_dana}</span>
          <span class="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">${info.kategori || 'Riset Unggulan'}</span>
        </div>
        <span class="px-3 py-1 bg-slate-100 text-slate-700 rounded-full text-xs font-bold">
          Tahun Anggaran ${info.tahun || 2026}
        </span>
      </div>
      <h2 class="text-xl font-extrabold text-slate-900">${info.judul_proposal}</h2>
      <div class="mt-2 text-xs text-slate-500 flex flex-wrap items-center gap-4">
        <span><strong>Peneliti Utama:</strong> ${info.ketua_peneliti}</span>
        <span>&bull;</span>
        <span><strong>Perguruan Tinggi:</strong> ${info.perguruan_tinggi} (${info.wilayah})</span>
        <span>&bull;</span>
        <span><strong>Program:</strong> ${info.nama_program}</span>
      </div>

      <!-- Financial Breakdown Card -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
        <div class="bg-white p-3 rounded-xl border border-slate-200">
          <span class="text-[11px] font-semibold text-slate-400 block">Dana Disetujui</span>
          <span class="text-base font-bold text-blue-700 mt-0.5 block">${formatRupiahFull(info.dana_disetujui || 500000000)}</span>
        </div>
        <div class="bg-white p-3 rounded-xl border border-slate-200">
          <span class="text-[11px] font-semibold text-slate-400 block">Pencairan Tahap I (70%)</span>
          <span class="text-base font-bold text-emerald-600 mt-0.5 block">${formatRupiahFull((info.dana_disetujui || 500000000) * 0.7)}</span>
        </div>
        <div class="bg-white p-3 rounded-xl border border-slate-200">
          <span class="text-[11px] font-semibold text-slate-400 block">Pencairan Tahap II (30%)</span>
          <span class="text-base font-bold text-slate-700 mt-0.5 block">${formatRupiahFull((info.dana_disetujui || 500000000) * 0.3)}</span>
        </div>
      </div>
    </div>

    <!-- Abstrak & 5 Stages Flow -->
    <div class="p-6 bg-slate-50/40 space-y-6">
      <!-- Abstrak -->
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <h4 class="font-extrabold text-slate-900 text-xs uppercase tracking-wider mb-2 text-slate-400">Ringkasan Abstrak Penelitian</h4>
        <p class="text-xs text-slate-600 leading-relaxed">${info.abstrak || 'Tidak ada deskripsi abstrak yang dilampirkan.'}</p>
      </div>

      <!-- 5 Stages Flow -->
      <div>
        <div class="flex items-center justify-between mb-3">
          <h4 class="font-extrabold text-slate-900 text-sm">Alur & Status 5 Tahapan Proposal</h4>
          <span class="text-xs text-slate-400 font-medium">Sesuai Regulasi Pendanaan LPDP</span>
        </div>
        ${stagesHtml}
      </div>
    </div>
  `;
}

function setupProposalModalEvents() {
  const modal = document.getElementById('proposalDetailModal');
  const closeBtn = document.getElementById('closeProposalModalBtn');
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => modal.classList.add('hidden'));
  }
  if (modal) {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.add('hidden');
    });
  }
}

window.openProposalDetailModal = openProposalDetailModal;

