/* ============================================================================
 * CTEC Administrator — admin-tabs.js
 * ----------------------------------------------------------------------------
 * Chọn tab (Roster / Fund / Schedule / Radio / Tài khoản) bằng wheel picker thay cho hàng nút.
 * Hàng nút gốc vẫn nằm trong DOM (ẩn) nên các module khác tiếp tục tô màu / đếm số như cũ.
 * Kèm tab Tài khoản (GET /api/admin/users, DELETE /api/admin/users/:id).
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
    { value: 'radio', btn: 'tabBtnRadio', icon: 'fa-radio', color: 'text-sky-600' },
    { value: 'accounts', btn: 'tabBtnAccounts', icon: 'fa-user-shield', color: 'text-rose-600' }
  ];
  const WHEEL_ID = 'adminTabWheel';
  const $ = (id) => document.getElementById(id);
  let current = 'roster';
  // Đọc ngay khi file chạy: admin-app sẽ ghi đè hash thành #roster lúc khởi tạo
  const initialTab = location.hash.replace('#', '');

  /* ---------------- TAB TÀI KHOẢN ---------------- */
  const TEXT = {
    vi: {
      tab: 'Tài khoản', total: 'Tổng tài khoản', online: 'Đang trong phiên đăng nhập', members: 'Member', guests: 'Guest',
      all: 'Tất cả', member: 'Member', guest: 'Guest', reload: 'Tải lại',
      username: 'Username', name: 'Tên', email: 'Email', role: 'Role', code: 'Mã', session: 'Trạng thái phiên', delete: 'Xóa',
      active: 'Đang đăng nhập', inactive: 'Không có phiên', you: 'Bạn',
      locked: 'Nhập ADMIN_TOKEN để xem danh sách tài khoản.', loading: 'Đang tải…', empty: 'Không có tài khoản nào.',
      shown: (n) => `${n} tài khoản`, failed: (m) => `Không tải được: ${m}`,
      deleteTitle: 'Xóa tài khoản?',
      deleteMsg: (n) => `Xóa @${n} và mọi phiên đăng nhập của tài khoản này. Mã kích hoạt (nếu có) sẽ dùng lại được. Không thể hoàn tác.`,
      deleted: (n) => `Đã xóa @${n}.`, deleteFailed: (m) => `Không xóa được: ${m}`
    },
    en: {
      tab: 'Accounts', total: 'Total accounts', online: 'Signed-in sessions', members: 'Members', guests: 'Guests',
      all: 'All', member: 'Member', guest: 'Guest', reload: 'Reload',
      username: 'Username', name: 'Name', email: 'Email', role: 'Role', code: 'Code', session: 'Session', delete: 'Delete',
      active: 'Signed in', inactive: 'No session', you: 'You',
      locked: 'Enter ADMIN_TOKEN to view accounts.', loading: 'Loading…', empty: 'No accounts.',
      shown: (n) => `${n} account${n === 1 ? '' : 's'}`, failed: (m) => `Could not load: ${m}`,
      deleteTitle: 'Delete account?',
      deleteMsg: (n) => `Delete @${n} and all of its sessions. Its activation code (if any) becomes usable again. This cannot be undone.`,
      deleted: (n) => `Deleted @${n}.`, deleteFailed: (m) => `Could not delete: ${m}`
    }
  };
  const tx = () => TEXT[CTEC.getSavedLang() === 'en' ? 'en' : 'vi'];

  const acct = { data: null, filter: 'all', loading: false, note: null, seq: 0 };
  const authed = () => Boolean(window.__ctecAdminAuthenticated && CTEC.getAdminToken());

  // Dữ liệu người dùng (tên Google, email) luôn gán bằng textContent
  function cell(row, content, className = '') {
    const td = document.createElement('td');
    td.className = `py-2 px-4 border-r border-slate-100 ${className}`;
    td.append(content);
    row.append(td);
    return td;
  }

  function renderAccounts() {
    const t = tx();
    document.querySelectorAll('[data-acct]').forEach((el) => { el.textContent = t[el.dataset.acct]; });
    ['total', 'online', 'members', 'guests'].forEach((k) => {
      $(`acctStat-${k}`).textContent = acct.data ? String(acct.data.stats[k]) : '—';
    });
    document.querySelectorAll('[data-acct-filter]').forEach((b) => {
      const on = b.dataset.acctFilter === acct.filter;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('bg-indigo-600', on);
      b.classList.toggle('text-white', on);
      b.classList.toggle('text-slate-600', !on);
    });

    const users = (acct.data?.users || []).filter((u) => acct.filter === 'all' || u.role === acct.filter);
    let status = t.locked;
    if (acct.loading) status = t.loading;
    else if (acct.note) status = acct.note(t);
    else if (acct.data) status = users.length ? t.shown(users.length) : t.empty;
    $('acctStatus').textContent = status;
    $('acctReloadBtn').disabled = acct.loading;

    const meId = CTEC.auth?.getUser()?.id;
    $('acctBody').replaceChildren(...users.map((u) => {
      const row = document.createElement('tr');
      row.className = 'hover:bg-slate-50/70';
      cell(row, `@${u.username || '—'}`, 'font-bold whitespace-nowrap');
      const nameCell = cell(row, u.name || '—');
      if (u.memberName && u.memberName !== u.name) {
        const real = document.createElement('div');
        real.className = 'text-xs text-slate-500';
        real.textContent = u.memberName;
        nameCell.append(real);
      }
      cell(row, u.email || '—', 'text-xs break-all');
      const role = document.createElement('span');
      role.className = `px-2 py-0.5 rounded-full text-xs font-bold ${u.role === 'member' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`;
      role.textContent = u.role === 'member' ? t.member : t.guest;
      cell(row, role);
      cell(row, u.memberCode || '—', 'font-mono text-xs font-bold whitespace-nowrap');
      cell(row, `${u.hasSession ? '●' : '○'} ${u.hasSession ? t.active : t.inactive}`,
        `text-xs font-semibold whitespace-nowrap ${u.hasSession ? 'text-emerald-600' : 'text-slate-500'}`);
      const last = document.createElement('td');
      last.className = 'py-2 px-3 text-center';
      if (u.id === meId) {
        last.textContent = t.you; // Worker không cho tự xóa tài khoản đang dùng
        last.classList.add('text-xs', 'text-slate-500');
      } else {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'w-9 h-9 rounded-lg text-red-600 hover:bg-red-50 transition cursor-pointer';
        del.title = `${t.delete} @${u.username}`;
        del.setAttribute('aria-label', del.title);
        del.innerHTML = '<i class="fa-solid fa-trash-can" aria-hidden="true"></i>';
        del.addEventListener('click', () => deleteAccount(u, del));
        last.append(del);
      }
      row.append(last);
      return row;
    }));
  }

  async function loadAccounts() {
    if (!authed()) { acct.data = null; acct.note = null; renderAccounts(); return; }
    const seq = ++acct.seq;
    acct.loading = true;
    acct.note = null;
    renderAccounts();
    try {
      const res = await CTEC.adminWorkerJson('/api/admin/users');
      if (seq !== acct.seq) return; // đã khóa lại hoặc có lượt tải mới hơn
      acct.data = { stats: res.stats, users: res.users };
    } catch (err) {
      if (seq !== acct.seq) return;
      acct.data = null;
      acct.note = (t) => t.failed(err.message);
    }
    acct.loading = false;
    renderAccounts();
  }

  async function deleteAccount(user, button) {
    if (!authed()) return;
    const ok = await CTEC.confirmDialog({
      title: tx().deleteTitle, message: tx().deleteMsg(user.username),
      confirmLabel: tx().delete, tone: 'danger'
    });
    if (!ok) return;
    button.disabled = true;
    try {
      await CTEC.adminWorkerJson(`/api/admin/users/${encodeURIComponent(user.id)}`, { method: 'DELETE' });
      await loadAccounts();
      acct.note = (t) => t.deleted(user.username);
    } catch (err) {
      button.disabled = false;
      acct.note = (t) => t.deleteFailed(err.message);
    }
    renderAccounts();
  }

  function showAccounts(show) {
    $('panelAccounts').classList.toggle('hidden', !show);
    // Đồng bộ / Tải lại / Reset D1 không áp dụng cho tài khoản
    $('adminDataActions').classList.toggle('hidden', show);
  }

  function initAccounts() {
    $('acctFilters').addEventListener('click', (e) => {
      const b = e.target.closest('[data-acct-filter]');
      if (!b) return;
      acct.filter = b.dataset.acctFilter;
      acct.note = null;
      renderAccounts();
    });
    $('acctReloadBtn').addEventListener('click', () => {
      if (window.requireAdminAuth()) loadAccounts();
    });
    window.addEventListener('ctec:adminauth', () => {
      if (!authed()) { acct.seq++; acct.data = null; acct.loading = false; acct.note = null; }
      // Form xác thực có thể báo hai lần liền → đang tải thì thôi
      if (current === 'accounts' && !acct.loading) loadAccounts();
    });
    renderAccounts();
  }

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

  function setWheelTo(value) {
    CTEC.setWheelValue(WHEEL_ID, value);
    paintTrigger(value);
  }

  function init() {
    initAccounts();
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
      const isAccounts = tab === 'accounts';
      showAccounts(isAccounts);
      // Chuyển về 'roster' trước để module Events / Radio ngừng nhận phím tắt, rồi mới ẩn bảng Roster
      const r = typeof prev === 'function' ? prev(isAccounts ? 'roster' : tab) : undefined;
      if (isAccounts) {
        $('panelRoster').classList.add('hidden');
        history.replaceState(null, '', '#accounts');
        loadAccounts();
        window.requireAdminAuth?.();
      }
      if (TABS.some((x) => x.value === tab)) {
        current = tab;
        CTEC.setWheelValue(WHEEL_ID, tab);
        paintTrigger(tab);
      }
      return r;
    };

    setWheelTo(current);
    if (initialTab !== current && TABS.some((x) => x.value === initialTab)) window.switchAdminTab(initialTab);

    window.addEventListener('ctec:langchange', () => {
      renderAccounts(); // đổi nhãn tab trước khi wheel đọc lại
      setTimeout(() => {
        CTEC.updateWheelOptions(WHEEL_ID, options(), true);
        paintTrigger(current);
      }, 0);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(init, 0));
  else setTimeout(init, 0);
})();
