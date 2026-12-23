/**
 * Ambient background helpers:
 * 1. Top curved four-color Christmas light bulbs.
 * 2. Gentle drifting snowflakes & translucent code brackets.
 */

const LIGHT_COLORS = ['blue', 'red', 'yellow', 'green'];
const BRACKET_GLYPHS = ['< >', '{ }', '( )', '[ ]', '</>'];
const BRACKET_COLORS = ['#4285F4', '#EA4335', '#E0A100', '#34A853'];

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Populates bulbs along the exact draped Bezier swags drawn in index.html:
 * M0,8 Q240,54 480,10 Q720,54 960,10 Q1200,54 1440,8
 */
export function initTopLights(container) {
  if (!container) return;

  const isMobile = window.innerWidth < 680;
  const count = isMobile ? 12 : 21;
  const fragment = document.createDocumentFragment();

  const segments = [
    { x0: 0, y0: 8, cx: 240, cy: 54, x1: 480, y1: 10 },
    { x0: 480, y0: 10, cx: 720, cy: 54, x1: 960, y1: 10 },
    { x0: 960, y0: 10, cx: 1200, cy: 54, x1: 1440, y1: 8 },
  ];

  const getWireYPercent = (xNorm) => {
    const x = xNorm * 1440;
    const segIndex = Math.min(2, Math.floor(x / 480));
    const seg = segments[segIndex];
    const t = (x - seg.x0) / (seg.x1 - seg.x0);
    const inv = 1 - t;
    const y = inv * inv * seg.y0 + 2 * inv * t * seg.cy + t * t * seg.y1;
    return (y / 60) * 100;
  };

  for (let i = 0; i < count; i += 1) {
    const xNorm = (i + 0.5) / count;
    const bulb = document.createElement('span');
    const color = LIGHT_COLORS[i % LIGHT_COLORS.length];

    bulb.className = `bulb bulb-${color}`;
    bulb.style.left = `${(xNorm * 100).toFixed(2)}%`;
    bulb.style.top = `${getWireYPercent(xNorm).toFixed(2)}%`;
    bulb.style.animationDelay = `${((i * 0.37) % 3.2).toFixed(2)}s`;
    bulb.style.animationDuration = `${(2.6 + (i % 4) * 0.45).toFixed(2)}s`;

    fragment.appendChild(bulb);
  }

  container.textContent = '';
  container.appendChild(fragment);
}

/**
 * Populates subtle drifting snowflakes and code brackets in the background layer.
 */
export function initAmbientDecorations(container) {
  if (!container) return;

  const isMobile = window.innerWidth < 680;
  const reduced = prefersReducedMotion();
  const snowCount = isMobile ? 8 : 15;
  const bracketCount = isMobile ? 4 : 8;

  const fragment = document.createDocumentFragment();

  const placeItem = (el, idx, total) => {
    const leftPct = (idx * (100 / total) + Math.random() * (85 / total)) % 96;
    el.style.left = `${leftPct.toFixed(1)}%`;

    if (reduced) {
      el.style.top = `${(8 + Math.random() * 82).toFixed(1)}%`;
      return;
    }

    const duration = 18 + Math.random() * 18;
    const delay = -Math.random() * duration;
    const drift = (Math.random() > 0.5 ? 1 : -1) * (14 + Math.random() * 28);
    const rotMid = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 24);

    el.style.animationDuration = `${duration.toFixed(1)}s`;
    el.style.animationDelay = `${delay.toFixed(1)}s`;
    el.style.setProperty('--drift-x', `${drift.toFixed(0)}px`);
    el.style.setProperty('--rot-mid', `${rotMid.toFixed(0)}deg`);
    el.style.setProperty('--rot-end', `${(rotMid * 1.8).toFixed(0)}deg`);
  };

  for (let i = 0; i < snowCount; i += 1) {
    const flake = document.createElement('span');
    flake.className = 'ambient-item ambient-snow';
    flake.textContent = i % 3 === 0 ? '✦' : '❄';
    flake.style.fontSize = `${(11 + Math.random() * 12).toFixed(0)}px`;
    placeItem(flake, i, snowCount);
    fragment.appendChild(flake);
  }

  for (let i = 0; i < bracketCount; i += 1) {
    const bracket = document.createElement('span');
    bracket.className = 'ambient-item ambient-bracket';
    bracket.textContent = BRACKET_GLYPHS[i % BRACKET_GLYPHS.length];
    bracket.style.color = BRACKET_COLORS[i % BRACKET_COLORS.length];
    bracket.style.fontSize = `${(14 + Math.random() * 11).toFixed(0)}px`;
    placeItem(bracket, i, bracketCount);
    fragment.appendChild(bracket);
  }

  container.textContent = '';
  container.appendChild(fragment);
}
