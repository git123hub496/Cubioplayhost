// Renderers for Shield Guard and Ceiling Spider enemies

export function drawShieldGuardEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  facing: 'left' | 'right' = 'right',
  isAlert = false,
  isSquished = false,
  squishRatio = 1,
  animTime = 0,
  shieldFlashMs = 0
) {
  ctx.save();
  const centerX = x + width / 2;
  const baseY = y + height;
  ctx.translate(centerX, baseY);

  if (isSquished) {
    ctx.scale(1.38, Math.max(0.16, squishRatio * 0.25));
  }

  const hw = width / 2;
  const h = height;
  const dir = facing === 'right' ? 1 : -1;
  const bob = !isSquished ? Math.sin(animTime * (isAlert ? 14 : 7)) * 1.4 : 0;
  const topY = -h + bob;

  // Helmet plume / crest
  if (!isSquished) {
    ctx.fillStyle = isAlert ? '#ef4444' : '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-4 * dir, topY + 2);
    ctx.quadraticCurveTo(0, topY - 8, 7 * dir, topY - 3);
    ctx.lineTo(3 * dir, topY + 3);
    ctx.closePath();
    ctx.fill();
  }

  // Heavy steel armor body
  const armorGrad = ctx.createLinearGradient(-hw, topY, hw, 0);
  armorGrad.addColorStop(0, '#94a3b8');
  armorGrad.addColorStop(0.5, '#475569');
  armorGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.roundRect(-hw + 2, topY + 2, width - 4, h - 5, 5);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Visor slit & glowing eye
  if (!isSquished) {
    const visorW = width * 0.44;
    const visorX = dir === 1 ? -hw + width * 0.34 : -hw + width * 0.22;
    const visorY = topY + h * 0.34;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(visorX, visorY, visorW, 5, 2);
    ctx.fill();

    ctx.fillStyle = isAlert ? '#f87171' : '#fbbf24';
    ctx.beginPath();
    ctx.arc(visorX + (dir === 1 ? visorW - 4 : 4), visorY + 2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Armored marching feet
  if (!isSquished) {
    const step = Math.sin(animTime * (isAlert ? 14 : 7)) * 2;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-hw + 4, -4 + step, 7, 4, 1.5);
    ctx.roundRect(hw - 11, -4 - step, 7, 4, 1.5);
    ctx.fill();
  }

  // Heavy front riot/knight shield on the facing side
  if (!isSquished) {
    const shieldW = Math.max(8, width * 0.28);
    const shieldH = h * 0.88;
    const shieldX = dir === 1 ? hw - shieldW * 0.55 : -hw - shieldW * 0.45;
    const shieldY = topY + 3;

    if (shieldFlashMs > 0) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 14;
    }

    const sGrad = ctx.createLinearGradient(shieldX, shieldY, shieldX + shieldW, shieldY + shieldH);
    if (shieldFlashMs > 0) {
      sGrad.addColorStop(0, '#e0f2fe');
      sGrad.addColorStop(1, '#38bdf8');
    } else {
      sGrad.addColorStop(0, '#e2e8f0');
      sGrad.addColorStop(0.55, '#64748b');
      sGrad.addColorStop(1, '#334155');
    }

    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.roundRect(shieldX, shieldY, shieldW, shieldH, 3.5);
    ctx.fill();

    ctx.strokeStyle = shieldFlashMs > 0 ? '#bae6fd' : '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Shield boss & center stripe
    ctx.fillStyle = shieldFlashMs > 0 ? '#ffffff' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(shieldX + shieldW / 2, shieldY + shieldH * 0.48, Math.max(2, shieldW * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  ctx.restore();
}

export type SpiderRuntimeState = 'ceiling_hidden' | 'dropping' | 'latched' | 'reeling';

export function drawSpiderEnemy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  spiderState: SpiderRuntimeState = 'ceiling_hidden',
  anchorY = y,
  animTime = 0,
  isSquished = false,
  squishRatio = 1,
  isAlert = false
) {
  const cx = x + width / 2;
  const cy = y + height / 2;

  // Draw silk web thread down from ceiling anchor
  if (!isSquished && spiderState !== 'latched' && anchorY < cy - 2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, anchorY);
    ctx.lineTo(cx, y + height * 0.25);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, y + height);

  if (isSquished) {
    ctx.scale(1.4, Math.max(0.15, squishRatio * 0.25));
  }

  const hw = width / 2;
  const h = height;
  const isHidden = spiderState === 'ceiling_hidden' && !isSquished;
  const tuckY = isHidden ? -h * 0.72 : -h * 0.5;
  const legSpread = isHidden ? 0.65 : 1.05;
  const wiggle = !isSquished
    ? Math.sin(animTime * (spiderState === 'latched' ? 28 : spiderState === 'dropping' ? 18 : 4))
    : 0;

  if (isHidden) {
    ctx.globalAlpha = 0.86;
  }

  // 8 articulated spider legs (4 left, 4 right)
  if (!isSquished) {
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = Math.max(1.8, width * 0.085);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const yOff = tuckY + (i - 1.5) * (h * 0.14);
        const kneeX = side * (hw * (0.62 + i * 0.08)) * legSpread;
        const kneeY = yOff - h * (isHidden ? 0.12 : 0.34) + wiggle * (i % 2 === 0 ? 1.8 : -1.8);
        const footX = side * (hw * (0.98 + i * 0.06)) * legSpread;
        const footY = yOff + h * (isHidden ? 0.08 : 0.24) + wiggle * (i % 2 === 0 ? -1.4 : 1.4);

        ctx.beginPath();
        ctx.moveTo(side * (hw * 0.25), yOff);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(footX, footY);
        ctx.stroke();
      }
    }
  }

  // Spider body (obsidian-purple abdomen)
  const bodyRx = hw * (isHidden ? 0.52 : 0.56);
  const bodyRy = h * (isHidden ? 0.32 : 0.38);
  const bodyGrad = ctx.createRadialGradient(-bodyRx * 0.2, tuckY - bodyRy * 0.3, 2, 0, tuckY, bodyRx * 1.15);
  bodyGrad.addColorStop(0, isAlert || spiderState === 'latched' ? '#7e22ce' : '#4c1d95');
  bodyGrad.addColorStop(0.65, '#2e1065');
  bodyGrad.addColorStop(1, '#0f172a');

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, tuckY, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Subtle crimson markings & 4 glowing eyes
  if (!isSquished) {
    ctx.fillStyle = spiderState === 'latched' || isAlert ? '#ef4444' : '#dc2626';
    if (spiderState === 'dropping' || spiderState === 'latched' || isAlert) {
      ctx.shadowColor = 'rgba(239, 68, 68, 0.8)';
      ctx.shadowBlur = 7;
    }
    const eyeY = tuckY + bodyRy * 0.32;
    ctx.beginPath();
    ctx.arc(-bodyRx * 0.42, eyeY - 1, 1.5, 0, Math.PI * 2);
    ctx.arc(-bodyRx * 0.16, eyeY + 1, 2.0, 0, Math.PI * 2);
    ctx.arc(bodyRx * 0.16, eyeY + 1, 2.0, 0, Math.PI * 2);
    ctx.arc(bodyRx * 0.42, eyeY - 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Tiny white fangs
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-3.5, tuckY + bodyRy * 0.72);
    ctx.lineTo(-1.8, tuckY + bodyRy * 1.12);
    ctx.lineTo(-0.3, tuckY + bodyRy * 0.72);
    ctx.moveTo(0.3, tuckY + bodyRy * 0.72);
    ctx.lineTo(1.8, tuckY + bodyRy * 1.12);
    ctx.lineTo(3.5, tuckY + bodyRy * 0.72);
    ctx.fill();
  }

  ctx.restore();
}
