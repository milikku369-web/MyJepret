/* ==========================================================================
   MyJepret — Kamera Web Mobile + Motion/Live Photo JPG + Galeri Lokal
   ========================================================================== */

(() => {
  'use strict';

  // --------------------------------------------------------------------------
  // Referensi Elemen DOM
  // --------------------------------------------------------------------------
  const cameraShell = document.getElementById('cameraShell');
  const viewfinderStage = document.getElementById('viewfinderStage');
  const viewfinder = document.getElementById('viewfinder');
  const lensTransitionCanvas = document.getElementById('lensTransitionCanvas');
  const modeBlurOverlay = document.getElementById('modeBlurOverlay');
  const cameraGridOverlay = document.getElementById('cameraGridOverlay');
  const portraitDepthOverlay = document.getElementById('portraitDepthOverlay');
  const focusRing = document.getElementById('focusRing');
  const retinaFlashOverlay = document.getElementById('retinaFlashOverlay');

  const btnFlash = document.getElementById('btnFlash');
  const flashPickerTray = document.getElementById('flashPickerTray');
  const flashOptBtns = Array.from(document.querySelectorAll('.flash-opt-btn'));

  const videoTimerPill = document.getElementById('videoTimerPill');
  const videoTimerText = document.getElementById('videoTimerText');

  const btnRatio = document.getElementById('btnRatio');
  const ratioLabel = document.getElementById('ratioLabel');
  const btnLiveToggle = document.getElementById('btnLiveToggle');
  const btnSettings = document.getElementById('btnSettings');

  const lensStatusBadge = document.getElementById('lensStatusBadge');
  const recBufferBadge = document.getElementById('recBufferBadge');
  const portraitLightingBadge = document.getElementById('portraitLightingBadge');

  const cameraFallback = document.getElementById('cameraFallback');
  const fallbackMessage = document.getElementById('fallbackMessage');
  const btnRetryCamera = document.getElementById('btnRetryCamera');

  const zoomSliderTray = document.getElementById('zoomSliderTray');
  const zoomSliderValue = document.getElementById('zoomSliderValue');
  const zoomRangeInput = document.getElementById('zoomRangeInput');

  const iosLensDock = document.getElementById('iosLensDock');
  const btnLens06 = document.getElementById('btnLens06');
  const btnLens10 = document.getElementById('btnLens10');
  const btnLens20 = document.getElementById('btnLens20');

  const modeCarousel = document.getElementById('modeCarousel');
  const modeTrack = document.getElementById('modeTrack');
  const modeItems = Array.from(document.querySelectorAll('.ios-mode-item'));

  const btnLastPhoto = document.getElementById('btnLastPhoto');
  const galleryPlaceholderIcon = document.getElementById('galleryPlaceholderIcon');
  const lastThumbImg = document.getElementById('lastThumbImg');
  const thumbTypeBadge = document.getElementById('thumbTypeBadge');
  const galleryCountBadge = document.getElementById('galleryCountBadge');

  const btnShutter = document.getElementById('btnShutter');
  const btnFlipCamera = document.getElementById('btnFlipCamera');

  // Modal Pengaturan
  const settingsModal = document.getElementById('settingsModal');
  const btnCloseSettings = document.getElementById('btnCloseSettings');
  const toggleMirrorSelfie = document.getElementById('toggleMirrorSelfie');
  const toggleHaptic = document.getElementById('toggleHaptic');
  const toggleShutterSound = document.getElementById('toggleShutterSound');
  const toggleGrid = document.getElementById('toggleGrid');

  // Modal Galeri & Pratinjau
  const previewModal = document.getElementById('previewModal');
  const btnClosePreview = document.getElementById('btnClosePreview');
  const tabSingleView = document.getElementById('tabSingleView');
  const tabGalleryGrid = document.getElementById('tabGalleryGrid');
  const tabGalleryCount = document.getElementById('tabGalleryCount');
  const previewLiveBadge = document.getElementById('previewLiveBadge');

  const singlePreviewPane = document.getElementById('singlePreviewPane');
  const previewFileName = document.getElementById('previewFileName');
  const previewMediaBox = document.getElementById('previewMediaBox');
  const previewStillImg = document.getElementById('previewStillImg');
  const previewLiveVideo = document.getElementById('previewLiveVideo');
  const previewHintText = document.getElementById('previewHintText');
  const previewMetaInfo = document.getElementById('previewMetaInfo');
  const btnPlayLivePreview = document.getElementById('btnPlayLivePreview');
  const btnDeleteCurrent = document.getElementById('btnDeleteCurrent');
  const btnDownloadJpg = document.getElementById('btnDownloadJpg');

  const galleryGridPane = document.getElementById('galleryGridPane');
  const galleryStorageInfo = document.getElementById('galleryStorageInfo');
  const btnClearAllGallery = document.getElementById('btnClearAllGallery');
  const galleryEmptyState = document.getElementById('galleryEmptyState');
  const galleryGridContainer = document.getElementById('galleryGridContainer');

  const bufferCanvas = document.getElementById('bufferCanvas');
  const bufferCtx = bufferCanvas.getContext('2d', { alpha: false });
  const videoRecordCanvas = document.getElementById('videoRecordCanvas');
  const videoRecordCtx = videoRecordCanvas.getContext('2d', { alpha: false });

  // --------------------------------------------------------------------------
  // State Aplikasi Kamera
  // --------------------------------------------------------------------------
  const MODES = ['portrait', 'photo', 'video'];
  const RATIOS = ['3:4', '1:1', '9:16'];
  const SETTINGS_KEY = 'myjepret_settings_v1';
  const DB_NAME = 'MyJepretGalleryDB';
  const DB_STORE = 'mediaItems';

  const state = {
    mode: 'photo',           // 'portrait' | 'photo' | 'video'
    ratio: '3:4',            // '3:4' | '1:1' | '9:16'
    facingMode: 'environment',
    flashMode: 'off',        // 'off' | 'auto' | 'on'
    liveEnabled: false,      // Default nonaktif sesuai kesepakatan
    zoom: 1.0,
    minZoom: 0.6,
    maxZoom: 5.0,
    activeLensPreset: '1.0', // '0.6' | '1.0' | '2.0'
    backMainDeviceId: null,
    backUltraDeviceId: null,
    activeDeviceId: null,
    hasUltraWide: false,
    stream: null,
    videoTrack: null,
    supportsTorch: false,
    supportsHardwareZoom: false,
    hwMinZoom: 1,
    hwMaxZoom: 1,
    isCapturing: false,
    isRecordingVideo: false,
    isGalleryOpen: false,
    recordingStartTime: 0,
    recordingTimerId: null,
    videoRecorder: null,
    recordedChunks: [],
    videoCanvasRafId: null,
    // Ring buffer Live Photo (~2.6 detik @ 15fps = 40 frame)
    liveRingBuffer: [],
    liveCaptureIntervalId: null,
    // Galeri lokal IndexedDB
    db: null,
    galleryItems: [],
    selectedItemId: null,
    activePreviewUrls: [],
    // Pengaturan pengguna
    settings: {
      mirrorSelfie: true,
      haptic: true,
      shutterSound: true,
      grid: false
    }
  };

  let audioCtx = null;
  let sliderHideTimeout = null;
  let focusHideTimeout = null;

  // --------------------------------------------------------------------------
  // Utilitas Umum (Getar, Suara Shutter, Format Waktu)
  // --------------------------------------------------------------------------
  function triggerHaptic(ms = 14) {
    if (!state.settings.haptic) return;
    if (navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch (_) {}
    }
  }

  function playShutterSound(type = 'photo') {
    if (!state.settings.shutterSound) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      if (type === 'photo') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(920, now);
        osc.frequency.exponentialRampToValueAtTime(240, now + 0.055);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.07);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(type === 'rec-start' ? 660 : 480, now);
        osc.frequency.exponentialRampToValueAtTime(type === 'rec-start' ? 880 : 340, now + 0.09);
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.11);
      }
    } catch (_) {}
  }

  function formatDuration(sec) {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatBytes(bytes) {
    if (!bytes) return '0.0 MB';
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function generateTimestampName(ext) {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `MyJepret_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.${ext}`;
  }

  // --------------------------------------------------------------------------
  // Penyimpanan Pengaturan Lokal
  // --------------------------------------------------------------------------
  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        state.settings = { ...state.settings, ...saved };
      }
    } catch (_) {}

    toggleMirrorSelfie.checked = state.settings.mirrorSelfie;
    toggleHaptic.checked = state.settings.haptic;
    toggleShutterSound.checked = state.settings.shutterSound;
    toggleGrid.checked = state.settings.grid;
    applyGridVisibility();
  }

  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
    } catch (_) {}
  }

  function applyGridVisibility() {
    cameraGridOverlay.classList.toggle('hidden', !state.settings.grid);
  }

  // --------------------------------------------------------------------------
  // Indikator Status Kiri Atas Viewfinder (Zoom + Badge LIVE)
  // --------------------------------------------------------------------------
  function updateLiveStatusBadge() {
    const isPhotoOrPortrait = state.mode === 'photo' || state.mode === 'portrait';
    const showLiveBadge = isPhotoOrPortrait && state.liveEnabled;

    btnLiveToggle.classList.toggle('active', showLiveBadge);
    btnLiveToggle.disabled = !isPhotoOrPortrait;
    btnLiveToggle.style.opacity = isPhotoOrPortrait ? '1' : '0.35';

    if (showLiveBadge) {
      recBufferBadge.textContent = 'LIVE';
      recBufferBadge.classList.remove('hidden');
    } else {
      recBufferBadge.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // Deteksi Lensa Belakang (Utama 1x vs Ultrawide 0.6x)
  // --------------------------------------------------------------------------
  async function discoverBackLenses() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const backCameras = videoInputs.filter((d) => !/front|depan|user|selfie/i.test(d.label));

      if (backCameras.length === 0) return;

      const mainCam =
        backCameras.find((d) => /camera2\s*0|facing\s*back.*0|main|wide(?!.*ultra)/i.test(d.label) && !/ultra|0\.6|0\.5|macro|depth/i.test(d.label)) ||
        backCameras[0];

      const ultraCam = backCameras.find(
        (d) => d.deviceId !== mainCam.deviceId && /ultra|0\.6|0\.5|wide.*angle|camera2\s*2/i.test(d.label)
      );

      state.backMainDeviceId = mainCam ? mainCam.deviceId : null;
      state.backUltraDeviceId = ultraCam ? ultraCam.deviceId : null;
      state.hasUltraWide = Boolean(state.backUltraDeviceId);
    } catch (_) {}
  }

  // --------------------------------------------------------------------------
  // Manajemen Kamera & Stream (Termasuk Mati Otomatis Saat Galeri Dibuka)
  // --------------------------------------------------------------------------
  function stopActiveStream() {
    stopLiveRingBuffer();
    if (state.videoTrack && state.supportsTorch) {
      try {
        state.videoTrack.applyConstraints({ advanced: [{ torch: false }] });
      } catch (_) {}
    }
    if (state.stream) {
      state.stream.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (_) {}
      });
    }
    state.stream = null;
    state.videoTrack = null;
    viewfinder.srcObject = null;
  }

  async function startCamera({ preferUltra = false, keepZoom = false } = {}) {
    if (state.isGalleryOpen) return;

    cameraFallback.classList.add('hidden');
    stopActiveStream();

    const isFront = state.facingMode === 'user';
    const targetDeviceId = isFront
      ? null
      : preferUltra && state.backUltraDeviceId
        ? state.backUltraDeviceId
        : state.backMainDeviceId;

    const videoConstraints = {
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 30 }
    };

    if (targetDeviceId) {
      videoConstraints.deviceId = { exact: targetDeviceId };
    } else {
      videoConstraints.facingMode = { ideal: state.facingMode };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: state.mode === 'video'
      });

      // Jika user keburu membuka galeri saat kamera sedang proses inisialisasi, langsung matikan lagi
      if (state.isGalleryOpen) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      state.stream = stream;
      state.videoTrack = stream.getVideoTracks()[0] || null;
      viewfinder.srcObject = stream;
      await viewfinder.play().catch(() => {});

      if (!state.backMainDeviceId && !isFront) {
        await discoverBackLenses();
      }

      const settings = state.videoTrack?.getSettings?.() || {};
      state.activeDeviceId = settings.deviceId || targetDeviceId || null;

      const caps = state.videoTrack?.getCapabilities?.() || {};
      state.supportsTorch = Boolean(caps.torch);
      state.supportsHardwareZoom = Boolean(caps.zoom && typeof caps.zoom === 'object');
      if (state.supportsHardwareZoom) {
        state.hwMinZoom = Number(caps.zoom.min) || 1;
        state.hwMaxZoom = Number(caps.zoom.max) || 1;
      } else {
        state.hwMinZoom = 1;
        state.hwMaxZoom = 1;
      }

      updateLensDockAvailability();

      if (!keepZoom) {
        const defaultZoom = isFront ? 1.0 : preferUltra && state.hasUltraWide ? 0.6 : 1.0;
        applyZoomValue(defaultZoom, { syncSlider: true });
      } else {
        applyZoomValue(state.zoom, { syncSlider: true });
      }

      if (state.liveEnabled && (state.mode === 'photo' || state.mode === 'portrait')) {
        startLiveRingBuffer();
      }
    } catch (err) {
      fallbackMessage.textContent =
        err?.name === 'NotAllowedError'
          ? 'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser lalu tekan Coba Lagi.'
          : 'Gagal mengakses kamera. Pastikan tidak ada aplikasi lain yang memakai kamera.';
      cameraFallback.classList.remove('hidden');
    }
  }

  function updateLensDockAvailability() {
    const isFront = state.facingMode === 'user';
    iosLensDock.classList.toggle('hidden', isFront);
    if (!isFront) {
      btnLens06.classList.remove('disabled-lens');
    }
  }

  // --------------------------------------------------------------------------
  // Kontrol Zoom & Transisi Lensa (0.6x • 1x • 2x)
  // --------------------------------------------------------------------------
  function triggerLensBridgeAnimation(direction) {
    if (!viewfinder.videoWidth || !viewfinder.videoHeight) return;
    const w = viewfinderStage.clientWidth || 360;
    const h = viewfinderStage.clientHeight || 480;
    lensTransitionCanvas.width = w;
    lensTransitionCanvas.height = h;
    const ctx = lensTransitionCanvas.getContext('2d');
    ctx.save();
    if (state.facingMode === 'user') {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(viewfinder, 0, 0, w, h);
    ctx.restore();

    lensTransitionCanvas.classList.remove('morph-zoom-in', 'morph-zoom-out', 'active');
    void lensTransitionCanvas.offsetWidth;
    lensTransitionCanvas.classList.add('active', direction === 'in' ? 'morph-zoom-in' : 'morph-zoom-out');

    setTimeout(() => {
      lensTransitionCanvas.classList.remove('active', 'morph-zoom-in', 'morph-zoom-out');
    }, 240);
  }

  async function selectLensPreset(targetZoom) {
    if (state.facingMode === 'user') return;
    const prevZoom = state.zoom;
    triggerHaptic(12);

    if (targetZoom === 0.6) {
      if (state.hasUltraWide && state.activeDeviceId !== state.backUltraDeviceId) {
        triggerLensBridgeAnimation('out');
        state.activeLensPreset = '0.6';
        await startCamera({ preferUltra: true, keepZoom: false });
        return;
      }
      applyZoomValue(0.6, { syncSlider: true });
      return;
    }

    if (state.hasUltraWide && state.activeDeviceId === state.backUltraDeviceId) {
      triggerLensBridgeAnimation('in');
      state.activeLensPreset = targetZoom >= 2.0 ? '2.0' : '1.0';
      await startCamera({ preferUltra: false, keepZoom: false });
      applyZoomValue(targetZoom, { syncSlider: true });
      return;
    }

    if (Math.abs(prevZoom - targetZoom) >= 0.4) {
      triggerLensBridgeAnimation(targetZoom > prevZoom ? 'in' : 'out');
    }
    applyZoomValue(targetZoom, { syncSlider: true });
  }

  function applyZoomValue(rawZoom, { syncSlider = false } = {}) {
    const clamped = Math.max(state.minZoom, Math.min(state.maxZoom, Number(rawZoom) || 1.0));
    state.zoom = Math.round(clamped * 10) / 10;

    const isFront = state.facingMode === 'user';
    const onPhysicalUltra = !isFront && state.hasUltraWide && state.activeDeviceId === state.backUltraDeviceId;

    let cssScale = 1.0;
    if (onPhysicalUltra) {
      cssScale = Math.max(1.0, state.zoom / 0.6);
    } else if (state.zoom < 1.0) {
      cssScale = 1.0;
    } else if (state.supportsHardwareZoom && state.hwMaxZoom > 1) {
      const hwTarget = Math.min(state.hwMaxZoom, Math.max(state.hwMinZoom, state.zoom));
      try {
        state.videoTrack.applyConstraints({ advanced: [{ zoom: hwTarget }] });
      } catch (_) {}
      cssScale = state.zoom > hwTarget ? state.zoom / hwTarget : 1.0;
    } else {
      cssScale = state.zoom;
    }

    const mirrorScaleX = isFront ? -cssScale : cssScale;
    viewfinder.style.transform = `scale(${mirrorScaleX}, ${cssScale})`;

    lensStatusBadge.textContent = `${state.zoom.toFixed(1)}x`;
    zoomSliderValue.textContent = state.zoom.toFixed(1);
    if (syncSlider) {
      zoomRangeInput.value = String(state.zoom);
    }

    // Perbarui tombol aktif di dock lensa
    btnLens06.classList.remove('active');
    btnLens10.classList.remove('active');
    btnLens20.classList.remove('active');
    btnLens06.textContent = '0.6';
    btnLens10.textContent = '1';
    btnLens20.textContent = '2';

    if (state.zoom < 0.9) {
      btnLens06.classList.add('active');
      btnLens06.textContent = `${state.zoom.toFixed(1)}x`;
    } else if (state.zoom >= 1.8) {
      btnLens20.classList.add('active');
      btnLens20.textContent = `${state.zoom.toFixed(1)}x`;
    } else {
      btnLens10.classList.add('active');
      btnLens10.textContent = `${state.zoom.toFixed(1)}x`;
    }
  }

  function showZoomSliderTemporarily() {
    if (state.facingMode === 'user') return;
    zoomSliderTray.classList.remove('hidden');
    clearTimeout(sliderHideTimeout);
    sliderHideTimeout = setTimeout(() => {
      zoomSliderTray.classList.add('hidden');
    }, 2400);
  }

  // --------------------------------------------------------------------------
  // Carousel Mode (POTRET • FOTO • VIDEO) Lurus Presisi di Tengah Shutter
  // --------------------------------------------------------------------------
  function centerActiveModeItem() {
    const activeIndex = MODES.indexOf(state.mode);
    if (activeIndex < 0) return;

    modeTrack.dataset.activeIndex = String(activeIndex);
    modeItems.forEach((btn, idx) => {
      btn.classList.toggle('active', idx === activeIndex);
    });

    const carouselWidth = modeCarousel.clientWidth || 320;
    const activeBtn = modeItems[activeIndex];
    if (!activeBtn) return;

    const btnCenter = activeBtn.offsetLeft + activeBtn.offsetWidth / 2;
    const offsetX = carouselWidth / 2 - btnCenter;
    modeTrack.style.transform = `translate3d(${offsetX}px, 0, 0)`;
  }

  async function setCameraMode(nextMode) {
    if (!MODES.includes(nextMode) || nextMode === state.mode || state.isRecordingVideo) return;
    const prevMode = state.mode;
    state.mode = nextMode;

    triggerHaptic(14);
    centerActiveModeItem();

    // Efek blur transisi halus antar mode
    viewfinder.classList.add('mode-blur-active');
    modeBlurOverlay.classList.add('active');
    setTimeout(() => {
      viewfinder.classList.remove('mode-blur-active');
      modeBlurOverlay.classList.remove('active');
    }, 230);

    cameraShell.dataset.cameraMode = nextMode;
    viewfinderStage.dataset.cameraMode = nextMode;
    btnShutter.dataset.mode = nextMode;

    const isPortrait = nextMode === 'portrait';
    const isVideo = nextMode === 'video';

    portraitDepthOverlay.classList.toggle('hidden', !isPortrait);
    portraitLightingBadge.classList.toggle('hidden', !isPortrait);

    // Tombol rasio sembunyi di mode video (video selalu 9:16)
    btnRatio.classList.toggle('hidden', isVideo);

    // Timer video selalu tersembunyi sebelum tombol rekam ditekan
    videoTimerPill.classList.add('hidden');
    videoTimerPill.classList.remove('recording');

    updateLiveStatusBadge();

    // Re-init stream jika beralih dari/ke video (karena audio track)
    if (prevMode === 'video' || isVideo) {
      await startCamera({
        preferUltra: state.hasUltraWide && state.zoom < 0.9,
        keepZoom: true
      });
    } else if (state.liveEnabled) {
      startLiveRingBuffer();
    } else {
      stopLiveRingBuffer();
    }
  }

  // --------------------------------------------------------------------------
  // Rasio Aspek (3:4 • 1:1 • 9:16)
  // --------------------------------------------------------------------------
  function cycleAspectRatio() {
    if (state.mode === 'video') return;
    triggerHaptic(12);
    const nextIdx = (RATIOS.indexOf(state.ratio) + 1) % RATIOS.length;
    state.ratio = RATIOS[nextIdx];

    ratioLabel.textContent = state.ratio;
    btnRatio.dataset.ratio = state.ratio;
    cameraShell.dataset.ratio = state.ratio;
    viewfinderStage.dataset.ratio = state.ratio;
  }

  // --------------------------------------------------------------------------
  // Kontrol Flash (Off • Auto • On / Kedip Alami Live Photo)
  // --------------------------------------------------------------------------
  function updateFlashButtonIcon(mode) {
    btnFlash.dataset.mode = mode;
    btnFlash.classList.toggle('active', mode !== 'off');

    if (mode === 'off') {
      btnFlash.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="currentColor"/>
          <line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
        </svg>`;
    } else if (mode === 'auto') {
      btnFlash.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="currentColor"/>
          <text x="16.2" y="21" fill="currentColor" font-size="8.5" font-weight="800" font-family="system-ui, sans-serif">A</text>
        </svg>`;
    } else {
      btnFlash.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <path d="M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z" fill="currentColor"/>
        </svg>`;
    }

    flashOptBtns.forEach((opt) => {
      opt.classList.toggle('active', opt.dataset.flashVal === mode);
    });
  }

  function isSceneDark() {
    if (!viewfinder.videoWidth) return false;
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = 32;
    sampleCanvas.height = 32;
    const ctx = sampleCanvas.getContext('2d');
    ctx.drawImage(viewfinder, 0, 0, 32, 32);
    const data = ctx.getImageData(0, 0, 32, 32).data;
    let totalLuma = 0;
    for (let i = 0; i < data.length; i += 4) {
      totalLuma += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const avgLuma = totalLuma / (32 * 32);
    return avgLuma < 72;
  }

  async function setTorchState(on) {
    if (state.facingMode === 'user') {
      retinaFlashOverlay.classList.toggle('active', on);
      return;
    }
    if (state.videoTrack && state.supportsTorch) {
      try {
        await state.videoTrack.applyConstraints({ advanced: [{ torch: on }] });
      } catch (_) {}
    }
  }

  // --------------------------------------------------------------------------
  // Buffer Ring Live Photo (~2.6 Detik Gerak Sebelum & Saat Jepret)
  // --------------------------------------------------------------------------
  function stopLiveRingBuffer() {
    if (state.liveCaptureIntervalId) {
      clearInterval(state.liveCaptureIntervalId);
      state.liveCaptureIntervalId = null;
    }
    state.liveRingBuffer = [];
  }

  function startLiveRingBuffer() {
    stopLiveRingBuffer();
    if (!state.liveEnabled || state.mode === 'video') return;

    state.liveCaptureIntervalId = setInterval(() => {
      if (!viewfinder.videoWidth || !viewfinder.videoHeight || state.isGalleryOpen) return;
      const frame = grabCroppedFrameCanvas(720);
      if (!frame) return;

      state.liveRingBuffer.push({
        canvas: frame,
        timestamp: performance.now()
      });

      // Simpan maksimal 40 frame (~2.6 detik di 15fps)
      if (state.liveRingBuffer.length > 40) {
        state.liveRingBuffer.shift();
      }
    }, 66);
  }

  // --------------------------------------------------------------------------
  // Pemotongan Frame Sesuai Rasio & Zoom
  // --------------------------------------------------------------------------
  function getCropRect(srcW, srcH, targetRatioStr, extraZoom = 1.0) {
    let targetRatio = srcW / srcH;
    if (targetRatioStr === '3:4') targetRatio = 3 / 4;
    else if (targetRatioStr === '1:1') targetRatio = 1;
    else if (targetRatioStr === '9:16') targetRatio = 9 / 16;

    const srcRatio = srcW / srcH;
    let cropW = srcW;
    let cropH = srcH;

    if (srcRatio > targetRatio) {
      cropW = srcH * targetRatio;
    } else {
      cropH = srcW / targetRatio;
    }

    cropW /= extraZoom;
    cropH /= extraZoom;

    const cropX = (srcW - cropW) / 2;
    const cropY = (srcH - cropH) / 2;
    return { cropX, cropY, cropW, cropH };
  }

  function getEffectiveDigitalZoom() {
    const isFront = state.facingMode === 'user';
    const onPhysicalUltra = !isFront && state.hasUltraWide && state.activeDeviceId === state.backUltraDeviceId;
    if (onPhysicalUltra) {
      return Math.max(1.0, state.zoom / 0.6);
    }
    if (state.zoom < 1.0) return 1.0;
    if (state.supportsHardwareZoom && state.hwMaxZoom > 1) {
      const hwApplied = Math.min(state.hwMaxZoom, Math.max(state.hwMinZoom, state.zoom));
      return state.zoom > hwApplied ? state.zoom / hwApplied : 1.0;
    }
    return state.zoom;
  }

  function grabCroppedFrameCanvas(maxLongEdge = 1920) {
    const vw = viewfinder.videoWidth;
    const vh = viewfinder.videoHeight;
    if (!vw || !vh) return null;

    const digitalZoom = getEffectiveDigitalZoom();
    const { cropX, cropY, cropW, cropH } = getCropRect(vw, vh, state.ratio, digitalZoom);

    const scale = Math.min(1, maxLongEdge / Math.max(cropW, cropH));
    const outW = Math.max(2, Math.round((cropW * scale) / 2) * 2);
    const outH = Math.max(2, Math.round((cropH * scale) / 2) * 2);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const ctx = outCanvas.getContext('2d', { alpha: false });

    const isFront = state.facingMode === 'user';
    ctx.save();
    if (isFront && state.settings.mirrorSelfie) {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }

    if (state.mode === 'portrait') {
      ctx.filter = 'contrast(1.05) saturate(1.08) brightness(1.02)';
    }

    ctx.drawImage(viewfinder, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
    ctx.restore();

    if (state.mode === 'portrait') {
      const grad = ctx.createRadialGradient(
        outW / 2,
        outH / 2,
        Math.min(outW, outH) * 0.34,
        outW / 2,
        outH / 2,
        Math.max(outW, outH) * 0.72
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outW, outH);
    }

    return outCanvas;
  }

  // --------------------------------------------------------------------------
  // Penyusunan Motion/Live Photo JPG (Metadata XMP Google/Samsung + MP4)
  // --------------------------------------------------------------------------
  async function encodeFramesToMp4Blob(frameCanvases, fps = 15) {
    if (!frameCanvases.length) return null;
    const first = frameCanvases[0];
    const width = first.width;
    const height = first.height;

    if (typeof Mp4Muxer !== 'undefined' && typeof VideoEncoder !== 'undefined') {
      try {
        const muxer = new Mp4Muxer.Muxer({
          target: new Mp4Muxer.ArrayBufferTarget(),
          video: {
            codec: 'avc',
            width,
            height
          },
          fastStart: 'in-memory'
        });

        const encoder = new VideoEncoder({
          output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
          error: () => {}
        });

        encoder.configure({
          codec: 'avc1.42001f',
          width,
          height,
          bitrate: 2_200_000,
          framerate: fps
        });

        const frameDurationUs = Math.round(1_000_000 / fps);
        for (let i = 0; i < frameCanvases.length; i++) {
          const vf = new VideoFrame(frameCanvases[i], {
            timestamp: i * frameDurationUs,
            duration: frameDurationUs
          });
          encoder.encode(vf, { keyFrame: i % 15 === 0 });
          vf.close();
        }

        await encoder.flush();
        muxer.finalize();
        return new Blob([muxer.target.buffer], { type: 'video/mp4' });
      } catch (_) {}
    }

    return null;
  }

  function injectMotionPhotoXmp(jpegBytes, mp4ByteLength, presentationTimestampUs = 1_300_000) {
    const xmpXml = `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about=""
    xmlns:GCamera="http://ns.google.com/photos/1.0/camera/"
    xmlns:Container="http://ns.google.com/photos/1.0/container/"
    xmlns:Item="http://ns.google.com/photos/1.0/container/item/"
    GCamera:MotionPhoto="1"
    GCamera:MotionPhotoVersion="1"
    GCamera:MotionPhotoPresentationTimestampUs="${presentationTimestampUs}">
   <Container:Directory>
    <rdf:Seq>
     <rdf:li rdf:parseType="Resource">
      <Item:Mime>image/jpeg</Item:Mime>
      <Item:Semantic>Primary</Item:Semantic>
     </rdf:li>
     <rdf:li rdf:parseType="Resource">
      <Item:Mime>video/mp4</Item:Mime>
      <Item:Semantic>MotionPhoto</Item:Semantic>
      <Item:Length>${mp4ByteLength}</Item:Length>
     </rdf:li>
    </rdf:Seq>
   </Container:Directory>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

    const encoder = new TextEncoder();
    const headerBytes = encoder.encode('http://ns.adobe.com/xap/1.0/\0');
    const xmlBytes = encoder.encode(xmpXml);
    const payloadLen = 2 + headerBytes.length + xmlBytes.length;

    const app1Segment = new Uint8Array(2 + payloadLen);
    app1Segment[0] = 0xff;
    app1Segment[1] = 0xe1;
    app1Segment[2] = (payloadLen >> 8) & 0xff;
    app1Segment[3] = payloadLen & 0xff;
    app1Segment.set(headerBytes, 4);
    app1Segment.set(xmlBytes, 4 + headerBytes.length);

    const out = new Uint8Array(2 + app1Segment.length + (jpegBytes.length - 2));
    out.set(jpegBytes.slice(0, 2), 0);
    out.set(app1Segment, 2);
    out.set(jpegBytes.slice(2), 2 + app1Segment.length);
    return out;
  }

  // --------------------------------------------------------------------------
  // Pengambilan Foto & Live Photo (Dengan Kedipan Flash Alami 2–3 Detik)
  // --------------------------------------------------------------------------
  async function capturePhotoOrLive() {
    if (state.isCapturing) return;
    state.isCapturing = true;
    btnShutter.classList.add('capturing');

    const shouldFlash =
      state.flashMode === 'on' || (state.flashMode === 'auto' && isSceneDark());
    const isLive = state.liveEnabled && (state.mode === 'photo' || state.mode === 'portrait');

    try {
      if (isLive) {
        // Ambil riwayat gerak sebelum jepret (~1.3 detik)
        const preFrames = state.liveRingBuffer.slice(-20).map((f) => f.canvas);
        const postFrames = [];

        if (shouldFlash) {
          await setTorchState(true);
          // Rekam beberapa frame saat flash mulai menyala
          for (let i = 0; i < 4; i++) {
            await new Promise((r) => setTimeout(r, 65));
            const f = grabCroppedFrameCanvas(720);
            if (f) postFrames.push(f);
          }
        }

        // Tangkap foto statis resolusi penuh tepat saat flash menyala
        triggerHaptic(18);
        playShutterSound('photo');
        const stillCanvas = grabCroppedFrameCanvas(2048);

        if (shouldFlash) {
          // Kedip mati kembali secara alami setelah foto diambil
          await new Promise((r) => setTimeout(r, 90));
          await setTorchState(false);
        }

        // Lanjutkan rekam gerak ekor ~1.1 detik setelah jepret
        for (let i = 0; i < 16; i++) {
          await new Promise((r) => setTimeout(r, 66));
          const f = grabCroppedFrameCanvas(720);
          if (f) postFrames.push(f);
        }

        const allFrames = [...preFrames, ...postFrames];
        const stillBlob = await new Promise((resolve) =>
          stillCanvas.toBlob(resolve, 'image/jpeg', 0.94)
        );
        const mp4Blob = await encodeFramesToMp4Blob(allFrames, 15);

        let finalBlob = stillBlob;
        if (stillBlob && mp4Blob) {
          const stillBuf = new Uint8Array(await stillBlob.arrayBuffer());
          const mp4Buf = new Uint8Array(await mp4Blob.arrayBuffer());
          const xmpStill = injectMotionPhotoXmp(
            stillBuf,
            mp4Buf.length,
            Math.round((preFrames.length / 15) * 1_000_000)
          );
          finalBlob = new Blob([xmpStill, mp4Buf], { type: 'image/jpeg' });
        }

        await saveMediaToGallery({
          id: `mj_${Date.now()}`,
          type: 'live',
          fileName: generateTimestampName('jpg'),
          mimeType: 'image/jpeg',
          blob: finalBlob,
          videoBlob: mp4Blob || null,
          width: stillCanvas.width,
          height: stillCanvas.height,
          ratio: state.ratio,
          zoom: state.zoom,
          createdAt: Date.now()
        });
      } else {
        // Mode Foto Statis Biasa
        if (shouldFlash) {
          await setTorchState(true);
          await new Promise((r) => setTimeout(r, 240));
        }

        triggerHaptic(18);
        playShutterSound('photo');
        const stillCanvas = grabCroppedFrameCanvas(2048);

        if (shouldFlash) {
          await new Promise((r) => setTimeout(r, 80));
          await setTorchState(false);
        }

        const stillBlob = await new Promise((resolve) =>
          stillCanvas.toBlob(resolve, 'image/jpeg', 0.94)
        );

        await saveMediaToGallery({
          id: `mj_${Date.now()}`,
          type: 'photo',
          fileName: generateTimestampName('jpg'),
          mimeType: 'image/jpeg',
          blob: stillBlob,
          videoBlob: null,
          width: stillCanvas.width,
          height: stillCanvas.height,
          ratio: state.ratio,
          zoom: state.zoom,
          createdAt: Date.now()
        });
      }
    } finally {
      if (shouldFlash) await setTorchState(false);
      btnShutter.classList.remove('capturing');
      state.isCapturing = false;
    }
  }

  // --------------------------------------------------------------------------
  // Perekaman Video 9:16
  // --------------------------------------------------------------------------
  async function toggleVideoRecording() {
    if (state.isRecordingVideo) {
      stopVideoRecording();
      return;
    }

    if (!state.stream) return;
    triggerHaptic(22);
    playShutterSound('rec-start');

    const shouldTorch =
      state.facingMode === 'environment' &&
      (state.flashMode === 'on' || (state.flashMode === 'auto' && isSceneDark()));
    if (shouldTorch) {
      await setTorchState(true);
    }

    const outW = 720;
    const outH = 1280;
    videoRecordCanvas.width = outW;
    videoRecordCanvas.height = outH;

    const renderVideoFrame = () => {
      if (!state.isRecordingVideo) return;
      if (viewfinder.videoWidth && viewfinder.videoHeight) {
        const digitalZoom = getEffectiveDigitalZoom();
        const { cropX, cropY, cropW, cropH } = getCropRect(
          viewfinder.videoWidth,
          viewfinder.videoHeight,
          '9:16',
          digitalZoom
        );

        videoRecordCtx.save();
        if (state.facingMode === 'user' && state.settings.mirrorSelfie) {
          videoRecordCtx.translate(outW, 0);
          videoRecordCtx.scale(-1, 1);
        }
        videoRecordCtx.drawImage(viewfinder, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
        videoRecordCtx.restore();
      }
      state.videoCanvasRafId = requestAnimationFrame(renderVideoFrame);
    };

    state.isRecordingVideo = true;
    cameraShell.dataset.recording = 'true';
    btnShutter.classList.add('recording');
    videoTimerPill.classList.remove('hidden');
    videoTimerPill.classList.add('recording');
    videoTimerText.textContent = '00:00';

    state.recordingStartTime = Date.now();
    state.recordingTimerId = setInterval(() => {
      const elapsed = (Date.now() - state.recordingStartTime) / 1000;
      videoTimerText.textContent = formatDuration(elapsed);
    }, 250);

    renderVideoFrame();

    const canvasStream = videoRecordCanvas.captureStream(30);
    const audioTracks = state.stream.getAudioTracks();
    audioTracks.forEach((track) => canvasStream.addTrack(track));

    const mimeCandidates = [
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm'
    ];
    const supportedMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';

    state.recordedChunks = [];
    const recorder = supportedMime
      ? new MediaRecorder(canvasStream, { mimeType: supportedMime, videoBitsPerSecond: 4_500_000 })
      : new MediaRecorder(canvasStream);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        state.recordedChunks.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      const finalMime = recorder.mimeType || 'video/mp4';
      const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
      const videoBlob = new Blob(state.recordedChunks, { type: finalMime });

      // Buat thumbnail poster JPG untuk galeri
      const posterCanvas = grabCroppedFrameCanvas(720);
      const posterBlob = await new Promise((resolve) =>
        posterCanvas.toBlob(resolve, 'image/jpeg', 0.88)
      );

      await saveMediaToGallery({
        id: `mj_${Date.now()}`,
        type: 'video',
        fileName: generateTimestampName(ext),
        mimeType: finalMime,
        blob: posterBlob,
        videoBlob,
        width: outW,
        height: outH,
        ratio: '9:16',
        zoom: state.zoom,
        createdAt: Date.now()
      });
    };

    state.videoRecorder = recorder;
    recorder.start(250);
  }

  async function stopVideoRecording() {
    if (!state.isRecordingVideo) return;
    state.isRecordingVideo = false;
    triggerHaptic(18);
    playShutterSound('rec-stop');

    clearInterval(state.recordingTimerId);
    state.recordingTimerId = null;

    if (state.videoCanvasRafId) {
      cancelAnimationFrame(state.videoCanvasRafId);
      state.videoCanvasRafId = null;
    }

    cameraShell.dataset.recording = 'false';
    btnShutter.classList.remove('recording');
    videoTimerPill.classList.remove('recording');
    videoTimerPill.classList.add('hidden');
    videoTimerText.textContent = '00:00';

    await setTorchState(false);

    if (state.videoRecorder && state.videoRecorder.state !== 'inactive') {
      try {
        state.videoRecorder.stop();
      } catch (_) {}
    }
  }

  // --------------------------------------------------------------------------
  // Penyimpanan Galeri Lokal (IndexedDB)
  // --------------------------------------------------------------------------
  function openGalleryDatabase() {
    return new Promise((resolve) => {
      if (!window.indexedDB) {
        resolve(null);
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = (ev) => {
        state.db = ev.target.result;
        resolve(state.db);
      };
      req.onerror = () => resolve(null);
    });
  }

  async function loadGalleryItems() {
    if (!state.db) return;
    return new Promise((resolve) => {
      const tx = state.db.transaction(DB_STORE, 'readonly');
      const store = tx.objectStore(DB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = Array.isArray(req.result) ? req.result : [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        state.galleryItems = items;
        refreshGalleryThumbnail();
        resolve(items);
      };
      req.onerror = () => resolve([]);
    });
  }

  async function saveMediaToGallery(item) {
    state.galleryItems.unshift(item);
    refreshGalleryThumbnail();

    if (!state.db) return;
    return new Promise((resolve) => {
      const tx = state.db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  async function deleteMediaFromGallery(id) {
    state.galleryItems = state.galleryItems.filter((it) => it.id !== id);
    refreshGalleryThumbnail();

    if (state.db) {
      await new Promise((resolve) => {
        const tx = state.db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  }

  async function clearAllGalleryItems() {
    state.galleryItems = [];
    refreshGalleryThumbnail();

    if (state.db) {
      await new Promise((resolve) => {
        const tx = state.db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  }

  function refreshGalleryThumbnail() {
    const count = state.galleryItems.length;
    tabGalleryCount.textContent = String(count);

    if (count === 0) {
      lastThumbImg.classList.add('hidden');
      galleryPlaceholderIcon.classList.remove('hidden');
      thumbTypeBadge.classList.add('hidden');
      galleryCountBadge.classList.add('hidden');
      return;
    }

    const latest = state.galleryItems[0];
    const thumbUrl = URL.createObjectURL(latest.blob);
    lastThumbImg.src = thumbUrl;
    lastThumbImg.classList.remove('hidden');
    galleryPlaceholderIcon.classList.add('hidden');

    galleryCountBadge.textContent = String(count);
    galleryCountBadge.classList.remove('hidden');

    if (latest.type === 'live') {
      thumbTypeBadge.textContent = 'LIVE';
      thumbTypeBadge.classList.remove('hidden');
    } else if (latest.type === 'video') {
      thumbTypeBadge.textContent = 'VID';
      thumbTypeBadge.classList.remove('hidden');
    } else {
      thumbTypeBadge.classList.add('hidden');
    }
  }

  // --------------------------------------------------------------------------
  // Modal Pratinjau & Galeri Lokal (Matikan Kamera Saat Buka, Nyalakan Saat Tutup)
  // --------------------------------------------------------------------------
  function revokeActivePreviewUrls() {
    state.activePreviewUrls.forEach((url) => {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    });
    state.activePreviewUrls = [];
  }

  async function openGalleryModal() {
    if (state.isRecordingVideo) return;
    triggerHaptic(14);

    // Matikan kamera agar hemat baterai saat pengguna melihat galeri
    state.isGalleryOpen = true;
    stopActiveStream();

    previewModal.classList.remove('hidden');

    if (state.galleryItems.length > 0) {
      showSingleItemPreview(state.galleryItems[0].id);
    } else {
      switchPreviewTab('grid');
    }
  }

  async function closePreviewModal() {
    triggerHaptic(12);
    previewLiveVideo.pause();
    previewLiveVideo.classList.remove('playing');
    previewModal.classList.add('hidden');
    revokeActivePreviewUrls();

    // Nyalakan kembali kamera setelah galeri ditutup
    state.isGalleryOpen = false;
    await startCamera({
      preferUltra: state.hasUltraWide && state.zoom < 0.9,
      keepZoom: true
    });
  }

  function switchPreviewTab(tabName) {
    const isGrid = tabName === 'grid';
    tabSingleView.classList.toggle('active', !isGrid);
    tabGalleryGrid.classList.toggle('active', isGrid);
    singlePreviewPane.classList.toggle('hidden', isGrid);
    galleryGridPane.classList.toggle('hidden', !isGrid);

    if (isGrid) {
      previewLiveVideo.pause();
      previewLiveVideo.classList.remove('playing');
      renderGalleryGrid();
    }
  }

  function showSingleItemPreview(itemId) {
    const item = state.galleryItems.find((it) => it.id === itemId) || state.galleryItems[0];
    if (!item) {
      switchPreviewTab('grid');
      return;
    }

    state.selectedItemId = item.id;
    switchPreviewTab('single');
    revokeActivePreviewUrls();

    previewFileName.textContent = item.fileName;
    previewLiveVideo.pause();
    previewLiveVideo.classList.remove('playing');

    const imgUrl = URL.createObjectURL(item.blob);
    state.activePreviewUrls.push(imgUrl);
    previewStillImg.src = imgUrl;

    const sizeBytes = (item.blob?.size || 0) + (item.type === 'video' ? item.videoBlob?.size || 0 : 0);
    previewMetaInfo.textContent = `${item.width}×${item.height} • Rasio ${item.ratio} • ${item.zoom.toFixed(1)}x • ${formatBytes(sizeBytes)}`;

    if (item.type === 'live' && item.videoBlob) {
      const vidUrl = URL.createObjectURL(item.videoBlob);
      state.activePreviewUrls.push(vidUrl);
      previewLiveVideo.src = vidUrl;
      previewLiveVideo.loop = false;
      previewLiveBadge.textContent = 'LIVE';
      previewLiveBadge.classList.remove('hidden');
      previewHintText.textContent = 'Tekan & tahan foto atau ketuk Putar Live';
      btnPlayLivePreview.classList.remove('hidden');
      btnPlayLivePreview.textContent = '▶ Putar Live';
      btnDownloadJpg.textContent = 'Simpan JPG';
    } else if (item.type === 'video' && item.videoBlob) {
      const vidUrl = URL.createObjectURL(item.videoBlob);
      state.activePreviewUrls.push(vidUrl);
      previewLiveVideo.src = vidUrl;
      previewLiveVideo.loop = true;
      previewLiveVideo.classList.add('playing');
      previewLiveVideo.play().catch(() => {});
      previewLiveBadge.textContent = 'VIDEO';
      previewLiveBadge.classList.remove('hidden');
      previewHintText.textContent = 'Video vertikal 9:16';
      btnPlayLivePreview.classList.add('hidden');
      btnDownloadJpg.textContent = 'Simpan Video';
    } else {
      previewLiveVideo.removeAttribute('src');
      previewLiveBadge.classList.add('hidden');
      previewHintText.textContent = 'Foto statis JPG';
      btnPlayLivePreview.classList.add('hidden');
      btnDownloadJpg.textContent = 'Simpan JPG';
    }
  }

  function playLiveClipOnce() {
    if (!previewLiveVideo.src) return;
    triggerHaptic(10);
    previewLiveVideo.currentTime = 0;
    previewLiveVideo.classList.add('playing');
    previewLiveVideo.play().catch(() => {});
  }

  function renderGalleryGrid() {
    revokeActivePreviewUrls();
    galleryGridContainer.innerHTML = '';

    const count = state.galleryItems.length;
    const totalBytes = state.galleryItems.reduce(
      (acc, it) => acc + (it.blob?.size || 0) + (it.type === 'video' ? it.videoBlob?.size || 0 : 0),
      0
    );
    galleryStorageInfo.textContent = `${count} file (${formatBytes(totalBytes)})`;

    if (count === 0) {
      galleryEmptyState.classList.remove('hidden');
      return;
    }

    galleryEmptyState.classList.add('hidden');

    state.galleryItems.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'gallery-card';

      const img = document.createElement('img');
      const url = URL.createObjectURL(item.blob);
      state.activePreviewUrls.push(url);
      img.src = url;
      img.alt = item.fileName;
      card.appendChild(img);

      if (item.type === 'live' || item.type === 'video') {
        const badge = document.createElement('span');
        badge.className = 'gallery-card-badge';
        badge.textContent = item.type === 'live' ? 'LIVE' : 'VID';
        card.appendChild(badge);
      }

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'gallery-card-del';
      delBtn.textContent = '×';
      delBtn.setAttribute('aria-label', 'Hapus item');
      delBtn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        triggerHaptic(14);
        await deleteMediaFromGallery(item.id);
        renderGalleryGrid();
      });
      card.appendChild(delBtn);

      card.addEventListener('click', () => {
        triggerHaptic(10);
        showSingleItemPreview(item.id);
      });

      galleryGridContainer.appendChild(card);
    });
  }

  function downloadSelectedMedia() {
    const item = state.galleryItems.find((it) => it.id === state.selectedItemId);
    if (!item) return;

    triggerHaptic(14);
    const targetBlob = item.type === 'video' && item.videoBlob ? item.videoBlob : item.blob;
    const url = URL.createObjectURL(targetBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // --------------------------------------------------------------------------
  // Event Listener UI & Gestur Sentuh
  // --------------------------------------------------------------------------
  function bindEvents() {
    // Tombol Flash & Picker 3 Arah
    btnFlash.addEventListener('click', () => {
      triggerHaptic(12);
      flashPickerTray.classList.toggle('hidden');
    });

    flashOptBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        triggerHaptic(12);
        state.flashMode = btn.dataset.flashVal || 'off';
        updateFlashButtonIcon(state.flashMode);
        flashPickerTray.classList.add('hidden');
      });
    });

    // Tombol Rasio (3:4 -> 1:1 -> 9:16)
    btnRatio.addEventListener('click', cycleAspectRatio);

    // Tombol Live Photo
    btnLiveToggle.addEventListener('click', () => {
      if (state.mode === 'video') return;
      triggerHaptic(14);
      state.liveEnabled = !state.liveEnabled;
      updateLiveStatusBadge();
      if (state.liveEnabled) {
        startLiveRingBuffer();
      } else {
        stopLiveRingBuffer();
      }
    });

    // Pengaturan
    btnSettings.addEventListener('click', () => {
      triggerHaptic(12);
      settingsModal.classList.remove('hidden');
    });

    btnCloseSettings.addEventListener('click', () => {
      triggerHaptic(10);
      settingsModal.classList.add('hidden');
    });

    settingsModal.addEventListener('click', (ev) => {
      if (ev.target === settingsModal) settingsModal.classList.add('hidden');
    });

    toggleMirrorSelfie.addEventListener('change', () => {
      state.settings.mirrorSelfie = toggleMirrorSelfie.checked;
      saveSettings();
    });

    toggleHaptic.addEventListener('change', () => {
      state.settings.haptic = toggleHaptic.checked;
      saveSettings();
    });

    toggleShutterSound.addEventListener('change', () => {
      state.settings.shutterSound = toggleShutterSound.checked;
      saveSettings();
    });

    toggleGrid.addEventListener('change', () => {
      state.settings.grid = toggleGrid.checked;
      applyGridVisibility();
      saveSettings();
    });

    // Cincin Fokus Sentuh di Viewfinder
    viewfinderStage.addEventListener('click', (ev) => {
      if (!flashPickerTray.classList.contains('hidden')) {
        flashPickerTray.classList.add('hidden');
        return;
      }
      const rect = viewfinderStage.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const y = ev.clientY - rect.top;
      focusRing.style.left = `${x}px`;
      focusRing.style.top = `${y}px`;
      focusRing.classList.remove('show');
      void focusRing.offsetWidth;
      focusRing.classList.add('show');

      clearTimeout(focusHideTimeout);
      focusHideTimeout = setTimeout(() => {
        focusRing.classList.remove('show');
      }, 1100);
    });

    // Dock Lensa & Slider Zoom
    btnLens06.addEventListener('click', () => {
      selectLensPreset(0.6);
      showZoomSliderTemporarily();
    });
    btnLens10.addEventListener('click', () => {
      selectLensPreset(1.0);
      showZoomSliderTemporarily();
    });
    btnLens20.addEventListener('click', () => {
      selectLensPreset(2.0);
      showZoomSliderTemporarily();
    });

    iosLensDock.addEventListener('touchstart', showZoomSliderTemporarily, { passive: true });
    zoomRangeInput.addEventListener('input', () => {
      showZoomSliderTemporarily();
      applyZoomValue(parseFloat(zoomRangeInput.value), { syncSlider: false });
    });

    // Pinch-to-Zoom 2 Jari di Viewfinder
    let initialPinchDist = 0;
    let initialPinchZoom = 1.0;

    viewfinderStage.addEventListener(
      'touchstart',
      (ev) => {
        if (ev.touches.length === 2 && state.facingMode !== 'user') {
          const dx = ev.touches[0].clientX - ev.touches[1].clientX;
          const dy = ev.touches[0].clientY - ev.touches[1].clientY;
          initialPinchDist = Math.hypot(dx, dy);
          initialPinchZoom = state.zoom;
        }
      },
      { passive: true }
    );

    viewfinderStage.addEventListener(
      'touchmove',
      (ev) => {
        if (ev.touches.length === 2 && initialPinchDist > 0 && state.facingMode !== 'user') {
          const dx = ev.touches[0].clientX - ev.touches[1].clientX;
          const dy = ev.touches[0].clientY - ev.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const ratio = dist / initialPinchDist;
          showZoomSliderTemporarily();
          applyZoomValue(initialPinchZoom * ratio, { syncSlider: true });
        }
      },
      { passive: true }
    );

    // Carousel Mode (Ketuk & Geser Horizontal)
    modeItems.forEach((btn) => {
      btn.addEventListener('click', () => {
        setCameraMode(btn.dataset.mode);
      });
    });

    let swipeStartX = 0;
    modeCarousel.addEventListener(
      'touchstart',
      (ev) => {
        swipeStartX = ev.touches[0].clientX;
      },
      { passive: true }
    );

    modeCarousel.addEventListener(
      'touchend',
      (ev) => {
        const deltaX = ev.changedTouches[0].clientX - swipeStartX;
        if (Math.abs(deltaX) < 24) return;
        const idx = MODES.indexOf(state.mode);
        if (deltaX < 0 && idx < MODES.length - 1) {
          setCameraMode(MODES[idx + 1]);
        } else if (deltaX > 0 && idx > 0) {
          setCameraMode(MODES[idx - 1]);
        }
      },
      { passive: true }
    );

    // Tombol Shutter
    btnShutter.addEventListener('click', () => {
      if (state.mode === 'video') {
        toggleVideoRecording();
      } else {
        capturePhotoOrLive();
      }
    });

    // Tombol Balik Kamera
    btnFlipCamera.addEventListener('click', async () => {
      if (state.isRecordingVideo) return;
      triggerHaptic(16);
      state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
      await startCamera({ preferUltra: false, keepZoom: false });
    });

    btnRetryCamera.addEventListener('click', () => {
      startCamera({ preferUltra: false, keepZoom: false });
    });

    // Galeri & Modal Pratinjau
    btnLastPhoto.addEventListener('click', openGalleryModal);
    btnClosePreview.addEventListener('click', closePreviewModal);
    tabSingleView.addEventListener('click', () => {
      if (state.galleryItems.length > 0) {
        showSingleItemPreview(state.selectedItemId || state.galleryItems[0].id);
      }
    });
    tabGalleryGrid.addEventListener('click', () => switchPreviewTab('grid'));

    btnPlayLivePreview.addEventListener('click', playLiveClipOnce);
    previewMediaBox.addEventListener('pointerdown', () => {
      const item = state.galleryItems.find((it) => it.id === state.selectedItemId);
      if (item && item.type === 'live') playLiveClipOnce();
    });
    previewLiveVideo.addEventListener('ended', () => {
      const item = state.galleryItems.find((it) => it.id === state.selectedItemId);
      if (item && item.type === 'live') {
        previewLiveVideo.classList.remove('playing');
      }
    });

    btnDeleteCurrent.addEventListener('click', async () => {
      if (!state.selectedItemId) return;
      triggerHaptic(16);
      await deleteMediaFromGallery(state.selectedItemId);
      if (state.galleryItems.length > 0) {
        showSingleItemPreview(state.galleryItems[0].id);
      } else {
        switchPreviewTab('grid');
      }
    });

    btnDownloadJpg.addEventListener('click', downloadSelectedMedia);

    btnClearAllGallery.addEventListener('click', async () => {
      if (state.galleryItems.length === 0) return;
      triggerHaptic(18);
      await clearAllGalleryItems();
      renderGalleryGrid();
    });

    // Matikan kamera otomatis saat tab/aplikasi disembunyikan, nyalakan lagi saat kembali (jika galeri tertutup)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (state.isRecordingVideo) stopVideoRecording();
        stopActiveStream();
      } else if (!state.isGalleryOpen) {
        startCamera({
          preferUltra: state.hasUltraWide && state.zoom < 0.9,
          keepZoom: true
        });
      }
    });

    window.addEventListener('resize', centerActiveModeItem);
  }

  // --------------------------------------------------------------------------
  // Inisialisasi Aplikasi
  // --------------------------------------------------------------------------
  async function init() {
    loadSettings();
    updateFlashButtonIcon('off');
    updateLiveStatusBadge();
    centerActiveModeItem();
    bindEvents();

    await openGalleryDatabase();
    await loadGalleryItems();
    await discoverBackLenses();
    await startCamera({ preferUltra: false, keepZoom: false });
    requestAnimationFrame(centerActiveModeItem);
  }

  init();
})();
