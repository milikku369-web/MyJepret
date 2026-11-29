/* ==========================================================================
   MyJepret — Mesin Kamera iPhone UI + Zero-Freeze 30fps Peak-Flash Live Photo
   ========================================================================== */

(() => {
  'use strict';

  const LENS_PROFILE_KEY = 'myjepret_lens_profile_v2';
  const LS_GALLERY_KEY = 'myjepret_local_gallery_v1';
  const DB_NAME = 'MyJepretGalleryDB_v3';
  const DB_VERSION = 1;
  const STORE_NAME = 'mediaBlobs';

  const dom = {
    retinaFlashOverlay: document.getElementById('retinaFlashOverlay'),
    btnFlash: document.getElementById('btnFlash'),
    flashLabel: document.getElementById('flashLabel'),
    videoTimerPill: document.getElementById('videoTimerPill'),
    videoTimerText: document.getElementById('videoTimerText'),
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
    galleryPlaceholderIcon: document.getElementById('galleryPlaceholderIcon'),
    lastThumbImg: document.getElementById('lastThumbImg'),
    thumbTypeBadge: document.getElementById('thumbTypeBadge'),
    galleryCountBadge: document.getElementById('galleryCountBadge'),
    btnShutter: document.getElementById('btnShutter'),
    btnFlipCamera: document.getElementById('btnFlipCamera'),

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

    bufferCanvas: document.getElementById('bufferCanvas')
  };

  // Kanvas kerja untuk merender setiap frame unik saat encoding
  const workCanvas = document.createElement('canvas');
  workCanvas.width = 720;
  workCanvas.height = 960;
  const workCtx = workCanvas.getContext('2d', { alpha: false, willReadFrequently: false });

  // Kanvas mikro 16x16 untuk mendeteksi frame kembar (stalled HAL frame) & kecerahan flash
  const microEvalCanvas = document.createElement('canvas');
  microEvalCanvas.width = 16;
  microEvalCanvas.height = 16;
  const microEvalCtx = microEvalCanvas.getContext('2d', { alpha: false, willReadFrequently: true });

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
    isSwitchingLens: false,
    zoomAnimRaf: null,
    zoomTrayHideTimer: null,

    cameraMode: 'photo',
    flashMode: 'kedip',
    liveEnabled: true,
    aspectRatio: '3:4',
    videoTargetFps: 30,

    isCapturing: false,
    isRecordingVideo: false,
    mediaRecorder: null,
    recordedChunks: [],
    videoTimerInterval: null,
    videoSeconds: 0,

    // Live Photo Zero-Freeze 30fps
    liveVfcId: null,
    liveRafId: null,
    lastSampleTs: 0,
    lastPresentedFrames: -1,
    isSamplingBusy: false,
    preBuffer: [],   // Array of { bitmap: ImageBitmap, ts: number, isPortrait: boolean, sig: Uint8Array }
    postFrames: [],  // Array of { bitmap: ImageBitmap, ts: number, isPortrait: boolean, sig: Uint8Array }
    postTargetCount: 34,
    isCollectingPost: false,
    liveFps: 30,
    mainFlashStartIdx: 6,
    mainFlashEndIdx: 24,
    peakStillDataUrl: null,

    // State Galeri Lokal
    galleryItems: [],
    activeItem: null,
    activeVideoObjectUrl: null
  };

  const bufferCtx = dom.bufferCanvas.getContext('2d', { alpha: false, willReadFrequently: false });
  const transCtx = dom.lensTransitionCanvas.getContext('2d', { alpha: false });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // --------------------------------------------------------------------------
  // 0. Penyimpanan Galeri Lokal Berlapis (localStorage + IndexedDB)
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
  // 0B. Profil Lensa Lintas-Reload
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
  // 1. Mode Kamera iPhone: POTRET (0) • FOTO (1) • VIDEO (2)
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
      dom.btnVideoFps.classList.add('hidden');
      dom.btnRatio.classList.remove('hidden');
      dom.btnLiveToggle.classList.remove('hidden');
      dom.recBufferBadge.textContent = state.liveEnabled ? 'LIVE' : 'POTRET';
      if (state.liveEnabled) startLiveSampler();
    } else if (mode === 'video') {
      dom.portraitDepthOverlay.classList.add('hidden');
      dom.portraitLightingBadge.classList.add('hidden');
      dom.videoTimerPill.classList.remove('hidden');
      dom.videoTimerText.textContent = '00:00';
      dom.btnVideoFps.classList.remove('hidden');
      dom.btnRatio.classList.add('hidden');
      dom.btnLiveToggle.classList.add('hidden');
      dom.recBufferBadge.textContent = `FHD ${state.videoTargetFps}`;
      stopLiveSampler();
    } else {
      dom.portraitDepthOverlay.classList.add('hidden');
      dom.portraitLightingBadge.classList.add('hidden');
      dom.videoTimerPill.classList.add('hidden');
      dom.btnVideoFps.classList.add('hidden');
      dom.btnRatio.classList.remove('hidden');
      dom.btnLiveToggle.classList.remove('hidden');
      dom.recBufferBadge.textContent = state.liveEnabled ? 'LIVE' : 'FOTO';
      if (state.liveEnabled) startLiveSampler();
    }

    if ((mode === 'video' || prevMode === 'video') && state.videoTrack) {
      await applyVideoFrameRateConstraint();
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

    dom.videoFpsLabel.textContent = `FHD • ${state.videoTargetFps}`;
    if (state.cameraMode === 'video') {
      dom.recBufferBadge.textContent = `FHD ${state.videoTargetFps}`;
    }
  }

  // --------------------------------------------------------------------------
  // 2. Dimensi Foto Statik Full HD & Dimensi Klip Live Photo
  // --------------------------------------------------------------------------
  function getAlignedCaptureSize(ratio) {
    if (state.cameraMode === 'video') return { width: 1088, height: 1920 };
    if (ratio === '1:1') return { width: 1088, height: 1088 };
    if (ratio === '9:16') return { width: 864, height: 1536 };
    return { width: 1088, height: 1440 };
  }

  function getLiveClipDimensions() {
    if (state.aspectRatio === '1:1') return { width: 720, height: 720 };
    if (state.aspectRatio === '9:16') return { width: 576, height: 1024 };
    return { width: 720, height: 960 };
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

  function computeBitmapSignature(bitmap) {
    microEvalCtx.drawImage(bitmap, 0, 0, 16, 16);
    const rgba = microEvalCtx.getImageData(0, 0, 16, 16).data;
    const luma = new Uint8Array(256);
    for (let i = 0, j = 0; i < rgba.length; i += 4, j++) {
      luma[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
    }
    return luma;
  }

  function isDuplicateFrameSignature(sigA, sigB) {
    if (!sigA || !sigB || sigA.length !== sigB.length) return false;
    let diff = 0;
    for (let i = 0; i < sigA.length; i++) {
      diff += Math.abs(sigA[i] - sigB[i]);
    }
    // Rata-rata selisih luma < 0.65 berarti HAL kamera masih mengirim buffer yang sama
    return (diff / sigA.length) < 0.65;
  }

  function drawCroppedSource(sourceElem, srcW, srcH, targetCanvas, targetCtx, applyPortraitVignette = false) {
    if (!sourceElem || !srcW || !srcH) return false;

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
    targetCtx.imageSmoothingQuality = 'medium';
    if (state.facingMode === 'user') {
      targetCtx.translate(tw, 0);
      targetCtx.scale(-1, 1);
    }
    targetCtx.drawImage(sourceElem, sx, sy, sw, sh, 0, 0, tw, th);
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

  function drawCroppedVideoFrame(targetCanvas, targetCtx, applyPortraitVignette = false) {
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) return false;
    return drawCroppedSource(vid, vid.videoWidth, vid.videoHeight, targetCanvas, targetCtx, applyPortraitVignette);
  }

  function renderFrameRecordToWorkCanvas(frameRec) {
    const { width: fw, height: fh } = getLiveClipDimensions();
    if (workCanvas.width !== fw || workCanvas.height !== fh) {
      workCanvas.width = fw;
      workCanvas.height = fh;
    }
    drawCroppedSource(
      frameRec.bitmap,
      frameRec.bitmap.width,
      frameRec.bitmap.height,
      workCanvas,
      workCtx,
      frameRec.isPortrait
    );
    return workCanvas;
  }

  // --------------------------------------------------------------------------
  // 3. Animasi Jembatan Perpindahan Lensa Fisik (0.6x <-> 1x)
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
  // 4. Immutable Hardware ImageBitmap Sampler + Deduplikasi Frame Kembar
  // --------------------------------------------------------------------------
  function disposeFrameList(list) {
    for (const item of list) {
      if (item && item.bitmap && typeof item.bitmap.close === 'function') {
        try { item.bitmap.close(); } catch {}
      }
    }
    list.length = 0;
  }

  function clearAllLiveBuffers() {
    disposeFrameList(state.preBuffer);
    disposeFrameList(state.postFrames);
    state.lastPresentedFrames = -1;
  }

  async function sampleHardwareVideoFrame(nowTs, metadata) {
    const vid = dom.viewfinder;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) return;
    if (state.isSamplingBusy || state.isSwitchingLens) return;
    if (!state.liveEnabled && !state.isCollectingPost) return;

    // Cek apakah decoder video benar-benar menyajikan frame baru dari kamera
    if (metadata && typeof metadata.presentedFrames === 'number') {
      if (metadata.presentedFrames === state.lastPresentedFrames) return;
      state.lastPresentedFrames = metadata.presentedFrames;
    }

    const minStepMs = 1000 / state.liveFps;
    if (nowTs - state.lastSampleTs < minStepMs - 4) return;

    state.isSamplingBusy = true;
    state.lastSampleTs = nowTs;

    try {
      const bitmap = await createImageBitmap(vid);
      const sig = computeBitmapSignature(bitmap);

      const targetArray = state.isCollectingPost ? state.postFrames : state.preBuffer;
      const lastItem = targetArray.length > 0 ? targetArray[targetArray.length - 1] : null;

      // Buang frame jika HAL kamera masih mengirim buffer yang sama persis
      if (lastItem && isDuplicateFrameSignature(lastItem.sig, sig)) {
        bitmap.close();
        return;
      }

      const record = {
        bitmap,
        ts: nowTs,
        isPortrait: state.cameraMode === 'portrait',
        sig
      };

      if (state.isCollectingPost) {
        if (state.postFrames.length < state.postTargetCount) {
          state.postFrames.push(record);
        } else {
          bitmap.close();
        }
      } else if (state.liveEnabled) {
        state.preBuffer.push(record);
        while (state.preBuffer.length > 32) {
          const oldest = state.preBuffer.shift();
          if (oldest && oldest.bitmap) {
            try { oldest.bitmap.close(); } catch {}
          }
        }
      } else {
        bitmap.close();
      }
    } catch {} finally {
      state.isSamplingBusy = false;
    }
  }

  function startLiveSampler() {
    stopLiveSampler();
    if (state.cameraMode === 'video') return;

    const vid = dom.viewfinder;
    if (vid && typeof vid.requestVideoFrameCallback === 'function') {
      const onVideoFrame = (now, metadata) => {
        if (state.cameraMode === 'video') return;
        sampleHardwareVideoFrame(now, metadata);
        state.liveVfcId = vid.requestVideoFrameCallback(onVideoFrame);
      };
      state.liveVfcId = vid.requestVideoFrameCallback(onVideoFrame);
    } else {
      const onRaf = (now) => {
        if (state.cameraMode === 'video') return;
        sampleHardwareVideoFrame(now, null);
        state.liveRafId = requestAnimationFrame(onRaf);
      };
      state.liveRafId = requestAnimationFrame(onRaf);
    }
  }

  function stopLiveSampler() {
    const vid = dom.viewfinder;
    if (state.liveVfcId !== null && vid && typeof vid.cancelVideoFrameCallback === 'function') {
      try { vid.cancelVideoFrameCallback(state.liveVfcId); } catch {}
      state.liveVfcId = null;
    }
    if (state.liveRafId !== null) {
      cancelAnimationFrame(state.liveRafId);
      state.liveRafId = null;
    }
  }

  // --------------------------------------------------------------------------
  // 5. Pembukaan Kamera Full HD Seimbang & Sistem Animasi Zoom Halus
  // --------------------------------------------------------------------------
  function stopCurrentStream() {
    stopLiveSampler();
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
    clearAllLiveBuffers();

    const desiredFps = state.cameraMode === 'video' ? state.videoTargetFps : 30;
    const baseConstraints = {
      width: { ideal: 1920 },
      height: { ideal: 1440 },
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
    if (state.videoTrack && typeof state.videoTrack.getCapabilities === 'function') {
      const caps = state.videoTrack.getCapabilities();
      state.supportsTorch = Boolean(caps.torch);
      if (caps.zoom && typeof caps.zoom.min === 'number' && typeof caps.zoom.max === 'number') {
        state.supportsZoom = true;
        state.zoomRange = { min: caps.zoom.min, max: caps.zoom.max };
      }
    }

    dom.zoomRangeInput.min = state.facingMode === 'user' ? '1.0' : '0.6';

    await applySmoothZoom(state.currentZoom);
    updateZoomUI(state.currentZoom);
    updateFlashButtonAvailability();
    if (state.cameraMode === 'video') {
      dom.recBufferBadge.textContent = `FHD ${state.videoTargetFps}`;
    } else {
      startLiveSampler();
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

    if (state.supportsZoom && effectiveZoom >= 1.0) {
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
  // 6. Ritme Flash & Peak-Flash Still Capture (Foto Statik Terang Penuh)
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

  function snapFullResStillToBuffer(isPortrait) {
    drawCroppedVideoFrame(dom.bufferCanvas, bufferCtx, isPortrait);
  }

  async function runFlashTimeline(postDurationTargetMs, canUseFlash, isPortrait) {
    const seqStart = performance.now();
    state.peakStillDataUrl = null;

    if (!canUseFlash) {
      state.mainFlashStartIdx = 0;
      state.mainFlashEndIdx = 2;
      snapFullResStillToBuffer(isPortrait);
      if (state.liveEnabled) {
        const remaining = Math.max(450, postDurationTargetMs - (performance.now() - seqStart));
        await sleep(remaining);
      } else {
        await sleep(90);
      }
      return;
    }

    if (state.flashMode === 'on') {
      state.mainFlashStartIdx = Math.max(0, state.postFrames.length);
      await setTorch(true);
      await sleep(420);
      snapFullResStillToBuffer(isPortrait);
      await sleep(140);
      state.mainFlashEndIdx = Math.max(state.mainFlashStartIdx + 1, state.postFrames.length);
      await setTorch(false);

      if (state.liveEnabled) {
        const remaining = Math.max(450, postDurationTargetMs - (performance.now() - seqStart));
        await sleep(remaining);
      }
      return;
    }

    // Mode KEDIP: pre-flash singkat lalu main flash dengan jeda AE sensor
    await setTorch(true);
    await sleep(160);
    await setTorch(false);

    await sleep(180);

    state.mainFlashStartIdx = Math.max(0, state.postFrames.length);
    await setTorch(true);
    await sleep(440);
    snapFullResStillToBuffer(isPortrait);
    await sleep(140);
    state.mainFlashEndIdx = Math.max(state.mainFlashStartIdx + 1, state.postFrames.length + 1);
    await setTorch(false);

    if (state.liveEnabled) {
      const remaining = Math.max(450, postDurationTargetMs - (performance.now() - seqStart));
      await sleep(remaining);
    } else {
      await sleep(60);
    }
  }

  function extractBestFlashStillFromPostFrames(isPortrait, canUseFlash) {
    const frames = state.postFrames;
    let bestIdx = 0;
    let bestScore = -1;

    if (frames && frames.length > 0) {
      const start = Math.max(0, Math.min(frames.length - 1, state.mainFlashStartIdx));
      const end = Math.max(start, Math.min(frames.length - 1, state.mainFlashEndIdx));
      bestIdx = end;
      for (let i = start; i <= end; i++) {
        const c = renderFrameRecordToWorkCanvas(frames[i]);
        const score = scoreCanvasBrightnessFast(c);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }

      if (canUseFlash) {
        const currentStillScore = scoreCanvasBrightnessFast(dom.bufferCanvas);
        if (bestScore > currentStillScore + 4) {
          const bestC = renderFrameRecordToWorkCanvas(frames[bestIdx]);
          bufferCtx.save();
          bufferCtx.imageSmoothingEnabled = true;
          bufferCtx.imageSmoothingQuality = 'high';
          bufferCtx.drawImage(bestC, 0, 0, dom.bufferCanvas.width, dom.bufferCanvas.height);
          bufferCtx.restore();
        }
      }
    }

    state.peakStillDataUrl = dom.bufferCanvas.toDataURL('image/jpeg', 0.96);

    if (!state.peakStillDataUrl) return null;

    return {
      dataUrl: state.peakStillDataUrl,
      bestPostIdx: bestIdx
    };
  }

  // --------------------------------------------------------------------------
  // 7. Zero-Freeze Constant-Cadence HD MP4 Encoder
  //    & Pengemas Motion Photo Samsung/Google (.JPG)
  // --------------------------------------------------------------------------
  function dataUrlToUint8Array(dataUrl) {
    const base64 = dataUrl.split(',')[1];
    const binStr = atob(base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return bytes;
  }

  function deduplicateCombinedFrames(records) {
    if (records.length <= 2) return records;
    const unique = [records[0]];
    for (let i = 1; i < records.length; i++) {
      const prev = unique[unique.length - 1];
      if (!isDuplicateFrameSignature(prev.sig, records[i].sig)) {
        unique.push(records[i]);
      }
    }
    return unique.length >= 4 ? unique : records;
  }

  async function encodeFrameRecordsViaWebCodecs(frameRecords, fps) {
    if (!window.Mp4Muxer || typeof VideoEncoder === 'undefined' || frameRecords.length < 2) return null;

    const cleanFrames = deduplicateCombinedFrames(frameRecords);
    const { width, height } = getLiveClipDimensions();

    try {
      const { Muxer, ArrayBufferTarget } = window.Mp4Muxer;
      const target = new ArrayBufferTarget();
      const muxer = new Muxer({
        target,
        video: { codec: 'avc', width, height },
        fastStart: 'in-memory'
      });

      let hadEncoderError = false;
      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: () => {
          hadEncoderError = true;
        }
      });

      const configs = [
        { codec: 'avc1.42E01F', width, height, bitrate: 6_500_000, framerate: fps },
        { codec: 'avc1.42001E', width, height, bitrate: 6_000_000, framerate: fps }
      ];

      let configured = false;
      for (const cfg of configs) {
        try {
          if (typeof VideoEncoder.isConfigSupported === 'function') {
            const res = await VideoEncoder.isConfigSupported(cfg);
            if (!res.supported) continue;
          }
          encoder.configure(cfg);
          configured = true;
          break;
        } catch {}
      }

      if (!configured) {
        try { encoder.close(); } catch {}
        return null;
      }

      // Gunakan langkah waktu seragam 33.3ms (30fps) di atas frame unik agar bebas freeze
      const stepUs = Math.round(1_000_000 / fps);

      for (let i = 0; i < cleanFrames.length; i++) {
        if (hadEncoderError) break;

        if (encoder.encodeQueueSize > 4) {
          await encoder.flush();
        }

        const renderedCanvas = renderFrameRecordToWorkCanvas(cleanFrames[i]);
        const ptsUs = i * stepUs;

        const vf = new VideoFrame(renderedCanvas, {
          timestamp: ptsUs,
          duration: stepUs
        });
        encoder.encode(vf, { keyFrame: i === 0 || i % 24 === 0 });
        vf.close();
      }

      if (hadEncoderError) {
        try { encoder.close(); } catch {}
        return null;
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
      return {
        mp4Bytes,
        totalDurationUs: cleanFrames.length * stepUs
      };
    } catch {
      return null;
    }
  }

  async function encodeFrameRecordsViaMediaRecorder(frameRecords, fps) {
    if (typeof MediaRecorder === 'undefined' || frameRecords.length === 0) return null;

    const cleanFrames = deduplicateCombinedFrames(frameRecords);
    const mimeList = [
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm'
    ];
    const mime = mimeList.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    if (!mime) return null;

    const { width, height } = getLiveClipDimensions();

    return new Promise((resolve) => {
      try {
        const recCanvas = document.createElement('canvas');
        recCanvas.width = width;
        recCanvas.height = height;
        const recCtx = recCanvas.getContext('2d', { alpha: false });
        recCtx.drawImage(renderFrameRecordToWorkCanvas(cleanFrames[0]), 0, 0);

        const stream = recCanvas.captureStream(fps);
        const videoTrack = stream.getVideoTracks()[0];
        const recorder = new MediaRecorder(stream, {
          mimeType: mime,
          videoBitsPerSecond: 6_500_000
        });
        const chunks = [];

        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => {
            try { t.stop(); } catch {}
          });
          if (chunks.length === 0) {
            resolve(null);
            return;
          }
          const blob = new Blob(chunks, { type: mime });
          const buf = await blob.arrayBuffer();
          const mp4Bytes = new Uint8Array(buf);
          resolve({
            mp4Bytes,
            totalDurationUs: Math.round((cleanFrames.length * 1_000_000) / fps)
          });
        };

        recorder.start(100);

        let idx = 0;
        const intervalMs = Math.max(20, Math.round(1000 / fps));
        const timer = setInterval(() => {
          if (idx >= cleanFrames.length) {
            clearInterval(timer);
            setTimeout(() => {
              if (recorder.state !== 'inactive') recorder.stop();
            }, 100);
            return;
          }
          recCtx.drawImage(renderFrameRecordToWorkCanvas(cleanFrames[idx++]), 0, 0);
          if (videoTrack && typeof videoTrack.requestFrame === 'function') {
            try { videoTrack.requestFrame(); } catch {}
          }
        }, intervalMs);
      } catch {
        resolve(null);
      }
    });
  }

  async function encodeFramesToMp4(frameRecords, fps) {
    const webCodecsRes = await encodeFrameRecordsViaWebCodecs(frameRecords, fps);
    if (webCodecsRes) return webCodecsRes;
    return await encodeFrameRecordsViaMediaRecorder(frameRecords, fps);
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
  // 8. Perekaman VIDEO & Pengambilan FOTO / POTRET (Langsung Masuk Galeri)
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

    const recordStream = new MediaStream([...state.stream.getVideoTracks(), ...audioTracks]);

    const mimeCandidates = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4;codecs=avc1',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm'
    ];
    const supportedMime = mimeCandidates.find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
    const targetBitrate = state.videoTargetFps === 60 ? 16_000_000 : 12_000_000;

    state.recordedChunks = [];
    try {
      const options = { videoBitsPerSecond: targetBitrate };
      if (supportedMime) options.mimeType = supportedMime;
      state.mediaRecorder = new MediaRecorder(recordStream, options);
    } catch {
      return;
    }

    state.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.recordedChunks.push(e.data);
    };

    state.mediaRecorder.onstop = async () => {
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
        metaText: `Video MyJepret FHD (${ext.toUpperCase()}) • ${(blob.size / (1024 * 1024)).toFixed(2)} MB`
      };

      await saveMediaToLocalGallery(record);
    };

    state.isRecordingVideo = true;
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

    const size = getAlignedCaptureSize(state.aspectRatio);
    dom.bufferCanvas.width = size.width;
    dom.bufferCanvas.height = size.height;
    const isPortrait = state.cameraMode === 'portrait';

    const canUseFlash =
      state.flashMode !== 'off' &&
      !dom.btnFlash.disabled &&
      (state.facingMode === 'user' || state.supportsTorch);

    disposeFrameList(state.postFrames);
    const missingFromPre = state.liveEnabled ? Math.max(0, 32 - state.preBuffer.length) : 0;
    state.postTargetCount = state.liveEnabled ? Math.min(36, 32 + missingFromPre) : 22;
    const postDurationTargetMs = Math.round((state.postTargetCount / state.liveFps) * 1000);

    state.isCollectingPost = state.liveEnabled || canUseFlash;

    try {
      await runFlashTimeline(postDurationTargetMs, canUseFlash, isPortrait);
      state.isCollectingPost = false;

      const peakResult = extractBestFlashStillFromPostFrames(isPortrait, canUseFlash);
      if (!peakResult || !peakResult.dataUrl) return;

      const stillDataUrl = peakResult.dataUrl;
      const compactThumbUrl = createCompactThumbnailFromCanvas(dom.bufferCanvas) || stillDataUrl;
      const stillJpegBytes = dataUrlToUint8Array(stillDataUrl);
      const prefix = state.cameraMode === 'portrait' ? 'MyJepret_PT' : 'MyJepret';
      const fileName = `${prefix}_${getStamp()}.jpg`;
      const recordId = `img_${Date.now()}`;

      let finalBlob = new Blob([stillJpegBytes], { type: 'image/jpeg' });
      let mp4Blob = null;
      let isMotion = false;
      let badgeText = state.cameraMode === 'portrait' ? 'PT' : 'JPG';
      let metaText = `${state.cameraMode === 'portrait' ? 'Mode Potret' : 'Foto'} (${state.currentZoom.toFixed(1)}x) • ${size.width}×${size.height}`;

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

      const combinedFrames = [...state.preBuffer, ...state.postFrames];
      if (state.liveEnabled && combinedFrames.length >= 6) {
        const encoded = await encodeFramesToMp4(combinedFrames, state.liveFps);

        if (encoded && encoded.mp4Bytes && encoded.mp4Bytes.byteLength > 1024) {
          const keyRatio = (state.preBuffer.length + peakResult.bestPostIdx) / Math.max(1, combinedFrames.length - 1);
          const presentationTimestampUs = Math.round(keyRatio * encoded.totalDurationUs);
          const durationSec = (encoded.totalDurationUs / 1_000_000).toFixed(1);

          finalBlob = buildAndroidMotionPhotoJpg(stillJpegBytes, encoded.mp4Bytes, presentationTimestampUs);
          mp4Blob = new Blob([encoded.mp4Bytes], { type: 'video/mp4' });
          isMotion = true;
          badgeText = 'LIVE';
          metaText = `Live Photo HD (.JPG) • ${durationSec}s • ${size.width}×${size.height} • ${(finalBlob.size / 1024).toFixed(1)} KB`;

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
      state.isCollectingPost = false;
      clearAllLiveBuffers();
      await setTorch(false);
      state.isCapturing = false;
      dom.btnShutter.classList.remove('capturing');
    }
  }

  // --------------------------------------------------------------------------
  // 9. Pratinjau & Antarmuka Galeri Lokal (Lihat, Putar Live, Unduh, Hapus)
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
        deleteMediaFromLocalGallery(item.id);
      });

      card.addEventListener('click', () => {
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
  // 10. Event Listeners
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
      if (!state.liveEnabled) {
        clearAllLiveBuffers();
      }
    });

    dom.btnRatio.addEventListener('click', () => {
      const ratios = ['3:4', '1:1', '9:16'];
      const labels = { '3:4': '4:3', '1:1': '1:1', '9:16': '16:9' };
      const next = ratios[(ratios.indexOf(state.aspectRatio) + 1) % ratios.length];
      state.aspectRatio = next;
      dom.btnRatio.dataset.ratio = next;
      dom.ratioLabel.textContent = labels[next];
      dom.viewfinderStage.dataset.ratio = next;
      clearAllLiveBuffers();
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
      dom.previewModal.classList.remove('hidden');
      switchPreviewTab('gallery');
    });

    dom.tabSingleView.addEventListener('click', () => {
      if (state.activeItem) openSingleItemPreview(state.activeItem);
    });

    dom.tabGalleryGrid.addEventListener('click', () => {
      switchPreviewTab('gallery');
    });

    dom.btnClosePreview.addEventListener('click', () => {
      dom.previewLiveVideo.pause();
      releaseActiveVideoUrl();
      dom.previewModal.classList.add('hidden');
    });

    dom.btnPlayLivePreview.addEventListener('click', playLiveClipOnce);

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
      if (state.activeItem) {
        deleteMediaFromLocalGallery(state.activeItem.id);
      }
    });

    dom.btnClearAllGallery.addEventListener('click', () => {
      if (state.galleryItems.length > 0) {
        clearAllLocalGallery();
      }
    });

    dom.btnDownloadJpg.addEventListener('click', downloadActiveMedia);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    loadSavedLensProfile();
    await loadAllMediaFromLocalGallery();
    switchCameraMode('photo');
    bindEvents();
    startCamera({ targetZoom: 1.0 });
  });
})();
