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

export interface RetroBlockDrawOptions {
  animSec?: number;
  beatSec?: number;
  isSolid?: boolean;
  isToggled?: boolean;
  isActive?: boolean;
  isOpened?: boolean;
  isUnlocked?: boolean;
  doorUnlockProgress?: number;
  isCollected?: boolean;
  flashRatio?: number;
  dashCooldown?: boolean;
  spinAngle?: number;
  moveAxis?: 'horizontal' | 'vertical';
  moveRange?: number;
  initialX?: number;
  initialY?: number;
  isMoving?: boolean;
  isBroken?: boolean;
  isShaking?: boolean;
  shakeX?: number;
  shakeY?: number;
  opacity?: number;
  isReached?: boolean;
  portalCooldownRatio?: number;
  starNumber?: number;
  collectedCoins?: number;
  totalCoins?: number;
  isCoinHuntVault?: boolean;
  gravityPipeCollapsed?: boolean;
  gravityPipeBendY?: number;
  gravityPipeCrack?: number;
  trapdoorOpenRatio?: number;
  trapdoorRattleY?: number;
  windRange?: number;
  showEditorGuides?: boolean;
  avatar?: AvatarConfig;
  hatchProgress?: number;
}

function snapPx(val: number, unit = 4): number {
  return Math.round(val / unit) * unit;
}

// Sparse wide-pitch scanline pattern so Retro looks crisp with far less pixel clutter
let retroLcdPatternCanvas: HTMLCanvasElement | null = null;
let retroLcdPattern: CanvasPattern | null = null;

function getRetroLcdPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === 'undefined') return null;
  if (!retroLcdPatternCanvas) {
    retroLcdPatternCanvas = document.createElement('canvas');
    retroLcdPatternCanvas.width = 16;
    retroLcdPatternCanvas.height = 10;
    const pctx = retroLcdPatternCanvas.getContext('2d');
    if (pctx) {
      pctx.clearRect(0, 0, 16, 10);
      pctx.fillStyle = 'rgba(15, 56, 15, 0.032)';
      pctx.fillRect(0, 9, 16, 1);
      retroLcdPattern = ctx.createPattern(retroLcdPatternCanvas, 'repeat');
    }
  }
  return (
    retroLcdPattern ||
    (retroLcdPatternCanvas ? ctx.createPattern(retroLcdPatternCanvas, 'repeat') : null)
  );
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

  // Classic Game Boy olive-green screen backdrop (clean, low-clutter)
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Clean lower horizon band
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.globalAlpha = alpha * 0.22;
  ctx.fillRect(0, Math.floor(canvasHeight * 0.64), canvasWidth, canvasHeight);
  ctx.globalAlpha = alpha;

  // Bold clean stepped sun / moon disc (chunky, zero fine speckles)
  const sunX = snapPx(canvasWidth * 0.78, 8);
  const sunY = snapPx(84, 8);
  const u = 8;
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(sunX - u * 3, sunY - u * 3, u * 6, u * 6);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(sunX - u * 2, sunY - u * 2, u * 4, u * 4);

  // Spacious chunky clouds (fewer clouds, cleaner silhouettes)
  ctx.fillStyle = RETRO_PALETTE.light;
  for (let i = 0; i < 4; i++) {
    const cx = snapPx(((parallaxX * 0.45 + i * 380) % (canvasWidth + 420)) - 120, 8);
    const cy = snapPx(72 + (i % 2) * 48, 8);
    ctx.fillRect(cx + 16, cy, 56, 16);
    ctx.fillRect(cx, cy + 12, 88, 16);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.globalAlpha = alpha * 0.3;
    ctx.fillRect(cx, cy + 28, 88, 4);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = RETRO_PALETTE.light;
  }

  // Clean bold distant hills (wide silhouettes, minimal edge breaks)
  for (let i = 0; i < 6; i++) {
    const bx = snapPx(((parallaxX * 0.75 + i * 290) % (canvasWidth + 360)) - 120, 8);
    const bh = snapPx(80 + ((i * 37) % 56), 8);
    const bw = 200;
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(bx, canvasHeight - bh, bw, bh);
    ctx.fillRect(bx + 32, canvasHeight - bh - 24, bw - 64, 24);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.globalAlpha = alpha * 0.25;
    ctx.fillRect(bx + bw - 16, canvasHeight - bh, 16, bh);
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

// Crisp chunky sprite pixelizer for enemies & pets into 4-shade DMG green pixel art (pixelSize=6 for clean low-pixel look)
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
  pixelSize = 6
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
      if (a < 80) {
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

  // Smooth solid base block (no noisy brick confetti)
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x, y, w, h);

  // Wide subtle masonry courses (32px spacing for clean look)
  if (!simplifyDetail && h >= 28 && w >= 28) {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.globalAlpha = 0.28;
    const step = 32;
    for (let by = y + (isGrass ? 28 : 20); by < y + h - 8; by += step) {
      ctx.fillRect(x + 2, by, Math.max(0, w - 4), 2);
      const offset = Math.floor((by - y) / step) % 2 === 0 ? 16 : 0;
      for (let bx = x + 16 + offset; bx < x + w - 8; bx += step) {
        ctx.fillRect(bx, by - step + 2, 2, Math.min(step - 2, y + h - by + step - 2));
      }
    }
    ctx.globalAlpha = 1;
  }

  if (isGrass) {
    const topH = Math.min(h, 14);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, topH);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x, y, w, 4);
    // Clean wide turf notches every 24px
    if (!simplifyDetail && w >= 24) {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      for (let gx = x + 6; gx < x + w - 10; gx += 24) {
        ctx.fillRect(gx, y + topH - 2, 10, 2);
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
    ctx.strokeStyle = RETRO_PALETTE.dark;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    if (axis === 'vertical') {
      ctx.moveTo(rcx, rcy - range);
      ctx.lineTo(rcx, rcy + range);
    } else {
      ctx.moveTo(rcx - range, rcy);
      ctx.lineTo(rcx + range, rcy);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (opts?.isBroken && opts.initialX !== undefined && opts.initialY !== undefined) {
    ctx.strokeStyle = RETRO_PALETTE.dark;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(Math.round(opts.initialX), Math.round(opts.initialY), w, h);
    ctx.restore();
    return;
  }

  if (opts?.opacity !== undefined) ctx.globalAlpha = opts.opacity;

  if (elem.type === 'crumble') {
    ctx.fillStyle = opts?.isShaking ? RETRO_PALETTE.dark : RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 4);
    // Clean bold fracture line instead of tiny dots
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    const midX = x + Math.round(w * 0.48);
    ctx.beginPath();
    ctx.moveTo(midX, y + 3);
    ctx.lineTo(midX - 5, y + Math.round(h * 0.52));
    ctx.lineTo(midX + 4, y + h - 3);
    ctx.stroke();
  } else if (elem.type === 'fallingplatform') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 5);
    // Crisp down arrow emblem in center
    const cx = x + Math.round(w / 2);
    const cy = y + Math.round(h / 2) + 1;
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 5, cy - 2, 10, 3);
    ctx.fillRect(cx - 2, cy + 1, 4, 3);
  } else {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = opts?.isMoving ? RETRO_PALETTE.lightest : RETRO_PALETTE.light;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 5);
    // Moving arrow chevrons or 2 spacious end bolts
    if (opts?.isMoving) {
      const cx = x + Math.round(w / 2);
      const cy = y + Math.round(h / 2) + 1;
      ctx.fillStyle = RETRO_PALETTE.darkest;
      if ((elem.moveAxis || 'horizontal') === 'vertical') {
        ctx.fillRect(cx - 3, cy - 4, 6, 3);
        ctx.fillRect(cx - 3, cy + 2, 6, 3);
      } else {
        ctx.fillRect(cx - 7, cy - 1, 5, 3);
        ctx.fillRect(cx + 2, cy - 1, 5, 3);
      }
    } else if (w >= 32) {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(x + 8, y + Math.round(h * 0.55), 4, 4);
      ctx.fillRect(x + w - 12, y + Math.round(h * 0.55), 4, 4);
    }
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
  const toothSize = 18;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (dir === 'up' || dir === 'down') {
    const count = Math.max(1, Math.round(w / toothSize));
    const sw = w / count;
    for (let i = 0; i < count; i++) {
      const tx = Math.round(x + i * sw);
      const tw = Math.max(8, Math.round(sw));
      // Clean crisp triangle blade in DMG shades
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.beginPath();
      if (dir === 'up') {
        ctx.moveTo(tx, y + h);
        ctx.lineTo(tx + tw / 2, y);
        ctx.lineTo(tx + tw, y + h);
      } else {
        ctx.moveTo(tx, y);
        ctx.lineTo(tx + tw / 2, y + h);
        ctx.lineTo(tx + tw, y);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.beginPath();
      if (dir === 'up') {
        ctx.moveTo(tx + 3, y + h - 2);
        ctx.lineTo(tx + tw / 2, y + 4);
        ctx.lineTo(tx + tw * 0.54, y + h - 2);
      } else {
        ctx.moveTo(tx + 3, y + 2);
        ctx.lineTo(tx + tw / 2, y + h - 4);
        ctx.lineTo(tx + tw * 0.54, y + 2);
      }
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const count = Math.max(1, Math.round(h / toothSize));
    const sh = h / count;
    for (let i = 0; i < count; i++) {
      const ty = Math.round(y + i * sh);
      const th = Math.max(8, Math.round(sh));
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.beginPath();
      if (dir === 'left') {
        ctx.moveTo(x + w, ty);
        ctx.lineTo(x, ty + th / 2);
        ctx.lineTo(x + w, ty + th);
      } else {
        ctx.moveTo(x, ty);
        ctx.lineTo(x + w, ty + th / 2);
        ctx.lineTo(x, ty + th);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.beginPath();
      if (dir === 'left') {
        ctx.moveTo(x + w - 2, ty + 3);
        ctx.lineTo(x + 4, ty + th / 2);
        ctx.lineTo(x + w - 2, ty + th * 0.54);
      } else {
        ctx.moveTo(x + 2, ty + 3);
        ctx.lineTo(x + w - 4, ty + th / 2);
        ctx.lineTo(x + 2, ty + th * 0.54);
      }
      ctx.closePath();
      ctx.fill();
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
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(x + 2, y + h - 6, w - 4, 6);
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x + Math.floor(w * 0.28), y + 9, Math.max(6, Math.floor(w * 0.44)), Math.max(4, h - 15));
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(x + Math.floor(w * 0.34), y + 12, Math.max(4, Math.floor(w * 0.32)), 4);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(x, y, w, 9);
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
  const w = Math.max(8, Math.round(elem.width * (0.38 + spin * 0.62)));
  const h = Math.round(elem.height);
  const x = Math.round(elem.x + (elem.width - w) / 2);
  const y = Math.round(elem.y);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(x + 2, y, Math.max(4, w - 4), h);
  ctx.fillRect(x, y + 2, w, Math.max(4, h - 4));
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 4));
  if (w >= 12) {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(Math.round(x + w / 2 - 2), y + 6, 4, Math.max(4, h - 12));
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
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(x + 4, y, 5, h);
  ctx.fillRect(x, y + h - 8, 14, 8);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(x + 3, y - 4, 7, 6);
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 3, y - 4, 7, 6);

  const fw = Math.max(22, w - 10);
  const fh = 18;
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x + 9, y + 4 + wave, fw, fh);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(x + 11, y + 6 + wave, Math.round(fw * 0.45), Math.round(fh * 0.45));
  ctx.fillRect(x + 9 + Math.round(fw * 0.5), y + 4 + Math.round(fh * 0.5) + wave, Math.round(fw * 0.45), Math.round(fh * 0.45));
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
  const fy = reached ? y + 4 : y + Math.floor(h * 0.46);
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
  const blink = Math.floor(animSec * 5) % 2 === 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(rx + 2, ry, Math.max(4, rw - 4), rh);
  ctx.fillStyle = blink ? RETRO_PALETTE.light : RETRO_PALETTE.dark;
  ctx.fillRect(rx + 5, ry + 4, Math.max(4, rw - 10), Math.max(4, rh - 8));
  ctx.fillStyle = blink ? RETRO_PALETTE.dark : RETRO_PALETTE.lightest;
  ctx.fillRect(rx + 9, ry + 10, Math.max(4, rw - 18), Math.max(4, rh - 20));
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
  const waveOffset = Math.floor(animSec * 4) % 24;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(48, 98, 48, 0.42)';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(rx, ry, rw, 4);
  for (let wx = rx + waveOffset; wx < rx + rw - 10; wx += 28) {
    ctx.fillRect(wx, ry + 5, 12, 3);
  }
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(rx, ry + 8, rw, 2);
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
  const flip = Math.floor(animSec * 4) % 2 === 0;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(rx, ry, rw, 8);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  for (let lx = rx + (flip ? 4 : 18); lx < rx + rw - 10; lx += 30) {
    ctx.fillRect(lx, ry + 2, 12, 4);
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
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(dx, dy, sw, sh);
  ctx.fillStyle = RETRO_PALETTE.lightest;
  ctx.fillRect(dx + px, dy + px, sw - px * 2, sh - px * 2);
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(dx + px, dy + sh - px * 2, sw - px * 2, px);

  const eyeShift = facing === 'right' ? px : -px;
  const eyeY = gravityDir === 1 ? dy + Math.round(sh * 0.34) : dy + Math.round(sh * 0.5);
  const eyeW = Math.max(2, px);
  const eyeH = Math.max(3, Math.round(sh * 0.22));
  const centerX = dx + Math.round(sw / 2) + eyeShift;
  ctx.fillStyle = RETRO_PALETTE.darkest;
  ctx.fillRect(centerX - px * 2, eyeY, eyeW, eyeH);
  ctx.fillRect(centerX + px, eyeY, eyeW, eyeH);
  ctx.fillRect(centerX - px, eyeY + eyeH + px, px * 2, Math.max(2, Math.round(px * 0.8)));
  ctx.restore();
}

/**
 * Unified custom DMG-01 Retro renderer for every Cubio block, mechanic, hazard,
 * collectible, door, prop, and holiday ornament — clean crisp geometry with zero noise.
 */
export function drawRetroCustomBlock(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  opts: RetroBlockDrawOptions = {}
): boolean {
  const animSec = opts.animSec ?? 0;
  const beatSec = opts.beatSec ?? animSec;
  const t = elem.type;

  // Delegate existing core types
  if (t === 'ground' || t === 'grass') {
    drawRetroGroundOrGrass(ctx, elem, false);
    return true;
  }
  if (t === 'platform' || t === 'movingplatform' || t === 'fallingplatform' || t === 'crumble') {
    drawRetroPlatform(ctx, elem, {
      isMoving: opts.isMoving ?? (t === 'movingplatform' || Boolean(elem.moving)),
      isBroken: opts.isBroken,
      isShaking: opts.isShaking,
      initialX: opts.initialX,
      initialY: opts.initialY,
      shakeX: opts.shakeX,
      shakeY: opts.shakeY,
      opacity: opts.opacity,
    });
    return true;
  }
  if (t === 'spike') {
    drawRetroSpikes(ctx, elem);
    return true;
  }
  if (t === 'spring') {
    drawRetroSpring(ctx, elem);
    return true;
  }
  if (t === 'coin') {
    drawRetroCoin(ctx, elem, animSec);
    return true;
  }
  if (t === 'checkpoint') {
    drawRetroCheckpoint(ctx, elem, Boolean(opts.isReached));
    return true;
  }
  if (t === 'flag' && !opts.isCoinHuntVault) {
    drawRetroGoalStand(ctx, elem, animSec);
    return true;
  }
  if (t === 'portal') {
    drawRetroPortal(
      ctx,
      elem.x,
      elem.y,
      elem.width,
      elem.height,
      elem.portalChannel || 'A',
      animSec,
      opts.portalCooldownRatio || 0
    );
    return true;
  }
  if (t === 'water') {
    drawRetroWaterZone(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
    return true;
  }
  if (t === 'lava') {
    drawRetroLavaZone(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
    return true;
  }
  if (t === 'spawn') {
    if (opts.showEditorGuides) {
      drawRetroAvatar(ctx, elem.x, elem.y, elem.width, elem.height, 'right', 1, 1, opts.avatar, 1);
    }
    return true;
  }

  const x = Math.round(elem.x);
  const y = Math.round(elem.y);
  const w = Math.max(4, Math.round(elem.width));
  const h = Math.max(4, Math.round(elem.height));
  const cx = Math.round(x + w / 2);
  const cy = Math.round(y + h / 2);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // --- STRUCTURAL & TERRAIN BLOCKS ---
  if (t === 'wood') {
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y + Math.round(h * 0.5), w, Math.round(h * 0.5));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 4);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    if (h >= 24) ctx.fillRect(x + 2, cy - 1, Math.max(2, w - 4), 2);
    // Corner plank pegs
    if (w >= 24 && h >= 16) {
      ctx.fillRect(x + 6, y + 6, 3, 3);
      ctx.fillRect(x + w - 9, y + 6, 3, 3);
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'brick') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    const brickH = Math.max(12, Math.min(20, Math.round(h / Math.max(1, Math.round(h / 16)))));
    const brickW = 28;
    for (let row = 0, ry = y; ry < y + h - 2; row++, ry += brickH) {
      const rowH = Math.min(brickH, y + h - ry);
      const offset = (row % 2) * Math.round(brickW / 2);
      ctx.fillStyle = RETRO_PALETTE.light;
      ctx.fillRect(x + 2, ry + 2, Math.max(2, w - 4), 3);
      ctx.fillStyle = RETRO_PALETTE.darkest;
      if (ry > y) ctx.fillRect(x, ry, w, 2);
      for (let bx = x + brickW - offset; bx < x + w - 4; bx += brickW) {
        if (bx > x + 2) ctx.fillRect(bx, ry, 2, rowH);
      }
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'metal') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 3, y + 3, Math.max(2, w - 6), Math.max(2, h - 6));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 3, y + 3, Math.max(2, w - 6), 4);
    if (w >= 24 && h >= 24) {
      ctx.strokeStyle = RETRO_PALETTE.dark;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 7, y + 7, Math.max(2, w - 14), Math.max(2, h - 14));
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(x + 5, y + 5, 3, 3);
      ctx.fillRect(x + w - 8, y + 5, 3, 3);
      ctx.fillRect(x + 5, y + h - 8, 3, 3);
      ctx.fillRect(x + w - 8, y + h - 8, 3, 3);
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'stone') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 6), Math.max(2, h - 6));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 6), 4);
    ctx.fillStyle = RETRO_PALETTE.dark;
    if (w >= 26 && h >= 26) {
      ctx.fillRect(x + 7, y + 7, Math.max(2, w - 14), Math.max(2, h - 14));
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'girder') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), Math.min(6, Math.max(3, Math.round(h * 0.2))));
    ctx.fillRect(
      x + 2,
      y + h - Math.min(6, Math.max(3, Math.round(h * 0.2))) - 2,
      Math.max(2, w - 4),
      Math.min(6, Math.max(3, Math.round(h * 0.2)))
    );
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 3, y + 7, Math.max(2, w - 6), Math.max(2, h - 14));
    ctx.strokeStyle = RETRO_PALETTE.lightest;
    ctx.lineWidth = 2;
    const segs = Math.max(1, Math.round(w / Math.max(24, h)));
    const segW = w / segs;
    for (let i = 0; i < segs; i++) {
      const sx = x + i * segW;
      ctx.beginPath();
      ctx.moveTo(sx + 3, y + 7);
      ctx.lineTo(sx + segW - 3, y + h - 7);
      ctx.moveTo(sx + segW - 3, y + 7);
      ctx.lineTo(sx + 3, y + h - 7);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  if (t === 'scaffold') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y + 6, 4, Math.max(2, h - 6));
    ctx.fillRect(x + w - 4, y + 6, 4, Math.max(2, h - 6));
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + 8);
    ctx.lineTo(x + w - 4, y + h - 2);
    ctx.moveTo(x + w - 4, y + 8);
    ctx.lineTo(x + 4, y + h - 2);
    ctx.stroke();
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x, y, w, Math.min(8, Math.max(5, Math.round(h * 0.25))));
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.min(7, Math.max(4, Math.round(h * 0.25) - 1)));
    ctx.restore();
    return true;
  }

  if (t === 'pillar') {
    const capH = Math.min(12, Math.max(6, Math.round(h * 0.14)));
    const shaftX = x + Math.round(w * 0.14);
    const shaftW = Math.max(6, Math.round(w * 0.72));
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(shaftX, y + capH, shaftW, Math.max(4, h - capH * 2));
    ctx.fillStyle = RETRO_PALETTE.dark;
    if (shaftW >= 18) {
      ctx.fillRect(shaftX + Math.round(shaftW * 0.3), y + capH, 3, Math.max(4, h - capH * 2));
      ctx.fillRect(shaftX + Math.round(shaftW * 0.68), y + capH, 3, Math.max(4, h - capH * 2));
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(shaftX, y + capH, shaftW, Math.max(4, h - capH * 2));
    // Capital & plinth
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x, y, w, capH);
    ctx.fillRect(x, y + h - capH, w, capH);
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(2, capH - 1));
    ctx.strokeRect(x + 1, y + h - capH, Math.max(1, w - 2), Math.max(2, capH - 1));
    ctx.restore();
    return true;
  }

  if (t === 'ice') {
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 2, y + Math.round(h * 0.55), Math.max(2, w - 4), Math.round(h * 0.45) - 2);
    // Clean stepped frost diagonal bars
    ctx.fillStyle = '#d4eb6a';
    ctx.fillRect(x + 5, y + 5, Math.min(14, Math.max(4, Math.round(w * 0.35))), 4);
    ctx.fillRect(x + 8, y + 11, Math.min(10, Math.max(3, Math.round(w * 0.25))), 3);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'glassblock') {
    ctx.fillStyle = 'rgba(155, 188, 15, 0.35)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 5, y + 5, Math.min(12, Math.max(4, Math.round(w * 0.32))), 3);
    ctx.fillRect(x + 5, y + 10, Math.min(7, Math.max(3, Math.round(w * 0.2))), 3);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'slime') {
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 2, y, Math.max(2, w - 4), h);
    ctx.fillRect(x, y + 2, w, Math.max(2, h - 4));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 5, y + 4, Math.max(4, Math.round(w * 0.4)), 5);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 4, y + h - 8, Math.max(2, w - 8), 5);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'crate') {
    if (opts.opacity !== undefined) ctx.globalAlpha = opts.opacity;
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 5, y + 5, Math.max(2, w - 10), Math.max(2, h - 10));
    ctx.strokeStyle = RETRO_PALETTE.lightest;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 6);
    ctx.lineTo(x + w - 6, y + h - 6);
    ctx.moveTo(x + w - 6, y + 6);
    ctx.lineTo(x + 6, y + h - 6);
    ctx.stroke();
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.strokeRect(x + 5, y + 5, Math.max(2, w - 10), Math.max(2, h - 10));
    ctx.restore();
    return true;
  }

  // --- HAZARDS & SPECIAL MECHANICS ---
  if (t === 'sawblade') {
    if (opts.initialX !== undefined && opts.initialY !== undefined && (elem.moveRange ?? 0) > 0) {
      const range = elem.moveRange ?? 120;
      const axis = elem.moveAxis || 'horizontal';
      const rcx = Math.round(opts.initialX + w / 2);
      const rcy = Math.round(opts.initialY + h / 2);
      ctx.strokeStyle = RETRO_PALETTE.dark;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      if (axis === 'vertical') {
        ctx.moveTo(rcx, rcy);
        ctx.lineTo(rcx, rcy + range);
      } else {
        ctx.moveTo(rcx, rcy);
        ctx.lineTo(rcx + range, rcy);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const r = Math.max(6, Math.min(w, h) * 0.48);
    const spin = opts.spinAngle ?? animSec * 5;
    ctx.translate(cx, cy);
    ctx.rotate(spin);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.beginPath();
    const teeth = 8;
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i * Math.PI) / teeth;
      const rad = i % 2 === 0 ? r : r * 0.68;
      if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
      else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, r * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return true;
  }

  if (t === 'blackhole') {
    const r = Math.max(8, Math.min(w, h) * 0.5);
    const pulse = Math.floor(animSec * 5) % 2 === 0 ? 1 : 0.88;
    ctx.strokeStyle = RETRO_PALETTE.dark;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.4 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = RETRO_PALETTE.lightest;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.72, animSec * 3, animSec * 3 + Math.PI * 0.85);
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (t === 'windfan') {
    const dir = elem.windDir || 'up';
    const range = opts.windRange ?? elem.windRange ?? 160;
    const stream = (Math.floor(animSec * 8) * 6) % 28;
    ctx.strokeStyle = RETRO_PALETTE.dark;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 10]);
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      if (dir === 'up' || dir === 'down') {
        const lx = x + ((i + 0.5) / 2) * w;
        const sy = dir === 'up' ? y - stream : y + h + stream;
        const ey = dir === 'up' ? y - range : y + h + range;
        ctx.moveTo(lx, sy);
        ctx.lineTo(lx, ey);
      } else {
        const ly = y + ((i + 0.5) / 2) * h;
        const sx = dir === 'left' ? x - stream : x + w + stream;
        const ex = dir === 'left' ? x - range : x + w + range;
        ctx.moveTo(sx, ly);
        ctx.lineTo(ex, ly);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 4, y + 4, Math.max(2, w - 8), Math.max(2, h - 8));
    // Crisp rotating turbine cross
    ctx.fillStyle = RETRO_PALETTE.darkest;
    const flip = Math.floor(animSec * 8) % 2 === 0;
    if (flip) {
      ctx.fillRect(cx - 2, y + 6, 4, Math.max(4, h - 12));
      ctx.fillRect(x + 6, cy - 2, Math.max(4, w - 12), 4);
    } else {
      ctx.fillRect(cx - 6, cy - 6, 12, 12);
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'conveyor') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x + 2, y + h - 5, Math.max(2, w - 4), 4);
    const dirSign = elem.boostDir === 'left' ? -1 : 1;
    const offset = (((Math.floor(animSec * 12) * 3 * dirSign) % 28) + 28) % 28;
    ctx.fillStyle = RETRO_PALETTE.lightest;
    for (let px = x + offset; px < x + w - 10; px += 28) {
      if (dirSign === 1) {
        ctx.fillRect(px, cy - 4, 4, 2);
        ctx.fillRect(px + 3, cy - 2, 4, 4);
        ctx.fillRect(px, cy + 2, 4, 2);
      } else {
        ctx.fillRect(px + 3, cy - 4, 4, 2);
        ctx.fillRect(px, cy - 2, 4, 4);
        ctx.fillRect(px + 3, cy + 2, 4, 2);
      }
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'dashring') {
    const r = Math.max(8, Math.min(w, h) * 0.45);
    const pulse = opts.dashCooldown ? 0.5 : 1;
    ctx.globalAlpha *= pulse;
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = RETRO_PALETTE.lightest;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    // Directional arrow bar inside
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 5, cy - 2, 10, 4);
    ctx.restore();
    return true;
  }

  if (t === 'laserbeam') {
    const cap = Math.max(6, Math.min(12, Math.round(Math.min(w, h) * 0.25)));
    const isVert = h >= w;
    const blink = Math.floor(animSec * 8) % 2 === 0;
    if (isVert) {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(x + Math.round(w * 0.22), y + cap, Math.max(4, Math.round(w * 0.56)), Math.max(4, h - cap * 2));
      ctx.fillStyle = blink ? RETRO_PALETTE.lightest : RETRO_PALETTE.light;
      ctx.fillRect(cx - 2, y + cap, 4, Math.max(4, h - cap * 2));
      ctx.fillStyle = RETRO_PALETTE.dark;
      ctx.fillRect(x, y, w, cap);
      ctx.fillRect(x, y + h - cap, w, cap);
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), cap - 1);
      ctx.strokeRect(x + 1, y + h - cap, Math.max(1, w - 2), cap - 1);
    } else {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(x + cap, y + Math.round(h * 0.22), Math.max(4, w - cap * 2), Math.max(4, Math.round(h * 0.56)));
      ctx.fillStyle = blink ? RETRO_PALETTE.lightest : RETRO_PALETTE.light;
      ctx.fillRect(x + cap, cy - 2, Math.max(4, w - cap * 2), 4);
      ctx.fillStyle = RETRO_PALETTE.dark;
      ctx.fillRect(x, y, cap, h);
      ctx.fillRect(x + w - cap, y, cap, h);
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cap - 1, Math.max(1, h - 2));
      ctx.strokeRect(x + w - cap, y + 1, cap - 1, Math.max(1, h - 2));
    }
    ctx.restore();
    return true;
  }

  if (t === 'shieldorb') {
    const r = Math.max(8, Math.min(w, h) * 0.45);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.fill();
    // Shield crest icon inside
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 5, cy - 5, 10, 7);
    ctx.fillRect(cx - 3, cy + 2, 6, 4);
    ctx.restore();
    return true;
  }

  if (t === 'cloudpad') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x + 6, y, Math.max(4, w - 12), h);
    ctx.fillRect(x, y + 5, w, Math.max(4, h - 8));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 8, y + 2, Math.max(2, w - 16), Math.max(4, h - 5));
    ctx.fillRect(x + 2, y + 7, Math.max(4, w - 4), Math.max(4, h - 11));
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 4, y + h - 6, Math.max(4, w - 8), 4);
    ctx.restore();
    return true;
  }

  if (t === 'beatblock') {
    const solid = opts.isSolid ?? (Math.floor(beatSec * 1.5) % 2 === 0);
    if (solid) {
      ctx.fillStyle = RETRO_PALETTE.light;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 4);
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
      // Bold music note glyph
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(cx - 4, cy + 2, 5, 4);
      ctx.fillRect(cx, cy - 6, 3, 10);
      ctx.fillRect(cx + 2, cy - 6, 5, 3);
    } else {
      ctx.strokeStyle = RETRO_PALETTE.dark;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.strokeRect(x + 2, y + 2, Math.max(1, w - 4), Math.max(1, h - 4));
      ctx.setLineDash([]);
    }
    ctx.restore();
    return true;
  }

  if (t === 'bouncewall') {
    const flash = (opts.flashRatio || 0) > 0;
    ctx.fillStyle = flash ? RETRO_PALETTE.lightest : RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 3, y + 4, 4, Math.max(4, h - 8));
    ctx.fillRect(x + w - 7, y + 4, 4, Math.max(4, h - 8));
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'boostpad') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 4));
    const dir = elem.boostDir === 'left' ? -1 : 1;
    const shift = Math.floor(animSec * 10) % 2 === 0 ? 0 : 3 * dir;
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 8 + shift, cy - 2, 6, 4);
    ctx.fillRect(cx + 2 + shift, cy - 2, 6, 4);
    ctx.restore();
    return true;
  }

  if (t === 'bumperorb') {
    const r = Math.max(8, Math.min(w, h) * 0.48);
    const flash = (opts.flashRatio || 0) > 0;
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? RETRO_PALETTE.lightest : RETRO_PALETTE.light;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
    ctx.fill();
    // Crisp inner diamond star
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 5, cy - 2, 10, 4);
    ctx.fillRect(cx - 2, cy - 5, 4, 10);
    ctx.restore();
    return true;
  }

  if (t === 'switchblock') {
    const toggled = Boolean(opts.isToggled);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x + 2, cy, Math.max(4, w - 4), Math.max(4, h - Math.round(h * 0.5)));
    const capY = toggled ? y + Math.round(h * 0.35) : y + 2;
    const capH = toggled ? Math.max(4, Math.round(h * 0.25)) : Math.max(6, Math.round(h * 0.42));
    ctx.fillStyle = toggled ? RETRO_PALETTE.light : RETRO_PALETTE.lightest;
    ctx.fillRect(x + 5, capY, Math.max(4, w - 10), capH);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 5, capY, Math.max(4, w - 10), capH);
    ctx.restore();
    return true;
  }

  if (t === 'bridgeblock') {
    const solid = opts.isSolid ?? !elem.bridgeDefaultOpen;
    if (solid) {
      ctx.fillStyle = RETRO_PALETTE.light;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.fillRect(x + 2, y + 2, Math.max(2, w - 4), 4);
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
      for (let bx = x + 20; bx < x + w - 8; bx += 24) {
        ctx.fillStyle = RETRO_PALETTE.darkest;
        ctx.fillRect(bx, y + 4, 2, Math.max(2, h - 8));
      }
    } else {
      ctx.strokeStyle = RETRO_PALETTE.dark;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(x + 2, y + 2, Math.max(1, w - 4), Math.max(1, h - 4));
      ctx.setLineDash([]);
    }
    ctx.restore();
    return true;
  }

  if (t === 'spawner') {
    const active = opts.isActive ?? true;
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 3, y + 3, Math.max(2, w - 6), Math.max(2, h - 6));
    // Glowing eyes behind cage bars
    if (active) {
      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.fillRect(cx - 7, cy - 3, 5, 5);
      ctx.fillRect(cx + 2, cy - 3, 5, 5);
    }
    // Vertical prison bars
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x + Math.round(w * 0.28), y + 2, 3, Math.max(2, h - 4));
    ctx.fillRect(x + Math.round(w * 0.68), y + 2, 3, Math.max(2, h - 4));
    ctx.strokeStyle = RETRO_PALETTE.light;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.restore();
    return true;
  }

  if (t === 'key') {
    const bob = Math.round(Math.sin(animSec * 4) * 2);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x + 2, y + 3 + bob, Math.round(w * 0.45), Math.round(h * 0.72));
    ctx.fillRect(x + Math.round(w * 0.42), cy - 3 + bob, Math.round(w * 0.54), 6);
    ctx.fillRect(x + w - 9, cy + 2 + bob, 4, 5);
    ctx.fillRect(x + w - 15, cy + 2 + bob, 4, 4);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 4, y + 5 + bob, Math.max(4, Math.round(w * 0.45) - 4), Math.max(4, Math.round(h * 0.72) - 4));
    ctx.fillRect(x + Math.round(w * 0.44), cy - 1 + bob, Math.round(w * 0.48), 3);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x + 7, cy - 2 + bob, 4, 4);
    ctx.restore();
    return true;
  }

  if (t === 'lockeddoor') {
    const unlockProg = opts.doorUnlockProgress ?? 0;
    const openOffset = Math.round(h * Math.min(1, unlockProg));
    const drawH = Math.max(4, h - openOffset);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y, w, drawH);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 3, y + 3, Math.max(2, w - 6), Math.max(2, drawH - 6));
    if (drawH >= 20) {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(cx - 5, y + Math.round(drawH * 0.4), 10, 8);
      ctx.fillRect(cx - 3, y + Math.round(drawH * 0.4) + 6, 6, 8);
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, drawH - 2));
    ctx.restore();
    return true;
  }

  if (t === 'chest') {
    const opened = Boolean(opts.isOpened);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y + 6, w, Math.max(4, h - 6));
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 2, opened ? y + 2 : y + 6, Math.max(2, w - 4), Math.round(h * 0.35));
    if (opened) {
      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.fillRect(x + 5, y + Math.round(h * 0.44), Math.max(4, w - 10), 6);
    } else {
      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.fillRect(cx - 4, cy - 3, 8, 8);
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(x + 2, cy - 2, Math.max(2, w - 4), 2);
    }
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 5, Math.max(1, w - 2), Math.max(2, h - 6));
    ctx.restore();
    return true;
  }

  if (t === 'gravityflip') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(x + 2, y, Math.max(4, w - 4), h);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 4, y + 2, Math.max(2, w - 8), Math.max(2, h - 4));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    // Up/down pixel arrows
    ctx.fillRect(cx - 2, cy - 9, 4, 8);
    ctx.fillRect(cx - 5, cy - 6, 10, 3);
    ctx.fillRect(cx - 2, cy + 1, 4, 8);
    ctx.fillRect(cx - 5, cy + 3, 10, 3);
    ctx.restore();
    return true;
  }

  if (t === 'scaleblock') {
    const mode = elem.scaleMode || 'grow';
    ctx.fillStyle = mode === 'grow' ? RETRO_PALETTE.lightest : mode === 'shrink' ? RETRO_PALETTE.dark : RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
    ctx.fillStyle = mode === 'shrink' ? RETRO_PALETTE.lightest : RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 6, cy - 2, 12, 4);
    if (mode === 'grow') {
      ctx.fillRect(cx - 2, cy - 6, 4, 12);
    }
    ctx.restore();
    return true;
  }

  if (t === 'invisibilitytoken') {
    const r = Math.max(8, Math.min(w, h) * 0.44);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 6, cy - 3, 12, 6);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 2, cy - 2, 4, 4);
    ctx.restore();
    return true;
  }

  if (t === 'starcoin') {
    const r = Math.max(10, Math.min(w, h) * 0.48);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(cx - 6, cy - 2, 12, 4);
    ctx.fillRect(cx - 2, cy - 6, 4, 12);
    if (opts.starNumber !== undefined) {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(opts.starNumber), cx, cy + 1);
    }
    ctx.restore();
    return true;
  }

  if (t === 'coinvault' || (t === 'flag' && opts.isCoinHuntVault)) {
    const vx = t === 'flag' ? x - 4 : x;
    const vy = t === 'flag' ? y + h - 64 : y;
    const vw = t === 'flag' ? 48 : w;
    const vh = t === 'flag' ? 64 : h;
    const vcx = Math.round(vx + vw / 2);
    const vcy = Math.round(vy + vh / 2);
    const unlocked = (opts.totalCoins ?? 0) === 0 || (opts.collectedCoins ?? 0) >= (opts.totalCoins ?? 0);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(vx, vy, vw, vh);
    ctx.fillStyle = unlocked ? RETRO_PALETTE.lightest : RETRO_PALETTE.light;
    ctx.fillRect(vx + 4, vy + 4, Math.max(4, vw - 8), Math.max(4, vh - 8));
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(vcx - 7, vcy - 7, 14, 14);
    ctx.fillStyle = unlocked ? RETRO_PALETTE.lightest : RETRO_PALETTE.dark;
    ctx.fillRect(vcx - 3, vcy - 3, 6, 6);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(vx + 1, vy + 1, Math.max(1, vw - 2), Math.max(1, vh - 2));
    ctx.restore();
    return true;
  }

  if (t === 'gravitypipe') {
    if (opts.gravityPipeCollapsed) {
      ctx.strokeStyle = RETRO_PALETTE.dark;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      return true;
    }
    const collarW = Math.min(12, Math.max(6, Math.round(w * 0.14)));
    const bend = Math.round(opts.gravityPipeBendY || 0);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + collarW - 2, y + 2 + Math.round(bend * 0.4), Math.max(4, w - collarW * 2 + 4), Math.max(4, h - 4));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + collarW, y + 4 + Math.round(bend * 0.4), Math.max(2, w - collarW * 2), 4);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x, y - 2, collarW, h + 4);
    ctx.fillRect(x + w - collarW, y - 2, collarW, h + 4);
    ctx.fillRect(cx - 4, y + Math.round(bend * 0.5), 8, h);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y - 1, collarW - 1, h + 2);
    ctx.strokeRect(x + w - collarW, y - 1, collarW - 1, h + 2);
    ctx.strokeRect(x + collarW, y + 2 + Math.round(bend * 0.4), Math.max(2, w - collarW * 2), Math.max(2, h - 4));
    ctx.restore();
    return true;
  }

  if (t === 'trapdoor') {
    const openRatio = opts.trapdoorOpenRatio ?? 0;
    const rattleY = opts.trapdoorRattleY ?? 0;
    const halfW = w / 2;
    const angle = openRatio * (Math.PI * 0.46);
    ctx.save();
    ctx.translate(x + 2, y + h / 2 + rattleY);
    ctx.rotate(-angle);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(-2, -h / 2, halfW, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(-2, -h / 2, halfW, Math.min(4, h * 0.35));
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(-2, -h / 2, halfW, h);
    ctx.restore();

    ctx.save();
    ctx.translate(x + w - 2, y + h / 2 + rattleY);
    ctx.rotate(angle);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(-halfW + 2, -h / 2, halfW, h);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(-halfW + 2, -h / 2, halfW, Math.min(4, h * 0.35));
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(-halfW + 2, -h / 2, halfW, h);
    ctx.restore();
    ctx.restore();
    return true;
  }

  if (t === 'particleemitter') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 3, y + 3, Math.max(4, w - 6), Math.max(4, h - 6));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, Math.max(4, w - 4), Math.max(4, h - 4));
    ctx.restore();
    return true;
  }

  if (t === 'dragonegg') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.56, w * 0.42, h * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.56, w * 0.34, h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(cx - 6, cy - 4, 5, 5);
    ctx.fillRect(cx + 2, cy + 3, 5, 5);
    ctx.restore();
    return true;
  }

  // --- PROPS, SIGNS & HOLIDAY DECORATIONS ---
  if (t === 'tree' || t === 'pinetree' || t === 'christmastree') {
    const trunkW = Math.max(6, Math.round(w * 0.24));
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - Math.round(trunkW / 2), y + Math.round(h * 0.58), trunkW, Math.round(h * 0.42));
    if (t === 'tree') {
      ctx.fillStyle = RETRO_PALETTE.dark;
      ctx.fillRect(x + 2, y + Math.round(h * 0.14), Math.max(6, w - 4), Math.round(h * 0.52));
      ctx.fillRect(x + Math.round(w * 0.14), y, Math.max(6, Math.round(w * 0.72)), Math.round(h * 0.62));
      ctx.fillStyle = RETRO_PALETTE.light;
      ctx.fillRect(x + Math.round(w * 0.18), y + 4, Math.max(4, Math.round(w * 0.64)), Math.round(h * 0.25));
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + Math.round(h * 0.14), Math.max(4, w - 6), Math.round(h * 0.5));
    } else {
      ctx.fillStyle = RETRO_PALETTE.dark;
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(x + w, y + Math.round(h * 0.72));
      ctx.lineTo(x, y + Math.round(h * 0.72));
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (t === 'christmastree') {
        ctx.fillStyle = RETRO_PALETTE.lightest;
        ctx.fillRect(cx - 3, y - 4, 6, 6);
        ctx.fillRect(cx - 6, y + Math.round(h * 0.36), 4, 4);
        ctx.fillRect(cx + 3, y + Math.round(h * 0.52), 4, 4);
      }
    }
    ctx.restore();
    return true;
  }

  if (t === 'bush') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 4, y, Math.max(6, w - 8), h);
    ctx.fillRect(x, y + 6, w, Math.max(4, h - 6));
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 6, y + 3, Math.max(4, w - 12), Math.max(4, Math.round(h * 0.45)));
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 5, Math.max(2, w - 2), Math.max(2, h - 6));
    ctx.restore();
    return true;
  }

  if (t === 'flower') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 2, y + Math.round(h * 0.42), 4, Math.round(h * 0.58));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 7, y + 2, 14, 14);
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 7, y + 2, 14, 14);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(cx - 3, y + 6, 6, 6);
    ctx.restore();
    return true;
  }

  if (t === 'rock') {
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 4, y + 2, Math.max(6, w - 8), Math.max(4, h - 2));
    ctx.fillRect(x, y + Math.round(h * 0.32), w, Math.round(h * 0.68));
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x + 6, y + 4, Math.max(4, w - 14), Math.max(3, Math.round(h * 0.32)));
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + Math.round(h * 0.32), Math.max(2, w - 2), Math.round(h * 0.68) - 1);
    ctx.restore();
    return true;
  }

  if (t === 'lantern') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 2, y, 4, h);
    ctx.fillRect(x + 4, y + 4, Math.max(6, w - 8), Math.max(8, Math.round(h * 0.45)));
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(x + 7, y + 7, Math.max(4, w - 14), Math.max(4, Math.round(h * 0.32)));
    ctx.restore();
    return true;
  }

  if (t === 'fence') {
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x, y + Math.round(h * 0.28), w, 5);
    ctx.fillRect(x, y + Math.round(h * 0.64), w, 5);
    const posts = Math.max(2, Math.round(w / 16));
    const step = w / posts;
    for (let i = 0; i <= posts; i++) {
      const px = Math.min(x + w - 5, Math.round(x + i * step));
      ctx.fillStyle = RETRO_PALETTE.dark;
      ctx.fillRect(px, y, 5, h);
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, y, 5, h);
    }
    ctx.restore();
    return true;
  }

  if (t === 'signpost') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 3, y + Math.round(h * 0.45), 6, Math.round(h * 0.55));
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(x, y, w, Math.round(h * 0.56));
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, Math.max(2, w - 2), Math.max(4, Math.round(h * 0.56) - 2));
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(x + 5, y + 6, Math.max(4, w - 10), 3);
    ctx.fillRect(x + 5, y + 12, Math.max(4, w - 14), 3);
    ctx.restore();
    return true;
  }

  if (t === 'arrow') {
    ctx.translate(cx, cy);
    ctx.rotate(((elem.rotation || 0) * Math.PI) / 180);
    const hw = w * 0.44;
    const hh = h * 0.44;
    const shaftH = hh * 0.46;
    const headW = hw * 0.88;
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.beginPath();
    ctx.moveTo(-hw, -shaftH / 2);
    ctx.lineTo(hw - headW, -shaftH / 2);
    ctx.lineTo(hw - headW, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(hw - headW, hh);
    ctx.lineTo(hw - headW, shaftH / 2);
    ctx.lineTo(-hw, shaftH / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = RETRO_PALETTE.lightest;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return true;
  }

  if (t === 'text') {
    ctx.translate(cx, cy);
    ctx.rotate(((elem.rotation || 0) * Math.PI) / 180);
    const content = elem.text !== undefined ? elem.text : 'Text';
    const fontSize = elem.fontSize || Math.max(14, Math.floor(h * 0.65));
    ctx.font = `bold ${fontSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillText(content, 2, 2);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillText(content, 0, 0);
    ctx.restore();
    return true;
  }

  if (t === 'trigger') {
    ctx.strokeStyle = RETRO_PALETTE.darkest;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 2, y + 2, Math.max(2, w - 4), Math.max(2, h - 4));
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
    ctx.restore();
    return true;
  }

  if (
    t === 'pumpkin' ||
    t === 'jackolantern' ||
    t === 'snowman' ||
    t === 'candycane' ||
    t === 'present' ||
    t === 'turkey' ||
    t === 'cornucopia' ||
    t === 'haybale' ||
    t === 'pumpkinpie'
  ) {
    if (t === 'pumpkin' || t === 'jackolantern') {
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(cx - 2, y, 4, 6);
      ctx.fillStyle = RETRO_PALETTE.dark;
      ctx.fillRect(x, y + 5, w, Math.max(6, h - 5));
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 6, Math.max(2, w - 2), Math.max(4, h - 7));
      if (t === 'jackolantern') {
        ctx.fillStyle = RETRO_PALETTE.lightest;
        ctx.fillRect(cx - 6, cy - 2, 4, 4);
        ctx.fillRect(cx + 2, cy - 2, 4, 4);
        ctx.fillRect(cx - 5, cy + 5, 10, 3);
      }
    } else if (t === 'snowman') {
      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.fillRect(x + 3, y + Math.round(h * 0.45), Math.max(6, w - 6), Math.round(h * 0.55));
      ctx.fillRect(x + Math.round(w * 0.2), y + 4, Math.max(6, Math.round(w * 0.6)), Math.round(h * 0.45));
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + Math.round(h * 0.45), Math.max(6, w - 6), Math.round(h * 0.55) - 1);
      ctx.strokeRect(x + Math.round(w * 0.2), y + 4, Math.max(6, Math.round(w * 0.6)), Math.round(h * 0.45));
    } else if (t === 'present') {
      ctx.fillStyle = RETRO_PALETTE.light;
      ctx.fillRect(x, y + 4, w, Math.max(4, h - 4));
      ctx.fillStyle = RETRO_PALETTE.darkest;
      ctx.fillRect(cx - 2, y + 4, 4, Math.max(4, h - 4));
      ctx.fillRect(x, cy, w, 4);
      ctx.fillStyle = RETRO_PALETTE.lightest;
      ctx.fillRect(cx - 5, y, 10, 4);
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 5, Math.max(2, w - 2), Math.max(2, h - 6));
    } else {
      ctx.fillStyle = RETRO_PALETTE.light;
      ctx.fillRect(x + 2, y + 2, Math.max(4, w - 4), Math.max(4, h - 4));
      ctx.strokeStyle = RETRO_PALETTE.darkest;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, Math.max(4, w - 4), Math.max(4, h - 4));
    }
    ctx.restore();
    return true;
  }

  // Fallback bespoke Retro block frame for any custom/plugin/add-on block
  ctx.fillStyle = RETRO_PALETTE.dark;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = RETRO_PALETTE.light;
  ctx.fillRect(x + 3, y + 3, Math.max(2, w - 6), 4);
  ctx.strokeStyle = RETRO_PALETTE.darkest;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2));
  ctx.restore();
  return true;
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
    const wobble = stepFrame === 0 ? 0 : 3;
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx - wobble, ry + 12, rw + wobble * 2, rh - 12);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 4 - wobble, ry + 16, rw - 8 + wobble * 2, rh - 20);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(rx + 8, ry + 20, rw - 20, 8);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 16, ry, 32, 12);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 16, ry - 4, 6, 4);
    ctx.fillRect(cx - 3, ry - 6, 6, 6);
    ctx.fillRect(cx + 10, ry - 4, 6, 4);
    const es = facing * 4;
    ctx.fillRect(cx - 14 + es, cy + 2, 8, 8);
    ctx.fillRect(cx + 6 + es, cy + 2, 8, 8);
  } else if (variant === 'cave_golem') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx, ry + 6, rw, rh - 6);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(rx + 4, ry + 10, rw - 8, rh - 14);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx - 6, ry + 18, 10, 26);
    ctx.fillRect(rx + rw - 4, ry + 18, 10, 26);
    ctx.fillRect(rx + 8, ry - 6, 10, 12);
    ctx.fillRect(rx + rw - 18, ry - 6, 10, 12);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx + 12, ry + 24, rw - 24, 12);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 12 + facing * 4, ry + 27, 8, 6);
    ctx.fillRect(cx + 4 + facing * 4, ry + 27, 8, 6);
  } else if (variant === 'circuit_tank') {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx + 10, ry + 6, rw - 20, rh - 22);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 14, ry + 10, rw - 28, rh - 28);
    const barrelX = facing === 1 ? rx + rw - 14 : rx - 10;
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(barrelX, ry + 14, 24, 10);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(barrelX + (facing === 1 ? 18 : 2), ry + 16, 4, 6);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx, ry + rh - 18, rw, 18);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    for (let tx = rx + 6 + stepFrame * 6; tx < rx + rw - 8; tx += 12) {
      ctx.fillRect(tx, ry + rh - 13, 6, 8);
    }
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 6, ry + 14, 12, 8);
  } else if (variant === 'nimbus_wraith') {
    const wingY = stepFrame === 0 ? ry + 12 : ry + 20;
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(rx - 14, wingY, 16, 18);
    ctx.fillRect(rx + rw - 2, wingY, 16, 18);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(rx - 10, wingY + 4, 10, 8);
    ctx.fillRect(rx + rw, wingY + 4, 10, 8);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx + 4, ry + 6, rw - 8, rh - 10);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 8, ry + 10, rw - 16, rh - 18);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 10 + facing * 3, cy - 8, 20, 14);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 4 + facing * 5, cy - 5, 8, 8);
  } else {
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(rx, ry + 8, rw, rh - 8);
    ctx.fillStyle = RETRO_PALETTE.dark;
    ctx.fillRect(rx + 4, ry + 12, rw - 8, rh - 16);
    ctx.fillStyle = RETRO_PALETTE.light;
    ctx.fillRect(rx + 12, ry + 16, rw - 24, 22);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 20, ry - 4, 40, 12);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    ctx.fillRect(cx - 14, ry + 20, 8, 10);
    ctx.fillRect(cx + 6, ry + 20, 8, 10);
    ctx.fillStyle = RETRO_PALETTE.lightest;
    ctx.fillRect(cx - 18, ry + rh - 22, 36, 10);
    ctx.fillStyle = RETRO_PALETTE.darkest;
    for (let mx = cx - 12; mx <= cx + 8; mx += 10) {
      ctx.fillRect(mx, ry + rh - 22, 4, 10);
    }
  }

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
