document.addEventListener('DOMContentLoaded', () => {
  /* ================= CẤU HÌNH ================= */
  // Khi đã thêm trang workshop (./workshop/index.html), đổi thành true là thẻ Workshop sẽ mở được.
  const WORKSHOP_READY = false;
  const WORKSHOP_URL = './workshop/index.html';
  const ENTER_DELAY_MS = 460; // thời gian chạy hiệu ứng trước khi chuyển trang

  /* ================= ĐA NGÔN NGỮ ================= */
  const PORTAL_I18N = {
    vi: {
      pageTitle: 'CTEC — Chọn không gian truy cập',
      homeTitle: 'Trang chủ CTEC',
      brandTitle: 'CTEC',
      brandSub: 'Portal',
      title: 'Bạn muốn vào đâu hôm nay?',
      subtitle: 'Chọn một không gian bên dưới để tiếp tục vào hệ thống CTEC.',
      stageAria: 'Chọn không gian truy cập',
      wsBadge: 'Nội bộ',
      wsTitle: 'Workspace',
      wsDesc: 'Cổng thông tin quản lý của CLB: tra cứu nhân sự, theo dõi quỹ và xem lịch trình sự kiện.',
      wsChip1: 'Nhân sự',
      wsChip2: 'Quỹ CLB',
      wsChip3: 'Lịch trình',
      wsAction: 'Vào Workspace',
      wkBadgeSoon: 'Sắp ra mắt',
      wkBadgeReady: 'Mới',
      wkTitle: 'Workshop',
      wkDesc: 'Không gian dành cho các buổi workshop của CLB. Nội dung chi tiết sẽ được cập nhật khi trang ra mắt.',
      wkBuilding: 'Đang xây dựng',
      wkActionSoon: 'Sắp ra mắt',
      wkActionReady: 'Vào Workshop',
      soonToast: 'Workshop sắp ra mắt — trang này đang được xây dựng.',
      hintMove: 'để chọn',
      hintOpen: 'để vào',
      greetMorning: 'Chào buổi sáng',
      greetNoon: 'Chào buổi trưa',
      greetAfternoon: 'Chào buổi chiều',
      greetEvening: 'Chào buổi tối',
      footerText: 'Cổng thông tin chính thức CTEC | Thực hiện bởi Nhat Minh'
    },
    en: {
      pageTitle: 'CTEC — Choose your space',
      homeTitle: 'CTEC Home',
      brandTitle: 'CTEC',
      brandSub: 'Portal',
      title: 'Where would you like to go today?',
      subtitle: 'Pick a space below to continue into the CTEC system.',
      stageAria: 'Choose a space',
      wsBadge: 'Internal',
      wsTitle: 'Workspace',
      wsDesc: 'The club management portal: browse the roster, track the club fund and view the event schedule.',
      wsChip1: 'Roster',
      wsChip2: 'Club fund',
      wsChip3: 'Schedule',
      wsAction: 'Enter Workspace',
      wkBadgeSoon: 'Coming soon',
      wkBadgeReady: 'New',
      wkTitle: 'Workshop',
      wkDesc: 'A space for the club’s workshops. Details will be added when the page launches.',
      wkBuilding: 'Under construction',
      wkActionSoon: 'Coming soon',
      wkActionReady: 'Enter Workshop',
      soonToast: 'Workshop is coming soon — this page is under construction.',
      hintMove: 'to choose',
      hintOpen: 'to enter',
      greetMorning: 'Good morning',
      greetNoon: 'Good midday',
      greetAfternoon: 'Good afternoon',
      greetEvening: 'Good evening',
      footerText: 'Official CTEC Information Portal | Crafted by Nhat Minh'
    }
  };

  const $ = (id) => document.getElementById(id);
  const main = $('portalMain');
  const stage = $('portalStage');
  const toastEl = $('portalToast');
  const toastText = $('portalToastText');
  const workshopCard = $('cardWorkshop');
  const cards = Array.from(stage.querySelectorAll('.portal-card'));
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let lang = window.CTEC ? window.CTEC.getSavedLang() : 'vi';
  let entering = false;
  let toastTimer = null;

  function getText() {
    const base = PORTAL_I18N[lang] || PORTAL_I18N.vi;
    return Object.assign({}, base, {
      wkBadge: WORKSHOP_READY ? base.wkBadgeReady : base.wkBadgeSoon,
      wkAction: WORKSHOP_READY ? base.wkActionReady : base.wkActionSoon
    });
  }

  function applyGreeting(t) {
    const h = new Date().getHours();
    let text = t.greetEvening;
    let icon = 'fa-moon';
    if (h >= 5 && h < 11) { text = t.greetMorning; icon = 'fa-sun'; }
    else if (h >= 11 && h < 13) { text = t.greetNoon; icon = 'fa-sun'; }
    else if (h >= 13 && h < 18) { text = t.greetAfternoon; icon = 'fa-cloud-sun'; }
    $('portalGreeting').textContent = text;
    $('portalGreetingIcon').className = 'fa-solid ' + icon;
  }

  function applyLanguage(nextLang) {
    lang = nextLang === 'en' ? 'en' : 'vi';
    const t = getText();
    document.documentElement.lang = lang;
    document.title = t.pageTitle;
    $('homeLink').title = t.homeTitle;
    $('brandTitle').textContent = t.brandTitle;
    $('brandSub').textContent = t.brandSub;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = t[el.getAttribute('data-i18n')];
      if (v !== undefined) el.textContent = v;
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const v = t[el.getAttribute('data-i18n-aria')];
      if (v !== undefined) el.setAttribute('aria-label', v);
    });
    toastText.textContent = t.soonToast;
    applyGreeting(t);
  }

  /* ================= TRẠNG THÁI THẺ WORKSHOP ================= */
  function initWorkshopCard() {
    const building = $('portalBuilding');
    if (WORKSHOP_READY) {
      workshopCard.setAttribute('href', WORKSHOP_URL);
      workshopCard.removeAttribute('role');
      workshopCard.removeAttribute('aria-disabled');
      workshopCard.removeAttribute('tabindex');
      building.hidden = true;
    } else {
      workshopCard.removeAttribute('href');
      workshopCard.setAttribute('role', 'link');
      workshopCard.setAttribute('aria-disabled', 'true');
      workshopCard.tabIndex = 0;
      building.hidden = false;
    }
  }

  /* ================= TƯƠNG TÁC THẺ ================= */
  function setActive(card) {
    cards.forEach((c) => c.classList.toggle('is-active', c === card));
    stage.classList.toggle('has-active', !!card);
  }

  function isKeyboardFocused(el) {
    return !!el && cards.includes(el) && el.matches(':focus-visible');
  }

  function showToast() {
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 2400);
  }

  function shake(card) {
    card.classList.remove('is-shake');
    void card.offsetWidth; // khởi động lại animation
    card.classList.add('is-shake');
  }

  function enter(card) {
    const url = card.href;
    if (reducedMotion) { window.location.href = url; return; }
    if (entering) return;
    entering = true;
    main.classList.add('is-leaving');
    stage.classList.add('is-entering');
    card.classList.add('is-chosen');
    setTimeout(() => { window.location.href = url; }, ENTER_DELAY_MS);
  }

  function activate(card, ev) {
    if (!card.hasAttribute('href')) {
      if (ev) ev.preventDefault();
      shake(card);
      showToast();
      return;
    }
    if (ev) {
      // Ctrl/Cmd/Shift-click: để trình duyệt tự mở tab mới
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
    }
    enter(card);
  }

  cards.forEach((card) => {
    card.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') setActive(card); });
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
    card.addEventListener('focus', () => { if (card.matches(':focus-visible')) setActive(card); });
    card.addEventListener('blur', () => { if (!stage.matches(':hover')) setActive(null); });
    card.addEventListener('click', (e) => activate(card, e));
    card.addEventListener('animationend', () => card.classList.remove('is-shake'));
  });

  stage.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && !isKeyboardFocused(document.activeElement)) setActive(null);
  });

  /* ================= PHÍM TẮT ================= */
  document.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const tag = (e.target && e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const dir = e.key === 'ArrowRight' ? 1 : -1;
      const i = cards.indexOf(document.activeElement);
      const next = i === -1 ? (dir === 1 ? 0 : cards.length - 1) : (i + dir + cards.length) % cards.length;
      cards[next].focus();
      e.preventDefault();
    } else if (e.key === '1' || e.key === '2') {
      activate(cards[Number(e.key) - 1], null);
    } else if ((e.key === 'Enter' || e.key === ' ') && cards.includes(document.activeElement)
               && !document.activeElement.hasAttribute('href')) {
      // Thẻ chưa có href (Workshop sắp ra mắt) không tự phát click khi nhấn Enter
      e.preventDefault();
      activate(document.activeElement, null);
    }
  });

  // Quay lại bằng nút Back (bfcache): đưa trang về trạng thái ban đầu
  window.addEventListener('pageshow', () => {
    entering = false;
    main.classList.remove('is-leaving');
    stage.classList.remove('is-entering');
    cards.forEach((c) => c.classList.remove('is-chosen'));
    setActive(null);
  });

  window.addEventListener('ctec:langchange', (e) => applyLanguage(e.detail.lang));

  initWorkshopCard();
  applyLanguage(lang);
});
