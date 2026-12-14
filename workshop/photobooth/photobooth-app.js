/* ============================================================================
 * CTEC Photobooth — Booth 03 (Workshop)
 * Hỗ trợ Webcam máy tính & Camera điện thoại, 4 format 300 DPI, cơ chế PNG Overlay
 * ========================================================================== */
(() => {
  'use strict';

  // Cấu hình 4 format chuẩn 300 DPI + tọa độ từng ô ảnh (x, y, w, h)
  // Khi tự thiết kế lớp trang trí PNG mới, giữ nguyên kích thước & vùng trong suốt theo thông số dưới đây.
  const FORMATS = {
    'strip-2x6': {
      width: 600,
      height: 1800,
      defaultOverlay: './frames/ctec-strip-2x6.png',
      dimLabel: '600 × 1800 px · 300 DPI · 4 ô (3:2)',
      slots: [
        { x: 30, y: 40, w: 540, h: 360 },
        { x: 30, y: 425, w: 540, h: 360 },
        { x: 30, y: 810, w: 540, h: 360 },
        { x: 30, y: 1195, w: 540, h: 360 }
      ]
    },
    'strip-6x2': {
      width: 1800,
      height: 600,
      defaultOverlay: './frames/ctec-strip-6x2.png',
      dimLabel: '1800 × 600 px · 300 DPI · 3 ô (3:2)',
      slots: [
        { x: 40, y: 45, w: 540, h: 360 },
        { x: 630, y: 45, w: 540, h: 360 },
        { x: 1220, y: 45, w: 540, h: 360 }
      ]
    },
    'print-4x6': {
      width: 1200,
      height: 1800,
      defaultOverlay: './frames/ctec-4x6.png',
      dimLabel: '1200 × 1800 px · 300 DPI · 4 ô (3:4)',
      slots: [
        { x: 40, y: 60, w: 540, h: 720 },
        { x: 620, y: 60, w: 540, h: 720 },
        { x: 40, y: 815, w: 540, h: 720 },
        { x: 620, y: 815, w: 540, h: 720 }
      ]
    },
    'print-6x4': {
      width: 1800,
      height: 1200,
      defaultOverlay: './frames/ctec-6x4.png',
      dimLabel: '1800 × 1200 px · 300 DPI · 4 ô (3:2)',
      slots: [
        { x: 100, y: 45, w: 750, h: 500 },
        { x: 950, y: 45, w: 750, h: 500 },
        { x: 100, y: 575, w: 750, h: 500 },
        { x: 950, y: 575, w: 750, h: 500 }
      ]
    }
  };

  const FILTERS = {
    none: 'none',
    bw: 'grayscale(100%) contrast(1.08)',
    warm: 'sepia(24%) saturate(1.22) contrast(1.04) brightness(1.03)',
    soft: 'brightness(1.08) contrast(0.94) saturate(0.92)',
    vivid: 'saturate(1.32) contrast(1.08)'
  };

  const I18N = {
    vi: {
      pageTitle: 'CTEC Photobooth - Chau Thanh High School English Club (CTEC)',
      navHome: 'Trang chủ',
      navWorkshop: 'Workshop',
      heroBadge: 'Booth 03 · CTEC Photobooth',
      heroTitle: 'CTEC Photobooth',
      heroDesc: 'Chọn khổ ảnh yêu thích, chụp qua webcam hoặc camera điện thoại và ghép lớp trang trí PNG lấy ngay.',
      fmt2x6: 'Strip 2×6 Dọc',
      fmt6x2: 'Strip 6×2 Ngang',
      fmt4x6: 'Khổ 4×6 Dọc',
      fmt6x4: 'Khổ 6×4 Ngang',
      camLoading: 'Đang dò camera...',
      btnMirror: 'Gương',
      timerInstant: '0s',
      camInit: 'Nhấn "Bật Camera" để cấp quyền truy cập webcam hoặc camera điện thoại.',
      camDenied: 'Không thể truy cập camera. Hãy cấp quyền camera cho trình duyệt (cần HTTPS hoặc localhost).',
      camNotFound: 'Không tìm thấy webcam/camera nào trên thiết bị.',
      btnStartCam: 'Bật Camera',
      fltNone: 'Gốc',
      fltBw: 'Đen trắng',
      fltWarm: 'Film ấm',
      fltSoft: 'Seoul Soft',
      fltVivid: 'Rực rỡ',
      autoShoot: 'Chụp tự động ({n} tấm)',
      shooting: 'Đang chụp...',
      btnSingle: '1 tấm',
      slotsTitle: 'Ảnh đã chụp (bấm vào ô để chụp lại)',
      retakeLabel: 'Chụp lại',
      previewTitle: 'Khung thành phẩm',
      badgeDefaultFrame: 'Khung mẫu CTEC',
      badgeCustomFrame: 'Khung PNG tùy chỉnh',
      btnUploadPng: 'Nạp lớp trang trí PNG của bạn',
      btnDownload: 'Tải ảnh PNG',
      btnPrint: 'In ảnh',
      footerText: 'Workshop chính thức CTEC | Thực hiện bởi Nhat Minh'
    },
    en: {
      pageTitle: 'CTEC Photobooth - Chau Thanh High School English Club (CTEC)',
      navHome: 'Home',
      navWorkshop: 'Workshop',
      heroBadge: 'Booth 03 · CTEC Photobooth',
      heroTitle: 'CTEC Photobooth',
      heroDesc: 'Pick your photo format, shoot with a webcam or phone camera, and apply a custom PNG overlay.',
      fmt2x6: '2×6 Vertical Strip',
      fmt6x2: '6×2 Horizontal Strip',
      fmt4x6: '4×6 Portrait',
      fmt6x4: '6×4 Landscape',
      camLoading: 'Detecting cameras...',
      btnMirror: 'Mirror',
      timerInstant: '0s',
      camInit: 'Click "Start Camera" to allow access to your webcam or phone camera.',
      camDenied: 'Camera access denied. Please allow camera permission (requires HTTPS or localhost).',
      camNotFound: 'No webcam or camera detected on this device.',
      btnStartCam: 'Start Camera',
      fltNone: 'Original',
      fltBw: 'B&W',
      fltWarm: 'Warm Film',
      fltSoft: 'Seoul Soft',
      fltVivid: 'Vivid',
      autoShoot: 'Auto Shoot ({n} shots)',
      shooting: 'Shooting...',
      btnSingle: '1 shot',
      slotsTitle: 'Captured shots (click a slot to retake)',
      retakeLabel: 'Retake',
      previewTitle: 'Final Print Preview',
      badgeDefaultFrame: 'CTEC Sample Frame',
      badgeCustomFrame: 'Custom PNG Overlay',
      btnUploadPng: 'Load your PNG overlay',
      btnDownload: 'Download PNG',
      btnPrint: 'Print',
      footerText: 'Official CTEC Workshop | Crafted by Nhat Minh'
    }
  };

  const $ = (id) => document.getElementById(id);

  const state = {
    lang: window.CTEC?.getSavedLang?.() === 'en' ? 'en' : 'vi',
    formatKey: 'strip-2x6',
    filterKey: 'none',
    mirrored: true,
    soundOn: true,
    facingMode: 'user',
    deviceId: '',
    stream: null,
    isShooting: false,
    shots: [], // Array of HTMLCanvasElement | null
    defaultOverlayCache: {},
    customOverlayImg: null,
    audioCtx: null
  };

  function t(key, vars) {
    const dict = I18N[state.lang] || I18N.vi;
    let str = dict[key] !== undefined ? dict[key] : key;
    if (vars) {
      str = String(str).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ''));
    }
    return str;
  }

  function currentFormat() {
    return FORMATS[state.formatKey] || FORMATS['strip-2x6'];
  }

  function playShutterSound() {
    if (!state.soundOn) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      const ctx = state.audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.095);
    } catch (_) {
      // Ignore audio errors when blocked
    }
  }

  function triggerFlash() {
    const flash = $('flashOverlay');
    if (!flash) return;
    flash.classList.remove('is-flashing');
    void flash.offsetWidth;
    flash.classList.add('is-flashing');
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  async function getOverlayImage() {
    if (state.customOverlayImg) return state.customOverlayImg;
    const fmt = currentFormat();
    if (state.defaultOverlayCache[state.formatKey]) {
      return state.defaultOverlayCache[state.formatKey];
    }
    try {
      const img = await loadImage(fmt.defaultOverlay);
      state.defaultOverlayCache[state.formatKey] = img;
      return img;
    } catch (_) {
      return null;
    }
  }

  function updateGuideFrame() {
    const viewport = $('cameraViewport');
    const guide = $('guideFrame');
    if (!viewport || !guide) return;
    const slot = currentFormat().slots[0];
    const slotRatio = slot.w / slot.h;
    const vw = viewport.clientWidth || 640;
    const vh = viewport.clientHeight || 480;
    const pad = 0.86;
    let gw = vw * pad;
    let gh = gw / slotRatio;
    if (gh > vh * pad) {
      gh = vh * pad;
      gw = gh * slotRatio;
    }
    guide.style.width = `${Math.round(gw)}px`;
    guide.style.height = `${Math.round(gh)}px`;
  }

  async function refreshCameraList() {
    const sel = $('cameraSelect');
    if (!sel || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      if (!cams.length) {
        sel.innerHTML = `<option value="">${t('camNotFound')}</option>`;
        return;
      }
      sel.innerHTML = cams.map((c, idx) => {
        const label = c.label || `Camera ${idx + 1}`;
        const selected = c.deviceId === state.deviceId ? ' selected' : '';
        return `<option value="${c.deviceId}"${selected}>${label}</option>`;
      }).join('');
    } catch (_) {
      // Ignore device enumeration failures before permission
    }
  }

  async function startCamera(opts = {}) {
    const video = $('cameraVideo');
    const placeholder = $('cameraPlaceholder');
    const statusText = $('cameraStatusText');
    if (!navigator.mediaDevices?.getUserMedia) {
      if (statusText) statusText.textContent = t('camDenied');
      return false;
    }

    if (state.stream) {
      state.stream.getTracks().forEach((tr) => tr.stop());
      state.stream = null;
    }

    const videoConstraint = opts.deviceId
      ? { deviceId: { exact: opts.deviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
      : { facingMode: state.facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } };

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
      state.stream = stream;
      video.srcObject = stream;
      await video.play();
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings?.();
      if (settings?.deviceId) state.deviceId = settings.deviceId;
      placeholder?.classList.add('hidden');
      await refreshCameraList();
      updateGuideFrame();
      return true;
    } catch (err) {
      if (placeholder) placeholder.classList.remove('hidden');
      if (statusText) {
        statusText.textContent = err?.name === 'NotFoundError' ? t('camNotFound') : t('camDenied');
      }
      return false;
    }
  }

  function captureSingleFrame() {
    const video = $('cameraVideo');
    if (!state.stream || !video.videoWidth) return null;
    const cap = document.createElement('canvas');
    cap.width = video.videoWidth;
    cap.height = video.videoHeight;
    const ctx = cap.getContext('2d');
    if (state.mirrored) {
      ctx.translate(cap.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, cap.width, cap.height);
    triggerFlash();
    playShutterSound();
    return cap;
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function runCountdown(seconds) {
    const el = $('countdownOverlay');
    if (!el || seconds <= 0) return;
    el.classList.remove('hidden');
    for (let s = seconds; s >= 1; s--) {
      el.textContent = String(s);
      await sleep(1000);
    }
    el.classList.add('hidden');
  }

  async function shootToSlot(slotIdx) {
    if (!state.stream) {
      const ok = await startCamera({ deviceId: state.deviceId });
      if (!ok) return false;
      await sleep(300);
    }
    const sec = Number($('timerSelect')?.value || 3);
    await runCountdown(sec);
    const frame = captureSingleFrame();
    if (!frame) return false;
    state.shots[slotIdx] = frame;
    renderThumbs();
    await renderResult();
    return true;
  }

  async function startAutoShoot() {
    if (state.isShooting) return;
    const fmt = currentFormat();
    const total = fmt.slots.length;
    if (!state.stream) {
      const ok = await startCamera({ deviceId: state.deviceId });
      if (!ok) return;
      await sleep(350);
    }

    state.isShooting = true;
    updateShootButtons();

    // Nếu đã chụp đủ thì chụp lại từ đầu, ngược lại chụp tiếp các ô còn trống
    const hasEmpty = state.shots.some((s) => !s);
    if (!hasEmpty) {
      state.shots = new Array(total).fill(null);
      renderThumbs();
    }

    for (let i = 0; i < total; i++) {
      if (state.shots[i]) continue;
      const ok = await shootToSlot(i);
      if (!ok) break;
      if (i < total - 1) await sleep(450);
    }

    state.isShooting = false;
    updateShootButtons();
  }

  async function shootSingleNext() {
    if (state.isShooting) return;
    const total = currentFormat().slots.length;
    let target = state.shots.findIndex((s) => !s);
    if (target === -1) target = 0;
    state.isShooting = true;
    updateShootButtons();
    await shootToSlot(target);
    state.isShooting = false;
    updateShootButtons();
  }

  // Vẽ ảnh theo cơ chế object-fit: cover để không bị méo tỉ lệ
  function drawCover(ctx, source, dx, dy, dw, dh) {
    const sw = source.width;
    const sh = source.height;
    const srcRatio = sw / sh;
    const dstRatio = dw / dh;
    let sx = 0, sy = 0, cropW = sw, cropH = sh;
    if (srcRatio > dstRatio) {
      cropW = sh * dstRatio;
      sx = (sw - cropW) / 2;
    } else {
      cropH = sw / dstRatio;
      sy = (sh - cropH) / 2;
    }
    ctx.drawImage(source, sx, sy, cropW, cropH, dx, dy, dw, dh);
  }

  async function renderResult() {
    const canvas = $('resultCanvas');
    if (!canvas) return;
    const fmt = currentFormat();
    canvas.width = fmt.width;
    canvas.height = fmt.height;
    const ctx = canvas.getContext('2d');

    // Lớp 1: Nền trắng
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, fmt.width, fmt.height);

    // Lớp 2: Vẽ từng ảnh đã chụp vào đúng tọa độ slot
    const filterCss = FILTERS[state.filterKey] || 'none';
    fmt.slots.forEach((slot, idx) => {
      const shot = state.shots[idx];
      ctx.save();
      if (shot) {
        ctx.filter = filterCss;
        drawCover(ctx, shot, slot.x, slot.y, slot.w, slot.h);
      } else {
        ctx.fillStyle = '#E2F1F9';
        ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
        ctx.fillStyle = '#023047';
        ctx.font = 'bold 42px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${idx + 1}`, slot.x + slot.w / 2, slot.y + slot.h / 2);
      }
      ctx.restore();
    });

    // Lớp 3: Phủ lớp trang trí PNG trong suốt đè lên trên cùng
    const overlayImg = await getOverlayImage();
    if (overlayImg) {
      ctx.drawImage(overlayImg, 0, 0, fmt.width, fmt.height);
    }

    const hasAnyShot = state.shots.some(Boolean);
    $('downloadBtn').disabled = !hasAnyShot;
    $('printBtn').disabled = !hasAnyShot;
  }

  function renderThumbs() {
    const container = $('slotThumbs');
    const progress = $('shotProgress');
    if (!container) return;
    const total = currentFormat().slots.length;
    const filled = state.shots.filter(Boolean).length;
    if (progress) progress.textContent = `${filled} / ${total}`;

    container.style.gridTemplateColumns = `repeat(${total}, minmax(0, 1fr))`;
    container.innerHTML = '';

    for (let i = 0; i < total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pb-thumb-slot';
      btn.title = `${t('retakeLabel')} #${i + 1}`;
      const shot = state.shots[i];
      if (shot) {
        const img = document.createElement('img');
        img.src = shot.toDataURL('image/jpeg', 0.75);
        img.alt = `Shot ${i + 1}`;
        const badge = document.createElement('span');
        badge.className = 'pb-thumb-retake';
        badge.textContent = t('retakeLabel');
        btn.appendChild(img);
        btn.appendChild(badge);
      } else {
        const num = document.createElement('span');
        num.className = 'pb-thumb-num';
        num.textContent = `#${i + 1}`;
        btn.appendChild(num);
      }
      btn.addEventListener('click', async () => {
        if (state.isShooting) return;
        state.isShooting = true;
        updateShootButtons();
        await shootToSlot(i);
        state.isShooting = false;
        updateShootButtons();
      });
      container.appendChild(btn);
    }
  }

  function updateShootButtons() {
    const total = currentFormat().slots.length;
    const autoBtn = $('autoShootBtn');
    const autoLabel = $('autoShootLabel');
    const singleBtn = $('singleShootBtn');
    if (autoLabel) {
      autoLabel.textContent = state.isShooting ? t('shooting') : t('autoShoot', { n: total });
    }
    if (autoBtn) autoBtn.disabled = state.isShooting;
    if (singleBtn) singleBtn.disabled = state.isShooting;
  }

  function selectFormat(formatKey) {
    if (!FORMATS[formatKey] || state.isShooting) return;
    state.formatKey = formatKey;
    const fmt = currentFormat();
    state.shots = new Array(fmt.slots.length).fill(null);

    document.querySelectorAll('.pb-format-btn').forEach((btn) => {
      const active = btn.dataset.format === formatKey;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const note = $('formatDimNote');
    if (note) note.textContent = fmt.dimLabel;

    updateGuideFrame();
    updateShootButtons();
    renderThumbs();
    renderResult();
  }

  function applyI18n(lang) {
    state.lang = lang === 'en' ? 'en' : 'vi';
    const dict = I18N[state.lang];
    document.title = dict.pageTitle;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (dict[k] !== undefined) el.textContent = dict[k];
    });
    updateShootButtons();
    renderThumbs();
  }

  function bindEvents() {
    document.querySelectorAll('.pb-format-btn').forEach((btn) => {
      btn.addEventListener('click', () => selectFormat(btn.dataset.format));
    });

    document.querySelectorAll('.pb-filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.filterKey = chip.dataset.filter || 'none';
        document.querySelectorAll('.pb-filter-chip').forEach((c) => c.classList.toggle('is-active', c === chip));
        renderResult();
      });
    });

    $('startCamBtn')?.addEventListener('click', () => startCamera({ deviceId: state.deviceId }));

    $('cameraSelect')?.addEventListener('change', (e) => {
      state.deviceId = e.target.value;
      startCamera({ deviceId: state.deviceId });
    });

    $('flipCamBtn')?.addEventListener('click', () => {
      state.deviceId = '';
      state.facingMode = state.facingMode === 'user' ? 'environment' : 'user';
      startCamera();
    });

    $('mirrorBtn')?.addEventListener('click', () => {
      state.mirrored = !state.mirrored;
      $('mirrorBtn').classList.toggle('is-on', state.mirrored);
      $('cameraVideo')?.classList.toggle('is-mirrored', state.mirrored);
    });

    $('soundBtn')?.addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      $('soundBtn').classList.toggle('is-on', state.soundOn);
      const icon = $('soundBtn').querySelector('i');
      if (icon) icon.className = state.soundOn ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark';
    });

    $('autoShootBtn')?.addEventListener('click', startAutoShoot);
    $('singleShootBtn')?.addEventListener('click', shootSingleNext);

    $('resetBtn')?.addEventListener('click', () => {
      if (state.isShooting) return;
      state.shots = new Array(currentFormat().slots.length).fill(null);
      renderThumbs();
      renderResult();
    });

    $('customOverlayInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          state.customOverlayImg = await loadImage(ev.target.result);
          const badge = $('overlayStatusBadge');
          if (badge) {
            badge.textContent = t('badgeCustomFrame');
            badge.classList.add('is-custom');
          }
          $('clearOverlayBtn')?.classList.remove('hidden');
          renderResult();
        } catch (_) {
          // Ignore invalid image
        }
      };
      reader.readAsDataURL(file);
    });

    $('clearOverlayBtn')?.addEventListener('click', () => {
      state.customOverlayImg = null;
      $('customOverlayInput').value = '';
      const badge = $('overlayStatusBadge');
      if (badge) {
        badge.textContent = t('badgeDefaultFrame');
        badge.classList.remove('is-custom');
      }
      $('clearOverlayBtn')?.classList.add('hidden');
      renderResult();
    });

    $('downloadBtn')?.addEventListener('click', () => {
      const canvas = $('resultCanvas');
      if (!canvas) return;
      const link = document.createElement('a');
      const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      link.download = `ctec-photobooth-${state.formatKey}-${ts}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    });

    $('printBtn')?.addEventListener('click', () => window.print());
    window.addEventListener('resize', updateGuideFrame);
    window.addEventListener('ctec:langchange', (e) => applyI18n(e.detail?.lang || 'vi'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    applyI18n(state.lang);
    selectFormat('strip-2x6');
    refreshCameraList();
  });
})();
