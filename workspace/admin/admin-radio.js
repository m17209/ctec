/* ============================================================================
 * CTEC Administrator — admin-radio.js
 * ----------------------------------------------------------------------------
 * Tab 4: Radio (Booth 02). Admin cấu hình trang Radio (workshop/radio):
 *   • Số kênh 2–15, tên từng kênh (để trống = "Kênh N") và chế độ:
 *       youtube  — phát phần tiếng của MỘT link YouTube (video hoặc danh sách phát)
 *       playlist — phát một playlist (file nhạc trên R2) theo thứ tự đã sắp
 *       reverse  — phát playlist đó theo thứ tự ngược lại
 *   • Thư viện nhạc (tải lên / xoá file trên R2 qua Worker), nghe thử
 *   • Playlist: tạo / đổi tên / xoá, thêm bài, kéo-thả hoặc dùng mũi tên để sắp xếp, xáo trộn
 *
 * Phụ thuộc : ../assets/ctec-core.js (window.CTEC), admin-app.js, admin-events.js (tải trước)
 * Worker API: GET  /api/radio                    → { ok, radio:{ channelCount, channels, playlists, tracks, r2 } }
 *             POST /api/admin/radio/save         body { channelCount, channels, playlists, tracks:[{id,title}] }
 *             POST /api/admin/radio/upload       thân yêu cầu = file thô; ?filename=&title=
 *             POST /api/admin/radio/track/delete body { id }
 *             GET  /api/radio/track/:id          (công khai, nghe thử)
 * ========================================================================== */
(() => {
  'use strict';

  if (!window.CTEC) {
    console.error('[admin-radio] Thiếu window.CTEC — hãy nạp ../assets/ctec-core.js trước admin-radio.js');
    return;
  }
  const CTEC = window.CTEC;

  const MIN_CH = 2;
  const MAX_CH = 15;
  const DEF_CH = 8;
  const MAX_UPLOAD = 95 * 1024 * 1024;
  const AUDIO_RE = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;
  const MODES = ['youtube', 'playlist', 'reverse'];

  const defChannel = () => ({ name: '', mode: 'youtube', url: '', playlistId: '' });

  const rs = {
    channelCount: DEF_CH,
    channels: [],
    playlists: [],
    tracks: [],
    activePl: '',
    r2: true,
    dirty: false,
    loaded: false,
    busy: false,
    uploading: false,
    active: false,
    previewId: '',
    dragIdx: -1
  };

  const $ = (id) => document.getElementById(id);
  const esc = CTEC.escapeHtml;
  const curLang = () => CTEC.getSavedLang();

  /* ---------------- I18N ---------------- */
  const I18N = {
    vi: {
      tabRadio: 'Radio (Booth 02)',
      radioTitle: 'Quản lý Radio CTEC (Booth 02)',
      saveRadioBtn: 'Lưu cấu hình Radio',
      r2Warn: 'Worker chưa có R2 binding "MUSIC" — chưa thể tải / phát file nhạc. Xem wrangler.toml.example.',
      channelsTitle: 'Kênh phát',
      channelCountLabel: 'Số kênh (2–15)',
      channelsNote: 'Mỗi kênh có tên riêng và một chế độ: YouTube (chỉ phát tiếng, trang Radio không hiện tên video), Playlist (phát theo thứ tự trong playlist) hoặc Playlist đảo (phát playlist theo thứ tự ngược lại). Kênh vượt quá số kênh vẫn được giữ lại cấu hình nhưng không hiển thị.',
      libTitle: 'Thư viện nhạc',
      uploadBtn: 'Tải nhạc lên',
      dropHint: 'Kéo thả file âm thanh vào đây (mp3, m4a, aac, wav, ogg, opus, flac, webm — tối đa 95 MB / file)',
      plTitle: 'Playlist',
      plNew: 'Playlist mới',
      plRename: 'Đổi tên',
      plDelete: 'Xoá',
      plAddTrack: 'Thêm vào playlist',
      plAddAll: 'Thêm tất cả',
      plShuffle: 'Xáo trộn',
      plNote: 'Kéo thả (hoặc dùng mũi tên) để đổi thứ tự bài. Kênh "Playlist đảo" tự phát ngược lại thứ tự này. Nhớ bấm "Lưu cấu hình Radio" sau khi chỉnh.',

      stSaved: 'Đã đồng bộ',
      stDirty: 'Có thay đổi chưa lưu',
      stLoading: 'Đang tải…',
      chName: 'Kênh {n}',
      chNamePh: 'Kênh {n}',
      modeYoutube: 'YouTube',
      modePlaylist: 'Playlist',
      modeReverse: 'Playlist đảo',
      ytPh: 'Link YouTube (video hoặc danh sách phát)',
      ytEmpty: 'Chưa gắn link — kênh này sẽ báo "chưa cấu hình".',
      ytVideo: 'Video ID: {id}',
      ytList: 'Danh sách phát: {id}',
      ytBad: 'Link YouTube không hợp lệ.',
      plPick: '— Chọn playlist —',
      plOption: '{name} ({n} bài)',
      libCount: '{n} bài',
      libEmpty: 'Chưa có file nhạc nào. Bấm “Tải nhạc lên” hoặc kéo thả file vào ô bên trên.',
      plNoneLabel: '— Chưa có playlist —',
      plAddNone: '(không còn bài để thêm)',
      plTrackCount: '{n} bài trong “{name}”',
      plEmpty: 'Playlist đang trống.',
      plNoPlaylist: 'Hãy tạo playlist trước (nút “Playlist mới”).',
      btnPreview: 'Nghe thử',
      btnRename: 'Đổi tên bài',
      btnDelete: 'Xoá file khỏi R2',
      btnUp: 'Lên',
      btnDown: 'Xuống',
      btnRemove: 'Bỏ khỏi playlist',
      promptNewPl: 'Tên playlist mới:',
      promptRenamePl: 'Tên mới cho playlist:',
      promptRenameTrack: 'Tên hiển thị của bài:',
      confirmDelPl: 'Xoá playlist “{name}”? Các kênh đang dùng playlist này sẽ chuyển sang “chưa chọn”.',
      confirmDelTrack: 'Xoá file “{title}” khỏi R2? Bài sẽ biến mất khỏi mọi playlist và không thể hoàn tác.',
      toastSaved: 'Đã lưu cấu hình Radio.',
      toastSaveFail: 'Lưu thất bại: {msg}',
      toastLoadFail: 'Không đọc được cấu hình Radio: {msg}',
      toastBusy: 'Đang xử lý, vui lòng đợi…',
      toastUploadOk: 'Đã tải lên “{title}”.',
      toastUploadFail: 'Tải lên “{name}” thất bại: {msg}',
      toastDeleted: 'Đã xoá “{title}”.',
      toastDeleteFail: 'Xoá thất bại: {msg}',
      errBadYt: 'Link YouTube của kênh {n} không hợp lệ — hãy kiểm tra lại hoặc để trống.',
      errBadType: '“{name}” không phải file âm thanh được hỗ trợ.',
      errTooBig: '“{name}” vượt quá 95 MB.',
      errNoR2: 'Worker chưa có R2 binding “MUSIC” nên chưa tải nhạc được.',
      errNotLoaded: 'Chưa tải được cấu hình Radio từ D1 nên tạm khóa lưu. Hãy bấm “Tải lại từ D1”.',
      errNetwork: 'Không kết nối được tới Worker. Kiểm tra mạng rồi thử lại.',
      upWaiting: 'Đang chờ…',
      upSending: 'Đang tải lên… {p}%',
      upProcessing: 'Đang xử lý…',
      upDone: 'Xong',
      noReset: 'Tab Radio không có chức năng Reset D1.'
    },
    en: {
      tabRadio: 'Radio (Booth 02)',
      radioTitle: 'CTEC Radio manager (Booth 02)',
      saveRadioBtn: 'Save Radio settings',
      r2Warn: 'The Worker has no R2 binding "MUSIC" — music files cannot be uploaded / played yet. See wrangler.toml.example.',
      channelsTitle: 'Channels',
      channelCountLabel: 'Channels (2–15)',
      channelsNote: 'Each channel has its own name and a mode: YouTube (audio only — the Radio page never shows the video title), Playlist (plays the playlist in order) or Reversed playlist (plays it back to front). Channels beyond the channel count keep their settings but are not shown.',
      libTitle: 'Music library',
      uploadBtn: 'Upload music',
      dropHint: 'Drag audio files here (mp3, m4a, aac, wav, ogg, opus, flac, webm — up to 95 MB each)',
      plTitle: 'Playlists',
      plNew: 'New playlist',
      plRename: 'Rename',
      plDelete: 'Delete',
      plAddTrack: 'Add to playlist',
      plAddAll: 'Add all',
      plShuffle: 'Shuffle',
      plNote: 'Drag (or use the arrows) to reorder tracks. A "Reversed playlist" channel plays this order backwards. Remember to press "Save Radio settings" after editing.',

      stSaved: 'In sync',
      stDirty: 'Unsaved changes',
      stLoading: 'Loading…',
      chName: 'Channel {n}',
      chNamePh: 'Channel {n}',
      modeYoutube: 'YouTube',
      modePlaylist: 'Playlist',
      modeReverse: 'Reversed playlist',
      ytPh: 'YouTube link (video or playlist)',
      ytEmpty: 'No link set — this channel will show "not configured".',
      ytVideo: 'Video ID: {id}',
      ytList: 'Playlist: {id}',
      ytBad: 'Invalid YouTube link.',
      plPick: '— Pick a playlist —',
      plOption: '{name} ({n} tracks)',
      libCount: '{n} track(s)',
      libEmpty: 'No music files yet. Press “Upload music” or drop files into the box above.',
      plNoneLabel: '— No playlists yet —',
      plAddNone: '(no tracks left to add)',
      plTrackCount: '{n} track(s) in “{name}”',
      plEmpty: 'This playlist is empty.',
      plNoPlaylist: 'Create a playlist first (the “New playlist” button).',
      btnPreview: 'Preview',
      btnRename: 'Rename track',
      btnDelete: 'Delete file from R2',
      btnUp: 'Up',
      btnDown: 'Down',
      btnRemove: 'Remove from playlist',
      promptNewPl: 'Name of the new playlist:',
      promptRenamePl: 'New name for the playlist:',
      promptRenameTrack: 'Display name of the track:',
      confirmDelPl: 'Delete playlist “{name}”? Channels using it will be set to “none”.',
      confirmDelTrack: 'Delete “{title}” from R2? It disappears from every playlist and cannot be undone.',
      toastSaved: 'Radio settings saved.',
      toastSaveFail: 'Save failed: {msg}',
      toastLoadFail: 'Could not load Radio settings: {msg}',
      toastBusy: 'Busy, please wait…',
      toastUploadOk: 'Uploaded “{title}”.',
      toastUploadFail: 'Uploading “{name}” failed: {msg}',
      toastDeleted: 'Deleted “{title}”.',
      toastDeleteFail: 'Delete failed: {msg}',
      errBadYt: 'The YouTube link for channel {n} is invalid — fix it or leave it empty.',
      errBadType: '“{name}” is not a supported audio file.',
      errTooBig: '“{name}” is larger than 95 MB.',
      errNoR2: 'The Worker has no R2 binding “MUSIC”, so uploads are unavailable.',
      errNotLoaded: 'Radio settings have not been loaded from D1 yet, so saving is locked. Press “Reload from D1”.',
      errNetwork: 'Cannot reach the Worker. Check your connection and try again.',
      upWaiting: 'Waiting…',
      upSending: 'Uploading… {p}%',
      upProcessing: 'Processing…',
      upDone: 'Done',
      noReset: 'The Radio tab has no Reset D1 action.'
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
    if (busy) {
      if (!icon.dataset.prevClass) icon.dataset.prevClass = icon.className;
      icon.className = 'fa-solid fa-spinner fa-spin';
    } else if (icon.dataset.prevClass) {
      icon.className = icon.dataset.prevClass;
      delete icon.dataset.prevClass;
    }
  }

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const fmtMb = (bytes) => `${(Number(bytes || 0) / (1024 * 1024)).toFixed(1)} MB`;
  const newPlaylistId = () => `pl-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const trackById = (id) => rs.tracks.find((x) => x.id === id);
  const trackTitle = (id) => (trackById(id) || {}).title || id;
  const activePlaylist = () => rs.playlists.find((p) => p.id === rs.activePl) || null;
  const trackUrl = (id) => `${CTEC.API_BASE_URL}/api/radio/track/${encodeURIComponent(id)}`;

  function setDirty(value = true) {
    rs.dirty = value;
    $('saveRadioBtn')?.classList.toggle('admin-dirty', value);
    renderPill();
  }

  function renderPill() {
    const pill = $('radioStatePill');
    if (!pill) return;
    pill.textContent = !rs.loaded ? t('stLoading') : rs.dirty ? t('stDirty') : t('stSaved');
  }

  /* ---------------- YouTube ---------------- */
  // null = trống · false = không hợp lệ · { id, list }
  function parseYt(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (/^[\w-]{11}$/.test(s)) return { id: s, list: '' };
    let u;
    try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return false; }
    const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      return /^[\w-]{11}$/.test(id) ? { id, list: u.searchParams.get('list') || '' } : false;
    }
    if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return false;
    const list = u.searchParams.get('list') || '';
    if (list) return { id: u.searchParams.get('v') || '', list };
    if (u.pathname === '/watch') {
      const v = u.searchParams.get('v') || '';
      return /^[\w-]{11}$/.test(v) ? { id: v, list: '' } : false;
    }
    const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/);
    return m ? { id: m[1], list: '' } : false;
  }

  function ytPreview(raw) {
    const p = parseYt(raw);
    if (p === null) return { text: t('ytEmpty'), cls: 'text-slate-400' };
    if (p === false) return { text: t('ytBad'), cls: 'text-red-600' };
    return p.list
      ? { text: t('ytList', { id: p.list }), cls: 'text-emerald-600' }
      : { text: t('ytVideo', { id: p.id }), cls: 'text-emerald-600' };
  }

  /* ---------------- Dữ liệu ---------------- */
  function ensureChannels() {
    rs.channelCount = clamp(Math.floor(Number(rs.channelCount)) || DEF_CH, MIN_CH, MAX_CH);
    while (rs.channels.length < rs.channelCount) rs.channels.push(defChannel());
    if (rs.channels.length > MAX_CH) rs.channels.length = MAX_CH;
  }

  function applyRadio(r) {
    const radio = r && typeof r === 'object' ? r : {};
    rs.channelCount = radio.channelCount;
    rs.channels = (Array.isArray(radio.channels) ? radio.channels : []).slice(0, MAX_CH).map((c) => ({
      name: String(c?.name ?? ''),
      mode: MODES.includes(c?.mode) ? c.mode : 'youtube',
      url: String(c?.url ?? ''),
      playlistId: String(c?.playlistId ?? '')
    }));
    rs.tracks = (Array.isArray(radio.tracks) ? radio.tracks : []).map((x) => ({
      id: String(x.id),
      title: String(x.title || x.name || x.id),
      name: String(x.name || ''),
      size: Number(x.size) || 0,
      uploadedAt: x.uploadedAt || null
    }));
    rs.playlists = (Array.isArray(radio.playlists) ? radio.playlists : []).map((p) => ({
      id: String(p.id),
      name: String(p.name || p.id),
      tracks: Array.isArray(p.tracks) ? p.tracks.map(String) : []
    }));
    rs.r2 = radio.r2 !== false;
    if (!rs.playlists.some((p) => p.id === rs.activePl)) rs.activePl = rs.playlists[0]?.id || '';
    ensureChannels();
  }

  async function loadRadioFromD1() {
    try {
      const data = await CTEC.fetchWorkerJson('/api/radio', { fresh: true });
      applyRadio(data.radio || data);
      rs.loaded = true;
      setDirty(false);
      renderAll();
    } catch (err) {
      console.error('[admin-radio] Load failed:', err);
      showToast(t('toastLoadFail', { msg: errMsg(err) }), 'error');
      renderPill();
    }
  }

  /* ---------------- Render ---------------- */
  function modeOptions(sel) {
    const labels = { youtube: t('modeYoutube'), playlist: t('modePlaylist'), reverse: t('modeReverse') };
    return MODES.map((m) => `<option value="${m}"${m === sel ? ' selected' : ''}>${esc(labels[m])}</option>`).join('');
  }

  function playlistOptions(sel) {
    const opts = rs.playlists.map((p) =>
      `<option value="${esc(p.id)}"${p.id === sel ? ' selected' : ''}>${esc(t('plOption', { name: p.name, n: p.tracks.length }))}</option>`);
    return `<option value="">${esc(t('plPick'))}</option>${opts.join('')}`;
  }

  const INPUT_CLS = 'px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500';

  function channelCardHtml(c, i) {
    let detail;
    if (c.mode === 'youtube') {
      const pv = ytPreview(c.url);
      detail = `<input type="text" data-ch-field="url" value="${esc(c.url)}" maxlength="500" placeholder="${esc(t('ytPh'))}" autocomplete="off"
                       class="w-full ${INPUT_CLS} font-mono text-xs">
                <p data-ch-preview class="text-[11px] font-semibold ${pv.cls}">${esc(pv.text)}</p>`;
    } else {
      detail = `<select data-ch-field="playlistId" class="w-full ${INPUT_CLS} font-semibold">${playlistOptions(c.playlistId)}</select>`;
    }
    return `<div data-ch="${i}" class="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
      <div class="flex flex-wrap items-center gap-2">
        <span class="w-8 h-8 rounded-lg bg-sky-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">${i + 1}</span>
        <input type="text" data-ch-field="name" value="${esc(c.name)}" maxlength="40" placeholder="${esc(t('chNamePh', { n: i + 1 }))}" autocomplete="off"
               class="flex-1 min-w-[8rem] ${INPUT_CLS} font-semibold">
        <select data-ch-field="mode" class="${INPUT_CLS} font-semibold">${modeOptions(c.mode)}</select>
      </div>
      ${detail}
    </div>`;
  }

  function renderChannels() {
    const box = $('radioChannels');
    if (!box) return;
    ensureChannels();
    const input = $('radioChannelCount');
    if (input && document.activeElement !== input) input.value = String(rs.channelCount);
    box.innerHTML = rs.channels.slice(0, rs.channelCount).map(channelCardHtml).join('');
  }

  function renderLibrary() {
    const list = $('radioLibrary');
    const count = $('radioLibCount');
    if (count) count.textContent = t('libCount', { n: rs.tracks.length });
    if (!list) return;
    if (!rs.tracks.length) {
      list.innerHTML = `<li class="px-3 py-4 text-center text-xs text-slate-400">${esc(t('libEmpty'))}</li>`;
      return;
    }
    const btn = 'w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0';
    list.innerHTML = rs.tracks.map((x) => {
      const playing = rs.previewId === x.id;
      return `<li data-id="${esc(x.id)}" class="flex items-center gap-2 px-3 py-2">
        <button type="button" data-radio-act="preview" title="${esc(t('btnPreview'))}" class="${btn} ${playing ? 'text-sky-600' : ''}"><i class="fa-solid ${playing ? 'fa-pause' : 'fa-play'}"></i></button>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-slate-800">${esc(x.title)}</p>
          <p class="text-[11px] text-slate-400 truncate">${esc(fmtMb(x.size))}${x.name ? ' · ' + esc(x.name) : ''}</p>
        </div>
        <button type="button" data-radio-act="renameTrack" title="${esc(t('btnRename'))}" class="${btn}"><i class="fa-solid fa-pen"></i></button>
        <button type="button" data-radio-act="delTrack" title="${esc(t('btnDelete'))}" class="${btn} hover:text-red-600"><i class="fa-solid fa-trash"></i></button>
      </li>`;
    }).join('');
  }

  function renderPlaylist() {
    const sel = $('radioPlSelect');
    if (sel) {
      sel.innerHTML = rs.playlists.length
        ? rs.playlists.map((p) => `<option value="${esc(p.id)}"${p.id === rs.activePl ? ' selected' : ''}>${esc(p.name)}</option>`).join('')
        : `<option value="">${esc(t('plNoneLabel'))}</option>`;
    }
    const pl = activePlaylist();
    const inPl = new Set(pl ? pl.tracks : []);

    const addSel = $('radioPlAddSelect');
    if (addSel) {
      const rest = rs.tracks.filter((x) => !inPl.has(x.id));
      addSel.innerHTML = rest.length
        ? rest.map((x) => `<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')
        : `<option value="">${esc(t('plAddNone'))}</option>`;
      addSel.disabled = !pl || !rest.length;
    }

    const count = $('radioPlCount');
    if (count) count.textContent = pl ? t('plTrackCount', { n: pl.tracks.length, name: pl.name }) : t('plNoPlaylist');

    const ol = $('radioPlTracks');
    if (!ol) return;
    if (!pl || !pl.tracks.length) {
      ol.innerHTML = pl ? `<li class="px-3 py-3 text-center text-xs text-slate-400">${esc(t('plEmpty'))}</li>` : '';
      return;
    }
    const btn = 'w-7 h-7 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0';
    ol.innerHTML = pl.tracks.map((id, i) => `<li draggable="true" data-i="${i}" class="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white">
        <i class="fa-solid fa-grip-vertical text-slate-300 cursor-grab"></i>
        <span class="w-6 text-center text-[11px] font-bold text-slate-400">${i + 1}</span>
        <span class="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">${esc(trackTitle(id))}</span>
        <button type="button" data-radio-act="plUp" title="${esc(t('btnUp'))}" class="${btn}"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up"></i></button>
        <button type="button" data-radio-act="plDown" title="${esc(t('btnDown'))}" class="${btn}"${i === pl.tracks.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down"></i></button>
        <button type="button" data-radio-act="plRemove" title="${esc(t('btnRemove'))}" class="${btn} hover:text-red-600"><i class="fa-solid fa-xmark"></i></button>
      </li>`).join('');
  }

  function renderAll() {
    $('radioR2Warn')?.classList.toggle('hidden', rs.r2);
    renderPill();
    renderChannels();
    renderLibrary();
    renderPlaylist();
  }

  /* ---------------- Kênh ---------------- */
  function setChannelCount(n) {
    const next = clamp(Math.floor(Number(n)) || rs.channelCount, MIN_CH, MAX_CH);
    if (next === rs.channelCount) { renderChannels(); return; }
    rs.channelCount = next;
    ensureChannels();
    setDirty(true);
    renderChannels();
  }

  function bindChannels() {
    const box = $('radioChannels');
    box?.addEventListener('input', (e) => {
      const el = e.target.closest('[data-ch-field]');
      if (!el || el.tagName === 'SELECT') return;
      const card = el.closest('[data-ch]');
      const ch = rs.channels[Number(card?.dataset.ch)];
      if (!ch) return;
      ch[el.dataset.chField] = el.value;
      if (el.dataset.chField === 'url') {
        const pv = ytPreview(el.value);
        const p = card.querySelector('[data-ch-preview]');
        if (p) { p.textContent = pv.text; p.className = `text-[11px] font-semibold ${pv.cls}`; }
      }
      setDirty(true);
    });
    box?.addEventListener('change', (e) => {
      const el = e.target.closest('select[data-ch-field]');
      if (!el) return;
      const idx = Number(el.closest('[data-ch]')?.dataset.ch);
      const ch = rs.channels[idx];
      if (!ch) return;
      ch[el.dataset.chField] = el.value;
      setDirty(true);
      if (el.dataset.chField === 'mode') renderChannels();
    });

    const input = $('radioChannelCount');
    input?.addEventListener('change', () => setChannelCount(input.value));
    input?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); setChannelCount(input.value); } });
  }

  /* ---------------- Playlist ---------------- */
  function createPlaylist() {
    const name = (window.prompt(t('promptNewPl'), `Playlist ${rs.playlists.length + 1}`) || '').trim();
    if (!name) return;
    const pl = { id: newPlaylistId(), name: name.slice(0, 60), tracks: [] };
    rs.playlists.push(pl);
    rs.activePl = pl.id;
    setDirty(true);
    renderChannels();
    renderPlaylist();
  }

  function renamePlaylist() {
    const pl = activePlaylist();
    if (!pl) return showToast(t('plNoPlaylist'), 'warn');
    const name = (window.prompt(t('promptRenamePl'), pl.name) || '').trim();
    if (!name) return;
    pl.name = name.slice(0, 60);
    setDirty(true);
    renderChannels();
    renderPlaylist();
  }

  function deletePlaylist() {
    const pl = activePlaylist();
    if (!pl) return showToast(t('plNoPlaylist'), 'warn');
    if (!window.confirm(t('confirmDelPl', { name: pl.name }))) return;
    rs.playlists = rs.playlists.filter((p) => p.id !== pl.id);
    rs.channels.forEach((c) => { if (c.playlistId === pl.id) c.playlistId = ''; });
    rs.activePl = rs.playlists[0]?.id || '';
    setDirty(true);
    renderChannels();
    renderPlaylist();
  }

  function addTrackToPlaylist() {
    const pl = activePlaylist();
    const id = $('radioPlAddSelect')?.value;
    if (!pl || !id || pl.tracks.includes(id)) return;
    pl.tracks.push(id);
    setDirty(true);
    renderChannels();
    renderPlaylist();
  }

  function addAllToPlaylist() {
    const pl = activePlaylist();
    if (!pl) return showToast(t('plNoPlaylist'), 'warn');
    const have = new Set(pl.tracks);
    for (const x of rs.tracks) if (!have.has(x.id)) pl.tracks.push(x.id);
    setDirty(true);
    renderChannels();
    renderPlaylist();
  }

  function shufflePlaylist() {
    const pl = activePlaylist();
    if (!pl) return showToast(t('plNoPlaylist'), 'warn');
    for (let i = pl.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pl.tracks[i], pl.tracks[j]] = [pl.tracks[j], pl.tracks[i]];
    }
    setDirty(true);
    renderPlaylist();
  }

  function moveTrack(from, to) {
    const pl = activePlaylist();
    if (!pl || from === to || from < 0 || to < 0 || from >= pl.tracks.length || to >= pl.tracks.length) return;
    const [x] = pl.tracks.splice(from, 1);
    pl.tracks.splice(to, 0, x);
    setDirty(true);
    renderPlaylist();
  }

  function bindPlaylistDnd() {
    const ol = $('radioPlTracks');
    if (!ol) return;
    ol.addEventListener('dragstart', (e) => {
      const li = e.target.closest('li[data-i]');
      if (!li) return;
      rs.dragIdx = Number(li.dataset.i);
      li.classList.add('opacity-50');
      if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(rs.dragIdx)); } catch (_) { /* bỏ qua */ } }
    });
    ol.addEventListener('dragover', (e) => { if (rs.dragIdx >= 0) e.preventDefault(); });
    ol.addEventListener('drop', (e) => {
      const li = e.target.closest('li[data-i]');
      if (!li || rs.dragIdx < 0) return;
      e.preventDefault();
      const to = Number(li.dataset.i);
      const from = rs.dragIdx;
      rs.dragIdx = -1;
      moveTrack(from, to);
    });
    ol.addEventListener('dragend', () => { rs.dragIdx = -1; renderPlaylist(); });
  }

  /* ---------------- Thư viện: nghe thử / đổi tên / xoá ---------------- */
  let audio = null;

  function stopPreview() {
    if (audio) { try { audio.pause(); } catch (_) { /* bỏ qua */ } }
    rs.previewId = '';
  }

  function togglePreview(id) {
    if (rs.previewId === id) {
      stopPreview();
      renderLibrary();
      return;
    }
    stopPreview();
    if (!audio) {
      audio = new Audio();
      audio.preload = 'none';
      audio.addEventListener('ended', () => { rs.previewId = ''; renderLibrary(); });
      audio.addEventListener('error', () => { rs.previewId = ''; renderLibrary(); });
    }
    audio.src = trackUrl(id);
    rs.previewId = id;
    const p = audio.play();
    if (p && typeof p.catch === 'function') p.catch(() => { rs.previewId = ''; renderLibrary(); });
    renderLibrary();
  }

  function renameTrack(id) {
    if (!checkAdminAuth()) return;
    const tr = trackById(id);
    if (!tr) return;
    const title = (window.prompt(t('promptRenameTrack'), tr.title) || '').trim();
    if (!title) return;
    tr.title = title.slice(0, 120);
    setDirty(true);
    renderLibrary();
    renderPlaylist();
  }

  async function deleteTrack(id) {
    if (!checkAdminAuth()) return;
    const tr = trackById(id);
    if (!tr) return;
    if (!window.confirm(t('confirmDelTrack', { title: tr.title }))) return;
    try {
      await CTEC.adminWorkerJson('/api/admin/radio/track/delete', { method: 'POST', body: { id } });
      if (rs.previewId === id) stopPreview();
      rs.tracks = rs.tracks.filter((x) => x.id !== id);
      rs.playlists.forEach((p) => { p.tracks = p.tracks.filter((x) => x !== id); });
      renderAll();
      showToast(t('toastDeleted', { title: tr.title }), 'success');
    } catch (err) {
      console.error('[admin-radio] Delete failed:', err);
      showToast(t('toastDeleteFail', { msg: errMsg(err) }), 'error');
    }
  }

  /* ---------------- Tải nhạc lên (thân yêu cầu = file thô, có tiến trình) ---------------- */
  function uploadOne(file, row) {
    const title = file.name.replace(/\.[^.]+$/, '') || file.name;
    const url = `${CTEC.API_BASE_URL}/api/admin/radio/upload?filename=${encodeURIComponent(file.name)}&title=${encodeURIComponent(title)}`;
    const setRow = (text, cls) => {
      if (!row) return;
      const s = row.querySelector('[data-up-state]');
      if (s) { s.textContent = text; s.className = `shrink-0 font-bold ${cls || 'text-slate-500'}`; }
    };

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', url);
      xhr.withCredentials = true;
      xhr.setRequestHeader('Authorization', `Bearer ${CTEC.getAdminToken()}`);
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.upload.onprogress = (e) => {
        if (!e.lengthComputable) return;
        const p = Math.floor((e.loaded / e.total) * 100);
        setRow(p >= 100 ? t('upProcessing') : t('upSending', { p }), 'text-sky-600');
      };
      xhr.onerror = () => reject(new Error(t('errNetwork')));
      xhr.onload = () => {
        let payload = null;
        try { payload = JSON.parse(xhr.responseText); } catch (_) { /* không phải JSON */ }
        if (xhr.status === 401) {
          CTEC.setAdminToken('');
          const e = new Error(payload?.error || 'Unauthorized');
          e.unauthorized = true;
          return reject(e);
        }
        if (xhr.status >= 200 && xhr.status < 300 && payload && payload.ok) return resolve(payload);
        reject(new Error(payload?.error || `HTTP ${xhr.status}`));
      };
      setRow(t('upSending', { p: 0 }), 'text-sky-600');
      xhr.send(file);
    });
  }

  async function uploadFiles(fileList) {
    if (!checkAdminAuth()) return;
    if (!rs.r2) return showToast(t('errNoR2'), 'error');
    if (rs.uploading) return showToast(t('toastBusy'), 'warn', 2000);

    const files = Array.from(fileList || []);
    if (!files.length) return;
    const ul = $('radioUploadList');
    rs.uploading = true;
    try {
      for (const file of files) {
        if (!AUDIO_RE.test(file.name) && !String(file.type).startsWith('audio/')) {
          showToast(t('errBadType', { name: file.name }), 'error');
          continue;
        }
        if (file.size > MAX_UPLOAD) {
          showToast(t('errTooBig', { name: file.name }), 'error');
          continue;
        }

        const row = document.createElement('li');
        row.className = 'flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200';
        row.innerHTML = `<span class="truncate min-w-0 font-semibold text-slate-700"></span><span data-up-state class="shrink-0 font-bold text-slate-500"></span>`;
        row.firstElementChild.textContent = `${file.name} (${fmtMb(file.size)})`;
        row.querySelector('[data-up-state]').textContent = t('upWaiting');
        ul?.appendChild(row);

        try {
          const res = await uploadOne(file, row);
          const tr = res.track;
          if (tr && !trackById(tr.id)) {
            rs.tracks.push({ id: String(tr.id), title: String(tr.title || tr.name || tr.id), name: String(tr.name || ''), size: Number(tr.size) || 0, uploadedAt: tr.uploadedAt || null });
          }
          row.querySelector('[data-up-state]').textContent = t('upDone');
          row.querySelector('[data-up-state]').className = 'shrink-0 font-bold text-emerald-600';
          setTimeout(() => row.remove(), 2500);
          renderLibrary();
          renderPlaylist();
          showToast(t('toastUploadOk', { title: tr?.title || file.name }), 'success', 2500);
        } catch (err) {
          console.error('[admin-radio] Upload failed:', err);
          const s = row.querySelector('[data-up-state]');
          s.textContent = errMsg(err);
          s.className = 'shrink-0 font-bold text-red-600 max-w-[60%] truncate';
          showToast(t('toastUploadFail', { name: file.name, msg: errMsg(err) }), 'error');
          if (err.unauthorized && typeof window.openAdminAuthModal === 'function') {
            window.openAdminAuthModal(true);
            break;
          }
        }
      }
    } finally {
      rs.uploading = false;
    }
  }

  function bindUpload() {
    const input = $('radioUploadInput');
    input?.addEventListener('change', () => {
      const files = Array.from(input.files || []);
      input.value = '';
      uploadFiles(files);
    });

    const drop = $('radioDrop');
    if (!drop) return;
    const hl = (on) => drop.classList.toggle('border-sky-400', on);
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); hl(true); }));
    ['dragleave', 'dragend'].forEach((ev) => drop.addEventListener(ev, () => hl(false)));
    drop.addEventListener('drop', (e) => {
      e.preventDefault();
      hl(false);
      uploadFiles(e.dataTransfer?.files);
    });
  }

  /* ---------------- Lưu cấu hình ---------------- */
  async function saveRadioToD1() {
    if (!checkAdminAuth()) return;
    if (!rs.loaded) return showToast(t('errNotLoaded'), 'error');
    if (rs.busy) return showToast(t('toastBusy'), 'warn', 2000);

    ensureChannels();
    for (let i = 0; i < rs.channelCount; i++) {
      const c = rs.channels[i];
      if (c.mode === 'youtube' && parseYt(c.url) === false) {
        return showToast(t('errBadYt', { n: i + 1 }), 'error');
      }
    }

    const body = {
      channelCount: rs.channelCount,
      channels: rs.channels.map((c) => ({
        name: String(c.name || '').trim(),
        mode: c.mode,
        url: String(c.url || '').trim(),
        playlistId: c.playlistId || ''
      })),
      playlists: rs.playlists.map((p) => ({ id: p.id, name: p.name, tracks: p.tracks.slice() })),
      tracks: rs.tracks.map((x) => ({ id: x.id, title: x.title }))
    };

    const btn = $('saveRadioBtn');
    rs.busy = true;
    setBtnBusy(btn, true);
    try {
      const res = await CTEC.adminWorkerJson('/api/admin/radio/save', { method: 'POST', body });
      applyRadio(res.radio);
      setDirty(false);
      renderAll();
      showToast(t('toastSaved'), 'success');
    } catch (err) {
      console.error('[admin-radio] Save failed:', err);
      showToast(t('toastSaveFail', { msg: errMsg(err) }), 'error');
    } finally {
      rs.busy = false;
      setBtnBusy(btn, false);
    }
  }

  /* ---------------- Nút tĩnh / động (data-radio-act) ---------------- */
  function bindActions() {
    $('panelRadio')?.addEventListener('click', (e) => {
      const el = e.target.closest('[data-radio-act]');
      if (!el || el.disabled) return;
      const id = el.closest('li[data-id]')?.dataset.id;
      const idx = Number(el.closest('li[data-i]')?.dataset.i);
      switch (el.dataset.radioAct) {
        case 'chMinus': if (checkAdminAuth()) setChannelCount(rs.channelCount - 1); break;
        case 'chPlus': if (checkAdminAuth()) setChannelCount(rs.channelCount + 1); break;
        case 'pickFiles':
          if (!checkAdminAuth()) break;
          if (!rs.r2) showToast(t('errNoR2'), 'error'); else $('radioUploadInput')?.click();
          break;
        case 'plAdd': if (checkAdminAuth()) createPlaylist(); break;
        case 'plRename': if (checkAdminAuth()) renamePlaylist(); break;
        case 'plDelete': if (checkAdminAuth()) deletePlaylist(); break;
        case 'plAddTrack': if (checkAdminAuth()) addTrackToPlaylist(); break;
        case 'plAddAll': if (checkAdminAuth()) addAllToPlaylist(); break;
        case 'plShuffle': if (checkAdminAuth()) shufflePlaylist(); break;
        case 'preview': if (id) togglePreview(id); break;
        case 'renameTrack': if (id) renameTrack(id); break;
        case 'delTrack': if (id) deleteTrack(id); break;
        case 'plUp': if (checkAdminAuth()) moveTrack(idx, idx - 1); break;
        case 'plDown': if (checkAdminAuth()) moveTrack(idx, idx + 1); break;
        case 'plRemove': {
          if (!checkAdminAuth()) break;
          const pl = activePlaylist();
          if (pl && idx >= 0) { pl.tracks.splice(idx, 1); setDirty(true); renderChannels(); renderPlaylist(); }
          break;
        }
        default: break;
      }
    });

    $('radioPlSelect')?.addEventListener('change', (e) => {
      rs.activePl = e.target.value;
      renderPlaylist();
    });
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
    if (!active) stopPreview();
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
  let initialized = false;

  function initRadioModule() {
    if (initialized) return;
    initialized = true;

    ensureChannels();
    integrateWithAdminApp();
    applyStaticI18n();
    bindChannels();
    bindActions();
    bindPlaylistDnd();
    bindUpload();
    renderAll();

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

    if (location.hash === '#radio') window.switchAdminTab('radio');
    loadRadioFromD1();
  }

  Object.assign(window, { saveRadioToD1, loadRadioFromD1 });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initRadioModule);
  else initRadioModule();
})();
