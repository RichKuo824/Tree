/**
 * Christmas Surprise Blind Box (聖誕驚喜盲盒).
 *
 * Pure data + localStorage collection logic + GDG four-color gift card PNG renderer.
 * - 7 unique gifts with exact blessings.
 * - Prioritizes uncollected gifts until all 7 are collected.
 * - Persists collection safely in localStorage.
 */

export const BLIND_BOX_STORAGE_KEY = 'gestureTree.blindBoxCollection.v1';

export const BLIND_BOX_GIFTS = [
  {
    id: 'git-branch',
    number: 1,
    emoji: '🌿',
    name: '永不衝突的 Git 分支',
    blessing: '祝你每一次 merge，都剛剛好。',
    accent: '#34A853',
    tint: '#E8F7EC',
    tag: 'VERSION CONTROL',
    ribbon: '#4285F4',
  },
  {
    id: 'vanishing-bug',
    number: 2,
    emoji: '🐞',
    name: '自動消失的 Bug',
    blessing: '今天的錯誤，明天自己請假。',
    accent: '#EA4335',
    tint: '#FDECEB',
    tag: 'DEBUG MAGIC',
    ribbon: '#FBBC05',
  },
  {
    id: 'deploy-bell',
    number: 3,
    emoji: '🔔',
    name: '一次就過的部署鈴鐺',
    blessing: '願每次發布，都亮起綠燈。',
    accent: '#FBBC05',
    tint: '#FFF8E1',
    tag: 'CI / CD',
    ribbon: '#34A853',
  },
  {
    id: 'inspiration-candy',
    number: 4,
    emoji: '🍬',
    name: '靈感補充糖果',
    blessing: '卡住的時候，先補一點甜。',
    accent: '#EA4335',
    tint: '#FFF0F1',
    tag: 'CREATIVITY',
    ribbon: '#4285F4',
  },
  {
    id: 'no-overtime-sock',
    number: 5,
    emoji: '🧦',
    name: '自動拒絕加班襪',
    blessing: '所有「方便嗎」，都變成「明年再說」。',
    accent: '#4285F4',
    tint: '#EBF3FE',
    tag: 'WORK-LIFE BALANCE',
    ribbon: '#EA4335',
  },
  {
    id: 'infinite-cocoa',
    number: 6,
    emoji: '☕',
    name: '無限續杯熱可可',
    blessing: '給每一個還在努力的深夜。',
    accent: '#8D5B3E',
    tint: '#F7EFE9',
    tag: 'COZY NIGHT',
    ribbon: '#FBBC05',
  },
  {
    id: 'lucky-star',
    number: 7,
    emoji: '⭐',
    name: '聖誕幸運星',
    blessing: '願你的下一個點子，比想像中更閃亮。',
    accent: '#F29900',
    tint: '#FFF7DF',
    tag: 'WISH & WONDER',
    ribbon: '#4285F4',
  },
];

const VALID_GIFT_IDS = new Set(BLIND_BOX_GIFTS.map((g) => g.id));

/**
 * Pure selection function (easy to unit test):
 * Picks randomly from uncollected gifts first; once all 7 are collected,
 * picks randomly from the full list.
 */
export function pickNextGift(collectedIds, rng = Math.random) {
  const collectedSet = new Set(
    Array.isArray(collectedIds) ? collectedIds.filter((id) => VALID_GIFT_IDS.has(id)) : []
  );
  const uncollected = BLIND_BOX_GIFTS.filter((g) => !collectedSet.has(g.id));
  const pool = uncollected.length > 0 ? uncollected : BLIND_BOX_GIFTS;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  const gift = pool[idx];
  return {
    gift,
    isNew: !collectedSet.has(gift.id),
    allCollectedBefore: uncollected.length === 0,
  };
}

export function loadBlindBoxCollection(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    if (!storage) return [];
    const raw = storage.getItem(BLIND_BOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const clean = [];
    for (const id of parsed) {
      if (typeof id === 'string' && VALID_GIFT_IDS.has(id) && !seen.has(id)) {
        seen.add(id);
        clean.push(id);
      }
    }
    return clean;
  } catch {
    return [];
  }
}

export function saveBlindBoxCollection(ids, storage = typeof window !== 'undefined' ? window.localStorage : null) {
  try {
    if (!storage) return false;
    const seen = new Set();
    const clean = [];
    for (const id of ids || []) {
      if (typeof id === 'string' && VALID_GIFT_IDS.has(id) && !seen.has(id)) {
        seen.add(id);
        clean.push(id);
      }
    }
    storage.setItem(BLIND_BOX_STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}

export function createBlindBoxManager(storage = typeof window !== 'undefined' ? window.localStorage : null) {
  let collectedIds = loadBlindBoxCollection(storage);

  return {
    getAllGifts: () => BLIND_BOX_GIFTS,
    getCollectedIds: () => [...collectedIds],
    getCollectedCount: () => collectedIds.length,
    getTotalCount: () => BLIND_BOX_GIFTS.length,
    hasGift: (id) => collectedIds.includes(id),
    isComplete: () => collectedIds.length >= BLIND_BOX_GIFTS.length,
    draw(rng = Math.random) {
      const result = pickNextGift(collectedIds, rng);
      if (result.isNew) {
        collectedIds = [...collectedIds, result.gift.id];
        saveBlindBoxCollection(collectedIds, storage);
      }
      return {
        ...result,
        collectedIds: [...collectedIds],
        collectedCount: collectedIds.length,
        totalCount: BLIND_BOX_GIFTS.length,
        isComplete: collectedIds.length >= BLIND_BOX_GIFTS.length,
      };
    },
    getGiftById(id) {
      return BLIND_BOX_GIFTS.find((g) => g.id === id) || null;
    },
  };
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapCardText(ctx, text, maxWidth) {
  const chars =
    typeof Intl !== 'undefined' && Intl.Segmenter
      ? Array.from(new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' }).segment(text), (s) => s.segment)
      : Array.from(text);
  const lines = [];
  let line = '';
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Generates a downloadable 960 x 1200 portrait PNG collectible gift card
 * blending GDG four-color accents with festive Christmas styling.
 */
export function generateGiftCardPng(gift, { isNew = false, collectedCount = 1, totalCount = 7 } = {}) {
  const W = 960;
  const H = 1200;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const gColors = ['#4285F4', '#EA4335', '#FBBC05', '#34A853'];

  // Crisp festive light-blue-to-white backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#FFFFFF');
  bg.addColorStop(0.55, '#F3F8FF');
  bg.addColorStop(1, '#E2EEFF');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft accent halo behind gift medallion
  const halo = ctx.createRadialGradient(W / 2, 470, 40, W / 2, 470, 310);
  halo.addColorStop(0, `${gift.accent}33`);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 140, W, 680);

  // Subtle snowflakes & code brackets
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(94, 152, 224, 0.34)';
  [
    [110, 180, 30, '❄'],
    [850, 210, 28, '❄'],
    [130, 740, 24, '✦'],
    [830, 720, 24, '✦'],
    [140, 990, 20, '❄'],
    [820, 1000, 22, '✦'],
  ].forEach(([x, y, sz, ch]) => {
    ctx.font = `${sz}px "Noto Sans TC", "Segoe UI Emoji", sans-serif`;
    ctx.fillText(ch, x, y);
  });
  ctx.font = '600 34px "JetBrains Mono", ui-monospace, monospace';
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = gColors[0];
  ctx.fillText('{', 90, 102);
  ctx.fillStyle = gColors[1];
  ctx.fillText('}', 870, 102);
  ctx.fillStyle = gColors[2];
  ctx.fillText('[', 90, 1102);
  ctx.fillStyle = gColors[3];
  ctx.fillText(']', 870, 1102);
  ctx.restore();

  // Main rounded card border
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(66, 133, 244, 0.22)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top Google 4-color ribbon bar
  gColors.forEach((col, i) => {
    drawRoundedRect(ctx, 180 + i * 150, 44, 146, 10, 5);
    ctx.fillStyle = col;
    ctx.fill();
  });

  // Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#5C7A99';
  ctx.font = '700 22px "JetBrains Mono", "Noto Sans TC", monospace';
  ctx.fillText(`GESTURE TREE · GIFT #0${gift.number}`, W / 2, 116);

  ctx.fillStyle = '#102A43';
  ctx.font = '800 44px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
  ctx.fillText('聖誕驚喜盲盒', W / 2, 174);

  // Edition pill
  const pillText = isNew ? `NEW · 收集 ${collectedCount} / ${totalCount}` : `COLLECTED · 收集 ${collectedCount} / ${totalCount}`;
  drawRoundedRect(ctx, W / 2 - 140, 204, 280, 42, 21);
  ctx.fillStyle = isNew ? '#E8F7EC' : '#EBF3FE';
  ctx.fill();
  ctx.strokeStyle = isNew ? '#34A853' : '#4285F4';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = isNew ? '#137333' : '#1967D2';
  ctx.font = '700 19px "JetBrains Mono", "Noto Sans TC", sans-serif';
  ctx.fillText(pillText, W / 2, 232);

  // Gift medallion circle
  ctx.beginPath();
  ctx.arc(W / 2, 470, 152, 0, Math.PI * 2);
  ctx.fillStyle = gift.tint;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = gift.accent;
  ctx.stroke();

  // Inner dashed festive ring
  ctx.save();
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.arc(W / 2, 470, 134, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = gift.ribbon;
  ctx.stroke();
  ctx.restore();

  // Gift emoji centerpiece
  ctx.font = '144px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(gift.emoji, W / 2, 480);

  // Category tag
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = gift.accent;
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText(gift.tag, W / 2, 686);

  // Gift name
  ctx.fillStyle = '#102A43';
  ctx.font = '800 46px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  const nameLines = wrapCardText(ctx, gift.name, W - 180);
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, 756 + idx * 58);
  });

  // Blessing box
  const bBoxY = 824 + Math.max(0, nameLines.length - 1) * 32;
  drawRoundedRect(ctx, 108, bBoxY, W - 216, 174, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = `${gift.accent}55`;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#335271';
  ctx.font = '700 30px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  const bLines = wrapCardText(ctx, `「${gift.blessing}」`, W - 280);
  const startY = bBoxY + 94 - ((bLines.length - 1) * 44) / 2;
  bLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, startY + idx * 44);
  });

  // Footer
  ctx.fillStyle = '#5C7A99';
  ctx.font = '500 20px "Noto Sans TC", "JetBrains Mono", monospace';
  ctx.fillText('Gesture Tree｜掌心聖誕 · Merry Christmas', W / 2, 1078);

  gColors.forEach((col, i) => {
    ctx.beginPath();
    ctx.arc(W / 2 - 42 + i * 28, 1112, 7, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: W,
    height: H,
  };
}
