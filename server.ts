import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  type CorpusMapInput,
  type CorpusUserSummary,
  type StorageTrainingContext,
  type TrainedCorpusModel,
  generateInHouseMap,
  generateInHousePlugin,
  generateSmartInHouseMap,
  generateSmartNpcChatReply,
  normalizeStorageTrainingContext,
  planStitchWithCorpus,
  trainInHouseModel,
} from './server/inHouseAi.ts';
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  query,
  where,
  limit,
} from 'firebase/firestore';
import {
  BLOCK_SIZE,
  CHUNK_WIDTH,
  DAY_CYCLE_SECONDS,
  MOB_KIND_PROFILES,
  SEA_LEVEL,
  WORLD_HEIGHT,
  generateSurvivalChunk,
  getBiomeForWorldX,
  getMobDefeatReward,
  getSurfaceHeight,
  isSolidBlockId,
  pickMobForSpawn,
  type SurvivalAnimal,
  type SurvivalBlockId,
  type SurvivalMob,
} from './src/services/survivalWorldGen.ts';
import { censorMapTitleForDisplay } from './src/services/profanityFilter.ts';
import { getChatDayStartMs, sweepExpiredChatMessages } from './src/services/chatReset.ts';
import { getPageViewDayStartMs, purgeExpiredPageViews } from './src/services/pageViewRetention.ts';
import {
  NOVAID_CLIENT_STATE_COOKIE_NAME,
  NOVAID_SESSION_COOKIE_NAME,
  NOVAID_STATE_COOKIE_NAME,
  consumeNovaIdExchangeCode,
  createNovaIdAuthorizeState,
  createNovaIdExchangeCode,
  deleteNovaIdSession,
  getExpectedOrigin,
  getNovaIdSession,
  isAllowedNovaIdRequestOrigin,
  parseCookieHeader,
  pollNovaIdRequestStatus,
  renderNovaIdCallbackHtml,
  resolveNovaIdVerificationToken,
  saveNovaIdSession,
  verifyNovaIdCallbackState,
  verifyNovaIdGrantWithUpstream,
} from './server/novaidOAuth.ts';
import {
  ensureDailyMapForDay,
  getMidnightSchedulerDayStartMs,
  getTodayDailyDayKey,
  listDailyMapHistory,
  verifyExistingDailyMap,
  type DailyMapGeneratorDeps,
} from './server/dailyMapGenerator.ts';
import { registerCtatRoutes } from './server/ctatBackend.ts';
import { registerCtctRoutes } from './server/ctctBackend.ts';
import { registerMonitorCliRoutes } from './server/monitorCliBackend.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_THEMES = [
  'Grassland',
  'Volcano',
  'Cyber',
  'Underground',
  'Halloween',
  'Christmas',
  'Thanksgiving',
  'Cosmic',
] as const;

const VALID_DIFFICULTIES = ['Easy', 'Normal', 'Hard', 'Insane'] as const;

const VALID_GAME_MODES = [
  'classic',
  'coin_hunt',
  'speed_trial',
  'hardcore',
  'low_gravity',
] as const;

const STANDARD_ELEMENT_TYPES = [
  'grass',
  'ground',
  'ice',
  'slime',
  'beatblock',
  'water',
  'platform',
  'movingplatform',
  'fallingplatform',
  'crumble',
  'spike',
  'lava',
  'sawblade',
  'blackhole',
  'chaser',
  'hopper',
  'flyer',
  'turret',
  'spikeball',
  'boss',
  'spring',
  'bouncewall',
  'boostpad',
  'windfan',
  'bumperorb',
  'switchblock',
  'bridgeblock',
  'trigger',
  'spawner',
  'scaleblock',
  'invisibilitytoken',
  'portal',
  'gravityflip',
  'gravitypipe',
  'trapdoor',
  'crate',
  'fogzone',
  'starcoin',
  'key',
  'lockeddoor',
  'chest',
  'coin',
  'checkpoint',
  'flag',
  'coinvault',
  'spawn',
  'text',
  'arrow',
  'tree',
  'pinetree',
  'bush',
  'flower',
  'rock',
  'lantern',
  'fence',
  'signpost',
  'conveyor',
  'glassblock',
  'metal',
  'brick',
  'wood',
  'stone',
  'girder',
  'scaffold',
  'pillar',
  'particleemitter',
  'dashring',
  'laserbeam',
  'shieldorb',
  'cloudpad',
  'dragonegg',
  'door',
  'cubio_npc',
  'npc_car',
  'car_truck',
  'car_sportscar',
  'car_bus',
  'car_train',
  'car_train_track',
  'exp_giant_3x',
  'exp_enemy_morph',
  'exp_magnet',
  'exp_slowmo',
  'exp_phase',
  'exp_rainbow_bounce',
  'exp_surprise_box',
  'exp_turbo_ice',
  'exp_zero_g_zone',
] as const;

const STANDARD_ELEMENT_SET = new Set<string>(STANDARD_ELEMENT_TYPES);
const HALLOWEEN_ELEMENT_TYPES = ['pumpkin', 'jackolantern'] as const;
const CHRISTMAS_ELEMENT_TYPES = [
  'snowman',
  'present',
  'christmastree',
  'candycane',
] as const;
const THANKSGIVING_ELEMENT_TYPES = [
  'turkey',
  'cornucopia',
  'pumpkinpie',
  'haybale',
] as const;

const HALLOWEEN_ELEMENT_SET = new Set<string>(HALLOWEEN_ELEMENT_TYPES);
const CHRISTMAS_ELEMENT_SET = new Set<string>(CHRISTMAS_ELEMENT_TYPES);
const THANKSGIVING_ELEMENT_SET = new Set<string>(THANKSGIVING_ELEMENT_TYPES);

const TYPE_ALIASES: Record<string, string> = {
  dirt: 'ground',
  wall: 'ground',
  floor: 'ground',
  block: 'ground',
  solid: 'ground',
  metal_block: 'metal',
  steel: 'metal',
  iron: 'metal',
  brick_block: 'brick',
  wood_block: 'wood',
  timber: 'wood',
  plank: 'wood',
  stone_block: 'stone',
  cobble: 'stone',
  steel_girder: 'girder',
  beam: 'girder',
  i_beam: 'girder',
  scaffolding: 'scaffold',
  column: 'pillar',
  pillar_prop: 'pillar',
  particle_emitter: 'particleemitter',
  emitter: 'particleemitter',
  particles: 'particleemitter',
  sparks: 'particleemitter',
  turf: 'grass',
  grass_block: 'grass',
  snow_block: 'grass',
  snow: 'grass',
  floating_platform: 'platform',
  ledge: 'platform',
  bridge: 'platform',
  moving_platform: 'movingplatform',
  moving_ledge: 'movingplatform',
  elevator: 'movingplatform',
  glider_platform: 'movingplatform',
  falling_platform: 'fallingplatform',
  drop_platform: 'fallingplatform',
  unstable_platform: 'fallingplatform',
  crumble_tile: 'crumble',
  crumbling_tile: 'crumble',
  crumble_block: 'crumble',
  crumbling_block: 'crumble',
  breakable_block: 'crumble',
  cracked_tile: 'crumble',
  spikes: 'spike',
  thorn: 'spike',
  thorns: 'spike',
  magma: 'lava',
  fire: 'lava',
  enemy: 'chaser',
  monster: 'chaser',
  slime_block: 'slime',
  beat_block: 'beatblock',
  treasure_chest: 'chest',
  boss_enemy: 'boss',
  patrol: 'chaser',
  hopper_enemy: 'hopper',
  frog: 'hopper',
  jumper: 'hopper',
  leaper: 'hopper',
  flyer_enemy: 'flyer',
  bat: 'flyer',
  drone: 'flyer',
  swooper: 'flyer',
  flying_enemy: 'flyer',
  turret_enemy: 'turret',
  cannon: 'turret',
  blaster: 'turret',
  sentry: 'turret',
  spike_ball: 'spikeball',
  saw: 'sawblade',
  sawblade: 'sawblade',
  moving_sawblade: 'sawblade',
  moving_saw: 'sawblade',
  blade: 'sawblade',
  black_hole: 'blackhole',
  singularity: 'blackhole',
  gravity_well: 'blackhole',
  roller: 'spikeball',
  bounce: 'spring',
  jump_pad: 'spring',
  trampoline: 'spring',
  bounce_wall: 'bouncewall',
  wall_bounce: 'bouncewall',
  bumper_wall: 'bouncewall',
  boost_pad: 'boostpad',
  speed_pad: 'boostpad',
  dash_pad: 'boostpad',
  turbo_pad: 'boostpad',
  water_zone: 'water',
  swim_zone: 'water',
  swim: 'water',
  pool: 'water',
  teleporter: 'portal',
  warp: 'portal',
  warp_gate: 'portal',
  portal_gate: 'portal',
  gravity_flip: 'gravityflip',
  gravity: 'gravityflip',
  gravity_block: 'gravityflip',
  antigravity: 'gravityflip',
  invert_gravity: 'gravityflip',
  gravity_pipe: 'gravitypipe',
  pipe: 'gravitypipe',
  warp_pipe: 'gravitypipe',
  bend_pipe: 'gravitypipe',
  trap_door: 'trapdoor',
  hatch: 'trapdoor',
  drop_hatch: 'trapdoor',
  wood_crate: 'crate',
  push_crate: 'crate',
  box: 'crate',
  fog_zone: 'fogzone',
  fog: 'fogzone',
  dark_zone: 'fogzone',
  mist: 'fogzone',
  star_coin: 'starcoin',
  star: 'coin',
  gem: 'coin',
  save: 'checkpoint',
  finish: 'flag',
  goal: 'flag',
  checkered_flag: 'flag',
  coin_vault: 'coinvault',
  vault: 'coinvault',
  treasure_vault: 'coinvault',
  start: 'spawn',
  player: 'spawn',
  spawn_point: 'spawn',
  ice_block: 'ice',
  slippery_ice: 'ice',
  frost: 'ice',
  key_item: 'key',
  gold_key: 'key',
  door: 'lockeddoor',
  locked_door: 'lockeddoor',
  key_door: 'lockeddoor',
  sign: 'text',
  label: 'text',
  adaptive_tree: 'tree',
  oak_tree: 'tree',
  pine_tree: 'pinetree',
  pine: 'pinetree',
  evergreen: 'pinetree',
  shrub: 'bush',
  foliage: 'bush',
  flowers: 'flower',
  wildflower: 'flower',
  wildflowers: 'flower',
  boulder: 'rock',
  mossy_rock: 'rock',
  street_lantern: 'lantern',
  street_lamp: 'lantern',
  lamp_post: 'lantern',
  lamp: 'lantern',
  wooden_fence: 'fence',
  sign_post: 'signpost',
  trail_sign: 'signpost',
  christmas_tree: 'christmastree',
  xmas_tree: 'christmastree',
  candy_cane: 'candycane',
  gift: 'present',
  christmas_present: 'present',
  jack_o_lantern: 'jackolantern',
  pumpkin_pie: 'pumpkinpie',
  hay_bale: 'haybale',
};

interface AddonElementInput {
  id: string;
  name: string;
  desc?: string;
  behavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  defaultW: number;
  defaultH: number;
}

interface SelectedAddonInput {
  id: string;
  title: string;
  elements: AddonElementInput[];
}

interface GeneratedElementRaw {
  id?: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  spikeDir?: 'up' | 'down' | 'left' | 'right';
  moving?: boolean;
  moveAxis?: 'horizontal' | 'vertical';
  moveRange?: number;
  moveSpeed?: number;
  fallDelayMs?: number;
  respawnDelayMs?: number;
  portalChannel?: 'A' | 'B' | 'C' | 'D';
  flipDirection?: 'toggle' | 'up' | 'down';
  keyColor?: string;
  boostDir?: 'left' | 'right';
  text?: string;
  color?: string;
  rotation?: number;
  chaseSpeed?: number;
  patrolRange?: number;
  detectionRange?: number;
  fireIntervalMs?: number;
  beatColor?: string;
  switchColor?: string;
  bridgeDefaultOpen?: boolean;
  windDir?: 'up' | 'down' | 'left' | 'right';
  windRange?: number;
  windStrength?: number;
  scaleMode?: 'grow' | 'shrink' | 'reset';
  invisDurationSec?: number;
  chestCoins?: number;
  bossHp?: number;
  hasKey?: boolean;
  starIndex?: number;
  fogIntensity?: number;
  fogLightRadius?: number;
  fogColor?: string;
  crateRespawn?: boolean;
  crateColor?: string;
  pipeEnemyLimit?: number;
  pipeCollapseMs?: number;
  trapDelayMs?: number;
  trapRecloseMs?: number;
  blackHoleRadius?: number;
  blackHoleStrength?: number;
  emitterKind?: string;
  emitterDir?: string;
  emitterRate?: number;
  emitterColor?: string;
  emitterHiddenInPlay?: boolean;
}

type AiProviderId = 'gameai';

const PROVIDER_CONFIG: Record<
  AiProviderId,
  {
    id: AiProviderId;
    label: string;
    model: string;
    secretName: string;
    rpmLimit: number;
    rpdLimit: number;
    tpmLimit: number;
  }
> = {
  gameai: {
    id: 'gameai',
    label: 'CUBIO.AI',
    model: 'cubio-v3',
    secretName: 'IN_HOUSE_CORPUS',
    rpmLimit: 120,
    rpdLimit: 10000,
    tpmLimit: 1000000,
  },
};

function normalizeProviderId(_raw: any): AiProviderId {
  return 'gameai';
}

function isProviderConfigured(_provider: AiProviderId): boolean {
  return true;
}

function snapToGrid(val: number, grid = 16): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val / grid) * grid;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function buildAllowedTypeEnum(
  requestedTheme: string,
  selectedAddons: SelectedAddonInput[]
): string[] {
  const allowed = new Set<string>(STANDARD_ELEMENT_TYPES);

  if (requestedTheme === 'Halloween') {
    HALLOWEEN_ELEMENT_TYPES.forEach((t) => allowed.add(t));
  }
  if (requestedTheme === 'Christmas') {
    CHRISTMAS_ELEMENT_TYPES.forEach((t) => allowed.add(t));
  }
  if (requestedTheme === 'Thanksgiving') {
    THANKSGIVING_ELEMENT_TYPES.forEach((t) => allowed.add(t));
  }

  for (const addon of selectedAddons) {
    if (addon.id === 'builtin_halloween' || addon.id === 'halloween') {
      HALLOWEEN_ELEMENT_TYPES.forEach((t) => allowed.add(t));
    } else if (addon.id === 'builtin_christmas' || addon.id === 'christmas') {
      CHRISTMAS_ELEMENT_TYPES.forEach((t) => allowed.add(t));
    } else if (addon.id === 'builtin_thanksgiving' || addon.id === 'thanksgiving') {
      THANKSGIVING_ELEMENT_TYPES.forEach((t) => allowed.add(t));
    } else if (Array.isArray(addon.elements)) {
      for (const el of addon.elements) {
        if (el.id && el.id.trim()) {
          allowed.add(el.id.trim());
        }
      }
    }
  }

  return Array.from(allowed);
}

interface CloudCorpusRawCache {
  maps: CorpusMapInput[];
  users: CorpusUserSummary;
  fetchedAt: number;
}

const CORPUS_CACHE_TTL_MS = 90_000;
let cloudCorpusCache: CloudCorpusRawCache | null = null;
let cloudCorpusInFlight: Promise<CloudCorpusRawCache> | null = null;
let lastKnownStorageContext: StorageTrainingContext = normalizeStorageTrainingContext(null);
let lastTrainedModel: TrainedCorpusModel | null = null;

interface QuotaTrackerState {
  dayKey: string;
  requestTimestamps: number[];
  tokenEvents: Array<{ ts: number; tokens: number }>;
  requestsToday: number;
  tokensToday: number;
  promptTokensToday: number;
  outputTokensToday: number;
  lastRunTokens: number;
  status: 'ready' | 'rate_limited' | 'invalid' | 'missing';
  cooldownUntilMs: number;
  lastErrorMessage: string | null;
  lastLatencyMs: number | null;
  lastCheckedAt: string;
}

function getUtcDayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function createInitialTracker(provider: AiProviderId): QuotaTrackerState {
  return {
    dayKey: getUtcDayKey(),
    requestTimestamps: [],
    tokenEvents: [],
    requestsToday: 0,
    tokensToday: 0,
    promptTokensToday: 0,
    outputTokensToday: 0,
    lastRunTokens: 0,
    status: isProviderConfigured(provider) ? 'ready' : 'missing',
    cooldownUntilMs: 0,
    lastErrorMessage: null,
    lastLatencyMs: null,
    lastCheckedAt: new Date().toISOString(),
  };
}

const quotaTrackers: Record<AiProviderId, QuotaTrackerState> = {
  gameai: createInitialTracker('gameai'),
};

function pruneQuotaWindows(provider: AiProviderId) {
  const tracker = quotaTrackers[provider];
  const now = Date.now();
  const today = getUtcDayKey();
  const hasKey = isProviderConfigured(provider);

  if (tracker.dayKey !== today) {
    tracker.dayKey = today;
    tracker.requestsToday = 0;
    tracker.tokensToday = 0;
    tracker.promptTokensToday = 0;
    tracker.outputTokensToday = 0;
  }
  tracker.requestTimestamps = tracker.requestTimestamps.filter(
    (ts) => now - ts < 60_000
  );
  tracker.tokenEvents = tracker.tokenEvents.filter(
    (ev) => now - ev.ts < 60_000
  );
  if (
    tracker.status === 'rate_limited' &&
    tracker.cooldownUntilMs > 0 &&
    now >= tracker.cooldownUntilMs
  ) {
    tracker.status = hasKey ? 'ready' : 'missing';
    tracker.cooldownUntilMs = 0;
  }
}

function recordProviderSuccess(
  provider: AiProviderId,
  promptTokens: number,
  outputTokens: number,
  totalTokens?: number,
  latencyMs?: number
) {
  pruneQuotaWindows(provider);
  const tracker = quotaTrackers[provider];
  const now = Date.now();
  const promptTok = Math.max(0, Number(promptTokens || 0));
  const candTok = Math.max(0, Number(outputTokens || 0));
  const totalTok = Math.max(0, Number(totalTokens ?? promptTok + candTok));

  tracker.requestTimestamps.push(now);
  tracker.requestsToday += 1;
  if (totalTok > 0) {
    tracker.tokenEvents.push({ ts: now, tokens: totalTok });
    tracker.tokensToday += totalTok;
    tracker.promptTokensToday += promptTok;
    tracker.outputTokensToday += candTok;
    tracker.lastRunTokens = totalTok;
  }
  tracker.status = 'ready';
  tracker.cooldownUntilMs = 0;
  tracker.lastErrorMessage = null;
  if (typeof latencyMs === 'number') {
    tracker.lastLatencyMs = Math.round(latencyMs);
  }
  tracker.lastCheckedAt = new Date().toISOString();
}

function recordProviderFailure(provider: AiProviderId, err: any) {
  pruneQuotaWindows(provider);
  const tracker = quotaTrackers[provider];
  const now = Date.now();
  const msg = String(err?.message || `${PROVIDER_CONFIG[provider].label} request failed`);
  const status = Number(
    err?.status ||
      err?.code ||
      (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.toLowerCase().includes('rate limit')
        ? 429
        : msg.includes('401') || msg.includes('403') || msg.includes('400') || msg.includes('API_KEY') || msg.toLowerCase().includes('invalid x-api-key') || msg.toLowerCase().includes('incorrect api key')
        ? 403
        : 0)
  );
  tracker.requestTimestamps.push(now);
  tracker.requestsToday += 1;
  tracker.lastErrorMessage = stripEmojis(msg).slice(0, 220);
  tracker.lastCheckedAt = new Date().toISOString();

  if (!isProviderConfigured(provider)) {
    tracker.status = 'missing';
  } else if (status === 429) {
    tracker.status = 'rate_limited';
    tracker.cooldownUntilMs = now + 60_000;
  } else if (status === 400 || status === 401 || status === 403) {
    tracker.status = 'invalid';
  }
}

function getQuotaSnapshot(provider: AiProviderId = 'gameai') {
  pruneQuotaWindows(provider);
  const tracker = quotaTrackers[provider];
  const cfg = PROVIDER_CONFIG[provider];
  const now = Date.now();
  const hasKey = isProviderConfigured(provider);

  if (!hasKey) {
    tracker.status = 'missing';
  } else if (tracker.status === 'missing') {
    tracker.status = 'ready';
  }

  const rpmUsed = tracker.requestTimestamps.length;
  const tpmUsed = tracker.tokenEvents.reduce((sum, e) => sum + e.tokens, 0);
  const cooldownRemainingSec =
    tracker.cooldownUntilMs > now
      ? Math.ceil((tracker.cooldownUntilMs - now) / 1000)
      : 0;

  return {
    provider: cfg.id,
    providerLabel: cfg.label,
    secretName: cfg.secretName,
    configured: true,
    model: cfg.model,
    status: tracker.status,
    rpmUsed,
    rpmLimit: cfg.rpmLimit,
    rpmRemaining: Math.max(0, cfg.rpmLimit - rpmUsed),
    rpdUsed: tracker.requestsToday,
    rpdLimit: cfg.rpdLimit,
    rpdRemaining: Math.max(0, cfg.rpdLimit - tracker.requestsToday),
    tpmUsed,
    tpmLimit: cfg.tpmLimit,
    tpmRemaining: Math.max(0, cfg.tpmLimit - tpmUsed),
    tokensToday: tracker.tokensToday,
    promptTokensToday: tracker.promptTokensToday,
    outputTokensToday: tracker.outputTokensToday,
    lastRunTokens: tracker.lastRunTokens,
    cooldownRemainingSec,
    lastErrorMessage: tracker.lastErrorMessage,
    lastLatencyMs: tracker.lastLatencyMs,
    lastCheckedAt: tracker.lastCheckedAt,
    providers: {
      gameai: {
        id: 'gameai',
        label: PROVIDER_CONFIG.gameai.label,
        model: PROVIDER_CONFIG.gameai.model,
        secretName: PROVIDER_CONFIG.gameai.secretName,
        configured: true,
      },
    },
  };
}

function stripEmojis(str: string): string {
  return String(str || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getServerFirestoreDb() {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(cfgPath, 'utf8');
  const firebaseConfig = JSON.parse(raw);
  const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

function normalizeTrainingElements(rawElements: any[]): Array<Record<string, any>> {
  const out: Array<Record<string, any>> = [];
  for (const el of rawElements) {
    if (!el || typeof el.type !== 'string') continue;
    let type = el.type.trim();
    const isKnownBuiltIn =
      STANDARD_ELEMENT_SET.has(type) ||
      HALLOWEEN_ELEMENT_SET.has(type) ||
      CHRISTMAS_ELEMENT_SET.has(type) ||
      THANKSGIVING_ELEMENT_SET.has(type);

    if (!isKnownBuiltIn) {
      // Map foreign user add-ons into standard engine behaviors so layout training stays portable
      if (el.behavior === 'solid') type = 'ground';
      else if (el.behavior === 'hazard') type = 'spike';
      else if (el.behavior === 'spring') type = 'spring';
      else if (el.behavior === 'coin') type = 'coin';
      else continue;
    }

    const clean: Record<string, any> = {
      type,
      x: Math.round(Number(el.x || 0)),
      y: Math.round(Number(el.y || 0)),
      width: Math.round(Number(el.width || 32)),
      height: Math.round(Number(el.height || 32)),
    };
    if (type === 'spike' && el.spikeDir) {
      clean.spikeDir = el.spikeDir;
    }
    if (type === 'portal' && el.portalChannel) {
      clean.portalChannel = el.portalChannel;
    }
    if (type === 'gravityflip' && el.flipDirection) {
      clean.flipDirection = el.flipDirection;
    }
    if ((type === 'key' || type === 'lockeddoor') && el.keyColor) {
      clean.keyColor = el.keyColor;
    }
    if (type === 'boostpad' && el.boostDir) {
      clean.boostDir = el.boostDir;
    }
    if (type === 'movingplatform' || type === 'sawblade' || (type === 'platform' && el.moving)) {
      if (type !== 'sawblade') clean.moving = true;
      clean.moveAxis = el.moveAxis || 'horizontal';
      clean.moveRange = Number(el.moveRange ?? 120);
      clean.moveSpeed = Number(el.moveSpeed ?? (type === 'sawblade' ? 2.4 : 2));
    }
    if ((type === 'fallingplatform' || type === 'crumble') && el.fallDelayMs) {
      clean.fallDelayMs = Number(el.fallDelayMs);
    }
    if (
      type === 'chaser' ||
      type === 'hopper' ||
      type === 'flyer' ||
      type === 'spikeball'
    ) {
      clean.chaseSpeed = Number(el.chaseSpeed || 2.4);
    }
    if (type === 'turret' && el.fireIntervalMs) {
      clean.fireIntervalMs = Number(el.fireIntervalMs || 1800);
    }
    out.push(clean);
  }
  return out;
}

async function loadCloudMapsAndUsers(forceRefresh = false): Promise<CloudCorpusRawCache> {
  const now = Date.now();
  if (
    !forceRefresh &&
    cloudCorpusCache &&
    now - cloudCorpusCache.fetchedAt < CORPUS_CACHE_TTL_MS
  ) {
    return cloudCorpusCache;
  }
  if (cloudCorpusInFlight) return cloudCorpusInFlight;

  cloudCorpusInFlight = (async () => {
    try {
      const db = getServerFirestoreDb();
      // Train strictly off Maps and Users (profiles + non-secret accounts metadata), never unrelated collections
      const [mapsSnap, profilesSnap, accountsSnap] = await Promise.all([
        getDocs(query(collection(db, 'maps'), limit(250))),
        getDocs(query(collection(db, 'profiles'), limit(250))).catch(() => null),
        getDocs(query(collection(db, 'accounts'), limit(250))).catch(() => null),
      ]);

      const maps: CorpusMapInput[] = [];
      mapsSnap.forEach((docSnap) => {
        const data = docSnap.data() || {};
        let rawEls: any[] = [];
        try {
          rawEls = data.elementsJson ? JSON.parse(data.elementsJson) : [];
        } catch {
          rawEls = [];
        }
        const elements = normalizeTrainingElements(Array.isArray(rawEls) ? rawEls : []);
        if (elements.length < 3) return;

        const spawn = elements.find((e) => e.type === 'spawn');
        const flag = elements.find((e) => e.type === 'flag' || e.type === 'coinvault');
        const span = spawn && flag ? Math.abs(Math.round(flag.x - spawn.x)) : 0;

        maps.push({
          id: docSnap.id,
          title:
            censorMapTitleForDisplay(stripEmojis(String(data.title || 'Untitled Map')), 'Community Map') ||
            'Community Map',
          description: stripEmojis(String(data.description || '')),
          theme: String(data.theme || 'Grassland'),
          difficulty: String(data.difficulty || 'Normal'),
          gameMode: String(data.gameMode || 'classic'),
          verified: Boolean(data.verified),
          isAiGenerated: Boolean(data.isAiGenerated),
          playCount: Number(data.playCount || 0),
          clearCount: Number(data.clearCount || 0),
          likesCount: Number(data.likesCount || 0),
          createdAt: String(data.createdAt || ''),
          elements,
          span,
          source: 'cloud',
        });
      });

      let profilesCount = 0;
      let publicProfilesCount = 0;
      let totalClears = 0;
      let totalMapsCreated = 0;
      let totalAddonsCreated = 0;
      let totalPartiesPlayed = 0;
      const creatorLeaderboard: Array<{ name: string; mapsCreated: number; mapsCleared: number }> = [];

      if (profilesSnap) {
        profilesSnap.forEach((docSnap) => {
          const p = docSnap.data() || {};
          profilesCount++;
          if (p.isPublic) publicProfilesCount++;
          const mapsCleared = Math.max(0, Number(p.mapsCleared || 0));
          const mapsCreated = Math.max(0, Number(p.mapsCreated || 0));
          const addonsCreated = Math.max(0, Number(p.addonsCreated || 0));
          const partiesPlayed = Math.max(0, Number(p.partiesPlayed || 0));
          totalClears += mapsCleared;
          totalMapsCreated += mapsCreated;
          totalAddonsCreated += addonsCreated;
          totalPartiesPlayed += partiesPlayed;
          const cleanName = stripEmojis(String(p.name || '')).slice(0, 32);
          if (cleanName && (mapsCreated > 0 || mapsCleared > 0)) {
            creatorLeaderboard.push({ name: cleanName, mapsCreated, mapsCleared });
          }
        });
      }

      let accountsCount = 0;
      let publicAccountsCount = 0;
      if (accountsSnap) {
        accountsSnap.forEach((docSnap) => {
          const acc = docSnap.data() || {};
          // Strictly read public counts/flags only; never read passwordHash or credentials
          accountsCount++;
          if (!acc.isLocalAccount && !acc.localAccount) {
            publicAccountsCount++;
          }
        });
      }

      creatorLeaderboard.sort(
        (a, b) => b.mapsCreated * 5 + b.mapsCleared - (a.mapsCreated * 5 + a.mapsCleared)
      );

      const users: CorpusUserSummary = {
        usersAnalyzed: Math.max(profilesCount, accountsCount),
        profilesCount,
        accountsCount,
        publicUsersCount: Math.max(publicProfilesCount, publicAccountsCount),
        totalClears,
        totalMapsCreated,
        totalAddonsCreated,
        totalPartiesPlayed,
        topCreators: creatorLeaderboard.slice(0, 10),
      };

      cloudCorpusCache = { maps, users, fetchedAt: Date.now() };
      return cloudCorpusCache;
    } catch (err) {
      console.warn('[Cubio.ai] Failed to refresh Firestore Maps & Users corpus:', err);
      if (cloudCorpusCache) return cloudCorpusCache;
      return {
        maps: [],
        users: {
          usersAnalyzed: 0,
          profilesCount: 0,
          accountsCount: 0,
          publicUsersCount: 0,
          totalClears: 0,
          totalMapsCreated: 0,
          totalAddonsCreated: 0,
          totalPartiesPlayed: 0,
          topCreators: [],
        },
        fetchedAt: Date.now(),
      };
    } finally {
      cloudCorpusInFlight = null;
    }
  })();

  return cloudCorpusInFlight;
}

async function loadCommunityCorpus(
  forceRefresh = false,
  storageContextRaw?: any
): Promise<TrainedCorpusModel> {
  if (storageContextRaw && typeof storageContextRaw === 'object') {
    lastKnownStorageContext = normalizeStorageTrainingContext(storageContextRaw);
  }
  const cloud = await loadCloudMapsAndUsers(forceRefresh);
  lastTrainedModel = trainInHouseModel(cloud.maps, cloud.users, lastKnownStorageContext);
  return lastTrainedModel;
}

function selectCommunityTrainingExamples(
  corpus: TrainedCorpusModel,
  requestedTheme: string,
  requestedDifficulty: string,
  prompt: string
): { promptSection: string; referenceTitles: string[] } {
  const { maps, stats } = corpus;
  if (maps.length === 0) {
    return { promptSection: '', referenceTitles: [] };
  }

  const promptWords = prompt
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3);

  const scored = maps
    .filter((m) => m.elements.length >= 6)
    .map((m) => {
      let score = 0;
      if (m.verified) score += 6;
      if (!m.isAiGenerated) score += 5;
      if (m.source === 'storage') score += 4;
      score += Math.min(6, m.likesCount * 2 + Math.floor(m.playCount / 20));
      if (requestedTheme !== 'Auto' && m.theme.toLowerCase() === requestedTheme.toLowerCase()) {
        score += 7;
      }
      if (requestedDifficulty !== 'Auto' && m.difficulty.toLowerCase() === requestedDifficulty.toLowerCase()) {
        score += 2;
      }
      const haystack = `${m.title} ${m.description} ${m.theme}`.toLowerCase();
      for (const word of promptWords) {
        if (haystack.includes(word)) score += 3;
      }
      return { map: m, score };
    })
    .sort((a, b) => b.score - a.score);

  const chosen = scored.slice(0, 3).map((s) => s.map);
  return {
    promptSection: `In-house model (${stats.modelName}) trained on ${stats.totalMapsCount} maps, ${stats.usersAnalyzedCount} users, and ${stats.localStorageMapsCount} local storage maps.`,
    referenceTitles: chosen.map((c) => c.title),
  };
}

const VALID_PLUGIN_BLOCK_TYPES = new Set([
  'on_start', 'on_tick', 'on_touch', 'on_jump', 'on_near',
  'if_then', 'if_then_else', 'if_key_pressed', 'repeat_times', 'repeat_until', 'forever', 'wait_sec',
  'move_item', 'oscillate_item', 'chase_player', 'launch_player', 'give_coin',
  'hurt_player', 'win_level', 'set_gravity', 'set_speed', 'grant_shield',
  'spawn_particles', 'play_sound', 'show_message', 'hide_item', 'show_item',
  'set_var', 'change_var', 'reset_position',
]);

const VALID_PLUGIN_CONDITIONS = new Set([
  'touching_player', 'not_touching_player', 'player_falling', 'player_grounded',
  'player_near', 'key_pressed', 'coins_at_least', 'timer_greater_than', 'counter_equals',
  'counter_greater_than', 'item_visible', 'random_chance', 'always',
]);

function sanitizeAiPluginBlocks(arr: any, depth = 0): any[] {
  if (!Array.isArray(arr) || depth > 5) return [];
  const out: any[] = [];
  for (let i = 0; i < Math.min(arr.length, 24); i++) {
    const b = arr[i];
    if (!b || !VALID_PLUGIN_BLOCK_TYPES.has(String(b.type))) continue;
    const cleaned: Record<string, any> = {
      id: `blk_${Date.now()}_${depth}_${i}_${Math.random().toString(36).substring(2, 5)}`,
      type: String(b.type),
    };
    if (b.condition && VALID_PLUGIN_CONDITIONS.has(String(b.condition))) {
      cleaned.condition = String(b.condition);
    }
    if (typeof b.keyCode === 'string' && /^[A-Za-z0-9]{1,20}$/.test(b.keyCode)) {
      cleaned.keyCode = b.keyCode;
    }
    if (typeof b.conditionValue === 'number') cleaned.conditionValue = b.conditionValue;
    if (typeof b.count === 'number') cleaned.count = clamp(Math.round(b.count), 1, 200);
    if (typeof b.seconds === 'number') cleaned.seconds = clamp(b.seconds, 0.05, 30);
    if (typeof b.dx === 'number') cleaned.dx = clamp(b.dx, -20, 20);
    if (typeof b.dy === 'number') cleaned.dy = clamp(b.dy, -20, 20);
    if (b.axis === 'horizontal' || b.axis === 'vertical') cleaned.axis = b.axis;
    if (typeof b.range === 'number') cleaned.range = clamp(b.range, 8, 320);
    if (typeof b.speed === 'number') cleaned.speed = clamp(b.speed, 0.2, 12);
    if (typeof b.vx === 'number') cleaned.vx = clamp(b.vx, -24, 24);
    if (typeof b.vy === 'number') cleaned.vy = clamp(b.vy, -28, 24);
    if (typeof b.amount === 'number') cleaned.amount = clamp(Math.round(b.amount), -50, 50);
    if (typeof b.scale === 'number') cleaned.scale = clamp(b.scale, 0.2, 3);
    if (b.color) cleaned.color = sanitizeHexColor(b.color, '#38bdf8');
    if (['jump', 'coin', 'spring', 'checkpoint', 'victory', 'hurt'].includes(String(b.soundName))) {
      cleaned.soundName = String(b.soundName);
    }
    if (typeof b.text === 'string' && b.text.trim()) {
      cleaned.text = stripEmojis(b.text).slice(0, 60);
    }
    if (Array.isArray(b.children)) {
      cleaned.children = sanitizeAiPluginBlocks(b.children, depth + 1);
    }
    if (Array.isArray(b.elseChildren)) {
      cleaned.elseChildren = sanitizeAiPluginBlocks(b.elseChildren, depth + 1);
    }
    out.push(cleaned);
  }
  return out;
}

const DISALLOWED_AI_PLUGIN_CODE_TOKENS =
  /\b(window|document|globalThis|self|top|parent|frames|fetch|XMLHttpRequest|WebSocket|EventSource|navigator|location|history|localStorage|sessionStorage|indexedDB|eval|Function|importScripts|require|process|module)\b/;

function sanitizeAiPluginCode(rawCode: any): string {
  const code = stripEmojis(String(rawCode || '')).trim();
  if (!code || code.length > 6000) return '';
  if (DISALLOWED_AI_PLUGIN_CODE_TOKENS.test(code)) return '';
  try {
    // Validate JS syntax without executing handlers
    new Function(`"use strict";\n${code}\n`);
    return code;
  } catch {
    return '';
  }
}

interface SanitizedCustomObject {
  id: string;
  aliasIds: string[];
  name: string;
  desc: string;
  behavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  defaultW: number;
  defaultH: number;
  imageDataUrl: string;
  blocks?: any[];
  code?: string;
  useCustomCode?: boolean;
}

function sanitizeAiSvg(rawSvg: string, behavior: string, name: string): string {
  const behaviorColor =
    behavior === 'hazard'
      ? '#ef4444'
      : behavior === 'spring'
      ? '#ec4899'
      : behavior === 'coin'
      ? '#facc15'
      : behavior === 'decor'
      ? '#a855f7'
      : '#22c55e';

  let cleaned = stripEmojis(String(rawSvg || ''));
  const svgMatch = cleaned.match(/<svg[\s\S]*?<\/svg>/i);
  if (svgMatch) {
    cleaned = svgMatch[0]
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/xlink:href\s*=\s*("https?:[^"]*"|'https?:[^']*')/gi, '')
      .replace(/href\s*=\s*("https?:[^"]*"|'https?:[^']*')/gi, '');

    // Ensure root <svg> has xmlns, viewBox, numeric width and height for HTMLCanvas drawImage
    cleaned = cleaned.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
      let nextAttrs = attrs || '';
      if (!/xmlns\s*=/i.test(nextAttrs)) {
        nextAttrs += ' xmlns="http://www.w3.org/2000/svg"';
      }
      if (!/viewBox\s*=/i.test(nextAttrs)) {
        nextAttrs += ' viewBox="0 0 64 64"';
      }
      if (!/\bwidth\s*=/i.test(nextAttrs)) {
        nextAttrs += ' width="64"';
      }
      if (!/\bheight\s*=/i.test(nextAttrs)) {
        nextAttrs += ' height="64"';
      }
      return `<svg${nextAttrs}>`;
    });
  } else {
    const initials = (name || 'AI').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'AI';
    cleaned = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect x="6" y="6" width="52" height="52" rx="12" fill="${behaviorColor}" stroke="#ffffff" stroke-width="3" stroke-opacity="0.45"/><circle cx="32" cy="32" r="16" fill="#000000" fill-opacity="0.25"/><text x="32" y="38" font-family="sans-serif" font-size="16" font-weight="bold" fill="#ffffff" text-anchor="middle">${initials}</text></svg>`;
  }

  return `data:image/svg+xml;utf8,${encodeURIComponent(cleaned)}`;
}

function sanitizeAiCustomObjects(rawObjects: any): SanitizedCustomObject[] {
  if (!Array.isArray(rawObjects)) return [];
  const validBehaviors = new Set(['solid', 'hazard', 'spring', 'decor', 'coin']);
  const stamp = Date.now();
  const out: SanitizedCustomObject[] = [];

  for (let i = 0; i < Math.min(rawObjects.length, 8); i++) {
    const obj = rawObjects[i];
    if (!obj || typeof obj !== 'object') continue;
    const rawId = String(obj.id || `ai_obj_${i + 1}`).trim();
    const cleanName =
      stripEmojis(String(obj.name || `AI Prop ${i + 1}`)).slice(0, 32) ||
      `AI Prop ${i + 1}`;
    const rawBehavior = String(obj.behavior || 'decor').toLowerCase().trim();
    const behavior = (
      validBehaviors.has(rawBehavior) ? rawBehavior : 'decor'
    ) as 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';

    const defaultW = Math.round(clamp(Number(obj.width ?? 40), 24, 112) / 8) * 8;
    const defaultH = Math.round(clamp(Number(obj.height ?? 40), 24, 112) / 8) * 8;
    const desc = stripEmojis(String(obj.desc || `${behavior} prop coded by Cubio.ai`)).slice(0, 140);
    const imageDataUrl = sanitizeAiSvg(String(obj.svgCode || ''), behavior, cleanName);
    const blocks = sanitizeAiPluginBlocks(obj.blocks);
    const code = sanitizeAiPluginCode(obj.code);
    const useCustomCode = Boolean(code && (obj.useCustomCode !== false || blocks.length === 0));
    const uniqueId = `ai_prop_${stamp}_${i}_${Math.random().toString(36).substring(2, 6)}`;

    out.push({
      id: uniqueId,
      aliasIds: [rawId, cleanName],
      name: cleanName,
      desc,
      behavior,
      defaultW,
      defaultH,
      imageDataUrl,
      ...(blocks.length > 0 ? { blocks } : {}),
      ...(code ? { code, useCustomCode } : {}),
    });
  }

  return out;
}

interface SanitizedCustomTheme {
  id: string;
  name: string;
  description: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  groundColor: string;
  grassTopColor: string;
  grassHighlight: string;
  platformColor: string;
  platformHighlight: string;
  accentColor: string;
  celestialType: 'sun' | 'moon' | 'ringed_planet' | 'star' | 'aurora' | 'none';
  celestialColor: string;
  silhouetteType: 'hills' | 'mountains' | 'spires' | 'city' | 'dunes' | 'none';
  silhouetteColor: string;
  particleType: 'snow' | 'embers' | 'stars' | 'spores' | 'rain' | 'none';
  particleColor: string;
}

function sanitizeHexColor(val: any, fallback: string): string {
  const s = String(val || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  return fallback;
}

function sanitizeAiCustomTheme(rawTheme: any): SanitizedCustomTheme | undefined {
  if (!rawTheme || typeof rawTheme !== 'object') return undefined;
  const name = stripEmojis(String(rawTheme.name || '')).slice(0, 36).trim();
  if (!name) return undefined;

  const validCelestials = new Set(['sun', 'moon', 'ringed_planet', 'star', 'aurora', 'none']);
  const validSilhouettes = new Set(['hills', 'mountains', 'spires', 'city', 'dunes', 'none']);
  const validParticles = new Set(['snow', 'embers', 'stars', 'spores', 'rain', 'none']);

  const celestialType = (validCelestials.has(String(rawTheme.celestialType || '').toLowerCase())
    ? String(rawTheme.celestialType).toLowerCase()
    : 'moon') as SanitizedCustomTheme['celestialType'];

  const silhouetteType = (validSilhouettes.has(String(rawTheme.silhouetteType || '').toLowerCase())
    ? String(rawTheme.silhouetteType).toLowerCase()
    : 'mountains') as SanitizedCustomTheme['silhouetteType'];

  const particleType = (validParticles.has(String(rawTheme.particleType || '').toLowerCase())
    ? String(rawTheme.particleType).toLowerCase()
    : 'stars') as SanitizedCustomTheme['particleType'];

  return {
    id: `theme_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    name,
    description: stripEmojis(String(rawTheme.description || `Custom ${name} atmosphere designed by Cubio.ai`)).slice(0, 140),
    skyTop: sanitizeHexColor(rawTheme.skyTop, '#0f172a'),
    skyMid: sanitizeHexColor(rawTheme.skyMid, '#1e1b4b'),
    skyBottom: sanitizeHexColor(rawTheme.skyBottom, '#312e81'),
    groundColor: sanitizeHexColor(rawTheme.groundColor, '#1e293b'),
    grassTopColor: sanitizeHexColor(rawTheme.grassTopColor, '#38bdf8'),
    grassHighlight: sanitizeHexColor(rawTheme.grassHighlight, '#7dd3fc'),
    platformColor: sanitizeHexColor(rawTheme.platformColor, '#4338ca'),
    platformHighlight: sanitizeHexColor(rawTheme.platformHighlight, '#818cf8'),
    accentColor: sanitizeHexColor(rawTheme.accentColor, '#38bdf8'),
    celestialType,
    celestialColor: sanitizeHexColor(rawTheme.celestialColor, '#fef08a'),
    silhouetteType,
    silhouetteColor: sanitizeHexColor(rawTheme.silhouetteColor, '#0f172a'),
    particleType,
    particleColor: sanitizeHexColor(rawTheme.particleColor, '#e0f2fe'),
  };
}

function sanitizeAiCustomColors(
  rawColors: any
): Array<{ id: string; name: string; hex: string }> {
  if (!Array.isArray(rawColors)) return [];
  const out: Array<{ id: string; name: string; hex: string }> = [];
  for (let i = 0; i < Math.min(rawColors.length, 4); i++) {
    const c = rawColors[i];
    if (!c || typeof c !== 'object') continue;
    const name = stripEmojis(String(c.name || `AI Color ${i + 1}`)).slice(0, 28).trim();
    const hex = sanitizeHexColor(c.hex, '');
    if (name && hex) {
      out.push({
        id: `col_ai_${Date.now()}_${i}`,
        name,
        hex,
      });
    }
  }
  return out;
}

function buildCustomAddonResolver(
  selectedAddons: SelectedAddonInput[],
  aiGeneratedObjects: SanitizedCustomObject[] = []
) {
  type ResolvedCustomEntry = AddonElementInput & {
    imageDataUrl?: string;
    blocks?: any[];
    code?: string;
    useCustomCode?: boolean;
  };
  const byId = new Map<string, ResolvedCustomEntry>();
  const byLowerName = new Map<string, ResolvedCustomEntry>();

  const registerItem = (
    el: ResolvedCustomEntry,
    extraAliases: string[] = []
  ) => {
    if (!el.id) return;
    byId.set(el.id, el);
    byId.set(el.id.toLowerCase(), el);
    for (const alias of extraAliases) {
      if (!alias) continue;
      const cleanAlias = alias.trim().toLowerCase();
      byId.set(alias.trim(), el);
      byId.set(cleanAlias, el);
      byLowerName.set(cleanAlias, el);
      byLowerName.set(cleanAlias.replace(/[^a-z0-9]+/g, '_'), el);
      byLowerName.set(cleanAlias.replace(/[^a-z0-9]+/g, ''), el);
    }
    if (el.name) {
      const cleanName = el.name.trim().toLowerCase();
      byLowerName.set(cleanName, el);
      byLowerName.set(cleanName.replace(/[^a-z0-9]+/g, '_'), el);
      byLowerName.set(cleanName.replace(/[^a-z0-9]+/g, ''), el);
    }
  };

  for (const addon of selectedAddons) {
    if (
      addon.id === 'builtin_halloween' ||
      addon.id === 'halloween' ||
      addon.id === 'builtin_christmas' ||
      addon.id === 'christmas' ||
      addon.id === 'builtin_thanksgiving' ||
      addon.id === 'thanksgiving'
    ) {
      continue;
    }
    for (const el of addon.elements || []) {
      registerItem(el);
    }
  }

  for (const aiObj of aiGeneratedObjects) {
    registerItem(
      {
        id: aiObj.id,
        name: aiObj.name,
        desc: aiObj.desc,
        behavior: aiObj.behavior,
        defaultW: aiObj.defaultW,
        defaultH: aiObj.defaultH,
        imageDataUrl: aiObj.imageDataUrl,
        ...(aiObj.blocks ? { blocks: aiObj.blocks } : {}),
        ...(aiObj.code ? { code: aiObj.code, useCustomCode: aiObj.useCustomCode } : {}),
      },
      aiObj.aliasIds
    );
  }

  return {
    resolve(rawType: string): ResolvedCustomEntry | undefined {
      const trimmed = rawType.trim();
      const lower = trimmed.toLowerCase();
      const slugUnderscore = lower.replace(/[^a-z0-9]+/g, '_');
      const slugFlat = lower.replace(/[^a-z0-9]+/g, '');
      return (
        byId.get(trimmed) ||
        byId.get(lower) ||
        byLowerName.get(lower) ||
        byLowerName.get(slugUnderscore) ||
        byLowerName.get(slugFlat)
      );
    },
    allCustomElements(): ResolvedCustomEntry[] {
      const unique = new Map<string, ResolvedCustomEntry>();
      for (const el of byId.values()) {
        unique.set(el.id, el);
      }
      return Array.from(unique.values());
    },
  };
}

function sanitizeGeneratedMap(
  raw: any,
  requestedTheme: string,
  requestedDifficulty: string,
  requestedGameMode: string,
  requestedTimeLimitSec: number | undefined,
  selectedAddons: SelectedAddonInput[],
  aiGeneratedObjects: SanitizedCustomObject[] = [],
  aiCustomTheme?: SanitizedCustomTheme,
  requestedCustomTheme?: SanitizedCustomTheme,
  existingMap?: any
) {
  const existingElementsById = new Map<string, Record<string, any>>();
  if (existingMap && Array.isArray(existingMap.elements)) {
    for (const oldEl of existingMap.elements) {
      if (oldEl && typeof oldEl.id === 'string' && oldEl.id.trim()) {
        existingElementsById.set(oldEl.id.trim(), oldEl);
      }
    }
  }
  const customResolver = buildCustomAddonResolver(selectedAddons, aiGeneratedObjects);
  let halloweenAllowed = requestedTheme === 'Halloween';
  let christmasAllowed = requestedTheme === 'Christmas';
  let thanksgivingAllowed = requestedTheme === 'Thanksgiving';

  for (const addon of selectedAddons) {
    if (addon.id === 'builtin_halloween' || addon.id === 'halloween') {
      halloweenAllowed = true;
    } else if (addon.id === 'builtin_christmas' || addon.id === 'christmas') {
      christmasAllowed = true;
    } else if (addon.id === 'builtin_thanksgiving' || addon.id === 'thanksgiving') {
      thanksgivingAllowed = true;
    }
  }

  let finalTheme = 'Grassland';
  let resolvedCustomTheme: SanitizedCustomTheme | undefined = undefined;

  if (requestedCustomTheme) {
    finalTheme = requestedCustomTheme.name;
    resolvedCustomTheme = requestedCustomTheme;
  } else if (
    requestedTheme !== 'Auto' &&
    requestedTheme !== 'Custom' &&
    (VALID_THEMES as readonly string[]).includes(requestedTheme)
  ) {
    finalTheme = requestedTheme;
  } else if (aiCustomTheme && (requestedTheme === 'Custom' || requestedTheme === 'Auto')) {
    finalTheme = aiCustomTheme.name;
    resolvedCustomTheme = aiCustomTheme;
  } else if ((VALID_THEMES as readonly string[]).includes(raw?.theme)) {
    finalTheme = raw.theme;
  } else if (aiCustomTheme) {
    finalTheme = aiCustomTheme.name;
    resolvedCustomTheme = aiCustomTheme;
  } else if (existingMap?.customTheme) {
    const fallbackExistingTheme = sanitizeAiCustomTheme(existingMap.customTheme);
    if (fallbackExistingTheme) {
      finalTheme = fallbackExistingTheme.name;
      resolvedCustomTheme = fallbackExistingTheme;
    }
  } else if (existingMap?.theme && (VALID_THEMES as readonly string[]).includes(existingMap.theme)) {
    finalTheme = existingMap.theme;
  }

  if (finalTheme === 'Christmas') christmasAllowed = true;
  if (finalTheme === 'Halloween') halloweenAllowed = true;
  if (finalTheme === 'Thanksgiving') thanksgivingAllowed = true;

  const finalDifficulty =
    requestedDifficulty !== 'Auto' &&
    (VALID_DIFFICULTIES as readonly string[]).includes(requestedDifficulty)
      ? requestedDifficulty
      : (VALID_DIFFICULTIES as readonly string[]).includes(raw?.difficulty)
      ? raw.difficulty
      : 'Normal';

  const finalGameMode =
    requestedGameMode !== 'Auto' &&
    (VALID_GAME_MODES as readonly string[]).includes(requestedGameMode)
      ? requestedGameMode
      : (VALID_GAME_MODES as readonly string[]).includes(raw?.gameMode)
      ? raw.gameMode
      : 'classic';

  const finalTimeLimitSec =
    finalGameMode === 'speed_trial'
      ? clamp(
          Math.round(Number(requestedTimeLimitSec || raw?.timeLimitSec || 45)),
          15,
          300
        )
      : undefined;

  const rawElements: GeneratedElementRaw[] = Array.isArray(raw?.elements)
    ? raw.elements
    : [];

  const cleanedElements: Array<Record<string, any>> = [];
  let hasSpawn = false;
  let hasGoal = false;
  let starCoinCount = 0;

  for (let i = 0; i < rawElements.length; i++) {
    const item = rawElements[i];
    if (!item || typeof item.type !== 'string') continue;

    const existingMatch =
      typeof item.id === 'string' && item.id.trim()
        ? existingElementsById.get(item.id.trim())
        : undefined;

    const rawType = item.type.trim();
    const lowerType = rawType.toLowerCase().replace(/\s+/g, '_');

    // Resolve custom add-on element first (by exact ID, lowercase ID, or name)
    let customAddonMeta = customResolver.resolve(rawType);
    let resolvedType = customAddonMeta ? customAddonMeta.id : rawType;

    if (!customAddonMeta) {
      if (STANDARD_ELEMENT_SET.has(lowerType)) {
        resolvedType = lowerType;
      } else if (HALLOWEEN_ELEMENT_SET.has(lowerType) && halloweenAllowed) {
        resolvedType = lowerType;
      } else if (CHRISTMAS_ELEMENT_SET.has(lowerType) && christmasAllowed) {
        resolvedType = lowerType;
      } else if (THANKSGIVING_ELEMENT_SET.has(lowerType) && thanksgivingAllowed) {
        resolvedType = lowerType;
      } else if (TYPE_ALIASES[lowerType]) {
        const mapped = TYPE_ALIASES[lowerType];
        if (
          STANDARD_ELEMENT_SET.has(mapped) ||
          (HALLOWEEN_ELEMENT_SET.has(mapped) && halloweenAllowed) ||
          (CHRISTMAS_ELEMENT_SET.has(mapped) && christmasAllowed) ||
          (THANKSGIVING_ELEMENT_SET.has(mapped) && thanksgivingAllowed)
        ) {
          resolvedType = mapped;
        }
      }
    }

    const isStandard = STANDARD_ELEMENT_SET.has(resolvedType);
    const isHal = halloweenAllowed && HALLOWEEN_ELEMENT_SET.has(resolvedType);
    const isXmas = christmasAllowed && CHRISTMAS_ELEMENT_SET.has(resolvedType);
    const isThxg = thanksgivingAllowed && THANKSGIVING_ELEMENT_SET.has(resolvedType);
    const isPreservedCustom = Boolean(existingMatch && (existingMatch.customImg || existingMatch.pluginId));

    if (!isStandard && !isHal && !isXmas && !isThxg && !customAddonMeta && !isPreservedCustom) {
      continue;
    }

    if (resolvedType === 'spawn') {
      if (hasSpawn) continue;
      hasSpawn = true;
    }
    if (resolvedType === 'flag' || resolvedType === 'coinvault') {
      if (hasGoal) continue;
      hasGoal = true;
      if (finalGameMode === 'coin_hunt') {
        resolvedType = 'coinvault';
      }
    }
    if (resolvedType === 'starcoin') {
      if (starCoinCount >= 3) continue;
      starCoinCount += 1;
    }

    const isTerrain =
      resolvedType === 'grass' ||
      resolvedType === 'ground' ||
      resolvedType === 'ice' ||
      resolvedType === 'slime' ||
      resolvedType === 'metal' ||
      resolvedType === 'brick' ||
      resolvedType === 'wood' ||
      resolvedType === 'stone' ||
      resolvedType === 'girder' ||
      resolvedType === 'scaffold' ||
      resolvedType === 'glassblock' ||
      resolvedType === 'conveyor' ||
      resolvedType === 'beatblock' ||
      resolvedType === 'water' ||
      resolvedType === 'fogzone' ||
      resolvedType === 'platform' ||
      resolvedType === 'movingplatform' ||
      resolvedType === 'fallingplatform' ||
      resolvedType === 'crumble' ||
      resolvedType === 'gravitypipe' ||
      resolvedType === 'trapdoor' ||
      resolvedType === 'bridgeblock' ||
      resolvedType === 'haybale' ||
      resolvedType === 'bouncewall' ||
      resolvedType === 'boostpad' ||
      resolvedType === 'lockeddoor' ||
      resolvedType === 'lava';

    const x = snapToGrid(clamp(Number(item.x ?? 0), -3200, 6400));
    const rawY = clamp(Number(item.y ?? 320), -1400, 1400);
    const y = isTerrain ? snapToGrid(rawY) : Math.round(rawY);

    let width = Math.max(16, snapToGrid(Number(item.width ?? 32)));
    let height = Math.max(16, snapToGrid(Number(item.height ?? 32)));

    if (resolvedType === 'spawn') {
      width = 32;
      height = 32;
    } else if (resolvedType === 'flag') {
      width = 40;
      height = 80;
    } else if (resolvedType === 'coinvault') {
      width = 48;
      height = 64;
    } else if (resolvedType === 'spring') {
      width = 32;
      height = 32;
    } else if (resolvedType === 'portal') {
      width = 36;
      height = 56;
    } else if (resolvedType === 'gravityflip') {
      width = 36;
      height = 36;
    } else if (resolvedType === 'coin') {
      width = 24;
      height = 24;
    } else if (resolvedType === 'checkpoint') {
      width = 32;
      height = 60;
    } else if (resolvedType === 'chaser' || resolvedType === 'hopper') {
      width = 30;
      height = 30;
    } else if (resolvedType === 'flyer') {
      width = 34;
      height = 26;
    } else if (resolvedType === 'turret') {
      width = 32;
      height = 34;
    } else if (resolvedType === 'spikeball') {
      width = 32;
      height = 32;
    } else if (resolvedType === 'tree') {
      width = 80;
      height = 112;
    } else if (resolvedType === 'pinetree') {
      width = 64;
      height = 112;
    } else if (resolvedType === 'bush') {
      width = 64;
      height = 36;
    } else if (resolvedType === 'flower') {
      width = 36;
      height = 32;
    } else if (resolvedType === 'rock') {
      width = 48;
      height = 34;
    } else if (resolvedType === 'lantern') {
      width = 32;
      height = 72;
    } else if (resolvedType === 'fence') {
      width = 80;
      height = 36;
    } else if (resolvedType === 'signpost') {
      width = 40;
      height = 48;
    } else if (resolvedType === 'snowman') {
      width = 32;
      height = 48;
    } else if (resolvedType === 'present') {
      width = 26;
      height = 26;
    } else if (resolvedType === 'christmastree') {
      width = 40;
      height = 56;
    } else if (resolvedType === 'candycane') {
      width = 24;
      height = 36;
    } else if (resolvedType === 'pumpkin') {
      width = 24;
      height = 24;
    } else if (resolvedType === 'jackolantern') {
      width = 26;
      height = 26;
    } else if (resolvedType === 'turkey') {
      width = 36;
      height = 38;
    } else if (resolvedType === 'cornucopia') {
      width = 40;
      height = 34;
    } else if (resolvedType === 'pumpkinpie') {
      width = 26;
      height = 26;
    } else if (resolvedType === 'haybale') {
      width = 36;
      height = 36;
    } else if (resolvedType === 'arrow') {
      width = 48;
      height = 48;
    } else if (resolvedType === 'text') {
      width = Math.max(96, width);
      height = 40;
    } else if (resolvedType === 'platform' || resolvedType === 'movingplatform') {
      width = clamp(Number(item.width ?? 120), 48, 320);
      height = 24;
    } else if (resolvedType === 'fallingplatform') {
      width = clamp(Number(item.width ?? 96), 48, 256);
      height = 24;
    } else if (resolvedType === 'crumble') {
      width = clamp(Number(item.width ?? 64), 32, 192);
      height = clamp(Number(item.height ?? 32), 24, 96);
    } else if (resolvedType === 'key') {
      width = 26;
      height = 26;
    } else if (resolvedType === 'lockeddoor') {
      width = 36;
      height = 64;
    } else if (resolvedType === 'sawblade') {
      width = 44;
      height = 44;
    } else if (resolvedType === 'boostpad') {
      width = clamp(width, 48, 160);
      height = 18;
    } else if (resolvedType === 'bouncewall') {
      width = clamp(width, 24, 64);
      height = clamp(height, 48, 256);
    } else if (resolvedType === 'water') {
      width = clamp(width, 64, 640);
      height = clamp(height, 48, 360);
    } else if (resolvedType === 'grass' || resolvedType === 'ground' || resolvedType === 'ice' || resolvedType === 'slime') {
      width = clamp(width, 32, 960);
      height = clamp(height, 32, 480);
    } else if (resolvedType === 'beatblock') {
      width = clamp(width, 32, 320);
      height = clamp(height, 32, 160);
    } else if (resolvedType === 'chest') {
      width = 36;
      height = 32;
    } else if (resolvedType === 'boss') {
      width = 56;
      height = 56;
    } else if (resolvedType === 'lava') {
      width = clamp(width, 48, 960);
      height = clamp(height, 48, 320);
    } else if (resolvedType === 'spike') {
      width = clamp(width, 32, 480);
      height = clamp(height, 24, 64);
    } else if (resolvedType === 'gravitypipe') {
      width = clamp(width, 80, 280);
      height = clamp(height, 20, 40);
    } else if (resolvedType === 'trapdoor') {
      width = clamp(width, 40, 160);
      height = clamp(height, 14, 28);
    } else if (resolvedType === 'crate') {
      width = clamp(width, 28, 64);
      height = clamp(height, 28, 64);
    } else if (resolvedType === 'fogzone') {
      width = clamp(width, 96, 1200);
      height = clamp(height, 80, 800);
    } else if (resolvedType === 'starcoin') {
      width = 32;
      height = 32;
    } else if (resolvedType === 'switchblock') {
      width = 32;
      height = 32;
    } else if (resolvedType === 'bridgeblock') {
      width = clamp(width, 48, 320);
      height = 24;
    } else if (resolvedType === 'windfan') {
      width = clamp(width, 32, 56);
      height = clamp(height, 32, 56);
    } else if (resolvedType === 'bumperorb') {
      width = 36;
      height = 36;
    } else if (resolvedType === 'scaleblock') {
      width = 32;
      height = 32;
    } else if (resolvedType === 'invisibilitytoken') {
      width = 28;
      height = 28;
    } else if (resolvedType === 'blackhole') {
      width = clamp(width || 48, 36, 96);
      height = clamp(height || 48, 36, 96);
    } else if (
      resolvedType === 'metal' ||
      resolvedType === 'brick' ||
      resolvedType === 'wood' ||
      resolvedType === 'stone' ||
      resolvedType === 'glassblock'
    ) {
      width = clamp(width, 32, 640);
      height = clamp(height, 24, 480);
    } else if (resolvedType === 'girder') {
      width = clamp(width, 48, 480);
      height = clamp(height, 16, 48);
    } else if (resolvedType === 'scaffold') {
      width = clamp(width, 48, 320);
      height = clamp(height, 32, 160);
    } else if (resolvedType === 'pillar') {
      width = clamp(width, 24, 64);
      height = clamp(height, 64, 320);
    } else if (resolvedType === 'particleemitter') {
      width = clamp(width, 24, 128);
      height = clamp(height, 24, 128);
    } else if (resolvedType === 'conveyor') {
      width = clamp(width, 48, 360);
      height = clamp(height, 18, 36);
    } else if (resolvedType === 'dashring') {
      width = 36;
      height = 36;
    } else if (resolvedType === 'laserbeam') {
      width = clamp(width || 24, 16, 48);
      height = clamp(height || 112, 48, 320);
    } else if (resolvedType === 'shieldorb') {
      width = 28;
      height = 28;
    } else if (resolvedType === 'cloudpad') {
      width = clamp(width || 128, 48, 320);
      height = 24;
    } else if (resolvedType === 'dragonegg' || resolvedType === 'trigger' || resolvedType === 'spawner') {
      width = 32;
      height = 32;
    } else if (customAddonMeta) {
      width = customAddonMeta.defaultW || 40;
      height = customAddonMeta.defaultH || 40;
    }

    const elem: Record<string, any> = {
      ...(existingMatch ? existingMatch : {}),
      id: existingMatch ? existingMatch.id : `ai_el_${Date.now()}_${i}`,
      type: resolvedType,
      x,
      y,
      width,
      height,
    };

    if (resolvedType === 'spike') {
      const dir = item.spikeDir;
      elem.spikeDir =
        dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right'
          ? dir
          : 'up';
    }
    if (resolvedType === 'portal') {
      const ch = String(item.portalChannel || 'A').toUpperCase();
      elem.portalChannel = ch === 'A' || ch === 'B' || ch === 'C' || ch === 'D' ? ch : 'A';
    }
    if (resolvedType === 'gravityflip') {
      const fd = String(item.flipDirection || 'toggle').toLowerCase();
      elem.flipDirection = fd === 'up' || fd === 'down' || fd === 'toggle' ? fd : 'toggle';
    }
    if (resolvedType === 'key' || resolvedType === 'lockeddoor') {
      const kc = String(item.keyColor || 'gold').toLowerCase();
      elem.keyColor =
        kc === 'gold' || kc === 'red' || kc === 'blue' || kc === 'green' || kc === 'purple' || kc === 'treasure'
          ? kc
          : 'gold';
    }
    if (resolvedType === 'slime') {
      elem.color =
        typeof item.color === 'string' && /^#[0-9a-f]{3,6}$/i.test(item.color.trim())
          ? item.color.trim()
          : '#22c55e';
    }
    if (resolvedType === 'beatblock') {
      const bc = String(item.beatColor || 'red').toLowerCase();
      elem.beatColor =
        bc === 'red' || bc === 'blue' || bc === 'green' || bc === 'purple' ? bc : 'red';
    }
    if (resolvedType === 'chest') {
      elem.chestCoins = clamp(Math.round(Number(item.chestCoins ?? 15)), 1, 100);
    }
    if (resolvedType === 'boss') {
      elem.bossHp = clamp(Math.round(Number(item.bossHp ?? 120)), 30, 500);
      elem.chaseSpeed = clamp(Number(item.chaseSpeed ?? 2.2), 1.2, 4.2);
      elem.patrolRange = clamp(Number(item.patrolRange ?? 160), 60, 360);
      elem.detectionRange = clamp(Number(item.detectionRange ?? 420), 220, 600);
    }
    if (
      (resolvedType === 'chaser' ||
        resolvedType === 'hopper' ||
        resolvedType === 'flyer' ||
        resolvedType === 'turret' ||
        resolvedType === 'spikeball' ||
        resolvedType === 'boss') &&
      item.hasKey
    ) {
      elem.hasKey = true;
    }
    if (resolvedType === 'boostpad') {
      elem.boostDir = item.boostDir === 'left' ? 'left' : 'right';
    }
    if (resolvedType === 'movingplatform' || (resolvedType === 'platform' && item.moving)) {
      elem.moving = true;
      elem.moveAxis = item.moveAxis === 'vertical' ? 'vertical' : 'horizontal';
      elem.moveRange = clamp(snapToGrid(Number(item.moveRange ?? 120), 16), 32, 360);
      elem.moveSpeed = clamp(Number(item.moveSpeed ?? 2), 0.5, 5.5);
    }
    if (resolvedType === 'sawblade') {
      elem.moveAxis = item.moveAxis === 'vertical' ? 'vertical' : 'horizontal';
      elem.moveRange = clamp(snapToGrid(Number(item.moveRange ?? 120), 16), 0, 360);
      elem.moveSpeed = clamp(Number(item.moveSpeed ?? 2.4), 0.5, 6);
    }
    if (resolvedType === 'fallingplatform' || resolvedType === 'crumble') {
      const defaultFall = resolvedType === 'fallingplatform' ? 250 : 450;
      elem.fallDelayMs = clamp(Math.round(Number(item.fallDelayMs ?? defaultFall)), 100, 1500);
      elem.respawnDelayMs = clamp(Math.round(Number(item.respawnDelayMs ?? 3000)), 1000, 8000);
    }
    if (resolvedType === 'gravitypipe') {
      elem.pipeEnemyLimit = clamp(Math.round(Number(item.pipeEnemyLimit ?? 3)), 1, 8);
      elem.pipeCollapseMs = clamp(Math.round(Number(item.pipeCollapseMs ?? 1300)), 400, 4000);
      elem.respawnDelayMs = clamp(Math.round(Number(item.respawnDelayMs ?? 3500)), 1200, 8000);
    }
    if (resolvedType === 'trapdoor') {
      elem.trapDelayMs = clamp(Math.round(Number(item.trapDelayMs ?? 220)), 80, 1500);
      elem.trapRecloseMs = clamp(Math.round(Number(item.trapRecloseMs ?? 2000)), 600, 6000);
    }
    if (resolvedType === 'crate') {
      elem.crateRespawn = item.crateRespawn !== false;
      elem.crateColor = sanitizeHexColor(item.crateColor, '#b45309');
    }
    if (resolvedType === 'fogzone') {
      elem.fogIntensity = clamp(Number(item.fogIntensity ?? 0.88), 0.25, 0.98);
      elem.fogLightRadius = clamp(Math.round(Number(item.fogLightRadius ?? 185)), 70, 380);
      elem.fogColor = sanitizeHexColor(item.fogColor, '#020617');
    }
    if (resolvedType === 'starcoin') {
      elem.starIndex = clamp(Math.round(Number(item.starIndex ?? starCoinCount)), 1, 3);
    }
    if (resolvedType === 'switchblock' || resolvedType === 'bridgeblock') {
      const sc = String(item.switchColor || 'red').toLowerCase();
      elem.switchColor = sc === 'red' || sc === 'blue' || sc === 'green' || sc === 'purple' ? sc : 'red';
      if (resolvedType === 'bridgeblock') {
        elem.bridgeDefaultOpen = Boolean(item.bridgeDefaultOpen);
      }
    }
    if (resolvedType === 'windfan') {
      const wd = String(item.windDir || 'up').toLowerCase();
      elem.windDir = wd === 'up' || wd === 'down' || wd === 'left' || wd === 'right' ? wd : 'up';
      elem.windRange = clamp(Math.round(Number(item.windRange ?? 220)), 80, 480);
      elem.windStrength = clamp(Number(item.windStrength ?? 4), 1, 8);
    }
    if (resolvedType === 'scaleblock') {
      const sm = String(item.scaleMode || 'grow').toLowerCase();
      elem.scaleMode = sm === 'grow' || sm === 'shrink' || sm === 'reset' ? sm : 'grow';
    }
    if (resolvedType === 'invisibilitytoken') {
      elem.invisDurationSec = clamp(Math.round(Number(item.invisDurationSec ?? 5)), 2, 15);
    }
    if (resolvedType === 'blackhole') {
      elem.blackHoleRadius = clamp(Math.round(Number(item.blackHoleRadius ?? 160)), 80, 380);
      elem.blackHoleStrength = clamp(Math.round(Number(item.blackHoleStrength ?? 420)), 140, 900);
    }
    if (
      resolvedType === 'metal' ||
      resolvedType === 'brick' ||
      resolvedType === 'wood' ||
      resolvedType === 'stone' ||
      resolvedType === 'girder' ||
      resolvedType === 'scaffold' ||
      resolvedType === 'pillar' ||
      resolvedType === 'glassblock'
    ) {
      if (typeof item.color === 'string' && /^#[0-9a-f]{3,6}$/i.test(item.color.trim())) {
        elem.color = item.color.trim();
      }
      if (resolvedType === 'pillar') {
        elem.behavior = 'decor';
      }
    }
    if (resolvedType === 'particleemitter') {
      const ek = String(item.emitterKind || 'sparks').toLowerCase();
      elem.emitterKind =
        ek === 'sparks' ||
        ek === 'embers' ||
        ek === 'snow' ||
        ek === 'bubbles' ||
        ek === 'stars' ||
        ek === 'smoke' ||
        ek === 'confetti'
          ? ek
          : 'sparks';
      const ed = String(item.emitterDir || 'up').toLowerCase();
      elem.emitterDir =
        ed === 'up' || ed === 'down' || ed === 'left' || ed === 'right' || ed === 'burst'
          ? ed
          : 'up';
      elem.emitterRate = clamp(Math.round(Number(item.emitterRate ?? 14)), 4, 40);
      const defaultEmitterHex =
        elem.emitterKind === 'embers'
          ? '#f97316'
          : elem.emitterKind === 'snow'
          ? '#e0f2fe'
          : elem.emitterKind === 'bubbles'
          ? '#7dd3fc'
          : elem.emitterKind === 'stars'
          ? '#fde047'
          : elem.emitterKind === 'smoke'
          ? '#94a3b8'
          : elem.emitterKind === 'confetti'
          ? '#f43f5e'
          : '#38bdf8';
      elem.emitterColor = sanitizeHexColor(item.emitterColor, defaultEmitterHex);
      elem.emitterHiddenInPlay = item.emitterHiddenInPlay !== false;
      elem.behavior = 'decor';
    }
    if (
      resolvedType === 'tree' ||
      resolvedType === 'pinetree' ||
      resolvedType === 'bush' ||
      resolvedType === 'flower' ||
      resolvedType === 'rock' ||
      resolvedType === 'lantern' ||
      resolvedType === 'fence' ||
      resolvedType === 'signpost'
    ) {
      elem.behavior = 'decor';
    }
    if (resolvedType === 'haybale') {
      elem.behavior = 'solid';
    }
    if (
      resolvedType === 'chaser' ||
      resolvedType === 'hopper' ||
      resolvedType === 'flyer' ||
      resolvedType === 'spikeball'
    ) {
      elem.chaseSpeed = clamp(Number(item.chaseSpeed ?? 2.4), 1.4, 4.2);
      elem.patrolRange = clamp(Number(item.patrolRange ?? 120), 40, 280);
      elem.detectionRange = clamp(
        Number(item.detectionRange ?? 340),
        200,
        480
      );
    }
    if (resolvedType === 'turret') {
      elem.detectionRange = clamp(Number(item.detectionRange ?? 380), 200, 520);
      elem.fireIntervalMs = clamp(Number(item.fireIntervalMs ?? 1800), 900, 4000);
    }
    if (resolvedType === 'text') {
      elem.text =
        typeof item.text === 'string' && item.text.trim()
          ? item.text.trim().slice(0, 32)
          : 'Go!';
      elem.color =
        typeof item.color === 'string' && item.color.startsWith('#')
          ? item.color
          : '#38bdf8';
      elem.rotation = Number.isFinite(Number(item.rotation))
        ? Number(item.rotation)
        : 0;
      elem.fontSize = 20;
      elem.behavior = 'decor';
    }
    if (resolvedType === 'arrow') {
      elem.color =
        typeof item.color === 'string' && item.color.startsWith('#')
          ? item.color
          : '#38bdf8';
      elem.rotation = Number.isFinite(Number(item.rotation))
        ? Number(item.rotation)
        : 0;
      elem.behavior = 'decor';
    }
    if (customAddonMeta) {
      elem.customName = customAddonMeta.name;
      elem.behavior = customAddonMeta.behavior;
      if (customAddonMeta.imageDataUrl) {
        elem.customImg = customAddonMeta.imageDataUrl;
      }
      if (customAddonMeta.blocks && customAddonMeta.blocks.length > 0) {
        elem.pluginBlocks = customAddonMeta.blocks;
      }
      if (customAddonMeta.code) {
        elem.pluginCode = customAddonMeta.code;
        elem.pluginUseCustomCode = Boolean(customAddonMeta.useCustomCode);
      }
    }

    cleanedElements.push(elem);
  }

  // Ensure valid solid terrain exists
  const solidBlocks = cleanedElements.filter(
    (e) =>
      e.type === 'grass' ||
      e.type === 'ground' ||
      e.type === 'ice' ||
      e.type === 'metal' ||
      e.type === 'brick' ||
      e.type === 'wood' ||
      e.type === 'stone' ||
      e.type === 'girder' ||
      e.type === 'glassblock' ||
      e.type === 'platform' ||
      e.type === 'scaffold' ||
      e.behavior === 'solid'
  );

  if (solidBlocks.length === 0) {
    cleanedElements.unshift(
      {
        id: `ai_base_start_${Date.now()}`,
        type: 'grass',
        x: 32,
        y: 448,
        width: 288,
        height: 160,
      },
      {
        id: `ai_base_end_${Date.now()}`,
        type: 'grass',
        x: 448,
        y: 448,
        width: 288,
        height: 160,
      }
    );
  }

  const sortedSolids = cleanedElements
    .filter(
      (e) =>
        e.type === 'grass' ||
        e.type === 'ground' ||
        e.type === 'metal' ||
        e.type === 'brick' ||
        e.type === 'wood' ||
        e.type === 'stone' ||
        e.type === 'girder' ||
        e.type === 'glassblock' ||
        e.behavior === 'solid'
    )
    .sort((a, b) => a.x - b.x);

  const leftmostSolid = sortedSolids[0] || solidBlocks[0];
  const rightmostSolid =
    sortedSolids[sortedSolids.length - 1] || solidBlocks[solidBlocks.length - 1];

  if (!hasSpawn && leftmostSolid) {
    cleanedElements.unshift({
      id: `ai_spawn_${Date.now()}`,
      type: 'spawn',
      x: snapToGrid(leftmostSolid.x + 32),
      y: snapToGrid(leftmostSolid.y - 48),
      width: 32,
      height: 32,
    });
  }

  if (!hasGoal && rightmostSolid) {
    if (finalGameMode === 'coin_hunt') {
      cleanedElements.push({
        id: `ai_vault_${Date.now()}`,
        type: 'coinvault',
        x: snapToGrid(
          rightmostSolid.x + Math.max(32, rightmostSolid.width - 80)
        ),
        y: rightmostSolid.y - 64,
        width: 48,
        height: 64,
      });
    } else {
      cleanedElements.push({
        id: `ai_flag_${Date.now()}`,
        type: 'flag',
        x: snapToGrid(
          rightmostSolid.x + Math.max(32, rightmostSolid.width - 80)
        ),
        y: rightmostSolid.y - 80,
        width: 40,
        height: 80,
      });
    }
  }

  // In coin_hunt mode (or if a coinvault is present), guarantee reachable coins exist
  const hasVaultOrCoinHunt =
    finalGameMode === 'coin_hunt' ||
    cleanedElements.some((e) => e.type === 'coinvault');
  if (hasVaultOrCoinHunt) {
    const coinCount = cleanedElements.filter(
      (e) =>
        e.type === 'coin' ||
        e.type === 'present' ||
        e.type === 'pumpkinpie' ||
        e.behavior === 'coin'
    ).length;
    if (coinCount === 0 && sortedSolids.length > 0) {
      const targetBlocks = sortedSolids.slice(0, 4);
      targetBlocks.forEach((b, idx) => {
        cleanedElements.push({
          id: `ai_autocoins_${Date.now()}_${idx}`,
          type: 'coin',
          x: snapToGrid(b.x + Math.max(48, Math.floor(b.width / 2) - 12)),
          y: b.y - 44,
          width: 24,
          height: 24,
        });
      });
    }
  }

  // Flush-snap surface-mounted elements onto their supporting solid/platform block
  const allSurfaces = cleanedElements.filter(
    (e) =>
      e.type === 'grass' ||
      e.type === 'ground' ||
      e.type === 'ice' ||
      e.type === 'metal' ||
      e.type === 'brick' ||
      e.type === 'wood' ||
      e.type === 'stone' ||
      e.type === 'girder' ||
      e.type === 'scaffold' ||
      e.type === 'glassblock' ||
      e.type === 'conveyor' ||
      e.type === 'platform' ||
      e.type === 'movingplatform' ||
      e.type === 'fallingplatform' ||
      e.type === 'crumble' ||
      e.type === 'haybale' ||
      e.behavior === 'solid'
  );
  const surfaceMountedTypes = new Set([
    'flag',
    'coinvault',
    'checkpoint',
    'spring',
    'boostpad',
    'portal',
    'chaser',
    'hopper',
    'turret',
    'spikeball',
    'tree',
    'pinetree',
    'bush',
    'flower',
    'rock',
    'lantern',
    'fence',
    'signpost',
    'pillar',
    'snowman',
    'christmastree',
    'candycane',
    'pumpkin',
    'jackolantern',
    'turkey',
    'cornucopia',
    'haybale',
    'trapdoor',
    'crate',
    'switchblock',
    'bridgeblock',
  ]);
  for (const elem of cleanedElements) {
    const isSurfaceItem =
      surfaceMountedTypes.has(elem.type) ||
      (elem.type === 'spike' && (!elem.spikeDir || elem.spikeDir === 'up')) ||
      (elem.behavior &&
        (elem.behavior === 'decor' ||
          elem.behavior === 'spring' ||
          elem.behavior === 'hazard') &&
        elem.type !== 'text' &&
        elem.type !== 'arrow');

    if (!isSurfaceItem) continue;

    const elemCenterX = elem.x + elem.width / 2;
    const elemBottom = elem.y + elem.height;
    let bestBlock: Record<string, any> | null = null;
    let bestDist = 24;

    for (const block of allSurfaces) {
      if (elemCenterX >= block.x && elemCenterX <= block.x + block.width) {
        const dist = Math.abs(elemBottom - block.y);
        if (dist <= bestDist) {
          bestDist = dist;
          bestBlock = block;
        }
      }
    }
    if (bestBlock) {
      elem.y = bestBlock.y - elem.height;
    }
  }

  // Ensure no lethal hazard spawns right on top of player spawn
  const spawnElem = cleanedElements.find((e) => e.type === 'spawn');
  const safeElements = cleanedElements.filter((e) => {
    if (!spawnElem) return true;
    const isHazard =
      e.type === 'spike' ||
      e.type === 'lava' ||
      e.type === 'sawblade' ||
      e.type === 'blackhole' ||
      e.type === 'chaser' ||
      e.type === 'hopper' ||
      e.type === 'flyer' ||
      e.type === 'turret' ||
      e.type === 'spikeball' ||
      e.behavior === 'hazard';
    if (!isHazard) return true;
    const overlapsSpawn =
      e.x < spawnElem.x + spawnElem.width + 64 &&
      e.x + e.width > spawnElem.x - 48 &&
      e.y < spawnElem.y + spawnElem.height + 32 &&
      e.y + e.height > spawnElem.y - 32;
    return !overlapsSpawn;
  });

  const rawAiTitle =
    typeof raw?.title === 'string' && raw.title.trim()
      ? raw.title.trim().slice(0, 56)
      : 'Cubio.ai Level';
  const safeTitle = censorMapTitleForDisplay(rawAiTitle, 'Cubio.ai Level');
  const safeDescription =
    typeof raw?.description === 'string' && raw.description.trim()
      ? raw.description.trim().slice(0, 220)
      : 'Designed by Cubio.ai';

  return {
    title: safeTitle,
    description: safeDescription,
    theme: finalTheme,
    ...(resolvedCustomTheme ? { customTheme: resolvedCustomTheme } : {}),
    difficulty: finalDifficulty,
    gameMode: finalGameMode,
    ...(typeof finalTimeLimitSec === 'number' ? { timeLimitSec: finalTimeLimitSec } : {}),
    elements: safeElements,
  };
}

async function requestLevelFromProvider(
  _provider: AiProviderId,
  prompt: string,
  requestedTheme: string,
  requestedDifficulty: string,
  requestedGameMode: string,
  selectedAddons: SelectedAddonInput[],
  _communityTrainingSection: string,
  allowCustomProps: boolean,
  allowCustomTheme: boolean,
  requestedCustomThemeName?: string,
  _customTrainingSection?: string,
  _extraFeedback?: string,
  existingMap?: any
) {
  const reqStart = Date.now();
  try {
    const model = lastTrainedModel || (await loadCommunityCorpus(false));
    const generated = await generateSmartInHouseMap({
      prompt,
      requestedTheme,
      requestedDifficulty,
      requestedGameMode,
      selectedAddons,
      model,
      allowCustomProps,
      allowCustomTheme,
      requestedCustomThemeName,
      existingMap,
    });
    const approxTokens = Math.max(250, Math.round(JSON.stringify(generated).length / 4));
    recordProviderSuccess(
      'gameai',
      Math.round(prompt.length / 4),
      approxTokens,
      approxTokens + Math.round(prompt.length / 4),
      Date.now() - reqStart
    );
    return generated;
  } catch (err: any) {
    recordProviderFailure('gameai', err);
    throw err;
  }
}

function formatAiErrorMessage(err: any, fallback: string): { status: number; message: string } {
  const rawMsg = String(err?.message || '').trim();
  let status = Number(err?.status || err?.code || 500);
  if (!Number.isFinite(status) || status < 400 || status > 599) status = 500;
  let cleanMsg = rawMsg || fallback;
  if (cleanMsg.startsWith('{') && cleanMsg.endsWith('}')) {
    try {
      const parsed = JSON.parse(cleanMsg);
      const inner = parsed?.error || parsed;
      if (inner?.message) cleanMsg = String(inner.message);
      if (inner?.code && Number(inner.code) >= 400 && Number(inner.code) <= 599) {
        status = Number(inner.code);
      }
    } catch {}
  }
  return { status, message: cleanMsg || fallback };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  const allowedAiOrigins = new Set([
    'https://cubioplay.com',
    'https://www.cubioplay.com',
    'https://cubioplay.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  const isAllowedAiOrigin = (origin: string) =>
    allowedAiOrigins.has(origin) ||
    /^https:\/\/[a-z0-9-]+\.github\.io$/i.test(origin) ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||
    /^https:\/\/[a-z0-9-]+\.run\.app$/i.test(origin) ||
    /^https:\/\/[a-z0-9.-]+\.aistudio\.google\.com$/i.test(origin);

  app.use(['/api/cubio-ai', '/api/game-ai'], (req, res, next) => {
    const origin = String(req.headers.origin || '').trim();
    if (origin && isAllowedAiOrigin(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Cubio.ai In-House Training Stats Route (Maps + Users + Storage only)
  app.all(['/api/cubio-ai/training-stats', '/api/game-ai/training-stats'], async (req, res) => {
    try {
      const refresh = req.query?.refresh === 'true' || req.body?.refresh === true;
      const storageContext = req.body?.storageContext;
      const corpus = await loadCommunityCorpus(refresh, storageContext);
      res.json(corpus.stats);
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Could not load training stats.' });
    }
  });

  // Cubio.ai In-House Model Status & Usage Route
  app.get(['/api/cubio-ai/quota', '/api/game-ai/quota'], async (req, res) => {
    const doProbe = req.query?.probe === 'true';
    const probeStart = Date.now();
    const tracker = quotaTrackers.gameai;
    if (doProbe) {
      await loadCommunityCorpus(true).catch(() => undefined);
      tracker.status = 'ready';
      tracker.cooldownUntilMs = 0;
      tracker.lastErrorMessage = null;
      tracker.lastLatencyMs = Date.now() - probeStart;
      tracker.lastCheckedAt = new Date().toISOString();
    } else if (!lastTrainedModel) {
      await loadCommunityCorpus(false).catch(() => undefined);
    }
    res.json({
      ...getQuotaSnapshot('gameai'),
      trainingStats: lastTrainedModel?.stats || null,
    });
  });

  // Cubio.ai Map Generation Route (In-House Model trained strictly on Maps, Users & Storage)
  app.post(['/api/cubio-ai/generate', '/api/game-ai/generate'], async (req, res) => {
    try {
      const prompt = String(req.body?.prompt || '').trim();
      const requestedTheme = String(req.body?.theme || 'Auto');
      const requestedDifficulty = String(req.body?.difficulty || 'Auto');
      const requestedGameMode = String(req.body?.gameMode || 'Auto');
      const requestedTimeLimitSec =
        typeof req.body?.timeLimitSec === 'number' ? req.body.timeLimitSec : undefined;
      const requestedCustomProps = Boolean(req.body?.allowCustomProps);
      const wantsCustomBadGuysOrPlugins =
        /\b(bad guy|bad guys|enemy|enemies|boss|bosses|minion|minions|monster|monsters|plugin|plugins|script|coded)\b/i.test(
          prompt
        );
      const allowCustomProps = requestedCustomProps || wantsCustomBadGuysOrPlugins;
      const requestedCustomThemeRaw = req.body?.customTheme;
      const existingMapRaw =
        req.body?.existingMap &&
        typeof req.body.existingMap === 'object' &&
        Array.isArray(req.body.existingMap.elements)
          ? req.body.existingMap
          : undefined;

      const requestedCustomTheme = requestedCustomThemeRaw
        ? sanitizeAiCustomTheme(requestedCustomThemeRaw)
        : undefined;
      const allowCustomTheme =
        !requestedCustomTheme &&
        (requestedTheme === 'Custom' || (requestedCustomProps && requestedTheme === 'Auto'));
      const selectedAddons: SelectedAddonInput[] = Array.isArray(
        req.body?.selectedAddons
      )
        ? req.body.selectedAddons
        : [];

      if (!prompt) {
        res.status(400).json({ error: 'Please describe the map you want Cubio.ai to create or change.' });
        return;
      }

      const corpus = await loadCommunityCorpus(false, req.body?.storageContext);
      const { promptSection, referenceTitles } = selectCommunityTrainingExamples(
        corpus,
        requestedTheme,
        requestedDifficulty,
        prompt
      );

      console.log(
        `[Cubio.ai In-House] model=cubio-v3; editMode=${Boolean(existingMapRaw)}; trainedOn(maps=${corpus.stats.totalMapsCount}, users=${corpus.stats.usersAnalyzedCount}, storageMaps=${corpus.stats.localStorageMapsCount})`
      );

      const parsed = await requestLevelFromProvider(
        'gameai',
        prompt,
        requestedTheme,
        requestedDifficulty,
        requestedGameMode,
        selectedAddons,
        promptSection,
        allowCustomProps,
        allowCustomTheme,
        requestedCustomTheme?.name,
        undefined,
        undefined,
        existingMapRaw
      );

      const aiCustomObjects = allowCustomProps
        ? sanitizeAiCustomObjects(parsed?.customObjects)
        : [];
      const aiCustomTheme = allowCustomTheme
        ? sanitizeAiCustomTheme(parsed?.customTheme)
        : undefined;
      const aiCustomColors = allowCustomTheme
        ? sanitizeAiCustomColors(parsed?.customColors)
        : [];

      const sanitized = sanitizeGeneratedMap(
        parsed,
        requestedTheme,
        requestedDifficulty,
        requestedGameMode,
        requestedTimeLimitSec,
        selectedAddons,
        aiCustomObjects,
        aiCustomTheme,
        requestedCustomTheme,
        existingMapRaw
      );

      const generatedCustomObjects = aiCustomObjects.map((o) => ({
        id: o.id,
        name: o.name,
        desc: o.desc,
        imageDataUrl: o.imageDataUrl,
        behavior: o.behavior,
        defaultW: o.defaultW,
        defaultH: o.defaultH,
        ...(o.blocks ? { blocks: o.blocks } : {}),
        ...(o.code ? { code: o.code, useCustomCode: o.useCustomCode } : {}),
      }));

      res.json({
        ...sanitized,
        generatedCustomObjects,
        generatedCustomColors: aiCustomColors,
        trainingInfo: {
          modelName: corpus.stats.modelName,
          totalMapsCount: corpus.stats.totalMapsCount,
          cloudMapsCount: corpus.stats.cloudMapsCount,
          localStorageMapsCount: corpus.stats.localStorageMapsCount,
          verifiedMapsCount: corpus.stats.verifiedMapsCount,
          usersAnalyzedCount: corpus.stats.usersAnalyzedCount,
          localWorldsCount: corpus.stats.localWorldsCount,
          motifsLearnedCount: corpus.stats.motifsLearnedCount,
          referenceTitles,
        },
      });
    } catch (err: any) {
      console.error('Cubio.ai generation error:', err);
      const formatted = formatAiErrorMessage(
        err,
        'Cubio.ai encountered an error generating your map.'
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Cubio.ai In-House Plugin Generator Route (Visual Shapes + Word Blocks + Script)
  app.post(['/api/cubio-ai/plugin', '/api/game-ai/plugin'], async (req, res) => {
    try {
      const prompt = stripEmojis(String(req.body?.prompt || '')).trim();
      if (!prompt) {
        res.status(400).json({ error: 'Please describe the plugin item or enemy you want Cubio.ai to code.' });
        return;
      }

      const validBehaviors = new Set(['solid', 'hazard', 'spring', 'decor', 'coin']);
      const validKinds = new Set(['circle', 'ring', 'rect', 'triangle', 'star']);

      const reqStart = Date.now();
      const corpus = await loadCommunityCorpus(false, req.body?.storageContext);
      const rawData = generateInHousePlugin(prompt, corpus);
      const approxTok = Math.max(120, Math.round(JSON.stringify(rawData).length / 4));
      recordProviderSuccess(
        'gameai',
        Math.round(prompt.length / 4),
        approxTok,
        approxTok + Math.round(prompt.length / 4),
        Date.now() - reqStart
      );

      const sanitizeShapes = (arr: any) => {
        if (!Array.isArray(arr) || arr.length === 0) {
          return [
            { id: `shp_${Date.now()}_1`, kind: 'circle', x: 50, y: 50, radius: 34, width: 68, height: 68, color: '#38bdf8', strokeColor: '#e0f2fe', strokeWidth: 3, opacity: 1, rotation: 0 },
            { id: `shp_${Date.now()}_2`, kind: 'star', x: 50, y: 50, radius: 18, width: 36, height: 36, color: '#facc15', strokeColor: '#ffffff', strokeWidth: 1.5, opacity: 1, rotation: 0 },
          ];
        }
        return arr.slice(0, 12).map((s: any, idx: number) => ({
          id: `shp_${Date.now()}_${idx}`,
          kind: validKinds.has(String(s?.kind)) ? String(s.kind) : 'circle',
          x: clamp(Number(s?.x ?? 50), 8, 92),
          y: clamp(Number(s?.y ?? 50), 8, 92),
          radius: clamp(Number(s?.radius ?? 22), 4, 48),
          width: clamp(Number(s?.width ?? 44), 8, 96),
          height: clamp(Number(s?.height ?? 44), 8, 96),
          color: sanitizeHexColor(s?.color, '#38bdf8'),
          strokeColor: s?.strokeColor ? sanitizeHexColor(s.strokeColor, '#ffffff') : undefined,
          strokeWidth: clamp(Number(s?.strokeWidth ?? 2), 0, 12),
          opacity: clamp(Number(s?.opacity ?? 1), 0.1, 1),
          rotation: Number(s?.rotation ?? 0) || 0,
        }));
      };

      const sanitizedBlocks = sanitizeAiPluginBlocks(rawData?.blocks);
      const fallbackBlocks = sanitizedBlocks.length > 0 ? sanitizedBlocks : [
        {
          id: `blk_${Date.now()}_touch`,
          type: 'on_touch',
          children: [
            { id: `blk_${Date.now()}_snd`, type: 'play_sound', soundName: 'spring' },
            { id: `blk_${Date.now()}_jmp`, type: 'launch_player', vx: 0, vy: -17 },
            { id: `blk_${Date.now()}_prt`, type: 'spawn_particles', color: '#38bdf8', amount: 14 },
          ],
        },
      ];
      const safeCode = sanitizeAiPluginCode(rawData?.code);
      const useCustomCode = Boolean(safeCode && (rawData?.useCustomCode !== false));

      res.json({
        pluginTitle: stripEmojis(String(rawData?.pluginTitle || 'Custom AI Plugin')).slice(0, 48) || 'Custom AI Plugin',
        pluginDescription: stripEmojis(String(rawData?.pluginDescription || prompt)).slice(0, 180),
        itemName: stripEmojis(String(rawData?.itemName || 'AI Item')).slice(0, 32) || 'AI Item',
        itemDescription: stripEmojis(String(rawData?.itemDescription || prompt)).slice(0, 140),
        baseBehavior: validBehaviors.has(String(rawData?.baseBehavior)) ? String(rawData.baseBehavior) : 'decor',
        shapes: sanitizeShapes(rawData?.shapes),
        blocks: fallbackBlocks,
        ...(safeCode ? { code: safeCode, useCustomCode } : { useCustomCode: false }),
      });
    } catch (err: any) {
      console.error('Cubio.ai plugin generation error:', err);
      const formatted = formatAiErrorMessage(
        err,
        'Cubio.ai could not generate that plugin right now.'
      );
      res.status(formatted.status).json({
        error: formatted.message,
      });
    }
  });

  // Cubio.ai (cubio-v3) Autonomous NPC Chat & Voice Reply Route
  app.post(['/api/cubio-ai/npc-chat', '/api/game-ai/npc-chat'], async (req, res) => {
    try {
      const playerMessage = stripEmojis(String(req.body?.playerMessage || '')).trim();
      const npcName = stripEmojis(String(req.body?.npcName || 'Cubio Guide')).trim() || 'Cubio Guide';
      const npcPrompt = stripEmojis(String(req.body?.npcPrompt || '')).trim();
      const autoMode = req.body?.autoMode !== false;
      const playerName = stripEmojis(String(req.body?.playerName || 'Player')).trim() || 'Player';
      const mapTitle = stripEmojis(String(req.body?.mapTitle || 'Map')).trim() || 'Map';
      const mapTheme = stripEmojis(String(req.body?.mapTheme || 'Grassland')).trim();
      const mapDifficulty = stripEmojis(String(req.body?.mapDifficulty || 'Normal')).trim();
      const coinsCollected = Number(req.body?.coinsCollected || 0);
      const coinsTotal = Number(req.body?.coinsTotal || 0);
      const deaths = Number(req.body?.deaths || 0);
      const elapsedSec = Number(req.body?.elapsedSec || 0);
      const nearbyMechanics = Array.isArray(req.body?.nearbyMechanics)
        ? req.body.nearbyMechanics.map((m: any) => String(m)).slice(0, 24)
        : [];
      const rawSummary = req.body?.mapSummary && typeof req.body.mapSummary === 'object' ? req.body.mapSummary : null;
      const mapSummary = rawSummary
        ? {
            authorName: rawSummary.authorName ? stripEmojis(String(rawSummary.authorName)).slice(0, 40) : undefined,
            description: rawSummary.description ? stripEmojis(String(rawSummary.description)).slice(0, 140) : undefined,
            gameMode: rawSummary.gameMode ? stripEmojis(String(rawSummary.gameMode)).slice(0, 24) : undefined,
            totalElements: Number.isFinite(Number(rawSummary.totalElements)) ? Number(rawSummary.totalElements) : undefined,
            elementCounts:
              rawSummary.elementCounts && typeof rawSummary.elementCounts === 'object'
                ? Object.fromEntries(
                    Object.entries(rawSummary.elementCounts)
                      .slice(0, 50)
                      .map(([k, v]) => [String(k).slice(0, 32), Math.max(0, Number(v) || 0)])
                  )
                : undefined,
            aheadElements: Array.isArray(rawSummary.aheadElements)
              ? rawSummary.aheadElements.map((x: any) => String(x).slice(0, 32)).slice(0, 16)
              : undefined,
            behindElements: Array.isArray(rawSummary.behindElements)
              ? rawSummary.behindElements.map((x: any) => String(x).slice(0, 32)).slice(0, 16)
              : undefined,
            goalDirection: rawSummary.goalDirection ? stripEmojis(String(rawSummary.goalDirection)).slice(0, 32) : undefined,
            goalDistanceBlocks: Number.isFinite(Number(rawSummary.goalDistanceBlocks))
              ? Math.max(0, Math.round(Number(rawSummary.goalDistanceBlocks)))
              : undefined,
            checkpointCount: Number.isFinite(Number(rawSummary.checkpointCount))
              ? Math.max(0, Number(rawSummary.checkpointCount))
              : undefined,
            nearestCheckpointDirection: rawSummary.nearestCheckpointDirection
              ? stripEmojis(String(rawSummary.nearestCheckpointDirection)).slice(0, 32)
              : undefined,
            otherNpcNames: Array.isArray(rawSummary.otherNpcNames)
              ? rawSummary.otherNpcNames.map((x: any) => stripEmojis(String(x)).slice(0, 32)).filter(Boolean).slice(0, 10)
              : undefined,
            signTexts: Array.isArray(rawSummary.signTexts)
              ? rawSummary.signTexts.map((x: any) => stripEmojis(String(x)).slice(0, 80)).filter(Boolean).slice(0, 6)
              : undefined,
            worldRecordSec: Number.isFinite(Number(rawSummary.worldRecordSec))
              ? Math.max(0, Number(rawSummary.worldRecordSec))
              : undefined,
            worldRecordHolder: rawSummary.worldRecordHolder
              ? stripEmojis(String(rawSummary.worldRecordHolder)).slice(0, 32)
              : undefined,
          }
        : undefined;
      const history = Array.isArray(req.body?.history)
        ? req.body.history
            .slice(-8)
            .map((h: any) => ({
              role: h?.role === 'npc' ? ('npc' as const) : ('user' as const),
              text: stripEmojis(String(h?.text || '')).slice(0, 240),
            }))
        : [];

      const corpus = await loadCommunityCorpus(false, req.body?.storageContext);
      const result = await generateSmartNpcChatReply({
        npcName,
        npcPrompt,
        autoMode,
        playerName,
        playerMessage,
        history,
        mapTitle,
        mapTheme,
        mapDifficulty,
        coinsCollected,
        coinsTotal,
        deaths,
        elapsedSec,
        nearbyMechanics,
        mapSummary,
        model: corpus,
      });

      res.json(result);
    } catch (err: any) {
      console.error('Cubio.ai NPC chat error:', err);
      res.status(500).json({
        reply: 'Good luck out there! Keep moving toward the goal.',
        npcName: String(req.body?.npcName || 'Cubio Guide'),
        modelName: 'cubio-v3',
      });
    }
  });

  // Cubio.ai Project Stitch Backend Route (Sequences courses & crafts smooth transition directives)
  app.post(['/api/cubio-ai/stitch', '/api/game-ai/stitch'], async (req, res) => {
    try {
      const candidates = Array.isArray(req.body?.candidates) ? req.body.candidates.slice(0, 80) : [];
      const lastMapId = typeof req.body?.lastMapId === 'string' ? req.body.lastMapId : undefined;
      const seed = typeof req.body?.seed === 'string' ? req.body.seed : undefined;

      const reqStart = Date.now();
      const corpus = await loadCommunityCorpus(false, req.body?.storageContext);
      const plan = planStitchWithCorpus({
        candidates: candidates.map((c: any) => ({
          id: String(c?.id || ''),
          title: stripEmojis(String(c?.title || '')).slice(0, 60),
          theme: String(c?.theme || 'Grassland'),
          difficulty: String(c?.difficulty || 'Normal'),
          playCount: Number(c?.playCount || 0),
          clearCount: Number(c?.clearCount || 0),
          likesCount: Number(c?.likesCount || 0),
          elementTypes: Array.isArray(c?.elementTypes) ? c.elementTypes.slice(0, 20) : [],
          hasGravityFlip: Boolean(c?.hasGravityFlip),
        })).filter((c: any) => Boolean(c.id)),
        model: corpus,
        lastMapId,
        seed,
      });

      recordProviderSuccess('gameai', 60, 120, 180, Date.now() - reqStart);
      res.json(plan);
    } catch (err: any) {
      console.error('Cubio.ai stitch backend error:', err);
      res.status(500).json({ error: err?.message || 'Cubio.ai Project Stitch planning failed.' });
    }
  });

  // =========================================================================
  // Wi-Fi Party (Zero Cloud Storage - Volatile In-Memory WebSocket Rooms Only)
  // =========================================================================
  interface WifiPlayerPos {
    x: number;
    y: number;
    vx: number;
    vy: number;
    faceRight: boolean;
    isDead: boolean;
    scale?: number;
    finished: boolean;
    finishTime?: number;
    updatedAt: number;
  }

  type WifiDeviceRole = 'tv_host' | 'phone_controller' | 'laptop_independent';

  interface WifiPlayerRecord {
    id: string;
    name: string;
    avatar: Record<string, any>;
    deviceRole?: WifiDeviceRole;
    voiceEnabled?: boolean;
    pos: WifiPlayerPos | null;
    joinedAt: number;
    disconnectedAt?: number;
  }

  interface WifiPlayerFinish {
    id: string;
    name: string;
    finishTime: number;
    finishedAt: number;
    rank: number;
  }

  interface WifiPartyRoom {
    id: string;
    scope: 'wifi' | 'online';
    networkKey: string;
    discoverable: boolean;
    maxPlayers: number;
    originalHostId: string;
    hostId: string;
    hostName: string;
    hostAvatar: Record<string, any>;
    gameMode: 'free' | 'coop' | 'race';
    status: 'waiting' | 'playing';
    roundId: number;
    mapId: string;
    mapData: Record<string, any>;
    worldData: Record<string, any> | null;
    worldStageIndex: number;
    peerMaps: Map<string, { ownerId: string; ownerName: string; maps: any[] }>;
    peerWorlds: Map<string, { ownerId: string; ownerName: string; worlds: any[] }>;
    mapSuggestion: {
      mapId: string;
      mapTitle: string;
      mapData?: Record<string, any>;
      worldId?: string;
      worldTitle?: string;
      worldData?: Record<string, any>;
      stageIndex?: number;
      byPlayerId: string;
      byPlayerName: string;
      ts: number;
    } | null;
    players: Map<string, WifiPlayerRecord>;
    results: {
      winnerId?: string | null;
      winnerName?: string | null;
      hostFinished: boolean;
      guestFinished: boolean;
      hostTime?: number;
      guestTime?: number;
      playerFinishes?: Record<string, WifiPlayerFinish>;
      mode: 'free' | 'coop' | 'race';
      endedAt: number;
    } | null;
    createdAt: string;
    updatedAt: string;
  }

  function clampMaxPlayers(val: unknown, minFloor = 4): number {
    const num = Math.round(Number(val) || 8);
    const boundedFloor = Math.max(4, Math.min(8, minFloor));
    return Math.max(boundedFloor, Math.min(8, num));
  }

  const wifiRooms = new Map<string, WifiPartyRoom>();
  const socketToRoom = new Map<WebSocket, { code: string; playerId: string }>();
  const roomSockets = new Map<string, Map<string, WebSocket>>();
  const playerGraceTimers = new Map<string, Map<string, NodeJS.Timeout>>();
  const emptyRoomTimers = new Map<string, NodeJS.Timeout>();
  const PLAYER_DISCONNECT_GRACE_MS = 15_000;
  const EMPTY_ROOM_GRACE_MS = 60_000;

  function extractClientIp(req: http.IncomingMessage): string {
    const headerValue = (name: string): string => {
      const h = req.headers[name];
      if (typeof h === 'string' && h.trim()) return h.split(',')[0].trim();
      if (Array.isArray(h) && h.length > 0) return String(h[0]).split(',')[0].trim();
      return '';
    };
    let raw =
      headerValue('cf-connecting-ip') ||
      headerValue('true-client-ip') ||
      headerValue('x-real-ip') ||
      headerValue('x-forwarded-for') ||
      String(req.socket?.remoteAddress || '');
    raw = raw.trim();
    if (raw.startsWith('[') && raw.includes(']')) {
      raw = raw.slice(1, raw.indexOf(']'));
    }
    if (raw.toLowerCase().startsWith('::ffff:')) {
      raw = raw.slice(7);
    }
    // Strip trailing port on IPv4 (e.g. 203.0.113.5:54321)
    if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(raw)) {
      raw = raw.slice(0, raw.lastIndexOf(':'));
    }
    return raw || '127.0.0.1';
  }

  function isPrivateOrLocalIp(ip: string): boolean {
    const lower = ip.toLowerCase();
    if (!lower || lower === '::1' || lower === '::' || lower === '0.0.0.0' || lower === '127.0.0.1' || lower === 'localhost') {
      return true;
    }
    if (lower.startsWith('10.') || lower.startsWith('192.168.') || lower.startsWith('169.254.')) return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') && lower.includes(':') || lower.startsWith('fd') && lower.includes(':')) {
      return true;
    }
    const match172 = lower.match(/^172\.(\d+)\./);
    if (match172) {
      const second = Number(match172[1]);
      if (second >= 16 && second <= 31) return true;
    }
    return false;
  }

  function getWifiNetworkKey(req: http.IncomingMessage): string {
    const ip = extractClientIp(req);
    if (isPrivateOrLocalIp(ip)) {
      return 'local-wifi';
    }
    const ipv4Parts = ip.split('.');
    if (ipv4Parts.length === 4) {
      return `pub:${ipv4Parts.join('.')}`;
    }
    return `net:${ip}`;
  }

  function isSameWifiNetwork(netA: string, netB: string): boolean {
    return netA === netB || (netA === 'local-wifi' && netB === 'local-wifi');
  }

  function normalizeRoomCode(raw: unknown): string {
    return String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  }

  function formatRoomCode(raw: string): string {
    const clean = normalizeRoomCode(raw);
    if (clean.length === 6) return `${clean.slice(0, 3)}-${clean.slice(3)}`;
    return clean;
  }

  function generateWifiCode(): string {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const digits = '0123456789';
    for (let attempt = 0; attempt < 40; attempt++) {
      let code = '';
      for (let i = 0; i < 3; i++) {
        code += letters[Math.floor(Math.random() * letters.length)];
      }
      for (let i = 0; i < 3; i++) {
        code += digits[Math.floor(Math.random() * digits.length)];
      }
      if (!wifiRooms.has(code)) return code;
    }
    return `CUB${String(Date.now() % 1000).padStart(3, '0')}`;
  }

  function serializeWifiRoom(room: WifiPartyRoom) {
    const playersList = Array.from(room.players.values());
    const guest = playersList.find((p) => p.id !== room.hostId) || null;
    const hostPlayer = room.players.get(room.hostId) || playersList[0];

    const playersRecord: Record<string, WifiPlayerRecord> = {};
    for (const p of playersList) {
      playersRecord[p.id] = p;
    }

    const peerMapsRecord: Record<string, { ownerId: string; ownerName: string; maps: any[] }> = {};
    for (const [pid, entry] of room.peerMaps.entries()) {
      if (room.players.has(pid)) {
        peerMapsRecord[pid] = entry;
      }
    }

    const peerWorldsRecord: Record<string, { ownerId: string; ownerName: string; worlds: any[] }> = {};
    for (const [pid, entry] of room.peerWorlds.entries()) {
      if (room.players.has(pid)) {
        peerWorldsRecord[pid] = entry;
      }
    }

    return {
      id: room.id,
      scope: room.scope,
      originalHostId: room.originalHostId,
      hostId: room.hostId,
      hostName: hostPlayer?.name || room.hostName,
      hostAvatar: hostPlayer?.avatar || room.hostAvatar,
      guestId: guest?.id || null,
      guestName: guest?.name || null,
      guestAvatar: guest?.avatar || null,
      players: playersRecord,
      playerCount: playersList.length,
      maxPlayers: room.maxPlayers,
      discoverable: room.discoverable,
      gameMode: room.gameMode,
      status: room.status,
      roundId: room.roundId,
      mapId: room.mapId,
      mapData: room.mapData,
      worldData: room.worldData,
      worldStageIndex: room.worldStageIndex,
      peerMaps: peerMapsRecord,
      peerWorlds: peerWorldsRecord,
      mapSuggestion: room.mapSuggestion,
      hostPos: hostPlayer?.pos || null,
      guestPos: guest?.pos || null,
      results: room.results,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  function buildDiscoverList(requesterNetKey: string, scopeFilter: 'wifi' | 'online' | 'all' = 'wifi') {
    const list: Array<{
      id: string;
      scope: 'wifi' | 'online';
      hostName: string;
      hostAvatar: Record<string, any>;
      mapTitle: string;
      mapTheme: string;
      worldTitle?: string;
      gameMode: string;
      status: string;
      playerCount: number;
      maxPlayers: number;
      createdAt: string;
    }> = [];
    for (const room of wifiRooms.values()) {
      if (!room.discoverable) continue;
      if (scopeFilter !== 'all' && room.scope !== scopeFilter) continue;
      if (room.scope === 'wifi' && !isSameWifiNetwork(room.networkKey, requesterNetKey)) continue;
      list.push({
        id: room.id,
        scope: room.scope,
        hostName: room.hostName,
        hostAvatar: room.hostAvatar,
        mapTitle: String(room.mapData?.title || 'Untitled Map'),
        mapTheme: String(room.mapData?.theme || 'Grassland'),
        ...(room.worldData?.title ? { worldTitle: String(room.worldData.title) } : {}),
        gameMode: room.gameMode,
        status: room.status,
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        createdAt: room.createdAt,
      });
    }
    return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }

  function sendWsJson(ws: WebSocket | undefined, payload: any) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastToRoom(code: string, payload: any, excludePlayerId?: string) {
    const sockets = roomSockets.get(code);
    if (!sockets) return;
    const raw = JSON.stringify(payload);
    for (const [pid, clientWs] of sockets.entries()) {
      if (excludePlayerId && pid === excludePlayerId) continue;
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(raw);
      }
    }
  }

  function clearPlayerGraceTimer(code: string, playerId: string) {
    const roomTimers = playerGraceTimers.get(code);
    if (!roomTimers) return;
    const t = roomTimers.get(playerId);
    if (t) {
      clearTimeout(t);
      roomTimers.delete(playerId);
    }
    if (roomTimers.size === 0) {
      playerGraceTimers.delete(code);
    }
  }

  function clearEmptyRoomTimer(code: string) {
    const t = emptyRoomTimers.get(code);
    if (t) {
      clearTimeout(t);
      emptyRoomTimers.delete(code);
    }
  }

  function clearAllRoomTimers(code: string) {
    clearEmptyRoomTimer(code);
    const roomTimers = playerGraceTimers.get(code);
    if (roomTimers) {
      for (const t of roomTimers.values()) {
        clearTimeout(t);
      }
      playerGraceTimers.delete(code);
    }
  }

  function attachPlayerSocket(code: string, playerId: string, ws: WebSocket) {
    clearPlayerGraceTimer(code, playerId);
    clearEmptyRoomTimer(code);

    let sockets = roomSockets.get(code);
    if (!sockets) {
      sockets = new Map();
      roomSockets.set(code, sockets);
    }

    const prevWs = sockets.get(playerId);
    if (prevWs && prevWs !== ws) {
      // Detach stale socket BEFORE closing/replacing so its late close event cannot kick the reconnected player
      socketToRoom.delete(prevWs);
      try {
        prevWs.close();
      } catch {}
    }

    sockets.set(playerId, ws);
    socketToRoom.set(ws, { code, playerId });
  }

  function removePlayerImmediately(code: string, playerId: string, explicitLeave: boolean) {
    clearPlayerGraceTimer(code, playerId);
    const room = wifiRooms.get(code);
    if (!room) return;

    const sockets = roomSockets.get(code);
    if (sockets) {
      const s = sockets.get(playerId);
      if (s) {
        socketToRoom.delete(s);
        sockets.delete(playerId);
      }
      if (sockets.size === 0) {
        roomSockets.delete(code);
      }
    }

    room.players.delete(playerId);
    room.peerMaps.delete(playerId);
    room.peerWorlds.delete(playerId);
    if (room.players.size === 0) {
      clearAllRoomTimers(code);
      wifiRooms.delete(code);
      roomSockets.delete(code);
      return;
    }

    if (room.hostId === playerId) {
      // Prefer a currently connected player when transferring host
      const activeIds = new Set(roomSockets.get(code)?.keys() || []);
      const playersList = Array.from(room.players.values());
      const nextHost = playersList.find((p) => activeIds.has(p.id)) || playersList[0];
      if (nextHost) {
        room.hostId = nextHost.id;
        room.hostName = nextHost.name;
        room.hostAvatar = nextHost.avatar;
        if (explicitLeave && room.originalHostId === playerId) {
          room.originalHostId = nextHost.id;
        }
      }
    }
    room.updatedAt = new Date().toISOString();
    broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
  }

  function leaveRoomExplicitly(ws: WebSocket) {
    const meta = socketToRoom.get(ws);
    if (!meta) return;
    socketToRoom.delete(ws);

    const { code, playerId } = meta;
    const sockets = roomSockets.get(code);
    if (sockets && sockets.get(playerId) === ws) {
      sockets.delete(playerId);
    }
    removePlayerImmediately(code, playerId, true);
  }

  function handleUnexpectedDisconnect(ws: WebSocket) {
    const meta = socketToRoom.get(ws);
    if (!meta) return;
    socketToRoom.delete(ws);

    const { code, playerId } = meta;
    const sockets = roomSockets.get(code);
    if (sockets) {
      if (sockets.get(playerId) !== ws) {
        // Player already reconnected on a newer socket; ignore late close of old socket
        return;
      }
      sockets.delete(playerId);
      if (sockets.size === 0) {
        roomSockets.delete(code);
      }
    }

    const room = wifiRooms.get(code);
    if (!room) return;

    const player = room.players.get(playerId);
    if (player) {
      player.disconnectedAt = Date.now();
    }
    room.updatedAt = new Date().toISOString();
    broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });

    const connectedCount = roomSockets.get(code)?.size || 0;
    if (connectedCount === 0) {
      // Nobody is currently online; hold the room and players intact for 60s so everyone can rejoin the exact same party
      clearEmptyRoomTimer(code);
      const emptyTimer = setTimeout(() => {
        emptyRoomTimers.delete(code);
        const currentConnected = roomSockets.get(code)?.size || 0;
        if (currentConnected === 0) {
          clearAllRoomTimers(code);
          wifiRooms.delete(code);
          roomSockets.delete(code);
        }
      }, EMPTY_ROOM_GRACE_MS);
      emptyRoomTimers.set(code, emptyTimer);
      return;
    }

    // Other players are still connected: hold this player's slot & host role for 15s grace before dropping them
    clearPlayerGraceTimer(code, playerId);
    let roomTimers = playerGraceTimers.get(code);
    if (!roomTimers) {
      roomTimers = new Map();
      playerGraceTimers.set(code, roomTimers);
    }
    const graceTimer = setTimeout(() => {
      clearPlayerGraceTimer(code, playerId);
      const activeSock = roomSockets.get(code)?.get(playerId);
      if (activeSock && activeSock.readyState === WebSocket.OPEN) {
        return;
      }
      removePlayerImmediately(code, playerId, false);
    }, PLAYER_DISCONNECT_GRACE_MS);
    roomTimers.set(playerId, graceTimer);
  }

  // HTTP Party Discovery Route (in-memory only, zero cloud storage)
  app.get('/api/wifi-party/discover', (req, res) => {
    const netKey = getWifiNetworkKey(req);
    const scopeParam = req.query.scope === 'online' ? 'online' : req.query.scope === 'all' ? 'all' : 'wifi';
    res.json({ rooms: buildDiscoverList(netKey, scopeParam) });
  });

  // =========================================================================
  // Real-Time Map Collab (Wi-Fi WebSocket + Online WebRTC Signaling, Zero Cloud)
  // =========================================================================
  interface CollabCursorRecord {
    id: string;
    peerId: string;
    creatorId?: string;
    name: string;
    avatar: Record<string, any>;
    x: number;
    y: number;
    tool?: string;
    mode?: 'editing' | 'verifying';
    facing?: 'left' | 'right';
    isDead?: boolean;
    updatedAt: number;
  }

  interface CollabPeerRecord {
    peerId: string;
    creatorId: string;
    name: string;
    avatar: Record<string, any>;
    cursor: CollabCursorRecord | null;
    joinedAt: number;
  }

  interface CollabRoom {
    mapId: string;
    scope: 'wifi' | 'online';
    networkKey: string;
    ownerId: string;
    ownerName: string;
    isShared: boolean;
    linkEditEnabled: boolean;
    collaborators: Array<{ id: string; name: string; avatar?: Record<string, any> }>;
    collaboratorIds: string[];
    title: string;
    description: string;
    difficulty: string;
    theme: string;
    gameMode: string;
    timeLimitSec?: number;
    disableBottomDeathLine: boolean;
    customTheme?: Record<string, any>;
    themeZones?: any[];
    verified: boolean;
    elementsMap: Map<string, any>;
    peers: Map<string, CollabPeerRecord>;
    revision: number;
    updatedByPeerId: string;
    updatedByCreatorId: string;
    updatedByName: string;
    createdAt: string;
    updatedAt: string;
  }

  const collabRooms = new Map<string, CollabRoom>();
  const collabSockets = new Map<string, Map<string, WebSocket>>();
  const collabSocketToRoom = new Map<WebSocket, { mapId: string; peerId: string }>();

  function resolveCollabRoomKey(rawId: string): string {
    const clean = String(rawId || '').trim().replace(/^\/+|\/+$/g, '');
    if (!clean) return '';
    if (collabRooms.has(clean)) return clean;
    const normCode = clean.replace(/^cag-/i, '').toLowerCase();
    for (const key of collabRooms.keys()) {
      if (
        key.toLowerCase() === clean.toLowerCase() ||
        (normCode && key.replace(/^cag-/i, '').toLowerCase() === normCode)
      ) {
        return key;
      }
    }
    return /^cag-/i.test(clean) ? `CAG-${clean.replace(/^cag-/i, '').toUpperCase()}` : clean;
  }

  function mergeCollaboratorList(
    existing: Array<{ id: string; name: string; avatar?: Record<string, any> }>,
    incoming: Array<{ id: string; name: string; avatar?: Record<string, any> }>
  ) {
    const out: Array<{ id: string; name: string; avatar?: Record<string, any> }> = [];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    for (const c of [...existing, ...incoming]) {
      if (!c || !c.name) continue;
      const cleanName = stripEmojis(String(c.name)).trim().slice(0, 32);
      const cleanId = String(c.id || '').trim();
      if (!cleanName) continue;
      const nameKey = cleanName.toLowerCase();
      if ((cleanId && seenIds.has(cleanId)) || seenNames.has(nameKey)) continue;
      out.push({
        id: cleanId || cleanName.toLowerCase().replace(/[^a-z0-9_-]/g, '_'),
        name: cleanName,
        ...(c.avatar && typeof c.avatar === 'object' ? { avatar: c.avatar } : {}),
      });
      if (cleanId) seenIds.add(cleanId);
      seenNames.add(nameKey);
    }
    return out;
  }

  function createOrUpdateCollabRoomFromMap(
    rawMapId: string,
    rawMap: Record<string, any> | null | undefined,
    netKey: string,
    opts?: {
      scope?: 'wifi' | 'online';
      isShared?: boolean;
      linkEditEnabled?: boolean;
      extraCollaborators?: Array<{ id: string; name: string; avatar?: Record<string, any> }>;
      fallbackOwnerId?: string;
      fallbackOwnerName?: string;
    }
  ): CollabRoom {
    const mapId = resolveCollabRoomKey(rawMapId);
    const existing = collabRooms.get(mapId);
    const nowIso = new Date().toISOString();
    const incomingScope: 'wifi' | 'online' | undefined =
      opts?.scope === 'online' ? 'online' : opts?.scope === 'wifi' ? 'wifi' : undefined;

    if (!existing) {
      const elementsMap = new Map<string, any>();
      if (Array.isArray(rawMap?.elements)) {
        for (const el of rawMap.elements) {
          if (el && typeof el.id === 'string' && el.id) {
            elementsMap.set(el.id, el);
          }
        }
      }
      const ownerId = String(
        (rawMap?.authorId && rawMap.authorId !== 'unknown' && rawMap.authorId !== 'imported'
          ? rawMap.authorId
          : opts?.fallbackOwnerId) || 'creator'
      );
      const ownerName =
        stripEmojis(String(rawMap?.authorName || opts?.fallbackOwnerName || 'Creator')).slice(0, 32) ||
        'Creator';
      const initialCollabs = mergeCollaboratorList(
        Array.isArray(rawMap?.collaborators) ? rawMap.collaborators : [{ id: ownerId, name: ownerName }],
        opts?.extraCollaborators || []
      );
      const collabIds = Array.from(
        new Set(
          [
            ...(Array.isArray(rawMap?.collaboratorIds) ? rawMap.collaboratorIds.map(String) : []),
            ...initialCollabs.map((c) => c.id),
            ownerId,
          ].filter(Boolean)
        )
      );
      const room: CollabRoom = {
        mapId,
        scope: incomingScope || 'wifi',
        networkKey: netKey,
        ownerId,
        ownerName,
        isShared: Boolean(
          opts?.isShared ||
            opts?.linkEditEnabled ||
            rawMap?.isSharedCollab ||
            rawMap?.linkEditEnabled ||
            initialCollabs.length > 1
        ),
        linkEditEnabled: Boolean(opts?.linkEditEnabled ?? rawMap?.linkEditEnabled),
        collaborators: initialCollabs,
        collaboratorIds: collabIds,
        title:
          censorMapTitleForDisplay(
            stripEmojis(String(rawMap?.title || 'Untitled Map')).slice(0, 60),
            'Untitled Map'
          ) || 'Untitled Map',
        description: stripEmojis(String(rawMap?.description || '')).slice(0, 240),
        difficulty: String(rawMap?.difficulty || 'Normal'),
        theme: String(rawMap?.theme || 'Grassland'),
        gameMode: String(rawMap?.gameMode || 'classic'),
        ...(rawMap?.timeLimitSec ? { timeLimitSec: Number(rawMap.timeLimitSec) } : {}),
        disableBottomDeathLine: Boolean(rawMap?.disableBottomDeathLine),
        ...(rawMap?.customTheme && typeof rawMap.customTheme === 'object'
          ? { customTheme: rawMap.customTheme }
          : {}),
        ...(Array.isArray(rawMap?.themeZones) ? { themeZones: rawMap.themeZones } : {}),
        verified: Boolean(rawMap?.verified),
        elementsMap,
        peers: new Map(),
        revision: 1,
        updatedByPeerId: '',
        updatedByCreatorId: ownerId,
        updatedByName: ownerName,
        createdAt: String(rawMap?.createdAt || nowIso),
        updatedAt: nowIso,
      };
      collabRooms.set(mapId, room);
      return room;
    }

    if (incomingScope) {
      existing.scope = incomingScope;
    }
    if (opts?.isShared || opts?.linkEditEnabled || rawMap?.linkEditEnabled) {
      existing.isShared = true;
    }
    if (typeof opts?.linkEditEnabled === 'boolean') {
      existing.linkEditEnabled = opts.linkEditEnabled;
    } else if (typeof rawMap?.linkEditEnabled === 'boolean' && rawMap.linkEditEnabled) {
      existing.linkEditEnabled = true;
    }
    if (rawMap && Array.isArray(rawMap.collaborators)) {
      existing.collaborators = mergeCollaboratorList(existing.collaborators, rawMap.collaborators);
    }
    if (opts?.extraCollaborators?.length) {
      existing.collaborators = mergeCollaboratorList(existing.collaborators, opts.extraCollaborators);
    }
    existing.collaboratorIds = Array.from(
      new Set(
        [
          ...existing.collaboratorIds,
          ...(Array.isArray(rawMap?.collaboratorIds) ? rawMap.collaboratorIds.map(String) : []),
          ...existing.collaborators.map((c) => c.id),
          existing.ownerId,
        ].filter(Boolean)
      )
    );
    // If existing room has no elements yet and rawMap has elements, hydrate them
    if (existing.elementsMap.size === 0 && Array.isArray(rawMap?.elements) && rawMap.elements.length > 0) {
      for (const el of rawMap.elements) {
        if (el && typeof el.id === 'string' && el.id) {
          existing.elementsMap.set(el.id, el);
        }
      }
    }
    existing.updatedAt = nowIso;
    return existing;
  }

  function serializeCollabRoom(room: CollabRoom) {
    const cursors: Record<string, CollabCursorRecord> = {};
    const peerIds: string[] = [];
    for (const peer of room.peers.values()) {
      peerIds.push(peer.peerId);
      if (peer.cursor) {
        cursors[peer.peerId] = peer.cursor;
      }
    }
    return {
      mapId: room.mapId,
      scope: room.scope,
      ownerId: room.ownerId,
      ownerName: room.ownerName,
      isShared: room.isShared,
      linkEditEnabled: Boolean(room.linkEditEnabled),
      collaborators: room.collaborators,
      collaboratorIds: room.collaboratorIds,
      title: room.title,
      description: room.description,
      difficulty: room.difficulty,
      theme: room.theme,
      gameMode: room.gameMode,
      ...(room.timeLimitSec ? { timeLimitSec: room.timeLimitSec } : {}),
      disableBottomDeathLine: room.disableBottomDeathLine,
      ...(room.customTheme ? { customTheme: room.customTheme } : {}),
      ...(room.themeZones && room.themeZones.length > 0 ? { themeZones: room.themeZones } : {}),
      verified: room.verified,
      elements: Array.from(room.elementsMap.values()),
      cursors,
      peerIds,
      revision: room.revision,
      updatedById: room.updatedByCreatorId,
      updatedByName: room.updatedByName,
      createdAt: room.createdAt,
      updatedAt: room.updatedAt,
    };
  }

  function serializeCollabRoomAsGameMap(room: CollabRoom) {
    return {
      id: room.mapId,
      title: room.title || 'Shared Map',
      description: room.description || '',
      authorName: room.ownerName || 'Creator',
      authorId: room.ownerId || 'unknown',
      collaborators: room.collaborators,
      collaboratorIds: room.collaboratorIds,
      disableBottomDeathLine: Boolean(room.disableBottomDeathLine),
      isSharedCollab: Boolean(room.isShared),
      linkEditEnabled: Boolean(room.linkEditEnabled),
      elements: Array.from(room.elementsMap.values()),
      verified: Boolean(room.verified),
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: room.difficulty || 'Normal',
      theme: room.theme || 'Grassland',
      gameMode: room.gameMode || 'classic',
      ...(room.timeLimitSec ? { timeLimitSec: room.timeLimitSec } : {}),
      ...(room.customTheme ? { customTheme: room.customTheme } : {}),
      ...(room.themeZones && room.themeZones.length > 0 ? { themeZones: room.themeZones } : {}),
      createdAt: room.createdAt || room.updatedAt || new Date().toISOString(),
    };
  }

  function broadcastToCollabRoom(mapId: string, payload: any, excludePeerId?: string) {
    const sockets = collabSockets.get(mapId);
    if (!sockets) return;
    const raw = JSON.stringify(payload);
    for (const [pid, clientWs] of sockets.entries()) {
      if (excludePeerId && pid === excludePeerId) continue;
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(raw);
      }
    }
  }

  function attachCollabSocket(mapId: string, peerId: string, ws: WebSocket) {
    let sockets = collabSockets.get(mapId);
    if (!sockets) {
      sockets = new Map();
      collabSockets.set(mapId, sockets);
    }
    const prevWs = sockets.get(peerId);
    if (prevWs && prevWs !== ws) {
      collabSocketToRoom.delete(prevWs);
      try {
        prevWs.close();
      } catch {}
    }
    sockets.set(peerId, ws);
    collabSocketToRoom.set(ws, { mapId, peerId });
  }

  function detachCollabSocket(ws: WebSocket) {
    const meta = collabSocketToRoom.get(ws);
    if (!meta) return;
    collabSocketToRoom.delete(ws);

    const { mapId, peerId } = meta;
    const sockets = collabSockets.get(mapId);
    if (sockets) {
      if (sockets.get(peerId) !== ws) {
        return;
      }
      sockets.delete(peerId);
      if (sockets.size === 0) {
        collabSockets.delete(mapId);
      }
    }

    const room = collabRooms.get(mapId);
    if (room && room.peers.has(peerId)) {
      room.peers.delete(peerId);
      broadcastToCollabRoom(mapId, {
        type: 'cursor_remove',
        mapId,
        peerId,
        peerIds: Array.from(room.peers.keys()),
      });
    }
  }

  function applyCollabOpToRoom(
    room: CollabRoom,
    op: any,
    peerId: string,
    creatorId: string,
    creatorName: string
  ): boolean {
    if (!op || typeof op !== 'object' || typeof op.kind !== 'string') return false;
    const nowIso = new Date().toISOString();

    if (op.kind === 'upsert_elements' && Array.isArray(op.elements)) {
      for (const el of op.elements) {
        if (!el || typeof el.id !== 'string' || !el.id) continue;
        if (el.type === 'spawn') {
          for (const [existingId, existingEl] of room.elementsMap.entries()) {
            if (existingId !== el.id && existingEl?.type === 'spawn') {
              room.elementsMap.delete(existingId);
            }
          }
        }
        room.elementsMap.set(el.id, el);
      }
      room.verified = false;
    } else if (op.kind === 'delete_elements' && Array.isArray(op.elementIds)) {
      for (const elId of op.elementIds) {
        if (typeof elId === 'string' && elId) {
          room.elementsMap.delete(elId);
        }
      }
      room.verified = false;
    } else if (op.kind === 'update_meta' && op.patch && typeof op.patch === 'object') {
      const p = op.patch;
      if (typeof p.title === 'string') {
        room.title = censorMapTitleForDisplay(stripEmojis(p.title).slice(0, 60), 'Untitled Map');
      }
      if (typeof p.description === 'string') room.description = stripEmojis(p.description).slice(0, 240);
      if (typeof p.difficulty === 'string') room.difficulty = p.difficulty;
      if (typeof p.theme === 'string') room.theme = p.theme;
      if (typeof p.gameMode === 'string') room.gameMode = p.gameMode;
      if (p.timeLimitSec !== undefined) room.timeLimitSec = p.timeLimitSec ? Number(p.timeLimitSec) : undefined;
      if (typeof p.disableBottomDeathLine === 'boolean') {
        room.disableBottomDeathLine = p.disableBottomDeathLine;
      }
      if ('customTheme' in p) {
        room.customTheme = p.customTheme && typeof p.customTheme === 'object' ? p.customTheme : undefined;
      }
      if ('themeZones' in p) {
        room.themeZones = Array.isArray(p.themeZones) ? p.themeZones : undefined;
      }
      if (typeof p.verified === 'boolean') room.verified = p.verified;
      if (typeof p.isSharedCollab === 'boolean' && p.isSharedCollab) room.isShared = true;
      if (typeof p.linkEditEnabled === 'boolean') {
        room.linkEditEnabled = p.linkEditEnabled;
        if (p.linkEditEnabled) room.isShared = true;
      }
      if (Array.isArray(p.collaborators)) {
        room.collaborators = mergeCollaboratorList(room.collaborators, p.collaborators);
      }
      if (Array.isArray(p.collaboratorIds)) {
        room.collaboratorIds = Array.from(
          new Set([...room.collaboratorIds, ...p.collaboratorIds.map(String)].filter(Boolean))
        );
      }
    } else if (op.kind === 'sync_full' && op.map && typeof op.map === 'object') {
      const m = op.map;
      if (Array.isArray(m.elements)) {
        room.elementsMap.clear();
        for (const el of m.elements) {
          if (el && typeof el.id === 'string' && el.id) {
            room.elementsMap.set(el.id, el);
          }
        }
      }
      if (typeof m.title === 'string') {
        room.title = censorMapTitleForDisplay(stripEmojis(m.title).slice(0, 60), 'Untitled Map');
      }
      if (typeof m.description === 'string') room.description = stripEmojis(m.description).slice(0, 240);
      if (typeof m.difficulty === 'string') room.difficulty = m.difficulty;
      if (typeof m.theme === 'string') room.theme = m.theme;
      if (typeof m.gameMode === 'string') room.gameMode = m.gameMode;
      if (m.timeLimitSec !== undefined) room.timeLimitSec = m.timeLimitSec ? Number(m.timeLimitSec) : undefined;
      if (typeof m.disableBottomDeathLine === 'boolean') {
        room.disableBottomDeathLine = m.disableBottomDeathLine;
      }
      if ('customTheme' in m) {
        room.customTheme = m.customTheme && typeof m.customTheme === 'object' ? m.customTheme : undefined;
      }
      if ('themeZones' in m) {
        room.themeZones = Array.isArray(m.themeZones) ? m.themeZones : undefined;
      }
      if (typeof m.verified === 'boolean') room.verified = m.verified;
    } else {
      return false;
    }

    room.revision += 1;
    room.updatedByPeerId = peerId;
    room.updatedByCreatorId = creatorId;
    room.updatedByName = creatorName;
    room.updatedAt = nowIso;
    return true;
  }

  app.post('/api/map-collab/share', (req, res) => {
    const netKey = getWifiNetworkKey(req);
    const { map, ownerAvatar, targetUser, scope } = req.body || {};
    const mapId = String(map?.id || '').trim();
    if (!mapId) {
      res.status(400).json({ error: 'Missing map ID' });
      return;
    }

    const ownerName =
      stripEmojis(String(map?.authorName || ownerAvatar?.name || 'Creator')).slice(0, 32) || 'Creator';
    const ownerId = String(
      (map?.authorId && map.authorId !== 'unknown' && map.authorId !== 'imported'
        ? map.authorId
        : ownerAvatar?.id) || 'creator'
    );

    const extraCollabs: Array<{ id: string; name: string; avatar?: Record<string, any> }> = [
      { id: ownerId, name: ownerName, ...(ownerAvatar ? { avatar: ownerAvatar } : {}) },
    ];
    if (targetUser && targetUser.name) {
      extraCollabs.push({
        id: String(targetUser.id || targetUser.name.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_')),
        name: stripEmojis(String(targetUser.name)).slice(0, 32),
        ...(targetUser.avatar ? { avatar: targetUser.avatar } : {}),
      });
    }

    const room = createOrUpdateCollabRoomFromMap(mapId, map, netKey, {
      scope: scope === 'online' ? 'online' : scope === 'wifi' ? 'wifi' : undefined,
      isShared: true,
      ...(typeof map?.linkEditEnabled === 'boolean' ? { linkEditEnabled: map.linkEditEnabled } : {}),
      extraCollaborators: extraCollabs,
      fallbackOwnerId: ownerId,
      fallbackOwnerName: ownerName,
    });
    room.revision += 1;
    room.updatedAt = new Date().toISOString();

    broadcastToCollabRoom(room.mapId, {
      type: 'collab_state',
      session: serializeCollabRoom(room),
    });

    res.json({
      ok: true,
      collaborators: room.collaborators,
      collaboratorIds: room.collaboratorIds,
      session: serializeCollabRoom(room),
    });
  });

  app.get('/api/map-collab/shared', (req, res) => {
    const username = String(req.query.username || '').trim().toLowerCase();
    const userId = String(req.query.userId || '').trim();
    const maps: any[] = [];

    for (const room of collabRooms.values()) {
      if (!room.isShared) continue;
      const matchesId =
        Boolean(userId) &&
        (room.ownerId === userId || room.collaboratorIds.includes(userId));
      const matchesName =
        Boolean(username) &&
        (room.ownerName.trim().toLowerCase() === username ||
          room.collaborators.some((c) => c.name.trim().toLowerCase() === username));
      if (matchesId || matchesName) {
        maps.push(serializeCollabRoomAsGameMap(room));
      }
    }

    maps.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ maps });
  });

  function findCollabRoomKey(rawId: string): string | null {
    const clean = String(rawId || '').trim().replace(/^\/+|\/+$/g, '');
    if (!clean) return null;
    if (collabRooms.has(clean)) return clean;
    const normCode = clean.replace(/^cag-/i, '').toLowerCase();
    for (const key of collabRooms.keys()) {
      if (
        key.toLowerCase() === clean.toLowerCase() ||
        (normCode && key.replace(/^cag-/i, '').toLowerCase() === normCode)
      ) {
        return key;
      }
    }
    return null;
  }

  app.get('/api/map-collab/room/:mapId', (req, res) => {
    const resolvedKey = findCollabRoomKey(String(req.params.mapId || ''));
    const room = resolvedKey ? collabRooms.get(resolvedKey) : undefined;
    if (!room) {
      res.status(404).json({ error: 'Collab room not found' });
      return;
    }
    res.json({
      session: serializeCollabRoom(room),
      map: serializeCollabRoomAsGameMap(room),
    });
  });

  app.delete('/api/map-collab/room/:mapId', (req, res) => {
    const rawId = String(req.params.mapId || '').trim();
    const resolvedKey = findCollabRoomKey(rawId) || rawId;
    collabRooms.delete(resolvedKey);
    collabSockets.delete(resolvedKey);
    res.json({ ok: true });
  });

  // =========================================================================
  // Email Verification, Password Recovery & One-Time Sign-In Code Routes
  // =========================================================================
  type EmailCodePurpose = 'verify_email' | 'reset_password' | 'login_otp';
  interface StoredEmailCodeEntry {
    salt: string;
    codeHash: string;
    email: string;
    usernameLower: string;
    purpose: EmailCodePurpose;
    expiresAt: number;
    attempts: number;
    lastSentAt: number;
  }

  const emailOtpStore = new Map<string, StoredEmailCodeEntry>();
  const EMAIL_CODE_TTL_MS = 10 * 60 * 1000;
  const EMAIL_CODE_MAX_ATTEMPTS = 5;
  const EMAIL_CODE_COOLDOWN_MS = 20 * 1000;

  function hashEmailOtp(salt: string, code: string): string {
    return crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
  }

  function normalizeEmailCodePurpose(raw: unknown): EmailCodePurpose {
    const val = String(raw || '').trim().toLowerCase();
    if (val === 'reset_password' || val === 'password_reset') return 'reset_password';
    if (val === 'login_otp' || val === 'login_code') return 'login_otp';
    return 'verify_email';
  }

  function buildEmailOtpKey(purpose: EmailCodePurpose, email: string): string {
    return `${purpose}:${email}`;
  }

  function parseProviderErrorMessage(rawText: string): string {
    if (!rawText) return '';
    try {
      const parsed = JSON.parse(rawText) as { message?: unknown; error?: unknown };
      if (typeof parsed?.message === 'string' && parsed.message.trim()) {
        return parsed.message.trim();
      }
      if (typeof parsed?.error === 'string' && parsed.error.trim()) {
        return parsed.error.trim();
      }
    } catch {
      // Plain text body
    }
    return rawText.trim().slice(0, 240);
  }

  function escapeHtml(raw: string): string {
    return String(raw || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function dispatchVerificationEmail(
    toEmail: string,
    code: string,
    purpose: EmailCodePurpose,
    username?: string
  ): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const brevoKey = (process.env.BREVO_API_KEY || '').trim();
    const webhookUrl = (process.env.EMAIL_WEBHOOK_URL || '').trim();
    const fromAddr = (process.env.EMAIL_FROM || 'Cubio <noreply@cubioplay.com>').trim();

    const safeUser = stripEmojis(String(username || '')).trim().slice(0, 32) || 'Player';
    const subject =
      purpose === 'verify_email'
        ? `Verify ${toEmail} for Cubio account ${safeUser}`
        : purpose === 'reset_password'
        ? 'Your Cubio password recovery verification code'
        : 'Your Cubio sign-in verification code';

    const verifyBannerLine =
      purpose === 'verify_email'
        ? `The Account ${safeUser} would like to make ${toEmail} the verification email.`
        : purpose === 'reset_password'
        ? `Account ${safeUser} requested a password reset code.`
        : `Account ${safeUser} requested a one-time sign-in code.`;

    const textBody = [
      verifyBannerLine,
      '',
      `Your Cubio verification code is ${code}`,
      '',
      'This code expires in 10 minutes. Never share this code with anyone.',
      'https://cubioplay.com',
    ].join('\n');

    const htmlUser = escapeHtml(safeUser);
    const htmlEmail = escapeHtml(toEmail);
    const htmlCode = escapeHtml(code);
    const htmlSubject = escapeHtml(subject);
    const htmlBanner =
      purpose === 'verify_email'
        ? `The Account <strong>${htmlUser}</strong> would like to make <strong>${htmlEmail}</strong> the verification email.`
        : purpose === 'reset_password'
        ? `Use this code to reset the password for Cubio account <strong>${htmlUser}</strong>.`
        : `Use this code to sign in to Cubio account <strong>${htmlUser}</strong>.`;

    const htmlBody = `
      <div style="margin:0;padding:28px 16px;background:linear-gradient(135deg,#fff3e4 0%,#ffd2a6 52%,#ffedd5 100%);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#291002;">
        <div style="max-width:500px;margin:0 auto;padding:28px;border-radius:26px;background:rgba(255,255,255,0.78);border:1px solid rgba(255,255,255,0.92);box-shadow:0 20px 45px rgba(154,52,18,0.14);">
          <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px 0;">
            <tr>
              <td style="vertical-align:middle;padding-right:12px;">
                <div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,#fb923c,#ea580c);border:2px solid rgba(255,255,255,0.9);box-shadow:0 6px 14px rgba(234,88,12,0.28);text-align:center;line-height:40px;">
                  <span style="display:inline-block;width:5px;height:8px;background:#ffffff;border-radius:3px;margin:0 2px;vertical-align:middle;"></span>
                  <span style="display:inline-block;width:5px;height:8px;background:#ffffff;border-radius:3px;margin:0 2px;vertical-align:middle;"></span>
                </div>
              </td>
              <td style="vertical-align:middle;">
                <div style="font-size:20px;font-weight:900;letter-spacing:-0.02em;color:#431407;line-height:1.1;">Cubio</div>
                <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#c2410c;">${htmlSubject}</div>
              </td>
            </tr>
          </table>

          <div style="margin:0 0 18px 0;padding:14px 16px;border-radius:16px;background:rgba(255,237,213,0.75);border:1px solid rgba(251,146,60,0.45);font-size:14px;line-height:1.55;color:#431407;">
            ${htmlBanner}
          </div>

          <div style="font-size:13px;font-weight:800;color:#7c2d12;margin:0 0 8px 0;text-align:center;">
            Your Cubio verification code is
          </div>

          <div style="font-size:34px;font-weight:900;letter-spacing:10px;padding:18px 14px;text-align:center;background:linear-gradient(135deg,rgba(255,255,255,0.92),rgba(255,237,213,0.88));border:1px solid rgba(249,115,22,0.4);border-radius:18px;color:#ea580c;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;box-shadow:inset 0 1px 0 rgba(255,255,255,0.9);">
            ${htmlCode}
          </div>

          <p style="margin:18px 0 0 0;color:#7c2d12;font-size:12px;line-height:1.5;text-align:center;opacity:0.85;">
            This code expires in 10 minutes. Never share it with anyone.
            <br />
            <a href="https://cubioplay.com" style="color:#ea580c;font-weight:800;text-decoration:none;">cubioplay.com</a>
          </p>
        </div>
      </div>
    `;

    if (resendKey) {
      const sendViaResend = async (sender: string) => {
        const resp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: sender,
            to: [toEmail],
            subject,
            text: textBody,
            html: htmlBody,
          }),
        });
        if (resp.ok) {
          return { ok: true as const };
        }
        const errBody = await resp.text().catch(() => '');
        return {
          ok: false as const,
          httpStatus: resp.status,
          message: parseProviderErrorMessage(errBody),
        };
      };

      try {
        let attempt = await sendViaResend(fromAddr);
        if (attempt.ok) return { ok: true };

        const lowerErr = attempt.message.toLowerCase();
        const isUnverifiedDomain =
          (attempt.httpStatus === 403 || attempt.httpStatus === 422) &&
          (lowerErr.includes('not verified') || lowerErr.includes('verify your domain')) &&
          !fromAddr.toLowerCase().includes('onboarding@resend.dev');

        if (isUnverifiedDomain) {
          attempt = await sendViaResend('Cubio <onboarding@resend.dev>');
          if (attempt.ok) return { ok: true };
        }

        const retryLower = attempt.message.toLowerCase();
        if (
          attempt.httpStatus === 403 &&
          retryLower.includes('only send testing emails to your own email address')
        ) {
          return {
            ok: false,
            status: 403,
            error:
              'Resend is in testing mode because cubioplay.com is not verified on resend.com/domains yet. Until cubioplay.com is verified, Resend only sends codes to your Resend account email.',
          };
        }

        return {
          ok: false,
          status: 502,
          error: attempt.message
            ? `Email service error (${attempt.httpStatus}): ${attempt.message}`
            : `Email delivery provider returned HTTP ${attempt.httpStatus}.`,
        };
      } catch (err: any) {
        return {
          ok: false,
          status: 502,
          error: err?.message || 'Failed to reach Resend email service.',
        };
      }
    }

    if (brevoKey) {
      try {
        const emailMatch = fromAddr.match(/<([^>]+)>/);
        const senderEmail = emailMatch ? emailMatch[1].trim() : fromAddr;
        const senderName = emailMatch ? fromAddr.replace(/<[^>]+>/, '').trim() || 'Cubio' : 'Cubio';
        const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'api-key': brevoKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            sender: { name: senderName, email: senderEmail },
            to: [{ email: toEmail }],
            subject,
            textContent: textBody,
            htmlContent: htmlBody,
          }),
        });
        if (resp.ok) return { ok: true };
        const errBody = await resp.text().catch(() => '');
        const msg = parseProviderErrorMessage(errBody);
        return {
          ok: false,
          status: 502,
          error: msg
            ? `Brevo email delivery failed (${resp.status}): ${msg}`
            : `Brevo email delivery failed (${resp.status}).`,
        };
      } catch (err: any) {
        return {
          ok: false,
          status: 502,
          error: err?.message || 'Failed to reach Brevo email service.',
        };
      }
    }

    if (webhookUrl) {
      try {
        const parsed = new URL(webhookUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          return { ok: false, status: 500, error: 'Invalid EMAIL_WEBHOOK_URL protocol.' };
        }
        const hostLower = parsed.hostname.toLowerCase();
        if (
          hostLower === 'localhost' ||
          hostLower === '127.0.0.1' ||
          hostLower === '::1' ||
          hostLower === '169.254.169.254' ||
          hostLower.startsWith('10.') ||
          hostLower.startsWith('192.168.')
        ) {
          return { ok: false, status: 500, error: 'Blocked private EMAIL_WEBHOOK_URL host.' };
        }
        const resp = await fetch(parsed.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: fromAddr,
            to: toEmail,
            subject,
            text: textBody,
            html: htmlBody,
            purpose,
          }),
        });
        if (resp.ok) return { ok: true };
        return {
          ok: false,
          status: 502,
          error: `Email webhook returned HTTP ${resp.status}.`,
        };
      } catch (err: any) {
        return {
          ok: false,
          status: 502,
          error: err?.message || 'Failed to invoke email webhook.',
        };
      }
    }

    return {
      ok: false,
      status: 503,
      error:
        'Email delivery is not configured on the server yet. Add RESEND_API_KEY, BREVO_API_KEY, or EMAIL_WEBHOOK_URL in Settings -> Secrets.',
    };
  }

  const allowedAuthOrigins = new Set([
    'https://cubioplay.com',
    'https://www.cubioplay.com',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  try {
    allowedAuthOrigins.add(getExpectedOrigin());
  } catch {}

  app.use('/api/auth', (req, res, next) => {
    const origin = String(req.headers.origin || '').trim();
    if (origin && (allowedAuthOrigins.has(origin) || isAllowedNovaIdRequestOrigin(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.post('/api/auth/request-email-code', async (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const rawUsername = String(req.body?.username || '').trim();
    const purpose = normalizeEmailCodePurpose(req.body?.purpose);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const usernameLower = rawUsername.toLowerCase();
    const key = buildEmailOtpKey(purpose, rawEmail);
    const existing = emailOtpStore.get(key);
    const now = Date.now();
    if (existing && now - existing.lastSentAt < EMAIL_CODE_COOLDOWN_MS) {
      const waitSec = Math.ceil((EMAIL_CODE_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({ error: `Please wait ${waitSec}s before requesting another code.` });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(16).toString('hex');
    const codeHash = hashEmailOtp(salt, code);

    const delivery = await dispatchVerificationEmail(rawEmail, code, purpose, rawUsername);
    if (!delivery.ok) {
      res.status(delivery.status).json({ error: delivery.error });
      return;
    }

    emailOtpStore.set(key, {
      salt,
      codeHash,
      email: rawEmail,
      usernameLower,
      purpose,
      expiresAt: now + EMAIL_CODE_TTL_MS,
      attempts: 0,
      lastSentAt: now,
    });

    // Clean up expired entries opportunistically
    for (const [k, entry] of emailOtpStore.entries()) {
      if (entry.expiresAt < now) {
        emailOtpStore.delete(k);
      }
    }

    res.json({ ok: true, expiresInSeconds: Math.round(EMAIL_CODE_TTL_MS / 1000) });
  });

  app.post('/api/auth/verify-email-code', (req, res) => {
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const rawCode = String(req.body?.code || '').trim().replace(/\s+/g, '');
    const purpose = normalizeEmailCodePurpose(req.body?.purpose);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      res.status(400).json({ error: 'Invalid email address.' });
      return;
    }
    if (!/^\d{6}$/.test(rawCode)) {
      res.status(400).json({ error: 'Enter the 6-digit verification code.' });
      return;
    }

    const key = buildEmailOtpKey(purpose, rawEmail);
    const entry = emailOtpStore.get(key);
    if (!entry) {
      res.status(400).json({ error: 'No active verification code found. Please request a new code.' });
      return;
    }
    if (Date.now() > entry.expiresAt) {
      emailOtpStore.delete(key);
      res.status(400).json({ error: 'That verification code has expired. Please request a new one.' });
      return;
    }
    if (entry.attempts >= EMAIL_CODE_MAX_ATTEMPTS) {
      emailOtpStore.delete(key);
      res.status(429).json({ error: 'Too many incorrect attempts. Please request a new code.' });
      return;
    }

    const candidateHash = hashEmailOtp(entry.salt, rawCode);
    const matches = crypto.timingSafeEqual(
      Buffer.from(candidateHash, 'hex'),
      Buffer.from(entry.codeHash, 'hex')
    );

    if (!matches) {
      entry.attempts += 1;
      const remaining = Math.max(0, EMAIL_CODE_MAX_ATTEMPTS - entry.attempts);
      res.status(400).json({
        error: remaining > 0
          ? `Incorrect code (${remaining} attempt${remaining === 1 ? '' : 's'} remaining).`
          : 'Too many incorrect attempts. Please request a new code.',
      });
      if (remaining <= 0) emailOtpStore.delete(key);
      return;
    }

    emailOtpStore.delete(key);
    res.json({ ok: true, email: rawEmail, purpose });
  });

  // NovaID domain verification file (extensionless /NOVAID returning ONLY the 16-letter token)
  app.get('/NOVAID', (_req, res) => {
    const token = resolveNovaIdVerificationToken(__dirname);
    if (!token) {
      res.status(404).type('text/plain; charset=utf-8').send('NovaID verification token not configured.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).type('text/plain; charset=utf-8').send(token);
  });

  // Generate NovaID authorize URL and bind single-use CSRF state + HttpOnly nonce cookie
  app.get('/api/auth/novaid/url', (req, res) => {
    const requestOrigin =
      typeof req.headers.origin === 'string' && req.headers.origin.trim()
        ? req.headers.origin.trim()
        : req.headers.host
          ? `${req.protocol}://${req.headers.host}`
          : undefined;
    const { url, nonce } = createNovaIdAuthorizeState(requestOrigin);
    res.cookie(NOVAID_STATE_COOKIE_NAME, nonce, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/novaid-callback',
      maxAge: 10 * 60 * 1000,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ url });
  });

  // NovaID OAuth callback handler: verify state, novaid_issued_at, and signed grant via NovaID API
  app.get(['/auth/novaid-callback', '/auth/novaid-callback/'], async (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieNonce = cookies[NOVAID_STATE_COOKIE_NAME];
    const clientStateCookie = cookies[NOVAID_CLIENT_STATE_COOKIE_NAME];
    res.clearCookie(NOVAID_STATE_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/novaid-callback',
    });
    res.clearCookie(NOVAID_CLIENT_STATE_COOKIE_NAME, {
      secure: true,
      sameSite: 'none',
      path: '/',
    });

    const errorParam = typeof req.query['error'] === 'string' ? req.query['error'].trim() : '';
    const errorDesc =
      typeof req.query['error_description'] === 'string'
        ? req.query['error_description'].trim()
        : '';
    if (errorParam) {
      res
        .status(400)
        .type('html')
        .send(
          renderNovaIdCallbackHtml({
            success: false,
            errorMessage: errorDesc || `NovaID sign-in was cancelled (${errorParam}).`,
          })
        );
      return;
    }

    const incomingState = typeof req.query['state'] === 'string' ? req.query['state'].trim() : '';
    const stateCheck = verifyNovaIdCallbackState({
      incomingState,
      serverNonceCookie: cookieNonce,
      clientStateCookie,
    });
    if (!stateCheck.valid) {
      res
        .status(400)
        .type('html')
        .send(
          renderNovaIdCallbackHtml({
            success: false,
            errorMessage: stateCheck.reason,
          })
        );
      return;
    }

    const grantId =
      typeof req.query['novaid_grant'] === 'string' ? req.query['novaid_grant'].trim() : '';
    const username =
      typeof req.query['novaid_user'] === 'string' ? req.query['novaid_user'].trim() : '';
    const signature =
      typeof req.query['novaid_sig'] === 'string' ? req.query['novaid_sig'].trim() : '';
    const issuedAt =
      typeof req.query['novaid_issued_at'] === 'string'
        ? req.query['novaid_issued_at'].trim()
        : typeof req.query['issuedAt'] === 'string'
          ? req.query['issuedAt'].trim()
          : undefined;
    const scopes =
      typeof req.query['scopes'] === 'string'
        ? req.query['scopes'].trim()
        : typeof req.query['novaid_scopes'] === 'string'
          ? req.query['novaid_scopes'].trim()
          : undefined;
    const displayName =
      typeof req.query['displayName'] === 'string'
        ? req.query['displayName'].trim()
        : typeof req.query['novaid_display_name'] === 'string'
          ? req.query['novaid_display_name'].trim()
          : undefined;

    if (!grantId || !username || !signature) {
      res
        .status(400)
        .type('html')
        .send(
          renderNovaIdCallbackHtml({
            success: false,
            errorMessage: 'NovaID callback is missing required grant parameters.',
          })
        );
      return;
    }

    if (issuedAt && !/^\d+$/.test(issuedAt)) {
      res
        .status(400)
        .type('html')
        .send(
          renderNovaIdCallbackHtml({
            success: false,
            errorMessage: 'Invalid NovaID timestamp parameter.',
          })
        );
      return;
    }

    const verified = await verifyNovaIdGrantWithUpstream({
      grantId,
      username,
      signature,
      appUrl: stateCheck.appUrl,
      issuedAt,
      scopes,
      displayName,
    });

    if (!verified.ok) {
      res
        .status(400)
        .type('html')
        .send(
          renderNovaIdCallbackHtml({
            success: false,
            errorMessage: verified.error,
          })
        );
      return;
    }

    const sessionId = saveNovaIdSession(verified.user);
    res.cookie(NOVAID_SESSION_COOKIE_NAME, sessionId, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    const exchangeCode = createNovaIdExchangeCode(verified.user);
    res.setHeader('Cache-Control', 'no-store');
    res
      .status(200)
      .type('html')
      .send(
        renderNovaIdCallbackHtml({
          success: true,
          code: exchangeCode,
          state: incomingState,
        })
      );
  });

  // Exchange short-lived single-use code for verified NovaID user profile (strict origin enforcement)
  app.post('/api/auth/novaid/exchange', (req, res) => {
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (!isAllowedNovaIdRequestOrigin(originHeader)) {
      res.status(403).json({ error: 'Origin not allowed.' });
      return;
    }

    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code) {
      res.status(400).json({ error: 'Missing exchange code.' });
      return;
    }

    const user = consumeNovaIdExchangeCode(code);
    if (!user) {
      res.status(400).json({ error: 'Invalid or expired NovaID exchange code.' });
      return;
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, user });
  });

  // Check active server-side NovaID session cookie
  app.get('/api/auth/novaid/status', (req, res) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const sessionId = cookies[NOVAID_SESSION_COOKIE_NAME];
    const user = getNovaIdSession(sessionId);
    res.setHeader('Cache-Control', 'no-store');
    if (!user) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({ authenticated: true, user });
  });

  // Poll NovaID approval status for a requestId and verify signature server-side once approved
  app.get('/api/auth/novaid/poll', async (req, res) => {
    const requestId = typeof req.query['requestId'] === 'string' ? req.query['requestId'].trim() : '';
    if (!/^[A-Za-z0-9_-]{12,128}$/.test(requestId)) {
      res.status(400).json({ status: 'error', error: 'Invalid NovaID requestId.' });
      return;
    }

    const result = await pollNovaIdRequestStatus(requestId);
    res.setHeader('Cache-Control', 'no-store');
    if (result.status === 'approved') {
      const sessionId = saveNovaIdSession(result.user);
      res.cookie(NOVAID_SESSION_COOKIE_NAME, sessionId, {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.json({ status: 'approved', user: result.user });
      return;
    }

    if (result.status === 'denied') {
      res.json({ status: 'denied' });
      return;
    }

    if (result.status === 'error') {
      res.status(400).json({ status: 'error', error: result.error });
      return;
    }

    res.json({ status: 'pending' });
  });

  // Clear NovaID server session and cookie (strict origin enforcement)
  app.post('/api/auth/novaid/logout', (req, res) => {
    const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (!isAllowedNovaIdRequestOrigin(originHeader)) {
      res.status(403).json({ error: 'Origin not allowed.' });
      return;
    }

    const cookies = parseCookieHeader(req.headers.cookie);
    const sessionId = cookies[NOVAID_SESSION_COOKIE_NAME];
    deleteNovaIdSession(sessionId);
    res.clearCookie(NOVAID_SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
    });
    res.json({ ok: true });
  });

  const getDailyMapDeps = (): DailyMapGeneratorDeps => ({
    getDb: getServerFirestoreDb,
    loadCommunityCorpus,
    selectCommunityTrainingExamples,
    requestLevelFromProvider,
    sanitizeGeneratedMap,
    sanitizeAiCustomTheme,
    isAiConfigured: () => isProviderConfigured('gameai'),
  });

  app.get('/api/daily-map/today', async (_req, res) => {
    try {
      const todayKey = getTodayDailyDayKey();
      const result = await ensureDailyMapForDay(todayKey, getDailyMapDeps());
      res.json(result);
    } catch (err: any) {
      console.error('[daily-map] /api/daily-map/today failed:', err?.message || err);
      res.status(500).json({ error: 'Could not load today daily level.' });
    }
  });

  app.get('/api/daily-map/history', async (req, res) => {
    try {
      const maxEntries = Number(req.query.limit || 14);
      const db = getServerFirestoreDb();
      const todayKey = getTodayDailyDayKey();
      await ensureDailyMapForDay(todayKey, getDailyMapDeps()).catch(() => undefined);
      const entries = await listDailyMapHistory(db, maxEntries);
      res.json({ todayKey, entries });
    } catch (err: any) {
      console.error('[daily-map] /api/daily-map/history failed:', err?.message || err);
      res.status(500).json({ error: 'Could not load daily level history.' });
    }
  });

  app.post('/api/daily-map/verify-today', async (_req, res) => {
    try {
      const db = getServerFirestoreDb();
      const todayKey = getTodayDailyDayKey();
      await ensureDailyMapForDay(todayKey, getDailyMapDeps()).catch(() => undefined);
      const verified = await verifyExistingDailyMap(todayKey, db);
      if (!verified) {
        return res.status(404).json({ error: 'Today daily level not found.' });
      }
      res.json(verified);
    } catch (err: any) {
      console.error('[daily-map] /api/daily-map/verify-today failed:', err?.message || err);
      res.status(500).json({ error: 'Could not verify today daily level with Cubio.AI.' });
    }
  });

  // CTAT (Cubio to Android Translation) backend runner & artifact downloads
  registerCtatRoutes(app, __dirname);

  // CTCT (Cubio to Computer Translation) backend runner & desktop downloads
  registerCtctRoutes(app, __dirname);

  // Monitor Linux CLI installer & passwordless Bearer-token API
  registerMonitorCliRoutes(app, getServerFirestoreDb);

  // Anti-embedding: only /embed/{map code} may be shown inside someone else's site.
  // (Enforced in production only, because dev previews such as AI Studio live inside an iframe.)
  if (process.env.NODE_ENV === 'production') {
    app.use((req, res, next) => {
      if (/^\/embed\//i.test(req.path)) {
        res.setHeader('Content-Security-Policy', 'frame-ancestors *');
        res.removeHeader('X-Frame-Options');
      } else {
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
      }
      next();
    });
  }

  // Mount Vite in development or serve built static files in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  const setPackageHeaders = (res: express.Response, filePath: string) => {
    const low = filePath.toLowerCase();
    if (low.endsWith('.apk')) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
    } else if (low.endsWith('.aab')) {
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
    } else if (low.endsWith('.zip')) {
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    } else if (low.endsWith('.tar.gz')) {
      res.setHeader('Content-Type', 'application/gzip');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
  };

  if (!isProd || !fs.existsSync(distDir)) {
    const publicDownloadsDir = path.resolve(__dirname, 'public', 'downloads');
    app.use('/downloads', express.static(publicDownloadsDir, { setHeaders: setPackageHeaders }));
    app.get('/api/*', (_req, res) => {
      res.status(404).json({ ok: false, error: 'API route not found.' });
    });
    app.get(/\.(apk|aab|zip|tar\.gz)$/i, (_req, res) => {
      res.status(404).type('text/plain').send('Downloadable package not found.');
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.get('/version.json', (_req, res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'version.json'));
    });
    app.use(express.static(distDir, { setHeaders: setPackageHeaders }));
    app.get('/api/*', (_req, res) => {
      res.status(404).json({ ok: false, error: 'API route not found.' });
    });
    app.get(/\.(apk|aab|zip|tar\.gz)$/i, (_req, res) => {
      res.status(404).type('text/plain').send('Downloadable package not found.');
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wifiWss = new WebSocketServer({ noServer: true });
  const collabWss = new WebSocketServer({ noServer: true });
  const survivalWss = new WebSocketServer({ noServer: true });
  const marketWss = new WebSocketServer({ noServer: true });
  const serversWss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 * 1024 });
  const wsAliveMap = new WeakMap<WebSocket, boolean>();

  const wsHeartbeatInterval = setInterval(() => {
    for (const client of wifiWss.clients) {
      if (wsAliveMap.get(client) === false) {
        try {
          client.terminate();
        } catch {}
        continue;
      }
      wsAliveMap.set(client, false);
      try {
        client.ping();
      } catch {}
    }
    for (const client of collabWss.clients) {
      if (wsAliveMap.get(client) === false) {
        try {
          client.terminate();
        } catch {}
        continue;
      }
      wsAliveMap.set(client, false);
      try {
        client.ping();
      } catch {}
    }
    for (const client of survivalWss.clients) {
      if (wsAliveMap.get(client) === false) {
        try {
          client.terminate();
        } catch {}
        continue;
      }
      wsAliveMap.set(client, false);
      try {
        client.ping();
      } catch {}
    }
    for (const client of marketWss.clients) {
      if (wsAliveMap.get(client) === false) {
        try {
          client.terminate();
        } catch {}
        continue;
      }
      wsAliveMap.set(client, false);
      try {
        client.ping();
      } catch {}
    }
    for (const client of serversWss.clients) {
      if (wsAliveMap.get(client) === false) {
        try {
          client.terminate();
        } catch {}
        continue;
      }
      wsAliveMap.set(client, false);
      try {
        client.ping();
      } catch {}
    }
  }, 15_000);
  wifiWss.on('close', () => clearInterval(wsHeartbeatInterval));

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname === '/ws/wifi-party') {
        wifiWss.handleUpgrade(request, socket, head, (ws) => {
          wifiWss.emit('connection', ws, request);
        });
      } else if (url.pathname === '/ws/map-collab') {
        collabWss.handleUpgrade(request, socket, head, (ws) => {
          collabWss.emit('connection', ws, request);
        });
      } else if (url.pathname === '/ws/survival') {
        survivalWss.handleUpgrade(request, socket, head, (ws) => {
          survivalWss.emit('connection', ws, request);
        });
      } else if (url.pathname === '/ws/pet-market') {
        marketWss.handleUpgrade(request, socket, head, (ws) => {
          marketWss.emit('connection', ws, request);
        });
      } else if (url.pathname === '/ws/cubio-servers') {
        serversWss.handleUpgrade(request, socket, head, (ws) => {
          serversWss.emit('connection', ws, request);
        });
      }
    } catch {
      // Ignore unrelated upgrade paths
    }
  });

  collabWss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const clientNetKey = getWifiNetworkKey(req);
    wsAliveMap.set(ws, true);
    ws.on('pong', () => {
      wsAliveMap.set(ws, true);
    });

    ws.on('message', (rawMsg) => {
      let msg: any;
      try {
        msg = JSON.parse(rawMsg.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      wsAliveMap.set(ws, true);

      if (msg.type === 'ping') {
        sendWsJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'join_collab') {
        const rawMapId = String(msg.mapId || '').trim();
        const mapId = resolveCollabRoomKey(rawMapId);
        const peerId = String(msg.peerId || '').trim();
        if (!mapId || !peerId) {
          sendWsJson(ws, { type: 'error', message: 'Missing map ID or peer ID.' });
          return;
        }
        const existingMeta = collabSocketToRoom.get(ws);
        if (existingMeta && (existingMeta.mapId !== mapId || existingMeta.peerId !== peerId)) {
          detachCollabSocket(ws);
        }

        const creatorId = String(msg.creatorId || peerId).trim();
        const name = stripEmojis(String(msg.name || 'Creator')).slice(0, 32) || 'Creator';
        const avatar =
          msg.avatar && typeof msg.avatar === 'object'
            ? msg.avatar
            : { name, color: '#38bdf8', eyeStyle: 'normal', hat: 'none', trail: 'none' };
        const reqScope: 'wifi' | 'online' | undefined =
          msg.scope === 'online' ? 'online' : msg.scope === 'wifi' ? 'wifi' : undefined;

        const room = createOrUpdateCollabRoomFromMap(mapId, msg.initialMap, clientNetKey, {
          scope: reqScope,
          isShared: Boolean(msg.initialMap?.isSharedCollab || msg.initialMap?.linkEditEnabled),
          ...(typeof msg.initialMap?.linkEditEnabled === 'boolean'
            ? { linkEditEnabled: msg.initialMap.linkEditEnabled }
            : {}),
          fallbackOwnerId: creatorId,
          fallbackOwnerName: name,
        });

        attachCollabSocket(room.mapId, peerId, ws);
        const prevPeer = room.peers.get(peerId);
        const preservedCursor = prevPeer?.cursor
          ? {
              ...prevPeer.cursor,
              creatorId: prevPeer.cursor.creatorId || creatorId,
            }
          : null;
        room.peers.set(peerId, {
          peerId,
          creatorId,
          name,
          avatar,
          cursor: preservedCursor,
          joinedAt: prevPeer?.joinedAt ?? Date.now(),
        });

        const serialized = serializeCollabRoom(room);
        sendWsJson(ws, { type: 'collab_state', session: serialized });
        broadcastToCollabRoom(
          room.mapId,
          {
            type: 'collab_peers',
            mapId: room.mapId,
            peerIds: serialized.peerIds,
            cursors: serialized.cursors,
            scope: room.scope,
          },
          peerId
        );
        return;
      }

      if (msg.type === 'leave_collab') {
        detachCollabSocket(ws);
        return;
      }

      if (msg.type === 'set_transport') {
        const mapId = resolveCollabRoomKey(String(msg.mapId || '').trim());
        const room = collabRooms.get(mapId);
        if (!room) return;
        const nextScope: 'wifi' | 'online' = msg.scope === 'online' ? 'online' : 'wifi';
        if (room.scope !== nextScope) {
          room.scope = nextScope;
          room.updatedAt = new Date().toISOString();
          broadcastToCollabRoom(mapId, {
            type: 'collab_state',
            session: serializeCollabRoom(room),
          });
        }
        return;
      }

      if (msg.type === 'cursor_move') {
        const mapId = resolveCollabRoomKey(String(msg.mapId || '').trim());
        const peerId = String(msg.peerId || '').trim();
        const room = collabRooms.get(mapId);
        if (!room || !peerId) return;

        const peer = room.peers.get(peerId);
        const name = stripEmojis(String(msg.name || peer?.name || 'Creator')).slice(0, 32) || 'Creator';
        const avatar =
          msg.avatar && typeof msg.avatar === 'object'
            ? msg.avatar
            : peer?.avatar || { name, color: '#38bdf8', eyeStyle: 'normal', hat: 'none', trail: 'none' };

        const cursorCreatorId = String(msg.creatorId || peer?.creatorId || '').trim() || undefined;
        const cursor: CollabCursorRecord = {
          id: peerId,
          peerId,
          ...(cursorCreatorId ? { creatorId: cursorCreatorId } : {}),
          name,
          avatar,
          x: Math.round(Number(msg.x || 0)),
          y: Math.round(Number(msg.y || 0)),
          ...(typeof msg.tool === 'string' && msg.tool ? { tool: msg.tool } : {}),
          ...(msg.mode === 'verifying' || msg.mode === 'editing' ? { mode: msg.mode } : {}),
          ...(msg.facing === 'left' || msg.facing === 'right' ? { facing: msg.facing } : {}),
          ...(typeof msg.isDead === 'boolean' ? { isDead: msg.isDead } : {}),
          updatedAt: Date.now(),
        };

        if (peer) {
          peer.cursor = cursor;
          peer.name = name;
          peer.avatar = avatar;
        }

        broadcastToCollabRoom(
          mapId,
          { type: 'cursor_update', mapId, cursor },
          peerId
        );
        return;
      }

      if (msg.type === 'collab_op') {
        const mapId = resolveCollabRoomKey(String(msg.mapId || '').trim());
        const peerId = String(msg.peerId || '').trim();
        const room = collabRooms.get(mapId);
        if (!room || !peerId || !msg.op) return;

        const creatorId = String(msg.creatorId || peerId).trim();
        const creatorName = stripEmojis(String(msg.creatorName || 'Creator')).slice(0, 32) || 'Creator';
        const applied = applyCollabOpToRoom(room, msg.op, peerId, creatorId, creatorName);
        if (!applied) return;

        broadcastToCollabRoom(
          mapId,
          {
            type: 'collab_op',
            mapId,
            fromPeerId: peerId,
            fromCreatorId: creatorId,
            fromName: creatorName,
            op: msg.op,
            revision: room.revision,
          },
          peerId
        );
        return;
      }

      if (msg.type === 'rtc_signal') {
        const mapId = resolveCollabRoomKey(String(msg.mapId || '').trim());
        const fromId = String(msg.fromId || '').trim();
        const targetId = String(msg.targetId || '').trim();
        if (!mapId || !fromId || !targetId) return;
        const targetSocket = collabSockets.get(mapId)?.get(targetId);
        if (targetSocket && targetSocket.readyState === WebSocket.OPEN) {
          sendWsJson(targetSocket, {
            type: 'rtc_signal',
            mapId,
            fromId,
            signal: msg.signal,
          });
        }
      }
    });

    ws.on('close', () => {
      detachCollabSocket(ws);
    });
  });

  wifiWss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const clientNetKey = getWifiNetworkKey(req);
    wsAliveMap.set(ws, true);
    ws.on('pong', () => {
      wsAliveMap.set(ws, true);
    });

    ws.on('message', (rawMsg) => {
      let msg: any;
      try {
        msg = JSON.parse(rawMsg.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      wsAliveMap.set(ws, true);
      if (msg.type === 'ping') {
        sendWsJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'discover') {
        const scopeFilter = msg.scope === 'online' ? 'online' : msg.scope === 'all' ? 'all' : 'wifi';
        sendWsJson(ws, { type: 'discover_list', rooms: buildDiscoverList(clientNetKey, scopeFilter) });
        return;
      }

      if (msg.type === 'create_party') {
        leaveRoomExplicitly(ws);
        const playerId = String(msg.playerId || '').trim();
        if (!playerId) {
          sendWsJson(ws, { type: 'error', message: 'Missing player ID.' });
          return;
        }
        const playerName = stripEmojis(String(msg.name || 'Host')).slice(0, 24) || 'Host';
        const avatar = msg.avatar && typeof msg.avatar === 'object' ? msg.avatar : { name: playerName, color: '#ffffff', eyeStyle: 'normal', hat: 'none', trail: 'none' };
        const mapData = msg.mapData && typeof msg.mapData === 'object' ? msg.mapData : null;
        if (!mapData) {
          sendWsJson(ws, { type: 'error', message: 'Missing map data for Party.' });
          return;
        }
        const scope: 'wifi' | 'online' = msg.scope === 'online' ? 'online' : 'wifi';
        const gameMode: 'free' | 'coop' | 'race' =
          msg.gameMode === 'race' ? 'race' : msg.gameMode === 'coop' ? 'coop' : 'free';
        const deviceRole: WifiDeviceRole =
          msg.deviceRole === 'tv_host' || msg.deviceRole === 'phone_controller' || msg.deviceRole === 'laptop_independent'
            ? msg.deviceRole
            : 'laptop_independent';
        const voiceEnabled = Boolean(msg.voiceEnabled);
        const discoverable = msg.discoverable !== false;
        const maxPlayers = clampMaxPlayers(msg.maxPlayers, 4);
        const code = generateWifiCode();
        const nowIso = new Date().toISOString();

        const worldData =
          msg.worldData && typeof msg.worldData === 'object' ? msg.worldData : null;
        const worldStageIndex =
          worldData && Array.isArray(worldData.levels) && worldData.levels.length > 0
            ? Math.max(0, Math.min(worldData.levels.length - 1, Math.round(Number(msg.worldStageIndex || 0))))
            : 0;

        const room: WifiPartyRoom = {
          id: code,
          scope,
          networkKey: clientNetKey,
          discoverable,
          maxPlayers,
          originalHostId: playerId,
          hostId: playerId,
          hostName: playerName,
          hostAvatar: avatar,
          gameMode,
          status: msg.status === 'playing' ? 'playing' : 'waiting',
          roundId: msg.status === 'playing' ? 1 : 0,
          mapId: String(mapData.id || 'default'),
          mapData,
          worldData,
          worldStageIndex,
          peerMaps: new Map(),
          peerWorlds: new Map(),
          mapSuggestion: null,
          players: new Map([
            [
              playerId,
              {
                id: playerId,
                name: playerName,
                avatar,
                deviceRole,
                voiceEnabled,
                pos: null,
                joinedAt: Date.now(),
              },
            ],
          ]),
          results: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        wifiRooms.set(code, room);
        attachPlayerSocket(code, playerId, ws);

        sendWsJson(ws, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'rejoin_party') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        if (!code || !playerId) {
          sendWsJson(ws, { type: 'error', message: 'Missing party code or player ID for rejoin.' });
          return;
        }

        const existingMeta = socketToRoom.get(ws);
        if (existingMeta && existingMeta.code !== code) {
          leaveRoomExplicitly(ws);
        }

        const playerName = stripEmojis(String(msg.name || 'Player')).slice(0, 24) || 'Player';
        const avatar =
          msg.avatar && typeof msg.avatar === 'object'
            ? msg.avatar
            : { name: playerName, color: '#38bdf8', eyeStyle: 'normal', hat: 'none', trail: 'none' };
        const incomingOriginalHostId = String(msg.originalHostId || '').trim();
        const incomingDeviceRole: WifiDeviceRole | undefined =
          msg.deviceRole === 'tv_host' || msg.deviceRole === 'phone_controller' || msg.deviceRole === 'laptop_independent'
            ? msg.deviceRole
            : undefined;

        let room = wifiRooms.get(code);
        if (room) {
          if (room.players.size >= room.maxPlayers && !room.players.has(playerId)) {
            sendWsJson(ws, {
              type: 'error',
              message: `This Party is currently full (${room.maxPlayers} players max).`,
            });
            return;
          }

          attachPlayerSocket(code, playerId, ws);
          const prevPlayer = room.players.get(playerId);
          room.players.set(playerId, {
            id: playerId,
            name: playerName,
            avatar,
            deviceRole: incomingDeviceRole ?? prevPlayer?.deviceRole ?? 'laptop_independent',
            voiceEnabled: typeof msg.voiceEnabled === 'boolean' ? msg.voiceEnabled : Boolean(prevPlayer?.voiceEnabled),
            pos: prevPlayer?.pos ?? null,
            joinedAt: prevPlayer?.joinedAt ?? Date.now(),
          });

          if (!room.originalHostId && incomingOriginalHostId) {
            room.originalHostId = incomingOriginalHostId;
          }

          // Restore original host if they returned (or if current host slot is disconnected/missing)
          const currentHostOnline = Boolean(roomSockets.get(code)?.has(room.hostId));
          if (
            room.originalHostId === playerId ||
            !room.players.has(room.hostId) ||
            (!currentHostOnline && incomingOriginalHostId === playerId)
          ) {
            room.hostId = playerId;
            room.hostName = playerName;
            room.hostAvatar = avatar;
          }

          room.updatedAt = new Date().toISOString();
          broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
          return;
        }

        // Room expired (e.g. server restart or long network drop) — deterministically recreate the EXACT same code so every reconnecting peer reunites in one room!
        const mapData = msg.mapData && typeof msg.mapData === 'object' ? msg.mapData : null;
        if (!mapData) {
          sendWsJson(ws, { type: 'error', message: `Party "${formatRoomCode(code)}" has ended.` });
          return;
        }
        const scope: 'wifi' | 'online' = msg.scope === 'online' ? 'online' : 'wifi';
        const gameMode: 'free' | 'coop' | 'race' =
          msg.gameMode === 'race' ? 'race' : msg.gameMode === 'coop' ? 'coop' : 'free';
        const maxPlayers = clampMaxPlayers(msg.maxPlayers, 4);
        const nowIso = new Date().toISOString();

        const worldData =
          msg.worldData && typeof msg.worldData === 'object' ? msg.worldData : null;
        const worldStageIndex =
          worldData && Array.isArray(worldData.levels) && worldData.levels.length > 0
            ? Math.max(0, Math.min(worldData.levels.length - 1, Math.round(Number(msg.worldStageIndex || 0))))
            : 0;

        room = {
          id: code,
          scope,
          networkKey: clientNetKey,
          discoverable: msg.discoverable !== false,
          maxPlayers,
          originalHostId: incomingOriginalHostId || playerId,
          hostId: playerId,
          hostName: playerName,
          hostAvatar: avatar,
          gameMode,
          status: msg.status === 'playing' ? 'playing' : 'waiting',
          roundId: Math.max(1, Math.round(Number(msg.roundId || (msg.status === 'playing' ? 1 : 0)))),
          mapId: String(mapData.id || 'default'),
          mapData,
          worldData,
          worldStageIndex,
          peerMaps: new Map(),
          peerWorlds: new Map(),
          mapSuggestion: null,
          players: new Map([
            [
              playerId,
              {
                id: playerId,
                name: playerName,
                avatar,
                deviceRole: incomingDeviceRole ?? 'laptop_independent',
                voiceEnabled: Boolean(msg.voiceEnabled),
                pos: null,
                joinedAt: Date.now(),
              },
            ],
          ]),
          results: msg.results && typeof msg.results === 'object' ? msg.results : null,
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        wifiRooms.set(code, room);
        attachPlayerSocket(code, playerId, ws);
        sendWsJson(ws, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'rtc_signal') {
        const code = normalizeRoomCode(msg.code);
        const fromId = String(msg.fromId || '').trim();
        const targetId = String(msg.targetId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || !fromId || !targetId || !room.players.has(fromId) || !room.players.has(targetId)) {
          return;
        }
        const targetSocket = roomSockets.get(code)?.get(targetId);
        if (targetSocket && targetSocket.readyState === WebSocket.OPEN) {
          sendWsJson(targetSocket, {
            type: 'rtc_signal',
            code,
            fromId,
            signal: msg.signal,
          });
        }
        return;
      }

      if (msg.type === 'set_device_role') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        const player = room?.players.get(playerId);
        if (!room || !player) return;
        const nextRole: WifiDeviceRole =
          msg.deviceRole === 'tv_host' || msg.deviceRole === 'phone_controller' || msg.deviceRole === 'laptop_independent'
            ? msg.deviceRole
            : 'laptop_independent';
        player.deviceRole = nextRole;
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'voice_state') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        const player = room?.players.get(playerId);
        if (!room || !player) return;
        player.voiceEnabled = Boolean(msg.voiceEnabled);
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'controller_input') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || !playerId || !room.players.has(playerId) || !msg.input) return;
        const hostSocket = roomSockets.get(code)?.get(room.hostId);
        if (hostSocket && hostSocket.readyState === WebSocket.OPEN) {
          sendWsJson(hostSocket, {
            type: 'controller_input',
            code,
            playerId,
            input: {
              dx: Math.max(-1, Math.min(1, Number(msg.input.dx || 0))),
              dy: Math.max(-1, Math.min(1, Number(msg.input.dy || 0))),
              jump: Boolean(msg.input.jump),
              reset: Boolean(msg.input.reset),
              updatedAt: Date.now(),
            },
          });
        }
        return;
      }

      if (msg.type === 'join_party') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        if (!code || !playerId) {
          sendWsJson(ws, { type: 'error', message: 'Enter a valid Room code.' });
          return;
        }
        const room = wifiRooms.get(code);
        if (!room) {
          sendWsJson(ws, { type: 'error', message: `Room "${formatRoomCode(code)}" was not found.` });
          return;
        }
        if (room.scope === 'wifi' && !isSameWifiNetwork(room.networkKey, clientNetKey)) {
          sendWsJson(ws, {
            type: 'error',
            message: 'Wi-Fi Rooms only allow players on the same Wi-Fi network (no cross networking).',
          });
          return;
        }
        if (room.players.size >= room.maxPlayers && !room.players.has(playerId)) {
          sendWsJson(ws, {
            type: 'error',
            message: `This ${room.scope === 'online' ? 'Online Party' : 'Room'} is currently full (${room.maxPlayers} players max).`,
          });
          return;
        }

        const existing = socketToRoom.get(ws);
        if (existing && existing.code !== code) {
          leaveRoomExplicitly(ws);
        }

        const playerName = stripEmojis(String(msg.name || 'Player')).slice(0, 24) || 'Player';
        const avatar = msg.avatar && typeof msg.avatar === 'object' ? msg.avatar : { name: playerName, color: '#38bdf8', eyeStyle: 'normal', hat: 'none', trail: 'none' };
        const incomingDeviceRole: WifiDeviceRole | undefined =
          msg.deviceRole === 'tv_host' || msg.deviceRole === 'phone_controller' || msg.deviceRole === 'laptop_independent'
            ? msg.deviceRole
            : undefined;

        attachPlayerSocket(code, playerId, ws);
        const prevPlayer = room.players.get(playerId);
        room.players.set(playerId, {
          id: playerId,
          name: playerName,
          avatar,
          deviceRole: incomingDeviceRole ?? prevPlayer?.deviceRole ?? 'laptop_independent',
          voiceEnabled: typeof msg.voiceEnabled === 'boolean' ? msg.voiceEnabled : Boolean(prevPlayer?.voiceEnabled),
          pos: prevPlayer?.pos ?? null,
          joinedAt: prevPlayer?.joinedAt ?? Date.now(),
        });
        if (room.originalHostId === playerId) {
          room.hostId = playerId;
          room.hostName = playerName;
          room.hostAvatar = avatar;
        }
        room.updatedAt = new Date().toISOString();

        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'leave_party') {
        leaveRoomExplicitly(ws);
        return;
      }

      if (msg.type === 'update_pos') {
        const code = normalizeRoomCode(msg.code);
        const senderId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || !senderId || !msg.pos) return;
        const requestedTargetId = String(msg.targetPlayerId || '').trim();
        const effectivePlayerId =
          requestedTargetId && senderId === room.hostId && room.players.has(requestedTargetId)
            ? requestedTargetId
            : senderId;
        const player = room.players.get(effectivePlayerId);
        if (!player) return;

        const cleanPos: WifiPlayerPos = {
          x: Number(msg.pos.x || 0),
          y: Number(msg.pos.y || 0),
          vx: Number(msg.pos.vx || 0),
          vy: Number(msg.pos.vy || 0),
          faceRight: Boolean(msg.pos.faceRight),
          isDead: Boolean(msg.pos.isDead),
          ...(msg.pos.isInvisible ? { isInvisible: true } : {}),
          ...(typeof msg.pos.scale === 'number' && Number.isFinite(msg.pos.scale)
            ? { scale: Math.max(0.25, Math.min(4, msg.pos.scale)) }
            : {}),
          finished: Boolean(msg.pos.finished),
          ...(typeof msg.pos.finishTime === 'number' ? { finishTime: msg.pos.finishTime } : {}),
          updatedAt: Date.now(),
        };
        player.pos = cleanPos;

        broadcastToRoom(
          code,
          { type: 'peer_pos', code, playerId: effectivePlayerId, pos: cleanPos },
          senderId
        );
        return;
      }

      // Shared-world events for Room local multiplayer: relayed as-is to everyone else in the room.
      if (msg.type === 'world_event') {
        const code = normalizeRoomCode(msg.code);
        const senderId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || !senderId || !room.players.has(senderId) || !msg.ev || typeof msg.ev.k !== 'string') return;
        const rawSize = JSON.stringify(msg.ev).length;
        if (rawSize > 16_000) return; // enemy snapshots are the largest legitimate event
        broadcastToRoom(
          code,
          {
            type: 'peer_world_event',
            code,
            playerId: senderId,
            eventId: msg.eventId ? String(msg.eventId).slice(0, 64) : undefined,
            ev: msg.ev,
          },
          senderId
        );
        return;
      }

      if (msg.type === 'share_catalog') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || !playerId || !room.players.has(playerId)) return;

        const ownerName = room.players.get(playerId)?.name || 'Player';
        if (Array.isArray(msg.maps)) {
          const validMaps = msg.maps
            .filter((m: any) => m && typeof m === 'object' && m.id && Array.isArray(m.elements))
            .slice(0, 30);
          room.peerMaps.set(playerId, { ownerId: playerId, ownerName, maps: validMaps });
        }
        if (Array.isArray(msg.worlds)) {
          const validWorlds = msg.worlds
            .filter((w: any) => w && typeof w === 'object' && w.id && Array.isArray(w.levels))
            .slice(0, 15);
          room.peerWorlds.set(playerId, { ownerId: playerId, ownerName, worlds: validWorlds });
        }
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'suggest_map') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || !playerId || !room.players.has(playerId)) return;
        const pName = room.players.get(playerId)?.name || 'Player';
        const mapObj = msg.mapData && typeof msg.mapData === 'object' ? msg.mapData : null;
        const worldObj = msg.worldData && typeof msg.worldData === 'object' ? msg.worldData : null;
        if (!mapObj && !worldObj) return;

        room.mapSuggestion = {
          mapId: String(mapObj?.id || worldObj?.levels?.[0]?.mapId || 'map'),
          mapTitle: censorMapTitleForDisplay(
            stripEmojis(String(mapObj?.title || worldObj?.title || 'Suggested Map')).slice(0, 60),
            'Suggested Map'
          ),
          ...(mapObj ? { mapData: mapObj } : {}),
          ...(worldObj
            ? {
                worldId: String(worldObj.id || ''),
                worldTitle: censorMapTitleForDisplay(
                  stripEmojis(String(worldObj.title || '')).slice(0, 60),
                  'Suggested World'
                ),
                worldData: worldObj,
              }
            : {}),
          ...(typeof msg.stageIndex === 'number' ? { stageIndex: Math.max(0, Math.round(msg.stageIndex)) } : {}),
          byPlayerId: playerId,
          byPlayerName: pName,
          ts: Date.now(),
        };
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'dismiss_suggestion') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || room.hostId !== playerId) return;
        room.mapSuggestion = null;
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'update_settings') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || room.hostId !== playerId) return;

        if (msg.gameMode === 'free' || msg.gameMode === 'hangout' || msg.gameMode === 'coop' || msg.gameMode === 'race') {
          room.gameMode = msg.gameMode === 'hangout' ? 'free' : msg.gameMode;
        }
        if (typeof msg.discoverable === 'boolean') {
          room.discoverable = msg.discoverable;
        }
        if (msg.maxPlayers !== undefined) {
          room.maxPlayers = clampMaxPlayers(msg.maxPlayers, room.players.size);
        }
        if ('worldData' in msg) {
          if (msg.worldData && typeof msg.worldData === 'object' && Array.isArray(msg.worldData.levels)) {
            room.worldData = msg.worldData;
            const maxIdx = Math.max(0, msg.worldData.levels.length - 1);
            room.worldStageIndex = Math.max(0, Math.min(maxIdx, Math.round(Number(msg.worldStageIndex || 0))));
            const stageSnap = msg.worldData.levels[room.worldStageIndex]?.mapSnapshot;
            if (!msg.mapData && stageSnap && typeof stageSnap === 'object') {
              room.mapData = stageSnap;
              room.mapId = String(stageSnap.id || msg.worldData.levels[room.worldStageIndex]?.mapId || 'default');
            }
          } else {
            room.worldData = null;
            room.worldStageIndex = 0;
          }
        } else if (typeof msg.worldStageIndex === 'number' && room.worldData && Array.isArray(room.worldData.levels)) {
          const maxIdx = Math.max(0, room.worldData.levels.length - 1);
          room.worldStageIndex = Math.max(0, Math.min(maxIdx, Math.round(msg.worldStageIndex)));
          const stageSnap = room.worldData.levels[room.worldStageIndex]?.mapSnapshot;
          if (!msg.mapData && stageSnap && typeof stageSnap === 'object') {
            room.mapData = stageSnap;
            room.mapId = String(stageSnap.id || room.worldData.levels[room.worldStageIndex]?.mapId || 'default');
          }
        }

        if (msg.mapData && typeof msg.mapData === 'object') {
          room.mapData = msg.mapData;
          room.mapId = String(msg.mapData.id || 'default');
          room.results = null;
          room.mapSuggestion = null;
          for (const p of room.players.values()) {
            p.pos = null;
          }
        }
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'select_world_stage') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || room.hostId !== playerId || !room.worldData || !Array.isArray(room.worldData.levels)) return;

        const maxIdx = Math.max(0, room.worldData.levels.length - 1);
        const nextIdx = Math.max(0, Math.min(maxIdx, Math.round(Number(msg.stageIndex ?? 0))));
        room.worldStageIndex = nextIdx;

        const resolvedMap =
          msg.mapData && typeof msg.mapData === 'object'
            ? msg.mapData
            : room.worldData.levels[nextIdx]?.mapSnapshot || room.mapData;

        if (resolvedMap && typeof resolvedMap === 'object') {
          room.mapData = resolvedMap;
          room.mapId = String(resolvedMap.id || room.worldData.levels[nextIdx]?.mapId || 'default');
        }
        room.results = null;
        room.mapSuggestion = null;
        for (const p of room.players.values()) {
          p.pos = null;
        }
        if (msg.autoStart || room.status === 'playing') {
          room.status = 'playing';
          room.roundId += 1;
        }
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'start_game') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || room.hostId !== playerId) return;

        if ('worldData' in msg) {
          if (msg.worldData && typeof msg.worldData === 'object' && Array.isArray(msg.worldData.levels)) {
            room.worldData = msg.worldData;
            const maxIdx = Math.max(0, msg.worldData.levels.length - 1);
            room.worldStageIndex = Math.max(0, Math.min(maxIdx, Math.round(Number(msg.worldStageIndex ?? room.worldStageIndex ?? 0))));
          } else {
            room.worldData = null;
            room.worldStageIndex = 0;
          }
        } else if (typeof msg.worldStageIndex === 'number' && room.worldData && Array.isArray(room.worldData.levels)) {
          const maxIdx = Math.max(0, room.worldData.levels.length - 1);
          room.worldStageIndex = Math.max(0, Math.min(maxIdx, Math.round(msg.worldStageIndex)));
        }

        if (msg.mapData && typeof msg.mapData === 'object') {
          room.mapData = msg.mapData;
          room.mapId = String(msg.mapData.id || 'default');
        } else if (room.worldData && Array.isArray(room.worldData.levels)) {
          const stageSnap = room.worldData.levels[room.worldStageIndex]?.mapSnapshot;
          if (stageSnap && typeof stageSnap === 'object') {
            room.mapData = stageSnap;
            room.mapId = String(stageSnap.id || room.worldData.levels[room.worldStageIndex]?.mapId || 'default');
          }
        }
        room.status = 'playing';
        room.roundId += 1;
        room.results = null;
        room.mapSuggestion = null;
        for (const p of room.players.values()) {
          p.pos = null;
        }
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'return_lobby') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room || room.hostId !== playerId) return;

        room.status = 'waiting';
        room.results = null;
        for (const p of room.players.values()) {
          p.pos = null;
        }
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
        return;
      }

      if (msg.type === 'player_finish') {
        const code = normalizeRoomCode(msg.code);
        const playerId = String(msg.playerId || '').trim();
        const room = wifiRooms.get(code);
        if (!room) return;
        if (room.status === 'waiting') return;
        const player = room.players.get(playerId);
        if (!player) return;
        const clearTimeMs = Math.max(0, Number(msg.clearTimeMs || 0));
        const pName = stripEmojis(String(msg.playerName || player.name || 'Player'));

        if (player.pos) {
          player.pos.finished = true;
          player.pos.finishTime = clearTimeMs;
        } else {
          player.pos = {
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            faceRight: true,
            isDead: false,
            finished: true,
            finishTime: clearTimeMs,
            updatedAt: Date.now(),
          };
        }

        const isHostPlayer = playerId === room.hostId;
        const nowTs = Date.now();
        if (!room.results) {
          room.results = {
            winnerId: room.gameMode === 'race' ? playerId : null,
            winnerName: room.gameMode === 'race' ? pName : null,
            hostFinished: isHostPlayer,
            guestFinished: !isHostPlayer,
            ...(isHostPlayer ? { hostTime: clearTimeMs } : { guestTime: clearTimeMs }),
            playerFinishes: {
              [playerId]: {
                id: playerId,
                name: pName,
                finishTime: clearTimeMs,
                finishedAt: nowTs,
                rank: 1,
              },
            },
            mode: room.gameMode,
            endedAt: nowTs,
          };
        } else {
          const finishes = room.results.playerFinishes || {};
          if (!finishes[playerId]) {
            finishes[playerId] = {
              id: playerId,
              name: pName,
              finishTime: clearTimeMs,
              finishedAt: nowTs,
              rank: Object.keys(finishes).length + 1,
            };
          }
          // Re-sort ranks accurately by finishTime (tie-break by finishedAt)
          const sorted = Object.values(finishes).sort((a, b) =>
            a.finishTime !== b.finishTime ? a.finishTime - b.finishTime : a.finishedAt - b.finishedAt
          );
          sorted.forEach((entry, idx) => {
            finishes[entry.id] = { ...entry, rank: idx + 1 };
          });
          room.results.playerFinishes = finishes;
          if (isHostPlayer) {
            room.results.hostFinished = true;
            room.results.hostTime = clearTimeMs;
          } else {
            room.results.guestFinished = true;
            room.results.guestTime = clearTimeMs;
          }
          if (room.gameMode === 'race' && sorted.length > 0) {
            room.results.winnerId = sorted[0].id;
            room.results.winnerName = sorted[0].name;
          }
          room.results.endedAt = nowTs;
        }
        room.updatedAt = new Date().toISOString();
        broadcastToRoom(code, { type: 'party_state', party: serializeWifiRoom(room) });
      }
    });

    ws.on('close', () => {
      handleUnexpectedDisconnect(ws);
    });
  });

  // =========================================================================
  // 2D Survival Multiplayer WebSocket Rooms (/ws/survival)
  // =========================================================================
  interface SurvivalRoomPlayer {
    playerId: string;
    name: string;
    avatar: Record<string, any>;
    x: number;
    y: number;
    vx: number;
    vy: number;
    faceRight: boolean;
    hp: number;
    heldItem: string;
    updatedAt: number;
  }

  interface SurvivalChatEntry {
    id: string;
    playerId: string;
    name: string;
    text: string;
    system?: boolean;
    ts: number;
  }

  interface SurvivalRoomState {
    serverId: string;
    seed: number;
    worldTimeSec: number;
    rules: Record<string, boolean>;
    blockEdits: Map<string, SurvivalBlockId>;
    chunkCache: Map<number, SurvivalBlockId[][]>;
    players: Map<string, SurvivalRoomPlayer>;
    sockets: Map<string, WebSocket>;
    mobs: SurvivalMob[];
    animals: SurvivalAnimal[];
    lastMobSpawnCheck: number;
    lastAnimalSpawnCheck: number;
    lastEntityBroadcast: number;
    lastFishCatchByPlayer: Map<string, number>;
    chatRateLimits: Map<string, { lastAt: number; recentTs: number[]; lastText: string; lastTextAt: number }>;
    chat: SurvivalChatEntry[];
  }

  const survivalRooms = new Map<string, SurvivalRoomState>();
  const socketToSurvival = new WeakMap<WebSocket, { serverId: string; playerId: string }>();

  const SURVIVAL_DEFAULT_RULES: Record<string, boolean> = {
    pvp: false,
    nightmobs: true,
    keepinventory: false,
    fastmine: false,
    daylightcycle: true,
  };

  function getRoomBlockAt(room: SurvivalRoomState, wx: number, wy: number): SurvivalBlockId {
    if (wy < 0) return 'air';
    if (wy >= WORLD_HEIGHT) return 'stone';
    const edited = room.blockEdits.get(`${wx},${wy}`);
    if (edited) return edited;
    const chunkX = Math.floor(wx / CHUNK_WIDTH);
    const lx = ((wx % CHUNK_WIDTH) + CHUNK_WIDTH) % CHUNK_WIDTH;
    let blocks = room.chunkCache.get(chunkX);
    if (!blocks) {
      if (room.chunkCache.size > 90) {
        room.chunkCache.clear();
      }
      blocks = generateSurvivalChunk(room.seed, chunkX, {}).blocks;
      room.chunkCache.set(chunkX, blocks);
    }
    return blocks[lx]?.[wy] || 'air';
  }

  function isRoomSolidTile(room: SurvivalRoomState, wx: number, wy: number): boolean {
    return isSolidBlockId(getRoomBlockAt(room, wx, wy));
  }

  function broadcastToSurvivalRoom(serverId: string, payload: any, excludePlayerId?: string) {
    const room = survivalRooms.get(serverId);
    if (!room) return;
    const raw = JSON.stringify(payload);
    for (const [pid, clientWs] of room.sockets.entries()) {
      if (excludePlayerId && pid === excludePlayerId) continue;
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(raw);
      }
    }
  }

  function leaveSurvivalSocket(ws: WebSocket) {
    const meta = socketToSurvival.get(ws);
    if (!meta) return;
    socketToSurvival.delete(ws);

    const room = survivalRooms.get(meta.serverId);
    if (!room) return;
    if (room.sockets.get(meta.playerId) === ws) {
      room.sockets.delete(meta.playerId);
      room.players.delete(meta.playerId);
      broadcastToSurvivalRoom(meta.serverId, {
        type: 'survival_peer_leave',
        serverId: meta.serverId,
        playerId: meta.playerId,
      });
    }
    if (room.sockets.size === 0) {
      survivalRooms.delete(meta.serverId);
    }
  }

  // Authoritative 20Hz Survival World Simulation (Shared Animals, Enemies & Time across all players)
  setInterval(() => {
    if (survivalRooms.size === 0) return;
    const now = Date.now();
    const dt = 0.055;

    for (const room of survivalRooms.values()) {
      const playersArr = Array.from(room.players.values());
      if (playersArr.length === 0) continue;

      if (room.rules.daylightcycle) {
        room.worldTimeSec = (room.worldTimeSec + dt) % DAY_CYCLE_SECONDS;
      }
      const isNight = room.worldTimeSec / DAY_CYCLE_SECONDS >= 0.5;

      // 1. Prune distant entities & spawn shared animals (cow/sheep herds, solo chickens, water fish)
      room.animals = room.animals.filter((a) =>
        playersArr.some((pl) => Math.abs(a.x - pl.x) < 1850)
      );

      if (now - room.lastAnimalSpawnCheck > 2500) {
        room.lastAnimalSpawnCheck = now;
        const maxAnimals = Math.min(18, 7 + playersArr.length * 3);
        if (room.animals.length < maxAnimals) {
          const anchorPlayer = playersArr[Math.floor(Math.random() * playersArr.length)];
          const side = Math.random() < 0.5 ? -1 : 1;
          const spawnWx =
            Math.round(anchorPlayer.x / BLOCK_SIZE) + side * (8 + Math.floor(Math.random() * 10));
          const biome = getBiomeForWorldX(room.seed, spawnWx);
          const sy = getSurfaceHeight(room.seed, spawnWx, biome);
          const isUnderwaterColumn = sy > SEA_LEVEL;

          if (isUnderwaterColumn) {
            const nearbyFish = room.animals.filter(
              (a) => a.kind === 'fish' && Math.abs(a.x - anchorPlayer.x) < 1500
            ).length;
            if (nearbyFish < 4) {
              const fishY =
                SEA_LEVEL + 1 + Math.floor(Math.random() * Math.max(1, sy - SEA_LEVEL - 1));
              if (getRoomBlockAt(room, spawnWx, fishY) === 'water') {
                room.animals.push({
                  id: `fish_${now}_${Math.random().toString(36).slice(2, 6)}`,
                  kind: 'fish',
                  x: spawnWx * BLOCK_SIZE,
                  y: fishY * BLOCK_SIZE,
                  vx: (Math.random() < 0.5 ? -1 : 1) * 55,
                  vy: 0,
                  hp: 10,
                  maxHp: 10,
                  faceRight: Math.random() < 0.5,
                  anchorX: spawnWx * BLOCK_SIZE,
                  aiTimer: 1 + Math.random() * 2,
                });
              }
            }
          } else {
            const nearbyHerds = room.animals.filter(
              (a) =>
                (a.kind === 'cow' || a.kind === 'sheep') &&
                Math.abs(a.x - anchorPlayer.x) < 1500
            ).length;
            const nearbyChickens = room.animals.filter(
              (a) => a.kind === 'chicken' && Math.abs(a.x - anchorPlayer.x) < 1500
            ).length;

            if (nearbyHerds < 4 && Math.random() < 0.55) {
              const herdKind: 'cow' | 'sheep' = Math.random() < 0.5 ? 'cow' : 'sheep';
              const herdSize = 2 + (Math.random() < 0.4 ? 1 : 0);
              const herdId = `herd_${now}`;
              const anchorPx = spawnWx * BLOCK_SIZE;
              for (let h = 0; h < herdSize; h++) {
                const hx = spawnWx + (h - 1) * 2;
                const hBiome = getBiomeForWorldX(room.seed, hx);
                const hSy = getSurfaceHeight(room.seed, hx, hBiome);
                if (hSy <= SEA_LEVEL && getRoomBlockAt(room, hx, hSy - 1) === 'air') {
                  room.animals.push({
                    id: `anim_${now}_${h}_${Math.random().toString(36).slice(2, 5)}`,
                    kind: herdKind,
                    herdId,
                    anchorX: anchorPx,
                    x: hx * BLOCK_SIZE,
                    y: (hSy - 1) * BLOCK_SIZE,
                    vx: 0,
                    vy: 0,
                    hp: herdKind === 'cow' ? 28 : 22,
                    maxHp: herdKind === 'cow' ? 28 : 22,
                    faceRight: Math.random() < 0.5,
                    aiTimer: 0.8 + Math.random() * 2.5,
                  });
                }
              }
            } else if (nearbyChickens < 3 && getRoomBlockAt(room, spawnWx, sy - 1) === 'air') {
              room.animals.push({
                id: `chick_${now}_${Math.random().toString(36).slice(2, 6)}`,
                kind: 'chicken',
                anchorX: spawnWx * BLOCK_SIZE,
                x: spawnWx * BLOCK_SIZE,
                y: (sy - 1) * BLOCK_SIZE,
                vx: 0,
                vy: 0,
                hp: 14,
                maxHp: 14,
                faceRight: Math.random() < 0.5,
                aiTimer: 0.6 + Math.random() * 2,
              });
            }
          }
        }
      }

      // 2. Step Shared Animal AI
      for (const animal of room.animals) {
        animal.aiTimer -= dt;
        if (animal.kind === 'fish') {
          if (animal.aiTimer <= 0) {
            animal.aiTimer = 1.4 + Math.random() * 2.4;
            const dir = Math.random() < 0.5 ? -1 : 1;
            animal.vx = dir * (40 + Math.random() * 35);
            animal.vy = (Math.random() - 0.5) * 28;
            animal.faceRight = animal.vx >= 0;
          }
          const nx = animal.x + animal.vx * dt;
          const ny = animal.y + animal.vy * dt;
          const ntx = Math.floor((nx + 10) / BLOCK_SIZE);
          const nty = Math.floor((ny + 8) / BLOCK_SIZE);
          if (getRoomBlockAt(room, ntx, nty) === 'water') {
            animal.x = nx;
            animal.y = ny;
          } else {
            animal.vx = -animal.vx;
            animal.vy = -animal.vy;
            animal.faceRight = animal.vx >= 0;
          }
          continue;
        }

        if (animal.aiTimer <= 0) {
          animal.aiTimer = 1.4 + Math.random() * 2.8;
          if (animal.kind === 'cow' || animal.kind === 'sheep') {
            const offset = animal.anchorX - animal.x;
            if (Math.abs(offset) > 130) {
              animal.vx = (offset > 0 ? 1 : -1) * 44;
            } else {
              const r = Math.random();
              animal.vx = r < 0.35 ? 0 : (r < 0.68 ? -1 : 1) * (32 + Math.random() * 18);
            }
          } else {
            const r = Math.random();
            animal.vx = r < 0.25 ? 0 : (r < 0.62 ? -1 : 1) * (48 + Math.random() * 28);
            if (Math.random() < 0.3 && Math.abs(animal.vy) < 4) {
              animal.vy = -260;
            }
          }
          if (Math.abs(animal.vx) > 2) animal.faceRight = animal.vx > 0;
        }

        animal.vy = Math.min(620, animal.vy + 1200 * dt);
        const ax = animal.x + animal.vx * dt;
        const aTileX = Math.floor((ax + (animal.vx > 0 ? 24 : 0)) / BLOCK_SIZE);
        const aTileY = Math.floor((animal.y + 12) / BLOCK_SIZE);
        if (isRoomSolidTile(room, aTileX, aTileY)) {
          if (Math.abs(animal.vy) < 4) animal.vy = -340;
          else animal.vx = -animal.vx;
        } else {
          animal.x = ax;
        }

        const ay = animal.y + animal.vy * dt;
        const bodyH = animal.kind === 'chicken' ? 18 : 24;
        const footTy = Math.floor((ay + bodyH) / BLOCK_SIZE);
        const midTx = Math.floor((animal.x + 12) / BLOCK_SIZE);
        if (animal.vy > 0 && isRoomSolidTile(room, midTx, footTy)) {
          animal.y = footTy * BLOCK_SIZE - bodyH - 0.01;
          animal.vy = 0;
        } else {
          animal.y = ay;
        }
      }

      // 3. Shared Hostile Enemies (Surface at Night + Dark Underground Caves Anytime)
      room.mobs = room.mobs.filter((m) =>
        playersArr.some((pl) => Math.abs(m.x - pl.x) < 1900)
      );
      if (!isNight && room.mobs.length > 0) {
        room.mobs = room.mobs.filter((m) => {
          const mTx = Math.floor(m.x / BLOCK_SIZE);
          const mSy = getSurfaceHeight(
            room.seed,
            mTx,
            getBiomeForWorldX(room.seed, mTx)
          );
          return m.y > (mSy + 5) * BLOCK_SIZE;
        });
      }

      if (room.rules.nightmobs && now - room.lastMobSpawnCheck > 3000) {
        room.lastMobSpawnCheck = now;
        const maxMobs = Math.min(12, 5 + playersArr.length * 2);
        if (room.mobs.length < maxMobs) {
          const targetPlayer = playersArr[Math.floor(Math.random() * playersArr.length)];
          const pTileX = Math.floor(targetPlayer.x / BLOCK_SIZE);
          const pTileY = Math.floor(targetPlayer.y / BLOCK_SIZE);
          const pSurfY = getSurfaceHeight(
            room.seed,
            pTileX,
            getBiomeForWorldX(room.seed, pTileX)
          );
          const playerUnderground = pTileY > pSurfY + 5;

          if (isNight || playerUnderground) {
            const side = Math.random() < 0.5 ? -1 : 1;
            const spawnWx = pTileX + side * (9 + Math.floor(Math.random() * 6));
            const biome = getBiomeForWorldX(room.seed, spawnWx);
            const sy = getSurfaceHeight(room.seed, spawnWx, biome);
            let spawnY = (sy - 2) * BLOCK_SIZE;
            let validSpawn = isNight && sy <= SEA_LEVEL;

            if (playerUnderground || !validSpawn) {
              for (
                let tryY = Math.max(sy + 6, pTileY - 6);
                tryY <= Math.min(WORLD_HEIGHT - 4, pTileY + 8);
                tryY++
              ) {
                if (
                  getRoomBlockAt(room, spawnWx, tryY) === 'air' &&
                  getRoomBlockAt(room, spawnWx, tryY - 1) === 'air' &&
                  isRoomSolidTile(room, spawnWx, tryY + 1)
                ) {
                  spawnY = (tryY - 1) * BLOCK_SIZE;
                  validSpawn = true;
                  break;
                }
              }
            }

            if (validSpawn) {
              const depthBelow = Math.max(0, Math.round(spawnY / BLOCK_SIZE) - sy);
              const cfg = pickMobForSpawn(biome, playerUnderground, depthBelow);
              room.mobs.push({
                id: `mob_${now}_${Math.random().toString(36).slice(2, 6)}`,
                kind: cfg.kind,
                name: cfg.name,
                biome,
                x: spawnWx * BLOCK_SIZE,
                y: spawnY,
                vx: 0,
                vy: 0,
                hp: cfg.hp,
                maxHp: cfg.hp,
                damage: cfg.dmg,
                faceRight: side < 0,
                underground: playerUnderground,
              });
            }
          }
        }
      }

      // Step Shared Mob AI chasing nearest player
      for (const mob of room.mobs) {
        let nearest = playersArr[0];
        let bestDist = Infinity;
        for (const pl of playersArr) {
          const d = Math.hypot(pl.x - mob.x, pl.y - mob.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = pl;
          }
        }
        const profile = MOB_KIND_PROFILES[mob.kind] || MOB_KIND_PROFILES.stalker;
        const dx = nearest.x - mob.x;
        const dy = nearest.y - mob.y;
        mob.faceRight = dx >= 0;

        if (profile.flying) {
          if (Math.abs(dx) > 6) {
            mob.vx += ((dx > 0 ? profile.speed : -profile.speed) - mob.vx) * Math.min(1, dt * 5);
          }
          const targetVy = Math.abs(dy) > 8 ? (dy > 0 ? profile.speed * 0.72 : -profile.speed * 0.72) : 0;
          mob.vy += (targetVy - mob.vy) * Math.min(1, dt * 5);

          const nextMx = mob.x + mob.vx * dt;
          const mobTileX = Math.floor((nextMx + (mob.vx > 0 ? profile.width : 0)) / BLOCK_SIZE);
          const mobTileY = Math.floor((mob.y + profile.height * 0.5) / BLOCK_SIZE);
          if (!isRoomSolidTile(room, mobTileX, mobTileY)) {
            mob.x = nextMx;
          } else {
            mob.vy = -120;
          }

          const nextMy = mob.y + mob.vy * dt;
          const edgeY = Math.floor((nextMy + (mob.vy > 0 ? profile.height : 0)) / BLOCK_SIZE);
          const midTileX = Math.floor((mob.x + profile.width * 0.5) / BLOCK_SIZE);
          if (!isRoomSolidTile(room, midTileX, edgeY)) {
            mob.y = nextMy;
          } else {
            mob.vy = 0;
          }
          continue;
        }

        if (Math.abs(dx) > 10) {
          mob.vx += ((dx > 0 ? profile.speed : -profile.speed) - mob.vx) * Math.min(1, dt * 6);
        }
        mob.vy = Math.min(680, mob.vy + 1300 * dt);

        const nextMx = mob.x + mob.vx * dt;
        const mobTileX = Math.floor((nextMx + (mob.vx > 0 ? profile.width : 0)) / BLOCK_SIZE);
        const mobTileY = Math.floor((mob.y + profile.height * 0.6) / BLOCK_SIZE);
        if (isRoomSolidTile(room, mobTileX, mobTileY)) {
          if (Math.abs(mob.vy) < 4) mob.vy = -410;
        } else {
          mob.x = nextMx;
        }

        const nextMy = mob.y + mob.vy * dt;
        const footTileY = Math.floor((nextMy + profile.height) / BLOCK_SIZE);
        const midTileX = Math.floor((mob.x + profile.width * 0.5) / BLOCK_SIZE);
        if (mob.vy > 0 && isRoomSolidTile(room, midTileX, footTileY)) {
          mob.y = footTileY * BLOCK_SIZE - profile.height - 0.01;
          mob.vy = profile.hopper && Math.abs(dx) > 18 ? -320 : 0;
        } else {
          mob.y = nextMy;
        }
      }

      if (now - room.lastEntityBroadcast >= 75) {
        room.lastEntityBroadcast = now;
        broadcastToSurvivalRoom(room.serverId, {
          type: 'survival_mob_sync',
          serverId: room.serverId,
          mobs: room.mobs,
          animals: room.animals,
          worldTime: room.worldTimeSec,
        });
      }
    }
  }, 55);

  survivalWss.on('connection', (ws: WebSocket) => {
    wsAliveMap.set(ws, true);
    ws.on('pong', () => {
      wsAliveMap.set(ws, true);
    });

    ws.on('message', (rawMsg) => {
      let msg: any;
      try {
        msg = JSON.parse(rawMsg.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      wsAliveMap.set(ws, true);

      if (msg.type === 'ping') {
        sendWsJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'survival_join') {
        const serverId = String(msg.serverId || '').trim().slice(0, 64);
        const playerId = String(msg.playerId || '').trim().slice(0, 64);
        if (!serverId || !playerId) return;

        leaveSurvivalSocket(ws);

        let room = survivalRooms.get(serverId);
        if (!room) {
          const initialRules: Record<string, boolean> = { ...SURVIVAL_DEFAULT_RULES };
          if (msg.rules && typeof msg.rules === 'object') {
            for (const key of Object.keys(SURVIVAL_DEFAULT_RULES)) {
              if (typeof msg.rules[key] === 'boolean') {
                initialRules[key] = msg.rules[key];
              }
            }
          }
          const initialBlockEdits = new Map<string, SurvivalBlockId>();
          if (msg.blockEdits && typeof msg.blockEdits === 'object') {
            for (const [k, v] of Object.entries(msg.blockEdits)) {
              if (typeof v === 'string') {
                initialBlockEdits.set(k, v as SurvivalBlockId);
              }
            }
          }
          room = {
            serverId,
            seed: Number(msg.seed || 4242),
            worldTimeSec: Number(msg.worldTimeSec ?? 120),
            rules: initialRules,
            blockEdits: initialBlockEdits,
            chunkCache: new Map(),
            players: new Map(),
            sockets: new Map(),
            mobs: [],
            animals: [],
            lastMobSpawnCheck: 0,
            lastAnimalSpawnCheck: 0,
            lastEntityBroadcast: 0,
            lastFishCatchByPlayer: new Map(),
            chatRateLimits: new Map(),
            chat: [],
          };
          survivalRooms.set(serverId, room);
        }

        const prevWs = room.sockets.get(playerId);
        if (prevWs && prevWs !== ws) {
          socketToSurvival.delete(prevWs);
          try {
            prevWs.close();
          } catch {}
        }

        const name = stripEmojis(String(msg.name || 'Survivor')).slice(0, 24) || 'Survivor';
        const avatar =
          msg.avatar && typeof msg.avatar === 'object'
            ? msg.avatar
            : { name, color: '#38bdf8', eyeStyle: 'normal', hat: 'none', trail: 'none' };

        const player: SurvivalRoomPlayer = {
          playerId,
          name,
          avatar,
          x: Number(msg.x || 0),
          y: Number(msg.y || 0),
          vx: 0,
          vy: 0,
          faceRight: msg.faceRight !== false,
          hp: Math.max(0, Math.min(100, Number(msg.hp ?? 100))),
          heldItem: String(msg.heldItem || 'wood_pickaxe'),
          updatedAt: Date.now(),
        };

        room.players.set(playerId, player);
        room.sockets.set(playerId, ws);
        socketToSurvival.set(ws, { serverId, playerId });

        const blockEditsObj: Record<string, string> = {};
        for (const [k, v] of room.blockEdits.entries()) {
          blockEditsObj[k] = v;
        }

        sendWsJson(ws, {
          type: 'survival_state',
          serverId,
          rules: room.rules,
          blockEdits: blockEditsObj,
          players: Array.from(room.players.values()),
          chat: room.chat.slice(-40),
          mobs: room.mobs,
          animals: room.animals,
          worldTime: room.worldTimeSec,
        });

        broadcastToSurvivalRoom(
          serverId,
          {
            type: 'survival_peer_join',
            serverId,
            player,
          },
          playerId
        );
        return;
      }

      if (msg.type === 'survival_leave') {
        leaveSurvivalSocket(ws);
        return;
      }

      const meta = socketToSurvival.get(ws);
      if (!meta) return;
      const room = survivalRooms.get(meta.serverId);
      if (!room) return;

      if (msg.type === 'survival_player_pos') {
        const player = room.players.get(meta.playerId);
        if (!player) return;
        player.x = Number(msg.x || 0);
        player.y = Number(msg.y || 0);
        player.vx = Number(msg.vx || 0);
        player.vy = Number(msg.vy || 0);
        player.faceRight = Boolean(msg.faceRight);
        player.hp = Math.max(0, Math.min(100, Number(msg.hp ?? player.hp)));
        if (typeof msg.heldItem === 'string') {
          player.heldItem = msg.heldItem.slice(0, 32);
        }
        player.updatedAt = Date.now();

        broadcastToSurvivalRoom(
          meta.serverId,
          {
            type: 'survival_peer_pos',
            serverId: meta.serverId,
            player,
          },
          meta.playerId
        );
        return;
      }

      if (msg.type === 'survival_block_edit') {
        const x = Math.round(Number(msg.x));
        const y = Math.round(Number(msg.y));
        const blockId = String(msg.blockId || 'air').slice(0, 32) as SurvivalBlockId;
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        const key = `${x},${y}`;
        room.blockEdits.set(key, blockId);

        const chunkX = Math.floor(x / CHUNK_WIDTH);
        const lx = ((x % CHUNK_WIDTH) + CHUNK_WIDTH) % CHUNK_WIDTH;
        const cached = room.chunkCache.get(chunkX);
        if (cached && cached[lx] && y >= 0 && y < WORLD_HEIGHT) {
          cached[lx][y] = blockId;
        }

        broadcastToSurvivalRoom(
          meta.serverId,
          {
            type: 'survival_block_edit',
            serverId: meta.serverId,
            x,
            y,
            blockId,
            byPlayerId: meta.playerId,
          },
          meta.playerId
        );
        return;
      }

      if (msg.type === 'survival_attack') {
        const player = room.players.get(meta.playerId);
        const px = Number(msg.x ?? player?.x ?? 0);
        const py = Number(msg.y ?? player?.y ?? 0);
        const dmg = Math.max(1, Math.min(100, Number(msg.damage || 10)));
        const now = Date.now();
        let mutated = false;

        if (msg.fishFromWater) {
          const lastFish = room.lastFishCatchByPlayer.get(meta.playerId) || 0;
          if (now - lastFish >= 900) {
            room.lastFishCatchByPlayer.set(meta.playerId, now);
            sendWsJson(ws, {
              type: 'survival_reward',
              coins: 0,
              items: [{ item: 'raw_fish', count: 1 }],
            });
          }
          return;
        }

        const targetMobId = msg.targetMobId ? String(msg.targetMobId) : '';
        const targetAnimalId = msg.targetAnimalId ? String(msg.targetAnimalId) : '';
        const hasSpecificTarget = Boolean(targetMobId || targetAnimalId);

        const nextMobs: SurvivalMob[] = [];
        for (const mob of room.mobs) {
          const hitTarget = targetMobId
            ? mob.id === targetMobId
            : !hasSpecificTarget && Math.hypot(mob.x + 14 - px, mob.y + 14 - py) <= 95;
          if (hitTarget) {
            mutated = true;
            const nextHp = mob.hp - dmg;
            mob.hitFlashUntil = now + 150;
            mob.vx = mob.x + 14 >= px ? 180 : -180;
            mob.vy = -220;
            if (nextHp <= 0) {
              const reward = getMobDefeatReward(mob.kind);
              sendWsJson(ws, { type: 'survival_reward', coins: reward.coins, items: reward.items });
              continue;
            }
            mob.hp = nextHp;
          }
          nextMobs.push(mob);
        }
        room.mobs = nextMobs;

        const nextAnimals: SurvivalAnimal[] = [];
        for (const animal of room.animals) {
          const hitTarget = targetAnimalId
            ? animal.id === targetAnimalId
            : !hasSpecificTarget && Math.hypot(animal.x + 12 - px, animal.y + 10 - py) <= 95;
          if (hitTarget) {
            mutated = true;
            if (animal.kind === 'fish') {
              const items: Array<{ item: string; count: number }> = [
                { item: 'raw_fish', count: 1 },
              ];
              if (Math.random() < 0.2) items.push({ item: 'coral', count: 1 });
              sendWsJson(ws, { type: 'survival_reward', coins: 0, items });
              continue;
            }
            const nextHp = animal.hp - dmg;
            animal.hitFlashUntil = now + 150;
            animal.vx = animal.x + 12 >= px ? 110 : -110;
            if (nextHp <= 0) {
              sendWsJson(ws, {
                type: 'survival_reward',
                coins: 0,
                items: [{ item: 'raw_meat', count: 1 }],
              });
              continue;
            }
            animal.hp = nextHp;
          }
          nextAnimals.push(animal);
        }
        room.animals = nextAnimals;

        if (mutated) {
          room.lastEntityBroadcast = now;
          broadcastToSurvivalRoom(meta.serverId, {
            type: 'survival_mob_sync',
            serverId: meta.serverId,
            mobs: room.mobs,
            animals: room.animals,
            worldTime: room.worldTimeSec,
          });
        }
        return;
      }

      if (msg.type === 'survival_set_time') {
        const nextTime = Math.max(
          0,
          Math.min(DAY_CYCLE_SECONDS - 1, Number(msg.worldTimeSec ?? 120))
        );
        room.worldTimeSec = nextTime;
        if (nextTime < DAY_CYCLE_SECONDS * 0.5) {
          room.mobs = room.mobs.filter((m) => {
            const mTx = Math.floor(m.x / BLOCK_SIZE);
            const mSy = getSurfaceHeight(
              room.seed,
              mTx,
              getBiomeForWorldX(room.seed, mTx)
            );
            return m.y > (mSy + 5) * BLOCK_SIZE;
          });
        }
        broadcastToSurvivalRoom(meta.serverId, {
          type: 'survival_mob_sync',
          serverId: meta.serverId,
          mobs: room.mobs,
          animals: room.animals,
          worldTime: room.worldTimeSec,
        });
        return;
      }

      if (msg.type === 'survival_chat') {
        const player = room.players.get(meta.playerId);
        const rawText = stripEmojis(String(msg.text || '')).trim().slice(0, 180);
        if (!rawText) return;
        const nowMs = Date.now();
        if (!msg.system) {
          const tracker = room.chatRateLimits.get(meta.playerId) || {
            lastAt: 0,
            recentTs: [],
            lastText: '',
            lastTextAt: 0,
          };
          const recentTs = tracker.recentTs.filter((ts) => nowMs - ts <= 8_000);
          const norm = rawText.toLowerCase();
          if (
            nowMs - tracker.lastAt < 900 ||
            recentTs.length >= 5 ||
            (tracker.lastText === norm && nowMs - tracker.lastTextAt < 5_000)
          ) {
            sendWsJson(ws, {
              type: 'survival_chat',
              serverId: meta.serverId,
              entry: {
                id: `spam_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
                playerId: 'system',
                name: 'Anti-Spam',
                text: 'Slow down! Wait a moment before sending another message.',
                system: true,
                ts: nowMs,
              },
            });
            return;
          }
          recentTs.push(nowMs);
          room.chatRateLimits.set(meta.playerId, {
            lastAt: nowMs,
            recentTs,
            lastText: norm,
            lastTextAt: nowMs,
          });
        }
        const entry: SurvivalChatEntry = {
          id: `schat_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: meta.playerId,
          name: player?.name || 'Survivor',
          text: rawText,
          system: Boolean(msg.system),
          ts: nowMs,
        };
        room.chat.push(entry);
        if (room.chat.length > 60) {
          room.chat = room.chat.slice(-60);
        }
        broadcastToSurvivalRoom(meta.serverId, {
          type: 'survival_chat',
          serverId: meta.serverId,
          entry,
        });
        return;
      }

      if (msg.type === 'survival_rule') {
        const rule = String(msg.rule || '').trim().toLowerCase();
        if (!(rule in SURVIVAL_DEFAULT_RULES)) return;
        const enabled = Boolean(msg.enabled);
        room.rules[rule] = enabled;

        const player = room.players.get(meta.playerId);
        const sysEntry: SurvivalChatEntry = {
          id: `schat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          playerId: 'system',
          name: 'Server',
          text: `${player?.name || 'Player'} ${enabled ? 'enabled' : 'disabled'} ${rule}`,
          system: true,
          ts: Date.now(),
        };
        room.chat.push(sysEntry);
        if (room.chat.length > 60) {
          room.chat = room.chat.slice(-60);
        }

        broadcastToSurvivalRoom(meta.serverId, {
          type: 'survival_rule',
          serverId: meta.serverId,
          rule,
          enabled,
          rules: room.rules,
          entry: sysEntry,
        });
      }
    });

    ws.on('close', () => {
      leaveSurvivalSocket(ws);
    });
  });

  // =========================================================================
  // Single Shared 2D Pet Market WebSocket Room (/ws/pet-market)
  // =========================================================================
  interface MarketRoomPlayer {
    playerId: string;
    name: string;
    avatar: Record<string, any>;
    standIndex: number;
    equippedPetIds: string[];
    x: number;
    y: number;
    vx: number;
    vy: number;
    faceRight: boolean;
    updatedAt: number;
  }

  const marketPlayers = new Map<string, MarketRoomPlayer>();
  const marketSockets = new Map<string, WebSocket>();
  const socketToMarketPlayerId = new WeakMap<WebSocket, string>();

  function broadcastToMarket(payload: any, excludePlayerId?: string) {
    const raw = JSON.stringify(payload);
    for (const [pid, clientWs] of marketSockets.entries()) {
      if (excludePlayerId && pid === excludePlayerId) continue;
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(raw);
      }
    }
  }

  function leaveMarketSocket(ws: WebSocket) {
    const playerId = socketToMarketPlayerId.get(ws);
    if (!playerId) return;
    socketToMarketPlayerId.delete(ws);

    if (marketSockets.get(playerId) === ws) {
      marketSockets.delete(playerId);
      marketPlayers.delete(playerId);
      broadcastToMarket({
        type: 'market_peer_leave',
        playerId,
      });
    }
  }

  marketWss.on('connection', (ws: WebSocket) => {
    wsAliveMap.set(ws, true);
    ws.on('pong', () => {
      wsAliveMap.set(ws, true);
    });

    ws.on('message', (rawMsg) => {
      let msg: any;
      try {
        msg = JSON.parse(rawMsg.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      wsAliveMap.set(ws, true);

      if (msg.type === 'ping') {
        sendWsJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'market_join') {
        const playerId = String(msg.playerId || '').trim().slice(0, 128);
        if (!playerId) return;

        leaveMarketSocket(ws);

        const prevWs = marketSockets.get(playerId);
        if (prevWs && prevWs !== ws) {
          socketToMarketPlayerId.delete(prevWs);
          try {
            prevWs.close();
          } catch {}
        }

        const name = stripEmojis(String(msg.name || 'Trader')).slice(0, 32) || 'Trader';
        const avatar =
          msg.avatar && typeof msg.avatar === 'object'
            ? msg.avatar
            : { name, color: '#38bdf8', eyeStyle: 'normal', hat: 'none', trail: 'none' };
        const standIndex = Math.max(0, Math.floor(Number(msg.standIndex || 0)));
        const equippedPetIds = Array.isArray(msg.equippedPetIds)
          ? msg.equippedPetIds.map((x: unknown) => String(x).slice(0, 48)).slice(0, 2)
          : [];

        const player: MarketRoomPlayer = {
          playerId,
          name,
          avatar,
          standIndex,
          equippedPetIds,
          x: Number(msg.x || 0),
          y: Number(msg.y || 0),
          vx: 0,
          vy: 0,
          faceRight: msg.faceRight !== false,
          updatedAt: Date.now(),
        };

        marketPlayers.set(playerId, player);
        marketSockets.set(playerId, ws);
        socketToMarketPlayerId.set(ws, playerId);

        sendWsJson(ws, {
          type: 'market_state',
          players: Array.from(marketPlayers.values()),
        });

        broadcastToMarket(
          {
            type: 'market_peer_join',
            player,
          },
          playerId
        );
        return;
      }

      if (msg.type === 'market_leave') {
        leaveMarketSocket(ws);
        return;
      }

      const playerId = socketToMarketPlayerId.get(ws);
      if (!playerId) return;
      const player = marketPlayers.get(playerId);
      if (!player) return;

      if (msg.type === 'market_pos') {
        player.x = Number(msg.x || 0);
        player.y = Number(msg.y || 0);
        player.vx = Number(msg.vx || 0);
        player.vy = Number(msg.vy || 0);
        player.faceRight = Boolean(msg.faceRight);
        if (typeof msg.standIndex === 'number' && Number.isFinite(msg.standIndex)) {
          player.standIndex = Math.max(0, Math.floor(msg.standIndex));
        }
        if (Array.isArray(msg.equippedPetIds)) {
          player.equippedPetIds = msg.equippedPetIds
            .map((x: unknown) => String(x).slice(0, 48))
            .slice(0, 2);
        }
        player.updatedAt = Date.now();

        broadcastToMarket(
          {
            type: 'market_peer_pos',
            player,
          },
          playerId
        );
        return;
      }

      if (msg.type === 'market_sale_notify') {
        const sellerId = String(msg.sellerId || '').trim().slice(0, 128);
        const petName = stripEmojis(String(msg.petName || 'Pet')).slice(0, 48);
        const buyerName = stripEmojis(String(msg.buyerName || player.name)).slice(0, 32);
        const price = Math.max(1, Math.floor(Number(msg.price || 1)));
        if (!sellerId) return;

        const sellerSocket = marketSockets.get(sellerId);
        if (sellerSocket && sellerSocket.readyState === WebSocket.OPEN) {
          sendWsJson(sellerSocket, {
            type: 'market_sale',
            sellerId,
            buyerId: playerId,
            buyerName,
            petName,
            price,
          });
        }
      }
    });

    ws.on('close', () => {
      leaveMarketSocket(ws);
    });
  });

  // Cubio Servers Wi-Fi Relay (100% tab-hosted & in-memory; stops automatically if host tab/computer turns off)
  interface WifiServerSharedMap {
    ownerPeerId: string;
    ownerName: string;
    ownerAvatar: Record<string, any>;
    map: Record<string, any>;
  }

  interface WifiServerPeerRecord {
    peerId: string;
    name: string;
    avatar: Record<string, any>;
    networkKey: string;
    activityLabel: string;
    activeMapId: string | null;
    activeMapTitle: string | null;
    sharedMaps: Record<string, any>[];
    joinedServerId: string | null;
    ws: WebSocket;
    joinedAt: number;
    updatedAt: number;
  }

  interface WifiServerChatEntry {
    id: string;
    senderPeerId: string;
    senderName: string;
    senderAvatar: Record<string, any>;
    text: string;
    createdAt: number;
  }

  interface HostedWifiServerRecord {
    serverId: string;
    hostPeerId: string;
    hostName: string;
    hostAvatar: Record<string, any>;
    serverName: string;
    motd: string;
    networkKey: string;
    hostWs: WebSocket;
    startedAt: number;
    memberPeerIds: Set<string>;
    chatMessages: WifiServerChatEntry[];
  }

  const wifiServerPeers = new Map<string, WifiServerPeerRecord>();
  const socketToServerPeerId = new Map<WebSocket, string>();
  const hostedWifiServers = new Map<string, HostedWifiServerRecord>();

  function isValidIpv4(ip: string): boolean {
    const m = ip.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!m) return false;
    return [m[1], m[2], m[3], m[4]].every((oct) => {
      const n = Number(oct);
      return Number.isInteger(n) && n >= 0 && n <= 255;
    });
  }

  function expandIpv6(ip: string): string | null {
    const clean = ip.trim().toLowerCase().split('%')[0];
    if (!clean.includes(':')) return null;
    if (clean.includes('.')) return null;
    const halves = clean.split('::');
    if (halves.length > 2) return null;
    const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
    const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
    const missing = 8 - (left.length + right.length);
    if (halves.length === 1 && missing !== 0) return null;
    if (missing < 0) return null;
    const groups = [...left, ...Array(missing).fill('0'), ...right];
    if (groups.length !== 8) return null;
    return groups.map((g) => g.padStart(4, '0')).join(':');
  }

  function sanitizeManualGroupCode(raw: unknown): string {
    return String(raw || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 20);
  }

  function makeWifiLabel(netKey: string): string {
    if (netKey === 'local-wifi') return 'Local Wi-Fi';
    if (netKey.startsWith('grp:')) {
      return `Group ${netKey.slice(4)}`;
    }
    const shortHash = crypto.createHash('sha256').update(netKey).digest('hex').slice(0, 4).toUpperCase();
    return `Wi-Fi #${shortHash}`;
  }

  function resolveServerNetworkKey(
    req: http.IncomingMessage,
    reportedIpv4?: unknown,
    manualGroupCode?: unknown
  ): string {
    const grp = sanitizeManualGroupCode(manualGroupCode);
    if (grp) return `grp:${grp}`;

    const rep = typeof reportedIpv4 === 'string' ? reportedIpv4.trim() : '';
    if (rep && isValidIpv4(rep) && !isPrivateOrLocalIp(rep)) {
      return `pub:${rep}`;
    }

    const base = getWifiNetworkKey(req);
    if (base.startsWith('net:') && base.includes(':')) {
      const ip = base.slice(4).toLowerCase();
      const expanded = expandIpv6(ip);
      if (expanded) {
        return `v6:${expanded.split(':').slice(0, 4).join(':')}`;
      }
      const parts = ip.split(':').slice(0, 4).join(':');
      if (parts) return `v6:${parts}`;
    }
    return base;
  }

  function getServerNetworkKey(req: http.IncomingMessage): string {
    return resolveServerNetworkKey(req);
  }

  function isSameServerWifi(netA: string, netB: string): boolean {
    return isSameWifiNetwork(netA, netB) || netA === netB;
  }

  function findActiveServerOnWifi(networkKey: string): HostedWifiServerRecord | null {
    let found: HostedWifiServerRecord | null = null;
    for (const [id, srv] of Array.from(hostedWifiServers.entries())) {
      const hostPeer = wifiServerPeers.get(srv.hostPeerId);
      if (
        srv.hostWs.readyState !== WebSocket.OPEN ||
        !hostPeer ||
        hostPeer.ws.readyState !== WebSocket.OPEN
      ) {
        hostedWifiServers.delete(id);
        continue;
      }
      if (isSameServerWifi(srv.networkKey, networkKey)) {
        if (!found || srv.startedAt < found.startedAt) {
          found = srv;
        }
      }
    }
    return found;
  }

  function sanitizeSharedMapsList(rawMaps: unknown): Record<string, any>[] {
    if (!Array.isArray(rawMaps)) return [];
    const cleaned: Record<string, any>[] = [];
    const seen = new Set<string>();
    for (const item of rawMaps) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, any>;
      const id = String(m.id || '').trim();
      if (!id || seen.has(id) || !Array.isArray(m.elements)) continue;
      seen.add(id);
      cleaned.push({
        ...m,
        id,
        title: censorMapTitleForDisplay(String(m.title || 'Untitled Map')).slice(0, 60) || 'Untitled Map',
        description: stripEmojis(String(m.description || '')).slice(0, 180),
        elements: m.elements.slice(0, 4000),
      });
      if (cleaned.length >= 40) break;
    }
    return cleaned;
  }

  function serializePeerPublic(p: WifiServerPeerRecord) {
    return {
      peerId: p.peerId,
      name: p.name,
      avatar: p.avatar,
      activityLabel: p.activityLabel,
      activeMapId: p.activeMapId,
      activeMapTitle: p.activeMapTitle,
      joinedServerId: p.joinedServerId,
      mapsCount: p.sharedMaps.length,
      joinedAt: p.joinedAt,
      updatedAt: p.updatedAt,
    };
  }

  function serializeServerSummary(srv: HostedWifiServerRecord) {
    const activeMembers = Array.from(srv.memberPeerIds).filter((pid) => {
      const p = wifiServerPeers.get(pid);
      return p && p.ws.readyState === WebSocket.OPEN;
    });
    return {
      serverId: srv.serverId,
      hostPeerId: srv.hostPeerId,
      hostName: srv.hostName,
      hostAvatar: srv.hostAvatar,
      serverName: srv.serverName,
      motd: srv.motd,
      startedAt: srv.startedAt,
      memberCount: activeMembers.length,
    };
  }

  function serializeServerState(srv: HostedWifiServerRecord) {
    const members = Array.from(srv.memberPeerIds)
      .map((pid) => wifiServerPeers.get(pid))
      .filter((p): p is WifiServerPeerRecord => Boolean(p && p.ws.readyState === WebSocket.OPEN))
      .map(serializePeerPublic)
      .sort((a, b) => (a.peerId === srv.hostPeerId ? -1 : b.peerId === srv.hostPeerId ? 1 : a.name.localeCompare(b.name)));

    const wifiMaps: WifiServerSharedMap[] = [];
    const seenMapIds = new Set<string>();
    const candidatePeers: WifiServerPeerRecord[] = [];
    for (const pid of srv.memberPeerIds) {
      const mp = wifiServerPeers.get(pid);
      if (mp && mp.ws.readyState === WebSocket.OPEN) candidatePeers.push(mp);
    }
    for (const p of wifiServerPeers.values()) {
      if (p.ws.readyState !== WebSocket.OPEN) continue;
      if (!isSameServerWifi(p.networkKey, srv.networkKey)) continue;
      if (!srv.memberPeerIds.has(p.peerId)) candidatePeers.push(p);
    }
    for (const p of candidatePeers) {
      for (const m of p.sharedMaps) {
        const mid = String(m.id || '').trim();
        if (!mid || seenMapIds.has(mid)) continue;
        seenMapIds.add(mid);
        wifiMaps.push({
          ownerPeerId: p.peerId,
          ownerName: p.name,
          ownerAvatar: p.avatar,
          map: m,
        });
      }
    }

    return {
      ...serializeServerSummary(srv),
      members,
      wifiMaps,
      chatMessages: srv.chatMessages.slice(-100),
    };
  }

  function broadcastWifiDirectory(networkKey: string) {
    // Prune any dead servers first so stale records never block new hosts
    for (const [id, srv] of Array.from(hostedWifiServers.entries())) {
      const hostPeer = wifiServerPeers.get(srv.hostPeerId);
      if (
        srv.hostWs.readyState !== WebSocket.OPEN ||
        !hostPeer ||
        hostPeer.ws.readyState !== WebSocket.OPEN
      ) {
        hostedWifiServers.delete(id);
      }
    }

    const visibleServers: ReturnType<typeof serializeServerSummary>[] = [];
    for (const srv of hostedWifiServers.values()) {
      if (!isSameServerWifi(srv.networkKey, networkKey)) continue;
      visibleServers.push(serializeServerSummary(srv));
    }
    visibleServers.sort((a, b) => a.startedAt - b.startedAt);
    // Guarantee at most one active server advertised per Wi-Fi
    const primaryServers = visibleServers.length > 0 ? [visibleServers[0]] : [];

    const visiblePeers: ReturnType<typeof serializePeerPublic>[] = [];
    for (const peer of wifiServerPeers.values()) {
      if (peer.ws.readyState !== WebSocket.OPEN) continue;
      if (!isSameServerWifi(peer.networkKey, networkKey)) continue;
      visiblePeers.push(serializePeerPublic(peer));
    }
    visiblePeers.sort((a, b) => a.name.localeCompare(b.name));

    const networkLabel = makeWifiLabel(networkKey);
    for (const peer of wifiServerPeers.values()) {
      if (peer.ws.readyState !== WebSocket.OPEN) continue;
      if (!isSameServerWifi(peer.networkKey, networkKey)) continue;
      sendWsJson(peer.ws, {
        type: 'directory_update',
        servers: primaryServers,
        wifiPeers: visiblePeers,
        networkLabel,
        networkDetected: true,
        transport: 'websocket',
      });
    }
  }

  function broadcastJoinedServerState(srv: HostedWifiServerRecord) {
    const state = serializeServerState(srv);
    for (const pid of srv.memberPeerIds) {
      const mp = wifiServerPeers.get(pid);
      if (!mp || mp.ws.readyState !== WebSocket.OPEN) continue;
      sendWsJson(mp.ws, {
        type: 'server_state',
        server: state,
      });
    }
  }

  function closeHostedServerByHostPeer(hostPeerId: string, reason = 'Host tab closed or went offline.') {
    let closedSrv: HostedWifiServerRecord | null = null;
    for (const srv of hostedWifiServers.values()) {
      if (srv.hostPeerId === hostPeerId) {
        closedSrv = srv;
        break;
      }
    }
    if (!closedSrv) return;
    hostedWifiServers.delete(closedSrv.serverId);

    for (const pid of closedSrv.memberPeerIds) {
      const mp = wifiServerPeers.get(pid);
      if (!mp) continue;
      if (mp.joinedServerId === closedSrv.serverId) {
        mp.joinedServerId = null;
      }
      if (mp.ws.readyState === WebSocket.OPEN) {
        sendWsJson(mp.ws, {
          type: 'server_closed',
          serverId: closedSrv.serverId,
          serverName: closedSrv.serverName,
          reason,
        });
      }
    }
    broadcastWifiDirectory(closedSrv.networkKey);
  }

  function removeServerPeerSocket(ws: WebSocket) {
    const peerId = socketToServerPeerId.get(ws);
    if (!peerId) return;
    socketToServerPeerId.delete(ws);

    const peer = wifiServerPeers.get(peerId);
    if (!peer || peer.ws !== ws) return;

    wifiServerPeers.delete(peerId);
    closeHostedServerByHostPeer(peerId, 'Server host turned off or closed their tab.');

    if (peer.joinedServerId) {
      const srv = hostedWifiServers.get(peer.joinedServerId);
      if (srv) {
        srv.memberPeerIds.delete(peerId);
        broadcastJoinedServerState(srv);
      }
    }

    for (const srv of hostedWifiServers.values()) {
      if (srv.memberPeerIds.has(peerId)) {
        srv.memberPeerIds.delete(peerId);
        broadcastJoinedServerState(srv);
      } else if (isSameServerWifi(srv.networkKey, peer.networkKey)) {
        broadcastJoinedServerState(srv);
      }
    }

    broadcastWifiDirectory(peer.networkKey);
  }

  serversWss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    wsAliveMap.set(ws, true);
    ws.on('pong', () => {
      wsAliveMap.set(ws, true);
    });

    ws.on('message', (rawMsg) => {
      let msg: any;
      try {
        msg = JSON.parse(rawMsg.toString());
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      wsAliveMap.set(ws, true);

      if (msg.type === 'ping') {
        sendWsJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'register_peer') {
        const peerId = String(msg.peerId || '').trim().slice(0, 128);
        if (!peerId) return;

        const existingSocketPeerId = socketToServerPeerId.get(ws);
        if (existingSocketPeerId && existingSocketPeerId !== peerId) {
          removeServerPeerSocket(ws);
        }

        const prevPeer = wifiServerPeers.get(peerId);
        if (prevPeer && prevPeer.ws !== ws) {
          socketToServerPeerId.delete(prevPeer.ws);
          try {
            prevPeer.ws.close();
          } catch {}
        }

        const name = stripEmojis(String(msg.name || 'Player')).slice(0, 32) || 'Player';
        const avatar =
          msg.avatar && typeof msg.avatar === 'object'
            ? msg.avatar
            : { name, color: '#ff9429', eyeStyle: 'normal', hat: 'none', trail: 'none' };
        const activityLabel =
          stripEmojis(String(msg.activityLabel || 'On Cubio')).slice(0, 72) || 'On Cubio';
        const activeMapId = msg.activeMapId ? String(msg.activeMapId).slice(0, 80) : null;
        const activeMapTitle = msg.activeMapTitle
          ? stripEmojis(String(msg.activeMapTitle)).slice(0, 60)
          : null;
        const sharedMaps = Array.isArray(msg.maps)
          ? sanitizeSharedMapsList(msg.maps)
          : prevPeer?.sharedMaps || [];
        const resolvedNetKey = resolveServerNetworkKey(
          req,
          msg.reportedIpv4,
          msg.manualGroupCode
        );

        const record: WifiServerPeerRecord = {
          peerId,
          name,
          avatar,
          networkKey: resolvedNetKey,
          activityLabel,
          activeMapId,
          activeMapTitle,
          sharedMaps,
          joinedServerId:
            prevPeer?.joinedServerId && hostedWifiServers.has(prevPeer.joinedServerId)
              ? prevPeer.joinedServerId
              : null,
          ws,
          joinedAt: prevPeer?.joinedAt || Date.now(),
          updatedAt: Date.now(),
        };

        wifiServerPeers.set(peerId, record);
        socketToServerPeerId.set(ws, peerId);
        if (prevPeer && prevPeer.networkKey !== resolvedNetKey) {
          broadcastWifiDirectory(prevPeer.networkKey);
        }
        broadcastWifiDirectory(resolvedNetKey);
        if (record.joinedServerId) {
          const srv = hostedWifiServers.get(record.joinedServerId);
          if (srv) broadcastJoinedServerState(srv);
        }
        return;
      }

      const peerId = socketToServerPeerId.get(ws);
      if (!peerId) return;
      const peer = wifiServerPeers.get(peerId);
      if (!peer) return;

      if (msg.type === 'update_presence') {
        if (msg.name) {
          peer.name = stripEmojis(String(msg.name)).slice(0, 32) || peer.name;
        }
        if (msg.avatar && typeof msg.avatar === 'object') {
          peer.avatar = msg.avatar;
        }
        if (typeof msg.activityLabel === 'string') {
          peer.activityLabel =
            stripEmojis(msg.activityLabel).slice(0, 72) || 'On Cubio';
        }
        peer.activeMapId = msg.activeMapId ? String(msg.activeMapId).slice(0, 80) : null;
        peer.activeMapTitle = msg.activeMapTitle
          ? stripEmojis(String(msg.activeMapTitle)).slice(0, 60)
          : null;
        peer.updatedAt = Date.now();

        for (const srv of hostedWifiServers.values()) {
          if (srv.hostPeerId === peer.peerId) {
            srv.hostName = peer.name;
            srv.hostAvatar = peer.avatar;
          }
          if (srv.memberPeerIds.has(peer.peerId)) {
            broadcastJoinedServerState(srv);
          }
        }
        broadcastWifiDirectory(peer.networkKey);
        return;
      }

      if (msg.type === 'update_maps') {
        peer.sharedMaps = sanitizeSharedMapsList(msg.maps);
        peer.updatedAt = Date.now();
        for (const srv of hostedWifiServers.values()) {
          if (isSameServerWifi(srv.networkKey, peer.networkKey)) {
            broadcastJoinedServerState(srv);
          }
        }
        broadcastWifiDirectory(peer.networkKey);
        return;
      }

      if (msg.type === 'update_network') {
        const nextNetKey = resolveServerNetworkKey(
          req,
          msg.reportedIpv4,
          msg.manualGroupCode
        );
        if (nextNetKey !== peer.networkKey) {
          const oldNetKey = peer.networkKey;
          // If this peer was hosting a server, move the server only if destination Wi-Fi has no active server
          let hostedByMe: HostedWifiServerRecord | null = null;
          for (const srv of hostedWifiServers.values()) {
            if (srv.hostPeerId === peer.peerId) {
              hostedByMe = srv;
              break;
            }
          }
          peer.networkKey = nextNetKey;
          if (hostedByMe) {
            const clash = findActiveServerOnWifi(nextNetKey);
            if (clash && clash.serverId !== hostedByMe.serverId) {
              closeHostedServerByHostPeer(
                peer.peerId,
                `Switched networks — joined ${clash.serverName} instead.`
              );
              peer.joinedServerId = clash.serverId;
              clash.memberPeerIds.add(peer.peerId);
              sendWsJson(ws, {
                type: 'server_exists_redirect',
                serverId: clash.serverId,
                serverName: clash.serverName,
                hostName: clash.hostName,
                message: `Only one Cubio Server can exist on this Wi-Fi. Joined ${clash.serverName} instead.`,
              });
              broadcastJoinedServerState(clash);
            } else {
              hostedByMe.networkKey = nextNetKey;
              broadcastJoinedServerState(hostedByMe);
            }
          } else if (peer.joinedServerId) {
            const curSrv = hostedWifiServers.get(peer.joinedServerId);
            if (curSrv && !isSameServerWifi(curSrv.networkKey, nextNetKey)) {
              curSrv.memberPeerIds.delete(peer.peerId);
              peer.joinedServerId = null;
              broadcastJoinedServerState(curSrv);
            }
          }
          broadcastWifiDirectory(oldNetKey);
          broadcastWifiDirectory(nextNetKey);
        } else {
          broadcastWifiDirectory(peer.networkKey);
        }
        return;
      }

      if (msg.type === 'host_start') {
        const cleanServerName =
          censorMapTitleForDisplay(
            stripEmojis(String(msg.serverName || `${peer.name}'s Server`))
          ).slice(0, 48) || `${peer.name}'s Server`;
        const cleanMotd =
          stripEmojis(String(msg.motd || 'Play Wi-Fi maps together and chat live')).slice(
            0,
            100
          ) || 'Play Wi-Fi maps together and chat live';

        let existingSrv: HostedWifiServerRecord | null = null;
        for (const srv of hostedWifiServers.values()) {
          if (srv.hostPeerId === peer.peerId) {
            existingSrv = srv;
            break;
          }
        }

        if (existingSrv) {
          existingSrv.serverName = cleanServerName;
          existingSrv.motd = cleanMotd;
          existingSrv.hostWs = ws;
          existingSrv.hostName = peer.name;
          existingSrv.hostAvatar = peer.avatar;
          existingSrv.networkKey = peer.networkKey;
          existingSrv.memberPeerIds.add(peer.peerId);
          peer.joinedServerId = existingSrv.serverId;
          broadcastWifiDirectory(peer.networkKey);
          broadcastJoinedServerState(existingSrv);
          return;
        }

        // STRICT RULE: Only ONE Cubio Server may exist per Wi-Fi network.
        // If one already exists, refuse creating a second server and join the existing one.
        const existingOnWifi = findActiveServerOnWifi(peer.networkKey);
        if (existingOnWifi && existingOnWifi.hostPeerId !== peer.peerId) {
          if (peer.joinedServerId && peer.joinedServerId !== existingOnWifi.serverId) {
            const oldSrv = hostedWifiServers.get(peer.joinedServerId);
            if (oldSrv) {
              oldSrv.memberPeerIds.delete(peer.peerId);
              broadcastJoinedServerState(oldSrv);
            }
          }
          peer.joinedServerId = existingOnWifi.serverId;
          existingOnWifi.memberPeerIds.add(peer.peerId);
          sendWsJson(ws, {
            type: 'server_exists_redirect',
            serverId: existingOnWifi.serverId,
            serverName: existingOnWifi.serverName,
            hostName: existingOnWifi.hostName,
            message: `Only one Cubio Server can exist on this Wi-Fi. Joined "${existingOnWifi.serverName}" instead.`,
          });
          broadcastWifiDirectory(peer.networkKey);
          broadcastJoinedServerState(existingOnWifi);
          return;
        }

        const serverId = `srv_${crypto.randomBytes(4).toString('hex')}`;
        const created: HostedWifiServerRecord = {
          serverId,
          hostPeerId: peer.peerId,
          hostName: peer.name,
          hostAvatar: peer.avatar,
          serverName: cleanServerName,
          motd: cleanMotd,
          networkKey: peer.networkKey,
          hostWs: ws,
          startedAt: Date.now(),
          memberPeerIds: new Set([peer.peerId]),
          chatMessages: [
            {
              id: `sys_${Date.now()}`,
              senderPeerId: 'system',
              senderName: 'Server',
              senderAvatar: peer.avatar,
              text: `${cleanServerName} is now online from ${peer.name}'s tab.`,
              createdAt: Date.now(),
            },
          ],
        };
        hostedWifiServers.set(serverId, created);

        if (peer.joinedServerId && peer.joinedServerId !== serverId) {
          const oldSrv = hostedWifiServers.get(peer.joinedServerId);
          if (oldSrv) {
            oldSrv.memberPeerIds.delete(peer.peerId);
            broadcastJoinedServerState(oldSrv);
          }
        }
        peer.joinedServerId = serverId;
        broadcastWifiDirectory(peer.networkKey);
        broadcastJoinedServerState(created);
        return;
      }

      if (msg.type === 'host_update') {
        for (const srv of hostedWifiServers.values()) {
          if (srv.hostPeerId === peer.peerId) {
            if (typeof msg.serverName === 'string' && msg.serverName.trim()) {
              srv.serverName =
                censorMapTitleForDisplay(stripEmojis(msg.serverName)).slice(0, 48) ||
                srv.serverName;
            }
            if (typeof msg.motd === 'string') {
              srv.motd = stripEmojis(msg.motd).slice(0, 100);
            }
            broadcastWifiDirectory(srv.networkKey);
            broadcastJoinedServerState(srv);
            break;
          }
        }
        return;
      }

      if (msg.type === 'host_stop') {
        closeHostedServerByHostPeer(peer.peerId, `${peer.name} turned off their tab server.`);
        return;
      }

      if (msg.type === 'join_server') {
        const targetServerId = String(msg.serverId || '').trim();
        const srv = hostedWifiServers.get(targetServerId);
        if (!srv || srv.hostWs.readyState !== WebSocket.OPEN) {
          sendWsJson(ws, {
            type: 'server_error',
            message: 'That Cubio Server is offline.',
          });
          return;
        }
        if (!isSameServerWifi(srv.networkKey, peer.networkKey)) {
          sendWsJson(ws, {
            type: 'server_error',
            message: 'You must be on the same Wi-Fi network to join that server.',
          });
          return;
        }

        if (peer.joinedServerId && peer.joinedServerId !== targetServerId) {
          const prevSrv = hostedWifiServers.get(peer.joinedServerId);
          if (prevSrv) {
            prevSrv.memberPeerIds.delete(peer.peerId);
            broadcastJoinedServerState(prevSrv);
          }
        }

        peer.joinedServerId = targetServerId;
        srv.memberPeerIds.add(peer.peerId);
        broadcastWifiDirectory(peer.networkKey);
        broadcastJoinedServerState(srv);
        return;
      }

      if (msg.type === 'leave_server') {
        if (peer.joinedServerId) {
          const prevSrv = hostedWifiServers.get(peer.joinedServerId);
          peer.joinedServerId = null;
          if (prevSrv) {
            prevSrv.memberPeerIds.delete(peer.peerId);
            broadcastJoinedServerState(prevSrv);
          }
          broadcastWifiDirectory(peer.networkKey);
        }
        return;
      }

      if (msg.type === 'chat_send') {
        const rawText = stripEmojis(String(msg.text || '')).trim().slice(0, 280);
        if (!rawText) return;
        const targetId = peer.joinedServerId;
        if (!targetId) return;
        const srv = hostedWifiServers.get(targetId);
        if (!srv) return;
        const cleanText = censorMapTitleForDisplay(rawText) || rawText;
        const entry: WifiServerChatEntry = {
          id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          senderPeerId: peer.peerId,
          senderName: peer.name,
          senderAvatar: peer.avatar,
          text: cleanText,
          createdAt: Date.now(),
        };
        srv.chatMessages.push(entry);
        if (srv.chatMessages.length > 100) {
          srv.chatMessages = srv.chatMessages.slice(-100);
        }
        broadcastJoinedServerState(srv);
      }
    });

    ws.on('close', () => {
      removeServerPeerSocket(ws);
    });
  });

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`CubioWorkshop server listening on http://0.0.0.0:${PORT}`);
  });

  // Chat wipe: delete every chat message from before today's midnight (see chatReset.ts for the
  // timezone). Runs at boot (catches downtime over midnight) and whenever the day rolls over.
  const runChatSweep = () => {
    try {
      sweepExpiredChatMessages(getServerFirestoreDb())
        .then((r) => {
          if (!r.skipped) {
            console.log(`[chat-reset] checked ${r.roomsChecked} rooms, deleted ${r.messagesDeleted} messages`);
          }
        })
        .catch((err) => console.warn('[chat-reset] failed:', err?.message || err));
    } catch (err: any) {
      console.warn('[chat-reset] could not start:', err?.message || err);
    }
  };
  const runPageViewPurge = () => {
    try {
      purgeExpiredPageViews(getServerFirestoreDb())
        .then((r) => {
          if (!r.skipped && r.deletedCount > 0) {
            console.log(`[page-view-retention] deleted ${r.deletedCount} expired (>365d) page view records before ${r.cutoffDayKey}`);
          }
        })
        .catch((err) => console.warn('[page-view-retention] failed:', err?.message || err));
    } catch (err: any) {
      console.warn('[page-view-retention] could not start:', err?.message || err);
    }
  };
  const runDailyMapGeneration = () => {
    try {
      const dayKey = getTodayDailyDayKey();
      ensureDailyMapForDay(dayKey, {
        getDb: getServerFirestoreDb,
        loadCommunityCorpus,
        selectCommunityTrainingExamples,
        requestLevelFromProvider,
        sanitizeGeneratedMap,
        sanitizeAiCustomTheme,
        isAiConfigured: () => isProviderConfigured('gameai'),
      }).catch((err) => console.warn('[daily-map] scheduled generation failed:', err?.message || err));
    } catch (err: any) {
      console.warn('[daily-map] could not start:', err?.message || err);
    }
  };
  let lastChatDay = getChatDayStartMs();
  let lastPageViewDay = getPageViewDayStartMs();
  let lastDailyMapDay = getMidnightSchedulerDayStartMs();
  runChatSweep();
  runPageViewPurge();
  runDailyMapGeneration();
  void mergeElsbethIntoElizabethOnServer(getServerFirestoreDb()).catch((err) =>
    console.warn('[account-merge] elsbeth->elizabeth notice:', err?.message || err)
  );
  void ensureOfficialZubioAccountOnServer(getServerFirestoreDb()).catch((err) =>
    console.warn('[official-zubio] seed notice:', err?.message || err)
  );
  setInterval(() => {
    const day = getChatDayStartMs();
    if (day !== lastChatDay) {
      lastChatDay = day;
      runChatSweep();
    }
    const pvDay = getPageViewDayStartMs();
    if (pvDay !== lastPageViewDay) {
      lastPageViewDay = pvDay;
      runPageViewPurge();
    }
    const dmDay = getMidnightSchedulerDayStartMs();
    if (dmDay !== lastDailyMapDay) {
      lastDailyMapDay = dmDay;
      runDailyMapGeneration();
    }
  }, 30_000);
}

async function mergeElsbethIntoElizabethOnServer(fdb: ReturnType<typeof getServerFirestoreDb>) {
  const targetUsername = 'Elizabeth';
  const targetLower = 'elizabeth';
  const legacyLowers = new Set(['elsbeth']);
  const allLowers = new Set(['elsbeth', 'elizabeth']);
  const pickOrder = ['elizabeth', 'elsbeth'];

  const [
    accountsSnap,
    profilesSnap,
    mapsSnap,
    collabSnap,
    worldsSnap,
    addonsSnap,
    pluginsSnap,
    modsSnap,
    soundsSnap,
    survivalSnap,
    chatSnap,
    giftsSnap,
    forumsSnap,
    walletsSnap,
  ] = await Promise.all([
    getDocs(collection(fdb, 'accounts')).catch(() => null),
    getDocs(collection(fdb, 'profiles')).catch(() => null),
    getDocs(collection(fdb, 'maps')).catch(() => null),
    getDocs(collection(fdb, 'map_collab')).catch(() => null),
    getDocs(collection(fdb, 'worlds')).catch(() => null),
    getDocs(collection(fdb, 'addons')).catch(() => null),
    getDocs(collection(fdb, 'plugins')).catch(() => null),
    getDocs(collection(fdb, 'survival_mods')).catch(() => null),
    getDocs(collection(fdb, 'sound_tracks')).catch(() => null),
    getDocs(collection(fdb, 'survival_servers')).catch(() => null),
    getDocs(collection(fdb, 'chat_rooms')).catch(() => null),
    getDocs(collection(fdb, 'gifts')).catch(() => null),
    getDocs(collection(fdb, 'forums')).catch(() => null),
    getDocs(collection(fdb, 'pet_wallets')).catch(() => null),
  ]);

  const matchingAccounts: Array<{ docId: string; data: Record<string, any> }> = [];
  const matchingProfiles: Array<{ docId: string; data: Record<string, any> }> = [];

  accountsSnap?.forEach((d) => {
    const dt = d.data() || {};
    const unameLower = String(dt.usernameLower || dt.username || dt.name || '').trim().toLowerCase();
    const docLower = d.id.trim().toLowerCase();
    if (allLowers.has(unameLower) || allLowers.has(docLower)) {
      matchingAccounts.push({ docId: d.id, data: dt });
    }
  });

  profilesSnap?.forEach((d) => {
    const dt = d.data() || {};
    const nameLower = String(dt.nameLower || dt.name || '').trim().toLowerCase();
    const docLower = d.id.trim().toLowerCase();
    if (allLowers.has(nameLower) || allLowers.has(docLower)) {
      matchingProfiles.push({ docId: d.id, data: dt });
    }
  });

  if (matchingAccounts.length === 0 && matchingProfiles.length === 0) {
    return;
  }

  let targetProfileId = '';
  for (const wanted of pickOrder) {
    const acc = matchingAccounts.find(
      (a) =>
        String(a.data.usernameLower || a.data.username || '').trim().toLowerCase() === wanted &&
        String(a.data.profileId || '').trim()
    );
    if (acc) {
      targetProfileId = String(acc.data.profileId || acc.docId).trim();
      break;
    }
    const prof = matchingProfiles.find(
      (p) => String(p.data.nameLower || p.data.name || '').trim().toLowerCase() === wanted
    );
    if (prof) {
      targetProfileId = prof.docId;
      break;
    }
  }
  if (!targetProfileId) targetProfileId = 'elizabeth';

  const sourceIds = new Set<string>([targetProfileId]);
  for (const a of matchingAccounts) {
    sourceIds.add(a.docId);
    if (a.data.profileId) sourceIds.add(String(a.data.profileId));
  }
  for (const p of matchingProfiles) {
    sourceIds.add(p.docId);
  }

  const legacyDocIdsToDeleteAcc = new Set<string>();
  const legacyDocIdsToDeleteProf = new Set<string>();
  for (const a of matchingAccounts) {
    if (a.docId !== targetProfileId) legacyDocIdsToDeleteAcc.add(a.docId);
  }
  for (const p of matchingProfiles) {
    if (p.docId !== targetProfileId) legacyDocIdsToDeleteProf.add(p.docId);
  }

  const now = new Date().toISOString();
  const sortedAccounts = [...matchingAccounts].sort((a, b) => {
    const al = String(a.data.usernameLower || a.data.username || '').toLowerCase();
    const bl = String(b.data.usernameLower || b.data.username || '').toLowerCase();
    return pickOrder.indexOf(al) - pickOrder.indexOf(bl);
  });

  const primaryHash = sortedAccounts.find((a) => a.data.passwordHash)?.data.passwordHash || '';
  const allHashes = Array.from(
    new Set(
      sortedAccounts
        .flatMap((a) => [
          a.data.passwordHash,
          ...(Array.isArray(a.data.alternatePasswordHashes) ? a.data.alternatePasswordHashes : []),
        ])
        .filter((h): h is string => typeof h === 'string' && h.length > 0)
    )
  );
  const bestEmailAcc =
    sortedAccounts.find((a) => a.data.emailVerified && a.data.email) ||
    sortedAccounts.find((a) => a.data.email);
  const mergedOwnedMapIds = Array.from(
    new Set(
      sortedAccounts.flatMap((a) =>
        Array.isArray(a.data.ownedMapIds) ? a.data.ownedMapIds.map(String) : []
      )
    )
  );
  const earliestCreatedAt =
    sortedAccounts
      .map((a) => String(a.data.createdAt || ''))
      .filter(Boolean)
      .sort()[0] || now;

  await setDoc(
    doc(fdb, 'accounts', targetProfileId),
    {
      username: targetUsername,
      usernameLower: targetLower,
      profileId: targetProfileId,
      passwordHash: primaryHash,
      alternatePasswordHashes: allHashes,
      email: bestEmailAcc?.data.email || '',
      emailVerified: Boolean(bestEmailAcc?.data.emailVerified),
      provider: sortedAccounts.find((a) => a.data.provider)?.data.provider || 'password',
      ownedMapIds: mergedOwnedMapIds,
      createdAt: earliestCreatedAt,
      updatedAt: now,
    },
    { merge: true }
  ).catch(() => {});

  const safeJsonArray = <T,>(raw: unknown): T[] => {
    if (Array.isArray(raw)) return raw as T[];
    if (typeof raw === 'string' && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as T[];
      } catch {}
    }
    return [];
  };

  const existingTargetProf =
    matchingProfiles.find((p) => p.docId === targetProfileId)?.data || {};
  const alreadyMergedProfIds = new Set<string>(
    Array.isArray(existingTargetProf.mergedSourceIds)
      ? existingTargetProf.mergedSourceIds.map(String)
      : []
  );
  alreadyMergedProfIds.add(targetProfileId);

  let mapsCleared = Number(existingTargetProf.mapsCleared || 0);
  let mapsCreated = Number(existingTargetProf.mapsCreated || 0);
  let partiesPlayed = Number(existingTargetProf.partiesPlayed || 0);
  let partiesWon = Number(existingTargetProf.partiesWon || 0);
  let addonsCreated = Number(existingTargetProf.addonsCreated || 0);
  let hearts = Math.max(
    0,
    Number(existingTargetProf.hearts || 0),
    Number(existingTargetProf.totalLikesCount || 0)
  );

  let profCoins = Math.max(0, Math.floor(Number(existingTargetProf.coins || 0)));
  const profPets: any[] = safeJsonArray<any>(existingTargetProf.petsJson);
  const seenProfPetKeys = new Set<string>(
    profPets.map((p, idx) => String(p?.instanceId || `${p?.petId || p?.id || 'pet'}_${idx}`))
  );
  const profEquipped = new Set<string>(
    safeJsonArray<string>(existingTargetProf.equippedPetIdsJson).map(String)
  );
  const profCosmetics = new Set<string>(
    safeJsonArray<string>(existingTargetProf.unlockedCosmeticsJson).map(String)
  );
  const profStarterClaimed = new Set<string>(
    safeJsonArray<string>(existingTargetProf.starterClaimedIdsJson).map(String)
  );
  const profSeenUpdates = new Set<string>(
    safeJsonArray<string>(existingTargetProf.seenUpdateIdsJson).map(String)
  );
  let profDailyStreak = Math.max(0, Number(existingTargetProf.dailyStreak || 0));
  let profLastDailyDay = String(existingTargetProf.lastDailyRewardDay || '');
  let profLastDailyAt = String(existingTargetProf.lastDailyRewardAt || '');
  let profStarterDone = Boolean(existingTargetProf.starterChoiceCompleted);

  for (const p of matchingProfiles) {
    if (p.docId === targetProfileId || alreadyMergedProfIds.has(p.docId)) continue;
    mapsCleared += Number(p.data.mapsCleared || 0);
    mapsCreated += Number(p.data.mapsCreated || 0);
    partiesPlayed += Number(p.data.partiesPlayed || 0);
    partiesWon += Number(p.data.partiesWon || 0);
    addonsCreated += Number(p.data.addonsCreated || 0);
    hearts += Math.max(0, Number(p.data.hearts || 0), Number(p.data.totalLikesCount || 0));
    profCoins += Math.max(0, Math.floor(Number(p.data.coins || 0)));
    for (const pet of safeJsonArray<any>(p.data.petsJson)) {
      if (!pet || typeof pet !== 'object') continue;
      let iid = String(pet.instanceId || `${pet.petId || pet.id || 'pet'}_${Math.random().toString(36).slice(2, 7)}`);
      if (seenProfPetKeys.has(iid)) {
        iid = `merged_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      }
      seenProfPetKeys.add(iid);
      profPets.push({ ...pet, instanceId: iid });
    }
    for (const eq of safeJsonArray<string>(p.data.equippedPetIdsJson)) {
      if (profEquipped.size < 2 && eq) profEquipped.add(String(eq));
    }
    for (const c of safeJsonArray<string>(p.data.unlockedCosmeticsJson)) {
      if (c) profCosmetics.add(String(c));
    }
    for (const sc of safeJsonArray<string>(p.data.starterClaimedIdsJson)) {
      if (sc) profStarterClaimed.add(String(sc));
    }
    for (const su of safeJsonArray<string>(p.data.seenUpdateIdsJson)) {
      if (su) profSeenUpdates.add(String(su));
    }
    profDailyStreak = Math.max(profDailyStreak, Number(p.data.dailyStreak || 0));
    if (!profLastDailyDay && p.data.lastDailyRewardDay) profLastDailyDay = String(p.data.lastDailyRewardDay);
    if (!profLastDailyAt && p.data.lastDailyRewardAt) profLastDailyAt = String(p.data.lastDailyRewardAt);
    profStarterDone = profStarterDone || Boolean(p.data.starterChoiceCompleted);
    alreadyMergedProfIds.add(p.docId);
  }

  const sortedProfiles = [...matchingProfiles].sort((a, b) => {
    const al = String(a.data.nameLower || a.data.name || '').toLowerCase();
    const bl = String(b.data.nameLower || b.data.name || '').toLowerCase();
    return pickOrder.indexOf(al) - pickOrder.indexOf(bl);
  });

  let chosenAvatar: Record<string, any> = {
    name: targetUsername,
    color: '#ffffff',
    eyeStyle: 'normal',
    hat: 'none',
    trail: 'none',
  };
  for (const p of sortedProfiles) {
    try {
      if (p.data.avatarJson) {
        chosenAvatar = { ...JSON.parse(String(p.data.avatarJson)), name: targetUsername };
        break;
      }
    } catch {}
  }

  const sourceWallets: Array<{ docId: string; wallet: Record<string, any> }> = [];
  walletsSnap?.forEach((d) => {
    const dt = d.data() || {};
    const docLower = d.id.trim().toLowerCase();
    if (sourceIds.has(d.id) || legacyLowers.has(docLower) || docLower === targetLower) {
      let parsed: Record<string, any> = dt;
      try {
        if (dt.walletJson) parsed = JSON.parse(String(dt.walletJson));
      } catch {}
      sourceWallets.push({ docId: d.id, wallet: parsed });
    }
  });

  const migrationWrites: Promise<any>[] = [];

  if (sourceWallets.length > 0) {
    const targetWalletEntry = sourceWallets.find((w) => w.docId === targetProfileId);
    const baseWallet: Record<string, any> = targetWalletEntry?.wallet
      ? { ...targetWalletEntry.wallet }
      : {
          coins: profCoins,
          ownedPets: profPets,
          equippedPetIds: Array.from(profEquipped),
          unlockedCosmetics: Array.from(profCosmetics),
        };
    const mergedWalletSources = new Set<string>(
      Array.isArray(baseWallet.mergedWalletIds) ? baseWallet.mergedWalletIds.map(String) : []
    );
    mergedWalletSources.add(targetProfileId);

    let wCoins = Math.max(profCoins, Number(baseWallet.coins || 0));
    if (Array.isArray(baseWallet.ownedPets)) {
      for (const pet of baseWallet.ownedPets) {
        const key = String(pet?.instanceId || `${pet?.petId || pet?.id || ''}_${pet?.acquiredAt || ''}`);
        if (pet && !seenProfPetKeys.has(key)) {
          seenProfPetKeys.add(key);
          profPets.push(pet);
        }
      }
    }
    if (Array.isArray(baseWallet.unlockedCosmetics)) {
      for (const c of baseWallet.unlockedCosmetics) profCosmetics.add(String(c));
    }
    if (Array.isArray(baseWallet.equippedPetIds)) {
      for (const eq of baseWallet.equippedPetIds) {
        if (profEquipped.size < 2) profEquipped.add(String(eq));
      }
    }

    for (const sw of sourceWallets) {
      if (sw.docId === targetProfileId || mergedWalletSources.has(sw.docId)) continue;
      wCoins += Math.max(0, Number(sw.wallet.coins || 0));
      if (Array.isArray(sw.wallet.ownedPets)) {
        for (const pet of sw.wallet.ownedPets) {
          const key = String(pet?.instanceId || `${pet?.petId || pet?.id || ''}_${pet?.acquiredAt || ''}`);
          if (pet && !seenProfPetKeys.has(key)) {
            seenProfPetKeys.add(key);
            profPets.push(pet);
          }
        }
      }
      if (Array.isArray(sw.wallet.unlockedCosmetics)) {
        for (const c of sw.wallet.unlockedCosmetics) profCosmetics.add(String(c));
      }
      if (Array.isArray(sw.wallet.equippedPetIds)) {
        for (const eq of sw.wallet.equippedPetIds) {
          if (profEquipped.size < 2) profEquipped.add(String(eq));
        }
      }
      mergedWalletSources.add(sw.docId);
      migrationWrites.push(deleteDoc(doc(fdb, 'pet_wallets', sw.docId)).catch(() => {}));
    }

    profCoins = wCoins;
    const mergedWalletDoc = {
      ...baseWallet,
      coins: profCoins,
      ownedPets: profPets,
      equippedPetIds: Array.from(profEquipped),
      unlockedCosmetics: Array.from(profCosmetics),
      mergedWalletIds: Array.from(mergedWalletSources),
      updatedAt: now,
    };
    migrationWrites.push(
      setDoc(
        doc(fdb, 'pet_wallets', targetProfileId),
        {
          profileId: targetProfileId,
          walletJson: JSON.stringify(mergedWalletDoc),
          coins: profCoins,
          updatedAt: now,
        },
        { merge: true }
      ).catch(() => {})
    );
  }

  await setDoc(
    doc(fdb, 'profiles', targetProfileId),
    {
      id: targetProfileId,
      name: targetUsername,
      nameLower: targetLower,
      avatarJson: JSON.stringify(chosenAvatar),
      isPublic: existingTargetProf.isPublic !== undefined ? Boolean(existingTargetProf.isPublic) : true,
      mapsCleared,
      mapsCreated,
      partiesPlayed,
      partiesWon,
      addonsCreated,
      hearts,
      totalLikesCount: hearts,
      coins: profCoins,
      petsJson: JSON.stringify(profPets),
      equippedPetIdsJson: JSON.stringify(Array.from(profEquipped).slice(0, 2)),
      unlockedCosmeticsJson: JSON.stringify(Array.from(profCosmetics)),
      starterClaimedIdsJson: JSON.stringify(Array.from(profStarterClaimed)),
      starterChoiceCompleted: profStarterDone,
      dailyStreak: profDailyStreak,
      ...(profLastDailyDay ? { lastDailyRewardDay: profLastDailyDay } : {}),
      ...(profLastDailyAt ? { lastDailyRewardAt: profLastDailyAt } : {}),
      seenUpdateIdsJson: JSON.stringify(Array.from(profSeenUpdates)),
      mergedSourceIds: Array.from(alreadyMergedProfIds),
      updatedAt: now,
    },
    { merge: true }
  ).catch(() => {});

  const isSourceAuthor = (authorId?: unknown, authorName?: unknown): boolean => {
    const aid = String(authorId || '').trim();
    const aname = String(authorName || '').trim().toLowerCase();
    return (Boolean(aid) && sourceIds.has(aid)) || allLowers.has(aname);
  };

  mapsSnap?.forEach((d) => {
    const dt = d.data() || {};
    const patch: Record<string, any> = {};
    if (isSourceAuthor(dt.authorId, dt.authorName)) {
      if (dt.authorId !== targetProfileId || dt.authorName !== targetUsername) {
        patch.authorId = targetProfileId;
        patch.authorName = targetUsername;
      }
    }
    if (isSourceAuthor(dt.worldRecordHolderId, dt.worldRecordHolderName)) {
      if (dt.worldRecordHolderId !== targetProfileId || dt.worldRecordHolderName !== targetUsername) {
        patch.worldRecordHolderId = targetProfileId;
        patch.worldRecordHolderName = targetUsername;
      }
    }
    if (isSourceAuthor(dt.petWorldRecordHolderId, dt.petWorldRecordHolderName)) {
      if (dt.petWorldRecordHolderId !== targetProfileId || dt.petWorldRecordHolderName !== targetUsername) {
        patch.petWorldRecordHolderId = targetProfileId;
        patch.petWorldRecordHolderName = targetUsername;
      }
    }
    const rawCollabIds: string[] = Array.isArray(dt.collaboratorIds)
      ? dt.collaboratorIds.map(String)
      : [];
    if (rawCollabIds.some((cid) => cid !== targetProfileId && sourceIds.has(cid))) {
      patch.collaboratorIds = Array.from(
        new Set(rawCollabIds.map((cid) => (sourceIds.has(cid) ? targetProfileId : cid)))
      );
      const parsedCollabs = safeJsonArray<any>(dt.collaboratorsJson);
      if (parsedCollabs.length > 0) {
        const seenCollab = new Set<string>();
        const nextCollabs: any[] = [];
        for (const c of parsedCollabs) {
          const oldCid = String(c?.id || '');
          const isSrc = sourceIds.has(oldCid) || allLowers.has(String(c?.name || '').trim().toLowerCase());
          const cid = isSrc ? targetProfileId : oldCid;
          const cname = isSrc ? targetUsername : String(c?.name || 'Creator');
          if (cid && !seenCollab.has(cid)) {
            seenCollab.add(cid);
            nextCollabs.push({ ...c, id: cid, name: cname });
          }
        }
        patch.collaboratorsJson = JSON.stringify(nextCollabs).slice(0, 16000);
      }
    }
    if (Object.keys(patch).length > 0) {
      migrationWrites.push(setDoc(doc(fdb, 'maps', d.id), patch, { merge: true }).catch(() => {}));
    }
  });

  collabSnap?.forEach((d) => {
    const dt = d.data() || {};
    const patch: Record<string, any> = {};
    if (isSourceAuthor(dt.ownerId, dt.ownerName)) {
      if (dt.ownerId !== targetProfileId || dt.ownerName !== targetUsername) {
        patch.ownerId = targetProfileId;
        patch.ownerName = targetUsername;
      }
    }
    const rawCollabIds: string[] = Array.isArray(dt.collaboratorIds)
      ? dt.collaboratorIds.map(String)
      : [];
    if (rawCollabIds.some((cid) => cid !== targetProfileId && sourceIds.has(cid))) {
      patch.collaboratorIds = Array.from(
        new Set(rawCollabIds.map((cid) => (sourceIds.has(cid) ? targetProfileId : cid)))
      );
    }
    if (Object.keys(patch).length > 0) {
      migrationWrites.push(setDoc(doc(fdb, 'map_collab', d.id), patch, { merge: true }).catch(() => {}));
    }
  });

  worldsSnap?.forEach((d) => {
    const dt = d.data() || {};
    if (
      isSourceAuthor(dt.authorId, dt.authorName) &&
      (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
    ) {
      migrationWrites.push(
        setDoc(doc(fdb, 'worlds', d.id), { authorId: targetProfileId, authorName: targetUsername }, { merge: true }).catch(() => {})
      );
    }
  });

  addonsSnap?.forEach((d) => {
    const dt = d.data() || {};
    if (
      isSourceAuthor(dt.authorId, dt.authorName) &&
      (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
    ) {
      migrationWrites.push(
        setDoc(doc(fdb, 'addons', d.id), { authorId: targetProfileId, authorName: targetUsername }, { merge: true }).catch(() => {})
      );
    }
  });

  pluginsSnap?.forEach((d) => {
    const dt = d.data() || {};
    if (
      isSourceAuthor(dt.authorId, dt.authorName) &&
      (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
    ) {
      migrationWrites.push(
        setDoc(doc(fdb, 'plugins', d.id), { authorId: targetProfileId, authorName: targetUsername }, { merge: true }).catch(() => {})
      );
    }
  });

  modsSnap?.forEach((d) => {
    const dt = d.data() || {};
    if (
      isSourceAuthor(dt.authorId, dt.authorName) &&
      (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
    ) {
      migrationWrites.push(
        setDoc(doc(fdb, 'survival_mods', d.id), { authorId: targetProfileId, authorName: targetUsername }, { merge: true }).catch(() => {})
      );
    }
  });

  soundsSnap?.forEach((d) => {
    const dt = d.data() || {};
    if (
      isSourceAuthor(dt.authorId, dt.authorName) &&
      (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
    ) {
      let nextTrackJson = typeof dt.trackJson === 'string' ? dt.trackJson : undefined;
      if (nextTrackJson) {
        try {
          const parsed = JSON.parse(nextTrackJson);
          parsed.authorId = targetProfileId;
          parsed.authorName = targetUsername;
          nextTrackJson = JSON.stringify(parsed);
        } catch {}
      }
      migrationWrites.push(
        setDoc(
          doc(fdb, 'sound_tracks', d.id),
          {
            authorId: targetProfileId,
            authorName: targetUsername,
            ...(nextTrackJson ? { trackJson: nextTrackJson } : {}),
          },
          { merge: true }
        ).catch(() => {})
      );
    }
  });

  survivalSnap?.forEach((d) => {
    const dt = d.data() || {};
    if (
      isSourceAuthor(dt.ownerId, dt.ownerName) &&
      (dt.ownerId !== targetProfileId || dt.ownerName !== targetUsername)
    ) {
      migrationWrites.push(
        setDoc(doc(fdb, 'survival_servers', d.id), { ownerId: targetProfileId, ownerName: targetUsername }, { merge: true }).catch(() => {})
      );
    }
  });

  chatSnap?.forEach((d) => {
    const dt = d.data() || {};
    const mIds: string[] = Array.isArray(dt.memberIds) ? dt.memberIds.map(String) : [];
    const mNames: string[] = Array.isArray(dt.memberNames) ? dt.memberNames.map(String) : [];
    const hasSourceId = mIds.some((id) => id !== targetProfileId && sourceIds.has(id));
    const hasSourceCreator = isSourceAuthor(dt.createdById, dt.createdByName);
    const hasLegacyName = mNames.some((n) => legacyLowers.has(n.trim().toLowerCase()));
    if (hasSourceId || hasLegacyName || (hasSourceCreator && dt.createdByName !== targetUsername)) {
      const nextMemberIds = Array.from(
        new Set(mIds.map((id) => (sourceIds.has(id) ? targetProfileId : id)))
      );
      const nextMemberNames = Array.from(
        new Set(mNames.map((n) => (allLowers.has(n.trim().toLowerCase()) ? targetUsername : n)))
      );
      migrationWrites.push(
        setDoc(
          doc(fdb, 'chat_rooms', d.id),
          {
            memberIds: nextMemberIds,
            memberNames: nextMemberNames,
            ...(hasSourceCreator ? { createdById: targetProfileId, createdByName: targetUsername } : {}),
          },
          { merge: true }
        ).catch(() => {})
      );
    }
  });

  giftsSnap?.forEach((d) => {
    const dt = d.data() || {};
    const toLower = String(dt.toUsernameLower || dt.toUsername || '').trim().toLowerCase();
    const toId = String(dt.toUserId || '').trim();
    if (
      (sourceIds.has(toId) || allLowers.has(toLower)) &&
      (toId !== targetProfileId || dt.toUsername !== targetUsername || toLower !== targetLower)
    ) {
      migrationWrites.push(
        setDoc(
          doc(fdb, 'gifts', d.id),
          {
            toUserId: targetProfileId,
            toUsername: targetUsername,
            toUsernameLower: targetLower,
          },
          { merge: true }
        ).catch(() => {})
      );
    }
  });

  forumsSnap?.forEach((d) => {
    const dt = d.data() || {};
    if (
      isSourceAuthor(dt.authorId, dt.authorName) &&
      (dt.authorId !== targetProfileId || dt.authorName !== targetUsername)
    ) {
      migrationWrites.push(
        setDoc(doc(fdb, 'forums', d.id), { authorId: targetProfileId, authorName: targetUsername }, { merge: true }).catch(() => {})
      );
    }
  });

  for (const oldAccId of legacyDocIdsToDeleteAcc) {
    migrationWrites.push(deleteDoc(doc(fdb, 'accounts', oldAccId)).catch(() => {}));
  }
  for (const oldProfId of legacyDocIdsToDeleteProf) {
    migrationWrites.push(deleteDoc(doc(fdb, 'profiles', oldProfId)).catch(() => {}));
  }

  await Promise.all(migrationWrites);
}

async function ensureOfficialZubioAccountOnServer(fdb: ReturnType<typeof getServerFirestoreDb>) {
  const now = new Date().toISOString();
  const zubioAvatar = {
    name: 'Zubio',
    color: '#9333ea',
    eyeStyle: 'happy',
    hat: 'crown',
    trail: 'stardust',
  };
  const avatarJson = JSON.stringify(zubioAvatar);

  const [profSnap, accSnap] = await Promise.all([
    getDoc(doc(fdb, 'profiles', 'zubio')).catch(() => null),
    getDoc(doc(fdb, 'accounts', 'zubio')).catch(() => null),
  ]);

  if (!profSnap || !profSnap.exists()) {
    await setDoc(
      doc(fdb, 'profiles', 'zubio'),
      {
        id: 'zubio',
        name: 'Zubio',
        nameLower: 'zubio',
        avatarJson,
        isPublic: true,
        mapsCleared: 0,
        mapsCreated: 0,
        partiesPlayed: 0,
        partiesWon: 0,
        addonsCreated: 0,
        updatedAt: now,
      },
      { merge: true }
    ).catch(() => {});
  }

  if (!accSnap || !accSnap.exists()) {
    await setDoc(
      doc(fdb, 'accounts', 'zubio'),
      {
        username: 'Zubio',
        usernameLower: 'zubio',
        profileId: 'zubio',
        avatarJson,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    ).catch(() => {});
  }
}

startServer();
