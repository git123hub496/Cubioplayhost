// Canvas Vector Renderers for New Enemies (Hopper, Flyer, Turret, Spikeball) and Coin Vault Goal

export function drawHopperEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  facing: 'left' | 'right' = 'right',
  isAirborne = false,
  isSquished = false,
  squishRatio = 1,
  animTime = 0
) {
  ctx.save();
  const centerX = x + width / 2;
  const baseY = y + height;
  ctx.translate(centerX, baseY);

  if (isSquished) {
    ctx.scale(1.4, Math.max(0.15, squishRatio * 0.25));
  } else if (isAirborne) {
    ctx.scale(0.88, 1.15);
  }

  const hw = width / 2;
  const h = height;

  // Coiled spring legs underneath
  if (!isSquished) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-hw * 0.45, -2);
    ctx.lineTo(-hw * 0.2, -7);
    ctx.lineTo(-hw * 0.45, -10);
    ctx.moveTo(hw * 0.45, -2);
    ctx.lineTo(hw * 0.2, -7);
    ctx.lineTo(hw * 0.45, -10);
    ctx.stroke();

    // Foot pads
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-hw * 0.6, -3, hw * 0.45, 3);
    ctx.fillRect(hw * 0.15, -3, hw * 0.45, 3);
  }

  // Spring-slime dome body
  const bodyTop = -h + (isAirborne ? 0 : Math.abs(Math.sin(animTime * 4)) * 2);
  const grad = ctx.createLinearGradient(0, bodyTop, 0, -6);
  grad.addColorStop(0, '#34d399');
  grad.addColorStop(1, '#065f46');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-hw + 1, bodyTop, width - 2, h - 7, [10, 10, 4, 4]);
  ctx.fill();

  ctx.strokeStyle = '#6ee7b7';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (!isSquished) {
    // Antennae / Bounce Crest
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath();
    ctx.arc(-4, bodyTop - 2, 2.5, 0, Math.PI * 2);
    ctx.arc(4, bodyTop - 2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Focused Eyes
    const lookX = facing === 'left' ? -3 : 3;
    const eyeY = bodyTop + h * 0.36;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-5 + lookX, eyeY, 3.6, 0, Math.PI * 2);
    ctx.arc(5 + lookX, eyeY, 3.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#064e3b';
    ctx.beginPath();
    ctx.arc(-4.5 + lookX * 1.2, eyeY, 1.8, 0, Math.PI * 2);
    ctx.arc(5.5 + lookX * 1.2, eyeY, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawFlyerEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  facing: 'left' | 'right' = 'right',
  isAlert = false,
  isSquished = false,
  squishRatio = 1,
  animTime = 0
) {
  ctx.save();
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  ctx.translate(centerX, centerY);

  if (isSquished) {
    ctx.scale(1.3, Math.max(0.15, squishRatio * 0.25));
  }

  const hw = width / 2;
  const hh = height / 2;
  const wingFlap = isSquished ? 0 : Math.sin(animTime * (isAlert ? 22 : 12)) * 8;

  if (isAlert && !isSquished) {
    ctx.shadowColor = 'rgba(192, 132, 252, 0.75)';
    ctx.shadowBlur = 10;
  }

  // Bat / Drone Wings
  ctx.fillStyle = isAlert ? '#c084fc' : '#9333ea';
  ctx.beginPath();
  ctx.moveTo(-hw * 0.4, 0);
  ctx.lineTo(-hw - 8, -hh + wingFlap);
  ctx.lineTo(-hw - 3, hh * 0.5 + wingFlap * 0.4);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(hw * 0.4, 0);
  ctx.lineTo(hw + 8, -hh + wingFlap);
  ctx.lineTo(hw + 3, hh * 0.5 + wingFlap * 0.4);
  ctx.closePath();
  ctx.fill();

  // Body Core
  const coreGrad = ctx.createRadialGradient(0, -2, 2, 0, 0, hw);
  coreGrad.addColorStop(0, isAlert ? '#e879f9' : '#7e22ce');
  coreGrad.addColorStop(1, '#3b0764');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, hw * 0.78, hh * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isAlert ? '#f5d0fe' : '#a855f7';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (!isSquished) {
    // Glowing Eye Slit
    const eyeOffset = facing === 'left' ? -3 : 3;
    ctx.fillStyle = isAlert ? '#fef08a' : '#f472b6';
    ctx.beginPath();
    ctx.ellipse(-4 + eyeOffset, -1, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4 + eyeOffset, -1, 2.8, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawTurretEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  aimAngle = 0,
  isCharging = false,
  isSquished = false,
  squishRatio = 1
) {
  ctx.save();
  const centerX = x + width / 2;
  const baseY = y + height;
  ctx.translate(centerX, baseY);

  if (isSquished) {
    ctx.scale(1.3, Math.max(0.15, squishRatio * 0.25));
  }

  const hw = width / 2;
  const h = height;

  // Armored Pedestal Base
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(-hw + 2, -10, width - 4, 10, [3, 3, 2, 2]);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Turret Dome Housing
  const turretGrad = ctx.createLinearGradient(0, -h, 0, -8);
  turretGrad.addColorStop(0, isCharging ? '#fb923c' : '#ea580c');
  turretGrad.addColorStop(1, '#7c2d12');
  ctx.fillStyle = turretGrad;
  ctx.beginPath();
  ctx.roundRect(-hw + 4, -h + 4, width - 8, h - 12, 7);
  ctx.fill();
  ctx.strokeStyle = isCharging ? '#fed7aa' : '#f97316';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (!isSquished) {
    // Rotating Plasma Barrel
    ctx.save();
    ctx.translate(0, -h * 0.56);
    ctx.rotate(aimAngle);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(2, -4, hw + 6, 8);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(2, -4, hw + 6, 8);

    // Muzzle Glow
    ctx.fillStyle = isCharging ? '#fef08a' : '#f97316';
    ctx.beginPath();
    ctx.arc(hw + 7, 0, isCharging ? 4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Optical Sensor Lens
    ctx.fillStyle = isCharging ? '#fef08a' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -h * 0.56, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.restore();
}

export function drawSpikeballEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  spinAngle = 0
) {
  ctx.save();
  const cx = x + width / 2;
  const cy = y + height / 2;
  const r = Math.min(width, height) / 2;
  ctx.translate(cx, cy);
  ctx.rotate(spinAngle);

  // Outer Saw / Spike Teeth (8 spikes around perimeter)
  const teeth = 8;
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-3.5, -r * 0.65);
    ctx.lineTo(0, -r - 2);
    ctx.lineTo(3.5, -r * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Dark Crimson Armored Core
  const coreGrad = ctx.createRadialGradient(-2, -2, 2, 0, 0, r * 0.72);
  coreGrad.addColorStop(0, '#f43f5e');
  coreGrad.addColorStop(1, '#881337');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fda4af';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Inner hazard core
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawCoinVault(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  collected: number,
  total: number,
  isUnlocked: boolean,
  animTime = 0,
  isLockedPreviewOnly = false
) {
  ctx.save();
  const cx = x + width / 2;
  const cy = y + height / 2;

  // Aura glow when unlocked
  if (isUnlocked && !isLockedPreviewOnly) {
    ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
    ctx.shadowBlur = 16 + Math.sin(animTime * 6) * 5;
  }

  // Vault Outer Steel Frame
  const frameGrad = ctx.createLinearGradient(x, y, x + width, y + height);
  frameGrad.addColorStop(0, isUnlocked ? '#facc15' : '#475569');
  frameGrad.addColorStop(0.5, isUnlocked ? '#eab308' : '#334155');
  frameGrad.addColorStop(1, isUnlocked ? '#ca8a04' : '#1e293b');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 8);
  ctx.fill();

  ctx.strokeStyle = isUnlocked ? '#fef08a' : '#94a3b8';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.shadowBlur = 0;

  // Inner Door / Open Portal
  const pad = 6;
  if (isUnlocked && !isLockedPreviewOnly) {
    // Open Glowing Gold-Emerald Portal
    const portalGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, width * 0.55);
    portalGrad.addColorStop(0, '#fef9c3');
    portalGrad.addColorStop(0.55, '#facc15');
    portalGrad.addColorStop(1, '#10b981');
    ctx.fillStyle = portalGrad;
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, width - pad * 2, height - pad * 2, 5);
    ctx.fill();

    // Open Vault Door Edge on Left
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 2, y + 4, 5, height - 8);
  } else {
    // Sealed Armored Vault Door
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(x + pad, y + pad, width - pad * 2, height - pad * 2, 5);
    ctx.fill();

    // Vault Wheel Dial
    const dialR = Math.min(width, height) * 0.24;
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, dialR, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating spokes
    const dialAngle = animTime * 0.8;
    for (let i = 0; i < 4; i++) {
      const a = dialAngle + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2);
      ctx.lineTo(cx + Math.cos(a) * dialR, cy - 2 + Math.sin(a) * dialR);
      ctx.stroke();
    }

    // Padlock Icon in Center
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(cx - 5, cy - 4, 10, 8, 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy - 4, 3.2, Math.PI, 0);
    ctx.stroke();
  }

  // Progress / Status Pill above Vault
  if (!isLockedPreviewOnly) {
    const label = isUnlocked
      ? 'OPEN'
      : total > 0
      ? `${collected}/${total}`
      : 'VAULT';
    ctx.font = 'bold 10px monospace';
    const tw = ctx.measureText(label).width;
    const bw = Math.max(36, tw + 12);
    const bh = 16;
    const bx = cx - bw / 2;
    const by = y - bh - 6;

    ctx.fillStyle = isUnlocked ? 'rgba(16, 185, 129, 0.92)' : 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 5);
    ctx.fill();
    ctx.strokeStyle = isUnlocked ? '#6ee7b7' : '#facc15';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, by + bh / 2);
  }

  ctx.restore();
}

export type DragonBreathType = 'ice' | 'fire' | 'rock';

function resolveEggAccent(breathKind: DragonBreathType | 'random' | undefined, animSec: number) {
  if (breathKind === 'ice') {
    return { glow: '#38bdf8', core: '#bae6fd', shell: '#0f172a', accent: '#0284c7' };
  }
  if (breathKind === 'fire') {
    return { glow: '#f97316', core: '#fef08a', shell: '#291513', accent: '#dc2626' };
  }
  if (breathKind === 'rock') {
    return { glow: '#f59e0b', core: '#fde68a', shell: '#292524', accent: '#78716c' };
  }
  const cycle = Math.floor(animSec * 1.4) % 3;
  if (cycle === 0) return { glow: '#38bdf8', core: '#bae6fd', shell: '#1e1b4b', accent: '#0284c7' };
  if (cycle === 1) return { glow: '#f97316', core: '#fef08a', shell: '#291513', accent: '#ea580c' };
  return { glow: '#f59e0b', core: '#fde68a', shell: '#292524', accent: '#78716c' };
}

export function drawDragonEggEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  hatchProgress: number,
  breathKind: DragonBreathType | 'random' | undefined,
  animSec: number
) {
  const pal = resolveEggAccent(breathKind, animSec);
  const progress = Math.max(0, Math.min(1, hatchProgress));
  const shakeFreq = 8 + progress * 24;
  const wobbleRad = progress > 0.02 ? Math.sin(animSec * shakeFreq) * (0.03 + progress * 0.11) : 0;
  const cx = x + width / 2;
  const baseY = y + height;

  ctx.save();
  // Stone nest base
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.ellipse(cx, baseY - height * 0.12, width * 0.48, height * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.translate(cx, baseY - height * 0.14);
  ctx.rotate(wobbleRad);
  ctx.translate(-cx, -(baseY - height * 0.14));

  // Egg silhouette
  const eggTopY = y + 2;
  const eggMidY = y + height * 0.56;
  const eggBotY = baseY - height * 0.08;
  const halfW = width * 0.42;

  const eggGrad = ctx.createRadialGradient(
    cx - halfW * 0.25,
    y + height * 0.34,
    2,
    cx,
    eggMidY,
    Math.max(width, height) * 0.65
  );
  eggGrad.addColorStop(0, '#475569');
  eggGrad.addColorStop(0.55, pal.shell);
  eggGrad.addColorStop(1, '#090d16');

  ctx.fillStyle = eggGrad;
  ctx.beginPath();
  ctx.moveTo(cx, eggTopY);
  ctx.bezierCurveTo(cx + halfW * 0.9, eggTopY + height * 0.1, cx + halfW, eggMidY, cx + halfW * 0.72, eggBotY);
  ctx.quadraticCurveTo(cx, eggBotY + 4, cx - halfW * 0.72, eggBotY);
  ctx.bezierCurveTo(cx - halfW, eggMidY, cx - halfW * 0.9, eggTopY + height * 0.1, cx, eggTopY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = pal.glow;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Elemental scales / spots
  ctx.fillStyle = pal.accent;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.ellipse(cx - halfW * 0.34, y + height * 0.42, width * 0.11, height * 0.08, -0.3, 0, Math.PI * 2);
  ctx.ellipse(cx + halfW * 0.32, y + height * 0.58, width * 0.1, height * 0.07, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Hatching cracks radiating glow
  const pulse = 0.45 + 0.55 * Math.sin(animSec * 6);
  ctx.strokeStyle = progress > 0.2 ? pal.core : pal.glow;
  ctx.lineWidth = 1.5 + progress * 1.4;
  ctx.globalAlpha = 0.45 + progress * 0.55 * pulse;
  ctx.beginPath();
  ctx.moveTo(cx - halfW * 0.15, y + height * 0.26);
  ctx.lineTo(cx + halfW * 0.08, y + height * 0.39);
  ctx.lineTo(cx - halfW * 0.12, y + height * 0.52);
  ctx.lineTo(cx + halfW * 0.24, y + height * 0.65);
  if (progress > 0.45) {
    ctx.moveTo(cx + halfW * 0.08, y + height * 0.39);
    ctx.lineTo(cx + halfW * 0.42, y + height * 0.33);
    ctx.moveTo(cx - halfW * 0.12, y + height * 0.52);
    ctx.lineTo(cx - halfW * 0.46, y + height * 0.48);
  }
  ctx.stroke();

  ctx.restore();
}

export function drawDragonEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  facing: 'left' | 'right',
  breathKind: DragonBreathType,
  isAlert: boolean,
  isSquished: boolean,
  squishRatio: number,
  animSec: number
) {
  const pal =
    breathKind === 'ice'
      ? { body: '#0284c7', belly: '#bae6fd', wing: '#38bdf8', eye: '#e0f2fe', horn: '#7dd3fc' }
      : breathKind === 'rock'
      ? { body: '#57534e', belly: '#fde68a', wing: '#a8a29e', eye: '#fbbf24', horn: '#d6d3d1' }
      : { body: '#dc2626', belly: '#fde047', wing: '#f97316', eye: '#fef08a', horn: '#fca5a5' };

  const cx = x + width / 2;
  const by = y + height;

  ctx.save();
  ctx.translate(cx, by);
  ctx.scale(facing === 'left' ? -1 : 1, isSquished ? Math.max(0.2, squishRatio) : 1);

  const w = width;
  const h = height;
  const wingFlap = Math.sin(animSec * (isAlert ? 14 : 8)) * (h * 0.24);

  // Back Wing
  ctx.fillStyle = pal.wing;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-w * 0.1, -h * 0.62);
  ctx.lineTo(-w * 0.52, -h * 0.96 + wingFlap);
  ctx.lineTo(-w * 0.38, -h * 0.42 + wingFlap * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.moveTo(-w * 0.26, -h * 0.22);
  ctx.quadraticCurveTo(-w * 0.58, -h * 0.14, -w * 0.64, -h * 0.42);
  ctx.lineTo(-w * 0.48, -h * 0.34);
  ctx.quadraticCurveTo(-w * 0.42, -h * 0.26, -w * 0.22, -h * 0.34);
  ctx.closePath();
  ctx.fill();

  // Main Dragon Body
  ctx.fillStyle = pal.body;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-w * 0.34, -h * 0.72, w * 0.68, h * 0.62, Math.max(6, w * 0.18));
  ctx.fill();
  ctx.stroke();

  // Belly Crest
  ctx.fillStyle = pal.belly;
  ctx.beginPath();
  ctx.roundRect(-w * 0.04, -h * 0.56, w * 0.32, h * 0.36, 4);
  ctx.fill();

  // Snout / Head
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.roundRect(w * 0.08, -h * 0.88, w * 0.42, h * 0.36, 5);
  ctx.fill();
  ctx.stroke();

  // Horns
  ctx.fillStyle = pal.horn;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, -h * 0.84);
  ctx.lineTo(-w * 0.06, -h * 1.06);
  ctx.lineTo(w * 0.2, -h * 0.86);
  ctx.closePath();
  ctx.fill();

  // Eye
  ctx.fillStyle = pal.eye;
  ctx.beginPath();
  ctx.arc(w * 0.29, -h * 0.73, Math.max(2.2, w * 0.065), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(w * 0.31, -h * 0.73, Math.max(1.1, w * 0.03), 0, Math.PI * 2);
  ctx.fill();

  // Mouth glow when breathing/alert
  if (isAlert) {
    ctx.fillStyle = pal.belly;
    ctx.beginPath();
    ctx.arc(w * 0.49, -h * 0.64, Math.max(2.4, w * 0.075), 0, Math.PI * 2);
    ctx.fill();
  }

  // Front Wing
  ctx.fillStyle = pal.wing;
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, -h * 0.56);
  ctx.lineTo(-w * 0.48, -h * 0.82 - wingFlap * 0.65);
  ctx.lineTo(-w * 0.28, -h * 0.35 - wingFlap * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

