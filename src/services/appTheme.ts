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
      return 'bg-gradient-to-br from-sky-200 via-cyan-100 to-emerald-200 dark:from-slate-900 dark:via-cyan-950 dark:to-emerald-950';
    case 'halloween':
      return 'bg-gradient-to-br from-amber-200 via-orange-100 to-purple-200 dark:from-slate-900 dark:via-purple-950 dark:to-orange-950';
    case 'thanksgiving':
      return 'bg-gradient-to-br from-amber-100 via-orange-100 to-yellow-100 dark:from-stone-950 dark:via-amber-950 dark:to-orange-950';
    case 'normal':
    default:
      return 'bg-gradient-to-br from-orange-200 via-amber-100 to-yellow-100 dark:from-slate-900 dark:via-orange-950 dark:to-amber-950';
  }
}

export function getThemeHeaderClass(active: ActiveSeasonalTheme): string {
  switch (active) {
    case 'christmas':
      return 'backdrop-blur-2xl bg-cyan-50/55 dark:bg-cyan-950/35 border-b border-cyan-100/90 dark:border-cyan-200/20';
    case 'halloween':
      return 'backdrop-blur-2xl bg-orange-50/55 dark:bg-purple-950/40 border-b border-orange-200/80 dark:border-orange-300/20';
    case 'thanksgiving':
      return 'backdrop-blur-2xl bg-amber-50/55 dark:bg-amber-950/40 border-b border-amber-200/80 dark:border-amber-300/20';
    case 'normal':
    default:
      return 'backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border-b border-white/75 dark:border-white/15';
  }
}

export function getThemeModalSurfaceClass(active: ActiveSeasonalTheme): string {
  switch (active) {
    case 'christmas':
      return 'backdrop-blur-3xl bg-cyan-50/85 dark:bg-cyan-950/75 border border-cyan-100/95 dark:border-cyan-200/25 shadow-2xl';
    case 'halloween':
      return 'backdrop-blur-3xl bg-orange-50/85 dark:bg-purple-950/80 border border-orange-200/90 dark:border-orange-300/25 shadow-2xl';
    case 'thanksgiving':
      return 'backdrop-blur-3xl bg-amber-50/85 dark:bg-amber-950/80 border border-amber-200/90 dark:border-amber-300/25 shadow-2xl';
    case 'normal':
    default:
      return 'backdrop-blur-3xl bg-white/80 dark:bg-slate-900/80 border border-white/90 dark:border-white/20 shadow-2xl';
  }
}

export function getThemeModalOverlayClass(active: ActiveSeasonalTheme): string {
  switch (active) {
    case 'christmas':
      return 'backdrop-blur-2xl bg-cyan-900/25 dark:bg-slate-950/65';
    case 'halloween':
      return 'backdrop-blur-2xl bg-purple-950/30 dark:bg-slate-950/70';
    case 'thanksgiving':
      return 'backdrop-blur-2xl bg-amber-950/25 dark:bg-stone-950/65';
    case 'normal':
    default:
      return 'backdrop-blur-2xl bg-sky-900/20 dark:bg-slate-950/60';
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

    const count = theme.christmas ? 70 : 32;
    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: theme.christmas ? 1.5 + Math.random() * 2.8 : 2 + Math.random() * 3.2,
      vx: (Math.random() - 0.5) * 0.45,
      vy: theme.christmas ? 0.45 + Math.random() * 1.15 : 0.35 + Math.random() * 0.8,
      alpha: 0.35 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.phase += 0.02;
        p.x += p.vx + Math.sin(p.phase) * 0.28;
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
          ctx.fillStyle = p.phase % 2 > 1 ? '#fb923c' : '#c084fc';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = p.phase % 2 > 1 ? '#f59e0b' : '#ea580c';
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
              'absolute top-1/6 right-1/4 w-96 h-96 rounded-full bg-cyan-300/45 dark:bg-cyan-500/20 blur-3xl',
          }),
          React.createElement('div', {
            key: 'c2',
            className:
              'absolute bottom-1/6 left-1/4 w-96 h-96 rounded-full bg-emerald-300/45 dark:bg-emerald-500/20 blur-3xl',
          }),
          React.createElement('div', {
            key: 'c3',
            className:
              'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-rose-300/35 dark:bg-rose-500/15 blur-3xl',
          }),
        ]
      : theme.active === 'halloween'
      ? [
          React.createElement('div', {
            key: 'h1',
            className:
              'absolute top-1/6 left-1/5 w-96 h-96 rounded-full bg-purple-300/50 dark:bg-purple-500/25 blur-3xl',
          }),
          React.createElement('div', {
            key: 'h2',
            className:
              'absolute bottom-1/6 right-1/5 w-96 h-96 rounded-full bg-orange-300/55 dark:bg-orange-500/20 blur-3xl',
          }),
        ]
      : theme.active === 'thanksgiving'
      ? [
          React.createElement('div', {
            key: 't1',
            className:
              'absolute -top-24 -left-24 w-96 h-96 rounded-full bg-amber-300/50 dark:bg-amber-500/20 blur-3xl',
          }),
          React.createElement('div', {
            key: 't2',
            className:
              'absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full bg-orange-300/45 dark:bg-orange-500/20 blur-3xl',
          }),
          React.createElement('div', {
            key: 't3',
            className:
              'absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-yellow-200/55 dark:bg-yellow-500/15 blur-3xl',
          }),
        ]
      : [
          React.createElement('div', {
            key: 'n1',
            className:
              'absolute -top-24 -left-24 w-96 h-96 rounded-full bg-cyan-300/50 dark:bg-cyan-500/20 blur-3xl',
          }),
          React.createElement('div', {
            key: 'n2',
            className:
              'absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full bg-violet-300/45 dark:bg-violet-500/25 blur-3xl',
          }),
          React.createElement('div', {
            key: 'n3',
            className:
              'absolute -bottom-24 left-1/3 w-96 h-96 rounded-full bg-amber-200/55 dark:bg-fuchsia-500/20 blur-3xl',
          }),
        ];

  const dotGrid = React.createElement('div', {
    key: 'dots',
    className: 'absolute inset-0 opacity-35 dark:opacity-25',
    style: {
      backgroundImage:
        theme.active === 'christmas'
          ? 'radial-gradient(rgba(14,165,233,0.28) 1px, transparent 1px), radial-gradient(rgba(16,185,129,0.25) 1px, transparent 1px)'
          : theme.active === 'halloween'
          ? 'radial-gradient(rgba(234,88,12,0.25) 1px, transparent 1px), radial-gradient(rgba(147,51,234,0.22) 1px, transparent 1px)'
          : 'radial-gradient(rgba(99,102,241,0.22) 1px, transparent 1px), radial-gradient(rgba(14,165,233,0.22) 1px, transparent 1px)',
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

