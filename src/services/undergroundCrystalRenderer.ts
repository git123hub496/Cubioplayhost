import { LevelElement } from '../types';

interface CrystalColors {
  glow: string;
  halo: string;
  dark: string;
  mid: string;
  light: string;
  core: string;
}

const CRYSTAL_PALETTES: readonly CrystalColors[] = [
  {
    glow: '#22d3ee',
    halo: 'rgba(34, 211, 238, 0.34)',
    dark: '#0e7490',
    mid: '#06b6d4',
    light: '#67e8f9',
    core: '#ecfeff',
  },
  {
    glow: '#38bdf8',
    halo: 'rgba(56, 189, 248, 0.32)',
    dark: '#0369a1',
    mid: '#0284c7',
    light: '#7dd3fc',
    core: '#f0f9ff',
  },
  {
    glow: '#c084fc',
    halo: 'rgba(192, 132, 252, 0.32)',
    dark: '#6b21a8',
    mid: '#9333ea',
    light: '#d8b4fe',
    core: '#faf5ff',
  },
];

function hashSeed(str: string, fallbackA: number, fallbackB: number): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= Math.round(fallbackA) * 374761393;
  h = Math.imul(h, 1274126177);
  h ^= Math.round(fallbackB) * 668265263;
  return h >>> 0;
}

function nextRand(state: { s: number }): number {
  state.s = (Math.imul(state.s, 1664525) + 1013904223) >>> 0;
  return state.s / 4294967296;
}

/**
 * Draws a single hexagonal/faceted glowing crystal shard originating at (bx, by)
 * pointing in `angleRad` (where -PI/2 is straight up) with length `len` and half-width `halfW`.
 */
export function drawCrystalShard(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  len: number,
  halfW: number,
  angleRad: number,
  pal: CrystalColors,
  glowAlpha: number,
  simplifyDetail: boolean
): void {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const px = -sin;
  const py = cos;

  const tipX = bx + cos * len;
  const tipY = by + sin * len;
  const shoulderDist = len * 0.68;
  const shoulderW = halfW * 0.86;

  const blX = bx - px * halfW * 0.72;
  const blY = by - py * halfW * 0.72;
  const brX = bx + px * halfW * 0.72;
  const brY = by + py * halfW * 0.72;

  const slX = bx + cos * shoulderDist - px * shoulderW;
  const slY = by + sin * shoulderDist - py * shoulderW;
  const srX = bx + cos * shoulderDist + px * shoulderW;
  const srY = by + sin * shoulderDist + py * shoulderW;

  const midSpineX = bx + cos * (len * 0.64);
  const midSpineY = by + sin * (len * 0.64);

  if (!simplifyDetail && glowAlpha > 0.05) {
    // Soft outer glow sheath around crystal
    ctx.save();
    ctx.globalAlpha *= Math.min(0.6, glowAlpha * 0.48);
    ctx.fillStyle = pal.glow;
    const gPad = Math.max(2.2, halfW * 0.55);
    ctx.beginPath();
    ctx.moveTo(bx - px * (halfW + gPad), by - py * (halfW + gPad));
    ctx.lineTo(slX - px * gPad, slY - py * gPad);
    ctx.lineTo(tipX + cos * gPad * 1.1, tipY + sin * gPad * 1.1);
    ctx.lineTo(srX + px * gPad, srY + py * gPad);
    ctx.lineTo(bx + px * (halfW + gPad), by + py * (halfW + gPad));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Right / shaded half
  ctx.fillStyle = pal.dark;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(brX, brY);
  ctx.lineTo(srX, srY);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(midSpineX, midSpineY);
  ctx.closePath();
  ctx.fill();

  // Left / lit half
  ctx.fillStyle = pal.mid;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(blX, blY);
  ctx.lineTo(slX, slY);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(midSpineX, midSpineY);
  ctx.closePath();
  ctx.fill();

  // Bright top-left bevel highlight
  ctx.fillStyle = pal.light;
  ctx.beginPath();
  ctx.moveTo(bx + cos * len * 0.14 - px * halfW * 0.3, by + sin * len * 0.14 - py * halfW * 0.3);
  ctx.lineTo(slX, slY);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(midSpineX, midSpineY);
  ctx.closePath();
  ctx.fill();

  // Glowing inner crystalline core ridge
  ctx.strokeStyle = pal.core;
  ctx.lineWidth = Math.max(1, Math.min(2.2, halfW * 0.32));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + cos * (len * 0.2), by + sin * (len * 0.2));
  ctx.lineTo(bx + cos * (len * 0.88), by + sin * (len * 0.88));
  ctx.stroke();
}

/**
 * Draws embedded glowing crystals inside Underground `ground` and `grass` blocks,
 * plus glowing crystal tips glinting along the top edge of Underground `grass` blocks.
 */
export function drawUndergroundTerrainCrystals(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number,
  simplifyDetail: boolean
): void {
  const { x, y, width: w, height: h, type } = elem;
  if (w < 12 || h < 12) return;

  const isGrass = type === 'grass';
  const rng = { s: hashSeed(elem.id || 'terrain', x, y) };
  const bodyTop = isGrass ? y + 14 : y + 4;
  const bodyH = y + h - bodyTop;

  // 1. Embedded glowing crystals inside dirt / rock body
  if (bodyH >= 12) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 1, bodyTop, Math.max(1, w - 2), Math.max(1, bodyH - 1));
    ctx.clip();

    const cols = Math.max(1, Math.floor(w / 52));
    const rows = Math.max(1, Math.floor(bodyH / 46));
    const cellW = w / cols;
    const cellH = bodyH / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const roll = nextRand(rng);
        if (cols * rows > 2 && roll < 0.22) continue;

        const cx = x + cellW * (c + 0.24 + nextRand(rng) * 0.52);
        const cy = bodyTop + cellH * (r + 0.26 + nextRand(rng) * 0.48);
        const pal = CRYSTAL_PALETTES[Math.floor(nextRand(rng) * CRYSTAL_PALETTES.length)];
        const pulse = 0.78 + 0.22 * Math.sin(animSec * 2.5 + cx * 0.03 + cy * 0.02);

        const baseScale = Math.min(1.15, Math.max(0.55, Math.min(cellW, cellH) / 42));
        const glowR = (simplifyDetail ? 12 : 18) * baseScale;

        if (!simplifyDetail) {
          const rad = ctx.createRadialGradient(cx, cy, 1, cx, cy, glowR);
          rad.addColorStop(0, pal.halo);
          rad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.save();
          ctx.globalAlpha = pulse;
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Small dark mineral pocket behind crystals
        ctx.fillStyle = 'rgba(15, 23, 42, 0.58)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, 7 * baseScale, 4 * baseScale, 0, 0, Math.PI * 2);
        ctx.fill();

        const shardCount = simplifyDetail ? 2 : 2 + Math.floor(nextRand(rng) * 2);
        const baseAngle = -Math.PI * 0.5 + (nextRand(rng) - 0.5) * 0.8;
        for (let si = 0; si < shardCount; si++) {
          const spread = shardCount === 1 ? 0 : (si - (shardCount - 1) * 0.5) * 0.52;
          const len = (10 + nextRand(rng) * 7) * baseScale;
          const halfW = (2.6 + nextRand(rng) * 1.4) * baseScale;
          drawCrystalShard(
            ctx,
            cx + spread * 4,
            cy + 2,
            len,
            halfW,
            baseAngle + spread,
            pal,
            pulse,
            simplifyDetail
          );
        }
      }
    }

    ctx.restore();
  }

  // 2. Embedded & protruding glowing crystals in the Grass strip
  if (isGrass) {
    const tuftCount = Math.max(1, Math.floor(w / 36));
    const step = w / tuftCount;
    for (let i = 0; i < tuftCount; i++) {
      const roll = nextRand(rng);
      if (tuftCount > 2 && roll < 0.28) continue;

      const gx = x + step * (i + 0.2 + nextRand(rng) * 0.6);
      const pal = CRYSTAL_PALETTES[Math.floor(nextRand(rng) * CRYSTAL_PALETTES.length)];
      const pulse = 0.8 + 0.2 * Math.sin(animSec * 3.0 + gx * 0.05);

      if (!simplifyDetail) {
        const rad = ctx.createRadialGradient(gx, y + 3, 1, gx, y + 3, 16);
        rad.addColorStop(0, pal.halo);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(gx, y + 3, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Main glowing crystal protruding from grass top + flanking small crystal
      const mainH = 9 + nextRand(rng) * 6;
      const sideH = 6 + nextRand(rng) * 4;
      const lean = (nextRand(rng) - 0.5) * 0.35;
      drawCrystalShard(ctx, gx, y + 8, mainH, 3.1, -Math.PI * 0.5 + lean, pal, pulse, simplifyDetail);
      drawCrystalShard(
        ctx,
        gx + (lean >= 0 ? -4 : 4),
        y + 9,
        sideH,
        2.2,
        -Math.PI * 0.5 + (lean >= 0 ? -0.45 : 0.45),
        pal,
        pulse * 0.9,
        simplifyDetail
      );
    }
  }
}

/**
 * Draws Underground theme trees as glowing crystal spike formations.
 */
export function drawUndergroundCrystalTree(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number,
  isPine: boolean
): void {
  const { x, y, width: w, height: h } = elem;
  const cx = x + w * 0.5;
  const bottomY = y + h;
  const seed = hashSeed(elem.id || 'ctree', x, y);
  const palIdx = seed % CRYSTAL_PALETTES.length;
  const primaryPal = CRYSTAL_PALETTES[palIdx];
  const secondaryPal = CRYSTAL_PALETTES[(palIdx + 1) % CRYSTAL_PALETTES.length];
  const pulse = 0.82 + 0.18 * Math.sin(animSec * 2.4 + x * 0.03);

  ctx.save();

  // Large ambient cavern glow halo behind the crystal spikes
  const glowCenterY = y + h * 0.48;
  const glowRadius = Math.max(w, h) * 0.72;
  const aura = ctx.createRadialGradient(cx, glowCenterY, 4, cx, glowCenterY, glowRadius);
  aura.addColorStop(0, primaryPal.halo);
  aura.addColorStop(0.55, 'rgba(34, 211, 238, 0.12)');
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = pulse;
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, glowCenterY, glowRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Jagged dark mineral rock base anchoring the crystal spikes
  const baseW = Math.min(w * 0.76, Math.max(26, w * 0.62));
  const baseTopY = bottomY - Math.max(10, h * 0.14);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(cx - baseW * 0.56, bottomY);
  ctx.lineTo(cx - baseW * 0.4, baseTopY + 3);
  ctx.lineTo(cx - baseW * 0.12, baseTopY - 3);
  ctx.lineTo(cx + baseW * 0.18, baseTopY - 1);
  ctx.lineTo(cx + baseW * 0.44, baseTopY + 4);
  ctx.lineTo(cx + baseW * 0.56, bottomY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(cx - baseW * 0.4, baseTopY + 3);
  ctx.lineTo(cx - baseW * 0.12, baseTopY - 3);
  ctx.lineTo(cx + baseW * 0.04, bottomY);
  ctx.lineTo(cx - baseW * 0.48, bottomY);
  ctx.closePath();
  ctx.fill();

  // Apply crisp glow shadow on the crystal spikes
  ctx.save();
  ctx.shadowColor = primaryPal.glow;
  ctx.shadowBlur = 14 * pulse;

  const anchorY = bottomY - Math.max(6, h * 0.08);
  if (isPine) {
    // Tall slender crystalline spire with sharp side spikes
    const spikes: Array<{ bx: number; by: number; len: number; hw: number; ang: number; pal: CrystalColors }> = [
      { bx: cx - w * 0.14, by: anchorY, len: h * 0.54, hw: Math.max(5, w * 0.11), ang: -Math.PI * 0.5 - 0.34, pal: secondaryPal },
      { bx: cx + w * 0.14, by: anchorY, len: h * 0.58, hw: Math.max(5, w * 0.11), ang: -Math.PI * 0.5 + 0.32, pal: secondaryPal },
      { bx: cx - w * 0.09, by: anchorY - h * 0.16, len: h * 0.46, hw: Math.max(4.5, w * 0.09), ang: -Math.PI * 0.5 - 0.24, pal: primaryPal },
      { bx: cx + w * 0.09, by: anchorY - h * 0.2, len: h * 0.44, hw: Math.max(4.5, w * 0.09), ang: -Math.PI * 0.5 + 0.24, pal: primaryPal },
      { bx: cx, by: anchorY, len: h * 0.92, hw: Math.max(7, w * 0.17), ang: -Math.PI * 0.5, pal: primaryPal },
      { bx: cx - w * 0.22, by: bottomY - 3, len: h * 0.26, hw: Math.max(3.5, w * 0.08), ang: -Math.PI * 0.5 - 0.52, pal: secondaryPal },
      { bx: cx + w * 0.22, by: bottomY - 3, len: h * 0.24, hw: Math.max(3.5, w * 0.08), ang: -Math.PI * 0.5 + 0.52, pal: primaryPal },
    ];
    for (const sp of spikes) {
      drawCrystalShard(ctx, sp.bx, sp.by, sp.len, sp.hw, sp.ang, sp.pal, pulse, false);
    }
  } else {
    // Wide dramatic crown of fanning glowing crystal spikes
    const spikes: Array<{ bx: number; by: number; len: number; hw: number; ang: number; pal: CrystalColors }> = [
      { bx: cx - w * 0.16, by: anchorY, len: h * 0.66, hw: Math.max(6, w * 0.11), ang: -Math.PI * 0.5 - 0.46, pal: secondaryPal },
      { bx: cx + w * 0.16, by: anchorY, len: h * 0.68, hw: Math.max(6, w * 0.11), ang: -Math.PI * 0.5 + 0.44, pal: secondaryPal },
      { bx: cx - w * 0.08, by: anchorY, len: h * 0.82, hw: Math.max(7, w * 0.13), ang: -Math.PI * 0.5 - 0.2, pal: primaryPal },
      { bx: cx + w * 0.09, by: anchorY, len: h * 0.78, hw: Math.max(7, w * 0.13), ang: -Math.PI * 0.5 + 0.22, pal: primaryPal },
      { bx: cx, by: anchorY + 2, len: h * 0.92, hw: Math.max(8, w * 0.16), ang: -Math.PI * 0.5 + 0.02, pal: primaryPal },
      { bx: cx - w * 0.22, by: bottomY - 3, len: h * 0.34, hw: Math.max(4.5, w * 0.09), ang: -Math.PI * 0.5 - 0.68, pal: primaryPal },
      { bx: cx + w * 0.22, by: bottomY - 3, len: h * 0.32, hw: Math.max(4.5, w * 0.09), ang: -Math.PI * 0.5 + 0.66, pal: secondaryPal },
    ];
    for (const sp of spikes) {
      drawCrystalShard(ctx, sp.bx, sp.by, sp.len, sp.hw, sp.ang, sp.pal, pulse, false);
    }
  }
  ctx.restore();

  // Animated floating crystal glints around the spikes when animSec > 0
  if (animSec > 0) {
    ctx.fillStyle = primaryPal.core;
    for (let mi = 0; mi < 4; mi++) {
      const phase = animSec * 1.8 + mi * 1.7 + (seed % 11);
      const mx = cx + Math.sin(phase * 0.9 + mi) * w * 0.34;
      const my = y + h * (0.16 + mi * 0.16) + Math.cos(phase * 1.3) * 5;
      const mr = 1.6 + 0.8 * Math.sin(phase * 2.1);
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(phase * 2.1);
      ctx.beginPath();
      ctx.moveTo(mx, my - mr * 1.7);
      ctx.lineTo(mx + mr, my);
      ctx.lineTo(mx, my + mr * 1.7);
      ctx.lineTo(mx - mr, my);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

export interface UndergroundCrumbleDrawOpts {
  elemId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  initialX: number;
  initialY: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  collapseState: 'idle' | 'shaking' | 'falling' | 'broken';
  opacity: number;
  animSec: number;
}

/**
 * Renders Underground crumble tiles:
 * - idle: slate crumble stone with subtle dormant crystal veins
 * - shaking: cracks ignite with glowing crystal energy
 * - falling: transforms into a luminous cluster of falling glowing crystals!
 * - broken: glowing cyan dashed respawn silhouette at initial position
 */
export function drawUndergroundCrumbleTile(
  ctx: CanvasRenderingContext2D,
  opts: UndergroundCrumbleDrawOpts
): void {
  const {
    elemId,
    x,
    y,
    width: w,
    height: h,
    initialX,
    initialY,
    shakeOffsetX,
    shakeOffsetY,
    collapseState,
    opacity,
    animSec,
  } = opts;

  if (collapseState === 'broken') {
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(initialX, initialY, w, h);
    ctx.restore();
    return;
  }

  if (collapseState === 'falling') {
    // Dashed ghost outline back at spawn spot
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(initialX, initialY, w, h);
    ctx.restore();

    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const seed = hashSeed(elemId || 'ucrumble', initialX, initialY);
    const palA = CRYSTAL_PALETTES[seed % CRYSTAL_PALETTES.length];
    const palB = CRYSTAL_PALETTES[(seed + 2) % CRYSTAL_PALETTES.length];
    const fallDrop = Math.max(0, y - initialY);
    const tilt = Math.sin(seed + fallDrop * 0.015) * 0.14;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

    // Bright ambient glow halo around transformed falling crystal cluster
    const glowR = Math.max(w, h) * 0.9;
    const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, glowR);
    rad.addColorStop(0, palA.halo);
    rad.addColorStop(0.55, 'rgba(34, 211, 238, 0.18)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    ctx.shadowColor = palA.glow;
    ctx.shadowBlur = 16;

    // Central crystalline mass replacing the stone block
    const rx = w * 0.44;
    const ry = h * 0.42;
    ctx.fillStyle = palA.dark;
    ctx.beginPath();
    ctx.moveTo(-rx, -ry * 0.25);
    ctx.lineTo(-rx * 0.55, -ry * 0.95);
    ctx.lineTo(rx * 0.2, -ry);
    ctx.lineTo(rx, -ry * 0.2);
    ctx.lineTo(rx * 0.85, ry * 0.75);
    ctx.lineTo(0, ry);
    ctx.lineTo(-rx * 0.8, ry * 0.65);
    ctx.closePath();
    ctx.fill();

    // Lit crystal facets across the transformed block
    ctx.fillStyle = palA.mid;
    ctx.beginPath();
    ctx.moveTo(-rx, -ry * 0.25);
    ctx.lineTo(-rx * 0.55, -ry * 0.95);
    ctx.lineTo(rx * 0.2, -ry);
    ctx.lineTo(0, ry * 0.1);
    ctx.lineTo(-rx * 0.8, ry * 0.65);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palA.light;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.55, -ry * 0.95);
    ctx.lineTo(rx * 0.2, -ry);
    ctx.lineTo(rx * 0.15, -ry * 0.1);
    ctx.lineTo(-rx * 0.35, 0);
    ctx.closePath();
    ctx.fill();

    // Radiating glowing crystal spikes bursting out of the falling block
    const spikeLenV = Math.max(12, h * 0.62);
    const spikeLenH = Math.max(12, Math.min(24, w * 0.36));
    drawCrystalShard(ctx, -w * 0.22, -h * 0.15, spikeLenV, 4.5, -Math.PI * 0.62, palA, 1, false);
    drawCrystalShard(ctx, 0, -h * 0.2, spikeLenV * 1.15, 5.2, -Math.PI * 0.5, palB, 1, false);
    drawCrystalShard(ctx, w * 0.22, -h * 0.14, spikeLenV * 0.95, 4.4, -Math.PI * 0.36, palA, 1, false);
    drawCrystalShard(ctx, -w * 0.26, h * 0.1, spikeLenH, 4, Math.PI * 0.88, palB, 0.95, false);
    drawCrystalShard(ctx, w * 0.26, h * 0.12, spikeLenH, 4, Math.PI * 0.12, palA, 0.95, false);
    drawCrystalShard(ctx, -w * 0.08, h * 0.2, spikeLenV * 0.78, 4.2, Math.PI * 0.55, palA, 0.95, false);
    drawCrystalShard(ctx, w * 0.12, h * 0.18, spikeLenV * 0.72, 3.8, Math.PI * 0.42, palB, 0.95, false);

    ctx.restore();
    return;
  }

  // 'idle' or 'shaking'
  const dx = x + shakeOffsetX;
  const dy = y + shakeOffsetY;
  const isShaking = collapseState === 'shaking';
  const pulse = 0.75 + 0.25 * Math.sin(animSec * (isShaking ? 14 : 3) + x * 0.04);

  ctx.save();
  ctx.fillStyle = isShaking ? '#334155' : '#475569';
  ctx.fillRect(dx, dy, w, h);
  ctx.fillStyle = isShaking ? '#67e8f9' : '#94a3b8';
  ctx.fillRect(dx, dy, w, 5);

  if (isShaking) {
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 12 * pulse;
  }

  // Crystalline crack veins
  ctx.strokeStyle = isShaking ? '#67e8f9' : 'rgba(103, 232, 249, 0.55)';
  ctx.lineWidth = isShaking ? 2.4 : 1.7;
  ctx.beginPath();
  const ccx = dx + w * 0.45;
  const ccy = dy + h * 0.52;
  ctx.moveTo(ccx, dy + 2);
  ctx.lineTo(ccx - 5, ccy - 2);
  ctx.lineTo(ccx + 4, ccy + 4);
  ctx.lineTo(ccx - 2, dy + h - 2);
  ctx.moveTo(ccx - 5, ccy - 2);
  ctx.lineTo(dx + 8, ccy + 3);
  ctx.moveTo(ccx + 4, ccy + 4);
  ctx.lineTo(dx + w - 10, ccy - 3);
  ctx.stroke();

  // Small crystal glint embedded in the crumble tile
  drawCrystalShard(
    ctx,
    dx + w * 0.72,
    dy + h * 0.65,
    isShaking ? 10 : 7,
    isShaking ? 3.2 : 2.3,
    -Math.PI * 0.38,
    CRYSTAL_PALETTES[0],
    isShaking ? 1 : 0.6,
    false
  );

  ctx.shadowBlur = 0;
  ctx.strokeStyle = isShaking ? 'rgba(103, 232, 249, 0.7)' : 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(dx, dy, w, h);
  ctx.restore();
}
