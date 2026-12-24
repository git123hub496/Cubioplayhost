import React, { useEffect, useRef, useState } from 'react';
import { GameMap, KeyColor, LevelElement } from '../types';
import {
  drawBlackHoleElement,
  getThemePaletteAtX,
  PORTAL_CHANNEL_COLORS,
  resolveSingleThemePalette,
} from '../services/themeRenderer';
import {
  drawPaperBrickBlock,
  drawPaperCheckpoint,
  drawPaperCoin,
  drawPaperCrate,
  drawPaperGirderBlock,
  drawPaperGoalStand,
  drawPaperGroundOrGrass,
  drawPaperIceOrGlassBlock,
  drawPaperMetalBlock,
  drawPaperPillarElement,
  drawPaperPlatform,
  drawPaperScaffoldBlock,
  drawPaperSlimeBlock,
  drawPaperSpikes,
  drawPaperSpring,
  drawPaperStoneBlock,
  drawPaperWoodBlock,
} from '../services/paperStyleRenderer';
import {
  RETRO_PALETTE,
  drawRetroCheckpoint,
  drawRetroCoin,
  drawRetroCustomBlock,
  drawRetroGoalStand,
  drawRetroGroundOrGrass,
  drawRetroLavaZone,
  drawRetroLcdOverlay,
  drawRetroPlatform,
  drawRetroPortal,
  drawRetroSpikes,
  drawRetroSpring,
  drawRetroUniqueBoss,
  drawRetroWaterZone,
} from '../services/retroStyleRenderer';
import {
  drawMoonLightHillsBackground,
  drawMoonLightHillsPlatform,
  MOON_LIGHT_HILLS_OUTLINE,
  MOON_LIGHT_HILLS_THEME,
  stepAndDrawMoonLightHillsGroundOrGrass,
} from '../services/moonLightHillsRenderer';

interface MapThumbnailProps {
  map: GameMap;
  className?: string;
  compact?: boolean;
}

const KEY_COLORS: Record<KeyColor, string> = {
  gold: '#facc15',
  red: '#ef4444',
  blue: '#3b82f6',
  green: '#22c55e',
  purple: '#a855f7',
  treasure: '#f59e0b',
};

function drawSpikeTriangle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dir: 'up' | 'down' | 'left' | 'right' = 'up'
) {
  ctx.beginPath();
  if (dir === 'down') {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w * 0.5, y + h);
  } else if (dir === 'left') {
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h * 0.5);
  } else if (dir === 'right') {
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x + w, y + h * 0.5);
  } else {
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.5, y);
    ctx.lineTo(x + w, y + h);
  }
  ctx.closePath();
  ctx.fill();
}

export const MapThumbnail: React.FC<MapThumbnailProps> = ({
  map,
  className = '',
  compact = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shouldRender, setShouldRender] = useState<boolean>(
    () => typeof IntersectionObserver === 'undefined'
  );

  useEffect(() => {
    if (shouldRender) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setShouldRender(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShouldRender(true);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldRender]);

  useEffect(() => {
    if (!shouldRender) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = compact ? 192 : 420;
    const height = compact ? 112 : 168;
    const dpr = compact ? 1 : Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const elements: LevelElement[] = Array.isArray(map.elements) ? map.elements : [];

    // Compute playable bounds so tiles remain bold and recognizable
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const el of elements) {
      const ew = Math.max(12, el.width || 32);
      const eh = Math.max(12, el.height || 32);
      if (el.x < minX) minX = el.x;
      if (el.y < minY) minY = el.y;
      if (el.x + ew > maxX) maxX = el.x + ew;
      if (el.y + eh > maxY) maxY = el.y + eh;
    }

    if (!Number.isFinite(minX) || elements.length === 0) {
      minX = 0;
      minY = 120;
      maxX = 1100;
      maxY = 600;
    }

    const rawW = Math.max(360, maxX - minX);
    const rawH = Math.max(240, maxY - minY);
    const canvasAspect = width / height;

    // For very wide scrolling stages, frame a generous opening-to-mid slice so platforms stay legible
    const maxSpanW = Math.max(960, rawH * canvasAspect * 1.45);
    const viewSpanW = rawW > maxSpanW ? maxSpanW : rawW;

    const padX = Math.max(48, viewSpanW * 0.06);
    const padY = Math.max(40, rawH * 0.14);

    const boxX = minX - padX;
    const boxY = minY - padY;
    const boxW = viewSpanW + padX * 2;
    const boxH = rawH + padY * 2;

    const scale = Math.min(width / boxW, height / boxH);
    const offsetX = (width - boxW * scale) / 2 - boxX * scale;
    const offsetY = (height - boxH * scale) / 2 - boxY * scale;

    // 1. Sky Background (supports themeZones blend when present)
    const startPal = resolveSingleThemePalette(map.theme, map.customTheme);
    const sortedZones = Array.isArray(map.themeZones)
      ? [...map.themeZones].sort((a, b) => a.x - b.x)
      : [];

    if (sortedZones.length > 0) {
      const stripes = 18;
      const stripeW = width / stripes;
      for (let i = 0; i < stripes; i++) {
        const sx = i * stripeW;
        const worldSampleX = (sx + stripeW * 0.5 - offsetX) / scale;
        const pal = getThemePaletteAtX(
          map.theme,
          map.customTheme,
          sortedZones,
          worldSampleX
        );
        const grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, pal.skyTop);
        grad.addColorStop(0.55, pal.skyMid);
        grad.addColorStop(1, pal.skyBottom);
        ctx.fillStyle = grad;
        ctx.fillRect(sx, 0, stripeW + 1, height);
      }
    } else {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, startPal.skyTop);
      skyGrad.addColorStop(0.55, startPal.skyMid);
      skyGrad.addColorStop(1, startPal.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Subtle Theme Scenery (celestial + silhouette + clouds)
    if (startPal.name === MOON_LIGHT_HILLS_THEME) {
      drawMoonLightHillsBackground(ctx, width, height, 0, 1, 0);
    } else {
      if (startPal.celestialType !== 'none') {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = startPal.celestialColor;
        ctx.beginPath();
        ctx.arc(width * 0.82, height * 0.24, compact ? 10 : 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.arc(width * 0.82, height * 0.24, compact ? 6 : 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

    if (startPal.hasClouds) {
      ctx.save();
      ctx.fillStyle = startPal.cloudColor;
      const cloudSpots = [
        [0.16, 0.22, 1],
        [0.48, 0.16, 0.85],
        [0.74, 0.28, 0.9],
      ];
      for (const [cxr, cyr, cs] of cloudSpots) {
        const cx = width * cxr;
        const cy = height * cyr;
        const r = (compact ? 6 : 10) * cs;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.arc(cx + r * 0.9, cy + r * 0.1, r * 0.8, 0, Math.PI * 2);
        ctx.arc(cx - r * 0.85, cy + r * 0.15, r * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (startPal.silhouetteType !== 'none') {
      ctx.save();
      ctx.fillStyle = startPal.silhouetteColor;
      ctx.beginPath();
      ctx.moveTo(0, height);
      if (startPal.silhouetteType === 'city') {
        const bars = 10;
        const bw = width / bars;
        for (let i = 0; i < bars; i++) {
          const bh = height * (0.2 + ((i * 37) % 5) * 0.06);
          ctx.rect(i * bw, height - bh, bw + 1, bh);
        }
      } else {
        const peaks = 6;
        const step = width / peaks;
        for (let i = 0; i <= peaks; i++) {
          const px = i * step;
          const py = height - height * (i % 2 === 0 ? 0.16 : 0.34);
          ctx.lineTo(px, py);
        }
        ctx.lineTo(width, height);
        ctx.closePath();
      }
      ctx.fill();
      ctx.restore();
    }
    }

    // 3. Render Level Elements in World Coordinates
    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Layer order: water/lava/decor -> blocks/platforms -> hazards -> interactive/actors
    const layerRank = (t: string): number => {
      if (t === 'water' || t === 'lava' || t === 'fogzone') return 0;
      if (
        t === 'tree' ||
        t === 'pinetree' ||
        t === 'bush' ||
        t === 'flower' ||
        t === 'rock' ||
        t === 'lantern' ||
        t === 'fence' ||
        t === 'signpost' ||
        t === 'pumpkin' ||
        t === 'jackolantern' ||
        t === 'snowman' ||
        t === 'present' ||
        t === 'christmastree' ||
        t === 'candycane' ||
        t === 'turkey' ||
        t === 'cornucopia' ||
        t === 'pumpkinpie' ||
        t === 'haybale' ||
        t === 'pillar' ||
        t === 'particleemitter'
      ) {
        return 1;
      }
      if (
        t === 'ground' ||
        t === 'grass' ||
        t === 'platform' ||
        t === 'movingplatform' ||
        t === 'fallingplatform' ||
        t === 'crumble' ||
        t === 'ice' ||
        t === 'slime' ||
        t === 'beatblock' ||
        t === 'bridgeblock' ||
        t === 'switchblock' ||
        t === 'windfan' ||
        t === 'bouncewall' ||
        t === 'boostpad' ||
        t === 'lockeddoor' ||
        t === 'crate' ||
        t === 'gravitypipe' ||
        t === 'trapdoor' ||
        t === 'conveyor' ||
        t === 'glassblock' ||
        t === 'cloudpad' ||
        t === 'metal' ||
        t === 'brick' ||
        t === 'wood' ||
        t === 'stone' ||
        t === 'girder' ||
        t === 'scaffold'
      ) {
        return 2;
      }
      if (t === 'spike' || t === 'sawblade' || t === 'spikeball' || t === 'boss' || t === 'bumperorb' || t === 'blackhole' || t === 'laserbeam') return 3;
      return 4;
    };

    const sortedElements = [...elements].sort(
      (a, b) => layerRank(a.type) - layerRank(b.type)
    );

    const minPx = 1.6 / scale;

    for (const el of sortedElements) {
      const x = el.x;
      const y = el.y;
      const w = Math.max(minPx * 2, el.width || 32);
      const h = Math.max(minPx * 2, el.height || 32);
      const elPal =
        sortedZones.length > 0
          ? getThemePaletteAtX(map.theme, map.customTheme, sortedZones, x)
          : startPal;
      const isPaperThumb = elPal.name === 'Paper';
      const isRetroThumb = elPal.name === 'Retro';

      if (isRetroThumb) {
        if (el.type === 'trigger') continue;
        if (el.type === 'fogzone') {
          ctx.fillStyle = RETRO_PALETTE.darkest;
          ctx.globalAlpha = 0.28;
          ctx.fillRect(x, y, w, h);
          ctx.globalAlpha = 1;
          continue;
        }
        if (el.type === 'boss') {
          drawRetroUniqueBoss(
            ctx,
            el.bossVariant,
            x,
            y,
            w,
            h,
            0,
            el.bossHp ?? 120,
            el.bossHp ?? 120,
            -1,
            Boolean(el.hasKey)
          );
          continue;
        }
        if (
          el.type === 'chaser' ||
          el.type === 'hopper' ||
          el.type === 'flyer' ||
          el.type === 'turret' ||
          el.type === 'shieldguard' ||
          el.type === 'spider'
        ) {
          ctx.fillStyle = RETRO_PALETTE.darkest;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = RETRO_PALETTE.lightest;
          ctx.fillRect(x + Math.max(2, w * 0.2), y + Math.max(2, h * 0.25), Math.max(2, w * 0.2), Math.max(2, h * 0.2));
          ctx.fillRect(x + Math.max(2, w * 0.6), y + Math.max(2, h * 0.25), Math.max(2, w * 0.2), Math.max(2, h * 0.2));
          continue;
        }
        drawRetroCustomBlock(
          ctx,
          { ...el, x, y, width: w, height: h },
          {
            animSec: 0,
            isCoinHuntVault: el.type === 'flag' && map.gameMode === 'coin_hunt',
          }
        );
        continue;
      }

      switch (el.type) {
        case 'ground':
        case 'grass': {
          if (isRetroThumb) {
            drawRetroGroundOrGrass(ctx, { ...el, width: w, height: h }, compact);
            break;
          }
          if (elPal.name === 'Paper') {
            if (compact) {
              ctx.fillStyle = el.type === 'grass' ? '#e5e7eb' : '#d1d5db';
              ctx.fillRect(x, y, w, h);
              if (el.type === 'grass') {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(x, y, w, Math.min(h * 0.38, Math.max(5, h * 0.2)));
              }
              ctx.strokeStyle = '#111827';
              ctx.lineWidth = Math.max(minPx, 1.4);
              ctx.strokeRect(x, y, w, h);
              break;
            }
            drawPaperGroundOrGrass(ctx, { ...el, width: w, height: h }, compact);
            break;
          }
          if (elPal.name === MOON_LIGHT_HILLS_THEME) {
            if (compact) {
              ctx.fillStyle = '#b87333';
              ctx.fillRect(x, y, w, h);
              if (el.type === 'grass') {
                ctx.fillStyle = '#22c55e';
                ctx.fillRect(x, y, w, Math.min(h * 0.42, Math.max(5, h * 0.22)));
              }
              ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
              ctx.lineWidth = Math.max(minPx, 1.6);
              ctx.strokeRect(x, y, w, h);
              break;
            }
            stepAndDrawMoonLightHillsGroundOrGrass(ctx, { ...el, width: w, height: h }, {
              isGrass: el.type === 'grass',
              animSec: 0,
              simplifyDetail: true,
            });
            break;
          }
          ctx.fillStyle = elPal.groundColor;
          ctx.fillRect(x, y, w, h);
          const capH = Math.min(h * 0.45, Math.max(6, Math.min(14, h * 0.22)));
          ctx.fillStyle = elPal.grassTopColor;
          ctx.fillRect(x, y, w, capH);
          ctx.fillStyle = elPal.grassHighlight;
          ctx.fillRect(x, y, w, Math.max(minPx, capH * 0.35));
          break;
        }
        case 'platform':
        case 'movingplatform':
        case 'fallingplatform':
        case 'crumble': {
          if (isRetroThumb) {
            drawRetroPlatform(ctx, { ...el, width: w, height: h }, { isMoving: el.type === 'movingplatform' });
            break;
          }
          if (elPal.name === 'Paper') {
            if (compact) {
              ctx.fillStyle = el.type === 'crumble' ? '#d1d5db' : '#ffffff';
              ctx.fillRect(x, y, w, h);
              ctx.fillStyle = el.type === 'movingplatform' ? '#111827' : '#d1d5db';
              ctx.fillRect(x, y, w, Math.max(minPx, Math.min(4, h * 0.32)));
              ctx.strokeStyle = '#111827';
              ctx.lineWidth = Math.max(minPx, 1.4);
              ctx.strokeRect(x, y, w, h);
              break;
            }
            drawPaperPlatform(ctx, { ...el, width: w, height: h }, { isMoving: el.type === 'movingplatform' });
            break;
          }
          if (elPal.name === MOON_LIGHT_HILLS_THEME) {
            drawMoonLightHillsPlatform(ctx, { ...el, width: w, height: h }, {
              isMoving: el.type === 'movingplatform',
              isFalling: el.type === 'fallingplatform',
              isCrumble: el.type === 'crumble',
            });
            break;
          }
          ctx.fillStyle =
            el.type === 'crumble' || el.type === 'fallingplatform'
              ? '#a16207'
              : elPal.platformColor;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle =
            el.type === 'movingplatform' ? '#38bdf8' : elPal.platformHighlight;
          ctx.fillRect(x, y, w, Math.max(minPx, Math.min(5, h * 0.35)));
          break;
        }
        case 'gravitypipe': {
          ctx.fillStyle = '#475569';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(x, y + h * 0.18, w, Math.max(minPx, h * 0.25));
          const cw = Math.max(minPx * 2, Math.min(w * 0.14, 10));
          ctx.fillStyle = '#334155';
          ctx.fillRect(x, y - h * 0.1, cw, h * 1.2);
          ctx.fillRect(x + w - cw, y - h * 0.1, cw, h * 1.2);
          break;
        }
        case 'trapdoor': {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = Math.max(minPx, 1.2);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'ice': {
          if (isPaperThumb) {
            drawPaperIceOrGlassBlock(ctx, { ...el, width: w, height: h }, true);
            break;
          }
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, w, Math.max(minPx, h * 0.25));
          break;
        }
        case 'water': {
          if (isRetroThumb) {
            drawRetroWaterZone(ctx, x, y, w, h, 0);
            break;
          }
          ctx.fillStyle = el.color || 'rgba(14, 165, 233, 0.58)';
          ctx.globalAlpha = el.color ? 0.58 : 1;
          ctx.fillRect(x, y, w, h);
          ctx.globalAlpha = 1;
          ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
          ctx.fillRect(x, y, w, Math.max(minPx, Math.min(5, h * 0.18)));
          break;
        }
        case 'lava': {
          if (isRetroThumb) {
            drawRetroLavaZone(ctx, x, y, w, h, 0);
            break;
          }
          ctx.fillStyle = el.color || '#ea580c';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x, y, w, Math.max(minPx, Math.min(6, h * 0.2)));
          break;
        }
        case 'scaleblock': {
          const mode = el.scaleMode || 'grow';
          ctx.fillStyle =
            mode === 'grow' ? '#10b981' : mode === 'shrink' ? '#f59e0b' : '#38bdf8';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(minPx, 1.5);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'invisibilitytoken': {
          const cx = x + w / 2;
          const cy = y + h / 2;
          const r = Math.max(minPx, Math.min(w, h) * 0.44);
          ctx.fillStyle = 'rgba(103, 232, 249, 0.35)';
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#a5f3fc';
          ctx.lineWidth = Math.max(minPx, 1.4);
          ctx.stroke();
          break;
        }
        case 'bouncewall': {
          ctx.fillStyle = '#ec4899';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#fbcfe8';
          ctx.fillRect(x + w * 0.15, y + h * 0.15, w * 0.7, h * 0.25);
          break;
        }
        case 'boostpad': {
          ctx.fillStyle = '#06b6d4';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(x, y, w, Math.max(minPx, h * 0.4));
          break;
        }
        case 'windfan': {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          const r = el.windRange ?? 180;
          const dir = el.windDir || 'up';
          if (dir === 'up') ctx.fillRect(x, y - r, w, r);
          else if (dir === 'down') ctx.fillRect(x, y + h, w, r);
          else if (dir === 'left') ctx.fillRect(x - r, y, r, h);
          else ctx.fillRect(x + w, y, r, h);
          ctx.fillStyle = '#334155';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = Math.max(minPx * 1.4, 2);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'bumperorb': {
          const r = Math.max(minPx * 2, Math.min(w, h) * 0.48);
          ctx.fillStyle = '#ec4899';
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'switchblock':
        case 'bridgeblock': {
          const scMap: Record<string, string> = {
            red: '#ef4444',
            blue: '#3b82f6',
            green: '#22c55e',
            purple: '#a855f7',
          };
          const col = scMap[el.switchColor || 'red'] || '#ef4444';
          if (el.type === 'switchblock') {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
            ctx.fillStyle = col;
            ctx.fillRect(x + w * 0.12, y, w * 0.76, h * 0.6);
          } else {
            ctx.fillStyle = el.bridgeDefaultOpen ? 'rgba(255,255,255,0.12)' : col;
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = col;
            ctx.lineWidth = Math.max(minPx * 1.4, 2);
            ctx.strokeRect(x, y, w, h);
          }
          break;
        }
        case 'trigger': {
          // Triggers are hidden in gameplay
          break;
        }
        case 'spawner': {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = Math.max(minPx * 1.4, 2);
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, Math.max(minPx * 1.5, Math.min(w, h) * 0.3), 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'spike': {
          if (isRetroThumb) {
            drawRetroSpikes(ctx, { ...el, width: w, height: h });
            break;
          }
          if (elPal.name === 'Paper') {
            if (compact) {
              const dir = el.spikeDir || 'up';
              const count = Math.max(1, Math.min(18, Math.round((dir === 'left' || dir === 'right' ? h : w) / 22)));
              ctx.fillStyle = '#475569';
              if (dir === 'left' || dir === 'right') {
                const seg = h / count;
                for (let i = 0; i < count; i++) drawSpikeTriangle(ctx, x, y + i * seg, w, seg, dir);
              } else {
                const seg = w / count;
                for (let i = 0; i < count; i++) drawSpikeTriangle(ctx, x + i * seg, y, seg, h, dir);
              }
              break;
            }
            drawPaperSpikes(ctx, { ...el, width: w, height: h });
            break;
          }
          const dir = el.spikeDir || 'up';
          const count = Math.max(1, Math.min(18, Math.round((dir === 'left' || dir === 'right' ? h : w) / 22)));
          ctx.fillStyle = '#f87171';
          if (dir === 'left' || dir === 'right') {
            const seg = h / count;
            for (let i = 0; i < count; i++) {
              drawSpikeTriangle(ctx, x, y + i * seg, w, seg, dir);
            }
          } else {
            const seg = w / count;
            for (let i = 0; i < count; i++) {
              drawSpikeTriangle(ctx, x + i * seg, y, seg, h, dir);
            }
          }
          break;
        }
        case 'sawblade':
        case 'spikeball': {
          const r = Math.max(minPx * 2, Math.min(w, h) / 2);
          ctx.fillStyle = isPaperThumb ? '#cbd5e1' : (el.type === 'sawblade' ? '#e2e8f0' : '#ef4444');
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = isPaperThumb ? '#111827' : '#ef4444';
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'spring': {
          if (isRetroThumb) {
            drawRetroSpring(ctx, { ...el, width: w, height: h });
            break;
          }
          if (isPaperThumb && !compact) {
            drawPaperSpring(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = '#64748b';
          ctx.fillRect(x, y + h * 0.55, w, h * 0.45);
          ctx.fillStyle = isPaperThumb ? '#111827' : '#f43f5e';
          ctx.fillRect(x - w * 0.05, y, w * 1.1, Math.max(minPx * 2, h * 0.4));
          break;
        }
        case 'coin': {
          if (isRetroThumb) {
            drawRetroCoin(ctx, { ...el, width: w, height: h }, 0);
            break;
          }
          if (isPaperThumb && !compact) {
            drawPaperCoin(ctx, { ...el, width: w, height: h }, 0);
            break;
          }
          const r = Math.max(minPx * 1.8, Math.min(w, h) * 0.45);
          ctx.fillStyle = isPaperThumb ? '#ffffff' : '#facc15';
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
          ctx.fill();
          if (isPaperThumb) {
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = Math.max(minPx, 1.3);
            ctx.stroke();
          }
          break;
        }
        case 'starcoin': {
          const r = Math.max(minPx * 2.4, Math.min(w, h) * 0.48);
          ctx.fillStyle = isRetroThumb ? RETRO_PALETTE.lightest : '#f59e0b';
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = isRetroThumb ? RETRO_PALETTE.darkest : '#fef08a';
          ctx.lineWidth = Math.max(minPx, 1.8);
          ctx.stroke();
          break;
        }
        case 'crate': {
          if (isPaperThumb) {
            drawPaperCrate(ctx, x, y, w, h, el.id, 1);
            break;
          }
          ctx.fillStyle = el.crateColor || '#b45309';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = Math.max(minPx, 1.4);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'fogzone': {
          ctx.fillStyle = el.fogColor || '#020617';
          ctx.globalAlpha = Math.min(0.45, Math.max(0.18, (el.fogIntensity ?? 0.88) * 0.45));
          ctx.fillRect(x, y, w, h);
          ctx.globalAlpha = 1;
          break;
        }
        case 'key': {
          const kc = KEY_COLORS[el.keyColor || 'gold'] || '#facc15';
          ctx.fillStyle = kc;
          const r = Math.max(minPx * 2, Math.min(w, h) * 0.35);
          ctx.beginPath();
          ctx.arc(x + w * 0.35, y + h * 0.5, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(x + w * 0.4, y + h * 0.42, w * 0.5, Math.max(minPx * 1.5, h * 0.18));
          break;
        }
        case 'lockeddoor': {
          const kc = KEY_COLORS[el.keyColor || 'gold'] || '#facc15';
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = kc;
          ctx.lineWidth = Math.max(minPx * 1.5, 3);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'door': {
          ctx.fillStyle = el.doorColor || (el.doorMode === 'warp' ? '#38bdf8' : '#b45309');
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(minPx, 1.5);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'cubio_npc': {
          ctx.fillStyle = el.npcColor || '#38bdf8';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(minPx, 1.5);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'npc_car':
        case 'car_truck':
        case 'car_sportscar':
        case 'car_bus':
        case 'car_train': {
          ctx.fillStyle =
            el.vehicleColor ||
            (el.type === 'car_train'
              ? '#dc2626'
              : el.type === 'car_sportscar'
              ? '#ef4444'
              : el.type === 'car_bus'
              ? '#eab308'
              : el.type === 'car_truck'
              ? '#f59e0b'
              : '#38bdf8');
          ctx.fillRect(x, y, w, h);
          break;
        }
        case 'car_train_track': {
          ctx.fillStyle = '#78350f';
          ctx.fillRect(x, y + h * 0.35, w, h * 0.65);
          ctx.fillStyle = el.color || '#94a3b8';
          ctx.fillRect(x, y, w, Math.max(minPx * 1.5, h * 0.4));
          break;
        }
        case 'exp_giant_3x':
        case 'exp_enemy_morph':
        case 'exp_magnet':
        case 'exp_slowmo':
        case 'exp_phase':
        case 'exp_rainbow_bounce':
        case 'exp_surprise_box':
        case 'exp_turbo_ice':
        case 'exp_zero_g_zone': {
          ctx.fillStyle =
            el.type === 'exp_giant_3x'
              ? '#f97316'
              : el.type === 'exp_enemy_morph'
              ? '#a855f7'
              : el.type === 'exp_magnet'
              ? '#ef4444'
              : el.type === 'exp_slowmo'
              ? '#06b6d4'
              : el.type === 'exp_rainbow_bounce'
              ? '#ec4899'
              : el.type === 'exp_surprise_box'
              ? '#facc15'
              : el.type === 'exp_turbo_ice'
              ? '#22d3ee'
              : el.type === 'exp_zero_g_zone'
              ? 'rgba(129, 140, 248, 0.35)'
              : '#e2e8f0';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(minPx, 1.5);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'portal': {
          if (isRetroThumb) {
            drawRetroPortal(ctx, x, y, w, h, el.portalChannel || 'A', 0, 0);
            break;
          }
          const pCol = PORTAL_CHANNEL_COLORS[el.portalChannel || 'A'];
          ctx.strokeStyle = pCol.glow;
          ctx.lineWidth = Math.max(minPx * 2, 4);
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h / 2, Math.max(minPx * 2, w * 0.4), Math.max(minPx * 2, h * 0.45), 0, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'gravityflip': {
          ctx.fillStyle = isRetroThumb ? RETRO_PALETTE.dark : '#a855f7';
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, Math.max(minPx * 2, Math.min(w, h) * 0.42), 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'blackhole': {
          drawBlackHoleElement(ctx, x, y, w, h, el.blackHoleRadius ?? 160, 0, false);
          break;
        }
        case 'checkpoint': {
          if (isRetroThumb) {
            drawRetroCheckpoint(ctx, { ...el, width: w, height: h }, false);
            break;
          }
          if (isPaperThumb) {
            drawPaperCheckpoint(ctx, { ...el, width: w, height: h }, false);
            break;
          }
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(x + w * 0.4, y, Math.max(minPx * 1.5, w * 0.15), h);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(x + w * 0.5, y + 2, Math.max(minPx * 3, w * 0.55), Math.max(minPx * 2.5, h * 0.32));
          break;
        }
        case 'flag': {
          if (isRetroThumb) {
            drawRetroGoalStand(ctx, { ...el, width: w, height: h }, 0);
            break;
          }
          if (elPal.name === 'Paper') {
            if (!compact) {
              drawPaperGoalStand(ctx, { ...el, width: w, height: h }, 0);
              break;
            }
            const poleW = Math.max(minPx * 1.6, w * 0.14);
            ctx.fillStyle = '#111827';
            ctx.fillRect(x + w * 0.15, y, poleW, h);
            const fw = Math.max(minPx * 4, w * 0.72);
            const fh = Math.max(minPx * 3, h * 0.36);
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(x + w * 0.15 + poleW, y + 2, fw, fh);
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(x + w * 0.15 + poleW, y + 2, fw * 0.5, fh * 0.5);
            ctx.fillRect(x + w * 0.15 + poleW + fw * 0.5, y + 2 + fh * 0.5, fw * 0.5, fh * 0.5);
            break;
          }
          const poleW = Math.max(minPx * 1.6, w * 0.14);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(x + w * 0.15, y, poleW, h);
          const fw = Math.max(minPx * 4, w * 0.72);
          const fh = Math.max(minPx * 3, h * 0.36);
          ctx.fillStyle = '#10b981';
          ctx.fillRect(x + w * 0.15 + poleW, y + 2, fw, fh);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + w * 0.15 + poleW, y + 2, fw * 0.5, fh * 0.5);
          ctx.fillRect(x + w * 0.15 + poleW + fw * 0.5, y + 2 + fh * 0.5, fw * 0.5, fh * 0.5);
          break;
        }
        case 'coinvault': {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x + w * 0.15, y + h * 0.25, w * 0.7, h * 0.5);
          break;
        }
        case 'spawn': {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = Math.max(minPx, 2);
          ctx.strokeRect(x, y, w, h);
          ctx.fillStyle = '#0f172a';
          const eyeS = Math.max(minPx * 1.2, w * 0.16);
          ctx.fillRect(x + w * 0.25, y + h * 0.3, eyeS, eyeS);
          ctx.fillRect(x + w * 0.6, y + h * 0.3, eyeS, eyeS);
          break;
        }
        case 'slime': {
          if (isPaperThumb) {
            drawPaperSlimeBlock(ctx, { ...el, width: w, height: h }, 0, 0);
            break;
          }
          ctx.fillStyle = el.color || '#22c55e';
          ctx.globalAlpha = 0.8;
          ctx.fillRect(x, y, w, h);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#bbf7d0';
          ctx.lineWidth = Math.max(minPx, 1.5);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'beatblock': {
          const bc = el.beatColor || 'red';
          const col =
            bc === 'blue' ? '#3b82f6' : bc === 'green' ? '#22c55e' : bc === 'purple' ? '#a855f7' : '#ef4444';
          ctx.fillStyle = col;
          ctx.fillRect(x, y, w, h);
          break;
        }
        case 'conveyor': {
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = Math.max(minPx, 1.4);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'glassblock': {
          if (isPaperThumb) {
            drawPaperIceOrGlassBlock(ctx, { ...el, width: w, height: h }, false);
            break;
          }
          ctx.fillStyle = el.color ? `${el.color}55` : 'rgba(186, 230, 253, 0.45)';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = Math.max(minPx, 1.4);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'metal': {
          if (isPaperThumb) {
            drawPaperMetalBlock(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = el.color || '#64748b';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(x, y, w, Math.max(minPx, h * 0.14));
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = Math.max(minPx, 1.4);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'brick': {
          if (isPaperThumb) {
            drawPaperBrickBlock(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = el.color || '#b91c1c';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#d6d3d1';
          ctx.lineWidth = Math.max(minPx * 0.7, 1);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'wood': {
          if (isPaperThumb) {
            drawPaperWoodBlock(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = el.color || '#92400e';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(x, y, w, Math.max(minPx, h * 0.2));
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = Math.max(minPx, 1.2);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'stone': {
          if (isPaperThumb) {
            drawPaperStoneBlock(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = el.color || '#64748b';
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(x, y, w, Math.max(minPx, h * 0.14));
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = Math.max(minPx, 1.2);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'girder': {
          if (isPaperThumb) {
            drawPaperGirderBlock(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = el.color || '#475569';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = Math.max(minPx, 1.2);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'scaffold': {
          if (isPaperThumb) {
            drawPaperScaffoldBlock(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = el.color || '#d97706';
          ctx.fillRect(x, y, w, Math.max(minPx * 2, h * 0.24));
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = Math.max(minPx, 1.4);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w, y + h);
          ctx.moveTo(x + w, y);
          ctx.lineTo(x, y + h);
          ctx.stroke();
          break;
        }
        case 'pillar': {
          if (isPaperThumb) {
            drawPaperPillarElement(ctx, { ...el, width: w, height: h });
            break;
          }
          ctx.fillStyle = el.color || '#cbd5e1';
          ctx.fillRect(x + w * 0.12, y, w * 0.76, h);
          ctx.fillRect(x, y, w, Math.max(minPx * 2, h * 0.1));
          ctx.fillRect(x, y + h - Math.max(minPx * 2, h * 0.1), w, Math.max(minPx * 2, h * 0.1));
          break;
        }
        case 'particleemitter': {
          ctx.fillStyle = el.emitterColor || '#38bdf8';
          ctx.globalAlpha = 0.75;
          const r = Math.max(minPx * 1.8, Math.min(w, h) * 0.3);
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          break;
        }
        case 'cloudpad': {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = Math.max(minPx, 1.2);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'dashring': {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = Math.max(minPx * 1.6, 2.2);
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, Math.max(minPx * 2, Math.min(w, h) * 0.42), 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'laserbeam': {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.65)';
          ctx.fillRect(x + w * 0.25, y, Math.max(minPx * 2, w * 0.5), h);
          ctx.fillStyle = '#334155';
          ctx.fillRect(x, y, w, Math.max(minPx * 2, h * 0.14));
          ctx.fillRect(x, y + h - Math.max(minPx * 2, h * 0.14), w, Math.max(minPx * 2, h * 0.14));
          break;
        }
        case 'shieldorb': {
          ctx.fillStyle = '#0284c7';
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = Math.max(minPx, 1.6);
          const r = Math.max(minPx * 2, Math.min(w, h) * 0.4);
          ctx.beginPath();
          ctx.arc(x + w / 2, y + h / 2, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          break;
        }
        case 'chest': {
          ctx.fillStyle = '#92400e';
          ctx.fillRect(x, y, w, h);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = Math.max(minPx, 2);
          ctx.strokeRect(x, y, w, h);
          break;
        }
        case 'dragonegg': {
          ctx.fillStyle = el.dragonBreath === 'ice' ? '#0284c7' : el.dragonBreath === 'rock' ? '#78716c' : '#dc2626';
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h * 0.55, w * 0.4, h * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = Math.max(minPx, 1.4);
          ctx.stroke();
          break;
        }
        case 'chaser':
        case 'hopper':
        case 'flyer':
        case 'turret':
        case 'shieldguard':
        case 'spider':
        case 'boss': {
          if (isRetroThumb && el.type === 'boss') {
            drawRetroUniqueBoss(
              ctx,
              el.bossVariant,
              x,
              y,
              w,
              h,
              0,
              el.bossHp ?? 120,
              el.bossHp ?? 120,
              -1,
              Boolean(el.hasKey)
            );
            break;
          }
          ctx.fillStyle = isRetroThumb
            ? el.type === 'boss'
              ? RETRO_PALETTE.darkest
              : RETRO_PALETTE.dark
            : isPaperThumb
            ? el.type === 'boss'
              ? '#111827'
              : '#475569'
            : el.type === 'boss'
            ? '#991b1b'
            : el.type === 'flyer'
            ? '#a855f7'
            : el.type === 'hopper'
            ? '#f97316'
            : el.type === 'turret'
            ? '#64748b'
            : el.type === 'shieldguard'
            ? '#334155'
            : el.type === 'spider'
            ? '#4c1d95'
            : '#ef4444';
          ctx.fillRect(x, y, w, h);
          break;
        }
        case 'tree':
        case 'pinetree':
        case 'christmastree': {
          ctx.fillStyle = isRetroThumb ? RETRO_PALETTE.darkest : isPaperThumb ? '#334155' : '#78350f';
          ctx.fillRect(x + w * 0.38, y + h * 0.55, w * 0.24, h * 0.45);
          ctx.fillStyle = isRetroThumb ? RETRO_PALETTE.dark : isPaperThumb ? '#e5e7eb' : '#15803d';
          ctx.beginPath();
          ctx.moveTo(x + w * 0.5, y);
          ctx.lineTo(x + w, y + h * 0.68);
          ctx.lineTo(x, y + h * 0.68);
          ctx.closePath();
          ctx.fill();
          if (isPaperThumb || isRetroThumb) {
            ctx.strokeStyle = isRetroThumb ? RETRO_PALETTE.darkest : '#111827';
            ctx.lineWidth = Math.max(minPx, 1.3);
            ctx.stroke();
          }
          break;
        }
        case 'pumpkin':
        case 'jackolantern': {
          ctx.fillStyle = isRetroThumb ? RETRO_PALETTE.dark : isPaperThumb ? '#cbd5e1' : '#f97316';
          ctx.beginPath();
          ctx.ellipse(x + w / 2, y + h * 0.58, w * 0.45, h * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'text':
        case 'arrow':
          break;
        default: {
          if (isRetroThumb) {
            ctx.fillStyle = el.behavior === 'hazard' ? RETRO_PALETTE.darkest : RETRO_PALETTE.dark;
          } else if (isPaperThumb) {
            ctx.fillStyle = el.behavior === 'hazard' ? '#334155' : '#cbd5e1';
          } else if (el.color) {
            ctx.fillStyle = el.color;
          } else if (el.behavior === 'hazard') {
            ctx.fillStyle = '#ef4444';
          } else if (el.behavior === 'coin') {
            ctx.fillStyle = '#facc15';
          } else if (el.behavior === 'spring') {
            ctx.fillStyle = '#f43f5e';
          } else {
            ctx.fillStyle = elPal.accentColor;
          }
          ctx.fillRect(x, y, w, h);
          break;
        }
      }
    }

    ctx.restore();
    if (startPal.name === 'Retro') {
      drawRetroLcdOverlay(ctx, width, height);
    }
  }, [map, compact, shouldRender]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden backdrop-blur-xl bg-slate-900/20 border border-white/60 dark:border-white/20 shadow-inner ${className}`}
    >
      <canvas
        ref={canvasRef}
        aria-label={`${map.title || 'Map'} preview`}
        className="w-full h-full block"
      />
      <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-white/25" />
    </div>
  );
};
