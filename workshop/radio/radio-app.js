/* ============================================================================
 * CTEC Radio — Booth 02
 * ----------------------------------------------------------------------------
 * Trang chỉ PHÁT, có 1 núm âm lượng và 1 núm chọn kênh (8 kênh). Không có nút nguồn:
 * radio bắt đầu phát khi người nghe chạm vào một kênh hoặc xoay núm kênh.
 *   Kênh 1–6  — mỗi kênh phát phần âm thanh của MỘT link YouTube do admin gắn (trình phát ẩn)
 *   Kênh 7    — phát các file trong /workspace/assets/radio-achieve/ theo thứ tự "a"
 *               (danh sách đã xáo trộn bằng seed do admin lưu)
 *   Kênh 8    — phát cùng danh sách đó theo thứ tự ngược lại của "a"
 *
 * Waveform: kênh 7–8 vẽ dạng sóng THẬT của file đang phát (giải mã file → biên độ đỉnh,
 * đường dọc hổ phách là vị trí đang phát). Kênh 1–6 là YouTube nên trình duyệt không cho
 * trang đọc dữ liệu âm thanh → chỉ hiện sóng minh hoạ và có ghi chú rõ trên màn hình.
 *
 * Cấu hình lấy từ Worker:  GET /api/radio
 *   → { ok:true, radio:{ youtubeUrls:[6 link], youtubeUrl, shuffleSeed } }
 *   (nếu Worker cũ chỉ trả `youtubeUrl` thì coi đó là link của kênh 1)
 * Ghi nhớ vị trí phát: cookie `ctec_radio_pos` lưu (mỗi kênh) bài/video + giây đang phát, nên quay lại
 *   kênh (hoặc mở lại trang) sẽ phát tiếp chứ không phát từ đầu.
 * Danh sách file: ../../workspace/assets/radio-achieve/playlist.json
 *   (tạo bằng `node tools/build-radio-playlist.js`; nếu thiếu sẽ thử đọc danh sách thư mục)
 * ========================================================================== */
(() => {
  'use strict';

  const ASSET_DIR = '../../workspace/assets/radio-achieve/';
  const AUDIO_RE = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;
  const LS_VOL = 'ctec_radio_vol';
  const LS_CH = 'ctec_radio_ch';
  const CK_POS = 'ctec_radio_pos';          // cookie nhớ vị trí phát của từng kênh
  const CK_TTL = 60 * 60 * 24 * 30;         // 30 ngày
  const SAVE_EVERY = 3000;                  // ms giữa hai lần lưu vị trí khi đang phát
  const CH_COUNT = 8;
  const YT_CHANNELS = 6;             // kênh 1..6 = YouTube
  const CH_A = 7, CH_REV = 8;        // kênh 7 = "a", kênh 8 = đảo ngược "a"
  const CH_STEP = 30;                // góc giữa hai kênh liền nhau trên núm kênh
  const VOL_MIN = -135, VOL_MAX = 135;
  const CFG_TTL = 30000;
  const PEAK_BINS = 1200;            // số cột biên độ lưu cho mỗi file
  const MAX_DECODE_BYTES = 80 * 1024 * 1024;

  const I18N = {
    vi: {
      brandTitle: 'CTEC Radio', pageTitle: 'CTEC Radio - Chau Thanh High School English Club (CTEC)',
      homeTitle: 'Về Workshop CTEC',
      heroBadge: 'Booth 02 · Radio CTEC', heroTitle: 'CTEC Radio',
      heroDesc: 'Vặn núm kênh để chọn kênh (1–8) và núm âm lượng để chỉnh to nhỏ.',
      onAir: 'ON AIR', volume: 'Âm lượng', channel: 'Kênh', chWord: 'Kênh',
      hint: 'Mẹo: chạm vào một kênh hoặc xoay núm kênh để bắt đầu phát; kéo vòng tròn quanh núm để xoay, hoặc dùng phím mũi tên khi núm đang được chọn.',
      footerText: 'Workshop chính thức CTEC | Thực hiện bởi Nhat Minh',
      waveYtNote: 'Sóng minh hoạ — YouTube không cho trang đọc dữ liệu âm thanh',
      stLoading: 'Đang dò đài…', stPlaying: 'Đang phát',
      stYtNone: 'Admin chưa gắn link YouTube cho kênh này',
      stYtBad: 'Link YouTube không hợp lệ',
      stYtApi: 'Không tải được trình phát YouTube',
      stYtFail: 'Không phát được video này (có thể bị chặn nhúng)',
      stEmpty: 'Thư mục radio chưa có bản nhạc nào',
      stFail: 'Không tải được bản nhạc',
      stBlocked: 'Trình duyệt chặn tự phát — hãy chạm vào một kênh',
      idle: 'Chọn một kênh để bắt đầu'
    },
    en: {
      brandTitle: 'CTEC Radio', pageTitle: 'CTEC Radio - Chau Thanh High School English Club (CTEC)',
      homeTitle: 'Back to CTEC Workshop',
      heroBadge: 'Booth 02 · CTEC Radio', heroTitle: 'CTEC Radio',
      heroDesc: 'Turn the channel knob to pick a channel (1–8) and the volume knob to adjust the level.',
      onAir: 'ON AIR', volume: 'Volume', channel: 'Channel', chWord: 'Channel',
      hint: 'Tip: tap a channel or turn the channel knob to start playing; drag around a knob to turn it, or use the arrow keys while a knob is focused.',
      footerText: 'Official CTEC Workshop | Crafted by Nhat Minh',
      waveYtNote: 'Illustrative wave — YouTube does not let the page read its audio data',
      stLoading: 'Tuning in…', stPlaying: 'Now playing',
      stYtNone: 'No YouTube link has been set for this channel yet',
      stYtBad: 'Invalid YouTube link',
      stYtApi: 'Could not load the YouTube player',
      stYtFail: 'This video cannot be played (embedding may be blocked)',
      stEmpty: 'The radio folder has no tracks yet',
      stFail: 'Could not load the track',
      stBlocked: 'Autoplay was blocked — tap a channel',
      idle: 'Pick a channel to start'
    }
  };

  /* ----------------------------- tiện ích ----------------------------- */
  const $ = (id) => document.getElementById(id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isYt = (ch) => ch >= 1 && ch <= YT_CHANNELS;
  const isLocalCh = (ch) => ch === CH_A || ch === CH_REV;
  const chAngle = (n) => (n - (CH_COUNT + 1) / 2) * CH_STEP;
  let lang = (window.CTEC && CTEC.getSavedLang && CTEC.getSavedLang()) || 'vi';
  const T = (k) => (I18N[lang] || I18N.vi)[k] ?? I18N.vi[k] ?? k;
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (_) { /* bỏ qua */ } };

  const ckGet = (name) => {
    try {
      const t = name + '=';
      for (const part of (document.cookie ? document.cookie.split('; ') : [])) {
        if (part.indexOf(t) === 0) return decodeURIComponent(part.slice(t.length));
      }
    } catch (_) { /* bỏ qua */ }
    return null;
  };
  const ckSet = (name, value) => {
    try {
      const secure = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${CK_TTL}; path=/; SameSite=Lax${secure}`;
    } catch (_) { /* bỏ qua */ }
  };
  // Hash ngắn để so khớp tên bài / link mà không làm cookie phình to
  const hash = (str) => {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  function loadResume() {
    try {
      const o = JSON.parse(ckGet(CK_POS) || '{}');
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    } catch (_) { return {}; }
  }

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

  // Lấy đúng 6 link YouTube từ phản hồi của Worker (xem chú thích đầu file)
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

  /* ----------------------------- trạng thái ----------------------------- */
  const st = {
    on: false, ch: 1, vol: 0.7,
    cfg: { youtubeUrls: Array(YT_CHANNELS).fill(''), shuffleSeed: 1 }, cfgAt: 0, cfgSeedUsed: null,
    files: null, pos: { [CH_A]: 0, [CH_REV]: 0 }, token: 0, errRun: 0,
    statusKey: 'idle', trackText: '',
    resume: loadResume(),      // { [kênh]: {i,h,t,s} (7–8) | {k,t,i} (1–6) }
    curName: '', startAt: 0    // bài đang phát (kênh 7–8) và giây cần nhảy tới khi tải xong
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
    setState(state || (key === 'stPlaying' ? 'playing' : key === 'stLoading' ? 'loading' : key === 'idle' ? 'off' : 'error'));
    waveKick();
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
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: text, artist: 'CTEC Radio', album: T('chWord') + ' ' + st.ch }); } catch (_) { /* bỏ qua */ }
    }
  }

  function renderChannelUi() {
    const label = T('chWord') + ' ' + st.ch;
    $('rdChNum').textContent = label;
    $('rdChText').textContent = st.ch;
    $('rdNeedle').style.left = (st.ch * 2 - 1) * (100 / (CH_COUNT * 2)) + '%';
    document.querySelectorAll('.rd-station').forEach((b) => b.classList.toggle('is-active', Number(b.dataset.ch) === st.ch));
    const note = $('rdWaveNote');
    if (note) note.hidden = !isYt(st.ch);
    const k = $('knobCh');
    k.setAttribute('aria-valuenow', st.ch);
    k.setAttribute('aria-valuetext', label);
    if (!k.classList.contains('is-drag')) k.style.setProperty('--a', chAngle(st.ch) + 'deg');
    waveKick();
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
    if (!st.trackText) $('rdTrack').textContent = '—';
    renderChannelUi();
  }

  function drawTicks(svgId, items) {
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

  /* ----------------------------- waveform ----------------------------- */
  const wave = { peaks: null, max: 1, key: '', loading: false, raf: 0, cache: new Map() };

  let actx = null;
  function getActx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = actx || new AC();
    return actx;
  }

  function resetWave() {
    wave.key = ''; wave.peaks = null; wave.max = 1; wave.loading = false;
  }

  // Giải mã file → mảng biên độ đỉnh (PEAK_BINS cột) để vẽ đúng dạng sóng của file
  async function loadPeaks(url) {
    wave.key = url;
    const cached = wave.cache.get(url);
    if (cached) { wave.peaks = cached.peaks; wave.max = cached.max; wave.loading = false; waveKick(); return; }
    wave.peaks = null; wave.loading = true; waveKick();
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const len = Number(r.headers.get('content-length')) || 0;
      if (len > MAX_DECODE_BYTES) throw new Error('file quá lớn để vẽ sóng');
      const ab = await r.arrayBuffer();
      if (wave.key !== url) return;                       // đã chuyển bài/kênh
      const ac = getActx();
      if (!ac) throw new Error('Không có Web Audio');
      const buf = await new Promise((res, rej) => {
        const p = ac.decodeAudioData(ab, res, rej);
        if (p && p.then) p.then(res, rej);
      });
      const peaks = new Float32Array(PEAK_BINS);
      const L = buf.length, per = L / PEAK_BINS;
      for (let c = 0; c < buf.numberOfChannels; c++) {
        const data = buf.getChannelData(c);
        for (let b = 0; b < PEAK_BINS; b++) {
          const s0 = Math.floor(b * per), e0 = Math.min(L, Math.floor((b + 1) * per));
          const stride = Math.max(1, Math.floor((e0 - s0) / 300));
          let m = 0;
          for (let i = s0; i < e0; i += stride) { const v = Math.abs(data[i]); if (v > m) m = v; }
          if (m > peaks[b]) peaks[b] = m;
        }
      }
      let max = 0;
      for (let b = 0; b < PEAK_BINS; b++) if (peaks[b] > max) max = peaks[b];
      const entry = { peaks, max: max || 1 };
      wave.cache.set(url, entry);
      if (wave.cache.size > 8) wave.cache.delete(wave.cache.keys().next().value);
      if (wave.key === url) { wave.peaks = entry.peaks; wave.max = entry.max; }
    } catch (err) {
      console.warn('[radio] Không vẽ được waveform:', err);
    } finally {
      if (wave.key === url) { wave.loading = false; waveKick(); }
    }
  }

  function drawWave(ts) {
    const c = $('rdWave');
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(c.clientWidth * dpr));
    const h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const barW = Math.max(2, Math.round(2.2 * dpr)), gap = Math.max(1, Math.round(1.4 * dpr));
    const n = Math.max(1, Math.floor((w + gap) / (barW + gap)));
    const mid = h / 2, minH = Math.max(2, Math.round(2 * dpr));
    const t = (ts || 0) / 1000;
    const DIM = 'rgba(148,163,184,.42)', SKY = '#38bdf8', AMBER = '#fbbf24';
    const bar = (i, bh, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(i * (barW + gap), mid - bh / 2, barW, bh);
    };
    const playing = st.on && st.statusKey === 'stPlaying';
    const loading = st.on && st.statusKey === 'stLoading';

    if (isLocalCh(st.ch) && wave.peaks) {
      // Dạng sóng thật của file đang phát
      const P = wave.peaks.length;
      const dur = audio.duration;
      const progress = dur > 0 && isFinite(dur) ? clamp(audio.currentTime / dur, 0, 1) : 0;
      for (let i = 0; i < n; i++) {
        const from = Math.floor(i * P / n), to = Math.max(from + 1, Math.floor((i + 1) * P / n));
        let m = 0;
        for (let k = from; k < to && k < P; k++) if (wave.peaks[k] > m) m = wave.peaks[k];
        const bh = Math.max(minH, (m / wave.max) * h * 0.9);
        bar(i, bh, (i + 0.5) / n <= progress ? SKY : DIM);
      }
      if (playing || progress > 0) {
        ctx.fillStyle = AMBER;
        ctx.fillRect(Math.min(w - 2 * dpr, progress * w), 0, Math.max(2, Math.round(2 * dpr)), h);
      }
    } else if ((isLocalCh(st.ch) && (loading || wave.loading) && st.on) || (!isLocalCh(st.ch) && loading)) {
      // Đang tải / giải mã: sóng nhấp nhô mờ
      for (let i = 0; i < n; i++) {
        const a = reduceMotion ? 0.12 : 0.12 + 0.08 * Math.sin(i * 0.28 - t * 4);
        bar(i, Math.max(minH, a * h), 'rgba(148,163,184,.3)');
      }
    } else if (isYt(st.ch) && playing) {
      // YouTube: không đọc được âm thanh → sóng minh hoạ (có ghi chú trên màn hình)
      for (let i = 0; i < n; i++) {
        const a = reduceMotion ? 0.2 : 0.2 + 0.16 * Math.sin(i * 0.31 + t * 3.1) * Math.sin(i * 0.09 - t * 1.7);
        bar(i, Math.max(minH, a * h), 'rgba(56,189,248,.55)');
      }
    } else {
      // Nghỉ: đường phẳng
      for (let i = 0; i < n; i++) bar(i, minH, DIM);
    }
  }

  function waveKick() {
    if (wave.raf) return;
    const step = (ts) => {
      drawWave(ts);
      const active = st.on && !document.hidden &&
        (st.statusKey === 'stPlaying' || st.statusKey === 'stLoading' || wave.loading);
      wave.raf = active ? requestAnimationFrame(step) : 0;
    };
    wave.raf = requestAnimationFrame(step);
  }

  /* ----------------------------- cấu hình & danh sách ----------------------------- */
  async function refreshConfig(force) {
    if (!force && Date.now() - st.cfgAt < CFG_TTL) return;
    st.cfgAt = Date.now();
    try {
      const data = await CTEC.fetchWorkerJson('/api/radio');
      const r = data && (data.radio || data.config || data);
      st.cfg = {
        youtubeUrls: parseYtList(r),
        shuffleSeed: Number(r?.shuffleSeed ?? r?.shuffle_seed) || 1
      };
    } catch (err) {
      console.warn('[radio] Không đọc được /api/radio — dùng cấu hình mặc định:', err);
    }
    if (st.cfgSeedUsed !== null && st.cfgSeedUsed !== st.cfg.shuffleSeed) st.pos = { [CH_A]: 0, [CH_REV]: 0 };
    st.cfgSeedUsed = st.cfg.shuffleSeed;
  }

  async function loadFiles() {
    if (st.files && st.files.length) return st.files;   // danh sách rỗng thì lần sau thử tải lại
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
    return ch === CH_REV ? a.slice().reverse() : a;
  };

  /* ----------------------------- ghi nhớ vị trí phát ----------------------------- */
  // Lưu vị trí đang phát của kênh `ch` vào bộ nhớ + cookie
  function snapshot(ch) {
    if (!st.on) return;
    try {
      if (isLocalCh(ch)) {
        if (!st.curName || !audio.getAttribute('src')) return;
        // nếu bài mới tải chưa kịp nhảy tới vị trí cũ thì giữ vị trí cũ, đừng ghi đè bằng 0
        const t = st.startAt > 0 ? st.startAt : Math.floor(audio.currentTime || 0);
        st.resume[ch] = { i: st.pos[ch], h: hash(st.curName), t, s: st.cfg.shuffleSeed };
      } else if (isYt(ch)) {
        if (!ytPlayer || ytCh !== ch || !ytKey || typeof ytPlayer.getCurrentTime !== 'function') return;
        const t = Math.floor(Number(ytPlayer.getCurrentTime()) || 0);
        if (!(t > 0)) return;
        const rec = { k: hash(ytKey), t };
        if (!ytSingle && typeof ytPlayer.getPlaylistIndex === 'function') rec.i = Math.max(0, ytPlayer.getPlaylistIndex() || 0);
        st.resume[ch] = rec;
      } else return;
      ckSet(CK_POS, JSON.stringify(st.resume));
    } catch (_) { /* bỏ qua */ }
  }

  /* ----------------------------- kênh 7 & 8: file cục bộ ----------------------------- */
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
    // Phát tiếp từ vị trí đã lưu của kênh này (chỉ khi cùng seed xáo trộn)
    st.startAt = 0;
    const rs = st.resume[st.ch];
    if (rs && rs.s === st.cfg.shuffleSeed) {
      const order = orderFor(st.ch);
      let idx = order[rs.i] && hash(order[rs.i]) === rs.h ? rs.i : order.findIndex((n) => hash(n) === rs.h);
      if (idx >= 0) { st.pos[st.ch] = idx; st.startAt = Math.max(0, Number(rs.t) || 0); }
    }
    playTrack();
  }

  function playTrack() {
    const order = orderFor(st.ch);
    if (!order.length) return;
    const i = st.pos[st.ch] % order.length;
    const name = order[i];
    const url = ASSET_DIR + name.split('/').map(encodeURIComponent).join('/');
    st.curName = name;
    audio.src = url;
    audio.volume = st.vol;
    setTrack(`${prettyName(name)}  ·  ${i + 1}/${order.length}`);
    setStatus('stLoading');
    loadPeaks(url);
    const p = audio.play();
    if (p && p.catch) p.catch((err) => {
      if (err && err.name === 'NotAllowedError') setStatus('stBlocked');
      else if (err && err.name !== 'AbortError') console.warn('[radio] play():', err);
    });
  }

  function nextTrack() {
    st.pos[st.ch] += 1;
    st.startAt = 0;                 // bài mới thì phát từ đầu
    playTrack();
  }

  // Nhảy tới vị trí đã lưu ngay khi biết độ dài bài (bỏ qua nếu đã gần hết bài)
  audio.addEventListener('loadedmetadata', () => {
    const at = st.startAt;
    st.startAt = 0;
    if (!(at > 0)) return;
    const d = audio.duration;
    if (isFinite(d) && at > d - 3) return;
    try { audio.currentTime = at; } catch (_) { /* bỏ qua */ }
  });
  audio.addEventListener('playing', () => { if (st.on && isLocalCh(st.ch)) { st.errRun = 0; setStatus('stPlaying'); } });
  audio.addEventListener('waiting', () => { if (st.on && isLocalCh(st.ch)) setStatus('stLoading'); });
  audio.addEventListener('ended', () => { if (st.on && isLocalCh(st.ch)) nextTrack(); });
  audio.addEventListener('error', () => {
    if (!st.on || !isLocalCh(st.ch) || !audio.getAttribute('src')) return;
    st.errRun += 1;
    const n = orderFor(st.ch).length;
    if (st.errRun >= n) { setStatus('stFail'); return; }   // mọi bản đều lỗi → dừng, tránh vòng lặp vô hạn
    nextTrack();
  });

  /* ----------------------------- kênh 1–6: YouTube (trình phát ẩn) ----------------------------- */
  let ytPlayer = null;
  let ytKey = '';
  let ytApiPromise = null;
  let ytSingle = false;
  let ytCh = 0;                    // kênh đang sở hữu trình phát YouTube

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
    ytPlayer = null; ytKey = ''; ytCh = 0;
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
    const myCh = st.ch;
    setStatus('stLoading');
    await refreshConfig(Date.now() - st.cfgAt > 5000);
    if (my !== st.token || !st.on || st.ch !== myCh) return;

    const raw = st.cfg.youtubeUrls[myCh - 1] || '';
    if (!raw) { setTrack(''); return setStatus('stYtNone'); }
    const parsed = parseYouTube(raw);
    if (!parsed) { setTrack(''); return setStatus('stYtBad'); }

    try { await loadYtApi(); } catch (_) { return setStatus('stYtApi'); }
    if (my !== st.token || !st.on || st.ch !== myCh) return;

    const key = JSON.stringify(parsed);
    if (ytPlayer && ytKey === key && ytPlayer.playVideo) {
      try { ytCh = myCh; ytPlayer.setVolume(Math.round(st.vol * 100)); ytPlayer.playVideo(); return; } catch (_) { /* tạo lại */ }
    }
    destroyYt();
    ytKey = key;
    ytCh = myCh;
    ytSingle = !!parsed.video;
    setTrack('');

    // Vị trí đã lưu của kênh này (chỉ dùng nếu link không đổi)
    const rs = st.resume[myCh];
    const rsOk = rs && rs.k === hash(key) && rs.t > 0;
    const startSec = rsOk ? rs.t : 0, startIdx = rsOk && rs.i ? rs.i : 0;

    const playerVars = { autoplay: 1, controls: 0, disablekb: 1, playsinline: 1, rel: 0, modestbranding: 1, fs: 0, iv_load_policy: 3 };
    if (parsed.list) { playerVars.listType = 'playlist'; playerVars.list = parsed.list; }
    else if (startSec > 0) playerVars.start = startSec;
    ytPlayer = new YT.Player('rdYtHost', {
      width: 200, height: 200,
      videoId: parsed.video || undefined,
      playerVars,
      events: {
        onReady: (e) => {
          e.target.setVolume(Math.round(st.vol * 100));
          if (parsed.list && (startSec > 0 || startIdx > 0) && st.on && st.ch === myCh) {
            try { e.target.loadPlaylist({ listType: 'playlist', list: parsed.list, index: startIdx, startSeconds: startSec }); } catch (_) { /* bỏ qua */ }
          }
          if (parsed.list) { try { e.target.setLoop(true); } catch (_) { /* bỏ qua */ } }
          if (st.on && st.ch === myCh) e.target.playVideo();
          else e.target.pauseVideo();
        },
        onStateChange: (e) => {
          if (!st.on || !isYt(st.ch)) { if (e.data === 1) stopYt(); return; }
          if (e.data === 1) { setStatus('stPlaying'); ytTitle(); }
          else if (e.data === 3) setStatus('stLoading');
          else if (e.data === 0 && ytSingle) { e.target.seekTo(0); e.target.playVideo(); }
        },
        onError: () => { if (st.on && isYt(st.ch)) setStatus('stYtFail'); }
      }
    });
  }

  /* ----------------------------- điều khiển chung ----------------------------- */
  function staticBurst() {
    try {
      const ac = getActx();
      if (!ac) return;
      if (ac.state === 'suspended') ac.resume();
      const len = Math.floor(ac.sampleRate * 0.3);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource(); src.buffer = buf;
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2400;
      const g = ac.createGain(); g.gain.value = 0.16 * st.vol;
      src.connect(f); f.connect(g); g.connect(ac.destination);
      src.start();
    } catch (_) { /* bỏ qua */ }
  }

  function stopAll() {
    st.token += 1;
    stopLocal();
    stopYt();
    resetWave();
  }

  function startCurrent() {
    stopAll();
    if (!st.on) return;
    if (isYt(st.ch)) startYt(); else startLocal();
  }

  // Tạm dừng (chỉ dùng cho nút Pause của hệ điều hành / tai nghe — trên trang không còn nút nguồn)
  function pauseRadio() {
    snapshot(st.ch);
    st.on = false;
    stopAll();
    setTrack('');
    setStatus('idle');
  }

  // gesture = true khi người nghe thật sự chạm / bấm phím (trình duyệt mới cho phát tiếng)
  function tune(ch, gesture) {
    ch = clamp(Math.round(ch), 1, CH_COUNT);
    const changed = ch !== st.ch;
    if (changed) snapshot(st.ch);          // nhớ vị trí kênh sắp rời đi
    st.ch = ch;
    lsSet(LS_CH, ch);
    renderChannelUi();

    if (!st.on) {
      setTrack('');
      if (!gesture) return;                 // xoay bằng con lăn chuột chưa đủ để được phép phát
      st.on = true;
      staticBurst();
      startCurrent();
      return;
    }
    if (changed) {
      setTrack('');
      staticBurst();
      startCurrent();
    } else if (gesture && st.statusKey !== 'stPlaying' && st.statusKey !== 'stLoading') {
      startCurrent();                       // chạm lại kênh đang lỗi / bị chặn → thử phát lại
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

    // Núm kênh: 8 vị trí cố định, nhả tay thì "chốt" vào kênh gần nhất
    drawTicks('chTicks', Array.from({ length: CH_COUNT }, (_, i) => ({ a: chAngle(i + 1), major: true, label: String(i + 1) })));
    let wheelLock = 0;
    const half = CH_STEP / 2;
    bindKnob($('knobCh'), {
      aMin: chAngle(1) - half, aMax: chAngle(CH_COUNT) + half,
      getAngle: () => chAngle(st.ch),
      onTurn: (a, final, wasClick) => {
        if (!final) return;
        const near = clamp(Math.round(a / CH_STEP + (CH_COUNT + 1) / 2), 1, CH_COUNT);
        if (wasClick) tune(st.ch % CH_COUNT + 1, true);   // bấm nhẹ vào núm: chuyển sang kênh kế tiếp
        else tune(near, true);
        renderChannelUi();                                // đưa núm về đúng nấc
      },
      onKey: (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); tune(st.ch + 1, true); }
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); tune(st.ch - 1, true); }
        else if (e.key === 'Home') { e.preventDefault(); tune(1, true); }
        else if (e.key === 'End') { e.preventDefault(); tune(CH_COUNT, true); }
      },
      onWheel: (e) => {
        const now = Date.now();
        if (now - wheelLock < 350) return;
        wheelLock = now;
        tune(st.ch + (e.deltaY < 0 ? 1 : -1), false);
      }
    });

    document.querySelectorAll('.rd-station').forEach((b) => b.addEventListener('click', () => tune(Number(b.dataset.ch), true)));
  }

  /* ----------------------------- khởi tạo ----------------------------- */
  function init() {
    const sv = parseFloat(lsGet(LS_VOL));
    if (!Number.isNaN(sv)) st.vol = clamp(sv, 0, 1);
    const sc = parseInt(lsGet(LS_CH), 10);
    if (sc >= 1 && sc <= CH_COUNT) st.ch = sc;
    audio.volume = st.vol;

    initKnobs();
    setStatus('idle');
    renderAllText();
    renderVolumeUi();

    window.addEventListener('ctec:langchange', (e) => {
      lang = e.detail && e.detail.lang === 'en' ? 'en' : 'vi';
      renderAllText();
    });
    window.addEventListener('resize', waveKick);
    // Lưu vị trí định kỳ và khi rời / ẩn trang
    setInterval(() => { if (st.on && st.statusKey === 'stPlaying') snapshot(st.ch); }, SAVE_EVERY);
    window.addEventListener('pagehide', () => snapshot(st.ch));
    document.addEventListener('visibilitychange', () => { if (document.hidden) snapshot(st.ch); else waveKick(); });

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.setActionHandler('play', () => { if (!st.on) tune(st.ch, true); });
        navigator.mediaSession.setActionHandler('pause', () => { if (st.on) pauseRadio(); });
      } catch (_) { /* bỏ qua */ }
    }

    // Làm nóng cấu hình & danh sách file để lần chọn kênh đầu tiên phản hồi nhanh
    refreshConfig(true);
    loadFiles();
    waveKick();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
