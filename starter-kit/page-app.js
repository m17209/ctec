/* ============================================================================
 * JS mẫu cho trang mới — tự động đồng bộ VI/EN và Light/Dark với CTEC Core
 * ========================================================================== */
(() => {
  const I18N = {
    vi: {
      pageTitle: 'CTEC — Trang mới',
      subBrand: 'Module',
      kicker: 'CTEC · MODULE MỚI',
      heroTitle: 'Tiêu đề trang mới',
      heroDesc: 'Mô tả ngắn gọn bằng tiếng Việt (tự động đổi sang tiếng Anh khi chuyển ngôn ngữ).',
      badgeSample: 'Mới',
      cardTitle: 'Thẻ nội dung mẫu',
      cardDesc: 'Tuân thủ quy tắc 60% nền trung tính, 30% Xanh–Vàng chủ đạo, 10% Cam điểm nhấn.',
      ctaBtn: 'Hành động chính'
    },
    en: {
      pageTitle: 'CTEC — New Page',
      subBrand: 'Module',
      kicker: 'CTEC · NEW MODULE',
      heroTitle: 'New Page Title',
      heroDesc: 'Short description in English (switches automatically with site language).',
      badgeSample: 'New',
      cardTitle: 'Sample Card',
      cardDesc: 'Follows the 60% neutral surface, 30% Blue–Gold brand, 10% Orange accent rule.',
      ctaBtn: 'Primary Action'
    }
  };

  function applyI18n(lang) {
    const dict = I18N[lang === 'en' ? 'en' : 'vi'];
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key] !== undefined) el.textContent = dict[key];
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    const lang = window.CTEC ? window.CTEC.getSavedLang() : 'vi';
    applyI18n(lang);

    window.addEventListener('ctec:langchange', (e) => {
      applyI18n(e.detail?.lang || 'vi');
    });

    document.getElementById('demoActionBtn')?.addEventListener('click', () => {
      const isEn = (window.CTEC?.getSavedLang() || 'vi') === 'en';
      alert(isEn ? 'Action triggered!' : 'Đã thực hiện thao tác!');
    });
  });
})();
