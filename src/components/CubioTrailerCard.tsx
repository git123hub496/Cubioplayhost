import React from 'react';
import { Film } from 'lucide-react';

interface CubioTrailerCardProps {
  variant?: 'home' | 'settings';
}

export const CubioTrailerCard: React.FC<CubioTrailerCardProps> = ({ variant = 'home' }) => {
  const containerClass =
    variant === 'settings'
      ? 'p-5 rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/80 dark:border-white/20 shadow-lg space-y-3'
      : 'rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 p-5 sm:p-6 shadow-xl space-y-3';

  const iconBoxClass =
    variant === 'settings'
      ? 'p-2.5 rounded-2xl backdrop-blur-xl bg-white/75 dark:bg-white/10 border border-white/90 dark:border-white/20 text-sky-600 dark:text-sky-300 shrink-0'
      : 'p-2.5 rounded-2xl backdrop-blur-xl bg-white/40 dark:bg-white/10 border border-white/60 dark:border-white/20 text-[#b34d00] dark:text-[#ffae52] shrink-0';

  const titleClass =
    variant === 'settings'
      ? 'text-sm font-black text-slate-900 dark:text-white tracking-tight'
      : 'text-lg sm:text-xl font-black tracking-tight';

  return (
    <section className={containerClass}>
      <div className="flex items-center gap-2.5">
        <div className={iconBoxClass}>
          <Film className={variant === 'settings' ? 'w-4 h-4' : 'w-5 h-5'} />
        </div>
        <h2 className={titleClass}>Cubio Trailer</h2>
      </div>

      <div className="relative w-full aspect-video rounded-2xl overflow-hidden backdrop-blur-xl bg-black/35 border border-white/50 dark:border-white/20 shadow-md">
        <video
          src="/assets/aistudio/cubio_trailer__2__7c1e11e0.mp4"
          controls
          playsInline
          preload="metadata"
          className="w-full h-full object-contain"
        />
      </div>
    </section>
  );
};
