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

  const nx = -dy / len;
  const ny = dx / len;
  const segs = Math.max(2, Math.min(14, Math.ceil(len / 28)));

  const strokePass = (passIdx: number, alpha: number, widthScale: number) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(0.75, lineWidth * widthScale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha *= alpha;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const r = seededRand(seed + i * 97 + passIdx * 7919) - 0.5;
      const offset = r * 2 * wobble;
      ctx.lineTo(x1 + dx * t + nx * offset, y1 + dy * t + ny * offset);
    }
    const endR = (seededRand(seed + passIdx * 3571 + 19) - 0.5) * wobble * 0.6;
    ctx.lineTo(x2 + nx * endR, y2 + ny * endR);
    ctx.stroke();
    ctx.restore();
  };

  strokePass(0, 0.92, 1);
  if (doublePass) {
    strokePass(1, 0.42, 0.72);
  }
}

/**
 * Draws an imperfect hand-sketched pencil rectangle border (optional light fill & crosshatch).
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

  drawPencilLine(ctx, x, y, x + w, y, s + 1, { color: stroke, lineWidth: lw, wobble });
  drawPencilLine(ctx, x + w, y, x + w, y + h, s + 2, { color: stroke, lineWidth: lw, wobble });
  drawPencilLine(ctx, x + w, y + h, x, y + h, s + 3, { color: stroke, lineWidth: lw, wobble });
  drawPencilLine(ctx, x, y + h, x, y, s + 4, { color: stroke, lineWidth: lw, wobble });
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

  // Crisp off-white sketchbook paper gradient
  const grad = ctx.createLinearGradient(0, 0, 0, canvasHeight);
  grad.addColorStop(0, '#fcfbf8');
  grad.addColorStop(0.6, '#f6f4ee');
  grad.addColorStop(1, '#edeae1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Faint horizontal sketchbook lines
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let y = 36; y < canvasHeight; y += 36) {
    ctx.moveTo(0, y);
    ctx.lineTo(canvasWidth, y);
  }
  ctx.stroke();

  // Faint vertical sketch grid accents
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.06)';
  ctx.beginPath();
  const gridOffset = ((parallaxX * 0.4) % 72 + 72) % 72;
  for (let x = gridOffset; x < canvasWidth; x += 72) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvasHeight);
  }
  ctx.stroke();

  // Hand-drawn graphite sun/ring in upper right
  const sunX = canvasWidth * 0.8;
  const sunY = 98;
  drawPencilCircle(ctx, sunX, sunY, 32, 'paper_sun', {
    fill: '#ffffff',
    stroke: '#475569',
    lineWidth: 1.6,
    wobble: 1.5,
  });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    drawPencilLine(
      ctx,
      sunX + Math.cos(ang) * 40,
      sunY + Math.sin(ang) * 40,
      sunX + Math.cos(ang) * 52,
      sunY + Math.sin(ang) * 52,
      1000 + i,
      { color: '#64748b', lineWidth: 1.3, wobble: 0.7, doublePass: false }
    );
  }

  // Hand-drawn sketchy clouds
  for (let i = 0; i < 5; i++) {
    const cx = ((parallaxX * 0.65 + i * 380) % (canvasWidth + 420)) - 90;
    const cy = 88 + (i % 3) * 42;
    ctx.save();
    ctx.globalAlpha = 0.6 * alpha;
    drawPencilCircle(ctx, cx, cy, 24, `paper_cl_${i}_1`, {
      fill: '#ffffff',
      stroke: '#64748b',
      lineWidth: 1.3,
    });
    drawPencilCircle(ctx, cx + 24, cy - 8, 28, `paper_cl_${i}_2`, {
      fill: '#ffffff',
      stroke: '#64748b',
      lineWidth: 1.3,
    });
    drawPencilCircle(ctx, cx + 48, cy, 22, `paper_cl_${i}_3`, {
      fill: '#ffffff',
      stroke: '#64748b',
      lineWidth: 1.3,
    });
    ctx.restore();
  }

  // Sketchy background hills & wobbly pencil trees (matching the user's sketch!)
  ctx.save();
  ctx.globalAlpha = 0.34 * alpha;
  for (let i = 0; i < 6; i++) {
    const hx = ((parallaxX * 0.8 + i * 340) % (canvasWidth + 420)) - 120;
    const hillR = 145 + (i % 2) * 30;
    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.arc(hx, canvasHeight, hillR, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(hx, canvasHeight, hillR, Math.PI, 0);
    ctx.stroke();

    // Wobbly sketch tree every second hill
    if (i % 2 === 0) {
      const tx = hx + 20;
      const baseTop = canvasHeight - hillR + 8;
      drawPencilLine(ctx, tx - 6, baseTop, tx - 3, baseTop - 52, 500 + i, {
        color: '#334155',
        lineWidth: 2,
        wobble: 1.2,
      });
      drawPencilLine(ctx, tx + 6, baseTop, tx + 3, baseTop - 52, 550 + i, {
        color: '#334155',
        lineWidth: 2,
        wobble: 1.2,
      });
      drawPencilCircle(ctx, tx, baseTop - 68, 22, `paper_bgtree_${i}`, {
        fill: '#f1f5f9',
        stroke: '#334155',
        lineWidth: 1.5,
      });
    }
  }
  ctx.restore();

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
  const s = hashSeed(elem.id);
  const isGrass = elem.type === 'grass';
  drawPencilRect(ctx, elem.x, elem.y, elem.width, elem.height, s, {
    fill: isGrass ? '#e5e7eb' : '#d1d5db',
    stroke: '#111827',
    lineWidth: 2,
    wobble: 1.4,
    hatch: !simplifyDetail,
    hatchSpacing: 14,
    hatchAlpha: 0.2,
  });

  if (isGrass) {
    // Crisp light paper turf band + hand-drawn tufts
    const capH = Math.min(14, elem.height * 0.35);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(elem.x + 1, elem.y + 1, Math.max(2, elem.width - 2), capH);
    drawPencilLine(ctx, elem.x, elem.y + capH, elem.x + elem.width, elem.y + capH, s + 99, {
      color: '#1f2937',
      lineWidth: 1.6,
      wobble: 1.5,
    });
    if (!simplifyDetail) {
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let gx = elem.x + 8; gx < elem.x + elem.width - 8; gx += 18) {
        const tilt = (seededRand(s + Math.floor(gx)) - 0.5) * 4;
        ctx.moveTo(gx, elem.y);
        ctx.lineTo(gx + 3 + tilt, elem.y - 5);
        ctx.lineTo(gx + 6, elem.y);
      }
      ctx.stroke();
    }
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
  ctx.save();
  if (opts?.opacity !== undefined) ctx.globalAlpha *= opts.opacity;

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

  drawPencilRect(ctx, x, y, elem.width, elem.height, elem.id, {
    fill,
    stroke: '#111827',
    lineWidth: 1.8,
    wobble: 1.2,
    hatch: elem.type === 'crumble' || elem.type === 'fallingplatform',
    hatchSpacing: 10,
    hatchAlpha: 0.24,
  });

  // Top highlight band in clean paper white/light grey
  ctx.fillStyle = elem.type === 'movingplatform' ? '#111827' : '#d1d5db';
  ctx.fillRect(x + 2, y + 2, Math.max(2, elem.width - 4), 3.5);

  if (elem.type === 'crumble') {
    const s = hashSeed(elem.id);
    drawPencilLine(ctx, x + elem.width * 0.45, y + 2, x + elem.width * 0.35, y + elem.height - 2, s + 8, {
      color: '#111827',
      lineWidth: 1.6,
      wobble: 2.1,
    });
  } else if (elem.type === 'fallingplatform') {
    const fcx = x + elem.width / 2;
    const fcy = y + elem.height / 2 + 1;
    drawPencilLine(ctx, fcx - 5, fcy - 2, fcx, fcy + 4, hashSeed(elem.id) + 11, {
      color: '#111827',
      lineWidth: 1.8,
      wobble: 0.6,
    });
    drawPencilLine(ctx, fcx, fcy + 4, fcx + 5, fcy - 2, hashSeed(elem.id) + 12, {
      color: '#111827',
      lineWidth: 1.8,
      wobble: 0.6,
    });
  } else if (opts?.isMoving) {
    const midX = x + elem.width / 2;
    const midY = y + elem.height / 2 + 1;
    ctx.fillStyle = '#111827';
    if ((opts.axis || 'horizontal') === 'vertical') {
      ctx.beginPath();
      ctx.moveTo(midX - 4, midY - 2);
      ctx.lineTo(midX, midY - 6);
      ctx.lineTo(midX + 4, midY - 2);
      ctx.moveTo(midX - 4, midY + 2);
      ctx.lineTo(midX, midY + 6);
      ctx.lineTo(midX + 4, midY + 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(midX - 7, midY);
      ctx.lineTo(midX - 2, midY - 4);
      ctx.lineTo(midX - 2, midY + 4);
      ctx.moveTo(midX + 7, midY);
      ctx.lineTo(midX + 2, midY - 4);
      ctx.lineTo(midX + 2, midY + 4);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawPaperSpikes(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const dir = elem.spikeDir || 'up';
  const spikeCount = Math.max(
    1,
    Math.round((dir === 'up' || dir === 'down' ? elem.width : elem.height) / 16)
  );
  const step = (dir === 'up' || dir === 'down' ? elem.width : elem.height) / spikeCount;
  const baseSeed = hashSeed(elem.id);

  for (let i = 0; i < spikeCount; i++) {
    let p1x = 0, p1y = 0, p2x = 0, p2y = 0, p3x = 0, p3y = 0;
    if (dir === 'up') {
      const sx = elem.x + i * step;
      p1x = sx; p1y = elem.y + elem.height;
      p2x = sx + step / 2; p2y = elem.y;
      p3x = sx + step; p3y = elem.y + elem.height;
    } else if (dir === 'down') {
      const sx = elem.x + i * step;
      p1x = sx; p1y = elem.y;
      p2x = sx + step / 2; p2y = elem.y + elem.height;
      p3x = sx + step; p3y = elem.y;
    } else if (dir === 'left') {
      const sy = elem.y + i * step;
      p1x = elem.x + elem.width; p1y = sy;
      p2x = elem.x; p2y = sy + step / 2;
      p3x = elem.x + elem.width; p3y = sy + step;
    } else {
      const sy = elem.y + i * step;
      p1x = elem.x; p1y = sy;
      p2x = elem.x + elem.width; p2y = sy + step / 2;
      p3x = elem.x; p3y = sy + step;
    }

    ctx.fillStyle = '#e5e7eb';
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(p3x, p3y);
    ctx.closePath();
    ctx.fill();

    // Charcoal shaded half
    ctx.fillStyle = '#9ca3af';
    ctx.beginPath();
    ctx.moveTo((p1x + p3x) / 2, (p1y + p3y) / 2);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(p3x, p3y);
    ctx.closePath();
    ctx.fill();

    drawPencilLine(ctx, p1x, p1y, p2x, p2y, baseSeed + i * 3 + 1, {
      color: '#111827',
      lineWidth: 1.6,
      wobble: 0.9,
    });
    drawPencilLine(ctx, p2x, p2y, p3x, p3y, baseSeed + i * 3 + 2, {
      color: '#111827',
      lineWidth: 1.6,
      wobble: 0.9,
    });
    drawPencilLine(ctx, p3x, p3y, p1x, p1y, baseSeed + i * 3 + 3, {
      color: '#111827',
      lineWidth: 1.4,
      wobble: 0.9,
    });
  }
}

export function drawPaperSpring(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const s = hashSeed(elem.id);
  drawPencilRect(ctx, elem.x + 2, elem.y + elem.height - 6, elem.width - 4, 6, s + 1, {
    fill: '#9ca3af',
    stroke: '#111827',
    lineWidth: 1.5,
  });
  drawPencilLine(ctx, elem.x + 8, elem.y + elem.height - 6, elem.x + elem.width - 8, elem.y + elem.height - 12, s + 2, {
    color: '#1f2937',
    lineWidth: 2.2,
    wobble: 0.8,
  });
  drawPencilLine(ctx, elem.x + elem.width - 8, elem.y + elem.height - 12, elem.x + 8, elem.y + elem.height - 18, s + 3, {
    color: '#1f2937',
    lineWidth: 2.2,
    wobble: 0.8,
  });
  drawPencilLine(ctx, elem.x + 8, elem.y + elem.height - 18, elem.x + elem.width - 8, elem.y + 8, s + 4, {
    color: '#1f2937',
    lineWidth: 2.2,
    wobble: 0.8,
  });
  drawPencilRect(ctx, elem.x + 3, elem.y + 2, elem.width - 6, 8, s + 5, {
    fill: '#1f2937',
    stroke: '#111827',
    lineWidth: 1.6,
  });
}

export function drawPaperCoin(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number
) {
  const cx = elem.x + elem.width / 2;
  const cy = elem.y + elem.height / 2 + Math.sin(animSec * 4 + elem.x * 0.02) * 2.5;
  const r = Math.max(6, Math.min(elem.width, elem.height) / 2);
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
  const s = hashSeed(elem.id);
  drawPencilLine(ctx, elem.x + 8, elem.y, elem.x + 8, elem.y + elem.height, s + 1, {
    color: '#111827',
    lineWidth: 2.4,
    wobble: 1.1,
  });
  ctx.fillStyle = isReached ? '#111827' : '#e5e7eb';
  ctx.beginPath();
  ctx.moveTo(elem.x + 10, elem.y + 4);
  ctx.lineTo(elem.x + elem.width, elem.y + 15);
  ctx.lineTo(elem.x + 10, elem.y + 26);
  ctx.closePath();
  ctx.fill();
  drawPencilLine(ctx, elem.x + 10, elem.y + 4, elem.x + elem.width, elem.y + 15, s + 2, {
    color: '#111827',
    lineWidth: 1.6,
    wobble: 0.8,
  });
  drawPencilLine(ctx, elem.x + elem.width, elem.y + 15, elem.x + 10, elem.y + 26, s + 3, {
    color: '#111827',
    lineWidth: 1.6,
    wobble: 0.8,
  });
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

  // Small sketchbook easel at the base
  const boardW = Math.max(22, elem.width * 0.65);
  const boardH = 16;
  const boardX = elem.x + 2;
  const boardY = elem.y + elem.height - 20;
  drawPencilLine(ctx, boardX + 4, boardY + boardH, boardX + 1, elem.y + elem.height, s + 20, {
    color: '#111827',
    lineWidth: 1.8,
    wobble: 0.7,
  });
  drawPencilLine(ctx, boardX + boardW - 4, boardY + boardH, boardX + boardW - 1, elem.y + elem.height, s + 21, {
    color: '#111827',
    lineWidth: 1.8,
    wobble: 0.7,
  });
  drawPencilRect(ctx, boardX, boardY, boardW, boardH, s + 22, {
    fill: '#ffffff',
    stroke: '#111827',
    lineWidth: 1.6,
    wobble: 0.8,
  });
  drawPencilLine(ctx, boardX + 4, boardY + 6, boardX + boardW - 5, boardY + 6, s + 23, {
    color: '#475569',
    lineWidth: 1.2,
    wobble: 0.6,
  });
  drawPencilLine(ctx, boardX + 4, boardY + 10, boardX + boardW - 8, boardY + 11, s + 24, {
    color: '#475569',
    lineWidth: 1.2,
    wobble: 0.6,
  });

  // Tall pencil-shaped flagpole
  drawPencilRect(ctx, poleX - 2, elem.y + 8, 5, elem.height - 8, s + 1, {
    fill: '#e5e7eb',
    stroke: '#111827',
    lineWidth: 1.5,
    wobble: 0.9,
  });
  // Pencil tip at the top
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(poleX - 3, elem.y + 8);
  ctx.lineTo(poleX + 0.5, elem.y - 2);
  ctx.lineTo(poleX + 4, elem.y + 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(poleX - 1, elem.y + 3);
  ctx.lineTo(poleX + 0.5, elem.y - 2);
  ctx.lineTo(poleX + 2, elem.y + 3);
  ctx.closePath();
  ctx.fill();

  // Checkered monochrome flag fluttering slightly
  const fw = Math.max(24, elem.width - 8);
  const fh = 30;
  const fx = poleX + 3;
  const fy = elem.y + 10 + Math.sin(animSec * 3.5) * 1.2;
  const cols = 4;
  const rows = 3;
  const cw = fw / cols;
  const ch = fh / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#1f2937';
      ctx.fillRect(fx + c * cw, fy + r * ch, cw, ch);
    }
  }
  drawPencilRect(ctx, fx, fy, fw, fh, s + 9, {
    stroke: '#111827',
    lineWidth: 1.8,
    wobble: 1.1,
  });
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

  // Soft pencil shadow bevel under cube
  ctx.fillStyle = '#d1d5db';
  ctx.fillRect(-hw + 1, -hh + height * 0.78, width - 2, height * 0.22);

  // Crisp paper-white cube body + imperfect double-pass graphite outline
  drawPencilRect(ctx, -hw, -hh, width, height, avatarConfig.name || 'player_cube', {
    fill: '#ffffff',
    stroke: '#111827',
    lineWidth: 2,
    wobble: 1.0,
  });
  drawPencilCrosshatch(ctx, -hw + 2, -hh + height * 0.74, width - 4, height * 0.22, 404, {
    spacing: 5,
    color: '#475569',
    alpha: 0.35,
  });

  // Hand-drawn eyes & happy smile (matching the "your cube" sketch!)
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
        el.type === 'boss' || el.type === 'chaser' || el.type === 'hopper' || el.type === 'flyer'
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
  const s = hashSeed(elem.id);
  drawPencilRect(ctx, elem.x, elem.y, elem.width, elem.height, s, {
    fill: '#f5f4ef',
    stroke: '#111827',
    lineWidth: 1.9,
    wobble: 1.1,
  });

  // Plank horizontal seam(s)
  const plankRows = elem.height >= 44 ? Math.max(2, Math.round(elem.height / 20)) : 2;
  for (let r = 1; r < plankRows; r++) {
    const py = elem.y + (elem.height * r) / plankRows;
    drawPencilLine(ctx, elem.x + 1, py, elem.x + elem.width - 1, py, s + r * 17, {
      color: '#1f2937',
      lineWidth: 1.4,
      wobble: 0.9,
    });
  }

  // Subtle hand-drawn wood grain & graphite nail dots
  const stepX = Math.max(28, Math.min(54, elem.width / 3));
  for (let gx = elem.x + 12; gx < elem.x + elem.width - 14; gx += stepX) {
    const gy = elem.y + elem.height * (0.28 + seededRand(s + Math.floor(gx)) * 0.44);
    drawPencilLine(ctx, gx, gy, Math.min(elem.x + elem.width - 6, gx + 16), gy + (seededRand(s + Math.floor(gx) + 3) - 0.5) * 3, s + Math.floor(gx), {
      color: '#64748b',
      lineWidth: 1,
      wobble: 0.8,
      doublePass: false,
    });
  }

  ctx.fillStyle = '#334155';
  const nailOffsets: Array<[number, number]> = [
    [elem.x + 6, elem.y + 6],
    [elem.x + elem.width - 6, elem.y + 6],
    [elem.x + 6, elem.y + elem.height - 6],
    [elem.x + elem.width - 6, elem.y + elem.height - 6],
  ];
  for (const [nx, ny] of nailOffsets) {
    ctx.beginPath();
    ctx.arc(nx, ny, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPaperBrickBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const s = hashSeed(elem.id);
  drawPencilRect(ctx, elem.x, elem.y, elem.width, elem.height, s, {
    fill: '#f3f4f6',
    stroke: '#111827',
    lineWidth: 1.9,
    wobble: 1.1,
  });

  const rowH = Math.max(12, Math.min(18, elem.height / Math.max(1, Math.round(elem.height / 16))));
  const brickW = 26;
  const rows = Math.max(1, Math.round(elem.height / rowH));
  const actualRowH = elem.height / rows;

  ctx.save();
  ctx.beginPath();
  ctx.rect(elem.x + 1, elem.y + 1, Math.max(1, elem.width - 2), Math.max(1, elem.height - 2));
  ctx.clip();

  for (let r = 0; r < rows; r++) {
    const ry = elem.y + r * actualRowH;
    const offset = r % 2 === 1 ? brickW * 0.5 : 0;
    for (let bx = elem.x - offset; bx < elem.x + elem.width; bx += brickW) {
      if ((r + Math.floor((bx - elem.x) / brickW)) % 2 === 0) {
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(bx, ry, brickW, actualRowH);
      }
      if (bx > elem.x + 2) {
        drawPencilLine(ctx, bx, ry, bx, ry + actualRowH, s + r * 31 + Math.floor(bx), {
          color: '#334155',
          lineWidth: 1.2,
          wobble: 0.7,
          doublePass: false,
        });
      }
    }
    if (r > 0) {
      drawPencilLine(ctx, elem.x, ry, elem.x + elem.width, ry, s + r * 73, {
        color: '#1f2937',
        lineWidth: 1.3,
        wobble: 0.9,
        doublePass: false,
      });
    }
  }
  ctx.restore();
}

export function drawPaperMetalBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const s = hashSeed(elem.id);
  drawPencilRect(ctx, elem.x, elem.y, elem.width, elem.height, s, {
    fill: '#e5e7eb',
    stroke: '#111827',
    lineWidth: 2,
    wobble: 1.0,
  });

  // Paper panel grid
  const cellSize = 24;
  const cols = Math.max(1, Math.round(elem.width / cellSize));
  const rows = Math.max(1, Math.round(elem.height / cellSize));
  const cw = elem.width / cols;
  const ch = elem.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = elem.x + c * cw;
      const py = elem.y + r * ch;
      if ((r + c) % 2 === 0) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(px + 2, py + 2, Math.max(2, cw - 4), Math.max(2, ch - 4));
      }
      if (c > 0) {
        drawPencilLine(ctx, px, elem.y + 1, px, elem.y + elem.height - 1, s + c * 41, {
          color: '#334155',
          lineWidth: 1.2,
          wobble: 0.6,
          doublePass: false,
        });
      }
      if (cw >= 16 && ch >= 16) {
        // Diagonal pencil shine & corner rivet
        drawPencilLine(ctx, px + 4, py + ch * 0.45, px + cw * 0.45, py + 4, s + r * 19 + c, {
          color: '#94a3b8',
          lineWidth: 1,
          wobble: 0.5,
          doublePass: false,
        });
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(px + 4.5, py + 4.5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (r > 0) {
      const py = elem.y + r * ch;
      drawPencilLine(ctx, elem.x + 1, py, elem.x + elem.width - 1, py, s + r * 59, {
        color: '#334155',
        lineWidth: 1.2,
        wobble: 0.6,
        doublePass: false,
      });
    }
  }
}

export function drawPaperStoneBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const s = hashSeed(elem.id);
  drawPencilRect(ctx, elem.x, elem.y, elem.width, elem.height, s, {
    fill: '#e2e4e8',
    stroke: '#111827',
    lineWidth: 2,
    wobble: 1.3,
    hatch: true,
    hatchSpacing: 14,
    hatchAlpha: 0.16,
  });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(elem.x + 2, elem.y + 2, Math.max(2, elem.width - 4), 4);
  if (elem.width >= 24 && elem.height >= 24) {
    drawPencilLine(
      ctx,
      elem.x + elem.width * 0.25,
      elem.y + elem.height * 0.3,
      elem.x + elem.width * 0.52,
      elem.y + elem.height * 0.52,
      s + 13,
      { color: '#475569', lineWidth: 1.2, wobble: 1.2, doublePass: false }
    );
    drawPencilLine(
      ctx,
      elem.x + elem.width * 0.52,
      elem.y + elem.height * 0.52,
      elem.x + elem.width * 0.72,
      elem.y + elem.height * 0.78,
      s + 14,
      { color: '#475569', lineWidth: 1.2, wobble: 1.2, doublePass: false }
    );
  }
}

export function drawPaperGirderBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const s = hashSeed(elem.id);
  drawPencilRect(ctx, elem.x, elem.y, elem.width, elem.height, s, {
    fill: '#f1f5f9',
    stroke: '#111827',
    lineWidth: 1.8,
    wobble: 1.0,
  });
  const segW = Math.max(18, Math.min(34, elem.height * 1.1));
  for (let gx = elem.x; gx < elem.x + elem.width - 6; gx += segW) {
    const sw = Math.min(segW, elem.x + elem.width - gx);
    drawPencilLine(ctx, gx + 2, elem.y + 3, gx + sw - 2, elem.y + elem.height - 3, s + Math.floor(gx), {
      color: '#334155',
      lineWidth: 1.3,
      wobble: 0.7,
      doublePass: false,
    });
    drawPencilLine(ctx, gx + sw - 2, elem.y + 3, gx + 2, elem.y + elem.height - 3, s + Math.floor(gx) + 7, {
      color: '#334155',
      lineWidth: 1.3,
      wobble: 0.7,
      doublePass: false,
    });
  }
}

export function drawPaperScaffoldBlock(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const s = hashSeed(elem.id);
  const deckH = Math.max(6, Math.min(10, elem.height * 0.25));
  drawPencilRect(ctx, elem.x, elem.y, elem.width, deckH, s + 1, {
    fill: '#ffffff',
    stroke: '#111827',
    lineWidth: 1.7,
    wobble: 0.9,
  });
  drawPencilLine(ctx, elem.x + 3, elem.y + deckH, elem.x + 3, elem.y + elem.height, s + 2, {
    color: '#111827',
    lineWidth: 1.8,
    wobble: 0.9,
  });
  drawPencilLine(ctx, elem.x + elem.width - 3, elem.y + deckH, elem.x + elem.width - 3, elem.y + elem.height, s + 3, {
    color: '#111827',
    lineWidth: 1.8,
    wobble: 0.9,
  });
  drawPencilLine(ctx, elem.x + 4, elem.y + deckH, elem.x + elem.width - 4, elem.y + elem.height, s + 4, {
    color: '#475569',
    lineWidth: 1.3,
    wobble: 0.8,
  });
  drawPencilLine(ctx, elem.x + elem.width - 4, elem.y + deckH, elem.x + 4, elem.y + elem.height, s + 5, {
    color: '#475569',
    lineWidth: 1.3,
    wobble: 0.8,
  });
}

export function drawPaperPillarElement(ctx: CanvasRenderingContext2D, elem: LevelElement) {
  const s = hashSeed(elem.id);
  const capH = Math.max(6, Math.min(12, elem.height * 0.12));
  const shaftX = elem.x + elem.width * 0.12;
  const shaftW = elem.width * 0.76;
  drawPencilRect(ctx, shaftX, elem.y + capH, shaftW, Math.max(4, elem.height - capH * 2), s + 1, {
    fill: '#f8fafc',
    stroke: '#111827',
    lineWidth: 1.6,
    wobble: 0.9,
  });
  drawPencilLine(ctx, shaftX + shaftW * 0.33, elem.y + capH + 2, shaftX + shaftW * 0.33, elem.y + elem.height - capH - 2, s + 2, {
    color: '#64748b',
    lineWidth: 1.1,
    wobble: 0.7,
    doublePass: false,
  });
  drawPencilLine(ctx, shaftX + shaftW * 0.66, elem.y + capH + 2, shaftX + shaftW * 0.66, elem.y + elem.height - capH - 2, s + 3, {
    color: '#64748b',
    lineWidth: 1.1,
    wobble: 0.7,
    doublePass: false,
  });
  drawPencilRect(ctx, elem.x, elem.y, elem.width, capH, s + 4, {
    fill: '#e5e7eb',
    stroke: '#111827',
    lineWidth: 1.6,
    wobble: 0.8,
  });
  drawPencilRect(ctx, elem.x, elem.y + elem.height - capH, elem.width, capH, s + 5, {
    fill: '#e5e7eb',
    stroke: '#111827',
    lineWidth: 1.6,
    wobble: 0.8,
  });
}

export function drawPaperIceOrGlassBlock(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  isIce: boolean
) {
  const s = hashSeed(elem.id);
  drawPencilRect(ctx, elem.x, elem.y, elem.width, elem.height, s, {
    fill: isIce ? '#f8fafc' : 'rgba(255, 255, 255, 0.72)',
    stroke: '#111827',
    lineWidth: 1.7,
    wobble: 0.9,
  });
  if (elem.width >= 16 && elem.height >= 16) {
    drawPencilLine(
      ctx,
      elem.x + 5,
      elem.y + Math.min(elem.height - 5, 18),
      elem.x + Math.min(elem.width - 5, 18),
      elem.y + 5,
      s + 21,
      { color: '#64748b', lineWidth: 1.3, wobble: 0.6, doublePass: false }
    );
    drawPencilLine(
      ctx,
      elem.x + 12,
      elem.y + Math.min(elem.height - 5, 24),
      elem.x + Math.min(elem.width - 5, 24),
      elem.y + 12,
      s + 22,
      { color: '#94a3b8', lineWidth: 1.1, wobble: 0.6, doublePass: false }
    );
  }
}

export function drawPaperSlimeBlock(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number,
  wobbleAmp: number = 0
) {
  const s = hashSeed(elem.id);
  const bounce = Math.sin(animSec * 14) * wobbleAmp * 3.5;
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
  const s = hashSeed(seed);
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  drawPencilRect(ctx, x, y, w, h, s, {
    fill: '#f5f4ef',
    stroke: '#111827',
    lineWidth: 1.9,
    wobble: 1.0,
  });
  drawPencilRect(ctx, x + 4, y + 4, Math.max(4, w - 8), Math.max(4, h - 8), s + 10, {
    fill: '#e5e7eb',
    stroke: '#334155',
    lineWidth: 1.3,
    wobble: 0.7,
  });
  drawPencilLine(ctx, x + 5, y + 5, x + w - 5, y + h - 5, s + 11, {
    color: '#1f2937',
    lineWidth: 1.5,
    wobble: 0.8,
  });
  drawPencilLine(ctx, x + w - 5, y + 5, x + 5, y + h - 5, s + 12, {
    color: '#1f2937',
    lineWidth: 1.5,
    wobble: 0.8,
  });
  ctx.restore();
}

let cachedPaperPetCanvas: HTMLCanvasElement | null = null;
let cachedPaperPetCtx: CanvasRenderingContext2D | null = null;

/**
 * Renders any pet in monochrome white/grey/black hand-drawn pencil style
 * on white sketchbook paper (stripping neon glows & crisp-inking edges).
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
    if (!cachedPaperPetCanvas && typeof document !== 'undefined') {
      cachedPaperPetCanvas = document.createElement('canvas');
      cachedPaperPetCanvas.width = 112;
      cachedPaperPetCanvas.height = 112;
      cachedPaperPetCtx = cachedPaperPetCanvas.getContext('2d', { willReadFrequently: true });
    }
    const off = cachedPaperPetCanvas;
    const octx = cachedPaperPetCtx;
    if (off && octx) {
      const boxWorld = 64;
      const scale = 112 / boxWorld;
      octx.clearRect(0, 0, 112, 112);
      octx.save();
      octx.translate(56, 56);
      octx.scale(scale, scale);
      drawPetOnCanvas(octx, petId, 0, 0, size, facing, timeSec, rollAngle);
      octx.restore();

      const img = octx.getImageData(0, 0, 112, 112);
      const data = img.data;
      const orig = new Uint8ClampedArray(data);
      const w = 112;
      const h = 112;

      const lumAt = (px: number, py: number): number => {
        const i = (py * w + px) * 4;
        return 0.299 * orig[i] + 0.587 * orig[i + 1] + 0.114 * orig[i + 2];
      };

      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const i = (py * w + px) * 4;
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
            orig[(py * w + (px - 1)) * 4 + 3] < 60 ||
            orig[(py * w + (px + 1)) * 4 + 3] < 60 ||
            orig[((py - 1) * w + px) * 4 + 3] < 60 ||
            orig[((py + 1) * w + px) * 4 + 3] < 60;

          if (isEdge) {
            data[i] = 22;
            data[i + 1] = 28;
            data[i + 2] = 38;
            data[i + 3] = Math.min(255, Math.round(a * 1.35));
            continue;
          }

          const L = lumAt(px, py);
          let maxNeighborL = L;
          for (let dy = -2; dy <= 2; dy += 2) {
            for (let dx = -2; dx <= 2; dx += 2) {
              const nx = px + dx;
              const ny = py + dy;
              if (nx >= 0 && nx < w && ny >= 0 && ny < h) {
                if (orig[(ny * w + nx) * 4 + 3] >= 60) {
                  const nl = lumAt(nx, ny);
                  if (nl > maxNeighborL) maxNeighborL = nl;
                }
              }
            }
          }

          if (L < 58 && maxNeighborL > 115) {
            data[i] = 24;
            data[i + 1] = 30;
            data[i + 2] = 41;
          } else {
            const paperV = Math.min(255, Math.max(174, Math.round(174 + (L / 255) * 81)));
            data[i] = paperV;
            data[i + 1] = paperV;
            data[i + 2] = Math.max(0, paperV - 3);
          }
        }
      }

      octx.putImageData(img, 0, 0);
      ctx.drawImage(off, cx - boxWorld / 2, cy - boxWorld / 2, boxWorld, boxWorld);
      return;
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

