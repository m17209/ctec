/* ============================================================================
 * CTEC Administrator — admin-tabs.js
 * ----------------------------------------------------------------------------
 * Chọn tab (Roster / Fund / Schedule / Radio) bằng wheel picker thay cho hàng nút.
 * Hàng nút gốc vẫn nằm trong DOM (ẩn) nên các module khác tiếp tục tô màu / đếm số như cũ.
 * Nạp SAU admin-app.js, admin-events.js, admin-radio.js.
 * ========================================================================== */
(() => {
  'use strict';
  const CTEC = window.CTEC;
  if (!CTEC || !CTEC.createWheelPicker) return;

  const TABS = [
    { value: 'roster', btn: 'tabBtnRoster', icon: 'fa-users', color: 'text-indigo-600' },
    { value: 'fund', btn: 'tabBtnFund', icon: 'fa-wallet', color: 'text-emerald-600' },
    { value: 'events', btn: 'tabBtnEvents', icon: 'fa-calendar-days', color: 'text-amber-600' },
    { value: 'radio', btn: 'tabBtnRadio', icon: 'fa-radio', color: 'text-sky-600' }
  ];
  const WHEEL_ID = 'adminTabWheel';
  const $ = (id) => document.getElementById(id);
  let current = 'roster';

  // Nhãn lấy từ chính nút gốc (đã được dịch vi/en) nên luôn đúng ngôn ngữ
  const labelOf = (tab) => {
    const span = $(tab.btn)?.querySelector('span.truncate');
    return (span && span.textContent.trim()) || tab.value;
  };
  const options = () => TABS.map((tab) => ({ value: tab.value, label: labelOf(tab) }));

  function paintTrigger(value) {
    const tab = TABS.find((x) => x.value === value) || TABS[0];
    const icon = $('adminTabIcon');
    if (icon) icon.className = `fa-solid ${tab.icon} ${tab.color}`;
    const lbl = $('adminTabLabel');
    if (lbl) lbl.textContent = labelOf(tab);
  }

  function init() {
    CTEC.createWheelPicker({
      id: WHEEL_ID,
      listId: 'adminTabList',
      labelId: 'adminTabLabel',
      options: options(),
      onSelect: (val) => {
        if (val === current) return;
        current = val;
        paintTrigger(val);
        // Gọi bản đã được admin-events / admin-radio bọc lại
        window.switchAdminTab(val);
      }
    });

    $('adminTabTrigger').addEventListener('click', (e) => CTEC.toggleWheel(WHEEL_ID, e));
    $('adminTabWheel').addEventListener('click', (e) => {
      if (e.target.closest('[data-wheel-done]')) CTEC.closeAllWheels();
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#' + WHEEL_ID)) CTEC.closeAllWheels();
    });

    // Khi tab đổi từ nơi khác (URL #radio, nạp trang…) thì wheel đi theo
    const prev = window.switchAdminTab;
    window.switchAdminTab = function wheelSyncedSwitch(tab) {
      const r = typeof prev === 'function' ? prev(tab) : undefined;
      if (TABS.some((x) => x.value === tab)) {
        current = tab;
        CTEC.setWheelValue(WHEEL_ID, tab);
        paintTrigger(tab);
      }
      return r;
    };

    const hash = location.hash.replace('#', '');
    const start = TABS.some((x) => x.value === hash) ? hash : current;
    CTEC.setWheelValue(WHEEL_ID, start);
    paintTrigger(start);

    window.addEventListener('ctec:langchange', () => {
      setTimeout(() => {
        CTEC.updateWheelOptions(WHEEL_ID, options(), true);
        paintTrigger(current);
      }, 0);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
  else setTimeout(init, 0);
})();
