import { LevelElement } from '../types';

export function isBuiltInChristmasEligible(elem: Pick<LevelElement, 'type' | 'pluginId' | 'customImg'>): boolean {
  return !elem.pluginId && !elem.customImg && elem.type !== 'fogzone';
}

export function drawBrittleIceCrumble(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dx = 0,
  dy = 0,
  isShaking = false,
  isBroken = false,
  animSec = 0,
  christmasAccents = false
) {
  if (isBroken) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
    return;
  }

  const rx = x + dx;
  const ry = y + dy;
  ctx.save();

  const grad = ctx.createLinearGradient(rx, ry, rx, ry + h);
  if (isShaking) {
    grad.addColorStop(0, '#f0f9ff');
    grad.addColorStop(0.45, '#7dd3fc');
    grad.addColorStop(1, '#0284c7');
  } else {
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.5, '#bae6fd');
    grad.addColorStop(1, '#38bdf8');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(rx, ry, w, h);

  // Diagonal crystal refraction bands
  ctx.save();
  ctx.beginPath();
  ctx.rect(rx, ry, w, h);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  for (let sx = -h; sx < w + h; sx += 22) {
    ctx.beginPath();
    ctx.moveTo(rx + sx, ry);
    ctx.lineTo(rx + sx + 8, ry);
    ctx.lineTo(rx + sx - h + 8, ry + h);
    ctx.lineTo(rx + sx - h, ry + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Frost snow cap along top edge
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(rx, ry, w, Math.min(5, h * 0.25));
  if (christmasAccents) {
    // Thin festive peppermint glint along lower trim
    const segW = 8;
    for (let sx = 0, idx = 0; sx < w; sx += segW, idx++) {
      ctx.fillStyle = idx % 2 === 0 ? 'rgba(239, 68, 68, 0.68)' : 'rgba(255, 255, 255, 0.78)';
      ctx.fillRect(rx + sx, ry + h - 3, Math.min(segW, w - sx), 3);
    }
  }

  // Jagged brittle ice fractures
  const shimmer = 0.6 + 0.4 * Math.sin(animSec * 6);
  ctx.strokeStyle = isShaking
    ? `rgba(255, 255, 255, ${0.85 * shimmer})`
    : 'rgba(12, 74, 110, 0.72)';
  ctx.lineWidth = isShaking ? 2.2 : 1.5;
  ctx.beginPath();
  const cx = rx + w * 0.48;
  const cy = ry + h * 0.5;
  ctx.moveTo(cx, ry + 2);
  ctx.lineTo(cx - 5, cy - 3);
  ctx.lineTo(cx + 5, cy + 3);
  ctx.lineTo(cx - 2, ry + h - 2);
  ctx.moveTo(cx - 5, cy - 3);
  ctx.lineTo(rx + Math.min(10, w * 0.22), cy + 2);
  ctx.moveTo(cx + 5, cy + 3);
  ctx.lineTo(rx + w - Math.min(10, w * 0.22), cy - 4);
  if (w > 48) {
    ctx.moveTo(rx + w * 0.22, ry + 3);
    ctx.lineTo(rx + w * 0.16, ry + h * 0.65);
    ctx.moveTo(rx + w * 0.78, ry + h - 3);
    ctx.lineTo(rx + w * 0.84, ry + h * 0.35);
  }
  ctx.stroke();

  // Sharp ice border
  ctx.strokeStyle = isShaking ? '#38bdf8' : '#0369a1';
  ctx.lineWidth = isShaking ? 2 : 1.4;
  ctx.strokeRect(rx, ry, w, h);

  ctx.restore();
}

export function drawSantaHatOverlay(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  width: number
) {
  ctx.save();
  const hatW = Math.max(18, Math.min(54, width * 0.78));
  const hatH = hatW * 0.66;
  ctx.translate(centerX, topY + 2);

  // Red triangular cap flopped slightly right
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(-hatW * 0.45, 0);
  ctx.quadraticCurveTo(-hatW * 0.08, -hatH * 1.15, hatW * 0.44, -hatH * 0.52);
  ctx.quadraticCurveTo(hatW * 0.32, -hatH * 0.15, hatW * 0.45, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // White fluffy trim
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-hatW * 0.5, -3.5, hatW, 7, 3.5);
  ctx.fill();

  // White pom-pom
  ctx.beginPath();
  ctx.arc(hatW * 0.45, -hatH * 0.52, Math.max(3, hatW * 0.14), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTinyFairyLights(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  animSec: number
) {
  const palette = ['#ef4444', '#22c55e', '#facc15', '#38bdf8'];
  const step = 18;
  ctx.save();
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 2, y + 3);
  for (let lx = x + 2; lx < x + w - 4; lx += step) {
    const midX = Math.min(x + w - 2, lx + step * 0.5);
    const endX = Math.min(x + w - 2, lx + step);
    ctx.quadraticCurveTo(midX, y + 8, endX, y + 3);
  }
  ctx.stroke();

  let idx = 0;
  for (let lx = x + step * 0.5; lx < x + w - 6; lx += step, idx++) {
    const col = palette[idx % palette.length];
    const pulse = 0.65 + 0.35 * Math.sin(animSec * 4 + idx * 1.2);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(lx, y + 7, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPeppermintStripes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  primary = '#dc2626',
  secondary = '#f8fafc'
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = secondary;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = primary;
  const stripeW = 12;
  for (let sx = -h; sx < w + h; sx += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x + sx, y);
    ctx.lineTo(x + sx + stripeW, y);
    ctx.lineTo(x + sx + stripeW - h * 0.6, y + h);
    ctx.lineTo(x + sx - h * 0.6, y + h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export interface ChristmasRenderContext {
  animSec: number;
  collapseState?: 'idle' | 'shaking' | 'falling' | 'broken';
  shakeOffsetX?: number;
  shakeOffsetY?: number;
  opacity?: number;
  initialX?: number;
  initialY?: number;
  isMovingPlat?: boolean;
  isSolid?: boolean;
  isReached?: boolean;
  isCollected?: boolean;
  isOpened?: boolean;
  totalCoins?: number;
  collectedCoins?: number;
  starNumber?: number;
  enemyFacing?: 'left' | 'right';
}

/**
 * Renders the festive Christmas themed variant for any built-in LevelElement.
 * Returns true if handled, false if caller should fall back to standard rendering.
 */
export function drawChristmasVariantElement(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  opts: ChristmasRenderContext
): boolean {
  const { animSec } = opts;
  const x = elem.x;
  const y = elem.y;
  const w = elem.width;
  const h = elem.height;

  switch (elem.type) {
    case 'ground':
    case 'grass': {
      ctx.save();
      ctx.fillStyle = '#451a03';
      ctx.fillRect(x, y, w, h);
      // Warm gingerbread brick mortar lines
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.16)';
      ctx.lineWidth = 1.5;
      for (let by = y + 16; by < y + h; by += 18) {
        ctx.beginPath();
        ctx.moveTo(x, by);
        ctx.lineTo(x + w, by);
        ctx.stroke();
      }
      if (elem.type === 'grass') {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(x, y, w, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, w, 7);
        for (let gx = x + 6; gx < x + w - 4; gx += 16) {
          ctx.beginPath();
          ctx.arc(gx + 4, y + 7, 5, 0, Math.PI);
          ctx.fill();
        }
        drawTinyFairyLights(ctx, x, y + 6, w, animSec);
      } else {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(x, y, w, 5);
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      return true;
    }

    case 'platform':
    case 'movingplatform': {
      const isMoving = Boolean(opts.isMovingPlat || elem.type === 'movingplatform' || elem.moving);
      ctx.save();
      drawPeppermintStripes(ctx, x, y, w, h, isMoving ? '#0284c7' : '#dc2626', '#f8fafc');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, w, Math.min(5, h * 0.28));
      drawTinyFairyLights(ctx, x, y + 3, w, animSec);
      ctx.strokeStyle = isMoving ? '#0c4a6e' : '#7f1d1d';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, y, w, h);
      if (isMoving) {
        const midX = x + w / 2;
        const midY = y + h / 2 + 1;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(midX, midY, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(midX, midY, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return true;
    }

    case 'fallingplatform': {
      if (opts.collapseState === 'broken') {
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(opts.initialX ?? x, opts.initialY ?? y, w, h);
        ctx.restore();
        return true;
      }
      const dx = opts.shakeOffsetX || 0;
      const dy = opts.shakeOffsetY || 0;
      ctx.save();
      ctx.globalAlpha = opts.opacity ?? 1;
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(x + dx, y + dy, w, h);
      // White icing top
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + dx, y + dy, w, 6);
      // Gumdrop dots
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(x + dx + 10, y + dy + h * 0.62, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(x + dx + w - 10, y + dy + h * 0.62, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      const cx = x + dx + w / 2;
      const cy = y + dy + h / 2 + 1;
      ctx.beginPath();
      ctx.moveTo(cx - 5, cy - 2);
      ctx.lineTo(cx, cy + 3);
      ctx.lineTo(cx + 5, cy - 2);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'crumble': {
      if (elem.crumbleSkin === 'brittle_ice') {
        drawBrittleIceCrumble(
          ctx,
          opts.collapseState === 'broken' ? opts.initialX ?? x : x,
          opts.collapseState === 'broken' ? opts.initialY ?? y : y,
          w,
          h,
          opts.shakeOffsetX || 0,
          opts.shakeOffsetY || 0,
          opts.collapseState === 'shaking',
          opts.collapseState === 'broken',
          animSec,
          true
        );
        return true;
      }
      if (opts.collapseState === 'broken') {
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.3)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(opts.initialX ?? x, opts.initialY ?? y, w, h);
        ctx.restore();
        return true;
      }
      const dx = opts.shakeOffsetX || 0;
      const dy = opts.shakeOffsetY || 0;
      const isShaking = opts.collapseState === 'shaking';
      ctx.save();
      ctx.fillStyle = isShaking ? '#991b1b' : '#b45309';
      ctx.fillRect(x + dx, y + dy, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + dx, y + dy, w, 5);
      ctx.strokeStyle = isShaking ? '#fde047' : '#fef2f2';
      ctx.lineWidth = 1.6;
      const ccx = x + dx + w * 0.48;
      const ccy = y + dy + h * 0.52;
      ctx.beginPath();
      ctx.moveTo(ccx, y + dy + 2);
      ctx.lineTo(ccx - 5, ccy - 2);
      ctx.lineTo(ccx + 4, ccy + 4);
      ctx.lineTo(ccx - 2, y + dy + h - 2);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'gravitypipe': {
      const collarW = Math.min(12, w * 0.14);
      ctx.save();
      drawPeppermintStripes(ctx, x + collarW * 0.5, y + 2, w - collarW, h - 4, '#dc2626', '#ffffff');
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x, y - 2, collarW, h + 4);
      ctx.fillRect(x + w - collarW, y - 2, collarW, h + 4);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x, y - 2, collarW, h + 4);
      ctx.strokeRect(x + w - collarW, y - 2, collarW, h + 4);
      ctx.restore();
      return true;
    }

    case 'trapdoor': {
      ctx.save();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + w / 2 - 4, y, 8, h);
      ctx.fillRect(x, y + h / 2 - 2, w, 4);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      return true;
    }

    case 'ice': {
      drawBrittleIceCrumble(ctx, x, y, w, h, 0, 0, false, false, animSec, true);
      return true;
    }

    case 'slime': {
      ctx.save();
      const bounce = Math.sin(animSec * 4) * 1.5;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
      ctx.beginPath();
      ctx.roundRect(x, y + bounce, w, h - bounce, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + bounce, w - 4, 6, 4);
      ctx.fill();
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + bounce, w, h - bounce);
      ctx.restore();
      return true;
    }

    case 'beatblock': {
      const solid = opts.isSolid ?? true;
      ctx.save();
      ctx.globalAlpha = solid ? 1 : 0.3;
      drawPeppermintStripes(
        ctx,
        x,
        y,
        w,
        h,
        elem.beatColor === 'blue'
          ? '#0284c7'
          : elem.beatColor === 'green'
          ? '#16a34a'
          : elem.beatColor === 'purple'
          ? '#9333ea'
          : '#dc2626',
        '#ffffff'
      );
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.restore();
      return true;
    }

    case 'water': {
      ctx.save();
      const wGrad = ctx.createLinearGradient(x, y, x, y + h);
      wGrad.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
      wGrad.addColorStop(1, 'rgba(3, 105, 161, 0.82)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillRect(x, y, w, 4);
      ctx.restore();
      return true;
    }

    case 'bouncewall': {
      ctx.save();
      drawPeppermintStripes(ctx, x, y, w, h, '#dc2626', '#ffffff');
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      return true;
    }

    case 'boostpad': {
      ctx.save();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x, y, w, h);
      drawPeppermintStripes(ctx, x + 2, y + 2, w - 4, h - 4, '#dc2626', '#facc15');
      const dir = elem.boostDir === 'left' ? -1 : 1;
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 7, cy - 5);
      ctx.lineTo(cx + dir * 4, cy);
      ctx.lineTo(cx - dir * 7, cy + 5);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'windfan': {
      ctx.save();
      ctx.fillStyle = '#0369a1';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.stroke();
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.translate(cx, cy);
      ctx.rotate(animSec * 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -Math.min(w, h) * 0.34);
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }

    case 'bumperorb': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) * 0.45;
      ctx.save();
      // Gold ornament crown cap
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - r * 0.25, cy - r - 5, r * 0.5, 6);
      const oGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
      oGrad.addColorStop(0, '#fecaca');
      oGrad.addColorStop(0.55, '#dc2626');
      oGrad.addColorStop(1, '#7f1d1d');
      ctx.fillStyle = oGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'switchblock':
    case 'bridgeblock': {
      const solid = opts.isSolid ?? true;
      ctx.save();
      ctx.globalAlpha = elem.type === 'bridgeblock' && !solid ? 0.25 : 1;
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'trigger': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const r = Math.min(w, h) * 0.42;
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.42;
        const a = (i * Math.PI) / 4 + animSec;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'spawner': {
      ctx.save();
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 2, y, w + 4, 6);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + 5, y + 9, w - 10, h - 14);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      return true;
    }

    case 'sawblade': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) * 0.48;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(animSec * 5);
      ctx.fillStyle = '#e0f2fe';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.6;
      const teeth = 8;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const rad = i % 2 === 0 ? r : r * 0.62;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'blackhole': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) * 0.5;
      ctx.save();
      const bhGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.4);
      bhGrad.addColorStop(0, '#020617');
      bhGrad.addColorStop(0.55, '#0f172a');
      bhGrad.addColorStop(0.8, 'rgba(34, 197, 94, 0.55)');
      bhGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = bhGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, animSec * 2, animSec * 2 + Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'key': {
      ctx.save();
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx - 5, cy, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx, cy - 2, 12, 4);
      ctx.fillRect(cx + 8, cy + 2, 3, 5);
      // Red ribbon loop
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx - 5, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'lockeddoor': {
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'chest': {
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y + 4, w, h - 4);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + w * 0.42, y + 4, w * 0.16, h - 4);
      ctx.fillRect(x, y + h * 0.45, w, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, y + 2, w + 2, 4);
      ctx.restore();
      return true;
    }

    case 'spike': {
      const dir = elem.spikeDir || 'up';
      const count = Math.max(1, Math.round((dir === 'up' || dir === 'down' ? w : h) / 16));
      const step = (dir === 'up' || dir === 'down' ? w : h) / count;
      ctx.save();
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = '#bae6fd';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (dir === 'up') {
          const sx = x + i * step;
          ctx.moveTo(sx, y + h);
          ctx.lineTo(sx + step / 2, y);
          ctx.lineTo(sx + step, y + h);
        } else if (dir === 'down') {
          const sx = x + i * step;
          ctx.moveTo(sx, y);
          ctx.lineTo(sx + step / 2, y + h);
          ctx.lineTo(sx + step, y);
        } else if (dir === 'left') {
          const sy = y + i * step;
          ctx.moveTo(x + w, sy);
          ctx.lineTo(x, sy + step / 2);
          ctx.lineTo(x + w, sy + step);
        } else {
          const sy = y + i * step;
          ctx.moveTo(x, sy);
          ctx.lineTo(x + w, sy + step / 2);
          ctx.lineTo(x, sy + step);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return true;
    }

    case 'lava': {
      ctx.save();
      const lg = ctx.createLinearGradient(x, y, x, y + h);
      lg.addColorStop(0, '#ef4444');
      lg.addColorStop(0.5, '#b91c1c');
      lg.addColorStop(1, '#450a0a');
      ctx.fillStyle = lg;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x, y, w, 4);
      ctx.restore();
      return true;
    }

    case 'spring': {
      ctx.save();
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + 2, y + h - 6, w - 4, 6);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + h - 6);
      ctx.lineTo(x + w - 8, y + 8);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x + 3, y + 2, w - 6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 3, y + 2, w - 6, 3);
      ctx.restore();
      return true;
    }

    case 'coin':
    case 'starcoin': {
      if (opts.isCollected) return true;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const r = Math.min(w, h) * 0.48;
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'checkpoint': {
      ctx.save();
      drawPeppermintStripes(ctx, x + 4, y, 5, h, '#dc2626', '#ffffff');
      ctx.fillStyle = opts.isReached ? '#22c55e' : '#dc2626';
      ctx.beginPath();
      ctx.moveTo(x + 9, y + 4);
      ctx.lineTo(x + w, y + 16);
      ctx.lineTo(x + 9, y + 28);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'flag':
    case 'coinvault': {
      ctx.save();
      drawPeppermintStripes(ctx, x + 4, y, 6, h, '#dc2626', '#ffffff');
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(x + 7, y, 6, 0, Math.PI * 2);
      ctx.fill();
      // Festive wreath / banner
      ctx.fillStyle = '#15803d';
      ctx.fillRect(x + 10, y + 5, Math.max(20, w - 10), 28);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 10, y + 5, Math.max(20, w - 10), 28);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(x + 10 + Math.max(20, w - 10) * 0.5, y + 19, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'spawn': {
      ctx.save();
      const r = Math.max(5, Math.min(w, h) * 0.25);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(x, y, w, h * 0.85, r);
      ctx.fill();
      ctx.strokeStyle = '#16a34a';
      ctx.lineWidth = 2;
      ctx.stroke();
      drawSantaHatOverlay(ctx, x + w / 2, y, w * 0.9);
      ctx.restore();
      return true;
    }

    case 'crate': {
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(x + w * 0.42, y, w * 0.16, h);
      ctx.fillRect(x, y + h * 0.42, w, h * 0.16);
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
      return true;
    }

    case 'portal': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.save();
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.42, h * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.28, h * 0.3, animSec, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      return true;
    }

    case 'gravityflip':
    case 'scaleblock':
    case 'invisibilitytoken': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.save();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 8);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(w, h) * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'tree':
    case 'pinetree':
    case 'christmastree': {
      const cx = x + w / 2;
      ctx.save();
      // Trunk
      ctx.fillStyle = '#78350f';
      ctx.fillRect(cx - w * 0.12, y + h * 0.72, w * 0.24, h * 0.28);
      // 3 snowy evergreen tiers
      for (let t = 0; t < 3; t++) {
        const ty = y + h * (0.1 + t * 0.22);
        const tw = w * (0.48 + t * 0.24);
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.moveTo(cx, ty);
        ctx.lineTo(cx - tw * 0.5, ty + h * 0.3);
        ctx.lineTo(cx + tw * 0.5, ty + h * 0.3);
        ctx.closePath();
        ctx.fill();
      }
      // Ornaments & Star
      const bulbColors = ['#ef4444', '#facc15', '#38bdf8'];
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = bulbColors[i % bulbColors.length];
        ctx.beginPath();
        ctx.arc(cx + (i % 2 === 0 ? -1 : 1) * (w * 0.14), y + h * (0.36 + i * 0.12), 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, y + h * 0.08, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return true;
    }

    case 'bush':
    case 'flower':
    case 'rock':
    case 'lantern':
    case 'fence':
    case 'signpost': {
      ctx.save();
      if (elem.type === 'lantern') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x + w * 0.42, y + h * 0.25, w * 0.16, h * 0.75);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(x + w * 0.5, y + h * 0.22, w * 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (elem.type === 'fence') {
        drawPeppermintStripes(ctx, x, y + h * 0.35, w, 6, '#dc2626', '#ffffff');
        drawPeppermintStripes(ctx, x + 4, y, 6, h, '#dc2626', '#ffffff');
        drawPeppermintStripes(ctx, x + w - 10, y, 6, h, '#dc2626', '#ffffff');
      } else {
        ctx.fillStyle = elem.type === 'rock' ? '#64748b' : '#15803d';
        ctx.beginPath();
        ctx.roundRect(x, y + 4, w, h - 4, 8);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x, y, w, Math.min(8, h * 0.35), 6);
        ctx.fill();
        ctx.fillStyle = '#dc2626';
        ctx.beginPath();
        ctx.arc(x + w * 0.5, y + h * 0.58, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return true;
    }

    case 'text': {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(((elem.rotation || 0) * Math.PI) / 180);
      const content = elem.text !== undefined ? elem.text : 'Text';
      const fontSize = elem.fontSize || Math.max(14, Math.floor(h * 0.65));
      ctx.font = `bold ${fontSize}px sans-serif`;
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#dc2626';
      ctx.shadowBlur = 7;
      ctx.fillText(content, 0, 0);
      ctx.restore();
      return true;
    }

    case 'arrow': {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(((elem.rotation || 0) * Math.PI) / 180);
      const hw = w * 0.44;
      const hh = h * 0.44;
      const shaftH = hh * 0.46;
      const headW = hw * 0.88;
      ctx.fillStyle = '#dc2626';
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      return true;
    }

    default:
      return false;
  }
}
