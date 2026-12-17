// Asix-Warga62-Bahagia — Clean Rebuild Frontend Controller (Collapsible Sidebar + Kontak & Aduan Terpadu + Tema Dinamis + Running Text)

const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbwiGIotLCFK02NGWQvlFkUlxFSZAXcLBC6D1je7ULFou0wsz08v-hDDfmgoRdJa7Lb_/exec';

/**
 * Global Application State
 */
const APP_STATE = {
  currentView: 'beranda',
  currentKontakTab: 'darurat',
  adminWargaFilterStatus: 'SEMUA',
  isAdmin: false,
  adminPassword: '',
  settings: {
    nama_aplikasi: 'Asix-Warga62-Bahagia',
    judul_wilayah: 'Puri Indah RT62 / RW10 Bahagia, Sidoarjo',
    tagline: 'Bersih - Aman - Hijau - Agamis - Guyub - Inovatif - Atraktif',
    alamat_sekretariat: 'FB06A-RT62-RW10, Puri Indah, Sidoarjo',
    nominal_iuran_bulanan: '100000',
    no_darurat: '6285731194620',
    no_ketua_rt: '6285731194620',
    no_bendahara: '628165455270',
    no_satpam: '6285731194620',
    no_puskesmas: '0318941051',
    no_damkar: '113',
    no_polsek: '0318961110',
    logo_url: 'assets/logo-rt62.webp',
    banner_musholla_url: 'assets/bg-musholla-rt62.webp',
    banner_pos_url: 'assets/bg-pos-rt62.webp',
    warna_tema: '#0047C1',
    running_text: 'Selamat datang di Portal Digital Asix-Warga62-Bahagia Puri Indah RT62/RW10 Sidoarjo • Mari jaga kebersihan, keamanan, dan kerukunan warga bersama!',
    running_text_active: 'true'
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
  initDesktopSidebarState_();
  applyThemeColor_(APP_STATE.settings.warna_tema);
  updateSyncBadge_();
  updateAdminUiState_();
  switchKontakTab('darurat');
  refreshAllData();
});

function initDesktopSidebarState_() {
  try {
    const saved = localStorage.getItem('rt62_sidebar_collapsed');
    if (saved === 'true') {
      setDesktopSidebarCollapsed_(true);
    }
  } catch (e) {
    // Abaikan jika storage diblokir
  }
}

function toggleDesktopSidebar() {
  const sidebar = document.getElementById('desktop-sidebar');
  if (!sidebar) return;
  const nextCollapsed = !sidebar.classList.contains('collapsed');
  setDesktopSidebarCollapsed_(nextCollapsed);
  try {
    localStorage.setItem('rt62_sidebar_collapsed', nextCollapsed ? 'true' : 'false');
  } catch (e) {}
}

function setDesktopSidebarCollapsed_(collapsed) {
  const sidebar = document.getElementById('desktop-sidebar');
  const icon = document.getElementById('sidebar-toggle-icon');
  if (!sidebar) return;
  sidebar.classList.toggle('collapsed', collapsed);
  if (icon) {
    icon.textContent = collapsed ? 'menu' : 'menu_open';
  }
}

function updateSyncBadge_() {
  const badge = document.getElementById('sync-badge-desktop');
  if (!badge) return;
  if (!GAS_API_URL) {
    badge.innerHTML =
      '<span class="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0"></span>' +
      '<span class="sb-hide truncate">Mode Preview Lokal</span>';
  } else {
    badge.innerHTML =
      '<span class="w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0"></span>' +
      '<span class="sb-hide truncate">Terhubung Google Sheets</span>';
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
 * ENGINE WARNA TEMA DINAMIS + AUTO-KONTRAS
 * ============================================================================
 */
function normalizeHexColor_(hex) {
  const clean = String(hex || '').trim();
  if (/^#[0-9A-Fa-f]{6}$/.test(clean)) return clean.toUpperCase();
  return '#0047C1';
}

function hexToRgb_(hex) {
  const clean = normalizeHexColor_(hex).replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16)
  };
}

function getAutoContrastText_(hex) {
  const rgb = hexToRgb_(hex);
  const yiq = ((rgb.r * 299) + (rgb.g * 587) + (rgb.b * 114)) / 1000;
  return yiq >= 155 ? '#111318' : '#FFFFFF';
}

function adjustColorBrightness_(hex, amount) {
  const rgb = hexToRgb_(hex);
  const clamp = function(v) { return Math.max(0, Math.min(255, v)); };
  const r = clamp(rgb.r + amount);
  const g = clamp(rgb.g + amount);
  const b = clamp(rgb.b + amount);
  return '#' + [r, g, b].map(function(v) {
    return v.toString(16).padStart(2, '0');
  }).join('').toUpperCase();
}

function applyThemeColor_(hexColor) {
  const primary = normalizeHexColor_(hexColor);
  const rgb = hexToRgb_(primary);
  const onPrimary = getAutoContrastText_(primary);
  const container = adjustColorBrightness_(primary, 22);
  const soft = 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', 0.13)';

  const root = document.documentElement;
  root.style.setProperty('--rt62-primary', primary);
  root.style.setProperty('--rt62-primary-container', container);
  root.style.setProperty('--rt62-on-primary', onPrimary);
  root.style.setProperty('--rt62-primary-soft', soft);

  highlightActiveThemeSwatch_(primary);
}

function highlightActiveThemeSwatch_(hexColor) {
  const upper = normalizeHexColor_(hexColor);
  document.querySelectorAll('.theme-swatch').forEach(function(btn) {
    const swatchHex = String(btn.getAttribute('data-theme-color') || '').toUpperCase();
    btn.classList.toggle('selected', swatchHex === upper);
  });
}

function previewThemeColor(hexColor) {
  const normalized = normalizeHexColor_(hexColor);
  const hexLabel = document.getElementById('set-warna-tema-hex');
  if (hexLabel) hexLabel.textContent = normalized;
  applyThemeColor_(normalized);
}

function selectPresetTheme(hexColor) {
  const normalized = normalizeHexColor_(hexColor);
  const picker = document.getElementById('set-warna-tema');
  if (picker) picker.value = normalized;
  previewThemeColor(normalized);
}

/**
 * ============================================================================
 * TOGGLE SHOW/HIDE PASSWORD (IKON MATA)
 * ============================================================================
 */
function togglePasswordVisibility(inputId, iconId) {
  const inputEl = document.getElementById(inputId);
  const iconEl = document.getElementById(iconId);
  if (!inputEl) return;

  const isHidden = inputEl.type === 'password';
  inputEl.type = isHidden ? 'text' : 'password';
  if (iconEl) {
    iconEl.textContent = isHidden ? 'visibility_off' : 'visibility';
  }
}

/**
 * ============================================================================
 * NAVIGASI VIEW & SUB-TAB KONTAK & ADUAN
 * ============================================================================
 */
function navigateTo(viewId) {
  if (viewId === 'admin' && !APP_STATE.isAdmin) {
    openModal('modal-login-admin');
    return;
  }

  // Backward-compatible redirect jika masih ada pemanggilan lama
  if (viewId === 'darurat' || viewId === 'direktori' || viewId === 'aduan') {
    navigateToKontakTab(viewId);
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

  document.querySelectorAll('.nav-btn').forEach(function(btn) {
    const isMatch = btn.getAttribute('data-nav') === viewId;
    btn.classList.toggle('active', isMatch);
  });

  document.querySelectorAll('.m-nav-btn').forEach(function(btn) {
    const isMatch = btn.getAttribute('data-mnav') === viewId;
    btn.classList.toggle('active', isMatch);
  });

  updateAdminUiState_();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function switchKontakTab(tabName) {
  APP_STATE.currentKontakTab = tabName;
  document.querySelectorAll('.kontak-subtab').forEach(function(btn) {
    btn.classList.toggle('active', btn.getAttribute('data-ktab') === tabName);
  });
  document.querySelectorAll('.kontak-panel').forEach(function(panel) {
    panel.classList.add('hidden');
  });
  const target = document.getElementById('kontak-panel-' + tabName);
  if (target) target.classList.remove('hidden');
}

function navigateToKontakTab(tabName) {
  switchKontakTab(tabName || 'darurat');
  navigateTo('kontak');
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
  toast.className = 'pointer-events-auto px-4 py-3 rounded-2xl border shadow-xl text-sm font-semibold flex items-center justify-between gap-3 transition-all ' + cls;
  toast.innerHTML =
    '<span>' + escapeHtml_(message) + '</span>' +
    '<button type="button" onclick="this.parentElement.remove()" class="opacity-75 hover:opacity-100 font-bold text-base">✕</button>';

  container.appendChild(toast);
  setTimeout(function() {
    if (toast.parentElement) toast.remove();
  }, 4200);
}

/**
 * ============================================================================
 * HTTP CLIENT ANTI-CORS (GOOGLE APPS SCRIPT)
 * ============================================================================
 */
async function apiGet(action, paramsObj) {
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
 * KOMPRESI GAMBAR CANVAS SEBELUM UPLOAD BASE64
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
 * BERANDA, IDENTITAS DINAMIS, TEMA WARNA & RUNNING TEXT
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
      setText_('stat-surat-diproses', data.layananCount.suratDiproses || 0);
      setText_('stat-aduan-aktif', data.layananCount.aduanAktif || 0);
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function applyWhiteLabelSettings_() {
  const s = APP_STATE.settings;
  const appName = s.nama_aplikasi || 'Asix-Warga62-Bahagia';
  const tagline = s.tagline || 'Bersih - Aman - Hijau - Agamis - Guyub - Inovatif - Atraktif';
  const alamat = s.alamat_sekretariat || 'FB06A-RT62-RW10, Puri Indah, Sidoarjo';
  const wilayah = s.judul_wilayah || 'Puri Indah RT62 / RW10 Bahagia, Sidoarjo';
  const logoUrl = s.logo_url || 'assets/logo-rt62.webp';
  const mushollaUrl = s.banner_musholla_url || 'assets/bg-musholla-rt62.webp';
  const posUrl = s.banner_pos_url || 'assets/bg-pos-rt62.webp';

  // Terapkan Tema Warna
  applyThemeColor_(s.warna_tema || '#0047C1');

  // Terapkan Running Text
  const rtBar = document.getElementById('running-text-bar');
  const rtDisplay = document.getElementById('running-text-display');
  const rtText = String(s.running_text || '').trim();
  const rtActive = String(s.running_text_active !== undefined ? s.running_text_active : 'true').toLowerCase() !== 'false';
  if (rtBar && rtDisplay) {
    if (rtActive && rtText) {
      rtDisplay.textContent = rtText;
      rtBar.classList.remove('hidden');
    } else {
      rtBar.classList.add('hidden');
    }
  }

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

  const noSatpam = cleanDigits_(s.no_satpam || s.no_darurat || '6285731194620');
  const noKetua = cleanDigits_(s.no_ketua_rt || s.no_darurat || '6285731194620');
  const noBendahara = cleanDigits_(s.no_bendahara || '628165455270');
  const noDamkar = cleanDigits_(s.no_damkar || '113');
  const noPolsek = cleanDigits_(s.no_polsek || '0318961110');
  const noPuskesmas = cleanDigits_(s.no_puskesmas || '0318941051');

  setText_('darurat-satpam-num', noSatpam);
  setHref_('btn-wa-satpam', 'https://wa.me/' + noSatpam + '?text=' + encodeURIComponent('DARURAT RT62: Mohon bantuan petugas Pos Security segera!'));
  setHref_('btn-tel-satpam', 'tel:' + noSatpam);

  setText_('darurat-ketua-num', noKetua);
  setHref_('btn-wa-ketua', 'https://wa.me/' + noKetua + '?text=' + encodeURIComponent('Halo Ketua RT62, mohon koordinasi segera terkait situasi darurat lingkungan.'));
  setHref_('btn-tel-ketua', 'tel:' + noKetua);

  setText_('darurat-bendahara-num', noBendahara);
  setHref_('btn-wa-bendahara', 'https://wa.me/' + noBendahara + '?text=' + encodeURIComponent('Assalamualaikum Bendahara RT62, saya warga ingin konfirmasi pembayaran iuran bulanan RT62.'));
  setHref_('btn-tel-bendahara', 'tel:' + noBendahara);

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
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/80 text-center text-base text-light-on-surface-variant">Belum ada pengumuman terbaru.</div>';
    return;
  }

  container.innerHTML = items.slice(0, 3).map(function(b) {
    return (
      '<article onclick="openBeritaDetail(\'' + escapeAttr_(b.ID_Berita) + '\')" class="cursor-pointer p-4 rounded-2xl bg-white border border-light-outline-variant/80 hover:border-light-primary transition-all flex gap-3.5 items-start shadow-sm">' +
        (b.Foto_URL
          ? '<img src="' + escapeAttr_(b.Foto_URL) + '" alt="" class="w-20 h-20 rounded-xl object-cover shrink-0 bg-light-surface-container">'
          : '<div class="w-20 h-20 rounded-xl bg-light-primary/10 text-light-primary flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[30px]">campaign</span></div>') +
        '<div class="min-w-0 flex-1">' +
          '<div class="flex items-center gap-2 mb-1 flex-wrap">' +
            '<span class="px-2.5 py-0.5 rounded-full bg-light-primary/10 text-light-primary text-xs font-bold">' + escapeHtml_(b.Kategori) + '</span>' +
            '<span class="font-mono text-xs text-light-on-surface-variant font-semibold">' + escapeHtml_(b.Tanggal) + '</span>' +
          '</div>' +
          '<h4 class="font-headline font-bold text-lg text-light-on-surface line-clamp-2 leading-snug">' + escapeHtml_(b.Judul) + '</h4>' +
          '<p class="text-sm text-light-on-surface-variant line-clamp-2 mt-1">' + escapeHtml_(b.Ringkasan) + '</p>' +
        '</div>' +
      '</article>'
    );
  }).join('');
}

function renderBerandaKas_(items) {
  const container = document.getElementById('beranda-kas-list');
  if (!container) return;

  if (!items.length) {
    container.innerHTML = '<p class="py-4 text-center text-sm text-light-on-surface-variant">Belum ada transaksi kas.</p>';
    return;
  }

  container.innerHTML = items.slice(0, 4).map(function(k) {
    const isMasuk = String(k.Jenis).toLowerCase() === 'masuk';
    return (
      '<div class="py-3 flex items-center justify-between gap-3">' +
        '<div class="min-w-0">' +
          '<p class="text-sm sm:text-base font-bold text-light-on-surface truncate">' + escapeHtml_(k.Keterangan) + '</p>' +
          '<p class="font-mono text-xs text-light-on-surface-variant mt-0.5">' + escapeHtml_(k.Tanggal) + ' • ' + escapeHtml_(k.Kategori) + '</p>' +
        '</div>' +
        '<span class="font-mono font-bold text-sm sm:text-base tabular-nums shrink-0 ' + (isMasuk ? 'text-light-secondary' : 'text-light-error') + '">' +
          (isMasuk ? '+' : '-') + formatRupiah_(k.Nominal) +
        '</span>' +
      '</div>'
    );
  }).join('');
}

/**
 * ============================================================================
 * PORTAL INFORMASI, FILTER KATEGORI & PAGINATION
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
    grid.innerHTML = '<div class="col-span-full p-8 rounded-2xl bg-white border border-light-outline-variant/80 text-center text-base text-light-on-surface-variant">Tidak ada pengumuman yang sesuai filter pencarian.</div>';
    return;
  }

  grid.innerHTML = APP_STATE.beritaItems.map(function(b) {
    return (
      '<article class="rounded-2xl bg-white border border-light-outline-variant/80 overflow-hidden flex flex-col justify-between shadow-sm hover:border-light-primary transition-all">' +
        '<div>' +
          (b.Foto_URL
            ? '<img src="' + escapeAttr_(b.Foto_URL) + '" alt="' + escapeAttr_(b.Judul) + '" class="w-full h-48 object-cover bg-light-surface-container">'
            : '<div class="w-full h-36 bg-light-primary flex items-center justify-center text-white"><span class="material-symbols-outlined text-5xl">campaign</span></div>') +
          '<div class="p-4 sm:p-5 space-y-2">' +
            '<div class="flex items-center justify-between gap-2">' +
              '<span class="px-3 py-0.5 rounded-full bg-light-primary/10 text-light-primary text-xs font-bold">' + escapeHtml_(b.Kategori) + '</span>' +
              '<span class="font-mono text-xs text-light-on-surface-variant font-semibold">' + escapeHtml_(b.Tanggal) + '</span>' +
            '</div>' +
            '<h3 class="font-headline font-bold text-xl text-light-on-surface leading-snug">' + escapeHtml_(b.Judul) + '</h3>' +
            '<p class="text-sm sm:text-base text-light-on-surface-variant line-clamp-3">' + escapeHtml_(b.Ringkasan) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="px-4 sm:px-5 pb-4 pt-1">' +
          '<button type="button" onclick="openBeritaDetail(\'' + escapeAttr_(b.ID_Berita) + '\')" class="w-full py-2.5 px-4 rounded-full bg-light-surface-container-low hover:bg-light-primary hover:text-white text-light-primary text-sm font-bold transition-colors">Baca Selengkapnya</button>' +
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
      ? '<img src="' + escapeAttr_(item.Foto_URL) + '" alt="" class="w-full h-60 object-cover bg-light-surface-container">'
      : '') +
    '<div class="p-6 space-y-3.5">' +
      '<div class="flex items-center justify-between gap-2">' +
        '<span class="px-3.5 py-1 rounded-full bg-light-primary/10 text-light-primary text-sm font-bold">' + escapeHtml_(item.Kategori) + '</span>' +
        '<span class="font-mono text-sm text-light-on-surface-variant font-semibold">' + escapeHtml_(item.Tanggal) + '</span>' +
      '</div>' +
      '<h3 class="font-headline font-bold text-2xl text-light-on-surface leading-tight">' + escapeHtml_(item.Judul) + '</h3>' +
      '<div class="text-base text-light-on-surface leading-relaxed whitespace-pre-line border-t border-light-outline-variant/60 pt-3.5">' +
        escapeHtml_(item.Isi_Lengkap || item.Ringkasan) +
      '</div>' +
      '<div class="pt-3 flex justify-end">' +
        '<button type="button" onclick="closeModal(\'modal-detail-berita\')" class="px-6 py-2.5 rounded-full bg-shell-dark text-white text-sm font-bold">Tutup</button>' +
      '</div>' +
    '</div>';

  openModal('modal-detail-berita');
}

/**
 * ============================================================================
 * TRANSPARANSI KAS, CEK IURAN PER BLOK & BUKTI NOTA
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
    tbody.innerHTML = '<tr><td colspan="6" class="py-8 text-center text-base text-light-on-surface-variant">Data hunian tidak ditemukan.</td></tr>';
    return;
  }

  tbody.innerHTML = APP_STATE.wargaIuranItems.map(function(w) {
    const isLunas = String(w.Status_Iuran_Bulan_Ini).toLowerCase() === 'lunas';
    const ketText = String(w.Keterangan || '').trim();
    return (
      '<tr class="hover:bg-light-surface-container-low/70 transition-colors">' +
        '<td class="py-3.5 px-2.5 sm:px-4 font-mono font-bold text-sm sm:text-base text-light-primary whitespace-nowrap">' + escapeHtml_(w.ID_Hunian) + '</td>' +
        '<td class="py-3.5 px-2.5 sm:px-4 font-semibold text-sm sm:text-base text-light-on-surface">' + escapeHtml_(w.NAMA) + '</td>' +
        '<td class="py-3.5 px-2.5 sm:px-4 hidden sm:table-cell text-sm text-light-on-surface-variant">' + escapeHtml_(w.Status_Hunian) + '</td>' +
        '<td class="py-3.5 px-2.5 sm:px-4 font-mono text-xs sm:text-sm text-light-on-surface-variant whitespace-nowrap">' + escapeHtml_(w.Periode_Iuran) + '</td>' +
        '<td class="py-3.5 px-2.5 sm:px-4 whitespace-nowrap">' +
          '<span class="inline-block px-3 py-1 rounded-full text-xs sm:text-sm font-bold ' + (isLunas ? 'badge-lunas' : 'badge-belum') + '">' +
            escapeHtml_(w.Status_Iuran_Bulan_Ini) +
          '</span>' +
        '</td>' +
        '<td class="py-3.5 px-2.5 sm:px-4 text-xs sm:text-sm text-light-on-surface-variant min-w-[140px] max-w-[260px] whitespace-normal leading-snug">' +
          (ketText ? escapeHtml_(ketText) : '<span class="text-light-outline">-</span>') +
        '</td>' +
      '</tr>'
    );
  }).join('');
}

function renderMutasiKasList_() {
  const container = document.getElementById('mutasi-kas-list');
  if (!container) return;

  if (!APP_STATE.mutasiKasItems.length) {
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/80 text-center text-base text-light-on-surface-variant">Belum ada data mutasi kas.</div>';
    return;
  }

  container.innerHTML = APP_STATE.mutasiKasItems.map(function(k) {
    const isMasuk = String(k.Jenis).toLowerCase() === 'masuk';
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">' +
        '<div class="space-y-1 min-w-0">' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<span class="font-mono text-xs px-2.5 py-0.5 rounded-md bg-light-surface-container-low text-light-on-surface-variant font-bold">' + escapeHtml_(k.ID_Kas) + '</span>' +
            '<span class="text-sm font-bold text-light-primary">' + escapeHtml_(k.Kategori) + '</span>' +
            '<span class="font-mono text-xs text-light-on-surface-variant">' + escapeHtml_(k.Tanggal) + '</span>' +
          '</div>' +
          '<p class="text-base font-bold text-light-on-surface">' + escapeHtml_(k.Keterangan) + '</p>' +
        '</div>' +
        '<div class="flex items-center justify-between sm:justify-end gap-3 shrink-0">' +
          (k.Bukti_URL
            ? '<button type="button" onclick="openImageViewer(\'' + escapeAttr_(k.Bukti_URL) + '\', \'Bukti Nota: ' + escapeAttr_(k.ID_Kas) + '\')" class="px-3.5 py-2 rounded-full bg-light-primary/10 text-light-primary text-sm font-bold flex items-center gap-1.5 hover:bg-light-primary hover:text-white transition-colors">' +
                '<span class="material-symbols-outlined text-[18px]">receipt_long</span>' +
                '<span>Lihat Nota</span>' +
              '</button>'
            : '') +
          '<span class="font-mono font-bold text-base sm:text-lg tabular-nums ' + (isMasuk ? 'text-light-secondary' : 'text-light-error') + '">' +
            (isMasuk ? '+' : '-') + formatRupiah_(k.Nominal) +
          '</span>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

/**
 * ============================================================================
 * SURAT PENGANTAR & KOTAK ADUAN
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
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/80 text-center text-base text-light-on-surface-variant">Belum ada pengajuan surat pengantar.</div>';
    return;
  }

  container.innerHTML = APP_STATE.suratList.map(function(s) {
    const isSelesai = String(s.Status).toLowerCase() === 'selesai';
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 space-y-1.5 shadow-sm">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<span class="font-mono font-bold text-sm text-light-primary">' + escapeHtml_(s.ID_Surat) + '</span>' +
          '<span class="px-3 py-1 rounded-full text-xs font-bold ' + (isSelesai ? 'badge-selesai' : 'badge-diproses') + '">' +
            escapeHtml_(s.Status) +
          '</span>' +
        '</div>' +
        '<p class="font-bold text-base text-light-on-surface">Surat ' + escapeHtml_(s.Jenis_Surat) + ' — ' + escapeHtml_(s.Nama_Pemohon) + ' (Blok ' + escapeHtml_(s.Blok_Hunian) + ')</p>' +
        '<p class="text-sm sm:text-base text-light-on-surface-variant">' + escapeHtml_(s.Keperluan) + '</p>' +
        '<p class="font-mono text-xs text-light-outline pt-1">Tgl: ' + escapeHtml_(s.Tanggal) + ' • WA: ' + escapeHtml_(s.No_WA) + '</p>' +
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
    container.innerHTML = '<div class="p-6 rounded-2xl bg-white border border-light-outline-variant/80 text-center text-base text-light-on-surface-variant">Belum ada laporan aduan warga.</div>';
    return;
  }

  container.innerHTML = APP_STATE.aduanList.map(function(a) {
    const st = String(a.Status || 'Baru').toLowerCase();
    const badgeCls = st === 'selesai' ? 'badge-selesai' : (st === 'ditindaklanjuti' ? 'badge-diproses' : 'badge-baru');
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 flex gap-3.5 justify-between items-start shadow-sm">' +
        '<div class="space-y-1.5 min-w-0 flex-1">' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<span class="font-mono font-bold text-sm text-light-primary">' + escapeHtml_(a.ID_Aduan) + '</span>' +
            '<span class="px-2.5 py-0.5 rounded-md bg-light-surface-container-low text-xs font-bold">' + escapeHtml_(a.Kategori) + '</span>' +
            '<span class="px-3 py-0.5 rounded-full text-xs font-bold ' + badgeCls + '">' + escapeHtml_(a.Status) + '</span>' +
          '</div>' +
          '<p class="text-base font-bold text-light-on-surface">' + escapeHtml_(a.Deskripsi) + '</p>' +
          '<p class="font-mono text-xs text-light-on-surface-variant">Pelapor: ' + escapeHtml_(a.Nama_Pelapor) + ' (Blok ' + escapeHtml_(a.Blok_Hunian) + ') • ' + escapeHtml_(a.Tanggal) + '</p>' +
        '</div>' +
        (a.Foto_URL
          ? '<img src="' + escapeAttr_(a.Foto_URL) + '" onclick="openImageViewer(\'' + escapeAttr_(a.Foto_URL) + '\', \'Bukti Aduan: ' + escapeAttr_(a.ID_Aduan) + '\')" alt="Bukti" class="cursor-pointer w-20 h-20 rounded-xl object-cover shrink-0 border border-light-outline-variant">'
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
 * DIREKTORI PENGURUS & UMKM WARGA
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
    grid.innerHTML = '<div class="col-span-full p-8 rounded-2xl bg-white border border-light-outline-variant/80 text-center text-base text-light-on-surface-variant">Data direktori tidak ditemukan.</div>';
    return;
  }

  grid.innerHTML = APP_STATE.direktoriItems.map(function(d) {
    const isUmkm = String(d.Tipe).toLowerCase() === 'umkm';
    const waDigits = cleanDigits_(d.No_WA);
    const waText = isUmkm
      ? 'Halo ' + d.Nama + ', saya warga RT62 ingin bertanya mengenai produk/jasa ' + d.Peran_Usaha + '.'
      : 'Assalamualaikum ' + d.Nama + ' (' + d.Peran_Usaha + ' RT62), mohon izin koordinasi.';

    return (
      '<div class="p-4 sm:p-5 rounded-2xl bg-white border border-light-outline-variant/80 flex flex-col justify-between gap-3.5 shadow-sm">' +
        '<div class="space-y-1.5">' +
          '<div class="flex items-center justify-between gap-2">' +
            '<span class="px-3 py-0.5 rounded-full text-xs font-bold ' + (isUmkm ? 'bg-amber-100 text-amber-900' : 'bg-light-primary/10 text-light-primary') + '">' +
              escapeHtml_(d.Tipe) +
            '</span>' +
            '<span class="font-mono text-sm font-bold text-light-on-surface-variant">Blok ' + escapeHtml_(d.Blok) + '</span>' +
          '</div>' +
          '<h3 class="font-headline font-bold text-xl text-light-on-surface leading-snug">' + escapeHtml_(d.Nama) + '</h3>' +
          '<p class="text-sm sm:text-base font-bold text-light-secondary">' + escapeHtml_(d.Peran_Usaha) + '</p>' +
          '<p class="text-sm text-light-on-surface-variant">' + escapeHtml_(d.Keterangan || '') + '</p>' +
        '</div>' +
        (waDigits
          ? '<a href="https://wa.me/' + waDigits + '?text=' + encodeURIComponent(waText) + '" target="_blank" rel="noopener" class="w-full py-3 px-4 rounded-full bg-light-secondary hover:opacity-95 text-white text-sm font-bold flex items-center justify-center gap-2 transition-all">' +
              '<span class="material-symbols-outlined text-[20px]">chat</span>' +
              '<span>Chat WhatsApp</span>' +
            '</a>'
          : '') +
      '</div>'
    );
  }).join('');
}

/**
 * ============================================================================
 * LOGIN ADMIN & PANEL CRUD LENGKAP PENGURUS
 * ============================================================================
 */
function handleAdminButtonClick() {
  if (APP_STATE.isAdmin) {
    if (APP_STATE.currentView === 'admin') {
      navigateTo('beranda');
    } else {
      navigateTo('admin');
    }
  } else {
    const passInput = document.getElementById('input-admin-password');
    const eyeIcon = document.getElementById('eye-login-pass');
    passInput.value = '';
    passInput.type = 'password';
    if (eyeIcon) eyeIcon.textContent = 'visibility';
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
  showToast('Anda telah keluar dari Mode Admin.', 'info');
  navigateTo('beranda');
}

function updateAdminUiState_() {
  const loggedIn = APP_STATE.isAdmin;
  const inAdminView = APP_STATE.currentView === 'admin';

  const sidebarAdminNav = document.getElementById('sidebar-admin-nav');
  if (sidebarAdminNav) {
    sidebarAdminNav.classList.toggle('hidden', !loggedIn);
    sidebarAdminNav.classList.toggle('flex', loggedIn);
  }

  const adminPill = document.getElementById('admin-active-pill');
  if (adminPill) {
    adminPill.classList.toggle('hidden', !loggedIn);
  }

  const desktopShortcut = document.getElementById('header-admin-shortcut');
  if (desktopShortcut) {
    desktopShortcut.classList.toggle('hidden', !loggedIn);
    desktopShortcut.classList.toggle('inline-flex', loggedIn);
  }

  if (loggedIn) {
    setText_('desktop-admin-icon', inAdminView ? 'home' : 'lock_open');
    setText_('desktop-admin-label', inAdminView ? 'Kembali ke Beranda' : 'Panel Admin Aktif');

    setText_('header-admin-shortcut-icon', inAdminView ? 'home' : 'admin_panel_settings');
    setText_('header-admin-shortcut-label', inAdminView ? 'Ke Beranda' : 'Kelola CRUD');

    setText_('mobile-admin-icon', inAdminView ? 'arrow_back' : 'admin_panel_settings');
    setText_('mobile-admin-label', inAdminView ? 'Beranda' : 'Panel');
  } else {
    setText_('desktop-admin-icon', 'lock');
    setText_('desktop-admin-label', 'Login Pengurus');
    setText_('mobile-admin-icon', 'lock');
    setText_('mobile-admin-label', 'Admin');
  }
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
      applyWhiteLabelSettings_();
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

/* --- ADMIN 1: WARGA, PILL COUNTER FILTER CEPAT, KETERANGAN & FAST TOGGLE (OPTIMISTIC UI) --- */
function updateAdminWargaCounts_() {
  const allWarga = APP_STATE.adminData.warga || [];
  const total = allWarga.length;
  let lunasCount = 0;

  allWarga.forEach(function(w) {
    if (String(w.Status_Iuran_Bulan_Ini || '').trim().toLowerCase() === 'lunas') {
      lunasCount++;
    }
  });
  const belumCount = total - lunasCount;

  setText_('count-warga-lunas', lunasCount);
  setText_('count-warga-belum', belumCount);
  setText_('adm-tab-warga-count', total);

  document.querySelectorAll('.count-warga-total').forEach(function(el) {
    el.textContent = total;
  });

  const activeFilter = APP_STATE.adminWargaFilterStatus;
  const pillLunas = document.getElementById('pill-filter-lunas');
  const pillBelum = document.getElementById('pill-filter-belum');
  const pillReset = document.getElementById('pill-filter-reset');

  if (pillLunas) {
    pillLunas.classList.toggle('ring-2', activeFilter === 'Lunas');
    pillLunas.classList.toggle('ring-emerald-700', activeFilter === 'Lunas');
    pillLunas.classList.toggle('shadow-md', activeFilter === 'Lunas');
    pillLunas.classList.toggle('opacity-50', activeFilter === 'Belum Lunas');
  }
  if (pillBelum) {
    pillBelum.classList.toggle('ring-2', activeFilter === 'Belum Lunas');
    pillBelum.classList.toggle('ring-red-700', activeFilter === 'Belum Lunas');
    pillBelum.classList.toggle('shadow-md', activeFilter === 'Belum Lunas');
    pillBelum.classList.toggle('opacity-50', activeFilter === 'Lunas');
  }
  if (pillReset) {
    pillReset.classList.toggle('hidden', activeFilter === 'SEMUA');
  }
}

function toggleAdminIuranFilter(statusFilter) {
  if (statusFilter === 'SEMUA' || APP_STATE.adminWargaFilterStatus === statusFilter) {
    APP_STATE.adminWargaFilterStatus = 'SEMUA';
  } else {
    APP_STATE.adminWargaFilterStatus = statusFilter;
  }
  renderAdminWargaTable();
}

function renderAdminWargaTable() {
  const tbody = document.getElementById('adm-warga-tbody');
  if (!tbody) return;

  updateAdminWargaCounts_();

  const q = (document.getElementById('adm-warga-search').value || '').trim().toLowerCase();
  const statusFilter = APP_STATE.adminWargaFilterStatus;

  const list = APP_STATE.adminData.warga.filter(function(w) {
    const isLunas = String(w.Status_Iuran_Bulan_Ini || '').trim().toLowerCase() === 'lunas';
    if (statusFilter === 'Lunas' && !isLunas) return false;
    if (statusFilter === 'Belum Lunas' && isLunas) return false;

    if (!q) return true;
    return (
      String(w.ID_Hunian || '').toLowerCase().indexOf(q) !== -1 ||
      String(w.NAMA || '').toLowerCase().indexOf(q) !== -1 ||
      String(w.No_Telp_WA || '').toLowerCase().indexOf(q) !== -1 ||
      String(w.Keterangan || '').toLowerCase().indexOf(q) !== -1
    );
  });

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="py-8 text-center text-sm text-light-on-surface-variant">Tidak ada data hunian sesuai filter saat ini.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(function(w) {
    const isLunas = String(w.Status_Iuran_Bulan_Ini || '').trim().toLowerCase() === 'lunas';
    const ketVal = String(w.Keterangan || '').trim();
    return (
      '<tr class="hover:bg-light-surface-container-low/70 align-top">' +
        '<td class="py-3 px-3 font-mono font-bold text-light-primary whitespace-nowrap">' + escapeHtml_(w.ID_Hunian) + '</td>' +
        '<td class="py-3 px-3 font-semibold">' + escapeHtml_(w.NAMA) + '</td>' +
        '<td class="py-3 px-3 font-mono text-light-on-surface-variant whitespace-nowrap">' + escapeHtml_(w.No_Telp_WA || '-') + '</td>' +
        '<td class="py-3 px-3 whitespace-nowrap">' + escapeHtml_(w.Status_Hunian) + '</td>' +
        '<td class="py-3 px-3 whitespace-nowrap">' +
          '<button type="button" onclick="toggleWargaIuran(\'' + escapeAttr_(w.ID_Hunian) + '\')" title="Klik untuk ubah status Lunas/Belum Lunas secara instan" class="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-transform active:scale-95 ' + (isLunas ? 'badge-lunas' : 'badge-belum') + '">' +
            escapeHtml_(w.Status_Iuran_Bulan_Ini) + ' ↻' +
          '</button>' +
        '</td>' +
        '<td class="py-2.5 px-3 min-w-[220px]">' +
          '<div class="flex flex-col gap-1">' +
            '<textarea rows="2" data-orig="' + escapeHtml_(ketVal) + '" onblur="saveWargaKeterangan(\'' + escapeAttr_(w.ID_Hunian) + '\', this)" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key===\'Enter\'){this.blur();}" placeholder="Contoh: Okt-Des / Bayar 3 bln..." class="w-full min-w-[200px] rounded-xl border-light-outline-variant bg-light-surface-container-low focus:bg-white text-xs sm:text-sm py-1.5 px-2.5 leading-snug resize-y focus:border-light-primary focus:ring-light-primary">' + escapeHtml_(ketVal) + '</textarea>' +
            '<span class="ket-save-status text-[11px] font-bold hidden"></span>' +
          '</div>' +
        '</td>' +
        '<td class="py-3 px-3 text-right space-x-1.5 whitespace-nowrap">' +
          '<button type="button" onclick="openWargaModal(\'' + escapeAttr_(w.ID_Hunian) + '\')" class="px-3 py-1.5 rounded-lg bg-light-surface-container-low hover:bg-light-primary hover:text-white text-xs font-bold">Edit</button>' +
          '<button type="button" onclick="deleteWargaItem(\'' + escapeAttr_(w.ID_Hunian) + '\')" class="px-3 py-1.5 rounded-lg bg-red-50 text-light-error hover:bg-light-error hover:text-white text-xs font-bold">Hapus</button>' +
        '</td>' +
      '</tr>'
    );
  }).join('');
}

async function toggleWargaIuran(idHunian) {
  const adminItem = APP_STATE.adminData.warga.find(function(w) { return w.ID_Hunian === idHunian; });
  if (!adminItem) return;

  const prevStatus = adminItem.Status_Iuran_Bulan_Ini;
  const nextStatus = String(prevStatus || '').trim().toLowerCase() === 'lunas' ? 'Belum Lunas' : 'Lunas';

  // 1. OPTIMISTIC UI: Langsung ubah tampilan & angka pill counter seketika (0 detik)
  adminItem.Status_Iuran_Bulan_Ini = nextStatus;

  const publicItem = APP_STATE.wargaIuranItems.find(function(w) { return w.ID_Hunian === idHunian; });
  if (publicItem) {
    publicItem.Status_Iuran_Bulan_Ini = nextStatus;
  }

  renderAdminWargaTable();
  renderWargaIuranTable_();

  // 2. Simpan ke Google Sheets di latar belakang
  try {
    const res = await apiPost({
      action: 'toggleIuran',
      adminPassword: APP_STATE.adminPassword,
      idHunian: idHunian,
      status: nextStatus
    });
    if (res && res.periode) {
      adminItem.Periode_Iuran = res.periode;
      if (publicItem) publicItem.Periode_Iuran = res.periode;
    }
    showToast(idHunian + ' → ' + nextStatus + ' (Tersimpan)', 'success');
  } catch (err) {
    // 3. Rollback otomatis jika internet/server gagal
    adminItem.Status_Iuran_Bulan_Ini = prevStatus;
    if (publicItem) {
      publicItem.Status_Iuran_Bulan_Ini = prevStatus;
    }
    renderAdminWargaTable();
    renderWargaIuranTable_();
    showToast('Gagal menyimpan status ' + idHunian + ': ' + err.message, 'error');
  }
}

async function saveWargaKeterangan(idHunian, textareaEl) {
  if (!textareaEl) return;
  const newVal = String(textareaEl.value || '').trim();
  const oldVal = String(textareaEl.getAttribute('data-orig') || '').trim();

  if (newVal === oldVal) return;

  const statusEl = textareaEl.parentElement ? textareaEl.parentElement.querySelector('.ket-save-status') : null;
  const adminItem = APP_STATE.adminData.warga.find(function(w) { return w.ID_Hunian === idHunian; });
  const publicItem = APP_STATE.wargaIuranItems.find(function(w) { return w.ID_Hunian === idHunian; });

  // Optimistic update lokal
  textareaEl.setAttribute('data-orig', newVal);
  if (adminItem) adminItem.Keterangan = newVal;
  if (publicItem) {
    publicItem.Keterangan = newVal;
    renderWargaIuranTable_();
  }

  if (statusEl) {
    statusEl.textContent = 'Menyimpan...';
    statusEl.className = 'ket-save-status text-[11px] font-bold text-amber-700';
  }

  try {
    await apiPost({
      action: 'updateKeteranganWarga',
      adminPassword: APP_STATE.adminPassword,
      idHunian: idHunian,
      keterangan: newVal
    });
    if (statusEl) {
      statusEl.textContent = '✓ Tersimpan';
      statusEl.className = 'ket-save-status text-[11px] font-bold text-light-secondary';
      setTimeout(function() {
        if (statusEl.textContent === '✓ Tersimpan') {
          statusEl.classList.add('hidden');
        }
      }, 2200);
    }
  } catch (err) {
    // Rollback jika gagal
    textareaEl.value = oldVal;
    textareaEl.setAttribute('data-orig', oldVal);
    if (adminItem) adminItem.Keterangan = oldVal;
    if (publicItem) {
      publicItem.Keterangan = oldVal;
      renderWargaIuranTable_();
    }
    if (statusEl) {
      statusEl.textContent = 'Gagal menyimpan';
      statusEl.className = 'ket-save-status text-[11px] font-bold text-light-error';
    }
    showToast('Gagal menyimpan keterangan ' + idHunian + ': ' + err.message, 'error');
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
  document.getElementById('crud-warga-keterangan').value = existing ? (existing.Keterangan || '') : '';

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
        Status_Iuran_Bulan_Ini: document.getElementById('crud-warga-iuran').value,
        Keterangan: document.getElementById('crud-warga-keterangan').value.trim()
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

/* --- ADMIN 2: MUTASI KAS & BUKTI NOTA --- */
function renderAdminKasList_() {
  const container = document.getElementById('adm-kas-list');
  if (!container) return;

  container.innerHTML = APP_STATE.adminData.kas.map(function(k) {
    const isMasuk = String(k.Jenis).toLowerCase() === 'masuk';
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm">' +
        '<div>' +
          '<p class="font-mono text-xs text-light-on-surface-variant">' + escapeHtml_(k.ID_Kas) + ' • ' + escapeHtml_(k.Tanggal) + ' • ' + escapeHtml_(k.Kategori) + '</p>' +
          '<p class="text-sm sm:text-base font-bold mt-0.5">' + escapeHtml_(k.Keterangan) + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-2.5">' +
          '<span class="font-mono font-bold text-sm sm:text-base ' + (isMasuk ? 'text-light-secondary' : 'text-light-error') + '">' +
            (isMasuk ? '+' : '-') + formatRupiah_(k.Nominal) +
          '</span>' +
          '<button type="button" onclick="openKasModal(\'' + escapeAttr_(k.ID_Kas) + '\')" class="px-3 py-1.5 rounded-lg bg-light-surface-container-low text-xs font-bold">Edit</button>' +
          '<button type="button" onclick="deleteAdminEntity(\'deleteKas\', \'' + escapeAttr_(k.ID_Kas) + '\')" class="px-3 py-1.5 rounded-lg bg-red-50 text-light-error text-xs font-bold">Hapus</button>' +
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

/* --- ADMIN 3: BERITA RT --- */
function renderAdminBeritaList_() {
  const container = document.getElementById('adm-berita-list');
  if (!container) return;

  container.innerHTML = APP_STATE.adminData.berita.map(function(b) {
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm">' +
        '<div>' +
          '<p class="font-mono text-xs text-light-on-surface-variant">' + escapeHtml_(b.ID_Berita) + ' • ' + escapeHtml_(b.Tanggal) + ' • ' + escapeHtml_(b.Kategori) + '</p>' +
          '<p class="text-sm sm:text-base font-bold mt-0.5">' + escapeHtml_(b.Judul) + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-2 shrink-0">' +
          '<button type="button" onclick="openBeritaModal(\'' + escapeAttr_(b.ID_Berita) + '\')" class="px-3 py-1.5 rounded-lg bg-light-surface-container-low text-xs font-bold">Edit</button>' +
          '<button type="button" onclick="deleteAdminEntity(\'deleteBerita\', \'' + escapeAttr_(b.ID_Berita) + '\')" class="px-3 py-1.5 rounded-lg bg-red-50 text-light-error text-xs font-bold">Hapus</button>' +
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

/* --- ADMIN 4: KELOLA STATUS SURAT & ADUAN --- */
function renderAdminLayananList_() {
  const suratBox = document.getElementById('adm-surat-list');
  const aduanBox = document.getElementById('adm-aduan-list');

  if (suratBox) {
    suratBox.innerHTML = APP_STATE.adminData.surat.map(function(s) {
      return (
        '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm">' +
          '<div>' +
            '<p class="font-mono text-xs text-light-primary font-bold">' + escapeHtml_(s.ID_Surat) + ' • Blok ' + escapeHtml_(s.Blok_Hunian) + ' • WA: ' + escapeHtml_(s.No_WA || '-') + '</p>' +
            '<p class="text-sm sm:text-base font-bold mt-0.5">' + escapeHtml_(s.Jenis_Surat) + ' — ' + escapeHtml_(s.Nama_Pemohon) + '</p>' +
            '<p class="text-sm text-light-on-surface-variant">' + escapeHtml_(s.Keperluan) + '</p>' +
          '</div>' +
          '<select onchange="updateTicketStatus(\'updateStatusSurat\', \'' + escapeAttr_(s.ID_Surat) + '\', this.value)" class="rounded-full border-light-outline-variant text-sm font-bold py-2 px-4">' +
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
        '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm">' +
          '<div>' +
            '<p class="font-mono text-xs text-light-primary font-bold">' + escapeHtml_(a.ID_Aduan) + ' • ' + escapeHtml_(a.Kategori) + ' • Blok ' + escapeHtml_(a.Blok_Hunian) + '</p>' +
            '<p class="text-sm sm:text-base font-bold mt-0.5">' + escapeHtml_(a.Nama_Pelapor) + ': ' + escapeHtml_(a.Deskripsi) + '</p>' +
          '</div>' +
          '<select onchange="updateTicketStatus(\'updateStatusAduan\', \'' + escapeAttr_(a.ID_Aduan) + '\', this.value)" class="rounded-full border-light-outline-variant text-sm font-bold py-2 px-4">' +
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

/* --- ADMIN 5: DIREKTORI PENGURUS & UMKM --- */
function renderAdminDirektoriList_() {
  const container = document.getElementById('adm-direktori-list');
  if (!container) return;

  container.innerHTML = APP_STATE.adminData.direktori.map(function(d) {
    return (
      '<div class="p-4 rounded-2xl bg-white border border-light-outline-variant/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shadow-sm">' +
        '<div>' +
          '<p class="font-mono text-xs text-light-on-surface-variant">' + escapeHtml_(d.Tipe) + ' • Blok ' + escapeHtml_(d.Blok) + ' • WA: ' + escapeHtml_(d.No_WA) + '</p>' +
          '<p class="text-sm sm:text-base font-bold mt-0.5">' + escapeHtml_(d.Nama) + ' — ' + escapeHtml_(d.Peran_Usaha) + '</p>' +
        '</div>' +
        '<div class="flex items-center gap-2 shrink-0">' +
          '<button type="button" onclick="openDirektoriModal(\'' + escapeAttr_(d.ID_Dir) + '\')" class="px-3 py-1.5 rounded-lg bg-light-surface-container-low text-xs font-bold">Edit</button>' +
          '<button type="button" onclick="deleteAdminEntity(\'deleteDirektori\', \'' + escapeAttr_(d.ID_Dir) + '\')" class="px-3 py-1.5 rounded-lg bg-red-50 text-light-error text-xs font-bold">Hapus</button>' +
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

/* --- ADMIN 6: PENGATURAN WHITE-LABEL, TEMA WARNA, RUNNING TEXT & KONTAK --- */
function populateAdminSettingsForm_() {
  const s = APP_STATE.settings;
  document.getElementById('set-nama-aplikasi').value = s.nama_aplikasi || '';
  document.getElementById('set-judul-wilayah').value = s.judul_wilayah || '';
  document.getElementById('set-tagline').value = s.tagline || '';
  document.getElementById('set-alamat').value = s.alamat_sekretariat || '';
  document.getElementById('set-no-darurat').value = s.no_darurat || '';
  document.getElementById('set-no-ketua').value = s.no_ketua_rt || '';
  document.getElementById('set-no-bendahara').value = s.no_bendahara || '628165455270';
  document.getElementById('set-no-satpam').value = s.no_satpam || '';
  document.getElementById('set-no-damkar').value = s.no_damkar || '113';
  document.getElementById('set-no-polsek').value = s.no_polsek || '0318961110';
  document.getElementById('set-no-puskesmas').value = s.no_puskesmas || '0318941051';

  const themeHex = normalizeHexColor_(s.warna_tema || '#0047C1');
  const colorPicker = document.getElementById('set-warna-tema');
  const colorHexText = document.getElementById('set-warna-tema-hex');
  if (colorPicker) colorPicker.value = themeHex;
  if (colorHexText) colorHexText.textContent = themeHex;
  highlightActiveThemeSwatch_(themeHex);

  const rtInput = document.getElementById('set-running-text');
  const rtCheck = document.getElementById('set-running-text-active');
  if (rtInput) rtInput.value = s.running_text || '';
  if (rtCheck) rtCheck.checked = String(s.running_text_active !== undefined ? s.running_text_active : 'true').toLowerCase() !== 'false';

  const newPassInput = document.getElementById('set-new-password');
  const eyeSetPass = document.getElementById('eye-set-pass');
  newPassInput.value = '';
  newPassInput.type = 'password';
  if (eyeSetPass) eyeSetPass.textContent = 'visibility';
}

async function submitSettingsForm(event) {
  event.preventDefault();
  const btn = document.getElementById('btn-save-settings');
  btn.disabled = true;

  try {
    const newPass = document.getElementById('set-new-password').value.trim();
    const warnaTema = normalizeHexColor_(document.getElementById('set-warna-tema').value);
    const runningText = document.getElementById('set-running-text').value.trim();
    const runningTextActive = document.getElementById('set-running-text-active').checked ? 'true' : 'false';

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
        no_bendahara: document.getElementById('set-no-bendahara').value.trim(),
        no_satpam: document.getElementById('set-no-satpam').value.trim(),
        no_damkar: document.getElementById('set-no-damkar').value.trim(),
        no_polsek: document.getElementById('set-no-polsek').value.trim(),
        no_puskesmas: document.getElementById('set-no-puskesmas').value.trim(),
        warna_tema: warnaTema,
        running_text: runningText,
        running_text_active: runningTextActive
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
    showToast('Pengaturan, Tema & Running Text berhasil diperbarui!', 'success');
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
      ? '<span class="text-sm text-light-on-surface-variant font-semibold">Menampilkan ' + total + ' data</span>'
      : '';
    return;
  }

  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.ceil(total / limit);
  const hasPrev = offset > 0;
  const hasNext = offset + limit < total;

  el.innerHTML =
    '<span class="text-sm text-light-on-surface-variant font-mono font-bold">Hal ' + currentPage + ' / ' + totalPages + ' (' + total + ')</span>' +
    '<div class="flex items-center gap-2">' +
      '<button type="button" ' + (!hasPrev ? 'disabled' : '') + ' id="' + containerId + '-prev" class="px-4 py-2 rounded-full bg-white border border-light-outline-variant text-sm font-bold disabled:opacity-40">← Prev</button>' +
      '<button type="button" ' + (!hasNext ? 'disabled' : '') + ' id="' + containerId + '-next" class="px-4 py-2 rounded-full bg-white border border-light-outline-variant text-sm font-bold disabled:opacity-40">Next →</button>' +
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
