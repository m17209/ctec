/* Thẻ "Tài khoản" trên trang Cài đặt. Phiên đăng nhập do ctec-core.js đọc (/api/auth/me). */
document.addEventListener('DOMContentLoaded', () => {
  const CTEC = window.CTEC;
  const $ = (id) => document.getElementById(id);
  const card = $('account-card');
  if (!CTEC?.auth || !card) return;

  const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

  const TEXT = {
    vi: {
      title: 'Tài khoản', checking: 'Đang kiểm tra phiên đăng nhập…',
      signedOut: 'Đăng nhập để đặt tên người dùng và kích hoạt thành viên.',
      offline: 'Không kết nối được máy chủ tài khoản. Kiểm tra mạng rồi thử lại.',
      google: 'Đăng nhập bằng Google', retry: 'Thử lại', logout: 'Đăng xuất',
      member: 'Thành viên', guest: 'Khách', dept: 'Ban', codeActive: 'Mã đã kích hoạt',
      username: 'Tên người dùng', save: 'Lưu',
      usernameRule: '3–20 ký tự: a–z, 0–9, dấu _ và dấu chấm.',
      usernameFirst: 'Lần đầu đặt được ngay. Sau đó phải chờ 30 ngày mới đổi tiếp.',
      usernameNext: 'Sau khi lưu, phải chờ 30 ngày mới đổi tiếp.',
      locked: (t) => `Đã khóa. Đổi lại được sau ${t}.`,
      confirmTitle: 'Đổi tên người dùng?', confirmMsg: (n) => `Tên mới là @${n}. Bạn sẽ không đổi lại được trong 30 ngày.`,
      confirmOk: 'Lưu tên', usernameSaved: 'Đã lưu tên người dùng.',
      activation: 'Mã kích hoạt', activationPh: 'VD: DELSNM', activate: 'Kích hoạt',
      transfer: 'Mã chuyển từ Gmail cũ', claim: 'Nhận lại',
      changeEmail: 'Đổi Gmail', newEmail: 'Gmail mới', getCode: 'Lấy mã chuyển', copy: 'Sao chép', copied: 'Đã sao chép',
      transferHelp: (e) => `Sao chép mã, đăng xuất, đăng nhập bằng ${e} rồi nhập vào ô "Mã chuyển từ Gmail cũ".`,
      expires: (t) => `Mã hết hạn sau ${t}.`, expired: 'Mã đã hết hạn. Hãy lấy mã mới.',
      day: () => 'ngày', empty: 'Hãy nhập vào ô này.', badEmail: 'Địa chỉ Gmail không hợp lệ.',
      network: 'Không kết nối được máy chủ. Hãy thử lại.', expiredSession: 'Phiên đã hết hạn. Hãy đăng nhập lại.',
      authDenied: 'Bạn đã hủy đăng nhập.', authError: 'Đăng nhập không thành công. Hãy thử lại.'
    },
    en: {
      title: 'Account', checking: 'Checking your session…',
      signedOut: 'Sign in to choose a username and activate your membership.',
      offline: 'Cannot reach the account server. Check your connection and try again.',
      google: 'Sign in with Google', retry: 'Try again', logout: 'Sign out',
      member: 'Member', guest: 'Guest', dept: 'Department', codeActive: 'Activated code',
      username: 'Username', save: 'Save',
      usernameRule: '3–20 characters: a–z, 0–9, underscore and dot.',
      usernameFirst: 'Your first choice applies right away. After that you wait 30 days to change it.',
      usernameNext: 'After saving, you wait 30 days to change it again.',
      locked: (t) => `Locked. You can change it in ${t}.`,
      confirmTitle: 'Change username?', confirmMsg: (n) => `Your new name is @${n}. You cannot change it again for 30 days.`,
      confirmOk: 'Save username', usernameSaved: 'Username saved.',
      activation: 'Activation code', activationPh: 'e.g. DELSNM', activate: 'Activate',
      transfer: 'Transfer code from your old Gmail', claim: 'Restore',
      changeEmail: 'Change Gmail', newEmail: 'New Gmail', getCode: 'Get transfer code', copy: 'Copy', copied: 'Copied',
      transferHelp: (e) => `Copy the code, sign out, sign in with ${e}, then enter it under "Transfer code from your old Gmail".`,
      expires: (t) => `The code expires in ${t}.`, expired: 'The code has expired. Get a new one.',
      day: (n) => (n === 1 ? 'day' : 'days'), empty: 'Fill in this field.', badEmail: 'Enter a valid Gmail address.',
      network: 'Cannot reach the server. Please try again.', expiredSession: 'Your session expired. Please sign in again.',
      authDenied: 'Sign-in was cancelled.', authError: 'Sign-in failed. Please try again.'
    }
  };

  // Worker trả lỗi bằng tiếng Việt → bản tiếng Anh tra theo (hành động, mã HTTP)
  const EN_ERRORS = {
    username: { 400: 'That username is not allowed or is already yours.', 409: 'That username is taken.', 429: 'You can only change your username every 30 days.' },
    'verify-member': { 400: 'Incorrect activation code.', 409: 'This code or account is already activated.', 429: 'Too many attempts. Wait a few minutes.' },
    'confirm-email-change': { 400: 'Invalid or expired code, or it was issued for another Gmail.', 409: 'Could not transfer to this account.', 429: 'Too many attempts. Wait a few minutes.' },
    'request-email-change': { 400: 'Enter a valid Gmail that differs from the current one.', 403: 'Only members can do this.', 429: 'Too many requests. Try again later.' },
    logout: {}
  };

  const lang = () => (CTEC.getSavedLang() === 'en' ? 'en' : 'vi');
  const tx = () => TEXT[lang()];

  // ?auth=ok|denied|error do Worker gắn vào khi quay về từ Google
  const url = new URL(window.location.href);
  const authResult = url.searchParams.get('auth');
  if (authResult) {
    url.searchParams.delete('auth');
    window.history.replaceState(window.history.state, '', url);
  }

  let shownUserId = null;
  let transfer = null; // { code, newEmail, expiresAt }
  let refreshingLock = false;
  const busy = new Set();

  // Thông báo lưu dạng khóa để đổi ngôn ngữ là dịch theo
  const messages = new Map();
  function setMessage(el, message, isError = true) {
    if (!el) return;
    if (message) messages.set(el, { message, isError });
    else messages.delete(el);
    paintMessage(el);
  }
  function paintMessage(el) {
    const m = messages.get(el);
    el.textContent = m ? m.message(tx()) : '';
    el.classList.toggle('is-error', Boolean(m?.isError));
    el.classList.toggle('is-ok', Boolean(m && !m.isError));
  }

  function formatLeft(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const d = Math.floor(total / 86400);
    const two = (n) => String(n).padStart(2, '0');
    const clock = `${two(Math.floor(total / 3600) % 24)}:${two(Math.floor(total / 60) % 60)}:${two(total % 60)}`;
    return d ? `${d} ${tx().day(d)} ${clock}` : clock;
  }

  // Phần thay đổi theo từng giây: khóa username và hạn mã chuyển
  function tick() {
    const t = tx();
    const user = CTEC.auth.getUser();
    if (user) {
      const now = CTEC.getServerNowMs();
      const left = (Number(user.usernameChangeableAt) || 0) - now;
      const locked = left > 0;
      $('acc-username').disabled = locked;
      $('acc-form-username').querySelector('button').disabled = locked || busy.has('username');
      $('acc-username-hint').textContent = locked
        ? t.locked(formatLeft(left))
        : `${t.usernameRule} ${user.usernameUpdatedAt ? t.usernameNext : t.usernameFirst}`;
      // Máy chủ nói còn khóa nhưng đã hết giờ → đọc lại một lần
      if (!locked && !user.canChangeUsername && !refreshingLock) {
        refreshingLock = true;
        CTEC.auth.refresh();
      }
    }
    if (transfer) {
      const left = transfer.expiresAt - CTEC.getServerNowMs();
      $('acc-transfer-left').textContent = left > 0 ? t.expires(formatLeft(left)) : t.expired;
      $('acc-transfer-code').textContent = left > 0 ? transfer.code : '—';
      $('acc-copy').disabled = left <= 0;
      $('acc-transfer-help').textContent = t.transferHelp(transfer.newEmail);
    }
  }

  function render() {
    const t = tx();
    const { loading, user, offline } = CTEC.auth.getState();
    const member = user?.role === 'member';

    card.querySelectorAll('[data-acc]').forEach((el) => { el.textContent = t[el.dataset.acc]; });
    card.querySelectorAll('[data-acc-ph]').forEach((el) => { el.placeholder = t[el.dataset.accPh]; });

    // Đổi tài khoản → xóa dữ liệu nhập của tài khoản trước
    if ((user?.id ?? user?.username ?? null) !== shownUserId) {
      shownUserId = user?.id ?? user?.username ?? null;
      card.querySelectorAll('form').forEach((f) => f.reset());
      messages.forEach((_, el) => setMessage(el, null));
      transfer = null;
      refreshingLock = false;
      $('acc-email-panel').hidden = true;
      $('acc-change-email').setAttribute('aria-expanded', 'false');
      if (user?.usernameUpdatedAt) $('acc-username').value = user.username || '';
    }

    let status = t.checking;
    if (!loading) {
      if (offline) status = t.offline;
      else if (user) status = [`@${user.username}`, user.email].filter(Boolean).join(' · ');
      else status = authResult === 'denied' ? t.authDenied : authResult === 'error' ? t.authError : t.signedOut;
    }
    $('acc-status').textContent = status;
    $('acc-username').placeholder = user?.username || '';

    $('acc-badge').hidden = !user;
    $('acc-badge').textContent = member ? t.member : t.guest;
    $('acc-badge').classList.toggle('is-member', member);

    $('acc-signed-out').hidden = loading || offline || Boolean(user);
    $('acc-retry').hidden = loading || !offline;
    $('acc-signed-in').hidden = !user;
    $('acc-member').hidden = !member;
    $('acc-member-code').textContent = user?.member?.memberCode || '';

    // Huy hiệu Ban gắn với tài khoản (GUEST → nhãn Khách)
    const dept = CTEC.auth.getDept();
    $('acc-dept-badge').innerHTML = dept === CTEC.GUEST_DEPT
      ? CTEC.renderDeptBadge(dept, t.guest)
      : CTEC.renderDeptBadge(dept, CTEC.DEPT_KEYS.includes(dept) ? CTEC.getDeptLabel(dept, lang()) : dept);
    $('acc-guest').hidden = !user || member;
    $('acc-change-email').hidden = !member;
    $('acc-transfer-result').hidden = !member || !transfer;
    if (!member) $('acc-email-panel').hidden = true;

    messages.forEach((_, el) => paintMessage(el));
    tick();
  }

  async function post(action, body) {
    let res;
    try {
      res = await fetch(`${CTEC.API_BASE_URL}/api/auth/${action}`, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (_) {
      throw { text: (t) => t.network };
    }
    const data = await res.json().catch(() => null);
    if (res.ok && data?.ok) return data;
    throw {
      status: res.status,
      text: (t) => {
        if (res.status === 401) return t.expiredSession;
        if (t === TEXT.en) return EN_ERRORS[action][res.status] || `Request failed (HTTP ${res.status}).`;
        return data?.error || `Lỗi HTTP ${res.status}`;
      }
    };
  }

  // Chạy một hành động: chống bấm đúp, báo lỗi ngay dưới ô vừa dùng
  async function run(key, button, msgEl, task) {
    if (busy.has(key)) return;
    busy.add(key);
    button.disabled = true;
    setMessage(msgEl, null);
    try {
      await task();
    } catch (err) {
      setMessage(msgEl, err.text || ((t) => t.network));
      if (err.status === 401) await CTEC.auth.refresh();
    } finally {
      busy.delete(key);
      button.disabled = false;
      tick();
    }
  }

  async function reload() {
    await CTEC.auth.refresh();
    CTEC.auth.notifyTabs();
  }

  function onSubmit(formId, inputId, key, task) {
    const form = $(formId);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = $(inputId).value.trim();
      const msg = form.querySelector('.acc-msg');
      if (!value) { setMessage(msg, (t) => t.empty); $(inputId).focus(); return; }
      run(key, form.querySelector('button[type="submit"]'), msg, () => task(value, msg));
    });
  }

  onSubmit('acc-form-username', 'acc-username', 'username', async (value, msg) => {
    const username = value.replace(/^@/, '').toLowerCase();
    if (!USERNAME_RE.test(username)) { setMessage(msg, (t) => t.usernameRule); return; }
    const ok = await CTEC.confirmDialog({
      title: tx().confirmTitle, message: tx().confirmMsg(username),
      confirmLabel: tx().confirmOk, tone: 'primary'
    });
    if (!ok) return;
    await post('username', { username });
    await reload();
    $('acc-username').value = username;
    setMessage(msg, (t) => t.usernameSaved, false);
  });

  onSubmit('acc-form-verify', 'acc-code', 'verify', async (code) => {
    await post('verify-member', { code });
    await reload();
  });

  onSubmit('acc-form-transfer', 'acc-transfer', 'claim', async (code) => {
    await post('confirm-email-change', { code });
    shownUserId = null; // username vừa lấy lại từ tài khoản cũ
    await reload();
  });

  onSubmit('acc-form-email', 'acc-new-email', 'email', async (newEmail, msg) => {
    if (!$('acc-new-email').validity.valid) { setMessage(msg, (t) => t.badEmail); return; }
    const data = await post('request-email-change', { newEmail });
    transfer = { code: data.code, newEmail: data.newEmail, expiresAt: data.expiresAt };
    render();
  });

  $('acc-change-email').addEventListener('click', () => {
    const panel = $('acc-email-panel');
    panel.hidden = !panel.hidden;
    $('acc-change-email').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) $('acc-new-email').focus();
  });

  $('acc-copy').addEventListener('click', async () => {
    const button = $('acc-copy');
    try {
      await navigator.clipboard.writeText(transfer.code);
      button.textContent = tx().copied;
      setTimeout(() => { button.textContent = tx().copy; }, 1600);
    } catch (_) {
      // Không có quyền clipboard: bôi đen mã để người dùng tự chép
      window.getSelection().selectAllChildren($('acc-transfer-code'));
    }
  });

  $('acc-google').addEventListener('click', () => {
    window.location.href = `${CTEC.API_BASE_URL}/api/auth/google?redirect=${encodeURIComponent(window.location.href)}`;
  });
  $('acc-retry').addEventListener('click', () => CTEC.auth.refresh());
  $('acc-logout').addEventListener('click', () => run('logout', $('acc-logout'), $('acc-logout-msg'), async () => {
    await post('logout');
    await reload();
  }));

  window.addEventListener('ctec:authchange', render);
  window.addEventListener('ctec:langchange', render);
  setInterval(tick, 1000);
  render();
});
