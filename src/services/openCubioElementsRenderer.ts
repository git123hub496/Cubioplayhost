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
