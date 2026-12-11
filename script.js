/* ==========================================================================
   MyJepret — Mesin Kamera iPhone UI + Hybrid HD Stabil (5MP–8MP) & Exact Live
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
  const GESTURE_RECOGNIZER_MODEL_URL =
    'https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task';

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

  const IOS_LASER_PALETTE_STOPS = [
    { t: 0.00, rgb: [224, 58, 255], haze: [188, 38, 232], intensity: 0.48 },
    { t: 0.14, rgb: [255, 24, 56],  haze: [248, 20, 52],  intensity: 1.00 },
    { t: 0.36, rgb: [255, 104, 18], haze: [242, 92, 16],  intensity: 1.00 },
    { t: 0.56, rgb: [255, 214, 22], haze: [235, 194, 18], intensity: 1.00 },
    { t: 0.74, rgb: [182, 255, 32], haze: [162, 232, 26], intensity: 0.98 },
    { t: 0.90, rgb: [48, 255, 52],  haze: [38, 222, 42],  intensity: 0.92 },
    { t: 1.00, rgb: [30, 205, 42],  haze: [22, 175, 32],  intensity: 0.00 }
  ];

  const VALID_FLASH_MODES = ['off', 'auto', 'on'];
  const VALID_RATIOS = ['3:4', '1:1', '9:16'];
  const VALID_TIMERS = [0, 2, 3, 5, 10];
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
    btnReaction: document.getElementById('btnReaction'),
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
    reactionCanvas: document.getElementById('reactionCanvas'),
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
    reactionStatusBadge: document.getElementById('reactionStatusBadge'),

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

    galleryModal: document.getElementById('galleryModal'),
    galleryBrowserView: document.getElementById('galleryBrowserView'),
    btnCloseGallery: document.getElementById('btnCloseGallery'),
    btnSelectMode: document.getElementById('btnSelectMode'),
    btnClearAllGallery: document.getElementById('btnClearAllGallery'),
    galleryStorageInfo: document.getElementById('galleryStorageInfo'),
    galFilterChips: Array.from(document.querySelectorAll('.gal-chip')),
    galleryEmptyState: document.getElementById('galleryEmptyState'),
    galleryGridContainer: document.getElementById('galleryGridContainer'),
    galSelectionBar: document.getElementById('galSelectionBar'),
    galSelectedCountText: document.getElementById('galSelectedCountText'),
    btnBatchDownload: document.getElementById('btnBatchDownload'),
    btnBatchDelete: document.getElementById('btnBatchDelete'),

    galleryViewerView: document.getElementById('galleryViewerView'),
    btnBackToGrid: document.getElementById('btnBackToGrid'),
    viewerDateTitle: document.getElementById('viewerDateTitle'),
    viewerIndexCounter: document.getElementById('viewerIndexCounter'),
    previewLiveBadge: document.getElementById('previewLiveBadge'),
    previewMediaBox: document.getElementById('previewMediaBox'),
    previewStillImg: document.getElementById('previewStillImg'),
    previewLiveVideo: document.getElementById('previewLiveVideo'),
    galLiveHintToast: document.getElementById('galLiveHintToast'),
    galInfoSheet: document.getElementById('galInfoSheet'),
    previewFileName: document.getElementById('previewFileName'),
    btnCloseInfoSheet: document.getElementById('btnCloseInfoSheet'),
    previewMetaInfo: document.getElementById('previewMetaInfo'),
    galFilmstrip: document.getElementById('galFilmstrip'),
    btnDownloadJpg: document.getElementById('btnDownloadJpg'),
    btnPlayLivePreview: document.getElementById('btnPlayLivePreview'),
    btnPlayLiveLabel: document.getElementById('btnPlayLiveLabel'),
    btnToggleMediaInfo: document.getElementById('btnToggleMediaInfo'),
    btnDeleteCurrent: document.getElementById('btnDeleteCurrent'),

    bufferCanvas: document.getElementById('bufferCanvas'),
    videoRecordCanvas: document.getElementById('videoRecordCanvas')
  };

  // Kanvas mikro 16x16 untuk evaluasi ambient & puncak cahaya flash secara instan
  const microEvalCanvas = document.createElement('canvas');
  microEvalCanvas.width = 16;
  microEvalCanvas.height = 16;
  const microEvalCtx = microEvalCanvas.getContext('2d', { alpha: false, willReadFrequently: true });

  // Kanvas offscreen ringan untuk AI Portrait Segmentation
  const segMaskCanvas = document.createElement('canvas');
  segMaskCanvas.width = 128;
  segMaskCanvas.height = 128;
  const segMaskCtx = segMaskCanvas.getContext('2d', { willReadFrequently: true });

  const segFeatherCanvas = document.createElement('canvas');
  segFeatherCanvas.width = 128;
  segFeatherCanvas.height = 128;
  const segFeatherCtx = segFeatherCanvas.getContext('2d');

  // Kanvas khusus pratinjau bokeh ultra-ringan (180px)
  const bokehMidCanvas = document.createElement('canvas');
  const bokehMidCtx = bokehMidCanvas.getContext('2d', { alpha: false });

  // Kanvas pemrosesan jepretan HD
  const portraitFgCanvas = document.createElement('canvas');
  const portraitFgCtx = portraitFgCanvas.getContext('2d');

  const lightingFxCanvas = document.createElement('canvas');
  const lightingFxCtx = lightingFxCanvas.getContext('2d');

  const reactionBackLayerCanvas = document.createElement('canvas');
  const reactionBackLayerCtx = reactionBackLayerCanvas.getContext('2d');

  const laserSmokeTexCanvas = document.createElement('canvas');
  laserSmokeTexCanvas.width = 160;
  laserSmokeTexCanvas.height = 160;
  const laserSmokeTexCtx = laserSmokeTexCanvas.getContext('2d');
  (function initLaserSmokeTexture() {
    laserSmokeTexCtx.clearRect(0, 0, 160, 160);
    const puffs = [
      [38, 42, 50, 0.34], [114, 34, 54, 0.38], [78, 82, 60, 0.32],
      [30, 120, 48, 0.30], [126, 114, 52, 0.36], [68, 138, 46, 0.28],
      [100, 56, 40, 0.32], [52, 96, 42, 0.30]
    ];
    for (const [px, py, pr, a] of puffs) {
      const g = laserSmokeTexCtx.createRadialGradient(px, py, 2, px, py, pr);
      g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
      g.addColorStop(0.55, `rgba(255, 255, 255, ${a * 0.45})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      laserSmokeTexCtx.fillStyle = g;
      laserSmokeTexCtx.beginPath();
      laserSmokeTexCtx.arc(px, py, pr, 0, Math.PI * 2);
      laserSmokeTexCtx.fill();
    }
  })();

  let segImageDataCache = null;
  let audioCtx = null;
  let modeBlurTimer = null;

  const state = {
    stream: null,
    audioStream: null,
    videoTrack: null,
    imageCapturer: null,
    photoCapabilities: null,
    sensorMaxResolution: { width: 2560, height: 1920 },
    facingMode: 'environment',
    currentZoom: 1.0,
    digitalCropZoom: 1.0,
    mainRearDeviceId: null,
    ultrawideDeviceId: null,
    hasUltrawide: false,
    savedProfile: null,
    supportsTorch: false,
    torchActive: false,
    supportsZoom: false,
    zoomRange: { min: 1, max: 4 },
    isSwitchingLens: false,
    zoomAnimRaf: null,
    zoomTrayHideTimer: null,

    // Frame Ring Buffer untuk Live Photo bebas freeze & durasi MP4 eksak 2.4s - 2.8s (<= 3.0s)
    liveFrameRing: {
      active: false,
      frames: [], // { bmp: ImageBitmap|HTMLCanvasElement, ts: number }
      loopHandle: null,
      useRvfc: false,
      lastSampleTs: 0,
      sampleCanvas: null,
      sampleCtx: null
    },

    // Mode Hemat Baterai saat Galeri Dibuka
    isGalleryOpen: false,
    cameraPausedForGallery: false,
    resumeZoomAfterGallery: 1.0,

    // Smart Subject + Optical Focus Depth Bokeh + Portrait Lighting
    portraitAperture: 2.8,
    portraitLighting: 'natural',
    segmenter: null,
    segmenterLoading: false,
    segmenterReady: false,
    portraitPreviewHandle: null,
    portraitPreviewUseRvfc: false,
    lastSegInferTs: 0,
    lastPortraitRenderTs: 0,
    hasValidPersonMask: false,
    apertureTrayHideTimer: null,

    // Mode Reaksi Gestur Tangan ala iOS (8 Reaksi)
    reactionsEnabled: false,
    gestureRecognizer: null,
    gestureRecognizerLoading: false,
    gestureRecognizerReady: false,
    reactionLoopRaf: null,
    lastGestureInferTs: 0,
    lastReactionFrameTs: 0,
    gestureHoldMap: {},
    gestureCooldownMap: {},
    activeGestureName: null,

    // State Siklus Laser Volumetrik iOS
    laserShowActive: false,
    laserShowStartTs: 0,
    laserShowDurationMs: 3200,
    laserDimLevel: 0,
    laserOriginNorm: { x: 0.5, y: 0.78 },
    subjectCenterNorm: { x: 0.5, y: 0.65 },

    stormHoldUntil: 0,
    stormClouds: [],
    rainDrops: [],
    reactionParticles: [],
    reactionBubbles: [],
    fireworkRockets: [],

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

    settings: {
      mirrorSelfie: true,
      haptic: false,
      shutterSound: true,
      grid: false
    },

    isCapturing: false,
    isRecordingVideo: false,
    usedReactionDuringVideo: false,
    mediaRecorder: null,
    recordedChunks: [],
    videoTimerInterval: null,
    videoRenderHandle: null,
    videoRenderUseRvfc: false,
    videoStreamCleanup: null,
    videoSeconds: 0,

    // State Galeri
    galleryItems: [],
    activeItem: null,
    activeVideoObjectUrl: null,
    galleryFilter: 'all',
    gallerySelectMode: false,
    selectedIds: new Set()
  };

  const bufferCtx = dom.bufferCanvas.getContext('2d', { alpha: false, willReadFrequently: false });
  const transCtx = dom.lensTransitionCanvas.getContext('2d', { alpha: false });
  const portraitPreviewCtx = dom.portraitPreviewCanvas
    ? dom.portraitPreviewCanvas.getContext('2d', { alpha: true, desynchronized: true })
    : null;
  const reactionPreviewCtx = dom.reactionCanvas
    ? dom.reactionCanvas.getContext('2d', { alpha: true, desynchronized: true })
    : null;
  const videoRecordCtx = dom.videoRecordCanvas
    ? dom.videoRecordCanvas.getContext('2d', { alpha: false, desynchronized: true })
    : null;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const nextAnimationFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

  function suppressNativeMediaCallout(el, { disablePointer = false } = {}) {
    if (!el) return;
    el.style.webkitTouchCallout = 'none';
    el.style.userSelect = 'none';
    el.style.webkitUserSelect = 'none';
    if (disablePointer) {
      el.style.pointerEvents = 'none';
    }
    if ('draggable' in el) {
      el.draggable = false;
    }
    if (el.tagName === 'VIDEO') {
      el.disablePictureInPicture = true;
      el.setAttribute('controlsList', 'nodownload nofullscreen noremoteplayback');
    }
    const blockMenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
      return false;
    };
    el.addEventListener('contextmenu', blockMenu);
    el.addEventListener('dragstart', blockMenu);
  }

  function applyGlobalMediaProtection() {
    suppressNativeMediaCallout(dom.viewfinderStage, { disablePointer: false });
    suppressNativeMediaCallout(dom.viewfinder, { disablePointer: true });
    suppressNativeMediaCallout(dom.portraitPreviewCanvas, { disablePointer: true });
    suppressNativeMediaCallout(dom.reactionCanvas, { disablePointer: true });
    suppressNativeMediaCallout(dom.lensTransitionCanvas, { disablePointer: true });
    suppressNativeMediaCallout(dom.previewMediaBox, { disablePointer: false });
    suppressNativeMediaCallout(dom.previewStillImg, { disablePointer: true });
    suppressNativeMediaCallout(dom.previewLiveVideo, { disablePointer: true });
  }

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
    const showLive = state.cameraMode !== 'video' && !state.isRecordingVideo && state.liveEnabled;
    if (dom.recBufferBadge) {
      dom.recBufferBadge.textContent = 'LIVE';
      dom.recBufferBadge.classList.toggle('hidden', !showLive);
    }
  }

  function updateReactionBadgePill() {
    if (!dom.reactionStatusBadge) return;
    dom.reactionStatusBadge.classList.toggle('hidden', !state.reactionsEnabled);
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
    if (state.reactionsEnabled && state.laserDimLevel > 0.01) {
      const dimBright = (1 - state.laserDimLevel * 0.48).toFixed(3);
      const dimContrast = (1 + state.laserDimLevel * 0.14).toFixed(3);
      parts.push(`brightness(${dimBright}) contrast(${dimContrast})`);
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
  // 0B. Sistem Simpan Konfigurasi Lengkap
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
    syncLiveFrameRingState();
  }

  function applyLiveToggleUI(enabled, { persist = true } = {}) {
    state.liveEnabled = Boolean(enabled);
    if (dom.btnLiveToggle) {
      dom.btnLiveToggle.classList.toggle('active', state.liveEnabled);
    }
    updateLiveBadgePill();
    if (persist) saveCameraSettings();
    syncLiveFrameRingState();
  }

  function applyReactionToggleUI(enabled, { persist = true } = {}) {
    state.reactionsEnabled = Boolean(enabled);
    if (state.reactionsEnabled && state.isRecordingVideo) {
      state.usedReactionDuringVideo = true;
    }
    if (dom.btnReaction) {
      dom.btnReaction.classList.toggle('active', state.reactionsEnabled);
      dom.btnReaction.setAttribute('aria-pressed', String(state.reactionsEnabled));
    }
    updateReactionBadgePill();

    if (state.reactionsEnabled && !state.isGalleryOpen) {
      startReactionEngineLoop();
    } else {
      stopReactionEngineLoop();
    }

    if (persist) saveCameraSettings();
  }

  function loadCameraSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);

        if (typeof parsed.mirrorSelfie === 'boolean') state.settings.mirrorSelfie = parsed.mirrorSelfie;
        if (typeof parsed.haptic === 'boolean') state.settings.haptic = parsed.haptic;
        if (typeof parsed.shutterSound === 'boolean') state.settings.shutterSound = parsed.shutterSound;
        if (typeof parsed.grid === 'boolean') state.settings.grid = parsed.grid;

        if (typeof parsed.reactionsEnabled === 'boolean') {
          state.reactionsEnabled = parsed.reactionsEnabled;
        }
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
        reactionsEnabled: state.reactionsEnabled,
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

  function createCompactThumbnailFromCanvas(sourceCanvas) {
    try {
      const maxW = 420;
      const scale = Math.min(1, maxW / (sourceCanvas.width || maxW));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(sourceCanvas.width * scale));
      c.height = Math.max(1, Math.round(sourceCanvas.height * scale));
      const ctx = c.getContext('2d', { alpha: false });
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(sourceCanvas, 0, 0, c.width, c.height);
      return c.toDataURL('image/jpeg', 0.82);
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

  function measureActualVideoBlobDurationMs(blob, fallbackMs = 2600) {
    return new Promise((resolve) => {
      if (!blob) {
        resolve(fallbackMs);
        return;
      }
      const url = URL.createObjectURL(blob);
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.muted = true;
      probe.playsInline = true;

      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        URL.revokeObjectURL(url);
        probe.removeAttribute('src');
        resolve(val);
      };

      const timer = setTimeout(() => finish(fallbackMs), 900);

      probe.onloadedmetadata = () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0.2 && probe.duration < 20) {
          clearTimeout(timer);
          finish(Math.round(probe.duration * 1000));
        } else {
          probe.currentTime = 1e6;
        }
      };

      probe.ontimeupdate = () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0.2 && probe.duration < 20) {
          clearTimeout(timer);
          finish(Math.round(probe.duration * 1000));
        }
      };

      probe.onerror = () => {
        clearTimeout(timer);
        finish(fallbackMs);
      };

      probe.src = url;
    });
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
    if (!dom.galleryModal || dom.galleryModal.classList.contains('hidden')) return;

    if (dom.galleryBrowserView && !dom.galleryBrowserView.classList.contains('hidden')) {
      renderGalleryGrid();
    }
    if (
      dom.galleryViewerView &&
      !dom.galleryViewerView.classList.contains('hidden') &&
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
          mp4MimeType: record.mp4Blob ? record.mp4Blob.type : 'video/mp4'
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });

      if (state.galleryItems.length > 1) {
        for (let i = 1; i < state.galleryItems.length; i++) {
          if (state.galleryItems[i].hdObjectUrl) {
            URL.revokeObjectURL(state.galleryItems[i].hdObjectUrl);
            state.galleryItems[i].hdObjectUrl = null;
          }
          if (state.galleryItems[i].compactThumbUrl) {
            state.galleryItems[i].thumbDataUrl = state.galleryItems[i].compactThumbUrl;
          }
        }
      }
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
            hdObjectUrl: null,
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

    if (state.galleryItems.length > 0) {
      hydrateItemBlobsFromDbIfNeeded(state.galleryItems[0]).catch(() => {});
    }
  }

  async function hydrateItemBlobsFromDbIfNeeded(item) {
    if (!item || (item.mp4Blob && item.blob && item.blob.size > 200000)) return;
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
          if (!item.isPureVideo) {
            if (item.hdObjectUrl) URL.revokeObjectURL(item.hdObjectUrl);
            item.hdObjectUrl = URL.createObjectURL(item.blob);
            item.thumbDataUrl = item.hdObjectUrl;
          }
        }
        if (row.mp4Buffer) {
          item.mp4Blob = new Blob([row.mp4Buffer], { type: row.mp4MimeType || 'video/mp4' });
        } else if (item.isMotion && item.blob) {
          item.mp4Blob = await extractMp4BlobFromMotionJpg(item.blob);
        }
      }
    } catch {}
  }

  async function deleteMediaFromLocalGallery(id) {
    const filteredBefore = getFilteredGalleryItems();
    const deletedIndexInFiltered = filteredBefore.findIndex((it) => it.id === id);

    const targetItem = state.galleryItems.find((it) => it.id === id);
    if (targetItem && targetItem.hdObjectUrl) {
      URL.revokeObjectURL(targetItem.hdObjectUrl);
    }

    state.galleryItems = state.galleryItems.filter((item) => item.id !== id);
    state.selectedIds.delete(id);
    persistMetadataToLocalStorage();
    refreshGalleryCountersAndThumb();
    renderGalleryGrid();

    if (state.activeItem && state.activeItem.id === id) {
      const nextFiltered = getFilteredGalleryItems();
      if (nextFiltered.length > 0 && dom.galleryViewerView && !dom.galleryViewerView.classList.contains('hidden')) {
        const nextIdx = Math.min(Math.max(0, deletedIndexInFiltered), nextFiltered.length - 1);
        openSingleItemPreview(nextFiltered[nextIdx]);
      } else {
        state.activeItem = state.galleryItems[0] || null;
        switchGalleryScreen('browser');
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

  async function deleteMultipleMediaFromLocalGallery(idsArray) {
    if (!idsArray || idsArray.length === 0) return;
    const idSet = new Set(idsArray);
    state.galleryItems.forEach((it) => {
      if (idSet.has(it.id) && it.hdObjectUrl) URL.revokeObjectURL(it.hdObjectUrl);
    });
    state.galleryItems = state.galleryItems.filter((item) => !idSet.has(item.id));
    idsArray.forEach((id) => state.selectedIds.delete(id));
    state.activeItem = state.galleryItems[0] || null;

    persistMetadataToLocalStorage();
    refreshGalleryCountersAndThumb();
    setGallerySelectMode(false);
    renderGalleryGrid();

    try {
      const db = await openGalleryDbWithTimeout();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        idsArray.forEach((id) => store.delete(id));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {}
  }

  async function clearAllLocalGallery() {
    state.galleryItems.forEach((it) => {
      if (it.hdObjectUrl) URL.revokeObjectURL(it.hdObjectUrl);
    });
    state.galleryItems = [];
    state.activeItem = null;
    state.selectedIds.clear();
    setGallerySelectMode(false);
    try { localStorage.removeItem(LS_GALLERY_KEY); } catch {}

    refreshGalleryCountersAndThumb();
    renderGalleryGrid();
    switchGalleryScreen('browser');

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

    if (count > 0) {
      const latest = state.galleryItems[0];
      if (dom.galleryPlaceholderIcon) dom.galleryPlaceholderIcon.classList.add('hidden');
      if (dom.lastThumbImg) {
        dom.lastThumbImg.src = latest.compactThumbUrl || latest.thumbDataUrl;
        dom.lastThumbImg.classList.remove('hidden');
      }
      if (dom.thumbTypeBadge) {
        dom.thumbTypeBadge.textContent = latest.badgeText;
        dom.thumbTypeBadge.classList.remove('hidden');
      }
      if (dom.galleryCountBadge) {
        dom.galleryCountBadge.textContent = String(count);
        dom.galleryCountBadge.classList.remove('hidden');
      }
    } else {
      if (dom.lastThumbImg) {
        dom.lastThumbImg.classList.add('hidden');
        dom.lastThumbImg.removeAttribute('src');
      }
      if (dom.galleryPlaceholderIcon) dom.galleryPlaceholderIcon.classList.remove('hidden');
      if (dom.thumbTypeBadge) dom.thumbTypeBadge.classList.add('hidden');
      if (dom.galleryCountBadge) dom.galleryCountBadge.classList.add('hidden');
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
  // 0E. Tap-to-Focus Aktif, Penggeser Cahaya Matahari & Kunci AE/AF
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
    const nextFilter = buildCombinedVideoCssFilter(extra) || 'none';
    if (dom.viewfinder.style.filter !== nextFilter) {
      dom.viewfinder.style.filter = nextFilter;
    }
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
      let sumX = 0;
      let sumY = 0;
      const totalPixels = mw * mh;

      for (let i = 0; i < totalPixels; i++) {
        const c = conf[i];
        let alpha = 0;
        if (c > 0.24) {
          if (c >= 0.62) {
            alpha = 255;
            solidPersonPixels++;
            highConfSum += c;
            const px = i % mw;
            const py = (i / mw) | 0;
            sumX += px;
            sumY += py;
          } else {
            const norm = (c - 0.24) / 0.38;
            const smooth = norm * norm * (3 - 2 * norm);
            alpha = Math.round(smooth * 255);
            if (norm > 0.5) {
              solidPersonPixels++;
              const px = i % mw;
              const py = (i / mw) | 0;
              sumX += px;
              sumY += py;
            }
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
      if (areaRatio < 0.08 || areaRatio > 0.90 || avgConf < 0.74) {
        state.hasValidPersonMask = false;
        return false;
      }

      const normCenterX = sumX / (solidPersonPixels * mw);
      const normCenterY = sumY / (solidPersonPixels * mh);
      const dispCenter = mapVideoNormToDisplayNorm(normCenterX, normCenterY);
      state.subjectCenterNorm = {
        x: dispCenter.x,
        y: Math.min(0.88, Math.max(0.48, dispCenter.y + 0.16))
      };

      segMaskCtx.putImageData(segImageDataCache, 0, 0);

      const qW = Math.max(24, mw >> 2);
      const qH = Math.max(24, mh >> 2);
      segFeatherCtx.clearRect(0, 0, mw, mh);
      segFeatherCtx.imageSmoothingEnabled = true;
      segFeatherCtx.imageSmoothingQuality = 'low';
      segFeatherCtx.drawImage(segMaskCanvas, 0, 0, qW, qH);

      segMaskCtx.clearRect(0, 0, mw, mh);
      segMaskCtx.imageSmoothingEnabled = true;
      segMaskCtx.imageSmoothingQuality = 'medium';
      segMaskCtx.drawImage(segFeatherCanvas, 0, 0, qW, qH, 0, 0, mw, mh);

      segFeatherCtx.clearRect(0, 0, mw, mh);
      segFeatherCtx.drawImage(segMaskCanvas, 0, 0, mw, mh);

      state.hasValidPersonMask = true;
      return true;
    } catch {
      state.hasValidPersonMask = false;
      return false;
    }
  }

  function computeBokehGeometry(tw, th, isPreview = false) {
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
    const midLongSide = isPreview ? 180 : 420;
    const midW = tw >= th ? midLongSide : Math.max(120, Math.round(midLongSide * targetAspect));
    const midH = th > tw ? midLongSide : Math.max(120, Math.round(midLongSide / targetAspect));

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

  function renderPortraitPreviewOverlay(targetCanvas, targetCtx) {
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    if (!tw || !th) return false;

    const { vid, srcW, srcH, sx, sy, sw, sh, midW, midH, blurPx } = computeBokehGeometry(tw, th, true);
    if (!vid || vid.readyState < 2) return false;

    const isMirrored = isFrontCameraActive();
    const lighting = state.portraitLighting;
    const isSolidBackdrop = lighting === 'stage' || lighting === 'stage-mono' || lighting === 'highkey-mono';

    applyExposureVisualFilter();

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
      bokehMidCtx.imageSmoothingQuality = 'low';
      bokehMidCtx.filter = colorCss ? `${colorCss} ${midBlur}` : midBlur;
      if (isMirrored) {
        bokehMidCtx.translate(midW, 0);
        bokehMidCtx.scale(-1, 1);
      }
      const padX = Math.round(midW * 0.05);
      const padY = Math.round(midH * 0.05);
      bokehMidCtx.drawImage(vid, sx, sy, sw, sh, -padX, -padY, midW + padX * 2, midH + padY * 2);
      bokehMidCtx.restore();

      targetCtx.globalAlpha = 0.94;
      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = 'low';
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

  function renderPortraitBokehToCanvas(targetCanvas, targetCtx, { includeVignette = true, sourceImage = null, fastMode = false } = {}) {
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    if (!tw || !th) return false;

    const quality = fastMode ? 'medium' : 'high';

    if (portraitFgCanvas.width !== tw || portraitFgCanvas.height !== th) {
      portraitFgCanvas.width = tw;
      portraitFgCanvas.height = th;
    }

    if (sourceImage) {
      if (!drawCroppedSourceToCanvas(sourceImage, portraitFgCanvas, portraitFgCtx, false, false, quality)) return false;
    } else {
      if (!drawCroppedVideoFrame(portraitFgCanvas, portraitFgCtx, false, false, quality)) return false;
    }

    const { srcW, srcH, sx, sy, sw, sh, midW, midH, blurPx } = computeBokehGeometry(tw, th, fastMode);
    const isMirroredCapture = shouldMirrorSavedSelfie();
    const lighting = state.portraitLighting;
    const isSolidBackdrop = lighting === 'stage' || lighting === 'stage-mono' || lighting === 'highkey-mono';

    targetCtx.save();
    if (isSolidBackdrop) {
      targetCtx.fillStyle = lighting === 'highkey-mono' ? '#f7f7f8' : '#000000';
      targetCtx.fillRect(0, 0, tw, th);
    } else {
      const midBlurPx = Math.max(2, Math.round(blurPx * (midW / tw)));
      const padX = Math.round(midW * 0.06);
      const padY = Math.round(midH * 0.06);

      bokehMidCtx.save();
      bokehMidCtx.imageSmoothingEnabled = true;
      bokehMidCtx.imageSmoothingQuality = quality;
      bokehMidCtx.filter = `blur(${midBlurPx}px)`;
      bokehMidCtx.drawImage(portraitFgCanvas, -padX, -padY, midW + padX * 2, midH + padY * 2);
      bokehMidCtx.restore();

      targetCtx.imageSmoothingEnabled = true;
      targetCtx.imageSmoothingQuality = quality;
      targetCtx.drawImage(bokehMidCanvas, 0, 0, tw, th);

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
      portraitFgCtx.imageSmoothingQuality = quality;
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
    if (state.isRecordingVideo || state.isGalleryOpen) return;
    if (state.portraitPreviewHandle !== null) return;
    ensurePortraitSegmenterLoaded();

    const vid = dom.viewfinder;
    const useRvfc = vid && typeof vid.requestVideoFrameCallback === 'function';
    state.portraitPreviewUseRvfc = useRvfc;

    const processFrame = (now) => {
      if (state.cameraMode !== 'portrait' || state.isRecordingVideo || state.isGalleryOpen) {
        stopPortraitPreviewLoop();
        return;
      }

      if (!state.segmenterReady && !state.segmenterLoading) {
        ensurePortraitSegmenterLoaded();
      }

      const stage = dom.viewfinderStage;
      const canvas = dom.portraitPreviewCanvas;

      if (stage && canvas && portraitPreviewCtx && vid && vid.readyState >= 2) {
        if (state.segmenterReady && now - state.lastSegInferTs >= 110) {
          state.lastSegInferTs = now;
          updateSegmentationMaskFromVideo(now);
        }

        if (now - state.lastPortraitRenderTs >= 42) {
          state.lastPortraitRenderTs = now;
          const maxPreviewSide = 280;
          const stageRatio = (stage.clientWidth || 3) / (stage.clientHeight || 4);
          const targetW = stageRatio >= 1 ? maxPreviewSide : Math.round(maxPreviewSide * stageRatio);
          const targetH = stageRatio < 1 ? maxPreviewSide : Math.round(maxPreviewSide / stageRatio);

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = Math.max(160, targetW);
            canvas.height = Math.max(160, targetH);
          }

          renderPortraitPreviewOverlay(canvas, portraitPreviewCtx);
          canvas.classList.remove('hidden');
        }
      }

      if (state.cameraMode === 'portrait' && !state.isRecordingVideo && !state.isGalleryOpen) {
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
  // 0G. Mesin 8 Reaksi Gestur Tangan Real-Time Ala iOS
  // --------------------------------------------------------------------------
  async function ensureGestureRecognizerLoaded() {
    if (state.gestureRecognizerReady && state.gestureRecognizer) return true;
    if (state.gestureRecognizerLoading) return false;

    const mp = window.__MyJepretMediaPipe;
    if (!mp || !mp.GestureRecognizer || !mp.FilesetResolver) return false;

    state.gestureRecognizerLoading = true;
    try {
      const vision = await mp.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_BASE);
      state.gestureRecognizer = await mp.GestureRecognizer.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: GESTURE_RECOGNIZER_MODEL_URL,
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55
      });
      state.gestureRecognizerReady = true;
      return true;
    } catch {
      state.gestureRecognizerReady = false;
      return false;
    } finally {
      state.gestureRecognizerLoading = false;
    }
  }

  function hasAnyActiveReactionEffects(now = performance.now()) {
    return (
      state.laserShowActive ||
      state.laserDimLevel > 0.01 ||
      now < state.stormHoldUntil ||
      state.stormClouds.length > 0 ||
      state.rainDrops.length > 0 ||
      state.reactionParticles.length > 0 ||
      state.reactionBubbles.length > 0 ||
      state.fireworkRockets.length > 0
    );
  }

  function clearAllReactionEffects() {
    state.gestureHoldMap = {};
    state.gestureCooldownMap = {};
    state.activeGestureName = null;
    state.laserShowActive = false;
    state.laserDimLevel = 0;
    state.stormHoldUntil = 0;
    state.stormClouds = [];
    state.rainDrops = [];
    state.reactionParticles = [];
    state.reactionBubbles = [];
    state.fireworkRockets = [];
    applyExposureVisualFilter();
    if (dom.reactionCanvas && reactionPreviewCtx) {
      reactionPreviewCtx.clearRect(0, 0, dom.reactionCanvas.width, dom.reactionCanvas.height);
      dom.reactionCanvas.classList.add('hidden');
    }
  }

  function classifySingleHandPose(landmarks, mpCategory) {
    if (!landmarks || landmarks.length < 21) return mpCategory || 'None';

    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const wrist = landmarks[0];

    const indexExt = dist(landmarks[8], wrist) > dist(landmarks[6], wrist) * 1.14;
    const middleExt = dist(landmarks[12], wrist) > dist(landmarks[10], wrist) * 1.14;
    const ringExt = dist(landmarks[16], wrist) > dist(landmarks[14], wrist) * 1.14;
    const pinkyExt = dist(landmarks[20], wrist) > dist(landmarks[18], wrist) * 1.14;

    if (indexExt && pinkyExt && !middleExt && !ringExt) {
      return 'Rock_On';
    }

    if (mpCategory === 'Victory' || (indexExt && middleExt && !ringExt && !pinkyExt)) {
      return 'Victory';
    }

    if (mpCategory === 'Thumb_Up' || mpCategory === 'Thumb_Down') {
      return mpCategory;
    }

    if (mpCategory === 'ILoveYou') {
      return 'Rock_On';
    }

    return mpCategory || 'None';
  }

  function detectTwoHandHeartPose(landmarksList) {
    if (!landmarksList || landmarksList.length < 2) return null;
    const h1 = landmarksList[0];
    const h2 = landmarksList[1];
    if (!h1 || !h2 || h1.length < 21 || h2.length < 21) return null;

    const palmSpan1 = Math.hypot(h1[0].x - h1[9].x, h1[0].y - h1[9].y) || 0.12;
    const palmSpan2 = Math.hypot(h2[0].x - h2[9].x, h2[0].y - h2[9].y) || 0.12;
    const avgScale = (palmSpan1 + palmSpan2) * 0.5;

    const indexTipDist = Math.hypot(h1[8].x - h2[8].x, h1[8].y - h2[8].y);
    const thumbTipDist = Math.hypot(h1[4].x - h2[4].x, h1[4].y - h2[4].y);
    const wristDist = Math.hypot(h1[0].x - h2[0].x, h1[0].y - h2[0].y);

    if (
      indexTipDist < avgScale * 0.85 &&
      thumbTipDist < avgScale * 0.90 &&
      wristDist > avgScale * 0.75
    ) {
      const cx = (h1[8].x + h2[8].x + h1[4].x + h2[4].x) * 0.25;
      const cy = (h1[8].y + h2[8].y + h1[4].y + h2[4].y) * 0.25;
      return { x: cx, y: cy };
    }
    return null;
  }

  function mapVideoNormToDisplayNorm(nx, ny) {
    const vid = dom.viewfinder;
    const stage = dom.viewfinderStage;
    if (!vid || !stage || !vid.videoWidth || !vid.videoHeight) {
      return { x: isFrontCameraActive() ? 1 - nx : nx, y: ny };
    }

    const srcW = vid.videoWidth;
    const srcH = vid.videoHeight;
    const stageW = stage.clientWidth || 3;
    const stageH = stage.clientHeight || 4;
    const targetAspect = stageW / stageH;
    const sourceAspect = srcW / srcH;

    let sx = 0, sy = 0, sw = 1, sh = 1;
    if (sourceAspect > targetAspect) {
      sw = targetAspect / sourceAspect;
      sx = (1 - sw) * 0.5;
    } else {
      sh = sourceAspect / targetAspect;
      sy = (1 - sh) * 0.5;
    }

    const cropFactor = Math.max(1, state.digitalCropZoom);
    if (cropFactor > 1.01) {
      const zSw = sw / cropFactor;
      const zSh = sh / cropFactor;
      sx += (sw - zSw) * 0.5;
      sy += (sh - zSh) * 0.5;
      sw = zSw;
      sh = zSh;
    }

    let mappedX = (nx - sx) / sw;
    const mappedY = (ny - sy) / sh;
    if (isFrontCameraActive()) {
      mappedX = 1 - mappedX;
    }
    return {
      x: Math.max(0.05, Math.min(0.95, mappedX)),
      y: Math.max(0.05, Math.min(0.95, mappedY))
    };
  }

  function spawnBalloonsEffect() {
    const colors = ['#ff3b30', '#ff9500', '#ffcc0a', '#34c759', '#007aff', '#af52de', '#ff2d55'];
    for (let i = 0; i < 12; i++) {
      state.reactionParticles.push({
        kind: 'balloon',
        x: 0.08 + Math.random() * 0.84,
        y: 1.06 + Math.random() * 0.35,
        vx: (Math.random() - 0.5) * 0.06,
        vy: -(0.22 + Math.random() * 0.14),
        radius: 0.042 + Math.random() * 0.018,
        color: colors[i % colors.length],
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleSpeed: 2.2 + Math.random() * 1.4,
        life: 0,
        maxLife: 4.2 + Math.random() * 1.0
      });
    }
  }

  function spawnConfettiEffect() {
    const colors = ['#ff3b30', '#ffd60a', '#34c759', '#0a84ff', '#ff2d55', '#bf5af2', '#ff9f0a', '#64d2ff'];
    for (let i = 0; i < 60; i++) {
      state.reactionParticles.push({
        kind: 'confetti',
        x: Math.random(),
        y: -0.05 - Math.random() * 0.45,
        vx: (Math.random() - 0.5) * 0.18,
        vy: 0.18 + Math.random() * 0.24,
        w: 0.016 + Math.random() * 0.012,
        h: 0.009 + Math.random() * 0.008,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 9,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 5 + Math.random() * 6,
        swayPhase: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 4.0 + Math.random() * 1.2
      });
    }
  }

  function spawnHearts3DEffect(originNorm) {
    const ox = originNorm ? originNorm.x : 0.5;
    const oy = originNorm ? originNorm.y : 0.55;
    for (let i = 0; i < 20; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
      const speed = 0.14 + Math.random() * 0.24;
      state.reactionParticles.push({
        kind: 'heart3d',
        x: ox + (Math.random() - 0.5) * 0.08,
        y: oy + (Math.random() - 0.5) * 0.08,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.08,
        size: 0.032 + Math.random() * 0.026,
        rot: (Math.random() - 0.5) * 0.5,
        rotSpeed: (Math.random() - 0.5) * 1.4,
        wobblePhase: Math.random() * Math.PI * 2,
        life: 0,
        maxLife: 3.1 + Math.random() * 1.0
      });
    }
  }

  function spawnThumbBubbleEffect(isUp, handNorm) {
    const hx = handNorm ? handNorm.x : 0.65;
    const hy = handNorm ? handNorm.y : 0.5;
    const placeRight = hx >= 0.45;
    const targetX = placeRight ? 0.72 : 0.28;
    const targetY = Math.max(0.24, Math.min(0.42, hy - 0.20));

    state.reactionBubbles = [
      {
        isUp,
        x: targetX,
        y: targetY,
        side: placeRight ? 1 : -1,
        life: 0,
        maxLife: 3.2
      }
    ];
  }

  function spawnFireworksEffect() {
    const palettes = [
      ['#ffd60a', '#ff9f0a', '#ffffff'],
      ['#ff2d55', '#ff6482', '#ffd60a'],
      ['#30d158', '#64d2ff', '#ffffff'],
      ['#bf5af2', '#5e5ce6', '#ff375f']
    ];
    for (let i = 0; i < 5; i++) {
      state.fireworkRockets.push({
        x: 0.2 + Math.random() * 0.6,
        y: 0.88,
        targetY: 0.18 + Math.random() * 0.30,
        vy: -(0.72 + Math.random() * 0.25),
        delay: i * 0.28,
        exploded: false,
        colors: palettes[i % palettes.length]
      });
    }
  }

  function triggerStormRainEffect(now) {
    state.stormHoldUntil = now + 3800;
    if (state.stormClouds.length === 0) {
      state.stormClouds = [
        { x: 0.22, y: 0.11, scale: 1.05, speed: 0.014 },
        { x: 0.52, y: 0.09, scale: 1.25, speed: -0.011 },
        { x: 0.80, y: 0.12, scale: 1.0, speed: 0.012 }
      ];
    }
  }

  function startIosLaserShow(handAnchors, now) {
    if (state.laserShowActive && now - state.laserShowStartTs < state.laserShowDurationMs * 0.85) {
      return;
    }
    state.laserShowActive = true;
    state.laserShowStartTs = now;
    if (handAnchors && handAnchors.length >= 2) {
      const midX = (handAnchors[0].x + handAnchors[1].x) * 0.5;
      const midY = (handAnchors[0].y + handAnchors[1].y) * 0.5;
      state.laserOriginNorm = {
        x: Math.max(0.32, Math.min(0.68, midX)),
        y: Math.max(0.62, Math.min(0.88, midY + 0.18))
      };
    } else {
      state.laserOriginNorm = {
        x: state.subjectCenterNorm.x,
        y: Math.max(0.64, Math.min(0.88, state.subjectCenterNorm.y + 0.16))
      };
    }
  }

  function triggerReactionByGesture(gestureKey, handAnchors, now) {
    const cooldownMs =
      gestureKey === 'Rock_On' ? 3000 : gestureKey === 'Two_Thumb_Down' ? 1200 : 1800;
    const lastTrig = state.gestureCooldownMap[gestureKey] || 0;
    if (now - lastTrig < cooldownMs) return;

    state.gestureCooldownMap[gestureKey] = now;
    if (state.isRecordingVideo) {
      state.usedReactionDuringVideo = true;
    }
    triggerHaptic(14);

    switch (gestureKey) {
      case 'One_Victory':
        spawnBalloonsEffect();
        break;
      case 'Two_Victory':
        spawnConfettiEffect();
        break;
      case 'Two_Hand_Heart':
        spawnHearts3DEffect(handAnchors[0]);
        break;
      case 'Rock_On':
        startIosLaserShow(handAnchors, now);
        break;
      case 'One_Thumb_Up':
        spawnThumbBubbleEffect(true, handAnchors[0]);
        break;
      case 'Two_Thumb_Up':
        spawnFireworksEffect();
        break;
      case 'One_Thumb_Down':
        spawnThumbBubbleEffect(false, handAnchors[0]);
        break;
      case 'Two_Thumb_Down':
        triggerStormRainEffect(now);
        break;
      default:
        break;
    }
  }

  function processGestureRecognitionFrame(now) {
    if (!state.reactionsEnabled || state.isGalleryOpen) return;
    if (!state.gestureRecognizerReady || !state.gestureRecognizer) {
      if (!state.gestureRecognizerLoading) ensureGestureRecognizerLoaded();
      return;
    }

    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth) return;

    let res = null;
    try {
      res = state.gestureRecognizer.recognizeForVideo(vid, now);
    } catch {
      return;
    }

    const landmarksList = (res && res.landmarks) || [];
    const gesturesList = (res && res.gestures) || [];

    let detectedKey = null;
    let handAnchors = [];

    if (landmarksList.length >= 2) {
      const heartCenter = detectTwoHandHeartPose(landmarksList);
      if (heartCenter) {
        detectedKey = 'Two_Hand_Heart';
        handAnchors = [mapVideoNormToDisplayNorm(heartCenter.x, heartCenter.y)];
      }
    }

    if (!detectedKey && landmarksList.length > 0) {
      const poses = [];
      for (let i = 0; i < landmarksList.length; i++) {
        const topCat =
          gesturesList[i] && gesturesList[i][0] ? gesturesList[i][0].categoryName : 'None';
        const pose = classifySingleHandPose(landmarksList[i], topCat);
        const anchor = mapVideoNormToDisplayNorm(landmarksList[i][9].x, landmarksList[i][9].y);
        poses.push({ pose, anchor });
      }

      const rockHands = poses.filter((p) => p.pose === 'Rock_On');
      const victoryHands = poses.filter((p) => p.pose === 'Victory');
      const thumbUpHands = poses.filter((p) => p.pose === 'Thumb_Up');
      const thumbDownHands = poses.filter((p) => p.pose === 'Thumb_Down');

      if (rockHands.length >= 2) {
        detectedKey = 'Rock_On';
        handAnchors = rockHands.map((p) => p.anchor);
      } else if (victoryHands.length >= 2) {
        detectedKey = 'Two_Victory';
        handAnchors = victoryHands.map((p) => p.anchor);
      } else if (victoryHands.length === 1) {
        detectedKey = 'One_Victory';
        handAnchors = [victoryHands[0].anchor];
      } else if (thumbUpHands.length >= 2) {
        detectedKey = 'Two_Thumb_Up';
        handAnchors = thumbUpHands.map((p) => p.anchor);
      } else if (thumbUpHands.length === 1) {
        detectedKey = 'One_Thumb_Up';
        handAnchors = [thumbUpHands[0].anchor];
      } else if (thumbDownHands.length >= 2) {
        detectedKey = 'Two_Thumb_Down';
        handAnchors = thumbDownHands.map((p) => p.anchor);
      } else if (thumbDownHands.length === 1) {
        detectedKey = 'One_Thumb_Down';
        handAnchors = [thumbDownHands[0].anchor];
      }
    }

    for (const k of Object.keys(state.gestureHoldMap)) {
      if (k !== detectedKey) {
        state.gestureHoldMap[k] = 0;
      }
    }

    if (detectedKey) {
      state.gestureHoldMap[detectedKey] = (state.gestureHoldMap[detectedKey] || 0) + 1;
      const requiredFrames = detectedKey === 'Rock_On' ? 2 : 3;
      if (state.gestureHoldMap[detectedKey] >= requiredFrames) {
        state.activeGestureName = detectedKey;
        triggerReactionByGesture(detectedKey, handAnchors, now);
      }
    } else {
      state.activeGestureName = null;
    }

    const needBackSegmentation =
      state.laserShowActive ||
      state.laserDimLevel > 0.02 ||
      now < state.stormHoldUntil ||
      state.fireworkRockets.length > 0 ||
      state.reactionParticles.some((p) => p.kind === 'firework');

    if (needBackSegmentation && state.cameraMode !== 'portrait') {
      if (!state.segmenterReady && !state.segmenterLoading) {
        ensurePortraitSegmenterLoaded();
      } else {
        const segInterval = state.isRecordingVideo ? 130 : 95;
        if (state.segmenterReady && now - state.lastSegInferTs >= segInterval) {
          state.lastSegInferTs = now;
          updateSegmentationMaskFromVideo(now);
        }
      }
    }
  }

  function stepReactionPhysics(dt, now) {
    let targetDim = 0.0;
    if (state.laserShowActive) {
      const elapsed = now - state.laserShowStartTs;
      const u = elapsed / state.laserShowDurationMs;
      if (u >= 1.0) {
        state.laserShowActive = false;
        targetDim = 0.0;
      } else if (u < 0.14) {
        targetDim = u / 0.14;
      } else if (u > 0.85) {
        targetDim = Math.max(0, (1.0 - u) / 0.15);
      } else {
        targetDim = 1.0;
      }
    }

    const prevDim = state.laserDimLevel;
    state.laserDimLevel += (targetDim - state.laserDimLevel) * Math.min(1, dt * 8.5);
    if (state.laserDimLevel < 0.004 && !state.laserShowActive) state.laserDimLevel = 0;
    if (Math.abs(state.laserDimLevel - prevDim) > 0.008) {
      applyExposureVisualFilter();
    }

    if (state.laserShowActive && state.hasValidPersonMask) {
      state.laserOriginNorm.x += (state.subjectCenterNorm.x - state.laserOriginNorm.x) * Math.min(1, dt * 3.0);
      state.laserOriginNorm.y += (Math.max(0.64, Math.min(0.88, state.subjectCenterNorm.y + 0.14)) - state.laserOriginNorm.y) * Math.min(1, dt * 3.0);
    }

    const stormActive = now < state.stormHoldUntil;
    if (stormActive) {
      for (let i = 0; i < 5; i++) {
        state.rainDrops.push({
          x: 0.06 + Math.random() * 0.88,
          y: 0.14 + Math.random() * 0.06,
          vy: 0.95 + Math.random() * 0.45,
          len: 0.035 + Math.random() * 0.025,
          alpha: 0.45 + Math.random() * 0.35
        });
      }
    }

    for (let i = state.stormClouds.length - 1; i >= 0; i--) {
      const c = state.stormClouds[i];
      c.x += c.speed * dt;
      if (!stormActive) {
        c.y -= 0.12 * dt;
        if (c.y < -0.25) state.stormClouds.splice(i, 1);
      }
    }

    for (let i = state.rainDrops.length - 1; i >= 0; i--) {
      const r = state.rainDrops[i];
      r.y += r.vy * dt;
      r.x -= 0.04 * dt;
      if (r.y > 1.08) state.rainDrops.splice(i, 1);
    }

    for (let i = state.fireworkRockets.length - 1; i >= 0; i--) {
      const rk = state.fireworkRockets[i];
      if (rk.delay > 0) {
        rk.delay -= dt;
        continue;
      }
      rk.y += rk.vy * dt;
      if (rk.y <= rk.targetY) {
        for (let p = 0; p < 36; p++) {
          const ang = (Math.PI * 2 * p) / 36 + (Math.random() - 0.5) * 0.15;
          const spd = 0.12 + Math.random() * 0.32;
          state.reactionParticles.push({
            kind: 'firework',
            x: rk.x,
            y: rk.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            color: rk.colors[p % rk.colors.length],
            size: 0.007 + Math.random() * 0.005,
            life: 0,
            maxLife: 1.35 + Math.random() * 0.45
          });
        }
        state.fireworkRockets.splice(i, 1);
      }
    }

    for (let i = state.reactionParticles.length - 1; i >= 0; i--) {
      const p = state.reactionParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        state.reactionParticles.splice(i, 1);
        continue;
      }

      if (p.kind === 'balloon') {
        p.wobblePhase += p.wobbleSpeed * dt;
        p.x += (p.vx + Math.sin(p.wobblePhase) * 0.035) * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'confetti') {
        p.swayPhase += 3.2 * dt;
        p.rot += p.rotSpeed * dt;
        p.flipPhase += p.flipSpeed * dt;
        p.x += (p.vx + Math.sin(p.swayPhase) * 0.07) * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'heart3d') {
        p.wobblePhase += 3.0 * dt;
        p.vx *= Math.pow(0.25, dt);
        p.vy += (-0.16 - p.vy) * Math.min(1, dt * 2.5);
        p.x += (p.vx + Math.sin(p.wobblePhase) * 0.045) * dt;
        p.y += p.vy * dt;
        p.rot += p.rotSpeed * dt;
      } else if (p.kind === 'firework') {
        p.vx *= Math.pow(0.18, dt);
        p.vy = p.vy * Math.pow(0.18, dt) + 0.16 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    for (let i = state.reactionBubbles.length - 1; i >= 0; i--) {
      const b = state.reactionBubbles[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        state.reactionBubbles.splice(i, 1);
      }
    }
  }

  function sampleIosLaserPalette(u) {
    const clamped = Math.max(0, Math.min(1, u));
    for (let i = 0; i < IOS_LASER_PALETTE_STOPS.length - 1; i++) {
      const a = IOS_LASER_PALETTE_STOPS[i];
      const b = IOS_LASER_PALETTE_STOPS[i + 1];
      if (clamped >= a.t && clamped <= b.t) {
        const localT = (clamped - a.t) / Math.max(0.0001, b.t - a.t);
        return {
          rgb: [
            Math.round(a.rgb[0] + (b.rgb[0] - a.rgb[0]) * localT),
            Math.round(a.rgb[1] + (b.rgb[1] - a.rgb[1]) * localT),
            Math.round(a.rgb[2] + (b.rgb[2] - a.rgb[2]) * localT)
          ],
          haze: [
            Math.round(a.haze[0] + (b.haze[0] - a.haze[0]) * localT),
            Math.round(a.haze[1] + (b.haze[1] - a.haze[1]) * localT),
            Math.round(a.haze[2] + (b.haze[2] - a.haze[2]) * localT)
          ],
          intensity: a.intensity + (b.intensity - a.intensity) * localT
        };
      }
    }
    const last = IOS_LASER_PALETTE_STOPS[IOS_LASER_PALETTE_STOPS.length - 1];
    return { rgb: last.rgb, haze: last.haze, intensity: last.intensity };
  }

  function drawVolumetricLaserRay(ctx, ox, oy, angleRad, lengthPx, rgb, intensity, coreWidthPx, spreadRad = 0.12) {
    if (intensity <= 0.01) return;
    const [r, g, b] = rgb;
    const ex = ox + Math.cos(angleRad) * lengthPx;
    const ey = oy + Math.sin(angleRad) * lengthPx;

    const x1 = ox + Math.cos(angleRad - spreadRad) * lengthPx;
    const y1 = oy + Math.sin(angleRad - spreadRad) * lengthPx;
    const x2 = ox + Math.cos(angleRad + spreadRad) * lengthPx;
    const y2 = oy + Math.sin(angleRad + spreadRad) * lengthPx;

    const coneGrad = ctx.createLinearGradient(ox, oy, ex, ey);
    coneGrad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${(0.34 * intensity).toFixed(3)})`);
    coneGrad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, ${(0.18 * intensity).toFixed(3)})`);
    coneGrad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill();

    const lineGrad = ctx.createLinearGradient(ox, oy, ex, ey);
    lineGrad.addColorStop(0.0, `rgba(${r}, ${g}, ${b}, ${(0.76 * intensity).toFixed(3)})`);
    lineGrad.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, ${(0.50 * intensity).toFixed(3)})`);
    lineGrad.addColorStop(1.0, `rgba(${r}, ${g}, ${b}, 0)`);

    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = coreWidthPx * 6.5;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    const wr = Math.min(255, Math.round(r + (255 - r) * 0.72));
    const wg = Math.min(255, Math.round(g + (255 - g) * 0.72));
    const wb = Math.min(255, Math.round(b + (255 - b) * 0.72));
    const coreGrad = ctx.createLinearGradient(ox, oy, ex, ey);
    coreGrad.addColorStop(0.0, `rgba(${wr}, ${wg}, ${wb}, ${(0.95 * intensity).toFixed(3)})`);
    coreGrad.addColorStop(0.82, `rgba(${wr}, ${wg}, ${wb}, ${(0.68 * intensity).toFixed(3)})`);
    coreGrad.addColorStop(1.0, `rgba(${wr}, ${wg}, ${wb}, 0)`);

    ctx.strokeStyle = coreGrad;
    ctx.lineWidth = coreWidthPx;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  function drawLaserBeamsLayer(ctx, tw, th, now = performance.now()) {
    if (!state.laserShowActive && state.laserDimLevel <= 0.01) return;

    const elapsed = Math.max(0, now - state.laserShowStartTs);
    const u = Math.min(1, elapsed / state.laserShowDurationMs);
    const pal = sampleIosLaserPalette(u);
    const [hr, hg, hb] = pal.haze;

    const ox = state.laserOriginNorm.x * tw;
    const oy = state.laserOriginNorm.y * th;
    const maxDim = Math.max(tw, th);

    const hazeAlpha = Math.max(state.laserDimLevel * 0.46, pal.intensity * 0.64);
    if (hazeAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const roomGlow = ctx.createRadialGradient(ox, oy * 0.78, maxDim * 0.05, ox, th * 0.40, maxDim * 1.15);
      roomGlow.addColorStop(0.0, `rgba(${hr}, ${hg}, ${hb}, ${(0.72 * hazeAlpha).toFixed(3)})`);
      roomGlow.addColorStop(0.55, `rgba(${hr}, ${hg}, ${hb}, ${(0.42 * hazeAlpha).toFixed(3)})`);
      roomGlow.addColorStop(1.0, `rgba(${hr}, ${hg}, ${hb}, 0)`);
      ctx.fillStyle = roomGlow;
      ctx.fillRect(0, 0, tw, th);

      ctx.globalAlpha = Math.min(0.72, hazeAlpha * 0.88);
      const drift1 = Math.sin(u * Math.PI * 1.6) * tw * 0.10;
      const drift2 = Math.cos(u * Math.PI * 1.4) * tw * 0.09;
      ctx.drawImage(laserSmokeTexCanvas, -tw * 0.12 + drift1, -th * 0.06, tw * 1.24, th * 0.84);
      ctx.drawImage(laserSmokeTexCanvas, -tw * 0.14 - drift2, th * 0.04, tw * 1.28, th * 0.78);

      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = `rgb(${hr}, ${hg}, ${hb})`;
      ctx.fillRect(0, 0, tw, th);

      ctx.restore();
    }

    if (pal.intensity <= 0.02) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    const rayLen = maxDim * 1.45;
    const coreW = Math.max(2.2, tw * 0.0052);

    if (u < 0.14) {
      const preAlpha = (u / 0.14) * 0.85;
      drawVolumetricLaserRay(ctx, ox, oy * 0.90, -Math.PI * 0.98, rayLen, pal.rgb, preAlpha, coreW * 1.1, 0.14);
      drawVolumetricLaserRay(ctx, ox, oy * 0.90, -Math.PI * 0.02, rayLen, pal.rgb, preAlpha, coreW * 1.1, 0.14);
      ctx.restore();
      return;
    }

    const sweep = Math.min(1, (u - 0.14) / 0.86);
    const wave = Math.sin(sweep * Math.PI * 3.0) * 0.055;

    const wideWingLeft = -Math.PI * (0.97 - sweep * 0.24) + wave;
    const wideWingRight = -Math.PI * (0.03 + sweep * 0.24) - wave;

    const outerLeftAngle = -Math.PI * (0.88 - sweep * 0.30) + wave * 0.8;
    const outerRightAngle = -Math.PI * (0.12 + sweep * 0.30) - wave * 0.8;

    const innerLeftAngle = -Math.PI * (0.74 - sweep * 0.21) - wave * 0.9;
    const innerRightAngle = -Math.PI * (0.26 + sweep * 0.21) + wave * 0.9;

    const fillLeftAngle = -Math.PI * (0.81 - sweep * 0.26) + wave * 1.1;
    const fillRightAngle = -Math.PI * (0.19 + sweep * 0.26) - wave * 1.1;

    drawVolumetricLaserRay(ctx, ox, oy, wideWingLeft, rayLen, pal.rgb, pal.intensity * 0.92, coreW * 1.15, 0.14);
    drawVolumetricLaserRay(ctx, ox, oy, wideWingRight, rayLen, pal.rgb, pal.intensity * 0.92, coreW * 1.15, 0.14);

    drawVolumetricLaserRay(ctx, ox, oy, outerLeftAngle, rayLen, pal.rgb, pal.intensity, coreW * 1.25, 0.12);
    drawVolumetricLaserRay(ctx, ox, oy, outerRightAngle, rayLen, pal.rgb, pal.intensity, coreW * 1.25, 0.12);

    drawVolumetricLaserRay(ctx, ox, oy, innerLeftAngle, rayLen, pal.rgb, pal.intensity * 0.90, coreW * 0.95, 0.09);
    drawVolumetricLaserRay(ctx, ox, oy, innerRightAngle, rayLen, pal.rgb, pal.intensity * 0.90, coreW * 0.95, 0.09);

    drawVolumetricLaserRay(ctx, ox, oy, fillLeftAngle, rayLen, pal.rgb, pal.intensity * 0.68, coreW * 0.78, 0.10);
    drawVolumetricLaserRay(ctx, ox, oy, fillRightAngle, rayLen, pal.rgb, pal.intensity * 0.68, coreW * 0.78, 0.10);

    const sourceGlow = ctx.createRadialGradient(ox, oy, 2, ox, oy, tw * 0.36);
    sourceGlow.addColorStop(0, `rgba(${pal.rgb[0]}, ${pal.rgb[1]}, ${pal.rgb[2]}, ${(0.72 * pal.intensity).toFixed(3)})`);
    sourceGlow.addColorStop(1, `rgba(${pal.rgb[0]}, ${pal.rgb[1]}, ${pal.rgb[2]}, 0)`);
    ctx.fillStyle = sourceGlow;
    ctx.beginPath();
    ctx.arc(ox, oy, tw * 0.36, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawStormCloudsAndRain(ctx, tw, th) {
    if (state.stormClouds.length === 0 && state.rainDrops.length === 0) return;

    ctx.save();
    ctx.strokeStyle = 'rgba(175, 215, 255, 0.72)';
    ctx.lineWidth = Math.max(1.4, tw * 0.0035);
    ctx.lineCap = 'round';
    for (const r of state.rainDrops) {
      const rx = r.x * tw;
      const ry = r.y * th;
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - r.len * tw * 0.14, ry + r.len * th);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const c of state.stormClouds) {
      const cx = c.x * tw;
      const cy = c.y * th;
      const rBase = tw * 0.14 * c.scale;

      const grad = ctx.createRadialGradient(cx, cy - rBase * 0.3, rBase * 0.2, cx, cy, rBase * 1.9);
      grad.addColorStop(0, 'rgba(95, 102, 114, 0.95)');
      grad.addColorStop(0.65, 'rgba(54, 58, 68, 0.92)');
      grad.addColorStop(1, 'rgba(34, 37, 44, 0)');

      ctx.fillStyle = grad;
      const puffs = [
        [0, 0, 1.0],
        [-0.85, 0.15, 0.78],
        [0.85, 0.15, 0.80],
        [-0.42, -0.32, 0.72],
        [0.42, -0.30, 0.75]
      ];
      for (const [ox, oy, m] of puffs) {
        ctx.beginPath();
        ctx.arc(cx + ox * rBase, cy + oy * rBase, rBase * m, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGlossy3DHeart(ctx, x, y, sizePx, rot, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rot);

    const s = sizePx;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.32);
    ctx.bezierCurveTo(-s * 0.65, -s * 0.25, -s * 1.15, s * 0.35, 0, s * 1.12);
    ctx.bezierCurveTo(s * 1.15, s * 0.35, s * 0.65, -s * 0.25, 0, s * 0.32);
    ctx.closePath();

    const grad = ctx.createRadialGradient(-s * 0.25, s * 0.15, s * 0.08, 0, s * 0.45, s * 1.15);
    grad.addColorStop(0.0, '#ff8598');
    grad.addColorStop(0.32, '#ff2d55');
    grad.addColorStop(0.80, '#c7002b');
    grad.addColorStop(1.0, '#7a0018');

    ctx.fillStyle = grad;
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.34, s * 0.16, s * 0.16, s * 0.08, -0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCleanIosThumbGlyph(ctx, isUp, rMain) {
    ctx.save();
    if (!isUp) {
      ctx.scale(1, -1);
    }

    const s = rMain * 0.48;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';

    const cuffX = -s * 0.92;
    const cuffY = -s * 0.12;
    const cuffW = s * 0.34;
    const cuffH = s * 0.78;
    ctx.beginPath();
    ctx.roundRect(cuffX, cuffY, cuffW, cuffH, s * 0.10);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-s * 0.46, -s * 0.12);
    ctx.lineTo(-s * 0.14, -s * 0.78);
    ctx.quadraticCurveTo(-s * 0.04, -s * 0.92, s * 0.10, -s * 0.84);
    ctx.quadraticCurveTo(s * 0.20, -s * 0.76, s * 0.12, -s * 0.52);
    ctx.lineTo(s * 0.04, -s * 0.24);
    ctx.lineTo(s * 0.72, -s * 0.24);
    ctx.quadraticCurveTo(s * 0.92, -s * 0.24, s * 0.92, -s * 0.06);
    ctx.quadraticCurveTo(s * 0.92, s * 0.08, s * 0.82, s * 0.14);
    ctx.quadraticCurveTo(s * 0.90, s * 0.26, s * 0.80, s * 0.36);
    ctx.quadraticCurveTo(s * 0.85, s * 0.48, s * 0.74, s * 0.56);
    ctx.quadraticCurveTo(s * 0.76, s * 0.68, s * 0.58, s * 0.68);
    ctx.lineTo(-s * 0.22, s * 0.68);
    ctx.quadraticCurveTo(-s * 0.46, s * 0.68, -s * 0.46, s * 0.46);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawThoughtThumbBubble(ctx, tw, th, b) {
    const progress = b.life / b.maxLife;
    let scale = 1;
    let alpha = 1;
    if (progress < 0.12) {
      const t = progress / 0.12;
      scale = 0.3 + 0.78 * Math.sin((t * Math.PI) / 2);
      alpha = t;
    } else if (progress > 0.82) {
      const t = (1 - progress) / 0.18;
      scale = 0.85 + 0.15 * t;
      alpha = Math.max(0, t);
    }

    const bx = b.x * tw;
    const by = b.y * th;
    const rMain = tw * 0.12;

    ctx.save();
    ctx.globalAlpha = alpha;

    const tailDir = -b.side;
    const t1x = bx + tailDir * rMain * 0.76;
    const t1y = by + rMain * 0.88;
    const t2x = bx + tailDir * rMain * 1.12;
    const t2y = by + rMain * 1.28;

    const drawGlassCircle = (cx, cy, rad) => {
      const g = ctx.createRadialGradient(cx - rad * 0.32, cy - rad * 0.36, rad * 0.08, cx, cy, rad);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
      g.addColorStop(0.55, 'rgba(220, 228, 242, 0.24)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0.38)');
      ctx.fillStyle = g;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.lineWidth = Math.max(1.4, rad * 0.036);
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    drawGlassCircle(t2x, t2y, rMain * 0.15 * scale);
    drawGlassCircle(t1x, t1y, rMain * 0.27 * scale);

    ctx.translate(bx, by);
    ctx.scale(scale, scale);
    drawGlassCircle(0, 0, rMain);
    drawCleanIosThumbGlyph(ctx, b.isUp, rMain);

    ctx.restore();
  }

  function renderReactionEffectsToCanvas(targetCanvas, targetCtx, isMirroredView) {
    const now = performance.now();
    if (!state.reactionsEnabled && !hasAnyActiveReactionEffects(now)) return false;
    const tw = targetCanvas.width;
    const th = targetCanvas.height;
    if (!tw || !th) return false;

    const hasBackLayer =
      state.laserShowActive ||
      state.laserDimLevel > 0.01 ||
      state.stormClouds.length > 0 ||
      state.rainDrops.length > 0 ||
      state.fireworkRockets.length > 0 ||
      state.reactionParticles.some((p) => p.kind === 'firework');

    if (hasBackLayer) {
      if (reactionBackLayerCanvas.width !== tw || reactionBackLayerCanvas.height !== th) {
        reactionBackLayerCanvas.width = tw;
        reactionBackLayerCanvas.height = th;
      }
      reactionBackLayerCtx.save();
      reactionBackLayerCtx.globalCompositeOperation = 'source-over';
      reactionBackLayerCtx.clearRect(0, 0, tw, th);

      drawLaserBeamsLayer(reactionBackLayerCtx, tw, th, now);
      drawStormCloudsAndRain(reactionBackLayerCtx, tw, th);

      for (const rk of state.fireworkRockets) {
        if (rk.delay > 0) continue;
        reactionBackLayerCtx.fillStyle = '#fff5cc';
        reactionBackLayerCtx.beginPath();
        reactionBackLayerCtx.arc(rk.x * tw, rk.y * th, Math.max(2.5, tw * 0.006), 0, Math.PI * 2);
        reactionBackLayerCtx.fill();
      }
      for (const p of state.reactionParticles) {
        if (p.kind !== 'firework') continue;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        reactionBackLayerCtx.save();
        reactionBackLayerCtx.globalCompositeOperation = 'lighter';
        reactionBackLayerCtx.globalAlpha = alpha;
        reactionBackLayerCtx.fillStyle = p.color;
        reactionBackLayerCtx.beginPath();
        reactionBackLayerCtx.arc(p.x * tw, p.y * th, p.size * tw, 0, Math.PI * 2);
        reactionBackLayerCtx.fill();
        reactionBackLayerCtx.restore();
      }

      const vid = dom.viewfinder;
      if (state.hasValidPersonMask && segFeatherCanvas.width && vid && vid.videoWidth && vid.videoHeight) {
        const srcW = vid.videoWidth;
        const srcH = vid.videoHeight;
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
          const zSw = Math.round(sw / cropFactor);
          const zSh = Math.round(sh / cropFactor);
          sx += Math.round((sw - zSw) / 2);
          sy += Math.round((sh - zSh) / 2);
          sw = zSw;
          sh = zSh;
        }

        const scaleX = segFeatherCanvas.width / srcW;
        const scaleY = segFeatherCanvas.height / srcH;

        reactionBackLayerCtx.save();
        reactionBackLayerCtx.globalCompositeOperation = 'destination-out';
        if (isMirroredView) {
          reactionBackLayerCtx.translate(tw, 0);
          reactionBackLayerCtx.scale(-1, 1);
        }
        reactionBackLayerCtx.drawImage(
          segFeatherCanvas,
          sx * scaleX,
          sy * scaleY,
          sw * scaleX,
          sh * scaleY,
          0,
          0,
          tw,
          th
        );
        reactionBackLayerCtx.restore();
      } else if (state.laserDimLevel > 0.01 || state.laserShowActive) {
        const fx = state.subjectCenterNorm.x * tw;
        const fy = state.subjectCenterNorm.y * th;
        const rIn = Math.min(tw, th) * 0.16;
        const rOut = Math.min(tw, th) * 0.36;
        reactionBackLayerCtx.save();
        reactionBackLayerCtx.globalCompositeOperation = 'destination-out';
        const g = reactionBackLayerCtx.createRadialGradient(fx, fy, rIn, fx, fy, rOut);
        g.addColorStop(0, 'rgba(0,0,0,0.92)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        reactionBackLayerCtx.fillStyle = g;
        reactionBackLayerCtx.beginPath();
        reactionBackLayerCtx.arc(fx, fy, rOut, 0, Math.PI * 2);
        reactionBackLayerCtx.fill();
        reactionBackLayerCtx.restore();
      }

      reactionBackLayerCtx.restore();
      targetCtx.drawImage(reactionBackLayerCanvas, 0, 0, tw, th);
    }

    for (const p of state.reactionParticles) {
      if (p.kind === 'firework') continue;
      const progress = p.life / p.maxLife;
      const alpha = progress > 0.82 ? Math.max(0, (1 - progress) / 0.18) : 1;
      const px = p.x * tw;
      const py = p.y * th;

      if (p.kind === 'balloon') {
        const rad = p.radius * tw;
        targetCtx.save();
        targetCtx.globalAlpha = alpha * 0.94;
        targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        targetCtx.lineWidth = 1.3;
        targetCtx.beginPath();
        targetCtx.moveTo(px, py + rad * 1.18);
        targetCtx.quadraticCurveTo(px + Math.sin(p.wobblePhase) * 8, py + rad * 1.85, px, py + rad * 2.4);
        targetCtx.stroke();

        const bg = targetCtx.createRadialGradient(px - rad * 0.3, py - rad * 0.35, rad * 0.1, px, py, rad * 1.25);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.24, p.color);
        bg.addColorStop(1, '#111114');
        targetCtx.fillStyle = bg;
        targetCtx.beginPath();
        targetCtx.ellipse(px, py, rad * 0.92, rad * 1.16, 0, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.restore();
      } else if (p.kind === 'confetti') {
        const cw = p.w * tw;
        const ch = p.h * tw * Math.max(0.22, Math.abs(Math.cos(p.flipPhase)));
        targetCtx.save();
        targetCtx.globalAlpha = alpha;
        targetCtx.translate(px, py);
        targetCtx.rotate(p.rot);
        targetCtx.fillStyle = p.color;
        targetCtx.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
        targetCtx.restore();
      } else if (p.kind === 'heart3d') {
        drawGlossy3DHeart(targetCtx, px, py, p.size * tw, p.rot, alpha);
      }
    }

    for (const b of state.reactionBubbles) {
      drawThoughtThumbBubble(targetCtx, tw, th, b);
    }

    return true;
  }

  function startReactionEngineLoop() {
    if (state.isGalleryOpen) return;
    if (state.reactionLoopRaf !== null) return;
    ensureGestureRecognizerLoaded();
    ensurePortraitSegmenterLoaded();
    state.lastReactionFrameTs = performance.now();

    const loop = (now) => {
      if (state.isGalleryOpen || (!state.reactionsEnabled && !hasAnyActiveReactionEffects(now))) {
        stopReactionEngineLoop();
        return;
      }

      const dt = Math.min(0.08, Math.max(0.008, (now - state.lastReactionFrameTs) / 1000));
      state.lastReactionFrameTs = now;

      const inferInterval = state.isRecordingVideo ? 160 : 140;
      if (state.reactionsEnabled && now - state.lastGestureInferTs >= inferInterval) {
        state.lastGestureInferTs = now;
        processGestureRecognitionFrame(now);
      }

      const activeVisuals = hasAnyActiveReactionEffects(now);
      const stage = dom.viewfinderStage;
      const canvas = dom.reactionCanvas;

      if (activeVisuals) {
        stepReactionPhysics(dt, now);
        if (stage && canvas && reactionPreviewCtx) {
          const maxSide = 380;
          const ratio = (stage.clientWidth || 3) / (stage.clientHeight || 4);
          const tw = ratio >= 1 ? maxSide : Math.round(maxSide * ratio);
          const th = ratio < 1 ? maxSide : Math.round(maxSide / ratio);
          if (canvas.width !== tw || canvas.height !== th) {
            canvas.width = Math.max(180, tw);
            canvas.height = Math.max(180, th);
          }
          reactionPreviewCtx.clearRect(0, 0, canvas.width, canvas.height);
          renderReactionEffectsToCanvas(canvas, reactionPreviewCtx, isFrontCameraActive());
          canvas.classList.remove('hidden');
        }
      } else if (canvas && !canvas.classList.contains('hidden')) {
        canvas.classList.add('hidden');
      }

      state.reactionLoopRaf = requestAnimationFrame(loop);
    };

    state.reactionLoopRaf = requestAnimationFrame(loop);
  }

  function stopReactionEngineLoop() {
    if (state.reactionLoopRaf !== null) {
      cancelAnimationFrame(state.reactionLoopRaf);
      state.reactionLoopRaf = null;
    }
    clearAllReactionEffects();
  }

  // --------------------------------------------------------------------------
  // 0H. Sistem Hemat Baterai: Matikan Kamera Saat Galeri Dibuka & Nyalakan Lagi Saat Ditutup
  // --------------------------------------------------------------------------
  function pauseCameraForGallery() {
    if (state.cameraPausedForGallery) return;
    if (state.isCountdownRunning) cancelCountdownTimer();

    state.isGalleryOpen = true;
    state.cameraPausedForGallery = true;
    state.resumeZoomAfterGallery = state.currentZoom;

    if (state.zoomAnimRaf) {
      cancelAnimationFrame(state.zoomAnimRaf);
      state.zoomAnimRaf = null;
    }
    stopLensDigitAnimation();
    stopLiveFrameRing();
    stopReactionEngineLoop();
    setTorch(false);
    stopCurrentStream({ preserveRecordingState: false });
  }

  async function resumeCameraAfterGallery() {
    state.isGalleryOpen = false;
    if (!state.cameraPausedForGallery) return;
    state.cameraPausedForGallery = false;

    const zoomToRestore = state.resumeZoomAfterGallery || 1.0;
    await startCamera({ targetZoom: zoomToRestore });
  }

  // --------------------------------------------------------------------------
  // 1. Mode Kamera iPhone: POTRET (0) • FOTO (1) • VIDEO (2)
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
    }, 220);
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

    if (dom.modeTrack) dom.modeTrack.dataset.activeIndex = String(idx);
    dom.modeItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === validMode);
    });
    centerActiveModeItem();
    requestAnimationFrame(centerActiveModeItem);

    if (dom.cameraShell) dom.cameraShell.dataset.cameraMode = validMode;
    if (dom.viewfinderStage) dom.viewfinderStage.dataset.cameraMode = validMode;
    if (dom.btnShutter) dom.btnShutter.dataset.mode = validMode;
    closeTimerPicker();
    closeFilterPicker();

    if (!state.isRecordingVideo && dom.videoTimerPill) {
      dom.videoTimerPill.classList.add('hidden');
      dom.videoTimerPill.classList.remove('recording');
    }

    if (validMode === 'portrait') {
      if (dom.portraitDepthOverlay) dom.portraitDepthOverlay.classList.remove('hidden');
      if (dom.portraitLightingDock) dom.portraitLightingDock.classList.remove('hidden');
      if (dom.btnPortraitAperture) dom.btnPortraitAperture.classList.remove('hidden');
      if (dom.btnTimer) dom.btnTimer.classList.remove('hidden');
      if (dom.btnRatio) dom.btnRatio.classList.remove('hidden');
      if (dom.btnLiveToggle) dom.btnLiveToggle.classList.remove('hidden');
      updatePortraitApertureUI();
      centerActivePortraitLightingItem();
      requestAnimationFrame(centerActivePortraitLightingItem);
      if (!state.isGalleryOpen) startPortraitPreviewLoop();
    } else if (validMode === 'video') {
      stopPortraitPreviewLoop();
      if (dom.portraitDepthOverlay) dom.portraitDepthOverlay.classList.add('hidden');
      if (dom.portraitLightingDock) dom.portraitLightingDock.classList.add('hidden');
      if (dom.btnPortraitAperture) dom.btnPortraitAperture.classList.add('hidden');
      if (dom.apertureSliderTray) dom.apertureSliderTray.classList.add('hidden');
      if (dom.btnTimer) dom.btnTimer.classList.add('hidden');
      if (dom.videoTimerText) dom.videoTimerText.textContent = '00:00';
      if (dom.btnRatio) dom.btnRatio.classList.add('hidden');
      if (dom.btnLiveToggle) dom.btnLiveToggle.classList.add('hidden');
    } else {
      stopPortraitPreviewLoop();
      if (dom.portraitDepthOverlay) dom.portraitDepthOverlay.classList.add('hidden');
      if (dom.portraitLightingDock) dom.portraitLightingDock.classList.add('hidden');
      if (dom.btnPortraitAperture) dom.btnPortraitAperture.classList.add('hidden');
      if (dom.apertureSliderTray) dom.apertureSliderTray.classList.add('hidden');
      if (dom.btnTimer) dom.btnTimer.classList.remove('hidden');
      if (dom.btnRatio) dom.btnRatio.classList.remove('hidden');
      if (dom.btnLiveToggle) dom.btnLiveToggle.classList.remove('hidden');
    }
    applyExposureVisualFilter();
    updateLiveBadgePill();
    if (persist) saveCameraSettings();
    syncLiveFrameRingState();
  }

  // --------------------------------------------------------------------------
  // 2. Dimensi Foto HD Stabil (5 MP – 8 MP) & Safe ImageCapture
  // --------------------------------------------------------------------------
  function getAlignedCaptureSize(ratio, sourceWidth = 0, sourceHeight = 0) {
    if (state.cameraMode === 'video') return { width: 720, height: 1280 };

    const vid = dom.viewfinder;
    const rawW = sourceWidth || (vid && vid.videoWidth) || 1920;
    const rawH = sourceHeight || (vid && vid.videoHeight) || 1440;

    const baseLong = Math.max(rawW, rawH, 2560);
    const longSide = Math.min(3072, baseLong);
    const align16 = (val) => Math.max(16, Math.round(val / 16) * 16);

    if (ratio === '1:1') {
      const side = align16(Math.round(longSide * 0.78));
      return { width: side, height: side };
    }
    if (ratio === '9:16') {
      const h = align16(longSide);
      const w = align16(Math.round((h * 9) / 16));
      return { width: w, height: h };
    }
    const h = align16(longSide);
    const w = align16(Math.round((h * 3) / 4));
    return { width: w, height: h };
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

  async function grabFullSensorPhotoBitmapSafe() {
    if (state.torchActive || isFrontCameraActive()) return null;
    if (!state.imageCapturer || typeof state.imageCapturer.takePhoto !== 'function') return null;

    try {
      const photoSettings = {};
      if (state.photoCapabilities) {
        if (typeof state.photoCapabilities.imageWidth?.max === 'number') {
          photoSettings.imageWidth = Math.min(3264, state.photoCapabilities.imageWidth.max);
        }
        if (typeof state.photoCapabilities.imageHeight?.max === 'number') {
          photoSettings.imageHeight = Math.min(2448, state.photoCapabilities.imageHeight.max);
        }
      }

      const blob = await Promise.race([
        state.imageCapturer.takePhoto(Object.keys(photoSettings).length ? photoSettings : undefined),
        new Promise((_, reject) => setTimeout(() => reject(new Error('takePhoto timeout')), 950))
      ]);
      if (!blob) return null;

      if (typeof createImageBitmap === 'function') {
        return await createImageBitmap(blob);
      }

      const url = URL.createObjectURL(blob);
      try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      return null;
    }
  }

  function drawCroppedSourceToCanvas(sourceElem, targetCanvas, targetCtx, applyPortraitVignette = false, includeReactions = false, smoothingQuality = 'high') {
    if (!sourceElem) return false;
    const srcW = sourceElem.videoWidth || sourceElem.naturalWidth || sourceElem.width || 0;
    const srcH = sourceElem.videoHeight || sourceElem.naturalHeight || sourceElem.height || 0;
    if (!srcW || !srcH) return false;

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
    targetCtx.imageSmoothingQuality = smoothingQuality;
    const combinedFilter = buildCombinedVideoCssFilter();
    if (combinedFilter) {
      targetCtx.filter = combinedFilter;
    }
    if (shouldMirrorSavedSelfie()) {
      targetCtx.translate(tw, 0);
      targetCtx.scale(-1, 1);
    }
    targetCtx.drawImage(sourceElem, sx, sy, sw, sh, 0, 0, tw, th);
    targetCtx.restore();

    if (includeReactions && (state.reactionsEnabled || hasAnyActiveReactionEffects())) {
      renderReactionEffectsToCanvas(targetCanvas, targetCtx, shouldMirrorSavedSelfie());
    }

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

  function drawCroppedVideoFrame(targetCanvas, targetCtx, applyPortraitVignette = false, includeReactions = false, smoothingQuality = 'high') {
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) return false;
    return drawCroppedSourceToCanvas(vid, targetCanvas, targetCtx, applyPortraitVignette, includeReactions, smoothingQuality);
  }

  function renderCapturedOutputFrame(targetCanvas, targetCtx, isPortrait, sourceImage = null, fastMode = false) {
    const quality = fastMode ? 'medium' : 'high';
    if (isPortrait) {
      if (state.segmenterReady) {
        updateSegmentationMaskFromVideo(performance.now());
      }
      const ok = renderPortraitBokehToCanvas(targetCanvas, targetCtx, { includeVignette: true, sourceImage, fastMode });
      if (ok && (state.reactionsEnabled || hasAnyActiveReactionEffects())) {
        renderReactionEffectsToCanvas(targetCanvas, targetCtx, shouldMirrorSavedSelfie());
      }
      return ok;
    }
    if (sourceImage) {
      return drawCroppedSourceToCanvas(sourceImage, targetCanvas, targetCtx, false, true, quality);
    }
    return drawCroppedVideoFrame(targetCanvas, targetCtx, false, true, quality);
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

    canvas.width = Math.min(640, vid.videoWidth);
    canvas.height = Math.round(canvas.width * (vid.videoHeight / vid.videoWidth));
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
  // 4. Pembukaan Kamera Ringan (1920x1440 / 1600x1200 30fps) + Safe ImageCapture
  // --------------------------------------------------------------------------
  function stopCurrentStream({ preserveRecordingState = false } = {}) {
    stopLiveFrameRing();
    stopPortraitPreviewLoop();
    if (!preserveRecordingState) {
      resetFocusAndExposureState();
    }
    state.imageCapturer = null;
    state.photoCapabilities = null;
    state.torchActive = false;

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
    if (dom.btnFlash) {
      dom.btnFlash.dataset.mode = validMode;
      dom.btnFlash.innerHTML = FLASH_ICONS[validMode] || FLASH_ICONS.off;
    }
    dom.flashOptBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.flashVal === validMode);
    });
    updateFlashButtonAvailability();
    if (persist) saveCameraSettings();
  }

  function parseTimerOptionSeconds(btn) {
    if (!btn) return 0;
    const raw =
      btn.dataset.timerVal ??
      btn.dataset.timer ??
      btn.dataset.seconds ??
      btn.dataset.sec ??
      btn.getAttribute('value') ??
      btn.textContent;
    const digits = String(raw || '').replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function setTimerSecondsUI(seconds, { persist = true } = {}) {
    const rawVal = parseInt(String(seconds).replace(/\D/g, ''), 10) || 0;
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

    dom.timerOptBtns = Array.from(document.querySelectorAll('#timerPickerTray .timer-opt-btn, #timerPickerTray button'));
    dom.timerOptBtns.forEach((btn) => {
      const btnSec = parseTimerOptionSeconds(btn);
      btn.classList.toggle('active', btnSec === val);
    });
    if (persist) saveCameraSettings();
  }

  function openTimerPicker() {
    if (!dom.timerPickerTray) return;
    dom.timerPickerTray.classList.remove('hidden');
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
    const totalSec = parseInt(String(seconds), 10) || 0;
    if (totalSec <= 0) {
      handlePhotoOrPortraitCapture();
      return;
    }
    if (state.isCountdownRunning || state.isCapturing) return;

    state.isCountdownRunning = true;
    if (dom.btnShutter) dom.btnShutter.classList.add('counting');

    if (dom.countdownOverlay) {
      dom.countdownOverlay.classList.remove('hidden');
      dom.countdownOverlay.setAttribute('aria-hidden', 'false');
    }

    let remaining = totalSec;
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
    if (!dom.btnFlash) return;
    const isRear = !isFrontCameraActive();
    const isUltrawideActive = isRear && state.currentZoom < 0.98;
    const flashUnavailable = isUltrawideActive || (isRear && !state.supportsTorch);

    dom.btnFlash.classList.toggle('disabled-lens', flashUnavailable);
    dom.btnFlash.disabled = flashUnavailable;

    if (flashUnavailable) {
      dom.btnFlash.classList.remove('active');
      if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
    } else {
      dom.btnFlash.classList.toggle('active', state.flashMode !== 'off');
    }
  }

  async function initHardwareImageCapturer(track) {
    state.imageCapturer = null;
    state.photoCapabilities = null;
    if (!track || typeof window.ImageCapture !== 'function') return;
    try {
      const capturer = new ImageCapture(track);
      state.imageCapturer = capturer;
      if (typeof capturer.getPhotoCapabilities === 'function') {
        const photoCaps = await capturer.getPhotoCapabilities();
        state.photoCapabilities = photoCaps;
      }
    } catch {}
  }

  async function startCamera({ deviceId = null, targetZoom = 1.0 } = {}) {
    if (state.isGalleryOpen) return false;
    state.currentZoom = targetZoom;
    if (dom.cameraFallback) dom.cameraFallback.classList.add('hidden');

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
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 2000))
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
        if (dom.fallbackMessage) {
          dom.fallbackMessage.textContent = 'Kamera belum diizinkan atau sedang dipakai aplikasi lain.';
        }
        if (dom.cameraFallback) dom.cameraFallback.classList.remove('hidden');
        return false;
      }
    }

    if (state.isGalleryOpen) {
      stream.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      return false;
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
    suppressNativeMediaCallout(dom.viewfinder, { disablePointer: true });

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
    state.torchActive = false;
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

    initHardwareImageCapturer(state.videoTrack);

    const minAllowed = getMinAllowedZoom();
    if (state.currentZoom < minAllowed) {
      state.currentZoom = minAllowed;
    }
    if (dom.zoomRangeInput) dom.zoomRangeInput.min = minAllowed.toFixed(1);

    await applySmoothZoom(state.currentZoom);
    updateZoomUI(state.currentZoom);
    updateFlashButtonAvailability();
    updateLiveBadgePill();
    updateReactionBadgePill();
    applyExposureVisualFilter();

    if (state.isRecordingVideo && state.flashMode === 'on' && !dom.btnFlash.disabled) {
      setTorch(true);
    }

    if (state.cameraMode === 'portrait' && !state.isRecordingVideo && !state.isGalleryOpen) {
      startPortraitPreviewLoop();
    }

    if (state.reactionsEnabled && !state.isGalleryOpen) {
      startReactionEngineLoop();
    }

    syncLiveFrameRingState();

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
    if (state.isSwitchingLens || state.isGalleryOpen) return;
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

    if (dom.btnLens06) dom.btnLens06.classList.toggle('hidden', !showUltrawideBtn);
    if (dom.zoomRangeInput) dom.zoomRangeInput.min = getMinAllowedZoom().toFixed(1);

    if (dom.lensStatusBadge) {
      dom.lensStatusBadge.textContent = isSelfie && Math.abs(z - 1.0) < 0.05 ? 'DEPAN' : formatted;
    }
    if (dom.zoomSliderValue) dom.zoomSliderValue.textContent = z.toFixed(1);
    if (dom.zoomRangeInput) dom.zoomRangeInput.value = z.toFixed(1);

    [dom.btnLens06, dom.btnLens10, dom.btnLens20].forEach((b) => {
      if (b) b.classList.remove('active');
    });
    if (dom.btnLens06) dom.btnLens06.textContent = '0.6';
    if (dom.btnLens10) dom.btnLens10.textContent = '1';
    if (dom.btnLens20) dom.btnLens20.textContent = '2';

    if (showUltrawideBtn && z < 0.98 && dom.btnLens06) {
      dom.btnLens06.classList.add('active');
      dom.btnLens06.textContent = `${z.toFixed(1)}x`;
    } else if (z >= 1.98 && dom.btnLens20) {
      dom.btnLens20.classList.add('active');
      dom.btnLens20.textContent = `${z.toFixed(1)}x`;
    } else if (dom.btnLens10) {
      dom.btnLens10.classList.add('active');
      dom.btnLens10.textContent = `${z.toFixed(1)}x`;
    }
  }

  function revealZoomSliderTemporarily() {
    if (dom.apertureSliderTray) dom.apertureSliderTray.classList.add('hidden');
    if (dom.zoomSliderTray) dom.zoomSliderTray.classList.remove('hidden');
    clearTimeout(state.zoomTrayHideTimer);
    state.zoomTrayHideTimer = setTimeout(() => {
      if (dom.zoomSliderTray) dom.zoomSliderTray.classList.add('hidden');
    }, 2600);
  }

  // --------------------------------------------------------------------------
  // 5. Frame Ring Buffer + Exact-Duration MP4 Builder (2.4s - 2.8s, <= 3.0s)
  // --------------------------------------------------------------------------
  function releaseStoredFrame(entry) {
    if (!entry || !entry.bmp) return;
    if (typeof entry.bmp.close === 'function') {
      try { entry.bmp.close(); } catch {}
    } else if (entry.bmp instanceof HTMLCanvasElement) {
      entry.bmp.width = 1;
      entry.bmp.height = 1;
    }
    entry.bmp = null;
  }

  function clearLiveFrameRing() {
    const ring = state.liveFrameRing;
    while (ring.frames.length > 0) {
      releaseStoredFrame(ring.frames.shift());
    }
  }

  function shouldRunLiveFrameRing() {
    return (
      Boolean(state.liveEnabled) &&
      state.cameraMode !== 'video' &&
      !state.isRecordingVideo &&
      !state.isGalleryOpen &&
      Boolean(state.stream)
    );
  }

  function stopLiveFrameRing() {
    const ring = state.liveFrameRing;
    ring.active = false;
    if (ring.loopHandle !== null) {
      const vid = dom.viewfinder;
      if (ring.useRvfc && vid && typeof vid.cancelVideoFrameCallback === 'function') {
        try { vid.cancelVideoFrameCallback(ring.loopHandle); } catch {}
      } else {
        clearInterval(ring.loopHandle);
      }
      ring.loopHandle = null;
    }
    clearLiveFrameRing();
  }

  function sampleOneFrameIntoLiveRing(now = performance.now()) {
    const ring = state.liveFrameRing;
    if (!ring.active) return;
    if (now - ring.lastSampleTs < 56) return; // ~16-18 fps ringan di memori (~45 frame untuk 2.7 detik)
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || vid.paused || !vid.videoWidth) return;

    ring.lastSampleTs = now;

    const isPortrait = state.cameraMode === 'portrait';
    const captureSize = getAlignedCaptureSize(state.aspectRatio);
    const maxDim = isPortrait ? 360 : 440;
    const scale = Math.min(1, maxDim / Math.max(captureSize.width, captureSize.height));
    const w = Math.max(2, Math.floor((captureSize.width * scale) / 2) * 2);
    const h = Math.max(2, Math.floor((captureSize.height * scale) / 2) * 2);

    if (!ring.sampleCanvas) {
      ring.sampleCanvas = document.createElement('canvas');
      ring.sampleCtx = ring.sampleCanvas.getContext('2d', { alpha: false, desynchronized: true });
    }
    if (ring.sampleCanvas.width !== w || ring.sampleCanvas.height !== h) {
      ring.sampleCanvas.width = w;
      ring.sampleCanvas.height = h;
    }

    if (!renderCapturedOutputFrame(ring.sampleCanvas, ring.sampleCtx, isPortrait, null, true)) {
      return;
    }

    const frameCopy = document.createElement('canvas');
    frameCopy.width = w;
    frameCopy.height = h;
    const copyCtx = frameCopy.getContext('2d', { alpha: false });
    copyCtx.drawImage(ring.sampleCanvas, 0, 0);

    ring.frames.push({ bmp: frameCopy, ts: now });

    // Saat belum menjepret, simpan maksimum 1.40 detik riwayat frame sebelum shutter
    const maxHistoryMs = state.isCapturing ? 3400 : 1400;
    const cutoff = now - maxHistoryMs;
    while (ring.frames.length > 2 && ring.frames[0].ts < cutoff) {
      releaseStoredFrame(ring.frames.shift());
    }
  }

  function startLiveFrameRing() {
    if (!shouldRunLiveFrameRing()) return;
    if (state.liveFrameRing.active && state.liveFrameRing.loopHandle !== null) return;

    const ring = state.liveFrameRing;
    ring.active = true;
    ring.lastSampleTs = 0;

    const vid = dom.viewfinder;
    const useRvfc = vid && typeof vid.requestVideoFrameCallback === 'function';
    ring.useRvfc = useRvfc;

    if (useRvfc) {
      const onFrame = (now) => {
        if (!ring.active) return;
        sampleOneFrameIntoLiveRing(now);
        ring.loopHandle = vid.requestVideoFrameCallback(onFrame);
      };
      ring.loopHandle = vid.requestVideoFrameCallback(onFrame);
    } else {
      ring.loopHandle = setInterval(() => {
        if (ring.active) sampleOneFrameIntoLiveRing(performance.now());
      }, 60);
    }
  }

  function syncLiveFrameRingState() {
    if (shouldRunLiveFrameRing()) {
      startLiveFrameRing();
    } else {
      stopLiveFrameRing();
    }
  }

  async function encodeTrimmedFramesToExactMp4(selectedFrames, targetDurationMs) {
    if (!selectedFrames || selectedFrames.length < 4 || typeof MediaRecorder === 'undefined') {
      return null;
    }

    const firstBmp = selectedFrames[0].bmp;
    const w = firstBmp.width || 360;
    const h = firstBmp.height || 480;

    const encCanvas = document.createElement('canvas');
    encCanvas.width = w;
    encCanvas.height = h;
    const encCtx = encCanvas.getContext('2d', { alpha: false });
    encCtx.drawImage(firstBmp, 0, 0, w, h);

    const stream = encCanvas.captureStream(0);
    const track = stream.getVideoTracks()[0];
    const options = getOptimalVideoOptions(3_600_000);

    let recorder = null;
    try {
      recorder = new MediaRecorder(stream, options);
    } catch {
      try {
        recorder = new MediaRecorder(stream);
      } catch {
        stream.getTracks().forEach((t) => { try { t.stop(); } catch {} });
        return null;
      }
    }

    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    const clampedDurationMs = Math.max(2350, Math.min(2950, Math.round(targetDurationMs)));
    const firstTs = selectedFrames[0].ts;
    const lastTs = selectedFrames[selectedFrames.length - 1].ts;
    const sourceSpanMs = Math.max(1, lastTs - firstTs);

    recorder.start();
    await nextAnimationFrame();

    const playStart = performance.now();
    for (let i = 0; i < selectedFrames.length; i++) {
      const f = selectedFrames[i];
      if (!f.bmp) continue;

      const normPos = (f.ts - firstTs) / sourceSpanMs;
      const targetOffset = normPos * clampedDurationMs;
      const waitMs = targetOffset - (performance.now() - playStart);
      if (waitMs > 4) {
        await sleep(waitMs);
      }

      encCtx.drawImage(f.bmp, 0, 0, w, h);
      if (track && typeof track.requestFrame === 'function') {
        track.requestFrame();
      }
    }

    const remainingTail = clampedDurationMs - (performance.now() - playStart);
    if (remainingTail > 10) {
      await sleep(remainingTail);
      if (track && typeof track.requestFrame === 'function') {
        track.requestFrame();
      }
    }

    if (recorder.state !== 'inactive') {
      try { recorder.stop(); } catch {}
    }
    await donePromise;

    stream.getTracks().forEach((t) => {
      try { t.stop(); } catch {}
    });

    const mimeType = recorder.mimeType || options.mimeType || 'video/mp4';
    const blob = new Blob(chunks, { type: mimeType });
    const actualDurationMs = await measureActualVideoBlobDurationMs(blob, clampedDurationMs);

    return {
      blob,
      durationMs: actualDurationMs
    };
  }

  async function buildExactLiveClipFromFrameRing(peakCaptureTs) {
    const ring = state.liveFrameRing;
    if (!ring.frames || ring.frames.length < 4) return null;

    // Ambil tepat ~1.25 detik sebelum shutter hingga ~1.35 detik setelah shutter (total ~2.60 detik, selalu <= 2.95s)
    const preWindowMs = 1250;
    const postWindowMs = 1350;
    const minTs = peakCaptureTs - preWindowMs;
    const maxTs = peakCaptureTs + postWindowMs;

    const snapshot = ring.frames.filter((f) => f.bmp && f.ts >= minTs && f.ts <= maxTs);

    // Lepaskan referensi di ring agar tidak dibersihkan saat proses encoding berjalan
    ring.frames = [];

    if (snapshot.length < 4) {
      snapshot.forEach(releaseStoredFrame);
      return null;
    }

    const clipStartTs = snapshot[0].ts;
    const clipEndTs = snapshot[snapshot.length - 1].ts;
    const spanMs = Math.max(2350, Math.min(2900, clipEndTs - clipStartTs));

    try {
      const encoded = await encodeTrimmedFramesToExactMp4(snapshot, spanMs);
      if (!encoded || !encoded.blob || encoded.blob.size < 2048) return null;

      const peakRatio = Math.max(0.2, Math.min(0.8, (peakCaptureTs - clipStartTs) / Math.max(1, clipEndTs - clipStartTs)));
      const peakOffsetMs = Math.round(encoded.durationMs * peakRatio);

      return {
        blob: encoded.blob,
        durationMs: encoded.durationMs,
        peakOffsetMs
      };
    } finally {
      snapshot.forEach(releaseStoredFrame);
    }
  }

  async function setTorch(enabled) {
    const targetState = Boolean(enabled);
    state.torchActive = targetState;

    if (isFrontCameraActive()) {
      if (dom.retinaFlashOverlay) dom.retinaFlashOverlay.classList.toggle('active', targetState);
      return;
    }
    if (!state.videoTrack || !state.supportsTorch) return;
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ torch: targetState }] });
    } catch {}
  }

  async function captureBestPeakStill(isPortrait, bestScoreSoFar, { useHardwarePhoto = false } = {}) {
    await nextAnimationFrame();
    const rawBitmap = useHardwarePhoto ? await grabFullSensorPhotoBitmapSafe() : null;
    try {
      const srcW = rawBitmap ? (rawBitmap.width || rawBitmap.naturalWidth) : 0;
      const srcH = rawBitmap ? (rawBitmap.height || rawBitmap.naturalHeight) : 0;
      const size = getAlignedCaptureSize(state.aspectRatio, srcW, srcH);

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = size.width;
      tempCanvas.height = size.height;
      const tempCtx = tempCanvas.getContext('2d', { alpha: false });

      if (!renderCapturedOutputFrame(tempCanvas, tempCtx, isPortrait, rawBitmap, false)) {
        tempCanvas.width = 1;
        tempCanvas.height = 1;
        return bestScoreSoFar;
      }

      const score = scoreCanvasBrightnessFast(tempCanvas);
      if (score >= bestScoreSoFar) {
        dom.bufferCanvas.width = size.width;
        dom.bufferCanvas.height = size.height;
        bufferCtx.drawImage(tempCanvas, 0, 0);
        tempCanvas.width = 1;
        tempCanvas.height = 1;
        return score;
      }

      tempCanvas.width = 1;
      tempCanvas.height = 1;
      return bestScoreSoFar;
    } finally {
      if (rawBitmap && typeof rawBitmap.close === 'function') {
        try { rawBitmap.close(); } catch {}
      }
    }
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
  // 6. Perekaman VIDEO 30fps Mulus Tanpa Patah-Patah
  // --------------------------------------------------------------------------
  function getStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  }

  function getOptimalVideoOptions(bitrate = 7_500_000) {
    const codecs = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/webm;codecs=h264,opus',
      'video/webm;codecs=h264',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp8',
      'video/mp4',
      'video/webm'
    ];

    for (const mimeType of codecs) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mimeType)) {
        return {
          mimeType,
          videoBitsPerSecond: bitrate
        };
      }
    }
    return { videoBitsPerSecond: bitrate };
  }

  function buildUnifiedVideoTrack() {
    const vidSize = getAlignedCaptureSize('9:16');
    const recCanvas = dom.videoRecordCanvas;
    recCanvas.width = vidSize.width;
    recCanvas.height = vidSize.height;

    const canvasStream = recCanvas.captureStream(0);
    const canvasTrack = canvasStream.getVideoTracks()[0];

    const renderLatestVideoFrame = () => {
      const shouldDrawReactions = state.reactionsEnabled || hasAnyActiveReactionEffects();
      if (!drawCroppedVideoFrame(recCanvas, videoRecordCtx, false, shouldDrawReactions, 'low')) {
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
          if (shouldDrawReactions) {
            renderReactionEffectsToCanvas(recCanvas, videoRecordCtx, shouldMirrorSavedSelfie());
          }
        }
      }

      if (canvasTrack && typeof canvasTrack.requestFrame === 'function') {
        canvasTrack.requestFrame();
      }
    };

    renderLatestVideoFrame();
    let active = true;

    const vid = dom.viewfinder;
    const useRvfc = vid && typeof vid.requestVideoFrameCallback === 'function';
    state.videoRenderUseRvfc = useRvfc;

    if (useRvfc) {
      const pumpVideoFrame = () => {
        if (!active) return;
        renderLatestVideoFrame();
        state.videoRenderHandle = vid.requestVideoFrameCallback(pumpVideoFrame);
      };
      state.videoRenderHandle = vid.requestVideoFrameCallback(pumpVideoFrame);
    } else {
      state.videoRenderHandle = setInterval(() => {
        if (active) renderLatestVideoFrame();
      }, 33);
    }

    return {
      track: canvasTrack,
      cleanup: () => {
        active = false;
        if (state.videoRenderHandle !== null) {
          if (state.videoRenderUseRvfc && vid && typeof vid.cancelVideoFrameCallback === 'function') {
            try { vid.cancelVideoFrameCallback(state.videoRenderHandle); } catch {}
          } else {
            clearInterval(state.videoRenderHandle);
          }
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
    if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
    closeFilterPicker();
    closeTimerPicker();
    triggerHaptic(18);
    playShutterAudioEffect('video-start');

    stopLiveFrameRing();
    stopPortraitPreviewLoop();

    if (state.flashMode === 'on' && dom.btnFlash && !dom.btnFlash.disabled) {
      setTorch(true);
    }

    let audioTracks = [];
    try {
      state.audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      audioTracks = state.audioStream.getAudioTracks();
    } catch {
      state.audioStream = null;
    }

    state.usedReactionDuringVideo = Boolean(state.reactionsEnabled);
    const pipeline = buildUnifiedVideoTrack();
    state.videoStreamCleanup = pipeline.cleanup;

    const recordStream = new MediaStream([pipeline.track, ...audioTracks]);
    const options = getOptimalVideoOptions(7_500_000);

    state.recordedChunks = [];
    try {
      state.mediaRecorder = new MediaRecorder(recordStream, options);
    } catch {
      try {
        state.mediaRecorder = new MediaRecorder(recordStream);
      } catch {
        if (state.videoStreamCleanup) {
          state.videoStreamCleanup();
          state.videoStreamCleanup = null;
        }
        return;
      }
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

      const finalMime = state.mediaRecorder.mimeType || 'video/mp4';
      const isMp4 = finalMime.includes('mp4');
      const ext = isMp4 ? 'mp4' : 'webm';
      const blob = new Blob(state.recordedChunks, { type: finalMime });
      state.recordedChunks = [];

      const vidSize = getAlignedCaptureSize('9:16');
      dom.bufferCanvas.width = vidSize.width;
      dom.bufferCanvas.height = vidSize.height;
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, false, true, 'high');
      const thumbDataUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.90);
      const compactThumbUrl = createCompactThumbnailFromCanvas(dom.bufferCanvas) || thumbDataUrl;

      const filterSuffix = state.activeFilter !== 'none' ? ` • Filter ${getActiveColorFilterLabel()}` : '';
      const reactionSuffix = state.usedReactionDuringVideo ? ' • Reaksi Aktif' : '';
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
        metaText: `Video MyJepret (${ext.toUpperCase()})${reactionSuffix}${filterSuffix} • ${(blob.size / (1024 * 1024)).toFixed(2)} MB`
      };

      await saveMediaToLocalGallery(record);
    };

    state.isRecordingVideo = true;
    state.videoSeconds = 0;
    if (dom.cameraShell) dom.cameraShell.dataset.recording = 'true';
    if (dom.btnShutter) dom.btnShutter.classList.add('recording');
    if (dom.videoTimerText) dom.videoTimerText.textContent = '00:00';
    if (dom.videoTimerPill) {
      dom.videoTimerPill.classList.remove('hidden');
      dom.videoTimerPill.classList.add('recording');
    }

    state.videoTimerInterval = setInterval(() => {
      state.videoSeconds += 1;
      const mins = String(Math.floor(state.videoSeconds / 60)).padStart(2, '0');
      const secs = String(state.videoSeconds % 60).padStart(2, '0');
      if (dom.videoTimerText) dom.videoTimerText.textContent = `${mins}:${secs}`;
    }, 1000);

    state.mediaRecorder.start(1000);
  }

  function stopVideoRecording() {
    if (!state.isRecordingVideo) return;
    triggerHaptic([14, 40, 14]);
    playShutterAudioEffect('video-stop');
    state.isRecordingVideo = false;
    if (dom.cameraShell) dom.cameraShell.dataset.recording = 'false';
    clearInterval(state.videoTimerInterval);
    if (dom.btnShutter) dom.btnShutter.classList.remove('recording');
    if (dom.videoTimerPill) {
      dom.videoTimerPill.classList.remove('recording');
      dom.videoTimerPill.classList.add('hidden');
    }
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      state.mediaRecorder.stop();
    }
    if (state.cameraMode === 'portrait' && !state.isGalleryOpen) {
      startPortraitPreviewLoop();
    }
    syncLiveFrameRingState();
  }

  async function handlePhotoOrPortraitCapture() {
    if (state.isCapturing || state.isRecordingVideo || state.isGalleryOpen) return;
    if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
    closeFilterPicker();
    closeTimerPicker();
    triggerHaptic(18);
    playShutterAudioEffect('photo');
    state.isCapturing = true;
    if (dom.btnShutter) dom.btnShutter.classList.add('capturing');

    const shutterTs = performance.now();
    const initialSize = getAlignedCaptureSize(state.aspectRatio);
    dom.bufferCanvas.width = initialSize.width;
    dom.bufferCanvas.height = initialSize.height;
    const isPortrait = state.cameraMode === 'portrait';

    if (state.liveEnabled && !state.liveFrameRing.active) {
      startLiveFrameRing();
    }

    const hardwareCapable =
      (!dom.btnFlash || !dom.btnFlash.disabled) &&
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

    let bestScore = -1;
    let peakCaptureTs = shutterTs;

    try {
      if (!shouldTriggerFlash) {
        bestScore = await captureBestPeakStill(isPortrait, -1, { useHardwarePhoto: !state.liveEnabled });
        peakCaptureTs = performance.now();

        if (state.liveEnabled) {
          // Lanjutkan sampling frame selama 1.35s setelah shutter agar total durasi eksak ~2.6s (2.4s - 2.8s)
          await sleep(1350);
        } else {
          await sleep(30);
        }
      } else {
        bestScore = await captureBestPeakStill(isPortrait, -1, { useHardwarePhoto: false });
        if (state.liveEnabled) await sleep(180);
        await setTorch(true);
        await sleep(150);
        await setTorch(false);

        await sleep(150);

        await setTorch(true);
        await sleep(400);
        bestScore = await captureBestPeakStill(isPortrait, -1, { useHardwarePhoto: false });
        peakCaptureTs = performance.now();
        await sleep(110);
        bestScore = await captureBestPeakStill(isPortrait, bestScore, { useHardwarePhoto: false });
        await setTorch(false);
        if (state.liveEnabled) await sleep(420);
      }

      const clipResult = state.liveEnabled ? await buildExactLiveClipFromFrameRing(peakCaptureTs) : null;

      const outW = dom.bufferCanvas.width;
      const outH = dom.bufferCanvas.height;
      const mpText = ((outW * outH) / 1_000_000).toFixed(1);

      const stillBlob = await new Promise((resolve) =>
        dom.bufferCanvas.toBlob((b) => resolve(b), 'image/jpeg', 0.94)
      );
      if (!stillBlob) return;

      const hdObjectUrl = URL.createObjectURL(stillBlob);
      const compactThumbUrl = createCompactThumbnailFromCanvas(dom.bufferCanvas) || hdObjectUrl;

      const prefix = isPortrait ? 'MyJepret_PT' : 'MyJepret';
      const fileName = `${prefix}_${getStamp()}.jpg`;
      const recordId = `img_${Date.now()}`;

      let finalBlob = stillBlob;
      let mp4Blob = null;
      let isMotion = false;
      let badgeText = isPortrait ? 'PT' : 'JPG';
      const lightingTitle = getPortraitLightingLabel();
      const filterSuffix = state.activeFilter !== 'none' ? ` • ${getActiveColorFilterLabel()}` : '';
      let metaText = isPortrait
        ? `Potret • ${lightingTitle}${filterSuffix} (ƒ${state.portraitAperture.toFixed(1)} • ${state.currentZoom.toFixed(1)}x) • ${outW}×${outH} (${mpText} MP)`
        : `Foto HD${filterSuffix} (${state.currentZoom.toFixed(1)}x) • ${outW}×${outH} (${mpText} MP)`;

      if (clipResult && clipResult.blob && clipResult.blob.size > 2048) {
        const [stillJpegBytes, clipBuf] = await Promise.all([
          stillBlob.arrayBuffer().then((b) => new Uint8Array(b)),
          clipResult.blob.arrayBuffer()
        ]);
        const clipBytes = new Uint8Array(clipBuf);
        const presentationTimestampUs = Math.round(clipResult.peakOffsetMs * 1000);
        const durationSec = (clipResult.durationMs / 1000).toFixed(1);

        finalBlob = buildAndroidMotionPhotoJpg(stillJpegBytes, clipBytes, presentationTimestampUs);
        mp4Blob = clipResult.blob;
        isMotion = true;
        badgeText = 'LIVE';
        metaText = `Live Photo HD (.JPG)${filterSuffix} • ${durationSec}s • ${outW}×${outH} (${mpText} MP) • ${(finalBlob.size / (1024 * 1024)).toFixed(2)} MB`;
      }

      await saveMediaToLocalGallery({
        id: recordId,
        createdAt: Date.now(),
        fileName,
        blob: finalBlob,
        thumbDataUrl: hdObjectUrl,
        compactThumbUrl,
        hdObjectUrl,
        mp4Blob,
        isMotion,
        isPureVideo: false,
        badgeText,
        metaText
      });
    } finally {
      await setTorch(false);
      state.isCapturing = false;
      if (dom.btnShutter) dom.btnShutter.classList.remove('capturing');

      dom.bufferCanvas.width = 2;
      dom.bufferCanvas.height = 2;
      portraitFgCanvas.width = 2;
      portraitFgCanvas.height = 2;
      lightingFxCanvas.width = 2;
      lightingFxCanvas.height = 2;
    }
  }

  // --------------------------------------------------------------------------
  // 7. Galeri Lokal ala iOS Photos
  // --------------------------------------------------------------------------
  function releaseActiveVideoUrl() {
    if (state.activeVideoObjectUrl) {
      URL.revokeObjectURL(state.activeVideoObjectUrl);
      state.activeVideoObjectUrl = null;
    }
  }

  function formatGalleryTimestamp(ts) {
    if (!ts) return 'Hari Ini';
    const d = new Date(ts);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const timeStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    if (isToday) return `Hari Ini • ${timeStr}`;

    const dateStr = d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined
    });
    return `${dateStr} • ${timeStr}`;
  }

  function getFilteredGalleryItems() {
    const f = state.galleryFilter;
    if (f === 'live') {
      return state.galleryItems.filter((it) => it.isMotion || it.badgeText === 'LIVE');
    }
    if (f === 'photo') {
      return state.galleryItems.filter((it) => !it.isMotion && !it.isPureVideo && it.badgeText !== 'LIVE' && it.badgeText !== 'VID');
    }
    if (f === 'video') {
      return state.galleryItems.filter((it) => it.isPureVideo || it.badgeText === 'VID');
    }
    return state.galleryItems;
  }

  function switchGalleryScreen(screen) {
    if (!dom.galleryBrowserView || !dom.galleryViewerView) return;
    const isViewer = screen === 'viewer' && Boolean(state.activeItem);
    dom.galleryBrowserView.classList.toggle('hidden', isViewer);
    dom.galleryViewerView.classList.toggle('hidden', !isViewer);

    if (!isViewer) {
      if (dom.previewLiveVideo) dom.previewLiveVideo.pause();
      if (dom.galInfoSheet) dom.galInfoSheet.classList.add('hidden');
      renderGalleryGrid();
    }
  }

  function setGallerySelectMode(enabled) {
    state.gallerySelectMode = Boolean(enabled);
    if (!state.gallerySelectMode) {
      state.selectedIds.clear();
    }
    if (dom.btnSelectMode) {
      dom.btnSelectMode.textContent = state.gallerySelectMode ? 'Selesai' : 'Pilih';
      dom.btnSelectMode.classList.toggle('active', state.gallerySelectMode);
    }
    updateGallerySelectionBar();
  }

  function updateGallerySelectionBar() {
    if (!dom.galSelectionBar) return;
    const count = state.selectedIds.size;
    dom.galSelectionBar.classList.toggle('hidden', !state.gallerySelectMode);
    if (dom.galSelectedCountText) {
      dom.galSelectedCountText.textContent = `${count} Dipilih`;
    }
    if (dom.btnBatchDownload) dom.btnBatchDownload.disabled = count === 0;
    if (dom.btnBatchDelete) dom.btnBatchDelete.disabled = count === 0;
  }

  function toggleItemSelection(id) {
    if (state.selectedIds.has(id)) {
      state.selectedIds.delete(id);
    } else {
      state.selectedIds.add(id);
    }
    updateGallerySelectionBar();
    renderGalleryGrid();
  }

  function setGalleryCategoryFilter(filterKey) {
    state.galleryFilter = filterKey || 'all';
    dom.galFilterChips.forEach((chip) => {
      const isSelected = chip.dataset.galFilter === state.galleryFilter;
      chip.classList.toggle('active', isSelected);
      chip.setAttribute('aria-selected', String(isSelected));
    });
    renderGalleryGrid();
  }

  function renderGalleryGrid() {
    if (!dom.galleryGridContainer) return;
    const allItems = state.galleryItems;
    const visibleItems = getFilteredGalleryItems();

    const totalBytes = allItems.reduce((acc, it) => acc + (it.fileSize || (it.blob ? it.blob.size : 0)), 0);
    const totalMb = (totalBytes / (1024 * 1024)).toFixed(1);
    if (dom.galleryStorageInfo) {
      dom.galleryStorageInfo.textContent = `${allItems.length} item • ${totalMb} MB`;
    }

    if (dom.btnSelectMode) {
      dom.btnSelectMode.classList.toggle('hidden', visibleItems.length === 0);
    }
    if (dom.btnClearAllGallery) {
      dom.btnClearAllGallery.classList.toggle('hidden', allItems.length === 0 || state.gallerySelectMode);
    }

    dom.galleryGridContainer.innerHTML = '';
    if (visibleItems.length === 0) {
      if (dom.galleryEmptyState) dom.galleryEmptyState.classList.remove('hidden');
      return;
    }
    if (dom.galleryEmptyState) dom.galleryEmptyState.classList.add('hidden');

    for (const item of visibleItems) {
      const tile = document.createElement('div');
      const isSelected = state.selectedIds.has(item.id);
      tile.className = `gal-tile${isSelected ? ' selected' : ''}`;

      const img = document.createElement('img');
      img.src = item.compactThumbUrl || item.thumbDataUrl;
      img.alt = item.fileName;
      img.loading = 'lazy';
      tile.appendChild(img);

      if (item.badgeText && item.badgeText !== 'JPG') {
        const badge = document.createElement('span');
        badge.className = `gal-tile-badge${item.isMotion ? ' live' : ''}`;
        badge.textContent = item.badgeText;
        tile.appendChild(badge);
      }

      if (state.gallerySelectMode) {
        const checkCircle = document.createElement('span');
        checkCircle.className = 'gal-tile-check';
        if (isSelected) {
          checkCircle.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none">
            <path d="M5 12.5L9.5 17L19 7.5" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>`;
        }
        tile.appendChild(checkCircle);
      }

      tile.addEventListener('click', () => {
        triggerHaptic(10);
        if (state.gallerySelectMode) {
          toggleItemSelection(item.id);
        } else {
          openSingleItemPreview(item);
        }
      });

      dom.galleryGridContainer.appendChild(tile);
    }
  }

  function renderViewerFilmstrip(visibleItems, activeId) {
    if (!dom.galFilmstrip) return;
    dom.galFilmstrip.innerHTML = '';

    let activeElem = null;
    for (const item of visibleItems) {
      const thumbBtn = document.createElement('div');
      const isCurrent = item.id === activeId;
      thumbBtn.className = `gal-film-item${isCurrent ? ' active' : ''}`;

      const img = document.createElement('img');
      img.src = item.compactThumbUrl || item.thumbDataUrl;
      img.alt = item.fileName;
      thumbBtn.appendChild(img);

      thumbBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (item.id !== activeId) {
          triggerHaptic(8);
          openSingleItemPreview(item);
        }
      });

      dom.galFilmstrip.appendChild(thumbBtn);
      if (isCurrent) activeElem = thumbBtn;
    }

    if (activeElem) {
      requestAnimationFrame(() => {
        activeElem.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      });
    }
  }

  function navigateViewerRelative(delta) {
    const list = getFilteredGalleryItems();
    if (list.length <= 1 || !state.activeItem) return;
    const idx = list.findIndex((it) => it.id === state.activeItem.id);
    if (idx < 0) return;
    const targetIdx = idx + delta;
    if (targetIdx >= 0 && targetIdx < list.length) {
      triggerHaptic(9);
      openSingleItemPreview(list[targetIdx]);
    }
  }

  async function openSingleItemPreview(item) {
    if (!item) return;
    pauseCameraForGallery();
    await hydrateItemBlobsFromDbIfNeeded(item);

    if (item.isMotion && !item.mp4Blob && item.blob) {
      item.mp4Blob = await extractMp4BlobFromMotionJpg(item.blob);
    }

    state.activeItem = item;
    releaseActiveVideoUrl();

    const visibleItems = getFilteredGalleryItems();
    const posIdx = visibleItems.findIndex((it) => it.id === item.id);

    if (dom.viewerDateTitle) {
      dom.viewerDateTitle.textContent = formatGalleryTimestamp(item.createdAt);
    }
    if (dom.viewerIndexCounter) {
      dom.viewerIndexCounter.textContent =
        posIdx >= 0 ? `${posIdx + 1} dari ${visibleItems.length}` : `${visibleItems.length} item`;
    }

    if (dom.previewFileName) dom.previewFileName.textContent = item.fileName;
    if (dom.previewStillImg) dom.previewStillImg.src = item.hdObjectUrl || item.thumbDataUrl;
    if (dom.previewMetaInfo) dom.previewMetaInfo.textContent = item.metaText;
    if (dom.previewLiveBadge) {
      dom.previewLiveBadge.textContent = item.badgeText;
      dom.previewLiveBadge.classList.remove('hidden');
    }

    if (dom.previewLiveVideo) {
      dom.previewLiveVideo.playsInline = true;
      dom.previewLiveVideo.setAttribute('playsinline', '');
      dom.previewLiveVideo.setAttribute('webkit-playsinline', '');
      dom.previewLiveVideo.preload = 'auto';
      suppressNativeMediaCallout(dom.previewLiveVideo, { disablePointer: true });

      if (item.isPureVideo && item.mp4Blob) {
        state.activeVideoObjectUrl = URL.createObjectURL(item.mp4Blob);
        if (dom.btnPlayLivePreview) dom.btnPlayLivePreview.classList.add('hidden');
        if (dom.galLiveHintToast) dom.galLiveHintToast.classList.add('hidden');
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
        if (dom.btnPlayLivePreview) dom.btnPlayLivePreview.classList.remove('hidden');
        if (dom.galLiveHintToast) dom.galLiveHintToast.classList.remove('hidden');
        dom.previewLiveVideo.src = state.activeVideoObjectUrl;
        dom.previewLiveVideo.muted = true;
        dom.previewLiveVideo.classList.remove('playing');
        playLiveClipOnce();
      } else {
        if (dom.btnPlayLivePreview) dom.btnPlayLivePreview.classList.add('hidden');
        if (dom.galLiveHintToast) dom.galLiveHintToast.classList.add('hidden');
        dom.previewLiveVideo.removeAttribute('src');
        dom.previewLiveVideo.classList.remove('playing');
      }
    }

    renderViewerFilmstrip(visibleItems, item.id);
    switchGalleryScreen('viewer');
    if (dom.galleryModal) dom.galleryModal.classList.remove('hidden');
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
    if (!vid || !vid.src) return;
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

  function stopLiveClipPlayback() {
    const vid = dom.previewLiveVideo;
    if (!vid) return;
    try {
      vid.pause();
      vid.currentTime = 0;
    } catch {}
    vid.classList.remove('playing');
  }

  async function downloadSingleGalleryRecord(record) {
    if (!record) return;
    await hydrateItemBlobsFromDbIfNeeded(record);
    const blobToSave = record.blob || (record.thumbDataUrl ? dataUrlToBlob(record.thumbDataUrl) : null);
    if (!blobToSave) return;

    const downloadUrl = URL.createObjectURL(blobToSave);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = record.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);
  }

  async function downloadActiveMedia() {
    if (!state.activeItem) return;
    triggerHaptic(12);
    await downloadSingleGalleryRecord(state.activeItem);
  }

  async function downloadSelectedGalleryItems() {
    const ids = Array.from(state.selectedIds);
    if (ids.length === 0) return;
    triggerHaptic(14);
    for (const id of ids) {
      const record = state.galleryItems.find((it) => it.id === id);
      if (record) {
        await downloadSingleGalleryRecord(record);
        await sleep(260);
      }
    }
    setGallerySelectMode(false);
    renderGalleryGrid();
  }

  // --------------------------------------------------------------------------
  // 8. Event Listeners
  // --------------------------------------------------------------------------
  function bindEvents() {
    applyGlobalMediaProtection();

    window.addEventListener('myjepret-mediapipe-ready', () => {
      if (state.isGalleryOpen) return;
      if (state.cameraMode === 'portrait' || state.reactionsEnabled) {
        ensurePortraitSegmenterLoaded();
      }
      if (state.reactionsEnabled) {
        ensureGestureRecognizerLoaded();
      }
    });

    if (dom.btnReaction) {
      dom.btnReaction.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(12);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        closeTimerPicker();
        applyReactionToggleUI(!state.reactionsEnabled);
      });
    }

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

    const isOverlayUiTarget = (target) =>
      Boolean(
        target &&
          target.closest(
            '#btnFocusLockToggle, #portraitLightingDock, #timerPickerTray, #flashPickerTray, #filterPickerTray'
          )
      );

    let touchStartX = 0;
    let touchStartY = 0;
    let initialPinchDist = 0;
    let initialPinchZoom = 1.0;
    let wasPinching = false;

    let vfLongPressTimer = null;
    let vfLongPressTriggered = false;
    let isDraggingExposure = false;
    let exposureDragStartY = 0;
    let exposureStartBias = 0;

    const clearVfLongPress = () => {
      if (vfLongPressTimer) {
        clearTimeout(vfLongPressTimer);
        vfLongPressTimer = null;
      }
    };

    if (dom.viewfinderStage) {
      dom.viewfinderStage.addEventListener('touchstart', (e) => {
        if (isOverlayUiTarget(e.target) || state.isGalleryOpen) return;

        if (e.touches.length === 2) {
          clearVfLongPress();
          wasPinching = true;
          isDraggingExposure = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          initialPinchDist = Math.hypot(dx, dy);
          initialPinchZoom = state.currentZoom;
          revealZoomSliderTemporarily();
        } else if (e.touches.length === 1) {
          wasPinching = false;
          vfLongPressTriggered = false;
          isDraggingExposure = false;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
          exposureDragStartY = touchStartY;
          exposureStartBias = state.exposureBias;

          clearVfLongPress();
          vfLongPressTimer = setTimeout(() => {
            vfLongPressTriggered = true;
            triggerTapFocusAt(touchStartX, touchStartY, { lock: true });
          }, 560);
        }
      }, { passive: true });

      dom.viewfinderStage.addEventListener('touchmove', (e) => {
        if (isOverlayUiTarget(e.target) || state.isGalleryOpen) return;

        if (e.touches.length === 2 && initialPinchDist > 0) {
          clearVfLongPress();
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const targetZoom = initialPinchZoom * (dist / initialPinchDist);
          setZoomLevel(targetZoom, { animated: false, showSlider: true });
        } else if (e.touches.length === 1 && !wasPinching) {
          const dx = e.touches[0].clientX - touchStartX;
          const dy = e.touches[0].clientY - touchStartY;
          if (Math.hypot(dx, dy) > 12) {
            clearVfLongPress();
          }

          if (state.focusVisible && Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx) * 1.4) {
            isDraggingExposure = true;
            clearFocusTimers();
            if (dom.focusRing) dom.focusRing.classList.remove('dimmed');
            const deltaBias = -(e.touches[0].clientY - exposureDragStartY) / 145;
            applyExposureBias(exposureStartBias + deltaBias);
          }
        }
      }, { passive: true });

      dom.viewfinderStage.addEventListener('touchend', (e) => {
        clearVfLongPress();
        if (isOverlayUiTarget(e.target) || state.isGalleryOpen) return;

        if (isDraggingExposure) {
          isDraggingExposure = false;
          scheduleFocusRingAutoFade();
          return;
        }

        if (vfLongPressTriggered) {
          vfLongPressTriggered = false;
          return;
        }

        if (!wasPinching && e.changedTouches && e.changedTouches.length === 1) {
          const endX = e.changedTouches[0].clientX;
          const endY = e.changedTouches[0].clientY;
          const dx = endX - touchStartX;
          const dy = endY - touchStartY;

          if (!state.isRecordingVideo && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            const order = ['portrait', 'photo', 'video'];
            const cur = order.indexOf(state.cameraMode);
            if (dx < 0 && cur < order.length - 1) {
              triggerHaptic(10);
              switchCameraMode(order[cur + 1]);
            } else if (dx > 0 && cur > 0) {
              triggerHaptic(10);
              switchCameraMode(order[cur - 1]);
            }
            return;
          }

          if (Math.hypot(dx, dy) < 12) {
            if (dom.flashPickerTray && !dom.flashPickerTray.classList.contains('hidden')) {
              dom.flashPickerTray.classList.add('hidden');
              return;
            }
            if (dom.filterPickerTray && !dom.filterPickerTray.classList.contains('hidden')) {
              closeFilterPicker();
              return;
            }
            if (dom.timerPickerTray && !dom.timerPickerTray.classList.contains('hidden')) {
              closeTimerPicker();
              return;
            }
            triggerTapFocusAt(endX, endY, { lock: false });
          }
        }
        initialPinchDist = 0;
      });

      dom.viewfinderStage.addEventListener('click', (e) => {
        if (isOverlayUiTarget(e.target) || state.isGalleryOpen) return;
        if (e.detail === 0) return;
        if (dom.flashPickerTray && !dom.flashPickerTray.classList.contains('hidden')) {
          dom.flashPickerTray.classList.add('hidden');
          return;
        }
        if (dom.filterPickerTray && !dom.filterPickerTray.classList.contains('hidden')) {
          closeFilterPicker();
          return;
        }
        if (dom.timerPickerTray && !dom.timerPickerTray.classList.contains('hidden')) {
          closeTimerPicker();
          return;
        }
        if (!state.focusVisible) {
          triggerTapFocusAt(e.clientX, e.clientY, { lock: false });
        }
      });
    }

    if (dom.zoomRangeInput) {
      dom.zoomRangeInput.addEventListener('input', (e) => {
        setZoomLevel(parseFloat(e.target.value), { animated: false, showSlider: true });
      });
    }

    if (dom.btnLens06) {
      dom.btnLens06.addEventListener('click', () => {
        if (hasUltrawideSupport()) {
          triggerHaptic(10);
          setZoomLevel(0.6, { animated: true, showSlider: true });
        }
      });
    }
    if (dom.btnLens10) {
      dom.btnLens10.addEventListener('click', () => {
        triggerHaptic(10);
        setZoomLevel(1.0, { animated: true, showSlider: true });
      });
    }
    if (dom.btnLens20) {
      dom.btnLens20.addEventListener('click', () => {
        triggerHaptic(10);
        setZoomLevel(2.0, { animated: true, showSlider: true });
      });
    }

    if (dom.btnFlash) {
      dom.btnFlash.addEventListener('click', (e) => {
        e.stopPropagation();
        if (dom.btnFlash.disabled) return;
        triggerHaptic(10);
        closeFilterPicker();
        closeTimerPicker();
        if (dom.flashPickerTray) dom.flashPickerTray.classList.toggle('hidden');
      });
    }

    dom.flashOptBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const chosen = btn.dataset.flashVal;
        if (!chosen) return;
        triggerHaptic(12);
        setFlashModeUI(chosen);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        if (state.isRecordingVideo && dom.btnFlash && !dom.btnFlash.disabled) {
          setTorch(chosen === 'on');
        }
      });
    });

    if (dom.btnFilter) {
      dom.btnFilter.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerHaptic(10);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeTimerPicker();
        if (dom.filterPickerTray) dom.filterPickerTray.classList.toggle('hidden');
      });
    }

    dom.filterOptBtns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const chosen = btn.dataset.filterVal;
        if (!chosen) return;
        triggerHaptic(12);
        setColorFilterUI(chosen);
        closeFilterPicker();
      });
    });

    if (dom.btnTimer) {
      dom.btnTimer.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.isRecordingVideo) return;
        triggerHaptic(10);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        if (dom.timerPickerTray) {
          if (dom.timerPickerTray.classList.contains('hidden')) {
            openTimerPicker();
          } else {
            closeTimerPicker();
          }
        }
      });
    }

    if (dom.timerPickerTray) {
      dom.timerPickerTray.addEventListener('click', (e) => {
        e.stopPropagation();
        const optBtn = e.target.closest('button');
        if (!optBtn) return;
        const chosenSec = parseTimerOptionSeconds(optBtn);
        triggerHaptic(12);
        setTimerSecondsUI(chosenSec);
        closeTimerPicker();
      });
    }

    document.addEventListener('click', (e) => {
      if (
        dom.flashPickerTray &&
        !dom.flashPickerTray.classList.contains('hidden') &&
        !dom.flashPickerTray.contains(e.target) &&
        e.target !== dom.btnFlash
      ) {
        dom.flashPickerTray.classList.add('hidden');
      }
      if (
        dom.filterPickerTray &&
        !dom.filterPickerTray.classList.contains('hidden') &&
        !dom.filterPickerTray.contains(e.target) &&
        e.target !== dom.btnFilter
      ) {
        closeFilterPicker();
      }
      if (
        dom.timerPickerTray &&
        !dom.timerPickerTray.classList.contains('hidden') &&
        !dom.timerPickerTray.contains(e.target) &&
        e.target !== dom.btnTimer
      ) {
        closeTimerPicker();
      }
    });

    if (dom.btnRatio) {
      dom.btnRatio.addEventListener('click', () => {
        if (state.isRecordingVideo) return;
        triggerHaptic(10);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        closeTimerPicker();
        const order = ['3:4', '1:1', '9:16'];
        const next = order[(order.indexOf(state.aspectRatio) + 1) % order.length];
        applyAspectRatioUI(next);
      });
    }

    if (dom.btnLiveToggle) {
      dom.btnLiveToggle.addEventListener('click', () => {
        if (state.isRecordingVideo) return;
        triggerHaptic(10);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        closeTimerPicker();
        applyLiveToggleUI(!state.liveEnabled);
      });
    }

    if (dom.btnFlipCamera) {
      dom.btnFlipCamera.addEventListener('click', async () => {
        if (state.isRecordingVideo) return;
        if (state.isCountdownRunning) cancelCountdownTimer();
        triggerHaptic(14);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        closeTimerPicker();
        state.facingMode = isFrontCameraActive() ? 'environment' : 'user';
        await startCamera({ targetZoom: 1.0 });
      });
    }

    if (dom.btnShutter) {
      dom.btnShutter.addEventListener('click', () => {
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        closeTimerPicker();
        if (state.cameraMode === 'video') {
          if (state.isRecordingVideo) stopVideoRecording();
          else startVideoRecording();
        } else {
          if (state.isCountdownRunning) {
            triggerHaptic(10);
            cancelCountdownTimer();
            return;
          }
          if (state.timerSeconds > 0) {
            startCountdownBeforeCapture(state.timerSeconds);
          } else {
            handlePhotoOrPortraitCapture();
          }
        }
      });
    }

    if (dom.btnRetryCamera) {
      dom.btnRetryCamera.addEventListener('click', () => startCamera({ targetZoom: 1.0 }));
    }

    if (dom.btnSettings) {
      dom.btnSettings.addEventListener('click', () => {
        if (state.isRecordingVideo) return;
        triggerHaptic(10);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        closeTimerPicker();
        syncCameraSettingsUI();
        if (dom.settingsModal) dom.settingsModal.classList.remove('hidden');
      });
    }

    if (dom.btnCloseSettings) {
      dom.btnCloseSettings.addEventListener('click', () => {
        if (dom.settingsModal) dom.settingsModal.classList.add('hidden');
      });
    }

    if (dom.settingsModal) {
      dom.settingsModal.addEventListener('click', (e) => {
        if (e.target === dom.settingsModal) dom.settingsModal.classList.add('hidden');
      });
    }

    if (dom.toggleMirrorSelfie) {
      dom.toggleMirrorSelfie.addEventListener('change', (e) => {
        state.settings.mirrorSelfie = e.target.checked;
        saveCameraSettings();
      });
    }

    if (dom.toggleHaptic) {
      dom.toggleHaptic.addEventListener('change', (e) => {
        state.settings.haptic = e.target.checked;
        saveCameraSettings();
        if (state.settings.haptic) triggerHaptic(15);
      });
    }

    if (dom.toggleShutterSound) {
      dom.toggleShutterSound.addEventListener('change', (e) => {
        state.settings.shutterSound = e.target.checked;
        saveCameraSettings();
        if (state.settings.shutterSound) playShutterAudioEffect('timer-final');
      });
    }

    if (dom.toggleGrid) {
      dom.toggleGrid.addEventListener('change', (e) => {
        state.settings.grid = e.target.checked;
        saveCameraSettings();
      });
    }

    if (dom.btnLastPhoto) {
      dom.btnLastPhoto.addEventListener('click', () => {
        if (state.isRecordingVideo) return;
        if (state.isCountdownRunning) cancelCountdownTimer();
        triggerHaptic(10);
        if (dom.flashPickerTray) dom.flashPickerTray.classList.add('hidden');
        closeFilterPicker();
        closeTimerPicker();
        pauseCameraForGallery();
        setGallerySelectMode(false);
        setGalleryCategoryFilter('all');
        switchGalleryScreen('browser');
        if (dom.galleryModal) dom.galleryModal.classList.remove('hidden');
      });
    }

    const closeFullGalleryModal = async () => {
      releaseActiveVideoUrl();
      stopLiveClipPlayback();
      if (dom.galInfoSheet) dom.galInfoSheet.classList.add('hidden');
      setGallerySelectMode(false);
      if (dom.galleryModal) dom.galleryModal.classList.add('hidden');
      await resumeCameraAfterGallery();
    };

    if (dom.btnCloseGallery) {
      dom.btnCloseGallery.addEventListener('click', closeFullGalleryModal);
    }

    if (dom.btnSelectMode) {
      dom.btnSelectMode.addEventListener('click', () => {
        triggerHaptic(10);
        setGallerySelectMode(!state.gallerySelectMode);
        renderGalleryGrid();
      });
    }

    if (dom.btnBatchDownload) {
      dom.btnBatchDownload.addEventListener('click', downloadSelectedGalleryItems);
    }

    if (dom.btnBatchDelete) {
      dom.btnBatchDelete.addEventListener('click', async () => {
        const ids = Array.from(state.selectedIds);
        if (ids.length === 0) return;
        if (!confirm(`Hapus ${ids.length} item yang dipilih secara permanen?`)) return;
        triggerHaptic([12, 30, 12]);
        await deleteMultipleMediaFromLocalGallery(ids);
      });
    }

    dom.galFilterChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        triggerHaptic(8);
        setGalleryCategoryFilter(chip.dataset.galFilter || 'all');
      });
    });

    if (dom.btnBackToGrid) {
      dom.btnBackToGrid.addEventListener('click', () => {
        triggerHaptic(10);
        releaseActiveVideoUrl();
        stopLiveClipPlayback();
        switchGalleryScreen('browser');
      });
    }

    if (dom.btnClearAllGallery) {
      dom.btnClearAllGallery.addEventListener('click', async () => {
        if (state.galleryItems.length === 0) return;
        if (!confirm(`Hapus semua (${state.galleryItems.length}) foto & video dari galeri lokal?`)) return;
        triggerHaptic([12, 30, 12]);
        await clearAllLocalGallery();
      });
    }

    if (dom.btnDownloadJpg) {
      dom.btnDownloadJpg.addEventListener('click', downloadActiveMedia);
    }

    if (dom.btnPlayLivePreview) {
      dom.btnPlayLivePreview.addEventListener('click', () => {
        triggerHaptic(10);
        playLiveClipOnce();
      });
    }

    if (dom.btnToggleMediaInfo) {
      dom.btnToggleMediaInfo.addEventListener('click', () => {
        triggerHaptic(8);
        if (dom.galInfoSheet) dom.galInfoSheet.classList.toggle('hidden');
      });
    }

    if (dom.btnCloseInfoSheet) {
      dom.btnCloseInfoSheet.addEventListener('click', () => {
        if (dom.galInfoSheet) dom.galInfoSheet.classList.add('hidden');
      });
    }

    if (dom.previewMediaBox) {
      let pressTimer = null;
      let isHolding = false;
      let vTouchStartX = 0;
      let vTouchStartY = 0;

      const startHold = (e) => {
        if (e.touches && e.touches.length === 1) {
          vTouchStartX = e.touches[0].clientX;
          vTouchStartY = e.touches[0].clientY;
        }
        if (!state.activeItem || !state.activeItem.isMotion || !state.activeItem.mp4Blob) return;
        isHolding = false;
        clearTimeout(pressTimer);
        pressTimer = setTimeout(() => {
          isHolding = true;
          triggerHaptic(14);
          playLiveClipOnce();
        }, 210);
      };

      const endHold = (e) => {
        clearTimeout(pressTimer);
        if (isHolding) {
          isHolding = false;
          stopLiveClipPlayback();
          return;
        }

        if (e.changedTouches && e.changedTouches.length === 1) {
          const dx = e.changedTouches[0].clientX - vTouchStartX;
          const dy = e.changedTouches[0].clientY - vTouchStartY;
          if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            if (dx < 0) navigateViewerRelative(1);
            else navigateViewerRelative(-1);
          }
        }
      };

      dom.previewMediaBox.addEventListener('touchstart', startHold, { passive: true });
      dom.previewMediaBox.addEventListener('touchend', endHold);
      dom.previewMediaBox.addEventListener('touchcancel', () => {
        clearTimeout(pressTimer);
        isHolding = false;
      });
      dom.previewMediaBox.addEventListener('mousedown', startHold);
      dom.previewMediaBox.addEventListener('mouseup', endHold);
      dom.previewMediaBox.addEventListener('mouseleave', () => {
        clearTimeout(pressTimer);
        if (isHolding) {
          isHolding = false;
          stopLiveClipPlayback();
        }
      });
    }

    if (dom.btnDeleteCurrent) {
      dom.btnDeleteCurrent.addEventListener('click', async () => {
        if (!state.activeItem) return;
        if (!confirm(`Hapus "${state.activeItem.fileName}" secara permanen dari galeri lokal?`)) return;
        triggerHaptic(14);
        await deleteMediaFromLocalGallery(state.activeItem.id);
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (state.isRecordingVideo) stopVideoRecording();
        if (state.isCountdownRunning) cancelCountdownTimer();
        stopLiveFrameRing();
        stopPortraitPreviewLoop();
        stopReactionEngineLoop();
        setTorch(false);
        stopCurrentStream({ preserveRecordingState: false });
      } else if (!state.stream && !state.isGalleryOpen) {
        startCamera({ targetZoom: state.currentZoom || 1.0 });
      }
    });
  }

  // --------------------------------------------------------------------------
  // 9. Inisialisasi Aplikasi
  // --------------------------------------------------------------------------
  async function init() {
    loadCameraSettings();
    loadSavedLensProfile();
    setFlashModeUI(state.flashMode, { persist: false });
    setColorFilterUI(state.activeFilter, { persist: false });
    setTimerSecondsUI(state.timerSeconds, { persist: false });
    applyAspectRatioUI(state.aspectRatio, { persist: false });
    applyLiveToggleUI(state.liveEnabled, { persist: false });
    applyReactionToggleUI(state.reactionsEnabled, { persist: false });
    setPortraitLightingMode(state.portraitLighting, { haptic: false, persist: false });
    updatePortraitApertureUI();
    switchCameraMode(state.cameraMode, { animateBlur: false, persist: false });
    bindEvents();
    await loadAllMediaFromLocalGallery();
    await startCamera({ targetZoom: 1.0 });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
