/* ============================================================================
 * CTEC Wish Tree — wish-tree-app.js (Cloudflare D1 Edition · Performance build)
 * ----------------------------------------------------------------------------
 * Cây thông Giáng Sinh 3D tương tác đồng bộ qua Cloudflare Worker + D1:
 *  - Xoay 3D 360° (kéo / vuốt ngang + quán tính, phím ← →)
 *  - Chỉnh độ cao góc nhìn (kéo / vuốt dọc, phím ↑ ↓)
 *  - Thu phóng bề mặt ngoài cây (lăn con lăn chuột / chụm – kéo dãn 2 ngón tay)
 *  - Chạm / click lên tán lá để chọn vị trí treo ornament (tối đa 1.000, mỗi cái ≤ 500 ký tự)
 *  - Quyền sửa / gỡ: máy đã đăng (cookie `ctec_wt_device`) hoặc ADMIN_TOKEN
 * ========================================================================== */
(() => {
  'use strict';

  /* --------------------------------------------------------------------------
   * 0. TƯƠNG THÍCH CTEC CORE
   * ------------------------------------------------------------------------ */
  const CTEC = window.CTEC || (() => {
    const API_BASE_URL = 'https://nameless-mud-298a.minhlesynhat.workers.dev';
    const DEPTS = [
      { value: 'EXCUTIVE BOARD', vi: 'Ban Chủ nhiệm', en: 'Executive Board', color: '#6366f1' },
      { value: 'DESIGN', vi: 'Ban Thiết kế', en: 'Design', color: '#ef4444' },
      { value: 'CONTENT', vi: 'Ban Nội dung', en: 'Content', color: '#f59e0b' },
      { value: 'PUBLIC RELATIONS', vi: 'Ban Truyền thông', en: 'Public Relations', color: '#0ea5e9' },
      { value: 'EVENT & EXTERNAL RELATIONS', vi: 'Ban Đối ngoại', en: 'Event & External Relations', color: '#ec4899' },
      { value: 'HUMAN RESOURCES', vi: 'Ban Nhân sự', en: 'Human Resources', color: '#10b981' }
    ];
    const escapeHtml = (s) =>
      String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const normText = (s) =>
      String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
    const getSavedLang = () => (document.documentElement.lang === 'en' ? 'en' : 'vi');
    const getDeptLabel = (key, lang = getSavedLang()) => {
      const f = DEPTS.find((d) => d.value === key);
      return f ? (lang === 'en' ? f.en : f.vi) : String(key ?? '');
    };
    const renderDeptBadge = (key, text) =>
      `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700">${escapeHtml(text || getDeptLabel(key))}</span>`;
    async function fetchWorkerJson(endpoint) {
      const sep = endpoint.includes('?') ? '&' : '?';
      const res = await fetch(`${API_BASE_URL}${endpoint}${sep}_t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      return data;
    }
    async function adminWorkerJson(endpoint, options = {}) {
      const token = window.prompt('Nhập ADMIN_TOKEN:', '') || '';
      const res = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: options.method || 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: options.body ? JSON.stringify(options.body) : undefined
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      return data;
    }
    return { API_BASE_URL, DEPARTMENTS: DEPTS, escapeHtml, normText, getSavedLang, getDeptLabel, renderDeptBadge, fetchWorkerJson, adminWorkerJson };
  })();

  /* --------------------------------------------------------------------------
   * 1. HẰNG SỐ & ĐA NGÔN NGỮ (VI / EN)
   * ------------------------------------------------------------------------ */
  const MAX_WISH_CHARS = 500;
  const MAX_ORNAMENTS = 1000;
  const CACHE_KEY = 'ctec_wish_tree_d1_cache_v1';
  const ETAG_KEY = 'ctec_wish_tree_d1_etag_v1';
  const EDIT_TOKENS_KEY = 'ctec_wish_tree_edit_tokens_v1';
  const DEVICE_COOKIE = 'ctec_wt_device';
  const DEVICE_LS_KEY = 'ctec_wt_device_v1';
  const QUALITY_LS_KEY = 'ctec_wt_quality';
  const POLL_MIN_MS = 20000;
  const POLL_MAX_MS = 90000;
  const PAGE_SIZE = 24;
  const TWO_PI = Math.PI * 2;
  const MIN_ZOOM = 0.75;
  const AUTO_ROTATE_MAX_FPS = 24; // tự xoay chậm (≤ ~1px/khung) nên không cần 30fps

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const normalizeAngle = (a) => ((a % TWO_PI) + TWO_PI) % TWO_PI;

  const ORNAMENT_STYLES = [
    { id: 'ruby',    vi: 'Châu Đỏ',     en: 'Ruby Bauble',  primary: '#dc2626', highlight: '#fca5a5', shadow: '#7f1d1d', icon: 'fa-circle',   shape: 'bauble' },
    { id: 'gold',    vi: 'Châu Vàng',   en: 'Gold Bauble',  primary: '#eab308', highlight: '#fef08a', shadow: '#854d0e', icon: 'fa-sun',      shape: 'bauble' },
    { id: 'emerald', vi: 'Châu Ngọc',   en: 'Emerald Orb',  primary: '#059669', highlight: '#6ee7b7', shadow: '#064e3b', icon: 'fa-gem',      shape: 'bauble' },
    { id: 'bell',    vi: 'Chuông Vàng', en: 'Golden Bell',  primary: '#f59e0b', highlight: '#fde68a', shadow: '#92400e', icon: 'fa-bell',     shape: 'bell' },
    { id: 'star',    vi: 'Sao Pha Lê',  en: 'Crystal Star', primary: '#38bdf8', highlight: '#e0f2fe', shadow: '#0369a1', icon: 'fa-star',     shape: 'star' },
    { id: 'gift',    vi: 'Hộp Quà Nhỏ', en: 'Mini Gift',    primary: '#db2777', highlight: '#fbcfe8', shadow: '#831843', icon: 'fa-gift',     shape: 'gift' }
  ];

  const I18N = {
    vi: {
      pageTitle: 'Cây Thông Lời Chúc - Chau Thanh High School English Club (CTEC)',
      backTitle: 'Quay lại Workshop CTEC',
      homeTitle: 'Về Workshop CTEC',
      brandTitle: 'CTEC Wish Tree',
      heroBadge: 'Booth 01 · Không gian Tương tác Lễ Hội',
      heroTitle: 'Cây Thông Lời Chúc CTEC',
      heroDesc: 'Kéo hoặc vuốt ngang để xoay cây thông 3D 360°, kéo hoặc vuốt dọc để di chuyển góc nhìn lên cao hoặc xuống thấp, lăn con lăn hoặc chụm – kéo dãn để phóng to bề mặt cây, và chạm lên tán lá để treo lời chúc của bạn.',
      btnRefresh: 'Làm mới',
      btnGuides: 'Gợi ý vị trí treo',
      btnAddOrnament: 'Treo lời chúc mới',
      hintDrag: 'Kéo / vuốt ngang · phím ← → để xoay 360°',
      hintHeight: 'Kéo / vuốt dọc · phím ↑ ↓ để lên cao · xuống thấp',
      hintZoom: 'Con lăn / chụm – kéo dãn để zoom bề mặt cây',
      hintClick: 'Bấm lên tán thông để chọn vị trí treo ornament',
      hintShort: 'Vuốt xoay · Chụm zoom · Chạm tán cây để treo',
      viewAutoRotate: 'Tự xoay cây thông',
      viewAutoRotateOn: 'Tự xoay: Bật',
      viewAutoRotateOff: 'Tự xoay: Tắt',
      viewReset: 'Đặt lại góc nhìn',
      dirTitle: 'Danh sách Lời chúc trên Cây',
      dirSubtitle: 'Bấm vào một thẻ lời chúc để xoay cây thông tới đúng vị trí ornament đó.',
      searchPlaceholder: 'Tìm theo tên người gửi hoặc nội dung lời chúc...',
      filterAllDepts: 'Tất cả các ban & khách mời',
      guestDept: 'Khách mời / Cựu thành viên',
      emptyTitle: 'Chưa có lời chúc phù hợp',
      emptyDesc: 'Hãy bấm trực tiếp lên tán cây thông phía trên để treo ornament đầu tiên!',
      modalComposeTitle: 'Treo Ornament Lời Chúc',
      modalEditTitle: 'Chỉnh sửa Lời Chúc',
      labelStyle: 'Chọn mẫu ornament trang trí',
      postingAs: 'Người gửi:',
      btnLoginAtSetting: 'Đăng nhập Google tại Cài đặt',
      loginInvite: 'Đăng nhập để treo lời chúc. Tên gửi sẽ là @username của bạn.',
      loginUnknown: 'Chưa kiểm tra được phiên đăng nhập. Hãy kiểm tra mạng hoặc đăng nhập lại.',
      loginTitle: 'Đăng nhập để viết điều ước',
      labelDept: 'Ban / Nhóm',
      labelWish: 'Nội dung lời chúc',
      wishPlaceholder: 'Viết lời chúc Giáng Sinh & Năm Mới gửi tới CTEC (tối đa 500 ký tự)...',
      btnCancel: 'Hủy',
      btnHangOrnament: 'Treo lên cây',
      btnSaveChanges: 'Lưu thay đổi',
      btnSaving: 'Đang lưu lên D1...',
      btnEdit: 'Sửa',
      btnRemove: 'Gỡ xuống',
      anonymous: 'Thành viên ẩn danh',
      countFmt: '{n} / 1.000 ornaments',
      tierTop: 'Tầng đỉnh',
      tierMid: 'Tầng giữa',
      tierLow: 'Tầng thấp',
      posFmt: 'Vị trí: {tier} • {deg}°',
      statusSyncing: 'Đang đồng bộ D1...',
      statusOnline: 'D1 Online',
      statusOffline: 'Đang dùng bản lưu đệm',
      errEmptyWish: 'Vui lòng nhập nội dung lời chúc trước khi treo lên cây.',
      errTooLong: 'Nội dung lời chúc không được vượt quá 500 ký tự.',
      errMaxReached: 'Cây thông đã đạt giới hạn tối đa 1.000 ornaments!',
      toastSynced: 'Đã cập nhật dữ liệu mới nhất từ D1.',
      toastAdded: 'Đã treo ornament lời chúc lên cây thông D1!',
      toastUpdated: 'Đã cập nhật nội dung lời chúc trên D1.',
      toastRemoved: 'Đã gỡ ornament khỏi cây thông.',
      confirmRemoveOne: 'Gỡ ornament lời chúc này khỏi cây thông?',
      footerText: 'Cây Thông Lời Chúc CTEC | Chau Thanh High School English Club',
      ownerBadge: 'Của bạn',
      ownerHint: 'Lời chúc do máy này đăng — bạn có thể sửa / gỡ.',
      lockedHint: 'Lời chúc do máy khác đăng — cần mã quản trị để sửa / gỡ.',
      btnLoadMore: 'Xem thêm ({n} lời chúc còn lại)'
    },
    en: {
      pageTitle: 'Christmas Wish Tree - Chau Thanh High School English Club (CTEC)',
      backTitle: 'Back to CTEC Workshop',
      homeTitle: 'Back to CTEC Workshop',
      brandTitle: 'CTEC Wish Tree',
      heroBadge: 'Booth 01 · Interactive Festive Space',
      heroTitle: 'CTEC Christmas Wish Tree',
      heroDesc: 'Drag or swipe horizontally to rotate the 3D tree 360°, drag or swipe vertically to pan up or down, scroll or pinch to zoom along the outer surface, and click on the branches to hang your wish.',
      btnRefresh: 'Refresh',
      btnGuides: 'Suggested spots',
      btnAddOrnament: 'Hang new wish',
      hintDrag: 'Drag / swipe horizontally · ← → keys to rotate 360°',
      hintHeight: 'Drag / swipe vertically · ↑ ↓ keys to pan up · down',
      hintZoom: 'Scroll / pinch to zoom outer surface',
      hintClick: 'Click anywhere on the foliage to place an ornament',
      hintShort: 'Swipe to rotate · Pinch to zoom · Tap the tree to hang',
      viewAutoRotate: 'Auto-rotate the tree',
      viewAutoRotateOn: 'Auto-rotate: On',
      viewAutoRotateOff: 'Auto-rotate: Off',
      viewReset: 'Reset view',
      dirTitle: 'Wishes Hanging on the Tree',
      dirSubtitle: 'Click any wish card to rotate the 3D tree directly to that ornament.',
      searchPlaceholder: 'Search by sender name or wish message...',
      filterAllDepts: 'All departments & guests',
      guestDept: 'Guest / Alumni',
      emptyTitle: 'No matching wishes found',
      emptyDesc: 'Click directly on the Christmas tree above to hang the first ornament!',
      modalComposeTitle: 'Hang a Wish Ornament',
      modalEditTitle: 'Edit Wish Ornament',
      labelStyle: 'Choose ornament style',
      postingAs: 'Posting as',
      btnLoginAtSetting: 'Sign in with Google in Settings',
      loginInvite: 'Sign in to hang a wish. It will be posted under your @username.',
      loginUnknown: 'Could not check your session. Check your connection or sign in again.',
      loginTitle: 'Sign in to write a wish',
      labelDept: 'Department / Group',
      labelWish: 'Wish message',
      wishPlaceholder: 'Write your Christmas & New Year wish for CTEC (max 500 characters)...',
      btnCancel: 'Cancel',
      btnHangOrnament: 'Hang on tree',
      btnSaveChanges: 'Save changes',
      btnSaving: 'Saving to D1...',
      btnEdit: 'Edit',
      btnRemove: 'Remove',
      anonymous: 'Anonymous Member',
      countFmt: '{n} / 1,000 ornaments',
      tierTop: 'Upper tier',
      tierMid: 'Middle tier',
      tierLow: 'Lower tier',
      posFmt: 'Spot: {tier} • {deg}°',
      statusSyncing: 'Syncing D1...',
      statusOnline: 'D1 Online',
      statusOffline: 'Cached offline',
      errEmptyWish: 'Please enter a wish message before hanging the ornament.',
      errTooLong: 'Wish text cannot exceed 500 characters.',
      errMaxReached: 'The tree has reached its maximum capacity of 1,000 ornaments!',
      toastSynced: 'Synced latest wishes from Cloudflare D1.',
      toastAdded: 'Your wish ornament is now live on the D1 tree!',
      toastUpdated: 'Wish ornament updated on D1.',
      toastRemoved: 'Ornament removed from the tree.',
      confirmRemoveOne: 'Remove this wish ornament from the tree?',
      footerText: 'CTEC Christmas Wish Tree | Chau Thanh High School English Club',
      ownerBadge: 'Yours',
      ownerHint: 'Posted from this device — you can edit / remove it.',
      lockedHint: 'Posted from another device — admin token required to edit / remove.',
      btnLoadMore: 'Show more ({n} wishes left)'
    }
  };

  let lang = CTEC.getSavedLang();
  const t = (key, vars = {}) => {
    const str = (I18N[lang] && I18N[lang][key]) || I18N.vi[key] || key;
    return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  };

  /* --------------------------------------------------------------------------
   * 2. DỮ LIỆU: MÃ THIẾT BỊ (COOKIE) · ĐỒNG BỘ D1 (ETag) · BỘ NHỚ ĐỆM
   * ------------------------------------------------------------------------ */
  let ornaments = [];
  let selectedStyleId = 'ruby';
  let pendingSpot = { y: 0.52, theta: 0 };
  let activeOrnamentId = null;
  let hoveredOrnamentId = null;
  let showSpotGuides = false;
  let isSyncing = false;
  let lastEtag = '';
  let lastSyncAt = 0;
  let mineIds = new Set();
  const searchIndex = new Map();

  const STYLE_INDEX = {};
  ORNAMENT_STYLES.forEach((s, i) => { STYLE_INDEX[s.id] = i; });

  // Tên người gửi: bỏ hẳn nếu chứa địa chỉ email (không để lộ Gmail)
  function cleanSender(raw) {
    const name = String(raw || '').trim();
    return /[^\s@]+@[^\s@]+\.[^\s@]+/.test(name) ? '' : name.slice(0, 60);
  }

  // Tên dạng username thì thêm "@"; tên gõ tay của lời chúc cũ giữ nguyên
  function senderLabel(sender) {
    if (!sender) return t('anonymous');
    return /^[a-z0-9_.]{3,20}$/.test(sender) ? `@${sender}` : sender;
  }

  function normalizeOrnamentList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item.text === 'string' && item.text.trim())
      .slice(0, MAX_ORNAMENTS)
      .map((item, idx) => ({
        id: String(item.id || `orn-${Date.now()}-${idx}`),
        sender: cleanSender(item.sender),
        dept: String(item.dept || 'GUEST'),
        style: STYLE_INDEX[item.style] !== undefined ? item.style : 'ruby',
        y: clamp(Number(item.y) || 0.5, 0.06, 0.94),
        theta: normalizeAngle(Number(item.theta) || 0),
        text: String(item.text).trim().slice(0, MAX_WISH_CHARS),
        createdAt: Number(item.createdAt || item.created_at) || Date.now()
      }));
  }

  const DEVICE_ID_RE = /^[a-f0-9]{32}$/;

  function readCookie(name) {
    try {
      const target = `${name}=`;
      const parts = document.cookie ? document.cookie.split('; ') : [];
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].indexOf(target) === 0) return decodeURIComponent(parts[i].slice(target.length));
      }
    } catch (_) { /* bỏ qua */ }
    return '';
  }

  function writeCookie(name, value, maxAgeSec) {
    try {
      const secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAgeSec}; path=/; SameSite=Lax${secure}`;
    } catch (_) { /* bỏ qua */ }
  }

  function generateDeviceId() {
    const bytes = new Uint8Array(16);
    try {
      window.crypto.getRandomValues(bytes);
    } catch (_) {
      for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let out = '';
    for (let i = 0; i < 16; i++) out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return out;
  }

  function initDeviceId() {
    let id = readCookie(DEVICE_COOKIE).toLowerCase();
    if (!DEVICE_ID_RE.test(id)) {
      try { id = (localStorage.getItem(DEVICE_LS_KEY) || '').toLowerCase(); } catch (_) { id = ''; }
    }
    if (!DEVICE_ID_RE.test(id)) id = generateDeviceId();
    writeCookie(DEVICE_COOKIE, id, 60 * 60 * 24 * 390);
    try { localStorage.setItem(DEVICE_LS_KEY, id); } catch (_) { /* bỏ qua */ }
    return id;
  }

  const deviceId = initDeviceId();

  function readLegacyTokens() {
    try {
      const raw = localStorage.getItem(EDIT_TOKENS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  let legacyTokens = readLegacyTokens();

  function removeLegacyToken(id) {
    if (!legacyTokens[id]) return;
    delete legacyTokens[id];
    try { localStorage.setItem(EDIT_TOKENS_KEY, JSON.stringify(legacyTokens)); } catch (_) { /* bỏ qua */ }
  }

  const isMine = (id) => mineIds.has(id) || Object.prototype.hasOwnProperty.call(legacyTokens, id);

  function readCachedOrnaments() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? normalizeOrnamentList(JSON.parse(raw)) : [];
    } catch (_) {
      return [];
    }
  }

  // ETag đã lưu cùng bản đệm → lần mở trang sau gửi If-None-Match ngay, server trả 304 (không tải lại ~hàng trăm KB JSON)
  function readCachedEtag() {
    try { return localStorage.getItem(ETAG_KEY) || ''; } catch (_) { return ''; }
  }

  let cacheTimer = 0;
  function scheduleCacheWrite() {
    clearTimeout(cacheTimer);
    cacheTimer = setTimeout(() => {
      const run = () => {
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify(ornaments));
          if (lastEtag) localStorage.setItem(ETAG_KEY, lastEtag);
          else localStorage.removeItem(ETAG_KEY);
        } catch (_) { /* bỏ qua */ }
      };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(run, { timeout: 4000 });
      else run();
    }, 1500);
  }

  function setSyncIndicator(state) {
    const dot = document.getElementById('syncStatusDot');
    const label = document.getElementById('syncStatusText');
    const icon = document.getElementById('refreshTreeIcon');
    if (!dot || !label) return;

    if (state === 'syncing') {
      dot.className = 'inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse';
      label.className = 'text-[11px] font-medium text-amber-600';
      label.textContent = t('statusSyncing');
      if (icon) icon.classList.add('fa-spin');
    } else if (state === 'online') {
      dot.className = 'inline-block w-2 h-2 rounded-full bg-emerald-500';
      label.className = 'text-[11px] font-medium text-emerald-600';
      label.textContent = t('statusOnline');
      if (icon) icon.classList.remove('fa-spin');
    } else {
      dot.className = 'inline-block w-2 h-2 rounded-full bg-slate-400';
      label.className = 'text-[11px] font-medium text-slate-500';
      label.textContent = t('statusOffline');
      if (icon) icon.classList.remove('fa-spin');
    }
  }

  // Chỉ mục tìm kiếm dựng lười: normalize() hàng nghìn chuỗi tốn vài chục ms, chỉ làm khi người dùng thật sự gõ tìm kiếm
  let searchIndexDirty = true;
  function ensureSearchIndex() {
    if (!searchIndexDirty) return;
    searchIndex.clear();
    for (let i = 0; i < ornaments.length; i++) {
      const o = ornaments[i];
      searchIndex.set(o.id, CTEC.normText(`@${o.sender} ${o.text}`));
    }
    searchIndexDirty = false;
  }

  function sameOrnaments(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      const x = a[i], y = b[i];
      if (x.id !== y.id || x.text !== y.text || x.sender !== y.sender || x.dept !== y.dept ||
          x.style !== y.style || x.y !== y.y || x.theta !== y.theta) return false;
    }
    return true;
  }

  // Sau khi chính máy này thêm / sửa / gỡ: ETag đã lưu không còn khớp trạng thái server
  function markLocalChange() {
    lastEtag = '';
  }

  function setOrnaments(list) {
    ornaments = list;
    searchIndexDirty = true;
    tooltipKey = '';
    syncOrnamentBuffers();
    invalidateBody();
    renderWishList({ resetLimit: false });
  }

  async function fetchTreeFromWorker(fresh) {
    let res = null;

    // Lần đồng bộ đầu tiên: dùng request đã được <head> phát đi sớm (xem index.html) thay vì chờ JS chạy rồi mới gọi
    const early = window.__wtPrefetch;
    window.__wtPrefetch = null;
    if (early && !fresh) {
      try { res = await early; } catch (_) { res = null; }
    }

    if (!res) {
      const headers = {};
      if (lastEtag && ornaments.length) headers['If-None-Match'] = lastEtag;
      const url = `${CTEC.API_BASE_URL}/api/wish-tree${fresh ? `?fresh=${Date.now()}` : ''}`;
      res = await fetch(url, { headers, cache: 'no-store' });
    }
    if (res.status === 304 && !ornaments.length) {
      // Bản đệm cục bộ hỏng / trống nhưng vẫn gửi ETag → tải lại đầy đủ
      res = await fetch(`${CTEC.API_BASE_URL}/api/wish-tree`, { cache: 'no-store' });
    }
    if (res.status === 304) return null;
    let data = null;
    try { data = await res.json(); } catch (_) { /* bỏ qua */ }
    if (!res.ok || !data || !data.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
    const etag = res.headers.get('ETag');
    if (etag) lastEtag = etag;
    return data;
  }

  async function syncFromD1({ manual = false, fresh = manual } = {}) {
    if (isSyncing) return false;
    isSyncing = true;
    setSyncIndicator('syncing');
    let changed = false;

    try {
      const data = await fetchTreeFromWorker(fresh);
      if (data) {
        const next = normalizeOrnamentList(data.ornaments);
        // Dữ liệu y hệt bản đang hiển thị (vd. vừa nạp từ bản đệm): bỏ qua dựng lại danh sách / bộ đệm 3D
        if (!sameOrnaments(next, ornaments)) {
          setOrnaments(next);
          changed = true;
        }
        scheduleCacheWrite();
      }
      lastSyncAt = Date.now();
      setSyncIndicator('online');
      if (manual) showToast(t('toastSynced'));
    } catch (_) {
      if (!ornaments.length) setOrnaments(readCachedOrnaments());
      setSyncIndicator('offline');
    } finally {
      isSyncing = false;
    }
    return changed;
  }

  async function loadMineIds() {
    try {
      const res = await fetch(`${CTEC.API_BASE_URL}/api/wish-tree/mine`, {
        headers: { 'X-Device-Id': deviceId },
        cache: 'no-store'
      });
      const data = await res.json();
      if (res.ok && data && data.ok && Array.isArray(data.ids)) {
        const before = mineIds.size;
        data.ids.forEach((id) => mineIds.add(id));
        if (mineIds.size !== before) {
          renderWishList({ resetLimit: false });
          refreshViewOwnership();
        }
      }
    } catch (_) { /* offline: giữ nguyên */ }
  }

  async function createOrnamentOnD1(payload) {
    const res = await fetch(`${CTEC.API_BASE_URL}/api/wish-tree`, {
      method: 'POST',
      credentials: 'include', // Worker lấy tên người gửi từ phiên đăng nhập
      headers: { 'Content-Type': 'application/json', 'X-Device-Id': deviceId },
      body: JSON.stringify(payload),
      cache: 'no-store'
    });
    let data = null;
    try { data = await res.json(); } catch (_) { /* bỏ qua */ }
    if (!res.ok || !data || !data.ok) {
      const err = new Error((data && data.error) || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    if (data.ornament && data.ornament.id) mineIds.add(data.ornament.id);
    return normalizeOrnamentList([data.ornament])[0];
  }

  async function mutateOrnamentOnD1(id, method, body) {
    const path = `/api/wish-tree/${encodeURIComponent(id)}`;

    if (isMine(id)) {
      const headers = { 'X-Device-Id': deviceId };
      if (legacyTokens[id]) headers['X-Edit-Token'] = legacyTokens[id];
      if (body !== undefined) headers['Content-Type'] = 'application/json';

      const res = await fetch(`${CTEC.API_BASE_URL}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: 'no-store'
      });
      let data = null;
      try { data = await res.json(); } catch (_) { /* bỏ qua */ }
      if (res.ok && data && data.ok) {
        mineIds.add(id);
        return data;
      }
      if (res.status !== 401) throw new Error((data && data.error) || `HTTP ${res.status}`);
      mineIds.delete(id);
      removeLegacyToken(id);
    }

    return CTEC.adminWorkerJson(path, { method, body });
  }

  async function ensureCanModify(id) {
    if (isMine(id)) return true;
    try {
      if (typeof CTEC.getAdminToken === 'function' && CTEC.getAdminToken()) return true;
      await CTEC.adminWorkerJson('/api/admin/verify', { method: 'GET' });
      return true;
    } catch (err) {
      showToast((err && err.message) || t('lockedHint'));
      return false;
    }
  }

  /* --------------------------------------------------------------------------
   * 3. TOÁN HỌC 3D & HÌNH HỌC CÂY THÔNG GIÁNG SINH (NHIỀU TẦNG CÀNH RỦ)
   * ------------------------------------------------------------------------ */
  const TREE_TIERS = 8;          // số tầng cành
  const TREE_BASE_Y = 0.04;      // cao độ mép dưới của tầng thấp nhất
  const TREE_APEX_Y = 1.0;       // cao độ ngọn cây
  const TREE_BASE_R = 0.56;      // bán kính mép tầng thấp nhất (độ bè của cây)
  const TREE_HEM_INSET = 0.42;   // tầng thu vào bao nhiêu % bán kính khi đi từ mép dưới lên mép trên
  const STAND_TOP_Y = 0.035;     // cao độ đỉnh gốc cây
  const STAND_BOT_Y = -0.14;     // cao độ đáy gốc cây

  const TIER_Y = Array.from({ length: TREE_TIERS + 1 }, (_, k) =>
    TREE_BASE_Y + (TREE_APEX_Y - TREE_BASE_Y) * (1 - Math.pow(1 - k / TREE_TIERS, 1.18))
  );

  const treeCone = (y) => {
    const f = clamp((y - TREE_BASE_Y) / (TREE_APEX_Y - TREE_BASE_Y), 0, 1);
    return TREE_BASE_R * Math.pow(1 - f, 0.92) + 0.008;
  };

  function tierIndexAt(y) {
    for (let k = TREE_TIERS - 1; k > 0; k--) if (y >= TIER_Y[k]) return k;
    return 0;
  }

  function getTreeRadiusAt(y) {
    const k = tierIndexAt(y);
    const y0 = TIER_Y[k];
    const u = clamp((y - y0) / (TIER_Y[k + 1] - y0), 0, 1);
    const inset = k === TREE_TIERS - 1 ? 0.95 : TREE_HEM_INSET;
    return Math.max(0.02, treeCone(y0) * (1 - inset * Math.pow(u, 1.1)));
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildFrond(theta, tipR, tipY, rootY, halfW, rand, sortBias) {
    const SAMPLES = 8;
    const T0 = 0.3;
    const rootR = 0.03;
    const ctrlR = tipR * 0.84;
    const ctrlY = tipY + (rootY - tipY) * 0.8;
    const sway = (rand() - 0.5) * 0.14;

    const C = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const s = i / SAMPLES;
      const t = T0 + (1 - T0) * s;
      const q = 1 - t;
      const r = q * q * rootR + 2 * q * t * ctrlR + t * t * tipR;
      const y = q * q * rootY + 2 * q * t * ctrlY + t * t * tipY;
      const a = theta + sway * s;
      C.push({
        x: Math.sin(a) * r, y, z: Math.cos(a) * r,
        rx: Math.sin(a), rz: Math.cos(a),
        tx: Math.cos(a), tz: -Math.sin(a),
        w: halfW * (0.4 + 0.6 * s)
      });
    }

    const poly = [];
    for (const c of C) poly.push(c.x + c.tx * c.w, c.y, c.z + c.tz * c.w);
    const last = C[SAMPLES];
    poly.push(last.x + last.rx * 0.022, last.y - 0.014, last.z + last.rz * 0.022);
    for (let i = SAMPLES; i >= 0; i--) {
      const c = C[i];
      poly.push(c.x - c.tx * c.w, c.y, c.z - c.tz * c.w);
    }

    const needles = [];
    for (let i = 2; i <= SAMPLES; i++) {
      const c = C[i];
      for (const side of [-1, 1]) {
        const len = 0.03 + rand() * 0.026;
        const sw = 0.5 + rand() * 0.45;
        const fw = 0.45 + rand() * 0.4;
        const sx = c.x + c.tx * side * c.w * (0.15 + rand() * 0.45);
        const sz = c.z + c.tz * side * c.w * (0.15 + rand() * 0.45);
        needles.push(
          sx, c.y, sz,
          sx + (c.tx * side * sw + c.rx * fw) * len,
          c.y - len * (0.3 + rand() * 0.35),
          sz + (c.tz * side * sw + c.rz * fw) * len
        );
      }
    }
    for (const ang of [-0.75, 0, 0.75]) {
      const len = 0.05;
      needles.push(
        last.x, last.y, last.z,
        last.x + (last.rx * Math.cos(ang) + last.tx * Math.sin(ang)) * len,
        last.y - len * 0.5,
        last.z + (last.rz * Math.cos(ang) + last.tz * Math.sin(ang)) * len
      );
    }

    const mid = C[Math.floor(SAMPLES * 0.55)];
    const roll = rand();
    const frond = {
      theta,
      sortBias,
      tone: roll < 0.22 ? -1 : roll > 0.78 ? 1 : 0,
      mx: mid.x, my: mid.y, mz: mid.z,
      poly: new Float32Array(poly),
      needles: new Float32Array(needles),
      item: { kind: 'frond', rz: 0, src: null }
    };
    frond.item.src = frond;
    return frond;
  }

  function buildTreeGeometry() {
    const rand = mulberry32(20261201);
    const fronds = [];
    const guideSpots = [];

    for (let k = 0; k < TREE_TIERS; k++) {
      const y0 = TIER_Y[k];
      const span = TIER_Y[k + 1] - y0;
      const R = treeCone(y0);
      const count = clamp(Math.round((TWO_PI * R) / 0.082), 5, 40);

      for (let layer = 0; layer < 2; layer++) {
        const rScale = layer === 0 ? 1 : 0.88;
        const yTip = y0 + (layer === 0 ? 0 : span * 0.32);
        for (let i = 0; i < count; i++) {
          const theta = ((i + (layer ? 0.5 : 0)) / count) * TWO_PI + k * 0.7 + (rand() - 0.5) * 0.12;
          const tipR = R * rScale * (0.94 + rand() * 0.1);
          const tipY = yTip + (rand() - 0.5) * 0.012;
          const rootY = Math.min(tipY + span * 1.65, TREE_APEX_Y - 0.01);
          const halfW = clamp(0.74 * (TWO_PI * tipR) / count, 0.018, 0.075);
          const frond = buildFrond(theta, tipR, tipY, rootY, halfW, rand, k * 0.06 - (layer ? 0.02 : 0));
          frond.layer = layer;
          fronds.push(frond);
        }
      }

      const spots = Math.max(3, Math.round(count / 3));
      for (let i = 0; i < spots; i++) {
        guideSpots.push({
          y: clamp(y0 + span * 0.42, 0.08, 0.92),
          theta: normalizeAngle((i / spots) * TWO_PI + k * 0.7 + 0.2)
        });
      }
    }

    const garland = [];
    const strands = [
      { count: 170, turns: 4.6, phase: 0, kind: 'bead', color: '#f5c542', hi: '#fff3b0', size: 2.9, rScale: 0.95, cluster: 1 },
      { count: 120, turns: 4.6, phase: Math.PI * 0.9, kind: 'berry', color: '#b3121f', hi: '#ff9a9a', size: 3.3, rScale: 0.97, cluster: 3 }
    ];
    for (const st of strands) {
      for (let b = 0; b < st.count; b++) {
        const frac = b / (st.count - 1);
        for (let c = 0; c < st.cluster; c++) {
          const y = clamp(0.08 + frac * 0.86 + (st.cluster > 1 ? (rand() - 0.5) * 0.022 : 0), 0.06, 0.95);
          const theta = st.phase + frac * TWO_PI * st.turns + (st.cluster > 1 ? (rand() - 0.5) * 0.06 : 0);
          const r = treeCone(y) * st.rScale;
          const g = {
            x: Math.sin(theta) * r, y, z: Math.cos(theta) * r,
            bias: 0.06 * (tierIndexAt(y) + 1) + 0.02,
            color: st.color, hi: st.hi, size: st.size * (0.85 + rand() * 0.3),
            item: { kind: st.kind, rz: 0, sx: 0, sy: 0, persp: 1, src: null }
          };
          g.item.src = g;
          garland.push(g);
        }
      }
    }

    const lights = [];
    for (let i = 0; i < 360; i++) {
      const y = 0.07 + rand() * 0.88;
      const theta = rand() * TWO_PI;
      const r = getTreeRadiusAt(y) * (0.72 + rand() * 0.26);
      const l = {
        x: Math.sin(theta) * r, y, z: Math.cos(theta) * r,
        bias: 0.06 * tierIndexAt(y) + 0.012,
        color: rand() < 0.88 ? '#fff1b8' : '#ffc857',
        phase: rand() * TWO_PI,
        size: 1.5 + rand() * 0.9,
        item: { kind: 'light', rz: 0, sx: 0, sy: 0, persp: 1, src: null }
      };
      l.item.src = l;
      lights.push(l);
    }

    const snowflakes = Array.from({ length: 55 }, (_, i) => ({
      x: (((i * 73) % 100) / 50 - 1) * 1.85,
      y: ((i * 29) % 100) / 100 * 1.55 - 0.25,
      z: (((i * 47) % 100) / 50 - 1) * 1.6,
      r: 1.2 + (i % 3) * 0.8,
      speed: 0.04 + (i % 5) * 0.015,
      drift: i * 0.7
    }));

    return { fronds, garland, lights, guideSpots, snowflakes };
  }

  const TREE_GEO = buildTreeGeometry();

  const TREE_PALETTE = {
    dark: {
      core: '#03160a',
      fill:   ['#041a0c', '#062a13', '#083a1a', '#0b4a22', '#0f5a2a'],
      needle: ['#0b3d1c', '#0f5226', '#146a30', '#1b823b', '#23984a'],
      tip:    ['#1b5a2c', '#2b7a3a', '#47983f', '#6bb04a', '#93c957']
    },
    light: {
      core: '#082a14',
      fill:   ['#0a2f16', '#0e3f1d', '#134f25', '#18622d', '#1e7636'],
      needle: ['#125e29', '#17742f', '#1d8c3a', '#27a346', '#34ba54'],
      tip:    ['#34883a', '#4ca64a', '#6dbf58', '#93d466', '#b9e883']
    }
  };

  /* --------------------------------------------------------------------------
   * 4. ENGINE KẾT XUẤT 3D (CANVAS 2D · TỐI ƯU CHO MÁY YẾU)
   * ------------------------------------------------------------------------ */
  const QUALITY_LEVELS = [
    { dprMax: 1,    fps: 24, idleFps: 8,  layer2: false, needles: 0, garland: 0.35, lights: 0.25, cullBack: 0.30, ornCull: -0.15, snow: 18 },
    { dprMax: 1.25, fps: 30, idleFps: 10, layer2: true,  needles: 1, garland: 0.55, lights: 0.45, cullBack: 0.45, ornCull: -0.30, snow: 28 },
    { dprMax: 1.5,  fps: 45, idleFps: 12, layer2: true,  needles: 2, garland: 0.80, lights: 0.75, cullBack: 0.80, ornCull: -0.50, snow: 40 },
    { dprMax: 2,    fps: 60, idleFps: 15, layer2: true,  needles: 3, garland: 1.00, lights: 1.00, cullBack: 2.00, ornCull: -9, snow: 55 }
  ];
  const PIXEL_CAPS = [0.5e6, 0.9e6, 1.5e6, 2.6e6];

  const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const camera = {
    yaw: 0.35,
    yawVelocity: reducedMotion ? 0 : 0.0022,
    userInteracted: false,
    panY: 0.46,
    targetPanY: 0.46,
    targetYaw: null,
    zoom: 1.0,
    targetZoom: 1.0,
    focal: 3.2
  };
  // Góc xoay / độ cao / zoom mặc định (dùng cho nút "Đặt lại góc nhìn")
  const DEFAULT_VIEW = { yaw: camera.yaw, panY: camera.panY, zoom: camera.zoom };

  // Khoảng cách camera tối thiểu so với trục cây để luôn nằm bên ngoài bề mặt tán lá & ornament
  function getMinCameraDistAt(camY) {
    const yLow = clamp(camY - 0.16, TREE_BASE_Y, TREE_APEX_Y);
    const rSurface = getTreeRadiusAt(yLow) * 1.10;
    return Math.max(0.58, rSurface + 0.18);
  }

  function getMaxZoomAt(panY) {
    const camY = 0.16 + clamp(panY, 0, 1) * 0.68;
    return camera.focal / getMinCameraDistAt(camY);
  }

  const canvas = document.getElementById('wishTreeCanvas');
  const viewport = document.getElementById('treeViewport');
  const ctx = canvas.getContext('2d');
  const bodyCanvas = document.createElement('canvas');
  const bctx = bodyCanvas.getContext('2d');

  let viewW = 0;
  let viewH = 0;
  let dpr = 0;

  /* ---- Đóng gói hình học thành typed array ---- */
  const FR_N = TREE_GEO.fronds.length;
  const frMx = new Float32Array(FR_N);
  const frMy = new Float32Array(FR_N);
  const frMz = new Float32Array(FR_N);
  const frMr = new Float32Array(FR_N);
  const frBias = new Float32Array(FR_N);
  const frTheta = new Float32Array(FR_N);
  const frTone = new Int8Array(FR_N);
  const frLayer = new Uint8Array(FR_N);
  const frPoly = new Array(FR_N);
  const frNeedles = new Array(FR_N);
  for (let i = 0; i < FR_N; i++) {
    const f = TREE_GEO.fronds[i];
    frMx[i] = f.mx; frMy[i] = f.my; frMz[i] = f.mz;
    frMr[i] = Math.hypot(f.mx, f.mz);
    frBias[i] = f.sortBias;
    frTheta[i] = f.theta;
    frTone[i] = f.tone;
    frLayer[i] = f.layer | 0;
    frPoly[i] = f.poly;
    frNeedles[i] = f.needles;
  }

  const GAR_N = TREE_GEO.garland.length;
  const garX = new Float32Array(GAR_N);
  const garY = new Float32Array(GAR_N);
  const garZ = new Float32Array(GAR_N);
  const garBias = new Float32Array(GAR_N);
  const garSize = new Float32Array(GAR_N);
  const garKind = new Uint8Array(GAR_N);
  for (let i = 0; i < GAR_N; i++) {
    const g = TREE_GEO.garland[i];
    garX[i] = g.x; garY[i] = g.y; garZ[i] = g.z;
    garBias[i] = g.bias; garSize[i] = g.size;
    garKind[i] = g.item.kind === 'berry' ? 1 : 0;
  }

  const LT_N = TREE_GEO.lights.length;
  const ltX = new Float32Array(LT_N);
  const ltY = new Float32Array(LT_N);
  const ltZ = new Float32Array(LT_N);
  const ltBias = new Float32Array(LT_N);
  const ltSize = new Float32Array(LT_N);
  const ltPhase = new Float32Array(LT_N);
  const ltVar = new Uint8Array(LT_N);
  for (let i = 0; i < LT_N; i++) {
    const l = TREE_GEO.lights[i];
    ltX[i] = l.x; ltY[i] = l.y; ltZ[i] = l.z;
    ltBias[i] = l.bias; ltSize[i] = l.size; ltPhase[i] = l.phase;
    ltVar[i] = l.color === '#fff1b8' ? 0 : 1;
  }

  const SNOW_N = TREE_GEO.snowflakes.length;
  const snX = new Float32Array(SNOW_N);
  const snY = new Float32Array(SNOW_N);
  const snZ = new Float32Array(SNOW_N);
  const snR = new Float32Array(SNOW_N);
  const snSpeed = new Float32Array(SNOW_N);
  const snDrift = new Float32Array(SNOW_N);
  for (let i = 0; i < SNOW_N; i++) {
    const s = TREE_GEO.snowflakes[i];
    snX[i] = s.x; snY[i] = s.y; snZ[i] = s.z; snR[i] = s.r; snSpeed[i] = s.speed; snDrift[i] = s.drift;
  }

  const GUIDE_N = TREE_GEO.guideSpots.length;
  const gdX = new Float32Array(GUIDE_N);
  const gdY = new Float32Array(GUIDE_N);
  const gdZ = new Float32Array(GUIDE_N);
  const gdBias = new Float32Array(GUIDE_N);
  for (let i = 0; i < GUIDE_N; i++) {
    const sp = TREE_GEO.guideSpots[i];
    const r = getTreeRadiusAt(sp.y) * 1.05;
    gdX[i] = Math.sin(sp.theta) * r; gdY[i] = sp.y; gdZ[i] = Math.cos(sp.theta) * r;
    gdBias[i] = 0.06 * (tierIndexAt(sp.y) + 1) + 0.025;
  }

  /* ---- Bộ đệm ornament ---- */
  let ornCount = 0;
  let ornRendered = 0;
  const ornX = new Float32Array(MAX_ORNAMENTS);
  const ornY = new Float32Array(MAX_ORNAMENTS);
  const ornZ = new Float32Array(MAX_ORNAMENTS);
  const ornBias = new Float32Array(MAX_ORNAMENTS);
  const ornStyle = new Uint8Array(MAX_ORNAMENTS);
  const ornSx = new Float32Array(MAX_ORNAMENTS);
  const ornSy = new Float32Array(MAX_ORNAMENTS);
  const ornP = new Float32Array(MAX_ORNAMENTS);
  const ornRz = new Float32Array(MAX_ORNAMENTS);
  let ornIndexById = new Map();

  function syncOrnamentBuffers() {
    ornCount = Math.min(ornaments.length, MAX_ORNAMENTS);
    ornIndexById = new Map();
    for (let i = 0; i < ornCount; i++) {
      const o = ornaments[i];
      const r = getTreeRadiusAt(o.y) * 1.07;
      ornX[i] = Math.sin(o.theta) * r;
      ornY[i] = o.y;
      ornZ[i] = Math.cos(o.theta) * r;
      ornBias[i] = 0.06 * (tierIndexAt(o.y) + 1) + 0.03;
      ornStyle[i] = STYLE_INDEX[o.style] || 0;
      ornIndexById.set(o.id, i);
    }
  }

  /* ---- Chất lượng & vòng lặp ---- */
  let qIdx = 3;
  let Q = QUALITY_LEVELS[3];
  let qualityForced = false;
  let qCeiling = 3;

  function detectInitialQuality() {
    try {
      const forced = new URLSearchParams(window.location.search).get('quality');
      if (forced !== null && /^[0-3]$/.test(forced)) return { idx: Number(forced), forced: true };
    } catch (_) { /* bỏ qua */ }
    try {
      const saved = localStorage.getItem(QUALITY_LS_KEY);
      if (saved !== null && /^[0-3]$/.test(saved)) return { idx: Number(saved), forced: false };
    } catch (_) { /* bỏ qua */ }
    const mem = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;
    let idx = 3;
    if (mem <= 1) idx = 0;
    else if (mem <= 2 || cores <= 2) idx = 1;
    else if (mem <= 4 || cores <= 4) idx = 2;
    return { idx, forced: false };
  }

  let activeGar = new Uint16Array(GAR_N);
  let activeGarN = 0;
  let activeLt = new Uint16Array(LT_N);
  let activeLtN = 0;
  let garBoost = 1;
  let ltBoost = 1;
  let snowN = SNOW_N;

  function pickEvenly(total, frac, out) {
    let n = 0;
    for (let i = 0; i < total; i++) {
      if (Math.floor((i + 1) * frac) > Math.floor(i * frac)) out[n++] = i;
    }
    return n;
  }

  const NEEDLE_SLOTS = 17;
  const needleMain = new Uint8Array(NEEDLE_SLOTS);
  const needleTip = new Uint8Array(NEEDLE_SLOTS);

  function applyQualityTables() {
    activeGarN = pickEvenly(GAR_N, Q.garland, activeGar);
    activeLtN = pickEvenly(LT_N, Q.lights, activeLt);
    garBoost = Math.min(1.35, 1 / Math.sqrt(Q.garland));
    ltBoost = Math.min(1.35, 1 / Math.sqrt(Q.lights));
    snowN = Math.min(SNOW_N, Q.snow);
    for (let j = 0; j < NEEDLE_SLOTS; j++) {
      const isTip = j % 3 === 0;
      needleMain[j] = !isTip && (Q.needles === 3 || (Q.needles === 2 && j % 2 === 0)) ? 1 : 0;
      needleTip[j] = isTip && Q.needles >= 1 ? 1 : 0;
    }
  }

  /* ---- Phép chiếu ---- */
  const proj = { sx: 0, sy: 0, rz: 0, persp: 1 };
  let _cosY = 1, _sinY = 0, _scale = 1, _cx = 0, _cy = 0, _camY = 0, _camDist = 3.2;

  function setProjection(yaw, scalePx, centerX, centerY, camY, camDist) {
    _cosY = Math.cos(yaw);
    _sinY = Math.sin(yaw);
    _scale = scalePx;
    _cx = centerX;
    _cy = centerY;
    _camY = camY;
    _camDist = camDist;
  }

  function projectInto(x, y, z) {
    const rx = x * _cosY + z * _sinY;
    const rz = -x * _sinY + z * _cosY;
    const persp = camera.focal / Math.max(0.12, _camDist - rz);
    proj.sx = _cx + rx * _scale * persp;
    proj.sy = _cy - (y - _camY) * _scale * persp;
    proj.rz = rz;
    proj.persp = persp;
    return proj;
  }

  function updateViewParams() {
    const scalePx = Math.min(viewW * 0.42, viewH * 0.68);
    const camY = 0.16 + camera.panY * 0.68;
    const camDist = camera.focal / camera.zoom;
    setProjection(camera.yaw, scalePx, viewW * 0.5, viewH * 0.54, camY, camDist);
  }

  /* ---- Sprite dựng sẵn ---- */
  const ORN_BOX = 40, ORN_AX = 20, ORN_AY = 21, ORN_R0 = 12;
  const GLOW_MULT_ACTIVE = 2.1, GLOW_MULT_HOVER = 1.75;
  const BEAD_BOX = 16, BEAD_C = 8, BEAD_R0 = 6;
  const LIGHT_BOX = 24, LIGHT_C = 12, LIGHT_R0 = 3;
  const STAR_OUTER = 22, STAR_INNER = 9.5;
  const SPR = { sd: 0, orn: [], glowActive: null, glowHover: null, bead: [], light: [], starGlow: null, ground: [null, null] };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  function rrect(c, x, y, w, h, r) {
    if (typeof c.roundRect === 'function') { c.roundRect(x, y, w, h, r); return; }
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawOrnamentShape(c, sx, sy, r, styleObj) {
    c.save();
    c.strokeStyle = '#cbd5e1';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(sx, sy - r * 1.45);
    c.lineTo(sx, sy - r * 0.85);
    c.stroke();

    const grad = c.createRadialGradient(sx - r * 0.32, sy - r * 0.32, r * 0.12, sx, sy, r);
    grad.addColorStop(0, styleObj.highlight);
    grad.addColorStop(0.55, styleObj.primary);
    grad.addColorStop(1, styleObj.shadow);

    c.fillStyle = grad;
    c.beginPath();
    if (styleObj.shape === 'gift') {
      const s = r * 1.55;
      rrect(c, sx - s / 2, sy - s / 2, s, s, 4);
      c.fill();
      c.fillStyle = '#fef08a';
      c.fillRect(sx - s * 0.1, sy - s / 2, s * 0.2, s);
      c.fillRect(sx - s / 2, sy - s * 0.1, s, s * 0.2);
    } else if (styleObj.shape === 'star') {
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 1.25 : r * 0.55;
        const px = sx + Math.cos(ang) * rad;
        const py = sy + Math.sin(ang) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
    } else {
      c.arc(sx, sy, r, 0, TWO_PI);
      c.fill();
    }

    c.fillStyle = '#facc15';
    c.fillRect(sx - r * 0.24, sy - r * 1.05, r * 0.48, r * 0.24);
    c.restore();
  }

  function buildGlowSprite(mult, sd) {
    const R = ORN_R0 * mult;
    const side = Math.ceil(R * 2) + 2;
    const c = makeCanvas(side * sd, side * sd);
    const g = c.getContext('2d');
    g.setTransform(sd, 0, 0, sd, 0, 0);
    const mid = side / 2;
    const grad = g.createRadialGradient(mid, mid, ORN_R0 * 0.3, mid, mid, R);
    grad.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
    grad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(mid, mid, R, 0, TWO_PI);
    g.fill();
    c.logicalSide = side;
    return c;
  }

  function buildBeadSprite(color, hi, sd) {
    const c = makeCanvas(BEAD_BOX * sd, BEAD_BOX * sd);
    const g = c.getContext('2d');
    g.setTransform(sd, 0, 0, sd, 0, 0);
    g.fillStyle = color;
    g.beginPath();
    g.arc(BEAD_C, BEAD_C, BEAD_R0, 0, TWO_PI);
    g.fill();
    g.fillStyle = hi;
    g.beginPath();
    g.arc(BEAD_C - BEAD_R0 * 0.3, BEAD_C - BEAD_R0 * 0.3, BEAD_R0 * 0.38, 0, TWO_PI);
    g.fill();
    return c;
  }

  function buildLightSprite(color, sd) {
    const c = makeCanvas(LIGHT_BOX * sd, LIGHT_BOX * sd);
    const g = c.getContext('2d');
    g.setTransform(sd, 0, 0, sd, 0, 0);
    g.fillStyle = color;
    g.globalAlpha = 0.26;
    g.beginPath();
    g.arc(LIGHT_C, LIGHT_C, LIGHT_R0 * 3.4, 0, TWO_PI);
    g.fill();
    g.globalAlpha = 1;
    g.beginPath();
    g.arc(LIGHT_C, LIGHT_C, LIGHT_R0, 0, TWO_PI);
    g.fill();
    return c;
  }

  function buildStarGlowSprite(sd) {
    const R = STAR_OUTER * 2.2;
    const side = Math.ceil(R * 2) + 2;
    const c = makeCanvas(side * sd, side * sd);
    const g = c.getContext('2d');
    g.setTransform(sd, 0, 0, sd, 0, 0);
    const mid = side / 2;
    const glow = g.createRadialGradient(mid, mid, STAR_INNER * 0.2, mid, mid, R);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.8)');
    glow.addColorStop(0.45, 'rgba(250, 204, 21, 0.24)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(mid, mid, R, 0, TWO_PI);
    g.fill();
    c.logicalSide = side;
    return c;
  }

  // Bóng đổ mềm ngay dưới đáy chân đế cây
  function buildGroundSprite(isDark) {
    const W = 256;
    const H = Math.round(W * (0.22 / 0.85));
    const c = makeCanvas(W, H);
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(W / 2, H / 2, (W / 2) * 0.08, W / 2, H / 2, W / 2);
    grad.addColorStop(0, isDark ? 'rgba(2, 6, 23, 0.45)' : 'rgba(15, 23, 42, 0.22)');
    grad.addColorStop(0.55, isDark ? 'rgba(2, 6, 23, 0.16)' : 'rgba(100, 116, 139, 0.08)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(W / 2, H / 2, W / 2, H / 2, 0, 0, TWO_PI);
    g.fill();
    return c;
  }

  function buildSprites(sd) {
    SPR.sd = sd;
    SPR.orn = ORNAMENT_STYLES.map((st) => {
      const c = makeCanvas(ORN_BOX * sd, ORN_BOX * sd);
      const g = c.getContext('2d');
      g.setTransform(sd, 0, 0, sd, 0, 0);
      drawOrnamentShape(g, ORN_AX, ORN_AY, ORN_R0, st);
      return c;
    });
    SPR.glowActive = buildGlowSprite(GLOW_MULT_ACTIVE, sd);
    SPR.glowHover = buildGlowSprite(GLOW_MULT_HOVER, sd);
    SPR.bead = [buildBeadSprite('#f5c542', '#fff3b0', sd), buildBeadSprite('#b3121f', '#ff9a9a', sd)];
    SPR.light = [buildLightSprite('#fff1b8', sd), buildLightSprite('#ffc857', sd)];
    SPR.starGlow = buildStarGlowSprite(sd);
  }

  function ensureSprites(isDark) {
    const sd = dpr >= 1.5 ? 2 : 1;
    if (SPR.sd !== sd) buildSprites(sd);
    const gi = isDark ? 1 : 0;
    if (!SPR.ground[gi]) SPR.ground[gi] = buildGroundSprite(isDark);
  }

  /* ---- Kích thước canvas ---- */
  function resizeCanvas() {
    const rect = viewport.getBoundingClientRect();
    const w = Math.max(300, rect.width);
    const h = Math.max(360, rect.height);
    let d = Math.min(window.devicePixelRatio || 1, Q.dprMax);
    const cap = PIXEL_CAPS[qIdx];
    if (w * h * d * d > cap) d = Math.sqrt(cap / (w * h));
    d = Math.max(0.7, d);
    if (w === viewW && h === viewH && d === dpr) return;

    viewW = w;
    viewH = h;
    dpr = d;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    bodyCanvas.width = canvas.width;
    bodyCanvas.height = canvas.height;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    bctx.setTransform(d, 0, 0, d, 0, 0);
    covW = Math.ceil(w / COV_CS) + 2;
    covH = Math.ceil(h / COV_CS) + 2;
    covGrid = new Float32Array(covW * covH);
    ensureSprites(themeDark);
    pointerRect = null;
    invalidateBody();
  }

  function setQuality(idx, persist) {
    qIdx = clamp(idx, 0, 3);
    Q = QUALITY_LEVELS[qIdx];
    applyQualityTables();
    if (persist && !qualityForced) {
      try { localStorage.setItem(QUALITY_LS_KEY, String(qIdx)); } catch (_) { /* bỏ qua */ }
    }
    viewport.dataset.quality = String(qIdx);
    viewW = 0;
    resizeCanvas();
    invalidateBody();
  }

  /* ---- Vẽ từng thành phần ---- */
  const NEEDLE_BUF = new Float32Array(4 * NEEDLE_SLOTS);
  const CORE_STEPS = 72;
  const CORE_L = new Float32Array(CORE_STEPS + 1);
  const CORE_R = new Float32Array(CORE_STEPS + 1);
  const CORE_Y = new Float32Array(CORE_STEPS + 1);

  function drawTreeCore(c, pal) {
    const yBot = TREE_BASE_Y + 0.01;
    const yTop = TREE_APEX_Y - 0.01;
    for (let i = 0; i <= CORE_STEPS; i++) {
      const y = yBot + (i / CORE_STEPS) * (yTop - yBot);
      const p = projectInto(0, y, 0);
      const half = getTreeRadiusAt(y) * 0.82 * _scale * p.persp;
      CORE_L[i] = p.sx - half;
      CORE_R[i] = p.sx + half;
      CORE_Y[i] = p.sy;
    }
    c.beginPath();
    c.moveTo(CORE_L[0], CORE_Y[0]);
    for (let i = 1; i <= CORE_STEPS; i++) c.lineTo(CORE_L[i], CORE_Y[i]);
    for (let i = CORE_STEPS; i >= 0; i--) c.lineTo(CORE_R[i], CORE_Y[i]);
    c.closePath();
    c.fillStyle = pal.core;
    c.fill();
  }

  // Chân đế bọc vải nhung đỏ ở gốc cây
  function drawTreeStand(c, yaw) {
    const top = projectInto(0, STAND_TOP_Y, 0);
    const topSx = top.sx, topSy = top.sy, topP = top.persp;
    const bot = projectInto(0, STAND_BOT_Y, 0);
    const botSx = bot.sx, botSy = bot.sy, botP = bot.persp;

    const rxT = 0.2 * _scale * topP;
    const rxB = 0.23 * _scale * botP;
    const ryT = rxT * 0.26;
    const ryB = rxB * 0.26;

    const g = c.createLinearGradient(botSx - rxB, 0, botSx + rxB, 0);
    g.addColorStop(0, '#3b060d');
    g.addColorStop(0.3, '#8a1623');
    g.addColorStop(0.55, '#6e101b');
    g.addColorStop(1, '#2f040a');

    c.beginPath();
    c.moveTo(topSx - rxT, topSy);
    c.lineTo(botSx - rxB, botSy);
    c.ellipse(botSx, botSy, rxB, ryB, 0, Math.PI, 0, true);
    c.lineTo(topSx + rxT, topSy);
    c.ellipse(topSx, topSy, rxT, ryT, 0, 0, Math.PI, false);
    c.closePath();
    c.fillStyle = g;
    c.fill();

    c.strokeStyle = 'rgba(25, 2, 6, 0.38)';
    c.lineWidth = 1.4;
    for (let r = 0; r < 12; r++) {
      const ang = normalizeAngle((r / 12) * TWO_PI + yaw);
      if (Math.cos(ang) > -0.1) {
        const off = Math.sin(ang);
        c.beginPath();
        c.moveTo(topSx + off * rxT, topSy + ryT * Math.cos(ang));
        c.lineTo(botSx + off * rxB, botSy + ryB * Math.cos(ang));
        c.stroke();
      }
    }

    c.beginPath();
    c.ellipse(topSx, topSy, rxT, ryT, 0, 0, TWO_PI);
    c.fillStyle = '#2a0409';
    c.fill();
  }

  function drawFrond(c, i, pal, yaw, persp) {
    const light = Math.cos(frTheta[i] + yaw + 0.45);
    const lvl = clamp(Math.floor((light + 1) * 0.5 * 3.999) + frTone[i] + 1, 0, 4);

    const poly = frPoly[i];
    const n = poly.length / 3;
    c.beginPath();
    for (let k = 0; k < n; k++) {
      const p = projectInto(poly[k * 3], poly[k * 3 + 1], poly[k * 3 + 2]);
      if (k === 0) c.moveTo(p.sx, p.sy);
      else c.lineTo(p.sx, p.sy);
    }
    c.closePath();
    c.fillStyle = pal.fill[lvl];
    c.fill();

    if (Q.needles === 0) return;

    const nd = frNeedles[i];
    const m = Math.min(nd.length / 6, NEEDLE_SLOTS);
    let hasMain = false;
    let hasTip = false;
    for (let j = 0; j < m; j++) {
      if (!needleMain[j] && !needleTip[j]) continue;
      const a = projectInto(nd[j * 6], nd[j * 6 + 1], nd[j * 6 + 2]);
      NEEDLE_BUF[j * 4] = a.sx;
      NEEDLE_BUF[j * 4 + 1] = a.sy;
      const b = projectInto(nd[j * 6 + 3], nd[j * 6 + 4], nd[j * 6 + 5]);
      NEEDLE_BUF[j * 4 + 2] = b.sx;
      NEEDLE_BUF[j * 4 + 3] = b.sy;
      if (needleMain[j]) hasMain = true;
      if (needleTip[j]) hasTip = true;
    }

    if (hasMain) {
      c.lineWidth = Math.max(1, 2.1 * persp);
      c.strokeStyle = pal.needle[lvl];
      c.beginPath();
      for (let j = 0; j < m; j++) {
        if (!needleMain[j]) continue;
        c.moveTo(NEEDLE_BUF[j * 4], NEEDLE_BUF[j * 4 + 1]);
        c.lineTo(NEEDLE_BUF[j * 4 + 2], NEEDLE_BUF[j * 4 + 3]);
      }
      c.stroke();
    }

    if (hasTip) {
      c.lineWidth = Math.max(0.8, 1.2 * persp);
      c.strokeStyle = pal.tip[lvl];
      c.beginPath();
      for (let j = 0; j < m; j++) {
        if (!needleTip[j]) continue;
        c.moveTo(NEEDLE_BUF[j * 4], NEEDLE_BUF[j * 4 + 1]);
        c.lineTo(NEEDLE_BUF[j * 4 + 2], NEEDLE_BUF[j * 4 + 3]);
      }
      c.stroke();
    }
  }

  function drawStar3D(c, cx, cy, outerR, innerR, yaw) {
    const points = 5;
    const rotWobble = Math.cos(yaw * 2) * 0.1;
    const scaleX = 0.8 + Math.abs(Math.cos(yaw)) * 0.2;
    const tones = ['#a8690f', '#dfa51f', '#ffe27a', '#fff6bf'];

    c.save();
    c.translate(cx, cy);

    const gR = outerR * 2.2;
    c.drawImage(SPR.starGlow, -gR, -gR, gR * 2, gR * 2);

    c.scale(scaleX, 1);
    c.rotate(rotWobble);

    for (let i = 0; i < points * 2; i++) {
      const a1 = (i * Math.PI) / points - Math.PI / 2;
      const a2 = ((i + 1) * Math.PI) / points - Math.PI / 2;
      const r1 = i % 2 === 0 ? outerR : innerR;
      const r2 = (i + 1) % 2 === 0 ? outerR : innerR;

      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
      c.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
      c.closePath();

      const lit = Math.cos(a1 + yaw * 0.7 - 0.6);
      const base = lit > 0.35 ? 2 : lit > -0.3 ? 1 : 0;
      c.fillStyle = tones[clamp(base + (i % 2 === 0 ? 1 : 0), 0, 3)];
      c.fill();
    }

    c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      if (i === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.strokeStyle = 'rgba(122, 76, 8, 0.8)';
    c.lineWidth = 0.9;
    c.stroke();

    c.restore();

    for (let s = 0; s < 2; s++) {
      const dx = s === 0 ? -0.34 : 0.34;
      const bx = cx + dx * outerR;
      const by = cy + outerR * 0.98;
      const br = outerR * 0.13;
      c.fillStyle = '#b3121f';
      c.beginPath();
      c.arc(bx, by, br, 0, TWO_PI);
      c.fill();
      c.fillStyle = '#ff9a9a';
      c.beginPath();
      c.arc(bx - br * 0.3, by - br * 0.3, br * 0.38, 0, TWO_PI);
      c.fill();
    }
  }

  /* ---- Hàng đợi vẽ theo độ sâu (counting-sort, không cấp phát) ---- */
  const K_FROND = 0, K_GARLAND = 1, K_LIGHT = 2, K_ORN = 3;
  const KEY_BUCKETS = 512;
  const KEY_OFF = 1.5;
  const KEY_SCALE = 170;
  const MAX_ITEMS = FR_N + GAR_N + LT_N + MAX_ORNAMENTS + 8;
  const itemPack = new Uint32Array(MAX_ITEMS);
  const itemBucket = new Uint16Array(MAX_ITEMS);
  const sortedPack = new Uint32Array(MAX_ITEMS);
  const bucketCount = new Int32Array(KEY_BUCKETS + 1);
  let nItems = 0;

  const garSx = new Float32Array(GAR_N);
  const garSy = new Float32Array(GAR_N);
  const garP = new Float32Array(GAR_N);
  const garRz = new Float32Array(GAR_N);
  const ltSx = new Float32Array(LT_N);
  const ltSy = new Float32Array(LT_N);
  const ltP = new Float32Array(LT_N);
  const frRz = new Float32Array(FR_N);

  const frontLights = new Uint16Array(LT_N);
  let frontLightN = 0;
  const frontLightSx = new Float32Array(LT_N);
  const frontLightSy = new Float32Array(LT_N);
  const frontLightRr = new Float32Array(LT_N);

  const COV_CS = 8;
  let covW = 0;
  let covH = 0;
  let covGrid = new Float32Array(1);

  function pushItem(kind, idx, key) {
    let b = ((key + KEY_OFF) * KEY_SCALE) | 0;
    if (b < 0) b = 0;
    else if (b >= KEY_BUCKETS) b = KEY_BUCKETS - 1;
    itemPack[nItems] = (kind << 16) | idx;
    itemBucket[nItems] = b;
    nItems++;
  }

  function sortItems() {
    bucketCount.fill(0);
    for (let n = 0; n < nItems; n++) bucketCount[itemBucket[n] + 1]++;
    for (let b = 1; b <= KEY_BUCKETS; b++) bucketCount[b] += bucketCount[b - 1];
    for (let n = 0; n < nItems; n++) sortedPack[bucketCount[itemBucket[n]]++] = itemPack[n];
  }

  /* ---- BODY: chân đế, lõi, cành, dây, ornament → bitmap đệm ---- */
  let bodyDirty = true;
  let bodyYaw = -1;
  let bodyPan = -1;
  let bodyZoom = -1;
  let themeDark = document.documentElement.classList.contains('dark');

  function renderBody(c, pal) {
    const yaw = camera.yaw;
    const focal = camera.focal;
    const camDist = _camDist;
    if (c === bctx) c.clearRect(0, 0, viewW, viewH);

    drawTreeStand(c, yaw);
    drawTreeCore(c, pal);

    nItems = 0;
    frontLightN = 0;

    const cullK = Q.cullBack;
    for (let i = 0; i < FR_N; i++) {
      if (!Q.layer2 && frLayer[i] === 1) continue;
      const rz = -frMx[i] * _sinY + frMz[i] * _cosY;
      if (rz < -cullK * frMr[i]) continue;
      frRz[i] = rz;
      pushItem(K_FROND, i, rz + frBias[i]);
    }

    for (let a = 0; a < activeGarN; a++) {
      const i = activeGar[a];
      const x = garX[i], z = garZ[i];
      const rx = x * _cosY + z * _sinY;
      const rz = -x * _sinY + z * _cosY;
      const persp = focal / Math.max(0.12, camDist - rz);
      garSx[i] = _cx + rx * _scale * persp;
      garSy[i] = _cy - (garY[i] - _camY) * _scale * persp;
      garP[i] = persp;
      garRz[i] = rz + garBias[i];
      pushItem(K_GARLAND, i, garRz[i]);
    }

    covGrid.fill(-9);
    for (let i = 0; i < ornCount; i++) {
      const x = ornX[i], z = ornZ[i];
      const rx = x * _cosY + z * _sinY;
      const rz = -x * _sinY + z * _cosY;
      const persp = focal / Math.max(0.12, camDist - rz);
      const sx = _cx + rx * _scale * persp;
      const sy = _cy - (ornY[i] - _camY) * _scale * persp;
      ornSx[i] = sx;
      ornSy[i] = sy;
      ornP[i] = persp;
      ornRz[i] = rz + ornBias[i];
      const rr = 10.5 * persp * 1.05;
      let cx0 = ((sx - rr) / COV_CS) | 0;
      let cx1 = ((sx + rr) / COV_CS) | 0;
      let cy0 = ((sy - rr) / COV_CS) | 0;
      let cy1 = ((sy + rr) / COV_CS) | 0;
      if (cx1 < 0 || cy1 < 0 || cx0 >= covW || cy0 >= covH) continue;
      if (cx0 < 0) cx0 = 0;
      if (cy0 < 0) cy0 = 0;
      if (cx1 >= covW) cx1 = covW - 1;
      if (cy1 >= covH) cy1 = covH - 1;
      const rzv = ornRz[i];
      for (let cy = cy0; cy <= cy1; cy++) {
        const row = cy * covW;
        for (let cx = cx0; cx <= cx1; cx++) if (covGrid[row + cx] < rzv) covGrid[row + cx] = rzv;
      }
    }

    for (let a = 0; a < activeLtN; a++) {
      const i = activeLt[a];
      const x = ltX[i], z = ltZ[i];
      const rx = x * _cosY + z * _sinY;
      const rz = -x * _sinY + z * _cosY;
      const persp = focal / Math.max(0.12, camDist - rz);
      const sx = _cx + rx * _scale * persp;
      const sy = _cy - (ltY[i] - _camY) * _scale * persp;
      const lrz = rz + ltBias[i];
      const gx = (sx / COV_CS) | 0;
      const gy = (sy / COV_CS) | 0;
      const covered = gx >= 0 && gy >= 0 && gx < covW && gy < covH && covGrid[gy * covW + gx] > lrz;
      if (lrz > 0 && !covered) {
        frontLights[frontLightN] = i;
        frontLightSx[frontLightN] = sx;
        frontLightSy[frontLightN] = sy;
        frontLightRr[frontLightN] = ltSize[i] * persp * ltBoost;
        frontLightN++;
      } else {
        ltSx[i] = sx;
        ltSy[i] = sy;
        ltP[i] = persp;
        pushItem(K_LIGHT, i, lrz);
      }
    }

    const ornCull = Q.ornCull;
    for (let i = 0; i < ornCount; i++) if (ornRz[i] >= ornCull) pushItem(K_ORN, i, ornRz[i]);
    ornRendered = ornCount;

    sortItems();

    const sprBead = SPR.bead;
    const sprLight = SPR.light;
    const sprOrn = SPR.orn;
    for (let n = 0; n < nItems; n++) {
      const pk = sortedPack[n];
      const kind = pk >>> 16;
      const i = pk & 0xffff;

      if (kind === K_FROND) {
        drawFrond(c, i, pal, yaw, focal / Math.max(0.12, camDist - frRz[i]));
      } else if (kind === K_GARLAND) {
        const k = (garSize[i] * garP[i] * garBoost) / BEAD_R0;
        c.drawImage(sprBead[garKind[i]], garSx[i] - BEAD_C * k, garSy[i] - BEAD_C * k, BEAD_BOX * k, BEAD_BOX * k);
      } else if (kind === K_LIGHT) {
        const k = (ltSize[i] * ltP[i] * ltBoost) / LIGHT_R0;
        c.globalAlpha = 0.33;
        c.drawImage(sprLight[ltVar[i]], ltSx[i] - LIGHT_C * k, ltSy[i] - LIGHT_C * k, LIGHT_BOX * k, LIGHT_BOX * k);
        c.globalAlpha = 1;
      } else {
        const k = (10.5 * ornP[i]) / ORN_R0;
        c.drawImage(sprOrn[ornStyle[i]], ornSx[i] - ORN_AX * k, ornSy[i] - ORN_AY * k, ORN_BOX * k, ORN_BOX * k);
      }
    }

    if (c === bctx) {
      bodyDirty = false;
      bodyYaw = camera.yaw;
      bodyPan = camera.panY;
      bodyZoom = camera.zoom;
    } else {
      bodyDirty = true;
    }
  }

  function invalidateBody() {
    bodyDirty = true;
    requestRedraw();
  }

  /* ---- Nền (tuyết rơi + bóng đổ mềm ngay dưới chân đế, không có nền trắng) & OVERLAY ---- */
  function drawBackground(timeSec, isDark) {
    const focal = camera.focal;
    const camDist = _camDist;
    const yawS = camera.yaw * 0.25;
    const cosS = Math.cos(yawS);
    const sinS = Math.sin(yawS);

    ctx.fillStyle = isDark ? 'rgba(248, 250, 252, 0.55)' : 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    for (let i = 0; i < snowN; i++) {
      const fy = ((snY[i] - timeSec * snSpeed[i] + 2.5) % 1.55) - 0.25;
      const fx = snX[i] + Math.sin(timeSec * 0.9 + snDrift[i]) * 0.04;
      const rx = fx * cosS + snZ[i] * sinS;
      const rz = -fx * sinS + snZ[i] * cosS;
      const persp = focal / Math.max(0.12, camDist - rz);
      const sx = _cx + rx * _scale * persp;
      const sy = _cy - (fy - _camY) * _scale * persp;
      const r = snR[i] * persp;
      ctx.moveTo(sx + r, sy);
      ctx.arc(sx, sy, r, 0, TWO_PI);
    }
    ctx.fill();

    const gp = projectInto(0, STAND_BOT_Y, 0);
    const gRx = 0.62 * _scale * gp.persp;
    const gRy = 0.14 * _scale * gp.persp;
    ctx.drawImage(SPR.ground[isDark ? 1 : 0], gp.sx - gRx, gp.sy - gRy * 0.7, gRx * 2, gRy * 2);
  }

  function drawOrnamentHalo(idx, mult) {
    const spr = mult === GLOW_MULT_ACTIVE ? SPR.glowActive : SPR.glowHover;
    const side = spr.logicalSide;
    const k = (10.5 * ornP[idx]) / ORN_R0;
    const s = side * k;
    ctx.drawImage(spr, ornSx[idx] - s / 2, ornSy[idx] - s / 2, s, s);
    const o = ORN_BOX * k;
    ctx.drawImage(SPR.orn[ornStyle[idx]], ornSx[idx] - ORN_AX * k, ornSy[idx] - ORN_AY * k, o, o);
  }

  function drawOverlay(timeSec) {
    const sprLight = SPR.light;
    for (let n = 0; n < frontLightN; n++) {
      const i = frontLights[n];
      const tw = 0.6 + 0.4 * Math.sin(timeSec * 2.6 + ltPhase[i]);
      const rr = frontLightRr[n];
      const k = rr / LIGHT_R0;
      ctx.globalAlpha = tw;
      ctx.drawImage(sprLight[ltVar[i]], frontLightSx[n] - LIGHT_C * k, frontLightSy[n] - LIGHT_C * k, LIGHT_BOX * k, LIGHT_BOX * k);
    }
    ctx.globalAlpha = 1;

    if (showSpotGuides) {
      const focal = camera.focal;
      const camDist = _camDist;
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 4);
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.25})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < GUIDE_N; i++) {
        const x = gdX[i], z = gdZ[i];
        const rz = -x * _sinY + z * _cosY;
        if (rz <= 0.05) continue;
        const rx = x * _cosY + z * _sinY;
        const persp = focal / Math.max(0.12, camDist - rz);
        ctx.beginPath();
        ctx.arc(_cx + rx * _scale * persp, _cy - (gdY[i] - _camY) * _scale * persp, 5.5 * persp, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (activeOrnamentId !== null) {
      const idx = ornIndexById.get(activeOrnamentId);
      if (idx !== undefined && idx < ornRendered && ornRz[idx] > -0.1) drawOrnamentHalo(idx, GLOW_MULT_ACTIVE);
    }
    if (hoveredOrnamentId !== null && hoveredOrnamentId !== activeOrnamentId) {
      const idx = ornIndexById.get(hoveredOrnamentId);
      if (idx !== undefined && idx < ornRendered && ornRz[idx] > -0.1) drawOrnamentHalo(idx, GLOW_MULT_HOVER);
    }

    const sp = projectInto(0, 1.05, 0);
    drawStar3D(ctx, sp.sx, sp.sy, STAR_OUTER * sp.persp, STAR_INNER * sp.persp, camera.yaw);
  }

  /* ---- Camera theo thời gian thực ---- */
  function updateCamera(dt) {
    const k = dt / 16.667;

    if (camera.targetYaw !== null) {
      let diff = ((camera.targetYaw - camera.yaw + Math.PI) % TWO_PI) - Math.PI;
      if (diff < -Math.PI) diff += TWO_PI;
      camera.yaw = normalizeAngle(camera.yaw + diff * (1 - Math.pow(0.9, k)));
      if (Math.abs(diff) < 0.004) {
        camera.yaw = normalizeAngle(camera.targetYaw);
        camera.targetYaw = null;
      }
    } else if (!isDragging && !isPinching) {
      camera.yaw = normalizeAngle(camera.yaw + camera.yawVelocity * k);
      if (camera.userInteracted) {
        camera.yawVelocity *= Math.pow(0.94, k);
        if (Math.abs(camera.yawVelocity) < 0.00005) camera.yawVelocity = 0;
      }
    }

    const dPan = camera.targetPanY - camera.panY;
    camera.panY = Math.abs(dPan) < 0.0004 ? camera.targetPanY : camera.panY + dPan * (1 - Math.pow(0.86, k));

    const maxTargetZoom = getMaxZoomAt(camera.targetPanY);
    camera.targetZoom = clamp(camera.targetZoom, MIN_ZOOM, maxTargetZoom);
    const dZoom = camera.targetZoom - camera.zoom;
    camera.zoom = Math.abs(dZoom) < 0.0005 ? camera.targetZoom : camera.zoom + dZoom * (1 - Math.pow(0.86, k));
    camera.zoom = clamp(camera.zoom, MIN_ZOOM, getMaxZoomAt(camera.panY));
  }

  function isMoving() {
    return (
      isDragging ||
      isPinching ||
      camera.targetYaw !== null ||
      camera.yawVelocity !== 0 ||
      camera.panY !== camera.targetPanY ||
      camera.zoom !== camera.targetZoom
    );
  }

  function isUserDriven() {
    return (
      isDragging ||
      isPinching ||
      camera.targetYaw !== null ||
      camera.panY !== camera.targetPanY ||
      camera.zoom !== camera.targetZoom ||
      (camera.userInteracted && camera.yawVelocity !== 0)
    );
  }

  function renderFrame(now, dt, moving) {
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark !== themeDark) {
      themeDark = isDark;
      bodyDirty = true;
    }
    ensureSprites(isDark);

    updateCamera(dt);
    const timeSec = reducedMotion ? 0 : now * 0.001;
    updateViewParams();

    const pal = isDark ? TREE_PALETTE.dark : TREE_PALETTE.light;
    if (moving) {
      ctx.clearRect(0, 0, viewW, viewH);
      drawBackground(timeSec, isDark);
      renderBody(ctx, pal);
    } else {
      if (bodyDirty || camera.yaw !== bodyYaw || camera.panY !== bodyPan || camera.zoom !== bodyZoom) {
        renderBody(bctx, pal);
      }
      ctx.clearRect(0, 0, viewW, viewH);
      drawBackground(timeSec, isDark);
      ctx.drawImage(bodyCanvas, 0, 0, bodyCanvas.width / dpr, bodyCanvas.height / dpr);
    }
    drawOverlay(timeSec);
  }

  /* ---- Vòng lặp: chỉ chạy khi cần ---- */
  let inView = true;
  let rafId = 0;
  let timerId = 0;
  let lastDrawT = 0;
  let forceRedraw = true;

  const isActive = () => !document.hidden && inView;

  function schedule(delay) {
    if (rafId || timerId) return;
    if (delay > 10) {
      timerId = setTimeout(() => {
        timerId = 0;
        rafId = requestAnimationFrame(tick);
      }, delay - 8);
    } else {
      rafId = requestAnimationFrame(tick);
    }
  }

  // soft = true: chỉ đảm bảo vòng lặp đang chạy, KHÔNG ép vẽ ngoài nhịp fps (dùng cho pointermove / wheel:
  // sự kiện chuột có thể bắn 120–1000 lần/giây, ép vẽ theo từng sự kiện sẽ vượt trần fps và làm nghẹt luồng chính)
  function requestRedraw(soft) {
    if (!soft) forceRedraw = true;
    if (!isActive()) return;
    if (soft) {
      if (!rafId && !timerId) rafId = requestAnimationFrame(tick);
      return;
    }
    if (timerId) { clearTimeout(timerId); timerId = 0; }
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  const gov = { n: 0, sumCost: 0, sumGap: 0, lastChangeAt: 0, lastUpAt: 0 };

  function governFrame(cost, gap, interval, nowMs) {
    if (qualityForced) return;
    gov.sumCost += cost;
    gov.sumGap += gap;
    gov.n++;
    if (gov.n < 45) return;
    const avgCost = gov.sumCost / gov.n;
    const avgGap = gov.sumGap / gov.n;
    gov.n = 0; gov.sumCost = 0; gov.sumGap = 0;

    if ((avgCost > interval * 0.85 || avgGap > interval * 1.45) && qIdx > 0) {
      if (nowMs - gov.lastUpAt < 10000) qCeiling = Math.min(qCeiling, qIdx - 1);
      gov.lastChangeAt = nowMs;
      setQuality(qIdx - 1, true);
    } else if (avgCost < interval * 0.25 && avgGap < interval * 1.15 && qIdx < qCeiling && nowMs - gov.lastChangeAt > 6000) {
      gov.lastChangeAt = nowMs;
      gov.lastUpAt = nowMs;
      setQuality(qIdx + 1, true);
    }
  }

  function tick(now) {
    rafId = 0;
    if (!isActive()) return;

    const moving = isMoving();
    if (!moving && reducedMotion && !forceRedraw) return;

    const interval = 1000 / (moving ? (isUserDriven() ? Q.fps : Math.min(Q.fps, AUTO_ROTATE_MAX_FPS)) : Q.idleFps);
    const since = now - lastDrawT;
    if (!forceRedraw && since < interval - 2) {
      schedule(interval - since);
      return;
    }

    const dt = clamp(since, 4, 100);
    lastDrawT = now;
    forceRedraw = false;

    const t0 = performance.now();
    renderFrame(now, dt, moving);
    const cost = performance.now() - t0;

    if (moving && since < 250) governFrame(cost, since, interval, now);

    schedule(Math.max(0, interval - cost));
  }

  function initEngine() {
    const detected = detectInitialQuality();
    qualityForced = detected.forced;
    qCeiling = 3;
    qIdx = clamp(detected.idx, 0, 3);
    Q = QUALITY_LEVELS[qIdx];
    viewport.dataset.quality = String(qIdx);
    applyQualityTables();
    resizeCanvas();

    if (typeof window.ResizeObserver === 'function') {
      let ro = 0;
      new window.ResizeObserver(() => {
        if (ro) return;
        ro = requestAnimationFrame(() => { ro = 0; resizeCanvas(); });
      }).observe(viewport);
    } else {
      window.addEventListener('resize', resizeCanvas);
    }

    if (typeof window.IntersectionObserver === 'function') {
      new window.IntersectionObserver((entries) => {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) requestRedraw();
      }, { threshold: 0.01 }).observe(viewport);
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) requestRedraw();
    });
    window.addEventListener('ctec:themechange', invalidateBody);
    requestRedraw();
  }

  /* --------------------------------------------------------------------------
   * 5. ĐIỀU KHIỂN CỬ CHỈ:
   *  - Điện thoại: vuốt dọc chỉnh độ cao, vuốt ngang xoay 360°, chụm/kéo dãn zoom
   *  - Máy tính: click giữ dọc chỉnh độ cao, click giữ ngang xoay 360°, con lăn zoom
   * ------------------------------------------------------------------------ */
  const activePointers = new Map();
  let isDragging = false;
  let isPinching = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let lastDragX = 0;
  let lastDragY = 0;
  let dragMoved = false;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let pointerRect = null;

  const getPointerRect = () => pointerRect || (pointerRect = viewport.getBoundingClientRect());
  window.addEventListener('scroll', () => { pointerRect = null; }, { passive: true });

  function getPinchDistance() {
    const iter = activePointers.values();
    const p1 = iter.next().value;
    const p2 = iter.next().value;
    if (!p1 || !p2) return 0;
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  }

  // Chạm vào tán lá: tìm điểm (y, theta) trên mặt nón gần con trỏ nhất
  function hitTestTreeFoliage(px, py) {
    let best = null;
    let bestScore = Infinity;
    const axisPersp = camera.zoom;
    const yTol = 26 * Math.max(1, axisPersp * 0.75);

    for (let step = 0; step <= 90; step++) {
      const y = 0.06 + (step / 90) * 0.89;
      const r = getTreeRadiusAt(y) * 1.02;
      const centerSy = _cy - (y - _camY) * _scale * axisPersp;
      if (Math.abs(py - centerSy) > yTol) continue;

      const apparentHalfW = r * _scale * axisPersp;
      const dx = px - _cx;
      if (Math.abs(dx) <= apparentHalfW * 1.06) {
        const normX = clamp(dx / Math.max(12, apparentHalfW), -0.96, 0.96);
        const theta = normalizeAngle(Math.asin(normX) - camera.yaw);
        const p = projectInto(Math.sin(theta) * r, y, Math.cos(theta) * r);
        const dist = Math.hypot(px - p.sx, py - p.sy);
        if (dist < bestScore) {
          bestScore = dist;
          best = { y: Number(y.toFixed(3)), theta: Number(theta.toFixed(4)) };
        }
      }
    }
    return bestScore <= 38 ? best : null;
  }

  function hitTestScreenOrnament(px, py) {
    let best = -1;
    let bestRz = -Infinity;
    const n = Math.min(ornCount, ornRendered);
    for (let i = 0; i < n; i++) {
      const rz = ornRz[i];
      if (rz <= -0.1 || rz <= bestRz) continue;
      const dx = px - ornSx[i];
      const dy = py - ornSy[i];
      const hitR = Math.max(14, 10.5 * ornP[i] * 1.35);
      if (dx * dx + dy * dy <= hitR * hitR) { best = i; bestRz = rz; }
    }
    return best >= 0 ? ornaments[best] : null;
  }

  let hoverRaf = 0;
  let hoverX = 0;
  let hoverY = 0;
  let cursorMode = '';

  function setCursor(mode) {
    if (cursorMode === mode) return;
    cursorMode = mode;
    viewport.style.cursor = mode;
  }

  function runHover() {
    hoverRaf = 0;
    if (isDragging || isPinching) return;
    const hitOrn = hitTestScreenOrnament(hoverX, hoverY);
    const nextId = hitOrn ? hitOrn.id : null;
    if (hitOrn) {
      setCursor('pointer');
      showTooltip(hitOrn, hoverX, hoverY);
    } else {
      hideTooltip();
      setCursor(hitTestTreeFoliage(hoverX, hoverY) ? 'copy' : 'grab');
    }
    if (nextId !== hoveredOrnamentId) {
      hoveredOrnamentId = nextId;
      requestRedraw();
    }
  }

  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { viewport.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }

    camera.userInteracted = true;
    camera.targetYaw = null;
    camera.yawVelocity = 0;
    pointerRect = null;

    if (activePointers.size === 1) {
      isDragging = true;
      isPinching = false;
      dragMoved = false;
      dragStartX = lastDragX = e.clientX;
      dragStartY = lastDragY = e.clientY;
    } else if (activePointers.size === 2) {
      isDragging = false;
      isPinching = true;
      dragMoved = true;
      pinchStartDist = getPinchDistance();
      pinchStartZoom = camera.zoom;
      hideTooltip();
    }
    requestRedraw();
  });

  viewport.addEventListener('pointermove', (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Chụm – kéo dãn 2 ngón trên điện thoại để chỉnh độ zoom (chỉ bên ngoài bề mặt cây)
      if (isPinching && activePointers.size >= 2) {
        const dist = getPinchDistance();
        if (pinchStartDist > 8 && dist > 0) {
          const nextZoom = clamp(pinchStartZoom * (dist / pinchStartDist), MIN_ZOOM, getMaxZoomAt(camera.panY));
          camera.zoom = nextZoom;
          camera.targetZoom = nextZoom;
        }
        hideTooltip();
        requestRedraw(true);
        return;
      }

      // Kéo / vuốt ngang để xoay 360°, kéo / vuốt dọc để chỉnh độ cao
      if (isDragging && activePointers.size === 1) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) > 5) dragMoved = true;

        const zoomDamp = Math.max(0.85, camera.zoom * 0.78);
        const deltaYaw = (dx / (Math.max(260, viewW) * zoomDamp)) * Math.PI * 1.65;
        camera.yaw = normalizeAngle(camera.yaw + deltaYaw);
        camera.yawVelocity = deltaYaw * 0.45;

        const panStep = dy / Math.max(120, 0.68 * _scale * zoomDamp);
        camera.panY = clamp(camera.panY + panStep, 0, 1);
        camera.targetPanY = camera.panY;

        lastDragX = e.clientX;
        lastDragY = e.clientY;
        hideTooltip();
        requestRedraw(true);
        return;
      }
      return;
    }

    if (e.pointerType === 'touch') return;
    const rect = getPointerRect();
    hoverX = e.clientX - rect.left;
    hoverY = e.clientY - rect.top;
    if (!hoverRaf) hoverRaf = requestAnimationFrame(runHover);
  });

  function handlePointerEnd(e, isCancel) {
    activePointers.delete(e.pointerId);
    try { viewport.releasePointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }

    if (activePointers.size === 1) {
      const rem = activePointers.values().next().value;
      isPinching = false;
      isDragging = true;
      lastDragX = rem.x;
      lastDragY = rem.y;
      requestRedraw();
      return;
    }

    const wasTap = !isCancel && isDragging && !isPinching && !dragMoved;
    isDragging = false;
    isPinching = false;
    requestRedraw();

    if (wasTap) {
      pointerRect = null;
      const rect = getPointerRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      const hitOrn = hitTestScreenOrnament(px, py);
      if (hitOrn) {
        openViewModal(hitOrn);
        return;
      }

      const spot = hitTestTreeFoliage(px, py);
      if (spot) openComposeModal(spot);
    }
  }

  viewport.addEventListener('pointerup', (e) => handlePointerEnd(e, false));
  viewport.addEventListener('pointercancel', (e) => handlePointerEnd(e, true));

  viewport.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    if (hoveredOrnamentId !== null) {
      hoveredOrnamentId = null;
      requestRedraw();
    }
    hideTooltip();
  });

  // Lăn con lăn chuột trên máy tính để chỉnh độ zoom (chỉ bên ngoài bề mặt cây)
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.userInteracted = true;
    const zoomFactor = Math.exp(clamp(-e.deltaY * 0.0014, -0.35, 0.35));
    const maxZ = getMaxZoomAt(camera.targetPanY);
    camera.targetZoom = clamp(camera.targetZoom * zoomFactor, MIN_ZOOM, maxZ);
    hideTooltip();
    requestRedraw(true);
  }, { passive: false });

  viewport.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      camera.userInteracted = true;
      camera.targetYaw = null;
      camera.yawVelocity = -0.045;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      camera.userInteracted = true;
      camera.targetYaw = null;
      camera.yawVelocity = 0.045;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      camera.targetPanY = clamp(camera.targetPanY + 0.08, 0, 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      camera.targetPanY = clamp(camera.targetPanY - 0.08, 0, 1);
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      camera.targetZoom = clamp(camera.targetZoom * 1.15, MIN_ZOOM, getMaxZoomAt(camera.targetPanY));
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      camera.targetZoom = clamp(camera.targetZoom / 1.15, MIN_ZOOM, getMaxZoomAt(camera.targetPanY));
    } else {
      return;
    }
    requestRedraw();
  });

  /* --------------------------------------------------------------------------
   * 5b. NÚT NỔI TRONG KHUNG CÂY: TỰ XOAY · ĐẶT LẠI GÓC NHÌN
   *  Chỉ đọc/ghi các trường của `camera` (không đụng tới logic vẽ 3D).
   *  Tự xoay = chưa tương tác + có vận tốc nền (đúng trạng thái ban đầu của camera);
   *  kéo / vuốt / lăn chuột / phím sẽ tắt tự xoay như trước, nút phản ánh lại trạng thái đó.
   * ------------------------------------------------------------------------ */
  const AUTO_ROTATE_SPEED = 0.0022; // bằng yawVelocity ban đầu của camera
  const autoRotateBtn = document.getElementById('wtAutoRotateBtn');
  const resetViewBtn = document.getElementById('wtResetViewBtn');
  const viewControls = document.getElementById('wtViewControls');

  const isAutoRotating = () => !camera.userInteracted && camera.yawVelocity !== 0;

  function setAutoRotate(on) {
    if (on) {
      camera.userInteracted = false;
      camera.yawVelocity = AUTO_ROTATE_SPEED;
    } else {
      camera.userInteracted = true;
      camera.yawVelocity = 0;
    }
    syncViewButtons();
    requestRedraw();
  }

  function resetView() {
    camera.targetYaw = normalizeAngle(DEFAULT_VIEW.yaw);
    camera.targetPanY = DEFAULT_VIEW.panY;
    camera.targetZoom = DEFAULT_VIEW.zoom;
    // Đang tự xoay thì giữ vận tốc (tiếp tục xoay sau khi về góc mặc định); ngược lại dừng hẳn quán tính
    if (!isAutoRotating()) camera.yawVelocity = 0;
    hideTooltip();
    requestRedraw();
  }

  function setAttrIfChanged(el, name, value) {
    if (el.getAttribute(name) !== value) el.setAttribute(name, value);
  }

  function syncViewButtons() {
    if (!autoRotateBtn || !resetViewBtn) return;
    const on = isAutoRotating();
    setAttrIfChanged(autoRotateBtn, 'aria-pressed', String(on));
    setAttrIfChanged(autoRotateBtn, 'title', t(on ? 'viewAutoRotateOn' : 'viewAutoRotateOff'));
    setAttrIfChanged(autoRotateBtn, 'aria-label', t('viewAutoRotate'));
    setAttrIfChanged(resetViewBtn, 'title', t('viewReset'));
    setAttrIfChanged(resetViewBtn, 'aria-label', t('viewReset'));
  }

  if (viewControls && autoRotateBtn && resetViewBtn) {
    // Không để cú bấm/kéo trên cụm nút lọt xuống khung cây (tránh xoay, treo hay mở ornament nhầm)
    ['pointerdown', 'pointerup', 'pointercancel', 'pointermove', 'dblclick'].forEach((type) => {
      viewControls.addEventListener(type, (e) => e.stopPropagation());
    });
    viewControls.addEventListener('pointerenter', () => hideTooltip());

    autoRotateBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setAutoRotate(!isAutoRotating());
    });
    resetViewBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      resetView();
    });

    syncViewButtons();
    // Trạng thái tự xoay có thể đổi do cử chỉ của người dùng hoặc đổi ngôn ngữ → đồng bộ nhẹ nhàng (chỉ ghi DOM khi có thay đổi)
    setInterval(() => { if (!document.hidden) syncViewButtons(); }, 300);
  }

  function setActiveOrnament(id) {
    const prev = activeOrnamentId;
    activeOrnamentId = id;
    const grid = document.getElementById('wishesGrid');
    const cards = grid.children;
    for (let i = 0; i < cards.length; i++) {
      const el = cards[i];
      if (prev !== null && el.dataset.ornId === prev) el.classList.remove('is-highlighted');
      if (id !== null && el.dataset.ornId === id) el.classList.add('is-highlighted');
    }
  }

  function focusOrnamentOnTree(orn) {
    camera.userInteracted = true;
    camera.targetYaw = normalizeAngle(-orn.theta);
    camera.targetPanY = clamp(orn.y, 0.05, 0.95);
    setActiveOrnament(orn.id);
    requestRedraw();
  }

  /* --------------------------------------------------------------------------
   * 6. TOOLTIP, MODAL & QUẢN LÝ LỜI CHÚC TRÊN D1
   * ------------------------------------------------------------------------ */
  const tooltipEl = document.getElementById('hoverTooltip');
  const tooltipAuthorEl = document.getElementById('tooltipAuthor');
  const tooltipDeptEl = document.getElementById('tooltipDept');
  const tooltipPreviewEl = document.getElementById('tooltipPreview');
  let tooltipVisible = false;
  let tooltipKey = '';
  let tooltipPosX = NaN;
  let tooltipPosY = NaN;

  function showTooltip(orn, px, py) {
    // Chỉ ghi DOM khi nội dung / vị trí thật sự đổi (hover có thể chạy mỗi khung hình)
    const key = `${orn.id}|${lang}`;
    if (key !== tooltipKey) {
      tooltipKey = key;
      tooltipAuthorEl.textContent = senderLabel(orn.sender);
      tooltipDeptEl.textContent = getDeptDisplay(orn.dept);
      tooltipPreviewEl.textContent = orn.text;
    }
    const left = Math.min(viewW - 275, Math.max(12, px));
    const top = Math.min(viewH - 70, Math.max(50, py));
    if (left !== tooltipPosX || top !== tooltipPosY) {
      tooltipPosX = left;
      tooltipPosY = top;
      tooltipEl.style.left = `${left}px`;
      tooltipEl.style.top = `${top}px`;
    }
    if (!tooltipVisible) {
      tooltipVisible = true;
      tooltipEl.classList.remove('hidden');
    }
  }

  function hideTooltip() {
    if (!tooltipVisible) return;
    tooltipVisible = false;
    tooltipEl.classList.add('hidden');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('wtToast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function getDeptDisplay(deptKey) {
    if (deptKey === 'GUEST') return t('guestDept');
    return CTEC.getDeptLabel(deptKey, lang, false);
  }

  /* Chỉ nạp danh sách ban cho bộ lọc; ban của người gửi lấy từ tài khoản (xem paintComposeAccount) */
  function populateDeptSelects() {
    const filterSel = document.getElementById('deptFilterSelect');
    const prevFilter = filterSel.value || 'ALL';

    const deptOptionsHtml = CTEC.DEPARTMENTS.map(
      (d) => `<option value="${CTEC.escapeHtml(d.value)}">${CTEC.escapeHtml(CTEC.getDeptLabel(d.value, lang, false))}</option>`
    ).join('');

    filterSel.innerHTML =
      `<option value="ALL">${CTEC.escapeHtml(t('filterAllDepts'))}</option>` +
      deptOptionsHtml +
      `<option value="GUEST">${CTEC.escapeHtml(t('guestDept'))}</option>`;
    filterSel.value = prevFilter;
  }

  function renderStylePicker() {
    const grid = document.getElementById('stylePickerGrid');
    grid.innerHTML = ORNAMENT_STYLES.map((st) => {
      const selected = st.id === selectedStyleId ? 'is-selected' : '';
      const label = lang === 'en' ? st.en : st.vi;
      return `
        <button type="button" data-style-id="${st.id}" class="wt-style-option ${selected}">
          <span class="wt-style-dot" style="background: radial-gradient(circle at 30% 30%, ${st.highlight}, ${st.primary} 60%, ${st.shadow});">
            <i class="fa-solid ${st.icon}"></i>
          </span>
          <span>${CTEC.escapeHtml(label)}</span>
        </button>
      `;
    }).join('');
  }

  function formatSpotDescription(spot) {
    const tier = spot.y >= 0.68 ? t('tierTop') : spot.y >= 0.36 ? t('tierMid') : t('tierLow');
    const deg = Math.round((normalizeAngle(spot.theta) * 180) / Math.PI);
    return t('posFmt', { tier, deg });
  }

  function updateCharCounter() {
    const input = document.getElementById('wishTextInput');
    const counter = document.getElementById('charCounter');
    const len = input.value.length;
    counter.textContent = `${len} / ${MAX_WISH_CHARS}`;
    counter.classList.toggle('text-amber-600', len >= 450 && len < MAX_WISH_CHARS);
    counter.classList.toggle('text-red-600', len >= MAX_WISH_CHARS);
  }

  function setComposeBusy(busy, isEdit = false) {
    const btn = document.getElementById('submitOrnamentBtn');
    const lbl = document.getElementById('submitOrnamentLabel');
    btn.disabled = busy;
    btn.classList.toggle('opacity-60', busy);
    if (busy) {
      lbl.textContent = t('btnSaving');
    } else {
      lbl.textContent = isEdit ? t('btnSaveChanges') : t('btnHangOrnament');
    }
  }

  /* Ban của tài khoản đang đăng nhập (do server cấp qua CTEC.auth); không có thì coi là khách */
  function getAccountDept() {
    const auth = CTEC.auth;
    let dept = '';
    if (auth && typeof auth.getDept === 'function') {
      dept = auth.getDept();
    } else if (auth && typeof auth.getUser === 'function') {
      const u = auth.getUser();
      dept = (u && (u.deptKey || u.dept || u.department)) || '';
    }
    return String(dept || '').trim() || 'GUEST';
  }

  /* Người gửi trong hộp soạn: tên tài khoản (hoặc tên gốc khi đang sửa); chưa đăng nhập thì mời đăng nhập */
  function paintComposeAccount() {
    const editId = document.getElementById('editingOrnamentId').value;
    const state = CTEC.auth.getState();
    const needLogin = !editId && !state.loading && !state.user;
    document.getElementById('loginInvite').classList.toggle('hidden', !needLogin);
    document.getElementById('ornamentForm').classList.toggle('hidden', needLogin);
    document.getElementById('composeSpotCoords').classList.toggle('hidden', needLogin);
    document.getElementById('composeModalTitle').textContent =
      t(needLogin ? 'loginTitle' : editId ? 'modalEditTitle' : 'modalComposeTitle');
    document.getElementById('loginInviteText').textContent = t(state.offline ? 'loginUnknown' : 'loginInvite');

    const orn = editId ? ornaments.find((o) => o.id === editId) : null;
    let name = '…';
    if (editId) name = senderLabel(orn?.sender);
    else if (state.user) name = `@${state.user.username}`;
    document.getElementById('senderDisplay').textContent = name;

    // Ban chỉ đọc: khi sửa dùng ban đã lưu của lời chúc, khi soạn mới lấy từ tài khoản đăng nhập
    const deptKey = editId ? String(orn?.dept || 'GUEST') : getAccountDept();
    document.getElementById('senderDeptDisplay').innerHTML = deptBadgeHtml(deptKey);

    // Chưa biết đã đăng nhập hay chưa thì chưa cho gửi
    if (!editId) document.getElementById('submitOrnamentBtn').disabled = state.loading;
  }

  function openComposeModal(spot = null, existingOrn = null) {
    if (!existingOrn && ornaments.length >= MAX_ORNAMENTS) {
      showToast(t('errMaxReached'));
      return;
    }

    const errEl = document.getElementById('formErrorMsg');
    errEl.classList.add('hidden');
    setComposeBusy(false, !!existingOrn);

    if (existingOrn) {
      document.getElementById('editingOrnamentId').value = existingOrn.id;
      document.getElementById('wishTextInput').value = existingOrn.text;
      selectedStyleId = existingOrn.style;
      pendingSpot = { y: existingOrn.y, theta: existingOrn.theta };
    } else {
      document.getElementById('editingOrnamentId').value = '';
      document.getElementById('wishTextInput').value = '';
      pendingSpot = spot || {
        y: Number((0.18 + Math.random() * 0.68).toFixed(3)),
        theta: Number(normalizeAngle(-camera.yaw + (Math.random() - 0.5) * 0.9).toFixed(4))
      };
    }

    document.getElementById('composeSpotCoords').textContent = formatSpotDescription(pendingSpot);
    renderStylePicker();
    updateCharCounter();
    paintComposeAccount();
    document.getElementById('composeModal').classList.remove('hidden');
    document.getElementById('wishTextInput').focus();
  }

  function closeComposeModal() {
    document.getElementById('composeModal').classList.add('hidden');
  }

  let viewedOrnamentId = null;

  function deptBadgeHtml(dept) {
    return dept === 'GUEST'
      ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 bg-slate-100 text-slate-700">${CTEC.escapeHtml(t('guestDept'))}</span>`
      : CTEC.renderDeptBadge(dept, CTEC.getDeptLabel(dept, lang, false));
  }

  const ownerPillHtml = () =>
    `<span class="wt-owner-pill" title="${CTEC.escapeHtml(t('ownerHint'))}">${CTEC.escapeHtml(t('ownerBadge'))}</span>`;

  function refreshViewOwnership() {
    if (!viewedOrnamentId) return;
    const mine = isMine(viewedOrnamentId);
    const editBtn = document.getElementById('editViewedBtn');
    const delBtn = document.getElementById('deleteViewedBtn');
    const eIcon = editBtn.querySelector('i');
    const dIcon = delBtn.querySelector('i');
    if (eIcon) eIcon.className = mine ? 'fa-solid fa-pen' : 'fa-solid fa-lock';
    if (dIcon) dIcon.className = mine ? 'fa-solid fa-trash-can' : 'fa-solid fa-lock';
    editBtn.title = mine ? '' : t('lockedHint');
    delBtn.title = mine ? '' : t('lockedHint');

    const orn = ornaments.find((o) => o.id === viewedOrnamentId);
    if (orn) {
      document.getElementById('viewModalBadgeWrap').innerHTML =
        deptBadgeHtml(orn.dept) + (mine ? ` ${ownerPillHtml()}` : '');
    }
  }

  function openViewModal(orn) {
    viewedOrnamentId = orn.id;
    focusOrnamentOnTree(orn);

    const styleObj = ORNAMENT_STYLES.find((s) => s.id === orn.style) || ORNAMENT_STYLES[0];
    const swatch = document.getElementById('viewStyleSwatch');
    swatch.style.background = `radial-gradient(circle at 30% 30%, ${styleObj.highlight}, ${styleObj.primary} 60%, ${styleObj.shadow})`;
    swatch.innerHTML = `<i class="fa-solid ${styleObj.icon}"></i>`;

    document.getElementById('viewModalAuthor').textContent = senderLabel(orn.sender);
    document.getElementById('viewModalText').textContent = orn.text;
    document.getElementById('viewModalMeta').textContent = formatSpotDescription(orn);
    refreshViewOwnership();
    document.getElementById('viewModal').classList.remove('hidden');
  }

  function closeViewModal() {
    document.getElementById('viewModal').classList.add('hidden');
  }

  /* --------------------------------------------------------------------------
   * Danh sách lời chúc: phân trang + chỉ mục tìm kiếm dựng sẵn
   * ------------------------------------------------------------------------ */
  let visibleLimit = PAGE_SIZE;
  let filteredList = [];
  const deptNormCache = { lang: '', map: {} };

  function deptNorm(dept) {
    if (deptNormCache.lang !== lang) { deptNormCache.lang = lang; deptNormCache.map = {}; }
    let v = deptNormCache.map[dept];
    if (v === undefined) v = deptNormCache.map[dept] = CTEC.normText(getDeptDisplay(dept));
    return v;
  }

  function getFilteredOrnaments() {
    const q = CTEC.normText(document.getElementById('wishSearchInput').value);
    const deptFilter = document.getElementById('deptFilterSelect').value;
    const out = [];
    if (q) ensureSearchIndex();
    for (let i = ornaments.length - 1; i >= 0; i--) {
      const orn = ornaments[i];
      if (deptFilter && deptFilter !== 'ALL' && orn.dept !== deptFilter) continue;
      if (q && `${searchIndex.get(orn.id) || ''} ${deptNorm(orn.dept)}`.indexOf(q) === -1) continue;
      out.push(orn);
    }
    return out;
  }

  function cardHtml(orn) {
    const styleObj = ORNAMENT_STYLES.find((s) => s.id === orn.style) || ORNAMENT_STYLES[0];
    const isHi = orn.id === activeOrnamentId ? 'is-highlighted' : '';
    const deg = Math.round((normalizeAngle(orn.theta) * 180) / Math.PI);
    return `
        <article data-orn-id="${CTEC.escapeHtml(orn.id)}" class="wt-wish-card ${isHi}">
          <div>
            <div class="flex items-start justify-between gap-2.5">
              <div class="flex items-center gap-2.5 min-w-0">
                <span class="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs shrink-0"
                      style="background: radial-gradient(circle at 30% 30%, ${styleObj.highlight}, ${styleObj.primary} 60%, ${styleObj.shadow});">
                  <i class="fa-solid ${styleObj.icon}"></i>
                </span>
                <div class="min-w-0">
                  <h3 class="text-sm font-bold text-slate-900 truncate">${CTEC.escapeHtml(senderLabel(orn.sender))}</h3>
                  <div class="mt-0.5">${deptBadgeHtml(orn.dept)}${isMine(orn.id) ? ` ${ownerPillHtml()}` : ''}</div>
                </div>
              </div>
              <span class="text-[11px] font-semibold text-slate-400 shrink-0">${deg}°</span>
            </div>

            <p class="mt-3 text-xs sm:text-sm text-slate-700 whitespace-pre-wrap break-words leading-relaxed">${CTEC.escapeHtml(orn.text)}</p>
          </div>

          <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>${CTEC.escapeHtml(formatSpotDescription(orn))}</span>
            <span class="font-semibold text-indigo-600">${orn.text.length}/${MAX_WISH_CHARS}</span>
          </div>
        </article>
      `;
  }

  function updateLoadMore(remaining) {
    const wrap = document.getElementById('wishesMoreWrap');
    if (!wrap) return;
    if (remaining > 0) {
      document.getElementById('loadMoreLabel').textContent =
        t('btnLoadMore', { n: remaining.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN') });
      wrap.classList.remove('hidden');
    } else {
      wrap.classList.add('hidden');
    }
  }

  function renderWishList(opts) {
    if (opts && opts.resetLimit) visibleLimit = PAGE_SIZE;

    const grid = document.getElementById('wishesGrid');
    const empty = document.getElementById('wishesEmptyState');
    document.getElementById('ornamentCountText').textContent =
      t('countFmt', { n: ornaments.length.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN') });

    filteredList = getFilteredOrnaments();

    if (!filteredList.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      updateLoadMore(0);
      return;
    }

    empty.classList.add('hidden');
    const shown = filteredList.slice(0, visibleLimit);
    grid.innerHTML = shown.map(cardHtml).join('');
    updateLoadMore(filteredList.length - shown.length);
  }

  function showMoreWishes() {
    const grid = document.getElementById('wishesGrid');
    const from = grid.children.length;
    const to = Math.min(filteredList.length, from + PAGE_SIZE);
    grid.insertAdjacentHTML('beforeend', filteredList.slice(from, to).map(cardHtml).join(''));
    visibleLimit = to;
    updateLoadMore(filteredList.length - to);
  }

  /* --------------------------------------------------------------------------
   * 7. ĐỒNG BỘ SONG NGỮ & SỰ KIỆN DOM
   * ------------------------------------------------------------------------ */
  function applyLanguage(nextLang) {
    lang = nextLang === 'en' ? 'en' : 'vi';
    document.documentElement.lang = lang;
    document.title = t('pageTitle');

    const back = document.getElementById('backBtn');
    if (back) {
      back.title = t('backTitle');
      back.setAttribute('aria-label', t('backTitle'));
    }
    const home = document.getElementById('homeLink');
    if (home) home.title = t('homeTitle');
    const brand = document.getElementById('brandTitle');
    if (brand) brand.textContent = t('brandTitle');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const val = t(el.getAttribute('data-i18n'));
      if (val) el.textContent = val;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const val = t(el.getAttribute('data-i18n-placeholder'));
      if (val) el.placeholder = val;
    });

    populateDeptSelects();
    renderStylePicker();
    renderWishList({ resetLimit: true });
    refreshViewOwnership();
  }

  let pollDelay = POLL_MIN_MS;
  let pollTimer = 0;
  const anyModalOpen = () =>
    !document.getElementById('composeModal').classList.contains('hidden') ||
    !document.getElementById('viewModal').classList.contains('hidden');

  function schedulePoll() {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(async () => {
      if (!document.hidden && !anyModalOpen()) {
        const changed = await syncFromD1();
        pollDelay = changed ? POLL_MIN_MS : Math.min(POLL_MAX_MS, Math.round(pollDelay * 1.5));
      }
      schedulePoll();
    }, pollDelay);
  }

  function bindEvents() {
    document.getElementById('refreshTreeBtn').addEventListener('click', async () => {
      pollDelay = POLL_MIN_MS;
      await syncFromD1({ manual: true });
      loadMineIds();
    });

    document.getElementById('toggleGuidesBtn').addEventListener('click', (e) => {
      showSpotGuides = !showSpotGuides;
      e.currentTarget.setAttribute('aria-pressed', String(showSpotGuides));
      requestRedraw();
    });

    document.getElementById('openNewWishBtn').addEventListener('click', () => openComposeModal());
    document.getElementById('closeComposeModalBtn').addEventListener('click', closeComposeModal);
    document.getElementById('cancelComposeBtn').addEventListener('click', closeComposeModal);

    document.getElementById('composeModal').addEventListener('click', (e) => {
      if (e.target.id === 'composeModal') closeComposeModal();
    });

    document.getElementById('stylePickerGrid').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-style-id]');
      if (!btn) return;
      selectedStyleId = btn.dataset.styleId;
      renderStylePicker();
    });

    document.getElementById('wishTextInput').addEventListener('input', updateCharCounter);

    document.getElementById('ornamentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('formErrorMsg');
      errEl.classList.add('hidden');

      const editId = document.getElementById('editingOrnamentId').value;
      const rawText = document.getElementById('wishTextInput').value.trim();

      if (!editId) {
        const { loading, user } = CTEC.auth.getState();
        if (loading || !user) { paintComposeAccount(); return; }
      }

      if (!rawText) {
        errEl.textContent = t('errEmptyWish');
        errEl.classList.remove('hidden');
        return;
      }
      if (rawText.length > MAX_WISH_CHARS) {
        errEl.textContent = t('errTooLong');
        errEl.classList.remove('hidden');
        return;
      }

      setComposeBusy(true, !!editId);

      try {
        if (editId) {
          const res = await mutateOrnamentOnD1(editId, 'PUT', {
            style: selectedStyleId,
            text: rawText
          });
          const updated = normalizeOrnamentList([res.ornament])[0];
          const next = ornaments.slice();
          const idx = next.findIndex((o) => o.id === editId);
          if (idx !== -1 && updated) next[idx] = updated;
          setOrnaments(next);
          markLocalChange();
          scheduleCacheWrite();
          if (updated) focusOrnamentOnTree(updated);
          closeComposeModal();
          showToast(t('toastUpdated'));
          return;
        }

        if (ornaments.length >= MAX_ORNAMENTS) {
          errEl.textContent = t('errMaxReached');
          errEl.classList.remove('hidden');
          return;
        }

        const created = await createOrnamentOnD1({
          style: selectedStyleId,
          y: pendingSpot.y,
          theta: pendingSpot.theta,
          text: rawText
        });

        setOrnaments(ornaments.concat(created));
        markLocalChange();
        scheduleCacheWrite();
        pollDelay = POLL_MIN_MS;
        setSyncIndicator('online');
        focusOrnamentOnTree(created);
        closeComposeModal();
        showToast(t('toastAdded'));
      } catch (err) {
        // Phiên hết hạn giữa chừng → đọc lại phiên, hộp soạn chuyển sang lời mời đăng nhập
        if (err && err.status === 401 && !editId) await CTEC.auth.refresh();
        errEl.textContent = (err && err.message) || 'Error saving to D1';
        errEl.classList.remove('hidden');
      } finally {
        setComposeBusy(false, !!editId);
      }
    });

    document.getElementById('closeViewModalBtn').addEventListener('click', closeViewModal);
    document.getElementById('viewModal').addEventListener('click', (e) => {
      if (e.target.id === 'viewModal') closeViewModal();
    });

    document.getElementById('editViewedBtn').addEventListener('click', async () => {
      const orn = ornaments.find((o) => o.id === viewedOrnamentId);
      if (!orn) return;
      if (!(await ensureCanModify(orn.id))) return;
      refreshViewOwnership();
      closeViewModal();
      openComposeModal(null, orn);
    });

    document.getElementById('deleteViewedBtn').addEventListener('click', async () => {
      if (!viewedOrnamentId) return;
      const targetId = viewedOrnamentId;
      if (!(await ensureCanModify(targetId))) return;
      if (!window.confirm(t('confirmRemoveOne'))) return;

      try {
        await mutateOrnamentOnD1(targetId, 'DELETE');
        removeLegacyToken(targetId);
        mineIds.delete(targetId);
        if (activeOrnamentId === targetId) activeOrnamentId = null;
        viewedOrnamentId = null;
        setOrnaments(ornaments.filter((o) => o.id !== targetId));
        markLocalChange();
        scheduleCacheWrite();
        closeViewModal();
        showToast(t('toastRemoved'));
      } catch (err) {
        showToast((err && err.message) || 'Delete failed');
      }
    });

    document.getElementById('wishesGrid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-orn-id]');
      if (!card) return;
      const orn = ornaments.find((o) => o.id === card.dataset.ornId);
      if (orn) {
        openViewModal(orn);
        viewport.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    const moreBtn = document.getElementById('loadMoreBtn');
    if (moreBtn) moreBtn.addEventListener('click', showMoreWishes);

    let searchTimer = 0;
    document.getElementById('wishSearchInput').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderWishList({ resetLimit: true }), 160);
    });
    document.getElementById('deptFilterSelect').addEventListener('change', () => renderWishList({ resetLimit: true }));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeComposeModal();
        closeViewModal();
      }
    });

    window.addEventListener('ctec:langchange', (e) => {
      applyLanguage(e.detail.lang);
      if (!document.getElementById('composeModal').classList.contains('hidden')) paintComposeAccount();
    });
    window.addEventListener('ctec:authchange', () => {
      if (!document.getElementById('composeModal').classList.contains('hidden')) paintComposeAccount();
    });

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - lastSyncAt > 15000 && !anyModalOpen()) syncFromD1();
    });
  }

  /* --------------------------------------------------------------------------
   * 8. KHỞI TẠO
   * ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    // applyLanguage trước (danh sách còn rỗng nên rẻ), rồi nạp bản đệm đúng 1 lần → danh sách chỉ dựng 1 lần lúc khởi động
    applyLanguage(CTEC.getSavedLang());
    const cached = readCachedOrnaments();
    if (cached.length) {
      lastEtag = readCachedEtag();
      setOrnaments(cached);
    }
    initEngine();
    syncFromD1();
    loadMineIds();
    schedulePoll();
  });
})();
