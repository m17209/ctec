/* ============================================================================
 * CTEC Workshop — trang danh sách booth
 * ----------------------------------------------------------------------------
 * CÁCH MỞ MỘT BOOTH: điền đường dẫn vào trường `url` của booth tương ứng trong BOOTHS
 * (ví dụ url: './booth-01/index.html' hoặc một link ngoài https://...). Chỉ booth có `url`
 * được vẽ thành thẻ trong lưới; booth để trống KHÔNG hiện thẻ, chỉ được tính vào badge
 * "N booth đang chuẩn bị" ở đầu trang.
 * Muốn đặt tên/mô tả riêng cho booth, thêm title / desc dạng { vi: '...', en: '...' }.
 * Muốn thêm booth mới: thêm một dòng vào BOOTHS (color: indigo|emerald|amber|sky|violet|slate).
 * ========================================================================== */
(() => {
  'use strict';

  const BOOTHS = [
    { id: 1, color: 'amber',   icon: 'fa-tree',             url: './wish-tree/index.html', title: { vi: 'Cây Điều Ước', en: 'Wish Tree' }, desc: { vi: 'Thì thầm một điều ước nhỏ, để nó lấp lánh cùng muôn vì sao trong đêm hội.', en: 'Whisper a small wish and let it shimmer among the stars of the festive night.' } },
    { id: 2, color: 'sky',     icon: 'fa-tower-broadcast',           url: './radio/index.html', title: { vi: 'Radio CTEC', en: 'CTEC Radio' }, desc: { vi: 'Vặn nhẹ một núm xoay, lắng nghe giai điệu trôi qua và tìm tần số hợp với tâm trạng của bạn.', en: 'Turn a gentle dial, let the melodies drift by and find the frequency that suits your mood.' } },
    { id: 3, color: 'violet',  icon: 'fa-pen-nib',          url: '', title: null, desc: null },
    { id: 4, color: 'emerald', icon: 'fa-gamepad',          url: '', title: null, desc: null },
    { id: 5, color: 'indigo',  icon: 'fa-microphone-lines', url: '', title: null, desc: null },
    { id: 6, color: 'slate',   icon: 'fa-gift',             url: '', title: null, desc: null }
  ];

  const I18N = {
    vi: {
      pageTitle: 'Workshop - Chau Thanh High School English Club (CTEC)',
      homeTitle: 'Về Portal CTEC',
      brandTitle: 'CTEC Workshop',
      heroTitle: 'Workshop CLB Tiếng Anh THPT Châu Thành',
      heroDesc: 'Không gian dành cho các buổi workshop của CTEC. Chọn một booth bên dưới để bắt đầu — các booth còn lại sẽ lần lượt mở.',
      dirTitle: 'Danh sách booth',
      status: '{soon} booth đang chuẩn bị',
      boothName: 'Booth {n}',
      boothDesc: 'Hoạt động và trò chơi của booth {n}.',
      badgeOpen: 'Đang mở',
      actionOpen: 'Vào booth',
      fbBannerTitle: 'Kết nối với Chau Thanh English Club trên Facebook',
      fbBannerDesc: 'Theo dõi thông báo, sự kiện và cập nhật mới nhất trên fanpage chính thức.',
      fbBannerBtn: 'Ghé thăm Facebook CTEC',
      footerText: 'Workshop chính thức CTEC | Thực hiện bởi Nhat Minh'
    },
    en: {
      pageTitle: 'Workshop - Chau Thanh High School English Club (CTEC)',
      homeTitle: 'Back to CTEC Portal',
      brandTitle: 'CTEC Workshop',
      heroTitle: 'Chau Thanh High School English Club Workshop',
      heroDesc: 'A space for CTEC workshops. Pick a booth below to begin — the rest will open one by one.',
      dirTitle: 'Booth directory',
      status: '{soon} booths in preparation',
      statusOne: '1 booth in preparation',
      boothName: 'Booth {n}',
      boothDesc: 'Activities and games of booth {n}.',
      badgeOpen: 'Open',
      actionOpen: 'Enter booth',
      fbBannerTitle: 'Connect with Chau Thanh English Club on Facebook',
      fbBannerDesc: 'Follow announcements, events, and updates on our official fanpage.',
      fbBannerBtn: 'Visit CTEC Facebook',
      footerText: 'Official CTEC Workshop | Crafted by Nhat Minh'
    }
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => CTEC.escapeHtml(s);
  const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
  const pad = (n) => String(n).padStart(2, '0');

  let lang = CTEC.getSavedLang();

  function pick(value, fallback) {
    if (value && typeof value === 'object') return value[lang] || value.vi || fallback;
    return value || fallback;
  }

  // Lưới 2 thẻ: căn giữa, cân đối (chỉ áp dụng khi ít hơn 3 booth đang mở; từ 3 trở lên dùng lưới gốc)
  function injectGridStyle() {
    if ($('boothGridStyle')) return;
    const st = document.createElement('style');
    st.id = 'boothGridStyle';
    st.textContent =
      '#boothGrid.is-centered{display:flex;flex-wrap:wrap;justify-content:center}' +
      '#boothGrid.is-centered>.ctec-module-card{flex:1 1 18rem;max-width:30rem}';
    document.head.appendChild(st);
  }

  function renderBooths() {
    const t = I18N[lang] || I18N.vi;
    const grid = $('boothGrid');
    if (!grid) return;

    // Chỉ vẽ booth đã có url; booth chưa có url chỉ được đếm vào badge "đang chuẩn bị"
    const hasUrl = (b) => !!String(b.url || '').trim();
    const openBooths = BOOTHS.filter(hasUrl);
    const soon = BOOTHS.length - openBooths.length;

    grid.classList.toggle('is-centered', openBooths.length < 3);
    grid.innerHTML = openBooths.map((b) => {
      const n = pad(b.id);
      const title = pick(b.title, fill(t.boothName, { n }));
      const desc = pick(b.desc, fill(t.boothDesc, { n }));
      const color = `is-${esc(b.color || 'slate')}`;
      const icon = esc(b.icon || 'fa-plus');
      const external = /^https?:\/\//i.test(b.url);

      return `<a href="${esc(b.url)}" class="ctec-module-card ${color}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>
        <i class="ctec-module-mark fa-solid ${icon}" aria-hidden="true"></i>
        <div class="ctec-module-top">
          <span class="ctec-module-icon"><i class="fa-solid ${icon}"></i></span>
          <span class="ctec-module-pill">${esc(t.badgeOpen)}</span>
        </div>
        <div class="ctec-module-body">
          <h3 class="ctec-module-title">${esc(title)}</h3>
          <p class="ctec-module-desc">${esc(desc)}</p>
        </div>
        <div class="ctec-module-action">
          <span>${esc(t.actionOpen)}</span>
          <span class="ctec-module-arrow"><i class="fa-solid fa-arrow-right"></i></span>
        </div>
      </a>`;
    }).join('');

    // Badge gọn: số booth đang chuẩn bị (ẩn khi không còn booth nào chờ)
    const status = $('boothStatus');
    if (status) {
      const label = soon === 1 && t.statusOne ? t.statusOne : fill(t.status, { soon });
      status.textContent = label;
      const wrap = status.closest('p');
      if (wrap) wrap.hidden = soon === 0;
    }
  }

  function applyLanguage(nextLang) {
    lang = nextLang === 'en' ? 'en' : 'vi';
    const t = I18N[lang];
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
    const home = $('homeLink');
    if (home) home.title = t.homeTitle;
    const brand = $('brandTitle');
    if (brand) brand.textContent = t.brandTitle;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = t[el.getAttribute('data-i18n')];
      if (v !== undefined) el.textContent = v;
    });
    renderBooths();
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectGridStyle();
    window.addEventListener('ctec:langchange', (e) => applyLanguage(e.detail.lang));
    applyLanguage(CTEC.getSavedLang());
  });
})();
