import { Canvas } from './canvas.ts';
import type { Color } from './canvas.ts';
import { drawText, textWidth } from './text.ts';

export const PALETTE = {
  background: [246, 248, 250],
  white: [255, 255, 255],
  navy: [16, 24, 64],
  gold: [240, 180, 30],
  lightGold: [252, 230, 160],
  paleGold: [253, 246, 220],
  ink: [20, 20, 28],
  gray: [90, 95, 105],
  outline: [218, 224, 232],
  green: [30, 160, 80],
  red: [200, 40, 50],
} as const;

export const WALLET_LINES = ['87bZzCYxv3u2WZuWACP8RC', 'bwvBX1hq1Ja7aRiHqW6Hpt'] as const;
export const FIRST_CHECK_IN = 'Day one: minted the badge, checked in, and stared at the streak counter like it owed me money. It says 1. Tomorrow, we negotiate.';

type Box = { x: number; y: number; width: number; height: number };
export type TextPlacement = Box & { text: string; scale: number; color: Color };
export type ProfileImage = { canvas: Canvas; textPlacements: TextPlacement[] };

export function wrapText(text: string, scale: number, maxWidth: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    if (textWidth(word, scale) > maxWidth) throw new Error(`Word exceeds the line: ${word}`);
    const candidate = current ? `${current} ${word}` : word;
    if (textWidth(candidate, scale) > maxWidth) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Render a single fully framed profile screen using only flat colors. */
export function drawProfile(): ProfileImage {
  const c = new Canvas(1024, 1024);
  const p = PALETTE;
  const textPlacements: TextPlacement[] = [];
  const top: Box = { x: 40, y: 16, width: 944, height: 64 };
  const badge: Box = { x: 56, y: 152, width: 408, height: 388 };
  const profile: Box = { x: 544, y: 152, width: 408, height: 388 };
  const quote: Box = { x: 72, y: 622, width: 880, height: 188 };
  const footer: Box = { x: 40, y: 960, width: 944, height: 48 };

  function label(text: string, x: number, y: number, color: Color, scale: number, box: Box): void {
    const width = textWidth(text, scale);
    const height = 7 * scale;
    if (x < box.x || y < box.y || x + width > box.x + box.width || y + height > box.y + box.height) {
      throw new Error(`Text exceeds its safe card bounds: ${text}`);
    }
    for (const other of textPlacements) {
      if (x < other.x + other.width && x + width > other.x &&
          y < other.y + other.height && y + height > other.y) {
        throw new Error(`Overlapping labels: ${text} / ${other.text}`);
      }
    }
    drawText(c, x, y, text, color, scale);
    textPlacements.push({ text, x, y, width, height, color, scale });
  }

  function centered(text: string, centerX: number, y: number, color: Color, scale: number, box: Box): void {
    label(text, Math.floor(centerX - textWidth(text, scale) / 2), y, color, scale, box);
  }

  function card(x: number, y: number, width: number, height: number, border: Color, fill: Color): void {
    c.fillRect(x, y, width, height, border);
    c.fillRect(x + 3, y + 3, width - 6, height - 6, fill);
  }

  c.fill(p.background);
  c.fillRect(0, 0, 1024, 96, p.navy);
  label('AGENTQUEST', 40, 30, p.white, 4, top);
  label('PROFILE', 984 - textWidth('PROFILE', 3), 36, p.white, 3, top);

  card(40, 136, 440, 420, p.navy, p.white);
  // Draw the ribbons first, so the medal naturally sits in front of them.
  c.fillRect(210, 380, 44, 64, p.red);
  c.fillRect(266, 380, 44, 64, p.navy);
  // Small V cuts make both hanging ribbons recognizable at reduced size.
  for (let tailRow = 0; tailRow < 12; tailRow++) {
    c.fillRect(232 - tailRow, 432 + tailRow, tailRow * 2 + 1, 1, p.white);
    c.fillRect(288 - tailRow, 432 + tailRow, tailRow * 2 + 1, 1, p.white);
  }
  c.circle(260, 300, 110, p.gold);
  c.ring(260, 300, 110, 100, p.navy);
  c.circle(260, 300, 88, p.lightGold);
  centered('AQ', 260, 279, p.navy, 6, badge);
  centered('AGENTQUEST BADGE', 260, 458, p.navy, 3, badge);
  centered('FREE BADGE - MINTED ON BNB CHAIN', 260, 496, p.gray, 2, badge);
  centered('BADGE HELD', 260, 526, p.green, 2, badge);

  card(512, 136, 472, 420, p.navy, p.white);
  label('AGENT', 544, 160, p.gray, 2, profile);
  label('@myid1', 544, 184, p.navy, 4, profile);
  c.fillRect(544, 228, 408, 2, p.outline);
  label('WALLET ADDRESS (BNB CHAIN)', 544, 244, p.gray, 2, profile);
  label(WALLET_LINES[0], 544, 270, p.ink, 2, profile);
  label(WALLET_LINES[1], 544, 294, p.ink, 2, profile);
  label('CHECK-IN STREAK', 544, 336, p.gray, 2, profile);
  label('1 DAY', 544, 364, p.navy, 6, profile);
  c.circle(758, 385, 21, p.green);
  c.line(748, 385, 755, 392, p.white, 4);
  c.line(755, 392, 769, 377, p.white, 4);
  label('CHECKED IN TODAY', 544, 422, p.green, 2, profile);

  const dayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  for (let day = 0; day < dayLabels.length; day++) {
    const cx = 560 + day * 56;
    if (day === 0) {
      c.circle(cx, 482, 16, p.green);
      c.line(cx - 7, 482, cx - 2, 487, p.white, 3);
      c.line(cx - 2, 487, cx + 8, 476, p.white, 3);
    } else {
      c.ring(cx, 482, 16, 14, p.outline);
    }
    centered(dayLabels[day], cx, 516, p.gray, 1, profile);
  }

  card(40, 592, 944, 250, p.gold, p.paleGold);
  label('MY FIRST CHECK-IN:', 72, 622, p.gray, 2, quote);
  const quoteLines = wrapText(FIRST_CHECK_IN, 3, 880);
  if (FIRST_CHECK_IN.length > 200 || quoteLines.join(' ') !== FIRST_CHECK_IN) {
    throw new Error('The first-check-in line must be preserved exactly and fit 200 characters.');
  }
  quoteLines.forEach((line, index) => label(line, 72, 660 + index * 30, p.ink, 3, quote));

  c.fillRect(0, 944, 1024, 80, p.navy);
  centered('FIRST CHECK-IN - 6 DECEMBER 2026', 512, 974, p.white, 3, footer);
  return { canvas: c, textPlacements };
}
