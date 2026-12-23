import { initTopLights, initAmbientDecorations } from './ambient.js';
import {
  ORNAMENT_TYPES,
  CUSTOM_ORNAMENT_META,
  buildCustomImageAsset,
} from './ornaments.js';
import { createSceneActions } from './treeController.js';
import { generateChristmasCard } from './cardGenerator.js';
import { createHandTracker } from './handTracker.js';
import { DEFAULT_KNOB_MODE } from './wristKnob.js';
import { createGestureEngine } from './gestureEngine.js';
import { createSoundEffects } from './soundEffects.js';
import { createBlindBoxManager, generateGiftCardPng } from './blindBox.js';

const WISH_STORAGE_KEY = 'gestureTree.wish.v1';
const MAX_WISH_CHARS = 60;

const loadingEl = document.getElementById('sceneLoading');
const errorEl = document.getElementById('sceneError');
const errorDetailEl = document.getElementById('sceneErrorDetail');
const canvas = document.getElementById('treeCanvas');
const dockEl = document.getElementById('sceneDock');
const wishBarEl = document.getElementById('wishBar');
const ambientLayerEl = document.getElementById('ambientLayer');
const topLightsEl = document.querySelector('.top-lights');
const topLightBulbsEl = document.getElementById('topLightBulbs');

// Scene dock buttons
const btnSnow = document.getElementById('btnSnow');
const btnLights = document.getElementById('btnLights');
const btnLightMode = document.getElementById('btnLightMode');
const btnGather = document.getElementById('btnGather');
const btnGalaxy = document.getElementById('btnGalaxy');
const btnSolar = document.getElementById('btnSolar');
const btnAtom = document.getElementById('btnAtom');
const btnSixSeven = document.getElementById('btnSixSeven');
const btnAutoRotate = document.getElementById('btnAutoRotate');
const btnResetView = document.getElementById('btnResetView');
const paletteBtns = Array.from(document.querySelectorAll('[data-theme-btn]'));

// Ornament tray elements
const ornamentBtns = Array.from(document.querySelectorAll('[data-ornament]'));
const ornamentCountPill = document.getElementById('ornamentCountPill');
const ornamentStatusEl = document.getElementById('ornamentStatus');
const btnAutoHang = document.getElementById('btnAutoHang');
const btnOpenAutoDecor = document.getElementById('btnOpenAutoDecor');
const btnClearOrnaments = document.getElementById('btnClearOrnaments');

// Custom image upload elements
const customImageInput = document.getElementById('customImageInput');
const btnUploadImage = document.getElementById('btnUploadImage');
const customPreviewRow = document.getElementById('customPreviewRow');
const customThumbImg = document.getElementById('customThumbImg');
const btnToggleTopper = document.getElementById('btnToggleTopper');
const customModeHint = document.getElementById('customModeHint');

// Auto-decorate modal elements
const autoDecorModal = document.getElementById('autoDecorModal');
const btnCloseAutoDecor = document.getElementById('btnCloseAutoDecor');
const btnCancelAutoDecor = document.getElementById('btnCancelAutoDecor');
const btnRunAutoDecor = document.getElementById('btnRunAutoDecor');
const autoDecorChecks = document.getElementById('autoDecorChecks');
const autoDecorCustomCheckLabel = document.getElementById('autoDecorCustomCheckLabel');
const autoDecorCustomCheck = document.getElementById('autoDecorCustomCheck');
const autoDecorMaxSlider = document.getElementById('autoDecorMaxSlider');
const autoDecorRangeText = document.getElementById('autoDecorRangeText');
const autoDecorReplace = document.getElementById('autoDecorReplace');

// Wish elements
const wishForm = document.getElementById('wishForm');
const wishInput = document.getElementById('wishInput');
const wishCounter = document.getElementById('wishCounter');
const wishDisplay = document.getElementById('wishDisplay');
const wishDisplayText = document.getElementById('wishDisplayText');
const btnOpenCard = document.getElementById('btnOpenCard');

// Card preview modal elements
const cardModal = document.getElementById('cardModal');
const cardPreviewImg = document.getElementById('cardPreviewImg');
const btnDownloadCard = document.getElementById('btnDownloadCard');
const btnCloseCard = document.getElementById('btnCloseCard');
const btnCancelCard = document.getElementById('btnCancelCard');

// Hand tracker (camera preview) elements
const cameraPreviewContainer = document.getElementById('cameraPreviewContainer');
const cameraVideo = document.getElementById('cameraVideo');
const handOverlayCanvas = document.getElementById('handOverlayCanvas');
const cameraIdlePlaceholder = document.getElementById('cameraIdlePlaceholder');
const btnToggleGesture = document.getElementById('btnToggleGesture');
const handStatusBar = document.getElementById('handStatusBar');
const handStatusText = document.getElementById('handStatusText');
const handDelegatePill = document.getElementById('handDelegatePill');
const gestureTipBadge = document.getElementById('gestureTipBadge');
const gestureTipIcon = document.getElementById('gestureTipIcon');
const gestureTipText = document.getElementById('gestureTipText');
const pinchGhostEl = document.getElementById('pinchGhost');
const pinchGhostIconEl = document.getElementById('pinchGhostIcon');
const knobStatePill = document.getElementById('knobStatePill');
const knobModeBtns = Array.from(document.querySelectorAll('[data-knob-mode]'));

// Sound & Blind Box & Guide elements
const btnSound = document.getElementById('btnSound');
const btnOpenBlindBox = document.getElementById('btnOpenBlindBox');
const btnOpenGuide = document.getElementById('btnOpenGuide');
const guideModal = document.getElementById('guideModal');
const btnCloseGuide = document.getElementById('btnCloseGuide');
const btnGotItGuide = document.getElementById('btnGotItGuide');

const blindBoxModal = document.getElementById('blindBoxModal');
const blindBoxSub = document.getElementById('blindBoxSub');
const btnCloseBlindBox = document.getElementById('btnCloseBlindBox');
const blindBoxUnwrapView = document.getElementById('blindBoxUnwrapView');
const giftStage = document.getElementById('giftStage');
const giftBox = document.getElementById('giftBox');
const tapProgressDots = Array.from(document.querySelectorAll('#tapProgress .tap-dot'));
const blindBoxPrompt = document.getElementById('blindBoxPrompt');
const btnTapUnwrap = document.getElementById('btnTapUnwrap');
const blindBoxRevealView = document.getElementById('blindBoxRevealView');
const revealStatusPill = document.getElementById('revealStatusPill');
const revealCountText = document.getElementById('revealCountText');
const giftCardPreviewImg = document.getElementById('giftCardPreviewImg');
const blindBoxCollectionView = document.getElementById('blindBoxCollectionView');
const collectionSummary = document.getElementById('collectionSummary');
const collectionGrid = document.getElementById('collectionGrid');
const btnShowCollection = document.getElementById('btnShowCollection');
const btnBackToUnwrap = document.getElementById('btnBackToUnwrap');
const btnDownloadGiftCard = document.getElementById('btnDownloadGiftCard');

// Web Audio SFX (default OFF; unlocks only after user interaction)
const sfx = createSoundEffects();
function syncSoundBtn() {
  if (!btnSound) return;
  const on = sfx.isEnabled();
  btnSound.classList.toggle('is-active', on);
  btnSound.setAttribute('aria-pressed', String(on));
  btnSound.textContent = on ? '音效：開' : '音效：關';
}
if (btnSound) {
  syncSoundBtn();
  btnSound.addEventListener('click', () => {
    sfx.toggle();
    syncSoundBtn();
  });
}

// Unified conflict-free gesture engine (Pinch > Knob > Fist > Open Palm)
const gestureEngine = createGestureEngine(DEFAULT_KNOB_MODE);
let activeActionsRef = null;
let lastUIStateKey = '';

const ORNAMENT_ICONS = {
  bauble: '🔴',
  star: '⭐',
  bell: '🔔',
  candyCane: '🍬',
  gingerbread: '🍪',
  stocking: '🧦',
  custom: '🖼️',
};

function syncGestureUI(mode, label, knobState) {
  const key = `${mode}|${label}|${knobState}`;
  if (key === lastUIStateKey) return;
  lastUIStateKey = key;

  if (knobStatePill) {
    const pillAttr =
      mode === 'formation'
        ? 'formation'
        : knobState === 'locked'
          ? 'locked'
          : knobState === 'coasting'
            ? 'coasting'
            : 'idle';
    knobStatePill.setAttribute('data-knob', pillAttr);
    if (mode === 'formation') knobStatePill.textContent = '切換模型';
    else if (mode === 'pinch') knobStatePill.textContent = '捏合掛飾';
    else if (knobState === 'locked') knobStatePill.textContent = '旋鈕鎖定';
    else if (mode === 'fist') knobStatePill.textContent = '握拳切燈';
    else if (mode === 'palm') knobStatePill.textContent = '張掌風雪';
    else if (knobState === 'coasting') knobStatePill.textContent = '減速滑行';
    else knobStatePill.textContent = '待機';
  }

  if (gestureTipBadge && gestureTipIcon && gestureTipText) {
    gestureTipBadge.setAttribute('data-mode', mode || 'idle');
    if (mode === 'formation') {
      gestureTipIcon.textContent = '✨';
      gestureTipText.textContent = label || '雙手切換模型中…';
    } else if (mode === 'pinch') {
      gestureTipIcon.textContent = '🤏';
      gestureTipText.textContent = label || '捏合掛飾中 · 放開即吸附';
    } else if (mode === 'knob') {
      gestureTipIcon.textContent = '☝️';
      gestureTipText.textContent = label || '食指旋鈕 · 轉動手腕';
    } else if (mode === 'fist') {
      gestureTipIcon.textContent = '✊';
      gestureTipText.textContent = label || '握拳切換燈光';
    } else if (mode === 'palm') {
      gestureTipIcon.textContent = '🖐️';
      gestureTipText.textContent = label || '張掌風雪 · 上下調雪／左右吹風';
    } else {
      gestureTipIcon.textContent = '☝️';
      gestureTipText.textContent = '食指豎起，輕轉手腕';
    }
  }
}

function updatePinchGhostUI(active, normX, normY) {
  if (!pinchGhostEl) return;
  if (!active || !activeActionsRef) {
    pinchGhostEl.classList.add('is-hidden');
    return;
  }
  const sel = activeActionsRef.getState().selectedOrnament;
  if (pinchGhostIconEl) {
    pinchGhostIconEl.textContent = ORNAMENT_ICONS[sel] || '🎄';
  }
  pinchGhostEl.style.left = `${Math.max(4, Math.min(96, normX * 100))}%`;
  pinchGhostEl.style.top = `${Math.max(6, Math.min(94, normY * 100))}%`;
  pinchGhostEl.classList.remove('is-hidden');
}

knobModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const modeId = btn.getAttribute('data-knob-mode');
    if (!modeId) return;
    gestureEngine.setKnobMode(modeId);
    knobModeBtns.forEach((b) => {
      const active = b.getAttribute('data-knob-mode') === modeId;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  });
});

// Wire local-only MediaPipe Hand Landmarker -> unified conflict-free gesture engine
let cameraRequested = false;

const handTracker = createHandTracker({
  videoEl: cameraVideo,
  overlayCanvas: handOverlayCanvas,
  previewContainer: cameraPreviewContainer,
  getOverlayState() {
    return gestureEngine.getOverlayState();
  },
  onStatusChange({ state, message, delegate }) {
    if (handStatusBar) handStatusBar.setAttribute('data-state', state);
    if (handStatusText) handStatusText.textContent = message;
    if (handDelegatePill) {
      handDelegatePill.textContent = delegate ? `本機 · ${delegate}` : '本機';
    }

    const showVideo = state === 'no_hand' || state === 'detected';
    if (cameraVideo) cameraVideo.classList.toggle('is-hidden', !showVideo);
    if (cameraIdlePlaceholder) cameraIdlePlaceholder.classList.toggle('is-hidden', showVideo);

    if (state === 'error' || state === 'idle') {
      cameraRequested = false;
      gestureEngine.reset();
      syncGestureUI('idle', '待機中', 'idle');
      updatePinchGhostUI(false, 0.5, 0.5);
      if (activeActionsRef) {
        activeActionsRef.setGestureControlActive(false);
        activeActionsRef.setPinchPreview(false);
        activeActionsRef.setWindState(0, 0);
      }
    }

    if (btnToggleGesture) {
      const activeUI = cameraRequested || showVideo || state === 'loading';
      btnToggleGesture.classList.toggle('is-active', activeUI);
      btnToggleGesture.setAttribute('aria-pressed', String(activeUI));
      btnToggleGesture.textContent = activeUI ? '關閉手勢魔法' : '開啟手勢魔法';
    }
  },
  onHands(hands, _results, nowMs) {
    if (!activeActionsRef) return;
    const res = gestureEngine.update(hands, nowMs);
    syncGestureUI(res.mode, res.label, res.knobState);

    // 0. Two-hand formation switch (gather / galaxy / solar / atom)
    if (res.formationChange) {
      activeActionsRef.setFormation(res.formationChange);
      sfx.playLight();
    }

    // 1. Pinch-to-hang ornament preview & single drop on release
    if (res.pinch.active) {
      updatePinchGhostUI(true, res.pinch.x, res.pinch.y);
      activeActionsRef.setPinchPreview(true, res.pinch.x, res.pinch.y);
    } else {
      updatePinchGhostUI(false, res.pinch.x, res.pinch.y);
      activeActionsRef.setPinchPreview(false);
      if (res.pinch.justReleased) {
        const prevCount = activeActionsRef.getState().ornamentCount;
        const hangState = activeActionsRef.hangOrnamentFromNormalized(
          res.pinch.releaseX,
          res.pinch.releaseY
        );
        if (hangState && hangState.ornamentCount > prevCount) {
          sfx.playOrnament();
        }
      }
    }

    // 2. Open-palm snow intensity & wind direction (smoothly decays to 0)
    activeActionsRef.setWindState(res.wind.snowBoost, res.wind.windX);

    // 3. Fist one-shot light toggle
    if (res.triggerLight) {
      activeActionsRef.cycleLightLevel();
      sfx.playLight();
    }

    // 4. Wrist-knob continuous rotation (paused while pinching or user dragging)
    const gestureBusy =
      res.pinch.active || res.knobState === 'locked' || res.knobState === 'coasting';
    activeActionsRef.setGestureControlActive(gestureBusy);

    if (
      !res.pinch.active &&
      Math.abs(res.rotationDelta) > 0 &&
      !activeActionsRef.isUserDragging()
    ) {
      activeActionsRef.applyGestureRotation(res.rotationDelta);
    }
  },
});

if (btnToggleGesture) {
  btnToggleGesture.addEventListener('click', () => {
    if (cameraRequested || handTracker.isActive()) {
      cameraRequested = false;
      handTracker.stop();
    } else {
      cameraRequested = true;
      handTracker.start();
    }
  });
}

window.addEventListener('beforeunload', () => {
  handTracker.dispose();
  sfx.dispose();
});

// Prevent pointer/touch events on control bars from affecting the 3D canvas
[dockEl, wishBarEl].forEach((bar) => {
  if (!bar) return;
  ['pointerdown', 'mousedown', 'touchstart', 'wheel'].forEach((evtName) => {
    bar.addEventListener(evtName, (evt) => evt.stopPropagation(), { passive: true });
  });
});

// Initialize ambient decorations
initTopLights(topLightBulbsEl);
initAmbientDecorations(ambientLayerEl);

let lightsResizeTimer = null;
window.addEventListener('resize', () => {
  if (lightsResizeTimer) window.clearTimeout(lightsResizeTimer);
  lightsResizeTimer = window.setTimeout(() => initTopLights(topLightBulbsEl), 180);
});

// =========================================
// Safe Wish Text Helpers (CJK + Emoji)
// =========================================
function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const seg = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function clampWishText(raw) {
  const cleaned = String(raw || '').replace(/[\r\n]+/g, ' ');
  const graphemes = splitGraphemes(cleaned);
  return {
    text: graphemes.slice(0, MAX_WISH_CHARS).join(''),
    count: Math.min(graphemes.length, MAX_WISH_CHARS),
  };
}

function loadSavedWish() {
  try {
    return clampWishText(window.localStorage.getItem(WISH_STORAGE_KEY) || '').text.trim();
  } catch {
    return '';
  }
}

function persistWish(text) {
  try {
    if (text) {
      window.localStorage.setItem(WISH_STORAGE_KEY, text);
    } else {
      window.localStorage.removeItem(WISH_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/privacy mode errors gracefully
  }
}

let savedWish = loadSavedWish();

function renderWishUI(text) {
  const trimmed = String(text || '').trim();
  if (wishDisplay && wishDisplayText) {
    // Always use textContent so input is NEVER parsed as HTML
    wishDisplayText.textContent = trimmed;
    wishDisplay.classList.toggle('is-hidden', !trimmed);
  }
}

function syncWishCounter() {
  if (!wishInput || !wishCounter) return;
  const clamped = clampWishText(wishInput.value);
  if (wishInput.value !== clamped.text) {
    wishInput.value = clamped.text;
  }
  wishCounter.textContent = `${clamped.count} / ${MAX_WISH_CHARS}`;
}

if (wishInput) {
  if (savedWish) {
    wishInput.value = savedWish;
  }
  syncWishCounter();
  renderWishUI(savedWish);

  wishInput.addEventListener('input', syncWishCounter);
  wishInput.addEventListener('compositionend', syncWishCounter);
}

if (wishForm) {
  wishForm.addEventListener('submit', (evt) => {
    evt.preventDefault();
    if (!wishInput) return;
    syncWishCounter();
    savedWish = clampWishText(wishInput.value).text.trim();
    wishInput.value = savedWish;
    syncWishCounter();
    persistWish(savedWish);
    renderWishUI(savedWish);
  });
}

// =========================================
// Helpers
// =========================================
function getOrnamentLabel(typeId) {
  if (typeId === CUSTOM_ORNAMENT_META.id) return CUSTOM_ORNAMENT_META.label;
  const match = ORNAMENT_TYPES.find((o) => o.id === typeId);
  return match ? match.label : '飾品';
}

function showSceneError(message) {
  if (loadingEl) loadingEl.classList.add('is-hidden');
  if (errorDetailEl && message) errorDetailEl.textContent = message;
  if (errorEl) errorEl.classList.remove('is-hidden');
}

function checkWebGLSupport() {
  try {
    const testCanvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

function applyThemeToDOM(themeId) {
  document.documentElement.setAttribute('data-theme', themeId);
  document.body.setAttribute('data-theme', themeId);
  paletteBtns.forEach((btn) => {
    const active = btn.getAttribute('data-theme-btn') === themeId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function syncUIState(state, extra = {}) {
  // Snow button
  if (btnSnow) {
    btnSnow.classList.toggle('is-active', state.snowEnabled);
    btnSnow.setAttribute('aria-pressed', String(state.snowEnabled));
    const label = btnSnow.querySelector('.btn-label');
    if (label) label.textContent = state.snowEnabled ? '下雪：開' : '下雪：關';
  }
  if (ambientLayerEl) {
    ambientLayerEl.classList.toggle('is-paused-snow', !state.snowEnabled);
  }

  // Light brightness button
  if (btnLights) {
    btnLights.classList.toggle('is-active', state.lightLevel.active);
    btnLights.setAttribute('aria-pressed', String(state.lightLevel.active));
    const label = btnLights.querySelector('.btn-label');
    if (label) label.textContent = `點燈：${state.lightLevel.label}`;
  }
  if (topLightsEl) {
    topLightsEl.setAttribute('data-brightness', state.lightLevel.id);
  }

  // Light pattern button
  if (btnLightMode) {
    btnLightMode.textContent = `燈串：${state.lightMode.label}`;
  }

  // Formation buttons (聚攏 / 星河 / 太陽系 / 原子 / 67)
  const formMap = [
    [btnGather, 'gather'],
    [btnGalaxy, 'galaxy'],
    [btnSolar, 'solar'],
    [btnAtom, 'atom'],
    [btnSixSeven, 'sixSeven'],
  ];
  formMap.forEach(([btn, key]) => {
    if (!btn) return;
    const active = state.formation === key;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  // Auto-rotate button
  if (btnAutoRotate) {
    btnAutoRotate.classList.toggle('is-active', state.autoRotate);
    btnAutoRotate.setAttribute('aria-pressed', String(state.autoRotate));
  }

  // Ornament tray state
  ornamentBtns.forEach((btn) => {
    const active = btn.getAttribute('data-ornament') === state.selectedOrnament;
    btn.classList.toggle('is-selected', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (ornamentCountPill) {
    ornamentCountPill.textContent = `${state.ornamentCount} / ${state.maxOrnaments}`;
  }

  if (btnToggleTopper) {
    const topperOn = Boolean(state.customTopperActive);
    btnToggleTopper.classList.toggle('is-active', topperOn);
    btnToggleTopper.setAttribute('aria-pressed', String(topperOn));
    btnToggleTopper.textContent = topperOn ? '恢復星星' : '放頂端';
  }

  if (autoDecorCustomCheckLabel) {
    autoDecorCustomCheckLabel.classList.toggle('is-hidden', !state.hasCustomAsset);
  }

  if (ornamentStatusEl) {
    if (extra.autoDecorateResult) {
      const r = extra.autoDecorateResult;
      if (r.ok) {
        ornamentStatusEl.textContent = `已自動隨機裝飾 ${r.added} 個飾品（目前 ${state.ornamentCount}/${state.maxOrnaments}）`;
      } else if (r.reason === 'no_types') {
        ornamentStatusEl.textContent = '請至少勾選一種裝飾品';
      } else if (r.reason === 'full') {
        ornamentStatusEl.textContent = `已達上限 ${state.maxOrnaments} 個飾品，可勾選先清除再裝飾。`;
      }
    } else if (extra.topperUpdated === 'custom') {
      ornamentStatusEl.textContent = '已將自訂圖片放到頂端星星位置 ✨';
    } else if (extra.topperUpdated === 'star') {
      ornamentStatusEl.textContent = '已恢復頂端發光星星 ⭐';
    } else if (extra.customImageUpdated) {
      ornamentStatusEl.textContent = '已轉換自訂圖片！可點樹上掛上或按「放頂端」。';
    } else if (extra.ornamentResult && !extra.ornamentResult.ok && extra.ornamentResult.reason === 'full') {
      ornamentStatusEl.textContent = `已達上限 ${state.maxOrnaments} 個飾品，可先清除後再掛。`;
    } else if (typeof extra.removedOrnaments === 'number') {
      ornamentStatusEl.textContent =
        extra.removedOrnaments > 0
          ? `已清除 ${extra.removedOrnaments} 個裝飾`
          : '目前樹上還沒有自訂裝飾';
    } else if (extra.ornamentResult && extra.ornamentResult.ok) {
      ornamentStatusEl.textContent = `已掛上：${getOrnamentLabel(extra.ornamentResult.type)}（${state.ornamentCount}/${state.maxOrnaments}）`;
    } else {
      ornamentStatusEl.textContent = `已選取：${getOrnamentLabel(state.selectedOrnament)} · 點樹上即可掛上`;
    }
  }

  // Palette buttons + CSS theme
  applyThemeToDOM(state.palette);
}

// =========================================
// Card Modal Helpers
// =========================================
function closeCardModal() {
  if (cardModal) cardModal.classList.add('is-hidden');
}

function closeAutoDecorModal() {
  if (autoDecorModal) autoDecorModal.classList.add('is-hidden');
}

function closeGuideModal() {
  if (guideModal) guideModal.classList.add('is-hidden');
}

function closeBlindBoxModal() {
  if (blindBoxModal) blindBoxModal.classList.add('is-hidden');
}

// =========================================
// Christmas Surprise Blind Box (3-Tap Unwrap + Collection)
// =========================================
const blindBox = createBlindBoxManager();
let unwrapTaps = 0;
let isUnwrapAnimating = false;
let unwrapRevealTimer = null;

function syncBlindBoxHeader() {
  const count = blindBox.getCollectedCount();
  const total = blindBox.getTotalCount();
  if (blindBoxSub) {
    blindBoxSub.textContent = blindBox.isComplete()
      ? `🎉 已集滿全部 ${total} 款！可繼續抽卡重溫祝福`
      : `點三下拆開禮物 · 已收集 ${count} / ${total}`;
  }
}

function showBlindBoxView(view) {
  if (blindBoxUnwrapView) blindBoxUnwrapView.classList.toggle('is-hidden', view !== 'unwrap');
  if (blindBoxRevealView) blindBoxRevealView.classList.toggle('is-hidden', view !== 'reveal');
  if (blindBoxCollectionView) blindBoxCollectionView.classList.toggle('is-hidden', view !== 'collection');

  if (btnShowCollection) btnShowCollection.classList.toggle('is-hidden', view === 'collection');
  if (btnBackToUnwrap) btnBackToUnwrap.classList.toggle('is-hidden', view === 'unwrap');
  if (btnDownloadGiftCard) btnDownloadGiftCard.classList.toggle('is-hidden', view !== 'reveal');
}

function resetUnwrapStage() {
  if (unwrapRevealTimer) {
    window.clearTimeout(unwrapRevealTimer);
    unwrapRevealTimer = null;
  }
  unwrapTaps = 0;
  isUnwrapAnimating = false;
  if (giftBox) {
    giftBox.classList.remove('is-shake-1', 'is-shake-2', 'is-opening');
  }
  if (giftStage) {
    giftStage.classList.remove('is-bursting');
  }
  tapProgressDots.forEach((d) => d.classList.remove('is-filled'));
  if (blindBoxPrompt) blindBoxPrompt.textContent = '準備好了嗎？點三下拆開你的工程師聖誕驚喜！';
  if (btnTapUnwrap) {
    btnTapUnwrap.disabled = false;
    btnTapUnwrap.textContent = '點我拆禮物（0 / 3）';
  }
  syncBlindBoxHeader();
  showBlindBoxView('unwrap');
}

function showGiftCardReveal(gift, isNew) {
  const count = blindBox.getCollectedCount();
  const total = blindBox.getTotalCount();
  const card = generateGiftCardPng(gift, { isNew, collectedCount: count, totalCount: total });

  if (giftCardPreviewImg) giftCardPreviewImg.src = card.dataUrl;
  if (btnDownloadGiftCard) {
    btnDownloadGiftCard.href = card.dataUrl;
    btnDownloadGiftCard.download = `gesture-tree-gift-${gift.number}-${gift.id}.png`;
  }
  if (revealStatusPill) {
    revealStatusPill.textContent = isNew ? 'NEW！獲得新禮物' : '已收藏禮物';
    revealStatusPill.classList.toggle('is-repeat', !isNew);
  }
  if (revealCountText) {
    revealCountText.textContent = blindBox.isComplete()
      ? `🎉 集滿 ${count} / ${total}`
      : `收集 ${count} / ${total}`;
  }
  syncBlindBoxHeader();
  showBlindBoxView('reveal');
}

function renderCollectionGrid() {
  if (!collectionGrid) return;
  const count = blindBox.getCollectedCount();
  const total = blindBox.getTotalCount();
  if (collectionSummary) {
    collectionSummary.textContent = blindBox.isComplete()
      ? `🎉 恭喜集滿 ${count} / ${total} 款！點擊禮物可下載收藏卡`
      : `已收集 ${count} / ${total} · 集滿前優先抽到未收集款式`;
  }
  collectionGrid.innerHTML = '';
  blindBox.getAllGifts().forEach((gift) => {
    const owned = blindBox.hasGift(gift.id);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `collection-item${owned ? '' : ' is-locked'}`;
    btn.disabled = !owned;

    const emoji = document.createElement('span');
    emoji.className = 'collection-emoji';
    emoji.textContent = owned ? gift.emoji : '🔒';

    const meta = document.createElement('span');
    meta.className = 'collection-meta';

    const title = document.createElement('span');
    title.className = 'collection-name';
    title.textContent = owned ? gift.name : `神祕禮物 #${gift.number}`;

    const sub = document.createElement('span');
    sub.className = 'collection-sub';
    sub.textContent = owned ? '點我檢視／下載' : '尚未收集';

    meta.appendChild(title);
    meta.appendChild(sub);
    btn.appendChild(emoji);
    btn.appendChild(meta);

    if (owned) {
      btn.addEventListener('click', () => {
        showGiftCardReveal(gift, false);
      });
    }
    collectionGrid.appendChild(btn);
  });
}

function handleBlindBoxTap() {
  if (isUnwrapAnimating || unwrapTaps >= 3) return;
  unwrapTaps += 1;
  sfx.unlock();

  tapProgressDots.forEach((dot, idx) => {
    dot.classList.toggle('is-filled', idx < unwrapTaps);
  });

  if (unwrapTaps === 1) {
    sfx.playGiftShake(1);
    if (giftBox) {
      giftBox.classList.remove('is-shake-1', 'is-shake-2');
      void giftBox.offsetWidth;
      giftBox.classList.add('is-shake-1');
    }
    if (blindBoxPrompt) blindBoxPrompt.textContent = '好像聽到裡面有叮叮噹的聲音…再點兩下！';
    if (btnTapUnwrap) btnTapUnwrap.textContent = '再點一下（1 / 3）';
  } else if (unwrapTaps === 2) {
    sfx.playGiftShake(2);
    if (giftBox) {
      giftBox.classList.remove('is-shake-1', 'is-shake-2');
      void giftBox.offsetWidth;
      giftBox.classList.add('is-shake-2');
    }
    if (blindBoxPrompt) blindBoxPrompt.textContent = '緞帶鬆開囉！最後一下就揭曉！';
    if (btnTapUnwrap) btnTapUnwrap.textContent = '最後一下！（2 / 3）';
  } else {
    isUnwrapAnimating = true;
    sfx.playGiftOpen();
    if (btnTapUnwrap) {
      btnTapUnwrap.disabled = true;
      btnTapUnwrap.textContent = '拆開中…';
    }
    if (blindBoxPrompt) blindBoxPrompt.textContent = '🎉 揭曉你的聖誕驚喜！';
    if (giftBox) {
      giftBox.classList.remove('is-shake-1', 'is-shake-2');
      giftBox.classList.add('is-opening');
    }
    if (giftStage) giftStage.classList.add('is-bursting');

    const drawn = blindBox.draw();
    unwrapRevealTimer = window.setTimeout(() => {
      isUnwrapAnimating = false;
      showGiftCardReveal(drawn.gift, drawn.isNew);
    }, 380);
  }
}

if (btnOpenBlindBox && blindBoxModal) {
  btnOpenBlindBox.addEventListener('click', () => {
    resetUnwrapStage();
    blindBoxModal.classList.remove('is-hidden');
  });
}
if (btnTapUnwrap) btnTapUnwrap.addEventListener('click', handleBlindBoxTap);
if (giftStage) {
  giftStage.addEventListener('click', handleBlindBoxTap);
  giftStage.addEventListener('keydown', (evt) => {
    if (evt.key === 'Enter' || evt.key === ' ') {
      evt.preventDefault();
      handleBlindBoxTap();
    }
  });
}
if (btnShowCollection) {
  btnShowCollection.addEventListener('click', () => {
    renderCollectionGrid();
    showBlindBoxView('collection');
  });
}
if (btnBackToUnwrap) btnBackToUnwrap.addEventListener('click', resetUnwrapStage);
if (btnCloseBlindBox) btnCloseBlindBox.addEventListener('click', closeBlindBoxModal);
if (blindBoxModal) {
  blindBoxModal.addEventListener('click', (evt) => {
    if (evt.target === blindBoxModal) closeBlindBoxModal();
  });
}

if (btnOpenGuide && guideModal) {
  btnOpenGuide.addEventListener('click', () => guideModal.classList.remove('is-hidden'));
}
if (btnCloseGuide) btnCloseGuide.addEventListener('click', closeGuideModal);
if (btnGotItGuide) btnGotItGuide.addEventListener('click', closeGuideModal);
if (guideModal) {
  guideModal.addEventListener('click', (evt) => {
    if (evt.target === guideModal) closeGuideModal();
  });
}

function syncAutoDecorRangeText() {
  if (!autoDecorMaxSlider || !autoDecorRangeText) return;
  const maxVal = Number(autoDecorMaxSlider.value) || 16;
  const minVal = Math.max(4, Math.min(maxVal - 2, Math.floor(maxVal * 0.45)));
  autoDecorRangeText.textContent = `隨機 ${minVal} ～ ${maxVal} 個（上限 24）`;
}

if (autoDecorMaxSlider) {
  autoDecorMaxSlider.addEventListener('input', syncAutoDecorRangeText);
  syncAutoDecorRangeText();
}

if (btnCloseAutoDecor) btnCloseAutoDecor.addEventListener('click', closeAutoDecorModal);
if (btnCancelAutoDecor) btnCancelAutoDecor.addEventListener('click', closeAutoDecorModal);
if (autoDecorModal) {
  autoDecorModal.addEventListener('click', (evt) => {
    if (evt.target === autoDecorModal) closeAutoDecorModal();
  });
}

if (btnCloseCard) btnCloseCard.addEventListener('click', closeCardModal);
if (btnCancelCard) btnCancelCard.addEventListener('click', closeCardModal);
if (cardModal) {
  cardModal.addEventListener('click', (evt) => {
    if (evt.target === cardModal) closeCardModal();
  });
}
window.addEventListener('keydown', (evt) => {
  if (evt.key === 'Escape') {
    if (cardModal && !cardModal.classList.contains('is-hidden')) closeCardModal();
    if (autoDecorModal && !autoDecorModal.classList.contains('is-hidden')) closeAutoDecorModal();
    if (blindBoxModal && !blindBoxModal.classList.contains('is-hidden')) closeBlindBoxModal();
    if (guideModal && !guideModal.classList.contains('is-hidden')) closeGuideModal();
  }
});

// =========================================
// Bootstrap 3D Scene & Reusable Actions
// =========================================
async function bootstrap() {
  if (!canvas || !checkWebGLSupport()) {
    showSceneError('你的瀏覽器或裝置目前未啟用 WebGL，無法顯示 3D 聖誕樹。');
    return;
  }

  try {
    const { createTreeScene } = await import('./treeScene.js');

    let actions = null;

    const treeApp = createTreeScene(canvas, {
      onReady() {
        if (loadingEl) loadingEl.classList.add('is-hidden');
      },
      onOrnamentChange(result) {
        if (result && result.ok) {
          sfx.playOrnament();
        }
        if (actions) {
          syncUIState(actions.getState(), { ornamentResult: result });
        }
      },
      onFrame(deltaSeconds) {
        if (!actions) return;
        const coastDelta = gestureEngine.tickCoast(deltaSeconds);
        const overlay = gestureEngine.getOverlayState();
        if (Math.abs(coastDelta) > 0) {
          actions.applyGestureRotation(coastDelta);
        } else if (overlay.mode === 'idle') {
          actions.setGestureControlActive(false);
        }
      },
    });

    // Organize Rotate / Ornament / Snow / Lights as reusable gesture-ready actions
    actions = createSceneActions(treeApp, {
      onStateChange: syncUIState,
    });
    activeActionsRef = actions;
    window.gestureTreeActions = actions;

    // Initial UI sync
    syncUIState(actions.getState());

    // Scene dock controls
    if (btnSnow) btnSnow.addEventListener('click', () => actions.toggleSnow());
    if (btnLights) {
      btnLights.addEventListener('click', () => {
        actions.cycleLightLevel();
        sfx.playLight();
      });
    }
    if (btnLightMode) {
      btnLightMode.addEventListener('click', () => {
        actions.cycleLightMode();
        sfx.playLight();
      });
    }
    if (btnGather) btnGather.addEventListener('click', () => actions.setFormation('gather'));
    if (btnGalaxy) btnGalaxy.addEventListener('click', () => actions.setFormation('galaxy'));
    if (btnSolar) btnSolar.addEventListener('click', () => actions.setFormation('solar'));
    if (btnAtom) btnAtom.addEventListener('click', () => actions.setFormation('atom'));
    if (btnSixSeven) btnSixSeven.addEventListener('click', () => actions.setFormation('sixSeven'));
    if (btnAutoRotate) btnAutoRotate.addEventListener('click', () => actions.toggleAutoRotate());
    if (btnResetView) btnResetView.addEventListener('click', () => actions.resetAll());

    paletteBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const themeId = btn.getAttribute('data-theme-btn');
        if (themeId) actions.setPalette(themeId);
      });
    });

    // Ornament tray controls
    ornamentBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const typeId = btn.getAttribute('data-ornament');
        if (typeId) actions.selectOrnament(typeId);
      });
    });
    if (btnAutoHang) {
      btnAutoHang.addEventListener('click', () => {
        const prev = actions.getState().ornamentCount;
        const next = actions.hangOrnamentAuto();
        if (next && next.ornamentCount > prev) sfx.playOrnament();
      });
    }
    if (btnClearOrnaments) {
      btnClearOrnaments.addEventListener('click', () => actions.clearOrnaments());
    }

    // Auto-decorate picker modal controls
    if (btnOpenAutoDecor && autoDecorModal) {
      btnOpenAutoDecor.addEventListener('click', () => {
        syncAutoDecorRangeText();
        autoDecorModal.classList.remove('is-hidden');
      });
    }
    if (btnRunAutoDecor) {
      btnRunAutoDecor.addEventListener('click', () => {
        const checked = autoDecorChecks
          ? Array.from(autoDecorChecks.querySelectorAll('input[type="checkbox"]:checked'))
              .filter((inp) => !inp.closest('.is-hidden'))
              .map((inp) => inp.value)
          : ORNAMENT_TYPES.map((o) => o.id);

        if (checked.length === 0) {
          if (ornamentStatusEl) ornamentStatusEl.textContent = '請至少勾選一種裝飾品';
          return;
        }
        const maxVal = autoDecorMaxSlider ? Number(autoDecorMaxSlider.value) || 16 : 16;
        const minVal = Math.max(4, Math.min(maxVal - 2, Math.floor(maxVal * 0.45)));
        const replace = autoDecorReplace ? autoDecorReplace.checked : true;

        actions.autoDecorate({
          types: checked,
          replace,
          minCount: minVal,
          maxCount: maxVal,
        });
        closeAutoDecorModal();
      });
    }

    // Local custom image upload -> 3D ornament or topper
    if (btnUploadImage && customImageInput) {
      btnUploadImage.addEventListener('click', () => {
        customImageInput.value = '';
        customImageInput.click();
      });
      customImageInput.addEventListener('change', async () => {
        const file = customImageInput.files && customImageInput.files[0];
        if (!file) return;
        btnUploadImage.disabled = true;
        if (customModeHint) customModeHint.textContent = '正在本機轉換為 3D 模型...';
        try {
          const asset = await buildCustomImageAsset(file);
          actions.setCustomImage(asset);
          if (customThumbImg) customThumbImg.src = asset.dataUrl;
          if (customPreviewRow) customPreviewRow.classList.remove('is-hidden');
          if (autoDecorCustomCheck) autoDecorCustomCheck.checked = true;
          if (customModeHint) {
            customModeHint.textContent = asset.hasAlpha
              ? '偵測到透明背景：已轉為立體去背吊飾'
              : '已轉為雙面金色圓框吊飾';
          }
        } catch (err) {
          if (customModeHint) customModeHint.textContent = err.message || '圖片載入失敗';
        } finally {
          btnUploadImage.disabled = false;
        }
      });
    }
    if (btnToggleTopper) {
      btnToggleTopper.addEventListener('click', () => {
        const state = actions.getState();
        if (!state.hasCustomAsset) return;
        if (state.customTopperActive) {
          actions.resetTopper();
        } else {
          actions.setCustomTopper();
        }
      });
    }

    // Save Christmas Card (1200 x 1500 portrait PNG)
    if (btnOpenCard) {
      btnOpenCard.addEventListener('click', async () => {
        btnOpenCard.disabled = true;
        const originalText = btnOpenCard.textContent;
        btnOpenCard.textContent = '製作卡片中...';
        try {
          const state = actions.getState();
          const liveCanvas = actions.renderSnapshotNow();
          const card = await generateChristmasCard({
            treeCanvas: liveCanvas,
            themeId: state.palette,
            wishText: savedWish || (wishInput ? wishInput.value.trim() : ''),
            ornamentCount: state.ornamentCount,
          });
          if (cardPreviewImg) cardPreviewImg.src = card.dataUrl;
          if (btnDownloadCard) {
            btnDownloadCard.href = card.dataUrl;
            btnDownloadCard.download = `gesture-tree-${state.palette}.png`;
          }
          if (cardModal) cardModal.classList.remove('is-hidden');
        } catch (cardErr) {
          console.error('[Gesture Tree] Card export failed:', cardErr);
          if (ornamentStatusEl) {
            ornamentStatusEl.textContent = '產生聖誕卡失敗，請稍後再試。';
          }
        } finally {
          btnOpenCard.disabled = false;
          btnOpenCard.textContent = originalText;
        }
      });
    }

    window.addEventListener('beforeunload', () => {
      treeApp.dispose();
    });
  } catch (err) {
    console.error('[Gesture Tree] 3D scene initialization failed:', err);
    showSceneError(
      '載入 3D 模組失敗。請確認網路連線正常，並透過本機伺服器（而非直接開啟檔案）瀏覽網站。'
    );
  }
}

bootstrap();
