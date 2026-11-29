/* ==========================================================================
   MyJepret — Mesin Kamera Live Photo (Android Motion Photo .JPG)
   Terpisah & Terkalibrasi untuk Chrome Android / Samsung Galaxy (One UI)
   ========================================================================== */

(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // 0. Fallback CSS Otomatis (Jika style.css belum dibuat, UI tetap 100% rapi)
  // --------------------------------------------------------------------------
  function ensureBaseStylesheet() {
    const hasCustomCss = Array.from(document.styleSheets).some((sheet) => {
      try {
        return sheet.href && sheet.href.includes('style.css') && sheet.cssRules.length > 0;
      } catch {
        return false;
      }
    });
    if (hasCustomCss) return;

    const style = document.createElement('style');
    style.id = 'myjepret-fallback-style';
    style.textContent = `
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
      html, body {
        width: 100%; height: 100%; background: #000; color: #fff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        overflow: hidden; user-select: none;
      }
      .hidden { display: none !important; }
      .retina-flash {
        position: fixed; inset: 0; background: #fff9eb; opacity: 0;
        pointer-events: none; z-index: 9999; transition: opacity 0.08s ease;
      }
      .retina-flash.active { opacity: 0.96; }
      .camera-shell {
        display: flex; flex-direction: column; justify-content: space-between;
        width: 100%; height: 100dvh; max-width: 520px; margin: 0 auto;
        padding: env(safe-area-inset-top, 12px) 14px env(safe-area-inset-bottom, 18px);
        background: #000;
      }
      .top-bar {
        display: flex; align-items: center; justify-content: space-between;
        padding: 8px 4px; z-index: 20;
      }
      .pill-btn {
        display: inline-flex; align-items: center; gap: 6px;
        background: rgba(255,255,255,0.12); color: #f4f4f5;
        border: 1px solid rgba(255,255,255,0.14); border-radius: 999px;
        padding: 7px 14px; font-size: 12px; font-weight: 600; letter-spacing: 0.4px;
        cursor: pointer; transition: all 0.18s ease;
      }
      .pill-btn.active {
        background: rgba(250, 204, 21, 0.2); color: #facc15;
        border-color: rgba(250, 204, 21, 0.55);
      }
      .live-dot {
        width: 7px; height: 7px; border-radius: 50%; background: currentColor;
      }
      .viewfinder-stage {
        position: relative; width: 100%; flex: 1; max-height: 70dvh;
        border-radius: 26px; overflow: hidden; background: #0b0b0d;
        border: 1px solid rgba(255,255,255,0.08);
        display: flex; align-items: center; justify-content: center;
      }
      .viewfinder-stage[data-ratio="1:1"] { aspect-ratio: 1 / 1; flex: initial; }
      .viewfinder-stage[data-ratio="3:4"] { aspect-ratio: 3 / 4; flex: initial; }
      .viewfinder-stage[data-ratio="9:16"] { aspect-ratio: 9 / 16; flex: 1; }
      #viewfinder {
        width: 100%; height: 100%; object-fit: cover; display: block; opacity: 1;
        transition: transform 0.22s ease;
      }
      #viewfinder.mirrored { transform: scaleX(-1); }
      .grid-overlay {
        position: absolute; inset: 0; pointer-events: none;
        background-image:
          linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px);
        background-size: 33.333% 33.333%;
      }
      .focus-ring {
        position: absolute; width: 68px; height: 68px; border: 1.8px solid #facc15;
        border-radius: 50%; pointer-events: none; opacity: 0;
        transform: translate(-50%, -50%) scale(1.25); transition: opacity 0.2s, transform 0.2s;
      }
      .focus-ring.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      .status-badges {
        position: absolute; top: 12px; left: 12px; right: 12px;
        display: flex; justify-content: space-between; pointer-events: none; z-index: 10;
      }
      .badge-chip {
        background: rgba(0,0,0,0.58); backdrop-filter: blur(8px);
        border: 1px solid rgba(255,255,255,0.14); border-radius: 999px;
        padding: 4px 10px; font-size: 11px; font-weight: 600; color: #e4e4e7;
      }
      .badge-chip.live-rec { color: #facc15; }
      .camera-fallback {
        position: absolute; inset: 0; background: rgba(10,10,12,0.92);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 14px; padding: 24px; text-align: center; z-index: 30;
      }
      .bottom-controls {
        display: flex; flex-direction: column; align-items: center; gap: 14px;
        padding-top: 10px; z-index: 20;
      }
      .lens-selector {
        display: inline-flex; align-items: center; gap: 6px;
        background: rgba(255,255,255,0.1); padding: 4px 6px; border-radius: 999px;
      }
      .lens-btn {
        min-width: 42px; height: 30px; border: none; border-radius: 999px;
        background: transparent; color: #d4d4d8; font-size: 12px; font-weight: 700;
        cursor: pointer; transition: all 0.16s ease;
      }
      .lens-btn.active { background: #facc15; color: #09090b; }
      .shutter-row {
        width: 100%; display: flex; align-items: center; justify-content: space-around;
        padding: 0 10px;
      }
      .thumb-btn {
        position: relative; width: 52px; height: 52px; border-radius: 14px;
        overflow: hidden; border: 2px solid rgba(255,255,255,0.28);
        background: #18181b; cursor: pointer;
      }
      .thumb-btn img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .thumb-live-tag {
        position: absolute; bottom: 2px; left: 50%; transform: translateX(-50%);
        background: rgba(0,0,0,0.72); color: #facc15; font-size: 8px;
        font-weight: 800; padding: 1px 5px; border-radius: 4px;
      }
      .shutter-btn {
        width: 76px; height: 76px; border-radius: 50%;
        border: 4px solid #fff; background: transparent; padding: 4px;
        cursor: pointer; transition: transform 0.12s ease;
      }
      .shutter-btn:active, .shutter-btn.capturing { transform: scale(0.91); }
      .shutter-inner {
        display: block; width: 100%; height: 100%; border-radius: 50%;
        background: #fff; transition: background 0.15s ease;
      }
      .shutter-btn.capturing .shutter-inner { background: #facc15; }
      .flip-btn {
        width: 50px; height: 50px; border-radius: 50%;
        border: 1px solid rgba(255,255,255,0.16); background: rgba(255,255,255,0.12);
        color: #fff; display: flex; align-items: center; justify-content: center;
        cursor: pointer;
      }
      .preview-modal {
        position: fixed; inset: 0; background: #050507; z-index: 100;
        display: flex; flex-direction: column; justify-content: space-between;
        padding: env(safe-area-inset-top, 14px) 16px env(safe-area-inset-bottom, 20px);
      }
      .preview-header {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
      }
      .preview-title {
        font-size: 13px; font-weight: 600; color: #e4e4e7;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .preview-media-box {
        position: relative; width: 100%; max-width: 480px; margin: 10px auto;
        flex: 1; border-radius: 22px; overflow: hidden; background: #111;
        display: flex; align-items: center; justify-content: center;
      }
      #previewStillImg, #previewLiveVideo {
        position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain;
      }
      #previewLiveVideo { opacity: 0; pointer-events: none; transition: opacity 0.14s ease; }
      #previewLiveVideo.playing { opacity: 1; }
      .preview-hint {
        position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%);
        background: rgba(0,0,0,0.68); color: #f4f4f5; font-size: 11px;
        padding: 5px 12px; border-radius: 999px; white-space: nowrap; z-index: 5;
      }
      .preview-meta {
        text-align: center; font-size: 11.5px; color: #a1a1aa; margin-bottom: 10px;
      }
      .preview-actions {
        display: flex; gap: 10px; max-width: 480px; width: 100%; margin: 0 auto;
      }
      .action-btn {
        flex: 1; height: 46px; border-radius: 14px; border: none;
        font-size: 14px; font-weight: 700; cursor: pointer;
      }
      .action-btn.primary { background: #facc15; color: #09090b; }
      .action-btn.secondary { background: #27272a; color: #fff; }
    `;
    document.head.appendChild(style);
  }

  // --------------------------------------------------------------------------
  // 1. Referensi Elemen DOM
  // --------------------------------------------------------------------------
  const dom = {
    retinaFlashOverlay: document.getElementById('retinaFlashOverlay'),
    btnFlash: document.getElementById('btnFlash'),
    flashLabel: document.getElementById('flashLabel'),
    btnLiveToggle: document.getElementById('btnLiveToggle'),
    btnRatio: document.getElementById('btnRatio'),
    ratioLabel: document.getElementById('ratioLabel'),
    viewfinderStage: document.getElementById('viewfinderStage'),
    viewfinder: document.getElementById('viewfinder'),
    focusRing: document.getElementById('focusRing'),
    lensStatusBadge: document.getElementById('lensStatusBadge'),
    recBufferBadge: document.getElementById('recBufferBadge'),
    cameraFallback: document.getElementById('cameraFallback'),
    fallbackMessage: document.getElementById('fallbackMessage'),
    btnRetryCamera: document.getElementById('btnRetryCamera'),
    btnLens06: document.getElementById('btnLens06'),
    btnLens10: document.getElementById('btnLens10'),
    btnLens20: document.getElementById('btnLens20'),
    btnLastPhoto: document.getElementById('btnLastPhoto'),
    lastThumbImg: document.getElementById('lastThumbImg'),
    btnShutter: document.getElementById('btnShutter'),
    btnFlipCamera: document.getElementById('btnFlipCamera'),
    previewModal: document.getElementById('previewModal'),
    btnClosePreview: document.getElementById('btnClosePreview'),
    previewFileName: document.getElementById('previewFileName'),
    previewLiveBadge: document.getElementById('previewLiveBadge'),
    previewMediaBox: document.getElementById('previewMediaBox'),
    previewStillImg: document.getElementById('previewStillImg'),
    previewLiveVideo: document.getElementById('previewLiveVideo'),
    previewHintText: document.getElementById('previewHintText'),
    previewMetaInfo: document.getElementById('previewMetaInfo'),
    btnPlayLivePreview: document.getElementById('btnPlayLivePreview'),
    btnDownloadJpg: document.getElementById('btnDownloadJpg'),
    bufferCanvas: document.getElementById('bufferCanvas'),
    lumaCanvas: document.getElementById('lumaCanvas')
  };

  // --------------------------------------------------------------------------
  // 2. State Aplikasi & Konfigurasi Kalibrasi
  // --------------------------------------------------------------------------
  const state = {
    stream: null,
    videoTrack: null,
    facingMode: 'environment', // 'environment' | 'user'
    activeLensMode: '1.0',     // '0.6' | '1.0' | '2.0'
    mainRearDeviceId: null,
    ultrawideDeviceId: null,
    supportsTorch: false,
    supportsZoom: false,
    zoomRange: { min: 1, max: 4 },

    flashMode: 'kedip',        // 'kedip' | 'on' | 'off'
    liveEnabled: true,
    aspectRatio: '3:4',        // '3:4' | '1:1' | '9:16'

    isCapturing: false,
    bufferTimer: null,
    ringBuffer: [],            // Menyimpan frame ringan { dataUrl, lumaScore, ts }
    maxBufferFrames: 60,       // 3.0 detik @ 20fps
    targetFps: 20,

    lastResult: null           // { blob, fileName, stillUrl, mp4Url, isMotion, metaText }
  };

  const bufferCtx = dom.bufferCanvas.getContext('2d', { alpha: false, willReadFrequently: false });
  const lumaCtx = dom.lumaCanvas.getContext('2d', { alpha: false, willReadFrequently: true });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // --------------------------------------------------------------------------
  // 3. Utilitas Dimensi Kelipatan 16 & Kanvas Mikro 32x32 Anti-Stutter
  // --------------------------------------------------------------------------
  function getAlignedCaptureSize(ratio) {
    // Kelipatan 16 wajib untuk encoder H.264 Android / Samsung Gallery
    if (ratio === '1:1') return { width: 720, height: 720 };
    if (ratio === '9:16') return { width: 576, height: 1024 };
    return { width: 720, height: 960 }; // Default 3:4
  }

  function computeMicroLumaScore(sourceCanvas) {
    // Membaca 32x32 px (<0.1ms) agar tidak pernah membuat stutter atau blank hitam
    lumaCtx.drawImage(sourceCanvas, 0, 0, 32, 32);
    const data = lumaCtx.getImageData(0, 0, 32, 32).data;
    let totalLuma = 0;
    let highlightBoost = 0;

    for (let i = 0; i < data.length; i += 4) {
      const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      totalLuma += y;
      // Beri bobot ekstra pada kilatan lampu LED / pantulan flash terang (>215)
      if (y > 215) highlightBoost += (y - 215) * 2.5;
    }
    return totalLuma / 1024 + highlightBoost / 256;
  }

  function drawCroppedVideoFrame(targetCanvas, targetCtx) {
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) return false;

    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    const vw = vid.videoWidth;
    const vh = vid.videoHeight;

    const targetAspect = tw / th;
    const videoAspect = vw / vh;

    let sx = 0, sy = 0, sw = vw, sh = vh;
    if (videoAspect > targetAspect) {
      sw = Math.round(vh * targetAspect);
      sx = Math.round((vw - sw) / 2);
    } else {
      sh = Math.round(vw / targetAspect);
      sy = Math.round((vh - sh) / 2);
    }

    targetCtx.save();
    if (state.facingMode === 'user') {
      targetCtx.translate(tw, 0);
      targetCtx.scale(-1, 1);
    }
    targetCtx.drawImage(vid, sx, sy, sw, sh, 0, 0, tw, th);
    targetCtx.restore();
    return true;
  }

  // --------------------------------------------------------------------------
  // 4. Ring-Buffer 20fps Kontinu Tanpa Henti
  // --------------------------------------------------------------------------
  function startRingBuffer() {
    stopRingBuffer();
    const size = getAlignedCaptureSize(state.aspectRatio);
    dom.bufferCanvas.width = size.width;
    dom.bufferCanvas.height = size.height;

    const intervalMs = Math.round(1000 / state.targetFps);
    state.bufferTimer = setInterval(() => {
      if (!state.liveEnabled) return;
      const ok = drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx);
      if (!ok) return;

      const lumaScore = computeMicroLumaScore(dom.bufferCanvas);
      const dataUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.82);

      state.ringBuffer.push({
        dataUrl,
        lumaScore,
        ts: performance.now()
      });

      if (state.ringBuffer.length > state.maxBufferFrames) {
        state.ringBuffer.shift();
      }
    }, intervalMs);
  }

  function stopRingBuffer() {
    if (state.bufferTimer) {
      clearInterval(state.bufferTimer);
      state.bufferTimer = null;
    }
  }

  // --------------------------------------------------------------------------
  // 5. Inisialisasi Kamera Instan (Anti-Blank Hitam) & Deteksi Lensa 1x / 0.6x
  // --------------------------------------------------------------------------
  function stopCurrentStream() {
    if (state.stream) {
      state.stream.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      state.stream = null;
      state.videoTrack = null;
    }
  }

  async function detectRearLensesInBackground() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      if (videoInputs.length <= 1) return;

      const rearDevices = videoInputs.filter((d) => {
        const lbl = (d.label || '').toLowerCase();
        return !lbl.includes('front') && !lbl.includes('depan') && !lbl.includes('user');
      });

      if (rearDevices.length === 0) return;

      // Pada Android Chrome (Samsung Galaxy A36 5G):
      // camera2 0 biasanya lensa utama 1x (memiliki torch), camera2 2 sering ultrawide 0.6x
      let mainCand = rearDevices.find((d) => /camera2\s*0|back\s*0|main|wide/i.test(d.label) && !/ultra/i.test(d.label));
      let ultraCand = rearDevices.find((d) => /camera2\s*2|ultra|0\.6|0\.5/i.test(d.label));

      if (!mainCand) mainCand = rearDevices[0];
      if (!ultraCand && rearDevices.length > 1) {
        ultraCand = rearDevices.find((d) => d.deviceId !== mainCand.deviceId) || null;
      }

      state.mainRearDeviceId = mainCand ? mainCand.deviceId : null;
      state.ultrawideDeviceId = ultraCand ? ultraCand.deviceId : null;

      // Jika saat startup Android memilih lensa ultrawide (tanpa torch) padahal user di mode 1x,
      // otomatis pindah ke modul kamera utama 1x yang memiliki LED flash!
      if (
        state.facingMode === 'environment' &&
        state.activeLensMode === '1.0' &&
        !state.supportsTorch &&
        state.mainRearDeviceId &&
        state.videoTrack &&
        state.videoTrack.getSettings().deviceId !== state.mainRearDeviceId
      ) {
        await startCamera({ deviceId: state.mainRearDeviceId, lensMode: '1.0' });
      }
    } catch {
      // Abaikan jika browser membatasi label device
    }
  }

  async function startCamera({ deviceId = null, lensMode = null } = {}) {
    if (lensMode) state.activeLensMode = lensMode;
    dom.cameraFallback.classList.add('hidden');
    stopCurrentStream();

    const baseVideoConstraints = {
      width: { ideal: 1280 },
      height: { ideal: 960 }
    };

    if (deviceId) {
      baseVideoConstraints.deviceId = { exact: deviceId };
    } else {
      baseVideoConstraints.facingMode = { ideal: state.facingMode };
    }

    let stream = null;
    try {
      // Timeout pengaman 1.6 detik agar tidak pernah macet layar hitam
      stream = await Promise.race([
        navigator.mediaDevices.getUserMedia({ video: baseVideoConstraints, audio: false }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('CameraTimeout')), 1600))
      ]);
    } catch {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: state.facingMode === 'user' ? { facingMode: 'user' } : true,
          audio: false
        });
      } catch (err) {
        dom.fallbackMessage.textContent = 'Kamera belum diizinkan atau sedang dipakai aplikasi lain.';
        dom.cameraFallback.classList.remove('hidden');
        return false;
      }
    }

    state.stream = stream;
    state.videoTrack = stream.getVideoTracks()[0] || null;
    dom.viewfinder.srcObject = stream;
    dom.viewfinder.classList.toggle('mirrored', state.facingMode === 'user');

    try {
      await dom.viewfinder.play();
    } catch {}

    // Baca kemampuan torch & zoom hardware
    state.supportsTorch = false;
    state.supportsZoom = false;
    if (state.videoTrack && typeof state.videoTrack.getCapabilities === 'function') {
      const caps = state.videoTrack.getCapabilities();
      state.supportsTorch = Boolean(caps.torch);
      if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
        state.supportsZoom = true;
        state.zoomRange = { min: caps.zoom.min, max: caps.zoom.max };
      }
    }

    // Terapkan zoom hardware jika diminta (misal 2x atau 0.6x pada multi-camera HAL)
    await applyLensZoomHardware(state.activeLensMode);
    updateLensBadgeUI();

    // Mulai ring-buffer 20fps
    state.ringBuffer = [];
    startRingBuffer();

    // Deteksi pemetaan lensa di latar belakang setelah video tampil
    if (state.facingMode === 'environment' && !state.mainRearDeviceId) {
      setTimeout(detectRearLensesInBackground, 350);
    }

    return true;
  }

  async function applyLensZoomHardware(mode) {
    if (!state.videoTrack) return;
    const targetZoom = parseFloat(mode);

    if (state.supportsZoom) {
      const clamped = Math.max(state.zoomRange.min, Math.min(state.zoomRange.max, targetZoom));
      try {
        await state.videoTrack.applyConstraints({ advanced: [{ zoom: clamped }] });
        dom.viewfinder.style.transform = state.facingMode === 'user' ? 'scaleX(-1)' : 'scale(1)';
        return;
      } catch {}
    }

    // Fallback zoom digital halus jika lensa fisik terpisah atau zoom constraint tidak didukung
    if (mode === '2.0') {
      dom.viewfinder.style.transform = state.facingMode === 'user' ? 'scaleX(-1) scale(1.85)' : 'scale(1.85)';
    } else {
      dom.viewfinder.style.transform = state.facingMode === 'user' ? 'scaleX(-1)' : 'scale(1)';
    }
  }

  function updateLensBadgeUI() {
    [dom.btnLens06, dom.btnLens10, dom.btnLens20].forEach((btn) => btn.classList.remove('active'));
    if (state.activeLensMode === '0.6') dom.btnLens06.classList.add('active');
    else if (state.activeLensMode === '2.0') dom.btnLens20.classList.add('active');
    else dom.btnLens10.classList.add('active');

    if (state.facingMode === 'user') {
      dom.lensStatusBadge.textContent = 'Depan • Retina Flash';
      return;
    }

    if (state.activeLensMode === '0.6') {
      dom.lensStatusBadge.textContent = '0.6x Ultrawide';
    } else if (state.activeLensMode === '2.0') {
      dom.lensStatusBadge.textContent = state.supportsTorch ? '2x • LED Siap' : '2x Digital';
    } else {
      dom.lensStatusBadge.textContent = state.supportsTorch ? '1x Utama • LED Siap' : '1x Utama';
    }
  }

  // --------------------------------------------------------------------------
  // 6. Kontrol Torch LED & Ritme Flash Kedip 2-Tahap ala iPhone
  // --------------------------------------------------------------------------
  async function setTorch(enabled) {
    if (state.facingMode === 'user') {
      dom.retinaFlashOverlay.classList.toggle('active', enabled);
      return;
    }
    if (!state.videoTrack || !state.supportsTorch) return;
    try {
      await state.videoTrack.applyConstraints({
        advanced: [{ torch: Boolean(enabled) }]
      });
    } catch {}
  }

  async function runFlashAndCaptureSequence() {
    const captureStartTs = performance.now();
    let bestPeakFrame = null;

    if (state.flashMode === 'off') {
      // Ambil frame langsung saat ini
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx);
      bestPeakFrame = {
        dataUrl: dom.bufferCanvas.toDataURL('image/jpeg', 0.94),
        lumaScore: computeMicroLumaScore(dom.bufferCanvas),
        ts: performance.now()
      };
      if (state.liveEnabled) await sleep(350); // Tangkap sedikit gerakan setelah jepret
      return bestPeakFrame;
    }

    if (state.flashMode === 'on') {
      await setTorch(true);
      await sleep(280);
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx);
      bestPeakFrame = {
        dataUrl: dom.bufferCanvas.toDataURL('image/jpeg', 0.94),
        lumaScore: computeMicroLumaScore(dom.bufferCanvas),
        ts: performance.now()
      };
      await sleep(160);
      await setTorch(false);
      return bestPeakFrame;
    }

    // MODE 'kedip' (iPhone True Tone 2-Stage Flash):
    // Tahap 1: Pre-flash metering singkat (150ms)
    await setTorch(true);
    await sleep(150);
    await setTorch(false);

    // Tahap 2: Jeda gelap natural (380ms) agar subjek/gerakan terekam alami sebelum kilatan utama
    await sleep(380);

    // Tahap 3: Main Flash menyala terang (440ms) + pemindaian puncak cahaya real-time
    await setTorch(true);
    const mainFlashStartTs = performance.now();

    // Pindai 5 titik sampel selama puncak LED menyala (t+160ms s/d t+410ms)
    await sleep(160);
    const candidates = [];

    for (let i = 0; i < 5; i++) {
      if (drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx)) {
        const score = computeMicroLumaScore(dom.bufferCanvas);
        const dataUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.93);
        candidates.push({ dataUrl, lumaScore: score, ts: performance.now() });
      }
      if (i < 4) await sleep(60);
    }

    // Padamkan LED tepat setelah puncak cahaya tertangkap
    await setTorch(false);

    // Bandingkan juga dengan 10 frame terakhir di ring-buffer yang berada di jendela main flash
    const recentFlashBuffer = state.ringBuffer.filter((f) => f.ts >= mainFlashStartTs + 120);
    const allCandidates = [...candidates, ...recentFlashBuffer];

    if (allCandidates.length > 0) {
      allCandidates.sort((a, b) => b.lumaScore - a.lumaScore);
      bestPeakFrame = allCandidates[0];
    } else {
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx);
      bestPeakFrame = {
        dataUrl: dom.bufferCanvas.toDataURL('image/jpeg', 0.93),
        lumaScore: computeMicroLumaScore(dom.bufferCanvas),
        ts: performance.now()
      };
    }

    // Tahan 120ms setelah flash padam agar klip Live memiliki penutup yang alami
    if (state.liveEnabled && performance.now() - captureStartTs < 1200) {
      await sleep(120);
    }

    return bestPeakFrame;
  }

  // --------------------------------------------------------------------------
  // 7. Encoder H.264 MP4 & Pengemas Biner Android Motion Photo (.JPG)
  // --------------------------------------------------------------------------
  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const binStr = atob(base64);
    const len = binStr.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes;
  }

  function loadImageFromDataUrl(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = dataUrl;
    });
  }

  async function encodeFramesToMp4(frames, width, height, fps) {
    if (!window.Mp4Muxer || typeof VideoEncoder === 'undefined') {
      return null;
    }

    const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: {
        codec: 'avc',
        width,
        height
      },
      fastStart: 'in-memory'
    });

    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => console.warn('VideoEncoder warning:', err)
    });

    encoder.configure({
      codec: 'avc1.42E01F',
      width,
      height,
      bitrate: 3_200_000,
      framerate: fps
    });

    const workCanvas = document.createElement('canvas');
    workCanvas.width = width;
    workCanvas.height = height;
    const workCtx = workCanvas.getContext('2d', { alpha: false });

    const frameDurationUs = Math.round(1_000_000 / fps);

    for (let i = 0; i < frames.length; i++) {
      const img = await loadImageFromDataUrl(frames[i].dataUrl);
      workCtx.drawImage(img, 0, 0, width, height);

      const timestampUs = i * frameDurationUs;
      const vf = new VideoFrame(workCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs
      });

      // Keyframe wajib di indeks 0 dan setiap 15 frame
      encoder.encode(vf, { keyFrame: i === 0 || i % 15 === 0 });
      vf.close();
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();

    const mp4Bytes = new Uint8Array(target.buffer);
    // Validasi signature box 'ftyp' pada byte 4..7
    if (
      mp4Bytes.byteLength < 2048 ||
      mp4Bytes[4] !== 0x66 ||
      mp4Bytes[5] !== 0x74 ||
      mp4Bytes[6] !== 0x79 ||
      mp4Bytes[7] !== 0x70
    ) {
      return null;
    }
    return mp4Bytes;
  }

  function buildAndroidMotionPhotoJpg(stillJpegBytes, mp4Bytes, presentationTimestampUs) {
    // 1. Pastikan JPEG diawali SOI (0xFF 0xD8) dan diakhiri EOI (0xFF 0xD9)
    if (stillJpegBytes[0] !== 0xff || stillJpegBytes[1] !== 0xd8) {
      return new Blob([stillJpegBytes], { type: 'image/jpeg' });
    }

    let eoiPos = stillJpegBytes.length;
    for (let i = stillJpegBytes.length - 2; i >= 2; i--) {
      if (stillJpegBytes[i] === 0xff && stillJpegBytes[i + 1] === 0xd9) {
        eoiPos = i + 2;
        break;
      }
    }
    const cleanJpeg = stillJpegBytes.subarray(0, eoiPos);
    const mp4Length = mp4Bytes.byteLength;

    // 2. Susun paket XMP standar Google Motion Photo + Samsung Gallery Container:Directory
    const xmpNamespace = 'http://ns.adobe.com/xap/1.0/\0';
    const xmpXml =
      `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>` +
      `<x:xmpmeta xmlns:x="adobe:ns:meta/">` +
      `<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
      `<rdf:Description rdf:about="" ` +
      `xmlns:GCamera="http://ns.google.com/photos/1.0/camera/" ` +
      `xmlns:Container="http://ns.google.com/photos/1.0/container/" ` +
      `xmlns:Item="http://ns.google.com/photos/1.0/container/item/" ` +
      `GCamera:MotionPhoto="1" ` +
      `GCamera:MotionPhotoVersion="1" ` +
      `GCamera:MotionPhotoPresentationTimestampUs="${presentationTimestampUs}" ` +
      `GCamera:MicroVideo="1" ` +
      `GCamera:MicroVideoVersion="1" ` +
      `GCamera:MicroVideoOffset="${mp4Length}" ` +
      `GCamera:MicroVideoPresentationTimestampUs="${presentationTimestampUs}">` +
      `<Container:Directory>` +
      `<rdf:Seq>` +
      `<rdf:li rdf:parseType="Resource">` +
      `<Container:Item Item:Mime="image/jpeg" Item:Semantic="Primary" Item:Length="0" Item:Padding="0"/>` +
      `</rdf:li>` +
      `<rdf:li rdf:parseType="Resource">` +
      `<Container:Item Item:Mime="video/mp4" Item:Semantic="MotionPhoto" Item:Length="${mp4Length}" Item:Padding="0"/>` +
      `</rdf:li>` +
      `</rdf:Seq>` +
      `</Container:Directory>` +
      `</rdf:Description>` +
      `</rdf:RDF>` +
      `</x:xmpmeta>` +
      `<?xpacket end="w"?>`;

    const encoder = new TextEncoder();
    const nsBytes = encoder.encode(xmpNamespace);
    const xmlBytes = encoder.encode(xmpXml);
    const app1PayloadLen = 2 + nsBytes.length + xmlBytes.length;

    const app1Segment = new Uint8Array(2 + app1PayloadLen);
    app1Segment[0] = 0xff;
    app1Segment[1] = 0xe1; // Marker APP1
    app1Segment[2] = (app1PayloadLen >> 8) & 0xff;
    app1Segment[3] = app1PayloadLen & 0xff;
    app1Segment.set(nsBytes, 4);
    app1Segment.set(xmlBytes, 4 + nsBytes.length);

    // 3. Gabungkan tepat: [SOI 2B] + [APP1 XMP] + [Sisa JPEG s/d EOI] + [MP4 Utuh]
    // Tanpa trailer tambahan di belakang MP4 sehingga EOF - mp4Length = awal box 'ftyp'
    const jpegBodyAfterSoi = cleanJpeg.subarray(2);
    const totalSize = 2 + app1Segment.length + jpegBodyAfterSoi.length + mp4Length;
    const output = new Uint8Array(totalSize);

    let offset = 0;
    output[0] = 0xff;
    output[1] = 0xd8;
    offset += 2;

    output.set(app1Segment, offset);
    offset += app1Segment.length;

    output.set(jpegBodyAfterSoi, offset);
    offset += jpegBodyAfterSoi.length;

    output.set(mp4Bytes, offset);

    return new Blob([output], { type: 'image/jpeg' });
  }

  // --------------------------------------------------------------------------
  // 8. Proses Jepret Utama & Penggabungan Klip Live Photo
  // --------------------------------------------------------------------------
  function generateFileName() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp =
      `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_` +
      `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    return `MyJepret_${stamp}.jpg`;
  }

  async function handleCapture() {
    if (state.isCapturing) return;
    state.isCapturing = true;
    dom.btnShutter.classList.add('capturing');
    dom.recBufferBadge.textContent = '● MEMPROSES...';

    try {
      // Jalankan ritme kedipan flash & dapatkan frame puncak cahaya paling terang
      const peakFrame = await runFlashAndCaptureSequence();
      if (!peakFrame) return;

      const size = getAlignedCaptureSize(state.aspectRatio);
      const stillJpegBytes = dataUrlToUint8Array(peakFrame.dataUrl);
      const fileName = generateFileName();

      let finalBlob = new Blob([stillJpegBytes], { type: 'image/jpeg' });
      let mp4Url = null;
      let isMotion = false;
      let metaText = `MyJepret • Foto Standar (${size.width}×${size.height})`;

      if (state.liveEnabled && state.ringBuffer.length >= 8) {
        // Ambil maksimal 46 frame terakhir (~2.3 detik) lalu akhiri dengan 3 frame puncak flash
        // agar foto utama dan akhir video berhenti tepat saat lampu flash menyala terang!
        const baseClips = state.ringBuffer.slice(-46);
        const timelineFrames = [...baseClips, peakFrame, peakFrame, peakFrame];

        const mp4Bytes = await encodeFramesToMp4(
          timelineFrames,
          size.width,
          size.height,
          state.targetFps
        );

        if (mp4Bytes) {
          const frameDurationUs = Math.round(1_000_000 / state.targetFps);
          const keyFrameIndex = timelineFrames.length - 2;
          const presentationTimestampUs = keyFrameIndex * frameDurationUs;

          finalBlob = buildAndroidMotionPhotoJpg(
            stillJpegBytes,
            mp4Bytes,
            presentationTimestampUs
          );

          mp4Url = URL.createObjectURL(new Blob([mp4Bytes], { type: 'video/mp4' }));
          isMotion = true;
          const totalKb = (finalBlob.size / 1024).toFixed(1);
          const durSec = (timelineFrames.length / state.targetFps).toFixed(1);
          metaText = `Android Motion Photo (.JPG) • ${totalKb} KB • ${durSec}s (${size.width}×${size.height})`;
        }
      }

      // Bersihkan URL objek lama jika ada
      if (state.lastResult) {
        if (state.lastResult.stillUrl) URL.revokeObjectURL(state.lastResult.stillUrl);
        if (state.lastResult.mp4Url) URL.revokeObjectURL(state.lastResult.mp4Url);
      }

      const stillUrl = URL.createObjectURL(finalBlob);
      state.lastResult = {
        blob: finalBlob,
        fileName,
        stillUrl,
        mp4Url,
        isMotion,
        metaText
      };

      // Perbarui thumbnail bawah & langsung buka pratinjau hasil
      dom.lastThumbImg.src = stillUrl;
      openPreviewModal(state.lastResult);
    } finally {
      await setTorch(false);
      state.isCapturing = false;
      dom.btnShutter.classList.remove('capturing');
      dom.recBufferBadge.textContent = state.liveEnabled ? '● LIVE SIAP' : '○ LIVE MATI';
    }
  }

  // --------------------------------------------------------------------------
  // 9. Modal Pratinjau & Pemutaran Live Photo
  // --------------------------------------------------------------------------
  function openPreviewModal(result) {
    if (!result) return;
    dom.previewFileName.textContent = result.fileName;
    dom.previewStillImg.src = result.stillUrl;
    dom.previewMetaInfo.textContent = result.metaText;

    if (result.isMotion && result.mp4Url) {
      dom.previewLiveBadge.classList.remove('hidden');
      dom.btnPlayLivePreview.classList.remove('hidden');
      dom.previewHintText.classList.remove('hidden');
      dom.previewLiveVideo.src = result.mp4Url;
      dom.previewLiveVideo.classList.remove('playing');
    } else {
      dom.previewLiveBadge.classList.add('hidden');
      dom.btnPlayLivePreview.classList.add('hidden');
      dom.previewHintText.classList.add('hidden');
      dom.previewLiveVideo.removeAttribute('src');
      dom.previewLiveVideo.classList.remove('playing');
    }

    dom.previewModal.classList.remove('hidden');

    // Otomatis putar sekilas 1x saat hasil muncul lalu berhenti di foto puncak flash
    if (result.isMotion && result.mp4Url) {
      playLiveClipOnce();
    }
  }

  function playLiveClipOnce() {
    const vid = dom.previewLiveVideo;
    if (!vid.src) return;
    vid.loop = false;
    vid.currentTime = 0;
    vid.classList.add('playing');
    vid.play().catch(() => {});

    vid.onended = () => {
      // Kembali tampilkan foto diam puncak flash setelah klip selesai
      vid.classList.remove('playing');
    };
  }

  function downloadLastPhoto() {
    if (!state.lastResult) return;
    const a = document.createElement('a');
    a.href = state.lastResult.stillUrl;
    a.download = state.lastResult.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // --------------------------------------------------------------------------
  // 10. Event Listeners UI
  // --------------------------------------------------------------------------
  function bindEvents() {
    // Mode Flash: KEDIP -> ON -> OFF
    dom.btnFlash.addEventListener('click', () => {
      const order = ['kedip', 'on', 'off'];
      const next = order[(order.indexOf(state.flashMode) + 1) % order.length];
      state.flashMode = next;
      dom.btnFlash.dataset.mode = next;
      dom.flashLabel.textContent = next.toUpperCase();
      dom.btnFlash.classList.toggle('active', next !== 'off');
    });

    // Toggle Live Photo
    dom.btnLiveToggle.addEventListener('click', () => {
      state.liveEnabled = !state.liveEnabled;
      dom.btnLiveToggle.classList.toggle('active', state.liveEnabled);
      dom.recBufferBadge.textContent = state.liveEnabled ? '● LIVE SIAP' : '○ LIVE MATI';
      if (state.liveEnabled) startRingBuffer();
      else stopRingBuffer();
    });

    // Toggle Rasio Aspek: 3:4 -> 1:1 -> 9:16
    dom.btnRatio.addEventListener('click', () => {
      const ratios = ['3:4', '1:1', '9:16'];
      const next = ratios[(ratios.indexOf(state.aspectRatio) + 1) % ratios.length];
      state.aspectRatio = next;
      dom.btnRatio.dataset.ratio = next;
      dom.ratioLabel.textContent = next;
      dom.viewfinderStage.dataset.ratio = next;
      state.ringBuffer = [];
      if (state.liveEnabled) startRingBuffer();
    });

    // Pilihan Lensa 0.6x / 1x / 2x
    dom.btnLens06.addEventListener('click', async () => {
      if (state.facingMode !== 'environment') return;
      if (state.ultrawideDeviceId) {
        await startCamera({ deviceId: state.ultrawideDeviceId, lensMode: '0.6' });
      } else {
        state.activeLensMode = '0.6';
        await applyLensZoomHardware('0.6');
        updateLensBadgeUI();
      }
    });

    dom.btnLens10.addEventListener('click', async () => {
      if (state.facingMode !== 'environment') return;
      if (state.mainRearDeviceId) {
        await startCamera({ deviceId: state.mainRearDeviceId, lensMode: '1.0' });
      } else {
        state.activeLensMode = '1.0';
        await applyLensZoomHardware('1.0');
        updateLensBadgeUI();
      }
    });

    dom.btnLens20.addEventListener('click', async () => {
      if (state.facingMode !== 'environment') return;
      // Pastikan berada di lensa utama 1x terlebih dahulu lalu terapkan zoom 2x
      if (
        state.mainRearDeviceId &&
        state.videoTrack &&
        state.videoTrack.getSettings().deviceId !== state.mainRearDeviceId
      ) {
        await startCamera({ deviceId: state.mainRearDeviceId, lensMode: '2.0' });
      } else {
        state.activeLensMode = '2.0';
        await applyLensZoomHardware('2.0');
        updateLensBadgeUI();
      }
    });

    // Putar Kamera Depan / Belakang
    dom.btnFlipCamera.addEventListener('click', async () => {
      state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
      state.activeLensMode = '1.0';
      await startCamera({
        deviceId: state.facingMode === 'environment' ? state.mainRearDeviceId : null,
        lensMode: '1.0'
      });
    });

    // Ketuk Viewfinder untuk Fokus
    dom.viewfinderStage.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const rect = dom.viewfinderStage.getBoundingClientRect();
      dom.focusRing.style.left = `${e.clientX - rect.left}px`;
      dom.focusRing.style.top = `${e.clientY - rect.top}px`;
      dom.focusRing.classList.add('show');
      setTimeout(() => dom.focusRing.classList.remove('show'), 750);
    });

    // Tombol Jepret Utama
    dom.btnShutter.addEventListener('click', handleCapture);

    // Retry Kamera
    dom.btnRetryCamera.addEventListener('click', () => startCamera());

    // Buka Pratinjau Terakhir
    dom.btnLastPhoto.addEventListener('click', () => {
      if (state.lastResult) openPreviewModal(state.lastResult);
    });

    // Kontrol Modal Pratinjau
    dom.btnClosePreview.addEventListener('click', () => {
      dom.previewLiveVideo.pause();
      dom.previewModal.classList.add('hidden');
    });

    dom.btnPlayLivePreview.addEventListener('click', playLiveClipOnce);

    // Tekan & Tahan Foto pada Modal untuk Memutar Live Photo ala iOS
    dom.previewMediaBox.addEventListener('pointerdown', () => {
      if (!state.lastResult || !state.lastResult.isMotion) return;
      const vid = dom.previewLiveVideo;
      vid.loop = true;
      vid.currentTime = 0;
      vid.classList.add('playing');
      vid.play().catch(() => {});
    });

    const stopHoldPlayback = () => {
      const vid = dom.previewLiveVideo;
      if (!vid.loop) return;
      vid.pause();
      vid.loop = false;
      vid.classList.remove('playing');
    };
    dom.previewMediaBox.addEventListener('pointerup', stopHoldPlayback);
    dom.previewMediaBox.addEventListener('pointerleave', stopHoldPlayback);

    dom.btnDownloadJpg.addEventListener('click', downloadLastPhoto);

    // Kelola visibilitas tab agar hemat baterai & tidak mengunci kamera
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopRingBuffer();
        setTorch(false);
      } else if (!state.stream || state.stream.getVideoTracks()[0]?.readyState !== 'live') {
        startCamera();
      } else if (state.liveEnabled) {
        startRingBuffer();
      }
    });
  }

  // --------------------------------------------------------------------------
  // 11. Bootstrapping Aplikasi
  // --------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    ensureBaseStylesheet();
    dom.btnFlash.classList.add('active');
    bindEvents();
    startCamera();
  });
})();
