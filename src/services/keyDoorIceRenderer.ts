import { KeyColor } from '../types';
import { drawPirateTreasureKey } from './newMechanicsRenderer';

export interface KeyColorPaletteEntry {
  id: KeyColor;
  label: string;
  primary: string;
  light: string;
  dark: string;
  glow: string;
  doorBody: string;
  doorTrim: string;
}

export const KEY_COLOR_PALETTE: Record<KeyColor, KeyColorPaletteEntry> = {
  gold: {
    id: 'gold',
    label: 'Gold',
    primary: '#facc15',
    light: '#fef08a',
    dark: '#b45309',
    glow: 'rgba(250, 204, 21, 0.55)',
    doorBody: '#451a03',
    doorTrim: '#f59e0b',
  },
  red: {
    id: 'red',
    label: 'Ruby',
    primary: '#ef4444',
    light: '#fecaca',
    dark: '#991b1b',
    glow: 'rgba(239, 68, 68, 0.55)',
    doorBody: '#450a0a',
    doorTrim: '#f87171',
  },
  blue: {
    id: 'blue',
    label: 'Sapphire',
    primary: '#38bdf8',
    light: '#bae6fd',
    dark: '#0369a1',
    glow: 'rgba(56, 189, 248, 0.55)',
    doorBody: '#082f49',
    doorTrim: '#38bdf8',
  },
  green: {
    id: 'green',
    label: 'Emerald',
    primary: '#22c55e',
    light: '#bbf7d0',
    dark: '#15803d',
    glow: 'rgba(34, 197, 94, 0.55)',
    doorBody: '#052e16',
    doorTrim: '#4ade80',
  },
  purple: {
    id: 'purple',
    label: 'Amethyst',
    primary: '#a855f7',
    light: '#e9d5ff',
    dark: '#6b21a8',
    glow: 'rgba(168, 85, 247, 0.55)',
    doorBody: '#2e1065',
    doorTrim: '#c084fc',
  },
  treasure: {
    id: 'treasure',
    label: 'Pirate Key',
    primary: '#f59e0b',
    light: '#fef08a',
    dark: '#78350f',
    glow: 'rgba(245, 158, 11, 0.65)',
    doorBody: '#451a03',
    doorTrim: '#fbbf24',
  },
};

export function resolveKeyColor(color?: KeyColor | string): KeyColor {
  if (
    color === 'red' ||
    color === 'blue' ||
    color === 'green' ||
    color === 'purple' ||
    color === 'treasure'
  ) {
    return color;
  }
  return 'gold';
}

export function drawIceBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  animSec: number
) {
  ctx.save();

  // Translucent frosted crystal gradient
  const grad = ctx.createLinearGradient(x, y, x, y + height);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0.92)');
  grad.addColorStop(0.35, 'rgba(125, 211, 252, 0.85)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0.82)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, width, height);

  // Diagonal crystal reflection facets
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  for (let sx = x - height; sx < x + width + height; sx += 44) {
    ctx.beginPath();
    ctx.moveTo(sx, y + height);
    ctx.lineTo(sx + 14, y + height);
    ctx.lineTo(sx + height + 14, y);
    ctx.lineTo(sx + height, y);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle internal frost shimmer
  const shimmerOffset = ((animSec * 22) % (width + 60)) - 30;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.moveTo(x + shimmerOffset, y);
  ctx.lineTo(x + shimmerOffset + 18, y);
  ctx.lineTo(x + shimmerOffset - 6, y + height);
  ctx.lineTo(x + shimmerOffset - 24, y + height);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp glazed top frost edge
  ctx.fillStyle = 'rgba(240, 249, 255, 0.95)';
  ctx.fillRect(x, y, width, Math.min(7, height * 0.25));

  // Small frosted icicle teeth under the top crust
  ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
  const topCrustH = Math.min(7, height * 0.25);
  for (let ix = x + 6; ix < x + width - 8; ix += 18) {
    ctx.beginPath();
    ctx.moveTo(ix, y + topCrustH);
    ctx.lineTo(ix + 5, y + topCrustH + 5);
    ctx.lineTo(ix + 10, y + topCrustH);
    ctx.closePath();
    ctx.fill();
  }

  // Outer crystal rim
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, Math.max(2, width - 2), Math.max(2, height - 2));

  ctx.strokeStyle = 'rgba(2, 132, 199, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, width, height);

  ctx.restore();
}

export function drawKeyElement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  keyColor: KeyColor | undefined,
  animSec: number,
  animateBob = true
) {
  const resolved = resolveKeyColor(keyColor);
  if (resolved === 'treasure') {
    const cx = x + width / 2;
    const cy = y + height / 2;
    const scale = Math.min(width, height) / 26;
    drawPirateTreasureKey(ctx, cx, cy, scale, animateBob ? animSec : 0);
    return;
  }
  const pal = KEY_COLOR_PALETTE[resolved];
  const bob = animateBob ? Math.sin(animSec * 4.2) * 3 : 0;
  const cx = x + width / 2;
  const cy = y + height / 2 + bob;
  const scale = Math.min(width, height) / 26;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft glow
  ctx.shadowColor = pal.glow;
  ctx.shadowBlur = 10;

  // Key bow (ring)
  ctx.fillStyle = pal.primary;
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-5, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner hole of key bow
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.arc(-5, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Key blade + teeth
  ctx.fillStyle = pal.primary;
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(0.5, -2.2, 11.5, 4.4, 1.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillRect(5.5, 1.8, 2.4, 4.2);
  ctx.strokeRect(5.5, 1.8, 2.4, 4.2);
  ctx.fillRect(9.2, 1.8, 2.4, 5.2);
  ctx.strokeRect(9.2, 1.8, 2.4, 5.2);

  // Highlight gleam
  ctx.fillStyle = pal.light;
  ctx.beginPath();
  ctx.arc(-6.8, -2.2, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(2, -1.4, 8, 1.1);

  ctx.restore();
}

export function drawLockedDoorElement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  keyColor: KeyColor | undefined,
  unlockProgress = 0,
  animSec = 0
) {
  const pal = KEY_COLOR_PALETTE[resolveKeyColor(keyColor)];
  const alpha = Math.max(0, 1 - unlockProgress);
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  if (unlockProgress > 0) {
    const cx = x + width / 2;
    const cy = y + height / 2;
    ctx.translate(cx, cy);
    ctx.scale(1 + unlockProgress * 0.14, Math.max(0.05, 1 - unlockProgress));
    ctx.translate(-cx, -cy);
  }

  // Reinforced door body
  ctx.fillStyle = pal.doorBody;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 4);
  ctx.fill();

  // Inner metallic vertical planks / recessed frame
  const pad = Math.max(4, Math.min(width, height) * 0.12);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.beginPath();
  ctx.roundRect(x + pad, y + pad, Math.max(4, width - pad * 2), Math.max(4, height - pad * 2), 2);
  ctx.fill();

  // Crossbar straps
  ctx.fillStyle = pal.dark;
  ctx.fillRect(x + 2, y + height * 0.24, width - 4, 4);
  ctx.fillRect(x + 2, y + height * 0.74, width - 4, 4);

  // Color-coded outer border trim
  ctx.strokeStyle = pal.doorTrim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(4, width - 2), Math.max(4, height - 2), 4);
  ctx.stroke();

  // Center lock emblem + keyhole
  const cx = x + width / 2;
  const cy = y + height / 2;
  const lockScale = Math.max(0.65, Math.min(1.4, Math.min(width, height) / 36));
  const pulse = 0.85 + Math.sin(animSec * 3.5) * 0.15;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(lockScale, lockScale);

  // Shackle
  ctx.strokeStyle = pal.light;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -5.5, 5, Math.PI, 0);
  ctx.stroke();

  // Padlock body
  ctx.shadowColor = pal.glow;
  ctx.shadowBlur = 8 * pulse;
  ctx.fillStyle = pal.primary;
  ctx.strokeStyle = pal.dark;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-7.5, -4, 15, 13, 3);
  ctx.fill();
  ctx.stroke();

  // Keyhole cutout
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-1.4, 2.2);
  ctx.lineTo(1.4, 2.2);
  ctx.lineTo(2, 6.2);
  ctx.lineTo(-2, 6.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.restore();
}
