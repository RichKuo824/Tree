/**
 * Generates a portrait 1200 x 1500 PNG Christmas card combining:
 * - Current theme backdrop & decorative four-color borders
 * - Live snapshot of the 3D tree canvas (no toolbar / side panels)
 * - Saved wish (safely drawn as plain text with Traditional Chinese & emoji wrapping)
 * - Warm Christmas blessing
 */

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 1500;

const CARD_THEMES = {
  classic: {
    bgTop: '#FFFFFF',
    bgMid: '#F0F7FF',
    bgBottom: '#DCEBFF',
    border: 'rgba(66, 133, 244, 0.25)',
    ink: '#102A43',
    sub: '#3E5C76',
    muted: '#627D98',
    wishBg: 'rgba(255, 255, 255, 0.86)',
    wishBorder: 'rgba(66, 133, 244, 0.26)',
    dots: ['#4285F4', '#EA4335', '#FBBC05', '#34A853'],
    snow: 'rgba(110, 165, 232, 0.35)',
    halo: 'rgba(255, 255, 255, 0.72)',
    blessing: '願這個冬天溫暖閃亮，每一天都寫出沒有 Bug 的美好故事 ✨',
  },
  champagne: {
    bgTop: '#FFFDF8',
    bgMid: '#FAF1DF',
    bgBottom: '#EBD9B7',
    border: 'rgba(196, 146, 62, 0.35)',
    ink: '#3B2A1A',
    sub: '#6B5238',
    muted: '#8F7355',
    wishBg: 'rgba(255, 250, 240, 0.88)',
    wishBorder: 'rgba(196, 146, 62, 0.34)',
    dots: ['#E6B85C', '#D49A52', '#F3D796', '#4C6B58'],
    snow: 'rgba(204, 160, 82, 0.32)',
    halo: 'rgba(255, 248, 224, 0.7)',
    blessing: '願星光與香檳般的暖意，照亮你的每一個聖誕願望 🥂✨',
  },
  aurora: {
    bgTop: '#061529',
    bgMid: '#0D2A4A',
    bgBottom: '#081A33',
    border: 'rgba(92, 225, 230, 0.34)',
    ink: '#EAF6FF',
    sub: '#B8DCF2',
    muted: '#82A8C9',
    wishBg: 'rgba(12, 34, 62, 0.78)',
    wishBorder: 'rgba(92, 225, 230, 0.32)',
    dots: ['#42E8F5', '#9B8CFF', '#34F5B5', '#6CB8FF'],
    snow: 'rgba(205, 238, 255, 0.48)',
    halo: 'rgba(56, 200, 195, 0.22)',
    blessing: '願極光般的奇蹟與平靜，陪伴你度過最溫柔的平安夜 🌌❄️',
  },
};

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

/**
 * Splits text into visual grapheme clusters so CJK + emoji never split mid-character.
 */
function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Wraps plain text accurately inside maxWidth for Chinese & emoji strings.
 */
function wrapText(ctx, text, maxWidth, maxLines = 3) {
  const cleaned = String(text || '').replace(/\r?\n/g, ' ').trim();
  if (!cleaned) return [];
  const chars = splitGraphemes(cleaned);
  const lines = [];
  let current = '';

  for (let i = 0; i < chars.length; i += 1) {
    const next = current + chars[i];
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = chars[i];
      if (lines.length === maxLines - 1) {
        // Fill last allowed line with ellipsis if overflowed
        let tail = current;
        for (let j = i + 1; j < chars.length; j += 1) {
          const cand = tail + chars[j];
          if (ctx.measureText(cand + '…').width > maxWidth) {
            lines.push(tail + '…');
            return lines;
          }
          tail = cand;
        }
        lines.push(tail);
        return lines;
      }
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateChristmasCard({
  treeCanvas,
  themeId = 'classic',
  wishText = '',
  ornamentCount = 0,
}) {
  const palette = CARD_THEMES[themeId] || CARD_THEMES.classic;
  const out = document.createElement('canvas');
  out.width = CARD_WIDTH;
  out.height = CARD_HEIGHT;
  const ctx = out.getContext('2d');

  // 1. Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
  bg.addColorStop(0, palette.bgTop);
  bg.addColorStop(0.54, palette.bgMid);
  bg.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Subtle aurora accents for night theme
  if (themeId === 'aurora') {
    const g1 = ctx.createRadialGradient(260, 260, 20, 260, 260, 560);
    g1.addColorStop(0, 'rgba(52, 245, 181, 0.22)');
    g1.addColorStop(1, 'rgba(52, 245, 181, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    const g2 = ctx.createRadialGradient(960, 320, 20, 960, 320, 520);
    g2.addColorStop(0, 'rgba(155, 140, 255, 0.22)');
    g2.addColorStop(1, 'rgba(155, 140, 255, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }

  // 2. Soft halo behind tree area
  const halo = ctx.createRadialGradient(600, 620, 60, 600, 620, 440);
  halo.addColorStop(0, palette.halo);
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 180, CARD_WIDTH, 900);

  // 3. Delicate snowflakes & code brackets in corners
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const snowSpots = [
    [120, 180, 34, '❄'],
    [1080, 200, 30, '❄'],
    [180, 420, 22, '✦'],
    [1020, 460, 24, '✦'],
    [135, 760, 26, '❄'],
    [1065, 810, 28, '❄'],
    [230, 960, 20, '✦'],
    [970, 975, 22, '✦'],
  ];
  ctx.fillStyle = palette.snow;
  snowSpots.forEach(([x, y, sz, glyph]) => {
    ctx.font = `${sz}px "Noto Sans TC", "Segoe UI Emoji", sans-serif`;
    ctx.fillText(glyph, x, y);
  });

  // Subtle corner code brackets
  ctx.font = '600 42px "JetBrains Mono", ui-monospace, monospace';
  ctx.globalAlpha = themeId === 'aurora' ? 0.36 : 0.25;
  ctx.fillStyle = palette.dots[0];
  ctx.fillText('{', 98, 114);
  ctx.fillStyle = palette.dots[1];
  ctx.fillText('}', 1102, 114);
  ctx.fillStyle = palette.dots[2];
  ctx.fillText('[', 98, 1386);
  ctx.fillStyle = palette.dots[3];
  ctx.fillText(']', 1102, 1386);
  ctx.restore();

  // 4. Outer crisp card frame
  drawRoundedRect(ctx, 48, 48, CARD_WIDTH - 96, CARD_HEIGHT - 96, 40);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Top 4-color accent dots
  const dotY = 114;
  palette.dots.forEach((col, i) => {
    ctx.beginPath();
    ctx.arc(564 + i * 24, dotY, 7, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
  });

  // 5. Header Typography
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.ink;
  ctx.font = '800 58px "Plus Jakarta Sans", "Noto Sans TC", sans-serif';
  ctx.fillText('Gesture Tree', 600, 186);

  ctx.fillStyle = palette.sub;
  ctx.font = '500 26px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText('掌心聖誕 · Merry Christmas', 600, 232);

  // 6. Draw live 3D tree snapshot preserving aspect ratio (NO UI / toolbar!)
  if (treeCanvas && treeCanvas.width > 0 && treeCanvas.height > 0) {
    const targetBoxX = 110;
    const targetBoxY = 258;
    const targetBoxW = CARD_WIDTH - 220; // 980
    const targetBoxH = 740;

    const srcRatio = treeCanvas.width / treeCanvas.height;
    const boxRatio = targetBoxW / targetBoxH;

    let drawW = targetBoxW;
    let drawH = targetBoxH;
    if (srcRatio > boxRatio) {
      drawH = targetBoxW / srcRatio;
    } else {
      drawW = targetBoxH * srcRatio;
    }
    const drawX = targetBoxX + (targetBoxW - drawW) / 2;
    const drawY = targetBoxY + (targetBoxH - drawH) / 2;

    ctx.drawImage(treeCanvas, drawX, drawY, drawW, drawH);
  }

  // 7. Wish card container
  const boxX = 104;
  const boxY = 1020;
  const boxW = CARD_WIDTH - 208; // 992
  const boxH = 266;

  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 30);
  ctx.fillStyle = palette.wishBg;
  ctx.fill();
  ctx.strokeStyle = palette.wishBorder;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Accent bar inside wish card
  palette.dots.forEach((col, i) => {
    drawRoundedRect(ctx, 540 + i * 32, boxY + 28, 24, 6, 3);
    ctx.fillStyle = col;
    ctx.fill();
  });

  const cleanWish = String(wishText || '').trim();
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.muted;
  ctx.font = '700 22px "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  ctx.fillText(cleanWish ? '寄出的聖誕願望' : '聖誕祝福', 600, boxY + 68);

  if (cleanWish) {
    ctx.fillStyle = palette.ink;
    ctx.font = '700 34px "Noto Sans TC", "Apple Color Emoji", "Segoe UI Emoji", "Microsoft JhengHei", sans-serif';
    const lines = wrapText(ctx, `「${cleanWish}」`, boxW - 104, 3);
    const lineHeight = 50;
    const startY = boxY + 132 - ((lines.length - 1) * lineHeight) / 2 + 12;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 600, startY + idx * lineHeight);
    });
  } else {
    ctx.fillStyle = palette.ink;
    ctx.font = '700 30px "Noto Sans TC", "Apple Color Emoji", "Segoe UI Emoji", "Microsoft JhengHei", sans-serif';
    const defaultLines = wrapText(ctx, palette.blessing, boxW - 110, 2);
    defaultLines.forEach((line, idx) => {
      ctx.fillText(line, 600, boxY + 134 + idx * 46);
    });
  }

  // Secondary blessing below wish
  if (cleanWish) {
    ctx.fillStyle = palette.sub;
    ctx.font = '500 22px "Noto Sans TC", "Apple Color Emoji", "Segoe UI Emoji", "Microsoft JhengHei", sans-serif';
    const bLines = wrapText(ctx, palette.blessing, boxW - 96, 2);
    bLines.forEach((line, idx) => {
      ctx.fillText(line, 600, boxY + 216 + idx * 30);
    });
  }

  // 8. Footer metadata
  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;
  ctx.fillStyle = palette.muted;
  ctx.font = '500 21px "JetBrains Mono", "Noto Sans TC", monospace';
  const metaText =
    ornamentCount > 0
      ? `${dateStr} · 掛上 ${ornamentCount} 個飾品 · Gesture Tree`
      : `${dateStr} · Gesture Tree｜掌心聖誕`;
  ctx.fillText(metaText, 600, 1362);

  // Subtle decorative bottom 4-color bar
  palette.dots.forEach((col, i) => {
    drawRoundedRect(ctx, 512 + i * 46, 1396, 36, 6, 3);
    ctx.fillStyle = col;
    ctx.fill();
  });

  return {
    dataUrl: out.toDataURL('image/png'),
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  };
}
