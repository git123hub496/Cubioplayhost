import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  GameMap,
  LevelElement,
  ElementType,
  SpikeDirection,
  ThemeType,
  DifficultyType,
  MapGameMode,
  AvatarConfig,
  CustomTheme,
  PublishedAddon,
  ThemeZone,
  KeyColor,
  MapCollaborator,
  TriggerEventType,
  TriggerShapeType,
  SpawnableEnemyType,
  TriggerOutputAction,
  MapMusicConfig,
  MapMusicSource,
  SoundEditorTrack,
} from '../types';
import {
  drawConveyorBlock,
  drawGlassBlock,
  drawDashRing,
  drawLaserBeamBlock,
  drawShieldOrb,
  drawCloudPad,
  drawMetalBlock,
  drawBrickBlock,
  drawWoodBlock,
  drawStoneBlock,
  drawGirderBlock,
  drawScaffoldBlock,
  drawPillarElement,
  drawParticleEmitterElement,
  getDefaultEmitterColor,
  ParticleEmitterKind,
  ParticleEmitterDir,
} from '../services/extraElementsRenderer';
import { drawShieldGuardEnemy, drawSpiderEnemy } from '../services/guardAndSpiderRenderer';
import {
  drawLogicElement,
  drawLogicWires,
  isLogicSourceElement,
  isLogicTargetElement,
  LOGIC_WIRE_COLORS,
  LogicGateOp,
  LogicTimerMode,
  LogicWireColor,
} from '../services/logicWiring';
import { sounds } from '../services/sound';
import {
  BUILTIN_MUSIC_TRACKS,
  musicPlayer,
  processUploadedAudioFile,
} from '../services/musicEngine';
import { fetchMySoundTracks } from '../services/soundStorage';
import {
  importMapFromCagFile,
  publishMapToCloud,
  saveLocalMap,
  deleteMapFromEverywhere,
  isForbiddenPlayerName,
  generateMapId,
  getMapEditPath,
  getMyCreatorId,
  getLocalMaps,
  formatMapAuthors,
  getMapAuthorList,
  isOnlineNow,
  isMapPendingPublish,
  isLocalAccountMode,
} from '../services/mapStorage';
import {
  censorMapTitleForDisplay,
  checkMapTitleCensor,
  isCensoredMapTitle,
  isPlaceholderOrMissingTitle,
} from '../services/profanityFilter';
import { lookupUserAvatarByUsername, LookedUpShareUser } from '../services/profileService';
import { isBtUser, isOfficialCubioUser, canUseMoonLightHillsTheme } from '../services/cubioService';
import {
  CollabCursor,
  CollabMetaPatch,
  CollabOp,
  CollabScope,
  CollabTransportStatus,
  MapCollabSession,
  createCollabOpId,
  disableCollabLinkSharing,
  enableCollabLinkSharing,
  getCollabPeerId,
  getCollabScope,
  joinCollabSession,
  leaveCollabSession,
  saveCollabDraftToCloud,
  sendCollabCursor,
  sendCollabOp,
  setCollabScope,
  shareMapWithUser,
} from '../services/mapCollabService';
import { AvatarRenderer } from './AvatarRenderer';
import { BtTag, OfficialTag } from './OfficialTag';
import { ProfileModal } from './ProfileModal';
import {
  isBuiltInChristmasEligible,
  drawBrittleIceCrumble,
  drawSantaHatOverlay,
  drawChristmasVariantElement,
} from '../services/christmasElementRenderer';
import {
  Play,
  CheckCircle2,
  Upload,
  Cloud,
  Trash2,
  Copy,
  Plus,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Settings,
  Grid,
  RotateCw,
  RotateCcw,
  Share2,
  Check,
  AlertCircle,
  Eye,
  X,
  Palette,
  Package,
  Sparkles,
  Wand2,
  RefreshCw,
  Gamepad2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Undo2,
  Redo2,
  Users,
  User,
  Lock,
  Search,
  Loader2,
  Wifi,
  Globe,
  Music,
  Square,
  LayoutGrid,
  Clock,
  Layers,
  AlertTriangle,
  Skull,
  Zap,
  Cpu,
  Flag,
  Trees,
  Scissors,
  Clipboard,
  ArrowUpToLine,
  ArrowDownToLine,
  Pipette,
  SlidersHorizontal,
  Maximize2,
  Crosshair,
  Puzzle,
  Link2,
} from 'lucide-react';
import {
  drawDoorElement,
  drawCubioNpcElement,
  drawVehicleElement,
  drawTrainElement,
  drawTrainTrackElement,
  drawExpansionElement,
  drawExpansionFunBlock,
} from '../services/v5ElementsRenderer';
import {
  OFFICIAL_EXTENSIONS,
  OfficialExtensionId,
  addOfficialExtensionSync,
  getDownloadedExtensionsMap,
  getExtensionIdForElementType,
  getMapRequiredExtensionIds,
} from '../services/extensionService';
import { useFoldableState } from '../services/foldableService';
import { drawPumpkin, drawJackOLantern, getGrassHalloweenDecorations } from '../services/halloweenDecorations';
import { drawSnowman, drawChristmasPresent, drawChristmasTree, drawCandyCane } from '../services/christmasDecorations';
import { drawTurkey, drawCornucopia, drawPumpkinPie, drawHayBale } from '../services/thanksgivingDecorations';
import {
  drawGhostLantern,
  drawCauldron,
  drawCherryBlossom,
  drawBunny,
  drawRainbowEgg,
  drawPicnicBasket,
  drawMapleTree,
  drawLeafPile,
  drawAcorn,
  drawScarecrow,
  drawBalloon,
  drawBdayCake,
  drawPartyStar,
  drawGiftBanner,
} from '../services/seasonalDecorations';
import {
  getEventIdForElementType,
  getEventIdForTheme,
  getEventStatus,
  isElementTypeAllowedInEditor,
  isThemeAllowedInEditor,
  useEventSchedule,
} from '../services/eventScheduleService';
import { drawChaserEnemy } from '../services/chaserRenderer';
import {
  drawHopperEnemy,
  drawFlyerEnemy,
  drawTurretEnemy,
  drawSpikeballEnemy,
  drawCoinVault,
  drawDragonEggEnemy,
} from '../services/enemyRenderer';
import {
  drawBlendedSkyAndScenery,
  getBlendedHorizontalFill,
  getThemePaletteAtX,
  getSortedThemeZones,
  drawPortalElement,
  drawGravityFlipElement,
  drawBlackHoleElement,
  PORTAL_CHANNEL_COLORS,
  resolveSingleThemePalette,
} from '../services/themeRenderer';
import { drawAdaptiveProp, isAdaptivePropType } from '../services/propRenderer';
import {
  drawUndergroundTerrainCrystals,
  drawUndergroundCrumbleTile,
} from '../services/undergroundCrystalRenderer';
import {
  drawPaperAvatar,
  drawPaperBrickBlock,
  drawPaperCheckpoint,
  drawPaperCoin,
  drawPaperContourOverlay,
  drawPaperCrate,
  drawPaperGirderBlock,
  drawPaperGoalStand,
  drawPaperGroundOrGrass,
  drawPaperIceOrGlassBlock,
  drawPaperMetalBlock,
  drawPaperPillarElement,
  drawPaperPlatform,
  drawPaperPortal,
  drawPaperScaffoldBlock,
  drawPaperSlimeBlock,
  drawPaperSpikes,
  drawPaperSpring,
  drawPaperStoneBlock,
  drawPaperWoodBlock,
} from '../services/paperStyleRenderer';
import {
  drawRetroAvatar,
  drawRetroCheckpoint,
  drawRetroCoin,
  drawRetroCustomBlock,
  drawRetroGoalStand,
  drawRetroGroundOrGrass,
  drawRetroLavaZone,
  drawRetroPlatform,
  drawRetroPortal,
  drawRetroSpikes,
  drawRetroSpring,
  drawRetroUniqueBoss,
} from '../services/retroStyleRenderer';
import {
  drawMoonLightHillsPlatform,
  drawMoonLightHillsStoneBlock,
  isMoonLightHillsTheme,
  MOON_LIGHT_HILLS_THEME,
  stepAndDrawMoonLightHillsGroundOrGrass,
} from '../services/moonLightHillsRenderer';
import {
  drawIceBlock,
  drawKeyElement,
  drawLockedDoorElement,
  KEY_COLOR_PALETTE,
  resolveKeyColor,
} from '../services/keyDoorIceRenderer';
import {
  drawWaterZone,
  drawBounceWall,
  drawBoostPad,
  drawSawblade,
  drawScaleBlock,
  drawInvisibilityToken,
  getLavaPalette,
} from '../services/waterBounceBoostSawRenderer';
import {
  BeatColor,
  WindDirection,
  drawSlimeBlock,
  drawBeatBlock,
  drawWindFan,
  drawBumperOrb,
  drawSwitchBlock,
  drawBridgeBlock,
  isBeatBlockSolid,
  resolveBeatColor,
  drawPirateTreasureKey,
  drawTreasureChest,
  drawBossEnemy,
  drawTriggerBlock,
  drawSpawnerBlock,
  drawStarCoin,
  drawPushableCrate,
  drawFogZoneEditorOverlay,
} from '../services/newMechanicsRenderer';
import { ElementThumbnail } from './ElementThumbnail';
import {
  getAllActiveAddonElements,
  getAllActiveAddonGroups,
  getAllActiveAddonThemes,
  getInstalledAddons,
  isAddonEnabled,
  ActiveAddonGroup,
} from '../services/addonService';
import { getAllActivePluginItems, isAdvancedPluginsEnabled } from '../services/pluginService';
import {
  extractPackagableContentFromMap,
  modifyMapWithGameAi,
  packageAiPropsIntoAddon,
} from '../services/gameAiService';
import { getCachedImage } from '../services/imageCache';
import { CustomAddonElement, PluginItemDefinition, PluginWordBlock, PublishedPlugin } from '../types';
import { AddonHubModal } from './AddonHubModal';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import {
  readGamepadSnapshot,
  registerEditorCanvasCheck,
  hasControllerFocus,
  clearControllerFocus,
  focusFirstEditorUiControl,
  setConsoleEditorStatus,
  useConsoleMode,
} from '../services/gamepadService';

interface LevelEditorProps {
  initialMap?: GameMap | null;
  avatar: AvatarConfig;
  onExit: () => void;
  onOpenSoundEditor?: (draftMap: GameMap, trackId?: string) => void;
  onTestPlay: (map: GameMap, isVerification: boolean) => void;
}

function parseThemeRgb(color: string | undefined): { r: number; g: number; b: number } {
  if (!color) return { r: 15, g: 23, b: 42 };
  const s = color.trim();
  if (s.startsWith('#')) {
    let hex = s.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((c) => c + c)
        .join('');
    }
    if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return { r, g, b };
      }
    }
  }
  const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) {
    return {
      r: Math.max(0, Math.min(255, Math.round(Number(m[1]) || 0))),
      g: Math.max(0, Math.min(255, Math.round(Number(m[2]) || 0))),
      b: Math.max(0, Math.min(255, Math.round(Number(m[3]) || 0))),
    };
  }
  return { r: 15, g: 23, b: 42 };
}

function invertThemeColorRgb(color: string | undefined): {
  r: number;
  g: number;
  b: number;
  css: string;
  rgba: (alpha: number) => string;
} {
  const { r, g, b } = parseThemeRgb(color);
  let ir = 255 - r;
  let ig = 255 - g;
  let ib = 255 - b;
  if (Math.abs(ir - r) < 28 && Math.abs(ig - g) < 28 && Math.abs(ib - b) < 28) {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    ir = ig = ib = lum >= 128 ? 12 : 245;
  }
  return {
    r: ir,
    g: ig,
    b: ib,
    css: `rgb(${ir}, ${ig}, ${ib})`,
    rgba: (alpha: number) => `rgba(${ir}, ${ig}, ${ib}, ${alpha})`,
  };
}

function isLightRgb(rgb: { r: number; g: number; b: number }): boolean {
  const lum = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return lum > 0.58;
}

import {
  ELEMENT_PALETTE,
  CORE_PALETTE_CATEGORIES,
  type PaletteItem,
} from '../services/elementCatalog';
export type { PaletteItem };

const SQUARE_PALETTE_CATEGORIES: Array<{
  id: string;
  label: string;
  shortLabel: string;
  types: ElementType[];
}> = [
  {
    id: 'sq_blocks',
    label: 'Blocks & Building',
    shortLabel: 'Blocks',
    types: ['grass', 'ground', 'ice', 'slime', 'glassblock', 'metal', 'brick', 'wood', 'stone', 'beatblock', 'water'],
  },
  {
    id: 'sq_platforms',
    label: 'Platforms & Beams',
    shortLabel: 'Platforms',
    types: ['platform', 'movingplatform', 'fallingplatform', 'crumble', 'girder', 'scaffold', 'conveyor', 'cloudpad', 'gravitypipe', 'trapdoor'],
  },
  {
    id: 'sq_hazards',
    label: 'Hazards',
    shortLabel: 'Hazards',
    types: ['spike', 'lava', 'sawblade', 'spikeball', 'laserbeam', 'blackhole'],
  },
  {
    id: 'sq_enemies',
    label: 'Enemies',
    shortLabel: 'Enemies',
    types: ['chaser', 'hopper', 'flyer', 'turret', 'shieldguard', 'spider', 'boss', 'dragonegg'],
  },
  {
    id: 'sq_motion',
    label: 'Motion & Physics',
    shortLabel: 'Motion',
    types: ['crate', 'spring', 'bouncewall', 'boostpad', 'dashring', 'windfan', 'bumperorb'],
  },
  {
    id: 'sq_logic',
    label: 'Logic & Spawners',
    shortLabel: 'Logic',
    types: ['pressureplate', 'lever', 'logictimer', 'logicgate', 'switchblock', 'bridgeblock', 'trigger', 'spawner', 'portal'],
  },
  {
    id: 'sq_effects',
    label: 'Powers & Effects',
    shortLabel: 'Effects',
    types: ['particleemitter', 'gravityflip', 'scaleblock', 'invisibilitytoken', 'shieldorb'],
  },
  {
    id: 'sq_goals',
    label: 'Goals & Keys',
    shortLabel: 'Goals',
    types: ['spawn', 'door', 'checkpoint', 'flag', 'coinvault', 'key', 'lockeddoor', 'chest', 'coin', 'starcoin'],
  },
  {
    id: 'sq_nature',
    label: 'Nature',
    shortLabel: 'Nature',
    types: ['tree', 'pinetree', 'bush', 'flower', 'rock'],
  },
  {
    id: 'sq_props',
    label: 'Props & Architecture',
    shortLabel: 'Props',
    types: ['pillar', 'fogzone', 'lantern', 'fence', 'signpost', 'text', 'arrow'],
  },
];

const BUILTIN_THEME_NAMES = [
  'Grassland',
  'Volcano',
  'Cyber',
  'Underground',
  'Halloween',
  'Christmas',
  'Thanksgiving',
  'Spring',
  'Fall',
  'Cubio',
  'Cosmic',
  'New World',
  'Paper',
  'Retro',
  'Moon Light Hills',
] as const;

const isSpawnTrappingElement = (
  spawn: Pick<LevelElement, 'x' | 'y' | 'width' | 'height'>,
  elem: LevelElement
): boolean => {
  const isLethalHazard =
    elem.type === 'spike' ||
    elem.type === 'lava' ||
    elem.type === 'sawblade' ||
    elem.type === 'spikeball' ||
    elem.type === 'blackhole' ||
    elem.type === 'chaser' ||
    elem.type === 'hopper' ||
    elem.type === 'flyer' ||
    elem.type === 'turret' ||
    elem.type === 'boss' ||
    elem.behavior === 'hazard';
  if (!isLethalHazard) return false;

  const pad = 18;
  const sLeft = spawn.x - pad;
  const sRight = spawn.x + spawn.width + pad;
  const sTop = spawn.y - pad;
  const sBottom = spawn.y + spawn.height + pad;

  if (elem.type === 'blackhole') {
    const bhCx = elem.x + elem.width / 2;
    const bhCy = elem.y + elem.height / 2;
    const sCx = spawn.x + spawn.width / 2;
    const sCy = spawn.y + spawn.height / 2;
    const dangerDist = Math.min(elem.width, elem.height) * 0.5 + 48;
    return Math.hypot(sCx - bhCx, sCy - bhCy) <= dangerDist;
  }

  return (
    elem.x < sRight &&
    elem.x + elem.width > sLeft &&
    elem.y < sBottom &&
    elem.y + elem.height > sTop
  );
};

const findSpawnTrapIssue = (elements: LevelElement[]): string | null => {
  const spawn = elements.find((e) => e.type === 'spawn') || {
    x: 80,
    y: 380,
    width: 32,
    height: 32,
  };
  const blocker = elements.find((e) => e.id !== (spawn as LevelElement).id && isSpawnTrappingElement(spawn, e));
  if (!blocker) return null;
  return 'Spawn trap detected! Move the hazard or enemy away from the Spawn Point before verifying or publishing.';
};


export const LevelEditor: React.FC<LevelEditorProps> = ({
  initialMap,
  avatar,
  onExit,
  onOpenSoundEditor,
  onTestPlay,
}) => {
  // Map State (Always has a valid CAG-XXXXX ID so it appears in Explore)
  const myCreatorId = getMyCreatorId();
  const [map, setMap] = useState<GameMap>(() => {
    if (initialMap) {
      const cloned: GameMap = JSON.parse(JSON.stringify(initialMap));
      const hasOtherOwner =
        Boolean(cloned.authorId && cloned.authorId !== 'unknown' && cloned.authorId !== 'imported' && cloned.authorId !== myCreatorId) ||
        Boolean(cloned.isSharedCollab) ||
        Boolean(cloned.collaborators && cloned.collaborators.length > 1);
      return {
        ...cloned,
        id: cloned.id || generateMapId(),
        authorName: hasOtherOwner
          ? cloned.authorName || 'Creator'
          : avatar.name || cloned.authorName || 'Creator',
        authorId: cloned.authorId && cloned.authorId !== 'unknown' ? cloned.authorId : myCreatorId,
      };
    }
    const newId = generateMapId();
    return {
      id: newId,
      title: '', // Require user to add their own custom map name!
      description: 'Can you beat this challenge?',
      authorName: avatar.name || 'Creator',
      authorId: myCreatorId,
      elements: [
        { id: 'spawn', type: 'spawn', x: 80, y: 380, width: 32, height: 32 },
        { id: 'start_grass', type: 'grass', x: 40, y: 440, width: 280, height: 160 },
        { id: 'end_grass', type: 'grass', x: 600, y: 440, width: 280, height: 160 },
        { id: 'goal_flag', type: 'flag', x: 740, y: 360, width: 40, height: 80 },
      ],
      verified: false,
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: 'Normal',
      theme: 'Grassland',
      createdAt: new Date().toISOString(),
    };
  });

  const computeMapContentSignature = useCallback((m: GameMap): string => {
    try {
      return JSON.stringify({
        title: (m.title || '').trim(),
        description: m.description || '',
        difficulty: m.difficulty || 'Normal',
        theme: m.theme || 'Grassland',
        gameMode: m.gameMode || 'classic',
        timeLimitSec: m.timeLimitSec || 45,
        disableBottomDeathLine: Boolean(m.disableBottomDeathLine),
        customTheme: m.customTheme || null,
        themeZones: m.themeZones || null,
        music: m.music || null,
        elements: m.elements || [],
      });
    } catch {
      return `${m.id}_${m.elements?.length || 0}`;
    }
  }, []);
  const initialContentSignatureRef = useRef<string>(computeMapContentSignature(map));

  // Keep browser URL synced to /edit/cag-{code} while editing
  useEffect(() => {
    if (!map.id) return;
    const expectedPath = getMapEditPath(map.id);
    if (window.location.pathname !== expectedPath || window.location.hash) {
      try {
        window.history.replaceState(null, '', expectedPath);
      } catch {}
    }
  }, [map.id]);

  // Editor interaction states
  const restoredViewport = useMemo(() => {
    try {
      const raw = sessionStorage.getItem(`cag_editor_viewport_v1_${map.id}`);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as {
        pan?: { x?: number; y?: number };
        zoom?: number;
        selectedTool?: ElementType;
      };
      return parsed;
    } catch {
      return null;
    }
  }, [map.id]);
  const [selectedElemId, setSelectedElemId] = useState<string | null>(null);
  const [selectedTool, setSelectedTool] = useState<ElementType>(() =>
    restoredViewport?.selectedTool || 'grass'
  );
  const [activeTab, setActiveTab] = useState<'palette' | 'properties' | 'settings'>('palette');
  const [soundEditorTracks, setSoundEditorTracks] = useState<SoundEditorTrack[]>([]);
  const [loadingSoundTracks, setLoadingSoundTracks] = useState(false);
  const [musicPreviewPlaying, setMusicPreviewPlaying] = useState(false);
  const [musicUploadBusy, setMusicUploadBusy] = useState(false);
  const [musicUploadError, setMusicUploadError] = useState<string | null>(null);
  const [triggerMusicUploadError, setTriggerMusicUploadError] = useState<string | null>(null);
  const musicUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeTab !== 'settings' && activeTab !== 'properties') return;
    let active = true;
    setLoadingSoundTracks(true);
    fetchMySoundTracks()
      .then((tracks) => {
        if (active) setSoundEditorTracks(tracks);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSoundTracks(false);
      });
    return () => {
      active = false;
    };
  }, [activeTab]);

  useEffect(() => {
    return () => {
      musicPlayer.stop();
    };
  }, []);

  const [gridSnap, setGridSnap] = useState(true);
  const gridSize = 16;
  const [zoom, setZoom] = useState(() => {
    if (
      typeof restoredViewport?.zoom === 'number' &&
      Number.isFinite(restoredViewport.zoom)
    ) {
      return Math.min(2.5, Math.max(0.4, restoredViewport.zoom));
    }
    return typeof window !== 'undefined' && window.innerWidth < 768 ? 0.65 : 1;
  });
  const [pan, setPan] = useState(() => {
    if (
      restoredViewport?.pan &&
      typeof restoredViewport.pan.x === 'number' &&
      typeof restoredViewport.pan.y === 'number'
    ) {
      return { x: restoredViewport.pan.x, y: restoredViewport.pan.y };
    }
    return { x: 60, y: 40 };
  });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  // Mobile / Touchscreen camera joystick & 2-finger pan state
  const [touchEditingEnabled, setTouchEditingEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });
  const editorJoystickZoneRef = useRef<HTMLDivElement | null>(null);
  const editorJoystickPointerIdRef = useRef<number | null>(null);
  const editorJoystickAxisRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [editorJoystickKnob, setEditorJoystickKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const twoFingerPanRef = useRef<{
    active: boolean;
    lastMidX: number;
    lastMidY: number;
    lastDist: number;
  }>({ active: false, lastMidX: 0, lastMidY: 0, lastDist: 0 });
  const waitForAllFingersUpRef = useRef<boolean>(false);
  const recentTouchPlaceRef = useRef<{ elemId: string; timestamp: number } | null>(null);

  useEffect(() => {
    if (touchEditingEnabled) return;
    const enableOnTouch = () => {
      setTouchEditingEnabled(true);
    };
    window.addEventListener('touchstart', enableOnTouch, { passive: true, once: true });
    return () => window.removeEventListener('touchstart', enableOnTouch);
  }, [touchEditingEnabled]);

  const resetEditorJoystick = useCallback(() => {
    editorJoystickPointerIdRef.current = null;
    editorJoystickAxisRef.current = { x: 0, y: 0 };
    setEditorJoystickKnob({ x: 0, y: 0 });
  }, []);

  const updateEditorJoystickFromPoint = useCallback((clientX: number, clientY: number) => {
    const zone = editorJoystickZoneRef.current;
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = Math.max(24, rect.width * 0.34);
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;
    const nx = kx / maxRadius;
    const ny = ky / maxRadius;
    editorJoystickAxisRef.current = { x: nx, y: ny };
    setEditorJoystickKnob({ x: kx, y: ky });
  }, []);

  // Dragging & Resizing elements
  const [isDraggingElem, setIsDraggingElem] = useState(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  // Customizable Prop Settings (Text & Arrow)
  const [propColor, setPropColor] = useState<string>('#38bdf8');
  const [propText, setPropText] = useState<string>('Text');
  const [propRotation, setPropRotation] = useState<number>(0);

  // Active custom add-on elements, groups, themes, & advanced plugin items
  const [addonElements, setAddonElements] = useState<CustomAddonElement[]>(() => getAllActiveAddonElements());
  const [addonGroups, setAddonGroups] = useState<ActiveAddonGroup[]>(() => getAllActiveAddonGroups());
  const [addonThemes, setAddonThemes] = useState<CustomTheme[]>(() => getAllActiveAddonThemes());
  const [pluginItems, setPluginItems] = useState<Array<{ plugin: PublishedPlugin; item: PluginItemDefinition }>>(() =>
    getAllActivePluginItems()
  );
  const eventSchedule = useEventSchedule();
  const activeScheduledEvents = eventSchedule.filter((e) => e.isActive);
  const [collapsedCategories, setCollapsedCategories] = useState<Record<string, boolean>>({});
  const [showAddonHub, setShowAddonHub] = useState(false);

  const [editorLayout, setEditorLayout] = useState<'normal' | 'squares'>(() => {
    try {
      const saved = localStorage.getItem('cag_editor_layout_v1');
      return saved === 'squares' ? 'squares' : 'normal';
    } catch {
      return 'normal';
    }
  });
  const [showLayoutPicker, setShowLayoutPicker] = useState<boolean>(() => {
    try {
      return !sessionStorage.getItem('cag_editor_layout_session_v1');
    } catch {
      return true;
    }
  });
  const [recentTools, setRecentTools] = useState<ElementType[]>(() => {
    const fallback: ElementType[] = ['grass', 'ground', 'platform', 'spike', 'coin', 'flag'];
    try {
      const raw = localStorage.getItem('cag_editor_recent_tools_v1');
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback;
    } catch {
      return fallback;
    }
  });
  const [activeSquareCategory, setActiveSquareCategory] = useState<string>('sq_recent');
  const squareSectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [downloadedExtMap, setDownloadedExtMap] = useState(() => getDownloadedExtensionsMap());
  const [downloadingExtId, setDownloadingExtId] = useState<OfficialExtensionId | null>(null);

  useEffect(() => {
    const syncExts = () => setDownloadedExtMap(getDownloadedExtensionsMap());
    window.addEventListener('cag_extensions_changed', syncExts);
    window.addEventListener('storage', syncExts);
    return () => {
      window.removeEventListener('cag_extensions_changed', syncExts);
      window.removeEventListener('storage', syncExts);
    };
  }, []);

  const handleDownloadExtensionFromPalette = (extId: OfficialExtensionId) => {
    sounds.playClick();
    setDownloadingExtId(extId);
    try {
      addOfficialExtensionSync(extId, { enableImmediately: true });
      setDownloadedExtMap(getDownloadedExtensionsMap());
      sounds.playVictory();
    } catch {
      sounds.playSpikeDeath();
    } finally {
      setDownloadingExtId(null);
    }
  };

  const recordRecentTool = useCallback((toolType: ElementType) => {
    setRecentTools((prev) => {
      const next = [toolType, ...prev.filter((t) => t !== toolType)].slice(0, 12);
      try {
        localStorage.setItem('cag_editor_recent_tools_v1', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const chooseEditorLayout = (layout: 'normal' | 'squares') => {
    sounds.playClick();
    setEditorLayout(layout);
    setShowLayoutPicker(false);
    try {
      localStorage.setItem('cag_editor_layout_v1', layout);
      sessionStorage.setItem('cag_editor_layout_session_v1', '1');
    } catch {}
  };

  const selectPaletteTool = (toolType: ElementType) => {
    const reqExtId = getExtensionIdForElementType(toolType);
    if (reqExtId && !downloadedExtMap[reqExtId]) {
      sounds.playSpikeDeath();
      setPublishNotice('Enable the required Official Extension pack in the Extensions palette section first.');
      return;
    }
    if (!isElementTypeAllowedInEditor(toolType)) {
      const evId = getEventIdForElementType(toolType);
      const ev = evId ? getEventStatus(evId) : null;
      sounds.playSpikeDeath();
      setPublishNotice(
        ev
          ? `${ev.name} objects are only available during ${ev.name} (${ev.dateRangeLabel}). Check /Schedule.`
          : 'This seasonal event object is currently closed. Check /Schedule.'
      );
      return;
    }
    sounds.playClick();
    setSelectedTool(toolType);
    recordRecentTool(toolType);
    if (hasControllerFocus()) {
      clearControllerFocus();
    }
  };

  const toggleCategory = (catId: string) => {
    sounds.playClick();
    setCollapsedCategories((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  };

  // Package Map into Add-on modal state
  const [showPackageAddonModal, setShowPackageAddonModal] = useState(false);
  const [packageAddonTitle, setPackageAddonTitle] = useState('');
  const [packageAddonDesc, setPackageAddonDesc] = useState('');
  const [isPackagingMapAddon, setIsPackagingMapAddon] = useState(false);
  const [packageMapError, setPackageMapError] = useState<string | null>(null);
  const [packagedMapAddonResult, setPackagedMapAddonResult] = useState<PublishedAddon | null>(null);

  useEffect(() => {
    const handleAddonUpdate = () => {
      setAddonElements(getAllActiveAddonElements());
      setAddonGroups(getAllActiveAddonGroups());
      setAddonThemes(getAllActiveAddonThemes());
    };
    const handlePluginUpdate = () => {
      setPluginItems(getAllActivePluginItems());
    };
    window.addEventListener('cag_addon_update', handleAddonUpdate);
    window.addEventListener('cag_plugin_update', handlePluginUpdate);
    return () => {
      window.removeEventListener('cag_addon_update', handleAddonUpdate);
      window.removeEventListener('cag_plugin_update', handlePluginUpdate);
    };
  }, []);

  const rawCombinedPalette: PaletteItem[] = [
    ...ELEMENT_PALETTE,
    ...addonElements.map((ae) => ({
      type: ae.id,
      label: ae.name,
      defaultW: ae.defaultW || 32,
      defaultH: ae.defaultH || 32,
      color: '#6366f1',
      desc: ae.desc || `${ae.behavior} custom element`,
      customImg: ae.imageDataUrl,
      behavior: ae.behavior,
    })),
    ...activeScheduledEvents.flatMap((ev) =>
      ev.props.map((prop) => ({
        type: prop.type,
        label: prop.name,
        defaultW: prop.defaultW,
        defaultH: prop.defaultH,
        color: ev.accentColor,
        desc: `${prop.desc} (${ev.name} Event)`,
        behavior: prop.behavior,
      }))
    ),
    ...(isAdvancedPluginsEnabled() || pluginItems.length > 0
      ? pluginItems.map(({ plugin, item }) => ({
          type: item.id,
          label: item.name,
          defaultW: item.defaultW || 40,
          defaultH: item.defaultH || 40,
          color: '#0ea5e9',
          desc: item.description || `${plugin.title} (${item.baseBehavior})`,
          customImg: item.imageDataUrl,
          behavior: item.baseBehavior,
          pluginId: plugin.id,
          pluginItemId: item.id,
          pluginBlocks: item.blocks,
          pluginCode: item.code,
          pluginUseCustomCode: item.useCustomCode,
          pluginBaseBehavior: item.baseBehavior,
        }))
      : []),
  ];

  // Deduplicate palette items by type so enabled add-ons/plugins never show duplicates
  const combinedPalette: PaletteItem[] = Array.from(
    new Map(rawCombinedPalette.map((item) => [item.type, item])).values()
  );

  // Circular resize handles state ('tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r')
  type ResizeHandle = 'tl' | 'tr' | 'bl' | 'br' | 't' | 'b' | 'l' | 'r';
  const [activeHandle, setActiveHandle] = useState<ResizeHandle | null>(null);
  const [hoveredHandle, setHoveredHandle] = useState<ResizeHandle | null>(null);
  const [draggingZoneId, setDraggingZoneId] = useState<string | null>(null);
  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
  const [canvasCursor, setCanvasCursor] = useState<string>('crosshair');
  const resizeStartRef = useRef<{
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    mouseStartX: number;
    mouseStartY: number;
  }>({ startX: 0, startY: 0, startW: 0, startH: 0, mouseStartX: 0, mouseStartY: 0 });

  // Name Required & Delete Map Modals
  const [showNameModal, setShowNameModal] = useState(false);
  const [nameModalInput, setNameModalInput] = useState('');
  const [nameModalError, setNameModalError] = useState('');
  const [pendingActionAfterName, setPendingActionAfterName] = useState<'verify' | 'save' | 'publish' | null>(null);
  const [showDeleteMapModal, setShowDeleteMapModal] = useState(false);

  // Cubio.ai Level Modification Modal state
  const [showGameAiEditModal, setShowGameAiEditModal] = useState(false);
  const [gameAiEditPrompt, setGameAiEditPrompt] = useState('');
  const [gameAiEditTheme, setGameAiEditTheme] = useState<ThemeType | 'Auto' | 'Custom'>('Auto');
  const [gameAiEditDifficulty, setGameAiEditDifficulty] = useState<DifficultyType | 'Auto'>('Auto');
  const [gameAiEditMode, setGameAiEditMode] = useState<MapGameMode | 'Auto'>('Auto');
  const [gameAiAllowCustomProps, setGameAiAllowCustomProps] = useState(false);
  const [isApplyingGameAi, setIsApplyingGameAi] = useState(false);
  const [gameAiEditError, setGameAiEditError] = useState<string | null>(null);
  const triggerThemeFlipRef = useRef<(nextThemeName: string, nextCustomTheme?: CustomTheme) => void>(() => {});

  const handleApplyGameAiEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isApplyingGameAi) return;
    const trimmed = gameAiEditPrompt.trim();
    if (!trimmed) {
      setGameAiEditError('Describe how Cubio.ai should change your level.');
      return;
    }
    sounds.playClick();
    setIsApplyingGameAi(true);
    setGameAiEditError(null);
    try {
      const enabledAddons = getInstalledAddons().filter((a) => isAddonEnabled(a.id));
      const res = await modifyMapWithGameAi({
        map: mapRef.current,
        prompt: trimmed,
        theme: gameAiEditTheme,
        difficulty: gameAiEditDifficulty,
        gameMode: gameAiEditMode,
        selectedAddons: enabledAddons,
        allowCustomProps: gameAiAllowCustomProps,
      });
      if (
        res.map.theme !== mapRef.current.theme ||
        res.map.customTheme?.name !== mapRef.current.customTheme?.name
      ) {
        triggerThemeFlipRef.current(res.map.theme || 'Grassland', res.map.customTheme);
      }
      pushUndoSnapshot();
      setMap(res.map);
      emitFullSync(res.map);
      setSelectedElemId(null);
      sounds.playVictory();
      setShowGameAiEditModal(false);
      setGameAiEditPrompt('');
      setPublishNotice('Cubio.ai updated your level.');
    } catch (err: any) {
      sounds.playSpikeDeath();
      setGameAiEditError(err?.message || 'Cubio.ai could not update the level.');
    } finally {
      setIsApplyingGameAi(false);
    }
  };

  // Publishing & modal states
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() => isOnlineNow());
  const [isQueuedForPublish, setIsQueuedForPublish] = useState<boolean>(() =>
    Boolean(initialMap?.id && isMapPendingPublish(initialMap.id))
  );
  const prevQueuedRef = useRef(isQueuedForPublish);

  useEffect(() => {
    const syncNet = () => setIsOnline(isOnlineNow());
    const syncQueue = () => {
      const queuedNow = Boolean(map.id && isMapPendingPublish(map.id));
      if (prevQueuedRef.current && !queuedNow && isOnlineNow() && map.id) {
        setPublishedId(map.id);
        setPublishNotice(`Internet connected! Published "${map.title}" to cloud (${map.id}).`);
      }
      prevQueuedRef.current = queuedNow;
      setIsQueuedForPublish(queuedNow);
    };
    syncQueue();
    window.addEventListener('online', syncNet);
    window.addEventListener('offline', syncNet);
    window.addEventListener('cag_publish_queue_updated', syncQueue);
    return () => {
      window.removeEventListener('online', syncNet);
      window.removeEventListener('offline', syncNet);
      window.removeEventListener('cag_publish_queue_updated', syncQueue);
    };
  }, [map.id, map.title]);

  // Collaborative Editing & Share Modal states
  const [collabSession, setCollabSession] = useState<MapCollabSession | null>(null);
  const [remoteCursors, setRemoteCursors] = useState<CollabCursor[]>([]);
  const [collabScope, setCollabScopeState] = useState<CollabScope>(() => getCollabScope());
  const [collabTransport, setCollabTransport] = useState<CollabTransportStatus>({
    mode: 'wifi-ws',
    p2pPeers: 0,
    connected: false,
  });
  const [showShareModal, setShowShareModal] = useState(false);
  const [shareStep, setShareStep] = useState<'private' | 'lookup'>('private');
  const [shareUsernameInput, setShareUsernameInput] = useState('');
  const [shareLookupLoading, setShareLookupLoading] = useState(false);
  const [shareLookupError, setShareLookupError] = useState<string | null>(null);
  const [shareFoundUser, setShareFoundUser] = useState<LookedUpShareUser | null>(null);
  const [isSharingWithUser, setIsSharingWithUser] = useState(false);
  const [shareSuccessMsg, setShareSuccessMsg] = useState<string | null>(null);
  const [copiedCollabLink, setCopiedCollabLink] = useState(false);
  const [isTogglingLinkShare, setIsTogglingLinkShare] = useState(false);

  // Collaborator locator, follow mode, hover info card & profile pop-up
  const [followingPeerId, setFollowingPeerId] = useState<string | null>(null);
  const [pingedPeerId, setPingedPeerId] = useState<string | null>(null);
  const [jumpNotice, setJumpNotice] = useState<string | null>(null);
  const [hoveredPeerId, setHoveredPeerId] = useState<string | null>(null);
  const [profileModalTarget, setProfileModalTarget] = useState<{ id?: string; name: string } | null>(null);
  const jumpCycleIdxRef = useRef<number>(0);
  const pingTimerRef = useRef<number | null>(null);
  const jumpNoticeTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);

  const localRevisionRef = useRef<number>(0);
  const localCloudUpdatedAtRef = useRef<number>(0);
  const lastRemoteAppliedSigRef = useRef<string | null>(null);
  const isApplyingRemoteRef = useRef<boolean>(false);
  const lastCursorSentAtRef = useRef<number>(0);
  const lastMouseWorldRef = useRef<{ x: number; y: number } | null>(null);
  const activeDragElemIdRef = useRef<string | null>(null);
  const lastDragOpSentAtRef = useRef<number>(0);
  const lastZoneOpSentAtRef = useRef<number>(0);
  const pendingUpsertElemsRef = useRef<Map<string, LevelElement>>(new Map());
  const elemIdSeqRef = useRef<number>(0);

  const createUniqueElemId = useCallback(() => {
    elemIdSeqRef.current += 1;
    const peerTag = getCollabPeerId().slice(-5);
    return `elem_${peerTag}_${Date.now().toString(36)}_${elemIdSeqRef.current.toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 5)}`;
  }, []);

  const isSharedActive = Boolean(
    collabSession?.isShared ||
      collabSession?.linkEditEnabled ||
      map.isSharedCollab ||
      map.linkEditEnabled ||
      (map.collaborators && map.collaborators.length > 1) ||
      (map.collaboratorIds && map.collaboratorIds.length > 1)
  );
  const isSharedActiveRef = useRef<boolean>(isSharedActive);
  isSharedActiveRef.current = isSharedActive;

  const getCursorKey = useCallback((c: CollabCursor) => c.peerId || c.id, []);

  const cancelHoverClose = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const scheduleHoverClose = useCallback(() => {
    cancelHoverClose();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setHoveredPeerId(null);
      hoverCloseTimerRef.current = null;
    }, 180);
  }, [cancelHoverClose]);

  const jumpToCollaboratorCursor = useCallback(() => {
    if (remoteCursors.length === 0) {
      sounds.playClick();
      setJumpNotice('Waiting for collaborator cursor');
      if (jumpNoticeTimerRef.current !== null) window.clearTimeout(jumpNoticeTimerRef.current);
      jumpNoticeTimerRef.current = window.setTimeout(() => {
        setJumpNotice(null);
        jumpNoticeTimerRef.current = null;
      }, 2000);
      return;
    }
    const idx = jumpCycleIdxRef.current % remoteCursors.length;
    jumpCycleIdxRef.current = idx + 1;
    const target = remoteCursors[idx];
    const targetKey = getCursorKey(target);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) {
      const z = zoomRef.current;
      const nextPan = {
        x: Math.round(rect.width / 2 - target.x * z),
        y: Math.round(rect.height / 2 - target.y * z),
      };
      panRef.current = nextPan;
      setPan(nextPan);
    }
    setJumpNotice(null);
    setPingedPeerId(targetKey);
    if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
    pingTimerRef.current = window.setTimeout(() => {
      setPingedPeerId(null);
      pingTimerRef.current = null;
    }, 1800);
    sounds.playClick();
  }, [remoteCursors, getCursorKey]);

  const toggleFollowPeer = useCallback(
    (cursor: CollabCursor) => {
      const key = getCursorKey(cursor);
      sounds.playClick();
      setFollowingPeerId((prev) => {
        const next = prev === key ? null : key;
        if (next) {
          const rect = canvasRef.current?.getBoundingClientRect();
          if (rect) {
            const z = zoomRef.current;
            const nextPan = {
              x: Math.round(rect.width / 2 - cursor.x * z),
              y: Math.round(rect.height / 2 - cursor.y * z),
            };
            panRef.current = nextPan;
            setPan(nextPan);
          }
        }
        return next;
      });
    },
    [getCursorKey]
  );

  useEffect(() => {
    return () => {
      if (pingTimerRef.current !== null) window.clearTimeout(pingTimerRef.current);
      if (jumpNoticeTimerRef.current !== null) window.clearTimeout(jumpNoticeTimerRef.current);
      if (hoverCloseTimerRef.current !== null) window.clearTimeout(hoverCloseTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!followingPeerId) return;
    const target = remoteCursors.find((c) => (c.peerId || c.id) === followingPeerId);
    if (!target) {
      setFollowingPeerId(null);
      return;
    }
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nextPan = {
      x: Math.round(rect.width / 2 - target.x * zoom),
      y: Math.round(rect.height / 2 - target.y * zoom),
    };
    panRef.current = nextPan;
    setPan(nextPan);
  }, [followingPeerId, remoteCursors, zoom]);

  // Undo / Redo History & Clipboard refs
  interface EditorSnapshot {
    elements: LevelElement[];
    theme: ThemeType;
    customTheme?: CustomTheme;
    themeZones?: ThemeZone[];
    gameMode?: MapGameMode;
    timeLimitSec?: number;
    disableBottomDeathLine?: boolean;
    title: string;
    description: string;
    difficulty: DifficultyType;
  }

  const undoStackRef = useRef<EditorSnapshot[]>([]);
  const redoStackRef = useRef<EditorSnapshot[]>([]);
  const dragStartSnapshotRef = useRef<EditorSnapshot | null>(null);
  const clipboardRef = useRef<LevelElement | null>(null);
  const pasteCountRef = useRef<number>(0);
  const [historyCounts, setHistoryCounts] = useState<{ undo: number; redo: number }>({
    undo: 0,
    redo: 0,
  });

  const captureSnapshot = useCallback((m: GameMap): EditorSnapshot => {
    return {
      elements: JSON.parse(JSON.stringify(m.elements || [])),
      theme: m.theme,
      customTheme: m.customTheme ? JSON.parse(JSON.stringify(m.customTheme)) : undefined,
      themeZones: m.themeZones ? JSON.parse(JSON.stringify(m.themeZones)) : undefined,
      gameMode: m.gameMode,
      timeLimitSec: m.timeLimitSec,
      disableBottomDeathLine: m.disableBottomDeathLine,
      title: m.title,
      description: m.description,
      difficulty: m.difficulty,
    };
  }, []);

  const syncHistoryCounts = useCallback(() => {
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  }, []);

  const pushUndoSnapshot = useCallback(
    (snapShot?: EditorSnapshot) => {
      const targetSnap = snapShot || captureSnapshot(mapRef.current);
      const top = undoStackRef.current[undoStackRef.current.length - 1];
      if (top && JSON.stringify(top) === JSON.stringify(targetSnap)) {
        return;
      }
      undoStackRef.current = [...undoStackRef.current.slice(-59), targetSnap];
      redoStackRef.current = [];
      syncHistoryCounts();
    },
    [captureSnapshot, syncHistoryCounts]
  );

  // Condensed Theme & Mode glass dropdown popovers
  const [openMenu, setOpenMenu] = useState<'theme' | 'mode' | null>(null);
  const [menuPos, setMenuPos] = useState<{ left: number; top?: number; bottom?: number }>({
    left: 12,
    top: 56,
  });
  const themeBtnRef = useRef<HTMLButtonElement | null>(null);
  const modeBtnRef = useRef<HTMLButtonElement | null>(null);
  const toolbarScrollRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  interface EditorContextMenuState {
    screenX: number;
    screenY: number;
    worldX: number;
    worldY: number;
    elementId: string | null;
  }
  const [contextMenu, setContextMenu] = useState<EditorContextMenuState | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const contextMenuOpenRef = useRef(false);
  contextMenuOpenRef.current = Boolean(contextMenu);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const mapRef = useRef<GameMap>(map);
  mapRef.current = map;
  const avatarRef = useRef<AvatarConfig>(avatar);
  avatarRef.current = avatar;

  const activeEditorThemePalette = useMemo(() => {
    const themeName = map.theme || 'Grassland';
    const activeCustom =
      map.customTheme &&
      (!(BUILTIN_THEME_NAMES as readonly string[]).includes(themeName) ||
        themeName === map.customTheme.name)
        ? map.customTheme
        : undefined;
    return resolveSingleThemePalette(themeName, activeCustom, addonThemes);
  }, [map.theme, map.customTheme, addonThemes]);

  // Left Sidebar Theme-Matched Search & Ctrl+F Find-in-Map
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState('');
  const [sidebarSearchMode, setSidebarSearchMode] = useState<'all' | 'add' | 'map'>('all');
  const [mapSearchMatchIndex, setMapSearchMatchIndex] = useState(0);
  const editorSearchInputRef = useRef<HTMLInputElement | null>(null);

  const trimmedSidebarSearch = sidebarSearchQuery.trim().toLowerCase();

  const paletteItemByType = useMemo(() => {
    const out = new Map<string, PaletteItem>();
    for (const item of combinedPalette) {
      out.set(item.type, item);
    }
    return out;
  }, [combinedPalette]);

  const matchedAddItems = useMemo(() => {
    if (!trimmedSidebarSearch || sidebarSearchMode === 'map') return [];
    const seen = new Set<string>();
    const results: Array<{
      type: ElementType;
      label: string;
      desc: string;
      customImg?: string;
      lockedExtId?: OfficialExtensionId;
      extTitle?: string;
    }> = [];

    for (const item of combinedPalette) {
      const reqExtId = getExtensionIdForElementType(item.type);
      const locked = Boolean(reqExtId && !downloadedExtMap[reqExtId]);
      const haystack = `${item.label} ${item.type} ${item.desc || ''}`.toLowerCase();
      if (haystack.includes(trimmedSidebarSearch)) {
        seen.add(item.type);
        results.push({
          type: item.type,
          label: item.label,
          desc: item.desc,
          customImg: item.customImg,
          lockedExtId: locked && reqExtId ? reqExtId : undefined,
        });
      }
    }

    for (const ext of OFFICIAL_EXTENSIONS) {
      const hasPack = Boolean(downloadedExtMap[ext.id]);
      for (const meta of ext.items) {
        if (seen.has(meta.type)) continue;
        const haystack = `${meta.label} ${meta.type} ${ext.title}`.toLowerCase();
        if (haystack.includes(trimmedSidebarSearch)) {
          seen.add(meta.type);
          results.push({
            type: meta.type,
            label: meta.label,
            desc: ext.title,
            lockedExtId: hasPack ? undefined : ext.id,
            extTitle: ext.title,
          });
        }
      }
    }
    return results.slice(0, 18);
  }, [trimmedSidebarSearch, sidebarSearchMode, combinedPalette, downloadedExtMap]);

  const matchedMapElements = useMemo(() => {
    if (!trimmedSidebarSearch || sidebarSearchMode === 'add') return [];
    return map.elements.filter((el) => {
      const preset = paletteItemByType.get(el.type);
      const fields = [
        preset?.label || '',
        el.type,
        el.customName || '',
        el.npcName || '',
        el.text || '',
        el.portalChannel || '',
        el.keyColor || '',
        el.switchColor || '',
        el.beatColor || '',
        el.behavior || '',
      ];
      return fields.some((f) => f.toLowerCase().includes(trimmedSidebarSearch));
    });
  }, [trimmedSidebarSearch, sidebarSearchMode, map.elements, paletteItemByType]);

  useEffect(() => {
    setMapSearchMatchIndex((prev) => {
      if (matchedMapElements.length === 0) return 0;
      return prev >= matchedMapElements.length ? 0 : prev;
    });
  }, [matchedMapElements.length]);

  const focusMapElementMatch = useCallback(
    (idx: number) => {
      if (matchedMapElements.length === 0) return;
      const wrapped =
        ((idx % matchedMapElements.length) + matchedMapElements.length) %
        matchedMapElements.length;
      const target = matchedMapElements[wrapped];
      if (!target) return;
      setMapSearchMatchIndex(wrapped);
      setSelectedElemId(target.id);
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        const z = zoomRef.current;
        const cx = target.x + target.width / 2;
        const cy = target.y + target.height / 2;
        const nextPan = {
          x: Math.round(rect.width / 2 - cx * z),
          y: Math.round(rect.height / 2 - cy * z),
        };
        panRef.current = nextPan;
        setPan(nextPan);
      }
      sounds.playClick();
    },
    [matchedMapElements]
  );

  const matchedMapElementsRef = useRef(matchedMapElements);
  matchedMapElementsRef.current = matchedMapElements;
  const mapSearchMatchIndexRef = useRef(mapSearchMatchIndex);
  mapSearchMatchIndexRef.current = mapSearchMatchIndex;
  const focusMapElementMatchRef = useRef(focusMapElementMatch);
  focusMapElementMatchRef.current = focusMapElementMatch;

  const [themeFlipOverlay, setThemeFlipOverlay] = useState<{
    id: number;
    cols: number;
    rows: number;
    dataUrl: string | null;
    fallbackBg: string;
    accentColor: string;
    flipping: boolean;
  } | null>(null);
  const themeFlipTimerRef = useRef<number | null>(null);
  const themeFlipRaf1Ref = useRef<number | null>(null);
  const themeFlipRaf2Ref = useRef<number | null>(null);

  const clearThemeFlipTimers = useCallback(() => {
    if (themeFlipTimerRef.current !== null) {
      window.clearTimeout(themeFlipTimerRef.current);
      themeFlipTimerRef.current = null;
    }
    if (themeFlipRaf1Ref.current !== null) {
      window.cancelAnimationFrame(themeFlipRaf1Ref.current);
      themeFlipRaf1Ref.current = null;
    }
    if (themeFlipRaf2Ref.current !== null) {
      window.cancelAnimationFrame(themeFlipRaf2Ref.current);
      themeFlipRaf2Ref.current = null;
    }
  }, []);

  useEffect(() => clearThemeFlipTimers, [clearThemeFlipTimers]);

  const triggerThemeFlipTransition = useCallback(
    (nextThemeName: string, nextCustomTheme?: CustomTheme) => {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const curTheme = mapRef.current.theme || 'Grassland';
      const curCustom = mapRef.current.customTheme;
      if (curTheme === nextThemeName && curCustom?.name === nextCustomTheme?.name) {
        return;
      }
      const canvas = canvasRef.current;
      if (!canvas || canvas.width <= 0 || canvas.height <= 0) return;

      clearThemeFlipTimers();

      let dataUrl: string | null = null;
      try {
        dataUrl = canvas.toDataURL('image/png');
      } catch {
        dataUrl = null;
      }

      const prevPal = resolveSingleThemePalette(curTheme, curCustom, addonThemes);
      const nextPal = resolveSingleThemePalette(
        nextThemeName as ThemeType,
        nextCustomTheme || curCustom,
        addonThemes
      );

      const cellTarget = Math.max(
        72,
        Math.min(116, Math.round(Math.min(canvas.width, canvas.height) / 5.5))
      );
      const cols = Math.max(6, Math.min(12, Math.round(canvas.width / cellTarget)));
      const rows = Math.max(4, Math.min(8, Math.round(canvas.height / cellTarget)));
      const flipId = Date.now() + Math.random();

      setThemeFlipOverlay({
        id: flipId,
        cols,
        rows,
        dataUrl,
        fallbackBg: `linear-gradient(180deg, ${prevPal.skyTop}, ${prevPal.skyBottom})`,
        accentColor: nextPal.accentColor || '#38bdf8',
        flipping: false,
      });

      themeFlipRaf1Ref.current = window.requestAnimationFrame(() => {
        themeFlipRaf2Ref.current = window.requestAnimationFrame(() => {
          setThemeFlipOverlay((prev) =>
            prev && prev.id === flipId ? { ...prev, flipping: true } : prev
          );
        });
      });

      const totalMs = (cols + rows - 2) * 28 + 440;
      themeFlipTimerRef.current = window.setTimeout(() => {
        setThemeFlipOverlay((prev) => (prev && prev.id === flipId ? null : prev));
        themeFlipTimerRef.current = null;
      }, totalMs);
    },
    [addonThemes, clearThemeFlipTimers]
  );

  triggerThemeFlipRef.current = triggerThemeFlipTransition;

  const selectedElement = map.elements.find((e) => e.id === selectedElemId);
  const selectedElemIdRef = useRef<string | null>(selectedElemId);
  selectedElemIdRef.current = selectedElemId;
  const selectedElemRef = useRef<LevelElement | undefined>(selectedElement);
  selectedElemRef.current = selectedElement;
  const selectedToolRef = useRef<ElementType>(selectedTool);
  selectedToolRef.current = selectedTool;

  // Cursor object-picking state for Trigger blocks & Logic Wiring targets
  const [cursorPickMode, setCursorPickMode] = useState<{
    triggerId: string;
    kind: 'event_block' | 'delete_object' | 'wire_target';
    outputIndex?: number;
  } | null>(null);
  const cursorPickModeRef = useRef(cursorPickMode);
  cursorPickModeRef.current = cursorPickMode;

  useEffect(() => {
    if (cursorPickMode && selectedElemId !== cursorPickMode.triggerId) {
      setCursorPickMode(null);
    }
  }, [selectedElemId, cursorPickMode]);

  // Gamepad / Controller map editing states
  type ControllerEdgeKey = 'r' | 'b' | 'l' | 't';
  const [controllerConnected, setControllerConnected] = useState(false);
  const consoleMode = useConsoleMode();
  const foldable = useFoldableState();
  const isFoldedLayout = foldable.isFolded && !consoleMode;
  const [foldedRightTab, setFoldedRightTab] = useState<'inspector' | 'settings'>('inspector');
  const [canvasViewportVersion, setCanvasViewportVersion] = useState(0);
  const [controllerEdge, setControllerEdge] = useState<ControllerEdgeKey | null>(null);
  const controllerEdgeRef = useRef<ControllerEdgeKey | null>(null);
  controllerEdgeRef.current = controllerEdge;

  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number }>({ x: 320, y: 380 });
  const cursorWorldRef = useRef<{ x: number; y: number }>({ x: 320, y: 380 });
  const panRef = useRef(pan);
  panRef.current = pan;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const gridSnapRef = useRef(gridSnap);
  gridSnapRef.current = gridSnap;
  const combinedPaletteRef = useRef(combinedPalette);
  combinedPaletteRef.current = combinedPalette;
  const elementsRef = useRef(map.elements);
  elementsRef.current = map.elements;
  const edgeScaleAccumRef = useRef(0);

  const isOverlayBlockingCanvas = Boolean(
    openMenu ||
      showAddonHub ||
      showPackageAddonModal ||
      showNameModal ||
      showDeleteMapModal ||
      showShareModal ||
      publishedId
  );
  const isOverlayBlockingCanvasRef = useRef(isOverlayBlockingCanvas);
  isOverlayBlockingCanvasRef.current = isOverlayBlockingCanvas;

  useEffect(() => {
    setControllerEdge(null);
    edgeScaleAccumRef.current = 0;
  }, [selectedElemId]);

  useEffect(() => {
    const toolLabel =
      combinedPalette.find((p) => p.type === selectedTool)?.label || String(selectedTool);
    setConsoleEditorStatus({
      hasSelected: Boolean(selectedElemId),
      edge: controllerEdge,
      toolLabel,
      inUiMode: hasControllerFocus() || isOverlayBlockingCanvas,
    });
  }, [selectedElemId, controllerEdge, selectedTool, combinedPalette, isOverlayBlockingCanvas]);

  const prepareMapWithCollaborators = useCallback(
    (source: GameMap): GameMap => {
      const myName = (avatar.name || 'Creator').trim();
      const baseAuthorId =
        source.authorId && source.authorId !== 'unknown' && source.authorId !== 'imported'
          ? source.authorId
          : myCreatorId;
      const baseAuthorName = (source.authorName || myName || 'Creator').trim();
      const shared =
        Boolean(source.isSharedCollab) ||
        Boolean(source.linkEditEnabled) ||
        Boolean(collabSession?.isShared) ||
        Boolean(collabSession?.linkEditEnabled) ||
        (source.collaborators && source.collaborators.length > 1) ||
        baseAuthorId !== myCreatorId;

      const requiredExtensionIds = getMapRequiredExtensionIds(source);
      if (!shared) {
        return {
          ...source,
          authorId: baseAuthorId,
          authorName: baseAuthorName,
          requiredExtensionIds,
        };
      }

      const existingCollabs: MapCollaborator[] = Array.isArray(source.collaborators)
        ? [...source.collaborators]
        : collabSession?.collaborators?.length
        ? [...collabSession.collaborators]
        : [{ id: baseAuthorId, name: baseAuthorName }];

      if (
        !existingCollabs.some(
          (c) =>
            c.id === baseAuthorId ||
            c.name.trim().toLowerCase() === baseAuthorName.toLowerCase()
        )
      ) {
        existingCollabs.unshift({ id: baseAuthorId, name: baseAuthorName });
      }

      if (
        myName &&
        !existingCollabs.some(
          (c) =>
            c.id === myCreatorId || c.name.trim().toLowerCase() === myName.toLowerCase()
        )
      ) {
        existingCollabs.push({ id: myCreatorId, name: myName, avatar });
      }

      const collabIds = Array.from(
        new Set(
          [
            ...(source.collaboratorIds || []),
            ...(collabSession?.collaboratorIds || []),
            ...existingCollabs.map((c) => c.id),
            baseAuthorId,
            myCreatorId,
          ].filter(Boolean)
        )
      );

      return {
        ...source,
        authorId: baseAuthorId,
        authorName: baseAuthorName,
        collaborators: existingCollabs,
        collaboratorIds: collabIds,
        isSharedCollab: true,
        ...(source.linkEditEnabled || collabSession?.linkEditEnabled ? { linkEditEnabled: true } : {}),
        requiredExtensionIds,
      };
    },
    [avatar, collabSession, myCreatorId]
  );

  // Sync authorName with avatar name ONLY when this user is the sole local creator
  useEffect(() => {
    const isSoleCreator =
      (!map.authorId || map.authorId === myCreatorId) &&
      !isSharedActive &&
      !(map.collaborators && map.collaborators.length > 1);
    if (isSoleCreator && avatar.name && map.authorName !== avatar.name) {
      setMap((prev) => ({ ...prev, authorName: avatar.name }));
    }
  }, [avatar.name, map.authorName, map.authorId, isSharedActive, map.collaborators, myCreatorId]);

  const emitCollabOp = useCallback(
    (op: CollabOp) => {
      if (!isSharedActiveRef.current || !mapRef.current.id || isApplyingRemoteRef.current) return;
      sendCollabOp(mapRef.current.id, myCreatorId, avatarRef.current.name || 'Creator', op);
    },
    [myCreatorId]
  );

  const emitUpsertElements = useCallback(
    (elements: LevelElement[]) => {
      if (elements.length === 0) return;
      emitCollabOp({
        kind: 'upsert_elements',
        elements,
        opId: createCollabOpId(),
        ts: Date.now(),
      });
    },
    [emitCollabOp]
  );

  const emitDeleteElements = useCallback(
    (elementIds: string[]) => {
      if (elementIds.length === 0) return;
      emitCollabOp({
        kind: 'delete_elements',
        elementIds,
        opId: createCollabOpId(),
        ts: Date.now(),
      });
    },
    [emitCollabOp]
  );

  const emitMetaPatch = useCallback(
    (patch: CollabMetaPatch) => {
      emitCollabOp({
        kind: 'update_meta',
        patch,
        opId: createCollabOpId(),
        ts: Date.now(),
      });
    },
    [emitCollabOp]
  );

  const emitFullSync = useCallback(
    (nextMap: GameMap) => {
      emitCollabOp({
        kind: 'sync_full',
        map: {
          title: nextMap.title,
          description: nextMap.description,
          difficulty: nextMap.difficulty,
          theme: nextMap.theme,
          gameMode: nextMap.gameMode,
          timeLimitSec: nextMap.timeLimitSec,
          disableBottomDeathLine: Boolean(nextMap.disableBottomDeathLine),
          customTheme: nextMap.customTheme,
          themeZones: nextMap.themeZones,
          verified: Boolean(nextMap.verified),
          elements: nextMap.elements,
        },
        opId: createCollabOpId(),
        ts: Date.now(),
      });
    },
    [emitCollabOp]
  );

  // Auto-save map to device and automatically sync shared collaborative drafts to Cloud Firestore (skipping echoes of remote edits)
  useEffect(() => {
    if (!map.id) return;
    const currentSig = computeMapContentSignature(map);
    if (currentSig === initialContentSignatureRef.current) return;
    const isRemoteEcho = lastRemoteAppliedSigRef.current === currentSig;
    const prepared = prepareMapWithCollaborators(map);
    const localTimer = setTimeout(() => {
      saveLocalMap(prepared);
    }, 400);

    let cloudTimer: number | null = null;
    if (isSharedActive && !isRemoteEcho) {
      cloudTimer = window.setTimeout(() => {
        saveCollabDraftToCloud(prepared, {
          revision: localRevisionRef.current || 1,
          updatedById: myCreatorId,
          updatedByName: avatarRef.current.name || 'Creator',
          updatedByPeerId: getCollabPeerId(),
        }).catch(() => {});
      }, 1100);
    }

    return () => {
      clearTimeout(localTimer);
      if (cloudTimer !== null) window.clearTimeout(cloudTimer);
    };
  }, [map, isSharedActive, myCreatorId, prepareMapWithCollaborators, computeMapContentSignature]);

  // Flush shared collaborative draft to cloud on unmount / tab close
  useEffect(() => {
    const flushCloudDraft = () => {
      const curr = mapRef.current;
      if (!curr?.id) return;
      const currentSig = computeMapContentSignature(curr);
      if (currentSig === initialContentSignatureRef.current) return;
      if (lastRemoteAppliedSigRef.current === currentSig) return;
      const shared = Boolean(
        curr.isSharedCollab ||
          curr.linkEditEnabled ||
          (curr.collaborators && curr.collaborators.length > 1) ||
          (curr.collaboratorIds && curr.collaboratorIds.length > 1)
      );
      if (shared) {
        saveCollabDraftToCloud(prepareMapWithCollaborators(curr), {
          revision: localRevisionRef.current || 1,
          updatedById: myCreatorId,
          updatedByName: avatarRef.current.name || 'Creator',
          updatedByPeerId: getCollabPeerId(),
        }).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', flushCloudDraft);
    return () => {
      window.removeEventListener('beforeunload', flushCloudDraft);
      flushCloudDraft();
    };
  }, [myCreatorId, prepareMapWithCollaborators, computeMapContentSignature]);

  // Connect real-time Wi-Fi WebSocket + Online WebRTC P2P + Cloud Firestore collaborative editing session
  useEffect(() => {
    if (!map.id || !isSharedActive) {
      leaveCollabSession();
      setRemoteCursors([]);
      return;
    }

    let unmounted = false;
    const initialPrepared = prepareMapWithCollaborators(mapRef.current);

    joinCollabSession(
      {
        mapId: map.id,
        creatorId: myCreatorId,
        name: avatarRef.current.name || 'Creator',
        avatar: avatarRef.current,
        scope: collabScope,
        initialMap: initialPrepared,
        getLatestMap: () => prepareMapWithCollaborators(mapRef.current),
      },
      {
        onSession: (session) => {
          if (unmounted) return;
          setCollabSession(session);
          if (session.scope === 'wifi' || session.scope === 'online') {
            setCollabScopeState(session.scope);
          }

          const isCloudSession = session.source === 'cloud';
          const cloudTs = typeof session.elementsUpdatedAtMs === 'number' ? session.elementsUpdatedAtMs : 0;
          const wsRev = typeof session.revision === 'number' && session.revision < 1_000_000_000 ? session.revision : 0;

          const shouldApplyState = isCloudSession
            ? cloudTs > localCloudUpdatedAtRef.current
            : wsRev > localRevisionRef.current;

          if (shouldApplyState) {
            if (isCloudSession) {
              localCloudUpdatedAtRef.current = cloudTs;
            } else {
              localRevisionRef.current = wsRev;
            }
            const activeDragId = activeDragElemIdRef.current;
            isApplyingRemoteRef.current = true;
            setMap((prev) => {
              let mergedElements = prev.elements;
              if (Array.isArray(session.elements) && (session.elements.length > 0 || isCloudSession)) {
                const draggedLocal = activeDragId
                  ? prev.elements.find((e) => e.id === activeDragId)
                  : undefined;
                mergedElements = session.elements.map((re) =>
                  draggedLocal && re.id === draggedLocal.id ? draggedLocal : re
                );
                if (draggedLocal && !mergedElements.some((e) => e.id === draggedLocal.id)) {
                  mergedElements = [...mergedElements, draggedLocal];
                }
              }
              const nextMap: GameMap = {
                ...prev,
                title: session.title || prev.title,
                description: session.description ?? prev.description,
                difficulty: session.difficulty || prev.difficulty,
                theme: session.theme || prev.theme,
                gameMode: session.gameMode || prev.gameMode,
                ...(session.timeLimitSec ? { timeLimitSec: session.timeLimitSec } : {}),
                disableBottomDeathLine: Boolean(session.disableBottomDeathLine),
                customTheme: session.customTheme,
                themeZones: session.themeZones,
                verified: typeof session.verified === 'boolean' ? session.verified : prev.verified,
                elements: mergedElements,
                collaborators:
                  session.collaborators.length > 0 ? session.collaborators : prev.collaborators,
                collaboratorIds:
                  session.collaboratorIds.length > 0
                    ? session.collaboratorIds
                    : prev.collaboratorIds,
                isSharedCollab: true,
                ...(typeof session.linkEditEnabled === 'boolean'
                  ? { linkEditEnabled: session.linkEditEnabled }
                  : {}),
              };
              lastRemoteAppliedSigRef.current = computeMapContentSignature(nextMap);
              return nextMap;
            });
            isApplyingRemoteRef.current = false;
          } else if (
            session.collaborators.length > 0 &&
            (session.collaborators.length !== (mapRef.current.collaborators?.length || 0) ||
              (typeof session.linkEditEnabled === 'boolean' &&
                session.linkEditEnabled !== Boolean(mapRef.current.linkEditEnabled)))
          ) {
            setMap((prev) => ({
              ...prev,
              collaborators: session.collaborators,
              collaboratorIds: session.collaboratorIds,
              isSharedCollab: true,
              ...(typeof session.linkEditEnabled === 'boolean'
                ? { linkEditEnabled: session.linkEditEnabled }
                : {}),
            }));
          }
        },
        onRemoteOp: (op, _fromPeerId, revision) => {
          if (unmounted) return;
          if (
            typeof revision === 'number' &&
            revision < 1_000_000_000 &&
            revision > localRevisionRef.current
          ) {
            localRevisionRef.current = revision;
          }
          const activeDragId = activeDragElemIdRef.current;
          isApplyingRemoteRef.current = true;

          if (op.kind === 'upsert_elements') {
            const incomingById = new Map<string, LevelElement>();
            let incomingSpawn: LevelElement | null = null;
            for (const el of op.elements) {
              if (!el?.id) continue;
              if (activeDragId && el.id === activeDragId) continue;
              incomingById.set(el.id, el);
              if (el.type === 'spawn') incomingSpawn = el;
            }
            if (incomingById.size > 0) {
              setMap((prev) => {
                const seen = new Set<string>();
                const nextElements: LevelElement[] = [];
                for (const existing of prev.elements) {
                  if (incomingSpawn && existing.type === 'spawn' && existing.id !== incomingSpawn.id) {
                    continue;
                  }
                  const updated = incomingById.get(existing.id);
                  if (updated) {
                    nextElements.push(updated);
                    seen.add(existing.id);
                  } else {
                    nextElements.push(existing);
                  }
                }
                for (const el of incomingById.values()) {
                  if (!seen.has(el.id)) {
                    nextElements.push(el);
                  }
                }
                const nextMap: GameMap = {
                  ...prev,
                  verified: false,
                  elements: nextElements,
                };
                lastRemoteAppliedSigRef.current = computeMapContentSignature(nextMap);
                return nextMap;
              });
            }
          } else if (op.kind === 'delete_elements') {
            const delSet = new Set(op.elementIds || []);
            if (activeDragId) delSet.delete(activeDragId);
            if (delSet.size > 0) {
              setMap((prev) => {
                const nextMap: GameMap = {
                  ...prev,
                  verified: false,
                  elements: prev.elements.filter((el) => !delSet.has(el.id)),
                };
                lastRemoteAppliedSigRef.current = computeMapContentSignature(nextMap);
                return nextMap;
              });
              if (selectedElemIdRef.current && delSet.has(selectedElemIdRef.current)) {
                setSelectedElemId(null);
              }
            }
          } else if (op.kind === 'update_meta') {
            setMap((prev) => {
              const nextMap: GameMap = {
                ...prev,
                ...op.patch,
              };
              lastRemoteAppliedSigRef.current = computeMapContentSignature(nextMap);
              return nextMap;
            });
          } else if (op.kind === 'sync_full') {
            setMap((prev) => {
              const nextMap: GameMap = {
                ...prev,
                ...op.map,
                elements: Array.isArray(op.map.elements) ? op.map.elements : prev.elements,
              };
              lastRemoteAppliedSigRef.current = computeMapContentSignature(nextMap);
              return nextMap;
            });
          }

          isApplyingRemoteRef.current = false;
        },
        onCursors: (cursors) => {
          if (!unmounted) {
            setRemoteCursors(cursors);
          }
        },
        onTransport: (status) => {
          if (!unmounted) {
            setCollabTransport(status);
          }
        },
      }
    );

    return () => {
      unmounted = true;
      leaveCollabSession();
    };
  }, [map.id, isSharedActive, myCreatorId, computeMapContentSignature]);

  // Snap helper
  const snap = useCallback((val: number) => {
    if (!gridSnap) return Math.round(val);
    return Math.round(val / gridSize) * gridSize;
  }, [gridSnap]);

  // Add Element
  const addElementAt = (type: ElementType, worldX: number, worldY: number): string => {
    if (type === 'starcoin') {
      const existingStarCount = mapRef.current.elements.filter((e) => e.type === 'starcoin').length;
      if (existingStarCount >= 3) {
        sounds.playSpikeDeath();
        setPublishNotice('Maps can only have 3 Star Coins max (3/3 already placed).');
        return '';
      }
    }
    const preset = combinedPalette.find((p) => p.type === type) || {
      type,
      label: 'Custom Element',
      defaultW: 32,
      defaultH: 32,
      color: '#6366f1',
      desc: '',
    };

    // Only one spawn allowed
    if (type === 'spawn') {
      const existingSpawn = mapRef.current.elements.find((e) => e.type === 'spawn');
      if (existingSpawn) {
        const movedSpawn: LevelElement = {
          ...existingSpawn,
          x: snap(worldX),
          y: snap(worldY),
        };
        setMap((prev) => ({
          ...prev,
          verified: false,
          elements: prev.elements.map((e) =>
            e.type === 'spawn' ? movedSpawn : e
          ),
        }));
        emitUpsertElements([movedSpawn]);
        setSelectedElemId(existingSpawn.id);
        return existingSpawn.id;
      }
    }

    // Only one boss allowed per map — reposition existing boss instead of adding a second
    if (type === 'boss') {
      const existingBoss = mapRef.current.elements.find((e) => e.type === 'boss');
      if (existingBoss) {
        const movedBoss: LevelElement = {
          ...existingBoss,
          x: snap(worldX - existingBoss.width / 2),
          y: snap(worldY - existingBoss.height / 2),
        };
        setMap((prev) => ({
          ...prev,
          verified: false,
          elements: prev.elements.map((e) => (e.type === 'boss' ? movedBoss : e)),
        }));
        emitUpsertElements([movedBoss]);
        setSelectedElemId(existingBoss.id);
        setActiveTab('properties');
        return existingBoss.id;
      }
    }

    const newId = createUniqueElemId();
    const isTextOrArrow = type === 'text' || type === 'arrow';
    const isProp =
      isTextOrArrow ||
      isAdaptivePropType(type) ||
      type === 'pillar' ||
      type === 'particleemitter';
    const newElement: LevelElement = {
      id: newId,
      type,
      x: snap(worldX - preset.defaultW / 2),
      y: snap(worldY - preset.defaultH / 2),
      width: preset.defaultW,
      height: preset.defaultH,
      spikeDir: type === 'spike' ? 'up' : undefined,
      customImg: preset.customImg,
      customName: preset.label,
      behavior: isProp ? 'decor' : preset.behavior,
      pluginId: preset.pluginId,
      pluginItemId: preset.pluginItemId,
      pluginBlocks: preset.pluginBlocks,
      pluginCode: preset.pluginCode,
      pluginUseCustomCode: preset.pluginUseCustomCode,
      pluginBaseBehavior: preset.pluginBaseBehavior,
      text: type === 'text' ? propText : undefined,
      color:
        type === 'slime'
          ? '#22c55e'
          : type === 'lava'
          ? '#f97316'
          : type === 'water'
          ? '#0ea5e9'
          : isTextOrArrow
          ? propColor
          : undefined,
      scaleMode: type === 'scaleblock' ? 'grow' : undefined,
      invisDurationSec: type === 'invisibilitytoken' ? 8 : undefined,
      beatColor: type === 'beatblock' ? 'red' : undefined,
      windDir: type === 'windfan' ? 'up' : undefined,
      windRange: type === 'windfan' ? 180 : undefined,
      windStrength: type === 'windfan' ? 100 : undefined,
      switchColor: type === 'switchblock' || type === 'bridgeblock' ? 'red' : undefined,
      bridgeDefaultOpen: type === 'bridgeblock' ? true : undefined,
      wireTargetIds:
        type === 'pressureplate' ||
        type === 'lever' ||
        type === 'logictimer' ||
        type === 'logicgate'
          ? []
          : undefined,
      wireColor:
        type === 'pressureplate'
          ? 'amber'
          : type === 'lever'
          ? 'cyan'
          : type === 'logictimer'
          ? 'violet'
          : type === 'logicgate'
          ? 'emerald'
          : undefined,
      showWiresInPlay:
        type === 'pressureplate' ||
        type === 'lever' ||
        type === 'logictimer' ||
        type === 'logicgate'
          ? true
          : undefined,
      plateLatch: type === 'pressureplate' ? false : undefined,
      leverDefaultOn: type === 'lever' ? false : undefined,
      timerMode: type === 'logictimer' ? 'countdown' : undefined,
      timerDurationSec: type === 'logictimer' ? 4 : undefined,
      gateOp: type === 'logicgate' ? 'AND' : undefined,
      triggerShape: type === 'trigger' ? 'diamond' : undefined,
      triggerEvent: type === 'trigger' ? 'on_touch_trigger' : undefined,
      triggerOnce: type === 'trigger' ? true : undefined,
      triggerOutputs:
        type === 'trigger'
          ? [{ id: 'out_1', action: 'say', text: 'Watch out!' }]
          : undefined,
      spawnEnemyType: type === 'spawner' ? 'chaser' : undefined,
      spawnerMode: type === 'spawner' ? 'forever' : undefined,
      spawnerIntervalSec: type === 'spawner' ? 3 : undefined,
      spawnerMaxCount: type === 'spawner' ? 5 : undefined,
      spawnerDurationSec: type === 'spawner' ? 20 : undefined,
      chestCoins: type === 'chest' ? 15 : undefined,
      bossHp: type === 'boss' ? 120 : undefined,
      fogIntensity: type === 'fogzone' ? 0.88 : undefined,
      fogLightRadius: type === 'fogzone' ? 185 : undefined,
      fogColor: type === 'fogzone' ? '#020617' : undefined,
      crateRespawn: type === 'crate' ? true : undefined,
      crateColor: type === 'crate' ? '#b45309' : undefined,
      rotation: isTextOrArrow ? propRotation : 0,
      fontSize: type === 'text' ? 22 : undefined,
      fireIntervalMs: type === 'turret' ? 1800 : type === 'boss' ? 2200 : undefined,
      portalChannel: type === 'portal' ? 'A' : undefined,
      flipDirection: type === 'gravityflip' ? 'toggle' : undefined,
      keyColor: type === 'key' || type === 'lockeddoor' ? 'gold' : undefined,
      boostDir: type === 'boostpad' || type === 'conveyor' || type === 'dashring' ? 'right' : undefined,
      moving: type === 'movingplatform' ? true : undefined,
      moveAxis: type === 'movingplatform' || type === 'sawblade' ? 'horizontal' : undefined,
      moveRange: type === 'movingplatform' || type === 'sawblade' ? 120 : undefined,
      moveSpeed: type === 'movingplatform' ? 2 : type === 'sawblade' ? 2.4 : undefined,
      fallDelayMs:
        type === 'fallingplatform' ? 250 : type === 'crumble' ? 450 : undefined,
      respawnDelayMs:
        type === 'fallingplatform' || type === 'crumble'
          ? 3000
          : type === 'gravitypipe'
          ? 3500
          : undefined,
      pipeEnemyLimit: type === 'gravitypipe' ? 3 : undefined,
      pipeCollapseMs: type === 'gravitypipe' ? 1300 : undefined,
      trapDelayMs: type === 'trapdoor' ? 220 : undefined,
      trapRecloseMs: type === 'trapdoor' ? 2000 : undefined,
      blackHoleRadius: type === 'blackhole' ? 160 : undefined,
      blackHoleStrength: type === 'blackhole' ? 420 : undefined,
      dragonHatchSec: type === 'dragonegg' ? 4 : undefined,
      dragonBreath: type === 'dragonegg' ? 'random' : undefined,
      emitterKind: type === 'particleemitter' ? 'sparks' : undefined,
      emitterDir: type === 'particleemitter' ? 'up' : undefined,
      emitterRate: type === 'particleemitter' ? 14 : undefined,
      emitterColor: type === 'particleemitter' ? '#38bdf8' : undefined,
      emitterHiddenInPlay: type === 'particleemitter' ? true : undefined,
      doorMode: type === 'door' ? 'toggle' : undefined,
      doorChannel: type === 'door' ? 'A' : undefined,
      doorOpen: type === 'door' ? false : undefined,
      doorColor: type === 'door' ? '#b45309' : undefined,
      npcName: type === 'cubio_npc' ? 'Cubio Guide' : undefined,
      npcPrompt: type === 'cubio_npc' ? '' : undefined,
      npcAutoMode: type === 'cubio_npc' ? true : undefined,
      npcVoiceEnabled: type === 'cubio_npc' ? true : undefined,
      npcColor: type === 'cubio_npc' ? '#38bdf8' : undefined,
      vehicleSpeed:
        type === 'car_sportscar'
          ? 5.2
          : type === 'car_train'
          ? 11
          : type === 'car_truck'
          ? 2.1
          : type === 'car_bus'
          ? 2.4
          : type === 'npc_car'
          ? 3.2
          : undefined,
      vehicleDir:
        type === 'npc_car' ||
        type === 'car_truck' ||
        type === 'car_sportscar' ||
        type === 'car_bus' ||
        type === 'car_train'
          ? 'right'
          : undefined,
      vehicleColor:
        type === 'npc_car'
          ? '#38bdf8'
          : type === 'car_truck'
          ? '#f59e0b'
          : type === 'car_sportscar'
          ? '#ef4444'
          : type === 'car_bus'
          ? '#eab308'
          : type === 'car_train'
          ? '#dc2626'
          : undefined,
      vehicleHazard:
        type === 'car_train'
          ? true
          : type === 'npc_car' ||
            type === 'car_truck' ||
            type === 'car_sportscar' ||
            type === 'car_bus'
          ? false
          : undefined,
      trainIntervalMs: type === 'car_train' ? 4200 : undefined,
      trainCars: type === 'car_train' ? 2 : undefined,
      morphEnemyType: type === 'exp_enemy_morph' ? 'chaser' : undefined,
      morphDurationSec: type === 'exp_enemy_morph' ? 12 : undefined,
      powerupDurationSec:
        type === 'exp_magnet'
          ? 14
          : type === 'exp_slowmo'
          ? 10
          : type === 'exp_phase'
          ? 6
          : undefined,
    };

    const existingSpawn = mapRef.current.elements.find((e) => e.type === 'spawn');
    if (existingSpawn && type !== 'spawn' && isSpawnTrappingElement(existingSpawn, newElement)) {
      sounds.playSpikeDeath();
      setPublishNotice('Cannot place a hazard or enemy directly on top of the Spawn Point!');
      return '';
    }

    pushUndoSnapshot();
    sounds.playPlace();

    setMap((prev) => ({
      ...prev,
      verified: false, // Invalidate verification when map changes
      elements: [...prev.elements, newElement],
    }));
    emitUpsertElements([newElement]);
    recordRecentTool(type);
    setSelectedElemId(newId);
    setActiveTab('properties');
    return newId;
  };

  // Delete Element
  const deleteSelected = () => {
    const targetId = selectedElemIdRef.current || selectedElemId;
    if (!targetId) return;
    pushUndoSnapshot();
    sounds.playErase();
    setMap((prev) => ({
      ...prev,
      verified: false,
      elements: prev.elements.filter((e) => e.id !== targetId),
    }));
    emitDeleteElements([targetId]);
    setSelectedElemId(null);
  };

  // Duplicate Element
  const duplicateSelected = () => {
    const target = selectedElemRef.current || selectedElement;
    if (!target || target.type === 'spawn' || target.type === 'boss') return;
    if (target.type === 'starcoin') {
      const starCount = mapRef.current.elements.filter((e) => e.type === 'starcoin').length;
      if (starCount >= 3) {
        sounds.playSpikeDeath();
        setPublishNotice('Maps can only have 3 Star Coins max.');
        return;
      }
    }
    pushUndoSnapshot();
    sounds.playPlace();
    const dupId = createUniqueElemId();
    const dup: LevelElement = {
      ...JSON.parse(JSON.stringify(target)),
      id: dupId,
      x: target.x + 32,
      y: target.y + 32,
    };
    setMap((prev) => ({
      ...prev,
      verified: false,
      elements: [...prev.elements, dup],
    }));
    emitUpsertElements([dup]);
    setSelectedElemId(dupId);
  };

  // Clipboard & Undo/Redo Keyboard Actions
  const copySelected = () => {
    const target = selectedElemRef.current || selectedElement;
    if (!target) return;
    clipboardRef.current = JSON.parse(JSON.stringify(target));
    pasteCountRef.current = 0;
    sounds.playClick();
  };

  const cutSelected = () => {
    const target = selectedElemRef.current || selectedElement;
    if (!target) return;
    clipboardRef.current = JSON.parse(JSON.stringify(target));
    pasteCountRef.current = 0;
    if (target.type !== 'spawn') {
      deleteSelected();
    } else {
      sounds.playClick();
    }
  };

  const pasteClipboard = () => {
    const clip = clipboardRef.current;
    if (!clip) return;
    if (clip.type === 'starcoin') {
      const starCount = mapRef.current.elements.filter((e) => e.type === 'starcoin').length;
      if (starCount >= 3) {
        sounds.playSpikeDeath();
        setPublishNotice('Maps can only have 3 Star Coins max.');
        return;
      }
    }
    pushUndoSnapshot();
    sounds.playPlace();
    pasteCountRef.current += 1;
    const offset = pasteCountRef.current * 24;

    if (clip.type === 'spawn') {
      const existingSpawn = mapRef.current.elements.find((e) => e.type === 'spawn');
      if (existingSpawn) {
        const targetX = lastMouseWorldRef.current
          ? snap(lastMouseWorldRef.current.x - existingSpawn.width / 2)
          : snap(existingSpawn.x + 24);
        const targetY = lastMouseWorldRef.current
          ? snap(lastMouseWorldRef.current.y - existingSpawn.height / 2)
          : snap(existingSpawn.y + 24);
        const movedSpawn: LevelElement = { ...existingSpawn, x: targetX, y: targetY };
        setMap((prev) => ({
          ...prev,
          verified: false,
          elements: prev.elements.map((e) =>
            e.type === 'spawn' ? movedSpawn : e
          ),
        }));
        emitUpsertElements([movedSpawn]);
        setSelectedElemId(existingSpawn.id);
        return;
      }
    }

    if (clip.type === 'boss') {
      const existingBoss = mapRef.current.elements.find((e) => e.type === 'boss');
      if (existingBoss) {
        const targetX = lastMouseWorldRef.current
          ? snap(lastMouseWorldRef.current.x - existingBoss.width / 2)
          : snap(existingBoss.x + 24);
        const targetY = lastMouseWorldRef.current
          ? snap(lastMouseWorldRef.current.y - existingBoss.height / 2)
          : snap(existingBoss.y + 24);
        const movedBoss: LevelElement = { ...existingBoss, x: targetX, y: targetY };
        setMap((prev) => ({
          ...prev,
          verified: false,
          elements: prev.elements.map((e) =>
            e.type === 'boss' ? movedBoss : e
          ),
        }));
        emitUpsertElements([movedBoss]);
        setSelectedElemId(existingBoss.id);
        return;
      }
    }

    const newId = createUniqueElemId();
    const baseX = lastMouseWorldRef.current && pasteCountRef.current === 1
      ? snap(lastMouseWorldRef.current.x - clip.width / 2)
      : snap(clip.x + offset);
    const baseY = lastMouseWorldRef.current && pasteCountRef.current === 1
      ? snap(lastMouseWorldRef.current.y - clip.height / 2)
      : snap(clip.y + offset);

    const pasted: LevelElement = {
      ...JSON.parse(JSON.stringify(clip)),
      id: newId,
      x: baseX,
      y: baseY,
    };

    setMap((prev) => ({
      ...prev,
      verified: false,
      elements: [...prev.elements, pasted],
    }));
    emitUpsertElements([pasted]);
    setSelectedElemId(newId);
    setActiveTab('properties');
  };

  const undoAction = () => {
    if (undoStackRef.current.length === 0) return;
    const currentSnap = captureSnapshot(mapRef.current);
    const prevSnap = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-59), currentSnap];
    syncHistoryCounts();
    sounds.playClick();
    const clonedSnap: EditorSnapshot = JSON.parse(JSON.stringify(prevSnap));
    const nextMap: GameMap = {
      ...mapRef.current,
      verified: false,
      ...clonedSnap,
    };
    setMap(nextMap);
    emitFullSync(nextMap);
    if (
      selectedElemIdRef.current &&
      !prevSnap.elements.some((e) => e.id === selectedElemIdRef.current)
    ) {
      setSelectedElemId(null);
    }
  };

  const redoAction = () => {
    if (redoStackRef.current.length === 0) return;
    const currentSnap = captureSnapshot(mapRef.current);
    const nextSnap = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-59), currentSnap];
    syncHistoryCounts();
    sounds.playClick();
    const clonedSnap: EditorSnapshot = JSON.parse(JSON.stringify(nextSnap));
    const nextMap: GameMap = {
      ...mapRef.current,
      verified: false,
      ...clonedSnap,
    };
    setMap(nextMap);
    emitFullSync(nextMap);
    if (
      selectedElemIdRef.current &&
      !nextSnap.elements.some((e) => e.id === selectedElemIdRef.current)
    ) {
      setSelectedElemId(null);
    }
  };

  const saveQuickAction = () => {
    const censorCheck = checkMapTitleCensor(mapRef.current.title);
    if (!censorCheck.allowed) {
      sounds.playSpikeDeath();
      setPublishNotice('Please rename your map! That map name is not allowed.');
      setActiveTab('settings');
      return;
    }
    const prepared = prepareMapWithCollaborators(mapRef.current);
    saveLocalMap(prepared);
    if (isSharedActiveRef.current && prepared.id) {
      emitFullSync(prepared);
    }
    sounds.playCoin();
    setPublishNotice('Map saved to device!');
    window.setTimeout(() => {
      setPublishNotice((cur) => (cur === 'Map saved to device!' ? null : cur));
    }, 2000);
  };

  // Update selected element property
  const updateSelected = (partial: Partial<LevelElement>) => {
    const targetId = selectedElemIdRef.current || selectedElemId;
    if (!targetId) return;
    const curTarget = mapRef.current.elements.find((e) => e.id === targetId);
    setMap((prev) => ({
      ...prev,
      verified: false,
      elements: prev.elements.map((e) => (e.id === targetId ? { ...e, ...partial } : e)),
    }));
    if (curTarget) {
      emitUpsertElements([{ ...curTarget, ...partial }]);
    }
  };

  // Rotate spike direction
  const rotateSpike = () => {
    if (!selectedElement || selectedElement.type !== 'spike') return;
    pushUndoSnapshot();
    sounds.playClick();
    const dirs: SpikeDirection[] = ['up', 'right', 'down', 'left'];
    const curIdx = dirs.indexOf(selectedElement.spikeDir || 'up');
    const nextDir = dirs[(curIdx + 1) % dirs.length];

    // Swap width and height if changing between vertical and horizontal
    const isCurVertical = selectedElement.spikeDir === 'up' || selectedElement.spikeDir === 'down';
    const isNextVertical = nextDir === 'up' || nextDir === 'down';
    let w = selectedElement.width;
    let h = selectedElement.height;
    if (isCurVertical !== isNextVertical) {
      w = selectedElement.height;
      h = selectedElement.width;
    }

    updateSelected({ spikeDir: nextDir, width: w, height: h });
  };

  // Context menu helpers: Bring to Front, Send to Back, Reset Size, Paste at world pos, Move Spawn
  const bringElementToFront = (targetId?: string) => {
    const id = targetId || selectedElemIdRef.current || selectedElemId;
    if (!id) return;
    const idx = mapRef.current.elements.findIndex((e) => e.id === id);
    if (idx === -1 || idx === mapRef.current.elements.length - 1) return;
    pushUndoSnapshot();
    sounds.playClick();
    const target = mapRef.current.elements[idx];
    const reordered = [
      ...mapRef.current.elements.slice(0, idx),
      ...mapRef.current.elements.slice(idx + 1),
      target,
    ];
    const nextMap: GameMap = { ...mapRef.current, verified: false, elements: reordered };
    setMap(nextMap);
    emitFullSync(nextMap);
  };

  const sendElementToBack = (targetId?: string) => {
    const id = targetId || selectedElemIdRef.current || selectedElemId;
    if (!id) return;
    const idx = mapRef.current.elements.findIndex((e) => e.id === id);
    if (idx <= 0) return;
    pushUndoSnapshot();
    sounds.playClick();
    const target = mapRef.current.elements[idx];
    const reordered = [
      target,
      ...mapRef.current.elements.slice(0, idx),
      ...mapRef.current.elements.slice(idx + 1),
    ];
    const nextMap: GameMap = { ...mapRef.current, verified: false, elements: reordered };
    setMap(nextMap);
    emitFullSync(nextMap);
  };

  const resetElementSize = (targetId?: string) => {
    const id = targetId || selectedElemIdRef.current || selectedElemId;
    if (!id) return;
    const target = mapRef.current.elements.find((e) => e.id === id);
    if (!target || target.type === 'spawn') return;
    const preset = combinedPaletteRef.current.find((p) => p.type === target.type);
    if (!preset) return;
    if (target.width === preset.defaultW && target.height === preset.defaultH) return;
    pushUndoSnapshot();
    sounds.playClick();
    const updated: LevelElement = {
      ...target,
      width: preset.defaultW,
      height: preset.defaultH,
    };
    setMap((prev) => ({
      ...prev,
      verified: false,
      elements: prev.elements.map((e) => (e.id === id ? updated : e)),
    }));
    emitUpsertElements([updated]);
  };

  const pasteClipboardAt = (worldX: number, worldY: number) => {
    const clip = clipboardRef.current;
    if (!clip) return;
    lastMouseWorldRef.current = { x: worldX, y: worldY };
    pasteCountRef.current = 0;
    pasteClipboard();
  };

  const moveSpawnTo = (worldX: number, worldY: number) => {
    const existingSpawn = mapRef.current.elements.find((e) => e.type === 'spawn');
    if (existingSpawn) {
      pushUndoSnapshot();
      sounds.playPlace();
      const movedSpawn: LevelElement = {
        ...existingSpawn,
        x: snap(worldX - existingSpawn.width / 2),
        y: snap(worldY - existingSpawn.height / 2),
      };
      setMap((prev) => ({
        ...prev,
        verified: false,
        elements: prev.elements.map((e) => (e.type === 'spawn' ? movedSpawn : e)),
      }));
      emitUpsertElements([movedSpawn]);
      setSelectedElemId(existingSpawn.id);
    } else {
      addElementAt('spawn', worldX, worldY);
    }
  };

  // Circular resize handles definition
  const getResizeHandles = (elem: LevelElement) => {
    const x = elem.x;
    const y = elem.y;
    const w = elem.width;
    const h = elem.height;
    return [
      { key: 'tl' as const, x, y, cursor: 'nwse-resize' },
      { key: 't' as const, x: x + w / 2, y, cursor: 'ns-resize' },
      { key: 'tr' as const, x: x + w, y, cursor: 'nesw-resize' },
      { key: 'r' as const, x: x + w, y: y + h / 2, cursor: 'ew-resize' },
      { key: 'br' as const, x: x + w, y: y + h, cursor: 'nwse-resize' },
      { key: 'b' as const, x: x + w / 2, y: y + h, cursor: 'ns-resize' },
      { key: 'bl' as const, x, y: y + h, cursor: 'nesw-resize' },
      { key: 'l' as const, x, y: y + h / 2, cursor: 'ew-resize' },
    ];
  };

  const getHandleAt = (worldX: number, worldY: number, elem: LevelElement, currentZoom: number) => {
    if (elem.type === 'spawn') return null;
    const handles = getResizeHandles(elem);
    // Large, generous hit threshold so circles are easy to drag and expand
    const threshold = Math.max(16, 20 / currentZoom);
    for (const h of handles) {
      const dist = Math.hypot(worldX - h.x, worldY - h.y);
      if (dist <= threshold) {
        return h;
      }
    }
    return null;
  };

  // Hit-test Multi-Theme Divider Line & Yellow Handle
  const getThemeZoneAt = useCallback(
    (worldX: number, worldY: number): ThemeZone | null => {
      const zones = map.themeZones || [];
      if (zones.length === 0) return null;
      const canvasH = canvasRef.current?.height || 600;
      const handleWorldY = (-pan.y + canvasH * 0.5) / zoom;
      const handleRadiusWorld = Math.max(24, 28 / zoom);
      const lineHalfHit = Math.max(10, 12 / zoom);

      for (const z of zones) {
        const distToYellowHandle = Math.hypot(worldX - z.x, worldY - handleWorldY);
        if (distToYellowHandle <= handleRadiusWorld) {
          return z;
        }
        if (Math.abs(worldX - z.x) <= lineHalfHit) {
          return z;
        }
      }
      return null;
    },
    [map.themeZones, pan.y, zoom]
  );

  // Canvas Mouse / Touch Handlers for Editing & Selection
  const screenToWorld = useCallback((screenX: number, screenY: number) => {
    return {
      x: (screenX - pan.x) / zoom,
      y: (screenY - pan.y) / zoom,
    };
  }, [pan, zoom]);

  const handlePointerDown = (clientX: number, clientY: number, isRightOrMiddleClick: boolean) => {
    if (contextMenuOpenRef.current) {
      setContextMenu(null);
      if (!isRightOrMiddleClick) {
        return null;
      }
    }

    // Middle click or drag for Panning
    if (isRightOrMiddleClick) {
      setFollowingPeerId(null);
      setIsPanning(true);
      panStartRef.current = { x: clientX - pan.x, y: clientY - pan.y };
      return;
    }

    const world = screenToWorld(clientX, clientY);
    lastMouseWorldRef.current = world;

    // -1. Cursor object-picking mode for Trigger target block or delete target
    const activePick = cursorPickModeRef.current;
    if (activePick) {
      let pickedElem: LevelElement | null = null;
      for (let i = mapRef.current.elements.length - 1; i >= 0; i--) {
        const el = mapRef.current.elements[i];
        if (
          el.id !== activePick.triggerId &&
          world.x >= el.x &&
          world.x <= el.x + el.width &&
          world.y >= el.y &&
          world.y <= el.y + el.height
        ) {
          pickedElem = el;
          break;
        }
      }
      if (!pickedElem) {
        for (let i = mapRef.current.elements.length - 1; i >= 0; i--) {
          const el = mapRef.current.elements[i];
          if (
            world.x >= el.x &&
            world.x <= el.x + el.width &&
            world.y >= el.y &&
            world.y <= el.y + el.height
          ) {
            pickedElem = el;
            break;
          }
        }
      }
      if (pickedElem) {
        const triggerElem = mapRef.current.elements.find((e) => e.id === activePick.triggerId);
        if (triggerElem) {
          pushUndoSnapshot();
          sounds.playClick();
          let updatedTrigger: LevelElement;
          if (activePick.kind === 'wire_target') {
            if (pickedElem.id === triggerElem.id || !isLogicTargetElement(pickedElem)) {
              return null;
            }
            const curTargets = Array.isArray(triggerElem.wireTargetIds)
              ? [...triggerElem.wireTargetIds]
              : [];
            const nextTargets = curTargets.includes(pickedElem.id)
              ? curTargets.filter((id) => id !== pickedElem.id)
              : [...curTargets, pickedElem.id];
            updatedTrigger = {
              ...triggerElem,
              wireTargetIds: nextTargets,
            };
          } else if (activePick.kind === 'event_block') {
            updatedTrigger = {
              ...triggerElem,
              triggerTargetBlockId: pickedElem.id,
            };
          } else {
            const existingOuts = [...(triggerElem.triggerOutputs || [])];
            const idx = activePick.outputIndex ?? 0;
            if (existingOuts[idx]) {
              existingOuts[idx] = {
                ...existingOuts[idx],
                targetElementId: pickedElem.id,
              };
            }
            updatedTrigger = {
              ...triggerElem,
              triggerOutputs: existingOuts,
            };
          }
          setMap((prev) => ({
            ...prev,
            verified: false,
            elements: prev.elements.map((e) =>
              e.id === updatedTrigger.id ? updatedTrigger : e
            ),
          }));
          emitUpsertElements([updatedTrigger]);
        }
        setSelectedElemId(activePick.triggerId);
        setActiveTab('properties');
        setCursorPickMode(null);
      }
      return null;
    }

    // 0. Check if user grabbed a Multi-Theme yellow handle / divider line
    const hitZone = getThemeZoneAt(world.x, world.y);
    if (hitZone) {
      sounds.playClick();
      dragStartSnapshotRef.current = captureSnapshot(mapRef.current);
      setDraggingZoneId(hitZone.id);
      setCanvasCursor('ew-resize');
      return;
    }

    // 1. Check if user clicked directly on one of the CIRCLE HANDLES of the selected element!
    if (selectedElement) {
      const hitHandle = getHandleAt(world.x, world.y, selectedElement, zoom);
      if (hitHandle) {
        sounds.playClick();
        dragStartSnapshotRef.current = captureSnapshot(mapRef.current);
        activeDragElemIdRef.current = selectedElement.id;
        setActiveHandle(hitHandle.key);
        setCanvasCursor(hitHandle.cursor);
        resizeStartRef.current = {
          startX: selectedElement.x,
          startY: selectedElement.y,
          startW: selectedElement.width,
          startH: selectedElement.height,
          mouseStartX: world.x,
          mouseStartY: world.y,
        };
        return;
      }
    }

    // 2. Check if clicked an existing element (search non-fogzone elements top-to-bottom first)
    let clickedId: string | null = null;
    for (let i = map.elements.length - 1; i >= 0; i--) {
      const el = map.elements[i];
      if (el.type === 'fogzone') continue;
      if (
        world.x >= el.x &&
        world.x <= el.x + el.width &&
        world.y >= el.y &&
        world.y <= el.y + el.height
      ) {
        clickedId = el.id;
        break;
      }
    }
    // Check fogzone only on its perimeter or top-left handle pill (or when fogzone tool is active),
    // so creators can freely click/place blocks inside a fog zone.
    if (!clickedId) {
      const edgePad = Math.max(16, 20 / zoom);
      for (let i = map.elements.length - 1; i >= 0; i--) {
        const el = map.elements[i];
        if (el.type !== 'fogzone') continue;
        if (
          world.x >= el.x &&
          world.x <= el.x + el.width &&
          world.y >= el.y &&
          world.y <= el.y + el.height
        ) {
          const nearBorder =
            world.x <= el.x + edgePad ||
            world.x >= el.x + el.width - edgePad ||
            world.y <= el.y + edgePad ||
            world.y >= el.y + el.height - edgePad;
          const inGrabPill =
            world.x >= el.x + 4 &&
            world.x <= el.x + 190 &&
            world.y >= el.y + 4 &&
            world.y <= el.y + 34;
          if (nearBorder || inGrabPill || selectedTool === 'fogzone') {
            clickedId = el.id;
            break;
          }
        }
      }
    }

    if (clickedId) {
      sounds.playClick();
      dragStartSnapshotRef.current = captureSnapshot(mapRef.current);
      activeDragElemIdRef.current = clickedId;
      setSelectedElemId(clickedId);
      setIsDraggingElem(true);
      setCanvasCursor('move');
      const el = map.elements.find((e) => e.id === clickedId)!;
      dragOffsetRef.current = { x: world.x - el.x, y: world.y - el.y };
      setActiveTab('properties');
      return null;
    } else {
      // Clicked on empty canvas space -> Place currently selected tool element!
      return addElementAt(selectedTool, world.x, world.y);
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    handlePointerDown(clientX, clientY, e.button === 1 || e.altKey);
  };

  const handleCanvasContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const world = screenToWorld(clientX, clientY);
    lastMouseWorldRef.current = world;
    setOpenMenu(null);

    if (cursorPickModeRef.current) {
      setCursorPickMode(null);
    }

    // Hit-test non-fogzone elements top-to-bottom first, then fogzones
    let hitId: string | null = null;
    for (let i = mapRef.current.elements.length - 1; i >= 0; i--) {
      const el = mapRef.current.elements[i];
      if (el.type === 'fogzone') continue;
      if (
        world.x >= el.x &&
        world.x <= el.x + el.width &&
        world.y >= el.y &&
        world.y <= el.y + el.height
      ) {
        hitId = el.id;
        break;
      }
    }
    if (!hitId) {
      for (let i = mapRef.current.elements.length - 1; i >= 0; i--) {
        const el = mapRef.current.elements[i];
        if (el.type !== 'fogzone') continue;
        if (
          world.x >= el.x &&
          world.x <= el.x + el.width &&
          world.y >= el.y &&
          world.y <= el.y + el.height
        ) {
          hitId = el.id;
          break;
        }
      }
    }

    if (hitId) {
      setSelectedElemId(hitId);
    }

    sounds.playClick();
    setContextMenu({
      screenX: e.clientX,
      screenY: e.clientY,
      worldX: world.x,
      worldY: world.y,
      elementId: hitId,
    });
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    const worldHover = screenToWorld(clientX, clientY);
    lastMouseWorldRef.current = worldHover;
    if (isSharedActiveRef.current && mapRef.current.id) {
      const now = Date.now();
      if (now - lastCursorSentAtRef.current >= 25) {
        lastCursorSentAtRef.current = now;
        sendCollabCursor(
          mapRef.current.id,
          avatarRef.current,
          worldHover.x,
          worldHover.y,
          selectedToolRef.current,
          { creatorId: myCreatorId, mode: 'editing' }
        );
      }
    }

    if (isPanning) {
      setPan({
        x: clientX - panStartRef.current.x,
        y: clientY - panStartRef.current.y,
      });
      return;
    }

    const world = worldHover;

    // 0. Actively dragging a Multi-Theme yellow divider handle!
    if (draggingZoneId) {
      const newZoneX = snap(world.x);
      const nextZones = (mapRef.current.themeZones || []).map((z) =>
        z.id === draggingZoneId ? { ...z, x: newZoneX } : z
      );
      setMap((prev) => ({
        ...prev,
        verified: false,
        themeZones: (prev.themeZones || []).map((z) =>
          z.id === draggingZoneId ? { ...z, x: newZoneX } : z
        ),
      }));
      const now = Date.now();
      if (now - lastZoneOpSentAtRef.current >= 40) {
        lastZoneOpSentAtRef.current = now;
        emitMetaPatch({ themeZones: nextZones, verified: false });
      }
      return;
    }

    // 1. Actively dragging a CIRCLE RESIZE HANDLE to expand/shrink element!
    if (activeHandle && selectedElement) {
      const rawDx = world.x - resizeStartRef.current.mouseStartX;
      const rawDy = world.y - resizeStartRef.current.mouseStartY;
      const dx = snap(rawDx);
      const dy = snap(rawDy);

      let newX = resizeStartRef.current.startX;
      let newY = resizeStartRef.current.startY;
      let newW = resizeStartRef.current.startW;
      let newH = resizeStartRef.current.startH;
      const minSize = 16;

      if (activeHandle === 'r' || activeHandle === 'tr' || activeHandle === 'br') {
        newW = Math.max(minSize, resizeStartRef.current.startW + dx);
      }
      if (activeHandle === 'l' || activeHandle === 'tl' || activeHandle === 'bl') {
        const attemptedW = resizeStartRef.current.startW - dx;
        newW = Math.max(minSize, attemptedW);
        newX = resizeStartRef.current.startX + (resizeStartRef.current.startW - newW);
      }
      if (activeHandle === 'b' || activeHandle === 'bl' || activeHandle === 'br') {
        newH = Math.max(minSize, resizeStartRef.current.startH + dy);
      }
      if (activeHandle === 't' || activeHandle === 'tl' || activeHandle === 'tr') {
        const attemptedH = resizeStartRef.current.startH - dy;
        newH = Math.max(minSize, attemptedH);
        newY = resizeStartRef.current.startY + (resizeStartRef.current.startH - newH);
      }

      const updatedElem: LevelElement = {
        ...selectedElement,
        x: newX,
        y: newY,
        width: newW,
        height: newH,
      };
      setMap((prev) => ({
        ...prev,
        verified: false,
        elements: prev.elements.map((el) =>
          el.id === selectedElemId ? updatedElem : el
        ),
      }));
      pendingUpsertElemsRef.current.set(updatedElem.id, updatedElem);
      const now = Date.now();
      if (now - lastDragOpSentAtRef.current >= 32) {
        lastDragOpSentAtRef.current = now;
        emitUpsertElements([updatedElem]);
        pendingUpsertElemsRef.current.delete(updatedElem.id);
      }
      return;
    }

    // 2. Dragging whole element to move it
    if (isDraggingElem && selectedElemId) {
      const newX = snap(world.x - dragOffsetRef.current.x);
      const newY = snap(world.y - dragOffsetRef.current.y);
      const curTarget = mapRef.current.elements.find((el) => el.id === selectedElemId);

      setMap((prev) => ({
        ...prev,
        verified: false,
        elements: prev.elements.map((el) =>
          el.id === selectedElemId ? { ...el, x: newX, y: newY } : el
        ),
      }));
      if (curTarget) {
        const updatedElem: LevelElement = { ...curTarget, x: newX, y: newY };
        pendingUpsertElemsRef.current.set(updatedElem.id, updatedElem);
        const now = Date.now();
        if (now - lastDragOpSentAtRef.current >= 32) {
          lastDragOpSentAtRef.current = now;
          emitUpsertElements([updatedElem]);
          pendingUpsertElemsRef.current.delete(updatedElem.id);
        }
      }
      return;
    }

    // 3. Hover detection for theme zone handle, dynamic circle handles, and cursor update
    const hoverZone = getThemeZoneAt(world.x, world.y);
    if (hoverZone) {
      setHoveredZoneId(hoverZone.id);
      setHoveredHandle(null);
      setCanvasCursor('ew-resize');
      return;
    } else if (hoveredZoneId) {
      setHoveredZoneId(null);
    }

    if (selectedElement) {
      const hitHandle = getHandleAt(world.x, world.y, selectedElement, zoom);
      if (hitHandle) {
        setHoveredHandle(hitHandle.key);
        setCanvasCursor(hitHandle.cursor);
        return;
      } else {
        setHoveredHandle(null);
      }

      // Check if hovering over element body
      if (
        world.x >= selectedElement.x &&
        world.x <= selectedElement.x + selectedElement.width &&
        world.y >= selectedElement.y &&
        world.y <= selectedElement.y + selectedElement.height
      ) {
        setCanvasCursor('move');
        return;
      }
    }

    // Check if hovering over another unselected element
    let hoveringElement = false;
    for (const el of map.elements) {
      if (
        world.x >= el.x &&
        world.x <= el.x + el.width &&
        world.y >= el.y &&
        world.y <= el.y + el.height
      ) {
        hoveringElement = true;
        break;
      }
    }

    setCanvasCursor(hoveringElement ? 'pointer' : 'crosshair');
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    handlePointerMove(clientX, clientY);
  };

  const handlePointerUp = () => {
    if (pendingUpsertElemsRef.current.size > 0) {
      emitUpsertElements(Array.from(pendingUpsertElemsRef.current.values()));
      pendingUpsertElemsRef.current.clear();
    }
    if (draggingZoneId && mapRef.current.themeZones) {
      emitMetaPatch({ themeZones: mapRef.current.themeZones, verified: false });
    }
    activeDragElemIdRef.current = null;

    if ((isDraggingElem || activeHandle || draggingZoneId) && dragStartSnapshotRef.current) {
      const startSnap = dragStartSnapshotRef.current;
      const curSnap = captureSnapshot(mapRef.current);
      if (JSON.stringify(startSnap) !== JSON.stringify(curSnap)) {
        pushUndoSnapshot(startSnap);
      }
      dragStartSnapshotRef.current = null;
    }
    setIsPanning(false);
    setIsDraggingElem(false);
    if (draggingZoneId) {
      sounds.playPlace();
      setDraggingZoneId(null);
    }
    if (activeHandle) {
      sounds.playPlace();
      setActiveHandle(null);
    }
  };

  const handleMouseUp = () => {
    handlePointerUp();
  };

  // Touch event handlers for mobile (1 finger edits/places, 2 fingers pan & pinch-zoom)
  const getTouchMidAndDist = (touches: React.TouchList | TouchList, rect: DOMRect) => {
    const t0 = touches[0];
    const t1 = touches[1];
    const x0 = t0.clientX - rect.left;
    const y0 = t0.clientY - rect.top;
    const x1 = t1.clientX - rect.left;
    const y1 = t1.clientY - rect.top;
    return {
      midX: (x0 + x1) / 2,
      midY: (y0 + y1) / 2,
      dist: Math.hypot(x1 - x0, y1 - y0),
    };
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    setTouchEditingEnabled(true);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    if (e.touches.length >= 2) {
      // 2-finger gesture: cancel any accidental 1-finger placement/drag and start panning
      const { midX, midY, dist } = getTouchMidAndDist(e.touches, rect);
      twoFingerPanRef.current = {
        active: true,
        lastMidX: midX,
        lastMidY: midY,
        lastDist: dist,
      };
      waitForAllFingersUpRef.current = true;
      activeDragElemIdRef.current = null;
      pendingUpsertElemsRef.current.clear();
      setIsPanning(false);
      setIsDraggingElem(false);
      setActiveHandle(null);
      setDraggingZoneId(null);

      // Undo accidental block placed by first finger split-second before second finger landed
      const recent = recentTouchPlaceRef.current;
      if (recent && Date.now() - recent.timestamp < 240) {
        const undoId = recent.elemId;
        recentTouchPlaceRef.current = null;
        setMap((prev) => ({
          ...prev,
          elements: prev.elements.filter((el) => el.id !== undoId),
        }));
        emitDeleteElements([undoId]);
        if (selectedElemIdRef.current === undoId) {
          setSelectedElemId(null);
        }
      }
      return;
    }

    if (e.touches.length === 1) {
      if (waitForAllFingersUpRef.current || twoFingerPanRef.current.active) return;
      const clientX = e.touches[0].clientX - rect.left;
      const clientY = e.touches[0].clientY - rect.top;
      const placedId = handlePointerDown(clientX, clientY, false);
      if (typeof placedId === 'string') {
        recentTouchPlaceRef.current = { elemId: placedId, timestamp: Date.now() };
      } else {
        recentTouchPlaceRef.current = null;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    if (e.touches.length >= 2) {
      const { midX, midY, dist } = getTouchMidAndDist(e.touches, rect);
      if (!twoFingerPanRef.current.active) {
        twoFingerPanRef.current = {
          active: true,
          lastMidX: midX,
          lastMidY: midY,
          lastDist: dist,
        };
        waitForAllFingersUpRef.current = true;
        return;
      }

      const dx = midX - twoFingerPanRef.current.lastMidX;
      const dy = midY - twoFingerPanRef.current.lastMidY;
      const prevDist = twoFingerPanRef.current.lastDist;
      const curZoom = zoomRef.current;
      const curPan = panRef.current;

      let nextZoom = curZoom;
      if (prevDist > 12 && dist > 12 && Math.abs(dist - prevDist) > 1.5) {
        nextZoom = Math.min(Math.max(curZoom * (dist / prevDist), 0.4), 2.5);
      }

      const worldAtPrevMidX = (twoFingerPanRef.current.lastMidX - curPan.x) / curZoom;
      const worldAtPrevMidY = (twoFingerPanRef.current.lastMidY - curPan.y) / curZoom;

      const nextPanX =
        nextZoom !== curZoom
          ? Math.round(midX - worldAtPrevMidX * nextZoom)
          : Math.round(curPan.x + dx);
      const nextPanY =
        nextZoom !== curZoom
          ? Math.round(midY - worldAtPrevMidY * nextZoom)
          : Math.round(curPan.y + dy);

      if (nextZoom !== curZoom) {
        setZoom(nextZoom);
      }
      setFollowingPeerId(null);
      setPan({ x: nextPanX, y: nextPanY });

      twoFingerPanRef.current.lastMidX = midX;
      twoFingerPanRef.current.lastMidY = midY;
      twoFingerPanRef.current.lastDist = dist;
      return;
    }

    if (e.touches.length === 1) {
      if (twoFingerPanRef.current.active || waitForAllFingersUpRef.current) return;
      const clientX = e.touches[0].clientX - rect.left;
      const clientY = e.touches[0].clientY - rect.top;
      handlePointerMove(clientX, clientY);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (e.touches.length >= 2 && rect) {
      const { midX, midY, dist } = getTouchMidAndDist(e.touches, rect);
      twoFingerPanRef.current = {
        active: true,
        lastMidX: midX,
        lastMidY: midY,
        lastDist: dist,
      };
      return;
    }

    if (e.touches.length === 1) {
      if (twoFingerPanRef.current.active) {
        twoFingerPanRef.current.active = false;
        waitForAllFingersUpRef.current = true;
      }
      return;
    }

    // All fingers lifted
    twoFingerPanRef.current.active = false;
    waitForAllFingersUpRef.current = false;
    recentTouchPlaceRef.current = null;
    handlePointerUp();
  };

  // Global pointer tracking when actively dragging a circle resize handle, element, pan, or theme zone divider
  useEffect(() => {
    if (!activeHandle && !isDraggingElem && !isPanning && !draggingZoneId) return;

    const onGlobalMouseMove = (e: MouseEvent) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      handlePointerMove(e.clientX - rect.left, e.clientY - rect.top);
    };

    const onGlobalTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 1 && !twoFingerPanRef.current.active && !waitForAllFingersUpRef.current) {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) return;
        handlePointerMove(e.touches[0].clientX - rect.left, e.touches[0].clientY - rect.top);
      }
    };

    const onGlobalPointerEnd = (e?: TouchEvent | MouseEvent) => {
      if (e && 'touches' in e && e.touches.length > 0) return;
      twoFingerPanRef.current.active = false;
      waitForAllFingersUpRef.current = false;
      handlePointerUp();
    };

    window.addEventListener('mousemove', onGlobalMouseMove);
    window.addEventListener('mouseup', onGlobalPointerEnd);
    window.addEventListener('touchmove', onGlobalTouchMove, { passive: false });
    window.addEventListener('touchend', onGlobalPointerEnd);

    return () => {
      window.removeEventListener('mousemove', onGlobalMouseMove);
      window.removeEventListener('mouseup', onGlobalPointerEnd);
      window.removeEventListener('touchmove', onGlobalTouchMove);
      window.removeEventListener('touchend', onGlobalPointerEnd);
    };
  }, [activeHandle, isDraggingElem, isPanning, draggingZoneId, handlePointerMove, handlePointerUp]);

  // Wheel to Zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (contextMenuOpenRef.current) setContextMenu(null);
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom((z) => Math.min(Math.max(z * zoomFactor, 0.4), 2.5));
  };

  // Continuous WASD, Arrow Keys, and Touchscreen Joystick Camera Panning in Editor
  const heldPanKeysRef = useRef<{ [key: string]: boolean }>({});

  useEffect(() => {
    let animId: number;
    let lastPanTime: number | null = null;

    const tickPan = (time: number) => {
      if (lastPanTime === null) lastPanTime = time;
      const dt60 = Math.min(Math.max(0, (time - lastPanTime) / (1000 / 60)), 3);
      lastPanTime = time;

      const keys = heldPanKeysRef.current;
      let dx = 0;
      let dy = 0;
      const speed = keys['Shift'] ? 22 : 12;

      // W / Up -> Move Camera Up (World moves down -> pan.y increases)
      if (keys['KeyW'] || keys['w'] || keys['W'] || keys['ArrowUp']) {
        dy += speed;
      }
      // S / Down -> Move Camera Down (World moves up -> pan.y decreases)
      if (keys['KeyS'] || keys['s'] || keys['S'] || keys['ArrowDown']) {
        dy -= speed;
      }
      // A / Left -> Move Camera Left (World moves right -> pan.x increases)
      if (keys['KeyA'] || keys['a'] || keys['A'] || keys['ArrowLeft']) {
        dx += speed;
      }
      // D / Right -> Move Camera Right (World moves left -> pan.x decreases)
      if ((keys['KeyD'] || keys['d'] || keys['D'] || keys['ArrowRight']) && !keys['Control'] && !keys['Meta']) {
        dx -= speed;
      }

      // Touchscreen Camera Joystick analog panning
      const joy = editorJoystickAxisRef.current;
      if (Math.abs(joy.x) > 0.12) {
        dx += -joy.x * 16;
      }
      if (Math.abs(joy.y) > 0.12) {
        dy += -joy.y * 16;
      }

      if ((dx !== 0 || dy !== 0) && dt60 > 0) {
        const scaledDx = dx * dt60;
        const scaledDy = dy * dt60;
        setFollowingPeerId(null);
        setPan((prev) => ({
          x: Math.round(prev.x + scaledDx),
          y: Math.round(prev.y + scaledDy),
        }));
      }

      animId = requestAnimationFrame(tickPan);
    };

    animId = requestAnimationFrame(tickPan);

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key;
      const lowerKey = key.toLowerCase();
      const isMod = e.ctrlKey || e.metaKey;

      // Ctrl+F / Cmd+F -> focus top-left theme-matched Find bar and highlight matches on canvas
      if (isMod && lowerKey === 'f') {
        e.preventDefault();
        setSidebarSearchMode('map');
        window.requestAnimationFrame(() => {
          editorSearchInputRef.current?.focus();
          editorSearchInputRef.current?.select();
        });
        if (matchedMapElementsRef.current.length > 0) {
          focusMapElementMatchRef.current(mapSearchMatchIndexRef.current);
        }
        return;
      }

      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl instanceof HTMLInputElement ||
        targetEl instanceof HTMLTextAreaElement ||
        targetEl instanceof HTMLSelectElement ||
        targetEl?.isContentEditable
      ) {
        return;
      }

      const code = e.code;

      if (e.shiftKey) heldPanKeysRef.current['Shift'] = true;
      if (e.ctrlKey) heldPanKeysRef.current['Control'] = true;
      if (e.metaKey) heldPanKeysRef.current['Meta'] = true;

      // Instant Practice Playtest (F5 or Ctrl+Enter / Cmd+Enter) & Verify (Shift+Enter)
      if (key === 'F5' && !e.repeat) {
        e.preventDefault();
        launchPracticeRef.current?.();
        return;
      }

      if (key === 'Enter' && e.shiftKey && !isMod && !e.repeat) {
        e.preventDefault();
        launchVerifyRef.current?.();
        return;
      }

      // Standard Keyboard Shortcuts (Undo, Redo, Copy, Cut, Paste, Duplicate, Save, Playtest)
      if (isMod) {
        if (key === 'Enter' && !e.repeat) {
          e.preventDefault();
          launchPracticeRef.current?.();
          return;
        }
        if (lowerKey === 'z' && !e.shiftKey) {
          e.preventDefault();
          undoRef.current();
          return;
        }
        if (lowerKey === 'y' || (lowerKey === 'z' && e.shiftKey)) {
          e.preventDefault();
          redoRef.current();
          return;
        }
        if (lowerKey === 'c') {
          e.preventDefault();
          copySelectedRef.current();
          return;
        }
        if (lowerKey === 'x') {
          e.preventDefault();
          cutSelectedRef.current();
          return;
        }
        if (lowerKey === 'v') {
          e.preventDefault();
          pasteClipboardRef.current();
          return;
        }
        if (lowerKey === 'd') {
          e.preventDefault();
          duplicateSelectedRef.current();
          return;
        }
        if (lowerKey === 's') {
          e.preventDefault();
          saveQuickRef.current();
          return;
        }
        // Ignore WASD panning when holding Ctrl/Cmd
        return;
      }

      // Escape -> close context menu, cancel cursor pick mode, or deselect element
      if (key === 'Escape') {
        if (contextMenuOpenRef.current) {
          setContextMenu(null);
          return;
        }
        if (cursorPickModeRef.current) {
          setCursorPickMode(null);
          return;
        }
        if (selectedElemIdRef.current) {
          setSelectedElemId(null);
        }
        return;
      }

      // Delete shortcut
      if (key === 'Delete' || key === 'Backspace') {
        e.preventDefault();
        deleteSelectedRef.current();
        return;
      }

      // Rotate Text & Arrow shortcut with Q and E (strictly for text and arrow ONLY)
      if (key === 'q' || key === 'Q' || code === 'KeyQ') {
        const curElem = selectedElemRef.current;
        if (curElem) {
          if (curElem.type === 'text' || curElem.type === 'arrow') {
            e.preventDefault();
            sounds.playClick();
            const curRot = curElem.rotation || 0;
            const nextRot = (curRot - 15 + 360) % 360;
            updateSelectedRef.current({ rotation: nextRot });
          }
          return;
        } else if (selectedToolRef.current === 'text' || selectedToolRef.current === 'arrow') {
          e.preventDefault();
          sounds.playClick();
          setPropRotation((prev) => (prev - 15 + 360) % 360);
          return;
        }
      }

      if (key === 'e' || key === 'E' || code === 'KeyE') {
        const curElem = selectedElemRef.current;
        if (curElem) {
          if (curElem.type === 'text' || curElem.type === 'arrow') {
            e.preventDefault();
            sounds.playClick();
            const curRot = curElem.rotation || 0;
            const nextRot = (curRot + 15) % 360;
            updateSelectedRef.current({ rotation: nextRot });
          }
          return;
        } else if (selectedToolRef.current === 'text' || selectedToolRef.current === 'arrow') {
          e.preventDefault();
          sounds.playClick();
          setPropRotation((prev) => (prev + 15) % 360);
          return;
        }
      }

      // WASD / Arrow keys camera panning
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        key === 'ArrowUp' ||
        key === 'ArrowDown' ||
        key === 'ArrowLeft' ||
        key === 'ArrowRight'
      ) {
        e.preventDefault();
        heldPanKeysRef.current[code] = true;
        heldPanKeysRef.current[key] = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const key = e.key;
      delete heldPanKeysRef.current[code];
      delete heldPanKeysRef.current[key];
      if (!e.shiftKey) delete heldPanKeysRef.current['Shift'];
      if (!e.ctrlKey) delete heldPanKeysRef.current['Control'];
      if (!e.metaKey) delete heldPanKeysRef.current['Meta'];
    };

    const onWindowBlur = () => {
      heldPanKeysRef.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, []);

  // Refs to keep keyboard & controller actions fresh inside listeners / 60fps Gamepad loop
  const addElementAtRef = useRef(addElementAt);
  addElementAtRef.current = addElementAt;
  const deleteSelectedRef = useRef(deleteSelected);
  deleteSelectedRef.current = deleteSelected;
  const duplicateSelectedRef = useRef(duplicateSelected);
  duplicateSelectedRef.current = duplicateSelected;
  const copySelectedRef = useRef(copySelected);
  copySelectedRef.current = copySelected;
  const cutSelectedRef = useRef(cutSelected);
  cutSelectedRef.current = cutSelected;
  const pasteClipboardRef = useRef(pasteClipboard);
  pasteClipboardRef.current = pasteClipboard;
  const undoRef = useRef(undoAction);
  undoRef.current = undoAction;
  const redoRef = useRef(redoAction);
  redoRef.current = redoAction;
  const saveQuickRef = useRef(saveQuickAction);
  saveQuickRef.current = saveQuickAction;
  const updateSelectedRef = useRef(updateSelected);
  updateSelectedRef.current = updateSelected;
  const launchPracticeRef = useRef<(() => void) | null>(null);
  const launchVerifyRef = useRef<(() => void) | null>(null);

  // Gamepad / Controller Map Maker loop:
  // - Canvas Mode (!hasControllerFocus && no open overlay):
  //   * Left Stick moves placement reticle (auto-pans near canvas edges)
  //   * A places active tool or selects hovered element
  //   * D-pad moves selected element (or enters UI navigation when nothing is selected)
  //   * LT / RT cycles edge handle (Right / Bottom / Left / Top) on selected element
  //   * Right Stick scales selected edge (or pans camera when no edge is active)
  //   * LB / RB cycles palette tool, X deletes, B clears edge/selection, Y toggles UI Mode
  useEffect(() => {
    registerEditorCanvasCheck(() => !isOverlayBlockingCanvasRef.current && !hasControllerFocus());

    const EDGE_ORDER: Array<'r' | 'b' | 'l' | 't'> = ['r', 'b', 'l', 't'];
    let rafId = 0;
    let lastTime = performance.now();
    let prevConnected = false;
    let prevA = false;
    let prevB = false;
    let prevX = false;
    let prevY = false;
    let prevLB = false;
    let prevRB = false;
    let prevLT = false;
    let prevRT = false;
    let activeDpadDir: 'up' | 'down' | 'left' | 'right' | null = null;
    let dpadHeldSince = 0;
    let dpadLastRepeat = 0;

    const nudgeSelectedElement = (dir: 'up' | 'down' | 'left' | 'right') => {
      const target = selectedElemRef.current;
      if (!target) return;
      const step = gridSnapRef.current ? gridSize : 4;
      const dx = dir === 'left' ? -step : dir === 'right' ? step : 0;
      const dy = dir === 'up' ? -step : dir === 'down' ? step : 0;
      const snapVal = (v: number) =>
        gridSnapRef.current ? Math.round(v / gridSize) * gridSize : Math.round(v);
      const curTarget = elementsRef.current.find((el) => el.id === target.id) || target;
      const movedElem: LevelElement = {
        ...curTarget,
        x: snapVal(curTarget.x + dx),
        y: snapVal(curTarget.y + dy),
      };

      setMap((prev) => ({
        ...prev,
        verified: false,
        elements: prev.elements.map((el) => (el.id === target.id ? movedElem : el)),
      }));
      emitUpsertElements([movedElem]);
    };

    const tickController = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const snapPad = readGamepadSnapshot();
      if (snapPad.connected !== prevConnected) {
        prevConnected = snapPad.connected;
        setControllerConnected(snapPad.connected);
        if (snapPad.connected && canvasRef.current) {
          // Initialize reticle comfortably near center of visible viewport
          const rect = canvasRef.current.getBoundingClientRect();
          const curZoom = zoomRef.current;
          const curPan = panRef.current;
          const initWorld = {
            x: Math.round((rect.width / 2 - curPan.x) / curZoom),
            y: Math.round((rect.height / 2 - curPan.y) / curZoom),
          };
          cursorWorldRef.current = initWorld;
          setCursorWorld(initWorld);
        }
      }

      if (!snapPad.connected || isOverlayBlockingCanvasRef.current || hasControllerFocus()) {
        prevA = snapPad.jumpA;
        prevB = snapPad.backB;
        prevX = snapPad.buttonX;
        prevY = snapPad.buttonY;
        prevLB = snapPad.lb;
        prevRB = snapPad.rb;
        prevLT = snapPad.lt;
        prevRT = snapPad.rt;
        activeDpadDir = null;
        edgeScaleAccumRef.current = 0;
        rafId = requestAnimationFrame(tickController);
        return;
      }

      // 1. Left Stick -> Move Controller Cursor Reticle (with automatic edge camera panning)
      if (Math.abs(snapPad.leftX) > 0 || Math.abs(snapPad.leftY) > 0) {
        const curZoom = zoomRef.current;
        const speed = 420 / curZoom;
        let nextX = cursorWorldRef.current.x + snapPad.leftX * speed * dt;
        let nextY = cursorWorldRef.current.y + snapPad.leftY * speed * dt;

        const canvasEl = canvasRef.current;
        if (canvasEl) {
          const margin = 56;
          const w = canvasEl.width || 800;
          const h = canvasEl.height || 600;
          let pX = panRef.current.x;
          let pY = panRef.current.y;
          const sx = nextX * curZoom + pX;
          const sy = nextY * curZoom + pY;
          let panChanged = false;

          if (sx < margin) {
            pX += margin - sx;
            panChanged = true;
          } else if (sx > w - margin) {
            pX -= sx - (w - margin);
            panChanged = true;
          }
          if (sy < margin) {
            pY += margin - sy;
            panChanged = true;
          } else if (sy > h - margin) {
            pY -= sy - (h - margin);
            panChanged = true;
          }
          if (panChanged) {
            const nextPan = { x: Math.round(pX), y: Math.round(pY) };
            panRef.current = nextPan;
            setPan(nextPan);
          }
        }

        const updatedCursor = { x: Math.round(nextX), y: Math.round(nextY) };
        cursorWorldRef.current = updatedCursor;
        setCursorWorld(updatedCursor);
      }

      // 2. LT / RT -> Select or cycle edge on currently selected element
      const selElem = selectedElemRef.current;
      if (selElem && selElem.type !== 'spawn') {
        if (snapPad.rt && !prevRT) {
          sounds.playClick();
          edgeScaleAccumRef.current = 0;
          setControllerEdge((cur) => {
            if (!cur) return 'r';
            return EDGE_ORDER[(EDGE_ORDER.indexOf(cur) + 1) % EDGE_ORDER.length];
          });
        } else if (snapPad.lt && !prevLT) {
          sounds.playClick();
          edgeScaleAccumRef.current = 0;
          setControllerEdge((cur) => {
            if (!cur) return 'l';
            return EDGE_ORDER[(EDGE_ORDER.indexOf(cur) + EDGE_ORDER.length - 1) % EDGE_ORDER.length];
          });
        }
      }

      // 3. Right Stick -> Scale active edge if edge is selected, otherwise pan camera
      const activeEdge = controllerEdgeRef.current;
      if (selElem && selElem.type !== 'spawn' && activeEdge) {
        const axisVal =
          activeEdge === 'l' || activeEdge === 'r' ? snapPad.rightX : snapPad.rightY;
        if (Math.abs(axisVal) > 0) {
          const SCALE_SPEED = 260;
          edgeScaleAccumRef.current += axisVal * SCALE_SPEED * dt;
          const step = gridSnapRef.current ? gridSize : 2;
          if (Math.abs(edgeScaleAccumRef.current) >= step) {
            const steps = Math.trunc(edgeScaleAccumRef.current / step);
            const deltaPx = steps * step;
            edgeScaleAccumRef.current -= deltaPx;
            const minSize = 16;

            const curTarget = elementsRef.current.find((el) => el.id === selElem.id) || selElem;
            let newX = curTarget.x;
            let newY = curTarget.y;
            let newW = curTarget.width;
            let newH = curTarget.height;
            if (activeEdge === 'r') {
              newW = Math.max(minSize, curTarget.width + deltaPx);
            } else if (activeEdge === 'l') {
              newW = Math.max(minSize, curTarget.width - deltaPx);
              newX = curTarget.x + (curTarget.width - newW);
            } else if (activeEdge === 'b') {
              newH = Math.max(minSize, curTarget.height + deltaPx);
            } else if (activeEdge === 't') {
              newH = Math.max(minSize, curTarget.height - deltaPx);
              newY = curTarget.y + (curTarget.height - newH);
            }
            const scaledElem: LevelElement = {
              ...curTarget,
              x: newX,
              y: newY,
              width: newW,
              height: newH,
            };

            setMap((prev) => ({
              ...prev,
              verified: false,
              elements: prev.elements.map((el) => (el.id === selElem.id ? scaledElem : el)),
            }));
            emitUpsertElements([scaledElem]);
          }
        } else {
          edgeScaleAccumRef.current = 0;
        }
      } else if (Math.abs(snapPad.rightX) > 0 || Math.abs(snapPad.rightY) > 0) {
        const panSpeed = 520 * dt;
        setFollowingPeerId(null);
        setPan((prev) => ({
          x: Math.round(prev.x - snapPad.rightX * panSpeed),
          y: Math.round(prev.y - snapPad.rightY * panSpeed),
        }));
      }

      // 4. D-Pad -> Move selected element (if one is selected), or focus UI buttons (if nothing selected)
      let reqDpad: 'up' | 'down' | 'left' | 'right' | null = null;
      if (snapPad.dpadUp) reqDpad = 'up';
      else if (snapPad.dpadDown) reqDpad = 'down';
      else if (snapPad.dpadLeft) reqDpad = 'left';
      else if (snapPad.dpadRight) reqDpad = 'right';

      if (reqDpad) {
        if (selElem) {
          if (reqDpad !== activeDpadDir) {
            activeDpadDir = reqDpad;
            dpadHeldSince = now;
            dpadLastRepeat = now;
            sounds.playClick();
            nudgeSelectedElement(reqDpad);
          } else if (now - dpadHeldSince >= 280 && now - dpadLastRepeat >= 90) {
            dpadLastRepeat = now;
            nudgeSelectedElement(reqDpad);
          }
        } else if (reqDpad !== activeDpadDir) {
          activeDpadDir = reqDpad;
          sounds.playClick();
          focusFirstEditorUiControl();
        }
      } else {
        activeDpadDir = null;
      }

      // 5. LB / RB -> Quick-switch active palette block/item
      if ((snapPad.lb && !prevLB) || (snapPad.rb && !prevRB)) {
        const list = combinedPaletteRef.current;
        if (list.length > 0) {
          const curIdx = list.findIndex((p) => p.type === selectedToolRef.current);
          const dir = snapPad.rb && !prevRB ? 1 : -1;
          const nextIdx = curIdx === -1 ? 0 : (curIdx + dir + list.length) % list.length;
          sounds.playClick();
          setSelectedTool(list[nextIdx].type);
        }
      }

      // 6. A Button -> Select hovered element or place currently selected tool
      if (snapPad.jumpA && !prevA) {
        const { x: cx, y: cy } = cursorWorldRef.current;
        const elems = elementsRef.current;
        let hitElem: LevelElement | null = null;
        for (let i = elems.length - 1; i >= 0; i--) {
          const el = elems[i];
          if (cx >= el.x && cx <= el.x + el.width && cy >= el.y && cy <= el.y + el.height) {
            hitElem = el;
            break;
          }
        }

        if (hitElem) {
          if (hitElem.id !== selectedElemIdRef.current) {
            sounds.playClick();
            setSelectedElemId(hitElem.id);
            setActiveTab('properties');
            setControllerEdge(null);
          }
        } else {
          addElementAtRef.current(selectedToolRef.current, cx, cy);
        }
      }

      // 7. X Button -> Delete selected (or element under cursor)
      if (snapPad.buttonX && !prevX) {
        if (selectedElemIdRef.current) {
          deleteSelectedRef.current();
        } else {
          const { x: cx, y: cy } = cursorWorldRef.current;
          const elems = elementsRef.current;
          let hitElem: LevelElement | null = null;
          for (let i = elems.length - 1; i >= 0; i--) {
            const el = elems[i];
            if (cx >= el.x && cx <= el.x + el.width && cy >= el.y && cy <= el.y + el.height) {
              hitElem = el;
              break;
            }
          }
          if (hitElem) {
            sounds.playErase();
            setMap((prev) => ({
              ...prev,
              verified: false,
              elements: prev.elements.filter((e) => e.id !== hitElem!.id),
            }));
            emitDeleteElements([hitElem.id]);
          }
        }
      }

      // 8. B Button -> Clear edge selection -> deselect element -> enter UI focus
      if (snapPad.backB && !prevB) {
        if (controllerEdgeRef.current) {
          sounds.playClick();
          setControllerEdge(null);
        } else if (selectedElemIdRef.current) {
          sounds.playClick();
          setSelectedElemId(null);
        } else {
          sounds.playClick();
          focusFirstEditorUiControl();
        }
      }

      // 9. Y Button -> Jump to UI button focus (Palette / Toolbar)
      if (snapPad.buttonY && !prevY) {
        sounds.playClick();
        focusFirstEditorUiControl();
      }

      prevA = snapPad.jumpA;
      prevB = snapPad.backB;
      prevX = snapPad.buttonX;
      prevY = snapPad.buttonY;
      prevLB = snapPad.lb;
      prevRB = snapPad.rb;
      prevLT = snapPad.lt;
      prevRT = snapPad.rt;

      rafId = requestAnimationFrame(tickController);
    };

    rafId = requestAnimationFrame(tickController);

    return () => {
      cancelAnimationFrame(rafId);
      registerEditorCanvasCheck(null);
    };
  }, []);

  // Keep canvas crisp whenever parent dimensions change (including Foldable L-Shape transitions)
  useEffect(() => {
    const parentEl = canvasRef.current?.parentElement;
    if (!parentEl) return;
    let rafId = 0;
    const notifyResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setCanvasViewportVersion((v) => v + 1);
      });
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(notifyResize) : null;
    ro?.observe(parentEl);
    window.addEventListener('resize', notifyResize);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', notifyResize);
    };
  }, [isFoldedLayout, foldable.topHeightPx]);

  useEffect(() => {
    if (isFoldedLayout && selectedElemId) {
      setFoldedRightTab('inspector');
    }
  }, [isFoldedLayout, selectedElemId]);

  // Render Editor Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Sizing
    canvas.width = canvas.parentElement?.clientWidth || 800;
    canvas.height = canvas.parentElement?.clientHeight || 600;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 1. Theme-Aware Blended Multi-Theme Live Background Sky & Scenery
    const theme = map.theme || 'Grassland';
    const activeCustomTheme =
      map.customTheme &&
      (!(BUILTIN_THEME_NAMES as readonly string[]).includes(theme) ||
        theme === map.customTheme.name)
        ? map.customTheme
        : undefined;

    drawBlendedSkyAndScenery(
      ctx,
      canvas.width,
      canvas.height,
      -pan.x / zoom,
      zoom,
      pan.x * 0.2,
      theme,
      activeCustomTheme,
      map.themeZones,
      addonThemes
    );


    // Pan & Zoom
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    // Draw Grid
    if (gridSnap) {
      const startX = -pan.x / zoom;
      const startY = -pan.y / zoom;
      const endX = startX + canvas.width / zoom;
      const endY = startY + canvas.height / zoom;

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      const step = 32;

      for (let x = Math.floor(startX / step) * step; x < endX; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
        ctx.stroke();
      }
      for (let y = Math.floor(startY / step) * step; y < endY; y += step) {
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
      }
    }

    // World bottom death line indicator (hidden when disabled)
    if (!map.disableBottomDeathLine) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(-1000, 1800);
      ctx.lineTo(5000, 1800);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const editorGameMode = map.gameMode || 'classic';
    const editorTotalCoins = map.elements.filter(
      (e) =>
        e.type === 'coin' ||
        e.type === 'present' ||
        e.type === 'pumpkinpie' ||
        e.type === 'rainbowegg' ||
        e.type === 'acorn' ||
        e.type === 'partystar' ||
        e.behavior === 'coin'
    ).length;
    const orderedStarCoinIds = [...map.elements]
      .filter((e) => e.type === 'starcoin')
      .sort((a, b) => a.x - b.x || a.y - b.y)
      .map((e) => e.id);

    // Draw Map Elements (render fogzones cleanly after elements as light mist overlays, skip inside main loop)
    for (const elem of map.elements) {
      if (elem.type === 'fogzone') continue;
      const isSelected = elem.id === selectedElemId;
      const elemPal = getThemePaletteAtX(theme, activeCustomTheme, map.themeZones, elem.x + elem.width * 0.5, addonThemes);
      const elemIsPaper = elemPal.name === 'Paper';
      const elemIsRetro = elemPal.name === 'Retro';
      const elemIsMoonLight = !elemIsPaper && !elemIsRetro && elemPal.name === MOON_LIGHT_HILLS_THEME;
      const hasDedicatedEditorPaper =
        elem.type === 'grass' ||
        elem.type === 'ground' ||
        elem.type === 'platform' ||
        elem.type === 'movingplatform' ||
        elem.type === 'fallingplatform' ||
        elem.type === 'crumble' ||
        elem.type === 'ice' ||
        elem.type === 'glassblock' ||
        elem.type === 'metal' ||
        elem.type === 'brick' ||
        elem.type === 'wood' ||
        elem.type === 'stone' ||
        elem.type === 'girder' ||
        elem.type === 'scaffold' ||
        elem.type === 'pillar' ||
        elem.type === 'slime' ||
        elem.type === 'crate' ||
        elem.type === 'spike' ||
        elem.type === 'spring' ||
        elem.type === 'coin' ||
        elem.type === 'checkpoint' ||
        elem.type === 'flag' ||
        elem.type === 'spawn' ||
        elem.type === 'portal' ||
        elem.type === 'text' ||
        elem.type === 'arrow';
      const isEditorEnemy =
        elem.type === 'chaser' ||
        elem.type === 'hopper' ||
        elem.type === 'flyer' ||
        elem.type === 'turret' ||
        elem.type === 'shieldguard' ||
        elem.type === 'spider' ||
        elem.type === 'spikeball' ||
        elem.type === 'boss';
      const hasDedicatedEditorRetro = !isEditorEnemy && !elem.customImg;
      const prevEditorPaperFilter = ctx.filter;
      if (elemIsPaper && !hasDedicatedEditorPaper && 'filter' in ctx) {
        ctx.filter = 'grayscale(1) contrast(1.24) brightness(1.14)';
      } else if (elemIsRetro && !hasDedicatedEditorRetro && elem.type !== 'boss' && 'filter' in ctx) {
        ctx.filter = 'grayscale(1) sepia(1) hue-rotate(42deg) saturate(2.1) contrast(1.18)';
      }

      let handledByChristmasVariant = false;
      if (
        elem.christmasVariant &&
        isBuiltInChristmasEligible(elem) &&
        !isEditorEnemy
      ) {
        if (elem.type === 'movingplatform' || (elem.type === 'platform' && Boolean(elem.moving))) {
          const range = elem.moveRange || 120;
          const axis = elem.moveAxis || 'horizontal';
          const cx = elem.x + elem.width / 2;
          const cy = elem.y + elem.height / 2;
          ctx.save();
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          if (axis === 'vertical') {
            ctx.moveTo(cx, cy - range);
            ctx.lineTo(cx, cy + range);
          } else {
            ctx.moveTo(cx - range, cy);
            ctx.lineTo(cx + range, cy);
          }
          ctx.stroke();
          ctx.restore();
        }
        handledByChristmasVariant = drawChristmasVariantElement(ctx, elem, {
          animSec: 0,
          isMovingPlat: elem.type === 'movingplatform' || Boolean(elem.moving),
          isSolid: elem.type === 'bridgeblock' ? !elem.bridgeDefaultOpen : isBeatBlockSolid(elem.beatColor, 0),
          totalCoins: editorTotalCoins,
          collectedCoins: 0,
        });
      }

      // Draw each element type cleanly with blended multi-theme awareness
      if (handledByChristmasVariant) {
        // Rendered with festive Christmas built-in variant
      } else if (elemIsRetro && !isEditorEnemy && !elem.customImg) {
        const starOrder = elem.type === 'starcoin' ? orderedStarCoinIds.indexOf(elem.id) : -1;
        drawRetroCustomBlock(ctx, elem, {
          animSec: 0,
          beatSec: 0,
          isMoving: elem.type === 'movingplatform' || Boolean(elem.moving),
          initialX: elem.x,
          initialY: elem.y,
          moveAxis: elem.moveAxis || 'horizontal',
          moveRange: elem.moveRange ?? 120,
          isSolid:
            elem.type === 'bridgeblock'
              ? !elem.bridgeDefaultOpen
              : isBeatBlockSolid(elem.beatColor, 0),
          isCoinHuntVault:
            elem.type === 'coinvault' ||
            (elem.type === 'flag' && editorGameMode === 'coin_hunt'),
          totalCoins: editorTotalCoins,
          collectedCoins: 0,
          starNumber: starOrder >= 0 ? starOrder + 1 : undefined,
          windRange: elem.windRange ?? 180,
          avatar,
          showEditorGuides: true,
        });
      } else if (elem.type === 'grass' || elem.type === 'ground') {
        if (elemIsRetro) {
          drawRetroGroundOrGrass(ctx, elem, false);
        } else if (elemIsPaper) {
          drawPaperGroundOrGrass(ctx, elem, false);
        } else if (elemIsMoonLight) {
          stepAndDrawMoonLightHillsGroundOrGrass(ctx, elem, {
            isGrass: elem.type === 'grass',
            animSec: 0,
            simplifyDetail: false,
          });
        } else {
        ctx.fillStyle = getBlendedHorizontalFill(
          ctx,
          elem.x,
          elem.width,
          theme,
          activeCustomTheme,
          map.themeZones,
          (p) => p.groundColor,
          addonThemes
        );
        ctx.fillRect(elem.x, elem.y, elem.width, elem.height);

        if (elem.type === 'grass') {
          ctx.fillStyle = getBlendedHorizontalFill(
            ctx,
            elem.x,
            elem.width,
            theme,
            activeCustomTheme,
            map.themeZones,
            (p) => p.grassTopColor,
            addonThemes
          );
          ctx.fillRect(elem.x, elem.y, elem.width, 14);
          ctx.fillStyle = getBlendedHorizontalFill(
            ctx,
            elem.x,
            elem.width,
            theme,
            activeCustomTheme,
            map.themeZones,
            (p) => p.grassHighlight,
            addonThemes
          );
          ctx.fillRect(elem.x, elem.y, elem.width, 5);
        }
        const terrainPal = getThemePaletteAtX(
          theme,
          activeCustomTheme,
          map.themeZones,
          elem.x + elem.width * 0.5,
          addonThemes
        );
        if (terrainPal.name === 'Underground') {
          drawUndergroundTerrainCrystals(ctx, elem, 0, false);
        }
        }
      } else if (elem.type === 'platform' || elem.type === 'movingplatform') {
        const isMovingPlat = elem.type === 'movingplatform' || Boolean(elem.moving);
        if (elemIsRetro) {
          drawRetroPlatform(ctx, elem, {
            isMoving: isMovingPlat,
            initialX: elem.x,
            initialY: elem.y,
          });
        } else if (elemIsPaper) {
          drawPaperPlatform(ctx, elem, {
            isMoving: isMovingPlat,
            axis: elem.moveAxis || 'horizontal',
            range: elem.moveRange,
            initialX: elem.x,
            initialY: elem.y,
          });
        } else if (elemIsMoonLight) {
          if (isMovingPlat) {
            const range = elem.moveRange || 120;
            const axis = elem.moveAxis || 'horizontal';
            const cx = elem.x + elem.width / 2;
            const cy = elem.y + elem.height / 2;
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 5]);
            ctx.beginPath();
            if (axis === 'vertical') {
              ctx.moveTo(cx, cy - range);
              ctx.lineTo(cx, cy + range);
            } else {
              ctx.moveTo(cx - range, cy);
              ctx.lineTo(cx + range, cy);
            }
            ctx.stroke();
            ctx.restore();
          }
          drawMoonLightHillsPlatform(ctx, elem, {
            isMoving: isMovingPlat,
            moveAxis: elem.moveAxis || 'horizontal',
            initialX: elem.x,
            initialY: elem.y,
          });
        } else {
        if (isMovingPlat) {
          const range = elem.moveRange || 120;
          const axis = elem.moveAxis || 'horizontal';
          const cx = elem.x + elem.width / 2;
          const cy = elem.y + elem.height / 2;
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          if (axis === 'vertical') {
            ctx.moveTo(cx, cy - range);
            ctx.lineTo(cx, cy + range);
          } else {
            ctx.moveTo(cx - range, cy);
            ctx.lineTo(cx + range, cy);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(56, 189, 248, 0.75)';
          if (axis === 'vertical') {
            ctx.beginPath();
            ctx.arc(cx, cy - range, 3.5, 0, Math.PI * 2);
            ctx.arc(cx, cy + range, 3.5, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(cx - range, cy, 3.5, 0, Math.PI * 2);
            ctx.arc(cx + range, cy, 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        ctx.fillStyle =
          elem.type === 'movingplatform'
            ? '#0284c7'
            : getBlendedHorizontalFill(
                ctx,
                elem.x,
                elem.width,
                theme,
                activeCustomTheme,
                map.themeZones,
                (p) => p.platformColor,
                addonThemes
              );
        ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
        ctx.fillStyle =
          elem.type === 'movingplatform'
            ? '#7dd3fc'
            : getBlendedHorizontalFill(
                ctx,
                elem.x,
                elem.width,
                theme,
                activeCustomTheme,
                map.themeZones,
                (p) => p.platformHighlight,
                addonThemes
              );
        ctx.fillRect(elem.x, elem.y, elem.width, 4);

        if (isMovingPlat) {
          const midX = elem.x + elem.width / 2;
          const midY = elem.y + elem.height / 2 + 1;
          ctx.fillStyle = '#e0f2fe';
          if ((elem.moveAxis || 'horizontal') === 'vertical') {
            ctx.beginPath();
            ctx.moveTo(midX - 5, midY - 2);
            ctx.lineTo(midX, midY - 7);
            ctx.lineTo(midX + 5, midY - 2);
            ctx.moveTo(midX - 5, midY + 2);
            ctx.lineTo(midX, midY + 7);
            ctx.lineTo(midX + 5, midY + 2);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.moveTo(midX - 8, midY);
            ctx.lineTo(midX - 3, midY - 4);
            ctx.lineTo(midX - 3, midY + 4);
            ctx.moveTo(midX + 8, midY);
            ctx.lineTo(midX + 3, midY - 4);
            ctx.lineTo(midX + 3, midY + 4);
            ctx.fill();
          }
        }
        }
      } else if (elem.type === 'fallingplatform') {
        if (elemIsRetro) {
          drawRetroPlatform(ctx, elem);
        } else if (elemIsPaper) {
          drawPaperPlatform(ctx, elem);
        } else if (elemIsMoonLight) {
          drawMoonLightHillsPlatform(ctx, elem, { isFalling: true });
        } else {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(elem.x, elem.y, elem.width, 4);
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(elem.x + 8, elem.y + elem.height / 2 + 1, 2.5, 0, Math.PI * 2);
        ctx.arc(elem.x + elem.width - 8, elem.y + elem.height / 2 + 1, 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Down indicator chevron
        const cx = elem.x + elem.width / 2;
        const cy = elem.y + elem.height / 2 + 1;
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx - 6, cy - 2);
        ctx.lineTo(cx, cy + 4);
        ctx.lineTo(cx + 6, cy - 2);
        ctx.stroke();
        }
      } else if (elem.type === 'crumble') {
        if (elemIsRetro && elem.crumbleSkin !== 'brittle_ice') {
          drawRetroPlatform(ctx, elem);
        } else if (elemIsPaper && elem.crumbleSkin !== 'brittle_ice') {
          drawPaperPlatform(ctx, elem);
        } else if (elemIsMoonLight && elem.crumbleSkin !== 'brittle_ice') {
          drawMoonLightHillsPlatform(ctx, elem, { isCrumble: true });
        } else if (elem.crumbleSkin === 'brittle_ice') {
          drawBrittleIceCrumble(ctx, elem.x, elem.y, elem.width, elem.height, 0, 0, false, false, 0, false);
        } else {
          const crumblePal = getThemePaletteAtX(
            theme,
            activeCustomTheme,
            map.themeZones,
            elem.x + elem.width * 0.5,
            addonThemes
          );
          if (crumblePal.name === 'Underground') {
            drawUndergroundCrumbleTile(ctx, {
              elemId: elem.id,
              x: elem.x,
              y: elem.y,
              width: elem.width,
              height: elem.height,
              initialX: elem.x,
              initialY: elem.y,
              shakeOffsetX: 0,
              shakeOffsetY: 0,
              collapseState: 'idle',
              opacity: 1,
              animSec: 0,
            });
          } else {
            ctx.fillStyle = '#78716c';
            ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
            ctx.fillStyle = '#a8a29e';
            ctx.fillRect(elem.x, elem.y, elem.width, 5);
            ctx.strokeStyle = '#1c1917';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            const cx = elem.x + elem.width * 0.45;
            const cy = elem.y + elem.height * 0.5;
            ctx.moveTo(cx, elem.y + 2);
            ctx.lineTo(cx - 5, cy - 2);
            ctx.lineTo(cx + 4, cy + 4);
            ctx.lineTo(cx - 2, elem.y + elem.height - 2);
            ctx.moveTo(cx - 5, cy - 2);
            ctx.lineTo(elem.x + 8, cy + 3);
            ctx.moveTo(cx + 4, cy + 4);
            ctx.lineTo(elem.x + elem.width - 10, cy - 3);
            ctx.stroke();
          }
        }
      } else if (elem.type === 'gravitypipe') {
        const collarW = Math.min(12, elem.width * 0.14);
        const midX = elem.x + elem.width / 2;
        const grad = ctx.createLinearGradient(0, elem.y, 0, elem.y + elem.height);
        grad.addColorStop(0, '#94a3b8');
        grad.addColorStop(0.28, '#cbd5e1');
        grad.addColorStop(0.65, '#475569');
        grad.addColorStop(1, '#1e293b');
        ctx.fillStyle = grad;
        ctx.fillRect(elem.x + collarW * 0.5, elem.y + 2, elem.width - collarW, elem.height - 4);
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(elem.x + collarW * 0.5, elem.y + 2, elem.width - collarW, elem.height - 4);
        // Center seam ring
        ctx.fillStyle = '#334155';
        ctx.fillRect(midX - 4, elem.y, 8, elem.height);
        ctx.strokeRect(midX - 4, elem.y, 8, elem.height);
        // End collars
        ctx.fillStyle = '#334155';
        ctx.fillRect(elem.x, elem.y - 2, collarW, elem.height + 4);
        ctx.fillRect(elem.x + elem.width - collarW, elem.y - 2, collarW, elem.height + 4);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        ctx.strokeRect(elem.x, elem.y - 2, collarW, elem.height + 4);
        ctx.strokeRect(elem.x + elem.width - collarW, elem.y - 2, collarW, elem.height + 4);
        // Rivet dots
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(elem.x + collarW / 2, elem.y + 5, 1.5, 0, Math.PI * 2);
        ctx.arc(elem.x + collarW / 2, elem.y + elem.height - 5, 1.5, 0, Math.PI * 2);
        ctx.arc(elem.x + elem.width - collarW / 2, elem.y + 5, 1.5, 0, Math.PI * 2);
        ctx.arc(elem.x + elem.width - collarW / 2, elem.y + elem.height - 5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (elem.type === 'trapdoor') {
        const halfW = elem.width / 2;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(elem.x, elem.y, elem.width, Math.min(4, elem.height * 0.3));
        // Center split seam & hinges
        ctx.strokeStyle = '#291002';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
        ctx.beginPath();
        ctx.moveTo(elem.x + halfW, elem.y);
        ctx.lineTo(elem.x + halfW, elem.y + elem.height);
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(elem.x + 5, elem.y + elem.height / 2, 2.5, 0, Math.PI * 2);
        ctx.arc(elem.x + elem.width - 5, elem.y + elem.height / 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (elem.type === 'ice') {
        if (elemIsPaper) drawPaperIceOrGlassBlock(ctx, elem, true);
        else drawIceBlock(ctx, elem.x, elem.y, elem.width, elem.height, 0);
      } else if (elem.type === 'conveyor') {
        drawConveyorBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', 0);
      } else if (elem.type === 'glassblock') {
        if (elemIsPaper) drawPaperIceOrGlassBlock(ctx, elem, false);
        else drawGlassBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'metal') {
        if (elemIsPaper) drawPaperMetalBlock(ctx, elem);
        else drawMetalBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'brick') {
        if (elemIsPaper) drawPaperBrickBlock(ctx, elem);
        else drawBrickBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'wood') {
        if (elemIsPaper) drawPaperWoodBlock(ctx, elem);
        else drawWoodBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'stone') {
        if (elemIsPaper) drawPaperStoneBlock(ctx, elem);
        else if (elemIsMoonLight) drawMoonLightHillsStoneBlock(ctx, elem);
        else drawStoneBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'girder') {
        if (elemIsPaper) drawPaperGirderBlock(ctx, elem);
        else drawGirderBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'scaffold') {
        if (elemIsPaper) drawPaperScaffoldBlock(ctx, elem);
        else drawScaffoldBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'pillar') {
        if (elemIsPaper) drawPaperPillarElement(ctx, elem);
        else drawPillarElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
      } else if (elem.type === 'particleemitter') {
        drawParticleEmitterElement(ctx, elem.x, elem.y, elem.width, elem.height, {
          kind: elem.emitterKind || 'sparks',
          dir: elem.emitterDir || 'up',
          color: elem.emitterColor || getDefaultEmitterColor((elem.emitterKind || 'sparks') as ParticleEmitterKind),
          animSec: 0,
          isEditor: true,
        });
      } else if (elem.type === 'dashring') {
        drawDashRing(ctx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', 0, false);
      } else if (elem.type === 'laserbeam') {
        drawLaserBeamBlock(ctx, elem.x, elem.y, elem.width, elem.height, 0, true);
      } else if (elem.type === 'shieldorb') {
        drawShieldOrb(ctx, elem.x, elem.y, elem.width, elem.height, 0);
      } else if (elem.type === 'cloudpad') {
        drawCloudPad(ctx, elem.x, elem.y, elem.width, elem.height, 0);
      } else if (elem.type === 'slime') {
        if (elemIsPaper) drawPaperSlimeBlock(ctx, elem, 0, 0);
        else drawSlimeBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color, 0, 0);
      } else if (elem.type === 'beatblock') {
        drawBeatBlock(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.beatColor,
          isBeatBlockSolid(elem.beatColor, 0),
          0
        );
      } else if (elem.type === 'water') {
        drawWaterZone(ctx, elem.x, elem.y, elem.width, elem.height, 0, elem.color);
      } else if (elem.type === 'bouncewall') {
        drawBounceWall(ctx, elem.x, elem.y, elem.width, elem.height, 0, 0);
      } else if (elem.type === 'boostpad') {
        drawBoostPad(ctx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', 0);
      } else if (elem.type === 'windfan') {
        drawWindFan(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.windDir || 'up',
          elem.windRange ?? 180,
          0,
          true
        );
      } else if (elem.type === 'bumperorb') {
        drawBumperOrb(ctx, elem.x, elem.y, elem.width, elem.height, 0, 0);
      } else if (elem.type === 'switchblock') {
        drawSwitchBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.switchColor, false, 0);
      } else if (
        elem.type === 'pressureplate' ||
        elem.type === 'lever' ||
        elem.type === 'logictimer' ||
        elem.type === 'logicgate'
      ) {
        drawLogicElement(ctx, elem, { timeSec: performance.now() * 0.001, isEditor: true });
      } else if (elem.type === 'bridgeblock') {
        drawBridgeBlock(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.switchColor,
          !elem.bridgeDefaultOpen,
          0
        );
      } else if (elem.type === 'trigger') {
        drawTriggerBlock(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.triggerShape || 'diamond',
          0
        );
      } else if (elem.type === 'spawner') {
        drawSpawnerBlock(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.spawnEnemyType || 'chaser',
          0,
          true
        );
      } else if (elem.type === 'sawblade') {
        drawSawblade(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          0,
          elem.x,
          elem.y,
          elem.moveAxis || 'horizontal',
          elem.moveRange ?? 120,
          true
        );
      } else if (elem.type === 'blackhole') {
        drawBlackHoleElement(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.blackHoleRadius ?? 160,
          0,
          true
        );
      } else if (elem.type === 'key') {
        drawKeyElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.keyColor, 0);
      } else if (elem.type === 'lockeddoor') {
        drawLockedDoorElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.keyColor, 0, 0);
      } else if (elem.type === 'door') {
        drawDoorElement(ctx, elem);
      } else if (elem.type === 'cubio_npc') {
        drawCubioNpcElement(ctx, elem.x, elem.y, elem.width, elem.height, {
          color: elem.npcColor || '#38bdf8',
          name: elem.npcName || 'Cubio NPC',
          facing: 1,
          timeSec: 0,
        });
      } else if (
        elem.type === 'npc_car' ||
        elem.type === 'car_truck' ||
        elem.type === 'car_sportscar' ||
        elem.type === 'car_bus'
      ) {
        drawVehicleElement(
          ctx,
          elem.type,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.vehicleDir || 'right',
          elem.vehicleColor,
          0
        );
      } else if (elem.type === 'car_train') {
        drawTrainElement(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          elem.vehicleDir || 'right',
          elem.vehicleColor || '#dc2626',
          elem.trainCars ?? 2,
          0,
          false
        );
      } else if (elem.type === 'car_train_track') {
        drawTrainTrackElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.color || '#64748b');
      } else if (
        elem.type === 'exp_giant_3x' ||
        elem.type === 'exp_enemy_morph' ||
        elem.type === 'exp_magnet' ||
        elem.type === 'exp_slowmo' ||
        elem.type === 'exp_phase'
      ) {
        drawExpansionElement(ctx, elem.type, elem.x, elem.y, elem.width, elem.height, 0, {
          morphEnemyType: elem.morphEnemyType,
        });
      } else if (
        elem.type === 'exp_rainbow_bounce' ||
        elem.type === 'exp_surprise_box' ||
        elem.type === 'exp_turbo_ice' ||
        elem.type === 'exp_zero_g_zone'
      ) {
        drawExpansionFunBlock(ctx, elem.type, elem.x, elem.y, elem.width, elem.height, 0);
      } else if (elem.type === 'chest') {
        drawTreasureChest(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          false,
          0,
          elem.chestCoins ?? 15
        );
      } else if (elem.type === 'spike') {
        if (elemIsRetro) {
          drawRetroSpikes(ctx, elem);
        } else if (elemIsPaper) {
          drawPaperSpikes(ctx, elem);
        } else {

        const dir = elem.spikeDir || 'up';
        const count = Math.max(1, Math.round(dir === 'up' || dir === 'down' ? elem.width / 16 : elem.height / 16));
        const step = (dir === 'up' || dir === 'down' ? elem.width : elem.height) / count;

        ctx.fillStyle = '#cbd5e1';
        for (let i = 0; i < count; i++) {
          ctx.beginPath();
          if (dir === 'up') {
            const sx = elem.x + i * step;
            ctx.moveTo(sx, elem.y + elem.height);
            ctx.lineTo(sx + step / 2, elem.y);
            ctx.lineTo(sx + step, elem.y + elem.height);
          } else if (dir === 'down') {
            const sx = elem.x + i * step;
            ctx.moveTo(sx, elem.y);
            ctx.lineTo(sx + step / 2, elem.y + elem.height);
            ctx.lineTo(sx + step, elem.y);
          } else if (dir === 'left') {
            const sy = elem.y + i * step;
            ctx.moveTo(elem.x + elem.width, sy);
            ctx.lineTo(elem.x, sy + step / 2);
            ctx.lineTo(elem.x + elem.width, sy + step);
          } else {
            const sy = elem.y + i * step;
            ctx.moveTo(elem.x, sy);
            ctx.lineTo(elem.x + elem.width, sy + step / 2);
            ctx.lineTo(elem.x, sy + step);
          }
          ctx.closePath();
          ctx.fill();
        }
        }
      } else if (elem.type === 'lava') {
        if (elemIsRetro) {
          drawRetroLavaZone(ctx, elem.x, elem.y, elem.width, elem.height, 0);
        } else {
          const lavaPal = getLavaPalette(elem.color);
          ctx.fillStyle = lavaPal.top;
          ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
          ctx.fillStyle = lavaPal.surface;
          ctx.fillRect(elem.x, elem.y, elem.width, 5);
        }
      } else if (elem.type === 'spring') {
        if (elemIsRetro) {
          drawRetroSpring(ctx, elem);
        } else if (elemIsPaper) {
          drawPaperSpring(ctx, elem);
        } else {
          ctx.fillStyle = '#475569';
          ctx.fillRect(elem.x + 2, elem.y + elem.height - 6, elem.width - 4, 6);
          ctx.fillStyle = '#ef4444';
          ctx.fillRect(elem.x + 4, elem.y + 2, elem.width - 8, 8);
        }
      } else if (elem.type === 'portal') {
        if (elemIsRetro) {
          drawRetroPortal(ctx, elem.x, elem.y, elem.width, elem.height, elem.portalChannel || 'A', 0, 0);
        } else if (elemIsPaper) {
          drawPaperPortal(ctx, elem.x, elem.y, elem.width, elem.height, elem.portalChannel || 'A', 0);
        } else {
          drawPortalElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.portalChannel || 'A', 0);
        }
      } else if (elem.type === 'gravityflip') {
        drawGravityFlipElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.flipDirection || 'toggle', 0);
      } else if (elem.type === 'scaleblock') {
        drawScaleBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.scaleMode || 'grow', 0);
      } else if (elem.type === 'invisibilitytoken') {
        drawInvisibilityToken(ctx, elem.x, elem.y, elem.width, elem.height, elem.invisDurationSec ?? 8, 0, true);
      } else if (elem.type === 'coin') {
        if (elemIsRetro) {
          drawRetroCoin(ctx, elem, 0);
        } else if (elemIsPaper) {
          drawPaperCoin(ctx, elem, 0);
        } else {
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(elem.x + elem.width / 2, elem.y + elem.height / 2, elem.width / 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (elem.type === 'starcoin') {
        const starOrder = orderedStarCoinIds.indexOf(elem.id);
        drawStarCoin(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          0,
          starOrder >= 0 ? starOrder + 1 : undefined
        );
      } else if (elem.type === 'crate') {
        if (elemIsPaper) drawPaperCrate(ctx, elem.x, elem.y, elem.width, elem.height, elem.id, 1);
        else drawPushableCrate(ctx, elem.x, elem.y, elem.width, elem.height, elem.crateColor);
      } else if (elem.type === 'checkpoint') {
        if (elemIsRetro) {
          drawRetroCheckpoint(ctx, elem, false);
        } else if (elemIsPaper) {
          drawPaperCheckpoint(ctx, elem, false);
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(elem.x + 4, elem.y, 4, elem.height);
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.moveTo(elem.x + 8, elem.y + 4);
          ctx.lineTo(elem.x + elem.width, elem.y + 16);
          ctx.lineTo(elem.x + 8, elem.y + 28);
          ctx.closePath();
          ctx.fill();
        }
      } else if (elem.type === 'flag') {
        if (editorGameMode === 'coin_hunt') {
          drawCoinVault(
            ctx,
            elem.x - 4,
            elem.y + elem.height - 64,
            48,
            64,
            0,
            editorTotalCoins,
            editorTotalCoins === 0,
            0
          );
        } else if (elemIsRetro) {
          drawRetroGoalStand(ctx, elem, 0);
        } else if (elemIsPaper) {
          drawPaperGoalStand(ctx, elem, 0);
        } else {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(elem.x + 4, elem.y, 4, elem.height);
          // Checkered pattern
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(elem.x + 8, elem.y + 4, elem.width - 8, 30);
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(elem.x + 8, elem.y + 4, (elem.width - 8) / 2, 15);
          ctx.fillRect(elem.x + 8 + (elem.width - 8) / 2, elem.y + 19, (elem.width - 8) / 2, 15);
        }
      } else if (elem.type === 'coinvault') {
        drawCoinVault(
          ctx,
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          0,
          editorTotalCoins,
          editorTotalCoins === 0,
          0
        );
      } else if (elem.type === 'spawn') {
        if (elemIsRetro) {
          drawRetroAvatar(ctx, elem.x, elem.y, elem.width, elem.height, 'right', 1, 1, avatar, 1);
        } else if (elemIsPaper) {
          drawPaperAvatar(ctx, elem.x, elem.y, elem.width, elem.height, 'right', 1, 1, avatar, 1);
        } else {
        // 3D Glossy Rounded-Square Player Spawn Preview
        const r = Math.max(5, Math.min(elem.width, elem.height) * 0.25);
        const faceH = elem.height * 0.87;
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.roundRect(elem.x, elem.y, elem.width, elem.height, r);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(elem.x, elem.y, elem.width, faceH, r);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cute dome eyes & U-smile
        const fcx = elem.x + elem.width * 0.5;
        const fcy = elem.y + faceH * 0.55;
        const eyeSep = elem.width * 0.22;
        [fcx - eyeSep, fcx + eyeSep].forEach((ex) => {
          ctx.fillStyle = '#162436';
          ctx.beginPath();
          ctx.moveTo(ex - 3.2, fcy + 2);
          ctx.bezierCurveTo(ex - 3.2, fcy - 4.8, ex + 3.2, fcy - 4.8, ex + 3.2, fcy + 2);
          ctx.quadraticCurveTo(ex, fcy + 0.6, ex - 3.2, fcy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex - 1.1, fcy - 1.4, 1.1, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.strokeStyle = '#162436';
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fcx - 2.6, fcy + 1.2);
        ctx.bezierCurveTo(fcx - 1.8, fcy + 4.4, fcx + 1.8, fcy + 4.4, fcx + 2.6, fcy + 1.2);
        ctx.stroke();
        }
      } else if (elem.type === 'snowman') {
        drawSnowman(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'present') {
        drawChristmasPresent(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
      } else if (elem.type === 'christmastree') {
        drawChristmasTree(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.height);
      } else if (elem.type === 'candycane') {
        drawCandyCane(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.height);
      } else if (elem.type === 'pumpkin') {
        drawPumpkin(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'jackolantern') {
        drawJackOLantern(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, 0);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'turkey') {
        drawTurkey(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'cornucopia') {
        drawCornucopia(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'pumpkinpie') {
        drawPumpkinPie(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'haybale') {
        drawHayBale(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'ghostlantern') {
        drawGhostLantern(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, 0);
      } else if (elem.type === 'cauldron') {
        drawCauldron(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, 0);
      } else if (elem.type === 'cherryblossom') {
        drawCherryBlossom(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
      } else if (elem.type === 'bunny') {
        drawBunny(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, 0);
      } else if (elem.type === 'rainbowegg') {
        drawRainbowEgg(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, 0);
      } else if (elem.type === 'picnicbasket') {
        drawPicnicBasket(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
      } else if (elem.type === 'mapletree') {
        drawMapleTree(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
      } else if (elem.type === 'leafpile') {
        drawLeafPile(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
      } else if (elem.type === 'acorn') {
        drawAcorn(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, 0);
      } else if (elem.type === 'scarecrow') {
        drawScarecrow(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
      } else if (elem.type === 'balloon') {
        drawBalloon(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height, 0);
      } else if (elem.type === 'bdaycake') {
        drawBdayCake(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height, 0);
      } else if (elem.type === 'partystar') {
        drawPartyStar(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, 0);
      } else if (elem.type === 'giftbanner') {
        drawGiftBanner(ctx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
      } else if (elem.type === 'chaser') {
        drawChaserEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 'right', false, false, 1, 0);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'hopper') {
        drawHopperEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 'left', false, false, 1, 0);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'flyer') {
        drawFlyerEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 'left', false, false, 1, 0);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'turret') {
        drawTurretEnemy(ctx, elem.x, elem.y, elem.width, elem.height, -0.35, false, false, 1);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'shieldguard') {
        drawShieldGuardEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 'right', false, false, 1, 0, 0);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'spider') {
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(elem.x + elem.width / 2, elem.y - 36);
        ctx.lineTo(elem.x + elem.width / 2, elem.y + 4);
        ctx.stroke();
        ctx.restore();
        drawSpiderEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 'dropping', elem.y - 36, 0, false, 1, false);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'spikeball') {
        drawSpikeballEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 0);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'boss') {
        const bhp = elem.bossHp ?? 120;
        if (elemIsRetro || elem.bossVariant) {
          drawRetroUniqueBoss(
            ctx,
            elem.bossVariant,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            0,
            bhp,
            bhp,
            -1,
            Boolean(elem.hasKey),
            elem.bossTitle
          );
        } else {
          drawBossEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 0, bhp, bhp, -1, Boolean(elem.hasKey));
        }
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
      } else if (elem.type === 'dragonegg') {
        drawDragonEggEnemy(ctx, elem.x, elem.y, elem.width, elem.height, 0.25, elem.dragonBreath || 'random', 0);
        if (elem.christmasVariant) drawSantaHatOverlay(ctx, elem.x + elem.width / 2, elem.y, elem.width);
        if (elem.hasKey) drawPirateTreasureKey(ctx, elem.x + elem.width / 2, elem.y - 12, 0.72, 0);
      } else if (elem.type === 'text') {

        ctx.save();
        const cx = elem.x + elem.width / 2;
        const cy = elem.y + elem.height / 2;
        ctx.translate(cx, cy);
        ctx.rotate(((elem.rotation || 0) * Math.PI) / 180);
        const content = elem.text !== undefined ? elem.text : 'Text';
        const textColor = elem.color || '#38bdf8';
        const fontSize = elem.fontSize || Math.max(14, Math.floor(elem.height * 0.65));
        ctx.font = `bold ${fontSize}px sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
        ctx.shadowBlur = 4;
        ctx.fillText(content, 0, 0);
        ctx.restore();
      } else if (elem.type === 'arrow') {
        ctx.save();
        const cx = elem.x + elem.width / 2;
        const cy = elem.y + elem.height / 2;
        ctx.translate(cx, cy);
        ctx.rotate(((elem.rotation || 0) * Math.PI) / 180);
        const arrowColor = elem.color || '#38bdf8';

        const hw = elem.width * 0.44;
        const hh = elem.height * 0.44;
        const shaftH = hh * 0.46;
        const headW = hw * 0.88;

        ctx.fillStyle = arrowColor;
        ctx.beginPath();
        ctx.moveTo(-hw, -shaftH / 2);
        ctx.lineTo(hw - headW, -shaftH / 2);
        ctx.lineTo(hw - headW, -hh);
        ctx.lineTo(hw, 0);
        ctx.lineTo(hw - headW, hh);
        ctx.lineTo(hw - headW, shaftH / 2);
        ctx.lineTo(-hw, shaftH / 2);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.lineWidth = Math.max(1.5, 1.5 / zoom);
        ctx.stroke();
        ctx.restore();
      } else if (isAdaptivePropType(elem.type)) {
        const localPal = getThemePaletteAtX(
          theme,
          activeCustomTheme,
          map.themeZones,
          elem.x + elem.width * 0.5,
          addonThemes
        );
        drawAdaptiveProp(ctx, elem, localPal, 0);
      } else if (elem.customImg) {
        const imgObj = getCachedImage(elem.customImg);
        if (imgObj && imgObj.complete && imgObj.naturalWidth > 0) {
          ctx.drawImage(imgObj, elem.x, elem.y, elem.width, elem.height);
        } else {
          ctx.fillStyle = '#6366f1';
          ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
        }
      }

      if (elemIsPaper && !hasDedicatedEditorPaper && 'filter' in ctx) {
        ctx.filter = prevEditorPaperFilter;
        if (!handledByChristmasVariant && !isAdaptivePropType(elem.type)) {
          drawPaperContourOverlay(ctx, elem.x, elem.y, elem.width, elem.height, elem.id);
        }
      } else if (elemIsRetro && !hasDedicatedEditorRetro && elem.type !== 'boss' && 'filter' in ctx) {
        ctx.filter = prevEditorPaperFilter;
      }

      // Border outline for elements
      if (isSelected) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = Math.max(2, 2 / zoom);
        ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
      } else if (
        elem.type === 'text' ||
        elem.type === 'arrow' ||
        elem.type === 'pillar' ||
        elem.type === 'particleemitter' ||
        isAdaptivePropType(elem.type)
      ) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(0,0,0,0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
      }
    }

    // Draw paired portal warp connection arcs when a portal is selected
    const selectedElemForPortal = map.elements.find((e) => e.id === selectedElemId);
    if (selectedElemForPortal?.type === 'portal') {
      const ch = selectedElemForPortal.portalChannel || 'A';
      const pColors = PORTAL_CHANNEL_COLORS[ch] || PORTAL_CHANNEL_COLORS.A;
      const sameChannelPortals = map.elements.filter(
        (e) => e.type === 'portal' && (e.portalChannel || 'A') === ch
      );
      if (sameChannelPortals.length >= 2) {
        ctx.save();
        ctx.strokeStyle = pColors.glow;
        ctx.lineWidth = Math.max(2, 2.2 / zoom);
        ctx.setLineDash([7, 5]);
        for (let i = 0; i < sameChannelPortals.length; i++) {
          const from = sameChannelPortals[i];
          const to = sameChannelPortals[(i + 1) % sameChannelPortals.length];
          if (sameChannelPortals.length === 2 && i === 1) continue;
          const x1 = from.x + from.width / 2;
          const y1 = from.y + from.height / 2;
          const x2 = to.x + to.width / 2;
          const y2 = to.y + to.height / 2;
          const mx = (x1 + x2) / 2;
          const my = Math.min(y1, y2) - Math.min(90, Math.max(28, Math.abs(x2 - x1) * 0.18));
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(mx, my, x2, y2);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    // Draw Fog Zones in editor as faint mist overlays with top-left grab pills
    for (const elem of map.elements) {
      if (elem.type !== 'fogzone') continue;
      drawFogZoneEditorOverlay(
        ctx,
        elem.x,
        elem.y,
        elem.width,
        elem.height,
        elem.fogIntensity ?? 0.88,
        elem.fogLightRadius ?? 185,
        elem.fogColor || '#020617',
        elem.id === selectedElemId
      );
    }

    // In Halloween theme zones: render decorative pumpkins and glowing jack-o'-lanterns on top of grass
    for (const elem of map.elements) {
      if (elem.type === 'grass') {
        const localPal = getThemePaletteAtX(theme, activeCustomTheme, map.themeZones, elem.x + elem.width * 0.5, addonThemes);
        if (localPal.name === 'Halloween') {
          const decors = getGrassHalloweenDecorations(elem);
          for (const dec of decors) {
            if (dec.type === 'jackolantern') {
              drawJackOLantern(ctx, dec.x, dec.y, 24, 0);
            } else {
              drawPumpkin(ctx, dec.x, dec.y, 22);
            }
          }
        }
      }
    }

    // CIRCULAR RESIZE HANDLES & DIMENSIONS PILL
    for (const elem of map.elements) {
      const isSelected = elem.id === selectedElemId;

      // CIRCULAR RESIZE HANDLES & DIMENSIONS PILL
      if (isSelected && elem.type !== 'spawn') {
        const handles = getResizeHandles(elem);
        const handleRadius = Math.max(6, 7.5 / zoom);

        // 1. Draw active selected edge highlight glow if controller edge is active
        if (controllerEdge) {
          ctx.save();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = Math.max(4, 5 / zoom);
          ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          if (controllerEdge === 'r') {
            ctx.moveTo(elem.x + elem.width, elem.y);
            ctx.lineTo(elem.x + elem.width, elem.y + elem.height);
          } else if (controllerEdge === 'l') {
            ctx.moveTo(elem.x, elem.y);
            ctx.lineTo(elem.x, elem.y + elem.height);
          } else if (controllerEdge === 't') {
            ctx.moveTo(elem.x, elem.y);
            ctx.lineTo(elem.x + elem.width, elem.y);
          } else if (controllerEdge === 'b') {
            ctx.moveTo(elem.x, elem.y + elem.height);
            ctx.lineTo(elem.x + elem.width, elem.y + elem.height);
          }
          ctx.stroke();
          ctx.restore();
        }

        // 2. Draw all 8 circular handles around the element perimeter
        for (const h of handles) {
          const isCtrlEdge = controllerEdge === h.key;
          const isInteracting = activeHandle === h.key || hoveredHandle === h.key || isCtrlEdge;

          // Glowing aura ring around circle
          ctx.beginPath();
          ctx.arc(h.x, h.y, handleRadius + (isInteracting ? 6 : 2.5), 0, Math.PI * 2);
          ctx.fillStyle = isCtrlEdge
            ? 'rgba(250, 204, 21, 0.5)'
            : isInteracting
            ? 'rgba(56, 189, 248, 0.45)'
            : 'rgba(2, 132, 199, 0.25)';
          ctx.fill();

          // Main Circle Handle Body
          ctx.beginPath();
          ctx.arc(h.x, h.y, handleRadius, 0, Math.PI * 2);
          ctx.fillStyle = isCtrlEdge ? '#facc15' : isInteracting ? '#38bdf8' : '#ffffff';
          ctx.fill();

          // Crisp Circle Border
          ctx.lineWidth = Math.max(2, 2 / zoom);
          ctx.strokeStyle = isCtrlEdge ? '#b45309' : '#0284c7';
          ctx.stroke();

          // Inner bullseye center
          ctx.beginPath();
          ctx.arc(h.x, h.y, handleRadius * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = isCtrlEdge ? '#0f172a' : isInteracting ? '#ffffff' : '#0284c7';
          ctx.fill();
        }

        // 3. Floating Dimensions & Drag Hint Badge above element
        ctx.save();
        const isRotatableProp = elem.type === 'text' || elem.type === 'arrow';
        const edgeLabelMap: Record<'r' | 'b' | 'l' | 't', string> = {
          r: 'Right',
          b: 'Bottom',
          l: 'Left',
          t: 'Top',
        };
        const badgeText = controllerEdge
          ? `${elem.width} × ${elem.height} px • ${edgeLabelMap[controllerEdge]} Edge • R-Stick: Scale`
          : isRotatableProp
          ? `${elem.width} × ${elem.height} px • ${elem.rotation || 0}° • [Q / E] Rotate`
          : `${elem.width} × ${elem.height} px • Drag circles to expand`;
        ctx.font = `bold ${Math.max(10, 11 / zoom)}px monospace`;
        const textMetrics = ctx.measureText(badgeText);
        const badgeW = textMetrics.width + 16;
        const badgeH = Math.max(18, 20 / zoom);
        const badgeX = elem.x + elem.width / 2 - badgeW / 2;
        const badgeY = elem.y - badgeH - 8;

        // Badge pill background
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 6);
        ctx.fill();
        ctx.strokeStyle = controllerEdge ? '#facc15' : '#38bdf8';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Badge text
        ctx.fillStyle = controllerEdge ? '#fde047' : '#38bdf8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, elem.x + elem.width / 2, badgeY + badgeH / 2);
        ctx.restore();
      }
    }

    // Draw all Logic Wiring links across the canvas
    drawLogicWires(ctx, map.elements, {
      timeSec: performance.now() * 0.001,
      selectedElemId: selectedElement?.id || null,
      isEditor: true,
    });

    // Highlight linked targets when a Trigger element is selected
    if (selectedElement?.type === 'trigger') {
      const trigCx = selectedElement.x + selectedElement.width / 2;
      const trigCy = selectedElement.y + selectedElement.height / 2;
      const linkTargets: Array<{ targetId: string; color: string; label: string }> = [];
      if (
        (selectedElement.triggerEvent || 'on_touch_trigger') === 'on_touch_block' &&
        selectedElement.triggerTargetBlockId
      ) {
        linkTargets.push({
          targetId: selectedElement.triggerTargetBlockId,
          color: '#38bdf8',
          label: 'Touch Target',
        });
      }
      for (const out of selectedElement.triggerOutputs || []) {
        if (out.action === 'delete' && out.targetElementId) {
          linkTargets.push({
            targetId: out.targetElementId,
            color: '#fb7185',
            label: 'Delete Target',
          });
        }
      }
      for (const link of linkTargets) {
        const targetEl = map.elements.find((e) => e.id === link.targetId);
        if (!targetEl) continue;
        const tCx = targetEl.x + targetEl.width / 2;
        const tCy = targetEl.y + targetEl.height / 2;
        ctx.save();
        ctx.strokeStyle = link.color;
        ctx.lineWidth = Math.max(2, 2.5 / zoom);
        ctx.setLineDash([7 / zoom, 5 / zoom]);
        ctx.beginPath();
        ctx.moveTo(trigCx, trigCy);
        ctx.lineTo(tCx, tCy);
        ctx.stroke();
        ctx.strokeRect(targetEl.x - 3, targetEl.y - 3, targetEl.width + 6, targetEl.height + 6);
        ctx.setLineDash([]);
        ctx.font = `bold ${Math.max(10, 11 / zoom)}px sans-serif`;
        const lw = ctx.measureText(link.label).width + 12;
        const lh = Math.max(18, 19 / zoom);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(tCx - lw / 2, targetEl.y - lh - 6, lw, lh, 6);
        ctx.fill();
        ctx.strokeStyle = link.color;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = link.color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(link.label, tCx, targetEl.y - lh / 2 - 6);
        ctx.restore();
      }
    }

    // Controller Placement / Selection Reticle & Tool Ghost Preview
    if (controllerConnected && !hasControllerFocus()) {
      const cx = cursorWorld.x;
      const cy = cursorWorld.y;
      const preset = combinedPalette.find((p) => p.type === selectedTool);
      const pw = preset?.defaultW || 32;
      const ph = preset?.defaultH || 32;
      const gx = snap(cx - pw / 2);
      const gy = snap(cy - ph / 2);

      const hoveredUnderCursor = [...map.elements]
        .reverse()
        .find((el) => cx >= el.x && cx <= el.x + el.width && cy >= el.y && cy <= el.y + el.height);

      if (!hoveredUnderCursor) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.lineWidth = Math.max(1.5, 1.5 / zoom);
        ctx.setLineDash([5, 4]);
        ctx.fillRect(gx, gy, pw, ph);
        ctx.strokeRect(gx, gy, pw, ph);
        ctx.restore();
      }

      // Crisp Controller Crosshair Reticle
      ctx.save();
      const arm = Math.max(9, 10 / zoom);
      ctx.strokeStyle = hoveredUnderCursor ? '#facc15' : '#38bdf8';
      ctx.lineWidth = Math.max(2, 2 / zoom);
      ctx.shadowColor = 'rgba(15, 23, 42, 0.9)';
      ctx.shadowBlur = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, arm * 0.55, 0, Math.PI * 2);
      ctx.moveTo(cx - arm, cy);
      ctx.lineTo(cx - arm * 0.35, cy);
      ctx.moveTo(cx + arm * 0.35, cy);
      ctx.lineTo(cx + arm, cy);
      ctx.moveTo(cx, cy - arm);
      ctx.lineTo(cx, cy - arm * 0.35);
      ctx.moveTo(cx, cy + arm * 0.35);
      ctx.lineTo(cx, cy + arm);
      ctx.stroke();

      ctx.fillStyle = hoveredUnderCursor ? '#facc15' : '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2, 2.2 / zoom), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Multi-Theme Divider Lines & Yellow Draggable Handles
    const sortedZones = getSortedThemeZones(map.themeZones);
    if (sortedZones.length > 0) {
      const viewTopY = -pan.y / zoom;
      const viewBottomY = viewTopY + canvas.height / zoom;
      const handleWorldY = viewTopY + (canvas.height / zoom) * 0.5;

      for (const z of sortedZones) {
        const isZoneActive = draggingZoneId === z.id || hoveredZoneId === z.id;
        const fadeW = Math.max(48, z.fadeWidth || 320);

        // Translucent yellow-tinted fade range band
        ctx.save();
        const bandGrad = ctx.createLinearGradient(z.x - fadeW / 2, 0, z.x + fadeW / 2, 0);
        bandGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
        bandGrad.addColorStop(0.5, isZoneActive ? 'rgba(250, 204, 21, 0.22)' : 'rgba(250, 204, 21, 0.12)');
        bandGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = bandGrad;
        ctx.fillRect(z.x - fadeW / 2, viewTopY, fadeW, viewBottomY - viewTopY);

        // Vertical glowing yellow divider line
        ctx.strokeStyle = isZoneActive ? '#fef08a' : '#facc15';
        ctx.lineWidth = Math.max(2.5, (isZoneActive ? 3.5 : 2.5) / zoom);
        ctx.shadowColor = 'rgba(250, 204, 21, 0.85)';
        ctx.shadowBlur = isZoneActive ? 14 : 8;
        ctx.setLineDash([10 / zoom, 6 / zoom]);
        ctx.beginPath();
        ctx.moveTo(z.x, viewTopY);
        ctx.lineTo(z.x, viewBottomY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Prominent Yellow Draggable Handle ("the yellow thing")
        const hr = Math.max(15, 18 / zoom);
        ctx.beginPath();
        ctx.arc(z.x, handleWorldY, hr + (isZoneActive ? 7 / zoom : 3.5 / zoom), 0, Math.PI * 2);
        ctx.fillStyle = isZoneActive ? 'rgba(250, 204, 21, 0.45)' : 'rgba(250, 204, 21, 0.28)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(z.x, handleWorldY, hr, 0, Math.PI * 2);
        ctx.fillStyle = '#facc15';
        ctx.fill();
        ctx.lineWidth = Math.max(2.5, 2.5 / zoom);
        ctx.strokeStyle = '#92400e';
        ctx.stroke();

        // Left-Right drag arrows inside yellow handle
        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = Math.max(2, 2.2 / zoom);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const aOff = hr * 0.42;
        const aTip = hr * 0.24;
        ctx.beginPath();
        ctx.moveTo(z.x - aOff + aTip, handleWorldY - aTip);
        ctx.lineTo(z.x - aOff, handleWorldY);
        ctx.lineTo(z.x - aOff + aTip, handleWorldY + aTip);
        ctx.moveTo(z.x + aOff - aTip, handleWorldY - aTip);
        ctx.lineTo(z.x + aOff, handleWorldY);
        ctx.lineTo(z.x + aOff - aTip, handleWorldY + aTip);
        ctx.stroke();

        // Theme label pill above yellow handle
        const label = `${z.theme} • Fade ${fadeW}px`;
        ctx.font = `bold ${Math.max(10, 11 / zoom)}px sans-serif`;
        const lw = ctx.measureText(label).width + 16 / zoom;
        const lh = Math.max(20, 22 / zoom);
        const lx = z.x - lw / 2;
        const ly = handleWorldY - hr - lh - 8 / zoom;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(lx, ly, lw, lh, 8 / zoom);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = Math.max(1.2, 1.2 / zoom);
        ctx.stroke();

        ctx.fillStyle = '#fef08a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, z.x, ly + lh / 2);
        ctx.restore();
      }
    }

    // Highlight matched elements from Editor Search / Ctrl+F with exact opposite of local theme color
    if (trimmedSidebarSearch.length > 0 && matchedMapElements.length > 0) {
      const activeCustomThemeObj =
        map.customTheme &&
        (!(BUILTIN_THEME_NAMES as readonly string[]).includes(map.theme || 'Grassland') ||
          map.theme === map.customTheme.name)
          ? map.customTheme
          : undefined;
      const clampedActiveIdx =
        ((mapSearchMatchIndex % matchedMapElements.length) + matchedMapElements.length) %
        matchedMapElements.length;

      for (let mi = 0; mi < matchedMapElements.length; mi++) {
        const elem = matchedMapElements[mi];
        const isActiveMatch = mi === clampedActiveIdx;
        const localPal = getThemePaletteAtX(
          map.theme || 'Grassland',
          activeCustomThemeObj,
          map.themeZones,
          elem.x + elem.width * 0.5,
          addonThemes
        );
        const oppColor = invertThemeColorRgb(
          localPal.skyMid || localPal.skyTop || activeEditorThemePalette.skyMid
        );
        const pad = (isActiveMatch ? 8 : 5) / zoom;
        const rx = elem.x - pad;
        const ry = elem.y - pad;
        const rw = elem.width + pad * 2;
        const rh = elem.height + pad * 2;

        ctx.save();
        ctx.fillStyle = oppColor.rgba(isActiveMatch ? 0.28 : 0.14);
        ctx.strokeStyle = oppColor.css;
        ctx.lineWidth = (isActiveMatch ? 3.5 : 2) / zoom;
        ctx.shadowColor = oppColor.rgba(0.85);
        ctx.shadowBlur = isActiveMatch ? 14 : 6;
        ctx.beginPath();
        ctx.roundRect(rx, ry, rw, rh, 6 / zoom);
        ctx.fill();
        ctx.stroke();

        if (isActiveMatch) {
          const badgeText = `Match ${mi + 1}/${matchedMapElements.length}`;
          ctx.shadowBlur = 0;
          ctx.font = `bold ${Math.max(10, 11 / zoom)}px sans-serif`;
          const bw = ctx.measureText(badgeText).width + 12 / zoom;
          const bh = Math.max(18, 20 / zoom);
          const bx = elem.x + elem.width / 2 - bw / 2;
          const by = ry - bh - 4 / zoom;
          ctx.fillStyle = oppColor.css;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 5 / zoom);
          ctx.fill();
          ctx.fillStyle = isLightRgb(oppColor) ? '#0f172a' : '#ffffff';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeText, elem.x + elem.width / 2, by + bh / 2);
        }
        ctx.restore();
      }
    }

    ctx.restore();
  }, [map, selectedElemId, selectedTool, pan, zoom, gridSnap, activeHandle, hoveredHandle, draggingZoneId, hoveredZoneId, addonThemes, controllerConnected, controllerEdge, cursorWorld, consoleMode, isFoldedLayout, foldable.topHeightPx, canvasViewportVersion, trimmedSidebarSearch, matchedMapElements, mapSearchMatchIndex, activeEditorThemePalette]);

  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        themeBtnRef.current?.contains(target) ||
        modeBtnRef.current?.contains(target)
      ) {
        return;
      }
      setOpenMenu(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!contextMenu) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (contextMenuRef.current?.contains(target)) return;
      // Canvas handles its own mousedown dismissal so we don't place a block on dismiss
      if (canvasRef.current && target === canvasRef.current && e.button !== 2) return;
      setContextMenu(null);
    };
    const handleDismiss = () => setContextMenu(null);
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('blur', handleDismiss);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('blur', handleDismiss);
    };
  }, [contextMenu]);

  const toggleToolbarMenu = (kind: 'theme' | 'mode') => {
    sounds.playClick();
    if (openMenu === kind) {
      setOpenMenu(null);
      return;
    }
    const btn = kind === 'theme' ? themeBtnRef.current : modeBtnRef.current;
    if (btn) {
      const rect = btn.getBoundingClientRect();
      const menuWidth = Math.min(288, window.innerWidth - 16);
      const clampedLeft = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8));
      const topLimit = isFoldedLayout
        ? foldable.topHeightPx ?? Math.round(window.innerHeight * 0.5)
        : window.innerHeight;
      const openUpward = isFoldedLayout ? rect.top > topLimit * 0.42 : rect.top > window.innerHeight * 0.42;
      if (openUpward) {
        const minBottomForTopScreen = isFoldedLayout
          ? Math.max(8, window.innerHeight - topLimit + 8)
          : 8;
        setMenuPos({
          left: clampedLeft,
          bottom: Math.max(minBottomForTopScreen, window.innerHeight - rect.top + 8),
        });
      } else {
        setMenuPos({
          left: clampedLeft,
          top: Math.max(8, Math.min(rect.bottom + 8, topLimit - 140)),
        });
      }
    }
    setOpenMenu(kind);
  };

  const handleConfirmDeleteMap = async () => {
    sounds.playErase();
    if (map.id) {
      await deleteMapFromEverywhere(map.id);
    }
    setShowDeleteMapModal(false);
    musicPlayer.stop();
    setMusicPreviewPlaying(false);
    onExit();
  };

  // Handle Publish to Cloud
  const handlePublish = async () => {
    sounds.playClick();
    if (isLocalAccountMode() || map.localOnly) {
      setPublishNotice('Local accounts cannot publish maps to the cloud. Make your account public in Settings first.');
      sounds.playSpikeDeath();
      return;
    }
    if (isPlaceholderOrMissingTitle(map.title, 'map')) {
      setPendingActionAfterName('publish');
      setNameModalInput('');
      setNameModalError('');
      setShowNameModal(true);
      return;
    }
    const cleanTitle = map.title.trim();

    const censorCheck = checkMapTitleCensor(cleanTitle);
    if (!censorCheck.allowed) {
      setPublishNotice('Cannot publish: that map name contains inappropriate language. Please choose another name.');
      setActiveTab('settings');
      sounds.playSpikeDeath();
      return;
    }

    // Verification check
    if (!map.verified) {
      setPublishNotice('Beat your map from start to goal before publishing! Click "Verify".');
      sounds.playSpikeDeath();
      return;
    }

    const hasFlag = map.elements.some((e) => e.type === 'flag' || e.type === 'coinvault');
    if (!hasFlag) {
      setPublishNotice('Your map needs a Checkered Flag or Coin Vault at the end so players can finish it!');
      sounds.playSpikeDeath();
      return;
    }

    const starCoinCount = map.elements.filter((e) => e.type === 'starcoin').length;
    if (starCoinCount > 0 && starCoinCount !== 3) {
      setPublishNotice(
        `Maps with Star Coins must have exactly 3 Star Coins (currently ${starCoinCount}/3).`
      );
      sounds.playSpikeDeath();
      return;
    }

    const spawnTrapMsg = findSpawnTrapIssue(map.elements);
    if (spawnTrapMsg) {
      setPublishNotice(spawnTrapMsg);
      sounds.playSpikeDeath();
      return;
    }

    setIsPublishing(true);
    setPublishNotice(null);

    try {
      const mapToPublish = prepareMapWithCollaborators({
        ...map,
        id: map.id || generateMapId(),
        title: cleanTitle,
      });
      const res = await publishMapToCloud(mapToPublish);
      setPublishedId(res.mapId);
      setMap(mapToPublish);
      if (res.queued) {
        prevQueuedRef.current = true;
        setIsQueuedForPublish(true);
        sounds.playClick();
        setPublishNotice(
          `Offline right now — "${mapToPublish.title}" is saved locally and waiting for internet to publish (${res.mapId}).`
        );
      } else {
        prevQueuedRef.current = false;
        setIsQueuedForPublish(false);
        sounds.playVictory();
        setPublishNotice(`Published to cloud with ID: ${res.mapId}`);
      }
    } catch (err) {
      setPublishNotice(
        err instanceof Error && err.message.toLowerCase().includes('inappropriate')
          ? err.message
          : 'Saved to your local storage!'
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handleConfirmMapName = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = nameModalInput.trim();
    if (isPlaceholderOrMissingTitle(clean, 'map')) {
      setNameModalError('Please enter a unique name for your map!');
      sounds.playSpikeDeath();
      return;
    }
    const censorCheck = checkMapTitleCensor(clean);
    if (!censorCheck.allowed) {
      setNameModalError('That map name contains inappropriate language. Please choose another name.');
      sounds.playSpikeDeath();
      return;
    }
    sounds.playClick();
    const updatedMap = prepareMapWithCollaborators({
      ...map,
      id: map.id || generateMapId(),
      title: clean,
    });
    setMap(updatedMap);
    saveLocalMap(updatedMap);
    if (isSharedActive) {
      saveCollabDraftToCloud(updatedMap, {
        revision: localRevisionRef.current || 1,
        updatedById: myCreatorId,
        updatedByName: avatarRef.current.name || 'Creator',
      }).catch(() => {});
    }
    emitMetaPatch({ title: clean });
    setShowNameModal(false);
    setNameModalError('');

    if (pendingActionAfterName === 'save') {
      sounds.playVictory();
      setPublishNotice(`Map "${clean}" saved to device!`);
    } else if (pendingActionAfterName === 'verify') {
      const hasFlag = updatedMap.elements.some((el) => el.type === 'flag' || el.type === 'coinvault');
      if (!hasFlag) {
        setPublishNotice('Your map needs a Checkered Flag or Coin Vault at the end so players can finish it!');
        sounds.playSpikeDeath();
        return;
      }
      const starCoinCount = updatedMap.elements.filter((el) => el.type === 'starcoin').length;
      if (starCoinCount > 0 && starCoinCount !== 3) {
        setPublishNotice(
          `Maps with Star Coins must have exactly 3 Star Coins (currently ${starCoinCount}/3).`
        );
        sounds.playSpikeDeath();
        return;
      }
      const spawnTrapMsg = findSpawnTrapIssue(updatedMap.elements);
      if (spawnTrapMsg) {
        setPublishNotice(spawnTrapMsg);
        sounds.playSpikeDeath();
        return;
      }
      musicPlayer.stop();
      setMusicPreviewPlaying(false);
      onTestPlay(updatedMap, true);
    } else if (pendingActionAfterName === 'publish') {
      handlePublish();
    }
    setPendingActionAfterName(null);
  };

  // Handle Import .cag
  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rawImported = await importMapFromCagFile(file);
      const imported: GameMap = isCensoredMapTitle(rawImported.title)
        ? { ...rawImported, title: censorMapTitleForDisplay(rawImported.title, 'Untitled Map') }
        : rawImported;
      pushUndoSnapshot();
      setMap(imported);
      emitFullSync(imported);
      setSelectedElemId(null);
      sounds.playVictory();
      setPublishNotice(`Loaded map: "${imported.title}" successfully!`);
    } catch (err) {
      setPublishNotice(err instanceof Error ? err.message : 'Invalid .cag file');
    }
  };

  const getShareLink = () => {
    const id = publishedId || map.id;
    return `${window.location.origin}${window.location.pathname}#/play/${id}`;
  };

  const getCollabEditLink = () => {
    return `${window.location.origin}${getMapEditPath(map.id)}`;
  };

  const openShareModal = () => {
    sounds.playClick();
    setShareStep(isSharedActive ? 'lookup' : 'private');
    setShareUsernameInput('');
    setShareFoundUser(null);
    setShareLookupError(null);
    setShareSuccessMsg(null);
    setShowShareModal(true);
  };

  useEffect(() => {
    if (!showShareModal || shareStep !== 'lookup') return;
    const clean = shareUsernameInput.trim();
    if (!clean) {
      setShareFoundUser(null);
      setShareLookupLoading(false);
      return;
    }
    let cancelled = false;
    setShareLookupLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const found = await lookupUserAvatarByUsername(clean);
        if (cancelled) return;
        if (found) {
          setShareFoundUser(found);
        } else {
          const normalizedId = clean.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'player';
          setShareFoundUser({
            id: normalizedId,
            name: clean,
            avatar: {
              name: clean,
              color: '#38bdf8',
              eyeStyle: 'normal',
              hat: 'none',
              trail: 'none',
            },
          });
        }
        setShareLookupError(null);
      } catch {
        if (!cancelled) {
          setShareFoundUser(null);
        }
      } finally {
        if (!cancelled) {
          setShareLookupLoading(false);
        }
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [showShareModal, shareStep, shareUsernameInput]);

  const handleLookupShareUsername = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = shareUsernameInput.trim();
    if (!clean) {
      setShareLookupError('Type a username first.');
      setShareFoundUser(null);
      return;
    }
    setShareLookupLoading(true);
    setShareLookupError(null);
    setShareSuccessMsg(null);
    try {
      const found = await lookupUserAvatarByUsername(clean);
      if (found) {
        setShareFoundUser(found);
      } else {
        const normalizedId = clean.toLowerCase().replace(/[^a-z0-9_-]/g, '_') || 'player';
        setShareFoundUser({
          id: normalizedId,
          name: clean,
          avatar: {
            name: clean,
            color: '#38bdf8',
            eyeStyle: 'normal',
            hat: 'none',
            trail: 'none',
          },
        });
      }
    } catch {
      setShareLookupError('Could not look up that user right now.');
      setShareFoundUser(null);
    } finally {
      setShareLookupLoading(false);
    }
  };

  const handleConfirmShareWithUser = async () => {
    if (!shareFoundUser) return;
    if (isLocalAccountMode() || map.localOnly) {
      setShareLookupError('Local accounts cannot share maps. Make your account public in Settings first.');
      sounds.playSpikeDeath();
      return;
    }
    setIsSharingWithUser(true);
    setShareLookupError(null);
    sounds.playClick();
    try {
      const prepared = prepareMapWithCollaborators(map);
      const { collaborators, collaboratorIds, session } = await shareMapWithUser(
        prepared,
        avatar,
        shareFoundUser,
        collabScope
      );
      const nextRev = Math.max(localRevisionRef.current + 1, session?.revision || 1);
      localRevisionRef.current = nextRev;
      const updated: GameMap = {
        ...prepared,
        collaborators,
        collaboratorIds,
        isSharedCollab: true,
      };
      setMap(updated);
      saveLocalMap(updated);
      emitMetaPatch({ collaborators, collaboratorIds, isSharedCollab: true });
      setCollabSession(
        session || {
          mapId: updated.id,
          scope: collabScope,
          ownerId: updated.authorId || myCreatorId,
          ownerName: updated.authorName || avatar.name || 'Creator',
          isShared: true,
          collaborators,
          collaboratorIds,
          title: updated.title,
          description: updated.description,
          difficulty: updated.difficulty,
          theme: updated.theme,
          gameMode: updated.gameMode || 'classic',
          disableBottomDeathLine: Boolean(updated.disableBottomDeathLine),
          elements: updated.elements,
          cursors: {},
          revision: nextRev,
          updatedById: myCreatorId,
          updatedByName: avatar.name || 'Creator',
          updatedAt: new Date().toISOString(),
        }
      );
      sounds.playVictory();
      setShareSuccessMsg(`Shared with ${shareFoundUser.name}`);
      setShareFoundUser(null);
      setShareUsernameInput('');
    } catch (err: any) {
      setShareLookupError(
        err?.message || 'Could not share right now. Check connection and try again.'
      );
    } finally {
      setIsSharingWithUser(false);
    }
  };

  const copyTextSafely = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleEnableAndCopyCollabLink = async () => {
    if (isLocalAccountMode() || map.localOnly) {
      setShareLookupError('Local accounts cannot share maps. Make your account public in Settings first.');
      sounds.playSpikeDeath();
      return;
    }
    setIsTogglingLinkShare(true);
    setShareLookupError(null);
    sounds.playClick();
    try {
      const prepared = prepareMapWithCollaborators({
        ...map,
        isSharedCollab: true,
        linkEditEnabled: true,
      });
      const { collaborators, collaboratorIds, session } = await enableCollabLinkSharing(
        prepared,
        avatar
      );
      const nextRev = Math.max(localRevisionRef.current + 1, session?.revision || 1);
      localRevisionRef.current = nextRev;
      const updated: GameMap = {
        ...prepared,
        collaborators,
        collaboratorIds,
        isSharedCollab: true,
        linkEditEnabled: true,
      };
      setMap(updated);
      saveLocalMap(updated);
      emitMetaPatch({ collaborators, collaboratorIds, isSharedCollab: true, linkEditEnabled: true });
      setCollabSession(
        session || {
          mapId: updated.id,
          scope: collabScope,
          ownerId: updated.authorId || myCreatorId,
          ownerName: updated.authorName || avatar.name || 'Creator',
          isShared: true,
          linkEditEnabled: true,
          collaborators,
          collaboratorIds,
          title: updated.title,
          description: updated.description,
          difficulty: updated.difficulty,
          theme: updated.theme,
          gameMode: updated.gameMode || 'classic',
          disableBottomDeathLine: Boolean(updated.disableBottomDeathLine),
          elements: updated.elements,
          cursors: {},
          revision: nextRev,
          updatedById: myCreatorId,
          updatedByName: avatar.name || 'Creator',
          updatedAt: new Date().toISOString(),
        }
      );
      await copyTextSafely(getCollabEditLink());
      sounds.playVictory();
      setCopiedCollabLink(true);
      setShareSuccessMsg('Live edit link enabled and copied!');
      window.setTimeout(() => setCopiedCollabLink(false), 2500);
    } catch (err: any) {
      setShareLookupError(
        err?.message || 'Could not enable live edit link. Check connection and try again.'
      );
    } finally {
      setIsTogglingLinkShare(false);
    }
  };

  const handleDisableLinkSharing = async () => {
    setIsTogglingLinkShare(true);
    setShareLookupError(null);
    try {
      await disableCollabLinkSharing(map);
      setMap((prev) => ({ ...prev, linkEditEnabled: false }));
      emitMetaPatch({ linkEditEnabled: false });
      setCollabSession((prev) => (prev ? { ...prev, linkEditEnabled: false } : prev));
      setShareSuccessMsg('Link editing turned off. Only invited collaborators can edit.');
    } catch {
      setShareLookupError('Could not update link sharing setting.');
    } finally {
      setIsTogglingLinkShare(false);
    }
  };

  const copyShareLink = () => {
    navigator.clipboard.writeText(getShareLink());
    sounds.playCoin();
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const GAME_MODE_LIST: { id: MapGameMode; label: string; desc: string; dot: string }[] = [
    { id: 'classic', label: 'Classic Flag', desc: 'Reach the flag to clear', dot: 'bg-emerald-400' },
    { id: 'coin_hunt', label: 'Coin Vault Hunt', desc: 'Collect all coins to unlock vault', dot: 'bg-amber-400' },
    { id: 'speed_trial', label: 'Speed Trial', desc: 'Beat the level before time runs out', dot: 'bg-cyan-400' },
    { id: 'hardcore', label: 'One-Life Hardcore', desc: 'No checkpoints; death resets all', dot: 'bg-rose-400' },
    { id: 'low_gravity', label: 'Low Gravity', desc: 'Floatier moon-physics jumps', dot: 'bg-violet-400' },
  ];

  const BUILTIN_THEMES: { name: string; color: string }[] = [
    { name: 'Grassland', color: '#22c55e' },
    { name: 'Spring', color: '#ec4899' },
    { name: 'Fall', color: '#d97706' },
    { name: 'Cubio', color: '#a855f7' },
    { name: 'Thanksgiving', color: '#b45309' },
    { name: 'Christmas', color: '#dc2626' },
    { name: 'Halloween', color: '#f97316' },
    { name: 'Volcano', color: '#ef4444' },
    { name: 'Cyber', color: '#22d3ee' },
    { name: 'Underground', color: '#a8a29e' },
    { name: 'Cosmic', color: '#a855f7' },
    { name: 'New World', color: '#ec4899' },
    { name: 'Paper', color: '#cbd5e1' },
    { name: 'Retro', color: '#9bbc0f' },
    { name: 'Moon Light Hills', color: '#1e3a8a' },
  ];

  const canUseMoonLightHills = canUseMoonLightHillsTheme(avatar?.name, getMyCreatorId());

  const activeModeObj = GAME_MODE_LIST.find((m) => m.id === (map.gameMode || 'classic')) || GAME_MODE_LIST[0];

  const selectTheme = (chosen: string) => {
    if (isMoonLightHillsTheme(chosen) && !canUseMoonLightHills) {
      setPublishNotice('Moon Light Hills is a Developer Theme and can only be used by the game devs (Adrian_ and Cubio).');
      setOpenMenu(null);
      return;
    }
    if (!isThemeAllowedInEditor(chosen) && map.theme !== chosen) {
      const evId = getEventIdForTheme(chosen);
      const ev = evId ? getEventStatus(evId) : null;
      setPublishNotice(
        ev
          ? `${ev.name} theme is closed right now (${ev.dateRangeLabel}). Check /Schedule.`
          : 'This seasonal event theme is closed right now. Check /Schedule.'
      );
      setOpenMenu(null);
      return;
    }
    pushUndoSnapshot();
    sounds.playClick();
    const isBuiltin = (BUILTIN_THEME_NAMES as readonly string[]).includes(chosen);
    if (isBuiltin) {
      triggerThemeFlipTransition(chosen, undefined);
      setMap((prev) => ({ ...prev, theme: chosen as ThemeType, customTheme: undefined }));
      emitMetaPatch({ theme: chosen as ThemeType, customTheme: undefined });
    } else {
      const matchedAddonTheme = addonThemes.find((at) => at.name === chosen);
      const resolvedCustom =
        matchedAddonTheme || (mapRef.current.customTheme?.name === chosen ? mapRef.current.customTheme : undefined);
      triggerThemeFlipTransition(chosen, resolvedCustom);
      setMap((prev) => ({
        ...prev,
        theme: chosen as ThemeType,
        customTheme: resolvedCustom,
      }));
      emitMetaPatch({ theme: chosen as ThemeType, customTheme: resolvedCustom });
    }
    setOpenMenu(null);
  };

  const addThemeZone = () => {
    pushUndoSnapshot();
    sounds.playClick();
    const canvasEl = canvasRef.current;
    const viewCenterX = canvasEl ? (canvasEl.width * 0.5 - pan.x) / zoom : 480;
    const existing = map.themeZones || [];
    const maxExistingX = existing.reduce((mx, z) => Math.max(mx, z.x), -Infinity);
    const nextX =
      existing.length === 0
        ? snap(viewCenterX)
        : snap(Math.max(viewCenterX, maxExistingX + 320));

    const currentPrimary = map.theme || 'Grassland';
    const nextDefaultTheme =
      currentPrimary === 'Grassland'
        ? 'Volcano'
        : currentPrimary === 'Volcano'
        ? 'Cyber'
        : 'Grassland';

    const newZone: ThemeZone = {
      id: `tz_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      x: nextX,
      fadeWidth: 320,
      theme: nextDefaultTheme,
    };

    const nextZones = [...(mapRef.current.themeZones || []), newZone];
    setMap((prev) => ({
      ...prev,
      verified: false,
      themeZones: nextZones,
    }));
    emitMetaPatch({ themeZones: nextZones, verified: false });
  };

  const updateThemeZone = (zoneId: string, partial: Partial<ThemeZone>) => {
    if (partial.theme && isMoonLightHillsTheme(partial.theme) && !canUseMoonLightHills) {
      setPublishNotice('Moon Light Hills is a Developer Theme and can only be used by the game devs (Adrian_ and Cubio).');
      return;
    }
    const computeNextZones = (zones: ThemeZone[] | undefined) =>
      (zones || []).map((z) => {
        if (z.id !== zoneId) return z;
        const updated = { ...z, ...partial };
        if (partial.theme) {
          const isBuiltin = (BUILTIN_THEME_NAMES as readonly string[]).includes(partial.theme);
          if (isBuiltin) {
            updated.customTheme = undefined;
          } else {
            const matched = addonThemes.find((at) => at.name === partial.theme);
            updated.customTheme = matched || (map.customTheme?.name === partial.theme ? map.customTheme : undefined);
          }
        }
        return updated;
      });
    const nextZones = computeNextZones(mapRef.current.themeZones);
    setMap((prev) => ({
      ...prev,
      verified: false,
      themeZones: computeNextZones(prev.themeZones),
    }));
    emitMetaPatch({ themeZones: nextZones, verified: false });
  };

  const removeThemeZone = (zoneId: string) => {
    pushUndoSnapshot();
    sounds.playErase();
    const nextZones = (mapRef.current.themeZones || []).filter((z) => z.id !== zoneId);
    setMap((prev) => ({
      ...prev,
      verified: false,
      themeZones: prev.themeZones?.filter((z) => z.id !== zoneId),
    }));
    emitMetaPatch({ themeZones: nextZones, verified: false });
  };

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-neutral-950 text-white select-none">
      {/* Hardware Hinge Crease Spacer / Divider (Foldable L-Shape Mode only) */}
      {isFoldedLayout && (
        <div
          style={foldable.hingeHeightPx > 0 ? { height: `${foldable.hingeHeightPx}px` } : undefined}
          className={`order-2 shrink-0 w-full ${
            foldable.hingeHeightPx > 0
              ? 'backdrop-blur-2xl bg-slate-950/90 border-y border-white/15'
              : 'h-px bg-white/25'
          }`}
        />
      )}

      {/* Condensed Adaptive Horizontally-Scrollable Top Bar (moves above lower deck in Foldable L-Shape Mode) */}
      <header
        className={`w-full backdrop-blur-2xl bg-slate-950/75 z-30 shrink-0 ${
          isFoldedLayout ? 'order-3 border-b border-white/15' : 'border-b border-white/15'
        }`}
      >
        <div
          ref={toolbarScrollRef}
          onWheel={(e) => {
            if (toolbarScrollRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
              toolbarScrollRef.current.scrollLeft += e.deltaY;
            }
          }}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 overflow-x-auto"
        >
          <button
            onClick={() => {
              sounds.playClick();
              if (computeMapContentSignature(map) !== initialContentSignatureRef.current) {
                const prepared = prepareMapWithCollaborators(map);
                saveLocalMap(prepared);
                if (isSharedActive) {
                  saveCollabDraftToCloud(prepared, {
                    revision: localRevisionRef.current || 1,
                    updatedById: myCreatorId,
                    updatedByName: avatarRef.current.name || 'Creator',
                  }).catch(() => {});
                }
              }
              leaveCollabSession();
              musicPlayer.stop();
              setMusicPreviewPlaying(false);
              onExit();
            }}
            className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 text-neutral-200 hover:text-white text-xs font-bold border border-white/15 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>

          <div className="h-4 w-px bg-white/15 shrink-0" />

          <input
            type="text"
            value={map.title}
            maxLength={40}
            onChange={(e) => {
              const val = e.target.value;
              setMap((prev) => ({ ...prev, title: val }));
              if (!isCensoredMapTitle(val)) {
                emitMetaPatch({ title: val });
              }
            }}
            placeholder="Map Name..."
            className={`shrink-0 w-28 sm:w-40 font-bold text-xs text-white px-2.5 py-1.5 rounded-xl backdrop-blur-md border transition focus:outline-none ${
              isCensoredMapTitle(map.title)
                ? 'border-rose-400/90 bg-rose-950/40 focus:border-rose-300'
                : isPlaceholderOrMissingTitle(map.title, 'map')
                ? 'border-amber-400/70 bg-amber-950/30 placeholder-amber-300/70'
                : 'bg-white/10 border-white/15 focus:border-indigo-400'
            }`}
          />

          {map.isAiGenerated && (
            <span className="shrink-0 px-2 py-0.5 rounded-full backdrop-blur-md bg-violet-500/25 border border-violet-400/40 text-violet-200 text-[10px] font-black uppercase flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              AI
            </span>
          )}

          {map.remixedFrom && (
            <span
              title={`Remixed from ${map.remixedFrom.title} by ${map.remixedFrom.authorName}`}
              className="shrink-0 px-2 py-0.5 rounded-full backdrop-blur-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-black uppercase"
            >
              Remix
            </span>
          )}

          {map.verified && (
            <span
              title="Verified map"
              className="shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-bold"
            >
              <CheckCircle2 className="w-3 h-3" />
              <span className="hidden md:inline">Verified</span>
            </span>
          )}

          {/* Theme Button ("Theme" -> click to view active & switch) */}
          <button
            ref={themeBtnRef}
            onClick={() => toggleToolbarMenu('theme')}
            title={`Active Theme: ${map.theme || 'Grassland'}`}
            className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl backdrop-blur-md border text-xs font-bold transition cursor-pointer ${
              openMenu === 'theme'
                ? 'bg-indigo-500/30 border-indigo-400 text-white'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-neutral-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5 text-indigo-300" />
            <span>Theme</span>
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>

          {/* Mode Button ("Mode" -> click to view active & switch) */}
          <button
            ref={modeBtnRef}
            onClick={() => toggleToolbarMenu('mode')}
            title={`Active Mode: ${activeModeObj.label}`}
            className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl backdrop-blur-md border text-xs font-bold transition cursor-pointer ${
              openMenu === 'mode'
                ? 'bg-amber-500/25 border-amber-400 text-white'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-neutral-100'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 text-amber-300" />
            <span>Mode</span>
            <ChevronDown className="w-3 h-3 opacity-75" />
          </button>

          {/* Editor Layout Chooser Button */}
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setShowLayoutPicker(true);
            }}
            title="Choose Editor Layout"
            className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-neutral-100 transition cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-cyan-300" />
            <span>Layout</span>
          </button>

          {/* Cubio.ai Change Level Button */}
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setGameAiEditError(null);
              setShowGameAiEditModal(true);
            }}
            title="Change or expand this level with Cubio.ai"
            className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/35 text-xs font-bold text-violet-100 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-300" />
            <span>Cubio.ai</span>
          </button>

          {/* Undo & Redo */}
          <button
            type="button"
            onClick={undoAction}
            disabled={historyCounts.undo === 0}
            title="Undo (Ctrl+Z)"
            className="shrink-0 p-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 disabled:opacity-40 text-neutral-100 border border-white/15 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redoAction}
            disabled={historyCounts.redo === 0}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
            className="shrink-0 p-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 disabled:opacity-40 text-neutral-100 border border-white/15 transition cursor-pointer disabled:cursor-not-allowed"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-white/15 shrink-0" />

          {/* Practice Play */}
          {(() => {
            const persistViewport = () => {
              try {
                sessionStorage.setItem(
                  `cag_editor_viewport_v1_${map.id}`,
                  JSON.stringify({
                    pan: panRef.current,
                    zoom: zoomRef.current,
                    selectedTool: selectedToolRef.current,
                  })
                );
              } catch {}
            };

            const launchPractice = () => {
              sounds.playClick();
              persistViewport();
              const prepared = prepareMapWithCollaborators(map);
              if (isSharedActive) {
                saveCollabDraftToCloud(prepared, {
                  revision: localRevisionRef.current || 1,
                  updatedById: myCreatorId,
                  updatedByName: avatarRef.current.name || 'Creator',
                }).catch(() => {});
              }
              musicPlayer.stop();
              setMusicPreviewPlaying(false);
              onTestPlay(prepared, false);
            };

            const launchVerify = () => {
              if (map.verified) {
                launchPractice();
                return;
              }
              if (isPlaceholderOrMissingTitle(map.title, 'map')) {
                sounds.playClick();
                setPublishNotice(null);
                setPendingActionAfterName('verify');
                setNameModalInput('');
                setNameModalError('');
                setShowNameModal(true);
                return;
              }
              const cleanTitle = map.title.trim();
              const censorCheck = checkMapTitleCensor(cleanTitle);
              if (!censorCheck.allowed) {
                sounds.playSpikeDeath();
                setPublishNotice('Please rename your map! That map name contains inappropriate language.');
                setActiveTab('settings');
                return;
              }
              const starCoinCount = map.elements.filter((e) => e.type === 'starcoin').length;
              if (starCoinCount > 0 && starCoinCount !== 3) {
                sounds.playSpikeDeath();
                setPublishNotice(
                  `Maps with Star Coins must have exactly 3 Star Coins (currently ${starCoinCount}/3).`
                );
                return;
              }
              const spawnTrapMsg = findSpawnTrapIssue(map.elements);
              if (spawnTrapMsg) {
                sounds.playSpikeDeath();
                setPublishNotice(spawnTrapMsg);
                return;
              }
              sounds.playClick();
              persistViewport();
              const prepared = prepareMapWithCollaborators({ ...map, title: cleanTitle });
              if (isSharedActive) {
                saveCollabDraftToCloud(prepared, {
                  revision: localRevisionRef.current || 1,
                  updatedById: myCreatorId,
                  updatedByName: avatarRef.current.name || 'Creator',
                }).catch(() => {});
              }
              musicPlayer.stop();
              setMusicPreviewPlaying(false);
              onTestPlay(prepared, true);
            };

            launchPracticeRef.current = launchPractice;
            launchVerifyRef.current = launchVerify;

            return (
              <>
                <button
                  onClick={launchPractice}
                  data-tour="editor-practice"
                  title="Quick Practice Test (F5 or Ctrl+Enter)"
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 text-neutral-100 text-xs font-bold border border-white/15 transition cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-sky-300" />
                  <span>Practice</span>
                </button>

                {/* Verify button ONLY shown when unverified (never Re-Verify Run) */}
                {!map.verified && (
                  <button
                    onClick={launchVerify}
                    data-tour="editor-verify"
                    title="Beat the map once to verify for publishing (Shift+Enter)"
                    className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/90 hover:bg-amber-400 text-slate-950 text-xs font-black transition cursor-pointer shadow"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Verify</span>
                  </button>
                )}
              </>
            );
          })()}

          {/* Publish to Cloud (queues offline until internet returns; blocked on local accounts) */}
          {(() => {
            const localBlocked = isLocalAccountMode() || Boolean(map.localOnly);
            return (
              <button
                onClick={handlePublish}
                data-tour="editor-publish"
                disabled={isPublishing}
                title={
                  localBlocked
                    ? 'Local accounts cannot publish maps. Make your account public in Settings first.'
                    : isCensoredMapTitle(map.title)
                    ? 'Rename your map to remove inappropriate language before publishing'
                    : !map.verified
                    ? 'Verify your map first to publish'
                    : !isOnline
                    ? 'Offline: click Publish to save locally and wait for internet to publish'
                    : 'Publish map to community cloud'
                }
                className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow ${
                  localBlocked
                    ? 'backdrop-blur-md bg-white/10 text-neutral-300 border border-white/20 cursor-not-allowed'
                    : isCensoredMapTitle(map.title)
                    ? 'backdrop-blur-md bg-rose-500/20 text-rose-200 border border-rose-400/50 cursor-pointer'
                    : isQueuedForPublish
                    ? 'backdrop-blur-md bg-amber-500/25 hover:bg-amber-500/35 text-amber-100 border border-amber-300/60 cursor-pointer'
                    : map.verified
                    ? 'backdrop-blur-md bg-indigo-600/85 hover:bg-indigo-500 text-white border border-indigo-400/40 cursor-pointer'
                    : 'backdrop-blur-md bg-white/5 text-neutral-400 border border-white/10 cursor-not-allowed'
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {localBlocked
                    ? 'Local Only'
                    : isPublishing
                    ? 'Publishing...'
                    : isQueuedForPublish
                    ? 'Waiting for Net'
                    : !isOnline && map.verified
                    ? 'Queue Publish'
                    : 'Publish'}
                </span>
              </button>
            );
          })()}

          {/* Import .cag */}
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Import an existing .cag map file"
            className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 text-neutral-200 text-xs font-bold border border-white/15 transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-indigo-300" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".cag,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          {/* Package Custom Props & Theme into Add-on */}
          {extractPackagableContentFromMap(map).hasContent && (
            <button
              onClick={() => {
                sounds.playClick();
                setPackageAddonTitle(`${map.title.trim() || 'Custom Map'} Add-on`);
                setPackageAddonDesc(
                  map.isAiGenerated
                    ? `Custom objects and theme coded by Cubio.ai in "${map.title.trim() || 'AI Map'}".`
                    : `Custom blocks and theme packaged from "${map.title.trim() || 'My Map'}".`
                );
                setPackageMapError(null);
                setPackagedMapAddonResult(null);
                setShowPackageAddonModal(true);
              }}
              title="Package custom props and theme from this map into an add-on"
              className="shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-violet-600/75 hover:bg-violet-500 text-white text-xs font-bold border border-violet-400/40 transition cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Add-on</span>
            </button>
          )}

          {/* Delete Map */}
          <button
            onClick={() => setShowDeleteMapModal(true)}
            title="Delete this map"
            className="shrink-0 p-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-rose-500/25 text-neutral-300 hover:text-rose-300 border border-white/15 hover:border-rose-400/40 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Blurred Transparent Glass Theme Popover */}
      {openMenu === 'theme' && (
        <div
          ref={popoverRef}
          data-gamepad-scope="true"
          data-foldable-popover="true"
          style={{
            left: menuPos.left,
            ...(menuPos.bottom !== undefined ? { bottom: menuPos.bottom } : { top: menuPos.top }),
          }}
          className="fixed z-50 w-72 max-w-[calc(100vw-16px)] max-h-[calc(100dvh-20px)] overflow-y-auto rounded-2xl backdrop-blur-2xl bg-slate-900/80 border border-white/20 shadow-2xl p-2.5 text-white"
        >
          <div className="px-2 py-1.5 mb-1.5 rounded-xl bg-white/10 border border-white/10 flex items-center justify-between text-xs">
            <span className="text-neutral-300 font-semibold">Active Theme</span>
            <span className="font-black text-indigo-300 truncate max-w-[145px]">
              {map.theme || 'Grassland'}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto space-y-1 pr-0.5">
            {BUILTIN_THEMES.filter((t) => isThemeAllowedInEditor(t.name) || (map.theme || 'Grassland') === t.name).map((t) => {
              const isActive = (map.theme || 'Grassland') === t.name;
              const isMoonLightOption = t.name === 'Moon Light Hills';
              const eventId = getEventIdForTheme(t.name);
              const eventClosedButExisting = Boolean(eventId && !isThemeAllowedInEditor(t.name));
              const isLockedOption = isMoonLightOption && !canUseMoonLightHills;
              return (
                <button
                  key={t.name}
                  onClick={() => selectTheme(t.name)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-500/30 border border-indigo-400/60 text-white'
                      : isLockedOption
                      ? 'bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-neutral-400'
                      : 'hover:bg-white/10 border border-transparent text-neutral-200'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <span className="flex flex-col items-start text-left min-w-0">
                      <span className="truncate">{t.name}</span>
                      {isMoonLightOption && (
                        <span className="text-[9px] font-semibold text-sky-300/90">
                          Developer Theme · Devs only (Adrian_ &amp; Cubio)
                        </span>
                      )}
                      {eventId && !eventClosedButExisting && (
                        <span className="text-[9px] font-semibold text-amber-300/90">
                          Live Event Theme
                        </span>
                      )}
                      {eventClosedButExisting && (
                        <span className="text-[9px] font-semibold text-neutral-400">
                          Existing Map Theme (Event Ended)
                        </span>
                      )}
                    </span>
                  </span>
                  {isActive ? (
                    <Check className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                  ) : isLockedOption ? (
                    <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                  ) : null}
                </button>
              );
            })}
            {map.customTheme &&
              !BUILTIN_THEMES.some((b) => b.name === map.customTheme?.name) && (
                <button
                  onClick={() => selectTheme(map.customTheme!.name)}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    map.theme === map.customTheme.name
                      ? 'bg-violet-500/30 border border-violet-400/60 text-white'
                      : 'hover:bg-white/10 border border-transparent text-violet-200'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                      style={{ backgroundColor: map.customTheme.accentColor }}
                    />
                    <span className="truncate">{map.customTheme.name} (Custom)</span>
                  </span>
                  {map.theme === map.customTheme.name && (
                    <Check className="w-3.5 h-3.5 text-violet-300 shrink-0" />
                  )}
                </button>
              )}
            {addonThemes
              .filter((at) => at.name !== map.customTheme?.name)
              .map((at) => {
                const isActive = map.theme === at.name;
                return (
                  <button
                    key={at.id}
                    onClick={() => selectTheme(at.name)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-cyan-500/30 border border-cyan-400/60 text-white'
                        : 'hover:bg-white/10 border border-transparent text-cyan-200'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-3 h-3 rounded-full border border-white/30 shrink-0"
                        style={{ backgroundColor: at.accentColor }}
                      />
                      <span className="truncate">{at.name} (Add-on)</span>
                    </span>
                    {isActive && <Check className="w-3.5 h-3.5 text-cyan-300 shrink-0" />}
                  </button>
                );
              })}
          </div>

          {/* Multi-Theme Fade Divider Controls */}
          <div className="mt-2 pt-2 border-t border-white/15 space-y-2">
            <button
              type="button"
              onClick={addThemeZone}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 text-xs font-black transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-amber-300" />
              <span>
                {(map.themeZones?.length || 0) === 0 ? 'Add Second Theme' : 'Add Another Theme'}
              </span>
            </button>

            {map.themeZones && map.themeZones.length > 0 && (
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5">
                {map.themeZones.map((zone, idx) => (
                  <div
                    key={zone.id}
                    className="p-2 rounded-xl bg-white/5 border border-amber-400/30 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[10px] font-black text-amber-300 uppercase">
                        Zone {idx + 2} (X: {zone.x})
                      </span>
                      <button
                        type="button"
                        onClick={() => removeThemeZone(zone.id)}
                        title="Remove theme zone"
                        className="p-1 rounded-lg hover:bg-rose-500/20 text-neutral-400 hover:text-rose-300 transition cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <select
                      value={zone.theme}
                      onChange={(e) => updateThemeZone(zone.id, { theme: e.target.value })}
                      className="w-full bg-slate-950/75 border border-white/15 rounded-lg px-2 py-1 text-[11px] font-bold text-white focus:outline-none focus:border-amber-400"
                    >
                      {BUILTIN_THEMES.filter((bt) => isThemeAllowedInEditor(bt.name) || zone.theme === bt.name).map((bt) => (
                        <option
                          key={bt.name}
                          value={bt.name}
                          disabled={bt.name === 'Moon Light Hills' && !canUseMoonLightHills}
                        >
                          {bt.name === 'Moon Light Hills' ? `${bt.name} (Developer Theme — Devs Only)` : bt.name}
                        </option>
                      ))}
                      {map.customTheme &&
                        !BUILTIN_THEMES.some((b) => b.name === map.customTheme?.name) && (
                          <option value={map.customTheme.name}>{map.customTheme.name}</option>
                        )}
                      {addonThemes.map((at) => (
                        <option key={at.id} value={at.name}>
                          {at.name} (Add-on)
                        </option>
                      ))}
                    </select>
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-neutral-300">
                        <span>Fade Width</span>
                        <span className="font-mono text-amber-300">{zone.fadeWidth}px</span>
                      </div>
                      <input
                        type="range"
                        min={64}
                        max={720}
                        step={16}
                        value={zone.fadeWidth}
                        onChange={(e) =>
                          updateThemeZone(zone.id, { fadeWidth: Number(e.target.value) })
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>
                  </div>
                ))}
                <div className="text-[10px] text-amber-200/80 text-center">
                  Drag the yellow handle on the canvas to slide the blend line!
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Blurred Transparent Glass Mode Popover */}
      {openMenu === 'mode' && (
        <div
          ref={popoverRef}
          data-gamepad-scope="true"
          data-foldable-popover="true"
          style={{
            left: menuPos.left,
            ...(menuPos.bottom !== undefined ? { bottom: menuPos.bottom } : { top: menuPos.top }),
          }}
          className="fixed z-50 w-72 max-w-[calc(100vw-16px)] max-h-[calc(100dvh-20px)] overflow-y-auto rounded-2xl backdrop-blur-2xl bg-slate-900/80 border border-white/20 shadow-2xl p-2.5 text-white"
        >
          <div className="px-2 py-1.5 mb-1.5 rounded-xl bg-white/10 border border-white/10 flex items-center justify-between text-xs">
            <span className="text-neutral-300 font-semibold">Active Mode</span>
            <span className="font-black text-amber-300 truncate max-w-[145px]">
              {activeModeObj.label}
            </span>
          </div>
          <div className="space-y-1">
            {GAME_MODE_LIST.map((m) => {
              const isActive = (map.gameMode || 'classic') === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    sounds.playClick();
                    const patch: CollabMetaPatch = {
                      verified: false,
                      gameMode: m.id,
                      ...(m.id === 'speed_trial' && !mapRef.current.timeLimitSec
                        ? { timeLimitSec: 45 }
                        : {}),
                    };
                    setMap((prev) => ({
                      ...prev,
                      ...patch,
                    }));
                    emitMetaPatch(patch);
                    if (m.id !== 'speed_trial') setOpenMenu(null);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                    isActive
                      ? 'bg-amber-500/25 border border-amber-400/60 text-white'
                      : 'hover:bg-white/10 border border-transparent text-neutral-200'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${m.dot}`} />
                      <span>{m.label}</span>
                    </div>
                    <div className="text-[10px] text-neutral-400 truncate pl-3.5">{m.desc}</div>
                  </div>
                  {isActive && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                </button>
              );
            })}
          </div>
          {map.gameMode === 'speed_trial' && (
            <div className="mt-2 pt-2 border-t border-white/15 px-1">
              <div className="flex items-center justify-between text-[11px] text-cyan-200 mb-1">
                <span>Time Limit</span>
                <span className="font-mono font-bold">{map.timeLimitSec || 45}s</span>
              </div>
              <input
                type="range"
                min={15}
                max={180}
                step={5}
                value={map.timeLimitSec || 45}
                onChange={(e) => {
                  const limit = Number(e.target.value);
                  setMap((prev) => ({
                    ...prev,
                    verified: false,
                    timeLimitSec: limit,
                  }));
                  emitMetaPatch({ verified: false, timeLimitSec: limit });
                }}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>
          )}
        </div>
      )}

      {/* Live Censor Warning banner if map title contains disallowed words */}
      {isCensoredMapTitle(map.title) && (
        <div
          className={`backdrop-blur-2xl bg-rose-950/55 border-b border-rose-400/50 px-4 py-2 flex items-center justify-between text-xs text-rose-100 shrink-0 ${
            isFoldedLayout ? 'order-3' : ''
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
            <span>Map name contains inappropriate language. Choose a different name before saving, verifying, or publishing.</span>
          </div>
        </div>
      )}

      {/* Verification Notice banner if triggered */}
      {publishNotice && (
        <div
          className={`backdrop-blur-2xl bg-amber-950/60 border-b border-amber-400/40 px-4 py-2 flex items-center justify-between text-xs text-amber-100 shrink-0 ${
            isFoldedLayout ? 'order-3' : ''
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{publishNotice}</span>
          </div>
          <button
            onClick={() => setPublishNotice(null)}
            className="text-amber-300 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace (uses contents in Foldable L-Shape Mode so top half canvas sits cleanly above hinge/header/deck) */}
      <div className={isFoldedLayout ? 'contents' : 'flex flex-1 overflow-hidden relative'}>
        {/* Standard Left Sidebar OR Foldable Bottom Split Deck */}
        <div
          className={
            isFoldedLayout
              ? 'order-4 flex-1 min-h-0 w-full flex gap-2 p-2 overflow-hidden backdrop-blur-2xl bg-slate-950/75'
              : `${editorLayout === 'squares' ? 'w-48 sm:w-60 md:w-64' : 'w-44 sm:w-56 md:w-64'} border-r border-white/15 backdrop-blur-xl bg-black/60 flex flex-col shrink-0`
          }
        >
          {/* Top-Left Search Bar matching active map theme (Add items + Ctrl+F find in map) */}
          {!isFoldedLayout && (() => {
            const themeBgRgb = parseThemeRgb(
              activeEditorThemePalette.skyMid || activeEditorThemePalette.skyTop
            );
            const themeAccRgb = parseThemeRgb(activeEditorThemePalette.accentColor);
            const isLightSurface = isLightRgb(themeBgRgb);
            const fgText = isLightSurface ? '#0f172a' : '#f8fafc';
            const mutedText = isLightSurface ? 'rgba(15,23,42,0.7)' : 'rgba(248,250,252,0.72)';
            const barBg = `rgba(${themeBgRgb.r}, ${themeBgRgb.g}, ${themeBgRgb.b}, ${
              isLightSurface ? 0.56 : 0.48
            })`;
            const cardBg = isLightSurface ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.10)';
            const borderCol = `rgba(${themeAccRgb.r}, ${themeAccRgb.g}, ${themeAccRgb.b}, 0.55)`;
            const oppBox = invertThemeColorRgb(
              activeEditorThemePalette.skyMid || activeEditorThemePalette.skyTop
            );
            const clampedMatchIdx =
              matchedMapElements.length > 0
                ? ((mapSearchMatchIndex % matchedMapElements.length) +
                    matchedMapElements.length) %
                  matchedMapElements.length
                : 0;

            return (
              <div
                className="p-2 border-b backdrop-blur-2xl shrink-0 space-y-1.5 transition-colors"
                style={{
                  backgroundColor: barBg,
                  borderColor: borderCol,
                  color: fgText,
                }}
              >
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl backdrop-blur-xl border"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: borderCol,
                  }}
                >
                  <Search className="w-3.5 h-3.5 shrink-0" style={{ color: mutedText }} />
                  <input
                    ref={editorSearchInputRef}
                    type="text"
                    value={sidebarSearchQuery}
                    onChange={(e) => {
                      setSidebarSearchQuery(e.target.value);
                      setMapSearchMatchIndex(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setSidebarSearchQuery('');
                        (e.currentTarget as HTMLInputElement).blur();
                      } else if (e.key === 'Enter' && matchedMapElements.length > 0) {
                        e.preventDefault();
                        focusMapElementMatch(e.shiftKey ? clampedMatchIdx - 1 : clampedMatchIdx + (trimmedSidebarSearch && selectedElemId === matchedMapElements[clampedMatchIdx]?.id ? 1 : 0));
                      }
                    }}
                    placeholder="Search add / Ctrl+F..."
                    className="flex-1 min-w-0 bg-transparent text-[11px] font-bold focus:outline-none"
                    style={{ color: fgText }}
                  />
                  {sidebarSearchQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setSidebarSearchQuery('');
                      }}
                      className="p-0.5 rounded-md opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                      aria-label="Clear editor search"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  ) : (
                    <span
                      className="text-[9px] font-black px-1 py-0.5 rounded border shrink-0 hidden sm:inline"
                      style={{ borderColor: borderCol, color: mutedText }}
                    >
                      Ctrl+F
                    </span>
                  )}
                </div>

                {trimmedSidebarSearch.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1">
                        {(['all', 'add', 'map'] as const).map((modeKey) => {
                          const active = sidebarSearchMode === modeKey;
                          return (
                            <button
                              key={modeKey}
                              type="button"
                              onClick={() => setSidebarSearchMode(modeKey)}
                              className="px-1.5 py-0.5 rounded-lg text-[9px] font-black border transition cursor-pointer"
                              style={{
                                backgroundColor: active
                                  ? `rgba(${themeAccRgb.r}, ${themeAccRgb.g}, ${themeAccRgb.b}, 0.45)`
                                  : cardBg,
                                borderColor: active ? oppBox.css : borderCol,
                                color: fgText,
                              }}
                            >
                              {modeKey === 'all' ? 'All' : modeKey === 'add' ? 'Add' : 'In Map'}
                            </button>
                          );
                        })}
                      </div>

                      {matchedMapElements.length > 0 && (
                        <div className="flex items-center gap-1">
                          <span
                            className="text-[9px] font-black px-1.5 py-0.5 rounded-md border tabular-nums"
                            style={{
                              backgroundColor: oppBox.rgba(0.22),
                              borderColor: oppBox.css,
                              color: fgText,
                            }}
                          >
                            {clampedMatchIdx + 1}/{matchedMapElements.length}
                          </span>
                          <button
                            type="button"
                            onClick={() => focusMapElementMatch(clampedMatchIdx - 1)}
                            className="p-0.5 rounded-md border cursor-pointer"
                            style={{ backgroundColor: cardBg, borderColor: borderCol }}
                            title="Previous map match"
                          >
                            <ChevronLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => focusMapElementMatch(clampedMatchIdx + 1)}
                            className="p-0.5 rounded-md border cursor-pointer"
                            style={{ backgroundColor: cardBg, borderColor: borderCol }}
                            title="Next map match"
                          >
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      className="max-h-48 overflow-y-auto rounded-xl backdrop-blur-xl border p-1 space-y-1"
                      style={{ backgroundColor: cardBg, borderColor: borderCol }}
                    >
                      {matchedAddItems.length === 0 && matchedMapElements.length === 0 ? (
                        <div className="py-2 text-center text-[10px] font-semibold" style={{ color: mutedText }}>
                          No matching items or placed elements.
                        </div>
                      ) : (
                        <>
                          {matchedAddItems.length > 0 && (
                            <div className="space-y-0.5">
                              <div className="px-1 text-[9px] font-black uppercase tracking-wider" style={{ color: mutedText }}>
                                Add to Map ({matchedAddItems.length})
                              </div>
                              {matchedAddItems.map((res) => (
                                <button
                                  key={`search_add_${res.type}`}
                                  type="button"
                                  onClick={() => {
                                    if (res.lockedExtId) {
                                      addOfficialExtensionSync(res.lockedExtId);
                                      setDownloadedExtMap(getDownloadedExtensionsMap());
                                    }
                                    selectPaletteTool(res.type);
                                  }}
                                  className="w-full px-1.5 py-1 rounded-lg flex items-center justify-between gap-1.5 text-left transition cursor-pointer hover:brightness-110"
                                  style={{
                                    backgroundColor:
                                      selectedTool === res.type
                                        ? `rgba(${themeAccRgb.r}, ${themeAccRgb.g}, ${themeAccRgb.b}, 0.35)`
                                        : 'transparent',
                                  }}
                                >
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <ElementThumbnail
                                      type={res.type}
                                      customImg={res.customImg}
                                      size={18}
                                      themePalette={activeEditorThemePalette}
                                    />
                                    <span className="text-[10px] font-bold truncate">{res.label}</span>
                                  </div>
                                  <span
                                    className="text-[8px] font-black px-1 py-0.5 rounded border shrink-0"
                                    style={{ borderColor: borderCol }}
                                  >
                                    {res.lockedExtId ? 'Enable' : 'Use'}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}

                          {matchedMapElements.length > 0 && (
                            <div className="space-y-0.5 pt-0.5">
                              <div className="px-1 text-[9px] font-black uppercase tracking-wider" style={{ color: mutedText }}>
                                On Map ({matchedMapElements.length})
                              </div>
                              {matchedMapElements.slice(0, 20).map((el, mIdx) => {
                                const preset = paletteItemByType.get(el.type);
                                const isCurrent = mIdx === clampedMatchIdx;
                                const displayName =
                                  el.customName ||
                                  el.npcName ||
                                  (el.text ? `"${el.text.slice(0, 14)}"` : '') ||
                                  preset?.label ||
                                  el.type;
                                return (
                                  <button
                                    key={`search_map_${el.id}`}
                                    type="button"
                                    onClick={() => focusMapElementMatch(mIdx)}
                                    className="w-full px-1.5 py-1 rounded-lg flex items-center justify-between gap-1.5 text-left transition cursor-pointer border"
                                    style={{
                                      backgroundColor: isCurrent ? oppBox.rgba(0.24) : 'transparent',
                                      borderColor: isCurrent ? oppBox.css : 'transparent',
                                    }}
                                  >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <ElementThumbnail
                                        type={el.type}
                                        size={16}
                                        themePalette={activeEditorThemePalette}
                                      />
                                      <span className="text-[10px] font-bold truncate">{displayName}</span>
                                    </div>
                                    <span className="text-[9px] font-mono shrink-0" style={{ color: mutedText }}>
                                      {Math.round(el.x)},{Math.round(el.y)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Standard Mode Tab buttons */}
          {!isFoldedLayout && (
            <div data-tour="editor-palette" className="flex border-b border-white/10 backdrop-blur-md bg-white/5">
              <button
                onClick={() => setActiveTab('palette')}
                className={`flex-1 py-2 text-xs font-bold transition border-b-2 ${
                  activeTab === 'palette'
                    ? 'border-indigo-500 text-white bg-white/10'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                Palette
              </button>
              <button
                onClick={() => setActiveTab('properties')}
                className={`flex-1 py-2 text-xs font-bold transition border-b-2 ${
                  activeTab === 'properties'
                    ? 'border-indigo-500 text-white bg-neutral-800/50'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                Inspector
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={`flex-1 py-2 text-xs font-bold transition border-b-2 ${
                  activeTab === 'settings'
                    ? 'border-indigo-500 text-white bg-neutral-800/50'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                Settings
              </button>
            </div>
          )}

          {/* Tab 1: Condensed Palette (Always visible on Left side in Foldable L-Shape Mode) */}
          {(isFoldedLayout || activeTab === 'palette') && editorLayout === 'squares' && (
            <div
              className={
                isFoldedLayout
                  ? 'w-[48%] sm:w-[38%] h-full min-h-0 rounded-2xl backdrop-blur-2xl bg-white/[0.06] border border-white/15 shadow-2xl flex overflow-hidden shrink-0'
                  : 'flex-1 min-h-0 flex overflow-hidden'
              }
            >
              {/* Far-left scrollable Category & Most Recent Rail */}
              <div className="w-14 shrink-0 border-r border-white/15 backdrop-blur-xl bg-black/25 overflow-y-auto overscroll-contain p-1.5 flex flex-col gap-1.5">
                {[
                  { id: 'sq_recent', label: 'Recent', icon: Clock },
                  { id: 'sq_blocks', label: 'Blocks', icon: Square },
                  { id: 'sq_platforms', label: 'Platforms', icon: Layers },
                  { id: 'sq_hazards', label: 'Hazards', icon: AlertTriangle },
                  { id: 'sq_enemies', label: 'Enemies', icon: Skull },
                  { id: 'sq_motion', label: 'Motion', icon: Zap },
                  { id: 'sq_logic', label: 'Logic', icon: Cpu },
                  { id: 'sq_effects', label: 'Effects', icon: Sparkles },
                  { id: 'sq_goals', label: 'Goals', icon: Flag },
                  { id: 'sq_nature', label: 'Nature', icon: Trees },
                  { id: 'sq_props', label: 'Props', icon: Eye },
                  { id: 'sq_extensions', label: 'Extensions', icon: Puzzle },
                  ...(activeScheduledEvents.length > 0 ? [{ id: 'sq_events', label: 'Events', icon: Sparkles }] : []),
                  ...(addonGroups.length > 0 ? [{ id: 'sq_addons', label: 'Add-ons', icon: Package }] : []),
                  ...(pluginItems.length > 0 ? [{ id: 'sq_plugins', label: 'Plugins', icon: Wand2 }] : []),
                ].map((cat) => {
                  const CatIcon = cat.icon;
                  const isActive = activeSquareCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setActiveSquareCategory(cat.id);
                        squareSectionRefs.current[cat.id]?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                      title={cat.label}
                      className={`w-full aspect-square rounded-xl backdrop-blur-md border flex flex-col items-center justify-center gap-0.5 transition cursor-pointer shrink-0 ${
                        isActive
                          ? 'border-cyan-400/80 bg-cyan-500/25 text-white shadow-sm'
                          : 'border-white/10 bg-white/[0.05] hover:bg-white/[0.12] text-neutral-300'
                      }`}
                    >
                      <CatIcon className="w-4 h-4 shrink-0" />
                      <span className="text-[8px] font-bold leading-none truncate max-w-[44px]">
                        {cat.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Scrollable Grid of Pure Icon Squares */}
              <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain p-2 flex flex-col gap-3">
                {/* Most Recent Squares */}
                <div
                  ref={(el) => {
                    squareSectionRefs.current['sq_recent'] = el;
                  }}
                >
                  <div className="flex items-center justify-between px-0.5 mb-1.5">
                    <span className="text-[10px] font-bold text-cyan-300 uppercase tracking-wider">
                      Most Recent
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAddonHub(true)}
                      className="text-[9px] font-bold text-purple-300 hover:text-purple-200 cursor-pointer"
                      title="Open Add-on Studio"
                    >
                      Add-ons
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {recentTools
                      .map((t) => combinedPalette.find((p) => p.type === t))
                      .filter((p): p is PaletteItem => Boolean(p))
                      .map((item) => {
                        const isSelected = selectedTool === item.type;
                        return (
                          <button
                            key={`recent_${item.type}`}
                            type="button"
                            onClick={() => selectPaletteTool(item.type)}
                            title={item.label}
                            aria-label={item.label}
                            className={`aspect-square rounded-xl backdrop-blur-md border flex items-center justify-center p-1.5 transition cursor-pointer ${
                              isSelected
                                ? 'border-cyan-400/90 bg-cyan-500/25 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                                : 'border-white/12 bg-white/[0.06] hover:bg-white/[0.14]'
                            }`}
                          >
                            <ElementThumbnail type={item.type} customImg={item.customImg} size={28} themePalette={activeEditorThemePalette} />
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Expanded Granular Categories (all scrollable) */}
                {SQUARE_PALETTE_CATEGORIES.map((cat) => {
                  const catItems = cat.types
                    .map((t) => combinedPalette.find((p) => p.type === t))
                    .filter((p): p is PaletteItem => Boolean(p));
                  if (catItems.length === 0) return null;
                  return (
                    <div
                      key={cat.id}
                      ref={(el) => {
                        squareSectionRefs.current[cat.id] = el;
                      }}
                    >
                      <div className="text-[10px] font-bold text-neutral-300 uppercase tracking-wider px-0.5 mb-1.5">
                        {cat.label}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {catItems.map((item) => {
                          const isSelected = selectedTool === item.type;
                          return (
                            <button
                              key={item.type}
                              type="button"
                              data-gamepad-editor-start={isSelected ? 'true' : undefined}
                              onClick={() => selectPaletteTool(item.type)}
                              title={item.label}
                              aria-label={item.label}
                              className={`aspect-square rounded-xl backdrop-blur-md border flex items-center justify-center p-1.5 transition cursor-pointer ${
                                isSelected
                                  ? 'border-cyan-400/90 bg-cyan-500/25 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                                  : 'border-white/12 bg-white/[0.06] hover:bg-white/[0.14]'
                              }`}
                            >
                              <ElementThumbnail type={item.type} customImg={item.customImg} size={28} themePalette={activeEditorThemePalette} />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* Active Scheduled Events Icon Squares */}
                {activeScheduledEvents.length > 0 && (
                  <div
                    ref={(el) => {
                      squareSectionRefs.current['sq_events'] = el;
                    }}
                  >
                    <div className="text-[10px] font-bold text-amber-300 uppercase tracking-wider px-0.5 mb-1.5">
                      Events
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {activeScheduledEvents.flatMap((ev) =>
                        ev.props
                          .map((p) => combinedPalette.find((item) => item.type === p.type))
                          .filter((item): item is PaletteItem => Boolean(item))
                      ).map((item) => {
                        const isSelected = selectedTool === item.type;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => selectPaletteTool(item.type)}
                            title={item.label}
                            aria-label={item.label}
                            className={`aspect-square rounded-xl backdrop-blur-md border flex items-center justify-center p-1.5 transition cursor-pointer ${
                              isSelected
                                ? 'border-amber-400/90 bg-amber-500/25'
                                : 'border-white/12 bg-white/[0.06] hover:bg-white/[0.14]'
                            }`}
                          >
                            <ElementThumbnail type={item.type} size={26} themePalette={activeEditorThemePalette} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Add-ons Icon Squares */}
                {addonGroups.length > 0 && (
                  <div
                    ref={(el) => {
                      squareSectionRefs.current['sq_addons'] = el;
                    }}
                  >
                    <div className="text-[10px] font-bold text-purple-300 uppercase tracking-wider px-0.5 mb-1.5">
                      Add-ons
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {addonGroups.flatMap((g) =>
                        g.elements
                          .map((ae) => combinedPalette.find((p) => p.type === ae.id))
                          .filter((p): p is PaletteItem => Boolean(p))
                      ).map((item) => {
                        const isSelected = selectedTool === item.type;
                        return (
                          <button
                            key={item.type}
                            type="button"
                            onClick={() => selectPaletteTool(item.type)}
                            title={item.label}
                            aria-label={item.label}
                            className={`aspect-square rounded-xl backdrop-blur-md border flex items-center justify-center p-1.5 transition cursor-pointer ${
                              isSelected
                                ? 'border-purple-400/90 bg-purple-500/25'
                                : 'border-white/12 bg-white/[0.06] hover:bg-white/[0.14]'
                            }`}
                          >
                            <ElementThumbnail type={item.type} customImg={item.customImg} size={26} themePalette={activeEditorThemePalette} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Plugins Icon Squares */}
                {pluginItems.length > 0 && (
                  <div
                    ref={(el) => {
                      squareSectionRefs.current['sq_plugins'] = el;
                    }}
                  >
                    <div className="text-[10px] font-bold text-sky-300 uppercase tracking-wider px-0.5 mb-1.5">
                      Plugins
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {pluginItems
                        .map(({ item: pi }) => combinedPalette.find((p) => p.type === pi.id))
                        .filter((p): p is PaletteItem => Boolean(p))
                        .map((item) => {
                          const isSelected = selectedTool === item.type;
                          return (
                            <button
                              key={item.type}
                              type="button"
                              onClick={() => selectPaletteTool(item.type)}
                              title={item.label}
                              aria-label={item.label}
                              className={`aspect-square rounded-xl backdrop-blur-md border flex items-center justify-center p-1.5 transition cursor-pointer ${
                                isSelected
                                  ? 'border-sky-400/90 bg-sky-500/25'
                                  : 'border-white/12 bg-white/[0.06] hover:bg-white/[0.14]'
                              }`}
                            >
                              <ElementThumbnail type={item.type} customImg={item.customImg} size={26} themePalette={activeEditorThemePalette} />
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Official Extensions Squares */}
                <div
                  ref={(el) => {
                    squareSectionRefs.current['sq_extensions'] = el;
                  }}
                >
                  <div className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider px-0.5 mb-1.5">
                    Official Extensions
                  </div>
                  <div className="flex flex-col gap-2">
                    {OFFICIAL_EXTENSIONS.map((ext) => {
                      const hasPack = Boolean(downloadedExtMap[ext.id]);
                      const busy = downloadingExtId === ext.id;
                      return (
                        <div
                          key={ext.id}
                          className="rounded-xl backdrop-blur-md bg-white/[0.05] border border-white/15 p-1.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-1 px-0.5">
                            <span className="text-[10px] font-black text-white truncate">{ext.title}</span>
                            {!hasPack && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleDownloadExtensionFromPalette(ext.id)}
                                className="px-1.5 py-0.5 rounded-lg bg-sky-500/30 hover:bg-sky-500/45 border border-sky-300/40 text-[9px] font-black text-white flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                {busy ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Plus className="w-2.5 h-2.5" />}
                                <span>Enable</span>
                              </button>
                            )}
                          </div>
                          {hasPack ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                              {ext.items.map((meta) => {
                                const isSelected = selectedTool === meta.type;
                                return (
                                  <button
                                    key={meta.type}
                                    type="button"
                                    onClick={() => selectPaletteTool(meta.type)}
                                    title={`${meta.label} (${ext.title})`}
                                    aria-label={meta.label}
                                    className={`aspect-square rounded-xl backdrop-blur-md border flex items-center justify-center p-1.5 transition cursor-pointer ${
                                      isSelected
                                        ? 'border-indigo-400/90 bg-indigo-500/25'
                                        : 'border-white/12 bg-white/[0.06] hover:bg-white/[0.14]'
                                    }`}
                                  >
                                    <ElementThumbnail type={meta.type} size={26} themePalette={activeEditorThemePalette} />
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="text-[9px] text-neutral-300 px-0.5">
                              Enable official pack to place ({ext.items.length} items).
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                {/* Active Tool Setup Card when Text or Arrow is selected */}
                {(selectedTool === 'text' || selectedTool === 'arrow') && (
                  <div className="backdrop-blur-md bg-white/5 border border-white/15 rounded-xl p-2.5 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-white uppercase tracking-wider">
                        {selectedTool === 'text' ? 'Text Setup' : 'Arrow Setup'}
                      </span>
                      <span className="text-[10px] font-mono text-cyan-300 font-bold px-1.5 py-0.5 rounded backdrop-blur-md bg-black/40 border border-white/10">
                        {propRotation}°
                      </span>
                    </div>
                    {selectedTool === 'text' && (
                      <input
                        type="text"
                        value={propText}
                        onChange={(e) => setPropText(e.target.value)}
                        placeholder="Text to place..."
                        maxLength={60}
                        className="w-full backdrop-blur-md bg-black/40 border border-white/20 rounded-lg px-2 py-1 text-white text-xs font-semibold focus:outline-none focus:border-cyan-400"
                      />
                    )}
                    <div className="flex items-center gap-1 flex-wrap">
                      {['#ffffff', '#38bdf8', '#22c55e', '#facc15', '#f97316', '#ef4444', '#ec4899', '#a855f7'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setPropColor(c);
                          }}
                          className={`w-4 h-4 rounded border transition cursor-pointer ${
                            propColor.toLowerCase() === c.toLowerCase()
                              ? 'border-white ring-1 ring-cyan-400'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setPropRotation((prev) => (prev - 15 + 360) % 360);
                        }}
                        className="flex items-center justify-center gap-1 py-1 rounded backdrop-blur-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white border border-white/15 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-cyan-400" />
                        <span>-15°</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setPropRotation((prev) => (prev + 15) % 360);
                        }}
                        className="flex items-center justify-center gap-1 py-1 rounded backdrop-blur-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white border border-white/15 cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3 text-cyan-400" />
                        <span>+15°</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {(isFoldedLayout || activeTab === 'palette') && editorLayout === 'normal' && (
            <div
              className={
                isFoldedLayout
                  ? 'w-[44%] sm:w-[34%] h-full min-h-0 rounded-2xl backdrop-blur-2xl bg-white/[0.06] border border-white/15 shadow-2xl p-2 flex-col gap-1.5 flex overflow-y-auto overscroll-contain shrink-0'
                  : 'p-2 flex-1 overflow-y-auto flex flex-col gap-1.5'
              }
            >
              <div className="flex items-center justify-between px-1 mb-0.5">
                <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
                  Blocks &amp; Items
                </span>
                <button
                  onClick={() => setShowAddonHub(true)}
                  className="text-[10px] font-bold text-purple-400 hover:text-purple-300 flex items-center gap-1 cursor-pointer transition"
                  title="Open Add-on Studio (Create & Install custom blocks)"
                >
                  <Package className="w-3 h-3" />
                  <span>Add-on Studio</span>
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                {CORE_PALETTE_CATEGORIES.map((cat) => {
                  const catItems = cat.types
                    .map((t) => combinedPalette.find((p) => p.type === t))
                    .filter((p): p is PaletteItem => Boolean(p));
                  if (catItems.length === 0) return null;
                  const isOpen = !collapsedCategories[cat.id];
                  return (
                    <div
                      key={cat.id}
                      className="backdrop-blur-md bg-white/[0.05] border border-white/15 rounded-xl overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleCategory(cat.id)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-white/[0.07] transition cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 text-[11px] font-bold text-white tracking-wide">
                          {isOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          )}
                          <span>{cat.label}</span>
                        </span>
                        <span className="text-[10px] font-mono text-neutral-300 px-1.5 py-0.5 rounded-md bg-black/30 border border-white/10">
                          {catItems.length}
                        </span>
                      </button>
                      {isOpen && (
                        <div className="px-1.5 pb-1.5 pt-0.5 flex flex-col gap-1 border-t border-white/10">
                          {catItems.map((item) => {
                            const isSelected = selectedTool === item.type;
                            return (
                              <button
                                key={item.type}
                                data-gamepad-editor-start={isSelected ? 'true' : undefined}
                                onClick={() => selectPaletteTool(item.type)}
                                title={item.desc}
                                className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition border cursor-pointer backdrop-blur-sm ${
                                  isSelected
                                    ? 'border-cyan-400/70 bg-cyan-500/20 text-white'
                                    : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.1] text-neutral-200'
                                }`}
                              >
                                <ElementThumbnail type={item.type} customImg={item.customImg} size={22} themePalette={activeEditorThemePalette} />
                                <div className="flex-1 min-w-0">
                                  <div className="text-[11px] font-bold truncate">{item.label}</div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Nested Addons > {Addon Name} > {Items Inside} */}
                <div className="backdrop-blur-md bg-white/[0.05] border border-purple-400/25 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCategory('cat_addons')}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-white/[0.07] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-purple-200 tracking-wide">
                      {!collapsedCategories['cat_addons'] ? (
                        <ChevronDown className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      )}
                      <span>Addons</span>
                    </span>
                    <span className="text-[10px] font-mono text-purple-200 px-1.5 py-0.5 rounded-md bg-black/30 border border-white/10">
                      {addonGroups.length}
                    </span>
                  </button>
                  {!collapsedCategories['cat_addons'] && (
                    <div className="px-1.5 pb-1.5 pt-1 flex flex-col gap-1.5 border-t border-white/10">
                      {addonGroups.length === 0 ? (
                        <div className="px-2 py-2 rounded-lg backdrop-blur-md bg-black/25 border border-white/10 text-[10px] text-neutral-300 text-center">
                          No active add-on blocks enabled.
                        </div>
                      ) : (
                        addonGroups.map((group) => {
                          const subKey = `addon_grp_${group.addonId}`;
                          const isGroupOpen = !collapsedCategories[subKey];
                          return (
                            <div
                              key={group.addonId}
                              className="ml-1.5 pl-1.5 border-l border-purple-400/35"
                            >
                              <div className="backdrop-blur-md bg-white/[0.04] border border-white/15 rounded-lg overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => toggleCategory(subKey)}
                                  className="w-full flex items-center justify-between px-2 py-1 text-left hover:bg-white/[0.08] transition cursor-pointer"
                                >
                                  <span className="flex items-center gap-1.5 min-w-0 text-[10px] font-bold text-white">
                                    {isGroupOpen ? (
                                      <ChevronDown className="w-3 h-3 text-purple-300 shrink-0" />
                                    ) : (
                                      <ChevronRight className="w-3 h-3 text-neutral-400 shrink-0" />
                                    )}
                                    <span className="truncate">{group.addonTitle}</span>
                                  </span>
                                  <span className="text-[9px] font-mono text-neutral-300 px-1 py-0.5 rounded bg-black/30 border border-white/10 shrink-0">
                                    {group.elements.length}
                                  </span>
                                </button>
                                {isGroupOpen && (
                                  <div className="px-1 pb-1 pt-0.5 flex flex-col gap-1 border-t border-white/10">
                                    {group.elements.map((ae) => {
                                      const item = combinedPalette.find((p) => p.type === ae.id);
                                      if (!item) return null;
                                      const isSelected = selectedTool === item.type;
                                      return (
                                        <button
                                          key={item.type}
                                          onClick={() => selectPaletteTool(item.type)}
                                          title={item.desc}
                                          className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition border cursor-pointer backdrop-blur-sm ${
                                            isSelected
                                              ? 'border-purple-400/80 bg-purple-500/25 text-white'
                                              : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.1] text-neutral-200'
                                          }`}
                                        >
                                          <ElementThumbnail type={item.type} customImg={item.customImg} size={20} themePalette={activeEditorThemePalette} />
                                          <div className="flex-1 min-w-0">
                                            <div className="text-[11px] font-bold truncate">{item.label}</div>
                                          </div>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>

                {/* Active Seasonal Events (managed by /Schedule, separate from Addons) */}
                {activeScheduledEvents.length > 0 && (
                  <div className="backdrop-blur-md bg-white/[0.05] border border-amber-400/25 rounded-xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggleCategory('cat_events')}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-white/[0.07] transition cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-200 tracking-wide">
                        {!collapsedCategories['cat_events'] ? (
                          <ChevronDown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        )}
                        <span>Events</span>
                      </span>
                      <span className="text-[10px] font-mono text-amber-200 px-1.5 py-0.5 rounded-md bg-black/30 border border-white/10">
                        {activeScheduledEvents.length}
                      </span>
                    </button>
                    {!collapsedCategories['cat_events'] && (
                      <div className="px-1.5 pb-1.5 pt-1 flex flex-col gap-1.5 border-t border-white/10">
                        {activeScheduledEvents.map((ev) => {
                          const subKey = `event_grp_${ev.id}`;
                          const isGroupOpen = !collapsedCategories[subKey];
                          return (
                            <div
                              key={ev.id}
                              className="ml-1.5 pl-1.5 border-l border-amber-400/35"
                            >
                              <div className="backdrop-blur-md bg-white/[0.04] border border-white/15 rounded-lg overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => toggleCategory(subKey)}
                                  className="w-full flex items-center justify-between px-2 py-1 text-left hover:bg-white/[0.08] transition cursor-pointer"
                                >
                                  <span className="flex items-center gap-1.5 min-w-0 text-[10px] font-bold text-white">
                                    {isGroupOpen ? (
                                      <ChevronDown className="w-3 h-3 text-amber-300 shrink-0" />
                                    ) : (
                                      <ChevronRight className="w-3 h-3 text-neutral-400 shrink-0" />
                                    )}
                                    <span className="truncate">{ev.name}</span>
                                  </span>
                                  <span className="text-[9px] font-mono text-neutral-300 px-1 py-0.5 rounded bg-black/30 border border-white/10 shrink-0">
                                    {ev.props.length}
                                  </span>
                                </button>
                                {isGroupOpen && (
                                  <div className="px-1 pb-1 pt-0.5 flex flex-col gap-1 border-t border-white/10">
                                    {ev.props.map((prop) => {
                                      const isSelected = selectedTool === prop.type;
                                      return (
                                        <button
                                          key={prop.type}
                                          onClick={() => selectPaletteTool(prop.type)}
                                          title={prop.desc}
                                          className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition border cursor-pointer backdrop-blur-sm ${
                                            isSelected
                                              ? 'border-amber-400/80 bg-amber-500/25 text-white'
                                              : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.1] text-neutral-200'
                                          }`}
                                        >
                                          <ElementThumbnail type={prop.type} size={22} themePalette={activeEditorThemePalette} />
                                          <span className="min-w-0">
                                            <span className="block text-[11px] font-bold truncate">{prop.name}</span>
                                            <span className="block text-[9px] text-neutral-400 truncate">{prop.behavior}</span>
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Nested Plugins > {Plugin Title} > {Items Inside} */}
                {pluginItems.length > 0 && (() => {
                  const pluginGroupMap = new Map<string, { plugin: PublishedPlugin; items: PluginItemDefinition[] }>();
                  for (const { plugin, item } of pluginItems) {
                    const existing = pluginGroupMap.get(plugin.id);
                    if (existing) {
                      existing.items.push(item);
                    } else {
                      pluginGroupMap.set(plugin.id, { plugin, items: [item] });
                    }
                  }
                  const pluginGroups = Array.from(pluginGroupMap.values());
                  return (
                    <div className="backdrop-blur-md bg-white/[0.05] border border-sky-400/25 rounded-xl overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleCategory('cat_plugins')}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-white/[0.07] transition cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 text-[11px] font-bold text-sky-200 tracking-wide">
                          {!collapsedCategories['cat_plugins'] ? (
                            <ChevronDown className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                          )}
                          <span>Plugins</span>
                        </span>
                        <span className="text-[10px] font-mono text-sky-200 px-1.5 py-0.5 rounded-md bg-black/30 border border-white/10">
                          {pluginGroups.length}
                        </span>
                      </button>
                      {!collapsedCategories['cat_plugins'] && (
                        <div className="px-1.5 pb-1.5 pt-1 flex flex-col gap-1.5 border-t border-white/10">
                          {pluginGroups.map(({ plugin, items }) => {
                            const subKey = `plugin_grp_${plugin.id}`;
                            const isPluginOpen = !collapsedCategories[subKey];
                            return (
                              <div
                                key={plugin.id}
                                className="ml-1.5 pl-1.5 border-l border-sky-400/35"
                              >
                                <div className="backdrop-blur-md bg-white/[0.04] border border-white/15 rounded-lg overflow-hidden">
                                  <button
                                    type="button"
                                    onClick={() => toggleCategory(subKey)}
                                    className="w-full flex items-center justify-between px-2 py-1 text-left hover:bg-white/[0.08] transition cursor-pointer"
                                  >
                                    <span className="flex items-center gap-1.5 min-w-0 text-[10px] font-bold text-white">
                                      {isPluginOpen ? (
                                        <ChevronDown className="w-3 h-3 text-sky-300 shrink-0" />
                                      ) : (
                                        <ChevronRight className="w-3 h-3 text-neutral-400 shrink-0" />
                                      )}
                                      <span className="truncate">{plugin.title}</span>
                                    </span>
                                    <span className="text-[9px] font-mono text-neutral-300 px-1 py-0.5 rounded bg-black/30 border border-white/10 shrink-0">
                                      {items.length}
                                    </span>
                                  </button>
                                  {isPluginOpen && (
                                    <div className="px-1 pb-1 pt-0.5 flex flex-col gap-1 border-t border-white/10">
                                      {items.map((pi) => {
                                        const item = combinedPalette.find((p) => p.type === pi.id);
                                        if (!item) return null;
                                        const isSelected = selectedTool === item.type;
                                        return (
                                          <button
                                            key={item.type}
                                            onClick={() => selectPaletteTool(item.type)}
                                            title={item.desc}
                                            className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition border cursor-pointer backdrop-blur-sm ${
                                              isSelected
                                                ? 'border-sky-400/80 bg-sky-500/25 text-white'
                                                : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.1] text-neutral-200'
                                            }`}
                                          >
                                            <ElementThumbnail type={item.type} customImg={item.customImg} size={20} themePalette={activeEditorThemePalette} />
                                            <div className="flex-1 min-w-0">
                                              <div className="text-[11px] font-bold truncate">{item.label}</div>
                                            </div>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Official Extensions Pack Section */}
                <div className="backdrop-blur-md bg-white/[0.05] border border-indigo-400/30 rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => toggleCategory('cat_extensions')}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-left hover:bg-white/[0.07] transition cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-200 tracking-wide">
                      {!collapsedCategories['cat_extensions'] ? (
                        <ChevronDown className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      )}
                      <span>Official Extensions</span>
                    </span>
                    <span className="text-[10px] font-mono text-indigo-200 px-1.5 py-0.5 rounded-md bg-black/30 border border-white/10">
                      {OFFICIAL_EXTENSIONS.length}
                    </span>
                  </button>
                  {!collapsedCategories['cat_extensions'] && (
                    <div className="px-1.5 pb-1.5 pt-1 flex flex-col gap-1.5 border-t border-white/10">
                      {OFFICIAL_EXTENSIONS.map((ext) => {
                        const hasPack = Boolean(downloadedExtMap[ext.id]);
                        const busy = downloadingExtId === ext.id;
                        const subKey = `ext_grp_${ext.id}`;
                        const isExtOpen = !collapsedCategories[subKey];
                        return (
                          <div key={ext.id} className="ml-1.5 pl-1.5 border-l border-indigo-400/35">
                            <div className="backdrop-blur-md bg-white/[0.04] border border-white/15 rounded-lg overflow-hidden">
                              <div className="flex items-center justify-between gap-1.5 px-2 py-1">
                                <button
                                  type="button"
                                  onClick={() => toggleCategory(subKey)}
                                  className="flex items-center gap-1.5 min-w-0 text-[10px] font-bold text-white cursor-pointer flex-1 text-left"
                                >
                                  {isExtOpen ? (
                                    <ChevronDown className="w-3 h-3 text-indigo-300 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-3 h-3 text-neutral-400 shrink-0" />
                                  )}
                                  <span className="truncate">{ext.title}</span>
                                </button>
                                {hasPack ? (
                                  <span className="text-[9px] font-bold text-emerald-300 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 shrink-0">
                                    Enabled
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleDownloadExtensionFromPalette(ext.id)}
                                    className="px-1.5 py-0.5 rounded bg-sky-500/30 hover:bg-sky-500/45 border border-sky-300/45 text-[9px] font-black text-white flex items-center gap-1 cursor-pointer shrink-0"
                                  >
                                    {busy ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : <Plus className="w-2.5 h-2.5" />}
                                    <span>Enable</span>
                                  </button>
                                )}
                              </div>
                              {isExtOpen && (
                                <div className="px-1 pb-1 pt-0.5 flex flex-col gap-1 border-t border-white/10">
                                  {hasPack ? (
                                    ext.items.map((meta) => {
                                      const isSelected = selectedTool === meta.type;
                                      return (
                                        <button
                                          key={meta.type}
                                          onClick={() => selectPaletteTool(meta.type)}
                                          title={meta.description}
                                          className={`flex items-center gap-2 px-2 py-1.5 rounded-lg text-left transition border cursor-pointer backdrop-blur-sm ${
                                            isSelected
                                              ? 'border-indigo-400/80 bg-indigo-500/25 text-white'
                                              : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.1] text-neutral-200'
                                          }`}
                                        >
                                          <ElementThumbnail type={meta.type} size={20} themePalette={activeEditorThemePalette} />
                                          <div className="flex-1 min-w-0">
                                            <div className="text-[11px] font-bold truncate">{meta.label}</div>
                                          </div>
                                        </button>
                                      );
                                    })
                                  ) : (
                                    <div className="px-2 py-1.5 text-[10px] text-neutral-300">
                                      Enable {ext.title} inside the app to unlock {ext.items.map((i) => i.label).join(', ')}. Players can also enable this official pack when opening your map.
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Active Tool Setup Card when Text or Arrow is selected */}
              {(selectedTool === 'text' || selectedTool === 'arrow') && (
                <div className="backdrop-blur-md bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white uppercase tracking-wider">
                      {selectedTool === 'text' ? 'Text Setup' : 'Arrow Setup'}
                    </span>
                    <span className="text-[10px] font-mono text-cyan-300 font-bold px-1.5 py-0.5 rounded backdrop-blur-md bg-black/40 border border-white/10">
                      {propRotation}°
                    </span>
                  </div>

                  {selectedTool === 'text' && (
                    <div>
                      <label className="text-[11px] text-neutral-300 block mb-1">Text String</label>
                      <input
                        type="text"
                        value={propText}
                        onChange={(e) => setPropText(e.target.value)}
                        placeholder="Text to place..."
                        maxLength={60}
                        className="w-full backdrop-blur-md bg-black/40 border border-white/20 rounded-lg px-2.5 py-1 text-white text-xs font-semibold focus:outline-none focus:border-cyan-400 focus:bg-white/10 transition"
                      />
                    </div>
                  )}

                  <div>
                    <label className="text-[11px] text-neutral-300 block mb-1">Color</label>
                    <div className="flex items-center gap-1 flex-wrap">
                      {['#ffffff', '#38bdf8', '#22c55e', '#facc15', '#f97316', '#ef4444', '#ec4899', '#a855f7'].map((c) => (
                        <button
                          key={c}
                          onClick={() => {
                            sounds.playClick();
                            setPropColor(c);
                          }}
                          className={`w-5 h-5 rounded border transition cursor-pointer hover:scale-110 ${
                            propColor.toLowerCase() === c.toLowerCase()
                              ? 'border-white ring-1 ring-cyan-400 scale-105'
                              : 'border-white/20'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                        />
                      ))}
                      <label
                        className="relative w-5 h-5 rounded border border-white/30 backdrop-blur-md bg-white/10 flex items-center justify-center cursor-pointer hover:bg-white/20 transition overflow-hidden"
                        title="Custom Color"
                      >
                        <input
                          type="color"
                          value={propColor}
                          onChange={(e) => setPropColor(e.target.value)}
                          className="absolute -top-4 -left-4 w-12 h-12 cursor-pointer opacity-0"
                        />
                        <div
                          className="w-2.5 h-2.5 rounded-xs border border-white/40"
                          style={{ backgroundColor: propColor }}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] text-neutral-300 mb-1">
                      <span>Rotation</span>
                      <span className="text-[10px] text-cyan-300 font-mono">Q / E</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => {
                          sounds.playClick();
                          setPropRotation((prev) => (prev - 15 + 360) % 360);
                        }}
                        className="flex items-center justify-center gap-1 py-1 rounded backdrop-blur-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white border border-white/15 transition active:scale-95 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-cyan-400" />
                        <span>-15° (Q)</span>
                      </button>
                      <button
                        onClick={() => {
                          sounds.playClick();
                          setPropRotation((prev) => (prev + 15) % 360);
                        }}
                        className="flex items-center justify-center gap-1 py-1 rounded backdrop-blur-md bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white border border-white/15 transition active:scale-95 cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3 text-cyan-400" />
                        <span>+15° (E)</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Quick instructions hint */}
              <div className="mt-auto pt-3 border-t border-neutral-800/60 text-[11px] text-neutral-400 space-y-1">
                <div>• WASD or Arrow Keys to move camera view</div>
                <div>• Click canvas to place selected tool</div>
                <div>• Q / E to rotate Text & Arrow props</div>
                <div>• Click element to inspect & scale</div>
                <div>• Middle-click or Alt+Drag to pan</div>
              </div>
            </div>
          )}

          {/* Foldable Right Deck (Inspector + Map Settings side-by-side on sm+, or clean switcher below sm) */}
          <div
            className={
              isFoldedLayout
                ? 'flex-1 min-w-0 h-full min-h-0 flex flex-col sm:flex-row gap-2'
                : 'contents'
            }
          >
            {isFoldedLayout && (
              <div className="flex sm:hidden shrink-0 items-center gap-1 p-1 rounded-2xl backdrop-blur-2xl bg-white/[0.06] border border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setFoldedRightTab('inspector');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                    foldedRightTab === 'inspector'
                      ? 'bg-indigo-500/35 text-white border border-indigo-400/50'
                      : 'text-neutral-300 hover:text-white border border-transparent'
                  }`}
                >
                  Selected Block
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setFoldedRightTab('settings');
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                    foldedRightTab === 'settings'
                      ? 'bg-indigo-500/35 text-white border border-indigo-400/50'
                      : 'text-neutral-300 hover:text-white border border-transparent'
                  }`}
                >
                  Map Settings
                </button>
              </div>
            )}

            {/* Tab 2: Properties Inspector */}
            {(isFoldedLayout || activeTab === 'properties') && (
              <div
                className={
                  isFoldedLayout
                    ? `${
                        foldedRightTab === 'inspector' ? 'flex' : 'hidden sm:flex'
                      } flex-1 min-w-0 min-h-0 h-full rounded-2xl backdrop-blur-2xl bg-white/[0.06] border border-white/15 shadow-2xl p-3 overflow-y-auto overscroll-contain flex-col gap-3`
                    : 'p-3 flex-1 overflow-y-auto flex flex-col gap-4'
                }
              >
              {selectedElement ? (
                <>
                  <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
                    <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <ElementThumbnail type={selectedElement.type} customImg={selectedElement.customImg} size={22} themePalette={activeEditorThemePalette} />
                      <span>{selectedElement.customName || selectedElement.type}</span>
                    </span>
                    <button
                      onClick={deleteSelected}
                      title="Delete element (Del)"
                      className="p-1 rounded hover:bg-red-500/20 text-red-400 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Width Slider / Scaler */}
                  <div>
                    <label className="text-xs text-neutral-400 flex items-center justify-between mb-1">
                      <span>Width</span>
                      <span className="font-mono text-white">{selectedElement.width}px</span>
                    </label>
                    <input
                      type="range"
                      min={16}
                      max={800}
                      step={16}
                      value={selectedElement.width}
                      onChange={(e) => updateSelected({ width: Number(e.target.value) })}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>

                  {/* Height Slider / Scaler */}
                  <div>
                    <label className="text-xs text-neutral-400 flex items-center justify-between mb-1">
                      <span>Height</span>
                      <span className="font-mono text-white">{selectedElement.height}px</span>
                    </label>
                    <input
                      type="range"
                      min={16}
                      max={600}
                      step={16}
                      value={selectedElement.height}
                      onChange={(e) => updateSelected({ height: Number(e.target.value) })}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>

                  {/* Built-in Item Theme (Standard vs Christmas) */}
                  {isBuiltInChristmasEligible(selectedElement) && (
                    <div className="backdrop-blur-md bg-white/[0.06] border border-white/15 rounded-xl p-2.5 space-y-1.5">
                      <label className="text-[11px] font-bold text-neutral-300 uppercase tracking-wider block">
                        Item Theme
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            updateSelected({ christmasVariant: false });
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer backdrop-blur-md border ${
                            !selectedElement.christmasVariant
                              ? 'bg-white/20 border-white/40 text-white'
                              : 'bg-white/[0.04] border-white/10 text-neutral-300 hover:bg-white/10'
                          }`}
                        >
                          Standard
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            updateSelected({ christmasVariant: true });
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer backdrop-blur-md border ${
                            selectedElement.christmasVariant
                              ? 'bg-[#dc2626]/40 border-[#22c55e]/70 text-white'
                              : 'bg-white/[0.04] border-white/10 text-neutral-300 hover:bg-white/10'
                          }`}
                        >
                          Christmas
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Spike Orientation Toggle */}
                  {selectedElement.type === 'spike' && (
                    <div>
                      <label className="text-xs text-neutral-400 block mb-1.5">Spike Point Direction</label>
                      <button
                        onClick={rotateSpike}
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-bold text-white transition border border-orange-400/50"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Direction: {selectedElement.spikeDir?.toUpperCase() || 'UP'}</span>
                      </button>
                    </div>
                  )}

                  {/* Text Prop Content */}
                  {selectedElement.type === 'text' && (
                    <div className="backdrop-blur-md bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-2.5">
                      <label className="text-xs text-neutral-300 font-semibold block">Text Content</label>
                      <input
                        type="text"
                        value={selectedElement.text !== undefined ? selectedElement.text : ''}
                        onChange={(e) => updateSelected({ text: e.target.value })}
                        placeholder="Type text message..."
                        maxLength={60}
                        className="w-full backdrop-blur-md bg-black/40 border border-white/20 rounded-lg px-2.5 py-1.5 text-white text-xs font-semibold focus:outline-none focus:border-cyan-400 focus:bg-white/10 transition"
                      />

                      <div className="flex items-center justify-between text-xs text-neutral-400">
                        <span>Font Size</span>
                        <span className="font-mono text-white">{selectedElement.fontSize || 22}px</span>
                      </div>
                      <input
                        type="range"
                        min={12}
                        max={64}
                        step={2}
                        value={selectedElement.fontSize || 22}
                        onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                    </div>
                  )}

                  {/* Color Customization (Text & Arrow) */}
                  {(selectedElement.type === 'text' || selectedElement.type === 'arrow') && (
                    <div className="backdrop-blur-md bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-300 font-semibold">Color</span>
                        <span className="text-[10px] font-mono text-cyan-300 uppercase">{selectedElement.color || '#38bdf8'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['#ffffff', '#38bdf8', '#22c55e', '#facc15', '#f97316', '#ef4444', '#ec4899', '#a855f7'].map((col) => (
                          <button
                            key={col}
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ color: col });
                              setPropColor(col);
                            }}
                            className={`w-6 h-6 rounded-md border transition cursor-pointer hover:scale-110 ${
                              (selectedElement.color || '#38bdf8').toLowerCase() === col.toLowerCase()
                                ? 'border-white ring-2 ring-cyan-400 ring-offset-1 ring-offset-black scale-105'
                                : 'border-white/20'
                            }`}
                            style={{ backgroundColor: col }}
                            title={col}
                          />
                        ))}
                        <label
                          className="relative w-6 h-6 rounded-md border border-white/30 backdrop-blur-md bg-white/10 flex items-center justify-center cursor-pointer hover:bg-white/20 transition overflow-hidden"
                          title="Custom Color"
                        >
                          <input
                            type="color"
                            value={selectedElement.color || '#38bdf8'}
                            onChange={(e) => {
                              updateSelected({ color: e.target.value });
                              setPropColor(e.target.value);
                            }}
                            className="absolute -top-4 -left-4 w-14 h-14 cursor-pointer opacity-0"
                          />
                          <div
                            className="w-3.5 h-3.5 rounded-sm border border-white/40"
                            style={{ backgroundColor: selectedElement.color || '#38bdf8' }}
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Rotation Controls: STRICTLY for Text and Arrow ONLY */}
                  {(selectedElement.type === 'text' || selectedElement.type === 'arrow') && (
                    <div className="backdrop-blur-md bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-300 font-semibold">Rotation</span>
                        <span className="text-xs font-mono font-bold text-cyan-400 backdrop-blur-md bg-black/40 px-2 py-0.5 rounded border border-white/10">
                          {selectedElement.rotation || 0}°
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            sounds.playClick();
                            const cur = selectedElement.rotation || 0;
                            updateSelected({ rotation: (cur - 15 + 360) % 360 });
                          }}
                          className="flex items-center justify-center gap-1.5 py-1.5 rounded-lg backdrop-blur-md bg-white/10 hover:bg-white/20 text-xs font-semibold text-white border border-white/15 transition active:scale-95 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                          <span>-15° (Q)</span>
                        </button>
                        <button
                          onClick={() => {
                            sounds.playClick();
                            const cur = selectedElement.rotation || 0;
                            updateSelected({ rotation: (cur + 15) % 360 });
                          }}
                          className="flex items-center justify-center gap-1.5 py-1.5 rounded-lg backdrop-blur-md bg-white/10 hover:bg-white/20 text-xs font-semibold text-white border border-white/15 transition active:scale-95 cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
                          <span>+15° (E)</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-1">
                        {[0, 90, 180, 270].map((deg) => (
                          <button
                            key={deg}
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ rotation: deg });
                            }}
                            className={`py-1 rounded text-[11px] font-mono font-semibold transition border ${
                              (selectedElement.rotation || 0) === deg
                                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                                : 'border-white/10 bg-black/30 hover:bg-white/10 text-neutral-300'
                            }`}
                          >
                            {deg}°
                          </button>
                        ))}
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={345}
                        step={15}
                        value={selectedElement.rotation || 0}
                        onChange={(e) => updateSelected({ rotation: Number(e.target.value) })}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />

                      <div className="text-[10px] text-cyan-300/80 backdrop-blur-md bg-cyan-950/30 border border-cyan-800/40 rounded px-2 py-1 text-center">
                        Keyboard: Press Q or E to rotate
                      </div>
                    </div>
                  )}

                  {/* Slime Block Color Controls */}
                  {selectedElement.type === 'slime' && (
                    <div className="backdrop-blur-md bg-white/5 border border-emerald-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-emerald-300 font-bold uppercase tracking-wide">
                          Slime Color
                        </span>
                        <input
                          type="color"
                          value={selectedElement.color || '#22c55e'}
                          onChange={(e) => updateSelected({ color: e.target.value })}
                          className="w-8 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                      </div>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[
                          { hex: '#22c55e', label: 'Green' },
                          { hex: '#38bdf8', label: 'Blue' },
                          { hex: '#ec4899', label: 'Pink' },
                          { hex: '#a855f7', label: 'Purple' },
                          { hex: '#facc15', label: 'Gold' },
                        ].map((preset) => {
                          const active = (selectedElement.color || '#22c55e').toLowerCase() === preset.hex;
                          return (
                            <button
                              key={preset.hex}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ color: preset.hex });
                              }}
                              className={`py-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center gap-1 transition cursor-pointer ${
                                active
                                  ? 'bg-white/20 border-white text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-white/40"
                                style={{ backgroundColor: preset.hex }}
                              />
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-emerald-200/85 text-center leading-relaxed">
                        Jiggles on contact, slows horizontal speed, and lowers jump height.
                      </div>
                    </div>
                  )}

                  {/* Lava & Water Custom Color Controls */}
                  {(selectedElement.type === 'lava' || selectedElement.type === 'water') && (
                    <div className="backdrop-blur-md bg-white/5 border border-sky-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-sky-200 font-bold uppercase tracking-wide">
                          {selectedElement.type === 'lava' ? 'Lava Color' : 'Water Color'}
                        </span>
                        <input
                          type="color"
                          value={
                            selectedElement.color ||
                            (selectedElement.type === 'lava' ? '#f97316' : '#0ea5e9')
                          }
                          onChange={(e) => updateSelected({ color: e.target.value })}
                          className="w-8 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                        />
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(selectedElement.type === 'lava'
                          ? [
                              { hex: '#f97316', label: 'Magma' },
                              { hex: '#3b82f6', label: 'Blue' },
                              { hex: '#a855f7', label: 'Plasma' },
                              { hex: '#22c55e', label: 'Acid' },
                            ]
                          : [
                              { hex: '#0ea5e9', label: 'Ocean' },
                              { hex: '#14b8a6', label: 'Lagoon' },
                              { hex: '#6366f1', label: 'Deep' },
                              { hex: '#ec4899', label: 'Neon' },
                            ]
                        ).map((preset) => {
                          const defaultHex =
                            selectedElement.type === 'lava' ? '#f97316' : '#0ea5e9';
                          const active =
                            (selectedElement.color || defaultHex).toLowerCase() === preset.hex;
                          return (
                            <button
                              key={preset.hex}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ color: preset.hex });
                              }}
                              className={`py-1.5 rounded-lg text-[10px] font-bold border flex flex-col items-center gap-1 transition cursor-pointer ${
                                active
                                  ? 'bg-white/20 border-white text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full border border-white/40"
                                style={{ backgroundColor: preset.hex }}
                              />
                              <span>{preset.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Scale Block Controls */}
                  {selectedElement.type === 'scaleblock' && (
                    <div className="backdrop-blur-md bg-white/5 border border-emerald-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-emerald-300 font-bold uppercase tracking-wide">
                          Scale Size Mode
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'grow', label: '2x Bigger' },
                            { id: 'shrink', label: '2x Smaller' },
                            { id: 'reset', label: '1x Normal' },
                          ] as const
                        ).map((opt) => {
                          const active = (selectedElement.scaleMode || 'grow') === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ scaleMode: opt.id });
                              }}
                              className={`py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                active
                                  ? 'bg-emerald-500/35 border-emerald-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-emerald-200/85 text-center leading-relaxed">
                        Resizes both players and enemies 2x bigger, 2x smaller, or back to 1x on touch.
                      </div>
                    </div>
                  )}

                  {/* Invisibility Token Duration Controls */}
                  {selectedElement.type === 'invisibilitytoken' && (
                    <div className="backdrop-blur-md bg-white/5 border border-cyan-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs text-cyan-200 font-bold uppercase tracking-wide">
                          Invisibility Duration
                        </span>
                        <span className="text-xs font-mono font-bold text-cyan-300">
                          {Number(selectedElement.invisDurationSec ?? 8).toFixed(
                            Number.isInteger(selectedElement.invisDurationSec ?? 8) ? 0 : 1
                          )}s
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={60}
                        step={0.5}
                        value={Math.min(60, Math.max(0.5, Number(selectedElement.invisDurationSec ?? 8)))}
                        onChange={(e) => {
                          const val = Math.max(0.5, Math.min(300, Number(e.target.value) || 8));
                          updateSelected({ invisDurationSec: val });
                        }}
                        className="w-full accent-cyan-400 cursor-pointer"
                      />
                      <div className="flex items-center gap-2">
                        <label className="text-[10px] text-neutral-300 font-semibold whitespace-nowrap">
                          Custom Seconds
                        </label>
                        <input
                          type="number"
                          min={0.5}
                          max={300}
                          step={0.5}
                          value={selectedElement.invisDurationSec ?? 8}
                          onChange={(e) => {
                            const parsed = parseFloat(e.target.value);
                            if (!Number.isNaN(parsed)) {
                              updateSelected({
                                invisDurationSec: Math.max(0.5, Math.min(300, parsed)),
                              });
                            }
                          }}
                          className="w-full px-2.5 py-1 rounded-lg backdrop-blur-md bg-black/35 border border-white/15 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                        />
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {[3, 5, 8, 15, 30, 60].map((sec) => {
                          const active = Math.abs((selectedElement.invisDurationSec ?? 8) - sec) < 0.01;
                          return (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ invisDurationSec: sec });
                              }}
                              className={`py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                active
                                  ? 'bg-cyan-500/35 border-cyan-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              {sec}s
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-cyan-100/80 text-center leading-relaxed">
                        Hides the player from enemies and other players for {Number(selectedElement.invisDurationSec ?? 8)}s when collected.
                      </div>
                    </div>
                  )}

                  {/* Beat Block Pair Controls */}
                  {selectedElement.type === 'beatblock' && (
                    <div className="backdrop-blur-md bg-white/5 border border-rose-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-rose-300 font-bold uppercase tracking-wide">
                          Beat Block Color
                        </span>
                        <span className="text-[10px] font-mono text-rose-200 uppercase">
                          {resolveBeatColor(selectedElement.beatColor)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'red', label: 'Red (Phase A)', hex: '#ef4444' },
                            { id: 'blue', label: 'Blue (Phase B)', hex: '#3b82f6' },
                            { id: 'green', label: 'Green (Phase A)', hex: '#22c55e' },
                            { id: 'purple', label: 'Purple (Phase B)', hex: '#a855f7' },
                          ] as const
                        ).map((opt) => {
                          const active = resolveBeatColor(selectedElement.beatColor) === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ beatColor: opt.id as BeatColor });
                              }}
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                                active
                                  ? 'bg-white/20 border-white text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                                style={{ backgroundColor: opt.hex }}
                              />
                              <span className="truncate">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-rose-200/85 text-center leading-relaxed">
                        Red/Blue and Green/Purple swap between solid and hollow outline every 3 seconds.
                      </div>
                    </div>
                  )}

                  {/* Treasure Chest Coin Controls */}
                  {selectedElement.type === 'chest' && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                          Treasure Chest Coins
                        </span>
                        <span className="text-xs font-mono font-bold text-amber-200">
                          {selectedElement.chestCoins ?? 15} coins
                        </span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={100}
                        step={1}
                        value={selectedElement.chestCoins ?? 15}
                        onChange={(e) =>
                          updateSelected({ chestCoins: Math.max(1, Math.min(100, Number(e.target.value))) })
                        }
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-neutral-300">Exact count:</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={selectedElement.chestCoins ?? 15}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (!Number.isNaN(val)) {
                              updateSelected({ chestCoins: Math.max(1, Math.min(100, Math.round(val))) });
                            }
                          }}
                          className="w-20 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs font-mono text-amber-200 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div className="text-[10px] text-amber-200/85 text-center leading-relaxed">
                        Opens with a Pirate Key to burst out coins that rain down around the chest.
                      </div>
                    </div>
                  )}

                  {/* Enemy AI Properties (Chaser, Hopper, Flyer, Turret, Shield Guard, Spider, Spikeball, Boss) */}
                  {(selectedElement.type === 'chaser' ||
                    selectedElement.type === 'hopper' ||
                    selectedElement.type === 'flyer' ||
                    selectedElement.type === 'turret' ||
                    selectedElement.type === 'shieldguard' ||
                    selectedElement.type === 'spider' ||
                    selectedElement.type === 'spikeball' ||
                    selectedElement.type === 'boss') && (
                    <div className="backdrop-blur-md bg-white/5 border border-red-500/30 rounded-xl p-3 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-red-300 font-bold uppercase tracking-wide">
                          {selectedElement.type === 'shieldguard'
                            ? 'Shield Guard'
                            : selectedElement.type === 'spider'
                            ? 'Ceiling Spider'
                            : selectedElement.type}{' '}
                          AI
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          {selectedElement.type === 'spikeball'
                            ? 'Invincible Hazard'
                            : selectedElement.type === 'boss'
                            ? 'Multi-Stomp Boss (1 Max)'
                            : selectedElement.type === 'shieldguard'
                            ? 'Front Shield - Hit Back'
                            : selectedElement.type === 'spider'
                            ? 'Ceiling Ambush'
                            : 'Stomp to Defeat'}
                        </span>
                      </div>

                      {/* Attach Pirate Key Toggle */}
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          updateSelected({ hasKey: !selectedElement.hasKey });
                        }}
                        className={`w-full py-2 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-between transition cursor-pointer ${
                          selectedElement.hasKey
                            ? 'bg-amber-500/25 border-amber-400/70 text-amber-200'
                            : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                        }`}
                      >
                        <span>Attach Pirate Key</span>
                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-black/30">
                          {selectedElement.hasKey ? 'Attached' : 'Off'}
                        </span>
                      </button>

                      {selectedElement.type === 'boss' && (
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-neutral-300">Boss Health</span>
                            <span className="font-mono text-amber-300 font-bold">
                              {selectedElement.bossHp ?? 120} HP
                            </span>
                          </div>
                          <input
                            type="range"
                            min={60}
                            max={300}
                            step={30}
                            value={selectedElement.bossHp ?? 120}
                            onChange={(e) => updateSelected({ bossHp: Number(e.target.value) })}
                            className="w-full accent-red-500 cursor-pointer"
                          />
                        </div>
                      )}

                      {selectedElement.type !== 'turret' && selectedElement.type !== 'spider' && (
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-neutral-300">Move Speed</span>
                            <span className="font-mono text-red-400 font-bold">
                              {(selectedElement.chaseSpeed || 2.4).toFixed(1)}x
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1.0}
                            max={5.0}
                            step={0.2}
                            value={selectedElement.chaseSpeed || 2.4}
                            onChange={(e) => updateSelected({ chaseSpeed: Number(e.target.value) })}
                            className="w-full accent-red-500 cursor-pointer"
                          />
                        </div>
                      )}

                      {selectedElement.type !== 'turret' && selectedElement.type !== 'spider' && (
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-neutral-300">Patrol Range</span>
                            <span className="font-mono text-red-400 font-bold">
                              {selectedElement.patrolRange || 120}px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={30}
                            max={360}
                            step={10}
                            value={selectedElement.patrolRange || 120}
                            onChange={(e) => updateSelected({ patrolRange: Number(e.target.value) })}
                            className="w-full accent-red-500 cursor-pointer"
                          />
                        </div>
                      )}

                      {(selectedElement.type === 'chaser' ||
                        selectedElement.type === 'hopper' ||
                        selectedElement.type === 'flyer' ||
                        selectedElement.type === 'turret' ||
                        selectedElement.type === 'shieldguard' ||
                        selectedElement.type === 'spider' ||
                        selectedElement.type === 'boss') && (
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-neutral-300">Detection Range</span>
                            <span className="font-mono text-red-400 font-bold">
                              {selectedElement.detectionRange || (selectedElement.type === 'spider' ? 320 : 360)}px
                            </span>
                          </div>
                          <input
                            type="range"
                            min={120}
                            max={600}
                            step={20}
                            value={selectedElement.detectionRange || (selectedElement.type === 'spider' ? 320 : 360)}
                            onChange={(e) => updateSelected({ detectionRange: Number(e.target.value) })}
                            className="w-full accent-red-500 cursor-pointer"
                          />
                        </div>
                      )}

                      {selectedElement.type === 'turret' && (
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-neutral-300">Fire Rate</span>
                            <span className="font-mono text-orange-400 font-bold">
                              {((selectedElement.fireIntervalMs || 1800) / 1000).toFixed(1)}s
                            </span>
                          </div>
                          <input
                            type="range"
                            min={700}
                            max={3500}
                            step={100}
                            value={selectedElement.fireIntervalMs || 1800}
                            onChange={(e) => updateSelected({ fireIntervalMs: Number(e.target.value) })}
                            className="w-full accent-orange-500 cursor-pointer"
                          />
                        </div>
                      )}

                      <div className="text-[10px] text-red-300/80 backdrop-blur-md bg-red-950/30 border border-red-800/40 rounded px-2 py-1 text-center leading-relaxed">
                        {selectedElement.type === 'boss'
                          ? 'Only one boss can be placed per map. Stomp its head or use pets to deplete its health!'
                          : selectedElement.type === 'hopper'
                          ? 'Leaps after the player on sight. Stomp on top to defeat!'
                          : selectedElement.type === 'flyer'
                          ? 'Hovers & swoops through the air. Stomp on top to defeat!'
                          : selectedElement.type === 'turret'
                          ? 'Locks onto the player and fires plasma bolts. Stomp top to disable!'
                          : selectedElement.type === 'shieldguard'
                          ? 'Blocks frontal attacks and head-on stomps with its steel shield. Jump over and strike from behind!'
                          : selectedElement.type === 'spider'
                          ? 'Snaps up to the ceiling and hides until a player walks underneath, then drops onto their head. Spam E 5 times in 2s to shake it off!'
                          : selectedElement.type === 'spikeball'
                          ? 'Fast rolling saw blade. Lethal on all sides — jump over it!'
                          : 'Chases when player is in sight. Stomp on top to defeat it!'}
                      </div>
                    </div>
                  )}

                  {/* Dragon Egg Hatch & Elemental Breath Settings */}
                  {selectedElement.type === 'dragonegg' && (
                    <div className="backdrop-blur-md bg-white/5 border border-orange-400/35 rounded-xl p-3 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-orange-300 font-bold uppercase tracking-wide">
                          Dragon Egg
                        </span>
                        <span className="text-[10px] font-mono text-orange-200">
                          {selectedElement.dragonHatchSec ?? 4}s hatch
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Hatch Time</span>
                          <span className="font-mono text-orange-300 font-bold">
                            {selectedElement.dragonHatchSec ?? 4}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={20}
                          step={1}
                          value={selectedElement.dragonHatchSec ?? 4}
                          onChange={(e) =>
                            updateSelected({ dragonHatchSec: Math.max(1, Math.min(20, Number(e.target.value))) })
                          }
                          className="w-full accent-orange-500 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="text-[11px] font-semibold text-neutral-300 mb-1.5">
                          Breath Element
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { id: 'random', label: 'Random' },
                              { id: 'fire', label: 'Fire' },
                              { id: 'ice', label: 'Ice' },
                              { id: 'rock', label: 'Rock' },
                            ] as const
                          ).map((opt) => {
                            const active = (selectedElement.dragonBreath || 'random') === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  updateSelected({ dragonBreath: opt.id });
                                }}
                                className={`py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                  active
                                    ? 'bg-orange-500/35 border-orange-300 text-white'
                                    : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="text-[10px] text-orange-200/85 text-center leading-relaxed">
                        Hatches after the countdown into a winged dragon that hunts players and breathes Ice, Fire, or Rock.
                      </div>
                    </div>
                  )}

                  {/* Portal Channel Controls */}
                  {selectedElement.type === 'portal' && (
                    <div className="backdrop-blur-md bg-white/5 border border-cyan-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-cyan-300 font-bold uppercase tracking-wide">
                          Portal Channel
                        </span>
                        <span className="text-[10px] font-mono text-cyan-200">
                          Pair {selectedElement.portalChannel || 'A'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(['A', 'B', 'C', 'D'] as const).map((ch) => {
                          const chColor = PORTAL_CHANNEL_COLORS[ch];
                          const active = (selectedElement.portalChannel || 'A') === ch;
                          return (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ portalChannel: ch });
                              }}
                              className={`py-1.5 rounded-lg text-xs font-black border flex items-center justify-center gap-1 transition cursor-pointer ${
                                active
                                  ? 'bg-white/20 border-white text-white shadow-sm'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: chColor.primary }}
                              />
                              <span>{ch}</span>
                            </button>
                          );
                        })}
                      </div>
                      {(() => {
                        const selCh = selectedElement.portalChannel || 'A';
                        const partnerCount =
                          map.elements.filter(
                            (e) => e.type === 'portal' && (e.portalChannel || 'A') === selCh
                          ).length - 1;
                        return (
                          <div className="text-[10px] text-center leading-relaxed font-semibold">
                            {partnerCount <= 0 ? (
                              <span className="text-amber-300">
                                Unpaired: place 1 more Portal on Channel {selCh} to warp!
                              </span>
                            ) : (
                              <span className="text-cyan-200/90">
                                Linked to {partnerCount} other Portal{partnerCount > 1 ? 's' : ''} on Channel {selCh}.
                              </span>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Gravity Flip Block Controls */}
                  {selectedElement.type === 'gravityflip' && (
                    <div className="backdrop-blur-md bg-white/5 border border-violet-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-violet-300 font-bold uppercase tracking-wide">
                          Gravity Mode
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: 'toggle', label: 'Toggle' },
                            { id: 'up', label: 'Ceiling' },
                            { id: 'down', label: 'Normal' },
                          ] as const
                        ).map((opt) => {
                          const active = (selectedElement.flipDirection || 'toggle') === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ flipDirection: opt.id });
                              }}
                              className={`py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                                active
                                  ? 'bg-violet-500/35 border-violet-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-violet-200/85 text-center leading-relaxed">
                        Touching this block flips gravity so players walk on ceilings or flip back!
                      </div>
                    </div>
                  )}

                  {/* Key & Locked Door Color Channel Controls */}
                  {(selectedElement.type === 'key' || selectedElement.type === 'lockeddoor') && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                          {selectedElement.type === 'key' ? 'Key Color' : 'Door Lock Color'}
                        </span>
                        <span className="text-[10px] font-mono text-amber-200">
                          {KEY_COLOR_PALETTE[resolveKeyColor(selectedElement.keyColor)].label}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['gold', 'red', 'blue', 'green', 'purple', 'treasure'] as KeyColor[]).map((kc) => {
                          const pal = KEY_COLOR_PALETTE[kc];
                          const active = resolveKeyColor(selectedElement.keyColor) === kc;
                          return (
                            <button
                              key={kc}
                              type="button"
                              title={pal.label}
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ keyColor: kc });
                              }}
                              className={`py-1.5 rounded-lg text-[10px] font-black border flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                                active
                                  ? 'bg-white/20 border-white text-white shadow-sm'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span
                                className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                                style={{ backgroundColor: pal.primary }}
                              />
                              <span>{kc === 'treasure' ? 'Pirate' : pal.label.slice(0, 6)}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-amber-200/85 text-center leading-relaxed">
                        Matching colored keys open matching doors; Pirate keys also unlock Treasure Chests!
                      </div>
                    </div>
                  )}

                  {/* Base-Game Door Controls */}
                  {selectedElement.type === 'door' && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                          Door Settings (Press E)
                        </span>
                        <span className="text-[10px] font-mono text-amber-200 uppercase">
                          {selectedElement.doorMode || 'toggle'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['toggle', 'warp'] as const).map((dm) => {
                          const active = (selectedElement.doorMode || 'toggle') === dm;
                          return (
                            <button
                              key={dm}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ doorMode: dm });
                              }}
                              className={`py-1.5 rounded-lg text-[11px] font-bold border capitalize transition cursor-pointer ${
                                active
                                  ? 'bg-amber-500/30 border-amber-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              {dm === 'toggle' ? 'Open / Close' : 'Warp Channel'}
                            </button>
                          );
                        })}
                      </div>
                      {(selectedElement.doorMode || 'toggle') === 'warp' ? (
                        <div className="grid grid-cols-4 gap-1.5">
                          {(['A', 'B', 'C', 'D'] as const).map((ch) => (
                            <button
                              key={ch}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ doorChannel: ch });
                              }}
                              className={`py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${
                                (selectedElement.doorChannel || 'A') === ch
                                  ? 'bg-sky-500/35 border-sky-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300'
                              }`}
                            >
                              {ch}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            updateSelected({ doorOpen: !selectedElement.doorOpen });
                          }}
                          className="py-1.5 rounded-lg text-[11px] font-bold border border-white/20 bg-white/10 hover:bg-white/15 text-white cursor-pointer"
                        >
                          Starts: {selectedElement.doorOpen ? 'Open (Pass-through)' : 'Closed (Solid)'}
                        </button>
                      )}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['#b45309', '#38bdf8', '#22c55e', '#a855f7', '#ef4444', '#64748b'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ doorColor: c });
                            }}
                            className={`w-5 h-5 rounded-full border cursor-pointer ${
                              (selectedElement.doorColor || '#b45309') === c ? 'border-white ring-2 ring-cyan-400' : 'border-white/25'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cubio NPC Extension Controls */}
                  {selectedElement.type === 'cubio_npc' && (
                    <div className="backdrop-blur-md bg-white/5 border border-sky-400/35 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-sky-300 font-bold uppercase tracking-wide">
                          Cubio NPC (cubio-v3)
                        </span>
                        <span className="text-[10px] font-mono text-sky-200">Press E</span>
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-300 block mb-1">NPC Name (Anyone can name)</label>
                        <input
                          type="text"
                          value={selectedElement.npcName ?? 'Cubio Guide'}
                          maxLength={32}
                          onChange={(e) => updateSelected({ npcName: e.target.value })}
                          placeholder="Cubio Guide"
                          className="w-full backdrop-blur-md bg-black/40 border border-white/20 rounded-lg px-2.5 py-1.5 text-white text-xs font-semibold focus:outline-none focus:border-sky-400"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          updateSelected({ npcAutoMode: !(selectedElement.npcAutoMode ?? true) });
                        }}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          (selectedElement.npcAutoMode ?? true)
                            ? 'bg-sky-500/25 border-sky-300/60 text-white'
                            : 'bg-black/30 border-white/15 text-neutral-300'
                        }`}
                      >
                        Brain: {(selectedElement.npcAutoMode ?? true) ? 'cubio-v3 Autonomous' : 'Custom Role'}
                      </button>
                      <div>
                        <label className="text-[10px] text-neutral-300 block mb-1">
                          Custom Personality / Lore (Optional)
                        </label>
                        <textarea
                          rows={2}
                          value={selectedElement.npcPrompt ?? ''}
                          maxLength={220}
                          onChange={(e) => updateSelected({ npcPrompt: e.target.value })}
                          placeholder="Leave blank to let cubio-v3 decide automatically..."
                          className="w-full backdrop-blur-md bg-black/40 border border-white/20 rounded-lg px-2.5 py-1.5 text-white text-[11px] focus:outline-none focus:border-sky-400"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          updateSelected({ npcVoiceEnabled: !(selectedElement.npcVoiceEnabled ?? true) });
                        }}
                        className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                          (selectedElement.npcVoiceEnabled ?? true)
                            ? 'bg-emerald-500/25 border-emerald-300/60 text-white'
                            : 'bg-black/30 border-white/15 text-neutral-300'
                        }`}
                      >
                        Voice Input &amp; Speech: {(selectedElement.npcVoiceEnabled ?? true) ? 'Enabled' : 'Text Only'}
                      </button>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['#38bdf8', '#22c55e', '#f59e0b', '#ec4899', '#a855f7', '#ffffff'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ npcColor: c });
                            }}
                            className={`w-5 h-5 rounded-full border cursor-pointer ${
                              (selectedElement.npcColor || '#38bdf8') === c ? 'border-white ring-2 ring-cyan-400' : 'border-white/25'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Car Extension Vehicles & Train Controls */}
                  {(selectedElement.type === 'npc_car' ||
                    selectedElement.type === 'car_truck' ||
                    selectedElement.type === 'car_sportscar' ||
                    selectedElement.type === 'car_bus' ||
                    selectedElement.type === 'car_train') && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/35 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                          {selectedElement.type === 'car_train' ? 'Train Crossing (cubio-v3)' : 'CubioAI Vehicle'}
                        </span>
                        <span className="text-[10px] font-mono text-amber-200 uppercase">
                          {selectedElement.vehicleDir || 'right'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['left', 'right'] as const).map((dir) => (
                          <button
                            key={dir}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ vehicleDir: dir });
                            }}
                            className={`py-1.5 rounded-lg text-[11px] font-bold border capitalize transition cursor-pointer ${
                              (selectedElement.vehicleDir || 'right') === dir
                                ? 'bg-amber-500/30 border-amber-300 text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300'
                            }`}
                          >
                            {dir}
                          </button>
                        ))}
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] text-neutral-300 mb-1">
                          <span>Speed</span>
                          <span className="font-mono">{selectedElement.vehicleSpeed ?? 3.2}</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={selectedElement.type === 'car_train' ? 18 : 10}
                          step={0.5}
                          value={selectedElement.vehicleSpeed ?? (selectedElement.type === 'car_train' ? 11 : 3.2)}
                          onChange={(e) => updateSelected({ vehicleSpeed: Number(e.target.value) })}
                          className="w-full accent-amber-400"
                        />
                      </div>
                      {selectedElement.type === 'car_train' ? (
                        <>
                          <div>
                            <div className="flex justify-between text-[10px] text-neutral-300 mb-1">
                              <span>Crossing Interval</span>
                              <span className="font-mono">{((selectedElement.trainIntervalMs ?? 4200) / 1000).toFixed(1)}s</span>
                            </div>
                            <input
                              type="range"
                              min={2000}
                              max={9000}
                              step={300}
                              value={selectedElement.trainIntervalMs ?? 4200}
                              onChange={(e) => updateSelected({ trainIntervalMs: Number(e.target.value) })}
                              className="w-full accent-rose-400"
                            />
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-neutral-300 mb-1">
                              <span>Railcars</span>
                              <span className="font-mono">{selectedElement.trainCars ?? 2}</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={4}
                              step={1}
                              value={selectedElement.trainCars ?? 2}
                              onChange={(e) => updateSelected({ trainCars: Number(e.target.value) })}
                              className="w-full accent-rose-400"
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <div className="flex justify-between text-[10px] text-neutral-300 mb-1">
                              <span>AI Patrol Range</span>
                              <span className="font-mono">{selectedElement.patrolRange ?? 260}px</span>
                            </div>
                            <input
                              type="range"
                              min={80}
                              max={900}
                              step={20}
                              value={selectedElement.patrolRange ?? 260}
                              onChange={(e) => updateSelected({ patrolRange: Number(e.target.value) })}
                              className="w-full accent-amber-400"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ vehicleHazard: !selectedElement.vehicleHazard });
                            }}
                            className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                              selectedElement.vehicleHazard
                                ? 'bg-rose-500/30 border-rose-300/60 text-white'
                                : 'bg-emerald-500/20 border-emerald-300/40 text-emerald-100'
                            }`}
                          >
                            Mode: {selectedElement.vehicleHazard ? 'Traffic Hazard (Front Hits)' : 'Friendly Rideable Roof'}
                          </button>
                        </>
                      )}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['#38bdf8', '#f59e0b', '#ef4444', '#eab308', '#dc2626', '#22c55e', '#a855f7'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ vehicleColor: c });
                            }}
                            className={`w-5 h-5 rounded-full border cursor-pointer ${
                              selectedElement.vehicleColor === c ? 'border-white ring-2 ring-amber-400' : 'border-white/25'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Train Track Route Controls */}
                  {selectedElement.type === 'car_train_track' && (
                    <div className="backdrop-blur-md bg-white/5 border border-slate-400/35 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-200 font-bold uppercase tracking-wide">
                          Train Track Path
                        </span>
                        <span className="text-[10px] font-mono text-slate-300">{selectedElement.width}px</span>
                      </div>
                      <p className="text-[11px] text-neutral-300 leading-snug">
                        Connect track segments side-by-side or stepped in height near a Train Obstacle so the train follows this exact path.
                      </p>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {['#64748b', '#94a3b8', '#f59e0b', '#ef4444', '#38bdf8'].map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ color: c });
                            }}
                            className={`w-5 h-5 rounded-full border cursor-pointer ${
                              (selectedElement.color || '#64748b') === c ? 'border-white ring-2 ring-cyan-400' : 'border-white/25'
                            }`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Cubio Expansion Pack Controls */}
                  {(selectedElement.type === 'exp_enemy_morph' ||
                    selectedElement.type === 'exp_magnet' ||
                    selectedElement.type === 'exp_slowmo' ||
                    selectedElement.type === 'exp_phase') && (
                    <div className="backdrop-blur-md bg-white/5 border border-purple-400/35 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-purple-300 font-bold uppercase tracking-wide">
                          Expansion Powerup
                        </span>
                        <span className="text-[10px] font-mono text-purple-200">
                          {selectedElement.type === 'exp_enemy_morph'
                            ? `${selectedElement.morphDurationSec ?? 12}s`
                            : `${selectedElement.powerupDurationSec ?? (selectedElement.type === 'exp_phase' ? 6 : selectedElement.type === 'exp_slowmo' ? 10 : 14)}s`}
                        </span>
                      </div>
                      {selectedElement.type === 'exp_enemy_morph' && (
                        <>
                          <div>
                            <label className="text-[10px] text-neutral-300 block mb-1">Disguise Form</label>
                            <div className="grid grid-cols-3 gap-1.5">
                              {(['chaser', 'hopper', 'flyer'] as const).map((kind) => (
                                <button
                                  key={kind}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    updateSelected({ morphEnemyType: kind });
                                  }}
                                  className={`py-1.5 rounded-lg text-[11px] font-bold border capitalize transition cursor-pointer ${
                                    (selectedElement.morphEnemyType || 'chaser') === kind
                                      ? 'bg-purple-500/35 border-purple-300 text-white'
                                      : 'bg-black/30 border-white/15 text-neutral-300'
                                  }`}
                                >
                                  {kind}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between text-[10px] text-neutral-300 mb-1">
                              <span>Morph Duration</span>
                              <span className="font-mono">
                                {(selectedElement.morphDurationSec ?? 12) === 0
                                  ? 'Full Level'
                                  : `${selectedElement.morphDurationSec ?? 12}s`}
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={30}
                              step={2}
                              value={selectedElement.morphDurationSec ?? 12}
                              onChange={(e) => updateSelected({ morphDurationSec: Number(e.target.value) })}
                              className="w-full accent-purple-400"
                            />
                          </div>
                        </>
                      )}
                      {selectedElement.type !== 'exp_enemy_morph' && (
                        <div>
                          <div className="flex justify-between text-[10px] text-neutral-300 mb-1">
                            <span>Effect Duration</span>
                            <span className="font-mono">
                              {selectedElement.powerupDurationSec ??
                                (selectedElement.type === 'exp_phase' ? 6 : selectedElement.type === 'exp_slowmo' ? 10 : 14)}s
                            </span>
                          </div>
                          <input
                            type="range"
                            min={3}
                            max={30}
                            step={1}
                            value={
                              selectedElement.powerupDurationSec ??
                              (selectedElement.type === 'exp_phase' ? 6 : selectedElement.type === 'exp_slowmo' ? 10 : 14)
                            }
                            onChange={(e) => updateSelected({ powerupDurationSec: Number(e.target.value) })}
                            className="w-full accent-purple-400"
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Boost Pad / Conveyor / Dash Ring Direction Controls */}
                  {(selectedElement.type === 'boostpad' ||
                    selectedElement.type === 'conveyor' ||
                    selectedElement.type === 'dashring') && (
                    <div className="backdrop-blur-md bg-white/5 border border-cyan-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-cyan-300 font-bold uppercase tracking-wide">
                          Direction
                        </span>
                        <span className="text-[10px] font-mono text-cyan-200 uppercase">
                          {selectedElement.boostDir || 'right'}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(['left', 'right'] as const).map((dir) => {
                          const active = (selectedElement.boostDir || 'right') === dir;
                          return (
                            <button
                              key={dir}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ boostDir: dir });
                              }}
                              className={`py-1.5 rounded-lg text-[11px] font-bold border capitalize transition cursor-pointer ${
                                active
                                  ? 'bg-cyan-500/30 border-cyan-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              {dir}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Wind Fan / Updraft Controls */}
                  {selectedElement.type === 'windfan' && (
                    <div className="backdrop-blur-md bg-white/5 border border-sky-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-sky-300 font-bold uppercase tracking-wide">
                          Wind Fan Stream
                        </span>
                        <span className="text-[10px] font-mono text-sky-200 uppercase">
                          {selectedElement.windDir || 'up'}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(['up', 'down', 'left', 'right'] as WindDirection[]).map((dir) => {
                          const active = (selectedElement.windDir || 'up') === dir;
                          return (
                            <button
                              key={dir}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ windDir: dir });
                              }}
                              className={`py-1.5 rounded-lg text-[11px] font-bold border capitalize transition cursor-pointer ${
                                active
                                  ? 'bg-sky-500/35 border-sky-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              {dir}
                            </button>
                          );
                        })}
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Stream Reach</span>
                          <span className="font-mono text-sky-300 font-bold">
                            {selectedElement.windRange ?? 180}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={64}
                          max={360}
                          step={16}
                          value={selectedElement.windRange ?? 180}
                          onChange={(e) => updateSelected({ windRange: Number(e.target.value) })}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Wind Power</span>
                          <span className="font-mono text-sky-300 font-bold">
                            {selectedElement.windStrength ?? 100}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={50}
                          max={180}
                          step={10}
                          value={selectedElement.windStrength ?? 100}
                          onChange={(e) => updateSelected({ windStrength: Number(e.target.value) })}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </div>
                    </div>
                  )}

                  {/* Logic Wiring & Puzzle Trigger Controls */}
                  {(isLogicSourceElement(selectedElement) || isLogicTargetElement(selectedElement)) && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/35 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                          Logic Wiring
                        </span>
                        <span className="text-[10px] font-mono text-amber-200 uppercase">
                          {selectedElement.type}
                        </span>
                      </div>

                      {selectedElement.type === 'pressureplate' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ plateLatch: false });
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              !selectedElement.plateLatch
                                ? 'bg-amber-500/30 border-amber-300 text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Hold to Press
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ plateLatch: true });
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              selectedElement.plateLatch
                                ? 'bg-amber-500/30 border-amber-300 text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Stay Pressed
                          </button>
                        </div>
                      )}

                      {selectedElement.type === 'lever' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ leverDefaultOn: false });
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              !selectedElement.leverDefaultOn
                                ? 'bg-cyan-500/30 border-cyan-300 text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Starts OFF
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ leverDefaultOn: true });
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              selectedElement.leverDefaultOn
                                ? 'bg-cyan-500/30 border-cyan-300 text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Starts ON
                          </button>
                        </div>
                      )}

                      {selectedElement.type === 'logictimer' && (
                        <div className="flex flex-col gap-2">
                          <div className="grid grid-cols-3 gap-1">
                            {(['countdown', 'delay', 'pulse'] as LogicTimerMode[]).map((tm) => (
                              <button
                                key={tm}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  updateSelected({ timerMode: tm });
                                }}
                                className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border capitalize transition cursor-pointer ${
                                  (selectedElement.timerMode || 'pulse') === tm
                                    ? 'bg-violet-500/35 border-violet-300 text-white'
                                    : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                                }`}
                              >
                                {tm}
                              </button>
                            ))}
                          </div>
                          <label className="flex flex-col gap-1 text-[10px] text-neutral-300 font-bold">
                            <span>Duration: {selectedElement.timerDurationSec ?? 4}s</span>
                            <input
                              type="range"
                              min={0.5}
                              max={20}
                              step={0.5}
                              value={selectedElement.timerDurationSec ?? 4}
                              onChange={(e) =>
                                updateSelected({ timerDurationSec: Number(e.target.value) })
                              }
                              className="accent-violet-400"
                            />
                          </label>
                        </div>
                      )}

                      {selectedElement.type === 'logicgate' && (
                        <div className="grid grid-cols-4 gap-1">
                          {(['AND', 'OR', 'NOT', 'XOR'] as LogicGateOp[]).map((op) => (
                            <button
                              key={op}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ gateOp: op });
                              }}
                              className={`py-1.5 px-1 rounded-lg text-[10px] font-black border transition cursor-pointer ${
                                (selectedElement.gateOp || 'AND') === op
                                  ? 'bg-emerald-500/35 border-emerald-300 text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              {op}
                            </button>
                          ))}
                        </div>
                      )}

                      {isLogicSourceElement(selectedElement) && (
                        <>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(Object.keys(LOGIC_WIRE_COLORS) as LogicWireColor[]).map((wc) => {
                              const active = (selectedElement.wireColor || 'amber') === wc;
                              return (
                                <button
                                  key={wc}
                                  type="button"
                                  title={LOGIC_WIRE_COLORS[wc].label}
                                  onClick={() => {
                                    sounds.playClick();
                                    updateSelected({ wireColor: wc });
                                  }}
                                  className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                                    active ? 'border-white scale-110' : 'border-white/25 opacity-75 hover:opacity-100'
                                  }`}
                                  style={{ backgroundColor: LOGIC_WIRE_COLORS[wc].hex }}
                                />
                              );
                            })}
                          </div>

                          <label className="flex items-center justify-between text-[11px] font-bold text-neutral-200 cursor-pointer">
                            <span>Show wires during play</span>
                            <input
                              type="checkbox"
                              checked={selectedElement.showWiresInPlay !== false}
                              onChange={(e) =>
                                updateSelected({ showWiresInPlay: e.target.checked })
                              }
                              className="accent-amber-400"
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              setCursorPickMode(
                                cursorPickMode?.kind === 'wire_target' &&
                                  cursorPickMode.triggerId === selectedElement.id
                                  ? null
                                  : { triggerId: selectedElement.id, kind: 'wire_target' }
                              );
                            }}
                            className={`w-full py-2 px-3 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                              cursorPickMode?.kind === 'wire_target' &&
                              cursorPickMode.triggerId === selectedElement.id
                                ? 'bg-amber-500 text-slate-950 border-amber-200'
                                : 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border-amber-300/40'
                            }`}
                          >
                            {cursorPickMode?.kind === 'wire_target' &&
                            cursorPickMode.triggerId === selectedElement.id
                              ? 'Click a Door, Moving Platform, Bridge, Trapdoor, Laser, or Gate...'
                              : 'Link Wire to Target Block'}
                          </button>

                          {(selectedElement.wireTargetIds || []).length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {(selectedElement.wireTargetIds || []).map((tid) => {
                                const tEl = map.elements.find((e) => e.id === tid);
                                return (
                                  <button
                                    key={tid}
                                    type="button"
                                    title="Click to remove link"
                                    onClick={() => {
                                      sounds.playClick();
                                      updateSelected({
                                        wireTargetIds: (selectedElement.wireTargetIds || []).filter(
                                          (id) => id !== tid
                                        ),
                                      });
                                    }}
                                    className="px-2 py-1 rounded-lg bg-black/40 hover:bg-rose-500/30 border border-white/20 text-[10px] font-bold text-neutral-100 cursor-pointer"
                                  >
                                    {tEl ? tEl.type : 'missing'} x
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}

                      {isLogicTargetElement(selectedElement) && !isLogicSourceElement(selectedElement) && (
                        <label className="flex items-center justify-between text-[11px] font-bold text-neutral-200 cursor-pointer">
                          <span>Invert incoming wire signal</span>
                          <input
                            type="checkbox"
                            checked={Boolean(selectedElement.invertSignal)}
                            onChange={(e) => updateSelected({ invertSignal: e.target.checked })}
                            className="accent-amber-400"
                          />
                        </label>
                      )}
                    </div>
                  )}

                  {/* Switch & Bridge Block Controls */}
                  {(selectedElement.type === 'switchblock' || selectedElement.type === 'bridgeblock') && (
                    <div className="backdrop-blur-md bg-white/5 border border-rose-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-rose-300 font-bold uppercase tracking-wide">
                          {selectedElement.type === 'switchblock' ? 'Switch Color' : 'Bridge Color'}
                        </span>
                        <span className="text-[10px] font-mono text-rose-200 uppercase">
                          {resolveBeatColor(selectedElement.switchColor)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'red', label: 'Red', hex: '#ef4444' },
                            { id: 'blue', label: 'Blue', hex: '#3b82f6' },
                            { id: 'green', label: 'Green', hex: '#22c55e' },
                            { id: 'purple', label: 'Purple', hex: '#a855f7' },
                          ] as const
                        ).map((opt) => {
                          const active = resolveBeatColor(selectedElement.switchColor) === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ switchColor: opt.id as BeatColor });
                              }}
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border flex items-center gap-1.5 transition cursor-pointer ${
                                active
                                  ? 'bg-white/20 border-white text-white'
                                  : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                                style={{ backgroundColor: opt.hex }}
                              />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                      {selectedElement.type === 'bridgeblock' && (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ bridgeDefaultOpen: true });
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              selectedElement.bridgeDefaultOpen !== false
                                ? 'bg-white/20 border-white text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Starts Dashed
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ bridgeDefaultOpen: false });
                            }}
                            className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              selectedElement.bridgeDefaultOpen === false
                                ? 'bg-white/20 border-white text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Starts Solid
                          </button>
                        </div>
                      )}
                      <div className="text-[10px] text-rose-200/85 text-center leading-relaxed">
                        Stepping on a colored Floor Switch toggles all matching Bridge Blocks open or solid.
                      </div>
                    </div>
                  )}

                  {/* Moving Platform & Moving Sawblade Motion Properties */}
                  {(selectedElement.type === 'movingplatform' ||
                    selectedElement.type === 'platform' ||
                    selectedElement.type === 'sawblade') && (
                    <div className="backdrop-blur-md bg-white/5 border border-sky-400/30 rounded-xl p-3 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-sky-300 font-bold uppercase tracking-wide">
                          {selectedElement.type === 'sawblade' ? 'Sawblade Track' : 'Platform Motion'}
                        </span>
                        {selectedElement.type === 'platform' && (
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              const nextMoving = !selectedElement.moving;
                              updateSelected({
                                moving: nextMoving,
                                moveAxis: selectedElement.moveAxis || 'horizontal',
                                moveRange: selectedElement.moveRange || 120,
                                moveSpeed: selectedElement.moveSpeed || 2,
                              });
                            }}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                              selectedElement.moving
                                ? 'bg-sky-500/30 border-sky-300 text-white'
                                : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            {selectedElement.moving ? 'Moving On' : 'Static'}
                          </button>
                        )}
                      </div>

                      {(selectedElement.type === 'movingplatform' ||
                        selectedElement.type === 'sawblade' ||
                        selectedElement.moving) && (
                        <>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(['horizontal', 'vertical'] as const).map((axis) => {
                              const active = (selectedElement.moveAxis || 'horizontal') === axis;
                              return (
                                <button
                                  key={axis}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    updateSelected({ moveAxis: axis });
                                  }}
                                  className={`py-1.5 rounded-lg text-[11px] font-bold border capitalize transition cursor-pointer ${
                                    active
                                      ? 'bg-sky-500/30 border-sky-300 text-white'
                                      : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                                  }`}
                                >
                                  {axis}
                                </button>
                              );
                            })}
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-neutral-300">Travel Range</span>
                              <span className="font-mono text-sky-300 font-bold">
                                {selectedElement.moveRange ?? 120}px
                              </span>
                            </div>
                            <input
                              type="range"
                              min={selectedElement.type === 'sawblade' ? 0 : 32}
                              max={400}
                              step={16}
                              value={selectedElement.moveRange ?? 120}
                              onChange={(e) => updateSelected({ moveRange: Number(e.target.value) })}
                              className="w-full accent-sky-400 cursor-pointer"
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-neutral-300">Speed</span>
                              <span className="font-mono text-sky-300 font-bold">
                                {(selectedElement.moveSpeed ?? (selectedElement.type === 'sawblade' ? 2.4 : 2)).toFixed(1)}x
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.5}
                              max={6}
                              step={0.5}
                              value={selectedElement.moveSpeed ?? (selectedElement.type === 'sawblade' ? 2.4 : 2)}
                              onChange={(e) => updateSelected({ moveSpeed: Number(e.target.value) })}
                              className="w-full accent-sky-400 cursor-pointer"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {/* Black Hole Gravity Controls */}
                  {selectedElement.type === 'blackhole' && (
                    <div className="backdrop-blur-md bg-white/5 border border-purple-400/35 rounded-xl p-3 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-purple-200 font-bold uppercase tracking-wide">
                          Black Hole Gravity
                        </span>
                        <span className="text-[10px] font-mono text-purple-300">Singularity</span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Pull Radius</span>
                          <span className="font-mono text-purple-300 font-bold">
                            {Math.round(selectedElement.blackHoleRadius ?? 160)}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={80}
                          max={380}
                          step={10}
                          value={selectedElement.blackHoleRadius ?? 160}
                          onChange={(e) => updateSelected({ blackHoleRadius: Number(e.target.value) })}
                          className="w-full accent-purple-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Pull Strength</span>
                          <span className="font-mono text-cyan-300 font-bold">
                            {Math.round(selectedElement.blackHoleStrength ?? 420)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={140}
                          max={900}
                          step={20}
                          value={selectedElement.blackHoleStrength ?? 420}
                          onChange={(e) => updateSelected({ blackHoleStrength: Number(e.target.value) })}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </div>

                      <div className="text-[10px] text-purple-200/80 text-center leading-relaxed">
                        Pulls players, pushable crates, and enemies toward the event horizon. Touching the dark core is fatal.
                      </div>
                    </div>
                  )}

                  {/* Falling Platform & Crumble Tile Properties */}
                  {(selectedElement.type === 'fallingplatform' || selectedElement.type === 'crumble') && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/30 rounded-xl p-3 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                          {selectedElement.type === 'fallingplatform' ? 'Falling Behavior' : 'Crumble Behavior'}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">
                            {selectedElement.type === 'fallingplatform' ? 'Drop Delay' : 'Break Delay'}
                          </span>
                          <span className="font-mono text-amber-300 font-bold">
                            {(
                              (selectedElement.fallDelayMs ??
                                (selectedElement.type === 'fallingplatform' ? 250 : 450)) / 1000
                            ).toFixed(2)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={100}
                          max={1500}
                          step={50}
                          value={
                            selectedElement.fallDelayMs ??
                            (selectedElement.type === 'fallingplatform' ? 250 : 450)
                          }
                          onChange={(e) => updateSelected({ fallDelayMs: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Respawn Delay</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {((selectedElement.respawnDelayMs ?? 3000) / 1000).toFixed(1)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1000}
                          max={8000}
                          step={250}
                          value={selectedElement.respawnDelayMs ?? 3000}
                          onChange={(e) => updateSelected({ respawnDelayMs: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      {selectedElement.type === 'crumble' && (
                        <div>
                          <div className="flex items-center justify-between text-xs mb-1.5">
                            <span className="text-neutral-300">Crumble Skin</span>
                            <span className="font-mono text-[#7dd3fc] font-bold">
                              {selectedElement.crumbleSkin === 'brittle_ice' ? 'Brittle Ice' : 'Classic'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ crumbleSkin: 'classic' });
                              }}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                                selectedElement.crumbleSkin !== 'brittle_ice'
                                  ? 'bg-white/20 border-white/40 text-white'
                                  : 'bg-white/[0.04] border-white/10 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span className="w-2.5 h-2.5 rounded-sm bg-[#78716c] border border-white/30" />
                              <span>Classic</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ crumbleSkin: 'brittle_ice' });
                              }}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                                selectedElement.crumbleSkin === 'brittle_ice'
                                  ? 'bg-[#0284c7]/45 border-[#38bdf8] text-[#e0f2fe]'
                                  : 'bg-white/[0.04] border-white/10 text-neutral-300 hover:bg-white/10'
                              }`}
                            >
                              <span className="w-2.5 h-2.5 rounded-sm bg-[#7dd3fc] border border-white/60" />
                              <span>Brittle Ice</span>
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="text-[10px] text-amber-200/85 text-center leading-relaxed">
                        {selectedElement.type === 'fallingplatform'
                          ? 'Shakes briefly when stepped on, drops down, and respawns automatically.'
                          : 'Shakes and shatters into fragments when stood on, then reforms after respawn delay.'}
                      </div>
                    </div>
                  )}

                  {/* Gravity Pipe Properties */}
                  {selectedElement.type === 'gravitypipe' && (
                    <div className="backdrop-blur-md bg-white/5 border border-slate-300/30 rounded-xl p-3 flex flex-col gap-3">
                      <span className="text-xs text-slate-200 font-bold uppercase tracking-wide">
                        Gravity Pipe Load
                      </span>
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Enemy Collapse Limit</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {selectedElement.pipeEnemyLimit ?? 3} enemies
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={8}
                          step={1}
                          value={selectedElement.pipeEnemyLimit ?? 3}
                          onChange={(e) => updateSelected({ pipeEnemyLimit: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Crack Delay (Big / Overloaded)</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {((selectedElement.pipeCollapseMs ?? 1300) / 1000).toFixed(2)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={400}
                          max={3000}
                          step={100}
                          value={selectedElement.pipeCollapseMs ?? 1300}
                          onChange={(e) => updateSelected({ pipeCollapseMs: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Repair Delay</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {((selectedElement.respawnDelayMs ?? 3500) / 1000).toFixed(1)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1000}
                          max={8000}
                          step={250}
                          value={selectedElement.respawnDelayMs ?? 3500}
                          onChange={(e) => updateSelected({ respawnDelayMs: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div className="text-[10px] text-slate-300/85 text-center leading-relaxed">
                        Normal players make it bend slightly. Big scaled players or too many enemies make it creak, crack, and collapse.
                      </div>
                    </div>
                  )}

                  {/* Trapdoor Properties */}
                  {selectedElement.type === 'trapdoor' && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/30 rounded-xl p-3 flex flex-col gap-3">
                      <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                        Trapdoor Timing
                      </span>
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Open Delay on Step</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {((selectedElement.trapDelayMs ?? 220) / 1000).toFixed(2)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1200}
                          step={40}
                          value={selectedElement.trapDelayMs ?? 220}
                          onChange={(e) => updateSelected({ trapDelayMs: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-neutral-300">Stay Open Duration</span>
                          <span className="font-mono text-amber-300 font-bold">
                            {((selectedElement.trapRecloseMs ?? 2000) / 1000).toFixed(1)}s
                          </span>
                        </div>
                        <input
                          type="range"
                          min={600}
                          max={6000}
                          step={200}
                          value={selectedElement.trapRecloseMs ?? 2000}
                          onChange={(e) => updateSelected({ trapRecloseMs: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div className="text-[10px] text-amber-200/85 text-center leading-relaxed">
                        Swings open downward shortly after stepping on it (or immediately when pressing Down) so players fall through.
                      </div>
                    </div>
                  )}

                  {/* Trigger Logic Block Controls */}
                  {selectedElement.type === 'trigger' && (() => {
                    const shapeOpts: Array<{ id: TriggerShapeType; label: string }> = [
                      { id: 'diamond', label: 'Diamond' },
                      { id: 'bolt', label: 'Bolt' },
                      { id: 'star', label: 'Star' },
                      { id: 'triangle', label: 'Triangle' },
                      { id: 'circle', label: 'Circle' },
                    ];
                    const eventOpts: Array<{ id: TriggerEventType; label: string }> = [
                      { id: 'on_touch_trigger', label: 'Touch Trigger' },
                      { id: 'on_start', label: 'Game Starts' },
                      { id: 'on_touch_block', label: 'Touch Block' },
                      { id: 'on_near_trigger', label: 'Near Trigger' },
                      { id: 'on_collect_all_coins', label: 'All Coins Collected' },
                      { id: 'on_jump', label: 'Player Jumps' },
                    ];
                    const enemyOpts: Array<{ id: SpawnableEnemyType; label: string }> = [
                      { id: 'chaser', label: 'Chaser' },
                      { id: 'hopper', label: 'Hopper' },
                      { id: 'flyer', label: 'Flyer Drone' },
                      { id: 'turret', label: 'Plasma Turret' },
                      { id: 'shieldguard', label: 'Shield Guard' },
                      { id: 'spider', label: 'Spider' },
                      { id: 'spikeball', label: 'Saw Spikeball' },
                      { id: 'boss', label: 'Boss Enemy' },
                      { id: 'dragon', label: 'Dragon (Hatched)' },
                    ];
                    const curShape = selectedElement.triggerShape || 'diamond';
                    const curEvent = selectedElement.triggerEvent || 'on_touch_trigger';
                    const curOnce = selectedElement.triggerOnce !== false;
                    const outputs: TriggerOutputAction[] =
                      selectedElement.triggerOutputs && selectedElement.triggerOutputs.length > 0
                        ? selectedElement.triggerOutputs
                        : [{ id: 'out_1', action: 'say', text: 'Watch out!' }];

                    const patchOutputs = (nextOutputs: TriggerOutputAction[]) => {
                      updateSelected({ triggerOutputs: nextOutputs });
                    };

                    const describeTarget = (id?: string) => {
                      if (!id) return null;
                      const el = map.elements.find((e) => e.id === id);
                      if (!el) return 'Missing object (re-select)';
                      const label =
                        el.customName ||
                        combinedPalette.find((p) => p.type === el.type)?.label ||
                        el.type;
                      return `${label} (${Math.round(el.x)}, ${Math.round(el.y)})`;
                    };

                    return (
                      <div className="backdrop-blur-xl bg-white/10 border border-sky-300/35 rounded-xl p-3 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-sky-200 font-bold uppercase tracking-wide">
                            Trigger Setup
                          </span>
                          <span className="text-[10px] font-mono text-sky-100/80">
                            Hidden In Game
                          </span>
                        </div>

                        {/* Shape Selector */}
                        <div>
                          <div className="text-[11px] font-semibold text-neutral-200 mb-1.5">
                            Editor Shape
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {shapeOpts.map((sh) => {
                              const active = curShape === sh.id;
                              return (
                                <button
                                  key={sh.id}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    updateSelected({ triggerShape: sh.id });
                                  }}
                                  className={`py-1 px-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                    active
                                      ? 'backdrop-blur-md bg-sky-400/35 border-sky-200 text-white'
                                      : 'backdrop-blur-md bg-white/5 border-white/15 text-neutral-300 hover:bg-white/15'
                                  }`}
                                >
                                  {sh.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Event Selector */}
                        <div>
                          <div className="text-[11px] font-semibold text-neutral-200 mb-1.5">
                            When Event Happens
                          </div>
                          <select
                            value={curEvent}
                            onChange={(e) => {
                              sounds.playClick();
                              const nextEv = e.target.value as TriggerEventType;
                              updateSelected({ triggerEvent: nextEv });
                            }}
                            className="w-full rounded-lg backdrop-blur-md bg-slate-950/60 border border-white/25 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-300"
                          >
                            {eventOpts.map((ev) => (
                              <option key={ev.id} value={ev.id} className="bg-slate-900 text-white">
                                {ev.label}
                              </option>
                            ))}
                          </select>

                          {curEvent === 'on_touch_block' && (
                            <div className="mt-2 rounded-lg backdrop-blur-md bg-white/5 border border-sky-300/30 p-2 flex flex-col gap-1.5">
                              <div className="text-[10px] text-sky-100/90">
                                {selectedElement.triggerTargetBlockId
                                  ? `Linked: ${describeTarget(selectedElement.triggerTargetBlockId)}`
                                  : 'No block linked yet'}
                              </div>
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    setCursorPickMode({
                                      triggerId: selectedElement.id,
                                      kind: 'event_block',
                                    });
                                  }}
                                  className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                    cursorPickMode?.kind === 'event_block' &&
                                    cursorPickMode?.triggerId === selectedElement.id
                                      ? 'bg-sky-400/40 border-sky-200 text-white'
                                      : 'bg-white/10 hover:bg-white/20 border-white/25 text-sky-100'
                                  }`}
                                >
                                  {cursorPickMode?.kind === 'event_block' &&
                                  cursorPickMode?.triggerId === selectedElement.id
                                    ? 'Click Block on Canvas...'
                                    : 'Select Block with Cursor'}
                                </button>
                                {selectedElement.triggerTargetBlockId && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      updateSelected({ triggerTargetBlockId: undefined });
                                    }}
                                    className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-rose-500/30 border border-white/20 text-neutral-200 cursor-pointer"
                                  >
                                    Clear
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Fire Mode */}
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ triggerOnce: true });
                            }}
                            className={`py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              curOnce
                                ? 'bg-sky-400/35 border-sky-200 text-white'
                                : 'bg-white/5 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Run Once
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ triggerOnce: false });
                            }}
                            className={`py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              !curOnce
                                ? 'bg-sky-400/35 border-sky-200 text-white'
                                : 'bg-white/5 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Repeat
                          </button>
                        </div>

                        {/* Trigger Outputs */}
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-neutral-200">
                              Outputs ({outputs.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                patchOutputs([
                                  ...outputs,
                                  {
                                    id: `out_${Date.now().toString(36)}_${outputs.length}`,
                                    action: 'say',
                                    text: 'Triggered!',
                                  },
                                ]);
                              }}
                              className="px-2 py-1 rounded-lg backdrop-blur-md bg-white/15 hover:bg-white/25 border border-white/25 text-[10px] font-bold text-white cursor-pointer"
                            >
                              + Add Output
                            </button>
                          </div>

                          {outputs.map((out, idx) => (
                            <div
                              key={out.id || idx}
                              className="rounded-xl backdrop-blur-md bg-slate-950/45 border border-white/20 p-2.5 flex flex-col gap-2"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <div className="grid grid-cols-4 gap-1 flex-1">
                                  {(
                                    [
                                      { id: 'say', label: 'Say' },
                                      { id: 'spawn', label: 'Spawn' },
                                      { id: 'delete', label: 'Delete' },
                                      { id: 'music', label: 'Music' },
                                    ] as const
                                  ).map((act) => {
                                    const isAct = out.action === act.id;
                                    return (
                                      <button
                                        key={act.id}
                                        type="button"
                                        onClick={() => {
                                          sounds.playClick();
                                          const next = [...outputs];
                                          next[idx] = {
                                            ...out,
                                            action: act.id,
                                            text: act.id === 'say' ? out.text ?? 'Watch out!' : out.text,
                                            spawnEnemyType:
                                              act.id === 'spawn'
                                                ? out.spawnEnemyType || 'chaser'
                                                : out.spawnEnemyType,
                                            spawnCount:
                                              act.id === 'spawn' ? out.spawnCount || 3 : out.spawnCount,
                                            music:
                                              act.id === 'music'
                                                ? out.music || {
                                                    source: 'builtin',
                                                    builtinId: BUILTIN_MUSIC_TRACKS[0].id,
                                                    volume: 0.72,
                                                    loop: true,
                                                  }
                                                : out.music,
                                          };
                                          patchOutputs(next);
                                        }}
                                        className={`py-1 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                                          isAct
                                            ? 'bg-sky-400/35 border-sky-200 text-white'
                                            : 'bg-white/5 border-white/15 text-neutral-300 hover:bg-white/10'
                                        }`}
                                      >
                                        {act.label}
                                      </button>
                                    );
                                  })}
                                </div>
                                {outputs.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      sounds.playClick();
                                      patchOutputs(outputs.filter((_, i) => i !== idx));
                                    }}
                                    className="px-1.5 py-1 rounded-md bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/30 text-[10px] font-bold text-rose-200 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                )}
                              </div>

                              {out.action === 'say' && (
                                <input
                                  type="text"
                                  maxLength={120}
                                  value={out.text ?? ''}
                                  onChange={(e) => {
                                    const next = [...outputs];
                                    next[idx] = { ...out, text: e.target.value };
                                    patchOutputs(next);
                                  }}
                                  placeholder="Message shown on screen..."
                                  className="w-full rounded-lg backdrop-blur-md bg-white/10 border border-white/20 px-2.5 py-1.5 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-sky-300"
                                />
                              )}

                              {out.action === 'spawn' && (
                                <div className="flex flex-col gap-2">
                                  <div className="flex gap-1.5 items-center">
                                    <select
                                      value={out.spawnEnemyType || 'chaser'}
                                      onChange={(e) => {
                                        const next = [...outputs];
                                        next[idx] = {
                                          ...out,
                                          spawnEnemyType: e.target.value as SpawnableEnemyType,
                                        };
                                        patchOutputs(next);
                                      }}
                                      className="flex-1 rounded-lg backdrop-blur-md bg-slate-950/60 border border-white/20 px-2 py-1.5 text-xs text-white focus:outline-none focus:border-sky-300"
                                    >
                                      {enemyOpts.map((en) => (
                                        <option key={en.id} value={en.id} className="bg-slate-900 text-white">
                                          {en.label}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="number"
                                      min={1}
                                      max={100}
                                      value={out.spawnCount ?? 3}
                                      onChange={(e) => {
                                        const val = Math.max(1, Math.min(100, Number(e.target.value) || 1));
                                        const next = [...outputs];
                                        next[idx] = { ...out, spawnCount: val };
                                        patchOutputs(next);
                                      }}
                                      className="w-16 rounded-lg backdrop-blur-md bg-white/10 border border-white/20 px-2 py-1.5 text-xs font-mono text-white text-center focus:outline-none focus:border-sky-300"
                                    />
                                  </div>
                                </div>
                              )}

                              {out.action === 'delete' && (
                                <div className="flex flex-col gap-1.5">
                                  <div className="text-[10px] text-rose-100/90">
                                    {out.targetElementId
                                      ? `Will hide: ${describeTarget(out.targetElementId)}`
                                      : 'No object selected yet'}
                                  </div>
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        sounds.playClick();
                                        setCursorPickMode({
                                          triggerId: selectedElement.id,
                                          kind: 'delete_object',
                                          outputIndex: idx,
                                        });
                                      }}
                                      className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                        cursorPickMode?.kind === 'delete_object' &&
                                        cursorPickMode?.triggerId === selectedElement.id &&
                                        cursorPickMode?.outputIndex === idx
                                          ? 'bg-rose-400/40 border-rose-200 text-white'
                                          : 'bg-white/10 hover:bg-white/20 border-white/25 text-rose-100'
                                      }`}
                                    >
                                      {cursorPickMode?.kind === 'delete_object' &&
                                      cursorPickMode?.triggerId === selectedElement.id &&
                                      cursorPickMode?.outputIndex === idx
                                        ? 'Click Object on Canvas...'
                                        : 'Select Object with Cursor'}
                                    </button>
                                    {out.targetElementId && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          sounds.playClick();
                                          const next = [...outputs];
                                          next[idx] = { ...out, targetElementId: undefined };
                                          patchOutputs(next);
                                        }}
                                        className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white/10 hover:bg-rose-500/30 border border-white/20 text-neutral-200 cursor-pointer"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}

                              {out.action === 'music' && (() => {
                                const trigMusic: MapMusicConfig = out.music || {
                                  source: 'builtin',
                                  builtinId: BUILTIN_MUSIC_TRACKS[0].id,
                                  volume: 0.72,
                                  loop: true,
                                };
                                const updateTriggerMusic = (nextMusic: MapMusicConfig) => {
                                  const next = [...outputs];
                                  next[idx] = { ...out, music: nextMusic };
                                  patchOutputs(next);
                                };
                                return (
                                  <div className="flex flex-col gap-2">
                                    <div className="grid grid-cols-2 gap-1 p-1 rounded-lg backdrop-blur-md bg-white/5 border border-white/15">
                                      {(
                                        [
                                          { id: 'builtin', label: 'Built-In' },
                                          { id: 'sound_editor', label: 'Sound Editor' },
                                          { id: 'upload', label: 'Upload File' },
                                          { id: 'none', label: 'Stop Music' },
                                        ] as { id: MapMusicSource; label: string }[]
                                      ).map((srcOpt) => {
                                        const isSrc = trigMusic.source === srcOpt.id;
                                        return (
                                          <button
                                            key={srcOpt.id}
                                            type="button"
                                            onClick={() => {
                                              sounds.playClick();
                                              musicPlayer.stop();
                                              setMusicPreviewPlaying(false);
                                              setTriggerMusicUploadError(null);
                                              if (srcOpt.id === 'none') {
                                                updateTriggerMusic({ source: 'none' });
                                              } else if (srcOpt.id === 'builtin') {
                                                updateTriggerMusic({
                                                  source: 'builtin',
                                                  builtinId: trigMusic.builtinId || BUILTIN_MUSIC_TRACKS[0].id,
                                                  volume: trigMusic.volume ?? 0.72,
                                                  loop: trigMusic.loop ?? true,
                                                });
                                              } else if (srcOpt.id === 'sound_editor') {
                                                const picked =
                                                  soundEditorTracks.find((t) => t.id === trigMusic.soundTrackId) ||
                                                  soundEditorTracks[0];
                                                updateTriggerMusic({
                                                  source: 'sound_editor',
                                                  soundTrackId: picked?.id,
                                                  soundTrackTitle: picked?.title,
                                                  soundTrack: picked,
                                                  volume: trigMusic.volume ?? 0.72,
                                                  loop: trigMusic.loop ?? true,
                                                });
                                              } else {
                                                updateTriggerMusic({
                                                  source: 'upload',
                                                  uploadedFileName: trigMusic.uploadedFileName,
                                                  uploadedAudioDataUrl: trigMusic.uploadedAudioDataUrl,
                                                  volume: trigMusic.volume ?? 0.72,
                                                  loop: trigMusic.loop ?? true,
                                                });
                                              }
                                            }}
                                            className={`py-1 px-1.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                                              isSrc
                                                ? 'bg-violet-500/45 border border-violet-300/60 text-white'
                                                : 'text-neutral-300 hover:bg-white/10 border border-transparent'
                                            }`}
                                          >
                                            {srcOpt.label}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    {trigMusic.source === 'builtin' && (
                                      <select
                                        value={trigMusic.builtinId || BUILTIN_MUSIC_TRACKS[0].id}
                                        onChange={(e) => {
                                          const nextMusic: MapMusicConfig = {
                                            ...trigMusic,
                                            source: 'builtin',
                                            builtinId: e.target.value,
                                          };
                                          updateTriggerMusic(nextMusic);
                                          if (musicPreviewPlaying) {
                                            musicPlayer.playMapMusic(nextMusic);
                                          }
                                        }}
                                        className="w-full backdrop-blur-md bg-slate-950/60 border border-white/20 rounded-lg px-2 py-1.5 text-white text-[11px] font-bold focus:outline-none focus:border-violet-400"
                                      >
                                        {BUILTIN_MUSIC_TRACKS.map((t) => (
                                          <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                                            {t.title} ({t.mood})
                                          </option>
                                        ))}
                                      </select>
                                    )}

                                    {trigMusic.source === 'sound_editor' && (
                                      <div className="space-y-1.5">
                                        {loadingSoundTracks ? (
                                          <div className="text-[10px] text-neutral-300">
                                            Loading Sound Editor tracks...
                                          </div>
                                        ) : soundEditorTracks.length > 0 ? (
                                          <select
                                            value={trigMusic.soundTrackId || soundEditorTracks[0]?.id || ''}
                                            onChange={(e) => {
                                              const picked = soundEditorTracks.find(
                                                (t) => t.id === e.target.value
                                              );
                                              const nextMusic: MapMusicConfig = {
                                                ...trigMusic,
                                                source: 'sound_editor',
                                                soundTrackId: picked?.id,
                                                soundTrackTitle: picked?.title,
                                                soundTrack: picked,
                                              };
                                              updateTriggerMusic(nextMusic);
                                              if (musicPreviewPlaying) {
                                                musicPlayer.playMapMusic(nextMusic);
                                              }
                                            }}
                                            className="w-full backdrop-blur-md bg-slate-950/60 border border-white/20 rounded-lg px-2 py-1.5 text-white text-[11px] font-bold focus:outline-none focus:border-violet-400"
                                          >
                                            {soundEditorTracks.map((t) => (
                                              <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                                                {t.title} ({t.bpm} BPM)
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <div className="text-[10px] text-neutral-300 backdrop-blur-md bg-white/5 border border-white/10 rounded-lg p-1.5">
                                            No saved Sound Editor tracks yet.
                                          </div>
                                        )}

                                        {onOpenSoundEditor && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              sounds.playClick();
                                              musicPlayer.stop();
                                              setMusicPreviewPlaying(false);
                                              onOpenSoundEditor(mapRef.current, trigMusic.soundTrackId);
                                            }}
                                            className="w-full py-1.5 rounded-lg backdrop-blur-md bg-violet-500/35 hover:bg-violet-500/50 border border-violet-300/50 text-white text-[10px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                          >
                                            <Music className="w-3 h-3" />
                                            <span>Open Sound Editor</span>
                                          </button>
                                        )}
                                      </div>
                                    )}

                                    {trigMusic.source === 'upload' && (
                                      <div className="space-y-1.5">
                                        <label className="w-full py-1.5 rounded-lg backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/25 text-white text-[10px] font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                                          <Upload className="w-3 h-3" />
                                          <span>
                                            {trigMusic.uploadedAudioDataUrl
                                              ? 'Replace Audio File'
                                              : 'Upload Audio File'}
                                          </span>
                                          <input
                                            type="file"
                                            accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                                            className="hidden"
                                            onChange={async (e) => {
                                              const file = e.target.files?.[0];
                                              e.target.value = '';
                                              if (!file) return;
                                              setTriggerMusicUploadError(null);
                                              try {
                                                const processed = await processUploadedAudioFile(file);
                                                const nextMusic: MapMusicConfig = {
                                                  source: 'upload',
                                                  uploadedFileName: processed.fileName,
                                                  uploadedAudioDataUrl: processed.dataUrl,
                                                  volume: trigMusic.volume ?? 0.72,
                                                  loop: trigMusic.loop ?? true,
                                                };
                                                updateTriggerMusic(nextMusic);
                                                if (musicPreviewPlaying) {
                                                  musicPlayer.playMapMusic(nextMusic);
                                                }
                                              } catch (err) {
                                                setTriggerMusicUploadError(
                                                  err instanceof Error
                                                    ? err.message
                                                    : 'Could not load audio file.'
                                                );
                                              }
                                            }}
                                          />
                                        </label>

                                        {trigMusic.uploadedFileName && (
                                          <div className="px-2 py-1 rounded-lg backdrop-blur-md bg-white/5 border border-white/15 text-[10px] text-violet-100 font-bold truncate">
                                            {trigMusic.uploadedFileName}
                                          </div>
                                        )}

                                        {triggerMusicUploadError && (
                                          <div className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-[10px] text-rose-200 font-semibold">
                                            {triggerMusicUploadError}
                                          </div>
                                        )}
                                      </div>
                                    )}

                                    {trigMusic.source !== 'none' && (
                                      <div className="space-y-1.5 pt-1 border-t border-white/10">
                                        <div className="flex items-center justify-between text-[10px] text-neutral-300">
                                          <span>Volume</span>
                                          <span className="font-mono font-bold">
                                            {Math.round((trigMusic.volume ?? 0.72) * 100)}%
                                          </span>
                                        </div>
                                        <input
                                          type="range"
                                          min={10}
                                          max={100}
                                          step={5}
                                          value={Math.round((trigMusic.volume ?? 0.72) * 100)}
                                          onChange={(e) => {
                                            const vol = Number(e.target.value) / 100;
                                            musicPlayer.setVolume(vol);
                                            updateTriggerMusic({
                                              ...trigMusic,
                                              volume: vol,
                                            });
                                          }}
                                          className="w-full accent-violet-400 cursor-pointer"
                                        />
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              sounds.playClick();
                                              if (musicPreviewPlaying) {
                                                musicPlayer.stop();
                                                setMusicPreviewPlaying(false);
                                              } else {
                                                musicPlayer.playMapMusic(trigMusic);
                                                setMusicPreviewPlaying(true);
                                              }
                                            }}
                                            className={`flex-1 py-1 px-2 rounded-lg backdrop-blur-md border text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer ${
                                              musicPreviewPlaying
                                                ? 'bg-rose-500/40 border-rose-300/60 text-white'
                                                : 'bg-emerald-500/35 border-emerald-300/60 text-white'
                                            }`}
                                          >
                                            {musicPreviewPlaying ? (
                                              <>
                                                <Square className="w-2.5 h-2.5 fill-current" />
                                                <span>Stop</span>
                                              </>
                                            ) : (
                                              <>
                                                <Play className="w-2.5 h-2.5 fill-current" />
                                                <span>Preview</span>
                                              </>
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              sounds.playClick();
                                              updateTriggerMusic({
                                                ...trigMusic,
                                                loop: trigMusic.loop === false,
                                              });
                                            }}
                                            className={`py-1 px-2 rounded-lg backdrop-blur-md border text-[10px] font-bold cursor-pointer ${
                                              trigMusic.loop !== false
                                                ? 'bg-sky-500/30 border-sky-300/50 text-sky-100'
                                                : 'bg-white/10 border-white/15 text-neutral-300'
                                            }`}
                                          >
                                            {trigMusic.loop !== false ? 'Loop On' : 'Once'}
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Enemy Spawner Controls */}
                  {selectedElement.type === 'spawner' && (() => {
                    const enemyOpts: Array<{ id: SpawnableEnemyType; label: string }> = [
                      { id: 'chaser', label: 'Chaser' },
                      { id: 'hopper', label: 'Hopper' },
                      { id: 'flyer', label: 'Flyer Drone' },
                      { id: 'turret', label: 'Plasma Turret' },
                      { id: 'shieldguard', label: 'Shield Guard' },
                      { id: 'spider', label: 'Spider' },
                      { id: 'spikeball', label: 'Saw Spikeball' },
                      { id: 'boss', label: 'Boss Enemy' },
                      { id: 'dragon', label: 'Dragon (Hatched)' },
                    ];
                    const curMode = selectedElement.spawnerMode || 'forever';
                    const curInterval = selectedElement.spawnerIntervalSec ?? 3;
                    const curMaxCount = selectedElement.spawnerMaxCount ?? 5;
                    const curDuration = selectedElement.spawnerDurationSec ?? 20;

                    return (
                      <div className="backdrop-blur-xl bg-white/10 border border-rose-300/35 rounded-xl p-3 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-rose-200 font-bold uppercase tracking-wide">
                            Enemy Spawner
                          </span>
                          <span className="text-[10px] font-mono text-rose-100/80 uppercase">
                            {curMode === 'forever' ? 'Forever' : `Max ${curMaxCount}`}
                          </span>
                        </div>

                        <div>
                          <div className="text-[11px] font-semibold text-neutral-200 mb-1">
                            Enemy Type
                          </div>
                          <select
                            value={selectedElement.spawnEnemyType || 'chaser'}
                            onChange={(e) => {
                              sounds.playClick();
                              updateSelected({
                                spawnEnemyType: e.target.value as SpawnableEnemyType,
                              });
                            }}
                            className="w-full rounded-lg backdrop-blur-md bg-slate-950/60 border border-white/25 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-rose-300"
                          >
                            {enemyOpts.map((en) => (
                              <option key={en.id} value={en.id} className="bg-slate-900 text-white">
                                {en.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ spawnerMode: 'forever' });
                            }}
                            className={`py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              curMode === 'forever'
                                ? 'bg-rose-500/35 border-rose-200 text-white'
                                : 'bg-white/5 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Forever
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ spawnerMode: 'max_duration' });
                            }}
                            className={`py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                              curMode === 'max_duration'
                                ? 'bg-rose-500/35 border-rose-200 text-white'
                                : 'bg-white/5 border-white/15 text-neutral-300 hover:bg-white/10'
                            }`}
                          >
                            Max 1-100 & Time
                          </button>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs mb-1">
                            <span className="text-neutral-200">Spawn Every</span>
                            <span className="font-mono text-rose-200 font-bold">
                              {curInterval}s
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={0.5}
                              max={30}
                              step={0.5}
                              value={Math.min(30, curInterval)}
                              onChange={(e) =>
                                updateSelected({ spawnerIntervalSec: Number(e.target.value) })
                              }
                              className="flex-1 accent-rose-400 cursor-pointer"
                            />
                            <input
                              type="number"
                              min={0.5}
                              max={120}
                              step={0.5}
                              value={curInterval}
                              onChange={(e) =>
                                updateSelected({
                                  spawnerIntervalSec: Math.max(
                                    0.5,
                                    Math.min(120, Number(e.target.value) || 0.5)
                                  ),
                                })
                              }
                              className="w-16 rounded-lg backdrop-blur-md bg-white/10 border border-white/20 px-2 py-1 text-xs font-mono text-white text-center focus:outline-none"
                            />
                          </div>
                        </div>

                        {curMode === 'max_duration' && (
                          <>
                            <div>
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-neutral-200">Max Spawns (1-100)</span>
                                <span className="font-mono text-rose-200 font-bold">
                                  {curMaxCount}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="range"
                                  min={1}
                                  max={100}
                                  step={1}
                                  value={curMaxCount}
                                  onChange={(e) =>
                                    updateSelected({ spawnerMaxCount: Number(e.target.value) })
                                  }
                                  className="flex-1 accent-rose-400 cursor-pointer"
                                />
                                <input
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={curMaxCount}
                                  onChange={(e) =>
                                    updateSelected({
                                      spawnerMaxCount: Math.max(
                                        1,
                                        Math.min(100, Number(e.target.value) || 1)
                                      ),
                                    })
                                  }
                                  className="w-16 rounded-lg backdrop-blur-md bg-white/10 border border-white/20 px-2 py-1 text-xs font-mono text-white text-center focus:outline-none"
                                />
                              </div>
                            </div>

                            <div>
                              <div className="flex items-center justify-between text-xs mb-1">
                                <span className="text-neutral-200">Active Duration</span>
                                <span className="font-mono text-rose-200 font-bold">
                                  {curDuration}s
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="range"
                                  min={1}
                                  max={180}
                                  step={1}
                                  value={Math.min(180, curDuration)}
                                  onChange={(e) =>
                                    updateSelected({ spawnerDurationSec: Number(e.target.value) })
                                  }
                                  className="flex-1 accent-rose-400 cursor-pointer"
                                />
                                <input
                                  type="number"
                                  min={1}
                                  max={600}
                                  value={curDuration}
                                  onChange={(e) =>
                                    updateSelected({
                                      spawnerDurationSec: Math.max(
                                        1,
                                        Math.min(600, Number(e.target.value) || 1)
                                      ),
                                    })
                                  }
                                  className="w-16 rounded-lg backdrop-blur-md bg-white/10 border border-white/20 px-2 py-1 text-xs font-mono text-white text-center focus:outline-none"
                                />
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* Coin Vault Info */}
                  {selectedElement.type === 'coinvault' && (
                    <div className="backdrop-blur-md bg-amber-500/10 border border-amber-400/30 rounded-xl p-3 text-[11px] text-amber-200 leading-relaxed">
                      <div className="font-bold text-amber-300 mb-1">Coin Vault Finish Gate</div>
                      Remains locked until the player collects every coin, Christmas Present, and custom coin object on the map!
                    </div>
                  )}

                  {/* Star Coin Status Info */}
                  {selectedElement.type === 'starcoin' && (() => {
                    const totalPlaced = map.elements.filter((e) => e.type === 'starcoin').length;
                    return (
                      <div
                        className={`backdrop-blur-md rounded-xl p-3 text-[11px] leading-relaxed border ${
                          totalPlaced === 3
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
                            : 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold mb-1">
                          <span className="text-amber-300">Star Coins Rule</span>
                          <span className="font-mono text-xs">{totalPlaced} / 3 Placed</span>
                        </div>
                        {totalPlaced === 3
                          ? 'All 3 Star Coins are placed! This map is ready to verify and publish.'
                          : `Place ${3 - totalPlaced} more Star Coin${3 - totalPlaced === 1 ? '' : 's'}. Maps that use Star Coins must have exactly 3.`}
                      </div>
                    );
                  })()}

                  {/* Pushable Crate Controls */}
                  {selectedElement.type === 'crate' && (
                    <div className="backdrop-blur-md bg-white/5 border border-amber-400/30 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-amber-300 font-bold uppercase tracking-wide">
                          Pushable Crate
                        </span>
                      </div>
                      <label className="flex items-center justify-between gap-2 text-xs text-neutral-200 cursor-pointer">
                        <span>Respawn if fallen in lava/void</span>
                        <input
                          type="checkbox"
                          checked={selectedElement.crateRespawn !== false}
                          onChange={(e) => {
                            sounds.playClick();
                            updateSelected({ crateRespawn: e.target.checked });
                          }}
                          className="accent-amber-400 w-4 h-4 cursor-pointer"
                        />
                      </label>
                      <div>
                        <span className="text-[10px] text-neutral-300 font-semibold block mb-1.5">
                          Crate Finish
                        </span>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[
                            { hex: '#b45309', name: 'Oak' },
                            { hex: '#78350f', name: 'Dark' },
                            { hex: '#475569', name: 'Steel' },
                            { hex: '#0284c7', name: 'Frost' },
                            { hex: '#7c3aed', name: 'Arcane' },
                          ].map((sw) => {
                            const active = (selectedElement.crateColor || '#b45309') === sw.hex;
                            return (
                              <button
                                key={sw.hex}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  updateSelected({ crateColor: sw.hex });
                                }}
                                title={sw.name}
                                className={`h-7 rounded-lg border transition cursor-pointer ${
                                  active ? 'border-white ring-2 ring-amber-300' : 'border-white/20 opacity-80 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: sw.hex }}
                              />
                            );
                          })}
                        </div>
                      </div>
                      <div className="text-[10px] text-amber-100/80 leading-relaxed">
                        Players can push, stand on, stack crates, hold down Floor Switches, and shield against turret bolts.
                      </div>
                    </div>
                  )}

                  {/* Fog Zone Controls */}
                  {selectedElement.type === 'fogzone' && (
                    <div className="backdrop-blur-md bg-white/5 border border-slate-400/35 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-sky-200 font-bold uppercase tracking-wide">
                          Fog Zone Settings
                        </span>
                        <span className="text-[11px] font-mono text-sky-300">
                          {Math.round((selectedElement.fogIntensity ?? 0.88) * 100)}%
                        </span>
                      </div>
                      <div>
                        <label className="text-[10px] text-neutral-300 font-semibold block mb-1">
                          Fog Darkness
                        </label>
                        <input
                          type="range"
                          min={0.4}
                          max={0.98}
                          step={0.02}
                          value={selectedElement.fogIntensity ?? 0.88}
                          onChange={(e) => updateSelected({ fogIntensity: Number(e.target.value) })}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-neutral-300 font-semibold mb-1">
                          <span>Light Radius</span>
                          <span className="font-mono text-amber-200">
                            {Math.round(selectedElement.fogLightRadius ?? 185)}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={95}
                          max={360}
                          step={5}
                          value={selectedElement.fogLightRadius ?? 185}
                          onChange={(e) => updateSelected({ fogLightRadius: Number(e.target.value) })}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-neutral-300 font-semibold block mb-1.5">
                          Fog Color
                        </span>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[
                            { hex: '#020617', name: 'Midnight' },
                            { hex: '#0f172a', name: 'Slate' },
                            { hex: '#1e1b4b', name: 'Violet' },
                            { hex: '#2a0a12', name: 'Crimson' },
                            { hex: '#052e16', name: 'Swamp' },
                          ].map((sw) => {
                            const active = (selectedElement.fogColor || '#020617') === sw.hex;
                            return (
                              <button
                                key={sw.hex}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  updateSelected({ fogColor: sw.hex });
                                }}
                                title={sw.name}
                                className={`h-7 rounded-lg border transition cursor-pointer ${
                                  active ? 'border-white ring-2 ring-sky-300' : 'border-white/20 opacity-80 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: sw.hex }}
                              />
                            );
                          })}
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-200/80 leading-relaxed">
                        Players, Street Lanterns, Jack-o-lanterns, and Lava automatically cut glowing light circles through this fog! Grab its dashed border or top pill to move or resize.
                      </div>
                    </div>
                  )}

                  {/* Building Material Color Controls */}
                  {(selectedElement.type === 'metal' ||
                    selectedElement.type === 'brick' ||
                    selectedElement.type === 'wood' ||
                    selectedElement.type === 'stone' ||
                    selectedElement.type === 'girder' ||
                    selectedElement.type === 'scaffold' ||
                    selectedElement.type === 'pillar') && (
                    <div className="backdrop-blur-md bg-white/5 border border-white/15 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-neutral-200 font-bold uppercase tracking-wide">
                          Material Finish
                        </span>
                        {selectedElement.color && (
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSelected({ color: undefined });
                            }}
                            className="text-[10px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
                          >
                            Reset Default
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-6 gap-1.5">
                        {[
                          { hex: '#94a3b8', name: 'Steel' },
                          { hex: '#b91c1c', name: 'Crimson Brick' },
                          { hex: '#92400e', name: 'Oak' },
                          { hex: '#64748b', name: 'Slate Stone' },
                          { hex: '#d97706', name: 'Amber' },
                          { hex: '#cbd5e1', name: 'Marble' },
                        ].map((sw) => {
                          const active = selectedElement.color === sw.hex;
                          return (
                            <button
                              key={sw.hex}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                updateSelected({ color: sw.hex });
                              }}
                              title={sw.name}
                              className={`h-7 rounded-lg border transition cursor-pointer ${
                                active ? 'border-white ring-2 ring-sky-300' : 'border-white/20 opacity-85 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: sw.hex }}
                            />
                          );
                        })}
                      </div>
                      <div className="text-[10px] text-neutral-300/80 leading-relaxed">
                        {selectedElement.type === 'scaffold'
                          ? 'One-way scaffold deck: jump up through from below and stand on top.'
                          : selectedElement.type === 'pillar'
                          ? 'Pass-through architectural column positioned behind the player.'
                          : 'Solid structural block for factories, castles, bridges, and buildings.'}
                      </div>
                    </div>
                  )}

                  {/* Particle Emitter Controls */}
                  {selectedElement.type === 'particleemitter' && (
                    <div className="backdrop-blur-md bg-white/5 border border-sky-400/35 rounded-xl p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-sky-200 font-bold uppercase tracking-wide">
                          Particle Emitter
                        </span>
                        <span className="text-[10px] font-mono text-sky-300 uppercase">
                          {selectedElement.emitterKind || 'sparks'}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-neutral-300 font-semibold block mb-1.5">
                          Particle Effect
                        </span>
                        <div className="grid grid-cols-4 gap-1">
                          {(
                            [
                              { k: 'sparks', label: 'Sparks' },
                              { k: 'embers', label: 'Embers' },
                              { k: 'snow', label: 'Snow' },
                              { k: 'bubbles', label: 'Bubbles' },
                              { k: 'stars', label: 'Stars' },
                              { k: 'smoke', label: 'Smoke' },
                              { k: 'confetti', label: 'Confetti' },
                            ] as Array<{ k: ParticleEmitterKind; label: string }>
                          ).map((item) => {
                            const active = (selectedElement.emitterKind || 'sparks') === item.k;
                            return (
                              <button
                                key={item.k}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  updateSelected({
                                    emitterKind: item.k,
                                    emitterColor: getDefaultEmitterColor(item.k),
                                  });
                                }}
                                className={`py-1.5 px-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                                  active
                                    ? 'bg-sky-500/35 border-sky-300 text-white'
                                    : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                                }`}
                              >
                                {item.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] text-neutral-300 font-semibold block mb-1.5">
                          Direction
                        </span>
                        <div className="grid grid-cols-5 gap-1">
                          {(['up', 'down', 'left', 'right', 'burst'] as ParticleEmitterDir[]).map((dir) => {
                            const active = (selectedElement.emitterDir || 'up') === dir;
                            return (
                              <button
                                key={dir}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  updateSelected({ emitterDir: dir });
                                }}
                                className={`py-1.5 rounded-lg text-[10px] font-bold border capitalize transition cursor-pointer ${
                                  active
                                    ? 'bg-sky-500/35 border-sky-300 text-white'
                                    : 'bg-black/30 border-white/15 text-neutral-300 hover:bg-white/10'
                                }`}
                              >
                                {dir}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[10px] text-neutral-300 font-semibold mb-1">
                          <span>Emission Rate</span>
                          <span className="font-mono text-sky-300 font-bold">
                            {Math.round(selectedElement.emitterRate ?? 14)} / sec
                          </span>
                        </div>
                        <input
                          type="range"
                          min={4}
                          max={40}
                          step={2}
                          value={selectedElement.emitterRate ?? 14}
                          onChange={(e) => updateSelected({ emitterRate: Number(e.target.value) })}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </div>

                      <div>
                        <span className="text-[10px] text-neutral-300 font-semibold block mb-1.5">
                          Particle Color
                        </span>
                        <div className="grid grid-cols-6 gap-1.5">
                          {['#38bdf8', '#f97316', '#fde047', '#34d399', '#f472b6', '#e2e8f0'].map((hex) => {
                            const active =
                              (selectedElement.emitterColor ||
                                getDefaultEmitterColor((selectedElement.emitterKind || 'sparks') as ParticleEmitterKind)) ===
                              hex;
                            return (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  updateSelected({ emitterColor: hex });
                                }}
                                className={`h-7 rounded-lg border transition cursor-pointer ${
                                  active ? 'border-white ring-2 ring-sky-300' : 'border-white/20 opacity-85 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: hex }}
                              />
                            );
                          })}
                        </div>
                      </div>

                      <label className="flex items-center justify-between gap-2 text-xs text-neutral-200 cursor-pointer pt-0.5">
                        <span>Hide emitter box in gameplay</span>
                        <input
                          type="checkbox"
                          checked={selectedElement.emitterHiddenInPlay !== false}
                          onChange={(e) => {
                            sounds.playClick();
                            updateSelected({ emitterHiddenInPlay: e.target.checked });
                          }}
                          className="accent-sky-400 w-4 h-4 cursor-pointer"
                        />
                      </label>
                    </div>
                  )}

                  {/* Pass-through / Platform Notice */}
                  {(selectedElement.type === 'text' ||
                    selectedElement.type === 'arrow' ||
                    selectedElement.type === 'pillar' ||
                    selectedElement.type === 'particleemitter' ||
                    isAdaptivePropType(selectedElement.type)) && (
                    <div className="backdrop-blur-md bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-neutral-300 flex items-center justify-between">
                      <span className="font-semibold text-white">Collision:</span>
                      <span className="text-emerald-400 font-bold">Pass-through</span>
                    </div>
                  )}
                  {(selectedElement.type === 'platform' || selectedElement.type === 'scaffold') && (
                    <div className="backdrop-blur-md bg-white/5 border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] text-neutral-300 flex items-center justify-between">
                      <span className="font-semibold text-white">Collision:</span>
                      <span className="text-amber-300 font-bold">One-way Platform</span>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-2 border-t border-neutral-800">
                    <button
                      onClick={duplicateSelected}
                      className="flex-1 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-xs font-semibold text-white transition"
                    >
                      Duplicate
                    </button>
                    <button
                      onClick={deleteSelected}
                      className="flex-1 py-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/50 text-xs font-semibold text-red-300 border border-red-900/40 transition"
                    >
                      Delete
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 sm:py-12 px-2 text-neutral-400 text-xs rounded-2xl backdrop-blur-md bg-white/[0.03] border border-white/10">
                  Click an element on the canvas to inspect and scale it.
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Level Settings */}
          {(isFoldedLayout || activeTab === 'settings') && (
            <div
              className={
                isFoldedLayout
                  ? `${
                      foldedRightTab === 'settings' ? 'flex' : 'hidden sm:flex'
                    } flex-1 min-w-0 min-h-0 h-full rounded-2xl backdrop-blur-2xl bg-white/[0.06] border border-white/15 shadow-2xl p-3 overflow-y-auto overscroll-contain flex-col gap-3 text-xs`
                  : 'p-3 flex-1 overflow-y-auto flex flex-col gap-4 text-xs'
              }
            >
              <div>
                <label className="font-semibold text-neutral-300 block mb-1 flex items-center justify-between">
                  <span>Map Title <strong className="text-amber-400">*</strong></span>
                  {isCensoredMapTitle(map.title) ? (
                    <span className="text-[10px] text-rose-300 font-bold">Not Allowed</span>
                  ) : !map.title.trim() ? (
                    <span className="text-[10px] text-amber-400 font-bold">Required</span>
                  ) : null}
                </label>
                <input
                  type="text"
                  maxLength={50}
                  value={map.title}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMap((prev) => ({ ...prev, title: val }));
                    if (!isCensoredMapTitle(val)) {
                      emitMetaPatch({ title: val });
                    }
                  }}
                  placeholder="Give your map a unique name..."
                  className={`w-full backdrop-blur-md rounded px-2.5 py-1.5 text-white border focus:outline-none ${
                    isCensoredMapTitle(map.title)
                      ? 'bg-rose-950/40 border-rose-400/80 focus:border-rose-300'
                      : !map.title.trim()
                      ? 'bg-neutral-900 border-amber-500/80 focus:border-amber-500'
                      : 'bg-neutral-900 border-neutral-700 focus:border-indigo-500'
                  }`}
                />
                {isCensoredMapTitle(map.title) && (
                  <div className="mt-1.5 px-2.5 py-1.5 rounded-lg backdrop-blur-md bg-rose-500/15 border border-rose-400/40 text-[10px] font-bold text-rose-200">
                    That map name contains inappropriate language and cannot be published.
                  </div>
                )}
              </div>

              <div>
                <label className="font-semibold text-neutral-300 block mb-1">Description</label>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={map.description}
                  onChange={(e) => {
                    const val = e.target.value;
                    setMap((prev) => ({ ...prev, description: val }));
                    emitMetaPatch({ description: val });
                  }}
                  placeholder="Optional challenge description..."
                  className="w-full bg-neutral-900 border border-neutral-700 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div>
                <label className="font-semibold text-neutral-300 block mb-1 flex items-center justify-between">
                  <span>{getMapAuthorList(map).length > 1 ? 'Authors' : 'Author Name'}</span>
                  <span className="text-[10px] text-indigo-400 font-medium">
                    {getMapAuthorList(map).length > 1 ? 'Co-created map' : 'Uses your avatar name'}
                  </span>
                </label>
                <div className="w-full backdrop-blur-md bg-white/5 border border-white/15 rounded-xl px-2.5 py-2 text-white font-bold text-xs flex items-center justify-between gap-2">
                  <span className="truncate">
                    {getMapAuthorList(map).length > 1
                      ? formatMapAuthors(map)
                      : map.authorName || avatar.name || 'Creator'}
                  </span>
                  <span className="text-[10px] text-neutral-400 shrink-0">
                    {getMapAuthorList(map).length > 1 ? `${getMapAuthorList(map).length} Creators` : 'Locked'}
                  </span>
                </div>
              </div>

              <div>
                <label className="font-semibold text-neutral-300 block mb-1">Visual Theme</label>
                <select
                  value={map.theme}
                  onChange={(e) => {
                    const chosen = e.target.value;
                    if (isMoonLightHillsTheme(chosen) && !canUseMoonLightHills) {
                      setPublishNotice('Moon Light Hills is a Developer Theme and can only be used by the game devs (Adrian_ and Cubio).');
                      return;
                    }
                    const isBuiltin = (BUILTIN_THEME_NAMES as readonly string[]).includes(chosen);
                    if (isBuiltin) {
                      triggerThemeFlipTransition(chosen, undefined);
                      setMap((prev) => ({ ...prev, theme: chosen as ThemeType, customTheme: undefined }));
                      emitMetaPatch({ theme: chosen as ThemeType, customTheme: undefined });
                    } else {
                      const matchedAddonTheme = addonThemes.find((at) => at.name === chosen);
                      const resolvedCustom =
                        matchedAddonTheme || (mapRef.current.customTheme?.name === chosen ? mapRef.current.customTheme : undefined);
                      triggerThemeFlipTransition(chosen, resolvedCustom);
                      setMap((prev) => ({
                        ...prev,
                        theme: chosen as ThemeType,
                        customTheme: resolvedCustom,
                      }));
                      emitMetaPatch({ theme: chosen as ThemeType, customTheme: resolvedCustom });
                    }
                  }}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Grassland">Grassland (Sunny Sky & Lush Hills)</option>
                  <option value="Thanksgiving">Thanksgiving (Harvest Sunset & Falling Leaves)</option>
                  <option value="Volcano">Volcano (Burning Magma & Smoke)</option>
                  <option value="Cyber">Cyber (Synthwave Neon Night)</option>
                  <option value="Underground">Underground (Cavern Rocks)</option>
                  <option value="Halloween">Halloween (Spooky Midnight & Harvest Moon)</option>
                  <option value="Christmas">Christmas (Snowy Winter & Pine Forest)</option>
                  <option value="Cosmic">Cosmic (Nebula Sky & Twinkling Stars)</option>
                  <option value="New World">New World (Cosmic Pink & Purple Planet)</option>
                  <option value="Paper">Paper (Sketchbook & Pencil Art)</option>
                  <option value="Retro">Retro (Game Boy DMG-01 Green Pixels)</option>
                  <option value="Moon Light Hills" disabled={!canUseMoonLightHills}>
                    Moon Light Hills (Developer Theme — Devs Only: Adrian_ &amp; Cubio)
                  </option>
                  {map.customTheme &&
                    !(BUILTIN_THEME_NAMES as readonly string[]).includes(map.customTheme.name) && (
                      <option value={map.customTheme.name}>
                        {map.customTheme.name} (Custom Theme)
                      </option>
                    )}
                  {addonThemes
                    .filter((at) => at.name !== map.customTheme?.name)
                    .map((at) => (
                      <option key={at.id} value={at.name}>
                        {at.name} (Add-on Theme)
                      </option>
                    ))}
                </select>
              </div>

              {map.customTheme && (
                <div className="p-2.5 rounded-xl backdrop-blur-md bg-white/5 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold text-white">
                    <span className="truncate">{map.customTheme.name}</span>
                    {map.isAiGenerated && (
                      <span className="px-1.5 py-0.5 rounded-full bg-violet-500/25 border border-violet-400/40 text-violet-200 text-[9px] font-black uppercase">
                        AI
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[
                      map.customTheme.skyTop,
                      map.customTheme.skyBottom,
                      map.customTheme.grassTopColor,
                      map.customTheme.platformColor,
                      map.customTheme.accentColor,
                    ].map((hex, idx) => (
                      <span
                        key={`${hex}_${idx}`}
                        className="w-4 h-4 rounded-md border border-white/25"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Multi-Theme Fade Divider Zones */}
              <div className="p-3 rounded-xl backdrop-blur-md bg-white/5 border border-amber-400/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-200 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-amber-300" />
                    <span>Multi-Theme Zones</span>
                  </span>
                  <span className="text-[10px] font-mono text-amber-300">
                    {(map.themeZones?.length || 0) + 1} Themes
                  </span>
                </div>

                <button
                  type="button"
                  onClick={addThemeZone}
                  className="w-full py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>
                    {(map.themeZones?.length || 0) === 0 ? 'Add Second Theme' : 'Add Another Theme'}
                  </span>
                </button>

                {map.themeZones && map.themeZones.length > 0 && (
                  <div className="space-y-2">
                    {map.themeZones.map((zone, idx) => (
                      <div
                        key={zone.id}
                        className="p-2 rounded-lg bg-black/30 border border-white/10 space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-amber-300">
                            Zone {idx + 2} • X: {zone.x}px
                          </span>
                          <button
                            type="button"
                            onClick={() => removeThemeZone(zone.id)}
                            className="p-1 rounded hover:bg-rose-500/20 text-neutral-400 hover:text-rose-300 transition cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <select
                          value={zone.theme}
                          onChange={(e) => updateThemeZone(zone.id, { theme: e.target.value })}
                          className="w-full bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-[11px] text-white focus:outline-none focus:border-amber-400"
                        >
                          {BUILTIN_THEMES.filter((bt) => isThemeAllowedInEditor(bt.name) || zone.theme === bt.name).map((bt) => (
                            <option
                              key={bt.name}
                              value={bt.name}
                              disabled={bt.name === 'Moon Light Hills' && !canUseMoonLightHills}
                            >
                              {bt.name === 'Moon Light Hills' ? `${bt.name} (Developer Theme — Devs Only)` : bt.name}
                            </option>
                          ))}
                          {map.customTheme &&
                            !BUILTIN_THEMES.some((b) => b.name === map.customTheme?.name) && (
                              <option value={map.customTheme.name}>{map.customTheme.name}</option>
                            )}
                          {addonThemes.map((at) => (
                            <option key={at.id} value={at.name}>
                              {at.name} (Add-on)
                            </option>
                          ))}
                        </select>
                        <div>
                          <div className="flex items-center justify-between text-[10px] text-neutral-300">
                            <span>Fade Width</span>
                            <span className="font-mono text-amber-300">{zone.fadeWidth}px</span>
                          </div>
                          <input
                            type="range"
                            min={64}
                            max={720}
                            step={16}
                            value={zone.fadeWidth}
                            onChange={(e) =>
                              updateThemeZone(zone.id, { fadeWidth: Number(e.target.value) })
                            }
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="font-semibold text-neutral-300 block mb-1">Difficulty Rating</label>
                <select
                  value={map.difficulty}
                  onChange={(e) => {
                    const diff = e.target.value as DifficultyType;
                    setMap((prev) => ({ ...prev, difficulty: diff }));
                    emitMetaPatch({ difficulty: diff });
                  }}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-indigo-500"
                >
                  <option value="Easy">Easy</option>
                  <option value="Normal">Normal</option>
                  <option value="Hard">Hard</option>
                  <option value="Insane">Insane</option>
                </select>
              </div>

              {/* Game Mode Selector */}
              <div className="p-3 rounded-xl backdrop-blur-md bg-white/5 border border-white/10 space-y-2.5">
                <label className="font-semibold text-neutral-200 flex items-center gap-1.5">
                  <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>Game Mode</span>
                </label>
                <select
                  value={map.gameMode || 'classic'}
                  onChange={(e) => {
                    const chosen = e.target.value as MapGameMode;
                    sounds.playClick();
                    const patch: CollabMetaPatch = {
                      verified: false,
                      gameMode: chosen,
                      ...(chosen === 'speed_trial' && !mapRef.current.timeLimitSec
                        ? { timeLimitSec: 45 }
                        : {}),
                    };
                    setMap((prev) => ({
                      ...prev,
                      ...patch,
                    }));
                    emitMetaPatch(patch);
                  }}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="classic">Classic Flag (Reach the Goal)</option>
                  <option value="coin_hunt">Find All Coins (Coin Vault Replaces Flag)</option>
                  <option value="speed_trial">Speed Trial (Beat the Clock)</option>
                  <option value="hardcore">One-Life Hardcore (No Checkpoints)</option>
                  <option value="low_gravity">Low Gravity (Moon Physics)</option>
                </select>

                {(map.gameMode || 'classic') === 'coin_hunt' && (
                  <div className="text-[11px] text-amber-200/90 leading-relaxed bg-amber-500/10 border border-amber-400/30 rounded-lg p-2">
                    Coin Vault automatically replaces the flag! Players must collect all coins, presents, pumpkin pies, and custom coin objects to unlock the vault and win.
                    {map.elements.filter((e) => e.type === 'coin' || e.type === 'present' || e.type === 'pumpkinpie' || e.type === 'rainbowegg' || e.type === 'acorn' || e.type === 'partystar' || e.behavior === 'coin').length === 0 && (
                      <div className="mt-1 text-rose-300 font-bold">
                        Tip: Place at least 1 Star Coin or custom coin object on your map!
                      </div>
                    )}
                  </div>
                )}

                {map.gameMode === 'speed_trial' && (
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-cyan-200 mb-1">
                      <span>Time Limit</span>
                      <span className="font-mono font-bold">{map.timeLimitSec || 45}s</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={180}
                      step={5}
                      value={map.timeLimitSec || 45}
                      onChange={(e) => {
                        const limit = Number(e.target.value);
                        setMap((prev) => ({
                          ...prev,
                          verified: false,
                          timeLimitSec: limit,
                        }));
                        emitMetaPatch({ verified: false, timeLimitSec: limit });
                      }}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                )}

                {map.gameMode === 'hardcore' && (
                  <div className="text-[11px] text-rose-200/90 leading-relaxed bg-rose-500/10 border border-rose-400/30 rounded-lg p-2">
                    Checkpoints are disabled. Every death restarts the entire level and resets collected coins!
                  </div>
                )}

                {map.gameMode === 'low_gravity' && (
                  <div className="text-[11px] text-violet-200/90 leading-relaxed bg-violet-500/10 border border-violet-400/30 rounded-lg p-2">
                    Reduced moon gravity gives higher, floatier jumps across wide gaps.
                  </div>
                )}
              </div>

              {/* Bottom Death Line Toggle */}
              <div className="p-3 rounded-xl backdrop-blur-md bg-white/5 border border-white/15 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-neutral-200">Bottom Death Line</div>
                    <div className="text-[10px] text-neutral-400">
                      {map.disableBottomDeathLine
                        ? 'Disabled (players will not die falling below the bottom)'
                        : 'Enabled (falling below the red boundary kills players)'}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(map.disableBottomDeathLine)}
                    onClick={() => {
                      pushUndoSnapshot();
                      sounds.playClick();
                      const nextVal = !mapRef.current.disableBottomDeathLine;
                      setMap((prev) => ({
                        ...prev,
                        verified: false,
                        disableBottomDeathLine: nextVal,
                      }));
                      emitMetaPatch({ verified: false, disableBottomDeathLine: nextVal });
                    }}
                    className={`px-3 py-1.5 rounded-xl backdrop-blur-md border text-[11px] font-black transition cursor-pointer shrink-0 ${
                      map.disableBottomDeathLine
                        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                        : 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    }`}
                  >
                    {map.disableBottomDeathLine ? 'Disabled' : 'Enabled'}
                  </button>
                </div>
              </div>

              {/* Real-Time Collaborative Share Section */}
              <div className="p-3 rounded-xl backdrop-blur-md bg-white/5 border border-sky-400/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sky-200 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-sky-300" />
                    <span>Share &amp; Collaborate</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      isSharedActive
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-white/10 border-white/15 text-neutral-300'
                    }`}
                  >
                    {isSharedActive ? 'Shared' : 'Private'}
                  </span>
                </div>

                {/* Instant Transport Mode (Wi-Fi LAN WebSocket vs Online WebRTC P2P) */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl backdrop-blur-md bg-white/5 border border-white/15">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCollabScopeState('wifi');
                      if (map.id) setCollabScope(map.id, 'wifi');
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                      collabScope === 'wifi'
                        ? 'bg-sky-500/30 border border-sky-400/60 text-white shadow-sm'
                        : 'text-neutral-300 hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <Wifi className="w-3 h-3" />
                    <span>Wi-Fi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCollabScopeState('online');
                      if (map.id) setCollabScope(map.id, 'online');
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 transition cursor-pointer ${
                      collabScope === 'online'
                        ? 'bg-indigo-500/30 border border-indigo-400/60 text-white shadow-sm'
                        : 'text-neutral-300 hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    <span>Online P2P</span>
                  </button>
                </div>

                <div className="text-[10px] text-neutral-300 leading-relaxed">
                  {isSharedActive
                    ? `Made by ${formatMapAuthors(map)}`
                    : 'Share this map with another player to edit together instantly on Wi-Fi or Online P2P.'}
                </div>

                {isSharedActive && getMapAuthorList(map).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {getMapAuthorList(map).map((collab) => (
                      <span
                        key={`${collab.id}_${collab.name}`}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg backdrop-blur-md bg-white/10 border border-white/15 text-[10px] font-bold text-white"
                      >
                        {collab.avatar && <AvatarRenderer avatar={collab.avatar} size={14} />}
                        <span>{collab.name}</span>
                        {isOfficialCubioUser(collab.name, collab.id) && <OfficialTag size="xs" />}
                        {isBtUser(collab.name, collab.id) && <BtTag size="xs" />}
                      </span>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={openShareModal}
                  className="w-full py-2 rounded-xl backdrop-blur-md bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/50 text-sky-100 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>

              {/* Elements summary */}
              <div className="pt-2 border-t border-neutral-800 text-[11px] text-neutral-400 flex items-center justify-between">
                <span>Total Placed Elements:</span>
                <span className="font-mono text-white font-bold">{map.elements.length}</span>
              </div>

              {/* Package into Add-on card */}
              {extractPackagableContentFromMap(map).hasContent && (
                <div className="pt-2 border-t border-neutral-800">
                  <button
                    onClick={() => {
                      sounds.playClick();
                      setPackageAddonTitle(`${map.title.trim() || 'Custom Map'} Add-on`);
                      setPackageAddonDesc(
                        map.isAiGenerated
                          ? `Custom objects and theme coded by Cubio.ai in "${map.title.trim() || 'AI Map'}".`
                          : `Custom blocks and theme packaged from "${map.title.trim() || 'My Map'}".`
                      );
                      setPackageMapError(null);
                      setPackagedMapAddonResult(null);
                      setShowPackageAddonModal(true);
                    }}
                    className="w-full py-2.5 rounded-xl backdrop-blur-md bg-violet-600/80 hover:bg-violet-500 text-white border border-violet-400/40 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Package Map into Add-on</span>
                  </button>
                </div>
              )}

              {/* Delete map button */}
              <div className="pt-3 border-t border-neutral-800">
                <button
                  onClick={() => setShowDeleteMapModal(true)}
                  className="w-full py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-800/60 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete This Map</span>
                </button>
              </div>

              {/* Map Music Section (At the end of Settings tab) */}
              <div className="p-3 rounded-2xl backdrop-blur-xl bg-white/10 border border-violet-300/35 space-y-3 shadow-lg">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-violet-200 flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-violet-300" />
                    <span>Map Music</span>
                  </span>
                  <span className="text-[10px] font-semibold text-violet-200/80 truncate max-w-[130px]">
                    {!map.music || map.music.source === 'none'
                      ? 'Silent'
                      : map.music.source === 'builtin'
                      ? BUILTIN_MUSIC_TRACKS.find((t) => t.id === map.music?.builtinId)?.title || 'Built-In'
                      : map.music.source === 'sound_editor'
                      ? map.music.soundTrackTitle || map.music.soundTrack?.title || 'Sound Editor'
                      : map.music.uploadedFileName || 'Uploaded Audio'}
                  </span>
                </div>

                {/* Source Picker */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl backdrop-blur-md bg-white/5 border border-white/15">
                  {(
                    [
                      { id: 'none', label: 'None' },
                      { id: 'builtin', label: 'Built-In' },
                      { id: 'sound_editor', label: 'Sound Editor' },
                      { id: 'upload', label: 'Upload File' },
                    ] as { id: MapMusicSource; label: string }[]
                  ).map((opt) => {
                    const activeSrc = (map.music?.source || 'none') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          musicPlayer.stop();
                          setMusicPreviewPlaying(false);
                          setMusicUploadError(null);
                          let nextMusic: MapMusicConfig | undefined;
                          if (opt.id === 'none') {
                            nextMusic = { source: 'none' };
                          } else if (opt.id === 'builtin') {
                            const fallbackId =
                              map.music?.builtinId || BUILTIN_MUSIC_TRACKS[0].id;
                            nextMusic = {
                              source: 'builtin',
                              builtinId: fallbackId,
                              volume: map.music?.volume ?? 0.72,
                              loop: map.music?.loop ?? true,
                            };
                          } else if (opt.id === 'sound_editor') {
                            const chosen =
                              soundEditorTracks.find((t) => t.id === map.music?.soundTrackId) ||
                              soundEditorTracks[0];
                            nextMusic = {
                              source: 'sound_editor',
                              soundTrackId: chosen?.id,
                              soundTrackTitle: chosen?.title,
                              soundTrack: chosen,
                              volume: map.music?.volume ?? 0.72,
                              loop: map.music?.loop ?? true,
                            };
                          } else {
                            nextMusic = {
                              source: 'upload',
                              uploadedFileName: map.music?.uploadedFileName,
                              uploadedAudioDataUrl: map.music?.uploadedAudioDataUrl,
                              volume: map.music?.volume ?? 0.72,
                              loop: map.music?.loop ?? true,
                            };
                          }
                          setMap((prev) => ({ ...prev, music: nextMusic }));
                          emitMetaPatch({ music: nextMusic });
                        }}
                        className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                          activeSrc
                            ? 'backdrop-blur-md bg-violet-500/45 border border-violet-300/60 text-white shadow-sm'
                            : 'text-neutral-300 hover:bg-white/10 border border-transparent'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Built-In Music Picker */}
                {map.music?.source === 'builtin' && (
                  <div className="space-y-2">
                    <select
                      value={map.music.builtinId || BUILTIN_MUSIC_TRACKS[0].id}
                      onChange={(e) => {
                        const builtinId = e.target.value;
                        const nextMusic: MapMusicConfig = {
                          ...map.music,
                          source: 'builtin',
                          builtinId,
                        };
                        setMap((prev) => ({ ...prev, music: nextMusic }));
                        emitMetaPatch({ music: nextMusic });
                        if (musicPreviewPlaying) {
                          musicPlayer.playMapMusic(nextMusic);
                        }
                      }}
                      className="w-full backdrop-blur-md bg-slate-950/60 border border-white/20 rounded-xl px-2.5 py-2 text-white text-[11px] font-bold focus:outline-none focus:border-violet-400"
                    >
                      {BUILTIN_MUSIC_TRACKS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.mood})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Sound Editor Track Picker + Launch Studio */}
                {map.music?.source === 'sound_editor' && (
                  <div className="space-y-2">
                    {loadingSoundTracks ? (
                      <div className="text-[11px] text-neutral-300 py-1">
                        Loading your Sound Editor tracks...
                      </div>
                    ) : soundEditorTracks.length > 0 ? (
                      <select
                        value={map.music.soundTrackId || soundEditorTracks[0]?.id || ''}
                        onChange={(e) => {
                          const trackId = e.target.value;
                          const picked = soundEditorTracks.find((t) => t.id === trackId);
                          const nextMusic: MapMusicConfig = {
                            ...map.music,
                            source: 'sound_editor',
                            soundTrackId: picked?.id,
                            soundTrackTitle: picked?.title,
                            soundTrack: picked,
                          };
                          setMap((prev) => ({ ...prev, music: nextMusic }));
                          emitMetaPatch({ music: nextMusic });
                          if (musicPreviewPlaying) {
                            musicPlayer.playMapMusic(nextMusic);
                          }
                        }}
                        className="w-full backdrop-blur-md bg-slate-950/60 border border-white/20 rounded-xl px-2.5 py-2 text-white text-[11px] font-bold focus:outline-none focus:border-violet-400"
                      >
                        {soundEditorTracks.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.title} ({t.bpm} BPM)
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-[11px] text-neutral-300 leading-relaxed backdrop-blur-md bg-white/5 border border-white/10 rounded-xl p-2">
                        You have not saved any Sound Editor tracks yet.
                      </div>
                    )}

                    {onOpenSoundEditor && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          musicPlayer.stop();
                          setMusicPreviewPlaying(false);
                          onOpenSoundEditor(mapRef.current, map.music?.soundTrackId);
                        }}
                        className="w-full py-2 rounded-xl backdrop-blur-md bg-violet-500/35 hover:bg-violet-500/50 border border-violet-300/50 text-white text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Music className="w-3.5 h-3.5" />
                        <span>
                          {soundEditorTracks.length > 0 ? 'Make or Edit in Sound Editor' : 'Create in Sound Editor'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Upload Audio File */}
                {map.music?.source === 'upload' && (
                  <div className="space-y-2">
                    <input
                      ref={musicUploadInputRef}
                      type="file"
                      accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setMusicUploadBusy(true);
                        setMusicUploadError(null);
                        try {
                          const processed = await processUploadedAudioFile(file);
                          const nextMusic: MapMusicConfig = {
                            source: 'upload',
                            uploadedFileName: processed.fileName,
                            uploadedAudioDataUrl: processed.dataUrl,
                            volume: map.music?.volume ?? 0.72,
                            loop: map.music?.loop ?? true,
                          };
                          setMap((prev) => ({ ...prev, music: nextMusic }));
                          emitMetaPatch({ music: nextMusic });
                          if (musicPreviewPlaying) {
                            musicPlayer.playMapMusic(nextMusic);
                          }
                        } catch (err) {
                          setMusicUploadError(
                            err instanceof Error ? err.message : 'Could not load audio file.'
                          );
                        } finally {
                          setMusicUploadBusy(false);
                        }
                      }}
                    />

                    <button
                      type="button"
                      disabled={musicUploadBusy}
                      onClick={() => {
                        sounds.playClick();
                        musicUploadInputRef.current?.click();
                      }}
                      className="w-full py-2 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/25 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {musicUploadBusy
                          ? 'Processing Audio...'
                          : map.music.uploadedAudioDataUrl
                          ? 'Replace Audio File'
                          : 'Upload Audio File'}
                      </span>
                    </button>

                    {map.music.uploadedFileName && (
                      <div className="px-2.5 py-1.5 rounded-xl backdrop-blur-md bg-white/5 border border-white/15 flex items-center justify-between gap-2 text-[10px]">
                        <span className="truncate font-bold text-violet-100">
                          {map.music.uploadedFileName}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            musicPlayer.stop();
                            setMusicPreviewPlaying(false);
                            const nextMusic: MapMusicConfig = { source: 'none' };
                            setMap((prev) => ({ ...prev, music: nextMusic }));
                            emitMetaPatch({ music: nextMusic });
                          }}
                          className="text-rose-300 hover:text-rose-200 font-bold shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    )}

                    {musicUploadError && (
                      <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-[10px] text-rose-200 font-semibold">
                        {musicUploadError}
                      </div>
                    )}
                  </div>
                )}

                {/* Preview, Volume & Loop Controls */}
                {map.music && map.music.source !== 'none' && (
                  <div className="space-y-2 pt-1 border-t border-white/10">
                    <div>
                      <div className="flex items-center justify-between text-[10px] text-neutral-300 mb-0.5">
                        <span>Music Volume</span>
                        <span className="font-mono font-bold">
                          {Math.round((map.music.volume ?? 0.72) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={Math.round((map.music.volume ?? 0.72) * 100)}
                        onChange={(e) => {
                          const volume = Number(e.target.value) / 100;
                          musicPlayer.setVolume(volume);
                          const nextMusic: MapMusicConfig = {
                            ...map.music!,
                            volume,
                          };
                          setMap((prev) => ({ ...prev, music: nextMusic }));
                          emitMetaPatch({ music: nextMusic });
                        }}
                        className="w-full accent-violet-400 cursor-pointer"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          if (musicPreviewPlaying) {
                            musicPlayer.stop();
                            setMusicPreviewPlaying(false);
                          } else {
                            musicPlayer.playMapMusic(map.music);
                            setMusicPreviewPlaying(true);
                          }
                        }}
                        className={`flex-1 py-1.5 px-2.5 rounded-xl backdrop-blur-md border text-[11px] font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                          musicPreviewPlaying
                            ? 'bg-rose-500/40 hover:bg-rose-500/55 border-rose-300/60 text-white'
                            : 'bg-emerald-500/35 hover:bg-emerald-500/50 border-emerald-300/60 text-white'
                        }`}
                      >
                        {musicPreviewPlaying ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            <span>Stop Preview</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            <span>Preview Music</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          const nextLoop = map.music?.loop === false;
                          const nextMusic: MapMusicConfig = {
                            ...map.music!,
                            loop: nextLoop,
                          };
                          setMap((prev) => ({ ...prev, music: nextMusic }));
                          emitMetaPatch({ music: nextMusic });
                        }}
                        className={`py-1.5 px-2.5 rounded-xl backdrop-blur-md border text-[10px] font-bold transition cursor-pointer ${
                          map.music.loop !== false
                            ? 'bg-sky-500/30 border-sky-300/50 text-sky-100'
                            : 'bg-white/10 border-white/15 text-neutral-300'
                        }`}
                      >
                        {map.music.loop !== false ? 'Loop On' : 'Once'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          </div>
        </div>

        {/* Center / Top-Half in Foldable Mode: Canvas Area */}
        <div
          style={
            isFoldedLayout
              ? { height: foldable.topHeightPx ? `${foldable.topHeightPx}px` : '50dvh' }
              : undefined
          }
          className={
            isFoldedLayout
              ? 'order-1 w-full shrink-0 relative overflow-hidden bg-neutral-950'
              : 'flex-1 relative overflow-hidden bg-neutral-950'
          }
        >
          <canvas
            ref={canvasRef}
            data-tour="editor-canvas"
            data-editor-canvas="true"
            data-gamepad-focusable="true"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onContextMenu={handleCanvasContextMenu}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onTouchCancel={handleTouchEnd}
            onWheel={handleWheel}
            style={{ cursor: cursorPickMode ? 'crosshair' : canvasCursor, touchAction: 'none' }}
            className="w-full h-full block touch-none focus:outline-none"
          />

          {themeFlipOverlay && (
            <div
              key={themeFlipOverlay.id}
              aria-hidden="true"
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${themeFlipOverlay.cols}, 1fr)`,
                gridTemplateRows: `repeat(${themeFlipOverlay.rows}, 1fr)`,
                perspective: '900px',
              }}
              className="absolute inset-0 pointer-events-none z-25 overflow-hidden"
            >
              {Array.from(
                { length: themeFlipOverlay.rows * themeFlipOverlay.cols },
                (_, idx) => {
                  const r = Math.floor(idx / themeFlipOverlay.cols);
                  const c = idx % themeFlipOverlay.cols;
                  const delayMs = (r + c) * 28;
                  const bgPosX =
                    themeFlipOverlay.cols > 1
                      ? `${(c / (themeFlipOverlay.cols - 1)) * 100}%`
                      : '0%';
                  const bgPosY =
                    themeFlipOverlay.rows > 1
                      ? `${(r / (themeFlipOverlay.rows - 1)) * 100}%`
                      : '0%';
                  return (
                    <div
                      key={`${r}_${c}`}
                      style={{
                        transformStyle: 'preserve-3d',
                        transformOrigin: 'center center',
                        transitionProperty: 'transform, opacity',
                        transitionDuration: '380ms',
                        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                        transitionDelay: `${delayMs}ms`,
                        transform: themeFlipOverlay.flipping
                          ? 'rotateY(98deg) rotateX(-12deg) scale(0.84)'
                          : 'rotateY(0deg) rotateX(0deg) scale(1)',
                        opacity: themeFlipOverlay.flipping ? 0 : 1,
                        backgroundImage: themeFlipOverlay.dataUrl
                          ? `url(${themeFlipOverlay.dataUrl})`
                          : themeFlipOverlay.fallbackBg,
                        backgroundSize: themeFlipOverlay.dataUrl
                          ? `${themeFlipOverlay.cols * 100}% ${themeFlipOverlay.rows * 100}%`
                          : '100% 100%',
                        backgroundPosition: themeFlipOverlay.dataUrl
                          ? `${bgPosX} ${bgPosY}`
                          : '0% 0%',
                        backgroundRepeat: 'no-repeat',
                        boxShadow: themeFlipOverlay.flipping
                          ? `inset 0 0 14px ${themeFlipOverlay.accentColor}55`
                          : 'inset 0 0 0 1px rgba(255,255,255,0.12)',
                      }}
                    />
                  );
                }
              )}
            </div>
          )}

          {cursorPickMode && (
            <div className="pointer-events-auto absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-2xl backdrop-blur-2xl bg-slate-950/55 border border-sky-300/45 shadow-2xl text-xs font-bold text-white">
              <span>
                {cursorPickMode.kind === 'event_block'
                  ? 'Click any block on the canvas to trigger when touched'
                  : cursorPickMode.kind === 'wire_target'
                  ? 'Click a Door, Moving Platform, Bridge, Trapdoor, Laser, Timer, or Gate to toggle its wire link'
                  : 'Click any object on the canvas to delete from view when triggered'}
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  sounds.playClick();
                  setCursorPickMode(null);
                }}
                className="px-2.5 py-1 rounded-xl backdrop-blur-md bg-white/15 hover:bg-white/25 border border-white/25 text-[11px] font-bold text-white cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Real-Time Collaborator Cursors & Live Verifying Avatars Overlay */}
          {remoteCursors.length > 0 && (
            <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
              {remoteCursors.map((rc) => {
                const peerKey = getCursorKey(rc);
                const sx = rc.x * zoom + pan.x;
                const sy = rc.y * zoom + pan.y;
                const isFollowed = followingPeerId === peerKey;
                const isPinged = pingedPeerId === peerKey;
                const peerAvatar: AvatarConfig = rc.avatar || {
                  name: rc.name,
                  color: '#38bdf8',
                  eyeStyle: 'normal',
                  hat: 'none',
                  trail: 'none',
                };

                if (rc.mode === 'verifying') {
                  const playerPx = Math.max(16, Math.round(30 * zoom));
                  const flipped = rc.facing === 'left';
                  return (
                    <div
                      key={rc.id}
                      style={{
                        transform: `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0)`,
                      }}
                      className={`absolute top-0 left-0 transition-transform duration-75 ease-linear will-change-transform ${
                        rc.isDead ? 'opacity-40' : 'opacity-100'
                      }`}
                    >
                      {isPinged && (
                        <div
                          style={{
                            width: `${playerPx + 26}px`,
                            height: `${playerPx + 26}px`,
                            transform: 'translate(-13px, -13px)',
                          }}
                          className="absolute top-0 left-0 rounded-2xl border-2 border-sky-300/90 bg-sky-400/20 backdrop-blur-sm animate-ping pointer-events-none"
                        />
                      )}
                      <div
                        style={{
                          transform: `translate(-50%, -100%) translate(${Math.round(playerPx / 2)}px, -6px)`,
                        }}
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleFollowPeer(rc);
                        }}
                        onMouseEnter={() => {
                          cancelHoverClose();
                          setHoveredPeerId(peerKey);
                        }}
                        onMouseLeave={scheduleHoverClose}
                        className={`pointer-events-auto cursor-pointer select-none mb-1 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-xl backdrop-blur-xl shadow-lg whitespace-nowrap border transition-colors ${
                          isFollowed
                            ? 'bg-sky-500/25 border-sky-300/80'
                            : 'bg-slate-950/65 border-amber-400/50 hover:border-white/50'
                        }`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
                        <span className="text-[10px] font-black text-white max-w-[96px] truncate">
                          {rc.name}
                        </span>
                        {isOfficialCubioUser(rc.name) && <OfficialTag />}
                        {isBtUser(rc.name) && <BtTag />}
                        <span className="text-[9px] font-bold text-amber-300 uppercase tracking-wider">
                          {rc.isDead ? 'Respawning' : 'Verifying'}
                        </span>
                      </div>
                      <div
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                        onDoubleClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleFollowPeer(rc);
                        }}
                        onMouseEnter={() => {
                          cancelHoverClose();
                          setHoveredPeerId(peerKey);
                        }}
                        onMouseLeave={scheduleHoverClose}
                        style={{
                          width: `${playerPx}px`,
                          height: `${playerPx}px`,
                          transform: flipped ? 'scaleX(-1)' : undefined,
                        }}
                        className={`pointer-events-auto cursor-pointer drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${
                          isFollowed ? 'ring-2 ring-sky-300 rounded-[4px]' : ''
                        }`}
                      >
                        <AvatarRenderer avatar={peerAvatar} size={playerPx} />
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={rc.id}
                    style={{
                      transform: `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0)`,
                    }}
                    className="absolute top-0 left-0 transition-transform duration-75 ease-out will-change-transform"
                  >
                    {isPinged && (
                      <div
                        style={{ transform: 'translate(-18px, -18px)' }}
                        className="absolute top-0 left-0 w-9 h-9 rounded-xl border-2 border-sky-300/90 bg-sky-400/20 backdrop-blur-sm animate-ping pointer-events-none"
                      />
                    )}
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 18 18"
                      className="drop-shadow-md -translate-x-0.5 -translate-y-0.5 pointer-events-none"
                    >
                      <path
                        d="M2 2 L15 7.5 L9.5 9.5 L7.5 15 Z"
                        fill={peerAvatar.color || '#38bdf8'}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <div
                      onMouseDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onClick={(e) => e.stopPropagation()}
                      onDoubleClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleFollowPeer(rc);
                      }}
                      onMouseEnter={() => {
                        cancelHoverClose();
                        setHoveredPeerId(peerKey);
                      }}
                      onMouseLeave={scheduleHoverClose}
                      className={`pointer-events-auto cursor-pointer select-none ml-3 -mt-1 inline-flex items-center gap-1.5 px-2 py-1 rounded-xl backdrop-blur-xl border shadow-lg transition-colors ${
                        isFollowed
                          ? 'bg-sky-500/25 border-sky-300/80'
                          : 'bg-slate-900/65 hover:bg-slate-900/80 border-white/25 hover:border-white/50'
                      }`}
                    >
                      <div className={`rounded-[3px] shrink-0 ${isFollowed ? 'ring-2 ring-sky-300' : ''}`}>
                        <AvatarRenderer avatar={peerAvatar} size={18} />
                      </div>
                      <span className="text-[11px] font-bold text-white whitespace-nowrap max-w-[110px] truncate">
                        {rc.name}
                      </span>
                      {isOfficialCubioUser(rc.name) && <OfficialTag />}
                      {isBtUser(rc.name) && <BtTag />}
                    </div>
                  </div>
                );
              })}

              {/* Hovered Collaborator Blurred Glass Info Card */}
              {(() => {
                if (!hoveredPeerId) return null;
                const hoveredCursor = remoteCursors.find((c) => getCursorKey(c) === hoveredPeerId);
                if (!hoveredCursor) return null;
                const canvasRect = canvasRef.current?.getBoundingClientRect();
                const viewW = canvasRect?.width || 800;
                const viewH = canvasRect?.height || 600;
                const sx = hoveredCursor.x * zoom + pan.x;
                const sy = hoveredCursor.y * zoom + pan.y;
                const cardW = 228;
                const cardH = 152;
                const leftPx = Math.min(Math.max(12, Math.round(sx + 18)), Math.max(12, Math.round(viewW - cardW - 12)));
                const topPx =
                  sy + cardH + 28 > viewH
                    ? Math.max(12, Math.round(sy - cardH - 16))
                    : Math.max(12, Math.round(sy + 26));
                const hoveredAvatar: AvatarConfig = hoveredCursor.avatar || {
                  name: hoveredCursor.name,
                  color: '#38bdf8',
                  eyeStyle: 'normal',
                  hat: 'none',
                  trail: 'none',
                };
                const toolPreset = hoveredCursor.tool
                  ? combinedPalette.find((p) => p.type === hoveredCursor.tool)
                  : null;
                const isFollowed = followingPeerId === hoveredPeerId;

                return (
                  <div
                    onMouseEnter={cancelHoverClose}
                    onMouseLeave={scheduleHoverClose}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    style={{ left: `${leftPx}px`, top: `${topPx}px`, width: `${cardW}px` }}
                    className="pointer-events-auto absolute z-30 p-3 rounded-2xl backdrop-blur-2xl bg-slate-950/65 border border-white/25 shadow-2xl text-white space-y-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="shrink-0 rounded-md overflow-hidden ring-1 ring-white/25">
                        <AvatarRenderer avatar={hoveredAvatar} size={34} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-black text-white truncate">
                            {hoveredCursor.name}
                          </span>
                          {isOfficialCubioUser(hoveredCursor.name) && <OfficialTag />}
                          {isBtUser(hoveredCursor.name) && <BtTag />}
                        </div>
                        <div className="text-[10px] font-bold text-slate-300 truncate">
                          {hoveredCursor.mode === 'verifying'
                            ? hoveredCursor.isDead
                              ? 'Respawning in playtest'
                              : 'Verifying live'
                            : toolPreset
                            ? `Editing · ${toolPreset.label}`
                            : 'Editing map'}
                        </div>
                      </div>
                    </div>

                    <div className="px-2 py-1 rounded-xl backdrop-blur-md bg-white/10 border border-white/15 flex items-center justify-between text-[10px] font-bold text-slate-200">
                      <span>{isFollowed ? 'Following camera' : 'Double-click avatar to follow'}</span>
                      <span className="text-sky-300 tabular-nums">
                        {Math.round(hoveredCursor.x)}, {Math.round(hoveredCursor.y)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        sounds.playClick();
                        setHoveredPeerId(null);
                        setProfileModalTarget({
                          id: hoveredCursor.creatorId,
                          name: hoveredCursor.name,
                        });
                      }}
                      className="w-full py-1.5 px-3 rounded-xl backdrop-blur-xl bg-white/15 hover:bg-white/25 border border-white/25 text-[11px] font-black text-white flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <User className="w-3.5 h-3.5 text-sky-300" />
                      <span>Open Profile</span>
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Live Collab Badge + Square Locator Icon (when map is shared) */}
          {isSharedActive && (
            <div className="pointer-events-auto absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  jumpToCollaboratorCursor();
                }}
                title={
                  remoteCursors.length > 0
                    ? `Jump to ${remoteCursors[jumpCycleIdxRef.current % remoteCursors.length]?.name || 'collaborator'} cursor`
                    : 'Jump to collaborator cursor'
                }
                aria-label="Jump to collaborator cursor"
                className="w-8 h-8 rounded-lg backdrop-blur-xl bg-slate-900/55 hover:bg-slate-900/75 border border-white/25 hover:border-sky-300/70 shadow-lg flex items-center justify-center transition cursor-pointer shrink-0 group"
              >
                {remoteCursors.length > 0 ? (
                  <div className="w-5 h-5 rounded-[4px] overflow-hidden ring-1 ring-white/30 group-hover:scale-105 transition-transform flex items-center justify-center">
                    <AvatarRenderer
                      avatar={remoteCursors[jumpCycleIdxRef.current % remoteCursors.length]?.avatar || remoteCursors[0].avatar}
                      size={20}
                    />
                  </div>
                ) : (
                  <div className="w-3.5 h-3.5 rounded-[3px] border-2 border-white/80 bg-white/15 group-hover:border-sky-300 transition-colors" />
                )}
              </button>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl backdrop-blur-xl bg-slate-900/65 border border-white/20 shadow-lg text-[11px] font-bold text-white">
                {collabTransport.mode === 'cloud-sync' ? (
                  <Cloud className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                ) : collabScope === 'online' ? (
                  <Globe className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
                ) : (
                  <Wifi className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                )}
                <span>
                  Live Collab ·{' '}
                  {collabTransport.mode === 'webrtc-p2p'
                    ? `Online P2P (${collabTransport.p2pPeers})`
                    : collabTransport.mode === 'webrtc-serverless'
                    ? 'P2P Direct'
                    : collabTransport.mode === 'cloud-sync'
                    ? 'Cloud Sync'
                    : collabScope === 'online'
                    ? 'Online Relay'
                    : 'Wi-Fi'}
                  {' · '}
                  {(() => {
                    const verifyingCount = remoteCursors.filter((c) => c.mode === 'verifying').length;
                    const editingCount = remoteCursors.length - verifyingCount;
                    if (verifyingCount > 0 && editingCount > 0) {
                      return `${verifyingCount} verifying · ${editingCount} editing`;
                    }
                    if (verifyingCount > 0) {
                      return `${verifyingCount} verifying`;
                    }
                    if (editingCount > 0) {
                      return `${editingCount} editing`;
                    }
                    return `${getMapAuthorList(map).length} collaborators`;
                  })()}
                </span>
              </div>

              {followingPeerId && (() => {
                const followed = remoteCursors.find((c) => getCursorKey(c) === followingPeerId);
                if (!followed) return null;
                return (
                  <button
                    type="button"
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      sounds.playClick();
                      setFollowingPeerId(null);
                    }}
                    className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-300/60 shadow-lg text-[11px] font-black text-white flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span>Following {followed.name}</span>
                    <span className="text-sky-200">· Stop</span>
                  </button>
                );
              })()}

              {jumpNotice && (
                <div className="px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-slate-900/65 border border-white/20 shadow-lg text-[11px] font-bold text-slate-200">
                  {jumpNotice}
                </div>
              )}
            </div>
          )}

          {/* Touchscreen / Foldable Editor Camera Virtual Joystick (blurred transparent glass matching gameplay joystick) */}
          {(touchEditingEnabled || isFoldedLayout) && !consoleMode && (
            <div className="absolute left-4 bottom-4 sm:left-6 sm:bottom-6 z-20 pointer-events-auto select-none">
              <div
                ref={editorJoystickZoneRef}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  editorJoystickPointerIdRef.current = e.pointerId;
                  updateEditorJoystickFromPoint(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (editorJoystickPointerIdRef.current !== e.pointerId) return;
                  e.preventDefault();
                  updateEditorJoystickFromPoint(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (editorJoystickPointerIdRef.current !== e.pointerId) return;
                  e.preventDefault();
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  resetEditorJoystick();
                }}
                onPointerCancel={(e) => {
                  if (editorJoystickPointerIdRef.current !== e.pointerId) return;
                  resetEditorJoystick();
                }}
                style={{ touchAction: 'none' }}
                className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full backdrop-blur-2xl bg-black/30 border-2 border-white/25 shadow-2xl flex items-center justify-center opacity-80 cursor-pointer"
              >
                {/* Inner Glass Guide Ring */}
                <div className="absolute inset-3.5 rounded-full border border-white/15 bg-white/[0.03] pointer-events-none" />

                {/* Directional Chevrons */}
                <ArrowUp
                  className={`absolute top-2.5 w-4 h-4 pointer-events-none transition-colors ${
                    editorJoystickKnob.y <= -12 ? 'text-cyan-300' : 'text-white/40'
                  }`}
                />
                <ArrowDown
                  className={`absolute bottom-2.5 w-4 h-4 pointer-events-none transition-colors ${
                    editorJoystickKnob.y >= 12 ? 'text-cyan-300' : 'text-white/40'
                  }`}
                />
                <ChevronLeft
                  className={`absolute left-2.5 w-4 h-4 pointer-events-none transition-colors ${
                    editorJoystickKnob.x <= -12 ? 'text-cyan-300' : 'text-white/40'
                  }`}
                />
                <ChevronRight
                  className={`absolute right-2.5 w-4 h-4 pointer-events-none transition-colors ${
                    editorJoystickKnob.x >= 12 ? 'text-cyan-300' : 'text-white/40'
                  }`}
                />

                {/* Translucent Blurred Glass Thumbstick Knob */}
                <div
                  style={{
                    transform: `translate3d(${editorJoystickKnob.x}px, ${editorJoystickKnob.y}px, 0)`,
                  }}
                  className={`w-14 h-14 sm:w-16 sm:h-16 rounded-full backdrop-blur-xl bg-white/25 border-2 border-white/50 shadow-2xl pointer-events-none flex items-center justify-center ${
                    editorJoystickKnob.x === 0 && editorJoystickKnob.y === 0
                      ? 'transition-transform duration-150 ease-out'
                      : ''
                  }`}
                >
                  <div className="w-5 h-5 rounded-full bg-white/25 border border-white/40" />
                </div>
              </div>
            </div>
          )}

          {/* Controller HUD Helper (only rendered outside Console Mode since ConsoleSidebar shows it in left 1/7th) */}
          {controllerConnected && !consoleMode && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl backdrop-blur-xl bg-slate-900/75 border border-white/15 shadow-xl text-[11px] text-slate-200 font-medium">
              <Gamepad2 className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              {selectedElement ? (
                <span>
                  D-Pad: Move | LT/RT: Edge (
                  {controllerEdge === 'r'
                    ? 'Right'
                    : controllerEdge === 'b'
                    ? 'Bottom'
                    : controllerEdge === 'l'
                    ? 'Left'
                    : controllerEdge === 't'
                    ? 'Top'
                    : 'None'}
                  ) | R-Stick: {controllerEdge ? 'Scale Edge' : 'Pan'} | X: Delete | B: Deselect | Y: UI
                </span>
              ) : (
                <span>
                  L-Stick: Aim | A: Place / Select | LB/RB:{' '}
                  {combinedPalette.find((p) => p.type === selectedTool)?.label || selectedTool} | R-Stick: Pan | D-Pad / Y: UI
                </span>
              )}
            </div>
          )}

          {/* Floating Canvas Controls (Grid Snap, Zoom) */}
          <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 max-w-[calc(100%-1.5rem)] overflow-x-auto backdrop-blur-xl bg-slate-900/75 px-2.5 py-1.5 rounded-xl border border-white/15 shadow-xl">
            <button
              onClick={() => setGridSnap(!gridSnap)}
              title="Toggle Grid Snapping"
              className={`shrink-0 p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                gridSnap ? 'bg-indigo-600 text-white' : 'text-neutral-400 hover:text-white'
              }`}
            >
              <Grid className="w-4 h-4" />
              <span>Snap 16px</span>
            </button>

            <div className="h-4 w-px bg-neutral-700"></div>

            <button
              onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))}
              className="px-2 py-1 hover:bg-neutral-800 text-white font-mono text-sm rounded"
            >
              -
            </button>
            <span className="text-xs font-mono text-neutral-300 w-12 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(2.5, z + 0.1))}
              className="px-2 py-1 hover:bg-neutral-800 text-white font-mono text-sm rounded"
            >
              +
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 60, y: 40 });
              }}
              className="text-[10px] text-neutral-400 hover:text-white px-2 py-1 bg-neutral-800 rounded"
            >
              Reset View
            </button>
          </div>
        </div>
      </div>

      {/* Full-Screen Published to Cloud Confirmation */}
      {publishedId && (
        <FullScreenGlassShell
          title="Map Published to Cloud"
          subtitle="Live in Community Explore & Shareable Worldwide"
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-300" />}
          onBack={() => setPublishedId(null)}
          backLabel="Continue Editing"
          maxWidthClass="max-w-lg"
        >
          <div className="backdrop-blur-2xl bg-white/65 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 rounded-3xl p-8 shadow-2xl text-center flex flex-col items-center space-y-5">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center border border-emerald-300 dark:border-emerald-400/40">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white mb-1">Map Published to Cloud</h3>
              <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 mb-1.5 inline-flex items-center justify-center gap-1.5 flex-wrap">
                <span>Made by {formatMapAuthors(map)}</span>
                {getMapAuthorList(map).some((a) => isOfficialCubioUser(a.name, a.id)) && (
                  <OfficialTag size="xs" />
                )}
                {getMapAuthorList(map).some((a) => isBtUser(a.name, a.id)) && (
                  <BtTag size="xs" />
                )}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Your map is live in the community explore list and accessible worldwide via its special ID.
              </p>
            </div>

            <div className="bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 rounded-2xl p-4 w-full flex flex-col gap-1.5">
              <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                Special Map ID
              </div>
              <div className="text-2xl font-mono font-extrabold text-indigo-700 dark:text-indigo-300 tracking-widest">
                {publishedId}
              </div>
            </div>

            <div className="w-full flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={getShareLink()}
                className="bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-white/20 rounded-xl px-3 py-2 text-xs font-mono text-slate-700 dark:text-slate-200 flex-1 truncate select-all"
              />
              <button
                onClick={copyShareLink}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shrink-0 transition cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>
            </div>

            <button
              onClick={() => setPublishedId(null)}
              className="w-full py-3 rounded-2xl bg-white/85 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-slate-200 dark:border-white/20 text-slate-900 dark:text-white font-bold text-sm transition cursor-pointer"
            >
              Continue Editing
            </button>
          </div>
        </FullScreenGlassShell>
      )}

      {/* Full-Screen Delete Map Confirmation */}
      {showDeleteMapModal && (
        <FullScreenGlassShell
          title="Delete Map"
          subtitle="Permanent removal confirmation"
          icon={<Trash2 className="w-5 h-5 text-rose-600 dark:text-rose-300" />}
          onBack={() => setShowDeleteMapModal(false)}
          backLabel="Cancel"
          maxWidthClass="max-w-lg"
        >
          <div className="backdrop-blur-2xl bg-white/65 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 rounded-3xl p-8 shadow-2xl text-center flex flex-col items-center space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center border border-rose-300 dark:border-rose-400/40">
              <Trash2 className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white">Delete This Map</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to delete <strong className="text-slate-900 dark:text-white">"{map.title || 'this map'}"</strong>? This will permanently erase it from your storage and the cloud.
            </p>
            <div className="flex gap-3 w-full pt-2">
              <button
                onClick={() => setShowDeleteMapModal(false)}
                className="flex-1 py-3 rounded-2xl bg-white/85 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-slate-200 dark:border-white/20 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDeleteMap}
                className="flex-1 py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs transition shadow-md cursor-pointer"
              >
                Delete Map
              </button>
            </div>
          </div>
        </FullScreenGlassShell>
      )}

      {/* Full-Screen Package into Add-on */}
      {showPackageAddonModal && (() => {
        const extracted = extractPackagableContentFromMap(map);
        return (
          <FullScreenGlassShell
            title="Package into Add-on"
            subtitle="Bundle custom props and theme from this map into an installable add-on"
            badge={map.isAiGenerated ? 'AI' : undefined}
            icon={<Package className="w-5 h-5 text-violet-600 dark:text-violet-300" />}
            onBack={() => setShowPackageAddonModal(false)}
            backLabel="Back to Editor"
            maxWidthClass="max-w-2xl"
          >
            <div className="backdrop-blur-2xl bg-white/65 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 rounded-3xl p-6 shadow-2xl text-slate-900 dark:text-white space-y-4">
              {extracted.themes.length > 0 && (
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                    <span className="flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-sky-600 dark:text-sky-300" />
                      <span>Theme: {extracted.themes[0].name}</span>
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase">
                      {extracted.themes[0].celestialType} · {extracted.themes[0].particleType}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[
                      extracted.themes[0].skyTop,
                      extracted.themes[0].skyBottom,
                      extracted.themes[0].grassTopColor,
                      extracted.themes[0].platformColor,
                      extracted.themes[0].accentColor,
                    ].map((hex, i) => (
                      <span
                        key={`${hex}_${i}`}
                        className="w-5 h-5 rounded-md border border-slate-300 dark:border-white/25"
                        style={{ backgroundColor: hex }}
                        title={hex}
                      />
                    ))}
                  </div>
                </div>
              )}

              {extracted.elements.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <Wand2 className="w-3.5 h-3.5 text-violet-600 dark:text-violet-300" />
                    <span>Custom Props & Objects ({extracted.elements.length})</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                    {extracted.elements.map((obj) => (
                      <div
                        key={obj.id}
                        className="p-2.5 rounded-xl bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 flex items-center gap-2.5 min-w-0"
                      >
                        <ElementThumbnail type={obj.behavior} customImg={obj.imageDataUrl} size={28} />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{obj.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 capitalize">{obj.behavior}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {packagedMapAddonResult ? (
                <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs text-emerald-900 dark:text-emerald-200 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300 shrink-0" />
                      <span>Packaged "{packagedMapAddonResult.title}" and installed it!</span>
                    </div>
                    {packagedMapAddonResult.isAiGenerated && (
                      <span className="px-2 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/40 text-violet-700 dark:text-violet-300 text-[10px] font-black uppercase">
                        AI
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setShowPackageAddonModal(false)}
                    className="w-full py-2.5 rounded-xl bg-white/85 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-slate-900 dark:text-white text-xs font-bold transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">Add-on Title</label>
                    <input
                      type="text"
                      maxLength={56}
                      value={packageAddonTitle}
                      onChange={(e) => setPackageAddonTitle(e.target.value)}
                      disabled={isPackagingMapAddon}
                      placeholder="My Custom Add-on..."
                      className="w-full rounded-xl bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-white/20 focus:border-violet-500 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">Description</label>
                    <input
                      type="text"
                      maxLength={180}
                      value={packageAddonDesc}
                      onChange={(e) => setPackageAddonDesc(e.target.value)}
                      disabled={isPackagingMapAddon}
                      placeholder="Brief description..."
                      className="w-full rounded-xl bg-white/85 dark:bg-slate-900/60 border border-slate-200 dark:border-white/20 focus:border-violet-500 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
                    />
                  </div>

                  {packageMapError && (
                    <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/50 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-300 shrink-0" />
                      <span>{packageMapError}</span>
                    </div>
                  )}

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowPackageAddonModal(false)}
                      disabled={isPackagingMapAddon}
                      className="flex-1 py-2.5 rounded-xl bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 border border-slate-200 dark:border-white/20 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isPackagingMapAddon || !extracted.hasContent}
                      onClick={async () => {
                        setIsPackagingMapAddon(true);
                        setPackageMapError(null);
                        sounds.playClick();
                        try {
                          const published = await packageAiPropsIntoAddon({
                            title: packageAddonTitle.trim() || `${map.title || 'Map'} Add-on`,
                            description: packageAddonDesc.trim(),
                            customObjects: extracted.elements,
                            customTheme: extracted.themes[0],
                            isAiGenerated: Boolean(map.isAiGenerated),
                          });
                          setPackagedMapAddonResult(published);
                          setAddonElements(getAllActiveAddonElements());
                          setAddonThemes(getAllActiveAddonThemes());
                          sounds.playVictory();
                        } catch (err: any) {
                          setPackageMapError(err?.message || 'Could not package into add-on.');
                        } finally {
                          setIsPackagingMapAddon(false);
                        }
                      }}
                      className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer"
                    >
                      {isPackagingMapAddon ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Packaging...</span>
                        </>
                      ) : (
                        <>
                          <Package className="w-3.5 h-3.5" />
                          <span>Publish & Install Add-on</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </FullScreenGlassShell>
        );
      })()}

      {/* Add-on Studio Modal */}
      {showAddonHub && (
        <AddonHubModal
          onClose={() => {
            setShowAddonHub(false);
            setAddonElements(getAllActiveAddonElements());
            setAddonThemes(getAllActiveAddonThemes());
          }}
          creatorName={avatar.name}
          onAddonUpdated={() => {
            setAddonElements(getAllActiveAddonElements());
            setAddonThemes(getAllActiveAddonThemes());
          }}
        />
      )}

      {/* Share Map Modal (Blurred Transparent Glass) */}
      {showShareModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xl"
          onClick={() => setShowShareModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl backdrop-blur-3xl bg-white/75 dark:bg-slate-900/75 border border-white/85 dark:border-white/20 shadow-2xl p-6 text-slate-900 dark:text-white space-y-5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-2xl backdrop-blur-md bg-sky-500/20 border border-sky-400/40 text-sky-600 dark:text-sky-300 shrink-0">
                  {shareStep === 'private' ? (
                    <Lock className="w-4 h-4" />
                  ) : (
                    <Users className="w-4 h-4" />
                  )}
                </div>
                <h3 className="text-base font-black truncate">Share Map</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowShareModal(false)}
                className="p-1.5 rounded-xl backdrop-blur-md bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-700 dark:text-white transition cursor-pointer"
                aria-label="Close share modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isLocalAccountMode() || map.localOnly ? (
              <div className="p-5 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl backdrop-blur-md bg-slate-500/15 border border-white/60 dark:border-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  Local Account Only
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Nobody else can play or edit maps saved on a local account. Make your account public in Settings first.
                </p>
              </div>
            ) : shareStep === 'private' ? (
              <div className="p-5 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl backdrop-blur-md bg-slate-500/15 border border-white/60 dark:border-white/20 flex items-center justify-center text-slate-700 dark:text-slate-200">
                  <Lock className="w-6 h-6" />
                </div>
                <div className="text-sm font-black text-slate-900 dark:text-white">
                  This is a private map
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Turn on live editing to collaborate in real time via a shared link or by inviting a username.
                </p>
                {shareLookupError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs font-bold text-rose-700 dark:text-rose-200">
                    {shareLookupError}
                  </div>
                )}
                <button
                  type="button"
                  disabled={isTogglingLinkShare}
                  onClick={async () => {
                    await handleEnableAndCopyCollabLink();
                    setShareStep('lookup');
                  }}
                  className="w-full py-2.5 rounded-2xl backdrop-blur-xl bg-sky-600/90 hover:bg-sky-500 border border-sky-300/60 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-60"
                >
                  {isTogglingLinkShare ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Link2 className="w-3.5 h-3.5" />
                  )}
                  <span>Enable &amp; Copy Live Edit Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShareStep('lookup');
                  }}
                  className="w-full py-2 rounded-2xl backdrop-blur-md bg-white/70 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 border border-white/80 dark:border-white/20 text-slate-800 dark:text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Invite by Username Instead</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* One-click Live Edit Link Card */}
                <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/60 dark:bg-white/[0.08] border border-white/85 dark:border-white/20 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-sky-500 dark:text-sky-300" />
                      <span>Live Edit Link</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                        map.linkEditEnabled
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-700 dark:text-emerald-200'
                          : 'bg-slate-500/15 border-slate-400/30 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {map.linkEditEnabled ? 'Anyone with link' : 'Invite only'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={getCollabEditLink()}
                      onFocus={(e) => e.currentTarget.select()}
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950/50 border border-white/80 dark:border-white/15 text-[11px] font-mono text-slate-700 dark:text-slate-200"
                    />
                    <button
                      type="button"
                      disabled={isTogglingLinkShare}
                      onClick={() => {
                        if (map.linkEditEnabled) {
                          copyTextSafely(getCollabEditLink()).then(() => {
                            sounds.playCoin();
                            setCopiedCollabLink(true);
                            setShareSuccessMsg('Live edit link copied!');
                            window.setTimeout(() => setCopiedCollabLink(false), 2000);
                          });
                        } else {
                          handleEnableAndCopyCollabLink();
                        }
                      }}
                      className="px-3 py-2 rounded-xl bg-sky-600/90 hover:bg-sky-500 border border-sky-300/60 text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {isTogglingLinkShare ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : copiedCollabLink ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedCollabLink ? 'Copied' : map.linkEditEnabled ? 'Copy' : 'Enable'}</span>
                    </button>
                  </div>
                  {map.linkEditEnabled && (
                    <button
                      type="button"
                      disabled={isTogglingLinkShare}
                      onClick={handleDisableLinkSharing}
                      className="text-[11px] font-bold text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-300 transition cursor-pointer"
                    >
                      Turn off link editing (switch to invite-only)
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl backdrop-blur-xl bg-white/55 dark:bg-white/[0.07] border border-white/80 dark:border-white/20">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCollabScopeState('wifi');
                      if (map.id) setCollabScope(map.id, 'wifi');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      collabScope === 'wifi'
                        ? 'backdrop-blur-md bg-sky-500/30 border border-sky-400/60 text-sky-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    <span>Wi-Fi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      setCollabScopeState('online');
                      if (map.id) setCollabScope(map.id, 'online');
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      collabScope === 'online'
                        ? 'backdrop-blur-md bg-indigo-500/30 border border-indigo-400/60 text-indigo-950 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/40 dark:hover:bg-white/10 border border-transparent'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Online P2P</span>
                  </button>
                </div>

                <form onSubmit={handleLookupShareUsername} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        autoFocus
                        value={shareUsernameInput}
                        onChange={(e) => {
                          setShareUsernameInput(e.target.value);
                          setShareFoundUser(null);
                          setShareLookupError(null);
                          setShareSuccessMsg(null);
                        }}
                        placeholder="Invite by username..."
                        className="w-full pl-9 pr-3 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 dark:bg-white/10 border border-white/85 dark:border-white/20 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none focus:border-sky-400"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={shareLookupLoading || !shareUsernameInput.trim()}
                      className="px-4 py-2.5 rounded-2xl backdrop-blur-xl bg-white/80 hover:bg-white dark:bg-white/15 dark:hover:bg-white/25 border border-white/85 dark:border-white/25 text-xs font-black text-slate-900 dark:text-white disabled:opacity-50 transition cursor-pointer shrink-0"
                    >
                      {shareLookupLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        'Find'
                      )}
                    </button>
                  </div>
                </form>

                {shareLookupError && (
                  <div className="p-3 rounded-2xl backdrop-blur-md bg-rose-500/15 border border-rose-400/40 text-xs font-bold text-rose-700 dark:text-rose-200">
                    {shareLookupError}
                  </div>
                )}

                {shareFoundUser && (
                  <div className="p-4 rounded-2xl backdrop-blur-xl bg-white/65 dark:bg-white/10 border border-white/85 dark:border-white/20 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarRenderer avatar={shareFoundUser.avatar} size={42} />
                      <span className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {shareFoundUser.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmShareWithUser}
                      disabled={isSharingWithUser}
                      className="px-4 py-2 rounded-xl backdrop-blur-xl bg-sky-600/90 hover:bg-sky-500 border border-sky-300/60 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {isSharingWithUser ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                      <span>Share</span>
                    </button>
                  </div>
                )}

                {shareSuccessMsg && (
                  <div className="p-3 rounded-2xl backdrop-blur-md bg-emerald-500/15 border border-emerald-400/40 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">{shareSuccessMsg}</span>
                    </span>
                  </div>
                )}

                {isSharedActive && (
                  <div className="pt-2 border-t border-white/50 dark:border-white/15 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      Made by {formatMapAuthors(map)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {profileModalTarget && (
        <ProfileModal
          targetProfileId={profileModalTarget.id}
          targetAuthorName={profileModalTarget.name}
          currentAvatar={avatar}
          onClose={() => setProfileModalTarget(null)}
        />
      )}

      {/* Blurred Transparent Glass Right-Click Context Menu */}
      {contextMenu && (() => {
        const targetElem = contextMenu.elementId
          ? map.elements.find((e) => e.id === contextMenu.elementId) || null
          : null;
        const targetIdx = targetElem
          ? map.elements.findIndex((e) => e.id === targetElem.id)
          : -1;
        const targetPreset = targetElem
          ? combinedPalette.find((p) => p.type === targetElem.type)
          : null;
        const activeToolPreset = combinedPalette.find((p) => p.type === selectedTool);
        const hasClipboard = Boolean(clipboardRef.current);

        const menuW = 232;
        const estimatedH = targetElem ? 380 : 260;
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
        const topLimit = isFoldedLayout
          ? foldable.topHeightPx ?? Math.round(vh * 0.5)
          : vh;
        const effectiveH = Math.min(estimatedH, Math.max(120, topLimit - 24));
        const clampedLeft = Math.max(12, Math.min(contextMenu.screenX, vw - menuW - 12));
        const clampedTop = Math.max(12, Math.min(contextMenu.screenY, topLimit - effectiveH - 12));

        const closeCtx = () => setContextMenu(null);
        const isSpawn = targetElem?.type === 'spawn';
        const isBoss = targetElem?.type === 'boss';
        const canResizeReset =
          Boolean(targetElem && !isSpawn && targetPreset) &&
          (targetElem!.width !== targetPreset!.defaultW ||
            targetElem!.height !== targetPreset!.defaultH);

        return (
          <div
            ref={contextMenuRef}
            data-foldable-popover="true"
            onContextMenu={(e) => e.preventDefault()}
            onMouseDown={(e) => e.stopPropagation()}
            style={{ left: `${clampedLeft}px`, top: `${clampedTop}px`, width: `${menuW}px` }}
            className="fixed z-[65] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-2xl backdrop-blur-2xl bg-slate-900/75 border border-white/20 shadow-2xl p-1.5 text-white select-none"
          >
            {targetElem ? (
              <>
                <div className="px-2.5 py-1.5 mb-1 rounded-xl backdrop-blur-md bg-white/10 border border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ElementThumbnail
                      type={targetElem.type}
                      customImg={targetElem.customImg || targetPreset?.customImg}
                      size={18}
                      themePalette={activeEditorThemePalette}
                    />
                    <span className="text-xs font-black text-white truncate">
                      {targetElem.customName || targetPreset?.label || targetElem.type}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                    {targetElem.width}x{targetElem.height}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isSpawn || isBoss}
                  onClick={() => {
                    duplicateSelected();
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <Copy className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Duplicate</span>
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">Ctrl+D</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    copySelected();
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Clipboard className="w-3.5 h-3.5 text-sky-300" />
                    <span>Copy</span>
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">Ctrl+C</span>
                </button>

                <button
                  type="button"
                  disabled={isSpawn}
                  onClick={() => {
                    cutSelected();
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <Scissors className="w-3.5 h-3.5 text-amber-300" />
                    <span>Cut</span>
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">Ctrl+X</span>
                </button>

                {hasClipboard && (
                  <button
                    type="button"
                    onClick={() => {
                      pasteClipboardAt(contextMenu.worldX, contextMenu.worldY);
                      closeCtx();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Plus className="w-3.5 h-3.5 text-emerald-300" />
                      <span>Paste Here</span>
                    </span>
                    <span className="text-[10px] font-mono text-neutral-400">Ctrl+V</span>
                  </button>
                )}

                <div className="my-1 border-t border-white/15" />

                <button
                  type="button"
                  disabled={targetIdx === map.elements.length - 1}
                  onClick={() => {
                    bringElementToFront(targetElem.id);
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <ArrowUpToLine className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Bring to Front</span>
                  </span>
                </button>

                <button
                  type="button"
                  disabled={targetIdx <= 0}
                  onClick={() => {
                    sendElementToBack(targetElem.id);
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <ArrowDownToLine className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Send to Back</span>
                  </span>
                </button>

                {targetElem.type === 'spike' && (
                  <button
                    type="button"
                    onClick={() => {
                      rotateSpike();
                      closeCtx();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <RotateCw className="w-3.5 h-3.5 text-amber-300" />
                      <span>Rotate Spike 90°</span>
                    </span>
                  </button>
                )}

                {(targetElem.type === 'text' || targetElem.type === 'arrow') && (
                  <button
                    type="button"
                    onClick={() => {
                      pushUndoSnapshot();
                      sounds.playClick();
                      updateSelected({ rotation: ((targetElem.rotation || 0) + 15) % 360 });
                      closeCtx();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
                      <span>Rotate +15°</span>
                    </span>
                    <span className="text-[10px] font-mono text-neutral-400">E</span>
                  </button>
                )}

                {canResizeReset && (
                  <button
                    type="button"
                    onClick={() => {
                      resetElementSize(targetElem.id);
                      closeCtx();
                    }}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Maximize2 className="w-3.5 h-3.5 text-purple-300" />
                      <span>Reset Size</span>
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    selectPaletteTool(targetElem.type);
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Pipette className="w-3.5 h-3.5 text-teal-300" />
                    <span>Pick Tool</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setSelectedElemId(targetElem.id);
                    setActiveTab('properties');
                    if (isFoldedLayout) setFoldedRightTab('inspector');
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-300" />
                    <span>Inspect Properties</span>
                  </span>
                </button>

                <div className="my-1 border-t border-white/15" />

                <button
                  type="button"
                  disabled={isSpawn}
                  onClick={() => {
                    deleteSelected();
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-300 hover:bg-rose-500/20 border border-transparent hover:border-rose-400/40 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>Delete</span>
                  </span>
                  <span className="text-[10px] font-mono text-rose-300/75">Del</span>
                </button>
              </>
            ) : (
              <>
                <div className="px-2.5 py-1.5 mb-1 rounded-xl backdrop-blur-md bg-white/10 border border-white/10 flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-white">Canvas</span>
                  <span className="text-[10px] font-mono text-cyan-300">
                    {snap(contextMenu.worldX)}, {snap(contextMenu.worldY)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    addElementAt(selectedTool, contextMenu.worldX, contextMenu.worldY);
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Plus className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                    <span className="truncate">
                      Place {activeToolPreset?.label || selectedTool}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!hasClipboard}
                  onClick={() => {
                    pasteClipboardAt(contextMenu.worldX, contextMenu.worldY);
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <Clipboard className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Paste Here</span>
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">Ctrl+V</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    moveSpawnTo(contextMenu.worldX, contextMenu.worldY);
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Crosshair className="w-3.5 h-3.5 text-amber-300" />
                    <span>Move Spawn Here</span>
                  </span>
                </button>

                <div className="my-1 border-t border-white/15" />

                <button
                  type="button"
                  disabled={historyCounts.undo === 0}
                  onClick={() => {
                    undoAction();
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <Undo2 className="w-3.5 h-3.5 text-sky-300" />
                    <span>Undo</span>
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">Ctrl+Z</span>
                </button>

                <button
                  type="button"
                  disabled={historyCounts.redo === 0}
                  onClick={() => {
                    redoAction();
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="flex items-center gap-2">
                    <Redo2 className="w-3.5 h-3.5 text-sky-300" />
                    <span>Redo</span>
                  </span>
                  <span className="text-[10px] font-mono text-neutral-400">Ctrl+Y</span>
                </button>

                <div className="my-1 border-t border-white/15" />

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setGridSnap((g) => !g);
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Grid className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Grid Snap</span>
                  </span>
                  <span className="text-[10px] font-mono text-cyan-300">
                    {gridSnap ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setZoom(1);
                    setPan({ x: 60, y: 40 });
                    closeCtx();
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-neutral-100 hover:bg-white/15 border border-transparent hover:border-white/15 transition cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 text-neutral-300" />
                    <span>Reset View</span>
                  </span>
                </button>
              </>
            )}
          </div>
        );
      })()}

      {showLayoutPicker && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/55"
          onClick={() => chooseEditorLayout(editorLayout)}
        >
          <div
            className="w-full max-w-xl rounded-3xl backdrop-blur-3xl bg-slate-900/75 border border-white/20 shadow-2xl p-6 text-white space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                  <LayoutGrid className="w-5 h-5 text-cyan-300" />
                  <span>Choose Editor Layout</span>
                </h2>
                <p className="text-xs text-neutral-300 mt-1">
                  Pick how you want the left blocks panel arranged.
                </p>
              </div>
              <button
                type="button"
                onClick={() => chooseEditorLayout(editorLayout)}
                className="p-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/15 text-neutral-300 hover:text-white transition cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Normal Layout Option */}
              <button
                type="button"
                onClick={() => chooseEditorLayout('normal')}
                className={`group rounded-2xl backdrop-blur-2xl border p-4 text-left transition cursor-pointer flex flex-col gap-3 ${
                  editorLayout === 'normal'
                    ? 'bg-indigo-500/20 border-indigo-400/75 shadow-[0_0_24px_rgba(99,102,241,0.22)]'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15'
                }`}
              >
                <div className="h-24 rounded-xl backdrop-blur-md bg-black/30 border border-white/15 p-2 flex gap-2">
                  <div className="w-20 h-full rounded-lg bg-white/10 border border-white/15 p-1.5 flex flex-col gap-1">
                    <div className="h-3 rounded bg-white/20 flex items-center gap-1 px-1">
                      <div className="w-1.5 h-1.5 rounded-sm bg-emerald-400" />
                      <div className="h-1 flex-1 rounded bg-white/40" />
                    </div>
                    <div className="h-3 rounded bg-white/15 flex items-center gap-1 px-1">
                      <div className="w-1.5 h-1.5 rounded-sm bg-amber-400" />
                      <div className="h-1 flex-1 rounded bg-white/35" />
                    </div>
                    <div className="h-3 rounded bg-white/15 flex items-center gap-1 px-1">
                      <div className="w-1.5 h-1.5 rounded-sm bg-sky-400" />
                      <div className="h-1 flex-1 rounded bg-white/35" />
                    </div>
                  </div>
                  <div className="flex-1 rounded-lg bg-sky-500/10 border border-white/10" />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black">Normal</span>
                    {editorLayout === 'normal' && (
                      <CheckCircle2 className="w-4 h-4 text-indigo-300 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-300 mt-0.5 leading-snug">
                    Standard left bar with labeled rows and collapsible groups.
                  </p>
                </div>
              </button>

              {/* Icon Squares Layout Option */}
              <button
                type="button"
                onClick={() => chooseEditorLayout('squares')}
                className={`group rounded-2xl backdrop-blur-2xl border p-4 text-left transition cursor-pointer flex flex-col gap-3 ${
                  editorLayout === 'squares'
                    ? 'bg-cyan-500/20 border-cyan-400/75 shadow-[0_0_24px_rgba(34,211,238,0.22)]'
                    : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15'
                }`}
              >
                <div className="h-24 rounded-xl backdrop-blur-md bg-black/30 border border-white/15 p-2 flex gap-2">
                  <div className="w-24 h-full rounded-lg bg-white/10 border border-white/15 p-1 flex gap-1">
                    <div className="w-4 h-full flex flex-col gap-1 border-r border-white/15 pr-1">
                      <div className="w-full aspect-square rounded-sm bg-cyan-400/70" />
                      <div className="w-full aspect-square rounded-sm bg-white/25" />
                      <div className="w-full aspect-square rounded-sm bg-white/25" />
                      <div className="w-full aspect-square rounded-sm bg-white/25" />
                    </div>
                    <div className="flex-1 grid grid-cols-3 gap-1 content-start">
                      <div className="aspect-square rounded bg-emerald-400/55" />
                      <div className="aspect-square rounded bg-amber-400/55" />
                      <div className="aspect-square rounded bg-rose-400/55" />
                      <div className="aspect-square rounded bg-sky-400/55" />
                      <div className="aspect-square rounded bg-violet-400/55" />
                      <div className="aspect-square rounded bg-yellow-400/55" />
                    </div>
                  </div>
                  <div className="flex-1 rounded-lg bg-sky-500/10 border border-white/10" />
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black">Icon Squares</span>
                    {editorLayout === 'squares' && (
                      <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-neutral-300 mt-0.5 leading-snug">
                    Scrollable icon-only squares with more categories and most recent on the left.
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {showGameAiEditModal && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 backdrop-blur-2xl bg-slate-950/55"
          onClick={() => {
            if (!isApplyingGameAi) setShowGameAiEditModal(false);
          }}
        >
          <form
            onSubmit={handleApplyGameAiEdit}
            className="w-full max-w-lg rounded-3xl backdrop-blur-3xl bg-slate-900/75 border border-white/20 shadow-2xl p-6 text-white space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-violet-300" />
                  <span>Change Level with Cubio.ai</span>
                </h2>
                <p className="text-xs text-neutral-300 mt-1">
                  Tell Cubio.ai what to change, add, or remix. You can add backwards paths, portals, new sections, traps, or redesign existing areas.
                </p>
              </div>
              <button
                type="button"
                disabled={isApplyingGameAi}
                onClick={() => setShowGameAiEditModal(false)}
                className="p-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/15 text-neutral-300 hover:text-white transition cursor-pointer disabled:opacity-40"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-300 mb-1.5">
                What should Cubio.ai change?
              </label>
              <textarea
                rows={4}
                value={gameAiEditPrompt}
                disabled={isApplyingGameAi}
                onChange={(e) => setGameAiEditPrompt(e.target.value)}
                placeholder="Example: Add a backwards secret tunnel to the left of spawn with a portal pair A, a gravity pipe bridge, and a hidden Star Coin vault."
                className="w-full rounded-2xl backdrop-blur-md bg-white/10 border border-white/20 px-3.5 py-2.5 text-xs text-white placeholder-neutral-400 focus:outline-none focus:border-violet-400 resize-none disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-300 mb-1">
                  Theme
                </label>
                <select
                  value={gameAiEditTheme}
                  disabled={isApplyingGameAi}
                  onChange={(e) => setGameAiEditTheme(e.target.value as any)}
                  className="w-full rounded-xl backdrop-blur-md bg-white/10 border border-white/20 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-violet-400"
                >
                  <option value="Auto" className="bg-slate-900">Keep / Auto</option>
                  <option value="Grassland" className="bg-slate-900">Grassland</option>
                  <option value="Volcano" className="bg-slate-900">Volcano</option>
                  <option value="Cyber" className="bg-slate-900">Cyber</option>
                  <option value="Underground" className="bg-slate-900">Underground</option>
                  <option value="Halloween" className="bg-slate-900">Halloween</option>
                  <option value="Christmas" className="bg-slate-900">Christmas</option>
                  <option value="Thanksgiving" className="bg-slate-900">Thanksgiving</option>
                  <option value="Cosmic" className="bg-slate-900">Cosmic</option>
                  <option value="Paper" className="bg-slate-900">Paper</option>
                  <option value="Custom" className="bg-slate-900">New Custom</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-300 mb-1">
                  Difficulty
                </label>
                <select
                  value={gameAiEditDifficulty}
                  disabled={isApplyingGameAi}
                  onChange={(e) => setGameAiEditDifficulty(e.target.value as any)}
                  className="w-full rounded-xl backdrop-blur-md bg-white/10 border border-white/20 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-violet-400"
                >
                  <option value="Auto" className="bg-slate-900">Keep / Auto</option>
                  <option value="Easy" className="bg-slate-900">Easy</option>
                  <option value="Normal" className="bg-slate-900">Normal</option>
                  <option value="Hard" className="bg-slate-900">Hard</option>
                  <option value="Insane" className="bg-slate-900">Insane</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-300 mb-1">
                  Mode
                </label>
                <select
                  value={gameAiEditMode}
                  disabled={isApplyingGameAi}
                  onChange={(e) => setGameAiEditMode(e.target.value as any)}
                  className="w-full rounded-xl backdrop-blur-md bg-white/10 border border-white/20 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-violet-400"
                >
                  <option value="Auto" className="bg-slate-900">Keep / Auto</option>
                  <option value="classic" className="bg-slate-900">Classic</option>
                  <option value="coin_hunt" className="bg-slate-900">Coin Hunt</option>
                  <option value="speed_trial" className="bg-slate-900">Speed Trial</option>
                  <option value="hardcore" className="bg-slate-900">Hardcore</option>
                  <option value="low_gravity" className="bg-slate-900">Low Gravity</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl backdrop-blur-md bg-white/[0.07] border border-white/15">
              <div>
                <div className="text-xs font-bold text-white">Create custom props if needed</div>
                <div className="text-[11px] text-neutral-300">
                  Allow Cubio.ai to code new custom vector objects for this edit.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={gameAiAllowCustomProps}
                disabled={isApplyingGameAi}
                onClick={() => {
                  sounds.playClick();
                  setGameAiAllowCustomProps((v) => !v);
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                  gameAiAllowCustomProps
                    ? 'bg-violet-500 border-violet-400'
                    : 'bg-white/15 border-white/20'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    gameAiAllowCustomProps ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {gameAiEditError && (
              <div className="p-3 rounded-2xl backdrop-blur-md bg-rose-500/20 border border-rose-400/45 text-xs text-rose-100 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{gameAiEditError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isApplyingGameAi}
                onClick={() => setShowGameAiEditModal(false)}
                className="px-4 py-2.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-neutral-200 transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isApplyingGameAi}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600/90 to-indigo-600/90 hover:from-violet-500 hover:to-indigo-500 border border-violet-300/35 text-xs font-black text-white flex items-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                {isApplyingGameAi ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Updating Level...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Apply Changes</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Blurred Transparent Glass Map Name Prompt (Verify / Publish / Save) */}
      {showNameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md">
          <form
            onSubmit={handleConfirmMapName}
            data-gamepad-scope="true"
            className="w-full max-w-md rounded-3xl backdrop-blur-2xl bg-slate-900/75 border border-white/20 shadow-2xl p-6 flex flex-col gap-4 text-white"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl backdrop-blur-md bg-amber-500/25 border border-amber-300/40 flex items-center justify-center">
                  <Flag className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    Please name this map
                  </h3>
                  <p className="text-[11px] text-neutral-300">
                    {pendingActionAfterName === 'verify'
                      ? 'Give your map a clear name before verifying so players know what to play.'
                      : pendingActionAfterName === 'publish'
                      ? 'Every published map needs a name before it can go to Explore.'
                      : 'Choose a unique name so your map can be saved.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowNameModal(false);
                  setPendingActionAfterName(null);
                  setNameModalError('');
                }}
                className="p-1.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 text-neutral-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-neutral-200">
                Map Name
              </label>
              <input
                type="text"
                autoFocus
                maxLength={56}
                value={nameModalInput}
                onChange={(e) => {
                  setNameModalInput(e.target.value);
                  if (nameModalError) setNameModalError('');
                }}
                placeholder="Please name this map..."
                className="w-full px-3.5 py-2.5 rounded-2xl backdrop-blur-md bg-white/10 border border-white/20 focus:border-amber-300/80 text-sm text-white placeholder-neutral-400 focus:outline-none"
              />
            </div>

            {nameModalError && (
              <div className="px-3 py-2 rounded-2xl backdrop-blur-md bg-rose-500/20 border border-rose-400/45 text-xs text-rose-100 font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-300 shrink-0" />
                <span>{nameModalError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowNameModal(false);
                  setPendingActionAfterName(null);
                  setNameModalError('');
                }}
                className="px-4 py-2.5 rounded-xl backdrop-blur-md bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-neutral-200 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl backdrop-blur-md bg-amber-500/90 hover:bg-amber-400 border border-amber-300/50 text-xs font-black text-slate-950 shadow-lg transition cursor-pointer"
              >
                {pendingActionAfterName === 'verify'
                  ? 'Save & Verify'
                  : pendingActionAfterName === 'publish'
                  ? 'Save & Publish'
                  : 'Save Map Name'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
