import React, { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { AvatarConfig } from '../types';
import { CUBIO_DEFAULT_AVATAR } from '../services/cubioService';
import { DeathAnimationStyle } from '../services/controlsService';
import { AvatarRenderer } from './AvatarRenderer';

interface DeathAnimationPreviewProps {
  style: DeathAnimationStyle;
  avatar?: AvatarConfig;
  selected?: boolean;
  onSelect?: () => void;
  compact?: boolean;
}

interface PreviewParticle {
  vx: number;
  vy: number;
  size: number;
  color: string;
  angle: number;
  spin: number;
}

const CLASSIC_PARTICLES: PreviewParticle[] = [
  { vx: -92, vy: -125, size: 7, color: '#ef4444', angle: 0, spin: 5 },
  { vx: -58, vy: -158, size: 6, color: '#f97316', angle: 0.4, spin: -6 },
  { vx: -26, vy: -176, size: 8, color: '#ef4444', angle: 0.8, spin: 7 },
  { vx: 12, vy: -168, size: 6, color: '#fb7185', angle: 1.2, spin: -5 },
  { vx: 46, vy: -152, size: 7, color: '#ef4444', angle: 0.2, spin: 6 },
  { vx: 82, vy: -130, size: 6, color: '#f97316', angle: 1.0, spin: -7 },
  { vx: -72, vy: -90, size: 5, color: '#fde047', angle: 0.6, spin: 8 },
  { vx: -16, vy: -112, size: 5, color: '#fca5a5', angle: 1.4, spin: -8 },
  { vx: 32, vy: -102, size: 5, color: '#fde047', angle: 0.3, spin: 7 },
  { vx: 68, vy: -82, size: 5, color: '#ef4444', angle: 1.1, spin: -6 },
  { vx: -108, vy: -70, size: 4, color: '#fb923c', angle: 0.9, spin: 6 },
  { vx: 102, vy: -64, size: 4, color: '#fca5a5', angle: 0.1, spin: -5 },
];

const MARIO_CYCLE_MS = 2850;
const CLASSIC_CYCLE_MS = 2150;

export const DeathAnimationPreview: React.FC<DeathAnimationPreviewProps> = ({
  style,
  avatar,
  selected = false,
  onSelect,
  compact = false,
}) => {
  const [elapsedMs, setElapsedMs] = useState(0);
  const startMsRef = useRef<number>(performance.now());
  const displayAvatar = avatar || CUBIO_DEFAULT_AVATAR;

  const cycleMs = style === 'mario' ? MARIO_CYCLE_MS : CLASSIC_CYCLE_MS;

  useEffect(() => {
    let rafId = 0;
    startMsRef.current = performance.now();

    const loop = (now: number) => {
      const dt = (now - startMsRef.current) % cycleMs;
      setElapsedMs(dt);
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [cycleMs, style]);

  const handleReplay = (e: React.MouseEvent) => {
    e.stopPropagation();
    startMsRef.current = performance.now();
    setElapsedMs(0);
  };

  // Timeline (in ms):
  // Walk phase: 0..650ms (Cubio moves toward the spike)
  // Hit moment: 650ms
  const hitMs = 650;
  const isMario = style === 'mario';

  const walkT = Math.min(1, elapsedMs / hitMs);
  const postHitMs = Math.max(0, elapsedMs - hitMs);
  const postHitSec = postHitMs / 1000;

  // Compute avatar transform & visual state inside percentage stage
  let avatarX = -56 + walkT * 56; // px offset from center
  let avatarY = 0; // px upward negative from ground baseline
  let avatarRotate = 0;
  let avatarOpacity = 1;
  let avatarScale = 1;
  let showRespawnPop = false;

  // Mario closing black borders state (0..1)
  let borderEase = 0;
  let fadeOutBlack = 0;
  let shakeX = 0;

  if (elapsedMs < hitMs) {
    // Gentle hop-walk toward spike
    avatarY = -Math.abs(Math.sin(walkT * Math.PI * 2.5)) * 8;
  } else if (isMario) {
    // Mario style: 165ms freeze shock -> 1300ms arc + spin -> fade black -> respawn
    const animDuration = 1600;
    const deathProg = Math.min(1, postHitMs / animDuration);
    const borderProg = Math.min(1, deathProg / 0.85);
    borderEase = postHitMs < animDuration + 180 ? 1 - Math.pow(1 - borderProg, 2.2) : 0;

    if (postHitMs < 170) {
      // Shock freeze with tiny jitter
      shakeX = Math.sin(postHitMs * 0.25) * 3;
      avatarY = -2;
      avatarScale = 1.06;
    } else if (postHitMs <= animDuration + 180) {
      const fallT = (postHitMs - 170) / 1000;
      avatarX = fallT * 42;
      avatarY = -245 * fallT + 370 * fallT * fallT; // pops up then drops off edge
      avatarRotate = fallT * 520;
    } else {
      // Quick fade-in respawn pause at end of loop
      const respawnT = Math.min(1, (postHitMs - (animDuration + 180)) / 420);
      avatarX = -56;
      avatarY = 0;
      avatarOpacity = respawnT;
      avatarScale = 0.72 + respawnT * 0.28;
      showRespawnPop = respawnT < 1;
    }

    if (deathProg > 0.8 && postHitMs <= animDuration + 180) {
      fadeOutBlack = Math.min(1, (deathProg - 0.8) / 0.16);
    }
  } else {
    // Classic style: instant burst + 820ms wait + respawn
    if (postHitMs < 950) {
      avatarOpacity = 0;
      if (postHitMs < 220) {
        const decay = 1 - postHitMs / 220;
        shakeX = Math.sin(postHitMs * 0.45) * 4.5 * decay;
      }
    } else {
      const respawnT = Math.min(1, (postHitMs - 950) / 360);
      avatarX = -56;
      avatarY = 0;
      avatarOpacity = respawnT;
      avatarScale = 0.68 + respawnT * 0.32;
      showRespawnPop = respawnT < 1;
    }
  }

  // Classic burst particles
  const showClassicBurst = !isMario && elapsedMs >= hitMs && postHitMs < 820;

  // Mario closing border dimensions in percentage
  const borderPadX = borderEase * 44;
  const borderPadY = borderEase * 44;

  const title = isMario ? 'Mario Style' : 'Classic';
  const subtitle = isMario
    ? 'Shock freeze, spinning knockoff off the edge, and closing black borders.'
    : 'Instant particle burst on impact with a faster respawn pause.';

  const stageHeightClass = compact ? 'h-28' : 'h-36 sm:h-40';
  const avatarSize = compact ? 28 : 34;

  const replayButton = (
    <button
      type="button"
      onClick={handleReplay}
      title="Replay preview"
      aria-label={`Replay ${title} preview`}
      className="absolute top-[22px] right-[22px] z-30 p-1.5 rounded-xl backdrop-blur-md bg-black/35 hover:bg-black/55 border border-white/25 text-white transition cursor-pointer"
    >
      <RotateCcw className="w-3.5 h-3.5" />
    </button>
  );

  const stageOverlayBadges = (
    <>
      {selected && (
        <div className="absolute top-2 left-2 z-30 px-2 py-0.5 rounded-lg backdrop-blur-md bg-indigo-600/90 border border-indigo-300/70 text-[10px] font-black uppercase tracking-wider text-white flex items-center gap-1 shadow-sm pointer-events-none">
          <Check className="w-3 h-3" />
          <span>Selected</span>
        </div>
      )}
    </>
  );

  const content = (
    <div className="flex flex-col gap-3 w-full">
      {/* Live Preview Stage */}
      <div
        className={`relative w-full ${stageHeightClass} rounded-2xl overflow-hidden border border-white/60 dark:border-white/20 bg-gradient-to-b from-sky-400 via-sky-300 to-sky-100 dark:from-indigo-950 dark:via-slate-900 dark:to-sky-950 shadow-inner select-none`}
        style={{
          transform: shakeX !== 0 ? `translateX(${shakeX}px)` : undefined,
        }}
      >
        {/* Distant Soft Clouds */}
        <div className="absolute top-3 left-4 w-12 h-4 rounded-full bg-white/70 dark:bg-white/15 blur-[0.5px]" />
        <div className="absolute top-6 right-7 w-16 h-5 rounded-full bg-white/65 dark:bg-white/15 blur-[0.5px]" />
        <div className="absolute top-12 left-1/2 -translate-x-1/2 w-10 h-3 rounded-full bg-white/45 dark:bg-white/10" />

        {/* Subtle Rolling Hills */}
        <div className="absolute bottom-6 -left-6 w-36 h-16 rounded-t-full bg-emerald-400/55 dark:bg-emerald-900/55" />
        <div className="absolute bottom-6 -right-8 w-44 h-20 rounded-t-full bg-emerald-500/45 dark:bg-teal-900/50" />

        {/* Ground Blocks */}
        <div className="absolute bottom-0 inset-x-0 h-7 bg-gradient-to-b from-amber-700 to-amber-800 dark:from-slate-700 dark:to-slate-800 border-t-4 border-emerald-500 dark:border-emerald-400">
          <div className="w-full h-full opacity-25 bg-[linear-gradient(90deg,rgba(0,0,0,0.28)_1px,transparent_1px)] bg-[length:28px_100%]" />
        </div>

        {/* Spike Hazard in Center */}
        <svg
          viewBox="0 0 42 22"
          className="absolute bottom-7 left-1/2 -translate-x-1/2 w-9 h-5 drop-shadow-sm"
          aria-hidden="true"
        >
          <polygon points="0,22 7,3 14,22" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="14,22 21,3 28,22" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="28,22 35,3 42,22" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>

        {/* Spawn Ring hint during respawn */}
        {showRespawnPop && (
          <div
            className="absolute bottom-7 left-1/2 w-10 h-10 rounded-full border-2 border-white/80 pointer-events-none"
            style={{
              transform: `translate(-50%, 0) translateX(-56px) scale(${0.7 + avatarOpacity * 0.5})`,
              opacity: (1 - avatarOpacity) * 0.9,
            }}
          />
        )}

        {/* Classic Burst Particles */}
        {showClassicBurst &&
          CLASSIC_PARTICLES.map((p, idx) => {
            const px = p.vx * postHitSec;
            const py = p.vy * postHitSec + 290 * postHitSec * postHitSec;
            const pOpacity = Math.max(0, 1 - postHitMs / 780);
            return (
              <div
                key={idx}
                className="absolute bottom-11 left-1/2 rounded-[2px] pointer-events-none"
                style={{
                  width: p.size,
                  height: p.size,
                  backgroundColor: p.color,
                  opacity: pOpacity,
                  transform: `translate(-50%, 0) translate(${px}px, ${py}px) rotate(${(p.angle + p.spin * postHitSec) * 57.3}deg)`,
                  boxShadow: '0 0 6px rgba(239,68,68,0.45)',
                }}
              />
            );
          })}

        {/* Mario Closing Black Borders (behind avatar so spinning Cubio flies over it) */}
        {isMario && borderEase > 0.01 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none z-10"
            aria-hidden="true"
          >
            <path
              fill="#000000"
              fillRule="evenodd"
              d={
                100 - borderPadX * 2 > 1 && 100 - borderPadY * 2 > 1
                  ? `M0,0 H100 V100 H0 Z M${borderPadX},${borderPadY} H${100 - borderPadX} V${100 - borderPadY} H${borderPadX} Z`
                  : 'M0,0 H100 V100 H0 Z'
              }
            />
          </svg>
        )}

        {/* Fade-out blackout at end of Mario cycle */}
        {isMario && fadeOutBlack > 0.01 && (
          <div
            className="absolute inset-0 bg-black pointer-events-none z-10"
            style={{ opacity: fadeOutBlack }}
          />
        )}

        {/* Cubio Avatar */}
        <div
          className="absolute bottom-7 left-1/2 pointer-events-none z-20 will-change-transform"
          style={{
            transform: `translate(-50%, 0) translate(${avatarX}px, ${avatarY}px) rotate(${avatarRotate}deg) scale(${avatarScale})`,
            opacity: avatarOpacity,
            transformOrigin: 'center center',
          }}
        >
          <AvatarRenderer avatar={displayAvatar} size={avatarSize} />
        </div>

        {stageOverlayBadges}
      </div>

      {/* Label & Description */}
      <div className="text-left space-y-0.5 px-0.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-black text-slate-900 dark:text-white">{title}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isMario ? '78 ticks' : '35 ticks'}
          </span>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">{subtitle}</p>
      </div>
    </div>
  );

  if (onSelect) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect();
          }
        }}
        className={`relative w-full p-3.5 rounded-2xl backdrop-blur-xl border transition text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
          selected
            ? 'bg-indigo-500/15 dark:bg-indigo-500/20 border-indigo-500/80 dark:border-indigo-400/80 ring-2 ring-indigo-500/35 shadow-lg'
            : 'bg-white/60 dark:bg-white/[0.07] border-white/85 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/[0.12] hover:border-indigo-300/60 dark:hover:border-white/30'
        }`}
      >
        {replayButton}
        {content}
      </div>
    );
  }

  return (
    <div className="relative w-full p-3.5 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.07] border border-white/85 dark:border-white/15">
      {replayButton}
      {content}
    </div>
  );
};
