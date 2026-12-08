import { AvatarConfig, LevelElement } from '../types';

/**
 * Game Boy DMG-01 4-shade green pixel palette for Cubio Retro.
 */
export const RETRO_PALETTE = {
  lightest: '#9bbc0f',
  light: '#8bac0f',
  dark: '#306230',
  darkest: '#0f380f',
} as const;

export type RetroBossVariant =
  | 'slime_king'
  | 'cave_golem'
  | 'circuit_tank'
  | 'nimbus_wraith'
  | 'cartridge_overlord';

function snapPx(val: number, unit = 3): number {
  return Math.round(val / unit) * unit;
}

// Cached 4x4 LCD pixel grid overlay pattern (single fillRect per frame)
let retroLcdPatternCanvas: HTMLCanvasElement | null = null;
let retroLcdPattern: CanvasPattern | null = null;

function getRetroLcdPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  if (!retroLcdPatternCanvas) {
    retroLcdPatternCanvas = document.createElement('canvas');
    retroLcdPatternCanvas.width = 4;
    retroLcdPatternCanvas.height = 4;
    const pctx = retroLcdPatternCanvas.getContext('2d');
    if (pctx) {
      pctx.clearRect(0, 0, 4, 4);
      pctx.fillStyle = 'rgba(15, 56, 15, 0.08)';
      pctx.fillRect(0, 3, 4, 1);
      pctx.fillRect(3, 0, 1, 3);
      retroLcdPattern = ctx.createPattern(retroLcdPatternCanvas, 'repeat');
    }
  }
  return retroLcdPattern || (retroLcdPatternCanvas ? ctx.createPattern(retroLcdPatternCanvas, 'repeat') : null);
}

export function drawRetroBackground(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  parallaxX: number,
  alpha = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;

  // Classic Game Boy olive-green screen backdrop
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Subtle horizontal dot-matrix sky band
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.globalAlpha = alpha * 0.25;
  ctx.fillRect(0, Math.floor(canvasHeight * 0.62), canvasWidth, canvasHeight);
  ctx.globalAlpha = alpha;

  // Pixel sun / moon disc
  const sunX = snapPx(canvasWidth * 0.78, 4);
  const sunY = snapPx(84, 4);
  const px = 4;
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(sunX - px * 4, sunY - px * 5, px * 8, px * 10);
  ctx.fillRect(sunX - px * 5, sunY - px * 4, px * 10, px * 8);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(sunX - px * 2, sunY - px * 3, px * 4, px * 6);
  ctx.fillRect(sunX - px * 3, sunY - px * 2, px * 6, px * 4);

  // Pixel blocky clouds (DMG-01 stepped sprites)
  ctx.fillStyle = RETRO_PALETTE.light;
  for (let i = 0; i < 6; i++) {
    const cx = snapPx((((parallaxX * 0.5 + i * 320) % (canvasWidth + 360)) - 120), 4);
    const cy = snapPx(68 + (i % 3) * 42, 4);
    ctx.fillRect(cx + 12, cy, 48, 12);
    ctx.fillRect(cx + 4, cy + 8, 64, 12);
    ctx.fillRect(cx, cy + 16, 72, 8);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(cx, cy + 24, 72, 4);
    ctx.fillStyle = RETRO_PALETTE.light;
  }

  // Pixelated distant cartridge mountains & castle silhouettes
  for (let i = 0; i < 8; i++) {
    const bx = snapPx((((parallaxX * 0.8 + i * 240) % (canvasWidth + 320)) - 100), 4);
    const bh = snapPx(84 + ((i * 37) % 64), 4);
    const bw = 160;
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(bx, canvasHeight - bh, bw, bh);
    ctx.fillRect(bx + 24, canvasHeight - bh - 20, bw - 48, 20);
    ctx.fillRect(bx + 52, canvasHeight - bh - 36, bw - 104, 16);
    // Crisp dark pixel shadow trim
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.globalAlpha = alpha * 0.35;
    ctx.fillRect(bx + bw - 16, canvasHeight - bh, 16, bh);
    ctx.fillRect(bx + 24, canvasHeight - bh - 20, bw - 48, 4);
    ctx.globalAlpha = alpha;
  }

  ctx.restore();
}

export function drawRetroLcdOverlay(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number
) {
  const pattern = getRetroLcdPattern(ctx);
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  ctx.restore();
}

// Fast LRU sprite pixelizer for any generic element, enemy, pet, or prop into 4-shade DMG green pixel art
interface RetroSpriteEntry {
  canvas: HTMLCanvasElement;
  frameBucket: number;
  w: number;
  h: number;
}
const MAX_RETRO_SPRITES = 260;
const retroPixelSpriteCache = new Map<string, RetroSpriteEntry>();
let retroScratchCanvas: HTMLCanvasElement | null = null;
let retroScratchCtx: CanvasRenderingContext2D | null = null;
let retroTinyCanvas: HTMLCanvasElement | null = null;
let retroTinyCtx: CanvasRenderingContext2D | null = null;

export function drawWithRetroPixelSprite(
  ctx: CanvasRenderingContext2D,
  cacheKey: string,
  drawX: number,
  drawY: number,
  w: number,
  h: number,
  pad: number,
  frameBucket: number,
  drawSourceFn: (octx: CanvasRenderingContext2D) => void,
  pixelSize = 3
): boolean {
  if (typeof document === 'undefined') return false;
  const cw = Math.ceil(w + pad * 2);
  const ch = Math.ceil(h + pad * 2);
  if (cw < 4 || ch < 4 || cw > 420 || ch > 420) return false;

  let entry = retroPixelSpriteCache.get(cacheKey);
  if (entry) {
    retroPixelSpriteCache.delete(cacheKey);
    retroPixelSpriteCache.set(cacheKey, entry);
  }

  if (!entry || entry.frameBucket !== frameBucket || entry.w !== cw || entry.h !== ch) {
    if (!retroScratchCanvas) {
      retroScratchCanvas = document.createElement('canvas');
      retroScratchCanvas.width = 256;
      retroScratchCanvas.height = 256;
      retroScratchCtx = retroScratchCanvas.getContext('2d');
      retroTinyCanvas = document.createElement('canvas');
      retroTinyCanvas.width = 128;
      retroTinyCanvas.height = 128;
      retroTinyCtx = retroTinyCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!retroScratchCanvas || !retroScratchCtx || !retroTinyCanvas || !retroTinyCtx) return false;
    if (retroScratchCanvas.width < cw) retroScratchCanvas.width = Math.min(420, Math.max(256, cw));
    if (retroScratchCanvas.height < ch) retroScratchCanvas.height = Math.min(420, Math.max(256, ch));

    const pw = Math.max(4, Math.ceil(cw / pixelSize));
    const ph = Math.max(4, Math.ceil(ch / pixelSize));
    if (retroTinyCanvas.width < pw) retroTinyCanvas.width = Math.max(128, pw);
    if (retroTinyCanvas.height < ph) retroTinyCanvas.height = Math.max(128, ph);

    const octx = retroScratchCtx;
    octx.clearRect(0, 0, cw, ch);
    octx.save();
    octx.translate(pad - drawX, pad - drawY);
    drawSourceFn(octx);
    octx.restore();

    const tctx = retroTinyCtx;
    tctx.clearRect(0, 0, pw, ph);
    tctx.imageSmoothingEnabled = false;
    tctx.drawImage(retroScratchCanvas, 0, 0, cw, ch, 0, 0, pw, ph);

    const img = tctx.getImageData(0, 0, pw, ph);
    const data = img.data;
    const len = data.length;
    for (let i = 0; i < len; i += 4) {
      const a = data[i + 3];
      if (a < 64) {
        data[i + 3] = 0;
        continue;
      }
      data[i + 3] = 255;
      const luma = (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) >> 8;
      if (luma < 68) {
        data[i] = 15;
        data[i + 1] = 56;
        data[i + 2] = 15;
      } else if (luma < 134) {
        data[i] = 48;
        data[i + 1] = 98;
        data[i + 2] = 48;
      } else if (luma < 198) {
        data[i] = 139;
        data[i + 1] = 172;
        data[i + 2] = 15;
      } else {
        data[i] = 155;
        data[i + 1] = 188;
        data[i + 2] = 15;
      }
    }
    tctx.putImageData(img, 0, 0);

    if (!entry) {
      if (retroPixelSpriteCache.size >= MAX_RETRO_SPRITES) {
        const oldest = retroPixelSpriteCache.keys().next().value;
        if (oldest) retroPixelSpriteCache.delete(oldest);
      }
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      entry = { canvas: c, frameBucket, w: cw, h: ch };
      retroPixelSpriteCache.set(cacheKey, entry);
    } else {
      entry.frameBucket = frameBucket;
      if (entry.canvas.width !== cw || entry.canvas.height !== ch) {
        entry.canvas.width = cw;
        entry.canvas.height = ch;
        entry.w = cw;
        entry.h = ch;
      }
    }
    const sctx = entry.canvas.getContext('2d');
    if (sctx) {
      sctx.clearRect(0, 0, cw, ch);
      sctx.imageSmoothingEnabled = false;
      sctx.drawImage(retroTinyCanvas, 0, 0, pw, ph, 0, 0, cw, ch);
    }
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(entry.canvas, Math.round(drawX - pad), Math.round(drawY - pad));
  ctx.restore();
  return true;
}

export function drawRetroGroundOrGrass(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height' | 'type'>,
  simplifyDetail = false
) {
  const x = Math.round(elem.x);
  const y = Math.round(elem.y);
  const w = Math.round(elem.width);
  const h = Math.round(elem.height);
  const isGrass = elem.type === 'grass';

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Base block fill
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x, y, w, h);

  // Pixel brick / stone grid texture
  if (!simplifyDetail) {
    ctx.fillStyle = RETRO_PALETTE.light;
    const step = 16;
    for (let by = y + (isGrass ? 16 : 6); by < y + h - 4; by += step) {
      const rowOffset = ((Math.floor((by - y) / step) % 2) * 8);
      for (let bx = x + 4 + rowOffset; bx < x + w - 8; bx += step) {
        ctx.fillRect(bx, by, 6, 4);
      }
    }
    ctx.fillStyle = RETRO_PALETTE.darkest;
    for (let by = y + (isGrass ? 20 : 12); by < y + h - 4; by += step) {
      ctx.fillRect(x + 2, by, Math.max(0, w - 4), 2);
    }
  }

  if (isGrass) {
    const topH = Math.min(h, 14);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, topH);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x, y, w, 4);
    // Stepped pixel blades along top edge
    if (!simplifyDetail) {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      for (let gx = x; gx < x + w - 4; gx += 12) {
        ctx.fillRect(gx + 3, y + topH - 3, 6, 3);
      }
    }
  } else {
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, 4);
  }

  // Crisp 2px pixel outline
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
  ctx.restore();
}

export function drawRetroPlatform(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height' | 'type' | 'moveAxis' | 'moveRange'>,
  opts?: {
    isMoving?: boolean;
    isBroken?: boolean;
    isShaking?: boolean;
    initialX?: number;
    initialY?: number;
    shakeX?: number;
    shakeY?: number;
    opacity?: number;
  }
) {
  const x = Math.round(elem.x + (opts?.shakeX || 0));
  const y = Math.round(elem.y + (opts?.shakeY || 0));
  const w = Math.round(elem.width);
  const h = Math.round(elem.height);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (opts?.isMoving && opts.initialX !== undefined && opts.initialY !== undefined) {
    const range = Math.max(16, elem.moveRange ?? 120);
    const axis = elem.moveAxis || 'horizontal';
    const rcx = Math.round(opts.initialX + w / 2);
    const rcy = Math.round(opts.initialY + h / 2);
    ctx.fillStyle = RETRO_PALETTE.dark;
    if (axis === 'vertical') {
      for (let py = rcy - range; py <= rcy + range; py += 10) {
        ctx.fillRect(rcx - 1, py, 3, 4);
      }
    } else {
      for (let px = rcx - range; px <= rcx + range; px += 10) {
        ctx.fillRect(px, rcy - 1, 4, 3);
      }
    }
  }

  if (opts?.isBroken && opts.initialX !== undefined && opts.initialY !== undefined) {
    ctx.strokeStyle = RETRO_PALETTE.dark;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(Math.round(opts.initialX), Math.round(opts.initialY), w, h);
    ctx.restore();
    return;
  }

  if (opts?.opacity !== undefined) ctx.globalAlpha = opts.opacity;

  ctx.fillStyle = elem.type === 'crumble' ? RETRO_PALETTE.light : RETRO_PALETTE.dark;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = opts?.isMoving ? RETRO_PALETTE.lightest : RETRO_PALETTE.light;
  ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 5);

  // Rivet pixel dots
  ctx.fillStyle = RETRO_PALETTE.darkest;
  for (let rx = x + 6; rx < x + w - 6; rx += 14) {
    ctx.fillRect(rx, y + Math.floor(h * 0.5), 3, 3);
  }

  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
  ctx.restore();
}

export function drawRetroSpikes(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height' | 'spikeDir'>
) {
  const x = Math.round(elem.x);
  const y = Math.round(elem.y);
  const w = Math.round(elem.width);
  const h = Math.round(elem.height);
  const dir = elem.spikeDir || 'up';
  const toothSize = 16;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (dir === 'up' || dir === 'down') {
    const count = Math.max(1, Math.round(w / toothSize));
    const sw = w / count;
    for (let i = 0; i < count; i++) {
      const tx = Math.round(x + i * sw);
      const tw = Math.max(6, Math.round(sw));
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const ratio = (steps - s) / steps;
        const bw = Math.max(2, Math.round(tw * ratio));
        const bx = tx + Math.floor((tw - bw) / 2);
        const bh = Math.max(2, Math.ceil(h / steps));
        const by = dir === 'up' ? y + h - Math.round(((s + 1) / steps) * h) : y + Math.round((s / steps) * h);
        ctx.fillStyle = s >= steps - 1 ? RETRO_PALETTE.lightest : s === 0 ? RETRO_PALETTE.darkest : RETRO_PALETTE.dark;
        ctx.fillRect(bx, by, bw, bh);
      }
    }
  } else {
    const count = Math.max(1, Math.round(h / toothSize));
    const sh = h / count;
    for (let i = 0; i < count; i++) {
      const ty = Math.round(y + i * sh);
      const th = Math.max(6, Math.round(sh));
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const ratio = (steps - s) / steps;
        const bh = Math.max(2, Math.round(th * ratio));
        const by = ty + Math.floor((th - bh) / 2);
        const bw = Math.max(2, Math.ceil(w / steps));
        const bx = dir === 'left' ? x + w - Math.round(((s + 1) / steps) * w) : x + Math.round((s / steps) * w);
        ctx.fillStyle = s >= steps - 1 ? RETRO_PALETTE.lightest : s === 0 ? RETRO_PALETTE.darkest : RETRO_PALETTE.dark;
        ctx.fillRect(bx, by, bw, bh);
      }
    }
  }
  ctx.restore();
}

export function drawRetroSpring(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height'>
) {
  const x = Math.round(elem.x);
  const y = Math.round(elem.y);
  const w = Math.round(elem.width);
  const h = Math.round(elem.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Base plate
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(x + 2, y + h - 7, w - 4, 7);
  // Zig-zag pixel coil
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x + Math.floor(w * 0.28), y + 9, Math.max(6, Math.floor(w * 0.44)), Math.max(4, h - 16));
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(x + Math.floor(w * 0.34), y + 12, Math.max(4, Math.floor(w * 0.32)), 3);
  // Top pad
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(x, y, w, 9);
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x + 2, y + 6, w - 4, 3);
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, w - 2, 8);
  ctx.restore();
}

export function drawRetroCoin(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height'>,
  animSec: number
) {
  const spin = Math.abs(Math.cos(animSec * 4.5));
  const w = Math.max(6, Math.round(elem.width * (0.35 + spin * 0.65)));
  const h = Math.round(elem.height);
  const x = Math.round(elem.x + (elem.width - w) / 2);
  const y = Math.round(elem.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(x + 2, y, Math.max(2, w - 4), h);
  ctx.fillRect(x, y + 2, w, Math.max(2, h - 4));
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 4));
  if (w >= 10) {
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 4, y + 4, Math.max(2, w - 8), Math.max(2, h - 8));
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(Math.round(x + w / 2 - 1), y + 6, 3, Math.max(2, h - 12));
  }
  ctx.restore();
}

export function drawRetroGoalStand(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height'>,
  animSec: number
) {
  const x = Math.round(elem.x);
  const y = Math.round(elem.y);
  const w = Math.round(elem.width);
  const h = Math.round(elem.height);
  const wave = Math.round(Math.sin(animSec * 5) * 2);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Pole & pixel base
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(x + 4, y, 5, h);
  ctx.fillRect(x, y + h - 8, 14, 8);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(x + 3, y - 4, 7, 6);
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 3, y - 4, 7, 6);

  // Checkered pixel flag banner
  const fw = Math.max(22, w - 10);
  const fh = 18;
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x + 9, y + 4 + wave, fw, fh);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(x + 12, y + 7 + wave, 6, 6);
  ctx.fillRect(x + 18, y + 13 + wave, 6, 6);
  if (fw > 24) {
    ctx.fillRect(x + 24, y + 7 + wave, 6, 6);
  }
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 9, y + 4 + wave, fw, fh);
  ctx.restore();
}

export function drawRetroCheckpoint(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height'>,
  reached: boolean
) {
  const x = Math.round(elem.x);
  const y = Math.round(elem.y);
  const w = Math.round(elem.width);
  const h = Math.round(elem.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(x + 6, y, 4, h);
  ctx.fillRect(x + 2, y + h - 6, 12, 6);
  const fy = reached ? y + 4 : y + Math.floor(h * 0.48);
  ctx.fillStyle = reached ? RETRO_PALETTE.lightest : RETRO_PALETTE.dark;
  ctx.fillRect(x + 10, fy, Math.max(14, w - 10), 14);
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 10, fy, Math.max(14, w - 10), 14);
  ctx.restore();
}

export function drawRetroPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  channel: 'A' | 'B' | 'C' | 'D' = 'A',
  animSec = 0,
  cooldownRatio = 0
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const cx = Math.round(rx + rw / 2);
  const cy = Math.round(ry + rh / 2);
  const blink = Math.floor(animSec * 6) % 2 === 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(rx + 2, ry, rw - 4, rh);
  ctx.fillRect(rx, ry + 3, rw, rh - 6);

  ctx.fillStyle = blink ? RETRO_PALETTE.light : RETRO_PALETTE.dark;
  ctx.fillRect(rx + 4, ry + 4, Math.max(4, rw - 8), Math.max(4, rh - 8));

  ctx.fillStyle = blink ? RETRO_PALETTE.dark : RETRO_PALETTE.lightest;
  ctx.fillRect(rx + 8, ry + 10, Math.max(4, rw - 16), Math.max(4, rh - 20));

  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(cx - 4, cy - 6, 8, 12);

  if (cooldownRatio > 0.01) {
    const barW = Math.max(4, Math.round((rw - 4) * (1 - cooldownRatio)));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(rx + 2, ry - 6, barW, 3);
  }

  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(cx - 6, ry - 12, 12, 10);
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(cx - 6, ry - 12, 12, 10);
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.font = 'bold 8px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(channel, cx, ry - 7);
  ctx.restore();
}

export function drawRetroWaterZone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const waveOffset = Math.floor(animSec * 6) % 8;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(48, 98, 48, 0.45)';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  for (let wx = rx; wx < rx + rw - 4; wx += 12) {
    const wy = ry + (((wx + waveOffset * 3) % 16) < 8 ? 0 : 3);
    ctx.fillRect(wx, wy, 8, 3);
  }
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(rx, ry + 5, rw, 2);
  ctx.restore();
}

export function drawRetroLavaZone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const flip = Math.floor(animSec * 5) % 2 === 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(rx, ry, rw, 8);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  for (let lx = rx + (flip ? 0 : 8); lx < rx + rw - 6; lx += 16) {
    ctx.fillRect(lx, ry + 2, 8, 4);
  }
  ctx.restore();
}

export function drawRetroAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: 'left' | 'right',
  squashX = 1,
  squashY = 1,
  _avatar?: AvatarConfig,
  gravityDir: 1 | -1 = 1
) {
  const sw = Math.max(8, Math.round(w * squashX));
  const sh = Math.max(8, Math.round(h * squashY));
  const dx = Math.round(x + (w - sw) / 2);
  const dy = Math.round(gravityDir === 1 ? y + h - sh : y);
  const px = Math.max(2, Math.round(sw / 10));

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Crisp pixel outline + lightest Game Boy body
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(dx, dy, sw, sh);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(dx + px, dy + px, sw - px * 2, sh - px * 2);
  // Side pixel shading
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(dx + px, dy + sh - px * 2, sw - px * 2, px);

  // Pixel eyes looking in movement direction
  const eyeShift = facing === 'right' ? px : -px;
  const eyeY = gravityDir === 1 ? dy + Math.round(sh * 0.34) : dy + Math.round(sh * 0.5);
  const eyeW = Math.max(2, px);
  const eyeH = Math.max(3, Math.round(sh * 0.22));
  const centerX = dx + Math.round(sw / 2) + eyeShift;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(centerX - px * 2, eyeY, eyeW, eyeH);
  ctx.fillRect(centerX + px, eyeY, eyeW, eyeH);
  // Pixel smile
  ctx.fillRect(centerX - px, eyeY + eyeH + px, px * 2, Math.max(2, Math.round(px * 0.8)));
  ctx.restore();
}

export function drawRetroUniqueBoss(
  ctx: CanvasRenderingContext2D,
  variant: RetroBossVariant | string | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number,
  hp: number,
  maxHp: number,
  facing: -1 | 1 = -1,
  hasKey = false,
  bossTitle?: string
) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  const cx = Math.round(rx + rw / 2);
  const cy = Math.round(ry + rh / 2);
  const stepFrame = Math.floor(animSec * 6) % 2;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (variant === 'slime_king') {
    // World 1-5: Giant Bouncing Pixel Slime King with pixel crown
    const wobble = stepFrame === 0 ? 0 : 3;
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx - wobble, ry + 12, rw + wobble * 2, rh - 12);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 4 - wobble, ry + 16, rw - 8 + wobble * 2, rh - 20);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(rx + 8, ry + 20, rw - 20, 8);
    // Crown
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 16, ry, 32, 12);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 16, ry - 4, 6, 4);
    ctx.fillRect(cx - 3, ry - 6, 6, 6);
    ctx.fillRect(cx + 10, ry - 4, 6, 4);
    // Angry eyes
    const es = facing * 4;
    ctx.fillRect(cx - 14 + es, cy + 2, 8, 8);
    ctx.fillRect(cx + 6 + es, cy + 2, 8, 8);
  } else if (variant === 'cave_golem') {
    // World 2-5: Quarry Titan Stone Golem
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx, ry + 6, rw, rh - 6);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(rx + 4, ry + 10, rw - 8, rh - 14);
    // Shoulder blocks + horns
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx - 6, ry + 18, 10, 26);
    ctx.fillRect(rx + rw - 4, ry + 18, 10, 26);
    ctx.fillRect(rx + 8, ry - 6, 10, 12);
    ctx.fillRect(rx + rw - 18, ry - 6, 10, 12);
    // Glowing pixel visor
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx + 12, ry + 24, rw - 24, 12);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 12 + facing * 4, ry + 27, 8, 6);
    ctx.fillRect(cx + 4 + facing * 4, ry + 27, 8, 6);
  } else if (variant === 'circuit_tank') {
    // World 3-5: Circuit Tank MK-II
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx + 10, ry + 6, rw - 20, rh - 22);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 14, ry + 10, rw - 28, rh - 28);
    // Cannon barrel pointing toward facing
    const barrelX = facing === 1 ? rx + rw - 14 : rx - 10;
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(barrelX, ry + 14, 24, 10);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(barrelX + (facing === 1 ? 18 : 2), ry + 16, 4, 6);
    // Tank treads with moving pixel studs
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx, ry + rh - 18, rw, 18);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    for (let tx = rx + 6 + stepFrame * 6; tx < rx + rw - 8; tx += 12) {
      ctx.fillRect(tx, ry + rh - 13, 6, 8);
    }
    // Cockpit eye
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 6, ry + 14, 12, 8);
  } else if (variant === 'nimbus_wraith') {
    // World 4-5: Hovering Nimbus Wraith
    const wingY = stepFrame === 0 ? ry + 12 : ry + 20;
    // Pixel bat/cloud wings
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(rx - 14, wingY, 16, 18);
    ctx.fillRect(rx + rw - 2, wingY, 16, 18);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(rx - 10, wingY + 4, 10, 8);
    ctx.fillRect(rx + rw, wingY + 4, 10, 8);
    // Floating phantom core
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx + 4, ry + 6, rw - 8, rh - 10);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 8, ry + 10, rw - 16, rh - 18);
    // Cyclops eye
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 10 + facing * 3, cy - 8, 20, 14);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 4 + facing * 5, cy - 5, 8, 8);
  } else {
    // World 5-5 & default Retro Boss: Cartridge Overlord
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx, ry + 8, rw, rh - 8);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(rx + 4, ry + 12, rw - 8, rh - 16);
    // Cartridge top notch + pixel crown
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 12, ry + 16, rw - 24, 22);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 20, ry - 4, 40, 12);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 14, ry + 20, 8, 10);
    ctx.fillRect(cx + 6, ry + 20, 8, 10);
    // Jagged pixel mouth
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 18, ry + rh - 22, 36, 10);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    for (let mx = cx - 12; mx <= cx + 8; mx += 10) {
      ctx.fillRect(mx, ry + rh - 22, 4, 10);
    }
  }

  // Retro pixel HP Bar + Boss Title
  const safeMax = Math.max(1, maxHp);
  const ratio = Math.max(0, Math.min(1, hp / safeMax));
  const barW = Math.max(60, rw + 16);
  const barX = Math.round(cx - barW / 2);
  const barY = ry - 18;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(barX, barY, barW, 8);
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(barX + 2, barY + 2, barW - 4, 4);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(barX + 2, barY + 2, Math.max(2, Math.round((barW - 4) * ratio)), 4);

  if (bossTitle) {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(bossTitle, cx, barY - 3);
  }

  if (hasKey) {
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 5, barY - (bossTitle ? 24 : 14), 10, 6);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - 5, barY - (bossTitle ? 24 : 14), 10, 6);
  }

  ctx.restore();
}
