import { LevelElement } from '../types';

export interface CrystalColors {
  glow: string;
  halo: string;
  dark: string;
  mid: string;
  light: string;
  core: string;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hslToRgb(hDeg: number, sPct: number, lPct: number): [number, number, number] {
  const h = ((hDeg % 360) + 360) % 360 / 360;
  const s = Math.max(0, Math.min(1, sPct / 100));
  const l = Math.max(0, Math.min(1, lPct / 100));
  if (s === 0) {
    const v = clampByte(l * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    clampByte(hue2rgb(h + 1 / 3) * 255),
    clampByte(hue2rgb(h) * 255),
    clampByte(hue2rgb(h - 1 / 3) * 255),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function makeCrystalPaletteFromHue(hueDeg: number): CrystalColors {
  const [gr, gg, gb] = hslToRgb(hueDeg, 90, 62);
  const [dr, dg, db] = hslToRgb(hueDeg, 74, 29);
  const [mr, mg, mb] = hslToRgb(hueDeg, 84, 50);
  const [lr, lg, lb] = hslToRgb(hueDeg, 90, 72);
  const [cr, cg, cb] = hslToRgb(hueDeg, 95, 90);
  return {
    glow: rgbToHex(gr, gg, gb),
    halo: `rgba(${gr}, ${gg}, ${gb}, 0.19)`,
    dark: rgbToHex(dr, dg, db),
    mid: rgbToHex(mr, mg, mb),
    light: rgbToHex(lr, lg, lb),
    core: rgbToHex(cr, cg, cb),
  };
}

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

export function getUndergroundCrystalColorsForSeed(seedInput: string, x: number, y: number): CrystalColors {
  const seed = hashSeed(seedInput, x, y);
  return makeCrystalPaletteFromHue((seed % 360));
}

/**
 * Draws a single hexagonal/faceted gently glowing crystal shard originating at (bx, by)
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
    // Subtle outer glow sheath around crystal
    ctx.save();
    ctx.globalAlpha *= Math.min(0.24, glowAlpha * 0.22);
    ctx.fillStyle = pal.glow;
    const gPad = Math.max(1.5, halfW * 0.4);
    ctx.beginPath();
    ctx.moveTo(bx - px * (halfW + gPad), by - py * (halfW + gPad));
    ctx.lineTo(slX - px * gPad, slY - py * gPad);
    ctx.lineTo(tipX + cos * gPad, tipY + sin * gPad);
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

  // Subtle crystalline core ridge
  ctx.strokeStyle = pal.core;
  ctx.lineWidth = Math.max(0.9, Math.min(1.8, halfW * 0.28));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + cos * (len * 0.24), by + sin * (len * 0.24));
  ctx.lineTo(bx + cos * (len * 0.85), by + sin * (len * 0.85));
  ctx.stroke();
}

/**
 * Draws sparse, randomly-colored crystals with a subtle glow inside Underground
 * `ground` and `grass` blocks (~10x fewer than dense crystal coverage).
 */
export function drawUndergroundTerrainCrystals(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  animSec: number,
  simplifyDetail: boolean
): void {
  const { x, y, width: w, height: h, type } = elem;
  if (w < 16 || h < 16) return;

  const isGrass = type === 'grass';
  const rng = { s: hashSeed(elem.id || 'terrain', x, y) };
  const bodyTop = isGrass ? y + 14 : y + 4;
  const bodyH = y + h - bodyTop;

  // 1. Sparse embedded crystals inside dirt / rock body
  if (bodyH >= 16) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 1, bodyTop, Math.max(1, w - 2), Math.max(1, bodyH - 1));
    ctx.clip();

    const cols = Math.max(1, Math.floor(w / 105));
    const rows = Math.max(1, Math.floor(bodyH / 88));
    const cellW = w / cols;
    const cellH = bodyH / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const roll = nextRand(rng);
        const spawnChance = cols * rows === 1 ? 0.28 : 0.42;
        if (roll >= spawnChance) continue;

        const cx = x + cellW * (c + 0.22 + nextRand(rng) * 0.56);
        const cy = bodyTop + cellH * (r + 0.24 + nextRand(rng) * 0.52);
        const hue = nextRand(rng) * 360;
        const pal = makeCrystalPaletteFromHue(hue);
        const pulse = 0.72 + 0.2 * Math.sin(animSec * 2.2 + cx * 0.03 + cy * 0.02);

        const sizeRand = 0.85 + nextRand(rng) * 0.8;
        const baseScale = Math.min(1.2, Math.max(0.65, Math.min(cellW, cellH) / 52)) * sizeRand;
        const glowR = (simplifyDetail ? 10 : 15) * baseScale;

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

        // Small mineral pocket
        ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 2, 6 * baseScale, 3.5 * baseScale, 0, 0, Math.PI * 2);
        ctx.fill();

        const shardCount = nextRand(rng) < 0.35 ? 2 : 1;
        const baseAngle = -Math.PI * 0.5 + (nextRand(rng) - 0.5) * 0.85;
        for (let si = 0; si < shardCount; si++) {
          const spread = shardCount === 1 ? 0 : (si - 0.5) * 0.48;
          const len = (10.5 + nextRand(rng) * 7.5) * baseScale;
          const halfW = (2.7 + nextRand(rng) * 1.4) * baseScale;
          drawCrystalShard(
            ctx,
            cx + spread * 3.5,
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

  // 2. Sparse crystals peeking along the Grass strip
  if (isGrass) {
    const tuftCount = Math.max(1, Math.floor(w / 95));
    const step = w / tuftCount;
    for (let i = 0; i < tuftCount; i++) {
      const roll = nextRand(rng);
      const grassChance = tuftCount === 1 ? 0.28 : 0.40;
      if (roll >= grassChance) continue;

      const gx = x + step * (i + 0.2 + nextRand(rng) * 0.6);
      const pal = makeCrystalPaletteFromHue(nextRand(rng) * 360);
      const pulse = 0.72 + 0.2 * Math.sin(animSec * 2.6 + gx * 0.05);
      const grassSize = 0.85 + nextRand(rng) * 0.8;

      if (!simplifyDetail) {
        const glowR = 13 * grassSize;
        const rad = ctx.createRadialGradient(gx, y + 4, 1, gx, y + 4, glowR);
        rad.addColorStop(0, pal.halo);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(gx, y + 4, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const mainH = (9 + nextRand(rng) * 7) * grassSize;
      const halfW = (2.7 + nextRand(rng) * 1.2) * grassSize;
      const lean = (nextRand(rng) - 0.5) * 0.35;
      drawCrystalShard(ctx, gx, y + 8, mainH, halfW, -Math.PI * 0.5 + lean, pal, pulse, simplifyDetail);
    }
  }
}

/**
 * Draws Underground theme trees as randomly-colored glowing crystal spike formations.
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
  const rng = { s: hashSeed(elem.id || 'ctree', x, y) };
  const primaryHue = nextRand(rng) * 360;
  const hueOffset = 35 + nextRand(rng) * 140;
  const primaryPal = makeCrystalPaletteFromHue(primaryHue);
  const secondaryPal = makeCrystalPaletteFromHue(primaryHue + hueOffset);
  const pulse = 0.78 + 0.16 * Math.sin(animSec * 2.2 + x * 0.03);

  ctx.save();

  // Soft subtle cavern glow behind crystal spikes
  const glowCenterY = y + h * 0.52;
  const glowRadius = Math.max(w, h) * 0.56;
  const aura = ctx.createRadialGradient(cx, glowCenterY, 3, cx, glowCenterY, glowRadius);
  aura.addColorStop(0, primaryPal.halo);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = pulse;
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, glowCenterY, glowRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Jagged dark mineral rock base anchoring the crystal spikes
  const baseW = Math.min(w * 0.74, Math.max(24, w * 0.58));
  const baseTopY = bottomY - Math.max(10, h * 0.14);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(cx - baseW * 0.54, bottomY);
  ctx.lineTo(cx - baseW * 0.38, baseTopY + 3);
  ctx.lineTo(cx - baseW * 0.12, baseTopY - 3);
  ctx.lineTo(cx + baseW * 0.18, baseTopY - 1);
  ctx.lineTo(cx + baseW * 0.42, baseTopY + 4);
  ctx.lineTo(cx + baseW * 0.54, bottomY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(cx - baseW * 0.38, baseTopY + 3);
  ctx.lineTo(cx - baseW * 0.12, baseTopY - 3);
  ctx.lineTo(cx + baseW * 0.04, bottomY);
  ctx.lineTo(cx - baseW * 0.46, bottomY);
  ctx.closePath();
  ctx.fill();

  // Gentle glow shadow around crystal spikes
  ctx.save();
  ctx.shadowColor = primaryPal.glow;
  ctx.shadowBlur = 7 * pulse;

  const anchorY = bottomY - Math.max(6, h * 0.08);
  if (isPine) {
    const spikes: Array<{ bx: number; by: number; len: number; hw: number; ang: number; pal: CrystalColors }> = [
      { bx: cx - w * 0.13, by: anchorY, len: h * 0.54, hw: Math.max(5, w * 0.11), ang: -Math.PI * 0.5 - 0.32, pal: secondaryPal },
      { bx: cx + w * 0.13, by: anchorY, len: h * 0.58, hw: Math.max(5, w * 0.11), ang: -Math.PI * 0.5 + 0.3, pal: secondaryPal },
      { bx: cx - w * 0.08, by: anchorY - h * 0.14, len: h * 0.44, hw: Math.max(4.5, w * 0.09), ang: -Math.PI * 0.5 - 0.2, pal: primaryPal },
      { bx: cx, by: anchorY, len: h * 0.9, hw: Math.max(7, w * 0.16), ang: -Math.PI * 0.5, pal: primaryPal },
    ];
    for (const sp of spikes) {
      drawCrystalShard(ctx, sp.bx, sp.by, sp.len, sp.hw, sp.ang, sp.pal, pulse * 0.75, false);
    }
  } else {
    const spikes: Array<{ bx: number; by: number; len: number; hw: number; ang: number; pal: CrystalColors }> = [
      { bx: cx - w * 0.16, by: anchorY, len: h * 0.64, hw: Math.max(6, w * 0.11), ang: -Math.PI * 0.5 - 0.44, pal: secondaryPal },
      { bx: cx + w * 0.16, by: anchorY, len: h * 0.66, hw: Math.max(6, w * 0.11), ang: -Math.PI * 0.5 + 0.42, pal: secondaryPal },
      { bx: cx - w * 0.07, by: anchorY, len: h * 0.8, hw: Math.max(6.5, w * 0.12), ang: -Math.PI * 0.5 - 0.18, pal: primaryPal },
      { bx: cx + w * 0.08, by: anchorY, len: h * 0.76, hw: Math.max(6.5, w * 0.12), ang: -Math.PI * 0.5 + 0.2, pal: primaryPal },
      { bx: cx, by: anchorY + 2, len: h * 0.9, hw: Math.max(8, w * 0.15), ang: -Math.PI * 0.5 + 0.02, pal: primaryPal },
    ];
    for (const sp of spikes) {
      drawCrystalShard(ctx, sp.bx, sp.by, sp.len, sp.hw, sp.ang, sp.pal, pulse * 0.75, false);
    }
  }
  ctx.restore();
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
 * - idle: slate crumble stone with subtle dormant crystal crack vein
 * - shaking: cracks ignite with subtle crystal color glow
 * - falling: transforms into a randomly-colored gently glowing crystal formation!
 * - broken: subtle dashed respawn silhouette at initial position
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

  const rng = { s: hashSeed(elemId || 'ucrumble', initialX, initialY) };
  const hueA = nextRand(rng) * 360;
  const hueB = hueA + 45 + nextRand(rng) * 140;
  const palA = makeCrystalPaletteFromHue(hueA);
  const palB = makeCrystalPaletteFromHue(hueB);

  if (collapseState === 'broken') {
    ctx.save();
    ctx.strokeStyle = palA.halo;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(initialX, initialY, w, h);
    ctx.restore();
    return;
  }

  if (collapseState === 'falling') {
    ctx.save();
    ctx.strokeStyle = palA.halo;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(initialX, initialY, w, h);
    ctx.restore();

    const cx = x + w * 0.5;
    const cy = y + h * 0.5;
    const fallDrop = Math.max(0, y - initialY);
    const tilt = Math.sin(hueA + fallDrop * 0.015) * 0.14;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

    // Subtle soft glow halo around transformed falling crystal cluster
    const glowR = Math.max(w, h) * 0.68;
    const rad = ctx.createRadialGradient(cx, cy, 3, cx, cy, glowR);
    rad.addColorStop(0, palA.halo);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    ctx.shadowColor = palA.glow;
    ctx.shadowBlur = 8;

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

    // Crystal spikes bursting out of the falling block
    const spikeLenV = Math.max(11, h * 0.56);
    const spikeLenH = Math.max(10, Math.min(20, w * 0.32));
    drawCrystalShard(ctx, -w * 0.18, -h * 0.15, spikeLenV * 0.9, 4.2, -Math.PI * 0.6, palA, 0.7, false);
    drawCrystalShard(ctx, 0, -h * 0.18, spikeLenV * 1.1, 4.8, -Math.PI * 0.5, palB, 0.7, false);
    drawCrystalShard(ctx, w * 0.2, -h * 0.14, spikeLenV * 0.88, 4, -Math.PI * 0.36, palA, 0.7, false);
    drawCrystalShard(ctx, -w * 0.24, h * 0.1, spikeLenH, 3.6, Math.PI * 0.88, palB, 0.65, false);
    drawCrystalShard(ctx, w * 0.24, h * 0.12, spikeLenH, 3.6, Math.PI * 0.12, palA, 0.65, false);

    ctx.restore();
    return;
  }

  // 'idle' or 'shaking'
  const dx = x + shakeOffsetX;
  const dy = y + shakeOffsetY;
  const isShaking = collapseState === 'shaking';
  const pulse = 0.72 + 0.22 * Math.sin(animSec * (isShaking ? 14 : 2.5) + x * 0.04);

  ctx.save();
  ctx.fillStyle = isShaking ? '#334155' : '#475569';
  ctx.fillRect(dx, dy, w, h);
  ctx.fillStyle = isShaking ? palA.light : '#94a3b8';
  ctx.fillRect(dx, dy, w, 5);

  if (isShaking) {
    ctx.shadowColor = palA.glow;
    ctx.shadowBlur = 7 * pulse;
  }

  ctx.strokeStyle = isShaking ? palA.light : palA.halo;
  ctx.lineWidth = isShaking ? 2.1 : 1.5;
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

  ctx.shadowBlur = 0;
  ctx.strokeStyle = isShaking ? palA.light : 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(dx, dy, w, h);
  ctx.restore();
}
