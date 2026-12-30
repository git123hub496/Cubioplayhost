import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { GameMap, WorldRecordClaimResult } from '../types';
import { likeMap, hasLikedMap, formatRecordTimeMs, formatMapAuthors } from '../services/mapStorage';
import { sounds } from '../services/sound';
import {
  Trophy,
  RotateCcw,
  ArrowRight,
  Heart,
  Share2,
  Check,
  Cloud,
  Users,
  Sparkles,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Layers,
  Compass,
  Star,
  Pencil,
  Rocket,
  Gamepad2,
  Target,
  Bookmark,
  Play,
} from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { MapThumbnail } from './MapThumbnail';
import { PartyData, getPartyPlayerId } from '../services/partyService';
import {
  FEED_UPDATED_EVENT,
  isFeedFavoriteMap,
  recordFeedMapLiked,
  toggleFeedFavoriteMap,
  useMyFeedHidden,
} from '../services/myFeedService';
import { isInputCaptureActive } from '../services/controlsService';

interface VictoryModalProps {
  map: GameMap;
  clearTimeMs: number;
  deaths: number;
  starCoinsCollected?: number;
  starCoinsTotal?: number;
  isVerificationMode?: boolean;
  isEditorPlaytest?: boolean;
  checkingWorldRecord?: boolean;
  worldRecordResult?: WorldRecordClaimResult | null;
  petsEquippedBlockedWr?: boolean;
  localAccountBlockedWr?: boolean;
  party?: PartyData | null;
  onSelectPartyWorldStage?: (stageIndex: number) => void;
  worldProgress?: {
    worldTitle: string;
    currentStageIndex: number;
    totalStages: number;
    hasNextStage: boolean;
  } | null;
  onNextWorldStage?: () => void;
  onReturnToWorldTimeline?: () => void;
  paperWhiteInfo?: {
    levelNumber: number;
    totalLevels: number;
    hasNextLevel: boolean;
    bestTimeMs?: number;
  } | null;
  onNextPaperWhiteLevel?: () => void;
  newWorldInfo?: {
    levelNumber: number;
    totalLevels: number;
    chapterTitle: string;
    hasNextLevel: boolean;
    bestTimeMs?: number;
  } | null;
  onNextNewWorldLevel?: () => void;
  retroInfo?: {
    levelNumber: number;
    stageCode: string;
    worldNumber: number;
    worldTitle: string;
    totalLevels: number;
    hasNextLevel: boolean;
    bestTimeMs?: number;
  } | null;
  onNextRetroLevel?: () => void;
  zubioInfo?: {
    stageNumber: number;
    totalStages: number;
    placeTitle: string;
    hasNextStage: boolean;
    bestTimeMs?: number;
  } | null;
  onNextZubioStage?: () => void;
  onReplay: () => void;
  onPlayAnother?: () => void;
  onSeeCubioMaps?: () => void;
  onBackToMenu: () => void;
  onContinueToPublish?: () => void;
  recommendedMaps?: Array<{ map: GameMap; reason: string; primaryTag: string }>;
  onPlayRecommendedMap?: (map: GameMap) => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  map,
  clearTimeMs,
  deaths,
  starCoinsCollected = 0,
  starCoinsTotal,
  isVerificationMode = false,
  isEditorPlaytest = false,
  checkingWorldRecord = false,
  worldRecordResult = null,
  petsEquippedBlockedWr = false,
  localAccountBlockedWr = false,
  party = null,
  onSelectPartyWorldStage,
  worldProgress = null,
  onNextWorldStage,
  onReturnToWorldTimeline,
  paperWhiteInfo = null,
  onNextPaperWhiteLevel,
  newWorldInfo = null,
  onNextNewWorldLevel,
  retroInfo = null,
  onNextRetroLevel,
  zubioInfo = null,
  onNextZubioStage,
  onReplay,
  onPlayAnother,
  onSeeCubioMaps,
  onBackToMenu,
  onContinueToPublish,
  recommendedMaps = [],
  onPlayRecommendedMap,
}) => {
  const [liked, setLiked] = useState(() => hasLikedMap(map.id));
  const [favorited, setFavorited] = useState(() => isFeedFavoriteMap(map.id));
  const [, setFeedVersion] = useState(0);
  const hideMyFeed = useMyFeedHidden();
  const [copied, setCopied] = useState(false);
  const myPartyPlayerId = getPartyPlayerId();
  const isPartyHost = Boolean(party && party.hostId === myPartyPlayerId);
  const celebratedWrRef = useRef(false);

  useEffect(() => {
    const sync = () => {
      setFavorited(isFeedFavoriteMap(map.id));
      setFeedVersion((v) => v + 1);
    };
    window.addEventListener(FEED_UPDATED_EVENT, sync);
    return () => window.removeEventListener(FEED_UPDATED_EVENT, sync);
  }, [map.id]);

  const wonWorldRecord = Boolean(!isVerificationMode && !localAccountBlockedWr && worldRecordResult?.wonWorldRecord);
  const isPetWrRun = Boolean(worldRecordResult?.isPetWorldRecord || petsEquippedBlockedWr);
  const resolvedStarTotal =
    typeof starCoinsTotal === 'number' && starCoinsTotal > 0
      ? starCoinsTotal
      : map.elements.filter((el) => el.type === 'starcoin').length;
  const resolvedStarCollected = Math.min(resolvedStarTotal, Math.max(0, starCoinsCollected));

  useEffect(() => {
    if (!wonWorldRecord || celebratedWrRef.current) return;
    celebratedWrRef.current = true;
    sounds.playWorldRecord();

    const goldPalette = ['#facc15', '#fbbf24', '#f59e0b', '#fde047', '#38bdf8', '#34d399', '#f472b6'];
    confetti({
      particleCount: 110,
      spread: 90,
      origin: { x: 0.5, y: 0.52 },
      colors: goldPalette,
    });

    const t1 = window.setTimeout(() => {
      confetti({
        particleCount: 65,
        angle: 60,
        spread: 65,
        origin: { x: 0.14, y: 0.65 },
        colors: goldPalette,
      });
      confetti({
        particleCount: 65,
        angle: 120,
        spread: 65,
        origin: { x: 0.86, y: 0.65 },
        colors: goldPalette,
      });
    }, 180);

    const t2 = window.setTimeout(() => {
      confetti({
        particleCount: 80,
        spread: 110,
        startVelocity: 32,
        origin: { x: 0.5, y: 0.35 },
        colors: ['#facc15', '#fde047', '#f59e0b', '#ffffff'],
      });
    }, 420);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [wonWorldRecord]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isInputCaptureActive()) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'KeyR' && (!party || isPartyHost)) {
        e.preventDefault();
        e.stopPropagation();
        sounds.playClick();
        onReplay();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        sounds.playClick();
        if (isVerificationMode && onContinueToPublish) {
          onContinueToPublish();
        } else if (worldProgress && onReturnToWorldTimeline) {
          onReturnToWorldTimeline();
        } else {
          onBackToMenu();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [
    party,
    isPartyHost,
    isVerificationMode,
    worldProgress,
    onReplay,
    onContinueToPublish,
    onReturnToWorldTimeline,
    onBackToMenu,
  ]);

  const formattedTime = (ms: number) => formatRecordTimeMs(ms);

  const handleLike = async () => {
    sounds.playCoin();
    recordFeedMapLiked(map);
    const success = await likeMap(map.id);
    if (success) setLiked(true);
  };

  const handleShare = () => {
    sounds.playClick();
    const url = `${window.location.origin}${window.location.pathname}#/play/${map.id}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const titleText = isVerificationMode
    ? 'Map Verified!'
    : wonWorldRecord && isPetWrRun
    ? 'New Pet World Record!'
    : wonWorldRecord
    ? 'New World Record!'
    : worldProgress && !worldProgress.hasNextStage
    ? 'World Complete!'
    : worldProgress
    ? `Stage ${worldProgress.currentStageIndex + 1} Clear!`
    : paperWhiteInfo && !paperWhiteInfo.hasNextLevel
    ? 'PaperWhite Complete!'
    : paperWhiteInfo
    ? `PaperWhite Level ${paperWhiteInfo.levelNumber} Clear!`
    : newWorldInfo && !newWorldInfo.hasNextLevel
    ? 'New World Conquered!'
    : newWorldInfo
    ? `New World Level ${newWorldInfo.levelNumber} Clear!`
    : retroInfo && !retroInfo.hasNextLevel
    ? 'Retro Campaign Complete!'
    : retroInfo
    ? `Retro ${retroInfo.stageCode} Clear!`
    : zubioInfo && !zubioInfo.hasNextStage
    ? 'Zubio World Complete!'
    : zubioInfo
    ? `Place ${zubioInfo.stageNumber} Clear!`
    : 'Course Clear!';

  const activeWrTimeMs = isPetWrRun
    ? (worldRecordResult && worldRecordResult.newRecordTimeMs > 0
        ? worldRecordResult.newRecordTimeMs
        : map.petWorldRecordTimeMs) || 0
    : (worldRecordResult && worldRecordResult.newRecordTimeMs > 0
        ? worldRecordResult.newRecordTimeMs
        : map.worldRecordTimeMs) || 0;
  const activeWrHolder = isPetWrRun
    ? (worldRecordResult && worldRecordResult.holderName
        ? worldRecordResult.holderName
        : map.petWorldRecordHolderName) || 'Player'
    : (worldRecordResult && worldRecordResult.holderName
        ? worldRecordResult.holderName
        : map.worldRecordHolderName) || 'Player';
  const activePetWrLabel =
    worldRecordResult?.petNamesLabel || map.petWorldRecordPetsLabel || '';

  return (
    <FullScreenGlassShell
      title={titleText}
      subtitle={worldProgress ? `${worldProgress.worldTitle} · ${map.title}` : map.title}
      icon={<Trophy className="w-5 h-5 text-amber-500 dark:text-amber-300" />}
      onBack={
        isVerificationMode
          ? onContinueToPublish
          : worldProgress && onReturnToWorldTimeline
          ? onReturnToWorldTimeline
          : onBackToMenu
      }
      backLabel={
        isVerificationMode || isEditorPlaytest
          ? 'Back to Editor'
          : party
          ? 'Party Lobby'
          : worldProgress
          ? 'World Timeline'
          : zubioInfo
          ? 'Zubio World'
          : retroInfo
          ? 'Cubio Retro'
          : paperWhiteInfo || newWorldInfo
          ? 'Cubio Home'
          : 'Explore Maps'
      }
      maxWidthClass="max-w-xl"
    >
      <div className="backdrop-blur-2xl bg-white/55 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 rounded-3xl p-6 sm:p-8 shadow-xl text-center space-y-5 relative overflow-hidden">
        {wonWorldRecord && (
          <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-72 h-44 rounded-full bg-amber-400/25 blur-3xl pointer-events-none" />
        )}

        {/* Centerpiece Trophy Icon */}
        <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
          {wonWorldRecord && (
            <div className="absolute inset-0 rounded-3xl bg-amber-400/30 blur-xl animate-pulse" />
          )}
          <div
            className={`relative w-20 h-20 rounded-3xl backdrop-blur-xl flex items-center justify-center shadow-lg transition-transform duration-500 ${
              wonWorldRecord
                ? 'bg-gradient-to-br from-amber-400/45 via-yellow-300/30 to-orange-400/40 border-2 border-amber-300/90 text-amber-500 dark:text-amber-200 scale-110 ring-4 ring-amber-400/30'
                : 'bg-amber-400/25 border border-amber-400/50 text-amber-600 dark:text-amber-300'
            }`}
          >
            <Trophy className={wonWorldRecord ? 'w-11 h-11 drop-shadow-md' : 'w-10 h-10'} />
            {wonWorldRecord && (
              <span className="absolute -top-2 -right-2 w-7 h-7 rounded-2xl backdrop-blur-xl bg-amber-500 border border-white/80 text-white flex items-center justify-center shadow-md">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white mb-1">
            {titleText}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">
            {isVerificationMode
              ? 'You cleared your own course from start to finish. It is now officially beatable and ready for publishing!'
              : worldProgress && !worldProgress.hasNextStage
              ? `You conquered every stage in "${worldProgress.worldTitle}"!`
              : worldProgress
              ? `Cleared Stage ${worldProgress.currentStageIndex + 1} of ${worldProgress.totalStages} in "${worldProgress.worldTitle}".`
              : paperWhiteInfo && !paperWhiteInfo.hasNextLevel
              ? `You conquered all ${paperWhiteInfo.totalLevels} levels of Cubio PaperWhite!`
              : paperWhiteInfo
              ? `Cleared Stage ${paperWhiteInfo.levelNumber} of ${paperWhiteInfo.totalLevels} in Cubio PaperWhite.`
              : newWorldInfo && !newWorldInfo.hasNextLevel
              ? `You conquered all ${newWorldInfo.totalLevels} stages of Cubio New World!`
              : newWorldInfo
              ? `Cleared Stage ${newWorldInfo.levelNumber} of ${newWorldInfo.totalLevels} · ${newWorldInfo.chapterTitle}.`
              : retroInfo && !retroInfo.hasNextLevel
              ? `You conquered all ${retroInfo.totalLevels} stages of Cubio Retro!`
              : retroInfo
              ? `Cleared Stage ${retroInfo.stageCode} · World ${retroInfo.worldNumber}: ${retroInfo.worldTitle}.`
              : zubioInfo && !zubioInfo.hasNextStage
              ? `You reached the end of Zubio's ordered world path (${zubioInfo.totalStages} places)!`
              : zubioInfo
              ? `Cleared Place ${zubioInfo.stageNumber} of ${zubioInfo.totalStages} · ${zubioInfo.placeTitle} as Zubio.`
              : `You conquered "${map.title}" made by ${formatMapAuthors(map)}`}
          </p>
        </div>

        {/* World Record or Pet World Record Winner Trophy Banner */}
        {!isVerificationMode && wonWorldRecord && worldRecordResult && (
          <div
            className={`p-4 rounded-2xl backdrop-blur-2xl border shadow-lg text-center space-y-1 ${
              isPetWrRun
                ? 'bg-gradient-to-r from-pink-500/20 via-rose-400/15 to-amber-500/20 border-pink-400/60'
                : 'bg-gradient-to-r from-amber-500/20 via-yellow-400/15 to-orange-500/20 border-amber-400/60'
            }`}
          >
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl backdrop-blur-md border text-[11px] font-black uppercase tracking-wider ${
                isPetWrRun
                  ? 'bg-pink-500/25 border-pink-300/60 text-pink-900 dark:text-pink-200'
                  : 'bg-amber-500/25 border-amber-300/60 text-amber-900 dark:text-amber-200'
              }`}
            >
              {isPetWrRun ? <Sparkles className="w-3.5 h-3.5" /> : <Trophy className="w-3.5 h-3.5" />}
              <span>{isPetWrRun ? 'Pet World Record Claimed' : 'World Record Trophy Claimed'}</span>
            </div>
            <div className="text-sm font-black text-slate-900 dark:text-white pt-0.5">
              {isPetWrRun ? 'Fastest Pet Clear: ' : 'Fastest Clear: '}
              <span
                className={`font-mono ${
                  isPetWrRun ? 'text-pink-700 dark:text-pink-300' : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {formattedTime(worldRecordResult.newRecordTimeMs)}
              </span>
            </div>
            {isPetWrRun && activePetWrLabel && (
              <div className="text-xs font-bold text-pink-800 dark:text-pink-200">
                Pets: {activePetWrLabel}
              </div>
            )}
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {worldRecordResult.isFirstRecord || !worldRecordResult.previousRecordTimeMs
                ? isPetWrRun
                  ? 'You set the first official Pet World Record on this map!'
                  : 'You set the first official World Record on this map!'
                : `Beat ${worldRecordResult.previousHolderName || 'previous record'} (${formattedTime(
                    worldRecordResult.previousRecordTimeMs
                  )}) by -${formattedTime(
                    Math.max(10, worldRecordResult.previousRecordTimeMs - worldRecordResult.newRecordTimeMs)
                  )}`}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white/65 dark:bg-white/10 backdrop-blur-xl border border-white/85 dark:border-white/15 rounded-2xl p-4 flex flex-col items-center shadow-sm">
            <span className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
              Completion Time
            </span>
            <span className="text-2xl font-mono font-black text-emerald-600 dark:text-emerald-300 tabular-nums mt-0.5">
              {formattedTime(clearTimeMs)}
            </span>
          </div>

          <div className="bg-white/65 dark:bg-white/10 backdrop-blur-xl border border-white/85 dark:border-white/15 rounded-2xl p-4 flex flex-col items-center shadow-sm">
            <span className="text-[11px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
              Deaths
            </span>
            <span className="text-2xl font-mono font-black text-rose-600 dark:text-rose-300 tabular-nums mt-0.5">
              {deaths}
            </span>
          </div>
        </div>

        {resolvedStarTotal > 0 && (
          <div className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-amber-500/10 dark:bg-amber-400/10 border border-amber-300/60 dark:border-amber-300/25 flex items-center justify-between gap-3 shadow-sm">
            <span className="text-[11px] uppercase font-bold text-amber-800 dark:text-amber-200 tracking-wider">
              Star Coins
            </span>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: resolvedStarTotal }).map((_, idx) => {
                  const filled = idx < resolvedStarCollected;
                  return (
                    <span
                      key={idx}
                      className={`w-7 h-7 rounded-xl backdrop-blur-md border flex items-center justify-center transition ${
                        filled
                          ? 'bg-amber-400/35 border-amber-300/80 text-amber-500 dark:text-amber-300 shadow-sm'
                          : 'bg-white/40 dark:bg-white/5 border-white/60 dark:border-white/15 text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      <Star className={`w-4 h-4 ${filled ? 'fill-current' : ''}`} />
                    </span>
                  );
                })}
              </div>
              <span className="text-sm font-mono font-black text-amber-700 dark:text-amber-200 tabular-nums ml-1">
                {resolvedStarCollected}/{resolvedStarTotal}
              </span>
            </div>
          </div>
        )}

        {/* PaperWhite Campaign Status Bar */}
        {!isVerificationMode && paperWhiteInfo && (
          <div className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-zinc-900/55 border border-zinc-400/50 dark:border-zinc-600/50 flex items-center justify-between gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Pencil className="w-4 h-4 text-zinc-700 dark:text-zinc-200 shrink-0" />
              <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                Cubio PaperWhite · Level {paperWhiteInfo.levelNumber} of {paperWhiteInfo.totalLevels}
              </span>
            </div>
            {typeof paperWhiteInfo.bestTimeMs === 'number' && paperWhiteInfo.bestTimeMs > 0 && (
              <span className="font-mono font-black text-zinc-900 dark:text-white shrink-0">
                Best {formattedTime(paperWhiteInfo.bestTimeMs)}
              </span>
            )}
          </div>
        )}

        {/* New World Campaign Status Bar */}
        {!isVerificationMode && newWorldInfo && (
          <div className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-fuchsia-500/15 dark:bg-fuchsia-950/55 border border-pink-400/50 flex items-center justify-between gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Rocket className="w-4 h-4 text-pink-500 dark:text-pink-300 shrink-0" />
              <span className="font-bold text-slate-800 dark:text-pink-100 truncate">
                Cubio New World · Level {newWorldInfo.levelNumber} of {newWorldInfo.totalLevels}
              </span>
            </div>
            {typeof newWorldInfo.bestTimeMs === 'number' && newWorldInfo.bestTimeMs > 0 && (
              <span className="font-mono font-black text-pink-700 dark:text-pink-200 shrink-0">
                Best {formattedTime(newWorldInfo.bestTimeMs)}
              </span>
            )}
          </div>
        )}

        {/* Retro Campaign Status Bar */}
        {!isVerificationMode && retroInfo && (
          <div className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-[#9bbc0f]/30 dark:bg-[#0f380f]/65 border border-[#306230]/55 dark:border-[#8bac0f]/45 flex items-center justify-between gap-3 text-xs shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <Gamepad2 className="w-4 h-4 text-[#0f380f] dark:text-[#9bbc0f] shrink-0" />
              <span className="font-bold text-[#0f380f] dark:text-[#9bbc0f] truncate">
                Cubio Retro · Stage {retroInfo.stageCode} ({retroInfo.levelNumber} of {retroInfo.totalLevels})
              </span>
            </div>
            {typeof retroInfo.bestTimeMs === 'number' && retroInfo.bestTimeMs > 0 && (
              <span className="font-mono font-black text-[#0f380f] dark:text-[#9bbc0f] shrink-0">
                Best {formattedTime(retroInfo.bestTimeMs)}
              </span>
            )}
          </div>
        )}

        {/* Zubio Campaign Status Bar */}
        {!isVerificationMode && zubioInfo && (
          <div
            className="px-4 py-3 rounded-2xl backdrop-blur-xl flex items-center justify-between gap-3 text-xs shadow-sm"
            style={{
              backgroundColor: 'rgba(147, 51, 234, 0.22)',
              border: '1px solid rgba(192, 132, 252, 0.6)',
              color: '#f3e8ff',
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: '#e9d5ff' }} />
              <span className="font-bold truncate text-slate-900 dark:text-white">
                Zubio World · Place {zubioInfo.stageNumber} of {zubioInfo.totalStages} ({zubioInfo.placeTitle})
              </span>
            </div>
            {typeof zubioInfo.bestTimeMs === 'number' && zubioInfo.bestTimeMs > 0 && (
              <span className="font-mono font-black shrink-0" style={{ color: '#c084fc' }}>
                Best {formattedTime(zubioInfo.bestTimeMs)}
              </span>
            )}
          </div>
        )}

        {/* Map World Record / Pet WR Status Bar (when not won, still checking, or blocked for local accounts) */}
        {!isVerificationMode && !paperWhiteInfo && !newWorldInfo && !retroInfo && !zubioInfo && !wonWorldRecord && (checkingWorldRecord || activeWrTimeMs > 0 || localAccountBlockedWr) && (
          <div className="px-4 py-3 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.07] border border-white/80 dark:border-white/15 flex items-center justify-between gap-3 text-xs shadow-sm">
            {localAccountBlockedWr ? (
              <div className="w-full flex items-center justify-center gap-2 text-slate-700 dark:text-slate-200 font-bold">
                <Trophy className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />
                <span>Local Account · World Records require a public account in Settings</span>
              </div>
            ) : checkingWorldRecord ? (
              <div className="w-full flex items-center justify-center gap-2 text-slate-600 dark:text-slate-300 font-bold">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-500" />
                <span>{isPetWrRun ? 'Checking Pet World Record...' : 'Checking World Record...'}</span>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2 min-w-0">
                  {isPetWrRun ? (
                    <Sparkles className="w-4 h-4 text-pink-500 dark:text-pink-300 shrink-0" />
                  ) : (
                    <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
                  )}
                  <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                    {isPetWrRun ? `Pet WR by ${activeWrHolder}` : `World Record by ${activeWrHolder}`}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-mono font-black tabular-nums ${
                      isPetWrRun ? 'text-pink-700 dark:text-pink-300' : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {formattedTime(activeWrTimeMs)}
                  </span>
                  {clearTimeMs > activeWrTimeMs && (
                    <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      (+{formattedTime(clearTimeMs - activeWrTimeMs)})
                    </span>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {party && (party.gameMode === 'race' || party.gameMode === 'coop') && (() => {
          const finishes = Object.values(party.results?.playerFinishes || {}).sort(
            (a, b) => a.rank - b.rank || a.finishTime - b.finishTime
          );
          const finishedIds = new Set(finishes.map((f) => f.id));
          const remainingPlayers = Object.values(party.players || {}).filter(
            (p) => !finishedIds.has(p.id)
          );
          if (finishes.length === 0 && remainingPlayers.length === 0) return null;
          return (
            <div className="rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.06] border border-white/85 dark:border-white/15 p-4 text-left space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                  <span>
                    {party.gameMode === 'race' ? 'Race Standings' : 'Co-op Team Results'}
                  </span>
                </span>
                <span>
                  {Object.keys(party.players || {}).length}/{party.maxPlayers || 8} Players
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {finishes.map((f) => {
                  const isMe = f.id === myPartyPlayerId;
                  const isFirst = f.rank === 1 && party.gameMode === 'race';
                  return (
                    <div
                      key={f.id}
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-xs ${
                        isFirst
                          ? 'bg-amber-500/20 border-amber-400/50 text-slate-900 dark:text-white font-black'
                          : isMe
                          ? 'bg-sky-500/15 border-sky-400/40 text-slate-900 dark:text-white font-bold'
                          : 'bg-white/65 dark:bg-white/10 border-white/80 dark:border-white/15 text-slate-800 dark:text-slate-200 font-semibold'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-black text-[11px] px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/10 shrink-0">
                          #{f.rank}
                        </span>
                        <span className="truncate">
                          {f.name}
                          {isMe ? ' (You)' : ''}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0 tabular-nums">
                        {formattedTime(f.finishTime)}
                      </span>
                    </div>
                  );
                })}
                {remainingPlayers.map((p) => {
                  const isMe = p.id === myPartyPlayerId;
                  return (
                    <div
                      key={p.id}
                      className="px-3 py-2 rounded-xl border bg-white/45 dark:bg-white/[0.05] border-white/70 dark:border-white/10 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-semibold">
                        {p.name}
                        {isMe ? ' (You)' : ''}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 shrink-0">
                        {isMe && clearTimeMs > 0 ? formattedTime(clearTimeMs) : 'In Progress'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Party World Back-and-Forth Stage Selector */}
        {party && party.worldData && party.worldData.levels.length > 0 && (() => {
          const currentIdx = party.worldStageIndex || 0;
          const total = party.worldData.levels.length;
          return (
            <div className="rounded-2xl backdrop-blur-2xl bg-indigo-500/15 border border-indigo-400/40 p-4 text-left space-y-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                  <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                    {party.worldData.title} · Stage {currentIdx + 1}/{total}
                  </span>
                </div>
                {!isPartyHost && (
                  <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                    Waiting for host
                  </span>
                )}
              </div>

              {isPartyHost && onSelectPartyWorldStage && (
                <>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentIdx <= 0}
                      onClick={() => {
                        sounds.playClick();
                        onSelectPartyWorldStage(currentIdx - 1);
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 disabled:opacity-35 border border-white dark:border-white/20 text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev Stage</span>
                    </button>
                    <button
                      type="button"
                      disabled={currentIdx >= total - 1}
                      onClick={() => {
                        sounds.playClick();
                        onSelectPartyWorldStage(currentIdx + 1);
                      }}
                      className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-35 text-white text-xs font-black flex items-center justify-center gap-1 transition cursor-pointer disabled:cursor-not-allowed"
                    >
                      <span>Next Stage</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {party.worldData.levels.map((lvl, idx) => (
                      <button
                        key={lvl.id || idx}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          onSelectPartyWorldStage(idx);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                          idx === currentIdx
                            ? 'bg-indigo-600 text-white border-indigo-400'
                            : 'bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white dark:border-white/15 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {idx + 1}. {lvl.title}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          );
        })()}

        {isVerificationMode ? (
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                sounds.playVictory();
                onContinueToPublish?.();
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Cloud className="w-4 h-4 fill-current" />
              <span>Back to Editor to Publish to Cloud</span>
            </button>

            <button
              onClick={onReplay}
              className="w-full py-3 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Practice Again</span>
            </button>
          </div>
        ) : isEditorPlaytest ? (
          <div className="flex flex-col gap-3">
            <button
              onClick={() => {
                sounds.playClick();
                onBackToMenu();
              }}
              className="w-full py-3.5 rounded-2xl backdrop-blur-xl bg-sky-600/85 hover:bg-sky-500 border border-sky-300/60 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 rotate-180" />
              <span>Back to Editor</span>
            </button>

            <button
              onClick={onReplay}
              className="w-full py-3 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/85 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Practice Again (R)</span>
            </button>
          </div>
        ) : worldProgress ? (
          <div className="flex flex-col gap-3">
            {worldProgress.hasNextStage && onNextWorldStage ? (
              <button
                onClick={() => {
                  sounds.playClick();
                  onNextWorldStage();
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Next Stage (Stage {worldProgress.currentStageIndex + 2})</span>
              </button>
            ) : null}

            <div className="flex items-center gap-2.5">
              <button
                onClick={onReplay}
                className="flex-1 py-2.5 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Stage</span>
              </button>

              {onReturnToWorldTimeline && (
                <button
                  onClick={() => {
                    sounds.playClick();
                    onReturnToWorldTimeline();
                  }}
                  className="flex-1 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow cursor-pointer"
                >
                  <span>Back to World Timeline</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {onSeeCubioMaps && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onSeeCubioMaps();
                }}
                className="w-full py-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-300/60 dark:border-sky-400/40 text-slate-900 dark:text-white font-black text-xs flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                <span>See Cubio Maps</span>
              </button>
            )}
          </div>
        ) : paperWhiteInfo ? (
          <div className="flex flex-col gap-3">
            {paperWhiteInfo.hasNextLevel && onNextPaperWhiteLevel && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onNextPaperWhiteLevel();
                }}
                className="w-full py-3.5 rounded-2xl backdrop-blur-xl bg-orange-600 hover:bg-orange-500 text-white dark:bg-orange-500 dark:hover:bg-orange-400 dark:text-white border border-orange-300/60 font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Next PaperWhite Level (Level {paperWhiteInfo.levelNumber + 1})</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onReplay}
                className="flex-1 py-2.5 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Level</span>
              </button>

              <button
                type="button"
                onClick={onBackToMenu}
                className="flex-1 py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow cursor-pointer"
              >
                <span>Cubio Home</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : newWorldInfo ? (
          <div className="flex flex-col gap-3">
            {newWorldInfo.hasNextLevel && onNextNewWorldLevel && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onNextNewWorldLevel();
                }}
                className="w-full py-3.5 rounded-2xl backdrop-blur-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 text-white border border-pink-300/50 font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Next New World Level (Level {newWorldInfo.levelNumber + 1})</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onReplay}
                className="flex-1 py-2.5 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Level</span>
              </button>

              <button
                type="button"
                onClick={onBackToMenu}
                className="flex-1 py-2.5 rounded-2xl bg-purple-700 hover:bg-purple-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow cursor-pointer"
              >
                <span>Cubio Home</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : retroInfo ? (
          <div className="flex flex-col gap-3">
            {retroInfo.hasNextLevel && onNextRetroLevel && (() => {
              const nextWorld = Math.floor(retroInfo.levelNumber / 5) + 1;
              const nextStage = (retroInfo.levelNumber % 5) + 1;
              const nextStageCode = `${nextWorld}-${nextStage}`;
              return (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    onNextRetroLevel();
                  }}
                  className="w-full py-3.5 rounded-2xl backdrop-blur-xl bg-[#306230]/90 hover:bg-[#0f380f] text-[#9bbc0f] border border-[#8bac0f]/60 font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>Next Retro Level (Stage {nextStageCode})</span>
                </button>
              );
            })()}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onReplay}
                className="flex-1 py-2.5 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Level</span>
              </button>

              <button
                type="button"
                onClick={onBackToMenu}
                className="flex-1 py-2.5 rounded-2xl bg-[#0f380f] hover:bg-[#306230] text-[#9bbc0f] border border-[#8bac0f]/50 font-bold text-xs flex items-center justify-center gap-1.5 transition shadow cursor-pointer"
              >
                <span>Cubio Retro</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : zubioInfo ? (
          <div className="flex flex-col gap-3">
            {zubioInfo.hasNextStage && onNextZubioStage && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onNextZubioStage();
                }}
                className="w-full py-3.5 rounded-2xl backdrop-blur-xl text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #a855f7, #7e22ce)',
                  border: '1px solid rgba(216, 180, 254, 0.55)',
                }}
              >
                <ArrowRight className="w-4 h-4" />
                <span>Next Place (Place {zubioInfo.stageNumber + 1})</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onReplay}
                className="flex-1 py-2.5 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Replay Place</span>
              </button>

              <button
                type="button"
                onClick={onBackToMenu}
                className="flex-1 py-2.5 rounded-2xl text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow cursor-pointer"
                style={{
                  backgroundColor: '#7e22ce',
                  border: '1px solid rgba(192, 132, 252, 0.6)',
                }}
              >
                <span>Zubio World</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2.5">
              <button
                onClick={handleLike}
                disabled={liked}
                className={`flex-1 py-2.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                  liked
                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-400/50'
                    : 'bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border-white/90 dark:border-white/20'
                }`}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                <span>{liked ? 'Starred!' : 'Like This Map'}</span>
              </button>

              <button
                onClick={() => {
                  sounds.playCoin();
                  const next = toggleFeedFavoriteMap(map);
                  setFavorited(next);
                }}
                className={`px-4 py-2.5 rounded-2xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  favorited
                    ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-400/55'
                    : 'bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border-white/90 dark:border-white/20'
                }`}
              >
                <Bookmark className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
                <span>{favorited ? 'Favorited' : 'Favorite'}</span>
              </button>

              <button
                onClick={handleShare}
                className="px-4 py-2.5 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-white/90 dark:border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-300" /> : <Share2 className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Share'}</span>
              </button>
            </div>

            {onPlayAnother && (
              <button
                onClick={() => {
                  sounds.playClick();
                  onPlayAnother();
                }}
                className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Play Another Random Map</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              {(!party || isPartyHost) && (
                <button
                  onClick={onReplay}
                  className="flex-1 py-2.5 rounded-2xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
              )}

              <button
                onClick={onBackToMenu}
                className="flex-1 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow cursor-pointer"
              >
                <span>{party ? 'Party Lobby' : 'Explore Maps'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {onSeeCubioMaps && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onSeeCubioMaps();
                }}
                className="w-full py-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/20 hover:bg-sky-500/35 border border-sky-300/60 dark:border-sky-400/40 text-slate-900 dark:text-white font-black text-xs flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                <span>See Cubio Maps</span>
              </button>
            )}

            {!hideMyFeed && recommendedMaps.length > 0 && onPlayRecommendedMap && (
              <div className="pt-3 mt-1 border-t border-slate-300/40 dark:border-white/15 space-y-2.5 text-left">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      You Might Also Like
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Powered by My Feed
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {recommendedMaps.slice(0, 3).map((rec) => (
                    <button
                      key={rec.map.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        onPlayRecommendedMap(rec.map);
                      }}
                      className="group p-2.5 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.16] border border-white/75 dark:border-white/20 flex items-center gap-2.5 text-left transition shadow-sm cursor-pointer"
                    >
                      <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0 border border-white/70 dark:border-white/20">
                        <MapThumbnail map={rec.map} compact className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-black text-slate-900 dark:text-white truncate group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                          {rec.map.title}
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-slate-300 truncate">
                          {rec.map.theme || 'Grassland'} · {rec.map.difficulty || 'Normal'}
                        </div>
                        <div className="text-[10px] text-indigo-700 dark:text-indigo-300 truncate">
                          {rec.reason}
                        </div>
                      </div>
                      <span className="p-2 rounded-xl bg-indigo-600/85 text-white shrink-0">
                        <Play className="w-3 h-3 fill-current" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </FullScreenGlassShell>
  );
};
