document.addEventListener('DOMContentLoaded', () => {
  // CTECSettings do ../workspace/assets/ctec-core.js định nghĩa (bọc window.CTEC)
  const Settings = window.CTECSettings;
  if (!Settings) {
    console.error('CTECSettings chưa được nạp từ ../workspace/assets/ctec-core.js');
    return;
  }

  const SETTING_I18N = {
    vi: {
      pageTitle: 'CTEC — Cài đặt hệ thống',
      homeTitle: 'Về trang chủ CTEC',
      title: 'Cài đặt hệ thống',
      subtitle: 'Tùy chỉnh ngôn ngữ và giao diện áp dụng cho toàn bộ cổng thông tin CTEC.',
      langLabel: 'Ngôn ngữ hiển thị',
      langDesc: 'Chạm để chuyển đổi Tiếng Việt / English trên tất cả phân hệ.',
      themeLabel: 'Chế độ giao diện',
      themeDesc: 'Đồng bộ giao diện Sáng / Tối cho toàn bộ trang và các tab đang mở.',
      themeLight: 'Sáng',
      themeDark: 'Tối',
      saved: 'Đã lưu & áp dụng toàn web',
      footerText: 'Cổng thông tin chính thức CTEC | Thực hiện bởi Nhat Minh'
    },
    en: {
      pageTitle: 'CTEC — System Settings',
      homeTitle: 'CTEC Home',
      title: 'System Settings',
      subtitle: 'Customize the language and appearance used across the entire CTEC portal.',
      langLabel: 'Display language',
      langDesc: 'Tap to switch between Tiếng Việt / English on every module.',
      themeLabel: 'Appearance',
      themeDesc: 'Sync Light / Dark mode across all pages and open tabs.',
      themeLight: 'Light',
      themeDark: 'Dark',
      saved: 'Saved & applied site-wide',
      footerText: 'Official CTEC Information Portal | Crafted by Nhat Minh'
    }
  };

  function applySettingLanguage(lang) {
    const t = SETTING_I18N[lang] || SETTING_I18N.vi;
    document.documentElement.lang = lang === 'en' ? 'en' : 'vi';
    document.title = t.pageTitle;
    const home = document.getElementById('homeLink');
    if (home) home.title = t.homeTitle;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = t[el.getAttribute('data-i18n')];
      if (v !== undefined) el.textContent = v;
    });
  }

  const toastEl = document.getElementById('setting-toast');
  let toastTimer = null;

  function showSavedToast() {
    if (!toastEl) return;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 1600);
  }

  // Segmented control: chạm 1 lần là áp dụng ngay (role="radiogroup" + roving tabindex).
  function createSegmented(containerId, initialValue, onChange) {
    const root = document.getElementById(containerId);
    if (!root) return null;

    const buttons = Array.from(root.querySelectorAll('.ctec-seg-btn'));
    let activeIndex = Math.max(0, buttons.findIndex((b) => b.dataset.value === initialValue));

    function render() {
      root.style.setProperty('--seg-index', String(activeIndex));
      buttons.forEach((btn, i) => {
        const on = i === activeIndex;
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
        btn.tabIndex = on ? 0 : -1;
      });
    }

    function select(idx, opts) {
      const { notify = true, focus = false } = opts || {};
      const next = Math.max(0, Math.min(buttons.length - 1, idx));
      const changed = next !== activeIndex;
      activeIndex = next;
      render();
      if (focus) buttons[next].focus();
      if (changed && notify) {
        onChange(buttons[next].dataset.value);
        showSavedToast();
      }
    }

    buttons.forEach((btn, i) => btn.addEventListener('click', () => select(i)));

    root.addEventListener('keydown', (e) => {
      let target = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') target = activeIndex + 1;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') target = activeIndex - 1;
      else if (e.key === 'Home') target = 0;
      else if (e.key === 'End') target = buttons.length - 1;
      if (target === null) return;
      e.preventDefault();
      select(target, { focus: true });
    });

    render();
    // Bật hiệu ứng trượt sau lần vẽ đầu để thanh không "chạy" từ vị trí 0 khi mở trang
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));

    return {
      setValue(val) {
        const idx = buttons.findIndex((b) => b.dataset.value === val);
        if (idx !== -1) select(idx, { notify: false });
      }
    };
  }

  const langControl = createSegmented('seg-lang', Settings.getLang(), (newLang) => {
    Settings.setLang(newLang);
  });

  const themeControl = createSegmented('seg-theme', Settings.getTheme(), (newTheme) => {
    Settings.setTheme(newTheme);
  });

  applySettingLanguage(Settings.getLang());

  // Đổi từ chính trang này hoặc từ tab khác (BroadcastChannel) đều cập nhật lại giao diện + nút chọn
  window.addEventListener('ctec:settingschange', (e) => {
    const d = (e && e.detail) || {};
    if (d.lang) {
      applySettingLanguage(d.lang);
      if (langControl) langControl.setValue(d.lang);
    }
    if (d.theme && themeControl) themeControl.setValue(d.theme);
  });
});
