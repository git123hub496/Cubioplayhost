import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { AvatarConfig, GameMap, GameWorld } from '../types';
import { PlayerPosition } from '../services/partyService';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import {
  fetchUserMaps,
  fetchAllExploreMaps,
  formatRecordTimeMs,
  getCurrentUsername,
  getMyCreatorId,
} from '../services/mapStorage';
import {
  fetchAllExploreWorlds,
  getLocalWorlds,
  resolveWorldStageMap,
} from '../services/worldStorage';
import { sounds } from '../services/sound';
import { GameCanvas } from './GameCanvas';
import { getThemeBackgroundClass, getThemeHeaderClass, useAppTheme } from '../services/appTheme';
import { stripLocalSkinFromAvatar } from '../services/avatarStyle';
import { mapNeedsExtension } from '../services/extensionService';
import { ExtensionRequirementModal } from './ExtensionRequirementModal';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  Layers,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

interface SplitScreenViewProps {
  avatar: AvatarConfig;
  initialMap?: GameMap | null;
  initialWorld?: GameWorld | null;
  initialStageIndex?: number;
  customP1Avatar?: AvatarConfig | null;
  customP2Avatar?: AvatarConfig | null;
  twinMode?: boolean;
  stageBadgeText?: string;
  onTwinStageCleared?: (p1TimeMs: number, p2TimeMs: number) => void;
  hasNextTwinStage?: boolean;
  nextTwinStageLabel?: string;
  onNextTwinStage?: () => void;
  onExit: () => void;
}

interface PlayerResult {
  timeMs: number;
  deaths: number;
}

export const SplitScreenView: React.FC<SplitScreenViewProps> = ({
  avatar,
  initialMap = null,
  initialWorld = null,
  initialStageIndex = 0,
  customP1Avatar = null,
  customP2Avatar = null,
  twinMode = false,
  stageBadgeText,
  onTwinStageCleared,
  hasNextTwinStage = false,
  nextTwinStageLabel = 'Next Place on World Path',
  onNextTwinStage,
  onExit,
}) => {
  const [activeWorld, setActiveWorld] = useState<GameWorld | null>(initialWorld);
  const [worldStageIndex, setWorldStageIndex] = useState<number>(initialStageIndex);
  const [activeMap, setActiveMap] = useState<GameMap>(
    initialMap || DEFAULT_MAPS[0]
  );
  const [runId, setRunId] = useState(0);
  const [isMuted, setIsMuted] = useState(sounds.getMuted());

  const [p1Result, setP1Result] = useState<PlayerResult | null>(null);
  const [p2Result, setP2Result] = useState<PlayerResult | null>(null);
  const [showResultsModal, setShowResultsModal] = useState(false);

  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogTab, setCatalogTab] = useState<'maps' | 'worlds'>('maps');
  const [mapFilter, setMapFilter] = useState<'all' | 'yours' | 'explore'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [myMaps, setMyMaps] = useState<GameMap[]>([]);
  const [exploreMaps, setExploreMaps] = useState<GameMap[]>(DEFAULT_MAPS);
  const [worldsList, setWorldsList] = useState<GameWorld[]>([]);
  const [isLoadingStage, setIsLoadingStage] = useState(false);
  const [extensionBlockedMap, setExtensionBlockedMap] = useState<GameMap | null>(null);

  // Live in-memory positions shared between Left (WASD) & Right (Arrows) canvases
  const p1PosRef = useRef<PlayerPosition | null>(null);
  const p2PosRef = useRef<PlayerPosition | null>(null);
  const twinClearReportedRef = useRef(false);

  const p1Avatar = useMemo<AvatarConfig>(() => {
    if (customP1Avatar) return customP1Avatar;
    return {
      ...avatar,
      name: avatar.name?.trim() ? `${avatar.name.trim()} (P1)` : 'Player 1',
    };
  }, [avatar, customP1Avatar]);

  const p2Avatar = useMemo<AvatarConfig>(() => {
    if (customP2Avatar) return customP2Avatar;
    const baseColor = (avatar.color || '#ffffff').toLowerCase();
    const p2Color =
      baseColor === '#38bdf8' || baseColor === '#0ea5e9' ? '#f43f5e' : '#38bdf8';
    return stripLocalSkinFromAvatar({
      ...avatar,
      name: 'Player 2',
      color: p2Color,
    });
  }, [avatar, customP2Avatar]);

  const p1Meta = useMemo(
    () => ({ name: p1Avatar.name || (twinMode ? 'Cubio' : 'Player 1'), avatar: p1Avatar }),
    [p1Avatar, twinMode]
  );
  const p2Meta = useMemo(
    () => ({ name: p2Avatar.name || (twinMode ? 'Zubio' : 'Player 2'), avatar: p2Avatar }),
    [p2Avatar, twinMode]
  );

  useEffect(() => {
    if (initialMap) {
      setActiveMap(initialMap);
      p1PosRef.current = null;
      p2PosRef.current = null;
      setP1Result(null);
      setP2Result(null);
      setShowResultsModal(false);
      twinClearReportedRef.current = false;
      setRunId((prev) => prev + 1);
    }
  }, [initialMap]);

  // If mounted with an initialWorld and no initialMap, resolve first stage map
  useEffect(() => {
    let cancelled = false;
    if (initialWorld && initialWorld.levels[initialStageIndex]) {
      resolveWorldStageMap(initialWorld.levels[initialStageIndex]).then((resolved) => {
        if (!cancelled && resolved) {
          setActiveMap(resolved);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [initialWorld, initialStageIndex]);

  // Load maps & worlds catalog for switching mid-session
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [mine, explore, allWorlds] = await Promise.all([
          fetchUserMaps(getCurrentUsername(), getMyCreatorId()),
          fetchAllExploreMaps(),
          fetchAllExploreWorlds(),
        ]);
        if (!active) return;
        setMyMaps(mine);
        const dedupExplore = Array.from(
          new Map([...DEFAULT_MAPS, ...explore].map((m) => [m.id, m])).values()
        );
        setExploreMaps(dedupExplore);
        const mergedWorlds = Array.from(
          new Map([...getLocalWorlds(), ...allWorlds].map((w) => [w.id, w])).values()
        );
        setWorldsList(mergedWorlds);
      } catch {
        // Keep built-in defaults
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const resetSplitRound = useCallback(() => {
    p1PosRef.current = null;
    p2PosRef.current = null;
    setP1Result(null);
    setP2Result(null);
    setShowResultsModal(false);
    twinClearReportedRef.current = false;
    setRunId((prev) => prev + 1);
  }, []);

  const applySelectedMap = useCallback((map: GameMap) => {
    setActiveWorld(null);
    setWorldStageIndex(0);
    setActiveMap(map);
    setShowCatalogModal(false);
    p1PosRef.current = null;
    p2PosRef.current = null;
    setP1Result(null);
    setP2Result(null);
    setShowResultsModal(false);
    setRunId((prev) => prev + 1);
  }, []);

  const handleSelectMap = useCallback(
    (map: GameMap) => {
      sounds.playClick();
      if (mapNeedsExtension(map)) {
        setExtensionBlockedMap(map);
        return;
      }
      applySelectedMap(map);
    },
    [applySelectedMap]
  );

  const handleSelectWorldStage = useCallback(
    async (world: GameWorld, stageIdx: number) => {
      const clampedIdx = Math.max(0, Math.min(world.levels.length - 1, stageIdx));
      const entry = world.levels[clampedIdx];
      if (!entry) return;
      setIsLoadingStage(true);
      sounds.playClick();
      try {
        const resolved = await resolveWorldStageMap(entry);
        if (resolved) {
          if (mapNeedsExtension(resolved)) {
            setExtensionBlockedMap(resolved);
            return;
          }
          setActiveWorld(world);
          setWorldStageIndex(clampedIdx);
          setActiveMap(resolved);
          setShowCatalogModal(false);
          p1PosRef.current = null;
          p2PosRef.current = null;
          setP1Result(null);
          setP2Result(null);
          setShowResultsModal(false);
          setRunId((prev) => prev + 1);
        }
      } finally {
        setIsLoadingStage(false);
      }
    },
    []
  );

  const handleP1Victory = useCallback((clearTimeMs: number, deaths: number) => {
    setP1Result((prev) => prev || { timeMs: clearTimeMs, deaths });
  }, []);

  const handleP2Victory = useCallback((clearTimeMs: number, deaths: number) => {
    setP2Result((prev) => prev || { timeMs: clearTimeMs, deaths });
  }, []);

  useEffect(() => {
    if (p1Result && p2Result) {
      if (twinMode && !twinClearReportedRef.current) {
        twinClearReportedRef.current = true;
        onTwinStageCleared?.(p1Result.timeMs, p2Result.timeMs);
      }
      const t = window.setTimeout(() => {
        setShowResultsModal(true);
      }, 450);
      return () => window.clearTimeout(t);
    }
  }, [p1Result, p2Result, twinMode, onTwinStageCleared]);

  const handleP1Pos = useCallback((pos: PlayerPosition) => {
    p1PosRef.current = pos;
  }, []);

  const handleP2Pos = useCallback((pos: PlayerPosition) => {
    p2PosRef.current = pos;
  }, []);

  const handleToggleMute = () => {
    const nextMuted = sounds.toggleMute();
    setIsMuted(nextMuted);
    if (!nextMuted) sounds.playClick();
  };

  const allMapsPool = useMemo(() => {
    const base =
      mapFilter === 'yours'
        ? myMaps
        : mapFilter === 'explore'
        ? exploreMaps
        : Array.from(new Map([...myMaps, ...exploreMaps].map((m) => [m.id, m])).values());
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (m) =>
        (m.title || '').toLowerCase().includes(q) ||
        (m.theme || '').toLowerCase().includes(q) ||
        (m.authorName || '').toLowerCase().includes(q)
    );
  }, [mapFilter, myMaps, exploreMaps, searchQuery]);

  const filteredWorlds = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return worldsList;
    return worldsList.filter(
      (w) =>
        (w.title || '').toLowerCase().includes(q) ||
        (w.authorName || '').toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q)
    );
  }, [worldsList, searchQuery]);

  const hasPrevStage = Boolean(activeWorld && worldStageIndex > 0);
  const hasNextStage = Boolean(
    activeWorld && worldStageIndex + 1 < activeWorld.levels.length
  );

  const winnerLabel = useMemo(() => {
    const p1Label = twinMode ? 'Cubio (WASD)' : 'Player 1 (WASD)';
    const p2Label = twinMode ? 'Zubio (Arrows)' : 'Player 2 (Arrows)';
    if (p1Result && p2Result) {
      if (twinMode) return 'Cubio & Zubio Cleared the Place!';
      if (p1Result.timeMs < p2Result.timeMs) return `${p1Label} Wins`;
      if (p2Result.timeMs < p1Result.timeMs) return `${p2Label} Wins`;
      return 'Tie Run';
    }
    if (p1Result) return `${p1Label} Finished First`;
    if (p2Result) return `${p2Label} Finished First`;
    return twinMode ? 'Cubio & Zubio Results' : 'Split Screen Results';
  }, [p1Result, p2Result, twinMode]);
  const appTheme = useAppTheme();

  return (
    <div className={`w-full h-full flex flex-col ${getThemeBackgroundClass(appTheme.active)} overflow-hidden select-none`}>
      {/* Shared Blurred Transparent Glass Top Header */}
      <header className={`shrink-0 z-30 px-3 sm:px-4 py-2 ${getThemeHeaderClass(appTheme.active)} flex flex-wrap items-center justify-between gap-2 shadow-sm`}>
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onExit();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-900 dark:text-rose-100 text-xs font-black transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Exit</span>
          </button>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/70 dark:border-white/15 min-w-0">
            <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300 shrink-0" />
            <span className="text-xs font-black text-slate-900 dark:text-white truncate max-w-[160px] sm:max-w-[240px]">
              {activeWorld ? `${activeWorld.title} · ${activeMap.title}` : activeMap.title}
            </span>
            {twinMode ? (
              <span
                className="hidden sm:inline-block px-2 py-0.5 rounded-lg text-[10px] font-black uppercase text-white shrink-0"
                style={{
                  background: 'linear-gradient(135deg, rgba(249,115,22,0.85), rgba(147,51,234,0.85))',
                  border: '1px solid rgba(255,255,255,0.45)',
                }}
              >
                {stageBadgeText || 'Cubio & Zubio'}
              </span>
            ) : (
              <span className="hidden sm:inline-block px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-[10px] font-black uppercase text-sky-800 dark:text-sky-200 shrink-0">
                2P Split Screen
              </span>
            )}
          </div>
        </div>

        {/* Center: World Back-and-Forth Stage Switcher */}
        {activeWorld && activeWorld.levels.length > 0 && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-2xl backdrop-blur-xl bg-white/45 dark:bg-white/10 border border-white/75 dark:border-white/20 shadow-sm">
            <button
              type="button"
              disabled={!hasPrevStage || isLoadingStage}
              onClick={() => handleSelectWorldStage(activeWorld, worldStageIndex - 1)}
              title="Previous Stage"
              className="p-1.5 rounded-xl hover:bg-white/70 dark:hover:bg-white/15 text-slate-800 dark:text-white disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-black text-slate-800 dark:text-amber-200 whitespace-nowrap">
              Stage {worldStageIndex + 1} / {activeWorld.levels.length}
            </span>
            <button
              type="button"
              disabled={!hasNextStage || isLoadingStage}
              onClick={() => handleSelectWorldStage(activeWorld, worldStageIndex + 1)}
              title="Next Stage"
              className="p-1.5 rounded-xl hover:bg-white/70 dark:hover:bg-white/15 text-slate-800 dark:text-white disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {(p1Result || p2Result) && (
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setShowResultsModal(true);
              }}
              className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-900 dark:text-amber-100 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Results</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowCatalogModal(true);
            }}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-400/50 text-indigo-900 dark:text-indigo-100 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Maps & Worlds</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              resetSplitRound();
            }}
            title="Restart Both Sides"
            className="px-3 py-1.5 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-800 dark:text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Restart Both</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
            className="p-2 rounded-2xl backdrop-blur-xl bg-white/55 hover:bg-white/80 dark:bg-white/10 dark:hover:bg-white/20 border border-white/75 dark:border-white/20 text-slate-800 dark:text-white transition cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-500" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-500" />
            )}
          </button>
        </div>
      </header>

      {/* Non-blocking status pill if one player already finished */}
      {((p1Result && !p2Result) || (p2Result && !p1Result)) && !showResultsModal && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-4 py-2 rounded-2xl backdrop-blur-2xl bg-slate-950/65 border border-emerald-400/50 text-white text-xs font-black flex items-center gap-2 shadow-xl">
            <Flag className="w-3.5 h-3.5 text-emerald-300" />
            <span>
              {p1Result
                ? `${twinMode ? 'Cubio' : 'Player 1'} finished in ${formatRecordTimeMs(p1Result.timeMs)} · Waiting for ${twinMode ? 'Zubio' : 'Player 2'}`
                : `${twinMode ? 'Zubio' : 'Player 2'} finished in ${formatRecordTimeMs(p2Result!.timeMs)} · Waiting for ${twinMode ? 'Cubio' : 'Player 1'}`}
            </span>
          </div>
        </div>
      )}

      {/* Side-by-Side Split Screen Canvases */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-1.5 p-1.5 bg-slate-950/20">
        {/* Left Pane: Player 1 (WASD) */}
        <div className="relative w-full h-full min-h-0 rounded-2xl overflow-hidden border border-white/40 dark:border-white/15 shadow-lg">
          <GameCanvas
            key={`split-p1-${activeMap.id}-${runId}`}
            map={activeMap}
            avatar={p1Avatar}
            controlScheme="wasd"
            splitBadge={twinMode ? 'Cubio · WASD' : 'P1 · WASD'}
            splitPeerRef={p2PosRef}
            splitPeerMeta={p2Meta}
            onSplitLocalPos={handleP1Pos}
            compactSplitHud
            onVictory={handleP1Victory}
            onExit={onExit}
          />
          {p1Result && !showResultsModal && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center pointer-events-none z-20">
              <div
                className="px-3.5 py-1.5 rounded-2xl backdrop-blur-2xl text-xs font-black shadow-lg"
                style={{
                  backgroundColor: twinMode ? 'rgba(249, 115, 22, 0.85)' : 'rgba(6, 78, 59, 0.78)',
                  border: '1px solid rgba(255, 255, 255, 0.45)',
                  color: '#ffffff',
                }}
              >
                {twinMode ? 'Cubio' : 'P1'} Cleared: {formatRecordTimeMs(p1Result.timeMs)}
              </div>
            </div>
          )}
        </div>

        {/* Right Pane: Player 2 (Arrows) */}
        <div className="relative w-full h-full min-h-0 rounded-2xl overflow-hidden border border-white/40 dark:border-white/15 shadow-lg">
          <GameCanvas
            key={`split-p2-${activeMap.id}-${runId}`}
            map={activeMap}
            avatar={p2Avatar}
            controlScheme="arrows"
            splitBadge={twinMode ? 'Zubio · Arrows' : 'P2 · Arrows'}
            splitPeerRef={p1PosRef}
            splitPeerMeta={p1Meta}
            onSplitLocalPos={handleP2Pos}
            compactSplitHud
            onVictory={handleP2Victory}
            onExit={onExit}
          />
          {p2Result && !showResultsModal && (
            <div className="absolute inset-x-0 bottom-3 flex justify-center pointer-events-none z-20">
              <div
                className="px-3.5 py-1.5 rounded-2xl backdrop-blur-2xl text-xs font-black shadow-lg"
                style={{
                  backgroundColor: twinMode ? 'rgba(147, 51, 234, 0.85)' : 'rgba(12, 74, 110, 0.78)',
                  border: '1px solid rgba(255, 255, 255, 0.45)',
                  color: '#ffffff',
                }}
              >
                {twinMode ? 'Zubio' : 'P2'} Cleared: {formatRecordTimeMs(p2Result.timeMs)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Glass Control Legend */}
      <div className="shrink-0 px-4 py-1.5 backdrop-blur-2xl bg-white/35 dark:bg-slate-900/50 border-t border-white/50 dark:border-white/15 flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
        <span>{twinMode ? 'Left Screen: Cubio (W / A / S / D)' : 'Left Screen: W / A / S / D'}</span>
        <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
          {twinMode ? 'Cubio & Zubio Split-Screen Co-op' : 'Same-Device 2-Player Split Screen'}
        </span>
        <span>{twinMode ? 'Right Screen: Zubio (Arrow Keys)' : 'Right Screen: Arrow Keys'}</span>
      </div>

      {/* Blurred Transparent Glass Completion Overlay */}
      {showResultsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/45"
          onClick={() => setShowResultsModal(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl backdrop-blur-3xl bg-white/70 dark:bg-slate-900/75 border border-white/85 dark:border-white/20 shadow-2xl p-6 space-y-5 text-slate-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl backdrop-blur-xl bg-amber-400/25 border border-amber-400/50 text-amber-600 dark:text-amber-300">
                  <Trophy className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-black tracking-tight">{winnerLabel}</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {activeWorld
                      ? `${activeWorld.title} · Stage ${worldStageIndex + 1}/${activeWorld.levels.length} (${activeMap.title})`
                      : activeMap.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowResultsModal(false)}
                className="p-2 rounded-xl bg-white/70 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white dark:border-white/20 text-slate-600 dark:text-slate-200 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/15 text-center space-y-1">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-300">
                  {twinMode ? 'Cubio · WASD' : 'P1 · WASD'}
                </div>
                <div
                  className="text-xl font-mono font-black tabular-nums"
                  style={{ color: twinMode ? '#f97316' : '#10b981' }}
                >
                  {p1Result ? formatRecordTimeMs(p1Result.timeMs) : 'In Progress'}
                </div>
                {p1Result && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    Deaths: {p1Result.deaths}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/10 border border-white/80 dark:border-white/15 text-center space-y-1">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-300">
                  {twinMode ? 'Zubio · Arrows' : 'P2 · Arrows'}
                </div>
                <div
                  className="text-xl font-mono font-black tabular-nums"
                  style={{ color: twinMode ? '#a855f7' : '#0284c7' }}
                >
                  {p2Result ? formatRecordTimeMs(p2Result.timeMs) : 'In Progress'}
                </div>
                {p2Result && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    Deaths: {p2Result.deaths}
                  </div>
                )}
              </div>
            </div>

            {twinMode && hasNextTwinStage && onNextTwinStage && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onNextTwinStage();
                }}
                className="w-full py-3 px-4 rounded-2xl text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, #f97316, #9333ea)',
                }}
              >
                <span>{nextTwinStageLabel}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            {/* World Back-and-Forth Controls inside Results */}
            {activeWorld && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!hasPrevStage || isLoadingStage}
                  onClick={() => handleSelectWorldStage(activeWorld, worldStageIndex - 1)}
                  className="flex-1 py-2.5 px-3 rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 disabled:opacity-40 border border-white dark:border-white/20 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev Stage</span>
                </button>
                <button
                  type="button"
                  disabled={!hasNextStage || isLoadingStage}
                  onClick={() => handleSelectWorldStage(activeWorld, worldStageIndex + 1)}
                  className="flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-40 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <span>Next Stage</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  resetSplitRound();
                }}
                className="flex-1 py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white dark:border-white/20 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Play Again</span>
              </button>

              {!twinMode && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowResultsModal(false);
                    setShowCatalogModal(true);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Switch Map / World</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onExit();
                }}
                className="py-2.5 px-4 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-800 dark:text-rose-200 text-xs font-black transition cursor-pointer"
              >
                {twinMode ? 'Back to /Zubio World' : 'Exit'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Blurred Transparent Glass Map & World Switcher */}
      {showCatalogModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/45"
          onClick={() => setShowCatalogModal(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/80 border border-white/90 dark:border-white/20 shadow-2xl p-5 sm:p-6 gap-4 text-slate-900 dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl backdrop-blur-xl bg-indigo-500/15 border border-indigo-400/40 text-indigo-600 dark:text-indigo-300">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-black tracking-tight">Pick Map or World for Split Screen</h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Left uses WASD and Right uses Arrow keys
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="p-2 rounded-xl bg-white/75 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-white dark:border-white/20 text-slate-600 dark:text-slate-200 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setCatalogTab('maps');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                    catalogTab === 'maps'
                      ? 'bg-sky-500 text-white border-sky-400 shadow-sm'
                      : 'bg-white/60 dark:bg-white/10 border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  Maps ({allMapsPool.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setCatalogTab('worlds');
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black border flex items-center gap-1.5 transition cursor-pointer ${
                    catalogTab === 'worlds'
                      ? 'bg-indigo-500 text-white border-indigo-400 shadow-sm'
                      : 'bg-white/60 dark:bg-white/10 border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Worlds ({filteredWorlds.length})</span>
                </button>
              </div>

              {catalogTab === 'maps' && (
                <div className="flex items-center gap-1">
                  {(['all', 'explore', 'yours'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setMapFilter(f)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                        mapFilter === f
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                          : 'bg-white/55 dark:bg-white/10 border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {f === 'all' ? 'All' : f === 'explore' ? 'Explore' : 'Yours'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  catalogTab === 'maps'
                    ? 'Search maps by title, theme, or author...'
                    : 'Search worlds by title or author...'
                }
                className="w-full pl-9 pr-3 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-slate-950/50 border border-white dark:border-white/15 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
              {catalogTab === 'maps' ? (
                allMapsPool.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-600 dark:text-slate-300">
                    No matching maps found.
                  </div>
                ) : (
                  allMapsPool.slice(0, 60).map((m) => {
                    const isCurrent = !activeWorld && activeMap.id === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectMap(m)}
                        className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition cursor-pointer ${
                          isCurrent
                            ? 'bg-sky-500/20 border-sky-400 shadow-sm'
                            : 'bg-white/65 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.15] border-white dark:border-white/15'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black truncate">{m.title || 'Untitled Map'}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">
                            {m.theme} · {m.difficulty} · By {m.authorName || 'Creator'}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-700 dark:text-sky-200 text-[10px] font-black uppercase shrink-0">
                          {isCurrent ? 'Playing' : 'Play'}
                        </span>
                      </button>
                    );
                  })
                )
              ) : filteredWorlds.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-600 dark:text-slate-300">
                  No worlds available yet. Create or explore Worlds to play stages back-and-forth!
                </div>
              ) : (
                filteredWorlds.map((w) => (
                  <div
                    key={w.id}
                    className="p-4 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/[0.08] border border-white dark:border-white/15 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-black truncate">{w.title}</div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">
                          {w.levels.length} Stages · By {w.authorName || 'Creator'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={w.levels.length === 0 || isLoadingStage}
                        onClick={() => handleSelectWorldStage(w, 0)}
                        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-black transition cursor-pointer shrink-0"
                      >
                        Start Stage 1
                      </button>
                    </div>
                    {w.levels.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {w.levels.map((lvl, idx) => (
                          <button
                            key={lvl.id || idx}
                            type="button"
                            disabled={isLoadingStage}
                            onClick={() => handleSelectWorldStage(w, idx)}
                            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                              activeWorld?.id === w.id && worldStageIndex === idx
                                ? 'bg-indigo-500 text-white border-indigo-400'
                                : 'bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border-white dark:border-white/15 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {idx + 1}. {lvl.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {extensionBlockedMap && (
        <ExtensionRequirementModal
          map={extensionBlockedMap}
          onClose={() => setExtensionBlockedMap(null)}
          onProceed={() => {
            const target = extensionBlockedMap;
            setExtensionBlockedMap(null);
            applySelectedMap(target);
          }}
        />
      )}
    </div>
  );
};
