import { AvatarConfig, LevelElement } from '../types';
import { drawPetOnCanvas } from './petRenderer';

/**
 * Deterministic 32-bit hash from string/number seed so hand-drawn pencil
 * wobble stays consistent every frame and never flickers.
 */
export function hashSeed(input: string | number): number {
  const s = String(input);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRand(seed: number): number {
  let x = seed || 1;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return (x >>> 0) / 4294967296;
}

const MAX_PAPER_STAMPS = 460;
const MAX_PAPER_STAMP_PIXELS = 28_000_000;
const paperStampCache = new Map<string, { canvas: HTMLCanvasElement; pixels: number }>();
let totalPaperStampPixels = 0;

export function getOrBakePaperStamp(
  key: string,
  w: number,
  h: number,
  pad: number,
  drawFn: (octx: CanvasRenderingContext2D) => void
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (w < 2 || h < 2 || w > 3200 || h > 900) return null;
  const cw = Math.ceil(w + pad * 2);
  const ch = Math.ceil(h + pad * 2);
  const pixels = cw * ch;
  if (pixels > 520_000) return null;

  const hit = paperStampCache.get(key);
  if (hit) {
    // Refresh LRU order
    paperStampCache.delete(key);
    paperStampCache.set(key, hit);
    return hit.canvas;
  }

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const octx = canvas.getContext('2d');
  if (!octx) return null;

  octx.save();
  octx.translate(pad, pad);
  drawFn(octx);
  octx.restore();

  while (
    (paperStampCache.size >= MAX_PAPER_STAMPS ||
      totalPaperStampPixels + pixels > MAX_PAPER_STAMP_PIXELS) &&
    paperStampCache.size > 0
  ) {
    const oldestKey = paperStampCache.keys().next().value;
    if (!oldestKey) break;
    const evicted = paperStampCache.get(oldestKey);
    paperStampCache.delete(oldestKey);
    if (evicted) totalPaperStampPixels -= evicted.pixels;
  }

  paperStampCache.set(key, { canvas, pixels });
  totalPaperStampPixels += pixels;
  return canvas;
}

function appendPencilSegmentPath(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  passIdx: number,
  wobble: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const nx = -dy / len;
  const ny = dx / len;
  const segs = Math.max(2, Math.min(12, Math.ceil(len / 32)));
  ctx.moveTo(x1, y1);
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const r = seededRand(seed + i * 97 + passIdx * 7919) - 0.5;
    const offset = r * 2 * wobble;
    ctx.lineTo(x1 + dx * t + nx * offset, y1 + dy * t + ny * offset);
  }
  const endR = (seededRand(seed + passIdx * 3571 + 19) - 0.5) * wobble * 0.6;
  ctx.lineTo(x2 + nx * endR, y2 + ny * endR);
}

/**
 * Draws a slightly imperfect double-pass graphite pencil line segment.
 */
export function drawPencilLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  opts?: { color?: string; lineWidth?: number; wobble?: number; doublePass?: boolean }
) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;

  const color = opts?.color ?? '#1f2937';
  const lineWidth = opts?.lineWidth ?? 1.8;
  const wobble = opts?.wobble ?? 1.35;
  const doublePass = opts?.doublePass ?? true;

  const prevAlpha = ctx.globalAlpha;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.lineWidth = Math.max(0.75, lineWidth);
  ctx.globalAlpha = prevAlpha * 0.92;
  ctx.beginPath();
  appendPencilSegmentPath(ctx, x1, y1, x2, y2, seed, 0, wobble);
  ctx.stroke();

  if (doublePass) {
    ctx.lineWidth = Math.max(0.75, lineWidth * 0.72);
    ctx.globalAlpha = prevAlpha * 0.42;
    ctx.beginPath();
    appendPencilSegmentPath(ctx, x1, y1, x2, y2, seed, 1, wobble);
    ctx.stroke();
  }
  ctx.globalAlpha = prevAlpha;
}

/**
 * Draws an imperfect hand-sketched pencil rectangle border (optional light fill & crosshatch).
 * Batches all 4 edges per pass into 2 strokes total instead of 8 separate line calls.
 */
export function drawPencilRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: string | number,
  opts?: {
    fill?: string;
    stroke?: string;
    lineWidth?: number;
    wobble?: number;
    hatch?: boolean;
    hatchSpacing?: number;
    hatchAlpha?: number;
  }
) {
  const s = hashSeed(seed);
  if (opts?.fill) {
    ctx.fillStyle = opts.fill;
    ctx.fillRect(x, y, w, h);
  }
  if (opts?.hatch && w >= 10 && h >= 10) {
    drawPencilCrosshatch(ctx, x + 2, y + 2, w - 4, h - 4, s + 31, {
      spacing: opts.hatchSpacing ?? 12,
      alpha: opts.hatchAlpha ?? 0.16,
      color: opts.stroke ?? '#334155',
    });
  }
  const stroke = opts?.stroke ?? '#111827';
  const lw = opts?.lineWidth ?? 1.8;
  const wobble = opts?.wobble ?? Math.min(1.5, Math.max(0.6, Math.min(w, h) * 0.04));

  const prevAlpha = ctx.globalAlpha;
  ctx.strokeStyle = stroke;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.lineWidth = Math.max(0.75, lw);
  ctx.globalAlpha = prevAlpha * 0.92;
  ctx.beginPath();
  appendPencilSegmentPath(ctx, x, y, x + w, y, s + 1, 0, wobble);
  appendPencilSegmentPath(ctx, x + w, y, x + w, y + h, s + 2, 0, wobble);
  appendPencilSegmentPath(ctx, x + w, y + h, x, y + h, s + 3, 0, wobble);
  appendPencilSegmentPath(ctx, x, y + h, x, y, s + 4, 0, wobble);
  ctx.stroke();

  ctx.lineWidth = Math.max(0.75, lw * 0.72);
  ctx.globalAlpha = prevAlpha * 0.42;
  ctx.beginPath();
  appendPencilSegmentPath(ctx, x, y, x + w, y, s + 1, 1, wobble);
  appendPencilSegmentPath(ctx, x + w, y, x + w, y + h, s + 2, 1, wobble);
  appendPencilSegmentPath(ctx, x + w, y + h, x, y + h, s + 3, 1, wobble);
  appendPencilSegmentPath(ctx, x, y + h, x, y, s + 4, 1, wobble);
  ctx.stroke();

  ctx.globalAlpha = prevAlpha;
}

export function drawPencilCrosshatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  opts?: { spacing?: number; color?: string; alpha?: number }
) {
  const spacing = Math.max(6, opts?.spacing ?? 12);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = opts?.color ?? '#334155';
  ctx.lineWidth = 1;
  ctx.globalAlpha *= opts?.alpha ?? 0.18;
  ctx.beginPath();
  let idx = 0;
  for (let d = -h; d < w + h; d += spacing) {
    const jitter = (seededRand(seed + idx * 13) - 0.5) * 2.2;
    ctx.moveTo(x + d + jitter, y + h);
    ctx.lineTo(x + d + h * 0.85 - jitter, y);
    idx += 1;
  }
  ctx.stroke();
  ctx.restore();
}

export function drawPencilCircle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  seed: string | number,
  opts?: { fill?: string; stroke?: string; lineWidth?: number; wobble?: number }
) {
  if (r <= 0.5) return;
  const s = hashSeed(seed);
  const wobble = opts?.wobble ?? Math.min(1.4, r * 0.08);
  const pts = 14;

  ctx.save();
  if (opts?.fill) {
    ctx.fillStyle = opts.fill;
    ctx.beginPath();
    for (let i = 0; i < pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const dr = (seededRand(s + i * 29) - 0.5) * wobble * 1.4;
      const px = cx + Math.cos(a) * (r + dr);
      const py = cy + Math.sin(a) * (r + dr);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = opts?.stroke ?? '#111827';
  ctx.lineWidth = opts?.lineWidth ?? 1.7;
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.globalAlpha = pass === 0 ? 0.92 : 0.4;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const ii = i % pts;
      const a = (ii / pts) * Math.PI * 2;
      const dr = (seededRand(s + ii * 29 + pass * 401) - 0.5) * wobble * 1.6;
      const px = cx + Math.cos(a) * (r + dr);
      const py = cy + Math.sin(a) * (r + dr);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

const bgSkyCanvasMap = new Map<string, HTMLCanvasElement>();
let cachedCloudStamps: HTMLCanvasElement[] | null = null;
let cachedHillPlainStamps: HTMLCanvasElement[] | null = null;
let cachedHillTreeStamps: HTMLCanvasElement[] | null = null;

function ensurePaperBgStamps() {
  if (typeof document === 'undefined') return;
  if (!cachedCloudStamps) {
    cachedCloudStamps = [0, 1, 2].map((i) => {
      const c = document.createElement('canvas');
      c.width = 132;
      c.height = 96;
      const octx = c.getContext('2d');
      if (octx) {
        drawPencilCircle(octx, 36, 52, 24, `paper_cl_${i}_1`, {
          fill: '#ffffff',
          stroke: '#64748b',
          lineWidth: 1.3,
        });
        drawPencilCircle(octx, 60, 44, 28, `paper_cl_${i}_2`, {
          fill: '#ffffff',
          stroke: '#64748b',
          lineWidth: 1.3,
        });
        drawPencilCircle(octx, 84, 52, 22, `paper_cl_${i}_3`, {
          fill: '#ffffff',
          stroke: '#64748b',
          lineWidth: 1.3,
        });
      }
      return c;
    });
  }
  if (!cachedHillPlainStamps || !cachedHillTreeStamps) {
    cachedHillPlainStamps = [0, 1].map((odd) => {
      const hillR = 145 + odd * 30;
      const c = document.createElement('canvas');
      c.width = hillR * 2 + 16;
      c.height = hillR + 12;
      const octx = c.getContext('2d');
      if (octx) {
        const cx = hillR + 8;
        const cy = hillR + 10;
        octx.fillStyle = '#e5e7eb';
        octx.beginPath();
        octx.arc(cx, cy, hillR, Math.PI, 0);
        octx.fill();
        octx.strokeStyle = '#475569';
        octx.lineWidth = 1.6;
        octx.beginPath();
        octx.arc(cx, cy, hillR, Math.PI, 0);
        octx.stroke();
      }
      return c;
    });
    cachedHillTreeStamps = [0, 1].map((odd) => {
      const hillR = 145 + odd * 30;
      const c = document.createElement('canvas');
      c.width = hillR * 2 + 16;
      c.height = hillR + 106;
      const octx = c.getContext('2d');
      if (octx) {
        const cx = hillR + 8;
        const cy = c.height - 2;
        octx.fillStyle = '#e5e7eb';
        octx.beginPath();
        octx.arc(cx, cy, hillR, Math.PI, 0);
        octx.fill();
        octx.strokeStyle = '#475569';
        octx.lineWidth = 1.6;
        octx.beginPath();
        octx.arc(cx, cy, hillR, Math.PI, 0);
        octx.stroke();
        const tx = cx + 20;
        const baseTop = cy - hillR + 8;
        drawPencilLine(octx, tx - 6, baseTop, tx - 3, baseTop - 52, 500 + odd * 2, {
          color: '#334155',
          lineWidth: 2,
          wobble: 1.2,
        });
        drawPencilLine(octx, tx + 6, baseTop, tx + 3, baseTop - 52, 550 + odd * 2, {
          color: '#334155',
          lineWidth: 2,
          wobble: 1.2,
        });
        drawPencilCircle(octx, tx, baseTop - 68, 22, `paper_bgtree_${odd * 2}`, {
          fill: '#f1f5f9',
          stroke: '#334155',
          lineWidth: 1.5,
        });
      }
      return c;
    });
  }
}

/**
 * Draws the white notebook/sketchbook background + faint pencil doodles for Paper theme.
 */
export function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  parallaxX: number,
  alpha: number = 1
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  if (typeof document !== 'undefined' && canvasWidth > 0 && canvasHeight > 0) {
    const key = `${Math.round(canvasWidth)}x${Math.round(canvasHeight)}`;
    let bgSkyCanvas = bgSkyCanvasMap.get(key);
    if (!bgSkyCanvas) {
      if (bgSkyCanvasMap.size >= 4) {
        const oldestBg = bgSkyCanvasMap.keys().next().value;
        if (oldestBg) bgSkyCanvasMap.delete(oldestBg);
      }
      bgSkyCanvas = document.createElement('canvas');
      bgSkyCanvas.width = Math.max(1, Math.round(canvasWidth));
      bgSkyCanvas.height = Math.max(1, Math.round(canvasHeight));
      const bctx = bgSkyCanvas.getContext('2d');
      if (bctx) {
        const grad = bctx.createLinearGradient(0, 0, 0, canvasHeight);
        grad.addColorStop(0, '#fcfbf8');
        grad.addColorStop(0.6, '#f6f4ee');
        grad.addColorStop(1, '#edeae1');
        bctx.fillStyle = grad;
        bctx.fillRect(0, 0, canvasWidth, canvasHeight);

        bctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
        bctx.lineWidth = 1;
        bctx.beginPath();
        for (let y = 36; y < canvasHeight; y += 36) {
          bctx.moveTo(0, y);
          bctx.lineTo(canvasWidth, y);
        }
        bctx.stroke();

        const sunX = canvasWidth * 0.8;
        const sunY = 98;
        drawPencilCircle(bctx, sunX, sunY, 32, 'paper_sun', {
          fill: '#ffffff',
          stroke: '#475569',
          lineWidth: 1.6,
          wobble: 1.5,
        });
        bctx.strokeStyle = '#64748b';
        bctx.lineWidth = 1.3;
        bctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          appendPencilSegmentPath(
            bctx,
            sunX + Math.cos(ang) * 40,
            sunY + Math.sin(ang) * 40,
            sunX + Math.cos(ang) * 52,
            sunY + Math.sin(ang) * 52,
            1000 + i,
            0,
            0.7
          );
        }
        bctx.stroke();
      }
      bgSkyCanvasMap.set(key, bgSkyCanvas);
    }
    ctx.drawImage(bgSkyCanvas, 0, 0, canvasWidth, canvasHeight);
  } else {
    ctx.fillStyle = '#f6f4ee';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  // Faint vertical sketch grid accents
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.06)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const gridOffset = ((parallaxX * 0.4) % 72 + 72) % 72;
  for (let x = gridOffset; x < canvasWidth; x += 72) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvasHeight);
  }
  ctx.stroke();

  ensurePaperBgStamps();

  // Hand-drawn sketchy clouds (stamped)
  if (cachedCloudStamps) {
    ctx.globalAlpha = 0.6 * alpha;
    for (let i = 0; i < 5; i++) {
      const cx = ((((parallaxX * 0.65 + i * 380) % (canvasWidth + 420)) + (canvasWidth + 420)) % (canvasWidth + 420)) - 90;
      const cy = 88 + (i % 3) * 42;
      const stamp = cachedCloudStamps[i % cachedCloudStamps.length];
      ctx.drawImage(stamp, cx - 36, cy - 52);
    }
  }

  // Sketchy background hills & wobbly pencil trees (stamped)
  if (cachedHillPlainStamps && cachedHillTreeStamps) {
    ctx.globalAlpha = 0.34 * alpha;
    for (let i = 0; i < 6; i++) {
      const hx = ((((parallaxX * 0.8 + i * 340) % (canvasWidth + 420)) + (canvasWidth + 420)) % (canvasWidth + 420)) - 120;
      const odd = i % 2;
      const stamp = odd === 0 ? cachedHillTreeStamps[odd] : cachedHillPlainStamps[odd];
      ctx.drawImage(stamp, hx - stamp.width * 0.5, canvasHeight - stamp.height + 2);
    }
  }

  ctx.restore();
}

/**
 * Draws Ground or Grass in white/grey/black sketchy pencil style.
 */
export function drawPaperGroundOrGrass(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  simplifyDetail: boolean = false
) {
  const pad = 8;
  const key = `gg:${elem.id}:${elem.type}:${elem.width}x${elem.height}:${simplifyDetail ? 1 : 0}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    const isGrass = elem.type === 'grass';
    drawPencilRect(c, ox, oy, elem.width, elem.height, s, {
      fill: isGrass ? '#e5e7eb' : '#d1d5db',
      stroke: '#111827',
      lineWidth: 2,
      wobble: 1.4,
      hatch: !simplifyDetail,
      hatchSpacing: 14,
      hatchAlpha: 0.2,
    });

    if (isGrass) {
      const capH = Math.min(14, elem.height * 0.35);
      c.fillStyle = '#ffffff';
      c.fillRect(ox + 1, oy + 1, Math.max(2, elem.width - 2), capH);
      drawPencilLine(c, ox, oy + capH, ox + elem.width, oy + capH, s + 99, {
        color: '#1f2937',
        lineWidth: 1.6,
        wobble: 1.5,
      });
      if (!simplifyDetail) {
        c.strokeStyle = '#1f2937';
        c.lineWidth = 1.3;
        c.beginPath();
        for (let gx = 8; gx < elem.width - 8; gx += 18) {
          const tilt = (seededRand(s + Math.floor(elem.x + gx)) - 0.5) * 4;
          c.moveTo(ox + gx, oy);
          c.lineTo(ox + gx + 3 + tilt, oy - 5);
          c.lineTo(ox + gx + 6, oy);
        }
        c.stroke();
      }
    }
  };

  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) {
    ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  } else {
    renderRaw(ctx, elem.x, elem.y);
  }
}

export function drawPaperPlatform(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  opts?: {
    isMoving?: boolean;
    axis?: 'horizontal' | 'vertical';
    range?: number;
    initialX?: number;
    initialY?: number;
    isShaking?: boolean;
    isBroken?: boolean;
    shakeX?: number;
    shakeY?: number;
    opacity?: number;
  }
) {
  if (opts?.isBroken && opts.initialX !== undefined && opts.initialY !== undefined) {
    ctx.save();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(opts.initialX, opts.initialY, elem.width, elem.height);
    ctx.restore();
    return;
  }

  if (opts?.isMoving && opts.initialX !== undefined && opts.initialY !== undefined) {
    const range = Math.max(16, opts.range ?? 120);
    const axis = opts.axis || 'horizontal';
    const rcx = opts.initialX + elem.width / 2;
    const rcy = opts.initialY + elem.height / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    if (axis === 'vertical') {
      ctx.moveTo(rcx, rcy - range);
      ctx.lineTo(rcx, rcy + range);
    } else {
      ctx.moveTo(rcx - range, rcy);
      ctx.lineTo(rcx + range, rcy);
    }
    ctx.stroke();
    ctx.restore();
  }

  const dx = opts?.shakeX ?? 0;
  const dy = opts?.shakeY ?? 0;
  const x = elem.x + dx;
  const y = elem.y + dy;
  const pad = 6;
  const axis = opts?.axis || 'horizontal';
  const key = `plat:${elem.id}:${elem.type}:${elem.width}x${elem.height}:${axis}:${opts?.isMoving ? 1 : 0}:${opts?.isShaking ? 1 : 0}`;

  const renderBody = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const fill =
      elem.type === 'crumble'
        ? opts?.isShaking
          ? '#9ca3af'
          : '#d1d5db'
        : elem.type === 'fallingplatform'
        ? '#e5e7eb'
        : opts?.isMoving
        ? '#f3f4f6'
        : '#ffffff';

    drawPencilRect(c, ox, oy, elem.width, elem.height, elem.id, {
      fill,
      stroke: '#111827',
      lineWidth: 1.8,
      wobble: 1.2,
      hatch: elem.type === 'crumble' || elem.type === 'fallingplatform',
      hatchSpacing: 10,
      hatchAlpha: 0.24,
    });

    c.fillStyle = elem.type === 'movingplatform' ? '#111827' : '#d1d5db';
    c.fillRect(ox + 2, oy + 2, Math.max(2, elem.width - 4), 3.5);

    if (elem.type === 'crumble') {
      const s = hashSeed(elem.id);
      drawPencilLine(c, ox + elem.width * 0.45, oy + 2, ox + elem.width * 0.35, oy + elem.height - 2, s + 8, {
        color: '#111827',
        lineWidth: 1.6,
        wobble: 2.1,
      });
    } else if (elem.type === 'fallingplatform') {
      const fcx = ox + elem.width / 2;
      const fcy = oy + elem.height / 2 + 1;
      drawPencilLine(c, fcx - 5, fcy - 2, fcx, fcy + 4, hashSeed(elem.id) + 11, {
        color: '#111827',
        lineWidth: 1.8,
        wobble: 0.6,
      });
      drawPencilLine(c, fcx, fcy + 4, fcx + 5, fcy - 2, hashSeed(elem.id) + 12, {
        color: '#111827',
        lineWidth: 1.8,
        wobble: 0.6,
      });
    } else if (opts?.isMoving) {
      const midX = ox + elem.width / 2;
      const midY = oy + elem.height / 2 + 1;
      c.fillStyle = '#111827';
      if (axis === 'vertical') {
        c.beginPath();
        c.moveTo(midX - 4, midY - 2);
        c.lineTo(midX, midY - 6);
        c.lineTo(midX + 4, midY - 2);
        c.moveTo(midX - 4, midY + 2);
        c.lineTo(midX, midY + 6);
        c.lineTo(midX + 4, midY + 2);
        c.fill();
      } else {
        c.beginPath();
        c.moveTo(midX - 7, midY);
        c.lineTo(midX - 2, midY - 4);
        c.lineTo(midX - 2, midY + 4);
        c.moveTo(midX + 7, midY);
        c.lineTo(midX + 2, midY - 4);
        c.lineTo(midX + 2, midY + 4);
        c.fill();
      }
    }
  };

  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderBody(octx, 0, 0));
  const hasOpacity = opts?.opacity !== undefined && opts.opacity < 1;
  const prevAlpha = ctx.globalAlpha;
  if (hasOpacity) ctx.globalAlpha = prevAlpha * (opts?.opacity ?? 1);
  if (stamp) {
    ctx.drawImage(stamp, x - pad, y - pad);
  } else {
    renderBody(ctx, x, y);
  }
  if (hasOpacity) ctx.globalAlpha = prevAlpha;
}

export function drawPaperSpikes(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const dir = elem.spikeDir || 'up';
  const pad = 5;
  const key = `spike:${elem.id}:${dir}:${elem.width}x${elem.height}`;

  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const spikeCount = Math.max(
      1,
      Math.round((dir === 'up' || dir === 'down' ? elem.width : elem.height) / 16)
    );
    const step = (dir === 'up' || dir === 'down' ? elem.width : elem.height) / spikeCount;
    const baseSeed = hashSeed(elem.id);

    const pts: Array<[number, number, number, number, number, number]> = [];
    for (let i = 0; i < spikeCount; i++) {
      let p1x = 0, p1y = 0, p2x = 0, p2y = 0, p3x = 0, p3y = 0;
      if (dir === 'up') {
        const sx = ox + i * step;
        p1x = sx; p1y = oy + elem.height;
        p2x = sx + step / 2; p2y = oy;
        p3x = sx + step; p3y = oy + elem.height;
      } else if (dir === 'down') {
        const sx = ox + i * step;
        p1x = sx; p1y = oy;
        p2x = sx + step / 2; p2y = oy + elem.height;
        p3x = sx + step; p3y = oy;
      } else if (dir === 'left') {
        const sy = oy + i * step;
        p1x = ox + elem.width; p1y = sy;
        p2x = ox; p2y = sy + step / 2;
        p3x = ox + elem.width; p3y = sy + step;
      } else {
        const sy = oy + i * step;
        p1x = ox; p1y = sy;
        p2x = ox + elem.width; p2y = sy + step / 2;
        p3x = ox; p3y = sy + step;
      }
      pts.push([p1x, p1y, p2x, p2y, p3x, p3y]);
    }

    // Batch base fills
    c.fillStyle = '#e5e7eb';
    c.beginPath();
    for (const [p1x, p1y, p2x, p2y, p3x, p3y] of pts) {
      c.moveTo(p1x, p1y);
      c.lineTo(p2x, p2y);
      c.lineTo(p3x, p3y);
      c.closePath();
    }
    c.fill();

    // Batch charcoal shaded halves
    c.fillStyle = '#9ca3af';
    c.beginPath();
    for (const [p1x, p1y, p2x, p2y, p3x, p3y] of pts) {
      c.moveTo((p1x + p3x) * 0.5, (p1y + p3y) * 0.5);
      c.lineTo(p2x, p2y);
      c.lineTo(p3x, p3y);
      c.closePath();
    }
    c.fill();

    // Batch sketchy outlines (pass 0 + pass 1)
    const prevA = c.globalAlpha;
    c.strokeStyle = '#111827';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 1.6;
    c.globalAlpha = prevA * 0.92;
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const [p1x, p1y, p2x, p2y, p3x, p3y] = pts[i];
      appendPencilSegmentPath(c, p1x, p1y, p2x, p2y, baseSeed + i * 3 + 1, 0, 0.9);
      appendPencilSegmentPath(c, p2x, p2y, p3x, p3y, baseSeed + i * 3 + 2, 0, 0.9);
      appendPencilSegmentPath(c, p3x, p3y, p1x, p1y, baseSeed + i * 3 + 3, 0, 0.9);
    }
    c.stroke();

    c.lineWidth = 1.15;
    c.globalAlpha = prevA * 0.42;
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const [p1x, p1y, p2x, p2y, p3x, p3y] = pts[i];
      appendPencilSegmentPath(c, p1x, p1y, p2x, p2y, baseSeed + i * 3 + 1, 1, 0.9);
      appendPencilSegmentPath(c, p2x, p2y, p3x, p3y, baseSeed + i * 3 + 2, 1, 0.9);
    }
    c.stroke();
    c.globalAlpha = prevA;
  };

  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) {
    ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  } else {
    renderRaw(ctx, elem.x, elem.y);
  }
}

export function drawPaperSpring(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `spring:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilRect(c, ox + 2, oy + elem.height - 6, elem.width - 4, 6, s + 1, {
      fill: '#9ca3af',
      stroke: '#111827',
      lineWidth: 1.5,
    });
    drawPencilLine(c, ox + 8, oy + elem.height - 6, ox + elem.width - 8, oy + elem.height - 12, s + 2, {
      color: '#1f2937',
      lineWidth: 2.2,
      wobble: 0.8,
    });
    drawPencilLine(c, ox + elem.width - 8, oy + elem.height - 12, ox + 8, oy + elem.height - 18, s + 3, {
      color: '#1f2937',
      lineWidth: 2.2,
      wobble: 0.8,
    });
    drawPencilLine(c, ox + 8, oy + elem.height - 18, ox + elem.width - 8, oy + 8, s + 4, {
      color: '#1f2937',
      lineWidth: 2.2,
      wobble: 0.8,
    });
    drawPencilRect(c, ox + 3, oy + 2, elem.width - 6, 8, s + 5, {
      fill: '#1f2937',
      stroke: '#111827',
      lineWidth: 1.6,
    });
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) {
    ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  } else {
    renderRaw(ctx, elem.x, elem.y);
  }
}

export function drawPaperCoin(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number
) {
  const cx = elem.x + elem.width / 2;
  const cy = elem.y + elem.height / 2 + Math.sin(animSec * 4 + elem.x * 0.02) * 2.5;
  const r = Math.max(6, Math.min(elem.width, elem.height) / 2);
  const rKey = Math.round(r * 2);
  const pad = 4;
  const size = rKey + 2;
  const stamp = getOrBakePaperStamp(`coin:${rKey}`, size, size, pad, (octx) => {
    const oc = size * 0.5;
    drawPencilCircle(octx, oc, oc, r, `coin_${rKey}`, {
      fill: '#ffffff',
      stroke: '#111827',
      lineWidth: 1.8,
      wobble: 0.9,
    });
    drawPencilLine(octx, oc, oc - r * 0.45, oc, oc + r * 0.45, 55 + rKey, {
      color: '#111827',
      lineWidth: 1.8,
      wobble: 0.6,
    });
  });
  if (stamp) {
    ctx.drawImage(stamp, cx - stamp.width * 0.5, cy - stamp.height * 0.5);
    return;
  }
  drawPencilCircle(ctx, cx, cy, r, elem.id, {
    fill: '#ffffff',
    stroke: '#111827',
    lineWidth: 1.8,
    wobble: 1.0,
  });
  drawPencilLine(ctx, cx, cy - r * 0.45, cx, cy + r * 0.45, hashSeed(elem.id) + 55, {
    color: '#111827',
    lineWidth: 1.8,
    wobble: 0.7,
  });
}

export function drawPaperCheckpoint(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  isReached: boolean
) {
  const pad = 5;
  const key = `cp:${elem.id}:${elem.width}x${elem.height}:${isReached ? 1 : 0}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilLine(c, ox + 8, oy, ox + 8, oy + elem.height, s + 1, {
      color: '#111827',
      lineWidth: 2.4,
      wobble: 1.1,
    });
    c.fillStyle = isReached ? '#111827' : '#e5e7eb';
    c.beginPath();
    c.moveTo(ox + 10, oy + 4);
    c.lineTo(ox + elem.width, oy + 15);
    c.lineTo(ox + 10, oy + 26);
    c.closePath();
    c.fill();
    drawPencilLine(c, ox + 10, oy + 4, ox + elem.width, oy + 15, s + 2, {
      color: '#111827',
      lineWidth: 1.6,
      wobble: 0.8,
    });
    drawPencilLine(c, ox + elem.width, oy + 15, ox + 10, oy + 26, s + 3, {
      color: '#111827',
      lineWidth: 1.6,
      wobble: 0.8,
    });
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) {
    ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  } else {
    renderRaw(ctx, elem.x, elem.y);
  }
}

/**
 * End-of-level Paper goal: a hand-drawn sketchbook/easel stand with a pencil pole
 * and checkered pencil banner, matching the user's sketch!
 */
export function drawPaperGoalStand(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number
) {
  const s = hashSeed(elem.id);
  const poleX = elem.x + 8;

  // Baked static easel base + pencil flagpole
  const basePad = 6;
  const baseStamp = getOrBakePaperStamp(
    `goalbase:${elem.id}:${elem.width}x${elem.height}`,
    elem.width,
    elem.height,
    basePad,
    (octx) => {
      const boardW = Math.max(22, elem.width * 0.65);
      const boardH = 16;
      const boardX = 2;
      const boardY = elem.height - 20;
      drawPencilLine(octx, boardX + 4, boardY + boardH, boardX + 1, elem.height, s + 20, {
        color: '#111827',
        lineWidth: 1.8,
        wobble: 0.7,
      });
      drawPencilLine(octx, boardX + boardW - 4, boardY + boardH, boardX + boardW - 1, elem.height, s + 21, {
        color: '#111827',
        lineWidth: 1.8,
        wobble: 0.7,
      });
      drawPencilRect(octx, boardX, boardY, boardW, boardH, s + 22, {
        fill: '#ffffff',
        stroke: '#111827',
        lineWidth: 1.6,
        wobble: 0.8,
      });
      drawPencilLine(octx, boardX + 4, boardY + 6, boardX + boardW - 5, boardY + 6, s + 23, {
        color: '#475569',
        lineWidth: 1.2,
        wobble: 0.6,
      });
      drawPencilLine(octx, boardX + 4, boardY + 10, boardX + boardW - 8, boardY + 11, s + 24, {
        color: '#475569',
        lineWidth: 1.2,
        wobble: 0.6,
      });

      drawPencilRect(octx, 6, 8, 5, elem.height - 8, s + 1, {
        fill: '#e5e7eb',
        stroke: '#111827',
        lineWidth: 1.5,
        wobble: 0.9,
      });
      octx.fillStyle = '#ffffff';
      octx.beginPath();
      octx.moveTo(5, 8);
      octx.lineTo(8.5, -2);
      octx.lineTo(12, 8);
      octx.closePath();
      octx.fill();
      octx.fillStyle = '#111827';
      octx.beginPath();
      octx.moveTo(7, 3);
      octx.lineTo(8.5, -2);
      octx.lineTo(10, 3);
      octx.closePath();
      octx.fill();
    }
  );
  if (baseStamp) {
    ctx.drawImage(baseStamp, elem.x - basePad, elem.y - basePad);
  }

  // Baked checkered banner (gentle vertical bob)
  const fw = Math.max(24, elem.width - 8);
  const fh = 30;
  const fx = poleX + 3;
  const fy = elem.y + 10 + Math.sin(animSec * 3.5) * 1.2;
  const flagPad = 4;
  const flagStamp = getOrBakePaperStamp(`goalflag:${elem.id}:${Math.round(fw)}`, fw, fh, flagPad, (octx) => {
    const cols = 4;
    const rows = 3;
    const cw = fw / cols;
    const ch = fh / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        octx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#1f2937';
        octx.fillRect(c * cw, r * ch, cw, ch);
      }
    }
    drawPencilRect(octx, 0, 0, fw, fh, s + 9, {
      stroke: '#111827',
      lineWidth: 1.8,
      wobble: 1.1,
    });
  });
  if (flagStamp) {
    ctx.drawImage(flagStamp, fx - flagPad, fy - flagPad);
  }
}

/**
 * Draws the player cube in white/grey/black sketchy pencil art ("your cube").
 */
export function drawPaperAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  facing: 'left' | 'right',
  squashX: number,
  squashY: number,
  avatarConfig: AvatarConfig,
  gravityDir: 1 | -1 = 1
) {
  ctx.save();
  const px = x + width / 2;
  const cy = y + height / 2;
  ctx.translate(px, cy);
  ctx.scale(facing === 'left' ? -squashX : squashX, gravityDir * squashY);

  const hw = width / 2;
  const hh = height / 2;
  const rw = Math.max(4, Math.round(width));
  const rh = Math.max(4, Math.round(height));
  const pad = 4;
  const cubeName = avatarConfig.name || 'player_cube';
  const bodyStamp = getOrBakePaperStamp(`avatar:${cubeName}:${rw}x${rh}`, rw, rh, pad, (octx) => {
    octx.fillStyle = '#d1d5db';
    octx.fillRect(1, rh * 0.78, rw - 2, rh * 0.22);
    drawPencilRect(octx, 0, 0, rw, rh, cubeName, {
      fill: '#ffffff',
      stroke: '#111827',
      lineWidth: 2,
      wobble: 1.0,
    });
    drawPencilCrosshatch(octx, 2, rh * 0.74, rw - 4, rh * 0.22, 404, {
      spacing: 5,
      color: '#475569',
      alpha: 0.35,
    });
  });

  if (bodyStamp) {
    ctx.drawImage(bodyStamp, -hw - pad, -hh - pad);
  } else {
    ctx.fillStyle = '#d1d5db';
    ctx.fillRect(-hw + 1, -hh + height * 0.78, width - 2, height * 0.22);
    drawPencilRect(ctx, -hw, -hh, width, height, cubeName, {
      fill: '#ffffff',
      stroke: '#111827',
      lineWidth: 2,
      wobble: 1.0,
    });
  }

  // Hand-drawn eyes & happy smile
  ctx.strokeStyle = '#111827';
  ctx.fillStyle = '#111827';
  ctx.lineWidth = Math.max(1.5, width * 0.075);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-width * 0.14, -height * 0.16);
  ctx.lineTo(-width * 0.14, height * 0.02);
  ctx.moveTo(width * 0.18, -height * 0.16);
  ctx.lineTo(width * 0.18, height * 0.02);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(width * 0.02, height * 0.08, width * 0.16, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a sketchy pencil contour around any auxiliary/addon/enemy box in Paper theme.
 */
export function drawPaperContourOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: string | number
) {
  drawPencilRect(ctx, x, y, w, h, seed, {
    stroke: 'rgba(17, 24, 39, 0.78)',
    lineWidth: 1.5,
    wobble: 1.0,
  });
}

/**
 * Animated end-of-level Paper sequence:
 * When you touch the goal, a graphite pencil sketches out a miniature drawing
 * of the level map on paper before opening the Victory screen.
 */
export function drawPaperVictorySketchOverlay(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  elements: LevelElement[],
  progress: number, // 0..1
  mapTitle: string
) {
  const p = Math.max(0, Math.min(1, progress));
  ctx.save();

  // Soft translucent white/grey wash
  ctx.fillStyle = `rgba(248, 250, 252, ${(Math.min(1, p * 2.5) * 0.68).toFixed(2)})`;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  const cardW = Math.min(520, canvasWidth * 0.86);
  const cardH = Math.min(310, canvasHeight * 0.72);
  const cardX = (canvasWidth - cardW) / 2;
  const cardY = (canvasHeight - cardH) / 2;

  // Sketch paper sheet
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#fcfbf8';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 16);
  ctx.fill();
  ctx.restore();

  drawPencilRect(ctx, cardX + 4, cardY + 4, cardW - 8, cardH - 8, 'victory_sheet', {
    stroke: '#111827',
    lineWidth: 2,
    wobble: 1.2,
  });

  // Notebook ruled lines inside card
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let ly = cardY + 48; ly < cardY + cardH - 18; ly += 22) {
    ctx.moveTo(cardX + 14, ly);
    ctx.lineTo(cardX + cardW - 14, ly);
  }
  ctx.stroke();

  // Compute bounds of the level to sketch inside the sheet
  const padL = cardX + 26;
  const padT = cardY + 58;
  const areaW = cardW - 52;
  const areaH = cardH - 96;

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const drawables = elements.filter(
    (e) =>
      e.type !== 'trigger' &&
      e.type !== 'fogzone' &&
      e.type !== 'particleemitter'
  );
  for (const el of drawables) {
    if (el.x < minX) minX = el.x;
    if (el.y < minY) minY = el.y;
    if (el.x + el.width > maxX) maxX = el.x + el.width;
    if (el.y + el.height > maxY) maxY = el.y + el.height;
  }
  if (!Number.isFinite(minX)) {
    minX = 0; minY = 0; maxX = 1000; maxY = 600;
  }
  const worldW = Math.max(200, maxX - minX);
  const worldH = Math.max(160, maxY - minY);
  const scale = Math.min(areaW / worldW, areaH / worldH);
  const offX = padL + (areaW - worldW * scale) / 2 - minX * scale;
  const offY = padT + (areaH - worldH * scale) / 2 - minY * scale;

  // Sort left-to-right so the pencil progressively draws the level from start to finish!
  const sorted = [...drawables].sort((a, b) => a.x - b.x || a.y - b.y);
  const drawFraction = Math.min(1, p / 0.82);
  const visibleCount = Math.max(1, Math.floor(sorted.length * drawFraction));

  let tipX = padL + areaW * 0.5;
  let tipY = padT + areaH * 0.5;

  for (let i = 0; i < visibleCount; i++) {
    const el = sorted[i];
    const ex = offX + el.x * scale;
    const ey = offY + el.y * scale;
    const ew = Math.max(3, el.width * scale);
    const eh = Math.max(3, el.height * scale);

    if (el.type === 'flag' || el.type === 'coinvault') {
      ctx.fillStyle = '#111827';
      ctx.fillRect(ex, ey, Math.max(2, ew * 0.2), eh);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(ex + ew * 0.2, ey, Math.max(5, ew * 0.7), Math.max(4, eh * 0.4));
    } else if (el.type === 'coin' || el.type === 'starcoin' || el.type === 'bumperorb') {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(ex + ew / 2, ey + eh / 2, Math.max(2, Math.min(ew, eh) * 0.45), 0, Math.PI * 2);
      ctx.stroke();
    } else if (el.type === 'spike') {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ex, ey + eh);
      ctx.lineTo(ex + ew * 0.5, ey);
      ctx.lineTo(ex + ew, ey + eh);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.fillStyle =
        el.type === 'boss' ||
        el.type === 'chaser' ||
        el.type === 'hopper' ||
        el.type === 'flyer' ||
        el.type === 'shieldguard' ||
        el.type === 'spider'
          ? '#6b7280'
          : '#e5e7eb';
      ctx.fillRect(ex, ey, ew, eh);
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(ex, ey, ew, eh);
    }

    if (i === visibleCount - 1) {
      tipX = ex + ew * 0.5;
      tipY = ey + eh * 0.5;
    }
  }

  // Header & footer caption
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mapTitle || 'PaperWhite Course', cardX + 20, cardY + 32);

  if (p > 0.72) {
    const labelAlpha = Math.min(1, (p - 0.72) / 0.2);
    ctx.save();
    ctx.globalAlpha = labelAlpha;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1f2937';
    ctx.fillText('COURSE SKETCHED', cardX + cardW - 22, cardY + 32);
    ctx.restore();
  }

  // Animated Wooden Pencil sketching across the paper
  const wobbleX = Math.sin(p * 42) * 5;
  const wobbleY = Math.cos(p * 33) * 4;
  const px = tipX + wobbleX;
  const py = tipY + wobbleY;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.68);
  // Tip
  ctx.fillStyle = '#e5e7eb';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(10, -5);
  ctx.lineTo(10, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Graphite lead point
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(4, -2);
  ctx.lineTo(4, 2);
  ctx.closePath();
  ctx.fill();
  // Pencil body
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(10, -5, 42, 10);
  ctx.strokeRect(10, -5, 42, 10);
  // Ferrule & eraser in greyscale
  ctx.fillStyle = '#64748b';
  ctx.fillRect(52, -5, 6, 10);
  ctx.strokeRect(52, -5, 6, 10);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(58, -5, 8, 10);
  ctx.strokeRect(58, -5, 8, 10);
  ctx.restore();

  ctx.restore();
}

export function drawPaperWoodBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `wood:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilRect(c, ox, oy, elem.width, elem.height, s, {
      fill: '#f5f4ef',
      stroke: '#111827',
      lineWidth: 1.9,
      wobble: 1.1,
    });

    const plankRows = elem.height >= 44 ? Math.max(2, Math.round(elem.height / 20)) : 2;
    c.strokeStyle = '#1f2937';
    c.lineWidth = 1.4;
    c.beginPath();
    for (let r = 1; r < plankRows; r++) {
      const py = oy + (elem.height * r) / plankRows;
      appendPencilSegmentPath(c, ox + 1, py, ox + elem.width - 1, py, s + r * 17, 0, 0.9);
    }
    c.stroke();

    const stepX = Math.max(28, Math.min(54, elem.width / 3));
    c.strokeStyle = '#64748b';
    c.lineWidth = 1;
    c.beginPath();
    for (let gx = 12; gx < elem.width - 14; gx += stepX) {
      const worldGx = elem.x + gx;
      const gy = oy + elem.height * (0.28 + seededRand(s + Math.floor(worldGx)) * 0.44);
      appendPencilSegmentPath(
        c,
        ox + gx,
        gy,
        ox + Math.min(elem.width - 6, gx + 16),
        gy + (seededRand(s + Math.floor(worldGx) + 3) - 0.5) * 3,
        s + Math.floor(worldGx),
        0,
        0.8
      );
    }
    c.stroke();

    c.fillStyle = '#334155';
    c.beginPath();
    const nailOffsets: Array<[number, number]> = [
      [ox + 6, oy + 6],
      [ox + elem.width - 6, oy + 6],
      [ox + 6, oy + elem.height - 6],
      [ox + elem.width - 6, oy + elem.height - 6],
    ];
    for (const [nx, ny] of nailOffsets) {
      c.moveTo(nx + 1.8, ny);
      c.arc(nx, ny, 1.8, 0, Math.PI * 2);
    }
    c.fill();
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperBrickBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `brick:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilRect(c, ox, oy, elem.width, elem.height, s, {
      fill: '#f3f4f6',
      stroke: '#111827',
      lineWidth: 1.9,
      wobble: 1.1,
    });

    const rowH = Math.max(12, Math.min(18, elem.height / Math.max(1, Math.round(elem.height / 16))));
    const brickW = 26;
    const rows = Math.max(1, Math.round(elem.height / rowH));
    const actualRowH = elem.height / rows;

    c.save();
    c.beginPath();
    c.rect(ox + 1, oy + 1, Math.max(1, elem.width - 2), Math.max(1, elem.height - 2));
    c.clip();

    c.fillStyle = '#e5e7eb';
    for (let r = 0; r < rows; r++) {
      const ry = oy + r * actualRowH;
      const offset = r % 2 === 1 ? brickW * 0.5 : 0;
      for (let bx = -offset; bx < elem.width; bx += brickW) {
        if ((r + Math.floor(bx / brickW)) % 2 === 0) {
          c.fillRect(ox + bx, ry, brickW, actualRowH);
        }
      }
    }

    c.strokeStyle = '#334155';
    c.lineWidth = 1.2;
    c.beginPath();
    for (let r = 0; r < rows; r++) {
      const ry = oy + r * actualRowH;
      const offset = r % 2 === 1 ? brickW * 0.5 : 0;
      for (let bx = -offset; bx < elem.width; bx += brickW) {
        if (bx > 2) {
          appendPencilSegmentPath(c, ox + bx, ry, ox + bx, ry + actualRowH, s + r * 31 + Math.floor(elem.x + bx), 0, 0.7);
        }
      }
    }
    c.stroke();

    c.strokeStyle = '#1f2937';
    c.lineWidth = 1.3;
    c.beginPath();
    for (let r = 1; r < rows; r++) {
      const ry = oy + r * actualRowH;
      appendPencilSegmentPath(c, ox, ry, ox + elem.width, ry, s + r * 73, 0, 0.9);
    }
    c.stroke();
    c.restore();
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperMetalBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `metal:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilRect(c, ox, oy, elem.width, elem.height, s, {
      fill: '#e5e7eb',
      stroke: '#111827',
      lineWidth: 2,
      wobble: 1.0,
    });

    const cellSize = 24;
    const cols = Math.max(1, Math.round(elem.width / cellSize));
    const rows = Math.max(1, Math.round(elem.height / cellSize));
    const cw = elem.width / cols;
    const ch = elem.height / rows;

    c.fillStyle = '#f8fafc';
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        if ((r + col) % 2 === 0) {
          c.fillRect(ox + col * cw + 2, oy + r * ch + 2, Math.max(2, cw - 4), Math.max(2, ch - 4));
        }
      }
    }

    c.strokeStyle = '#334155';
    c.lineWidth = 1.2;
    c.beginPath();
    for (let col = 1; col < cols; col++) {
      const px = ox + col * cw;
      appendPencilSegmentPath(c, px, oy + 1, px, oy + elem.height - 1, s + col * 41, 0, 0.6);
    }
    for (let r = 1; r < rows; r++) {
      const py = oy + r * ch;
      appendPencilSegmentPath(c, ox + 1, py, ox + elem.width - 1, py, s + r * 59, 0, 0.6);
    }
    c.stroke();

    if (cw >= 16 && ch >= 16) {
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 1;
      c.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const px = ox + col * cw;
          const py = oy + r * ch;
          appendPencilSegmentPath(c, px + 4, py + ch * 0.45, px + cw * 0.45, py + 4, s + r * 19 + col, 0, 0.5);
        }
      }
      c.stroke();

      c.fillStyle = '#334155';
      c.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const rx = ox + col * cw + 4.5;
          const ry = oy + r * ch + 4.5;
          c.moveTo(rx + 1.3, ry);
          c.arc(rx, ry, 1.3, 0, Math.PI * 2);
        }
      }
      c.fill();
    }
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperStoneBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `stone:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilRect(c, ox, oy, elem.width, elem.height, s, {
      fill: '#e2e4e8',
      stroke: '#111827',
      lineWidth: 2,
      wobble: 1.3,
      hatch: true,
      hatchSpacing: 14,
      hatchAlpha: 0.16,
    });
    c.fillStyle = '#ffffff';
    c.fillRect(ox + 2, oy + 2, Math.max(2, elem.width - 4), 4);
    if (elem.width >= 24 && elem.height >= 24) {
      drawPencilLine(
        c,
        ox + elem.width * 0.25,
        oy + elem.height * 0.3,
        ox + elem.width * 0.52,
        oy + elem.height * 0.52,
        s + 13,
        { color: '#475569', lineWidth: 1.2, wobble: 1.2, doublePass: false }
      );
      drawPencilLine(
        c,
        ox + elem.width * 0.52,
        oy + elem.height * 0.52,
        ox + elem.width * 0.72,
        oy + elem.height * 0.78,
        s + 14,
        { color: '#475569', lineWidth: 1.2, wobble: 1.2, doublePass: false }
      );
    }
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperGirderBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `girder:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilRect(c, ox, oy, elem.width, elem.height, s, {
      fill: '#f1f5f9',
      stroke: '#111827',
      lineWidth: 1.8,
      wobble: 1.0,
    });
    const segW = Math.max(18, Math.min(34, elem.height * 1.1));
    c.strokeStyle = '#334155';
    c.lineWidth = 1.3;
    c.beginPath();
    for (let gx = 0; gx < elem.width - 6; gx += segW) {
      const sw = Math.min(segW, elem.width - gx);
      appendPencilSegmentPath(c, ox + gx + 2, oy + 3, ox + gx + sw - 2, oy + elem.height - 3, s + Math.floor(elem.x + gx), 0, 0.7);
      appendPencilSegmentPath(c, ox + gx + sw - 2, oy + 3, ox + gx + 2, oy + elem.height - 3, s + Math.floor(elem.x + gx) + 7, 0, 0.7);
    }
    c.stroke();
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperScaffoldBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `scaffold:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    const deckH = Math.max(6, Math.min(10, elem.height * 0.25));
    drawPencilRect(c, ox, oy, elem.width, deckH, s + 1, {
      fill: '#ffffff',
      stroke: '#111827',
      lineWidth: 1.7,
      wobble: 0.9,
    });
    drawPencilLine(c, ox + 3, oy + deckH, ox + 3, oy + elem.height, s + 2, {
      color: '#111827',
      lineWidth: 1.8,
      wobble: 0.9,
    });
    drawPencilLine(c, ox + elem.width - 3, oy + deckH, ox + elem.width - 3, oy + elem.height, s + 3, {
      color: '#111827',
      lineWidth: 1.8,
      wobble: 0.9,
    });
    drawPencilLine(c, ox + 4, oy + deckH, ox + elem.width - 4, oy + elem.height, s + 4, {
      color: '#475569',
      lineWidth: 1.3,
      wobble: 0.8,
    });
    drawPencilLine(c, ox + elem.width - 4, oy + deckH, ox + 4, oy + elem.height, s + 5, {
      color: '#475569',
      lineWidth: 1.3,
      wobble: 0.8,
    });
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperPillarElement(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const pad = 5;
  const key = `pillar:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    const capH = Math.max(6, Math.min(12, elem.height * 0.12));
    const shaftX = ox + elem.width * 0.12;
    const shaftW = elem.width * 0.76;
    drawPencilRect(c, shaftX, oy + capH, shaftW, Math.max(4, elem.height - capH * 2), s + 1, {
      fill: '#f8fafc',
      stroke: '#111827',
      lineWidth: 1.6,
      wobble: 0.9,
    });
    drawPencilLine(c, shaftX + shaftW * 0.33, oy + capH + 2, shaftX + shaftW * 0.33, oy + elem.height - capH - 2, s + 2, {
      color: '#64748b',
      lineWidth: 1.1,
      wobble: 0.7,
      doublePass: false,
    });
    drawPencilLine(c, shaftX + shaftW * 0.66, oy + capH + 2, shaftX + shaftW * 0.66, oy + elem.height - capH - 2, s + 3, {
      color: '#64748b',
      lineWidth: 1.1,
      wobble: 0.7,
      doublePass: false,
    });
    drawPencilRect(c, ox, oy, elem.width, capH, s + 4, {
      fill: '#e5e7eb',
      stroke: '#111827',
      lineWidth: 1.6,
      wobble: 0.8,
    });
    drawPencilRect(c, ox, oy + elem.height - capH, elem.width, capH, s + 5, {
      fill: '#e5e7eb',
      stroke: '#111827',
      lineWidth: 1.6,
      wobble: 0.8,
    });
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperIceOrGlassBlock(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  isIce: boolean
) {
  const pad = 5;
  const key = `${isIce ? 'ice' : 'glass'}:${elem.id}:${elem.width}x${elem.height}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(elem.id);
    drawPencilRect(c, ox, oy, elem.width, elem.height, s, {
      fill: isIce ? '#f8fafc' : 'rgba(255, 255, 255, 0.72)',
      stroke: '#111827',
      lineWidth: 1.7,
      wobble: 0.9,
    });
    if (elem.width >= 16 && elem.height >= 16) {
      drawPencilLine(
        c,
        ox + 5,
        oy + Math.min(elem.height - 5, 18),
        ox + Math.min(elem.width - 5, 18),
        oy + 5,
        s + 21,
        { color: '#64748b', lineWidth: 1.3, wobble: 0.6, doublePass: false }
      );
      drawPencilLine(
        c,
        ox + 12,
        oy + Math.min(elem.height - 5, 24),
        ox + Math.min(elem.width - 5, 24),
        oy + 12,
        s + 22,
        { color: '#94a3b8', lineWidth: 1.1, wobble: 0.6, doublePass: false }
      );
    }
  };
  const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => renderRaw(octx, 0, 0));
  if (stamp) ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
  else renderRaw(ctx, elem.x, elem.y);
}

export function drawPaperSlimeBlock(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number,
  wobbleAmp: number = 0
) {
  const s = hashSeed(elem.id);
  const bounce = wobbleAmp > 0.005 ? Math.sin(animSec * 14) * wobbleAmp * 3.5 : 0;
  if (Math.abs(bounce) < 0.05) {
    const pad = 5;
    const key = `slime:${elem.id}:${elem.width}x${elem.height}`;
    const stamp = getOrBakePaperStamp(key, elem.width, elem.height, pad, (octx) => {
      drawPencilRect(octx, 0, 0, elem.width, elem.height, s, {
        fill: '#e5e7eb',
        stroke: '#111827',
        lineWidth: 1.9,
        wobble: 1.6,
      });
      octx.fillStyle = '#ffffff';
      octx.fillRect(3, 3, Math.max(2, elem.width - 6), 4);
      if (elem.width >= 24 && elem.height >= 18) {
        drawPencilCircle(octx, elem.width * 0.3, elem.height * 0.55, 4, `${elem.id}_b1`, {
          fill: '#ffffff',
          stroke: '#334155',
          lineWidth: 1.2,
        });
        drawPencilCircle(octx, elem.width * 0.68, elem.height * 0.45, 3, `${elem.id}_b2`, {
          fill: '#ffffff',
          stroke: '#334155',
          lineWidth: 1.1,
        });
      }
    });
    if (stamp) {
      ctx.drawImage(stamp, elem.x - pad, elem.y - pad);
      return;
    }
  }
  drawPencilRect(ctx, elem.x, elem.y + bounce * 0.4, elem.width, elem.height - bounce * 0.4, s, {
    fill: '#e5e7eb',
    stroke: '#111827',
    lineWidth: 1.9,
    wobble: 1.6,
  });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(elem.x + 3, elem.y + bounce * 0.4 + 3, Math.max(2, elem.width - 6), 4);
  if (elem.width >= 24 && elem.height >= 18) {
    drawPencilCircle(ctx, elem.x + elem.width * 0.3, elem.y + elem.height * 0.55, 4, `${elem.id}_b1`, {
      fill: '#ffffff',
      stroke: '#334155',
      lineWidth: 1.2,
    });
    drawPencilCircle(ctx, elem.x + elem.width * 0.68, elem.y + elem.height * 0.45, 3, `${elem.id}_b2`, {
      fill: '#ffffff',
      stroke: '#334155',
      lineWidth: 1.1,
    });
  }
}

export function drawPaperCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: string | number,
  alpha: number = 1
) {
  const pad = 5;
  const key = `crate:${seed}:${w}x${h}`;
  const renderRaw = (c: CanvasRenderingContext2D, ox: number, oy: number) => {
    const s = hashSeed(seed);
    drawPencilRect(c, ox, oy, w, h, s, {
      fill: '#f5f4ef',
      stroke: '#111827',
      lineWidth: 1.9,
      wobble: 1.0,
    });
    drawPencilRect(c, ox + 4, oy + 4, Math.max(4, w - 8), Math.max(4, h - 8), s + 10, {
      fill: '#e5e7eb',
      stroke: '#334155',
      lineWidth: 1.3,
      wobble: 0.7,
    });
    drawPencilLine(c, ox + 5, oy + 5, ox + w - 5, oy + h - 5, s + 11, {
      color: '#1f2937',
      lineWidth: 1.5,
      wobble: 0.8,
    });
    drawPencilLine(c, ox + w - 5, oy + 5, ox + 5, oy + h - 5, s + 12, {
      color: '#1f2937',
      lineWidth: 1.5,
      wobble: 0.8,
    });
  };
  const stamp = getOrBakePaperStamp(key, w, h, pad, (octx) => renderRaw(octx, 0, 0));
  const prevA = ctx.globalAlpha;
  if (alpha < 1) ctx.globalAlpha = prevA * alpha;
  if (stamp) {
    ctx.drawImage(stamp, x - pad, y - pad);
  } else {
    renderRaw(ctx, x, y);
  }
  if (alpha < 1) ctx.globalAlpha = prevA;
}

const PAPER_PET_RES = 88;
const PAPER_PET_BOX = 64;
let cachedPaperPetScratch: HTMLCanvasElement | null = null;
let cachedPaperPetScratchCtx: CanvasRenderingContext2D | null = null;
let cachedPaperPetCopyBuf: Uint8ClampedArray | null = null;
const paperPetSpriteCache = new Map<string, { canvas: HTMLCanvasElement; frameBucket: number }>();

/**
 * Renders any pet in monochrome white/grey/black hand-drawn pencil style
 * on white sketchbook paper (stripping neon glows & crisp-inking edges).
 * Cached per-pet with 15fps sprite updates (and 1-time bake for rolling lava_rock).
 */
export function drawPaperPet(
  ctx: CanvasRenderingContext2D,
  petId: string,
  cx: number,
  cy: number,
  size: number = 34,
  facing: 'left' | 'right' = 'right',
  timeSec: number = 0,
  rollAngle: number = 0
) {
  try {
    if (typeof document !== 'undefined') {
      const isRollingRock = petId === 'lava_rock';
      const frameBucket = isRollingRock ? 0 : Math.floor(timeSec * 15);
      const cacheKey = `${petId}:${Math.round(size)}`;
      let entry = paperPetSpriteCache.get(cacheKey);

      if (!entry || entry.frameBucket !== frameBucket) {
        if (!cachedPaperPetScratch) {
          cachedPaperPetScratch = document.createElement('canvas');
          cachedPaperPetScratch.width = PAPER_PET_RES;
          cachedPaperPetScratch.height = PAPER_PET_RES;
          cachedPaperPetScratchCtx = cachedPaperPetScratch.getContext('2d', { willReadFrequently: true });
          cachedPaperPetCopyBuf = new Uint8ClampedArray(PAPER_PET_RES * PAPER_PET_RES * 4);
        }
        const octx = cachedPaperPetScratchCtx;
        const orig = cachedPaperPetCopyBuf;
        if (octx && orig) {
          const w = PAPER_PET_RES;
          const h = PAPER_PET_RES;
          const scale = w / PAPER_PET_BOX;
          octx.clearRect(0, 0, w, h);
          octx.save();
          octx.translate(w * 0.5, h * 0.5);
          octx.scale(scale, scale);
          drawPetOnCanvas(octx, petId, 0, 0, size, 'right', isRollingRock ? 0 : frameBucket / 15, 0);
          octx.restore();

          const img = octx.getImageData(0, 0, w, h);
          const data = img.data;
          orig.set(data);

          for (let py = 0; py < h; py++) {
            const rowOff = py * w;
            for (let px = 0; px < w; px++) {
              const i = (rowOff + px) * 4;
              const a = orig[i + 3];
              if (a < 60) {
                data[i + 3] = 0;
                continue;
              }
              const isEdge =
                px === 0 ||
                px === w - 1 ||
                py === 0 ||
                py === h - 1 ||
                orig[(rowOff + px - 1) * 4 + 3] < 60 ||
                orig[(rowOff + px + 1) * 4 + 3] < 60 ||
                orig[((py - 1) * w + px) * 4 + 3] < 60 ||
                orig[((py + 1) * w + px) * 4 + 3] < 60;

              if (isEdge) {
                data[i] = 22;
                data[i + 1] = 28;
                data[i + 2] = 38;
                data[i + 3] = a >= 189 ? 255 : Math.round(a * 1.35);
                continue;
              }

              const L = 0.299 * orig[i] + 0.587 * orig[i + 1] + 0.114 * orig[i + 2];
              if (L < 58) {
                // Check 4 cross neighbors at distance 2 to preserve dark eyes/pupils on light fur
                let maxNeighborL = L;
                if (px >= 2 && orig[(rowOff + px - 2) * 4 + 3] >= 60) {
                  const idx = (rowOff + px - 2) * 4;
                  const nl = 0.299 * orig[idx] + 0.587 * orig[idx + 1] + 0.114 * orig[idx + 2];
                  if (nl > maxNeighborL) maxNeighborL = nl;
                }
                if (px + 2 < w && orig[(rowOff + px + 2) * 4 + 3] >= 60) {
                  const idx = (rowOff + px + 2) * 4;
                  const nl = 0.299 * orig[idx] + 0.587 * orig[idx + 1] + 0.114 * orig[idx + 2];
                  if (nl > maxNeighborL) maxNeighborL = nl;
                }
                if (py >= 2 && orig[((py - 2) * w + px) * 4 + 3] >= 60) {
                  const idx = ((py - 2) * w + px) * 4;
                  const nl = 0.299 * orig[idx] + 0.587 * orig[idx + 1] + 0.114 * orig[idx + 2];
                  if (nl > maxNeighborL) maxNeighborL = nl;
                }
                if (py + 2 < h && orig[((py + 2) * w + px) * 4 + 3] >= 60) {
                  const idx = ((py + 2) * w + px) * 4;
                  const nl = 0.299 * orig[idx] + 0.587 * orig[idx + 1] + 0.114 * orig[idx + 2];
                  if (nl > maxNeighborL) maxNeighborL = nl;
                }
                if (maxNeighborL > 115) {
                  data[i] = 24;
                  data[i + 1] = 30;
                  data[i + 2] = 41;
                  continue;
                }
              }

              const paperV = Math.min(255, Math.max(174, Math.round(174 + (L / 255) * 81)));
              data[i] = paperV;
              data[i + 1] = paperV;
              data[i + 2] = Math.max(0, paperV - 3);
            }
          }

          if (!entry) {
            if (paperPetSpriteCache.size >= 24) {
              const firstKey = paperPetSpriteCache.keys().next().value;
              if (firstKey) paperPetSpriteCache.delete(firstKey);
            }
            const spriteCanvas = document.createElement('canvas');
            spriteCanvas.width = w;
            spriteCanvas.height = h;
            entry = { canvas: spriteCanvas, frameBucket };
            paperPetSpriteCache.set(cacheKey, entry);
          } else {
            entry.frameBucket = frameBucket;
          }
          const sctx = entry.canvas.getContext('2d');
          if (sctx) {
            sctx.putImageData(img, 0, 0);
          }
        }
      }

      if (entry) {
        const flipX = facing === 'left' && !isRollingRock;
        const hasRot = isRollingRock && rollAngle !== 0;
        if (flipX || hasRot) {
          ctx.save();
          ctx.translate(cx, cy);
          if (flipX) ctx.scale(-1, 1);
          if (hasRot) ctx.rotate(rollAngle);
          ctx.drawImage(entry.canvas, -PAPER_PET_BOX * 0.5, -PAPER_PET_BOX * 0.5, PAPER_PET_BOX, PAPER_PET_BOX);
          ctx.restore();
        } else {
          ctx.drawImage(
            entry.canvas,
            cx - PAPER_PET_BOX * 0.5,
            cy - PAPER_PET_BOX * 0.5,
            PAPER_PET_BOX,
            PAPER_PET_BOX
          );
        }
        return;
      }
    }
  } catch {}

  // Fallback filter if offscreen pixel pass isn't available
  ctx.save();
  if ('filter' in ctx) {
    ctx.filter = 'grayscale(1) contrast(1.25) brightness(1.25)';
  }
  drawPetOnCanvas(ctx, petId, cx, cy, size, facing, timeSec, rollAngle);
  ctx.restore();
}

export function getPaperCacheStats(): {
  stampCount: number;
  maxStamps: number;
  stampPixels: number;
  petSpriteCount: number;
} {
  return {
    stampCount: paperStampCache.size + paperMonoSpriteCache.size,
    maxStamps: MAX_PAPER_STAMPS,
    stampPixels: totalPaperStampPixels,
    petSpriteCount: paperPetSpriteCache.size,
  };
}

interface MonoSpriteEntry {
  canvas: HTMLCanvasElement;
  frameBucket: number;
  w: number;
  h: number;
}

const MAX_MONO_SPRITES = 160;
const paperMonoSpriteCache = new Map<string, MonoSpriteEntry>();
let monoScratchCanvas: HTMLCanvasElement | null = null;
let monoScratchCtx: CanvasRenderingContext2D | null = null;

/**
 * Renders any colored canvas drawing routine into an offscreen cached monochrome
 * white/grey/charcoal pencil sprite WITHOUT calling slow Canvas2D ctx.filter.
 * Supports static sprites (fps = 0) or smooth throttled sprites (e.g. 12fps).
 */
export function drawWithPaperMonoSprite(
  ctx: CanvasRenderingContext2D,
  cacheKey: string,
  drawX: number,
  drawY: number,
  w: number,
  h: number,
  pad: number,
  frameBucket: number,
  drawSourceFn: (octx: CanvasRenderingContext2D) => void
): boolean {
  if (typeof document === 'undefined') return false;
  const cw = Math.ceil(w + pad * 2);
  const ch = Math.ceil(h + pad * 2);
  if (cw < 4 || ch < 4 || cw > 380 || ch > 380) return false;

  let entry = paperMonoSpriteCache.get(cacheKey);
  if (entry) {
    paperMonoSpriteCache.delete(cacheKey);
    paperMonoSpriteCache.set(cacheKey, entry);
  }

  if (!entry || entry.frameBucket !== frameBucket || entry.w !== cw || entry.h !== ch) {
    if (!monoScratchCanvas) {
      monoScratchCanvas = document.createElement('canvas');
      monoScratchCanvas.width = 256;
      monoScratchCanvas.height = 256;
      monoScratchCtx = monoScratchCanvas.getContext('2d', { willReadFrequently: true });
    }
    if (!monoScratchCanvas || !monoScratchCtx) return false;
    if (monoScratchCanvas.width < cw) monoScratchCanvas.width = Math.min(380, Math.max(256, cw));
    if (monoScratchCanvas.height < ch) monoScratchCanvas.height = Math.min(380, Math.max(256, ch));

    const octx = monoScratchCtx;
    octx.clearRect(0, 0, cw, ch);
    octx.save();
    octx.translate(pad - drawX, pad - drawY);
    drawSourceFn(octx);
    octx.restore();

    const img = octx.getImageData(0, 0, cw, ch);
    const data = img.data;
    const len = data.length;
    for (let i = 0; i < len; i += 4) {
      const a = data[i + 3];
      if (a < 16) {
        data[i + 3] = 0;
        continue;
      }
      const luma = (77 * data[i] + 150 * data[i + 1] + 29 * data[i + 2]) >> 8;
      // High-contrast crisp paper grayscale curve
      const boosted = Math.min(255, Math.max(0, Math.round((luma - 128) * 1.22 + 152)));
      data[i] = boosted;
      data[i + 1] = boosted;
      data[i + 2] = Math.max(0, boosted - 2);
    }

    if (!entry) {
      if (paperMonoSpriteCache.size >= MAX_MONO_SPRITES) {
        const oldest = paperMonoSpriteCache.keys().next().value;
        if (oldest) paperMonoSpriteCache.delete(oldest);
      }
      const c = document.createElement('canvas');
      c.width = cw;
      c.height = ch;
      entry = { canvas: c, frameBucket, w: cw, h: ch };
      paperMonoSpriteCache.set(cacheKey, entry);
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
      sctx.putImageData(img, 0, 0);
    }
  }

  ctx.drawImage(entry.canvas, drawX - pad, drawY - pad);
  return true;
}

export function drawPaperWaterZone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number
) {
  ctx.save();
  ctx.fillStyle = 'rgba(203, 213, 225, 0.56)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let wx = 0; wx <= w; wx += 14) {
    ctx.lineTo(x + wx, y + Math.sin(wx * 0.07 + animSec * 3.2) * 2.5);
  }
  ctx.lineTo(x + w, y + 6);
  ctx.lineTo(x, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function drawPaperLavaZone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number
) {
  ctx.save();
  ctx.fillStyle = '#475569';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let lx = 0; lx <= w; lx += 14) {
    ctx.lineTo(x + lx, y + Math.sin(lx * 0.08 + animSec * 4.5) * 3);
  }
  ctx.lineTo(x + w, y + 6);
  ctx.lineTo(x, y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

export function drawPaperPortal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  channel: 'A' | 'B' | 'C' | 'D' = 'A',
  animSec: number = 0,
  cooldownRatio: number = 0
) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const rx = Math.max(8, w * 0.44);
  const ry = Math.max(12, h * 0.46);
  const cooling = Math.max(0, Math.min(1, cooldownRatio));
  const activeScale = cooling > 0 ? 0.55 : 1;

  ctx.save();

  // Faint graphite halo
  ctx.globalAlpha = 0.25 * activeScale;
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.2, ry * 1.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Crisp paper interior & ink outline
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Inner pencil vortex shading
  ctx.fillStyle = '#e5e7eb';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.78, ry * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Animated swirling pencil arcs
  for (let i = 0; i < 2; i++) {
    const pulse = (animSec * 1.3 + i * 0.5) % 1;
    const rScale = 0.35 + pulse * 0.5;
    ctx.globalAlpha = (1 - pulse) * 0.85 * activeScale;
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      rx * rScale,
      ry * rScale,
      animSec * 1.1 * (i % 2 === 0 ? 1 : -1),
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  // Dark charcoal vortex center
  ctx.globalAlpha = 0.9 * activeScale;
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.28, ry * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting graphite dot
  const orbAngle = animSec * 4.2;
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(
    cx + Math.cos(orbAngle) * rx * 0.7,
    cy + Math.sin(orbAngle) * ry * 0.7,
    2.4,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Cooldown recovery arc
  if (cooling > 0.01) {
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy,
      rx * 1.1,
      ry * 1.06,
      0,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * (1 - cooling)
    );
    ctx.stroke();
  }

  // Paper channel badge
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(cx - 7, y - 6, 14, 12, 4);
  ctx.fill();
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(channel, cx, y + 0.5);

  ctx.restore();
}
