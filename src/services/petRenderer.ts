import { PetEggId } from '../types';
import { getEggById, getPetById } from './petCatalog';

function ellipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot = 0
) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
}

function drawEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  pupilColor = '#0f172a',
  glow = false
) {
  ctx.save();
  if (glow) {
    ctx.shadowColor = pupilColor;
    ctx.shadowBlur = 5;
  }
  ctx.fillStyle = glow ? pupilColor : '#ffffff';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  if (!glow) {
    ctx.fillStyle = pupilColor;
    ctx.beginPath();
    ctx.arc(x + r * 0.22, y, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x - r * 0.18, y - r * 0.25, r * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSantaHat(ctx: CanvasRenderingContext2D, cx: number, topY: number, scale: number) {
  ctx.save();
  ctx.translate(cx, topY);
  ctx.scale(scale, scale);

  // Red pointed cap
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-8, 1);
  ctx.quadraticCurveTo(-2, -13, 8, -9);
  ctx.quadraticCurveTo(6, -2, 8, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White fluffy brim
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(-9.5, -1.5, 19, 4.5, 2.2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Pom-pom
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(8.5, -9, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPilgrimCollar(ctx: CanvasRenderingContext2D, cx: number, y: number, w: number) {
  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.45, y - 2);
  ctx.lineTo(cx + w * 0.45, y - 2);
  ctx.lineTo(cx + w * 0.55, y + 4);
  ctx.lineTo(cx + 1, y + 2);
  ctx.lineTo(cx, y + 6);
  ctx.lineTo(cx - 1, y + 2);
  ctx.lineTo(cx - w * 0.55, y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawQuadrupedPet(
  ctx: CanvasRenderingContext2D,
  opts: {
    bodyColor: string;
    bellyColor: string;
    earColor: string;
    snoutColor: string;
    tailStyle: 'bushy' | 'long' | 'bob' | 'curved';
    earShape: 'pointed' | 'round' | 'floppy' | 'tall';
    lavaCracks?: boolean;
    santaHat?: boolean;
    pilgrimCollar?: boolean;
    antlers?: boolean;
    redNose?: boolean;
    maneColor?: string;
    glowEyes?: boolean;
    eyeColor?: string;
    matrixStyle?: boolean;
    tigerStripes?: boolean;
    earTufts?: boolean;
    grandAntlers?: boolean;
    size: number;
    timeSec: number;
  }
) {
  const s = opts.size / 36;
  const step = Math.sin(opts.timeSec * 8) * 1.4;
  ctx.save();
  ctx.scale(s, s);

  // Tail
  ctx.save();
  ctx.fillStyle = opts.earColor;
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 1.2;
  if (opts.tailStyle === 'bushy') {
    ctx.translate(-11, 2);
    ctx.rotate(-0.45 + Math.sin(opts.timeSec * 5) * 0.15);
    ellipse(ctx, -4, -1, 7, 3.6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = opts.bellyColor;
    ellipse(ctx, -8, -1, 2.8, 2.2);
    ctx.fill();
  } else if (opts.tailStyle === 'long') {
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.quadraticCurveTo(-17, -4 + Math.sin(opts.timeSec * 6) * 2, -14, -10);
    ctx.lineWidth = 3;
    ctx.strokeStyle = opts.bodyColor;
    ctx.lineCap = 'round';
    ctx.stroke();
  } else if (opts.tailStyle === 'bob') {
    ctx.fillStyle = opts.bellyColor;
    ctx.beginPath();
    ctx.arc(-11.5, 2.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-9, 1);
    ctx.quadraticCurveTo(-15, -5, -12, -9);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = opts.bodyColor;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // Back legs
  ctx.fillStyle = opts.earColor;
  ctx.beginPath();
  ctx.roundRect(-8, 6 + step * 0.5, 4, 7.5, 2);
  ctx.roundRect(3, 6 - step * 0.5, 4, 7.5, 2);
  ctx.fill();

  // Body
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 1.3;
  ellipse(ctx, -1.5, 3, 10.5, 7.2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = opts.bellyColor;
  ellipse(ctx, 1, 5.5, 6.5, 3.8);
  ctx.fill();

  // Front legs
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = 'rgba(15,23,42,0.5)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-6.5, 7 - step * 0.5, 4.2, 7.5, 2);
  ctx.roundRect(4.5, 7 + step * 0.5, 4.2, 7.5, 2);
  ctx.fill();
  ctx.stroke();

  if (opts.maneColor) {
    ctx.fillStyle = opts.maneColor;
    ellipse(ctx, 2, -2, 6, 7.5, -0.35);
    ctx.fill();
  }

  if (opts.lavaCracks) {
    ctx.save();
    ctx.strokeStyle = '#fb923c';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 4;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-7, 1);
    ctx.lineTo(-3, 4);
    ctx.lineTo(1, 1);
    ctx.moveTo(-4, 4);
    ctx.lineTo(-2, 7);
    ctx.stroke();
    ctx.restore();
  }

  if (opts.pilgrimCollar) {
    drawPilgrimCollar(ctx, 6, 3.5, 11);
  }

  if (opts.matrixStyle) {
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.shadowColor = '#22c55e';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.25;
    if (opts.tigerStripes) {
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(-4, 5);
      ctx.moveTo(-1, -3);
      ctx.lineTo(0, 6);
      ctx.moveTo(4, -2);
      ctx.lineTo(5, 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-8, 2);
      ctx.lineTo(-2, 2);
      ctx.lineTo(1, 5);
      ctx.lineTo(5, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Head
  const headX = 7.5;
  const headY = -4.5;

  // Ears / Antlers
  if (opts.antlers || opts.grandAntlers) {
    ctx.save();
    ctx.strokeStyle = opts.matrixStyle ? '#4ade80' : '#fde68a';
    if (opts.matrixStyle) {
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 6;
    }
    ctx.lineWidth = opts.grandAntlers ? 2.2 : 2;
    ctx.lineCap = 'round';
    // Back antler
    ctx.beginPath();
    ctx.moveTo(headX - 2, headY - 6);
    ctx.lineTo(headX - 5, headY - (opts.grandAntlers ? 17 : 14));
    ctx.moveTo(headX - 3, headY - 10);
    ctx.lineTo(headX - 8, headY - 13);
    // Front antler
    ctx.moveTo(headX + 2, headY - 6);
    ctx.lineTo(headX + 4, headY - (opts.grandAntlers ? 18 : 15));
    ctx.moveTo(headX + 2.5, headY - 11);
    ctx.lineTo(headX + 7, headY - 14);
    if (opts.grandAntlers) {
      ctx.moveTo(headX + 3, headY - 15);
      ctx.lineTo(headX + 1, headY - 19);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = opts.earColor;
  ctx.strokeStyle = opts.matrixStyle ? '#4ade80' : 'rgba(15,23,42,0.5)';
  ctx.lineWidth = opts.matrixStyle ? 1.2 : 1.1;
  if (opts.earShape === 'pointed') {
    ctx.beginPath();
    ctx.moveTo(headX - 5, headY - 4);
    ctx.lineTo(headX - 7, headY - 12);
    ctx.lineTo(headX - 1, headY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(headX, headY - 5);
    ctx.lineTo(headX + 3, headY - 12.5);
    ctx.lineTo(headX + 5, headY - 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (opts.earTufts) {
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(headX - 7, headY - 12);
      ctx.lineTo(headX - 8.5, headY - 16);
      ctx.moveTo(headX + 3, headY - 12.5);
      ctx.lineTo(headX + 4.5, headY - 16.5);
      ctx.stroke();
    }
  } else if (opts.earShape === 'tall') {
    ellipse(ctx, headX - 2.5, headY - 10, 2.3, 6.2, -0.2);
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, headX + 2, headY - 10.5, 2.3, 6.5, 0.15);
    ctx.fill();
    ctx.stroke();
  } else if (opts.earShape === 'round') {
    ctx.beginPath();
    ctx.arc(headX - 4.5, headY - 5.5, 3, 0, Math.PI * 2);
    ctx.arc(headX + 3.5, headY - 5.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ellipse(ctx, headX - 5, headY - 1, 2.6, 5.2, 0.25);
    ctx.fill();
    ctx.stroke();
  }

  // Head circle
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = opts.matrixStyle ? '#4ade80' : 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 1.3;
  ellipse(ctx, headX, headY, 7.2, 6.4);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.fillStyle = opts.snoutColor;
  ellipse(ctx, headX + 5.2, headY + 1.6, 4.3, 3.1);
  ctx.fill();

  // Nose
  if (opts.redNose) {
    ctx.save();
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(headX + 8.6, headY + 0.6, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(headX + 8.2, headY + 0.6, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eye
  drawEye(
    ctx,
    headX + 2.2,
    headY - 1.5,
    2.2,
    opts.eyeColor || '#0f172a',
    Boolean(opts.glowEyes)
  );

  if (opts.santaHat) {
    drawSantaHat(ctx, headX - 0.5, headY - 6.2, 0.72);
  }

  ctx.restore();
}

function drawBirdPet(
  ctx: CanvasRenderingContext2D,
  opts: {
    bodyColor: string;
    wingColor: string;
    bellyColor: string;
    beakColor: string;
    headColor?: string;
    crestColor?: string;
    bigBeak?: boolean;
    snood?: boolean;
    fanTail?: boolean;
    golden?: boolean;
    flameWings?: boolean;
    matrixGlow?: boolean;
    size: number;
    timeSec: number;
  }
) {
  const s = opts.size / 36;
  const flap = Math.sin(opts.timeSec * 12) * 0.45;
  ctx.save();
  ctx.scale(s, s);

  // Turkey fanned tail feathers
  if (opts.fanTail) {
    const featherColors = opts.golden
      ? ['#fef08a', '#facc15', '#eab308', '#ca8a04', '#fde047']
      : ['#dc2626', '#f97316', '#facc15', '#92400e', '#ea580c'];
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.translate(-5, 2);
      ctx.rotate(-0.65 + i * 0.25);
      ctx.fillStyle = featherColors[i + 2];
      ctx.strokeStyle = 'rgba(15,23,42,0.45)';
      ctx.lineWidth = 0.9;
      ellipse(ctx, -6, 0, 7.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Legs if ground bird, otherwise tucked
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-1, 8);
  ctx.lineTo(-2, 13);
  ctx.moveTo(3, 8);
  ctx.lineTo(3, 13);
  ctx.stroke();

  // Tail (if not fanned)
  if (!opts.fanTail) {
    ctx.fillStyle = opts.wingColor;
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.lineTo(-15, -2);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Body
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 1.3;
  ellipse(ctx, 0, 2, 9.5, 7.5);
  ctx.fill();
  ctx.stroke();

  // Chest
  ctx.fillStyle = opts.bellyColor;
  ellipse(ctx, 3, 3.5, 5.2, 4.5);
  ctx.fill();

  // Head
  ctx.fillStyle = opts.headColor || opts.bodyColor;
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(6.5, -5.5, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crest
  if (opts.crestColor) {
    ctx.fillStyle = opts.crestColor;
    ctx.beginPath();
    ctx.moveTo(4, -10.5);
    ctx.quadraticCurveTo(1, -15, -2, -12.5);
    ctx.quadraticCurveTo(3, -10, 6.5, -10.5);
    ctx.fill();
  }

  // Wing
  ctx.save();
  ctx.translate(-1, 1);
  ctx.rotate(flap);
  if (opts.flameWings || opts.matrixGlow) {
    ctx.shadowColor = opts.matrixGlow ? '#22c55e' : '#f97316';
    ctx.shadowBlur = 7;
  }
  ctx.fillStyle = opts.wingColor;
  ctx.strokeStyle = opts.matrixGlow ? '#4ade80' : 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 1.1;
  ellipse(ctx, -2, -2, 6.8, 3.8, -0.35);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Beak
  if (opts.bigBeak) {
    // Toucan oversized colorful bill
    const grad = ctx.createLinearGradient(10, -8, 20, -4);
    grad.addColorStop(0, '#facc15');
    grad.addColorStop(0.6, '#f97316');
    grad.addColorStop(1, '#dc2626');
    ctx.fillStyle = grad;
    ctx.strokeStyle = 'rgba(15,23,42,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(10, -8.5);
    ctx.quadraticCurveTo(20, -8, 19.5, -2.5);
    ctx.lineTo(10, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = opts.beakColor;
    ctx.beginPath();
    ctx.moveTo(11, -7);
    ctx.lineTo(16.5, -5);
    ctx.lineTo(11, -3);
    ctx.closePath();
    ctx.fill();
  }

  if (opts.snood) {
    ctx.fillStyle = '#dc2626';
    ellipse(ctx, 11.2, -2, 1.5, 3);
    ctx.fill();
  }

  drawEye(
    ctx,
    8,
    -6.5,
    2,
    opts.matrixGlow ? '#4ade80' : opts.flameWings ? '#fef08a' : '#0f172a',
    Boolean(opts.flameWings || opts.matrixGlow)
  );

  ctx.restore();
}

function drawDragonOrReptilePet(
  ctx: CanvasRenderingContext2D,
  opts: {
    bodyColor: string;
    bellyColor: string;
    ridgeColor: string;
    winged?: boolean;
    lavaGlow?: boolean;
    matrixGlow?: boolean;
    size: number;
    timeSec: number;
  }
) {
  const s = opts.size / 36;
  const flap = Math.sin(opts.timeSec * 10) * 0.35;
  ctx.save();
  ctx.scale(s, s);

  // Tail
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = opts.matrixGlow ? '#4ade80' : 'rgba(15,23,42,0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, 4);
  ctx.quadraticCurveTo(-16, 6, -17, -1);
  ctx.lineTo(-13, -1);
  ctx.quadraticCurveTo(-12, 2, -6, 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (opts.winged) {
    ctx.save();
    ctx.translate(-2, -1);
    ctx.rotate(-0.35 + flap);
    if (opts.matrixGlow) {
      ctx.shadowColor = '#22c55e';
      ctx.shadowBlur = 7;
    }
    ctx.fillStyle = opts.ridgeColor;
    ctx.strokeStyle = opts.matrixGlow ? '#86efac' : 'rgba(15,23,42,0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -13);
    ctx.lineTo(-3, -10);
    ctx.lineTo(3, -12);
    ctx.lineTo(4, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Legs
  ctx.fillStyle = opts.bodyColor;
  ctx.beginPath();
  ctx.roundRect(-7, 7, 4, 6, 2);
  ctx.roundRect(3, 7, 4, 6, 2);
  ctx.fill();

  // Body
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = opts.matrixGlow ? '#4ade80' : 'rgba(15,23,42,0.6)';
  ctx.lineWidth = 1.3;
  ellipse(ctx, -1, 4, 10, 6);
  ctx.fill();
  ctx.stroke();

  // Scales / Belly
  ctx.fillStyle = opts.bellyColor;
  ellipse(ctx, 1, 6.2, 6.5, 3);
  ctx.fill();

  // Dorsal Spikes
  ctx.fillStyle = opts.ridgeColor;
  for (let i = -2; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 3.5 - 2, -1.5);
    ctx.lineTo(i * 3.5, -5.5);
    ctx.lineTo(i * 3.5 + 2, -1.5);
    ctx.fill();
  }

  if (opts.lavaGlow || opts.matrixGlow) {
    ctx.save();
    ctx.strokeStyle = opts.matrixGlow ? '#4ade80' : '#fb923c';
    ctx.shadowColor = opts.matrixGlow ? '#22c55e' : '#f97316';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, 3);
    ctx.lineTo(-1, 5);
    ctx.lineTo(4, 2);
    ctx.stroke();
    ctx.restore();
  }

  // Head / Jaw
  const hx = 7.5;
  const hy = opts.winged ? -4.5 : 0;
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = opts.matrixGlow ? '#4ade80' : 'rgba(15,23,42,0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(hx - 5, hy - 5, 16, 8.5, 3.5);
  ctx.fill();
  ctx.stroke();

  // Horns if dragon
  if (opts.winged) {
    ctx.fillStyle = opts.matrixGlow ? '#86efac' : '#fde68a';
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - 5);
    ctx.lineTo(hx - 6, hy - 12);
    ctx.lineTo(hx + 1, hy - 5);
    ctx.fill();
  } else {
    // Croc teeth
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(hx + 5, hy + 3);
    ctx.lineTo(hx + 6.5, hy + 5.2);
    ctx.lineTo(hx + 8, hy + 3);
    ctx.fill();
  }

  drawEye(
    ctx,
    hx + 2,
    hy - 1.5,
    2.1,
    opts.matrixGlow ? '#4ade80' : opts.lavaGlow ? '#fef08a' : '#facc15',
    Boolean(opts.lavaGlow || opts.matrixGlow)
  );

  ctx.restore();
}

function drawOceanPet(
  ctx: CanvasRenderingContext2D,
  petId: string,
  size: number,
  timeSec: number
) {
  const s = size / 36;
  const swimBob = Math.sin(timeSec * 6) * 0.08;
  ctx.save();
  ctx.scale(s, s);
  ctx.rotate(swimBob);

  if (petId === 'shark' || petId === 'lava_shark' || petId === 'matrix_shark') {
    const isLava = petId === 'lava_shark';
    const isMatrix = petId === 'matrix_shark';
    const body = isMatrix ? '#022c22' : isLava ? '#3f3f46' : '#64748b';
    const belly = isMatrix ? '#10b981' : isLava ? '#fb923c' : '#f1f5f9';
    const fin = isMatrix ? '#065f46' : isLava ? '#ef4444' : '#475569';

    // Tail fluke
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-17, -7);
    ctx.lineTo(-13, 0);
    ctx.lineTo(-17, 7);
    ctx.closePath();
    ctx.fill();

    // Dorsal fin
    ctx.beginPath();
    ctx.moveTo(-2, -5);
    ctx.quadraticCurveTo(-3, -15, 3, -5);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = body;
    ctx.strokeStyle = isMatrix ? '#4ade80' : 'rgba(15,23,42,0.55)';
    ctx.lineWidth = 1.3;
    ellipse(ctx, 1, 0, 12.5, 7);
    ctx.fill();
    ctx.stroke();

    // Belly
    ctx.fillStyle = belly;
    ellipse(ctx, 2, 3.2, 9.5, 3.2);
    ctx.fill();

    // Teeth
    ctx.fillStyle = isMatrix ? '#bbf7d0' : '#ffffff';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(6 + i * 2.5, 2.2);
      ctx.lineTo(7.2 + i * 2.5, 4.5);
      ctx.lineTo(8.5 + i * 2.5, 2.2);
      ctx.fill();
    }

    if (isLava || isMatrix) {
      ctx.strokeStyle = isMatrix ? '#4ade80' : '#fb923c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -2);
      ctx.lineTo(0, 1);
      ctx.lineTo(4, -3);
      ctx.stroke();
    }

    drawEye(ctx, 7.5, -2, 2, isMatrix ? '#86efac' : isLava ? '#fef08a' : '#0f172a', isLava || isMatrix);
  } else if (petId === 'dolphin' || petId === 'matrix_dolphin') {
    const isMatrix = petId === 'matrix_dolphin';
    // Fluke
    ctx.fillStyle = isMatrix ? '#10b981' : '#0369a1';
    ctx.beginPath();
    ctx.moveTo(-9, 1);
    ctx.lineTo(-16, -5);
    ctx.lineTo(-13, 1);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();

    // Dorsal fin
    ctx.beginPath();
    ctx.moveTo(-1, -5);
    ctx.quadraticCurveTo(-4, -13, 3, -5);
    ctx.closePath();
    ctx.fill();

    // Sleek body + bottle nose
    ctx.fillStyle = isMatrix ? '#064e3b' : '#38bdf8';
    ctx.strokeStyle = isMatrix ? '#4ade80' : '#0369a1';
    ctx.lineWidth = 1.2;
    ellipse(ctx, 0, 0, 11.5, 6.2);
    ctx.fill();
    ctx.stroke();

    ellipse(ctx, 12.5, 1.4, 4.5, 2.2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isMatrix ? '#2dd4bf' : '#e0f2fe';
    ellipse(ctx, 2, 2.8, 8.2, 2.8);
    ctx.fill();

    drawEye(ctx, 7.5, -1.6, 1.9, isMatrix ? '#86efac' : '#0f172a', isMatrix);
  } else if (petId === 'baby_whale') {
    // Water spout
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2, -9);
    ctx.quadraticCurveTo(-1, -15, -5, -14);
    ctx.moveTo(2, -9);
    ctx.quadraticCurveTo(5, -15, 9, -14);
    ctx.stroke();

    // Tail
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(-10, 1);
    ctx.lineTo(-17, -4);
    ctx.lineTo(-15, 1);
    ctx.lineTo(-17, 6);
    ctx.closePath();
    ctx.fill();

    // Chubby body
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 1.3;
    ellipse(ctx, 1, 1, 12, 9);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#bae6fd';
    ellipse(ctx, 2, 5, 9.5, 4);
    ctx.fill();

    drawEye(ctx, 7, -1, 2.2, '#0f172a');
  } else if (petId === 'clownfish') {
    // Tail & fins
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(-16, -6);
    ctx.lineTo(-16, 6);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#9a3412';
    ctx.lineWidth = 1.2;
    ellipse(ctx, 0, 0, 10.5, 7.5);
    ctx.fill();
    ctx.stroke();

    // White stripes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(-4.5, -7, 3.2, 14, 1.5);
    ctx.roundRect(3, -6.5, 3, 13, 1.5);
    ctx.fill();

    drawEye(ctx, 7, -1.5, 2, '#0f172a');
  } else if (petId === 'sea_turtle') {
    // Flippers
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1;
    ellipse(ctx, -4, 7.5, 3.8, 2.2, 0.35);
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, 5, 7.5, 4.2, 2.2, -0.3);
    ctx.fill();
    ctx.stroke();

    // Head
    ellipse(ctx, 11.5, 1.5, 4.5, 3.5);
    ctx.fill();
    ctx.stroke();

    // Domed Shell
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.arc(-1, 3, 10, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shell pattern
    ctx.fillStyle = '#86efac';
    ellipse(ctx, -1, -2.5, 4.5, 2.5);
    ctx.fill();

    drawEye(ctx, 12.8, 0.5, 1.7, '#0f172a');
  }

  ctx.restore();
}

function drawFishPet(
  ctx: CanvasRenderingContext2D,
  opts: {
    bodyColor: string;
    finColor: string;
    bellyColor: string;
    size: number;
    timeSec: number;
  }
) {
  const s = opts.size / 36;
  const swimBob = Math.sin(opts.timeSec * 6) * 0.08;
  ctx.save();
  ctx.scale(s, s);
  ctx.rotate(swimBob);

  // Tail fluke
  ctx.fillStyle = opts.finColor;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.lineTo(-16, -6);
  ctx.lineTo(-13, 0);
  ctx.lineTo(-16, 6);
  ctx.closePath();
  ctx.fill();

  // Body
  ctx.fillStyle = opts.bodyColor;
  ctx.strokeStyle = 'rgba(15,23,42,0.5)';
  ctx.lineWidth = 1.2;
  ellipse(ctx, 1, 0, 11.5, 6.8);
  ctx.fill();
  ctx.stroke();

  // Belly
  ctx.fillStyle = opts.bellyColor;
  ellipse(ctx, 2, 3, 8.5, 3);
  ctx.fill();

  // Side flipper
  ctx.fillStyle = opts.finColor;
  ellipse(ctx, 1, 2.5, 3.8, 2, 0.3);
  ctx.fill();

  drawEye(ctx, 7.2, -1.6, 2, '#0f172a');
  ctx.restore();
}

function drawLavaRockPet(
  ctx: CanvasRenderingContext2D,
  size: number,
  rollAngle: number
) {
  const s = size / 36;
  ctx.save();
  ctx.scale(s, s);
  ctx.rotate(rollAngle);

  // Outer molten glow halo
  ctx.save();
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 9;

  // Jagged black volcanic boulder silhouette (non-cube polygon)
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -13.5);
  ctx.lineTo(9.5, -10.5);
  ctx.lineTo(13.8, -2);
  ctx.lineTo(11, 9);
  ctx.lineTo(2, 13.5);
  ctx.lineTo(-9, 11);
  ctx.lineTo(-13.8, 1.5);
  ctx.lineTo(-10.5, -9.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Glowing orange lava cracks across the black stone
  ctx.save();
  ctx.strokeStyle = '#f97316';
  ctx.shadowColor = '#fb923c';
  ctx.shadowBlur = 6;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.lineTo(-3, -1);
  ctx.lineTo(1, 5);
  ctx.lineTo(-4, 10);
  ctx.moveTo(-3, -1);
  ctx.lineTo(4, -6);
  ctx.lineTo(10, -3);
  ctx.moveTo(1, 5);
  ctx.lineTo(9, 6);
  ctx.stroke();

  // Bright yellow magma core veins
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();

  // Fierce glowing magma eyes
  drawEye(ctx, 4.5, -2.5, 2.2, '#fef08a', true);
  drawEye(ctx, -3.5, -3.2, 1.9, '#fb923c', true);

  ctx.restore();
}

function drawGorillaPet(
  ctx: CanvasRenderingContext2D,
  size: number,
  timeSec: number,
  matrix = false
) {
  const s = size / 36;
  const beat = Math.sin(timeSec * 7) * 1.2;
  ctx.save();
  ctx.scale(s, s);

  // Broad shoulders & chest
  ctx.fillStyle = matrix ? '#042f2e' : '#1e293b';
  ctx.strokeStyle = matrix ? '#4ade80' : '#020617';
  ctx.lineWidth = 1.4;
  ellipse(ctx, 0, 2, 12.5, 9.5);
  ctx.fill();
  ctx.stroke();

  // Chest plate
  ctx.fillStyle = matrix ? '#10b981' : '#64748b';
  ellipse(ctx, 2, 3, 7, 5.5);
  ctx.fill();

  // Muscular arms
  ctx.fillStyle = matrix ? '#042f2e' : '#1e293b';
  ctx.beginPath();
  ctx.roundRect(-12, 2 + beat * 0.4, 5.5, 11, 2.5);
  ctx.roundRect(7, 2 - beat * 0.4, 5.5, 11, 2.5);
  ctx.fill();
  ctx.stroke();

  // Head + brow crest
  ctx.beginPath();
  ctx.arc(3, -8, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = matrix ? '#065f46' : '#475569';
  ellipse(ctx, 4.5, -6.5, 4.5, 3.6);
  ctx.fill();

  drawEye(ctx, 3.2, -8.5, 1.8, matrix ? '#86efac' : '#0f172a', matrix);
  drawEye(ctx, 6.8, -8.5, 1.8, matrix ? '#86efac' : '#0f172a', matrix);

  ctx.restore();
}

function drawMatrixSpiderPet(ctx: CanvasRenderingContext2D, size: number, timeSec: number) {
  const s = size / 36;
  const scurry = Math.sin(timeSec * 14) * 1.6;
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = '#4ade80';
  ctx.shadowColor = '#22c55e';
  ctx.shadowBlur = 5;
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  for (let side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const baseAngle = -0.8 + i * 0.52;
      const sway = (i % 2 === 0 ? 1 : -1) * scurry * 0.08;
      const kx = Math.cos(baseAngle + sway) * 8.5 * side;
      const ky = Math.sin(baseAngle + sway) * 5.5 - 1;
      const fx = Math.cos(baseAngle + sway) * 14 * side;
      const fy = Math.sin(baseAngle + sway) * 7.5 + 5.5;
      ctx.beginPath();
      ctx.moveTo(0, 1);
      ctx.lineTo(kx, ky);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#022c22';
  ellipse(ctx, -4, -1, 7.5, 6);
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, 5, 1, 5.2, 4.5);
  ctx.fill();
  ctx.stroke();
  // Digital web core
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-7, -1);
  ctx.lineTo(-1, -1);
  ctx.moveTo(-4, -4);
  ctx.lineTo(-4, 2);
  ctx.stroke();
  drawEye(ctx, 7.5, -0.5, 1.6, '#86efac', true);
  drawEye(ctx, 5.5, 2.2, 1.3, '#4ade80', true);
  ctx.restore();
}

function drawMatrixScorpionPet(ctx: CanvasRenderingContext2D, size: number, timeSec: number) {
  const s = size / 36;
  const stingPulse = Math.sin(timeSec * 8) * 1.2;
  ctx.save();
  ctx.scale(s, s);
  // Legs
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 1.4;
  for (let i = -2; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 3, 5);
    ctx.lineTo(i * 3.5 - 2, 11);
    ctx.stroke();
  }
  // Segmented raised tail
  ctx.strokeStyle = '#4ade80';
  ctx.shadowColor = '#22c55e';
  ctx.shadowBlur = 6;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 3);
  ctx.quadraticCurveTo(-15, -5, -10, -11);
  ctx.quadraticCurveTo(-4, -15, -1, -10 + stingPulse * 0.4);
  ctx.stroke();
  // Glowing stinger tip
  ctx.fillStyle = '#bbf7d0';
  ctx.beginPath();
  ctx.arc(0, -10 + stingPulse * 0.4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Body
  ctx.fillStyle = '#052e16';
  ctx.lineWidth = 1.3;
  ellipse(ctx, -1, 3, 9, 4.8);
  ctx.fill();
  ctx.stroke();
  // Front pincer claws
  ctx.fillStyle = '#065f46';
  ellipse(ctx, 10, -1, 4.5, 2.4, -0.3);
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, 10, 5, 4.5, 2.4, 0.3);
  ctx.fill();
  ctx.stroke();
  drawEye(ctx, 5.5, 1.2, 1.7, '#86efac', true);
  ctx.restore();
}

function drawMatrixSerpentPet(ctx: CanvasRenderingContext2D, size: number, timeSec: number) {
  const s = size / 36;
  const slither = Math.sin(timeSec * 8) * 1.6;
  ctx.save();
  ctx.scale(s, s);
  // Coiled glowing serpent tail
  ctx.strokeStyle = '#22c55e';
  ctx.shadowColor = '#22c55e';
  ctx.shadowBlur = 7;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, 8 + slither * 0.4);
  ctx.quadraticCurveTo(-7, 2 - slither * 0.5, -2, 8);
  ctx.quadraticCurveTo(4, 12, 6, 3);
  ctx.stroke();
  // Cobra hood
  ctx.fillStyle = '#052e16';
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 1.4;
  ellipse(ctx, 7, -3, 6.2, 8.2, 0.15);
  ctx.fill();
  ctx.stroke();
  // Head
  ellipse(ctx, 8.5, -7.5, 5.2, 3.8);
  ctx.fill();
  ctx.stroke();
  // Forked tongue
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(13.5, -7);
  ctx.lineTo(17, -7);
  ctx.lineTo(19, -8.8);
  ctx.moveTo(17, -7);
  ctx.lineTo(19, -5.2);
  ctx.stroke();
  drawEye(ctx, 10, -8.5, 1.9, '#86efac', true);
  ctx.restore();
}

function drawMatrixMantisPet(ctx: CanvasRenderingContext2D, size: number, timeSec: number) {
  const s = size / 36;
  const strike = Math.sin(timeSec * 9) * 0.14;
  ctx.save();
  ctx.scale(s, s);
  ctx.strokeStyle = '#4ade80';
  ctx.shadowColor = '#22c55e';
  ctx.shadowBlur = 5;
  // Back walking legs
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, 4);
  ctx.lineTo(-10, 12);
  ctx.moveTo(0, 4);
  ctx.lineTo(-3, 13);
  ctx.stroke();
  // Slender abdomen & thorax
  ctx.fillStyle = '#065f46';
  ellipse(ctx, -6, 3, 7.5, 3.2, -0.2);
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, 2, -2, 3.2, 6.5, 0.35);
  ctx.fill();
  ctx.stroke();
  // Scythe forearms
  ctx.save();
  ctx.translate(4, -2);
  ctx.rotate(strike);
  ctx.strokeStyle = '#bbf7d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(7, -2);
  ctx.lineTo(11, 5);
  ctx.stroke();
  ctx.restore();
  // Antennae + Triangular head
  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(6, -10);
  ctx.quadraticCurveTo(2, -16, -4, -15);
  ctx.moveTo(7, -10);
  ctx.quadraticCurveTo(11, -16, 15, -14);
  ctx.stroke();
  ctx.fillStyle = '#052e16';
  ctx.beginPath();
  ctx.moveTo(2, -9);
  ctx.lineTo(10, -9);
  ctx.lineTo(6.5, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawEye(ctx, 8.2, -8, 1.8, '#86efac', true);
  ctx.restore();
}

function drawMatrixBatPet(ctx: CanvasRenderingContext2D, size: number, timeSec: number) {
  const s = size / 36;
  const flap = Math.sin(timeSec * 14) * 0.45;
  ctx.save();
  ctx.scale(s, s);
  ctx.shadowColor = '#22c55e';
  ctx.shadowBlur = 7;
  // Left & Right Cyber Wings
  for (let side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * 3, -1);
    ctx.rotate(side * flap);
    ctx.fillStyle = '#052e16';
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 13, -8);
    ctx.lineTo(side * 15, 3);
    ctx.lineTo(side * 9, 1);
    ctx.lineTo(side * 6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Body + Ears
  ctx.fillStyle = '#022c22';
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-4, -5);
  ctx.lineTo(-6, -13);
  ctx.lineTo(-1, -7);
  ctx.moveTo(4, -5);
  ctx.lineTo(6, -13);
  ctx.lineTo(1, -7);
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, 0, 0, 6.2, 7.2);
  ctx.fill();
  ctx.stroke();
  drawEye(ctx, -2.3, -2, 1.8, '#86efac', true);
  drawEye(ctx, 2.3, -2, 1.8, '#86efac', true);
  ctx.restore();
}

function drawMatrixOwlPet(ctx: CanvasRenderingContext2D, size: number, timeSec: number) {
  const s = size / 36;
  const flap = Math.sin(timeSec * 9) * 0.2;
  ctx.save();
  ctx.scale(s, s);
  ctx.shadowColor = '#10b981';
  ctx.shadowBlur = 6;
  // Body
  ctx.fillStyle = '#064e3b';
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 1.3;
  ellipse(ctx, 0, 2, 9.5, 10.5);
  ctx.fill();
  ctx.stroke();
  // Wings
  ctx.save();
  ctx.rotate(flap);
  ctx.fillStyle = '#022c22';
  ellipse(ctx, -8, 2, 3.8, 7.5, 0.2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Ear tufts
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.moveTo(-6, -7);
  ctx.lineTo(-9, -13);
  ctx.lineTo(-2, -9);
  ctx.moveTo(6, -7);
  ctx.lineTo(9, -13);
  ctx.lineTo(2, -9);
  ctx.fill();
  // Facial optical discs
  ctx.fillStyle = '#022c22';
  ctx.beginPath();
  ctx.arc(-3.5, -4, 3.6, 0, Math.PI * 2);
  ctx.arc(3.5, -4, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  drawEye(ctx, -3.5, -4, 2, '#6ee7b7', true);
  drawEye(ctx, 3.5, -4, 2, '#6ee7b7', true);
  // Neon beak
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.moveTo(-1.5, -2);
  ctx.lineTo(1.5, -2);
  ctx.lineTo(0, 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMatrixLeviathanPet(ctx: CanvasRenderingContext2D, size: number, timeSec: number) {
  const s = size / 36;
  const hover = Math.sin(timeSec * 8) * 1.4;
  ctx.save();
  ctx.scale(s, s);
  ctx.shadowColor = '#10b981';
  ctx.shadowBlur = 9;
  // Energy wings
  ctx.save();
  ctx.translate(-2, -2);
  ctx.rotate(Math.sin(timeSec * 10) * 0.3 - 0.2);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.45)';
  ctx.strokeStyle = '#a7f3d0';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-12, -15);
  ctx.lineTo(-2, -11);
  ctx.lineTo(5, -14);
  ctx.lineTo(6, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Serpentine dragon hull
  ctx.strokeStyle = '#4ade80';
  ctx.fillStyle = '#020617';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-16, 3 + hover * 0.4);
  ctx.quadraticCurveTo(-8, -5, 0, 2);
  ctx.quadraticCurveTo(6, 7, 13, -1);
  ctx.quadraticCurveTo(7, -8, -1, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Head crest & core glow
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.arc(0, 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  drawEye(ctx, 8.5, -2.5, 2.2, '#a7f3d0', true);
  ctx.restore();
}

export function drawPetOnCanvas(
  ctx: CanvasRenderingContext2D,
  petId: string,
  cx: number,
  cy: number,
  size = 34,
  facing: 'left' | 'right' = 'right',
  timeSec = 0,
  rollAngle = 0
): void {
  ctx.save();
  ctx.translate(cx, cy);
  if (facing === 'left' && petId !== 'lava_rock') {
    ctx.scale(-1, 1);
  }

  switch (petId) {
    case 'lava_rock':
      drawLavaRockPet(ctx, size, rollAngle);
      break;
    case 'gorilla':
      drawGorillaPet(ctx, size, timeSec, false);
      break;
    case 'matrix_gorilla':
      drawGorillaPet(ctx, size, timeSec, true);
      break;
    case 'matrix_spider':
      drawMatrixSpiderPet(ctx, size, timeSec);
      break;
    case 'matrix_scorpion':
      drawMatrixScorpionPet(ctx, size, timeSec);
      break;
    case 'matrix_serpent':
      drawMatrixSerpentPet(ctx, size, timeSec);
      break;
    case 'matrix_mantis':
      drawMatrixMantisPet(ctx, size, timeSec);
      break;
    case 'matrix_bat':
      drawMatrixBatPet(ctx, size, timeSec);
      break;
    case 'matrix_owl':
      drawMatrixOwlPet(ctx, size, timeSec);
      break;
    case 'matrix_leviathan':
      drawMatrixLeviathanPet(ctx, size, timeSec);
      break;
    case 'dolphin':
    case 'baby_whale':
    case 'shark':
    case 'clownfish':
    case 'sea_turtle':
    case 'lava_shark':
    case 'matrix_shark':
    case 'matrix_dolphin':
      drawOceanPet(ctx, petId, size, timeSec);
      break;
    case 'parrot':
      drawBirdPet(ctx, {
        bodyColor: '#ef4444',
        wingColor: '#2563eb',
        bellyColor: '#facc15',
        beakColor: '#f8fafc',
        crestColor: '#facc15',
        size,
        timeSec,
      });
      break;
    case 'toucan':
      drawBirdPet(ctx, {
        bodyColor: '#0f172a',
        wingColor: '#1e293b',
        bellyColor: '#facc15',
        beakColor: '#f97316',
        bigBeak: true,
        size,
        timeSec,
      });
      break;
    case 'lava_phoenix':
      drawBirdPet(ctx, {
        bodyColor: '#ea580c',
        wingColor: '#facc15',
        bellyColor: '#fef08a',
        beakColor: '#fde047',
        crestColor: '#f97316',
        flameWings: true,
        size,
        timeSec,
      });
      break;
    case 'turkey':
      drawBirdPet(ctx, {
        bodyColor: '#92400e',
        wingColor: '#78350f',
        bellyColor: '#b45309',
        beakColor: '#facc15',
        headColor: '#dc2626',
        snood: true,
        fanTail: true,
        size,
        timeSec,
      });
      break;
    case 'golden_turkey':
      drawBirdPet(ctx, {
        bodyColor: '#facc15',
        wingColor: '#ca8a04',
        bellyColor: '#fef08a',
        beakColor: '#f59e0b',
        headColor: '#fde047',
        snood: true,
        fanTail: true,
        golden: true,
        size,
        timeSec,
      });
      break;
    case 'waterfowl':
      drawBirdPet(ctx, {
        bodyColor: '#78350f',
        wingColor: '#475569',
        bellyColor: '#e2e8f0',
        beakColor: '#fbbf24',
        headColor: '#15803d',
        size,
        timeSec,
      });
      break;
    case 'dragon':
      drawDragonOrReptilePet(ctx, {
        bodyColor: '#dc2626',
        bellyColor: '#fde047',
        ridgeColor: '#991b1b',
        winged: true,
        size,
        timeSec,
      });
      break;
    case 'lava_dragon':
      drawDragonOrReptilePet(ctx, {
        bodyColor: '#27272a',
        bellyColor: '#f97316',
        ridgeColor: '#ea580c',
        winged: true,
        lavaGlow: true,
        size,
        timeSec,
      });
      break;
    case 'crocodile':
      drawDragonOrReptilePet(ctx, {
        bodyColor: '#16a34a',
        bellyColor: '#bbf7d0',
        ridgeColor: '#14532d',
        winged: false,
        size,
        timeSec,
      });
      break;
    case 'lava_crocodile':
      drawDragonOrReptilePet(ctx, {
        bodyColor: '#27272a',
        bellyColor: '#fb923c',
        ridgeColor: '#dc2626',
        winged: false,
        lavaGlow: true,
        size,
        timeSec,
      });
      break;
    case 'wolf':
      drawQuadrupedPet(ctx, {
        bodyColor: '#94a3b8',
        bellyColor: '#e2e8f0',
        earColor: '#475569',
        snoutColor: '#cbd5e1',
        tailStyle: 'bushy',
        earShape: 'pointed',
        size,
        timeSec,
      });
      break;
    case 'lava_wolf':
      drawQuadrupedPet(ctx, {
        bodyColor: '#27272a',
        bellyColor: '#f97316',
        earColor: '#18181b',
        snoutColor: '#52525b',
        tailStyle: 'bushy',
        earShape: 'pointed',
        lavaCracks: true,
        glowEyes: true,
        eyeColor: '#fef08a',
        size,
        timeSec,
      });
      break;
    case 'bear':
      drawQuadrupedPet(ctx, {
        bodyColor: '#92400e',
        bellyColor: '#d97706',
        earColor: '#451a03',
        snoutColor: '#fde68a',
        tailStyle: 'bob',
        earShape: 'round',
        size,
        timeSec,
      });
      break;
    case 'polar_bear':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f8fafc',
        bellyColor: '#e0f2fe',
        earColor: '#cbd5e1',
        snoutColor: '#e2e8f0',
        tailStyle: 'bob',
        earShape: 'round',
        size,
        timeSec,
      });
      break;
    case 'rabbit':
      drawQuadrupedPet(ctx, {
        bodyColor: '#ffffff',
        bellyColor: '#ffe4e6',
        earColor: '#f8fafc',
        snoutColor: '#fda4af',
        tailStyle: 'bob',
        earShape: 'tall',
        size,
        timeSec,
      });
      break;
    case 'horse':
      drawQuadrupedPet(ctx, {
        bodyColor: '#b45309',
        bellyColor: '#d97706',
        earColor: '#78350f',
        snoutColor: '#fef3c7',
        tailStyle: 'long',
        earShape: 'pointed',
        maneColor: '#451a03',
        size,
        timeSec,
      });
      break;
    case 'fox':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f97316',
        bellyColor: '#fff7ed',
        earColor: '#9a3412',
        snoutColor: '#ffffff',
        tailStyle: 'bushy',
        earShape: 'pointed',
        size,
        timeSec,
      });
      break;
    case 'black_panther':
      drawQuadrupedPet(ctx, {
        bodyColor: '#1e293b',
        bellyColor: '#334155',
        earColor: '#020617',
        snoutColor: '#334155',
        tailStyle: 'long',
        earShape: 'pointed',
        glowEyes: true,
        eyeColor: '#facc15',
        size,
        timeSec,
      });
      break;
    case 'capybara':
      drawQuadrupedPet(ctx, {
        bodyColor: '#a16207',
        bellyColor: '#ca8a04',
        earColor: '#713f12',
        snoutColor: '#78350f',
        tailStyle: 'bob',
        earShape: 'round',
        size,
        timeSec,
      });
      break;
    case 'thanksgiving_dog':
      drawQuadrupedPet(ctx, {
        bodyColor: '#d97706',
        bellyColor: '#fef3c7',
        earColor: '#78350f',
        snoutColor: '#fde68a',
        tailStyle: 'curved',
        earShape: 'floppy',
        pilgrimCollar: true,
        size,
        timeSec,
      });
      break;
    case 'thanksgiving_cat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#ea580c',
        bellyColor: '#ffedd5',
        earColor: '#9a3412',
        snoutColor: '#fff7ed',
        tailStyle: 'long',
        earShape: 'pointed',
        pilgrimCollar: true,
        size,
        timeSec,
      });
      break;
    case 'christmas_dog':
      drawQuadrupedPet(ctx, {
        bodyColor: '#d97706',
        bellyColor: '#fef3c7',
        earColor: '#78350f',
        snoutColor: '#fde68a',
        tailStyle: 'curved',
        earShape: 'floppy',
        santaHat: true,
        size,
        timeSec,
      });
      break;
    case 'christmas_cat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f8fafc',
        bellyColor: '#ffffff',
        earColor: '#cbd5e1',
        snoutColor: '#ffe4e6',
        tailStyle: 'long',
        earShape: 'pointed',
        santaHat: true,
        size,
        timeSec,
      });
      break;
    case 'reindeer':
      drawQuadrupedPet(ctx, {
        bodyColor: '#854d0e',
        bellyColor: '#fef3c7',
        earColor: '#713f12',
        snoutColor: '#d97706',
        tailStyle: 'bob',
        earShape: 'pointed',
        antlers: true,
        size,
        timeSec,
      });
      break;
    case 'rudolph':
      drawQuadrupedPet(ctx, {
        bodyColor: '#92400e',
        bellyColor: '#fef3c7',
        earColor: '#451a03',
        snoutColor: '#d97706',
        tailStyle: 'bob',
        earShape: 'pointed',
        antlers: true,
        redNose: true,
        size,
        timeSec,
      });
      break;
    case 'matrix_raven':
      drawBirdPet(ctx, {
        bodyColor: '#022c22',
        wingColor: '#22c55e',
        bellyColor: '#065f46',
        beakColor: '#86efac',
        crestColor: '#4ade80',
        matrixGlow: true,
        size,
        timeSec,
      });
      break;
    case 'matrix_phoenix':
      drawBirdPet(ctx, {
        bodyColor: '#052e16',
        wingColor: '#4ade80',
        bellyColor: '#d9f99d',
        beakColor: '#bbf7d0',
        crestColor: '#22c55e',
        flameWings: true,
        matrixGlow: true,
        size,
        timeSec,
      });
      break;
    case 'matrix_dragon':
      drawDragonOrReptilePet(ctx, {
        bodyColor: '#022c22',
        bellyColor: '#22c55e',
        ridgeColor: '#4ade80',
        winged: true,
        matrixGlow: true,
        size,
        timeSec,
      });
      break;
    case 'matrix_wolf':
      drawQuadrupedPet(ctx, {
        bodyColor: '#052e16',
        bellyColor: '#16a34a',
        earColor: '#064e3b',
        snoutColor: '#10b981',
        tailStyle: 'bushy',
        earShape: 'pointed',
        matrixStyle: true,
        glowEyes: true,
        eyeColor: '#86efac',
        size,
        timeSec,
      });
      break;
    case 'matrix_fox':
      drawQuadrupedPet(ctx, {
        bodyColor: '#064e3b',
        bellyColor: '#86efac',
        earColor: '#022c22',
        snoutColor: '#bbf7d0',
        tailStyle: 'bushy',
        earShape: 'pointed',
        matrixStyle: true,
        glowEyes: true,
        eyeColor: '#4ade80',
        size,
        timeSec,
      });
      break;
    case 'matrix_lynx':
      drawQuadrupedPet(ctx, {
        bodyColor: '#065f46',
        bellyColor: '#34d399',
        earColor: '#022c22',
        snoutColor: '#a7f3d0',
        tailStyle: 'bob',
        earShape: 'pointed',
        earTufts: true,
        matrixStyle: true,
        glowEyes: true,
        eyeColor: '#d1fae5',
        size,
        timeSec,
      });
      break;
    case 'matrix_stag':
      drawQuadrupedPet(ctx, {
        bodyColor: '#064e3b',
        bellyColor: '#22c55e',
        earColor: '#022c22',
        snoutColor: '#4ade80',
        tailStyle: 'bob',
        earShape: 'pointed',
        grandAntlers: true,
        matrixStyle: true,
        glowEyes: true,
        eyeColor: '#bbf7d0',
        size,
        timeSec,
      });
      break;
    case 'matrix_bear':
      drawQuadrupedPet(ctx, {
        bodyColor: '#022c22',
        bellyColor: '#15803d',
        earColor: '#052e16',
        snoutColor: '#22c55e',
        tailStyle: 'bob',
        earShape: 'round',
        matrixStyle: true,
        glowEyes: true,
        eyeColor: '#4ade80',
        size,
        timeSec,
      });
      break;
    case 'matrix_tiger':
      drawQuadrupedPet(ctx, {
        bodyColor: '#064e3b',
        bellyColor: '#ecfccb',
        earColor: '#022c22',
        snoutColor: '#86efac',
        tailStyle: 'long',
        earShape: 'pointed',
        tigerStripes: true,
        matrixStyle: true,
        glowEyes: true,
        eyeColor: '#d9f99d',
        size,
        timeSec,
      });
      break;
    case 'matrix_panther':
      drawQuadrupedPet(ctx, {
        bodyColor: '#020617',
        bellyColor: '#064e3b',
        earColor: '#022c22',
        snoutColor: '#052e16',
        tailStyle: 'long',
        earShape: 'pointed',
        matrixStyle: true,
        glowEyes: true,
        eyeColor: '#4ade80',
        size,
        timeSec,
      });
      break;
    // ---- House Pets Egg (14) ----
    case 'hamster': {
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(-10, 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = 'rgba(15,23,42,0.5)';
      ctx.lineWidth = 1.2;
      ellipse(ctx, 0, 2, 11.5, 10.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef3c7';
      ellipse(ctx, 1, 6, 8, 5.5);
      ctx.fill();
      // Round ears
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(-6, -8, 3.2, 0, Math.PI * 2);
      ctx.arc(6, -8, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(-6, -8, 1.7, 0, Math.PI * 2);
      ctx.arc(6, -8, 1.7, 0, Math.PI * 2);
      ctx.fill();
      // Chubby rosy cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.72)';
      ellipse(ctx, -3, 1.5, 3, 2.2);
      ctx.fill();
      ellipse(ctx, 7.5, 1.5, 3, 2.2);
      ctx.fill();
      drawEye(ctx, 0, -2.5, 2.2, '#0f172a');
      drawEye(ctx, 6.5, -2.5, 2.2, '#0f172a');
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(3.5, 0.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      // Tiny paws
      ctx.fillStyle = '#fbcfe8';
      ellipse(ctx, -3, 11.5, 2.5, 1.5);
      ctx.fill();
      ellipse(ctx, 5, 11.5, 2.5, 1.5);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'dachshund': {
      const sc = size / 36;
      const step = Math.sin(timeSec * 8) * 1.1;
      ctx.save();
      ctx.scale(sc, sc);
      // Long wagging tail
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-13, 2);
      ctx.quadraticCurveTo(-18, -3 + Math.sin(timeSec * 9) * 2.5, -16, -7);
      ctx.stroke();
      // Short legs
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.roundRect(-10, 6 + step * 0.4, 3.5, 5.5, 1.5);
      ctx.roundRect(5.5, 6 - step * 0.4, 3.5, 5.5, 1.5);
      ctx.fill();
      // Extra-long sausage body
      ctx.fillStyle = '#92400e';
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.lineWidth = 1.2;
      ellipse(ctx, -1, 3.5, 13.5, 5.4);
      ctx.fill();
      ctx.stroke();
      // Tan belly/chest
      ctx.fillStyle = '#fbbf24';
      ellipse(ctx, 3, 6, 8, 2.8);
      ctx.fill();
      // Head
      ctx.fillStyle = '#92400e';
      ellipse(ctx, 10, -2.5, 6.2, 5.4);
      ctx.fill();
      ctx.stroke();
      // Long muzzle
      ellipse(ctx, 15, -1.2, 3.5, 2.4);
      ctx.fill();
      // Long floppy ear
      ctx.fillStyle = '#451a03';
      ellipse(ctx, 7.2, 0.5, 2.6, 5.8, 0.15);
      ctx.fill();
      ctx.stroke();
      drawEye(ctx, 11.5, -3.5, 2, '#0f172a');
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(17.5, -1.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'golden_retriever':
      drawQuadrupedPet(ctx, {
        bodyColor: '#fbbf24',
        bellyColor: '#fef3c7',
        earColor: '#d97706',
        snoutColor: '#fde68a',
        tailStyle: 'bushy',
        earShape: 'floppy',
        size,
        timeSec,
      });
      break;
    case 'corgi':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f97316',
        bellyColor: '#ffffff',
        earColor: '#ea580c',
        snoutColor: '#ffffff',
        tailStyle: 'bob',
        earShape: 'pointed',
        size,
        timeSec,
      });
      break;
    case 'husky':
      drawQuadrupedPet(ctx, {
        bodyColor: '#64748b',
        bellyColor: '#f8fafc',
        earColor: '#1e293b',
        snoutColor: '#ffffff',
        tailStyle: 'curved',
        earShape: 'pointed',
        eyeColor: '#38bdf8',
        size,
        timeSec,
      });
      break;
    case 'pug':
      drawQuadrupedPet(ctx, {
        bodyColor: '#e7d3b0',
        bellyColor: '#fef3c7',
        earColor: '#292524',
        snoutColor: '#292524',
        tailStyle: 'curved',
        earShape: 'floppy',
        size,
        timeSec,
      });
      break;
    case 'beagle':
      drawQuadrupedPet(ctx, {
        bodyColor: '#ffffff',
        bellyColor: '#fef3c7',
        earColor: '#78350f',
        snoutColor: '#fde68a',
        tailStyle: 'long',
        earShape: 'floppy',
        maneColor: '#292524',
        size,
        timeSec,
      });
      break;
    case 'poodle':
      drawQuadrupedPet(ctx, {
        bodyColor: '#fbcfe8',
        bellyColor: '#fdf2f8',
        earColor: '#f472b6',
        snoutColor: '#ffffff',
        tailStyle: 'bob',
        earShape: 'floppy',
        maneColor: '#f9a8d4',
        size,
        timeSec,
      });
      break;
    case 'dalmatian': {
      drawQuadrupedPet(ctx, {
        bodyColor: '#f8fafc',
        bellyColor: '#ffffff',
        earColor: '#0f172a',
        snoutColor: '#ffffff',
        tailStyle: 'long',
        earShape: 'floppy',
        size,
        timeSec,
      });
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#0f172a';
      [
        [-5, 1, 2],
        [0, 3, 1.7],
        [-2, -1, 1.4],
        [3, 0, 1.8],
      ].forEach(([sx, sy, sr]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      break;
    }
    case 'tabby_cat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#fb923c',
        bellyColor: '#ffedd5',
        earColor: '#9a3412',
        snoutColor: '#fff7ed',
        tailStyle: 'long',
        earShape: 'pointed',
        size,
        timeSec,
      });
      break;
    case 'calico_cat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#fef3c7',
        bellyColor: '#ffffff',
        earColor: '#ea580c',
        snoutColor: '#ffffff',
        tailStyle: 'long',
        earShape: 'pointed',
        maneColor: '#1e293b',
        size,
        timeSec,
      });
      break;
    case 'siamese_cat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f5e6d3',
        bellyColor: '#fffbeb',
        earColor: '#451a03',
        snoutColor: '#78350f',
        tailStyle: 'long',
        earShape: 'pointed',
        eyeColor: '#0284c7',
        size,
        timeSec,
      });
      break;
    case 'tuxedo_cat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#1e293b',
        bellyColor: '#ffffff',
        earColor: '#0f172a',
        snoutColor: '#f8fafc',
        tailStyle: 'long',
        earShape: 'pointed',
        size,
        timeSec,
      });
      break;
    case 'lop_bunny':
      drawQuadrupedPet(ctx, {
        bodyColor: '#fde68a',
        bellyColor: '#fffbeb',
        earColor: '#d97706',
        snoutColor: '#ffffff',
        tailStyle: 'bob',
        earShape: 'floppy',
        redNose: true,
        size,
        timeSec,
      });
      break;

    // ---- Woodland Egg (8) ----
    case 'squirrel':
      drawQuadrupedPet(ctx, {
        bodyColor: '#c2410c',
        bellyColor: '#fed7aa',
        earColor: '#9a3412',
        snoutColor: '#ffedd5',
        tailStyle: 'bushy',
        earShape: 'pointed',
        size,
        timeSec,
      });
      break;
    case 'hedgehog': {
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      // Spiky quill crown
      ctx.fillStyle = '#57534e';
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 1;
      for (let a = -2.4; a <= 0.3; a += 0.38) {
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 12;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * 8, Math.sin(a - 0.16) * 8);
        ctx.lineTo(px, py);
        ctx.lineTo(Math.cos(a + 0.16) * 8, Math.sin(a + 0.16) * 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#e7d3b0';
      ellipse(ctx, 2, 2.5, 9.5, 7.5);
      ctx.fill();
      ctx.stroke();
      drawEye(ctx, 5, -0.5, 2, '#0f172a');
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(11.5, 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'raccoon': {
      drawQuadrupedPet(ctx, {
        bodyColor: '#94a3b8',
        bellyColor: '#f1f5f9',
        earColor: '#334155',
        snoutColor: '#f8fafc',
        tailStyle: 'bushy',
        earShape: 'pointed',
        size,
        timeSec,
      });
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#1e293b';
      ellipse(ctx, 9, -5.5, 5, 2.5);
      ctx.fill();
      drawEye(ctx, 10.5, -5.5, 1.7, '#f8fafc');
      ctx.restore();
      break;
    }
    case 'deer':
      drawQuadrupedPet(ctx, {
        bodyColor: '#d97706',
        bellyColor: '#fef3c7',
        earColor: '#78350f',
        snoutColor: '#fde68a',
        tailStyle: 'bob',
        earShape: 'tall',
        antlers: true,
        size,
        timeSec,
      });
      break;
    case 'badger':
      drawQuadrupedPet(ctx, {
        bodyColor: '#475569',
        bellyColor: '#0f172a',
        earColor: '#1e293b',
        snoutColor: '#ffffff',
        tailStyle: 'bob',
        earShape: 'round',
        maneColor: '#f8fafc',
        size,
        timeSec,
      });
      break;
    case 'otter':
      drawQuadrupedPet(ctx, {
        bodyColor: '#78350f',
        bellyColor: '#fde68a',
        earColor: '#451a03',
        snoutColor: '#fef3c7',
        tailStyle: 'long',
        earShape: 'round',
        size,
        timeSec,
      });
      break;
    case 'barn_owl':
      drawBirdPet(ctx, {
        bodyColor: '#fde68a',
        wingColor: '#92400e',
        bellyColor: '#fef3c7',
        beakColor: '#f59e0b',
        crestColor: '#78350f',
        size,
        timeSec,
      });
      break;
    case 'red_panda':
      drawQuadrupedPet(ctx, {
        bodyColor: '#ea580c',
        bellyColor: '#1c1917',
        earColor: '#ffedd5',
        snoutColor: '#ffffff',
        tailStyle: 'bushy',
        earShape: 'round',
        size,
        timeSec,
      });
      break;

    // ---- Savanna Egg (12) ----
    case 'meerkat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#e7c697',
        bellyColor: '#fef3c7',
        earColor: '#78350f',
        snoutColor: '#fef9c3',
        tailStyle: 'long',
        earShape: 'round',
        size,
        timeSec,
      });
      break;
    case 'gazelle':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f59e0b',
        bellyColor: '#ffffff',
        earColor: '#78350f',
        snoutColor: '#fef3c7',
        tailStyle: 'bob',
        earShape: 'tall',
        antlers: true,
        size,
        timeSec,
      });
      break;
    case 'warthog':
      drawQuadrupedPet(ctx, {
        bodyColor: '#78350f',
        bellyColor: '#a16207',
        earColor: '#451a03',
        snoutColor: '#fbbf24',
        tailStyle: 'long',
        earShape: 'pointed',
        maneColor: '#292524',
        size,
        timeSec,
      });
      break;
    case 'ostrich':
      drawBirdPet(ctx, {
        bodyColor: '#1e293b',
        wingColor: '#f8fafc',
        bellyColor: '#f1f5f9',
        beakColor: '#f59e0b',
        crestColor: '#f8fafc',
        size,
        timeSec,
      });
      break;
    case 'zebra': {
      drawQuadrupedPet(ctx, {
        bodyColor: '#f8fafc',
        bellyColor: '#ffffff',
        earColor: '#0f172a',
        snoutColor: '#334155',
        tailStyle: 'long',
        earShape: 'pointed',
        maneColor: '#0f172a',
        size,
        timeSec,
      });
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(-4, 6);
      ctx.moveTo(-1, -3);
      ctx.lineTo(0, 6);
      ctx.moveTo(4, -2);
      ctx.lineTo(5, 5);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'hyena':
      drawQuadrupedPet(ctx, {
        bodyColor: '#d97706',
        bellyColor: '#fde68a',
        earColor: '#451a03',
        snoutColor: '#292524',
        tailStyle: 'bushy',
        earShape: 'round',
        maneColor: '#292524',
        size,
        timeSec,
      });
      break;
    case 'giraffe': {
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = 'rgba(15,23,42,0.5)';
      ctx.lineWidth = 1.1;
      // Legs
      ctx.beginPath();
      ctx.roundRect(-7, 6, 3.2, 8.5, 1.5);
      ctx.roundRect(2, 6, 3.2, 8.5, 1.5);
      ctx.fill();
      ctx.stroke();
      // Body
      ellipse(ctx, -2, 4, 8.5, 5.5);
      ctx.fill();
      ctx.stroke();
      // Tall neck
      ctx.beginPath();
      ctx.roundRect(2, -12, 4.8, 16, 2);
      ctx.fill();
      ctx.stroke();
      // Head
      ellipse(ctx, 6.5, -12, 5.5, 3.8);
      ctx.fill();
      ctx.stroke();
      // Spots
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.arc(-4, 3, 1.8, 0, Math.PI * 2);
      ctx.arc(0, 5, 1.6, 0, Math.PI * 2);
      ctx.arc(4.3, -4, 1.4, 0, Math.PI * 2);
      ctx.arc(4.3, -8.5, 1.2, 0, Math.PI * 2);
      ctx.fill();
      // Ossicones
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -15);
      ctx.lineTo(3, -18.5);
      ctx.moveTo(7, -15);
      ctx.lineTo(7, -18.5);
      ctx.stroke();
      drawEye(ctx, 7.5, -12.5, 1.8, '#0f172a');
      ctx.restore();
      break;
    }
    case 'hippo':
      drawQuadrupedPet(ctx, {
        bodyColor: '#a78bfa',
        bellyColor: '#ddd6fe',
        earColor: '#5b21b6',
        snoutColor: '#c4b5fd',
        tailStyle: 'bob',
        earShape: 'round',
        size,
        timeSec,
      });
      break;
    case 'rhino': {
      drawQuadrupedPet(ctx, {
        bodyColor: '#94a3b8',
        bellyColor: '#cbd5e1',
        earColor: '#475569',
        snoutColor: '#64748b',
        tailStyle: 'bob',
        earShape: 'pointed',
        size,
        timeSec,
      });
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(12, -4);
      ctx.lineTo(17, -11);
      ctx.lineTo(14.5, -2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'cheetah':
      drawQuadrupedPet(ctx, {
        bodyColor: '#fbbf24',
        bellyColor: '#fef3c7',
        earColor: '#1c1917',
        snoutColor: '#fffbeb',
        tailStyle: 'long',
        earShape: 'round',
        tigerStripes: true,
        size,
        timeSec,
      });
      break;
    case 'elephant': {
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = 'rgba(15,23,42,0.55)';
      ctx.lineWidth = 1.2;
      // Legs
      ctx.beginPath();
      ctx.roundRect(-8, 6, 4.5, 7.5, 1.8);
      ctx.roundRect(2, 6, 4.5, 7.5, 1.8);
      ctx.fill();
      ctx.stroke();
      // Body
      ellipse(ctx, -2, 3, 10.5, 7.5);
      ctx.fill();
      ctx.stroke();
      // Head
      ellipse(ctx, 7, -3.5, 6.8, 6.2);
      ctx.fill();
      ctx.stroke();
      // Big floppy ear
      ctx.fillStyle = '#64748b';
      ellipse(ctx, 2.5, -3, 4.5, 6.5, -0.2);
      ctx.fill();
      ctx.stroke();
      // Trunk
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(12, -2);
      ctx.quadraticCurveTo(17, 1, 14, 6.5);
      ctx.stroke();
      // Ivory tusk
      ctx.strokeStyle = '#fefce8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(11, 0.5);
      ctx.quadraticCurveTo(15, 1.5, 16, -1.5);
      ctx.stroke();
      drawEye(ctx, 8.5, -5.2, 2, '#0f172a');
      ctx.restore();
      break;
    }
    case 'lion':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f59e0b',
        bellyColor: '#fef08a',
        earColor: '#92400e',
        snoutColor: '#fef3c7',
        tailStyle: 'long',
        earShape: 'round',
        maneColor: '#78350f',
        size,
        timeSec,
      });
      break;

    // ---- Arctic Egg (8) ----
    case 'penguin': {
      const sc = size / 36;
      const waddle = Math.sin(timeSec * 7) * 0.08;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.rotate(waddle);
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = 'rgba(15,23,42,0.6)';
      ctx.lineWidth = 1.2;
      ellipse(ctx, 0, 1, 9.5, 12);
      ctx.fill();
      ctx.stroke();
      // White belly
      ctx.fillStyle = '#f8fafc';
      ellipse(ctx, 1, 3, 6.2, 8.2);
      ctx.fill();
      // Flippers
      ctx.fillStyle = '#0f172a';
      ellipse(ctx, -9, 2, 2.5, 6, 0.3);
      ctx.fill();
      ellipse(ctx, 9, 2, 2.5, 6, -0.3);
      ctx.fill();
      // Orange beak & feet
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(3, -3.5);
      ctx.lineTo(10, -2);
      ctx.lineTo(3, -0.5);
      ctx.closePath();
      ctx.fill();
      ellipse(ctx, -3.5, 12.5, 3.2, 1.6);
      ctx.fill();
      ellipse(ctx, 4.5, 12.5, 3.2, 1.6);
      ctx.fill();
      drawEye(ctx, 3.5, -5.5, 2, '#0f172a');
      ctx.restore();
      break;
    }
    case 'harp_seal':
      drawFishPet(ctx, {
        bodyColor: '#f1f5f9',
        finColor: '#94a3b8',
        bellyColor: '#ffffff',
        size,
        timeSec,
      });
      break;
    case 'puffin':
      drawBirdPet(ctx, {
        bodyColor: '#0f172a',
        wingColor: '#ffffff',
        bellyColor: '#ffffff',
        beakColor: '#f97316',
        size,
        timeSec,
      });
      break;
    case 'arctic_fox':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f8fafc',
        bellyColor: '#ffffff',
        earColor: '#bae6fd',
        snoutColor: '#f0f9ff',
        tailStyle: 'bushy',
        earShape: 'pointed',
        eyeColor: '#0284c7',
        size,
        timeSec,
      });
      break;
    case 'walrus': {
      drawQuadrupedPet(ctx, {
        bodyColor: '#92400e',
        bellyColor: '#b45309',
        earColor: '#451a03',
        snoutColor: '#d97706',
        tailStyle: 'bob',
        earShape: 'round',
        size,
        timeSec,
      });
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#fefce8';
      ctx.beginPath();
      ctx.moveTo(10, -1);
      ctx.lineTo(11, 6);
      ctx.lineTo(12.5, -1);
      ctx.moveTo(13, -1);
      ctx.lineTo(14, 5.5);
      ctx.lineTo(15, -1);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'snowy_owl':
      drawBirdPet(ctx, {
        bodyColor: '#ffffff',
        wingColor: '#cbd5e1',
        bellyColor: '#f8fafc',
        beakColor: '#facc15',
        crestColor: '#94a3b8',
        size,
        timeSec,
      });
      break;
    case 'musk_ox':
      drawQuadrupedPet(ctx, {
        bodyColor: '#57534e',
        bellyColor: '#292524',
        earColor: '#1c1917',
        snoutColor: '#78716c',
        tailStyle: 'bob',
        earShape: 'round',
        grandAntlers: true,
        maneColor: '#44403c',
        size,
        timeSec,
      });
      break;
    case 'narwhal': {
      drawFishPet(ctx, {
        bodyColor: '#38bdf8',
        finColor: '#0369a1',
        bellyColor: '#e0f2fe',
        size,
        timeSec,
      });
      const sc = size / 36;
      ctx.save();
      ctx.scale(sc, sc);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#ca8a04';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(11, -3);
      ctx.lineTo(22, -6);
      ctx.lineTo(11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    // ---- Cosmic Egg (8) ----
    case 'moon_bunny':
      drawQuadrupedPet(ctx, {
        bodyColor: '#e9d5ff',
        bellyColor: '#faf5ff',
        earColor: '#9333ea',
        snoutColor: '#ffffff',
        tailStyle: 'bob',
        earShape: 'tall',
        glowEyes: true,
        eyeColor: '#fef08a',
        size,
        timeSec,
      });
      break;
    case 'astro_pup':
      drawQuadrupedPet(ctx, {
        bodyColor: '#f8fafc',
        bellyColor: '#e0f2fe',
        earColor: '#38bdf8',
        snoutColor: '#ffffff',
        tailStyle: 'curved',
        earShape: 'pointed',
        glowEyes: true,
        eyeColor: '#38bdf8',
        size,
        timeSec,
      });
      break;
    case 'starlight_cat':
      drawQuadrupedPet(ctx, {
        bodyColor: '#6366f1',
        bellyColor: '#312e81',
        earColor: '#a5b4fc',
        snoutColor: '#e0e7ff',
        tailStyle: 'long',
        earShape: 'pointed',
        glowEyes: true,
        eyeColor: '#fde047',
        size,
        timeSec,
      });
      break;
    case 'galaxy_owl':
      drawBirdPet(ctx, {
        bodyColor: '#4c1d95',
        wingColor: '#c084fc',
        bellyColor: '#a855f7',
        beakColor: '#67e8f9',
        crestColor: '#67e8f9',
        size,
        timeSec,
      });
      break;
    case 'nebula_fox':
      drawQuadrupedPet(ctx, {
        bodyColor: '#db2777',
        bellyColor: '#f9a8d4',
        earColor: '#581c87',
        snoutColor: '#fdf2f8',
        tailStyle: 'bushy',
        earShape: 'pointed',
        glowEyes: true,
        eyeColor: '#f0abfc',
        size,
        timeSec,
      });
      break;
    case 'void_wolf':
      drawQuadrupedPet(ctx, {
        bodyColor: '#1e1b4b',
        bellyColor: '#4c1d95',
        earColor: '#7c3aed',
        snoutColor: '#312e81',
        tailStyle: 'bushy',
        earShape: 'pointed',
        glowEyes: true,
        eyeColor: '#c4b5fd',
        size,
        timeSec,
      });
      break;
    case 'comet_dragon':
      drawDragonOrReptilePet(ctx, {
        bodyColor: '#0284c7',
        bellyColor: '#67e8f9',
        ridgeColor: '#a5f3fc',
        winged: true,
        size,
        timeSec,
      });
      break;
    case 'solar_phoenix':
      drawBirdPet(ctx, {
        bodyColor: '#f59e0b',
        wingColor: '#dc2626',
        bellyColor: '#fde047',
        beakColor: '#fef9c3',
        crestColor: '#fef08a',
        flameWings: true,
        size,
        timeSec,
      });
      break;
    case 'cubiomas_spirit': {
      drawQuadrupedPet(ctx, {
        bodyColor: '#bae6fd',
        bellyColor: '#f8fafc',
        earColor: '#0284c7',
        snoutColor: '#e0f2fe',
        tailStyle: 'bob',
        earShape: 'round',
        antlers: true,
        glowEyes: true,
        eyeColor: '#38bdf8',
        redNose: true,
        size,
        timeSec,
      });
      const ps = size / 44;
      // Crimson holiday collar + golden jingle bell & glowing frost aura
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(1.5, 2.6 * ps);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0 * ps, 4 * ps);
      ctx.lineTo(8 * ps, 4 * ps);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = Math.max(0.8, 1 * ps);
      ctx.beginPath();
      ctx.arc(4 * ps, 6.5 * ps, 3.2 * ps, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const angle = timeSec * 2.4 + (i * Math.PI) / 2;
        const fx = Math.cos(angle) * 16 * ps;
        const fy = Math.sin(angle * 1.1) * 11 * ps - 4 * ps;
        ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#fde047';
        ctx.beginPath();
        ctx.arc(fx, fy, 1.8 * ps, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    default: {
      const def = getPetById(petId);
      drawQuadrupedPet(ctx, {
        bodyColor: def?.primaryColor || '#38bdf8',
        bellyColor: def?.accentColor || '#e0f2fe',
        earColor: def?.secondaryColor || '#0369a1',
        snoutColor: '#f8fafc',
        tailStyle: 'bushy',
        earShape: 'pointed',
        size,
        timeSec,
      });
      break;
    }
  }

  ctx.restore();
}

export function drawEggOnCanvas(
  ctx: CanvasRenderingContext2D,
  eggId: PetEggId,
  cx: number,
  cy: number,
  size = 56,
  timeSec = 0
): void {
  const egg = getEggById(eggId);
  const pColor = egg?.primaryColor || '#4ade80';
  const sColor = egg?.secondaryColor || '#16a34a';
  const aColor = egg?.accentColor || '#fde047';

  const s = size / 60;
  const wobble = Math.sin(timeSec * 3.2) * 0.04;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(wobble);
  ctx.scale(s, s);

  // Subtle shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ellipse(ctx, 0, 24, 15, 4);
  ctx.fill();

  // Egg silhouette path (narrower top, rounded base)
  const eggGrad = ctx.createLinearGradient(-14, -24, 16, 24);
  eggGrad.addColorStop(0, aColor);
  eggGrad.addColorStop(0.28, pColor);
  eggGrad.addColorStop(1, sColor);

  ctx.fillStyle = eggGrad;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(14, -24, 19, -2, 18, 9);
  ctx.bezierCurveTo(17, 21, 9, 24, 0, 24);
  ctx.bezierCurveTo(-9, 24, -17, 21, -18, 9);
  ctx.bezierCurveTo(-19, -2, -14, -24, 0, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Theme-specific egg markings
  ctx.save();
  ctx.clip();
  if (eggId === 'grasslands') {
    // Leaf & spots
    ctx.fillStyle = '#15803d';
    ellipse(ctx, -7, 15, 9, 5, -0.3);
    ctx.fill();
    ctx.fillStyle = '#bbf7d0';
    ctx.beginPath();
    ctx.arc(6, -6, 3.8, 0, Math.PI * 2);
    ctx.arc(-6, 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (eggId === 'ocean') {
    // Wave band + bubbles
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.quadraticCurveTo(-8, -2, 0, 4);
    ctx.quadraticCurveTo(8, 10, 20, 4);
    ctx.lineTo(20, 12);
    ctx.lineTo(-20, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-6, -8, 2.5, 0, Math.PI * 2);
    ctx.arc(7, -11, 1.8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (eggId === 'jungle') {
    // Tiger / vine stripes
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.quadraticCurveTo(-2, -11, 18, -3);
    ctx.moveTo(-18, 7);
    ctx.quadraticCurveTo(2, 1, 18, 9);
    ctx.stroke();
  } else if (eggId === 'volcano') {
    // Obsidian dark shell + glowing magma cracks
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-20, -26, 40, 52);
    ctx.strokeStyle = '#f97316';
    ctx.shadowColor = '#fb923c';
    ctx.shadowBlur = 7;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(-2, -2);
    ctx.lineTo(-7, 10);
    ctx.lineTo(4, 18);
    ctx.moveTo(-2, -2);
    ctx.lineTo(10, -8);
    ctx.moveTo(4, 4);
    ctx.lineTo(14, 11);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  } else if (eggId === 'thanksgiving') {
    // Autumn plaid ribbon & harvest gold band
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-20, 1, 40, 7);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3.5, 0, 7, 9);
    ctx.fillStyle = '#dc2626';
    ellipse(ctx, -8, -9, 4, 2.2, -0.5);
    ctx.fill();
  } else if (eggId === 'holiday') {
    // Red & green festive stripe + snow cap
    ctx.fillStyle = '#15803d';
    ctx.fillRect(-20, 3, 40, 7);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -19, 13, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(-6, -4, 1.8, 0, Math.PI * 2);
    ctx.arc(7, -6, 1.8, 0, Math.PI * 2);
    ctx.arc(0, 14, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (eggId === 'shack') {
    // Deep Matrix obsidian digital core + animated emerald code rain columns
    ctx.fillStyle = '#020617';
    ctx.fillRect(-22, -26, 44, 52);

    // Subtle cyber grid
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.28)';
    ctx.lineWidth = 0.8;
    for (let x = -14; x <= 14; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, -26);
      ctx.lineTo(x, 26);
      ctx.stroke();
    }
    for (let y = -18; y <= 18; y += 9) {
      ctx.beginPath();
      ctx.moveTo(-20, y);
      ctx.lineTo(20, y);
      ctx.stroke();
    }

    // Animated Matrix code rain bars
    const cols = [-12, -5, 2, 9, 14];
    cols.forEach((cxCol, idx) => {
      const offset = ((timeSec * (18 + idx * 5) + idx * 11) % 52) - 26;
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(cxCol - 1, offset - 10, 2, 4);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(cxCol - 1, offset - 4, 2, 4);
      ctx.fillStyle = '#bbf7d0';
      ctx.fillRect(cxCol - 1, offset + 2, 2, 3);
    });

    // Neon center circuit diamond
    ctx.strokeStyle = '#4ade80';
    ctx.shadowColor = '#22c55e';
    ctx.shadowBlur = 7;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(8, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-8, 0);
    ctx.closePath();
    ctx.stroke();
  } else if (eggId === 'house_pets') {
    // Cozy collar band + golden heart tag + paw print dots
    ctx.fillStyle = '#9f1239';
    ctx.fillRect(-20, 4, 40, 5.5);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 9, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.beginPath();
    ctx.arc(-6, -8, 2.4, 0, Math.PI * 2);
    ctx.arc(-9, -11, 1.1, 0, Math.PI * 2);
    ctx.arc(-6, -12, 1.1, 0, Math.PI * 2);
    ctx.arc(-3, -11, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (eggId === 'woodland') {
    // Pine ring & leaf speckles
    ctx.fillStyle = '#365314';
    ctx.beginPath();
    ctx.moveTo(-20, 12);
    ctx.lineTo(-10, -2);
    ctx.lineTo(-2, 12);
    ctx.lineTo(7, -4);
    ctx.lineTo(18, 12);
    ctx.lineTo(18, 26);
    ctx.lineTo(-20, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(4, -10, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (eggId === 'savanna') {
    // Warm sunset stripes + acacia silhouette
    ctx.fillStyle = 'rgba(180, 83, 9, 0.55)';
    ctx.fillRect(-20, 2, 40, 4);
    ctx.fillRect(-20, 10, 40, 3);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(5, -7, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (eggId === 'arctic') {
    // Snow cap + ice crystal facets
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -18, 14, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, 2);
    ctx.lineTo(0, -5);
    ctx.lineTo(8, 2);
    ctx.moveTo(0, -8);
    ctx.lineTo(0, 8);
    ctx.stroke();
  } else if (eggId === 'cosmic') {
    // Nebula ring + twinkling stars
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(-22, -26, 44, 52);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 2.4;
    ellipse(ctx, 0, 2, 20, 5.5, -0.32);
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    [
      [-7, -11, 1.5],
      [8, -8, 1.8],
      [-9, 10, 1.3],
      [6, 12, 1.6],
    ].forEach(([sx, sy, sr]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.restore();

  // Specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
  ellipse(ctx, -6.5, -10, 4, 7.5, 0.35);
  ctx.fill();

  ctx.restore();
}
