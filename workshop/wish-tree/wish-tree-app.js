/* ============================================================================
 * CTEC Wish Tree — wish-tree-app.js (Cloudflare D1 Edition)
 * ----------------------------------------------------------------------------
 * Cây thông Giáng Sinh 3D tương tác đồng bộ thời gian thực qua Cloudflare Worker + D1:
 *  - Xoay 3D 360° thuận & ngược chiều kim đồng hồ (kéo ngang + quán tính, phím ← →)
 *  - Cuộn con lăn chuột để di chuyển góc nhìn lên cao / xuống thấp (đỉnh sao ↔ gốc cây)
 *  - Chạm/click trực tiếp lên tán lá 3D để chọn vị trí treo ornaments
 *  - Mỗi ornament chứa 1 lời chúc dạng text tối đa 500 ký tự; tối đa 1.000 ornaments
 *  - Đồng bộ trực tiếp với Cloudflare D1 qua CTEC.API_BASE_URL (/api/wish-tree)
 *    để mọi người dùng đều xem được lời chúc của nhau; kèm bộ nhớ đệm offline dự phòng.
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
  const EDIT_TOKENS_KEY = 'ctec_wish_tree_edit_tokens_v1';
  const AUTO_POLL_MS = 20000;
  const TWO_PI = Math.PI * 2;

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
      heroDesc: 'Kéo ngang để xoay cây thông 3D 360°, lăn con lăn chuột để di chuyển góc nhìn lên cao hoặc xuống thấp, và chạm trực tiếp lên tán lá để treo lời chúc của bạn.',
      btnRefresh: 'Làm mới',
      btnGuides: 'Gợi ý vị trí treo',
      btnAddOrnament: 'Treo lời chúc mới',
      hintDrag: 'Kéo ngang / phím ← → để xoay 360°',
      hintWheel: 'Cuộn con lăn chuột / phím ↑ ↓ để lên cao · xuống thấp',
      hintClick: 'Bấm lên tán thông để chọn vị trí treo ornament',
      dirTitle: 'Danh sách Lời chúc trên Cây',
      dirSubtitle: 'Bấm vào một thẻ lời chúc để xoay cây thông tới đúng vị trí ornament đó.',
      btnExport: 'Xuất JSON',
      btnImport: 'Nhập JSON',
      btnClearAll: 'Xóa tất cả',
      searchPlaceholder: 'Tìm theo tên người gửi hoặc nội dung lời chúc...',
      filterAllDepts: 'Tất cả các ban & khách mời',
      guestDept: 'Khách mời / Cựu thành viên',
      emptyTitle: 'Chưa có lời chúc phù hợp',
      emptyDesc: 'Hãy bấm trực tiếp lên tán cây thông phía trên để treo ornament đầu tiên!',
      modalComposeTitle: 'Treo Ornament Lời Chúc',
      modalEditTitle: 'Chỉnh sửa Lời Chúc',
      labelStyle: 'Chọn mẫu ornament trang trí',
      labelSender: 'Tên người gửi',
      senderPlaceholder: 'VD: Minh Duy (hoặc để trống)',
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
      toastCleared: 'Đã xóa toàn bộ ornaments trên D1.',
      toastImported: 'Đã nhập {n} ornaments lên Cloudflare D1.',
      toastImportErr: 'Tệp JSON không hợp lệ hoặc lỗi đồng bộ.',
      confirmClearAll: 'Bạn có chắc muốn gỡ toàn bộ ornaments trên cây thông (yêu cầu mã quản trị)?',
      confirmRemoveOne: 'Gỡ ornament lời chúc này khỏi cây thông?',
      footerText: 'Cây Thông Lời Chúc CTEC | Chau Thanh High School English Club'
    },
    en: {
      pageTitle: 'Christmas Wish Tree - Chau Thanh High School English Club (CTEC)',
      backTitle: 'Back to CTEC Workshop',
      homeTitle: 'Back to CTEC Workshop',
      brandTitle: 'CTEC Wish Tree',
      heroBadge: 'Booth 01 · Interactive Festive Space',
      heroTitle: 'CTEC Christmas Wish Tree',
      heroDesc: 'Drag horizontally to rotate the 3D tree 360°, scroll the mouse wheel to pan up or down, and click directly on the pine branches to hang your wish ornament.',
      btnRefresh: 'Refresh',
      btnGuides: 'Suggested spots',
      btnAddOrnament: 'Hang new wish',
      hintDrag: 'Drag horizontally / ← → keys to rotate 360°',
      hintWheel: 'Mouse wheel / ↑ ↓ keys to pan up · down',
      hintClick: 'Click anywhere on the foliage to place an ornament',
      dirTitle: 'Wishes Hanging on the Tree',
      dirSubtitle: 'Click any wish card to rotate the 3D tree directly to that ornament.',
      btnExport: 'Export JSON',
      btnImport: 'Import JSON',
      btnClearAll: 'Clear all',
      searchPlaceholder: 'Search by sender name or wish message...',
      filterAllDepts: 'All departments & guests',
      guestDept: 'Guest / Alumni',
      emptyTitle: 'No matching wishes found',
      emptyDesc: 'Click directly on the Christmas tree above to hang the first ornament!',
      modalComposeTitle: 'Hang a Wish Ornament',
      modalEditTitle: 'Edit Wish Ornament',
      labelStyle: 'Choose ornament style',
      labelSender: 'Sender name',
      senderPlaceholder: 'e.g., Devlin Nguyen (optional)',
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
      toastCleared: 'All ornaments cleared from D1.',
      toastImported: 'Imported {n} ornaments to Cloudflare D1.',
      toastImportErr: 'Invalid JSON file or sync error.',
      confirmClearAll: 'Remove all ornaments from the D1 Christmas tree (requires admin token)?',
      confirmRemoveOne: 'Remove this wish ornament from the tree?',
      footerText: 'CTEC Christmas Wish Tree | Chau Thanh High School English Club'
    }
  };

  let lang = CTEC.getSavedLang();
  const t = (key, vars = {}) => {
    const str = (I18N[lang] && I18N[lang][key]) || I18N.vi[key] || key;
    return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  };

  /* --------------------------------------------------------------------------
   * 2. ĐỒNG BỘ DỮ LIỆU CLOUDFLARE D1 + BỘ NHỚ ĐỆM LOCALSTORAGE
   * ------------------------------------------------------------------------ */
  let ornaments = [];
  let selectedStyleId = 'ruby';
  let pendingSpot = { y: 0.52, theta: 0 };
  let activeOrnamentId = null;
  let hoveredOrnamentId = null;
  let showSpotGuides = false;
  let isSyncing = false;

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const normalizeAngle = (a) => ((a % TWO_PI) + TWO_PI) % TWO_PI;

  function normalizeOrnamentList(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item.text === 'string' && item.text.trim())
      .slice(0, MAX_ORNAMENTS)
      .map((item, idx) => ({
        id: String(item.id || `orn-${Date.now()}-${idx}`),
        sender: String(item.sender || '').trim().slice(0, 60),
        dept: String(item.dept || 'GUEST'),
        style: ORNAMENT_STYLES.some((s) => s.id === item.style) ? item.style : 'ruby',
        y: clamp(Number(item.y) || 0.5, 0.06, 0.94),
        theta: normalizeAngle(Number(item.theta) || 0),
        text: String(item.text).trim().slice(0, MAX_WISH_CHARS),
        createdAt: Number(item.createdAt || item.created_at) || Date.now()
      }));
  }

  function readCachedOrnaments() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? normalizeOrnamentList(JSON.parse(raw)) : [];
    } catch (_) {
      return [];
    }
  }

  function writeCachedOrnaments(list) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(list));
    } catch (_) { /* bỏ qua */ }
  }

  function getSavedEditTokens() {
    try {
      const raw = localStorage.getItem(EDIT_TOKENS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveEditToken(id, token) {
    if (!id || !token) return;
    try {
      const map = getSavedEditTokens();
      map[id] = token;
      localStorage.setItem(EDIT_TOKENS_KEY, JSON.stringify(map));
    } catch (_) { /* bỏ qua */ }
  }

  function removeEditToken(id) {
    try {
      const map = getSavedEditTokens();
      delete map[id];
      localStorage.setItem(EDIT_TOKENS_KEY, JSON.stringify(map));
    } catch (_) { /* bỏ qua */ }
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
      icon?.classList.add('fa-spin');
    } else if (state === 'online') {
      dot.className = 'inline-block w-2 h-2 rounded-full bg-emerald-500';
      label.className = 'text-[11px] font-medium text-emerald-600';
      label.textContent = t('statusOnline');
      icon?.classList.remove('fa-spin');
    } else {
      dot.className = 'inline-block w-2 h-2 rounded-full bg-slate-400';
      label.className = 'text-[11px] font-medium text-slate-500';
      label.textContent = t('statusOffline');
      icon?.classList.remove('fa-spin');
    }
  }

  async function syncFromD1({ manual = false } = {}) {
    if (isSyncing) return;
    isSyncing = true;
    setSyncIndicator('syncing');

    try {
      const data = await CTEC.fetchWorkerJson('/api/wish-tree', { fresh: true });
      ornaments = normalizeOrnamentList(data.ornaments);
      writeCachedOrnaments(ornaments);
      renderWishList();
      setSyncIndicator('online');
      if (manual) showToast(t('toastSynced'));
    } catch (_) {
      if (!ornaments.length) {
        ornaments = readCachedOrnaments();
        renderWishList();
      }
      setSyncIndicator('offline');
    } finally {
      isSyncing = false;
    }
  }

  async function createOrnamentOnD1(payload) {
    const res = await fetch(`${CTEC.API_BASE_URL}/api/wish-tree`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store'
    });
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    if (data.editToken && data.ornament?.id) {
      saveEditToken(data.ornament.id, data.editToken);
    }
    return normalizeOrnamentList([data.ornament])[0];
  }

  async function mutateOrnamentOnD1(id, method, body = undefined) {
    const tokens = getSavedEditTokens();
    const editToken = tokens[id] || '';
    const adminToken = typeof CTEC.getAdminToken === 'function' ? CTEC.getAdminToken() : '';

    // Ưu tiên dùng editToken của chính người tạo; nếu không có thì dùng luồng adminWorkerJson (hỏi ADMIN_TOKEN)
    if (editToken || adminToken) {
      const headers = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (editToken) headers['X-Edit-Token'] = editToken;
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;

      const res = await fetch(`${CTEC.API_BASE_URL}/api/wish-tree/${encodeURIComponent(id)}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: 'no-store'
      });
      let data = null;
      try { data = await res.json(); } catch (_) {}
      if (res.ok && data?.ok) return data;
      if (res.status !== 401) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
    }

    // Không phải chủ note -> xác thực bằng ADMIN_TOKEN
    return CTEC.adminWorkerJson(`/api/wish-tree/${encodeURIComponent(id)}`, {
      method,
      body
    });
  }

  async function replaceAllOrnamentsOnD1(nextList) {
    return CTEC.adminWorkerJson('/api/admin/wish-tree/replace', {
      method: 'POST',
      body: { ornaments: nextList }
    });
  }

  /* --------------------------------------------------------------------------
   * 3. TOÁN HỌC 3D & HÌNH HỌC CÂY THÔNG GIÁNG SINH (NHIỀU TẦNG CÀNH RỦ)
   * ------------------------------------------------------------------------
   * Cây gồm TREE_TIERS tầng cành. Mỗi tầng là một "váy" lá: rộng nhất ở mép dưới (hem),
   * thu dần vào phía trên rồi bị tầng kế tiếp phủ lên, tạo dáng nón nhiều lớp như cây thông thật.
   * getTreeRadiusAt(y) trả về bán kính bề mặt ngoài của tán lá và được dùng chung cho:
   * vẽ cành, treo ornament, hit-test... nên các lời chúc đã lưu vẫn bám đúng lên tán cây.
   * Chỉ cần chỉnh 5 hằng số dưới đây để đổi dáng cây (số tầng, độ bè, độ rủ của mép tầng).
   * ------------------------------------------------------------------------ */
  const TREE_TIERS = 8;          // số tầng cành
  const TREE_BASE_Y = 0.04;      // cao độ mép dưới của tầng thấp nhất
  const TREE_APEX_Y = 1.0;       // cao độ ngọn cây
  const TREE_BASE_R = 0.56;      // bán kính mép tầng thấp nhất (độ bè của cây)
  const TREE_HEM_INSET = 0.42;   // tầng thu vào bao nhiêu % bán kính khi đi từ mép dưới lên mép trên

  // Mép dưới từng tầng: các tầng thấp dần về phía ngọn. TIER_Y[TREE_TIERS] = ngọn cây
  const TIER_Y = Array.from({ length: TREE_TIERS + 1 }, (_, k) =>
    TREE_BASE_Y + (TREE_APEX_Y - TREE_BASE_Y) * (1 - Math.pow(1 - k / TREE_TIERS, 1.18))
  );

  // Đường chóp nón trơn đi qua các mép tầng
  const treeCone = (y) => {
    const f = clamp((y - TREE_BASE_Y) / (TREE_APEX_Y - TREE_BASE_Y), 0, 1);
    return TREE_BASE_R * Math.pow(1 - f, 0.92) + 0.008;
  };

  function tierIndexAt(y) {
    for (let k = TREE_TIERS - 1; k > 0; k--) if (y >= TIER_Y[k]) return k;
    return 0;
  }

  // Bán kính bề mặt ngoài tại cao độ y (răng cưa: rộng ở mép dưới mỗi tầng, hẹp lại ở phía trên)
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

  // Một cành thông: đường cong rủ từ thân ra mép tầng + mảng lá + các sợi kim lá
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
        rx: Math.sin(a), rz: Math.cos(a),      // hướng xuyên tâm
        tx: Math.cos(a), tz: -Math.sin(a),     // hướng tiếp tuyến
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

      // 2 lớp cành mỗi tầng: lớp ngoài tạo mép tầng, lớp trong (so le) lấp khoảng hở
      for (let layer = 0; layer < 2; layer++) {
        const rScale = layer === 0 ? 1 : 0.88;
        const yTip = y0 + (layer === 0 ? 0 : span * 0.32);
        for (let i = 0; i < count; i++) {
          const theta = ((i + (layer ? 0.5 : 0)) / count) * TWO_PI + k * 0.7 + (rand() - 0.5) * 0.12;
          const tipR = R * rScale * (0.94 + rand() * 0.1);
          const tipY = yTip + (rand() - 0.5) * 0.012;
          const rootY = Math.min(tipY + span * 1.65, TREE_APEX_Y - 0.01);
          const halfW = clamp(0.74 * (TWO_PI * tipR) / count, 0.018, 0.075);
          fronds.push(buildFrond(theta, tipR, tipY, rootY, halfW, rand, k * 0.06 - (layer ? 0.02 : 0)));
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

    // Dây trang trí quấn quanh cây: chuỗi hạt vàng + chuỗi quả mọng đỏ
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

    // Đèn đom đóm ánh sáng ấm rải trên tán lá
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

    // Hộp quà đặt quanh gốc (nằm ngoài mép tầng thấp nhất)
    const gifts = [
      { angle: 0.45, dist: 0.70, w: 0.24, h: 0.18, d: 0.24, box: '#dc2626', ribbon: '#facc15' },
      { angle: 1.95, dist: 0.74, w: 0.28, h: 0.15, d: 0.22, box: '#059669', ribbon: '#f8fafc' },
      { angle: 3.55, dist: 0.68, w: 0.22, h: 0.21, d: 0.22, box: '#2563eb', ribbon: '#fde047' },
      { angle: 5.05, dist: 0.73, w: 0.25, h: 0.16, d: 0.25, box: '#d97706', ribbon: '#ffffff' }
    ];

    const snowflakes = Array.from({ length: 55 }, (_, i) => ({
      x: (((i * 73) % 100) / 50 - 1) * 1.85,
      y: ((i * 29) % 100) / 100 * 1.55 - 0.25,
      z: (((i * 47) % 100) / 50 - 1) * 1.6,
      r: 1.2 + (i % 3) * 0.8,
      speed: 0.04 + (i % 5) * 0.015,
      drift: i * 0.7
    }));

    return { fronds, garland, lights, gifts, guideSpots, snowflakes };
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
   * 4. ENGINE KẾT XUẤT 3D & TƯƠNG TÁC CANVAS
   * ------------------------------------------------------------------------ */
  const camera = {
    yaw: 0.35,
    yawVelocity: 0.0022,
    userInteracted: false,
    panY: 0.50,
    targetPanY: 0.50,
    targetYaw: null,
    focal: 3.2
  };

  const canvas = document.getElementById('wishTreeCanvas');
  const viewport = document.getElementById('treeViewport');
  const ctx = canvas.getContext('2d');

  let viewW = 800;
  let viewH = 560;
  let screenOrnaments = [];

  function resizeCanvas() {
    const rect = viewport.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(300, rect.width);
    viewH = Math.max(360, rect.height);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function project3D(x, y, z, yaw, scalePx, centerX, centerY, camY) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const rx = x * cosY + z * sinY;
    const rz = -x * sinY + z * cosY;
    const ry = y - camY;

    const depth = camera.focal - rz;
    const persp = camera.focal / Math.max(0.8, depth);
    return {
      sx: centerX + rx * scalePx * persp,
      sy: centerY - ry * scalePx * persp,
      rz,
      persp
    };
  }

  /* Phép chiếu nhanh: thiết lập 1 lần mỗi khung hình rồi gọi projectInto() cho hàng nghìn điểm */
  const proj = { sx: 0, sy: 0, rz: 0, persp: 1 };
  let _cosY = 1, _sinY = 0, _scale = 1, _cx = 0, _cy = 0, _camY = 0;

  function setProjection(yaw, scalePx, centerX, centerY, camY) {
    _cosY = Math.cos(yaw);
    _sinY = Math.sin(yaw);
    _scale = scalePx;
    _cx = centerX;
    _cy = centerY;
    _camY = camY;
  }

  function projectInto(x, y, z) {
    const rx = x * _cosY + z * _sinY;
    const rz = -x * _sinY + z * _cosY;
    const persp = camera.focal / Math.max(0.8, camera.focal - rz);
    proj.sx = _cx + rx * _scale * persp;
    proj.sy = _cy - (y - _camY) * _scale * persp;
    proj.rz = rz;
    proj.persp = persp;
    return proj;
  }

  const NEEDLE_BUF = new Float32Array(4 * 40);
  const CORE_STEPS = 72;
  const CORE_L = new Float32Array(CORE_STEPS + 1);
  const CORE_R = new Float32Array(CORE_STEPS + 1);
  const CORE_Y = new Float32Array(CORE_STEPS + 1);

  // Lõi tối bên trong tán lá: tạo chiều sâu, không để lộ khoảng trống giữa các cành
  function drawTreeCore(pal) {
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
    ctx.beginPath();
    ctx.moveTo(CORE_L[0], CORE_Y[0]);
    for (let i = 1; i <= CORE_STEPS; i++) ctx.lineTo(CORE_L[i], CORE_Y[i]);
    for (let i = CORE_STEPS; i >= 0; i--) ctx.lineTo(CORE_R[i], CORE_Y[i]);
    ctx.closePath();
    ctx.fillStyle = pal.core;
    ctx.fill();
  }

  // Chân đế bọc vải nhung đỏ ở gốc cây
  function drawTreeStand(yaw) {
    const top = projectInto(0, 0.035, 0);
    const topSx = top.sx, topSy = top.sy, topP = top.persp;
    const bot = projectInto(0, -0.14, 0);
    const botSx = bot.sx, botSy = bot.sy, botP = bot.persp;

    const rxT = 0.2 * _scale * topP;
    const rxB = 0.23 * _scale * botP;
    const ryT = rxT * 0.26;
    const ryB = rxB * 0.26;

    const g = ctx.createLinearGradient(botSx - rxB, 0, botSx + rxB, 0);
    g.addColorStop(0, '#3b060d');
    g.addColorStop(0.3, '#8a1623');
    g.addColorStop(0.55, '#6e101b');
    g.addColorStop(1, '#2f040a');

    ctx.beginPath();
    ctx.moveTo(topSx - rxT, topSy);
    ctx.lineTo(botSx - rxB, botSy);
    ctx.ellipse(botSx, botSy, rxB, ryB, 0, Math.PI, 0, true);
    ctx.lineTo(topSx + rxT, topSy);
    ctx.ellipse(topSx, topSy, rxT, ryT, 0, 0, Math.PI, false);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();

    ctx.strokeStyle = 'rgba(25, 2, 6, 0.38)';
    ctx.lineWidth = 1.4;
    for (let r = 0; r < 12; r++) {
      const ang = normalizeAngle((r / 12) * TWO_PI + yaw);
      if (Math.cos(ang) > -0.1) {
        const off = Math.sin(ang);
        ctx.beginPath();
        ctx.moveTo(topSx + off * rxT, topSy + ryT * Math.cos(ang));
        ctx.lineTo(botSx + off * rxB, botSy + ryB * Math.cos(ang));
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.ellipse(topSx, topSy, rxT, ryT, 0, 0, TWO_PI);
    ctx.fillStyle = '#2a0409';
    ctx.fill();
  }

  // Một cành thông: mảng lá tối + kim lá sáng hơn, đổi sắc theo hướng ánh sáng
  function drawFrond(f, pal, yaw) {
    const light = Math.cos(f.theta + yaw + 0.45);
    const lvl = clamp(Math.floor((light + 1) * 0.5 * 3.999) + f.tone + 1, 0, 4);

    const poly = f.poly;
    const n = poly.length / 3;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const p = projectInto(poly[i * 3], poly[i * 3 + 1], poly[i * 3 + 2]);
      if (i === 0) ctx.moveTo(p.sx, p.sy);
      else ctx.lineTo(p.sx, p.sy);
    }
    ctx.closePath();
    ctx.fillStyle = pal.fill[lvl];
    ctx.fill();

    const nd = f.needles;
    const m = nd.length / 6;
    let persp = 1;
    for (let j = 0; j < m; j++) {
      const a = projectInto(nd[j * 6], nd[j * 6 + 1], nd[j * 6 + 2]);
      NEEDLE_BUF[j * 4] = a.sx;
      NEEDLE_BUF[j * 4 + 1] = a.sy;
      persp = a.persp;
      const b = projectInto(nd[j * 6 + 3], nd[j * 6 + 4], nd[j * 6 + 5]);
      NEEDLE_BUF[j * 4 + 2] = b.sx;
      NEEDLE_BUF[j * 4 + 3] = b.sy;
    }

    ctx.lineWidth = Math.max(1, 2.1 * persp);
    ctx.strokeStyle = pal.needle[lvl];
    ctx.beginPath();
    for (let j = 0; j < m; j++) {
      if (j % 3 === 0) continue;
      ctx.moveTo(NEEDLE_BUF[j * 4], NEEDLE_BUF[j * 4 + 1]);
      ctx.lineTo(NEEDLE_BUF[j * 4 + 2], NEEDLE_BUF[j * 4 + 3]);
    }
    ctx.stroke();

    ctx.lineWidth = Math.max(0.8, 1.2 * persp);
    ctx.strokeStyle = pal.tip[lvl];
    ctx.beginPath();
    for (let j = 0; j < m; j += 3) {
      ctx.moveTo(NEEDLE_BUF[j * 4], NEEDLE_BUF[j * 4 + 1]);
      ctx.lineTo(NEEDLE_BUF[j * 4 + 2], NEEDLE_BUF[j * 4 + 3]);
    }
    ctx.stroke();
  }

  function hitTestTreeFoliage(px, py) {
    const scalePx = Math.min(viewW * 0.42, viewH * 0.68);
    const centerX = viewW * 0.5;
    const centerY = viewH * 0.54;
    const camY = 0.16 + camera.panY * 0.68;

    let best = null;
    let bestScore = Infinity;

    for (let step = 0; step <= 90; step++) {
      const y = 0.06 + (step / 90) * 0.89;
      const r = getTreeRadiusAt(y) * 1.02;
      const centerProj = project3D(0, y, 0, camera.yaw, scalePx, centerX, centerY, camY);
      const dy = Math.abs(py - centerProj.sy);
      if (dy > 26) continue;

      const apparentHalfW = r * scalePx * centerProj.persp;
      const dx = px - centerProj.sx;
      if (Math.abs(dx) <= apparentHalfW * 1.06) {
        const normX = clamp(dx / Math.max(12, apparentHalfW), -0.96, 0.96);
        const localAngle = Math.asin(normX);
        const theta = normalizeAngle(localAngle - camera.yaw);
        const surfaceX = Math.sin(theta) * r;
        const surfaceZ = Math.cos(theta) * r;
        const p = project3D(surfaceX, y, surfaceZ, camera.yaw, scalePx, centerX, centerY, camY);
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
    for (let i = screenOrnaments.length - 1; i >= 0; i--) {
      const item = screenOrnaments[i];
      if (Math.hypot(px - item.sx, py - item.sy) <= item.hitR) {
        return item.ornament;
      }
    }
    return null;
  }

  function drawStar3D(cx, cy, outerR, innerR, yaw, isDark) {
    const points = 5;
    const rotWobble = Math.cos(yaw * 2) * 0.1;
    const scaleX = 0.8 + Math.abs(Math.cos(yaw)) * 0.2;
    const tones = ['#a8690f', '#dfa51f', '#ffe27a', '#fff6bf'];

    ctx.save();
    ctx.translate(cx, cy);

    const glow = ctx.createRadialGradient(0, 0, innerR * 0.2, 0, 0, outerR * 2.2);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.8)');
    glow.addColorStop(0.45, 'rgba(250, 204, 21, 0.24)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 2.2, 0, TWO_PI);
    ctx.fill();

    ctx.scale(scaleX, 1);
    ctx.rotate(rotWobble);

    // 10 mặt phẳng ánh kim, xen kẽ sáng/tối tạo cảm giác ngôi sao vàng khối 3D
    for (let i = 0; i < points * 2; i++) {
      const a1 = (i * Math.PI) / points - Math.PI / 2;
      const a2 = ((i + 1) * Math.PI) / points - Math.PI / 2;
      const r1 = i % 2 === 0 ? outerR : innerR;
      const r2 = (i + 1) % 2 === 0 ? outerR : innerR;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
      ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
      ctx.closePath();

      const lit = Math.cos(a1 + yaw * 0.7 - 0.6);
      const base = lit > 0.35 ? 2 : lit > -0.3 ? 1 : 0;
      ctx.fillStyle = tones[clamp(base + (i % 2 === 0 ? 1 : 0), 0, 3)];
      ctx.fill();
    }

    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points - Math.PI / 2;
      const r = i % 2 === 0 ? outerR : innerR;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(122, 76, 8, 0.8)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    ctx.restore();

    // Cụm quả mọng đỏ ở chân ngôi sao
    for (const dx of [-0.34, 0.34]) {
      const bx = cx + dx * outerR;
      const by = cy + outerR * 0.98;
      const br = outerR * 0.13;
      ctx.fillStyle = '#b3121f';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#ff9a9a';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.38, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawOrnamentItem(ctx, sx, sy, r, styleObj, isHighlighted, isHovered) {
    ctx.save();

    if (isHighlighted || isHovered) {
      const ringR = r * (isHighlighted ? 2.1 : 1.75);
      const g = ctx.createRadialGradient(sx, sy, r * 0.3, sx, sy, ringR);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.9)');
      g.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, ringR, 0, TWO_PI);
      ctx.fill();
    }

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy - r * 1.45);
    ctx.lineTo(sx, sy - r * 0.85);
    ctx.stroke();

    const grad = ctx.createRadialGradient(sx - r * 0.32, sy - r * 0.32, r * 0.12, sx, sy, r);
    grad.addColorStop(0, styleObj.highlight);
    grad.addColorStop(0.55, styleObj.primary);
    grad.addColorStop(1, styleObj.shadow);

    ctx.fillStyle = grad;
    ctx.beginPath();
    if (styleObj.shape === 'gift') {
      const s = r * 1.55;
      ctx.roundRect(sx - s / 2, sy - s / 2, s, s, 4);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - s * 0.1, sy - s / 2, s * 0.2, s);
      ctx.fillRect(sx - s / 2, sy - s * 0.1, s, s * 0.2);
    } else if (styleObj.shape === 'star') {
      for (let i = 0; i < 10; i++) {
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 1.25 : r * 0.55;
        const px = sx + Math.cos(ang) * rad;
        const py = sy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.arc(sx, sy, r, 0, TWO_PI);
      ctx.fill();
    }

    ctx.fillStyle = '#facc15';
    ctx.fillRect(sx - r * 0.24, sy - r * 1.05, r * 0.48, r * 0.24);

    ctx.restore();
  }

  function renderScene(nowMs) {
    const isDark = document.documentElement.classList.contains('dark');
    const timeSec = nowMs * 0.001;

    if (camera.targetYaw !== null) {
      let diff = ((camera.targetYaw - camera.yaw + Math.PI) % TWO_PI) - Math.PI;
      if (diff < -Math.PI) diff += TWO_PI;
      camera.yaw = normalizeAngle(camera.yaw + diff * 0.1);
      if (Math.abs(diff) < 0.004) {
        camera.yaw = normalizeAngle(camera.targetYaw);
        camera.targetYaw = null;
      }
    } else if (!isDragging) {
      camera.yaw = normalizeAngle(camera.yaw + camera.yawVelocity);
      if (camera.userInteracted) {
        camera.yawVelocity *= 0.94;
        if (Math.abs(camera.yawVelocity) < 0.00005) camera.yawVelocity = 0;
      }
    }

    camera.panY += (camera.targetPanY - camera.panY) * 0.14;

    ctx.clearRect(0, 0, viewW, viewH);

    const scalePx = Math.min(viewW * 0.42, viewH * 0.68);
    const centerX = viewW * 0.5;
    const centerY = viewH * 0.54;
    const camY = 0.16 + camera.panY * 0.68;

    ctx.fillStyle = isDark ? 'rgba(248, 250, 252, 0.55)' : 'rgba(255, 255, 255, 0.78)';
    for (const flake of TREE_GEO.snowflakes) {
      const fy = ((flake.y - timeSec * flake.speed + 2.5) % 1.55) - 0.25;
      const fx = flake.x + Math.sin(timeSec * 0.9 + flake.drift) * 0.04;
      const p = project3D(fx, fy, flake.z, camera.yaw * 0.25, scalePx, centerX, centerY, camY);
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, flake.r * p.persp, 0, TWO_PI);
      ctx.fill();
    }

    const groundProj = project3D(0, -0.14, 0, camera.yaw, scalePx, centerX, centerY, camY);
    const groundRx = 0.85 * scalePx * groundProj.persp;
    const groundRy = 0.22 * scalePx * groundProj.persp;
    const groundGrad = ctx.createRadialGradient(
      groundProj.sx, groundProj.sy, groundRx * 0.1,
      groundProj.sx, groundProj.sy, groundRx
    );
    groundGrad.addColorStop(0, isDark ? 'rgba(148, 163, 184, 0.26)' : 'rgba(255, 255, 255, 0.92)');
    groundGrad.addColorStop(1, isDark ? 'rgba(15, 23, 42, 0)' : 'rgba(203, 213, 225, 0)');
    ctx.fillStyle = groundGrad;
    ctx.beginPath();
    ctx.ellipse(groundProj.sx, groundProj.sy, groundRx, groundRy, 0, 0, TWO_PI);
    ctx.fill();

    setProjection(camera.yaw, scalePx, centerX, centerY, camY);
    const pal = isDark ? TREE_PALETTE.dark : TREE_PALETTE.light;

    drawTreeStand(camera.yaw);
    drawTreeCore(pal);

    const renderList = [];

    for (const f of TREE_GEO.fronds) {
      const p = projectInto(f.mx, f.my, f.mz);
      f.item.rz = p.rz + f.sortBias;   // tầng trên phủ lên mép tầng dưới
      renderList.push(f.item);
    }

    for (const g of TREE_GEO.garland) {
      const p = projectInto(g.x, g.y, g.z);
      const it = g.item;
      it.rz = p.rz + g.bias;
      it.sx = p.sx;
      it.sy = p.sy;
      it.persp = p.persp;
      renderList.push(it);
    }

    for (const l of TREE_GEO.lights) {
      const p = projectInto(l.x, l.y, l.z);
      const it = l.item;
      it.rz = p.rz + l.bias;
      it.sx = p.sx;
      it.sy = p.sy;
      it.persp = p.persp;
      renderList.push(it);
    }

    for (const g of TREE_GEO.gifts) {
      const gx = Math.sin(g.angle) * g.dist;
      const gz = Math.cos(g.angle) * g.dist;
      const p = project3D(gx, -0.14 + g.h * 0.5, gz, camera.yaw, scalePx, centerX, centerY, camY);
      renderList.push({
        kind: 'gift',
        rz: p.rz,
        sx: p.sx,
        sy: p.sy,
        w: g.w * scalePx * p.persp,
        h: g.h * scalePx * p.persp,
        rot: Math.sin(g.angle + camera.yaw) * 0.25,
        box: g.box,
        ribbon: g.ribbon
      });
    }

    if (showSpotGuides) {
      for (const spot of TREE_GEO.guideSpots) {
        const r = getTreeRadiusAt(spot.y) * 1.05;
        const p = project3D(Math.sin(spot.theta) * r, spot.y, Math.cos(spot.theta) * r, camera.yaw, scalePx, centerX, centerY, camY);
        if (p.rz > 0.05) {
          renderList.push({
            kind: 'guide',
            rz: p.rz + 0.06 * (tierIndexAt(spot.y) + 1) + 0.025,
            sx: p.sx,
            sy: p.sy,
            r: 5.5 * p.persp
          });
        }
      }
    }

    for (const orn of ornaments) {
      const r = getTreeRadiusAt(orn.y) * 1.07;
      const ox = Math.sin(orn.theta) * r;
      const oz = Math.cos(orn.theta) * r;
      const p = project3D(ox, orn.y, oz, camera.yaw, scalePx, centerX, centerY, camY);
      renderList.push({
        kind: 'ornament',
        rz: p.rz + 0.06 * (tierIndexAt(orn.y) + 1) + 0.03,
        sx: p.sx,
        sy: p.sy,
        r: 10.5 * p.persp,
        ornament: orn
      });
    }

    renderList.sort((a, b) => a.rz - b.rz);

    const nextScreenOrnaments = [];

    for (const item of renderList) {
      if (item.kind === 'frond') {
        drawFrond(item.src, pal, camera.yaw);
      } else if (item.kind === 'bead' || item.kind === 'berry') {
        const g = item.src;
        const rr = g.size * item.persp;
        ctx.fillStyle = g.color;
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, rr, 0, TWO_PI);
        ctx.fill();
        if (item.rz > -0.05) {
          ctx.fillStyle = g.hi;
          ctx.beginPath();
          ctx.arc(item.sx - rr * 0.3, item.sy - rr * 0.3, rr * 0.38, 0, TWO_PI);
          ctx.fill();
        }
      } else if (item.kind === 'light') {
        const g = item.src;
        const tw = (0.6 + 0.4 * Math.sin(timeSec * 2.6 + g.phase)) * (item.rz > 0 ? 1 : 0.55);
        const rr = g.size * item.persp;
        ctx.save();
        ctx.fillStyle = g.color;
        ctx.globalAlpha = tw * 0.26;
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, rr * 3.4, 0, TWO_PI);
        ctx.fill();
        ctx.globalAlpha = tw;
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, rr, 0, TWO_PI);
        ctx.fill();
        ctx.restore();
      } else if (item.kind === 'gift') {
        ctx.save();
        ctx.translate(item.sx, item.sy);
        ctx.fillStyle = item.box;
        ctx.beginPath();
        ctx.roundRect(-item.w / 2, -item.h / 2, item.w, item.h, 4);
        ctx.fill();
        ctx.fillStyle = item.ribbon;
        ctx.fillRect(-item.w * 0.1, -item.h / 2, item.w * 0.2, item.h);
        ctx.fillRect(-item.w / 2, -item.h * 0.12, item.w, item.h * 0.22);
        ctx.restore();
      } else if (item.kind === 'guide') {
        const pulse = 0.55 + 0.45 * Math.sin(timeSec * 4);
        ctx.save();
        ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
        ctx.fillStyle = `rgba(250, 204, 21, ${pulse * 0.25})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(item.sx, item.sy, item.r, 0, TWO_PI);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (item.kind === 'ornament') {
        const styleObj = ORNAMENT_STYLES.find((s) => s.id === item.ornament.style) || ORNAMENT_STYLES[0];
        const isHighlighted = item.ornament.id === activeOrnamentId;
        const isHovered = item.ornament.id === hoveredOrnamentId;
        drawOrnamentItem(ctx, item.sx, item.sy, item.r, styleObj, isHighlighted, isHovered);

        if (item.rz > -0.1) {
          nextScreenOrnaments.push({
            sx: item.sx,
            sy: item.sy,
            hitR: Math.max(14, item.r * 1.35),
            ornament: item.ornament
          });
        }
      }
    }

    screenOrnaments = nextScreenOrnaments;

    const apexProj = project3D(0, 1.05, 0, camera.yaw, scalePx, centerX, centerY, camY);
    drawStar3D(apexProj.sx, apexProj.sy, 22 * apexProj.persp, 9.5 * apexProj.persp, camera.yaw, isDark);

    const deg = Math.round((normalizeAngle(camera.yaw) * 180) / Math.PI);
    const pct = Math.round(camera.panY * 100);
    document.getElementById('telemetryAngle').textContent = `${deg}°`;
    document.getElementById('telemetryHeight').textContent = `${pct}%`;

    requestAnimationFrame(renderScene);
  }

  /* --------------------------------------------------------------------------
   * 5. ĐIỀU KHIỂN CỬ CHỈ: XOAY 360° & CON LĂN CHUỘT LÊN CAO / XUỐNG THẤP
   * ------------------------------------------------------------------------ */
  let isDragging = false;
  let dragStartX = 0;
  let lastDragX = 0;
  let dragMoved = false;

  viewport.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDragging = true;
    dragMoved = false;
    dragStartX = lastDragX = e.clientX;
    camera.userInteracted = true;
    camera.targetYaw = null;
    camera.yawVelocity = 0;
    try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
  });

  viewport.addEventListener('pointermove', (e) => {
    const rect = viewport.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (isDragging) {
      const dx = e.clientX - lastDragX;
      if (Math.abs(e.clientX - dragStartX) > 5) dragMoved = true;
      const deltaYaw = (dx / Math.max(260, viewW)) * Math.PI * 1.65;
      camera.yaw = normalizeAngle(camera.yaw + deltaYaw);
      camera.yawVelocity = deltaYaw * 0.45;
      lastDragX = e.clientX;
      hideTooltip();
      return;
    }

    const hitOrn = hitTestScreenOrnament(px, py);
    if (hitOrn) {
      hoveredOrnamentId = hitOrn.id;
      viewport.style.cursor = 'pointer';
      showTooltip(hitOrn, px, py);
    } else {
      hoveredOrnamentId = null;
      hideTooltip();
      const onTree = hitTestTreeFoliage(px, py);
      viewport.style.cursor = onTree ? 'copy' : 'grab';
    }
  });

  viewport.addEventListener('pointerup', (e) => {
    if (!isDragging) return;
    isDragging = false;
    try { viewport.releasePointerCapture(e.pointerId); } catch (_) {}

    if (!dragMoved) {
      const rect = viewport.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      const hitOrn = hitTestScreenOrnament(px, py);
      if (hitOrn) {
        openViewModal(hitOrn);
        return;
      }

      const spot = hitTestTreeFoliage(px, py);
      if (spot) {
        openComposeModal(spot);
      }
    }
  });

  viewport.addEventListener('pointercancel', () => {
    isDragging = false;
  });

  viewport.addEventListener('pointerleave', () => {
    hoveredOrnamentId = null;
    hideTooltip();
  });

  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    camera.userInteracted = true;
    const step = clamp(e.deltaY * -0.00085, -0.14, 0.14);
    camera.targetPanY = clamp(camera.targetPanY + step, 0, 1);
    hideTooltip();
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
    }
  });

  function focusOrnamentOnTree(orn) {
    activeOrnamentId = orn.id;
    camera.userInteracted = true;
    camera.targetYaw = normalizeAngle(-orn.theta);
    camera.targetPanY = clamp(orn.y, 0.05, 0.95);
    renderWishList();
  }

  /* --------------------------------------------------------------------------
   * 6. TOOLTIP, MODAL & QUẢN LÝ LỜI CHÚC TRÊN D1
   * ------------------------------------------------------------------------ */
  const tooltipEl = document.getElementById('hoverTooltip');

  function showTooltip(orn, px, py) {
    document.getElementById('tooltipAuthor').textContent = orn.sender || t('anonymous');
    document.getElementById('tooltipDept').textContent = getDeptDisplay(orn.dept);
    document.getElementById('tooltipPreview').textContent = orn.text;
    tooltipEl.style.left = `${Math.min(viewW - 275, Math.max(12, px))}px`;
    tooltipEl.style.top = `${Math.min(viewH - 70, Math.max(50, py))}px`;
    tooltipEl.classList.remove('hidden');
  }

  function hideTooltip() {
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

  function populateDeptSelects() {
    const filterSel = document.getElementById('deptFilterSelect');
    const senderSel = document.getElementById('senderDeptSelect');
    const prevFilter = filterSel.value || 'ALL';
    const prevSender = senderSel.value || 'EXCUTIVE BOARD';

    const deptOptionsHtml = CTEC.DEPARTMENTS.map(
      (d) => `<option value="${CTEC.escapeHtml(d.value)}">${CTEC.escapeHtml(CTEC.getDeptLabel(d.value, lang, false))}</option>`
    ).join('');

    filterSel.innerHTML =
      `<option value="ALL">${CTEC.escapeHtml(t('filterAllDepts'))}</option>` +
      deptOptionsHtml +
      `<option value="GUEST">${CTEC.escapeHtml(t('guestDept'))}</option>`;
    filterSel.value = prevFilter;

    senderSel.innerHTML =
      deptOptionsHtml +
      `<option value="GUEST">${CTEC.escapeHtml(t('guestDept'))}</option>`;
    senderSel.value = prevSender;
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
      document.getElementById('composeModalTitle').textContent = t('modalEditTitle');
      document.getElementById('senderNameInput').value = existingOrn.sender;
      document.getElementById('senderDeptSelect').value = existingOrn.dept;
      document.getElementById('wishTextInput').value = existingOrn.text;
      selectedStyleId = existingOrn.style;
      pendingSpot = { y: existingOrn.y, theta: existingOrn.theta };
    } else {
      document.getElementById('editingOrnamentId').value = '';
      document.getElementById('composeModalTitle').textContent = t('modalComposeTitle');
      document.getElementById('senderNameInput').value = '';
      document.getElementById('wishTextInput').value = '';
      pendingSpot = spot || {
        y: Number((0.18 + Math.random() * 0.68).toFixed(3)),
        theta: Number(normalizeAngle(-camera.yaw + (Math.random() - 0.5) * 0.9).toFixed(4))
      };
    }

    document.getElementById('composeSpotCoords').textContent = formatSpotDescription(pendingSpot);
    renderStylePicker();
    updateCharCounter();
    document.getElementById('composeModal').classList.remove('hidden');
    document.getElementById('wishTextInput').focus();
  }

  function closeComposeModal() {
    document.getElementById('composeModal').classList.add('hidden');
  }

  let viewedOrnamentId = null;

  function openViewModal(orn) {
    viewedOrnamentId = orn.id;
    focusOrnamentOnTree(orn);

    const styleObj = ORNAMENT_STYLES.find((s) => s.id === orn.style) || ORNAMENT_STYLES[0];
    const swatch = document.getElementById('viewStyleSwatch');
    swatch.style.background = `radial-gradient(circle at 30% 30%, ${styleObj.highlight}, ${styleObj.primary} 60%, ${styleObj.shadow})`;
    swatch.innerHTML = `<i class="fa-solid ${styleObj.icon}"></i>`;

    document.getElementById('viewModalAuthor').textContent = orn.sender || t('anonymous');
    const badgeWrap = document.getElementById('viewModalBadgeWrap');
    badgeWrap.innerHTML = orn.dept === 'GUEST'
      ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 bg-slate-100 text-slate-700">${CTEC.escapeHtml(t('guestDept'))}</span>`
      : CTEC.renderDeptBadge(orn.dept, CTEC.getDeptLabel(orn.dept, lang, false));

    document.getElementById('viewModalText').textContent = orn.text;
    document.getElementById('viewModalMeta').textContent = formatSpotDescription(orn);
    document.getElementById('viewModal').classList.remove('hidden');
  }

  function closeViewModal() {
    document.getElementById('viewModal').classList.add('hidden');
  }

  function renderWishList() {
    const grid = document.getElementById('wishesGrid');
    const empty = document.getElementById('wishesEmptyState');
    const countText = document.getElementById('ornamentCountText');

    countText.textContent = t('countFmt', { n: ornaments.length.toLocaleString(lang === 'en' ? 'en-US' : 'vi-VN') });

    const q = CTEC.normText(document.getElementById('wishSearchInput').value);
    const deptFilter = document.getElementById('deptFilterSelect').value;

    const filtered = ornaments
      .slice()
      .reverse()
      .filter((orn) => {
        if (deptFilter && deptFilter !== 'ALL' && orn.dept !== deptFilter) return false;
        if (!q) return true;
        const hay = CTEC.normText(`${orn.sender} ${orn.text} ${getDeptDisplay(orn.dept)}`);
        return hay.includes(q);
      });

    if (!filtered.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    grid.innerHTML = filtered.map((orn) => {
      const styleObj = ORNAMENT_STYLES.find((s) => s.id === orn.style) || ORNAMENT_STYLES[0];
      const isHi = orn.id === activeOrnamentId ? 'is-highlighted' : '';
      const badgeHtml = orn.dept === 'GUEST'
        ? `<span class="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200 bg-slate-100 text-slate-700">${CTEC.escapeHtml(t('guestDept'))}</span>`
        : CTEC.renderDeptBadge(orn.dept, CTEC.getDeptLabel(orn.dept, lang, false));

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
                  <h3 class="text-sm font-bold text-slate-900 truncate">${CTEC.escapeHtml(orn.sender || t('anonymous'))}</h3>
                  <div class="mt-0.5">${badgeHtml}</div>
                </div>
              </div>
              <span class="text-[11px] font-semibold text-slate-400 shrink-0">
                ${Math.round((normalizeAngle(orn.theta) * 180) / Math.PI)}°
              </span>
            </div>

            <p class="mt-3 text-xs sm:text-sm text-slate-700 whitespace-pre-wrap break-words leading-relaxed">${CTEC.escapeHtml(orn.text)}</p>
          </div>

          <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span>${CTEC.escapeHtml(formatSpotDescription(orn))}</span>
            <span class="font-semibold text-indigo-600">${orn.text.length}/${MAX_WISH_CHARS}</span>
          </div>
        </article>
      `;
    }).join('');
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
    renderWishList();
  }

  function bindEvents() {
    document.getElementById('refreshTreeBtn').addEventListener('click', () => {
      syncFromD1({ manual: true });
    });

    document.getElementById('toggleGuidesBtn').addEventListener('click', (e) => {
      showSpotGuides = !showSpotGuides;
      e.currentTarget.setAttribute('aria-pressed', String(showSpotGuides));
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
      const sender = document.getElementById('senderNameInput').value.trim().slice(0, 60);
      const dept = document.getElementById('senderDeptSelect').value || 'GUEST';
      const rawText = document.getElementById('wishTextInput').value.trim();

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
            sender,
            dept,
            style: selectedStyleId,
            text: rawText
          });
          const updated = normalizeOrnamentList([res.ornament])[0];
          const idx = ornaments.findIndex((o) => o.id === editId);
          if (idx !== -1 && updated) ornaments[idx] = updated;
          writeCachedOrnaments(ornaments);
          renderWishList();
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
          sender,
          dept,
          style: selectedStyleId,
          y: pendingSpot.y,
          theta: pendingSpot.theta,
          text: rawText
        });

        ornaments.push(created);
        writeCachedOrnaments(ornaments);
        setSyncIndicator('online');
        renderWishList();
        focusOrnamentOnTree(created);
        closeComposeModal();
        showToast(t('toastAdded'));
      } catch (err) {
        errEl.textContent = err?.message || 'Error saving to D1';
        errEl.classList.remove('hidden');
      } finally {
        setComposeBusy(false, !!editId);
      }
    });

    document.getElementById('closeViewModalBtn').addEventListener('click', closeViewModal);
    document.getElementById('viewModal').addEventListener('click', (e) => {
      if (e.target.id === 'viewModal') closeViewModal();
    });

    document.getElementById('editViewedBtn').addEventListener('click', () => {
      const orn = ornaments.find((o) => o.id === viewedOrnamentId);
      closeViewModal();
      if (orn) openComposeModal(null, orn);
    });

    document.getElementById('deleteViewedBtn').addEventListener('click', async () => {
      if (!viewedOrnamentId) return;
      if (!window.confirm(t('confirmRemoveOne'))) return;

      const targetId = viewedOrnamentId;
      try {
        await mutateOrnamentOnD1(targetId, 'DELETE');
        removeEditToken(targetId);
        ornaments = ornaments.filter((o) => o.id !== targetId);
        if (activeOrnamentId === targetId) activeOrnamentId = null;
        viewedOrnamentId = null;
        writeCachedOrnaments(ornaments);
        renderWishList();
        closeViewModal();
        showToast(t('toastRemoved'));
      } catch (err) {
        showToast(err?.message || 'Delete failed');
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

    document.getElementById('wishSearchInput').addEventListener('input', renderWishList);
    document.getElementById('deptFilterSelect').addEventListener('change', renderWishList);

    document.getElementById('exportJsonBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(ornaments, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ctec-wish-tree-ornaments.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result || ''));
          if (!Array.isArray(parsed)) throw new Error('Invalid array');
          const valid = normalizeOrnamentList(parsed);
          await replaceAllOrnamentsOnD1(valid);
          await syncFromD1();
          showToast(t('toastImported', { n: valid.length }));
        } catch (err) {
          showToast(err?.message || t('toastImportErr'));
        }
        e.target.value = '';
      };
      reader.readAsText(file);
    });

    document.getElementById('clearAllBtn').addEventListener('click', async () => {
      if (!ornaments.length) return;
      if (!window.confirm(t('confirmClearAll'))) return;
      try {
        await replaceAllOrnamentsOnD1([]);
        ornaments = [];
        activeOrnamentId = null;
        writeCachedOrnaments(ornaments);
        renderWishList();
        showToast(t('toastCleared'));
      } catch (err) {
        showToast(err?.message || 'Clear failed');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeComposeModal();
        closeViewModal();
      }
    });

    window.addEventListener('ctec:langchange', (e) => applyLanguage(e.detail.lang));
    window.addEventListener('resize', resizeCanvas);

    // Tự động đồng bộ lời chúc mới từ người khác mỗi 20 giây khi tab đang mở
    setInterval(() => {
      const modalOpen =
        !document.getElementById('composeModal').classList.contains('hidden') ||
        !document.getElementById('viewModal').classList.contains('hidden');
      if (!document.hidden && !modalOpen) {
        syncFromD1();
      }
    }, AUTO_POLL_MS);
  }

  /* --------------------------------------------------------------------------
   * 8. KHỞI TẠO
   * ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    ornaments = readCachedOrnaments();
    bindEvents();
    applyLanguage(CTEC.getSavedLang());
    resizeCanvas();
    requestAnimationFrame(renderScene);
    syncFromD1();
  });
})();
