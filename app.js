// Fitur yang dipenuhi: #1, #2, #3, #4, #5, #6, #7, #8, #9, #10, #11, #12

/**
 * ============================================================================
 * FRONTEND CONTROLLER, API CLIENT & STATE ENGINE - ASIX-RT62-BAHAGIA
 * Menghubungkan index.html + style.css ke Google Apps Script Web App API
 * Dilengkapi Mode Preview Lokal Otomatis apabila GAS_API_URL masih kosong.
 * ============================================================================
 */

// TEMPELKAN URL WEB APP GOOGLE APPS SCRIPT ANDA DI BAWAH INI:
const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbwiGIotLCFK02NGWQv1FkU1xFSZAXcLBC6D1je7ULFou0wsz08v-hDDfmgoRdJa7Lb_/exec';
/**
 * Global Application State
 */
const APP_STATE = {
  currentView: 'beranda',
  isAdmin: false,
  adminPassword: '',
  settings: {
    nama_aplikasi: 'asix-rt62-bahagia',
    judul_wilayah: 'Puri Indah RT62 / RW10 Bahagia, Sidoarjo',
    tagline: 'Bersih - Aman - Hijau - Agamis - Guyub - Inovatif - Atraktif',
    alamat_sekretariat: 'FB06A-RT62-RW10, Puri Indah, Sidoarjo',
    nominal_iuran_bulanan: '100000',
    no_darurat: '6285731194620',
    no_ketua_rt: '6285731194620',
    no_satpam: '6285731194620',
    no_puskesmas: '0318941051',
    no_damkar: '113',
    no_polsek: '0318961110',
    logo_url: 'assets/logo-rt62.webp',
    banner_musholla_url: 'assets/bg-musholla-rt62.webp',
    banner_pos_url: 'assets/bg-pos-rt62.webp'
  },
  kasSummary: { totalMasuk: 0, totalKeluar: 0, saldo: 0 },
  beritaFilter: { kategori: 'Semua', search: '', limit: 6, offset: 0, total: 0 },
  beritaItems: [],
  keuanganFilter: { blok: 'SEMUA', search: '', limit: 15, offset: 0, totalWarga: 0 },
  wargaIuranItems: [],
  mutasiKasItems: [],
  direktoriFilter: { tipe: 'Semua', search: '' },
  direktoriItems: [],
  suratList: [],
  aduanList: [],
  adminData: {
    warga: [],
    kas: [],
    berita: [],
    direktori: [],
    surat: [],
    aduan: []
  },
  uploads: {
    aduanFotoBase64: '',
    kasBuktiBase64: '',
    beritaFotoBase64: '',
    logoBase64: '',
    bannerMushollaBase64: '',
    bannerPosBase64: ''
  }
};

let debounceTimers = {};

/**
 * ============================================================================
 * INISIALISASI SAAT HALAMAN DIMUAT
 * ============================================================================
 */
document.addEventListener('DOMContentLoaded', function() {
  initLocalDemoStore_();
  updateSyncBadge_();
  refreshAllData();
});

function updateSyncBadge_() {
  const badge = document.getElementById('sync-badge-desktop');
  if (!badge) return;
  if (!GAS_API_URL) {
    badge.innerHTML =
      '<span class="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>' +
      '<span class="truncate" title="Isi konstanta GAS_API_URL di app.js untuk sinkronisasi online">Mode Preview Lokal</span>';
  } else {
    badge.innerHTML =
      '<span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>' +
      '<span class="truncate">Terhubung Google Sheets</span>';
  }
}

async function refreshAllData() {
  const refreshIcon = document.getElementById('refresh-icon');
  if (refreshIcon) refreshIcon.classList.add('animate-spin-once');

  try {
    await Promise.all([
      loadDashboardData(),
      loadBeritaData(),
      loadKeuanganData(),
      loadDirektoriData(),
      loadLayananStatusData()
    ]);

    if (APP_STATE.isAdmin && APP_STATE.adminPassword) {
      await loadAdminPanelData();
    }
  } finally {
    if (refreshIcon) {
      setTimeout(function() {
        refreshIcon.classList.remove('animate-spin-once');
      }, 450);
    }
  }
}

/**
 * ============================================================================
 * NAVIGASI VIEW & DIALOG HELPER
 * ============================================================================
 */
function navigateTo(viewId) {
  if (viewId === 'admin' && !APP_STATE.isAdmin) {
    openModal('modal-login-admin');
    return;
  }

  APP_STATE.currentView = viewId;

  document.querySelectorAll('.app-view').forEach(function(sec) {
    sec.classList.add('hidden');
  });

  const target = document.getElementById('view-' + viewId);
  if (target) {
    target.classList.remove('hidden');
  }

  // Update status aktif Sidebar Laptop
  document.querySelectorAll('.nav-btn').forEach(function(btn) {
    const isMatch = btn.getAttribute('data-nav') === viewId;
    btn.classList.toggle('active', isMatch);
  });

  // Update status aktif Floating Bottom Nav HP
  document.querySelectorAll('.m-nav-btn').forEach(function(btn) {
    const isMatch = btn.getAttribute('data-mnav') === viewId;
    btn.classList.toggle('active', isMatch);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openModal(dialogId) {
  const dlg = document.getElementById(dialogId);
  if (dlg && typeof dlg.showModal === 'function') {
    dlg.showModal();
  }
}

function closeModal(dialogId) {
  const dlg = document.getElementById(dialogId);
  if (dlg && typeof dlg.close === 'function') {
    dlg.close();
  }
}

function openImageViewer(url, caption) {
  if (!url) return;
  document.getElementById('image-viewer-src').src = url;
  document.getElementById('image-viewer-caption').textContent = caption || 'Pratinjau Lampiran';
  openModal('modal-image-viewer');
}

function showToast(message, type) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const palette = {
    success: 'bg-emerald-900 text-white border-emerald-500/40',
    error: 'bg-red-900 text-white border-red-500/40',
    info: 'bg-shell-dark text-white border-white/15'
  };
  const cls = palette[type] || palette.info;

  const toast = document.createElement('div');
  toast.className = 'pointer-events-auto px-4 py-3 rounded-2xl border shadow-xl text-xs font-medium flex items-center justify-between gap-3 transition-all ' + cls;
  toast.innerHTML =
    '<span>' + escapeHtml_(message) + '</span>' +
    '<button type="button" onclick="this.parentElement.remove()" class="opacity-70 hover:opacity-100 font-bold">✕</button>';

  container.appendChild(toast);
  setTimeout(function() {
    if (toast.parentElement) toast.remove();
  }, 4200);
}

/**
 * ============================================================================
 * HTTP CLIENT ANTI-CORS (GOOGLE APPS SCRIPT) + FALLBACK DEMO LOKAL
 * ============================================================================
 */
async function apiGet(action, paramsObj) {
  if (!GAS_API_URL) {
    return localMockGet_(action, paramsObj || {});
  }

  const url = new URL(GAS_API_URL);
  url.searchParams.set('action', action);
  if (paramsObj) {
    Object.keys(paramsObj).forEach(function(key) {
      if (paramsObj[key] !== undefined && paramsObj[key] !== null) {
        url.searchParams.set(key, String(paramsObj[key]));
      }
    });
  }

  const res = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow'
  });
  const json = await res.json();
  if (json.status !== 'success') {
    throw new Error(json.message || 'Gagal memuat data dari server.');
  }
  return json.data;
}

async function apiPost(payload) {
  if (!GAS_API_URL) {
    return localMockPost_(payload);
  }

  // Menggunakan text/plain agar terhindar dari preflight CORS OPTIONS di Google Apps Script
  const res = await fetch(GAS_API_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify(payload)
  });

  const json = await res.json();
  if (json.status !== 'success') {
    throw new Error(json.message || 'Gagal menyimpan data ke server.');
  }
  return json.data;
}

/**
 * ============================================================================
 * KOMPRESI GAMBAR CANVAS SEBELUM UPLOAD BASE64 (#4, #7, #10)
 * ============================================================================
 */
function compressImageToBase64_(file, maxWidth, quality) {
  return new Promise(function(resolve, reject) {
    if (!file) {
      resolve('');
      return;
    }
    const reader = new FileReader();
    reader.onload = function(evt) {
      const img = new Image();
      img.onload = function() {
        let width = img.width;
        let height = img.height;
        const limitW = maxWidth || 1080;

        if (width > limitW) {
          height = Math.round((height * limitW) / width);
          width = limitW;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const dataUrl = canvas.toDataURL(mime, quality || 0.78);
        resolve(dataUrl);
      };
      img.onerror = function() {
        reject(new Error('Gagal memproses file gambar.'));
      };
      img.src = evt.target.result;
    };
    reader.onerror = function() {
      reject(new Error('Gagal membaca file gambar.'));
    };
    reader.readAsDataURL(file);
  });
}

async function previewCompressedImage(inputEl, previewImgId, stateUploadKey) {
  const file = inputEl.files && inputEl.files[0];
  const previewEl = document.getElementById(previewImgId);
  if (!file) {
    APP_STATE.uploads[stateUploadKey] = '';
    if (previewEl) previewEl.classList.add('hidden');
    return;
  }

  try {
    const base64 = await compressImageToBase64_(file, 1080, 0.78);
    APP_STATE.uploads[stateUploadKey] = base64;
    if (previewEl) {
      previewEl.src = base64;
      previewEl.classList.remove('hidden');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleAssetFileChange(inputEl, stateUploadKey) {
  const file = inputEl.files && inputEl.files[0];
  if (!file) {
    APP_STATE.uploads[stateUploadKey] = '';
    return;
  }
  try {
    APP_STATE.uploads[stateUploadKey] = await compressImageToBase64_(file, 1280, 0.82);
    showToast('Gambar siap diunggah saat menyimpan pengaturan.', 'info');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/**
 * ============================================================================
 * FITUR #1: BERANDA & IDENTITAS DINAMIS WHITE-LABEL
 * ============================================================================
 */
async function loadDashboardData() {
  try {
    const data = await apiGet('getDashboard');
    if (data.settings) {
      APP_STATE.settings = Object.assign({}, APP_STATE.settings, data.settings);
      applyWhiteLabelSettings_();
    }
    if (data.kasSummary) {
      APP_STATE.kasSummary = data.kasSummary;
      renderKasSummaryCards_();
    }
    renderBerandaBerita_(data.latestBerita || []);
    renderBerandaKas_(data.latestKas || []);

    if (data.layananCount) {
      document.getElementById('stat-surat-diproses').textContent = data.layananCount.suratDiproses || 0;
      document.getElementById('stat-aduan-aktif').textContent = data.layananCount.aduanAktif || 0;
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function applyWhiteLabelSettings_() {
  const s = APP_STATE.settings;
  const appName = s.nama_aplikasi || 'asix-rt62-bahagia';
  const tagline = s.tagline || 'Bersih - Aman - Hijau - Agamis - Guyub - Inovatif - Atraktif';
  const alamat = s.alamat_sekretariat || 'FB06A-RT62-RW10, Puri Indah, Sidoarjo';
  const wilayah = s.judul_wilayah || 'Puri Indah RT62 / RW10 Bahagia, Sidoarjo';
  const logoUrl = s.logo_url || 'assets/logo-rt62.webp';
  const mushollaUrl = s.banner_musholla_url || 'assets/bg-musholla-rt62.webp';
  const posUrl = s.banner_pos_url || 'assets/bg-pos-rt62.webp';

  document.title = appName + ' — ' + wilayah;
  setText_('sidebar-app-name', appName);
  setText_('sidebar-address', alamat.split(',')[0]);
  setText_('header-app-name', appName);
  setText_('header-tagline', tagline);
  setText_('hero-wilayah', wilayah);
  setText_('hero-tagline', tagline);
  setText_('hero-alamat', alamat);

  ['sidebar-logo', 'mobile-header-logo'].forEach(function(id) {
    const el = document.getElementById(id);
    if (el) el.src = logoUrl;
  });

  const mushollaEl = document.getElementById('hero-musholla-img');
  if (mushollaEl) mushollaEl.src = mushollaUrl;

  const posEl = document.getElementById('darurat-pos-img');
  if (posEl) posEl.src = posUrl;

  // Update tombol darurat 1-klik (#9)
  const noSatpam = cleanDigits_(s.no_satpam || s.no_darurat || '6285731194620');
  const noKetua = cleanDigits_(s.no_ketua_rt || s.no_darurat || '6285731194620');
  const noDamkar = cleanDigits_(s.no_damkar || '113');
  const noPolsek = cleanDigits_(s.no_polsek || '0318961110');
  const noPuskesmas = cleanDigits_(s.no_puskesmas || '0318941051');

  setText_('darurat-satpam-num', noSatpam);
  setHref_('btn-wa-satpam', 'https://wa.me/' + noSatpam + '?text=' + encodeURIComponent('DARURAT RT62: Mohon bantuan petugas Pos Security segera!'));
  setHref_('btn-tel-satpam', 'tel:' + noSatpam);

  setText_('darurat-ketua-num', noKetua);
  setHref_('btn-wa-ketua', 'https://wa.me/' + noKetua + '?text=' + encodeURIComponent('Halo Ketua RT62, mohon koordinasi segera terkait situasi darurat lingkungan.'));
  setHref_('btn-tel-ketua', 'tel:' + noKetua);

  setText_('darurat-damkar-num', noDamkar);
  setHref_('btn-tel-damkar', 'tel:' + noDamkar);

  setText_('darurat-polsek-num', noPolsek);
  setHref_('btn-tel-polsek', 'tel:' + noPolsek);

  setText_('darurat-puskesmas-num', noPuskesmas);
  setHref_('btn-tel-puskesmas', 'tel:' + noPuskesmas);
}

function renderKasSummaryCards_() {
  const sum = APP_STATE.kasSummary;
  setText_('hero-saldo-kas', formatRupiah_(sum.saldo));
  setText_('hero-kas-masuk', formatRupiah_(sum.totalMasuk));
  setText_('hero-kas-keluar', formatRupiah_(sum.totalKeluar));

  setText_('keu-total-masuk', formatRupiah_(sum.totalMasuk));
  setText_('keu-total-keluar', formatRupiah_(sum.totalKeluar));
  setText_('keu-saldo-akhir', formatRupiah_(sum.saldo));
}

function renderBerandaBerita_(items) {
  const container = document.getElementById('beranda-berita-list');
  if (!container) return;

  if (!items.length) {
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/60 text-center text-xs text-light-on-surface-variant">Belum ada pengumuman terbaru.</div>';
    return;
  }

  container.innerHTML = items.slice(0, 3).map(function(b) {
    return (
      '<article onclick="openBeritaDetail(\'' + escapeAttr_(b.ID_Berita) + '\')" class="cursor-pointer p-4 rounded-2xl bg-white border border-light-outline-variant/60 hover:border-light-primary transition-all flex gap-3.5 items-start">' +
        (b.Foto_URL
          ? '<img src="' + escapeAttr_(b.Foto_URL) + '" alt="" class="w-20 h-20 rounded-xl object-cover shrink-0 bg-light-surface-container">'
          : '<div class="w-20 h-20 rounded-xl bg-light-primary/10 text-light-primary flex items-center justify-center shrink-0"><span class="material-symbols-outlined">campaign</span></div>') +
        '<div class="min-w-0 flex-1">' +
          '<div class="flex items-center gap-2 mb-1">' +
            '<span class="px-2.5 py-0.5 rounded-full bg-light-primary/10 text-light-primary text-[11px] font-semibold">' + escapeHtml_(b.Kategori) + '</span>' +
            '<span class="font-mono text-[11px] text-light-on-surface-variant">' + escapeHtml_(b.Tanggal) + '</span>' +
          '</div>' +
          '<h4 class="font-headline font-bold text-base text-light-on-surface line-clamp-1">' + escapeHtml_(b.Judul) + '</h4>' +
          '<p class="text-xs text-light-on-surface-variant line-clamp-2 mt-0.5">' + escapeHtml_(b.Ringkasan) + '</p>' +
        '</div>' +
      '</article>'
    );
  }).join('');
}

function renderBerandaKas_(items) {
  const container = document.getElementById('beranda-kas-list');
  if (!container) return;

  if (!items.length) {
    container.innerHTML = '<p class="py-4 text-center text-xs text-light-on-surface-variant">Belum ada transaksi kas.</p>';
    return;
  }

  container.innerHTML = items.slice(0, 4).map(function(k) {
    const isMasuk = String(k.Jenis).toLowerCase() === 'masuk';
    return (
      '<div class="py-2.5 flex items-center justify-between gap-3">' +
        '<div class="min-w-0">' +
          '<p class="text-xs font-semibold text-light-on-surface truncate">' + escapeHtml_(k.Keterangan) + '</p>' +
          '<p class="font-mono text-[11px] text-light-on-surface-variant">' + escapeHtml_(k.Tanggal) + ' • ' + escapeHtml_(k.Kategori) + '</p>' +
        '</div>' +
        '<span class="font-mono font-semibold text-xs tabular-nums shrink-0 ' + (isMasuk ? 'text-light-secondary' : 'text-light-error') + '">' +
          (isMasuk ? '+' : '-') + formatRupiah_(k.Nominal) +
        '</span>' +
      '</div>'
    );
  }).join('');
}

/**
 * ============================================================================
 * FITUR #2 & #11: PORTAL INFORMASI, FILTER KATEGORI & PAGINATION
 * ============================================================================
 */
function setBeritaKategori(kategori) {
  APP_STATE.beritaFilter.kategori = kategori;
  APP_STATE.beritaFilter.offset = 0;

  document.querySelectorAll('.kat-chip').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-kat') === kategori);
  });

  loadBeritaData();
}

function debounceLoadBerita() {
  clearTimeout(debounceTimers.berita);
  debounceTimers.berita = setTimeout(function() {
    APP_STATE.beritaFilter.search = document.getElementById('berita-search-input').value.trim();
    APP_STATE.beritaFilter.offset = 0;
    loadBeritaData();
  }, 300);
}

async function loadBeritaData() {
  try {
    const f = APP_STATE.beritaFilter;
    const data = await apiGet('getBerita', {
      kategori: f.kategori,
      search: f.search,
      limit: f.limit,
      offset: f.offset
    });

    APP_STATE.beritaItems = data.items || [];
    APP_STATE.beritaFilter.total = data.total || 0;
    renderBeritaGrid_();
    renderPagination_('berita-pagination', f.total, f.limit, f.offset, function(newOffset) {
      APP_STATE.beritaFilter.offset = newOffset;
      loadBeritaData();
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderBeritaGrid_() {
  const grid = document.getElementById('berita-grid');
  if (!grid) return;

  if (!APP_STATE.beritaItems.length) {
    grid.innerHTML = '<div class="col-span-full p-8 rounded-2xl bg-white border border-light-outline-variant/60 text-center text-sm text-light-on-surface-variant">Tidak ada pengumuman yang sesuai filter pencarian.</div>';
    return;
  }

  grid.innerHTML = APP_STATE.beritaItems.map(function(b) {
    return (
      '<article class="rounded-2xl bg-white border border-light-outline-variant/60 overflow-hidden flex flex-col justify-between shadow-sm hover:border-light-primary transition-all">' +
        '<div>' +
          (b.Foto_URL
            ? '<img src="' + escapeAttr_(b.Foto_URL) + '" alt="' + escapeAttr_(b.Judul) + '" class="w-full h-44 object-cover bg-light-surface-container">'
            : '<div class="w-full h-36 bg-gradient-to-r from-light-primary to-light-primary-container flex items-center justify-center text-white"><span class="material-symbols-outlined text-4xl">campaign</span></div>') +
          '<div class="p-4 space-y-2">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span class="px-2.5 py-0.5 rounded-full bg-light-primary/10 text-light-primary text-[11px] font-semibold">' + escapeHtml_(b.Kategori) + '</span>' +
              '<span class="font-mono text-[11px] text-light-on-surface-variant">' + escapeHtml_(b.Tanggal) + '</span>' +
            '</div>' +
            '<h3 class="font-headline font-bold text-lg text-light-on-surface leading-snug">' + escapeHtml_(b.Judul) + '</h3>' +
            '<p class="text-xs text-light-on-surface-variant line-clamp-3">' + escapeHtml_(b.Ringkasan) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="px-4 pb-4 pt-1">' +
          '<button type="button" onclick="openBeritaDetail(\'' + escapeAttr_(b.ID_Berita) + '\')" class="w-full py-2 px-3 rounded-full bg-light-surface-container-low hover:bg-light-primary hover:text-white text-light-primary text-xs font-semibold transition-colors">Baca Selengkapnya</button>' +
        '</div>' +
      '</article>'
    );
  }).join('');
}

function openBeritaDetail(idBerita) {
  const allBerita = APP_STATE.beritaItems.concat(APP_STATE.adminData.berita || []);
  const item = allBerita.find(function(b) { return b.ID_Berita === idBerita; });
  if (!item) return;

  const box = document.getElementById('detail-berita-content');
  box.innerHTML =
    (item.Foto_URL
      ? '<img src="' + escapeAttr_(item.Foto_URL) + '" alt="" class="w-full h-56 object-cover bg-light-surface-container">'
      : '') +
    '<div class="p-6 space-y-3">' +
      '<div class="flex items-center justify-between gap-2">' +
        '<span class="px-3 py-1 rounded-full bg-light-primary/10 text-light-primary text-xs font-semibold">' + escapeHtml_(item.Kategori) + '</span>' +
        '<span class="font-mono text-xs text-light-on-surface-variant">' + escapeHtml_(item.Tanggal) + '</span>' +
      '</div>' +
      '<h3 class="font-headline font-bold text-2xl text-light-on-surface leading-tight">' + escapeHtml_(item.Judul) + '</h3>' +
      '<div class="text-sm text-light-on-surface leading-relaxed whitespace-pre-line border-t border-light-outline-variant/50 pt-3">' +
        escapeHtml_(item.Isi_Lengkap || item.Ringkasan) +
      '</div>' +
      '<div class="pt-3 flex justify-end">' +
        '<button type="button" onclick="closeModal(\'modal-detail-berita\')" class="px-5 py-2 rounded-full bg-shell-dark text-white text-xs font-semibold">Tutup</button>' +
      '</div>' +
    '</div>';

  openModal('modal-detail-berita');
}

/**
 * ============================================================================
 * FITUR #3, #10, #11: TRANSPARANSI KAS, CEK IURAN PER BLOK & BUKTI NOTA
 * ============================================================================
 */
function switchKeuTab(tabName) {
  const isIuran = tabName === 'iuran';
  document.getElementById('tab-keu-iuran').classList.toggle('active', isIuran);
  document.getElementById('tab-keu-mutasi').classList.toggle('active', !isIuran);
  document.getElementById('panel-keu-iuran').classList.toggle('hidden', !isIuran);
  document.getElementById('panel-keu-mutasi').classList.toggle('hidden', isIuran);
}

function setBlokFilter(blok) {
  APP_STATE.keuanganFilter.blok = blok;
  APP_STATE.keuanganFilter.offset = 0;

  document.querySelectorAll('.blok-chip').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-blok') === blok);
  });

  loadKeuanganData();
}

function debounceLoadKeuangan() {
  clearTimeout(debounceTimers.keuangan);
  debounceTimers.keuangan = setTimeout(function() {
    APP_STATE.keuanganFilter.search = document.getElementById('warga-search-input').value.trim();
    APP_STATE.keuanganFilter.offset = 0;
    loadKeuanganData();
  }, 300);
}

async function loadKeuanganData() {
  try {
    const f = APP_STATE.keuanganFilter;
    const data = await apiGet('getKeuangan', {
      blok: f.blok,
      search: f.search,
      limit: f.limit,
      offset: f.offset
    });

    if (data.summary) {
      APP_STATE.kasSummary = data.summary;
      renderKasSummaryCards_();
    }
    APP_STATE.wargaIuranItems = data.wargaIuran || [];
    APP_STATE.mutasiKasItems = data.mutasi || [];
    APP_STATE.keuanganFilter.totalWarga = data.totalWarga || 0;

    renderWargaIuranTable_();
    renderMutasiKasList_();
    renderPagination_('warga-pagination', f.totalWarga, f.limit, f.offset, function(newOffset) {
      APP_STATE.keuanganFilter.offset = newOffset;
      loadKeuanganData();
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderWargaIuranTable_() {
  const tbody = document.getElementById('warga-iuran-tbody');
  if (!tbody) return;

  if (!APP_STATE.wargaIuranItems.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="py-8 text-center text-xs text-light-on-surface-variant">Data hunian tidak ditemukan.</td></tr>';
    return;
  }

  tbody.innerHTML = APP_STATE.wargaIuranItems.map(function(w) {
    const isLunas = String(w.Status_Iuran_Bulan_Ini).toLowerCase() === 'lunas';
    return (
      '<tr class="hover:bg-light-surface-container-low/60 transition-colors">' +
        '<td class="py-3 px-4 font-mono font-semibold text-xs text-light-primary">' + escapeHtml_(w.ID_Hunian) + '</td>' +
        '<td class="py-3 px-4 font-medium text-xs sm:text-sm text-light-on-surface">' + escapeHtml_(w.NAMA) + '</td>' +
        '<td class="py-3 px-4 hidden sm:table-cell text-xs text-light-on-surface-variant">' + escapeHtml_(w.Status_Hunian) + '</td>' +
        '<td class="py-3 px-4 font-mono text-xs text-light-on-surface-variant">' + escapeHtml_(w.Periode_Iuran) + '</td>' +
        '<td class="py-3 px-4 text-right">' +
          '<span class="inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold ' + (isLunas ? 'badge-lunas' : 'badge-belum') + '">' +
            escapeHtml_(w.Status_Iuran_Bulan_Ini) +
          '</span>' +
        '</td>' +
      '</tr>'
    );
  }).join('');
}

function renderMutasiKasList_() {
  const container = document.getElementById('mutasi-kas-list');
  if (!container) return;

  if (!APP_STATE.mutasiKasItems.length) {
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/60 text-center text-xs text-light-on-surface-variant">Belum ada data mutasi kas.</div>';
    return;
  }

  container.innerHTML = APP_STATE.mutasiKasItems.map(function(k) {
    const isMasuk = String(k.Jenis).toLowerCase() === 'masuk';
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">' +
        '<div class="space-y-1 min-w-0">' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<span class="font-mono text-[11px] px-2 py-0.5 rounded-md bg-light-surface-container-low text-light-on-surface-variant">' + escapeHtml_(k.ID_Kas) + '</span>' +
            '<span class="text-xs font-semibold text-light-primary">' + escapeHtml_(k.Kategori) + '</span>' +
            '<span class="font-mono text-[11px] text-light-on-surface-variant">' + escapeHtml_(k.Tanggal) + '</span>' +
          '</div>' +
          '<p class="text-sm font-medium text-light-on-surface">' + escapeHtml_(k.Keterangan) + '</p>' +
        '</div>' +
        '<div class="flex items-center justify-between sm:justify-end gap-3 shrink-0">' +
          (k.Bukti_URL
            ? '<button type="button" onclick="openImageViewer(\'' + escapeAttr_(k.Bukti_URL) + '\', \'Bukti Nota: ' + escapeAttr_(k.ID_Kas) + '\')" class="px-3 py-1.5 rounded-full bg-light-primary/10 text-light-primary text-xs font-semibold flex items-center gap-1 hover:bg-light-primary hover:text-white transition-colors">' +
                '<span class="material-symbols-outlined text-[15px]">receipt_long</span>' +
                '<span>Lihat Nota</span>' +
              '</button>'
            : '') +
          '<span class="font-mono font-semibold text-sm sm:text-base tabular-nums ' + (isMasuk ? 'text-light-secondary' : 'text-light-error') + '">' +
            (isMasuk ? '+' : '-') + formatRupiah_(k.Nominal) +
          '</span>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

/**
 * ============================================================================
 * FITUR #6, #7, #12: LAYANAN SURAT PENGANTAR, KOTAK ADUAN & TERUSKAN KE WA
 * ============================================================================
 */
async function loadLayananStatusData() {
  try {
    const data = await apiGet('getLayananStatus');
    APP_STATE.suratList = data.suratList || [];
    APP_STATE.aduanList = data.aduanList || [];
    renderSuratStatusList_();
    renderAduanStatusList_();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderSuratStatusList_() {
  const container = document.getElementById('surat-status-list');
  if (!container) return;

  if (!APP_STATE.suratList.length) {
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/60 text-center text-xs text-light-on-surface-variant">Belum ada pengajuan surat pengantar.</div>';
    return;
  }

  container.innerHTML = APP_STATE.suratList.map(function(s) {
    const isSelesai = String(s.Status).toLowerCase() === 'selesai';
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/60 space-y-1.5">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<span class="font-mono font-semibold text-xs text-light-primary">' + escapeHtml_(s.ID_Surat) + '</span>' +
          '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + (isSelesai ? 'badge-selesai' : 'badge-diproses') + '">' +
            escapeHtml_(s.Status) +
          '</span>' +
        '</div>' +
        '<p class="font-semibold text-sm text-light-on-surface">Surat ' + escapeHtml_(s.Jenis_Surat) + ' — ' + escapeHtml_(s.Nama_Pemohon) + ' (Blok ' + escapeHtml_(s.Blok_Hunian) + ')</p>' +
        '<p class="text-xs text-light-on-surface-variant">' + escapeHtml_(s.Keperluan) + '</p>' +
        '<p class="font-mono text-[11px] text-light-outline pt-1">Tgl: ' + escapeHtml_(s.Tanggal) + ' • WA: ' + escapeHtml_(s.No_WA) + '</p>' +
      '</div>'
    );
  }).join('');
}

async function submitSuratForm(event) {
  event.preventDefault();
  const btn = document.getElementById('btn-submit-surat');
  btn.disabled = true;

  try {
    const payload = {
      action: 'createSurat',
      Nama_Pemohon: document.getElementById('surat-nama').value.trim(),
      Blok_Hunian: document.getElementById('surat-blok').value.trim().toUpperCase(),
      No_WA: document.getElementById('surat-wa').value.trim(),
      Jenis_Surat: document.getElementById('surat-jenis').value,
      Keperluan: document.getElementById('surat-keperluan').value.trim()
    };

    const res = await apiPost(payload);
    document.getElementById('form-surat').reset();
    await loadLayananStatusData();
    await loadDashboardData();

    // Tampilkan Modal Konfirmasi + Tombol Teruskan ke WA (#12)
    const summaryText =
      '*PENGAJUAN SURAT PENGANTAR RT62*\n' +
      'No. Tiket: ' + res.ID_Surat + '\n' +
      'Nama: ' + res.Nama_Pemohon + '\n' +
      'Blok: ' + res.Blok_Hunian + '\n' +
      'Jenis Surat: ' + res.Jenis_Surat + '\n' +
      'Keperluan: ' + res.Keperluan;

    openTiketWhatsappModal_('Pengajuan Surat Terkirim!', res.ID_Surat, summaryText, res.no_darurat);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

function renderAduanStatusList_() {
  const container = document.getElementById('aduan-status-list');
  if (!container) return;

  if (!APP_STATE.aduanList.length) {
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/60 text-center text-xs text-light-on-surface-variant">Belum ada laporan aduan warga.</div>';
    return;
  }

  container.innerHTML = APP_STATE.aduanList.map(function(a) {
    const st = String(a.Status || 'Baru').toLowerCase();
    const badgeCls = st === 'selesai' ? 'badge-selesai' : (st === 'ditindaklanjuti' ? 'badge-diproses' : 'badge-baru');
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/60 flex gap-3.5 justify-between items-start">' +
        '<div class="space-y-1 min-w-0 flex-1">' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<span class="font-mono font-semibold text-xs text-light-primary">' + escapeHtml_(a.ID_Aduan) + '</span>' +
            '<span class="px-2 py-0.5 rounded-md bg-light-surface-container-low text-[11px] font-semibold">' + escapeHtml_(a.Kategori) + '</span>' +
            '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + badgeCls + '">' + escapeHtml_(a.Status) + '</span>' +
          '</div>' +
          '<p class="text-sm font-medium text-light-on-surface">' + escapeHtml_(a.Deskripsi) + '</p>' +
          '<p class="font-mono text-[11px] text-light-on-surface-variant">Pelapor: ' + escapeHtml_(a.Nama_Pelapor) + ' (Blok ' + escapeHtml_(a.Blok_Hunian) + ') • ' + escapeHtml_(a.Tanggal) + '</p>' +
        '</div>' +
        (a.Foto_URL
          ? '<img src="' + escapeAttr_(a.Foto_URL) + '" onclick="openImageViewer(\'' + escapeAttr_(a.Foto_URL) + '\', \'Bukti Aduan: ' + escapeAttr_(a.ID_Aduan) + '\')" alt="Bukti" class="cursor-pointer w-16 h-16 rounded-xl object-cover shrink-0 border border-light-outline-variant">'
          : '') +
      '</div>'
    );
  }).join('');
}

async function submitAduanForm(event) {
  event.preventDefault();
  const btn = document.getElementById('btn-submit-aduan');
  btn.disabled = true;

  try {
    const payload = {
      action: 'createAduan',
      Nama_Pelapor: document.getElementById('aduan-nama').value.trim(),
      Blok_Hunian: document.getElementById('aduan-blok').value.trim().toUpperCase(),
      Kategori: document.getElementById('aduan-kategori').value,
      Deskripsi: document.getElementById('aduan-deskripsi').value.trim(),
      fotoBase64: APP_STATE.uploads.aduanFotoBase64 || ''
    };

    const res = await apiPost(payload);
    document.getElementById('form-aduan').reset();
    APP_STATE.uploads.aduanFotoBase64 = '';
    document.getElementById('aduan-foto-preview').classList.add('hidden');

    await loadLayananStatusData();
    await loadDashboardData();

    // Tampilkan Modal Konfirmasi + Tombol Teruskan ke WA (#12)
    const summaryText =
      '*LAPORAN ADUAN WARGA RT62*\n' +
      'No. Tiket: ' + res.ID_Aduan + '\n' +
      'Pelapor: ' + res.Nama_Pelapor + ' (Blok ' + res.Blok_Hunian + ')\n' +
      'Kategori: ' + res.Kategori + '\n' +
      'Laporan: ' + res.Deskripsi;

    openTiketWhatsappModal_('Laporan Aduan Terkirim!', res.ID_Aduan, summaryText, res.no_darurat);
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

function openTiketWhatsappModal_(title, ticketId, summaryText, targetPhone) {
  const cleanWa = cleanDigits_(targetPhone || APP_STATE.settings.no_darurat || '6285731194620');
  setText_('tiket-modal-title', title);
  setText_('tiket-modal-id', ticketId);
  setText_('tiket-modal-summary', summaryText);
  setHref_('btn-forward-wa', 'https://wa.me/' + cleanWa + '?text=' + encodeURIComponent(summaryText));
  openModal('modal-tiket-wa');
}

/**
 * ============================================================================
 * FITUR #8: DIREKTORI PENGURUS & UMKM WARGA
 * ============================================================================
 */
function setDirTipe(tipe) {
  APP_STATE.direktoriFilter.tipe = tipe;
  document.querySelectorAll('.dir-chip').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-dirtipe') === tipe);
  });
  loadDirektoriData();
}

function debounceLoadDirektori() {
  clearTimeout(debounceTimers.direktori);
  debounceTimers.direktori = setTimeout(function() {
    APP_STATE.direktoriFilter.search = document.getElementById('dir-search-input').value.trim();
    loadDirektoriData();
  }, 300);
}

async function loadDirektoriData() {
  try {
    const f = APP_STATE.direktoriFilter;
    const data = await apiGet('getDirektori', { tipe: f.tipe, search: f.search });
    APP_STATE.direktoriItems = data.items || [];
    renderDirektoriGrid_();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderDirektoriGrid_() {
  const grid = document.getElementById('direktori-grid');
  if (!grid) return;

  if (!APP_STATE.direktoriItems.length) {
    grid.innerHTML = '<div class="col-span-full p-8 rounded-2xl bg-white border border-light-outline-variant/60 text-center text-xs text-light-on-surface-variant">Data direktori tidak ditemukan.</div>';
    return;
  }

  grid.innerHTML = APP_STATE.direktoriItems.map(function(d) {
    const isUmkm = String(d.Tipe).toLowerCase() === 'umkm';
    const waDigits = cleanDigits_(d.No_WA);
    const waText = isUmkm
      ? 'Halo ' + d.Nama + ', saya warga RT62 ingin bertanya mengenai produk/jasa ' + d.Peran_Usaha + '.'
      : 'Assalamualaikum ' + d.Nama + ' (' + d.Peran_Usaha + ' RT62), mohon izin koordinasi.';

    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/60 flex flex-col justify-between gap-3 shadow-sm">' +
        '<div class="space-y-1.5">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold ' + (isUmkm ? 'bg-amber-100 text-amber-900' : 'bg-light-primary/10 text-light-primary') + '">' +
              escapeHtml_(d.Tipe) +
            '</span>' +
            '<span class="font-mono text-xs font-semibold text-light-on-surface-variant">Blok ' + escapeHtml_(d.Blok) + '</span>' +
          '</div>' +
          '<h3 class="font-headline font-bold text-lg text-light-on-surface leading-snug">' + escapeHtml_(d.Nama) + '</h3>' +
          '<p class="text-xs font-semibold text-light-secondary">' + escapeHtml_(d.Peran_Usaha) + '</p>' +
          '<p class="text-xs text-light-on-surface-variant">' + escapeHtml_(d.Keterangan || '') + '</p>' +
        '</div>' +
        (waDigits
          ? '<a href="https://wa.me/' + waDigits + '?text=' + encodeURIComponent(waText) + '" target="_blank" rel="noopener" class="w-full py-2.5 px-4 rounded-full bg-light-secondary hover:opacity-95 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all">' +
              '<span class="material-symbols-outlined text-[16px]">chat</span>' +
              '<span>Chat WhatsApp</span>' +
            '</a>'
          : '') +
      '</div>'
    );
  }).join('');
}

/**
 * ============================================================================
 * FITUR #4, #5, #10: LOGIN ADMIN & PANEL CRUD LENGKAP PENGURUS
 * ============================================================================
 */
function handleAdminButtonClick() {
  if (APP_STATE.isAdmin) {
    navigateTo('admin');
  } else {
    document.getElementById('input-admin-password').value = '';
    openModal('modal-login-admin');
  }
}

async function submitAdminLogin(event) {
  event.preventDefault();
  const pass = document.getElementById('input-admin-password').value.trim();
  const btn = document.getElementById('btn-login-submit');
  btn.disabled = true;

  try {
    await apiPost({ action: 'loginAdmin', password: pass });
    APP_STATE.isAdmin = true;
    APP_STATE.adminPassword = pass;

    updateAdminUiState_();
    closeModal('modal-login-admin');
    showToast('Login Admin RT62 berhasil.', 'success');
    await loadAdminPanelData();
    navigateTo('admin');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

function logoutAdmin() {
  APP_STATE.isAdmin = false;
  APP_STATE.adminPassword = '';
  updateAdminUiState_();
  showToast('Anda telah keluar dari Mode Admin.', 'info');
  navigateTo('beranda');
}

function updateAdminUiState_() {
  const loggedIn = APP_STATE.isAdmin;
  document.getElementById('sidebar-admin-nav').classList.toggle('hidden', !loggedIn);
  document.getElementById('sidebar-admin-nav').classList.toggle('flex', loggedIn);
  document.getElementById('admin-active-pill').classList.toggle('hidden', !loggedIn);
  document.getElementById('header-admin-shortcut').classList.toggle('hidden', !loggedIn);

  setText_('desktop-admin-icon', loggedIn ? 'lock_open' : 'lock');
  setText_('desktop-admin-label', loggedIn ? 'Panel Admin Aktif' : 'Login Pengurus');
  setText_('mobile-admin-icon', loggedIn ? 'admin_panel_settings' : 'lock');
  setText_('mobile-admin-label', loggedIn ? 'Panel' : 'Admin');
}

function switchAdminTab(tabName) {
  document.querySelectorAll('.adm-tab').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-admtab') === tabName);
  });
  document.querySelectorAll('.adm-panel').forEach(function(panel) {
    panel.classList.add('hidden');
  });
  const target = document.getElementById('adm-panel-' + tabName);
  if (target) target.classList.remove('hidden');
}

async function loadAdminPanelData() {
  if (!APP_STATE.isAdmin) return;
  try {
    const data = await apiGet('getAdminData', { password: APP_STATE.adminPassword });
    APP_STATE.adminData = {
      warga: data.warga || [],
      kas: data.kas || [],
      berita: data.berita || [],
      direktori: data.direktori || [],
      surat: data.surat || [],
      aduan: data.aduan || []
    };
    if (data.settings) {
      APP_STATE.settings = Object.assign({}, APP_STATE.settings, data.settings);
      populateAdminSettingsForm_();
    }
    renderAdminWargaTable();
    renderAdminKasList_();
    renderAdminBeritaList_();
    renderAdminLayananList_();
    renderAdminDirektoriList_();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* --- ADMIN 1: WARGA & TOGGLE IURAN (#3 privasi admin, #5) --- */
function renderAdminWargaTable() {
  const tbody = document.getElementById('adm-warga-tbody');
  if (!tbody) return;

  const q = (document.getElementById('adm-warga-search').value || '').trim().toLowerCase();
  const list = APP_STATE.adminData.warga.filter(function(w) {
    if (!q) return true;
    return (
      String(w.ID_Hunian || '').toLowerCase().indexOf(q) !== -1 ||
      String(w.NAMA || '').toLowerCase().indexOf(q) !== -1 ||
      String(w.No_Telp_WA || '').toLowerCase().indexOf(q) !== -1
    );
  });

  tbody.innerHTML = list.map(function(w) {
    const isLunas = String(w.Status_Iuran_Bulan_Ini).toLowerCase() === 'lunas';
    return (
      '<tr class="hover:bg-light-surface-container-low/60">' +
        '<td class="py-2.5 px-3 font-mono font-semibold text-light-primary">' + escapeHtml_(w.ID_Hunian) + '</td>' +
        '<td class="py-2.5 px-3 font-medium">' + escapeHtml_(w.NAMA) + '</td>' +
        '<td class="py-2.5 px-3 font-mono text-light-on-surface-variant">' + escapeHtml_(w.No_Telp_WA || '-') + '</td>' +
        '<td class="py-2.5 px-3">' + escapeHtml_(w.Status_Hunian) + '</td>' +
        '<td class="py-2.5 px-3">' +
          '<button type="button" onclick="toggleWargaIuran(\'' + escapeAttr_(w.ID_Hunian) + '\')" title="Klik untuk ubah status Lunas/Belum Lunas" class="px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-transform active:scale-95 ' + (isLunas ? 'badge-lunas' : 'badge-belum') + '">' +
            escapeHtml_(w.Status_Iuran_Bulan_Ini) + ' ↻' +
          '</button>' +
        '</td>' +
        '<td class="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">' +
          '<button type="button" onclick="openWargaModal(\'' + escapeAttr_(w.ID_Hunian) + '\')" class="px-2.5 py-1 rounded-lg bg-light-surface-container-low hover:bg-light-primary hover:text-white font-semibold">Edit</button>' +
          '<button type="button" onclick="deleteWargaItem(\'' + escapeAttr_(w.ID_Hunian) + '\')" class="px-2.5 py-1 rounded-lg bg-red-50 text-light-error hover:bg-light-error hover:text-white font-semibold">Hapus</button>' +
        '</td>' +
      '</tr>'
    );
  }).join('');
}

async function toggleWargaIuran(idHunian) {
  try {
    const res = await apiPost({
      action: 'toggleIuran',
      adminPassword: APP_STATE.adminPassword,
      idHunian: idHunian
    });
    showToast('Iuran ' + idHunian + ' diubah menjadi ' + res.status, 'success');
    await loadAdminPanelData();
    await loadKeuanganData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openWargaModal(idHunian) {
  const existing = idHunian
    ? APP_STATE.adminData.warga.find(function(w) { return w.ID_Hunian === idHunian; })
    : null;

  setText_('modal-warga-title', existing ? 'Edit Hunian ' + existing.ID_Hunian : 'Tambah Data Hunian Baru');
  document.getElementById('crud-warga-original-id').value = existing ? existing.ID_Hunian : '';
  document.getElementById('crud-warga-blok').value = existing ? existing.REG_BLOK : '';
  document.getElementById('crud-warga-id').value = existing ? existing.ID_Hunian : '';
  document.getElementById('crud-warga-nama').value = existing ? existing.NAMA : '';
  document.getElementById('crud-warga-wa').value = existing ? (existing.No_Telp_WA || '') : '';
  document.getElementById('crud-warga-status').value = existing ? existing.Status_Hunian : 'Pemilik';
  document.getElementById('crud-warga-iuran').value = existing ? existing.Status_Iuran_Bulan_Ini : 'Belum Lunas';

  openModal('modal-crud-warga');
}

async function submitWargaCrud(event) {
  event.preventDefault();
  try {
    await apiPost({
      action: 'saveWarga',
      adminPassword: APP_STATE.adminPassword,
      item: {
        originalId: document.getElementById('crud-warga-original-id').value,
        REG_BLOK: document.getElementById('crud-warga-blok').value.trim().toUpperCase(),
        ID_Hunian: document.getElementById('crud-warga-id').value.trim().toUpperCase(),
        NAMA: document.getElementById('crud-warga-nama').value.trim(),
        No_Telp_WA: document.getElementById('crud-warga-wa').value.trim(),
        Status_Hunian: document.getElementById('crud-warga-status').value,
        Status_Iuran_Bulan_Ini: document.getElementById('crud-warga-iuran').value
      }
    });
    closeModal('modal-crud-warga');
    showToast('Data hunian warga tersimpan.', 'success');
    await loadAdminPanelData();
    await loadKeuanganData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteWargaItem(idHunian) {
  if (!confirm('Hapus data hunian ' + idHunian + '?')) return;
  try {
    await apiPost({
      action: 'deleteWarga',
      adminPassword: APP_STATE.adminPassword,
      id: idHunian
    });
    showToast('Data hunian dihapus.', 'success');
    await loadAdminPanelData();
    await loadKeuanganData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* --- ADMIN 2: MUTASI KAS & BUKTI NOTA (#5 & #10) --- */
function renderAdminKasList_() {
  const container = document.getElementById('adm-kas-list');
  if (!container) return;

  container.innerHTML = APP_STATE.adminData.kas.map(function(k) {
    const isMasuk = String(k.Jenis).toLowerCase() === 'masuk';
    return (
      '<div class="p-3.5 rounded-2xl bg-white border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
        '<div>' +
          '<p class="font-mono text-[11px] text-light-on-surface-variant">' + escapeHtml_(k.ID_Kas) + ' • ' + escapeHtml_(k.Tanggal) + ' • ' + escapeHtml_(k.Kategori) + '</p>' +
          '<p class="text-xs sm:text-sm font-semibold">' + escapeHtml_(k.Keterangan) + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-2">' +
          '<span class="font-mono font-semibold text-xs ' + (isMasuk ? 'text-light-secondary' : 'text-light-error') + '">' +
            (isMasuk ? '+' : '-') + formatRupiah_(k.Nominal) +
          '</span>' +
          '<button type="button" onclick="openKasModal(\'' + escapeAttr_(k.ID_Kas) + '\')" class="px-2.5 py-1 rounded-lg bg-light-surface-container-low text-xs font-semibold">Edit</button>' +
          '<button type="button" onclick="deleteAdminEntity(\'deleteKas\', \'' + escapeAttr_(k.ID_Kas) + '\')" class="px-2.5 py-1 rounded-lg bg-red-50 text-light-error text-xs font-semibold">Hapus</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

function openKasModal(idKas) {
  const existing = idKas
    ? APP_STATE.adminData.kas.find(function(k) { return k.ID_Kas === idKas; })
    : null;

  APP_STATE.uploads.kasBuktiBase64 = '';
  document.getElementById('crud-kas-bukti-input').value = '';
  const prev = document.getElementById('crud-kas-bukti-preview');

  setText_('modal-kas-title', existing ? 'Edit Mutasi ' + existing.ID_Kas : 'Catat Mutasi Kas Baru');
  document.getElementById('crud-kas-id').value = existing ? existing.ID_Kas : '';
  document.getElementById('crud-kas-jenis').value = existing ? existing.Jenis : 'Masuk';
  document.getElementById('crud-kas-tanggal').value = existing ? existing.Tanggal : new Date().toISOString().slice(0, 10);
  document.getElementById('crud-kas-kategori').value = existing ? existing.Kategori : '';
  document.getElementById('crud-kas-nominal').value = existing ? existing.Nominal : '';
  document.getElementById('crud-kas-keterangan').value = existing ? existing.Keterangan : '';
  document.getElementById('crud-kas-bukti-url').value = existing ? (existing.Bukti_URL || '') : '';

  if (existing && existing.Bukti_URL) {
    prev.src = existing.Bukti_URL;
    prev.classList.remove('hidden');
  } else {
    prev.classList.add('hidden');
  }

  openModal('modal-crud-kas');
}

async function submitKasCrud(event) {
  event.preventDefault();
  try {
    await apiPost({
      action: 'saveKas',
      adminPassword: APP_STATE.adminPassword,
      item: {
        ID_Kas: document.getElementById('crud-kas-id').value,
        Jenis: document.getElementById('crud-kas-jenis').value,
        Tanggal: document.getElementById('crud-kas-tanggal').value,
        Kategori: document.getElementById('crud-kas-kategori').value.trim(),
        Nominal: Number(document.getElementById('crud-kas-nominal').value),
        Keterangan: document.getElementById('crud-kas-keterangan').value.trim(),
        Bukti_URL: document.getElementById('crud-kas-bukti-url').value,
        buktiBase64: APP_STATE.uploads.kasBuktiBase64 || ''
      }
    });
    closeModal('modal-crud-kas');
    showToast('Mutasi kas berhasil disimpan.', 'success');
    await loadAdminPanelData();
    await loadKeuanganData();
    await loadDashboardData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* --- ADMIN 3: BERITA RT (#5) --- */
function renderAdminBeritaList_() {
  const container = document.getElementById('adm-berita-list');
  if (!container) return;

  container.innerHTML = APP_STATE.adminData.berita.map(function(b) {
    return (
      '<div class="p-3.5 rounded-2xl bg-white border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
        '<div>' +
          '<p class="font-mono text-[11px] text-light-on-surface-variant">' + escapeHtml_(b.ID_Berita) + ' • ' + escapeHtml_(b.Tanggal) + ' • ' + escapeHtml_(b.Kategori) + '</p>' +
          '<p class="text-xs sm:text-sm font-semibold">' + escapeHtml_(b.Judul) + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-2 shrink-0">' +
          '<button type="button" onclick="openBeritaModal(\'' + escapeAttr_(b.ID_Berita) + '\')" class="px-2.5 py-1 rounded-lg bg-light-surface-container-low text-xs font-semibold">Edit</button>' +
          '<button type="button" onclick="deleteAdminEntity(\'deleteBerita\', \'' + escapeAttr_(b.ID_Berita) + '\')" class="px-2.5 py-1 rounded-lg bg-red-50 text-light-error text-xs font-semibold">Hapus</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

function openBeritaModal(idBerita) {
  const existing = idBerita
    ? APP_STATE.adminData.berita.find(function(b) { return b.ID_Berita === idBerita; })
    : null;

  APP_STATE.uploads.beritaFotoBase64 = '';
  document.getElementById('crud-berita-foto-input').value = '';
  const prev = document.getElementById('crud-berita-foto-preview');

  setText_('modal-berita-title', existing ? 'Edit Berita ' + existing.ID_Berita : 'Tulis Pengumuman Baru');
  document.getElementById('crud-berita-id').value = existing ? existing.ID_Berita : '';
  document.getElementById('crud-berita-judul').value = existing ? existing.Judul : '';
  document.getElementById('crud-berita-kategori').value = existing ? existing.Kategori : 'Kerja Bakti';
  document.getElementById('crud-berita-tanggal').value = existing ? existing.Tanggal : new Date().toISOString().slice(0, 10);
  document.getElementById('crud-berita-ringkasan').value = existing ? existing.Ringkasan : '';
  document.getElementById('crud-berita-isi').value = existing ? existing.Isi_Lengkap : '';
  document.getElementById('crud-berita-foto-url').value = existing ? (existing.Foto_URL || '') : '';

  if (existing && existing.Foto_URL) {
    prev.src = existing.Foto_URL;
    prev.classList.remove('hidden');
  } else {
    prev.classList.add('hidden');
  }

  openModal('modal-crud-berita');
}

async function submitBeritaCrud(event) {
  event.preventDefault();
  try {
    await apiPost({
      action: 'saveBerita',
      adminPassword: APP_STATE.adminPassword,
      item: {
        ID_Berita: document.getElementById('crud-berita-id').value,
        Judul: document.getElementById('crud-berita-judul').value.trim(),
        Kategori: document.getElementById('crud-berita-kategori').value,
        Tanggal: document.getElementById('crud-berita-tanggal').value,
        Ringkasan: document.getElementById('crud-berita-ringkasan').value.trim(),
        Isi_Lengkap: document.getElementById('crud-berita-isi').value.trim(),
        Foto_URL: document.getElementById('crud-berita-foto-url').value,
        fotoBase64: APP_STATE.uploads.beritaFotoBase64 || ''
      }
    });
    closeModal('modal-crud-berita');
    showToast('Berita RT berhasil disimpan.', 'success');
    await loadAdminPanelData();
    await loadBeritaData();
    await loadDashboardData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* --- ADMIN 4: KELOLA STATUS SURAT & ADUAN (#6 & #7) --- */
function renderAdminLayananList_() {
  const suratBox = document.getElementById('adm-surat-list');
  const aduanBox = document.getElementById('adm-aduan-list');

  if (suratBox) {
    suratBox.innerHTML = APP_STATE.adminData.surat.map(function(s) {
      return (
        '<div class="p-3.5 rounded-2xl bg-white border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
          '<div>' +
            '<p class="font-mono text-[11px] text-light-primary font-semibold">' + escapeHtml_(s.ID_Surat) + ' • Blok ' + escapeHtml_(s.Blok_Hunian) + ' • WA: ' + escapeHtml_(s.No_WA || '-') + '</p>' +
            '<p class="text-xs font-semibold">' + escapeHtml_(s.Jenis_Surat) + ' — ' + escapeHtml_(s.Nama_Pemohon) + '</p>' +
            '<p class="text-xs text-light-on-surface-variant">' + escapeHtml_(s.Keperluan) + '</p>' +
          '</div>' +
          '<select onchange="updateTicketStatus(\'updateStatusSurat\', \'' + escapeAttr_(s.ID_Surat) + '\', this.value)" class="rounded-full border-light-outline-variant text-xs font-semibold py-1.5 px-3">' +
            '<option value="Diproses"' + (s.Status === 'Diproses' ? ' selected' : '') + '>Diproses</option>' +
            '<option value="Selesai"' + (s.Status === 'Selesai' ? ' selected' : '') + '>Selesai</option>' +
          '</select>' +
        '</div>'
      );
    }).join('');
  }

  if (aduanBox) {
    aduanBox.innerHTML = APP_STATE.adminData.aduan.map(function(a) {
      return (
        '<div class="p-3.5 rounded-2xl bg-white border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
          '<div>' +
            '<p class="font-mono text-[11px] text-light-primary font-semibold">' + escapeHtml_(a.ID_Aduan) + ' • ' + escapeHtml_(a.Kategori) + ' • Blok ' + escapeHtml_(a.Blok_Hunian) + '</p>' +
            '<p class="text-xs font-semibold">' + escapeHtml_(a.Nama_Pelapor) + ': ' + escapeHtml_(a.Deskripsi) + '</p>' +
          '</div>' +
          '<select onchange="updateTicketStatus(\'updateStatusAduan\', \'' + escapeAttr_(a.ID_Aduan) + '\', this.value)" class="rounded-full border-light-outline-variant text-xs font-semibold py-1.5 px-3">' +
            '<option value="Baru"' + (a.Status === 'Baru' ? ' selected' : '') + '>Baru</option>' +
            '<option value="Ditindaklanjuti"' + (a.Status === 'Ditindaklanjuti' ? ' selected' : '') + '>Ditindaklanjuti</option>' +
            '<option value="Selesai"' + (a.Status === 'Selesai' ? ' selected' : '') + '>Selesai</option>' +
          '</select>' +
        '</div>'
      );
    }).join('');
  }
}

async function updateTicketStatus(actionName, id, newStatus) {
  try {
    await apiPost({
      action: actionName,
      adminPassword: APP_STATE.adminPassword,
      id: id,
      status: newStatus
    });
    showToast('Status ' + id + ' diperbarui menjadi ' + newStatus, 'success');
    await loadAdminPanelData();
    await loadLayananStatusData();
    await loadDashboardData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* --- ADMIN 5: DIREKTORI PENGURUS & UMKM (#8) --- */
function renderAdminDirektoriList_() {
  const container = document.getElementById('adm-direktori-list');
  if (!container) return;

  container.innerHTML = APP_STATE.adminData.direktori.map(function(d) {
    return (
      '<div class="p-3.5 rounded-2xl bg-white border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">' +
        '<div>' +
          '<p class="font-mono text-[11px] text-light-on-surface-variant">' + escapeHtml_(d.Tipe) + ' • Blok ' + escapeHtml_(d.Blok) + ' • WA: ' + escapeHtml_(d.No_WA) + '</p>' +
          '<p class="text-xs sm:text-sm font-semibold">' + escapeHtml_(d.Nama) + ' — ' + escapeHtml_(d.Peran_Usaha) + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-2 shrink-0">' +
          '<button type="button" onclick="openDirektoriModal(\'' + escapeAttr_(d.ID_Dir) + '\')" class="px-2.5 py-1 rounded-lg bg-light-surface-container-low text-xs font-semibold">Edit</button>' +
          '<button type="button" onclick="deleteAdminEntity(\'deleteDirektori\', \'' + escapeAttr_(d.ID_Dir) + '\')" class="px-2.5 py-1 rounded-lg bg-red-50 text-light-error text-xs font-semibold">Hapus</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

function openDirektoriModal(idDir) {
  const existing = idDir
    ? APP_STATE.adminData.direktori.find(function(d) { return d.ID_Dir === idDir; })
    : null;

  setText_('modal-dir-title', existing ? 'Edit Direktori ' + existing.ID_Dir : 'Tambah Pengurus / UMKM Baru');
  document.getElementById('crud-dir-id').value = existing ? existing.ID_Dir : '';
  document.getElementById('crud-dir-tipe').value = existing ? existing.Tipe : 'Pengurus';
  document.getElementById('crud-dir-blok').value = existing ? existing.Blok : '';
  document.getElementById('crud-dir-nama').value = existing ? existing.Nama : '';
  document.getElementById('crud-dir-peran').value = existing ? existing.Peran_Usaha : '';
  document.getElementById('crud-dir-wa').value = existing ? existing.No_WA : '';
  document.getElementById('crud-dir-ket').value = existing ? (existing.Keterangan || '') : '';

  openModal('modal-crud-direktori');
}

async function submitDirektoriCrud(event) {
  event.preventDefault();
  try {
    await apiPost({
      action: 'saveDirektori',
      adminPassword: APP_STATE.adminPassword,
      item: {
        ID_Dir: document.getElementById('crud-dir-id').value,
        Tipe: document.getElementById('crud-dir-tipe').value,
        Blok: document.getElementById('crud-dir-blok').value.trim().toUpperCase(),
        Nama: document.getElementById('crud-dir-nama').value.trim(),
        Peran_Usaha: document.getElementById('crud-dir-peran').value.trim(),
        No_WA: document.getElementById('crud-dir-wa').value.trim(),
        Keterangan: document.getElementById('crud-dir-ket').value.trim()
      }
    });
    closeModal('modal-crud-direktori');
    showToast('Data direktori berhasil disimpan.', 'success');
    await loadAdminPanelData();
    await loadDirektoriData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteAdminEntity(actionName, id) {
  if (!confirm('Yakin ingin menghapus item ' + id + '?')) return;
  try {
    await apiPost({
      action: actionName,
      adminPassword: APP_STATE.adminPassword,
      id: id
    });
    showToast('Item berhasil dihapus.', 'success');
    await refreshAllData();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

/* --- ADMIN 6: PENGATURAN WHITE-LABEL & PASSWORD (#4) --- */
function populateAdminSettingsForm_() {
  const s = APP_STATE.settings;
  document.getElementById('set-nama-aplikasi').value = s.nama_aplikasi || '';
  document.getElementById('set-judul-wilayah').value = s.judul_wilayah || '';
  document.getElementById('set-tagline').value = s.tagline || '';
  document.getElementById('set-alamat').value = s.alamat_sekretariat || '';
  document.getElementById('set-no-darurat').value = s.no_darurat || '';
  document.getElementById('set-no-ketua').value = s.no_ketua_rt || '';
  document.getElementById('set-no-satpam').value = s.no_satpam || '';
  document.getElementById('set-new-password').value = '';
}

async function submitSettingsForm(event) {
  event.preventDefault();
  const btn = document.getElementById('btn-save-settings');
  btn.disabled = true;

  try {
    const newPass = document.getElementById('set-new-password').value.trim();
    const payload = {
      action: 'updateSettings',
      adminPassword: APP_STATE.adminPassword,
      newPassword: newPass,
      logoBase64: APP_STATE.uploads.logoBase64 || '',
      bannerMushollaBase64: APP_STATE.uploads.bannerMushollaBase64 || '',
      bannerPosBase64: APP_STATE.uploads.bannerPosBase64 || '',
      settings: {
        nama_aplikasi: document.getElementById('set-nama-aplikasi').value.trim(),
        judul_wilayah: document.getElementById('set-judul-wilayah').value.trim(),
        tagline: document.getElementById('set-tagline').value.trim(),
        alamat_sekretariat: document.getElementById('set-alamat').value.trim(),
        no_darurat: document.getElementById('set-no-darurat').value.trim(),
        no_ketua_rt: document.getElementById('set-no-ketua').value.trim(),
        no_satpam: document.getElementById('set-no-satpam').value.trim()
      }
    };

    const updated = await apiPost(payload);
    if (newPass.length >= 4) {
      APP_STATE.adminPassword = newPass;
    }
    APP_STATE.uploads.logoBase64 = '';
    APP_STATE.uploads.bannerMushollaBase64 = '';
    APP_STATE.uploads.bannerPosBase64 = '';

    APP_STATE.settings = Object.assign({}, APP_STATE.settings, updated);
    applyWhiteLabelSettings_();
    showToast('Pengaturan White-Label berhasil diperbarui!', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    btn.disabled = false;
  }
}

/**
 * ============================================================================
 * PAGINATION & FORMATTING HELPERS
 * ============================================================================
 */
function renderPagination_(containerId, total, limit, offset, onPageChange) {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (total <= limit) {
    el.innerHTML = total > 0
      ? '<span class="text-xs text-light-on-surface-variant">Menampilkan ' + total + ' data</span>'
      : '';
    return;
  }

  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.ceil(total / limit);
  const hasPrev = offset > 0;
  const hasNext = offset + limit < total;

  el.innerHTML =
    '<span class="text-xs text-light-on-surface-variant font-mono">Halaman ' + currentPage + ' dari ' + totalPages + ' (' + total + ' data)</span>' +
    '<div class="flex items-center gap-2">' +
      '<button type="button" ' + (!hasPrev ? 'disabled' : '') + ' id="' + containerId + '-prev" class="px-3.5 py-1.5 rounded-full bg-white border border-light-outline-variant text-xs font-semibold disabled:opacity-40">← Sebelumnya</button>' +
      '<button type="button" ' + (!hasNext ? 'disabled' : '') + ' id="' + containerId + '-next" class="px-3.5 py-1.5 rounded-full bg-white border border-light-outline-variant text-xs font-semibold disabled:opacity-40">Berikutnya →</button>' +
    '</div>';

  const prevBtn = document.getElementById(containerId + '-prev');
  const nextBtn = document.getElementById(containerId + '-next');
  if (prevBtn && hasPrev) prevBtn.onclick = function() { onPageChange(Math.max(0, offset - limit)); };
  if (nextBtn && hasNext) nextBtn.onclick = function() { onPageChange(offset + limit); };
}

function formatRupiah_(num) {
  const n = Number(num) || 0;
  return 'Rp ' + n.toLocaleString('id-ID');
}

function cleanDigits_(str) {
  let d = String(str || '').replace(/\D/g, '');
  if (d.indexOf('08') === 0) d = '62' + d.substring(1);
  return d;
}

function setText_(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function setHref_(id, url) {
  const el = document.getElementById(id);
  if (el) el.href = url;
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr_(str) {
  return String(str || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

/**
 * ============================================================================
 * LOCAL FALLBACK DEMO STORE (AKTIF JIKA GAS_API_URL MASIH KOSONG)
 * Memungkinkan preview langsung semua 12 fitur sebelum deploy GAS.
 * ============================================================================
 */
let LOCAL_DB = null;

function initLocalDemoStore_() {
  if (GAS_API_URL) return;
  const periode = 'Desember 2026';
  LOCAL_DB = {
    password_admin: 'bahagia62',
    settings: Object.assign({}, APP_STATE.settings),
    warga: [
      { NO: 1, REG_BLOK: 'FB01', ID_Hunian: 'RT62-FB01', NAMA: 'New Member', No_Telp_WA: '', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Lunas', Periode_Iuran: periode },
      { NO: 2, REG_BLOK: 'FB02', ID_Hunian: 'RT62-FB02', NAMA: 'Suparmono', No_Telp_WA: '628165455270', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Lunas', Periode_Iuran: periode },
      { NO: 3, REG_BLOK: 'FB05', ID_Hunian: 'RT62-FB05', NAMA: 'Achmad Imam Rozak', No_Telp_WA: '6285257460089', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Lunas', Periode_Iuran: periode },
      { NO: 4, REG_BLOK: 'FB06', ID_Hunian: 'RT62-FB06', NAMA: 'Irawan Priyo S', No_Telp_WA: '6281287000894', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Lunas', Periode_Iuran: periode },
      { NO: 5, REG_BLOK: 'FC04', ID_Hunian: 'RT62-FC04', NAMA: 'Fitri Yulianto', No_Telp_WA: '', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Belum Lunas', Periode_Iuran: periode },
      { NO: 6, REG_BLOK: 'FD01', ID_Hunian: 'RT62-FD01', NAMA: 'Andi Hariyono', No_Telp_WA: '6281230297965', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Lunas', Periode_Iuran: periode },
      { NO: 7, REG_BLOK: 'FA65', ID_Hunian: 'RT62-FA65', NAMA: 'Diki Saputro', No_Telp_WA: '6281217694912', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Lunas', Periode_Iuran: periode },
      { NO: 8, REG_BLOK: 'ED27', ID_Hunian: 'RT62-ED27', NAMA: 'Dony Noerwidyo', No_Telp_WA: '628155117268', Status_Hunian: 'Pemilik', Status_Iuran_Bulan_Ini: 'Lunas', Periode_Iuran: periode }
    ],
    kas: [
      { ID_Kas: 'KAS-20261210-0001', Tanggal: '2026-12-10', Jenis: 'Masuk', Kategori: 'Saldo Awal', Nominal: 18500000, Keterangan: 'Saldo kas peralihan kepengurusan RT62/RW10 Puri Indah', Bukti_URL: '' },
      { ID_Kas: 'KAS-20261210-0002', Tanggal: '2026-12-10', Jenis: 'Masuk', Kategori: 'Iuran Bulanan', Nominal: 4800000, Keterangan: 'Setoran kolektif iuran keamanan & kebersihan warga', Bukti_URL: '' },
      { ID_Kas: 'KAS-20261210-0003', Tanggal: '2026-12-10', Jenis: 'Keluar', Kategori: 'Keamanan & Kebersihan', Nominal: 2400000, Keterangan: 'Honor petugas keamanan Pos RT62 & pengangkutan sampah', Bukti_URL: '' }
    ],
    berita: [
      { ID_Berita: 'BRT-20261210-0001', Tanggal: '2026-12-10', Judul: 'Kerja Bakti Pembersihan Saluran Air & Taman Blok FB-FD', Kategori: 'Kerja Bakti', Ringkasan: 'Mengundang seluruh warga RT62/RW10 hadir Minggu pagi pukul 06.30 WIB di depan Musholla Al-Ikhlas.', Isi_Lengkap: 'Dalam rangka menjaga kebersihan lingkungan Puri Indah RT62/RW10 Bahagia, pengurus mengundang seluruh warga mengikuti kerja bakti Minggu pagi pukul 06.30 WIB di depan Musholla Al-Ikhlas.', Foto_URL: 'assets/bg-musholla-rt62.webp' },
      { ID_Berita: 'BRT-20261210-0002', Tanggal: '2026-12-10', Judul: 'Rapat Koordinasi Keamanan Portal Malam Pos Security RT62', Kategori: 'Rapat RT', Ringkasan: 'Pembahasan jam tutup portal malam pukul 23.00 WIB dan patroli keliling petugas.', Isi_Lengkap: 'Pengurus RT62/RW10 bersama koordinator keamanan menyepakati penertiban akses tamu malam hari melalui Pos Security RT62 Blok FB-FC-FD.', Foto_URL: 'assets/bg-pos-rt62.webp' }
    ],
    direktori: [
      { ID_Dir: 'DIR-20261210-0001', Tipe: 'Pengurus', Nama: 'Irawan Priyo S', Peran_Usaha: 'Ketua RT62 / RW10', Blok: 'FB06', No_WA: '6281287000894', Keterangan: 'Koordinasi pemerintahan warga dan surat pengantar.' },
      { ID_Dir: 'DIR-20261210-0002', Tipe: 'UMKM', Nama: 'Fun English Course RT62', Peran_Usaha: 'Bimbingan Belajar Bahasa Inggris', Blok: 'ED28', No_WA: '6285731194620', Keterangan: 'Kursus bahasa Inggris interaktif anak SD-SMA.' }
    ],
    surat: [
      { ID_Surat: 'SRT-20261210-0001', Tanggal: '2026-12-10', Nama_Pemohon: 'Rudi Cahyono', Blok_Hunian: 'FB09', No_WA: '62858****266', Jenis_Surat: 'Domisili', Keperluan: 'Administrasi perbankan', Status: 'Selesai' }
    ],
    aduan: [
      { ID_Aduan: 'ADN-20261210-0001', Tanggal: '2026-12-10', Nama_Pelapor: 'Dwi Marta AB', Blok_Hunian: 'FB07', Kategori: 'Lampu Jalan', Deskripsi: 'Lampu PJU tikungan Blok FB07 berkedip saat malam.', Foto_URL: '', Status: 'Ditindaklanjuti' }
    ]
  };
}

function localMockGet_(action, params) {
  let masuk = 0;
  let keluar = 0;
  LOCAL_DB.kas.forEach(function(k) {
    if (k.Jenis === 'Masuk') masuk += Number(k.Nominal);
    else keluar += Number(k.Nominal);
  });
  const summary = { totalMasuk: masuk, totalKeluar: keluar, saldo: masuk - keluar };

  if (action === 'getDashboard') {
    return {
      settings: LOCAL_DB.settings,
      kasSummary: summary,
      latestBerita: LOCAL_DB.berita,
      latestKas: LOCAL_DB.kas,
      layananCount: {
        suratDiproses: LOCAL_DB.surat.filter(function(s) { return s.Status === 'Diproses'; }).length,
        aduanAktif: LOCAL_DB.aduan.filter(function(a) { return a.Status !== 'Selesai'; }).length
      }
    };
  }
  if (action === 'getBerita') {
    let items = LOCAL_DB.berita.slice();
    if (params.kategori && params.kategori !== 'Semua') {
      items = items.filter(function(b) { return b.Kategori === params.kategori; });
    }
    return { items: items, total: items.length };
  }
  if (action === 'getKeuangan') {
    let wList = LOCAL_DB.warga.map(function(w) {
      const copy = Object.assign({}, w);
      delete copy.No_Telp_WA;
      return copy;
    });
    if (params.blok && params.blok !== 'SEMUA') {
      wList = wList.filter(function(w) { return w.REG_BLOK.indexOf(params.blok) === 0; });
    }
    return { summary: summary, mutasi: LOCAL_DB.kas, wargaIuran: wList, totalWarga: wList.length };
  }
  if (action === 'getDirektori') {
    let items = LOCAL_DB.direktori.slice();
    if (params.tipe && params.tipe !== 'Semua') {
      items = items.filter(function(d) { return d.Tipe === params.tipe; });
    }
    return { items: items };
  }
  if (action === 'getLayananStatus') {
    return { suratList: LOCAL_DB.surat, aduanList: LOCAL_DB.aduan };
  }
  if (action === 'getAdminData') {
    if (params.password !== LOCAL_DB.password_admin) throw new Error('Password Admin salah.');
    return {
      settings: LOCAL_DB.settings,
      warga: LOCAL_DB.warga,
      kas: LOCAL_DB.kas,
      berita: LOCAL_DB.berita,
      direktori: LOCAL_DB.direktori,
      surat: LOCAL_DB.surat,
      aduan: LOCAL_DB.aduan
    };
  }
  return {};
}

function localMockPost_(payload) {
  const act = payload.action;
  const today = new Date().toISOString().slice(0, 10);
  const tag = today.replace(/-/g, '');

  if (act === 'loginAdmin') {
    if (payload.password !== LOCAL_DB.password_admin) throw new Error('Password Admin salah.');
    return { authenticated: true };
  }
  if (act === 'createSurat') {
    const id = 'SRT-' + tag + '-' + String(LOCAL_DB.surat.length + 1).padStart(4, '0');
    const row = {
      ID_Surat: id,
      Tanggal: today,
      Nama_Pemohon: payload.Nama_Pemohon,
      Blok_Hunian: payload.Blok_Hunian,
      No_WA: '628****',
      Jenis_Surat: payload.Jenis_Surat,
      Keperluan: payload.Keperluan,
      Status: 'Diproses'
    };
    LOCAL_DB.surat.unshift(row);
    return Object.assign({}, row, { no_darurat: LOCAL_DB.settings.no_darurat });
  }
  if (act === 'createAduan') {
    const id = 'ADN-' + tag + '-' + String(LOCAL_DB.aduan.length + 1).padStart(4, '0');
    const row = {
      ID_Aduan: id,
      Tanggal: today,
      Nama_Pelapor: payload.Nama_Pelapor,
      Blok_Hunian: payload.Blok_Hunian,
      Kategori: payload.Kategori,
      Deskripsi: payload.Deskripsi,
      Foto_URL: payload.fotoBase64 || '',
      Status: 'Baru'
    };
    LOCAL_DB.aduan.unshift(row);
    return Object.assign({}, row, { no_darurat: LOCAL_DB.settings.no_darurat });
  }

  if (payload.adminPassword !== LOCAL_DB.password_admin) {
    throw new Error('Password Admin tidak valid.');
  }

  if (act === 'toggleIuran') {
    const w = LOCAL_DB.warga.find(function(x) { return x.ID_Hunian === payload.idHunian; });
    if (w) w.Status_Iuran_Bulan_Ini = w.Status_Iuran_Bulan_Ini === 'Lunas' ? 'Belum Lunas' : 'Lunas';
    return { status: w ? w.Status_Iuran_Bulan_Ini : 'Lunas' };
  }
  if (act === 'saveWarga') {
    const idx = LOCAL_DB.warga.findIndex(function(x) { return x.ID_Hunian === (payload.item.originalId || payload.item.ID_Hunian); });
    if (idx >= 0) LOCAL_DB.warga[idx] = Object.assign(LOCAL_DB.warga[idx], payload.item);
    else LOCAL_DB.warga.push(Object.assign({ NO: LOCAL_DB.warga.length + 1, Periode_Iuran: 'Desember 2026' }, payload.item));
    return {};
  }
  if (act === 'deleteWarga') {
    LOCAL_DB.warga = LOCAL_DB.warga.filter(function(x) { return x.ID_Hunian !== payload.id; });
    return {};
  }
  if (act === 'saveKas') {
    const item = Object.assign({}, payload.item);
    if (item.buktiBase64) item.Bukti_URL = item.buktiBase64;
    if (!item.ID_Kas) {
      item.ID_Kas = 'KAS-' + tag + '-' + String(LOCAL_DB.kas.length + 1).padStart(4, '0');
      LOCAL_DB.kas.unshift(item);
    } else {
      const i = LOCAL_DB.kas.findIndex(function(x) { return x.ID_Kas === item.ID_Kas; });
      if (i >= 0) LOCAL_DB.kas[i] = item;
    }
    return {};
  }
  if (act === 'deleteKas') {
    LOCAL_DB.kas = LOCAL_DB.kas.filter(function(x) { return x.ID_Kas !== payload.id; });
    return {};
  }
  if (act === 'saveBerita') {
    const item = Object.assign({}, payload.item);
    if (item.fotoBase64) item.Foto_URL = item.fotoBase64;
    if (!item.ID_Berita) {
      item.ID_Berita = 'BRT-' + tag + '-' + String(LOCAL_DB.berita.length + 1).padStart(4, '0');
      LOCAL_DB.berita.unshift(item);
    } else {
      const i = LOCAL_DB.berita.findIndex(function(x) { return x.ID_Berita === item.ID_Berita; });
      if (i >= 0) LOCAL_DB.berita[i] = item;
    }
    return {};
  }
  if (act === 'deleteBerita') {
    LOCAL_DB.berita = LOCAL_DB.berita.filter(function(x) { return x.ID_Berita !== payload.id; });
    return {};
  }
  if (act === 'saveDirektori') {
    const item = Object.assign({}, payload.item);
    if (!item.ID_Dir) {
      item.ID_Dir = 'DIR-' + tag + '-' + String(LOCAL_DB.direktori.length + 1).padStart(4, '0');
      LOCAL_DB.direktori.push(item);
    } else {
      const i = LOCAL_DB.direktori.findIndex(function(x) { return x.ID_Dir === item.ID_Dir; });
      if (i >= 0) LOCAL_DB.direktori[i] = item;
    }
    return {};
  }
  if (act === 'deleteDirektori') {
    LOCAL_DB.direktori = LOCAL_DB.direktori.filter(function(x) { return x.ID_Dir !== payload.id; });
    return {};
  }
  if (act === 'updateStatusSurat') {
    const s = LOCAL_DB.surat.find(function(x) { return x.ID_Surat === payload.id; });
    if (s) s.Status = payload.status;
    return {};
  }
  if (act === 'updateStatusAduan') {
    const a = LOCAL_DB.aduan.find(function(x) { return x.ID_Aduan === payload.id; });
    if (a) a.Status = payload.status;
    return {};
  }
  if (act === 'updateSettings') {
    LOCAL_DB.settings = Object.assign({}, LOCAL_DB.settings, payload.settings);
    if (payload.logoBase64) LOCAL_DB.settings.logo_url = payload.logoBase64;
    if (payload.bannerMushollaBase64) LOCAL_DB.settings.banner_musholla_url = payload.bannerMushollaBase64;
    if (payload.bannerPosBase64) LOCAL_DB.settings.banner_pos_url = payload.bannerPosBase64;
    if (payload.newPassword && payload.newPassword.length >= 4) LOCAL_DB.password_admin = payload.newPassword;
    return LOCAL_DB.settings;
  }
  return {};
}