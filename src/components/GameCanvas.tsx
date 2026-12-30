import React, { useEffect, useRef, useState, useCallback } from 'react';
import { GameMap, AvatarConfig, LevelElement, KeyColor, MapMusicConfig } from '../types';
import { sounds } from '../services/sound';
import { musicPlayer } from '../services/musicEngine';
import { formatRecordTimeMs } from '../services/mapStorage';
import confetti from 'canvas-confetti';
import {
  Volume2,
  VolumeX,
  RotateCcw,
  ArrowLeft,
  Smartphone,
  Timer,
  CircleDollarSign,
  Skull,
  Shuffle,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  Users,
  LogOut,
  Trophy,
  CheckCircle2,
  Flag,
  Compass,
  Lock,
  Unlock,
  Flame,
  Orbit,
  Key as KeyIcon,
  Wifi,
  Globe,
  PawPrint,
  Sparkles,
  EyeOff,
  MessageSquare,
  X,
  Mic,
  MicOff,
  Send,
  Star,
  AlertTriangle,
  Pause,
  Play,
  SlidersHorizontal,
  Maximize2,
  Gauge,
  Cpu,
  Gamepad2,
  Infinity as InfinityIcon,
} from 'lucide-react';
import {
  EndlessRunSession,
  EndlessRunSummary,
  appendNextEndlessChunk,
} from '../services/endlessModeService';
import { PetDefinition } from '../types';
import { addCoinsToWallet, getEquippedPetInstances } from '../services/petService';
import { drawPetOnCanvas } from '../services/petRenderer';
import { getMyCreatorId } from '../services/mapStorage';
import { isBtUser } from '../services/cubioService';
import {
  setArPlayerCount,
  useExperimentalSettings,
} from '../services/experimentalService';
import {
  ArHandController,
  ArHandInputState,
  ArPlayerSlotConfig,
  createEmptyArHandInput,
} from './ArHandController';
import {
  createLogicWiringRuntime,
  drawLogicElement,
  drawLogicWires,
  evaluateLogicTargetSignal,
  stepLogicWiring,
  toggleLeverInRuntime,
  type LogicRect,
} from '../services/logicWiring';
import {
  CollabCursor,
  CollabOp,
  CollabTransportStatus,
  MapCollabSession,
  createCollabOpId,
  getCollabPeerId,
  getCollabScope,
  joinCollabSession,
  leaveCollabSession,
  sendCollabCursor,
  sendCollabOp,
} from '../services/mapCollabService';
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
import { drawAdaptiveProp, isAdaptivePropType } from '../services/propRenderer';
import { drawChaserEnemy } from '../services/chaserRenderer';
import {
  drawConveyorBlock,
  drawGlassBlock,
  drawDashRing,
  drawLaserBeamBlock,
  drawShieldOrb,
  drawCloudPad,
  isLaserBeamActive,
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
import {
  drawDoorElement,
  drawCubioNpcElement,
  drawVehicleElement,
  drawTrainElement,
  drawTrainTrackElement,
  drawExpansionElement,
  drawExpansionFunBlock,
} from '../services/v5ElementsRenderer';
import { askCubioNpcAi } from '../services/gameAiService';
import { speakAsHuman, cancelHumanSpeech } from '../services/humanVoiceService';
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
  drawPaperPet,
  drawPaperPillarElement,
  drawPaperPlatform,
  drawPaperPortal,
  drawPaperScaffoldBlock,
  drawPaperSlimeBlock,
  drawPaperSpikes,
  drawPaperSpring,
  drawPaperStoneBlock,
  drawPaperVictorySketchOverlay,
  drawPaperWoodBlock,
  drawWithPaperMonoSprite,
  drawPaperWaterZone,
  drawPaperLavaZone,
} from '../services/paperStyleRenderer';
import {
  RETRO_PALETTE,
  drawRetroAvatar,
  drawRetroCheckpoint,
  drawRetroCoin,
  drawRetroCustomBlock,
  drawRetroGoalStand,
  drawRetroGroundOrGrass,
  drawRetroLavaZone,
  drawRetroLcdOverlay,
  drawRetroPlatform,
  drawRetroPortal,
  drawRetroSpikes,
  drawRetroSpring,
  drawRetroUniqueBoss,
  drawRetroWaterZone,
  drawWithRetroPixelSprite,
} from '../services/retroStyleRenderer';
import {
  drawMoonLightHillsPlatform,
  drawMoonLightHillsStoneBlock,
  GrassPhysicsActor,
  MOON_LIGHT_HILLS_OUTLINE,
  MOON_LIGHT_HILLS_THEME,
  stepAndDrawMoonLightHillsGroundOrGrass,
} from '../services/moonLightHillsRenderer';
import {
  drawBrittleIceCrumble,
  drawSantaHatOverlay,
  drawChristmasVariantElement,
} from '../services/christmasElementRenderer';
import {
  drawHopperEnemy,
  drawFlyerEnemy,
  drawTurretEnemy,
  drawSpikeballEnemy,
  drawCoinVault,
  drawDragonEggEnemy,
  drawDragonEnemy,
  DragonBreathType,
} from '../services/enemyRenderer';
import {
  drawShieldGuardEnemy,
  drawSpiderEnemy,
  SpiderRuntimeState,
} from '../services/guardAndSpiderRenderer';
import {
  PartyData,
  PlayerPosition,
  ControllerInputState,
  RoomVoiceState,
  updatePlayerPosition,
  reportPartyPlayerFinish,
  returnPartyToLobby,
  selectPartyWorldStage,
  getPartyPlayerId,
  subscribePeerPositions,
  subscribeWorldEvents,
  sendWorldEvent,
  WorldEvent,
  getLivePeerPositions,
  subscribeControllerInputs,
  subscribeRoomVoice,
  toggleRoomVoice,
  formatRoomCode,
} from '../services/partyService';
import { resolvePeerContact } from '../services/playerContact';
import { resolveWorldStageMap } from '../services/worldStorage';
import { getCachedImage } from '../services/imageCache';
import {
  getAvatarBodyPalette,
  isValidCubeSkinDataUrl,
  SKIN_CUBE_ACCENT,
} from '../services/avatarStyle';
import {
  readGamepadSnapshot,
  registerGameplayActive,
  hasControllerFocus,
  useConsoleMode,
  focusFirstInActiveScope,
} from '../services/gamepadService';
import { FoldableModeOption, useFoldableState } from '../services/foldableService';
import { useLiquidGlass } from '../services/liquidGlassService';
import {
  compileBlocksToCode,
  compilePluginCodeString,
  CompiledPluginProgram,
  PluginRuntimeApi,
  findPluginItemById,
} from '../services/pluginService';
import { getAllActiveAddonThemes } from '../services/addonService';
import {
  drawBlendedSkyAndScenery,
  getBlendedHorizontalFill,
  getThemePaletteAtX,
  resolveSingleThemePalette,
  drawPortalElement,
  drawGravityFlipElement,
  drawBlackHoleElement,
  PORTAL_CHANNEL_COLORS,
} from '../services/themeRenderer';
import {
  drawUndergroundTerrainCrystals,
  drawUndergroundCrumbleTile,
  makeCrystalPaletteFromHue,
} from '../services/undergroundCrystalRenderer';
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
  drawSlimeBlock,
  drawBeatBlock,
  drawWindFan,
  drawBumperOrb,
  drawSwitchBlock,
  drawBridgeBlock,
  getWindZoneRect,
  resolveBeatColor,
  isBeatBlockSolid,
  drawPirateTreasureKey,
  drawTreasureChest,
  drawBossEnemy,
  drawSpawnerBlock,
  drawStarCoin,
  drawPushableCrate,
  SlimeWaveImpact,
} from '../services/newMechanicsRenderer';
import {
  DEFAULT_GAMEPLAY_SCALE,
  FpsCapOption,
  LowRamModeOption,
  MAX_GAMEPLAY_SCALE,
  MIN_GAMEPLAY_SCALE,
  getFpsCap,
  getGameplayScale,
  isDeviceLowRamHardware,
  isLowRamModeActive,
  setFpsCap,
  setGameplayScale,
  setLowRamMode,
  useFpsCap,
  useGameplayScale,
  useLowRamMode,
} from '../services/fpsService';
import {
  getChatUnreadSnapshot,
  IncomingChatAlert,
  subscribeChatUnreadState,
  subscribeIncomingChatAlerts,
} from '../services/chatNotificationService';
import { PauseMenuChatPanel } from './PauseMenuChatPanel';
import { ControlsRemapPanel } from './ControlsRemapPanel';
import {
  ControlBindings,
  DeathAnimationStyle,
  GameplayPreferences,
  MobileControlStyle,
  MobileControlsDefault,
  formatKeyList,
  getControlBindings,
  getGameplayPreferences,
  isInputCaptureActive,
  shouldEnableTouchByDefault,
  updateGameplayPreferences,
  useControlBindings,
  useGameplayPreferences,
} from '../services/controlsService';
import {
  clearDevGameplayTelemetry,
  isDevOverlayOpen,
  reportDevGameplayTelemetry,
} from '../services/devStatsService';

/**
 * Room local multiplayer: when true, touching a Size Block resizes EVERY player in the room.
 * When false (default) it resizes only the player who touched it, and everyone sees the new size,
 * which is what makes "big stomps small" crushing possible.
 */
const SCALE_BLOCKS_AFFECT_EVERYONE = false;

export interface GameCanvasAiLabConfig {
  hideNormalPlayer: boolean;
  hideHud?: boolean;
  cameraModeRef?: React.MutableRefObject<'leader' | 'overview' | 'player_and_ai'>;
  cameraTargetRef?: React.MutableRefObject<{ x: number; y: number } | null>;
  freezePlayerRef?: React.MutableRefObject<boolean>;
  resetPlayerRef?: React.MutableRefObject<(() => void) | null>;
  resetWorldRef?: React.MutableRefObject<(() => void) | null>;
  toggleLeverRef?: React.MutableRefObject<((leverId: string) => boolean) | null>;
  getAgentTargetsRef?: React.MutableRefObject<
    (() => Array<{ x: number; y: number; width?: number; height?: number }>) | null
  >;
  onTick?: (info: {
    playerX: number;
    playerY: number;
    playerFacing: 'left' | 'right';
    playerWon: boolean;
    mapElements: LevelElement[];
    enemies?: Array<{
      id: string;
      kind: string;
      x: number;
      y: number;
      width: number;
      height: number;
      isSquished?: boolean;
      spiderState?: string;
    }>;
    projectiles?: Array<{ x: number; y: number; radius: number }>;
    movingPlatforms?: Array<{
      id: string;
      type: string;
      x: number;
      y: number;
      prevX: number;
      prevY: number;
      dx: number;
      dy: number;
      width: number;
      height: number;
      active: boolean;
      solid: boolean;
    }>;
    logic?: {
      wiredTargetIds: Set<string>;
      poweredTargetIds: Set<string>;
      activeLeverIds: Set<string>;
      activePlateIds: Set<string>;
      openDoorIds: Set<string>;
      openTrapdoorIds: Set<string>;
    };
    simTimeSec?: number;
  }) => void;
  onRenderWorld?: (ctx: CanvasRenderingContext2D, worldScale: number) => void;
}

interface GameCanvasProps {
  map: GameMap;
  avatar: AvatarConfig;
  onVictory: (
    clearTimeMs: number,
    deaths: number,
    extra?: { starCoinsCollected?: number; starCoinsTotal?: number }
  ) => void;
  onExit: () => void;
  onPlayAnother?: () => void;
  onOpenChat?: (roomId?: string) => void;
  isVerificationMode?: boolean;
  isEditorPlaytest?: boolean;
  onLiveMapSync?: (updatedMap: GameMap) => void;
  party?: PartyData | null;
  onLeaveParty?: () => void;
  onSelectPartyMap?: () => void;
  controlScheme?: 'all' | 'wasd' | 'arrows';
  splitBadge?: string;
  splitPeerRef?: React.MutableRefObject<PlayerPosition | null>;
  splitPeerMeta?: { name: string; avatar: AvatarConfig } | null;
  onSplitLocalPos?: (pos: PlayerPosition) => void;
  compactSplitHud?: boolean;
  disableEscapeExit?: boolean;
  disableKShortcut?: boolean;
  onFirstCheckpoint?: () => void;
  endlessConfig?: {
    session: EndlessRunSession;
    onEndRun: (summary: EndlessRunSummary) => void;
  } | null;
  aiLabConfig?: GameCanvasAiLabConfig | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  shape?: 'square' | 'circle' | 'heart' | 'spark' | 'bubble' | 'crystal';
  gravity?: number;
  vxDrift?: number;
  glow?: boolean;
}

interface LavaBubble {
  x: number;
  y: number;
  radius: number;
  speed: number;
  phase: number;
  color?: string;
}

interface RuntimeEnemy {
  id: string;
  kind: 'chaser' | 'hopper' | 'flyer' | 'turret' | 'shieldguard' | 'spider' | 'spikeball' | 'boss' | 'dragonegg' | 'dragon';
  initialKind?: 'chaser' | 'hopper' | 'flyer' | 'turret' | 'shieldguard' | 'spider' | 'spikeball' | 'boss' | 'dragonegg' | 'dragon';
  initialX: number;
  initialY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  baseWidth: number;
  baseHeight: number;
  scaleFactor: number;
  scaleCooldownMs: number;
  vx: number;
  vy: number;
  facing: 'left' | 'right';
  chaseSpeed: number;
  patrolRange: number;
  detectionRange: number;
  fireIntervalMs: number;
  fireCooldownMs: number;
  hopCooldownMs: number;
  aimAngle: number;
  spinAngle: number;
  patrolStartX: number;
  isAlert: boolean;
  isSquished: boolean;
  squishTimer: number;
  walkTimer: number;
  isGrounded: boolean;
  hp: number;
  maxHp: number;
  hitFlashTimer: number;
  hasKey: boolean;
  sourceSpawnerId?: string;
  dragonHatchSec?: number;
  dragonTimerSec?: number;
  dragonBreath?: DragonBreathType;
  dragonPreferredBreath?: 'ice' | 'fire' | 'rock' | 'random';
  bossVariant?: LevelElement['bossVariant'];
  bossTitle?: string;
  bossSlamCooldownMs?: number;
  bossSlamPhase?: 'none' | 'windup' | 'rising' | 'slamming';
  bossSlamTimerMs?: number;
  bossSlamSummonToggle?: boolean;
  guardTurnLockMs?: number;
  guardShieldFlashMs?: number;
  spiderState?: SpiderRuntimeState;
  spiderCeilingY?: number;
  spiderLatchedTimerSec?: number;
  spiderEscapePresses?: number;
  spiderAnchorResolved?: boolean;
}

interface EnemyProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  sourceEnemyId?: string;
  kind?: 'plasma' | DragonBreathType | 'shockwave';
  bouncesLeft?: number;
}

export function drawCharacterAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  facing: 'left' | 'right',
  squashX: number,
  squashY: number,
  avatarConfig: AvatarConfig,
  nameTag?: string,
  isFinished?: boolean,
  gravityDir: 1 | -1 = 1,
  hideSkin = false,
  blackOutline = false
) {
  ctx.save();
  const px = x + width / 2;
  const cy = y + height / 2;
  ctx.translate(px, cy);
  ctx.scale(facing === 'left' ? -squashX : squashX, gravityDir * squashY);
  ctx.translate(0, height / 2);

  const hw = width / 2;
  const h = height;
  const faceH = height * 0.87;
  const radius = Math.max(5, Math.min(width, height) * 0.25);
  const hasSkin = !hideSkin && isValidCubeSkinDataUrl(avatarConfig.customSkinImg);
  const palette = getAvatarBodyPalette(avatarConfig.color || '#ffffff');

  // 1. 3D Extruded Bottom Bevel Base
  ctx.fillStyle = hasSkin ? SKIN_CUBE_ACCENT.orangeBevel : palette.bevelColor;
  ctx.beginPath();
  ctx.roundRect(-hw, -h, width, height, radius);
  ctx.fill();

  // 2. Main Glossy Front Face
  if (hasSkin) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-hw, -h, width, faceH, radius);
    ctx.clip();

    // White backing behind custom drawn skins (e.g., cow spots)
    ctx.fillStyle = SKIN_CUBE_ACCENT.whiteBase;
    ctx.fillRect(-hw, -h, width, faceH);

    const skinImg = avatarConfig.customSkinImg
      ? getCachedImage(avatarConfig.customSkinImg)
      : undefined;
    if (skinImg && skinImg.complete && skinImg.naturalWidth > 0) {
      const iw = skinImg.naturalWidth;
      const ih = skinImg.naturalHeight;
      const scale = Math.max(width / iw, faceH / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      ctx.drawImage(skinImg, -dw / 2, -h + (faceH - dh) / 2, dw, dh);
    }
    ctx.restore();

    // Inner white highlight rim
    ctx.strokeStyle = SKIN_CUBE_ACCENT.whiteInnerRim;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(-hw + 1, -h + 1, Math.max(2, width - 2), Math.max(2, faceH - 2), Math.max(4, radius - 1));
    ctx.stroke();

    // Outer cube frame
    ctx.strokeStyle = blackOutline ? '#090d16' : SKIN_CUBE_ACCENT.orangeOutline;
    ctx.lineWidth = blackOutline ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.roundRect(-hw, -h, width, faceH, radius);
    ctx.stroke();

    // 3. Soft Upper White Specular Gloss Sheen
    const skinGlossGrad = ctx.createLinearGradient(0, -h + 1.5, 0, -h + 1.5 + faceH * 0.36);
    skinGlossGrad.addColorStop(0, SKIN_CUBE_ACCENT.whiteGlossTop);
    skinGlossGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = skinGlossGrad;
    ctx.beginPath();
    ctx.roundRect(-hw + 2, -h + 1.5, Math.max(2, width - 4), faceH * 0.36, Math.max(3, radius - 2));
    ctx.fill();
  } else {
    const faceGrad = ctx.createLinearGradient(0, -h, 0, -h + faceH);
    faceGrad.addColorStop(0, palette.faceHighlight);
    faceGrad.addColorStop(0.28, palette.faceColor);
    faceGrad.addColorStop(1, palette.faceLowlight);
    ctx.fillStyle = faceGrad;
    ctx.beginPath();
    ctx.roundRect(-hw, -h, width, faceH, radius);
    ctx.fill();

    ctx.strokeStyle = blackOutline ? '#090d16' : palette.outlineColor;
    ctx.lineWidth = blackOutline ? 2.3 : 1.4;
    ctx.stroke();

    // 3. Soft Upper Specular Gloss Sheen
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.roundRect(-hw + 2, -h + 1.5, width - 4, faceH * 0.35, Math.max(3, radius - 2));
    ctx.fill();
  }

  // 4. Hat / Head Accessory
  const hat = avatarConfig.hat;
  if (avatarConfig.customHatImg) {
    const hatImg = getCachedImage(avatarConfig.customHatImg);
    if (hatImg && hatImg.complete && hatImg.naturalWidth > 0) {
      ctx.drawImage(hatImg, -hw - 2, -h - 15, width + 4, 18);
    }
  } else if (hat === 'crown') {
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, -h + 1);
    ctx.lineTo(11, -h + 1);
    ctx.lineTo(9.5, -h - 10);
    ctx.lineTo(4.5, -h - 4);
    ctx.lineTo(0, -h - 12);
    ctx.lineTo(-4.5, -h - 4);
    ctx.lineTo(-9.5, -h - 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -h - 10, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'cap') {
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.arc(0, -h + 1, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath();
    ctx.roundRect(1, -h - 2, 13, 3.2, 1.5);
    ctx.fill();
  } else if (hat === 'tophat') {
    ctx.fillStyle = '#1f2937';
    ctx.beginPath();
    ctx.roundRect(-13, -h - 2, 26, 3.5, 1.5);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-9, -h - 14, 18, 13, 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-9, -h - 5, 18, 3);
  } else if (hat === 'horns') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-11, -h + 2);
    ctx.quadraticCurveTo(-13, -h - 9, -15, -h - 8);
    ctx.quadraticCurveTo(-11, -h - 2, -6, -h + 1);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, -h + 2);
    ctx.quadraticCurveTo(13, -h - 9, 15, -h - 8);
    ctx.quadraticCurveTo(11, -h - 2, 6, -h + 1);
    ctx.fill();
  } else if (hat === 'halo') {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, -h - 6, 11, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (hat === 'headphones') {
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -h + 6, hw + 1, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    ctx.roundRect(-hw - 3, -h + 6, 4.5, 10, 2);
    ctx.roundRect(hw - 1.5, -h + 6, 4.5, 10, 2);
    ctx.fill();
  } else if (hat === 'ninja') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-hw, -h + 2, width, 4.5, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-hw, -h + 3);
    ctx.lineTo(-hw - 6, -h + 1);
    ctx.lineTo(-hw - 4, -h + 8);
    ctx.closePath();
    ctx.fill();
  } else if (hat === 'catears') {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-12, -h + 3);
    ctx.lineTo(-9, -h - 9);
    ctx.lineTo(-2, -h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -h + 3);
    ctx.lineTo(9, -h - 9);
    ctx.lineTo(2, -h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.moveTo(-10, -h + 2);
    ctx.lineTo(-8.5, -h - 5);
    ctx.lineTo(-4.5, -h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -h + 2);
    ctx.lineTo(8.5, -h - 5);
    ctx.lineTo(4.5, -h + 1);
    ctx.closePath();
    ctx.fill();
  } else if (hat === 'bunny') {
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-6, -h - 7, 3.8, 8.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(6, -h - 7, 3.8, 8.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(-6, -h - 7, 1.8, 5.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(6, -h - 7, 1.8, 5.5, 0.15, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'wizard') {
    ctx.fillStyle = '#4338ca';
    ctx.beginPath();
    ctx.ellipse(0, -h, 14, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.moveTo(-9, -h);
    ctx.quadraticCurveTo(-2, -h - 11, 5, -h - 16);
    ctx.quadraticCurveTo(3, -h - 8, 9, -h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-7, -h - 3.5, 14, 2.5);
  } else if (hat === 'party') {
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(-7, -h + 1);
    ctx.lineTo(0, -h - 14);
    ctx.lineTo(7, -h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -h - 14, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'viking') {
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(-8, -h - 3);
    ctx.quadraticCurveTo(-15, -h - 7, -14, -h - 14);
    ctx.quadraticCurveTo(-10, -h - 9, -6, -h - 6);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -h - 3);
    ctx.quadraticCurveTo(15, -h - 7, 14, -h - 14);
    ctx.quadraticCurveTo(10, -h - 9, 6, -h - 6);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, -h + 1, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-10, -h - 1, 20, 3);
  } else if (hat === 'astronaut') {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(0, -h - 10);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, -h - 11.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(-6, -h - 2, 12, 3.5, 1.5);
    ctx.fill();
  } else if (hat === 'sprout') {
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -h + 1);
    ctx.lineTo(0, -h - 8);
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(-5, -h - 8, 5, 2.8, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(5, -h - 9, 5, 2.8, 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'bow') {
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.moveTo(-2, -h - 2);
    ctx.lineTo(-10, -h - 7);
    ctx.lineTo(-10, -h + 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2, -h - 2);
    ctx.lineTo(10, -h - 7);
    ctx.lineTo(10, -h + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(0, -h - 2.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'pumpkin') {
    ctx.fillStyle = '#15803d';
    ctx.fillRect(-2, -h - 13, 4, 4);
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, -h - 6, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#431407';
    ctx.fillRect(-5, -h - 8, 3, 3);
    ctx.fillRect(2, -h - 8, 3, 3);
    ctx.fillRect(-3, -h - 4, 6, 2);
  } else if (hat === 'bat') {
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.moveTo(-16, -h - 4);
    ctx.lineTo(-6, -h - 8);
    ctx.lineTo(-6, -h);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -h - 4);
    ctx.lineTo(6, -h - 8);
    ctx.lineTo(6, -h);
    ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(0, -h - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f87171';
    ctx.fillRect(-3, -h - 7, 2, 2);
    ctx.fillRect(2, -h - 7, 2, 2);
  } else if (hat === 'ghost') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(0, -h - 7, 8, Math.PI, 0);
    ctx.lineTo(8, -h);
    ctx.lineTo(4, -h - 3);
    ctx.lineTo(0, -h);
    ctx.lineTo(-4, -h - 3);
    ctx.lineTo(-8, -h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, -h - 8, 2, 3);
    ctx.fillRect(2, -h - 8, 2, 3);
  } else if (hat === 'witch') {
    ctx.fillStyle = '#311042';
    ctx.beginPath();
    ctx.moveTo(-16, -h);
    ctx.lineTo(16, -h);
    ctx.lineTo(0, -h - 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(-7, -h - 5, 14, 3);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-2, -h - 6, 4, 5);
  } else if (hat === 'skull') {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, -h - 7, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, -h - 9, 3, 3);
    ctx.fillRect(1, -h - 9, 3, 3);
    ctx.fillRect(-3, -h - 4, 6, 2);
  } else if (hat === 'spider') {
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(0, -h - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#27272a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -h - 6);
    ctx.lineTo(-13, -h - 11);
    ctx.moveTo(-5, -h - 4);
    ctx.lineTo(-14, -h - 2);
    ctx.moveTo(5, -h - 6);
    ctx.lineTo(13, -h - 11);
    ctx.moveTo(5, -h - 4);
    ctx.lineTo(14, -h - 2);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-3, -h - 7, 1.5, 1.5);
    ctx.fillRect(1, -h - 7, 1.5, 1.5);
  } else if (hat === 'santa') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-10, -h);
    ctx.quadraticCurveTo(-2, -h - 14, 12, -h - 8);
    ctx.lineTo(14, -h - 4);
    ctx.lineTo(4, -h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(-12, -h - 2, 22, 4.5, 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14, -h - 4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'elf') {
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(-10, -h);
    ctx.quadraticCurveTo(0, -h - 15, 13, -h - 9);
    ctx.lineTo(4, -h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-10, -h - 2, 18, 3);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(13, -h - 9, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'antlers') {
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -h + 1);
    ctx.lineTo(-9, -h - 9);
    ctx.lineTo(-12, -h - 12);
    ctx.moveTo(-8, -h - 6);
    ctx.lineTo(-13, -h - 7);
    ctx.moveTo(6, -h + 1);
    ctx.lineTo(9, -h - 9);
    ctx.lineTo(12, -h - 12);
    ctx.moveTo(8, -h - 6);
    ctx.lineTo(13, -h - 7);
    ctx.stroke();
  } else if (hat === 'earmuffs') {
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -h + 5, hw + 1, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.ellipse(-hw - 1, -h + 9, 3.8, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(hw + 1, -h + 9, 3.8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'winterbeanie') {
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(0, -h + 1, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.roundRect(-11, -h - 2, 22, 4, 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -h - 10, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'tophatsnowman') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-13, -h - 2, 26, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-8, -h - 13, 16, 11, 1.5);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-8, -h - 5, 16, 2.5);
  } else if (hat === 'turkeyhat') {
    const featherColors = ['#dc2626', '#f97316', '#facc15', '#b45309', '#991b1b'];
    featherColors.forEach((fc, i) => {
      const ang = -Math.PI * 0.8 + (i / 4) * Math.PI * 0.6;
      ctx.save();
      ctx.translate(0, -h + 1);
      ctx.rotate(ang);
      ctx.fillStyle = fc;
      ctx.beginPath();
      ctx.ellipse(0, -9, 3, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, -h, 8.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(0, -h - 3);
    ctx.lineTo(5, -h - 1);
    ctx.lineTo(0, -h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-1, -h + 1, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'pilgrimhat') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-13, -h - 2, 26, 3.5, 1.5);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-8.5, -h - 14, 17, 12, 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-8.5, -h - 5.5, 17, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-3, -h - 6.5, 6, 5);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-1.5, -h - 5, 3, 2);
  } else if (hat === 'feathers') {
    const fCols = ['#b45309', '#dc2626', '#f59e0b', '#fbbf24'];
    fCols.forEach((fc, idx) => {
      const rot = -0.55 + idx * 0.36;
      ctx.save();
      ctx.translate(0, -h);
      ctx.rotate(rot);
      ctx.fillStyle = fc;
      ctx.beginPath();
      ctx.ellipse(0, -10, 3.2, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-9, -h - 2, 18, 3.5, 1.5);
    ctx.fill();
  } else if (hat === 'acornhat') {
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.arc(0, -h + 1, 10, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.roundRect(-11, -h - 2, 22, 4, 2);
    ctx.fill();
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -h - 8);
    ctx.lineTo(2, -h - 14);
    ctx.stroke();
  } else if (hat === 'frostcrown') {
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-11, -h + 1);
    ctx.lineTo(11, -h + 1);
    ctx.lineTo(9, -h - 11);
    ctx.lineTo(4, -h - 5);
    ctx.lineTo(0, -h - 13);
    ctx.lineTo(-4, -h - 5);
    ctx.lineTo(-9, -h - 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -h - 9, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'neonvisor') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-hw + 1, -h + 5, width - 2, 7.5, 3);
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.roundRect(-hw + 3, -h + 6.8, width - 6, 3.8, 1.8);
    ctx.fill();
  } else if (hat === 'pirate') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-14, -h + 1);
    ctx.lineTo(14, -h + 1);
    ctx.quadraticCurveTo(10, -h - 13, 0, -h - 11);
    ctx.quadraticCurveTo(-10, -h - 13, -14, -h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -h - 4.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'samurai') {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.arc(0, -h + 2, 12, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-7, -h - 6);
    ctx.lineTo(0, -h - 13);
    ctx.lineTo(7, -h - 6);
    ctx.stroke();
  } else if (hat === 'diamondhelm') {
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-hw - 1, -h - 2, width + 2, 10, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(-3, -h - 6, 6, 5);
  } else if (hat === 'obsidianhorn') {
    ctx.fillStyle = '#312e81';
    ctx.beginPath();
    ctx.moveTo(-10, -h + 1);
    ctx.quadraticCurveTo(-16, -h - 11, -12, -h - 14);
    ctx.quadraticCurveTo(-7, -h - 6, -4, -h + 1);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -h + 1);
    ctx.quadraticCurveTo(16, -h - 11, 12, -h - 14);
    ctx.quadraticCurveTo(7, -h - 6, 4, -h + 1);
    ctx.fill();
  } else if (hat === 'phoenixplume') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(-3, -h + 1);
    ctx.quadraticCurveTo(-7, -h - 14, 2, -h - 16);
    ctx.quadraticCurveTo(6, -h - 7, 3, -h + 1);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, -h - 8, 2.5, 5, 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'starlight') {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -h - 7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, -h - 7);
    ctx.lineTo(9, -h - 7);
    ctx.moveTo(0, -h - 15);
    ctx.lineTo(0, -h + 1);
    ctx.stroke();
  } else if (hat === 'holocap') {
    ctx.fillStyle = 'rgba(168, 85, 247, 0.78)';
    ctx.strokeStyle = '#e9d5ff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, -h + 1, 10.5, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.beginPath();
    ctx.roundRect(1, -h - 2, 13, 3.2, 1.5);
    ctx.fill();
  } else if (hat === 'dragonhelm') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(-hw - 1, -h - 2, width + 2, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-8, -h - 2);
    ctx.lineTo(-13, -h - 13);
    ctx.lineTo(-3, -h - 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -h - 2);
    ctx.lineTo(13, -h - 13);
    ctx.lineTo(3, -h - 4);
    ctx.closePath();
    ctx.fill();
  } else if (hat === 'celestialcrown') {
    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, -h - 9, 13, 3.5, -0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.moveTo(-10, -h + 1);
    ctx.lineTo(10, -h + 1);
    ctx.lineTo(8, -h - 9);
    ctx.lineTo(0, -h - 13);
    ctx.lineTo(-8, -h - 9);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -h - 11, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'voidhood') {
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, -h + 2, 12.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(0, -h - 8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'steampunk') {
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.roundRect(-13, -h - 2, 26, 3.5, 1.5);
    ctx.fill();
    ctx.fillStyle = '#78350f';
    ctx.beginPath();
    ctx.roundRect(-9, -h - 14, 18, 13, 2);
    ctx.fill();
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-4, -h - 6, 3, 0, Math.PI * 2);
    ctx.arc(4, -h - 6, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hat === 'royalberet') {
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.ellipse(0, -h - 4, 13, 5.5, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(-5, -h - 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'cyberhelm') {
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, -h + 1, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.roundRect(-9, -h - 5, 18, 3.5, 1.5);
    ctx.fill();
  } else if (hat === 'flowerwreath') {
    ctx.strokeStyle = '#16a34a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-11, -h - 1);
    ctx.quadraticCurveTo(0, -h - 5, 11, -h - 1);
    ctx.stroke();
    const blooms = [
      { bx: -7, by: -h - 2.5, c: '#f472b6' },
      { bx: 0, by: -h - 4, c: '#fb7185' },
      { bx: 7, by: -h - 2.5, c: '#c084fc' },
    ];
    for (const b of blooms) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.bx, b.by, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(b.bx, b.by, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (hat === 'stormhelm') {
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.arc(0, -h + 1, 11.5, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-10, -h - 3);
    ctx.lineTo(-16, -h - 12);
    ctx.lineTo(-7, -h - 7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -h - 3);
    ctx.lineTo(16, -h - 12);
    ctx.lineTo(7, -h - 7);
    ctx.closePath();
    ctx.fill();
  } else if (hat === 'chefhat') {
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-5, -h - 11, 4.5, 0, Math.PI * 2);
    ctx.arc(0, -h - 13, 5, 0, Math.PI * 2);
    ctx.arc(5, -h - 11, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-8, -h - 10, 16, 10);
    ctx.strokeRect(-8, -h - 10, 16, 10);
  } else if (hat === 'jester') {
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.moveTo(-7, -h + 1);
    ctx.lineTo(-14, -h - 11);
    ctx.lineTo(-2, -h - 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath();
    ctx.moveTo(7, -h + 1);
    ctx.lineTo(14, -h - 11);
    ctx.lineTo(2, -h - 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-3, -h + 1);
    ctx.lineTo(0, -h - 13);
    ctx.lineTo(3, -h + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(-14, -h - 11, 1.8, 0, Math.PI * 2);
    ctx.arc(14, -h - 11, 1.8, 0, Math.PI * 2);
    ctx.arc(0, -h - 13, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'angelwings') {
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, -h - 1);
    ctx.quadraticCurveTo(-16, -h - 6, -15, -h - 13);
    ctx.quadraticCurveTo(-8, -h - 10, -4, -h - 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -h - 1);
    ctx.quadraticCurveTo(16, -h - 6, 15, -h - 13);
    ctx.quadraticCurveTo(8, -h - 10, 4, -h - 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -h - 9, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (hat === 'cubiomas2026') {
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -h + 1, 11.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.moveTo(-6, -h + 0.5);
    ctx.lineTo(0, -h - 10);
    ctx.lineTo(6, -h + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#bae6fd';
    ctx.beginPath();
    ctx.roundRect(-13, -h - 2, 26, 4.5, 2.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, -h - 11.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Eyes & Cute Mouth Expression (centered slightly forward)
  const eye = avatarConfig.eyeStyle || 'normal';
  // The face is drawn in "30px body" units and then scaled with the body, so a grown player gets a
  // big face and a shrunken one a tiny face. Hats are drawn above, in fixed pixels, and stay normal.
  const BASE_BODY_PX = 30;
  const faceScale = Math.max(0.35, Math.min(4, Math.min(width, height) / BASE_BODY_PX));
  const baseFaceH = BASE_BODY_PX * 0.87;
  const fcx = BASE_BODY_PX * 0.05; // subtle forward gaze shift
  const fcy = -BASE_BODY_PX + baseFaceH * 0.56;
  const eyeSep = BASE_BODY_PX * 0.24;
  ctx.save();
  ctx.translate(width * 0.05, -h + faceH * 0.56);
  ctx.scale(faceScale, faceScale);
  ctx.translate(-fcx, -fcy);
  const lx = fcx - eyeSep;
  const rx = fcx + eyeSep;
  const ink = hasSkin ? '#162436' : palette.inkColor;
  const shine = hasSkin ? '#ffffff' : palette.catchlightColor;
  if (hasSkin) {
    ctx.shadowColor = 'rgba(255, 255, 255, 0.92)';
    ctx.shadowBlur = 2;
  }

  const drawDomeEye = (ex: number, ey: number, rX: number, rY: number) => {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(ex - rX, ey + rY * 0.65);
    ctx.bezierCurveTo(ex - rX, ey - rY * 1.15, ex + rX, ey - rY * 1.15, ex + rX, ey + rY * 0.65);
    ctx.quadraticCurveTo(ex, ey + rY * 0.32, ex - rX, ey + rY * 0.65);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.arc(ex - rX * 0.34, ey - rY * 0.22, Math.max(1.1, rX * 0.38), 0, Math.PI * 2);
    ctx.fill();
  };

  const drawUSmile = (cx: number, sy: number, sw: number, depth: number) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.6, BASE_BODY_PX * 0.068);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - sw, sy);
    ctx.bezierCurveTo(cx - sw * 0.7, sy + depth, cx + sw * 0.7, sy + depth, cx + sw, sy);
    ctx.stroke();
  };

  if (eye === 'normal') {
    drawDomeEye(lx, fcy - 1, 3.4, 4.2);
    drawDomeEye(rx, fcy - 1, 3.4, 4.2);
    drawUSmile(fcx, fcy + 0.8, 2.8, 3.6);
  } else if (eye === 'happy') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx - 3, fcy);
    ctx.quadraticCurveTo(lx, fcy - 4.5, lx + 3, fcy);
    ctx.moveTo(rx - 3, fcy);
    ctx.quadraticCurveTo(rx, fcy - 4.5, rx + 3, fcy);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(fcx - 3.6, fcy + 1);
    ctx.bezierCurveTo(fcx - 3.2, fcy + 5.6, fcx + 3.2, fcy + 5.6, fcx + 3.6, fcy + 1);
    ctx.closePath();
    ctx.fill();
  } else if (eye === 'wink') {
    drawDomeEye(lx, fcy - 1, 3.4, 4.2);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx - 3, fcy - 0.5);
    ctx.quadraticCurveTo(rx, fcy - 4, rx + 3, fcy - 0.5);
    ctx.stroke();
    drawUSmile(fcx, fcy + 1, 2.8, 3.5);
  } else if (eye === 'kawaii') {
    ctx.fillStyle = 'rgba(251, 113, 133, 0.6)';
    ctx.beginPath();
    ctx.ellipse(lx - 1.5, fcy + 3.4, 2.5, 1.3, 0, 0, Math.PI * 2);
    ctx.ellipse(rx + 1.5, fcy + 3.4, 2.5, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(lx, fcy - 1, 3.2, 3.7, 0, 0, Math.PI * 2);
    ctx.ellipse(rx, fcy - 1, 3.2, 3.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.arc(lx - 1, fcy - 2.2, 1.3, 0, Math.PI * 2);
    ctx.arc(rx - 1, fcy - 2.2, 1.3, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 1.5, 2.2, 2.6);
  } else if (eye === 'starry') {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.6, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 1.8, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 1.4, 2.8, 3.4);
  } else if (eye === 'love') {
    const drawHeart = (hx: number, hy: number) => {
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(hx, hy + 2.8);
      ctx.bezierCurveTo(hx - 4.2, hy, hx - 4, hy - 3.6, hx, hy - 1.2);
      ctx.bezierCurveTo(hx + 4, hy - 3.6, hx + 4.2, hy, hx, hy + 2.8);
      ctx.fill();
    };
    drawHeart(lx, fcy - 0.5);
    drawHeart(rx, fcy - 0.5);
    drawUSmile(fcx, fcy + 1.5, 2.6, 3.2);
  } else if (eye === 'cat') {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1.2, 2.9, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1.2, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.arc(lx - 0.9, fcy - 2.1, 1, 0, Math.PI * 2);
    ctx.arc(rx - 0.9, fcy - 2.1, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fcx - 3.8, fcy + 1.5);
    ctx.quadraticCurveTo(fcx - 1.9, fcy + 4, fcx, fcy + 1.8);
    ctx.quadraticCurveTo(fcx + 1.9, fcy + 4, fcx + 3.8, fcy + 1.5);
    ctx.stroke();
  } else if (eye === 'surprised') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, fcy - 1.5, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1.5, 1.5, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1.5, 1.5, 0, Math.PI * 2);
    ctx.ellipse(fcx, fcy + 4.2, 1.9, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (eye === 'sleepy') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx - 3, fcy - 0.5);
    ctx.quadraticCurveTo(lx, fcy + 2.2, lx + 3, fcy - 0.5);
    ctx.moveTo(rx - 3, fcy - 0.5);
    ctx.quadraticCurveTo(rx, fcy + 2.2, rx + 3, fcy - 0.5);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(fcx, fcy + 3.5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (eye === 'dizzy') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, fcy - 1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 1.2, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fcx - 3.5, fcy + 3.2);
    ctx.quadraticCurveTo(fcx - 1.5, fcy + 1.5, fcx, fcy + 3.2);
    ctx.quadraticCurveTo(fcx + 1.5, fcy + 4.8, fcx + 3.5, fcy + 3.2);
    ctx.stroke();
  } else if (eye === 'angry') {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx - 3, fcy - 4);
    ctx.lineTo(lx + 2.5, fcy - 1.8);
    ctx.moveTo(rx + 3, fcy - 4);
    ctx.lineTo(rx - 2.5, fcy - 1.8);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(lx, fcy + 0.5, 2.2, 0, Math.PI * 2);
    ctx.arc(rx, fcy + 0.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(fcx - 2.8, fcy + 4.2);
    ctx.quadraticCurveTo(fcx, fcy + 2, fcx + 2.8, fcy + 4.2);
    ctx.stroke();
  } else if (eye === 'shades') {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(lx - 4.5, fcy - 4, 9.5, 6, 2);
    ctx.roundRect(rx - 5, fcy - 4, 9.5, 6, 2);
    ctx.fillRect(fcx - 2.5, fcy - 2.5, 5, 1.8);
    ctx.fill();
    drawUSmile(fcx, fcy + 2.4, 2.5, 2.2);
  } else if (eye === 'gamer') {
    ctx.fillStyle = '#082f49';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(fcx - 11, fcy - 4, 22, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.roundRect(fcx - 8, fcy - 1.5, 16, 2.2, 1);
    ctx.fill();
  } else if (eye === 'cyclops') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(fcx, fcy - 1, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(fcx, fcy - 1, 2.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(fcx - 1.1, fcy - 2.1, 1.1, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 4.2, 2.6, 2.5);
  } else if (eye === 'monocle') {
    drawDomeEye(lx, fcy - 1, 3.2, 4);
    ctx.fillStyle = 'rgba(254, 249, 195, 0.35)';
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(rx, fcy - 0.8, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(rx, fcy - 0.8, 2, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 2.2, 2.6, 2.5);
  } else if (eye === 'robot') {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(fcx - 11, fcy - 4, 22, 7.2, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.roundRect(lx - 2.5, fcy - 2, 5, 3, 1.2);
    ctx.roundRect(rx - 2.5, fcy - 2, 5, 3, 1.2);
    ctx.fill();
  } else if (eye === 'cyberlens') {
    drawDomeEye(lx, fcy - 1, 3.2, 4);
    ctx.fillStyle = '#082f49';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(rx, fcy - 0.8, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(rx, fcy - 0.8, 1.8, 0, Math.PI * 2);
    ctx.stroke();
    drawUSmile(fcx, fcy + 2.2, 2.8, 2.5);
  } else if (eye === 'hypno') {
    for (const ex of [lx, rx]) {
      ctx.fillStyle = '#faf5ff';
      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(ex, fcy - 1, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(ex, fcy - 1, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawUSmile(fcx, fcy + 2.6, 2.6, 2.4);
  } else if (eye === 'flameeyes') {
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.6, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(lx, fcy - 0.5, 1.8, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 0.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 2.6, 2.6, 2.4);
  } else if (eye === 'iceeyes') {
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.4, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 1.4, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 1.4, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 2, 2.6, 2.8);
  } else if (eye === 'laser') {
    ctx.fillStyle = '#18181b';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(fcx - 11, fcy - 4, 22, 7, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(fcx - 8.5, fcy - 1.6, 17, 2.4, 1);
    ctx.fill();
  } else if (eye === 'pixel') {
    ctx.fillStyle = ink;
    ctx.fillRect(lx - 3, fcy - 4, 6, 6);
    ctx.fillRect(rx - 3, fcy - 4, 6, 6);
    ctx.fillStyle = '#4ade80';
    ctx.fillRect(lx - 1.8, fcy - 2.8, 2.2, 2.2);
    ctx.fillRect(rx - 1.8, fcy - 2.8, 2.2, 2.2);
    ctx.fillStyle = ink;
    ctx.fillRect(fcx - 3.5, fcy + 3, 7, 2);
  } else if (eye === 'galaxy') {
    ctx.fillStyle = '#312e81';
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.6, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(lx - 1, fcy - 1.8, 1.1, 0, Math.PI * 2);
    ctx.arc(rx - 1, fcy - 1.8, 1.1, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 2.2, 2.8, 3);
  } else if (eye === 'goldeneyes') {
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.5, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 1.5, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 1.5, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 2.2, 2.8, 3);
  } else if (eye === 'mask') {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(fcx - 11.5, fcy - 4.2, 23, 6.8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.ellipse(lx, fcy - 0.8, 2.4, 1.5, 0, 0, Math.PI * 2);
    ctx.ellipse(rx, fcy - 0.8, 2.4, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 3.2, 2.4, 2.2);
  } else if (eye === 'sleepyblush') {
    ctx.fillStyle = 'rgba(253, 164, 175, 0.72)';
    ctx.beginPath();
    ctx.ellipse(lx - 1.5, fcy + 3, 2.6, 1.4, 0, 0, Math.PI * 2);
    ctx.ellipse(rx + 1.5, fcy + 3, 2.6, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(lx - 3, fcy - 0.5);
    ctx.quadraticCurveTo(lx, fcy + 2, lx + 3, fcy - 0.5);
    ctx.moveTo(rx - 3, fcy - 0.5);
    ctx.quadraticCurveTo(rx, fcy + 2, rx + 3, fcy - 0.5);
    ctx.stroke();
    drawUSmile(fcx, fcy + 2.2, 2, 2);
  } else if (eye === 'emeraldgaze') {
    ctx.fillStyle = '#065f46';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.5, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 1.6, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 1.6, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 2.2, 2.8, 3);
  } else if (eye === 'lightningeyes') {
    ctx.fillStyle = '#082f49';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 3.5, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(lx, fcy - 1, 1.6, 0, Math.PI * 2);
    ctx.arc(rx, fcy - 1, 1.6, 0, Math.PI * 2);
    ctx.fill();
    drawUSmile(fcx, fcy + 2.4, 2.6, 2.2);
  }

  ctx.restore(); // end face scale
  ctx.restore(); // end body transform

  // Floating name tag
  if (nameTag) {
    ctx.save();
    ctx.font = 'bold 10px sans-serif';
    const hasBt = isBtUser(nameTag, avatarConfig.name);
    const textWidth = ctx.measureText(nameTag).width;
    const btBadgeW = hasBt ? 20 : 0;
    const btGap = hasBt ? 4 : 0;
    const totalInnerW = textWidth + btGap + btBadgeW;
    const tagPad = 6;
    const boxX = x + width / 2 - totalInnerW / 2 - tagPad;
    const boxW = totalInnerW + tagPad * 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.beginPath();
    ctx.roundRect(boxX, y - 26, boxW, 16, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textX = boxX + tagPad;
    ctx.fillText(nameTag, textX, y - 18);

    if (hasBt) {
      const badgeX = textX + textWidth + btGap;
      const badgeY = y - 24;
      ctx.fillStyle = 'rgba(139, 92, 246, 0.38)';
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, btBadgeW, 12, 4);
      ctx.fill();
      ctx.strokeStyle = 'rgba(196, 181, 253, 0.75)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#ede9fe';
      ctx.font = '900 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BT', badgeX + btBadgeW / 2, y - 18);
    }

    if (isFinished) {
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Arrived', x + width / 2, y - 35);
    }
    ctx.restore();
  }
}

function formattedTime(ms: number) {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  const cs = Math.floor((ms % 1000) / 10);
  return `${m > 0 ? `${m}:` : ''}${s < 10 && m > 0 ? '0' : ''}${s}.${cs < 10 ? '0' : ''}${cs}s`;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  map,
  avatar,
  onVictory,
  onExit,
  onPlayAnother,
  onOpenChat,
  isVerificationMode = false,
  isEditorPlaytest = false,
  onLiveMapSync,
  party,
  onLeaveParty,
  onSelectPartyMap,
  controlScheme = 'all',
  splitBadge,
  splitPeerRef,
  splitPeerMeta,
  onSplitLocalPos,
  compactSplitHud = false,
  disableEscapeExit = false,
  disableKShortcut = false,
  onFirstCheckpoint,
  endlessConfig = null,
  aiLabConfig = null,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timerDisplayRef = useRef<HTMLSpanElement | null>(null);
  const localResetRef = useRef<(() => void) | null>(null);
  const endlessFinishRef = useRef<(() => void) | null>(null);
  const aiLabConfigRef = useRef<GameCanvasAiLabConfig | null>(aiLabConfig);
  aiLabConfigRef.current = aiLabConfig;

  const myId = getPartyPlayerId();
  const isHost = party ? party.hostId === myId : false;

  // Stable refs for callbacks and current values so game loop does not restart on parent re-renders
  const endlessConfigRef = useRef(endlessConfig);
  endlessConfigRef.current = endlessConfig;
  const [endlessHudState, setEndlessHudState] = useState<{
    mapsCleared: number;
    currentMapNumber: number;
    currentMapTitle: string;
    totalMapsLoaded: number;
  }>(() => ({
    mapsCleared: 0,
    currentMapNumber: 1,
    currentMapTitle: endlessConfig?.session.chunks[0]?.sourceTitle || map.title || 'Project Stitch',
    totalMapsLoaded: endlessConfig?.session.chunks.length || 1,
  }));
  const onVictoryRef = useRef(onVictory);
  onVictoryRef.current = onVictory;
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const onPlayAnotherRef = useRef(onPlayAnother);
  onPlayAnotherRef.current = onPlayAnother;
  const onFirstCheckpointRef = useRef(onFirstCheckpoint);
  onFirstCheckpointRef.current = onFirstCheckpoint;
  const onSelectPartyMapRef = useRef(onSelectPartyMap);
  onSelectPartyMapRef.current = onSelectPartyMap;
  const onLiveMapSyncRef = useRef(onLiveMapSync);
  onLiveMapSyncRef.current = onLiveMapSync;
  const onSplitLocalPosRef = useRef(onSplitLocalPos);
  onSplitLocalPosRef.current = onSplitLocalPos;
  const splitPeerRefHolder = useRef(splitPeerRef);
  splitPeerRefHolder.current = splitPeerRef;
  const splitPeerMetaRef = useRef(splitPeerMeta);
  splitPeerMetaRef.current = splitPeerMeta;
  const controlSchemeRef = useRef<'all' | 'wasd' | 'arrows'>(controlScheme);
  controlSchemeRef.current = controlScheme;
  const partyRef = useRef(party);
  partyRef.current = party;
  // Room multiplayer (both Wi-Fi and Online playing rooms): players are solid and share world state.
  const localMpRef = useRef(false);
  localMpRef.current = Boolean(party && party.status === 'playing');
  const peerScaleRef = useRef<Record<string, number>>({});
  const peerVisRef = useRef<Record<string, { size: number; v: number; target: number }>>({});
  const mpInboxRef = useRef<Array<{ from: string; ev: WorldEvent }>>([]);
  const isHostRef = useRef(isHost);
  isHostRef.current = isHost;
  const avatarRef = useRef(avatar);
  avatarRef.current = avatar;
  const mapRef = useRef(map);
  mapRef.current = map;
  const liveMapRef = useRef<GameMap>(map);
  const [liveHudMap, setLiveHudMap] = useState<GameMap>(map);
  useEffect(() => {
    liveMapRef.current = map;
    setLiveHudMap(map);
  }, [map.id, party?.roundId]);
  const consoleMode = useConsoleMode();
  const foldable = useFoldableState();
  const isFoldedLayout = foldable.isFolded && !consoleMode && !compactSplitHud;
  const [showConsolePauseMenu, setShowConsolePauseMenu] = useState(false);
  const [pauseMenuTab, setPauseMenuTab] = useState<'main' | 'settings'>('main');
  const [pauseSettingsSection, setPauseSettingsSection] = useState<
    'general' | 'controls' | 'display'
  >('general');
  const fpsCapSetting = useFpsCap();
  const gameplayScaleSetting = useGameplayScale();
  const { mode: lowRamModeSetting, active: lowRamActiveSetting } = useLowRamMode();
  const detectedLowRamHardware = isDeviceLowRamHardware();
  const liquidGlassSetting = useLiquidGlass();
  const controlBindings = useControlBindings();
  const gameplayPrefs = useGameplayPreferences();
  const controlBindingsRef = useRef<ControlBindings>(controlBindings);
  controlBindingsRef.current = controlBindings;
  const gameplayPrefsRef = useRef<GameplayPreferences>(gameplayPrefs);
  gameplayPrefsRef.current = gameplayPrefs;
  const showConsolePauseMenuRef = useRef(false);
  showConsolePauseMenuRef.current = showConsolePauseMenu;
  const { arModeEnabled, arPlayerCount } = useExperimentalSettings();
  const arModeEnabledRef = useRef(arModeEnabled);
  arModeEnabledRef.current = arModeEnabled;
  const arPlayerCountRef = useRef(arPlayerCount);
  arPlayerCountRef.current = arPlayerCount;
  const [idleAutoPaused, setIdleAutoPaused] = useState(false);
  const arInputRef = useRef<ArHandInputState>(createEmptyArHandInput());
  const arP2InputRef = useRef<ArHandInputState>(createEmptyArHandInput());
  const arP3InputRef = useRef<ArHandInputState>(createEmptyArHandInput());
  const arP4InputRef = useRef<ArHandInputState>(createEmptyArHandInput());
  const arP5InputRef = useRef<ArHandInputState>(createEmptyArHandInput());
  const arP6InputRef = useRef<ArHandInputState>(createEmptyArHandInput());
  const arAllInputRefs = useRef([
    arInputRef,
    arP2InputRef,
    arP3InputRef,
    arP4InputRef,
    arP5InputRef,
    arP6InputRef,
  ]);
  const prevArJumpSeqRef = useRef(0);
  const arExtraPlayersRef = useRef<
    Array<{
      label: string;
      color: string;
      x: number;
      y: number;
      width: number;
      height: number;
      vx: number;
      vy: number;
      isGrounded: boolean;
      facing: 'left' | 'right';
      squashX: number;
      squashY: number;
      prevJumpSeq: number;
      initialized: boolean;
    }>
  >([
    { label: 'P2', color: '#f43f5e', x: 0, y: 0, width: 30, height: 30, vx: 0, vy: 0, isGrounded: false, facing: 'right', squashX: 1, squashY: 1, prevJumpSeq: 0, initialized: false },
    { label: 'P3', color: '#10b981', x: 0, y: 0, width: 30, height: 30, vx: 0, vy: 0, isGrounded: false, facing: 'right', squashX: 1, squashY: 1, prevJumpSeq: 0, initialized: false },
    { label: 'P4', color: '#f59e0b', x: 0, y: 0, width: 30, height: 30, vx: 0, vy: 0, isGrounded: false, facing: 'right', squashX: 1, squashY: 1, prevJumpSeq: 0, initialized: false },
    { label: 'P5', color: '#a855f7', x: 0, y: 0, width: 30, height: 30, vx: 0, vy: 0, isGrounded: false, facing: 'right', squashX: 1, squashY: 1, prevJumpSeq: 0, initialized: false },
    { label: 'P6', color: '#06b6d4', x: 0, y: 0, width: 30, height: 30, vx: 0, vy: 0, isGrounded: false, facing: 'right', squashX: 1, squashY: 1, prevJumpSeq: 0, initialized: false },
  ]);
  const arPlayerSlots = React.useMemo<ArPlayerSlotConfig[]>(() => {
    const p1Color = avatar.color || '#38bdf8';
    const baseColors = ['#f43f5e', '#10b981', '#f59e0b', '#a855f7', '#06b6d4'];
    const count = Math.max(1, Math.min(6, arPlayerCount));
    const slots: ArPlayerSlotConfig[] = [
      { label: 'P1', color: p1Color, inputRef: arInputRef },
    ];
    for (let i = 1; i < count; i += 1) {
      let c = baseColors[i - 1] || '#38bdf8';
      if (c.toLowerCase() === p1Color.toLowerCase()) {
        c = i === 1 ? '#ec4899' : '#38bdf8';
      }
      arExtraPlayersRef.current[i - 1].color = c;
      slots.push({
        label: `P${i + 1}`,
        color: c,
        inputRef: arAllInputRefs.current[i],
      });
    }
    return slots;
  }, [arPlayerCount, avatar.color]);
  const idleSecondsRef = useRef(0);
  const sleepZSpawnAccumRef = useRef(0);
  const sleepZParticlesRef = useRef<
    Array<{
      x: number;
      y: number;
      vy: number;
      size: number;
      life: number;
      maxLife: number;
      phase: number;
    }>
  >([]);

  const [equippedPets, setEquippedPets] = useState<{ instanceId: string; definition: PetDefinition }[]>(() =>
    getEquippedPetInstances().map((entry) => ({
      instanceId: entry.instance.instanceId,
      definition: entry.definition,
    }))
  );
  const equippedPetsRef = useRef(equippedPets);
  equippedPetsRef.current = equippedPets;

  const [petControlSlot, setPetControlSlot] = useState<null | 0 | 1>(null);
  const petControlSlotRef = useRef<null | 0 | 1>(null);
  petControlSlotRef.current = petControlSlot;

  useEffect(() => {
    const syncEquipped = () => {
      const next = getEquippedPetInstances().map((entry) => ({
        instanceId: entry.instance.instanceId,
        definition: entry.definition,
      }));
      setEquippedPets(next);
      setPetControlSlot((prev) => {
        if (prev === null) return null;
        if (prev >= next.length) return null;
        return prev;
      });
    };
    window.addEventListener('cag_wallet_update', syncEquipped);
    window.addEventListener('cag_profile_update', syncEquipped);
    window.addEventListener('cag_auth_changed', syncEquipped);
    window.addEventListener('storage', syncEquipped);
    return () => {
      window.removeEventListener('cag_wallet_update', syncEquipped);
      window.removeEventListener('cag_profile_update', syncEquipped);
      window.removeEventListener('cag_auth_changed', syncEquipped);
      window.removeEventListener('storage', syncEquipped);
    };
  }, []);

  useEffect(() => {
    const handleTogglePauseMenu = () => {
      sounds.playClick();
      setShowConsolePauseMenu((prev) => {
        const next = !prev;
        if (next) setPauseMenuTab('main');
        return next;
      });
    };
    window.addEventListener('cag_console_menu_toggle', handleTogglePauseMenu);
    return () => {
      window.removeEventListener('cag_console_menu_toggle', handleTogglePauseMenu);
    };
  }, []);

  useEffect(() => {
    if (showConsolePauseMenu) {
      const id = requestAnimationFrame(() => {
        focusFirstInActiveScope();
      });
      return () => cancelAnimationFrame(id);
    } else {
      idleSecondsRef.current = 0;
      sleepZSpawnAccumRef.current = 0;
      sleepZParticlesRef.current = [];
      setIdleAutoPaused(false);
    }
  }, [showConsolePauseMenu]);

  // Real-time multi-peer position refs for 60fps canvas access without React re-render jitter
  const peerPositionsRef = useRef<Record<string, PlayerPosition>>({});
  const peerRenderMapRef = useRef<
    Record<
      string,
      {
        x: number;
        y: number;
        faceRight: boolean;
        isDead: boolean;
        finished: boolean;
        isInvisible?: boolean;
      }
    >
  >({});

  useEffect(() => {
    if (!party) {
      peerPositionsRef.current = {};
      peerRenderMapRef.current = {};
      return;
    }
    const merged: Record<string, PlayerPosition> = {};
    for (const [pid, pos] of Object.entries(peerPositionsRef.current)) {
      if (pid !== myId && pos) merged[pid] = pos;
    }
    for (const [pid, pos] of Object.entries(getLivePeerPositions())) {
      if (pid !== myId && pos) {
        const cur = merged[pid];
        if (!cur || (pos.updatedAt || 0) >= (cur.updatedAt || 0)) {
          merged[pid] = pos;
        }
      }
    }
    if (party.players) {
      for (const p of Object.values(party.players)) {
        if (p.id !== myId && p.pos) {
          const cur = merged[p.id];
          if (!cur || (p.pos.updatedAt || 0) >= (cur.updatedAt || 0)) {
            merged[p.id] = p.pos;
            if (typeof p.pos.scale === 'number') peerScaleRef.current[p.id] = p.pos.scale;
          } else if (typeof cur.scale === 'number') {
            peerScaleRef.current[p.id] = cur.scale;
          }
        }
      }
    }
    peerPositionsRef.current = merged;

    const activeIds = new Set(Object.keys(party.players || {}));
    for (const existingId of Object.keys(peerRenderMapRef.current)) {
      if (!activeIds.has(existingId)) {
        delete peerRenderMapRef.current[existingId];
      }
    }
    for (const existingId of Object.keys(peerPositionsRef.current)) {
      if (!activeIds.has(existingId)) {
        delete peerPositionsRef.current[existingId];
      }
    }

    const unsubscribe = subscribePeerPositions(party.id, (pid, pos) => {
      if (pid !== myId) {
        peerPositionsRef.current[pid] = pos;
        // Some position packets (death/finish) carry no size; keep the last known one.
        if (typeof pos.scale === 'number') peerScaleRef.current[pid] = pos.scale;
      }
    });
    return unsubscribe;
  }, [party, myId]);

  // Shared-world events from other players are queued here and applied inside the game loop,
  // where all the world state lives.
  useEffect(() => {
    const unsub = subscribeWorldEvents((from, ev) => {
      if (from === myId) return;
      const q = mpInboxRef.current;
      q.push({ from, ev });
      if (q.length > 400) q.splice(0, q.length - 400);
    });
    return unsub;
  }, [myId]);

  const controllerInputsRef = useRef<Map<string, ControllerInputState>>(new Map());
  useEffect(() => {
    const unsub = subscribeControllerInputs((inputs) => {
      controllerInputsRef.current = inputs;
    });
    return unsub;
  }, []);

  const [roomVoice, setRoomVoice] = useState<RoomVoiceState>({
    enabled: false,
    muted: true,
    error: null,
    activePeerIds: [],
  });
  useEffect(() => {
    const unsub = subscribeRoomVoice((state) => {
      setRoomVoice(state);
    });
    return unsub;
  }, []);

  // Live Collaborative Editing & Verification Presence (when verifying/playtesting a shared map)
  const isCollabPlaytest = Boolean(
    !party &&
      (isVerificationMode || isEditorPlaytest) &&
      map.id &&
      (map.isSharedCollab ||
        (map.collaborators && map.collaborators.length > 1) ||
        (map.collaboratorIds && map.collaboratorIds.length > 1))
  );
  const isCollabPlaytestRef = useRef<boolean>(isCollabPlaytest);
  isCollabPlaytestRef.current = isCollabPlaytest;

  const collabCursorsRef = useRef<Record<string, CollabCursor>>({});
  const collabRenderMapRef = useRef<
    Record<
      string,
      {
        x: number;
        y: number;
        facing: 'left' | 'right';
        isDead: boolean;
      }
    >
  >({});
  const localCollabRevisionRef = useRef<number>(0);
  const liveCollabRuntimeRef = useRef<{
    applyOp?: (op: CollabOp) => void;
    applySession?: (session: MapCollabSession) => void;
  }>({});
  const [collabTransport, setCollabTransport] = useState<CollabTransportStatus>(() => ({
    mode: getCollabScope() === 'online' ? 'online-ws' : 'wifi-ws',
    p2pPeers: 0,
    connected: false,
  }));
  const [collabPeerCounts, setCollabPeerCounts] = useState<{ editing: number; verifying: number }>({
    editing: 0,
    verifying: 0,
  });

  useEffect(() => {
    if (!isCollabPlaytest || !map.id) {
      collabCursorsRef.current = {};
      collabRenderMapRef.current = {};
      localCollabRevisionRef.current = 0;
      setCollabPeerCounts({ editing: 0, verifying: 0 });
      return;
    }

    let unmounted = false;
    localCollabRevisionRef.current = 0;
    const myPeerId = getCollabPeerId();
    const myCreatorId = getMyCreatorId();

    joinCollabSession(
      {
        mapId: map.id,
        creatorId: myCreatorId,
        name: avatarRef.current.name || 'Creator',
        avatar: avatarRef.current,
        scope: getCollabScope(),
        initialMap: liveMapRef.current,
      },
      {
        onSession: (session) => {
          if (unmounted) return;
          if (session.revision > localCollabRevisionRef.current) {
            localCollabRevisionRef.current = session.revision;
            liveCollabRuntimeRef.current.applySession?.(session);
          }
        },
        onRemoteOp: (op, _fromPeerId, revision) => {
          if (unmounted) return;
          if (typeof revision === 'number' && revision > localCollabRevisionRef.current) {
            localCollabRevisionRef.current = revision;
          }
          liveCollabRuntimeRef.current.applyOp?.(op);
        },
        onCursors: (cursors) => {
          if (unmounted) return;
          const nextMap: Record<string, CollabCursor> = {};
          let editing = 0;
          let verifying = 0;
          for (const c of cursors) {
            const key = c.peerId || c.id;
            if (!key || key === myPeerId) continue;
            nextMap[key] = c;
            if (c.mode === 'verifying') verifying += 1;
            else editing += 1;
          }
          collabCursorsRef.current = nextMap;
          for (const existingId of Object.keys(collabRenderMapRef.current)) {
            if (!nextMap[existingId]) {
              delete collabRenderMapRef.current[existingId];
            }
          }
          setCollabPeerCounts((prev) =>
            prev.editing === editing && prev.verifying === verifying
              ? prev
              : { editing, verifying }
          );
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
      collabCursorsRef.current = {};
      collabRenderMapRef.current = {};
    };
  }, [isCollabPlaytest, map.id]);

  // Race countdown state
  const [countdown, setCountdown] = useState<number | null>(() => {
    return party && party.gameMode === 'race' ? 3 : null;
  });
  const countdownRef = useRef<number | null>(countdown);
  countdownRef.current = countdown;

  useEffect(() => {
    if (countdown === null) return;
    if (countdown > 0) {
      sounds.playJump();
      const t = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(t);
    } else if (countdown === 0) {
      sounds.playVictory();
      const t = setTimeout(() => setCountdown(null), 700);
      return () => clearTimeout(t);
    }
  }, [countdown]);

  // Co-op / Multi-player (4-8 players) arrival tracking & Free Play goal banner
  const [localFinished, setLocalFinished] = useState(false);
  const [freeFlagBanner, setFreeFlagBanner] = useState(false);

  const connectedPartyPlayers = party
    ? Object.values(party.players || {}).filter((p) => !p.disconnectedAt)
    : [];
  const partyFinishSnapshot = (() => {
    if (!party) {
      return { totalConnected: 0, finishedCount: 0, peerArrivedNames: [] as string[], allFinished: false };
    }
    const arrivedNames: string[] = [];
    let finishedCount = 0;
    for (const p of connectedPartyPlayers) {
      const pFinished = Boolean(
        party.results?.playerFinishes?.[p.id] ||
          p.pos?.finished ||
          peerPositionsRef.current[p.id]?.finished ||
          (p.id === myId && localFinished)
      );
      if (pFinished) {
        finishedCount += 1;
        if (p.id !== myId) {
          arrivedNames.push(p.name);
        }
      }
    }
    const allFinished =
      connectedPartyPlayers.length > 0 && finishedCount >= connectedPartyPlayers.length;
    return {
      totalConnected: connectedPartyPlayers.length,
      finishedCount,
      peerArrivedNames: arrivedNames,
      allFinished,
    };
  })();

  // Stats state for HUD
  const [deaths, setDeaths] = useState(0);
  const [coinsCollected, setCoinsCollected] = useState(0);
  const [totalCoins, setTotalCoins] = useState(0);
  const [starCoinsCollected, setStarCoinsCollected] = useState(0);
  const [totalStarCoins, setTotalStarCoins] = useState(0);
  const [heldKeysHud, setHeldKeysHud] = useState<Record<KeyColor, number>>({
    gold: 0,
    red: 0,
    blue: 0,
    green: 0,
    purple: 0,
    treasure: 0,
  });
  const [doorLockedNotice, setDoorLockedNotice] = useState<string | null>(null);
  const [invisHud, setInvisHud] = useState<{ remaining: number; total: number } | null>(null);
  const [expansionHud, setExpansionHud] = useState<{
    morphKind: 'chaser' | 'hopper' | 'flyer' | null;
    morphRemaining: number;
    morphTotal: number;
    morphInfinite: boolean;
    magnetRemaining: number;
    magnetTotal: number;
    slowmoRemaining: number;
    slowmoTotal: number;
    phaseRemaining: number;
    phaseTotal: number;
  } | null>(null);
  const [nearbyInteraction, setNearbyInteraction] = useState<{
    kind: 'door' | 'npc' | 'lever';
    elemId: string;
    label: string;
  } | null>(null);
  const nearbyInteractionRef = useRef<{
    kind: 'door' | 'npc' | 'lever';
    elemId: string;
    label: string;
  } | null>(null);
  nearbyInteractionRef.current = nearbyInteraction;

  interface NpcChatState {
    elem: LevelElement;
    npcName: string;
    messages: Array<{ role: 'npc' | 'user'; text: string }>;
    input: string;
    loading: boolean;
    listening: boolean;
    speakReplies: boolean;
  }
  const [activeNpcChat, setActiveNpcChat] = useState<NpcChatState | null>(null);
  const activeNpcChatRef = useRef<NpcChatState | null>(null);
  activeNpcChatRef.current = activeNpcChat;
  const triggerInteractionRef = useRef<(() => void) | null>(null);
  const [spiderStruggleHud, setSpiderStruggleHud] = useState<{
    presses: number;
    maxPresses: number;
    remainingSec: number;
  } | null>(null);
  const spiderStruggleHudRef = useRef<{
    presses: number;
    maxPresses: number;
    remainingSec: number;
  } | null>(null);
  spiderStruggleHudRef.current = spiderStruggleHud;
  const spiderEscapeHandlerRef = useRef<(() => boolean) | null>(null);
  const speechRecognitionRef = useRef<any>(null);
  const npcChatScrollRef = useRef<HTMLDivElement | null>(null);

  const speakNpcReply = useCallback((text: string, npcName?: string) => {
    speakAsHuman(text, npcName || activeNpcChatRef.current?.npcName || 'Alex');
  }, []);

  const closeNpcChat = useCallback(() => {
    try {
      speechRecognitionRef.current?.stop?.();
      speechRecognitionRef.current = null;
    } catch {
      // ignore
    }
    cancelHumanSpeech();
    setActiveNpcChat(null);
  }, []);

  const buildNpcMapSummary = useCallback((gameMap: GameMap, npcElem: LevelElement) => {
    const els = Array.isArray(gameMap.elements) ? gameMap.elements : [];
    const counts: Record<string, number> = {};
    const aheadSet = new Set<string>();
    const behindSet = new Set<string>();
    const otherNpcNames: string[] = [];
    const signTexts: string[] = [];
    const refX = npcElem.x + (npcElem.width || 36) / 2;
    const refY = npcElem.y + (npcElem.height || 44) / 2;

    let nearestGoal: LevelElement | null = null;
    let nearestGoalDist = Infinity;
    let nearestCp: LevelElement | null = null;
    let nearestCpDist = Infinity;
    let checkpointCount = 0;

    for (const el of els) {
      counts[el.type] = (counts[el.type] || 0) + 1;
      const cx = el.x + (el.width || 32) / 2;
      const cy = el.y + (el.height || 32) / 2;
      const dx = cx - refX;
      const dist = Math.hypot(dx, cy - refY);

      if (el.id !== npcElem.id) {
        if (dx > 24 && dx < 1400 && !['ground', 'grass', 'spawn'].includes(el.type)) {
          aheadSet.add(el.type);
        } else if (dx < -24 && dx > -1400 && !['ground', 'grass', 'spawn'].includes(el.type)) {
          behindSet.add(el.type);
        }
      }

      if (el.type === 'flag' || el.type === 'coinvault') {
        if (dist < nearestGoalDist) {
          nearestGoalDist = dist;
          nearestGoal = el;
        }
      } else if (el.type === 'checkpoint') {
        checkpointCount++;
        if (dist < nearestCpDist) {
          nearestCpDist = dist;
          nearestCp = el;
        }
      } else if (el.type === 'cubio_npc' && el.id !== npcElem.id) {
        const other = (el.npcName || '').trim();
        if (other && !otherNpcNames.includes(other)) {
          otherNpcNames.push(other);
        }
      } else if ((el.type === 'text' || el.type === 'signpost') && el.text) {
        const txt = String(el.text).trim();
        if (txt && signTexts.length < 6) {
          signTexts.push(txt);
        }
      }
    }

    const describeDir = (target: LevelElement | null): { dir?: string; blocks?: number } => {
      if (!target) return {};
      const dx = target.x + (target.width || 32) / 2 - refX;
      const dy = target.y + (target.height || 32) / 2 - refY;
      const blocks = Math.max(0, Math.round(Math.hypot(dx, dy) / 32));
      const horiz = Math.abs(dx) < 64 ? '' : dx > 0 ? 'to the right' : 'to the left';
      const vert = Math.abs(dy) < 96 ? '' : dy < 0 ? 'above you' : 'below you';
      const dir = [horiz, vert].filter(Boolean).join(' and ') || 'right nearby';
      return { dir, blocks };
    };

    const goalInfo = describeDir(nearestGoal);
    const cpInfo = describeDir(nearestCp);

    return {
      authorName: gameMap.authorName,
      description: gameMap.description,
      gameMode: gameMap.gameMode,
      totalElements: els.length,
      elementCounts: counts,
      aheadElements: Array.from(aheadSet).slice(0, 14),
      behindElements: Array.from(behindSet).slice(0, 14),
      goalDirection: goalInfo.dir,
      goalDistanceBlocks: goalInfo.blocks,
      checkpointCount,
      nearestCheckpointDirection: cpInfo.dir,
      otherNpcNames: otherNpcNames.slice(0, 8),
      signTexts,
      worldRecordSec:
        typeof gameMap.worldRecordTimeMs === 'number' && gameMap.worldRecordTimeMs > 0
          ? Number((gameMap.worldRecordTimeMs / 1000).toFixed(2))
          : undefined,
      worldRecordHolder: gameMap.worldRecordHolderName,
    };
  }, []);

  const submitNpcMessage = useCallback(
    async (rawText: string) => {
      const chat = activeNpcChatRef.current;
      const trimmed = rawText.trim();
      if (!chat || !trimmed || chat.loading) return;

      const updatedHistory = [...chat.messages, { role: 'user' as const, text: trimmed }];
      setActiveNpcChat((prev) =>
        prev ? { ...prev, messages: updatedHistory, input: '', loading: true } : null
      );

      const nearbyMechanics = Array.from(
        new Set(
          (liveMapRef.current.elements || [])
            .map((e) => e.type)
            .filter((t) =>
              [
                'car_train',
                'npc_car',
                'car_truck',
                'car_sportscar',
                'car_bus',
                'door',
                'spring',
                'gravityflip',
                'lockeddoor',
                'portal',
                'coinvault',
              ].includes(t)
            )
        )
      );

      try {
        const result = await askCubioNpcAi({
          npcName: chat.npcName,
          npcPrompt: chat.elem.npcPrompt,
          autoMode: chat.elem.npcAutoMode,
          playerName: avatarRef.current.name || 'friend',
          mapTitle: liveMapRef.current.title,
          mapTheme: liveMapRef.current.theme,
          mapDifficulty: liveMapRef.current.difficulty,
          coinsCollected,
          coinsTotal: totalCoins,
          deaths,
          elapsedSec: Math.max(0, Math.round(Number(timerDisplayRef.current?.textContent?.replace(/[^0-9.]/g, '') || 0))),
          nearbyMechanics,
          mapSummary: buildNpcMapSummary(liveMapRef.current, chat.elem),
          playerMessage: trimmed,
          history: updatedHistory.slice(-10),
        });
        const replyText = result.reply;
        setActiveNpcChat((prev) => {
          if (!prev || prev.elem.id !== chat.elem.id) return prev;
          if (prev.speakReplies) {
            speakNpcReply(replyText, chat.npcName);
          }
          return {
            ...prev,
            loading: false,
            messages: [...prev.messages, { role: 'npc', text: replyText }],
          };
        });
      } catch {
        const fallbackLine = `Good luck out there, ${avatarRef.current.name || 'friend'}! You've got this.`;
        setActiveNpcChat((prev) => {
          if (!prev) return null;
          if (prev.speakReplies) {
            speakNpcReply(fallbackLine, chat.npcName);
          }
          return {
            ...prev,
            loading: false,
            messages: [
              ...prev.messages,
              {
                role: 'npc',
                text: fallbackLine,
              },
            ],
          };
        });
      }
    },
    [buildNpcMapSummary, coinsCollected, totalCoins, deaths, speakNpcReply]
  );

  const toggleNpcVoiceListening = useCallback(() => {
    const current = activeNpcChatRef.current;
    if (!current) return;
    if (current.listening) {
      try {
        speechRecognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
      speechRecognitionRef.current = null;
      setActiveNpcChat((prev) => (prev ? { ...prev, listening: false } : null));
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: any;
      webkitSpeechRecognition?: any;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setActiveNpcChat((prev) =>
        prev
          ? {
              ...prev,
              messages: [
                ...prev.messages,
                {
                  role: 'npc',
                  text: 'Voice input is not supported in this browser. Type your message below.',
                },
              ],
            }
          : null
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event: any) => {
        const transcript = String(event?.results?.[0]?.[0]?.transcript || '').trim();
        setActiveNpcChat((prev) => (prev ? { ...prev, listening: false } : null));
        speechRecognitionRef.current = null;
        if (transcript) {
          void submitNpcMessage(transcript);
        }
      };
      rec.onerror = () => {
        speechRecognitionRef.current = null;
        setActiveNpcChat((prev) => (prev ? { ...prev, listening: false } : null));
      };
      rec.onend = () => {
        speechRecognitionRef.current = null;
        setActiveNpcChat((prev) => (prev ? { ...prev, listening: false } : null));
      };
      speechRecognitionRef.current = rec;
      setActiveNpcChat((prev) => (prev ? { ...prev, listening: true } : null));
      rec.start();
    } catch {
      speechRecognitionRef.current = null;
      setActiveNpcChat((prev) => (prev ? { ...prev, listening: false } : null));
    }
  }, [submitNpcMessage]);

  useEffect(() => {
    if (npcChatScrollRef.current) {
      npcChatScrollRef.current.scrollTop = npcChatScrollRef.current.scrollHeight;
    }
  }, [activeNpcChat?.messages.length, activeNpcChat?.loading]);

  useEffect(() => {
    return () => {
      try {
        speechRecognitionRef.current?.stop?.();
      } catch {
        // ignore
      }
      cancelHumanSpeech();
    };
  }, []);
  const [mapChatUnread, setMapChatUnread] = useState<number>(() =>
    compactSplitHud ? 0 : getChatUnreadSnapshot().totalUnread
  );
  const [mapChatToast, setMapChatToast] = useState<{
    title: string;
    body: string;
    roomId?: string;
  } | null>(null);
  const [lastChatAlertRoomId, setLastChatAlertRoomId] = useState<string | null>(null);
  const mapChatToastTimerRef = useRef<number | null>(null);
  const [isMuted, setIsMuted] = useState(sounds.getMuted());
  const [skinPartyWarningDismissed, setSkinPartyWarningDismissed] = useState(false);

  useEffect(() => {
    setSkinPartyWarningDismissed(false);
  }, [party?.id]);

  useEffect(() => {
    if (compactSplitHud) return;
    const showToast = (title: string, body: string, roomId?: string) => {
      setMapChatToast({ title, body, roomId });
      if (roomId) {
        setLastChatAlertRoomId(roomId);
      }
      if (mapChatToastTimerRef.current !== null) {
        window.clearTimeout(mapChatToastTimerRef.current);
      }
      mapChatToastTimerRef.current = window.setTimeout(() => {
        setMapChatToast(null);
        mapChatToastTimerRef.current = null;
      }, 6500);
    };

    const initial = getChatUnreadSnapshot();
    if (initial.totalUnread > 0) {
      const firstUnreadRoom = Object.entries(initial.byRoom).find(([, cnt]) => cnt > 0)?.[0];
      if (firstUnreadRoom) {
        setLastChatAlertRoomId(firstUnreadRoom);
      }
      showToast(
        'Unread Chat Messages',
        `You have ${initial.totalUnread} unread ${initial.totalUnread === 1 ? 'message' : 'messages'} in Chat.`
      );
    }

    const unsubUnread = subscribeChatUnreadState((state) => {
      setMapChatUnread(state.totalUnread);
    });
    const unsubAlerts = subscribeIncomingChatAlerts((alert: IncomingChatAlert) => {
      sounds.playChatPing();
      showToast(`${alert.senderName} · ${alert.roomName}`, alert.text, alert.roomId);
    });

    return () => {
      unsubUnread();
      unsubAlerts();
      if (mapChatToastTimerRef.current !== null) {
        window.clearTimeout(mapChatToastTimerRef.current);
      }
    };
  }, [compactSplitHud]);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => shouldEnableTouchByDefault());
  const prevMobileDefaultRef = useRef<MobileControlsDefault>(getGameplayPreferences().mobileControlsDefault);
  const [joystickSide, setJoystickSide] = useState<'left' | 'right'>(() => {
    try {
      const saved = localStorage.getItem('cag_joystick_side');
      return saved === 'right' ? 'right' : 'left';
    } catch {
      return 'left';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('cag_joystick_side', joystickSide);
    } catch {
      // Ignore storage errors
    }
  }, [joystickSide]);

  useEffect(() => {
    const syncJoystickSide = () => {
      try {
        const saved = localStorage.getItem('cag_joystick_side');
        setJoystickSide(saved === 'right' ? 'right' : 'left');
      } catch {}
    };
    const syncPrefs = () => {
      const latestPrefs = getGameplayPreferences();
      gameplayPrefsRef.current = latestPrefs;
      if (latestPrefs.mobileControlsDefault !== prevMobileDefaultRef.current) {
        prevMobileDefaultRef.current = latestPrefs.mobileControlsDefault;
        setTouchEnabled(shouldEnableTouchByDefault());
      }
    };
    const syncBindings = () => {
      controlBindingsRef.current = getControlBindings();
    };
    window.addEventListener('cag_joystick_side_update', syncJoystickSide);
    window.addEventListener('cag_gameplay_prefs_update', syncPrefs);
    window.addEventListener('cag_control_bindings_update', syncBindings);
    window.addEventListener('storage', syncJoystickSide);
    window.addEventListener('storage', syncPrefs);
    window.addEventListener('storage', syncBindings);
    return () => {
      window.removeEventListener('cag_joystick_side_update', syncJoystickSide);
      window.removeEventListener('cag_gameplay_prefs_update', syncPrefs);
      window.removeEventListener('cag_control_bindings_update', syncBindings);
      window.removeEventListener('storage', syncJoystickSide);
      window.removeEventListener('storage', syncPrefs);
      window.removeEventListener('storage', syncBindings);
    };
  }, []);

  const [vaultLockedNotice, setVaultLockedNotice] = useState<string | null>(null);
  const [vaultJustUnlocked, setVaultJustUnlocked] = useState(false);
  const [pluginNotice, setPluginNotice] = useState<string | null>(null);
  const pluginNoticeTimerRef = useRef<number | null>(null);
  const fpsCapRef = useRef<FpsCapOption>(getFpsCap());
  const lowRamRef = useRef<boolean>(isLowRamModeActive());
  const gameplayScaleRef = useRef<number>(getGameplayScale());
  useEffect(() => {
    const syncFps = () => {
      fpsCapRef.current = getFpsCap();
      lowRamRef.current = isLowRamModeActive();
      gameplayScaleRef.current = getGameplayScale();
    };
    window.addEventListener('cag_fps_update', syncFps);
    window.addEventListener('cag_low_ram_update', syncFps);
    window.addEventListener('cag_gameplay_scale_update', syncFps);
    window.addEventListener('storage', syncFps);
    return () => {
      window.removeEventListener('cag_fps_update', syncFps);
      window.removeEventListener('cag_low_ram_update', syncFps);
      window.removeEventListener('cag_gameplay_scale_update', syncFps);
      window.removeEventListener('storage', syncFps);
    };
  }, []);
  const activeGameMode = liveHudMap.gameMode || 'classic';
  const getMusicSig = (m?: MapMusicConfig | null) =>
    m && m.source !== 'none' ? JSON.stringify(m) : '';
  const mapMusicRef = useRef(liveHudMap.music);
  mapMusicRef.current = liveHudMap.music;
  const mapMusicSignature = getMusicSig(liveHudMap.music);
  const activeMusicSignatureRef = useRef<string>('');

  useEffect(() => {
    if (controlScheme === 'arrows') return;
    activeMusicSignatureRef.current = mapMusicSignature;
    musicPlayer.playMapMusic(mapMusicRef.current);
    return () => {
      musicPlayer.stop();
    };
  }, [mapMusicSignature, controlScheme]);

  const partyResultsTriggeredRef = useRef(false);
  const victoryTimerRef = useRef<number | null>(null);
  const [raceGraceExpired, setRaceGraceExpired] = useState(false);

  useEffect(() => {
    return () => {
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
        victoryTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (victoryTimerRef.current !== null) {
      window.clearTimeout(victoryTimerRef.current);
      victoryTimerRef.current = null;
    }
    partyResultsTriggeredRef.current = false;
    setLocalFinished(false);
    setFreeFlagBanner(false);
    setRaceGraceExpired(false);
    setCountdown(party && party.status === 'playing' && party.gameMode === 'race' ? 3 : null);
  }, [map.id, party?.id, party?.roundId, party?.gameMode]);

  useEffect(() => {
    if (!party || party.status !== 'playing' || party.gameMode !== 'race') return;
    if (!party.results?.winnerId || partyFinishSnapshot.allFinished) return;
    const t = window.setTimeout(() => {
      setRaceGraceExpired(true);
    }, 15000);
    return () => window.clearTimeout(t);
  }, [party?.id, party?.roundId, party?.status, party?.gameMode, party?.results?.winnerId, partyFinishSnapshot.allFinished]);

  useEffect(() => {
    if (!party || (party.status !== 'playing' && party.status !== 'ended') || party.gameMode === 'free' || partyResultsTriggeredRef.current) return;
    if (party.gameMode === 'race' && party.results?.winnerId && (partyFinishSnapshot.allFinished || raceGraceExpired)) {
      partyResultsTriggeredRef.current = true;
      const myFinishTime =
        party.results.playerFinishes?.[myId]?.finishTime ??
        (isHost ? party.results.hostTime : party.results.guestTime) ??
        0;
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
      }
      victoryTimerRef.current = window.setTimeout(() => {
        victoryTimerRef.current = null;
        onVictoryRef.current(myFinishTime, deaths, {
          starCoinsCollected,
          starCoinsTotal: totalStarCoins,
        });
      }, 900);
      return;
    }
    if (party.gameMode === 'coop' && partyFinishSnapshot.allFinished) {
      partyResultsTriggeredRef.current = true;
      const myFinishTime =
        party.results?.playerFinishes?.[myId]?.finishTime ??
        (isHost ? party.results?.hostTime : party.results?.guestTime) ??
        0;
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
      }
      victoryTimerRef.current = window.setTimeout(() => {
        victoryTimerRef.current = null;
        onVictoryRef.current(myFinishTime, deaths, {
          starCoinsCollected,
          starCoinsTotal: totalStarCoins,
        });
      }, 700);
    }
  }, [party, isHost, myId, localFinished, partyFinishSnapshot.allFinished, raceGraceExpired, deaths, starCoinsCollected, totalStarCoins]);

  // Input states stored in refs to avoid re-rendering loop
  const inputRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    jumpPressed: false,
  });

  // Optional 2P local Arrow-Key Pet control inputs
  const petInputRef = useRef({
    left: false,
    right: false,
    up: false,
    down: false,
    attackPressed: false,
  });

  // Mobile Virtual Joystick & Jump Button state & refs
  const joystickZoneRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const joystickAxisRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const prevJoyUpRef = useRef(false);
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const touchJumpPointerIdRef = useRef<number | null>(null);
  const touchJumpHeldRef = useRef(false);
  const prevTouchJumpHeldRef = useRef(false);
  const [touchJumpActive, setTouchJumpActive] = useState(false);

  const resetMobileJoystick = useCallback(() => {
    joystickPointerIdRef.current = null;
    joystickAxisRef.current = { x: 0, y: 0 };
    prevJoyUpRef.current = false;
    setJoystickKnob({ x: 0, y: 0 });
  }, []);

  const resetTouchJump = useCallback(() => {
    touchJumpPointerIdRef.current = null;
    touchJumpHeldRef.current = false;
    prevTouchJumpHeldRef.current = false;
    setTouchJumpActive(false);
  }, []);

  const updateMobileJoystickFromPoint = useCallback((clientX: number, clientY: number) => {
    const zone = joystickZoneRef.current;
    if (!zone) return;
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius && dist > 0) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    const nx = maxRadius > 0 ? dx / maxRadius : 0;
    const ny = maxRadius > 0 ? dy / maxRadius : 0;
    joystickAxisRef.current = { x: nx, y: ny };
    setJoystickKnob({ x: dx, y: dy });
  }, []);

  useEffect(() => {
    if (isFoldedLayout) {
      setTouchEnabled(true);
    }
  }, [isFoldedLayout]);

  useEffect(() => {
    if (!touchEnabled && !isFoldedLayout) {
      resetMobileJoystick();
      resetTouchJump();
    }
  }, [touchEnabled, isFoldedLayout, resetMobileJoystick, resetTouchJump]);

  useEffect(() => {
    resetMobileJoystick();
    resetTouchJump();
  }, [gameplayPrefs.mobileControlStyle, resetMobileJoystick, resetTouchJump]);

  // Sound mute handler
  const handleToggleMute = useCallback(() => {
    const muted = sounds.toggleMute();
    setIsMuted(muted);
  }, []);

  // Detect touch support on mount
  useEffect(() => {
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      setTouchEnabled(true);
    }
  }, []);

  // Register gameplay active so global D-pad navigator only targets HUD when focused
  useEffect(() => {
    if (aiLabConfigRef.current?.hideHud) return;
    registerGameplayActive(true);
    return () => registerGameplayActive(false);
  }, []);

  // Main Game Loop Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let isRunning = true;

    // Canvas sizing (adapts automatically to Console Mode 6/7th pane or full screen)
    const resizeCanvas = () => {
      const parent = canvas.parentElement;
      canvas.width = parent?.clientWidth || window.innerWidth;
      canvas.height = parent?.clientHeight || window.innerHeight;
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    const parentObserver =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => resizeCanvas())
        : null;
    if (parentObserver && canvas.parentElement) {
      parentObserver.observe(canvas.parentElement);
    }

    // Live map reference (updated dynamically on incoming collab edits during verification/playtest)
    let liveMap: GameMap = JSON.parse(JSON.stringify(liveMapRef.current || map));

    // Find initial spawn point
    let spawnElem = liveMap.elements.find((e) => e.type === 'spawn') || {
      id: 'spawn',
      type: 'spawn' as const,
      x: 100,
      y: 350,
      width: 32,
      height: 32,
    };

    let initialSpawnX = spawnElem.x;
    let initialSpawnY = spawnElem.y;
    let respawnX = initialSpawnX;
    let respawnY = initialSpawnY;

    // Player physics state
    const player = {
      x: respawnX,
      y: respawnY,
      width: 30,
      height: 30,
      vx: 0,
      vy: 0,
      isGrounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      squashX: 1,
      squashY: 1,
      facing: 'right' as 'left' | 'right',
      dead: false,
      deathTimer: 0,
    };

    // Dynamic phone zoom-out scale + user gameplay display scale setting
    const getWorldScale = () => {
      const autoBaseScale =
        canvas.width >= 960 && canvas.height >= 540
          ? 1
          : Math.max(0.46, Math.min(0.82, Math.min(canvas.width / 1020, canvas.height / 580)));
      const userScale = gameplayScaleRef.current || 1;
      return Math.max(0.35, Math.min(2.2, autoBaseScale * userScale));
    };

    // TV Room shared-screen dynamic zoom & phone controller physics simulation state
    const initialWorldScale = getWorldScale();
    let dynamicTvScale = initialWorldScale;
    interface SimulatedControllerPlayer {
      x: number;
      y: number;
      vx: number;
      vy: number;
      isGrounded: boolean;
      coyoteTimer: number;
      jumpBufferTimer: number;
      prevJump: boolean;
      prevReset: boolean;
      facing: 'left' | 'right';
      dead: boolean;
      deathTimer: number;
      finished: boolean;
      finishTime?: number;
      scale: number;
      scaleCooldown: number;
      gravityDir: 1 | -1;
      gravityFlipCooldown: number;
      portalCooldown: number;
      portalLockId: string | null;
      waterCrouchScale: number;
      shieldTimer: number;
      invisTimer: number;
      boostPadCooldown: number;
      dashRingCooldown: number;
      boostMomentumTimer: number;
      respawnX: number;
      respawnY: number;
    }
    const simulatedControllers = new Map<string, SimulatedControllerPlayer>();
    let lastControllerSyncTime = 0;

    // Camera state
    const camera = {
      x: player.x - (canvas.width / initialWorldScale) * 0.42,
      y: player.y - (canvas.height / initialWorldScale) * 0.56,
    };

    // Level elements (cloned so coins can be collected and live edits mutate cleanly)
    const elements: LevelElement[] = JSON.parse(JSON.stringify(liveMap.elements));
    const isCoinElement = (e: LevelElement) =>
      e.type === 'coin' ||
      e.type === 'present' ||
      e.type === 'pumpkinpie' ||
      e.type === 'rainbowegg' ||
      e.type === 'acorn' ||
      e.type === 'partystar' ||
      e.behavior === 'coin';
    let coinCount = elements.filter(isCoinElement).length;
    setTotalCoins(coinCount);
    let coinsEarned = 0;
    const collectedCoins = new Set<string>();
    const sessionAwardedCoinIds = new Set<string>();
    const collectWalletCoin = (elemId: string, amount = 1) => {
      if (!isVerificationMode && !isEditorPlaytest && !sessionAwardedCoinIds.has(elemId)) {
        sessionAwardedCoinIds.add(elemId);
        addCoinsToWallet(amount);
      }
    };
    const getOrderedStarCoinIds = () =>
      elements
        .filter((e) => e.type === 'starcoin')
        .sort((a, b) => a.x - b.x || a.y - b.y)
        .map((e) => e.id);
    let orderedStarCoinIds = getOrderedStarCoinIds();
    let starCoinTotal = orderedStarCoinIds.length;
    setTotalStarCoins(starCoinTotal);
    setStarCoinsCollected(0);
    const collectedStarCoins = new Set<string>();
    const fogCanvas = document.createElement('canvas');
    const fogCtx = fogCanvas.getContext('2d');
    const reachedCheckpoints = new Set<string>();
    let wasVaultUnlocked = coinCount === 0;
    let lastLockedNoticeTime = 0;
    let activeGameMode = liveMap.gameMode || 'classic';
    let speedLimitMs = Math.max(10, liveMap.timeLimitSec || 45) * 1000;

    // Visual particles & portal warp shockwaves
    interface PortalWarpRing {
      x: number;
      y: number;
      rx: number;
      ry: number;
      maxScale: number;
      color: string;
      life: number;
      maxLife: number;
    }
    const particles: Particle[] = [];
    const trailParticles: Particle[] = [];
    const portalWarpRings: PortalWarpRing[] = [];
    const addonThemes = getAllActiveAddonThemes();
    const spawnPortalRingFx = (
      portalElem: { x: number; y: number; width: number; height: number },
      color: string,
      isPaper?: boolean
    ) => {
      const resolvedPaper =
        isPaper ??
        getThemePaletteAtX(
          theme,
          activeCustomTheme,
          liveMap.themeZones,
          portalElem.x + portalElem.width * 0.5,
          addonThemes
        ).name === 'Paper';
      portalWarpRings.push({
        x: portalElem.x + portalElem.width / 2,
        y: portalElem.y + portalElem.height / 2,
        rx: Math.max(10, portalElem.width * 0.44),
        ry: Math.max(14, portalElem.height * 0.46),
        maxScale: 2.15,
        color: resolvedPaper ? '#1f2937' : color,
        life: 0,
        maxLife: 20,
      });
    };
    let screenShake = 0;

    // Falling snowflakes, leaves & custom theme ambient particles simulation
    interface Snowflake {
      x: number;
      y: number;
      radius: number;
      speedY: number;
      speedX: number;
      opacity: number;
      rot?: number;
      vRot?: number;
      color?: string;
    }
    const standardThemeNames = [
      'Grassland',
      'Volcano',
      'Cyber',
      'Underground',
      'Halloween',
      'Christmas',
      'Thanksgiving',
      'Cosmic',
      'New World',
      'Paper',
    ];
    let theme = liveMap.theme || 'Grassland';
    let activeCustomTheme =
      liveMap.customTheme &&
      (!standardThemeNames.includes(theme) || theme === liveMap.customTheme.name)
        ? liveMap.customTheme
        : addonThemes.find((at) => at.name === theme);
    const hasZoneParticles = (liveMap.themeZones || []).some((z) => {
      const pal = resolveSingleThemePalette(z.theme, z.customTheme, addonThemes);
      return pal.particleType !== 'none';
    });

    const snowflakes: Snowflake[] = [];
    const baseParticlePal = resolveSingleThemePalette(theme, activeCustomTheme, addonThemes);
    const customParticleType =
      baseParticlePal.particleType !== 'none'
        ? baseParticlePal.particleType
        : hasZoneParticles || Boolean(endlessConfigRef.current)
        ? 'snow'
        : 'none';
    const autumnLeafColors = ['#f97316', '#d97706', '#dc2626', '#eab308', '#b45309'];
    if (customParticleType && customParticleType !== 'none') {
      const count = customParticleType === 'stars' ? 60 : customParticleType === 'leaves' ? 48 : 75;
      for (let i = 0; i < count; i++) {
        snowflakes.push({
          x: Math.random() * (canvas.width || 1200),
          y: Math.random() * (canvas.height || 800),
          radius:
            customParticleType === 'rain'
              ? 1.5
              : customParticleType === 'leaves'
              ? 4 + Math.random() * 4
              : 1.5 + Math.random() * 2.5,
          speedY:
            customParticleType === 'embers' || customParticleType === 'spores'
              ? -(0.6 + Math.random() * 1.4)
              : customParticleType === 'rain'
              ? 4.5 + Math.random() * 2.5
              : customParticleType === 'stars'
              ? 0.05
              : 0.8 + Math.random() * 1.6,
          speedX:
            customParticleType === 'rain'
              ? -0.8
              : (Math.random() - 0.5) * 0.8,
          opacity: 0.35 + Math.random() * 0.65,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.06,
          color:
            customParticleType === 'leaves' && !(liveMap.customTheme && liveMap.customTheme.name === liveMap.theme)
              ? autumnLeafColors[i % autumnLeafColors.length]
              : undefined,
        });
      }
    }

    // Lava bubbles simulation
    const lavaBubbles: LavaBubble[] = [];
    let lavaElements = elements.filter((e) => e.type === 'lava');
    lavaElements.forEach((lava) => {
      const count = Math.max(3, Math.floor(lava.width / 40));
      const crestColor = getLavaPalette(lava.color).surface;
      for (let i = 0; i < count; i++) {
        lavaBubbles.push({
          x: lava.x + Math.random() * lava.width,
          y: lava.y + Math.random() * lava.height,
          radius: 2 + Math.random() * 4,
          speed: 0.5 + Math.random() * 1.2,
          phase: Math.random() * Math.PI * 2,
          color: crestColor,
        });
      }
    });

    // Enemies Simulation (Chaser, Hopper, Flyer, Turret, Shield Guard, Spider, Spikeball, Boss, Dragon Egg) & Projectiles
    const getEnemyBaseHp = (kind: RuntimeEnemy['kind'], customHp?: number): number => {
      if (kind === 'boss') return Math.max(30, customHp ?? 120);
      if (kind === 'dragon') return 40;
      if (kind === 'dragonegg') return 20;
      if (kind === 'spikeball') return 36;
      if (kind === 'shieldguard') return 28;
      if (kind === 'turret') return 26;
      if (kind === 'hopper') return 20;
      if (kind === 'chaser') return 18;
      if (kind === 'spider') return 16;
      return 14;
    };
    const toPosEnemyNum = (v: unknown, fallback: number): number => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? n : fallback;
    };
    const enemyTypesSet = new Set(['chaser', 'hopper', 'flyer', 'turret', 'shieldguard', 'spider', 'spikeball', 'boss', 'dragonegg', 'dragon']);
    const runtimeEnemies: RuntimeEnemy[] = elements
      .filter((e) => enemyTypesSet.has(e.type))
      .map((e) => {
        const kind = e.type as RuntimeEnemy['kind'];
        const baseHp = getEnemyBaseHp(kind, e.bossHp);
        const w =
          e.width ||
          (kind === 'boss'
            ? 64
            : kind === 'dragon'
            ? 44
            : kind === 'dragonegg'
            ? 38
            : kind === 'flyer' || kind === 'shieldguard'
            ? 34
            : kind === 'turret'
            ? 32
            : 30);
        const h =
          e.height ||
          (kind === 'boss'
            ? 64
            : kind === 'dragon'
            ? 38
            : kind === 'dragonegg'
            ? 44
            : kind === 'flyer'
            ? 26
            : kind === 'turret' || kind === 'shieldguard'
            ? 34
            : 30);
        const chaseSpd = toPosEnemyNum(
          e.chaseSpeed,
          kind === 'spikeball' ? 2.8 : kind === 'boss' ? 2.2 : kind === 'shieldguard' ? 1.9 : 2.4
        );
        return {
          id: e.id,
          kind,
          initialKind: kind,
          initialX: e.x,
          initialY: e.y,
          x: e.x,
          y: e.y,
          width: w,
          height: h,
          baseWidth: w,
          baseHeight: h,
          scaleFactor: 1,
          scaleCooldownMs: 0,
          vx: kind === 'spikeball' ? chaseSpd : 0,
          vy: 0,
          facing: 'left' as const,
          chaseSpeed: chaseSpd,
          patrolRange: toPosEnemyNum(e.patrolRange, kind === 'boss' ? 200 : 140),
          detectionRange: toPosEnemyNum(
            e.detectionRange,
            kind === 'boss' ? 460 : kind === 'dragonegg' || kind === 'dragon' ? 440 : kind === 'spider' ? 320 : 380
          ),
          fireIntervalMs: Math.max(
            250,
            toPosEnemyNum(e.fireIntervalMs, kind === 'boss' ? 2200 : kind === 'dragonegg' || kind === 'dragon' ? 2000 : 1800)
          ),
          fireCooldownMs: 900,
          hopCooldownMs: 450,
          aimAngle: Math.PI,
          spinAngle: 0,
          patrolStartX: e.x,
          isAlert: false,
          isSquished: false,
          squishTimer: 0,
          walkTimer: 0,
          isGrounded: false,
          hp: baseHp,
          maxHp: baseHp,
          hitFlashTimer: 0,
          hasKey: Boolean(e.hasKey),
          guardTurnLockMs: 0,
          guardShieldFlashMs: 0,
          spiderState: kind === 'spider' ? 'ceiling_hidden' : undefined,
          spiderCeilingY: e.y,
          spiderLatchedTimerSec: 0,
          spiderEscapePresses: 0,
          spiderAnchorResolved: false,
          dragonHatchSec: Math.max(0.5, Number(e.dragonHatchSec ?? 4) || 4),
          dragonTimerSec: 0,
          dragonPreferredBreath: e.dragonBreath || 'random',
          dragonBreath: e.dragonBreath && e.dragonBreath !== 'random' ? e.dragonBreath : undefined,
          bossVariant: e.bossVariant,
          bossTitle: e.bossTitle,
        };
      });

    const enemyProjectiles: EnemyProjectile[] = [];

    interface RuntimeCrate {
      id: string;
      elem: LevelElement;
      startX: number;
      startY: number;
      x: number;
      y: number;
      prevX: number;
      prevY: number;
      vx: number;
      vy: number;
      width: number;
      height: number;
      onGround: boolean;
      onIce: boolean;
      ridingPlatformId: string | null;
      broken: boolean;
      respawnTimer: number;
      fadeInTimer: number;
      portalCooldown: number;
      portalLockId: string | null;
    }

    const runtimeCrates: RuntimeCrate[] = elements
      .filter((e) => e.type === 'crate')
      .map((e) => ({
        id: e.id,
        elem: e,
        startX: e.x,
        startY: e.y,
        x: e.x,
        y: e.y,
        prevX: e.x,
        prevY: e.y,
        vx: 0,
        vy: 0,
        width: e.width || 40,
        height: e.height || 40,
        onGround: false,
        onIce: false,
        ridingPlatformId: null,
        broken: false,
        respawnTimer: 0,
        fadeInTimer: 0,
        portalCooldown: 0,
        portalLockId: null,
      }));
    let standingCrateId: string | null = null;

    const resetCratesState = () => {
      standingCrateId = null;
      for (const c of runtimeCrates) {
        c.x = c.startX;
        c.y = c.startY;
        c.prevX = c.startX;
        c.prevY = c.startY;
        c.vx = 0;
        c.vy = 0;
        c.onGround = false;
        c.onIce = false;
        c.ridingPlatformId = null;
        c.broken = false;
        c.respawnTimer = 0;
        c.fadeInTimer = 0;
        c.portalCooldown = 0;
        c.portalLockId = null;
      }
    };

    const syncRuntimeCratesFromElements = () => {
      const crateElems = elements.filter((e) => e.type === 'crate');
      const byId = new Map(runtimeCrates.map((c) => [c.id, c]));
      const nextIds = new Set(crateElems.map((e) => e.id));
      for (let i = runtimeCrates.length - 1; i >= 0; i--) {
        if (!nextIds.has(runtimeCrates[i].id)) runtimeCrates.splice(i, 1);
      }
      for (const e of crateElems) {
        const existing = byId.get(e.id);
        if (existing) {
          existing.elem = e;
          existing.startX = e.x;
          existing.startY = e.y;
          existing.width = e.width || 40;
          existing.height = e.height || 40;
        } else {
          runtimeCrates.push({
            id: e.id,
            elem: e,
            startX: e.x,
            startY: e.y,
            x: e.x,
            y: e.y,
            prevX: e.x,
            prevY: e.y,
            vx: 0,
            vy: 0,
            width: e.width || 40,
            height: e.height || 40,
            onGround: false,
            onIce: false,
            ridingPlatformId: null,
            broken: false,
            respawnTimer: 0,
            fadeInTimer: 0,
            portalCooldown: 0,
            portalLockId: null,
          });
        }
      }
    };

    interface RuntimePet {
      instanceId: string;
      slotIndex: 0 | 1;
      definition: PetDefinition;
      x: number;
      y: number;
      width: number;
      height: number;
      vx: number;
      vy: number;
      facing: 'left' | 'right';
      isGrounded: boolean;
      hp: number;
      maxHp: number;
      invulnMs: number;
      hitFlashTimer: number;
      attackCooldownMs: number;
      recoverTimerMs: number;
      rollAngle: number;
      hopCooldownMs: number;
    }

    interface DamagePopup {
      x: number;
      y: number;
      vy: number;
      text: string;
      color: string;
      life: number;
      maxLife: number;
    }

    const runtimePets: RuntimePet[] = [];
    const damagePopups: DamagePopup[] = [];

    const syncRuntimePetsList = () => {
      const targetPets = equippedPetsRef.current.slice(0, 2);
      const same =
        runtimePets.length === targetPets.length &&
        runtimePets.every(
          (rp, idx) =>
            rp.instanceId === targetPets[idx].instanceId &&
            rp.definition.id === targetPets[idx].definition.id
        );
      if (same) return;

      runtimePets.length = 0;
      targetPets.forEach((entry, idx) => {
        const slotIndex: 0 | 1 = idx === 0 ? 0 : 1;
        runtimePets.push({
          instanceId: entry.instanceId,
          slotIndex,
          definition: entry.definition,
          x: player.x - 38 * (idx + 1),
          y: player.y - (entry.definition.movementStyle === 'flying' ? 20 : 0),
          width: 30,
          height: 30,
          vx: 0,
          vy: 0,
          facing: 'right',
          isGrounded: false,
          hp: entry.definition.maxHp,
          maxHp: entry.definition.maxHp,
          invulnMs: 0,
          hitFlashTimer: 0,
          attackCooldownMs: 0,
          recoverTimerMs: 0,
          rollAngle: 0,
          hopCooldownMs: 0,
        });
      });
    };

    const resetPetsState = () => {
      syncRuntimePetsList();
      damagePopups.length = 0;
      runtimePets.forEach((pet, idx) => {
        pet.x = player.x - 38 * (idx + 1);
        pet.y = player.y - (pet.definition.movementStyle === 'flying' ? 20 : 0);
        pet.vx = 0;
        pet.vy = 0;
        pet.facing = 'right';
        pet.isGrounded = false;
        pet.hp = pet.maxHp;
        pet.invulnMs = 0;
        pet.hitFlashTimer = 0;
        pet.attackCooldownMs = 0;
        pet.recoverTimerMs = 0;
        pet.rollAngle = 0;
        pet.hopCooldownMs = 0;
      });
    };

    syncRuntimePetsList();

    // Dynamic Platforms State (Moving, Falling, Crumble)
    interface DynamicPlatformState {
      elem: LevelElement;
      initialX: number;
      initialY: number;
      prevX: number;
      prevY: number;
      phase: number;
      collapseState: 'idle' | 'shaking' | 'falling' | 'broken';
      stateTimerMs: number;
      vy: number;
      opacity: number;
      shakeOffsetX: number;
      shakeOffsetY: number;
    }

    const dynamicPlatforms: DynamicPlatformState[] = elements
      .filter(
        (e) =>
          e.type === 'movingplatform' ||
          e.type === 'fallingplatform' ||
          e.type === 'crumble' ||
          (e.type === 'platform' && Boolean(e.moving))
      )
      .map((e) => ({
        elem: e,
        initialX: e.x,
        initialY: e.y,
        prevX: e.x,
        prevY: e.y,
        phase: 0,
        collapseState: 'idle',
        stateTimerMs: 0,
        vy: 0,
        opacity: 1,
        shakeOffsetX: 0,
        shakeOffsetY: 0,
      }));

    const dynamicPlatformById = new Map<string, DynamicPlatformState>();
    for (const dp of dynamicPlatforms) {
      dynamicPlatformById.set(dp.elem.id, dp);
    }

    interface GravityPipeState {
      elem: LevelElement;
      bendY: number;
      crackProgress: number;
      creakTimerMs: number;
      collapsed: boolean;
      respawnTimerMs: number;
      shakeX: number;
      shakeY: number;
      playerStanding: boolean;
    }

    const gravityPipesState: GravityPipeState[] = elements
      .filter((e) => e.type === 'gravitypipe')
      .map((e) => ({
        elem: e,
        bendY: 0,
        crackProgress: 0,
        creakTimerMs: 0,
        collapsed: false,
        respawnTimerMs: 0,
        shakeX: 0,
        shakeY: 0,
        playerStanding: false,
      }));
    const gravityPipeById = new Map<string, GravityPipeState>();
    for (const gp of gravityPipesState) {
      gravityPipeById.set(gp.elem.id, gp);
    }

    interface TrapdoorState {
      elem: LevelElement;
      state: 'closed' | 'rattling' | 'open';
      timerMs: number;
      openAngle: number;
    }

    const trapdoorsState: TrapdoorState[] = elements
      .filter((e) => e.type === 'trapdoor')
      .map((e) => ({
        elem: e,
        state: 'closed',
        timerMs: 0,
        openAngle: 0,
      }));
    const trapdoorById = new Map<string, TrapdoorState>();
    for (const td of trapdoorsState) {
      trapdoorById.set(td.elem.id, td);
    }

    let standingPlatformId: string | null = null;

    const resetDynamicPlatformsState = () => {
      standingPlatformId = null;
      for (const dp of dynamicPlatforms) {
        dp.elem.x = dp.initialX;
        dp.elem.y = dp.initialY;
        dp.prevX = dp.initialX;
        dp.prevY = dp.initialY;
        dp.phase = 0;
        dp.collapseState = 'idle';
        dp.stateTimerMs = 0;
        dp.vy = 0;
        dp.opacity = 1;
        dp.shakeOffsetX = 0;
        dp.shakeOffsetY = 0;
      }
      for (const gp of gravityPipesState) {
        gp.bendY = 0;
        gp.crackProgress = 0;
        gp.creakTimerMs = 0;
        gp.collapsed = false;
        gp.respawnTimerMs = 0;
        gp.shakeX = 0;
        gp.shakeY = 0;
        gp.playerStanding = false;
      }
      for (const td of trapdoorsState) {
        td.state = 'closed';
        td.timerMs = 0;
        td.openAngle = 0;
      }
    };

    // Moving Sawblades State
    interface MovingSawbladeState {
      elem: LevelElement;
      initialX: number;
      initialY: number;
      phase: number;
      spinAngle: number;
    }

    const sawbladesState: MovingSawbladeState[] = elements
      .filter((e) => e.type === 'sawblade')
      .map((e) => ({
        elem: e,
        initialX: e.x,
        initialY: e.y,
        phase: 0,
        spinAngle: 0,
      }));

    const sawbladeById = new Map<string, MovingSawbladeState>();
    for (const sb of sawbladesState) {
      sawbladeById.set(sb.elem.id, sb);
    }

    const resetSawbladesState = () => {
      for (const sb of sawbladesState) {
        sb.elem.x = sb.initialX;
        sb.elem.y = sb.initialY;
        sb.phase = 0;
        sb.spinAngle = 0;
      }
    };

    const resetEnemiesState = () => {
      enemyProjectiles.length = 0;
      for (let i = runtimeEnemies.length - 1; i >= 0; i--) {
        if (
          runtimeEnemies[i].id.startsWith('spawned_') ||
          runtimeEnemies[i].id.startsWith('bsum_')
        ) {
          runtimeEnemies.splice(i, 1);
        }
      }
      runtimeEnemies.forEach((c) => {
        if (c.initialKind) {
          c.kind = c.initialKind;
          if (c.kind === 'dragonegg') {
            c.baseWidth = 38;
            c.baseHeight = 44;
            c.maxHp = 20;
            c.dragonTimerSec = 0;
            c.dragonBreath =
              c.dragonPreferredBreath && c.dragonPreferredBreath !== 'random'
                ? c.dragonPreferredBreath
                : undefined;
          }
        }
        c.x = c.initialX;
        c.y = c.initialY;
        c.width = c.baseWidth;
        c.height = c.baseHeight;
        c.scaleFactor = 1;
        c.scaleCooldownMs = 0;
        c.vx = c.kind === 'spikeball' ? c.chaseSpeed : 0;
        c.vy = 0;
        c.facing = 'left';
        c.fireCooldownMs = 900;
        c.hopCooldownMs = 450;
        c.aimAngle = Math.PI;
        c.spinAngle = 0;
        c.isAlert = false;
        c.isSquished = false;
        c.squishTimer = 0;
        c.walkTimer = 0;
        c.isGrounded = false;
        const clearedAtSpawn = permanentlyClearedSpawnKillers.has(`enemy:${c.id}`);
        c.hp = clearedAtSpawn ? 0 : c.maxHp;
        c.isSquished = clearedAtSpawn;
        c.squishTimer = 0;
        c.hitFlashTimer = 0;
        c.guardTurnLockMs = 0;
        c.guardShieldFlashMs = 0;
        if (c.kind === 'spider') {
          c.spiderState = 'ceiling_hidden';
          c.spiderCeilingY = c.initialY;
          c.spiderLatchedTimerSec = 0;
          c.spiderEscapePresses = 0;
          c.spiderAnchorResolved = false;
        }
        if (c.kind === 'boss') {
          c.bossSlamPhase = 'none';
          c.bossSlamTimerMs = 0;
          c.bossSlamCooldownMs = 4600;
          c.bossSlamSummonToggle = false;
        }
      });
      if (spiderStruggleHudRef.current !== null) {
        setSpiderStruggleHud(null);
      }
    };

    // Timing & Anti-Spawn-Trap State
    let simElapsedMs = 0;
    let pauseStartedAt: number | null = null;
    let lastTime: number | null = null;
    let currentDeaths = 0;
    let maxPlayerX = initialSpawnX;
    let lastEndlessChunkIdx = 0;
    let lastEndlessLoadedCount = endlessConfigRef.current?.session.chunks.length || 0;
    let endlessEnded = false;
    let gameCleared = false;
    let paperVictorySketch: { active: boolean; startMs: number; durationMs: number } = {
      active: false,
      startMs: 0,
      durationMs: 1450,
    };
    let timeSinceSpawnSec = 0;
    let respawnGraceTimer = 0;
    const spawnCampingKills = new Map<string, number>();
    const permanentlyClearedSpawnKillers = new Set<string>();

    endlessFinishRef.current = () => {
      if (endlessEnded) return;
      const cfg = endlessConfigRef.current;
      if (!cfg) return;
      endlessEnded = true;
      musicPlayer.stop();
      const elapsedMs = Math.max(0, Math.floor(simElapsedMs));
      const chunks = cfg.session.chunks || [];
      const activeIdx = Math.min(Math.max(0, lastEndlessChunkIdx), Math.max(0, chunks.length - 1));
      const mapsSeen = chunks
        .slice(0, activeIdx + 1)
        .map((c) => c.sourceTitle)
        .filter(Boolean);
      cfg.onEndRun({
        runId: cfg.session.runId,
        mapsCleared: activeIdx,
        mapsSeen,
        coinsCollected: collectedCoins.size,
        deaths: currentDeaths,
        elapsedMs,
        distancePx: Math.max(0, Math.round(maxPlayerX - initialSpawnX)),
      });
    };

    let gravityDir: 1 | -1 = 1;
    let gravityFlipCooldown = 0;
    let playerScale = 1;
    let waterCrouchScale = 1;
    let scaleCooldown = 0;
    const mpSend = (ev: WorldEvent) => {
      const pty = partyRef.current;
      if (localMpRef.current && pty) sendWorldEvent(pty.id, ev);
    };
    const mpEnemySig = new Map<string, string>();
    let lastEnemySnapMs = 0;
    let lastEnemyDiffMs = 0;
    let lastCrateSnapMs = 0;
    let lastCrushAt = 0;
    let lastBumpAt = 0;
    // Visual size is a spring chasing the real hitbox size, so growing/shrinking boings
    // (overshoots, then settles) instead of popping. The hitbox itself changes instantly.
    let scaleVisSize = 30;
    let scaleVisV = 0;
    const SCALE_SPRING_K = 0.2;
    const SCALE_SPRING_DAMP = 0.72;
    const playScaleFx = (
      fromScale: number,
      toScale: number,
      cx: number,
      cy: number,
      opts: { volume?: number; local?: boolean } = {}
    ) => {
      const growing = toScale > fromScale;
      const volume = opts.volume ?? 1;
      if (growing) sounds.playGrow(volume);
      else sounds.playShrink(volume);
      const color = growing ? '#10b981' : toScale === 1 ? '#f59e0b' : '#fb923c';
      const bodyPx = 30 * Math.max(fromScale, toScale);
      // Expanding ring of sparks, plus a few white glints in the middle.
      const ringCount = 26;
      for (let i = 0; i < ringCount; i++) {
        const ang = (i / ringCount) * Math.PI * 2;
        const spd = 3.2 + bodyPx * 0.045;
        particles.push({
          x: cx + Math.cos(ang) * bodyPx * 0.3,
          y: cy + Math.sin(ang) * bodyPx * 0.3,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          size: 3.2,
          alpha: 1,
          life: 0,
          maxLife: 24,
          shape: 'spark',
        });
      }
      for (let i = 0; i < 8; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 2.2;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.6,
          color: '#ffffff',
          size: 2.4 + Math.random() * 1.8,
          alpha: 1,
          life: 0,
          maxLife: 30,
          shape: 'circle',
        });
      }
      if (opts.local !== false) screenShake = Math.max(screenShake, growing ? 5 : 2.5);
    };
    const applyPlayerScaleTo = (targetScale: number) => {
      if (targetScale === playerScale) return;
      const prevScale = playerScale;
      const newW = Math.max(12, Math.round(30 * targetScale * waterCrouchScale));
      const newH = newW;
      if (gravityDir === 1) player.y -= newH - player.height;
      player.x -= (newW - player.width) / 2;
      player.width = newW;
      player.height = newH;
      playerScale = targetScale;
      scaleCooldown = 0.45;
      playScaleFx(prevScale, targetScale, player.x + player.width / 2, player.y + player.height / 2);
    };
    const isPlayerBoxBlockedBySolids = (
      bx: number,
      by: number,
      bw: number,
      bh: number,
      beatSecNow: number
    ): boolean => {
      const pad = 0.5;
      for (const elem of elements) {
        if (hiddenElementIds.has(elem.id)) continue;
        const dpState = elem.type === 'crumble' ? dynamicPlatformById.get(elem.id) : undefined;
        const isActiveCrumble =
          elem.type === 'crumble' &&
          dpState?.collapseState !== 'broken' &&
          dpState?.collapseState !== 'falling';
        const gpState = elem.type === 'gravitypipe' ? gravityPipeById.get(elem.id) : undefined;
        const isActivePipe = elem.type === 'gravitypipe' && !gpState?.collapsed;
        const tdState = elem.type === 'trapdoor' ? trapdoorById.get(elem.id) : undefined;
        const isClosedTrapdoor = elem.type === 'trapdoor' && tdState?.state !== 'open';
        const isLockedDoor = elem.type === 'lockeddoor' && !unlockedDoorIds.has(elem.id);
        const isClosedBaseDoor =
          elem.type === 'door' &&
          (elem.doorMode || 'toggle') === 'toggle' &&
          !openedDoorIds.has(elem.id);
        const isSolidBeat = elem.type === 'beatblock' && isBeatBlockSolid(elem.beatColor, beatSecNow);
        const isSolidBridge = elem.type === 'bridgeblock' && isBridgeBlockSolid(elem);
        if (
          elem.type === 'ground' ||
          elem.type === 'grass' ||
          elem.type === 'ice' ||
          elem.type === 'slime' ||
          elem.type === 'haybale' ||
          elem.type === 'bouncewall' ||
          elem.type === 'windfan' ||
          elem.type === 'conveyor' ||
          elem.type === 'glassblock' ||
          elem.type === 'metal' ||
          elem.type === 'brick' ||
          elem.type === 'wood' ||
          elem.type === 'stone' ||
          elem.type === 'girder' ||
          elem.type === 'exp_rainbow_bounce' ||
          elem.type === 'exp_surprise_box' ||
          elem.type === 'exp_turbo_ice' ||
          isActiveCrumble ||
          isActivePipe ||
          isClosedTrapdoor ||
          isLockedDoor ||
          isClosedBaseDoor ||
          isSolidBeat ||
          isSolidBridge ||
          Boolean(elem.customImg && elem.behavior === 'solid')
        ) {
          const elemTopY = isActivePipe
            ? elem.y + (gravityDir === 1 ? Math.round((gpState?.bendY || 0) * 0.65) : 0)
            : elem.y;
          if (
            bx + pad < elem.x + elem.width &&
            bx + bw - pad > elem.x &&
            by + pad < elem.y + elem.height &&
            by + bh - pad > elemTopY
          ) {
            return true;
          }
        }
      }
      for (const crate of runtimeCrates) {
        if (crate.broken || hiddenElementIds.has(crate.id)) continue;
        if (
          bx + pad < crate.x + crate.width &&
          bx + bw - pad > crate.x &&
          by + pad < crate.y + crate.height &&
          by + bh - pad > crate.y
        ) {
          return true;
        }
      }
      return false;
    };
    let invisTimer = 0;
    let invisTotalSec = 0;
    let lastInvisHudTenth = -1;
    let morphTimer = 0;
    let morphTotalSec = 0;
    let morphInfinite = false;
    let activeMorphKind: 'chaser' | 'hopper' | 'flyer' | null = null;
    let magnetTimer = 0;
    let magnetTotalSec = 0;
    let slowmoTimer = 0;
    let slowmoTotalSec = 0;
    let phaseTimer = 0;
    let phaseTotalSec = 0;
    let lastExpansionHudKey = '';
    const syncExpansionHud = (force = false) => {
      const key = `${activeMorphKind || ''}|${morphInfinite ? 1 : 0}|${Math.ceil(morphTimer * 10)}|${Math.ceil(magnetTimer * 10)}|${Math.ceil(slowmoTimer * 10)}|${Math.ceil(phaseTimer * 10)}`;
      if (!force && key === lastExpansionHudKey) return;
      lastExpansionHudKey = key;
      if (!activeMorphKind && magnetTimer <= 0 && slowmoTimer <= 0 && phaseTimer <= 0) {
        setExpansionHud(null);
      } else {
        setExpansionHud({
          morphKind: activeMorphKind,
          morphRemaining: morphTimer,
          morphTotal: Math.max(0.5, morphTotalSec),
          morphInfinite,
          magnetRemaining: magnetTimer,
          magnetTotal: Math.max(0.5, magnetTotalSec),
          slowmoRemaining: slowmoTimer,
          slowmoTotal: Math.max(0.5, slowmoTotalSec),
          phaseRemaining: phaseTimer,
          phaseTotal: Math.max(0.5, phaseTotalSec),
        });
      }
    };
    const coinOriginPos = new Map<string, { x: number; y: number }>();
    for (const el of elements) {
      if (el.type === 'coin' || el.type === 'starcoin') {
        coinOriginPos.set(el.id, { x: el.x, y: el.y });
      }
    }
    const restoreUncollectedCoinPositions = (restoreAll = false) => {
      for (const el of elements) {
        if (el.type !== 'coin' && el.type !== 'starcoin') continue;
        const orig = coinOriginPos.get(el.id);
        if (!orig) continue;
        if (
          restoreAll ||
          (el.type === 'coin' && !collectedCoins.has(el.id)) ||
          (el.type === 'starcoin' && !collectedStarCoins.has(el.id))
        ) {
          el.x = orig.x;
          el.y = orig.y;
        }
      }
    };
    const collectedInvisTokens = new Set<string>();
    const collectedShieldOrbs = new Set<string>();
    const collectedExpansionTokens = new Set<string>();
    const openedSurpriseBoxes = new Set<string>();
    let dashRingCooldown = 0;
    let portalCooldown = 0;
    let activePortalLockId: string | null = null;
    let standingOnIce = false;
    let standingOnTurboIce = false;
    let touchingSlime = false;
    let inWater = false;
    let inZeroGZone = false;
    let swimStrokeCooldown = 0;
    let boostMomentumTimer = 0;
    let boostPadCooldown = 0;
    const bounceWallFlash = new Map<string, number>();
    const slimeWobbleMap = new Map<string, SlimeWaveImpact>();
    const particleEmitterAccumMap = new Map<string, number>();
    const toggledSwitchColors = new Set<string>();
    const activeSwitchStepIds = new Set<string>();
    const bumperFlashMap = new Map<string, number>();
    const bumperCooldownMap = new Map<string, number>();
    const hiddenElementIds = new Set<string>();
    const firedTriggerIds = new Set<string>();
    const activeTriggerOverlapIds = new Set<string>();
    const activeTriggerBlockOverlapIds = new Set<string>();
    let gameStartTriggersFired = false;
    const spawnerStateMap = new Map<
      string,
      { elapsedSec: number; timerSec: number; spawnedCount: number }
    >();
    let spawnedEnemySeq = 0;

    const spawnEnemyFromSource = (
      kindRaw: string | undefined,
      centerX: number,
      centerY: number,
      countRaw = 1,
      sourceSpawnerId?: string
    ) => {
      if (sourceSpawnerId && permanentlyClearedSpawnKillers.has(`spawner:${sourceSpawnerId}`)) {
        return;
      }
      const validKinds: RuntimeEnemy['kind'][] = [
        'chaser',
        'hopper',
        'flyer',
        'turret',
        'shieldguard',
        'spider',
        'spikeball',
        'boss',
        'dragonegg',
        'dragon',
      ];
      const kind: RuntimeEnemy['kind'] = validKinds.includes(
        kindRaw as RuntimeEnemy['kind']
      )
        ? (kindRaw as RuntimeEnemy['kind'])
        : 'chaser';
      const count = Math.max(1, Math.min(100, Math.round(countRaw)));
      const ew =
        kind === 'boss'
          ? 64
          : kind === 'dragon'
          ? 44
          : kind === 'dragonegg'
          ? 38
          : kind === 'flyer' || kind === 'shieldguard'
          ? 34
          : kind === 'turret'
          ? 32
          : 30;
      const eh =
        kind === 'boss'
          ? 64
          : kind === 'dragon'
          ? 38
          : kind === 'dragonegg'
          ? 44
          : kind === 'flyer'
          ? 26
          : kind === 'turret' || kind === 'shieldguard'
          ? 34
          : 30;
      const baseHp = getEnemyBaseHp(kind);

      for (let i = 0; i < count; i++) {
        if (runtimeEnemies.length >= 160) break;
        spawnedEnemySeq += 1;
        const spreadIdx = count > 1 ? i - (count - 1) / 2 : 0;
        const sx = centerX - ew / 2 + spreadIdx * 18;
        const sy = centerY - eh / 2 - (count > 1 ? (i % 3) * 6 : 0);
        const newId = `spawned_${spawnedEnemySeq}_${kind}`;
        const breathPick: DragonBreathType | undefined =
          kind === 'dragon'
            ? (['ice', 'fire', 'rock'][Math.floor(Math.random() * 3)] as DragonBreathType)
            : undefined;
        runtimeEnemies.push({
          id: newId,
          kind,
          initialKind: kind,
          initialX: sx,
          initialY: sy,
          x: sx,
          y: sy,
          width: ew,
          height: eh,
          baseWidth: ew,
          baseHeight: eh,
          scaleFactor: 1,
          scaleCooldownMs: 0,
          vx: kind === 'spikeball' ? 2.8 : 0,
          vy: 0,
          facing: 'left',
          chaseSpeed: kind === 'spikeball' ? 2.8 : kind === 'boss' ? 2.2 : kind === 'shieldguard' ? 1.9 : 2.4,
          patrolRange: kind === 'boss' ? 200 : 140,
          detectionRange: kind === 'boss' ? 460 : kind === 'dragonegg' || kind === 'dragon' ? 440 : kind === 'spider' ? 320 : 380,
          fireIntervalMs: kind === 'boss' ? 2200 : kind === 'dragonegg' || kind === 'dragon' ? 2000 : 1800,
          fireCooldownMs: 900,
          hopCooldownMs: 450,
          aimAngle: Math.PI,
          spinAngle: 0,
          patrolStartX: sx,
          isAlert: false,
          isSquished: false,
          squishTimer: 0,
          walkTimer: 0,
          guardTurnLockMs: 0,
          guardShieldFlashMs: 0,
          spiderState: kind === 'spider' ? 'ceiling_hidden' : undefined,
          spiderCeilingY: sy,
          spiderLatchedTimerSec: 0,
          spiderEscapePresses: 0,
          spiderAnchorResolved: false,
          isGrounded: false,
          hp: baseHp,
          maxHp: baseHp,
          hitFlashTimer: 0,
          hasKey: false,
          sourceSpawnerId,
          dragonHatchSec: kind === 'dragonegg' ? 4 : undefined,
          dragonTimerSec: 0,
          dragonPreferredBreath: 'random',
          dragonBreath: breathPick,
        });
        if (localMpRef.current && isHostRef.current) {
          mpSend({
            k: 'spawn_enemy',
            id: newId,
            kind,
            x: Math.round(sx),
            y: Math.round(sy),
            sid: sourceSpawnerId || '',
            br: breathPick || 'random',
          });
        }
      }

      for (let p = 0; p < 12; p++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * 3.4;
        particles.push({
          x: centerX,
          y: centerY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color: p % 2 === 0 ? '#f87171' : '#fde047',
          size: 3 + Math.random() * 2,
          alpha: 0.9,
          life: 0,
          maxLife: 20,
          shape: 'spark',
        });
      }
    };

    const executeTriggerElement = (elem: LevelElement) => {
      const outputs =
        elem.triggerOutputs && elem.triggerOutputs.length > 0
          ? elem.triggerOutputs
          : [];
      for (const out of outputs) {
        if (out.action === 'say') {
          if (out.text) {
            showPluginToast(out.text);
          }
        } else if (out.action === 'spawn') {
          spawnEnemyFromSource(
            out.spawnEnemyType || 'chaser',
            elem.x + elem.width / 2,
            elem.y + elem.height / 2,
            out.spawnCount ?? 1
          );
        } else if (out.action === 'delete' && out.targetElementId) {
          if (!hiddenElementIds.has(out.targetElementId)) {
            hiddenElementIds.add(out.targetElementId);
            for (let i = runtimeEnemies.length - 1; i >= 0; i--) {
              if (runtimeEnemies[i].id === out.targetElementId) {
                runtimeEnemies.splice(i, 1);
              }
            }
            const targetEl = elements.find((e) => e.id === out.targetElementId);
            if (targetEl) {
              const tx = targetEl.x + targetEl.width / 2;
              const ty = targetEl.y + targetEl.height / 2;
              for (let p = 0; p < 14; p++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.5 + Math.random() * 3.6;
                particles.push({
                  x: tx,
                  y: ty,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  color: p % 2 === 0 ? '#e2e8f0' : '#38bdf8',
                  size: 3 + Math.random() * 2.5,
                  alpha: 0.9,
                  life: 0,
                  maxLife: 22,
                  shape: 'spark',
                });
              }
            }
          }
        } else if (out.action === 'music') {
          if (controlScheme !== 'arrows') {
            const nextMusic: MapMusicConfig = out.music || { source: 'none' };
            const nextSig = getMusicSig(nextMusic);
            if (
              activeMusicSignatureRef.current !== nextSig ||
              (nextMusic.source !== 'none' && !musicPlayer.isPlaying())
            ) {
              activeMusicSignatureRef.current = nextSig;
              musicPlayer.playMapMusic(nextMusic);
            }
          }
        }
      }
    };

    const resetTriggersAndSpawnersState = () => {
      hiddenElementIds.clear();
      permanentlyClearedSpawnKillers.forEach((key) => {
        if (key.startsWith('spawner:')) hiddenElementIds.add(key.slice('spawner:'.length));
        else if (key.startsWith('plugin:')) hiddenElementIds.add(key.slice('plugin:'.length));
        else if (key.startsWith('hazard:')) hiddenElementIds.add(key.slice('hazard:'.length));
      });
      firedTriggerIds.clear();
      activeTriggerOverlapIds.clear();
      activeTriggerBlockOverlapIds.clear();
      gameStartTriggersFired = false;
      spawnerStateMap.clear();
      if (controlScheme !== 'arrows') {
        const origMusic = mapMusicRef.current;
        const origSig = getMusicSig(origMusic);
        if (activeMusicSignatureRef.current !== origSig) {
          activeMusicSignatureRef.current = origSig;
          musicPlayer.playMapMusic(origMusic);
        }
      }
    };

    let logicWiringRt = createLogicWiringRuntime(elements);

    const isBridgeBlockSolid = (elem: LevelElement): boolean => {
      const startsOpen = elem.bridgeDefaultOpen !== false;
      if (logicWiringRt.wiredTargetIds.has(elem.id)) {
        const sig = evaluateLogicTargetSignal(logicWiringRt, elem);
        return startsOpen ? sig : !sig;
      }
      const c = resolveBeatColor(elem.switchColor);
      const switchedOn = toggledSwitchColors.has(c);
      return startsOpen ? switchedOn : !switchedOn;
    };

    interface ChestRainCoin {
      id: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      radius: number;
      collected: boolean;
      ageSec: number;
      phase: number;
    }
    const openedChestIds = new Set<string>();
    const chestRainCoins: ChestRainCoin[] = [];

    const collectedKeyIds = new Set<string>();
    const unlockedDoorIds = new Set<string>();
    const doorUnlockAnim = new Map<string, number>();
    const heldKeysByColor: Record<KeyColor, number> = {
      gold: 0,
      red: 0,
      blue: 0,
      green: 0,
      purple: 0,
      treasure: 0,
    };
    let lastDoorNoticeTime = 0;

    const syncKeyHud = () => {
      setHeldKeysHud({ ...heldKeysByColor });
    };

    const resetKeysAndDoorsState = () => {
      collectedKeyIds.clear();
      unlockedDoorIds.clear();
      doorUnlockAnim.clear();
      openedChestIds.clear();
      chestRainCoins.length = 0;
      heldKeysByColor.gold = 0;
      heldKeysByColor.red = 0;
      heldKeysByColor.blue = 0;
      heldKeysByColor.green = 0;
      heldKeysByColor.purple = 0;
      heldKeysByColor.treasure = 0;
      syncKeyHud();
      setDoorLockedNotice(null);
    };

    // Base-game Door, Cubio NPC, AI Vehicles, & Train State
    const openedDoorIds = new Set<string>();
    const npcRuntimeState = new Map<
      string,
      {
        x: number;
        y: number;
        initialX: number;
        initialY: number;
        vy: number;
        dir: 1 | -1;
        pauseTimer: number;
        isMoving: boolean;
        onGround: boolean;
      }
    >();
    const vehicleRuntimeState = new Map<
      string,
      {
        x: number;
        y: number;
        initialX: number;
        initialY: number;
        prevX: number;
        dir: 1 | -1;
        wheelPhase: number;
        trainPhase: 'waiting' | 'warning' | 'active';
        trainTimerMs: number;
        hornPlayed: boolean;
      }
    >();
    let standingVehicleId: string | null = null;

    const getAttachedTracksForTrain = (trainElem: LevelElement, initX: number, initY: number): LevelElement[] => {
      const allTracks = elements.filter(
        (el) => el.type === 'car_train_track' && !hiddenElementIds.has(el.id)
      );
      if (allTracks.length === 0) return [];
      const trainBottom = initY + trainElem.height;
      const trainCx = initX + trainElem.width / 2;
      const attached = new Map<string, LevelElement>();
      for (const tr of allTracks) {
        const trCx = tr.x + tr.width / 2;
        if (Math.abs(tr.y - trainBottom) <= 88 && Math.abs(trCx - trainCx) <= 520) {
          attached.set(tr.id, tr);
        }
      }
      if (attached.size === 0) return [];
      let expanded = true;
      while (expanded) {
        expanded = false;
        const current = Array.from(attached.values());
        for (const tr of allTracks) {
          if (attached.has(tr.id)) continue;
          const nearAny = current.some((cur) => {
            const xGap = Math.max(0, tr.x - (cur.x + cur.width), cur.x - (tr.x + tr.width));
            const yDiff = Math.abs(tr.y - cur.y);
            return xGap <= 96 && yDiff <= 64;
          });
          if (nearAny) {
            attached.set(tr.id, tr);
            expanded = true;
          }
        }
      }
      return Array.from(attached.values()).sort((a, b) => a.x - b.x);
    };

    const sampleTrainTrackY = (tracks: LevelElement[], centerX: number, fallbackY: number): number => {
      if (tracks.length === 0) return fallbackY;
      for (const tr of tracks) {
        if (centerX >= tr.x && centerX <= tr.x + tr.width) {
          return tr.y;
        }
      }
      let leftSeg: LevelElement | null = null;
      let rightSeg: LevelElement | null = null;
      for (const tr of tracks) {
        if (tr.x + tr.width < centerX) leftSeg = tr;
        else if (!rightSeg && tr.x > centerX) rightSeg = tr;
      }
      if (leftSeg && rightSeg) {
        const span = Math.max(1, rightSeg.x - (leftSeg.x + leftSeg.width));
        const t = Math.max(0, Math.min(1, (centerX - (leftSeg.x + leftSeg.width)) / span));
        return leftSeg.y + (rightSeg.y - leftSeg.y) * t;
      }
      return (leftSeg || rightSeg || tracks[0]).y;
    };

    const resetV5ElementsState = () => {
      openedDoorIds.clear();
      logicWiringRt = createLogicWiringRuntime(elements);
      npcRuntimeState.clear();
      vehicleRuntimeState.clear();
      standingVehicleId = null;
      for (const el of elements) {
        if (el.type === 'door' && el.doorOpen) {
          openedDoorIds.add(el.id);
        } else if (el.type === 'cubio_npc') {
          npcRuntimeState.set(el.id, {
            x: el.x,
            y: el.y,
            initialX: el.x,
            initialY: el.y,
            vy: 0,
            dir: 1,
            pauseTimer: 0.6,
            isMoving: false,
            onGround: false,
          });
        } else if (
          el.type === 'npc_car' ||
          el.type === 'car_truck' ||
          el.type === 'car_sportscar' ||
          el.type === 'car_bus' ||
          el.type === 'car_train'
        ) {
          const initDir: 1 | -1 = el.vehicleDir === 'left' ? -1 : 1;
          vehicleRuntimeState.set(el.id, {
            x: el.x,
            y: el.y,
            initialX: el.x,
            initialY: el.y,
            prevX: el.x,
            dir: initDir,
            wheelPhase: 0,
            trainPhase: 'waiting',
            trainTimerMs: 1400,
            hornPlayed: false,
          });
        }
      }
      if (nearbyInteractionRef.current !== null) {
        setNearbyInteraction(null);
      }
    };
    resetV5ElementsState();

    spiderEscapeHandlerRef.current = () => {
      if (player.dead || gameCleared || showConsolePauseMenuRef.current) return false;
      const latched = runtimeEnemies.find(
        (en) => !en.isSquished && en.kind === 'spider' && en.spiderState === 'latched'
      );
      if (!latched) return false;
      latched.spiderEscapePresses = (latched.spiderEscapePresses ?? 0) + 1;
      screenShake = 3.5;
      sounds.playClick();
      const px = player.x + player.width / 2;
      const py = player.y;
      for (let s = 0; s < 5; s++) {
        particles.push({
          x: px + (Math.random() - 0.5) * 14,
          y: py,
          vx: (Math.random() - 0.5) * 4.5,
          vy: -1.5 - Math.random() * 2.5,
          color: '#e9d5ff',
          size: 2.5 + Math.random() * 1.8,
          alpha: 1,
          life: 0,
          maxLife: 14,
        });
      }
      if (latched.spiderEscapePresses >= 5) {
        latched.spiderState = 'reeling';
        latched.spiderLatchedTimerSec = 0;
        latched.spiderEscapePresses = 0;
        latched.isSquished = true;
        latched.squishTimer = 45;
        latched.hp = 0;
        latched.vx = 0;
        latched.vy = 0;
        player.vy = Math.min(player.vy, -4.2 * gravityDir);
        spawnDeathParticles(latched.x + latched.width / 2, latched.y + latched.height / 2, '#a855f7');
        sounds.playJump();
        if (latched.hasKey) {
          heldKeysByColor.treasure = (heldKeysByColor.treasure || 0) + 1;
          syncKeyHud();
          sounds.playKey();
        }
        setSpiderStruggleHud(null);
      } else {
        setSpiderStruggleHud({
          presses: latched.spiderEscapePresses,
          maxPresses: 5,
          remainingSec: Math.max(0, latched.spiderLatchedTimerSec ?? 2.0),
        });
      }
      return true;
    };

    triggerInteractionRef.current = () => {
      if (player.dead || gameCleared || showConsolePauseMenuRef.current) return;
      const nearby = nearbyInteractionRef.current;
      if (!nearby) return;
      const elem = elements.find((el) => el.id === nearby.elemId && !hiddenElementIds.has(el.id));
      if (!elem) return;

      if (elem.type === 'lever') {
        const nowOn = toggleLeverInRuntime(logicWiringRt, elem.id);
        sounds.playSwitchToggle();
        const nextLabel = nowOn ? 'Flip Lever OFF' : 'Flip Lever ON';
        setNearbyInteraction({ kind: 'lever', elemId: elem.id, label: nextLabel });
        return;
      }

      if (elem.type === 'door') {
        const mode = elem.doorMode || 'toggle';
        if (mode === 'warp') {
          const channel = elem.doorChannel || 'A';
          const matches = elements.filter(
            (el) =>
              el.type === 'door' &&
              (el.doorMode || 'toggle') === 'warp' &&
              (el.doorChannel || 'A') === channel &&
              !hiddenElementIds.has(el.id)
          );
          if (matches.length >= 2) {
            const idx = matches.findIndex((m) => m.id === elem.id);
            const target = matches[(idx + 1) % matches.length];
            const color = elem.doorColor || '#38bdf8';
            spawnPortalRingFx(elem, color);
            player.x = target.x + target.width / 2 - player.width / 2;
            player.y = target.y + target.height - player.height;
            player.vx = 0;
            player.vy = 0;
            for (const pet of runtimePets) {
              if (pet.recoverTimerMs > 0) continue;
              pet.x = player.x + (pet.slotIndex === 0 ? -24 : 24);
              pet.y = player.y - 12;
            }
            sounds.playPortalWarp();
            spawnPortalRingFx(target, color);
          }
          return;
        }

        const isOpen = openedDoorIds.has(elem.id);
        if (isOpen) {
          const insideDoor =
            player.x + 2 < elem.x + elem.width &&
            player.x + player.width - 2 > elem.x &&
            player.y + 2 < elem.y + elem.height &&
            player.y + player.height - 2 > elem.y;
          if (!insideDoor) {
            openedDoorIds.delete(elem.id);
            sounds.playDoorToggle(false);
          }
        } else {
          openedDoorIds.add(elem.id);
          sounds.playDoorToggle(true);
        }
        return;
      }

      if (elem.type === 'cubio_npc') {
        if (activeNpcChatRef.current) {
          closeNpcChat();
          return;
        }
        const npcName = (elem.npcName || '').trim() || 'Alex';
        const speakPref = elem.npcVoiceEnabled !== false;
        const nearbyMechanics = Array.from(
          new Set(
            elements
              .filter((e) => !hiddenElementIds.has(e.id))
              .map((e) => e.type)
              .filter((t) =>
                [
                  'car_train',
                  'npc_car',
                  'car_truck',
                  'car_sportscar',
                  'car_bus',
                  'door',
                  'spring',
                  'gravityflip',
                  'lockeddoor',
                  'portal',
                  'coinvault',
                ].includes(t)
              )
          )
        );
        const runElapsedSec = Math.max(0, Math.round(simElapsedMs * 0.001));
        sounds.playClick();
        setActiveNpcChat({
          elem,
          npcName,
          messages: [],
          input: '',
          loading: true,
          listening: false,
          speakReplies: speakPref,
        });
        void askCubioNpcAi({
          npcName,
          npcPrompt: elem.npcPrompt,
          autoMode: elem.npcAutoMode,
          playerName: avatarRef.current.name || 'friend',
          mapTitle: liveMapRef.current.title,
          mapTheme: liveMapRef.current.theme,
          mapDifficulty: liveMapRef.current.difficulty,
          coinsCollected: coinsEarned,
          coinsTotal: coinCount,
          deaths: currentDeaths,
          elapsedSec: runElapsedSec,
          nearbyMechanics,
          mapSummary: buildNpcMapSummary(liveMapRef.current, elem),
          playerMessage: '__greeting__',
          history: [],
        })
          .then((res) => {
            setActiveNpcChat((prev) => {
              if (!prev || prev.elem.id !== elem.id) return prev;
              if (prev.speakReplies) {
                speakNpcReply(res.reply, npcName);
              }
              return {
                ...prev,
                loading: false,
                messages: [{ role: 'npc', text: res.reply }],
              };
            });
          })
          .catch(() => {
            const greet = `Hey ${avatarRef.current.name || 'friend'}! Glad you stopped by — how's the run going?`;
            setActiveNpcChat((prev) => {
              if (!prev || prev.elem.id !== elem.id) return prev;
              if (prev.speakReplies) {
                speakNpcReply(greet, npcName);
              }
              return {
                ...prev,
                loading: false,
                messages: [
                  {
                    role: 'npc',
                    text: greet,
                  },
                ],
              };
            });
          });
      }
    };

    // Clean Reset to Starting Point (Never freezes, restarts clock and player physics)
    const resetToStart = () => {
      gameCleared = false;
      player.dead = false;
      player.deathTimer = 0;
      player.x = initialSpawnX;
      player.y = initialSpawnY;
      player.width = 30;
      player.height = 30;
      player.vx = 0;
      player.vy = 0;
      player.isGrounded = false;
      player.squashX = 1;
      player.squashY = 1;
      gravityDir = 1;
      gravityFlipCooldown = 0;
      playerScale = 1;
      waterCrouchScale = 1;
      scaleCooldown = 0;
      invisTimer = 0;
      invisTotalSec = 0;
      lastInvisHudTenth = -1;
      morphTimer = 0;
      morphTotalSec = 0;
      morphInfinite = false;
      activeMorphKind = null;
      magnetTimer = 0;
      magnetTotalSec = 0;
      slowmoTimer = 0;
      slowmoTotalSec = 0;
      phaseTimer = 0;
      phaseTotalSec = 0;
      collectedInvisTokens.clear();
      collectedExpansionTokens.clear();
      openedSurpriseBoxes.clear();
      restoreUncollectedCoinPositions(true);
      setInvisHud(null);
      syncExpansionHud(true);
      portalCooldown = 0;
      activePortalLockId = null;
      portalWarpRings.length = 0;
      standingOnIce = false;
      standingOnTurboIce = false;
      touchingSlime = false;
      inWater = false;
      inZeroGZone = false;
      swimStrokeCooldown = 0;
      boostMomentumTimer = 0;
      boostPadCooldown = 0;
      bounceWallFlash.clear();
      slimeWobbleMap.clear();
      toggledSwitchColors.clear();
      activeSwitchStepIds.clear();
      bumperFlashMap.clear();
      bumperCooldownMap.clear();
      respawnX = initialSpawnX;
      respawnY = initialSpawnY;
      for (let ei = 0; ei < arExtraPlayersRef.current.length; ei += 1) {
        const ep = arExtraPlayersRef.current[ei];
        ep.x = initialSpawnX + (ei + 1) * 34;
        ep.y = initialSpawnY;
        ep.vx = 0;
        ep.vy = 0;
        ep.isGrounded = false;
        ep.squashX = 1;
        ep.squashY = 1;
        ep.prevJumpSeq = arAllInputRefs.current[ei + 1].current.jumpSeq;
        ep.initialized = true;
      }
      prevArJumpSeqRef.current = arInputRef.current.jumpSeq;
      const resetWorldScale = getWorldScale();
      camera.x = player.x - (canvas.width / resetWorldScale) * 0.42;
      camera.y = player.y - (canvas.height / resetWorldScale) * 0.56;
      collectedCoins.clear();
      coinsEarned = 0;
      wasVaultUnlocked = coinCount === 0;
      setCoinsCollected(0);
      collectedStarCoins.clear();
      setStarCoinsCollected(0);
      setVaultLockedNotice(null);
      setVaultJustUnlocked(false);
      setPluginNotice(null);
      resetKeysAndDoorsState();
      reachedCheckpoints.clear();
      spawnCampingKills.clear();
      permanentlyClearedSpawnKillers.clear();
      timeSinceSpawnSec = 0;
      respawnGraceTimer = 0;
      resetDynamicPlatformsState();
      resetCratesState();
      resetSawbladesState();
      resetEnemiesState();
      resetTriggersAndSpawnersState();
      resetV5ElementsState();
      resetPluginsState();
      resetPetsState();
      simElapsedMs = 0;
      pauseStartedAt = null;
      currentDeaths = 0;
      setDeaths(0);
      sounds.playJump();
      if (timerDisplayRef.current) {
        timerDisplayRef.current.textContent =
          activeGameMode === 'speed_trial' ? formattedTime(speedLimitMs) : '0.00s';
      }
    };

    localResetRef.current = resetToStart;
    if (aiLabConfigRef.current?.resetPlayerRef) {
      aiLabConfigRef.current.resetPlayerRef.current = resetToStart;
    }
    if (aiLabConfigRef.current?.resetWorldRef) {
      aiLabConfigRef.current.resetWorldRef.current = () => {
        resetDynamicPlatformsState();
        resetSawbladesState();
        resetEnemiesState();
        resetV5ElementsState();
      };
    }
    if (aiLabConfigRef.current?.toggleLeverRef) {
      aiLabConfigRef.current.toggleLeverRef.current = (leverId: string) => {
        const el = elements.find((e) => e.id === leverId && e.type === 'lever');
        if (!el) return false;
        const nowOn = toggleLeverInRuntime(logicWiringRt, leverId);
        return nowOn;
      };
    }

    const handleRestartEvent = () => {
      if (aiLabConfigRef.current?.hideNormalPlayer) return;
      resetToStart();
    };
    window.addEventListener('cag_restart_level', handleRestartEvent);

    // Keyboard handlers (supports custom remappings in single-screen mode and isolated 'wasd' vs 'arrows' for 2P Split Screen)
    const activePluginKeys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (aiLabConfigRef.current?.hideNormalPlayer) return;
      const code = e.code;
      const scheme = controlSchemeRef.current;
      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        !!target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (activeNpcChatRef.current) {
        if (code === 'Escape') {
          e.preventDefault();
          closeNpcChat();
        }
        return;
      }

      if (isTypingTarget || isInputCaptureActive()) return;
      idleSecondsRef.current = 0;
      sleepZSpawnAccumRef.current = 0;
      sleepZParticlesRef.current = [];
      activePluginKeys.add(code);

      if (code === 'KeyE' && !e.repeat && !showConsolePauseMenuRef.current) {
        if (spiderEscapeHandlerRef.current?.()) {
          e.preventDefault();
          return;
        }
        if (nearbyInteractionRef.current) {
          e.preventDefault();
          triggerInteractionRef.current?.();
          return;
        }
      }

      if (scheme === 'all') {
        const kb = controlBindingsRef.current.keyboard;
        const isPauseKey =
          kb.pause.includes(code) ||
          (kb.pause.includes('KeyP') && (e.key === 'p' || e.key === 'P'));
        if (isPauseKey && !e.repeat) {
          if (!gameCleared || showConsolePauseMenuRef.current) {
            e.preventDefault();
            sounds.playClick();
            setShowConsolePauseMenu((prev) => {
              const next = !prev;
              if (next) {
                setPauseMenuTab('main');
                setPauseSettingsSection('general');
              }
              return next;
            });
          }
          return;
        }

        if (code === 'Escape') {
          if (!disableEscapeExit) {
            onExitRef.current();
          }
          return;
        }

        if (code === 'KeyB' && !e.repeat && isEditorPlaytest && !showConsolePauseMenuRef.current) {
          e.preventDefault();
          sounds.playClick();
          onExitRef.current();
          return;
        }

        if (showConsolePauseMenuRef.current) {
          return;
        }

        const controllingPet =
          petControlSlotRef.current !== null &&
          equippedPetsRef.current.length > 0 &&
          petControlSlotRef.current < equippedPetsRef.current.length;

        if (controllingPet) {
          const isPetArrow =
            code === 'ArrowLeft' ||
            code === 'ArrowRight' ||
            code === 'ArrowUp' ||
            code === 'ArrowDown';
          if (isPetArrow) {
            e.preventDefault();
          }
          if (!isPetArrow && kb.moveLeft.includes(code)) inputRef.current.left = true;
          if (!isPetArrow && kb.moveRight.includes(code)) inputRef.current.right = true;
          if (!isPetArrow && kb.jump.includes(code)) {
            if (code === 'Space') e.preventDefault();
            if (!inputRef.current.up) {
              inputRef.current.jumpPressed = true;
            }
            inputRef.current.up = true;
          }
          if (!isPetArrow && kb.moveDown.includes(code)) inputRef.current.down = true;

          if (code === 'ArrowLeft') petInputRef.current.left = true;
          if (code === 'ArrowRight') petInputRef.current.right = true;
          if (code === 'ArrowUp') petInputRef.current.up = true;
          if (code === 'ArrowDown') petInputRef.current.down = true;
          if (code === 'Slash' || code === 'ShiftRight') {
            petInputRef.current.attackPressed = true;
          }
        } else {
          if (
            code === 'ArrowLeft' ||
            code === 'ArrowRight' ||
            code === 'ArrowUp' ||
            code === 'ArrowDown' ||
            code === 'Space'
          ) {
            if (
              kb.moveLeft.includes(code) ||
              kb.moveRight.includes(code) ||
              kb.jump.includes(code) ||
              kb.moveDown.includes(code)
            ) {
              e.preventDefault();
            }
          }
          if (kb.moveLeft.includes(code)) {
            inputRef.current.left = true;
          }
          if (kb.moveRight.includes(code)) {
            inputRef.current.right = true;
          }
          if (kb.jump.includes(code)) {
            if (!inputRef.current.up) {
              inputRef.current.jumpPressed = true;
            }
            inputRef.current.up = true;
          }
          if (kb.moveDown.includes(code)) {
            inputRef.current.down = true;
          }
        }
        if (kb.restart.includes(code) && !e.repeat) {
          resetToStart();
        }
        if (kb.mute.includes(code) && !e.repeat) {
          handleToggleMute();
        }
        if (
          !disableKShortcut &&
          !e.repeat &&
          (kb.nextMap.includes(code) || (kb.nextMap.includes('KeyK') && (e.key === 'k' || e.key === 'K'))) &&
          !isVerificationMode &&
          onPlayAnotherRef.current
        ) {
          sounds.playClick();
          onPlayAnotherRef.current();
        }
      } else if (scheme === 'wasd') {
        if (code === 'KeyA') inputRef.current.left = true;
        if (code === 'KeyD') inputRef.current.right = true;
        if (code === 'KeyW') {
          if (!inputRef.current.up) {
            inputRef.current.jumpPressed = true;
          }
          inputRef.current.up = true;
        }
        if (code === 'KeyS') inputRef.current.down = true;
      } else if (scheme === 'arrows') {
        if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown') {
          e.preventDefault();
        }
        if (code === 'ArrowLeft') inputRef.current.left = true;
        if (code === 'ArrowRight') inputRef.current.right = true;
        if (code === 'ArrowUp') {
          if (!inputRef.current.up) {
            inputRef.current.jumpPressed = true;
          }
          inputRef.current.up = true;
        }
        if (code === 'ArrowDown') inputRef.current.down = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      activePluginKeys.delete(code);
      const scheme = controlSchemeRef.current;

      if (scheme === 'all') {
        const kb = controlBindingsRef.current.keyboard;
        const controllingPet =
          petControlSlotRef.current !== null &&
          equippedPetsRef.current.length > 0 &&
          petControlSlotRef.current < equippedPetsRef.current.length;

        if (controllingPet) {
          const isPetArrow =
            code === 'ArrowLeft' ||
            code === 'ArrowRight' ||
            code === 'ArrowUp' ||
            code === 'ArrowDown';
          if (!isPetArrow && kb.moveLeft.includes(code)) inputRef.current.left = false;
          if (!isPetArrow && kb.moveRight.includes(code)) inputRef.current.right = false;
          if (!isPetArrow && kb.jump.includes(code)) {
            inputRef.current.up = false;
            if (player.vy * gravityDir < -3) {
              player.vy *= 0.45;
            }
          }
          if (!isPetArrow && kb.moveDown.includes(code)) inputRef.current.down = false;

          if (code === 'ArrowLeft') petInputRef.current.left = false;
          if (code === 'ArrowRight') petInputRef.current.right = false;
          if (code === 'ArrowUp') petInputRef.current.up = false;
          if (code === 'ArrowDown') petInputRef.current.down = false;
        } else {
          if (kb.moveLeft.includes(code)) inputRef.current.left = false;
          if (kb.moveRight.includes(code)) inputRef.current.right = false;
          if (kb.jump.includes(code)) {
            inputRef.current.up = false;
            if (player.vy * gravityDir < -3) {
              player.vy *= 0.45;
            }
          }
          if (kb.moveDown.includes(code)) inputRef.current.down = false;
        }
      } else if (scheme === 'wasd') {
        if (code === 'KeyA') inputRef.current.left = false;
        if (code === 'KeyD') inputRef.current.right = false;
        if (code === 'KeyW') {
          inputRef.current.up = false;
          if (player.vy * gravityDir < -3) {
            player.vy *= 0.45;
          }
        }
        if (code === 'KeyS') inputRef.current.down = false;
      } else if (scheme === 'arrows') {
        if (code === 'ArrowLeft') inputRef.current.left = false;
        if (code === 'ArrowRight') inputRef.current.right = false;
        if (code === 'ArrowUp') {
          inputRef.current.up = false;
          if (player.vy * gravityDir < -3) {
            player.vy *= 0.45;
          }
        }
        if (code === 'ArrowDown') inputRef.current.down = false;
      }
    };

    const onBlur = () => {
      activePluginKeys.clear();
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.up = false;
      inputRef.current.down = false;
      inputRef.current.jumpPressed = false;
      petInputRef.current.left = false;
      petInputRef.current.right = false;
      petInputRef.current.up = false;
      petInputRef.current.down = false;
      petInputRef.current.attackPressed = false;
      resetMobileJoystick();
      resetTouchJump();
    };

    const pointerWorld = { x: player.x, y: player.y };
    const onCanvasPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const sc = Math.max(0.25, getWorldScale());
        pointerWorld.x = camera.x + ((e.clientX - rect.left) / rect.width) * (canvas.width / sc);
        pointerWorld.y = camera.y + ((e.clientY - rect.top) / rect.height) * (canvas.height / sc);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointermove', onCanvasPointerMove);

    // Broadcast initial spawn position immediately so peer sees us right away
    if (partyRef.current) {
      updatePlayerPosition(partyRef.current.id, isHostRef.current, {
        scale: playerScale,
        x: Math.round(respawnX),
        y: Math.round(respawnY),
        vx: 0,
        vy: 0,
        faceRight: true,
        isDead: false,
        finished: false,
        updatedAt: Date.now(),
      });
    } else if (isCollabPlaytestRef.current && liveMap.id) {
      sendCollabCursor(liveMap.id, avatarRef.current, respawnX, respawnY, undefined, {
        mode: 'verifying',
        facing: 'right',
        isDead: false,
      });
    }

    // Particle Spawner
    const spawnDeathParticles = (x: number, y: number, color: string) => {
      for (let i = 0; i < 28; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 6;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          color,
          size: 4 + Math.random() * 5,
          alpha: 1,
          life: 0,
          maxLife: 25 + Math.random() * 20,
        });
      }
    };

    const spawnLandDust = (x: number, y: number) => {
      for (let i = 0; i < 6; i++) {
        particles.push({
          x: x + (Math.random() - 0.5) * 20,
          y: gravityDir === 1 ? y + player.height : y,
          vx: (Math.random() - 0.5) * 3,
          vy: gravityDir === 1 ? -Math.random() * 1.5 : Math.random() * 1.5,
          color: '#cbd5e1',
          size: 3 + Math.random() * 3,
          alpha: 0.8,
          life: 0,
          maxLife: 15,
        });
      }
    };

    let lastPositionSyncTime = 0;
    let hasArrivedAtFlag = false;
    let flagFinishTimeMs: number | undefined = undefined;
    let prevGamepadJump = false;
    let prevGamepadRestart = false;
    let prevGamepadMute = false;
    let prevGamepadNextMap = false;

    // =========================================================================
    // Advanced Plugins Live Runtime Execution Engine (Coroutines & Events)
    // =========================================================================
    let gravityScale = 1;
    let speedScale = 1;
    let shieldTimer = 0;
    let pluginRunToken = 1;
    let pluginJustJumped = false;
    const frameWaiters: Array<{ resolve: () => void; remainingSec: number; token: number }> = [];

    const advancePluginCoroutines = (dtSec: number) => {
      for (let i = frameWaiters.length - 1; i >= 0; i--) {
        const w = frameWaiters[i];
        if (w.token !== pluginRunToken) {
          frameWaiters.splice(i, 1);
          w.resolve();
          continue;
        }
        w.remainingSec -= dtSec;
        if (w.remainingSec <= 0) {
          frameWaiters.splice(i, 1);
          w.resolve();
        }
      }
    };

    interface PluginInstance {
      elem: LevelElement;
      initialX: number;
      initialY: number;
      visible: boolean;
      varValue: number;
      oscPhase: number;
      directionDeg: number;
      rotationStyle: 'all around' | 'left-right' | "don't rotate";
      touchActive: boolean;
      nearActive: boolean;
      compiled: CompiledPluginProgram;
      api: PluginRuntimeApi;
      onTickBusy: boolean;
      onTouchBusy: boolean;
      onNearBusy: boolean;
      onJumpBusy: boolean;
      handlesDamageInScript?: boolean;
    }

    const pluginInstances: PluginInstance[] = [];
    const pluginInstanceById = new Map<string, PluginInstance>();
    const elementById = new Map<string, LevelElement>();
    for (const el of elements) {
      elementById.set(el.id, el);
    }
    const xmasPaperHandledMap = new Map<string, boolean>();

    const showPluginToast = (msg: string) => {
      const clean = String(msg || '').trim();
      if (!clean) return;
      setPluginNotice(clean);
      if (pluginNoticeTimerRef.current) {
        window.clearTimeout(pluginNoticeTimerRef.current);
      }
      pluginNoticeTimerRef.current = window.setTimeout(() => {
        setPluginNotice(null);
      }, 2600);
    };

    const createPluginApi = (inst: PluginInstance, capturedToken: () => number): PluginRuntimeApi => {
      const isAlive = () => isRunning && capturedToken() === pluginRunToken;
      const nextFrame = () =>
        new Promise<void>((resolve) => {
          if (!isAlive()) {
            resolve();
            return;
          }
          frameWaiters.push({ resolve, remainingSec: 0, token: pluginRunToken });
        });
      const wait = (seconds: number) =>
        new Promise<void>((resolve) => {
          if (!isAlive()) {
            resolve();
            return;
          }
          frameWaiters.push({
            resolve,
            remainingSec: Math.max(0.016, Number(seconds) || 0.1),
            token: pluginRunToken,
          });
        });

      return {
        alive: isAlive,
        nextFrame,
        wait,
        forever: async (body) => {
          let guard = 0;
          while (isAlive() && guard < 100000) {
            guard += 1;
            await body();
            if (!isAlive()) break;
            await nextFrame();
          }
        },
        repeatUntil: async (cond, body) => {
          let guard = 0;
          while (isAlive() && !cond() && guard < 100000) {
            guard += 1;
            await body();
            if (!isAlive()) break;
            await nextFrame();
          }
        },
        touchingPlayer: () =>
          !player.dead &&
          inst.visible &&
          player.x < inst.elem.x + inst.elem.width &&
          player.x + player.width > inst.elem.x &&
          player.y < inst.elem.y + inst.elem.height &&
          player.y + player.height > inst.elem.y,
        playerFalling: () => player.vy * gravityDir > 0.5,
        playerGrounded: () => player.isGrounded,
        distanceToPlayer: () => {
          const px = player.x + player.width / 2;
          const py = player.y + player.height / 2;
          const ix = inst.elem.x + inst.elem.width / 2;
          const iy = inst.elem.y + inst.elem.height / 2;
          return Math.hypot(px - ix, py - iy);
        },
        keyPressed: (keyCode: string) => {
          const k = String(keyCode || 'Space');
          if (k === 'ShiftLeft') {
            return activePluginKeys.has('ShiftLeft') || activePluginKeys.has('ShiftRight');
          }
          return activePluginKeys.has(k);
        },
        stompCheck: () =>
          !player.dead &&
          inst.visible &&
          player.vy * gravityDir > 0.3 &&
          player.x < inst.elem.x + inst.elem.width &&
          player.x + player.width > inst.elem.x &&
          player.y < inst.elem.y + inst.elem.height &&
          player.y + player.height > inst.elem.y &&
          (gravityDir === 1
            ? player.y + player.height - player.vy <= inst.elem.y + Math.max(18, inst.elem.height * 0.55)
            : player.y - player.vy >= inst.elem.y + Math.min(inst.elem.height - 18, inst.elem.height * 0.45)),
        itemX: () => inst.elem.x,
        itemY: () => inst.elem.y,
        itemW: () => inst.elem.width,
        itemH: () => inst.elem.height,
        setPosition: (nx: number, ny: number) => {
          if (Number.isFinite(nx)) inst.elem.x = nx;
          if (Number.isFinite(ny)) inst.elem.y = ny;
        },
        playerX: () => player.x,
        playerY: () => player.y,
        bouncePlayer: (vy?: number) => {
          player.vy = (typeof vy === 'number' && !Number.isNaN(vy) ? vy : -13) * gravityDir;
          player.isGrounded = false;
          player.squashX = 0.7;
          player.squashY = 1.35;
        },
        coins: () => coinsEarned,
        timer: () => Math.max(0, simElapsedMs / 1000),
        isVisible: () => inst.visible,
        getVar: () => inst.varValue,
        setVar: (val: number) => {
          inst.varValue = Number(val) || 0;
        },
        changeVar: (delta: number) => {
          inst.varValue += Number(delta) || 0;
        },
        moveItem: (dx: number, dy: number) => {
          inst.elem.x += Number(dx) || 0;
          inst.elem.y += Number(dy) || 0;
        },
        oscillate: (axis: 'horizontal' | 'vertical', range: number, speed: number) => {
          inst.oscPhase += (Number(speed) || 2) * 0.045;
          const offset = Math.sin(inst.oscPhase) * (Number(range) || 40);
          if (axis === 'horizontal') {
            inst.elem.x = inst.initialX + offset;
          } else {
            inst.elem.y = inst.initialY + offset;
          }
        },
        chasePlayer: (speed: number) => {
          const spd = Math.max(0.2, Math.min(14, Number(speed) || 2.2));
          const px = player.x + player.width / 2;
          const py = player.y + player.height / 2;
          const ix = inst.elem.x + inst.elem.width / 2;
          const iy = inst.elem.y + inst.elem.height / 2;
          const dx = px - ix;
          const dy = py - iy;
          const dist = Math.hypot(dx, dy);
          if (dist > 2) {
            inst.elem.x += (dx / dist) * spd;
            inst.elem.y += (dy / dist) * spd;
          }
        },
        resetPosition: () => {
          inst.elem.x = inst.initialX;
          inst.elem.y = inst.initialY;
        },
        launchPlayer: (vx: number, vy: number) => {
          if (typeof vx === 'number' && !Number.isNaN(vx) && vx !== 0) {
            player.vx = vx;
          }
          player.vy = typeof vy === 'number' && !Number.isNaN(vy) ? vy : -16;
          player.isGrounded = false;
          player.squashX = 0.65;
          player.squashY = 1.4;
        },
        giveCoin: (amount: number) => {
          const add = Math.round(Number(amount) || 1);
          coinsEarned = Math.max(0, coinsEarned + add);
          setCoinsCollected(coinsEarned);
        },
        hurtPlayer: () => {
          triggerDeath('spike', `plugin:${inst.elem.id}`);
        },
        winLevel: () => {
          const currentParty = partyRef.current;
          if (currentParty) {
            if (currentParty.gameMode === 'race') {
              triggerPartyRaceVictory();
            } else if (currentParty.gameMode === 'coop') {
              triggerPartyCoopArrival();
            } else {
              triggerPartyFreeArrival();
            }
          } else {
            triggerVictory();
          }
        },
        setGravity: (scale: number) => {
          gravityScale = Math.max(0.15, Math.min(3.5, Number(scale) || 1));
        },
        setSpeed: (scale: number) => {
          speedScale = Math.max(0.25, Math.min(3.5, Number(scale) || 1));
        },
        grantShield: (seconds: number) => {
          shieldTimer = Math.max(shieldTimer, Math.max(0.5, Number(seconds) || 4));
        },
        spawnParticles: (color: string, count: number) => {
          const n = Math.max(1, Math.min(40, Math.round(Number(count) || 10)));
          const cx = inst.elem.x + inst.elem.width / 2;
          const cy = inst.elem.y + inst.elem.height / 2;
          for (let i = 0; i < n; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.5 + Math.random() * 4.5;
            particles.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1,
              color: color || '#38bdf8',
              size: 3 + Math.random() * 3,
              alpha: 1,
              life: 0,
              maxLife: 22 + Math.random() * 14,
            });
          }
        },
        playSound: (soundName: string) => {
          const s = String(soundName || '').toLowerCase();
          if (s === 'jump') sounds.playJump();
          else if (s === 'spring') sounds.playSpring();
          else if (s === 'checkpoint') sounds.playCheckpoint();
          else if (s === 'victory') sounds.playVictory();
          else if (s === 'hurt' || s === 'spike') sounds.playSpikeDeath();
          else if (s === 'lava') sounds.playLavaDeath();
          else if (s === 'click') sounds.playClick();
          else sounds.playCoin();
        },
        showMessage: (text: string) => {
          showPluginToast(text);
        },
        hideItem: () => {
          inst.visible = false;
        },
        showItem: () => {
          inst.visible = true;
        },
        moveSteps: (steps: number) => {
          const s = Number(steps) || 0;
          const rad = (inst.directionDeg * Math.PI) / 180;
          inst.elem.x += Math.sin(rad) * s;
          inst.elem.y -= Math.cos(rad) * s;
        },
        turnCw: (degrees: number) => {
          inst.directionDeg = (((inst.directionDeg + (Number(degrees) || 0)) % 360) + 360) % 360;
        },
        turnCcw: (degrees: number) => {
          inst.directionDeg = (((inst.directionDeg - (Number(degrees) || 0)) % 360) + 360) % 360;
        },
        goToTarget: (target) => {
          if (target === 'mouse-pointer') {
            inst.elem.x = pointerWorld.x - inst.elem.width / 2;
            inst.elem.y = pointerWorld.y - inst.elem.height / 2;
          } else if (target === 'player') {
            inst.elem.x = player.x;
            inst.elem.y = player.y;
          } else {
            const sc = Math.max(0.25, getWorldScale());
            const vw = canvas.width / sc;
            const vh = canvas.height / sc;
            inst.elem.x = camera.x + 24 + Math.random() * Math.max(60, vw - inst.elem.width - 48);
            inst.elem.y = camera.y + 24 + Math.random() * Math.max(60, vh - inst.elem.height - 48);
          }
        },
        goToXY: (nx: number, ny: number) => {
          if (Number.isFinite(nx)) inst.elem.x = nx;
          if (Number.isFinite(ny)) inst.elem.y = ny;
        },
        glideToTarget: async (secs: number, target) => {
          let tx = inst.elem.x;
          let ty = inst.elem.y;
          if (target === 'mouse-pointer') {
            tx = pointerWorld.x - inst.elem.width / 2;
            ty = pointerWorld.y - inst.elem.height / 2;
          } else if (target === 'player') {
            tx = player.x;
            ty = player.y;
          } else {
            const sc = Math.max(0.25, getWorldScale());
            const vw = canvas.width / sc;
            const vh = canvas.height / sc;
            tx = camera.x + 24 + Math.random() * Math.max(60, vw - inst.elem.width - 48);
            ty = camera.y + 24 + Math.max(60, vh - inst.elem.height - 48);
          }
          const durationMs = Math.max(40, (Number(secs) || 1) * 1000);
          const startX = inst.elem.x;
          const startY = inst.elem.y;
          const t0 = performance.now();
          while (isAlive()) {
            const t = Math.min(1, (performance.now() - t0) / durationMs);
            inst.elem.x = startX + (tx - startX) * t;
            inst.elem.y = startY + (ty - startY) * t;
            if (t >= 1) break;
            await nextFrame();
          }
        },
        glideToXY: async (secs: number, nx: number, ny: number) => {
          const durationMs = Math.max(40, (Number(secs) || 1) * 1000);
          const startX = inst.elem.x;
          const startY = inst.elem.y;
          const destX = Number.isFinite(nx) ? nx : startX;
          const destY = Number.isFinite(ny) ? ny : startY;
          const t0 = performance.now();
          while (isAlive()) {
            const t = Math.min(1, (performance.now() - t0) / durationMs);
            inst.elem.x = startX + (destX - startX) * t;
            inst.elem.y = startY + (destY - startY) * t;
            if (t >= 1) break;
            await nextFrame();
          }
        },
        pointInDirection: (degrees: number) => {
          inst.directionDeg = (((Number(degrees) ?? 90) % 360) + 360) % 360;
        },
        pointTowards: (target) => {
          const cx = inst.elem.x + inst.elem.width / 2;
          const cy = inst.elem.y + inst.elem.height / 2;
          let tx = pointerWorld.x;
          let ty = pointerWorld.y;
          if (target === 'player') {
            tx = player.x + player.width / 2;
            ty = player.y + player.height / 2;
          } else if (target === 'random position') {
            const sc = Math.max(0.25, getWorldScale());
            tx = camera.x + Math.random() * (canvas.width / sc);
            ty = camera.y + Math.random() * (canvas.height / sc);
          }
          const dx = tx - cx;
          const dy = ty - cy;
          if (Math.abs(dx) > 0.001 || Math.abs(dy) > 0.001) {
            inst.directionDeg = (((Math.atan2(dx, -dy) * 180) / Math.PI) % 360 + 360) % 360;
          }
        },
        changeX: (dx: number) => {
          inst.elem.x += Number(dx) || 0;
        },
        setX: (nx: number) => {
          if (Number.isFinite(nx)) inst.elem.x = nx;
        },
        changeY: (dy: number) => {
          inst.elem.y += Number(dy) || 0;
        },
        setY: (ny: number) => {
          if (Number.isFinite(ny)) inst.elem.y = ny;
        },
        ifOnEdgeBounce: () => {
          const sc = Math.max(0.25, getWorldScale());
          const minX = camera.x;
          const maxX = camera.x + canvas.width / sc;
          const minY = camera.y;
          const maxY = camera.y + canvas.height / sc;
          if (inst.elem.x <= minX) {
            inst.elem.x = minX;
            inst.directionDeg = (((-inst.directionDeg) % 360) + 360) % 360;
          } else if (inst.elem.x + inst.elem.width >= maxX) {
            inst.elem.x = maxX - inst.elem.width;
            inst.directionDeg = (((-inst.directionDeg) % 360) + 360) % 360;
          }
          if (inst.elem.y <= minY) {
            inst.elem.y = minY;
            inst.directionDeg = (((180 - inst.directionDeg) % 360) + 360) % 360;
          } else if (inst.elem.y + inst.elem.height >= maxY) {
            inst.elem.y = maxY - inst.elem.height;
            inst.directionDeg = (((180 - inst.directionDeg) % 360) + 360) % 360;
          }
        },
        setRotationStyle: (style) => {
          inst.rotationStyle = style;
        },
      };
    };

    const runPluginHandler = (
      fn: ((api: PluginRuntimeApi) => unknown) | undefined,
      api: PluginRuntimeApi,
      setBusy?: (busy: boolean) => void
    ) => {
      if (!fn) return;
      try {
        const res = fn(api);
        if (res && typeof (res as Promise<unknown>).then === 'function') {
          if (setBusy) setBusy(true);
          (res as Promise<unknown>)
            .catch(() => {})
            .finally(() => {
              if (setBusy) setBusy(false);
            });
        }
      } catch {}
    };

    const startPluginInstances = () => {
      const tokenSnapshot = pluginRunToken;
      for (const inst of pluginInstances) {
        inst.api = createPluginApi(inst, () => tokenSnapshot);
        runPluginHandler(inst.compiled.onStart, inst.api);
      }
    };

    const resetPluginsState = () => {
      pluginRunToken += 1;
      gravityScale = 1;
      speedScale = 1;
      shieldTimer = 0;
      pluginJustJumped = false;
      advancePluginCoroutines(999);
      for (const inst of pluginInstances) {
        inst.elem.x = inst.initialX;
        inst.elem.y = inst.initialY;
        inst.visible = !permanentlyClearedSpawnKillers.has(`plugin:${inst.elem.id}`);
        inst.varValue = 0;
        inst.oscPhase = 0;
        inst.directionDeg = 90;
        inst.rotationStyle = 'all around';
        inst.touchActive = false;
        inst.nearActive = false;
        inst.onTickBusy = false;
        inst.onTouchBusy = false;
        inst.onNearBusy = false;
        inst.onJumpBusy = false;
      }
      startPluginInstances();
    };

    for (const elem of elements) {
      const hasEmbeddedPlugin =
        Boolean(elem.pluginId) ||
        Boolean(elem.pluginBlocks && elem.pluginBlocks.length > 0) ||
        Boolean(elem.pluginCode && elem.pluginCode.trim().length > 0);
      const fallbackItem = !hasEmbeddedPlugin && elem.pluginItemId
        ? findPluginItemById(elem.pluginItemId)
        : !hasEmbeddedPlugin && elem.type.startsWith('plugitem_')
        ? findPluginItemById(elem.type)
        : null;

      if (hasEmbeddedPlugin || fallbackItem) {
        let scriptCode = '';
        const useCustom = elem.pluginUseCustomCode ?? fallbackItem?.useCustomCode ?? false;
        const rawCode = elem.pluginCode ?? fallbackItem?.code ?? '';
        const blocks = elem.pluginBlocks ?? fallbackItem?.blocks ?? [];
        if (useCustom && rawCode.trim()) {
          scriptCode = rawCode;
        } else if (blocks.length > 0) {
          scriptCode = compileBlocksToCode(blocks);
        } else if (rawCode.trim()) {
          scriptCode = rawCode;
        }
        if (!scriptCode) continue;

        const compiled = compilePluginCodeString(scriptCode);
        const inst: PluginInstance = {
          elem,
          initialX: elem.x,
          initialY: elem.y,
          visible: true,
          varValue: 0,
          oscPhase: 0,
          directionDeg: 90,
          rotationStyle: 'all around',
          touchActive: false,
          nearActive: false,
          compiled,
          api: null as unknown as PluginRuntimeApi,
          onTickBusy: false,
          onTouchBusy: false,
          onNearBusy: false,
          onJumpBusy: false,
          handlesDamageInScript:
            scriptCode.includes('hurtPlayer') || scriptCode.includes('stompCheck'),
        };
        pluginInstances.push(inst);
        pluginInstanceById.set(elem.id, inst);
      }
    }

    const deathAnim = {
      active: false,
      ticksElapsed: 0,
      totalTicks: 78,
      x: 0,
      y: 0,
      width: 30,
      height: 30,
      vx: 1.1,
      vy: -11.5,
      angle: 0,
      spinDir: 1,
    };

    const triggerDeath = (cause: 'spike' | 'lava' | 'fall' | 'reset', killerId?: string) => {
      if (player.dead) return;
      if (cause !== 'fall' && cause !== 'reset' && (respawnGraceTimer > 0 || phaseTimer > 0)) {
        return;
      }
      if (cause !== 'fall' && cause !== 'reset' && shieldTimer > 0) {
        shieldTimer = 0;
        player.vy = -7 * gravityDir;
        sounds.playCheckpoint();
        spawnLandDust(player.x, player.y);
        showPluginToast('Shield Blocked Hazard!');
        return;
      }

      if (killerId && cause !== 'fall' && cause !== 'reset') {
        const pCx = player.x + player.width / 2;
        const pCy = player.y + player.height / 2;
        const distFromRespawn = Math.hypot(pCx - (respawnX + 15), pCy - (respawnY + 15));
        const distFromInitial = Math.hypot(pCx - (initialSpawnX + 15), pCy - (initialSpawnY + 15));
        const diedAtSpawn =
          timeSinceSpawnSec <= 2.4 || distFromRespawn <= 165 || distFromInitial <= 165;
        if (diedAtSpawn) {
          const nextKills = (spawnCampingKills.get(killerId) || 0) + 1;
          spawnCampingKills.set(killerId, nextKills);
          if (nextKills >= 3) {
            spawnCampingKills.delete(killerId);
            permanentlyClearedSpawnKillers.add(killerId);
            if (killerId.startsWith('enemy:')) {
              const targetId = killerId.slice('enemy:'.length);
              const targetEnemy = runtimeEnemies.find((en) => en.id === targetId);
              if (targetEnemy && !targetEnemy.isSquished) {
                targetEnemy.hp = 0;
                targetEnemy.isSquished = true;
                targetEnemy.squishTimer = 45;
                targetEnemy.vx = 0;
                targetEnemy.vy = 0;
                spawnDeathParticles(
                  targetEnemy.x + targetEnemy.width / 2,
                  targetEnemy.y + targetEnemy.height / 2,
                  '#a855f7'
                );
                if (targetEnemy.hasKey) {
                  heldKeysByColor.treasure = (heldKeysByColor.treasure || 0) + 1;
                  syncKeyHud();
                  sounds.playKey();
                }
              }
              for (let pi = enemyProjectiles.length - 1; pi >= 0; pi--) {
                if (enemyProjectiles[pi].sourceEnemyId === targetId) {
                  enemyProjectiles.splice(pi, 1);
                }
              }
            } else if (killerId.startsWith('spawner:')) {
              const spawnerId = killerId.slice('spawner:'.length);
              hiddenElementIds.add(spawnerId);
              for (const en of runtimeEnemies) {
                if (en.sourceSpawnerId === spawnerId && !en.isSquished) {
                  en.hp = 0;
                  en.isSquished = true;
                  en.squishTimer = 30;
                  en.vx = 0;
                  spawnDeathParticles(en.x + en.width / 2, en.y + en.height / 2, '#a855f7');
                }
              }
            } else if (killerId.startsWith('plugin:')) {
              const pluginElId = killerId.slice('plugin:'.length);
              hiddenElementIds.add(pluginElId);
              const pInst = pluginInstanceById.get(pluginElId);
              if (pInst) {
                pInst.visible = false;
                spawnDeathParticles(
                  pInst.elem.x + pInst.elem.width / 2,
                  pInst.elem.y + pInst.elem.height / 2,
                  '#a855f7'
                );
              }
            } else if (killerId.startsWith('hazard:')) {
              const hazId = killerId.slice('hazard:'.length);
              hiddenElementIds.add(hazId);
              const hazEl = elements.find((e) => e.id === hazId);
              if (hazEl) {
                spawnDeathParticles(hazEl.x + hazEl.width / 2, hazEl.y + hazEl.height / 2, '#a855f7');
              }
            }
            sounds.playCheckpoint();
            showPluginToast('Spawn camper eliminated after 3 spawn deaths!');
          }
        }
      }

      for (const en of runtimeEnemies) {
        if (en.kind === 'spider' && en.spiderState === 'latched') {
          en.spiderState = 'reeling';
          en.spiderLatchedTimerSec = 0;
          en.spiderEscapePresses = 0;
        }
      }
      if (spiderStruggleHudRef.current !== null) {
        setSpiderStruggleHud(null);
      }

      const useClassicDeath = gameplayPrefsRef.current.deathAnimationStyle === 'classic';
      player.dead = true;
      if (useClassicDeath) {
        player.deathTimer = 35;
        deathAnim.active = false;
        deathAnim.ticksElapsed = 0;
      } else {
        player.deathTimer = 78;
        deathAnim.active = true;
        deathAnim.ticksElapsed = 0;
        deathAnim.totalTicks = 78;
        deathAnim.x = player.x;
        deathAnim.y = player.y;
        deathAnim.width = player.width;
        deathAnim.height = player.height;
        deathAnim.vx = (player.facing === 'right' ? 1 : -1) * 1.15;
        deathAnim.vy = -11.4;
        deathAnim.angle = 0;
        deathAnim.spinDir = player.facing === 'right' ? 1 : -1;
      }
      currentDeaths += 1;
      setDeaths(currentDeaths);
      screenShake = 12;

      const currentParty = partyRef.current;
      if (currentParty) {
        updatePlayerPosition(currentParty.id, isHostRef.current, {
          scale: playerScale,
          x: Math.round(player.x),
          y: Math.round(player.y),
          vx: 0,
          vy: 0,
          faceRight: player.facing === 'right',
          isDead: true,
          finished: hasArrivedAtFlag,
          finishTime: flagFinishTimeMs,
          isInvisible: invisTimer > 0,
          updatedAt: Date.now(),
        });
      } else if (isCollabPlaytestRef.current && liveMap.id) {
        sendCollabCursor(liveMap.id, avatarRef.current, player.x, player.y, undefined, {
          mode: 'verifying',
          facing: player.facing,
          isDead: true,
        });
      }

      if (cause === 'lava') {
        sounds.playLavaDeath();
        spawnDeathParticles(player.x + 15, player.y + 15, '#f97316');
      } else if (cause === 'spike') {
        sounds.playSpikeDeath();
        spawnDeathParticles(player.x + 15, player.y + 15, '#ef4444');
      } else {
        sounds.playSpikeDeath();
        spawnDeathParticles(player.x + 15, player.y + 15, avatarRef.current.color);
      }
    };

    const triggerVictory = () => {
      if (gameCleared) return;
      gameCleared = true;
      sounds.playVictory();

      const winPalette = getThemePaletteAtX(
        theme,
        activeCustomTheme,
        liveMap.themeZones,
        player.x + player.width * 0.5,
        addonThemes
      );
      const isPaperWin = winPalette.name === 'Paper';

      // Confetti burst (monochrome paper scraps in Paper theme)
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 },
        colors: isPaperWin
          ? ['#ffffff', '#e5e7eb', '#9ca3af', '#4b5563', '#111827']
          : ['#38bdf8', '#4ade80', '#facc15', '#fb923c', '#f43f5e', '#a855f7'],
      });

      const clearTime = Math.floor(simElapsedMs);
      if (isVerificationMode && isCollabPlaytestRef.current && liveMap.id) {
        sendCollabOp(liveMap.id, getMyCreatorId(), avatarRef.current.name || 'Creator', {
          kind: 'update_meta',
          patch: { verified: true },
          opId: createCollabOpId(),
          ts: Date.now(),
        });
      }

      if (isPaperWin) {
        paperVictorySketch = {
          active: true,
          startMs: performance.now(),
          durationMs: 1450,
        };
      }

      setTimeout(() => {
        onVictoryRef.current(clearTime, currentDeaths, {
          starCoinsCollected: collectedStarCoins.size,
          starCoinsTotal: starCoinTotal,
        });
      }, isPaperWin ? 1520 : 700);
    };

    const triggerPartyRaceVictory = () => {
      if (hasArrivedAtFlag || gameCleared) return;
      hasArrivedAtFlag = true;
      setLocalFinished(true);
      sounds.playVictory();
      confetti({
        particleCount: 140,
        spread: 90,
        origin: { y: 0.6 },
        colors: ['#facc15', '#fbbf24', '#f59e0b', '#38bdf8', '#a855f7'],
      });
      const clearTime = Math.floor(simElapsedMs);
      flagFinishTimeMs = clearTime;
      const currentParty = partyRef.current;
      if (currentParty) {
        updatePlayerPosition(currentParty.id, isHostRef.current, {
          scale: playerScale,
          x: Math.round(player.x),
          y: Math.round(player.y),
          vx: 0,
          vy: 0,
          faceRight: player.facing === 'right',
          isDead: false,
          finished: true,
          finishTime: clearTime,
          isInvisible: invisTimer > 0,
          updatedAt: Date.now(),
        });
        reportPartyPlayerFinish(currentParty.id, isHostRef.current, clearTime, avatarRef.current.name || 'Player');
      }
    };

    const triggerPartyCoopArrival = () => {
      if (hasArrivedAtFlag) return;
      hasArrivedAtFlag = true;
      setLocalFinished(true);
      sounds.playVictory();
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#38bdf8', '#4ade80', '#facc15'],
      });
      const clearTime = Math.floor(simElapsedMs);
      flagFinishTimeMs = clearTime;
      const currentParty = partyRef.current;
      if (currentParty) {
        updatePlayerPosition(currentParty.id, isHostRef.current, {
          scale: playerScale,
          x: Math.round(player.x),
          y: Math.round(player.y),
          vx: 0,
          vy: 0,
          faceRight: player.facing === 'right',
          isDead: false,
          finished: true,
          finishTime: clearTime,
          isInvisible: invisTimer > 0,
          updatedAt: Date.now(),
        });
        reportPartyPlayerFinish(currentParty.id, isHostRef.current, clearTime, avatarRef.current.name || 'Player');
      }
    };

    const triggerPartyFreeArrival = () => {
      if (hasArrivedAtFlag) return;
      hasArrivedAtFlag = true;
      setLocalFinished(true);
      setFreeFlagBanner(true);
      window.setTimeout(() => setFreeFlagBanner(false), 3200);
      sounds.playVictory();
      confetti({
        particleCount: 80,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#38bdf8', '#4ade80', '#facc15', '#a855f7'],
      });
      const clearTime = Math.floor(simElapsedMs);
      flagFinishTimeMs = clearTime;
      const currentParty = partyRef.current;
      if (currentParty) {
        updatePlayerPosition(currentParty.id, isHostRef.current, {
          scale: playerScale,
          x: Math.round(player.x),
          y: Math.round(player.y),
          vx: 0,
          vy: 0,
          faceRight: player.facing === 'right',
          isDead: false,
          finished: true,
          finishTime: clearTime,
          isInvisible: invisTimer > 0,
          updatedAt: Date.now(),
        });
      }
    };

    // Boot plugin onStart scripts after triggerDeath & victory helpers are declared
    startPluginInstances();

    // Live Collaborative Editing Runtime Helpers (mutate runtime world smoothly without resetting player)
    const finalizeLiveMapSync = () => {
      lavaElements = elements.filter((e) => e.type === 'lava');
      const activeIds = new Set(elements.map((e) => e.id));
      for (const cid of Array.from(collectedCoins)) {
        if (!activeIds.has(cid)) collectedCoins.delete(cid);
      }
      for (const sid of Array.from(collectedStarCoins)) {
        if (!activeIds.has(sid)) collectedStarCoins.delete(sid);
      }
      orderedStarCoinIds = getOrderedStarCoinIds();
      starCoinTotal = orderedStarCoinIds.length;
      setTotalStarCoins(starCoinTotal);
      setStarCoinsCollected(collectedStarCoins.size);
      syncRuntimeCratesFromElements();
      coinCount = elements.filter(isCoinElement).length;
      setTotalCoins(coinCount);
      coinsEarned = collectedCoins.size;
      setCoinsCollected(coinsEarned);
      wasVaultUnlocked = coinCount === 0 || collectedCoins.size >= coinCount;
      const snapshot: GameMap = {
        ...liveMap,
        elements: JSON.parse(JSON.stringify(elements)),
      };
      liveMap = snapshot;
      liveMapRef.current = snapshot;
      setLiveHudMap(snapshot);
      onLiveMapSyncRef.current?.(snapshot);
    };

    const applyLiveMetaPatch = (patch: Partial<GameMap>) => {
      liveMap = {
        ...liveMap,
        ...patch,
      };
      theme = liveMap.theme || 'Grassland';
      activeCustomTheme =
        liveMap.customTheme &&
        (!standardThemeNames.includes(theme) || theme === liveMap.customTheme.name)
          ? liveMap.customTheme
          : addonThemes.find((at) => at.name === theme);
      activeGameMode = liveMap.gameMode || 'classic';
      speedLimitMs = Math.max(10, liveMap.timeLimitSec || 45) * 1000;
      liveMapRef.current = {
        ...liveMap,
        elements: JSON.parse(JSON.stringify(elements)),
      };
      setLiveHudMap(liveMapRef.current);
      onLiveMapSyncRef.current?.(liveMapRef.current);
    };

    const isDynamicPlatType = (el: LevelElement) =>
      el.type === 'movingplatform' ||
      el.type === 'fallingplatform' ||
      el.type === 'crumble' ||
      (el.type === 'platform' && Boolean(el.moving));

    const upsertRuntimeElement = (rawEl: LevelElement) => {
      if (!rawEl || !rawEl.id) return;
      const el: LevelElement = JSON.parse(JSON.stringify(rawEl));

      if (el.type === 'spawn') {
        for (let i = elements.length - 1; i >= 0; i--) {
          if (elements[i].type === 'spawn' && elements[i].id !== el.id) {
            elements.splice(i, 1);
          }
        }
        spawnElem = el;
        initialSpawnX = el.x;
        initialSpawnY = el.y;
        if (reachedCheckpoints.size === 0) {
          respawnX = el.x;
          respawnY = el.y;
        }
      }

      const existingIdx = elements.findIndex((e) => e.id === el.id);
      if (existingIdx >= 0) {
        elements[existingIdx] = el;
      } else {
        elements.push(el);
        if (el.type === 'lava') {
          const count = Math.max(3, Math.floor(el.width / 40));
          const crestColor = getLavaPalette(el.color).surface;
          for (let i = 0; i < count; i++) {
            lavaBubbles.push({
              x: el.x + Math.random() * el.width,
              y: el.y + Math.random() * el.height,
              radius: 2 + Math.random() * 4,
              speed: 0.5 + Math.random() * 1.2,
              phase: Math.random() * Math.PI * 2,
              color: crestColor,
            });
          }
        }
      }

      const storedEl = elements.find((e) => e.id === el.id) || el;

      // Sync dynamic platform state
      const existingDp = dynamicPlatformById.get(el.id);
      if (isDynamicPlatType(storedEl)) {
        if (existingDp) {
          existingDp.elem = storedEl;
          existingDp.initialX = storedEl.x;
          existingDp.initialY = storedEl.y;
          existingDp.prevX = storedEl.x;
          existingDp.prevY = storedEl.y;
          existingDp.collapseState = 'idle';
          existingDp.opacity = 1;
        } else {
          const dp: DynamicPlatformState = {
            elem: storedEl,
            initialX: storedEl.x,
            initialY: storedEl.y,
            prevX: storedEl.x,
            prevY: storedEl.y,
            phase: 0,
            collapseState: 'idle',
            stateTimerMs: 0,
            vy: 0,
            opacity: 1,
            shakeOffsetX: 0,
            shakeOffsetY: 0,
          };
          dynamicPlatforms.push(dp);
          dynamicPlatformById.set(el.id, dp);
        }
      } else if (existingDp) {
        dynamicPlatformById.delete(el.id);
        const dpIdx = dynamicPlatforms.indexOf(existingDp);
        if (dpIdx >= 0) dynamicPlatforms.splice(dpIdx, 1);
      }

      // Sync Gravity Pipe state
      const existingGp = gravityPipeById.get(el.id);
      if (storedEl.type === 'gravitypipe') {
        if (existingGp) {
          existingGp.elem = storedEl;
        } else {
          const gp: GravityPipeState = {
            elem: storedEl,
            bendY: 0,
            crackProgress: 0,
            creakTimerMs: 0,
            collapsed: false,
            respawnTimerMs: 0,
            shakeX: 0,
            shakeY: 0,
            playerStanding: false,
          };
          gravityPipesState.push(gp);
          gravityPipeById.set(el.id, gp);
        }
      } else if (existingGp) {
        gravityPipeById.delete(el.id);
        const gpIdx = gravityPipesState.indexOf(existingGp);
        if (gpIdx >= 0) gravityPipesState.splice(gpIdx, 1);
      }

      // Sync Trapdoor state
      const existingTd = trapdoorById.get(el.id);
      if (storedEl.type === 'trapdoor') {
        if (existingTd) {
          existingTd.elem = storedEl;
        } else {
          const td: TrapdoorState = {
            elem: storedEl,
            state: 'closed',
            timerMs: 0,
            openAngle: 0,
          };
          trapdoorsState.push(td);
          trapdoorById.set(el.id, td);
        }
      } else if (existingTd) {
        trapdoorById.delete(el.id);
        const tdIdx = trapdoorsState.indexOf(existingTd);
        if (tdIdx >= 0) trapdoorsState.splice(tdIdx, 1);
      }

      // Sync sawblade state
      const existingSb = sawbladeById.get(el.id);
      if (storedEl.type === 'sawblade') {
        if (existingSb) {
          existingSb.elem = storedEl;
          existingSb.initialX = storedEl.x;
          existingSb.initialY = storedEl.y;
        } else {
          const sb: MovingSawbladeState = {
            elem: storedEl,
            initialX: storedEl.x,
            initialY: storedEl.y,
            phase: 0,
            spinAngle: 0,
          };
          sawbladesState.push(sb);
          sawbladeById.set(el.id, sb);
        }
      } else if (existingSb) {
        sawbladeById.delete(el.id);
        const sbIdx = sawbladesState.indexOf(existingSb);
        if (sbIdx >= 0) sawbladesState.splice(sbIdx, 1);
      }

      // Sync enemies
      const enemyIdx = runtimeEnemies.findIndex((en) => en.id === el.id);
      if (enemyTypesSet.has(storedEl.type)) {
        const kind = storedEl.type as RuntimeEnemy['kind'];
        const defaultW =
          kind === 'boss'
            ? 64
            : kind === 'dragon'
            ? 44
            : kind === 'dragonegg'
            ? 38
            : kind === 'flyer' || kind === 'shieldguard'
            ? 34
            : kind === 'turret'
            ? 32
            : 30;
        const defaultH =
          kind === 'boss'
            ? 64
            : kind === 'dragon'
            ? 38
            : kind === 'dragonegg'
            ? 44
            : kind === 'flyer'
            ? 26
            : kind === 'turret' || kind === 'shieldguard'
            ? 34
            : 30;
        const chaseSpd = toPosEnemyNum(
          storedEl.chaseSpeed,
          kind === 'spikeball' ? 2.8 : kind === 'boss' ? 2.2 : kind === 'shieldguard' ? 1.9 : 2.4
        );
        const patrolRng = toPosEnemyNum(storedEl.patrolRange, kind === 'boss' ? 200 : 140);
        const detectRng = toPosEnemyNum(
          storedEl.detectionRange,
          kind === 'boss' ? 460 : kind === 'dragonegg' || kind === 'dragon' ? 440 : kind === 'spider' ? 320 : 380
        );
        const fireInt = Math.max(
          250,
          toPosEnemyNum(
            storedEl.fireIntervalMs,
            kind === 'boss' ? 2200 : kind === 'dragonegg' || kind === 'dragon' ? 2000 : 1800
          )
        );
        if (enemyIdx >= 0) {
          const en = runtimeEnemies[enemyIdx];
          en.kind = kind;
          en.initialKind = kind;
          en.initialX = storedEl.x;
          en.initialY = storedEl.y;
          en.x = storedEl.x;
          en.y = storedEl.y;
          en.baseWidth = storedEl.width || defaultW;
          en.baseHeight = storedEl.height || defaultH;
          en.width = en.baseWidth;
          en.height = en.baseHeight;
          en.scaleFactor = 1;
          en.scaleCooldownMs = 0;
          en.vx = kind === 'spikeball' ? chaseSpd : 0;
          en.vy = 0;
          en.chaseSpeed = chaseSpd;
          en.patrolRange = patrolRng;
          en.detectionRange = detectRng;
          en.fireIntervalMs = fireInt;
          en.patrolStartX = storedEl.x;
          en.isSquished = false;
          en.hasKey = Boolean(storedEl.hasKey);
          en.bossVariant = storedEl.bossVariant;
          en.bossTitle = storedEl.bossTitle;
          en.guardTurnLockMs = 0;
          en.guardShieldFlashMs = 0;
          en.spiderState = kind === 'spider' ? 'ceiling_hidden' : undefined;
          en.spiderCeilingY = storedEl.y;
          en.spiderLatchedTimerSec = 0;
          en.spiderEscapePresses = 0;
          en.spiderAnchorResolved = false;
          en.dragonHatchSec = Math.max(0.5, Number(storedEl.dragonHatchSec ?? 4) || 4);
          en.dragonTimerSec = 0;
          en.dragonPreferredBreath = storedEl.dragonBreath || 'random';
          en.dragonBreath =
            storedEl.dragonBreath && storedEl.dragonBreath !== 'random' ? storedEl.dragonBreath : undefined;
          en.bossSlamPhase = kind === 'boss' ? 'none' : undefined;
          en.bossSlamTimerMs = 0;
          en.bossSlamCooldownMs = kind === 'boss' ? 4600 : undefined;
          en.bossSlamSummonToggle = false;
          const baseHp = getEnemyBaseHp(kind, storedEl.bossHp);
          en.hp = baseHp;
          en.maxHp = baseHp;
          en.hitFlashTimer = 0;
        } else {
          const baseHp = getEnemyBaseHp(kind, storedEl.bossHp);
          const w = storedEl.width || defaultW;
          const h = storedEl.height || defaultH;
          runtimeEnemies.push({
            id: storedEl.id,
            kind,
            initialKind: kind,
            initialX: storedEl.x,
            initialY: storedEl.y,
            x: storedEl.x,
            y: storedEl.y,
            width: w,
            height: h,
            baseWidth: w,
            baseHeight: h,
            scaleFactor: 1,
            scaleCooldownMs: 0,
            vx: kind === 'spikeball' ? chaseSpd : 0,
            vy: 0,
            facing: 'left',
            chaseSpeed: chaseSpd,
            patrolRange: patrolRng,
            detectionRange: detectRng,
            fireIntervalMs: fireInt,
            fireCooldownMs: 900,
            hopCooldownMs: 450,
            aimAngle: Math.PI,
            spinAngle: 0,
            patrolStartX: storedEl.x,
            isAlert: false,
            isSquished: false,
            squishTimer: 0,
            walkTimer: 0,
            isGrounded: false,
            hp: baseHp,
            maxHp: baseHp,
            hitFlashTimer: 0,
            hasKey: Boolean(storedEl.hasKey),
            guardTurnLockMs: 0,
            guardShieldFlashMs: 0,
            spiderState: kind === 'spider' ? 'ceiling_hidden' : undefined,
            spiderCeilingY: storedEl.y,
            spiderLatchedTimerSec: 0,
            spiderEscapePresses: 0,
            spiderAnchorResolved: false,
            dragonHatchSec: Math.max(0.5, Number(storedEl.dragonHatchSec ?? 4) || 4),
            dragonTimerSec: 0,
            dragonPreferredBreath: storedEl.dragonBreath || 'random',
            dragonBreath:
              storedEl.dragonBreath && storedEl.dragonBreath !== 'random' ? storedEl.dragonBreath : undefined,
            bossVariant: storedEl.bossVariant,
            bossTitle: storedEl.bossTitle,
          });
        }
      } else if (enemyIdx >= 0) {
        runtimeEnemies.splice(enemyIdx, 1);
      }
    };

    const removeRuntimeElement = (elId: string) => {
      for (let i = elements.length - 1; i >= 0; i--) {
        if (elements[i].id === elId) {
          elements.splice(i, 1);
        }
      }
      const dp = dynamicPlatformById.get(elId);
      if (dp) {
        dynamicPlatformById.delete(elId);
        const idx = dynamicPlatforms.indexOf(dp);
        if (idx >= 0) dynamicPlatforms.splice(idx, 1);
      }
      const gp = gravityPipeById.get(elId);
      if (gp) {
        gravityPipeById.delete(elId);
        const idx = gravityPipesState.indexOf(gp);
        if (idx >= 0) gravityPipesState.splice(idx, 1);
      }
      const td = trapdoorById.get(elId);
      if (td) {
        trapdoorById.delete(elId);
        const idx = trapdoorsState.indexOf(td);
        if (idx >= 0) trapdoorsState.splice(idx, 1);
      }
      const sb = sawbladeById.get(elId);
      if (sb) {
        sawbladeById.delete(elId);
        const idx = sawbladesState.indexOf(sb);
        if (idx >= 0) sawbladesState.splice(idx, 1);
      }
      for (let i = runtimeEnemies.length - 1; i >= 0; i--) {
        if (runtimeEnemies[i].id === elId) {
          runtimeEnemies.splice(i, 1);
        }
      }
      collectedCoins.delete(elId);
      collectedInvisTokens.delete(elId);
      reachedCheckpoints.delete(elId);
    };

    const applyFullElementSync = (incomingElements: LevelElement[]) => {
      const incomingIds = new Set(incomingElements.map((e) => e.id).filter(Boolean));
      for (let i = elements.length - 1; i >= 0; i--) {
        if (!incomingIds.has(elements[i].id)) {
          removeRuntimeElement(elements[i].id);
        }
      }
      for (const el of incomingElements) {
        upsertRuntimeElement(el);
      }
    };

    liveCollabRuntimeRef.current = {
      applyOp: (op) => {
        if (!isRunning) return;
        if (op.kind === 'upsert_elements') {
          for (const el of op.elements) {
            upsertRuntimeElement(el);
          }
          finalizeLiveMapSync();
        } else if (op.kind === 'delete_elements') {
          for (const elId of op.elementIds) {
            removeRuntimeElement(elId);
          }
          finalizeLiveMapSync();
        } else if (op.kind === 'update_meta') {
          applyLiveMetaPatch(op.patch);
        } else if (op.kind === 'sync_full') {
          if (Array.isArray(op.map.elements)) {
            applyFullElementSync(op.map.elements);
          }
          const { elements: _ignoredEls, ...metaRest } = op.map;
          applyLiveMetaPatch(metaRest);
          finalizeLiveMapSync();
        }
      },
      applySession: (sess) => {
        if (!isRunning) return;
        if (Array.isArray(sess.elements) && sess.elements.length > 0) {
          applyFullElementSync(sess.elements);
        }
        applyLiveMetaPatch({
          title: sess.title || liveMap.title,
          description: sess.description ?? liveMap.description,
          difficulty: sess.difficulty || liveMap.difficulty,
          theme: sess.theme || liveMap.theme,
          gameMode: sess.gameMode || liveMap.gameMode,
          ...(sess.timeLimitSec ? { timeLimitSec: sess.timeLimitSec } : {}),
          disableBottomDeathLine: Boolean(sess.disableBottomDeathLine),
          customTheme: sess.customTheme,
          themeZones: sess.themeZones,
          ...(sess.music ? { music: sess.music } : {}),
          collaborators: sess.collaborators.length > 0 ? sess.collaborators : liveMap.collaborators,
          collaboratorIds: sess.collaboratorIds.length > 0 ? sess.collaboratorIds : liveMap.collaboratorIds,
          isSharedCollab: sess.isShared,
        });
        finalizeLiveMapSync();
      },
    };

    // Advance particles, trails, lava bubbles, and weather at fixed 60Hz simulation rate
    const stepVisualEffects = () => {
      for (const b of lavaBubbles) {
        b.y -= b.speed;
        b.x += Math.sin(b.phase + performance.now() * 0.003) * 0.4;
        const matchingLava = lavaElements.find(
          (l) => b.x >= l.x && b.x <= l.x + l.width && b.y >= l.y && b.y <= l.y + l.height
        );
        if (!matchingLava || b.y <= matchingLava.y) {
          b.y = matchingLava ? matchingLava.y + matchingLava.height : 0;
        }
      }

      for (let i = trailParticles.length - 1; i >= 0; i--) {
        const p = trailParticles[i];
        p.x += p.vx * 0.4;
        p.y += p.vy * 0.4;
        p.life += 1;
        p.alpha = 1 - p.life / p.maxLife;
        if (p.life >= p.maxLife) {
          trailParticles.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx + (p.vxDrift ? Math.sin(p.life * 0.14 + p.y * 0.04) * p.vxDrift : 0);
        p.y += p.vy;
        p.vy += p.gravity !== undefined ? p.gravity : 0.2;
        p.life += 1;
        p.alpha = 1 - p.life / p.maxLife;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
        }
      }

      for (let i = portalWarpRings.length - 1; i >= 0; i--) {
        const ring = portalWarpRings[i];
        ring.life += 1;
        if (ring.life >= ring.maxLife) {
          portalWarpRings.splice(i, 1);
        }
      }

      for (const sf of snowflakes) {
        sf.y += sf.speedY;
        sf.x += sf.speedX + Math.sin(performance.now() * 0.001 + sf.radius) * 0.35;
        if (sf.rot !== undefined && sf.vRot !== undefined) {
          sf.rot += sf.vRot;
        }
        if (sf.y > canvas.height + 8) {
          sf.y = -5;
          sf.x = Math.random() * canvas.width;
        } else if (sf.y < -8) {
          sf.y = canvas.height + 4;
          sf.x = Math.random() * canvas.width;
        }
        if (sf.x < -10) sf.x = canvas.width + 5;
        if (sf.x > canvas.width + 10) sf.x = -5;
      }
    };

    // Main Update Function
    const update = (dt: number) => {
      const activeAiLab = aiLabConfigRef.current;
      if (activeAiLab?.hideNormalPlayer) {
        simElapsedMs += dt * 1000;
        const dtMsAi = dt * 1000;

        // Gather live AI Cubio targets FIRST so pressure plates, levers, logic wires, moving platforms & enemies react to them!
        const aiTargets = activeAiLab.getAgentTargetsRef?.current?.() || [];

        // Step Logic Wiring & Puzzle Triggers BEFORE moving platforms/doors/trapdoors
        if (logicWiringRt.sourceIds.size > 0) {
          const pressureBoxes: LogicRect[] = [];
          for (let ti = 0; ti < aiTargets.length; ti++) {
            const t = aiTargets[ti];
            pressureBoxes.push({
              x: t.x,
              y: t.y,
              width: t.width ?? 30,
              height: t.height ?? 30,
            });
          }
          for (const cr of runtimeCrates) {
            if (!cr.broken && !hiddenElementIds.has(cr.id)) {
              pressureBoxes.push({
                x: cr.x,
                y: cr.y,
                width: cr.width,
                height: cr.height,
              });
            }
          }
          stepLogicWiring(logicWiringRt, elements, hiddenElementIds, pressureBoxes, dt);
          for (const el of elements) {
            if (!logicWiringRt.wiredTargetIds.has(el.id)) continue;
            const sig = evaluateLogicTargetSignal(logicWiringRt, el);
            if (el.type === 'door' && (el.doorMode || 'toggle') === 'toggle') {
              if (sig) openedDoorIds.add(el.id);
              else openedDoorIds.delete(el.id);
            } else if (el.type === 'trapdoor') {
              const td = trapdoorById.get(el.id);
              if (td) {
                td.state = sig ? 'open' : 'closed';
                td.openAngle = sig ? 1 : 0;
              }
            }
          }
        }

        // Update moving platforms inside the live engine (RESPECTING logic wiring / levers / pressure plates!)
        for (const dp of dynamicPlatforms) {
          dp.prevX = dp.elem.x;
          dp.prevY = dp.elem.y;
          const isMovingPlat =
            dp.elem.type === 'movingplatform' ||
            (dp.elem.type === 'platform' && Boolean(dp.elem.moving));
          if (isMovingPlat) {
            const isWiredPlat = logicWiringRt.wiredTargetIds.has(dp.elem.id);
            const platActive = !isWiredPlat || evaluateLogicTargetSignal(logicWiringRt, dp.elem);
            if (platActive) {
              const range = Math.max(16, dp.elem.moveRange ?? 120);
              const speed = Math.max(0.25, dp.elem.moveSpeed ?? 2);
              dp.phase += dt * speed * 1.15;
              const offset = Math.sin(dp.phase) * range;
              if ((dp.elem.moveAxis || 'horizontal') === 'vertical') {
                dp.elem.x = dp.initialX;
                dp.elem.y = dp.initialY + offset;
              } else {
                dp.elem.x = dp.initialX + offset;
                dp.elem.y = dp.initialY;
              }
            }
          }
        }

        // Keep sawblades spinning and patrolling
        for (const sb of sawbladesState) {
          const range = Math.max(0, sb.elem.moveRange ?? 120);
          const speed = Math.max(0.25, sb.elem.moveSpeed ?? 2.4);
          sb.spinAngle += dt * (4.8 + speed * 1.8);
          if (range > 0) {
            sb.phase += dt * speed * 1.25;
            const offset = Math.sin(sb.phase) * range;
            if ((sb.elem.moveAxis || 'horizontal') === 'vertical') {
              sb.elem.x = sb.initialX;
              sb.elem.y = sb.initialY + offset;
            } else {
              sb.elem.x = sb.initialX + offset;
              sb.elem.y = sb.initialY;
            }
          }
        }

        const pickClosestAiTarget = (ecx: number, ecy: number) => {
          let best = { x: ecx, y: ecy, visible: false, dist: Infinity };
          for (let ti = 0; ti < aiTargets.length; ti++) {
            const t = aiTargets[ti];
            const tx = t.x + (t.width ?? 30) * 0.5;
            const ty = t.y + (t.height ?? 30) * 0.5;
            const d = Math.hypot(tx - ecx, ty - ecy);
            if (d < best.dist) {
              best = { x: tx, y: ty, visible: true, dist: d };
            }
          }
          return best;
        };

        // Gather solid blocks for enemy terrain collision & projectile wall breaks (wood is pass-through)
        const labSolids = elements.filter(
          (el) =>
            !hiddenElementIds.has(el.id) &&
            (el.type === 'ground' ||
              el.type === 'grass' ||
              el.type === 'ice' ||
              el.type === 'slime' ||
              el.type === 'brick' ||
              el.type === 'stone' ||
              el.type === 'metal' ||
              el.type === 'glassblock' ||
              el.type === 'bouncewall' ||
              el.type === 'conveyor' ||
              el.type === 'windfan' ||
              el.type === 'exp_turbo_ice' ||
              el.type === 'platform' ||
              el.type === 'movingplatform')
        );

        for (const enemy of runtimeEnemies) {
          if (enemy.isSquished) continue;
          const ecx = enemy.x + enemy.width / 2;
          const ecy = enemy.y + enemy.height / 2;
          const target = pickClosestAiTarget(ecx, ecy);
          const dx = target.x - ecx;
          const dy = target.y - ecy;
          const dist = target.dist;
          const sees = target.visible && dist <= enemy.detectionRange && Math.abs(dy) <= 240;

          if (enemy.kind === 'chaser' || enemy.kind === 'shieldguard') {
            enemy.vy = Math.min(enemy.vy + 0.5, 9.8);
            if (sees) {
              enemy.isAlert = true;
              enemy.facing = dx > 0 ? 'right' : 'left';
              const spd = enemy.kind === 'shieldguard' ? enemy.chaseSpeed * 0.8 : enemy.chaseSpeed;
              enemy.vx += ((dx > 0 ? 1 : -1) * spd - enemy.vx) * 0.14;
            } else {
              enemy.isAlert = false;
              const minX = enemy.patrolStartX - enemy.patrolRange / 2;
              const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
              if (enemy.x <= minX) enemy.facing = 'right';
              else if (enemy.x >= maxX) enemy.facing = 'left';
              const pSpd = Math.max(1.0, enemy.chaseSpeed * 0.45);
              enemy.vx = enemy.facing === 'right' ? pSpd : -pSpd;
            }
            enemy.x += enemy.vx;
            for (const blk of labSolids) {
              if (
                enemy.x < blk.x + blk.width &&
                enemy.x + enemy.width > blk.x &&
                enemy.y + 4 < blk.y + blk.height &&
                enemy.y + enemy.height - 4 > blk.y
              ) {
                if (enemy.vx > 0) {
                  enemy.x = blk.x - enemy.width;
                  enemy.facing = 'left';
                } else if (enemy.vx < 0) {
                  enemy.x = blk.x + blk.width;
                  enemy.facing = 'right';
                }
                enemy.vx = 0;
              }
            }
            enemy.y += enemy.vy;
            enemy.isGrounded = false;
            for (const blk of labSolids) {
              if (
                enemy.x < blk.x + blk.width &&
                enemy.x + enemy.width > blk.x &&
                enemy.y < blk.y + blk.height &&
                enemy.y + enemy.height > blk.y
              ) {
                if (enemy.vy >= 0) {
                  enemy.y = blk.y - enemy.height;
                  enemy.vy = 0;
                  enemy.isGrounded = true;
                } else {
                  enemy.y = blk.y + blk.height;
                  enemy.vy = 0;
                }
              }
            }
            enemy.walkTimer += Math.abs(enemy.vx) * 0.16 + dt * 2;
          } else if (enemy.kind === 'hopper') {
            enemy.vy = Math.min(enemy.vy + 0.5, 10.5);
            enemy.hopCooldownMs = Math.max(0, enemy.hopCooldownMs - dtMsAi);
            if (enemy.isGrounded && enemy.hopCooldownMs <= 0) {
              enemy.vy = -8.6;
              enemy.isGrounded = false;
              enemy.facing = sees ? (dx >= 0 ? 'right' : 'left') : enemy.facing === 'right' ? 'left' : 'right';
              enemy.vx = (enemy.facing === 'right' ? 1 : -1) * Math.max(2.4, enemy.chaseSpeed);
              enemy.hopCooldownMs = sees ? 520 : 950;
            }
            enemy.isAlert = sees;
            enemy.x += enemy.vx;
            enemy.y += enemy.vy;
            enemy.isGrounded = false;
            for (const blk of labSolids) {
              if (
                enemy.x < blk.x + blk.width &&
                enemy.x + enemy.width > blk.x &&
                enemy.y < blk.y + blk.height &&
                enemy.y + enemy.height > blk.y &&
                enemy.vy >= 0
              ) {
                enemy.y = blk.y - enemy.height;
                enemy.vy = 0;
                enemy.vx *= 0.6;
                enemy.isGrounded = true;
              }
            }
            enemy.walkTimer += dt * 4;
          } else if (enemy.kind === 'flyer') {
            enemy.walkTimer += dt * 6;
            if (target.visible && dist <= enemy.detectionRange * 1.15) {
              enemy.isAlert = true;
              const spd = Math.max(1.8, enemy.chaseSpeed);
              const invD = 1 / Math.max(1, dist);
              enemy.vx += (dx * invD * spd - enemy.vx) * 0.08;
              enemy.vy += (dy * invD * spd - enemy.vy) * 0.08;
              enemy.facing = dx >= 0 ? 'right' : 'left';
            } else {
              enemy.isAlert = false;
              const minX = enemy.patrolStartX - enemy.patrolRange / 2;
              const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
              if (enemy.x <= minX) enemy.facing = 'right';
              else if (enemy.x >= maxX) enemy.facing = 'left';
              enemy.vx = enemy.facing === 'right' ? 1.8 : -1.8;
              enemy.vy = Math.sin(enemy.walkTimer * 0.7) * 1.4;
            }
            enemy.x += enemy.vx;
            enemy.y += enemy.vy;
          } else if (enemy.kind === 'spikeball') {
            const minX = enemy.patrolStartX - enemy.patrolRange / 2;
            const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
            const rollSpd = Math.max(1.8, enemy.chaseSpeed);
            if (enemy.x <= minX) enemy.vx = rollSpd;
            else if (enemy.x >= maxX) enemy.vx = -rollSpd;
            else if (Math.abs(enemy.vx) < 0.2) enemy.vx = rollSpd;
            enemy.x += enemy.vx;
            enemy.spinAngle += enemy.vx * 0.14;
            enemy.facing = enemy.vx >= 0 ? 'right' : 'left';
          } else if (enemy.kind === 'spider') {
            if (!enemy.spiderAnchorResolved) {
              let bestCeilingBottom: number | null = null;
              for (const block of labSolids) {
                if (
                  block.x < enemy.x + enemy.width - 2 &&
                  block.x + block.width > enemy.x + 2 &&
                  block.y + block.height <= enemy.y + enemy.height + 2
                ) {
                  const bBottom = block.y + block.height;
                  if (bestCeilingBottom === null || bBottom > bestCeilingBottom) {
                    bestCeilingBottom = bBottom;
                  }
                }
              }
              if (bestCeilingBottom !== null) {
                enemy.spiderCeilingY = bestCeilingBottom;
                enemy.y = bestCeilingBottom;
              } else {
                enemy.spiderCeilingY = enemy.initialY;
              }
              enemy.spiderAnchorResolved = true;
              enemy.spiderState = 'ceiling_hidden';
            }

            const ceilY = enemy.spiderCeilingY ?? enemy.initialY;
            const sState: SpiderRuntimeState = enemy.spiderState || 'ceiling_hidden';

            if (sState === 'ceiling_hidden') {
              enemy.y = ceilY;
              enemy.vx = 0;
              enemy.vy = 0;
              enemy.isAlert = false;
              const spiderCx = enemy.x + enemy.width / 2;
              const horizUnder = Math.abs(dx) <= Math.max(46, enemy.width * 1.45);
              const vertRange = Math.max(120, enemy.detectionRange || 320);
              const vertBelow = target.y >= ceilY && target.y - ceilY <= vertRange;
              if (target.visible && horizUnder && vertBelow) {
                let ceilingBlocked = false;
                for (const block of labSolids) {
                  if (
                    block.x < spiderCx + 6 &&
                    block.x + block.width > spiderCx - 6 &&
                    block.y > ceilY + enemy.height * 0.5 &&
                    block.y < target.y
                  ) {
                    ceilingBlocked = true;
                    break;
                  }
                }
                if (!ceilingBlocked) {
                  enemy.spiderState = 'dropping';
                  enemy.vy = 7.8;
                  enemy.isAlert = true;
                }
              }
            } else if (sState === 'dropping') {
              enemy.isAlert = true;
              enemy.vy = Math.min(enemy.vy + 0.65, 12.8);
              enemy.y += enemy.vy;
              let hitFloor = false;
              for (const block of labSolids) {
                if (block.y + block.height <= ceilY + 2) continue;
                if (
                  enemy.x + 2 < block.x + block.width &&
                  enemy.x + enemy.width - 2 > block.x &&
                  enemy.y < block.y + block.height &&
                  enemy.y + enemy.height > block.y
                ) {
                  hitFloor = true;
                  break;
                }
              }
              if (hitFloor || enemy.y - ceilY > Math.max(160, enemy.detectionRange || 320) + 70) {
                enemy.spiderState = 'reeling';
                enemy.vy = -4.0;
              }
            } else {
              enemy.isAlert = false;
              enemy.vy = -4.2;
              enemy.y += enemy.vy;
              if (enemy.y <= ceilY) {
                enemy.y = ceilY;
                enemy.vy = 0;
                enemy.spiderState = 'ceiling_hidden';
              }
            }
            enemy.walkTimer += dt * 4;
          } else if (enemy.kind === 'turret') {
            enemy.fireCooldownMs -= dtMsAi;
            if (target.visible && dist <= enemy.detectionRange * 1.1) {
              enemy.isAlert = true;
              enemy.aimAngle = Math.atan2(dy, dx);
              enemy.facing = dx >= 0 ? 'right' : 'left';
              if (enemy.fireCooldownMs <= 0 && enemyProjectiles.length < 48) {
                enemy.fireCooldownMs = Math.max(600, enemy.fireIntervalMs || 1400);
                const spd = 5.4;
                enemyProjectiles.push({
                  x: ecx + Math.cos(enemy.aimAngle) * (enemy.width * 0.45),
                  y: ecy + Math.sin(enemy.aimAngle) * (enemy.height * 0.45),
                  vx: Math.cos(enemy.aimAngle) * spd,
                  vy: Math.sin(enemy.aimAngle) * spd,
                  radius: 6,
                  life: 140,
                  sourceEnemyId: enemy.id,
                  kind: 'plasma',
                });
              }
            } else {
              enemy.isAlert = false;
            }
          } else if (enemy.kind === 'boss') {
            enemy.vy = Math.min(enemy.vy + 0.48, 10.0);
            enemy.fireCooldownMs -= dtMsAi;
            enemy.hopCooldownMs = Math.max(0, enemy.hopCooldownMs - dtMsAi);
            if (target.visible && dist <= enemy.detectionRange * 1.35) {
              enemy.isAlert = true;
              enemy.facing = dx >= 0 ? 'right' : 'left';
              enemy.vx += ((dx >= 0 ? 1 : -1) * Math.max(1.8, enemy.chaseSpeed * 0.85) - enemy.vx) * 0.1;
              if (enemy.isGrounded && enemy.hopCooldownMs <= 0) {
                enemy.vy = -8.4;
                enemy.isGrounded = false;
                enemy.hopCooldownMs = 1500;
              }
              if (enemy.fireCooldownMs <= 0 && enemyProjectiles.length < 48) {
                enemy.fireCooldownMs = Math.max(1200, enemy.fireIntervalMs || 1900);
                const ang = Math.atan2(dy, dx);
                enemyProjectiles.push({
                  x: ecx,
                  y: ecy,
                  vx: Math.cos(ang) * 5.2,
                  vy: Math.sin(ang) * 5.2,
                  radius: 9,
                  life: 160,
                  sourceEnemyId: enemy.id,
                  kind: 'fire',
                });
              }
            } else {
              enemy.isAlert = false;
              enemy.vx *= 0.85;
            }
            enemy.x += enemy.vx;
            enemy.y += enemy.vy;
            enemy.isGrounded = false;
            for (const blk of labSolids) {
              if (
                enemy.x < blk.x + blk.width &&
                enemy.x + enemy.width > blk.x &&
                enemy.y < blk.y + blk.height &&
                enemy.y + enemy.height > blk.y &&
                enemy.vy >= 0
              ) {
                enemy.y = blk.y - enemy.height;
                enemy.vy = 0;
                enemy.isGrounded = true;
              }
            }
            enemy.walkTimer += Math.abs(enemy.vx) * 0.12 + dt * 2;
          }
        }

        // Advance enemy projectiles & break them against walls
        for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
          const bolt = enemyProjectiles[i];
          bolt.x += bolt.vx;
          bolt.y += bolt.vy;
          bolt.life -= 1;
          let remove = bolt.life <= 0;
          if (!remove) {
            for (const blk of labSolids) {
              if (
                bolt.x + bolt.radius > blk.x &&
                bolt.x - bolt.radius < blk.x + blk.width &&
                bolt.y + bolt.radius > blk.y &&
                bolt.y - bolt.radius < blk.y + blk.height
              ) {
                remove = true;
                break;
              }
            }
          }
          if (remove) enemyProjectiles.splice(i, 1);
        }

        const labPoweredTargets = new Set<string>();
        for (const tid of logicWiringRt.wiredTargetIds) {
          const tel = elements.find((e) => e.id === tid);
          if (tel && evaluateLogicTargetSignal(logicWiringRt, tel)) labPoweredTargets.add(tid);
        }
        const labActiveLevers = new Set<string>();
        const labActivePlates = new Set<string>();
        for (const el of elements) {
          if (el.type === 'lever' && logicWiringRt.nodes.get(el.id)?.active) labActiveLevers.add(el.id);
          if (el.type === 'pressureplate' && logicWiringRt.nodes.get(el.id)?.active) labActivePlates.add(el.id);
        }
        const labOpenTrapdoors = new Set<string>();
        for (const [id, td] of trapdoorById.entries()) {
          if (td.state === 'open') labOpenTrapdoors.add(id);
        }

        activeAiLab.onTick?.({
          playerX: player.x,
          playerY: player.y,
          playerFacing: player.facing,
          playerWon: false,
          mapElements: elements,
          enemies: runtimeEnemies.map((en) => ({
            id: en.id,
            kind: en.kind,
            x: en.x,
            y: en.y,
            width: en.width,
            height: en.height,
            isSquished: en.isSquished,
            spiderState: en.spiderState,
          })),
          projectiles: enemyProjectiles.map((b) => ({
            x: b.x,
            y: b.y,
            radius: b.radius,
          })),
          movingPlatforms: dynamicPlatforms.map((dp) => ({
            id: dp.elem.id,
            type: dp.elem.type,
            x: dp.elem.x,
            y: dp.elem.y,
            prevX: dp.prevX,
            prevY: dp.prevY,
            dx: dp.elem.x - dp.prevX,
            dy: dp.elem.y - dp.prevY,
            width: dp.elem.width || 96,
            height: dp.elem.height || 20,
            active: !logicWiringRt.wiredTargetIds.has(dp.elem.id) || labPoweredTargets.has(dp.elem.id),
            solid: dp.collapseState !== 'broken' && dp.collapseState !== 'falling',
          })),
          logic: {
            wiredTargetIds: new Set(logicWiringRt.wiredTargetIds),
            poweredTargetIds: labPoweredTargets,
            activeLeverIds: labActiveLevers,
            activePlateIds: labActivePlates,
            openDoorIds: new Set(openedDoorIds),
            openTrapdoorIds: labOpenTrapdoors,
          },
          simTimeSec: simElapsedMs * 0.001,
        });

        const baseScale = getWorldScale();
        const camMode = activeAiLab.cameraModeRef?.current || 'leader';
        const targetPt = activeAiLab.cameraTargetRef?.current || null;
        if (camMode === 'overview' && elements.length > 0) {
          let bMinX = Infinity;
          let bMaxX = -Infinity;
          let bMinY = Infinity;
          let bMaxY = -Infinity;
          for (const el of elements) {
            if (!el) continue;
            bMinX = Math.min(bMinX, el.x);
            bMaxX = Math.max(bMaxX, el.x + (el.width || 32));
            bMinY = Math.min(bMinY, el.y);
            bMaxY = Math.max(bMaxY, el.y + (el.height || 32));
          }
          if (Number.isFinite(bMinX)) {
            const spanW = Math.max(360, bMaxX - bMinX + 120);
            const spanH = Math.max(240, bMaxY - bMinY + 120);
            const fitScale = Math.min(
              (canvas.width * 0.9) / spanW,
              (canvas.height * 0.82) / spanH,
              Math.max(0.95, baseScale)
            );
            const clampedScale = Math.max(0.24, fitScale);
            dynamicTvScale += (clampedScale - dynamicTvScale) * 0.14;
            const midX = (bMinX + bMaxX) * 0.5;
            const midY = (bMinY + bMaxY) * 0.5;
            const tCamX = midX - (canvas.width / dynamicTvScale) * 0.5;
            const tCamY = midY - (canvas.height / dynamicTvScale) * 0.5;
            camera.x += (tCamX - camera.x) * 0.14;
            camera.y += (tCamY - camera.y) * 0.14;
          }
        } else if (targetPt) {
          const leadScale = Math.max(0.62, Math.min(1.0, baseScale * 0.94));
          dynamicTvScale += (leadScale - dynamicTvScale) * 0.14;
          const tCamX = targetPt.x - (canvas.width / dynamicTvScale) * 0.42;
          const tCamY = targetPt.y - (canvas.height / dynamicTvScale) * 0.54;
          camera.x += (tCamX - camera.x) * 0.14;
          camera.y += (tCamY - camera.y) * 0.14;
        }
        stepVisualEffects();
        return;
      }

      if (activeAiLab) {
        const racePoweredTargets = new Set<string>();
        for (const tid of logicWiringRt.wiredTargetIds) {
          const tel = elements.find((e) => e.id === tid);
          if (tel && evaluateLogicTargetSignal(logicWiringRt, tel)) racePoweredTargets.add(tid);
        }
        const raceActiveLevers = new Set<string>();
        const raceActivePlates = new Set<string>();
        for (const el of elements) {
          if (el.type === 'lever' && logicWiringRt.nodes.get(el.id)?.active) raceActiveLevers.add(el.id);
          if (el.type === 'pressureplate' && logicWiringRt.nodes.get(el.id)?.active) raceActivePlates.add(el.id);
        }
        const raceOpenTrapdoors = new Set<string>();
        for (const [id, td] of trapdoorById.entries()) {
          if (td.state === 'open') raceOpenTrapdoors.add(id);
        }
        activeAiLab.onTick?.({
          playerX: player.x,
          playerY: player.y,
          playerFacing: player.facing,
          playerWon: gameCleared,
          mapElements: elements,
          enemies: runtimeEnemies.map((en) => ({
            id: en.id,
            kind: en.kind,
            x: en.x,
            y: en.y,
            width: en.width,
            height: en.height,
            isSquished: en.isSquished,
            spiderState: en.spiderState,
          })),
          projectiles: enemyProjectiles.map((b) => ({
            x: b.x,
            y: b.y,
            radius: b.radius,
          })),
          movingPlatforms: dynamicPlatforms.map((dp) => ({
            id: dp.elem.id,
            type: dp.elem.type,
            x: dp.elem.x,
            y: dp.elem.y,
            prevX: dp.prevX,
            prevY: dp.prevY,
            dx: dp.elem.x - dp.prevX,
            dy: dp.elem.y - dp.prevY,
            width: dp.elem.width || 96,
            height: dp.elem.height || 20,
            active: !logicWiringRt.wiredTargetIds.has(dp.elem.id) || racePoweredTargets.has(dp.elem.id),
            solid: dp.collapseState !== 'broken' && dp.collapseState !== 'falling',
          })),
          logic: {
            wiredTargetIds: new Set(logicWiringRt.wiredTargetIds),
            poweredTargetIds: racePoweredTargets,
            activeLeverIds: raceActiveLevers,
            activePlateIds: raceActivePlates,
            openDoorIds: new Set(openedDoorIds),
            openTrapdoorIds: raceOpenTrapdoors,
          },
          simTimeSec: simElapsedMs * 0.001,
        });
        if (activeAiLab.freezePlayerRef?.current) {
          simElapsedMs += dt * 1000;
          const targetPt = activeAiLab.cameraTargetRef?.current;
          const baseScale = getWorldScale();
          if (targetPt) {
            const minX = Math.min(player.x, targetPt.x);
            const maxX = Math.max(player.x + player.width, targetPt.x + 30);
            const minY = Math.min(player.y, targetPt.y);
            const maxY = Math.max(player.y + player.height, targetPt.y + 30);
            const spanW = Math.max(380, maxX - minX + 260);
            const spanH = Math.max(240, maxY - minY + 180);
            const fitScale = Math.min((canvas.width * 0.8) / spanW, (canvas.height * 0.72) / spanH);
            const targetScale = Math.max(0.32, Math.min(baseScale, fitScale));
            dynamicTvScale += (targetScale - dynamicTvScale) * 0.12;
            const midX = (minX + maxX) * 0.5;
            const midY = (minY + maxY) * 0.5;
            camera.x += (midX - (canvas.width / dynamicTvScale) * 0.5 - camera.x) * 0.12;
            camera.y += (midY - (canvas.height / dynamicTvScale) * 0.5 - camera.y) * 0.12;
          }
          stepVisualEffects();
          return;
        }
      }

      if (gameCleared || showConsolePauseMenuRef.current || activeNpcChatRef.current) return;

      let beatSec = Math.max(0, simElapsedMs * 0.001);

      if (shieldTimer > 0) {
        shieldTimer = Math.max(0, shieldTimer - dt);
      }
      if (gravityFlipCooldown > 0) {
        gravityFlipCooldown = Math.max(0, gravityFlipCooldown - dt);
      }
      if (scaleCooldown > 0) {
        scaleCooldown = Math.max(0, scaleCooldown - dt);
      }
      if (invisTimer > 0) {
        invisTimer = Math.max(0, invisTimer - dt);
        const tenth = Math.ceil(invisTimer * 10);
        if (invisTimer <= 0) {
          invisTimer = 0;
          invisTotalSec = 0;
          lastInvisHudTenth = -1;
          setInvisHud(null);
        } else if (tenth !== lastInvisHudTenth) {
          lastInvisHudTenth = tenth;
          setInvisHud({ remaining: invisTimer, total: Math.max(0.5, invisTotalSec) });
        }
      }
      if (activeMorphKind && !morphInfinite) {
        morphTimer = Math.max(0, morphTimer - dt);
        if (morphTimer <= 0) {
          morphTimer = 0;
          morphTotalSec = 0;
          activeMorphKind = null;
          showPluginToast('Enemy Morph Ended');
        }
      }
      if (magnetTimer > 0) {
        magnetTimer = Math.max(0, magnetTimer - dt);
        if (magnetTimer <= 0) {
          magnetTimer = 0;
          magnetTotalSec = 0;
        } else if (!player.dead) {
          const pxMid = player.x + player.width / 2;
          const pyMid = player.y + player.height / 2;
          const pullSpeed = 340 * dt;
          for (const coinEl of elements) {
            if (hiddenElementIds.has(coinEl.id)) continue;
            if (coinEl.type === 'coin' && !collectedCoins.has(coinEl.id)) {
              const cx = coinEl.x + coinEl.width / 2;
              const cy = coinEl.y + coinEl.height / 2;
              const d = Math.hypot(pxMid - cx, pyMid - cy);
              if (d > 2 && d <= 265) {
                const step = Math.min(d, pullSpeed * (1 + (1 - d / 265) * 0.9));
                coinEl.x += ((pxMid - cx) / d) * step;
                coinEl.y += ((pyMid - cy) / d) * step;
              }
            } else if (coinEl.type === 'starcoin' && !collectedStarCoins.has(coinEl.id)) {
              const cx = coinEl.x + coinEl.width / 2;
              const cy = coinEl.y + coinEl.height / 2;
              const d = Math.hypot(pxMid - cx, pyMid - cy);
              if (d > 2 && d <= 265) {
                const step = Math.min(d, pullSpeed * (1 + (1 - d / 265) * 0.9));
                coinEl.x += ((pxMid - cx) / d) * step;
                coinEl.y += ((pyMid - cy) / d) * step;
              }
            }
          }
        }
      }
      if (slowmoTimer > 0) {
        slowmoTimer = Math.max(0, slowmoTimer - dt);
        if (slowmoTimer <= 0) {
          slowmoTimer = 0;
          slowmoTotalSec = 0;
        }
      }
      if (phaseTimer > 0) {
        phaseTimer = Math.max(0, phaseTimer - dt);
        if (phaseTimer <= 0) {
          phaseTimer = 0;
          phaseTotalSec = 0;
        }
      }
      syncExpansionHud(false);
      if (portalCooldown > 0) {
        portalCooldown = Math.max(0, portalCooldown - dt);
      }
      if (swimStrokeCooldown > 0) {
        swimStrokeCooldown = Math.max(0, swimStrokeCooldown - dt);
      }
      if (boostMomentumTimer > 0) {
        boostMomentumTimer = Math.max(0, boostMomentumTimer - dt);
      }
      if (boostPadCooldown > 0) {
        boostPadCooldown = Math.max(0, boostPadCooldown - dt);
      }
      if (dashRingCooldown > 0) {
        dashRingCooldown = Math.max(0, dashRingCooldown - dt);
      }
      for (const [wallId, flashVal] of bounceWallFlash.entries()) {
        const nextFlash = flashVal - dt * 4.5;
        if (nextFlash <= 0) bounceWallFlash.delete(wallId);
        else bounceWallFlash.set(wallId, nextFlash);
      }
      for (const [slimeId, impact] of slimeWobbleMap.entries()) {
        const nextStrength = impact.strength - dt * 1.9;
        if (nextStrength <= 0) slimeWobbleMap.delete(slimeId);
        else impact.strength = nextStrength;
      }
      for (const [bId, flashVal] of bumperFlashMap.entries()) {
        const nextFlash = flashVal - dt * 4.5;
        if (nextFlash <= 0) bumperFlashMap.delete(bId);
        else bumperFlashMap.set(bId, nextFlash);
      }
      for (const [bId, cdVal] of bumperCooldownMap.entries()) {
        const nextCd = cdVal - dt;
        if (nextCd <= 0) bumperCooldownMap.delete(bId);
        else bumperCooldownMap.set(bId, nextCd);
      }
      advancePluginCoroutines(dt);

      // Step Particle Emitters (when in or near viewport and within frame particle cap)
      const reducedParticlesPref = gameplayPrefsRef.current.reducedParticles;
      const maxParticlesCap = lowRamRef.current ? 140 : reducedParticlesPref ? 110 : 340;
      if (particles.length < maxParticlesCap) {
        const activePartySim = partyRef.current;
        const isTvSim = Boolean(
          activePartySim &&
            activePartySim.hostId === myId &&
            activePartySim.players?.[myId]?.deviceRole === 'tv_host'
        );
        const simScale = Math.max(0.35, isTvSim ? dynamicTvScale : getWorldScale());
        const eLeft = camera.x - 260;
        const eRight = camera.x + canvas.width / simScale + 260;
        const eTop = camera.y - 260;
        const eBottom = camera.y + canvas.height / simScale + 260;
        const confettiColors = ['#f43f5e', '#38bdf8', '#facc15', '#34d399', '#c084fc', '#fb923c'];

        for (const elem of elements) {
          if (elem.type !== 'particleemitter' || hiddenElementIds.has(elem.id)) continue;
          if (
            elem.x + elem.width < eLeft ||
            elem.x > eRight ||
            elem.y + elem.height < eTop ||
            elem.y > eBottom
          ) {
            continue;
          }
          const rate =
            Math.max(2, Math.min(45, elem.emitterRate ?? 14)) *
            (reducedParticlesPref ? 0.45 : 1);
          let accum = (particleEmitterAccumMap.get(elem.id) || 0) + rate * dt;
          const kind = (elem.emitterKind || 'sparks') as ParticleEmitterKind;
          const dir = (elem.emitterDir || 'up') as ParticleEmitterDir;
          const baseColor = elem.emitterColor || getDefaultEmitterColor(kind);

          while (accum >= 1 && particles.length < maxParticlesCap) {
            accum -= 1;
            const spawnX = elem.x + Math.random() * elem.width;
            const spawnY = elem.y + Math.random() * elem.height;
            let vx = (Math.random() - 0.5) * 1.4;
            let vy = -1.6 - Math.random() * 1.8;
            if (dir === 'down') {
              vy = 1.2 + Math.random() * 1.8;
            } else if (dir === 'left') {
              vx = -1.8 - Math.random() * 2.0;
              vy = (Math.random() - 0.5) * 1.2;
            } else if (dir === 'right') {
              vx = 1.8 + Math.random() * 2.0;
              vy = (Math.random() - 0.5) * 1.2;
            } else if (dir === 'burst') {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.4 + Math.random() * 2.6;
              vx = Math.cos(ang) * spd;
              vy = Math.sin(ang) * spd;
            }

            if (kind === 'sparks') {
              particles.push({
                x: spawnX,
                y: spawnY,
                vx: vx * 1.45,
                vy: vy * 1.45,
                color: Math.random() < 0.25 ? '#fef08a' : baseColor,
                size: 2.2 + Math.random() * 2.2,
                alpha: 1,
                life: 0,
                maxLife: 24 + Math.floor(Math.random() * 14),
                shape: 'spark',
                gravity: 0.14,
              });
            } else if (kind === 'embers') {
              particles.push({
                x: spawnX,
                y: spawnY,
                vx: vx * 0.7,
                vy: dir === 'down' ? vy * 0.7 : -Math.abs(vy) * 0.85,
                color: Math.random() < 0.35 ? '#fde047' : baseColor,
                size: 2 + Math.random() * 2.2,
                alpha: 1,
                life: 0,
                maxLife: 38 + Math.floor(Math.random() * 18),
                shape: 'circle',
                gravity: -0.02,
                vxDrift: 0.45,
              });
            } else if (kind === 'snow') {
              particles.push({
                x: spawnX,
                y: spawnY,
                vx: dir === 'left' || dir === 'right' ? vx * 0.8 : (Math.random() - 0.5) * 0.6,
                vy: dir === 'up' ? vy * 0.5 : 0.7 + Math.random() * 0.9,
                color: baseColor,
                size: 2.2 + Math.random() * 2.2,
                alpha: 0.9,
                life: 0,
                maxLife: 56 + Math.floor(Math.random() * 24),
                shape: 'circle',
                gravity: 0.015,
                vxDrift: 0.55,
              });
            } else if (kind === 'bubbles') {
              particles.push({
                x: spawnX,
                y: spawnY,
                vx: vx * 0.45,
                vy: dir === 'down' ? vy * 0.5 : -0.9 - Math.random() * 1.1,
                color: baseColor,
                size: 3.2 + Math.random() * 3.4,
                alpha: 0.9,
                life: 0,
                maxLife: 42 + Math.floor(Math.random() * 20),
                shape: 'bubble',
                gravity: -0.03,
                vxDrift: 0.5,
              });
            } else if (kind === 'stars') {
              particles.push({
                x: spawnX,
                y: spawnY,
                vx: vx * 1.0,
                vy: vy * 1.0,
                color: Math.random() < 0.3 ? '#ffffff' : baseColor,
                size: 2.6 + Math.random() * 2.2,
                alpha: 1,
                life: 0,
                maxLife: 30 + Math.floor(Math.random() * 16),
                shape: 'spark',
                gravity: 0.03,
              });
            } else if (kind === 'smoke') {
              particles.push({
                x: spawnX,
                y: spawnY,
                vx: vx * 0.45,
                vy: dir === 'down' ? vy * 0.45 : -0.8 - Math.random() * 0.8,
                color: baseColor,
                size: 4.5 + Math.random() * 4.5,
                alpha: 0.75,
                life: 0,
                maxLife: 46 + Math.floor(Math.random() * 20),
                shape: 'circle',
                gravity: -0.015,
                vxDrift: 0.35,
              });
            } else {
              // confetti
              particles.push({
                x: spawnX,
                y: spawnY,
                vx: vx * 1.25,
                vy: vy * 1.15,
                color: confettiColors[Math.floor(Math.random() * confettiColors.length)],
                size: 3.5 + Math.random() * 2.5,
                alpha: 1,
                life: 0,
                maxLife: 44 + Math.floor(Math.random() * 20),
                shape: 'square',
                gravity: 0.08,
                vxDrift: 0.6,
              });
            }
          }
          particleEmitterAccumMap.set(elem.id, accum);
        }
      }

      // Smoothly interpolate all Wi-Fi party & live collab peer positions in 60fps frame loop
      for (const [pid, targetPeer] of Object.entries(peerPositionsRef.current)) {
        if (pid === myId || !targetPeer) continue;
        if (typeof targetPeer.scale === 'number' && Number.isFinite(targetPeer.scale)) {
          peerScaleRef.current[pid] = targetPeer.scale;
        }
        const currentRender = peerRenderMapRef.current[pid];
        if (!currentRender) {
          peerRenderMapRef.current[pid] = {
            x: targetPeer.x,
            y: targetPeer.y,
            faceRight: targetPeer.faceRight,
            isDead: targetPeer.isDead,
            finished: targetPeer.finished,
            isInvisible: Boolean(targetPeer.isInvisible),
          };
        } else {
          currentRender.x += (targetPeer.x - currentRender.x) * 0.48;
          currentRender.y += (targetPeer.y - currentRender.y) * 0.48;
          currentRender.faceRight = targetPeer.faceRight;
          currentRender.isDead = targetPeer.isDead;
          currentRender.finished = targetPeer.finished;
          currentRender.isInvisible = Boolean(targetPeer.isInvisible);
        }
      }

      for (const [cid, rc] of Object.entries(collabCursorsRef.current)) {
        if (!rc) continue;
        const nextFacing: 'left' | 'right' = rc.facing === 'left' ? 'left' : 'right';
        const curRender = collabRenderMapRef.current[cid];
        if (!curRender) {
          collabRenderMapRef.current[cid] = {
            x: rc.x,
            y: rc.y,
            facing: nextFacing,
            isDead: Boolean(rc.isDead),
          };
        } else {
          curRender.x += (rc.x - curRender.x) * 0.48;
          curRender.y += (rc.y - curRender.y) * 0.48;
          curRender.facing = nextFacing;
          curRender.isDead = Boolean(rc.isDead);
        }
      }

      // Freeze movements during race 3..2..1 countdown
      if (countdownRef.current !== null && countdownRef.current > 0) {
        simElapsedMs = 0;
        pauseStartedAt = null;
        if (timerDisplayRef.current) {
          timerDisplayRef.current.textContent = '0.00s';
        }
        stepVisualEffects();
        return;
      }

      if (paperVictorySketch.active) {
        stepVisualEffects();
        return;
      }

      // Advance simulation clock strictly with fixed physics steps so old/slow and fast PCs stay 100% fair
      simElapsedMs += dt * 1000;
      beatSec = Math.max(0, simElapsedMs * 0.001);

      // Update timer display directly on DOM without causing component re-render loops
      const elapsed = Math.floor(simElapsedMs);
      if (activeGameMode === 'speed_trial') {
        const remaining = Math.max(0, speedLimitMs - elapsed);
        if (timerDisplayRef.current) {
          timerDisplayRef.current.textContent = formattedTime(remaining);
        }
        if (!player.dead && remaining <= 0) {
          triggerDeath('reset');
        }
      } else if (timerDisplayRef.current) {
        timerDisplayRef.current.textContent = formattedTime(elapsed);
      }

      // Throttled live position broadcast over Wi-Fi WebSocket & Online P2P (~25-30Hz)
      const currentParty = partyRef.current;
      const currentIsHost = isHostRef.current;
      if (currentParty && (!hasArrivedAtFlag || currentParty.gameMode === 'free')) {
        const now = performance.now();
        if (now - lastPositionSyncTime > 45) {
          lastPositionSyncTime = now;
          updatePlayerPosition(currentParty.id, currentIsHost, {
            scale: playerScale,
            x: Math.round(player.x),
            y: Math.round(player.y),
            vx: Math.round(player.vx * 10) / 10,
            vy: Math.round(player.vy * 10) / 10,
            faceRight: player.facing === 'right',
            isDead: player.dead,
            finished: hasArrivedAtFlag,
            finishTime: flagFinishTimeMs,
            isInvisible: invisTimer > 0,
            updatedAt: Date.now(),
          });
        }
      } else if (isCollabPlaytestRef.current && liveMap.id) {
        const now = performance.now();
        if (now - lastPositionSyncTime > 33) {
          lastPositionSyncTime = now;
          sendCollabCursor(liveMap.id, avatarRef.current, player.x, player.y, undefined, {
            mode: 'verifying',
            facing: player.facing,
            isDead: player.dead,
          });
        }
      }

      if (onSplitLocalPosRef.current) {
        onSplitLocalPosRef.current({
          x: player.x,
          y: player.y,
          vx: player.vx,
          vy: player.vy,
          faceRight: player.facing === 'right',
          isDead: player.dead,
          finished: gameCleared || hasArrivedAtFlag,
          isInvisible: invisTimer > 0,
          updatedAt: Date.now(),
        });
      }

      // Read live controller / gamepad inputs only in standard single-screen mode
      const gp =
        controlSchemeRef.current === 'all'
          ? readGamepadSnapshot()
          : {
              connected: false,
              moveX: 0,
              moveY: 0,
              leftX: 0,
              leftY: 0,
              rightX: 0,
              rightY: 0,
              jumpA: false,
              backB: false,
              buttonX: false,
              buttonY: false,
              dpadUp: false,
              dpadDown: false,
              dpadLeft: false,
              dpadRight: false,
              lb: false,
              rb: false,
              lt: false,
              rt: false,
              menu: false,
              buttons: [],
            };
      const gpBindings = controlBindingsRef.current;
      const isGpBtnPressed = (btnIdx: number | null): boolean =>
        btnIdx !== null && btnIdx >= 0 && Boolean(gp.buttons[btnIdx]);
      const allowGpDpadBtn = (btnIdx: number | null): boolean =>
        btnIdx !== null &&
        (gpBindings.controllerDpadMovesPlayer || btnIdx < 12 || btnIdx > 15);
      const ctrlJumpHeld =
        gp.connected &&
        allowGpDpadBtn(gpBindings.controller.jump) &&
        isGpBtnPressed(gpBindings.controller.jump);
      const ctrlRestartHeld = gp.connected && isGpBtnPressed(gpBindings.controller.restart);
      const ctrlMuteHeld = gp.connected && isGpBtnPressed(gpBindings.controller.mute);
      const ctrlNextMapHeld = gp.connected && isGpBtnPressed(gpBindings.controller.nextMap);
      const ctrlMoveLeftBtn =
        gp.connected &&
        allowGpDpadBtn(gpBindings.controller.moveLeft) &&
        isGpBtnPressed(gpBindings.controller.moveLeft);
      const ctrlMoveRightBtn =
        gp.connected &&
        allowGpDpadBtn(gpBindings.controller.moveRight) &&
        isGpBtnPressed(gpBindings.controller.moveRight);
      const ctrlMoveDownBtn =
        gp.connected &&
        allowGpDpadBtn(gpBindings.controller.moveDown) &&
        isGpBtnPressed(gpBindings.controller.moveDown);

      if (gp.connected && !isInputCaptureActive()) {
        if (ctrlRestartHeld && !prevGamepadRestart && !hasControllerFocus()) {
          prevGamepadRestart = true;
          prevGamepadJump = ctrlJumpHeld;
          prevGamepadMute = ctrlMuteHeld;
          prevGamepadNextMap = ctrlNextMapHeld;
          resetToStart();
          return;
        }
        if (ctrlMuteHeld && !prevGamepadMute && !hasControllerFocus()) {
          handleToggleMute();
        }
        if (
          !disableKShortcut &&
          !isVerificationMode &&
          onPlayAnotherRef.current &&
          ctrlNextMapHeld &&
          !prevGamepadNextMap &&
          !hasControllerFocus()
        ) {
          sounds.playClick();
          onPlayAnotherRef.current();
        }
        prevGamepadRestart = ctrlRestartHeld;
        prevGamepadMute = ctrlMuteHeld;
        prevGamepadNextMap = ctrlNextMapHeld;
      } else {
        prevGamepadRestart = false;
        prevGamepadMute = false;
        prevGamepadNextMap = false;
      }

      if (paperVictorySketch.active) {
        return;
      }

      // Handle Death State & Respawn
      if (player.dead) {
        prevGamepadJump = ctrlJumpHeld;
        if (deathAnim.active) {
          deathAnim.ticksElapsed += 1;
          if (deathAnim.ticksElapsed > 10) {
            deathAnim.x += deathAnim.vx;
            deathAnim.y += deathAnim.vy;
            deathAnim.vy = Math.min(deathAnim.vy + 0.56, 17);
            deathAnim.angle += 0.24 * deathAnim.spinDir;
          }
        }
        player.deathTimer -= 1;
        if (player.deathTimer <= 0) {
          deathAnim.active = false;
          player.dead = false;
          if (activeGameMode === 'hardcore' || activeGameMode === 'speed_trial') {
            respawnX = initialSpawnX;
            respawnY = initialSpawnY;
            collectedCoins.clear();
            coinsEarned = 0;
            wasVaultUnlocked = coinCount === 0;
            setCoinsCollected(0);
            collectedStarCoins.clear();
            setStarCoinsCollected(0);
            setVaultLockedNotice(null);
            resetKeysAndDoorsState();
            toggledSwitchColors.clear();
            reachedCheckpoints.clear();
            resetCratesState();
            resetSawbladesState();
            resetEnemiesState();
            resetTriggersAndSpawnersState();
            resetPluginsState();
            simElapsedMs = 0;
            pauseStartedAt = null;
          }
          player.x = respawnX;
          player.y = respawnY;
          player.width = 30;
          player.height = 30;
          player.vx = 0;
          player.vy = 0;
          player.squashX = 1;
          player.squashY = 1;
          gravityDir = 1;
          gravityFlipCooldown = 0;
          playerScale = 1;
          waterCrouchScale = 1;
          scaleCooldown = 0;
          invisTimer = 0;
          invisTotalSec = 0;
          lastInvisHudTenth = -1;
          morphTimer = 0;
          morphTotalSec = 0;
          morphInfinite = false;
          activeMorphKind = null;
          magnetTimer = 0;
          magnetTotalSec = 0;
          slowmoTimer = 0;
          slowmoTotalSec = 0;
          phaseTimer = 0;
          phaseTotalSec = 0;
          collectedInvisTokens.clear();
          collectedShieldOrbs.clear();
          collectedExpansionTokens.clear();
          openedSurpriseBoxes.clear();
          restoreUncollectedCoinPositions(false);
          dashRingCooldown = 0;
          setInvisHud(null);
          syncExpansionHud(true);
          portalCooldown = 0;
          activePortalLockId = null;
          standingOnIce = false;
          standingOnTurboIce = false;
          touchingSlime = false;
          inWater = false;
          inZeroGZone = false;
          swimStrokeCooldown = 0;
          boostMomentumTimer = 0;
          boostPadCooldown = 0;
          bounceWallFlash.clear();
          slimeWobbleMap.clear();
          activeSwitchStepIds.clear();
          bumperFlashMap.clear();
          bumperCooldownMap.clear();
          resetDynamicPlatformsState();
          resetPetsState();
          timeSinceSpawnSec = 0;
          respawnGraceTimer = 0.45;
          for (let pi = enemyProjectiles.length - 1; pi >= 0; pi--) {
            const bolt = enemyProjectiles[pi];
            if (Math.hypot(bolt.x - (respawnX + 15), bolt.y - (respawnY + 15)) < 140) {
              enemyProjectiles.splice(pi, 1);
            }
          }
        }
        return;
      }

      timeSinceSpawnSec += dt;
      if (respawnGraceTimer > 0) {
        respawnGraceTimer = Math.max(0, respawnGraceTimer - dt);
      }

      // Step Logic Wiring & Puzzle Triggers BEFORE moving platforms/doors/trapdoors
      if (logicWiringRt.sourceIds.size > 0) {
        const pressureBoxes: LogicRect[] = [];
        if (!player.dead) {
          pressureBoxes.push({
            x: player.x,
            y: player.y,
            width: player.width,
            height: player.height,
          });
        }
        const aiRaceTargets = aiLabConfigRef.current?.getAgentTargetsRef?.current?.() || [];
        for (let ti = 0; ti < aiRaceTargets.length; ti++) {
          const t = aiRaceTargets[ti];
          pressureBoxes.push({
            x: t.x,
            y: t.y,
            width: t.width ?? 30,
            height: t.height ?? 30,
          });
        }
        for (const cr of runtimeCrates) {
          if (!cr.broken && !hiddenElementIds.has(cr.id)) {
            pressureBoxes.push({
              x: cr.x,
              y: cr.y,
              width: cr.width,
              height: cr.height,
            });
          }
        }
        const logicDelta = stepLogicWiring(
          logicWiringRt,
          elements,
          hiddenElementIds,
          pressureBoxes,
          dt
        );
        if (logicDelta.newlyActivatedIds.length > 0 || logicDelta.newlyDeactivatedIds.length > 0) {
          // Only click on physical plates/gates/timers (lever plays its own sound)
          const hasNonLever = [...logicDelta.newlyActivatedIds, ...logicDelta.newlyDeactivatedIds].some((id) => {
            const src = elements.find((e) => e.id === id);
            return src && src.type !== 'lever' && src.type !== 'logictimer';
          });
          if (hasNonLever) {
            sounds.playSwitchToggle();
          }
        }
        // Apply logic signal directly to wired doors & trapdoors
        for (const el of elements) {
          if (!logicWiringRt.wiredTargetIds.has(el.id)) continue;
          const sig = evaluateLogicTargetSignal(logicWiringRt, el);
          if (el.type === 'door' && (el.doorMode || 'toggle') === 'toggle') {
            if (sig && !openedDoorIds.has(el.id)) {
              openedDoorIds.add(el.id);
              sounds.playDoorToggle(true);
            } else if (!sig && openedDoorIds.has(el.id)) {
              const insideDoor =
                player.x + 2 < el.x + el.width &&
                player.x + player.width - 2 > el.x &&
                player.y + 2 < el.y + el.height &&
                player.y + player.height - 2 > el.y;
              if (!insideDoor) {
                openedDoorIds.delete(el.id);
                sounds.playDoorToggle(false);
              }
            }
          } else if (el.type === 'trapdoor') {
            const td = trapdoorById.get(el.id);
            if (td) {
              if (sig) {
                td.state = 'open';
                td.openAngle = 1;
              } else if (td.state === 'open') {
                td.state = 'closed';
                td.openAngle = 0;
              }
            }
          }
        }
      }

      // Update Moving, Falling, and Crumble Platforms BEFORE player physics
      const dtMsPlat = dt * 1000;
      for (const dp of dynamicPlatforms) {
        dp.prevX = dp.elem.x;
        dp.prevY = dp.elem.y;
        dp.shakeOffsetX = 0;
        dp.shakeOffsetY = 0;

        const isMovingPlat =
          dp.elem.type === 'movingplatform' ||
          (dp.elem.type === 'platform' && Boolean(dp.elem.moving));
        if (isMovingPlat) {
          const isWiredPlat = logicWiringRt.wiredTargetIds.has(dp.elem.id);
          const platActive = !isWiredPlat || evaluateLogicTargetSignal(logicWiringRt, dp.elem);
          if (platActive) {
            const range = Math.max(16, dp.elem.moveRange ?? 120);
            const speed = Math.max(0.25, dp.elem.moveSpeed ?? 2);
            dp.phase += dt * speed * 1.15;
          }
          const range = Math.max(16, dp.elem.moveRange ?? 120);
          const offset = Math.sin(dp.phase) * range;
          if ((dp.elem.moveAxis || 'horizontal') === 'vertical') {
            dp.elem.x = dp.initialX;
            dp.elem.y = dp.initialY + offset;
          } else {
            dp.elem.x = dp.initialX + offset;
            dp.elem.y = dp.initialY;
          }
        }

        if (dp.elem.type === 'fallingplatform') {
          if (dp.collapseState === 'shaking') {
            dp.stateTimerMs -= dtMsPlat;
            dp.shakeOffsetX = (Math.random() - 0.5) * 4;
            dp.shakeOffsetY = (Math.random() - 0.5) * 3;
            if (dp.stateTimerMs <= 0) {
              dp.collapseState = 'falling';
              dp.stateTimerMs = 0;
              dp.vy = 1.0;
              sounds.playCrumble();
            }
          } else if (dp.collapseState === 'falling') {
            dp.vy = Math.min(dp.vy + 0.42 * (dt * 60), 13);
            dp.elem.y += dp.vy * (dt * 60);
            dp.stateTimerMs += dtMsPlat;
            dp.opacity = Math.max(0.15, 1 - dp.stateTimerMs / 1300);
            if (dp.stateTimerMs >= 1300) {
              dp.collapseState = 'broken';
              dp.opacity = 0;
              dp.stateTimerMs = dp.elem.respawnDelayMs ?? 3000;
            }
          } else if (dp.collapseState === 'broken') {
            dp.stateTimerMs -= dtMsPlat;
            if (dp.stateTimerMs <= 0) {
              dp.collapseState = 'idle';
              dp.elem.x = dp.initialX;
              dp.elem.y = dp.initialY;
              dp.prevX = dp.initialX;
              dp.prevY = dp.initialY;
              dp.vy = 0;
              dp.opacity = 1;
              spawnLandDust(dp.elem.x + dp.elem.width / 2 - 12, dp.elem.y + 8);
            }
          }
        }

        if (dp.elem.type === 'crumble') {
          const isBrittleIce = dp.elem.crumbleSkin === 'brittle_ice';
          const hasZonesPlat = Boolean(liveMap.themeZones && liveMap.themeZones.length > 0);
          const platPal = !hasZonesPlat
            ? resolveSingleThemePalette(theme, activeCustomTheme, addonThemes)
            : getThemePaletteAtX(
                theme,
                activeCustomTheme,
                liveMap.themeZones,
                dp.initialX + dp.elem.width * 0.5,
                addonThemes
              );
          const isUndergroundCrumble =
            !isBrittleIce && !dp.elem.christmasVariant && platPal?.name === 'Underground';

          if (dp.collapseState === 'shaking') {
            dp.stateTimerMs -= dtMsPlat;
            dp.shakeOffsetX = (Math.random() - 0.5) * 5;
            dp.shakeOffsetY = (Math.random() - 0.5) * 4;
            if (Math.random() < (isUndergroundCrumble ? 0.16 : 0.35)) {
              const ugCol = isUndergroundCrumble
                ? makeCrystalPaletteFromHue(Math.random() * 360).light
                : '';
              particles.push({
                x: dp.elem.x + Math.random() * dp.elem.width,
                y: dp.elem.y + dp.elem.height,
                vx: (Math.random() - 0.5) * 1.2,
                vy: 1 + Math.random() * 1.5,
                color: isBrittleIce ? '#7dd3fc' : isUndergroundCrumble ? ugCol : '#a8a29e',
                size: isBrittleIce || isUndergroundCrumble ? 2.8 : 2.5,
                alpha: 0.85,
                life: 0,
                maxLife: 16,
                shape: isUndergroundCrumble ? 'crystal' : undefined,
                glow: isUndergroundCrumble,
              });
            }
            if (dp.stateTimerMs <= 0) {
              sounds.playCrumble();
              if (isUndergroundCrumble) {
                dp.collapseState = 'falling';
                dp.stateTimerMs = 0;
                dp.vy = 1.2;
                dp.opacity = 1;
                for (let i = 0; i < 6; i++) {
                  const crystalPal = makeCrystalPaletteFromHue(Math.random() * 360);
                  particles.push({
                    x: dp.elem.x + Math.random() * dp.elem.width,
                    y: dp.elem.y + Math.random() * dp.elem.height,
                    vx: (Math.random() - 0.5) * 4.2,
                    vy: -1.5 + Math.random() * 3.8,
                    color: crystalPal.light,
                    size: 3 + Math.random() * 2.5,
                    alpha: 0.95,
                    life: 0,
                    maxLife: 24,
                    shape: 'crystal',
                    glow: true,
                  });
                }
              } else {
                dp.collapseState = 'broken';
                dp.opacity = 0;
                dp.stateTimerMs = dp.elem.respawnDelayMs ?? 3000;
                const dustColors = isBrittleIce
                  ? ['#e0f2fe', '#7dd3fc', '#38bdf8', '#ffffff']
                  : ['#a8a29e', '#78716c', '#d6d3d1', '#57534e'];
                for (let i = 0; i < (isBrittleIce ? 20 : 16); i++) {
                  particles.push({
                    x: dp.elem.x + Math.random() * dp.elem.width,
                    y: dp.elem.y + Math.random() * dp.elem.height,
                    vx: (Math.random() - 0.5) * 5,
                    vy: -2 + Math.random() * 4.5,
                    color: dustColors[i % dustColors.length],
                    size: 3 + Math.random() * 3.5,
                    alpha: 1,
                    life: 0,
                    maxLife: 24,
                  });
                }
              }
            }
          } else if (dp.collapseState === 'falling') {
            dp.vy = Math.min(dp.vy + 0.44 * (dt * 60), 13.5);
            dp.elem.y += dp.vy * (dt * 60);
            dp.stateTimerMs += dtMsPlat;
            dp.opacity = Math.max(0.15, 1 - dp.stateTimerMs / 900);
            if (isUndergroundCrumble && Math.random() < 0.14) {
              const crystalPal = makeCrystalPaletteFromHue(Math.random() * 360);
              particles.push({
                x: dp.elem.x + Math.random() * dp.elem.width,
                y: dp.elem.y + Math.random() * dp.elem.height * 0.6,
                vx: (Math.random() - 0.5) * 2.0,
                vy: 0.5 + Math.random() * 1.6,
                color: crystalPal.light,
                size: 2.5 + Math.random() * 2.0,
                alpha: 0.9,
                life: 0,
                maxLife: 18,
                shape: 'crystal',
                glow: true,
              });
            }
            if (dp.stateTimerMs >= 900) {
              dp.collapseState = 'broken';
              dp.opacity = 0;
              dp.elem.x = dp.initialX;
              dp.elem.y = dp.initialY;
              dp.vy = 0;
              dp.stateTimerMs = dp.elem.respawnDelayMs ?? 3000;
            }
          } else if (dp.collapseState === 'broken') {
            dp.stateTimerMs -= dtMsPlat;
            if (dp.stateTimerMs <= 0) {
              dp.collapseState = 'idle';
              dp.elem.x = dp.initialX;
              dp.elem.y = dp.initialY;
              dp.prevX = dp.initialX;
              dp.prevY = dp.initialY;
              dp.vy = 0;
              dp.opacity = 1;
              spawnLandDust(dp.elem.x + dp.elem.width / 2 - 12, dp.elem.y + 8);
            }
          }
        }
      }

      // Update Gravity Pipes (bend under normal weight; creak, crack & collapse under big player or too many enemies)
      let playerStandingOnAnyPipe = false;
      for (const gp of gravityPipesState) {
        if (hiddenElementIds.has(gp.elem.id)) continue;
        if (gp.collapsed) {
          gp.respawnTimerMs -= dtMsPlat;
          gp.playerStanding = false;
          if (gp.respawnTimerMs <= 0) {
            gp.collapsed = false;
            gp.crackProgress = 0;
            gp.bendY = 0;
            gp.creakTimerMs = 0;
            gp.shakeX = 0;
            gp.shakeY = 0;
            spawnLandDust(gp.elem.x + gp.elem.width / 2 - 12, gp.elem.y + 6);
          }
          continue;
        }

        const prevDip = gravityDir === 1 ? Math.round(gp.bendY * 0.65) : 0;
        const surfaceY = gp.elem.y + prevDip;
        const playerOnSurface =
          !player.dead &&
          player.x < gp.elem.x + gp.elem.width - 1 &&
          player.x + player.width > gp.elem.x + 1 &&
          (gravityDir === 1
            ? player.y + player.height >= surfaceY - 3 &&
              player.y + player.height <= surfaceY + 12 &&
              player.vy >= -0.6
            : player.y <= gp.elem.y + gp.elem.height + 3 &&
              player.y >= gp.elem.y + gp.elem.height - 12 &&
              player.vy <= 0.6);
        const effectivePlayerStanding = gp.playerStanding || playerOnSurface;
        if (effectivePlayerStanding) {
          playerStandingOnAnyPipe = true;
        }

        let enemyLoad = 0;
        for (const enemy of runtimeEnemies) {
          if (enemy.isSquished) continue;
          if (
            enemy.x + enemy.width > gp.elem.x + 2 &&
            enemy.x < gp.elem.x + gp.elem.width - 2 &&
            enemy.y + enemy.height >= surfaceY - 6 &&
            enemy.y + enemy.height <= surfaceY + 14 &&
            enemy.vy >= -0.6
          ) {
            enemyLoad += enemy.scaleFactor > 1.1 ? 2 : 1;
          }
        }
        let crateLoad = 0;
        for (const c of runtimeCrates) {
          if (c.broken || hiddenElementIds.has(c.id)) continue;
          if (
            c.x + c.width > gp.elem.x + 2 &&
            c.x < gp.elem.x + gp.elem.width - 2 &&
            c.y + c.height >= surfaceY - 6 &&
            c.y + c.height <= surfaceY + 14
          ) {
            crateLoad += 1;
          }
        }

        const enemyLimit = Math.max(1, gp.elem.pipeEnemyLimit ?? 3);
        const playerBig = effectivePlayerStanding && playerScale > 1.1;
        const enemyOverload = enemyLoad >= enemyLimit;
        const isOverloaded = playerBig || enemyOverload;
        const hasWeight = effectivePlayerStanding || enemyLoad > 0 || crateLoad > 0;

        let targetBend = 0;
        if (isOverloaded) {
          targetBend = Math.min(14, 9 + gp.crackProgress * 5);
        } else if (hasWeight) {
          targetBend =
            effectivePlayerStanding && playerScale < 0.8
              ? 2.2
              : Math.min(6.2, 4.2 + (enemyLoad + crateLoad) * 0.7);
        }
        gp.bendY += (targetBend - gp.bendY) * Math.min(1, dt * 14);
        const nextDip = gravityDir === 1 ? Math.round(gp.bendY * 0.65) : 0;
        if (effectivePlayerStanding && gravityDir === 1 && !player.dead && nextDip !== prevDip) {
          player.y += nextDip - prevDip;
        }

        if (isOverloaded) {
          const collapseDuration = Math.max(350, gp.elem.pipeCollapseMs ?? 1300);
          const overloadMult = enemyOverload ? Math.max(1, enemyLoad / enemyLimit) : 1;
          gp.crackProgress = Math.min(1, gp.crackProgress + (dtMsPlat * overloadMult) / collapseDuration);
          const shakeAmp = 1.2 + gp.crackProgress * 3.8;
          gp.shakeX = (Math.random() - 0.5) * shakeAmp;
          gp.shakeY = (Math.random() - 0.5) * (shakeAmp * 0.65);
          gp.creakTimerMs -= dtMsPlat;
          if (gp.creakTimerMs <= 0) {
            gp.creakTimerMs = 310;
            sounds.playPipeCreak();
            for (let s = 0; s < 4; s++) {
              particles.push({
                x: gp.elem.x + gp.elem.width * (0.25 + Math.random() * 0.5),
                y: gp.elem.y + gp.elem.height + gp.bendY * 0.6,
                vx: (Math.random() - 0.5) * 2.2,
                vy: 1 + Math.random() * 2,
                color: s % 2 === 0 ? '#f59e0b' : '#94a3b8',
                size: 2.2 + Math.random() * 1.6,
                alpha: 0.9,
                life: 0,
                maxLife: 18,
              });
            }
          }
          if (gp.crackProgress >= 1) {
            gp.collapsed = true;
            gp.respawnTimerMs = gp.elem.respawnDelayMs ?? 3500;
            gp.bendY = 0;
            gp.shakeX = 0;
            gp.shakeY = 0;
            sounds.playPipeCrack();
            const debrisColors = ['#64748b', '#94a3b8', '#334155', '#f59e0b'];
            for (let i = 0; i < 18; i++) {
              particles.push({
                x: gp.elem.x + Math.random() * gp.elem.width,
                y: gp.elem.y + Math.random() * gp.elem.height,
                vx: (Math.random() - 0.5) * 5.2,
                vy: -1.5 + Math.random() * 5,
                color: debrisColors[i % debrisColors.length],
                size: 3 + Math.random() * 3.5,
                alpha: 1,
                life: 0,
                maxLife: 26,
              });
            }
          }
        } else {
          gp.crackProgress = Math.max(0, gp.crackProgress - dt * 0.45);
          gp.shakeX = 0;
          gp.shakeY = 0;
          if (gp.crackProgress === 0) gp.creakTimerMs = 0;
        }
        gp.playerStanding = false;
      }

      // Update Trapdoors (rattle -> swing open -> reclose once clear)
      for (const td of trapdoorsState) {
        if (hiddenElementIds.has(td.elem.id)) continue;
        if (td.state === 'rattling') {
          td.timerMs -= dtMsPlat;
          if (td.timerMs <= 0) {
            td.state = 'open';
            td.timerMs = td.elem.trapRecloseMs ?? 2000;
            sounds.playTrapdoorOpen();
          }
        } else if (td.state === 'open') {
          td.openAngle = Math.min(1, td.openAngle + dt * 11);
          td.timerMs -= dtMsPlat;
          if (td.timerMs <= 0) {
            const playerInside =
              !player.dead &&
              player.x < td.elem.x + td.elem.width &&
              player.x + player.width > td.elem.x &&
              player.y < td.elem.y + td.elem.height &&
              player.y + player.height > td.elem.y;
            if (!playerInside) {
              td.state = 'closed';
            }
          }
        } else {
          td.openAngle = Math.max(0, td.openAngle - dt * 11);
        }
      }

      // Carry player along with the moving platform they are standing on
      if (standingPlatformId) {
        const dpCarry = dynamicPlatformById.get(standingPlatformId);
        if (
          dpCarry &&
          dpCarry.collapseState !== 'broken' &&
          dpCarry.collapseState !== 'falling'
        ) {
          const carryDx = dpCarry.elem.x - dpCarry.prevX;
          const carryDy = dpCarry.elem.y - dpCarry.prevY;
          player.x += carryDx;
          player.y += carryDy;
        }
      }
      if (standingVehicleId) {
        const vCarry = vehicleRuntimeState.get(standingVehicleId);
        if (vCarry) {
          player.x += vCarry.x - vCarry.prevX;
        }
      }

      // Simulate Pushable Crates (gravity, wind, boost, ice, stacking, moving platforms, lava respawn)
      if (runtimeCrates.length > 0) {
        const crateGravity = activeGameMode === 'low_gravity' ? 0.28 : 0.52;
        const crateMaxFall = activeGameMode === 'low_gravity' ? 9 : 13.5;

        const isCrateSolidObstacle = (e: LevelElement): boolean => {
          if (hiddenElementIds.has(e.id)) return false;
          if (e.type === 'crumble') {
            const st = dynamicPlatformById.get(e.id)?.collapseState;
            return st !== 'broken' && st !== 'falling';
          }
          if (e.type === 'gravitypipe') {
            return !gravityPipeById.get(e.id)?.collapsed;
          }
          if (e.type === 'trapdoor') {
            return trapdoorById.get(e.id)?.state !== 'open';
          }
          if (e.type === 'lockeddoor') return !unlockedDoorIds.has(e.id);
          if (e.type === 'door') {
            return (e.doorMode || 'toggle') === 'toggle' && !openedDoorIds.has(e.id);
          }
          if (e.type === 'beatblock') return isBeatBlockSolid(e.beatColor, beatSec);
          if (e.type === 'bridgeblock') return isBridgeBlockSolid(e);
          return (
            e.type === 'ground' ||
            e.type === 'grass' ||
            e.type === 'ice' ||
            e.type === 'slime' ||
            e.type === 'haybale' ||
            e.type === 'bouncewall' ||
            e.type === 'windfan' ||
            e.type === 'conveyor' ||
            e.type === 'glassblock' ||
            e.type === 'metal' ||
            e.type === 'brick' ||
            e.type === 'wood' ||
            e.type === 'stone' ||
            e.type === 'girder' ||
            e.type === 'exp_rainbow_bounce' ||
            e.type === 'exp_surprise_box' ||
            e.type === 'exp_turbo_ice' ||
            Boolean(e.customImg && e.behavior === 'solid')
          );
        };

        for (const crate of runtimeCrates) {
          if (hiddenElementIds.has(crate.id)) continue;
          if (crate.fadeInTimer > 0) {
            crate.fadeInTimer = Math.max(0, crate.fadeInTimer - dt);
          }
          if (crate.broken) {
            if (crate.elem.crateRespawn !== false) {
              crate.respawnTimer -= dt;
              if (crate.respawnTimer <= 0) {
                crate.x = crate.startX;
                crate.y = crate.startY;
                crate.prevX = crate.x;
                crate.prevY = crate.y;
                crate.vx = 0;
                crate.vy = 0;
                crate.onGround = false;
                crate.onIce = false;
                crate.ridingPlatformId = null;
                crate.broken = false;
                crate.fadeInTimer = 0.35;
                for (let p = 0; p < 10; p++) {
                  particles.push({
                    x: crate.x + crate.width / 2,
                    y: crate.y + crate.height / 2,
                    vx: (Math.random() - 0.5) * 3.8,
                    vy: (Math.random() - 0.5) * 3.8,
                    color: '#fde68a',
                    size: 2.8 + Math.random() * 2,
                    alpha: 1,
                    life: 0,
                    maxLife: 18,
                  });
                }
              }
            }
            continue;
          }

          if (crate.portalCooldown > 0) {
            crate.portalCooldown = Math.max(0, crate.portalCooldown - dt);
          }
          if (crate.portalLockId) {
            const lockedPortal = elements.find(
              (el) => el.id === crate.portalLockId && el.type === 'portal' && !hiddenElementIds.has(el.id)
            );
            if (
              !lockedPortal ||
              crate.x >= lockedPortal.x + lockedPortal.width ||
              crate.x + crate.width <= lockedPortal.x ||
              crate.y >= lockedPortal.y + lockedPortal.height ||
              crate.y + crate.height <= lockedPortal.y
            ) {
              crate.portalLockId = null;
            }
          }

          crate.prevX = crate.x;
          crate.prevY = crate.y;

          // Carry crate on moving platform if resting on one
          if (crate.ridingPlatformId) {
            const dpCarry = dynamicPlatformById.get(crate.ridingPlatformId);
            if (
              dpCarry &&
              dpCarry.collapseState !== 'broken' &&
              dpCarry.collapseState !== 'falling'
            ) {
              crate.x += dpCarry.elem.x - dpCarry.prevX;
              crate.y += dpCarry.elem.y - dpCarry.prevY;
            }
          }

          // Water buoyancy & wind/boost forces on crate
          let crateInWater = false;
          for (const elem of elements) {
            if (hiddenElementIds.has(elem.id)) continue;
            if (elem.type === 'water') {
              if (
                crate.x + 4 < elem.x + elem.width &&
                crate.x + crate.width - 4 > elem.x &&
                crate.y + 4 < elem.y + elem.height &&
                crate.y + crate.height - 4 > elem.y
              ) {
                crateInWater = true;
              }
            } else if (elem.type === 'windfan') {
              const zone = getWindZoneRect(
                elem.x,
                elem.y,
                elem.width,
                elem.height,
                elem.windDir || 'up',
                elem.windRange ?? 180
              );
              if (
                crate.x < zone.x + zone.width &&
                crate.x + crate.width > zone.x &&
                crate.y < zone.y + zone.height &&
                crate.y + crate.height > zone.y
              ) {
                const power = Math.max(0.35, Math.min(2.4, (elem.windStrength ?? 100) / 100));
                const wDir = elem.windDir || 'up';
                if (wDir === 'up') crate.vy = Math.max(crate.vy - 0.65 * power, -6.5 * power);
                else if (wDir === 'down') crate.vy = Math.min(crate.vy + 0.45 * power, 8.5 * power);
                else if (wDir === 'left') crate.vx = Math.max(crate.vx - 0.45 * power, -5.5 * power);
                else if (wDir === 'right') crate.vx = Math.min(crate.vx + 0.45 * power, 5.5 * power);
              }
            } else if (elem.type === 'boostpad') {
              if (
                crate.x < elem.x + elem.width &&
                crate.x + crate.width > elem.x &&
                crate.y < elem.y + elem.height + 4 &&
                crate.y + crate.height > elem.y - 4
              ) {
                const dirSign = elem.boostDir === 'left' ? -1 : 1;
                crate.vx = dirSign * 9.5;
              }
            } else if (elem.type === 'blackhole') {
              const bhCx = elem.x + elem.width / 2;
              const bhCy = elem.y + elem.height / 2;
              const cCx = crate.x + crate.width / 2;
              const cCy = crate.y + crate.height / 2;
              const dx = bhCx - cCx;
              const dy = bhCy - cCy;
              const dist = Math.hypot(dx, dy);
              const pullRadius = Math.max(60, elem.blackHoleRadius ?? 160);
              if (dist > 4 && dist <= pullRadius) {
                const strength = Math.max(80, elem.blackHoleStrength ?? 420);
                const falloff = 1 - dist / pullRadius;
                const accel = (strength / 420) * 0.48 * (0.3 + 0.7 * falloff * falloff) * (dt * 60);
                crate.vx += (dx / dist) * accel;
                crate.vy += (dy / dist) * accel;
              }
            }
          }

          if (crateInWater) {
            crate.vy = Math.max(-3.5, Math.min(2.6, crate.vy + 0.14 - 0.24));
            crate.vx *= 0.9;
          } else {
            crate.vy = Math.min(crate.vy + crateGravity, crateMaxFall);
            crate.vx *= crate.onGround ? (crate.onIce ? 0.955 : 0.78) : 0.92;
          }
          if (Math.abs(crate.vx) < 0.04) crate.vx = 0;

          // Crate Horizontal Move & Collisions
          crate.x += crate.vx;
          for (const elem of elements) {
            if (!isCrateSolidObstacle(elem)) continue;
            if (
              crate.x < elem.x + elem.width &&
              crate.x + crate.width > elem.x &&
              crate.y < elem.y + elem.height &&
              crate.y + crate.height > elem.y
            ) {
              if (elem.type === 'bouncewall') {
                const hitFromLeft = crate.x + crate.width / 2 < elem.x + elem.width / 2;
                crate.x = hitFromLeft ? elem.x - crate.width : elem.x + elem.width;
                crate.vx = hitFromLeft ? -7.2 : 7.2;
                crate.vy = -5.5;
                bounceWallFlash.set(elem.id, 1);
              } else if (crate.vx > 0) {
                crate.x = elem.x - crate.width;
                crate.vx = 0;
              } else if (crate.vx < 0) {
                crate.x = elem.x + elem.width;
                crate.vx = 0;
              }
            }
          }
          for (const other of runtimeCrates) {
            if (other === crate || other.broken || hiddenElementIds.has(other.id)) continue;
            if (
              crate.x < other.x + other.width &&
              crate.x + crate.width > other.x &&
              crate.y + 2 < other.y + other.height &&
              crate.y + crate.height - 2 > other.y
            ) {
              if (crate.vx > 0) {
                crate.x = other.x - crate.width;
                crate.vx = 0;
              } else if (crate.vx < 0) {
                crate.x = other.x + other.width;
                crate.vx = 0;
              }
            }
          }

          // Crate Vertical Move & Collisions
          crate.onGround = false;
          crate.onIce = false;
          crate.ridingPlatformId = null;
          crate.y += crate.vy;

          for (const elem of elements) {
            if (hiddenElementIds.has(elem.id)) continue;
            const dpState = dynamicPlatformById.get(elem.id);
            if (isCrateSolidObstacle(elem)) {
              if (
                crate.x < elem.x + elem.width &&
                crate.x + crate.width > elem.x &&
                crate.y < elem.y + elem.height &&
                crate.y + crate.height > elem.y
              ) {
                if (crate.vy >= 0) {
                  crate.y = elem.y - crate.height;
                  crate.vy = 0;
                  crate.onGround = true;
                  if (elem.type === 'ice') crate.onIce = true;
                  if (elem.type === 'crumble' && dpState && dpState.collapseState === 'idle') {
                    crate.ridingPlatformId = elem.id;
                    dpState.collapseState = 'shaking';
                    dpState.stateTimerMs = elem.fallDelayMs ?? 450;
                  }
                } else {
                  crate.y = elem.y + elem.height;
                  crate.vy = 0;
                }
              }
            } else if (
              elem.type === 'platform' ||
              elem.type === 'scaffold' ||
              elem.type === 'movingplatform' ||
              elem.type === 'fallingplatform'
            ) {
              if (dpState && dpState.collapseState === 'broken') continue;
              const platDy = dpState ? dpState.elem.y - dpState.prevY : 0;
              const topPad = Math.max(14, Math.abs(platDy) + Math.abs(crate.vy) + 6);
              if (
                crate.x < elem.x + elem.width &&
                crate.x + crate.width > elem.x &&
                crate.y + crate.height >= elem.y - 2 &&
                crate.y + crate.height <= elem.y + topPad &&
                crate.vy >= Math.min(0, platDy)
              ) {
                crate.y = elem.y - crate.height;
                crate.vy = 0;
                crate.onGround = true;
                if (dpState) {
                  crate.ridingPlatformId = elem.id;
                  if (elem.type === 'fallingplatform' && dpState.collapseState === 'idle') {
                    dpState.collapseState = 'shaking';
                    dpState.stateTimerMs = elem.fallDelayMs ?? 250;
                  }
                }
              }
            } else if (elem.type === 'spring') {
              if (
                crate.x < elem.x + elem.width &&
                crate.x + crate.width > elem.x &&
                crate.y + crate.height >= elem.y &&
                crate.y + crate.height <= elem.y + elem.height + 8 &&
                crate.vy > 0
              ) {
                crate.vy = -12.5;
                crate.onGround = false;
                sounds.playSpring();
              }
            }
          }

          // Stack crates on other active crates
          for (const other of runtimeCrates) {
            if (other === crate || other.broken || hiddenElementIds.has(other.id)) continue;
            if (
              crate.x + 2 < other.x + other.width &&
              crate.x + crate.width - 2 > other.x &&
              crate.y < other.y + other.height &&
              crate.y + crate.height > other.y
            ) {
              if (crate.vy >= 0 && crate.y + crate.height - crate.vy <= other.y + 14) {
                crate.y = other.y - crate.height;
                crate.vy = 0;
                crate.onGround = true;
              } else if (crate.vy < 0) {
                crate.y = other.y + other.height;
                crate.vy = 0;
              }
            }
          }

          // Moving/falling Pushable Crates smash enemies (including Shield Guards)
          if (Math.abs(crate.vx) > 0.35 || Math.abs(crate.vy) > 0.55) {
            for (const en of runtimeEnemies) {
              if (en.isSquished || en.kind === 'boss' || en.kind === 'dragon' || en.kind === 'spikeball') {
                continue;
              }
              if (
                crate.x < en.x + en.width &&
                crate.x + crate.width > en.x &&
                crate.y < en.y + en.height &&
                crate.y + crate.height > en.y
              ) {
                en.hp = 0;
                en.isSquished = true;
                en.squishTimer = 45;
                en.vx = 0;
                spawnDeathParticles(en.x + en.width / 2, en.y + en.height / 2, '#94a3b8');
                sounds.playLand();
                if (en.hasKey) {
                  heldKeysByColor.treasure = (heldKeysByColor.treasure || 0) + 1;
                  syncKeyHud();
                  sounds.playKey();
                }
              }
            }
          }

          // Portal Teleport for Pushable Crates
          if (crate.portalCooldown <= 0) {
            for (const elem of elements) {
              if (
                elem.type !== 'portal' ||
                hiddenElementIds.has(elem.id) ||
                elem.id === crate.portalLockId
              ) {
                continue;
              }
              if (
                crate.x < elem.x + elem.width &&
                crate.x + crate.width > elem.x &&
                crate.y < elem.y + elem.height &&
                crate.y + crate.height > elem.y
              ) {
                const ch = elem.portalChannel || 'A';
                const sameCh = elements.filter(
                  (pl) =>
                    pl.type === 'portal' &&
                    !hiddenElementIds.has(pl.id) &&
                    (pl.portalChannel || 'A') === ch &&
                    (!elem.portalScopeId || pl.portalScopeId === elem.portalScopeId)
                );
                if (sameCh.length >= 2) {
                  const idx = sameCh.findIndex((pl) => pl.id === elem.id);
                  const tgt = sameCh[(idx + 1) % sameCh.length];
                  const pColor = PORTAL_CHANNEL_COLORS[ch].glow;
                  spawnPortalRingFx(elem, pColor);
                  crate.x = tgt.x + tgt.width / 2 - crate.width / 2;
                  crate.y =
                    crate.height <= tgt.height
                      ? tgt.y + tgt.height / 2 - crate.height / 2
                      : tgt.y + tgt.height - crate.height;
                  crate.portalLockId = tgt.id;
                  crate.portalCooldown = 0.35;
                  crate.fadeInTimer = 0.2;
                  sounds.playPortalWarp();
                  spawnPortalRingFx(tgt, pColor);
                  for (let p = 0; p < 10; p++) {
                    const ang = Math.random() * Math.PI * 2;
                    const spd = 1.2 + Math.random() * 3.2;
                    particles.push({
                      x: tgt.x + tgt.width / 2,
                      y: tgt.y + tgt.height / 2,
                      vx: Math.cos(ang) * spd,
                      vy: Math.sin(ang) * spd,
                      color: pColor,
                      size: 2.5 + Math.random() * 2,
                      alpha: 1,
                      life: 0,
                      maxLife: 18,
                    });
                  }
                  break;
                }
              }
            }
          }

          // Lava or Void breaks crate (with optional respawn)
          let crateDestroyed = (!liveMap.disableBottomDeathLine && crate.y > 1800) || crate.y < -2200;
          if (!crateDestroyed) {
            for (const lava of lavaElements) {
              if (
                crate.x + 3 < lava.x + lava.width - 3 &&
                crate.x + crate.width - 3 > lava.x + 3 &&
                crate.y + crate.height > lava.y + 6 &&
                crate.y < lava.y + lava.height
              ) {
                crateDestroyed = true;
                break;
              }
            }
          }
          if (!crateDestroyed) {
            for (const elem of elements) {
              if (elem.type !== 'blackhole' || hiddenElementIds.has(elem.id)) continue;
              const bhCx = elem.x + elem.width / 2;
              const bhCy = elem.y + elem.height / 2;
              const coreRadius = Math.min(elem.width, elem.height) * 0.36;
              if (
                Math.hypot(crate.x + crate.width / 2 - bhCx, crate.y + crate.height / 2 - bhCy) <=
                coreRadius + 6
              ) {
                crateDestroyed = true;
                break;
              }
            }
          }
          if (crateDestroyed) {
            crate.broken = true;
            crate.respawnTimer = 1.4;
            for (let p = 0; p < 12; p++) {
              particles.push({
                x: crate.x + crate.width / 2,
                y: crate.y + crate.height / 2,
                vx: (Math.random() - 0.5) * 4.5,
                vy: -Math.random() * 4.5,
                color: p % 2 === 0 ? '#f97316' : '#d97706',
                size: 3 + Math.random() * 2.5,
                alpha: 1,
                life: 0,
                maxLife: 20,
              });
            }
          }
        }

        // Carry player if standing on a moving/sliding crate
        if (standingCrateId) {
          const standingCrate = runtimeCrates.find((c) => c.id === standingCrateId && !c.broken);
          if (standingCrate) {
            player.x += standingCrate.x - standingCrate.prevX;
            player.y += standingCrate.y - standingCrate.prevY;
          }
        }
      }

      const stickDeadzone = gpBindings.stickDeadzone || 0.24;
      const stickActive = Math.abs(gp.moveX) > stickDeadzone;
      if (gp.connected && !isInputCaptureActive()) {
        if (ctrlJumpHeld && !prevGamepadJump && !hasControllerFocus()) {
          inputRef.current.jumpPressed = true;
        }
        if (!ctrlJumpHeld && prevGamepadJump && !inputRef.current.up && player.vy * gravityDir < -3) {
          player.vy *= 0.45;
        }
        prevGamepadJump = ctrlJumpHeld;
      } else {
        prevGamepadJump = false;
      }

      // Mobile Virtual Joystick input (push up to jump in single-joystick mode; left/right in all modes)
      const joyX = joystickAxisRef.current.x;
      const joyY = joystickAxisRef.current.y;
      const joyActive = Math.abs(joyX) > 0.16;
      const joyUpNow =
        gameplayPrefsRef.current.mobileControlStyle !== 'side_by_side' && joyY <= -0.42;
      if (joyUpNow && !prevJoyUpRef.current) {
        inputRef.current.jumpPressed = true;
      } else if (!joyUpNow && prevJoyUpRef.current && !inputRef.current.up && !touchJumpHeldRef.current && player.vy * gravityDir < -3) {
        player.vy *= 0.45;
      }
      prevJoyUpRef.current = joyUpNow;

      // Dedicated Mobile Jump Button input (Side-by-Side & Foldable L-Shape Mode)
      const touchJumpNow = touchJumpHeldRef.current;
      if (touchJumpNow && !prevTouchJumpHeldRef.current) {
        inputRef.current.jumpPressed = true;
      } else if (
        !touchJumpNow &&
        prevTouchJumpHeldRef.current &&
        !inputRef.current.up &&
        !joyUpNow &&
        player.vy * gravityDir < -3
      ) {
        player.vy *= 0.45;
      }
      prevTouchJumpHeldRef.current = touchJumpNow;

      // Experimental AR Mode hand tracking input (shared 1-6 players on one device)
      // - Left hand moves LEFT only (returning to center gives 0, never RIGHT)
      // - Right hand moves RIGHT only (returning to center gives 0, never LEFT)
      // - Raising 1 or both hands triggers STRICTLY ONE single jump ("boom boom")
      const arState = arInputRef.current;
      const arActive = arModeEnabledRef.current && arState.active;
      const arMoveX = arActive ? arState.moveX : 0;
      const arMoveActive = Math.abs(arMoveX) > 0.12;
      const arJumpTriggered =
        arActive && arState.jumpSeq !== prevArJumpSeqRef.current;
      prevArJumpSeqRef.current = arState.jumpSeq;
      if (arJumpTriggered) {
        const canArJump =
          player.isGrounded || player.coyoteTimer > 0 || inWater || inZeroGZone;
        if (canArJump) {
          inputRef.current.jumpPressed = true;
        }
      }

      // Step extra AR players (P2..P6) sharing this exact same screen & map
      let anyExtraArActivity = false;
      const activeArCount = arModeEnabledRef.current ? Math.max(1, Math.min(6, arPlayerCountRef.current)) : 1;
      if (activeArCount > 1) {
        const extraGravity = (activeGameMode === 'low_gravity' ? 0.28 : 0.52) * gravityScale;
        const extraMaxFall = (activeGameMode === 'low_gravity' ? 8.5 : 13.5) * Math.max(0.6, Math.sqrt(gravityScale));
        const extraAccel = 0.85 * Math.max(0.7, speedScale);
        const extraMaxSpeed = 5.6 * speedScale;
        const extraJumpVy = activeGameMode === 'low_gravity' ? -10.2 : -11.2;

        const isElemSolidForExtra = (elem: LevelElement): boolean => {
          if (hiddenElementIds.has(elem.id)) return false;
          if (
            elem.type === 'ground' ||
            elem.type === 'grass' ||
            elem.type === 'ice' ||
            elem.type === 'slime' ||
            elem.type === 'haybale' ||
            elem.type === 'bouncewall' ||
            elem.type === 'windfan' ||
            elem.type === 'conveyor' ||
            elem.type === 'glassblock' ||
            elem.type === 'metal' ||
            elem.type === 'brick' ||
            elem.type === 'wood' ||
            elem.type === 'stone' ||
            elem.type === 'girder' ||
            elem.type === 'platform' ||
            elem.type === 'movingplatform' ||
            elem.type === 'exp_rainbow_bounce' ||
            elem.type === 'exp_surprise_box' ||
            elem.type === 'exp_turbo_ice'
          ) {
            return true;
          }
          if (elem.type === 'beatblock' && isBeatBlockSolid(elem.beatColor, beatSec)) return true;
          if (elem.type === 'bridgeblock' && isBridgeBlockSolid(elem)) return true;
          if (elem.type === 'door' && !openedDoorIds.has(elem.id)) return true;
          return false;
        };

        for (let ei = 0; ei < activeArCount - 1; ei += 1) {
          const ep = arExtraPlayersRef.current[ei];
          const slotRef = arAllInputRefs.current[ei + 1].current;
          if (!ep.initialized) {
            ep.x = player.x + (ei + 1) * 34;
            ep.y = player.y;
            ep.vx = 0;
            ep.vy = 0;
            ep.isGrounded = false;
            ep.prevJumpSeq = slotRef.jumpSeq;
            ep.initialized = true;
          }

          const slotMoveX = slotRef.active ? slotRef.moveX : 0;
          const slotMoveActive = Math.abs(slotMoveX) > 0.12;
          const slotJumpTriggered = slotRef.active && slotRef.jumpSeq !== ep.prevJumpSeq;
          ep.prevJumpSeq = slotRef.jumpSeq;

          if (slotMoveActive || slotJumpTriggered) {
            anyExtraArActivity = true;
          }

          if (slotMoveX < -0.12) {
            ep.vx = Math.max(ep.vx - extraAccel, -extraMaxSpeed * Math.min(1, Math.abs(slotMoveX) * 1.15));
            ep.facing = 'left';
          } else if (slotMoveX > 0.12) {
            ep.vx = Math.min(ep.vx + extraAccel, extraMaxSpeed * Math.min(1, Math.abs(slotMoveX) * 1.15));
            ep.facing = 'right';
          } else {
            ep.vx *= 0.82;
            if (Math.abs(ep.vx) < 0.08) ep.vx = 0;
          }

          // Strictly single jump ("boom boom"): only jumps when grounded
          if (slotJumpTriggered && ep.isGrounded) {
            ep.vy = extraJumpVy;
            ep.isGrounded = false;
            ep.squashX = 0.72;
            ep.squashY = 1.35;
            sounds.playJump();
          }

          ep.vy = Math.min(extraMaxFall, ep.vy + extraGravity);

          // Horizontal move + solid collision
          ep.x += ep.vx;
          for (const elem of elements) {
            if (!isElemSolidForExtra(elem)) continue;
            if (
              ep.x < elem.x + elem.width &&
              ep.x + ep.width > elem.x &&
              ep.y < elem.y + elem.height &&
              ep.y + ep.height > elem.y
            ) {
              if (ep.vx > 0) {
                ep.x = elem.x - ep.width;
                ep.vx = 0;
              } else if (ep.vx < 0) {
                ep.x = elem.x + elem.width;
                ep.vx = 0;
              }
            }
          }

          // Vertical move + solid collision
          const wasGrounded = ep.isGrounded;
          ep.isGrounded = false;
          ep.y += ep.vy;
          for (const elem of elements) {
            if (!isElemSolidForExtra(elem)) continue;
            if (
              ep.x < elem.x + elem.width &&
              ep.x + ep.width > elem.x &&
              ep.y < elem.y + elem.height &&
              ep.y + ep.height > elem.y
            ) {
              if (ep.vy >= 0) {
                ep.y = elem.y - ep.height;
                if (!wasGrounded && ep.vy > 3) {
                  ep.squashX = 1.28;
                  ep.squashY = 0.74;
                }
                ep.vy = 0;
                ep.isGrounded = true;
              } else if (ep.vy < 0) {
                ep.y = elem.y + elem.height;
                ep.vy = 0;
              }
            }
          }

          ep.squashX += (1 - ep.squashX) * 0.2;
          ep.squashY += (1 - ep.squashY) * 0.2;

          // Respawn beside P1 if falling off the map
          if ((!liveMap.disableBottomDeathLine && ep.y > 1800) || ep.y < -2200) {
            ep.x = player.x + (ei + 1) * 28;
            ep.y = player.y - 16;
            ep.vx = 0;
            ep.vy = 0;
            ep.isGrounded = false;
          }
        }
      }

      // Idle Sleep & Auto-Pause timer (30s drowsy, 60s asleep + floating Zs, 90s auto-pause)
      const hasPlayerActivity = Boolean(
        inputRef.current.left ||
          inputRef.current.right ||
          inputRef.current.up ||
          inputRef.current.down ||
          inputRef.current.jumpPressed ||
          ctrlMoveLeftBtn ||
          ctrlMoveRightBtn ||
          ctrlMoveDownBtn ||
          ctrlJumpHeld ||
          stickActive ||
          joyActive ||
          joyUpNow ||
          touchJumpNow ||
          arMoveActive ||
          arJumpTriggered ||
          anyExtraArActivity
      );
      if (player.dead) {
        idleSecondsRef.current = 0;
        sleepZSpawnAccumRef.current = 0;
        sleepZParticlesRef.current = [];
      } else if (hasPlayerActivity) {
        idleSecondsRef.current = 0;
        sleepZSpawnAccumRef.current = 0;
        sleepZParticlesRef.current = [];
      } else {
        idleSecondsRef.current += dt;
        const zList = sleepZParticlesRef.current;
        if (idleSecondsRef.current >= 60) {
          sleepZSpawnAccumRef.current += dt;
          if (sleepZSpawnAccumRef.current >= 0.72) {
            sleepZSpawnAccumRef.current = 0;
            const headOffsetX = player.facing === 'right' ? player.width * 0.68 : player.width * 0.32;
            const headY = gravityDir === 1 ? player.y - 4 : player.y + player.height + 4;
            zList.push({
              x: player.x + headOffsetX,
              y: headY,
              vy: gravityDir === 1 ? -24 - Math.random() * 8 : 24 + Math.random() * 8,
              size: 10 + Math.random() * 6,
              life: 0,
              maxLife: 2.2,
              phase: Math.random() * Math.PI * 2,
            });
          }
        }
        for (let zi = zList.length - 1; zi >= 0; zi -= 1) {
          const zp = zList[zi];
          zp.life += dt;
          zp.y += zp.vy * dt;
          if (zp.life >= zp.maxLife) {
            zList.splice(zi, 1);
          }
        }
        if (idleSecondsRef.current >= 90 && !showConsolePauseMenuRef.current) {
          setIdleAutoPaused(true);
          setPauseMenuTab('main');
          setShowConsolePauseMenu(true);
        }
      }

      // Update Moving Sawblades
      for (const sb of sawbladesState) {
        const range = Math.max(0, sb.elem.moveRange ?? 120);
        const speed = Math.max(0.25, sb.elem.moveSpeed ?? 2.4);
        sb.spinAngle += dt * (4.8 + speed * 1.8);
        if (range > 0) {
          sb.phase += dt * speed * 1.25;
          const offset = Math.sin(sb.phase) * range;
          if ((sb.elem.moveAxis || 'horizontal') === 'vertical') {
            sb.elem.x = sb.initialX;
            sb.elem.y = sb.initialY + offset;
          } else {
            sb.elem.x = sb.initialX + offset;
            sb.elem.y = sb.initialY;
          }
        }
      }

      // Horizontal Movement Physics (Keyboard / Mobile Joystick + Controller Joysticks + Ice / Turbo Ice / Slime / Water / Boost Momentum + Plugin Speed Scale)
      const turboScale = standingOnTurboIce ? 1.62 : 1;
      const accel =
        (inWater ? 0.45 : touchingSlime ? 0.36 : standingOnTurboIce ? 1.15 : standingOnIce ? 0.24 : 0.85) *
        Math.max(0.7, speedScale);
      const maxSpeed =
        (inWater ? 3.8 : touchingSlime ? 2.55 : standingOnIce ? 6.2 : 5.6) *
        turboScale *
        speedScale;
      const friction = inWater
        ? 0.9
        : touchingSlime
        ? 0.65
        : standingOnTurboIce
        ? 0.94
        : standingOnIce
        ? 0.985
        : boostMomentumTimer > 0
        ? 0.965
        : 0.82;

      if (
        inputRef.current.left ||
        ctrlMoveLeftBtn ||
        (stickActive && gp.moveX < -stickDeadzone) ||
        (joyActive && joyX < -0.16) ||
        (arMoveActive && arMoveX < -0.12)
      ) {
        const analogRatio =
          inputRef.current.left || ctrlMoveLeftBtn
            ? 1
            : Math.max(
                stickActive && gp.moveX < -stickDeadzone
                  ? Math.min(1, Math.abs(gp.moveX) * 1.15)
                  : 0,
                joyActive && joyX < -0.16 ? Math.min(1, Math.abs(joyX) * 1.15) : 0,
                arMoveActive && arMoveX < -0.12 ? Math.min(1, Math.abs(arMoveX) * 1.15) : 0
              );
        const targetMax = maxSpeed * analogRatio;
        if (boostMomentumTimer > 0 && player.vx < -targetMax) {
          player.vx *= 0.985;
        } else {
          player.vx = Math.max(player.vx - accel, -targetMax);
        }
        player.facing = 'left';
      } else if (
        inputRef.current.right ||
        ctrlMoveRightBtn ||
        (stickActive && gp.moveX > stickDeadzone) ||
        (joyActive && joyX > 0.16) ||
        (arMoveActive && arMoveX > 0.12)
      ) {
        const analogRatio =
          inputRef.current.right || ctrlMoveRightBtn
            ? 1
            : Math.max(
                stickActive && gp.moveX > stickDeadzone
                  ? Math.min(1, Math.abs(gp.moveX) * 1.15)
                  : 0,
                joyActive && joyX > 0.16 ? Math.min(1, Math.abs(joyX) * 1.15) : 0,
                arMoveActive && arMoveX > 0.12 ? Math.min(1, Math.abs(arMoveX) * 1.15) : 0
              );
        const targetMax = maxSpeed * analogRatio;
        if (boostMomentumTimer > 0 && player.vx > targetMax) {
          player.vx *= 0.985;
        } else {
          player.vx = Math.min(player.vx + accel, targetMax);
        }
        player.facing = 'right';
      } else {
        player.vx *= friction;
        if (Math.abs(player.vx) < 0.08) player.vx = 0;
      }

      if ((standingOnIce || standingOnTurboIce) && player.isGrounded && Math.abs(player.vx) > 2.2 && Math.random() < (standingOnTurboIce ? 0.55 : 0.35)) {
        particles.push({
          x: player.x + player.width / 2 + (Math.random() - 0.5) * 12,
          y: gravityDir === 1 ? player.y + player.height - 2 : player.y + 2,
          vx: -player.vx * 0.18 + (Math.random() - 0.5) * 0.8,
          vy: gravityDir === 1 ? -0.4 - Math.random() * 0.8 : 0.4 + Math.random() * 0.8,
          color: standingOnTurboIce ? (Math.random() > 0.4 ? '#22d3ee' : '#38bdf8') : (Math.random() > 0.4 ? '#e0f2fe' : '#7dd3fc'),
          size: 2.5 + Math.random() * 2,
          alpha: 0.85,
          life: 0,
          maxLife: 16,
          shape: standingOnTurboIce ? 'spark' : 'circle',
        });
      }

      // Gravity & Water Buoyancy (Moon Physics + Plugin Gravity Scale + Gravity Flip direction)
      const waterDiveHeld = Boolean(
        inputRef.current.down ||
          ctrlMoveDownBtn ||
          (gp.connected && gp.moveY > stickDeadzone) ||
          joyY >= 0.42
      );
      if (inWater) {
        const waterGravity = 0.15 * gravityScale;
        const maxSinkSpeed = waterDiveHeld ? 5.6 : 3.4;
        player.vy += waterGravity * gravityDir;
        player.vy =
          gravityDir === 1
            ? Math.min(player.vy, maxSinkSpeed)
            : Math.max(player.vy, -maxSinkSpeed);

        const holdingSwim =
          inputRef.current.up ||
          inputRef.current.jumpPressed ||
          ctrlJumpHeld ||
          joyUpNow ||
          touchJumpNow;
        if (holdingSwim) {
          const swimLift = inputRef.current.jumpPressed ? -5.0 : -4.2;
          if (gravityDir === 1) {
            player.vy = Math.max(swimLift, player.vy - 0.65);
          } else {
            player.vy = Math.min(-swimLift, player.vy + 0.65);
          }
          inputRef.current.jumpPressed = false;
          if (swimStrokeCooldown <= 0) {
            swimStrokeCooldown = 0.22;
            sounds.playSwimStroke();
            for (let i = 0; i < 3; i++) {
              particles.push({
                x: player.x + player.width / 2 + (Math.random() - 0.5) * 14,
                y: player.y + player.height * 0.6,
                vx: (Math.random() - 0.5) * 1.2,
                vy: -0.9 - Math.random() * 1.2,
                color: '#e0f2fe',
                size: 2 + Math.random() * 2,
                alpha: 0.8,
                life: 0,
                maxLife: 22,
                shape: 'bubble',
              });
            }
          }
        } else if (waterDiveHeld) {
          const diveAccel = 0.48 * Math.max(0.75, Math.sqrt(gravityScale));
          if (gravityDir === 1) {
            player.vy = Math.min(maxSinkSpeed, Math.max(player.vy + diveAccel, 2.2));
          } else {
            player.vy = Math.max(-maxSinkSpeed, Math.min(player.vy - diveAccel, -2.2));
          }
          if (swimStrokeCooldown <= 0) {
            swimStrokeCooldown = 0.24;
            for (let i = 0; i < 2; i++) {
              particles.push({
                x: player.x + player.width / 2 + (Math.random() - 0.5) * 10,
                y: player.y + (gravityDir === 1 ? 2 : player.height - 2),
                vx: (Math.random() - 0.5) * 1.0,
                vy: gravityDir === 1 ? -1.1 - Math.random() * 1.1 : 1.1 + Math.random() * 1.1,
                color: '#bae6fd',
                size: 1.8 + Math.random() * 1.8,
                alpha: 0.82,
                life: 0,
                maxLife: 20,
                shape: 'bubble',
              });
            }
          }
        }
        pluginJustJumped = false;
      } else {
        const phaseFloatScale = phaseTimer > 0 ? 0.68 : 1;
        const zeroGScale = inZeroGZone ? 0.24 : 1;
        const gravity =
          (activeGameMode === 'low_gravity' ? 0.28 : 0.52) * gravityScale * phaseFloatScale * zeroGScale;
        let maxFallSpeed = (activeGameMode === 'low_gravity' ? 8.5 : 13.5) * Math.max(0.6, Math.sqrt(gravityScale));
        if (inZeroGZone) {
          maxFallSpeed = Math.min(maxFallSpeed, 4.2);
        } else if (activeMorphKind === 'flyer') {
          maxFallSpeed = Math.min(maxFallSpeed, 4.4);
        } else if (phaseTimer > 0) {
          maxFallSpeed = Math.min(maxFallSpeed, 7.2);
        }
        player.vy += gravity * gravityDir;
        player.vy =
          gravityDir === 1
            ? Math.min(player.vy, maxFallSpeed)
            : Math.max(player.vy, -maxFallSpeed);

        if (inZeroGZone && !player.isGrounded) {
          const holdingZeroGUp =
            inputRef.current.up ||
            inputRef.current.jumpPressed ||
            ctrlJumpHeld ||
            joyUpNow ||
            touchJumpNow;
          if (holdingZeroGUp) {
            if (gravityDir === 1) {
              player.vy = Math.max(-5.2, player.vy - 0.42);
            } else {
              player.vy = Math.min(5.2, player.vy + 0.42);
            }
          } else if (waterDiveHeld) {
            if (gravityDir === 1) {
              player.vy = Math.min(4.8, player.vy + 0.35);
            } else {
              player.vy = Math.max(-4.8, player.vy - 0.35);
            }
          }
          if (Math.random() < 0.22) {
            particles.push({
              x: player.x + Math.random() * player.width,
              y: player.y + Math.random() * player.height,
              vx: (Math.random() - 0.5) * 0.6,
              vy: (Math.random() - 0.5) * 0.6,
              color: '#c7d2fe',
              size: 2 + Math.random() * 1.5,
              alpha: 0.7,
              life: 0,
              maxLife: 20,
              shape: 'circle',
            });
          }
        }

        // Coyote time & Jump buffer logic
        if (player.isGrounded) {
          player.coyoteTimer = 7; // frames of grace
        } else if (player.coyoteTimer > 0) {
          player.coyoteTimer -= 1;
        }

        if (inputRef.current.jumpPressed) {
          player.jumpBufferTimer = 6;
          inputRef.current.jumpPressed = false;
        } else if (player.jumpBufferTimer > 0) {
          player.jumpBufferTimer -= 1;
        }

        // Execute Jump (reduced jump height when on slime; boosted for Hopper morph)
        pluginJustJumped = false;
        const holdingAirGlide = Boolean(
          activeMorphKind === 'flyer' &&
            !player.isGrounded &&
            (inputRef.current.up || ctrlJumpHeld || joyUpNow || touchJumpNow)
        );
        if (holdingAirGlide) {
          player.vy = gravityDir === 1 ? Math.min(player.vy, 1.4) : Math.max(player.vy, -1.4);
        }
        if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
          const baseJump = (activeGameMode === 'low_gravity' ? -10.2 : -11.2) * (activeMorphKind === 'hopper' ? 1.18 : 1);
          player.vy = (touchingSlime ? baseJump * 0.66 : baseJump) * gravityDir;
          player.coyoteTimer = 0;
          player.jumpBufferTimer = 0;
          player.isGrounded = false;
          player.squashX = 0.72;
          player.squashY = 1.35;
          pluginJustJumped = true;
          sounds.playJump();
        } else if (
          activeMorphKind === 'flyer' &&
          player.jumpBufferTimer > 0 &&
          !player.isGrounded
        ) {
          player.vy = -7.8 * gravityDir;
          player.jumpBufferTimer = 0;
          player.squashX = 0.85;
          player.squashY = 1.18;
          sounds.playJump();
        }
      }

      // Crouch-in-Water Shrink: smoothly shrinks hitbox & cube while crouching in water,
      // and restores smoothly only when surrounding solid clearance permits.
      {
        const targetWaterScale = inWater && waterDiveHeld ? 0.58 : 1;
        let nextWaterScale = waterCrouchScale;
        if (targetWaterScale < waterCrouchScale) {
          nextWaterScale = Math.max(targetWaterScale, waterCrouchScale - dt * 4.8);
        } else if (targetWaterScale > waterCrouchScale) {
          nextWaterScale = Math.min(targetWaterScale, waterCrouchScale + dt * 3.8);
        }
        if (Math.abs(nextWaterScale - waterCrouchScale) > 0.0005) {
          const nextW = Math.max(12, Math.round(30 * playerScale * nextWaterScale));
          const nextH = nextW;
          if (nextW !== player.width || nextH !== player.height) {
            const candX = player.x - (nextW - player.width) / 2;
            const anchorBottom = player.isGrounded && gravityDir === 1;
            const anchorTop = player.isGrounded && gravityDir === -1;
            const candY = anchorBottom
              ? player.y - (nextH - player.height)
              : anchorTop
              ? player.y
              : player.y - (nextH - player.height) / 2;
            const growingWater = nextWaterScale > waterCrouchScale;
            if (!growingWater || !isPlayerBoxBlockedBySolids(candX, candY, nextW, nextH, beatSec)) {
              player.x = candX;
              player.y = candY;
              player.width = nextW;
              player.height = nextH;
              waterCrouchScale = nextWaterScale;
            }
          } else {
            waterCrouchScale = nextWaterScale;
          }
        }
      }

      // Wind Fan Updraft / Directional Air Stream forces
      const windStepScale = dt * 60;
      for (const elem of elements) {
        if (elem.type !== 'windfan' || hiddenElementIds.has(elem.id)) continue;
        const wDir = elem.windDir || 'up';
        const zone = getWindZoneRect(
          elem.x,
          elem.y,
          elem.width,
          elem.height,
          wDir,
          elem.windRange ?? 180
        );
        if (
          player.x < zone.x + zone.width &&
          player.x + player.width > zone.x &&
          player.y < zone.y + zone.height &&
          player.y + player.height > zone.y
        ) {
          const power = (elem.windStrength ?? 100) / 100;
          if (wDir === 'up') {
            player.vy = Math.max(-9.6 * power, player.vy - 0.88 * power * windStepScale);
            player.isGrounded = false;
          } else if (wDir === 'down') {
            player.vy = Math.min(12 * power, player.vy + 0.72 * power * windStepScale);
          } else if (wDir === 'left') {
            player.vx = Math.max(-9.6 * power, player.vx - 0.78 * power * windStepScale);
          } else {
            player.vx = Math.min(9.6 * power, player.vx + 0.78 * power * windStepScale);
          }
          if (Math.random() < 0.25) {
            particles.push({
              x: player.x + Math.random() * player.width,
              y: player.y + Math.random() * player.height,
              vx: wDir === 'left' ? -2.4 : wDir === 'right' ? 2.4 : (Math.random() - 0.5) * 0.8,
              vy: wDir === 'up' ? -2.6 : wDir === 'down' ? 2.6 : (Math.random() - 0.5) * 0.8,
              color: '#e0f2fe',
              size: 2 + Math.random() * 2,
              alpha: 0.75,
              life: 0,
              maxLife: 16,
              shape: 'circle',
            });
          }
        }
      }

      // Black Hole Gravitational Pull & Singularity Core Hazard
      for (const elem of elements) {
        if (elem.type !== 'blackhole' || hiddenElementIds.has(elem.id)) continue;
        const bhCx = elem.x + elem.width / 2;
        const bhCy = elem.y + elem.height / 2;
        const pCx = player.x + player.width / 2;
        const pCy = player.y + player.height / 2;
        const dx = bhCx - pCx;
        const dy = bhCy - pCy;
        const dist = Math.hypot(dx, dy);
        const coreRadius = Math.min(elem.width, elem.height) * 0.34 + 6;
        if (dist <= coreRadius && !player.dead) {
          triggerDeath('spike', `hazard:${elem.id}`);
          continue;
        }
        const pullRadius = Math.max(60, elem.blackHoleRadius ?? 160);
        if (dist > 4 && dist <= pullRadius && !player.dead) {
          const strength = Math.max(80, elem.blackHoleStrength ?? 420);
          const falloff = 1 - dist / pullRadius;
          const accel = (strength / 420) * 0.56 * (0.32 + 0.68 * falloff * falloff) * (dt * 60);
          const pullX = (dx / dist) * accel;
          const pullY = (dy / dist) * accel;
          player.vx += pullX;
          player.vy += pullY;
          if (pullY * gravityDir < -0.18) {
            player.isGrounded = false;
          }
        }
      }

      // Natural squash recovery
      player.squashX += (1 - player.squashX) * 0.15;
      player.squashY += (1 - player.squashY) * 0.15;

      // Grow/shrink spring: visual size chases the hitbox size with a bouncy overshoot.
      scaleVisV += (player.width - scaleVisSize) * SCALE_SPRING_K;
      scaleVisV *= SCALE_SPRING_DAMP;
      scaleVisSize += scaleVisV;
      if (Math.abs(player.width - scaleVisSize) < 0.05 && Math.abs(scaleVisV) < 0.05) {
        scaleVisSize = player.width;
        scaleVisV = 0;
      }

      // Spawn movement trails if avatar config has one (including Shop trails)
      if (invisTimer <= 0 && avatar.trail !== 'none' && (Math.abs(player.vx) > 2 || Math.abs(player.vy) > 2)) {
        let tColor = avatar.color;
        let tShape: Particle['shape'] = 'square';
        let tSize = 5 + Math.random() * 4;
        if (avatar.trail === 'rainbow') {
          const hue = (performance.now() / 8) % 360;
          tColor = `hsl(${hue}, 90%, 60%)`;
        } else if (avatar.trail === 'fire') {
          tColor = Math.random() > 0.5 ? '#f97316' : '#ef4444';
          tShape = 'circle';
        } else if (avatar.trail === 'sparkle') {
          tColor = '#facc15';
          tShape = 'spark';
          tSize = 3 + Math.random() * 3;
        } else if (avatar.trail === 'confetti') {
          const confettiPalette = ['#ef4444', '#3b82f6', '#10b981', '#facc15', '#ec4899'];
          tColor = confettiPalette[Math.floor(Math.random() * confettiPalette.length)];
          tShape = 'square';
          tSize = 4 + Math.random() * 3.5;
        } else if (avatar.trail === 'bubbles') {
          tColor = '#7dd3fc';
          tShape = 'bubble';
          tSize = 4 + Math.random() * 4;
        } else if (avatar.trail === 'lightning') {
          tColor = Math.random() > 0.4 ? '#facc15' : '#22d3ee';
          tShape = 'spark';
          tSize = 4 + Math.random() * 3;
        } else if (avatar.trail === 'hearts') {
          tColor = Math.random() > 0.4 ? '#f43f5e' : '#fb7185';
          tShape = 'heart';
          tSize = 4.5 + Math.random() * 2.5;
        } else if (avatar.trail === 'aurora') {
          const aur = ['#34d399', '#22d3ee', '#a855f7'];
          tColor = aur[Math.floor(Math.random() * aur.length)];
          tShape = 'circle';
          tSize = 5 + Math.random() * 4;
        } else if (avatar.trail === 'stardust') {
          const sd = ['#fde047', '#f8fafc', '#7dd3fc'];
          tColor = sd[Math.floor(Math.random() * sd.length)];
          tShape = 'spark';
          tSize = 3.5 + Math.random() * 3.5;
        } else if (avatar.trail === 'plasma') {
          tColor = Math.random() > 0.5 ? '#c084fc' : '#f472b6';
          tShape = 'circle';
          tSize = 4.5 + Math.random() * 3.5;
        } else if (avatar.trail === 'emerald') {
          tColor = Math.random() > 0.4 ? '#10b981' : '#6ee7b7';
          tShape = 'square';
          tSize = 4 + Math.random() * 3;
        } else if (avatar.trail === 'crimson') {
          tColor = Math.random() > 0.4 ? '#dc2626' : '#f59e0b';
          tShape = 'circle';
          tSize = 4.5 + Math.random() * 3.5;
        } else if (avatar.trail === 'cybergrid') {
          tColor = Math.random() > 0.4 ? '#22d3ee' : '#6366f1';
          tShape = 'square';
          tSize = 4 + Math.random() * 3;
        } else if (avatar.trail === 'glacier') {
          tColor = Math.random() > 0.4 ? '#bae6fd' : '#e0f2fe';
          tShape = 'bubble';
          tSize = 4 + Math.random() * 3.5;
        } else if (avatar.trail === 'cosmic') {
          const cos = ['#6366f1', '#a855f7', '#facc15'];
          tColor = cos[Math.floor(Math.random() * cos.length)];
          tShape = 'spark';
          tSize = 4 + Math.random() * 3.5;
        } else if (avatar.trail === 'solarflare') {
          const sol = ['#f97316', '#fbbf24', '#fef08a'];
          tColor = sol[Math.floor(Math.random() * sol.length)];
          tShape = 'circle';
          tSize = 4.5 + Math.random() * 4;
        } else if (avatar.trail === 'voidmist') {
          const vm = ['#4c1d95', '#7c3aed', '#e879f9'];
          tColor = vm[Math.floor(Math.random() * vm.length)];
          tShape = 'bubble';
          tSize = 4.5 + Math.random() * 3.5;
        } else if (avatar.trail === 'petal') {
          const pet = ['#fb7185', '#f472b6', '#fbcfe8'];
          tColor = pet[Math.floor(Math.random() * pet.length)];
          tShape = 'heart';
          tSize = 3.8 + Math.random() * 2.8;
        } else if (avatar.trail === 'prism') {
          const pri = ['#f472b6', '#38bdf8', '#facc15', '#4ade80'];
          tColor = pri[Math.floor(Math.random() * pri.length)];
          tShape = 'spark';
          tSize = 4 + Math.random() * 3.5;
        } else if (avatar.trail === 'toxic') {
          tColor = Math.random() > 0.4 ? '#84cc16' : '#bef264';
          tShape = 'bubble';
          tSize = 4 + Math.random() * 3.8;
        } else if (avatar.trail === 'frostfire') {
          tColor = Math.random() > 0.5 ? '#38bdf8' : '#f97316';
          tShape = 'spark';
          tSize = 4.5 + Math.random() * 3.5;
        } else if (avatar.trail === 'golden') {
          tColor = Math.random() > 0.4 ? '#fbbf24' : '#fef08a';
          tShape = 'square';
          tSize = 4 + Math.random() * 3.2;
        } else if (avatar.trail === 'shadowstep') {
          tColor = Math.random() > 0.4 ? '#334155' : '#a855f7';
          tShape = 'square';
          tSize = 5 + Math.random() * 3.5;
        }
        trailParticles.push({
          x: player.x + (player.facing === 'left' ? player.width : 0) + (Math.random() - 0.5) * 6,
          y: player.y + player.height * 0.5 + (Math.random() - 0.5) * 6,
          vx: -player.vx * 0.15,
          vy:
            avatar.trail === 'bubbles' ||
            avatar.trail === 'hearts' ||
            avatar.trail === 'glacier' ||
            avatar.trail === 'toxic' ||
            avatar.trail === 'petal'
              ? -0.6 - Math.random() * 0.8
              : -player.vy * 0.15,
          color: tColor,
          size: tSize,
          alpha: 0.78,
          life: 0,
          maxLife: 16,
          shape: tShape,
        });
      }

      // Advance door unlock animations
      for (const [doorId, prog] of doorUnlockAnim.entries()) {
        const nextProg = prog + dt * 2.8;
        if (nextProg >= 1) {
          doorUnlockAnim.delete(doorId);
        } else {
          doorUnlockAnim.set(doorId, nextProg);
        }
      }

      // Collect Keys & Unlock Matching Doors & Treasure Chests before solid collision resolution
      for (const elem of elements) {
        if (hiddenElementIds.has(elem.id)) continue;
        if (elem.type === 'key' && !collectedKeyIds.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedKeyIds.add(elem.id);
            mpSend({ k: 'key', id: elem.id });
            const kColor = resolveKeyColor(elem.keyColor);
            heldKeysByColor[kColor] = (heldKeysByColor[kColor] || 0) + 1;
            syncKeyHud();
            sounds.playKey();
            const kPal = KEY_COLOR_PALETTE[kColor];
            for (let i = 0; i < 14; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.4 + Math.random() * 3.8;
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                color: i % 2 === 0 ? kPal.primary : kPal.light,
                size: 3 + Math.random() * 2.5,
                alpha: 1,
                life: 0,
                maxLife: 22,
                shape: 'spark',
              });
            }
          }
        }

        if (elem.type === 'lockeddoor' && !unlockedDoorIds.has(elem.id)) {
          const pad = 4;
          const nearDoor =
            player.x + player.vx - pad < elem.x + elem.width &&
            player.x + player.vx + player.width + pad > elem.x &&
            player.y - pad < elem.y + elem.height &&
            player.y + player.height + pad > elem.y;
          if (nearDoor) {
            const dColor = resolveKeyColor(elem.keyColor);
            const dPal = KEY_COLOR_PALETTE[dColor];
            if ((heldKeysByColor[dColor] || 0) > 0) {
              heldKeysByColor[dColor] -= 1;
              unlockedDoorIds.add(elem.id);
              mpSend({ k: 'door', id: elem.id });
              doorUnlockAnim.set(elem.id, 0.01);
              syncKeyHud();
              setDoorLockedNotice(null);
              sounds.playDoorUnlock();
              for (let i = 0; i < 18; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.6 + Math.random() * 4.5;
                particles.push({
                  x: elem.x + elem.width / 2,
                  y: elem.y + elem.height / 2,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  color: i % 2 === 0 ? dPal.primary : dPal.light,
                  size: 3.5 + Math.random() * 3,
                  alpha: 1,
                  life: 0,
                  maxLife: 24,
                  shape: 'spark',
                });
              }
            } else {
              const now = performance.now();
              if (now - lastDoorNoticeTime > 1200) {
                lastDoorNoticeTime = now;
                setDoorLockedNotice(`Locked! Find a ${dPal.label} Key to open this door.`);
                window.setTimeout(() => setDoorLockedNotice(null), 2200);
              }
            }
          }
        }

        if (elem.type === 'chest' && !openedChestIds.has(elem.id)) {
          const pad = 4;
          const nearChest =
            player.x - pad < elem.x + elem.width &&
            player.x + player.width + pad > elem.x &&
            player.y - pad < elem.y + elem.height &&
            player.y + player.height + pad > elem.y;
          if (nearChest) {
            if ((heldKeysByColor.treasure || 0) > 0) {
              heldKeysByColor.treasure -= 1;
              openedChestIds.add(elem.id);
              mpSend({ k: 'chest', id: elem.id });
              syncKeyHud();
              setDoorLockedNotice(null);
              sounds.playDoorUnlock();
              const burstCount = Math.max(1, Math.min(100, elem.chestCoins ?? 15));
              const cx = elem.x + elem.width / 2;
              const cy = elem.y + elem.height * 0.3;
              for (let i = 0; i < burstCount; i++) {
                const spread = (Math.random() - 0.5) * 10.5;
                const upVel = -(6.2 + Math.random() * 6.8);
                chestRainCoins.push({
                  id: `${elem.id}_rain_${i}`,
                  x: cx - 7,
                  y: cy - 7,
                  vx: spread,
                  vy: upVel,
                  radius: 8,
                  collected: false,
                  ageSec: 0,
                  phase: Math.random() * Math.PI * 2,
                });
              }
              for (let i = 0; i < 20; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 2 + Math.random() * 4.5;
                particles.push({
                  x: cx,
                  y: cy,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd - 1.5,
                  color: i % 2 === 0 ? '#facc15' : '#fef08a',
                  size: 3 + Math.random() * 3,
                  alpha: 1,
                  life: 0,
                  maxLife: 24,
                  shape: 'spark',
                });
              }
            } else {
              const now = performance.now();
              if (now - lastDoorNoticeTime > 1200) {
                lastDoorNoticeTime = now;
                setDoorLockedNotice('Locked Chest! Defeat an enemy holding a Pirate Key or collect one.');
                window.setTimeout(() => setDoorLockedNotice(null), 2400);
              }
            }
          }
        }
      }

      // Bumper Orb & Floor Switch checks
      const steppedSwitchesNow = new Set<string>();
      for (const elem of elements) {
        if (hiddenElementIds.has(elem.id)) continue;
        if (elem.type === 'switchblock') {
          const playerOnSwitch =
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height + 2 &&
            player.y + player.height > elem.y - 2;
          const crateOnSwitch = runtimeCrates.some(
            (c) =>
              !c.broken &&
              !hiddenElementIds.has(c.id) &&
              c.x < elem.x + elem.width &&
              c.x + c.width > elem.x &&
              c.y < elem.y + elem.height + 2 &&
              c.y + c.height > elem.y - 2
          );
          if (playerOnSwitch || crateOnSwitch) {
            steppedSwitchesNow.add(elem.id);
            if (!activeSwitchStepIds.has(elem.id)) {
              const sCol = resolveBeatColor(elem.switchColor);
              if (toggledSwitchColors.has(sCol)) {
                toggledSwitchColors.delete(sCol);
              } else {
                toggledSwitchColors.add(sCol);
              }
              mpSend({ k: 'switch', c: String(sCol), on: toggledSwitchColors.has(sCol) ? 1 : 0 });
              sounds.playCheckpoint();
            }
          }
        }

        if (elem.type === 'bumperorb' && (bumperCooldownMap.get(elem.id) || 0) <= 0) {
          const ocx = elem.x + elem.width / 2;
          const ocy = elem.y + elem.height / 2;
          const orbR = Math.max(8, Math.min(elem.width, elem.height) / 2);
          const nearX = Math.max(player.x, Math.min(ocx, player.x + player.width));
          const nearY = Math.max(player.y, Math.min(ocy, player.y + player.height));
          const dx = nearX - ocx;
          const dy = nearY - ocy;
          if (dx * dx + dy * dy <= orbR * orbR) {
            const pcx = player.x + player.width / 2;
            const pcy = player.y + player.height / 2;
            let nx = pcx - ocx;
            let ny = pcy - ocy;
            const len = Math.hypot(nx, ny) || 1;
            nx /= len;
            ny /= len;
            if (Math.abs(ny) < 0.2) {
              ny = -0.35 * gravityDir;
              const nLen = Math.hypot(nx, ny) || 1;
              nx /= nLen;
              ny /= nLen;
            }
            const launchSpeed = 11.8;
            player.vx = nx * launchSpeed;
            player.vy = ny * launchSpeed;
            player.isGrounded = false;
            player.squashX = 0.68;
            player.squashY = 1.38;
            boostMomentumTimer = 0.24;
            bumperCooldownMap.set(elem.id, 0.16);
            bumperFlashMap.set(elem.id, 1);
            sounds.playBounceWall();
            for (let i = 0; i < 12; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.6 + Math.random() * 4;
              particles.push({
                x: ocx + nx * orbR,
                y: ocy + ny * orbR,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                color: i % 2 === 0 ? '#f472b6' : '#fef08a',
                size: 3 + Math.random() * 2.5,
                alpha: 1,
                life: 0,
                maxLife: 18,
                shape: 'spark',
              });
            }
          }
        }
      }
      activeSwitchStepIds.clear();
      for (const sid of steppedSwitchesNow) {
        activeSwitchStepIds.add(sid);
      }

      let touchingSlimeNow = false;

      // Horizontal Collision Resolution
      player.x += player.vx;
      for (const elem of elements) {
        if (hiddenElementIds.has(elem.id)) continue;
        const dpState = elem.type === 'crumble' ? dynamicPlatformById.get(elem.id) : undefined;
        const isActiveCrumble =
          elem.type === 'crumble' &&
          dpState?.collapseState !== 'broken' &&
          dpState?.collapseState !== 'falling';
        const gpState = elem.type === 'gravitypipe' ? gravityPipeById.get(elem.id) : undefined;
        const isActivePipe = elem.type === 'gravitypipe' && !gpState?.collapsed;
        const tdState = elem.type === 'trapdoor' ? trapdoorById.get(elem.id) : undefined;
        const isClosedTrapdoor = elem.type === 'trapdoor' && tdState?.state !== 'open';
        const isLockedDoor = elem.type === 'lockeddoor' && !unlockedDoorIds.has(elem.id);
        const isClosedBaseDoor =
          elem.type === 'door' &&
          (elem.doorMode || 'toggle') === 'toggle' &&
          !openedDoorIds.has(elem.id);
        const isSolidBeat = elem.type === 'beatblock' && isBeatBlockSolid(elem.beatColor, beatSec);
        const isSolidBridge = elem.type === 'bridgeblock' && isBridgeBlockSolid(elem);
        if (
          elem.type === 'ground' ||
          elem.type === 'grass' ||
          elem.type === 'ice' ||
          elem.type === 'slime' ||
          elem.type === 'haybale' ||
          elem.type === 'bouncewall' ||
          elem.type === 'windfan' ||
          elem.type === 'conveyor' ||
          elem.type === 'glassblock' ||
          elem.type === 'metal' ||
          elem.type === 'brick' ||
          elem.type === 'wood' ||
          elem.type === 'stone' ||
          elem.type === 'girder' ||
          elem.type === 'exp_rainbow_bounce' ||
          elem.type === 'exp_surprise_box' ||
          elem.type === 'exp_turbo_ice' ||
          isActiveCrumble ||
          isActivePipe ||
          isClosedTrapdoor ||
          isLockedDoor ||
          isClosedBaseDoor ||
          isSolidBeat ||
          isSolidBridge
        ) {
          const elemTopY = isActivePipe
            ? elem.y + (gravityDir === 1 ? Math.round((gpState?.bendY || 0) * 0.65) : 0)
            : elem.y;
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elemTopY
          ) {
            const topStepTolerance = Math.min(12, player.height * 0.45);
            if (isActivePipe) {
              if (
                gravityDir === 1 &&
                player.y < elemTopY - 2 &&
                player.y + player.height <= elemTopY + topStepTolerance &&
                player.vy >= -0.6
              ) {
                player.y = elemTopY - player.height;
                player.isGrounded = true;
                if (gpState) gpState.playerStanding = true;
                continue;
              }
              if (
                gravityDir === -1 &&
                player.y + player.height > elem.y + elem.height + 2 &&
                player.y >= elem.y + elem.height - topStepTolerance &&
                player.vy <= 0.6
              ) {
                player.y = elem.y + elem.height;
                player.isGrounded = true;
                if (gpState) gpState.playerStanding = true;
                continue;
              }
            } else if (
              playerStandingOnAnyPipe &&
              elem.type !== 'bouncewall' &&
              gravityDir === 1 &&
              player.y < elemTopY - 2 &&
              player.y + player.height - elemTopY <= topStepTolerance &&
              player.vy >= -0.6
            ) {
              player.y = elemTopY - player.height;
              player.isGrounded = true;
              continue;
            }
            if (elem.type === 'slime') {
              touchingSlimeNow = true;
              const hitEdge: SlimeWaveImpact['edge'] = player.vx >= 0 ? 'left' : 'right';
              const hitX = hitEdge === 'left' ? elem.x : elem.x + elem.width;
              const hitY = Math.max(elem.y, Math.min(elem.y + elem.height, player.y + player.height / 2));
              const prevWobble = slimeWobbleMap.get(elem.id);
              if (!prevWobble || prevWobble.strength < 0.65) {
                slimeWobbleMap.set(elem.id, { hitX, hitY, edge: hitEdge, strength: 1.0 });
                mpSend({ k: 'slime', id: elem.id, hx: Math.round(hitX), hy: Math.round(hitY), edge: hitEdge });
              }
            }
            if (elem.type === 'bouncewall') {
              const hitFromLeft = player.vx > 0 || player.x + player.width / 2 < elem.x + elem.width / 2;
              if (hitFromLeft) {
                player.x = elem.x - player.width;
                player.vx = -9.0;
                player.facing = 'left';
              } else {
                player.x = elem.x + elem.width;
                player.vx = 9.0;
                player.facing = 'right';
              }
              player.vy = -8.6 * gravityDir;
              player.isGrounded = false;
              player.squashX = 0.65;
              player.squashY = 1.4;
              boostMomentumTimer = 0.28;
              bounceWallFlash.set(elem.id, 1);
              sounds.playBounceWall();
              const sparkX = hitFromLeft ? elem.x : elem.x + elem.width;
              for (let i = 0; i < 10; i++) {
                particles.push({
                  x: sparkX,
                  y: player.y + player.height / 2,
                  vx: (hitFromLeft ? -1 : 1) * (1.2 + Math.random() * 3.5),
                  vy: (Math.random() - 0.5) * 4.5,
                  color: i % 2 === 0 ? '#f472b6' : '#fef08a',
                  size: 3 + Math.random() * 2.5,
                  alpha: 1,
                  life: 0,
                  maxLife: 18,
                  shape: 'spark',
                });
              }
            } else if (player.vx > 0) {
              player.x = elem.x - player.width;
              player.vx = 0;
            } else if (player.vx < 0) {
              player.x = elem.x + elem.width;
              player.vx = 0;
            }
          }
        }
      }

      // Horizontal Pushable Crate Interaction
      if (runtimeCrates.length > 0 && player.vx !== 0) {
        for (const crate of runtimeCrates) {
          if (crate.broken || hiddenElementIds.has(crate.id)) continue;
          if (
            player.x < crate.x + crate.width &&
            player.x + player.width > crate.x &&
            player.y + 2 < crate.y + crate.height &&
            player.y + player.height - 2 > crate.y
          ) {
            const pushDir = player.vx > 0 ? 1 : -1;
            const desiredPush = Math.min(Math.abs(player.vx) * 0.85, 3.6) * pushDir;
            const testX = crate.x + desiredPush;
            let blocked = false;
            for (const elem of elements) {
              if (hiddenElementIds.has(elem.id)) continue;
              const isSolid =
                elem.type === 'ground' ||
                elem.type === 'grass' ||
                elem.type === 'ice' ||
                elem.type === 'slime' ||
                elem.type === 'haybale' ||
                elem.type === 'bouncewall' ||
                elem.type === 'windfan' ||
                elem.type === 'conveyor' ||
                elem.type === 'glassblock' ||
                elem.type === 'metal' ||
                elem.type === 'brick' ||
                elem.type === 'wood' ||
                elem.type === 'stone' ||
                elem.type === 'girder' ||
                (elem.type === 'crumble' &&
                  dynamicPlatformById.get(elem.id)?.collapseState !== 'broken' &&
                  dynamicPlatformById.get(elem.id)?.collapseState !== 'falling') ||
                (elem.type === 'gravitypipe' && !gravityPipeById.get(elem.id)?.collapsed) ||
                (elem.type === 'trapdoor' && trapdoorById.get(elem.id)?.state !== 'open') ||
                (elem.type === 'lockeddoor' && !unlockedDoorIds.has(elem.id)) ||
                (elem.type === 'door' && (elem.doorMode || 'toggle') === 'toggle' && !openedDoorIds.has(elem.id)) ||
                (elem.type === 'beatblock' && isBeatBlockSolid(elem.beatColor, beatSec)) ||
                (elem.type === 'bridgeblock' && isBridgeBlockSolid(elem));
              if (!isSolid) continue;
              if (
                testX < elem.x + elem.width &&
                testX + crate.width > elem.x &&
                crate.y + 2 < elem.y + elem.height &&
                crate.y + crate.height - 2 > elem.y
              ) {
                blocked = true;
                break;
              }
            }
            if (!blocked) {
              for (const other of runtimeCrates) {
                if (other === crate || other.broken || hiddenElementIds.has(other.id)) continue;
                if (
                  testX < other.x + other.width &&
                  testX + crate.width > other.x &&
                  crate.y + 2 < other.y + other.height &&
                  crate.y + crate.height - 2 > other.y
                ) {
                  blocked = true;
                  break;
                }
              }
            }
            if (!blocked) {
              crate.x = testX;
              crate.vx = desiredPush;
            }
            if (pushDir > 0) {
              player.x = crate.x - player.width;
              player.vx = blocked ? 0 : Math.min(player.vx, 2.8);
            } else {
              player.x = crate.x + crate.width;
              player.vx = blocked ? 0 : Math.max(player.vx, -2.8);
            }
          }
        }
      }

      // Vertical Collision Resolution
      const wasGrounded = player.isGrounded;
      const wasGroundedMp = wasGrounded;
      const wasInWater = inWater;
      let touchingWaterNow = false;
      let touchingZeroGNow = false;
      player.isGrounded = false;
      standingOnIce = false;
      standingOnTurboIce = false;
      standingPlatformId = null;
      standingCrateId = null;
      standingVehicleId = null;
      player.y += player.vy;

      if (activePortalLockId) {
        const lockedPortal = elements.find(
          (p) => p.id === activePortalLockId && p.type === 'portal' && !hiddenElementIds.has(p.id)
        );
        if (
          !lockedPortal ||
          player.x >= lockedPortal.x + lockedPortal.width ||
          player.x + player.width <= lockedPortal.x ||
          player.y >= lockedPortal.y + lockedPortal.height ||
          player.y + player.height <= lockedPortal.y
        ) {
          activePortalLockId = null;
        }
      }

      for (const elem of elements) {
        if (hiddenElementIds.has(elem.id)) continue;
        const dpState = dynamicPlatformById.get(elem.id);
        const isActiveCrumble =
          elem.type === 'crumble' &&
          dpState?.collapseState !== 'broken' &&
          dpState?.collapseState !== 'falling';
        const gpState = elem.type === 'gravitypipe' ? gravityPipeById.get(elem.id) : undefined;
        const isActivePipe = elem.type === 'gravitypipe' && !gpState?.collapsed;
        const tdState = elem.type === 'trapdoor' ? trapdoorById.get(elem.id) : undefined;
        const isClosedTrapdoor = elem.type === 'trapdoor' && tdState?.state !== 'open';
        const isLockedDoor = elem.type === 'lockeddoor' && !unlockedDoorIds.has(elem.id);
        const isClosedBaseDoor =
          elem.type === 'door' &&
          (elem.doorMode || 'toggle') === 'toggle' &&
          !openedDoorIds.has(elem.id);
        const isSolidBeat = elem.type === 'beatblock' && isBeatBlockSolid(elem.beatColor, beatSec);
        const isSolidBridge = elem.type === 'bridgeblock' && isBridgeBlockSolid(elem);

        // Water / Swim Zone detection (non-solid translucent liquid)
        if (elem.type === 'water') {
          if (
            player.x + 4 < elem.x + elem.width &&
            player.x + player.width - 4 > elem.x &&
            player.y + 4 < elem.y + elem.height &&
            player.y + player.height - 4 > elem.y
          ) {
            touchingWaterNow = true;
          }
        }

        // Cubio Expansion Pack: Moon Bubble Zero-G Zone (translucent float field)
        if (elem.type === 'exp_zero_g_zone') {
          if (
            player.x + 4 < elem.x + elem.width &&
            player.x + player.width - 4 > elem.x &&
            player.y + 4 < elem.y + elem.height &&
            player.y + player.height - 4 > elem.y
          ) {
            touchingZeroGNow = true;
          }
        }

        // Boost Pad Directional Launcher
        if (elem.type === 'boostpad' && boostPadCooldown <= 0) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height + 4 &&
            player.y + player.height > elem.y - 4
          ) {
            const dirSign = elem.boostDir === 'left' ? -1 : 1;
            player.vx = dirSign * 13.5 * speedScale;
            player.facing = dirSign === 1 ? 'right' : 'left';
            boostMomentumTimer = 0.38;
            boostPadCooldown = 0.22;
            player.squashX = 1.38;
            player.squashY = 0.7;
            sounds.playBoost();
            for (let i = 0; i < 12; i++) {
              particles.push({
                x: player.x + player.width / 2,
                y: elem.y + elem.height / 2,
                vx: -dirSign * (1.5 + Math.random() * 4),
                vy: (Math.random() - 0.65) * 3,
                color: i % 2 === 0 ? '#22d3ee' : '#34d399',
                size: 3 + Math.random() * 2.5,
                alpha: 1,
                life: 0,
                maxLife: 18,
                shape: 'spark',
              });
            }
          }
        }

        // Dash Ring (Aerial directional boost + upward lift)
        if (elem.type === 'dashring' && dashRingCooldown <= 0) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            const dirSign = elem.boostDir === 'left' ? -1 : 1;
            player.vx = dirSign * 12.2 * speedScale;
            player.vy = -8.2 * gravityDir;
            player.isGrounded = false;
            player.facing = dirSign === 1 ? 'right' : 'left';
            boostMomentumTimer = 0.35;
            dashRingCooldown = 0.25;
            sounds.playBoost();
          }
        }

        // Bouncy Cloud Pad (One-way soft bounce)
        if (elem.type === 'cloudpad') {
          if (
            gravityDir === 1 &&
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y + player.height >= elem.y - 2 &&
            player.y + player.height <= elem.y + 18 &&
            player.vy >= 0
          ) {
            player.y = elem.y - player.height;
            player.vy = -11.5;
            player.isGrounded = false;
            player.squashX = 0.78;
            player.squashY = 1.28;
            sounds.playSpring();
          }
        }

        // Solid Ground / Grass / Ice / Slime / Conveyor / GlassBlock / BeatBlock / BridgeBlock / WindFan / Hay Bale / Bounce Wall / Crumble / Gravity Pipe / Trapdoor / Locked Door / Base Door blocks
        if (
          elem.type === 'ground' ||
          elem.type === 'grass' ||
          elem.type === 'ice' ||
          elem.type === 'slime' ||
          elem.type === 'haybale' ||
          elem.type === 'bouncewall' ||
          elem.type === 'windfan' ||
          elem.type === 'conveyor' ||
          elem.type === 'glassblock' ||
          elem.type === 'metal' ||
          elem.type === 'brick' ||
          elem.type === 'wood' ||
          elem.type === 'stone' ||
          elem.type === 'girder' ||
          elem.type === 'exp_rainbow_bounce' ||
          elem.type === 'exp_surprise_box' ||
          elem.type === 'exp_turbo_ice' ||
          isActiveCrumble ||
          isActivePipe ||
          isClosedTrapdoor ||
          isLockedDoor ||
          isClosedBaseDoor ||
          isSolidBeat ||
          isSolidBridge
        ) {
          const elemTopY = isActivePipe
            ? elem.y + (gravityDir === 1 ? Math.round((gpState?.bendY || 0) * 0.65) : 0)
            : elem.y;
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elemTopY
          ) {
            if (isClosedTrapdoor && tdState && ((gravityDir === 1 && player.vy > 0) || (gravityDir === -1 && player.vy < 0))) {
              const sharedRoom = localMpRef.current && partyRef.current?.gameMode !== 'race';
              if (
                inputRef.current.down ||
                ctrlMoveDownBtn ||
                (gp.connected && gp.moveY > Math.max(0.55, stickDeadzone))
              ) {
                tdState.state = 'open';
                tdState.timerMs = elem.trapRecloseMs ?? 2000;
                if (sharedRoom) mpSend({ k: 'plat', t: 'td', id: elem.id, st: 'open' });
                sounds.playTrapdoorOpen();
                continue;
              }
              if (tdState.state === 'closed') {
                const delay = elem.trapDelayMs ?? 220;
                if (delay <= 0) {
                  tdState.state = 'open';
                  tdState.timerMs = elem.trapRecloseMs ?? 2000;
                  if (sharedRoom) mpSend({ k: 'plat', t: 'td', id: elem.id, st: 'open' });
                  sounds.playTrapdoorOpen();
                  continue;
                }
                tdState.state = 'rattling';
                tdState.timerMs = delay;
                if (sharedRoom) mpSend({ k: 'plat', t: 'td', id: elem.id, st: 'rattling' });
                sounds.playTrapdoorLatch();
              }
            }
            if (elem.type === 'slime') {
              touchingSlimeNow = true;
              if (!wasGrounded || Math.abs(player.vy) > 1.2 || Math.abs(player.vx) > 0.5) {
                const hitEdge: SlimeWaveImpact['edge'] =
                  gravityDir === 1 ? (player.vy >= 0 ? 'top' : 'bottom') : (player.vy <= 0 ? 'bottom' : 'top');
                const hitX = Math.max(elem.x, Math.min(elem.x + elem.width, player.x + player.width / 2));
                const hitY = hitEdge === 'top' ? elem.y : elem.y + elem.height;
                const prevWobble = slimeWobbleMap.get(elem.id);
                if (!prevWobble || prevWobble.strength < 0.65) {
                  slimeWobbleMap.set(elem.id, { hitX, hitY, edge: hitEdge, strength: 1.0 });
                  mpSend({ k: 'slime', id: elem.id, hx: Math.round(hitX), hy: Math.round(hitY), edge: hitEdge });
                }
              }
            }
            if (gravityDir === 1) {
              if (player.vy > 0) {
                player.y = elemTopY - player.height;
                if (elem.type === 'exp_rainbow_bounce') {
                  const jumpHeld = Boolean(
                    inputRef.current.up || ctrlJumpHeld || joyUpNow || touchJumpNow
                  );
                  player.vy = jumpHeld ? -17.0 : -14.8;
                  player.isGrounded = false;
                  player.squashX = 0.72;
                  player.squashY = 1.38;
                  sounds.playSpring();
                  const prism = ['#f43f5e', '#facc15', '#34d399', '#38bdf8', '#c084fc'];
                  for (let ri = 0; ri < 12; ri++) {
                    particles.push({
                      x: player.x + player.width / 2 + (Math.random() - 0.5) * 18,
                      y: elemTopY,
                      vx: (Math.random() - 0.5) * 4.5,
                      vy: -1.6 - Math.random() * 3.8,
                      color: prism[ri % prism.length],
                      size: 3 + Math.random() * 2,
                      alpha: 1,
                      life: 0,
                      maxLife: 22,
                      shape: 'spark',
                    });
                  }
                } else {
                  player.vy = 0;
                  player.isGrounded = true;
                  if (elem.type === 'ice') {
                    standingOnIce = true;
                  }
                  if (elem.type === 'exp_turbo_ice') {
                    standingOnTurboIce = true;
                  }
                  if (elem.type === 'exp_surprise_box' && !openedSurpriseBoxes.has(elem.id)) {
                    openedSurpriseBoxes.add(elem.id);
                    coinsEarned += 3;
                    setCoinsCollected(coinsEarned);
                    collectWalletCoin(elem.id + '_box', 3);
                    sounds.playCoin();
                    showPluginToast('+3 Surprise Coins!');
                    const confetti = ['#f43f5e', '#facc15', '#34d399', '#38bdf8', '#c084fc'];
                    for (let ci = 0; ci < 14; ci++) {
                      const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
                      const spd = 2 + Math.random() * 4;
                      particles.push({
                        x: elem.x + elem.width / 2 + (Math.random() - 0.5) * 14,
                        y: elem.y + 4,
                        vx: Math.cos(ang) * spd,
                        vy: Math.sin(ang) * spd,
                        color: confetti[ci % confetti.length],
                        size: 3 + Math.random() * 2,
                        alpha: 1,
                        life: 0,
                        maxLife: 24,
                        shape: 'spark',
                      });
                    }
                  }
                  if (elem.type === 'conveyor') {
                    const beltDir = elem.boostDir === 'left' ? -1 : 1;
                    player.x += beltDir * 2.1 * speedScale;
                  }
                  if (isActivePipe && gpState) {
                    gpState.playerStanding = true;
                  }
                  if (elem.type === 'crumble' && dpState) {
                    if (playerScale >= 2.5 && player.vy > 1.5) {
                      const hasZonesCrush = Boolean(liveMap.themeZones && liveMap.themeZones.length > 0);
                      const crushPal = !hasZonesCrush
                        ? resolveSingleThemePalette(theme, activeCustomTheme, addonThemes)
                        : getThemePaletteAtX(
                            theme,
                            activeCustomTheme,
                            liveMap.themeZones,
                            dpState.initialX + elem.width * 0.5,
                            addonThemes
                          );
                      const isUgCrush =
                        !elem.christmasVariant &&
                        elem.crumbleSkin !== 'brittle_ice' &&
                        crushPal?.name === 'Underground';
                      if (isUgCrush) {
                        dpState.collapseState = 'falling';
                        dpState.vy = 2.2;
                        dpState.stateTimerMs = 0;
                        dpState.opacity = 1;
                        for (let ci = 0; ci < 6; ci++) {
                          const crystalPal = makeCrystalPaletteFromHue(Math.random() * 360);
                          particles.push({
                            x: elem.x + Math.random() * elem.width,
                            y: elem.y + Math.random() * elem.height,
                            vx: (Math.random() - 0.5) * 4.5,
                            vy: -1.8 + Math.random() * 3.6,
                            color: crystalPal.light,
                            size: 3 + Math.random() * 2.5,
                            alpha: 0.95,
                            life: 0,
                            maxLife: 24,
                            shape: 'crystal',
                            glow: true,
                          });
                        }
                      } else {
                        dpState.collapseState = 'broken';
                        dpState.opacity = 0;
                        dpState.stateTimerMs = elem.respawnDelayMs ?? 3000;
                      }
                      sounds.playCrumble();
                      screenShake = Math.max(screenShake, 4.5);
                      if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
                        mpSend({ k: 'plat', t: 'dp', id: elem.id, st: 'broken' });
                      }
                      continue;
                    }
                    standingPlatformId = elem.id;
                    if (dpState.collapseState === 'idle') {
                      dpState.collapseState = 'shaking';
                      dpState.stateTimerMs = elem.fallDelayMs ?? 450;
                      if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
                        mpSend({ k: 'plat', t: 'dp', id: elem.id, st: 'shaking' });
                      }
                    }
                  }
                  if (!wasGrounded) {
                    sounds.playLand();
                    player.squashX = 1.35;
                    player.squashY = 0.72;
                    spawnLandDust(player.x, player.y);
                    if (elem.type === 'grass') {
                      const landPal =
                        getThemePaletteAtX(
                          theme,
                          activeCustomTheme,
                          liveMap.themeZones,
                          player.x + player.width * 0.5,
                          addonThemes
                        );
                      if (landPal.name === MOON_LIGHT_HILLS_THEME) {
                        for (let gi = 0; gi < 6; gi++) {
                          particles.push({
                            x: player.x + player.width * 0.5 + (Math.random() - 0.5) * player.width,
                            y: elemTopY - 2,
                            vx: (Math.random() - 0.5) * 3.2,
                            vy: -1.2 - Math.random() * 2.2,
                            color: gi % 2 === 0 ? '#4ade80' : '#22c55e',
                            size: 2.2 + Math.random() * 1.8,
                            alpha: 0.95,
                            life: 0,
                            maxLife: 18,
                          });
                        }
                      }
                    }
                  }
                }
              } else if (player.vy < 0) {
                player.y = elem.y + elem.height;
                player.vy = 0;
                if (elem.type === 'exp_surprise_box' && !openedSurpriseBoxes.has(elem.id)) {
                  openedSurpriseBoxes.add(elem.id);
                  coinsEarned += 3;
                  setCoinsCollected(coinsEarned);
                  collectWalletCoin(elem.id + '_box', 3);
                  sounds.playCoin();
                  showPluginToast('+3 Surprise Coins!');
                  const confetti = ['#f43f5e', '#facc15', '#34d399', '#38bdf8', '#c084fc'];
                  for (let ci = 0; ci < 14; ci++) {
                    const ang = -Math.PI * 0.1 - Math.random() * Math.PI * 0.8;
                    const spd = 2 + Math.random() * 4;
                    particles.push({
                      x: elem.x + elem.width / 2 + (Math.random() - 0.5) * 14,
                      y: elem.y + 4,
                      vx: Math.cos(ang) * spd,
                      vy: Math.sin(ang) * spd,
                      color: confetti[ci % confetti.length],
                      size: 3 + Math.random() * 2,
                      alpha: 1,
                      life: 0,
                      maxLife: 24,
                      shape: 'spark',
                    });
                  }
                }
              }
            } else {
              if (player.vy < 0) {
                player.y = elem.y + elem.height;
                if (elem.type === 'exp_rainbow_bounce') {
                  const jumpHeld = Boolean(
                    inputRef.current.up || ctrlJumpHeld || joyUpNow || touchJumpNow
                  );
                  player.vy = jumpHeld ? 17.0 : 14.8;
                  player.isGrounded = false;
                  player.squashX = 0.72;
                  player.squashY = 1.38;
                  sounds.playSpring();
                } else {
                  player.vy = 0;
                  player.isGrounded = true;
                  if (elem.type === 'ice') {
                    standingOnIce = true;
                  }
                  if (elem.type === 'exp_turbo_ice') {
                    standingOnTurboIce = true;
                  }
                  if (elem.type === 'exp_surprise_box' && !openedSurpriseBoxes.has(elem.id)) {
                    openedSurpriseBoxes.add(elem.id);
                    coinsEarned += 3;
                    setCoinsCollected(coinsEarned);
                    collectWalletCoin(elem.id + '_box', 3);
                    sounds.playCoin();
                    showPluginToast('+3 Surprise Coins!');
                  }
                  if (isActivePipe && gpState) {
                    gpState.playerStanding = true;
                  }
                  if (elem.type === 'crumble' && dpState) {
                    standingPlatformId = elem.id;
                    if (dpState.collapseState === 'idle') {
                      dpState.collapseState = 'shaking';
                      dpState.stateTimerMs = elem.fallDelayMs ?? 450;
                    }
                  }
                  if (!wasGrounded) {
                    sounds.playLand();
                    player.squashX = 1.35;
                    player.squashY = 0.72;
                    spawnLandDust(player.x, player.y);
                  }
                }
              } else if (player.vy > 0) {
                player.y = elemTopY - player.height;
                player.vy = 0;
                if (elem.type === 'exp_surprise_box' && !openedSurpriseBoxes.has(elem.id)) {
                  openedSurpriseBoxes.add(elem.id);
                  coinsEarned += 3;
                  setCoinsCollected(coinsEarned);
                  collectWalletCoin(elem.id + '_box', 3);
                  sounds.playCoin();
                  showPluginToast('+3 Surprise Coins!');
                }
              }
            }
          }
        }

        // Floating, Moving, & Falling Platforms (One-way jump through)
        if (
          elem.type === 'platform' ||
          elem.type === 'scaffold' ||
          elem.type === 'movingplatform' ||
          elem.type === 'fallingplatform'
        ) {
          if (dpState && dpState.collapseState === 'broken') {
            continue;
          }
          const platDy = dpState ? dpState.elem.y - dpState.prevY : 0;
          const topSnapPad = Math.max(16, Math.abs(platDy) + Math.abs(player.vy) + 8);
          if (
            gravityDir === 1 &&
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y + player.height >= elem.y - 2 &&
            player.y + player.height <= elem.y + topSnapPad &&
            player.vy >= Math.min(0, platDy)
          ) {
            player.y = elem.y - player.height;
            player.vy = 0;
            player.isGrounded = true;
            if (dpState) {
              standingPlatformId = elem.id;
              if (elem.type === 'fallingplatform' && dpState.collapseState === 'idle') {
                dpState.collapseState = 'shaking';
                dpState.stateTimerMs = elem.fallDelayMs ?? 250;
                if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
                  mpSend({ k: 'plat', t: 'dp', id: elem.id, st: 'shaking' });
                }
              }
            }
            if (!wasGrounded) {
              sounds.playLand();
              player.squashX = 1.25;
              player.squashY = 0.8;
              spawnLandDust(player.x, player.y);
            }
          } else if (
            gravityDir === -1 &&
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y <= elem.y + elem.height + 2 &&
            player.y >= elem.y + elem.height - topSnapPad &&
            player.vy <= Math.max(0, platDy)
          ) {
            player.y = elem.y + elem.height;
            player.vy = 0;
            player.isGrounded = true;
            if (dpState) {
              standingPlatformId = elem.id;
              if (elem.type === 'fallingplatform' && dpState.collapseState === 'idle') {
                dpState.collapseState = 'shaking';
                dpState.stateTimerMs = elem.fallDelayMs ?? 250;
                if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
                  mpSend({ k: 'plat', t: 'dp', id: elem.id, st: 'shaking' });
                }
              }
            }
            if (!wasGrounded) {
              sounds.playLand();
              player.squashX = 1.25;
              player.squashY = 0.8;
              spawnLandDust(player.x, player.y);
            }
          }
        }

        // Springs (works in both normal & inverted gravity)
        if (elem.type === 'spring') {
          const hitNormal =
            gravityDir === 1 &&
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y + player.height >= elem.y &&
            player.y + player.height <= elem.y + elem.height + 10 &&
            player.vy > 0;
          const hitInverted =
            gravityDir === -1 &&
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y <= elem.y + elem.height &&
            player.y >= elem.y - 10 &&
            player.vy < 0;
          if (hitNormal || hitInverted) {
            player.vy = (activeGameMode === 'low_gravity' ? -13.5 : -16.5) * gravityDir;
            player.isGrounded = false;
            player.squashX = 0.6;
            player.squashY = 1.45;
            sounds.playSpring();
          }
        }

        // Portals (Teleport between matching channels A/B/C/D)
        if (elem.type === 'portal' && portalCooldown <= 0 && activePortalLockId !== elem.id) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            const channel = elem.portalChannel || 'A';
            const sameChannel = elements.filter(
              (p) =>
                p.type === 'portal' &&
                !hiddenElementIds.has(p.id) &&
                (p.portalChannel || 'A') === channel &&
                (!elem.portalScopeId || p.portalScopeId === elem.portalScopeId)
            );
            if (sameChannel.length >= 2) {
              const currentIdx = sameChannel.findIndex((p) => p.id === elem.id);
              const target = sameChannel[(currentIdx + 1) % sameChannel.length];
              const pColor = PORTAL_CHANNEL_COLORS[channel].glow;

              spawnPortalRingFx(elem, pColor);
              for (let i = 0; i < 14; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.5 + Math.random() * 4;
                particles.push({
                  x: elem.x + elem.width / 2,
                  y: elem.y + elem.height / 2,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  color: pColor,
                  size: 3 + Math.random() * 2.5,
                  alpha: 1,
                  life: 0,
                  maxLife: 20,
                  shape: 'spark',
                });
              }

              const destX = target.x + target.width / 2 - player.width / 2;
              const destY =
                player.height <= target.height
                  ? target.y + target.height / 2 - player.height / 2
                  : gravityDir === 1
                  ? target.y + target.height - player.height
                  : target.y;
              player.x = destX;
              player.y = destY;
              player.squashX = 0.68;
              player.squashY = 1.38;
              activePortalLockId = target.id;
              portalCooldown = 0.24;
              sounds.playPortalWarp();

              // Keep equipped pets alongside the player through portals
              for (const pet of runtimePets) {
                if (pet.recoverTimerMs > 0) continue;
                const isAirPet =
                  pet.definition.movementStyle === 'flying' || pet.definition.movementStyle === 'swimming';
                pet.x = destX + (pet.slotIndex === 0 ? -24 : 24);
                pet.y = destY - (isAirPet ? 18 + pet.slotIndex * 8 : 0);
                pet.vx = player.vx * 0.5;
                pet.vy = 0;
              }

              spawnPortalRingFx(target, pColor);
              for (let i = 0; i < 16; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.5 + Math.random() * 4.5;
                particles.push({
                  x: target.x + target.width / 2,
                  y: target.y + target.height / 2,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  color: pColor,
                  size: 3 + Math.random() * 3,
                  alpha: 1,
                  life: 0,
                  maxLife: 22,
                  shape: 'spark',
                });
              }
            }
          }
        }

        // Gravity Flip Block
        if (elem.type === 'gravityflip' && gravityFlipCooldown <= 0) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            const mode = elem.flipDirection || 'toggle';
            const nextDir: 1 | -1 =
              mode === 'up' ? -1 : mode === 'down' ? 1 : gravityDir === 1 ? -1 : 1;
            if (nextDir !== gravityDir) {
              gravityDir = nextDir;
              gravityFlipCooldown = 0.42;
              player.vy = Math.abs(player.vy) > 2 ? player.vy * 0.25 : 2.2 * gravityDir;
              player.isGrounded = false;
              player.squashX = 0.72;
              player.squashY = 1.35;
              sounds.playGravityFlip();
              for (let i = 0; i < 14; i++) {
                const ang = Math.random() * Math.PI * 2;
                const spd = 1.5 + Math.random() * 4;
                particles.push({
                  x: player.x + player.width / 2,
                  y: player.y + player.height / 2,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  color: nextDir === -1 ? '#38bdf8' : '#f472b6',
                  size: 3 + Math.random() * 2.5,
                  alpha: 1,
                  life: 0,
                  maxLife: 20,
                });
              }
            }
          }
        }

        // Scale Block (2x bigger, 2x smaller, or reset 1x)
        if (elem.type === 'scaleblock' && scaleCooldown <= 0) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            const sMode = elem.scaleMode || 'grow';
            const targetScale = sMode === 'shrink' ? 0.5 : sMode === 'reset' ? 1 : 2;
            if (targetScale !== playerScale) {
              applyPlayerScaleTo(targetScale);
              if (SCALE_BLOCKS_AFFECT_EVERYONE) mpSend({ k: 'scale', to: targetScale });
              else mpSend({ k: 'scale_p', s: targetScale });
            }
          }
        }

        // Invisibility Token (Grants timed stealth for map-maker chosen duration)
        if (elem.type === 'invisibilitytoken' && !collectedInvisTokens.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedInvisTokens.add(elem.id);
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'pickup', t: 'invis', id: elem.id });
            }
            const dur = Math.max(0.5, Math.min(300, Number(elem.invisDurationSec ?? 8)));
            invisTimer = dur;
            invisTotalSec = dur;
            lastInvisHudTenth = Math.ceil(dur * 10);
            setInvisHud({ remaining: dur, total: dur });
            sounds.playInvisibility();
            for (let i = 0; i < 18; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.1 + Math.random() * 3.4;
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                color: i % 2 === 0 ? '#67e8f9' : '#c4b5fd',
                size: 3 + Math.random() * 3.5,
                alpha: 0.9,
                life: 0,
                maxLife: 24,
                shape: 'bubble',
              });
            }
          }
        }

        // Shield Orb Pickup (Blocks 1 hazard/enemy hit for 20s)
        if (elem.type === 'shieldorb' && !collectedShieldOrbs.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedShieldOrbs.add(elem.id);
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'pickup', t: 'shield', id: elem.id });
            }
            shieldTimer = 20;
            sounds.playCheckpoint();
            showPluginToast('Shield Active (Blocks 1 Hit)');
            for (let i = 0; i < 14; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.2 + Math.random() * 3.2;
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                color: i % 2 === 0 ? '#fde047' : '#38bdf8',
                size: 3 + Math.random() * 2.5,
                alpha: 1,
                life: 0,
                maxLife: 22,
                shape: 'spark',
              });
            }
          }
        }

        // Cubio Expansion Pack: 3x Bigger
        if (elem.type === 'exp_giant_3x' && scaleCooldown <= 0) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            if (playerScale !== 3) {
              applyPlayerScaleTo(3);
              showPluginToast('3x Giant Power!');
              if (SCALE_BLOCKS_AFFECT_EVERYONE) mpSend({ k: 'scale', to: 3 });
              else mpSend({ k: 'scale_p', s: 3 });
            }
          }
        }

        // Cubio Expansion Pack: Enemy Morph, Coin Magnet, Time Slow, Ghost Phase
        if (
          (elem.type === 'exp_enemy_morph' ||
            elem.type === 'exp_magnet' ||
            elem.type === 'exp_slowmo' ||
            elem.type === 'exp_phase') &&
          !collectedExpansionTokens.has(elem.id)
        ) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedExpansionTokens.add(elem.id);
            sounds.playCheckpoint();
            if (elem.type === 'exp_enemy_morph') {
              const rawDur = Number(elem.morphDurationSec ?? 12);
              activeMorphKind = elem.morphEnemyType || 'chaser';
              if (rawDur <= 0) {
                morphInfinite = true;
                morphTimer = 0;
                morphTotalSec = 0;
              } else {
                morphInfinite = false;
                morphTimer = rawDur;
                morphTotalSec = rawDur;
              }
              showPluginToast(`Morphed into ${activeMorphKind}!`);
            } else if (elem.type === 'exp_magnet') {
              const dur = Math.max(2, Number(elem.powerupDurationSec ?? 14));
              magnetTimer = dur;
              magnetTotalSec = dur;
              showPluginToast('Coin Magnet Active!');
            } else if (elem.type === 'exp_slowmo') {
              const dur = Math.max(2, Number(elem.powerupDurationSec ?? 10));
              slowmoTimer = dur;
              slowmoTotalSec = dur;
              showPluginToast('Time Slow Active!');
            } else if (elem.type === 'exp_phase') {
              const dur = Math.max(2, Number(elem.powerupDurationSec ?? 6));
              phaseTimer = dur;
              phaseTotalSec = dur;
              showPluginToast('Ghost Phase Active!');
            }
            syncExpansionHud(true);
            for (let i = 0; i < 16; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.4 + Math.random() * 3.4;
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                color: elem.type === 'exp_magnet' ? '#f87171' : elem.type === 'exp_slowmo' ? '#22d3ee' : elem.type === 'exp_phase' ? '#f8fafc' : '#c084fc',
                size: 3 + Math.random() * 2.5,
                alpha: 1,
                life: 0,
                maxLife: 24,
                shape: 'spark',
              });
            }
          }
        }

        // Coins
        if (elem.type === 'coin' && !collectedCoins.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedCoins.add(elem.id);
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'coin', id: elem.id });
            }
            collectWalletCoin(elem.id);
            coinsEarned += 1;
            setCoinsCollected(coinsEarned);
            sounds.playCoin();
            // Coin burst particles
            for (let i = 0; i < 10; i++) {
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: (Math.random() - 0.5) * 4,
                vy: -Math.random() * 4,
                color: '#facc15',
                size: 3 + Math.random() * 2,
                alpha: 1,
                life: 0,
                maxLife: 20,
              });
            }
          }
        }

        // Big Star Coins
        if (elem.type === 'starcoin' && !collectedStarCoins.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedStarCoins.add(elem.id);
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'starcoin', id: elem.id });
            }
            setStarCoinsCollected(collectedStarCoins.size);
            collectWalletCoin(elem.id, 5);
            sounds.playCheckpoint();
            sounds.playCoin();
            damagePopups.push({
              x: elem.x + elem.width / 2,
              y: elem.y - 8,
              vy: -1.1,
              text: `Star Coin ${collectedStarCoins.size}/${Math.max(1, starCoinTotal)}`,
              color: '#fde047',
              life: 0,
              maxLife: 42,
            });
            for (let i = 0; i < 20; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 1.6 + Math.random() * 4.5;
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 0.8,
                color: i % 2 === 0 ? '#fde047' : '#ffffff',
                size: 3.5 + Math.random() * 3,
                alpha: 1,
                life: 0,
                maxLife: 26,
                shape: 'spark',
              });
            }
          }
        }

        // Christmas Presents (Collectible Reward)
        if (elem.type === 'present' && !collectedCoins.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedCoins.add(elem.id);
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'coin', id: elem.id });
            }
            collectWalletCoin(elem.id);
            coinsEarned += 1;
            setCoinsCollected(coinsEarned);
            sounds.playCoin();
            // Festive present gift burst
            const festiveColors = ['#ef4444', '#22c55e', '#facc15', '#f8fafc', '#38bdf8'];
            for (let i = 0; i < 14; i++) {
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: (Math.random() - 0.5) * 5,
                vy: -Math.random() * 5,
                color: festiveColors[Math.floor(Math.random() * festiveColors.length)],
                size: 3 + Math.random() * 3,
                alpha: 1,
                life: 0,
                maxLife: 24,
              });
            }
          }
        }

        // Thanksgiving Pumpkin Pie (Collectible Reward)
        if (elem.type === 'pumpkinpie' && !collectedCoins.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedCoins.add(elem.id);
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'coin', id: elem.id });
            }
            collectWalletCoin(elem.id);
            coinsEarned += 1;
            setCoinsCollected(coinsEarned);
            sounds.playCoin();
            const harvestColors = ['#f97316', '#facc15', '#b45309', '#fde68a', '#dc2626'];
            for (let i = 0; i < 14; i++) {
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: (Math.random() - 0.5) * 5,
                vy: -Math.random() * 5,
                color: harvestColors[Math.floor(Math.random() * harvestColors.length)],
                size: 3 + Math.random() * 3,
                alpha: 1,
                life: 0,
                maxLife: 24,
              });
            }
          }
        }

        // Spring Painted Egg, Fall Golden Acorn & Cubio Birthday Star (Collectible Rewards)
        if ((elem.type === 'rainbowegg' || elem.type === 'acorn' || elem.type === 'partystar') && !collectedCoins.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            collectedCoins.add(elem.id);
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'coin', id: elem.id });
            }
            collectWalletCoin(elem.id);
            coinsEarned += 1;
            setCoinsCollected(coinsEarned);
            sounds.playCoin();
            const burstColors =
              elem.type === 'rainbowegg'
                ? ['#f472b6', '#7dd3fc', '#fde047', '#86efac', '#ffffff']
                : elem.type === 'partystar'
                ? ['#facc15', '#ec4899', '#a855f7', '#38bdf8', '#ffffff']
                : ['#facc15', '#ea580c', '#b45309', '#fef08a', '#dc2626'];
            for (let i = 0; i < 14; i++) {
              particles.push({
                x: elem.x + elem.width / 2,
                y: elem.y + elem.height / 2,
                vx: (Math.random() - 0.5) * 5,
                vy: -Math.random() * 5,
                color: burstColors[Math.floor(Math.random() * burstColors.length)],
                size: 3 + Math.random() * 3,
                alpha: 1,
                life: 0,
                maxLife: 24,
              });
            }
          }
        }

        // Checkpoint Flag (disabled in hardcore mode)
        if (elem.type === 'checkpoint' && activeGameMode !== 'hardcore' && !reachedCheckpoints.has(elem.id)) {
          if (
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y
          ) {
            if (reachedCheckpoints.size === 0) {
              onFirstCheckpointRef.current?.();
            }
            reachedCheckpoints.add(elem.id);
            respawnX = elem.x;
            respawnY = elem.y;
            if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
              mpSend({ k: 'cp', id: elem.id, x: elem.x, y: elem.y });
            }
            sounds.playCheckpoint();
          }
        }

        // Checkered Flag OR Coin Vault Goal
        if (elem.type === 'flag' || elem.type === 'coinvault') {
          const actsAsCoinVault = elem.type === 'coinvault' || activeGameMode === 'coin_hunt';
          const goalX = actsAsCoinVault && elem.type === 'flag' ? elem.x - 4 : elem.x;
          const goalY = actsAsCoinVault && elem.type === 'flag' ? elem.y + elem.height - 64 : elem.y;
          const goalW = actsAsCoinVault && elem.type === 'flag' ? 48 : elem.width;
          const goalH = actsAsCoinVault && elem.type === 'flag' ? 64 : elem.height;

          if (
            player.x < goalX + goalW &&
            player.x + player.width > goalX &&
            player.y < goalY + goalH &&
            player.y + player.height > goalY
          ) {
            const vaultUnlocked = coinCount === 0 || collectedCoins.size >= coinCount;
            if (actsAsCoinVault && !vaultUnlocked) {
              const now = performance.now();
              if (now - lastLockedNoticeTime > 1200) {
                lastLockedNoticeTime = now;
                setVaultLockedNotice(
                  `Coin Vault Locked! Collect all coins (${collectedCoins.size}/${coinCount}) to open it.`
                );
                setTimeout(() => setVaultLockedNotice(null), 2200);
              }
            } else {
              const currentParty = partyRef.current;
              if (currentParty) {
                if (currentParty.gameMode === 'race') {
                  triggerPartyRaceVictory();
                } else if (currentParty.gameMode === 'coop') {
                  triggerPartyCoopArrival();
                } else {
                  triggerPartyFreeArrival();
                }
              } else {
                triggerVictory();
              }
            }
          }
        }

        // Spikes Hazard
        if (elem.type === 'spike' && !hiddenElementIds.has(elem.id)) {
          // Accurate inner hitbox check
          const pad = 4;
          if (
            player.x + pad < elem.x + elem.width - pad &&
            player.x + player.width - pad > elem.x + pad &&
            player.y + pad < elem.y + elem.height - pad &&
            player.y + player.height - pad > elem.y + pad
          ) {
            triggerDeath('spike', `hazard:${elem.id}`);
          }
        }

        // Lava Hazard
        if (elem.type === 'lava' && !hiddenElementIds.has(elem.id)) {
          if (
            player.x + 3 < elem.x + elem.width - 3 &&
            player.x + player.width - 3 > elem.x + 3 &&
            player.y + player.height > elem.y + 6 &&
            player.y < elem.y + elem.height
          ) {
            triggerDeath('lava', `hazard:${elem.id}`);
          }
        }

        // Moving Sawblade Circular Hazard
        if (elem.type === 'sawblade' && !player.dead && !hiddenElementIds.has(elem.id)) {
          const sawCx = elem.x + elem.width / 2;
          const sawCy = elem.y + elem.height / 2;
          const sawRadius = Math.min(elem.width, elem.height) * 0.44;
          const pCx = player.x + player.width / 2;
          const pCy = player.y + player.height / 2;
          if (Math.hypot(pCx - sawCx, pCy - sawCy) < sawRadius + 10) {
            triggerDeath('spike', `hazard:${elem.id}`);
          }
        }

        // Pulsing Laser Beam Hazard (disabled when powered OFF via logic wire)
        const wiredLaserOff =
          elem.type === 'laserbeam' &&
          logicWiringRt.wiredTargetIds.has(elem.id) &&
          evaluateLogicTargetSignal(logicWiringRt, elem);
        if (
          elem.type === 'laserbeam' &&
          !wiredLaserOff &&
          !player.dead &&
          !hiddenElementIds.has(elem.id) &&
          isLaserBeamActive(performance.now() * 0.001)
        ) {
          const beamX = elem.x + elem.width * 0.28;
          const beamW = Math.max(6, elem.width * 0.44);
          if (
            player.x < beamX + beamW &&
            player.x + player.width > beamX &&
            player.y < elem.y + elem.height - 8 &&
            player.y + player.height > elem.y + 8
          ) {
            triggerDeath('spike', `hazard:${elem.id}`);
          }
        }

        // NPC Vehicles (Rideable roof + optional front/side hazard)
        if (
          (elem.type === 'npc_car' ||
            elem.type === 'car_truck' ||
            elem.type === 'car_sportscar' ||
            elem.type === 'car_bus') &&
          !hiddenElementIds.has(elem.id)
        ) {
          const vTop = elem.y + 3;
          if (
            gravityDir === 1 &&
            player.x + 2 < elem.x + elem.width &&
            player.x + player.width - 2 > elem.x &&
            player.y + player.height >= vTop - 3 &&
            player.y + player.height <= vTop + 18 &&
            player.vy >= 0
          ) {
            player.y = vTop - player.height;
            player.vy = 0;
            player.isGrounded = true;
            standingVehicleId = elem.id;
            if (!wasGrounded) {
              sounds.playLand();
              player.squashX = 1.25;
              player.squashY = 0.8;
              spawnLandDust(player.x, player.y);
            }
          } else if (
            elem.vehicleHazard &&
            !player.dead &&
            player.x + 6 < elem.x + elem.width - 6 &&
            player.x + player.width - 6 > elem.x + 6 &&
            player.y + 8 < elem.y + elem.height - 2 &&
            player.y + player.height - 4 > vTop + 10
          ) {
            triggerDeath('spike', `hazard:${elem.id}`);
          }
        }

        // Custom Addon & Plugin Elements Behavior
        const pluginInst = pluginInstanceById.get(elem.id);
        if (elem.customImg && elem.behavior && (!pluginInst || pluginInst.visible)) {
          if (elem.behavior === 'solid') {
            if (
              gravityDir === 1 &&
              player.x < elem.x + elem.width &&
              player.x + player.width > elem.x &&
              player.y + player.height >= elem.y &&
              player.y + player.height <= elem.y + 14 &&
              player.vy > 0
            ) {
              player.y = elem.y - player.height;
              player.vy = 0;
              player.isGrounded = true;
              if (!wasGrounded) {
                sounds.playLand();
                player.squashX = 1.25;
                player.squashY = 0.8;
                spawnLandDust(player.x, player.y);
              }
            } else if (
              gravityDir === -1 &&
              player.x < elem.x + elem.width &&
              player.x + player.width > elem.x &&
              player.y <= elem.y + elem.height &&
              player.y >= elem.y + elem.height - 14 &&
              player.vy < 0
            ) {
              player.y = elem.y + elem.height;
              player.vy = 0;
              player.isGrounded = true;
              if (!wasGrounded) {
                sounds.playLand();
                player.squashX = 1.25;
                player.squashY = 0.8;
                spawnLandDust(player.x, player.y);
              }
            }
          } else if (elem.behavior === 'hazard' && !pluginInst?.handlesDamageInScript) {
            if (
              player.x + 4 < elem.x + elem.width - 4 &&
              player.x + player.width - 4 > elem.x + 4 &&
              player.y + player.height > elem.y + 4 &&
              player.y < elem.y + elem.height - 4
            ) {
              triggerDeath('spike', `hazard:${elem.id}`);
            }
          } else if (elem.behavior === 'spring') {
            const cHitNormal =
              gravityDir === 1 &&
              player.x < elem.x + elem.width &&
              player.x + player.width > elem.x &&
              player.y + player.height >= elem.y &&
              player.y + player.height <= elem.y + elem.height + 10 &&
              player.vy > 0;
            const cHitInverted =
              gravityDir === -1 &&
              player.x < elem.x + elem.width &&
              player.x + player.width > elem.x &&
              player.y <= elem.y + elem.height &&
              player.y >= elem.y - 10 &&
              player.vy < 0;
            if (cHitNormal || cHitInverted) {
              player.vy = (activeGameMode === 'low_gravity' ? -14.5 : -18) * gravityDir;
              player.isGrounded = false;
              player.squashX = 0.6;
              player.squashY = 1.45;
              sounds.playSpring();
            }
          } else if (elem.behavior === 'coin' && !collectedCoins.has(elem.id)) {
            if (
              player.x < elem.x + elem.width &&
              player.x + player.width > elem.x &&
              player.y < elem.y + elem.height &&
              player.y + player.height > elem.y
            ) {
              collectedCoins.add(elem.id);
              if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
                mpSend({ k: 'coin', id: elem.id });
              }
              collectWalletCoin(elem.id);
              coinsEarned += 1;
              setCoinsCollected(coinsEarned);
              sounds.playCoin();
              for (let i = 0; i < 10; i++) {
                particles.push({
                  x: elem.x + elem.width / 2,
                  y: elem.y + elem.height / 2,
                  vx: (Math.random() - 0.5) * 4,
                  vy: -Math.random() * 4,
                  color: '#facc15',
                  size: 3 + Math.random() * 2,
                  alpha: 1,
                  life: 0,
                  maxLife: 20,
                });
              }
            }
          }
        }
      }

      // Vertical Player <-> Pushable Crate Collision (stand, jump off, ceiling bump)
      if (runtimeCrates.length > 0 && !player.dead) {
        for (const crate of runtimeCrates) {
          if (crate.broken || hiddenElementIds.has(crate.id)) continue;
          if (
            player.x < crate.x + crate.width &&
            player.x + player.width > crate.x &&
            player.y < crate.y + crate.height &&
            player.y + player.height > crate.y
          ) {
            if (gravityDir === 1) {
              if (player.vy >= 0) {
                player.y = crate.y - player.height;
                player.vy = 0;
                player.isGrounded = true;
                standingCrateId = crate.id;
                if (!wasGrounded) {
                  sounds.playLand();
                  player.squashX = 1.25;
                  player.squashY = 0.8;
                  spawnLandDust(player.x, player.y);
                }
              } else if (player.vy < 0) {
                player.y = crate.y + crate.height;
                player.vy = 0;
              }
            } else {
              if (player.vy <= 0) {
                player.y = crate.y + crate.height;
                player.vy = 0;
                player.isGrounded = true;
                standingCrateId = crate.id;
                if (!wasGrounded) {
                  sounds.playLand();
                  player.squashX = 1.25;
                  player.squashY = 0.8;
                  spawnLandDust(player.x, player.y);
                }
              } else if (player.vy > 0) {
                player.y = crate.y - player.height;
                player.vy = 0;
              }
            }
          }
        }
      }

      // Execute Advanced Plugin Word Blocks / Live Scripts (onTick, onTouch, onJump, onNear)
      if (!player.dead && pluginInstances.length > 0) {
        for (const inst of pluginInstances) {
          if (!inst.visible || hiddenElementIds.has(inst.elem.id)) continue;
          const prog = inst.compiled;
          if (!prog || prog.error) continue;

          if (prog.onTick && !inst.onTickBusy) {
            runPluginHandler(prog.onTick, inst.api, (b) => {
              inst.onTickBusy = b;
            });
          }

          const touching = inst.api.touchingPlayer();
          if (touching && !inst.touchActive) {
            inst.touchActive = true;
            if (prog.onTouch && !inst.onTouchBusy) {
              runPluginHandler(prog.onTouch, inst.api, (b) => {
                inst.onTouchBusy = b;
              });
            }
          } else if (!touching) {
            inst.touchActive = false;
          }

          const near = inst.api.distanceToPlayer() < 150;
          if (near && !inst.nearActive) {
            inst.nearActive = true;
            if (prog.onNear && !inst.onNearBusy) {
              runPluginHandler(prog.onNear, inst.api, (b) => {
                inst.onNearBusy = b;
              });
            }
          } else if (!near) {
            inst.nearActive = false;
          }

          if (pluginJustJumped && prog.onJump && !inst.onJumpBusy) {
            runPluginHandler(prog.onJump, inst.api, (b) => {
              inst.onJumpBusy = b;
            });
          }
        }
      }

      // Trigger Logic Blocks Evaluation (hidden in gameplay)
      const isFirstStartFrame = !gameStartTriggersFired;
      gameStartTriggersFired = true;
      const pCxTrig = player.x + player.width / 2;
      const pCyTrig = player.y + player.height / 2;

      for (const elem of elements) {
        if (elem.type !== 'trigger' || hiddenElementIds.has(elem.id)) continue;
        const runOnce = elem.triggerOnce !== false;
        if (runOnce && firedTriggerIds.has(elem.id)) continue;
        const ev = elem.triggerEvent || 'on_touch_trigger';

        let shouldFire = false;
        if (ev === 'on_start') {
          if (isFirstStartFrame) {
            shouldFire = true;
          }
        } else if (ev === 'on_touch_trigger' && !player.dead) {
          const touching =
            player.x < elem.x + elem.width &&
            player.x + player.width > elem.x &&
            player.y < elem.y + elem.height &&
            player.y + player.height > elem.y;
          if (touching && !activeTriggerOverlapIds.has(elem.id)) {
            shouldFire = true;
          }
          if (touching) activeTriggerOverlapIds.add(elem.id);
          else activeTriggerOverlapIds.delete(elem.id);
        } else if (ev === 'on_touch_block' && !player.dead && elem.triggerTargetBlockId) {
          const targetEl = elements.find((e) => e.id === elem.triggerTargetBlockId);
          const touchingTarget =
            Boolean(targetEl) &&
            !hiddenElementIds.has(elem.triggerTargetBlockId) &&
            player.x - 2 < targetEl!.x + targetEl!.width &&
            player.x + player.width + 2 > targetEl!.x &&
            player.y - 2 < targetEl!.y + targetEl!.height &&
            player.y + player.height + 2 > targetEl!.y;
          if (touchingTarget && !activeTriggerBlockOverlapIds.has(elem.id)) {
            shouldFire = true;
          }
          if (touchingTarget) activeTriggerBlockOverlapIds.add(elem.id);
          else activeTriggerBlockOverlapIds.delete(elem.id);
        } else if (ev === 'on_near_trigger' && !player.dead) {
          const dist = Math.hypot(
            pCxTrig - (elem.x + elem.width / 2),
            pCyTrig - (elem.y + elem.height / 2)
          );
          const near = dist <= 160;
          if (near && !activeTriggerOverlapIds.has(elem.id)) {
            shouldFire = true;
          }
          if (near) activeTriggerOverlapIds.add(elem.id);
          else activeTriggerOverlapIds.delete(elem.id);
        } else if (ev === 'on_collect_all_coins' && !player.dead) {
          if (
            !firedTriggerIds.has(elem.id) &&
            (coinCount === 0 || collectedCoins.size >= coinCount)
          ) {
            shouldFire = true;
          }
        } else if (ev === 'on_jump' && !player.dead && pluginJustJumped) {
          shouldFire = true;
        }

        if (shouldFire) {
          if (runOnce || ev === 'on_collect_all_coins' || ev === 'on_start') {
            firedTriggerIds.add(elem.id);
          }
          executeTriggerElement(elem);
        }
      }

      // Enemy Spawners Evaluation (host-authoritative in rooms so all teammates see exact same spawns)
      if (!localMpRef.current || isHostRef.current) {
        for (const elem of elements) {
          if (elem.type !== 'spawner' || hiddenElementIds.has(elem.id)) continue;
          let st = spawnerStateMap.get(elem.id);
          if (!st) {
            st = { elapsedSec: 0, timerSec: 0, spawnedCount: 0 };
            spawnerStateMap.set(elem.id, st);
          }
          const mode = elem.spawnerMode || 'forever';
          const intervalSec = Math.max(0.5, elem.spawnerIntervalSec ?? 3);
          const maxCount = Math.max(1, Math.min(100, elem.spawnerMaxCount ?? 5));
          const durationSec = Math.max(1, elem.spawnerDurationSec ?? 20);

          if (
            mode === 'max_duration' &&
            (st.spawnedCount >= maxCount || st.elapsedSec > durationSec)
          ) {
            continue;
          }

          st.elapsedSec += dt;
          st.timerSec += dt;

          while (st.timerSec >= intervalSec) {
            if (
              mode === 'max_duration' &&
              (st.spawnedCount >= maxCount || st.elapsedSec > durationSec)
            ) {
              break;
            }
            st.timerSec -= intervalSec;
            st.spawnedCount += 1;
            spawnEnemyFromSource(
              elem.spawnEnemyType || 'chaser',
              elem.x + elem.width / 2,
              elem.y + elem.height / 2,
              1,
              elem.id
            );
          }
        }
      }

      inWater = touchingWaterNow;
      inZeroGZone = touchingZeroGNow;
      touchingSlime = touchingSlimeNow;
      if (inWater !== wasInWater) {
        sounds.playSplash();
        for (let i = 0; i < 10; i++) {
          particles.push({
            x: player.x + player.width / 2 + (Math.random() - 0.5) * 18,
            y: player.y + player.height * 0.5,
            vx: (Math.random() - 0.5) * 3.8,
            vy: -1.4 - Math.random() * 2.8,
            color: i % 2 === 0 ? '#7dd3fc' : '#e0f2fe',
            size: 2.5 + Math.random() * 2.5,
            alpha: 0.95,
            life: 0,
            maxLife: 20,
            shape: 'bubble',
          });
        }
      }

      // Announce Coin Vault unlock as soon as every collectible coin is gathered!
      if (!wasVaultUnlocked && coinCount > 0 && collectedCoins.size >= coinCount) {
        wasVaultUnlocked = true;
        sounds.playCheckpoint();
        setVaultLockedNotice(null);
        setVaultJustUnlocked(true);
        setTimeout(() => setVaultJustUnlocked(false), 3200);
      }

      // Enemies Simulation & AI (Chaser, Hopper, Flyer, Turret, Spikeball, Boss)
      const solidBlocks: LevelElement[] = [
        ...elements
          .filter(
            (e) =>
              !hiddenElementIds.has(e.id) &&
              (e.type === 'ground' ||
                e.type === 'grass' ||
                e.type === 'ice' ||
                e.type === 'slime' ||
                e.type === 'haybale' ||
                e.type === 'bouncewall' ||
                e.type === 'windfan' ||
                e.type === 'conveyor' ||
                e.type === 'glassblock' ||
                e.type === 'metal' ||
                e.type === 'brick' ||
                e.type === 'wood' ||
                e.type === 'stone' ||
                e.type === 'girder' ||
                e.type === 'exp_rainbow_bounce' ||
                e.type === 'exp_surprise_box' ||
                e.type === 'exp_turbo_ice' ||
                (e.type === 'beatblock' && isBeatBlockSolid(e.beatColor, beatSec)) ||
                (e.type === 'bridgeblock' && isBridgeBlockSolid(e)) ||
                (e.type === 'lockeddoor' && !unlockedDoorIds.has(e.id)) ||
                (e.type === 'door' && (e.doorMode || 'toggle') === 'toggle' && !openedDoorIds.has(e.id)) ||
                (e.type === 'crumble' &&
                  dynamicPlatformById.get(e.id)?.collapseState !== 'broken' &&
                  dynamicPlatformById.get(e.id)?.collapseState !== 'falling') ||
                (e.type === 'gravitypipe' && !gravityPipeById.get(e.id)?.collapsed) ||
                (e.type === 'trapdoor' && trapdoorById.get(e.id)?.state !== 'open') ||
                (e.customImg && e.behavior === 'solid'))
          )
          .map((e) => {
            if (e.type !== 'gravitypipe') return e;
            const gp = gravityPipeById.get(e.id);
            const dip = gp ? Math.round(gp.bendY * 0.65) : 0;
            if (dip <= 0) return e;
            return { ...e, y: e.y + dip, height: Math.max(8, e.height - dip) };
          }),
        ...runtimeCrates
          .filter((c) => !c.broken && !hiddenElementIds.has(c.id))
          .map((c) => ({ ...c.elem, x: c.x, y: c.y, width: c.width, height: c.height })),
      ];
      // One-way standable platforms for enemies (kept separate from solidBlocks so projectiles pass through)
      const enemyOneWayPlatforms: LevelElement[] = elements.filter((e) => {
        if (hiddenElementIds.has(e.id)) return false;
        if (e.type === 'platform' || e.type === 'movingplatform' || e.type === 'scaffold') {
          return true;
        }
        if (e.type === 'fallingplatform') {
          const dp = dynamicPlatformById.get(e.id);
          return !dp || (dp.collapseState !== 'broken' && dp.collapseState !== 'falling');
        }
        return false;
      });

      // Update Cubio NPCs, AI Vehicles, Trains, and Nearest [E] Interaction
      const pCxV5 = player.x + player.width / 2;
      const pCyV5 = player.y + player.height / 2;
      let nextNearest: { kind: 'door' | 'npc' | 'lever'; elemId: string; label: string } | null = null;
      let bestNearestDist = 72;

      for (const elem of elements) {
        if (hiddenElementIds.has(elem.id)) continue;

        if (elem.type === 'lever') {
          const lCx = elem.x + elem.width / 2;
          const lCy = elem.y + elem.height / 2;
          const dist = Math.hypot(pCxV5 - lCx, pCyV5 - lCy);
          if (!player.dead && dist < bestNearestDist) {
            bestNearestDist = dist;
            const leverOn = Boolean(logicWiringRt.nodes.get(elem.id)?.active);
            nextNearest = {
              kind: 'lever',
              elemId: elem.id,
              label: leverOn ? 'Flip Lever OFF' : 'Flip Lever ON',
            };
          }
        } else if (elem.type === 'door') {
          if (logicWiringRt.wiredTargetIds.has(elem.id) && (elem.doorMode || 'toggle') === 'toggle') {
            continue;
          }
          const dCx = elem.x + elem.width / 2;
          const dCy = elem.y + elem.height / 2;
          const dist = Math.hypot(pCxV5 - dCx, pCyV5 - dCy);
          if (!player.dead && dist < bestNearestDist) {
            bestNearestDist = dist;
            const mode = elem.doorMode || 'toggle';
            const label =
              mode === 'warp'
                ? `Warp Door ${elem.doorChannel || 'A'}`
                : openedDoorIds.has(elem.id)
                ? 'Close Door'
                : 'Open Door';
            nextNearest = { kind: 'door', elemId: elem.id, label };
          }
        } else if (elem.type === 'cubio_npc') {
          let st = npcRuntimeState.get(elem.id);
          if (!st) {
            st = {
              x: elem.x,
              y: elem.y,
              initialX: elem.x,
              initialY: elem.y,
              vy: 0,
              dir: 1,
              pauseTimer: 0.6,
              isMoving: false,
              onGround: false,
            };
            npcRuntimeState.set(elem.id, st);
          }
          const nCx = st.x + elem.width / 2;
          const nCy = st.y + elem.height / 2;
          const dist = Math.hypot(pCxV5 - nCx, pCyV5 - nCy);
          const prevNpcX = st.x;
          if (dist < 110) {
            st.dir = pCxV5 >= nCx ? 1 : -1;
            st.isMoving = false;
          } else if (st.pauseTimer > 0) {
            st.pauseTimer -= dt;
            st.isMoving = false;
          } else {
            st.isMoving = true;
            st.x += st.dir * 32 * dt;
            if (st.x <= st.initialX - 42) {
              st.x = st.initialX - 42;
              st.dir = 1;
              st.pauseTimer = 0.85;
              st.isMoving = false;
            } else if (st.x >= st.initialX + 42) {
              st.x = st.initialX + 42;
              st.dir = -1;
              st.pauseTimer = 0.85;
              st.isMoving = false;
            }
          }
          // Horizontal wall collision for NPC
          for (const sb of solidBlocks) {
            if (
              st.x < sb.x + sb.width &&
              st.x + elem.width > sb.x &&
              st.y + 3 < sb.y + sb.height &&
              st.y + elem.height - 3 > sb.y
            ) {
              if (st.x > prevNpcX) {
                st.x = sb.x - elem.width;
                st.dir = -1;
              } else if (st.x < prevNpcX) {
                st.x = sb.x + sb.width;
                st.dir = 1;
              }
              st.pauseTimer = 0.5;
              st.isMoving = false;
              break;
            }
          }
          // Vertical gravity & standable floor collision for NPC
          const prevBottom = st.y + elem.height;
          st.vy = Math.min(10.5, st.vy + 0.52 * 60 * dt);
          st.y += st.vy * 60 * dt;
          st.onGround = false;
          for (const sb of solidBlocks) {
            if (
              st.x + 2 < sb.x + sb.width &&
              st.x + elem.width - 2 > sb.x &&
              st.y < sb.y + sb.height &&
              st.y + elem.height > sb.y
            ) {
              if (st.vy >= 0 && prevBottom <= sb.y + 10) {
                st.y = sb.y - elem.height;
                st.vy = 0;
                st.onGround = true;
              } else if (st.vy < 0) {
                st.y = sb.y + sb.height;
                st.vy = 0;
              }
            }
          }
          if (!st.onGround && st.vy >= 0) {
            for (const plat of elements) {
              if (hiddenElementIds.has(plat.id)) continue;
              if (
                plat.type !== 'platform' &&
                plat.type !== 'scaffold' &&
                plat.type !== 'movingplatform' &&
                plat.type !== 'fallingplatform' &&
                plat.type !== 'cloudpad'
              ) {
                continue;
              }
              const dpPlat = dynamicPlatformById.get(plat.id);
              if (dpPlat && dpPlat.collapseState === 'broken') continue;
              if (
                st.x + 2 < plat.x + plat.width &&
                st.x + elem.width - 2 > plat.x &&
                prevBottom <= plat.y + 8 &&
                st.y + elem.height >= plat.y
              ) {
                st.y = plat.y - elem.height;
                st.vy = 0;
                st.onGround = true;
                break;
              }
            }
          }
          if (st.y > 1900) {
            st.x = st.initialX;
            st.y = st.initialY;
            st.vy = 0;
            st.onGround = false;
          }
          elem.x = st.x;
          elem.y = st.y;
          if (!player.dead && dist < bestNearestDist) {
            bestNearestDist = dist;
            nextNearest = {
              kind: 'npc',
              elemId: elem.id,
              label: `Talk to ${(elem.npcName || '').trim() || 'Alex'}`,
            };
          }
        } else if (
          elem.type === 'npc_car' ||
          elem.type === 'car_truck' ||
          elem.type === 'car_sportscar' ||
          elem.type === 'car_bus'
        ) {
          let st = vehicleRuntimeState.get(elem.id);
          if (!st) {
            st = {
              x: elem.x,
              y: elem.y,
              initialX: elem.x,
              initialY: elem.y,
              prevX: elem.x,
              dir: elem.vehicleDir === 'left' ? -1 : 1,
              wheelPhase: 0,
              trainPhase: 'waiting',
              trainTimerMs: 0,
              hornPlayed: false,
            };
            vehicleRuntimeState.set(elem.id, st);
          }
          st.prevX = st.x;
          const defaultSpeed =
            elem.type === 'car_sportscar'
              ? 4.6
              : elem.type === 'car_truck'
              ? 2.1
              : elem.type === 'car_bus'
              ? 2.4
              : 3.0;
          const speedPxPerSec = Math.max(0.5, elem.vehicleSpeed ?? defaultSpeed) * 58;
          const halfRange = Math.max(80, (elem.patrolRange ?? 320) * 0.5);
          const candidateX = st.x + st.dir * speedPxPerSec * dt;
          let blockedByWall = false;
          for (const sb of solidBlocks) {
            if (
              candidateX < sb.x + sb.width &&
              candidateX + elem.width > sb.x &&
              elem.y + 4 < sb.y + sb.height &&
              elem.y + elem.height - 4 > sb.y
            ) {
              blockedByWall = true;
              break;
            }
          }
          if (blockedByWall || candidateX < st.initialX - halfRange) {
            if (blockedByWall) st.dir = st.dir === 1 ? -1 : 1;
            else {
              st.x = st.initialX - halfRange;
              st.dir = 1;
            }
          } else if (candidateX > st.initialX + halfRange) {
            st.x = st.initialX + halfRange;
            st.dir = -1;
          } else {
            st.x = candidateX;
          }
          st.wheelPhase += st.dir * speedPxPerSec * dt * 0.14;
          elem.x = st.x;
        } else if (elem.type === 'car_train') {
          let st = vehicleRuntimeState.get(elem.id);
          if (!st) {
            st = {
              x: elem.x,
              y: elem.y,
              initialX: elem.x,
              initialY: elem.y,
              prevX: elem.x,
              dir: elem.vehicleDir === 'left' ? -1 : 1,
              wheelPhase: 0,
              trainPhase: 'waiting',
              trainTimerMs: 1600,
              hornPlayed: false,
            };
            vehicleRuntimeState.set(elem.id, st);
          }
          st.prevX = st.x;
          const attachedTracks = getAttachedTracksForTrain(elem, st.initialX, st.initialY);
          const trackMinX =
            attachedTracks.length > 0
              ? attachedTracks[0].x
              : st.initialX - Math.max(220, (elem.patrolRange ?? 700) * 0.5);
          const trackMaxX =
            attachedTracks.length > 0
              ? attachedTracks[attachedTracks.length - 1].x + attachedTracks[attachedTracks.length - 1].width
              : st.initialX + Math.max(220, (elem.patrolRange ?? 700) * 0.5);
          const speedPxPerSec = Math.max(2, elem.vehicleSpeed ?? 7.5) * 65;
          const dtMsV5 = dt * 1000;

          if (st.trainPhase === 'waiting') {
            st.trainTimerMs -= dtMsV5;
            st.x = st.dir === 1 ? trackMinX - elem.width : trackMaxX;
            if (st.trainTimerMs <= 0) {
              st.trainPhase = 'warning';
              st.trainTimerMs = 1150;
              st.hornPlayed = false;
            }
          } else if (st.trainPhase === 'warning') {
            if (!st.hornPlayed) {
              st.hornPlayed = true;
              const distFromCam = Math.abs(st.initialX - (player.x + player.width / 2));
              if (distFromCam < 1200) {
                sounds.playTrainHorn();
              }
            }
            st.trainTimerMs -= dtMsV5;
            if (st.trainTimerMs <= 0) {
              st.trainPhase = 'active';
              st.x = st.dir === 1 ? trackMinX - elem.width : trackMaxX;
            }
          } else {
            st.x += st.dir * speedPxPerSec * dt;
            st.wheelPhase += st.dir * speedPxPerSec * dt * 0.18;
            const pastEnd =
              st.dir === 1 ? st.x > trackMaxX : st.x + elem.width < trackMinX;
            if (attachedTracks.length > 0) {
              const railSurfaceY = sampleTrainTrackY(
                attachedTracks,
                st.x + elem.width / 2,
                st.initialY + elem.height
              );
              st.y = railSurfaceY - elem.height;
              elem.y = st.y;
            }
            if (
              !player.dead &&
              player.x + 4 < st.x + elem.width - 4 &&
              player.x + player.width - 4 > st.x + 4 &&
              player.y + 6 < elem.y + elem.height - 2 &&
              player.y + player.height - 2 > elem.y + 6
            ) {
              triggerDeath('spike', `hazard:${elem.id}`);
            }
            if (pastEnd) {
              st.trainPhase = 'waiting';
              st.trainTimerMs = Math.max(1200, elem.trainIntervalMs ?? 4500);
            }
          }
          elem.x = st.x;
        }
      }

      const prevNear = nearbyInteractionRef.current;
      if (
        prevNear?.kind !== nextNearest?.kind ||
        prevNear?.elemId !== nextNearest?.elemId ||
        prevNear?.label !== nextNearest?.label
      ) {
        setNearbyInteraction(nextNearest);
      }

      // TV Host: simulate connected Phone Controller players & broadcast their positions
      const activeTvParty = partyRef.current;
      const isTvHostNow = Boolean(
        activeTvParty &&
          activeTvParty.hostId === myId &&
          activeTvParty.players?.[myId]?.deviceRole === 'tv_host'
      );
      if (isTvHostNow && activeTvParty) {
        const controllerIds = new Set<string>();
        const nowCtrlMs = performance.now();
        const shouldBroadcastCtrl = nowCtrlMs - lastControllerSyncTime > 45;
        if (shouldBroadcastCtrl) {
          lastControllerSyncTime = nowCtrlMs;
        }
        const simGravity = activeGameMode === 'low_gravity' ? 0.28 : 0.52;
        const simMaxFall = activeGameMode === 'low_gravity' ? 8.5 : 13.5;
        const simJumpVel = activeGameMode === 'low_gravity' ? -10.2 : -11.2;
        const sharedRoom = activeTvParty.gameMode !== 'race';

        for (const p of Object.values(activeTvParty.players || {})) {
          if (!p || p.id === myId || p.deviceRole !== 'phone_controller' || p.disconnectedAt) {
            continue;
          }
          controllerIds.add(p.id);
          let sim = simulatedControllers.get(p.id);
          if (!sim) {
            sim = {
              x: initialSpawnX,
              y: initialSpawnY,
              vx: 0,
              vy: 0,
              isGrounded: false,
              coyoteTimer: 0,
              jumpBufferTimer: 0,
              prevJump: false,
              prevReset: false,
              facing: 'right',
              dead: false,
              deathTimer: 0,
              finished: false,
              scale: 1,
              scaleCooldown: 0,
              gravityDir: 1,
              gravityFlipCooldown: 0,
              portalCooldown: 0,
              portalLockId: null,
              waterCrouchScale: 1,
              shieldTimer: 0,
              invisTimer: 0,
              boostPadCooldown: 0,
              dashRingCooldown: 0,
              boostMomentumTimer: 0,
              respawnX: initialSpawnX,
              respawnY: initialSpawnY,
            };
            simulatedControllers.set(p.id, sim);
          }

          const killSim = () => {
            if (sim!.dead || sim!.finished) return;
            if (sim!.shieldTimer > 0) {
              sim!.shieldTimer = 0;
              sim!.vy = -7.5 * sim!.gravityDir;
              sounds.playBounceWall();
              spawnDeathParticles(sim!.x + 15 * sim!.scale, sim!.y + 15 * sim!.scale, '#38bdf8');
              return;
            }
            sim!.dead = true;
            sim!.deathTimer = 28;
            sounds.playSpikeDeath();
            spawnDeathParticles(sim!.x + 15 * sim!.scale, sim!.y + 15 * sim!.scale, p.avatar?.color || '#38bdf8');
          };

          const ctrlInput = controllerInputsRef.current.get(p.id);
          const resetNow = Boolean(ctrlInput?.reset);
          if (resetNow && !sim.prevReset) {
            sim.x = initialSpawnX;
            sim.y = initialSpawnY;
            sim.respawnX = initialSpawnX;
            sim.respawnY = initialSpawnY;
            sim.vx = 0;
            sim.vy = 0;
            sim.isGrounded = false;
            sim.dead = false;
            sim.deathTimer = 0;
            sim.finished = false;
            sim.finishTime = undefined;
            sim.scale = 1;
            sim.waterCrouchScale = 1;
            sim.gravityDir = 1;
            sim.scaleCooldown = 0;
            sim.gravityFlipCooldown = 0;
            sim.portalCooldown = 0;
            sim.portalLockId = null;
            sim.shieldTimer = 0;
            sim.invisTimer = 0;
            sim.boostPadCooldown = 0;
            sim.dashRingCooldown = 0;
            sim.boostMomentumTimer = 0;
          } else if (sim.dead) {
            sim.deathTimer -= 1;
            if (sim.deathTimer <= 0) {
              const rx = activeGameMode === 'hardcore' ? initialSpawnX : sim.respawnX;
              const ry = activeGameMode === 'hardcore' ? initialSpawnY : sim.respawnY;
              sim.x = rx;
              sim.y = ry;
              sim.vx = 0;
              sim.vy = 0;
              sim.isGrounded = false;
              sim.dead = false;
              sim.scale = 1;
              sim.waterCrouchScale = 1;
              sim.gravityDir = 1;
              sim.scaleCooldown = 0;
              sim.gravityFlipCooldown = 0;
              sim.portalCooldown = 0;
              sim.portalLockId = null;
              sim.shieldTimer = 0;
              sim.invisTimer = 0;
              sim.boostPadCooldown = 0;
              sim.dashRingCooldown = 0;
              sim.boostMomentumTimer = 0;
            }
          } else {
            sim.scaleCooldown = Math.max(0, sim.scaleCooldown - dt);
            sim.gravityFlipCooldown = Math.max(0, sim.gravityFlipCooldown - dt);
            sim.portalCooldown = Math.max(0, sim.portalCooldown - dt);
            sim.shieldTimer = Math.max(0, sim.shieldTimer - dt);
            sim.invisTimer = Math.max(0, sim.invisTimer - dt);
            sim.boostPadCooldown = Math.max(0, sim.boostPadCooldown - dt);
            sim.dashRingCooldown = Math.max(0, sim.dashRingCooldown - dt);
            sim.boostMomentumTimer = Math.max(0, sim.boostMomentumTimer - dt);

            const pW = Math.max(12, Math.round(30 * sim.scale * sim.waterCrouchScale));
            const pH = pW;

            if (sim.portalLockId) {
              const lockedPortal = elements.find(
                (pl) => pl.id === sim.portalLockId && pl.type === 'portal' && !hiddenElementIds.has(pl.id)
              );
              if (
                !lockedPortal ||
                sim.x >= lockedPortal.x + lockedPortal.width ||
                sim.x + pW <= lockedPortal.x ||
                sim.y >= lockedPortal.y + lockedPortal.height ||
                sim.y + pH <= lockedPortal.y
              ) {
                sim.portalLockId = null;
              }
            }

            let simInWater = false;
            let simOnIce = false;
            let simOnSlime = false;
            for (const elem of elements) {
              if (hiddenElementIds.has(elem.id)) continue;
              if (elem.type === 'water') {
                if (
                  sim.x + 4 < elem.x + elem.width &&
                  sim.x + pW - 4 > elem.x &&
                  sim.y + 4 < elem.y + elem.height &&
                  sim.y + pH - 4 > elem.y
                ) {
                  simInWater = true;
                }
              } else if (elem.type === 'windfan') {
                const wDir = elem.windDir || 'up';
                const wz = getWindZoneRect(elem.x, elem.y, elem.width, elem.height, wDir, elem.windRange ?? 180);
                if (
                  sim.x + pW > wz.x &&
                  sim.x < wz.x + wz.width &&
                  sim.y + pH > wz.y &&
                  sim.y < wz.y + wz.height
                ) {
                  const power = (elem.windStrength ?? 100) / 100;
                  const stepScale = dt * 60;
                  if (wDir === 'up') {
                    sim.vy = Math.max(-9.6 * power, sim.vy - 0.88 * power * stepScale);
                    sim.isGrounded = false;
                  } else if (wDir === 'down') {
                    sim.vy = Math.min(12 * power, sim.vy + 0.72 * power * stepScale);
                  } else if (wDir === 'right') {
                    sim.vx = Math.min(9.6 * power, sim.vx + 0.78 * power * stepScale);
                  } else {
                    sim.vx = Math.max(-9.6 * power, sim.vx - 0.78 * power * stepScale);
                  }
                }
              } else if (elem.type === 'blackhole') {
                const bhCx = elem.x + elem.width / 2;
                const bhCy = elem.y + elem.height / 2;
                const pCx = sim.x + pW / 2;
                const pCy = sim.y + pH / 2;
                const bdx = bhCx - pCx;
                const bdy = bhCy - pCy;
                const bdist = Math.hypot(bdx, bdy);
                const coreR = Math.min(elem.width, elem.height) * 0.34 + 3;
                if (bdist <= coreR) {
                  killSim();
                  break;
                }
                const pullR = Math.max(60, elem.blackHoleRadius ?? 160);
                if (bdist > 3 && bdist <= pullR) {
                  const str = Math.max(80, elem.blackHoleStrength ?? 420);
                  const falloff = 1 - bdist / pullR;
                  const pull = (str / 420) * 0.42 * (0.28 + 0.72 * falloff * falloff) * (dt * 60);
                  sim.vx += (bdx / bdist) * pull;
                  sim.vy += (bdy / bdist) * pull;
                }
              }
            }
            if (sim.dead) {
              sim.prevJump = Boolean(ctrlInput?.jump);
              sim.prevReset = resetNow;
              continue;
            }

            const dx = ctrlInput ? Math.max(-1, Math.min(1, ctrlInput.dx || 0)) : 0;
            const jumpNow = Boolean(ctrlInput?.jump);
            if (Math.abs(dx) > 0.14) {
              const targetSpeed = (simInWater ? 3.8 : 5.6 * speedScale) * Math.min(1, Math.abs(dx) * 1.15);
              if (sim.boostMomentumTimer > 0) {
                if (dx < 0) sim.vx = Math.min(sim.vx, Math.max(sim.vx - 0.55, -Math.max(targetSpeed, Math.abs(sim.vx))));
                else sim.vx = Math.max(sim.vx, Math.min(sim.vx + 0.55, Math.max(targetSpeed, Math.abs(sim.vx))));
              } else {
                const accel = simOnIce ? 0.32 : 0.85;
                if (dx < 0) {
                  sim.vx = Math.max(sim.vx - accel, -targetSpeed);
                  sim.facing = 'left';
                } else {
                  sim.vx = Math.min(sim.vx + accel, targetSpeed);
                  sim.facing = 'right';
                }
              }
            } else {
              const fric = simOnIce ? 0.96 : simOnSlime ? 0.65 : sim.boostMomentumTimer > 0 ? 0.94 : 0.82;
              sim.vx *= fric;
              if (Math.abs(sim.vx) < 0.08) sim.vx = 0;
            }

            if (sim.isGrounded) {
              sim.coyoteTimer = 7;
            } else if (sim.coyoteTimer > 0) {
              sim.coyoteTimer -= 1;
            }

            if (jumpNow && !sim.prevJump) {
              sim.jumpBufferTimer = 6;
            } else if (sim.jumpBufferTimer > 0) {
              sim.jumpBufferTimer -= 1;
            }

            const simDiveHeld = simInWater && Boolean((ctrlInput?.dy ?? 0) > 0.42);
            const targetSimWaterScale = simDiveHeld ? 0.58 : 1;
            if (targetSimWaterScale < sim.waterCrouchScale) {
              sim.waterCrouchScale = Math.max(targetSimWaterScale, sim.waterCrouchScale - dt * 4.8);
            } else if (targetSimWaterScale > sim.waterCrouchScale) {
              const candScale = Math.min(targetSimWaterScale, sim.waterCrouchScale + dt * 3.8);
              const candSize = Math.max(12, Math.round(30 * sim.scale * candScale));
              const candX = sim.x - (candSize - pW) / 2;
              const candY = sim.isGrounded && sim.gravityDir === 1 ? sim.y - (candSize - pH) : sim.y - (candSize - pH) / 2;
              if (!isPlayerBoxBlockedBySolids(candX, candY, candSize, candSize, beatSec)) {
                sim.x = candX;
                sim.y = candY;
                sim.waterCrouchScale = candScale;
              }
            }
            if (simInWater) {
              if (jumpNow && (!sim.prevJump || sim.vy * sim.gravityDir > -1.2)) {
                sim.vy = -5.6 * sim.gravityDir;
                sim.isGrounded = false;
              } else if (simDiveHeld) {
                sim.vy = sim.gravityDir === 1
                  ? Math.min(5.6, Math.max(sim.vy + 0.48, 2.2))
                  : Math.max(-5.6, Math.min(sim.vy - 0.48, -2.2));
              }
              sim.vy = sim.gravityDir === 1
                ? Math.min(sim.vy + simGravity * 0.34, simDiveHeld ? 5.6 : 4.2)
                : Math.max(sim.vy - simGravity * 0.34, simDiveHeld ? -5.6 : -4.2);
            } else {
              if (!jumpNow && sim.prevJump && sim.vy * sim.gravityDir < -3) {
                sim.vy *= 0.45;
              }
              if (sim.jumpBufferTimer > 0 && sim.coyoteTimer > 0) {
                sim.vy = simJumpVel * sim.gravityDir;
                sim.coyoteTimer = 0;
                sim.jumpBufferTimer = 0;
                sim.isGrounded = false;
                sounds.playJump();
              }
              sim.vy = sim.gravityDir === 1
                ? Math.min(sim.vy + simGravity, simMaxFall)
                : Math.max(sim.vy - simGravity, -simMaxFall);
            }

            // Horizontal move & solid collision
            sim.x += sim.vx;
            for (const block of solidBlocks) {
              if (
                sim.x < block.x + block.width &&
                sim.x + pW > block.x &&
                sim.y < block.y + block.height &&
                sim.y + pH > block.y
              ) {
                if (block.type === 'crate') {
                  const crateObj = runtimeCrates.find((c) => c.id === block.id && !c.broken);
                  if (crateObj && Math.abs(sim.vx) > 0.1) {
                    const pushDir = sim.vx > 0 ? 1 : -1;
                    crateObj.vx = pushDir * Math.min(3.6, Math.abs(sim.vx) * 0.85);
                  }
                }
                if (sim.vx > 0) sim.x = block.x - pW;
                else if (sim.vx < 0) sim.x = block.x + block.width;
                sim.vx = 0;
              }
            }

            // Vertical move & solid collision
            const prevTop = sim.y;
            const prevBottom = sim.y + pH;
            sim.y += sim.vy;
            sim.isGrounded = false;

            for (const block of solidBlocks) {
              if (
                sim.x < block.x + block.width &&
                sim.x + pW > block.x &&
                sim.y < block.y + block.height &&
                sim.y + pH > block.y
              ) {
                if (block.type === 'slime') {
                  simOnSlime = true;
                  if (Math.abs(sim.vy) > 1.2 || Math.abs(sim.vx) > 0.5) {
                    const hitEdge: SlimeWaveImpact['edge'] =
                      sim.gravityDir === 1 ? (sim.vy >= 0 ? 'top' : 'bottom') : (sim.vy <= 0 ? 'bottom' : 'top');
                    const hitX = Math.max(block.x, Math.min(block.x + block.width, sim.x + pW / 2));
                    const hitY = hitEdge === 'top' ? block.y : block.y + block.height;
                    const prevW = slimeWobbleMap.get(block.id);
                    if (!prevW || prevW.strength < 0.65) {
                      slimeWobbleMap.set(block.id, { hitX, hitY, edge: hitEdge, strength: 1.0 });
                      mpSend({ k: 'slime', id: block.id, hx: Math.round(hitX), hy: Math.round(hitY), edge: hitEdge });
                    }
                  }
                }
                if (sim.gravityDir === 1) {
                  if (sim.vy > 0) {
                    sim.y = block.y - pH;
                    sim.vy = 0;
                    sim.isGrounded = true;
                    if (block.type === 'ice') simOnIce = true;
                    if (block.type === 'conveyor') {
                      sim.x += (block.boostDir === 'left' ? -1 : 1) * 2.1 * speedScale;
                    }
                    if (block.type === 'crumble') {
                      const dpS = dynamicPlatformById.get(block.id);
                      if (dpS && dpS.collapseState === 'idle') {
                        dpS.collapseState = 'shaking';
                        dpS.stateTimerMs = block.fallDelayMs ?? 450;
                        if (sharedRoom) mpSend({ k: 'plat', t: 'dp', id: block.id, st: 'shaking' });
                      }
                    }
                    if (block.type === 'trapdoor') {
                      const tdS = trapdoorById.get(block.id);
                      if (tdS && tdS.state === 'closed') {
                        const delay = block.trapDelayMs ?? 220;
                        if (delay <= 0) {
                          tdS.state = 'open';
                          tdS.timerMs = block.trapRecloseMs ?? 2000;
                          if (sharedRoom) mpSend({ k: 'plat', t: 'td', id: block.id, st: 'open' });
                        } else {
                          tdS.state = 'rattling';
                          tdS.timerMs = delay;
                          if (sharedRoom) mpSend({ k: 'plat', t: 'td', id: block.id, st: 'rattling' });
                        }
                      }
                    }
                  } else if (sim.vy < 0) {
                    sim.y = block.y + block.height;
                    sim.vy = 0;
                  }
                } else {
                  if (sim.vy < 0) {
                    sim.y = block.y + block.height;
                    sim.vy = 0;
                    sim.isGrounded = true;
                    if (block.type === 'ice') simOnIce = true;
                  } else if (sim.vy > 0) {
                    sim.y = block.y - pH;
                    sim.vy = 0;
                  }
                }
              }
            }

            // World elements interactions (scaling, portals, switches, collectibles, hazards, goal)
            for (const elem of elements) {
              if (hiddenElementIds.has(elem.id)) continue;
              if (
                elem.type === 'platform' ||
                elem.type === 'scaffold' ||
                elem.type === 'movingplatform' ||
                elem.type === 'fallingplatform' ||
                elem.type === 'cloudpad'
              ) {
                const dpState = dynamicPlatformById.get(elem.id);
                if (dpState && dpState.collapseState === 'broken') continue;
                if (sim.gravityDir === 1) {
                  if (
                    sim.vy >= 0 &&
                    sim.x < elem.x + elem.width &&
                    sim.x + pW > elem.x &&
                    prevBottom <= elem.y + 12 &&
                    sim.y + pH >= elem.y
                  ) {
                    sim.y = elem.y - pH;
                    if (elem.type === 'cloudpad') {
                      sim.vy = -11.5;
                      sim.isGrounded = false;
                      sounds.playSpring();
                    } else {
                      sim.vy = 0;
                      sim.isGrounded = true;
                      if (elem.type === 'fallingplatform' && dpState && dpState.collapseState === 'idle') {
                        dpState.collapseState = 'shaking';
                        dpState.stateTimerMs = elem.fallDelayMs ?? 250;
                        if (sharedRoom) mpSend({ k: 'plat', t: 'dp', id: elem.id, st: 'shaking' });
                      }
                    }
                  }
                } else if (
                  elem.type !== 'cloudpad' &&
                  sim.vy <= 0 &&
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  prevTop >= elem.y + elem.height - 12 &&
                  sim.y <= elem.y + elem.height
                ) {
                  sim.y = elem.y + elem.height;
                  sim.vy = 0;
                  sim.isGrounded = true;
                }
              } else if (elem.type === 'spring') {
                const hitS =
                  sim.gravityDir === 1
                    ? sim.x < elem.x + elem.width &&
                      sim.x + pW > elem.x &&
                      sim.y + pH >= elem.y &&
                      sim.y + pH <= elem.y + elem.height + 10 &&
                      sim.vy > 0
                    : sim.x < elem.x + elem.width &&
                      sim.x + pW > elem.x &&
                      sim.y <= elem.y + elem.height &&
                      sim.y >= elem.y - 10 &&
                      sim.vy < 0;
                if (hitS) {
                  sim.vy = (activeGameMode === 'low_gravity' ? -13.5 : -16.5) * sim.gravityDir;
                  sim.isGrounded = false;
                  sounds.playSpring();
                }
              } else if (elem.type === 'scaleblock' && sim.scaleCooldown <= 0) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  const sMode = elem.scaleMode || 'grow';
                  const targetScale = sMode === 'shrink' ? 0.5 : sMode === 'reset' ? 1 : 2;
                  if (targetScale !== sim.scale) {
                    const prevScale = sim.scale;
                    const newW = Math.round(30 * targetScale);
                    const newH = Math.round(30 * targetScale);
                    if (sim.gravityDir === 1) sim.y -= newH - pH;
                    sim.x -= (newW - pW) / 2;
                    sim.scale = targetScale;
                    sim.scaleCooldown = 0.45;
                    playScaleFx(prevScale, targetScale, sim.x + newW / 2, sim.y + newH / 2, {
                      volume: 0.65,
                      local: false,
                    });
                    if (SCALE_BLOCKS_AFFECT_EVERYONE) applyPlayerScaleTo(targetScale);
                  }
                }
              } else if (elem.type === 'portal' && sim.portalCooldown <= 0 && sim.portalLockId !== elem.id) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  const ch = elem.portalChannel || 'A';
                  const sameCh = elements.filter(
                    (pl) =>
                      pl.type === 'portal' &&
                      !hiddenElementIds.has(pl.id) &&
                      (pl.portalChannel || 'A') === ch &&
                      (!elem.portalScopeId || pl.portalScopeId === elem.portalScopeId)
                  );
                  if (sameCh.length >= 2) {
                    const idx = sameCh.findIndex((pl) => pl.id === elem.id);
                    const tgt = sameCh[(idx + 1) % sameCh.length];
                    sim.x = tgt.x + tgt.width / 2 - pW / 2;
                    sim.y =
                      pH <= tgt.height
                        ? tgt.y + tgt.height / 2 - pH / 2
                        : sim.gravityDir === 1
                        ? tgt.y + tgt.height - pH
                        : tgt.y;
                    sim.portalLockId = tgt.id;
                    sim.portalCooldown = 0.24;
                    sounds.playPortalWarp();
                  }
                }
              } else if (elem.type === 'gravityflip' && sim.gravityFlipCooldown <= 0) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  const mode = elem.flipDirection || 'toggle';
                  const nextDir: 1 | -1 =
                    mode === 'up' ? -1 : mode === 'down' ? 1 : sim.gravityDir === 1 ? -1 : 1;
                  if (nextDir !== sim.gravityDir) {
                    sim.gravityDir = nextDir;
                    sim.gravityFlipCooldown = 0.42;
                    sim.vy = Math.abs(sim.vy) > 2 ? sim.vy * 0.25 : 2.2 * nextDir;
                    sim.isGrounded = false;
                    sounds.playGravityFlip();
                  }
                }
              } else if (elem.type === 'boostpad' && sim.boostPadCooldown <= 0) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height + 4 &&
                  sim.y + pH > elem.y - 4
                ) {
                  const dirSign = elem.boostDir === 'left' ? -1 : 1;
                  sim.vx = dirSign * 13.5 * speedScale;
                  sim.facing = dirSign === 1 ? 'right' : 'left';
                  sim.boostMomentumTimer = 0.38;
                  sim.boostPadCooldown = 0.22;
                  sounds.playBoost();
                }
              } else if (elem.type === 'dashring' && sim.dashRingCooldown <= 0) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  const dirSign = elem.boostDir === 'left' ? -1 : 1;
                  sim.vx = dirSign * 12.2 * speedScale;
                  sim.vy = -8.2 * sim.gravityDir;
                  sim.isGrounded = false;
                  sim.facing = dirSign === 1 ? 'right' : 'left';
                  sim.boostMomentumTimer = 0.35;
                  sim.dashRingCooldown = 0.25;
                  sounds.playBoost();
                }
              } else if (elem.type === 'bumperorb' && (bumperCooldownMap.get(elem.id) || 0) <= 0) {
                const ocx = elem.x + elem.width / 2;
                const ocy = elem.y + elem.height / 2;
                const orbR = Math.max(8, Math.min(elem.width, elem.height) / 2);
                const nearX = Math.max(sim.x, Math.min(ocx, sim.x + pW));
                const nearY = Math.max(sim.y, Math.min(ocy, sim.y + pH));
                const bdx = nearX - ocx;
                const bdy = nearY - ocy;
                if (bdx * bdx + bdy * bdy <= orbR * orbR) {
                  let nx = sim.x + pW / 2 - ocx;
                  let ny = sim.y + pH / 2 - ocy;
                  const len = Math.hypot(nx, ny) || 1;
                  nx /= len;
                  ny /= len;
                  sim.vx = nx * 11.8;
                  sim.vy = ny * 11.8;
                  sim.isGrounded = false;
                  sim.boostMomentumTimer = 0.24;
                  bumperCooldownMap.set(elem.id, 0.16);
                  bumperFlashMap.set(elem.id, 1);
                  sounds.playBounceWall();
                }
              } else if (
                (elem.type === 'coin' ||
                  elem.type === 'present' ||
                  elem.type === 'pumpkinpie' ||
                  elem.type === 'rainbowegg' ||
                  elem.type === 'acorn' ||
                  elem.type === 'partystar' ||
                  elem.behavior === 'coin') &&
                !collectedCoins.has(elem.id) &&
                sharedRoom
              ) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  collectedCoins.add(elem.id);
                  mpSend({ k: 'coin', id: elem.id });
                  collectWalletCoin(elem.id);
                  coinsEarned += 1;
                  setCoinsCollected(coinsEarned);
                  sounds.playCoin();
                }
              } else if (elem.type === 'starcoin' && !collectedStarCoins.has(elem.id) && sharedRoom) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  collectedStarCoins.add(elem.id);
                  mpSend({ k: 'starcoin', id: elem.id });
                  setStarCoinsCollected(collectedStarCoins.size);
                  collectWalletCoin(elem.id, 5);
                  sounds.playCheckpoint();
                  sounds.playCoin();
                }
              } else if (elem.type === 'key' && !collectedKeyIds.has(elem.id)) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  collectedKeyIds.add(elem.id);
                  const kColor = resolveKeyColor(elem.keyColor);
                  heldKeysByColor[kColor] = (heldKeysByColor[kColor] || 0) + 1;
                  syncKeyHud();
                  mpSend({ k: 'key', id: elem.id });
                  sounds.playKey();
                }
              } else if (elem.type === 'lockeddoor' && !unlockedDoorIds.has(elem.id)) {
                const pad = 4;
                if (
                  sim.x - pad < elem.x + elem.width &&
                  sim.x + pW + pad > elem.x &&
                  sim.y - pad < elem.y + elem.height &&
                  sim.y + pH + pad > elem.y
                ) {
                  const dColor = resolveKeyColor(elem.keyColor);
                  if ((heldKeysByColor[dColor] || 0) > 0) {
                    heldKeysByColor[dColor] -= 1;
                    unlockedDoorIds.add(elem.id);
                    doorUnlockAnim.set(elem.id, 0.01);
                    syncKeyHud();
                    mpSend({ k: 'door', id: elem.id });
                    sounds.playDoorUnlock();
                  }
                }
              } else if (elem.type === 'chest' && !openedChestIds.has(elem.id)) {
                const pad = 4;
                if (
                  sim.x - pad < elem.x + elem.width &&
                  sim.x + pW + pad > elem.x &&
                  sim.y - pad < elem.y + elem.height &&
                  sim.y + pH + pad > elem.y
                ) {
                  if ((heldKeysByColor.treasure || 0) > 0) {
                    heldKeysByColor.treasure -= 1;
                    openedChestIds.add(elem.id);
                    syncKeyHud();
                    mpSend({ k: 'chest', id: elem.id });
                    sounds.playDoorUnlock();
                    const burstCount = Math.max(1, Math.min(100, elem.chestCoins ?? 15));
                    const cx = elem.x + elem.width / 2;
                    const cy = elem.y + elem.height * 0.3;
                    for (let ci = 0; ci < burstCount; ci++) {
                      chestRainCoins.push({
                        id: `${elem.id}_rain_${ci}`,
                        x: cx - 7,
                        y: cy - 7,
                        vx: (Math.random() - 0.5) * 10.5,
                        vy: -(6.2 + Math.random() * 6.8),
                        radius: 8,
                        collected: false,
                        ageSec: 0,
                        phase: Math.random() * Math.PI * 2,
                      });
                    }
                  }
                }
              } else if (elem.type === 'invisibilitytoken' && !collectedInvisTokens.has(elem.id)) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  collectedInvisTokens.add(elem.id);
                  if (sharedRoom) mpSend({ k: 'pickup', t: 'invis', id: elem.id });
                  sim.invisTimer = Math.max(0.5, Math.min(300, Number(elem.invisDurationSec ?? 8)));
                  sounds.playInvisibility();
                }
              } else if (elem.type === 'shieldorb' && !collectedShieldOrbs.has(elem.id)) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  collectedShieldOrbs.add(elem.id);
                  if (sharedRoom) mpSend({ k: 'pickup', t: 'shield', id: elem.id });
                  sim.shieldTimer = 20;
                  sounds.playCheckpoint();
                }
              } else if (elem.type === 'checkpoint' && activeGameMode !== 'hardcore' && !reachedCheckpoints.has(elem.id)) {
                if (
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  sim.respawnX = elem.x;
                  sim.respawnY = elem.y;
                  if (sharedRoom) {
                    if (reachedCheckpoints.size === 0) {
                      onFirstCheckpointRef.current?.();
                    }
                    reachedCheckpoints.add(elem.id);
                    respawnX = elem.x;
                    respawnY = elem.y;
                    mpSend({ k: 'cp', id: elem.id, x: elem.x, y: elem.y });
                  }
                  sounds.playCheckpoint();
                }
              } else if (elem.type === 'spike') {
                const pad = 4;
                if (
                  sim.x + pad < elem.x + elem.width - pad &&
                  sim.x + pW - pad > elem.x + pad &&
                  sim.y + pad < elem.y + elem.height - pad &&
                  sim.y + pH - pad > elem.y + pad
                ) {
                  killSim();
                }
              } else if (elem.type === 'lava') {
                if (
                  sim.x + 3 < elem.x + elem.width - 3 &&
                  sim.x + pW - 3 > elem.x + 3 &&
                  sim.y + pH > elem.y + 6 &&
                  sim.y < elem.y + elem.height
                ) {
                  killSim();
                }
              } else if (elem.type === 'sawblade') {
                const sawCx = elem.x + elem.width / 2;
                const sawCy = elem.y + elem.height / 2;
                const sawRadius = Math.min(elem.width, elem.height) * 0.44;
                if (Math.hypot(sim.x + pW / 2 - sawCx, sim.y + pH / 2 - sawCy) < sawRadius + Math.max(6, 10 * sim.scale)) {
                  killSim();
                }
              } else if (
                elem.type === 'laserbeam' &&
                !(logicWiringRt.wiredTargetIds.has(elem.id) && evaluateLogicTargetSignal(logicWiringRt, elem)) &&
                isLaserBeamActive(performance.now() * 0.001)
              ) {
                const beamX = elem.x + elem.width * 0.28;
                const beamW = Math.max(6, elem.width * 0.44);
                if (
                  sim.x < beamX + beamW &&
                  sim.x + pW > beamX &&
                  sim.y < elem.y + elem.height - 8 &&
                  sim.y + pH > elem.y + 8
                ) {
                  killSim();
                }
              } else if ((elem.type === 'flag' || elem.type === 'coinvault') && !sim.finished) {
                const actsAsVault = elem.type === 'coinvault' || activeGameMode === 'coin_hunt';
                const vaultOpen = !actsAsVault || coinCount === 0 || collectedCoins.size >= coinCount;
                if (
                  vaultOpen &&
                  sim.x < elem.x + elem.width &&
                  sim.x + pW > elem.x &&
                  sim.y < elem.y + elem.height &&
                  sim.y + pH > elem.y
                ) {
                  sim.finished = true;
                  sim.finishTime = elapsed;
                  sounds.playCheckpoint();
                  if (activeTvParty.gameMode === 'race' || activeTvParty.gameMode === 'coop') {
                    reportPartyPlayerFinish(
                      activeTvParty.id,
                      true,
                      elapsed,
                      p.name || 'Player',
                      p.id
                    );
                  }
                }
              }
            }

            // Phone controller chest rain coin pickup
            if (!sim.dead && sharedRoom) {
              for (const rc of chestRainCoins) {
                if (rc.collected || rc.ageSec < 0.22) continue;
                if (
                  sim.x < rc.x + rc.radius * 2 + 2 &&
                  sim.x + pW > rc.x - 2 &&
                  sim.y < rc.y + rc.radius * 2 + 2 &&
                  sim.y + pH > rc.y - 2
                ) {
                  rc.collected = true;
                  mpSend({ k: 'coin', id: rc.id, rain: 1 });
                  collectWalletCoin(rc.id);
                  coinsEarned += 1;
                  setCoinsCollected(coinsEarned);
                  sounds.playCoin();
                }
              }
            }

            // Phone controller enemy stomp / damage & projectile hits
            if (!sim.dead) {
              for (const en of runtimeEnemies) {
                if (en.isSquished) continue;
                if (
                  sim.x + 4 < en.x + en.width - 4 &&
                  sim.x + pW - 4 > en.x + 4 &&
                  sim.y < en.y + en.height &&
                  sim.y + pH > en.y
                ) {
                  const stompDepth = en.kind === 'boss' || en.kind === 'dragon' ? 22 : 16;
                  const canStomp =
                    en.kind !== 'spikeball' &&
                    (sim.gravityDir === 1
                      ? sim.vy > 0 && sim.y + pH <= en.y + stompDepth
                      : sim.vy < 0 && sim.y >= en.y + en.height - stompDepth);
                  const simCx = sim.x + pW / 2;
                  const enCx = en.x + en.width / 2;
                  const guardFrontBlocked =
                    en.kind === 'shieldguard' &&
                    (en.facing === 'right' ? simCx >= enCx - 2 : simCx <= enCx + 2);
                  if (canStomp && guardFrontBlocked) {
                    sim.vy = -8.8 * sim.gravityDir;
                    sim.vx = (en.facing === 'right' ? 4.8 : -4.8);
                    sim.isGrounded = false;
                    en.guardShieldFlashMs = 220;
                    en.guardTurnLockMs = 950;
                    sounds.playLand();
                  } else if (canStomp) {
                    sim.vy = (en.kind === 'boss' || en.kind === 'dragon' ? -11.5 : -10.5) * sim.gravityDir;
                    sim.y = sim.gravityDir === 1 ? en.y - pH - 2 : en.y + en.height + 2;
                    sim.isGrounded = false;
                    if (en.kind === 'boss' || en.kind === 'dragon') {
                      const dmg = en.kind === 'boss' ? 30 : 20;
                      en.hp = Math.max(0, en.hp - dmg);
                      en.hitFlashTimer = 14;
                      if (en.hp <= 0) {
                        en.isSquished = true;
                        en.squishTimer = 45;
                        en.vx = 0;
                        spawnDeathParticles(en.x + en.width / 2, en.y + en.height / 2, '#facc15');
                      } else {
                        sounds.playLand();
                      }
                    } else {
                      en.isSquished = true;
                      en.squishTimer = 45;
                      en.vx = 0;
                      sounds.playJump();
                      spawnDeathParticles(en.x + en.width / 2, en.y + en.height / 2, '#dc2626');
                    }
                  } else if (en.kind === 'shieldguard' && !guardFrontBlocked) {
                    en.isSquished = true;
                    en.squishTimer = 45;
                    en.vx = 0;
                    sounds.playJump();
                    spawnDeathParticles(en.x + en.width / 2, en.y + en.height / 2, '#64748b');
                  } else if (en.kind !== 'dragonegg') {
                    killSim();
                    break;
                  }
                }
              }
            }
            if (!sim.dead) {
              for (let bi = enemyProjectiles.length - 1; bi >= 0; bi--) {
                const bolt = enemyProjectiles[bi];
                if (
                  bolt.x + bolt.radius > sim.x + 3 &&
                  bolt.x - bolt.radius < sim.x + pW - 3 &&
                  bolt.y + bolt.radius > sim.y + 3 &&
                  bolt.y - bolt.radius < sim.y + pH - 3
                ) {
                  enemyProjectiles.splice(bi, 1);
                  killSim();
                  break;
                }
              }
            }

            if ((!liveMap.disableBottomDeathLine && sim.y > 1800) || sim.y < -2200) {
              killSim();
            }
          }

          sim.prevJump = Boolean(ctrlInput?.jump);
          sim.prevReset = resetNow;
          peerScaleRef.current[p.id] = sim.scale;

          const simPos: PlayerPosition = {
            scale: sim.scale,
            x: Math.round(sim.x),
            y: Math.round(sim.y),
            vx: Math.round(sim.vx * 10) / 10,
            vy: Math.round(sim.vy * 10) / 10,
            faceRight: sim.facing === 'right',
            isDead: sim.dead,
            isInvisible: sim.invisTimer > 0,
            finished: sim.finished,
            finishTime: sim.finishTime,
            updatedAt: Date.now(),
          };
          peerPositionsRef.current[p.id] = simPos;
          if (shouldBroadcastCtrl) {
            updatePlayerPosition(activeTvParty.id, true, simPos, p.id);
          }
        }
        for (const existingId of simulatedControllers.keys()) {
          if (!controllerIds.has(existingId)) {
            simulatedControllers.delete(existingId);
          }
        }
      } else if (simulatedControllers.size > 0) {
        simulatedControllers.clear();
      }

      // Update Treasure Chest Raining Collectible Coins
      for (let i = chestRainCoins.length - 1; i >= 0; i--) {
        const rc = chestRainCoins[i];
        if (rc.collected) {
          chestRainCoins.splice(i, 1);
          continue;
        }
        rc.ageSec += dt;
        rc.vy = Math.min(rc.vy + 0.34, 9.5);
        rc.x += rc.vx;
        for (const block of solidBlocks) {
          if (
            rc.x + rc.radius * 2 > block.x &&
            rc.x < block.x + block.width &&
            rc.y + rc.radius * 2 > block.y &&
            rc.y < block.y + block.height
          ) {
            rc.vx = -rc.vx * 0.55;
            rc.x += rc.vx;
          }
        }
        rc.y += rc.vy;
        for (const block of solidBlocks) {
          if (
            rc.x + rc.radius * 2 > block.x &&
            rc.x < block.x + block.width &&
            rc.y + rc.radius * 2 > block.y &&
            rc.y < block.y + block.height
          ) {
            if (rc.vy > 0) {
              rc.y = block.y - rc.radius * 2;
              rc.vy = Math.abs(rc.vy) > 1.8 ? -rc.vy * 0.44 : 0;
              rc.vx *= 0.82;
            } else if (rc.vy < 0) {
              rc.y = block.y + block.height;
              rc.vy = 0;
            }
          }
        }
        if (
          !player.dead &&
          rc.ageSec >= 0.22 &&
          player.x < rc.x + rc.radius * 2 + 2 &&
          player.x + player.width > rc.x - 2 &&
          player.y < rc.y + rc.radius * 2 + 2 &&
          player.y + player.height > rc.y - 2
        ) {
          rc.collected = true;
          if (localMpRef.current && partyRef.current?.gameMode !== 'race') {
            mpSend({ k: 'coin', id: rc.id, rain: 1 });
          }
          collectWalletCoin(rc.id);
          coinsEarned += 1;
          setCoinsCollected(coinsEarned);
          sounds.playCoin();
          for (let p = 0; p < 6; p++) {
            particles.push({
              x: rc.x + rc.radius,
              y: rc.y + rc.radius,
              vx: (Math.random() - 0.5) * 3.5,
              vy: -Math.random() * 3.2,
              color: '#facc15',
              size: 2.5 + Math.random() * 2,
              alpha: 1,
              life: 0,
              maxLife: 18,
            });
          }
        }
      }

      const onEnemyDefeated = (enemy: RuntimeEnemy) => {
        if (enemy.isSquished) return;
        enemy.isSquished = true;
        enemy.squishTimer = 45;
        enemy.vx = 0;
        sounds.playJump();
        const ex = enemy.x + enemy.width / 2;
        const ey = enemy.y + enemy.height / 2;
        const popColor =
          enemy.kind === 'hopper'
            ? '#34d399'
            : enemy.kind === 'flyer'
            ? '#c084fc'
            : enemy.kind === 'turret'
            ? '#f97316'
            : enemy.kind === 'shieldguard'
            ? '#64748b'
            : enemy.kind === 'spider'
            ? '#a855f7'
            : enemy.kind === 'boss'
            ? '#facc15'
            : enemy.kind === 'dragon' || enemy.kind === 'dragonegg'
            ? '#fb7185'
            : '#dc2626';
        spawnDeathParticles(ex, ey, popColor);
        if (enemy.hasKey) {
          heldKeysByColor.treasure = (heldKeysByColor.treasure || 0) + 1;
          syncKeyHud();
          sounds.playKey();
          for (let k = 0; k < 16; k++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1.6 + Math.random() * 4.2;
            particles.push({
              x: ex,
              y: enemy.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 1.5,
              color: k % 2 === 0 ? '#f59e0b' : '#fde047',
              size: 3.5 + Math.random() * 2.5,
              alpha: 1,
              life: 0,
              maxLife: 24,
              shape: 'spark',
            });
          }
        }
      };

      // ================= Room local multiplayer =================
      if (localMpRef.current) {
        const nowMp = performance.now();
        const roomPlayers = partyRef.current?.players || {};
        const isSharedCoopMode = partyRef.current?.gameMode !== 'race';

        // 1) Apply what other players did.
        const inbox = mpInboxRef.current;
        if (inbox.length > 0) {
          mpInboxRef.current = [];
          for (const { from, ev } of inbox) {
            switch (ev.k) {
              case 'coin': {
                if (!isSharedCoopMode) break;
                const id = String(ev.id);
                if (!collectedCoins.has(id)) {
                  collectedCoins.add(id);
                  collectWalletCoin(id);
                  coinsEarned += 1;
                  setCoinsCollected(coinsEarned);
                  sounds.playCoin();
                }
                if (ev.rain) {
                  for (const rc of chestRainCoins) {
                    if (rc.id === id) rc.collected = true;
                  }
                }
                break;
              }
              case 'starcoin': {
                if (!isSharedCoopMode) break;
                const id = String(ev.id);
                if (!collectedStarCoins.has(id)) {
                  collectedStarCoins.add(id);
                  setStarCoinsCollected(collectedStarCoins.size);
                  collectWalletCoin(id, 5);
                  sounds.playCoin();
                }
                break;
              }
              case 'cp': {
                if (!isSharedCoopMode || activeGameMode === 'hardcore') break;
                const id = String(ev.id);
                if (!reachedCheckpoints.has(id)) {
                  reachedCheckpoints.add(id);
                  if (Number.isFinite(Number(ev.x)) && Number.isFinite(Number(ev.y))) {
                    respawnX = Number(ev.x);
                    respawnY = Number(ev.y);
                  }
                  sounds.playCheckpoint();
                }
                break;
              }
              case 'pickup': {
                if (!isSharedCoopMode) break;
                const id = String(ev.id);
                if (ev.t === 'invis') collectedInvisTokens.add(id);
                else if (ev.t === 'shield') collectedShieldOrbs.add(id);
                break;
              }
              case 'plat': {
                if (!isSharedCoopMode) break;
                const id = String(ev.id);
                const el = elements.find((e) => e.id === id);
                if (ev.t === 'td') {
                  const td = trapdoorById.get(id);
                  if (td && td.state !== String(ev.st)) {
                    td.state = ev.st === 'open' ? 'open' : 'rattling';
                    td.timerMs = ev.st === 'open' ? (el?.trapRecloseMs ?? 2000) : (el?.trapDelayMs ?? 220);
                  }
                } else if (ev.t === 'dp') {
                  const dp = dynamicPlatformById.get(id);
                  if (dp && dp.collapseState === 'idle') {
                    dp.collapseState = 'shaking';
                    dp.stateTimerMs = el?.fallDelayMs ?? (el?.type === 'fallingplatform' ? 250 : 450);
                  }
                }
                break;
              }
              case 'slime': {
                const id = String(ev.id);
                const edgeRaw = ev.edge;
                const hitEdge: SlimeWaveImpact['edge'] =
                  edgeRaw === 'bottom' || edgeRaw === 'left' || edgeRaw === 'right' ? edgeRaw : 'top';
                slimeWobbleMap.set(id, {
                  hitX: Number(ev.hx || 0),
                  hitY: Number(ev.hy || 0),
                  edge: hitEdge,
                  strength: 1.0,
                });
                break;
              }
              case 'key': {
                const id = String(ev.id);
                if (collectedKeyIds.has(id)) break;
                collectedKeyIds.add(id);
                const el = elements.find((e) => e.id === id);
                if (el) {
                  if (isSharedCoopMode) {
                    const kCol = resolveKeyColor(el.keyColor);
                    heldKeysByColor[kCol] = (heldKeysByColor[kCol] || 0) + 1;
                    syncKeyHud();
                  }
                  sounds.playKey();
                  const kPal = KEY_COLOR_PALETTE[resolveKeyColor(el.keyColor)];
                  for (let i = 0; i < 10; i++) {
                    const ang = Math.random() * Math.PI * 2;
                    const spd = 1.4 + Math.random() * 3;
                    particles.push({
                      x: el.x + el.width / 2,
                      y: el.y + el.height / 2,
                      vx: Math.cos(ang) * spd,
                      vy: Math.sin(ang) * spd,
                      color: i % 2 === 0 ? kPal.primary : kPal.light,
                      size: 3 + Math.random() * 2,
                      alpha: 1,
                      life: 0,
                      maxLife: 20,
                      shape: 'spark',
                    });
                  }
                }
                break;
              }
              case 'door': {
                const id = String(ev.id);
                if (!unlockedDoorIds.has(id)) {
                  unlockedDoorIds.add(id);
                  doorUnlockAnim.set(id, 0.01);
                  if (isSharedCoopMode) {
                    const el = elements.find((e) => e.id === id);
                    if (el) {
                      const dCol = resolveKeyColor(el.keyColor);
                      if ((heldKeysByColor[dCol] || 0) > 0) heldKeysByColor[dCol] -= 1;
                      syncKeyHud();
                    }
                  }
                  sounds.playDoorUnlock();
                }
                break;
              }
              case 'chest': {
                const id = String(ev.id);
                if (!openedChestIds.has(id)) {
                  openedChestIds.add(id);
                  if (isSharedCoopMode) {
                    if ((heldKeysByColor.treasure || 0) > 0) heldKeysByColor.treasure -= 1;
                    syncKeyHud();
                    const el = elements.find((e) => e.id === id);
                    if (el) {
                      const burstCount = Math.max(1, Math.min(100, el.chestCoins ?? 15));
                      const cx = el.x + el.width / 2;
                      const cy = el.y + el.height * 0.3;
                      for (let i = 0; i < burstCount; i++) {
                        chestRainCoins.push({
                          id: `${el.id}_rain_${i}`,
                          x: cx - 7,
                          y: cy - 7,
                          vx: ((i % 7) - 3) * 1.45,
                          vy: -(6.4 + (i % 5) * 1.25),
                          radius: 8,
                          collected: false,
                          ageSec: 0,
                          phase: i * 0.6,
                        });
                      }
                    }
                  }
                  sounds.playDoorUnlock();
                }
                break;
              }
              case 'switch': {
                const c = String(ev.c);
                if (ev.on) toggledSwitchColors.add(c);
                else toggledSwitchColors.delete(c);
                break;
              }
              case 'scale': {
                if (SCALE_BLOCKS_AFFECT_EVERYONE && !player.dead) {
                  const to = Number(ev.to);
                  if (to === 0.5 || to === 1 || to === 2) applyPlayerScaleTo(to);
                }
                break;
              }
              case 'scale_p': {
                const sc = Number(ev.s);
                if (sc === 0.5 || sc === 1 || sc === 2) {
                  peerScaleRef.current[from] = sc;
                }
                break;
              }
              case 'crush': {
                if (ev.to === myId && !player.dead) {
                  showPluginToast('You got squashed!');
                  triggerDeath('spike');
                }
                break;
              }
              case 'dragon_hatch': {
                const en = runtimeEnemies.find((e) => e.id === String(ev.id));
                if (en && en.kind === 'dragonegg' && !en.isSquished) {
                  const brRaw = String(ev.breath || 'fire');
                  const breath: DragonBreathType =
                    brRaw === 'ice' || brRaw === 'rock' ? brRaw : 'fire';
                  const newW = Math.max(12, Math.round(44 * en.scaleFactor));
                  const newH = Math.max(12, Math.round(38 * en.scaleFactor));
                  en.y -= newH - en.height;
                  en.x -= (newW - en.width) / 2;
                  en.kind = 'dragon';
                  en.baseWidth = 44;
                  en.baseHeight = 38;
                  en.width = newW;
                  en.height = newH;
                  en.hp = 40;
                  en.maxHp = 40;
                  en.dragonBreath = breath;
                  en.vy = -4.2;
                  en.fireCooldownMs = 1100;
                  spawnDeathParticles(en.x + en.width / 2, en.y + en.height / 2, breath === 'ice' ? '#38bdf8' : breath === 'rock' ? '#a8a29e' : '#f97316');
                  sounds.playPipeCrack();
                }
                break;
              }
              case 'spawn_enemy': {
                if (from !== partyRef.current?.hostId) break;
                const newId = String(ev.id);
                if (runtimeEnemies.some((e) => e.id === newId) || runtimeEnemies.length >= 160) break;
                const kindRaw = String(ev.kind || 'chaser') as RuntimeEnemy['kind'];
                const validKinds: RuntimeEnemy['kind'][] = [
                  'chaser',
                  'hopper',
                  'flyer',
                  'turret',
                  'shieldguard',
                  'spider',
                  'spikeball',
                  'boss',
                  'dragonegg',
                  'dragon',
                ];
                const kind = validKinds.includes(kindRaw) ? kindRaw : 'chaser';
                const ew =
                  kind === 'boss' ? 64 : kind === 'dragon' ? 44 : kind === 'dragonegg' ? 38 : kind === 'flyer' || kind === 'shieldguard' ? 34 : kind === 'turret' ? 32 : 30;
                const eh =
                  kind === 'boss' ? 64 : kind === 'dragon' ? 38 : kind === 'dragonegg' ? 44 : kind === 'flyer' ? 26 : kind === 'turret' || kind === 'shieldguard' ? 34 : 30;
                const baseHp = getEnemyBaseHp(kind);
                const sx = Number(ev.x || 0);
                const sy = Number(ev.y || 0);
                const brRaw = String(ev.br || 'random');
                const br: DragonBreathType | undefined =
                  brRaw === 'ice' || brRaw === 'fire' || brRaw === 'rock' ? brRaw : undefined;
                runtimeEnemies.push({
                  id: newId,
                  kind,
                  initialKind: kind,
                  initialX: sx,
                  initialY: sy,
                  x: sx,
                  y: sy,
                  width: ew,
                  height: eh,
                  baseWidth: ew,
                  baseHeight: eh,
                  scaleFactor: 1,
                  scaleCooldownMs: 0,
                  vx: kind === 'spikeball' ? 2.8 : 0,
                  vy: 0,
                  facing: 'left',
                  chaseSpeed: kind === 'spikeball' ? 2.8 : kind === 'boss' ? 2.2 : kind === 'shieldguard' ? 1.9 : 2.4,
                  patrolRange: kind === 'boss' ? 200 : 140,
                  detectionRange: kind === 'boss' ? 460 : kind === 'dragonegg' || kind === 'dragon' ? 440 : kind === 'spider' ? 320 : 380,
                  fireIntervalMs: kind === 'boss' ? 2200 : kind === 'dragonegg' || kind === 'dragon' ? 2000 : 1800,
                  fireCooldownMs: 900,
                  hopCooldownMs: 450,
                  aimAngle: Math.PI,
                  spinAngle: 0,
                  patrolStartX: sx,
                  isAlert: false,
                  isSquished: false,
                  squishTimer: 0,
                  walkTimer: 0,
                  isGrounded: false,
                  hp: baseHp,
                  maxHp: baseHp,
                  hitFlashTimer: 0,
                  hasKey: false,
                  guardTurnLockMs: 0,
                  guardShieldFlashMs: 0,
                  spiderState: kind === 'spider' ? 'ceiling_hidden' : undefined,
                  spiderCeilingY: sy,
                  spiderLatchedTimerSec: 0,
                  spiderEscapePresses: 0,
                  spiderAnchorResolved: false,
                  sourceSpawnerId: ev.sid ? String(ev.sid) : undefined,
                  dragonHatchSec: kind === 'dragonegg' ? 4 : undefined,
                  dragonTimerSec: 0,
                  dragonPreferredBreath: 'random',
                  dragonBreath: br,
                });
                break;
              }
              case 'proj': {
                if (from !== partyRef.current?.hostId || isHostRef.current) break;
                const kRaw = String(ev.bk || 'plasma');
                const bk: EnemyProjectile['kind'] =
                  kRaw === 'fire' || kRaw === 'ice' || kRaw === 'rock' ? kRaw : 'plasma';
                enemyProjectiles.push({
                  x: Number(ev.x || 0),
                  y: Number(ev.y || 0),
                  vx: Number(ev.vx || 0),
                  vy: Number(ev.vy || 0),
                  radius: Math.max(4, Number(ev.r || 5)),
                  life: Math.max(30, Number(ev.l || 165)),
                  sourceEnemyId: ev.sid ? String(ev.sid) : undefined,
                  kind: bk,
                  bouncesLeft: typeof ev.b === 'number' ? ev.b : undefined,
                });
                break;
              }
              case 'enemy_hit': {
                if (!isHostRef.current) break;
                const en = runtimeEnemies.find((e) => e.id === String(ev.id));
                if (!en || en.isSquished) break;
                const dmg = Math.max(1, Number(ev.dmg || 20));
                en.hp = Math.max(0, en.hp - dmg);
                en.hitFlashTimer = 14;
                if (en.hp <= 0) {
                  onEnemyDefeated(en);
                } else {
                  sounds.playLand();
                }
                mpSend({ k: 'enemy', id: en.id, hp: en.hp, sq: en.isSquished ? 1 : 0 });
                mpEnemySig.set(en.id, `${en.hp}|${en.isSquished ? 1 : 0}`);
                break;
              }
              case 'enemy': {
                const en = runtimeEnemies.find((e) => e.id === String(ev.id));
                if (!en) break;
                const hp = Number(ev.hp);
                if (Number.isFinite(hp) && hp < en.hp) {
                  en.hp = hp;
                  en.hitFlashTimer = 10;
                }
                if (ev.sq && !en.isSquished) {
                  const hadKey = en.hasKey;
                  en.isSquished = true;
                  en.squishTimer = 45;
                  en.vx = 0;
                  spawnDeathParticles(en.x + en.width / 2, en.y + en.height / 2, '#dc2626');
                  if (hadKey && isSharedCoopMode) {
                    heldKeysByColor.treasure = (heldKeysByColor.treasure || 0) + 1;
                    syncKeyHud();
                    sounds.playKey();
                  }
                }
                mpEnemySig.set(en.id, `${en.hp}|${en.isSquished ? 1 : 0}`);
                break;
              }
              case 'enemies': {
                // Positions come from the host so every screen shows the same enemies in the same place.
                if (from !== partyRef.current?.hostId || !Array.isArray(ev.l)) break;
                for (const row of ev.l as Array<[string, number, number, number, number, number, number?, number?]>) {
                  const en = runtimeEnemies.find((e) => e.id === String(row[0]));
                  if (!en || en.isSquished) continue;
                  const sf = typeof row[6] === 'number' && row[6] > 0 ? row[6] : en.scaleFactor;
                  if (Math.abs(sf - en.scaleFactor) > 0.05) {
                    en.scaleFactor = sf;
                    en.width = Math.max(12, Math.round(en.baseWidth * sf));
                    en.height = Math.max(12, Math.round(en.baseHeight * sf));
                  }
                  const far = Math.abs(en.x - row[1]) > 240 || Math.abs(en.y - row[2]) > 240;
                  en.x = far ? row[1] : en.x + (row[1] - en.x) * 0.5;
                  en.y = far ? row[2] : en.y + (row[2] - en.y) * 0.5;
                  en.vx = row[3];
                  en.vy = row[4];
                  en.facing = row[5] ? 'right' : 'left';
                  if (typeof row[7] === 'number') en.isAlert = Boolean(row[7]);
                }
                break;
              }
              case 'crates': {
                if (from !== partyRef.current?.hostId || !Array.isArray(ev.l)) break;
                for (const row of ev.l as Array<[string, number, number, number]>) {
                  const cr = runtimeCrates.find((c) => c.id === String(row[0]));
                  if (!cr) continue;
                  const broken = Boolean(row[3]);
                  if (broken && !cr.broken) {
                    cr.broken = true;
                  } else if (!broken && cr.broken) {
                    cr.broken = false;
                    cr.fadeInTimer = 0.25;
                  }
                  if (!broken) {
                    const far = Math.abs(cr.x - row[1]) > 200 || Math.abs(cr.y - row[2]) > 200;
                    cr.x = far ? row[1] : cr.x + (row[1] - cr.x) * 0.55;
                    cr.y = far ? row[2] : cr.y + (row[2] - cr.y) * 0.55;
                  }
                }
                break;
              }
              default:
                break;
            }
          }
        }

        // 2) Tell others about enemies I hurt or defeated.
        if (nowMp - lastEnemyDiffMs > 90) {
          lastEnemyDiffMs = nowMp;
          for (const en of runtimeEnemies) {
            const sig = `${en.hp}|${en.isSquished ? 1 : 0}`;
            const prev = mpEnemySig.get(en.id);
            if (prev === undefined) {
              mpEnemySig.set(en.id, sig);
            } else if (prev !== sig) {
              mpEnemySig.set(en.id, sig);
              mpSend({ k: 'enemy', id: en.id, hp: en.hp, sq: en.isSquished ? 1 : 0 });
            }
          }
        }

        // 3) The host owns enemy movement & crate snapshots; everyone else follows its snapshots.
        if (isHostRef.current && nowMp - lastEnemySnapMs > 100) {
          lastEnemySnapMs = nowMp;
          const rows: Array<[string, number, number, number, number, number, number, number]> = [];
          for (const en of runtimeEnemies) {
            if (en.isSquished || en.kind === 'turret') continue;
            rows.push([
              en.id,
              Math.round(en.x),
              Math.round(en.y),
              Math.round(en.vx * 10) / 10,
              Math.round(en.vy * 10) / 10,
              en.facing === 'right' ? 1 : 0,
              Math.round(en.scaleFactor * 100) / 100,
              en.isAlert ? 1 : 0,
            ]);
            if (rows.length >= 70) break;
          }
          if (rows.length > 0) mpSend({ k: 'enemies', l: rows });
        }
        if (isHostRef.current && isSharedCoopMode && runtimeCrates.length > 0 && nowMp - lastCrateSnapMs > 120) {
          lastCrateSnapMs = nowMp;
          const crateRows: Array<[string, number, number, number]> = [];
          for (const cr of runtimeCrates) {
            crateRows.push([cr.id, Math.round(cr.x), Math.round(cr.y), cr.broken ? 1 : 0]);
            if (crateRows.length >= 40) break;
          }
          if (crateRows.length > 0) mpSend({ k: 'crates', l: crateRows });
        }

        // 4) Players are solid: stand on heads, bump apart, and big players can crush small ones.
        //    (The rules live in services/playerContact.ts so they can be tested on their own.)
        if (!player.dead && !hasArrivedAtFlag) {
          for (const pid of Object.keys(roomPlayers)) {
            if (pid === myId) continue;
            const rp = peerRenderMapRef.current[pid];
            if (!rp || rp.isDead || rp.finished || rp.isInvisible) continue;
            const contact = resolvePeerContact(
              player,
              playerScale,
              { x: rp.x, y: rp.y, scale: peerScaleRef.current[pid] ?? 1 },
              gravityDir,
              pid < myId ? 1 : -1
            );
            if (contact.kind === 'stand') {
              player.y = contact.y;
              if (player.vy * gravityDir > 0) {
                if (contact.crush && nowMp - lastCrushAt > 900) {
                  lastCrushAt = nowMp;
                  mpSend({ k: 'crush', to: pid });
                  showPluginToast(`You squashed ${roomPlayers[pid]?.name || 'a player'}!`);
                  player.vy = -7 * gravityDir;
                  player.isGrounded = false;
                } else {
                  player.vy = 0;
                  player.isGrounded = true;
                }
                if (!wasGroundedMp) {
                  player.squashX = 1.2;
                  player.squashY = 0.85;
                }
              }
            } else if (contact.kind === 'bonk') {
              player.vy = contact.vy;
            } else if (contact.kind === 'side') {
              player.x += contact.dx;
              if (nowMp - lastBumpAt > 120) {
                lastBumpAt = nowMp;
                player.vx += contact.knock;
              }
            }
          }
        }
      }

      const enemyTimeFactor = slowmoTimer > 0 ? 0.38 : 1;
      const dtMs = dt * 1000 * enemyTimeFactor;
      const playerCenterX = player.x + player.width / 2;
      const playerCenterY = player.y + player.height / 2;

      // In a room (or AI Lab 1v1 Race), enemies go after whichever live player/AI Cubio is closest.
      const getEnemyTarget = (ecx: number, ecy: number): { x: number; y: number; visible: boolean } => {
        let best = {
          x: playerCenterX,
          y: playerCenterY,
          visible: !player.dead && invisTimer <= 0 && !activeMorphKind,
        };
        let bestD = best.visible ? Math.hypot(playerCenterX - ecx, playerCenterY - ecy) : Infinity;

        const labTargets = aiLabConfigRef.current?.getAgentTargetsRef?.current?.();
        if (labTargets && labTargets.length > 0) {
          for (let ti = 0; ti < labTargets.length; ti++) {
            const lt = labTargets[ti];
            const tx = lt.x + (lt.width ?? 30) / 2;
            const ty = lt.y + (lt.height ?? 30) / 2;
            const d = Math.hypot(tx - ecx, ty - ecy);
            if (d < bestD) {
              bestD = d;
              best = { x: tx, y: ty, visible: true };
            }
          }
        }

        if (!localMpRef.current) return best;
        for (const pid of Object.keys(partyRef.current?.players || {})) {
          if (pid === myId) continue;
          const rp = peerRenderMapRef.current[pid];
          if (!rp || rp.isDead || rp.finished || rp.isInvisible) continue;
          const sc = peerScaleRef.current[pid] ?? 1;
          const tx = rp.x + (30 * sc) / 2;
          const ty = rp.y + (30 * sc) / 2;
          const d = Math.hypot(tx - ecx, ty - ecy);
          if (d < bestD) {
            bestD = d;
            best = { x: tx, y: ty, visible: true };
          }
        }
        return best;
      };

      const isEnemyAuthoritative = !localMpRef.current || isHostRef.current;

      const resolveEnemyHorizontal = (enemy: RuntimeEnemy, dxStep: number): -1 | 0 | 1 => {
        enemy.x += dxStep;
        if (dxStep === 0) return 0;
        for (const block of solidBlocks) {
          if (
            enemy.x < block.x + block.width &&
            enemy.x + enemy.width > block.x &&
            enemy.y + 4 < block.y + block.height &&
            enemy.y + enemy.height - 4 > block.y
          ) {
            if (dxStep > 0) {
              enemy.x = block.x - enemy.width;
              return 1;
            }
            enemy.x = block.x + block.width;
            return -1;
          }
        }
        return 0;
      };

      const resolveEnemyVertical = (enemy: RuntimeEnemy, dyStep: number, checkCeiling: boolean) => {
        const prevBottom = enemy.y + enemy.height;
        const prevTop = enemy.y;
        enemy.y += dyStep;
        enemy.isGrounded = false;
        let landedOn: LevelElement | null = null;
        for (const block of solidBlocks) {
          if (
            enemy.x + 1 < block.x + block.width &&
            enemy.x + enemy.width - 1 > block.x &&
            enemy.y < block.y + block.height &&
            enemy.y + enemy.height > block.y
          ) {
            if (enemy.vy >= 0 && prevBottom <= block.y + Math.max(12, Math.abs(dyStep) + 6)) {
              enemy.y = block.y - enemy.height;
              enemy.vy = 0;
              enemy.isGrounded = true;
              landedOn = block;
            } else if (checkCeiling && enemy.vy < 0 && prevTop >= block.y + block.height - Math.max(12, Math.abs(dyStep) + 6)) {
              enemy.y = block.y + block.height;
              enemy.vy = 0;
            }
          }
        }
        if (enemy.vy >= 0) {
          for (const plat of enemyOneWayPlatforms) {
            const dp = dynamicPlatformById.get(plat.id);
            const platDy = dp ? dp.elem.y - dp.prevY : 0;
            const landTol = Math.max(12, Math.abs(dyStep) + Math.abs(platDy) + 8);
            if (
              enemy.x + 2 < plat.x + plat.width &&
              enemy.x + enemy.width - 2 > plat.x &&
              enemy.y + enemy.height >= plat.y &&
              enemy.y + enemy.height <= plat.y + plat.height + landTol &&
              prevBottom <= plat.y + landTol
            ) {
              enemy.y = plat.y - enemy.height;
              enemy.vy = 0;
              enemy.isGrounded = true;
              landedOn = plat;
            }
          }
        }
        if (landedOn) {
          if (landedOn.type === 'conveyor') {
            const beltDir = landedOn.boostDir === 'left' ? -1 : 1;
            const beltStep = beltDir * 2.1 * enemyTimeFactor;
            resolveEnemyHorizontal(enemy, beltStep);
          }
          const dp = dynamicPlatformById.get(landedOn.id);
          if (dp) {
            const platDx = dp.elem.x - dp.prevX;
            const platDy = dp.elem.y - dp.prevY;
            if (platDx !== 0) {
              enemy.x += platDx;
              enemy.patrolStartX += platDx;
            }
            if (platDy !== 0 && enemy.isGrounded) {
              enemy.y = dp.elem.y - enemy.height;
            }
          }
        }
      };

      for (const enemy of runtimeEnemies) {
        const enemyTarget = getEnemyTarget(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
        if (enemy.hitFlashTimer > 0) enemy.hitFlashTimer -= 1;
        if (enemy.guardTurnLockMs && enemy.guardTurnLockMs > 0) {
          enemy.guardTurnLockMs = Math.max(0, enemy.guardTurnLockMs - dtMs);
        }
        if (enemy.guardShieldFlashMs && enemy.guardShieldFlashMs > 0) {
          enemy.guardShieldFlashMs = Math.max(0, enemy.guardShieldFlashMs - dtMs);
        }
        if (enemy.scaleCooldownMs > 0) enemy.scaleCooldownMs = Math.max(0, enemy.scaleCooldownMs - dtMs);
        if (enemy.isSquished) {
          enemy.squishTimer -= 1;
          continue;
        }

        if (!isEnemyAuthoritative) {
          enemy.walkTimer += Math.abs(enemy.vx) * 0.12 + dt * 2;
          enemy.spinAngle += enemy.vx * 0.14;
          if (enemy.kind === 'dragonegg') {
            enemy.dragonTimerSec = Math.min(enemy.dragonHatchSec ?? 4, (enemy.dragonTimerSec ?? 0) + dt);
          }
        }

        if (isEnemyAuthoritative && enemy.scaleCooldownMs <= 0) {
          for (const sb of elements) {
            if (sb.type !== 'scaleblock' || hiddenElementIds.has(sb.id)) continue;
            if (
              enemy.x < sb.x + sb.width &&
              enemy.x + enemy.width > sb.x &&
              enemy.y < sb.y + sb.height &&
              enemy.y + enemy.height > sb.y
            ) {
              const sMode = sb.scaleMode || 'grow';
              const targetScale = sMode === 'shrink' ? 0.5 : sMode === 'reset' ? 1 : 2;
              if (targetScale !== enemy.scaleFactor) {
                const newW = Math.max(12, Math.round(enemy.baseWidth * targetScale));
                const newH = Math.max(12, Math.round(enemy.baseHeight * targetScale));
                enemy.y -= newH - enemy.height;
                enemy.x -= (newW - enemy.width) / 2;
                enemy.width = newW;
                enemy.height = newH;
                enemy.scaleFactor = targetScale;
                enemy.scaleCooldownMs = 500;
              }
              break;
            }
          }
        }

        const enemyCenterX = enemy.x + enemy.width / 2;
        const enemyCenterY = enemy.y + enemy.height / 2;
        const dx = enemyTarget.x - enemyCenterX;
        const dy = enemyTarget.y - enemyCenterY;
        const dist = Math.hypot(dx, dy);

        if (isEnemyAuthoritative) {
          if (enemy.kind === 'chaser') {
            enemy.vy = Math.min(enemy.vy + 0.5 * enemyTimeFactor, 9.8);
            const seesPlayer = enemyTarget.visible && dist <= enemy.detectionRange && Math.abs(dy) <= 220;

            if (seesPlayer) {
              enemy.isAlert = true;
              enemy.facing = dx > 0 ? 'right' : 'left';
              const targetVx = (dx > 0 ? 1 : -1) * enemy.chaseSpeed;
              enemy.vx += (targetVx - enemy.vx) * 0.14;
            } else {
              enemy.isAlert = false;
              const minX = enemy.patrolStartX - enemy.patrolRange / 2;
              const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
              if (enemy.x <= minX) enemy.facing = 'right';
              else if (enemy.x >= maxX) enemy.facing = 'left';
              const patrolSpeed = Math.min(1.2, enemy.chaseSpeed * 0.45);
              enemy.vx = enemy.facing === 'right' ? patrolSpeed : -patrolSpeed;
            }

            const stepX = enemy.vx * enemyTimeFactor;
            enemy.walkTimer += Math.abs(stepX) * 0.15;
            const hitSide = resolveEnemyHorizontal(enemy, stepX);
            if (hitSide !== 0) {
              if (enemy.isAlert && enemy.isGrounded && enemyTarget.y < enemy.y) {
                enemy.vy = -7.5;
                enemy.isGrounded = false;
              } else {
                enemy.facing = hitSide > 0 ? 'left' : 'right';
              }
              enemy.vx = 0;
            }

            resolveEnemyVertical(enemy, enemy.vy * enemyTimeFactor, true);
          } else if (enemy.kind === 'shieldguard') {
            enemy.vy = Math.min(enemy.vy + 0.52 * enemyTimeFactor, 10);
            const seesPlayer = enemyTarget.visible && dist <= enemy.detectionRange && Math.abs(dy) <= 200;
            enemy.isAlert = seesPlayer;
            const turnLocked = (enemy.guardTurnLockMs ?? 0) > 0;

            if (seesPlayer) {
              if (!turnLocked && Math.abs(dx) > 10) {
                enemy.facing = dx > 0 ? 'right' : 'left';
              }
              const advanceSpeed = turnLocked ? 0.3 : Math.min(2.6, enemy.chaseSpeed * 0.95);
              const targetVx = (enemy.facing === 'right' ? 1 : -1) * advanceSpeed;
              enemy.vx += (targetVx - enemy.vx) * 0.14;
            } else {
              const minX = enemy.patrolStartX - enemy.patrolRange / 2;
              const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
              if (!turnLocked) {
                if (enemy.x <= minX) enemy.facing = 'right';
                else if (enemy.x >= maxX) enemy.facing = 'left';
              }
              const patrolSpeed = Math.min(1.15, enemy.chaseSpeed * 0.52);
              enemy.vx = enemy.facing === 'right' ? patrolSpeed : -patrolSpeed;
            }

            const stepX = enemy.vx * enemyTimeFactor;
            enemy.walkTimer += Math.abs(stepX) * 0.14;
            const hitSide = resolveEnemyHorizontal(enemy, stepX);
            if (hitSide !== 0) {
              if (!turnLocked) enemy.facing = hitSide > 0 ? 'left' : 'right';
              enemy.vx = 0;
            }

            resolveEnemyVertical(enemy, enemy.vy * enemyTimeFactor, true);
          } else if (enemy.kind === 'spider') {
            if (!enemy.spiderAnchorResolved) {
              let bestCeilingBottom: number | null = null;
              const maxCeilBottom = enemy.y + enemy.height * 0.5 + 4;
              for (const block of solidBlocks) {
                if (
                  block.x < enemy.x + enemy.width - 2 &&
                  block.x + block.width > enemy.x + 2 &&
                  block.y + block.height <= maxCeilBottom
                ) {
                  const bBottom = block.y + block.height;
                  if (bestCeilingBottom === null || bBottom > bestCeilingBottom) {
                    bestCeilingBottom = bBottom;
                  }
                }
              }
              for (const plat of enemyOneWayPlatforms) {
                if (
                  plat.x < enemy.x + enemy.width - 2 &&
                  plat.x + plat.width > enemy.x + 2 &&
                  plat.y + plat.height <= maxCeilBottom
                ) {
                  const pBottom = plat.y + plat.height;
                  if (bestCeilingBottom === null || pBottom > bestCeilingBottom) {
                    bestCeilingBottom = pBottom;
                  }
                }
              }
              if (bestCeilingBottom !== null) {
                enemy.spiderCeilingY = bestCeilingBottom;
                enemy.y = bestCeilingBottom;
              } else {
                enemy.spiderCeilingY = enemy.initialY;
              }
              enemy.spiderAnchorResolved = true;
              enemy.spiderState = 'ceiling_hidden';
            }

            const ceilY = enemy.spiderCeilingY ?? enemy.initialY;
            const sState: SpiderRuntimeState = enemy.spiderState || 'ceiling_hidden';

            if (sState === 'ceiling_hidden') {
              enemy.y = ceilY;
              enemy.vx = 0;
              enemy.vy = 0;
              enemy.isAlert = false;
              const spiderCx = enemy.x + enemy.width / 2;
              const horizUnder = Math.abs(enemyTarget.x - spiderCx) <= Math.max(46, enemy.width * 1.45);
              const vertRange = Math.max(120, enemy.detectionRange || 320);
              const vertBelow = enemyTarget.y >= ceilY && enemyTarget.y - ceilY <= vertRange;
              if (enemyTarget.visible && horizUnder && vertBelow) {
                let ceilingBlocked = false;
                for (const block of solidBlocks) {
                  if (
                    block.x < spiderCx + 6 &&
                    block.x + block.width > spiderCx - 6 &&
                    block.y > ceilY + enemy.height * 0.5 &&
                    block.y < enemyTarget.y
                  ) {
                    ceilingBlocked = true;
                    break;
                  }
                }
                if (!ceilingBlocked) {
                  for (const plat of enemyOneWayPlatforms) {
                    if (
                      plat.x < spiderCx + 6 &&
                      plat.x + plat.width > spiderCx - 6 &&
                      plat.y > ceilY + enemy.height * 0.5 &&
                      plat.y < enemyTarget.y
                    ) {
                      ceilingBlocked = true;
                      break;
                    }
                  }
                }
                if (!ceilingBlocked) {
                  enemy.spiderState = 'dropping';
                  enemy.vy = 7.8;
                  enemy.isAlert = true;
                }
              }
            } else if (sState === 'dropping') {
              enemy.isAlert = true;
              enemy.vy = Math.min(enemy.vy + 0.65 * enemyTimeFactor, 12.8);
              enemy.y += enemy.vy * enemyTimeFactor;
              let hitFloor = false;
              for (const block of solidBlocks) {
                if (block.y + block.height <= ceilY + 2) continue;
                if (
                  enemy.x + 2 < block.x + block.width &&
                  enemy.x + enemy.width - 2 > block.x &&
                  enemy.y < block.y + block.height &&
                  enemy.y + enemy.height > block.y
                ) {
                  hitFloor = true;
                  break;
                }
              }
              if (!hitFloor) {
                for (const plat of enemyOneWayPlatforms) {
                  if (plat.y + plat.height <= ceilY + 2) continue;
                  if (
                    enemy.x + 2 < plat.x + plat.width &&
                    enemy.x + enemy.width - 2 > plat.x &&
                    enemy.y < plat.y + plat.height &&
                    enemy.y + enemy.height > plat.y
                  ) {
                    hitFloor = true;
                    break;
                  }
                }
              }
              if (hitFloor || enemy.y - ceilY > Math.max(160, enemy.detectionRange || 320) + 70) {
                enemy.spiderState = 'reeling';
                enemy.vy = -4.0;
              }
            } else if (sState === 'latched') {
              enemy.isAlert = true;
              enemy.vx = 0;
              enemy.vy = 0;
              if (player.dead) {
                enemy.spiderState = 'reeling';
                enemy.spiderLatchedTimerSec = 0;
                enemy.spiderEscapePresses = 0;
              } else {
                enemy.x = player.x + player.width / 2 - enemy.width / 2;
                enemy.y =
                  gravityDir === 1
                    ? player.y - enemy.height * 0.62
                    : player.y + player.height - enemy.height * 0.38;
                enemy.spiderLatchedTimerSec = Math.max(0, (enemy.spiderLatchedTimerSec ?? 2.0) - dt);
                if (enemy.spiderLatchedTimerSec <= 0) {
                  enemy.spiderState = 'reeling';
                  enemy.spiderLatchedTimerSec = 0;
                  enemy.spiderEscapePresses = 0;
                  triggerDeath(
                    'spike',
                    enemy.sourceSpawnerId ? `spawner:${enemy.sourceSpawnerId}` : `enemy:${enemy.id}`
                  );
                }
              }
            } else if (sState === 'reeling') {
              enemy.isAlert = false;
              enemy.vy = -4.2;
              enemy.y += enemy.vy * enemyTimeFactor;
              if (enemy.y <= ceilY) {
                enemy.y = ceilY;
                enemy.vy = 0;
                enemy.spiderState = 'ceiling_hidden';
              }
            }
          } else if (enemy.kind === 'hopper') {
            enemy.vy = Math.min(enemy.vy + 0.48 * enemyTimeFactor, 10.5);
            enemy.walkTimer += dt * enemyTimeFactor * 4;
            const seesPlayer = enemyTarget.visible && dist <= enemy.detectionRange && Math.abs(dy) <= 260;
            enemy.isAlert = seesPlayer;

            if (enemy.isGrounded) {
              enemy.vx *= Math.pow(0.72, enemyTimeFactor);
              enemy.hopCooldownMs -= dtMs;
              if (enemy.hopCooldownMs <= 0) {
                enemy.hopCooldownMs = seesPlayer ? 360 : 620;
                if (seesPlayer) {
                  enemy.facing = dx >= 0 ? 'right' : 'left';
                } else {
                  const minX = enemy.patrolStartX - enemy.patrolRange / 2;
                  const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
                  if (enemy.x <= minX) enemy.facing = 'right';
                  else if (enemy.x >= maxX) enemy.facing = 'left';
                }
                enemy.vy = -9.4;
                enemy.vx = (enemy.facing === 'right' ? 1 : -1) * Math.min(4.2, enemy.chaseSpeed * 1.15);
                enemy.isGrounded = false;
              }
            }

            const hitSide = resolveEnemyHorizontal(enemy, enemy.vx * enemyTimeFactor);
            if (hitSide !== 0) {
              enemy.facing = hitSide > 0 ? 'left' : 'right';
              enemy.vx = -enemy.vx * 0.5;
            }

            resolveEnemyVertical(enemy, enemy.vy * enemyTimeFactor, true);
          } else if (enemy.kind === 'flyer') {
            enemy.walkTimer += dt * enemyTimeFactor;
            const seesPlayer = enemyTarget.visible && dist <= enemy.detectionRange;
            enemy.isAlert = seesPlayer;
            if (seesPlayer && dist > 1) {
              enemy.facing = dx >= 0 ? 'right' : 'left';
              const speed = Math.min(3.4, enemy.chaseSpeed * 0.85);
              const targetVx = (dx / dist) * speed;
              const targetVy = (dy / dist) * speed;
              enemy.vx += (targetVx - enemy.vx) * 0.1;
              enemy.vy += (targetVy - enemy.vy) * 0.1;
            } else {
              const minX = enemy.patrolStartX - enemy.patrolRange / 2;
              const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
              if (enemy.x <= minX) enemy.facing = 'right';
              else if (enemy.x >= maxX) enemy.facing = 'left';
              const patrolSpeed = Math.min(1.5, enemy.chaseSpeed * 0.55);
              enemy.vx = enemy.facing === 'right' ? patrolSpeed : -patrolSpeed;
              const hoverTargetY = enemy.initialY + Math.sin(enemy.walkTimer * 3) * 14;
              enemy.vy = (hoverTargetY - enemy.y) * 0.12;
            }
            enemy.x += enemy.vx * enemyTimeFactor;
            enemy.y += enemy.vy * enemyTimeFactor;
          } else if (enemy.kind === 'turret') {
            const turretMuzzleOriginY = enemy.y + enemy.height * 0.44;
            const seesPlayer = enemyTarget.visible && dist <= enemy.detectionRange;
            enemy.isAlert = seesPlayer;
            if (seesPlayer) {
              enemy.aimAngle = Math.atan2(enemyTarget.y - turretMuzzleOriginY, enemyTarget.x - enemyCenterX);
              enemy.fireCooldownMs -= dtMs;
              if (enemy.fireCooldownMs <= 0) {
                enemy.fireCooldownMs = Math.max(250, Number(enemy.fireIntervalMs) || 1800);
                const boltSpeed = 5.2;
                const px = enemyCenterX + Math.cos(enemy.aimAngle) * (enemy.width * 0.55);
                const py = turretMuzzleOriginY + Math.sin(enemy.aimAngle) * (enemy.width * 0.55);
                const pvx = Math.cos(enemy.aimAngle) * boltSpeed;
                const pvy = Math.sin(enemy.aimAngle) * boltSpeed;
                enemyProjectiles.push({
                  x: px,
                  y: py,
                  vx: pvx,
                  vy: pvy,
                  radius: 5,
                  life: 165,
                  sourceEnemyId: enemy.id,
                  kind: 'plasma',
                });
                if (localMpRef.current && isHostRef.current) {
                  mpSend({ k: 'proj', x: Math.round(px), y: Math.round(py), vx: Math.round(pvx * 100) / 100, vy: Math.round(pvy * 100) / 100, r: 5, l: 165, sid: enemy.id, bk: 'plasma' });
                }
              }
            } else {
              enemy.fireCooldownMs = Math.min(enemy.fireCooldownMs, 500);
            }
          } else if (enemy.kind === 'spikeball') {
            enemy.vy = Math.min(enemy.vy + 0.52 * enemyTimeFactor, 10);
            const minX = enemy.patrolStartX - enemy.patrolRange / 2;
            const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
            if (enemy.x <= minX) enemy.facing = 'right';
            else if (enemy.x >= maxX) enemy.facing = 'left';
            enemy.vx = (enemy.facing === 'right' ? 1 : -1) * enemy.chaseSpeed;
            const stepX = enemy.vx * enemyTimeFactor;
            enemy.spinAngle += stepX * 0.14;
            const hitSide = resolveEnemyHorizontal(enemy, stepX);
            if (hitSide !== 0) {
              enemy.facing = hitSide > 0 ? 'left' : 'right';
            }

            resolveEnemyVertical(enemy, enemy.vy * enemyTimeFactor, true);
          } else if (enemy.kind === 'boss') {
            const bVar = enemy.bossVariant;
            const isFloatingWraith = bVar === 'nimbus_wraith';
            const overlordEnraged = bVar === 'cartridge_overlord' && enemy.hp <= enemy.maxHp * 0.5;
            const wasGrounded = enemy.isGrounded;
            if (!isFloatingWraith) {
              enemy.vy = Math.min(enemy.vy + 0.48 * enemyTimeFactor, 10.5);
            }
            enemy.walkTimer += dt * enemyTimeFactor * 3;
            const seesPlayer = enemyTarget.visible && dist <= enemy.detectionRange && Math.abs(dy) <= 360;
            enemy.isAlert = seesPlayer;
            const spawnBossBolt = (
              px: number,
              py: number,
              pvx: number,
              pvy: number,
              r = 6,
              life = 185,
              bk: EnemyProjectile['kind'] = 'plasma',
              bounces = 0
            ) => {
              const projCap = lowRamRef.current ? 85 : 180;
              if (enemyProjectiles.length >= projCap) return;
              enemyProjectiles.push({
                x: px,
                y: py,
                vx: pvx,
                vy: pvy,
                radius: r,
                life,
                sourceEnemyId: enemy.id,
                kind: bk,
                bouncesLeft: bounces > 0 ? bounces : undefined,
              });
              if (localMpRef.current && isHostRef.current && bk !== 'shockwave') {
                mpSend({
                  k: 'proj',
                  x: Math.round(px),
                  y: Math.round(py),
                  vx: Math.round(pvx * 100) / 100,
                  vy: Math.round(pvy * 100) / 100,
                  r,
                  l: life,
                  sid: enemy.id,
                  bk,
                  b: bounces || undefined,
                });
              }
            };

            // Initialize slam cooldown for ground bosses
            if (enemy.bossSlamCooldownMs === undefined) {
              enemy.bossSlamCooldownMs = 4600;
              enemy.bossSlamPhase = 'none';
              enemy.bossSlamTimerMs = 0;
            }
            const slamPhase = enemy.bossSlamPhase || 'none';
            const canDoSlam = !isFloatingWraith;

            if (seesPlayer && canDoSlam && slamPhase !== 'none') {
              // Active telegraphed Ground Slam sequence
              enemy.bossSlamTimerMs = (enemy.bossSlamTimerMs ?? 0) + dtMs;
              enemy.facing = dx >= 0 ? 'right' : 'left';
              if (slamPhase === 'windup') {
                enemy.vx *= 0.72;
                enemy.vy = Math.max(enemy.vy, 0);
                if (enemy.bossSlamTimerMs >= 580) {
                  enemy.bossSlamPhase = 'rising';
                  enemy.bossSlamTimerMs = 0;
                  enemy.vy = -12.6;
                  enemy.vx = (dx >= 0 ? 1 : -1) * Math.min(3.8, Math.max(1.2, Math.abs(dx) * 0.018));
                  enemy.isGrounded = false;
                }
              } else if (slamPhase === 'rising') {
                if (enemy.vy >= -1.2 || enemy.bossSlamTimerMs >= 520) {
                  enemy.bossSlamPhase = 'slamming';
                  enemy.bossSlamTimerMs = 0;
                  enemy.vx *= 0.35;
                  enemy.vy = 13.6;
                }
              } else if (slamPhase === 'slamming') {
                enemy.vx *= 0.85;
                enemy.vy = Math.max(enemy.vy, 13.6);
              }
            } else if (seesPlayer) {
              enemy.facing = dx >= 0 ? 'right' : 'left';
              if (isFloatingWraith) {
                // World 4-5 Nimbus Wraith: hovers & weaves through air above player
                const hoverX = dx >= 0 ? 1 : -1;
                const weaveTargetX = enemyTarget.x + Math.sin(enemy.walkTimer * 0.7) * 90;
                const weaveDx = weaveTargetX - enemyCenterX;
                const targetVx = Math.max(-3.6, Math.min(3.6, weaveDx * 0.04));
                enemy.vx += (targetVx - enemy.vx) * 0.08;
                const hoverTargetY = enemyTarget.y - 82 + Math.sin(enemy.walkTimer * 1.6) * 28;
                const targetVy = Math.max(-3.2, Math.min(3.2, (hoverTargetY - enemyCenterY) * 0.06));
                enemy.vy += (targetVy - enemy.vy) * 0.1;
                enemy.facing = hoverX >= 0 ? 'right' : 'left';
              } else {
                enemy.bossSlamCooldownMs -= dtMs;
                if (enemy.isGrounded && enemy.bossSlamCooldownMs <= 0) {
                  // Trigger telegraphed slam shockwave + reinforcement combo
                  enemy.bossSlamPhase = 'windup';
                  enemy.bossSlamTimerMs = 0;
                  enemy.bossSlamCooldownMs =
                    enemy.hp <= enemy.maxHp * 0.5 ? 5200 : 6800;
                  enemy.vx = 0;
                  sounds.playBossSlamCharge();
                } else {
                  const maxSpeed =
                    bVar === 'cave_golem'
                      ? Math.min(4.6, enemy.chaseSpeed * 1.4)
                      : overlordEnraged
                      ? Math.min(4.8, enemy.chaseSpeed * 1.45)
                      : Math.min(3.5, enemy.chaseSpeed);
                  const targetVx = (dx > 0 ? 1 : -1) * maxSpeed;
                  enemy.vx += (targetVx - enemy.vx) * (bVar === 'cave_golem' ? 0.09 : 0.12);
                  enemy.hopCooldownMs -= dtMs;
                  if (enemy.isGrounded && enemy.hopCooldownMs <= 0) {
                    if (bVar === 'slime_king') {
                      enemy.hopCooldownMs = 1150;
                      enemy.vy = -10.8;
                    } else if (bVar === 'cave_golem') {
                      enemy.hopCooldownMs = 1750;
                      enemy.vy = -7.2;
                    } else if (bVar === 'circuit_tank') {
                      enemy.hopCooldownMs = 2600;
                      enemy.vy = -5.6;
                    } else if (overlordEnraged) {
                      enemy.hopCooldownMs = 950;
                      enemy.vy = -10.4;
                    } else {
                      enemy.hopCooldownMs = 1550;
                      enemy.vy = -8.6;
                    }
                    enemy.isGrounded = false;
                  }
                }
              }

              enemy.fireCooldownMs -= dtMs;
              if (enemy.fireCooldownMs <= 0) {
                const baseInterval = Math.max(250, Number(enemy.fireIntervalMs) || 2200);
                enemy.fireCooldownMs = overlordEnraged ? Math.max(250, Math.round(baseInterval * 0.72)) : baseInterval;
                const aim = Math.atan2(enemyTarget.y - enemyCenterY, enemyTarget.x - enemyCenterX);
                if (bVar === 'slime_king') {
                  const boltSpeed = 4.5;
                  spawnBossBolt(
                    enemyCenterX + Math.cos(aim) * (enemy.width * 0.5),
                    enemyCenterY,
                    Math.cos(aim) * boltSpeed,
                    Math.sin(aim) * boltSpeed - 1.5,
                    6,
                    155,
                    'rock',
                    1
                  );
                } else if (bVar === 'cave_golem') {
                  const dirSign = dx >= 0 ? 1 : -1;
                  spawnBossBolt(
                    enemyCenterX + dirSign * (enemy.width * 0.45),
                    enemy.y + enemy.height * 0.35,
                    dirSign * 4.8,
                    -4.2,
                    8,
                    175,
                    'rock',
                    2
                  );
                } else if (bVar === 'circuit_tank') {
                  const dirSign = dx >= 0 ? 1 : -1;
                  const bx = enemyCenterX + dirSign * (enemy.width * 0.55);
                  spawnBossBolt(bx, enemyCenterY - 8, dirSign * 6.0, -0.35, 5, 165, 'plasma', 0);
                  spawnBossBolt(bx, enemyCenterY + 6, dirSign * 6.0, 0.35, 5, 165, 'plasma', 0);
                } else if (bVar === 'nimbus_wraith') {
                  const spread = [-0.26, 0, 0.26];
                  const speed = 4.6;
                  for (const angOff of spread) {
                    const a = aim + angOff;
                    spawnBossBolt(
                      enemyCenterX + Math.cos(a) * (enemy.width * 0.5),
                      enemyCenterY + Math.sin(a) * (enemy.height * 0.35),
                      Math.cos(a) * speed,
                      Math.sin(a) * speed,
                      6,
                      175,
                      'ice',
                      0
                    );
                  }
                } else if (bVar === 'cartridge_overlord') {
                  const fan = overlordEnraged ? [-0.36, -0.12, 0.12, 0.36] : [-0.14, 0.14];
                  const speed = overlordEnraged ? 5.4 : 4.8;
                  for (const angOff of fan) {
                    const a = aim + angOff;
                    spawnBossBolt(
                      enemyCenterX + Math.cos(a) * (enemy.width * 0.52),
                      enemyCenterY + Math.sin(a) * (enemy.height * 0.35),
                      Math.cos(a) * speed,
                      Math.sin(a) * speed,
                      6,
                      185,
                      'plasma',
                      0
                    );
                  }
                } else {
                  const boltSpeed = 4.8;
                  const px = enemyCenterX + Math.cos(aim) * (enemy.width * 0.55);
                  const py = enemyCenterY + Math.sin(aim) * (enemy.height * 0.35);
                  spawnBossBolt(px, py, Math.cos(aim) * boltSpeed, Math.sin(aim) * boltSpeed, 6, 185, 'plasma', 0);
                }
              }
            } else {
              const minX = enemy.patrolStartX - enemy.patrolRange / 2;
              const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
              if (enemy.x <= minX) enemy.facing = 'right';
              else if (enemy.x >= maxX) enemy.facing = 'left';
              enemy.vx = (enemy.facing === 'right' ? 1 : -1) * Math.min(1.4, enemy.chaseSpeed * 0.55);
              if (isFloatingWraith) {
                const hoverY = enemy.initialY - 12 + Math.sin(enemy.walkTimer * 1.5) * 14;
                enemy.vy = (hoverY - enemy.y) * 0.1;
              }
            }

            const hitSide = resolveEnemyHorizontal(enemy, enemy.vx * enemyTimeFactor);
            if (hitSide !== 0) {
              enemy.facing = hitSide > 0 ? 'left' : 'right';
              enemy.vx = 0;
            }

            if (!isFloatingWraith) {
              resolveEnemyVertical(enemy, enemy.vy * enemyTimeFactor, true);
              if (!wasGrounded && enemy.isGrounded && enemy.bossSlamPhase === 'slamming') {
                // Ground Slam impact: twin shockwaves + Shield Guard / Spider reinforcement!
                enemy.bossSlamPhase = 'none';
                enemy.bossSlamTimerMs = 0;
                const floorY = enemy.y + enemy.height - 10;
                sounds.playBossSlamImpact();
                screenShake = Math.max(screenShake, 11);
                spawnDeathParticles(enemyCenterX, enemy.y + enemy.height - 4, '#f97316');
                spawnBossBolt(enemyCenterX - 24, floorY, -5.2, 0, 11, 95, 'shockwave', 0);
                spawnBossBolt(enemyCenterX + 24, floorY, 5.2, 0, 11, 95, 'shockwave', 0);

                // Count live reinforcements spawned by this boss (capped at 2 for fair play & performance)
                const liveSummons = runtimeEnemies.filter(
                  (e2) => !e2.isSquished && e2.sourceSpawnerId === `boss:${enemy.id}`
                ).length;
                const maxSummons = lowRamRef.current ? 1 : 2;
                if (liveSummons < maxSummons && runtimeEnemies.length < 48) {
                  const summonSpider = Boolean(enemy.bossSlamSummonToggle);
                  enemy.bossSlamSummonToggle = !summonSpider;
                  const summonKind: 'spider' | 'shieldguard' = summonSpider ? 'spider' : 'shieldguard';
                  const sw = summonKind === 'shieldguard' ? 34 : 30;
                  const sh = summonKind === 'shieldguard' ? 34 : 30;
                  const dirToPlayer = dx >= 0 ? 1 : -1;
                  const spawnX = summonSpider
                    ? enemyTarget.x - sw / 2
                    : enemyCenterX + dirToPlayer * 52 - sw / 2;
                  const spawnY = summonSpider
                    ? Math.max(20, enemyTarget.y - 165)
                    : Math.max(0, enemy.y + enemy.height - sh);
                  const summonHp = getEnemyBaseHp(summonKind);
                  runtimeEnemies.push({
                    id: `bsum_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
                    kind: summonKind,
                    initialKind: summonKind,
                    initialX: spawnX,
                    initialY: spawnY,
                    x: spawnX,
                    y: spawnY,
                    width: sw,
                    height: sh,
                    baseWidth: sw,
                    baseHeight: sh,
                    scaleFactor: 1,
                    scaleCooldownMs: 0,
                    vx: 0,
                    vy: 0,
                    facing: dirToPlayer >= 0 ? 'right' : 'left',
                    chaseSpeed: summonKind === 'shieldguard' ? 1.9 : 2.2,
                    patrolRange: 140,
                    detectionRange: summonKind === 'spider' ? 320 : 380,
                    fireIntervalMs: 1800,
                    fireCooldownMs: 900,
                    hopCooldownMs: 450,
                    aimAngle: Math.PI,
                    spinAngle: 0,
                    patrolStartX: spawnX,
                    isAlert: true,
                    isSquished: false,
                    squishTimer: 0,
                    walkTimer: 0,
                    isGrounded: false,
                    hp: summonHp,
                    maxHp: summonHp,
                    hitFlashTimer: 8,
                    hasKey: false,
                    sourceSpawnerId: `boss:${enemy.id}`,
                    spiderState: summonKind === 'spider' ? 'ceiling_hidden' : undefined,
                  });
                  sounds.playBossSummon();
                  damagePopups.push({
                    x: spawnX + sw / 2,
                    y: spawnY - 12,
                    vy: -1.1,
                    text: summonSpider ? 'Spider!' : 'Shield Guard!',
                    color: summonSpider ? '#e879f9' : '#fbbf24',
                    life: 0,
                    maxLife: 44,
                  });
                }
              } else if (bVar === 'slime_king' && !wasGrounded && enemy.isGrounded && seesPlayer) {
                spawnBossBolt(enemyCenterX - 18, enemy.y + enemy.height - 12, -3.2, -4.8, 5, 110, 'rock', 1);
                spawnBossBolt(enemyCenterX + 18, enemy.y + enemy.height - 12, 3.2, -4.8, 5, 110, 'rock', 1);
              }
            } else {
              enemy.y += enemy.vy * enemyTimeFactor;
              enemy.isGrounded = false;
            }
          } else if (enemy.kind === 'dragonegg') {
            enemy.vy = Math.min(enemy.vy + 0.5 * enemyTimeFactor, 10);
            resolveEnemyVertical(enemy, enemy.vy * enemyTimeFactor, true);
            const hatchTarget = Math.max(0.5, enemy.dragonHatchSec ?? 4);
            enemy.dragonTimerSec = (enemy.dragonTimerSec ?? 0) + dt * enemyTimeFactor;
            if (enemy.dragonTimerSec >= hatchTarget) {
              const pref = enemy.dragonPreferredBreath;
              const chosen: DragonBreathType =
                pref && pref !== 'random'
                  ? pref
                  : (['ice', 'fire', 'rock'][Math.floor(Math.random() * 3)] as DragonBreathType);
              const newW = Math.max(12, Math.round(44 * enemy.scaleFactor));
              const newH = Math.max(12, Math.round(38 * enemy.scaleFactor));
              enemy.y -= newH - enemy.height;
              enemy.x -= (newW - enemy.width) / 2;
              enemy.kind = 'dragon';
              enemy.baseWidth = 44;
              enemy.baseHeight = 38;
              enemy.width = newW;
              enemy.height = newH;
              enemy.hp = 40;
              enemy.maxHp = 40;
              enemy.dragonBreath = chosen;
              enemy.vy = -4.2;
              enemy.fireCooldownMs = 1100;
              enemy.facing = dx >= 0 ? 'right' : 'left';
              spawnDeathParticles(
                enemy.x + enemy.width / 2,
                enemy.y + enemy.height / 2,
                chosen === 'ice' ? '#38bdf8' : chosen === 'rock' ? '#a8a29e' : '#f97316'
              );
              sounds.playPipeCrack();
              if (localMpRef.current && isHostRef.current) {
                mpSend({ k: 'dragon_hatch', id: enemy.id, breath: chosen });
              }
            }
          } else if (enemy.kind === 'dragon') {
            enemy.walkTimer += dt * enemyTimeFactor * 1.4;
            const seesPlayer = enemyTarget.visible && dist <= enemy.detectionRange;
            enemy.isAlert = seesPlayer;
            if (seesPlayer && dist > 1) {
              enemy.facing = dx >= 0 ? 'right' : 'left';
              const hoverOffsetY = Math.sin(enemy.walkTimer * 2.8) * 28 - 44;
              const aimDx = enemyTarget.x - enemyCenterX;
              const aimDy = enemyTarget.y + hoverOffsetY - enemyCenterY;
              const aimDist = Math.hypot(aimDx, aimDy) || 1;
              const speed = Math.min(3.2, enemy.chaseSpeed * 0.9);
              enemy.vx += ((aimDx / aimDist) * speed - enemy.vx) * 0.08;
              enemy.vy += ((aimDy / aimDist) * speed - enemy.vy) * 0.08;

              enemy.fireCooldownMs -= dtMs;
              if (enemy.fireCooldownMs <= 0) {
                const breath: DragonBreathType = enemy.dragonBreath || 'fire';
                enemy.fireCooldownMs = Math.max(250, Number(enemy.fireIntervalMs) || 2000);
                const aim = Math.atan2(enemyTarget.y - enemyCenterY, enemyTarget.x - enemyCenterX);
                const boltSpeed = breath === 'rock' ? 4.6 : breath === 'ice' ? 5.1 : 5.6;
                const px = enemyCenterX + Math.cos(aim) * (enemy.width * 0.52);
                const py = enemyCenterY + Math.sin(aim) * (enemy.height * 0.35);
                const pvx = Math.cos(aim) * boltSpeed;
                const pvy = breath === 'rock' ? Math.sin(aim) * boltSpeed - 2.6 : Math.sin(aim) * boltSpeed;
                const rad = breath === 'rock' ? 7 : 6;
                const life = breath === 'rock' ? 210 : 175;
                const bounces = breath === 'rock' ? 2 : 0;
                enemyProjectiles.push({
                  x: px,
                  y: py,
                  vx: pvx,
                  vy: pvy,
                  radius: rad,
                  life,
                  sourceEnemyId: enemy.id,
                  kind: breath,
                  bouncesLeft: bounces,
                });
                if (localMpRef.current && isHostRef.current) {
                  mpSend({
                    k: 'proj',
                    x: Math.round(px),
                    y: Math.round(py),
                    vx: Math.round(pvx * 100) / 100,
                    vy: Math.round(pvy * 100) / 100,
                    r: rad,
                    l: life,
                    sid: enemy.id,
                    bk: breath,
                    b: bounces,
                  });
                }
              }
            } else {
              const minX = enemy.patrolStartX - enemy.patrolRange / 2;
              const maxX = enemy.patrolStartX + enemy.patrolRange / 2;
              if (enemy.x <= minX) enemy.facing = 'right';
              else if (enemy.x >= maxX) enemy.facing = 'left';
              const patrolSpeed = Math.min(1.6, enemy.chaseSpeed * 0.6);
              enemy.vx = enemy.facing === 'right' ? patrolSpeed : -patrolSpeed;
              const hoverTargetY = enemy.initialY - 22 + Math.sin(enemy.walkTimer * 2.5) * 16;
              enemy.vy = (hoverTargetY - enemy.y) * 0.12;
            }
            enemy.x += enemy.vx * enemyTimeFactor;
            enemy.y += enemy.vy * enemyTimeFactor;
          }

          // Black Hole gravity pull & singularity crush on enemies
          for (const bh of elements) {
            if (bh.type !== 'blackhole' || hiddenElementIds.has(bh.id)) continue;
            const bhCx = bh.x + bh.width / 2;
            const bhCy = bh.y + bh.height / 2;
            const eCx = enemy.x + enemy.width / 2;
            const eCy = enemy.y + enemy.height / 2;
            const bdx = bhCx - eCx;
            const bdy = bhCy - eCy;
            const bdist = Math.hypot(bdx, bdy);
            const coreRadius = Math.min(bh.width, bh.height) * 0.34 + 4;
            if (bdist <= coreRadius && enemy.kind !== 'boss' && enemy.kind !== 'dragon') {
              onEnemyDefeated(enemy);
              break;
            }
            const pullRadius = Math.max(60, bh.blackHoleRadius ?? 160);
            if (bdist > 4 && bdist <= pullRadius) {
              const strength = Math.max(80, bh.blackHoleStrength ?? 420);
              const falloff = 1 - bdist / pullRadius;
              const pull = (strength / 420) * 1.45 * (0.3 + 0.7 * falloff * falloff) * (dt * 60);
              enemy.x += (bdx / bdist) * pull;
              enemy.y += (bdy / bdist) * pull;
            }
          }
        }
        if (enemy.isSquished) continue;

        // Player stomp or death interaction
        if (!player.dead) {
          const overlapX =
            player.x + 4 < enemy.x + enemy.width - 4 &&
            player.x + player.width - 4 > enemy.x + 4;
          const overlapY =
            player.y < enemy.y + enemy.height &&
            player.y + player.height > enemy.y;

          if (overlapX && overlapY) {
            if (enemy.kind === 'spider') {
              if (enemy.spiderState === 'latched') {
                continue;
              }
              if (phaseTimer > 0 || activeMorphKind) {
                continue;
              }
              if (shieldTimer > 0) {
                shieldTimer = 0;
                onEnemyDefeated(enemy);
                sounds.playCheckpoint();
                showPluginToast('Shield Blocked Spider!');
                continue;
              }
              if (playerScale >= 2.5) {
                onEnemyDefeated(enemy);
                continue;
              }
              const spiderStomp =
                enemy.spiderState === 'reeling' &&
                (gravityDir === 1
                  ? player.vy > 0 && player.y + player.height <= enemy.y + 14
                  : player.vy < 0 && player.y >= enemy.y + enemy.height - 14);
              if (spiderStomp) {
                player.vy = -10.5 * gravityDir;
                player.isGrounded = false;
                onEnemyDefeated(enemy);
                continue;
              }
              enemy.spiderState = 'latched';
              enemy.spiderLatchedTimerSec = 2.0;
              enemy.spiderEscapePresses = 0;
              enemy.vx = 0;
              enemy.vy = 0;
              enemy.x = player.x + player.width / 2 - enemy.width / 2;
              enemy.y =
                gravityDir === 1
                  ? player.y - enemy.height * 0.62
                  : player.y + player.height - enemy.height * 0.38;
              sounds.playLand();
              setSpiderStruggleHud({ presses: 0, maxPresses: 5, remainingSec: 2.0 });
              continue;
            }

            const stompDepth = enemy.kind === 'boss' || enemy.kind === 'dragon' ? 22 : 16;
            const canStomp =
              enemy.kind !== 'spikeball' &&
              (gravityDir === 1
                ? player.vy > 0 && player.y + player.height <= enemy.y + stompDepth
                : player.vy < 0 && player.y >= enemy.y + enemy.height - stompDepth);
            const pCenter = player.x + player.width / 2;
            const eCenter = enemy.x + enemy.width / 2;
            const guardFrontBlocked =
              enemy.kind === 'shieldguard' &&
              (enemy.facing === 'right' ? pCenter >= eCenter - 2 : pCenter <= eCenter + 2);

            if (canStomp && guardFrontBlocked) {
              player.vy = -9.2 * gravityDir;
              player.vx = (enemy.facing === 'right' ? 4.8 : -4.8);
              if (gravityDir === 1) {
                player.y = enemy.y - player.height - 2;
              } else {
                player.y = enemy.y + enemy.height + 2;
              }
              player.isGrounded = false;
              player.squashX = 1.25;
              player.squashY = 0.78;
              enemy.guardShieldFlashMs = 240;
              enemy.guardTurnLockMs = 950;
              screenShake = 4;
              sounds.playLand();
              for (let sp = 0; sp < 8; sp++) {
                particles.push({
                  x: enemy.x + (enemy.facing === 'right' ? enemy.width : 0),
                  y: enemy.y + enemy.height * 0.4,
                  vx: (enemy.facing === 'right' ? 1 : -1) * (2 + Math.random() * 3.5),
                  vy: -1.5 - Math.random() * 3,
                  color: sp % 2 === 0 ? '#bae6fd' : '#facc15',
                  size: 3,
                  alpha: 1,
                  life: 0,
                  maxLife: 16,
                  shape: 'spark',
                });
              }
            } else if (canStomp) {
              player.vy = (enemy.kind === 'boss' || enemy.kind === 'dragon' ? -11.5 : -10.5) * gravityDir;
              if (gravityDir === 1) {
                player.y = enemy.y - player.height - 2;
              } else {
                player.y = enemy.y + enemy.height + 2;
              }
              player.isGrounded = false;
              player.squashX = 1.35;
              player.squashY = 0.7;

              if (enemy.kind === 'boss' || enemy.kind === 'dragon') {
                const stompDmg = enemy.kind === 'boss' ? 30 : 20;
                enemy.hp = Math.max(0, enemy.hp - stompDmg);
                enemy.hitFlashTimer = 14;
                screenShake = 5;
                damagePopups.push({
                  x: enemy.x + enemy.width / 2,
                  y: enemy.y - 8,
                  vy: -1.2,
                  text: `-${stompDmg}`,
                  color: '#fde047',
                  life: 0,
                  maxLife: 32,
                });
                if (localMpRef.current && !isHostRef.current) {
                  mpSend({ k: 'enemy_hit', id: enemy.id, dmg: stompDmg });
                }
                if (enemy.hp <= 0) {
                  onEnemyDefeated(enemy);
                } else {
                  sounds.playLand();
                }
              } else {
                onEnemyDefeated(enemy);
              }
            } else if (enemy.kind === 'shieldguard' && !guardFrontBlocked && phaseTimer <= 0) {
              player.vy = -6.5 * gravityDir;
              onEnemyDefeated(enemy);
            } else if (enemy.kind === 'dragonegg') {
              if (player.x + player.width / 2 < enemy.x + enemy.width / 2) {
                player.x = enemy.x - player.width;
              } else {
                player.x = enemy.x + enemy.width;
              }
              player.vx = 0;
            } else if (
              playerScale >= 2.5 &&
              enemy.kind !== 'boss' &&
              enemy.kind !== 'dragon' &&
              enemy.kind !== 'spikeball'
            ) {
              onEnemyDefeated(enemy);
            } else if (activeMorphKind && enemy.kind !== 'boss' && enemy.kind !== 'dragon') {
              // Disguised as an enemy: patrols do not attack you on body contact
            } else {
              triggerDeath(
                'spike',
                enemy.sourceSpawnerId ? `spawner:${enemy.sourceSpawnerId}` : `enemy:${enemy.id}`
              );
            }
          }
        }
      }

      const activeLatchedSpider = !player.dead
        ? runtimeEnemies.find((en) => !en.isSquished && en.kind === 'spider' && en.spiderState === 'latched')
        : undefined;
      if (activeLatchedSpider) {
        const curPresses = activeLatchedSpider.spiderEscapePresses ?? 0;
        const curRem = Math.max(0, activeLatchedSpider.spiderLatchedTimerSec ?? 0);
        const prevHud = spiderStruggleHudRef.current;
        if (
          !prevHud ||
          prevHud.presses !== curPresses ||
          Math.ceil(prevHud.remainingSec * 10) !== Math.ceil(curRem * 10)
        ) {
          setSpiderStruggleHud({ presses: curPresses, maxPresses: 5, remainingSec: curRem });
        }
      } else if (spiderStruggleHudRef.current !== null) {
        setSpiderStruggleHud(null);
      }

      // Update Turret & Dragon Breath Projectiles
      for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
        const bolt = enemyProjectiles[i];
        if (bolt.kind === 'rock') {
          bolt.vy = Math.min(bolt.vy + 0.16 * enemyTimeFactor, 8.5);
        }
        bolt.x += bolt.vx * enemyTimeFactor;
        bolt.y += bolt.vy * enemyTimeFactor;
        bolt.life -= enemyTimeFactor;

        let removeBolt = bolt.life <= 0;

        if (!removeBolt) {
          for (const block of solidBlocks) {
            if (
              bolt.x + bolt.radius > block.x &&
              bolt.x - bolt.radius < block.x + block.width &&
              bolt.y + bolt.radius > block.y &&
              bolt.y - bolt.radius < block.y + block.height
            ) {
              if (bolt.kind === 'shockwave') {
                // Ground shockwaves skim across floor tops and only break on tall walls
                if (bolt.y + bolt.radius - block.y <= 14) {
                  continue;
                }
                removeBolt = true;
              } else if (bolt.kind === 'rock' && (bolt.bouncesLeft ?? 0) > 0) {
                bolt.bouncesLeft = (bolt.bouncesLeft ?? 0) - 1;
                bolt.y = block.y - bolt.radius - 1;
                bolt.vy = -Math.max(4.4, Math.abs(bolt.vy) * 0.72);
              } else {
                removeBolt = true;
              }
              break;
            }
          }
        }

        if (
          !removeBolt &&
          !player.dead &&
          bolt.x + bolt.radius > player.x + 3 &&
          bolt.x - bolt.radius < player.x + player.width - 3 &&
          bolt.y + bolt.radius > player.y + 3 &&
          bolt.y - bolt.radius < player.y + player.height - 3
        ) {
          removeBolt = true;
          triggerDeath('spike', bolt.sourceEnemyId ? `enemy:${bolt.sourceEnemyId}` : undefined);
        }

        // Equipped pets can intercept plasma bolts while guarding the player
        if (!removeBolt) {
          for (const pet of runtimePets) {
            if (pet.recoverTimerMs > 0) continue;
            if (
              bolt.x + bolt.radius > pet.x + 2 &&
              bolt.x - bolt.radius < pet.x + pet.width - 2 &&
              bolt.y + bolt.radius > pet.y + 2 &&
              bolt.y - bolt.radius < pet.y + pet.height - 2
            ) {
              removeBolt = true;
              if (pet.invulnMs <= 0) {
                pet.hp = Math.max(0, pet.hp - 14);
                pet.invulnMs = 650;
                pet.hitFlashTimer = 12;
                damagePopups.push({
                  x: pet.x + pet.width / 2,
                  y: pet.y - 6,
                  vy: -0.9,
                  text: '-14',
                  color: '#fca5a5',
                  life: 0,
                  maxLife: 28,
                });
                if (pet.hp <= 0) {
                  pet.recoverTimerMs = 4000;
                }
              }
              break;
            }
          }
        }

        if (removeBolt) {
          enemyProjectiles.splice(i, 1);
        }
      }

      // Equipped Pets Simulation & Combat
      syncRuntimePetsList();
      for (let i = damagePopups.length - 1; i >= 0; i--) {
        const pop = damagePopups[i];
        pop.y += pop.vy;
        pop.life += 1;
        if (pop.life >= pop.maxLife) {
          damagePopups.splice(i, 1);
        }
      }

      const damageEnemyByPet = (enemy: RuntimeEnemy, pet: RuntimePet, dmg: number) => {
        const ex = enemy.x + enemy.width / 2;
        const ey = enemy.y + enemy.height / 2;
        const px = pet.x + pet.width / 2;
        if (
          enemy.kind === 'shieldguard' &&
          (enemy.facing === 'right' ? px >= ex - 2 : px <= ex + 2)
        ) {
          enemy.guardShieldFlashMs = 220;
          enemy.guardTurnLockMs = 700;
          pet.attackCooldownMs = 650;
          pet.vx = (enemy.facing === 'right' ? 1 : -1) * 4.5;
          sounds.playLand();
          damagePopups.push({
            x: ex,
            y: enemy.y - 6,
            vy: -1.0,
            text: 'BLOCK',
            color: '#38bdf8',
            life: 0,
            maxLife: 24,
          });
          return;
        }
        enemy.hp = Math.max(0, enemy.hp - dmg);
        enemy.hitFlashTimer = 10;
        enemy.vx = (ex >= px ? 1 : -1) * 4.2;
        enemy.vy = Math.min(enemy.vy, -3.5);
        pet.attackCooldownMs = 650;
        damagePopups.push({
          x: ex,
          y: enemy.y - 6,
          vy: -1.1,
          text: `-${dmg}`,
          color: '#fde047',
          life: 0,
          maxLife: 32,
        });
        for (let k = 0; k < 6; k++) {
          particles.push({
            x: ex,
            y: ey,
            vx: (Math.random() - 0.5) * 4.2,
            vy: -Math.random() * 3.2,
            color: pet.definition.accentColor || '#facc15',
            size: 2.5 + Math.random() * 2,
            alpha: 1,
            life: 0,
            maxLife: 16,
          });
        }
        if (enemy.hp <= 0) {
          onEnemyDefeated(enemy);
        } else {
          sounds.playLand();
        }
      };

      const manualPetAttack = petInputRef.current.attackPressed;
      petInputRef.current.attackPressed = false;

      for (const pet of runtimePets) {
        if (pet.hitFlashTimer > 0) pet.hitFlashTimer -= 1;
        if (pet.invulnMs > 0) pet.invulnMs = Math.max(0, pet.invulnMs - dtMs);
        if (pet.attackCooldownMs > 0) pet.attackCooldownMs = Math.max(0, pet.attackCooldownMs - dtMs);
        if (pet.hopCooldownMs > 0) pet.hopCooldownMs = Math.max(0, pet.hopCooldownMs - dtMs);

        const facingSign = player.facing === 'right' ? 1 : -1;
        const followX = player.x - facingSign * (42 + pet.slotIndex * 36);
        const isAirborneType =
          pet.definition.movementStyle === 'flying' || pet.definition.movementStyle === 'swimming';
        const followY =
          player.y - (isAirborneType ? 22 + pet.slotIndex * 10 : 0);

        if (pet.recoverTimerMs > 0) {
          pet.recoverTimerMs = Math.max(0, pet.recoverTimerMs - dtMs);
          pet.x += (followX - pet.x) * 0.09;
          pet.y += (followY - 12 - pet.y) * 0.09;
          if (pet.recoverTimerMs <= 0) {
            pet.hp = pet.maxHp;
            for (let k = 0; k < 8; k++) {
              particles.push({
                x: pet.x + pet.width / 2,
                y: pet.y + pet.height / 2,
                vx: (Math.random() - 0.5) * 3.5,
                vy: -Math.random() * 3,
                color: '#4ade80',
                size: 3,
                alpha: 1,
                life: 0,
                maxLife: 18,
              });
            }
          }
          continue;
        }

        const isArrowControlled =
          controlSchemeRef.current === 'all' && petControlSlotRef.current === pet.slotIndex;
        const petCenterX = pet.x + pet.width / 2;
        const petCenterY = pet.y + pet.height / 2;

        // Find nearest live enemy near player or pet for AI combat
        let targetEnemy: RuntimeEnemy | null = null;
        let bestEnemyDist = 235;
        for (const en of runtimeEnemies) {
          if (en.isSquished) continue;
          const ecx = en.x + en.width / 2;
          const ecy = en.y + en.height / 2;
          const dPet = Math.hypot(ecx - petCenterX, ecy - petCenterY);
          const dPlayer = Math.hypot(ecx - playerCenterX, ecy - playerCenterY);
          if ((dPet <= 235 || dPlayer <= 210) && dPet < bestEnemyDist) {
            bestEnemyDist = dPet;
            targetEnemy = en;
          }
        }

        if (isArrowControlled) {
          const moveSpeed = isAirborneType ? 4.4 : 4.2;
          if (petInputRef.current.left) {
            pet.vx += (-moveSpeed - pet.vx) * 0.28;
            pet.facing = 'left';
          } else if (petInputRef.current.right) {
            pet.vx += (moveSpeed - pet.vx) * 0.28;
            pet.facing = 'right';
          } else {
            pet.vx *= 0.8;
          }

          if (isAirborneType) {
            if (petInputRef.current.up) {
              pet.vy += (-4.2 - pet.vy) * 0.25;
            } else if (petInputRef.current.down) {
              pet.vy += (4.2 - pet.vy) * 0.25;
            } else {
              pet.vy *= 0.85;
            }
          } else {
            pet.vy = Math.min(pet.vy + 0.48, 10);
            if (petInputRef.current.up && pet.isGrounded) {
              pet.vy = -8.8;
              pet.isGrounded = false;
            }
            if (petInputRef.current.down && !pet.isGrounded) {
              pet.vy = Math.min(pet.vy + 0.7, 11);
            }
          }

          if (manualPetAttack && pet.attackCooldownMs <= 0) {
            // Active manual strike hits nearest enemy within 56px
            let struck = false;
            for (const en of runtimeEnemies) {
              if (en.isSquished) continue;
              const ecx = en.x + en.width / 2;
              const ecy = en.y + en.height / 2;
              if (Math.hypot(ecx - petCenterX, ecy - petCenterY) <= 58) {
                damageEnemyByPet(en, pet, pet.definition.strength);
                struck = true;
                break;
              }
            }
            if (!struck) {
              pet.vx += (pet.facing === 'right' ? 1 : -1) * 3.8;
              pet.attackCooldownMs = 360;
            }
          }
        } else {
          // AI Follower & Combat Steering
          const goalX = targetEnemy ? targetEnemy.x + targetEnemy.width / 2 - pet.width / 2 : followX;
          const goalY = targetEnemy ? targetEnemy.y + targetEnemy.height / 2 - pet.height / 2 : followY;
          const dx = goalX - pet.x;
          const dy = goalY - pet.y;
          const distToGoal = Math.hypot(dx, dy);

          if (isAirborneType) {
            const steerSpeed = targetEnemy ? 4.3 : Math.min(5.2, 2.2 + distToGoal * 0.035);
            if (distToGoal > 6) {
              pet.vx += ((dx / distToGoal) * steerSpeed - pet.vx) * 0.14;
              pet.vy += ((dy / distToGoal) * steerSpeed - pet.vy) * 0.14;
              if (Math.abs(dx) > 4) pet.facing = dx >= 0 ? 'right' : 'left';
            } else {
              pet.vx *= 0.85;
              pet.vy = Math.sin(performance.now() * 0.005 + pet.slotIndex) * 0.6;
            }
          } else {
            pet.vy = Math.min(pet.vy + 0.48, 10.5);
            const runSpeed = targetEnemy ? 4.1 : Math.min(5.4, 2.4 + Math.abs(dx) * 0.03);
            if (Math.abs(dx) > 8) {
              const dir = dx >= 0 ? 1 : -1;
              pet.facing = dir > 0 ? 'right' : 'left';
              pet.vx += (dir * runSpeed - pet.vx) * 0.2;
              if (pet.definition.movementStyle === 'hopper' && pet.isGrounded && pet.hopCooldownMs <= 0) {
                pet.vy = -7.2;
                pet.isGrounded = false;
                pet.hopCooldownMs = 240;
              }
            } else {
              pet.vx *= 0.78;
            }
            if (pet.isGrounded && dy < -36 && Math.abs(dx) < 160) {
              pet.vy = -8.6;
              pet.isGrounded = false;
            }
          }
        }

        // Apply movement & terrain collision
        pet.x += pet.vx;
        if (pet.definition.movementStyle === 'rolling') {
          pet.rollAngle += pet.vx * 0.19;
        }
        if (!isAirborneType) {
          for (const block of solidBlocks) {
            if (
              pet.x < block.x + block.width &&
              pet.x + pet.width > block.x &&
              pet.y < block.y + block.height &&
              pet.y + pet.height > block.y
            ) {
              if (pet.vx > 0) {
                pet.x = block.x - pet.width;
              } else if (pet.vx < 0) {
                pet.x = block.x + block.width;
              }
              if (pet.isGrounded && !isArrowControlled) {
                pet.vy = -8.4;
                pet.isGrounded = false;
              }
              pet.vx = 0;
            }
          }
        }

        pet.y += pet.vy;
        if (!isAirborneType) {
          pet.isGrounded = false;
          for (const block of solidBlocks) {
            if (
              pet.x < block.x + block.width &&
              pet.x + pet.width > block.x &&
              pet.y < block.y + block.height &&
              pet.y + pet.height > block.y
            ) {
              if (pet.vy > 0 && pet.y + pet.height - pet.vy <= block.y + 8) {
                pet.y = block.y - pet.height;
                pet.vy = 0;
                pet.isGrounded = true;
              } else if (pet.vy < 0) {
                pet.y = block.y + block.height;
                pet.vy = 0;
              }
            }
          }
        }

        // Keep pets tethered if too far or fallen into void
        const distPlayer = Math.hypot(pet.x - player.x, pet.y - player.y);
        const maxTether = isArrowControlled ? 920 : 520;
        if (distPlayer > maxTether || pet.y > 1850) {
          pet.x = followX;
          pet.y = followY;
          pet.vx = 0;
          pet.vy = 0;
          for (let k = 0; k < 6; k++) {
            particles.push({
              x: pet.x + pet.width / 2,
              y: pet.y + pet.height / 2,
              vx: (Math.random() - 0.5) * 3,
              vy: (Math.random() - 0.5) * 3,
              color: '#e2e8f0',
              size: 2.5,
              alpha: 0.9,
              life: 0,
              maxLife: 14,
            });
          }
        }

        // Pet vs Enemy melee combat + contact damage
        for (const en of runtimeEnemies) {
          if (en.isSquished) continue;
          const ecx = en.x + en.width / 2;
          const ecy = en.y + en.height / 2;
          const pcx = pet.x + pet.width / 2;
          const pcy = pet.y + pet.height / 2;
          const distEn = Math.hypot(ecx - pcx, ecy - pcy);

          if (distEn <= 38 && pet.attackCooldownMs <= 0) {
            damageEnemyByPet(en, pet, pet.definition.strength);
            continue;
          }

          if (
            !en.isSquished &&
            pet.invulnMs <= 0 &&
            pet.x + 3 < en.x + en.width - 3 &&
            pet.x + pet.width - 3 > en.x + 3 &&
            pet.y + 3 < en.y + en.height - 3 &&
            pet.y + pet.height - 3 > en.y + 3
          ) {
            const enemyDmg = en.kind === 'spikeball' ? 22 : en.kind === 'turret' ? 14 : 12;
            pet.hp = Math.max(0, pet.hp - enemyDmg);
            pet.invulnMs = 700;
            pet.hitFlashTimer = 12;
            pet.vx = (pcx >= ecx ? 1 : -1) * 4;
            pet.vy = -4.2;
            damagePopups.push({
              x: pcx,
              y: pet.y - 6,
              vy: -0.9,
              text: `-${enemyDmg}`,
              color: '#fca5a5',
              life: 0,
              maxLife: 28,
            });
            if (pet.hp <= 0) {
              pet.recoverTimerMs = 4000;
              spawnDeathParticles(pcx, pcy, pet.definition.primaryColor || '#f87171');
            }
          }
        }
      }

      // Endless Mode Infinite Math Map Stitching ahead of player
      const activeEndlessCfg = endlessConfigRef.current;
      if (activeEndlessCfg && !endlessEnded) {
        if (player.x > maxPlayerX) {
          maxPlayerX = player.x;
        }
        const sess = activeEndlessCfg.session;
        let safetyAppendCount = 0;
        let appendedAny = false;
        while (player.x > sess.currentContentMaxX - 1800 && safetyAppendCount < 2) {
          safetyAppendCount++;
          try {
            const appended = appendNextEndlessChunk(sess);
            for (const el of appended.addedElements) {
              upsertRuntimeElement(el);
            }
            if (appended.addedThemeZones.length > 0) {
              const mergedZones = [...(liveMap.themeZones || []), ...appended.addedThemeZones].sort(
                (a, b) => a.x - b.x
              );
              liveMap = {
                ...liveMap,
                themeZones: mergedZones,
              };
            }
            appendedAny = true;
          } catch (err) {
            console.warn('Project Stitch chunk append failed:', err);
            break;
          }
        }
        if (appendedAny) {
          finalizeLiveMapSync();
        }

        // Determine which stitched map segment the player is currently inside
        let activeIdx = lastEndlessChunkIdx;
        for (let ci = sess.chunks.length - 1; ci >= 0; ci--) {
          if (player.x >= sess.chunks[ci].startX - 40) {
            activeIdx = ci;
            break;
          }
        }
        if (
          activeIdx !== lastEndlessChunkIdx ||
          sess.chunks.length !== lastEndlessLoadedCount
        ) {
          lastEndlessChunkIdx = activeIdx;
          lastEndlessLoadedCount = sess.chunks.length;
          const activeChunk = sess.chunks[activeIdx];
          if (activeChunk) {
            setEndlessHudState({
              mapsCleared: activeIdx,
              currentMapNumber: activeIdx + 1,
              currentMapTitle: activeChunk.sourceTitle,
              totalMapsLoaded: sess.chunks.length,
            });
          }
        }
      }

      // Void Fall / Sky Ceiling Death
      if ((!liveMap.disableBottomDeathLine && player.y > 1800) || player.y < -2200) {
        triggerDeath('fall');
      }

      // Smooth Camera Tracking (Lerp) scaled cleanly for mobile zoom-out & TV Shared Screen auto-zoom
      const baseWorldScale = getWorldScale();
      const currentPartyCam = partyRef.current;
      const isTvSharedCamera = Boolean(
        currentPartyCam &&
          currentPartyCam.hostId === myId &&
          currentPartyCam.players?.[myId]?.deviceRole === 'tv_host'
      );
      const isArMultiSharedCamera =
        arModeEnabledRef.current && arPlayerCountRef.current > 1;
      const aiLabForCam = aiLabConfigRef.current;
      const isAiLabDualCam = Boolean(
        aiLabForCam &&
          !aiLabForCam.hideNormalPlayer &&
          aiLabForCam.cameraModeRef?.current === 'player_and_ai' &&
          aiLabForCam.cameraTargetRef?.current
      );
      if ((isTvSharedCamera && currentPartyCam) || isArMultiSharedCamera || isAiLabDualCam) {
        const points: Array<{ x: number; y: number }> = [];
        if (!player.dead) {
          points.push({ x: player.x + player.width * 0.5, y: player.y + player.height * 0.5 });
        }
        if (isAiLabDualCam && aiLabForCam?.cameraTargetRef?.current) {
          points.push({
            x: aiLabForCam.cameraTargetRef.current.x + 15,
            y: aiLabForCam.cameraTargetRef.current.y + 15,
          });
        }
        if (isTvSharedCamera && currentPartyCam) {
          for (const p of Object.values(currentPartyCam.players || {})) {
            if (!p || p.id === myId || p.disconnectedAt) continue;
            const peer =
              peerRenderMapRef.current[p.id] || peerPositionsRef.current[p.id] || p.pos;
            if (peer && !peer.isDead) {
              points.push({ x: peer.x + 15, y: peer.y + 15 });
            }
          }
        }
        if (isArMultiSharedCamera) {
          const extraCount = Math.max(0, Math.min(5, arPlayerCountRef.current - 1));
          for (let ei = 0; ei < extraCount; ei += 1) {
            const ep = arExtraPlayersRef.current[ei];
            if (ep.initialized) {
              points.push({ x: ep.x + ep.width * 0.5, y: ep.y + ep.height * 0.5 });
            }
          }
        }
        if (points.length >= 2) {
          let minX = points[0].x;
          let maxX = points[0].x;
          let minY = points[0].y;
          let maxY = points[0].y;
          for (const pt of points) {
            if (pt.x < minX) minX = pt.x;
            if (pt.x > maxX) maxX = pt.x;
            if (pt.y < minY) minY = pt.y;
            if (pt.y > maxY) maxY = pt.y;
          }
          const spanW = Math.max(380, maxX - minX + 260);
          const spanH = Math.max(240, maxY - minY + 200);
          const fitScale = Math.min(
            (canvas.width * 0.8) / spanW,
            (canvas.height * 0.72) / spanH
          );
          const targetTvScale = Math.max(0.26, Math.min(baseWorldScale, fitScale));
          dynamicTvScale += (targetTvScale - dynamicTvScale) * 0.08;
          const midX = (minX + maxX) * 0.5;
          const midY = (minY + maxY) * 0.5;
          const targetCamX = midX - (canvas.width / dynamicTvScale) * 0.5;
          const targetCamY = midY - (canvas.height / dynamicTvScale) * 0.48;
          camera.x += (targetCamX - camera.x) * 0.12;
          camera.y += (targetCamY - camera.y) * 0.12;
        } else {
          dynamicTvScale += (baseWorldScale - dynamicTvScale) * 0.08;
          const targetCamX = player.x - (canvas.width / dynamicTvScale) * 0.42;
          const targetCamY = player.y - (canvas.height / dynamicTvScale) * 0.56;
          camera.x += (targetCamX - camera.x) * 0.12;
          camera.y += (targetCamY - camera.y) * 0.12;
        }
      } else {
        dynamicTvScale = baseWorldScale;
        const targetCamX = player.x - (canvas.width / baseWorldScale) * 0.42;
        const targetCamY = player.y - (canvas.height / baseWorldScale) * 0.56;
        camera.x += (targetCamX - camera.x) * 0.12;
        camera.y += (targetCamY - camera.y) * 0.12;
      }

      // Update Screen Shake
      if (!gameplayPrefsRef.current.screenShakeEnabled) {
        screenShake = 0;
      } else if (screenShake > 0) {
        screenShake *= 0.85;
        if (screenShake < 0.2) screenShake = 0;
      }

      stepVisualEffects();
    };

    // Render Canvas
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      ctx.save();

      // Apply screen shake
      if (screenShake > 0) {
        const sx = (Math.random() - 0.5) * screenShake * 2;
        const sy = (Math.random() - 0.5) * screenShake * 2;
        ctx.translate(sx, sy);
      }

      const animSec = performance.now() * 0.001;
      const beatSec = Math.max(0, simElapsedMs * 0.001);
      const currentPartyForScale = partyRef.current;
      const isTvRender = Boolean(
        (currentPartyForScale &&
          currentPartyForScale.hostId === myId &&
          currentPartyForScale.players?.[myId]?.deviceRole === 'tv_host') ||
          (arModeEnabledRef.current && arPlayerCountRef.current > 1) ||
          aiLabConfigRef.current
      );
      const renderWorldScale = isTvRender ? dynamicTvScale : getWorldScale();
      const lowRamActive = lowRamRef.current;
      const simplifyDetail = lowRamActive || renderWorldScale < 0.72;
      const hasThemeZones = Boolean(liveMap.themeZones && liveMap.themeZones.length > 0);
      const singleThemePal = !hasThemeZones
        ? resolveSingleThemePalette(theme, activeCustomTheme, addonThemes)
        : null;
      const invWorldScale = 1 / Math.max(0.25, renderWorldScale);
      const viewLeft = camera.x - 160;
      const viewRight = camera.x + canvas.width * invWorldScale + 160;
      const viewTop = camera.y - 160;
      const viewBottom = camera.y + canvas.height * invWorldScale + 160;
      const isElemInViewport = (el: LevelElement): boolean => {
        const extraPad =
          el.type === 'movingplatform' || el.type === 'sawblade' || el.type === 'windfan'
            ? Math.max(el.moveRange ?? 160, el.windRange ?? 180) + 40
            : 0;
        return (
          el.x + el.width + extraPad >= viewLeft &&
          el.x - extraPad <= viewRight &&
          el.y + el.height + extraPad >= viewTop &&
          el.y - extraPad <= viewBottom
        );
      };

      // 1. Background sky & scenery with multi-theme zone fade blending
      const pX = -camera.x * 0.2;
      drawBlendedSkyAndScenery(
        ctx,
        canvas.width,
        canvas.height,
        camera.x,
        renderWorldScale,
        pX,
        theme,
        activeCustomTheme,
        liveMap.themeZones,
        addonThemes,
        animSec
      );

      // Apply Phone Zoom-Out / TV Auto-Zoom Scale & World Camera offset
      if (renderWorldScale !== 1) {
        ctx.scale(renderWorldScale, renderWorldScale);
      }
      ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

      const isPaperAtX = (worldX: number): boolean => {
        if (singleThemePal) return singleThemePal.name === 'Paper';
        return (
          getThemePaletteAtX(
            theme,
            activeCustomTheme,
            liveMap.themeZones,
            worldX,
            addonThemes
          ).name === 'Paper'
        );
      };
      const isRetroAtX = (worldX: number): boolean => {
        if (singleThemePal) return singleThemePal.name === 'Retro';
        return (
          getThemePaletteAtX(
            theme,
            activeCustomTheme,
            liveMap.themeZones,
            worldX,
            addonThemes
          ).name === 'Retro'
        );
      };
      const isMoonLightAtX = (worldX: number): boolean => {
        if (singleThemePal) return singleThemePal.name === MOON_LIGHT_HILLS_THEME;
        return (
          getThemePaletteAtX(
            theme,
            activeCustomTheme,
            liveMap.themeZones,
            worldX,
            addonThemes
          ).name === MOON_LIGHT_HILLS_THEME
        );
      };

      const moonLightGrassActors: GrassPhysicsActor[] = [];
      const mightHaveMoonLight = hasThemeZones || singleThemePal?.name === MOON_LIGHT_HILLS_THEME;
      if (mightHaveMoonLight) {
        if (!player.dead) {
          moonLightGrassActors.push({
            x: player.x,
            y: player.y,
            width: player.width,
            height: player.height,
            vx: player.vx,
            vy: player.vy,
          });
        }
        for (const pet of runtimePets) {
          moonLightGrassActors.push({
            x: pet.x,
            y: pet.y,
            width: pet.width,
            height: pet.height,
            vx: pet.vx,
            vy: pet.vy,
          });
        }
        for (const en of runtimeEnemies) {
          if (!en.isSquished) {
            moonLightGrassActors.push({
              x: en.x,
              y: en.y,
              width: en.width,
              height: en.height,
              vx: en.vx,
              vy: en.vy,
            });
          }
        }
        for (const cr of runtimeCrates) {
          if (!cr.broken) {
            moonLightGrassActors.push({
              x: cr.x,
              y: cr.y,
              width: cr.width,
              height: cr.height,
              vx: cr.vx,
              vy: cr.vy,
            });
          }
        }
        const splitP = splitPeerRefHolder.current?.current;
        if (splitP && !splitP.isDead) {
          moonLightGrassActors.push({
            x: splitP.x,
            y: splitP.y,
            width: 30,
            height: 30,
            vx: 0,
            vy: 0,
          });
        }
        const activePartyForGrass = partyRef.current;
        if (activePartyForGrass?.players) {
          for (const gp of Object.values(activePartyForGrass.players)) {
            if (!gp || gp.id === myId) continue;
            const pr = peerRenderMapRef.current[gp.id] || peerPositionsRef.current[gp.id] || gp.pos;
            if (pr && !pr.isDead) {
              moonLightGrassActors.push({
                x: pr.x,
                y: pr.y,
                width: 30 * (peerScaleRef.current[gp.id] ?? 1),
                height: 30 * (peerScaleRef.current[gp.id] ?? 1),
              });
            }
          }
        }
      }

      // 2. Render Map Elements
      if (logicWiringRt.sourceIds.size > 0) {
        drawLogicWires(ctx, elements, {
          timeSec: animSec,
          runtime: logicWiringRt,
          isEditor: false,
        });
      }
      let visibleElementsCount = 0;
      for (const elem of elements) {
        if (enemyTypesSet.has(elem.type) || hiddenElementIds.has(elem.id)) continue;
        // Triggers, Fog Zones (composited later), and Crates (rendered from runtimeCrates)
        if (elem.type === 'trigger' || elem.type === 'fogzone' || elem.type === 'crate') continue;
        if (!isElemInViewport(elem)) continue;
        visibleElementsCount += 1;
        const elemIsPaper = isPaperAtX(elem.x + elem.width * 0.5);
        const elemIsRetro = isRetroAtX(elem.x + elem.width * 0.5);
        const elemIsMoonLight = !elemIsRetro && !elemIsPaper && isMoonLightAtX(elem.x + elem.width * 0.5);
        if (elem.christmasVariant && !elem.pluginId && !elem.customImg) {
          if (elem.type === 'coin' && collectedCoins.has(elem.id)) continue;
          if (elem.type === 'starcoin' && collectedStarCoins.has(elem.id)) continue;
          if (elem.type === 'key' && collectedKeyIds.has(elem.id)) continue;
          if (elem.type === 'invisibilitytoken' && collectedInvisTokens.has(elem.id)) continue;
          if (elem.type === 'lockeddoor' && unlockedDoorIds.has(elem.id) && !doorUnlockAnim.has(elem.id)) continue;
          const dpC = dynamicPlatformById.get(elem.id);
          const xmasDrawOpts = {
            animSec,
            collapseState: dpC?.collapseState,
            shakeOffsetX: dpC?.shakeOffsetX,
            shakeOffsetY: dpC?.shakeOffsetY,
            opacity: dpC?.opacity,
            initialX: dpC?.initialX,
            initialY: dpC?.initialY,
            isMovingPlat: elem.type === 'movingplatform' || Boolean(elem.moving),
            isSolid:
              elem.type === 'beatblock'
                ? isBeatBlockSolid(elem.beatColor, beatSec)
                : elem.type === 'bridgeblock'
                ? isBridgeBlockSolid(elem)
                : true,
            isReached: reachedCheckpoints.has(elem.id),
            isCollected:
              collectedCoins.has(elem.id) ||
              collectedStarCoins.has(elem.id) ||
              collectedKeyIds.has(elem.id) ||
              collectedInvisTokens.has(elem.id),
            isOpened: openedChestIds.has(elem.id),
            totalCoins: coinCount,
            collectedCoins: collectedCoins.size,
          };
          let drewXmas = false;
          if (elemIsPaper) {
            const xKey = `xmas:${elem.id}:${Math.round(elem.width)}x${Math.round(elem.height)}:${xmasDrawOpts.isSolid ? 1 : 0}:${xmasDrawOpts.isReached ? 1 : 0}:${xmasDrawOpts.isOpened ? 1 : 0}:${dpC?.collapseState || 's'}`;
            const xAnimated = elem.type === 'coin' || elem.type === 'starcoin' || elem.type === 'key' || elem.type === 'flag' || elem.type === 'checkpoint';
            const xBucket = xAnimated ? Math.floor(animSec * 12) : 0;
            const cachedSprite = drawWithPaperMonoSprite(
              ctx,
              xKey,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              8,
              xBucket,
              (octx) => {
                const ok = drawChristmasVariantElement(octx, elem, xmasDrawOpts);
                xmasPaperHandledMap.set(elem.id, ok);
              }
            );
            drewXmas = cachedSprite ? (xmasPaperHandledMap.get(elem.id) ?? true) : drawChristmasVariantElement(ctx, elem, xmasDrawOpts);
          } else {
            drewXmas = drawChristmasVariantElement(ctx, elem, xmasDrawOpts);
          }
          if (drewXmas) {
            continue;
          }
        }
        // Ground & Grass (smoothly blended across multi-theme fade zones, fast-pathed when single theme)
        if (elem.type === 'ground' || elem.type === 'grass') {
          if (elemIsRetro) {
            drawRetroGroundOrGrass(ctx, elem, simplifyDetail);
            continue;
          }
          if (elemIsPaper) {
            drawPaperGroundOrGrass(ctx, elem, simplifyDetail);
            continue;
          }
          if (elemIsMoonLight) {
            stepAndDrawMoonLightHillsGroundOrGrass(ctx, elem, {
              isGrass: elem.type === 'grass',
              actors: moonLightGrassActors,
              animSec,
              simplifyDetail,
            });
            continue;
          }
          ctx.fillStyle = singleThemePal
            ? singleThemePal.groundColor
            : getBlendedHorizontalFill(
                ctx,
                elem.x,
                elem.width,
                theme,
                activeCustomTheme,
                liveMap.themeZones,
                (pal) => pal.groundColor,
                addonThemes
              );
          ctx.fillRect(elem.x, elem.y, elem.width, elem.height);

          // Subtle dirt speckle pattern (skipped in low-RAM / zoomed-out mode)
          if (!simplifyDetail) {
            ctx.fillStyle = 'rgba(0,0,0,0.12)';
            for (let sx = elem.x + 8; sx < elem.x + elem.width; sx += 24) {
              for (let sy = elem.y + 16; sy < elem.y + elem.height; sy += 24) {
                ctx.fillRect(sx, sy, 4, 4);
              }
            }
          }

          // Top border
          if (elem.type === 'grass') {
            ctx.fillStyle = singleThemePal
              ? singleThemePal.grassTopColor
              : getBlendedHorizontalFill(
                  ctx,
                  elem.x,
                  elem.width,
                  theme,
                  activeCustomTheme,
                  liveMap.themeZones,
                  (pal) => pal.grassTopColor,
                  addonThemes
                );
            ctx.fillRect(elem.x, elem.y, elem.width, 14);

            const centerPal =
              singleThemePal ||
              getThemePaletteAtX(
                theme,
                activeCustomTheme,
                liveMap.themeZones,
                elem.x + elem.width * 0.5,
                addonThemes
              );

            if (simplifyDetail) {
              ctx.fillStyle = centerPal.isChristmasSnowDrifts
                ? '#ffffff'
                : centerPal.grassHighlight;
              ctx.fillRect(elem.x, elem.y, elem.width, 4);
            } else if (centerPal.isChristmasSnowDrifts) {
              ctx.fillStyle = '#ffffff';
              for (let gx = elem.x; gx < elem.x + elem.width; gx += 16) {
                ctx.beginPath();
                ctx.arc(gx + 8, elem.y + 1, 6, 0, Math.PI);
                ctx.fill();
              }
            } else {
              ctx.fillStyle = singleThemePal
                ? singleThemePal.grassHighlight
                : getBlendedHorizontalFill(
                    ctx,
                    elem.x,
                    elem.width,
                    theme,
                    activeCustomTheme,
                    liveMap.themeZones,
                    (pal) => pal.grassHighlight,
                    addonThemes
                  );
              for (let gx = elem.x; gx < elem.x + elem.width - 6; gx += 10) {
                ctx.beginPath();
                ctx.moveTo(gx, elem.y);
                ctx.lineTo(gx + 5, elem.y - 4);
                ctx.lineTo(gx + 10, elem.y);
                ctx.fill();
              }
            }
          } else {
            // Solid ground stone top trim
            ctx.fillStyle = 'rgba(255,255,255,0.1)';
            ctx.fillRect(elem.x, elem.y, elem.width, 4);
          }

          // Underground glowing crystals embedded in grass and dirt
          const terrainPal =
            singleThemePal ||
            getThemePaletteAtX(
              theme,
              activeCustomTheme,
              liveMap.themeZones,
              elem.x + elem.width * 0.5,
              addonThemes
            );
          if (terrainPal.name === 'Underground') {
            drawUndergroundTerrainCrystals(ctx, elem, animSec, simplifyDetail);
          }

          // Block outline
          ctx.strokeStyle = 'rgba(0,0,0,0.3)';
          ctx.lineWidth = 2;
          ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
        }

        // Floating & Moving Platforms
        if (elem.type === 'platform' || elem.type === 'movingplatform') {
          const dpState = dynamicPlatformById.get(elem.id);
          const isMovingPlat = elem.type === 'movingplatform' || Boolean(elem.moving);
          if (elemIsRetro) {
            drawRetroPlatform(ctx, elem, {
              isMoving: isMovingPlat,
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
            });
            continue;
          }
          if (elemIsPaper) {
            drawPaperPlatform(ctx, elem, {
              isMoving: isMovingPlat,
              axis: elem.moveAxis || 'horizontal',
              range: elem.moveRange,
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
            });
            continue;
          }
          if (elemIsMoonLight) {
            if (isMovingPlat && dpState) {
              const range = Math.max(16, elem.moveRange ?? 120);
              const axis = elem.moveAxis || 'horizontal';
              const rcx = dpState.initialX + elem.width / 2;
              const rcy = dpState.initialY + elem.height / 2;
              ctx.save();
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
              ctx.lineWidth = 2;
              ctx.setLineDash([6, 5]);
              ctx.beginPath();
              if (axis === 'vertical') {
                ctx.moveTo(rcx, rcy - range);
                ctx.lineTo(rcx, rcy + range);
              } else {
                ctx.moveTo(rcx - range, rcy);
                ctx.lineTo(rcx + range, rcy);
              }
              ctx.stroke();
              ctx.restore();
            }
            drawMoonLightHillsPlatform(ctx, elem, {
              isMoving: isMovingPlat,
              moveAxis: elem.moveAxis || 'horizontal',
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
            });
            continue;
          }
          if (isMovingPlat && dpState) {
            const range = Math.max(16, elem.moveRange ?? 120);
            const axis = elem.moveAxis || 'horizontal';
            const rcx = dpState.initialX + elem.width / 2;
            const rcy = dpState.initialY + elem.height / 2;
            ctx.save();
            ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            if (axis === 'vertical') {
              ctx.moveTo(rcx, rcy - range);
              ctx.lineTo(rcx, rcy + range);
            } else {
              ctx.moveTo(rcx - range, rcy);
              ctx.lineTo(rcx + range, rcy);
            }
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(125, 211, 252, 0.5)';
            if (axis === 'vertical') {
              ctx.beginPath();
              ctx.arc(rcx, rcy - range, 3, 0, Math.PI * 2);
              ctx.arc(rcx, rcy + range, 3, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.beginPath();
              ctx.arc(rcx - range, rcy, 3, 0, Math.PI * 2);
              ctx.arc(rcx + range, rcy, 3, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          ctx.fillStyle =
            elem.type === 'movingplatform'
              ? '#0284c7'
              : singleThemePal
              ? singleThemePal.platformColor
              : getBlendedHorizontalFill(
                  ctx,
                  elem.x,
                  elem.width,
                  theme,
                  activeCustomTheme,
                  liveMap.themeZones,
                  (pal) => pal.platformColor,
                  addonThemes
                );
          ctx.fillRect(elem.x, elem.y, elem.width, elem.height);

          // Highlight & trim
          ctx.fillStyle =
            elem.type === 'movingplatform'
              ? '#7dd3fc'
              : singleThemePal
              ? singleThemePal.platformHighlight
              : getBlendedHorizontalFill(
                  ctx,
                  elem.x,
                  elem.width,
                  theme,
                  activeCustomTheme,
                  liveMap.themeZones,
                  (pal) => pal.platformHighlight,
                  addonThemes
                );
          ctx.fillRect(elem.x, elem.y, elem.width, 4);

          ctx.strokeStyle = 'rgba(0,0,0,0.4)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);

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

        // Falling Platform
        if (elem.type === 'fallingplatform') {
          const dpState = dynamicPlatformById.get(elem.id);
          if (elemIsRetro) {
            drawRetroPlatform(ctx, elem, {
              isBroken: dpState?.collapseState === 'broken',
              isShaking: dpState?.collapseState === 'shaking',
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
              shakeX: dpState?.shakeOffsetX,
              shakeY: dpState?.shakeOffsetY,
              opacity: dpState?.opacity,
            });
            continue;
          }
          if (elemIsPaper) {
            drawPaperPlatform(ctx, elem, {
              isBroken: dpState?.collapseState === 'broken',
              isShaking: dpState?.collapseState === 'shaking',
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
              shakeX: dpState?.shakeOffsetX,
              shakeY: dpState?.shakeOffsetY,
              opacity: dpState?.opacity,
            });
            continue;
          }
          if (elemIsMoonLight) {
            drawMoonLightHillsPlatform(ctx, elem, {
              isFalling: true,
              isBroken: dpState?.collapseState === 'broken',
              isShaking: dpState?.collapseState === 'shaking',
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
              shakeX: dpState?.shakeOffsetX,
              shakeY: dpState?.shakeOffsetY,
              opacity: dpState?.opacity,
            });
            continue;
          }
          if (dpState && dpState.collapseState === 'broken') {
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(dpState.initialX, dpState.initialY, elem.width, elem.height);
            ctx.restore();
          } else {
            const dxS = dpState?.shakeOffsetX || 0;
            const dyS = dpState?.shakeOffsetY || 0;
            ctx.save();
            ctx.globalAlpha = dpState?.opacity ?? 1;
            ctx.fillStyle = dpState?.collapseState === 'shaking' ? '#b45309' : '#d97706';
            ctx.fillRect(elem.x + dxS, elem.y + dyS, elem.width, elem.height);
            ctx.fillStyle = '#fbbf24';
            ctx.fillRect(elem.x + dxS, elem.y + dyS, elem.width, 4);
            ctx.fillStyle = '#78350f';
            ctx.beginPath();
            ctx.arc(elem.x + dxS + 8, elem.y + dyS + elem.height / 2 + 1, 2.5, 0, Math.PI * 2);
            ctx.arc(elem.x + dxS + elem.width - 8, elem.y + dyS + elem.height / 2 + 1, 2.5, 0, Math.PI * 2);
            ctx.fill();
            const fcx = elem.x + dxS + elem.width / 2;
            const fcy = elem.y + dyS + elem.height / 2 + 1;
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(fcx - 6, fcy - 2);
            ctx.lineTo(fcx, fcy + 4);
            ctx.lineTo(fcx + 6, fcy - 2);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(0,0,0,0.4)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(elem.x + dxS, elem.y + dyS, elem.width, elem.height);
            ctx.restore();
          }
        }

        // Crumble Tile
        if (elem.type === 'crumble') {
          const dpState = dynamicPlatformById.get(elem.id);
          if (elemIsRetro && elem.crumbleSkin !== 'brittle_ice') {
            drawRetroPlatform(ctx, elem, {
              isBroken: dpState?.collapseState === 'broken',
              isShaking: dpState?.collapseState === 'shaking',
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
              shakeX: dpState?.shakeOffsetX,
              shakeY: dpState?.shakeOffsetY,
            });
            continue;
          }
          if (elemIsPaper && elem.crumbleSkin !== 'brittle_ice') {
            drawPaperPlatform(ctx, elem, {
              isBroken: dpState?.collapseState === 'broken',
              isShaking: dpState?.collapseState === 'shaking',
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
              shakeX: dpState?.shakeOffsetX,
              shakeY: dpState?.shakeOffsetY,
            });
            continue;
          }
          if (elemIsMoonLight && elem.crumbleSkin !== 'brittle_ice') {
            drawMoonLightHillsPlatform(ctx, elem, {
              isCrumble: true,
              isBroken: dpState?.collapseState === 'broken',
              isShaking: dpState?.collapseState === 'shaking',
              initialX: dpState?.initialX,
              initialY: dpState?.initialY,
              shakeX: dpState?.shakeOffsetX,
              shakeY: dpState?.shakeOffsetY,
              opacity: dpState?.opacity,
            });
            continue;
          }
          const crumblePal =
            singleThemePal ||
            getThemePaletteAtX(
              theme,
              activeCustomTheme,
              liveMap.themeZones,
              (dpState ? dpState.initialX : elem.x) + elem.width * 0.5,
              addonThemes
            );
          if (elem.crumbleSkin === 'brittle_ice') {
            drawBrittleIceCrumble(
              ctx,
              dpState?.collapseState === 'broken' ? dpState.initialX : elem.x,
              dpState?.collapseState === 'broken' ? dpState.initialY : elem.y,
              elem.width,
              elem.height,
              dpState?.shakeOffsetX || 0,
              dpState?.shakeOffsetY || 0,
              dpState?.collapseState === 'shaking',
              dpState?.collapseState === 'broken',
              animSec,
              Boolean(elem.christmasVariant)
            );
          } else if (crumblePal.name === 'Underground') {
            drawUndergroundCrumbleTile(ctx, {
              elemId: elem.id,
              x: elem.x,
              y: elem.y,
              width: elem.width,
              height: elem.height,
              initialX: dpState?.initialX ?? elem.x,
              initialY: dpState?.initialY ?? elem.y,
              shakeOffsetX: dpState?.shakeOffsetX || 0,
              shakeOffsetY: dpState?.shakeOffsetY || 0,
              collapseState: dpState?.collapseState || 'idle',
              opacity: dpState?.opacity ?? 1,
              animSec,
            });
          } else if (dpState && dpState.collapseState === 'broken') {
            ctx.save();
            ctx.strokeStyle = 'rgba(214, 211, 209, 0.25)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(dpState.initialX, dpState.initialY, elem.width, elem.height);
            ctx.restore();
          } else {
            const dxS = dpState?.shakeOffsetX || 0;
            const dyS = dpState?.shakeOffsetY || 0;
            const isShaking = dpState?.collapseState === 'shaking';
            ctx.save();
            ctx.fillStyle = isShaking ? '#57534e' : '#78716c';
            ctx.fillRect(elem.x + dxS, elem.y + dyS, elem.width, elem.height);
            ctx.fillStyle = isShaking ? '#d6d3d1' : '#a8a29e';
            ctx.fillRect(elem.x + dxS, elem.y + dyS, elem.width, 5);
            ctx.strokeStyle = isShaking ? '#f59e0b' : '#1c1917';
            ctx.lineWidth = isShaking ? 2.2 : 1.6;
            ctx.beginPath();
            const ccx = elem.x + dxS + elem.width * 0.45;
            const ccy = elem.y + dyS + elem.height * 0.5;
            ctx.moveTo(ccx, elem.y + dyS + 2);
            ctx.lineTo(ccx - 5, ccy - 2);
            ctx.lineTo(ccx + 4, ccy + 4);
            ctx.lineTo(ccx - 2, elem.y + dyS + elem.height - 2);
            ctx.moveTo(ccx - 5, ccy - 2);
            ctx.lineTo(elem.x + dxS + 8, ccy + 3);
            ctx.moveTo(ccx + 4, ccy + 4);
            ctx.lineTo(elem.x + dxS + elem.width - 10, ccy - 3);
            ctx.stroke();
            ctx.strokeStyle = 'rgba(0,0,0,0.4)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(elem.x + dxS, elem.y + dyS, elem.width, elem.height);
            ctx.restore();
          }
        }

        const isAuxiliaryPaperBlock =
          elemIsPaper &&
          elem.type !== 'ground' &&
          elem.type !== 'grass' &&
          elem.type !== 'platform' &&
          elem.type !== 'movingplatform' &&
          elem.type !== 'fallingplatform' &&
          elem.type !== 'crumble' &&
          elem.type !== 'wood' &&
          elem.type !== 'brick' &&
          elem.type !== 'metal' &&
          elem.type !== 'stone' &&
          elem.type !== 'girder' &&
          elem.type !== 'scaffold' &&
          elem.type !== 'pillar' &&
          elem.type !== 'ice' &&
          elem.type !== 'glassblock' &&
          elem.type !== 'slime' &&
          elem.type !== 'spike' &&
          elem.type !== 'lava' &&
          elem.type !== 'spring' &&
          elem.type !== 'coin' &&
          elem.type !== 'checkpoint' &&
          elem.type !== 'flag' &&
          elem.type !== 'text' &&
          elem.type !== 'arrow' &&
          elem.type !== 'spawn' &&
          elem.type !== 'water' &&
          !isAdaptivePropType(elem.type) &&
          (elem.type !== 'particleemitter' || elem.emitterHiddenInPlay === false) &&
          !elem.customImg;

        const auxBlockTypes =
          elem.type === 'gravitypipe' ||
          elem.type === 'trapdoor' ||
          elem.type === 'conveyor' ||
          elem.type === 'particleemitter' ||
          elem.type === 'dashring' ||
          elem.type === 'laserbeam' ||
          elem.type === 'shieldorb' ||
          elem.type === 'cloudpad' ||
          elem.type === 'beatblock' ||
          elem.type === 'bouncewall' ||
          elem.type === 'boostpad' ||
          elem.type === 'windfan' ||
          elem.type === 'bumperorb' ||
          elem.type === 'switchblock' ||
          elem.type === 'bridgeblock' ||
          elem.type === 'spawner' ||
          elem.type === 'sawblade' ||
          elem.type === 'blackhole' ||
          elem.type === 'key' ||
          elem.type === 'lockeddoor' ||
          elem.type === 'chest' ||
          elem.type === 'portal' ||
          elem.type === 'gravityflip' ||
          elem.type === 'scaleblock' ||
          elem.type === 'invisibilitytoken';

        if (elemIsRetro && !elem.customImg) {
          if (elem.type === 'shieldorb' && collectedShieldOrbs.has(elem.id)) continue;
          if (elem.type === 'key' && collectedKeyIds.has(elem.id)) continue;
          if (elem.type === 'lockeddoor' && unlockedDoorIds.has(elem.id) && !doorUnlockAnim.has(elem.id)) continue;
          if (elem.type === 'invisibilitytoken' && collectedInvisTokens.has(elem.id)) continue;
          if (elem.type === 'coin' && collectedCoins.has(elem.id)) continue;
          if (elem.type === 'starcoin' && collectedStarCoins.has(elem.id)) continue;
          if (elem.type === 'particleemitter' && elem.emitterHiddenInPlay !== false) continue;

          const portalLockRatio =
            elem.type === 'portal'
              ? activePortalLockId === elem.id
                ? Math.max(0.45, portalCooldown / 0.25)
                : portalCooldown > 0
                ? Math.min(1, portalCooldown / 0.25)
                : 0
              : 0;
          const sb = elem.type === 'sawblade' ? sawbladeById.get(elem.id) : undefined;
          const spSt = elem.type === 'spawner' ? spawnerStateMap.get(elem.id) : undefined;
          const spMode = elem.spawnerMode || 'forever';
          const spMax = Math.max(1, Math.min(100, elem.spawnerMaxCount ?? 5));
          const spDur = Math.max(1, elem.spawnerDurationSec ?? 20);
          const spActive =
            spMode === 'forever' ||
            !spSt ||
            (spSt.spawnedCount < spMax && spSt.elapsedSec <= spDur);
          const gpState = elem.type === 'gravitypipe' ? gravityPipeById.get(elem.id) : undefined;
          const tdState = elem.type === 'trapdoor' ? trapdoorById.get(elem.id) : undefined;
          const starNum = elem.type === 'starcoin' ? orderedStarCoinIds.indexOf(elem.id) : -1;

          const handledRetro = drawRetroCustomBlock(ctx, elem, {
            animSec,
            beatSec,
            isSolid:
              elem.type === 'beatblock'
                ? isBeatBlockSolid(elem.beatColor, beatSec)
                : elem.type === 'bridgeblock'
                ? isBridgeBlockSolid(elem)
                : true,
            isToggled:
              elem.type === 'switchblock'
                ? toggledSwitchColors.has(resolveBeatColor(elem.switchColor))
                : false,
            isActive: spActive,
            isOpened: elem.type === 'chest' ? openedChestIds.has(elem.id) : false,
            isUnlocked: elem.type === 'lockeddoor' ? unlockedDoorIds.has(elem.id) : false,
            doorUnlockProgress: elem.type === 'lockeddoor' ? doorUnlockAnim.get(elem.id) || 0 : 0,
            flashRatio:
              elem.type === 'bouncewall'
                ? bounceWallFlash.get(elem.id) || 0
                : elem.type === 'bumperorb'
                ? bumperFlashMap.get(elem.id) || 0
                : 0,
            dashCooldown: dashRingCooldown > 0,
            spinAngle: sb ? sb.spinAngle : animSec * 5,
            initialX: sb ? sb.initialX : elem.x,
            initialY: sb ? sb.initialY : elem.y,
            moveAxis: elem.moveAxis || 'horizontal',
            moveRange: elem.moveRange ?? 120,
            isReached: reachedCheckpoints.has(elem.id),
            portalCooldownRatio: portalLockRatio,
            starNumber: starNum >= 0 ? starNum + 1 : undefined,
            collectedCoins: collectedCoins.size,
            totalCoins: coinCount,
            isCoinHuntVault:
              elem.type === 'coinvault' ||
              (elem.type === 'flag' && activeGameMode === 'coin_hunt'),
            gravityPipeCollapsed: Boolean(gpState?.collapsed),
            gravityPipeBendY: gpState?.bendY || 0,
            gravityPipeCrack: gpState?.crackProgress || 0,
            trapdoorOpenRatio: tdState?.openAngle ?? 0,
            trapdoorRattleY: tdState?.state === 'rattling' ? (Math.random() - 0.5) * 2.5 : 0,
            windRange: elem.windRange ?? 180,
          });
          if (handledRetro) continue;
        }

        if (isAuxiliaryPaperBlock && auxBlockTypes) {
          // Fast zero-ctx.filter rendering for Paper auxiliary elements
          if (elem.type === 'sawblade') {
            const sb = sawbladeById.get(elem.id);
            const initX = sb ? sb.initialX : elem.x;
            const initY = sb ? sb.initialY : elem.y;
            const axis = elem.moveAxis || 'horizontal';
            const range = elem.moveRange ?? 120;
            ctx.save();
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            if (axis === 'vertical') {
              ctx.moveTo(initX + elem.width / 2, initY + elem.height / 2);
              ctx.lineTo(initX + elem.width / 2, initY + elem.height / 2 + range);
            } else {
              ctx.moveTo(initX + elem.width / 2, initY + elem.height / 2);
              ctx.lineTo(initX + elem.width / 2 + range, initY + elem.height / 2);
            }
            ctx.stroke();
            ctx.restore();
            const drewSaw = drawWithPaperMonoSprite(
              ctx,
              `saw:${elem.id}`,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              8,
              Math.floor(animSec * 12),
              (octx) => {
                drawSawblade(
                  octx,
                  elem.x,
                  elem.y,
                  elem.width,
                  elem.height,
                  sb ? sb.spinAngle : animSec * 5,
                  elem.x,
                  elem.y,
                  'horizontal',
                  0,
                  false
                );
              }
            );
            if (!drewSaw) {
              drawSawblade(
                ctx,
                elem.x,
                elem.y,
                elem.width,
                elem.height,
                sb ? sb.spinAngle : animSec * 5,
                initX,
                initY,
                axis,
                range,
                false
              );
            }
            continue;
          }
          if (elem.type === 'blackhole') {
            const bhPad = 36;
            const drewBh = drawWithPaperMonoSprite(
              ctx,
              `bh:${elem.id}`,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              bhPad,
              Math.floor(animSec * 12),
              (octx) => {
                drawBlackHoleElement(octx, elem.x, elem.y, elem.width, elem.height, elem.blackHoleRadius ?? 160, animSec, false);
              }
            );
            if (!drewBh) {
              drawBlackHoleElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.blackHoleRadius ?? 160, animSec, false);
            }
            if (Math.random() < 0.16) {
              const ang = Math.random() * Math.PI * 2;
              const pullR = Math.max(40, Math.min(240, (elem.blackHoleRadius ?? 160) * 0.72));
              particles.push({
                x: elem.x + elem.width / 2 + Math.cos(ang) * pullR,
                y: elem.y + elem.height / 2 + Math.sin(ang) * pullR,
                vx: -Math.cos(ang) * 2.4,
                vy: -Math.sin(ang) * 2.4,
                color: Math.random() > 0.45 ? '#64748b' : '#1e293b',
                size: 1.8 + Math.random() * 1.5,
                alpha: 0.85,
                life: 0,
                maxLife: 22,
                shape: 'circle',
              });
            }
            continue;
          }
          if (elem.type === 'portal') {
            const portalLockRatio =
              activePortalLockId === elem.id
                ? Math.max(0.45, portalCooldown / 0.25)
                : portalCooldown > 0
                ? Math.min(1, portalCooldown / 0.25)
                : 0;
            drawPaperPortal(
              ctx,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              elem.portalChannel || 'A',
              animSec,
              portalLockRatio
            );
            continue;
          }
          if (elem.type === 'windfan') {
            const wDir = elem.windDir || 'up';
            const wRange = elem.windRange ?? 180;
            ctx.save();
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.45)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([8, 8]);
            const streamOffset = (animSec * 70) % 24;
            for (let wi = 0; wi < 3; wi++) {
              ctx.beginPath();
              if (wDir === 'up' || wDir === 'down') {
                const lx = elem.x + ((wi + 0.5) / 3) * elem.width;
                const sy = wDir === 'up' ? elem.y - streamOffset : elem.y + elem.height + streamOffset;
                const ey = wDir === 'up' ? elem.y - wRange : elem.y + elem.height + wRange;
                ctx.moveTo(lx, sy);
                ctx.lineTo(lx, ey);
              } else {
                const ly = elem.y + ((wi + 0.5) / 3) * elem.height;
                const sx = wDir === 'left' ? elem.x - streamOffset : elem.x + elem.width + streamOffset;
                const ex = wDir === 'left' ? elem.x - wRange : elem.x + elem.width + wRange;
                ctx.moveTo(sx, ly);
                ctx.lineTo(ex, ly);
              }
              ctx.stroke();
            }
            ctx.restore();
            drawWithPaperMonoSprite(
              ctx,
              `fan:${elem.id}`,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              4,
              Math.floor(animSec * 12),
              (octx) => {
                drawWindFan(octx, elem.x, elem.y, elem.width, elem.height, wDir, 0, animSec, true);
              }
            );
            continue;
          }
          if (elem.width > 340 || elem.height > 340) {
            // Large wide auxiliary element (e.g. wide conveyor, bridgeblock, laserbeam): native monochrome drawing
            ctx.save();
            if (elem.type === 'bridgeblock') {
              const solid = isBridgeBlockSolid(elem);
              ctx.fillStyle = solid ? '#cbd5e1' : 'rgba(226, 232, 240, 0.25)';
              ctx.strokeStyle = '#1e293b';
              ctx.lineWidth = 1.6;
              if (!solid) ctx.setLineDash([6, 4]);
              ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
              ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
            } else if (elem.type === 'conveyor') {
              ctx.fillStyle = '#e2e8f0';
              ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.8;
              ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
              const dirSign = elem.boostDir === 'left' ? -1 : 1;
              const offset = ((animSec * 45 * dirSign) % 24 + 24) % 24;
              ctx.strokeStyle = '#334155';
              for (let cx = elem.x + offset; cx < elem.x + elem.width - 6; cx += 24) {
                const midY = elem.y + elem.height / 2;
                ctx.beginPath();
                ctx.moveTo(cx - 4 * dirSign, midY - 4);
                ctx.lineTo(cx + 4 * dirSign, midY);
                ctx.lineTo(cx - 4 * dirSign, midY + 4);
                ctx.stroke();
              }
            } else if (elem.type === 'laserbeam') {
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
              ctx.fillStyle = '#f8fafc';
              ctx.fillRect(elem.x + 2, elem.y + elem.height * 0.28, Math.max(2, elem.width - 4), Math.max(2, elem.height * 0.44));
            } else {
              ctx.fillStyle = '#cbd5e1';
              ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.6;
              ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
            }
            ctx.restore();
            continue;
          }

          if (elem.type === 'shieldorb' && collectedShieldOrbs.has(elem.id)) continue;
          if (elem.type === 'key' && collectedKeyIds.has(elem.id)) continue;
          if (elem.type === 'lockeddoor' && unlockedDoorIds.has(elem.id) && !doorUnlockAnim.has(elem.id)) continue;
          if (elem.type === 'invisibilitytoken' && collectedInvisTokens.has(elem.id)) continue;

          const auxStatic =
            elem.type === 'lockeddoor' ||
            elem.type === 'switchblock' ||
            elem.type === 'bridgeblock' ||
            elem.type === 'chest';
          const auxStateSig =
            elem.type === 'beatblock'
              ? (isBeatBlockSolid(elem.beatColor, beatSec) ? '1' : '0')
              : elem.type === 'switchblock'
              ? (toggledSwitchColors.has(resolveBeatColor(elem.switchColor)) ? '1' : '0')
              : elem.type === 'bridgeblock'
              ? (isBridgeBlockSolid(elem) ? '1' : '0')
              : elem.type === 'chest'
              ? (openedChestIds.has(elem.id) ? '1' : '0')
              : elem.type === 'lockeddoor'
              ? (unlockedDoorIds.has(elem.id) ? 'u' : 'l')
              : elem.type === 'gravitypipe'
              ? (gravityPipeById.get(elem.id)?.collapsed ? 'c' : String(Math.round((gravityPipeById.get(elem.id)?.crackProgress || 0) * 5)))
              : elem.type === 'trapdoor'
              ? String(Math.round((trapdoorById.get(elem.id)?.openAngle || 0) * 10))
              : '';
          const auxKey = `aux:${elem.id}:${elem.type}:${Math.round(elem.width)}x${Math.round(elem.height)}:${auxStateSig}`;
          const auxBucket = auxStatic ? 0 : Math.floor(animSec * 12);

          drawWithPaperMonoSprite(
            ctx,
            auxKey,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            10,
            auxBucket,
            (octx) => {
              if (elem.type === 'gravitypipe') {
                const gpState = gravityPipeById.get(elem.id);
                if (gpState?.collapsed) {
                  octx.strokeStyle = '#64748b';
                  octx.lineWidth = 1.5;
                  octx.setLineDash([5, 5]);
                  octx.strokeRect(elem.x, elem.y, elem.width, elem.height);
                } else {
                  octx.fillStyle = '#94a3b8';
                  octx.fillRect(elem.x + 2, elem.y + 2, elem.width - 4, elem.height - 4);
                  octx.strokeStyle = '#0f172a';
                  octx.lineWidth = 1.6;
                  octx.strokeRect(elem.x + 2, elem.y + 2, elem.width - 4, elem.height - 4);
                }
              } else if (elem.type === 'trapdoor') {
                const openRatio = trapdoorById.get(elem.id)?.openAngle ?? 0;
                const halfW = elem.width / 2;
                const ang = openRatio * (Math.PI * 0.46);
                octx.save();
                octx.translate(elem.x + 2, elem.y + elem.height / 2);
                octx.rotate(-ang);
                octx.fillStyle = '#94a3b8';
                octx.fillRect(-2, -elem.height / 2, halfW, elem.height);
                octx.strokeStyle = '#0f172a';
                octx.lineWidth = 1.4;
                octx.strokeRect(-2, -elem.height / 2, halfW, elem.height);
                octx.restore();
                octx.save();
                octx.translate(elem.x + elem.width - 2, elem.y + elem.height / 2);
                octx.rotate(ang);
                octx.fillStyle = '#94a3b8';
                octx.fillRect(-halfW + 2, -elem.height / 2, halfW, elem.height);
                octx.strokeStyle = '#0f172a';
                octx.lineWidth = 1.4;
                octx.strokeRect(-halfW + 2, -elem.height / 2, halfW, elem.height);
                octx.restore();
              } else if (elem.type === 'conveyor') {
                drawConveyorBlock(octx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', animSec);
              } else if (elem.type === 'particleemitter') {
                drawParticleEmitterElement(octx, elem.x, elem.y, elem.width, elem.height, {
                  kind: elem.emitterKind || 'sparks',
                  dir: elem.emitterDir || 'up',
                  color: elem.emitterColor || getDefaultEmitterColor((elem.emitterKind || 'sparks') as ParticleEmitterKind),
                  animSec,
                  isEditor: false,
                });
              } else if (elem.type === 'dashring') {
                drawDashRing(octx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', animSec, dashRingCooldown > 0);
              } else if (elem.type === 'laserbeam') {
                drawLaserBeamBlock(octx, elem.x, elem.y, elem.width, elem.height, animSec, false);
              } else if (elem.type === 'shieldorb') {
                drawShieldOrb(octx, elem.x, elem.y, elem.width, elem.height, animSec);
              } else if (elem.type === 'cloudpad') {
                drawCloudPad(octx, elem.x, elem.y, elem.width, elem.height, animSec);
              } else if (elem.type === 'beatblock') {
                drawBeatBlock(octx, elem.x, elem.y, elem.width, elem.height, elem.beatColor, isBeatBlockSolid(elem.beatColor, beatSec), beatSec);
              } else if (elem.type === 'bouncewall') {
                drawBounceWall(octx, elem.x, elem.y, elem.width, elem.height, animSec, bounceWallFlash.get(elem.id) || 0);
              } else if (elem.type === 'boostpad') {
                drawBoostPad(octx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', animSec);
              } else if (elem.type === 'bumperorb') {
                drawBumperOrb(octx, elem.x, elem.y, elem.width, elem.height, animSec, bumperFlashMap.get(elem.id) || 0);
              } else if (elem.type === 'switchblock') {
                drawSwitchBlock(octx, elem.x, elem.y, elem.width, elem.height, elem.switchColor, toggledSwitchColors.has(resolveBeatColor(elem.switchColor)), animSec);
              } else if (elem.type === 'bridgeblock') {
                drawBridgeBlock(octx, elem.x, elem.y, elem.width, elem.height, elem.switchColor, isBridgeBlockSolid(elem), animSec);
              } else if (elem.type === 'spawner') {
                const spSt = spawnerStateMap.get(elem.id);
                const spMode = elem.spawnerMode || 'forever';
                const spMax = Math.max(1, Math.min(100, elem.spawnerMaxCount ?? 5));
                const spDur = Math.max(1, elem.spawnerDurationSec ?? 20);
                const spActive = spMode === 'forever' || !spSt || (spSt.spawnedCount < spMax && spSt.elapsedSec <= spDur);
                drawSpawnerBlock(octx, elem.x, elem.y, elem.width, elem.height, elem.spawnEnemyType || 'chaser', animSec, spActive);
              } else if (elem.type === 'key') {
                drawKeyElement(octx, elem.x, elem.y, elem.width, elem.height, elem.keyColor, animSec);
              } else if (elem.type === 'lockeddoor') {
                drawLockedDoorElement(octx, elem.x, elem.y, elem.width, elem.height, elem.keyColor, doorUnlockAnim.get(elem.id) || 0, animSec);
              } else if (elem.type === 'chest') {
                drawTreasureChest(octx, elem.x, elem.y, elem.width, elem.height, openedChestIds.has(elem.id), animSec, elem.chestCoins ?? 15);
              } else if (elem.type === 'portal') {
                drawPortalElement(octx, elem.x, elem.y, elem.width, elem.height, elem.portalChannel || 'A', animSec);
              } else if (elem.type === 'gravityflip') {
                drawGravityFlipElement(octx, elem.x, elem.y, elem.width, elem.height, elem.flipDirection || 'toggle', animSec);
              } else if (elem.type === 'scaleblock') {
                drawScaleBlock(octx, elem.x, elem.y, elem.width, elem.height, elem.scaleMode || 'grow', animSec);
              } else if (elem.type === 'invisibilitytoken') {
                drawInvisibilityToken(octx, elem.x, elem.y, elem.width, elem.height, elem.invisDurationSec ?? 8, animSec, false);
              }
            }
          );
          if (
            elem.type === 'conveyor' ||
            elem.type === 'beatblock' ||
            elem.type === 'bridgeblock' ||
            elem.type === 'bouncewall' ||
            elem.type === 'boostpad' ||
            elem.type === 'lockeddoor' ||
            elem.type === 'gravitypipe' ||
            elem.type === 'trapdoor' ||
            elem.type === 'spawner' ||
            elem.type === 'chest'
          ) {
            drawPaperContourOverlay(ctx, elem.x, elem.y, elem.width, elem.height, elem.id);
          }
          continue;
        }

        // Gravity Pipe
        if (elem.type === 'gravitypipe') {
          const gpState = gravityPipeById.get(elem.id);
          if (gpState?.collapsed) {
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
            ctx.restore();
          } else {
            const bend = gpState?.bendY || 0;
            const crack = gpState?.crackProgress || 0;
            const sx = gpState?.shakeX || 0;
            const sy = gpState?.shakeY || 0;
            const px = elem.x + sx;
            const py = elem.y + sy;
            const collarW = Math.min(12, elem.width * 0.14);
            const midX = px + elem.width / 2;

            ctx.save();
            const grad = ctx.createLinearGradient(0, py, 0, py + elem.height + bend);
            grad.addColorStop(0, crack > 0.35 ? '#cbd5e1' : '#94a3b8');
            grad.addColorStop(0.28, crack > 0.55 ? '#fed7aa' : '#cbd5e1');
            grad.addColorStop(0.68, crack > 0.55 ? '#9a3412' : '#475569');
            grad.addColorStop(1, '#1e293b');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(px + collarW * 0.5, py + 2);
            ctx.quadraticCurveTo(midX, py + 2 + bend * 1.15, px + elem.width - collarW * 0.5, py + 2);
            ctx.lineTo(px + elem.width - collarW * 0.5, py + elem.height - 2);
            ctx.quadraticCurveTo(midX, py + elem.height - 2 + bend * 1.15, px + collarW * 0.5, py + elem.height - 2);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.stroke();

            // Center seam ring follows the bend
            const ringY = py + bend * 0.65;
            ctx.fillStyle = crack > 0.4 ? '#7c2d12' : '#334155';
            ctx.fillRect(midX - 4, ringY, 8, elem.height);
            ctx.strokeRect(midX - 4, ringY, 8, elem.height);

            // Stress cracks when big player or too many enemies overload it
            if (crack > 0.05) {
              ctx.strokeStyle = crack > 0.65 ? '#ef4444' : '#f59e0b';
              ctx.lineWidth = 1.4 + crack * 1.2;
              ctx.beginPath();
              ctx.moveTo(midX - 10, ringY + 3);
              ctx.lineTo(midX - 16, ringY + elem.height * 0.45);
              ctx.lineTo(midX - 11, ringY + elem.height * 0.78);
              if (crack > 0.35) {
                ctx.moveTo(midX + 9, ringY + 4);
                ctx.lineTo(midX + 15, ringY + elem.height * 0.52);
                ctx.lineTo(midX + 11, ringY + elem.height - 3);
              }
              if (crack > 0.65) {
                ctx.moveTo(midX - 24, ringY + 6);
                ctx.lineTo(midX - 28, ringY + elem.height - 4);
                ctx.moveTo(midX + 24, ringY + 5);
                ctx.lineTo(midX + 29, ringY + elem.height - 5);
              }
              ctx.stroke();
            }

            // Pinned end collars
            ctx.fillStyle = '#334155';
            ctx.fillRect(px, py - 2, collarW, elem.height + 4);
            ctx.fillRect(px + elem.width - collarW, py - 2, collarW, elem.height + 4);
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1;
            ctx.strokeRect(px, py - 2, collarW, elem.height + 4);
            ctx.strokeRect(px + elem.width - collarW, py - 2, collarW, elem.height + 4);
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.arc(px + collarW / 2, py + 5, 1.5, 0, Math.PI * 2);
            ctx.arc(px + collarW / 2, py + elem.height - 5, 1.5, 0, Math.PI * 2);
            ctx.arc(px + elem.width - collarW / 2, py + 5, 1.5, 0, Math.PI * 2);
            ctx.arc(px + elem.width - collarW / 2, py + elem.height - 5, 1.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // Trapdoor
        if (elem.type === 'trapdoor') {
          const tdState = trapdoorById.get(elem.id);
          const openRatio = tdState?.openAngle ?? 0;
          const rattleY = tdState?.state === 'rattling' ? (Math.random() - 0.5) * 2.5 : 0;
          const angle = openRatio * (Math.PI * 0.46);
          const halfW = elem.width / 2;

          ctx.save();
          // Left leaf hinged at (elem.x, elem.y + elem.height/2)
          ctx.save();
          ctx.translate(elem.x + 2, elem.y + elem.height / 2 + rattleY);
          ctx.rotate(-angle);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-2, -elem.height / 2, halfW, elem.height);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(-2, -elem.height / 2, halfW, Math.min(4, elem.height * 0.3));
          ctx.strokeStyle = '#291002';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-2, -elem.height / 2, halfW, elem.height);
          ctx.restore();

          // Right leaf hinged at (elem.x + elem.width, elem.y + elem.height/2)
          ctx.save();
          ctx.translate(elem.x + elem.width - 2, elem.y + elem.height / 2 + rattleY);
          ctx.rotate(angle);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(-halfW + 2, -elem.height / 2, halfW, elem.height);
          ctx.fillStyle = '#b45309';
          ctx.fillRect(-halfW + 2, -elem.height / 2, halfW, Math.min(4, elem.height * 0.3));
          ctx.strokeStyle = '#291002';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-halfW + 2, -elem.height / 2, halfW, elem.height);
          ctx.restore();

          // Hinge pins
          ctx.fillStyle = '#94a3b8';
          ctx.beginPath();
          ctx.arc(elem.x + 5, elem.y + elem.height / 2, 2.5, 0, Math.PI * 2);
          ctx.arc(elem.x + elem.width - 5, elem.y + elem.height / 2, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Ice Block
        if (elem.type === 'ice') {
          if (elemIsPaper) {
            drawPaperIceOrGlassBlock(ctx, elem, true);
          } else {
            drawIceBlock(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
          }
        }

        // Extra Base Built-In Elements
        if (elem.type === 'conveyor') {
          drawConveyorBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', animSec);
        }
        if (elem.type === 'glassblock') {
          if (elemIsPaper) {
            drawPaperIceOrGlassBlock(ctx, elem, false);
          } else {
            drawGlassBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'metal') {
          if (elemIsPaper) {
            drawPaperMetalBlock(ctx, elem);
          } else {
            drawMetalBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'brick') {
          if (elemIsPaper) {
            drawPaperBrickBlock(ctx, elem);
          } else {
            drawBrickBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'wood') {
          if (elemIsPaper) {
            drawPaperWoodBlock(ctx, elem);
          } else {
            drawWoodBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'stone') {
          if (elemIsPaper) {
            drawPaperStoneBlock(ctx, elem);
          } else if (elemIsMoonLight) {
            drawMoonLightHillsStoneBlock(ctx, elem);
          } else {
            drawStoneBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'girder') {
          if (elemIsPaper) {
            drawPaperGirderBlock(ctx, elem);
          } else {
            drawGirderBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'scaffold') {
          if (elemIsPaper) {
            drawPaperScaffoldBlock(ctx, elem);
          } else {
            drawScaffoldBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'pillar') {
          if (elemIsPaper) {
            drawPaperPillarElement(ctx, elem);
          } else {
            drawPillarElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.color);
          }
        }
        if (elem.type === 'particleemitter' && elem.emitterHiddenInPlay === false) {
          drawParticleEmitterElement(ctx, elem.x, elem.y, elem.width, elem.height, {
            kind: elem.emitterKind || 'sparks',
            dir: elem.emitterDir || 'up',
            color: elem.emitterColor || getDefaultEmitterColor((elem.emitterKind || 'sparks') as ParticleEmitterKind),
            animSec,
            isEditor: false,
          });
        }
        if (elem.type === 'dashring') {
          drawDashRing(ctx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', animSec, dashRingCooldown > 0);
        }
        if (elem.type === 'laserbeam') {
          const wiredOff =
            logicWiringRt.wiredTargetIds.has(elem.id) &&
            evaluateLogicTargetSignal(logicWiringRt, elem);
          drawLaserBeamBlock(ctx, elem.x, elem.y, elem.width, elem.height, animSec, wiredOff);
        }
        if (elem.type === 'shieldorb' && !collectedShieldOrbs.has(elem.id)) {
          drawShieldOrb(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
        }
        if (elem.type === 'cloudpad') {
          drawCloudPad(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
        }

        // Slime Block
        if (elem.type === 'slime') {
          if (elemIsPaper) {
            drawPaperSlimeBlock(ctx, elem, animSec, slimeWobbleMap.get(elem.id)?.strength ?? 0);
          } else {
            drawSlimeBlock(
              ctx,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              elem.color,
              animSec,
              slimeWobbleMap.get(elem.id) || 0
            );
          }
        }

        // Beat Block
        if (elem.type === 'beatblock') {
          drawBeatBlock(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.beatColor,
            isBeatBlockSolid(elem.beatColor, beatSec),
            beatSec
          );
        }

        // Bounce Wall
        if (elem.type === 'bouncewall') {
          drawBounceWall(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            animSec,
            bounceWallFlash.get(elem.id) || 0
          );
        }

        // Boost Pad
        if (elem.type === 'boostpad') {
          drawBoostPad(ctx, elem.x, elem.y, elem.width, elem.height, elem.boostDir || 'right', animSec);
        }

        // Wind Fan
        if (elem.type === 'windfan') {
          drawWindFan(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.windDir || 'up',
            elem.windRange ?? 180,
            animSec,
            true
          );
        }

        // Bumper Orb
        if (elem.type === 'bumperorb') {
          drawBumperOrb(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            animSec,
            bumperFlashMap.get(elem.id) || 0
          );
        }

        // Floor Switch
        if (elem.type === 'switchblock') {
          drawSwitchBlock(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.switchColor,
            toggledSwitchColors.has(resolveBeatColor(elem.switchColor)),
            animSec
          );
        }

        // Logic Wiring & Puzzle Triggers
        if (
          elem.type === 'pressureplate' ||
          elem.type === 'lever' ||
          elem.type === 'logictimer' ||
          elem.type === 'logicgate'
        ) {
          drawLogicElement(ctx, elem, {
            timeSec: animSec,
            node: logicWiringRt.nodes.get(elem.id) || null,
            isEditor: false,
          });
        }

        // Bridge Block
        if (elem.type === 'bridgeblock') {
          drawBridgeBlock(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.switchColor,
            isBridgeBlockSolid(elem),
            animSec
          );
        }

        // Enemy Spawner
        if (elem.type === 'spawner') {
          const spSt = spawnerStateMap.get(elem.id);
          const spMode = elem.spawnerMode || 'forever';
          const spMax = Math.max(1, Math.min(100, elem.spawnerMaxCount ?? 5));
          const spDur = Math.max(1, elem.spawnerDurationSec ?? 20);
          const spActive =
            spMode === 'forever' ||
            !spSt ||
            (spSt.spawnedCount < spMax && spSt.elapsedSec <= spDur);
          drawSpawnerBlock(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.spawnEnemyType || 'chaser',
            animSec,
            spActive
          );
        }

        // Moving Sawblade
        if (elem.type === 'sawblade') {
          const sb = sawbladeById.get(elem.id);
          drawSawblade(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            sb ? sb.spinAngle : animSec * 5,
            sb ? sb.initialX : elem.x,
            sb ? sb.initialY : elem.y,
            elem.moveAxis || 'horizontal',
            elem.moveRange ?? 120,
            true
          );
        }

        // Black Hole
        if (elem.type === 'blackhole') {
          drawBlackHoleElement(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.blackHoleRadius ?? 160,
            animSec,
            false
          );
          if (Math.random() < 0.22) {
            const ang = Math.random() * Math.PI * 2;
            const pullR = Math.max(40, Math.min(260, (elem.blackHoleRadius ?? 160) * 0.72));
            const sx = elem.x + elem.width / 2 + Math.cos(ang) * pullR;
            const sy = elem.y + elem.height / 2 + Math.sin(ang) * pullR;
            particles.push({
              x: sx,
              y: sy,
              vx: -Math.cos(ang) * 2.4,
              vy: -Math.sin(ang) * 2.4,
              color: Math.random() > 0.45 ? '#c084fc' : '#38bdf8',
              size: 1.8 + Math.random() * 1.6,
              alpha: 0.85,
              life: 0,
              maxLife: 24,
              shape: 'circle',
            });
          }
        }

        // Collectible Key
        if (elem.type === 'key' && !collectedKeyIds.has(elem.id)) {
          drawKeyElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.keyColor, animSec);
        }

        // Locked Door
        if (elem.type === 'lockeddoor') {
          if (!unlockedDoorIds.has(elem.id)) {
            drawLockedDoorElement(
              ctx,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              elem.keyColor,
              0,
              animSec
            );
          } else if (doorUnlockAnim.has(elem.id)) {
            drawLockedDoorElement(
              ctx,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              elem.keyColor,
              doorUnlockAnim.get(elem.id) || 0,
              animSec
            );
          }
        }

        // Base-Game Door
        if (elem.type === 'door') {
          drawDoorElement(
            ctx,
            elem,
            openedDoorIds.has(elem.id),
            nearbyInteractionRef.current?.elemId === elem.id
          );
        }

        // Cubio NPC (cubio-v3 powered)
        if (elem.type === 'cubio_npc') {
          const st = npcRuntimeState.get(elem.id);
          drawCubioNpcElement(ctx, elem.x, elem.y, elem.width, elem.height, {
            color: elem.npcColor || elem.color,
            name: elem.npcName,
            facing: st?.dir ?? 1,
            timeSec: animSec,
            isNear: nearbyInteractionRef.current?.elemId === elem.id,
            isMoving: Boolean(st?.isMoving),
          });
        }

        // AI NPC Vehicles
        if (
          elem.type === 'npc_car' ||
          elem.type === 'car_truck' ||
          elem.type === 'car_sportscar' ||
          elem.type === 'car_bus'
        ) {
          const st = vehicleRuntimeState.get(elem.id);
          const vDir: 'left' | 'right' = (st?.dir ?? 1) === -1 ? 'left' : 'right';
          drawVehicleElement(
            ctx,
            elem.type,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            vDir,
            elem.vehicleColor || elem.color,
            st?.wheelPhase ?? 0
          );
        }

        // Placed Train Track Path
        if (elem.type === 'car_train_track') {
          drawTrainTrackElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.color || '#64748b');
        }

        // High-Speed Train Obstacle & Crossing Track
        if (elem.type === 'car_train') {
          const st = vehicleRuntimeState.get(elem.id);
          const initX = st?.initialX ?? elem.x;
          const initY = st?.initialY ?? elem.y;
          const hasExplicitTracks = getAttachedTracksForTrain(elem, initX, initY).length > 0;
          if (!hasExplicitTracks) {
            const sweepHalf = Math.max(220, (elem.patrolRange ?? 700) * 0.5);
            const trackLeft = initX - sweepHalf;
            const trackRight = initX + sweepHalf;
            const railY = elem.y + elem.height - 4;
            ctx.save();
            ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
            for (let tx = trackLeft; tx < trackRight; tx += 22) {
              ctx.fillRect(tx, railY + 2, 10, 4);
            }
            ctx.fillStyle = '#cbd5e1';
            ctx.fillRect(trackLeft, railY, trackRight - trackLeft, 3);
            ctx.restore();
          }

          ctx.save();
          const isWarn = st?.trainPhase === 'warning' || st?.trainPhase === 'active';
          const flashOn = isWarn && Math.floor(animSec * 8) % 2 === 0;
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(initX - 3, initY + elem.height - 44, 6, 44);
          ctx.fillStyle = flashOn ? '#ef4444' : isWarn ? '#7f1d1d' : '#475569';
          ctx.beginPath();
          ctx.arc(initX, initY + elem.height - 44, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (st?.trainPhase === 'active') {
            const tDir: 'left' | 'right' = st.dir === -1 ? 'left' : 'right';
            drawTrainElement(
              ctx,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              tDir,
              elem.vehicleColor || elem.color || '#dc2626',
              elem.trainCars ?? 2,
              st.wheelPhase,
              flashOn
            );
          }
        }

        // Cubio Expansion Pack Powerups
        if (
          elem.type === 'exp_giant_3x' ||
          ((elem.type === 'exp_enemy_morph' ||
            elem.type === 'exp_magnet' ||
            elem.type === 'exp_slowmo' ||
            elem.type === 'exp_phase') &&
            !collectedExpansionTokens.has(elem.id))
        ) {
          drawExpansionElement(ctx, elem.type, elem.x, elem.y, elem.width, elem.height, animSec, {
            morphEnemyType: elem.morphEnemyType,
            activeCooldown: elem.type === 'exp_giant_3x' && playerScale === 3,
          });
        }

        // Cubio Expansion Pack Fun Blocks
        if (
          elem.type === 'exp_rainbow_bounce' ||
          elem.type === 'exp_surprise_box' ||
          elem.type === 'exp_turbo_ice' ||
          elem.type === 'exp_zero_g_zone'
        ) {
          drawExpansionFunBlock(ctx, elem.type, elem.x, elem.y, elem.width, elem.height, animSec, {
            opened: openedSurpriseBoxes.has(elem.id),
          });
        }

        // Treasure Chest
        if (elem.type === 'chest') {
          drawTreasureChest(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            openedChestIds.has(elem.id),
            animSec,
            elem.chestCoins ?? 15
          );
        }

        // Portal
        if (elem.type === 'portal') {
          const portalLockRatio =
            activePortalLockId === elem.id
              ? Math.max(0.45, portalCooldown / 0.25)
              : portalCooldown > 0
              ? Math.min(1, portalCooldown / 0.25)
              : 0;
          drawPortalElement(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.portalChannel || 'A',
            animSec,
            portalLockRatio
          );
        }

        // Gravity Flip Block
        if (elem.type === 'gravityflip') {
          drawGravityFlipElement(ctx, elem.x, elem.y, elem.width, elem.height, elem.flipDirection || 'toggle', animSec);
        }

        // Scale Block
        if (elem.type === 'scaleblock') {
          drawScaleBlock(ctx, elem.x, elem.y, elem.width, elem.height, elem.scaleMode || 'grow', animSec);
        }

        // Invisibility Token
        if (elem.type === 'invisibilitytoken' && !collectedInvisTokens.has(elem.id)) {
          drawInvisibilityToken(
            ctx,
            elem.x,
            elem.y,
            elem.width,
            elem.height,
            elem.invisDurationSec ?? 8,
            animSec,
            false
          );
        }

        // Spikes
        if (elem.type === 'spike') {
          if (elemIsRetro) {
            drawRetroSpikes(ctx, elem);
          } else if (elemIsPaper) {
            drawPaperSpikes(ctx, elem);
          } else {
          const dir = elem.spikeDir || 'up';
          const spikeCount = Math.max(1, Math.round(dir === 'up' || dir === 'down' ? elem.width / 16 : elem.height / 16));
          const step = (dir === 'up' || dir === 'down' ? elem.width : elem.height) / spikeCount;

          ctx.fillStyle = '#cbd5e1';
          ctx.strokeStyle = elemIsMoonLight ? MOON_LIGHT_HILLS_OUTLINE : '#334155';
          ctx.lineWidth = elemIsMoonLight ? 2.2 : 1.5;

          for (let i = 0; i < spikeCount; i++) {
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
            ctx.stroke();

            // Blood/danger tip accent
            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            if (dir === 'up') {
              const sx = elem.x + i * step;
              ctx.moveTo(sx + step * 0.35, elem.y + elem.height * 0.3);
              ctx.lineTo(sx + step / 2, elem.y);
              ctx.lineTo(sx + step * 0.65, elem.y + elem.height * 0.3);
            }
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#cbd5e1';
          }
          }
        }

        // Lava
        if (elem.type === 'lava') {
          if (elemIsRetro) {
            drawRetroLavaZone(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
          } else if (elemIsPaper) {
            drawPaperLavaZone(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
          } else {
            const lavaPal = getLavaPalette(elem.color);
            const lavaGrad = ctx.createLinearGradient(elem.x, elem.y, elem.x, elem.y + elem.height);
            lavaGrad.addColorStop(0, lavaPal.top);
            lavaGrad.addColorStop(0.3, lavaPal.mid);
            lavaGrad.addColorStop(1, lavaPal.bottom);
            ctx.fillStyle = lavaGrad;
            ctx.fillRect(elem.x, elem.y, elem.width, elem.height);

            // Animated boiling wavy surface
            const time = animSec * 5;
            ctx.fillStyle = lavaPal.surface;
            ctx.beginPath();
            ctx.moveTo(elem.x, elem.y);
            for (let lx = 0; lx <= elem.width; lx += 12) {
              const waveY = elem.y + Math.sin(lx * 0.08 + time) * 3;
              ctx.lineTo(elem.x + lx, waveY);
            }
            ctx.lineTo(elem.x + elem.width, elem.y + 6);
            ctx.lineTo(elem.x, elem.y + 6);
            ctx.closePath();
            ctx.fill();
            if (elemIsMoonLight) {
              ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
              ctx.lineWidth = 2.2;
              ctx.strokeRect(elem.x, elem.y, elem.width, elem.height);
            }
          }
        }

        // Springs
        if (elem.type === 'spring') {
          if (elemIsRetro) {
            drawRetroSpring(ctx, elem);
          } else if (elemIsPaper) {
            drawPaperSpring(ctx, elem);
          } else {
            // Metal base plate
            ctx.fillStyle = '#475569';
            ctx.fillRect(elem.x + 2, elem.y + elem.height - 6, elem.width - 4, 6);
            if (elemIsMoonLight) {
              ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
              ctx.lineWidth = 2;
              ctx.strokeRect(elem.x + 2, elem.y + elem.height - 6, elem.width - 4, 6);
            }

            // Coiled spring
            ctx.strokeStyle = elemIsMoonLight ? MOON_LIGHT_HILLS_OUTLINE : '#e2e8f0';
            ctx.lineWidth = elemIsMoonLight ? 5 : 3;
            ctx.beginPath();
            ctx.moveTo(elem.x + 8, elem.y + elem.height - 6);
            ctx.lineTo(elem.x + elem.width - 8, elem.y + elem.height - 12);
            ctx.lineTo(elem.x + 8, elem.y + elem.height - 18);
            ctx.lineTo(elem.x + elem.width - 8, elem.y + 8);
            ctx.stroke();
            if (elemIsMoonLight) {
              ctx.strokeStyle = '#e2e8f0';
              ctx.lineWidth = 2.2;
              ctx.stroke();
            }

            // Red bouncy pad top
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(elem.x + 4, elem.y + 2, elem.width - 8, 8);
            if (elemIsMoonLight) {
              ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
              ctx.lineWidth = 2;
              ctx.strokeRect(elem.x + 4, elem.y + 2, elem.width - 8, 8);
            }
          }
        }

        // Coins (Rotating Star)
        if (elem.type === 'coin' && !collectedCoins.has(elem.id)) {
          if (elemIsRetro) {
            drawRetroCoin(ctx, elem, animSec);
          } else if (elemIsPaper) {
            drawPaperCoin(ctx, elem, animSec);
          } else {
          const coinPhase = (performance.now() * 0.004) % (Math.PI * 2);
          const cx = elem.x + elem.width / 2;
          const cy = elem.y + elem.height / 2 + Math.sin(coinPhase * 2) * 3;
          const scaleX = Math.abs(Math.cos(coinPhase));

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(scaleX, 1);

          ctx.fillStyle = '#eab308';
          ctx.beginPath();
          ctx.arc(0, 0, elem.width / 2, 0, Math.PI * 2);
          ctx.fill();
          if (elemIsMoonLight) {
            ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }

          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(0, 0, elem.width / 2 - 3, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ca8a04';
          ctx.beginPath();
          for (let s = 0; s < 5; s++) {
            const rot = (Math.PI / 5) * (s * 2);
            const innerRot = (Math.PI / 5) * (s * 2 + 1);
            const ox = Math.cos(rot - Math.PI / 2) * 5;
            const oy = Math.sin(rot - Math.PI / 2) * 5;
            const ix = Math.cos(innerRot - Math.PI / 2) * 2.5;
            const iy = Math.sin(innerRot - Math.PI / 2) * 2.5;
            if (s === 0) ctx.moveTo(ox, oy);
            else ctx.lineTo(ox, oy);
            ctx.lineTo(ix, iy);
          }
          ctx.closePath();
          ctx.fill();

          ctx.restore();
          }
        }

        // Big Star Coins
        if (elem.type === 'starcoin' && !collectedStarCoins.has(elem.id)) {
          const starNum = orderedStarCoinIds.indexOf(elem.id);
          const drawStar = (tCtx: CanvasRenderingContext2D) => {
            drawStarCoin(
              tCtx,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              animSec,
              starNum >= 0 ? starNum + 1 : undefined
            );
          };
          if (elemIsRetro) {
            const drewRetroStar = drawWithRetroPixelSprite(
              ctx,
              `rstar:${elem.id}:${starNum}`,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              6,
              Math.floor(animSec * 10),
              drawStar
            );
            if (!drewRetroStar) drawStar(ctx);
          } else if (elemIsPaper) {
            const drewStar = drawWithPaperMonoSprite(
              ctx,
              `star:${elem.id}:${starNum}`,
              elem.x,
              elem.y,
              elem.width,
              elem.height,
              8,
              Math.floor(animSec * 12),
              drawStar
            );
            if (!drewStar) drawStar(ctx);
          } else {
            drawStar(ctx);
          }
        }

        // Checkpoint Flag (hidden/locked style in hardcore mode)
        if (elem.type === 'checkpoint') {
          const isReached = reachedCheckpoints.has(elem.id);
          if (elemIsRetro) {
            drawRetroCheckpoint(ctx, elem, isReached);
          } else if (elemIsPaper) {
            drawPaperCheckpoint(ctx, elem, isReached);
          } else {
            ctx.fillStyle = activeGameMode === 'hardcore' ? '#475569' : '#64748b';
            ctx.fillRect(elem.x + 6, elem.y, 4, elem.height);
            ctx.fillStyle =
              activeGameMode === 'hardcore' ? '#334155' : isReached ? '#22c55e' : '#94a3b8';
            ctx.beginPath();
            ctx.moveTo(elem.x + 10, elem.y + 4);
            ctx.lineTo(elem.x + elem.width, elem.y + 16);
            ctx.lineTo(elem.x + 10, elem.y + 28);
            ctx.closePath();
            ctx.fill();
          }
        }

        // Checkered Flag (Or Coin Vault in coin_hunt mode) / Explicit Coin Vault
        if (elem.type === 'flag' || elem.type === 'coinvault') {
          const isVault = elem.type === 'coinvault' || activeGameMode === 'coin_hunt';
          if (isVault) {
            const vx = elem.type === 'flag' ? elem.x - 4 : elem.x;
            const vy = elem.type === 'flag' ? elem.y + elem.height - 64 : elem.y;
            const vw = elem.type === 'flag' ? 48 : elem.width;
            const vh = elem.type === 'flag' ? 64 : elem.height;
            const vaultOpen = coinCount === 0 || collectedCoins.size >= coinCount;
            const drawVault = (tCtx: CanvasRenderingContext2D) => {
              drawCoinVault(
                tCtx,
                vx,
                vy,
                vw,
                vh,
                collectedCoins.size,
                coinCount,
                vaultOpen,
                animSec
              );
            };
            if (elemIsRetro) {
              const drewRV = drawWithRetroPixelSprite(
                ctx,
                `rvault:${elem.id}:${collectedCoins.size}:${vaultOpen ? 1 : 0}`,
                vx,
                vy,
                vw,
                vh,
                6,
                Math.floor(animSec * 8),
                drawVault
              );
              if (!drewRV) drawVault(ctx);
            } else if (elemIsPaper) {
              const drewV = drawWithPaperMonoSprite(
                ctx,
                `vault:${elem.id}:${collectedCoins.size}:${vaultOpen ? 1 : 0}`,
                vx,
                vy,
                vw,
                vh,
                8,
                Math.floor(animSec * 8),
                drawVault
              );
              if (!drewV) drawVault(ctx);
            } else {
              drawVault(ctx);
            }
          } else if (elemIsRetro) {
            drawRetroGoalStand(ctx, elem, animSec);
          } else if (elemIsPaper) {
            drawPaperGoalStand(ctx, elem, animSec);
          } else {
            // Silver flagpole
            ctx.fillStyle = '#e2e8f0';
            ctx.fillRect(elem.x + 4, elem.y, 5, elem.height);
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(elem.x + 6.5, elem.y, 6, 0, Math.PI * 2);
            ctx.fill();

            // Checkered Flag Banner waving
            const fw = elem.width - 8;
            const fh = 36;
            const fx = elem.x + 9;
            const fy = elem.y + 6;

            // Draw Checkered Grid
            const cols = 5;
            const rows = 3;
            const cellW = fw / cols;
            const cellH = fh / rows;

            for (let r = 0; r < rows; r++) {
              for (let c = 0; c < cols; c++) {
                ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
                ctx.fillRect(fx + c * cellW, fy + r * cellH, cellW, cellH);
              }
            }
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(fx, fy, fw, fh);
          }
        }

        // Floating Text Prop (Pass-through)
        if (elem.type === 'text') {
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
          ctx.shadowBlur = 5;
          ctx.fillText(content, 0, 0);
          ctx.restore();
        }

        // Arrow Prop (Pass-through)
        if (elem.type === 'arrow') {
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
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.restore();
        }

        // Theme-Adaptive Pass-through Props (Trees, Bushes, Flowers, Rocks, Lanterns, Fences, Signposts)
        if (isAdaptivePropType(elem.type)) {
          const propPal =
            singleThemePal ||
            getThemePaletteAtX(
              theme,
              activeCustomTheme,
              liveMap.themeZones,
              elem.x + elem.width * 0.5,
              addonThemes
            );
          drawAdaptiveProp(ctx, elem, propPal, animSec);
        }
      }

      // Render decorative Halloween pumpkins and glowing jack-o'-lanterns on top of grass in Halloween zones (pass-through)
      if (hasThemeZones || singleThemePal?.name === 'Halloween') {
        const pulse = performance.now() * 0.003;
        for (const elem of elements) {
          if (elem.type === 'grass' && isElemInViewport(elem)) {
            const grassPal =
              singleThemePal ||
              getThemePaletteAtX(
                theme,
                activeCustomTheme,
                liveMap.themeZones,
                elem.x + elem.width * 0.5,
                addonThemes
              );
            if (grassPal.name === 'Halloween') {
              const decors = getGrassHalloweenDecorations(elem);
              for (const dec of decors) {
                if (dec.type === 'jackolantern') {
                  drawJackOLantern(ctx, dec.x, dec.y, 24, pulse + dec.x * 0.05);
                } else {
                  drawPumpkin(ctx, dec.x, dec.y, 22);
                }
              }
            }
          }
        }
      }

      // Also render any specifically placed pumpkins, jack-o'-lanterns, Christmas, Thanksgiving, or custom props
      const decorPulse = performance.now() * 0.003;
      for (const elem of elements) {
        const t = elem.type;
        const isDecorOrHoliday =
          t === 'pumpkin' ||
          t === 'jackolantern' ||
          t === 'ghostlantern' ||
          t === 'cauldron' ||
          t === 'snowman' ||
          t === 'christmastree' ||
          t === 'candycane' ||
          t === 'present' ||
          t === 'turkey' ||
          t === 'cornucopia' ||
          t === 'haybale' ||
          t === 'pumpkinpie' ||
          t === 'cherryblossom' ||
          t === 'bunny' ||
          t === 'rainbowegg' ||
          t === 'picnicbasket' ||
          t === 'mapletree' ||
          t === 'leafpile' ||
          t === 'acorn' ||
          t === 'scarecrow' ||
          t === 'balloon' ||
          t === 'bdaycake' ||
          t === 'partystar' ||
          t === 'giftbanner';
        if (isDecorOrHoliday && isElemInViewport(elem)) {
          if (
            (t === 'present' || t === 'pumpkinpie' || t === 'rainbowegg' || t === 'acorn' || t === 'partystar') &&
            collectedCoins.has(elem.id)
          ) {
            continue;
          }
          const propPaper = isPaperAtX(elem.x + elem.width * 0.5);
          const propRetro = isRetroAtX(elem.x + elem.width * 0.5);
          if (propRetro) {
            drawRetroCustomBlock(ctx, elem, { animSec });
            continue;
          }
          const renderDecor = (tCtx: CanvasRenderingContext2D) => {
            if (t === 'pumpkin') {
              drawPumpkin(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
              if (elem.christmasVariant) drawSantaHatOverlay(tCtx, elem.x + elem.width / 2, elem.y, elem.width);
            } else if (t === 'jackolantern') {
              drawJackOLantern(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, decorPulse);
              if (elem.christmasVariant) drawSantaHatOverlay(tCtx, elem.x + elem.width / 2, elem.y, elem.width);
            } else if (t === 'ghostlantern') {
              drawGhostLantern(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, decorPulse);
            } else if (t === 'cauldron') {
              drawCauldron(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, decorPulse);
            } else if (t === 'snowman') {
              drawSnowman(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
              if (elem.christmasVariant) drawSantaHatOverlay(tCtx, elem.x + elem.width / 2, elem.y, elem.width);
            } else if (t === 'christmastree') {
              drawChristmasTree(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width * 1.25);
            } else if (t === 'candycane') {
              drawCandyCane(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.height || 36);
            } else if (t === 'present') {
              const py = elem.y + elem.height + Math.sin(decorPulse) * 2;
              drawChristmasPresent(tCtx, elem.x + elem.width / 2, py, elem.width);
            } else if (t === 'turkey') {
              drawTurkey(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
              if (elem.christmasVariant) drawSantaHatOverlay(tCtx, elem.x + elem.width / 2, elem.y, elem.width);
            } else if (t === 'cornucopia') {
              drawCornucopia(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width);
              if (elem.christmasVariant) drawSantaHatOverlay(tCtx, elem.x + elem.width / 2, elem.y, elem.width);
            } else if (t === 'haybale') {
              drawHayBale(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
              if (elem.christmasVariant) drawSantaHatOverlay(tCtx, elem.x + elem.width / 2, elem.y, elem.width);
            } else if (t === 'pumpkinpie') {
              const py = elem.y + elem.height + Math.sin(decorPulse) * 2;
              drawPumpkinPie(tCtx, elem.x + elem.width / 2, py, elem.width);
              if (elem.christmasVariant) drawSantaHatOverlay(tCtx, elem.x + elem.width / 2, py - elem.height, elem.width);
            } else if (t === 'cherryblossom') {
              drawCherryBlossom(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
            } else if (t === 'bunny') {
              drawBunny(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, decorPulse);
            } else if (t === 'rainbowegg') {
              drawRainbowEgg(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, decorPulse);
            } else if (t === 'picnicbasket') {
              drawPicnicBasket(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
            } else if (t === 'mapletree') {
              drawMapleTree(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
            } else if (t === 'leafpile') {
              drawLeafPile(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
            } else if (t === 'acorn') {
              drawAcorn(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, decorPulse);
            } else if (t === 'scarecrow') {
              drawScarecrow(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
            } else if (t === 'balloon') {
              drawBalloon(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height, decorPulse);
            } else if (t === 'bdaycake') {
              drawBdayCake(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height, decorPulse);
            } else if (t === 'partystar') {
              drawPartyStar(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, decorPulse);
            } else if (t === 'giftbanner') {
              drawGiftBanner(tCtx, elem.x + elem.width / 2, elem.y + elem.height, elem.width, elem.height);
            }
          };
          if (propPaper) {
            const dAnim =
              t === 'jackolantern' ||
              t === 'ghostlantern' ||
              t === 'cauldron' ||
              t === 'present' ||
              t === 'pumpkinpie' ||
              t === 'bunny' ||
              t === 'rainbowegg' ||
              t === 'acorn' ||
              t === 'balloon' ||
              t === 'bdaycake' ||
              t === 'partystar';
            const drewDecor = drawWithPaperMonoSprite(
              ctx,
              `decor:${elem.id}:${elem.christmasVariant ? 1 : 0}`,
              elem.x - elem.width * 0.2,
              elem.y - elem.height * 0.25,
              elem.width * 1.4,
              elem.height * 1.35,
              8,
              dAnim ? Math.floor(animSec * 10) : 0,
              renderDecor
            );
            if (!drewDecor) renderDecor(ctx);
          } else {
            renderDecor(ctx);
          }
        }

        if (elem.customImg && isElemInViewport(elem)) {
          if (elem.behavior === 'coin' && collectedCoins.has(elem.id)) continue;
          const pluginInst = pluginInstanceById.get(elem.id);
          if (pluginInst && !pluginInst.visible) continue;
          const addonPaper = isPaperAtX(elem.x + elem.width * 0.5);
          const hasPluginTransform =
            pluginInst &&
            (pluginInst.rotationStyle === 'all around'
              ? Math.abs(pluginInst.directionDeg - 90) > 0.1
              : pluginInst.rotationStyle === 'left-right' && ((pluginInst.directionDeg % 360) + 360) % 360 >= 180);
          ctx.save();
          if (hasPluginTransform && pluginInst) {
            ctx.translate(elem.x + elem.width / 2, elem.y + elem.height / 2);
            if (pluginInst.rotationStyle === 'all around') {
              ctx.rotate(((pluginInst.directionDeg - 90) * Math.PI) / 180);
            } else if (pluginInst.rotationStyle === 'left-right') {
              ctx.scale(-1, 1);
            }
            ctx.translate(-(elem.x + elem.width / 2), -(elem.y + elem.height / 2));
          }
          try {
            const img = getCachedImage(elem.customImg);
            if (img.complete && img.naturalWidth > 0) {
              if (addonPaper) {
                const drewCImg = drawWithPaperMonoSprite(
                  ctx,
                  `cimg:${elem.id}`,
                  elem.x,
                  elem.y,
                  elem.width,
                  elem.height,
                  4,
                  0,
                  (octx) => {
                    octx.drawImage(img, elem.x, elem.y, elem.width, elem.height);
                  }
                );
                if (!drewCImg) {
                  ctx.drawImage(img, elem.x, elem.y, elem.width, elem.height);
                }
              } else {
                ctx.drawImage(img, elem.x, elem.y, elem.width, elem.height);
              }
            } else {
              ctx.fillStyle = addonPaper ? '#cbd5e1' : elem.pluginId ? '#38bdf8' : '#a855f7';
              ctx.fillRect(elem.x, elem.y, elem.width, elem.height);
            }
          } catch {}
          if (addonPaper) {
            drawPaperContourOverlay(ctx, elem.x, elem.y, elem.width, elem.height, elem.id);
          }
          ctx.restore();
        }
      }

      // Render Enemies (Chaser, Hopper, Flyer, Turret, Spikeball) & Projectiles
      for (const enemy of runtimeEnemies) {
        if (enemy.isSquished && enemy.squishTimer <= 0) continue;
        if (
          enemy.kind !== 'boss' &&
          (enemy.x + enemy.width < viewLeft - 120 ||
            enemy.x > viewRight + 120 ||
            enemy.y + enemy.height < viewTop - 120 ||
            enemy.y > viewBottom + 120)
        ) {
          continue;
        }
        const squishRatio = enemy.isSquished ? Math.max(0.15, enemy.squishTimer / 45) : 1;
        const enemyIsPaper = isPaperAtX(enemy.x + enemy.width * 0.5);
        const enemyIsRetro = isRetroAtX(enemy.x + enemy.width * 0.5);
        const enemySourceElem = elementById.get(enemy.id);

        const renderEnemyBody = (tCtx: CanvasRenderingContext2D) => {
          if (enemy.kind === 'chaser') {
            drawChaserEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.facing,
              enemy.isAlert,
              enemy.isSquished,
              squishRatio,
              enemy.walkTimer
            );
          } else if (enemy.kind === 'hopper') {
            drawHopperEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.facing,
              !enemy.isGrounded,
              enemy.isSquished,
              squishRatio,
              animSec
            );
          } else if (enemy.kind === 'flyer') {
            drawFlyerEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.facing,
              enemy.isAlert,
              enemy.isSquished,
              squishRatio,
              animSec
            );
          } else if (enemy.kind === 'turret') {
            const isCharging = enemy.isAlert && enemy.fireCooldownMs < 350;
            drawTurretEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.aimAngle,
              isCharging,
              enemy.isSquished,
              squishRatio
            );
          } else if (enemy.kind === 'shieldguard') {
            drawShieldGuardEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.facing,
              enemy.isAlert,
              enemy.isSquished,
              squishRatio,
              enemy.walkTimer,
              enemy.guardShieldFlashMs || 0
            );
          } else if (enemy.kind === 'spider') {
            drawSpiderEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.spiderState || 'ceiling_hidden',
              enemy.spiderCeilingY ?? enemy.initialY,
              animSec,
              enemy.isSquished,
              squishRatio,
              enemy.isAlert
            );
          } else if (enemy.kind === 'spikeball') {
            drawSpikeballEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.spinAngle
            );
          } else if (enemy.kind === 'boss') {
            if (enemy.bossSlamPhase === 'windup' || enemy.bossSlamPhase === 'slamming') {
              const pulse = 0.5 + 0.5 * Math.sin(animSec * 28);
              const bx = enemy.x + enemy.width / 2;
              const by = enemy.y + enemy.height;
              tCtx.save();
              tCtx.strokeStyle =
                enemy.bossSlamPhase === 'slamming'
                  ? 'rgba(239, 68, 68, 0.92)'
                  : `rgba(249, 115, 22, ${(0.45 + pulse * 0.45).toFixed(2)})`;
              tCtx.lineWidth = enemy.bossSlamPhase === 'slamming' ? 4 : 3;
              tCtx.beginPath();
              tCtx.ellipse(bx, by - 2, enemy.width * (0.58 + pulse * 0.25), 9, 0, 0, Math.PI * 2);
              tCtx.stroke();
              if (!simplifyDetail && !lowRamRef.current) {
                tCtx.fillStyle = `rgba(239, 68, 68, ${(0.12 + pulse * 0.14).toFixed(2)})`;
                tCtx.beginPath();
                tCtx.arc(bx, enemy.y + enemy.height / 2, enemy.width * 0.72, 0, Math.PI * 2);
                tCtx.fill();
              }
              tCtx.restore();
            }
            if (enemyIsRetro || enemy.bossVariant) {
              drawRetroUniqueBoss(
                tCtx,
                enemy.bossVariant,
                enemy.x,
                enemy.y,
                enemy.width,
                enemy.height,
                animSec,
                enemy.hp,
                enemy.maxHp,
                enemy.facing === 'right' ? 1 : -1,
                enemy.hasKey,
                enemy.bossTitle
              );
            } else {
              drawBossEnemy(
                tCtx,
                enemy.x,
                enemy.y,
                enemy.width,
                enemy.height,
                animSec,
                enemy.hp,
                enemy.maxHp,
                enemy.facing === 'right' ? 1 : -1,
                enemy.hasKey
              );
            }
          } else if (enemy.kind === 'dragonegg') {
            const hatchProg = Math.min(
              1,
              (enemy.dragonTimerSec ?? 0) / Math.max(0.5, enemy.dragonHatchSec ?? 4)
            );
            drawDragonEggEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              hatchProg,
              enemy.dragonPreferredBreath || 'random',
              animSec
            );
          } else if (enemy.kind === 'dragon') {
            drawDragonEnemy(
              tCtx,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              enemy.facing,
              enemy.dragonBreath || 'fire',
              enemy.isAlert,
              enemy.isSquished,
              squishRatio,
              animSec
            );
          }

          if (enemySourceElem?.christmasVariant && !enemy.isSquished) {
            drawSantaHatOverlay(tCtx, enemy.x + enemy.width / 2, enemy.y, enemy.width);
          }
        };

        if (enemyIsRetro) {
          if (enemy.kind === 'boss') {
            renderEnemyBody(ctx);
          } else {
            const enKey = `retro_en:${enemy.id}:${enemy.kind}:${enemy.facing}:${enemy.isSquished ? 1 : 0}:${enemy.isAlert ? 1 : 0}`;
            const enBucket = enemy.isSquished ? 0 : Math.floor(animSec * 10);
            const drewRetroEn = drawWithRetroPixelSprite(
              ctx,
              enKey,
              enemy.x,
              enemy.y,
              enemy.width,
              enemy.height,
              14,
              enBucket,
              renderEnemyBody
            );
            if (!drewRetroEn) {
              renderEnemyBody(ctx);
            }
          }
        } else if (enemyIsPaper) {
          const bossHpTag = enemy.kind === 'boss' ? `:${Math.round(enemy.hp)}` : '';
          const enKey = `en:${enemy.id}:${enemy.kind}:${enemy.facing}:${enemy.isSquished ? 1 : 0}:${enemy.isAlert ? 1 : 0}${bossHpTag}`;
          const enBucket = enemy.isSquished ? 0 : Math.floor(animSec * 12);
          const drewEn = drawWithPaperMonoSprite(
            ctx,
            enKey,
            enemy.x,
            enemy.y,
            enemy.width,
            enemy.height,
            26,
            enBucket,
            renderEnemyBody
          );
          if (!drewEn) {
            renderEnemyBody(ctx);
          }
        } else {
          renderEnemyBody(ctx);
        }

        if (enemy.hitFlashTimer > 0) {
          ctx.save();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.roundRect(enemy.x, enemy.y, enemy.width, enemy.height, 8);
          ctx.fill();
          ctx.restore();
        }

        if (enemy.kind !== 'boss' && !enemy.isSquished && enemy.hp < enemy.maxHp) {
          const barW = Math.max(26, enemy.width);
          const barX = enemy.x + enemy.width / 2 - barW / 2;
          const barY = enemy.y - 9;
          const pct = Math.max(0, Math.min(1, enemy.hp / enemy.maxHp));
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.beginPath();
          ctx.roundRect(barX, barY, barW, 5, 2.5);
          ctx.fill();
          ctx.fillStyle = enemyIsPaper
            ? pct > 0.5
              ? '#e2e8f0'
              : pct > 0.25
              ? '#94a3b8'
              : '#475569'
            : pct > 0.5
            ? '#4ade80'
            : pct > 0.25
            ? '#facc15'
            : '#f87171';
          ctx.beginPath();
          ctx.roundRect(barX + 0.5, barY + 0.5, Math.max(2, (barW - 1) * pct), 4, 2);
          ctx.fill();
          ctx.restore();
        }

        if (enemy.kind !== 'boss' && !enemy.isSquished && enemy.hasKey) {
          const keyY = enemy.y - (enemy.hp < enemy.maxHp ? 21 : 12);
          if (enemyIsPaper) {
            drawWithPaperMonoSprite(
              ctx,
              `ekey:${enemy.id}`,
              enemy.x + enemy.width / 2 - 12,
              keyY - 12,
              24,
              24,
              4,
              Math.floor(animSec * 10),
              (octx) => drawPirateTreasureKey(octx, enemy.x + enemy.width / 2, keyY, 0.72, animSec)
            );
          } else {
            drawPirateTreasureKey(ctx, enemy.x + enemy.width / 2, keyY, 0.72, animSec);
          }
        }
        if (enemyIsPaper && !enemy.isSquished) {
          drawPaperContourOverlay(ctx, enemy.x, enemy.y, enemy.width, enemy.height, enemy.id);
        }
      }

      // Render Chest Raining Collectible Coins
      for (const rc of chestRainCoins) {
        if (rc.collected) continue;
        const spin = Math.abs(Math.cos(animSec * 5 + rc.phase));
        const cx = rc.x + rc.radius;
        const cy = rc.y + rc.radius;
        const rcPaper = isPaperAtX(cx);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(Math.max(0.25, spin), 1);
        ctx.fillStyle = rcPaper ? '#ffffff' : '#eab308';
        ctx.beginPath();
        ctx.arc(0, 0, rc.radius, 0, Math.PI * 2);
        ctx.fill();
        if (rcPaper) {
          ctx.strokeStyle = '#111827';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = '#111827';
          ctx.fillRect(-1.2, -3.5, 2.4, 7);
        } else {
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(0, 0, rc.radius - 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ca8a04';
          ctx.fillRect(-1.5, -3.5, 3, 7);
        }
        ctx.restore();
      }

      // Render Turret & Dragon Breath Projectiles
      for (const bolt of enemyProjectiles) {
        const boltPaper = isPaperAtX(bolt.x);
        const boltRetro = isRetroAtX(bolt.x);
        ctx.save();
        if (boltRetro) {
          const bx = Math.round(bolt.x - bolt.radius);
          const by = Math.round(bolt.y - bolt.radius);
          const bs = Math.max(6, Math.round(bolt.radius * 2));
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = RETRO_PALETTE.darkest;
          ctx.fillRect(bx, by, bs, bs);
          ctx.fillStyle = RETRO_PALETTE.lightest;
          ctx.fillRect(bx + 2, by + 2, Math.max(2, bs - 4), Math.max(2, bs - 4));
          ctx.restore();
          continue;
        }
        if (bolt.kind === 'shockwave') {
          const dir = bolt.vx >= 0 ? 1 : -1;
          const r = bolt.radius;
          const lowDetail = simplifyDetail || lowRamRef.current;
          ctx.translate(bolt.x, bolt.y);
          ctx.scale(dir, 1);
          if (!lowDetail && !boltPaper) {
            ctx.shadowColor = '#f97316';
            ctx.shadowBlur = 10;
          }
          // Outer crescent wave crest skimming the floor
          ctx.fillStyle = boltPaper ? '#0f172a' : '#ef4444';
          ctx.beginPath();
          ctx.moveTo(-r * 1.15, r * 0.9);
          ctx.quadraticCurveTo(-r * 0.35, -r * 0.25, r * 0.95, -r * 1.2);
          ctx.quadraticCurveTo(r * 0.55, r * 0.05, r * 1.1, r * 0.9);
          ctx.closePath();
          ctx.fill();
          // Bright inner energy arc
          ctx.fillStyle = boltPaper ? '#f8fafc' : '#fbbf24';
          ctx.beginPath();
          ctx.moveTo(-r * 0.65, r * 0.85);
          ctx.quadraticCurveTo(-r * 0.1, -r * 0.05, r * 0.62, -r * 0.78);
          ctx.quadraticCurveTo(r * 0.3, r * 0.1, r * 0.58, r * 0.85);
          ctx.closePath();
          ctx.fill();
          if (boltPaper) {
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          ctx.restore();
          continue;
        }
        if (bolt.kind === 'ice') {
          ctx.fillStyle = boltPaper ? '#e2e8f0' : '#38bdf8';
          if (!simplifyDetail && !lowRamRef.current && !boltPaper) {
            ctx.shadowColor = '#bae6fd';
            ctx.shadowBlur = 9;
          }
          ctx.translate(bolt.x, bolt.y);
          ctx.rotate(animSec * 5);
          const r = bolt.radius;
          ctx.beginPath();
          ctx.moveTo(0, -r * 1.25);
          ctx.lineTo(r, 0);
          ctx.lineTo(0, r * 1.25);
          ctx.lineTo(-r, 0);
          ctx.closePath();
          ctx.fill();
          if (boltPaper) {
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          ctx.fillStyle = boltPaper ? '#ffffff' : '#e0f2fe';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (bolt.kind === 'rock') {
          ctx.translate(bolt.x, bolt.y);
          ctx.rotate(animSec * 4.5);
          const r = bolt.radius;
          ctx.fillStyle = boltPaper ? '#94a3b8' : '#78716c';
          ctx.beginPath();
          ctx.moveTo(-r * 0.85, -r * 0.45);
          ctx.lineTo(-r * 0.1, -r);
          ctx.lineTo(r * 0.9, -r * 0.35);
          ctx.lineTo(r * 0.65, r * 0.85);
          ctx.lineTo(-r * 0.65, r * 0.75);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = boltPaper ? '#0f172a' : '#d6d3d1';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        } else if (bolt.kind === 'fire') {
          ctx.fillStyle = boltPaper ? '#475569' : '#ef4444';
          if (!simplifyDetail && !boltPaper) {
            ctx.shadowColor = '#fb923c';
            ctx.shadowBlur = 11;
          }
          ctx.beginPath();
          ctx.arc(bolt.x, bolt.y, bolt.radius * 1.1, 0, Math.PI * 2);
          ctx.fill();
          if (boltPaper) {
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          ctx.fillStyle = boltPaper ? '#ffffff' : '#facc15';
          ctx.beginPath();
          ctx.arc(bolt.x, bolt.y, bolt.radius * 0.58, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = boltPaper ? '#334155' : '#f97316';
          if (!simplifyDetail && !boltPaper) {
            ctx.shadowColor = '#fb923c';
            ctx.shadowBlur = 8;
          }
          ctx.beginPath();
          ctx.arc(bolt.x, bolt.y, bolt.radius, 0, Math.PI * 2);
          ctx.fill();
          if (boltPaper) {
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
          ctx.fillStyle = boltPaper ? '#f8fafc' : '#fef08a';
          ctx.beginPath();
          ctx.arc(bolt.x, bolt.y, bolt.radius * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Render Lava Bubbles
      for (const b of lavaBubbles) {
        const bPaper = isPaperAtX(b.x);
        ctx.fillStyle = bPaper ? '#e5e7eb' : (b.color || '#fef08a');
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        if (bPaper) {
          ctx.strokeStyle = '#1f2937';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // 2b. Render Expanding Portal Warp Shockwave Rings
      for (const ring of portalWarpRings) {
        const tProg = Math.min(1, ring.life / ring.maxLife);
        const s = 1 + tProg * (ring.maxScale - 1);
        ctx.save();
        ctx.globalAlpha = (1 - tProg) * 0.85;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = Math.max(1.2, 3.2 * (1 - tProg));
        ctx.beginPath();
        ctx.ellipse(ring.x, ring.y, ring.rx * s, ring.ry * s, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Render Trail Particles
      for (let i = trailParticles.length - 1; i >= 0; i--) {
        const p = trailParticles[i];
        const pPaper = isPaperAtX(p.x);
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = pPaper ? '#64748b' : p.color;
        if (p.shape === 'bubble') {
          ctx.strokeStyle = pPaper ? '#1f2937' : p.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
          ctx.fillStyle = pPaper ? 'rgba(255, 255, 255, 0.55)' : 'rgba(224, 242, 254, 0.35)';
          ctx.fill();
          ctx.stroke();
        } else if (p.shape === 'heart') {
          const s = p.size * 0.65;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + s);
          ctx.bezierCurveTo(p.x - s * 1.4, p.y, p.x - s * 1.2, p.y - s, p.x, p.y - s * 0.3);
          ctx.bezierCurveTo(p.x + s * 1.2, p.y - s, p.x + s * 1.4, p.y, p.x, p.y + s);
          ctx.fill();
        } else if (p.shape === 'spark') {
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x + s * 0.35, p.y - s * 0.35);
          ctx.lineTo(p.x + s, p.y);
          ctx.lineTo(p.x + s * 0.35, p.y + s * 0.35);
          ctx.lineTo(p.x, p.y + s);
          ctx.lineTo(p.x - s * 0.35, p.y + s * 0.35);
          ctx.lineTo(p.x - s, p.y);
          ctx.lineTo(p.x - s * 0.35, p.y - s * 0.35);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.size, p.size, Math.max(1.5, p.size * 0.25));
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Render Active Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        const pPaper = isPaperAtX(p.x);
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = pPaper ? '#475569' : p.color;
        if (p.shape === 'bubble') {
          ctx.strokeStyle = pPaper ? '#1f2937' : p.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = p.alpha * 0.7;
          ctx.beginPath();
          ctx.arc(p.x - p.size * 0.3, p.y - p.size * 0.3, Math.max(0.8, p.size * 0.28), 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'spark') {
          const ang = Math.atan2(p.vy, p.vx);
          ctx.translate(p.x, p.y);
          ctx.rotate(ang);
          ctx.beginPath();
          ctx.roundRect(-p.size * 1.4, -p.size * 0.42, p.size * 2.8, p.size * 0.84, p.size * 0.4);
          ctx.fill();
        } else if (p.shape === 'crystal') {
          ctx.translate(p.x, p.y);
          ctx.rotate((p.life + p.x) * 0.12);
          if (p.glow) {
            ctx.shadowColor = p.color;
            ctx.shadowBlur = 5;
          }
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 1.45);
          ctx.lineTo(p.size * 0.72, 0);
          ctx.lineTo(0, p.size * 1.45);
          ctx.lineTo(-p.size * 0.72, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = p.alpha * 0.75;
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.9);
          ctx.lineTo(p.size * 0.28, 0);
          ctx.lineTo(0, p.size * 0.7);
          ctx.lineTo(-p.size * 0.28, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'square') {
          ctx.translate(p.x, p.y);
          ctx.rotate((p.life + p.x) * 0.14);
          ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.72);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. Render Local Player Avatar (+ Active Plugin Shield Aura)
      if (!player.dead && !aiLabConfigRef.current?.hideNormalPlayer) {
        if (shieldTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(
            player.x + player.width / 2,
            player.y + player.height / 2,
            Math.max(16, Math.round(player.width * 0.8)),
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        if (phaseTimer > 0) {
          ctx.globalAlpha = 0.46 + Math.sin(animSec * 14) * 0.1;
        } else if (invisTimer > 0) {
          ctx.globalAlpha = 0.24 + Math.sin(animSec * 10) * 0.05;
        } else if (respawnGraceTimer > 0) {
          ctx.globalAlpha = 0.52 + Math.sin(animSec * 28) * 0.25;
        }
        const visSquare = Math.abs(player.width - player.height) < 0.01;
        const drawSize = visSquare ? Math.max(4, scaleVisSize) : player.width;
        const drawW = visSquare ? drawSize : player.width;
        const drawH = visSquare ? drawSize : player.height;
        const drawX = player.x + (player.width - drawW) / 2;
        const drawY = gravityDir === 1 ? player.y + player.height - drawH : player.y;
        const idleSec = idleSecondsRef.current;
        const isDrowsy = !player.dead && idleSec >= 30;
        const isAsleep = !player.dead && idleSec >= 60;
        if (isDrowsy) {
          const drowsyAmt = Math.min(1, (idleSec - 30) / 30);
          const pivotX = drawX + drawW * 0.5;
          const pivotY = gravityDir === 1 ? drawY + drawH : drawY;
          const dirSign = player.facing === 'right' ? 1 : -1;
          const nodAngle = isAsleep
            ? dirSign * (0.09 + Math.sin(animSec * 1.6) * 0.025)
            : dirSign * drowsyAmt * (0.04 + Math.sin(animSec * 2.1) * 0.02);
          ctx.translate(pivotX, pivotY);
          ctx.rotate(nodAngle);
          ctx.translate(-pivotX, -pivotY);
        }
        const playerIsPaper = isPaperAtX(player.x + player.width * 0.5);
        const playerIsRetro = isRetroAtX(player.x + player.width * 0.5);
        if (activeMorphKind === 'chaser') {
          drawChaserEnemy(
            ctx,
            drawX,
            drawY,
            drawW,
            drawH,
            player.facing,
            true,
            false,
            1,
            animSec * 6
          );
        } else if (activeMorphKind === 'hopper') {
          drawHopperEnemy(
            ctx,
            drawX,
            drawY,
            drawW,
            drawH,
            player.facing,
            !player.isGrounded,
            false,
            1,
            animSec
          );
        } else if (activeMorphKind === 'flyer') {
          drawFlyerEnemy(
            ctx,
            drawX,
            drawY,
            drawW,
            drawH,
            player.facing,
            true,
            false,
            1,
            animSec
          );
        } else if (playerIsRetro) {
          drawRetroAvatar(
            ctx,
            drawX,
            drawY,
            drawW,
            drawH,
            player.facing,
            player.squashX,
            player.squashY,
            avatar,
            gravityDir
          );
        } else if (playerIsPaper) {
          drawPaperAvatar(
            ctx,
            drawX,
            drawY,
            drawW,
            drawH,
            player.facing,
            player.squashX,
            player.squashY,
            avatar,
            gravityDir
          );
        } else {
          drawCharacterAvatar(
            ctx,
            drawX,
            drawY,
            drawW,
            drawH,
            player.facing,
            player.squashX,
            player.squashY,
            avatar,
            undefined,
            undefined,
            gravityDir,
            Boolean(partyRef.current || isCollabPlaytestRef.current),
            isMoonLightAtX(player.x + player.width * 0.5)
          );
        }
        // Drowsy eyelids (30s-60s) & Closed sleeping eyes (60s+)
        if (isDrowsy && !activeMorphKind) {
          const drowsyAmt = Math.min(1, (idleSec - 30) / 30);
          const eyeShiftX = player.facing === 'right' ? drawW * 0.08 : -drawW * 0.08;
          const eyeCenterY =
            gravityDir === 1 ? drawY + drawH * 0.42 : drawY + drawH * 0.58;
          const eyeSpan = drawW * 0.19;
          const eyeLX = drawX + drawW * 0.5 + eyeShiftX - eyeSpan;
          const eyeRX = drawX + drawW * 0.5 + eyeShiftX + eyeSpan;
          const eyeW = Math.max(4, drawW * 0.22);
          const lidH = Math.max(3, drawH * 0.26);

          if (isAsleep) {
            // Soft base cover matching character body color so eyes read as closed
            ctx.fillStyle = avatar.color || '#38bdf8';
            ctx.beginPath();
            ctx.roundRect(
              eyeLX - eyeW * 0.65,
              eyeCenterY - lidH * 0.55,
              eyeSpan * 2 + eyeW * 1.3,
              lidH * 1.1,
              Math.max(2, lidH * 0.3)
            );
            ctx.fill();
            // Subtle sleeping curved eye arcs
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.lineWidth = Math.max(1.8, drawW * 0.065);
            ctx.lineCap = 'round';
            const arcR = Math.max(2.6, eyeW * 0.48);
            const arcY = eyeCenterY + (gravityDir === 1 ? -1 : 1);
            for (const ex of [eyeLX, eyeRX]) {
              ctx.beginPath();
              if (gravityDir === 1) {
                ctx.arc(ex, arcY, arcR, 0.15 * Math.PI, 0.85 * Math.PI);
              } else {
                ctx.arc(ex, arcY, arcR, 1.15 * Math.PI, 1.85 * Math.PI);
              }
              ctx.stroke();
            }
          } else {
            // Drooping heavy eyelids progressing from 0 to 1 between 30s and 60s
            const droopH = lidH * (0.35 + drowsyAmt * 0.72);
            ctx.fillStyle = avatar.color || '#38bdf8';
            for (const ex of [eyeLX, eyeRX]) {
              const topY =
                gravityDir === 1 ? eyeCenterY - lidH * 0.55 : eyeCenterY + lidH * 0.55 - droopH;
              ctx.beginPath();
              ctx.roundRect(ex - eyeW * 0.58, topY, eyeW * 1.16, droopH, 2);
              ctx.fill();
              ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
              ctx.lineWidth = Math.max(1.4, drawW * 0.05);
              ctx.beginPath();
              const lineY = gravityDir === 1 ? topY + droopH : topY;
              ctx.moveTo(ex - eyeW * 0.52, lineY);
              ctx.lineTo(ex + eyeW * 0.52, lineY);
              ctx.stroke();
            }
          }
        }
        ctx.restore();
        // Floating Zs rising from the sleeping player after 1 minute idle
        if (isAsleep && sleepZParticlesRef.current.length > 0) {
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (const zp of sleepZParticlesRef.current) {
            const p = zp.life / zp.maxLife;
            const alpha = p < 0.18 ? p / 0.18 : p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;
            const swayX = Math.sin(zp.phase + zp.life * 2.8) * 7 + p * 8;
            const fontSize = Math.round(zp.size * (0.85 + p * 0.55));
            ctx.globalAlpha = alpha * 0.96;
            ctx.font = `900 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;
            ctx.lineWidth = Math.max(2.5, fontSize * 0.24);
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.strokeText('Z', zp.x + swayX, zp.y);
            ctx.fillStyle = '#e0f2fe';
            ctx.fillText('Z', zp.x + swayX, zp.y);
          }
          ctx.restore();
        }
        if (invisTimer > 0 || phaseTimer > 0 || magnetTimer > 0 || slowmoTimer > 0) {
          ctx.save();
          ctx.strokeStyle =
            phaseTimer > 0
              ? 'rgba(248, 250, 252, 0.7)'
              : slowmoTimer > 0
              ? 'rgba(34, 211, 238, 0.65)'
              : magnetTimer > 0
              ? 'rgba(248, 113, 113, 0.6)'
              : 'rgba(103, 232, 249, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.roundRect(player.x - 1, player.y - 1, player.width + 2, player.height + 2, 7);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 5a-AR. Render assigned P1 badge & extra AR players (P2..P6) on the same shared screen
      if (arModeEnabledRef.current && arPlayerCountRef.current > 1) {
        if (!player.dead) {
          ctx.save();
          ctx.font = '900 10px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const px = player.x + player.width * 0.5;
          const py = gravityDir === 1 ? player.y - 12 : player.y + player.height + 12;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
          ctx.beginPath();
          ctx.roundRect(px - 13, py - 7, 26, 14, 5);
          ctx.fill();
          ctx.strokeStyle = avatar.color || '#38bdf8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillText('P1', px, py + 0.5);
          ctx.restore();
        }

        const extraCount = Math.max(0, Math.min(5, arPlayerCountRef.current - 1));
        for (let ei = 0; ei < extraCount; ei += 1) {
          const ep = arExtraPlayersRef.current[ei];
          if (!ep.initialized) continue;
          const drawW = ep.width * ep.squashX;
          const drawH = ep.height * ep.squashY;
          const drawX = ep.x + (ep.width - drawW) * 0.5;
          const drawY = ep.y + ep.height - drawH;

          ctx.save();
          ctx.fillStyle = ep.color;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(drawX, drawY, drawW, drawH, 7);
          ctx.fill();
          ctx.stroke();

          // Cute directional eyes
          const eyeShift = ep.facing === 'right' ? drawW * 0.1 : -drawW * 0.1;
          const eyeY = drawY + drawH * 0.42;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(drawX + drawW * 0.36 + eyeShift, eyeY, 3.2, 0, Math.PI * 2);
          ctx.arc(drawX + drawW * 0.64 + eyeShift, eyeY, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.arc(drawX + drawW * 0.36 + eyeShift * 1.2, eyeY, 1.7, 0, Math.PI * 2);
          ctx.arc(drawX + drawW * 0.64 + eyeShift * 1.2, eyeY, 1.7, 0, Math.PI * 2);
          ctx.fill();

          // Floating P2..P6 tag matching camera zone color
          const lx = ep.x + ep.width * 0.5;
          const ly = drawY - 12;
          ctx.font = '900 10px ui-sans-serif, system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.beginPath();
          ctx.roundRect(lx - 13, ly - 7, 26, 14, 5);
          ctx.fill();
          ctx.strokeStyle = ep.color;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.fillText(ep.label, lx, ly + 0.5);
          ctx.restore();
        }
      }

      // 5b. Render Equipped Pets & Combat Damage Popups
      for (const pet of runtimePets) {
        const pcx = pet.x + pet.width / 2;
        const pcy = pet.y + pet.height / 2;
        const petIsPaper = isPaperAtX(pcx);
        const petIsRetro = isRetroAtX(pcx);
        ctx.save();
        if (pet.recoverTimerMs > 0) {
          ctx.globalAlpha = 0.42;
        } else if (pet.hitFlashTimer > 0 && pet.hitFlashTimer % 4 < 2) {
          ctx.globalAlpha = 0.72;
        }
        if (petIsRetro) {
          const drewRetroPet = drawWithRetroPixelSprite(
            ctx,
            `retro_pet:${pet.definition.id}:${pet.facing}`,
            pcx - 20,
            pcy - 20,
            40,
            40,
            4,
            Math.floor(animSec * 10),
            (octx) => {
              drawPetOnCanvas(
                octx,
                pet.definition.id,
                pcx,
                pcy,
                34,
                pet.facing,
                animSec,
                pet.rollAngle
              );
            }
          );
          if (!drewRetroPet) {
            drawPetOnCanvas(ctx, pet.definition.id, pcx, pcy, 34, pet.facing, animSec, pet.rollAngle);
          }
        } else if (petIsPaper) {
          drawPaperPet(
            ctx,
            pet.definition.id,
            pcx,
            pcy,
            34,
            pet.facing,
            animSec,
            pet.rollAngle
          );
        } else {
          drawPetOnCanvas(
            ctx,
            pet.definition.id,
            pcx,
            pcy,
            34,
            pet.facing,
            animSec,
            pet.rollAngle
          );
        }
        ctx.restore();

        if (pet.recoverTimerMs > 0) {
          const pct = 1 - Math.min(1, pet.recoverTimerMs / 4000);
          ctx.save();
          ctx.fillStyle = petIsPaper ? '#e5e7eb' : 'rgba(15, 23, 42, 0.75)';
          ctx.beginPath();
          ctx.roundRect(pcx - 14, pet.y - 10, 28, 4, 2);
          ctx.fill();
          ctx.fillStyle = petIsPaper ? '#1f2937' : '#38bdf8';
          ctx.beginPath();
          ctx.roundRect(pcx - 13.5, pet.y - 9.5, Math.max(2, 27 * pct), 3, 1.5);
          ctx.fill();
          ctx.restore();
        } else if (pet.hp < pet.maxHp) {
          const pct = Math.max(0, Math.min(1, pet.hp / pet.maxHp));
          ctx.save();
          ctx.fillStyle = petIsPaper ? '#e5e7eb' : 'rgba(15, 23, 42, 0.78)';
          ctx.beginPath();
          ctx.roundRect(pcx - 14, pet.y - 10, 28, 4.5, 2);
          ctx.fill();
          ctx.fillStyle = petIsPaper
            ? '#1f2937'
            : pct > 0.5
            ? '#34d399'
            : pct > 0.25
            ? '#facc15'
            : '#f87171';
          ctx.beginPath();
          ctx.roundRect(pcx - 13.5, pet.y - 9.5, Math.max(2, 27 * pct), 3.5, 1.5);
          ctx.fill();
          ctx.restore();
        }

        if (controlSchemeRef.current === 'all' && petControlSlotRef.current === pet.slotIndex) {
          const tagY = pet.y - (pet.hp < pet.maxHp || pet.recoverTimerMs > 0 ? 18 : 11);
          ctx.save();
          ctx.fillStyle = petIsPaper ? '#ffffff' : 'rgba(15, 23, 42, 0.76)';
          ctx.strokeStyle = petIsPaper ? '#111827' : 'rgba(56, 189, 248, 0.7)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(pcx - 13, tagY - 10, 26, 13, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = petIsPaper ? '#111827' : '#e0f2fe';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('P2', pcx, tagY - 3.5);
          ctx.restore();
        }
      }

      for (const pop of damagePopups) {
        const alpha = Math.max(0, 1 - pop.life / pop.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.lineWidth = 3;
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // 6. Render All Connected Wi-Fi Party Peers (Live Location Sync)
      const currentParty = partyRef.current;
      if (currentParty && currentParty.players) {
        for (const p of Object.values(currentParty.players)) {
          if (!p || p.id === myId) continue;
          const peer = peerRenderMapRef.current[p.id] || peerPositionsRef.current[p.id] || p.pos;
          const peerX = peer ? peer.x : spawnElem.x;
          const peerY = peer ? peer.y : spawnElem.y;
          const peerFacing = peer ? (peer.faceRight ? 'right' : 'left') : 'right';
          const peerDead = peer ? peer.isDead : false;
          const peerDone = peer ? peer.finished : false;
          const peerInvisible = Boolean(peer?.isInvisible);
          const activePeerAvatar: AvatarConfig = p.avatar || {
            name: p.name || 'Player',
            color: '#38bdf8',
            eyeStyle: 'normal',
            hat: 'none',
            trail: 'none',
          };

          const peerSize = 30 * (peerScaleRef.current[p.id] ?? 1);
          let pv = peerVisRef.current[p.id];
          if (!pv) {
            pv = { size: peerSize, v: 0, target: peerSize };
            peerVisRef.current[p.id] = pv;
          }
          if (pv.target !== peerSize) {
            // Another player just grew or shrank: play the effect (quieter than your own).
            playScaleFx(pv.target / 30, peerSize / 30, peerX + peerSize / 2, peerY + peerSize / 2, {
              volume: 0.45,
              local: false,
            });
            pv.target = peerSize;
          }
          pv.v += (pv.target - pv.size) * SCALE_SPRING_K;
          pv.v *= SCALE_SPRING_DAMP;
          pv.size += pv.v;
          const peerDraw = Math.max(4, pv.size);
          if (!peerDead && !peerInvisible) {
            if (isPaperAtX(peerX + peerSize * 0.5)) {
              drawPaperAvatar(
                ctx,
                peerX + (peerSize - peerDraw) / 2,
                peerY + (peerSize - peerDraw),
                peerDraw,
                peerDraw,
                peerFacing,
                1,
                1,
                activePeerAvatar,
                1
              );
            } else {
              drawCharacterAvatar(
                ctx,
                peerX + (peerSize - peerDraw) / 2,
                peerY + (peerSize - peerDraw),
                peerDraw,
                peerDraw,
                peerFacing,
                1,
                1,
                activePeerAvatar,
                p.name || 'Player',
                peerDone,
                1,
                true,
                isMoonLightAtX(peerX + peerSize * 0.5)
              );
            }
          }
        }
      }

      // 6a. Render Local 2P Split Screen Sibling Player
      const splitPeer = splitPeerRefHolder.current?.current;
      const splitMeta = splitPeerMetaRef.current;
      if (splitPeer && splitMeta && !splitPeer.isDead && !splitPeer.isInvisible) {
        if (isRetroAtX(splitPeer.x + 15)) {
          drawRetroAvatar(
            ctx,
            splitPeer.x,
            splitPeer.y,
            30,
            30,
            splitPeer.faceRight ? 'right' : 'left',
            1,
            1,
            splitMeta.avatar,
            1
          );
        } else if (isPaperAtX(splitPeer.x + 15)) {
          drawPaperAvatar(
            ctx,
            splitPeer.x,
            splitPeer.y,
            30,
            30,
            splitPeer.faceRight ? 'right' : 'left',
            1,
            1,
            splitMeta.avatar,
            1
          );
        } else {
          drawCharacterAvatar(
            ctx,
            splitPeer.x,
            splitPeer.y,
            30,
            30,
            splitPeer.faceRight ? 'right' : 'left',
            1,
            1,
            splitMeta.avatar,
            splitMeta.name,
            splitPeer.finished,
            1,
            false,
            isMoonLightAtX(splitPeer.x + 15)
          );
        }
      }

      // 6b. Render Live Collaborative Verifying Players & Editor Cursors
      if (isCollabPlaytestRef.current) {
        for (const [cid, rc] of Object.entries(collabCursorsRef.current)) {
          if (!rc) continue;
          const peerAvatar: AvatarConfig = rc.avatar || {
            name: rc.name || 'Creator',
            color: '#38bdf8',
            eyeStyle: 'normal',
            hat: 'none',
            trail: 'none',
          };
          const interp = collabRenderMapRef.current[cid];
          const rx = interp ? interp.x : rc.x;
          const ry = interp ? interp.y : rc.y;
          const rFacing = interp ? interp.facing : rc.facing === 'left' ? 'left' : 'right';
          const rDead = interp ? interp.isDead : Boolean(rc.isDead);

          if (rc.mode === 'verifying') {
            if (!rDead) {
              if (isRetroAtX(rx + 15)) {
                drawRetroAvatar(ctx, rx, ry, 30, 30, rFacing, 1, 1, peerAvatar, 1);
              } else if (isPaperAtX(rx + 15)) {
                drawPaperAvatar(ctx, rx, ry, 30, 30, rFacing, 1, 1, peerAvatar, 1);
              } else {
                drawCharacterAvatar(
                  ctx,
                  rx,
                  ry,
                  30,
                  30,
                  rFacing,
                  1,
                  1,
                  peerAvatar,
                  `${rc.name || 'Player'} · Verifying`,
                  false,
                  1,
                  true,
                  isMoonLightAtX(rx + 15)
                );
              }
            }
          } else {
            // Editor cursor pointer & translucent blurred-style tag in world space
            ctx.save();
            ctx.translate(rx, ry);
            ctx.fillStyle = peerAvatar.color || '#38bdf8';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(14, 6);
            ctx.lineTo(8, 8.5);
            ctx.lineTo(6, 14.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            const label = `${rc.name || 'Editor'} · Editing`;
            ctx.font = 'bold 10px sans-serif';
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.beginPath();
            ctx.roundRect(12, 10, tw + 12, 18, 6);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = '#e0f2fe';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, 18, 19);
            ctx.restore();
          }
        }
      }

      // 6c. Render Active Pushable Crates
      for (const crate of runtimeCrates) {
        if (crate.broken || hiddenElementIds.has(crate.id)) continue;
        if (
          crate.x + crate.width < viewLeft ||
          crate.x > viewRight ||
          crate.y + crate.height < viewTop ||
          crate.y > viewBottom
        ) {
          continue;
        }
        const respawnAlpha = crate.fadeInTimer > 0 ? 1 - crate.fadeInTimer / 0.35 : 0;
        const cratePaper = isPaperAtX(crate.x + crate.width * 0.5);
        const crateRetro = isRetroAtX(crate.x + crate.width * 0.5);
        if (crateRetro) {
          drawRetroCustomBlock(
            ctx,
            { ...crate.elem, x: crate.x, y: crate.y, width: crate.width, height: crate.height },
            { opacity: respawnAlpha > 0 ? 0.35 + respawnAlpha * 0.65 : 1 }
          );
        } else if (cratePaper && !crate.elem.christmasVariant) {
          drawPaperCrate(
            ctx,
            crate.x,
            crate.y,
            crate.width,
            crate.height,
            crate.id,
            respawnAlpha > 0 ? 0.35 + respawnAlpha * 0.65 : 1
          );
        } else if (crate.elem.christmasVariant) {
          const drawXCrate = (tCtx: CanvasRenderingContext2D) =>
            drawChristmasVariantElement(
              tCtx,
              { ...crate.elem, x: crate.x, y: crate.y, width: crate.width, height: crate.height },
              { animSec }
            );
          if (cratePaper) {
            const drewXC = drawWithPaperMonoSprite(
              ctx,
              `xcrate:${crate.id}`,
              crate.x,
              crate.y,
              crate.width,
              crate.height,
              6,
              0,
              drawXCrate
            );
            if (!drewXC) drawXCrate(ctx);
          } else {
            drawXCrate(ctx);
          }
        } else {
          drawPushableCrate(
            ctx,
            crate.x,
            crate.y,
            crate.width,
            crate.height,
            crate.elem.crateColor,
            respawnAlpha > 0 ? 0.35 + respawnAlpha * 0.65 : 0
          );
          if (isMoonLightAtX(crate.x + crate.width * 0.5)) {
            ctx.save();
            ctx.strokeStyle = MOON_LIGHT_HILLS_OUTLINE;
            ctx.lineWidth = 2.4;
            ctx.strokeRect(crate.x, crate.y, crate.width, crate.height);
            ctx.restore();
          }
        }
      }

      // 6d. Render Cubio AI Lab Agents / Opponents inside real engine world space
      if (aiLabConfigRef.current?.onRenderWorld) {
        ctx.save();
        aiLabConfigRef.current.onRenderWorld(ctx, renderWorldScale);
        ctx.restore();
      }

      // 7. Render Translucent Water / Swim Zones over submerged entities
      for (const elem of elements) {
        if (elem.type === 'water' && isElemInViewport(elem)) {
          const waterPaper = isPaperAtX(elem.x + elem.width * 0.5);
          const waterRetro = isRetroAtX(elem.x + elem.width * 0.5);
          if (waterRetro) {
            drawRetroWaterZone(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
          } else if (waterPaper) {
            drawPaperWaterZone(ctx, elem.x, elem.y, elem.width, elem.height, animSec);
          } else if (elem.christmasVariant) {
            drawChristmasVariantElement(ctx, elem, { animSec });
          } else {
            drawWaterZone(ctx, elem.x, elem.y, elem.width, elem.height, animSec, elem.color);
          }
        }
      }

      ctx.restore();

      if (isRetroAtX(camera.x + (canvas.width * 0.5) / renderWorldScale)) {
        drawRetroLcdOverlay(ctx, canvas.width, canvas.height);
      }

      // 7b. Screen-space Fog Zones with Dynamic Lantern, Jack-o'-lantern, Lava & Player Lights
      if (fogCtx) {
        const visibleFogZones = elements.filter(
          (el) => el.type === 'fogzone' && !hiddenElementIds.has(el.id) && isElemInViewport(el)
        );
        if (visibleFogZones.length > 0) {
          if (fogCanvas.width !== canvas.width || fogCanvas.height !== canvas.height) {
            fogCanvas.width = canvas.width;
            fogCanvas.height = canvas.height;
          }
          const camX = Math.round(camera.x);
          const camY = Math.round(camera.y);
          const toScreenX = (wx: number) => (wx - camX) * renderWorldScale;
          const toScreenY = (wy: number) => (wy - camY) * renderWorldScale;

          fogCtx.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
          fogCtx.globalCompositeOperation = 'source-over';

          let maxLightWorld = 160;
          for (const fz of visibleFogZones) {
            const sx = toScreenX(fz.x);
            const sy = toScreenY(fz.y);
            const sw = fz.width * renderWorldScale;
            const sh = fz.height * renderWorldScale;
            const intensity = Math.max(0.25, Math.min(0.98, fz.fogIntensity ?? 0.88));
            const baseHex = (fz.fogColor || '#020617').replace('#', '');
            const num = parseInt(baseHex.length === 3
              ? baseHex.split('').map((ch) => ch + ch).join('')
              : baseHex.slice(0, 6), 16) || 0x020617;
            const fr = (num >> 16) & 255;
            const fg = (num >> 8) & 255;
            const fb = num & 255;
            fogCtx.fillStyle = `rgba(${fr}, ${fg}, ${fb}, ${intensity})`;
            fogCtx.fillRect(sx, sy, sw, sh);
            maxLightWorld = Math.max(maxLightWorld, fz.fogLightRadius ?? 185);
          }

          // Carve radial light sources through the fog
          fogCtx.globalCompositeOperation = 'destination-out';
          const carveLight = (wx: number, wy: number, worldRadius: number, coreAlpha = 1) => {
            const lx = toScreenX(wx);
            const ly = toScreenY(wy);
            const r = Math.max(12, worldRadius * renderWorldScale);
            if (lx + r < 0 || lx - r > fogCanvas.width || ly + r < 0 || ly - r > fogCanvas.height) {
              return;
            }
            const grad = fogCtx.createRadialGradient(lx, ly, r * 0.12, lx, ly, r);
            grad.addColorStop(0, `rgba(0, 0, 0, ${coreAlpha})`);
            grad.addColorStop(0.55, `rgba(0, 0, 0, ${(coreAlpha * 0.58).toFixed(2)})`);
            grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            fogCtx.fillStyle = grad;
            fogCtx.beginPath();
            fogCtx.arc(lx, ly, r, 0, Math.PI * 2);
            fogCtx.fill();
          };

          if (!player.dead) {
            carveLight(player.x + player.width / 2, player.y + player.height / 2, maxLightWorld, 1);
          }

          // Party & Split-screen players also emit light
          if (currentParty && currentParty.players) {
            for (const p of Object.values(currentParty.players)) {
              if (!p || p.id === myId) continue;
              const peer = peerRenderMapRef.current[p.id] || peerPositionsRef.current[p.id] || p.pos;
              if (peer && !peer.isDead) {
                carveLight(peer.x + 15, peer.y + 15, maxLightWorld * 0.85, 0.92);
              }
            }
          }
          if (splitPeer && !splitPeer.isDead) {
            carveLight(splitPeer.x + 15, splitPeer.y + 15, maxLightWorld * 0.9, 0.95);
          }

          const warmGlowCenters: Array<{ sx: number; sy: number; r: number }> = [];

          // Props & World Light Sources (Lanterns, Jack-o'-lanterns, Lava, Star Coins, Goals)
          for (const elem of elements) {
            if (hiddenElementIds.has(elem.id) || !isElemInViewport(elem)) continue;
            if (elem.type === 'lantern') {
              const bx = elem.x + elem.width * 0.52;
              const by = elem.y + elem.height * 0.24;
              const rad = maxLightWorld * 1.25;
              carveLight(bx, by, rad, 1);
              warmGlowCenters.push({ sx: toScreenX(bx), sy: toScreenY(by), r: rad * 0.48 * renderWorldScale });
            } else if (elem.type === 'jackolantern') {
              const bx = elem.x + elem.width / 2;
              const by = elem.y + elem.height * 0.6;
              const rad = maxLightWorld * 0.92;
              carveLight(bx, by, rad, 0.96);
              warmGlowCenters.push({ sx: toScreenX(bx), sy: toScreenY(by), r: rad * 0.42 * renderWorldScale });
            } else if (elem.type === 'grass') {
              const grassPal =
                singleThemePal ||
                getThemePaletteAtX(
                  theme,
                  activeCustomTheme,
                  liveMap.themeZones,
                  elem.x + elem.width * 0.5,
                  addonThemes
                );
              if (grassPal.name === 'Halloween') {
                for (const dec of getGrassHalloweenDecorations(elem)) {
                  if (dec.type === 'jackolantern') {
                    carveLight(dec.x, dec.y - 10, maxLightWorld * 0.72, 0.9);
                  }
                }
              }
            } else if (elem.type === 'lava') {
              const segCount = Math.max(1, Math.min(6, Math.ceil(elem.width / 140)));
              for (let s = 0; s < segCount; s++) {
                const lx = elem.x + ((s + 0.5) / segCount) * elem.width;
                carveLight(lx, elem.y + 12, Math.max(115, maxLightWorld * 0.7), 0.78);
              }
            } else if (elem.type === 'starcoin' && !collectedStarCoins.has(elem.id)) {
              carveLight(elem.x + elem.width / 2, elem.y + elem.height / 2, 92, 0.82);
            } else if (
              elem.type === 'flag' ||
              elem.type === 'coinvault' ||
              elem.type === 'checkpoint' ||
              elem.type === 'portal' ||
              elem.type === 'spawn'
            ) {
              carveLight(elem.x + elem.width / 2, elem.y + elem.height / 2, 105, 0.85);
            }
          }

          for (const bolt of enemyProjectiles) {
            carveLight(bolt.x, bolt.y, 46, 0.72);
          }

          fogCtx.globalCompositeOperation = 'source-over';
          ctx.drawImage(fogCanvas, 0, 0);

          // Soft warm lantern ambient bloom on top of fog
          if (warmGlowCenters.length > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            for (const g of warmGlowCenters) {
              const bloom = ctx.createRadialGradient(g.sx, g.sy, 2, g.sx, g.sy, g.r);
              bloom.addColorStop(0, 'rgba(253, 224, 71, 0.18)');
              bloom.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
              bloom.addColorStop(1, 'rgba(245, 158, 11, 0)');
              ctx.fillStyle = bloom;
              ctx.beginPath();
              ctx.arc(g.sx, g.sy, g.r, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }

      // Screen-space Falling Snowflakes, Autumn Leaves & Custom Theme Particles (respects active multi-theme zone)
      if (snowflakes.length > 0) {
        const centerParticlePal =
          singleThemePal ||
          getThemePaletteAtX(
            theme,
            activeCustomTheme,
            liveMap.themeZones,
            camera.x + (canvas.width * 0.5) / renderWorldScale,
            addonThemes
          );
        const pType = centerParticlePal.particleType;
        if (pType && pType !== 'none') {
          const pColor = centerParticlePal.particleColor || '#ffffff';
          ctx.save();
          const stepIdx = lowRamActive ? 2 : 1;
          for (let sIdx = 0; sIdx < snowflakes.length; sIdx += stepIdx) {
            const sf = snowflakes[sIdx];
            ctx.globalAlpha = sf.opacity;
            ctx.fillStyle = sf.color || pColor;
            if (pType === 'rain') {
              ctx.fillRect(sf.x, sf.y, 1.5, 10);
            } else if (pType === 'leaves') {
              ctx.save();
              ctx.translate(sf.x, sf.y);
              ctx.rotate(sf.rot || 0);
              ctx.beginPath();
              ctx.ellipse(0, 0, sf.radius, sf.radius * 0.5, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            } else {
              ctx.beginPath();
              ctx.arc(sf.x, sf.y, sf.radius, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
      }

      if (player.dead && deathAnim.active && !aiLabConfigRef.current?.hideNormalPlayer) {
        const deathProg = Math.min(1, deathAnim.ticksElapsed / Math.max(1, deathAnim.totalTicks));
        const borderProg = Math.min(1, deathProg / 0.88);
        const borderEase = 1 - Math.pow(1 - borderProg, 2.2);
        const padX = canvas.width * 0.44 * borderEase;
        const padY = canvas.height * 0.44 * borderEase;
        const holeW = Math.max(0, canvas.width - padX * 2);
        const holeH = Math.max(0, canvas.height - padY * 2);
        const cornerR = Math.min(38, holeW * 0.25, holeH * 0.25);

        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.rect(0, 0, canvas.width, canvas.height);
        if (holeW > 2 && holeH > 2) {
          ctx.roundRect(padX, padY, holeW, holeH, cornerR);
        }
        ctx.fill('evenodd');

        if (deathProg > 0.85) {
          const fadeOutAlpha = Math.min(1, (deathProg - 0.85) / 0.15);
          ctx.fillStyle = `rgba(0, 0, 0, ${fadeOutAlpha.toFixed(3)})`;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }

        const camXDeath = Math.round(camera.x);
        const camYDeath = Math.round(camera.y);
        const dScreenX = (deathAnim.x + deathAnim.width / 2 - camXDeath) * renderWorldScale;
        const dScreenY = (deathAnim.y + deathAnim.height / 2 - camYDeath) * renderWorldScale;
        const dW = Math.max(10, deathAnim.width * renderWorldScale);
        const dH = Math.max(10, deathAnim.height * renderWorldScale);

        if (dScreenY - dH <= canvas.height + 60) {
          ctx.translate(dScreenX, dScreenY);
          ctx.rotate(deathAnim.angle);
          const deathIsRetro = isRetroAtX(deathAnim.x + deathAnim.width * 0.5);
          const deathIsPaper = isPaperAtX(deathAnim.x + deathAnim.width * 0.5);
          if (deathIsRetro) {
            drawRetroAvatar(
              ctx,
              -dW / 2,
              -dH / 2,
              dW,
              dH,
              player.facing,
              1,
              1,
              avatar,
              1
            );
          } else if (deathIsPaper) {
            drawPaperAvatar(
              ctx,
              -dW / 2,
              -dH / 2,
              dW,
              dH,
              player.facing,
              1,
              1,
              avatar,
              1
            );
          } else {
            drawCharacterAvatar(
              ctx,
              -dW / 2,
              -dH / 2,
              dW,
              dH,
              player.facing,
              1,
              1,
              avatar,
              undefined,
              undefined,
              1,
              Boolean(partyRef.current || isCollabPlaytestRef.current),
              isMoonLightAtX(deathAnim.x + deathAnim.width * 0.5)
            );
          }
        }
        ctx.restore();
      }

      if (paperVictorySketch.active) {
        const elapsedMs = performance.now() - paperVictorySketch.startMs;
        const progress = Math.min(1, elapsedMs / Math.max(1, paperVictorySketch.durationMs));
        drawPaperVictorySketchOverlay(
          ctx,
          canvas.width,
          canvas.height,
          elements,
          progress,
          liveMap.title
        );
      }

      if (isDevOverlayOpen()) {
        const nowPerf = performance.now();
        if (nowPerf - lastDevReportMs >= 180) {
          lastDevReportMs = nowPerf;
          const curElapsedMs = Math.max(0, Math.floor(simElapsedMs));
          reportDevGameplayTelemetry({
            mapId: liveMap.id,
            mapTitle: liveMap.title || 'Untitled Map',
            theme: String(theme || 'classic'),
            gameMode: activeGameMode,
            isVerificationMode,
            isPaused: Boolean(showConsolePauseMenuRef.current),
            playerX: player.x,
            playerY: player.y,
            vx: player.vx,
            vy: player.vy,
            isGrounded: player.isGrounded,
            isDead: player.dead,
            gravityDir,
            cameraX: camera.x,
            cameraY: camera.y,
            worldScale: renderWorldScale,
            elementsTotal: elements.length,
            elementsVisible: visibleElementsCount,
            enemiesActive: runtimeEnemies.length,
            particlesCount: particles.length + trailParticles.length,
            petsActive: runtimePets.length,
            deaths: currentDeaths,
            elapsedMs: curElapsedMs,
            lowRamActive,
            updatedAt: Date.now(),
          });
        }
      }
    };

    let lastDevReportMs = 0;

    // Fixed 60Hz simulation step with multi-tick catch-up (up to 5 ticks/frame)
    // and simulation-locked timer so speed & time remain identical on fast and slow computers
    const FIXED_STEP = 1 / 60;
    const MAX_FRAME_DT = FIXED_STEP * 5;
    let accumulator = FIXED_STEP * 0.5;

    // Frame Loop
    const loop = (time: number) => {
      if (!isRunning) return;
      if (lastTime === null) {
        lastTime = time;
      }

      const fpsCap = fpsCapRef.current;
      if (fpsCap !== 'auto') {
        const minFrameMs = 1000 / fpsCap - 0.3;
        if (time - lastTime < minFrameMs) {
          animationFrameId = requestAnimationFrame(loop);
          return;
        }
      }

      const rawDt = Math.max(0, (time - lastTime) / 1000);
      lastTime = time;

      if (showConsolePauseMenuRef.current || Boolean(activeNpcChatRef.current)) {
        if (pauseStartedAt === null) {
          pauseStartedAt = performance.now();
          inputRef.current.left = false;
          inputRef.current.right = false;
          inputRef.current.up = false;
          inputRef.current.down = false;
          inputRef.current.jumpPressed = false;
          petInputRef.current.left = false;
          petInputRef.current.right = false;
          petInputRef.current.up = false;
          petInputRef.current.down = false;
          petInputRef.current.attackPressed = false;
          resetMobileJoystick();
          resetTouchJump();
          prevArJumpSeqRef.current = arInputRef.current.jumpSeq;
          for (let ei = 0; ei < arExtraPlayersRef.current.length; ei += 1) {
            arExtraPlayersRef.current[ei].prevJumpSeq = arAllInputRefs.current[ei + 1].current.jumpSeq;
          }
        }
        accumulator = FIXED_STEP * 0.5;
      } else {
        if (pauseStartedAt !== null) {
          pauseStartedAt = null;
        }
        const clampedDt = Math.min(rawDt, MAX_FRAME_DT);
        accumulator = Math.min(accumulator + clampedDt, FIXED_STEP * 6);
        let steps = 0;
        while (accumulator >= FIXED_STEP && steps < 5) {
          update(FIXED_STEP);
          accumulator -= FIXED_STEP;
          steps += 1;
        }
      }
      render();

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);

    const handleResetToStartEvent = () => {
      resetToStart();
    };
    window.addEventListener('cag_reset_to_start', handleResetToStartEvent);

    return () => {
      isRunning = false;
      localResetRef.current = null;
      if (aiLabConfigRef.current?.resetPlayerRef) {
        aiLabConfigRef.current.resetPlayerRef.current = null;
      }
      if (aiLabConfigRef.current?.resetWorldRef) {
        aiLabConfigRef.current.resetWorldRef.current = null;
      }
      if (aiLabConfigRef.current?.toggleLeverRef) {
        aiLabConfigRef.current.toggleLeverRef.current = null;
      }
      liveCollabRuntimeRef.current = {};
      pluginRunToken += 1;
      advancePluginCoroutines(999);
      if (pluginNoticeTimerRef.current) {
        window.clearTimeout(pluginNoticeTimerRef.current);
      }
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', resizeCanvas);
      parentObserver?.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointermove', onCanvasPointerMove);
      window.removeEventListener('cag_restart_level', handleRestartEvent);
      window.removeEventListener('cag_reset_to_start', handleResetToStartEvent);
      clearDevGameplayTelemetry();
    };
  }, [map.id, isVerificationMode, party?.roundId]);

  if (aiLabConfig?.hideHud) {
    return (
      <div className="relative w-full h-full overflow-hidden select-none bg-black">
        <canvas ref={canvasRef} className="block w-full h-full cursor-default" />
      </div>
    );
  }

  return (
    <div
      className={
        isFoldedLayout
          ? 'relative flex flex-col w-full h-full overflow-hidden select-none bg-neutral-950'
          : 'relative w-full h-full overflow-hidden select-none bg-black'
      }
    >
      {/* 60fps Isolated Game Canvas (in Foldable L-Shape Mode, top half is strictly the map) */}
      <div
        style={
          isFoldedLayout
            ? { height: foldable.topHeightPx ? `${foldable.topHeightPx}px` : '50dvh' }
            : undefined
        }
        className={
          isFoldedLayout
            ? 'order-1 relative w-full shrink-0 overflow-hidden bg-black'
            : 'contents'
        }
      >
        <canvas ref={canvasRef} className="block w-full h-full cursor-default" />
      </div>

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

      {/* HUD Wrapper: Top Left + Top Right overlays in Standard Mode OR a single Top Bar at the top of the Bottom Half in Foldable L-Shape Mode */}
      <div
        className={
          isFoldedLayout
            ? 'order-3 w-full shrink-0 border-b border-white/15 backdrop-blur-2xl bg-slate-950/75 px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto whitespace-nowrap z-30'
            : 'contents'
        }
      >
      {/* Top Left: Map Info, Active Game Mode & Verification Badge */}
      <div
        className={
          isFoldedLayout
            ? 'flex items-center gap-1.5 shrink-0'
            : 'absolute top-3 left-3 z-20 flex flex-col gap-1.5 pointer-events-none'
        }
      >
        <div className={isFoldedLayout ? 'flex items-center gap-1.5 flex-nowrap' : 'flex flex-wrap items-center gap-2'}>
          {splitBadge && (
            <span className="px-2.5 py-1 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-white/25 text-white font-black text-xs tracking-wide shadow-2xl [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
              {splitBadge}
            </span>
          )}
          {!compactSplitHud && (
            <span className="px-3.5 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-white/25 text-white font-bold text-sm tracking-wide shadow-2xl [text-shadow:0_1px_2px_rgba(0,0,0,0.4)] flex items-center gap-2">
              {endlessConfig && (
                <InfinityIcon className="w-4 h-4 text-emerald-300 shrink-0" />
              )}
              <span>
                {endlessConfig
                  ? `Project Stitch #${endlessHudState.currentMapNumber} · ${endlessHudState.currentMapTitle}`
                  : liveHudMap.title}
              </span>
            </span>
          )}
          {endlessConfig && !compactSplitHud && (
            <span className="px-2.5 py-1 rounded-2xl backdrop-blur-2xl bg-white/10 border border-white/25 text-white text-xs font-extrabold tracking-wide shadow-2xl [text-shadow:0_1px_2px_rgba(0,0,0,0.4)] tabular-nums">
              Stitched: {endlessHudState.mapsCleared} cleared
            </span>
          )}
          {activeGameMode !== 'classic' && (
            <span className="px-2.5 py-1 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-white/25 text-xs font-extrabold tracking-wide shadow-2xl flex items-center gap-1.5 text-amber-200 [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
              {activeGameMode === 'coin_hunt' && <Lock className="w-3.5 h-3.5 text-amber-400" />}
              {activeGameMode === 'speed_trial' && <Timer className="w-3.5 h-3.5 text-cyan-400" />}
              {activeGameMode === 'hardcore' && <Flame className="w-3.5 h-3.5 text-rose-400" />}
              {activeGameMode === 'low_gravity' && <Orbit className="w-3.5 h-3.5 text-violet-400" />}
              <span>
                {activeGameMode === 'coin_hunt'
                  ? 'Coin Vault Hunt'
                  : activeGameMode === 'speed_trial'
                  ? `Speed Trial (${liveHudMap.timeLimitSec || 45}s)`
                  : activeGameMode === 'hardcore'
                  ? 'One-Life Hardcore'
                  : 'Low Gravity'}
              </span>
            </span>
          )}
          {(activeGameMode === 'coin_hunt' || liveHudMap.elements.some((e) => e.type === 'coinvault')) && (
            <span
              className={`px-2.5 py-1 rounded-2xl backdrop-blur-xl text-xs font-extrabold border shadow-lg flex items-center gap-1.5 ${
                totalCoins === 0 || coinsCollected >= totalCoins
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
              }`}
            >
              {totalCoins === 0 || coinsCollected >= totalCoins ? (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Vault Unlocked!</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Vault: {coinsCollected}/{totalCoins} Coins</span>
                </>
              )}
            </span>
          )}
          {isVerificationMode && (
            <span className="px-2.5 py-1 rounded-2xl bg-amber-500 text-black font-extrabold text-xs tracking-wider uppercase animate-pulse shadow-md">
              Verify Run (Beat to Publish!)
            </span>
          )}
          {isCollabPlaytest && (
            <span className="px-2.5 py-1 rounded-2xl backdrop-blur-xl bg-slate-950/60 border border-sky-400/40 text-sky-100 text-xs font-bold shadow-lg flex items-center gap-1.5">
              {collabTransport.mode === 'webrtc-p2p' || collabTransport.mode === 'online-ws' || collabTransport.mode === 'webrtc-serverless' ? (
                <Globe className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
              ) : (
                <Wifi className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              )}
              <span>
                Live Collab ·{' '}
                {collabPeerCounts.verifying > 0 && collabPeerCounts.editing > 0
                  ? `${collabPeerCounts.verifying} verifying · ${collabPeerCounts.editing} editing`
                  : collabPeerCounts.verifying > 0
                  ? `${collabPeerCounts.verifying} verifying`
                  : collabPeerCounts.editing > 0
                  ? `${collabPeerCounts.editing} editing`
                  : 'Synced'}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Coin Vault Locked / Unlocked Floating Toast */}
      {vaultLockedNotice && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-black/75 border border-amber-400/50 shadow-2xl flex items-center gap-2 text-amber-200 text-xs font-extrabold">
            <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{vaultLockedNotice}</span>
          </div>
        </div>
      )}
      {vaultJustUnlocked && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-emerald-950/85 border border-emerald-400/60 shadow-2xl flex items-center gap-2 text-emerald-200 text-xs font-extrabold">
            <Unlock className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>All coins collected! Coin Vault Unlocked — head to the Vault!</span>
          </div>
        </div>
      )}
      {pluginNotice && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-slate-950/45 border border-white/35 shadow-2xl text-white text-xs font-extrabold">
            {pluginNotice}
          </div>
        </div>
      )}
      {doorLockedNotice && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-black/70 border border-amber-400/50 shadow-2xl flex items-center gap-2 text-amber-100 text-xs font-extrabold">
            <Lock className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{doorLockedNotice}</span>
          </div>
        </div>
      )}
      {!compactSplitHud && mapChatToast && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-30 max-w-sm w-[calc(100vw-2rem)]">
          <div className="px-4 py-2.5 rounded-2xl backdrop-blur-2xl bg-slate-950/60 border border-sky-300/50 shadow-2xl flex items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl backdrop-blur-xl bg-sky-500/30 border border-sky-300/50 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-sky-300" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black text-sky-200 truncate">{mapChatToast.title}</div>
                <div className="text-[11px] text-white/90 truncate">{mapChatToast.body}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onOpenChat && !isVerificationMode && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    const rid = mapChatToast.roomId;
                    setMapChatToast(null);
                    onOpenChat(rid);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-sky-500/85 hover:bg-sky-400 text-white text-[11px] font-black cursor-pointer"
                >
                  Chat
                </button>
              )}
              <button
                type="button"
                onClick={() => setMapChatToast(null)}
                className="p-1 rounded-lg hover:bg-white/15 text-white/75 hover:text-white cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {!compactSplitHud &&
        party &&
        !skinPartyWarningDismissed &&
        isValidCubeSkinDataUrl(avatar.customSkinImg) && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-md w-[calc(100vw-2rem)]">
            <div className="px-3.5 py-2 rounded-2xl backdrop-blur-2xl bg-amber-500/20 border border-amber-400/50 shadow-xl flex items-center justify-between gap-2.5 text-amber-50">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="text-[11px] font-bold">
                  Custom cube skins are local only and hidden in multiplayer. Your Cube Color is shown instead.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSkinPartyWarningDismissed(true)}
                className="p-1 rounded-lg hover:bg-white/15 text-amber-100 cursor-pointer shrink-0"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Top Right: Stats Cluster & Control Actions */}
      <div
        className={
          isFoldedLayout
            ? 'flex items-center gap-1.5 shrink-0'
            : 'absolute top-4 right-4 z-20 flex items-center gap-2'
        }
      >
        {/* Party Badge & Voice Chat Toggle (hidden in Console Mode since Party Info lives in bottom-left 1/7th) */}
        {party && !consoleMode && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-950/45 backdrop-blur-xl border border-white/25 text-xs font-bold text-emerald-200 shadow-lg">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              {party.scope === 'online'
                ? `Online ${party.id}`
                : `Room ${formatRoomCode(party.id)}`}
            </span>
            <span className="text-[10px] text-neutral-300 font-normal">
              ({party.gameMode === 'race' ? 'Race' : party.gameMode === 'coop' ? 'Co-op' : 'Hangout'} ·{' '}
              {Object.keys(party.players || {}).length})
            </span>
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                toggleRoomVoice(party.id);
              }}
              title={
                roomVoice.enabled && !roomVoice.muted
                  ? 'Mute room voice'
                  : 'Enable room voice'
              }
              className={`ml-1 px-2 py-0.5 rounded-xl border text-[10px] font-extrabold flex items-center gap-1 transition cursor-pointer ${
                roomVoice.enabled && !roomVoice.muted
                  ? 'bg-emerald-500/30 border-emerald-300/60 text-emerald-100'
                  : 'bg-white/10 border-white/20 text-white/80 hover:bg-white/20'
              }`}
            >
              {roomVoice.enabled && !roomVoice.muted ? (
                <Mic className="w-3 h-3 text-emerald-300" />
              ) : (
                <MicOff className="w-3 h-3 text-white/70" />
              )}
              <span>Voice</span>
            </button>
          </div>
        )}

        {/* Leader: World Back-and-Forth Stage Controls */}
        {party && party.worldData && Array.isArray(party.worldData.levels) && party.worldData.levels.length > 0 && (
          <div className="flex items-center gap-1 px-2 py-1 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/25 text-xs font-bold text-white shadow-lg">
            {isHost && (
              <button
                type="button"
                disabled={(party.worldStageIndex || 0) <= 0}
                onClick={async () => {
                  const prevIdx = Math.max(0, (party.worldStageIndex || 0) - 1);
                  const entry = party.worldData?.levels?.[prevIdx];
                  if (!entry) return;
                  sounds.playClick();
                  const resolved = await resolveWorldStageMap(entry);
                  selectPartyWorldStage(party.id, prevIdx, resolved, true);
                }}
                title="Previous World Stage"
                className="p-1 rounded-xl hover:bg-white/20 disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="px-1.5 text-[11px] font-black text-amber-200 whitespace-nowrap">
              {party.worldData.title}: Stage {(party.worldStageIndex || 0) + 1}/{party.worldData.levels.length}
            </span>
            {isHost && (
              <button
                type="button"
                disabled={(party.worldStageIndex || 0) >= party.worldData.levels.length - 1}
                onClick={async () => {
                  const maxIdx = (party.worldData?.levels?.length || 1) - 1;
                  const nextIdx = Math.min(maxIdx, (party.worldStageIndex || 0) + 1);
                  const entry = party.worldData?.levels?.[nextIdx];
                  if (!entry) return;
                  sounds.playClick();
                  const resolved = await resolveWorldStageMap(entry);
                  selectPartyWorldStage(party.id, nextIdx, resolved, true);
                }}
                title="Next World Stage"
                className="p-1 rounded-xl hover:bg-white/20 disabled:opacity-35 transition cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Timer */}
        <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-white/25 text-white font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-1.5 tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
          <Timer className="w-3.5 h-3.5 text-white/80" />
          <span ref={timerDisplayRef}>0.00s</span>
        </div>

        {/* Coins if any */}
        {(totalCoins > 0 || Boolean(endlessConfig)) && (
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-white/25 text-yellow-200 font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-1.5 tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
            <CircleDollarSign className="w-3.5 h-3.5 text-yellow-300" />
            <span>
              {endlessConfig ? coinsCollected : `${coinsCollected} / ${totalCoins}`}
            </span>
          </div>
        )}

        {/* Star Coins (3-slot tracker when level has Star Coins) */}
        {totalStarCoins > 0 && (
          <div
            title={`Star Coins collected (${starCoinsCollected}/${totalStarCoins})`}
            className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-amber-300/35 shadow-2xl flex items-center gap-1.5"
          >
            {Array.from({ length: totalStarCoins }).map((_, idx) => {
              const filled = idx < starCoinsCollected;
              return (
                <Star
                  key={idx}
                  className={`w-4 h-4 transition-transform ${
                    filled
                      ? 'text-amber-300 fill-amber-300 scale-105 drop-shadow-[0_0_6px_rgba(252,211,77,0.75)]'
                      : 'text-white/25 fill-white/5'
                  }`}
                />
              );
            })}
            <span className="ml-0.5 font-mono font-bold text-xs text-amber-200 tabular-nums">
              {starCoinsCollected}/{totalStarCoins}
            </span>
          </div>
        )}

        {/* Held Keys Inventory Pill */}
        {Object.values(heldKeysHud).some((count) => count > 0) && (
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-white/25 text-white font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-2">
            {(['gold', 'red', 'blue', 'green', 'purple', 'treasure'] as KeyColor[]).map((kc) => {
              const cnt = heldKeysHud[kc] || 0;
              if (cnt <= 0) return null;
              const pal = KEY_COLOR_PALETTE[kc];
              return (
                <span key={kc} className="flex items-center gap-1" title={`${pal.label} Key`}>
                  <KeyIcon className="w-3.5 h-3.5" style={{ color: pal.primary }} />
                  <span className="tabular-nums">{cnt}</span>
                </span>
              );
            })}
          </div>
        )}

        {/* Active Invisibility Status Pill */}
        {invisHud && invisHud.remaining > 0 && (
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-cyan-950/35 border border-cyan-300/35 text-cyan-200 font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-2 tabular-nums">
            <EyeOff className="w-3.5 h-3.5 text-cyan-300" />
            <span>Invisible</span>
            <span className="text-white">{invisHud.remaining.toFixed(1)}s</span>
            <div className="w-12 h-1.5 rounded-full bg-black/45 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all duration-75"
                style={{
                  width: `${Math.max(4, Math.min(100, (invisHud.remaining / Math.max(0.5, invisHud.total)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Cubio Expansion Pack Active Powerup HUD Pills */}
        {expansionHud?.morphKind && (
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-purple-950/40 border border-purple-300/40 text-purple-100 font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-2 tabular-nums">
            <span className="capitalize">{expansionHud.morphKind} Morph</span>
            <span className="text-white">
              {expansionHud.morphInfinite ? 'Active' : `${expansionHud.morphRemaining.toFixed(1)}s`}
            </span>
          </div>
        )}
        {expansionHud && expansionHud.magnetRemaining > 0 && (
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-rose-950/40 border border-rose-300/40 text-rose-100 font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-2 tabular-nums">
            <span>Magnet</span>
            <span className="text-white">{expansionHud.magnetRemaining.toFixed(1)}s</span>
          </div>
        )}
        {expansionHud && expansionHud.slowmoRemaining > 0 && (
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-cyan-950/40 border border-cyan-300/40 text-cyan-100 font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-2 tabular-nums">
            <span>Slow-Mo</span>
            <span className="text-white">{expansionHud.slowmoRemaining.toFixed(1)}s</span>
          </div>
        )}
        {expansionHud && expansionHud.phaseRemaining > 0 && (
          <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-900/45 border border-white/40 text-slate-100 font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-2 tabular-nums">
            <span>Phase</span>
            <span className="text-white">{expansionHud.phaseRemaining.toFixed(1)}s</span>
          </div>
        )}

        {/* Unread Chat Indicator Pill while in Map */}
        {!compactSplitHud && mapChatUnread > 0 && (
          <button
            type="button"
            onClick={() => {
              if (onOpenChat && !isVerificationMode) {
                sounds.playClick();
                onOpenChat();
              }
            }}
            title={
              onOpenChat && !isVerificationMode
                ? `${mapChatUnread} unread chat message${mapChatUnread === 1 ? '' : 's'} (Click to open Chat)`
                : `${mapChatUnread} unread chat message${mapChatUnread === 1 ? '' : 's'}`
            }
            className={`px-3 py-1.5 rounded-2xl bg-sky-500/30 backdrop-blur-2xl text-sky-100 font-mono font-bold text-xs sm:text-sm border border-sky-300/45 shadow-2xl flex items-center gap-1.5 tabular-nums ${
              onOpenChat && !isVerificationMode ? 'hover:bg-sky-500/45 cursor-pointer' : 'cursor-default'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-sky-300" />
            <span>{mapChatUnread}</span>
          </button>
        )}

        {/* Deaths */}
        <div className="px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-950/25 border border-white/25 text-rose-200 font-mono font-bold text-xs sm:text-sm shadow-2xl flex items-center gap-1.5 tabular-nums [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]">
          <Skull className="w-3.5 h-3.5 text-rose-300" />
          <span>{deaths}</span>
        </div>

        {/* Split Screen Local Side Restart */}
        {compactSplitHud && (
          <button
            onClick={() => {
              sounds.playClick();
              if (localResetRef.current) {
                localResetRef.current();
              }
            }}
            title="Restart This Side"
            className="p-2 rounded-2xl backdrop-blur-2xl bg-slate-950/25 hover:bg-white/20 text-white/90 hover:text-white border border-white/25 shadow-2xl transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        )}

        {/* End Project Stitch Run Button */}
        {!compactSplitHud && endlessConfig && (
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              endlessFinishRef.current?.();
            }}
            title="Finish Project Stitch & Claim Summary"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-rose-500/30 hover:bg-rose-500/45 text-white font-bold text-xs sm:text-sm border border-rose-300/45 shadow-2xl transition cursor-pointer [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]"
          >
            <Flag className="w-3.5 h-3.5 text-rose-200" />
            <span>End Stitch</span>
          </button>
        )}

        {/* Back to Editor (Instant Playtest Return) */}
        {!compactSplitHud && (isEditorPlaytest || isVerificationMode) && (
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onExit();
            }}
            title="Return to Level Editor (Esc or B)"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm border border-white/35 shadow-2xl transition cursor-pointer [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Editor</span>
          </button>
        )}

        {/* Pause Menu Button */}
        {!compactSplitHud && (
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              setPauseMenuTab('main');
              setShowConsolePauseMenu(true);
            }}
            title={consoleMode ? 'Pause Menu' : 'Pause Menu (P)'}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl backdrop-blur-2xl bg-slate-950/25 hover:bg-white/20 text-white font-bold text-xs sm:text-sm border border-white/25 shadow-2xl transition cursor-pointer [text-shadow:0_1px_2px_rgba(0,0,0,0.4)]"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
        )}
      </div>
      </div>

      {/* Race Countdown Overlay */}
      {party && party.gameMode === 'race' && countdown !== null && (
        <div className="absolute inset-0 z-40 flex items-center justify-center pointer-events-none">
          <div className="px-10 py-7 rounded-3xl backdrop-blur-2xl bg-black/70 border border-white/20 shadow-2xl text-center">
            <div
              className={`font-mono font-black ${
                countdown === 0 ? 'text-6xl text-emerald-400 animate-bounce' : 'text-7xl text-amber-400 animate-pulse'
              }`}
            >
              {countdown === 0 ? 'GO' : countdown}
            </div>
            <div className="text-xs uppercase font-extrabold tracking-widest text-neutral-300 mt-2">
              {countdown === 0 ? 'Sprint to the Flag' : 'Race Starting'}
            </div>
          </div>
        </div>
      )}

      {/* Free Play Flag Celebration Banner (Non-blocking) */}
      {party && party.gameMode === 'free' && freeFlagBanner && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none text-center">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-black/70 border border-emerald-400/50 shadow-xl flex items-center gap-2 text-white text-xs font-bold">
            <Flag className="w-4 h-4 text-emerald-400" />
            <span>Goal reached! Keep roaming or switch maps anytime.</span>
          </div>
        </div>
      )}

      {/* Race Waiting / Leader HUD Banner */}
      {party && party.gameMode === 'race' && localFinished && !partyFinishSnapshot.allFinished && !partyResultsTriggeredRef.current && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 text-center">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-white/[0.12] border border-emerald-300/35 shadow-2xl flex items-center gap-3 text-white text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>
              You reached the flag! Waiting for others ({partyFinishSnapshot.finishedCount}/{partyFinishSnapshot.totalConnected} finished)
            </span>
            <button
              onClick={() => setRaceGraceExpired(true)}
              className="px-2.5 py-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-bold transition cursor-pointer"
            >
              Show Results Now
            </button>
          </div>
        </div>
      )}
      {party && party.gameMode === 'race' && !localFinished && party.results?.winnerId && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none text-center">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-2xl bg-white/[0.12] border border-amber-300/35 shadow-2xl flex items-center gap-2 text-white text-xs font-bold">
            <Flag className="w-4 h-4 text-amber-300" />
            <span>
              {party.results.winnerName || 'A player'} reached the flag! Finish within 15s to claim your spot!
            </span>
          </div>
        </div>
      )}

      {/* Co-op Waiting Status Banner (4-8 Players) */}
      {party && party.gameMode === 'coop' && localFinished && !partyFinishSnapshot.allFinished && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none text-center">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-black/70 border border-emerald-400/40 shadow-xl flex items-center gap-2 text-white text-xs font-bold">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>
              You reached the flag! Waiting for remaining players ({partyFinishSnapshot.finishedCount}/
              {partyFinishSnapshot.totalConnected} arrived)
            </span>
          </div>
        </div>
      )}
      {party && party.gameMode === 'coop' && !localFinished && partyFinishSnapshot.peerArrivedNames.length > 0 && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 pointer-events-none text-center">
          <div className="px-5 py-2.5 rounded-2xl backdrop-blur-xl bg-black/70 border border-amber-400/40 shadow-xl flex items-center gap-2 text-white text-xs font-bold">
            <Flag className="w-4 h-4 text-amber-400" />
            <span>
              {partyFinishSnapshot.peerArrivedNames.length === 1
                ? `${partyFinishSnapshot.peerArrivedNames[0]} reached the flag!`
                : `${partyFinishSnapshot.finishedCount}/${partyFinishSnapshot.totalConnected} players at the flag!`}{' '}
              Reach the checkered flag to complete the level!
            </span>
          </div>
        </div>
      )}

      {/* Control Hint Banner at Bottom Center (hidden in Console Mode, Compact Split Screen, Foldable Mode, or when disabled) */}
      {!compactSplitHud &&
        !touchEnabled &&
        !consoleMode &&
        !isFoldedLayout &&
        gameplayPrefs.showControlHints && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none text-center">
            <span className="text-[11px] font-medium tracking-wide text-neutral-300 backdrop-blur-xl bg-black/60 px-4 py-1.5 rounded-2xl border border-white/15 shadow-lg">
              {formatKeyList(controlBindings.keyboard.moveLeft)} /{' '}
              {formatKeyList(controlBindings.keyboard.moveRight)} to Move ·{' '}
              {formatKeyList(controlBindings.keyboard.jump)} to Jump ·{' '}
              {formatKeyList(controlBindings.keyboard.pause)} to Pause ·{' '}
              {formatKeyList(controlBindings.keyboard.restart)} to Reset · Esc to Exit
            </span>
          </div>
        )}

      {/* Foldable L-Shape Bottom Control Deck (Joystick + Jump Button at bottom of lower half) */}
      {isFoldedLayout && !consoleMode && (
        <div className="order-4 flex-1 min-h-0 w-full backdrop-blur-2xl bg-slate-950/65 px-5 sm:px-8 pb-5 pt-3 flex flex-col justify-end relative overflow-hidden">
          {!touchEnabled ? (
            <div className="my-auto text-center text-xs text-slate-300 font-semibold">
              Open Pause to enable touch joystick and jump controls.
            </div>
          ) : (
            <div
              className={`w-full flex items-end justify-between gap-4 ${
                joystickSide === 'right' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              {/* Left / Right Virtual Joystick */}
              <div className="pointer-events-auto select-none">
                <div
                  ref={joystickZoneRef}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    sounds.unlock();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    joystickPointerIdRef.current = e.pointerId;
                    updateMobileJoystickFromPoint(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (joystickPointerIdRef.current !== e.pointerId) return;
                    e.preventDefault();
                    updateMobileJoystickFromPoint(e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    if (joystickPointerIdRef.current !== e.pointerId) return;
                    e.preventDefault();
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    resetMobileJoystick();
                  }}
                  onPointerCancel={(e) => {
                    if (joystickPointerIdRef.current !== e.pointerId) return;
                    resetMobileJoystick();
                  }}
                  style={{ touchAction: 'none' }}
                  className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full backdrop-blur-2xl bg-white/[0.08] border-2 border-white/25 shadow-2xl flex items-center justify-center cursor-pointer"
                >
                  <div className="absolute inset-4 rounded-full border border-white/15 bg-white/[0.03] pointer-events-none" />
                  {gameplayPrefs.mobileControlStyle !== 'side_by_side' && (
                    <ArrowUp
                      className={`absolute top-2.5 sm:top-3 w-5 h-5 pointer-events-none transition-colors ${
                        joystickKnob.y <= -18 ? 'text-cyan-300' : 'text-white/40'
                      }`}
                    />
                  )}
                  <ChevronLeft
                    className={`absolute left-2.5 sm:left-3 w-5 h-5 pointer-events-none transition-colors ${
                      joystickKnob.x <= -14 ? 'text-cyan-300' : 'text-white/40'
                    }`}
                  />
                  <ChevronRight
                    className={`absolute right-2.5 sm:right-3 w-5 h-5 pointer-events-none transition-colors ${
                      joystickKnob.x >= 14 ? 'text-cyan-300' : 'text-white/40'
                    }`}
                  />
                  <div
                    style={{
                      transform: `translate3d(${joystickKnob.x}px, ${joystickKnob.y}px, 0)`,
                    }}
                    className={`w-14 h-14 sm:w-[70px] sm:h-[70px] rounded-full backdrop-blur-xl bg-white/25 border-2 border-white/50 shadow-2xl pointer-events-none flex items-center justify-center ${
                      joystickKnob.x === 0 && joystickKnob.y === 0
                        ? 'transition-transform duration-150 ease-out'
                        : ''
                    }`}
                  >
                    <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/25 border border-white/40" />
                  </div>
                </div>
              </div>

              {/* Dedicated Jump Button + Tiny Play Random Map Button (Blurred Transparent Glass) */}
              <div className="pointer-events-auto select-none flex items-end gap-2">
                {!isVerificationMode && !party && !endlessConfig && onPlayAnother && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sounds.unlock();
                      sounds.playClick();
                      onPlayAnother();
                    }}
                    style={{ touchAction: 'none' }}
                    aria-label="Play Random Map"
                    className="px-2.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/[0.10] hover:bg-white/[0.18] active:scale-95 border border-white/30 text-white shadow-xl flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black leading-tight cursor-pointer transition"
                  >
                    <Shuffle className="w-3.5 h-3.5 shrink-0 text-cyan-200" />
                    <span className="max-w-[68px] sm:max-w-none text-left">
                      Play Random Map
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    sounds.unlock();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    touchJumpPointerIdRef.current = e.pointerId;
                    touchJumpHeldRef.current = true;
                    setTouchJumpActive(true);
                  }}
                  onPointerUp={(e) => {
                    if (touchJumpPointerIdRef.current !== e.pointerId) return;
                    e.preventDefault();
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                    resetTouchJump();
                  }}
                  onPointerCancel={(e) => {
                    if (touchJumpPointerIdRef.current !== e.pointerId) return;
                    resetTouchJump();
                  }}
                  style={{ touchAction: 'none' }}
                  aria-label="Jump"
                  className={`w-28 h-28 sm:w-36 sm:h-36 rounded-full backdrop-blur-2xl border-2 shadow-2xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform ${
                    touchJumpActive
                      ? 'bg-sky-400/35 border-cyan-300 text-white scale-95 shadow-cyan-500/30'
                      : 'bg-white/[0.10] hover:bg-white/[0.16] border-white/30 text-white'
                  }`}
                >
                  <ArrowUp
                    className={`w-8 h-8 sm:w-9 sm:h-9 transition-colors ${
                      touchJumpActive ? 'text-cyan-200' : 'text-white'
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-black tracking-wide uppercase">
                    Jump
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Standard Mode Mobile Touch Screen Controls (Joystick or Side-by-Side + Jump, disabled in Console Mode & Foldable Mode) */}
      {!isFoldedLayout && touchEnabled && !consoleMode && (
        gameplayPrefs.mobileControlStyle === 'side_by_side' ? (
          <>
            {/* Side-by-Side Left / Right Blurred Transparent Glass Joystick */}
            <div
              className={`absolute ${
                joystickSide === 'right' ? 'right-5' : 'left-5'
              } bottom-5 z-30 pointer-events-auto select-none`}
            >
              <div
                ref={joystickZoneRef}
                onPointerDown={(e) => {
                  e.preventDefault();
                  sounds.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  joystickPointerIdRef.current = e.pointerId;
                  updateMobileJoystickFromPoint(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (joystickPointerIdRef.current !== e.pointerId) return;
                  e.preventDefault();
                  updateMobileJoystickFromPoint(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (joystickPointerIdRef.current !== e.pointerId) return;
                  e.preventDefault();
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  resetMobileJoystick();
                }}
                onPointerCancel={(e) => {
                  if (joystickPointerIdRef.current !== e.pointerId) return;
                  resetMobileJoystick();
                }}
                style={{ touchAction: 'none' }}
                aria-label="Left and Right Joystick"
                className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-full backdrop-blur-2xl bg-white/[0.08] border-2 border-white/25 shadow-2xl flex items-center justify-center cursor-pointer"
              >
                <div className="absolute inset-4 rounded-full border border-white/15 bg-white/[0.03] pointer-events-none" />
                <ChevronLeft
                  className={`absolute left-2.5 sm:left-3 w-5 h-5 pointer-events-none transition-colors ${
                    joystickKnob.x <= -14 ? 'text-cyan-300' : 'text-white/45'
                  }`}
                />
                <ChevronRight
                  className={`absolute right-2.5 sm:right-3 w-5 h-5 pointer-events-none transition-colors ${
                    joystickKnob.x >= 14 ? 'text-cyan-300' : 'text-white/45'
                  }`}
                />
                <div
                  style={{
                    transform: `translate3d(${joystickKnob.x}px, ${joystickKnob.y}px, 0)`,
                  }}
                  className={`w-14 h-14 sm:w-[70px] sm:h-[70px] rounded-full backdrop-blur-xl bg-white/25 border-2 border-white/50 shadow-2xl pointer-events-none flex items-center justify-center ${
                    joystickKnob.x === 0 && joystickKnob.y === 0
                      ? 'transition-transform duration-150 ease-out'
                      : ''
                  }`}
                >
                  <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/25 border border-white/40" />
                </div>
              </div>
            </div>

            {/* Dedicated Jump Button + Tiny Play Random Map Button (Blurred Transparent Glass, Opposite Side) */}
            <div
              className={`absolute ${
                joystickSide === 'right' ? 'left-5' : 'right-5'
              } bottom-5 z-30 pointer-events-auto select-none flex items-end gap-2`}
            >
              {!isVerificationMode && !party && !endlessConfig && onPlayAnother && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    sounds.unlock();
                    sounds.playClick();
                    onPlayAnother();
                  }}
                  style={{ touchAction: 'none' }}
                  aria-label="Play Random Map"
                  className="px-2.5 py-2 rounded-2xl backdrop-blur-2xl bg-white/[0.10] hover:bg-white/[0.18] active:scale-95 border border-white/30 text-white shadow-xl flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black leading-tight cursor-pointer transition"
                >
                  <Shuffle className="w-3.5 h-3.5 shrink-0 text-cyan-200" />
                  <span className="max-w-[68px] sm:max-w-none text-left">
                    Play Random Map
                  </span>
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  sounds.unlock();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  touchJumpPointerIdRef.current = e.pointerId;
                  touchJumpHeldRef.current = true;
                  setTouchJumpActive(true);
                }}
                onPointerUp={(e) => {
                  if (touchJumpPointerIdRef.current !== e.pointerId) return;
                  e.preventDefault();
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  resetTouchJump();
                }}
                onPointerCancel={(e) => {
                  if (touchJumpPointerIdRef.current !== e.pointerId) return;
                  resetTouchJump();
                }}
                style={{ touchAction: 'none' }}
                aria-label="Jump"
                className={`w-24 h-24 sm:w-28 sm:h-28 rounded-full backdrop-blur-2xl border-2 shadow-2xl flex flex-col items-center justify-center gap-1 cursor-pointer transition-transform ${
                  touchJumpActive
                    ? 'bg-sky-400/35 border-cyan-300 text-white scale-95 shadow-cyan-500/30'
                    : 'bg-white/[0.10] hover:bg-white/[0.16] border-white/30 text-white'
                }`}
              >
                <ArrowUp
                  className={`w-8 h-8 sm:w-9 sm:h-9 transition-colors ${
                    touchJumpActive ? 'text-cyan-200' : 'text-white'
                  }`}
                />
                <span className="text-xs sm:text-sm font-black tracking-wide uppercase">
                  Jump
                </span>
              </button>
            </div>
          </>
        ) : (
          <div
            className={`absolute ${
              joystickSide === 'right' ? 'right-6' : 'left-6'
            } bottom-6 z-30 pointer-events-auto select-none`}
          >
            <div
              ref={joystickZoneRef}
              onPointerDown={(e) => {
                e.preventDefault();
                sounds.unlock();
                e.currentTarget.setPointerCapture(e.pointerId);
                joystickPointerIdRef.current = e.pointerId;
                updateMobileJoystickFromPoint(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                e.preventDefault();
                updateMobileJoystickFromPoint(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                e.preventDefault();
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                resetMobileJoystick();
              }}
              onPointerCancel={(e) => {
                if (joystickPointerIdRef.current !== e.pointerId) return;
                resetMobileJoystick();
              }}
              style={{ touchAction: 'none' }}
              className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full backdrop-blur-2xl bg-black/30 border-2 border-white/25 shadow-2xl flex items-center justify-center opacity-80 cursor-pointer"
            >
              {/* Inner Glass Guide Ring */}
              <div className="absolute inset-4 rounded-full border border-white/15 bg-white/[0.03] pointer-events-none" />

              {/* Subtle Directional Chevrons */}
              <ArrowUp
                className={`absolute top-3 w-5 h-5 pointer-events-none transition-colors ${
                  joystickKnob.y <= -18 ? 'text-cyan-300' : 'text-white/40'
                }`}
              />
              <ChevronLeft
                className={`absolute left-3 w-5 h-5 pointer-events-none transition-colors ${
                  joystickKnob.x <= -14 ? 'text-cyan-300' : 'text-white/40'
                }`}
              />
              <ChevronRight
                className={`absolute right-3 w-5 h-5 pointer-events-none transition-colors ${
                  joystickKnob.x >= 14 ? 'text-cyan-300' : 'text-white/40'
                }`}
              />

              {/* Translucent Blurred Glass Thumbstick Knob */}
              <div
                style={{
                  transform: `translate3d(${joystickKnob.x}px, ${joystickKnob.y}px, 0)`,
                }}
                className={`w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full backdrop-blur-xl bg-white/25 border-2 border-white/50 shadow-2xl pointer-events-none flex items-center justify-center ${
                  joystickKnob.x === 0 && joystickKnob.y === 0
                    ? 'transition-transform duration-150 ease-out'
                    : ''
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-white/25 border border-white/40" />
              </div>
            </div>
          </div>
        )
      )}
      {/* Clean Blurred Transparent Glass Pause Menu */}
      {showConsolePauseMenu && (
        <div
          data-console-menu-open="true"
          className="fixed inset-0 z-50 backdrop-blur-3xl bg-slate-950/55 p-3.5 sm:p-6 lg:p-8 flex items-center justify-center text-white"
          onClick={() => setShowConsolePauseMenu(false)}
        >
          <div
            className="w-full max-w-5xl max-h-[92vh] overflow-y-auto flex flex-col lg:flex-row items-stretch gap-4 sm:gap-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex-1 min-w-0 rounded-3xl backdrop-blur-3xl bg-white/[0.08] border border-white/20 shadow-2xl p-4 sm:p-5 space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-white/15">
                <div className="flex items-center gap-2.5 min-w-0">
                  {pauseMenuTab === 'settings' && (
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setPauseMenuTab('main');
                      }}
                      className="px-3 py-2 rounded-2xl backdrop-blur-xl bg-white/12 hover:bg-white/22 border border-white/20 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-black tracking-tight truncate">
                      {pauseMenuTab === 'settings' ? 'Settings' : liveHudMap.title}
                    </h2>
                    <p className="text-xs text-slate-300 mt-0.5 truncate">
                      {pauseMenuTab === 'settings'
                        ? 'General preferences, controller remapping & display'
                        : idleAutoPaused
                        ? 'Paused · Fell asleep after inactivity · Press Resume to wake up'
                        : consoleMode
                        ? 'D-Pad / L-Stick to Select · A to Confirm · Pause or B to Resume'
                        : `Paused · Press ${formatKeyList(controlBindings.keyboard.pause)} to Resume`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                    className="p-2.5 rounded-2xl backdrop-blur-xl bg-white/12 hover:bg-white/22 border border-white/20 transition cursor-pointer"
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-300" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-300" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Resume"
                    onClick={() => {
                      sounds.playClick();
                      setShowConsolePauseMenu(false);
                    }}
                    className="px-4 py-2 rounded-2xl backdrop-blur-xl bg-emerald-500/80 hover:bg-emerald-400/90 border border-emerald-300/45 text-xs font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Resume</span>
                  </button>
                </div>
              </div>

              {pauseMenuTab === 'settings' ? (
                <div className="space-y-3">
                  {/* Pause Settings Sub-Tabs */}
                  <div className="flex items-center gap-1.5 p-1 rounded-2xl backdrop-blur-xl bg-white/[0.06] border border-white/15 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setPauseSettingsSection('general');
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                        pauseSettingsSection === 'general'
                          ? 'bg-sky-500/80 text-white shadow-sm'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>General</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setPauseSettingsSection('controls');
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                        pauseSettingsSection === 'controls'
                          ? 'bg-indigo-500/85 text-white shadow-sm'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Gamepad2 className="w-3.5 h-3.5" />
                      <span>Controls &amp; Remap</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setPauseSettingsSection('display');
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition cursor-pointer ${
                        pauseSettingsSection === 'display'
                          ? 'bg-emerald-500/80 text-white shadow-sm'
                          : 'text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Display</span>
                    </button>
                  </div>

                  {pauseSettingsSection === 'controls' ? (
                    <ControlsRemapPanel variant="pause" />
                  ) : pauseSettingsSection === 'display' ? (
                    <div className="rounded-2xl backdrop-blur-xl bg-white/[0.06] border border-white/15 divide-y divide-white/10 overflow-hidden">
                      {/* Frame Rate (FPS) */}
                      <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2.5 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-300 shrink-0">
                            <Gauge className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Frame Rate (FPS)</div>
                            <div className="text-[11px] text-slate-300">
                              {fpsCapSetting === 'auto'
                                ? 'Auto display refresh rate'
                                : `Capped at ${fpsCapSetting} FPS`}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                          {(['auto', 30, 60, 120] as FpsCapOption[]).map((option) => {
                            const selected = fpsCapSetting === option;
                            return (
                              <button
                                key={String(option)}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  setFpsCap(option);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                                  selected
                                    ? 'bg-sky-500/80 text-white shadow-sm'
                                    : 'text-slate-200 hover:bg-white/15'
                                }`}
                              >
                                {option === 'auto' ? 'Auto' : `${option} FPS`}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Chromebook & 4 GB RAM Mode */}
                      <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 shrink-0">
                            <Cpu className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white flex flex-wrap items-center gap-2">
                              <span>Chromebook &amp; 4 GB RAM Mode</span>
                              <span
                                className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                                  lowRamActiveSetting
                                    ? 'bg-emerald-500/25 text-emerald-200'
                                    : 'bg-white/10 text-slate-300'
                                }`}
                              >
                                {lowRamActiveSetting ? 'Active' : 'Standard'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300">
                              {detectedLowRamHardware
                                ? 'Lightweight terrain culling & reduced particles'
                                : 'Optimize rendering for lower memory devices'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                          {(['auto', 'on', 'off'] as LowRamModeOption[]).map((opt) => {
                            const selected = lowRamModeSetting === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  setLowRamMode(opt);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                                  selected
                                    ? 'bg-emerald-500/80 text-white shadow-sm'
                                    : 'text-slate-200 hover:bg-white/15'
                                }`}
                              >
                                {opt === 'auto' ? 'Auto' : opt === 'on' ? 'Always On' : 'Off'}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Liquid Glass */}
                      <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2.5 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-300 shrink-0">
                            <Sparkles className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white flex flex-wrap items-center gap-2">
                              <span>Liquid Glass</span>
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-white/10 text-slate-200">
                                {liquidGlassSetting.active
                                  ? `Active (${liquidGlassSetting.platform})`
                                  : liquidGlassSetting.supported
                                  ? 'Disabled'
                                  : 'Fallback Glass'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300">
                              {liquidGlassSetting.supported
                                ? `Toggle Liquid Glass optics for ${liquidGlassSetting.platform}`
                                : 'Clean blurred transparent glass active'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            liquidGlassSetting.setEnabled(!liquidGlassSetting.enabled);
                          }}
                          className={`px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                            liquidGlassSetting.enabled && liquidGlassSetting.supported
                              ? 'bg-sky-500/40 hover:bg-sky-500/55 border-sky-300/50 text-white'
                              : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-200'
                          }`}
                        >
                          {liquidGlassSetting.enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>

                      {/* Foldable L-Shape Mode */}
                      <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2.5 rounded-xl bg-indigo-500/20 border border-indigo-400/35 text-indigo-300 shrink-0">
                            <Smartphone className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white flex flex-wrap items-center gap-2">
                              <span>Foldable L-Shape Mode</span>
                              <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-white/10 text-slate-200">
                                {foldable.isFolded ? 'L-Shape Active' : 'Standard'}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300">
                              Split map on top half with controls on bottom half.
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                          {(['auto', 'on', 'off'] as FoldableModeOption[]).map((opt) => {
                            const selected = foldable.mode === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => {
                                  sounds.playClick();
                                  foldable.setMode(opt);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                                  selected
                                    ? 'bg-indigo-500/80 text-white shadow-sm'
                                    : 'text-slate-200 hover:bg-white/15'
                                }`}
                              >
                                {opt === 'auto' ? 'Auto' : opt === 'on' ? 'Always On' : 'Off'}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {/* General List Card */}
                      <div className="rounded-2xl backdrop-blur-xl bg-white/[0.06] border border-white/15 divide-y divide-white/10 overflow-hidden">
                        {/* Sound Effects */}
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2.5 rounded-xl bg-white/10 border border-white/20 shrink-0">
                              {isMuted ? (
                                <VolumeX className="w-4 h-4 text-rose-300" />
                              ) : (
                                <Volume2 className="w-4 h-4 text-emerald-300" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-black text-white">Sound Effects</div>
                              <div className="text-[11px] text-slate-300">
                                {isMuted ? 'Audio is currently muted' : 'Sound effects enabled'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleToggleMute}
                            className={`px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                              isMuted
                                ? 'bg-rose-500/30 hover:bg-rose-500/45 border-rose-400/50 text-rose-100'
                                : 'bg-emerald-500/30 hover:bg-emerald-500/45 border-emerald-400/50 text-emerald-100'
                            }`}
                          >
                            {isMuted ? 'Unmute' : 'Enabled'}
                          </button>
                        </div>

                        {/* Game Display Scale */}
                        <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2.5 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-300 shrink-0">
                              <Maximize2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-black text-white flex items-center gap-2">
                                <span>Game Display Scale</span>
                                <span className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-sky-500/25 text-sky-200 tabular-nums">
                                  {Math.round(gameplayScaleSetting * 100)}%
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-300">
                                Zoom the game view from 60% to 160%.
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl backdrop-blur-xl bg-white/10 border border-white/15 shrink-0">
                            <span className="text-[10px] font-bold text-slate-300 tabular-nums">60%</span>
                            <input
                              type="range"
                              aria-label="Game Display Scale"
                              min={MIN_GAMEPLAY_SCALE}
                              max={MAX_GAMEPLAY_SCALE}
                              step={0.05}
                              value={gameplayScaleSetting}
                              onChange={(e) => setGameplayScale(Number(e.target.value))}
                              className="w-28 sm:w-32 accent-sky-400 cursor-pointer"
                            />
                            <span className="text-[10px] font-bold text-slate-300 tabular-nums">160%</span>
                            <button
                              type="button"
                              disabled={Math.abs(gameplayScaleSetting - DEFAULT_GAMEPLAY_SCALE) < 0.01}
                              onClick={() => {
                                sounds.playClick();
                                setGameplayScale(DEFAULT_GAMEPLAY_SCALE);
                              }}
                              className="px-2 py-1 rounded-lg text-[11px] font-bold bg-white/15 hover:bg-white/25 disabled:opacity-40 border border-white/20 transition cursor-pointer disabled:cursor-default"
                            >
                              Reset
                            </button>
                          </div>
                        </div>

                        {/* Mobile On-Screen Controls */}
                        <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Mobile On-Screen Controls</div>
                            <div className="text-[11px] text-slate-300">
                              Choose when touch controls appear automatically
                            </div>
                          </div>
                          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                            {(['off', 'auto', 'on'] as MobileControlsDefault[]).map((opt) => {
                              const selected = gameplayPrefs.mobileControlsDefault === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    updateGameplayPreferences({ mobileControlsDefault: opt });
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                                    selected
                                      ? 'bg-indigo-500/80 text-white shadow-sm'
                                      : 'text-slate-200 hover:bg-white/15'
                                  }`}
                                >
                                  {opt === 'off' ? 'Off' : opt === 'auto' ? 'Auto' : 'Always On'}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Mobile Control Style */}
                        <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Mobile Control Style</div>
                            <div className="text-[11px] text-slate-300">
                              Single joystick or Left/Right joystick with a Jump button
                            </div>
                          </div>
                          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                            {([
                              { id: 'joystick', label: 'Joystick' },
                              { id: 'side_by_side', label: 'Side-by-Side' },
                            ] as Array<{ id: MobileControlStyle; label: string }>).map((opt) => {
                              const selected = gameplayPrefs.mobileControlStyle === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    updateGameplayPreferences({
                                      mobileControlStyle: opt.id,
                                      ...(opt.id === 'side_by_side' &&
                                      gameplayPrefs.mobileControlsDefault === 'off'
                                        ? { mobileControlsDefault: 'on' }
                                        : {}),
                                    });
                                    if (opt.id === 'side_by_side') {
                                      setTouchEnabled(true);
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                                    selected
                                      ? 'bg-indigo-500/80 text-white shadow-sm'
                                      : 'text-slate-200 hover:bg-white/15'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Mobile Controls Side */}
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Mobile Controls Side</div>
                            <div className="text-[11px] text-slate-300">
                              Side for the movement joystick (Jump sits opposite)
                            </div>
                          </div>
                          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                            {(['left', 'right'] as const).map((side) => {
                              const selected = joystickSide === side;
                              return (
                                <button
                                  key={side}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    setJoystickSide(side);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold capitalize whitespace-nowrap transition cursor-pointer ${
                                    selected
                                      ? 'bg-indigo-500/80 text-white shadow-sm'
                                      : 'text-slate-200 hover:bg-white/15'
                                  }`}
                                >
                                  {side}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Screen Shake Effects */}
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Screen Shake Effects</div>
                            <div className="text-[11px] text-slate-300">
                              Camera shake on explosions, slams, and hits
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateGameplayPreferences({
                                screenShakeEnabled: !gameplayPrefs.screenShakeEnabled,
                              });
                            }}
                            className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                              gameplayPrefs.screenShakeEnabled
                                ? 'bg-emerald-500/30 hover:bg-emerald-500/45 border-emerald-400/50 text-emerald-100'
                                : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-200'
                            }`}
                          >
                            {gameplayPrefs.screenShakeEnabled ? 'Enabled' : 'Off'}
                          </button>
                        </div>

                        {/* Keyboard Hint Bar */}
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Keyboard Hint Bar</div>
                            <div className="text-[11px] text-slate-300">
                              Show keybind reminders at the bottom of the screen
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateGameplayPreferences({
                                showControlHints: !gameplayPrefs.showControlHints,
                              });
                            }}
                            className={`px-3.5 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                              gameplayPrefs.showControlHints
                                ? 'bg-sky-500/35 hover:bg-sky-500/50 border-sky-300/50 text-white'
                                : 'bg-white/10 hover:bg-white/20 border-white/20 text-slate-200'
                            }`}
                          >
                            {gameplayPrefs.showControlHints ? 'Shown' : 'Hidden'}
                          </button>
                        </div>

                        {/* Particle Effects */}
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Particle Effects</div>
                            <div className="text-[11px] text-slate-300">
                              Lower emitter density if you prefer a cleaner view
                            </div>
                          </div>
                          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                            {[
                              { id: false, label: 'Full' },
                              { id: true, label: 'Reduced' },
                            ].map((opt) => {
                              const selected = gameplayPrefs.reducedParticles === opt.id;
                              return (
                                <button
                                  key={opt.label}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    updateGameplayPreferences({ reducedParticles: opt.id });
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                                    selected
                                      ? 'bg-sky-500/80 text-white shadow-sm'
                                      : 'text-slate-200 hover:bg-white/15'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Death Animation */}
                        <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">Death Animation</div>
                            <div className="text-[11px] text-slate-300">
                              Mario-style spinning fall or classic particle burst
                            </div>
                          </div>
                          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 border border-white/15 shrink-0">
                            {(
                              [
                                { id: 'mario', label: 'Mario' },
                                { id: 'classic', label: 'Classic' },
                              ] as Array<{ id: DeathAnimationStyle; label: string }>
                            ).map((opt) => {
                              const selected = gameplayPrefs.deathAnimationStyle === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    sounds.playClick();
                                    updateGameplayPreferences({ deathAnimationStyle: opt.id });
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                                    selected
                                      ? 'bg-sky-500/80 text-white shadow-sm'
                                      : 'text-slate-200 hover:bg-white/15'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Shortcut to Controls & Remapping */}
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setPauseSettingsSection('controls');
                        }}
                        className="w-full p-3.5 sm:p-4 rounded-2xl backdrop-blur-xl bg-indigo-500/18 hover:bg-indigo-500/28 border border-indigo-300/35 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="p-2.5 rounded-xl bg-indigo-500/25 border border-indigo-300/40 text-indigo-200 shrink-0">
                            <Gamepad2 className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-black text-white">
                              Remap Controller &amp; Keyboard
                            </div>
                            <div className="text-[11px] text-indigo-100/85">
                              Change controller buttons, stick deadzone, and keybinds
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-indigo-200 shrink-0" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* World Records Section */}
                  {!isVerificationMode && (() => {
                    const wrTime = liveHudMap.worldRecordTimeMs ?? map.worldRecordTimeMs;
                    const wrHolder = liveHudMap.worldRecordHolderName || map.worldRecordHolderName || 'Player';
                    const petWrTime = liveHudMap.petWorldRecordTimeMs ?? map.petWorldRecordTimeMs;
                    const petWrHolder = liveHudMap.petWorldRecordHolderName || map.petWorldRecordHolderName || 'Player';
                    const petWrLabel = liveHudMap.petWorldRecordPetsLabel || map.petWorldRecordPetsLabel;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-amber-500/12 border border-amber-300/30 flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-300/35 text-amber-300 shrink-0">
                            <Trophy className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/90">
                              World Record
                            </div>
                            {wrTime && wrTime > 0 ? (
                              <>
                                <div className="text-base font-black font-mono text-white tabular-nums">
                                  {formatRecordTimeMs(wrTime)}
                                </div>
                                <div className="text-[11px] text-amber-100/80 truncate">
                                  Held by {wrHolder}
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-sm font-black text-white/90">Unclaimed</div>
                                <div className="text-[11px] text-amber-100/70">
                                  Finish the map to set a record
                                </div>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-pink-500/12 border border-pink-300/30 flex items-center gap-3">
                          <div className="p-2.5 rounded-xl bg-pink-500/20 border border-pink-300/35 text-pink-300 shrink-0">
                            <PawPrint className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold uppercase tracking-wider text-pink-200/90">
                              Pet World Record
                            </div>
                            {petWrTime && petWrTime > 0 ? (
                              <>
                                <div className="text-base font-black font-mono text-white tabular-nums">
                                  {formatRecordTimeMs(petWrTime)}
                                </div>
                                <div className="text-[11px] text-pink-100/80 truncate">
                                  Held by {petWrHolder}
                                  {petWrLabel ? ` with ${petWrLabel}` : ''}
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-sm font-black text-white/90">Unclaimed</div>
                                <div className="text-[11px] text-pink-100/70">
                                  Finish with pets equipped to claim
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Clean Primary Pause Actions */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      data-console-menu-primary="true"
                      onClick={() => {
                        sounds.playClick();
                        setShowConsolePauseMenu(false);
                      }}
                      className="p-4 rounded-2xl backdrop-blur-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-300/40 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                    >
                      <Play className="w-5 h-5 text-emerald-300 fill-current" />
                      <div>
                        <div className="text-sm sm:text-base font-black">Resume</div>
                        <div className="text-[11px] text-emerald-100/85">Back to playing</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setPauseSettingsSection('general');
                        setPauseMenuTab('settings');
                      }}
                      className="p-4 rounded-2xl backdrop-blur-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-300/35 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                    >
                      <SlidersHorizontal className="w-5 h-5 text-sky-300" />
                      <div>
                        <div className="text-sm sm:text-base font-black">Settings</div>
                        <div className="text-[11px] text-sky-100/85">General, remap &amp; display</div>
                      </div>
                    </button>

                    {!compactSplitHud && !consoleMode && (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          sounds.playClick();
                          setTouchEnabled((prev) => !prev);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            sounds.playClick();
                            setTouchEnabled((prev) => !prev);
                          }
                        }}
                        className={`p-4 rounded-2xl backdrop-blur-xl border text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px] ${
                          touchEnabled
                            ? 'bg-indigo-500/28 hover:bg-indigo-500/38 border-indigo-300/50'
                            : 'bg-white/10 hover:bg-white/18 border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Smartphone className="w-5 h-5 text-indigo-300" />
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-black ${
                              touchEnabled
                                ? 'bg-indigo-400/30 text-indigo-100'
                                : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {touchEnabled ? 'On' : 'Off'}
                          </span>
                        </div>
                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <div className="text-sm sm:text-base font-black">Mobile</div>
                            <div className="text-[11px] text-slate-300">
                              {touchEnabled
                                ? `${gameplayPrefs.mobileControlStyle === 'side_by_side' ? 'Side-by-Side' : 'Joystick'}: ${joystickSide === 'right' ? 'Right' : 'Left'}`
                                : 'On-screen controls'}
                            </div>
                          </div>
                          {touchEnabled && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sounds.playClick();
                                setJoystickSide((prev) => (prev === 'left' ? 'right' : 'left'));
                              }}
                              className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-[10px] font-bold shrink-0 cursor-pointer"
                              title="Switch Joystick Side"
                            >
                              Swap
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setShowConsolePauseMenu(false);
                        window.dispatchEvent(new CustomEvent('cag_restart_level'));
                      }}
                      className="p-4 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/18 border border-white/20 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                    >
                      <RotateCcw className="w-5 h-5 text-amber-300" />
                      <div>
                        <div className="text-sm sm:text-base font-black">Restart Level</div>
                        <div className="text-[11px] text-slate-300">Reset timer and coins</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setShowConsolePauseMenu(false);
                        window.dispatchEvent(new CustomEvent('cag_reset_to_start'));
                      }}
                      className="p-4 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/18 border border-white/20 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                    >
                      <ArrowLeft className="w-5 h-5 text-cyan-300" />
                      <div>
                        <div className="text-sm sm:text-base font-black">Reset to Start</div>
                        <div className="text-[11px] text-slate-300">Return to spawn</div>
                      </div>
                    </button>

                    {!isVerificationMode && !party && !endlessConfig && onPlayAnother && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowConsolePauseMenu(false);
                          onPlayAnother();
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/18 border border-white/20 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                      >
                        <Shuffle className="w-5 h-5 text-violet-300" />
                        <div>
                          <div className="text-sm sm:text-base font-black">Play Another</div>
                          <div className="text-[11px] text-slate-300">Load a random map</div>
                        </div>
                      </button>
                    )}

                    {endlessConfig && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowConsolePauseMenu(false);
                          endlessFinishRef.current?.();
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-emerald-500/22 hover:bg-emerald-500/34 border border-emerald-300/45 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                      >
                        <Flag className="w-5 h-5 text-emerald-200" />
                        <div>
                          <div className="text-sm sm:text-base font-black">Finish Project Stitch</div>
                          <div className="text-[11px] text-emerald-100/85">Save stats &amp; exit run</div>
                        </div>
                      </button>
                    )}

                    {party && isHost && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowConsolePauseMenu(false);
                          returnPartyToLobby(party.id);
                          if (onSelectPartyMapRef.current) {
                            onSelectPartyMapRef.current();
                          }
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-white/10 hover:bg-white/18 border border-white/20 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                      >
                        <Compass className="w-5 h-5 text-indigo-300" />
                        <div>
                          <div className="text-sm sm:text-base font-black">Change Map</div>
                          <div className="text-[11px] text-slate-300">Return to party lobby</div>
                        </div>
                      </button>
                    )}

                    {party && onLeaveParty && (
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setShowConsolePauseMenu(false);
                          onLeaveParty();
                        }}
                        className="p-4 rounded-2xl backdrop-blur-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                      >
                        <LogOut className="w-5 h-5 text-rose-300" />
                        <div>
                          <div className="text-sm sm:text-base font-black">Leave Party</div>
                          <div className="text-[11px] text-rose-100/80">Disconnect from party</div>
                        </div>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setShowConsolePauseMenu(false);
                        if (endlessConfig) {
                          endlessFinishRef.current?.();
                        } else {
                          onExit();
                        }
                      }}
                      className="p-4 rounded-2xl backdrop-blur-xl bg-rose-600/28 hover:bg-rose-600/42 border border-rose-400/45 text-left flex flex-col justify-between gap-2.5 shadow-lg transition cursor-pointer min-h-[100px]"
                    >
                      <LogOut className="w-5 h-5 text-rose-200" />
                      <div>
                        <div className="text-sm sm:text-base font-black">{endlessConfig ? 'End Stitch' : 'Exit'}</div>
                        <div className="text-[11px] text-rose-100/85">
                          {endlessConfig ? 'Finish & view Project Stitch summary' : 'Back to main screen'}
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Arrow-Key Pet Control */}
                  {equippedPets.length > 0 && controlScheme === 'all' && (
                    <div className="p-3.5 rounded-2xl backdrop-blur-xl bg-white/[0.06] border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-sky-500/20 border border-sky-400/35 text-sky-300">
                          <PawPrint className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs font-black text-white">Arrow-Key Pet Control</div>
                          <div className="text-[11px] text-slate-300">
                            WASD/Space move player; Arrow Keys + / or Right Shift control pet
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            setPetControlSlot(null);
                          }}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                            petControlSlot === null
                              ? 'bg-emerald-500/30 border-emerald-400/60 text-emerald-100'
                              : 'bg-white/10 border-white/20 text-slate-300 hover:bg-white/20'
                          }`}
                        >
                          Off (AI)
                        </button>
                        {equippedPets.slice(0, 2).map((ep, idx) => {
                          const slot: 0 | 1 = idx === 0 ? 0 : 1;
                          const active = petControlSlot === slot;
                          return (
                            <button
                              key={ep.instanceId}
                              type="button"
                              onClick={() => {
                                sounds.playClick();
                                setPetControlSlot(slot);
                              }}
                              className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
                                active
                                  ? 'bg-sky-500/35 border-sky-400/70 text-white'
                                  : 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/20'
                              }`}
                            >
                              Pet {idx + 1}: {ep.definition.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {!compactSplitHud && (
              <PauseMenuChatPanel
                avatar={avatar}
                initialRoomId={lastChatAlertRoomId}
              />
            )}
          </div>
        </div>
      )}

      {/* Spider Head-Latch Escape HUD (blurred transparent glass) */}
      {spiderStruggleHud && !showConsolePauseMenu && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
          <button
            type="button"
            onClick={() => spiderEscapeHandlerRef.current?.()}
            className="px-5 py-3 rounded-2xl backdrop-blur-2xl bg-purple-950/55 hover:bg-purple-900/65 border border-purple-300/45 text-white shadow-2xl flex flex-col items-center gap-2 transition cursor-pointer min-w-[235px]"
          >
            <div className="flex items-center gap-2 text-xs font-black tracking-wide uppercase text-purple-100">
              <AlertTriangle className="w-4 h-4 text-rose-400 animate-pulse" />
              <span>Spider on your head! Spam</span>
              <span className="px-2 py-0.5 rounded-lg bg-white/20 border border-white/40 font-mono text-xs text-white">
                E
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-black/45 border border-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-fuchsia-400 to-rose-400 transition-all duration-100"
                style={{
                  width: `${Math.min(100, (spiderStruggleHud.presses / spiderStruggleHud.maxPresses) * 100)}%`,
                }}
              />
            </div>
            <div className="w-full flex items-center justify-between text-[11px] font-bold text-purple-200/90 font-mono">
              <span>
                {spiderStruggleHud.presses} / {spiderStruggleHud.maxPresses} Presses
              </span>
              <span className="text-rose-300">
                {spiderStruggleHud.remainingSec.toFixed(1)}s left
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Nearby Door / Cubio NPC [E] Glass Prompt */}
      {nearbyInteraction && !spiderStruggleHud && !activeNpcChat && !showConsolePauseMenu && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={() => triggerInteractionRef.current?.()}
            className="px-4 py-2 rounded-2xl backdrop-blur-2xl bg-orange-600/85 hover:bg-orange-500 border border-orange-300/60 text-white text-xs font-black tracking-wide shadow-2xl flex items-center gap-2 transition cursor-pointer"
          >
            <span className="px-2 py-0.5 rounded-lg bg-white/15 border border-white/30 font-mono text-[11px] text-sky-200">
              E
            </span>
            <span>{nearbyInteraction.label}</span>
          </button>
        </div>
      )}

      {/* Cubio NPC Chat & Voice Modal (cubio-v3, blurred transparent glass) */}
      {activeNpcChat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35 backdrop-blur-md"
          onClick={closeNpcChat}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl backdrop-blur-2xl bg-slate-950/55 border border-white/30 shadow-2xl text-white overflow-hidden flex flex-col max-h-[78vh]"
          >
            <div className="px-5 py-3.5 border-b border-white/20 flex items-center justify-between gap-3 bg-white/[0.06]">
              <div className="min-w-0">
                <div className="text-sm font-black truncate">{activeNpcChat.npcName}</div>
                <div className="text-[11px] text-sky-200/90 font-semibold">
                  Powered by cubio-v3
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setActiveNpcChat((prev) =>
                      prev ? { ...prev, speakReplies: !prev.speakReplies } : null
                    )
                  }
                  title="Toggle Spoken Voice Replies"
                  className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                    activeNpcChat.speakReplies
                      ? 'bg-sky-500/30 border-sky-300/60 text-sky-100'
                      : 'bg-white/10 border-white/20 text-white/75 hover:bg-white/20'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{activeNpcChat.speakReplies ? 'Voice On' : 'Voice Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={closeNpcChat}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition cursor-pointer"
                  title="Close (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={npcChatScrollRef}
              className="flex-1 overflow-y-auto p-4 space-y-2.5 min-h-[180px]"
            >
              {activeNpcChat.messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed border backdrop-blur-xl ${
                      msg.role === 'user'
                        ? 'bg-sky-500/30 border-sky-300/45 text-white'
                        : 'bg-white/12 border-white/25 text-slate-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              ))}
              {activeNpcChat.loading && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2 rounded-2xl text-xs border border-white/20 bg-white/10 text-sky-200 backdrop-blur-xl">
                    {activeNpcChat.npcName} is typing...
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitNpcMessage(activeNpcChat.input);
              }}
              className="p-3 border-t border-white/20 bg-white/[0.04] flex items-center gap-2"
            >
              <button
                type="button"
                onClick={toggleNpcVoiceListening}
                title={activeNpcChat.listening ? 'Stop voice input' : 'Talk with your voice'}
                className={`p-2.5 rounded-2xl border backdrop-blur-xl transition cursor-pointer shrink-0 ${
                  activeNpcChat.listening
                    ? 'bg-rose-500/40 border-rose-300/70 text-white animate-pulse'
                    : 'bg-white/12 hover:bg-white/20 border-white/25 text-sky-200'
                }`}
              >
                {activeNpcChat.listening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
              <input
                type="text"
                autoFocus
                value={activeNpcChat.input}
                onChange={(e) =>
                  setActiveNpcChat((prev) =>
                    prev ? { ...prev, input: e.target.value } : null
                  )
                }
                placeholder={`Say something to ${activeNpcChat.npcName}...`}
                className="flex-1 min-w-0 px-3.5 py-2 rounded-2xl backdrop-blur-xl bg-white/10 border border-white/25 text-xs text-white placeholder-white/55 focus:outline-none focus:border-sky-300/70"
              />
              <button
                type="submit"
                disabled={activeNpcChat.loading || !activeNpcChat.input.trim()}
                className="p-2.5 rounded-2xl backdrop-blur-xl bg-sky-500/45 hover:bg-sky-500/65 disabled:opacity-40 border border-sky-300/60 text-white transition cursor-pointer shrink-0"
                title="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
      {arModeEnabled && !localFinished && (
        <ArHandController
          players={arPlayerSlots}
          onPlayerCountChange={setArPlayerCount}
          maxSelectablePlayers={6}
        />
      )}
    </div>
  );
};
