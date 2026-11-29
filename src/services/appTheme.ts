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

export function getThemeBackgroundClass(active: ActiveSeasonalTheme): string {
  switch (active) {
    case 'christmas':
      return 'bg-gradient-to-br from-sky-100/90 via-amber-50/80 to-emerald-100/85 dark:from-black dark:via-neutral-950 dark:to-black';
    case 'halloween':
      return 'bg-gradient-to-br from-amber-100/90 via-orange-50/85 to-yellow-50/85 dark:from-black dark:via-amber-950/35 dark:to-black';
    case 'thanksgiving':
      return 'bg-gradient-to-br from-amber-50/90 via-orange-50/80 to-yellow-50/85 dark:from-black dark:via-amber-950/30 dark:to-black';
    case 'normal':
    default:
      return 'bg-gradient-to-br from-orange-100/85 via-amber-50/85 to-yellow-50/85 dark:from-black dark:via-amber-950/35 dark:to-black';
  }
}

export function getThemeHeaderClass(active: ActiveSeasonalTheme): string {
  switch (active) {
    case 'christmas':
      return 'backdrop-blur-2xl bg-white/40 dark:bg-black/35 border-b border-white/60 dark:border-amber-200/15';
    case 'halloween':
      return 'backdrop-blur-2xl bg-amber-50/40 dark:bg-black/35 border-b border-amber-200/60 dark:border-amber-200/15';
    case 'thanksgiving':
      return 'backdrop-blur-2xl bg-amber-50/40 dark:bg-black/35 border-b border-amber-200/60 dark:border-amber-200/15';
    case 'normal':
    default:
      return 'backdrop-blur-2xl bg-white/40 dark:bg-black/35 border-b border-white/60 dark:border-amber-200/15';
  }
}

export function getThemeModalSurfaceClass(active: ActiveSeasonalTheme): string {
  switch (active) {
    case 'christmas':
      return 'backdrop-blur-3xl bg-white/80 dark:bg-black/80 border border-white/80 dark:border-amber-200/20 shadow-lg';
    case 'halloween':
      return 'backdrop-blur-3xl bg-amber-50/80 dark:bg-black/80 border border-amber-200/75 dark:border-amber-200/20 shadow-lg';
    case 'thanksgiving':
      return 'backdrop-blur-3xl bg-amber-50/80 dark:bg-black/80 border border-amber-200/75 dark:border-amber-200/20 shadow-lg';
    case 'normal':
    default:
      return 'backdrop-blur-3xl bg-white/80 dark:bg-black/80 border border-white/80 dark:border-amber-200/20 shadow-lg';
  }
}

export function getThemeModalOverlayClass(active: ActiveSeasonalTheme): string {
  switch (active) {
    case 'christmas':
      return 'backdrop-blur-xl bg-black/45 dark:bg-black/65';
    case 'halloween':
      return 'backdrop-blur-xl bg-black/45 dark:bg-black/65';
    case 'thanksgiving':
      return 'backdrop-blur-xl bg-black/45 dark:bg-black/65';
    case 'normal':
    default:
      return 'backdrop-blur-xl bg-black/45 dark:bg-black/65';
  }
}

interface GlobalSeasonalBackdropProps {
  withParticles?: boolean;
  fixed?: boolean;
}

export const GlobalSeasonalBackdrop: React.FC<GlobalSeasonalBackdropProps> = ({
  withParticles = true,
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
        if (theme.christmas) {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (theme.halloween) {
          ctx.fillStyle = p.phase % 2 > 1 ? '#fde047' : '#fb923c';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.phase % 2 > 1 ? '#fde047' : '#f59e0b';
          ctx.translate(p.x, p.y);
          ctx.rotate(p.phase);
          ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9);
        }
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

  const orbs =
    theme.active === 'christmas'
      ? [
          React.createElement('div', {
            key: 'c1',
            className:
              'absolute top-1/6 right-1/4 w-96 h-96 rounded-full bg-amber-200/35 dark:bg-amber-300/[0.08] blur-3xl',
          }),
          React.createElement('div', {
            key: 'c2',
            className:
              'absolute bottom-1/6 left-1/4 w-96 h-96 rounded-full bg-orange-200/30 dark:bg-orange-400/[0.08] blur-3xl',
          }),
          React.createElement('div', {
            key: 'c3',
            className:
              'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-yellow-100/35 dark:bg-yellow-300/[0.06] blur-3xl',
          }),
        ]
      : theme.active === 'halloween'
      ? [
          React.createElement('div', {
            key: 'h1',
            className:
              'absolute top-1/6 left-1/5 w-96 h-96 rounded-full bg-yellow-200/35 dark:bg-yellow-300/[0.09] blur-3xl',
          }),
          React.createElement('div', {
            key: 'h2',
            className:
              'absolute bottom-1/6 right-1/5 w-96 h-96 rounded-full bg-orange-200/35 dark:bg-orange-400/[0.09] blur-3xl',
          }),
        ]
      : theme.active === 'thanksgiving'
      ? [
          React.createElement('div', {
            key: 't1',
            className:
              'absolute -top-24 -left-24 w-96 h-96 rounded-full bg-amber-200/35 dark:bg-amber-300/[0.08] blur-3xl',
          }),
          React.createElement('div', {
            key: 't2',
            className:
              'absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full bg-orange-200/30 dark:bg-orange-400/[0.08] blur-3xl',
          }),
          React.createElement('div', {
            key: 't3',
            className:
              'absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-yellow-100/40 dark:bg-yellow-200/[0.07] blur-3xl',
          }),
        ]
      : [
          React.createElement('div', {
            key: 'n1',
            className:
              'absolute -top-24 -left-24 w-96 h-96 rounded-full bg-orange-200/35 dark:bg-orange-400/[0.08] blur-3xl',
          }),
          React.createElement('div', {
            key: 'n2',
            className:
              'absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full bg-yellow-200/35 dark:bg-yellow-300/[0.08] blur-3xl',
          }),
          React.createElement('div', {
            key: 'n3',
            className:
              'absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-amber-100/40 dark:bg-amber-300/[0.07] blur-3xl',
          }),
        ];

  const dotGrid = React.createElement('div', {
    key: 'dots',
    className: 'absolute inset-0 opacity-25 dark:opacity-15',
    style: {
      backgroundImage:
        'radial-gradient(rgba(245,158,11,0.22) 1px, transparent 1px), radial-gradient(rgba(251,146,60,0.2) 1px, transparent 1px)',
      backgroundSize: '32px 32px',
      backgroundPosition: '0 0, 16px 16px',
    },
  });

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
    ...orbs,
    dotGrid,
    particleCanvas
  );
};
