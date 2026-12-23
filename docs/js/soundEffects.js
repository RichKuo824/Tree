/**
 * Lightweight Web Audio synthesized sound effects for Gesture Tree.
 *
 * - Default state: OFF (must be explicitly enabled by the user).
 * - AudioContext is lazily created/resumed only after a user interaction.
 * - Zero external audio files, zero microphone access.
 */

export function createSoundEffects() {
  let enabled = false;
  let audioCtx = null;

  const ensureContext = () => {
    if (!enabled) return null;
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  };

  const playTone = (ctx, { freq, endFreq = null, type = 'sine', start = 0, dur = 0.14, gain = 0.08 }) => {
    const now = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    }
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + Math.min(0.018, dur * 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  };

  return {
    isEnabled: () => enabled,
    setEnabled(next) {
      enabled = Boolean(next);
      if (enabled) {
        const ctx = ensureContext();
        if (ctx) {
          // Soft confirmation chime when turning audio ON
          playTone(ctx, { freq: 587.33, type: 'triangle', start: 0, dur: 0.09, gain: 0.05 });
          playTone(ctx, { freq: 880, type: 'sine', start: 0.06, dur: 0.14, gain: 0.05 });
        }
      }
      return enabled;
    },
    toggle() {
      return this.setEnabled(!enabled);
    },
    unlock() {
      if (enabled) ensureContext();
    },
    /** Soft sparkly chime when hanging an ornament */
    playOrnament() {
      const ctx = ensureContext();
      if (!ctx) return;
      playTone(ctx, { freq: 659.25, endFreq: 783.99, type: 'sine', start: 0, dur: 0.11, gain: 0.065 });
      playTone(ctx, { freq: 1046.5, type: 'triangle', start: 0.055, dur: 0.16, gain: 0.045 });
    },
    /** Crisp warm click-bell when toggling or changing lights */
    playLight() {
      const ctx = ensureContext();
      if (!ctx) return;
      playTone(ctx, { freq: 523.25, type: 'triangle', start: 0, dur: 0.12, gain: 0.055 });
      playTone(ctx, { freq: 783.99, type: 'sine', start: 0.035, dur: 0.2, gain: 0.045 });
    },
    /** Short playful box shake tap (step 1 & 2 of 3-tap unwrap) */
    playGiftShake(step = 1) {
      const ctx = ensureContext();
      if (!ctx) return;
      const base = step >= 2 ? 320 : 250;
      playTone(ctx, { freq: base, endFreq: base * 1.45, type: 'triangle', start: 0, dur: 0.085, gain: 0.065 });
      playTone(ctx, { freq: base * 1.5, type: 'sine', start: 0.065, dur: 0.075, gain: 0.04 });
    },
    /** Festive mini arpeggio when revealing a blind box gift */
    playGiftOpen() {
      const ctx = ensureContext();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        playTone(ctx, {
          freq: n,
          type: idx === notes.length - 1 ? 'sine' : 'triangle',
          start: idx * 0.065,
          dur: idx === notes.length - 1 ? 0.34 : 0.16,
          gain: idx === notes.length - 1 ? 0.075 : 0.055,
        });
      });
    },
    dispose() {
      if (audioCtx && typeof audioCtx.close === 'function') {
        audioCtx.close().catch(() => {});
      }
      audioCtx = null;
    },
  };
}
