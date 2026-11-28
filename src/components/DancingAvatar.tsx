import React, { useEffect, useState } from 'react';
import { Music } from 'lucide-react';
import { AvatarConfig } from '../types';
import { AvatarRenderer } from './AvatarRenderer';

interface DancingAvatarProps {
  avatar: AvatarConfig;
  size?: number;
  rank?: number;
  showMusicNotes?: boolean;
  className?: string;
}

const DANCE_CLASSES = ['cag-dance-groove', 'cag-dance-bounce', 'cag-dance-sway'] as const;

export const DancingAvatar: React.FC<DancingAvatarProps> = ({
  avatar,
  size = 44,
  rank = 0,
  showMusicNotes = false,
  className = '',
}) => {
  const [facing, setFacing] = useState<'left' | 'right'>(rank % 2 === 0 ? 'right' : 'left');

  useEffect(() => {
    const intervalMs = 560 + (rank % 3) * 90;
    const timer = window.setInterval(() => {
      setFacing((prev) => (prev === 'right' ? 'left' : 'right'));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [rank]);

  const danceClass = DANCE_CLASSES[Math.abs(rank) % DANCE_CLASSES.length];
  const delayMs = -((Math.abs(rank) * 180) % 900);
  const hasHat = avatar.hat && avatar.hat !== 'none';
  const topSpace = hasHat ? Math.round(size * 0.36) : Math.round(size * 0.14);

  return (
    <div
      className={`relative inline-flex flex-col items-center justify-end select-none shrink-0 ${className}`}
      style={{
        width: Math.round(size * 1.45),
        height: size + topSpace + 10,
      }}
    >
      {showMusicNotes && (
        <>
          <Music
            className="cag-music-float absolute -left-0.5 top-1 w-3.5 h-3.5 text-amber-500 dark:text-amber-300 pointer-events-none"
            style={{ animationDelay: `${delayMs}ms` }}
          />
          <Music
            className="cag-music-float absolute -right-0.5 top-0 w-3 h-3 text-sky-500 dark:text-sky-300 pointer-events-none"
            style={{ animationDelay: `${delayMs - 650}ms` }}
          />
        </>
      )}

      <div
        className={`relative z-10 ${danceClass}`}
        style={{ animationDelay: `${delayMs}ms` }}
      >
        <AvatarRenderer
          avatar={avatar}
          size={size}
          isMoving={true}
          facing={facing}
        />
      </div>

      {/* Soft ground shadow under the dancing avatar */}
      <div
        className="rounded-full bg-slate-900/20 dark:bg-black/45 blur-[2px] mt-0.5"
        style={{
          width: Math.round(size * 0.78),
          height: Math.max(4, Math.round(size * 0.12)),
        }}
      />
    </div>
  );
};
