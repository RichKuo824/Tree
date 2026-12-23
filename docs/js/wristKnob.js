/**
 * Index-Finger Wrist-Knob Continuous Rotation Controller.
 *
 * Pure JS (zero DOM / Three.js dependency) so gesture math, deadzone,
 * hysteresis, hand prioritization, and baseline resets are clean & testable.
 *
 * Pose: Index finger extended, middle/ring/pinky curled (scale- and rotation-invariant
 * radial distance ratios relative to the wrist so twisting sideways stays locked!).
 * Rotation: Continuous frame-to-frame angle delta of (indexTip - wrist), wrapped
 * cleanly across ±π. Small twists immediately rotate the tree; zero jump on
 * hand switch, pose change, or tracking loss.
 */

export const KNOB_MODES = {
  relaxed: {
    id: 'relaxed',
    label: '輕鬆',
    sensitivity: 3.1,
    smoothing: 0.3,
    deadzoneRad: 0.018, // ~1.0°
    friction: 4.8,
  },
  standard: {
    id: 'standard',
    label: '標準',
    sensitivity: 2.05,
    smoothing: 0.24,
    deadzoneRad: 0.022, // ~1.3°
    friction: 5.8,
  },
  precise: {
    id: 'precise',
    label: '精準',
    sensitivity: 1.25,
    smoothing: 0.18,
    deadzoneRad: 0.028, // ~1.6°
    friction: 6.8,
  },
};

export const DEFAULT_KNOB_MODE = 'relaxed';

const MAX_FRAME_DELTA_RAD = 0.45; // Guard against sudden landmark glitch spikes
const TRACKING_GAP_RESET_MS = 260;
const HAND_MATCH_MAX_DIST = 0.24;
const VELOCITY_STOP_EPS = 0.002;
const MIN_VECTOR_LEN = 0.05;

/**
 * Wraps any radian difference into [-π, π] so crossing +π / -π never jumps.
 */
export function normalizeAngleDelta(delta) {
  let d = delta;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function dist2D(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Computes the wrist-to-index-tip direction angle in visually mirrored space.
 */
export function computeWristIndexAngle(landmarks, mirrored = true) {
  if (!landmarks || landmarks.length < 9) return null;
  const wrist = landmarks[0];
  const tip = landmarks[8];
  const dx = mirrored ? -(tip.x - wrist.x) : tip.x - wrist.x;
  const dy = tip.y - wrist.y;
  if (Math.hypot(dx, dy) < MIN_VECTOR_LEN) return null;
  return Math.atan2(dy, dx);
}

/**
 * Rotation-invariant index-knob pose detector with hysteresis:
 * - Index finger extended relative to wrist & palm size.
 * - Middle, ring, and pinky fingers curled relative to index & PIP joints.
 */
export function isIndexKnobPose(landmarks, wasLocked = false) {
  if (!landmarks || landmarks.length < 21) return false;

  const wrist = landmarks[0];
  const indexMCP = landmarks[5];
  const indexPIP = landmarks[6];
  const indexTip = landmarks[8];

  const middlePIP = landmarks[10];
  const middleTip = landmarks[12];
  const ringPIP = landmarks[14];
  const ringTip = landmarks[16];
  const pinkyPIP = landmarks[18];
  const pinkyTip = landmarks[20];

  const palmScale = dist2D(wrist, indexMCP);
  if (palmScale < 0.03) return false;

  const idxTipDist = dist2D(wrist, indexTip);
  const idxPipDist = dist2D(wrist, indexPIP);

  // Slightly looser thresholds when already locked so mid-twist frames hold steady
  const extRatio = wasLocked ? 1.1 : 1.18;
  const palmRatio = wasLocked ? 1.24 : 1.38;
  const indexExtended = idxTipDist > idxPipDist * extRatio && idxTipDist > palmScale * palmRatio;
  if (!indexExtended) return false;

  const curlPipFactor = wasLocked ? 1.22 : 1.14;
  const curlRelFactor = wasLocked ? 0.84 : 0.78;
  const isCurled = (tip, pip) => {
    const tipDist = dist2D(wrist, tip);
    const pipDist = dist2D(wrist, pip);
    return tipDist < pipDist * curlPipFactor || tipDist < idxTipDist * curlRelFactor;
  };

  return (
    isCurled(middleTip, middlePIP) &&
    isCurled(ringTip, ringPIP) &&
    isCurled(pinkyTip, pinkyPIP)
  );
}

export function createWristKnobController(initialMode = DEFAULT_KNOB_MODE) {
  let modeId = KNOB_MODES[initialMode] ? initialMode : DEFAULT_KNOB_MODE;

  let lockedHandPos = null; // Last known wrist position of active knob hand
  let lockedAngle = null; // Previous raw wrist-to-index angle
  let smoothedDelta = 0; // Low-pass filtered per-frame angle delta
  let angularVelocity = 0; // rad/sec for smooth coasting deceleration
  let lastUpdateMs = 0;
  let lastActiveMs = 0;
  let state = 'idle'; // 'idle' | 'locked' | 'coasting'
  let activeHandArrayIndex = -1;

  const resetBaseline = () => {
    lockedAngle = null;
    smoothedDelta = 0;
  };

  const fullUnlock = () => {
    lockedHandPos = null;
    activeHandArrayIndex = -1;
    resetBaseline();
  };

  /**
   * Selects the best hand doing the index-knob pose.
   * Prioritizes continuing the previously locked hand so another hand entering
   * the frame naturally never steals or jumps the rotation baseline.
   */
  const pickKnobHand = (hands) => {
    if (!hands || hands.length === 0) return { index: -1, reusedLock: false };

    let matchedIdx = -1;
    if (lockedHandPos) {
      let bestDist = HAND_MATCH_MAX_DIST;
      for (let i = 0; i < hands.length; i += 1) {
        const w = hands[i][0];
        if (!w) continue;
        const d = dist2D(w, lockedHandPos);
        if (d < bestDist) {
          bestDist = d;
          matchedIdx = i;
        }
      }
      if (matchedIdx !== -1 && isIndexKnobPose(hands[matchedIdx], true)) {
        return { index: matchedIdx, reusedLock: true };
      }
    }

    // Otherwise pick any hand currently performing the index-knob pose
    for (let i = 0; i < hands.length; i += 1) {
      if (isIndexKnobPose(hands[i], false)) {
        return { index: i, reusedLock: false };
      }
    }

    return { index: -1, reusedLock: false };
  };

  return {
    getMode() {
      return KNOB_MODES[modeId];
    },
    setMode(nextModeId) {
      if (KNOB_MODES[nextModeId]) {
        modeId = nextModeId;
      }
      return KNOB_MODES[modeId];
    },
    reset() {
      fullUnlock();
      angularVelocity = 0;
      lastUpdateMs = 0;
      state = 'idle';
    },
    /**
     * Feeds a fresh hand-tracking frame (pass `hands = []` when no hands visible).
     * Returns `{ rotationDelta, state, activeHandIndex, angleRad }`.
     */
    update(hands, nowMs) {
      const mode = KNOB_MODES[modeId];
      const dt =
        lastUpdateMs > 0
          ? Math.min(0.08, Math.max(0.008, (nowMs - lastUpdateMs) / 1000))
          : 0.016;
      const gapMs = lastUpdateMs > 0 ? nowMs - lastUpdateMs : 0;
      lastUpdateMs = nowMs;

      // Tracking interruption gap -> always reset baseline to avoid jump
      if (gapMs > TRACKING_GAP_RESET_MS) {
        fullUnlock();
      }

      const pick = pickKnobHand(hands);

      if (pick.index !== -1) {
        const hand = hands[pick.index];
        const wrist = hand[0];
        const angle = computeWristIndexAngle(hand, true);

        if (angle === null) {
          resetBaseline();
          angularVelocity *= Math.exp(-mode.friction * dt);
          state = Math.abs(angularVelocity) > VELOCITY_STOP_EPS ? 'coasting' : 'idle';
          activeHandArrayIndex = -1;
          return {
            rotationDelta: angularVelocity * dt,
            state,
            activeHandIndex: -1,
            angleRad: null,
          };
        }

        // First frame of a new lock / hand switch / pose entry -> establish clean baseline ONLY
        if (!pick.reusedLock || lockedAngle === null) {
          lockedHandPos = { x: wrist.x, y: wrist.y };
          lockedAngle = angle;
          smoothedDelta = 0;
          activeHandArrayIndex = pick.index;
          state = 'locked';
          lastActiveMs = nowMs;
          return {
            rotationDelta: 0,
            state,
            activeHandIndex: pick.index,
            angleRad: angle,
          };
        }

        // Continuous adjacent-frame wrapped delta across ±π
        let rawDelta = normalizeAngleDelta(angle - lockedAngle);
        lockedAngle = angle;
        lockedHandPos = { x: wrist.x, y: wrist.y };
        activeHandArrayIndex = pick.index;
        state = 'locked';
        lastActiveMs = nowMs;

        // Clamp abnormal single-frame jumps
        rawDelta = Math.max(-MAX_FRAME_DELTA_RAD, Math.min(MAX_FRAME_DELTA_RAD, rawDelta));

        // Deadzone BEFORE low-pass smoothing so micro jitter produces exact 0
        // while even small real twists respond smoothly on the very first frame!
        let effectiveDelta = 0;
        if (Math.abs(rawDelta) > mode.deadzoneRad) {
          effectiveDelta = Math.sign(rawDelta) * (Math.abs(rawDelta) - mode.deadzoneRad);
        }

        // Low-pass filter for silky feel
        smoothedDelta = smoothedDelta + (effectiveDelta - smoothedDelta) * mode.smoothing;

        const rotationDelta =
          Math.abs(smoothedDelta) > 0.0005 ? smoothedDelta * mode.sensitivity : 0;
        if (Math.abs(rotationDelta) > 0) {
          angularVelocity = rotationDelta / dt;
        } else {
          // Decay smoothly while holding still inside deadzone
          angularVelocity *= Math.exp(-mode.friction * 1.4 * dt);
        }

        return {
          rotationDelta,
          state,
          activeHandIndex: pick.index,
          angleRad: angle,
        };
      }

      // No hand in index-knob pose -> unlock baseline & smoothly decelerate
      fullUnlock();
      angularVelocity *= Math.exp(-mode.friction * dt);
      if (Math.abs(angularVelocity) < VELOCITY_STOP_EPS) {
        angularVelocity = 0;
        state = 'idle';
        return {
          rotationDelta: 0,
          state,
          activeHandIndex: -1,
          angleRad: null,
        };
      }

      state = 'coasting';
      return {
        rotationDelta: angularVelocity * dt,
        state,
        activeHandIndex: -1,
        angleRad: null,
      };
    },
    /**
     * Advances smooth coasting deceleration on animation frames between detections.
     */
    tickCoast(dtSeconds) {
      if (state === 'locked' || Math.abs(angularVelocity) < VELOCITY_STOP_EPS) {
        return 0;
      }
      const mode = KNOB_MODES[modeId];
      const dt = Math.min(0.05, Math.max(0.001, dtSeconds));
      angularVelocity *= Math.exp(-mode.friction * dt);
      if (Math.abs(angularVelocity) < VELOCITY_STOP_EPS) {
        angularVelocity = 0;
        state = 'idle';
        return 0;
      }
      return angularVelocity * dt;
    },
    getDebugState() {
      return {
        state,
        modeId,
        activeHandIndex: activeHandArrayIndex,
        hasBaseline: lockedAngle !== null,
        angularVelocity,
        lastActiveMs,
      };
    },
  };
}
