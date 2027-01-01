import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  RefreshCw,
} from 'lucide-react';
import {
  ACHIEVEMENTS_CATALOG,
  ACHIEVEMENTS_UPDATED_EVENT,
  evaluateAndUnlockAchievements,
  getAchievementProgressLabel,
  loadUnlockedAchievements,
  type AchievementCategory,
  type AchievementStatsSnapshot,
} from '../services/achievementsService';
import { AchievementEmblem } from './AchievementBadge';
import { sounds } from '../services/sound';

interface AchievementsViewProps {
  onBack: () => void;
}

type FilterTab = 'all' | 'unlocked' | 'locked' | AchievementCategory;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unlocked', label: 'Unlocked' },
  { id: 'locked', label: 'Locked' },
  { id: 'creator', label: 'Creator' },
  { id: 'gameplay', label: 'Gameplay' },
  { id: 'minigames', label: 'Mini Games' },
  { id: 'social', label: 'Social' },
  { id: 'events', label: 'Events' },
];

export const AchievementsView: React.FC<AchievementsViewProps> = ({ onBack }) => {
  const [unlockedMap, setUnlockedMap] = useState<Record<string, string>>(() =>
    loadUnlockedAchievements()
  );
  const [stats, setStats] = useState<AchievementStatsSnapshot | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');

  const runScan = useCallback(async (isManual: boolean) => {
    setScanning(true);
    if (isManual) setScanMessage('');
    try {
      const res = await evaluateAndUnlockAchievements({ includeCloud: true });
      setUnlockedMap(res.unlocked);
      setStats(res.stats);
      if (isManual) {
        if (res.newlyUnlocked.length > 0) {
          setScanMessage(
            `Unlocked ${res.newlyUnlocked.length} new ${
              res.newlyUnlocked.length === 1 ? 'badge' : 'badges'
            }!`
          );
        } else {
          setScanMessage('All earned achievements are up to date.');
        }
      }
    } finally {
      setScanning(false);
    }
  }, []);

  useEffect(() => {
    void runScan(false);
    const onUpdated = () => setUnlockedMap(loadUnlockedAchievements());
    window.addEventListener(ACHIEVEMENTS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(ACHIEVEMENTS_UPDATED_EVENT, onUpdated);
  }, [runScan]);

  const unlockedCount = useMemo(
    () => ACHIEVEMENTS_CATALOG.filter((a) => Boolean(unlockedMap[a.id])).length,
    [unlockedMap]
  );
  const totalCount = ACHIEVEMENTS_CATALOG.length;
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const filtered = useMemo(() => {
    return ACHIEVEMENTS_CATALOG.filter((def) => {
      const isUnlocked = Boolean(unlockedMap[def.id]);
      if (activeTab === 'all') return true;
      if (activeTab === 'unlocked') return isUnlocked;
      if (activeTab === 'locked') return !isUnlocked;
      return def.category === activeTab;
    });
  }, [activeTab, unlockedMap]);

  return (
    <div className="min-h-screen w-full bg-[#ffc285] dark:bg-[#291002] text-[#291002] dark:text-[#ffe6cc] p-4 sm:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onBack();
              }}
              className="px-4 py-2.5 rounded-2xl backdrop-blur-2xl bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] font-black text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/55 dark:border-[#ffae52]/40 shadow-md flex items-center justify-center">
                <Award className="w-6 h-6 text-white dark:text-[#fff4e8]" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black leading-none">
                  Achievements
                </h1>
                <p className="text-xs font-bold opacity-75 mt-1">
                  Earn badges by creating maps, setting records, playing mini games, and exploring Cubio.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={scanning}
            onClick={() => {
              sounds.playClick();
              void runScan(true);
            }}
            className="px-4 py-2.5 rounded-2xl backdrop-blur-2xl bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md font-black text-xs flex items-center gap-2 cursor-pointer disabled:opacity-60 transition"
          >
            <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Checking Stats...' : 'Check My Stats'}</span>
          </button>
        </div>

        {/* Summary card */}
        <div className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 shadow-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-lg font-black">
              {unlockedCount} / {totalCount} Badges Unlocked
            </div>
            <div className="px-3 py-1 rounded-xl backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] text-xs font-black">
              {pct}% Complete
            </div>
          </div>
          <div className="w-full h-4 rounded-xl backdrop-blur-xl bg-white/35 dark:bg-white/10 border border-white/55 dark:border-white/20 overflow-hidden">
            <div
              className="h-full bg-[#ff9429]/85 dark:bg-[#cc5c00]/90 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          {scanMessage && (
            <div className="text-xs font-black text-[#b34d00] dark:text-[#ffae52] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{scanMessage}</span>
            </div>
          )}
        </div>

        {/* Category Filter Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {FILTER_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setActiveTab(tab.id);
                }}
                className={`px-3.5 py-2 rounded-2xl text-xs font-black border backdrop-blur-2xl cursor-pointer transition ${
                  active
                    ? 'bg-[#ff9429]/75 hover:bg-[#ffa64d]/90 dark:bg-[#cc5c00]/75 dark:hover:bg-[#e06600]/90 border-white/55 dark:border-[#ffae52]/40 text-white dark:text-[#fff4e8] shadow-md'
                    : 'bg-white/35 hover:bg-white/50 dark:bg-white/[0.1] dark:hover:bg-white/[0.18] border-white/60 dark:border-white/20 text-[#291002] dark:text-[#fff4e8] shadow-sm'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Badge Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-3xl backdrop-blur-2xl bg-white/30 dark:bg-white/[0.08] border border-white/55 dark:border-white/20 p-10 text-center space-y-2 shadow-lg">
            <div className="text-base font-black">No badges in this filter yet</div>
            <p className="text-xs font-bold opacity-75">
              Keep playing maps, building levels, or check your stats above to unlock more badges.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((def) => {
              const unlockedAt = unlockedMap[def.id];
              const isUnlocked = Boolean(unlockedAt);
              const progressText = stats ? getAchievementProgressLabel(def, stats) : '';
              return (
                <div
                  key={def.id}
                  className={`rounded-3xl p-4 border backdrop-blur-2xl flex items-start gap-4 transition ${
                    isUnlocked
                      ? 'bg-white/35 dark:bg-white/[0.1] border-white/60 dark:border-white/25 shadow-md'
                      : 'bg-white/20 dark:bg-white/[0.05] border-white/40 dark:border-white/10 opacity-80'
                  }`}
                >
                  <AchievementEmblem achievement={def} unlocked={isUnlocked} size="md" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-black leading-tight text-[#291002] dark:text-[#ffe6cc]">
                        {def.title}
                      </h3>
                      {isUnlocked && (
                        <span className="shrink-0 px-2 py-0.5 rounded-lg backdrop-blur-xl bg-[#ff9429]/75 dark:bg-[#cc5c00]/75 border border-white/50 text-white dark:text-[#fff4e8] text-[10px] font-black">
                          Earned
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-bold opacity-80 leading-snug">
                      {def.description}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] font-black text-[#b34d00] dark:text-[#ffae52]">
                      <span>{def.requirementLabel}</span>
                      {progressText && <span>{progressText}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
