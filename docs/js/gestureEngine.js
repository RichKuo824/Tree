/**
 * Unified conflict-free gesture engine for Gesture Tree.
 *
 * Pure JS (zero DOM / Three.js dependency) — combines 4 mutually exclusive gestures
 * using palm-scale-relative thresholds (zero fixed pixel assumptions):
 *
 * Priority Order:
 * 1. 捏合掛飾 (Pinch)  — thumb+index close while >=2 other fingers stay open (blocks fist/knob/wind)
 * 2. 食指旋鈕 (Knob)   — index extended, middle/ring/pinky curled (blocks fist/pinch/wind)
 * 3. 握拳切燈 (Fist)   — all 4 fingers curled, armed ONLY after non-fist frame, cooldown + reopen
 * 4. 張掌風雪 (Palm)   — all 4 fingers extended, height -> snowBoost, horiz velocity -> windX
 */

import {
  createWristKnobController,
  DEFAULT_KNOB_MODE,
  isIndexKnobPose,
} from './wristKnob.js';

const FIST_COOLDOWN_MS = 800;
const LABEL_MIN_HOLD_MS = 240;
const TRACKING_GAP_RESET_MS = 280;
const HAND_MATCH_MAX_DIST = 0.24;

// Two-hand formation gesture tuning constants
const FORMATION_COOLDOWN_MS = 1300;
const FLIP_MIN_INTERVAL_MS = 180;
const FLIP_TIMEOUT_MS = 2800;
const FLIP_TARGET_COUNT = 3; // back-and-forth two full reversals (e.g. B->F->B->F)
const FLIP_CROSS_DEADBAND = 0.12;
const GALAXY_HOLD_SEC = 0.45;
const SIX_SEVEN_HOLD_SEC = 0.22;
const SIX_SEVEN_THUMB_RATIO = 0.85;

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function getPalmScale(lms) {
  const w = lms[0];
  const m = lms[9] || lms[5];
  return dist2D(w, m);
}

function isFingerExtended(lms, pipIdx, tipIdx, palmScale, loose = false) {
  const w = lms[0];
  const pipD = dist2D(w, lms[pipIdx]);
  const tipD = dist2D(w, lms[tipIdx]);
  const pipRatio = loose ? 1.08 : 1.15;
  const palmRatio = loose ? 1.28 : 1.42;
  return tipD > pipD * pipRatio && tipD > palmScale * palmRatio;
}

function isFingerCurled(lms, pipIdx, tipIdx, palmScale, loose = false) {
  const w = lms[0];
  const pipD = dist2D(w, lms[pipIdx]);
  const tipD = dist2D(w, lms[tipIdx]);
  const pipRatio = loose ? 1.22 : 1.14;
  const palmRatio = loose ? 1.36 : 1.26;
  return tipD < pipD * pipRatio || tipD < palmScale * palmRatio;
}

/**
 * Robust fist detector: ALL 4 fingers (index, middle, ring, pinky) must be curled.
 * Cannot overlap with Pinch (which requires >=2 other fingers open).
 */
export function isFistPose(lms, wasFist = false) {
  if (!lms || lms.length < 21) return false;
  const palmScale = getPalmScale(lms);
  if (palmScale < 0.03) return false;

  const idxCurled = isFingerCurled(lms, 6, 8, palmScale, wasFist);
  const midCurled = isFingerCurled(lms, 10, 12, palmScale, wasFist);
  const rngCurled = isFingerCurled(lms, 14, 16, palmScale, wasFist);
  const pnkCurled = isFingerCurled(lms, 18, 20, palmScale, wasFist);

  if (!(idxCurled && midCurled && rngCurled && pnkCurled)) return false;

  // Guard against borderline half-open hands: average tip distance from wrist stays compact
  const w = lms[0];
  const avgTip =
    (dist2D(w, lms[8]) + dist2D(w, lms[12]) + dist2D(w, lms[16]) + dist2D(w, lms[20])) / 4;
  return avgTip < palmScale * (wasFist ? 1.42 : 1.32);
}

/**
 * Pinch detector with strict anti-fist guard:
 * - Thumb tip (4) & index tip (8) close relative to palm size.
 * - At least 2 of middle/ring/pinky MUST be extended so a fist can NEVER trigger pinch.
 */
export function isPinchPose(lms, wasPinching = false) {
  if (!lms || lms.length < 21) return false;
  const palmScale = getPalmScale(lms);
  if (palmScale < 0.03) return false;

  const pinchDistRatio = dist2D(lms[4], lms[8]) / palmScale;
  const pinchThreshold = wasPinching ? 0.58 : 0.42;
  if (pinchDistRatio > pinchThreshold) return false;

  const midExt = isFingerExtended(lms, 10, 12, palmScale, true);
  const rngExt = isFingerExtended(lms, 14, 16, palmScale, true);
  const pnkExt = isFingerExtended(lms, 18, 20, palmScale, true);
  const otherOpenCount = (midExt ? 1 : 0) + (rngExt ? 1 : 0) + (pnkExt ? 1 : 0);

  // Critical anti-fist requirement
  return otherOpenCount >= 2;
}

/**
 * Open palm detector: ALL 4 fingers extended and thumb not pinched to index.
 */
export function isOpenPalmPose(lms, wasPalm = false) {
  if (!lms || lms.length < 21) return false;
  const palmScale = getPalmScale(lms);
  if (palmScale < 0.03) return false;

  const pinchDistRatio = dist2D(lms[4], lms[8]) / palmScale;
  if (pinchDistRatio < (wasPalm ? 0.46 : 0.54)) return false;

  return (
    isFingerExtended(lms, 6, 8, palmScale, wasPalm) &&
    isFingerExtended(lms, 10, 12, palmScale, wasPalm) &&
    isFingerExtended(lms, 14, 16, palmScale, wasPalm) &&
    isFingerExtended(lms, 18, 20, palmScale, wasPalm)
  );
}

/**
 * Mutually exclusive classifier for a single hand.
 */
export function classifyHandPose(lms, prevPose = 'other') {
  if (!lms || lms.length < 21) return 'other';
  if (isPinchPose(lms, prevPose === 'pinch')) return 'pinch';
  if (isIndexKnobPose(lms, prevPose === 'knob')) return 'knob';
  if (isFistPose(lms, prevPose === 'fist')) return 'fist';
  if (isOpenPalmPose(lms, prevPose === 'palm')) return 'palm';
  return 'other';
}

/**
 * Sideways-tolerant open hand check (works even when palms face outward/inward
 * horizontally so 2D palm width shrinks while fingers stay extended).
 */
export function isOpenHandSideSafe(lms) {
  if (!lms || lms.length < 21) return false;
  const palmScale = getPalmScale(lms);
  if (palmScale < 0.03) return false;
  const extCount =
    (isFingerExtended(lms, 6, 8, palmScale, true) ? 1 : 0) +
    (isFingerExtended(lms, 10, 12, palmScale, true) ? 1 : 0) +
    (isFingerExtended(lms, 14, 16, palmScale, true) ? 1 : 0) +
    (isFingerExtended(lms, 18, 20, palmScale, true) ? 1 : 0);
  return extCount >= 3;
}

/**
 * Signed 2D palm normal proxy normalized by palmScale^2.
 * Flips cleanly between + and - when turning between palm and back of hand.
 */
export function getPalmFacingCross(lms) {
  if (!lms || lms.length < 18) return 0;
  const palmScale = getPalmScale(lms);
  if (palmScale < 0.03) return 0;
  const w = lms[0];
  const iM = lms[5];
  const pM = lms[17];
  const v1x = iM.x - w.x;
  const v1y = iM.y - w.y;
  const v2x = pM.x - w.x;
  const v2y = pM.y - w.y;
  return (v1x * v2y - v1y * v2x) / (palmScale * palmScale);
}

/**
 * Thumb-index zoom pose (for 原子模型):
 * Other fingers (middle/ring/pinky) stay mostly curled so it is 100% mutually
 * exclusive from open-palm galaxy/gather gestures.
 */
export function isThumbIndexZoomHand(lms) {
  if (!lms || lms.length < 21) return false;
  const palmScale = getPalmScale(lms);
  if (palmScale < 0.03) return false;

  const curledOthers =
    (isFingerCurled(lms, 10, 12, palmScale, true) ? 1 : 0) +
    (isFingerCurled(lms, 14, 16, palmScale, true) ? 1 : 0) +
    (isFingerCurled(lms, 18, 20, palmScale, true) ? 1 : 0);
  if (curledOthers < 2) return false;

  const idxExtended = isFingerExtended(lms, 6, 8, palmScale, true);
  const spanRatio = dist2D(lms[4], lms[8]) / palmScale;
  return idxExtended || spanRatio > 0.28;
}

/**
 * "比 7" hand pose:
 * - Index finger extended.
 * - At least 2 of middle/ring/pinky curled.
 * - Thumb clearly extended away from palm center/index MCP.
 */
export function isSevenHandPose(lms) {
  if (!lms || lms.length < 21) return false;
  const palmScale = getPalmScale(lms);
  if (palmScale < 0.03) return false;

  if (!isFingerExtended(lms, 6, 8, palmScale, true)) return false;

  const curledOthers =
    (isFingerCurled(lms, 10, 12, palmScale, true) ? 1 : 0) +
    (isFingerCurled(lms, 14, 16, palmScale, true) ? 1 : 0) +
    (isFingerCurled(lms, 18, 20, palmScale, true) ? 1 : 0);
  if (curledOthers < 2) return false;

  const thumbOut =
    dist2D(lms[4], lms[5]) > palmScale * 0.42 ||
    dist2D(lms[4], lms[0]) > palmScale * 0.85;
  return thumbOut;
}

/**
 * "67" two-hand pose detector:
 * - Both hands form a "7" shape (index + thumb out, other fingers curled).
 * - One index points UP (dirY < -0.35), the other points DOWN (dirY > +0.35).
 * - Both thumb tips touch closely relative to palm size.
 */
export function isSixSevenPose(hA, hB) {
  if (!isSevenHandPose(hA) || !isSevenHandPose(hB)) return false;
  const palmA = getPalmScale(hA);
  const palmB = getPalmScale(hB);
  const avgPalm = (palmA + palmB) / 2;
  if (avgPalm < 0.03) return false;

  // Both thumbs touching closely (scale-relative)
  const thumbDist = dist2D(hA[4], hB[4]);
  if (thumbDist > avgPalm * SIX_SEVEN_THUMB_RATIO) return false;

  // Normalized vertical direction of index finger (image Y grows downward)
  const idxDirY = (h) => {
    const dx = h[8].x - h[5].x;
    const dy = h[8].y - h[5].y;
    const len = Math.hypot(dx, dy);
    return len > 0.01 ? dy / len : 0;
  };
  const dA = idxDirY(hA);
  const dB = idxDirY(hB);
  const oneUpOneDown = (dA < -0.35 && dB > 0.35) || (dA > 0.35 && dB < -0.35);
  return oneUpOneDown;
}

export function createGestureEngine(initialKnobMode = DEFAULT_KNOB_MODE) {
  const knob = createWristKnobController(initialKnobMode);

  // Pinch state
  let pinching = false;
  let pinchHandPos = null;
  let pinchX = 0.5;
  let pinchY = 0.5;
  let pinchHandIndex = -1;

  // Fist state (never fires on initial entry, cooldown + require re-open)
  let fistArmed = false;
  let fistLatched = false;
  let lastFistTriggerMs = -99999;

  // Palm wind & snow state (smoothed)
  let palmActive = false;
  let smoothPalmX = 0.5;
  let smoothPalmY = 0.5;
  let prevPalmX = null;
  let smoothWindX = 0;
  let smoothSnowBoost = 0;
  let palmHandIndex = -1;

  // Anti-flicker HUD label state
  let displayedLabel = '待機中';
  let displayedMode = 'idle';
  let lastLabelChangeMs = 0;
  let lastUpdateMs = 0;

  // Two-hand formation gesture trackers
  let formationCooldownUntil = 0;
  let formationOverlayActive = false;

  // Solar System (flip both hands back & forth twice)
  let lastPairOrientation = 0;
  let flipCount = 0;
  let lastFlipMs = 0;

  // Atom (two-hand thumb + index zoom out)
  let zoomActive = false;
  let zoomStartSpan = 0;
  let zoomStartGap = 0;

  // Galaxy (open palms moving slowly outward) & Gather (open palms closing until clap)
  let prevHandDist = null;
  let smoothHandDistVel = 0;
  let galaxyExpandAccum = 0;
  let seenOpenWideDist = 0;

  // "67" (two hands making 7, thumbs touching, one index up & one index down)
  let sixSevenAccum = 0;

  const setStableLabel = (mode, label, nowMs, urgent = false) => {
    if (urgent || mode === displayedMode || nowMs - lastLabelChangeMs >= LABEL_MIN_HOLD_MS) {
      displayedMode = mode;
      displayedLabel = label;
      lastLabelChangeMs = nowMs;
    }
  };

  const resetFistGuard = () => {
    fistArmed = false;
    fistLatched = false;
  };

  const resetPalm = () => {
    palmActive = false;
    prevPalmX = null;
    palmHandIndex = -1;
  };

  const resetFormationTrackers = () => {
    formationOverlayActive = false;
    lastPairOrientation = 0;
    flipCount = 0;
    lastFlipMs = 0;
    zoomActive = false;
    zoomStartSpan = 0;
    zoomStartGap = 0;
    prevHandDist = null;
    smoothHandDistVel = 0;
    galaxyExpandAccum = 0;
    seenOpenWideDist = 0;
    sixSevenAccum = 0;
  };

  const resetAll = () => {
    knob.reset();
    pinching = false;
    pinchHandPos = null;
    pinchHandIndex = -1;
    resetFistGuard();
    resetPalm();
    resetFormationTrackers();
    formationCooldownUntil = 0;
    smoothWindX = 0;
    smoothSnowBoost = 0;
    displayedLabel = '待機中';
    displayedMode = 'idle';
    lastUpdateMs = 0;
  };

  const matchHandNear = (hands, targetPos) => {
    if (!targetPos || !hands || hands.length === 0) return -1;
    let bestIdx = -1;
    let bestDist = HAND_MATCH_MAX_DIST;
    for (let i = 0; i < hands.length; i += 1) {
      const d = dist2D(hands[i][0], targetPos);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  return {
    getKnobMode: () => knob.getMode(),
    setKnobMode: (id) => knob.setMode(id),
    reset: resetAll,
    tickCoast: (dtSeconds) => knob.tickCoast(dtSeconds),
    getOverlayState() {
      const knobState = knob.getDebugState();
      return {
        activeKnobHandIndex: knobState.activeHandIndex,
        pinchHandIndex: pinching ? pinchHandIndex : -1,
        palmHandIndex: palmActive ? palmHandIndex : -1,
        formationGestureActive: formationOverlayActive,
        mode: displayedMode,
      };
    },
    update(hands, nowMs) {
      const dt =
        lastUpdateMs > 0
          ? Math.min(0.1, Math.max(0.01, (nowMs - lastUpdateMs) / 1000))
          : 0.05;
      const gapMs = lastUpdateMs > 0 ? nowMs - lastUpdateMs : 0;
      lastUpdateMs = nowMs;

      // Tracking interruption -> reset guards & baselines to prevent false triggers/jumps
      if (gapMs > TRACKING_GAP_RESET_MS) {
        knob.reset();
        resetFistGuard();
        resetPalm();
        resetFormationTrackers();
        pinching = false;
        pinchHandPos = null;
        pinchHandIndex = -1;
      }

      const safeHands = Array.isArray(hands) ? hands : [];
      formationOverlayActive = false;

      if (safeHands.length === 0) {
        const justReleased = pinching;
        const releaseX = pinchX;
        const releaseY = pinchY;
        pinching = false;
        pinchHandPos = null;
        pinchHandIndex = -1;

        // Disarm fist when hand leaves frame so re-entry fist never auto-fires
        resetFistGuard();
        resetPalm();
        resetFormationTrackers();

        // Gently decay wind back to normal
        smoothWindX *= Math.exp(-dt * 3.8);
        smoothSnowBoost *= Math.exp(-dt * 3.2);

        const knobRes = knob.update([], nowMs);
        const mode = justReleased
          ? 'pinch'
          : knobRes.state === 'coasting'
            ? 'knob'
            : 'idle';
        const label = justReleased
          ? '已放開掛飾'
          : knobRes.state === 'coasting'
            ? '減速滑行中'
            : '待機中';
        setStableLabel(mode, label, nowMs, justReleased);

        return {
          mode: displayedMode,
          label: displayedLabel,
          rotationDelta: knobRes.rotationDelta,
          knobState: knobRes.state,
          activeKnobHandIndex: -1,
          triggerLight: false,
          formationChange: null,
          pinch: {
            active: false,
            x: pinchX,
            y: pinchY,
            handIndex: -1,
            justStarted: false,
            justReleased,
            releaseX,
            releaseY,
          },
          wind: {
            active: Math.abs(smoothWindX) > 0.02 || smoothSnowBoost > 0.02,
            snowBoost: smoothSnowBoost,
            windX: smoothWindX,
          },
        };
      }

      // =====================================================
      // PRIORITY 0: Two-Hand Formation Switching Gestures
      // 0. 67     (sixSeven): 雙手比 7，一指朝上一指朝下，拇指相貼
      // 1. 太陽系 (solar):    雙手手背來回翻轉兩次
      // 2. 原子   (atom):     雙手食指與拇指放大
      // 3. 星河   (galaxy):   雙手手心朝外慢慢移動
      // 4. 聚攏   (gather):   雙手手心朝內緩慢移動直到合掌
      // =====================================================
      if (safeHands.length >= 2 && !pinching) {
        const sorted = [safeHands[0], safeHands[1]].sort((a, b) => a[0].x - b[0].x);
        const hA = sorted[0];
        const hB = sorted[1];
        const coolingDown = nowMs < formationCooldownUntil;

        const makeFormationResult = (formationChange, mode, label, urgent = false) => {
          knob.reset();
          resetPalm();
          fistLatched = true;
          smoothWindX *= Math.exp(-dt * 4.5);
          smoothSnowBoost *= Math.exp(-dt * 4.0);
          setStableLabel(mode, label, nowMs, urgent);
          return {
            mode: displayedMode,
            label: displayedLabel,
            rotationDelta: 0,
            knobState: 'idle',
            activeKnobHandIndex: -1,
            triggerLight: false,
            formationChange,
            pinch: {
              active: false,
              x: pinchX,
              y: pinchY,
              handIndex: -1,
              justStarted: false,
              justReleased: false,
              releaseX: pinchX,
              releaseY: pinchY,
            },
            wind: {
              active: Math.abs(smoothWindX) > 0.02 || smoothSnowBoost > 0.02,
              snowBoost: smoothSnowBoost,
              windX: smoothWindX,
            },
          };
        };

        // --- Gesture 0: 67 模型 (checked BEFORE knob/atom so putting up 1st "7" won't block it) ---
        if (!coolingDown && isSixSevenPose(hA, hB)) {
          sixSevenAccum += dt;
          formationOverlayActive = true;
          zoomActive = false;
          if (sixSevenAccum >= SIX_SEVEN_HOLD_SEC) {
            resetFormationTrackers();
            formationCooldownUntil = nowMs + FORMATION_COOLDOWN_MS;
            return makeFormationResult('sixSeven', 'formation', '6️⃣7️⃣ 已切換：67 模型', true);
          }
          return makeFormationResult(null, 'formation', '6️⃣7️⃣ 保持雙手比 7 貼拇指… → 67');
        } else {
          sixSevenAccum = Math.max(0, sixSevenAccum - dt * 1.5);
        }

        if (knob.getDebugState().state !== 'locked') {
        const palmA = getPalmScale(hA);
        const palmB = getPalmScale(hB);
        const bothOpenSide = isOpenHandSideSafe(hA) && isOpenHandSideSafe(hB);
        const bothZoom = !bothOpenSide && isThumbIndexZoomHand(hA) && isThumbIndexZoomHand(hB);

        // --- Gesture A: 原子模型 (two-hand thumb + index zoom out) ---
        if (bothZoom && !coolingDown) {
          const spanAvg =
            (dist2D(hA[4], hA[8]) / palmA + dist2D(hB[4], hB[8]) / palmB) / 2;
          const midA = { x: (hA[4].x + hA[8].x) / 2, y: (hA[4].y + hA[8].y) / 2 };
          const midB = { x: (hB[4].x + hB[8].x) / 2, y: (hB[4].y + hB[8].y) / 2 };
          const gap = dist2D(midA, midB);
          formationOverlayActive = true;

          if (!zoomActive) {
            zoomActive = true;
            zoomStartSpan = spanAvg;
            zoomStartGap = gap;
            return makeFormationResult(null, 'formation', '⚛️ 雙指放大中… → 原子模型');
          }

          if (spanAvg < zoomStartSpan) zoomStartSpan = spanAvg;
          if (gap < zoomStartGap) zoomStartGap = gap;

          const spanDelta = spanAvg - zoomStartSpan;
          const gapDelta = gap - zoomStartGap;
          if (spanDelta >= 0.42 || gapDelta >= 0.16) {
            resetFormationTrackers();
            formationCooldownUntil = nowMs + FORMATION_COOLDOWN_MS;
            return makeFormationResult('atom', 'formation', '⚛️ 已切換：原子模型', true);
          }
          return makeFormationResult(null, 'formation', '⚛️ 雙指放大中… → 原子模型');
        } else {
          zoomActive = false;
        }

        // --- Gesture B/C/D on two open hands: Solar flip, Galaxy expand, Gather clap ---
        if (bothOpenSide && !coolingDown) {
          const handDist = dist2D(hA[0], hB[0]);
          const palmCenterA = { x: (hA[0].x + hA[9].x) / 2, y: (hA[0].y + hA[9].y) / 2 };
          const palmCenterB = { x: (hB[0].x + hB[9].x) / 2, y: (hB[0].y + hB[9].y) / 2 };
          const palmGap = dist2D(palmCenterA, palmCenterB);

          // 1) Solar System: synchronized palm/back flips twice back-and-forth
          const cA = getPalmFacingCross(hA);
          const cB = getPalmFacingCross(hB);
          if (Math.abs(cA) >= FLIP_CROSS_DEADBAND && Math.abs(cB) >= FLIP_CROSS_DEADBAND) {
            const sA = Math.sign(cA);
            const sB = Math.sign(cB);
            if (sA === -sB) {
              const pairOrient = sA;
              if (lastPairOrientation === 0) {
                lastPairOrientation = pairOrient;
              } else if (
                pairOrient !== lastPairOrientation &&
                nowMs - lastFlipMs >= FLIP_MIN_INTERVAL_MS
              ) {
                if (flipCount > 0 && nowMs - lastFlipMs > FLIP_TIMEOUT_MS) {
                  flipCount = 0;
                }
                lastPairOrientation = pairOrient;
                lastFlipMs = nowMs;
                flipCount += 1;
                formationOverlayActive = true;

                if (flipCount >= FLIP_TARGET_COUNT) {
                  resetFormationTrackers();
                  formationCooldownUntil = nowMs + FORMATION_COOLDOWN_MS;
                  return makeFormationResult('solar', 'formation', '🪐 已切換：太陽系模型', true);
                }
                return makeFormationResult(
                  null,
                  'formation',
                  `🪐 雙手翻轉 ${flipCount} / ${FLIP_TARGET_COUNT} → 太陽系`,
                  true
                );
              }
            }
          }
          if (flipCount > 0 && nowMs - lastFlipMs > FLIP_TIMEOUT_MS) {
            flipCount = 0;
          }

          // Smooth inter-hand velocity for slow outward (galaxy) vs slow inward clap (gather)
          if (prevHandDist === null) {
            prevHandDist = handDist;
            smoothHandDistVel = 0;
            seenOpenWideDist = Math.max(seenOpenWideDist, handDist);
          } else {
            const rawVel = (handDist - prevHandDist) / dt;
            smoothHandDistVel += (rawVel - smoothHandDistVel) * 0.35;
            prevHandDist = handDist;
            if (handDist > seenOpenWideDist) seenOpenWideDist = handDist;
          }

          // 2) Gather (聚攏): slowly move inward until palms meet (合掌)
          if (seenOpenWideDist >= 0.28 && (handDist <= 0.18 || palmGap <= 0.16)) {
            resetFormationTrackers();
            formationCooldownUntil = nowMs + FORMATION_COOLDOWN_MS;
            return makeFormationResult('gather', 'formation', '🙏 已切換：聚攏聖誕樹', true);
          }

          // 3) Galaxy (星河): slowly move both open palms outward
          if (smoothHandDistVel > 0.05 && smoothHandDistVel < 1.25 && handDist >= 0.34) {
            galaxyExpandAccum += dt;
            formationOverlayActive = true;
            if (galaxyExpandAccum >= GALAXY_HOLD_SEC) {
              resetFormationTrackers();
              formationCooldownUntil = nowMs + FORMATION_COOLDOWN_MS;
              return makeFormationResult('galaxy', 'formation', '🌌 已切換：星河模型', true);
            }
            return makeFormationResult(null, 'formation', '🌌 雙手向外展開… → 星河');
          } else {
            galaxyExpandAccum = Math.max(0, galaxyExpandAccum - dt * 1.4);
          }

          if (flipCount > 0) {
            formationOverlayActive = true;
            return makeFormationResult(
              null,
              'formation',
              `🪐 雙手翻轉 ${flipCount} / ${FLIP_TARGET_COUNT} → 太陽系`
            );
          }
          if (seenOpenWideDist >= 0.28 && smoothHandDistVel < -0.05 && handDist < 0.48) {
            formationOverlayActive = true;
            return makeFormationResult(null, 'formation', '🙏 緩慢合掌中… → 聚攏聖誕樹');
          }
        } else {
          prevHandDist = null;
          smoothHandDistVel = 0;
          galaxyExpandAccum = 0;
          if (!bothOpenSide) {
            seenOpenWideDist = 0;
            if (nowMs - lastFlipMs > FLIP_TIMEOUT_MS) flipCount = 0;
          }
        }
        } // end knob !== locked
      } else {
        prevHandDist = null;
        smoothHandDistVel = 0;
        galaxyExpandAccum = 0;
        zoomActive = false;
        sixSevenAccum = 0;
        if (safeHands.length < 2) {
          seenOpenWideDist = 0;
          if (nowMs - lastFlipMs > FLIP_TIMEOUT_MS) {
            flipCount = 0;
            lastPairOrientation = 0;
          }
        }
      }

      // Classify each visible hand
      const poses = safeHands.map((h, i) => {
        const prev =
          pinching && i === pinchHandIndex
            ? 'pinch'
            : palmActive && i === palmHandIndex
              ? 'palm'
              : 'other';
        return classifyHandPose(h, prev);
      });

      // =====================================================
      // PRIORITY 1: 捏合掛飾 (Pinch) — pauses rotation & lights
      // =====================================================
      let currentPinchIdx = -1;
      if (pinching) {
        const matched = matchHandNear(safeHands, pinchHandPos);
        if (matched !== -1 && isPinchPose(safeHands[matched], true)) {
          currentPinchIdx = matched;
        }
      } else {
        // Never allow pinch to hijack an already-locked wrist-knob rotation
        const knobLocked = knob.getDebugState().state === 'locked';
        if (!knobLocked) {
          currentPinchIdx = poses.findIndex((p) => p === 'pinch');
        }
      }

      if (currentPinchIdx !== -1) {
        const h = safeHands[currentPinchIdx];
        // Mirrored normalized pinch midpoint between thumb (4) & index (8)
        const rawMidX = (h[4].x + h[8].x) / 2;
        const rawMidY = (h[4].y + h[8].y) / 2;
        const mx = 1 - rawMidX;
        const my = rawMidY;

        const justStarted = !pinching;
        if (justStarted) {
          pinchX = mx;
          pinchY = my;
        } else {
          pinchX += (mx - pinchX) * 0.42;
          pinchY += (my - pinchY) * 0.42;
        }
        pinching = true;
        pinchHandPos = { x: h[0].x, y: h[0].y };
        pinchHandIndex = currentPinchIdx;

        // Suppress rotation, fist light-toggle, and wind while hanging an ornament
        knob.reset();
        resetPalm();
        fistLatched = true; // prevent accidental fist right after pinch release
        smoothWindX *= Math.exp(-dt * 4.0);
        smoothSnowBoost *= Math.exp(-dt * 3.5);

        setStableLabel('pinch', '🤏 捏合掛飾中 · 放開即吸附', nowMs, justStarted);

        return {
          mode: 'pinch',
          label: displayedLabel,
          rotationDelta: 0,
          knobState: 'idle',
          activeKnobHandIndex: -1,
          triggerLight: false,
          formationChange: null,
          pinch: {
            active: true,
            x: pinchX,
            y: pinchY,
            handIndex: currentPinchIdx,
            justStarted,
            justReleased: false,
            releaseX: pinchX,
            releaseY: pinchY,
          },
          wind: {
            active: Math.abs(smoothWindX) > 0.02 || smoothSnowBoost > 0.02,
            snowBoost: smoothSnowBoost,
            windX: smoothWindX,
          },
        };
      }

      // Pinch just released -> emit ONE drop event!
      if (pinching) {
        const releaseX = pinchX;
        const releaseY = pinchY;
        pinching = false;
        pinchHandPos = null;
        pinchHandIndex = -1;
        setStableLabel('pinch', '已放開掛飾', nowMs, true);
        return {
          mode: 'pinch',
          label: displayedLabel,
          rotationDelta: 0,
          knobState: 'idle',
          activeKnobHandIndex: -1,
          triggerLight: false,
          formationChange: null,
          pinch: {
            active: false,
            x: releaseX,
            y: releaseY,
            handIndex: -1,
            justStarted: false,
            justReleased: true,
            releaseX,
            releaseY,
          },
          wind: {
            active: Math.abs(smoothWindX) > 0.02 || smoothSnowBoost > 0.02,
            snowBoost: smoothSnowBoost,
            windX: smoothWindX,
          },
        };
      }

      // =====================================================
      // PRIORITY 2: 食指旋鈕 (Wrist-Knob) — blocks other actions
      // =====================================================
      const knobRes = knob.update(safeHands, nowMs);
      if (knobRes.state === 'locked') {
        resetPalm();
        smoothWindX *= Math.exp(-dt * 4.0);
        smoothSnowBoost *= Math.exp(-dt * 3.5);
        setStableLabel('knob', '☝️ 食指旋鈕 · 轉動手腕', nowMs);

        return {
          mode: 'knob',
          label: displayedLabel,
          rotationDelta: knobRes.rotationDelta,
          knobState: knobRes.state,
          activeKnobHandIndex: knobRes.activeHandIndex,
          triggerLight: false,
          formationChange: null,
          pinch: {
            active: false,
            x: pinchX,
            y: pinchY,
            handIndex: -1,
            justStarted: false,
            justReleased: false,
            releaseX: pinchX,
            releaseY: pinchY,
          },
          wind: {
            active: Math.abs(smoothWindX) > 0.02 || smoothSnowBoost > 0.02,
            snowBoost: smoothSnowBoost,
            windX: smoothWindX,
          },
        };
      }

      // =====================================================
      // PRIORITY 3: 握拳切燈 (Fist) — one-shot, armed after non-fist, cooldown + reopen
      // =====================================================
      const anyFist = poses.some((p) => p === 'fist');
      const anyNonFistOpen = poses.some((p) => p === 'palm' || p === 'other');
      let triggerLight = false;

      if (!anyFist && anyNonFistOpen) {
        // Hand opened cleanly -> arm next fist & clear latch
        fistArmed = true;
        fistLatched = false;
      } else if (anyFist && fistArmed && !fistLatched) {
        if (nowMs - lastFistTriggerMs >= FIST_COOLDOWN_MS) {
          triggerLight = true;
          lastFistTriggerMs = nowMs;
          fistLatched = true;
          fistArmed = false;
          setStableLabel('fist', '✊ 已切換燈光', nowMs, true);
        }
      }

      if (triggerLight) {
        resetPalm();
        return {
          mode: 'fist',
          label: displayedLabel,
          rotationDelta: knobRes.rotationDelta,
          knobState: knobRes.state,
          activeKnobHandIndex: -1,
          triggerLight: true,
          formationChange: null,
          pinch: {
            active: false,
            x: pinchX,
            y: pinchY,
            handIndex: -1,
            justStarted: false,
            justReleased: false,
            releaseX: pinchX,
            releaseY: pinchY,
          },
          wind: {
            active: Math.abs(smoothWindX) > 0.02 || smoothSnowBoost > 0.02,
            snowBoost: smoothSnowBoost,
            windX: smoothWindX,
          },
        };
      }

      // =====================================================
      // PRIORITY 4: 張掌風雪 (Open Palm) — height -> snow, swipe -> wind
      // =====================================================
      const palmIdx = poses.findIndex((p) => p === 'palm');
      if (palmIdx !== -1) {
        const w = safeHands[palmIdx][0];
        const mx = 1 - w.x; // mirrored X
        const my = w.y;

        if (!palmActive) {
          palmActive = true;
          smoothPalmX = mx;
          smoothPalmY = my;
          prevPalmX = mx;
        } else {
          smoothPalmX += (mx - smoothPalmX) * 0.32;
          smoothPalmY += (my - smoothPalmY) * 0.3;
        }
        palmHandIndex = palmIdx;

        // Hand height: top of frame (0.18) -> boost 1.0, bottom (0.85) -> boost 0.0
        const targetBoost = Math.max(0, Math.min(1, (0.85 - smoothPalmY) / 0.65));
        smoothSnowBoost += (targetBoost - smoothSnowBoost) * 0.22;

        // Horizontal hand velocity -> clamped gentle wind (-1.8 .. +1.8)
        let targetWind = 0;
        if (prevPalmX !== null) {
          const vx = (smoothPalmX - prevPalmX) / dt;
          targetWind = Math.max(-1.8, Math.min(1.8, vx * 1.15));
          if (Math.abs(targetWind) < 0.08) targetWind = 0;
        }
        prevPalmX = smoothPalmX;
        smoothWindX += (targetWind - smoothWindX) * 0.24;

        setStableLabel('palm', '🖐️ 張掌風雪 · 上下調雪／左右吹風', nowMs);
        return {
          mode: 'palm',
          label: displayedLabel,
          rotationDelta: knobRes.rotationDelta,
          knobState: knobRes.state,
          activeKnobHandIndex: -1,
          triggerLight: false,
          formationChange: null,
          pinch: {
            active: false,
            x: pinchX,
            y: pinchY,
            handIndex: -1,
            justStarted: false,
            justReleased: false,
            releaseX: pinchX,
            releaseY: pinchY,
          },
          wind: {
            active: true,
            snowBoost: smoothSnowBoost,
            windX: smoothWindX,
          },
        };
      }

      // Relaxed / coasting / fist held (not re-triggering)
      resetPalm();
      smoothWindX *= Math.exp(-dt * 3.8);
      smoothSnowBoost *= Math.exp(-dt * 3.2);

      const fallbackMode =
        knobRes.state === 'coasting' ? 'knob' : anyFist ? 'fist' : 'idle';
      const fallbackLabel =
        knobRes.state === 'coasting'
          ? '減速滑行中'
          : anyFist
            ? fistLatched
              ? '✊ 放開後可再切燈'
              : '✊ 偵測到握拳（先張手再握）'
            : '待機中';
      setStableLabel(fallbackMode, fallbackLabel, nowMs);

      return {
        mode: displayedMode,
        label: displayedLabel,
        rotationDelta: knobRes.rotationDelta,
        knobState: knobRes.state,
        activeKnobHandIndex: -1,
        triggerLight: false,
        formationChange: null,
        pinch: {
          active: false,
          x: pinchX,
          y: pinchY,
          handIndex: -1,
          justStarted: false,
          justReleased: false,
          releaseX: pinchX,
          releaseY: pinchY,
        },
        wind: {
          active: Math.abs(smoothWindX) > 0.02 || smoothSnowBoost > 0.02,
          snowBoost: smoothSnowBoost,
          windX: smoothWindX,
        },
      };
    },
  };
}
