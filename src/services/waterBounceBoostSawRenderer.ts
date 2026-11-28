function parseHexRgb(hex?: string): { r: number; g: number; b: number } | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? { r, g, b } : null;
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) ? { r, g, b } : null;
  }
  return null;
}

function rgbaOf(rgb: { r: number; g: number; b: number }, alpha: number): string {
  return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${alpha})`;
}

function mixRgb(
  a: { r: number; g: number; b: number },
  b: { r: number; g: number; b: number },
  t: number
): { r: number; g: number; b: number } {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

export function getLavaPalette(customColor?: string) {
  const rgb = parseHexRgb(customColor);
  if (!rgb) {
    return {
      top: '#f97316',
      mid: '#ea580c',
      bottom: '#991b1b',
      surface: '#fef08a',
    };
  }
  const white = { r: 255, g: 255, b: 255 };
  const dark = { r: 24, g: 12, b: 12 };
  const top = mixRgb(rgb, white, 0.12);
  const bottom = mixRgb(rgb, dark, 0.55);
  const surface = mixRgb(rgb, white, 0.65);
  const toHex = (c: { r: number; g: number; b: number }) =>
    `#${[c.r, c.g, c.b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')}`;
  return {
    top: toHex(top),
    mid: toHex(rgb),
    bottom: toHex(bottom),
    surface: toHex(surface),
  };
}

export function drawWaterZone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  animSec: number,
  customColor?: string
) {
  ctx.save();

  const baseRgb = parseHexRgb(customColor) || { r: 14, g: 165, b: 233 };
  const whiteRgb = { r: 255, g: 255, b: 255 };
  const deepRgb = { r: 3, g: 45, b: 85 };
  const lightRgb = mixRgb(baseRgb, whiteRgb, 0.35);
  const crestRgb = mixRgb(baseRgb, whiteRgb, 0.8);
  const bottomRgb = mixRgb(baseRgb, deepRgb, 0.45);

  // Translucent glass liquid gradient
  const grad = ctx.createLinearGradient(x, y, x, y + height);
  grad.addColorStop(0, rgbaOf(lightRgb, 0.34));
  grad.addColorStop(0.5, rgbaOf(baseRgb, 0.44));
  grad.addColorStop(1, rgbaOf(bottomRgb, 0.58));

  const waveAmp = Math.min(4.5, Math.max(2, height * 0.05));
  const waveStep = Math.max(8, Math.min(18, width / 6));

  ctx.beginPath();
  ctx.moveTo(x, y + height);
  ctx.lineTo(x, y + waveAmp);
  for (let wx = 0; wx <= width; wx += waveStep) {
    const wy = y + waveAmp + Math.sin(wx * 0.055 + animSec * 3.2) * (waveAmp * 0.7);
    ctx.lineTo(x + wx, wy);
  }
  ctx.lineTo(x + width, y + waveAmp + Math.sin(width * 0.055 + animSec * 3.2) * (waveAmp * 0.7));
  ctx.lineTo(x + width, y + height);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle caustic vertical shimmer beams clipped inside water bounds
  ctx.save();
  ctx.clip();
  ctx.fillStyle = rgbaOf(crestRgb, 0.16);
  const beamSpacing = 38;
  const shift = ((animSec * 14) % beamSpacing) - beamSpacing;
  for (let bx = x + shift; bx < x + width + beamSpacing; bx += beamSpacing) {
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx + 12, y);
    ctx.lineTo(bx + 4, y + height);
    ctx.lineTo(bx - 8, y + height);
    ctx.closePath();
    ctx.fill();
  }

  // Rising deterministic micro-bubbles inside the water volume
  ctx.fillStyle = rgbaOf(crestRgb, 0.48);
  const bubbleCount = Math.max(3, Math.min(14, Math.floor((width * height) / 1600)));
  for (let i = 0; i < bubbleCount; i++) {
    const seedX = ((i * 53 + 17) % 100) / 100;
    const speed = 14 + (i % 4) * 5;
    const progress = ((animSec * speed + i * 19) % Math.max(24, height - 10)) / Math.max(24, height - 10);
    const bx = x + 10 + seedX * Math.max(10, width - 20) + Math.sin(animSec * 2 + i) * 3;
    const by = y + height - 6 - progress * Math.max(16, height - 14);
    const br = 1.6 + (i % 3) * 0.85;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Frosted surface crest line
  ctx.strokeStyle = rgbaOf(crestRgb, 0.92);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let wx = 0; wx <= width; wx += waveStep) {
    const wy = y + waveAmp + Math.sin(wx * 0.055 + animSec * 3.2) * (waveAmp * 0.7);
    if (wx === 0) ctx.moveTo(x, wy);
    else ctx.lineTo(x + wx, wy);
  }
  ctx.lineTo(x + width, y + waveAmp + Math.sin(width * 0.055 + animSec * 3.2) * (waveAmp * 0.7));
  ctx.stroke();

  // Outer translucent border
  ctx.strokeStyle = rgbaOf(lightRgb, 0.48);
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + waveAmp, Math.max(1, width - 1), Math.max(1, height - waveAmp));

  ctx.restore();
}

export function drawBounceWall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  animSec: number,
  hitFlash = 0
) {
  ctx.save();

  const pulse = 0.55 + Math.sin(animSec * 4.5) * 0.2 + hitFlash * 0.45;
  ctx.shadowColor = `rgba(244, 63, 94, ${Math.min(0.95, 0.35 + hitFlash * 0.6)})`;
  ctx.shadowBlur = 8 + hitFlash * 10;

  // Metallic dark rose pillar core
  const bodyGrad = ctx.createLinearGradient(x, y, x + width, y);
  bodyGrad.addColorStop(0, '#be185d');
  bodyGrad.addColorStop(0.22, '#500724');
  bodyGrad.addColorStop(0.78, '#500724');
  bodyGrad.addColorStop(1, '#be185d');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 5);
  ctx.fill();

  ctx.shadowBlur = 0;

  // Elastic glowing side bumper strips on left & right walls
  const stripW = Math.min(6, Math.max(3.5, width * 0.16));
  const bumperColor = hitFlash > 0.1 ? '#ffffff' : `rgba(251, 113, 133, ${0.85 + pulse * 0.15})`;
  ctx.fillStyle = bumperColor;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 3, stripW, Math.max(4, height - 6), 3);
  ctx.roundRect(x + width - stripW - 1, y + 3, stripW, Math.max(4, height - 6), 3);
  ctx.fill();

  // Horizontal elastic ribs across wall center
  ctx.strokeStyle = 'rgba(244, 114, 182, 0.45)';
  ctx.lineWidth = 1.6;
  const cx = x + width / 2;
  for (let ry = y + 14; ry < y + height - 10; ry += 18) {
    ctx.beginPath();
    ctx.moveTo(x + stripW + 3, ry);
    ctx.lineTo(cx, ry - 4);
    ctx.lineTo(x + width - stripW - 3, ry);
    ctx.stroke();
  }

  // Crisp neon rose border
  ctx.strokeStyle = hitFlash > 0.1 ? '#fef08a' : '#f472b6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(2, width - 1), Math.max(2, height - 1), 5);
  ctx.stroke();

  ctx.restore();
}

export function drawBoostPad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  boostDir: 'left' | 'right' = 'right',
  animSec = 0
) {
  ctx.save();

  // Metallic dark base strip
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 4);
  ctx.fill();

  // Top translucent speed plate
  const padGrad = ctx.createLinearGradient(x, y, x, y + height);
  padGrad.addColorStop(0, 'rgba(34, 211, 238, 0.38)');
  padGrad.addColorStop(1, 'rgba(16, 185, 129, 0.28)');
  ctx.fillStyle = padGrad;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(4, width - 4), Math.max(4, height - 4), 3);
  ctx.fill();

  // Animated directional chevrons clipped cleanly inside pad
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(4, width - 4), Math.max(4, height - 4), 3);
  ctx.clip();

  const dirSign = boostDir === 'left' ? -1 : 1;
  const spacing = 16;
  const phase = ((animSec * 64) % spacing) * dirSign;
  const cy = y + height / 2;
  const chevH = Math.max(4, height * 0.34);

  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let cx = x - spacing; cx < x + width + spacing * 2; cx += spacing) {
    const px = cx + phase;
    const alpha = 0.55 + 0.45 * Math.sin((px - x) * 0.1 + animSec * 8 * -dirSign);
    ctx.strokeStyle = `rgba(103, 232, 249, ${Math.max(0.35, Math.min(1, alpha))})`;
    ctx.beginPath();
    if (dirSign === 1) {
      ctx.moveTo(px - 4, cy - chevH);
      ctx.lineTo(px + 3, cy);
      ctx.lineTo(px - 4, cy + chevH);
    } else {
      ctx.moveTo(px + 4, cy - chevH);
      ctx.lineTo(px - 3, cy);
      ctx.lineTo(px + 4, cy + chevH);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Outer glowing border
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(2, width - 1), Math.max(2, height - 1), 4);
  ctx.stroke();

  ctx.restore();
}

export function drawSawblade(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  spinAngle: number,
  trackOriginX: number,
  trackOriginY: number,
  moveAxis: 'horizontal' | 'vertical' = 'horizontal',
  moveRange = 120,
  showTrack = true
) {
  ctx.save();

  const r = Math.min(width, height) / 2;

  // Draw patrol track rail behind the spinning blade
  if (showTrack && moveRange > 0) {
    const ocx = trackOriginX + width / 2;
    const ocy = trackOriginY + height / 2;
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.38)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    if (moveAxis === 'vertical') {
      ctx.moveTo(ocx, ocy - moveRange);
      ctx.lineTo(ocx, ocy + moveRange);
    } else {
      ctx.moveTo(ocx - moveRange, ocy);
      ctx.lineTo(ocx + moveRange, ocy);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    if (moveAxis === 'vertical') {
      ctx.beginPath();
      ctx.arc(ocx, ocy - moveRange, 4, 0, Math.PI * 2);
      ctx.arc(ocx, ocy + moveRange, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(ocx - moveRange, ocy, 4, 0, Math.PI * 2);
      ctx.arc(ocx + moveRange, ocy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  const cx = x + width / 2;
  const cy = y + height / 2;
  ctx.translate(cx, cy);
  ctx.rotate(spinAngle);

  // Outer saw teeth
  const teeth = 12;
  const outerR = r * 1.04;
  const innerR = r * 0.72;
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const aTip = ((i + 0.35) / teeth) * Math.PI * 2;
    const a1 = ((i + 0.75) / teeth) * Math.PI * 2;
    if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(aTip) * outerR, Math.sin(aTip) * outerR);
    ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brushed steel blade disc
  const discGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, innerR);
  discGrad.addColorStop(0, '#f8fafc');
  discGrad.addColorStop(0.7, '#94a3b8');
  discGrad.addColorStop(1, '#475569');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.fill();

  // Crimson hazard ring
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = Math.max(2, r * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.58, 0, Math.PI * 2);
  ctx.stroke();

  // Center axle bolt
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fda4af';
  ctx.beginPath();
  ctx.arc(-r * 0.05, -r * 0.05, r * 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawScaleBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  scaleMode: 'grow' | 'shrink' | 'reset' = 'grow',
  animSec = 0
) {
  ctx.save();
  const pulse = 0.5 + Math.sin(animSec * 4) * 0.5;
  const primary =
    scaleMode === 'grow'
      ? '#10b981'
      : scaleMode === 'shrink'
      ? '#f59e0b'
      : '#38bdf8';
  const border =
    scaleMode === 'grow'
      ? '#6ee7b7'
      : scaleMode === 'shrink'
      ? '#fde68a'
      : '#bae6fd';
  const bg =
    scaleMode === 'grow'
      ? 'rgba(16, 185, 129, 0.28)'
      : scaleMode === 'shrink'
      ? 'rgba(245, 158, 11, 0.28)'
      : 'rgba(56, 189, 248, 0.28)';

  ctx.shadowColor = primary;
  ctx.shadowBlur = 8 + pulse * 6;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();

  const cx = x + width / 2;
  const cy = y + height / 2;
  const r = Math.min(width, height) * 0.28;

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (scaleMode === 'grow') {
    // Outward expand arrows
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy - r * 0.35);
    ctx.lineTo(cx - r, cy - r);
    ctx.moveTo(cx - r, cy - r * 0.45);
    ctx.lineTo(cx - r, cy - r);
    ctx.lineTo(cx - r * 0.45, cy - r);

    ctx.moveTo(cx + r * 0.35, cy + r * 0.35);
    ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy + r * 0.45);
    ctx.lineTo(cx + r, cy + r);
    ctx.lineTo(cx + r * 0.45, cy + r);
    ctx.stroke();
  } else if (scaleMode === 'shrink') {
    // Inward shrink arrows
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r);
    ctx.lineTo(cx - r * 0.25, cy - r * 0.25);
    ctx.moveTo(cx - r * 0.7, cy - r * 0.25);
    ctx.lineTo(cx - r * 0.25, cy - r * 0.25);
    ctx.lineTo(cx - r * 0.25, cy - r * 0.7);

    ctx.moveTo(cx + r, cy + r);
    ctx.lineTo(cx + r * 0.25, cy + r * 0.25);
    ctx.moveTo(cx + r * 0.7, cy + r * 0.25);
    ctx.lineTo(cx + r * 0.25, cy + r * 0.25);
    ctx.lineTo(cx + r * 0.25, cy + r * 0.7);
    ctx.stroke();
  } else {
    // 1x square
    ctx.strokeRect(cx - r * 0.6, cy - r * 0.6, r * 1.2, r * 1.2);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(10, Math.round(Math.min(width, height) * 0.28))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(scaleMode === 'grow' ? '2x' : scaleMode === 'shrink' ? '0.5x' : '1x', cx, cy);

  ctx.restore();
}

export function drawInvisibilityToken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  durationSec = 8,
  animSec = 0,
  showDurationTag = false
) {
  ctx.save();
  const bob = Math.sin(animSec * 3.4 + x * 0.04) * 3;
  const cx = x + width / 2;
  const cy = y + height / 2 + bob;
  const r = Math.max(8, Math.min(width, height) * 0.45);
  const pulse = 0.5 + Math.sin(animSec * 4.5) * 0.5;

  // Outer ghostly blurred-glass glow
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.45);
  glow.addColorStop(0, 'rgba(165, 243, 252, 0.52)');
  glow.addColorStop(0.55, 'rgba(167, 139, 250, 0.24)');
  glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Translucent glass token orb
  const orbGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  orbGrad.addColorStop(0, 'rgba(224, 242, 254, 0.46)');
  orbGrad.addColorStop(1, 'rgba(139, 92, 246, 0.34)');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Rotating dashed spectral rim
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(animSec * 1.4);
  ctx.strokeStyle = `rgba(186, 230, 253, ${(0.72 + pulse * 0.24).toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([4.5, 3.5]);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Inner hollow cloak / diamond core
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.52);
  ctx.lineTo(cx + r * 0.46, cy);
  ctx.lineTo(cx, cy + r * 0.52);
  ctx.lineTo(cx - r * 0.46, cy);
  ctx.closePath();
  ctx.stroke();

  // Specular highlight dot
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.3, cy - r * 0.32, Math.max(1.5, r * 0.14), 0, Math.PI * 2);
  ctx.fill();

  if (showDurationTag) {
    const label = `${Number.isInteger(durationSec) ? durationSec : durationSec.toFixed(1)}s`;
    ctx.font = 'bold 10px sans-serif';
    const tw = ctx.measureText(label).width;
    const tagW = tw + 8;
    const tagX = cx - tagW / 2;
    const tagY = y + height + 3;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(tagX, tagY, tagW, 14, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, tagY + 7);
  }

  ctx.restore();
}
