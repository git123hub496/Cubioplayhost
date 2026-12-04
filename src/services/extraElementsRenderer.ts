export function drawConveyorBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 'left' | 'right',
  animSec: number
) {
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Top belt strip
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(x + 4, y + 2, Math.max(4, w - 8), Math.max(4, Math.min(8, h * 0.35)));

  // Animated chevrons
  const sign = dir === 'left' ? -1 : 1;
  const shift = ((animSec * 36 * sign) % 16 + 16) % 16;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let cx = x + 6 + shift; cx < x + w - 6; cx += 16) {
    const midY = y + h * 0.62;
    ctx.moveTo(cx - 4 * sign, midY - 4);
    ctx.lineTo(cx + 3 * sign, midY);
    ctx.lineTo(cx - 4 * sign, midY + 4);
  }
  ctx.stroke();

  // Side rollers
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(x + 7, y + h / 2, 3, 0, Math.PI * 2);
  ctx.arc(x + w - 7, y + h / 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGlassBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  ctx.save();
  ctx.fillStyle = customColor ? `${customColor}44` : 'rgba(224, 242, 254, 0.32)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Glass sheen lines
  ctx.beginPath();
  ctx.rect(x + 2, y + 2, Math.max(0, w - 4), Math.max(0, h - 4));
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + h);
  ctx.lineTo(x + h + 10, y - 10);
  ctx.moveTo(x + w * 0.45, y + h + 8);
  ctx.lineTo(x + w * 0.45 + h + 12, y - 10);
  ctx.stroke();
  ctx.restore();
}

export function drawDashRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 'left' | 'right',
  animSec: number,
  cooldownActive = false
) {
  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2;
  const r = Math.min(w, h) * 0.44;
  const pulse = 1 + Math.sin(animSec * 5) * 0.06;

  ctx.globalAlpha = cooldownActive ? 0.35 : 1;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2.2;
  const s = dir === 'left' ? -1 : 1;
  ctx.beginPath();
  ctx.moveTo(cx - 5 * s, cy - 5);
  ctx.lineTo(cx + 5 * s, cy);
  ctx.lineTo(cx - 5 * s, cy + 5);
  ctx.stroke();
  ctx.restore();
}

export function isLaserBeamActive(animSec: number): boolean {
  const phase = ((animSec % 2.4) + 2.4) % 2.4;
  return phase < 1.25;
}

export function drawLaserBeamBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number,
  alwaysPreview = false
) {
  ctx.save();
  const active = isLaserBeamActive(animSec);
  // Top emitter cap
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 10, 3);
  ctx.roundRect(x, y + h - 10, w, 10, 3);
  ctx.fill();

  const beamX = x + w * 0.3;
  const beamW = Math.max(6, w * 0.4);
  if (active || alwaysPreview) {
    ctx.fillStyle = active ? 'rgba(244, 63, 94, 0.45)' : 'rgba(244, 63, 94, 0.16)';
    ctx.fillRect(beamX - 4, y + 10, beamW + 8, Math.max(4, h - 20));
    ctx.fillStyle = active ? '#fb7185' : 'rgba(251, 113, 133, 0.35)';
    ctx.fillRect(beamX, y + 10, beamW, Math.max(4, h - 20));
    if (active) {
      ctx.fillStyle = '#ffe4e6';
      ctx.fillRect(x + w * 0.44, y + 10, Math.max(2, w * 0.12), Math.max(4, h - 20));
    }
  } else {
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 10);
    ctx.lineTo(x + w / 2, y + h - 10);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawShieldOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number
) {
  ctx.save();
  const cx = x + w / 2;
  const cy = y + h / 2 + Math.sin(animSec * 3.5) * 2.5;
  const r = Math.min(w, h) * 0.42;

  ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0284c7';
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.8);
  ctx.lineTo(cx + r * 0.72, cy - r * 0.42);
  ctx.quadraticCurveTo(cx + r * 0.68, cy + r * 0.45, cx, cy + r * 0.88);
  ctx.quadraticCurveTo(cx - r * 0.68, cy + r * 0.45, cx - r * 0.72, cy - r * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCloudPad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  animSec: number
) {
  ctx.save();
  const bob = Math.sin(animSec * 2.5) * 1.2;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.95)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y + bob, w, h, h / 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
  const puffs = Math.max(2, Math.floor(w / 28));
  for (let i = 0; i < puffs; i++) {
    const px = x + ((i + 0.5) / puffs) * w;
    ctx.beginPath();
    ctx.arc(px, y + h * 0.35 + bob, Math.min(12, h * 0.42), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function parseHexColorRgb(hex: string | undefined, fallback: { r: number; g: number; b: number }): { r: number; g: number; b: number } {
  if (!hex || !/^#[0-9a-f]{3,6}$/i.test(hex.trim())) return fallback;
  const clean = hex.trim().slice(1);
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return fallback;
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function drawMetalBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  const { r, g, b } = parseHexColorRgb(customColor, { r: 148, g: 163, b: 184 });
  ctx.save();

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, `rgb(${clampByte(r + 48)}, ${clampByte(g + 48)}, ${clampByte(b + 52)})`);
  grad.addColorStop(0.45, `rgb(${r}, ${g}, ${b})`);
  grad.addColorStop(1, `rgb(${clampByte(r - 48)}, ${clampByte(g - 48)}, ${clampByte(b - 44)})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();

  // Inner brushed plate bevel
  const pad = Math.min(6, Math.max(3, Math.min(w, h) * 0.14));
  if (w > pad * 3 && h > pad * 3) {
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2);

    // Diagonal metallic sheen clipped inside plate
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + 2, y + 2, w - 4, h - 4);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.18, y);
    ctx.lineTo(x + w * 0.36, y);
    ctx.lineTo(x + w * 0.12, y + h);
    ctx.lineTo(x - w * 0.06, y + h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Tile seams for wide/tall metal plates
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 1.2;
  for (let px = x + 48; px < x + w - 8; px += 48) {
    ctx.beginPath();
    ctx.moveTo(px, y + 2);
    ctx.lineTo(px, y + h - 2);
    ctx.stroke();
  }
  for (let py = y + 48; py < y + h - 8; py += 48) {
    ctx.beginPath();
    ctx.moveTo(x + 2, py);
    ctx.lineTo(x + w - 2, py);
    ctx.stroke();
  }

  // Corner bolts / rivets
  const rOff = Math.min(7, Math.max(4, Math.min(w, h) * 0.16));
  const bolts = [
    [x + rOff, y + rOff],
    [x + w - rOff, y + rOff],
    [x + rOff, y + h - rOff],
    [x + w - rOff, y + h - rOff],
  ];
  for (const [bx, by] of bolts) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.beginPath();
    ctx.arc(bx + 0.6, by + 0.6, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp top highlight & metallic frame
  ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.fillRect(x + 1, y + 1, Math.max(2, w - 2), 2.5);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x + 0.8, y + 0.8, Math.max(2, w - 1.6), Math.max(2, h - 1.6), 3);
  ctx.stroke();

  ctx.restore();
}

export function drawBrickBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  const { r, g, b } = parseHexColorRgb(customColor, { r: 185, g: 28, b: 28 });
  ctx.save();

  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const brickH = 16;
  const brickW = 32;
  const rows = Math.ceil(h / brickH);
  for (let row = 0; row < rows; row++) {
    const ry = y + row * brickH;
    const offset = row % 2 === 0 ? 0 : brickW * 0.5;
    // Slight per-brick shade variation
    for (let col = -1; col <= Math.ceil(w / brickW) + 1; col++) {
      const bx = x + col * brickW + offset;
      const shade = ((row * 7 + col * 13) & 3) * 8 - 10;
      ctx.fillStyle = `rgb(${clampByte(r + shade)}, ${clampByte(g + shade * 0.6)}, ${clampByte(b + shade * 0.5)})`;
      ctx.fillRect(bx + 1, ry + 1, brickW - 2, brickH - 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(bx + 1, ry + 1, brickW - 2, 2.5);
    }
    // Horizontal mortar seam
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fillRect(x, ry, w, 2);
  }
  // Vertical mortar seams
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  for (let row = 0; row < rows; row++) {
    const ry = y + row * brickH;
    const offset = row % 2 === 0 ? 0 : brickW * 0.5;
    for (let col = 0; col <= Math.ceil(w / brickW) + 1; col++) {
      const vx = x + col * brickW + offset;
      ctx.fillRect(vx - 1, ry, 2, brickH);
    }
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.58)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
  ctx.restore();
}

export function drawWoodBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  const { r, g, b } = parseHexColorRgb(customColor, { r: 146, g: 64, b: 14 });
  ctx.save();

  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const plankH = 16;
  const rows = Math.ceil(h / plankH);
  for (let row = 0; row < rows; row++) {
    const ry = y + row * plankH;
    const tint = (row % 2 === 0 ? 10 : -8);
    ctx.fillStyle = `rgb(${clampByte(r + tint)}, ${clampByte(g + tint * 0.8)}, ${clampByte(b + tint * 0.5)})`;
    ctx.fillRect(x, ry, w, plankH - 1.5);
    // Top warm plank sheen
    ctx.fillStyle = 'rgba(255, 240, 210, 0.16)';
    ctx.fillRect(x, ry, w, 2.2);
    // Subtle wood grain line
    ctx.fillStyle = 'rgba(40, 20, 5, 0.22)';
    ctx.fillRect(x + 8, ry + plankH * 0.5, Math.max(8, w - 16), 1);
    // Bottom plank seam
    ctx.fillStyle = 'rgba(28, 13, 2, 0.5)';
    ctx.fillRect(x, ry + plankH - 1.5, w, 1.5);
  }

  // Plank end nails
  ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
  for (let row = 0; row < rows; row++) {
    const ny = y + row * plankH + plankH * 0.5;
    if (ny > y + h - 3) break;
    ctx.beginPath();
    ctx.arc(x + 6, ny, 1.4, 0, Math.PI * 2);
    ctx.arc(x + w - 6, ny, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(28, 13, 2, 0.65)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
  ctx.restore();
}

export function drawStoneBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  const { r, g, b } = parseHexColorRgb(customColor, { r: 100, g: 116, b: 139 });
  ctx.save();

  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(x, y, w, h);

  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const tile = 32;
  const cols = Math.ceil(w / tile);
  const rows = Math.ceil(h / tile);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tx = x + col * tile;
      const ty = y + row * tile;
      const delta = ((row * 11 + col * 17) % 3) * 8 - 8;
      ctx.fillStyle = `rgb(${clampByte(r + delta)}, ${clampByte(g + delta)}, ${clampByte(b + delta)})`;
      ctx.fillRect(tx + 1.5, ty + 1.5, tile - 3, tile - 3);
      // Light upper-left stone bevel
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(tx + 1.5, ty + 1.5, tile - 3, 2.5);
      ctx.fillRect(tx + 1.5, ty + 1.5, 2.5, tile - 3);
      // Dark bottom-right shadow bevel
      ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
      ctx.fillRect(tx + 1.5, ty + tile - 3.5, tile - 3, 2);
      ctx.fillRect(tx + tile - 3.5, ty + 1.5, 2, tile - 3);
    }
  }

  ctx.restore();

  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
  ctx.restore();
}

export function drawGirderBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  const { r, g, b } = parseHexColorRgb(customColor, { r: 100, g: 116, b: 139 });
  ctx.save();

  // Dark recessed inner web
  ctx.fillStyle = `rgba(${clampByte(r - 55)}, ${clampByte(g - 55)}, ${clampByte(b - 52)}, 0.45)`;
  ctx.fillRect(x, y, w, h);

  // Diagonal truss cross-bracing
  const flangeH = Math.max(4, Math.min(7, h * 0.25));
  const segW = Math.max(18, Math.min(32, h * 1.15));
  ctx.strokeStyle = `rgb(${clampByte(r + 12)}, ${clampByte(g + 12)}, ${clampByte(b + 16)})`;
  ctx.lineWidth = Math.max(2.2, Math.min(3.5, h * 0.13));
  ctx.beginPath();
  for (let gx = x; gx < x + w; gx += segW) {
    const endX = Math.min(x + w, gx + segW);
    ctx.moveTo(gx + 1, y + flangeH);
    ctx.lineTo(endX - 1, y + h - flangeH);
    ctx.moveTo(endX - 1, y + flangeH);
    ctx.lineTo(gx + 1, y + h - flangeH);
  }
  ctx.stroke();

  // Top & Bottom steel I-beam flanges
  const topGrad = ctx.createLinearGradient(x, y, x, y + flangeH);
  topGrad.addColorStop(0, `rgb(${clampByte(r + 58)}, ${clampByte(g + 58)}, ${clampByte(b + 62)})`);
  topGrad.addColorStop(1, `rgb(${r}, ${g}, ${b})`);
  ctx.fillStyle = topGrad;
  ctx.fillRect(x, y, w, flangeH);
  ctx.fillRect(x, y + h - flangeH, w, flangeH);

  // Side end-caps
  ctx.fillRect(x, y, 4, h);
  ctx.fillRect(x + w - 4, y, 4, h);

  // Rivets along top flange
  ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
  for (let rx = x + 10; rx < x + w - 8; rx += 20) {
    ctx.beginPath();
    ctx.arc(rx, y + flangeH * 0.5, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
  ctx.restore();
}

export function drawScaffoldBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  const { r, g, b } = parseHexColorRgb(customColor, { r: 217, g: 119, b: 6 });
  ctx.save();

  const deckH = Math.max(6, Math.min(10, h * 0.24));

  // Steel support poles & crossbars underneath top deck (clearly reads as pass-through below)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.78)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x + 5, y + deckH);
  ctx.lineTo(x + 5, y + h);
  ctx.moveTo(x + w - 5, y + deckH);
  ctx.lineTo(x + w - 5, y + h);
  // Diagonal scaffold brace
  ctx.moveTo(x + 5, y + deckH + 2);
  ctx.lineTo(x + w - 5, y + h - 2);
  ctx.moveTo(x + w - 5, y + deckH + 2);
  ctx.lineTo(x + 5, y + h - 2);
  ctx.stroke();

  // Horizontal base crossbar
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + h - 2);
  ctx.lineTo(x + w - 3, y + h - 2);
  ctx.stroke();

  // Top walkable wood/amber plank deck
  const deckGrad = ctx.createLinearGradient(x, y, x, y + deckH);
  deckGrad.addColorStop(0, `rgb(${clampByte(r + 36)}, ${clampByte(g + 32)}, ${clampByte(b + 20)})`);
  deckGrad.addColorStop(1, `rgb(${clampByte(r - 28)}, ${clampByte(g - 24)}, ${clampByte(b - 12)})`);
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, deckH, 2.5);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(x + 2, y + 1, Math.max(2, w - 4), 2);

  ctx.strokeStyle = 'rgba(28, 13, 2, 0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(1, w - 1), deckH - 0.5, 2.5);
  ctx.stroke();

  ctx.restore();
}

export function drawPillarElement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  customColor?: string
) {
  const { r, g, b } = parseHexColorRgb(customColor, { r: 203, g: 213, b: 225 });
  ctx.save();

  const capH = Math.max(8, Math.min(18, h * 0.14));
  const shaftPad = Math.max(2, w * 0.14);
  const shaftX = x + shaftPad;
  const shaftW = Math.max(6, w - shaftPad * 2);

  // Fluted architectural column shaft
  const shaftGrad = ctx.createLinearGradient(shaftX, y, shaftX + shaftW, y);
  shaftGrad.addColorStop(0, `rgb(${clampByte(r - 36)}, ${clampByte(g - 36)}, ${clampByte(b - 32)})`);
  shaftGrad.addColorStop(0.35, `rgb(${clampByte(r + 28)}, ${clampByte(g + 28)}, ${clampByte(b + 30)})`);
  shaftGrad.addColorStop(0.7, `rgb(${r}, ${g}, ${b})`);
  shaftGrad.addColorStop(1, `rgb(${clampByte(r - 48)}, ${clampByte(g - 48)}, ${clampByte(b - 42)})`);
  ctx.fillStyle = shaftGrad;
  ctx.fillRect(shaftX, y + capH - 1, shaftW, Math.max(4, h - capH * 2 + 2));

  // Vertical fluting lines
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 1.2;
  const flutes = Math.max(2, Math.floor(shaftW / 7));
  for (let i = 1; i < flutes; i++) {
    const fx = shaftX + (i / flutes) * shaftW;
    ctx.beginPath();
    ctx.moveTo(fx, y + capH + 2);
    ctx.lineTo(fx, y + h - capH - 2);
    ctx.stroke();
  }

  // Top capital & stepped base plinth
  const capGrad = ctx.createLinearGradient(x, y, x + w, y);
  capGrad.addColorStop(0, `rgb(${clampByte(r - 20)}, ${clampByte(g - 20)}, ${clampByte(b - 18)})`);
  capGrad.addColorStop(0.4, `rgb(${clampByte(r + 36)}, ${clampByte(g + 36)}, ${clampByte(b + 38)})`);
  capGrad.addColorStop(1, `rgb(${clampByte(r - 36)}, ${clampByte(g - 36)}, ${clampByte(b - 32)})`);
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, capH, 2.5);
  ctx.roundRect(x, y + h - capH, w, capH, 2.5);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(shaftX + 0.5, y + capH, Math.max(2, shaftW - 1), Math.max(2, h - capH * 2));
  ctx.beginPath();
  ctx.roundRect(x + 0.5, y + 0.5, Math.max(2, w - 1), capH - 1, 2.5);
  ctx.roundRect(x + 0.5, y + h - capH + 0.5, Math.max(2, w - 1), capH - 1, 2.5);
  ctx.stroke();

  ctx.restore();
}

export type ParticleEmitterKind = 'sparks' | 'embers' | 'snow' | 'bubbles' | 'stars' | 'smoke' | 'confetti';
export type ParticleEmitterDir = 'up' | 'down' | 'left' | 'right' | 'burst';

export function getDefaultEmitterColor(kind: ParticleEmitterKind | string | undefined): string {
  switch (kind) {
    case 'embers':
      return '#f97316';
    case 'snow':
      return '#e0f2fe';
    case 'bubbles':
      return '#7dd3fc';
    case 'stars':
      return '#fde047';
    case 'smoke':
      return '#94a3b8';
    case 'confetti':
      return '#f43f5e';
    case 'sparks':
    default:
      return '#38bdf8';
  }
}

export function drawParticleEmitterElement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    kind?: ParticleEmitterKind | string;
    color?: string;
    dir?: ParticleEmitterDir | string;
    animSec?: number;
    isEditor?: boolean;
  }
) {
  const kind = (opts.kind || 'sparks') as ParticleEmitterKind;
  const col = opts.color && /^#[0-9a-f]{3,6}$/i.test(opts.color) ? opts.color : getDefaultEmitterColor(kind);
  const dir = (opts.dir || 'up') as ParticleEmitterDir;
  const animSec = opts.animSec || 0;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const coreR = Math.max(5, Math.min(w, h) * 0.24);

  ctx.save();

  if (opts.isEditor) {
    // Blurred translucent dark glass frame in editor
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();

    ctx.strokeStyle = col;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Soft radial glow around emitter core
  ctx.shadowColor = col;
  ctx.shadowBlur = opts.isEditor ? 10 : 12;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(cx, cy, coreR * 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Inner bright glass orb
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.arc(cx - coreR * 0.16, cy - coreR * 0.16, coreR * 0.25, 0, Math.PI * 2);
  ctx.fill();

  if (opts.isEditor) {
    // Preview particles fanning out in emitterDir
    const baseAng =
      dir === 'down'
        ? Math.PI / 2
        : dir === 'left'
        ? Math.PI
        : dir === 'right'
        ? 0
        : -Math.PI / 2;
    const count = dir === 'burst' ? 6 : 4;
    for (let i = 0; i < count; i++) {
      const ang =
        dir === 'burst'
          ? (i / count) * Math.PI * 2 + animSec * 0.6
          : baseAng + (i - (count - 1) / 2) * 0.34;
      const dist = coreR * 1.15 + ((i * 5 + animSec * 12) % Math.max(10, Math.min(w, h) * 0.42));
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      ctx.fillStyle =
        kind === 'confetti'
          ? ['#f43f5e', '#facc15', '#38bdf8', '#34d399', '#a855f7'][i % 5]
          : col;
      ctx.globalAlpha = 0.85;
      if (kind === 'bubbles') {
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (kind === 'confetti') {
        ctx.fillRect(px - 2, py - 2, 4, 4);
      } else {
        ctx.beginPath();
        ctx.arc(px, py, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

