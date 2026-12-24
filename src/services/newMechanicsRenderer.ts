export type BeatColor = 'red' | 'blue' | 'green' | 'purple';

export function resolveBeatColor(color?: string): BeatColor {
  if (color === 'blue' || color === 'green' || color === 'purple') return color;
  return 'red';
}

export function isBeatBlockSolid(beatColor: BeatColor | string | undefined, animSec: number): boolean {
  const c = resolveBeatColor(beatColor);
  const phase = Math.floor(Math.max(0, animSec) / 3) % 2;
  if (c === 'red' || c === 'green') {
    return phase === 0;
  }
  return phase === 1;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#22c55e').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 34;
    const g = parseInt(clean[1] + clean[1], 16) || 197;
    const b = parseInt(clean[2] + clean[2], 16) || 94;
    return { r, g, b };
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return { r: 34, g: 197, b: 94 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export interface SlimeWaveImpact {
  strength: number;
  hitX: number;
  hitY: number;
  edge: 'top' | 'bottom' | 'left' | 'right';
}

export function drawSlimeBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string | undefined,
  animSec: number,
  wobble: number | SlimeWaveImpact = 0
) {
  const baseHex = color && /^#[0-9a-f]{3,6}$/i.test(color.trim()) ? color.trim() : '#22c55e';
  const { r, g, b } = hexToRgb(baseHex);

  const impact: SlimeWaveImpact | null =
    typeof wobble === 'number'
      ? wobble > 0.01
        ? {
            strength: Math.max(0, Math.min(1, wobble)),
            hitX: x + width / 2,
            hitY: y,
            edge: 'top',
          }
        : null
      : wobble.strength > 0.01
      ? wobble
      : null;

  const amp = impact ? Math.min(3.5, impact.strength * 3.5) : 0;
  const sigma = 26;
  const twoSigmaSq = 2 * sigma * sigma;
  const waveFreq = 0.22;
  const wavePhase = animSec * 22;

  const waveDisp = (px: number, py: number, edge: 'top' | 'bottom' | 'left' | 'right') => {
    if (!impact || impact.edge !== edge || amp <= 0.02) return 0;
    const dist = edge === 'top' || edge === 'bottom' ? px - impact.hitX : py - impact.hitY;
    const bell = Math.exp(-(dist * dist) / twoSigmaSq);
    return Math.sin(Math.abs(dist) * waveFreq - wavePhase) * bell * amp;
  };

  const buildSlimePerimeter = (inset = 0) => {
    const left = x + inset;
    const top = y + inset;
    const right = x + width - inset;
    const bottom = y + height - inset;
    const step = 8;

    ctx.beginPath();
    ctx.moveTo(left, top + waveDisp(left, top, 'top'));
    for (let px = left + step; px < right; px += step) {
      ctx.lineTo(px, top + waveDisp(px, top, 'top'));
    }
    ctx.lineTo(right, top + waveDisp(right, top, 'top'));

    for (let py = top + step; py < bottom; py += step) {
      ctx.lineTo(right + waveDisp(right, py, 'right'), py);
    }
    ctx.lineTo(right + waveDisp(right, bottom, 'right'), bottom);

    for (let px = right - step; px > left; px -= step) {
      ctx.lineTo(px, bottom + waveDisp(px, bottom, 'bottom'));
    }
    ctx.lineTo(left, bottom + waveDisp(left, bottom, 'bottom'));

    for (let py = bottom - step; py > top; py -= step) {
      ctx.lineTo(left + waveDisp(left, py, 'left'), py);
    }
    ctx.closePath();
  };

  ctx.save();

  // Translucent glossy slime cube body with localized impact wave
  const grad = ctx.createLinearGradient(x, y, x, y + height);
  grad.addColorStop(0, `rgba(${Math.min(255, r + 55)}, ${Math.min(255, g + 55)}, ${Math.min(255, b + 55)}, 0.86)`);
  grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.78)`);
  grad.addColorStop(1, `rgba(${Math.max(0, r - 45)}, ${Math.max(0, g - 45)}, ${Math.max(0, b - 45)}, 0.88)`);

  ctx.fillStyle = grad;
  buildSlimePerimeter(0);
  ctx.fill();

  // Calm stationary-column interior bubbles strictly clipped inside the slime block
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, Math.max(4, width - 6), Math.max(4, height - 6), 4);
  ctx.clip();

  const innerW = Math.max(8, width - 16);
  const innerH = Math.max(8, height - 16);
  const cols = Math.max(2, Math.min(8, Math.floor(width / 24)));
  const rows = Math.max(1, Math.min(4, Math.floor(height / 24)));
  const colW = innerW / cols;
  const rowH = innerH / rows;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      const seed = (idx * 73 + 19) % 100;
      const br = 2.0 + (seed % 3) * 0.75;
      const rawBx = x + 8 + colW * (col + 0.25 + ((seed % 5) * 0.1));
      const bx = Math.max(x + 8 + br, Math.min(x + width - 8 - br, rawBx));
      const rawBy =
        y +
        8 +
        rowH * (row + 0.5) +
        Math.sin(animSec * 1.1 + idx * 1.37) * Math.min(1.8, rowH * 0.18);
      const by = Math.max(y + 8 + br, Math.min(y + height - 8 - br, rawBy));

      ctx.fillStyle = `rgba(255, 255, 255, ${0.24 + (seed % 3) * 0.08})`;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.28, by - br * 0.28, Math.max(0.7, br * 0.3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Top glossy sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.fillRect(x + 4, y + 3, Math.max(4, width - 8), Math.min(7, height * 0.24));
  ctx.restore();

  // Crisp translucent rim following localized wave
  ctx.strokeStyle = `rgba(${Math.min(255, r + 95)}, ${Math.min(255, g + 95)}, ${Math.min(255, b + 95)}, 0.92)`;
  ctx.lineWidth = 2;
  buildSlimePerimeter(1);
  ctx.stroke();

  ctx.restore();
}

const BEAT_PALETTES: Record<
  BeatColor,
  { fillTop: string; fillBot: string; stroke: string; glow: string; dark: string }
> = {
  red: {
    fillTop: '#f87171',
    fillBot: '#dc2626',
    stroke: '#fecaca',
    glow: 'rgba(239, 68, 68, 0.55)',
    dark: '#7f1d1d',
  },
  blue: {
    fillTop: '#60a5fa',
    fillBot: '#2563eb',
    stroke: '#bfdbfe',
    glow: 'rgba(59, 130, 246, 0.55)',
    dark: '#1e3a8a',
  },
  green: {
    fillTop: '#4ade80',
    fillBot: '#16a34a',
    stroke: '#bbf7d0',
    glow: 'rgba(34, 197, 94, 0.55)',
    dark: '#14532d',
  },
  purple: {
    fillTop: '#c084fc',
    fillBot: '#9333ea',
    stroke: '#e9d5ff',
    glow: 'rgba(168, 85, 247, 0.55)',
    dark: '#4c1d95',
  },
};

export function drawBeatBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  beatColor: BeatColor | string | undefined,
  solid: boolean,
  animSec: number
) {
  const colorKey = resolveBeatColor(beatColor);
  const pal = BEAT_PALETTES[colorKey];
  const cyclePos = (Math.max(0, animSec) % 3) / 3; // 0..1 within 3-sec beat
  const preSwapWarning = cyclePos > 0.78 ? Math.sin(animSec * 28) * 0.5 + 0.5 : 0;

  ctx.save();

  if (solid) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 10;

    const grad = ctx.createLinearGradient(x, y, x, y + height);
    grad.addColorStop(0, pal.fillTop);
    grad.addColorStop(1, pal.fillBot);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 6);
    ctx.fill();

    ctx.shadowBlur = 0;
    // Glossy inner bevel highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, Math.max(4, width - 6), Math.min(8, height * 0.25), 4);
    ctx.fill();

    // Inner beat symbol (filled square / pulse)
    const cx = x + width / 2;
    const cy = y + height / 2;
    const beatScale = 0.85 + Math.sin(animSec * Math.PI * 2) * 0.1;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    const iconS = Math.min(width, height) * 0.28 * beatScale;
    ctx.fillRect(cx - iconS / 2, cy - iconS / 2, iconS, iconS);

    if (preSwapWarning > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${preSwapWarning * 0.35})`;
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, 6);
      ctx.fill();
    }

    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, Math.max(2, width - 2), Math.max(2, height - 2), 6);
    ctx.stroke();
  } else {
    // Hollow outline state (non-collidable)
    ctx.fillStyle = pal.glow.replace(/0\.55\)/, preSwapWarning > 0 ? '0.18)' : '0.07)');
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(2, width - 4), Math.max(2, height - 4), 6);
    ctx.fill();

    ctx.strokeStyle = pal.fillTop;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(2, width - 4), Math.max(2, height - 4), 6);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small hollow center indicator
    const cx = x + width / 2;
    const cy = y + height / 2;
    const iconS = Math.min(width, height) * 0.24;
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(cx - iconS / 2, cy - iconS / 2, iconS, iconS);
  }

  ctx.restore();
}

export function drawPirateTreasureKey(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  animSec = 0
) {
  const bob = Math.sin(animSec * 4.5) * 2.5;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);

  ctx.shadowColor = 'rgba(245, 158, 11, 0.72)';
  ctx.shadowBlur = 10;

  // Antique bronze/gold skull-bow loop
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-6, 0, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner dark skull sockets for pirate look
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.arc(-7.6, -1.2, 1.5, 0, Math.PI * 2);
  ctx.arc(-4.2, -1.2, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-7.2, 2.2, 2.6, 1.5);

  // Ruby inset on crossguard
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#78350f';
  ctx.beginPath();
  ctx.roundRect(0, -4, 3.2, 8, 1.2);
  ctx.fill();
  ctx.stroke();

  // Long notched shaft
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(2.5, -2.2, 12.5, 4.4, 1.5);
  ctx.fill();
  ctx.stroke();

  // Double pirate wards / teeth
  ctx.fillRect(7.5, 1.8, 2.5, 4.8);
  ctx.strokeRect(7.5, 1.8, 2.5, 4.8);
  ctx.fillRect(11.5, 1.8, 2.8, 5.6);
  ctx.strokeRect(11.5, 1.8, 2.8, 5.6);

  // Ruby highlight gem
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(1.6, 0, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawTreasureChest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  isOpen: boolean,
  animSec: number,
  coinCount = 10
) {
  ctx.save();
  const r = Math.min(6, width * 0.14);

  if (isOpen) {
    // Glowing golden mist when opened
    ctx.shadowColor = 'rgba(250, 204, 21, 0.55)';
    ctx.shadowBlur = 14;
  }

  // Chest base box
  const bodyTop = y + height * 0.34;
  const bodyH = height * 0.66;
  const woodGrad = ctx.createLinearGradient(x, bodyTop, x, y + height);
  woodGrad.addColorStop(0, '#92400e');
  woodGrad.addColorStop(1, '#451a03');
  ctx.fillStyle = woodGrad;
  ctx.beginPath();
  ctx.roundRect(x, bodyTop, width, bodyH, [2, 2, r, r]);
  ctx.fill();

  // Gold side trim & planks
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x + 1.5, bodyTop + 1, Math.max(4, width - 3), Math.max(4, bodyH - 2));

  // Lid (closed or flipped open)
  if (!isOpen) {
    const lidGrad = ctx.createLinearGradient(x, y, x, bodyTop);
    lidGrad.addColorStop(0, '#b45309');
    lidGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = lidGrad;
    ctx.beginPath();
    ctx.roundRect(x - 1, y, width + 2, height * 0.42, [r + 2, r + 2, 2, 2]);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Vertical gold straps
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(x + width * 0.16, y + 1, Math.max(3, width * 0.1), height - 2);
    ctx.fillRect(x + width * 0.74, y + 1, Math.max(3, width * 0.1), height - 2);

    // Center padlock plate
    const lockW = Math.max(10, width * 0.28);
    const lockH = Math.max(11, height * 0.32);
    const lx = x + width / 2 - lockW / 2;
    const ly = bodyTop - lockH * 0.35;
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(lx, ly, lockW, lockH, 3);
    ctx.fill();
    ctx.stroke();

    // Keyhole cutout
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(x + width / 2, ly + lockH * 0.42, Math.max(1.8, lockW * 0.16), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x + width / 2 - 1.2, ly + lockH * 0.45, 2.4, lockH * 0.35);

    // Subtle coin count badge at bottom corner when > 0
    if (coinCount > 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(x + width - 22, y - 14, 24, 14, 5);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`x${coinCount}`, x + width - 10, y - 7);
    }
  } else {
    // Open angled lid behind + pile of gold glint inside
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(x, y + 2, width, height * 0.28, [r, r, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(
      x + width / 2,
      bodyTop + 4,
      width * 0.38,
      Math.max(4, height * 0.14),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  // Subtle sparkle around unopened chest
  if (!isOpen && Math.sin(animSec * 4) > 0.4) {
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(x + width * 0.25, y + 4, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawBossEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  animSec: number,
  hp: number,
  maxHp: number,
  facing: -1 | 1 = -1,
  hasKey = false
) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const pulse = Math.sin(animSec * 5) * 1.5;

  ctx.save();

  // Boss dark crimson aura
  ctx.shadowColor = 'rgba(220, 38, 38, 0.55)';
  ctx.shadowBlur = 14;

  // Armored body block (rounded glossy cube-boss matching game art style)
  const bodyGrad = ctx.createLinearGradient(x, y, x, y + height);
  bodyGrad.addColorStop(0, '#991b1b');
  bodyGrad.addColorStop(0.55, '#7f1d1d');
  bodyGrad.addColorStop(1, '#450a0a');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(x, y + 8, width, Math.max(16, height - 8), 10);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#f87171';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Golden Boss Crown on top
  const crownW = width * 0.62;
  const crownH = Math.max(12, height * 0.24);
  const crownX = cx - crownW / 2;
  const crownY = y - crownH * 0.35 + pulse * 0.4;
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(crownX, crownY + crownH);
  ctx.lineTo(crownX + crownW * 0.1, crownY + crownH * 0.2);
  ctx.lineTo(crownX + crownW * 0.32, crownY + crownH * 0.65);
  ctx.lineTo(crownX + crownW * 0.5, crownY);
  ctx.lineTo(crownX + crownW * 0.68, crownY + crownH * 0.65);
  ctx.lineTo(crownX + crownW * 0.9, crownY + crownH * 0.2);
  ctx.lineTo(crownX + crownW, crownY + crownH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ruby jewel in crown
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, crownY + crownH * 0.68, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Armored pauldrons / horns on sides
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - 4, y + height * 0.32, 10, height * 0.36, 4);
  ctx.roundRect(x + width - 6, y + height * 0.32, 10, height * 0.36, 4);
  ctx.fill();
  ctx.stroke();

  // Visor & fierce glowing eyes
  const eyeShift = facing * 3;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(x + width * 0.16, y + height * 0.3, width * 0.68, height * 0.25, 5);
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(cx - width * 0.14 + eyeShift, y + height * 0.42, 4.2, 0, Math.PI * 2);
  ctx.arc(cx + width * 0.14 + eyeShift, y + height * 0.42, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Jagged grill mouth
  ctx.fillStyle = '#fef2f2';
  const teethCount = 4;
  const mouthW = width * 0.46;
  const mouthX = cx - mouthW / 2;
  const mouthY = y + height * 0.66;
  ctx.fillRect(mouthX, mouthY, mouthW, 7);
  ctx.fillStyle = '#450a0a';
  for (let i = 1; i < teethCount; i++) {
    ctx.fillRect(mouthX + (mouthW / teethCount) * i - 0.8, mouthY, 1.6, 7);
  }

  // Boss HP Bar above crown
  const safeMax = Math.max(1, maxHp);
  const ratio = Math.max(0, Math.min(1, hp / safeMax));
  const barW = Math.max(54, width + 14);
  const barX = cx - barW / 2;
  const barY = crownY - 12;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = ratio > 0.45 ? '#ef4444' : '#f97316';
  ctx.beginPath();
  ctx.roundRect(barX + 1, barY + 1, Math.max(2, (barW - 2) * ratio), 5, 2.5);
  ctx.fill();

  if (hasKey) {
    drawPirateTreasureKey(ctx, cx, barY - 13, 0.78, animSec);
  }

  ctx.restore();
}

export type WindDirection = 'up' | 'down' | 'left' | 'right';

export function getWindZoneRect(
  x: number,
  y: number,
  width: number,
  height: number,
  windDir: WindDirection = 'up',
  windRange = 180
): { x: number; y: number; width: number; height: number } {
  const r = Math.max(48, Math.min(420, windRange || 180));
  if (windDir === 'down') {
    return { x, y: y + height, width, height: r };
  }
  if (windDir === 'left') {
    return { x: x - r, y, width: r, height };
  }
  if (windDir === 'right') {
    return { x: x + width, y, width: r, height };
  }
  return { x, y: y - r, width, height: r };
}

export function drawWindFan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  windDir: WindDirection = 'up',
  windRange = 180,
  animSec = 0,
  showStream = true
) {
  ctx.save();

  if (showStream) {
    const zone = getWindZoneRect(x, y, width, height, windDir, windRange);
    let grad: CanvasGradient;
    if (windDir === 'up') {
      grad = ctx.createLinearGradient(zone.x, zone.y + zone.height, zone.x, zone.y);
    } else if (windDir === 'down') {
      grad = ctx.createLinearGradient(zone.x, zone.y, zone.x, zone.y + zone.height);
    } else if (windDir === 'left') {
      grad = ctx.createLinearGradient(zone.x + zone.width, zone.y, zone.x, zone.y);
    } else {
      grad = ctx.createLinearGradient(zone.x, zone.y, zone.x + zone.width, zone.y);
    }
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    grad.addColorStop(0.55, 'rgba(125, 211, 252, 0.13)');
    grad.addColorStop(1, 'rgba(186, 230, 253, 0.02)');
    ctx.fillStyle = grad;
    ctx.fillRect(zone.x, zone.y, zone.width, zone.height);

    // Animated air streaks
    ctx.save();
    ctx.beginPath();
    ctx.rect(zone.x, zone.y, zone.width, zone.height);
    ctx.clip();

    const isVert = windDir === 'up' || windDir === 'down';
    const laneCount = Math.max(3, Math.floor((isVert ? width : height) / 14));
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;
    for (let i = 0; i < laneCount; i++) {
      const frac = (i + 0.5) / laneCount;
      const seed = (i * 37) % 100;
      const speed = 175 + (seed % 5) * 28;
      const travel = isVert ? zone.height : zone.width;
      const prog = ((animSec * speed + seed * 7) % (travel + 48)) - 24;
      const alpha = 0.25 + 0.3 * Math.sin(animSec * 5 + i);
      ctx.strokeStyle = `rgba(224, 242, 254, ${Math.max(0.14, alpha)})`;
      ctx.beginPath();
      if (isVert) {
        const lx = zone.x + zone.width * frac + Math.sin(animSec * 4 + i) * 3;
        const sy =
          windDir === 'up' ? zone.y + zone.height - prog : zone.y + prog;
        const dirSign = windDir === 'up' ? -1 : 1;
        ctx.moveTo(lx, sy);
        ctx.lineTo(lx, sy + dirSign * 22);
      } else {
        const ly = zone.y + zone.height * frac + Math.sin(animSec * 4 + i) * 3;
        const sx =
          windDir === 'left' ? zone.x + zone.width - prog : zone.x + prog;
        const dirSign = windDir === 'left' ? -1 : 1;
        ctx.moveTo(sx, ly);
        ctx.lineTo(sx + dirSign * 22, ly);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Fan Housing
  const bodyGrad = ctx.createLinearGradient(x, y, x, y + height);
  bodyGrad.addColorStop(0, '#334155');
  bodyGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 6);
  ctx.fill();

  // Outer glowing vent rim
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(2, width - 2), Math.max(2, height - 2), 6);
  ctx.stroke();

  // Spinning rotor blades inside housing
  const cx = x + width / 2;
  const cy = y + height / 2;
  const r = Math.max(6, Math.min(width, height) * 0.34);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(animSec * 12);
  ctx.fillStyle = '#bae6fd';
  for (let b = 0; b < 4; b++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(r * 0.45, 0, r * 0.46, r * 0.18, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(3, r * 0.28), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Directional nozzle highlight bar
  ctx.fillStyle = '#7dd3fc';
  if (windDir === 'up') {
    ctx.fillRect(x + 4, y + 2, Math.max(4, width - 8), 3);
  } else if (windDir === 'down') {
    ctx.fillRect(x + 4, y + height - 5, Math.max(4, width - 8), 3);
  } else if (windDir === 'left') {
    ctx.fillRect(x + 2, y + 4, 3, Math.max(4, height - 8));
  } else {
    ctx.fillRect(x + width - 5, y + 4, 3, Math.max(4, height - 8));
  }

  ctx.restore();
}

export function drawBumperOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  animSec = 0,
  hitFlash = 0
) {
  const cx = x + width / 2;
  const cy = y + height / 2;
  const baseR = Math.max(8, Math.min(width, height) / 2);
  const pulse = 1 + Math.sin(animSec * 5) * 0.04 + hitFlash * 0.16;
  const r = baseR * pulse;

  ctx.save();

  ctx.shadowColor = hitFlash > 0.1 ? 'rgba(254, 240, 138, 0.9)' : 'rgba(236, 72, 153, 0.72)';
  ctx.shadowBlur = 12 + hitFlash * 12;

  // Outer energy ring
  const orbGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.12, cx, cy, r);
  orbGrad.addColorStop(0, hitFlash > 0.1 ? '#ffffff' : '#fef08a');
  orbGrad.addColorStop(0.42, hitFlash > 0.1 ? '#f472b6' : '#ec4899');
  orbGrad.addColorStop(1, '#7e22ce');

  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;

  // Inner concentric pinball ring
  ctx.strokeStyle = hitFlash > 0.1 ? '#ffffff' : 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp glossy core star/circle
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSwitchBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  switchColor: BeatColor | string | undefined,
  active: boolean,
  animSec = 0
) {
  const colorKey = resolveBeatColor(switchColor);
  const pal = BEAT_PALETTES[colorKey];

  ctx.save();

  // Base metallic socket
  const baseH = Math.max(6, Math.round(height * 0.42));
  const baseY = y + height - baseH;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(x, baseY, width, baseH, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Pressable glowing button cap
  const capW = Math.max(8, width - 8);
  const capH = active ? Math.max(4, height * 0.34) : Math.max(6, height * 0.56);
  const capY = baseY - capH + 2;
  ctx.shadowColor = pal.glow;
  ctx.shadowBlur = active ? 14 : 7;

  const capGrad = ctx.createLinearGradient(x + 4, capY, x + 4, capY + capH);
  capGrad.addColorStop(0, pal.fillTop);
  capGrad.addColorStop(1, pal.fillBot);
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.roundRect(x + 4, capY, capW, capH, 4);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Indicator light on front of base
  const pulseAlpha = active ? 0.95 : 0.45 + 0.25 * Math.sin(animSec * 4);
  ctx.fillStyle = active ? '#fef08a' : pal.stroke;
  ctx.globalAlpha = pulseAlpha;
  ctx.beginPath();
  ctx.arc(x + width / 2, baseY + baseH / 2, Math.max(2, baseH * 0.24), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawBridgeBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  switchColor: BeatColor | string | undefined,
  solid: boolean,
  animSec = 0
) {
  const colorKey = resolveBeatColor(switchColor);
  const pal = BEAT_PALETTES[colorKey];

  ctx.save();
  if (solid) {
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 8;

    const grad = ctx.createLinearGradient(x, y, x, y + height);
    grad.addColorStop(0, pal.fillTop);
    grad.addColorStop(1, pal.fillBot);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 5);
    ctx.fill();

    ctx.shadowBlur = 0;

    // Metallic bridge truss stripes
    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    const segW = 24;
    for (let sx = x + 6; sx < x + width - 8; sx += segW) {
      ctx.fillRect(sx, y + 4, Math.min(10, x + width - 4 - sx), Math.max(2, height - 8));
    }

    // Glossy top deck edge
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.fillRect(x + 3, y + 2, Math.max(4, width - 6), Math.min(5, height * 0.25));

    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 1, y + 1, Math.max(2, width - 2), Math.max(2, height - 2), 5);
    ctx.stroke();
  } else {
    const pulse = 0.08 + Math.sin(animSec * 3.5) * 0.03;
    ctx.fillStyle = pal.glow.replace(/0\.55\)/, `${pulse.toFixed(2)})`);
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(2, width - 4), Math.max(2, height - 4), 5);
    ctx.fill();

    ctx.strokeStyle = pal.fillTop;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.roundRect(x + 2, y + 2, Math.max(2, width - 4), Math.max(2, height - 4), 5);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawTriggerBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  shape: 'diamond' | 'bolt' | 'star' | 'triangle' | 'circle' = 'diamond',
  animSec = 0
) {
  ctx.save();

  // Translucent blurred-glass style container (visible only in editor)
  const pulse = 0.22 + Math.sin(animSec * 3.5) * 0.05;
  ctx.fillStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(2, width - 2), Math.max(2, height - 2), 8);
  ctx.stroke();
  ctx.setLineDash([]);

  // Crisp centered geometric shape
  const cx = x + width / 2;
  const cy = y + height / 2;
  const r = Math.max(6, Math.min(width, height) * 0.3);

  ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'triangle') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.92, cy + r * 0.8);
    ctx.lineTo(cx - r * 0.92, cy + r * 0.8);
    ctx.closePath();
  } else if (shape === 'star') {
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const px = cx + Math.cos(ang) * rad;
      const py = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'bolt') {
    ctx.moveTo(cx + r * 0.15, cy - r);
    ctx.lineTo(cx - r * 0.65, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.05, cy + r * 0.1);
    ctx.lineTo(cx - r * 0.25, cy + r);
    ctx.lineTo(cx + r * 0.65, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.05, cy - r * 0.1);
    ctx.closePath();
  } else {
    // Diamond default
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

const SPAWNER_ENEMY_COLORS: Record<string, string> = {
  chaser: '#ef4444',
  hopper: '#10b981',
  flyer: '#a855f7',
  turret: '#f97316',
  spikeball: '#f43f5e',
  shieldguard: '#64748b',
  spider: '#7e22ce',
  boss: '#facc15',
};

export function drawSpawnerBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  enemyType = 'chaser',
  animSec = 0,
  active = true
) {
  const accent = SPAWNER_ENEMY_COLORS[enemyType] || '#ef4444';
  const cx = x + width / 2;
  const cy = y + height / 2;

  ctx.save();

  // Dark blurred-glass portal pod
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 7);
  ctx.fill();

  // Inner radial glow
  const coreR = Math.max(6, Math.min(width, height) * 0.34);
  if (active) {
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = active ? accent : '#475569';
  ctx.globalAlpha = active ? 0.65 + Math.sin(animSec * 5) * 0.2 : 0.35;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;

  // Spinning portal ring inside cage
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(animSec * (active ? 3.2 : 0.4));
  ctx.strokeStyle = active ? '#ffffff' : '#94a3b8';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 0.85, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Metallic cage bars
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 1.6;
  const barStep = Math.max(8, width / 4);
  for (let bx = x + barStep; bx < x + width - 4; bx += barStep) {
    ctx.beginPath();
    ctx.moveTo(bx, y + 3);
    ctx.lineTo(bx, y + height - 3);
    ctx.stroke();
  }

  // Outer glowing border
  ctx.strokeStyle = active ? accent : '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(2, width - 2), Math.max(2, height - 2), 7);
  ctx.stroke();

  ctx.restore();
}

export function drawStarCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  animSec = 0,
  starNumber?: number
) {
  const cx = x + width / 2;
  const cy = y + height / 2 + Math.sin(animSec * 3.4 + x * 0.02) * 3.5;
  const r = Math.max(12, Math.min(width, height) * 0.48);
  const spinX = 0.72 + Math.abs(Math.cos(animSec * 2.2)) * 0.28;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft outer golden halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.45);
  halo.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
  halo.addColorStop(0.6, 'rgba(245, 158, 11, 0.14)');
  halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(spinX, 1);

  ctx.shadowColor = 'rgba(250, 204, 21, 0.78)';
  ctx.shadowBlur = 12;

  // Outer coin rim
  const rimGrad = ctx.createLinearGradient(-r, -r, r, r);
  rimGrad.addColorStop(0, '#fef08a');
  rimGrad.addColorStop(0.5, '#f59e0b');
  rimGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;

  // Inner polished face
  const faceGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r * 0.84);
  faceGrad.addColorStop(0, '#fef9c3');
  faceGrad.addColorStop(0.55, '#facc15');
  faceGrad.addColorStop(1, '#d97706');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, -Math.PI * 0.85, -Math.PI * 0.15);
  ctx.stroke();

  // Raised golden 5-point star emblem
  const starOuter = r * 0.54;
  const starInner = r * 0.24;
  ctx.fillStyle = '#fefce8';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? starOuter : starInner;
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Orbiting glint sparks
  for (let i = 0; i < 2; i++) {
    const ang = animSec * 2.4 + i * Math.PI;
    const sx = Math.cos(ang) * (r * 1.08);
    const sy = Math.sin(ang) * (r * 0.85);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.9)';
    ctx.beginPath();
    ctx.arc(sx, sy, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Optional numeric badge in editor or HUD clarity
  if (typeof starNumber === 'number' && starNumber >= 1 && starNumber <= 3) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.beginPath();
    ctx.roundRect(r * 0.35, -r * 1.02, 14, 14, 5);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(starNumber), r * 0.35 + 7, -r * 1.02 + 7.2);
  }

  ctx.restore();
}

export function drawPushableCrate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color?: string,
  respawningRatio = 0
) {
  const baseHex = color && /^#[0-9a-f]{3,6}$/i.test(color.trim()) ? color.trim() : '#b45309';
  const { r, g, b } = hexToRgb(baseHex);

  ctx.save();
  if (respawningRatio > 0) {
    ctx.globalAlpha = Math.max(0.25, Math.min(1, respawningRatio));
  }

  const rad = Math.min(6, Math.min(width, height) * 0.14);

  // Outer wood frame
  const frameGrad = ctx.createLinearGradient(x, y, x, y + height);
  frameGrad.addColorStop(0, `rgb(${Math.min(255, r + 42)}, ${Math.min(255, g + 34)}, ${Math.min(255, b + 24)})`);
  frameGrad.addColorStop(1, `rgb(${Math.max(0, r - 34)}, ${Math.max(0, g - 28)}, ${Math.max(0, b - 20)})`);
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, rad);
  ctx.fill();

  // Recessed plank interior
  const pad = Math.max(4, Math.min(width, height) * 0.15);
  const innerW = Math.max(4, width - pad * 2);
  const innerH = Math.max(4, height - pad * 2);
  ctx.fillStyle = `rgb(${Math.max(0, r - 22)}, ${Math.max(0, g - 18)}, ${Math.max(0, b - 14)})`;
  ctx.beginPath();
  ctx.roundRect(x + pad, y + pad, innerW, innerH, Math.max(2, rad * 0.5));
  ctx.fill();

  // Horizontal plank seams inside recess
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + pad + 1, y + height * 0.38);
  ctx.lineTo(x + width - pad - 1, y + height * 0.38);
  ctx.moveTo(x + pad + 1, y + height * 0.64);
  ctx.lineTo(x + width - pad - 1, y + height * 0.64);
  ctx.stroke();

  // Diagonal cross-brace
  ctx.strokeStyle = `rgb(${Math.min(255, r + 26)}, ${Math.min(255, g + 20)}, ${Math.min(255, b + 14)})`;
  ctx.lineWidth = Math.max(3, Math.min(width, height) * 0.12);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + pad + 2, y + pad + 2);
  ctx.lineTo(x + width - pad - 2, y + height - pad - 2);
  ctx.stroke();

  // Top highlight bevel
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fillRect(x + 2, y + 1.5, Math.max(2, width - 4), 2.5);

  // Corner metal rivets
  ctx.fillStyle = '#e2e8f0';
  const rOff = Math.max(3.5, pad * 0.52);
  const rivets = [
    [x + rOff, y + rOff],
    [x + width - rOff, y + rOff],
    [x + rOff, y + height - rOff],
    [x + width - rOff, y + height - rOff],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp outer stroke
  ctx.strokeStyle = 'rgba(254, 243, 199, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x + 0.8, y + 0.8, Math.max(2, width - 1.6), Math.max(2, height - 1.6), rad);
  ctx.stroke();

  ctx.restore();
}

export function drawFogZoneEditorOverlay(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  fogIntensity = 0.88,
  fogLightRadius = 185,
  fogColor = '#020617',
  isSelected = false
) {
  const { r, g, b } = hexToRgb(fogColor || '#020617');
  const darknessPct = Math.round(Math.max(0.2, Math.min(0.98, fogIntensity)) * 100);
  const lightPx = Math.round(Math.max(80, Math.min(400, fogLightRadius)));

  ctx.save();

  // Subtle misty zone body so elements inside stay completely editable
  const mistGrad = ctx.createLinearGradient(x, y, x, y + height);
  mistGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.26)`);
  mistGrad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.16)`);
  mistGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.26)`);
  ctx.fillStyle = mistGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 10);
  ctx.fill();

  // Dashed outer frame (grab edge to select/move fog zone)
  ctx.strokeStyle = isSelected ? '#fde047' : 'rgba(148, 163, 184, 0.82)';
  ctx.lineWidth = isSelected ? 2.6 : 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, Math.max(2, width - 2), Math.max(2, height - 2), 10);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top-left grab handle pill
  const label = `Fog ${darknessPct}% · Light ${lightPx}px`;
  ctx.font = 'bold 11px sans-serif';
  const pillW = Math.min(Math.max(130, ctx.measureText(label).width + 20), Math.max(130, width - 8));
  const pillH = 22;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, pillW, pillH, 7);
  ctx.fill();
  ctx.strokeStyle = isSelected ? '#fde047' : 'rgba(186, 230, 253, 0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 15, y + 17.5);

  ctx.restore();
}


