import { LevelElement } from '../types';

export function drawDoorElement(
  ctx: CanvasRenderingContext2D,
  elem: Pick<LevelElement, 'x' | 'y' | 'width' | 'height' | 'doorMode' | 'doorChannel' | 'doorOpen' | 'doorColor'>,
  isOpenOverride?: boolean,
  isNearPlayer?: boolean
): void {
  const { x, y, width, height } = elem;
  const mode = elem.doorMode || 'toggle';
  const isOpen = typeof isOpenOverride === 'boolean' ? isOpenOverride : Boolean(elem.doorOpen);
  const channel = elem.doorChannel || 'A';
  const baseColor = elem.doorColor || (mode === 'warp' ? '#38bdf8' : '#b45309');

  ctx.save();
  // Door outer frame
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, [8, 8, 2, 2]);
  ctx.fill();

  ctx.strokeStyle = isNearPlayer ? '#7dd3fc' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = isNearPlayer ? 2.5 : 1.5;
  ctx.stroke();

  if (mode === 'warp') {
    // Warp doorway portal glow inside arch
    const grad = ctx.createLinearGradient(x, y, x, y + height);
    grad.addColorStop(0, baseColor);
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, Math.max(8, width - 8), Math.max(8, height - 4), [6, 6, 0, 0]);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x + width * 0.25, y + 8, width * 0.5, height - 12);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(channel, x + width / 2, y + 14);
  } else if (isOpen) {
    // Open pass-through doorway
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, Math.max(8, width - 8), Math.max(8, height - 4), [6, 6, 0, 0]);
    ctx.fill();

    // Swung-open thin door panel on side
    ctx.fillStyle = baseColor;
    ctx.fillRect(x + 4, y + 4, 7, height - 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 4, y + 4, 7, height - 4);
  } else {
    // Closed solid door panel
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 4, Math.max(8, width - 8), Math.max(8, height - 4), [6, 6, 0, 0]);
    ctx.fill();

    // Inset panels
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const insetW = Math.max(6, width - 16);
    const panelH = Math.max(8, (height - 20) * 0.44);
    ctx.fillRect(x + 8, y + 9, insetW, panelH);
    ctx.fillRect(x + 8, y + height - panelH - 7, insetW, panelH);

    // Brass handle
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(x + width - 9, y + height * 0.54, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawCubioNpcElement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  options?: {
    color?: string;
    name?: string;
    facing?: 1 | -1;
    timeSec?: number;
    isNear?: boolean;
    isMoving?: boolean;
  }
): void {
  const bodyColor = options?.color || '#38bdf8';
  const facing = options?.facing ?? 1;
  const t = options?.timeSec ?? 0;
  const moving = Boolean(options?.isMoving);
  const bob = moving ? Math.abs(Math.sin(t * 7.5)) * -2.2 : Math.sin(t * 2.4) * 1.1;
  const bodySize = Math.min(w, h - 6);
  const bx = x + (w - bodySize) / 2;
  const by = y + (h - bodySize) - 4 + bob;

  ctx.save();

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.24)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h, bodySize * 0.42, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Little Cubio shoes / feet
  const stepSwing = moving ? Math.sin(t * 7.5) * 3 : 0;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(bx + bodySize * 0.18 + stepSwing, y + h - 6, bodySize * 0.25, 5.5, 2.5);
  ctx.roundRect(bx + bodySize * 0.57 - stepSwing, y + h - 6, bodySize * 0.25, 5.5, 2.5);
  ctx.fill();

  // Rounded Cubio person body
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = options?.isNear ? '#ffffff' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = options?.isNear ? 2.2 : 1.5;
  ctx.beginPath();
  ctx.roundRect(bx, by, bodySize, bodySize, 8);
  ctx.fill();
  ctx.stroke();

  // Subtle top highlight so character feels warm and dimensional
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(bx + 3, by + 2.5, bodySize - 6, bodySize * 0.24, 5);
  ctx.fill();

  // Friendly scarf / collar stripe
  ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.fillRect(bx + 2, by + bodySize - 7, bodySize - 4, 4.5);

  // Expressive eyes with natural periodic blink + bright catchlights
  const eyeShift = facing * 2.4;
  const eyeY = by + bodySize * 0.41;
  const blinkCycle = (t + (bx % 7) * 0.37) % 4.3;
  const isBlinking = blinkCycle > 4.14;

  // Soft warm cheeks
  ctx.fillStyle = 'rgba(251, 113, 133, 0.32)';
  ctx.beginPath();
  ctx.ellipse(bx + bodySize * 0.23 + eyeShift, eyeY + 5.2, 3.2, 1.9, 0, 0, Math.PI * 2);
  ctx.ellipse(bx + bodySize * 0.77 + eyeShift, eyeY + 5.2, 3.2, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isBlinking) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(bx + bodySize * 0.27 + eyeShift, eyeY);
    ctx.lineTo(bx + bodySize * 0.4 + eyeShift, eyeY);
    ctx.moveTo(bx + bodySize * 0.6 + eyeShift, eyeY);
    ctx.lineTo(bx + bodySize * 0.73 + eyeShift, eyeY);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(bx + bodySize * 0.34 + eyeShift, eyeY, 2.7, 0, Math.PI * 2);
    ctx.arc(bx + bodySize * 0.66 + eyeShift, eyeY, 2.7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx + bodySize * 0.34 + eyeShift + facing * 0.6, eyeY - 0.9, 0.95, 0, Math.PI * 2);
    ctx.arc(bx + bodySize * 0.66 + eyeShift + facing * 0.6, eyeY - 0.9, 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm smile (livelier when near player)
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(
    bx + bodySize * 0.5 + eyeShift,
    by + bodySize * 0.57,
    options?.isNear ? 4.8 : 4.1,
    0.15 * Math.PI,
    0.85 * Math.PI
  );
  ctx.stroke();

  // Name tag above head
  const label = (options?.name || 'Alex').trim();
  if (label) {
    ctx.font = 'bold 10px system-ui, sans-serif';
    const textW = Math.min(130, ctx.measureText(label).width + 12);
    const pillX = x + w / 2 - textW / 2;
    const pillY = by - 22;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, textW, 15, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 18), x + w / 2, pillY + 7.5);
  }

  ctx.restore();
}

export function drawVehicleElement(
  ctx: CanvasRenderingContext2D,
  kind: 'npc_car' | 'car_truck' | 'car_sportscar' | 'car_bus',
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 'left' | 'right',
  color?: string,
  wheelPhase = 0
): void {
  const defaultColor =
    kind === 'car_truck'
      ? '#f59e0b'
      : kind === 'car_sportscar'
      ? '#ef4444'
      : kind === 'car_bus'
      ? '#eab308'
      : '#38bdf8';
  const bodyColor = color || defaultColor;
  const facing = dir === 'left' ? -1 : 1;

  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (facing === -1) ctx.scale(-1, 1);
  const lx = -w / 2;
  const ly = -h / 2;

  const wheelR = Math.max(5, Math.min(9, h * 0.22));
  const bodyBottom = h - wheelR * 0.65;

  if (kind === 'car_truck') {
    // Cargo trailer + front cab
    const cabW = Math.max(22, w * 0.3);
    const trailerW = w - cabW - 3;
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(lx, ly + 2, trailerW, bodyBottom - 4, 4);
    ctx.fill();
    ctx.stroke();

    // Accent stripe on trailer
    ctx.fillStyle = bodyColor;
    ctx.fillRect(lx + 4, ly + bodyBottom * 0.45, trailerW - 8, 5);

    // Cab
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.roundRect(lx + trailerW + 2, ly + h * 0.22, cabW - 2, bodyBottom - h * 0.22, [5, 7, 3, 3]);
    ctx.fill();
    ctx.stroke();

    // Cab windshield
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lx + trailerW + cabW * 0.35, ly + h * 0.28, cabW * 0.52, h * 0.24);
  } else if (kind === 'car_bus') {
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(lx, ly + 2, w, bodyBottom - 2, [6, 8, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Window strip
    const winCount = Math.max(3, Math.floor((w - 22) / 18));
    const winW = Math.max(8, (w - 26) / winCount - 4);
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < winCount; i++) {
      ctx.beginPath();
      ctx.roundRect(lx + 8 + i * (winW + 4), ly + 8, winW, h * 0.3, 2);
      ctx.fill();
    }
    // Bus dark stripe
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(lx + 2, ly + h * 0.56, w - 4, 4);
  } else if (kind === 'car_sportscar') {
    // Rear wing
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lx + 2, ly + h * 0.2, 8, 4);
    ctx.fillRect(lx + 5, ly + h * 0.24, 3, h * 0.22);

    // Sleek chassis
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(lx + 2, ly + bodyBottom);
    ctx.lineTo(lx + 2, ly + h * 0.44);
    ctx.lineTo(lx + w * 0.24, ly + h * 0.44);
    ctx.lineTo(lx + w * 0.38, ly + h * 0.14);
    ctx.lineTo(lx + w * 0.68, ly + h * 0.14);
    ctx.lineTo(lx + w * 0.84, ly + h * 0.42);
    ctx.lineTo(lx + w - 1, ly + h * 0.52);
    ctx.lineTo(lx + w - 1, ly + bodyBottom);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Racing stripe
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(lx + 6, ly + bodyBottom - 7, w - 12, 3);

    // Tinted canopy
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(lx + w * 0.38, ly + h * 0.42);
    ctx.lineTo(lx + w * 0.43, ly + h * 0.2);
    ctx.lineTo(lx + w * 0.66, ly + h * 0.2);
    ctx.lineTo(lx + w * 0.78, ly + h * 0.42);
    ctx.closePath();
    ctx.fill();
  } else {
    // NPC Sedan
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(lx, ly + h * 0.38, w, bodyBottom - h * 0.38, [5, 7, 4, 4]);
    ctx.fill();
    ctx.stroke();

    // Cabin roof
    ctx.beginPath();
    ctx.roundRect(lx + w * 0.18, ly + 3, w * 0.56, h * 0.42, [6, 8, 2, 2]);
    ctx.fill();
    ctx.stroke();

    // Windows
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(lx + w * 0.23, ly + 7, w * 0.2, h * 0.28);
    ctx.fillRect(lx + w * 0.47, ly + 7, w * 0.21, h * 0.28);
  }

  // Headlight + taillight
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(lx + w - 4, ly + bodyBottom - 9, 4, 4);
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(lx, ly + bodyBottom - 9, 3, 4);

  // Wheels
  const wheelXs =
    kind === 'car_truck'
      ? [lx + w * 0.16, lx + w * 0.52, lx + w * 0.84]
      : [lx + w * 0.22, lx + w * 0.78];
  for (const wx of wheelXs) {
    const wy = ly + h - wheelR;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(wx, wy, wheelR * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Wheel spoke rotation cue
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(wheelPhase) * wheelR * 0.45, wy + Math.sin(wheelPhase) * wheelR * 0.45);
    ctx.lineTo(wx - Math.cos(wheelPhase) * wheelR * 0.45, wy - Math.sin(wheelPhase) * wheelR * 0.45);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawTrainElement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 'left' | 'right',
  color = '#dc2626',
  cars = 2,
  wheelPhase = 0,
  warningFlash = false
): void {
  const facing = dir === 'left' ? -1 : 1;
  const totalCars = Math.max(1, Math.min(4, Math.round(cars)));

  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  if (facing === -1) ctx.scale(-1, 1);
  const lx = -w / 2;
  const ly = -h / 2;

  const gap = 5;
  const unitW = (w - gap * (totalCars - 1)) / totalCars;
  const bodyH = h - 7;

  for (let c = 0; c < totalCars; c++) {
    const cx = lx + c * (unitW + gap);
    const isLoco = c === totalCars - 1;

    // Coupling bar
    if (c > 0) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - gap - 1, ly + bodyH * 0.68, gap + 2, 4);
    }

    // Main car body
    ctx.fillStyle = isLoco ? color : '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (isLoco) {
      ctx.roundRect(cx, ly + 4, unitW, bodyH - 4, [6, 14, 3, 3]);
    } else {
      ctx.roundRect(cx, ly + 6, unitW, bodyH - 6, 4);
    }
    ctx.fill();
    ctx.stroke();

    // Accent racing band
    ctx.fillStyle = isLoco ? '#fef08a' : color;
    ctx.fillRect(cx + 2, ly + bodyH * 0.62, unitW - 4, 5);

    // Windows / cab
    ctx.fillStyle = '#0f172a';
    if (isLoco) {
      ctx.beginPath();
      ctx.roundRect(cx + unitW * 0.45, ly + 10, unitW * 0.38, bodyH * 0.34, 3);
      ctx.fill();
      // Headlight beam
      ctx.fillStyle = warningFlash ? '#fef08a' : '#fde047';
      ctx.beginPath();
      ctx.arc(cx + unitW - 3, ly + bodyH * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const winW = Math.max(8, (unitW - 16) / 2);
      ctx.fillRect(cx + 5, ly + 12, winW, bodyH * 0.32);
      ctx.fillRect(cx + 9 + winW, ly + 12, winW, bodyH * 0.32);
    }

    // Steel wheels
    const wheelR = 5.5;
    for (const wx of [cx + unitW * 0.24, cx + unitW * 0.76]) {
      const wy = ly + h - wheelR;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(wx, wy, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(wheelPhase) * 4, wy + Math.sin(wheelPhase) * 4);
      ctx.lineTo(wx - Math.cos(wheelPhase) * 4, wy - Math.sin(wheelPhase) * 4);
      ctx.stroke();
    }
  }

  ctx.restore();
}

export function drawTrainTrackElement(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color = '#64748b'
): void {
  ctx.save();
  // Gravel ballast bed
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(x, y + Math.max(2, h - 5), w, Math.min(5, h));

  // Timber sleepers / ties
  const tieCount = Math.max(2, Math.floor(w / 18));
  const step = w / tieCount;
  ctx.fillStyle = '#78350f';
  for (let i = 0; i < tieCount; i++) {
    const tx = x + i * step + (step - 8) * 0.5;
    ctx.fillRect(tx, y + h * 0.35, 8, Math.max(4, h * 0.6));
  }

  // Steel top rail & glint
  ctx.fillStyle = color;
  ctx.fillRect(x, y + 1, w, Math.max(4, Math.min(6, h * 0.36)));
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x, y + 1, w, 1.8);

  // End bumper clips
  ctx.fillStyle = '#334155';
  ctx.fillRect(x, y, 4, h);
  ctx.fillRect(x + w - 4, y, 4, h);
  ctx.restore();
}

export function drawExpansionElement(
  ctx: CanvasRenderingContext2D,
  type: 'exp_giant_3x' | 'exp_enemy_morph' | 'exp_magnet' | 'exp_slowmo' | 'exp_phase',
  x: number,
  y: number,
  w: number,
  h: number,
  timeSec = 0,
  opts?: { morphEnemyType?: 'chaser' | 'hopper' | 'flyer'; activeCooldown?: boolean }
): void {
  const bob = Math.sin(timeSec * 3.4 + x * 0.04) * 2.5;
  const cx = x + w / 2;
  const cy = y + h / 2 + bob;
  const r = Math.max(10, Math.min(w, h) * 0.45);

  ctx.save();
  if (opts?.activeCooldown) ctx.globalAlpha = 0.45;

  const badgeColors: Record<typeof type, { bg: string; border: string; glow: string }> = {
    exp_giant_3x: { bg: 'rgba(249, 115, 22, 0.35)', border: '#fb923c', glow: 'rgba(249, 115, 22, 0.4)' },
    exp_enemy_morph: { bg: 'rgba(168, 85, 247, 0.35)', border: '#c084fc', glow: 'rgba(168, 85, 247, 0.4)' },
    exp_magnet: { bg: 'rgba(239, 68, 68, 0.35)', border: '#f87171', glow: 'rgba(239, 68, 68, 0.4)' },
    exp_slowmo: { bg: 'rgba(6, 182, 212, 0.35)', border: '#22d3ee', glow: 'rgba(6, 182, 212, 0.4)' },
    exp_phase: { bg: 'rgba(226, 232, 240, 0.32)', border: '#f8fafc', glow: 'rgba(226, 232, 240, 0.4)' },
  };
  const pal = badgeColors[type];

  ctx.shadowColor = pal.glow;
  ctx.shadowBlur = 12;
  ctx.fillStyle = pal.bg;
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 9);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (type === 'exp_giant_3x') {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(11, Math.round(r * 0.78))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('3X', cx, cy + 1);
  } else if (type === 'exp_enemy_morph') {
    const kind = opts?.morphEnemyType || 'chaser';
    ctx.fillStyle = kind === 'hopper' ? '#a855f7' : kind === 'flyer' ? '#38bdf8' : '#ef4444';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.52, cy - r * 0.46, r * 1.04, r * 0.92, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - r * 0.28, cy - r * 0.16, r * 0.18, r * 0.2);
    ctx.fillRect(cx + r * 0.1, cy - r * 0.16, r * 0.18, r * 0.2);
  } else if (type === 'exp_magnet') {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(3, r * 0.24);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.08, r * 0.46, Math.PI, 0, false);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - r * 0.58, cy + r * 0.05, r * 0.24, r * 0.34);
    ctx.fillRect(cx + r * 0.34, cy + r * 0.05, r * 0.24, r * 0.34);
  } else if (type === 'exp_slowmo') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - r * 0.34);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + r * 0.28, cy + r * 0.1);
    ctx.stroke();
  } else if (type === 'exp_phase') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.06, r * 0.45, Math.PI, 0);
    ctx.lineTo(cx + r * 0.45, cy + r * 0.46);
    ctx.lineTo(cx + r * 0.15, cy + r * 0.3);
    ctx.lineTo(cx - r * 0.15, cy + r * 0.46);
    ctx.lineTo(cx - r * 0.45, cy + r * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx - r * 0.16, cy - r * 0.05, 1.8, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.16, cy - r * 0.05, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawExpansionFunBlock(
  ctx: CanvasRenderingContext2D,
  type: 'exp_rainbow_bounce' | 'exp_surprise_box' | 'exp_turbo_ice' | 'exp_zero_g_zone',
  x: number,
  y: number,
  w: number,
  h: number,
  timeSec = 0,
  opts?: { opened?: boolean }
): void {
  ctx.save();
  if (type === 'exp_rainbow_bounce') {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, 'rgba(244, 63, 94, 0.72)');
    grad.addColorStop(0.25, 'rgba(250, 204, 21, 0.72)');
    grad.addColorStop(0.5, 'rgba(52, 211, 153, 0.72)');
    grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.72)');
    grad.addColorStop(1, 'rgba(192, 132, 252, 0.72)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Upward chevrons
    const bob = Math.sin(timeSec * 5) * 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cx = x + w / 2;
    const cy = y + h / 2 + bob;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy + 3);
    ctx.lineTo(cx, cy - 4);
    ctx.lineTo(cx + 10, cy + 3);
    ctx.stroke();
  } else if (type === 'exp_surprise_box') {
    const opened = Boolean(opts?.opened);
    ctx.fillStyle = opened ? 'rgba(100, 116, 139, 0.55)' : 'rgba(250, 204, 21, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = opened ? 'rgba(203, 213, 225, 0.55)' : '#fef08a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Corner rivets
    ctx.fillStyle = opened ? 'rgba(226, 232, 240, 0.45)' : 'rgba(255,255,255,0.8)';
    for (const [rx, ry] of [
      [x + 5, y + 5],
      [x + w - 5, y + 5],
      [x + 5, y + h - 5],
      [x + w - 5, y + h - 5],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = opened ? 'rgba(226, 232, 240, 0.7)' : '#ffffff';
    ctx.font = `900 ${Math.max(14, Math.round(Math.min(w, h) * 0.56))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opened ? '-' : '?', x + w / 2, y + h / 2 + 1);
  } else if (type === 'exp_turbo_ice') {
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, 'rgba(6, 182, 212, 0.65)');
    grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.72)');
    grad.addColorStop(1, 'rgba(34, 211, 238, 0.65)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Animated speed sheen bars
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    const shift = ((timeSec * 48) % 28) - 14;
    for (let px = x + 16 + shift; px < x + w - 12; px += 28) {
      ctx.beginPath();
      ctx.moveTo(px - 6, y + h * 0.3);
      ctx.lineTo(px + 2, y + h * 0.5);
      ctx.lineTo(px - 6, y + h * 0.7);
      ctx.stroke();
    }
  } else if (type === 'exp_zero_g_zone') {
    const pulse = 0.92 + Math.sin(timeSec * 2.5) * 0.08;
    ctx.fillStyle = 'rgba(129, 140, 248, 0.22)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Floating moon motes
    ctx.fillStyle = `rgba(224, 231, 255, ${0.55 * pulse})`;
    const steps = Math.max(3, Math.floor((w * h) / 2800));
    for (let i = 0; i < steps; i++) {
      const mx = x + 14 + ((i * 37) % Math.max(16, w - 28));
      const my = y + 14 + (((i * 53) + Math.sin(timeSec * 1.8 + i) * 10) % Math.max(16, h - 28));
      ctx.beginPath();
      ctx.arc(mx, my, 2.2 + (i % 2), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}


