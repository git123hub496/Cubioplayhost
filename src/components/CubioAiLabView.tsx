import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  FastForward,
  Flag,
  FlaskConical,
  Lightbulb,
  Maximize2,
  MessageSquareShare,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { AvatarConfig, GameMap } from '../types';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { GameCanvas, GameCanvasAiLabConfig, drawCharacterAvatar } from './GameCanvas';
import { DEFAULT_MAPS } from '../services/defaultMaps';
import { getPaperWhiteLevels } from '../services/paperWhiteCampaign';
import { fetchAllExploreMaps, getCachedExploreMaps, getLocalMaps } from '../services/mapStorage';
import {
  AI_LAB_CURRICULUM_COUNT,
  AI_LAB_UPDATED_EVENT,
  CUBIO_PLAYER_H,
  CUBIO_PLAYER_W,
  CompiledLabMap,
  LabAgent,
  LabGenome,
  LabLiveWorldContext,
  LabMapRecord,
  LabSharedNote,
  LabTrainingState,
  buildAgentSensors,
  buildCubioAvatarFromGenome,
  commitGenerationResults,
  compileMapForLab,
  describeAgentThought,
  evaluateGenome,
  getAllAiLabCurriculumLevels,
  getBestRaceGenome,
  getSeedGenomesForMap,
  loadLabState,
  recordLabRaceResult,
  resetAllLabTraining,
  resetMapLabRecord,
  spawnGenerationAgents,
  stepLabSimulation,
  stepSinglePlayerRaceAgent,
} from '../services/aiLabService';
import {
  setAiLabEnabled,
  useExperimentalSettings,
} from '../services/experimentalService';
import { sounds } from '../services/sound';

interface CubioAiLabViewProps {
  avatar?: AvatarConfig;
  onBack: () => void;
  onOpenAi: () => void;
  onPlayMap?: (map: GameMap) => void;
}

type MapSourceTab = 'curriculum' | 'prebuilt' | 'community';
type LabMode = 'train' | 'race';

interface ThoughtEntry {
  id: number;
  who: string;
  text: string;
  gen: number;
}

interface RacerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  coyote: number;
  jumpBuffer: number;
  squashX: number;
  squashY: number;
  standingOnIce: boolean;
  standingOnTurboIce: boolean;
  touchingSlime: boolean;
  inWater: boolean;
  inZeroG: boolean;
  onConveyor: boolean;
  gravityDir: 1 | -1;
  boostMomentumTimer: number;
  portalCooldown: number;
  portalLockId: string | null;
  gravityFlipCooldown: number;
  boostPadCooldown: number;
  dashRingCooldown: number;
  bumperCooldowns: Map<string, number>;
  leverCooldowns: Map<string, number>;
  scaleFactor: number;
  scaleCooldown: number;
  shieldTimer: number;
  phaseTimer: number;
  magnetTimer: number;
  slowmoTimer: number;
  morphTimer: number;
  morphKind: string;
  latchedSpiderId: string | null;
  spiderLatchTicks: number;
  spiderEscapePresses: number;
  lastJumpHeld: boolean;
  heldKeysByColor: Record<string, number>;
  collectedKeyIds: Set<string>;
  unlockedDoorIds: Set<string>;
  toggledSwitchColors: Set<string>;
  interactedLeverIds: Set<string>;
  pressedPlateIds: Set<string>;
  rodePlatformIds: Set<string>;
  usedPortalIds: Set<string>;
  usedExpIds: Set<string>;
  reachedCheckpoints: Set<string>;
  visitedCells: Set<string>;
  standingPlatformId: string | null;
  checkpointX: number;
  checkpointY: number;
  facing: 1 | -1;
  won: boolean;
  maxProgress: number;
  ticksAlive: number;
  trail: Array<{ x: number; y: number }>;
  respawnFlash: number;
  lastGoalNote: string;
  lastPropEvent: string;
  lastPropEventTick: number;
}

const GROUP_PRESETS = [4, 8, 12, 16, 24, 36, 50];
const SPEED_OPTIONS = [1, 2, 4, 8];
const MAX_TICKS_PER_GEN = 780;
const PLAYER_W = CUBIO_PLAYER_W;
const PLAYER_H = CUBIO_PLAYER_H;
const FALLBACK_PLAYER_AVATAR: AvatarConfig = {
  name: 'You',
  color: '#38bdf8',
  eyeStyle: 'normal',
  hat: 'none',
  trail: 'none',
};

function formatMs(ms: number | null | undefined): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '--';
  return `${(ms / 1000).toFixed(2)}s`;
}

function getNoteBadge(kind: LabSharedNote['kind']) {
  switch (kind) {
    case 'milestone':
      return {
        label: 'Milestone',
        cls: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300',
        icon: Trophy,
      };
    case 'warning':
      return {
        label: 'Warning',
        cls: 'bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300',
        icon: ShieldAlert,
      };
    case 'strategy':
      return {
        label: 'Strategy',
        cls: 'bg-indigo-500/15 border-indigo-500/35 text-indigo-700 dark:text-indigo-300',
        icon: Sparkles,
      };
    case 'race':
      return {
        label: '1v1 Race',
        cls: 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-300',
        icon: Swords,
      };
    default:
      return {
        label: 'Tip',
        cls: 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300',
        icon: Lightbulb,
      };
  }
}

function makeRacer(compiled: CompiledLabMap): RacerState {
  return {
    x: compiled.spawnX,
    y: compiled.spawnY,
    vx: 0,
    vy: 0,
    grounded: false,
    coyote: 0,
    jumpBuffer: 0,
    squashX: 1,
    squashY: 1,
    standingOnIce: false,
    standingOnTurboIce: false,
    touchingSlime: false,
    inWater: false,
    inZeroG: false,
    onConveyor: false,
    gravityDir: 1,
    boostMomentumTimer: 0,
    portalCooldown: 0,
    portalLockId: null,
    gravityFlipCooldown: 0,
    boostPadCooldown: 0,
    dashRingCooldown: 0,
    bumperCooldowns: new Map<string, number>(),
    leverCooldowns: new Map<string, number>(),
    scaleFactor: 1,
    scaleCooldown: 0,
    shieldTimer: 0,
    phaseTimer: 0,
    magnetTimer: 0,
    slowmoTimer: 0,
    morphTimer: 0,
    morphKind: '',
    latchedSpiderId: null,
    spiderLatchTicks: 0,
    spiderEscapePresses: 0,
    lastJumpHeld: false,
    heldKeysByColor: {},
    collectedKeyIds: new Set<string>(),
    unlockedDoorIds: new Set<string>(),
    toggledSwitchColors: new Set<string>(),
    interactedLeverIds: new Set<string>(),
    pressedPlateIds: new Set<string>(),
    rodePlatformIds: new Set<string>(),
    usedPortalIds: new Set<string>(),
    usedExpIds: new Set<string>(),
    reachedCheckpoints: new Set<string>(),
    visitedCells: new Set<string>(),
    standingPlatformId: null,
    checkpointX: compiled.spawnX,
    checkpointY: compiled.spawnY,
    facing: 1,
    won: false,
    maxProgress: 0,
    ticksAlive: 0,
    trail: [{ x: compiled.spawnX + PLAYER_W / 2, y: compiled.spawnY + PLAYER_H / 2 }],
    respawnFlash: 0,
    lastGoalNote: '',
    lastPropEvent: '',
    lastPropEventTick: -999,
  };
}

function dispatchVirtualKey(code: 'ArrowLeft' | 'ArrowRight' | 'Space', down: boolean) {
  const key = code === 'Space' ? ' ' : code;
  const evt = new KeyboardEvent(down ? 'keydown' : 'keyup', {
    code,
    key,
    bubbles: true,
    cancelable: true,
  });
  window.dispatchEvent(evt);
}

interface CubioVisualStatus {
  gravityDir?: 1 | -1;
  shield?: boolean;
  onIce?: boolean;
  turboIce?: boolean;
  onSlime?: boolean;
  boosted?: boolean;
  scale?: number;
  phase?: boolean;
  magnet?: boolean;
  slowmo?: boolean;
  latchedSpider?: boolean;
}

function drawCubioActor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  squashX: number,
  squashY: number,
  actorAvatar: AvatarConfig,
  highlight: boolean,
  label?: string,
  alpha = 1,
  status?: CubioVisualStatus
) {
  ctx.save();
  const effectiveAlpha = status?.phase ? alpha * 0.55 : alpha;
  ctx.globalAlpha = effectiveAlpha;
  const cx = x + PLAYER_W / 2;
  const cy = y + PLAYER_H / 2;

  if (status?.boosted) {
    ctx.strokeStyle = 'rgba(34,211,238,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, PLAYER_W * 0.68, 0, Math.PI * 2);
    ctx.stroke();
  } else if (status?.turboIce) {
    ctx.strokeStyle = 'rgba(56,189,248,0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, PLAYER_W * 0.62, 0, Math.PI * 2);
    ctx.stroke();
  } else if (status?.onIce) {
    ctx.strokeStyle = 'rgba(224,242,254,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, PLAYER_W * 0.58, 0, Math.PI * 2);
    ctx.stroke();
  } else if (status?.onSlime) {
    ctx.fillStyle = 'rgba(74,222,128,0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, PLAYER_W * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (highlight) {
    ctx.shadowColor = 'rgba(255,255,255,0.75)';
    ctx.shadowBlur = 10;
  }

  const sc = status?.scale && status.scale !== 1 ? status.scale : 1;
  const flipped = status?.gravityDir === -1;
  if (flipped || sc !== 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, flipped ? -sc : sc);
    ctx.translate(-cx, -cy);
  }
  drawCharacterAvatar(
    ctx,
    x,
    y,
    PLAYER_W,
    PLAYER_H,
    facing > 0 ? 'right' : 'left',
    squashX,
    squashY,
    actorAvatar,
    flipped ? undefined : label,
    false,
    1,
    false,
    highlight
  );
  if (flipped || sc !== 1) {
    ctx.restore();
  }

  if (status?.magnet) {
    ctx.strokeStyle = 'rgba(249,115,22,0.78)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, PLAYER_W * (0.95 + Math.sin(performance.now() * 0.012) * 0.12) * sc, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (status?.slowmo) {
    ctx.strokeStyle = 'rgba(103,232,249,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, PLAYER_W * 0.85 * sc, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (status?.shield) {
    ctx.strokeStyle = 'rgba(56,189,248,0.9)';
    ctx.fillStyle = 'rgba(56,189,248,0.16)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, PLAYER_W * 0.72 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (status?.latchedSpider) {
    const sx = cx;
    const sy = y - 6 * sc;
    ctx.save();
    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.4;
    // Legs
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) {
      ctx.moveTo(sx - 4, sy + i * 2);
      ctx.lineTo(sx - 11, sy + i * 4 - 2);
      ctx.moveTo(sx + 4, sy + i * 2);
      ctx.lineTo(sx + 11, sy + i * 4 - 2);
    }
    ctx.stroke();
    // Body
    ctx.beginPath();
    ctx.arc(sx, sy, 6, 0, Math.PI * 2);
    ctx.fill();
    // Red eyes
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(sx - 3, sy - 1, 2, 2);
    ctx.fillRect(sx + 1, sy - 1, 2, 2);
    ctx.restore();
  }

  ctx.restore();
}

export const CubioAiLabView: React.FC<CubioAiLabViewProps> = ({
  avatar,
  onBack,
  onOpenAi,
  onPlayMap,
}) => {
  const playerAvatar = avatar || FALLBACK_PLAYER_AVATAR;
  const playerAvatarRef = useRef<AvatarConfig>(playerAvatar);
  useEffect(() => {
    playerAvatarRef.current = playerAvatar;
  }, [playerAvatar]);
  const experimental = useExperimentalSettings();
  const [labState, setLabState] = useState<LabTrainingState>(() => loadLabState());
  const [mode, setMode] = useState<LabMode>('train');
  const [mapSource, setMapSource] = useState<MapSourceTab>('curriculum');
  const [communityMaps, setCommunityMaps] = useState<GameMap[]>(() => getCachedExploreMaps());
  const [loadingCommunity, setLoadingCommunity] = useState(false);

  const curriculumLevels = useMemo<GameMap[]>(() => getAllAiLabCurriculumLevels(), []);

  const prebuiltMaps = useMemo<GameMap[]>(() => {
    const pw = getPaperWhiteLevels().slice(0, 10);
    const local = getLocalMaps().slice(0, 10);
    const seen = new Set<string>();
    const out: GameMap[] = [];
    for (const m of [...DEFAULT_MAPS, ...pw, ...local]) {
      if (!m || !m.id || seen.has(m.id)) continue;
      if (!Array.isArray(m.elements) || m.elements.length < 2) continue;
      seen.add(m.id);
      out.push(m);
    }
    return out;
  }, []);

  const mapList = useMemo<GameMap[]>(() => {
    if (mapSource === 'curriculum') return curriculumLevels;
    if (mapSource === 'prebuilt') return prebuiltMaps;
    return communityMaps;
  }, [mapSource, curriculumLevels, prebuiltMaps, communityMaps]);

  const [selectedMapId, setSelectedMapId] = useState<string>(
    () => curriculumLevels[0]?.id || prebuiltMaps[0]?.id || ''
  );
  const selectedMap = useMemo<GameMap | null>(() => {
    const found = mapList.find((m) => m.id === selectedMapId);
    return found || mapList[0] || null;
  }, [mapList, selectedMapId]);

  const compiled = useMemo<CompiledLabMap | null>(
    () => (selectedMap ? compileMapForLab(selectedMap) : null),
    [selectedMap]
  );

  const [groupSize, setGroupSize] = useState<number>(() => labState.defaultGroupSize || 16);
  const [speed, setSpeed] = useState<number>(2);
  const [running, setRunning] = useState<boolean>(true);
  const [followLeader, setFollowLeader] = useState<boolean>(true);
  const [showHotspots, setShowHotspots] = useState<boolean>(true);

  const [confirmResetAll, setConfirmResetAll] = useState(false);

  // Live HUD stats
  const [hudStats, setHudStats] = useState({
    gen: 1,
    alive: 0,
    total: 0,
    won: 0,
    bestPct: 0,
    ticks: 0,
  });

  // Live Thoughts panel state
  const [liveThought, setLiveThought] = useState<string>('Scanning blocks ahead...');
  const [thoughtLog, setThoughtLog] = useState<ThoughtEntry[]>([]);
  const thoughtSeqRef = useRef(1);
  const lastThoughtRef = useRef('');
  const lastThoughtTickRef = useRef(0);

  // 1v1 Race mode state
  const [raceCountdown, setRaceCountdown] = useState<number>(3);
  const [raceWinner, setRaceWinner] = useState<'player' | 'ai' | null>(null);
  const [raceResultText, setRaceResultText] = useState<string>('');
  const [raceStats, setRaceStats] = useState({
    youPct: 0,
    aiPct: 0,
    elapsedMs: 0,
  });

  const agentsRef = useRef<LabAgent[]>([]);
  const genRef = useRef<number>(1);
  const runningRef = useRef<boolean>(running);
  const speedRef = useRef<number>(speed);
  const showHotspotsRef = useRef<boolean>(showHotspots);
  const recordRef = useRef<LabMapRecord | null>(null);
  const modeRef = useRef<LabMode>(mode);
  const compiledRef = useRef<CompiledLabMap | null>(compiled);
  const mapSourceRef = useRef<MapSourceTab>(mapSource);
  const tickCountRef = useRef<number>(0);

  // Real GameCanvas engine bridge refs
  const cameraModeRef = useRef<'leader' | 'overview' | 'player_and_ai'>('leader');
  const cameraTargetRef = useRef<{ x: number; y: number } | null>(null);
  const freezePlayerRef = useRef<boolean>(false);
  const resetPlayerRef = useRef<(() => void) | null>(null);
  const resetWorldRef = useRef<(() => void) | null>(null);
  const toggleLeverRef = useRef<((leverId: string) => boolean) | null>(null);
  const getAgentTargetsRef = useRef<
    (() => Array<{ x: number; y: number; width?: number; height?: number }>) | null
  >(null);

  useEffect(() => {
    getAgentTargetsRef.current = () => {
      if (modeRef.current === 'train') {
        return agentsRef.current
          .filter((a) => a.alive)
          .map((a) => {
            const sc = a.scaleFactor || 1;
            return { x: a.x, y: a.y, width: PLAYER_W * sc, height: PLAYER_H * sc };
          });
      }
      const ai = raceAiRef.current;
      if (!ai || ai.won) return [];
      const sc = ai.scaleFactor || 1;
      return [{ x: ai.x, y: ai.y, width: PLAYER_W * sc, height: PLAYER_H * sc }];
    };
    return () => {
      getAgentTargetsRef.current = null;
    };
  }, []);

  // Race refs
  const raceAiRef = useRef<RacerState | null>(null);
  const raceGenomeRef = useRef<LabGenome | null>(null);
  const raceWinnerRef = useRef<'player' | 'ai' | null>(null);
  const raceCountdownRef = useRef<number>(3);
  const raceStartMsRef = useRef<number>(0);

  const currentRecord: LabMapRecord | null = selectedMap
    ? labState.mapRecords[selectedMap.id] || null
    : null;

  useEffect(() => {
    runningRef.current = running;
  }, [running]);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  useEffect(() => {
    showHotspotsRef.current = showHotspots;
  }, [showHotspots]);
  useEffect(() => {
    recordRef.current = currentRecord;
  }, [currentRecord]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    compiledRef.current = compiled;
  }, [compiled]);
  useEffect(() => {
    mapSourceRef.current = mapSource;
  }, [mapSource]);
  useEffect(() => {
    cameraModeRef.current = mode === 'race' ? 'player_and_ai' : followLeader ? 'leader' : 'overview';
  }, [mode, followLeader]);
  useEffect(() => {
    freezePlayerRef.current = mode === 'race' && (raceCountdown > 0 || raceWinner !== null);
  }, [mode, raceCountdown, raceWinner]);

  // Listen to storage sync events
  useEffect(() => {
    const sync = () => setLabState(loadLabState());
    window.addEventListener(AI_LAB_UPDATED_EVENT, sync);
    return () => window.removeEventListener(AI_LAB_UPDATED_EVENT, sync);
  }, []);

  // Load community maps when Community tab selected
  useEffect(() => {
    if (mapSource !== 'community') return;
    if (communityMaps.length > 0) return;
    let alive = true;
    setLoadingCommunity(true);
    fetchAllExploreMaps(false)
      .then((maps) => {
        if (!alive) return;
        const playable = maps.filter((m) => Array.isArray(m.elements) && m.elements.length >= 2);
        setCommunityMaps(playable);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingCommunity(false);
      });
    return () => {
      alive = false;
    };
  }, [mapSource, communityMaps.length]);

  const refreshCommunityMaps = useCallback(async () => {
    sounds.playClick();
    setLoadingCommunity(true);
    try {
      const maps = await fetchAllExploreMaps(true);
      const playable = maps.filter((m) => Array.isArray(m.elements) && m.elements.length >= 2);
      setCommunityMaps(playable);
    } catch {}
    setLoadingCommunity(false);
  }, []);

  const pushThought = useCallback((who: string, text: string, gen: number) => {
    setLiveThought(text);
    if (text === lastThoughtRef.current) return;
    lastThoughtRef.current = text;
    const id = thoughtSeqRef.current++;
    setThoughtLog((prev) => [{ id, who, text, gen }, ...prev].slice(0, 7));
  }, []);

  const spawnNextGeneration = useCallback(
    (targetCompiled: CompiledLabMap, size: number, nextGenNumber: number) => {
      const seeds = getSeedGenomesForMap(targetCompiled.map.id);
      const stagnationCount = recordRef.current?.mapId === targetCompiled.map.id
        ? recordRef.current?.stagnationCount || 0
        : 0;
      const agents = spawnGenerationAgents(
        targetCompiled,
        size,
        seeds,
        nextGenNumber,
        stagnationCount
      );
      agentsRef.current = agents;
      genRef.current = nextGenNumber;
      lastThoughtTickRef.current = 0;
      resetWorldRef.current?.();
      setHudStats({
        gen: nextGenNumber,
        alive: agents.length,
        total: agents.length,
        won: 0,
        bestPct: 0,
        ticks: 0,
      });
      pushThought(
        'Group',
        `Generation ${nextGenNumber} spawned (${agents.length} Cubios). Exploring ${targetCompiled.map.title}.`,
        nextGenNumber
      );
    },
    [pushThought]
  );

  // Reset camera target & spawn when map or groupSize changes in Train mode
  useEffect(() => {
    if (!compiled || !experimental.aiLabEnabled) return;
    const st = loadLabState();
    const rec = st.mapRecords[compiled.map.id];
    cameraTargetRef.current = { x: compiled.spawnX, y: compiled.spawnY };
    spawnNextGeneration(compiled, groupSize, (rec?.generations || 0) + 1);
  }, [compiled, groupSize, experimental.aiLabEnabled, spawnNextGeneration]);

  // Start / restart 1v1 race helper
  const initRace = useCallback(() => {
    if (!compiled) return;
    raceAiRef.current = makeRacer(compiled);
    raceGenomeRef.current = getBestRaceGenome(compiled.map.id);
    raceWinnerRef.current = null;
    raceCountdownRef.current = 3;
    raceStartMsRef.current = 0;
    freezePlayerRef.current = true;
    cameraTargetRef.current = { x: compiled.spawnX, y: compiled.spawnY };
    resetWorldRef.current?.();
    resetPlayerRef.current?.();
    setRaceWinner(null);
    setRaceResultText('');
    setRaceCountdown(3);
    setRaceStats({ youPct: 0, aiPct: 0, elapsedMs: 0 });
    pushThought(
      'Race AI',
      `Ready to race on ${compiled.map.title} using my best saved weights!`,
      currentRecord?.generations || labState.totalGenerations
    );
  }, [compiled, currentRecord?.generations, labState.totalGenerations, pushThought]);

  useEffect(() => {
    if (mode === 'race' && compiled && experimental.aiLabEnabled) {
      initRace();
    }
  }, [mode, compiled, experimental.aiLabEnabled, initRace]);

  // Countdown timer for 1v1 Race
  useEffect(() => {
    if (mode !== 'race' || !compiled || raceCountdown <= 0) return;
    const timer = window.setTimeout(() => {
      const next = raceCountdown - 1;
      raceCountdownRef.current = next;
      setRaceCountdown(next);
      if (next === 0) {
        raceStartMsRef.current = performance.now();
        sounds.playClick();
      }
    }, 680);
    return () => window.clearTimeout(timer);
  }, [mode, compiled, raceCountdown]);

  // Restart shortcut during 1v1 Race (GameCanvas handles real player movement/jumping)
  useEffect(() => {
    if (mode !== 'race') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'r') {
        initRace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, initRace]);

  const handleForceNextGen = useCallback(() => {
    if (!compiled || agentsRef.current.length === 0) return;
    sounds.playClick();
    const res = commitGenerationResults(compiled, mapSource, agentsRef.current);
    setLabState(res.state);
    if (res.newNote) {
      pushThought(res.newNote.author, `Shared: ${res.newNote.text}`, res.record.generations);
    }
    spawnNextGeneration(compiled, groupSize, res.record.generations + 1);
  }, [compiled, groupSize, mapSource, pushThought, spawnNextGeneration]);

  const handleRacePlayerVictory = useCallback(() => {
    if (modeRef.current !== 'race' || raceWinnerRef.current) return;
    const activeCompiled = compiledRef.current;
    if (!activeCompiled) return;
    raceWinnerRef.current = 'player';
    freezePlayerRef.current = true;
    setRaceWinner('player');
    const elapsedMs = raceStartMsRef.current
      ? Math.max(0, Math.round(performance.now() - raceStartMsRef.current))
      : 0;
    const aiProg = raceAiRef.current?.maxProgress || 0;
    const approxGapMs = Math.round(Math.max(0, 1 - aiProg) * activeCompiled.goalDist * 3.5);
    setRaceStats((prev) => ({ ...prev, youPct: 100, elapsedMs }));
    setRaceResultText(
      `You beat the AI in ${(elapsedMs / 1000).toFixed(2)}s!`
    );
    const nextState = recordLabRaceResult(activeCompiled.map.title, true, approxGapMs);
    setLabState(nextState);
    sounds.playClick();
    pushThought(
      'Race AI',
      'Good race! I saved this loss so I can study faster jumps.',
      recordRef.current?.generations || 0
    );
  }, [pushThought]);

  // Real GameCanvas AI Lab Engine Configuration
  const aiLabConfig = useMemo<GameCanvasAiLabConfig>(
    () => ({
      hideNormalPlayer: mode === 'train',
      hideHud: true,
      cameraModeRef,
      cameraTargetRef,
      freezePlayerRef,
      resetPlayerRef,
      resetWorldRef,
      toggleLeverRef,
      getAgentTargetsRef,
      onTick: (info) => {
        const activeCompiled = compiledRef.current;
        if (!activeCompiled) return;
        tickCountRef.current += 1;
        const frameCount = tickCountRef.current;
        const liveCtx: LabLiveWorldContext = {
          enemies: info.enemies,
          projectiles: info.projectiles,
          movingPlatforms: info.movingPlatforms,
          logic: info.logic,
          simTimeSec: info.simTimeSec,
          onToggleLever: (leverId: string) => toggleLeverRef.current?.(leverId) ?? false,
        };

        if (modeRef.current === 'train') {
          const agents = agentsRef.current;
          if (runningRef.current && agents.length > 0) {
            for (let s = 0; s < speedRef.current; s++) {
              const result = stepLabSimulation(agents, activeCompiled, MAX_TICKS_PER_GEN, liveCtx);
              if (result.aliveCount === 0) {
                const committed = commitGenerationResults(
                  activeCompiled,
                  mapSourceRef.current,
                  agents
                );
                setLabState(committed.state);
                if (committed.newNote) {
                  pushThought(
                    committed.newNote.author,
                    `Shared: ${committed.newNote.text}`,
                    committed.record.generations
                  );
                }
                spawnNextGeneration(
                  activeCompiled,
                  agents.length,
                  committed.record.generations + 1
                );
                break;
              }
            }
          }

          const leader = agents.reduce<LabAgent | null>(
            (best, a) => {
              if (!best) return a;
              if (a.alive && !best.alive) return a;
              if (a.alive === best.alive && a.maxProgress > best.maxProgress) return a;
              return best;
            },
            null
          );

          if (leader) {
            cameraTargetRef.current = { x: leader.x, y: leader.y };
          }

          if (runningRef.current && frameCount % 4 === 0) {
            setHudStats({
              gen: genRef.current,
              alive: agents.filter((a) => a.alive).length,
              total: agents.length,
              won: agents.filter((a) => a.won).length,
              bestPct: Math.round(
                agents.reduce((m, a) => Math.max(m, a.maxProgress), 0) * 100
              ),
              ticks: leader?.ticksAlive || 0,
            });
          }

          if (runningRef.current && leader && frameCount - lastThoughtTickRef.current >= 16) {
            lastThoughtTickRef.current = frameCount;
            const thought = describeAgentThought(leader, activeCompiled, liveCtx);
            const idx = Math.max(1, agents.indexOf(leader) + 1);
            pushThought(`Cubio #${idx}`, thought, genRef.current);
          }
          return;
        }

        // 1v1 RACE MODE (real GameCanvas handles the local player)
        const ai = raceAiRef.current;
        const genome = raceGenomeRef.current;
        if (!ai || !genome) return;
        cameraTargetRef.current = { x: ai.x, y: ai.y };

        if (raceCountdownRef.current > 0 || raceWinnerRef.current) return;

        const sensors = buildAgentSensors(ai, activeCompiled, liveCtx);
        const aiAct = evaluateGenome(genome, sensors);
        const aiRes = stepSinglePlayerRaceAgent(
          ai,
          { left: aiAct.moveLeft, right: aiAct.moveRight, jump: aiAct.jump },
          activeCompiled,
          liveCtx
        );
        if (aiRes.hitHazard || aiRes.hitEnemy || aiRes.fell) {
          ai.x = ai.checkpointX;
          ai.y = ai.checkpointY;
          ai.vx = 0;
          ai.vy = 0;
          ai.gravityDir = 1;
          ai.boostMomentumTimer = 0;
          ai.trail = [
            { x: ai.checkpointX + PLAYER_W / 2, y: ai.checkpointY + PLAYER_H / 2 },
          ];
          ai.respawnFlash = 16;
          ai.lastPropEvent = aiRes.hitEnemy
            ? 'Hit by an enemy! Respawning...'
            : aiRes.hitHazard
            ? 'Hit a hazard! Respawning...'
            : 'Fell! Respawning at checkpoint.';
          ai.lastPropEventTick = ai.ticksAlive;
        } else if (ai.respawnFlash > 0) {
          ai.respawnFlash -= 1;
        }
        if (ai.ticksAlive % 4 === 0) {
          ai.trail.push({ x: ai.x + PLAYER_W / 2, y: ai.y + PLAYER_H / 2 });
          if (ai.trail.length > 26) ai.trail.shift();
        }

        const goalCx = activeCompiled.goalX + activeCompiled.goalW / 2;
        const goalCy = activeCompiled.goalY + activeCompiled.goalH / 2;
        const pDist = Math.hypot(goalCx - (info.playerX + PLAYER_W / 2), goalCy - (info.playerY + PLAYER_H / 2));
        const pProg = Math.max(0, Math.min(1, 1 - pDist / Math.max(1, activeCompiled.goalDist)));
        const elapsedMs = raceStartMsRef.current
          ? Math.max(0, Math.round(performance.now() - raceStartMsRef.current))
          : Math.round((ai.ticksAlive / 60) * 1000);

        if (frameCount % 3 === 0) {
          setRaceStats({
            youPct: Math.round(pProg * 100),
            aiPct: Math.round(ai.maxProgress * 100),
            elapsedMs,
          });
        }

        if (frameCount - lastThoughtTickRef.current >= 22) {
          lastThoughtTickRef.current = frameCount;
          const fakeAgent: LabAgent = {
            genome,
            avatar: buildCubioAvatarFromGenome(genome, 'AI', 0),
            x: ai.x,
            y: ai.y,
            vx: ai.vx,
            vy: ai.vy,
            grounded: ai.grounded,
            coyote: ai.coyote,
            jumpBuffer: ai.jumpBuffer,
            squashX: ai.squashX,
            squashY: ai.squashY,
            standingOnIce: ai.standingOnIce,
            standingOnTurboIce: ai.standingOnTurboIce,
            touchingSlime: ai.touchingSlime,
            inWater: ai.inWater,
            inZeroG: ai.inZeroG,
            onConveyor: ai.onConveyor,
            gravityDir: ai.gravityDir,
            boostMomentumTimer: ai.boostMomentumTimer,
            portalCooldown: ai.portalCooldown,
            portalLockId: ai.portalLockId,
            gravityFlipCooldown: ai.gravityFlipCooldown,
            boostPadCooldown: ai.boostPadCooldown,
            dashRingCooldown: ai.dashRingCooldown,
            bumperCooldowns: ai.bumperCooldowns,
            leverCooldowns: ai.leverCooldowns,
            scaleFactor: ai.scaleFactor,
            scaleCooldown: ai.scaleCooldown,
            shieldTimer: ai.shieldTimer,
            phaseTimer: ai.phaseTimer,
            magnetTimer: ai.magnetTimer,
            slowmoTimer: ai.slowmoTimer,
            morphTimer: ai.morphTimer,
            morphKind: ai.morphKind,
            latchedSpiderId: ai.latchedSpiderId,
            spiderLatchTicks: ai.spiderLatchTicks,
            spiderEscapePresses: ai.spiderEscapePresses,
            lastJumpHeld: ai.lastJumpHeld,
            heldKeysByColor: ai.heldKeysByColor,
            collectedKeyIds: ai.collectedKeyIds,
            unlockedDoorIds: ai.unlockedDoorIds,
            toggledSwitchColors: ai.toggledSwitchColors,
            interactedLeverIds: ai.interactedLeverIds,
            pressedPlateIds: ai.pressedPlateIds,
            rodePlatformIds: ai.rodePlatformIds,
            usedPortalIds: ai.usedPortalIds,
            usedExpIds: ai.usedExpIds,
            reachedCheckpoints: ai.reachedCheckpoints,
            visitedCells: ai.visitedCells,
            standingPlatformId: ai.standingPlatformId,
            checkpointX: ai.checkpointX,
            checkpointY: ai.checkpointY,
            facing: ai.facing,
            alive: true,
            won: ai.won,
            ticksAlive: ai.ticksAlive,
            maxProgress: ai.maxProgress,
            bestDist: activeCompiled.goalDist * (1 - ai.maxProgress),
            staleTicks: 0,
            localStallTicks: 0,
            lastPosX: ai.x,
            lastPosY: ai.y,
            stalledDirFlip: 1,
            stalledActionTimer: 0,
            explorationBias: 0,
            lastGoalNote: ai.lastGoalNote,
            coinsCollected: 0,
            collectedCoinIds: new Set(),
            trail: ai.trail,
            deathReason: null,
            lastJumpTick: 0,
            lastJumpPos: null,
            recordedJumpSuccess: false,
            lastPropEvent: ai.lastPropEvent,
            lastPropEventTick: ai.lastPropEventTick,
          };
          pushThought(
            'Race AI',
            describeAgentThought(fakeAgent, activeCompiled, liveCtx),
            recordRef.current?.generations || 0
          );
        }

        if (ai.won && !raceWinnerRef.current) {
          raceWinnerRef.current = 'ai';
          freezePlayerRef.current = true;
          setRaceWinner('ai');
          const approxGapMs = Math.round(Math.abs(1 - pProg) * activeCompiled.goalDist * 3.5);
          setRaceResultText(
            `AI reached the flag first in ${(elapsedMs / 1000).toFixed(2)}s.`
          );
          const nextState = recordLabRaceResult(activeCompiled.map.title, false, approxGapMs);
          setLabState(nextState);
          sounds.playClick();
          pushThought(
            'Race AI',
            'Victory! Sharing this winning sprint line to the feed.',
            recordRef.current?.generations || 0
          );
        }
      },
      onRenderWorld: (ctx) => {
        if (modeRef.current === 'train') {
          const rec = recordRef.current;
          if (showHotspotsRef.current && rec) {
            for (const hs of rec.deathHotspots) {
              const r = Math.min(20, 7 + hs.count * 2);
              ctx.fillStyle = 'rgba(239,68,68,0.24)';
              ctx.strokeStyle = 'rgba(239,68,68,0.58)';
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(hs.x + 12, hs.y + 12, r, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            for (const js of rec.jumpSuccessSpots) {
              ctx.fillStyle = 'rgba(16,185,129,0.55)';
              ctx.beginPath();
              ctx.arc(js.x, js.y, 4, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          const agents = agentsRef.current;
          const leader = agents.reduce<LabAgent | null>(
            (best, a) => {
              if (!best) return a;
              if (a.alive && !best.alive) return a;
              if (a.alive === best.alive && a.maxProgress > best.maxProgress) return a;
              return best;
            },
            null
          );

          for (const a of agents) {
            if (a.trail.length < 2) continue;
            ctx.strokeStyle =
              a === leader
                ? `hsla(${a.genome.hue}, 95%, 60%, 0.72)`
                : `hsla(${a.genome.hue}, 80%, 58%, ${a.alive ? 0.24 : 0.1})`;
            ctx.lineWidth = a === leader ? 3 : 1.5;
            ctx.beginPath();
            ctx.moveTo(a.trail[0].x, a.trail[0].y);
            for (let t = 1; t < a.trail.length; t++) {
              ctx.lineTo(a.trail[t].x, a.trail[t].y);
            }
            ctx.stroke();
          }

          for (const a of agents) {
            if (a === leader) continue;
            if (!a.alive && !a.won) continue;
            drawCubioActor(
              ctx,
              a.x,
              a.y,
              a.facing,
              a.squashX,
              a.squashY,
              a.avatar,
              false,
              undefined,
              a.won ? 0.96 : 0.82,
              {
                gravityDir: a.gravityDir,
                shield: a.shieldTimer > 0,
                onIce: a.standingOnIce,
                turboIce: a.standingOnTurboIce,
                onSlime: a.touchingSlime,
                boosted: a.boostMomentumTimer > 0,
                scale: a.scaleFactor,
                phase: a.phaseTimer > 0,
                magnet: a.magnetTimer > 0,
                slowmo: a.slowmoTimer > 0,
                latchedSpider: !!a.latchedSpiderId,
              }
            );
          }
          if (leader) {
            drawCubioActor(
              ctx,
              leader.x,
              leader.y,
              leader.facing,
              leader.squashX,
              leader.squashY,
              leader.avatar,
              true,
              leader.won ? 'GOAL' : 'LEAD',
              1,
              {
                gravityDir: leader.gravityDir,
                shield: leader.shieldTimer > 0,
                onIce: leader.standingOnIce,
                turboIce: leader.standingOnTurboIce,
                onSlime: leader.touchingSlime,
                boosted: leader.boostMomentumTimer > 0,
                scale: leader.scaleFactor,
                phase: leader.phaseTimer > 0,
                magnet: leader.magnetTimer > 0,
                slowmo: leader.slowmoTimer > 0,
                latchedSpider: !!leader.latchedSpiderId,
              }
            );
          }
          return;
        }

        // 1v1 Race mode: draw AI Cubio opponent inside the real engine world (GameCanvas draws the real player)
        const ai = raceAiRef.current;
        if (!ai) return;
        if (ai.trail.length >= 2) {
          ctx.strokeStyle = 'rgba(168,85,247,0.52)';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(ai.trail[0].x, ai.trail[0].y);
          for (let i = 1; i < ai.trail.length; i++) ctx.lineTo(ai.trail[i].x, ai.trail[i].y);
          ctx.stroke();
        }
        const aiAvatar: AvatarConfig = raceGenomeRef.current
          ? {
              ...buildCubioAvatarFromGenome(raceGenomeRef.current, 'AI', 2),
              ...(ai.respawnFlash > 0 ? { color: '#f87171' } : {}),
            }
          : {
              name: 'AI',
              color: ai.respawnFlash > 0 ? '#f87171' : '#a855f7',
              eyeStyle: 'gamer',
              hat: 'crown',
              trail: 'none',
            };
        drawCubioActor(
          ctx,
          ai.x,
          ai.y,
          ai.facing,
          ai.squashX,
          ai.squashY,
          aiAvatar,
          true,
          'AI',
          1,
          {
            gravityDir: ai.gravityDir,
            shield: ai.shieldTimer > 0,
            onIce: ai.standingOnIce,
            turboIce: ai.standingOnTurboIce,
            onSlime: ai.touchingSlime,
            boosted: ai.boostMomentumTimer > 0,
            scale: ai.scaleFactor,
            phase: ai.phaseTimer > 0,
            magnet: ai.magnetTimer > 0,
            slowmo: ai.slowmoTimer > 0,
            latchedSpider: !!ai.latchedSpiderId,
          }
        );
      },
    }),
    [mode, pushThought, spawnNextGeneration]
  );

  const curriculumBeatenCount = useMemo(() => {
    let count = 0;
    for (let i = 1; i <= AI_LAB_CURRICULUM_COUNT; i++) {
      const id = `ailab_lvl_${String(i).padStart(3, '0')}`;
      if (labState.mapRecords[id]?.beaten) count += 1;
    }
    return count;
  }, [labState.mapRecords]);

  const trainedMapsCount = Object.keys(labState.mapRecords).length;
  const totalBeatenMaps = useMemo(
    () => Object.values(labState.mapRecords).filter((r) => r.beaten).length,
    [labState.mapRecords]
  );

  // Sparkline points for current map progress history
  const sparkPoints = useMemo(() => {
    const hist = currentRecord?.progressHistory || [];
    if (hist.length === 0) return '';
    const w = 240;
    const h = 48;
    return hist
      .map((val, idx) => {
        const x = hist.length === 1 ? w : (idx / (hist.length - 1)) * w;
        const y = h - (Math.max(0, Math.min(100, val)) / 100) * (h - 6) - 3;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [currentRecord]);

  const handleStepCurriculum = (delta: number) => {
    const idx = mapList.findIndex((m) => m.id === selectedMap?.id);
    if (idx < 0 || mapList.length === 0) return;
    const nextIdx = (idx + delta + mapList.length) % mapList.length;
    sounds.playClick();
    setSelectedMapId(mapList[nextIdx].id);
  };

  if (!experimental.aiLabEnabled) {
    return (
      <FullScreenGlassShell
        title="Cubio AI Lab"
        subtitle="Experimental multi-agent training & 1v1 racing"
        badge="Experimental"
        icon={<FlaskConical className="w-5 h-5" />}
        onBack={onBack}
        maxWidthClass="max-w-3xl"
      >
        <div className="w-full max-w-xl mx-auto my-10 p-6 sm:p-8 rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/70 border border-white/80 dark:border-white/15 shadow-xl text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-500/15 border border-indigo-400/35 flex items-center justify-center text-indigo-600 dark:text-indigo-300">
            <FlaskConical className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              Enable Cubio AI Lab
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              Train a group of AI Cubios across 100 normal-block levels, prebuilt maps, or community courses. Watch their thoughts, read what they choose to share, save progress on your device, feed insights to Cubio.ai, and race your trained AI 1v1.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setAiLabEnabled(true);
              }}
              className="px-5 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black shadow-lg border border-indigo-400/50 transition cursor-pointer"
            >
              Enable Cubio AI Lab
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onOpenAi();
              }}
              className="px-5 py-2.5 rounded-2xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-white text-sm font-bold border border-white/90 dark:border-white/20 transition cursor-pointer flex items-center gap-1.5"
            >
              <Bot className="w-4 h-4" />
              <span>Open Cubio.ai</span>
            </button>
          </div>
        </div>
      </FullScreenGlassShell>
    );
  }

  return (
    <FullScreenGlassShell
      title="Cubio AI Lab"
      subtitle="Train groups of Cubios, inspect live thoughts & race 1v1"
      badge="Lab"
      icon={<FlaskConical className="w-5 h-5" />}
      onBack={onBack}
      maxWidthClass="max-w-7xl"
      headerRight={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/80 dark:border-white/15">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setMode('train');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'train'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Train Group</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setMode('race');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition cursor-pointer ${
                mode === 'race'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Race 1v1</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onOpenAi();
            }}
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white shadow-sm transition cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Cubio.ai</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 pb-4">
        {/* Top Control Bar */}
        <div className="p-3 rounded-3xl backdrop-blur-2xl bg-white/70 dark:bg-slate-900/65 border border-white/80 dark:border-white/15 shadow-sm flex flex-wrap items-center justify-between gap-2.5">
          {/* Map source + picker */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/5 dark:bg-white/10 border border-white/60 dark:border-white/10">
              {(
                [
                  { id: 'curriculum', label: '100 Levels' },
                  { id: 'prebuilt', label: 'Prebuilt' },
                  { id: 'community', label: 'Community' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setMapSource(t.id);
                    const nextList =
                      t.id === 'curriculum'
                        ? curriculumLevels
                        : t.id === 'prebuilt'
                        ? prebuiltMaps
                        : communityMaps;
                    if (nextList[0]) setSelectedMapId(nextList[0].id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap ${
                    mapSource === t.id
                      ? 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white shadow-sm'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/10'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepCurriculum(-1)}
                title="Previous map"
                className="p-1.5 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <select
                value={selectedMap?.id || ''}
                onChange={(e) => {
                  sounds.playClick();
                  setSelectedMapId(e.target.value);
                }}
                aria-label="Select training map"
                className="max-w-[200px] sm:max-w-[240px] px-2.5 py-1.5 rounded-xl bg-white/85 dark:bg-slate-800/90 border border-white/90 dark:border-white/20 text-xs font-bold text-slate-900 dark:text-white outline-none cursor-pointer"
              >
                {mapList.length === 0 && (
                  <option value="">
                    {loadingCommunity ? 'Loading community maps...' : 'No maps loaded'}
                  </option>
                )}
                {mapList.map((m) => {
                  const rec = labState.mapRecords[m.id];
                  const status = rec?.beaten ? ' [BEATEN]' : rec ? ` [${rec.bestProgressPct}%]` : '';
                  return (
                    <option key={m.id} value={m.id}>
                      {m.title} ({m.difficulty || 'Normal'}){status}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                onClick={() => handleStepCurriculum(1)}
                title="Next map"
                className="p-1.5 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              {mapSource === 'community' && (
                <button
                  type="button"
                  onClick={refreshCommunityMaps}
                  title="Refresh community maps"
                  className="p-1.5 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/15 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingCommunity ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>
          </div>

          {/* Right training / race controls */}
          <div className="flex flex-wrap items-center gap-2">
            {mode === 'train' ? (
              <>
                <div className="flex items-center gap-1 px-2 py-1 rounded-xl bg-slate-900/5 dark:bg-white/10 border border-white/60 dark:border-white/10">
                  <Users className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 mr-0.5" />
                  {GROUP_PRESETS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setGroupSize(n);
                      }}
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-black transition cursor-pointer ${
                        groupSize === n
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-xl bg-slate-900/5 dark:bg-white/10 border border-white/60 dark:border-white/10">
                  <FastForward className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 mr-0.5" />
                  {SPEED_OPTIONS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setSpeed(sp);
                      }}
                      className={`px-1.5 py-0.5 rounded-md text-[11px] font-black transition cursor-pointer ${
                        speed === sp
                          ? 'bg-sky-600 text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-white/15'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setRunning((v) => !v);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1 shadow-sm border cursor-pointer transition ${
                    running
                      ? 'bg-amber-500 hover:bg-amber-400 border-amber-300 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400 text-white'
                  }`}
                >
                  {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{running ? 'Pause' : 'Train'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleForceNextGen}
                  title="Finish generation & evolve next group"
                  className="px-2.5 py-1.5 rounded-xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Next Gen</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setFollowLeader((v) => !v);
                  }}
                  title={followLeader ? 'Switch to Full Map view' : 'Switch to Follow Leader view'}
                  className="p-1.5 rounded-xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-slate-800 dark:text-white cursor-pointer"
                >
                  {followLeader ? <Maximize2 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    initRace();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 border border-amber-400 text-white text-xs font-black flex items-center gap-1 cursor-pointer shadow-sm"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart Race</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setMode('train');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white cursor-pointer"
                >
                  Back to Training
                </button>
              </>
            )}
            {onPlayMap && selectedMap && (
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onPlayMap(selectedMap);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/20 text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Play</span>
              </button>
            )}
          </div>
        </div>

        {/* Main 3-Panel Window: Map (Middle) + Thoughts (Bottom) | Shared Feed (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-3 items-stretch">
          {/* Center Column: Map in Middle + Thoughts at Bottom */}
          <div className="flex flex-col gap-3 min-w-0">
            {/* MIDDLE: Real Cubio Engine Viewport */}
            <div className="relative rounded-3xl overflow-hidden border border-white/80 dark:border-white/15 shadow-lg bg-slate-900 min-h-[340px] sm:min-h-[410px] flex flex-col">
              {selectedMap && (
                <div className="w-full h-[340px] sm:h-[410px]">
                  <GameCanvas
                    key={`${selectedMap.id}-${mode}`}
                    map={selectedMap}
                    avatar={playerAvatar}
                    onVictory={handleRacePlayerVictory}
                    onExit={() => {}}
                    disableEscapeExit
                    disableKShortcut
                    aiLabConfig={aiLabConfig}
                  />
                </div>
              )}

              {/* Top-left HUD Overlay */}
              <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                {mode === 'train' ? (
                  <>
                    <div className="px-2.5 py-1 rounded-xl bg-slate-950/65 backdrop-blur-md border border-white/20 text-white text-[11px] font-black">
                      Gen {hudStats.gen}
                    </div>
                    <div className="px-2.5 py-1 rounded-xl bg-slate-950/65 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold">
                      Alive {hudStats.alive}/{hudStats.total}
                    </div>
                    <div className="px-2.5 py-1 rounded-xl bg-slate-950/65 backdrop-blur-md border border-white/20 text-sky-200 text-[11px] font-black">
                      Best {Math.max(hudStats.bestPct, currentRecord?.bestProgressPct || 0)}%
                    </div>
                    {currentRecord?.beaten && (
                      <div className="px-2.5 py-1 rounded-xl bg-emerald-600/90 border border-emerald-300/60 text-white text-[11px] font-black flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Beaten {formatMs(currentRecord.bestTimeMs)}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="px-2.5 py-1 rounded-xl bg-sky-600/90 backdrop-blur-md border border-sky-300/60 text-white text-[11px] font-black">
                      YOU {raceStats.youPct}%
                    </div>
                    <div className="px-2.5 py-1 rounded-xl bg-purple-600/90 backdrop-blur-md border border-purple-300/60 text-white text-[11px] font-black">
                      AI {raceStats.aiPct}%
                    </div>
                    <div className="px-2.5 py-1 rounded-xl bg-slate-950/65 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold">
                      {formatMs(raceStats.elapsedMs)}
                    </div>
                  </>
                )}
              </div>

              {/* Top-right hotspot toggle during Train */}
              {mode === 'train' && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowHotspots((v) => !v);
                  }}
                  className={`absolute top-3 right-3 px-2.5 py-1 rounded-xl text-[11px] font-bold border backdrop-blur-md transition cursor-pointer ${
                    showHotspots
                      ? 'bg-rose-600/85 border-rose-300/60 text-white'
                      : 'bg-orange-700/75 border-orange-300/40 text-white hover:bg-orange-600/85'
                  }`}
                >
                  {showHotspots ? 'Hotspots On' : 'Hotspots Off'}
                </button>
              )}

              {/* Race Countdown Overlay */}
              {mode === 'race' && raceCountdown > 0 && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/25">
                  <div className="px-8 py-4 rounded-3xl bg-slate-950/75 backdrop-blur-xl border border-white/30 text-center">
                    <div className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                      1v1 Race Starting
                    </div>
                    <div className="text-5xl font-black text-white mt-0.5">
                      {raceCountdown}
                    </div>
                    <div className="text-[11px] text-white/75 mt-1">
                      Arrows / WASD to move, Space to jump
                    </div>
                  </div>
                </div>
              )}

              {/* Race Finish Overlay */}
              {mode === 'race' && raceWinner && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 backdrop-blur-[2px] p-4">
                  <div className="max-w-sm w-full p-6 rounded-3xl bg-white/90 dark:bg-slate-900/90 border border-white/80 dark:border-white/20 shadow-2xl text-center space-y-3">
                    <div
                      className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${
                        raceWinner === 'player'
                          ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                          : 'bg-purple-500/20 text-purple-600 dark:text-purple-300'
                      }`}
                    >
                      <Trophy className="w-6 h-6" />
                    </div>
                    <h3 className="text-xl font-black text-slate-900 dark:text-white">
                      {raceWinner === 'player' ? 'You Won!' : 'AI Won!'}
                    </h3>
                    <p className="text-xs text-slate-700 dark:text-slate-300">
                      {raceResultText}
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          initRace();
                        }}
                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-black cursor-pointer"
                      >
                        Race Again
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setMode('train');
                        }}
                        className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-white/15 dark:hover:bg-white/25 text-slate-900 dark:text-white text-xs font-bold cursor-pointer"
                      >
                        Train More
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Race Touch Controls Bar */}
              {mode === 'race' && (
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
                  <div className="flex items-center gap-2 pointer-events-auto">
                    <button
                      type="button"
                      onPointerDown={() => dispatchVirtualKey('ArrowLeft', true)}
                      onPointerUp={() => dispatchVirtualKey('ArrowLeft', false)}
                      onPointerLeave={() => dispatchVirtualKey('ArrowLeft', false)}
                      onPointerCancel={() => dispatchVirtualKey('ArrowLeft', false)}
                      className="px-4 py-2 rounded-2xl bg-orange-600/85 hover:bg-orange-500 border border-orange-300/60 text-white text-xs font-black backdrop-blur-md select-none cursor-pointer"
                    >
                      Left
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => dispatchVirtualKey('ArrowRight', true)}
                      onPointerUp={() => dispatchVirtualKey('ArrowRight', false)}
                      onPointerLeave={() => dispatchVirtualKey('ArrowRight', false)}
                      onPointerCancel={() => dispatchVirtualKey('ArrowRight', false)}
                      className="px-4 py-2 rounded-2xl bg-orange-600/85 hover:bg-orange-500 border border-orange-300/60 text-white text-xs font-black backdrop-blur-md select-none cursor-pointer"
                    >
                      Right
                    </button>
                  </div>
                  <div className="hidden sm:block px-3 py-1 rounded-xl bg-slate-950/55 border border-white/15 text-[11px] font-semibold text-white/85">
                    Arrows / WASD + Space (R to restart)
                  </div>
                  <button
                    type="button"
                    onPointerDown={() => dispatchVirtualKey('Space', true)}
                    onPointerUp={() => dispatchVirtualKey('Space', false)}
                    onPointerLeave={() => dispatchVirtualKey('Space', false)}
                    onPointerCancel={() => dispatchVirtualKey('Space', false)}
                    className="pointer-events-auto px-5 py-2 rounded-2xl bg-sky-600/85 hover:bg-sky-500 border border-sky-300/60 text-white text-xs font-black backdrop-blur-md select-none cursor-pointer"
                  >
                    Jump
                  </button>
                </div>
              )}
            </div>

            {/* BOTTOM: Live Thoughts Panel */}
            <div className="p-4 rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/70 border border-white/80 dark:border-white/15 shadow-sm flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-700 dark:text-sky-300">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                      AI Thoughts
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Live thoughts from the {mode === 'race' ? '1v1 Race AI' : 'leading Cubio'} as it learns
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                  Saved on Device
                </span>
              </div>

              <div className="px-3.5 py-2.5 rounded-2xl bg-sky-500/10 dark:bg-sky-500/15 border border-sky-400/30 text-xs sm:text-sm font-bold text-slate-900 dark:text-sky-100">
                {liveThought}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[120px] overflow-y-auto pr-1">
                {thoughtLog.slice(0, 6).map((t) => (
                  <div
                    key={t.id}
                    className="px-2.5 py-1.5 rounded-xl bg-white/60 dark:bg-white/5 border border-white/80 dark:border-white/10 text-[11px] flex items-start gap-2"
                  >
                    <span className="shrink-0 font-black text-indigo-700 dark:text-indigo-300">
                      {t.who}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 truncate">{t.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Shared by AI Panel + Progress */}
          <aside className="p-4 rounded-3xl backdrop-blur-2xl bg-white/75 dark:bg-slate-900/70 border border-white/80 dark:border-white/15 shadow-sm flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="p-1.5 rounded-xl bg-indigo-500/15 border border-indigo-400/35 text-indigo-700 dark:text-indigo-300 shrink-0">
                  <MessageSquareShare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white truncate">
                    Shared by AI
                  </h3>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                    Notes the Cubios choose to share
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-black text-indigo-700 dark:text-indigo-300 shrink-0">
                {labState.sharedNotes.length}
              </span>
            </div>

            {/* Compact Progress Grid */}
            <div className="grid grid-cols-3 gap-1.5">
              <div className="p-2 rounded-2xl bg-white/65 dark:bg-white/5 border border-white/80 dark:border-white/10 text-center">
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  {curriculumBeatenCount}/{AI_LAB_CURRICULUM_COUNT}
                </div>
                <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                  Levels
                </div>
              </div>
              <div className="p-2 rounded-2xl bg-white/65 dark:bg-white/5 border border-white/80 dark:border-white/10 text-center">
                <div className="text-sm font-black text-amber-700 dark:text-amber-300">
                  {labState.raceWins || 0}-{labState.raceLosses || 0}
                </div>
                <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                  1v1 W-L
                </div>
              </div>
              <div className="p-2 rounded-2xl bg-white/65 dark:bg-white/5 border border-white/80 dark:border-white/10 text-center">
                <div className="text-sm font-black text-indigo-700 dark:text-indigo-300">
                  {labState.totalGenerations}
                </div>
                <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400">
                  Gens
                </div>
              </div>
            </div>

            {/* 100-Level Progress Bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-300">
                <span>100-Level Learning</span>
                <span>{Math.round((curriculumBeatenCount / AI_LAB_CURRICULUM_COUNT) * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(2, (curriculumBeatenCount / AI_LAB_CURRICULUM_COUNT) * 100)}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {trainedMapsCount} maps trained, {totalBeatenMaps} beaten (feeds Cubio.ai)
              </div>
            </div>

            {/* Current Map Progress Sparkline */}
            <div className="p-2.5 rounded-2xl bg-white/60 dark:bg-white/5 border border-white/80 dark:border-white/10 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-black text-slate-800 dark:text-white truncate">
                  {selectedMap?.title || 'Map'}
                </span>
                <span className="font-bold text-sky-700 dark:text-sky-300 shrink-0">
                  Best {currentRecord?.bestProgressPct || 0}%
                </span>
              </div>
              {sparkPoints ? (
                <svg viewBox="0 0 240 48" className="w-full h-11 overflow-visible">
                  <polyline
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="text-indigo-500 dark:text-indigo-400"
                    points={sparkPoints}
                  />
                </svg>
              ) : (
                <div className="h-10 flex items-center justify-center text-[11px] text-slate-500 dark:text-slate-400">
                  Complete a generation to chart learning
                </div>
              )}
            </div>

            {/* Scrollable Shared Knowledge Feed */}
            <div className="flex-1 min-h-[210px] max-h-[310px] overflow-y-auto space-y-2 pr-1">
              {labState.sharedNotes.length === 0 ? (
                <div className="p-4 rounded-2xl bg-white/50 dark:bg-white/5 border border-dashed border-slate-400/35 text-center text-xs text-slate-600 dark:text-slate-400">
                  As the Cubios train and race, they will share tips, hazard warnings, and winning strategies here.
                </div>
              ) : (
                labState.sharedNotes.map((note) => {
                  const badge = getNoteBadge(note.kind);
                  const Icon = badge.icon;
                  return (
                    <div
                      key={note.id}
                      className="p-2.5 rounded-2xl bg-white/70 dark:bg-white/5 border border-white/85 dark:border-white/10 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-black border ${badge.cls}`}
                        >
                          <Icon className="w-2.5 h-2.5" />
                          <span>{badge.label}</span>
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                          {note.author} - G{note.gen}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-slate-800 dark:text-slate-200">
                        {note.text}
                      </p>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {note.mapTitle}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Reset Actions */}
            <div className="pt-2 border-t border-slate-900/10 dark:border-white/10 flex items-center justify-between gap-2">
              {selectedMap && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    const next = resetMapLabRecord(selectedMap.id);
                    setLabState(next);
                    if (compiled) spawnNextGeneration(compiled, groupSize, 1);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white/75 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/90 dark:border-white/15 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Map</span>
                </button>
              )}
              {confirmResetAll ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      const empty = resetAllLabTraining();
                      setLabState(empty);
                      setConfirmResetAll(false);
                      setThoughtLog([]);
                      if (compiled) spawnNextGeneration(compiled, groupSize, 1);
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="px-2 py-1.5 rounded-xl bg-white/70 dark:bg-white/10 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-[11px] font-bold text-rose-700 dark:text-rose-300 cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Reset All</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </FullScreenGlassShell>
  );
};
