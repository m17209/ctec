/* ============================================================================
 * CTEC Administrator — admin-radio.js
 * ----------------------------------------------------------------------------
 * Tab 4: Radio (Booth 02). Admin chọn nội dung cho trang Radio (workshop/radio):
 *   • Kênh 1–6 — mỗi kênh một link YouTube (video hoặc danh sách phát), trang Radio chỉ phát tiếng.
 *   • Kênh 7/8 — các file trong /workspace/assets/radio-achieve/ ; admin giữ "seed" để
 *               tạo thứ tự "a" (kênh 7) và đảo ngược của "a" (kênh 8).
 *
 * Phụ thuộc : ../assets/ctec-core.js (window.CTEC), admin-app.js, admin-events.js (tải trước)
 * Worker API: GET  /api/radio                → { ok, radio: { youtubeUrl, shuffleSeed } }
 *             POST /api/admin/radio/save     body { youtubeUrls:[6 link], youtubeUrl, shuffleSeed }
 *             (youtubeUrl = link kênh 1, chỉ để tương thích Worker/bản web cũ; Worker mới dùng youtubeUrls)
 * ========================================================================== */
(() => {
  'use strict';

  if (!window.CTEC) {
    console.error('[admin-radio] Thiếu window.CTEC — hãy nạp ../assets/ctec-core.js trước admin-radio.js');
    return;
  }
  const CTEC = window.CTEC;

  const PLAYLIST_URL = '../assets/radio-achieve/playlist.json';
  const AUDIO_RE = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;
  const PREVIEW_N = 8;
  const YT_CHANNELS = 6;

  const rs = { youtubeUrls: Array(YT_CHANNELS).fill(''), shuffleSeed: 1, files: [], dirty: false, loaded: false, busy: false, active: false };
  const $ = (id) => document.getElementById(id);
  const esc = CTEC.escapeHtml;
  const curLang = () => CTEC.getSavedLang();

  /* ---------------- I18N ---------------- */
  const I18N = {
    vi: {
      tabRadio: 'Radio (Booth 02)',
      radioTitle: 'Quản lý Radio CTEC (Booth 02) — 8 kênh',
      saveRadioBtn: 'Lưu cấu hình Radio',
      ch1Title: 'Kênh 1–6: phát âm thanh từ link YouTube',
      ytLabel: 'Link YouTube (video hoặc danh sách phát)',
      ytNote: 'Mỗi kênh 1–6 phát phần tiếng của một link YouTube (trình phát được ẩn đi). Video bị chủ sở hữu tắt tính năng nhúng sẽ không phát được. Để trống kênh nào chưa muốn dùng.',
      ch78Title: 'Kênh 7 + 8: phát ngẫu nhiên từ thư mục radio-achieve',
      reshuffleBtn: 'Xáo trộn lại thứ tự "a"',
      ch7Order: 'Kênh 7 — thứ tự "a"',
      ch8Order: 'Kênh 8 — đảo ngược của "a"',
      radioNote1: 'Lưu ý:',
      radioNote2: 'Danh sách bài lấy từ file playlist.json trong thư mục radio-achieve — chạy "node tools/build-radio-playlist.js" mỗi khi thêm / xoá bài.',
      radioNote3: 'Thứ tự "a" được tạo từ seed đã lưu nên mọi thiết bị đều nghe cùng một thứ tự; bấm "Xáo trộn lại" rồi Lưu để đổi.',
      radioNote4: 'Trình duyệt chỉ cho phép phát tiếng sau khi người nghe chạm vào một kênh (hoặc xoay núm kênh) trên trang Radio.',
      stSaved: 'Đã đồng bộ', stDirty: 'Có thay đổi chưa lưu', stLoading: 'Đang tải…',
      files: '{n} file âm thanh', filesNone: 'Chưa có file nào (playlist.json trống hoặc chưa tạo)',
      ytEmpty: 'Chưa gắn link — kênh này sẽ báo "chưa cấu hình".',
      ytVideo: 'Video ID: {id}', ytList: 'Danh sách phát: {id}',
      ytBad: 'Link YouTube không hợp lệ.',
      toastSaved: 'Đã lưu cấu hình Radio.', toastSaveFail: 'Lưu thất bại: {msg}',
      toastLoadFail: 'Không đọc được cấu hình Radio: {msg}', toastBusy: 'Đang xử lý, vui lòng đợi…',
      errBadYt: 'Link YouTube của kênh {n} không hợp lệ — hãy kiểm tra lại hoặc để trống.',
      errNetwork: 'Không kết nối được tới Worker. Kiểm tra mạng rồi thử lại.',
      noReset: 'Tab Radio không có chức năng Reset D1.',
      empty: '(trống)'
    },
    en: {
      tabRadio: 'Radio (Booth 02)',
      radioTitle: 'CTEC Radio manager (Booth 02) — 8 channels',
      saveRadioBtn: 'Save Radio settings',
      ch1Title: 'Channels 1–6: play audio from a YouTube link',
      ytLabel: 'YouTube link (video or playlist)',
      ytNote: 'Each of channels 1–6 plays the sound of one YouTube link (the player is hidden). Videos whose owner disabled embedding cannot be played. Leave a channel empty to skip it.',
      ch78Title: 'Channels 7 + 8: shuffle from the radio-achieve folder',
      reshuffleBtn: 'Reshuffle order "a"',
      ch7Order: 'Channel 7 — order "a"',
      ch8Order: 'Channel 8 — reverse of "a"',
      radioNote1: 'Notes:',
      radioNote2: 'Tracks come from playlist.json in the radio-achieve folder — run "node tools/build-radio-playlist.js" whenever you add / remove files.',
      radioNote3: 'Order "a" is generated from the saved seed so every device hears the same order; press "Reshuffle" then Save to change it.',
      radioNote4: 'Browsers only allow sound after the listener taps a channel (or turns the channel knob) on the Radio page.',
      stSaved: 'In sync', stDirty: 'Unsaved changes', stLoading: 'Loading…',
      files: '{n} audio files', filesNone: 'No files yet (playlist.json is empty or missing)',
      ytEmpty: 'No link set — this channel will show "not configured".',
      ytVideo: 'Video ID: {id}', ytList: 'Playlist: {id}',
      ytBad: 'Invalid YouTube link.',
      toastSaved: 'Radio settings saved.', toastSaveFail: 'Save failed: {msg}',
      toastLoadFail: 'Could not load Radio settings: {msg}', toastBusy: 'Busy, please wait…',
      errBadYt: 'The YouTube link for channel {n} is invalid — fix it or leave it empty.',
      errNetwork: 'Cannot reach the Worker. Check your connection and try again.',
      noReset: 'The Radio tab has no Reset D1 action.',
      empty: '(empty)'
    }
  };
  function t(key, vars) {
    const dict = I18N[curLang()] || I18N.vi;
    let s = dict[key] ?? I18N.vi[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
    return s;
  }
  function applyStaticI18n() {
    document.querySelectorAll('[data-radio-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-radio-i18n'));
    });
  }

  /* ---------------- Tiện ích ---------------- */
  const TOAST = {
    success: ['bg-emerald-50 text-emerald-700 border-emerald-200', 'fa-circle-check'],
    error: ['bg-red-50 text-red-700 border-red-200', 'fa-circle-exclamation'],
    warn: ['bg-amber-50 text-amber-800 border-amber-200', 'fa-triangle-exclamation'],
    info: ['bg-indigo-50 text-indigo-700 border-indigo-200', 'fa-circle-info']
  };
  const ALL_TOAST = Object.values(TOAST).flatMap((v) => v[0].split(' '));
  let toastTimer = null;
  function showToast(message, type = 'success', ms) {
    const el = $('toastBanner');
    if (!el) return;
    const [cls, icon] = TOAST[type] || TOAST.info;
    el.classList.remove(...ALL_TOAST);
    el.classList.add(...cls.split(' '));
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.innerHTML = `<i class="fa-solid ${icon} shrink-0"></i><span class="min-w-0 break-words"></span>`;
    el.lastElementChild.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), ms || (type === 'error' ? 7000 : 4000));
  }
  function errMsg(err) {
    const m = String(err?.message || err || '');
    if (err instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(m)) return t('errNetwork');
    return m || 'Unknown error';
  }
  function checkAdminAuth() {
    if (typeof window.requireAdminAuth === 'function') return window.requireAdminAuth();
    if (window.__ctecAdminAuthenticated && CTEC.getAdminToken && CTEC.getAdminToken()) return true;
    if (typeof window.openAdminAuthModal === 'function') window.openAdminAuthModal(false);
    return false;
  }
  function setBtnBusy(btn, busy) {
    if (!btn) return;
    btn.disabled = busy;
    const icon = btn.querySelector('i');
    if (!icon) return;
    if (busy) { icon.dataset.prevClass = icon.className; icon.className = 'fa-solid fa-spinner fa-spin'; }
    else if (icon.dataset.prevClass) { icon.className = icon.dataset.prevClass; delete icon.dataset.prevClass; }
  }

  // Thuật toán xáo trộn có seed — GIỐNG HỆT workshop/radio/radio-app.js
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let x = Math.imul(a ^ (a >>> 15), 1 | a);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function buildOrderA(files, seed) {
    const arr = files.slice().sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
    const rnd = mulberry32(Number(seed) || 1);
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function parseYouTube(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (/^[\w-]{11}$/.test(s)) return { video: s };
    let u;
    try { u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch (_) { return null; }
    const host = u.hostname.replace(/^(www|m|music)\./, '');
    let video = null;
    const list = u.searchParams.get('list');
    if (host === 'youtu.be') video = u.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') video = u.searchParams.get('v');
      else { const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/); if (m) video = m[1]; }
    } else return null;
    if (video && !/^[\w-]{11}$/.test(video)) video = null;
    if (list && !/^RD/i.test(list)) return { list };
    return video ? { video } : null;
  }
  // Lấy đúng 6 link từ phản hồi của Worker (youtubeUrls[]; Worker cũ chỉ có youtubeUrl → coi là kênh 1)
  function parseYtList(r) {
    let arr = null;
    const direct = r && (r.youtubeUrls ?? r.youtube_urls);
    if (Array.isArray(direct)) arr = direct;
    else {
      const raw = String((r && (r.youtubeUrl ?? r.youtube_url)) ?? '').trim();
      arr = raw ? [raw] : [];
    }
    return Array.from({ length: YT_CHANNELS }, (_, i) => String(arr[i] ?? '').trim());
  }
  const prettyName = (f) => f.replace(/^.*\//, '').replace(AUDIO_RE, '').replace(/_+/g, ' ').trim();

  /* ---------------- Hiển thị ---------------- */
  function setDirty(v) {
    rs.dirty = !!v;
    renderPill();
  }
  function renderPill() {
    const pill = $('radioStatePill');
    if (!pill) return;
    pill.textContent = !rs.loaded ? t('stLoading') : rs.dirty ? t('stDirty') : t('stSaved');
  }

  function renderYtPreview(n) {
    const box = $('radioYtPreview' + n);
    const input = $('radioYoutubeInput' + n);
    if (!box || !input) return;
    const raw = input.value.trim();
    if (!raw) { box.innerHTML = `<span>${esc(t('ytEmpty'))}</span>`; return; }
    const p = parseYouTube(raw);
    if (!p) { box.innerHTML = `<span class="text-red-600 font-semibold"><i class="fa-solid fa-circle-exclamation"></i> ${esc(t('ytBad'))}</span>`; return; }
    if (p.video) {
      box.innerHTML = `<img src="https://i.ytimg.com/vi/${esc(p.video)}/mqdefault.jpg" alt="" class="h-10 w-[4.4rem] rounded-md object-cover border border-slate-200" loading="lazy" onerror="this.style.display='none'">
        <span class="font-semibold text-slate-700"><i class="fa-solid fa-circle-check text-emerald-500"></i> ${esc(t('ytVideo', { id: p.video }))}</span>`;
    } else {
      box.innerHTML = `<span class="font-semibold text-slate-700"><i class="fa-solid fa-circle-check text-emerald-500"></i> ${esc(t('ytList', { id: p.list }))}</span>`;
    }
  }
  function renderAllYtPreviews() {
    for (let n = 1; n <= YT_CHANNELS; n++) renderYtPreview(n);
  }

  function renderOrder() {
    $('radioSeedText').textContent = String(rs.shuffleSeed);
    $('radioFileCount').textContent = rs.files.length ? '· ' + t('files', { n: rs.files.length }) : '· ' + t('filesNone');
    const a = buildOrderA(rs.files, rs.shuffleSeed);
    const rev = a.slice().reverse();
    const li = (arr) => arr.length
      ? arr.slice(0, PREVIEW_N).map((f) => `<li>${esc(prettyName(f))}</li>`).join('') + (arr.length > PREVIEW_N ? `<li class="list-none text-slate-400">… +${arr.length - PREVIEW_N}</li>` : '')
      : `<li class="list-none text-slate-400">${esc(t('empty'))}</li>`;
    $('radioOrderA').innerHTML = li(a);
    $('radioOrderRev').innerHTML = li(rev);
  }

  function renderAll() {
    for (let n = 1; n <= YT_CHANNELS; n++) {
      const input = $('radioYoutubeInput' + n);
      if (input) input.value = rs.youtubeUrls[n - 1] || '';
    }
    renderAllYtPreviews();
    renderOrder();
    renderPill();
  }

  /* ---------------- Tải / lưu ---------------- */
  async function loadFiles() {
    try {
      const r = await fetch(PLAYLIST_URL + '?_t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      const arr = Array.isArray(j) ? j : (j.files || []);
      rs.files = arr.map(String).filter((x) => AUDIO_RE.test(x));
    } catch (err) {
      console.warn('[admin-radio] Không đọc được playlist.json:', err);
      rs.files = [];
    }
  }

  async function loadRadioFromD1() {
    try {
      const data = await CTEC.fetchWorkerJson('/api/radio', { fresh: true });
      const r = data && (data.radio || data.config || data);
      rs.youtubeUrls = parseYtList(r);
      rs.shuffleSeed = Number(r?.shuffleSeed ?? r?.shuffle_seed) || 1;
    } catch (err) {
      console.warn('[admin-radio] Load failed:', err);
      showToast(t('toastLoadFail', { msg: errMsg(err) }), 'warn');
    }
    await loadFiles();
    rs.loaded = true;
    rs.dirty = false;
    renderAll();
  }

  async function saveRadioToD1() {
    if (!checkAdminAuth()) return;
    if (rs.busy) return showToast(t('toastBusy'), 'warn', 2000);
    const urls = [];
    for (let n = 1; n <= YT_CHANNELS; n++) {
      const v = $('radioYoutubeInput' + n).value.trim();
      if (v && !parseYouTube(v)) return showToast(t('errBadYt', { n }), 'error');
      urls.push(v);
    }

    rs.busy = true;
    const btn = $('saveRadioBtn');
    setBtnBusy(btn, true);
    try {
      await CTEC.adminWorkerJson('/api/admin/radio/save', {
        method: 'POST',
        body: {
          youtubeUrls: urls,
          youtubeUrl: urls[0],
          shuffleSeed: rs.shuffleSeed
        }
      });
      rs.youtubeUrls = urls;
      setDirty(false);
      showToast(t('toastSaved'), 'success');
    } catch (err) {
      console.error('[admin-radio] Save failed:', err);
      showToast(t('toastSaveFail', { msg: errMsg(err) }), 'error');
    } finally {
      rs.busy = false;
      setBtnBusy(btn, false);
    }
  }

  function reshuffleRadio() {
    rs.shuffleSeed = Math.floor(Math.random() * 2147483646) + 1;
    renderOrder();
    setDirty(true);
  }

  /* ---------------- Tích hợp tab ---------------- */
  const TAB_OFF = ['text-slate-600', 'hover:text-slate-900'];
  const ON_ALL = ['bg-indigo-600', 'bg-emerald-600', 'bg-amber-600', 'bg-sky-600', 'text-white', 'shadow-sm'];
  const BADGE_ON = ['bg-white/20', 'text-white'];
  const BADGE_OFF = ['bg-slate-200', 'text-slate-700'];

  function setRadioTabVisual(active) {
    rs.active = active;
    $('panelRadio')?.classList.toggle('hidden', !active);
    const btn = $('tabBtnRadio');
    if (btn) {
      btn.classList.remove(...ON_ALL, ...TAB_OFF);
      btn.classList.add(...(active ? ['bg-sky-600', 'text-white', 'shadow-sm'] : TAB_OFF));
      btn.setAttribute('aria-selected', String(active));
    }
  }

  function integrateWithAdminApp() {
    const prevSwitch = window.switchAdminTab;
    window.switchAdminTab = function patchedSwitchAdminTab(tab) {
      if (tab === 'radio') {
        CTEC.closeAllWheels?.();
        [['panelRoster', 'tabBtnRoster', 'badgeRosterCount'],
         ['panelFund', 'tabBtnFund', 'badgeFundCount'],
         ['panelEvents', 'tabBtnEvents', 'badgeEventsCount']].forEach(([p, b, g]) => {
          $(p)?.classList.add('hidden');
          const btn = $(b);
          if (btn) {
            btn.classList.remove(...ON_ALL);
            btn.classList.add(...TAB_OFF);
            btn.setAttribute('aria-selected', 'false');
          }
          const badge = $(g);
          if (badge) { badge.classList.remove(...BADGE_ON); badge.classList.add(...BADGE_OFF); }
        });
        setRadioTabVisual(true);
        const resetBtn = $('resetD1Btn');
        if (resetBtn) resetBtn.title = t('noReset');
        try { history.replaceState(null, '', '#radio'); } catch (_) { /* file:// */ }
        return;
      }
      setRadioTabVisual(false);
      if (typeof prevSwitch === 'function') prevSwitch(tab);
    };

    const prevLoadAll = window.loadAllAdminData;
    window.loadAllAdminData = async function patchedLoadAllAdminData(skipConfirm) {
      const tasks = [loadRadioFromD1()];
      if (typeof prevLoadAll === 'function') tasks.unshift(prevLoadAll(skipConfirm));
      await Promise.all(tasks);
    };

    const prevReset = window.resetCurrentTabD1;
    window.resetCurrentTabD1 = async function patchedResetCurrentTabD1() {
      if (rs.active) return showToast(t('noReset'), 'info');
      if (typeof prevReset === 'function') return prevReset();
    };
  }

  /* ---------------- Khởi tạo ---------------- */
  function initRadioModule() {
    integrateWithAdminApp();
    applyStaticI18n();

    for (let n = 1; n <= YT_CHANNELS; n++) {
      $('radioYoutubeInput' + n).addEventListener('input', () => {
        renderYtPreview(n);
        setDirty(true);
      });
    }

    document.addEventListener('keydown', (e) => {
      if (rs.active && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        e.stopImmediatePropagation();
        saveRadioToD1();
      }
    }, true);

    window.addEventListener('ctec:langchange', () => {
      applyStaticI18n();
      renderAll();
    });
    window.addEventListener('beforeunload', (e) => {
      if (!rs.dirty) return;
      e.preventDefault();
      e.returnValue = '';
    });

    renderPill();
    if (location.hash === '#radio') window.switchAdminTab('radio');
    loadRadioFromD1();
  }

  Object.assign(window, { saveRadioToD1, reshuffleRadio });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initRadioModule);
  else initRadioModule();
})();
