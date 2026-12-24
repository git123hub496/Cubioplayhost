import { LevelElement } from '../types';
import { ResolvedThemePalette, lerpColor } from './themeRenderer';
import { getOrBakePaperStamp } from './paperStyleRenderer';
import { drawUndergroundCrystalTree } from './undergroundCrystalRenderer';

export const ADAPTIVE_PROP_TYPES = new Set([
  'tree',
  'pinetree',
  'bush',
  'flower',
  'rock',
  'lantern',
  'fence',
  'signpost',
]);

export function isAdaptivePropType(type: string): boolean {
  return ADAPTIVE_PROP_TYPES.has(type);
}

/**
 * Draws decorative pass-through props that automatically adapt their foliage,
 * wood, moss, and glow colors to the resolved theme palette (and multi-theme fades).
 */
export function drawAdaptiveProp(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  pal: ResolvedThemePalette,
  animSec: number = 0
): boolean {
  const { x, y, width: w, height: h, type } = elem;
  if (!ADAPTIVE_PROP_TYPES.has(type)) return false;

  const isPaper = pal.name === 'Paper';
  if (isPaper && type !== 'flower' && type !== 'lantern') {
    const pad = 6;
    const stamp = getOrBakePaperStamp(
      `paperprop:${type}:${elem.id}:${Math.round(w)}x${Math.round(h)}`,
      w,
      h,
      pad,
      (octx) => {
        drawAdaptivePropRaw(octx, { ...elem, x: 0, y: 0 }, pal, 0, true);
      }
    );
    if (stamp) {
      ctx.drawImage(stamp, x - pad, y - pad);
      return true;
    }
  }
  return drawAdaptivePropRaw(ctx, elem, pal, animSec, isPaper);
}

function drawAdaptivePropRaw(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  pal: ResolvedThemePalette,
  animSec: number,
  isPaper: boolean
): boolean {
  const { x, y, width: w, height: h, type } = elem;
  const isMoonLight = pal.name === 'Moon Light Hills';

  const foliageBase = isPaper ? '#e5e7eb' : (pal.grassTopColor || '#22c55e');
  const foliageLight = isPaper ? '#ffffff' : (pal.grassHighlight || '#4ade80');
  const foliageDark = isPaper ? '#9ca3af' : lerpColor(foliageBase, '#090d16', 0.34);
  const woodDark = isPaper ? '#1f2937' : lerpColor(pal.platformColor || '#78350f', '#1c1209', 0.25);
  const woodMid = isPaper ? '#9ca3af' : (pal.platformColor || '#92400e');
  const woodLight = isPaper ? '#e5e7eb' : (pal.platformHighlight || '#d97706');
  const accent = isPaper ? '#334155' : (pal.accentColor || '#facc15');

  ctx.save();

  if (!isPaper && pal.name === 'Underground' && (type === 'tree' || type === 'pinetree')) {
    drawUndergroundCrystalTree(ctx, elem, animSec, type === 'pinetree');
    ctx.restore();
    return true;
  }

  if (type === 'tree') {
    const trunkW = Math.max(10, w * 0.22);
    const trunkX = x + (w - trunkW) / 2;
    const trunkTop = y + h * 0.44;
    const trunkH = y + h - trunkTop;

    // Trunk & flared base roots
    ctx.fillStyle = woodDark;
    ctx.beginPath();
    ctx.moveTo(trunkX + trunkW * 0.12, trunkTop);
    ctx.lineTo(trunkX + trunkW * 0.88, trunkTop);
    ctx.lineTo(trunkX + trunkW * 1.18, y + h);
    ctx.lineTo(trunkX - trunkW * 0.18, y + h);
    ctx.closePath();
    ctx.fill();

    // Subtle bark highlight
    ctx.fillStyle = lerpColor(woodMid, '#ffffff', 0.12);
    ctx.fillRect(trunkX + trunkW * 0.28, trunkTop + 4, Math.max(2, trunkW * 0.22), Math.max(4, trunkH - 8));

    // Branch forks into canopy
    ctx.strokeStyle = woodDark;
    ctx.lineWidth = Math.max(3, trunkW * 0.32);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, trunkTop + h * 0.12);
    ctx.lineTo(x + w * 0.28, trunkTop - h * 0.04);
    ctx.moveTo(x + w * 0.5, trunkTop + h * 0.08);
    ctx.lineTo(x + w * 0.72, trunkTop - h * 0.06);
    ctx.stroke();

    // Canopy shadow layer
    const cx = x + w * 0.5;
    const cy = y + h * 0.36;
    ctx.fillStyle = foliageDark;
    const shadowBlobs: Array<[number, number, number, number]> = [
      [cx - w * 0.24, cy + h * 0.08, w * 0.24, h * 0.19],
      [cx + w * 0.24, cy + h * 0.08, w * 0.24, h * 0.19],
      [cx, cy + h * 0.12, w * 0.3, h * 0.18],
    ];
    for (const [bx, by, rx, ry] of shadowBlobs) {
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main foliage clusters (adapts to grassTopColor)
    ctx.fillStyle = foliageBase;
    const mainBlobs: Array<[number, number, number, number]> = [
      [cx - w * 0.22, cy + h * 0.02, w * 0.24, h * 0.2],
      [cx + w * 0.22, cy + h * 0.02, w * 0.24, h * 0.2],
      [cx, cy - h * 0.14, w * 0.27, h * 0.21],
      [cx, cy + h * 0.04, w * 0.32, h * 0.2],
    ];
    for (const [bx, by, rx, ry] of mainBlobs) {
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sunlit crown highlights (adapts to grassHighlight)
    ctx.fillStyle = foliageLight;
    const lightBlobs: Array<[number, number, number, number]> = [
      [cx - w * 0.12, cy - h * 0.16, w * 0.16, h * 0.12],
      [cx + w * 0.14, cy - h * 0.08, w * 0.15, h * 0.11],
      [cx - w * 0.22, cy - h * 0.03, w * 0.12, h * 0.09],
    ];
    for (const [bx, by, rx, ry] of lightBlobs) {
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle crisp outline on canopy (bold black in Moon Light Hills)
    if (isMoonLight) {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(trunkX + trunkW * 0.12, trunkTop);
      ctx.lineTo(trunkX + trunkW * 0.88, trunkTop);
      ctx.lineTo(trunkX + trunkW * 1.18, y + h);
      ctx.lineTo(trunkX - trunkW * 0.18, y + h);
      ctx.closePath();
      ctx.stroke();
      for (const [bx, by, rx, ry] of mainBlobs) {
        ctx.beginPath();
        ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy - h * 0.14, w * 0.27, h * 0.21, 0, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }

    ctx.restore();
    return true;
  }

  if (type === 'pinetree') {
    const cx = x + w * 0.5;
    const trunkW = Math.max(8, w * 0.2);
    const trunkTop = y + h * 0.72;

    // Trunk
    ctx.fillStyle = woodDark;
    ctx.fillRect(cx - trunkW / 2, trunkTop, trunkW, y + h - trunkTop);

    // 3 overlapping pine tiers
    const tiers = [
      { topY: y + h * 0.38, botY: y + h * 0.8, halfW: w * 0.48 },
      { topY: y + h * 0.19, botY: y + h * 0.58, halfW: w * 0.39 },
      { topY: y + h * 0.02, botY: y + h * 0.36, halfW: w * 0.28 },
    ];

    for (const t of tiers) {
      // Base tier fill
      ctx.fillStyle = foliageBase;
      ctx.beginPath();
      ctx.moveTo(cx, t.topY);
      ctx.lineTo(cx + t.halfW, t.botY);
      ctx.lineTo(cx + t.halfW * 0.35, t.botY - 3);
      ctx.lineTo(cx, t.botY);
      ctx.lineTo(cx - t.halfW * 0.35, t.botY - 3);
      ctx.lineTo(cx - t.halfW, t.botY);
      ctx.closePath();
      ctx.fill();

      // Shaded right half for 3D depth
      ctx.fillStyle = foliageDark;
      ctx.beginPath();
      ctx.moveTo(cx, t.topY);
      ctx.lineTo(cx + t.halfW, t.botY);
      ctx.lineTo(cx, t.botY);
      ctx.closePath();
      ctx.fill();

      // Highlight ridge on left edge (adapts to grassHighlight / snow in Christmas)
      ctx.fillStyle = foliageLight;
      ctx.beginPath();
      ctx.moveTo(cx, t.topY);
      ctx.lineTo(cx - t.halfW * 0.52, t.topY + (t.botY - t.topY) * 0.54);
      ctx.lineTo(cx - t.halfW * 0.16, t.topY + (t.botY - t.topY) * 0.42);
      ctx.closePath();
      ctx.fill();

      if (isMoonLight) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(cx, t.topY);
        ctx.lineTo(cx + t.halfW, t.botY);
        ctx.lineTo(cx + t.halfW * 0.35, t.botY - 3);
        ctx.lineTo(cx, t.botY);
        ctx.lineTo(cx - t.halfW * 0.35, t.botY - 3);
        ctx.lineTo(cx - t.halfW, t.botY);
        ctx.closePath();
        ctx.stroke();
      }
    }

    if (isMoonLight) {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.1;
      ctx.strokeRect(cx - trunkW / 2, trunkTop, trunkW, y + h - trunkTop);
    }

    ctx.restore();
    return true;
  }

  if (type === 'bush') {
    const bottomY = y + h;
    // Shadow base
    ctx.fillStyle = foliageDark;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, bottomY - h * 0.32, w * 0.46, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Main bush lobes
    ctx.fillStyle = foliageBase;
    const blobs: Array<[number, number, number, number]> = [
      [x + w * 0.24, bottomY - h * 0.34, w * 0.22, h * 0.32],
      [x + w * 0.76, bottomY - h * 0.34, w * 0.22, h * 0.32],
      [x + w * 0.5, bottomY - h * 0.48, w * 0.28, h * 0.44],
    ];
    for (const [bx, by, rx, ry] of blobs) {
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      if (isMoonLight) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.1;
        ctx.stroke();
      }
    }

    // Highlight tufts
    ctx.fillStyle = foliageLight;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.46, bottomY - h * 0.62, w * 0.17, h * 0.22, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.24, bottomY - h * 0.44, w * 0.11, h * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Small berries / blossoms using theme accent
    ctx.fillStyle = accent;
    const spots: Array<[number, number]> = [
      [x + w * 0.32, bottomY - h * 0.42],
      [x + w * 0.58, bottomY - h * 0.56],
      [x + w * 0.7, bottomY - h * 0.36],
    ];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(2, w * 0.036), 0, Math.PI * 2);
      ctx.fill();
      if (isMoonLight) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    ctx.restore();
    return true;
  }

  if (type === 'flower') {
    const bottomY = y + h;
    const sway = Math.sin(animSec * 2.4 + x * 0.05) * 1.8;

    // Grass blade tuft base
    ctx.fillStyle = foliageBase;
    const bladeCount = 5;
    for (let i = 0; i < bladeCount; i++) {
      const bx = x + w * (0.16 + i * 0.17);
      const tipH = h * (0.35 + (i % 2) * 0.15);
      ctx.beginPath();
      ctx.moveTo(bx - 3, bottomY);
      ctx.quadraticCurveTo(bx + sway * 0.4, bottomY - tipH * 0.6, bx + sway * 0.6, bottomY - tipH);
      ctx.quadraticCurveTo(bx + 3, bottomY - tipH * 0.5, bx + 3, bottomY);
      ctx.closePath();
      ctx.fill();
      if (isMoonLight) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Two blossoms
    const flowers = [
      { fx: x + w * 0.34 + sway * 0.8, fy: y + h * 0.34, r: Math.min(w, h) * 0.16, petalCol: accent },
      { fx: x + w * 0.68 + sway, fy: y + h * 0.24, r: Math.min(w, h) * 0.19, petalCol: lerpColor(accent, '#ffffff', 0.25) },
    ];
    for (const fl of flowers) {
      // Stem
      ctx.strokeStyle = foliageLight;
      ctx.lineWidth = Math.max(1.8, w * 0.06);
      ctx.beginPath();
      ctx.moveTo(fl.fx - sway * 0.7, bottomY);
      ctx.quadraticCurveTo(fl.fx - sway * 0.2, (bottomY + fl.fy) * 0.5, fl.fx, fl.fy);
      ctx.stroke();

      // Petals
      ctx.fillStyle = fl.petalCol;
      for (let p = 0; p < 5; p++) {
        const ang = (Math.PI * 2 * p) / 5 + animSec * 0.15;
        ctx.beginPath();
        ctx.arc(fl.fx + Math.cos(ang) * fl.r * 0.72, fl.fy + Math.sin(ang) * fl.r * 0.72, fl.r * 0.56, 0, Math.PI * 2);
        ctx.fill();
        if (isMoonLight) {
          ctx.strokeStyle = '#090d16';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      // Center
      ctx.fillStyle = isPaper ? '#1f2937' : '#fef08a';
      ctx.beginPath();
      ctx.arc(fl.fx, fl.fy, fl.r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      if (isMoonLight) {
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    ctx.restore();
    return true;
  }

  if (type === 'rock') {
    const bottomY = y + h;
    // Main faceted boulder
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.04, bottomY);
    ctx.lineTo(x + w * 0.14, y + h * 0.36);
    ctx.lineTo(x + w * 0.42, y + h * 0.14);
    ctx.lineTo(x + w * 0.76, y + h * 0.22);
    ctx.lineTo(x + w * 0.96, y + h * 0.62);
    ctx.lineTo(x + w * 0.92, bottomY);
    ctx.closePath();
    ctx.fill();

    // Lighter stone facet
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, y + h * 0.36);
    ctx.lineTo(x + w * 0.42, y + h * 0.14);
    ctx.lineTo(x + w * 0.64, y + h * 0.48);
    ctx.lineTo(x + w * 0.38, y + h * 0.78);
    ctx.lineTo(x + w * 0.08, y + h * 0.78);
    ctx.closePath();
    ctx.fill();

    // Adaptive grass/moss cap on top
    ctx.fillStyle = foliageBase;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, y + h * 0.36);
    ctx.lineTo(x + w * 0.42, y + h * 0.14);
    ctx.lineTo(x + w * 0.76, y + h * 0.22);
    ctx.quadraticCurveTo(x + w * 0.64, y + h * 0.42, x + w * 0.52, y + h * 0.34);
    ctx.quadraticCurveTo(x + w * 0.34, y + h * 0.46, x + w * 0.14, y + h * 0.36);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = foliageLight;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.45, y + h * 0.21, w * 0.16, h * 0.07, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isMoonLight ? '#090d16' : 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = isMoonLight ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.04, bottomY);
    ctx.lineTo(x + w * 0.14, y + h * 0.36);
    ctx.lineTo(x + w * 0.42, y + h * 0.14);
    ctx.lineTo(x + w * 0.76, y + h * 0.22);
    ctx.lineTo(x + w * 0.96, y + h * 0.62);
    ctx.lineTo(x + w * 0.92, bottomY);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
    return true;
  }

  if (type === 'lantern') {
    const cx = x + w * 0.5;
    const postX = x + w * 0.34;
    const headX = x + w * 0.66;
    const headY = y + h * 0.24;
    const glowPulse = 0.22 + Math.sin(animSec * 4.2 + x * 0.04) * 0.07;

    // Warm/theme radial aura around lamp
    const glowR = Math.max(w * 0.9, 26);
    const rad = ctx.createRadialGradient(headX, headY + 4, 2, headX, headY + 4, glowR);
    rad.addColorStop(0, isPaper ? 'rgba(226, 232, 240, 0.7)' : lerpColor(accent, '#fef08a', 0.55));
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = glowPulse * 2.1;
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(headX, headY + 4, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Iron base & pole
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(postX - 6, y + h - 7, 12, 7);
    ctx.fillRect(postX - 2.2, y + h * 0.1, 4.4, h * 0.9 - 6);

    // Curved arm
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(postX, y + h * 0.14);
    ctx.quadraticCurveTo(cx + 4, y + h * 0.04, headX, headY - 6);
    ctx.stroke();

    // Lamp housing
    const lampW = Math.max(10, w * 0.38);
    const lampH = Math.max(14, h * 0.22);
    ctx.fillStyle = isPaper ? '#e2e8f0' : lerpColor(accent, '#fef9c3', 0.45);
    ctx.beginPath();
    ctx.roundRect(headX - lampW / 2, headY - 2, lampW, lampH, 3);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Inner bright core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(headX, headY + lampH * 0.45, lampW * 0.22, lampH * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lantern cap
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(headX - lampW * 0.65, headY - 1);
    ctx.lineTo(headX, headY - 8);
    ctx.lineTo(headX + lampW * 0.65, headY - 1);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    return true;
  }

  if (type === 'fence') {
    const picketCount = Math.max(3, Math.round(w / 18));
    const spacing = w / picketCount;
    const picketW = Math.max(6, Math.min(12, spacing * 0.52));

    // Horizontal rails
    ctx.fillStyle = woodDark;
    ctx.fillRect(x, y + h * 0.32, w, Math.max(4, h * 0.14));
    ctx.fillRect(x, y + h * 0.68, w, Math.max(4, h * 0.14));

    // Vertical pointed pickets
    for (let i = 0; i < picketCount; i++) {
      const px = x + spacing * (i + 0.5) - picketW / 2;
      ctx.fillStyle = woodMid;
      ctx.beginPath();
      ctx.moveTo(px, y + h);
      ctx.lineTo(px, y + h * 0.2);
      ctx.lineTo(px + picketW * 0.5, y);
      ctx.lineTo(px + picketW, y + h * 0.2);
      ctx.lineTo(px + picketW, y + h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = woodLight;
      ctx.fillRect(px + 1, y + h * 0.22, Math.max(1.5, picketW * 0.28), h * 0.74);

      ctx.strokeStyle = isMoonLight ? '#090d16' : 'rgba(0,0,0,0.3)';
      ctx.lineWidth = isMoonLight ? 2.0 : 1;
      ctx.stroke();
    }

    ctx.restore();
    return true;
  }

  if (type === 'signpost') {
    const cx = x + w * 0.5;
    const postW = Math.max(6, w * 0.18);

    // Post
    ctx.fillStyle = woodDark;
    ctx.fillRect(cx - postW / 2, y + h * 0.18, postW, h * 0.82);
    if (isMoonLight) {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - postW / 2, y + h * 0.18, postW, h * 0.82);
    }

    // Board
    const boardH = Math.max(16, h * 0.44);
    const boardY = y + h * 0.08;
    ctx.fillStyle = woodMid;
    ctx.beginPath();
    ctx.roundRect(x + 2, boardY, w - 4, boardH, 4);
    ctx.fill();

    ctx.fillStyle = woodLight;
    ctx.fillRect(x + 4, boardY + 2, w - 8, 3);

    ctx.strokeStyle = isMoonLight ? '#090d16' : woodDark;
    ctx.lineWidth = isMoonLight ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.roundRect(x + 2, boardY, w - 4, boardH, 4);
    ctx.stroke();

    // Painted directional / carved lines on sign face
    ctx.fillStyle = lerpColor(woodDark, '#ffffff', 0.72);
    ctx.fillRect(x + w * 0.18, boardY + boardH * 0.34, w * 0.64, 2.5);
    ctx.fillRect(x + w * 0.24, boardY + boardH * 0.62, w * 0.48, 2.5);

    ctx.restore();
    return true;
  }

  ctx.restore();
  return false;
}
