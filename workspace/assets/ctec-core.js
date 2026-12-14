window.CTEC = (() => {
  const THEME_COOKIE_NAME = 'ctec_theme';
  const LANG_COOKIE_NAME = 'ctec_lang';
  const API_BASE_URL = 'https://nameless-mud-298a.minhlesynhat.workers.dev';

  const DEPT_STYLES = {
    "EXCUTIVE BOARD": "bg-indigo-50 text-indigo-700 border-indigo-200",
    "PUBLIC RELATIONS": "bg-sky-50 text-sky-700 border-sky-200",
    "DESIGN": "bg-red-50 text-red-700 border-red-200",
    "CONTENT": "bg-amber-50 text-amber-700 border-amber-200",
    "HUMAN RESOURCES": "bg-emerald-50 text-emerald-700 border-emerald-200",
    "EVENT & EXTERNAL RELATIONS": "bg-pink-50 text-pink-700 border-pink-200"
  };
  const DEFAULT_DEPT_STYLE = "bg-slate-100 text-slate-700 border-slate-200";

  const ITEM_HEIGHT = 32;
  const wheelInstances = {};
  const listeners = [];

  function getCookie(name) {
    const target = `${encodeURIComponent(name)}=`;
    const parts = document.cookie ? document.cookie.split('; ') : [];
    for (const part of parts) {
      if (part.indexOf(target) === 0) {
        return decodeURIComponent(part.slice(target.length));
      }
    }
    return null;
  }

  function setCookie(name, value, maxAgeSeconds = 60 * 60 * 24 * 365) {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; max-age=${maxAgeSeconds}; path=/; SameSite=Lax${secure}`;
  }

  /* ================= ĐỒNG BỘ GIỮA CÁC TAB ================= */
  // Đổi ngôn ngữ/giao diện ở trang Cài đặt sẽ áp dụng ngay cho mọi tab CTEC đang mở
  let settingsChannel = null;
  try {
    if (typeof BroadcastChannel === 'function') {
      settingsChannel = new BroadcastChannel('ctec-settings');
      settingsChannel.onmessage = (ev) => {
        const data = ev && ev.data;
        if (!data || typeof data !== 'object') return;
        if (data.lang) applyLang(data.lang, false);
        if (data.theme) applyTheme(data.theme, false);
        if (data.auth) refreshAuth();
      };
    }
  } catch (_) {
    settingsChannel = null;
  }

  function broadcastSettings(payload) {
    try { settingsChannel?.postMessage(payload); } catch (_) { /* bỏ qua */ }
  }

  /* ================= NGÔN NGỮ (VI / EN) ================= */
  function getSavedLang() {
    const saved = getCookie(LANG_COOKIE_NAME);
    return (saved === 'en' || saved === 'vi') ? saved : 'vi';
  }

  function syncLangButtons(lang) {
    const isVi = lang === 'vi';
    document.documentElement.lang = isVi ? 'vi' : 'en';
    document.querySelectorAll('[data-lang-toggle]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(!isVi));
      btn.dataset.current = lang;
      btn.title = isVi ? 'Switch interface to English' : 'Chuyển giao diện sang Tiếng Việt';
      btn.setAttribute('aria-label', btn.title);
      const label = btn.querySelector('[data-lang-label]');
      const shortLabel = btn.querySelector('[data-lang-label-short]');
      const nextCode = isVi ? 'EN' : 'VI';
      if (label) label.textContent = nextCode;
      if (shortLabel) shortLabel.textContent = nextCode;
    });
  }

  function applyLang(lang, persist = true) {
    const normalized = lang === 'en' ? 'en' : 'vi';
    if (persist) {
      setCookie(LANG_COOKIE_NAME, normalized);
    }
    syncLangButtons(normalized);
    window.dispatchEvent(new CustomEvent('ctec:langchange', { detail: { lang: normalized } }));
    window.dispatchEvent(new CustomEvent('ctec:settingschange', { detail: { lang: normalized } }));
    if (persist) broadcastSettings({ lang: normalized });
    return normalized;
  }

  function toggleLang() {
    const next = getSavedLang() === 'vi' ? 'en' : 'vi';
    return applyLang(next, true);
  }

  /* ================= GIAO DIỆN (DARK / LIGHT) ================= */
  function getSavedTheme() {
    const saved = getCookie(THEME_COOKIE_NAME);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function syncThemeButtons(theme) {
    const isDark = theme === 'dark';
    const isVi = getSavedLang() === 'vi';
    document.querySelectorAll('[data-theme-toggle]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(isDark));
      btn.dataset.theme = theme;
      if (isVi) {
        btn.title = isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối';
      } else {
        btn.title = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
      }
      btn.setAttribute('aria-label', btn.title);
      const icon = btn.querySelector('[data-theme-icon]');
      const label = btn.querySelector('[data-theme-label]');
      const shortLabel = btn.querySelector('[data-theme-label-short]');
      if (icon) {
        icon.className = isDark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
      }
      const txt = isDark
        ? (isVi ? 'SÁNG' : 'LIGHT')
        : (isVi ? 'TỐI' : 'DARK');
      if (label) label.textContent = txt;
      if (shortLabel) shortLabel.textContent = txt;
    });
  }

  function applyTheme(theme, persist = true) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', normalized === 'dark');
    if (persist) {
      setCookie(THEME_COOKIE_NAME, normalized);
    }
    syncThemeButtons(normalized);
    window.dispatchEvent(new CustomEvent('ctec:themechange', { detail: { theme: normalized } }));
    window.dispatchEvent(new CustomEvent('ctec:settingschange', { detail: { theme: normalized } }));
    if (persist) broadcastSettings({ theme: normalized });
    return normalized;
  }

  function toggleTheme() {
    const next = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    return applyTheme(next, true);
  }

  applyLang(getSavedLang(), false);
  applyTheme(getSavedTheme(), false);
  window.addEventListener('ctec:langchange', () => syncThemeButtons(getSavedTheme()));

  /* ================= GÓC TRÁI HEADER: MỘT NÚT QUAY LẠI ================= */
  // Tên phân hệ trên tab thương hiệu luôn hiển thị nên không còn cơ chế mở rộng khi rê/chạm.
  // Trang con có dải "Trang chủ › Workspace/Workshop" (2 liên kết quay về đứng sát nhau, mục thứ hai
  // lại trùng đích với tab logo) → gộp thành MỘT nút "Quay lại" (mũi tên + chữ) cạnh tab thương hiệu:
  //   • mở từ một trang CTEC khác → quay lại đúng trang đó (xem initBackButtons)
  //   • mở trực tiếp → về trang cha (Workspace/Workshop) hoặc trang chủ
  function initHeaderLeft() {
    document.querySelectorAll('.ctec-header-left').forEach((left) => {
      let back = left.querySelector('.ctec-back-btn');
      const homeLink = left.querySelector('.ctec-home-link');
      const parentCrumb = left.querySelector('.ctec-crumb');

      if (!back && homeLink) {
        back = homeLink;
        back.classList.add('ctec-back-btn');
        back.setAttribute('data-ctec-back', '');
        if (parentCrumb && parentCrumb.getAttribute('href')) {
          back.setAttribute('href', parentCrumb.getAttribute('href'));
        }
      }
      if (!back) return;

      back.setAttribute('data-ctec-nav', 'back');
      if (!back.querySelector('.ctec-home-label')) {
        const label = document.createElement('span');
        label.className = 'ctec-home-label';
        back.appendChild(label);
      }
    });
  }

  /* ================= NÚT NHANH: SÁNG/TỐI + VI/EN ================= */
  // Chèn 2 nút bên trái nút bánh răng trên mọi trang. Cookie + BroadcastChannel vẫn do
  // applyTheme()/applyLang() xử lý nên các tab đang mở đồng bộ như khi đổi ở trang Cài đặt.
  function initQuickToggles() {
    document.querySelectorAll('.ctec-settings-link').forEach((gear) => {
      const group = gear.parentElement;
      if (!group || group.querySelector('[data-theme-toggle], [data-lang-toggle]')) return;

      const themeBtn = document.createElement('button');
      themeBtn.type = 'button';
      themeBtn.className = 'ctec-quick-btn';
      themeBtn.setAttribute('data-theme-toggle', '');
      themeBtn.innerHTML = '<i data-theme-icon class="fa-solid fa-moon" aria-hidden="true"></i>';
      themeBtn.addEventListener('click', () => window.CTEC.toggleTheme());

      const langBtn = document.createElement('button');
      langBtn.type = 'button';
      langBtn.className = 'ctec-quick-btn ctec-quick-btn--lang';
      langBtn.setAttribute('data-lang-toggle', '');
      langBtn.innerHTML = '<span data-lang-opt="vi">VI</span><span class="ctec-quick-sep" aria-hidden="true">/</span><span data-lang-opt="en">EN</span>';
      langBtn.addEventListener('click', () => window.CTEC.toggleLang());

      gear.before(themeBtn, langBtn);
    });
  }

  /* ================= NÚT QUAY LẠI TRANG TRƯỚC ================= */
  // <a data-ctec-back href="..."> : nếu người dùng vừa đi từ một trang CTEC khác sang
  // thì quay lại đúng trang đó; còn mở trực tiếp (không có lịch sử) thì đi theo href dự phòng.
  function initBackButtons() {
    // Luôn đi theo href phân cấp (trang cha trực tiếp của trang hiện tại)
  }

  /* ================= NHÃN ĐIỀU HƯỚNG (Trang chủ › Workspace / Workshop) ================= */
  const NAV_LABELS = {
    back: { vi: 'Quay lại', en: 'Back', titleVi: 'Quay lại trang trước', titleEn: 'Go back' },
    home: { vi: 'Trang chủ', en: 'Home', titleVi: 'Quay lại trang chủ', titleEn: 'Back to home' },
    workspace: { vi: 'Workspace', en: 'Workspace', titleVi: 'Về Workspace', titleEn: 'Back to Workspace' },
    workshop: { vi: 'Workshop', en: 'Workshop', titleVi: 'Về Workshop', titleEn: 'Back to Workshop' }
  };

  function syncNavLabels(lang) {
    const isEn = lang === 'en';
    document.querySelectorAll('[data-ctec-nav]').forEach((el) => {
      const item = NAV_LABELS[el.getAttribute('data-ctec-nav')];
      if (!item) return;
      const label = el.querySelector('.ctec-home-label') || el;
      label.textContent = isEn ? item.en : item.vi;
      const title = isEn ? item.titleEn : item.titleVi;
      el.title = title;
      el.setAttribute('aria-label', title);
    });
  }

  window.addEventListener('ctec:langchange', (e) => {
    syncNavLabels((e && e.detail && e.detail.lang) || getSavedLang());
  });

  document.addEventListener('DOMContentLoaded', () => {
    initHeaderLeft();
    // Quick toggles removed: theme & lang are adjusted in setting/index.html only.
    syncLangButtons(getSavedLang());
    syncNavLabels(getSavedLang());
    syncThemeButtons(getSavedTheme());
    initBackButtons();
  });

  // 6 ban chuẩn của CTEC (Nguồn dữ liệu duy nhất cho toàn hệ thống)
  const DEPARTMENTS = [
    {
      value: "EXCUTIVE BOARD",
      vi: "Ban Chủ nhiệm",
      en: "Executive Board",
      viShort: "Ban Chủ nhiệm",
      enShort: "Executive Board",
      color: "#6366f1",
      aliases: ["ban chu nhiem", "chu nhiem", "bcn", "excutive board", "executive board", "excutive board department", "executive board department"]
    },
    {
      value: "DESIGN",
      vi: "Ban Thiết kế",
      en: "Design",
      viShort: "Ban Thiết kế",
      enShort: "Design",
      color: "#ef4444",
      aliases: ["ban thiet ke", "thiet ke", "design", "design department"]
    },
    {
      value: "CONTENT",
      vi: "Ban Nội dung",
      en: "Content",
      viShort: "Ban Nội dung",
      enShort: "Content",
      color: "#f59e0b",
      aliases: ["ban noi dung", "noi dung", "content", "content department"]
    },
    {
      value: "PUBLIC RELATIONS",
      vi: "Ban Truyền thông",
      en: "Public Relations",
      viShort: "Ban Truyền thông",
      enShort: "Public Relations",
      color: "#0ea5e9",
      aliases: ["ban truyen thong", "truyen thong", "public relations", "public relations department", "media", "media department", "pr"]
    },
    {
      value: "EVENT & EXTERNAL RELATIONS",
      vi: "Ban Đối ngoại",
      en: "Event & External Relations",
      viShort: "Ban Đối ngoại",
      enShort: "Event & External Relations",
      color: "#ec4899",
      aliases: ["ban doi ngoai", "doi ngoai", "event & external relations", "event & external relations department", "external relations", "external relations department", "event", "event department", "ban su kien & doi ngoai", "su kien & doi ngoai"]
    },
    {
      value: "HUMAN RESOURCES",
      vi: "Ban Nhân sự",
      en: "Human Resources",
      viShort: "Ban Nhân sự",
      enShort: "Human Resources",
      color: "#10b981",
      aliases: ["ban nhan su", "nhan su", "human resources", "human resources department", "hr"]
    }
  ];

  const DEPT_KEYS = DEPARTMENTS.map((d) => d.value);
  const DEFAULT_DEPT = "CONTENT";

  const escapeHtml = (str) =>
    String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const normText = (str) =>
    String(str ?? '')
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();

  // Bảng tra cứu 1-1 từ tên tiếng Việt, tên tiếng Anh và mã key chuẩn
  const DEPT_LOOKUP_MAP = new Map();
  DEPARTMENTS.forEach((d) => {
    DEPT_LOOKUP_MAP.set(normText(d.value), d.value);
    DEPT_LOOKUP_MAP.set(normText(d.vi), d.value);
    DEPT_LOOKUP_MAP.set(normText(d.en), d.value);
    (d.aliases || []).forEach((alias) => {
      DEPT_LOOKUP_MAP.set(normText(alias), d.value);
    });
  });

  // Chuẩn hóa tên ban về 6 key chuẩn dựa trên bảng ánh xạ Việt - Anh
  const canonDept = (rawDept, fallback = DEFAULT_DEPT) => {
    const raw = String(rawDept ?? '').trim();
    if (!raw) return fallback;

    const upper = raw.toUpperCase().replace(/\s+/g, " ");
    if (DEPT_KEYS.includes(upper)) return upper;

    const normalized = normText(raw).replace(/\band\b/g, "&").replace(/\s+/g, " ").trim();
    if (DEPT_LOOKUP_MAP.has(normalized)) {
      return DEPT_LOOKUP_MAP.get(normalized);
    }

    if (normalized.includes("excutive") || normalized.includes("executive") || normalized.includes("chu nhiem") || normalized === "bcn") {
      return "EXCUTIVE BOARD";
    }
    if (normalized.includes("design") || normalized.includes("thiet ke")) {
      return "DESIGN";
    }
    if (normalized.includes("public relation") || normalized.includes("truyen thong") || normalized.includes("media") || normalized === "pr") {
      return "PUBLIC RELATIONS";
    }
    if (normalized.includes("content") || normalized.includes("noi dung")) {
      return "CONTENT";
    }
    if (normalized.includes("event") || normalized.includes("external") || normalized.includes("doi ngoai") || normalized.includes("su kien")) {
      return "EVENT & EXTERNAL RELATIONS";
    }
    if (normalized.includes("human resource") || normalized.includes("nhan su") || normalized === "hr") {
      return "HUMAN RESOURCES";
    }

    return fallback;
  };

  const normalizeDeptKey = (dept) => canonDept(dept, DEFAULT_DEPT);

  const normalizeMemberName = (name) =>
    String(name ?? '').trim().replace(/\s+/g, ' ');

  const buildMemberNameKey = (name) =>
    normText(normalizeMemberName(name));

  const isDeptLeadTag = (roleOrTags) => {
    const norm = normText(
      Array.isArray(roleOrTags) ? roleOrTags.join(" ") : roleOrTags
    );
    if (!norm) return false;
    const withoutExecTitle = norm
      .replace(/\b(pho\s+)?chu\s+nhiem\b/g, "")
      .replace(/\b(vice\s+)?president\b/g, "")
      .trim();
    if (!withoutExecTitle) return false;

    return (
      /\b(truong|pho)\s+ban\b/.test(withoutExecTitle) ||
      /\b(head|vice\s*head|deputy\s*head|lead|leader)\b/.test(withoutExecTitle)
    );
  };

  // Logic đếm ban chuẩn: 1 tên có thể ở 2 ban (kiêm nhiệm) nhưng vẫn tính là 1 người ở tổng quân số
  // và được đếm đầy đủ trong từng ban mà người đó tham gia
  const getHeadcountStats = (members) => {
    const peopleMap = new Map();
    const deptPeople = {
      "EXCUTIVE BOARD": new Set(),
      "DESIGN": new Set(),
      "PUBLIC RELATIONS": new Set(),
      "CONTENT": new Set(),
      "EVENT & EXTERNAL RELATIONS": new Set(),
      "HUMAN RESOURCES": new Set()
    };
    let rows = 0;

    for (const m of Array.isArray(members) ? members : []) {
      const name = normalizeMemberName(m?.name ?? m?.full_name ?? m?.fullName ?? "");
      const nameKey = buildMemberNameKey(name);
      if (!nameKey) continue;

      const dept = canonDept(m?.deptKey || m?.dept || m?.department, DEFAULT_DEPT);
      rows++;

      if (!peopleMap.has(nameKey)) {
        peopleMap.set(nameKey, { name, depts: new Set() });
      }
      peopleMap.get(nameKey).depts.add(dept);

      if (deptPeople[dept]) {
        deptPeople[dept].add(nameKey);
      }
    }

    const perDept = {
      "EXCUTIVE BOARD": deptPeople["EXCUTIVE BOARD"].size,
      "DESIGN": deptPeople["DESIGN"].size,
      "PUBLIC RELATIONS": deptPeople["PUBLIC RELATIONS"].size,
      "CONTENT": deptPeople["CONTENT"].size,
      "EVENT & EXTERNAL RELATIONS": deptPeople["EVENT & EXTERNAL RELATIONS"].size,
      "HUMAN RESOURCES": deptPeople["HUMAN RESOURCES"].size
    };

    const multiDept = [];
    for (const { name, depts } of peopleMap.values()) {
      if (depts.size > 1) multiDept.push({ name, depts: [...depts] });
    }

    return { people: peopleMap.size, rows, perDept, multiDept };
  };

  const countUniquePeople = (rows) => getHeadcountStats(rows).people;
  const countMembersWithLeadOverlap = countUniquePeople;

  // Chuẩn hóa trạng thái đóng quỹ — NGUỒN DUY NHẤT cho Admin, trang Fund và Worker
  // (Worker có bản sao y hệt: normalizeFundCell). Trả về 'PAID' | 'DEBT' | 'UNPAID'.
  //   PAID   : "paid", "settled", "đã đóng", "đã nộp"
  //   DEBT   : "debt", "overdue", "quá hạn", "nợ" (đứng riêng / "nợ ...")
  //   UNPAID : mọi giá trị còn lại — kể cả "chưa đóng", "không nợ", "hết nợ"
  const normalizeFundStatus = (raw) => {
    const n = normText(raw);
    if (!n) return 'UNPAID';
    if (/\b(khong|het|chua|not)\s+(con\s+)?(no|debt|overdue)\b/.test(n) || /\bno debt\b/.test(n)) {
      return 'UNPAID';
    }
    if (n === 'paid' || n.includes('settled') || n.includes('da dong') || n.includes('da nop')) return 'PAID';
    if (n.includes('debt') || n.includes('overdue') || n.includes('qua han') || n === 'no' || n.startsWith('no ')) {
      return 'DEBT';
    }
    return 'UNPAID';
  };

  const parseDeadlineDay = (rawVal) => {
    if (typeof rawVal === "number" && Number.isInteger(rawVal)) {
      return rawVal >= 1 && rawVal <= 31 ? rawVal : 0;
    }
    const str = String(rawVal ?? "").trim();
    if (!str) return 0;
    const match = str.match(/(?:^|\D)(0?[1-9]|[12]\d|3[01])(?:\D|$)/);
    if (!match) return 0;
    const day = parseInt(match[1], 10);
    return day >= 1 && day <= 31 ? day : 0;
  };

  const sanitizeQrHtml = (rawHtml) => {
    const input = String(rawHtml ?? "").trim();
    if (!input) return null;

    const parser = new DOMParser();
    const doc = parser.parseFromString(input, "text/html");
    const svgEl = doc.body.querySelector("svg");
    const imgEl = doc.body.querySelector("img");

    if (svgEl) {
      const blockedTags = new Set([
        "script",
        "foreignobject",
        "iframe",
        "object",
        "embed",
        "link",
        "meta",
        "base",
        "audio",
        "video"
      ]);
      const cleanSvg = document.importNode(svgEl, true);
      const walker = document.createTreeWalker(
        cleanSvg,
        NodeFilter.SHOW_ELEMENT,
        null
      );
      const toRemove = [];
      let curr = cleanSvg;
      while (curr) {
        const tag = curr.tagName.toLowerCase();
        if (blockedTags.has(tag)) {
          toRemove.push(curr);
        } else {
          for (const attr of Array.from(curr.attributes)) {
            const attrName = attr.name.toLowerCase();
            const attrVal = attr.value.trim();
            if (attrName.startsWith("on")) {
              curr.removeAttribute(attr.name);
            } else if (
              (attrName === "href" || attrName === "xlink:href") &&
              !attrVal.startsWith("#")
            ) {
              curr.removeAttribute(attr.name);
            }
          }
        }
        curr = walker.nextNode();
      }
      toRemove.forEach((node) => node.remove());
      return cleanSvg;
    }

    if (imgEl) {
      const src = (imgEl.getAttribute("src") || "").trim();
      const isSafeSrc =
        /^https:\/\/[^\s"'<>]+$/i.test(src) ||
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(src);
      if (!isSafeSrc) return null;

      const cleanImg = document.createElement("img");
      cleanImg.src = src;
      cleanImg.alt = imgEl.getAttribute("alt") || "QR Code";
      cleanImg.className = imgEl.className || "w-48 h-48 object-contain mx-auto";
      return cleanImg;
    }

    return null;
  };

  const renderDeptBadge = (dept, displayText = null) => {
    const isGuest = String(dept ?? '').trim().toUpperCase() === GUEST_DEPT;
    const cls = isGuest ? DEFAULT_DEPT_STYLE : (DEPT_STYLES[normalizeDeptKey(dept)] || DEFAULT_DEPT_STYLE);
    const text = displayText ?? dept;
    return `<span class="ctec-dept-badge inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold border ${cls}">${escapeHtml(text)}</span>`;
  };

  /* ================= ĐỒNG HỒ MÁY CHỦ ================= */
  // Worker trả header X-Server-Time (ms) trên mọi phản hồi; ta giữ độ lệch so với đồng hồ máy người xem
  // để trạng thái DEBT (quá hạn) không sai khi máy người xem lệch giờ.
  let serverClockOffsetMs = null;

  function noteServerTime(res, sentAt, receivedAt) {
    const raw = res && res.headers ? res.headers.get('X-Server-Time') : null;
    const serverMs = Number(raw);
    if (!raw || !Number.isFinite(serverMs) || serverMs <= 0) return;
    serverClockOffsetMs = serverMs - (sentAt + receivedAt) / 2;
  }

  // Giờ hiện tại theo máy chủ (ms). Chưa có dữ liệu từ Worker → dùng đồng hồ máy người xem.
  function getServerNowMs() {
    return Date.now() + (serverClockOffsetMs ?? 0);
  }

  /* ================= TOKEN QUẢN TRỊ (/api/admin/*) ================= */
  const ADMIN_TOKEN_KEY = 'ctec_admin_token';

  function getAdminToken() {
    try { return sessionStorage.getItem(ADMIN_TOKEN_KEY) || ''; } catch (_) { return ''; }
  }

  function setAdminToken(token) {
    try {
      if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
      else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch (_) { /* sessionStorage bị chặn: chỉ dùng cho lần gọi hiện tại */ }
  }

  const ADMIN_AUTH_TEXT = {
    vi: {
      prompt: 'Nhập mã quản trị (ADMIN_TOKEN) để thực hiện thao tác này:',
      retry: 'Mã quản trị không đúng. Nhập lại:',
      cancelled: 'Cần mã quản trị để thực hiện thao tác này.'
    },
    en: {
      prompt: 'Enter the admin token (ADMIN_TOKEN) to continue:',
      retry: 'Incorrect admin token. Enter it again:',
      cancelled: 'An admin token is required for this action.'
    }
  };

  function askAdminToken(isRetry) {
    const tx = ADMIN_AUTH_TEXT[getSavedLang()] || ADMIN_AUTH_TEXT.vi;
    const answer = window.prompt(isRetry ? tx.retry : tx.prompt, '');
    if (answer === null) throw new Error(tx.cancelled);
    const token = answer.trim();
    if (!token) throw new Error(tx.cancelled);
    setAdminToken(token);
    return token;
  }

  /* ================= TÀI KHOẢN & QUYỀN VÀO WORKSPACE ================= */
  // Đường dẫn tính từ vị trí của chính file này (<gốc web>/workspace/assets/) nên đúng cả khi
  // web nằm trong thư mục con. currentScript chỉ đọc được lúc file đang chạy.
  const SITE_ROOT = new URL('../../', document.currentScript.src);
  const PORTAL_URL = new URL('index.html', SITE_ROOT).href;
  const SETTING_URL = new URL('setting/index.html', SITE_ROOT).href;
  const IN_WORKSPACE = window.location.pathname.startsWith(new URL('workspace/', SITE_ROOT).pathname);

  let authState = { loading: true, user: null, offline: false };
  let authRequest = null;

  // Tag Ban gắn với tài khoản: 2 ký tự đầu của mã thành viên (memberCode) cho biết ban.
  // Trả về key ban chuẩn (khớp DEPARTMENTS) hoặc 'GUEST' khi chưa có mã/mã không nhận ra.
  const GUEST_DEPT = 'GUEST';
  const DEPT_CODE_PREFIX = {
    DE: 'DESIGN',
    HR: 'HUMAN RESOURCES',
    PR: 'PUBLIC RELATIONS',
    CT: 'CONTENT',
    ER: 'EVENT & EXTERNAL RELATIONS',
    EB: 'EXCUTIVE BOARD'
  };

  const deptFromCode = (code) =>
    DEPT_CODE_PREFIX[String(code ?? '').trim().slice(0, 2).toUpperCase()] || GUEST_DEPT;

  // Ban của tài khoản đang đăng nhập: department do Worker trả về → mã thành viên → 'GUEST'
  const getDept = () => {
    const user = authState.user;
    const raw = String(user?.department ?? '').trim();
    // department lạ (không thuộc 6 ban) giữ nguyên; tên VN/EN được chuẩn hóa về key chuẩn
    const fromAccount = raw ? canonDept(raw, raw) : '';
    return fromAccount || deptFromCode(user?.member?.memberCode) || GUEST_DEPT;
  };

  const isMember = () => authState.user?.role === 'member';

  // Che trang Workspace (CSS) cho tới khi xác nhận được role 'member'
  if (IN_WORKSPACE) document.documentElement.classList.add('ctec-gate');

  function applyGate() {
    if (!isMember()) setAdminToken('');
    if (!IN_WORKSPACE) return;
    if (!isMember()) {
      document.documentElement.removeAttribute('data-ctec-member');
      window.location.replace(PORTAL_URL);
      return;
    }
    document.documentElement.setAttribute('data-ctec-member', '');
    // Ô ADMIN_TOKEN không nhận được focus khi trang còn bị che → focus lại sau khi mở
    document.querySelector('#adminAuthModal:not(.hidden) #adminTokenInput')?.focus();
  }

  async function loadAuth() {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 10000);
    try {
      const sentAt = Date.now();
      const res = await fetch(`${API_BASE_URL}/api/auth/me`, {
        credentials: 'include',
        cache: 'no-store',
        signal: abort.signal
      });
      noteServerTime(res, sentAt, Date.now());
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || `HTTP ${res.status}`);
      authState = { loading: false, user: data.authenticated ? data.user : null, offline: false };
    } catch (_) {
      // Không xác minh được thì coi như chưa đăng nhập
      authState = { loading: false, user: null, offline: true };
    } finally {
      clearTimeout(timer);
    }
    if (document.readyState === 'loading') {
      await new Promise((done) => document.addEventListener('DOMContentLoaded', done, { once: true }));
    }
    applyGate();
    renderAuthUI();
    window.dispatchEvent(new CustomEvent('ctec:authchange', { detail: { user: authState.user } }));
    return authState.user;
  }

  function refreshAuth() {
    authRequest = loadAuth();
    return authRequest;
  }

  const ACCOUNT_TEXT = {
    vi: { title: 'Tài khoản', login: 'Đăng nhập' },
    en: { title: 'Account', login: 'Sign in' }
  };

  function renderHeaderAccount(tx) {
    const inner = document.querySelector('.ctec-header-inner');
    if (!inner) return;
    let link = inner.querySelector('.ctec-account-btn');
    if (!link) {
      link = document.createElement('a');
      link.className = 'ctec-account-btn';
      link.href = SETTING_URL;
      link.innerHTML = '<i class="fa-solid fa-user" aria-hidden="true"></i><span></span>';
      const gear = inner.querySelector('.ctec-settings-link');
      if (gear) gear.before(link);
      else inner.appendChild(link);
    }
    const username = authState.user?.username;
    const text = authState.loading ? '…' : (authState.user ? `@${username || ''}` : tx.login);
    link.querySelector('span').textContent = text;
    link.classList.toggle('is-signed-in', Boolean(authState.user));
    link.title = authState.user ? `${tx.title}: ${text}` : tx.login;
    link.setAttribute('aria-label', link.title);
  }

  function renderAuthUI() {
    const tx = ACCOUNT_TEXT[getSavedLang()] || ACCOUNT_TEXT.vi;
    renderHeaderAccount(tx);
  }

  document.addEventListener('DOMContentLoaded', renderAuthUI);
  window.addEventListener('ctec:langchange', renderAuthUI);
  // Bấm "Quay lại" có thể khôi phục trang từ bộ nhớ đệm → kiểm tra lại phiên
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    if (IN_WORKSPACE) document.documentElement.removeAttribute('data-ctec-member');
    refreshAuth();
  });
  refreshAuth();

  /* ================= GỌI WORKER ================= */
  // options: { method, body, admin }
  //   admin = true  → gửi Authorization: Bearer <token>; thiếu/sai token thì hỏi lại 1 lần
  async function workerRequest(endpoint, options = {}) {
    const { method = 'GET', body, admin = false } = options;
    const isGet = method === 'GET';
    const sep = endpoint.includes('?') ? '&' : '?';
    const target = `${API_BASE_URL}${endpoint}${isGet ? `${sep}_t=${Date.now()}` : ''}`;

    // Quản trị: phải là 'member' thì mới được hỏi ADMIN_TOKEN
    const memberOnlyError = () => new Error(getSavedLang() === 'en'
      ? 'A member account is required.' : 'Cần đăng nhập bằng tài khoản thành viên.');
    if (admin) {
      await authRequest;
      if (!isMember()) throw memberOnlyError();
    }

    let token = admin ? (getAdminToken() || askAdminToken(false)) : '';

    for (let attempt = 0; attempt < 2; attempt++) {
      const headers = {};
      if (body !== undefined) headers['Content-Type'] = 'application/json';
      if (admin) headers.Authorization = `Bearer ${token}`;

      const sentAt = Date.now();
      const res = await fetch(target, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        cache: 'no-store',
        // Worker yêu cầu cookie phiên 'member' cho /api/admin/*
        credentials: admin ? 'include' : 'same-origin'
      });
      noteServerTime(res, sentAt, Date.now());

      // 401 có thể do hết phiên chứ không phải sai mã → kiểm tra lại trước khi hỏi mã
      if (admin && res.status === 401) {
        await refreshAuth();
        if (!isMember()) throw memberOnlyError();
      }

      if (admin && res.status === 401 && attempt === 0) {
        setAdminToken('');
        token = askAdminToken(true);
        continue;
      }

      let payload = null;
      try { payload = await res.json(); } catch (_) { /* body không phải JSON */ }

      if (admin && res.status === 401) setAdminToken('');
      if (!res.ok) throw new Error(payload?.error || `HTTP ${res.status}`);
      if (!payload || payload.ok === false) throw new Error(payload?.error || 'Worker returned ok: false');
      return payload;
    }
    throw new Error('Unauthorized');
  }

  // Đọc JSON công khai (không cần token)
  //   options.fresh = true → thêm ?fresh=<timestamp> để Worker bỏ qua cache edge 60s
  //   (dùng cho nút "Làm mới dữ liệu"; lần tải đầu vẫn dùng cache cho nhanh)
  async function fetchWorkerJson(endpoint, options = {}) {
    const target = options.fresh
      ? `${endpoint}${endpoint.includes('?') ? '&' : '?'}fresh=${Date.now()}`
      : endpoint;
    return workerRequest(target, { method: 'GET' });
  }

  // Gọi endpoint quản trị (GET hoặc POST) có token
  async function adminWorkerJson(endpoint, options = {}) {
    return workerRequest(endpoint, { ...options, admin: true });
  }

  // Xác thực ADMIN_TOKEN trước khi cho phép thao tác sửa đổi trên trang Admin
  async function ensureAdminAuth(forcePrompt = false) {
    if (forcePrompt) setAdminToken('');
    return workerRequest('/api/admin/verify', { method: 'GET', admin: true });
  }

  /* ================= WHEEL PICKER ================= */
  function createWheelPicker({ id, listId, labelId, selectId, options, onSelect }) {
    const listEl = document.getElementById(listId);
    const labelEl = document.getElementById(labelId);
    const selectEl = selectId ? document.getElementById(selectId) : null;
    if (!listEl) return;

    let currentOptions = options.slice();
    let currentIndex = 0;
    let offsetPx = 0;
    let isDragging = false;
    let startY = 0;
    let startOffset = 0;
    let velocity = 0;
    let lastY = 0;
    let lastTime = 0;
    let animFrame = null;
    let renderRaf = null;
    let itemEls = [];
    let lastActiveIdx = -1;
    let lastLabelText = '';

    function emitSelection(idx) {
      const chosen = currentOptions[idx];
      if (!chosen) return;
      if (labelEl && labelEl.textContent !== chosen.label) {
        labelEl.textContent = chosen.label;
      }
      if (selectEl && selectEl.value !== chosen.value) {
        selectEl.value = chosen.value;
      }
      if (idx !== currentIndex) {
        currentIndex = idx;
        onSelect?.(chosen.value);
      }
    }

    function syncTextsOnly() {
      currentOptions.forEach((opt, i) => {
        if (itemEls[i] && itemEls[i].textContent !== opt.label) {
          itemEls[i].textContent = opt.label;
        }
      });
      const chosen = currentOptions[currentIndex];
      if (chosen && labelEl) labelEl.textContent = chosen.label;
    }

    function buildItems() {
      const frag = document.createDocumentFragment();
      itemEls = currentOptions.map((opt, idx) => {
        const div = document.createElement('div');
        div.className = 'wheel-item';
        div.textContent = opt.label;
        div.addEventListener('click', (e) => {
          e.stopPropagation();
          if (Math.abs(velocity) < 0.08) animateTo(idx, true);
        });
        frag.appendChild(div);
        return div;
      });
      listEl.innerHTML = '';
      listEl.appendChild(frag);
      lastActiveIdx = -1;
      lastLabelText = '';
    }

    function renderDrumNow() {
      renderRaf = null;
      const maxIdx = Math.max(0, currentOptions.length - 1);
      offsetPx = Math.max(-0.4, Math.min(maxIdx + 0.4, offsetPx));
      const activeIdx = Math.max(0, Math.min(maxIdx, Math.round(offsetPx)));

      for (let i = 0; i < itemEls.length; i++) {
        const el = itemEls[i];
        const dist = i - offsetPx;
        const absDist = Math.abs(dist);

        if (absDist > 3.2) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          if (i === lastActiveIdx) el.classList.remove('active-item');
          continue;
        }

        const y = Math.round(dist * ITEM_HEIGHT * 10) / 10;
        const scale = Math.max(0.8, 1 - absDist * 0.08).toFixed(3);
        const opacity = Math.max(0.16, 1 - absDist * 0.34).toFixed(2);

        el.style.transform = `translate3d(0, ${y}px, 0) scale(${scale})`;
        el.style.opacity = opacity;

        const isActive = i === activeIdx;
        if (isActive !== (i === lastActiveIdx)) {
          el.classList.toggle('active-item', isActive);
        }
      }

      lastActiveIdx = activeIdx;
      const chosen = currentOptions[activeIdx];
      if (chosen && labelEl && chosen.label !== lastLabelText) {
        lastLabelText = chosen.label;
        labelEl.textContent = chosen.label;
      }
    }

    function scheduleRender() {
      if (renderRaf == null) {
        renderRaf = requestAnimationFrame(renderDrumNow);
      }
    }

    function animateTo(targetIdx, shouldCommit = true) {
      cancelAnimationFrame(animFrame);
      const maxIdx = Math.max(0, currentOptions.length - 1);
      const clamped = Math.max(0, Math.min(maxIdx, targetIdx));

      const step = () => {
        const diff = clamped - offsetPx;
        if (Math.abs(diff) < 0.02) {
          offsetPx = clamped;
          renderDrumNow();
          if (shouldCommit) emitSelection(clamped);
          return;
        }
        offsetPx += diff * 0.25;
        scheduleRender();
        animFrame = requestAnimationFrame(step);
      };
      animFrame = requestAnimationFrame(step);
    }

    const viewport = listEl.parentElement;
    if (viewport && !viewport._wheelBound) {
      viewport._wheelBound = true;

      viewport.addEventListener('pointerdown', e => {
        cancelAnimationFrame(animFrame);
        isDragging = true;
        startY = lastY = e.clientY;
        lastTime = performance.now();
        startOffset = offsetPx;
        velocity = 0;
        try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
      }, { passive: true });

      viewport.addEventListener('pointermove', e => {
        if (!isDragging) return;
        const now = performance.now();
        const dt = Math.max(4, now - lastTime);
        offsetPx = startOffset - (e.clientY - startY) / ITEM_HEIGHT;
        const instVel = -((e.clientY - lastY) / ITEM_HEIGHT) / (dt / 16);
        velocity = velocity * 0.5 + instVel * 0.5;
        lastY = e.clientY;
        lastTime = now;
        scheduleRender();
      }, { passive: true });

      const endDrag = () => {
        if (!isDragging) return;
        isDragging = false;
        cancelAnimationFrame(animFrame);

        const momentum = () => {
          if (Math.abs(velocity) < 0.03) {
            const maxIdx = Math.max(0, currentOptions.length - 1);
            const target = Math.max(0, Math.min(maxIdx, Math.round(offsetPx)));
            animateTo(target, true);
            return;
          }
          offsetPx += velocity;
          velocity *= 0.88;
          scheduleRender();
          animFrame = requestAnimationFrame(momentum);
        };
        animFrame = requestAnimationFrame(momentum);
      };

      viewport.addEventListener('pointerup', endDrag, { passive: true });
      viewport.addEventListener('pointercancel', endDrag, { passive: true });

      viewport.addEventListener('wheel', e => {
        e.preventDefault();
        cancelAnimationFrame(animFrame);
        offsetPx += (e.deltaY / ITEM_HEIGHT) * 0.85;
        scheduleRender();
        clearTimeout(viewport._t);
        viewport._t = setTimeout(() => {
          const maxIdx = Math.max(0, currentOptions.length - 1);
          const target = Math.max(0, Math.min(maxIdx, Math.round(offsetPx)));
          animateTo(target, true);
        }, 90);
      }, { passive: false });
    }

    buildItems();
    renderDrumNow();

    wheelInstances[id] = {
      render: () => {
        cancelAnimationFrame(animFrame);
        offsetPx = currentIndex;
        renderDrumNow();
      },
      setValue(val) {
        const idx = currentOptions.findIndex(o => o.value === val);
        if (idx !== -1) {
          cancelAnimationFrame(animFrame);
          currentIndex = idx;
          offsetPx = idx;
          lastLabelText = '';
          if (selectEl) selectEl.value = val;
          if (labelEl) labelEl.textContent = currentOptions[idx].label;
          renderDrumNow();
        }
      },
      updateOptions(nextOptions, preserveValue = true) {
        const activeVal = preserveValue ? currentOptions[currentIndex]?.value : null;
        const sameLength = nextOptions.length === currentOptions.length;
        currentOptions = nextOptions.slice();

        if (!sameLength) {
          buildItems();
        }

        const foundIdx = activeVal != null ? currentOptions.findIndex(o => o.value === activeVal) : -1;
        currentIndex = foundIdx !== -1 ? foundIdx : 0;
        offsetPx = currentIndex;
        lastLabelText = '';

        if (sameLength) {
          syncTextsOnly();
        }
        if (selectEl && currentOptions[currentIndex]) {
          selectEl.value = currentOptions[currentIndex].value;
        }
        renderDrumNow();
      }
    };
  }

  function toggleWheel(id, e) {
    e?.stopPropagation();
    const wrap = document.getElementById(id);
    if (!wrap) return;
    const pop = wrap.querySelector('.wheel-popover');
    if (!pop) return;
    const open = !pop.classList.contains('open');
    closeAllWheels();
    if (open) {
      pop.classList.add('open');
      requestAnimationFrame(() => wheelInstances[id]?.render());
    }
  }

  function closeAllWheels() {
    document.querySelectorAll('.wheel-popover.open').forEach(p => p.classList.remove('open'));
  }

  function setWheelValue(id, val) {
    wheelInstances[id]?.setValue(val);
  }

  function updateWheelOptions(id, nextOptions, preserveValue = true) {
    wheelInstances[id]?.updateOptions(nextOptions, preserveValue);
  }

  document.addEventListener('click', closeAllWheels);

  /* ================= FILTER CHIPS (thay Wheel Picker chọn ban) =================
   *   CTEC.createFilterChips({ id, options: [{ value, label }], value, label, onSelect })
   *   CTEC.setChipValue(id, value)        → đổi chip đang chọn từ bên ngoài (vd. bấm thẻ thống kê)
   *   CTEC.updateChipOptions(id, options) → đổi nhãn khi đổi ngôn ngữ (giữ nguyên lựa chọn)
   * Chip là <button aria-pressed>; dãy chip cuộn ngang trên điện thoại (CSS: .ctec-chip-row). */
  const chipInstances = {};

  function createFilterChips({ id, options, value = 'ALL', label = '', onSelect }) {
    const root = document.getElementById(id);
    if (!root) return;

    let opts = options.slice();
    let current = value;

    root.classList.add('ctec-chip-row');
    root.setAttribute('role', 'group');
    if (label) root.setAttribute('aria-label', label);

    function paint(centerActive) {
      let active = null;
      root.querySelectorAll('[data-chip-value]').forEach((chip) => {
        const on = chip.getAttribute('data-chip-value') === current;
        chip.classList.toggle('is-active', on);
        chip.setAttribute('aria-pressed', String(on));
        if (on) active = chip;
      });
      // Tự cuộn ngang để chip đang chọn nằm giữa (chỉ cuộn trong dãy chip, không cuộn cả trang)
      if (centerActive && active && root.scrollWidth > root.clientWidth) {
        const left = active.offsetLeft - (root.clientWidth - active.offsetWidth) / 2;
        root.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      }
    }

    function build() {
      root.innerHTML = opts
        .map((o) => `<button type="button" class="ctec-chip" data-chip-value="${escapeHtml(o.value)}" aria-pressed="false">${escapeHtml(o.label)}</button>`)
        .join('');
      paint(false);
    }

    root.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-chip-value]');
      if (!chip || !root.contains(chip)) return;
      const next = chip.getAttribute('data-chip-value');
      if (next === current) return;
      current = next;
      paint(true);
      if (typeof onSelect === 'function') onSelect(next);
    });

    build();

    chipInstances[id] = {
      setValue(val) {
        if (val === current) { paint(true); return; }
        current = val;
        paint(true);
      },
      updateOptions(nextOptions, nextLabel) {
        opts = nextOptions.slice();
        if (typeof nextLabel === 'string' && nextLabel) root.setAttribute('aria-label', nextLabel);
        const keepScroll = root.scrollLeft;
        build();
        root.scrollLeft = keepScroll;
      }
    };
  }

  function setChipValue(id, val) {
    chipInstances[id]?.setValue(val);
  }

  function updateChipOptions(id, nextOptions, nextLabel) {
    chipInstances[id]?.updateOptions(nextOptions, nextLabel);
  }

  /* ================= PARSE CSV & TSV (GOOGLE SHEETS) ================= */
  function parseDelimitedRows(text, delimiter = ',') {
    const src = String(text ?? '').replace(/^\uFEFF/, '');
    if (!src.trim()) return [];
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < src.length; i++) {
      const ch = src[i];
      if (inQuotes) {
        if (ch === '"' && src[i + 1] === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          row.push(field);
          field = '';
        } else if (ch === '\r') {
          if (src[i + 1] === '\n') i++;
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
        } else if (ch === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
        } else {
          field += ch;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows.filter(r => r.some(cell => String(cell ?? '').trim().length > 0));
  }

  function parseCsvRows(csvText) {
    return parseDelimitedRows(csvText, ',');
  }

  function parseSheetPasteText(rawText) {
    const str = String(rawText ?? '');
    if (!str.trim()) return [];
    const firstLine = str.split(/\r?\n/)[0] || '';
    const delimiter = firstLine.includes('\t') ? '\t' : ',';
    return parseDelimitedRows(str, delimiter);
  }

  function copyTSV(headers, rows, message) {
    const lines = [headers.join("\t"), ...rows.map(r => r.join("\t"))];
    const tsv = lines.join("\n");
    const done = () => { if (message) alert(message); };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(tsv).then(done).catch(() => { fallbackCopy(tsv); done(); });
    } else {
      fallbackCopy(tsv);
      done();
    }
  }

  function fallbackCopy(text) {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
  }

  function downloadCSV(headers, rows, filename) {
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = ["\uFEFF" + headers.map(esc).join(","), ...rows.map(r => r.map(esc).join(","))];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const ROLES = [
    "President",
    "Vice President",
    "Head of Department",
    "Deputy Head of Department",
    "Member"
  ];

  const MEMBER_STATUSES = ["Official", "Probationary", "Inactive"];

  const FUND_MONTHS_VI = ["T10/26", "T11/26", "T12/26", "T1/27", "T2/27", "T3/27", "T4/27", "T5/27"];
  const FUND_MONTHS_EN = ["Oct 26", "Nov 26", "Dec 26", "Jan 27", "Feb 27", "Mar 27", "Apr 27", "May 27"];

  const getDeptLabel = (deptKey, lang = getSavedLang(), short = false) => {
    const key = normalizeDeptKey(deptKey);
    const found = DEPARTMENTS.find((d) => d.value === key);
    if (!found) return String(deptKey ?? "");
    if (lang === "en") return short ? found.enShort : found.en;
    return short ? found.viShort : found.vi;
  };

  const getDeptLabelsMap = (lang = getSavedLang(), short = false) =>
    Object.fromEntries(DEPARTMENTS.map((d) => [d.value, getDeptLabel(d.value, lang, short)]));

  /* ------------------------------------------------------------------
   * Tìm kiếm không phân biệt dấu / hoa-thường / khoảng trắng thừa
   *   searchKey("  Nguyễn   VĂN  Đạt ") → "nguyen van dat"
   *   matchesSearch(searchKey(tên), "dat nguyen") → true (mỗi từ khóa phải xuất hiện, không cần đúng thứ tự)
   * ---------------------------------------------------------------- */
  const searchKey = (str) =>
    normText(String(str ?? '').replace(/[\u00A0\u200B-\u200D\u2060\uFEFF]/g, ' '));

  const matchesSearch = (hayKey, rawQuery) => {
    const q = searchKey(rawQuery);
    if (!q) return true;
    for (const tok of q.split(' ')) if (!hayKey.includes(tok)) return false;
    return true;
  };

  /* ------------------------------------------------------------------
   * Trạng thái thành viên: luôn có MÀU + ICON + CHỮ (không chỉ dựa vào màu)
   * ---------------------------------------------------------------- */
  const MEMBER_STATUS_META = {
    official: { icon: 'fa-circle-check', vi: 'Chính thức', en: 'Official' },
    probationary: { icon: 'fa-hourglass-half', vi: 'Thử việc', en: 'Probationary' },
    inactive: { icon: 'fa-circle-pause', vi: 'Tạm nghỉ', en: 'Inactive' },
    other: { icon: 'fa-circle-question', vi: '', en: '' }
  };

  const memberStatusKey = (raw) => {
    const n = normText(raw);
    if (!n) return 'official';
    if (n.includes('official') || n.includes('chinh thuc')) return 'official';
    if (n.includes('probation') || n.includes('thu viec')) return 'probationary';
    if (n.includes('inactive') || n.includes('tam nghi') || n === 'nghi') return 'inactive';
    return 'other';
  };

  const renderStatusIcon = (key) => {
    const m = MEMBER_STATUS_META[key] || MEMBER_STATUS_META.other;
    return `<span class="ctec-status-ico ctec-status--${key}" aria-hidden="true"><i class="fa-solid ${m.icon}"></i></span>`;
  };

  const renderStatusPill = (raw, label) => {
    const key = memberStatusKey(raw);
    const m = MEMBER_STATUS_META[key];
    const text = label || m[getSavedLang()] || String(raw ?? '');
    return `<span class="ctec-status ctec-label ctec-status--${key}"><i class="fa-solid ${m.icon}" aria-hidden="true"></i><span>${escapeHtml(text)}</span></span>`;
  };

  /* ------------------------------------------------------------------
   * Hộp thoại xác nhận dùng chung (thay window.confirm / window.prompt)
   *   const ok = await CTEC.confirmDialog({
   *     title, message, confirmLabel, cancelLabel,
   *     tone: 'danger' | 'primary',     // danger = đỏ cảnh báo, nút Hủy được focus sẵn
   *     requireText: 'RESET'            // (tuỳ chọn) bắt gõ đúng từ này mới bật nút xác nhận
   *   });
   * ---------------------------------------------------------------- */
  let activeConfirm = null;

  function confirmDialog(opts = {}) {
    if (activeConfirm) activeConfirm(false);

    const vi = getSavedLang() !== 'en';
    const tone = opts.tone === 'primary' ? 'primary' : 'danger';
    const title = opts.title || (vi ? 'Xác nhận thao tác' : 'Confirm action');
    const confirmLabel = opts.confirmLabel || (tone === 'danger' ? (vi ? 'Xóa' : 'Delete') : (vi ? 'Đồng ý' : 'OK'));
    const cancelLabel = opts.cancelLabel || (vi ? 'Hủy' : 'Cancel');
    const requireText = String(opts.requireText || '');
    const uid = 'ctecCfm' + Math.random().toString(36).slice(2, 8);
    const prevFocus = document.activeElement;

    const wrap = document.createElement('div');
    wrap.className = 'ctec-confirm-backdrop';
    wrap.innerHTML = `
      <div class="ctec-confirm ctec-confirm--${tone}" role="alertdialog" aria-modal="true"
           aria-labelledby="${uid}t" aria-describedby="${uid}m">
        <div class="ctec-confirm-head">
          <span class="ctec-confirm-icon" aria-hidden="true"><i class="fa-solid ${tone === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-question'}"></i></span>
          <h3 id="${uid}t" class="ctec-confirm-title"></h3>
        </div>
        <p id="${uid}m" class="ctec-confirm-msg"></p>
        ${requireText ? `<label class="ctec-confirm-field"><span class="ctec-confirm-hint"></span>
          <input type="text" autocomplete="off" spellcheck="false" class="ctec-confirm-input"></label>` : ''}
        <div class="ctec-confirm-actions">
          <button type="button" class="ctec-btn-cancel" data-cancel></button>
          <button type="button" class="${tone === 'danger' ? 'ctec-btn-danger' : 'ctec-btn-primary'}" data-ok>
            ${tone === 'danger' ? '<i class="fa-solid fa-trash-can" aria-hidden="true"></i>' : ''}<span></span>
          </button>
        </div>
      </div>`;

    wrap.querySelector('.ctec-confirm-title').textContent = title;
    wrap.querySelector('.ctec-confirm-msg').textContent = opts.message || '';
    wrap.querySelector('[data-cancel]').textContent = cancelLabel;
    wrap.querySelector('[data-ok] span').textContent = confirmLabel;

    const okBtn = wrap.querySelector('[data-ok]');
    const cancelBtn = wrap.querySelector('[data-cancel]');
    const input = wrap.querySelector('.ctec-confirm-input');

    if (input) {
      wrap.querySelector('.ctec-confirm-hint').textContent =
        (vi ? 'Gõ ' : 'Type ') + requireText + (vi ? ' để xác nhận:' : ' to confirm:');
      okBtn.disabled = true;
      input.addEventListener('input', () => {
        okBtn.disabled = input.value.trim().toUpperCase() !== requireText.toUpperCase();
      });
    }

    return new Promise((resolve) => {
      const finish = (result) => {
        if (activeConfirm !== finish) return;
        activeConfirm = null;
        document.removeEventListener('keydown', onKey, true);
        wrap.remove();
        document.documentElement.classList.remove('ctec-modal-open');
        if (prevFocus && typeof prevFocus.focus === 'function') prevFocus.focus({ preventScroll: true });
        resolve(result);
      };

      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          finish(false);
        } else if (e.key === 'Enter' && input && document.activeElement === input && !okBtn.disabled) {
          e.preventDefault();
          finish(true);
        } else if (e.key === 'Tab') {
          const items = [...wrap.querySelectorAll('input, button')].filter((el) => !el.disabled);
          if (!items.length) return;
          const first = items[0];
          const last = items[items.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      };

      activeConfirm = finish;
      okBtn.addEventListener('click', () => { if (!okBtn.disabled) finish(true); });
      cancelBtn.addEventListener('click', () => finish(false));
      wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) finish(false); });
      document.addEventListener('keydown', onKey, true);

      document.documentElement.classList.add('ctec-modal-open');
      document.body.appendChild(wrap);
      // Thao tác nguy hiểm: focus vào "Hủy" (hoặc ô gõ xác nhận) để Enter lỡ tay không xóa dữ liệu
      (input || (tone === 'danger' ? cancelBtn : okBtn)).focus({ preventScroll: true });
    });
  }

  return {
    API_BASE_URL,
    auth: {
      ready: () => authRequest,
      getUser: () => authState.user,
      getState: () => ({ ...authState }),
      notifyTabs: () => broadcastSettings({ auth: true }),
      isMember,
      getDept,
      refresh: refreshAuth
    },
    DEPARTMENTS,
    ROLES,
    MEMBER_STATUSES,
    FUND_MONTHS_VI,
    FUND_MONTHS_EN,
    getDeptLabel,
    getDeptLabelsMap,
    DEPT_KEYS,
    DEFAULT_DEPT,
    getSavedLang,
    applyLang,
    toggleLang,
    getSavedTheme,
    applyTheme,
    toggleTheme,
    escapeHtml,
    normText,
    searchKey,
    matchesSearch,
    memberStatusKey,
    renderStatusIcon,
    renderStatusPill,
    confirmDialog,
    canonDept,
    normalizeDeptKey,
    normalizeMemberName,
    buildMemberNameKey,
    isDeptLeadTag,
    getHeadcountStats,
    countMembersWithLeadOverlap,
    countUniquePeople,
    parseDeadlineDay,
    normalizeFundStatus,
    sanitizeQrHtml,
    renderDeptBadge,
    deptFromCode,
    GUEST_DEPT,
    getServerNowMs,
    getAdminToken,
    setAdminToken,
    fetchWorkerJson,
    adminWorkerJson,
    ensureAdminAuth,
    createWheelPicker,
    toggleWheel,
    closeAllWheels,
    setWheelValue,
    updateWheelOptions,
    createFilterChips,
    setChipValue,
    updateChipOptions,
    parseCsvRows,
    parseSheetPasteText,
    copyTSV,
    downloadCSV,
    listeners
  };
})();

/* ================= API CÀI ĐẶT TOÀN HỆ THỐNG =================
 * Trang Cài đặt (setting/setting-app.js) dùng window.CTECSettings.
 * Đây chỉ là lớp mỏng bọc CTEC.* để mọi trang dùng chung một nguồn cookie/sự kiện.
 *   ctec:settingschange  → detail: { lang?, theme? }   (cả khi đổi từ tab khác)
 */
window.CTECSettings = {
  getLang: () => window.CTEC.getSavedLang(),
  setLang: (lang) => window.CTEC.applyLang(lang, true),
  getTheme: () => window.CTEC.getSavedTheme(),
  setTheme: (theme) => window.CTEC.applyTheme(theme, true)
};

/* ================= VÙNG CHẠM Ô TÍCH CHỌN (điện thoại < 640px) =================
 * Ô tích chọn gốc chỉ ~16px. Khi ô bảng chỉ chứa đúng một ô tích chọn, chạm vào bất kỳ
 * chỗ nào của ô (CSS đã đặt tối thiểu 44×44px) sẽ bật/tắt ô tích chọn đó.
 */
(function () {
  const mq = window.matchMedia ? window.matchMedia('(max-width: 639.98px)') : null;
  if (!mq) return;
  document.addEventListener('click', (e) => {
    if (!mq.matches || e.defaultPrevented) return;
    const t = e.target;
    if (!(t instanceof Element) || t.closest('input, button, a, select, textarea, label')) return;
    const cell = t.closest('td, th');
    if (!cell) return;
    const box = cell.querySelector(':scope > input[type="checkbox"]');
    if (!box || box.disabled || cell.children.length !== 1) return;
    box.click();
  });
})();
