import React, { useCallback, useEffect, useState } from 'react';
import { Award, ArrowRight, Check, X } from 'lucide-react';
import {
  ACHIEVEMENTS_UNLOCKED_EVENT,
  type NewlyUnlockedAchievement,
} from '../services/achievementsService';
import { AchievementEmblem } from './AchievementBadge';
import { sounds } from '../services/sound';

const DISPLAY_DURATION_MS = 3000;

interface AchievementUnlockOverlayProps {
  onOpenAchievements?: () => void;
}

export const AchievementUnlockOverlay: React.FC<AchievementUnlockOverlayProps> = ({
  onOpenAchievements,
}) => {
  const [queue, setQueue] = useState<NewlyUnlockedAchievement[]>([]);
  const [totalInBatch, setTotalInBatch] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingPct, setRemainingPct] = useState(100);

  useEffect(() => {
    const onUnlocked = (event: Event) => {
      const custom = event as CustomEvent<NewlyUnlockedAchievement[]>;
      const list = Array.isArray(custom.detail) ? custom.detail : [];
      if (list.length === 0) return;

      sounds.playVictory();
      setQueue((prev) => {
        const seen = new Set(prev.map((p) => p.definition.id));
        const additions = list.filter((item) => !seen.has(item.definition.id));
        if (additions.length === 0) return prev;
        const next = [...prev, ...additions];
        setTotalInBatch((t) => (prev.length === 0 ? additions.length : t + additions.length));
        return next;
      });
    };

    window.addEventListener(ACHIEVEMENTS_UNLOCKED_EVENT, onUnlocked);
    return () => window.removeEventListener(ACHIEVEMENTS_UNLOCKED_EVENT, onUnlocked);
  }, []);

  const advance = useCallback(() => {
    sounds.playClick();
    setQueue((prev) => {
      if (prev.length <= 1) {
        setTotalInBatch(0);
        setCurrentIndex(0);
        return [];
      }
      setCurrentIndex((idx) => idx + 1);
      return prev.slice(1);
    });
  }, []);

  const skipAll = useCallback(() => {
    sounds.playClick();
    setQueue([]);
    setTotalInBatch(0);
    setCurrentIndex(0);
  }, []);

  const active = queue[0] || null;

  useEffect(() => {
    if (!active) {
      setRemainingPct(100);
      return;
    }

    const startTime = Date.now();
    setRemainingPct(100);

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.max(0, 100 - (elapsed / DISPLAY_DURATION_MS) * 100);
      setRemainingPct(pct);
    }, 40);

    const timer = window.setTimeout(() => {
      advance();
    }, DISPLAY_DURATION_MS);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timer);
    };
  }, [active, advance]);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault();
        advance();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        skipAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, advance, skipAll]);

  if (!active) return null;

  const isLast = queue.length <= 1;

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center p-4 backdrop-blur-lg bg-[#291002]/65"
      onClick={advance}
      role="dialog"
      aria-modal="true"
      aria-label={`Achievement unlocked: ${active.definition.title}`}
    >
      <div
        className="relative w-full max-w-md rounded-3xl backdrop-blur-2xl bg-[#ffc285]/80 dark:bg-[#291002]/75 border border-white/60 dark:border-white/20 shadow-2xl p-7 text-center space-y-5 cursor-pointer select-none"
        onClick={(e) => {
          e.stopPropagation();
          advance();
        }}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 px-3 py-1 rounded-xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] text-[11px] font-black uppercase tracking-wider">
            <Award className="w-3.5 h-3.5" />
            <span>Achievement Unlocked</span>
          </div>
          <div className="flex items-center gap-2">
            {totalInBatch > 1 && (
              <span className="text-xs font-black text-[#291002] dark:text-[#ffd2a3]">
                {Math.min(currentIndex + 1, totalInBatch)} / {totalInBatch}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                skipAll();
              }}
              aria-label="Close achievements overlay"
              className="w-8 h-8 rounded-xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 flex items-center justify-center text-[#291002] dark:text-[#fff4e8] shadow-sm transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Badge showcase */}
        <div className="flex justify-center pt-1">
          <AchievementEmblem achievement={active.definition} unlocked size="xl" />
        </div>

        <div className="space-y-1.5">
          <h2 className="text-2xl font-black text-[#291002] dark:text-[#ffe6cc] leading-tight">
            {active.definition.title}
          </h2>
          <p className="text-sm font-bold opacity-80">
            {active.definition.description}
          </p>
        </div>

        {/* Flat 3-second countdown bar */}
        <div className="space-y-1.5">
          <div className="w-full h-3 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20 overflow-hidden">
            <div
              className="h-full bg-[#ff9429]/85 dark:bg-[#cc5c00]/90 transition-all duration-75 ease-linear"
              style={{ width: `${remainingPct}%` }}
            />
          </div>
          <div className="text-[11px] font-bold opacity-75">
            Click anywhere to continue ({Math.max(1, Math.ceil((remainingPct / 100) * 3))}s)
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-center gap-3 pt-1">
          {!isLast && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                skipAll();
              }}
              className="px-4 py-2 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] shadow-sm text-xs font-black transition cursor-pointer"
            >
              Skip All ({queue.length})
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              advance();
            }}
            className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
          >
            <span>{isLast ? 'Awesome!' : 'Next Badge'}</span>
            {isLast ? <Check className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
          </button>
        </div>

        {onOpenAchievements && isLast && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              skipAll();
              onOpenAchievements();
            }}
            className="text-xs font-black underline text-[#b34d00] dark:text-[#ffae52] hover:opacity-80 cursor-pointer"
          >
            View all achievements at /achievements
          </button>
        )}
      </div>
    </div>
  );
};
