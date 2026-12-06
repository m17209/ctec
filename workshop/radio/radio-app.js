/* ============================================================================
 * CTEC Radio — Booth 02
 * ----------------------------------------------------------------------------
 * Trang chỉ PHÁT, có 1 núm âm lượng và 1 núm chọn kênh (3 kênh):
 *   CH1  YouTube      — phát phần âm thanh của link YouTube do admin gắn (trình phát ẩn)
 *   CH2  Ngẫu nhiên   — phát các file trong /workspace/assets/radio-achieve/ theo thứ tự "a"
 *                       (danh sách đã xáo trộn bằng seed do admin lưu)
 *   CH3  Đảo ngược    — phát cùng danh sách đó theo thứ tự ngược lại của "a"
 *
 * Cấu hình lấy từ Worker:  GET /api/radio  →  { ok:true, radio:{ youtubeUrl, shuffleSeed } }
 * Danh sách file: ../../workspace/assets/radio-achieve/playlist.json
 *   (tạo bằng `node tools/build-radio-playlist.js`; nếu thiếu sẽ thử đọc danh sách thư mục)
 * ========================================================================== */
(() => {
  'use strict';

  const ASSET_DIR = '../../workspace/assets/radio-achieve/';
  const AUDIO_RE = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;
  const LS_VOL = 'ctec_radio_vol';
  const LS_CH = 'ctec_radio_ch';
  const CH_ANGLE = 70;               // góc lệch của vị trí kênh 1 / 3 trên núm kênh
  const VOL_MIN = -135, VOL_MAX = 135;
  const CFG_TTL = 30000;

  const I18N = {
    vi: {
      brandTitle: 'CTEC Radio', pageTitle: 'CTEC Radio - Chau Thanh High School English Club (CTEC)',
      homeTitle: 'Về Workshop CTEC',
      heroBadge: 'Booth 02 · Radio CTEC', heroTitle: 'CTEC Radio',
      heroDesc: 'Bật nguồn, vặn núm kênh để chọn đài và núm âm lượng để chỉnh to nhỏ.',
      onAir: 'ON AIR', volume: 'Âm lượng', channel: 'Kênh',
      ch1Short: 'YouTube', ch2Short: 'Ngẫu nhiên', ch3Short: 'Đảo ngược',
      ch1Name: 'YouTube', ch2Name: 'Ngẫu nhiên', ch3Name: 'Đảo ngược',
      hint: 'Mẹo: kéo vòng tròn quanh núm để xoay, hoặc dùng phím mũi tên khi núm đang được chọn.',
      footerText: 'Workshop chính thức CTEC | Thực hiện bởi Nhat Minh',
      stOff: 'Radio đang tắt', stLoading: 'Đang dò đài…', stPlaying: 'Đang phát',
      stYtNone: 'Admin chưa gắn link YouTube cho kênh này',
      stYtBad: 'Link YouTube không hợp lệ',
      stYtApi: 'Không tải được trình phát YouTube',
      stYtFail: 'Không phát được video này (có thể bị chặn nhúng)',
      stEmpty: 'Thư mục radio chưa có bản nhạc nào',
      stFail: 'Không tải được bản nhạc',
      stBlocked: 'Trình duyệt chặn tự phát — hãy nhấn nút nguồn',
      idle: 'Nhấn nút nguồn để bắt đầu'
    },
    en: {
      brandTitle: 'CTEC Radio', pageTitle: 'CTEC Radio - Chau Thanh High School English Club (CTEC)',
      homeTitle: 'Back to CTEC Workshop',
      heroBadge: 'Booth 02 · CTEC Radio', heroTitle: 'CTEC Radio',
      heroDesc: 'Switch it on, turn the channel knob to tune in and the volume knob to adjust the level.',
      onAir: 'ON AIR', volume: 'Volume', channel: 'Channel',
      ch1Short: 'YouTube', ch2Short: 'Shuffle', ch3Short: 'Reverse',
      ch1Name: 'YouTube', ch2Name: 'Shuffle', ch3Name: 'Reverse',
      hint: 'Tip: drag around a knob to turn it, or use the arrow keys while a knob is focused.',
      footerText: 'Official CTEC Workshop | Crafted by Nhat Minh',
      stOff: 'Radio is off', stLoading: 'Tuning in…', stPlaying: 'Now playing',
      stYtNone: 'No YouTube link has been set for this channel yet',
      stYtBad: 'Invalid YouTube link',
      stYtApi: 'Could not load the YouTube player',
      stYtFail: 'This video cannot be played (embedding may be blocked)',
      stEmpty: 'The radio folder has no tracks yet',
      stFail: 'Could not load the track',
      stBlocked: 'Autoplay was blocked — press the power button',
      idle: 'Press the power button to start'
    }
  };

  /* ----------------------------- tiện ích ----------------------------- */
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let lang = (window.CTEC && CTEC.getSavedLang && CTEC.getSavedLang()) || 'vi';
  const T = (k) => (I18N[lang] || I18N.vi)[k] ?? I18N.vi[k] ?? k;

  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (_) { /* bỏ qua */ } };

  // Xáo trộn có hạt giống (seed) — admin và trang radio dùng chung thuật toán này
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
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
  const prettyName = (f) => f.replace(/^.*\//, '').replace(AUDIO_RE, '').replace(/[_]+/g, ' ').trim();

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
      else {
        const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/);
        if (m) video = m[1];
      }
    } else return null;
    if (video && !/^[\w-]{11}$/.test(video)) video = null;
    if (list && !/^RD/i.test(list)) return { list };   // danh sách phát thường (mix "RD…" không hỗ trợ)
    return video ? { video } : null;
  }

  /* ----------------------------- trạng thái ----------------------------- */
  const st = {
    on: false, ch: 1, vol: 0.7,
    cfg: { youtubeUrl: '', shuffleSeed: 1 }, cfgAt: 0, cfgSeedUsed: null,
    files: null, pos: { 2: 0, 3: 0 }, token: 0, errRun: 0,
    statusKey: 'stOff', trackText: ''
  };
  const audio = new Audio();
  audio.preload = 'auto';

  /* ----------------------------- giao diện ----------------------------- */
  const dev = () => $('radioDevice');

  function setState(state) { dev()?.setAttribute('data-state', state); }

  function setStatus(key, state) {
    st.statusKey = key;
    const el = $('rdStatus');
    if (el) el.textContent = T(key);
    setState(state || (key === 'stPlaying' ? 'playing' : key === 'stLoading' ? 'loading' : key === 'stOff' ? 'off' : 'error'));
  }

  function setTrack(text) {
    st.trackText = text || '';
    const el = $('rdTrack');
    if (!el) return;
    el.classList.remove('is-scroll');
    el.textContent = text || '—';
    requestAnimationFrame(() => {
      if (el.parentElement && el.scrollWidth > el.parentElement.clientWidth) el.classList.add('is-scroll');
    });
    if ('mediaSession' in navigator && text && window.MediaMetadata) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: text, artist: 'CTEC Radio', album: T('ch' + st.ch + 'Name') }); } catch (_) { /* bỏ qua */ }
    }
  }

  function renderChannelUi() {
    $('rdChNum').textContent = 'CH ' + st.ch;
    $('rdChName').textContent = T('ch' + st.ch + 'Name');
    $('rdChText').textContent = st.ch;
    $('rdNeedle').style.left = (st.ch * 2 - 1) * (100 / 6) + '%';
    document.querySelectorAll('.rd-station').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.ch) === st.ch));
    const k = $('knobCh');
    k.setAttribute('aria-valuenow', st.ch);
    k.setAttribute('aria-valuetext', 'CH ' + st.ch + ' — ' + T('ch' + st.ch + 'Name'));
    if (!k.classList.contains('is-drag')) k.style.setProperty('--a', (st.ch - 2) * CH_ANGLE + 'deg');
  }

  function renderVolumeUi() {
    const pct = Math.round(st.vol * 100);
    $('rdVolText').textContent = pct;
    const k = $('knobVol');
    k.setAttribute('aria-valuenow', pct);
    if (!k.classList.contains('is-drag')) k.style.setProperty('--a', volToAngle(st.vol) + 'deg');
  }

  const volToAngle = (v) => VOL_MIN + v * (VOL_MAX - VOL_MIN);
  const angleToVol = (a) => clamp((a - VOL_MIN) / (VOL_MAX - VOL_MIN), 0, 1);

  function renderAllText() {
    document.documentElement.lang = lang;
    document.title = T('pageTitle');
    const home = $('homeLink'); if (home) home.title = T('homeTitle');
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const v = T(el.getAttribute('data-i18n'));
      if (v !== undefined) el.textContent = v;
    });
    $('rdStatus').textContent = T(st.statusKey);
    if (!st.on && !st.trackText) $('rdTrack').textContent = '—';
    renderChannelUi();
  }

  function drawTicks(svgId, items, labelFn) {
    const svg = $(svgId);
    if (!svg) return;
    const cx = 90, cy = 90;
    let html = '';
    items.forEach((it) => {
      const rad = (it.a - 90) * Math.PI / 180;
      const r1 = it.major ? 66 : 70, r2 = 78;
      html += `<line class="${it.major ? 'is-major' : ''}" x1="${cx + r1 * Math.cos(rad)}" y1="${cy + r1 * Math.sin(rad)}" x2="${cx + r2 * Math.cos(rad)}" y2="${cy + r2 * Math.sin(rad)}"/>`;
      if (it.label !== undefined) {
        html += `<text x="${cx + 87 * Math.cos(rad)}" y="${cy + 87 * Math.sin(rad)}">${it.label}</text>`;
      }
    });
    svg.innerHTML = html;
  }

  /* ----------------------------- cấu hình & danh sách ----------------------------- */
  async function refreshConfig(force) {
    if (!force && Date.now() - st.cfgAt < CFG_TTL) return;
    st.cfgAt = Date.now();
    try {
      const data = await CTEC.fetchWorkerJson('/api/radio');
      const r = data && (data.radio || data.config || data);
      st.cfg = {
        youtubeUrl: String(r?.youtubeUrl ?? r?.youtube_url ?? '').trim(),
        shuffleSeed: Number(r?.shuffleSeed ?? r?.shuffle_seed) || 1
      };
    } catch (err) {
      console.warn('[radio] Không đọc được /api/radio — dùng cấu hình mặc định:', err);
    }
    if (st.cfgSeedUsed !== null && st.cfgSeedUsed !== st.cfg.shuffleSeed) st.pos = { 2: 0, 3: 0 };
    st.cfgSeedUsed = st.cfg.shuffleSeed;
  }

  async function loadFiles() {
    if (st.files) return st.files;
    let files = [];
    try {
      const r = await fetch(ASSET_DIR + 'playlist.json?_t=' + Date.now(), { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        const arr = Array.isArray(j) ? j : (j.files || []);
        files = arr.map(String).filter((x) => AUDIO_RE.test(x));
      }
    } catch (_) { /* thử cách khác */ }
    if (!files.length) {
      try {
        const r = await fetch(ASSET_DIR, { cache: 'no-store' });
        if (r.ok) {
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          const out = new Set();
          doc.querySelectorAll('a[href]').forEach((a) => {
            let h = (a.getAttribute('href') || '').split('?')[0].split('#')[0];
            try { h = decodeURIComponent(h); } catch (_) { /* giữ nguyên */ }
            const name = h.replace(/^.*\//, '');
            if (AUDIO_RE.test(name)) out.add(name);
          });
          files = [...out];
        }
      } catch (_) { /* bỏ qua */ }
    }
    st.files = files;
    return files;
  }

  const orderFor = (ch) => {
    const a = buildOrderA(st.files || [], st.cfg.shuffleSeed);
    return ch === 3 ? a.slice().reverse() : a;
  };

  /* ----------------------------- kênh 2 & 3: file cục bộ ----------------------------- */
  function stopLocal() {
    audio.pause();
  }

  async function startLocal() {
    const my = st.token;
    setStatus('stLoading');
    await refreshConfig();
    await loadFiles();
    if (my !== st.token || !st.on) return;
    if (!orderFor(st.ch).length) { setTrack(''); return setStatus('stEmpty'); }
    st.errRun = 0;
    playTrack();
  }

  function playTrack() {
    const order = orderFor(st.ch);
    if (!order.length) return;
    const i = st.pos[st.ch] % order.length;
    const name = order[i];
    audio.src = ASSET_DIR + name.split('/').map(encodeURIComponent).join('/');
    audio.volume = st.vol;
    setTrack(`${prettyName(name)}  ·  ${i + 1}/${order.length}`);
    setStatus('stLoading');
    const p = audio.play();
    if (p && p.catch) p.catch((err) => {
      if (err && err.name === 'NotAllowedError') setStatus('stBlocked');
      else if (err && err.name !== 'AbortError') console.warn('[radio] play():', err);
    });
  }

  function nextTrack() {
    st.pos[st.ch] += 1;
    playTrack();
  }

  audio.addEventListener('playing', () => { if (st.on && st.ch !== 1) { st.errRun = 0; setStatus('stPlaying'); } });
  audio.addEventListener('waiting', () => { if (st.on && st.ch !== 1) setStatus('stLoading'); });
  audio.addEventListener('ended', () => { if (st.on && st.ch !== 1) nextTrack(); });
  audio.addEventListener('error', () => {
    if (!st.on || st.ch === 1 || !audio.getAttribute('src')) return;
    st.errRun += 1;
    const n = orderFor(st.ch).length;
    if (st.errRun >= n) { setStatus('stFail'); return; }   // mọi bản đều lỗi → dừng, tránh vòng lặp vô hạn
    nextTrack();
  });

  /* ----------------------------- kênh 1: YouTube (trình phát ẩn) ----------------------------- */
  let ytPlayer = null;
  let ytKey = '';
  let ytApiPromise = null;
  let ytSingle = false;

  function loadYtApi() {
    if (window.YT && window.YT.Player) return Promise.resolve();
    if (ytApiPromise) return ytApiPromise;
    ytApiPromise = new Promise((resolve, reject) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { try { prev && prev(); } catch (_) { /* bỏ qua */ } resolve(); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = () => { ytApiPromise = null; reject(new Error('yt-api')); };
      document.head.appendChild(s);
      setTimeout(() => { if (!(window.YT && window.YT.Player)) { ytApiPromise = null; reject(new Error('yt-timeout')); } }, 15000);
    });
    return ytApiPromise;
  }

  function stopYt() {
    try { ytPlayer && ytPlayer.pauseVideo && ytPlayer.pauseVideo(); } catch (_) { /* bỏ qua */ }
  }

  function destroyYt() {
    try { ytPlayer && ytPlayer.destroy && ytPlayer.destroy(); } catch (_) { /* bỏ qua */ }
    ytPlayer = null; ytKey = '';
    $('rdYtWrap').innerHTML = '<div id="rdYtHost"></div>';
  }

  function ytTitle() {
    try {
      const d = ytPlayer.getVideoData && ytPlayer.getVideoData();
      if (d && d.title) setTrack(d.title);
    } catch (_) { /* bỏ qua */ }
  }

  async function startYt() {
    const my = st.token;
    setStatus('stLoading');
    await refreshConfig(true);
    if (my !== st.token || !st.on || st.ch !== 1) return;

    const raw = st.cfg.youtubeUrl;
    if (!raw) { setTrack(''); return setStatus('stYtNone'); }
    const parsed = parseYouTube(raw);
    if (!parsed) { setTrack(''); return setStatus('stYtBad'); }

    try { await loadYtApi(); } catch (_) { return setStatus('stYtApi'); }
    if (my !== st.token || !st.on || st.ch !== 1) return;

    const key = JSON.stringify(parsed);
    if (ytPlayer && ytKey === key && ytPlayer.playVideo) {
      try { ytPlayer.setVolume(Math.round(st.vol * 100)); ytPlayer.playVideo(); return; } catch (_) { /* tạo lại */ }
    }
    destroyYt();
    ytKey = key;
    ytSingle = !!parsed.video;
    setTrack('YouTube');

    const playerVars = { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3 };
    if (parsed.list) { playerVars.listType = 'playlist'; playerVars.list = parsed.list; }
    ytPlayer = new YT.Player('rdYtHost', {
      width: 200, height: 200,
      videoId: parsed.video || undefined,
      playerVars,
      events: {
        onReady: (e) => {
          e.target.setVolume(Math.round(st.vol * 100));
          if (parsed.list) { try { e.target.setLoop(true); } catch (_) { /* bỏ qua */ } }
          if (st.on && st.ch === 1) e.target.playVideo();
          else e.target.pauseVideo();
        },
        onStateChange: (e) => {
          if (!st.on || st.ch !== 1) { if (e.data === 1) stopYt(); return; }
          if (e.data === 1) { setStatus('stPlaying'); ytTitle(); }
          else if (e.data === 3) setStatus('stLoading');
          else if (e.data === 0 && ytSingle) { e.target.seekTo(0); e.target.playVideo(); }
        },
        onError: () => { if (st.on && st.ch === 1) setStatus('stYtFail'); }
      }
    });
  }

  /* ----------------------------- điều khiển chung ----------------------------- */
  let actx = null;
  function staticBurst() {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const len = Math.floor(actx.sampleRate * 0.3);
      const buf = actx.createBuffer(1, len, actx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = actx.createBufferSource(); src.buffer = buf;
      const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400;
      const g = actx.createGain(); g.gain.value = 0.16 * st.vol;
      src.connect(f); f.connect(g); g.connect(actx.destination);
      src.start();
    } catch (_) { /* bỏ qua */ }
  }

  function stopAll() {
    st.token += 1;
    stopLocal();
    stopYt();
  }

  function startCurrent() {
    stopAll();
    if (!st.on) return;
    if (st.ch === 1) startYt(); else startLocal();
  }

  function setPower(on) {
    st.on = !!on;
    const btn = $('rdPower');
    btn.setAttribute('aria-pressed', String(st.on));
    if (st.on) {
      staticBurst();
      startCurrent();
    } else {
      stopAll();
      setTrack('');
      setStatus('stOff');
    }
  }

  function tune(ch, silent) {
    ch = clamp(Math.round(ch), 1, 3);
    const changed = ch !== st.ch;
    st.ch = ch;
    lsSet(LS_CH, ch);
    renderChannelUi();
    if (!st.on) { setTrack(''); return; }
    if (changed || silent === false) {
      if (changed) { setTrack(''); staticBurst(); }
      startCurrent();
    }
  }

  function setVolume(v, save) {
    st.vol = clamp(v, 0, 1);
    audio.volume = st.vol;
    try { ytPlayer && ytPlayer.setVolume && ytPlayer.setVolume(Math.round(st.vol * 100)); } catch (_) { /* bỏ qua */ }
    renderVolumeUi();
    if (save) lsSet(LS_VOL, st.vol);
  }

  /* ----------------------------- núm vặn ----------------------------- */
  function bindKnob(el, o) {
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ }
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      drag = { cx, cy, last: Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI, moved: 0, angle: o.getAngle() };
      el.classList.add('is-drag');
      el.focus({ preventScroll: true });
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx) * 180 / Math.PI;
      let d = a - drag.last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      drag.last = a;
      drag.moved += Math.abs(d);
      drag.angle = clamp(drag.angle + d, o.aMin, o.aMax);
      el.style.setProperty('--a', drag.angle + 'deg');
      o.onTurn(drag.angle, false);
    });
    const end = () => {
      if (!drag) return;
      const was = drag; drag = null;
      el.classList.remove('is-drag');
      o.onTurn(was.angle, true, was.moved < 4);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('keydown', (e) => o.onKey && o.onKey(e));
    el.addEventListener('wheel', (e) => { if (o.onWheel) { e.preventDefault(); o.onWheel(e); } }, { passive: false });
  }

  function initKnobs() {
    // Núm âm lượng: xoay liên tục
    drawTicks('volTicks', Array.from({ length: 11 }, (_, i) => ({
      a: VOL_MIN + i * (VOL_MAX - VOL_MIN) / 10, major: i % 5 === 0,
      label: i === 0 ? '0' : i === 10 ? 'MAX' : undefined
    })));
    bindKnob($('knobVol'), {
      aMin: VOL_MIN, aMax: VOL_MAX,
      getAngle: () => volToAngle(st.vol),
      onTurn: (a, final) => setVolume(angleToVol(a), final),
      onKey: (e) => {
        const step = e.shiftKey ? 0.2 : 0.05;
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setVolume(st.vol + step, true); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setVolume(st.vol - step, true); }
        else if (e.key === 'Home') { e.preventDefault(); setVolume(0, true); }
        else if (e.key === 'End') { e.preventDefault(); setVolume(1, true); }
      },
      onWheel: (e) => setVolume(st.vol + (e.deltaY < 0 ? 0.05 : -0.05), true)
    });

    // Núm kênh: 3 vị trí cố định, nhả tay thì "chốt" vào kênh gần nhất
    drawTicks('chTicks', [1, 2, 3].map((n) => ({ a: (n - 2) * CH_ANGLE, major: true, label: String(n) })));
    let wheelLock = 0;
    bindKnob($('knobCh'), {
      aMin: -CH_ANGLE - 18, aMax: CH_ANGLE + 18,
      getAngle: () => (st.ch - 2) * CH_ANGLE,
      onTurn: (a, final, wasClick) => {
        const near = clamp(Math.round(a / CH_ANGLE) + 2, 1, 3);
        if (!final) return;
        if (wasClick) tune(st.ch % 3 + 1);          // bấm nhẹ vào núm: chuyển sang kênh kế tiếp
        else tune(near);
        renderChannelUi();                          // đưa núm về đúng nấc
      },
      onKey: (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); tune(st.ch + 1); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); tune(st.ch - 1); }
        else if (e.key === 'Home') { e.preventDefault(); tune(1); }
        else if (e.key === 'End') { e.preventDefault(); tune(3); }
      },
      onWheel: (e) => {
        const now = Date.now();
        if (now - wheelLock < 350) return;
        wheelLock = now;
        tune(st.ch + (e.deltaY < 0 ? 1 : -1));
      }
    });

    document.querySelectorAll('.rd-station').forEach((b) => b.addEventListener('click', () => tune(Number(b.dataset.ch))));
  }

  /* ----------------------------- khởi tạo ----------------------------- */
  function init() {
    const sv = parseFloat(lsGet(LS_VOL));
    if (!Number.isNaN(sv)) st.vol = clamp(sv, 0, 1);
    const sc = parseInt(lsGet(LS_CH), 10);
    if (sc >= 1 && sc <= 3) st.ch = sc;
    audio.volume = st.vol;

    initKnobs();
    renderAllText();
    renderVolumeUi();
    setStatus('stOff');
    $('rdStatus').textContent = T('idle');
    st.statusKey = 'idle';

    $('rdPower').addEventListener('click', () => setPower(!st.on));
    window.addEventListener('ctec:langchange', (e) => {
      lang = e.detail && e.detail.lang === 'en' ? 'en' : 'vi';
      renderAllText();
    });

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => { if (!st.on) setPower(true); });
        navigator.mediaSession.setActionHandler('pause', () => { if (st.on) setPower(false); });
      } catch (_) { /* bỏ qua */ }
    }

    // Làm nóng cấu hình & danh sách file để lần bật nguồn đầu tiên phản hồi nhanh
    refreshConfig(true);
    loadFiles();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
