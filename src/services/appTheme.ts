import React, { useEffect, useRef, useState } from 'react';
import {
  isChristmasEnabled,
  isHalloweenEnabled,
  isThanksgivingEnabled,
} from './addonService';

export type ActiveSeasonalTheme = 'christmas' | 'halloween' | 'thanksgiving' | 'normal';

export interface AppThemeState {
  christmas: boolean;
  halloween: boolean;
  thanksgiving: boolean;
  active: ActiveSeasonalTheme;
}

export function getAppThemeSnapshot(): AppThemeState {
  const christmas = isChristmasEnabled();
  const halloween = isHalloweenEnabled();
  const thanksgiving = isThanksgivingEnabled();
  const active: ActiveSeasonalTheme = christmas
    ? 'christmas'
    : halloween
    ? 'halloween'
    : thanksgiving
    ? 'thanksgiving'
    : 'normal';
  return { christmas, halloween, thanksgiving, active };
}

export function useAppTheme(): AppThemeState {
  const [theme, setTheme] = useState<AppThemeState>(() => getAppThemeSnapshot());

  useEffect(() => {
    const sync = () => setTheme(getAppThemeSnapshot());
    window.addEventListener('cag_addon_update', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('cag_addon_update', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return theme;
}

export function getThemeBackgroundClass(_active: ActiveSeasonalTheme): string {
  return 'bg-orange-200 dark:bg-orange-950';
}

export function getThemeHeaderClass(_active: ActiveSeasonalTheme): string {
  return 'backdrop-blur-2xl bg-orange-100/65 dark:bg-orange-950/65 border-b border-orange-300/60 dark:border-orange-700/40';
}

export function getThemeModalSurfaceClass(_active: ActiveSeasonalTheme): string {
  return 'backdrop-blur-3xl bg-orange-100/90 dark:bg-orange-950/90 border border-orange-300/70 dark:border-orange-700/50 shadow-lg';
}

export function getThemeModalOverlayClass(_active: ActiveSeasonalTheme): string {
  return 'backdrop-blur-xl bg-orange-950/55 dark:bg-orange-950/75';
}

interface GlobalSeasonalBackdropProps {
  withParticles?: boolean;
  fixed?: boolean;
}

export const GlobalSeasonalBackdrop: React.FC<GlobalSeasonalBackdropProps> = ({
  withParticles = false,
  fixed = true,
}) => {
  const theme = useAppTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!withParticles) return;
    if (!theme.christmas && !theme.halloween && !theme.thanksgiving) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = theme.christmas ? 55 : 26;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: theme.christmas ? 1.4 + Math.random() * 2.4 : 1.8 + Math.random() * 2.6,
      vx: (Math.random() - 0.5) * 0.4,
      vy: theme.christmas ? 0.4 + Math.random() * 1 : 0.3 + Math.random() * 0.7,
      alpha: 0.25 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.phase += 0.02;
        p.x += p.vx + Math.sin(p.phase) * 0.25;
        p.y += p.vy;
        if (p.y > h + 10) {
          p.y = -10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.phase % 2 > 1 ? '#fb923c' : '#f59e0b';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [withParticles, theme.christmas, theme.halloween, theme.thanksgiving]);

  const particleCanvas =
    withParticles && (theme.christmas || theme.halloween || theme.thanksgiving)
      ? React.createElement('canvas', {
          key: 'particles',
          ref: canvasRef,
          className: 'absolute inset-0 w-full h-full',
        })
      : null;

  return React.createElement(
    'div',
    {
      className: `pointer-events-none ${
        fixed ? 'fixed' : 'absolute'
      } inset-0 z-0 overflow-hidden select-none`,
    },
    particleCanvas
  );
};
