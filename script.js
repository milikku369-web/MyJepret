/* ==========================================================================
   MyJepret — Mesin Kamera iPhone UI + Real FPS Meter & 3-Axis Gyro Stabilizer
   ========================================================================== */

(() => {
  'use strict';

  const LENS_PROFILE_KEY = 'myjepret_lens_profile_v2';

  const dom = {
    retinaFlashOverlay: document.getElementById('retinaFlashOverlay'),
    btnFlash: document.getElementById('btnFlash'),
    flashLabel: document.getElementById('flashLabel'),
    videoTimerPill: document.getElementById('videoTimerPill'),
    videoTimerText: document.getElementById('videoTimerText'),
    btnGyroStabilizer: document.getElementById('btnGyroStabilizer'),
    gyroLabel: document.getElementById('gyroLabel'),
    btnVideoFps: document.getElementById('btnVideoFps'),
    videoFpsLabel: document.getElementById('videoFpsLabel'),
    btnRatio: document.getElementById('btnRatio'),
    ratioLabel: document.getElementById('ratioLabel'),
    btnLiveToggle: document.getElementById('btnLiveToggle'),

    viewfinderStage: document.getElementById('viewfinderStage'),
    viewfinder: document.getElementById('viewfinder'),
    lensTransitionCanvas: document.getElementById('lensTransitionCanvas'),
    portraitDepthOverlay: document.getElementById('portraitDepthOverlay'),
    focusRing: document.getElementById('focusRing'),
    lensStatusBadge: document.getElementById('lensStatusBadge'),
    recBufferBadge: document.getElementById('recBufferBadge'),
    portraitLightingBadge: document.getElementById('portraitLightingBadge'),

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
    lastThumbImg: document.getElementById('lastThumbImg'),
    thumbTypeBadge: document.getElementById('thumbTypeBadge'),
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
    videoRecordCanvas: document.getElementById('videoRecordCanvas'),
    lumaCanvas: document.getElementById('lumaCanvas')
  };

  const state = {
    stream: null,
    audioStream: null,
    videoTrack: null,
    facingMode: 'environment',
    currentZoom: 1.0,
    digitalCropZoom: 1.0,
    mainRearDeviceId: null,
    ultrawideDeviceId: null,
    savedProfile: null,
    supportsTorch: false,
    supportsZoom: false,
    zoomRange: { min: 1, max: 4 },
    maxSupportedFps: 30,
    isSwitchingLens: false,
    zoomAnimRaf: null,
    zoomTrayHideTimer: null,

    cameraMode: 'photo',
    flashMode: 'kedip',
    liveEnabled: true,
    aspectRatio: '3:4',

    // Pengaturan Video FPS Real-Time & 3-Axis Gyro Stabilizer
    videoTargetFps: 30,
    measuredRealFps: 30,
    fpsFrameCount: 0,
    fpsLastSampleTime: 0,
    fpsCallbackHandle: null,

    gyroStabilizerOn: false,
    gyroVelocity: { x: 0, y: 0, roll: 0 },
    gyroOffset: { x: 0, y: 0, roll: 0 },
    gyroSpringRaf: null,
    videoRenderRaf: null,

    isCapturing: false,
    isRecordingVideo: false,
    mediaRecorder: null,
    recordedChunks: [],
    videoTimerInterval: null,
    videoSeconds: 0,

    bufferTimer: null,
    ringBuffer: [],
    maxBufferFrames: 60,
    targetFps: 20,

    lastResult: null
  };

  const bufferCtx = dom.bufferCanvas.getContext('2d', { alpha: false, willReadFrequently: false });
  const videoRecCtx = dom.videoRecordCanvas.getContext('2d', { alpha: false });
  const lumaCtx = dom.lumaCanvas.getContext('2d', { alpha: false, willReadFrequently: true });
  const transCtx = dom.lensTransitionCanvas.getContext('2d', { alpha: false });
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // --------------------------------------------------------------------------
  // 0. Profil Lensa Lintas-Reload
  // --------------------------------------------------------------------------
  function loadSavedLensProfile() {
    try {
      const raw = localStorage.getItem(LENS_PROFILE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.mainIndex === 'number') {
        state.savedProfile = parsed;
      }
    } catch {}
  }

  function saveLensProfile(profile) {
    state.savedProfile = profile;
    try {
      localStorage.setItem(LENS_PROFILE_KEY, JSON.stringify(profile));
    } catch {}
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
        const { mainLabel, mainIndex, ultraLabel, ultraIndex } = state.savedProfile;
        const matchedMain =
          (mainLabel && rearDevices.find((d) => d.label === mainLabel)) ||
          rearDevices[mainIndex] ||
          rearDevices[0];
        const matchedUltra =
          (ultraLabel && rearDevices.find((d) => d.label === ultraLabel)) ||
          (typeof ultraIndex === 'number' ? rearDevices[ultraIndex] : null) ||
          rearDevices.find((d) => d.deviceId !== matchedMain.deviceId) ||
          null;

        state.mainRearDeviceId = matchedMain ? matchedMain.deviceId : null;
        state.ultrawideDeviceId = matchedUltra ? matchedUltra.deviceId : null;
        return Boolean(state.mainRearDeviceId);
      }

      const byLabelMain =
        rearDevices.find((d) => /camera2\s*0|back\s*0/i.test(d.label) && !/ultra/i.test(d.label)) ||
        rearDevices[0];
      const byLabelUltra =
        rearDevices.find((d) => /camera2\s*2|ultra/i.test(d.label)) ||
        rearDevices.find((d) => d.deviceId !== byLabelMain.deviceId) ||
        null;

      state.mainRearDeviceId = byLabelMain ? byLabelMain.deviceId : null;
      state.ultrawideDeviceId = byLabelUltra ? byLabelUltra.deviceId : null;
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
          saveLensProfile({
            mainLabel: rearDevices[0].label || '',
            mainIndex: 0,
            ultraLabel: '',
            ultraIndex: null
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
        const nonMain = byResolution.filter((p) => p.deviceId !== mainSensor.deviceId);
        const ultraSensor = nonMain.find((p) => /camera2\s*2|ultra/i.test(p.label)) || nonMain[0] || null;

        state.mainRearDeviceId = mainSensor.deviceId;
        state.ultrawideDeviceId = ultraSensor ? ultraSensor.deviceId : null;

        saveLensProfile({
          mainLabel: mainSensor.label,
          mainIndex: mainSensor.index,
          ultraLabel: ultraSensor ? ultraSensor.label : '',
          ultraIndex: ultraSensor ? ultraSensor.index : null
        });
      }
    } catch {}
  }

  // --------------------------------------------------------------------------
  // 1. Pengukur FPS Sensor Real-Time (requestVideoFrameCallback)
  // --------------------------------------------------------------------------
  function startRealFpsMonitor() {
    stopRealFpsMonitor();
    const vid = dom.viewfinder;
    if (!vid || typeof vid.requestVideoFrameCallback !== 'function') return;

    state.fpsFrameCount = 0;
    state.fpsLastSampleTime = performance.now();

    const onFrame = (now) => {
      state.fpsFrameCount += 1;
      const elapsed = now - state.fpsLastSampleTime;

      if (elapsed >= 750) {
        const realFps = Math.round((state.fpsFrameCount * 1000) / elapsed);
        state.measuredRealFps = Math.max(1, realFps);
        state.fpsFrameCount = 0;
        state.fpsLastSampleTime = now;

        if (state.cameraMode === 'video') {
          updateVideoFpsBadge();
        }
      }

      if (state.stream) {
        state.fpsCallbackHandle = vid.requestVideoFrameCallback(onFrame);
      }
    };

    state.fpsCallbackHandle = vid.requestVideoFrameCallback(onFrame);
  }

  function stopRealFpsMonitor() {
    const vid = dom.viewfinder;
    if (vid && typeof vid.cancelVideoFrameCallback === 'function' && state.fpsCallbackHandle !== null) {
      try { vid.cancelVideoFrameCallback(state.fpsCallbackHandle); } catch {}
    }
    state.fpsCallbackHandle = null;
  }

  // --------------------------------------------------------------------------
  // 2. Stabilizer Giroskop 3-Sumbu (X, Y, + Roll Horizon Spring-Damper)
  // --------------------------------------------------------------------------
  function handleDeviceMotion(event) {
    if (!state.gyroStabilizerOn) return;
    const rate = event.rotationRate;
    if (!rate) return;

    // Responsif terhadap guncangan langkah kaki & getaran tangan
    const gainXY = 1.35;
    const gainRoll = 0.085;
    const maxShift = 44; // aman di dalam margin crop 1.20x
    const maxRoll = 4.2; // derajat rotasi horizon

    const impulseX = -(rate.beta || 0) * gainXY;
    const impulseY = -(rate.alpha || 0) * gainXY;
    const impulseRoll = -(rate.gamma || 0) * gainRoll;

    state.gyroOffset.x = Math.max(-maxShift, Math.min(maxShift, state.gyroOffset.x * 0.78 + impulseX * 0.36));
    state.gyroOffset.y = Math.max(-maxShift, Math.min(maxShift, state.gyroOffset.y * 0.78 + impulseY * 0.36));
    state.gyroOffset.roll = Math.max(-maxRoll, Math.min(maxRoll, state.gyroOffset.roll * 0.80 + impulseRoll * 0.34));
  }

  function startGyroSpringLoop() {
    stopGyroSpringLoop();
    const tick = () => {
      if (!state.gyroStabilizerOn) return;

      // Pegas pemusat otomatis agar frame perlahan kembali ke tengah saat kamera berhenti bergerak
      state.gyroOffset.x *= 0.91;
      state.gyroOffset.y *= 0.91;
      state.gyroOffset.roll *= 0.90;

      if (state.cameraMode === 'video') {
        applySmoothZoom(state.currentZoom);
      }
      state.gyroSpringRaf = requestAnimationFrame(tick);
    };
    state.gyroSpringRaf = requestAnimationFrame(tick);
  }

  function stopGyroSpringLoop() {
    if (state.gyroSpringRaf) {
      cancelAnimationFrame(state.gyroSpringRaf);
      state.gyroSpringRaf = null;
    }
  }

  async function toggleGyroStabilizer() {
    if (state.isRecordingVideo) return;

    if (!state.gyroStabilizerOn) {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        try {
          const res = await DeviceMotionEvent.requestPermission();
          if (res !== 'granted') return;
        } catch {
          return;
        }
      }
      state.gyroStabilizerOn = true;
      state.gyroOffset = { x: 0, y: 0, roll: 0 };
      window.addEventListener('devicemotion', handleDeviceMotion);
      startGyroSpringLoop();
      dom.btnGyroStabilizer.classList.add('active');
      dom.gyroLabel.textContent = 'STABIL ON';
    } else {
      state.gyroStabilizerOn = false;
      state.gyroOffset = { x: 0, y: 0, roll: 0 };
      window.removeEventListener('devicemotion', handleDeviceMotion);
      stopGyroSpringLoop();
      dom.btnGyroStabilizer.classList.remove('active');
      dom.gyroLabel.textContent = 'STABIL OFF';
    }

    await applySmoothZoom(state.currentZoom);
  }

  // --------------------------------------------------------------------------
  // 3. Mode Kamera iPhone: POTRET (0) • FOTO (1) • VIDEO (2)
  // --------------------------------------------------------------------------
  async function switchCameraMode(mode) {
    if (state.isRecordingVideo || state.isCapturing) return;
    const prevMode = state.cameraMode;
    state.cameraMode = mode;

    const indexMap = { portrait: 0, photo: 1, video: 2 };
    const idx = indexMap[mode] ?? 1;

    dom.modeTrack.dataset.activeIndex = String(idx);
    dom.modeItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === mode);
    });

    dom.viewfinderStage.dataset.cameraMode = mode;
    dom.btnShutter.dataset.mode = mode;

    if (mode === 'portrait') {
      dom.portraitDepthOverlay.classList.remove('hidden');
      dom.portraitLightingBadge.classList.remove('hidden');
      dom.videoTimerPill.classList.add('hidden');
      dom.btnGyroStabilizer.classList.add('hidden');
      dom.btnVideoFps.classList.add('hidden');
      dom.btnRatio.classList.remove('hidden');
      dom.btnLiveToggle.classList.remove('hidden');
      dom.recBufferBadge.textContent = state.liveEnabled ? 'LIVE' : 'POTRET';
    } else if (mode === 'video') {
      dom.portraitDepthOverlay.classList.add('hidden');
      dom.portraitLightingBadge.classList.add('hidden');
      dom.videoTimerPill.classList.remove('hidden');
      dom.videoTimerText.textContent = '00:00';
      dom.btnGyroStabilizer.classList.remove('hidden');
      dom.btnVideoFps.classList.remove('hidden');
      dom.btnRatio.classList.add('hidden');
      dom.btnLiveToggle.classList.add('hidden');
      updateVideoFpsBadge();
    } else {
      dom.portraitDepthOverlay.classList.add('hidden');
      dom.portraitLightingBadge.classList.add('hidden');
      dom.videoTimerPill.classList.add('hidden');
      dom.btnGyroStabilizer.classList.add('hidden');
      dom.btnVideoFps.classList.add('hidden');
      dom.btnRatio.classList.remove('hidden');
      dom.btnLiveToggle.classList.remove('hidden');
      dom.recBufferBadge.textContent = state.liveEnabled ? 'LIVE' : 'FOTO';
    }

    if ((mode === 'video' || prevMode === 'video') && state.videoTrack) {
      await applyVideoFrameRateConstraint();
    }
    await applySmoothZoom(state.currentZoom);
  }

  function updateVideoFpsBadge() {
    const real = Math.round(state.measuredRealFps || 30);
    const webCappedAt30 = state.videoTargetFps === 60 && real <= 34 && state.maxSupportedFps <= 30;

    if (webCappedAt30) {
      dom.videoFpsLabel.textContent = 'HD • 30 MAX';
    } else {
      dom.videoFpsLabel.textContent = `HD • ${state.videoTargetFps}`;
    }

    if (state.cameraMode === 'video') {
      dom.recBufferBadge.textContent = `${real} FPS REAL`;
    }
  }

  async function applyVideoFrameRateConstraint() {
    if (!state.videoTrack || typeof state.videoTrack.applyConstraints !== 'function') return;
    const desiredFps = state.cameraMode === 'video' ? state.videoTargetFps : 30;
    try {
      await state.videoTrack.applyConstraints({
        frameRate: { ideal: desiredFps, max: desiredFps }
      });
    } catch {}

    const settings = state.videoTrack.getSettings ? state.videoTrack.getSettings() : {};
    if (settings.frameRate) {
      state.measuredRealFps = Math.round(settings.frameRate);
    }
    updateVideoFpsBadge();
  }

  // --------------------------------------------------------------------------
  // 4. Dimensi Kelipatan 16 & Kanvas Mikro 32x32
  // --------------------------------------------------------------------------
  function getAlignedCaptureSize(ratio) {
    if (state.cameraMode === 'video') return { width: 720, height: 1280 };
    if (ratio === '1:1') return { width: 720, height: 720 };
    if (ratio === '9:16') return { width: 576, height: 1024 };
    return { width: 720, height: 960 };
  }

  function computeMicroLumaScore(sourceCanvas) {
    lumaCtx.drawImage(sourceCanvas, 0, 0, 32, 32);
    const data = lumaCtx.getImageData(0, 0, 32, 32).data;
    let totalLuma = 0;
    let highlightBoost = 0;

    for (let i = 0; i < data.length; i += 4) {
      const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      totalLuma += y;
      if (y > 215) highlightBoost += (y - 215) * 2.5;
    }
    return totalLuma / 1024 + highlightBoost / 256;
  }

  function drawCroppedVideoFrame(targetCanvas, targetCtx, applyPortraitVignette = false, applyGyro = false) {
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

    const gyroCropMargin = applyGyro && state.gyroStabilizerOn ? 1.20 : 1.0;
    const cropFactor = Math.max(1, state.digitalCropZoom) * gyroCropMargin;

    if (cropFactor > 1.01) {
      const zoomedSw = Math.round(sw / cropFactor);
      const zoomedSh = Math.round(sh / cropFactor);
      sx += Math.round((sw - zoomedSw) / 2);
      sy += Math.round((sh - zoomedSh) / 2);
      sw = zoomedSw;
      sh = zoomedSh;
    }

    if (applyGyro && state.gyroStabilizerOn) {
      const scaleX = vw / tw;
      const scaleY = vh / th;
      const offsetX = Math.round(state.gyroOffset.x * scaleX);
      const offsetY = Math.round(state.gyroOffset.y * scaleY);
      sx = Math.max(0, Math.min(vw - sw, sx + offsetX));
      sy = Math.max(0, Math.min(vh - sh, sy + offsetY));
    }

    targetCtx.save();
    targetCtx.translate(tw / 2, th / 2);

    if (applyGyro && state.gyroStabilizerOn && Math.abs(state.gyroOffset.roll) > 0.05) {
      targetCtx.rotate((state.gyroOffset.roll * Math.PI) / 180);
    }
    if (state.facingMode === 'user') {
      targetCtx.scale(-1, 1);
    }

    targetCtx.drawImage(vid, sx, sy, sw, sh, -tw / 2, -th / 2, tw, th);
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

  // --------------------------------------------------------------------------
  // 5. Animasi Jembatan Perpindahan Lensa Fisik (0.6x <-> 1x)
  // --------------------------------------------------------------------------
  function beginLensMorphOverlay(direction) {
    const vid = dom.viewfinder;
    const canvas = dom.lensTransitionCanvas;
    if (!vid || vid.readyState < 2 || !vid.videoWidth) return;

    canvas.width = vid.videoWidth;
    canvas.height = vid.videoHeight;
    transCtx.drawImage(vid, 0, 0, canvas.width, canvas.height);

    canvas.classList.remove('morph-zoom-in', 'morph-zoom-out', 'active');
    void canvas.offsetWidth;
    canvas.classList.add('active');
    if (direction === 'in') canvas.classList.add('morph-zoom-in');
    else canvas.classList.add('morph-zoom-out');
  }

  function finishLensMorphOverlay() {
    const canvas = dom.lensTransitionCanvas;
    requestAnimationFrame(() => {
      canvas.classList.remove('active');
      setTimeout(() => {
        canvas.classList.remove('morph-zoom-in', 'morph-zoom-out');
      }, 280);
    });
  }

  // --------------------------------------------------------------------------
  // 6. Ring-Buffer 20fps Kontinu untuk Live Photo
  // --------------------------------------------------------------------------
  function startRingBuffer() {
    stopRingBuffer();
    const size = getAlignedCaptureSize(state.aspectRatio);
    dom.bufferCanvas.width = size.width;
    dom.bufferCanvas.height = size.height;

    const intervalMs = Math.round(1000 / state.targetFps);
    state.bufferTimer = setInterval(() => {
      if (!state.liveEnabled || state.cameraMode === 'video') return;
      const isPortrait = state.cameraMode === 'portrait';
      const ok = drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, isPortrait, false);
      if (!ok) return;

      const lumaScore = computeMicroLumaScore(dom.bufferCanvas);
      const dataUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.82);

      state.ringBuffer.push({ dataUrl, lumaScore, ts: performance.now() });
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
  // 7. Pembukaan Kamera & Sistem Animasi Zoom Halus
  // --------------------------------------------------------------------------
  function stopCurrentStream() {
    stopRingBuffer();
    stopRealFpsMonitor();
    if (state.stream) {
      state.stream.getTracks().forEach((t) => {
        try { t.stop(); } catch {}
      });
      state.stream = null;
      state.videoTrack = null;
    }
  }

  function isStreamAliveOnSensor(targetDeviceId) {
    if (!state.stream || !state.videoTrack || state.videoTrack.readyState !== 'live') return false;
    if (!targetDeviceId) return true;
    const currentId = state.videoTrack.getSettings ? state.videoTrack.getSettings().deviceId : null;
    return currentId === targetDeviceId;
  }

  function updateFlashButtonAvailability() {
    const isUltrawideActive = state.facingMode === 'environment' && state.currentZoom < 0.98;
    const flashUnavailable = isUltrawideActive || (state.facingMode === 'environment' && !state.supportsTorch);

    dom.btnFlash.classList.toggle('disabled-lens', flashUnavailable);
    dom.btnFlash.disabled = flashUnavailable;

    if (flashUnavailable) {
      dom.btnFlash.classList.remove('active');
      dom.flashLabel.textContent = 'N/A';
    } else {
      dom.flashLabel.textContent = state.flashMode.toUpperCase();
      dom.btnFlash.classList.toggle('active', state.flashMode !== 'off');
    }
  }

  async function startCamera({ deviceId = null, targetZoom = 1.0 } = {}) {
    state.currentZoom = targetZoom;
    dom.cameraFallback.classList.add('hidden');

    if (state.facingMode === 'environment' && !deviceId) {
      await resolveRearDeviceIdsWithoutOpeningStream();
    }

    let chosenDeviceId = deviceId;
    if (!chosenDeviceId && state.facingMode === 'environment') {
      if (targetZoom < 1.0 && state.ultrawideDeviceId) {
        chosenDeviceId = state.ultrawideDeviceId;
      } else if (state.mainRearDeviceId) {
        chosenDeviceId = state.mainRearDeviceId;
      }
    }

    stopCurrentStream();

    const desiredFps = state.cameraMode === 'video' ? state.videoTargetFps : 30;
    const baseConstraints = {
      width: { ideal: 1280 },
      height: { ideal: 960 },
      frameRate: { ideal: desiredFps, max: 60 }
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
        stream = await navigator.mediaDevices.getUserMedia({
          video: state.facingMode === 'user' ? { facingMode: 'user' } : true,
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
    dom.viewfinder.srcObject = stream;

    try { await dom.viewfinder.play(); } catch {}

    if (state.facingMode === 'environment' && !state.savedProfile) {
      await calibrateRearSensorsFirstTime();
      if (
        state.mainRearDeviceId &&
        state.videoTrack &&
        state.videoTrack.getSettings().deviceId !== state.mainRearDeviceId
      ) {
        return startCamera({ deviceId: state.mainRearDeviceId, targetZoom: state.currentZoom });
      }
    }

    state.supportsTorch = false;
    state.supportsZoom = false;
    state.maxSupportedFps = 30;
    if (state.videoTrack) {
      if (typeof state.videoTrack.getCapabilities === 'function') {
        const caps = state.videoTrack.getCapabilities();
        state.supportsTorch = Boolean(caps.torch);
        if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
          state.supportsZoom = true;
          state.zoomRange = { min: caps.zoom.min, max: caps.zoom.max };
        }
        if (caps.frameRate && typeof caps.frameRate.max === 'number') {
          state.maxSupportedFps = Math.round(caps.frameRate.max);
        }
      }
      const settings = state.videoTrack.getSettings ? state.videoTrack.getSettings() : {};
      state.measuredRealFps = Math.round(settings.frameRate || desiredFps);
    }

    dom.zoomRangeInput.min = state.facingMode === 'user' ? '1.0' : '0.6';

    await applySmoothZoom(state.currentZoom);
    updateZoomUI(state.currentZoom);
    updateFlashButtonAvailability();
    startRealFpsMonitor();
    if (state.cameraMode === 'video') updateVideoFpsBadge();

    state.ringBuffer = [];
    startRingBuffer();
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
    const minZoom = state.facingMode === 'user' ? 1.0 : 0.6;
    const clampedZoom = Math.max(minZoom, Math.min(5.0, Math.round(newZoom * 10) / 10));

    if (showSlider) revealZoomSliderTemporarily();

    if (state.facingMode === 'environment' && state.ultrawideDeviceId && state.mainRearDeviceId) {
      const needsUltrawide = clampedZoom < 1.0;
      const targetSensorId = needsUltrawide ? state.ultrawideDeviceId : state.mainRearDeviceId;

      if (!isStreamAliveOnSensor(targetSensorId)) {
        if (state.zoomAnimRaf) {
          cancelAnimationFrame(state.zoomAnimRaf);
          state.zoomAnimRaf = null;
        }
        state.isSwitchingLens = true;
        try {
          beginLensMorphOverlay(needsUltrawide ? 'out' : 'in');
          await startCamera({ deviceId: targetSensorId, targetZoom: clampedZoom });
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

    const mirrorPrefix = state.facingMode === 'user' ? 'scaleX(-1) ' : '';
    const effectiveZoom = (zoomValue < 1.0 && state.ultrawideDeviceId) ? 1.0 : zoomValue;

    // Tambahan zoom margin 1.20x + kompensasi offset 3-sumbu (X, Y, Roll) saat Stabilizer aktif di mode VIDEO
    const gyroActive = state.cameraMode === 'video' && state.gyroStabilizerOn;
    const gyroScaleBoost = gyroActive ? 1.20 : 1.0;
    const gyroTransform = gyroActive
      ? `translate(${state.gyroOffset.x.toFixed(1)}px, ${state.gyroOffset.y.toFixed(1)}px) rotate(${state.gyroOffset.roll.toFixed(2)}deg) `
      : '';

    if (state.supportsZoom && effectiveZoom >= 1.0) {
      const hwZoom = Math.max(state.zoomRange.min, Math.min(state.zoomRange.max, effectiveZoom));
      const leftoverDigital = effectiveZoom > hwZoom ? effectiveZoom / hwZoom : 1.0;
      state.digitalCropZoom = leftoverDigital;

      const finalVisualScale = leftoverDigital * gyroScaleBoost;
      try {
        await state.videoTrack.applyConstraints({ advanced: [{ zoom: hwZoom }] });
        dom.viewfinder.style.transform = `${mirrorPrefix}${gyroTransform}scale(${finalVisualScale.toFixed(3)})`;
        return;
      } catch {}
    }

    const visualScale = (effectiveZoom >= 1.0 ? effectiveZoom : 1.0) * gyroScaleBoost;
    state.digitalCropZoom = effectiveZoom >= 1.0 ? effectiveZoom : 1.0;
    dom.viewfinder.style.transform = `${mirrorPrefix}${gyroTransform}scale(${visualScale.toFixed(3)})`;
  }

  function updateZoomUI(displayZoom = state.currentZoom) {
    const z = displayZoom;
    const isSelfie = state.facingMode === 'user';
    const formatted = `${z.toFixed(1)}x`;

    dom.btnLens06.classList.toggle('hidden', isSelfie);

    dom.lensStatusBadge.textContent = isSelfie && Math.abs(z - 1.0) < 0.05 ? 'DEPAN' : formatted;
    dom.zoomSliderValue.textContent = z.toFixed(1);
    dom.zoomRangeInput.value = z.toFixed(1);

    [dom.btnLens06, dom.btnLens10, dom.btnLens20].forEach((b) => b.classList.remove('active'));
    dom.btnLens06.textContent = '0.6';
    dom.btnLens10.textContent = '1';
    dom.btnLens20.textContent = '2';

    if (!isSelfie && z < 0.98) {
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
    dom.zoomSliderTray.classList.remove('hidden');
    clearTimeout(state.zoomTrayHideTimer);
    state.zoomTrayHideTimer = setTimeout(() => {
      dom.zoomSliderTray.classList.add('hidden');
    }, 2600);
  }

  // --------------------------------------------------------------------------
  // 8. Flash Kedip 2-Tahap iPhone + Tangkapan Puncak Cahaya
  // --------------------------------------------------------------------------
  async function setTorch(enabled) {
    if (state.facingMode === 'user') {
      dom.retinaFlashOverlay.classList.toggle('active', enabled);
      return;
    }
    if (!state.videoTrack || !state.supportsTorch) return;
    try {
      await state.videoTrack.applyConstraints({ advanced: [{ torch: Boolean(enabled) }] });
    } catch {}
  }

  async function runFlashAndCaptureSequence() {
    const isPortrait = state.cameraMode === 'portrait';
    let bestPeakFrame = null;

    if (state.flashMode === 'off' || (!state.supportsTorch && state.facingMode === 'environment')) {
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, isPortrait, false);
      bestPeakFrame = {
        dataUrl: dom.bufferCanvas.toDataURL('image/jpeg', 0.94),
        lumaScore: computeMicroLumaScore(dom.bufferCanvas),
        ts: performance.now()
      };
      if (state.liveEnabled) await sleep(320);
      return bestPeakFrame;
    }

    if (state.flashMode === 'on') {
      await setTorch(true);
      await sleep(280);
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, isPortrait, false);
      bestPeakFrame = {
        dataUrl: dom.bufferCanvas.toDataURL('image/jpeg', 0.94),
        lumaScore: computeMicroLumaScore(dom.bufferCanvas),
        ts: performance.now()
      };
      await sleep(160);
      await setTorch(false);
      return bestPeakFrame;
    }

    await setTorch(true);
    await sleep(150);
    await setTorch(false);

    await sleep(380);

    await setTorch(true);
    const mainFlashStartTs = performance.now();
    await sleep(160);

    const candidates = [];
    for (let i = 0; i < 5; i++) {
      if (drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, isPortrait, false)) {
        candidates.push({
          dataUrl: dom.bufferCanvas.toDataURL('image/jpeg', 0.93),
          lumaScore: computeMicroLumaScore(dom.bufferCanvas),
          ts: performance.now()
        });
      }
      if (i < 4) await sleep(60);
    }

    await setTorch(false);

    const flashBufferFrames = state.ringBuffer.filter((f) => f.ts >= mainFlashStartTs + 120);
    const allCandidates = [...candidates, ...flashBufferFrames];

    if (allCandidates.length > 0) {
      allCandidates.sort((a, b) => b.lumaScore - a.lumaScore);
      bestPeakFrame = allCandidates[0];
    } else {
      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, isPortrait, false);
      bestPeakFrame = {
        dataUrl: dom.bufferCanvas.toDataURL('image/jpeg', 0.93),
        lumaScore: computeMicroLumaScore(dom.bufferCanvas),
        ts: performance.now()
      };
    }

    if (state.liveEnabled) await sleep(120);
    return bestPeakFrame;
  }

  // --------------------------------------------------------------------------
  // 9. Pengemas Android Motion Photo (.JPG)
  // --------------------------------------------------------------------------
  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const binStr = atob(base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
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
    if (!window.Mp4Muxer || typeof VideoEncoder === 'undefined') return null;

    const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: 'avc', width, height },
      fastStart: 'in-memory'
    });

    const encoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: () => {}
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
      const vf = new VideoFrame(workCanvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs
      });
      encoder.encode(vf, { keyFrame: i === 0 || i % 15 === 0 });
      vf.close();
    }

    await encoder.flush();
    encoder.close();
    muxer.finalize();

    const mp4Bytes = new Uint8Array(target.buffer);
    if (
      mp4Bytes.byteLength < 2048 ||
      mp4Bytes[4] !== 0x66 || mp4Bytes[5] !== 0x74 ||
      mp4Bytes[6] !== 0x79 || mp4Bytes[7] !== 0x70
    ) {
      return null;
    }
    return mp4Bytes;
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
    const mp4Length = mp4Bytes.byteLength;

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
      `GCamera:MicroVideoOffset="${mp4Length}" ` +
      `GCamera:MicroVideoPresentationTimestampUs="${presentationTimestampUs}">` +
      `<Container:Directory><rdf:Seq>` +
      `<rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="image/jpeg" Item:Semantic="Primary" Item:Length="0" Item:Padding="0"/></rdf:li>` +
      `<rdf:li rdf:parseType="Resource"><Container:Item Item:Mime="video/mp4" Item:Semantic="MotionPhoto" Item:Length="${mp4Length}" Item:Padding="0"/></rdf:li>` +
      `</rdf:Seq></Container:Directory>` +
      `</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;

    const enc = new TextEncoder();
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
    const output = new Uint8Array(2 + app1.length + body.length + mp4Length);
    let offset = 0;
    output[0] = 0xff;
    output[1] = 0xd8;
    offset += 2;
    output.set(app1, offset);
    offset += app1.length;
    output.set(body, offset);
    offset += body.length;
    output.set(mp4Bytes, offset);

    return new Blob([output], { type: 'image/jpeg' });
  }

  // --------------------------------------------------------------------------
  // 10. Perekaman VIDEO & Pengambilan FOTO / POTRET
  // --------------------------------------------------------------------------
  function getStamp() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  }

  async function startVideoRecording() {
    if (!state.stream || state.isRecordingVideo) return;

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

    const activeFps = Math.round(state.measuredRealFps || state.videoTargetFps);
    const useStabilizedCanvas = state.gyroStabilizerOn || state.digitalCropZoom > 1.01;
    let recordStream = null;

    if (useStabilizedCanvas) {
      const vidSize = getAlignedCaptureSize('9:16');
      dom.videoRecordCanvas.width = vidSize.width;
      dom.videoRecordCanvas.height = vidSize.height;

      const renderLoop = () => {
        if (!state.isRecordingVideo) return;
        drawCroppedVideoFrame(dom.videoRecordCanvas, videoRecCtx, false, true);
        state.videoRenderRaf = requestAnimationFrame(renderLoop);
      };

      const canvasStream = dom.videoRecordCanvas.captureStream(activeFps);
      recordStream = new MediaStream([...canvasStream.getVideoTracks(), ...audioTracks]);
      state.isRecordingVideo = true;
      renderLoop();
    } else {
      recordStream = new MediaStream([...state.stream.getVideoTracks(), ...audioTracks]);
      state.isRecordingVideo = true;
    }

    const mimeCandidates = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm'
    ];
    const supportedMime = mimeCandidates.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
    const targetBitrate = activeFps >= 50 ? 14_000_000 : 8_500_000;

    state.recordedChunks = [];
    try {
      const options = { videoBitsPerSecond: targetBitrate };
      if (supportedMime) options.mimeType = supportedMime;
      state.mediaRecorder = new MediaRecorder(recordStream, options);
    } catch {
      state.isRecordingVideo = false;
      return;
    }

    state.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.recordedChunks.push(e.data);
    };

    state.mediaRecorder.onstop = () => {
      setTorch(false);
      if (state.videoRenderRaf) {
        cancelAnimationFrame(state.videoRenderRaf);
        state.videoRenderRaf = null;
      }
      if (state.audioStream) {
        state.audioStream.getTracks().forEach((t) => {
          try { t.stop(); } catch {}
        });
        state.audioStream = null;
      }

      const isMp4 = (state.mediaRecorder.mimeType || '').includes('mp4');
      const ext = isMp4 ? 'mp4' : 'webm';
      const blob = new Blob(state.recordedChunks, { type: state.mediaRecorder.mimeType || 'video/mp4' });
      const videoUrl = URL.createObjectURL(blob);

      drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, false, false);
      const thumbUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.85);

      if (state.lastResult) {
        if (state.lastResult.stillUrl) URL.revokeObjectURL(state.lastResult.stillUrl);
        if (state.lastResult.mp4Url) URL.revokeObjectURL(state.lastResult.mp4Url);
      }

      const fpsLabel = Math.round(state.measuredRealFps || activeFps);
      const stabilTag = state.gyroStabilizerOn ? ' • Stabil 3-Axis' : '';
      const fileName = `MyJepret_VID_${fpsLabel}fps_${getStamp()}.${ext}`;

      state.lastResult = {
        blob,
        fileName,
        stillUrl: thumbUrl,
        mp4Url: videoUrl,
        isMotion: false,
        isPureVideo: true,
        metaText: `Video ${fpsLabel}FPS Real (${ext.toUpperCase()})${stabilTag} • ${(blob.size / (1024 * 1024)).toFixed(2)} MB`
      };

      dom.lastThumbImg.src = thumbUrl;
      dom.thumbTypeBadge.textContent = `${fpsLabel}F`;
      openPreviewModal(state.lastResult);
    };

    state.videoSeconds = 0;
    dom.btnShutter.classList.add('recording');
    dom.videoTimerPill.classList.add('recording');
    dom.videoTimerText.textContent = '00:00';

    state.videoTimerInterval = setInterval(() => {
      state.videoSeconds += 1;
      const mins = String(Math.floor(state.videoSeconds / 60)).padStart(2, '0');
      const secs = String(state.videoSeconds % 60).padStart(2, '0');
      dom.videoTimerText.textContent = `${mins}:${secs}`;
    }, 1000);

    state.mediaRecorder.start(250);
  }

  function stopVideoRecording() {
    if (!state.isRecordingVideo) return;
    state.isRecordingVideo = false;
    clearInterval(state.videoTimerInterval);
    dom.btnShutter.classList.remove('recording');
    dom.videoTimerPill.classList.remove('recording');
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
      state.mediaRecorder.stop();
    }
  }

  async function handlePhotoOrPortraitCapture() {
    if (state.isCapturing) return;
    state.isCapturing = true;
    dom.btnShutter.classList.add('capturing');

    try {
      const peakFrame = await runFlashAndCaptureSequence();
      if (!peakFrame) return;

      const size = getAlignedCaptureSize(state.aspectRatio);
      const stillJpegBytes = dataUrlToUint8Array(peakFrame.dataUrl);
      const prefix = state.cameraMode === 'portrait' ? 'MyJepret_PT' : 'MyJepret';
      const fileName = `${prefix}_${getStamp()}.jpg`;

      let finalBlob = new Blob([stillJpegBytes], { type: 'image/jpeg' });
      let mp4Url = null;
      let isMotion = false;
      let metaText = `${state.cameraMode === 'portrait' ? 'Mode Potret' : 'Foto'} (${state.currentZoom.toFixed(1)}x) • ${size.width}×${size.height}`;

      if (state.liveEnabled && state.ringBuffer.length >= 8) {
        const baseClips = state.ringBuffer.slice(-46);
        const timelineFrames = [...baseClips, peakFrame, peakFrame, peakFrame];
        const mp4Bytes = await encodeFramesToMp4(timelineFrames, size.width, size.height, state.targetFps);

        if (mp4Bytes) {
          const frameDurationUs = Math.round(1_000_000 / state.targetFps);
          const presentationTimestampUs = (timelineFrames.length - 2) * frameDurationUs;

          finalBlob = buildAndroidMotionPhotoJpg(stillJpegBytes, mp4Bytes, presentationTimestampUs);
          mp4Url = URL.createObjectURL(new Blob([mp4Bytes], { type: 'video/mp4' }));
          isMotion = true;
          metaText = `Live Photo (.JPG) • ${(finalBlob.size / 1024).toFixed(1)} KB • ${(timelineFrames.length / state.targetFps).toFixed(1)}s`;
        }
      }

      if (state.lastResult) {
        if (state.lastResult.stillUrl && state.lastResult.stillUrl.startsWith('blob:')) {
          URL.revokeObjectURL(state.lastResult.stillUrl);
        }
        if (state.lastResult.mp4Url) URL.revokeObjectURL(state.lastResult.mp4Url);
      }

      const stillUrl = URL.createObjectURL(finalBlob);
      state.lastResult = {
        blob: finalBlob,
        fileName,
        stillUrl,
        mp4Url,
        isMotion,
        isPureVideo: false,
        metaText
      };

      dom.lastThumbImg.src = stillUrl;
      dom.thumbTypeBadge.textContent = isMotion ? 'LIVE' : (state.cameraMode === 'portrait' ? 'PT' : 'JPG');
      openPreviewModal(state.lastResult);
    } finally {
      await setTorch(false);
      state.isCapturing = false;
      dom.btnShutter.classList.remove('capturing');
    }
  }

  // --------------------------------------------------------------------------
  // 11. Pratinjau & Unduh
  // --------------------------------------------------------------------------
  function openPreviewModal(result) {
    if (!result) return;
    dom.previewFileName.textContent = result.fileName;
    dom.previewStillImg.src = result.stillUrl;
    dom.previewMetaInfo.textContent = result.metaText;

    if (result.isPureVideo && result.mp4Url) {
      dom.previewLiveBadge.textContent = 'VIDEO';
      dom.previewLiveBadge.classList.remove('hidden');
      dom.btnPlayLivePreview.classList.add('hidden');
      dom.previewHintText.classList.add('hidden');
      dom.previewLiveVideo.src = result.mp4Url;
      dom.previewLiveVideo.muted = false;
      dom.previewLiveVideo.loop = true;
      dom.previewLiveVideo.classList.add('playing');
      dom.previewLiveVideo.play().catch(() => {
        dom.previewLiveVideo.muted = true;
        dom.previewLiveVideo.play().catch(() => {});
      });
    } else if (result.isMotion && result.mp4Url) {
      dom.previewLiveBadge.textContent = 'LIVE';
      dom.previewLiveBadge.classList.remove('hidden');
      dom.btnPlayLivePreview.classList.remove('hidden');
      dom.previewHintText.classList.remove('hidden');
      dom.previewLiveVideo.src = result.mp4Url;
      dom.previewLiveVideo.muted = true;
      dom.previewLiveVideo.classList.remove('playing');
      playLiveClipOnce();
    } else {
      dom.previewLiveBadge.classList.add('hidden');
      dom.btnPlayLivePreview.classList.add('hidden');
      dom.previewHintText.classList.add('hidden');
      dom.previewLiveVideo.removeAttribute('src');
      dom.previewLiveVideo.classList.remove('playing');
    }

    dom.previewModal.classList.remove('hidden');
  }

  function playLiveClipOnce() {
    const vid = dom.previewLiveVideo;
    if (!vid.src) return;
    vid.muted = true;
    vid.loop = false;
    vid.currentTime = 0;
    vid.classList.add('playing');
    vid.play().catch(() => {});
    vid.onended = () => vid.classList.remove('playing');
  }

  function downloadLastMedia() {
    if (!state.lastResult) return;
    const url = state.lastResult.isPureVideo ? state.lastResult.mp4Url : state.lastResult.stillUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = state.lastResult.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  // --------------------------------------------------------------------------
  // 12. Event Listeners
  // --------------------------------------------------------------------------
  function bindEvents() {
    dom.modeItems.forEach((item) => {
      item.addEventListener('click', () => switchCameraMode(item.dataset.mode));
    });

    dom.btnVideoFps.addEventListener('click', async () => {
      if (state.isRecordingVideo) return;
      state.videoTargetFps = state.videoTargetFps === 30 ? 60 : 30;
      dom.btnVideoFps.dataset.fps = String(state.videoTargetFps);
      await applyVideoFrameRateConstraint();
    });

    dom.btnGyroStabilizer.addEventListener('click', toggleGyroStabilizer);

    let touchStartX = 0;
    let initialPinchDist = 0;
    let initialPinchZoom = 1.0;
    let wasPinching = false;

    const getTouchDistance = (t1, t2) => Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

    dom.viewfinderStage.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        wasPinching = true;
        initialPinchDist = getTouchDistance(e.touches[0], e.touches[1]);
        initialPinchZoom = state.currentZoom;
        revealZoomSliderTemporarily();
      } else if (e.touches.length === 1) {
        wasPinching = false;
        touchStartX = e.touches[0].clientX;
      }
    }, { passive: true });

    dom.viewfinderStage.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && initialPinchDist > 0) {
        const curDist = getTouchDistance(e.touches[0], e.touches[1]);
        const ratio = curDist / initialPinchDist;
        const nextZoom = initialPinchZoom * ratio;
        setZoomLevel(nextZoom, { animated: false, showSlider: true });
      }
    }, { passive: true });

    dom.viewfinderStage.addEventListener('touchend', (e) => {
      if (wasPinching) {
        if (e.touches.length === 0) wasPinching = false;
        return;
      }
      if (!e.changedTouches || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) < 46) return;

      const order = ['portrait', 'photo', 'video'];
      const curIdx = order.indexOf(state.cameraMode);
      if (dx < 0 && curIdx < order.length - 1) {
        switchCameraMode(order[curIdx + 1]);
      } else if (dx > 0 && curIdx > 0) {
        switchCameraMode(order[curIdx - 1]);
      }
    }, { passive: true });

    let modeTouchX = 0;
    dom.modeCarousel.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) modeTouchX = e.touches[0].clientX;
    }, { passive: true });
    dom.modeCarousel.addEventListener('touchend', (e) => {
      if (e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - modeTouchX;
      if (Math.abs(dx) < 36) return;
      const order = ['portrait', 'photo', 'video'];
      const curIdx = order.indexOf(state.cameraMode);
      if (dx < 0 && curIdx < order.length - 1) switchCameraMode(order[curIdx + 1]);
      else if (dx > 0 && curIdx > 0) switchCameraMode(order[curIdx - 1]);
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
      if (state.facingMode !== 'environment') return;
      setZoomLevel(0.6, { animated: true, showSlider: false });
    });

    dom.btnLens10.addEventListener('click', () => {
      setZoomLevel(1.0, { animated: true, showSlider: false });
    });

    dom.btnLens20.addEventListener('click', () => {
      setZoomLevel(2.0, { animated: true, showSlider: false });
    });

    dom.btnFlash.addEventListener('click', () => {
      if (dom.btnFlash.disabled) return;
      const order = ['kedip', 'on', 'off'];
      const next = order[(order.indexOf(state.flashMode) + 1) % order.length];
      state.flashMode = next;
      dom.btnFlash.dataset.mode = next;
      dom.flashLabel.textContent = next.toUpperCase();
      dom.btnFlash.classList.toggle('active', next !== 'off');
    });

    dom.btnLiveToggle.addEventListener('click', () => {
      state.liveEnabled = !state.liveEnabled;
      dom.btnLiveToggle.classList.toggle('active', state.liveEnabled);
      dom.recBufferBadge.textContent = state.liveEnabled ? 'LIVE' : 'FOTO';
      if (state.liveEnabled) startRingBuffer();
      else stopRingBuffer();
    });

    dom.btnRatio.addEventListener('click', () => {
      const ratios = ['3:4', '1:1', '9:16'];
      const labels = { '3:4': '4:3', '1:1': '1:1', '9:16': '16:9' };
      const next = ratios[(ratios.indexOf(state.aspectRatio) + 1) % ratios.length];
      state.aspectRatio = next;
      dom.btnRatio.dataset.ratio = next;
      dom.ratioLabel.textContent = labels[next];
      dom.viewfinderStage.dataset.ratio = next;
      state.ringBuffer = [];
      if (state.liveEnabled) startRingBuffer();
    });

    dom.btnFlipCamera.addEventListener('click', async () => {
      if (state.isRecordingVideo) return;
      state.facingMode = state.facingMode === 'environment' ? 'user' : 'environment';
      await startCamera({
        deviceId: state.facingMode === 'environment' ? state.mainRearDeviceId : null,
        targetZoom: 1.0
      });
    });

    dom.viewfinderStage.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('#zoomSliderTray')) return;
      const rect = dom.viewfinderStage.getBoundingClientRect();
      dom.focusRing.style.left = `${e.clientX - rect.left}px`;
      dom.focusRing.style.top = `${e.clientY - rect.top}px`;
      dom.focusRing.classList.add('show');
      setTimeout(() => dom.focusRing.classList.remove('show'), 750);
    });

    dom.btnShutter.addEventListener('click', () => {
      if (state.cameraMode === 'video') {
        if (state.isRecordingVideo) stopVideoRecording();
        else startVideoRecording();
      } else {
        handlePhotoOrPortraitCapture();
      }
    });

    dom.btnRetryCamera.addEventListener('click', () => {
      localStorage.removeItem(LENS_PROFILE_KEY);
      state.savedProfile = null;
      state.mainRearDeviceId = null;
      state.ultrawideDeviceId = null;
      startCamera({ targetZoom: 1.0 });
    });

    dom.btnLastPhoto.addEventListener('click', () => {
      if (state.lastResult) openPreviewModal(state.lastResult);
    });

    dom.btnClosePreview.addEventListener('click', () => {
      dom.previewLiveVideo.pause();
      dom.previewModal.classList.add('hidden');
    });

    dom.btnPlayLivePreview.addEventListener('click', playLiveClipOnce);

    dom.previewMediaBox.addEventListener('pointerdown', () => {
      if (!state.lastResult || !state.lastResult.isMotion) return;
      const vid = dom.previewLiveVideo;
      vid.loop = true;
      vid.currentTime = 0;
      vid.classList.add('playing');
      vid.play().catch(() => {});
    });

    const stopHold = () => {
      const vid = dom.previewLiveVideo;
      if (!state.lastResult || state.lastResult.isPureVideo || !vid.loop) return;
      vid.pause();
      vid.loop = false;
      vid.classList.remove('playing');
    };
    dom.previewMediaBox.addEventListener('pointerup', stopHold);
    dom.previewMediaBox.addEventListener('pointerleave', stopHold);

    dom.btnDownloadJpg.addEventListener('click', downloadLastMedia);
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadSavedLensProfile();
    switchCameraMode('photo');
    bindEvents();
    startCamera({ targetZoom: 1.0 });
  });
})();
