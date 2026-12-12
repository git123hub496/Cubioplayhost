import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Lock,
  Play,
  Share2,
  SplitSquareHorizontal,
  Timer,
  Trophy,
  User,
} from 'lucide-react';
import { AvatarConfig, GameMap } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { DancingAvatar } from './DancingAvatar';
import { OfficialTag } from './OfficialTag';
import { MapThumbnail } from './MapThumbnail';
import { ProfileModal } from './ProfileModal';
import {
  CUBIO_DEFAULT_AVATAR,
  ZUBIO_DEFAULT_AVATAR,
  ZUBIO_DESCRIPTION,
  ensureOfficialZubioAccount,
  fetchCubioAvatar,
  fetchZubioAvatar,
} from '../services/cubioService';
import {
  ZUBIO_TOTAL_STAGES,
  ZUBIO_WORLD_NODES,
  ZubioPlayMode,
  getHighestUnlockedZubioStage,
  getZubioProgress,
  getZubioStageByNumber,
  isZubioStageUnlocked,
} from '../services/zubioCampaign';
import { formatRecordTimeMs } from '../services/mapStorage';
import { sounds } from '../services/sound';

interface ZubioWorldViewProps {
  avatar: AvatarConfig;
  initialMode?: ZubioPlayMode;
  onPlaySoloZubio: (map: GameMap, stageNumber: number) => void;
  onPlayCubioZubioSplitScreen: (map: GameMap, stageNumber: number) => void;
  onPlayAnyMap?: (map: GameMap) => void;
  onBack: () => void;
}

export const ZubioWorldView: React.FC<ZubioWorldViewProps> = ({
  avatar,
  initialMode = 'solo',
  onPlaySoloZubio,
  onPlayCubioZubioSplitScreen,
  onPlayAnyMap,
  onBack,
}) => {
  const [mode, setMode] = useState<ZubioPlayMode>(initialMode);
  const [zubioAvatar, setZubioAvatar] = useState<AvatarConfig>(ZUBIO_DEFAULT_AVATAR);
  const [cubioAvatar, setCubioAvatar] = useState<AvatarConfig>(CUBIO_DEFAULT_AVATAR);
  const [soloProgress, setSoloProgress] = useState(() => getZubioProgress('solo'));
  const [twinProgress, setTwinProgress] = useState(() => getZubioProgress('twin'));
  const [selectedStage, setSelectedStage] = useState<number>(() =>
    getHighestUnlockedZubioStage(initialMode)
  );
  const [showZubioProfile, setShowZubioProfile] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    void ensureOfficialZubioAccount();
    fetchZubioAvatar().then(setZubioAvatar);
    fetchCubioAvatar().then(setCubioAvatar);
  }, []);

  useEffect(() => {
    const syncProgress = () => {
      setSoloProgress(getZubioProgress('solo'));
      setTwinProgress(getZubioProgress('twin'));
    };
    window.addEventListener('cag_zubio_progress_updated', syncProgress);
    window.addEventListener('storage', syncProgress);
    return () => {
      window.removeEventListener('cag_zubio_progress_updated', syncProgress);
      window.removeEventListener('storage', syncProgress);
    };
  }, []);

  const activeProgress = mode === 'twin' ? twinProgress : soloProgress;
  const highestUnlocked = useMemo(() => {
    let highest = 1;
    for (let i = 1; i <= ZUBIO_TOTAL_STAGES; i++) {
      if (activeProgress.clearedStages[i]) {
        highest = Math.min(ZUBIO_TOTAL_STAGES, i + 1);
      } else {
        break;
      }
    }
    return highest;
  }, [activeProgress]);

  useEffect(() => {
    if (!isZubioStageUnlocked(selectedStage, mode)) {
      setSelectedStage(highestUnlocked);
    }
  }, [mode, highestUnlocked, selectedStage]);

  const soloClearedCount = Object.keys(soloProgress.clearedStages).length;
  const twinClearedCount = Object.keys(twinProgress.clearedStages).length;
  const activeClearedCount = mode === 'twin' ? twinClearedCount : soloClearedCount;

  const selectedNode = useMemo(
    () => ZUBIO_WORLD_NODES.find((n) => n.stage === selectedStage) || ZUBIO_WORLD_NODES[0],
    [selectedStage]
  );
  const selectedMap = useMemo(() => getZubioStageByNumber(selectedStage), [selectedStage]);
  const selectedClearEntry = activeProgress.clearedStages[selectedStage];
  const selectedUnlocked = isZubioStageUnlocked(selectedStage, mode);

  const handleCopyShareLink = () => {
    sounds.playClick();
    const url = `${window.location.origin}/Zubio`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2200);
  };

  const handleSelectStage = (stageNum: number) => {
    const unlocked = isZubioStageUnlocked(stageNum, mode);
    if (!unlocked) {
      sounds.playErase();
      return;
    }
    sounds.playClick();
    setSelectedStage(stageNum);
  };

  const handleLaunchStage = () => {
    if (!selectedUnlocked) return;
    sounds.playClick();
    if (mode === 'twin') {
      onPlayCubioZubioSplitScreen(selectedMap, selectedStage);
    } else {
      onPlaySoloZubio(selectedMap, selectedStage);
    }
  };

  const pathSegments = useMemo(() => {
    const segments: Array<{
      id: string;
      d: string;
      cleared: boolean;
      unlocked: boolean;
    }> = [];
    for (let i = 0; i < ZUBIO_WORLD_NODES.length - 1; i++) {
      const a = ZUBIO_WORLD_NODES[i];
      const b = ZUBIO_WORLD_NODES[i + 1];
      const midX = (a.xPercent + b.xPercent) / 2;
      const d = `M ${a.xPercent} ${a.yPercent} C ${midX} ${a.yPercent}, ${midX} ${b.yPercent}, ${b.xPercent} ${b.yPercent}`;
      const cleared = Boolean(activeProgress.clearedStages[a.stage]);
      const unlocked = isZubioStageUnlocked(b.stage, mode);
      segments.push({
        id: `${a.stage}-${b.stage}`,
        d,
        cleared,
        unlocked,
      });
    }
    return segments;
  }, [activeProgress, mode]);

  return (
    <FullScreenGlassShell
      title="Zubio World"
      subtitle="Cubio's purple twin · Go in order from Place 1 to Place 10"
      onBack={onBack}
      backLabel="Home"
      maxWidthClass="max-w-6xl"
      icon={
        <div
          className="w-6 h-6 rounded-lg flex items-center justify-center"
          style={{
            background: 'linear-gradient(135deg, #a855f7, #7e22ce)',
            boxShadow: '0 2px 10px rgba(147, 51, 234, 0.45)',
          }}
        >
          <span className="text-[11px] font-black text-white">Z</span>
        </div>
      }
      headerRight={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowZubioProfile(true);
            }}
            className="px-3 py-2 rounded-2xl backdrop-blur-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
            style={{
              backgroundColor: 'rgba(147, 51, 234, 0.22)',
              border: '1px solid rgba(192, 132, 252, 0.65)',
              color: '#f3e8ff',
            }}
          >
            <User className="w-3.5 h-3.5" />
            <span>Zubio Account</span>
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/60 hover:bg-white/85 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Copied /Zubio' : 'Share /Zubio'}</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Twin Intro & Mode Switcher */}
        <section
          className="rounded-3xl backdrop-blur-2xl p-5 sm:p-6 shadow-xl relative overflow-hidden"
          style={{
            background:
              mode === 'twin'
                ? 'linear-gradient(135deg, rgba(249,115,22,0.18), rgba(147,51,234,0.22))'
                : 'linear-gradient(135deg, rgba(147,51,234,0.22), rgba(88,28,135,0.22))',
            border: '1px solid rgba(192, 132, 252, 0.5)',
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div
                className="p-3 rounded-3xl backdrop-blur-xl shrink-0 flex items-center gap-2"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.16)',
                  border: '1px solid rgba(255, 255, 255, 0.35)',
                }}
              >
                {mode === 'twin' && (
                  <DancingAvatar avatar={cubioAvatar} size={50} rank={0} showMusicNotes={false} />
                )}
                <DancingAvatar avatar={zubioAvatar} size={56} rank={1} showMusicNotes={true} />
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                    {mode === 'twin' ? 'Cubio & Zubio' : 'Zubio'}
                  </h2>
                  <OfficialTag size="sm" variant="zubio" />
                  {mode === 'twin' && <OfficialTag size="sm" variant="cubio" />}
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 max-w-2xl leading-relaxed">
                  {mode === 'twin'
                    ? 'Two-player split-screen adventure: Player 1 controls orange Cubio (WASD) while Player 2 controls purple Zubio (Arrow Keys). Clear each place in order together!'
                    : ZUBIO_DESCRIPTION}
                </p>
              </div>
            </div>

            {/* Mode Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 shrink-0 lg:w-[420px]">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setMode('solo');
                }}
                className="p-3.5 rounded-2xl backdrop-blur-xl text-left transition cursor-pointer flex items-center gap-3"
                style={{
                  backgroundColor:
                    mode === 'solo' ? 'rgba(147, 51, 234, 0.32)' : 'rgba(255, 255, 255, 0.16)',
                  border:
                    mode === 'solo'
                      ? '2px solid rgba(192, 132, 252, 0.9)'
                      : '1px solid rgba(255, 255, 255, 0.25)',
                }}
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: '#9333ea', color: '#ffffff' }}
                >
                  <Play className="w-4 h-4 fill-current" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900 dark:text-white">Zubio</div>
                  <div className="text-[11px] font-semibold opacity-80">
                    Solo Purple Run · {soloClearedCount}/{ZUBIO_TOTAL_STAGES}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setMode('twin');
                }}
                className="p-3.5 rounded-2xl backdrop-blur-xl text-left transition cursor-pointer flex items-center gap-3"
                style={{
                  background:
                    mode === 'twin'
                      ? 'linear-gradient(135deg, rgba(249,115,22,0.34), rgba(147,51,234,0.34))'
                      : 'rgba(255, 255, 255, 0.16)',
                  border:
                    mode === 'twin'
                      ? '2px solid rgba(251, 146, 60, 0.9)'
                      : '1px solid rgba(255, 255, 255, 0.25)',
                }}
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #f97316, #9333ea)',
                    color: '#ffffff',
                  }}
                >
                  <SplitSquareHorizontal className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    Cubio & Zubio
                  </div>
                  <div className="text-[11px] font-semibold opacity-80">
                    Split-Screen · {twinClearedCount}/{ZUBIO_TOTAL_STAGES}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* Ordered World Path Selector */}
        <section
          className="rounded-3xl backdrop-blur-2xl p-4 sm:p-6 shadow-xl space-y-4 relative overflow-hidden"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.12)',
            border: '1px solid rgba(192, 132, 252, 0.42)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                World Path · Places in Order
              </h3>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Clear each place on the path to unlock the next destination ({activeClearedCount} of{' '}
                {ZUBIO_TOTAL_STAGES} cleared).
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span
                className="px-2.5 py-1 rounded-xl backdrop-blur-md"
                style={{
                  backgroundColor: 'rgba(147, 51, 234, 0.24)',
                  border: '1px solid rgba(192, 132, 252, 0.55)',
                  color: '#f3e8ff',
                }}
              >
                Current Stop: Place {highestUnlocked}
              </span>
            </div>
          </div>

          {/* Interactive Winding Path World Map (Desktop / Tablet & Horizontal Scrollable on Tiny Screens) */}
          <div className="overflow-x-auto pb-2">
            <div
              className="relative min-w-[740px] h-[360px] sm:h-[400px] rounded-3xl backdrop-blur-xl overflow-hidden"
              style={{
                background:
                  'radial-gradient(circle at 18% 25%, rgba(168, 85, 247, 0.22), transparent 50%), radial-gradient(circle at 82% 70%, rgba(249, 115, 22, 0.16), transparent 52%), rgba(15, 23, 42, 0.36)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
              }}
            >
              {/* Decorative World Grid Lines */}
              <div
                className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.18) 1px, transparent 1px)',
                  backgroundSize: '48px 48px',
                }}
              />

              {/* Winding Path SVG */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
              >
                <defs>
                  <linearGradient id="zubioTwinGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#f97316" />
                    <stop offset="100%" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                {pathSegments.map((seg) => (
                  <g key={seg.id}>
                    <path
                      d={seg.d}
                      fill="none"
                      stroke="rgba(15, 23, 42, 0.55)"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <path
                      d={seg.d}
                      fill="none"
                      stroke={
                        seg.cleared
                          ? mode === 'twin'
                            ? 'url(#zubioTwinGrad)'
                            : '#a855f7'
                          : seg.unlocked
                            ? '#c084fc'
                            : 'rgba(255, 255, 255, 0.28)'
                      }
                      strokeWidth={seg.cleared ? '1.35' : '0.95'}
                      strokeDasharray={seg.cleared ? undefined : '2.2 2.2'}
                      strokeLinecap="round"
                    />
                  </g>
                ))}
              </svg>

              {/* Path Nodes */}
              {ZUBIO_WORLD_NODES.map((node) => {
                const cleared = Boolean(activeProgress.clearedStages[node.stage]);
                const unlocked = isZubioStageUnlocked(node.stage, mode);
                const isSelected = node.stage === selectedStage;
                const isCurrentFrontier = node.stage === highestUnlocked && !cleared;

                return (
                  <div
                    key={node.mapId}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                    style={{
                      left: `${node.xPercent}%`,
                      top: `${node.yPercent}%`,
                      zIndex: isSelected ? 20 : 10,
                    }}
                  >
                    {isSelected && (
                      <div className="mb-1 flex items-end justify-center pointer-events-none drop-shadow-lg">
                        {mode === 'twin' ? (
                          <div className="flex items-end -space-x-2">
                            <DancingAvatar avatar={cubioAvatar} size={30} rank={0} />
                            <DancingAvatar avatar={zubioAvatar} size={32} rank={1} />
                          </div>
                        ) : (
                          <DancingAvatar avatar={zubioAvatar} size={34} rank={1} />
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => handleSelectStage(node.stage)}
                      disabled={!unlocked}
                      title={
                        unlocked
                          ? `${node.stage}. ${node.placeTitle}`
                          : `Locked — Clear Place ${node.stage - 1} first`
                      }
                      className={`relative w-11 h-11 rounded-2xl backdrop-blur-xl flex items-center justify-center font-black text-sm transition ${
                        unlocked ? 'cursor-pointer hover:scale-110' : 'cursor-not-allowed opacity-60'
                      }`}
                      style={{
                        backgroundColor: cleared
                          ? '#9333ea'
                          : isSelected
                            ? 'rgba(168, 85, 247, 0.85)'
                            : unlocked
                              ? 'rgba(255, 255, 255, 0.25)'
                              : 'rgba(15, 23, 42, 0.55)',
                        border: isSelected
                          ? '2.5px solid #ffffff'
                          : isCurrentFrontier
                            ? '2px solid #f97316'
                            : '1.5px solid rgba(255, 255, 255, 0.45)',
                        color: '#ffffff',
                        boxShadow: isSelected
                          ? '0 0 22px rgba(168, 85, 247, 0.85)'
                          : cleared
                            ? '0 4px 14px rgba(147, 51, 234, 0.45)'
                            : undefined,
                      }}
                    >
                      {cleared ? (
                        <Check className="w-5 h-5" />
                      ) : unlocked ? (
                        <span>{node.stage}</span>
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </button>

                    <div
                      className="mt-1 px-2 py-0.5 rounded-lg backdrop-blur-md text-[10px] font-bold whitespace-nowrap max-w-[116px] truncate"
                      style={{
                        backgroundColor: isSelected
                          ? 'rgba(147, 51, 234, 0.78)'
                          : 'rgba(15, 23, 42, 0.65)',
                        border: '1px solid rgba(255, 255, 255, 0.22)',
                        color: '#ffffff',
                      }}
                    >
                      {node.stage}. {node.placeTitle}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Selected Place Detail & Launch Card */}
        <section
          className="rounded-3xl backdrop-blur-2xl p-5 shadow-xl flex flex-col md:flex-row items-stretch md:items-center gap-5"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            border: '1px solid rgba(192, 132, 252, 0.45)',
          }}
        >
          <div className="w-full md:w-64 h-36 rounded-2xl overflow-hidden shrink-0 border border-white/30">
            <MapThumbnail map={selectedMap} compact className="w-full h-full object-cover" />
          </div>

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2.5 py-0.5 rounded-lg text-[11px] font-black"
                style={{
                  backgroundColor: 'rgba(147, 51, 234, 0.35)',
                  border: '1px solid rgba(192, 132, 252, 0.65)',
                  color: '#f3e8ff',
                }}
              >
                {selectedNode.landmark}
              </span>
              <span className="px-2.5 py-0.5 rounded-lg backdrop-blur-md bg-white/25 dark:bg-white/10 border border-white/30 text-[11px] font-bold">
                {selectedNode.theme} · {selectedNode.difficulty}
              </span>
              {selectedClearEntry && (
                <span className="px-2.5 py-0.5 rounded-lg backdrop-blur-md bg-emerald-500/20 border border-emerald-400/45 text-emerald-700 dark:text-emerald-200 text-[11px] font-bold inline-flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  <span>Cleared · Best {formatRecordTimeMs(selectedClearEntry.bestTimeMs)}</span>
                </span>
              )}
            </div>

            <h3 className="text-xl font-black text-slate-900 dark:text-white">
              {selectedNode.stage}. {selectedNode.placeTitle}
            </h3>
            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {selectedNode.subtitle}
            </p>
          </div>

          <div className="flex flex-col gap-2 shrink-0 md:w-56">
            <button
              type="button"
              onClick={handleLaunchStage}
              disabled={!selectedUnlocked}
              className="w-full py-3.5 px-5 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-2 cursor-pointer transition hover:scale-[1.02] active:scale-[0.98] shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                background:
                  mode === 'twin'
                    ? 'linear-gradient(135deg, #f97316, #9333ea)'
                    : 'linear-gradient(135deg, #a855f7, #7e22ce)',
                boxShadow: '0 8px 24px rgba(147, 51, 234, 0.4)',
              }}
            >
              {mode === 'twin' ? (
                <>
                  <SplitSquareHorizontal className="w-4 h-4" />
                  <span>Play Cubio & Zubio</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play as Zubio</span>
                </>
              )}
            </button>
            <div className="text-[11px] text-center text-slate-700 dark:text-slate-300 font-semibold flex items-center justify-center gap-1">
              <Timer className="w-3 h-3" />
              <span>
                {mode === 'twin'
                  ? 'P1 Cubio (WASD) · P2 Zubio (Arrows)'
                  : 'Playing as purple Zubio · Solo run'}
              </span>
            </div>
          </div>
        </section>
      </div>

      {showZubioProfile && (
        <ProfileModal
          onClose={() => setShowZubioProfile(false)}
          targetProfileId="zubio"
          targetAuthorName="Zubio"
          currentAvatar={avatar}
          onPlayMap={(m) => {
            setShowZubioProfile(false);
            onPlayAnyMap?.(m);
          }}
        />
      )}
    </FullScreenGlassShell>
  );
};
