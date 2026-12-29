// Canvas renderers for Spring, Fall, and additional Halloween seasonal event props

export function drawGhostLantern(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  size: number,
  pulse: number = 0
) {
  const bob = Math.sin(pulse * 1.4) * 2.5;
  const h = size * 1.25;
  const cy = bottomY - h * 0.5 + bob;
  const r = size * 0.42;

  ctx.save();
  // Soft spectral glow
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 2.1);
  glow.addColorStop(0, 'rgba(186, 230, 253, 0.5)');
  glow.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Ghost body
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.2, r, Math.PI, 0, false);
  ctx.lineTo(cx + r, cy + r * 0.85);
  ctx.quadraticCurveTo(cx + r * 0.6, cy + r * 0.5, cx + r * 0.3, cy + r * 0.85);
  ctx.quadraticCurveTo(cx, cy + r * 0.5, cx - r * 0.3, cy + r * 0.85);
  ctx.quadraticCurveTo(cx - r * 0.6, cy + r * 0.5, cx - r, cy + r * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing eyes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx - r * 0.34, cy - r * 0.12, r * 0.16, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.34, cy - r * 0.12, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(cx - r * 0.34, cy - r * 0.14, r * 0.08, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.34, cy - r * 0.14, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawCauldron(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  size: number,
  pulse: number = 0
) {
  const w = size;
  const h = size * 0.82;
  const bodyY = bottomY - h * 0.52;

  ctx.save();
  // Bubbling glow
  ctx.fillStyle = 'rgba(132, 204, 22, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - h * 0.85, w * 0.42, h * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Little iron feet
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cx - w * 0.34, bottomY - 4, 6, 4);
  ctx.fillRect(cx + w * 0.34 - 6, bottomY - 4, 6, 4);

  // Round iron pot
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, bodyY, w * 0.46, h * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rim
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.44, bottomY - h * 0.9, w * 0.88, 6, 3);
  ctx.fill();
  ctx.stroke();

  // Glowing green potion top
  ctx.fillStyle = '#84cc16';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - h * 0.88, w * 0.36, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated rising bubbles
  for (let i = 0; i < 3; i += 1) {
    const phase = (pulse * 0.9 + i * 2.1) % 3;
    const by = bottomY - h * 0.92 - phase * 6;
    const bx = cx + (i - 1) * (w * 0.16) + Math.sin(pulse + i) * 2;
    const br = Math.max(1.5, (3.2 - phase * 0.5) * (size / 32));
    ctx.fillStyle = '#bef264';
    ctx.globalAlpha = Math.max(0.2, 1 - phase / 3);
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawCherryBlossom(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number
) {
  ctx.save();
  // Trunk
  const trunkW = Math.max(6, width * 0.2);
  ctx.fillStyle = '#5c3a21';
  ctx.strokeStyle = '#3b2413';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - trunkW / 2, bottomY - height * 0.56, trunkW, height * 0.56, 3);
  ctx.fill();
  ctx.stroke();

  // Pink blossom clusters
  const puffs = [
    { x: -width * 0.26, y: -height * 0.6, r: width * 0.28, c: '#f9a8d4' },
    { x: width * 0.26, y: -height * 0.58, r: width * 0.26, c: '#f472b6' },
    { x: -width * 0.12, y: -height * 0.78, r: width * 0.3, c: '#fbcfe8' },
    { x: width * 0.14, y: -height * 0.76, r: width * 0.27, c: '#f9a8d4' },
    { x: 0, y: -height * 0.64, r: width * 0.32, c: '#fbcfe8' },
  ];
  for (const p of puffs) {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.arc(cx + p.x, bottomY + p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tiny blossom highlights
  ctx.fillStyle = '#fff1f2';
  for (const p of puffs) {
    ctx.beginPath();
    ctx.arc(cx + p.x - p.r * 0.25, bottomY + p.y - p.r * 0.25, p.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawBunny(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  size: number,
  pulse: number = 0
) {
  const hop = Math.max(0, Math.sin(pulse * 1.8)) * 2.5;
  const by = bottomY - hop;
  const r = size * 0.36;

  ctx.save();
  // Ears
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  for (const ex of [-r * 0.42, r * 0.42]) {
    ctx.beginPath();
    ctx.ellipse(cx + ex, by - r * 2.2, r * 0.28, r * 0.72, ex < 0 ? -0.14 : 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(cx + ex, by - r * 2.2, r * 0.13, r * 0.44, ex < 0 ? -0.14 : 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
  }

  // Body & tail
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + r * 0.72, by - r * 0.42, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx, by - r * 0.68, r * 0.86, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.beginPath();
  ctx.arc(cx, by - r * 1.45, r * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes & pink nose
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx - r * 0.24, by - r * 1.52, r * 0.11, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.24, by - r * 1.52, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.arc(cx, by - r * 1.32, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawRainbowEgg(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  size: number,
  pulse: number = 0
) {
  const bob = Math.sin(pulse * 1.6) * 2.5;
  const rx = size * 0.38;
  const ry = size * 0.48;
  const cy = bottomY - ry - 2 + bob;

  ctx.save();
  // Soft sheen glow
  ctx.fillStyle = 'rgba(244, 114, 182, 0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, ry * 1.25, 0, Math.PI * 2);
  ctx.fill();

  // Egg shape clip
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#fbcfe8';
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Pastel stripes
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(cx - rx, cy - ry * 0.52, rx * 2, ry * 0.36);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(cx - rx, cy - ry * 0.08, rx * 2, ry * 0.34);
  ctx.fillStyle = '#86efac';
  ctx.fillRect(cx - rx, cy + ry * 0.34, rx * 2, ry * 0.36);

  // Cute dots
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - rx * 0.4, cy + ry * 0.08, 2.2, 0, Math.PI * 2);
  ctx.arc(cx + rx * 0.35, cy + ry * 0.08, 2.2, 0, Math.PI * 2);
  ctx.arc(cx, cy + ry * 0.08, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#9d174d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawPicnicBasket(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number
) {
  ctx.save();
  // Handle arch
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, bottomY - height * 0.55, width * 0.34, Math.PI, 0);
  ctx.stroke();

  // Woven body
  const bodyH = height * 0.56;
  ctx.fillStyle = '#d97706';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(cx - width * 0.44, bottomY - bodyH, width * 0.88, bodyH, 4);
  ctx.fill();
  ctx.stroke();

  // Red & white cloth flap
  const lidY = bottomY - bodyH - 3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(cx - width * 0.48, lidY, width * 0.96, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  const sq = 5;
  for (let x = cx - width * 0.46; x < cx + width * 0.42; x += sq * 2) {
    ctx.fillRect(x, lidY, sq, 4);
    ctx.fillRect(x + sq, lidY + 4, sq, 4);
  }
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cx - width * 0.48, lidY, width * 0.96, 8);
  ctx.restore();
}

export function drawMapleTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number
) {
  ctx.save();
  const trunkW = Math.max(6, width * 0.2);
  ctx.fillStyle = '#5c3a21';
  ctx.strokeStyle = '#3b2413';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - trunkW / 2, bottomY - height * 0.55, trunkW, height * 0.55, 3);
  ctx.fill();
  ctx.stroke();

  const puffs = [
    { x: -width * 0.26, y: -height * 0.58, r: width * 0.28, c: '#ea580c' },
    { x: width * 0.26, y: -height * 0.58, r: width * 0.26, c: '#b91c1c' },
    { x: -width * 0.14, y: -height * 0.78, r: width * 0.28, c: '#f59e0b' },
    { x: width * 0.14, y: -height * 0.76, r: width * 0.28, c: '#dc2626' },
    { x: 0, y: -height * 0.65, r: width * 0.32, c: '#f97316' },
  ];
  for (const p of puffs) {
    ctx.fillStyle = p.c;
    ctx.beginPath();
    ctx.arc(cx + p.x, bottomY + p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawLeafPile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number
) {
  const colors = ['#dc2626', '#ea580c', '#f59e0b', '#b45309', '#facc15'];
  ctx.save();
  ctx.fillStyle = '#9a3412';
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - height * 0.25, width * 0.48, height * 0.48, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 11; i += 1) {
    const t = i / 10;
    const lx = cx + (t - 0.5) * width * 0.8;
    const arch = Math.sin(t * Math.PI);
    const ly = bottomY - height * 0.18 - arch * height * 0.55;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(lx, ly, 6.5, 4, (i % 2 === 0 ? 1 : -1) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawAcorn(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  size: number,
  pulse: number = 0
) {
  const bob = Math.sin(pulse * 1.6) * 2.5;
  const cy = bottomY - size * 0.45 + bob;
  const r = size * 0.36;

  ctx.save();
  // Warm golden glow
  ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.9);
  ctx.lineTo(cx + 2, cy - r * 1.35);
  ctx.stroke();

  // Golden nut body
  ctx.fillStyle = '#eab308';
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.2, r * 0.85, r * 0.95, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Brown acorn cap
  ctx.fillStyle = '#78350f';
  ctx.beginPath();
  ctx.ellipse(cx, cy - r * 0.4, r * 1.05, r * 0.56, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Highlight
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx - r * 0.32, cy + r * 0.1, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawScarecrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number
) {
  ctx.save();
  // Wooden post & crossbar
  ctx.fillStyle = '#78350f';
  ctx.fillRect(cx - 3, bottomY - height * 0.88, 6, height * 0.88);
  ctx.fillRect(cx - width * 0.46, bottomY - height * 0.6, width * 0.92, 5);

  // Shirt / tunic
  ctx.fillStyle = '#b45309';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - width * 0.28, bottomY - height * 0.64, width * 0.56, height * 0.34, 4);
  ctx.fill();
  ctx.stroke();

  // Straw hands
  ctx.fillStyle = '#facc15';
  ctx.fillRect(cx - width * 0.5, bottomY - height * 0.63, 7, 10);
  ctx.fillRect(cx + width * 0.5 - 7, bottomY - height * 0.63, 7, 10);

  // Burlap head
  const headY = bottomY - height * 0.78;
  ctx.fillStyle = '#fde68a';
  ctx.strokeStyle = '#92400e';
  ctx.beginPath();
  ctx.arc(cx, headY, width * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eyes & smile
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.arc(cx - 3, headY - 2, 1.5, 0, Math.PI * 2);
  ctx.arc(cx + 3, headY - 2, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Pointed hat
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.moveTo(cx - width * 0.34, headY - width * 0.14);
  ctx.lineTo(cx + width * 0.34, headY - width * 0.14);
  ctx.lineTo(cx + 2, headY - width * 0.54);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawBalloon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number,
  pulse: number = 0
) {
  const sway = Math.sin(pulse * 1.4) * 2.5;
  const bob = Math.cos(pulse * 1.2) * 2.2;
  const rx = Math.max(8, width * 0.42);
  const ry = Math.max(10, height * 0.34);
  const bx = cx + sway;
  const by = bottomY - height * 0.66 + bob;

  ctx.save();
  // String hanging down
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bx, by + ry + 3);
  ctx.quadraticCurveTo(bx - sway * 0.8, by + ry + (bottomY - (by + ry)) * 0.5, cx, bottomY);
  ctx.stroke();

  // Knot
  ctx.fillStyle = '#db2777';
  ctx.beginPath();
  ctx.moveTo(bx - 3, by + ry + 4);
  ctx.lineTo(bx + 3, by + ry + 4);
  ctx.lineTo(bx, by + ry - 1);
  ctx.closePath();
  ctx.fill();

  // Balloon body
  const grad = ctx.createRadialGradient(bx - rx * 0.3, by - ry * 0.3, rx * 0.1, bx, by, ry * 1.15);
  grad.addColorStop(0, '#fbcfe8');
  grad.addColorStop(0.35, '#ec4899');
  grad.addColorStop(1, '#9d174d');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#831843';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glossy shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.ellipse(bx - rx * 0.34, by - ry * 0.3, rx * 0.22, ry * 0.34, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBdayCake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number,
  pulse: number = 0
) {
  ctx.save();
  const baseW = width * 0.9;
  const baseH = height * 0.38;
  const topW = width * 0.62;
  const topH = height * 0.28;

  // Plate
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(cx, bottomY - 2, width * 0.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bottom tier
  ctx.fillStyle = '#9333ea';
  ctx.strokeStyle = '#581c87';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - baseW / 2, bottomY - baseH - 2, baseW, baseH, 4);
  ctx.fill();
  ctx.stroke();

  // Bottom frosting drip
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.roundRect(cx - baseW / 2, bottomY - baseH - 2, baseW, baseH * 0.34, 4);
  ctx.fill();

  // Top tier
  const tier2Bottom = bottomY - baseH - 2;
  ctx.fillStyle = '#ec4899';
  ctx.strokeStyle = '#9d174d';
  ctx.beginPath();
  ctx.roundRect(cx - topW / 2, tier2Bottom - topH, topW, topH, 4);
  ctx.fill();
  ctx.stroke();

  // Top icing
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.roundRect(cx - topW / 2, tier2Bottom - topH, topW, topH * 0.36, 4);
  ctx.fill();

  // Candle
  const candleTop = tier2Bottom - topH - height * 0.2;
  ctx.fillStyle = '#38bdf8';
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 1;
  ctx.fillRect(cx - 2.5, candleTop, 5, height * 0.2);
  ctx.strokeRect(cx - 2.5, candleTop, 5, height * 0.2);

  // Flickering flame
  const flicker = Math.sin(pulse * 5) * 1.1;
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.ellipse(cx + flicker * 0.4, candleTop - 5, 3.4, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.ellipse(cx + flicker * 0.4, candleTop - 4.2, 1.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPartyStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  size: number,
  pulse: number = 0
) {
  const bob = Math.sin(pulse * 2) * 2.5;
  const cy = bottomY - size * 0.52 + bob;
  const outerR = size * 0.46;
  const innerR = outerR * 0.46;

  ctx.save();
  // Glow aura
  ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 1.38, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(pulse * 1.3) * 0.14);
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#a16207';
  ctx.lineWidth = 1.6;
  ctx.fill();
  ctx.stroke();

  // Inner sparkle
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.arc(-outerR * 0.14, -outerR * 0.14, outerR * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGiftBanner(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottomY: number,
  width: number,
  height: number
) {
  const topY = bottomY - height * 0.85;
  const leftX = cx - width * 0.48;
  const rightX = cx + width * 0.48;
  const colors = ['#facc15', '#ec4899', '#38bdf8', '#a855f7', '#4ade80'];

  ctx.save();
  // Rope curve
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, topY);
  ctx.quadraticCurveTo(cx, topY + height * 0.34, rightX, topY);
  ctx.stroke();

  // Pennants
  const count = 5;
  for (let i = 0; i < count; i += 1) {
    const t0 = i / count;
    const t1 = (i + 1) / count;
    const tm = (t0 + t1) / 2;
    const x0 = leftX + (rightX - leftX) * t0;
    const x1 = leftX + (rightX - leftX) * t1;
    const xm = (x0 + x1) / 2;
    const sag = (t: number) => topY + 4 * t * (1 - t) * (height * 0.34);

    ctx.fillStyle = colors[i % colors.length];
    ctx.strokeStyle = '#3b0764';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x0, sag(t0));
    ctx.lineTo(x1, sag(t1));
    ctx.lineTo(xm, sag(tm) + height * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

