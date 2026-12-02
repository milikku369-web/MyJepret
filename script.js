/* ==========================================================================
   MyJepret — Mesin Kamera iPhone UI + Smart Optical & AI Portrait Lighting + 7 Filter + Auto-Save Config
   ========================================================================== */

(() => {
  'use strict';

  const LENS_PROFILE_KEY = 'myjepret_lens_profile_v3';
  const LS_GALLERY_KEY = 'myjepret_local_gallery_v1';
  const SETTINGS_KEY = 'myjepret_camera_settings_v1';
  const DB_NAME = 'MyJepretGalleryDB_v3';
  const DB_VERSION = 1;
  const STORE_NAME = 'mediaBlobs';

  const MEDIAPIPE_WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
  const SELFIE_SEGMENTER_MODEL_URL =
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

  const PORTRAIT_LIGHTING_MODES = [
    { id: 'natural', label: 'CAHAYA ALAMI' },
    { id: 'studio', label: 'CAHAYA STUDIO' },
    { id: 'contour', label: 'CAHAYA KONTUR' },
    { id: 'stage', label: 'CAHAYA PANGGUNG' },
    { id: 'stage-mono', label: 'PANGGUNG MONO' },
    { id: 'highkey-mono', label: 'CAHAYA HIGH-KEY MONO' }
  ];

  const COLOR_FILTERS = {
    none: { label: 'Asli', css: '' },
    vivid: { label: 'Vivid', css: 'saturate(1.38) contrast(1.08) brightness(1.03)' },
    dramatic: { label: 'Dramatis', css: 'contrast(1.32) saturate(0.84) brightness(0.95)' },
    warm: { label: 'Hangat', css: 'sepia(0.24) saturate(1.22) brightness(1.04) contrast(1.03)' },
    cool: { label: 'Sejuk', css: 'hue-rotate(12deg) saturate(1.12) brightness(1.02) contrast(1.05)' },
    mono: { label: 'Mono', css: 'grayscale(1) contrast(1.12) brightness(1.02)' },
    noir: { label: 'Noir', css: 'grayscale(1) contrast(1.42) brightness(0.90)' }
  };

  const VALID_FLASH_MODES = ['off', 'auto', 'on'];
  const VALID_RATIOS = ['3:4', '1:1', '9:16'];
  const VALID_TIMERS = [0, 2, 5, 10];
  const VALID_CAMERA_MODES = ['portrait', 'photo', 'video'];

  const FLASH_ICONS = {
    off: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none">
      <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="currentColor"/>
      <line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`,
    auto: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none">
      <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="currentColor"/>
      <text x="16.2" y="21" fill="currentColor" font-size="8.5" font-weight="800" font-family="system-ui, sans-serif">A</text>
    </svg>`,
    on: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none">
      <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="currentColor"/>
    </svg>`
  };

  const TIMER_ICON_OFF = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none">
    <circle cx="12" cy="13" r="7.5" stroke="currentColor" stroke-width="1.9"/>
    <path d="M9.5 3.2H14.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M12 3.2V5.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    <path d="M12 13L15.2 9.8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`;

  const dom = {
    retinaFlashOverlay: document.getElementById('retinaFlashOverlay'),
    cameraShell: document.getElementById('cameraShell'),
    btnFlash: document.getElementById('btnFlash'),
    flashPickerTray: document.getElementById('flashPickerTray'),
    flashOptBtns: Array.from(document.querySelectorAll('.flash-opt-btn')),
    btnFilter: document.getElementById('btnFilter'),
    filterPickerTray: document.getElementById('filterPickerTray'),
    filterOptBtns: Array.from(document.querySelectorAll('.filter-opt-btn')),
    videoTimerPill: document.getElementById('videoTimerPill'),
    videoTimerText: document.getElementById('videoTimerText'),
    btnPortraitAperture: document.getElementById('btnPortraitAperture'),
    apertureLabel: document.getElementById('apertureLabel'),
    btnTimer: document.getElementById('btnTimer'),
    timerPickerTray: document.getElementById('timerPickerTray'),
    timerOptBtns: Array.from(document.querySelectorAll('.timer-opt-btn')),
    btnRatio: document.getElementById('btnRatio'),
    ratioLabel: document.getElementById('ratioLabel'),
    btnLiveToggle: document.getElementById('btnLiveToggle'),
    btnSettings: document.getElementById('btnSettings'),

    viewfinderStage: document.getElementById('viewfinderStage'),
    viewfinder: document.getElementById('viewfinder'),
    portraitPreviewCanvas: document.getElementById('portraitPreviewCanvas'),
    lensTransitionCanvas: document.getElementById('lensTransitionCanvas'),
    modeBlurOverlay: document.getElementById('modeBlurOverlay'),
    cameraGridOverlay: document.getElementById('cameraGridOverlay'),
    countdownOverlay: document.getElementById('countdownOverlay'),
    countdownNumber: document.getElementById('countdownNumber'),
    portraitDepthOverlay: document.getElementById('portraitDepthOverlay'),
    focusRing: document.getElementById('focusRing'),
    focusSunIcon: document.getElementById('focusSunIcon'),
    btnFocusLockToggle: document.getElementById('btnFocusLockToggle'),
    aeAfLockBadge: document.getElementById('aeAfLockBadge'),
    lensStatusBadge: document.getElementById('lensStatusBadge'),
    recBufferBadge: document.getElementById('recBufferBadge'),

    portraitLightingDock: document.getElementById('portraitLightingDock'),
    portraitLightingLabel: document.getElementById('portraitLightingLabel'),
    portraitLightingCarousel: document.getElementById('portraitLightingCarousel'),
    portraitLightingTrack: document.getElementById('portraitLightingTrack'),
    plItems: Array.from(document.querySelectorAll('.pl-item')),

    apertureSliderTray: document.getElementById('apertureSliderTray'),
    apertureSliderValue: document.getElementById('apertureSliderValue'),
    apertureRangeInput: document.getElementById('apertureRangeInput'),

    zoomSliderTray: document.getElementById('zoomSliderTray'),
    zoomSliderValue: document.getElementById('zoomSliderValue'),
    zoomRangeInput: document.getElementById('zoomRangeInput'),

    iosLensDock: document.getElementById('iosLensDock'),
    btnLens06: document.getElementById('btnLens06'),
    btnLens10: document.getElementById('btnLens10'),
    btnLens20: document.getElementById('btnLens20'),

    cameraFallback: document.getElementById('cameraFallback'),
    fallbackMessage: document.getElementById('fallbackMessage'),
    btnRetryCamera: document.getElementById('btnRetryCamera'),

    modeCarousel: document.getElementById('modeCarousel'),
    modeTrack: document.getElementById('modeTrack'),
    modeItems: Array.from(document.querySelectorAll('.ios-mode-item')),

    btnLastPhoto: document.getElementById('btnLastPhoto'),
    galleryPlaceholderIcon: document.getElementById('galleryPlaceholderIcon'),
    lastThumbImg: document.getElementById('lastThumbImg'),
    thumbTypeBadge: document.getElementById('thumbTypeBadge'),
    galleryCountBadge: document.getElementById('galleryCountBadge'),
    btnShutter: document.getElementById('btnShutter'),
    btnFlipCamera: document.getElementById('btnFlipCamera'),

    settingsModal: document.getElementById('settingsModal'),
    btnCloseSettings: document.getElementById('btnCloseSettings'),
    toggleMirrorSelfie: document.getElementById('toggleMirrorSelfie'),
    toggleHaptic: document.getElementById('toggleHaptic'),
    toggleShutterSound: document.getElementById('toggleShutterSound'),
    toggleGrid: document.getElementById('toggleGrid'),

    previewModal: document.getElementById('previewModal'),
    btnClosePreview: document.getElementById('btnClosePreview'),
    tabSingleView: document.getElementById('tabSingleView'),
    tabGalleryGrid: document.getElementById('tabGalleryGrid'),
    tabGalleryCount: document.getElementById('tabGalleryCount'),
    previewLiveBadge: document.getElementById('previewLiveBadge'),

    singlePreviewPane: document.getElementById('singlePreviewPane'),
    previewFileName: document.getElementById('previewFileName'),
    previewMediaBox: document.getElementById('previewMediaBox'),
    previewStillImg: document.getElementById('previewStillImg'),
    previewLiveVideo: document.getElementById('previewLiveVideo'),
    previewHintText: document.getElementById('previewHintText'),
    previewMetaInfo: document.getElementById('previewMetaInfo'),
    btnPlayLivePreview: document.getElementById('btnPlayLivePreview'),
    btnDeleteCurrent: document.getElementById('btnDeleteCurrent'),
    btnDownloadJpg: document.getElementById('btnDownloadJpg'),

    galleryGridPane: document.getElementById('galleryGridPane'),
    galleryStorageInfo: document.getElementById('galleryStorageInfo'),
    btnClearAllGallery: document.getElementById('btnClearAllGallery'),
    galleryEmptyState: document.getElementById('galleryEmptyState'),
    galleryGridContainer: document.getElementById('galleryGridContainer'),

    bufferCanvas: document.getElementById('bufferCanvas'),
    videoRecordCanvas: document.getElementById('videoRecordCanvas')
  };

  // Kanvas mikro 16x16 untuk mengevaluasi kecerahan ambient & puncak terang flash
  const microEvalCanvas = document.createElement('canvas');
  microEvalCanvas.width = 16;
  microEvalCanvas.height = 16;
  const microEvalCtx = microEvalCanvas.getContext('2d', { alpha: false, willReadFrequently: true });

  // Kanvas offscreen untuk AI Portrait Segmentation & Bokeh Gaussian Resolusi Tinggi
  const segMaskCanvas = document.createElement('canvas');
  segMaskCanvas.width = 128;
  segMaskCanvas.height = 128;
  const segMaskCtx = segMaskCanvas.getContext('2d', { willReadFrequently: true });

  const segFeatherCanvas = document.createElement('canvas');
  segFeatherCanvas.width = 128;
  segFeatherCanvas.height = 128;
  const segFeatherCtx = segFeatherCanvas.getContext('2d');

  const bokehMidCanvas = document.createElement('canvas');
  const bokehMidCtx = bokehMidCanvas.getContext('2d', { alpha: false });

  const portraitFgCanvas = document.createElement('canvas');
  const portraitFgCtx = portraitFgCanvas.getContext('2d');

  const lightingFxCanvas = document.createElement('canvas');
  const lightingFxCtx = lightingFxCanvas.getContext('2d');

  let segImageDataCache = null;
  let audioCtx = null;
  let modeBlurTimer = null;

  const state = {
    stream: null,
    audioStream: null,
    videoTrack: null,
    facingMode: 'environment',
    currentZoom: 1.0,
    digitalCropZoom: 1.0,
    mainRearDeviceId: null,
    ultrawideDeviceId: null,
    hasUltrawide: false,
    savedProfile: null,
    supportsTorch: false,
    supportsZoom: false,
    zoomRange: { min: 1, max: 4 },
    isSwitchingLens: false,
    zoomAnimRaf: null,
    zoomTrayHideTimer: null,

    // Smart Subject + Optical Focus Depth Bokeh + Portrait Lighting
    portraitAperture: 2.8,
    portraitLighting: 'natural',
    segmenter: null,
    segmenterLoading: false,
    segmenterReady: false,
    portraitPreviewHandle: null,
    portraitPreviewUseRvfc: false,
    lastSegInferTs: 0,
    hasValidPersonMask: false,
    apertureTrayHideTimer: null,

    // Kontrol Fokus & Pencahayaan
    focusCaps: {
      focusModes: [],
      exposureModes: [],
      pointsOfInterest: false,
      exposureRange: null,
      focusDistanceRange: null
    },
    isAeAfLocked: false,
    lastFocusNorm: { x: 0.5, y: 0.5 },
    exposureBias: 0,
    focusVisible: false,
    focusHideTimer: null,
    focusFadeTimer: null,

    cameraMode: 'photo',
    flashMode: 'off',
    activeFilter: 'none',
    timerSeconds: 0,
    isCountdownRunning: false,
    countdownTimerId: null,
    liveEnabled: false,
    aspectRatio: '3:4',

    // Pengaturan Kamera
    settings: {
      mirrorSelfie: true,
      haptic: true,
      shutterSound: true,
      grid: false
    },

    isCapturing: false,
    isRecordingVideo: false,
    mediaRecorder: null,
    recordedChunks: [],
    videoTimerInterval: null,
    videoRenderHandle: null,
    videoStreamCleanup: null,
    videoSeconds: 0,

    galleryItems: [],
    activeItem: null,
    activeVideoObjectUrl: null
  };

  const bufferCtx = dom.bufferCanvas.getContext('2d', { alpha: false, willReadFrequently: false });
  const transCtx = dom.lensTransitionCanvas.getContext('2d', { alpha: false });
  const portraitPreviewCtx = dom.portraitPreviewCanvas
    ? dom.portraitPreviewCanvas.getContext('2d', { alpha: true, desynchronized: true })
    : null;
  const videoRecordCtx = dom.videoRecordCanvas
    ? dom.videoRecordCanvas.getContext('2d', { alpha: false, desynchronized: true })
    : null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function isFrontCameraActive() {
    if (state.videoTrack && typeof state.videoTrack.getSettings === 'function') {
      const trackFacing = state.videoTrack.getSettings().facingMode;
      if (trackFacing === 'user') return true;
      if (trackFacing === 'environment') return false;
    }
    return state.facingMode === 'user';
  }

  function shouldMirrorSavedSelfie() {
    return isFrontCameraActive() && Boolean(state.settings.mirrorSelfie);
  }

  function updateLiveBadgePill() {
    const showLive = state.cameraMode !== 'video' && state.liveEnabled;
    dom.recBufferBadge.textContent = 'LIVE';
    dom.recBufferBadge.classList.toggle('hidden', !showLive);
  }

  // --------------------------------------------------------------------------
  // 0A. Filter Warna (7 Pilihan) & Komposisi Filter Visual
  // --------------------------------------------------------------------------
  function getActiveColorFilterCss() {
    const entry = COLOR_FILTERS[state.activeFilter];
    return entry && entry.css ? entry.css : '';
  }

  function getActiveColorFilterLabel() {
    const entry = COLOR_FILTERS[state.activeFilter];
    return entry ? entry.label : 'Asli';
  }

  function buildCombinedVideoCssFilter(extraCss = '') {
    const parts = [];
    if (!state.focusCaps.exposureRange && Math.abs(state.exposureBias) >= 0.02) {
      const brightness = (1 + state.exposureBias * 0.45).toFixed(3);
      const contrast = (1 + Math.abs(state.exposureBias) * 0.05).toFixed(3);
      parts.push(`brightness(${brightness}) contrast(${contrast})`);
    }
    const colorCss = getActiveColorFilterCss();
    if (colorCss) parts.push(colorCss);
    if (extraCss && extraCss !== 'none') parts.push(extraCss);
    return parts.join(' ').trim();
  }

  function setColorFilterUI(filterId, { persist = true } = {}) {
    const validId = Object.prototype.hasOwnProperty.call(COLOR_FILTERS, filterId) ? filterId : 'none';
    state.activeFilter = validId;

    if (dom.btnFilter) {
      dom.btnFilter.dataset.filter = validId;
      dom.btnFilter.classList.toggle('active', validId !== 'none');
    }

    dom.filterOptBtns.forEach((btn) => {
      const isSelected = btn.dataset.filterVal === validId;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    applyExposureVisualFilter();
    if (persist) saveCameraSettings();
  }

  function closeFilterPicker() {
    if (dom.filterPickerTray) {
      dom.filterPickerTray.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // 0B. Sistem Simpan Konfigurasi Lengkap (Live Photo, Rasio, Filter, Flash, dll.)
  // --------------------------------------------------------------------------
  function applyAspectRatioUI(ratio, { persist = true } = {}) {
    const validRatio = VALID_RATIOS.includes(ratio) ? ratio : '3:4';
    const labels = { '3:4': '4:3', '1:1': '1:1', '9:16': '9:16' };
    state.aspectRatio = validRatio;

    if (dom.btnRatio) dom.btnRatio.dataset.ratio = validRatio;
    if (dom.ratioLabel) dom.ratioLabel.textContent = labels[validRatio];
    if (dom.viewfinderStage) dom.viewfinderStage.dataset.ratio = validRatio;
    if (dom.cameraShell) dom.cameraShell.dataset.ratio = validRatio;

    if (persist) saveCameraSettings();
  }

  function applyLiveToggleUI(enabled, { persist = true } = {}) {
    state.liveEnabled = Boolean(enabled);
    if (dom.btnLiveToggle) {
      dom.btnLiveToggle.classList.toggle('active', state.liveEnabled);
    }
    updateLiveBadgePill();
    if (persist) saveCameraSettings();
  }

  function loadCameraSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);

        // Pengaturan modal
        if (typeof parsed.mirrorSelfie === 'boolean') state.settings.mirrorSelfie = parsed.mirrorSelfie;
        if (typeof parsed.haptic === 'boolean') state.settings.haptic = parsed.haptic;
        if (typeof parsed.shutterSound === 'boolean') state.settings.shutterSound = parsed.shutterSound;
        if (typeof parsed.grid === 'boolean') state.settings.grid = parsed.grid;

        // Konfigurasi utama kamera (Live Photo, Rasio, Filter, Flash, Timer, Potret, Mode)
        if (typeof parsed.liveEnabled === 'boolean') {
          state.liveEnabled = parsed.liveEnabled;
        }
        if (VALID_RATIOS.includes(parsed.aspectRatio)) {
          state.aspectRatio = parsed.aspectRatio;
        }
        if (parsed.activeFilter && Object.prototype.hasOwnProperty.call(COLOR_FILTERS, parsed.activeFilter)) {
          state.activeFilter = parsed.activeFilter;
        }
        if (VALID_FLASH_MODES.includes(parsed.flashMode)) {
          state.flashMode = parsed.flashMode;
        }
        if (VALID_TIMERS.includes(Number(parsed.timerSeconds))) {
          state.timerSeconds = Number(parsed.timerSeconds);
        }
        if (typeof parsed.portraitAperture === 'number' && !Number.isNaN(parsed.portraitAperture)) {
          state.portraitAperture = Math.max(1.4, Math.min(8.0, Math.round(parsed.portraitAperture * 10) / 10));
        }
        if (PORTRAIT_LIGHTING_MODES.some((m) => m.id === parsed.portraitLighting)) {
          state.portraitLighting = parsed.portraitLighting;
        }
        if (VALID_CAMERA_MODES.includes(parsed.cameraMode)) {
          state.cameraMode = parsed.cameraMode;
        }
      }
    } catch {}
    syncCameraSettingsUI();
  }

  function saveCameraSettings() {
    try {
      const payload = {
        mirrorSelfie: state.settings.mirrorSelfie,
        haptic: state.settings.haptic,
        shutterSound: state.settings.shutterSound,
        grid: state.settings.grid,
        liveEnabled: state.liveEnabled,
        aspectRatio: state.aspectRatio,
        activeFilter: state.activeFilter,
        flashMode: state.flashMode,
        timerSeconds: state.timerSeconds,
        portraitAperture: state.portraitAperture,
        portraitLighting: state.portraitLighting,
        cameraMode: state.cameraMode
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload));
    } catch {}
    syncCameraSettingsUI();
  }

  function syncCameraSettingsUI() {
    if (dom.toggleMirrorSelfie) dom.toggleMirrorSelfie.checked = state.settings.mirrorSelfie;
    if (dom.toggleHaptic) dom.toggleHaptic.checked = state.settings.haptic;
    if (dom.toggleShutterSound) dom.toggleShutterSound.checked = state.settings.shutterSound;
    if (dom.toggleGrid) dom.toggleGrid.checked = state.settings.grid;
    if (dom.cameraGridOverlay) {
      dom.cameraGridOverlay.classList.toggle('hidden', !state.settings.grid);
    }
  }

  function triggerHaptic(pattern = 12) {
    if (!state.settings.haptic) return;
    if (navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {}
    }
  }

  function playShutterAudioEffect(kind = 'photo') {
    if (!state.settings.shutterSound) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;

      if (kind === 'timer-tick' || kind === 'timer-final') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(kind === 'timer-final' ? 1046.5 : 784, now);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.095);
        return;
      }

      if (kind === 'video-start' || kind === 'video-stop') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(kind === 'video-start' ? 880 : 620, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'video-start' ? 1175 : 440, now + 0.08);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.12);
        return;
      }

      const bufferSize = Math.floor(audioCtx.sampleRate * 0.055);
      const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const env = Math.exp(-i / (audioCtx.sampleRate * 0.012));
        output[i] = (Math.random() * 2 - 1) * env;
      }

      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1950, now);
      filter.Q.setValueAtTime(1.4, now);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      noise.start(now);
    } catch {}
  }

  // --------------------------------------------------------------------------
  // 0C. Penyimpanan Galeri Lokal Berlapis (localStorage + IndexedDB)
  // --------------------------------------------------------------------------
  function dataUrlToBlob(dataUrl, fallbackMime = 'image/jpeg') {
    const parts = dataUrl.split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
    const binStr = atob(parts[1]);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const binStr = atob(base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return bytes;
  }

  function createCompactThumbnailFromCanvas(sourceCanvas) {
    try {
      const maxW = 480;
      const scale = Math.min(1, maxW / (sourceCanvas.width || maxW));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(sourceCanvas.width * scale));
      c.height = Math.max(1, Math.round(sourceCanvas.height * scale));
      const ctx = c.getContext('2d', { alpha: false });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(sourceCanvas, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.85);
    } catch {
      return '';
    }
  }

  async function extractMp4BlobFromMotionJpg(jpgBlob) {
    if (!jpgBlob) return null;
    try {
      const buf = await jpgBlob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      for (let i = 4; i < bytes.length - 8; i++) {
        if (
          bytes[i] === 0x66 &&
          bytes[i + 1] === 0x74 &&
          bytes[i + 2] === 0x79 &&
          bytes[i + 3] === 0x70
        ) {
          const mp4Start = i - 4;
          if (mp4Start > 100) {
            return new Blob([bytes.subarray(mp4Start)], { type: 'video/mp4' });
          }
        }
      }
    } catch {}
    return null;
  }

  function openGalleryDbWithTimeout(timeoutMs = 1500) {
    return Promise.race([
      new Promise((resolve, reject) => {
        if (!window.indexedDB) {
          reject(new Error('No IndexedDB'));
          return;
        }
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('DB Timeout')), timeoutMs))
    ]);
  }

  function persistMetadataToLocalStorage() {
    const serializable = state.galleryItems.map((it) => ({
      id: it.id,
      createdAt: it.createdAt,
      fileName: it.fileName,
      thumbDataUrl: it.compactThumbUrl || it.thumbDataUrl,
      isMotion: it.isMotion,
      isPureVideo: it.isPureVideo,
      badgeText: it.badgeText,
      metaText: it.metaText,
      fileSize: it.fileSize || (it.blob ? it.blob.size : 0)
    }));

    while (serializable.length > 0) {
      try {
        localStorage.setItem(LS_GALLERY_KEY, JSON.stringify(serializable));
        return;
      } catch {
        serializable.pop();
      }
    }
  }

  function syncOpenGalleryModalIfNeeded(updatedRecord) {
    if (dom.previewModal.classList.contains('hidden')) return;

    if (!dom.galleryGridPane.classList.contains('hidden')) {
      renderGalleryGrid();
    }

    if (
      !dom.singlePreviewPane.classList.contains('hidden') &&
      state.activeItem &&
      state.activeItem.id === updatedRecord.id &&
      updatedRecord.isMotion &&
      updatedRecord.mp4Blob &&
      !state.activeVideoObjectUrl
    ) {
      openSingleItemPreview(updatedRecord);
    }
  }

  async function saveMediaToLocalGallery(record) {
    if (!record.compactThumbUrl) {
      record.compactThumbUrl = createCompactThumbnailFromCanvas(dom.bufferCanvas) || record.thumbDataUrl;
    }
    record.fileSize = record.blob ? record.blob.size : 0;

    const existingIdx = state.galleryItems.findIndex((it) => it.id === record.id);
    if (existingIdx >= 0) {
      state.galleryItems[existingIdx] = record;
    } else {
      state.galleryItems.unshift(record);
    }
    state.activeItem = state.galleryItems[0];
    refreshGalleryCountersAndThumb();
    persistMetadataToLocalStorage();
    syncOpenGalleryModalIfNeeded(record);

    try {
      const fileBuffer = record.blob ? await record.blob.arrayBuffer() : null;
      const mp4Buffer = record.mp4Blob ? await record.mp4Blob.arrayBuffer() : null;
      const db = await openGalleryDbWithTimeout();

      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          id: record.id,
          fileBuffer,
          mimeType: record.blob ? record.blob.type : 'image/jpeg',
          mp4Buffer,
          mp4MimeType: record.mp4Blob ? record.mp4Blob.type : 'video/mp4',
          fullStillDataUrl: record.thumbDataUrl
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  }

  async function loadAllMediaFromLocalGallery() {
    let baseList = [];
    try {
      const rawJson = localStorage.getItem(LS_GALLERY_KEY);
      if (rawJson) {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed)) {
          baseList = parsed.map((meta) => ({
            id: meta.id,
            createdAt: meta.createdAt || Date.now(),
            fileName: meta.fileName || 'MyJepret.jpg',
            blob: meta.thumbDataUrl ? dataUrlToBlob(meta.thumbDataUrl, meta.isPureVideo ? 'video/mp4' : 'image/jpeg') : null,
            thumbDataUrl: meta.thumbDataUrl,
            compactThumbUrl: meta.thumbDataUrl,
            mp4Blob: null,
            isMotion: Boolean(meta.isMotion),
            isPureVideo: Boolean(meta.isPureVideo),
            badgeText: meta.badgeText || 'JPG',
            metaText: meta.metaText || '',
            fileSize: meta.fileSize || 0
          }));
        }
      }
    } catch {}

    state.galleryItems = baseList;
    if (state.galleryItems.length > 0 && !state.activeItem) {
      state.activeItem = state.galleryItems[0];
    }
    refreshGalleryCountersAndThumb();

    try {
      const db = await openGalleryDbWithTimeout();
      const blobRows = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });

      const blobMap = new Map(blobRows.map((r) => [r.id, r]));
      for (const item of state.galleryItems) {
        const row = blobMap.get(item.id);
        if (!row) continue;
        if (row.fileBuffer) {
          item.blob = new Blob([row.fileBuffer], { type: row.mimeType || 'image/jpeg' });
          item.fileSize = item.blob.size;
        }
        if (row.mp4Buffer) {
          item.mp4Blob = new Blob([row.mp4Buffer], { type: row.mp4MimeType || 'video/mp4' });
        } else if (item.isMotion && item.blob) {
          item.mp4Blob = await extractMp4BlobFromMotionJpg(item.blob);
        }
        if (row.fullStillDataUrl) {
          item.thumbDataUrl = row.fullStillDataUrl;
        }
      }
      refreshGalleryCountersAndThumb();
    } catch {}
  }

  async function hydrateItemBlobsFromDbIfNeeded(item) {
    if (!item || (item.mp4Blob && item.blob && item.blob.size > 100000)) return;
    try {
      const db = await openGalleryDbWithTimeout();
      const row = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(item.id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (row) {
        if (row.fileBuffer) {
          item.blob = new Blob([row.fileBuffer], { type: row.mimeType || 'image/jpeg' });
          item.fileSize = item.blob.size;
        }
        if (row.mp4Buffer) {
          item.mp4Blob = new Blob([row.mp4Buffer], { type: row.mp4MimeType || 'video/mp4' });
        } else if (item.isMotion && item.blob) {
          item.mp4Blob = await extractMp4BlobFromMotionJpg(item.blob);
        }
        if (row.fullStillDataUrl) {
          item.thumbDataUrl = row.fullStillDataUrl;
        }
      }
    } catch {}
  }

  async function deleteMediaFromLocalGallery(id) {
    state.galleryItems = state.galleryItems.filter((item) => item.id !== id);
    persistMetadataToLocalStorage();
    refreshGalleryCountersAndThumb();
    renderGalleryGrid();

    if (state.activeItem && state.activeItem.id === id) {
      if (state.galleryItems.length > 0) {
        openSingleItemPreview(state.galleryItems[0]);
      } else {
        state.activeItem = null;
        switchPreviewTab('gallery');
      }
    }

    try {
      const db = await openGalleryDbWithTimeout();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  }

  async function clearAllLocalGallery() {
    state.galleryItems = [];
    state.activeItem = null;
    try { localStorage.removeItem(LS_GALLERY_KEY); } catch {}

    refreshGalleryCountersAndThumb();
    renderGalleryGrid();
    switchPreviewTab('gallery');

    try {
      const db = await openGalleryDbWithTimeout();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  }

  function refreshGalleryCountersAndThumb() {
    const count = state.galleryItems.length;
    dom.tabGalleryCount.textContent = String(count);

    if (count > 0) {
      const latest = state.galleryItems[0];
      dom.galleryPlaceholderIcon.classList.add('hidden');
      dom.lastThumbImg.src = latest.thumbDataUrl;
      dom.lastThumbImg.classList.remove('hidden');
      dom.thumbTypeBadge.textContent = latest.badgeText;
      dom.thumbTypeBadge.classList.remove('hidden');
      dom.galleryCountBadge.textContent = String(count);
      dom.galleryCountBadge.classList.remove('hidden');
    } else {
      dom.lastThumbImg.classList.add('hidden');
      dom.lastThumbImg.removeAttribute('src');
      dom.galleryPlaceholderIcon.classList.remove('hidden');
      dom.thumbTypeBadge.classList.add('hidden');
      dom.galleryCountBadge.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // 0D. Profil Lensa & Deteksi Otomatis Lensa Ultrawide Lintas-Perangkat
  // --------------------------------------------------------------------------
  function loadSavedLensProfile() {
    try {
      const raw = localStorage.getItem(LENS_PROFILE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.mainIndex === 'number') {
        state.savedProfile = parsed;
        state.hasUltrawide = Boolean(parsed.hasUltrawide);
      }
    } catch {}
  }

  function saveLensProfile(profile) {
    state.savedProfile = profile;
    state.hasUltrawide = Boolean(profile.hasUltrawide);
    try {
      localStorage.setItem(LENS_PROFILE_KEY, JSON.stringify(profile));
    } catch {}
  }

  function hasUltrawideSupport() {
    if (isFrontCameraActive()) return false;
    const hwMinZoomSupportsWide = state.supportsZoom && state.zoomRange.min < 0.95;
    return Boolean(state.hasUltrawide && state.ultrawideDeviceId) || hwMinZoomSupportsWide;
  }

  function getMinAllowedZoom() {
    return hasUltrawideSupport() ? 0.6 : 1.0;
  }

  function getRearCameraList(devices) {
    return devices.filter((d) => {
      if (d.kind !== 'videoinput') return false;
      const lbl = (d.label || '').toLowerCase();
      return !lbl.includes('front') && !lbl.includes('depan') && !lbl.includes('user');
    });
  }

  async function resolveRearDeviceIdsWithoutOpeningStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return false;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const rearDevices = getRearCameraList(devices);
      if (rearDevices.length === 0 || !rearDevices[0].label) return false;

      if (state.savedProfile) {
        const { mainLabel, mainIndex, ultraLabel, ultraIndex, hasUltrawide } = state.savedProfile;
        const matchedMain =
          (mainLabel && rearDevices.find((d) => d.label === mainLabel)) ||
          rearDevices[mainIndex] ||
          rearDevices[0];

        let matchedUltra = null;
        if (hasUltrawide && rearDevices.length > 1) {
          matchedUltra =
            (ultraLabel && rearDevices.find((d) => d.label === ultraLabel && d.deviceId !== matchedMain.deviceId)) ||
            (typeof ultraIndex === 'number' && rearDevices[ultraIndex] && rearDevices[ultraIndex].deviceId !== matchedMain.deviceId
              ? rearDevices[ultraIndex]
              : null) ||
            rearDevices.find((d) => d.deviceId !== matchedMain.deviceId) ||
            null;
        }

        state.mainRearDeviceId = matchedMain ? matchedMain.deviceId : null;
        state.ultrawideDeviceId = matchedUltra ? matchedUltra.deviceId : null;
        state.hasUltrawide = Boolean(hasUltrawide && state.ultrawideDeviceId);
        return Boolean(state.mainRearDeviceId);
      }

      if (rearDevices.length === 1) {
        state.mainRearDeviceId = rearDevices[0].deviceId;
        state.ultrawideDeviceId = null;
        state.hasUltrawide = false;
        return true;
      }

      const byLabelMain =
        rearDevices.find((d) => /camera2\s*0|back\s*0/i.test(d.label) && !/ultra/i.test(d.label)) ||
        rearDevices[0];
      const nonMainRear = rearDevices.filter((d) => d.deviceId !== byLabelMain.deviceId);
      const byLabelUltra =
        nonMainRear.find((d) => /camera2\s*2|ultra|wide/i.test(d.label) && !/macro|depth|tele/i.test(d.label)) ||
        nonMainRear[0] ||
        null;

      state.mainRearDeviceId = byLabelMain ? byLabelMain.deviceId : null;
      state.ultrawideDeviceId = byLabelUltra ? byLabelUltra.deviceId : null;
      state.hasUltrawide = Boolean(state.ultrawideDeviceId);
      return Boolean(state.mainRearDeviceId);
    } catch {
      return false;
    }
  }

  async function calibrateRearSensorsFirstTime() {
    if (state.savedProfile || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const rearDevices = getRearCameraList(devices);
      if (rearDevices.length <= 1) {
        if (rearDevices[0]) {
          state.mainRearDeviceId = rearDevices[0].deviceId;
          state.ultrawideDeviceId = null;
          saveLensProfile({
            mainLabel: rearDevices[0].label || '',
            mainIndex: 0,
            ultraLabel: '',
            ultraIndex: null,
            hasUltrawide: false
          });
        }
        return;
      }

      stopCurrentStream();
      const probed = [];
      for (let idx = 0; idx < rearDevices.length; idx++) {
        const dev = rearDevices[idx];
        try {
          const s = await navigator.mediaDevices.getUserMedia({
            video: { deviceId: { exact: dev.deviceId } },
            audio: false
          });
          const track = s.getVideoTracks()[0];
          const caps = track && track.getCapabilities ? track.getCapabilities() : {};
          const maxW = caps.width && typeof caps.width.max === 'number' ? caps.width.max : 0;
          const maxH = caps.height && typeof caps.height.max === 'number' ? caps.height.max : 0;
          s.getTracks().forEach((t) => t.stop());

          probed.push({
            deviceId: dev.deviceId,
            label: dev.label || '',
            index: idx,
            maxW,
            maxH,
            maxPixels: maxW * maxH
          });
        } catch {}
      }

      if (probed.length > 0) {
        const byResolution = [...probed].sort((a, b) => {
          if (b.maxPixels !== a.maxPixels) return b.maxPixels - a.maxPixels;
          return a.index - b.index;
        });

        const mainSensor = byResolution[0];
        const validUltrawideCandidates = byResolution.filter((p) => {
          if (p.deviceId === mainSensor.deviceId) return false;
          if (/macro|depth|bokeh|tele/i.test(p.label)) return false;
          if (p.maxW > 0 && p.maxW <= 1600) return false;
          return true;
        });

        const ultraSensor =
          validUltrawideCandidates.find((p) => /camera2\s*2|ultra|wide/i.test(p.label)) ||
          validUltrawideCandidates[0] ||
          null;

        const detectedUltrawide = Boolean(ultraSensor);
        state.mainRearDeviceId = mainSensor.deviceId;
        state.ultrawideDeviceId = detectedUltrawide ? ultraSensor.deviceId : null;

        saveLensProfile({
          mainLabel: mainSensor.label,
          mainIndex: mainSensor.index,
          ultraLabel: detectedUltrawide ? ultraSensor.label : '',
          ultraIndex: detectedUltrawide ? ultraSensor.index : null,
          hasUltrawide: detectedUltrawide
        });
      }
    } catch {}
  }

  // --------------------------------------------------------------------------
  // 0E. Tap-to-Focus Aktif, Penggeser Cahaya Matahari & Kunci AE/AF (Gembok)
  // --------------------------------------------------------------------------
  function clearFocusTimers() {
    if (state.focusHideTimer) {
      clearTimeout(state.focusHideTimer);
      state.focusHideTimer = null;
    }
    if (state.focusFadeTimer) {
      clearTimeout(state.focusFadeTimer);
      state.focusFadeTimer = null;
    }
  }

  function updateSunIndicatorPosition() {
    if (!dom.focusSunIcon) return;
    const offsetY = Math.round(-state.exposureBias * 26);
    dom.focusSunIcon.style.transform = `translateY(${offsetY}px)`;
  }

  function updateLockVisualState() {
    const locked = state.isAeAfLocked;
    if (dom.aeAfLockBadge) {
      dom.aeAfLockBadge.classList.toggle('hidden', !locked);
    }
    if (dom.btnFocusLockToggle) {
      dom.btnFocusLockToggle.classList.toggle('locked', locked);
      dom.btnFocusLockToggle.setAttribute('aria-pressed', String(locked));
      dom.btnFocusLockToggle.setAttribute(
        'aria-label',
        locked ? 'Buka Kunci Fokus dan Cahaya' : 'Kunci Fokus dan Cahaya'
      );
    }
    if (dom.focusRing) {
      dom.focusRing.classList.toggle('locked', locked);
      if (locked) {
        dom.focusRing.classList.remove('dimmed');
      }
    }
  }

  function applyExposureVisualFilter() {
    if (!dom.viewfinder) return;
    const extra = state.cameraMode === 'portrait' ? getSubjectLightingFilter(state.portraitLighting) : '';
    dom.viewfinder.style.filter = buildCombinedVideoCssFilter(extra);
  }

  async function resetHardwareExposureToAuto() {
    state.exposureBias = 0;
    updateSunIndicatorPosition();
    applyExposureVisualFilter();

    if (!state.videoTrack) return;
    const resetConstraint = {};
    if (state.focusCaps.exposureModes.includes('continuous')) {
      resetConstraint.exposureMode = 'continuous';
    }
    if (state.focusCaps.exposureRange) {
      const { min, max } = state.focusCaps.exposureRange;
      const neutralEv = Math.max(min, Math.min(max, 0));
      resetConstraint.exposureCompensation = neutralEv;
    }
    if (Object.keys(resetConstraint).length > 0) {
      try {
        await state.videoTrack.applyConstraints({ advanced: [resetConstraint] });
      } catch {}
    }
  }

  async function applyExposureBias(biasValue) {
    state.exposureBias = Math.max(-1, Math.min(1, Number(biasValue) || 0));
    updateSunIndicatorPosition();

    if (state.videoTrack && state.focusCaps.exposureRange) {
      const { min, max } = state.focusCaps.exposureRange;
      const mid = (min + max) / 2;
      const halfSpan = (max - min) / 2;
      const targetEv = mid + state.exposureBias * halfSpan;
      try {
        await state.videoTrack.applyConstraints({
          advanced: [{ exposureCompensation: targetEv }]
        });
        applyExposureVisualFilter();
        return;
      } catch {}
    }

    applyExposureVisualFilter();
  }

  async function applyCameraFocusAndExposureAt(normX, normY, { lock = false } = {}) {
    if (!state.videoTrack) return;

    const clampedX = Math.max(0.05, Math.min(0.95, normX));
    const clampedY = Math.max(0.05, Math.min(0.95, normY));
    state.lastFocusNorm = { x: clampedX, y: clampedY };

    const modes = state.focusCaps.focusModes;
    const expModes = state.focusCaps.exposureModes;

    try {
      if (!lock) {
        const retriggerConstraint = {};
        if (state.focusCaps.pointsOfInterest) {
          retriggerConstraint.pointsOfInterest = [{ x: clampedX, y: clampedY }];
        }
        if (modes.includes('continuous')) {
          retriggerConstraint.focusMode = 'continuous';
        }
        if (expModes.includes('continuous')) {
          retriggerConstraint.exposureMode = 'continuous';
        }
        if (Object.keys(retriggerConstraint).length > 0) {
          await state.videoTrack.applyConstraints({ advanced: [retriggerConstraint] });
        }

        await sleep(70);
        if (!state.videoTrack) return;
      }

      const targetConstraint = {};
      if (state.focusCaps.pointsOfInterest) {
        targetConstraint.pointsOfInterest = [{ x: clampedX, y: clampedY }];
      }

      if (lock) {
        if (modes.includes('manual')) {
          const settings = state.videoTrack.getSettings ? state.videoTrack.getSettings() : {};
          targetConstraint.focusMode = 'manual';
          if (typeof settings.focusDistance === 'number') {
            targetConstraint.focusDistance = settings.focusDistance;
          }
        } else if (modes.includes('single-shot')) {
          targetConstraint.focusMode = 'single-shot';
        }

        if (state.focusCaps.exposureRange) {
          const { min, max } = state.focusCaps.exposureRange;
          const mid = (min + max) / 2;
          const halfSpan = (max - min) / 2;
          targetConstraint.exposureCompensation = mid + state.exposureBias * halfSpan;
        }
      } else {
        if (modes.includes('single-shot')) {
          targetConstraint.focusMode = 'single-shot';
        } else if (modes.includes('continuous')) {
          targetConstraint.focusMode = 'continuous';
        }
        if (expModes.includes('continuous')) {
          targetConstraint.exposureMode = 'continuous';
        }
      }

      if (Object.keys(targetConstraint).length > 0) {
        await state.videoTrack.applyConstraints({ advanced: [targetConstraint] });
      }
    } catch {}
  }

  function scheduleFocusRingAutoFade() {
    clearFocusTimers();
    if (state.isAeAfLocked) return;

    state.focusFadeTimer = setTimeout(() => {
      if (!state.isAeAfLocked) {
        dom.focusRing.classList.add('dimmed');
      }
    }, 2200);

    state.focusHideTimer = setTimeout(() => {
      if (!state.isAeAfLocked) {
        dom.focusRing.classList.remove('show', 'dimmed', 'locked');
        state.focusVisible = false;
      }
    }, 4200);
  }

  async function toggleAeAfLockFromButton() {
    if (!state.focusVisible || !state.videoTrack) return;
    clearFocusTimers();

    if (state.isAeAfLocked) {
      state.isAeAfLocked = false;
      triggerHaptic(10);
      updateLockVisualState();
      await resetHardwareExposureToAuto();
      await applyCameraFocusAndExposureAt(state.lastFocusNorm.x, state.lastFocusNorm.y, { lock: false });
      scheduleFocusRingAutoFade();
    } else {
      state.isAeAfLocked = true;
      triggerHaptic([16, 35, 20]);
      dom.focusRing.classList.remove('dimmed', 'lock-pulse');
      void dom.focusRing.offsetWidth;
      dom.focusRing.classList.add('lock-pulse');
      updateLockVisualState();
      await applyCameraFocusAndExposureAt(state.lastFocusNorm.x, state.lastFocusNorm.y, { lock: true });
    }
  }

  async function triggerTapFocusAt(clientX, clientY, { lock = false } = {}) {
    const rect = dom.viewfinderStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const localX = Math.max(42, Math.min(rect.width - 56, clientX - rect.left));
    const localY = Math.max(54, Math.min(rect.height - 54, clientY - rect.top));
    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;

    state.isAeAfLocked = Boolean(lock);
    await resetHardwareExposureToAuto();
    updateLockVisualState();

    if (lock) {
      triggerHaptic([16, 35, 20]);
    } else {
      triggerHaptic(9);
    }

    dom.focusRing.style.left = `${localX}px`;
    dom.focusRing.style.top = `${localY}px`;
    dom.focusRing.classList.remove('dimmed', 'lock-pulse', 'show');
    void dom.focusRing.offsetWidth;
    dom.focusRing.classList.add('show');
    if (lock) {
      dom.focusRing.classList.add('lock-pulse');
    }
    state.focusVisible = true;

    await applyCameraFocusAndExposureAt(normX, normY, { lock });
    scheduleFocusRingAutoFade();
  }

  function resetFocusAndExposureState() {
    clearFocusTimers();
    state.isAeAfLocked = false;
    state.exposureBias = 0;
    state.focusVisible = false;
    state.lastFocusNorm = { x: 0.5, y: 0.5 };
    updateSunIndicatorPosition();
    updateLockVisualState();
    applyExposureVisualFilter();
    if (dom.focusRing) dom.focusRing.classList.remove('show', 'dimmed', 'locked', 'lock-pulse');
  }

  // --------------------------------------------------------------------------
  // 0F. Smart Subject + Optical Focus Depth Bokeh + 6 Efek Portrait Lighting
  // --------------------------------------------------------------------------
  function getPortraitBlurFactor() {
    const fStop = Math.max(1.4, Math.min(8.0, state.portraitAperture));
    const t = (8.0 - fStop) / (8.0 - 1.4);
    return Math.pow(t, 1.15);
  }

  function getPortraitLightingLabel(lightingId = state.portraitLighting) {
    const found = PORTRAIT_LIGHTING_MODES.find((m) => m.id === lightingId);
    return found ? found.label : 'CAHAYA ALAMI';
  }

  function centerActivePortraitLightingItem() {
    if (!dom.portraitLightingCarousel || !dom.portraitLightingTrack) return;
    const activeBtn =
      dom.plItems.find((b) => b.classList.contains('active')) || dom.plItems[0];
    if (!activeBtn) return;

    const carouselCenter = dom.portraitLightingCarousel.clientWidth / 2;
    const itemCenter = activeBtn.offsetLeft + activeBtn.offsetWidth / 2;
    if (carouselCenter > 0 && itemCenter > 0) {
      const shiftX = Math.round((carouselCenter - itemCenter) * 10) / 10;
      dom.portraitLightingTrack.style.transform = `translate3d(${shiftX}px, 0, 0)`;
    }
  }

  function setPortraitLightingMode(lightingId, { haptic = true, persist = true } = {}) {
    const valid = PORTRAIT_LIGHTING_MODES.some((m) => m.id === lightingId) ? lightingId : 'natural';
    if (haptic && state.portraitLighting !== valid) {
      triggerHaptic(10);
    }
    state.portraitLighting = valid;

    dom.plItems.forEach((btn) => {
      const isSelected = btn.dataset.lighting === valid;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    updatePortraitApertureUI();
    centerActivePortraitLightingItem();
    requestAnimationFrame(centerActivePortraitLightingItem);
    if (persist) saveCameraSettings();
  }

  function updatePortraitApertureUI() {
    const label = `ƒ${state.portraitAperture.toFixed(1)}`;
    const lightingTitle = getPortraitLightingLabel();
    if (dom.apertureLabel) dom.apertureLabel.textContent = label;
    if (dom.apertureSliderValue) dom.apertureSliderValue.textContent = label;
    if (dom.apertureRangeInput) dom.apertureRangeInput.value = state.portraitAperture.toFixed(1);
    if (dom.portraitLightingLabel) {
      dom.portraitLightingLabel.textContent =
        state.portraitLighting === 'natural' ? `${lightingTitle} • ${label}` : lightingTitle;
    }
  }

  function revealApertureSliderTemporarily() {
    if (!dom.apertureSliderTray) return;
    dom.zoomSliderTray.classList.add('hidden');
    dom.apertureSliderTray.classList.remove('hidden');
    clearTimeout(state.apertureTrayHideTimer);
    state.apertureTrayHideTimer = setTimeout(() => {
      dom.apertureSliderTray.classList.add('hidden');
    }, 2800);
  }

  async function ensurePortraitSegmenterLoaded() {
    if (state.segmenterReady && state.segmenter) return true;
    if (state.segmenterLoading) return false;

    const mp = window.__MyJepretMediaPipe;
    if (!mp || !mp.ImageSegmenter || !mp.FilesetResolver) return false;

    state.segmenterLoading = true;
    try {
      const vision = await mp.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_BASE);
      state.segmenter = await mp.ImageSegmenter.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: SELFIE_SEGMENTER_MODEL_URL,
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        outputCategoryMask: false,
        outputConfidenceMasks: true
      });
      state.segmenterReady = true;
      updatePortraitApertureUI();
      return true;
    } catch {
      state.segmenterReady = false;
      return false;
    } finally {
      state.segmenterLoading = false;
    }
  }

  function updateSegmentationMaskFromVideo(timestampMs) {
    if (!state.segmenterReady || !state.segmenter) {
      state.hasValidPersonMask = false;
      return false;
    }
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) {
      state.hasValidPersonMask = false;
      return false;
    }

    try {
      const result = state.segmenter.segmentForVideo(vid, timestampMs);
      const masks = result && result.confidenceMasks;
      if (!masks || masks.length === 0) {
        state.hasValidPersonMask = false;
        return false;
      }

      const maskObj = masks[0];
      const mw = maskObj.width;
      const mh = maskObj.height;
      const conf = maskObj.getAsFloat32Array();

      if (segMaskCanvas.width !== mw || segMaskCanvas.height !== mh) {
        segMaskCanvas.width = mw;
        segMaskCanvas.height = mh;
        segFeatherCanvas.width = mw;
        segFeatherCanvas.height = mh;
        segImageDataCache = segMaskCtx.createImageData(mw, mh);
      } else if (!segImageDataCache) {
        segImageDataCache = segMaskCtx.createImageData(mw, mh);
      }

      const pixels = segImageDataCache.data;
      let solidPersonPixels = 0;
      let highConfSum = 0;
      const totalPixels = mw * mh;

      for (let i = 0; i < totalPixels; i++) {
        const c = conf[i];
        let alpha = 0;
        if (c > 0.24) {
          if (c >= 0.62) {
            alpha = 255;
            solidPersonPixels++;
            highConfSum += c;
          } else {
            const norm = (c - 0.24) / 0.38;
            const smooth = norm * norm * (3 - 2 * norm);
            alpha = Math.round(smooth * 255);
            if (norm > 0.5) solidPersonPixels++;
          }
        }
        const idx = i * 4;
        pixels[idx] = 255;
        pixels[idx + 1] = 255;
        pixels[idx + 2] = 255;
        pixels[idx + 3] = alpha;
      }

      if (typeof maskObj.close === 'function') maskObj.close();
      if (typeof result.close === 'function') result.close();

      const areaRatio = solidPersonPixels / totalPixels;
      const avgConf = solidPersonPixels > 0 ? highConfSum / solidPersonPixels : 0;
      if (areaRatio < 0.12 || areaRatio > 0.88 || avgConf < 0.78) {
        state.hasValidPersonMask = false;
        return false;
      }

      segMaskCtx.putImageData(segImageDataCache, 0, 0);

      const qW = Math.max(24, mw >> 2);
      const qH = Math.max(24, mh >> 2);
      segFeatherCtx.clearRect(0, 0, mw, mh);
      segFeatherCtx.imageSmoothingEnabled = true;
      segFeatherCtx.imageSmoothingQuality = 'high';

      segFeatherCtx.drawImage(segMaskCanvas, -1.5, 0, mw, mh);
      segFeatherCtx.drawImage(segMaskCanvas, 1.5, 0, mw, mh);
      segFeatherCtx.drawImage(segMaskCanvas, 0, -1.5, mw, mh);
      segFeatherCtx.drawImage(segMaskCanvas, 0, 1.5, mw, mh);

      segMaskCtx.clearRect(0, 0, mw, mh);
      segMaskCtx.imageSmoothingEnabled = true;
      segMaskCtx.imageSmoothingQuality = 'high';
      segMaskCtx.drawImage(segFeatherCanvas, 0, 0, qW, qH);
      segFeatherCtx.clearRect(0, 0, mw, mh);
      segFeatherCtx.drawImage(segMaskCtx.canvas, 0, 0, qW, qH, 0, 0, mw, mh);

      state.hasValidPersonMask = true;
      return true;
    } catch {
      state.hasValidPersonMask = false;
      return false;
    }
  }

  function computeBokehGeometry(tw, th) {
    const vid = dom.viewfinder;
    const srcW = vid.videoWidth || 1280;
    const srcH = vid.videoHeight || 960;
    const targetAspect = tw / th;
    const sourceAspect = srcW / srcH;

    let sx = 0, sy = 0, sw = srcW, sh = srcH;
    if (sourceAspect > targetAspect) {
      sw = Math.round(srcH * targetAspect);
      sx = Math.round((srcW - sw) / 2);
    } else {
      sh = Math.round(srcW / targetAspect);
      sy = Math.round((srcH - sh) / 2);
    }

    const cropFactor = Math.max(1, state.digitalCropZoom);
    if (cropFactor > 1.01) {
      const zoomedSw = Math.round(sw / cropFactor);
      const zoomedSh = Math.round(sh / cropFactor);
      sx += Math.round((sw - zoomedSw) / 2);
      sy += Math.round((sh - zoomedSh) / 2);
      sw = zoomedSw;
      sh = zoomedSh;
    }

    const blurStrength = getPortraitBlurFactor();
    const midLongSide = 480;
    const midW = tw >= th ? midLongSide : Math.max(180, Math.round(midLongSide * targetAspect));
    const midH = th > tw ? midLongSide : Math.max(180, Math.round(midLongSide / targetAspect));

    if (bokehMidCanvas.width !== midW || bokehMidCanvas.height !== midH) {
      bokehMidCanvas.width = midW;
      bokehMidCanvas.height = midH;
    }

    const blurPx = Math.max(2, Math.round((2 + blurStrength * 14) * (tw / 480)));

    return { vid, srcW, srcH, sx, sy, sw, sh, midW, midH, blurPx };
  }

  function punchOpticalFocusZone(targetCtx, tw, th, isMirrored, isStageSpotlight = false) {
    const rawFx = state.focusVisible ? state.lastFocusNorm.x : 0.5;
    const fx = (isMirrored ? 1 - rawFx : rawFx) * tw;
    const fy = (state.focusVisible ? state.lastFocusNorm.y : 0.46) * th;

    const minDim = Math.min(tw, th);
    const innerRadius = isStageSpotlight ? minDim * 0.28 : minDim * 0.25;
    const outerRadius = isStageSpotlight ? minDim * 0.56 : minDim * 0.64;

    targetCtx.save();
    targetCtx.globalCompositeOperation = 'destination-out';
    targetCtx.translate(fx, fy);
    targetCtx.scale(isStageSpotlight ? 0.90 : 0.92, isStageSpotlight ? 1.18 : 1.15);

    const grad = targetCtx.createRadialGradient(0, 0, innerRadius, 0, 0, outerRadius);
    grad.addColorStop(0.0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(isStageSpotlight ? 0.52 : 0.45, 'rgba(0, 0, 0, 0.96)');
    grad.addColorStop(isStageSpotlight ? 0.82 : 0.78, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

    targetCtx.fillStyle = grad;
    targetCtx.beginPath();
    targetCtx.arc(0, 0, outerRadius, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.restore();
  }

  function getSubjectLightingFilter(lightingMode) {
    switch (lightingMode) {
      case 'studio':
        return 'brightness(1.14) contrast(1.06) saturate(1.05)';
      case 'contour':
        return 'brightness(1.03) contrast(1.28) saturate(0.90)';
      case 'stage':
        return 'brightness(1.08) contrast(1.20) saturate(1.04)';
      case 'stage-mono':
        return 'grayscale(1) brightness(1.10) contrast(1.36)';
      case 'highkey-mono':
        return 'grayscale(1) brightness(1.24) contrast(1.18)';
      case 'natural':
      default:
        return 'none';
    }
  }

  function applyContourSubjectShading(ctx, tw, th, isMirrored) {
    const rawFx = state.focusVisible ? state.lastFocusNorm.x : 0.5;
    const fx = (isMirrored ? 1 - rawFx : rawFx) * tw;
    const fy = (state.focusVisible ? state.lastFocusNorm.y : 0.46) * th;
    const minDim = Math.min(tw, th);

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const grad = ctx.createRadialGradient(
      fx, fy, minDim * 0.14,
      fx, fy, Math.max(tw, th) * 0.58
    );
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.55, 'rgba(232, 232, 236, 1)');
    grad.addColorStop(1.0, 'rgba(148, 148, 156, 1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, tw, th);
    ctx.restore();
  }

  // Pratinjau Real-Time Tajam Native untuk Semua 6 Efek Portrait Lighting + Filter Warna
  function renderPortraitPreviewOverlay(targetCanvas, targetCtx) {
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    if (!tw || !th) return false;

    const { vid, srcW, srcH, sx, sy, sw, sh, midW, midH, blurPx } = computeBokehGeometry(tw, th);
    if (!vid || vid.readyState < 2) return false;

    const isMirrored = isFrontCameraActive();
    const lighting = state.portraitLighting;
    const isSolidBackdrop = lighting === 'stage' || lighting === 'stage-mono' || lighting === 'highkey-mono';

    const lightingFilter = getSubjectLightingFilter(lighting);
    dom.viewfinder.style.filter = buildCombinedVideoCssFilter(lightingFilter);

    targetCtx.save();
    targetCtx.globalCompositeOperation = 'source-over';
    targetCtx.clearRect(0, 0, tw, th);

    if (isSolidBackdrop) {
      targetCtx.fillStyle = lighting === 'highkey-mono' ? '#f7f7f8' : '#000000';
      targetCtx.fillRect(0, 0, tw, th);
    } else {
      const colorCss = getActiveColorFilterCss();
      const midBlur = `blur(${Math.max(2, Math.round(blurPx * (midW / tw)))}px)`;
      bokehMidCtx.save();
      bokehMidCtx.imageSmoothingEnabled = true;
      bokehMidCtx.imageSmoothingQuality = 'high';
      bokehMidCtx.filter = colorCss ? `${colorCss} ${midBlur}` : midBlur;
      if (isMirrored) {
        bokehMidCtx.translate(midW, 0);
        bokehMidCtx.scale(-1, 1);
      }
      const padX = Math.round(midW * 0.06);
      const padY = Math.round(midH * 0.06);
      bokehMidCtx.drawImage(vid, sx, sy, sw, sh, -padX, -padY, midW + padX * 2, midH + padY * 2);
      bokehMidCtx.restore();

      targetCtx.globalAlpha = 0.94;
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.drawImage(bokehMidCanvas, 0, 0, tw, th);
      targetCtx.globalAlpha = 1.0;

      if (lighting === 'contour') {
        targetCtx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        targetCtx.fillRect(0, 0, tw, th);
      }
    }

    if (state.hasValidPersonMask && segFeatherCanvas.width) {
      const scaleX = segFeatherCanvas.width / srcW;
      const scaleY = segFeatherCanvas.height / srcH;
      targetCtx.save();
      targetCtx.globalCompositeOperation = 'destination-out';
      if (isMirrored) {
        targetCtx.translate(tw, 0);
        targetCtx.scale(-1, 1);
      }
      const expandX = tw * 0.012;
      const expandY = th * 0.012;
      targetCtx.drawImage(
        segFeatherCanvas,
        sx * scaleX,
        sy * scaleY,
        sw * scaleX,
        sh * scaleY,
        -expandX,
        -expandY,
        tw + expandX * 2,
        th + expandY * 2
      );
      targetCtx.restore();
    } else {
      punchOpticalFocusZone(targetCtx, tw, th, isMirrored, isSolidBackdrop);
    }

    targetCtx.restore();
    return true;
  }

  // Hasil Jepretan Full HD (Tajam di subjek, bokeh Gaussian halus di latar belakang)
  function renderPortraitBokehToCanvas(targetCanvas, targetCtx, { includeVignette = true } = {}) {
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    if (!tw || !th) return false;

    if (portraitFgCanvas.width !== tw || portraitFgCanvas.height !== th) {
      portraitFgCanvas.width = tw;
      portraitFgCanvas.height = th;
    }

    if (!drawCroppedVideoFrame(portraitFgCanvas, portraitFgCtx, false)) return false;

    const { srcW, srcH, sx, sy, sw, sh, blurPx } = computeBokehGeometry(tw, th);
    const isMirroredCapture = shouldMirrorSavedSelfie();
    const lighting = state.portraitLighting;
    const isSolidBackdrop = lighting === 'stage' || lighting === 'stage-mono' || lighting === 'highkey-mono';

    targetCtx.save();
    if (isSolidBackdrop) {
      targetCtx.fillStyle = lighting === 'highkey-mono' ? '#f7f7f8' : '#000000';
      targetCtx.fillRect(0, 0, tw, th);
    } else {
      const padX = Math.round(tw * 0.06);
      const padY = Math.round(th * 0.06);
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'high';
      targetCtx.filter = `blur(${blurPx}px)`;
      targetCtx.drawImage(portraitFgCanvas, -padX, -padY, tw + padX * 2, th + padY * 2);
      targetCtx.filter = 'none';

      if (lighting === 'contour') {
        targetCtx.fillStyle = 'rgba(0, 0, 0, 0.34)';
        targetCtx.fillRect(0, 0, tw, th);
      }
    }
    targetCtx.restore();

    const subjFilter = getSubjectLightingFilter(lighting);
    if (subjFilter !== 'none') {
      if (lightingFxCanvas.width !== tw || lightingFxCanvas.height !== th) {
        lightingFxCanvas.width = tw;
        lightingFxCanvas.height = th;
      }
      lightingFxCtx.save();
      lightingFxCtx.clearRect(0, 0, tw, th);
      lightingFxCtx.filter = subjFilter;
      lightingFxCtx.drawImage(portraitFgCanvas, 0, 0, tw, th);
      lightingFxCtx.restore();

      portraitFgCtx.save();
      portraitFgCtx.globalCompositeOperation = 'copy';
      portraitFgCtx.drawImage(lightingFxCanvas, 0, 0, tw, th);
      portraitFgCtx.restore();

      if (lighting === 'contour') {
        applyContourSubjectShading(portraitFgCtx, tw, th, isMirroredCapture);
      }
    }

    if (state.hasValidPersonMask && segFeatherCanvas.width) {
      const scaleX = segFeatherCanvas.width / srcW;
      const scaleY = segFeatherCanvas.height / srcH;

      portraitFgCtx.save();
      portraitFgCtx.globalCompositeOperation = 'destination-in';
      portraitFgCtx.imageSmoothingEnabled = true;
      portraitFgCtx.imageSmoothingQuality = 'high';
      if (isMirroredCapture) {
        portraitFgCtx.translate(tw, 0);
        portraitFgCtx.scale(-1, 1);
      }
      const expandX = tw * 0.012;
      const expandY = th * 0.012;
      portraitFgCtx.drawImage(
        segFeatherCanvas,
        sx * scaleX,
        sy * scaleY,
        sw * scaleX,
        sh * scaleY,
        -expandX,
        -expandY,
        tw + expandX * 2,
        th + expandY * 2
      );
      portraitFgCtx.restore();

      targetCtx.drawImage(portraitFgCanvas, 0, 0, tw, th);
    } else {
      const rawFx = state.focusVisible ? state.lastFocusNorm.x : 0.5;
      const fx = (isMirroredCapture ? 1 - rawFx : rawFx) * tw;
      const fy = (state.focusVisible ? state.lastFocusNorm.y : 0.46) * th;
      const minDim = Math.min(tw, th);
      const innerRadius = isSolidBackdrop ? minDim * 0.28 : minDim * 0.25;
      const outerRadius = isSolidBackdrop ? minDim * 0.56 : minDim * 0.64;

      portraitFgCtx.save();
      portraitFgCtx.globalCompositeOperation = 'destination-in';
      portraitFgCtx.translate(fx, fy);
      portraitFgCtx.scale(isSolidBackdrop ? 0.90 : 0.92, isSolidBackdrop ? 1.18 : 1.15);

      const grad = portraitFgCtx.createRadialGradient(0, 0, innerRadius, 0, 0, outerRadius);
      grad.addColorStop(0.0, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(isSolidBackdrop ? 0.52 : 0.45, 'rgba(0, 0, 0, 0.96)');
      grad.addColorStop(isSolidBackdrop ? 0.82 : 0.78, 'rgba(0, 0, 0, 0.42)');
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

      portraitFgCtx.fillStyle = grad;
      portraitFgCtx.beginPath();
      portraitFgCtx.arc(0, 0, outerRadius, 0, Math.PI * 2);
      portraitFgCtx.fill();
      portraitFgCtx.restore();

      targetCtx.drawImage(portraitFgCanvas, 0, 0, tw, th);
    }

    if (includeVignette && !isSolidBackdrop) {
      const vignetteAlpha = lighting === 'contour' ? 0.34 : 0.22;
      const grad = targetCtx.createRadialGradient(
        tw / 2, th / 2, tw * 0.34,
        tw / 2, th / 2, Math.max(tw, th) * 0.76
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(0,0,0,${vignetteAlpha})`);
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, tw, th);
    }

    return true;
  }

  function startPortraitPreviewLoop() {
    if (state.portraitPreviewHandle !== null) return;
    ensurePortraitSegmenterLoaded();

    const vid = dom.viewfinder;
    const useRvfc = vid && typeof vid.requestVideoFrameCallback === 'function';
    state.portraitPreviewUseRvfc = useRvfc;

    const processFrame = (now) => {
      if (state.cameraMode !== 'portrait') {
        stopPortraitPreviewLoop();
        return;
      }

      if (!state.segmenterReady && !state.segmenterLoading) {
        ensurePortraitSegmenterLoaded();
      }

      const stage = dom.viewfinderStage;
      const canvas = dom.portraitPreviewCanvas;

      if (stage && canvas && portraitPreviewCtx && vid && vid.readyState >= 2) {
        if (state.segmenterReady && now - state.lastSegInferTs >= 60) {
          state.lastSegInferTs = now;
          updateSegmentationMaskFromVideo(now);
        }

        const maxPreviewSide = 640;
        const stageRatio = (stage.clientWidth || 3) / (stage.clientHeight || 4);
        const targetW = stageRatio >= 1 ? maxPreviewSide : Math.round(maxPreviewSide * stageRatio);
        const targetH = stageRatio < 1 ? maxPreviewSide : Math.round(maxPreviewSide / stageRatio);

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = Math.max(240, targetW);
          canvas.height = Math.max(240, targetH);
        }

        renderPortraitPreviewOverlay(canvas, portraitPreviewCtx);
        canvas.classList.remove('hidden');
      }

      if (state.cameraMode === 'portrait') {
        if (useRvfc) {
          state.portraitPreviewHandle = vid.requestVideoFrameCallback(processFrame);
        } else {
          state.portraitPreviewHandle = requestAnimationFrame(processFrame);
        }
      }
    };

    if (useRvfc) {
      state.portraitPreviewHandle = vid.requestVideoFrameCallback(processFrame);
    } else {
      state.portraitPreviewHandle = requestAnimationFrame(processFrame);
    }
  }

  function stopPortraitPreviewLoop() {
    if (state.portraitPreviewHandle !== null) {
      const vid = dom.viewfinder;
      if (state.portraitPreviewUseRvfc && vid && typeof vid.cancelVideoFrameCallback === 'function') {
        try { vid.cancelVideoFrameCallback(state.portraitPreviewHandle); } catch {}
      } else {
        cancelAnimationFrame(state.portraitPreviewHandle);
      }
      state.portraitPreviewHandle = null;
    }
    state.hasValidPersonMask = false;
    if (dom.viewfinder) {
      applyExposureVisualFilter();
    }
    if (dom.portraitPreviewCanvas) {
      dom.portraitPreviewCanvas.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // 1. Mode Kamera iPhone: POTRET (0) • FOTO (1) • VIDEO (2) + Lurus Tengah Shutter
  // --------------------------------------------------------------------------
  function triggerModeBlurTransition() {
    if (modeBlurTimer) {
      clearTimeout(modeBlurTimer);
      modeBlurTimer = null;
    }
    if (dom.modeBlurOverlay) dom.modeBlurOverlay.classList.add('active');
    if (dom.viewfinder) dom.viewfinder.classList.add('mode-blur-active');

    modeBlurTimer = setTimeout(() => {
      if (dom.modeBlurOverlay) dom.modeBlurOverlay.classList.remove('active');
      if (dom.viewfinder) dom.viewfinder.classList.remove('mode-blur-active');
      modeBlurTimer = null;
    }, 240);
  }

  function centerActiveModeItem() {
    if (!dom.modeCarousel || !dom.modeTrack) return;
    const activeBtn =
      dom.modeItems.find((b) => b.classList.contains('active')) || dom.modeItems[1];
    if (!activeBtn) return;

    const carouselCenter = dom.modeCarousel.clientWidth / 2;
    const itemCenter = activeBtn.offsetLeft + activeBtn.offsetWidth / 2;
    if (carouselCenter > 0 && itemCenter > 0) {
      const shiftX = Math.round((carouselCenter - itemCenter) * 10) / 10;
      dom.modeTrack.style.transform = `translate3d(${shiftX}px, 0, 0)`;
    }
  }

  function switchCameraMode(mode, { animateBlur = true, persist = true } = {}) {
    if (state.isRecordingVideo || state.isCapturing) return;
    if (state.isCountdownRunning) cancelCountdownTimer();
    const validMode = VALID_CAMERA_MODES.includes(mode) ? mode : 'photo';
    const prevMode = state.cameraMode;
    if (animateBlur && prevMode !== validMode) {
      triggerModeBlurTransition();
    }
    state.cameraMode = validMode;

    const indexMap = { portrait: 0, photo: 1, video: 2 };
    const idx = indexMap[validMode] ?? 1;

    dom.modeTrack.dataset.activeIndex = String(idx);
    dom.modeItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === validMode);
    });
    centerActiveModeItem();
    requestAnimationFrame(centerActiveModeItem);

    if (dom.cameraShell) dom.cameraShell.dataset.cameraMode = validMode;
    dom.viewfinderStage.dataset.cameraMode = validMode;
    dom.btnShutter.dataset.mode = validMode;
    closeTimerPicker();
    closeFilterPicker();

    if (!state.isRecordingVideo) {
      dom.videoTimerPill.classList.add('hidden');
      dom.videoTimerPill.classList.remove('recording');
    }

    if (validMode === 'portrait') {
      dom.portraitDepthOverlay.classList.remove('hidden');
      if (dom.portraitLightingDock) dom.portraitLightingDock.classList.remove('hidden');
      if (dom.btnPortraitAperture) dom.btnPortraitAperture.classList.remove('hidden');
      if (dom.btnTimer) dom.btnTimer.classList.remove('hidden');
      dom.btnRatio.classList.remove('hidden');
      dom.btnLiveToggle.classList.remove('hidden');
      updatePortraitApertureUI();
      centerActivePortraitLightingItem();
      requestAnimationFrame(centerActivePortraitLightingItem);
      startPortraitPreviewLoop();
    } else if (validMode === 'video') {
      stopPortraitPreviewLoop();
      dom.portraitDepthOverlay.classList.add('hidden');
      if (dom.portraitLightingDock) dom.portraitLightingDock.classList.add('hidden');
      if (dom.btnPortraitAperture) dom.btnPortraitAperture.classList.add('hidden');
      if (dom.apertureSliderTray) dom.apertureSliderTray.classList.add('hidden');
      if (dom.btnTimer) dom.btnTimer.classList.add('hidden');
      dom.videoTimerText.textContent = '00:00';
      dom.btnRatio.classList.add('hidden');
      dom.btnLiveToggle.classList.add('hidden');
    } else {
      stopPortraitPreviewLoop();
      dom.portraitDepthOverlay.classList.add('hidden');
      if (dom.portraitLightingDock) dom.portraitLightingDock.classList.add('hidden');
      if (dom.btnPortraitAperture) dom.btnPortraitAperture.classList.add('hidden');
      if (dom.apertureSliderTray) dom.apertureSliderTray.classList.add('hidden');
      if (dom.btnTimer) dom.btnTimer.classList.remove('hidden');
      dom.btnRatio.classList.remove('hidden');
      dom.btnLiveToggle.classList.remove('hidden');
    }
    applyExposureVisualFilter();
    updateLiveBadgePill();
    if (persist) saveCameraSettings();
  }

  // --------------------------------------------------------------------------
  // 2. Dimensi Foto & Video Murni (1080x1920 untuk Video 9:16) & Pengukur Cahaya
  // --------------------------------------------------------------------------
  function getAlignedCaptureSize(ratio) {
    if (state.cameraMode === 'video') return { width: 1080, height: 1920 };
    if (ratio === '1:1') return { width: 1088, height: 1088 };
    if (ratio === '9:16') return { width: 864, height: 1536 };
    return { width: 1088, height: 1440 };
  }

  function scoreCanvasBrightnessFast(canvasElem) {
    if (!canvasElem || !canvasElem.width || !canvasElem.height) return -1;
    microEvalCtx.drawImage(canvasElem, 0, 0, 16, 16);
    const data = microEvalCtx.getImageData(0, 0, 16, 16).data;
    let sum = 0;
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      sum += y + (y > 220 ? (y - 220) * 4 : 0);
    }
    return sum / 256;
  }

  function measureAmbientSceneBrightness() {
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth) return 128;
    microEvalCtx.drawImage(vid, 0, 0, 16, 16);
    const data = microEvalCtx.getImageData(0, 0, 16, 16).data;
    let lumaSum = 0;
    for (let i = 0; i < data.length; i += 4) {
      lumaSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    return lumaSum / 256;
  }

  function drawCroppedVideoFrame(targetCanvas, targetCtx, applyPortraitVignette = false) {
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) return false;

    const srcW = vid.videoWidth;
    const srcH = vid.videoHeight;
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    const targetAspect = tw / th;
    const sourceAspect = srcW / srcH;

    let sx = 0, sy = 0, sw = srcW, sh = srcH;
    if (sourceAspect > targetAspect) {
      sw = Math.round(srcH * targetAspect);
      sx = Math.round((srcW - sw) / 2);
    } else {
      sh = Math.round(srcW / targetAspect);
      sy = Math.round((srcH - sh) / 2);
    }

    const cropFactor = Math.max(1, state.digitalCropZoom);
    if (cropFactor > 1.01) {
      const zoomedSw = Math.round(sw / cropFactor);
      const zoomedSh = Math.round(sh / cropFactor);
      sx += Math.round((sw - zoomedSw) / 2);
      sy += Math.round((sh - zoomedSh) / 2);
      sw = zoomedSw;
      sh = zoomedSh;
    }

    targetCtx.save();
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';
    const combinedFilter = buildCombinedVideoCssFilter();
    if (combinedFilter) {
      targetCtx.filter = combinedFilter;
    }
    if (shouldMirrorSavedSelfie()) {
      targetCtx.translate(tw, 0);
      targetCtx.scale(-1, 1);
    }
    targetCtx.drawImage(vid, sx, sy, sw, sh, 0, 0, tw, th);
    targetCtx.restore();

    if (applyPortraitVignette) {
      const grad = targetCtx.createRadialGradient(
        tw / 2, th / 2, tw * 0.28,
        tw / 2, th / 2, Math.max(tw, th) * 0.72
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.34)');
      targetCtx.fillStyle = grad;
      targetCtx.fillRect(0, 0, tw, th);
    }

    return true;
  }

  function renderCapturedOutputFrame(targetCanvas, targetCtx, isPortrait) {
    if (isPortrait) {
      if (state.segmenterReady) {
        updateSegmentationMaskFromVideo(performance.now());
      }
      return renderPortraitBokehToCanvas(targetCanvas, targetCtx, { includeVignette: true });
    }
    return drawCroppedVideoFrame(targetCanvas, targetCtx, false);
  }

  // --------------------------------------------------------------------------
  // 3. Animasi Jembatan Perpindahan Lensa Fisik (0.6x <-> 1x) + Smooth Counter
  // --------------------------------------------------------------------------
  let lensDigitAnimRaf = null;

  function stopLensDigitAnimation() {
    if (lensDigitAnimRaf !== null) {
      cancelAnimationFrame(lensDigitAnimRaf);
      lensDigitAnimRaf = null;
    }
  }

  function animateZoomCounterOnly(fromZoom, toZoom, durationMs = 260) {
    stopLensDigitAnimation();
    const startTime = performance.now();

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = fromZoom + (toZoom - fromZoom) * eased;
      updateZoomUI(val);

      if (progress < 1) {
        lensDigitAnimRaf = requestAnimationFrame(tick);
      } else {
        lensDigitAnimRaf = null;
        updateZoomUI(toZoom);
      }
    };

    lensDigitAnimRaf = requestAnimationFrame(tick);
  }

  function beginLensMorphOverlay(direction) {
    const vid = dom.viewfinder;
    const canvas = dom.lensTransitionCanvas;
    if (!vid || vid.readyState < 2 || !vid.videoWidth) return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    transCtx.save();
    const combinedFilter = buildCombinedVideoCssFilter();
    if (combinedFilter) transCtx.filter = combinedFilter;
    transCtx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    transCtx.restore();

    canvas.style.transition = 'none';
    canvas.style.opacity = '1';
    canvas.style.transform = 'scale(1)';
    canvas.classList.remove('morph-zoom-in', 'morph-zoom-out');
    canvas.classList.add('active');
    void canvas.offsetWidth;

    canvas.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease';
    if (direction === 'in') {
      canvas.style.transform = 'scale(1.55)';
    } else {
      canvas.style.transform = 'scale(0.68)';
    }
  }

  function finishLensMorphOverlay() {
    const canvas = dom.lensTransitionCanvas;
    requestAnimationFrame(() => {
      canvas.style.opacity = '0';
      setTimeout(() => {
        canvas.classList.remove('active', 'morph-zoom-in', 'morph-zoom-out');
        canvas.style.transition = '';
        canvas.style.transform = '';
        canvas.style.opacity = '';
      }, 250);
    });
  }

  // --------------------------------------------------------------------------
  // 4. Pembukaan Kamera Full HD Seimbang & Kontrol UI Tombol Flash Bulat & Timer
  // --------------------------------------------------------------------------
  function stopCurrentStream({ preserveRecordingState = false } = {}) {
    stopPortraitPreviewLoop();
    if (!preserveRecordingState) {
      resetFocusAndExposureState();
    }
    if (state.stream) {
      state.stream.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      state.stream = null;
      state.videoTrack = null;
    }
    if (dom.viewfinder) {
      dom.viewfinder.srcObject = null;
    }
  }

  function isStreamAliveOnSensor(targetDeviceId) {
    if (!state.stream || !state.videoTrack || state.videoTrack.readyState !== 'live') return false;
    if (!targetDeviceId) return true;
    const currentId = state.videoTrack.getSettings ? state.videoTrack.getSettings().deviceId : null;
    return currentId === targetDeviceId;
  }

  function setFlashModeUI(newMode, { persist = true } = {}) {
    const validMode = VALID_FLASH_MODES.includes(newMode) ? newMode : 'off';
    state.flashMode = validMode;
    dom.btnFlash.dataset.mode = validMode;
    dom.btnFlash.innerHTML = FLASH_ICONS[validMode] || FLASH_ICONS.off;
    dom.flashOptBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.flashVal === validMode);
    });
    updateFlashButtonAvailability();
    if (persist) saveCameraSettings();
  }

  function setTimerSecondsUI(seconds, { persist = true } = {}) {
    const rawVal = Number(seconds) || 0;
    const val = VALID_TIMERS.includes(rawVal) ? rawVal : 0;
    state.timerSeconds = val;
    if (dom.btnTimer) {
      dom.btnTimer.dataset.timer = String(val);
      if (val > 0) {
        dom.btnTimer.classList.add('active');
        dom.btnTimer.innerHTML = `<span class="circle-btn-text">${val}d</span>`;
      } else {
        dom.btnTimer.classList.remove('active');
        dom.btnTimer.innerHTML = TIMER_ICON_OFF;
      }
    }

    dom.timerOptBtns.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.timerVal) === val);
    });
    if (persist) saveCameraSettings();
  }

  function closeTimerPicker() {
    if (dom.timerPickerTray) {
      dom.timerPickerTray.classList.add('hidden');
    }
  }

  function cancelCountdownTimer() {
    if (state.countdownTimerId) {
      clearTimeout(state.countdownTimerId);
      state.countdownTimerId = null;
    }
    state.isCountdownRunning = false;
    if (dom.countdownOverlay) {
      dom.countdownOverlay.classList.add('hidden');
      dom.countdownOverlay.setAttribute('aria-hidden', 'true');
    }
    if (dom.btnShutter) {
      dom.btnShutter.classList.remove('counting');
    }
  }

  function startCountdownBeforeCapture(seconds) {
    if (state.isCountdownRunning || state.isCapturing) return;
    state.isCountdownRunning = true;
    if (dom.btnShutter) dom.btnShutter.classList.add('counting');
    if (dom.countdownOverlay) {
      dom.countdownOverlay.classList.remove('hidden');
      dom.countdownOverlay.setAttribute('aria-hidden', 'false');
    }

    let remaining = seconds;
    const stepCountdown = () => {
      if (!state.isCountdownRunning) return;

      if (remaining <= 0) {
        cancelCountdownTimer();
        handlePhotoOrPortraitCapture();
        return;
      }

      if (dom.countdownNumber) {
        dom.countdownNumber.textContent = String(remaining);
        dom.countdownNumber.style.animation = 'none';
        void dom.countdownNumber.offsetWidth;
        dom.countdownNumber.style.animation = '';
      }

      triggerHaptic(remaining === 1 ? 22 : 10);
      playShutterAudioEffect(remaining === 1 ? 'timer-final' : 'timer-tick');

      remaining -= 1;
      state.countdownTimerId = setTimeout(stepCountdown, 1000);
    };

    stepCountdown();
  }

  function updateFlashButtonAvailability() {
    const isRear = !isFrontCameraActive();
    const isUltrawideActive = isRear && state.currentZoom < 0.98;
    const flashUnavailable = isUltrawideActive || (isRear && !state.supportsTorch);

    dom.btnFlash.classList.toggle('disabled-lens', flashUnavailable);
    dom.btnFlash.disabled = flashUnavailable;

    if (flashUnavailable) {
      dom.btnFlash.classList.remove('active');
      dom.flashPickerTray.classList.add('hidden');
    } else {
      dom.btnFlash.classList.toggle('active', state.flashMode !== 'off');
    }
  }

  async function startCamera({ deviceId = null, targetZoom = 1.0 } = {}) {
    state.currentZoom = targetZoom;
    dom.cameraFallback.classList.add('hidden');

    if (state.facingMode === 'environment' && !deviceId) {
      await resolveRearDeviceIdsWithoutOpeningStream();
    }

    if (state.facingMode === 'environment' && !hasUltrawideSupport() && state.currentZoom < 1.0) {
      state.currentZoom = 1.0;
    }

    let chosenDeviceId = deviceId;
    if (!chosenDeviceId && state.facingMode === 'environment') {
      if (state.currentZoom < 1.0 && state.ultrawideDeviceId) {
        chosenDeviceId = state.ultrawideDeviceId;
      } else if (state.mainRearDeviceId) {
        chosenDeviceId = state.mainRearDeviceId;
      }
    }

    stopCurrentStream({ preserveRecordingState: state.isRecordingVideo });

    const baseConstraints = {
      width: { ideal: 1920 },
      height: { ideal: 1440 },
      frameRate: { ideal: 30, max: 60 }
    };
    if (chosenDeviceId) {
      baseConstraints.deviceId = { exact: chosenDeviceId };
    } else {
      baseConstraints.facingMode = { ideal: state.facingMode };
    }

    let stream = null;
    try {
      stream = await Promise.race([
        navigator.mediaDevices.getUserMedia({ video: baseConstraints, audio: false }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 1800))
      ]);
    } catch {
      try {
        const fallbackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 960 }
        };
        if (chosenDeviceId) fallbackConstraints.deviceId = { exact: chosenDeviceId };
        else fallbackConstraints.facingMode = { ideal: state.facingMode };

        stream = await navigator.mediaDevices.getUserMedia({
          video: fallbackConstraints,
          audio: false
        });
      } catch {
        dom.fallbackMessage.textContent = 'Kamera belum diizinkan atau sedang dipakai aplikasi lain.';
        dom.cameraFallback.classList.remove('hidden');
        return false;
      }
    }

    state.stream = stream;
    state.videoTrack = stream.getVideoTracks()[0] || null;
    if (state.videoTrack && typeof state.videoTrack.getSettings === 'function') {
      const actualFacing = state.videoTrack.getSettings().facingMode;
      if (actualFacing === 'user' || actualFacing === 'environment') {
        state.facingMode = actualFacing;
      }
    }
    dom.viewfinder.srcObject = stream;

    try { await dom.viewfinder.play(); } catch {}

    if (state.facingMode === 'environment' && !state.savedProfile) {
      await calibrateRearSensorsFirstTime();
      if (
        state.mainRearDeviceId &&
        state.videoTrack &&
        state.videoTrack.getSettings().deviceId !== state.mainRearDeviceId
      ) {
        return startCamera({ deviceId: state.mainRearDeviceId, targetZoom: Math.max(1.0, state.currentZoom) });
      }
    }

    state.supportsTorch = false;
    state.supportsZoom = false;
    state.focusCaps = {
      focusModes: [],
      exposureModes: [],
      pointsOfInterest: false,
      exposureRange: null,
      focusDistanceRange: null
    };

    if (state.videoTrack && typeof state.videoTrack.getCapabilities === 'function') {
      const caps = state.videoTrack.getCapabilities();
      state.supportsTorch = Boolean(caps.torch);
      if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
        state.supportsZoom = true;
        state.zoomRange = { min: caps.zoom.min, max: caps.zoom.max };
      }
      if (Array.isArray(caps.focusMode)) {
        state.focusCaps.focusModes = caps.focusMode;
      }
      if (Array.isArray(caps.exposureMode)) {
        state.focusCaps.exposureModes = caps.exposureMode;
      }
      if (caps.pointsOfInterest) {
        state.focusCaps.pointsOfInterest = true;
      }
      if (
        caps.exposureCompensation &&
        typeof caps.exposureCompensation.min === 'number' &&
        typeof caps.exposureCompensation.max === 'number'
      ) {
        state.focusCaps.exposureRange = {
          min: caps.exposureCompensation.min,
          max: caps.exposureCompensation.max
        };
      }
      if (
        caps.focusDistance &&
        typeof caps.focusDistance.min === 'number' &&
        typeof caps.focusDistance.max === 'number'
      ) {
        state.focusCaps.focusDistanceRange = {
          min: caps.focusDistance.min,
          max: caps.focusDistance.max
        };
      }
    }

    const minAllowed = getMinAllowedZoom();
    if (state.currentZoom < minAllowed) {
      state.currentZoom = minAllowed;
    }
    dom.zoomRangeInput.min = minAllowed.toFixed(1);

    await applySmoothZoom(state.currentZoom);
    updateZoomUI(state.currentZoom);
    updateFlashButtonAvailability();
    updateLiveBadgePill();
    applyExposureVisualFilter();

    if (state.isRecordingVideo && state.flashMode === 'on' && !dom.btnFlash.disabled) {
      setTorch(true);
    }

    if (state.cameraMode === 'portrait') {
      startPortraitPreviewLoop();
    }

    return true;
  }

  function animateZoomTo(targetZoom, durationMs = 240) {
    if (state.zoomAnimRaf) {
      cancelAnimationFrame(state.zoomAnimRaf);
      state.zoomAnimRaf = null;
    }

    const startZoom = state.currentZoom;
    if (Math.abs(targetZoom - startZoom) < 0.01) {
      state.currentZoom = targetZoom;
      applySmoothZoom(targetZoom);
      updateZoomUI(targetZoom);
      updateFlashButtonAvailability();
      return;
    }

    const startTime = performance.now();
    let hwBusy = false;

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const interpolated = startZoom + (targetZoom - startZoom) * eased;

      state.currentZoom = interpolated;
      updateZoomUI(interpolated);

      if (!hwBusy || progress === 1) {
        hwBusy = true;
        applySmoothZoom(interpolated).finally(() => {
          hwBusy = false;
        });
      }

      if (progress < 1) {
        state.zoomAnimRaf = requestAnimationFrame(step);
      } else {
        state.currentZoom = targetZoom;
        state.zoomAnimRaf = null;
        applySmoothZoom(targetZoom);
        updateZoomUI(targetZoom);
        updateFlashButtonAvailability();
      }
    };

    state.zoomAnimRaf = requestAnimationFrame(step);
  }

  async function setZoomLevel(newZoom, { animated = true, showSlider = false } = {}) {
    if (state.isSwitchingLens) return;
    const minZoom = getMinAllowedZoom();
    const clampedZoom = Math.max(minZoom, Math.min(5.0, Math.round(newZoom * 10) / 10));

    if (showSlider) revealZoomSliderTemporarily();

    if (!isFrontCameraActive() && hasUltrawideSupport() && state.ultrawideDeviceId && state.mainRearDeviceId) {
      const needsUltrawide = clampedZoom < 1.0;
      const targetSensorId = needsUltrawide ? state.ultrawideDeviceId : state.mainRearDeviceId;

      if (!isStreamAliveOnSensor(targetSensorId)) {
        if (state.zoomAnimRaf) {
          cancelAnimationFrame(state.zoomAnimRaf);
          state.zoomAnimRaf = null;
        }
        state.isSwitchingLens = true;
        const startZoomVal = state.currentZoom;

        try {
          beginLensMorphOverlay(needsUltrawide ? 'out' : 'in');
          animateZoomCounterOnly(startZoomVal, clampedZoom, 280);
          await startCamera({ deviceId: targetSensorId, targetZoom: clampedZoom });
          stopLensDigitAnimation();
          updateZoomUI(clampedZoom);
          finishLensMorphOverlay();
        } finally {
          state.isSwitchingLens = false;
        }
        return;
      }
    }

    if (animated) {
      animateZoomTo(clampedZoom, 250);
    } else {
      if (state.zoomAnimRaf) {
        cancelAnimationFrame(state.zoomAnimRaf);
        state.zoomAnimRaf = null;
      }
      state.currentZoom = clampedZoom;
      await applySmoothZoom(clampedZoom);
      updateZoomUI(clampedZoom);
      updateFlashButtonAvailability();
    }
  }

  async function applySmoothZoom(zoomValue) {
    if (!state.videoTrack) return;

    dom.viewfinder.style.transition = 'none';

    const mirrorPrefix = isFrontCameraActive() ? 'scaleX(-1) ' : '';
    const effectiveZoom = (zoomValue < 1.0 && state.ultrawideDeviceId) ? 1.0 : zoomValue;

    if (state.supportsZoom && (effectiveZoom >= 1.0 || state.zoomRange.min < 0.95)) {
      const hwZoom = Math.max(state.zoomRange.min, Math.min(state.zoomRange.max, effectiveZoom));
      const leftoverDigital = effectiveZoom > hwZoom ? effectiveZoom / hwZoom : 1.0;
      state.digitalCropZoom = leftoverDigital;

      try {
        await state.videoTrack.applyConstraints({ advanced: [{ zoom: hwZoom }] });
        dom.viewfinder.style.transform = `${mirrorPrefix}scale(${leftoverDigital.toFixed(3)})`;
        return;
      } catch {}
    }

    const visualScale = effectiveZoom >= 1.0 ? effectiveZoom : 1.0;
    state.digitalCropZoom = visualScale;
    dom.viewfinder.style.transform = `${mirrorPrefix}scale(${visualScale.toFixed(3)})`;
  }

  function updateZoomUI(displayZoom = state.currentZoom) {
    const z = displayZoom;
    const isSelfie = isFrontCameraActive();
    const showUltrawideBtn = !isSelfie && hasUltrawideSupport();
    const formatted = `${z.toFixed(1)}x`;

    dom.btnLens06.classList.toggle('hidden', !showUltrawideBtn);
    dom.zoomRangeInput.min = getMinAllowedZoom().toFixed(1);

    dom.lensStatusBadge.textContent = isSelfie && Math.abs(z - 1.0) < 0.05 ? 'DEPAN' : formatted;
    dom.zoomSliderValue.textContent = z.toFixed(1);
    dom.zoomRangeInput.value = z.toFixed(1);

    [dom.btnLens06, dom.btnLens10, dom.btnLens20].forEach((b) => b.classList.remove('active'));
    dom.btnLens06.textContent = '0.6';
    dom.btnLens10.textContent = '1';
    dom.btnLens20.textContent = '2';

    if (showUltrawideBtn && z < 0.98) {
      dom.btnLens06.classList.add('active');
      dom.btnLens06.textContent = `${z.toFixed(1)}x`;
    } else if (z >= 1.98) {
      dom.btnLens20.classList.add('active');
      dom.btnLens20.textContent = `${z.toFixed(1)}x`;
    } else {
      dom.btnLens10.classList.add('active');
      dom.btnLens10.textContent = `${z.toFixed(1)}x`;
    }
  }

  function revealZoomSliderTemporarily() {
    if (dom.apertureSliderTray) dom.apertureSliderTray.classList.add('hidden');
    dom.zoomSliderTray.classList.remove('hidden');
    clearTimeout(state.zoomTrayHideTimer);
    state.zoomTrayHideTimer = setTimeout(() => {
      dom.zoomSliderTray.classList.add('hidden');
    }, 2600);
  }

  // --------------------------------------------------------------------------
  // 5. Live Photo Recorder (Sinkron Rasio/Mirror/Potret Lighting/Filter)
  // --------------------------------------------------------------------------
  async function setTorch(enabled) {
    if (isFrontCameraActive()) {
      dom.retinaFlashOverlay.classList.toggle('active', enabled);
      return;
    }
    if (!state.videoTrack || !state.supportsTorch) return;
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ torch: Boolean(enabled) }] });
    } catch {}
  }

  function captureBestPeakStill(isPortrait, bestScoreSoFar) {
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = dom.bufferCanvas.width;
    tempCanvas.height = dom.bufferCanvas.height;
    const tempCtx = tempCanvas.getContext('2d', { alpha: false });

    if (!renderCapturedOutputFrame(tempCanvas, tempCtx, isPortrait)) return bestScoreSoFar;

    const score = scoreCanvasBrightnessFast(tempCanvas);
    if (score >= bestScoreSoFar) {
      bufferCtx.drawImage(tempCanvas, 0, 0);
      return score;
    }
    return bestScoreSoFar;
  }

  function startHardwareLiveClipRecorder(captureSize, isPortrait) {
    if (!state.stream || !window.MediaRecorder) return null;

    const needsProcessedTrack =
      state.aspectRatio !== '3:4' ||
      isFrontCameraActive() ||
      state.digitalCropZoom > 1.02 ||
      isPortrait ||
      state.activeFilter !== 'none' ||
      (!state.focusCaps.exposureRange && Math.abs(state.exposureBias) >= 0.02);
    let targetStream = state.stream;
    let cleanupProcessed = null;

    if (needsProcessedTrack) {
      const liveCanvas = document.createElement('canvas');
      const maxDim = isPortrait ? 540 : 960;
      const scale = Math.min(1, maxDim / Math.max(captureSize.width, captureSize.height));
      liveCanvas.width = Math.max(2, Math.floor((captureSize.width * scale) / 2) * 2);
      liveCanvas.height = Math.max(2, Math.floor((captureSize.height * scale) / 2) * 2);
      const liveCtx = liveCanvas.getContext('2d', { alpha: false, desynchronized: true });

      renderCapturedOutputFrame(liveCanvas, liveCtx, isPortrait);
      const canvasStream = liveCanvas.captureStream(30);
      let active = true;
      let frameHandle = null;

      const vid = dom.viewfinder;
      if (typeof vid.requestVideoFrameCallback === 'function') {
        const pump = () => {
          if (!active) return;
          renderCapturedOutputFrame(liveCanvas, liveCtx, isPortrait);
          frameHandle = vid.requestVideoFrameCallback(pump);
        };
        frameHandle = vid.requestVideoFrameCallback(pump);
      } else {
        frameHandle = setInterval(() => {
          if (active) renderCapturedOutputFrame(liveCanvas, liveCtx, isPortrait);
        }, 33);
      }

      targetStream = canvasStream;
      cleanupProcessed = () => {
        active = false;
        if (frameHandle !== null) {
          if (typeof vid.cancelVideoFrameCallback === 'function') {
            try { vid.cancelVideoFrameCallback(frameHandle); } catch {}
          }
          clearInterval(frameHandle);
        }
        canvasStream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
      };
    }

    const mimeCandidates = [
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const chunks = [];

    let recorder = null;
    try {
      const opts = { videoBitsPerSecond: 6_000_000 };
      if (mimeType) opts.mimeType = mimeType;
      recorder = new MediaRecorder(targetStream, opts);
    } catch {
      if (cleanupProcessed) cleanupProcessed();
      return null;
    }

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const startedAt = performance.now();
    recorder.start(80);

    return {
      stopAndGetBlob: () =>
        new Promise((resolve) => {
          recorder.onstop = () => {
            if (cleanupProcessed) cleanupProcessed();
            const durationMs = Math.max(400, performance.now() - startedAt);
            if (chunks.length === 0) {
              resolve(null);
              return;
            }
            const blob = new Blob(chunks, { type: recorder.mimeType || 'video/mp4' });
            resolve({ blob, durationMs });
          };
          if (recorder.state !== 'inactive') {
            recorder.stop();
          } else {
            if (cleanupProcessed) cleanupProcessed();
            resolve(null);
          }
        })
    };
  }

  function buildAndroidMotionPhotoJpg(stillJpegBytes, mp4Bytes, presentationTimestampUs) {
    let eoiPos = stillJpegBytes.length;
    for (let i = stillJpegBytes.length - 2; i >= 2; i--) {
      if (stillJpegBytes[i] === 0xff && stillJpegBytes[i + 1] === 0xd9) {
        eoiPos = i + 2;
        break;
      }
    }
    const cleanJpeg = stillJpegBytes.subarray(0, eoiPos);

    const enc = new TextEncoder();
    const samsungMarker = enc.encode('MotionPhoto_Data');
    const mp4LengthWithMarker = samsungMarker.byteLength + mp4Bytes.byteLength;

    const xmpNamespace = 'http://ns.adobe.com/xap/1.0/\0';
    const xmpXml =
      `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>` +
      `<x:xmpmeta xmlns:x="adobe:ns:meta/">` +
      `<rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
      `<rdf:Description rdf:about="" ` +
      `xmlns:GCamera="http://ns.google.com/photos/1.0/camera/" ` +
      `xmlns:Container="http://ns.google.com/photos/1.0/container/" ` +
      `xmlns:Item="http://ns.google.com/photos/1.0/container/item/" ` +
      `GCamera:MotionPhoto="1" GCamera:MotionPhotoVersion="1" ` +
      `GCamera:MotionPhotoPresentationTimestampUs="${presentationTimestampUs}" ` +
      `GCamera:MicroVideo="1" GCamera:MicroVideoVersion="1" ` +
      `GCamera:MicroVideoOffset="${mp4Bytes.byteLength}" ` +
      `GCamera:MicroVideoPresentationTimestampUs="${presentationTimestampUs}">` +
      `<Container:Directory><rdf:Seq>` +
      `<rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="image/jpeg" Item:Semantic="Primary" Item:Length="0" Item:Padding="0"/></rdf:li>` +
      `<rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="video/mp4" Item:Semantic="MotionPhoto" Item:Length="${mp4Bytes.byteLength}" Item:Padding="${samsungMarker.byteLength}"/></rdf:li>` +
      `</rdf:Seq></Container:Directory>` +
      `</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;

    const nsBytes = enc.encode(xmpNamespace);
    const xmlBytes = enc.encode(xmpXml);
    const payloadLen = 2 + nsBytes.length + xmlBytes.length;

    const app1 = new Uint8Array(2 + payloadLen);
    app1[0] = 0xff;
    app1[1] = 0xe1;
    app1[2] = (payloadLen >> 8) & 0xff;
    app1[3] = payloadLen & 0xff;
    app1.set(nsBytes, 4);
    app1.set(xmlBytes, 4 + nsBytes.length);

    const body = cleanJpeg.subarray(2);
    const output = new Uint8Array(2 + app1.length + body.length + mp4LengthWithMarker);
    let offset = 0;
    output[0] = 0xff;
    output[1] = 0xd8;
    offset += 2;
    output.set(app1, offset);
    offset += app1.length;
    output.set(body, offset);
    offset += body.length;
    output.set(samsungMarker, offset);
    offset += samsungMarker.length;
    output.set(mp4Bytes, offset);

    return new Blob([output], { type: 'image/jpeg' });
  }

  // --------------------------------------------------------------------------
  // 6. Perekaman VIDEO Ringan (Sinkron Lensa 0.6x <-> 1x + Smart Frame Sync + Filter)
  // --------------------------------------------------------------------------
  function getStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  }

  function buildLightweight9x16VideoTrack() {
    const canSwitchPhysicalRearLens =
      !isFrontCameraActive() &&
      hasUltrawideSupport() &&
      Boolean(state.ultrawideDeviceId) &&
      Boolean(state.mainRearDeviceId);

    if (
      !canSwitchPhysicalRearLens &&
      typeof window.MediaStreamTrackProcessor === 'function' &&
      typeof window.MediaStreamTrackGenerator === 'function' &&
      !isFrontCameraActive() &&
      state.digitalCropZoom <= 1.02 &&
      state.activeFilter === 'none' &&
      (state.focusCaps.exposureRange || Math.abs(state.exposureBias) < 0.02) &&
      state.videoTrack
    ) {
      try {
        const processor = new MediaStreamTrackProcessor({ track: state.videoTrack });
        const generator = new MediaStreamTrackGenerator({ kind: 'video' });
        const abortCtrl = new AbortController();

        const transformer = new TransformStream({
          transform(frame, controller) {
            try {
              const srcW = frame.displayWidth || frame.codedWidth;
              const srcH = frame.displayHeight || frame.codedHeight;
              const targetAspect = 9 / 16;
              let cw = srcW;
              let ch = srcH;
              if (srcW / srcH > targetAspect) {
                cw = Math.floor((srcH * targetAspect) / 2) * 2;
              } else {
                ch = Math.floor((srcW / targetAspect) / 2) * 2;
              }
              const cx = Math.floor((srcW - cw) / 4) * 2;
              const cy = Math.floor((srcH - ch) / 4) * 2;

              const cropped = new VideoFrame(frame, {
                visibleRect: { x: cx, y: cy, width: cw, height: ch }
              });
              frame.close();
              controller.enqueue(cropped);
            } catch {
              controller.enqueue(frame);
            }
          }
        });

        processor.readable
          .pipeThrough(transformer, { signal: abortCtrl.signal })
          .pipeTo(generator.writable, { signal: abortCtrl.signal })
          .catch(() => {});

        return {
          track: generator,
          cleanup: () => {
            try { abortCtrl.abort(); } catch {}
            try { generator.stop(); } catch {}
          }
        };
      } catch {}
    }

    const vidSize = getAlignedCaptureSize('9:16');
    const recCanvas = dom.videoRecordCanvas;
    recCanvas.width = vidSize.width;
    recCanvas.height = vidSize.height;
    drawCroppedVideoFrame(recCanvas, videoRecordCtx, false);

    const canvasStream = recCanvas.captureStream(30);
    const canvasTrack = canvasStream.getVideoTracks()[0];
    let active = true;

    const vid = dom.viewfinder;
    const renderLatestVideoFrame = () => {
      if (!drawCroppedVideoFrame(recCanvas, videoRecordCtx, false)) {
        const transCanvas = dom.lensTransitionCanvas;
        if (transCanvas && transCanvas.classList.contains('active') && transCanvas.width > 0 && transCanvas.height > 0) {
          const srcW = transCanvas.width;
          const srcH = transCanvas.height;
          const tw = recCanvas.width;
          const th = recCanvas.height;
          const targetAspect = tw / th;
          const sourceAspect = srcW / srcH;

          let sx = 0, sy = 0, sw = srcW, sh = srcH;
          if (sourceAspect > targetAspect) {
            sw = Math.round(srcH * targetAspect);
            sx = Math.round((srcW - sw) / 2);
          } else {
            sh = Math.round(srcW / targetAspect);
            sy = Math.round((srcH - sh) / 2);
          }
          videoRecordCtx.drawImage(transCanvas, sx, sy, sw, sh, 0, 0, tw, th);
        }
      }
    };

    state.videoRenderHandle = setInterval(() => {
      if (active) renderLatestVideoFrame();
    }, 33);

    return {
      track: canvasTrack,
      cleanup: () => {
        active = false;
        if (state.videoRenderHandle !== null) {
          clearInterval(state.videoRenderHandle);
          state.videoRenderHandle = null;
        }
        canvasStream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
      }
    };
  }

  async function startVideoRecording() {
    if (!state.stream || state.isRecordingVideo) return;
    dom.flashPickerTray.classList.add('hidden');
    closeFilterPicker();
    closeTimerPicker();
    triggerHaptic(18);
    playShutterAudioEffect('video-start');

    if (state.flashMode === 'on' && !dom.btnFlash.disabled) {
      setTorch(true);
    }

    let audioTracks = [];
    try {
      state.audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      audioTracks = state.audioStream.getAudioTracks();
    } catch {
      state.audioStream = null;
    }

    const pipeline = buildLightweight9x16VideoTrack();
    state.videoStreamCleanup = pipeline.cleanup;

    const recordStream = new MediaStream([pipeline.track, ...audioTracks]);

    const mimeCandidates = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm'
    ];
    const supportedMime = mimeCandidates.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';

    state.recordedChunks = [];
    try {
      const options = { videoBitsPerSecond: 12_000_000 };
      if (supportedMime) options.mimeType = supportedMime;
      state.mediaRecorder = new MediaRecorder(recordStream, options);
    } catch {
      if (state.videoStreamCleanup) {
        state.videoStreamCleanup();
        state.videoStreamCleanup = null;
      }
      return;
    }

    state.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.recordedChunks.push(e.data);
    };

    state.mediaRecorder.onstop = async () => {
      if (state.videoStreamCleanup) {
        state.videoStreamCleanup();
        state.videoStreamCleanup = null;
      }
      setTorch(false);
      if (state.audioStream) {
        state.audioStream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        state.audioStream = null;
      }

      const isMp4 = (state.mediaRecorder.mimeType || '').includes('mp4');
      const ext = isMp4 ? 'mp4' : 'webm';
      const blob = new Blob(state.recordedChunks, { type: state.mediaRecorder.mimeType || 'video/mp4' });

      const vidSize = getAlignedCaptureSize('9:16');
      dom.bufferCanvas.width = vidSize.width;
      dom.bufferCanvas.height = vidSize.height;
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, false);
      const thumbDataUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.92);
      const compactThumbUrl = createCompactThumbnailFromCanvas(dom.bufferCanvas) || thumbDataUrl;

      const filterSuffix = state.activeFilter !== 'none' ? ` • Filter ${getActiveColorFilterLabel()}` : '';
      const fileName = `MyJepret_VID_${getStamp()}.${ext}`;
      const record = {
        id: `vid_${Date.now()}`,
        createdAt: Date.now(),
        fileName,
        blob,
        thumbDataUrl,
        compactThumbUrl,
        mp4Blob: blob,
        isMotion: false,
        isPureVideo: true,
        badgeText: 'VID',
        metaText: `Video MyJepret 9:16 FHD (${ext.toUpperCase()})${filterSuffix} • ${(blob.size / (1024 * 1024)).toFixed(2)} MB`
      };

      await saveMediaToLocalGallery(record);
    };

    state.isRecordingVideo = true;
    state.videoSeconds = 0;
    if (dom.cameraShell) dom.cameraShell.dataset.recording = 'true';
    dom.btnShutter.classList.add('recording');
    dom.videoTimerText.textContent = '00:00';
    dom.videoTimerPill.classList.remove('hidden');
    dom.videoTimerPill.classList.add('recording');

    state.videoTimerInterval = setInterval(() => {
      state.videoSeconds += 1;
      const mins = String(Math.floor(state.videoSeconds / 60)).padStart(2, '0');
      const secs = String(state.videoSeconds % 60).padStart(2, '0');
      dom.videoTimerText.textContent = `${mins}:${secs}`;
    }, 1000);

    state.mediaRecorder.start();
  }

  function stopVideoRecording() {
    if (!state.isRecordingVideo) return;
    triggerHaptic([14, 40, 14]);
    playShutterAudioEffect('video-stop');
    state.isRecordingVideo = false;
    if (dom.cameraShell) dom.cameraShell.dataset.recording = 'false';
    clearInterval(state.videoTimerInterval);
    dom.btnShutter.classList.remove('recording');
    dom.videoTimerPill.classList.remove('recording');
    dom.videoTimerPill.classList.add('hidden');
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      state.mediaRecorder.stop();
    }
  }

  async function handlePhotoOrPortraitCapture() {
    if (state.isCapturing) return;
    dom.flashPickerTray.classList.add('hidden');
    closeFilterPicker();
    closeTimerPicker();
    triggerHaptic(18);
    playShutterAudioEffect('photo');
    state.isCapturing = true;
    dom.btnShutter.classList.add('capturing');

    const size = getAlignedCaptureSize(state.aspectRatio);
    dom.bufferCanvas.width = size.width;
    dom.bufferCanvas.height = size.height;
    const isPortrait = state.cameraMode === 'portrait';

    const hardwareCapable =
      !dom.btnFlash.disabled &&
      (isFrontCameraActive() || state.supportsTorch);

    let shouldTriggerFlash = false;
    if (hardwareCapable && state.flashMode !== 'off') {
      if (state.flashMode === 'on') {
        shouldTriggerFlash = true;
      } else if (state.flashMode === 'auto') {
        const ambientLuma = measureAmbientSceneBrightness();
        shouldTriggerFlash = ambientLuma < 88;
      }
    }

    const liveRecorder = state.liveEnabled ? startHardwareLiveClipRecorder(size, isPortrait) : null;
    const liveStartTs = performance.now();
    let bestScore = -1;
    let peakOffsetMs = 600;

    try {
      renderCapturedOutputFrame(dom.bufferCanvas, bufferCtx, isPortrait);
      bestScore = scoreCanvasBrightnessFast(dom.bufferCanvas);

      if (!shouldTriggerFlash) {
        peakOffsetMs = Math.max(150, performance.now() - liveStartTs);
        if (state.liveEnabled) {
          await sleep(1750);
        } else {
          await sleep(80);
        }
      } else {
        if (state.liveEnabled) await sleep(280);
        await setTorch(true);
        await sleep(160);
        await setTorch(false);

        await sleep(180);

        await setTorch(true);
        await sleep(440);
        bestScore = captureBestPeakStill(isPortrait, -1);
        peakOffsetMs = performance.now() - liveStartTs;
        await sleep(140);
        bestScore = captureBestPeakStill(isPortrait, bestScore);
        await setTorch(false);
        if (state.liveEnabled) await sleep(680);
      }

      const stillDataUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.96);
      const compactThumbUrl = createCompactThumbnailFromCanvas(dom.bufferCanvas) || stillDataUrl;
      const stillJpegBytes = dataUrlToUint8Array(stillDataUrl);
      const prefix = isPortrait ? 'MyJepret_PT' : 'MyJepret';
      const fileName = `${prefix}_${getStamp()}.jpg`;
      const recordId = `img_${Date.now()}`;

      let finalBlob = new Blob([stillJpegBytes], { type: 'image/jpeg' });
      let mp4Blob = null;
      let isMotion = false;
      let badgeText = isPortrait ? 'PT' : 'JPG';
      const lightingTitle = getPortraitLightingLabel();
      const filterSuffix = state.activeFilter !== 'none' ? ` • ${getActiveColorFilterLabel()}` : '';
      let metaText = isPortrait
        ? `Potret • ${lightingTitle}${filterSuffix} (ƒ${state.portraitAperture.toFixed(1)} • ${state.currentZoom.toFixed(1)}x) • ${size.width}×${size.height}`
        : `Foto${filterSuffix} (${state.currentZoom.toFixed(1)}x) • ${size.width}×${size.height}`;

      await saveMediaToLocalGallery({
        id: recordId,
        createdAt: Date.now(),
        fileName,
        blob: finalBlob,
        thumbDataUrl: stillDataUrl,
        compactThumbUrl,
        mp4Blob: null,
        isMotion: false,
        isPureVideo: false,
        badgeText,
        metaText
      });

      if (liveRecorder) {
        const clipResult = await liveRecorder.stopAndGetBlob();
        if (clipResult && clipResult.blob && clipResult.blob.size > 2048) {
          const clipBuf = await clipResult.blob.arrayBuffer();
          const clipBytes = new Uint8Array(clipBuf);
          const presentationTimestampUs = Math.round(Math.min(peakOffsetMs, clipResult.durationMs) * 1000);
          const durationSec = (clipResult.durationMs / 1000).toFixed(1);

          finalBlob = buildAndroidMotionPhotoJpg(stillJpegBytes, clipBytes, presentationTimestampUs);
          mp4Blob = clipResult.blob;
          isMotion = true;
          badgeText = 'LIVE';
          metaText = `Live Photo HD (.JPG)${filterSuffix} • ${durationSec}s • ${size.width}×${size.height} • ${(finalBlob.size / 1024).toFixed(1)} KB`;

          await saveMediaToLocalGallery({
            id: recordId,
            createdAt: Date.now(),
            fileName,
            blob: finalBlob,
            thumbDataUrl: stillDataUrl,
            compactThumbUrl,
            mp4Blob,
            isMotion,
            isPureVideo: false,
            badgeText,
            metaText
          });
        }
      }
    } finally {
      await setTorch(false);
      state.isCapturing = false;
      dom.btnShutter.classList.remove('capturing');
    }
  }

  // --------------------------------------------------------------------------
  // 7. Pratinjau & Antarmuka Galeri Lokal (Lihat, Putar Live, Unduh, Hapus)
  // --------------------------------------------------------------------------
  function releaseActiveVideoUrl() {
    if (state.activeVideoObjectUrl) {
      URL.revokeObjectURL(state.activeVideoObjectUrl);
      state.activeVideoObjectUrl = null;
    }
  }

  function switchPreviewTab(tab) {
    const isSingle = tab === 'single' && Boolean(state.activeItem);
    dom.tabSingleView.classList.toggle('active', isSingle);
    dom.tabGalleryGrid.classList.toggle('active', !isSingle);

    dom.singlePreviewPane.classList.toggle('hidden', !isSingle);
    dom.galleryGridPane.classList.toggle('hidden', isSingle);

    if (isSingle && state.activeItem) {
      dom.previewLiveBadge.textContent = state.activeItem.badgeText;
      dom.previewLiveBadge.classList.remove('hidden');
    } else {
      dom.previewLiveBadge.classList.add('hidden');
      dom.previewLiveVideo.pause();
      renderGalleryGrid();
    }
  }

  async function openSingleItemPreview(item) {
    if (!item) return;
    await hydrateItemBlobsFromDbIfNeeded(item);

    if (item.isMotion && !item.mp4Blob && item.blob) {
      item.mp4Blob = await extractMp4BlobFromMotionJpg(item.blob);
    }

    state.activeItem = item;
    releaseActiveVideoUrl();

    dom.previewFileName.textContent = item.fileName;
    dom.previewStillImg.src = item.thumbDataUrl;
    dom.previewMetaInfo.textContent = item.metaText;
    dom.previewLiveBadge.textContent = item.badgeText;
    dom.previewLiveBadge.classList.remove('hidden');

    dom.previewLiveVideo.playsInline = true;
    dom.previewLiveVideo.setAttribute('playsinline', '');
    dom.previewLiveVideo.setAttribute('webkit-playsinline', '');
    dom.previewLiveVideo.preload = 'auto';

    if (item.isPureVideo && item.mp4Blob) {
      state.activeVideoObjectUrl = URL.createObjectURL(item.mp4Blob);
      dom.btnPlayLivePreview.classList.add('hidden');
      dom.previewHintText.classList.add('hidden');
      dom.previewLiveVideo.src = state.activeVideoObjectUrl;
      dom.previewLiveVideo.muted = false;
      dom.previewLiveVideo.loop = true;
      dom.previewLiveVideo.classList.add('playing');
      dom.previewLiveVideo.play().catch(() => {
        dom.previewLiveVideo.muted = true;
        dom.previewLiveVideo.play().catch(() => {});
      });
    } else if (item.isMotion && item.mp4Blob) {
      state.activeVideoObjectUrl = URL.createObjectURL(item.mp4Blob);
      dom.btnPlayLivePreview.classList.remove('hidden');
      dom.previewHintText.classList.remove('hidden');
      dom.previewLiveVideo.src = state.activeVideoObjectUrl;
      dom.previewLiveVideo.muted = true;
      dom.previewLiveVideo.classList.remove('playing');
      playLiveClipOnce();
    } else {
      dom.btnPlayLivePreview.classList.add('hidden');
      dom.previewHintText.classList.add('hidden');
      dom.previewLiveVideo.removeAttribute('src');
      dom.previewLiveVideo.classList.remove('playing');
    }

    switchPreviewTab('single');
    dom.previewModal.classList.remove('hidden');
  }

  function renderGalleryGrid() {
    const items = state.galleryItems;
    const totalBytes = items.reduce((acc, it) => acc + (it.fileSize || (it.blob ? it.blob.size : 0)), 0);
    const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
    dom.galleryStorageInfo.textContent = `${items.length} file (${totalMb} MB)`;

    dom.galleryGridContainer.innerHTML = '';
    if (items.length === 0) {
      dom.galleryEmptyState.classList.remove('hidden');
      return;
    }
    dom.galleryEmptyState.classList.add('hidden');

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'gallery-card';

      const img = document.createElement('img');
      img.src = item.thumbDataUrl;
      img.alt = item.fileName;
      img.loading = 'lazy';

      const badge = document.createElement('span');
      badge.className = 'gallery-card-badge';
      badge.textContent = item.badgeText;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'gallery-card-del';
      delBtn.setAttribute('aria-label', 'Hapus foto');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(10);
        deleteMediaFromLocalGallery(item.id);
      });

      card.addEventListener('click', () => {
        triggerHaptic(10);
        openSingleItemPreview(item);
      });

      card.appendChild(img);
      card.appendChild(badge);
      card.appendChild(delBtn);
      dom.galleryGridContainer.appendChild(card);
    }
  }

  function revealVideoOnlyWhenFrameReady(vid) {
    if (typeof vid.requestVideoFrameCallback === 'function') {
      vid.requestVideoFrameCallback(() => {
        if (!vid.paused) vid.classList.add('playing');
      });
    } else {
      vid.classList.add('playing');
    }
  }

  function playLiveClipOnce() {
    const vid = dom.previewLiveVideo;
    if (!vid.src) return;
    vid.muted = true;
    vid.loop = false;
    vid.classList.remove('playing');

    const startPlayback = () => {
      vid.currentTime = 0;
      vid.play().then(() => {
        revealVideoOnlyWhenFrameReady(vid);
      }).catch(() => {});
    };

    vid.onended = () => {
      vid.classList.remove('playing');
    };

    if (vid.readyState >= 2) {
      startPlayback();
    } else {
      vid.onloadeddata = () => {
        vid.onloadeddata = null;
        startPlayback();
      };
    }
  }

  async function downloadActiveMedia() {
    if (!state.activeItem) return;
    triggerHaptic(12);
    await hydrateItemBlobsFromDbIfNeeded(state.activeItem);
    const blobToSave = state.activeItem.blob || (state.activeItem.thumbDataUrl ? dataUrlToBlob(state.activeItem.thumbDataUrl) : null);
    if (!blobToSave) return;

    const downloadUrl = URL.createObjectURL(blobToSave);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = state.activeItem.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);
  }

  // --------------------------------------------------------------------------
  // 8. Event Listeners
  // --------------------------------------------------------------------------
  function bindEvents() {
    window.addEventListener('myjepret-mediapipe-ready', () => {
      if (state.cameraMode === 'portrait') {
        ensurePortraitSegmenterLoaded();
      }
    });

    dom.plItems.forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.cameraMode !== 'portrait') return;
        const chosen = item.dataset.lighting;
        if (chosen) {
          setPortraitLightingMode(chosen, { haptic: true });
        }
      });
    });

    if (dom.portraitLightingCarousel) {
      let plTouchStartX = 0;
      dom.portraitLightingCarousel.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
          plTouchStartX = e.touches[0].clientX;
        }
      }, { passive: true });

      dom.portraitLightingCarousel.addEventListener('touchend', (e) => {
        if (state.cameraMode !== 'portrait') return;
        if (!e.changedTouches || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - plTouchStartX;
        if (Math.abs(dx) < 28) return;

        const curIdx = PORTRAIT_LIGHTING_MODES.findIndex((m) => m.id === state.portraitLighting);
        if (dx < 0 && curIdx < PORTRAIT_LIGHTING_MODES.length - 1) {
          setPortraitLightingMode(PORTRAIT_LIGHTING_MODES[curIdx + 1].id, { haptic: true });
        } else if (dx > 0 && curIdx > 0) {
          setPortraitLightingMode(PORTRAIT_LIGHTING_MODES[curIdx - 1].id, { haptic: true });
        }
      }, { passive: true });
    }

    if (dom.btnPortraitAperture) {
      dom.btnPortraitAperture.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.cameraMode !== 'portrait') return;
        triggerHaptic(10);
        if (dom.apertureSliderTray && !dom.apertureSliderTray.classList.contains('hidden')) {
          dom.apertureSliderTray.classList.add('hidden');
        } else {
          revealApertureSliderTemporarily();
        }
      });
    }

    if (dom.apertureRangeInput) {
      dom.apertureRangeInput.addEventListener('input', (e) => {
        const val = parseFloat(e.target.value);
        if (!Number.isNaN(val)) {
          state.portraitAperture = Math.max(1.4, Math.min(8.0, Math.round(val * 10) / 10));
          updatePortraitApertureUI();
          saveCameraSettings();
          revealApertureSliderTemporarily();
        }
      });
    }

    dom.modeItems.forEach((item) => {
      item.addEventListener('click', () => {
        if (state.isRecordingVideo) return;
        if (item.dataset.mode !== state.cameraMode) triggerHaptic(10);
        switchCameraMode(item.dataset.mode);
      });
    });

    window.addEventListener('resize', () => {
      centerActiveModeItem();
      centerActivePortraitLightingItem();
    });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        centerActiveModeItem();
        centerActivePortraitLightingItem();
      }).catch(() => {});
    }

    if (dom.btnFocusLockToggle) {
      dom.btnFocusLockToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleAeAfLockFromButton();
      });
    }

    let touchStartX = 0;
    let touchStartY = 0;
    let initialPinchDist = 0;
    let initialPinchZoom = 1.0;
    let wasPinching = false;

    let vfLongPressTimer = null;
    let vfLongPressTriggered = false;
    let isDraggingExposure = false;
    let exposureDragStartY = 0;
    let exposureDragStartBias = 0;

    const getTouchDistance = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    dom.viewfinderStage.addEventListener('touchstart', (e) => {
      clearTimeout(vfLongPressTimer);
      vfLongPressTriggered = false;
      isDraggingExposure = false;

      if (e.touches.length === 2) {
        wasPinching = true;
        initialPinchDist = getTouchDistance(e.touches[0], e.touches[1]);
        initialPinchZoom = state.currentZoom;
        revealZoomSliderTemporarily();
      } else if (e.touches.length === 1) {
        wasPinching = false;
        const t = e.touches[0];
        touchStartX = t.clientX;
        touchStartY = t.clientY;
        exposureDragStartY = t.clientY;
        exposureDragStartBias = state.exposureBias;

        if (
          !e.target.closest('button') &&
          !e.target.closest('#zoomSliderTray') &&
          !e.target.closest('#flashPickerTray') &&
          !e.target.closest('#filterPickerTray') &&
          !e.target.closest('#timerPickerTray') &&
          !e.target.closest('#portraitLightingDock')
        ) {
          vfLongPressTimer = setTimeout(() => {
            vfLongPressTriggered = true;
            triggerTapFocusAt(t.clientX, t.clientY, { lock: true });
          }, 520);
        }
      }
    }, { passive: true });

    dom.viewfinderStage.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && initialPinchDist > 0) {
        clearTimeout(vfLongPressTimer);
        const curDist = getTouchDistance(e.touches[0], e.touches[1]);
        const ratio = curDist / initialPinchDist;
        const nextZoom = initialPinchZoom * ratio;
        setZoomLevel(nextZoom, { animated: false, showSlider: true });
        return;
      }

      if (e.touches.length === 1 && !wasPinching) {
        const t = e.touches[0];
        const dx = t.clientX - touchStartX;
        const dy = t.clientY - touchStartY;

        if (Math.hypot(dx, dy) > 10) {
          clearTimeout(vfLongPressTimer);
        }

        if (state.focusVisible && !vfLongPressTriggered && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx) * 1.2) {
          isDraggingExposure = true;
          clearFocusTimers();
          dom.focusRing.classList.remove('dimmed');
          const deltaBias = -(t.clientY - exposureDragStartY) / 140;
          applyExposureBias(exposureDragStartBias + deltaBias);
        }
      }
    }, { passive: true });

    dom.viewfinderStage.addEventListener('touchend', (e) => {
      clearTimeout(vfLongPressTimer);

      if (wasPinching) {
        if (e.touches.length === 0) wasPinching = false;
        return;
      }

      if (isDraggingExposure) {
        isDraggingExposure = false;
        scheduleFocusRingAutoFade();
        return;
      }

      if (vfLongPressTriggered) {
        return;
      }

      if (state.isRecordingVideo) return;
      if (e.target && e.target.closest('#portraitLightingDock')) return;
      if (!e.changedTouches || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) < 46) return;

      const order = ['portrait', 'photo', 'video'];
      const curIdx = order.indexOf(state.cameraMode);
      if (dx < 0 && curIdx < order.length - 1) {
        triggerHaptic(10);
        switchCameraMode(order[curIdx + 1]);
      } else if (dx > 0 && curIdx > 0) {
        triggerHaptic(10);
        switchCameraMode(order[curIdx - 1]);
      }
    }, { passive: true });

    let modeTouchX = 0;
    dom.modeCarousel.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) modeTouchX = e.touches[0].clientX;
    }, { passive: true });
    dom.modeCarousel.addEventListener('touchend', (e) => {
      if (state.isRecordingVideo) return;
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - modeTouchX;
      if (Math.abs(dx) < 36) return;
      const order = ['portrait', 'photo', 'video'];
      const curIdx = order.indexOf(state.cameraMode);
      if (dx < 0 && curIdx < order.length - 1) {
        triggerHaptic(10);
        switchCameraMode(order[curIdx + 1]);
      } else if (dx > 0 && curIdx > 0) {
        triggerHaptic(10);
        switchCameraMode(order[curIdx - 1]);
      }
    }, { passive: true });

    dom.zoomRangeInput.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      setZoomLevel(val, { animated: false, showSlider: true });
    });

    let dockHoldTimer = null;
    dom.iosLensDock.addEventListener('pointerdown', () => {
      dockHoldTimer = setTimeout(() => revealZoomSliderTemporarily(), 260);
    });
    dom.iosLensDock.addEventListener('pointerup', () => clearTimeout(dockHoldTimer));
    dom.iosLensDock.addEventListener('pointerleave', () => clearTimeout(dockHoldTimer));

    dom.btnLens06.addEventListener('click', () => {
      if (!hasUltrawideSupport()) return;
      triggerHaptic(10);
      setZoomLevel(0.6, { animated: true, showSlider: false });
    });

    dom.btnLens10.addEventListener('click', () => {
      triggerHaptic(10);
      setZoomLevel(1.0, { animated: true, showSlider: false });
    });

    dom.btnLens20.addEventListener('click', () => {
      triggerHaptic(10);
      setZoomLevel(2.0, { animated: true, showSlider: false });
    });

    dom.btnFlash.addEventListener('click', (e) => {
      e.stopPropagation();
      if (dom.btnFlash.disabled) return;
      triggerHaptic(10);
      closeFilterPicker();
      closeTimerPicker();
      dom.flashPickerTray.classList.toggle('hidden');
    });

    dom.flashOptBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(10);
        const chosen = btn.dataset.flashVal;
        if (chosen) {
          setFlashModeUI(chosen);
        }
        dom.flashPickerTray.classList.add('hidden');
      });
    });

    if (dom.btnFilter && dom.filterPickerTray) {
      dom.btnFilter.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(10);
        dom.flashPickerTray.classList.add('hidden');
        closeTimerPicker();
        dom.filterPickerTray.classList.toggle('hidden');
      });

      dom.filterOptBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          triggerHaptic(10);
          const chosenFilter = btn.dataset.filterVal;
          if (chosenFilter) {
            setColorFilterUI(chosenFilter);
          }
          closeFilterPicker();
        });
      });
    }

    if (dom.btnTimer && dom.timerPickerTray) {
      dom.btnTimer.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.cameraMode === 'video') return;
        triggerHaptic(10);
        dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        dom.timerPickerTray.classList.toggle('hidden');
      });

      dom.timerOptBtns.forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          triggerHaptic(10);
          const chosenSec = Number(btn.dataset.timerVal);
          if (!Number.isNaN(chosenSec)) {
            setTimerSecondsUI(chosenSec);
          }
          closeTimerPicker();
        });
      });
    }

    dom.btnLiveToggle.addEventListener('click', () => {
      triggerHaptic(10);
      applyLiveToggleUI(!state.liveEnabled);
    });

    dom.btnRatio.addEventListener('click', () => {
      triggerHaptic(10);
      const next = VALID_RATIOS[(VALID_RATIOS.indexOf(state.aspectRatio) + 1) % VALID_RATIOS.length];
      applyAspectRatioUI(next);
    });

    dom.btnSettings.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.isRecordingVideo) return;
      triggerHaptic(10);
      dom.flashPickerTray.classList.add('hidden');
      closeFilterPicker();
      closeTimerPicker();
      dom.settingsModal.classList.remove('hidden');
    });

    dom.btnCloseSettings.addEventListener('click', () => {
      triggerHaptic(10);
      dom.settingsModal.classList.add('hidden');
    });

    dom.settingsModal.addEventListener('click', (e) => {
      if (e.target === dom.settingsModal) {
        dom.settingsModal.classList.add('hidden');
      }
    });

    if (dom.toggleMirrorSelfie) {
      dom.toggleMirrorSelfie.addEventListener('change', (e) => {
        state.settings.mirrorSelfie = Boolean(e.target.checked);
        triggerHaptic(10);
        saveCameraSettings();
        applySmoothZoom(state.currentZoom);
      });
    }

    if (dom.toggleHaptic) {
      dom.toggleHaptic.addEventListener('change', (e) => {
        state.settings.haptic = Boolean(e.target.checked);
        saveCameraSettings();
        if (state.settings.haptic) triggerHaptic(15);
      });
    }

    if (dom.toggleShutterSound) {
      dom.toggleShutterSound.addEventListener('change', (e) => {
        state.settings.shutterSound = Boolean(e.target.checked);
        triggerHaptic(10);
        saveCameraSettings();
        if (state.settings.shutterSound) playShutterAudioEffect('photo');
      });
    }

    if (dom.toggleGrid) {
      dom.toggleGrid.addEventListener('change', (e) => {
        state.settings.grid = Boolean(e.target.checked);
        triggerHaptic(10);
        saveCameraSettings();
      });
    }

    dom.btnFlipCamera.addEventListener('click', async () => {
      if (state.isRecordingVideo) return;
      if (state.isCountdownRunning) cancelCountdownTimer();
      triggerHaptic(12);
      dom.flashPickerTray.classList.add('hidden');
      closeFilterPicker();
      closeTimerPicker();
      state.facingMode = isFrontCameraActive() ? 'environment' : 'user';
      await startCamera({
        deviceId: state.facingMode === 'environment' ? state.mainRearDeviceId : null,
        targetZoom: 1.0
      });
    });

    dom.viewfinderStage.addEventListener('click', (e) => {
      if (!dom.flashPickerTray.classList.contains('hidden') && !e.target.closest('#flashPickerTray')) {
        dom.flashPickerTray.classList.add('hidden');
        return;
      }
      if (dom.filterPickerTray && !dom.filterPickerTray.classList.contains('hidden') && !e.target.closest('#filterPickerTray')) {
        closeFilterPicker();
        return;
      }
      if (dom.timerPickerTray && !dom.timerPickerTray.classList.contains('hidden') && !e.target.closest('#timerPickerTray')) {
        closeTimerPicker();
        return;
      }
      if (vfLongPressTriggered) {
        vfLongPressTriggered = false;
        return;
      }
      if (
        e.target.closest('button') ||
        e.target.closest('#zoomSliderTray') ||
        e.target.closest('#flashPickerTray') ||
        e.target.closest('#filterPickerTray') ||
        e.target.closest('#timerPickerTray') ||
        e.target.closest('#portraitLightingDock')
      ) {
        return;
      }
      triggerTapFocusAt(e.clientX, e.clientY, { lock: false });
    });

    dom.btnShutter.addEventListener('click', () => {
      dom.flashPickerTray.classList.add('hidden');
      closeFilterPicker();
      closeTimerPicker();

      if (state.cameraMode === 'video') {
        if (state.isRecordingVideo) stopVideoRecording();
        else startVideoRecording();
        return;
      }

      if (state.isCountdownRunning) {
        cancelCountdownTimer();
        triggerHaptic(14);
        return;
      }

      if (state.timerSeconds > 0) {
        startCountdownBeforeCapture(state.timerSeconds);
      } else {
        handlePhotoOrPortraitCapture();
      }
    });

    dom.btnRetryCamera.addEventListener('click', () => {
      triggerHaptic(10);
      localStorage.removeItem(LENS_PROFILE_KEY);
      state.savedProfile = null;
      state.mainRearDeviceId = null;
      state.ultrawideDeviceId = null;
      state.hasUltrawide = false;
      startCamera({ targetZoom: 1.0 });
    });

    dom.btnLastPhoto.addEventListener('click', () => {
      if (state.isRecordingVideo || state.isCapturing) return;
      if (state.isCountdownRunning) cancelCountdownTimer();
      triggerHaptic(10);
      stopCurrentStream();
      dom.previewModal.classList.remove('hidden');
      switchPreviewTab('gallery');
    });

    dom.tabSingleView.addEventListener('click', () => {
      triggerHaptic(10);
      if (state.activeItem) openSingleItemPreview(state.activeItem);
    });

    dom.tabGalleryGrid.addEventListener('click', () => {
      triggerHaptic(10);
      switchPreviewTab('gallery');
    });

    dom.btnClosePreview.addEventListener('click', async () => {
      triggerHaptic(10);
      dom.previewLiveVideo.pause();
      releaseActiveVideoUrl();
      dom.previewModal.classList.add('hidden');
      const resumeDeviceId =
        state.facingMode === 'environment'
          ? state.currentZoom < 1.0 && hasUltrawideSupport() && state.ultrawideDeviceId
            ? state.ultrawideDeviceId
            : state.mainRearDeviceId
          : null;
      await startCamera({ deviceId: resumeDeviceId, targetZoom: state.currentZoom });
    });

    dom.btnPlayLivePreview.addEventListener('click', () => {
      triggerHaptic(10);
      playLiveClipOnce();
    });

    dom.previewMediaBox.addEventListener('pointerdown', () => {
      if (!state.activeItem || !state.activeItem.isMotion) return;
      const vid = dom.previewLiveVideo;
      vid.loop = true;
      vid.currentTime = 0;
      vid.play().then(() => {
        revealVideoOnlyWhenFrameReady(vid);
      }).catch(() => {});
    });

    const stopHold = () => {
      const vid = dom.previewLiveVideo;
      if (!state.activeItem || state.activeItem.isPureVideo || !vid.loop) return;
      vid.pause();
      vid.loop = false;
      vid.classList.remove('playing');
    };
    dom.previewMediaBox.addEventListener('pointerup', stopHold);
    dom.previewMediaBox.addEventListener('pointerleave', stopHold);

    dom.btnDeleteCurrent.addEventListener('click', () => {
      triggerHaptic(12);
      if (state.activeItem) {
        deleteMediaFromLocalGallery(state.activeItem.id);
      }
    });

    dom.btnClearAllGallery.addEventListener('click', () => {
      triggerHaptic(14);
      if (state.galleryItems.length > 0) {
        clearAllLocalGallery();
      }
    });

    dom.btnDownloadJpg.addEventListener('click', downloadActiveMedia);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    loadSavedLensProfile();
    loadCameraSettings();
    await loadAllMediaFromLocalGallery();

    // Terapkan seluruh konfigurasi yang dipulihkan dari localStorage ke UI & state
    setFlashModeUI(state.flashMode, { persist: false });
    setColorFilterUI(state.activeFilter, { persist: false });
    setTimerSecondsUI(state.timerSeconds, { persist: false });
    applyAspectRatioUI(state.aspectRatio, { persist: false });
    applyLiveToggleUI(state.liveEnabled, { persist: false });
    setPortraitLightingMode(state.portraitLighting, { haptic: false, persist: false });
    switchCameraMode(state.cameraMode, { animateBlur: false, persist: false });

    bindEvents();
    startCamera({ targetZoom: 1.0 });
  });
})();
