import { LevelElement } from '../types';

export const MOON_LIGHT_HILLS_THEME = 'Moon Light Hills';
export const MOON_LIGHT_HILLS_OUTLINE = '#090d16';

export function isMoonLightHillsTheme(name?: string | null): boolean {
  if (!name) return false;
  const normalized = name.trim().toLowerCase().replace(/\s+/g, ' ');
  return normalized === 'moon light hills' || normalized === 'moonlight hills';
}

export interface GrassPhysicsActor {
  x: number;
  y: number;
  width: number;
  height: number;
  vx?: number;
  vy?: number;
}

interface GrassBladeState {
  offsetX: number;
  baseHeight: number;
  bend: number;
  bendVel: number;
  press: number;
  pressVel: number;
  phase: number;
}

interface GrassBlockSim {
  key: string;
  width: number;
  lastStepSec: number;
  blades: GrassBladeState[];
}

const grassSimByBlock = new Map<string, GrassBlockSim>();
const MAX_CACHED_GRASS_BLOCKS = 600;

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getOrCreateGrassSim(elem: LevelElement, nowSec: number): GrassBlockSim {
  const simKey = `${elem.id}:${Math.round(elem.x)}:${Math.round(elem.y)}`;
  const existing = grassSimByBlock.get(simKey);
  if (existing && Math.abs(existing.width - elem.width) < 2) {
    return existing;
  }

  const spacing = 7;
  const count = Math.max(3, Math.floor((elem.width - 4) / spacing) + 1);
  const baseHash = hashString(elem.id || simKey);
  const blades: GrassBladeState[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const jitter = (seededRand(baseHash + i * 17) - 0.5) * 2.8;
    const offsetX = Math.max(3, Math.min(elem.width - 3, 4 + t * Math.max(1, elem.width - 8) + jitter));
    const baseHeight = 8.5 + seededRand(baseHash + i * 31) * 7.5;
    blades.push({
      offsetX,
      baseHeight,
      bend: 0,
      bendVel: 0,
      press: 0,
      pressVel: 0,
      phase: seededRand(baseHash + i * 53) * Math.PI * 2,
    });
  }

  if (grassSimByBlock.size >= MAX_CACHED_GRASS_BLOCKS) {
    const firstKey = grassSimByBlock.keys().next().value;
    if (firstKey) grassSimByBlock.delete(firstKey);
  }

  const sim: GrassBlockSim = {
    key: simKey,
    width: elem.width,
    lastStepSec: nowSec,
    blades,
  };
  grassSimByBlock.set(simKey, sim);
  return sim;
}

export function drawMoonLightHillsBackground(
  ctx: CanvasRenderingContext2D,
  canvasWidth: number,
  canvasHeight: number,
  parallaxX: number,
  alpha: number = 1,
  animSec: number = 0
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  // 1. Twinkling Night Stars (subtle continuous parallax across the entire map)
  const starTileW = 480;
  const starShift = ((parallaxX * 0.22) % starTileW + starTileW) % starTileW;
  for (let tx = -starTileW + starShift; tx < canvasWidth + starTileW; tx += starTileW) {
    for (let i = 0; i < 22; i++) {
      const sx = tx + seededRand(i * 19 + 3) * starTileW;
      if (sx < -10 || sx > canvasWidth + 10) continue;
      const sy = 14 + seededRand(i * 41 + 7) * (canvasHeight * 0.56);
      const twinkle = 0.45 + 0.55 * Math.sin(animSec * (1.8 + (i % 4) * 0.55) + i * 1.9);
      const r = i % 5 === 0 ? 2.2 : 1.35;
      ctx.fillStyle = i % 6 === 0 ? '#fef3c7' : '#e0f2fe';
      ctx.globalAlpha = alpha * (0.35 + twinkle * 0.65);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = alpha;

  // 2. Cartoony Crescent Moon with Black Outline & Moonlight Aura (drifts across sky as camera moves)
  const moonWrapW = Math.max(canvasWidth + 320, 1200);
  const moonRawX = canvasWidth * 0.18 + parallaxX * 0.14;
  const moonX = ((moonRawX % moonWrapW) + moonWrapW) % moonWrapW - 120;
  const moonY = Math.max(66, Math.min(115, canvasHeight * 0.16));
  const moonR = Math.max(24, Math.min(36, canvasHeight * 0.068));

  const moonAura = ctx.createRadialGradient(moonX, moonY, moonR * 0.25, moonX, moonY, moonR * 3.1);
  moonAura.addColorStop(0, 'rgba(254, 243, 199, 0.34)');
  moonAura.addColorStop(0.55, 'rgba(186, 230, 253, 0.12)');
  moonAura.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = moonAura;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.1, 0, Math.PI * 2);
  ctx.fill();

  // Sharp crescent path with clean bold black outline
  ctx.save();
  ctx.translate(moonX, moonY);
  ctx.rotate(-0.18);
  ctx.beginPath();
  ctx.arc(0, 0, moonR, Math.PI * 0.32, Math.PI * 1.68, false);
  ctx.bezierCurveTo(
    -moonR * 0.18,
    -moonR * 0.42,
    -moonR * 0.18,
    moonR * 0.42,
    Math.cos(Math.PI * 0.32) * moonR,
    Math.sin(Math.PI * 0.32) * moonR
  );
  ctx.closePath();
  ctx.fillStyle = '#fef3c7';
  ctx.fill();
  ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  // 3. Far Parallax Snow-Capped Mountains (0.6x parallaxX -> moves with player across whole map)
  const mtW = 240;
  const mtShift = ((parallaxX * 0.65) % mtW + mtW) % mtW;
  const horizonBase = canvasHeight;
  let mtIdx = Math.floor((-parallaxX * 0.65) / mtW) - 1;
  for (let mx = -mtW + mtShift; mx < canvasWidth + mtW; mx += mtW, mtIdx++) {
    const hScale = 0.85 + seededRand(Math.abs(mtIdx) * 13 + 5) * 0.42;
    const peakH = Math.min(canvasHeight * 0.56, 215 * hScale);
    const peakX = mx + mtW * 0.5;
    const peakY = horizonBase - peakH;
    const leftX = mx - 24;
    const rightX = mx + mtW + 24;

    // Main mountain slope
    ctx.beginPath();
    ctx.moveTo(leftX, horizonBase);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(rightX, horizonBase);
    ctx.closePath();
    ctx.fillStyle = '#334155';
    ctx.fill();

    // Right shaded cliff face
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(rightX, horizonBase);
    ctx.lineTo(peakX + 18, horizonBase);
    ctx.closePath();
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    // Cartoony zig-zag snow cap
    const snowDrop = peakH * 0.34;
    const leftSnowX = leftX + (peakX - leftX) * 0.66;
    const rightSnowX = rightX - (rightX - peakX) * 0.66;
    const snowBaseY = peakY + snowDrop;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(rightSnowX, snowBaseY);
    ctx.lineTo(peakX + (rightSnowX - peakX) * 0.55, snowBaseY - 12);
    ctx.lineTo(peakX + 4, snowBaseY + 6);
    ctx.lineTo(peakX - (peakX - leftSnowX) * 0.48, snowBaseY - 10);
    ctx.lineTo(leftSnowX, snowBaseY);
    ctx.closePath();
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();
    ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Bold black outline on mountain silhouette
    ctx.beginPath();
    ctx.moveTo(leftX, horizonBase);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(rightX, horizonBase);
    ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // 4. Rolling Back Green Hills (1.1x parallaxX)
  const backHillStep = 260;
  const backShift = ((parallaxX * 1.1) % backHillStep + backHillStep) % backHillStep;
  ctx.beginPath();
  ctx.moveTo(-backHillStep, canvasHeight);
  for (let hx = -backHillStep + backShift; hx <= canvasWidth + backHillStep; hx += 20) {
    const worldSample = hx - parallaxX * 1.1;
    const hy =
      canvasHeight -
      118 -
      Math.sin(worldSample * 0.011) * 34 -
      Math.cos(worldSample * 0.0055) * 18;
    ctx.lineTo(hx, hy);
  }
  ctx.lineTo(canvasWidth + backHillStep, canvasHeight);
  ctx.closePath();
  ctx.fillStyle = '#14532d';
  ctx.fill();
  ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 5. Foreground Rolling Hills + Cartoony Wildflowers (1.6x parallaxX)
  const foreShift = parallaxX * 1.65;
  ctx.beginPath();
  ctx.moveTo(-40, canvasHeight);
  for (let hx = -40; hx <= canvasWidth + 40; hx += 16) {
    const worldSample = hx - foreShift;
    const hy =
      canvasHeight -
      66 -
      Math.sin(worldSample * 0.015 + 1.2) * 24 -
      Math.cos(worldSample * 0.008) * 14;
    ctx.lineTo(hx, hy);
  }
  ctx.lineTo(canvasWidth + 40, canvasHeight);
  ctx.closePath();
  ctx.fillStyle = '#15803d';
  ctx.fill();
  ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Highlight band near crest of foreground hills
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, canvasHeight);
  for (let hx = -40; hx <= canvasWidth + 40; hx += 16) {
    const worldSample = hx - foreShift;
    const hy =
      canvasHeight -
      66 -
      Math.sin(worldSample * 0.015 + 1.2) * 24 -
      Math.cos(worldSample * 0.008) * 14;
    ctx.lineTo(hx, hy);
  }
  ctx.lineTo(canvasWidth + 40, canvasHeight);
  ctx.closePath();
  ctx.clip();
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.35)';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.restore();

  // Small cartoony outlined flowers dotted along the foreground hills
  const flowerSpan = 96;
  const flowerBaseIdx = Math.floor(-foreShift / flowerSpan) - 1;
  const flowerEndIdx = Math.ceil((canvasWidth - foreShift) / flowerSpan) + 1;
  const petalColors = ['#fde047', '#f472b6', '#38bdf8', '#ffffff', '#fb923c'];
  for (let fi = flowerBaseIdx; fi <= flowerEndIdx; fi++) {
    if (Math.abs(fi * 7 + 3) % 3 === 0) continue; // gentle natural clustering
    const worldFx = fi * flowerSpan + seededRand(Math.abs(fi) * 29 + 11) * 58;
    const screenFx = worldFx + foreShift;
    if (screenFx < -20 || screenFx > canvasWidth + 20) continue;
    const hillCrestY =
      canvasHeight -
      66 -
      Math.sin(worldFx * 0.015 + 1.2) * 24 -
      Math.cos(worldFx * 0.008) * 14;
    const depthOffset = 10 + seededRand(Math.abs(fi) * 43 + 17) * 28;
    const fy = hillCrestY + depthOffset;
    if (fy >= canvasHeight - 4) continue;
    const stemSway = Math.sin(animSec * 2.1 + fi * 1.4) * 1.8;

    // Stem
    ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(screenFx, fy);
    ctx.lineTo(screenFx + stemSway, fy - 9);
    ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(screenFx, fy);
    ctx.lineTo(screenFx + stemSway, fy - 9);
    ctx.stroke();

    // Cartoony petals with crisp black outline
    const fx = screenFx + stemSway;
    const headY = fy - 10;
    const col = petalColors[Math.abs(fi) % petalColors.length];
    ctx.fillStyle = col;
    ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = 1.4;
    for (let p = 0; p < 5; p++) {
      const ang = (Math.PI * 2 * p) / 5 + 0.3;
      const px = fx + Math.cos(ang) * 3.1;
      const py = headY + Math.sin(ang) * 3.1;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(fx, headY, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Subtle moonlight fireflies floating softly in the night air
  const fireflyCount = 12;
  for (let i = 0; i < fireflyCount; i++) {
    const fWorldX = (i * 155 + animSec * 14 * (i % 2 === 0 ? 1 : -0.7));
    const sx = ((fWorldX + parallaxX * 1.9) % (canvasWidth + 80) + (canvasWidth + 80)) % (canvasWidth + 80) - 40;
    const sy = canvasHeight * (0.28 + seededRand(i * 71) * 0.62) + Math.sin(animSec * 1.8 + i) * 14;
    const glow = 0.35 + 0.65 * Math.abs(Math.sin(animSec * 2.4 + i * 2.1));
    ctx.fillStyle = `rgba(254, 240, 138, ${(0.48 * glow).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.85 * glow).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function stepAndDrawMoonLightHillsGroundOrGrass(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  opts: {
    isGrass: boolean;
    actors?: GrassPhysicsActor[];
    animSec?: number;
    simplifyDetail?: boolean;
  }
): void {
  const { isGrass, actors = [], animSec = 0, simplifyDetail = false } = opts;
  const { x, y, width: w, height: h } = elem;

  ctx.save();

  // 1. Wavy Horizontal Earth Strata Body (inspired by Reference Image 1)
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = '#b87333';
  ctx.fillRect(x, y, w, h);

  const bandStep = 14;
  const amp = 3.6;
  const freq = 0.055;
  const stepX = simplifyDetail ? 16 : 8;

  for (let row = 0; row * bandStep < h + bandStep * 2; row++) {
    const baseY = y + row * bandStep + 8;
    const phase = row * 1.15;
    const isLightBand = row % 2 === 1;

    ctx.beginPath();
    for (let dx = 0; dx <= w + stepX; dx += stepX) {
      const clampedDx = Math.min(w, dx);
      const wy = baseY + Math.sin((x + clampedDx) * freq + phase) * amp;
      if (dx === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x + clampedDx, wy);
    }

    if (isLightBand) {
      // Draw wavy golden-ochre strata band with crisp cartoony wave contour lines
      ctx.lineTo(x + w, baseY + bandStep + amp + 4);
      ctx.lineTo(x, baseY + bandStep + amp + 4);
      ctx.closePath();
      ctx.fillStyle = '#e6b35a';
      ctx.fill();
    } else {
      ctx.lineTo(x + w, baseY + bandStep + amp + 4);
      ctx.lineTo(x, baseY + bandStep + amp + 4);
      ctx.closePath();
      ctx.fillStyle = '#b87333';
      ctx.fill();
    }

    // Crisp wavy strata seam line
    ctx.beginPath();
    for (let dx = 0; dx <= w + stepX; dx += stepX) {
      const clampedDx = Math.min(w, dx);
      const wy = baseY + Math.sin((x + clampedDx) * freq + phase) * amp;
      if (dx === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x + clampedDx, wy);
    }
    ctx.strokeStyle = '#6b3f16';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Subtle top bevel on pure ground (dirt-only) blocks
  if (!isGrass) {
    ctx.fillStyle = 'rgba(255, 237, 213, 0.18)';
    ctx.fillRect(x, y, w, 4);
  }

  ctx.restore();

  // 2. Serrated Grass Cap + Shadow Overhang + Physics Grass Blades
  if (isGrass) {
    const lipBaseH = Math.min(h * 0.42, 13);
    const toothW = 11;
    const teethCount = Math.max(2, Math.round(w / toothW));
    const stepT = w / teethCount;

    // Dark overhang shadow cast onto the wavy earth right below the grass lip
    ctx.beginPath();
    ctx.moveTo(x, y + lipBaseH + 5);
    for (let i = 0; i < teethCount; i++) {
      const tx = x + i * stepT;
      const midX = tx + stepT * 0.5;
      const nextX = tx + stepT;
      const toothDrop = 5 + ((i * 7) % 4);
      ctx.lineTo(midX, y + lipBaseH + toothDrop + 4);
      ctx.lineTo(nextX, y + lipBaseH + 3.5);
    }
    ctx.lineTo(x + w, y);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(9, 13, 22, 0.34)';
    ctx.fill();

    // Main vibrant cartoony green turf with serrated scalloped overhang
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + lipBaseH);
    for (let i = teethCount - 1; i >= 0; i--) {
      const tx = x + i * stepT;
      const midX = tx + stepT * 0.5;
      const toothDrop = 5 + ((i * 7) % 4);
      ctx.quadraticCurveTo(midX + stepT * 0.2, y + lipBaseH + toothDrop * 0.75, midX, y + lipBaseH + toothDrop);
      ctx.quadraticCurveTo(midX - stepT * 0.2, y + lipBaseH + toothDrop * 0.75, tx, y + lipBaseH);
    }
    ctx.closePath();
    ctx.fillStyle = '#22c55e';
    ctx.fill();

    // Bright upper highlight & dark shaded bottom lip inside turf
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(x, y, w, Math.max(3, lipBaseH * 0.38));
    ctx.fillStyle = '#15803d';
    ctx.fillRect(x, y + lipBaseH - 2, w, 12);
    ctx.restore();

    // Bold black outline around serrated grass cap
    ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 3. Spring-Damper Physics Grass Blades Along the Top Edge
    const sim = getOrCreateGrassSim(elem, animSec);
    const rawDt = sim.lastStepSec > 0 ? animSec - sim.lastStepSec : 1 / 60;
    const dt = Math.max(0.001, Math.min(0.05, rawDt > 0 ? rawDt : 1 / 60));
    sim.lastStepSec = animSec;

    const springK = 145;
    const damping = 11.5;
    const pressK = 175;
    const pressDamp = 13.5;

    for (let i = 0; i < sim.blades.length; i++) {
      const b = sim.blades[i];
      const worldBx = x + b.offsetX;

      // Ambient animated wind wave traveling across the hills
      const windWave =
        Math.sin(worldBx * 0.028 + animSec * 2.7 + b.phase * 0.35) * 3.8 +
        Math.cos(worldBx * 0.065 - animSec * 4.3 + b.phase) * 1.9;
      let targetBend = windWave;
      let targetPress = 0;

      // Physical reaction to player, pets, enemies, peers, and crates standing/landing/moving over the blade
      for (let a = 0; a < actors.length; a++) {
        const actor = actors[a];
        const aLeft = actor.x - 6;
        const aRight = actor.x + actor.width + 6;
        if (worldBx < aLeft || worldBx > aRight) continue;

        const aBottom = actor.y + actor.height;
        if (aBottom >= y - 10 && aBottom <= y + 18) {
          const aCenterX = actor.x + actor.width * 0.5;
          const halfSpan = actor.width * 0.5 + 6;
          const distRatio = Math.min(1, Math.abs(worldBx - aCenterX) / Math.max(1, halfSpan));
          const footWeight = Math.max(0, 1 - distRatio * distRatio);
          if (footWeight > 0) {
            targetPress = Math.max(targetPress, 0.72 + footWeight * 0.28);
            const pushDir = worldBx >= aCenterX ? 1 : -1;
            const vxBoost = (actor.vx ?? 0) * 1.6;
            targetBend += pushDir * (7.5 * footWeight) + vxBoost;
          }
        }
      }

      // Advance damped spring physics
      const bendAcc = (targetBend - b.bend) * springK - b.bendVel * damping;
      b.bendVel += bendAcc * dt;
      b.bend += b.bendVel * dt;

      const pressAcc = (targetPress - b.press) * pressK - b.pressVel * pressDamp;
      b.pressVel += pressAcc * dt;
      b.press = Math.max(0, Math.min(1.05, b.press + b.pressVel * dt));

      // Render tapered cartoony grass blade with crisp black outline
      const squashFactor = Math.max(0.2, 1 - b.press * 0.78);
      const bladeH = b.baseHeight * squashFactor;
      const tipX = worldBx + b.bend * (0.65 + b.press * 0.65);
      const tipY = y - bladeH + b.press * 2.4;
      const halfBaseW = 2.4;

      ctx.beginPath();
      ctx.moveTo(worldBx - halfBaseW, y + 1);
      ctx.quadraticCurveTo(
        worldBx + b.bend * 0.25 - 1.1,
        y - bladeH * 0.55,
        tipX,
        tipY
      );
      ctx.quadraticCurveTo(
        worldBx + b.bend * 0.25 + 1.1,
        y - bladeH * 0.55,
        worldBx + halfBaseW,
        y + 1
      );
      ctx.closePath();

      ctx.fillStyle = i % 3 === 0 ? '#4ade80' : '#22c55e';
      ctx.fill();
      ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  // 4. Bold Outer Black Block Outline
  ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x, y, w, h);

  ctx.restore();
}

export function drawMoonLightHillsPlatform(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement,
  opts: {
    isMoving?: boolean;
    isFalling?: boolean;
    isCrumble?: boolean;
    isBroken?: boolean;
    isShaking?: boolean;
    initialX?: number;
    initialY?: number;
    shakeX?: number;
    shakeY?: number;
    opacity?: number;
    moveAxis?: 'horizontal' | 'vertical';
  } = {}
): void {
  const {
    isMoving = false,
    isFalling = false,
    isCrumble = false,
    isBroken = false,
    isShaking = false,
    initialX = elem.x,
    initialY = elem.y,
    shakeX = 0,
    shakeY = 0,
    opacity = 1,
    moveAxis = 'horizontal',
  } = opts;

  if (isBroken) {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(initialX, initialY, elem.width, elem.height);
    ctx.restore();
    return;
  }

  const dx = elem.x + shakeX;
  const dy = elem.y + shakeY;
  const { width: w, height: h } = elem;
  const radius = Math.min(5, h * 0.28);

  ctx.save();
  ctx.globalAlpha = opacity;

  // Main cartoony riveted steel beam (matching sketch 3 "steel")
  ctx.beginPath();
  ctx.roundRect(dx, dy, w, h, radius);
  ctx.fillStyle = isCrumble
    ? isShaking
      ? '#475569'
      : '#5b6575'
    : isFalling
    ? isShaking
      ? '#b45309'
      : '#64748b'
    : '#64748b';
  ctx.fill();

  // Top metallic highlight & bottom bevel inside beam
  ctx.save();
  ctx.clip();
  ctx.fillStyle = isFalling ? '#fbbf24' : '#94a3b8';
  ctx.fillRect(dx, dy, w, Math.max(4, Math.min(6, h * 0.26)));
  ctx.fillStyle = '#334155';
  ctx.fillRect(dx, dy + h - Math.max(4, h * 0.25), w, Math.max(4, h * 0.25));

  // Brushed diagonal metallic panel seam
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(dx + w * 0.28, dy);
  ctx.lineTo(dx + w * 0.38, dy);
  ctx.lineTo(dx + w * 0.3, dy + h);
  ctx.lineTo(dx + w * 0.2, dy + h);
  ctx.closePath();
  ctx.fill();

  if (isFalling) {
    ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
    for (let sx = -h; sx < w + h; sx += 18) {
      ctx.beginPath();
      ctx.moveTo(dx + sx, dy + h);
      ctx.lineTo(dx + sx + 8, dy + h);
      ctx.lineTo(dx + sx + 16, dy);
      ctx.lineTo(dx + sx + 8, dy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Crisp black outer outline
  ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(dx, dy, w, h, radius);
  ctx.stroke();

  // Steel corner rivets (matching sketch 3 "o====o")
  const rivetR = Math.max(2.1, Math.min(3.4, h * 0.16));
  const rivetOffset = Math.max(7, Math.min(11, w * 0.12));
  const cy = dy + h * 0.5;
  const rivetXs =
    w >= 96
      ? [dx + rivetOffset, dx + w * 0.5, dx + w - rivetOffset]
      : [dx + rivetOffset, dx + w - rivetOffset];
  for (const rx of rivetXs) {
    if (isMoving && Math.abs(rx - (dx + w * 0.5)) < 8) continue;
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(rx, cy, rivetR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cracks for crumble tiles
  if (isCrumble) {
    ctx.strokeStyle = isShaking ? '#f59e0b' : MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = isShaking ? 2.2 : 1.8;
    const midX = dx + w * 0.5;
    ctx.beginPath();
    ctx.moveTo(midX - 6, dy + 2);
    ctx.lineTo(midX, dy + h * 0.45);
    ctx.lineTo(midX - 5, dy + h * 0.72);
    ctx.lineTo(midX + 4, dy + h - 2);
    ctx.moveTo(midX, dy + h * 0.45);
    ctx.lineTo(midX + 12, dy + h * 0.62);
    ctx.stroke();
  }

  // Directional chevrons for moving steel platform
  if (isMoving) {
    const midX = dx + w * 0.5;
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (moveAxis === 'vertical') {
      ctx.moveTo(midX - 5, cy - 2);
      ctx.lineTo(midX, cy - 7);
      ctx.lineTo(midX + 5, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(midX - 5, cy + 2);
      ctx.lineTo(midX, cy + 7);
      ctx.lineTo(midX + 5, cy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.moveTo(midX - 10, cy);
      ctx.lineTo(midX - 4, cy - 4.5);
      ctx.lineTo(midX - 4, cy + 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(midX + 10, cy);
      ctx.lineTo(midX + 4, cy - 4.5);
      ctx.lineTo(midX + 4, cy + 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawMoonLightHillsStoneBlock(
  ctx: CanvasRenderingContext2D,
  elem: LevelElement
): void {
  const { x, y, width: w, height: h } = elem;
  ctx.save();

  // Chiseled dark slate cliff facets (inspired by Reference Image 2)
  ctx.fillStyle = '#4b5158';
  ctx.fillRect(x, y, w, h);

  // Shaded right cliff face
  ctx.fillStyle = '#373c42';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.56, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w * 0.44, y + h);
  ctx.lineTo(x + w * 0.5, y + h * 0.48);
  ctx.closePath();
  ctx.fill();

  // Upper-left chiseled rock bevel highlight
  ctx.fillStyle = '#646e7a';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w * 0.56, y);
  ctx.lineTo(x + w * 0.42, y + h * 0.34);
  ctx.lineTo(x + w * 0.16, y + h * 0.44);
  ctx.lineTo(x, y + h * 0.25);
  ctx.closePath();
  ctx.fill();

  // Angular cliff seam lines with bold cartoony black outlines
  ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.56, y);
  ctx.lineTo(x + w * 0.46, y + h * 0.42);
  ctx.lineTo(x + w * 0.44, y + h);
  ctx.moveTo(x + w * 0.46, y + h * 0.42);
  ctx.lineTo(x + w * 0.16, y + h * 0.44);
  ctx.lineTo(x, y + h * 0.62);
  ctx.moveTo(x + w * 0.46, y + h * 0.42);
  ctx.lineTo(x + w * 0.82, y + h * 0.55);
  ctx.lineTo(x + w, y + h * 0.7);
  ctx.stroke();

  // Thick black outer block outline
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}
