/**
 * Local-only MediaPipe Tasks Vision Hand Landmarker module.
 *
 * - Pinned compatible versions (zero `latest` URLs).
 * - Loaded lazily ONLY when the user clicks "開啟手勢魔法".
 * - Runs 100% locally in the browser; never uploads video frames.
 * - Up to 2 hands, throttled inference so the 3D scene stays smooth.
 * - Exact mirror + object-fit: cover + aspect-ratio landmark projection.
 * - GPU delegate first with automatic CPU fallback.
 * - Session token guards prevent duplicate loops or leaked tracks on rapid toggling.
 */

const MEDIAPIPE_VERSION = '0.10.18';
const MEDIAPIPE_BUNDLE_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`;
const MEDIAPIPE_WASM_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const MAX_HANDS = 2;
const DETECT_INTERVAL_MS = 66; // ~15 FPS max inference to keep 3D rendering silky smooth

// Pre-cached radial glow mini-canvases to avoid per-frame gradient allocation spikes
const glowStampCache = new Map();
function getFingertipGlowStamp(hexColor) {
  if (glowStampCache.has(hexColor)) return glowStampCache.get(hexColor);
  const size = 36;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  const half = size / 2;
  const glow = octx.createRadialGradient(half, half, 1, half, half, half);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  glow.addColorStop(0.32, `${hexColor}DD`);
  glow.addColorStop(1, `${hexColor}00`);
  octx.fillStyle = glow;
  octx.fillRect(0, 0, size, size);
  glowStampCache.set(hexColor, off);
  return off;
}

// Standard 21-keypoint MediaPipe hand skeleton connections
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [5, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],// Ring
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
];

const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20]);

// Google 4-color accents mapped across the 21 hand landmarks
const GOOGLE_HEX = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'];

function getJointColor(index) {
  if (index <= 4) return GOOGLE_HEX[0];      // Blue: wrist & thumb
  if (index <= 8) return GOOGLE_HEX[1];      // Red: index
  if (index <= 12) return GOOGLE_HEX[2];     // Yellow: middle
  if (index <= 16) return GOOGLE_HEX[3];     // Green: ring
  return GOOGLE_HEX[0];                      // Blue: pinky
}

/**
 * Computes exact CSS `object-fit: cover` transform mapping raw video dimensions
 * into the visible preview container.
 */
export function computeCoverTransform(videoW, videoH, viewW, viewH) {
  if (!videoW || !videoH || !viewW || !viewH) {
    return { renderW: viewW, renderH: viewH, offsetX: 0, offsetY: 0 };
  }
  const videoAspect = videoW / videoH;
  const viewAspect = viewW / viewH;

  if (videoAspect > viewAspect) {
    // Video wider than container: crop left/right equally
    const renderH = viewH;
    const renderW = viewH * videoAspect;
    return {
      renderW,
      renderH,
      offsetX: (viewW - renderW) / 2,
      offsetY: 0,
    };
  }

  // Video taller than container: crop top/bottom equally
  const renderW = viewW;
  const renderH = viewW / videoAspect;
  return {
    renderW,
    renderH,
    offsetX: 0,
    offsetY: (viewH - renderH) / 2,
  };
}

/**
 * Projects a normalized [0, 1] landmark into CSS pixels aligned with the
 * visually mirrored (`scaleX(-1)`) & cropped `<video>`.
 */
export function projectLandmark(lm, coverTransform, mirrored = true) {
  const nx = mirrored ? 1 - lm.x : lm.x;
  return {
    x: coverTransform.offsetX + nx * coverTransform.renderW,
    y: coverTransform.offsetY + lm.y * coverTransform.renderH,
  };
}

function isCameraOriginSecure() {
  if (typeof window === 'undefined') return false;
  if (window.location.protocol === 'https:') return true;
  if (window.isSecureContext) return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function formatCameraError(err) {
  const name = err && err.name ? err.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return '你已拒絕攝影機權限，請在瀏覽器網址列允許後再試一次。';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '找不到可用的攝影機裝置，請確認裝置已連接。';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '攝影機目前被其他應用程式佔用，請關閉後再試。';
  }
  if (name === 'OverconstrainedError') {
    return '目前攝影機不支援請求的影像規格，請改用其他鏡頭。';
  }
  if (name === 'SecurityError') {
    return '安全性限制：請透過 HTTPS 或 localhost 開啟網站才能使用攝影機。';
  }
  return '無法啟動攝影機，請檢查權限與裝置狀態後再試。';
}

export function createHandTracker({
  videoEl,
  overlayCanvas,
  previewContainer,
  onStatusChange,
  onHands,
  getActiveHandIndex,
  getOverlayState,
} = {}) {
  const ctx = overlayCanvas ? overlayCanvas.getContext('2d') : null;

  let landmarker = null;
  let activeDelegate = null;
  let mediaStream = null;
  let isRunning = false;
  let sessionToken = 0;
  let rafId = null;
  let lastDetectMs = 0;
  let lastVideoTime = -1;
  let lastReportedHandCount = -1;
  let viewWidth = 240;
  let viewHeight = 180;

  const emitStatus = (state, message, extra = {}) => {
    if (typeof onStatusChange === 'function') {
      onStatusChange({ state, message, delegate: activeDelegate, ...extra });
    }
  };

  const syncOverlaySize = () => {
    if (!overlayCanvas || !previewContainer) return;
    const rect = previewContainer.getBoundingClientRect();
    viewWidth = Math.max(1, Math.round(rect.width));
    viewHeight = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    overlayCanvas.width = Math.round(viewWidth * dpr);
    overlayCanvas.height = Math.round(viewHeight * dpr);
    overlayCanvas.style.width = `${viewWidth}px`;
    overlayCanvas.style.height = `${viewHeight}px`;
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  const clearOverlay = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, viewWidth, viewHeight);
  };

  const resizeObserver =
    previewContainer && typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          syncOverlaySize();
          if (!isRunning) clearOverlay();
        })
      : null;
  if (resizeObserver && previewContainer) {
    resizeObserver.observe(previewContainer);
  }

  const drawHands = (landmarksList) => {
    if (!ctx || !videoEl) return;
    clearOverlay();
    if (!landmarksList || landmarksList.length === 0) return;

    const tf = computeCoverTransform(
      videoEl.videoWidth,
      videoEl.videoHeight,
      viewWidth,
      viewHeight
    );

    const overlayState =
      typeof getOverlayState === 'function' ? getOverlayState() || {} : {};
    const activeIdx =
      typeof overlayState.activeKnobHandIndex === 'number'
        ? overlayState.activeKnobHandIndex
        : typeof getActiveHandIndex === 'function'
          ? getActiveHandIndex()
          : -1;
    const pinchIdx =
      typeof overlayState.pinchHandIndex === 'number' ? overlayState.pinchHandIndex : -1;
    const palmIdx =
      typeof overlayState.palmHandIndex === 'number' ? overlayState.palmHandIndex : -1;
    const formationActive = Boolean(overlayState.formationGestureActive);

    // Glowing link line between both hands while performing a 2-hand formation gesture
    if (formationActive && landmarksList.length >= 2) {
      const p0 = projectLandmark(landmarksList[0][9] || landmarksList[0][0], tf, true);
      const p1 = projectLandmark(landmarksList[1][9] || landmarksList[1][0], tf, true);
      ctx.save();
      ctx.strokeStyle = 'rgba(155, 140, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    landmarksList.forEach((landmarks, handIdx) => {
      const projected = landmarks.map((lm) => projectLandmark(lm, tf, true));
      const isKnobHand = handIdx === activeIdx;
      const isPinchHand = handIdx === pinchIdx;
      const isPalmHand = handIdx === palmIdx;

      // Subtle glowing pinch target ring between thumb tip (4) & index tip (8)
      if (isPinchHand && projected[4] && projected[8]) {
        const mx = (projected[4].x + projected[8].x) / 2;
        const my = (projected[4].y + projected[8].y) / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(52, 168, 83, 0.95)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(mx, my, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(52, 168, 83, 0.25)';
        ctx.fill();
        ctx.restore();
      }

      // Soft breeze ring on palm center when controlling snow/wind
      if (isPalmHand && projected[0] && projected[9]) {
        const px = (projected[0].x + projected[9].x) / 2;
        const py = (projected[0].y + projected[9].y) / 2;
        ctx.save();
        ctx.strokeStyle = 'rgba(66, 133, 244, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(px, py, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Subtle glowing dial ring around the wrist when this hand is locked as the knob
      if (isKnobHand && projected[0] && projected[8]) {
        const w = projected[0];
        const t = projected[8];
        const dialR = Math.max(16, Math.min(28, Math.hypot(t.x - w.x, t.y - w.y) * 0.34));
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 188, 5, 0.92)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(w.x, w.y, dialR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Highlighted control vector from wrist to index tip
        ctx.strokeStyle = 'rgba(251, 188, 5, 0.65)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
        ctx.restore();
      }

      // Draw translucent crisp skeleton lines
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 2.4;
      HAND_CONNECTIONS.forEach(([a, b]) => {
        const pa = projected[a];
        const pb = projected[b];
        if (!pa || !pb) return;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();

        ctx.strokeStyle = `${getJointColor(b)}CC`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.lineWidth = 2.4;
      });

      // Draw four-color joints + glowing fingertip halos
      projected.forEach((pt, idx) => {
        const color = getJointColor(idx);
        const isTip = FINGERTIP_INDICES.has(idx);

        if (isTip) {
          const stamp = getFingertipGlowStamp(color);
          ctx.drawImage(stamp, pt.x - 16, pt.y - 16, 32, 32);
        }

        ctx.fillStyle = isTip ? '#ffffff' : color;
        ctx.strokeStyle = isTip ? color : 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isTip ? 4.8 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    });
  };

  const stopAllTracks = (stream) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore track stop errors
      }
    });
  };

  const ensureModelLoaded = async (token) => {
    if (landmarker) return true;

    let visionModule;
    try {
      visionModule = await import(MEDIAPIPE_BUNDLE_URL);
    } catch (err) {
      console.error('[Gesture Tree] MediaPipe bundle load failed:', err);
      throw new Error('MODEL_DOWNLOAD_FAILED');
    }
    if (token !== sessionToken) return false;

    const { FilesetResolver, HandLandmarker } = visionModule;
    let visionFileset;
    try {
      visionFileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
    } catch (err) {
      console.error('[Gesture Tree] MediaPipe WASM load failed:', err);
      throw new Error('MODEL_DOWNLOAD_FAILED');
    }
    if (token !== sessionToken) return false;

    // Try GPU first, fall back cleanly to CPU
    try {
      landmarker = await HandLandmarker.createFromOptions(visionFileset, {
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: MAX_HANDS,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });
      activeDelegate = 'GPU';
    } catch (gpuErr) {
      console.warn('[Gesture Tree] GPU delegate failed, trying CPU fallback:', gpuErr);
      if (token !== sessionToken) return false;
      try {
        landmarker = await HandLandmarker.createFromOptions(visionFileset, {
          baseOptions: {
            modelAssetPath: HAND_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: MAX_HANDS,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        activeDelegate = 'CPU';
      } catch (cpuErr) {
        console.error('[Gesture Tree] CPU delegate fallback failed:', cpuErr);
        throw new Error('MODEL_DOWNLOAD_FAILED');
      }
    }

    return token === sessionToken;
  };

  const detectionLoop = (token) => {
    if (!isRunning || token !== sessionToken) return;

    rafId = window.requestAnimationFrame(() => detectionLoop(token));

    if (document.hidden || !videoEl || !landmarker || videoEl.readyState < 2) {
      return;
    }

    const now = performance.now();
    if (now - lastDetectMs < DETECT_INTERVAL_MS) return;
    if (videoEl.currentTime === lastVideoTime) return;

    lastDetectMs = now;
    lastVideoTime = videoEl.currentTime;

    try {
      const results = landmarker.detectForVideo(videoEl, now);
      const hands = results && results.landmarks ? results.landmarks.slice(0, MAX_HANDS) : [];

      if (typeof onHands === 'function') {
        onHands(hands, results, now);
      }

      drawHands(hands);

      if (hands.length !== lastReportedHandCount) {
        lastReportedHandCount = hands.length;
        if (hands.length > 0) {
          emitStatus('detected', `偵測到 ${hands.length} 隻手`, { handCount: hands.length });
        } else {
          emitStatus('no_hand', '尚未看到手', { handCount: 0 });
        }
      }
    } catch (detectErr) {
      console.warn('[Gesture Tree] Hand detection frame skipped:', detectErr);
    }
  };

  async function start() {
    if (isRunning) return true;

    const myToken = ++sessionToken;
    lastVideoTime = -1;
    lastDetectMs = 0;
    lastReportedHandCount = -1;

    if (!isCameraOriginSecure()) {
      emitStatus(
        'error',
        '攝影機需要 HTTPS 或 localhost 才能啟用，請勿直接用 file:// 開啟。'
      );
      return false;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      emitStatus('error', '此瀏覽器不支援攝影機存取功能。');
      return false;
    }

    emitStatus('loading', '載入中：正在請求攝影機權限...');

    let acquiredStream = null;
    try {
      acquiredStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
    } catch (camErr) {
      if (myToken !== sessionToken) return false;
      emitStatus('error', formatCameraError(camErr));
      return false;
    }

    // If user closed while permission prompt was pending, stop leaked tracks right away
    if (myToken !== sessionToken) {
      stopAllTracks(acquiredStream);
      return false;
    }

    mediaStream = acquiredStream;
    videoEl.srcObject = mediaStream;
    try {
      await videoEl.play();
    } catch {
      // Autoplay fallback ignored; stream still plays on muted playsinline video
    }

    if (myToken !== sessionToken) {
      stopAllTracks(mediaStream);
      mediaStream = null;
      videoEl.srcObject = null;
      return false;
    }

    syncOverlaySize();
    emitStatus('loading', '載入中：正在下載手部辨識模型...');

    try {
      const ready = await ensureModelLoaded(myToken);
      if (!ready || myToken !== sessionToken) {
        return false;
      }
    } catch (modelErr) {
      if (myToken !== sessionToken) return false;
      stop();
      emitStatus(
        'error',
        modelErr.message === 'MODEL_DOWNLOAD_FAILED'
          ? '手部辨識模型下載失敗，請確認網路連線正常後再試。'
          : '手部辨識初始化失敗，請稍後再試。'
      );
      return false;
    }

    isRunning = true;
    emitStatus('no_hand', '尚未看到手', { handCount: 0 });
    detectionLoop(myToken);
    return true;
  }

  function stop() {
    sessionToken += 1;
    isRunning = false;
    lastVideoTime = -1;
    lastReportedHandCount = -1;

    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (mediaStream) {
      stopAllTracks(mediaStream);
      mediaStream = null;
    }

    if (videoEl) {
      try {
        videoEl.pause();
      } catch {
        // Ignore pause errors
      }
      videoEl.srcObject = null;
    }

    clearOverlay();
    emitStatus('idle', '尚未開啟', { handCount: 0 });
  }

  function dispose() {
    stop();
    if (resizeObserver) resizeObserver.disconnect();
    if (landmarker && typeof landmarker.close === 'function') {
      try {
        landmarker.close();
      } catch {
        // Ignore close errors
      }
      landmarker = null;
    }
  }

  return {
    start,
    stop,
    isActive: () => isRunning,
    getDelegate: () => activeDelegate,
    dispose,
  };
}
