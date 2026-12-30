import { AvatarConfig, EyeStyle, GameMap, HatStyle, LevelElement } from '../types';
import { getWindZoneRect, isBeatBlockSolid } from './newMechanicsRenderer';

export interface LabEnemySnapshot {
  id: string;
  kind: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isSquished?: boolean;
  spiderState?: string;
}

export interface LabProjectileSnapshot {
  x: number;
  y: number;
  radius: number;
}

export interface LabMovingPlatformSnapshot {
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
}

export interface LabLogicSnapshot {
  wiredTargetIds: Set<string>;
  poweredTargetIds: Set<string>;
  activeLeverIds: Set<string>;
  activePlateIds: Set<string>;
  openDoorIds: Set<string>;
  openTrapdoorIds: Set<string>;
}

export interface LabLiveWorldContext {
  enemies?: LabEnemySnapshot[];
  projectiles?: LabProjectileSnapshot[];
  movingPlatforms?: LabMovingPlatformSnapshot[];
  logic?: LabLogicSnapshot;
  simTimeSec?: number;
  onToggleLever?: (leverId: string) => boolean;
}

export interface LabGenome {
  id: string;
  // Compact feed-forward neural policy: 14 inputs -> 10 hidden (tanh) -> 3 outputs (left, right, jump)
  weightsIH: number[]; // length 14 * 10 = 140
  biasH: number[];     // length 10
  weightsHO: number[]; // length 10 * 3 = 30
  biasO: number[];     // length 3
  hue: number;
  fitness: number;
}

export interface LabHotspot {
  x: number;
  y: number;
  count: number;
}

export interface LabSharedNote {
  id: string;
  author: string;
  kind: 'tip' | 'warning' | 'milestone' | 'strategy' | 'race';
  text: string;
  mapTitle: string;
  gen: number;
  at: string;
}

export interface LabMapRecord {
  mapId: string;
  mapTitle: string;
  mapSource: 'curriculum' | 'prebuilt' | 'community';
  theme: string;
  difficulty: string;
  generations: number;
  bestProgressPct: number; // 0..100
  bestTimeMs: number | null;
  timesBeaten: number;
  beaten: boolean;
  bestFitness: number;
  bestGenome: LabGenome | null;
  progressHistory: number[]; // last 40 best progress % per generation
  deathHotspots: LabHotspot[]; // up to 24 clusters
  jumpSuccessSpots: LabHotspot[]; // up to 20 clusters
  stagnationCount?: number;
  lastTrainedAt: string;
}

export interface LabTrainingState {
  version: 1;
  totalGenerations: number;
  totalEpisodes: number;
  totalBeatenCount: number;
  raceWins: number;
  raceLosses: number;
  globalBestGenome: LabGenome | null;
  hallOfFame: LabGenome[]; // up to 8 diverse strong genomes
  mapRecords: Record<string, LabMapRecord>;
  sharedNotes: LabSharedNote[]; // up to 40 notes AI Cubios chose to share
  defaultGroupSize: number;
  updatedAt: string;
}

export const AI_LAB_CURRICULUM_COUNT = 100;

export interface AiLabTrainingSummary {
  trainedMapsCount: number;
  beatenMapsCount: number;
  totalGenerations: number;
  totalEpisodes: number;
  avgBestProgressPct: number;
  beatenMapIds: string[];
  themeStats: Record<string, { trained: number; beaten: number; avgProgressPct: number; avgGens: number }>;
  difficultyStats: Record<string, { trained: number; beaten: number; avgProgressPct: number }>;
  hardThemes: string[];
  deathHotspotsCount: number;
  jumpSpotsCount: number;
  updatedAt: string;
}

export const AI_LAB_STORAGE_KEY = 'cag_cubio_ai_lab_v1';
export const AI_LAB_UPDATED_EVENT = 'cag_ai_lab_update';

export const LAB_INPUT_COUNT = 14;
export const LAB_HIDDEN_COUNT = 10;
export const LAB_OUTPUT_COUNT = 3;

// Exact real Cubio engine physics constants (synced with GameCanvas.tsx)
export const CUBIO_PLAYER_W = 30;
export const CUBIO_PLAYER_H = 30;
const PLAYER_W = CUBIO_PLAYER_W;
const PLAYER_H = CUBIO_PLAYER_H;
const LAB_GRAVITY = 0.52;
const LAB_GRAVITY_LOW = 0.28;
const LAB_MAX_FALL = 13.5;
const LAB_MAX_FALL_LOW = 8.5;
const LAB_ACCEL = 0.85;
const LAB_ACCEL_ICE = 0.24;
const LAB_ACCEL_TURBO_ICE = 1.15;
const LAB_ACCEL_SLIME = 0.36;
const LAB_ACCEL_WATER = 0.45;
const LAB_MAX_SPEED = 5.6;
const LAB_MAX_SPEED_ICE = 6.2;
const LAB_MAX_SPEED_TURBO_ICE = 5.6 * 1.62;
const LAB_MAX_SPEED_SLIME = 2.55;
const LAB_MAX_SPEED_WATER = 3.8;
const LAB_FRICTION = 0.82;
const LAB_FRICTION_ICE = 0.985;
const LAB_FRICTION_TURBO_ICE = 0.94;
const LAB_FRICTION_SLIME = 0.65;
const LAB_FRICTION_WATER = 0.9;
const LAB_JUMP_VY = -11.2;
const LAB_JUMP_VY_LOW = -10.2;
const LAB_SPRING_VY = -16.5;
const LAB_SPRING_VY_LOW = -13.5;
const LAB_COYOTE_FRAMES = 7;
const LAB_JUMP_BUFFER_FRAMES = 6;

const CUBIO_HATS: HatStyle[] = ['none', 'cap', 'headphones', 'crown', 'halo', 'party', 'sprout', 'wizard', 'catears', 'none'];
const CUBIO_EYES: EyeStyle[] = ['normal', 'happy', 'wink', 'gamer', 'surprised', 'cat', 'shades'];

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = s / 100;
  const lit = l / 100;
  const c = (1 - Math.abs(2 * lit - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lit - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  const toHex = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function buildCubioAvatarFromGenome(
  genome: LabGenome,
  name = 'AI Cubio',
  indexHint?: number
): AvatarConfig {
  const idHash = Math.abs(
    genome.id.split('').reduce((acc, ch) => ((acc * 31) + ch.charCodeAt(0)) | 0, 7)
  );
  const pickIdx = indexHint !== undefined ? indexHint : idHash;
  return {
    name,
    color: hslToHex(genome.hue, 84, 56),
    eyeStyle: CUBIO_EYES[pickIdx % CUBIO_EYES.length],
    hat: CUBIO_HATS[(pickIdx + idHash) % CUBIO_HATS.length],
    trail: 'none',
  };
}

const SOLID_TYPES = new Set([
  'ground',
  'grass',
  'ice',
  'slime',
  'haybale',
  'windfan',
  'conveyor',
  'glassblock',
  'metal',
  'brick',
  'stone',
  'girder',
  'crumble',
  'beatblock',
  'bridgeblock',
  'door',
  'trapdoor',
  'gravitypipe',
  'exp_surprise_box',
  'exp_turbo_ice',
]);

const ONE_WAY_PLATFORM_TYPES = new Set([
  'platform',
  'movingplatform',
  'fallingplatform',
  'scaffold',
  'wood',
]);

const ENEMY_TYPES = new Set([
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
]);

const HAZARD_TYPES = new Set([
  'spike',
  'lava',
  'sawblade',
  'laserbeam',
  ...ENEMY_TYPES,
]);

const BOUNCE_TYPES = new Set(['spring', 'exp_rainbow_bounce', 'cloudpad']);
const COIN_TYPES = new Set([
  'coin',
  'starcoin',
  'present',
  'pumpkinpie',
  'rainbowegg',
  'acorn',
  'partystar',
  'exp_surprise_box',
]);

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function roundWeight(v: number): number {
  return Math.round(clamp(v, -4.5, 4.5) * 1000) / 1000;
}

function makeGenomeId(): string {
  return `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createRandomGenome(hue?: number): LabGenome {
  const weightsIH: number[] = [];
  for (let i = 0; i < LAB_INPUT_COUNT * LAB_HIDDEN_COUNT; i++) {
    weightsIH.push(roundWeight(randRange(-1.1, 1.1)));
  }
  const biasH: number[] = [];
  for (let i = 0; i < LAB_HIDDEN_COUNT; i++) {
    biasH.push(roundWeight(randRange(-0.5, 0.5)));
  }
  const weightsHO: number[] = [];
  for (let i = 0; i < LAB_HIDDEN_COUNT * LAB_OUTPUT_COUNT; i++) {
    weightsHO.push(roundWeight(randRange(-1.1, 1.1)));
  }
  // Gently bias initial population slightly toward moving right and occasionally jumping
  // so generation 1 starts exploring quickly instead of standing still
  const biasO: number[] = [
    roundWeight(randRange(-0.7, 0.15)), // left
    roundWeight(randRange(0.1, 0.9)),   // right
    roundWeight(randRange(-0.55, 0.35)), // jump
  ];
  return {
    id: makeGenomeId(),
    weightsIH,
    biasH,
    weightsHO,
    biasO,
    hue: hue !== undefined ? hue : Math.floor(Math.random() * 360),
    fitness: 0,
  };
}

export function cloneGenome(g: LabGenome): LabGenome {
  return {
    id: g.id,
    weightsIH: g.weightsIH.slice(),
    biasH: g.biasH.slice(),
    weightsHO: g.weightsHO.slice(),
    biasO: g.biasO.slice(),
    hue: g.hue,
    fitness: g.fitness,
  };
}

export function crossoverAndMutate(
  parentA: LabGenome,
  parentB: LabGenome,
  mutationRate: number,
  mutationStrength: number
): LabGenome {
  const pick = (a: number, b: number) => {
    let val = Math.random() < 0.5 ? a : b;
    if (Math.random() < mutationRate) {
      val += (Math.random() * 2 - 1) * mutationStrength;
    }
    if (Math.random() < mutationRate * 0.08) {
      val = randRange(-1.6, 1.6);
    }
    return roundWeight(val);
  };

  return {
    id: makeGenomeId(),
    weightsIH: parentA.weightsIH.map((v, i) => pick(v, parentB.weightsIH[i] ?? v)),
    biasH: parentA.biasH.map((v, i) => pick(v, parentB.biasH[i] ?? v)),
    weightsHO: parentA.weightsHO.map((v, i) => pick(v, parentB.weightsHO[i] ?? v)),
    biasO: parentA.biasO.map((v, i) => pick(v, parentB.biasO[i] ?? v)),
    hue: (parentA.hue + Math.floor(randRange(-18, 18)) + 360) % 360,
    fitness: 0,
  };
}

export function evaluateGenome(
  genome: LabGenome,
  inputs: number[]
): { moveLeft: boolean; moveRight: boolean; jump: boolean } {
  const hidden = new Array<number>(LAB_HIDDEN_COUNT);
  for (let h = 0; h < LAB_HIDDEN_COUNT; h++) {
    let sum = genome.biasH[h] || 0;
    const base = h * LAB_INPUT_COUNT;
    for (let i = 0; i < LAB_INPUT_COUNT; i++) {
      sum += (inputs[i] || 0) * (genome.weightsIH[base + i] || 0);
    }
    hidden[h] = Math.tanh(sum);
  }

  let outL = genome.biasO[0] || 0;
  let outR = genome.biasO[1] || 0;
  let outJ = genome.biasO[2] || 0;
  for (let h = 0; h < LAB_HIDDEN_COUNT; h++) {
    const hv = hidden[h];
    outL += hv * (genome.weightsHO[h * LAB_OUTPUT_COUNT] || 0);
    outR += hv * (genome.weightsHO[h * LAB_OUTPUT_COUNT + 1] || 0);
    outJ += hv * (genome.weightsHO[h * LAB_OUTPUT_COUNT + 2] || 0);
  }

  const moveLeft = outL > 0.15 && outL > outR;
  const moveRight = outR > 0.15 && outR >= outL;
  const jump = outJ > 0.2;
  return { moveLeft, moveRight, jump };
}

export function getEmptyLabState(): LabTrainingState {
  return {
    version: 1,
    totalGenerations: 0,
    totalEpisodes: 0,
    totalBeatenCount: 0,
    raceWins: 0,
    raceLosses: 0,
    globalBestGenome: null,
    hallOfFame: [],
    mapRecords: {},
    sharedNotes: [],
    defaultGroupSize: 16,
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeGenome(raw: any): LabGenome | null {
  if (!raw || typeof raw !== 'object') return null;
  if (
    !Array.isArray(raw.weightsIH) ||
    raw.weightsIH.length !== LAB_INPUT_COUNT * LAB_HIDDEN_COUNT ||
    !Array.isArray(raw.biasH) ||
    raw.biasH.length !== LAB_HIDDEN_COUNT ||
    !Array.isArray(raw.weightsHO) ||
    raw.weightsHO.length !== LAB_HIDDEN_COUNT * LAB_OUTPUT_COUNT ||
    !Array.isArray(raw.biasO) ||
    raw.biasO.length !== LAB_OUTPUT_COUNT
  ) {
    return null;
  }
  return {
    id: typeof raw.id === 'string' ? raw.id : makeGenomeId(),
    weightsIH: raw.weightsIH.map((n: any) => roundWeight(Number(n) || 0)),
    biasH: raw.biasH.map((n: any) => roundWeight(Number(n) || 0)),
    weightsHO: raw.weightsHO.map((n: any) => roundWeight(Number(n) || 0)),
    biasO: raw.biasO.map((n: any) => roundWeight(Number(n) || 0)),
    hue: Number.isFinite(Number(raw.hue)) ? ((Math.round(Number(raw.hue)) % 360) + 360) % 360 : 200,
    fitness: Number.isFinite(Number(raw.fitness)) ? Math.round(Number(raw.fitness)) : 0,
  };
}

export function loadLabState(): LabTrainingState {
  try {
    if (typeof localStorage === 'undefined') return getEmptyLabState();
    const raw = localStorage.getItem(AI_LAB_STORAGE_KEY);
    if (!raw) return getEmptyLabState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return getEmptyLabState();

    const mapRecords: Record<string, LabMapRecord> = {};
    if (parsed.mapRecords && typeof parsed.mapRecords === 'object') {
      for (const [key, val] of Object.entries(parsed.mapRecords)) {
        const rec = val as any;
        if (!rec || typeof rec !== 'object' || !rec.mapId) continue;
        mapRecords[key] = {
          mapId: String(rec.mapId),
          mapTitle: String(rec.mapTitle || 'Map'),
          mapSource:
            rec.mapSource === 'community'
              ? 'community'
              : rec.mapSource === 'curriculum'
              ? 'curriculum'
              : 'prebuilt',
          theme: String(rec.theme || 'Grassland'),
          difficulty: String(rec.difficulty || 'Normal'),
          generations: Math.max(0, Math.round(Number(rec.generations || 0))),
          bestProgressPct: clamp(Number(rec.bestProgressPct || 0), 0, 100),
          bestTimeMs: Number.isFinite(Number(rec.bestTimeMs)) && Number(rec.bestTimeMs) > 0
            ? Math.round(Number(rec.bestTimeMs))
            : null,
          timesBeaten: Math.max(0, Math.round(Number(rec.timesBeaten || 0))),
          beaten: Boolean(rec.beaten),
          bestFitness: Number.isFinite(Number(rec.bestFitness)) ? Number(rec.bestFitness) : 0,
          bestGenome: sanitizeGenome(rec.bestGenome),
          progressHistory: Array.isArray(rec.progressHistory)
            ? rec.progressHistory.slice(-40).map((n: any) => clamp(Number(n || 0), 0, 100))
            : [],
          deathHotspots: Array.isArray(rec.deathHotspots)
            ? rec.deathHotspots
                .slice(0, 24)
                .filter((p: any) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
                .map((p: any) => ({
                  x: Math.round(Number(p.x)),
                  y: Math.round(Number(p.y)),
                  count: Math.max(1, Math.round(Number(p.count || 1))),
                }))
            : [],
          jumpSuccessSpots: Array.isArray(rec.jumpSuccessSpots)
            ? rec.jumpSuccessSpots
                .slice(0, 20)
                .filter((p: any) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.y)))
                .map((p: any) => ({
                  x: Math.round(Number(p.x)),
                  y: Math.round(Number(p.y)),
                  count: Math.max(1, Math.round(Number(p.count || 1))),
                }))
            : [],
          lastTrainedAt: String(rec.lastTrainedAt || ''),
        };
      }
    }

    const hallOfFame: LabGenome[] = Array.isArray(parsed.hallOfFame)
      ? parsed.hallOfFame
          .map((g: any) => sanitizeGenome(g))
          .filter((g: LabGenome | null): g is LabGenome => Boolean(g))
          .slice(0, 8)
      : [];

    const sharedNotes: LabSharedNote[] = Array.isArray(parsed.sharedNotes)
      ? parsed.sharedNotes
          .filter((n: any) => n && typeof n.text === 'string' && n.text.trim().length > 0)
          .slice(0, 40)
          .map((n: any) => ({
            id: typeof n.id === 'string' ? n.id : makeGenomeId(),
            author: String(n.author || 'Cubio AI').slice(0, 24),
            kind: ['tip', 'warning', 'milestone', 'strategy', 'race'].includes(String(n.kind))
              ? (n.kind as LabSharedNote['kind'])
              : 'tip',
            text: String(n.text).slice(0, 180),
            mapTitle: String(n.mapTitle || 'Lab Map').slice(0, 60),
            gen: Math.max(0, Math.round(Number(n.gen || 0))),
            at: String(n.at || new Date().toISOString()),
          }))
      : [];

    return {
      version: 1,
      totalGenerations: Math.max(0, Math.round(Number(parsed.totalGenerations || 0))),
      totalEpisodes: Math.max(0, Math.round(Number(parsed.totalEpisodes || 0))),
      totalBeatenCount: Math.max(0, Math.round(Number(parsed.totalBeatenCount || 0))),
      raceWins: Math.max(0, Math.round(Number(parsed.raceWins || 0))),
      raceLosses: Math.max(0, Math.round(Number(parsed.raceLosses || 0))),
      globalBestGenome: sanitizeGenome(parsed.globalBestGenome),
      hallOfFame,
      mapRecords,
      sharedNotes,
      defaultGroupSize: clamp(Math.round(Number(parsed.defaultGroupSize || 16)), 2, 60),
      updatedAt: String(parsed.updatedAt || new Date().toISOString()),
    };
  } catch {
    return getEmptyLabState();
  }
}

export function saveLabState(state: LabTrainingState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    // Cap stored mapRecords to 80 most recently trained maps to stay lightweight
    const entries = Object.entries(state.mapRecords).sort((a, b) =>
      String(b[1].lastTrainedAt || '').localeCompare(String(a[1].lastTrainedAt || ''))
    );
    const trimmed: Record<string, LabMapRecord> = {};
    for (const [k, v] of entries.slice(0, 140)) {
      trimmed[k] = v;
    }
    const payload: LabTrainingState = {
      ...state,
      mapRecords: trimmed,
      hallOfFame: state.hallOfFame.slice(0, 8),
      sharedNotes: (state.sharedNotes || []).slice(0, 40),
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(AI_LAB_STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent(AI_LAB_UPDATED_EVENT));
  } catch {}
}

export function resetMapLabRecord(mapId: string): LabTrainingState {
  const st = loadLabState();
  delete st.mapRecords[mapId];
  saveLabState(st);
  return st;
}

export function resetAllLabTraining(): LabTrainingState {
  const empty = getEmptyLabState();
  saveLabState(empty);
  return empty;
}

export function getAiLabTrainingSummary(): AiLabTrainingSummary {
  const state = loadLabState();
  const records = Object.values(state.mapRecords);
  const themeBuckets: Record<string, { trained: number; beaten: number; progressSum: number; gensSum: number }> = {};
  const diffBuckets: Record<string, { trained: number; beaten: number; progressSum: number }> = {};
  const beatenMapIds: string[] = [];
  let progressSum = 0;
  let deathHotspotsCount = 0;
  let jumpSpotsCount = 0;

  for (const r of records) {
    progressSum += r.bestProgressPct;
    deathHotspotsCount += r.deathHotspots.length;
    jumpSpotsCount += r.jumpSuccessSpots.length;
    if (r.beaten) beatenMapIds.push(r.mapId);

    const tKey = r.theme || 'Grassland';
    if (!themeBuckets[tKey]) themeBuckets[tKey] = { trained: 0, beaten: 0, progressSum: 0, gensSum: 0 };
    themeBuckets[tKey].trained += 1;
    if (r.beaten) themeBuckets[tKey].beaten += 1;
    themeBuckets[tKey].progressSum += r.bestProgressPct;
    themeBuckets[tKey].gensSum += r.generations;

    const dKey = r.difficulty || 'Normal';
    if (!diffBuckets[dKey]) diffBuckets[dKey] = { trained: 0, beaten: 0, progressSum: 0 };
    diffBuckets[dKey].trained += 1;
    if (r.beaten) diffBuckets[dKey].beaten += 1;
    diffBuckets[dKey].progressSum += r.bestProgressPct;
  }

  const themeStats: AiLabTrainingSummary['themeStats'] = {};
  const hardThemes: string[] = [];
  for (const [k, b] of Object.entries(themeBuckets)) {
    const avgP = b.trained > 0 ? Math.round(b.progressSum / b.trained) : 0;
    const avgG = b.trained > 0 ? Math.round(b.gensSum / b.trained) : 0;
    themeStats[k] = { trained: b.trained, beaten: b.beaten, avgProgressPct: avgP, avgGens: avgG };
    if (avgP < 65 || b.beaten === 0) hardThemes.push(k);
  }

  const difficultyStats: AiLabTrainingSummary['difficultyStats'] = {};
  for (const [k, b] of Object.entries(diffBuckets)) {
    difficultyStats[k] = {
      trained: b.trained,
      beaten: b.beaten,
      avgProgressPct: b.trained > 0 ? Math.round(b.progressSum / b.trained) : 0,
    };
  }

  return {
    trainedMapsCount: records.length,
    beatenMapsCount: beatenMapIds.length,
    totalGenerations: state.totalGenerations,
    totalEpisodes: state.totalEpisodes,
    avgBestProgressPct: records.length > 0 ? Math.round(progressSum / records.length) : 0,
    beatenMapIds: beatenMapIds.slice(0, 40),
    themeStats,
    difficultyStats,
    hardThemes: hardThemes.slice(0, 8),
    deathHotspotsCount,
    jumpSpotsCount,
    updatedAt: state.updatedAt,
  };
}

function addHotspot(list: LabHotspot[], x: number, y: number, maxItems: number): LabHotspot[] {
  const gx = Math.round(x / 32) * 32;
  const gy = Math.round(y / 32) * 32;
  const existing = list.find((h) => Math.abs(h.x - gx) <= 32 && Math.abs(h.y - gy) <= 32);
  if (existing) {
    existing.count += 1;
    return list;
  }
  const next = [...list, { x: gx, y: gy, count: 1 }];
  next.sort((a, b) => b.count - a.count);
  return next.slice(0, maxItems);
}

export interface CompiledLabMap {
  map: GameMap;
  isLowGravity: boolean;
  disableBottomDeathLine: boolean;
  spawnX: number;
  spawnY: number;
  goalX: number;
  goalY: number;
  goalW: number;
  goalH: number;
  goalDist: number;
  deathY: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  solids: LevelElement[];
  oneWayPlatforms: LevelElement[];
  movingPlatformIds: Set<string>;
  bounceWalls: LevelElement[];
  hazards: LevelElement[];
  laserBeams: LevelElement[];
  bounces: LevelElement[];
  boostPads: LevelElement[];
  dashRings: LevelElement[];
  bumperOrbs: LevelElement[];
  windFans: LevelElement[];
  blackHoles: LevelElement[];
  gravityFlips: LevelElement[];
  portals: LevelElement[];
  zeroGZones: LevelElement[];
  conveyors: LevelElement[];
  keys: LevelElement[];
  lockedDoors: LevelElement[];
  switchBlocks: LevelElement[];
  levers: LevelElement[];
  pressurePlates: LevelElement[];
  doors: LevelElement[];
  trapdoors: LevelElement[];
  checkpoints: LevelElement[];
  scaleBlocks: LevelElement[];
  expGiant3x: LevelElement[];
  expTokens: LevelElement[];
  shieldOrbs: LevelElement[];
  coins: LevelElement[];
  waters: LevelElement[];
  enemyIds: Set<string>;
  incomingLogicSources: Map<string, string[]>;
}

export function compileMapForLab(map: GameMap): CompiledLabMap {
  const els = Array.isArray(map.elements) ? map.elements : [];
  const spawnEl = els.find((e) => e.type === 'spawn');
  // Prioritize real finish flag -> coinvault -> portal (never end early on a warp portal when a flag exists!)
  const goalEl =
    els.find((e) => e.type === 'flag') ||
    els.find((e) => e.type === 'coinvault') ||
    els.find((e) => e.type === 'portal');

  const solids: LevelElement[] = [];
  const oneWayPlatforms: LevelElement[] = [];
  const movingPlatformIds = new Set<string>();
  const bounceWalls: LevelElement[] = [];
  const hazards: LevelElement[] = [];
  const laserBeams: LevelElement[] = [];
  const bounces: LevelElement[] = [];
  const boostPads: LevelElement[] = [];
  const dashRings: LevelElement[] = [];
  const bumperOrbs: LevelElement[] = [];
  const windFans: LevelElement[] = [];
  const blackHoles: LevelElement[] = [];
  const gravityFlips: LevelElement[] = [];
  const portals: LevelElement[] = [];
  const zeroGZones: LevelElement[] = [];
  const conveyors: LevelElement[] = [];
  const keys: LevelElement[] = [];
  const lockedDoors: LevelElement[] = [];
  const switchBlocks: LevelElement[] = [];
  const levers: LevelElement[] = [];
  const pressurePlates: LevelElement[] = [];
  const doors: LevelElement[] = [];
  const trapdoors: LevelElement[] = [];
  const checkpoints: LevelElement[] = [];
  const scaleBlocks: LevelElement[] = [];
  const expGiant3x: LevelElement[] = [];
  const expTokens: LevelElement[] = [];
  const shieldOrbs: LevelElement[] = [];
  const coins: LevelElement[] = [];
  const waters: LevelElement[] = [];
  const enemyIds = new Set<string>();
  const incomingLogicSources = new Map<string, string[]>();

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const el of els) {
    const w = Math.max(8, Number(el.width || 32));
    const h = Math.max(8, Number(el.height || 32));
    minX = Math.min(minX, el.x);
    maxX = Math.max(maxX, el.x + w);
    minY = Math.min(minY, el.y);
    maxY = Math.max(maxY, el.y + h);

    if (Array.isArray(el.wireTargetIds)) {
      for (const tid of el.wireTargetIds) {
        if (!tid || tid === el.id) continue;
        const list = incomingLogicSources.get(tid) || [];
        if (!list.includes(el.id)) list.push(el.id);
        incomingLogicSources.set(tid, list);
      }
    }

    if (el.type === 'bouncewall') {
      bounceWalls.push(el);
    } else if (el.type === 'boostpad') {
      boostPads.push(el);
    } else if (el.type === 'dashring') {
      dashRings.push(el);
    } else if (el.type === 'bumperorb') {
      bumperOrbs.push(el);
    } else if (el.type === 'blackhole') {
      blackHoles.push(el);
    } else if (el.type === 'gravityflip') {
      gravityFlips.push(el);
    } else if (el.type === 'portal') {
      portals.push(el);
    } else if (el.type === 'exp_zero_g_zone') {
      zeroGZones.push(el);
    } else if (el.type === 'key') {
      keys.push(el);
    } else if (el.type === 'lockeddoor') {
      lockedDoors.push(el);
    } else if (el.type === 'switchblock') {
      switchBlocks.push(el);
    } else if (el.type === 'lever') {
      levers.push(el);
    } else if (el.type === 'pressureplate') {
      pressurePlates.push(el);
    } else if (el.type === 'checkpoint') {
      checkpoints.push(el);
    } else if (el.type === 'scaleblock') {
      scaleBlocks.push(el);
    } else if (el.type === 'exp_giant_3x') {
      expGiant3x.push(el);
    } else if (
      el.type === 'exp_enemy_morph' ||
      el.type === 'exp_magnet' ||
      el.type === 'exp_slowmo' ||
      el.type === 'exp_phase'
    ) {
      expTokens.push(el);
    } else if (el.type === 'shieldorb') {
      shieldOrbs.push(el);
    } else if (el.type === 'water') {
      waters.push(el);
    } else if (el.type === 'laserbeam') {
      laserBeams.push(el);
      hazards.push(el);
    } else if (BOUNCE_TYPES.has(el.type)) {
      bounces.push(el);
    } else if (ONE_WAY_PLATFORM_TYPES.has(el.type)) {
      oneWayPlatforms.push(el);
      if (
        el.type === 'movingplatform' ||
        el.type === 'fallingplatform' ||
        (el.type === 'platform' && Boolean(el.moving))
      ) {
        movingPlatformIds.add(el.id);
      }
    } else if (SOLID_TYPES.has(el.type)) {
      solids.push(el);
      if (el.type === 'windfan') windFans.push(el);
      if (el.type === 'conveyor') conveyors.push(el);
      if (el.type === 'door') doors.push(el);
      if (el.type === 'trapdoor') trapdoors.push(el);
      if (el.type === 'exp_surprise_box') coins.push(el);
      if (el.type === 'crumble') movingPlatformIds.add(el.id);
    } else if (HAZARD_TYPES.has(el.type)) {
      hazards.push(el);
      if (ENEMY_TYPES.has(el.type)) enemyIds.add(el.id);
    } else if (COIN_TYPES.has(el.type)) {
      coins.push(el);
    }
  }

  if (!Number.isFinite(minX)) {
    minX = 0;
    maxX = 800;
    minY = 0;
    maxY = 480;
  }

  const spawnX = spawnEl ? spawnEl.x + Math.max(0, (spawnEl.width - PLAYER_W) / 2) : minX + 48;
  const spawnY = spawnEl ? spawnEl.y + spawnEl.height - PLAYER_H - 2 : maxY - 96;
  const goalX = goalEl ? goalEl.x : maxX - 64;
  const goalY = goalEl ? goalEl.y : spawnY - 40;
  const goalW = goalEl ? Math.max(24, goalEl.width || 32) : 36;
  const goalH = goalEl ? Math.max(36, goalEl.height || 56) : 64;
  const goalDist = Math.max(120, Math.hypot(goalX + goalW / 2 - spawnX, goalY + goalH / 2 - spawnY));
  // Synced with real GameCanvas.tsx bottom death line threshold (1800) or map maxY + 260
  const deathY = Math.max(maxY + 260, 1800);

  return {
    map,
    isLowGravity: map.gameMode === 'low_gravity',
    disableBottomDeathLine: Boolean(map.disableBottomDeathLine),
    spawnX,
    spawnY,
    goalX,
    goalY,
    goalW,
    goalH,
    goalDist,
    deathY,
    minX,
    maxX,
    minY,
    maxY,
    solids,
    oneWayPlatforms,
    movingPlatformIds,
    bounceWalls,
    hazards,
    laserBeams,
    bounces,
    boostPads,
    dashRings,
    bumperOrbs,
    windFans,
    blackHoles,
    gravityFlips,
    portals,
    zeroGZones,
    conveyors,
    keys,
    lockedDoors,
    switchBlocks,
    levers,
    pressurePlates,
    doors,
    trapdoors,
    checkpoints,
    scaleBlocks,
    expGiant3x,
    expTokens,
    shieldOrbs,
    coins,
    waters,
    enemyIds,
    incomingLogicSources,
  };
}

export interface LabAgent {
  genome: LabGenome;
  avatar: AvatarConfig;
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
  alive: boolean;
  won: boolean;
  ticksAlive: number;
  maxProgress: number; // 0..1
  bestDist: number;
  staleTicks: number;
  localStallTicks: number;
  lastPosX: number;
  lastPosY: number;
  stalledDirFlip: 1 | -1;
  stalledActionTimer: number;
  explorationBias: number;
  lastGoalNote: string;
  coinsCollected: number;
  collectedCoinIds: Set<string>;
  trail: Array<{ x: number; y: number }>;
  deathReason: 'hazard' | 'enemy' | 'fall' | 'timeout' | 'stuck' | null;
  lastJumpTick: number;
  lastJumpPos: { x: number; y: number } | null;
  recordedJumpSuccess: boolean;
  lastPropEvent: string;
  lastPropEventTick: number;
}

export function spawnGenerationAgents(
  compiled: CompiledLabMap,
  groupSize: number,
  seedGenomes: LabGenome[],
  generation: number,
  stagnationCount = 0
): LabAgent[] {
  const count = clamp(Math.round(groupSize), 2, 60);
  const genomes: LabGenome[] = [];

  if (seedGenomes.length === 0) {
    for (let i = 0; i < count; i++) {
      genomes.push(createRandomGenome((i * 360) / count));
    }
  } else {
    const sorted = seedGenomes.slice().sort((a, b) => b.fitness - a.fitness);
    const eliteCap = stagnationCount >= 3 ? Math.max(1, Math.floor(count * 0.12)) : Math.max(1, Math.min(4, Math.floor(count * 0.2)));
    for (let i = 0; i < eliteCap && i < sorted.length; i++) {
      const e = cloneGenome(sorted[i]);
      e.fitness = 0;
      genomes.push(e);
    }
    const pool = sorted.slice(0, Math.max(2, Math.min(6, sorted.length)));
    // Boost mutation & fresh explorers when stagnating so AI Cubios try new strategies instead of repeating the same failure!
    const stagBoost = Math.min(0.45, stagnationCount * 0.08);
    const mutRate = clamp(0.3 - Math.min(0.14, generation * 0.003) + stagBoost, 0.12, 0.65);
    const mutStr = clamp(0.8 - Math.min(0.38, generation * 0.008) + stagBoost * 1.4, 0.3, 1.45);
    const freshCount = Math.max(1, Math.min(Math.floor(count * 0.45), 1 + Math.floor(stagnationCount * 0.8)));

    while (genomes.length < count - freshCount) {
      const pA = pool[Math.floor(Math.random() * pool.length)];
      const pB = pool[Math.floor(Math.random() * pool.length)];
      genomes.push(crossoverAndMutate(pA, pB, mutRate, mutStr));
    }
    while (genomes.length < count) {
      genomes.push(createRandomGenome(Math.floor(Math.random() * 360)));
    }
  }

  return genomes.map((genome, idx) => ({
    genome,
    avatar: buildCubioAvatarFromGenome(genome, `Cubio #${idx + 1}`, idx),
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
    alive: true,
    won: false,
    ticksAlive: 0,
    maxProgress: 0,
    bestDist: compiled.goalDist,
    staleTicks: 0,
    localStallTicks: 0,
    lastPosX: compiled.spawnX,
    lastPosY: compiled.spawnY,
    stalledDirFlip: idx % 2 === 0 ? -1 : 1,
    stalledActionTimer: 0,
    explorationBias: (idx % 5) * 0.22,
    lastGoalNote: '',
    coinsCollected: 0,
    collectedCoinIds: new Set<string>(),
    trail: [{ x: compiled.spawnX + PLAYER_W / 2, y: compiled.spawnY + PLAYER_H / 2 }],
    deathReason: null,
    lastJumpTick: -99,
    lastJumpPos: null,
    recordedJumpSuccess: false,
    lastPropEvent: '',
    lastPropEventTick: -999,
  }));
}

function overlaps(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function hasElementAtPoint(list: LevelElement[], px: number, py: number, pad = 0): boolean {
  for (let i = 0; i < list.length; i++) {
    const el = list[i];
    if (
      px >= el.x - pad &&
      px <= el.x + (el.width || 32) + pad &&
      py >= el.y - pad &&
      py <= el.y + (el.height || 32) + pad
    ) {
      return true;
    }
  }
  return false;
}

function resolveKeyColor(raw?: string): string {
  const s = String(raw || 'gold').toLowerCase();
  if (s === 'red' || s === 'blue' || s === 'green' || s === 'purple' || s === 'gold') return s;
  return 'gold';
}

function isLabBridgeSolid(el: LevelElement, toggledSwitchColors: Set<string>): boolean {
  const startsOpen = el.bridgeDefaultOpen !== false;
  const c = String(el.switchColor || 'red').toLowerCase();
  const switchedOn = toggledSwitchColors.has(c);
  return startsOpen ? switchedOn : !switchedOn;
}

function isSolidCurrently(
  el: LevelElement,
  simTimeSec: number,
  unlockedDoorIds: Set<string>,
  toggledSwitchColors: Set<string>,
  logic?: LabLogicSnapshot
): boolean {
  if (el.type === 'beatblock') return isBeatBlockSolid(el.beatColor, simTimeSec);
  if (el.type === 'bridgeblock') {
    const startsOpen = el.bridgeDefaultOpen !== false;
    if (logic && logic.wiredTargetIds.has(el.id)) {
      const sig = logic.poweredTargetIds.has(el.id);
      return startsOpen ? sig : !sig;
    }
    return isLabBridgeSolid(el, toggledSwitchColors);
  }
  if (el.type === 'lockeddoor') return !unlockedDoorIds.has(el.id);
  if (el.type === 'door' && (el.doorMode || 'toggle') === 'toggle') {
    if (logic) {
      if (logic.openDoorIds.has(el.id)) return false;
      if (logic.wiredTargetIds.has(el.id)) return !logic.poweredTargetIds.has(el.id);
    }
    return !el.doorOpen;
  }
  if (el.type === 'trapdoor' && logic) {
    if (logic.openTrapdoorIds.has(el.id)) return false;
  }
  return true;
}

function hasAnyRectAtPoint(
  list: Array<{ x: number; y: number; width?: number; height?: number }>,
  px: number,
  py: number,
  pad = 0
): boolean {
  for (let i = 0; i < list.length; i++) {
    const el = list[i];
    if (
      px >= el.x - pad &&
      px <= el.x + (el.width || 32) + pad &&
      py >= el.y - pad &&
      py <= el.y + (el.height || 32) + pad
    ) {
      return true;
    }
  }
  return false;
}

function hasCircleAtPoint(
  list: LabProjectileSnapshot[],
  px: number,
  py: number,
  pad = 0
): boolean {
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    const r = b.radius + pad;
    if (Math.hypot(px - b.x, py - b.y) <= r) return true;
  }
  return false;
}

export interface LabPhysicsEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  coyote: number;
  jumpBuffer?: number;
  squashX?: number;
  squashY?: number;
  standingOnIce?: boolean;
  standingOnTurboIce?: boolean;
  touchingSlime?: boolean;
  inWater?: boolean;
  inZeroG?: boolean;
  onConveyor?: boolean;
  gravityDir?: 1 | -1;
  boostMomentumTimer?: number;
  portalCooldown?: number;
  portalLockId?: string | null;
  gravityFlipCooldown?: number;
  boostPadCooldown?: number;
  dashRingCooldown?: number;
  bumperCooldowns?: Map<string, number>;
  leverCooldowns?: Map<string, number>;
  scaleFactor?: number;
  scaleCooldown?: number;
  shieldTimer?: number;
  phaseTimer?: number;
  magnetTimer?: number;
  slowmoTimer?: number;
  morphTimer?: number;
  morphKind?: string;
  latchedSpiderId?: string | null;
  spiderLatchTicks?: number;
  spiderEscapePresses?: number;
  lastJumpHeld?: boolean;
  heldKeysByColor?: Record<string, number>;
  collectedKeyIds?: Set<string>;
  unlockedDoorIds?: Set<string>;
  toggledSwitchColors?: Set<string>;
  interactedLeverIds?: Set<string>;
  pressedPlateIds?: Set<string>;
  rodePlatformIds?: Set<string>;
  usedPortalIds?: Set<string>;
  usedExpIds?: Set<string>;
  reachedCheckpoints?: Set<string>;
  visitedCells?: Set<string>;
  standingPlatformId?: string | null;
  checkpointX?: number;
  checkpointY?: number;
  facing: 1 | -1;
  won: boolean;
  maxProgress: number;
  ticksAlive: number;
  coinsCollected?: number;
  collectedCoinIds?: Set<string>;
  lastGoalNote?: string;
  lastPropEvent?: string;
  lastPropEventTick?: number;
}

function resolveTacticalGoal(
  agent: LabPhysicsEntity,
  compiled: CompiledLabMap,
  live?: LabLiveWorldContext
): { gx: number; gy: number; note: string } {
  const defaultGoal = {
    gx: compiled.goalX + compiled.goalW / 2,
    gy: compiled.goalY + compiled.goalH / 2,
    note: '',
  };
  const sc = agent.scaleFactor || 1;
  const cx = agent.x + (PLAYER_W * sc) / 2;
  const cy = agent.y + (PLAYER_H * sc) / 2;
  const logic = live?.logic;

  // 1) If a spider is latched, agent focuses on escaping (handled in sensor/action layer)
  // 2) If a wired target (moving platform / door / bridge) is currently inactive and a lever/plate activates it, go activate the lever/plate!
  if (logic && logic.wiredTargetIds.size > 0) {
    let bestSrc: LevelElement | null = null;
    let bestDist = Infinity;
    let targetLabel = 'mechanism';
    for (const tid of logic.wiredTargetIds) {
      if (logic.poweredTargetIds.has(tid)) continue;
      const targetEl = compiled.map.elements?.find((e) => e.id === tid);
      if (!targetEl) continue;
      const tcx = targetEl.x + (targetEl.width || 32) / 2;
      const tcy = targetEl.y + (targetEl.height || 32) / 2;
      if (Math.hypot(tcx - cx, tcy - cy) > 900) continue;
      const srcIds = compiled.incomingLogicSources.get(tid) || [];
      for (const sid of srcIds) {
        const srcEl =
          compiled.levers.find((l) => l.id === sid) ||
          compiled.pressurePlates.find((p) => p.id === sid);
        if (!srcEl) continue;
        if (srcEl.type === 'lever' && logic.activeLeverIds.has(srcEl.id)) continue;
        if (srcEl.type === 'pressureplate' && logic.activePlateIds.has(srcEl.id)) continue;
        const d = Math.hypot(srcEl.x + (srcEl.width || 32) / 2 - cx, srcEl.y + (srcEl.height || 32) / 2 - cy);
        if (d < bestDist) {
          bestDist = d;
          bestSrc = srcEl;
          targetLabel =
            targetEl.type === 'movingplatform'
              ? 'moving platform'
              : targetEl.type === 'door'
              ? 'wired door'
              : targetEl.type === 'bridgeblock'
              ? 'bridge'
              : 'mechanism';
        }
      }
    }
    if (bestSrc) {
      return {
        gx: bestSrc.x + (bestSrc.width || 32) / 2,
        gy: bestSrc.y + (bestSrc.height || 32) / 2,
        note: `Analyzing puzzle: heading to ${bestSrc.type === 'lever' ? 'lever' : 'pressure plate'} to activate ${targetLabel}.`,
      };
    }
  }

  // 3) If a locked door is still locked and its matching key exists uncollected, seek the key first!
  const unlocked = agent.unlockedDoorIds || new Set<string>();
  const collectedKeys = agent.collectedKeyIds || new Set<string>();
  const held = agent.heldKeysByColor || {};
  for (let d = 0; d < compiled.lockedDoors.length; d++) {
    const door = compiled.lockedDoors[d];
    if (unlocked.has(door.id)) continue;
    const dc = resolveKeyColor(door.keyColor);
    if ((held[dc] || 0) > 0) continue;
    const keyEl = compiled.keys.find(
      (k) => !collectedKeys.has(k.id) && resolveKeyColor(k.keyColor) === dc
    );
    if (keyEl) {
      return {
        gx: keyEl.x + (keyEl.width || 24) / 2,
        gy: keyEl.y + (keyEl.height || 24) / 2,
        note: `Locked ${dc} door ahead — seeking the ${dc} key first.`,
      };
    }
  }

  return defaultGoal;
}

export function buildAgentSensors(
  agent: LabPhysicsEntity,
  compiled: CompiledLabMap,
  live?: LabLiveWorldContext
): number[] {
  const gDir = agent.gravityDir || 1;
  const sc = agent.scaleFactor || 1;
  const pw = PLAYER_W * sc;
  const ph = PLAYER_H * sc;
  const cx = agent.x + pw / 2;
  const cy = agent.y + ph / 2;
  const dir = agent.facing;
  const goal = resolveTacticalGoal(agent, compiled, live);
  agent.lastGoalNote = goal.note;
  const dx = goal.gx - cx;
  const dy = goal.gy - cy;
  const dist = Math.max(1, Math.hypot(dx, dy));

  const footY = gDir === 1 ? agent.y + ph + 14 : agent.y - 14;
  const headY = gDir === 1 ? agent.y - 18 : agent.y + ph + 18;
  const simTimeSec = live?.simTimeSec ?? 0;
  const unlocked = agent.unlockedDoorIds || new Set<string>();
  const switches = agent.toggledSwitchColors || new Set<string>();
  const livePlats = live?.movingPlatforms || null;

  const hasGroundAt = (px: number, py: number, pad: number) => {
    for (let i = 0; i < compiled.solids.length; i++) {
      const el = compiled.solids[i];
      if (!isSolidCurrently(el, simTimeSec, unlocked, switches, live?.logic)) continue;
      if (
        px >= el.x - pad &&
        px <= el.x + (el.width || 32) + pad &&
        py >= el.y - pad &&
        py <= el.y + (el.height || 32) + pad
      ) {
        return true;
      }
    }
    if (livePlats) {
      for (let i = 0; i < livePlats.length; i++) {
        const mp = livePlats[i];
        if (!mp.solid) continue;
        if (px >= mp.x - pad && px <= mp.x + mp.width + pad && py >= mp.y - pad && py <= mp.y + mp.height + pad) {
          return true;
        }
      }
    }
    return (
      hasElementAtPoint(compiled.oneWayPlatforms, px, py, pad) ||
      hasElementAtPoint(compiled.bounceWalls, px, py, pad) ||
      hasElementAtPoint(compiled.bounces, px, py, pad)
    );
  };

  const groundAheadClose = hasGroundAt(cx + dir * 28, footY, 2) ? 1 : 0;
  const groundAheadFar = hasGroundAt(cx + dir * 74, footY, 4) ? 1 : 0;
  const wallAhead =
    hasElementAtPoint(
      compiled.solids.filter((el) => isSolidCurrently(el, simTimeSec, unlocked, switches, live?.logic)),
      cx + dir * (pw * 0.5 + 12),
      cy,
      2
    ) ||
    hasElementAtPoint(
      compiled.lockedDoors.filter((d) => !unlocked.has(d.id)),
      cx + dir * (pw * 0.5 + 12),
      cy,
      2
    ) ||
    hasElementAtPoint(compiled.bounceWalls, cx + dir * (pw * 0.5 + 12), cy, 2)
      ? 1
      : 0;
  const stepAheadHigh = hasElementAtPoint(compiled.solids, cx + dir * 32, cy - 34 * gDir, 4) ? 1 : 0;

  const liveEnemies = live?.enemies
    ? live.enemies.filter((e) => !e.isSquished && !(e.kind === 'spider' && e.spiderState === 'ceiling_hidden'))
    : null;
  const liveProjs = live?.projectiles || [];

  const hazardAt = (px: number, py: number, pad: number) => {
    if (liveEnemies) {
      if (hasAnyRectAtPoint(liveEnemies, px, py, pad)) return true;
    } else if (hasElementAtPoint(compiled.hazards, px, py, pad)) {
      return true;
    }
    if (liveEnemies) {
      for (let i = 0; i < compiled.hazards.length; i++) {
        const el = compiled.hazards[i];
        if (compiled.enemyIds.has(el.id)) continue;
        if (
          el.type === 'laserbeam' &&
          live?.logic?.wiredTargetIds.has(el.id) &&
          !live.logic.poweredTargetIds.has(el.id)
        ) {
          continue;
        }
        if (
          px >= el.x - pad &&
          px <= el.x + (el.width || 32) + pad &&
          py >= el.y - pad &&
          py <= el.y + (el.height || 32) + pad
        ) {
          return true;
        }
      }
    }
    if (hasElementAtPoint(compiled.blackHoles, px, py, pad)) return true;
    if (liveProjs.length > 0 && hasCircleAtPoint(liveProjs, px, py, pad + 8)) return true;
    return false;
  };

  const hazardClose = hazardAt(cx + dir * 34, cy + 4 * gDir, 14) ? 1 : 0;
  const hazardMid = hazardAt(cx + dir * 82, cy + 4 * gDir, 18) ? 1 : 0;
  const bounceAhead =
    hasElementAtPoint(compiled.bounces, cx + dir * 42, cy + 6 * gDir, 14) ||
    hasElementAtPoint(compiled.bounceWalls, cx + dir * 36, cy, 10) ||
    hasElementAtPoint(compiled.boostPads, cx + dir * 42, cy + 6 * gDir, 14) ||
    hasElementAtPoint(compiled.dashRings, cx + dir * 44, cy, 16) ||
    hasElementAtPoint(compiled.bumperOrbs, cx + dir * 42, cy, 16) ||
    hasElementAtPoint(compiled.portals, cx + dir * 44, cy, 14) ||
    hasElementAtPoint(compiled.gravityFlips, cx + dir * 44, cy, 14) ||
    hasElementAtPoint(compiled.scaleBlocks, cx + dir * 44, cy, 16) ||
    hasElementAtPoint(compiled.levers, cx + dir * 44, cy, 18) ||
    hasElementAtPoint(compiled.pressurePlates, cx + dir * 44, cy + 6 * gDir, 18) ||
    hasElementAtPoint(compiled.windFans, cx + dir * 44, cy, 16)
      ? 1
      : 0;
  const ceilingBlocked = hasElementAtPoint(compiled.solids, cx, headY, 2) ? 1 : 0;
  const coinAhead =
    hasElementAtPoint(compiled.coins, cx + dir * 56, cy - 12 * gDir, 26) ||
    hasElementAtPoint(compiled.keys, cx + dir * 56, cy - 12 * gDir, 28) ||
    hasElementAtPoint(compiled.shieldOrbs, cx + dir * 56, cy - 12 * gDir, 28) ||
    hasElementAtPoint(compiled.expTokens, cx + dir * 56, cy - 12 * gDir, 28) ||
    hasElementAtPoint(compiled.expGiant3x, cx + dir * 56, cy - 12 * gDir, 28)
      ? 1
      : 0;

  return [
    agent.grounded ? 1 : 0,
    clamp(agent.vx / LAB_MAX_SPEED, -1, 1),
    clamp((agent.vy * gDir) / LAB_MAX_FALL, -1, 1),
    groundAheadClose,
    groundAheadFar,
    wallAhead,
    stepAheadHigh,
    hazardClose,
    hazardMid,
    bounceAhead,
    clamp(dx / dist, -1, 1),
    clamp((dy * gDir) / dist, -1, 1),
    ceilingBlocked,
    coinAhead,
  ];
}

function recordPropEvent(ent: LabPhysicsEntity, text: string) {
  ent.lastPropEvent = text;
  ent.lastPropEventTick = ent.ticksAlive;
}

function applyLabScaleTo(ent: LabPhysicsEntity, targetScale: number) {
  const prevScale = ent.scaleFactor || 1;
  if (prevScale === targetScale) return;
  const prevH = PLAYER_H * prevScale;
  const prevW = PLAYER_W * prevScale;
  const nextH = PLAYER_H * targetScale;
  const nextW = PLAYER_W * targetScale;
  // Keep feet planted cleanly on the ground (or ceiling when inverted!)
  ent.x += (prevW - nextW) * 0.5;
  if ((ent.gravityDir || 1) === 1) {
    ent.y += prevH - nextH;
  }
  ent.scaleFactor = targetScale;
  ent.scaleCooldown = 28;
}

function stepEntityPhysics(
  a: LabPhysicsEntity,
  input: { moveLeft: boolean; moveRight: boolean; jump: boolean },
  compiled: CompiledLabMap,
  live?: LabLiveWorldContext
): { hitHazard: boolean; hitEnemy: boolean; fell: boolean; bounced: boolean; jumped: boolean } {
  const simTimeSec = live?.simTimeSec ?? 0;
  const gravityDir: 1 | -1 = a.gravityDir || 1;
  a.gravityDir = gravityDir;
  if (!a.heldKeysByColor) a.heldKeysByColor = {};
  if (!a.collectedKeyIds) a.collectedKeyIds = new Set<string>();
  if (!a.unlockedDoorIds) a.unlockedDoorIds = new Set<string>();
  if (!a.toggledSwitchColors) a.toggledSwitchColors = new Set<string>();
  if (!a.interactedLeverIds) a.interactedLeverIds = new Set<string>();
  if (!a.pressedPlateIds) a.pressedPlateIds = new Set<string>();
  if (!a.rodePlatformIds) a.rodePlatformIds = new Set<string>();
  if (!a.usedPortalIds) a.usedPortalIds = new Set<string>();
  if (!a.usedExpIds) a.usedExpIds = new Set<string>();
  if (!a.reachedCheckpoints) a.reachedCheckpoints = new Set<string>();
  if (!a.bumperCooldowns) a.bumperCooldowns = new Map<string, number>();
  if (!a.leverCooldowns) a.leverCooldowns = new Map<string, number>();

  // Step cooldowns & expansion timers
  a.boostMomentumTimer = Math.max(0, (a.boostMomentumTimer || 0) - 1);
  a.portalCooldown = Math.max(0, (a.portalCooldown || 0) - 1);
  a.gravityFlipCooldown = Math.max(0, (a.gravityFlipCooldown || 0) - 1);
  a.boostPadCooldown = Math.max(0, (a.boostPadCooldown || 0) - 1);
  a.dashRingCooldown = Math.max(0, (a.dashRingCooldown || 0) - 1);
  a.scaleCooldown = Math.max(0, (a.scaleCooldown || 0) - 1);
  a.shieldTimer = Math.max(0, (a.shieldTimer || 0) - 1);
  a.phaseTimer = Math.max(0, (a.phaseTimer || 0) - 1);
  a.magnetTimer = Math.max(0, (a.magnetTimer || 0) - 1);
  a.slowmoTimer = Math.max(0, (a.slowmoTimer || 0) - 1);
  a.morphTimer = Math.max(0, (a.morphTimer || 0) - 1);
  if (a.morphTimer === 0) a.morphKind = '';

  for (const [bid, cd] of a.bumperCooldowns.entries()) {
    if (cd <= 1) a.bumperCooldowns.delete(bid);
    else a.bumperCooldowns.set(bid, cd - 1);
  }
  for (const [lid, cd] of a.leverCooldowns.entries()) {
    if (cd <= 1) a.leverCooldowns.delete(lid);
    else a.leverCooldowns.set(lid, cd - 1);
  }

  // Dynamic hitbox synced with Scale Blocks & Giant 3x!
  const sc = a.scaleFactor || 1;
  const pw = PLAYER_W * sc;
  const ph = PLAYER_H * sc;

  // Handle latched spider struggle (5 jumps shakes it off, matching GameCanvas!)
  const jumpJustPressed = input.jump && !a.lastJumpHeld;
  a.lastJumpHeld = input.jump;
  let spiderKilled = false;
  if (a.latchedSpiderId) {
    a.spiderLatchTicks = Math.max(0, (a.spiderLatchTicks ?? 120) - 1);
    if (jumpJustPressed) {
      a.spiderEscapePresses = (a.spiderEscapePresses || 0) + 1;
      a.squashX = 1.18;
      a.squashY = 0.85;
      recordPropEvent(a, `Shaking off spider (${a.spiderEscapePresses}/5)!`);
      if (a.spiderEscapePresses >= 5) {
        a.latchedSpiderId = null;
        a.spiderLatchTicks = 0;
        a.spiderEscapePresses = 0;
        a.vy = -7.5 * gravityDir;
        recordPropEvent(a, 'Shook the spider loose!');
      }
    } else if (a.spiderLatchTicks <= 0) {
      a.latchedSpiderId = null;
      a.spiderEscapePresses = 0;
      spiderKilled = true;
    }
  }

  // Smooth squash & stretch recovery
  a.squashX = (a.squashX ?? 1) + (1 - (a.squashX ?? 1)) * 0.22;
  a.squashY = (a.squashY ?? 1) + (1 - (a.squashY ?? 1)) * 0.22;

  const baseGravity = compiled.isLowGravity ? LAB_GRAVITY_LOW : LAB_GRAVITY;
  const maxFall = compiled.isLowGravity ? LAB_MAX_FALL_LOW : LAB_MAX_FALL;
  const baseJump = compiled.isLowGravity ? LAB_JUMP_VY_LOW : LAB_JUMP_VY;
  const springVy = compiled.isLowGravity ? LAB_SPRING_VY_LOW : LAB_SPRING_VY;
  const speedScale = sc === 0.5 ? 1.12 : sc === 2 ? 0.92 : sc >= 3 ? 0.85 : 1;
  const spiderSlowScale = a.latchedSpiderId ? 0.65 : 1;
  const phaseFloatScale = a.phaseTimer > 0 ? 0.68 : 1;

  // Water & Zero-G Zone detection
  a.inWater = false;
  for (let w = 0; w < compiled.waters.length; w++) {
    const wel = compiled.waters[w];
    if (overlaps(a.x + 4, a.y + 4, Math.max(6, pw - 8), Math.max(6, ph - 8), wel.x, wel.y, wel.width || 32, wel.height || 32)) {
      a.inWater = true;
      break;
    }
  }
  a.inZeroG = false;
  for (let z = 0; z < compiled.zeroGZones.length; z++) {
    const zel = compiled.zeroGZones[z];
    if (overlaps(a.x + 4, a.y + 4, Math.max(6, pw - 8), Math.max(6, ph - 8), zel.x, zel.y, zel.width || 32, zel.height || 32)) {
      a.inZeroG = true;
      break;
    }
  }

  // Horizontal movement using EXACT GameCanvas.tsx constants
  const turboScale = a.standingOnTurboIce ? 1.62 : 1;
  const accel =
    (a.inWater
      ? LAB_ACCEL_WATER
      : a.touchingSlime
      ? LAB_ACCEL_SLIME
      : a.standingOnTurboIce
      ? LAB_ACCEL_TURBO_ICE
      : a.standingOnIce
      ? LAB_ACCEL_ICE
      : LAB_ACCEL) * Math.max(0.7, speedScale) * spiderSlowScale;
  const maxSpeed =
    (a.inWater
      ? LAB_MAX_SPEED_WATER
      : a.touchingSlime
      ? LAB_MAX_SPEED_SLIME
      : a.standingOnIce
      ? LAB_MAX_SPEED_ICE
      : LAB_MAX_SPEED) *
    turboScale *
    speedScale *
    spiderSlowScale;
  const friction = a.inWater
    ? LAB_FRICTION_WATER
    : a.touchingSlime
    ? LAB_FRICTION_SLIME
    : a.standingOnTurboIce
    ? LAB_FRICTION_TURBO_ICE
    : a.standingOnIce
    ? LAB_FRICTION_ICE
    : a.boostMomentumTimer > 0
    ? 0.965
    : LAB_FRICTION;

  if (input.moveLeft) {
    if (a.boostMomentumTimer > 0 && a.vx < -maxSpeed) {
      a.vx *= 0.985;
    } else {
      a.vx = Math.max(a.vx - accel, -maxSpeed);
    }
    a.facing = -1;
  } else if (input.moveRight) {
    if (a.boostMomentumTimer > 0 && a.vx > maxSpeed) {
      a.vx *= 0.985;
    } else {
      a.vx = Math.min(a.vx + accel, maxSpeed);
    }
    a.facing = 1;
  } else {
    a.vx *= friction;
    if (Math.abs(a.vx) < 0.08) a.vx = 0;
  }

  // Coyote time & jump buffer
  if (a.grounded) a.coyote = LAB_COYOTE_FRAMES;
  else if (a.coyote > 0) a.coyote -= 1;

  if (input.jump) a.jumpBuffer = LAB_JUMP_BUFFER_FRAMES;
  else if ((a.jumpBuffer ?? 0) > 0) a.jumpBuffer = (a.jumpBuffer ?? 0) - 1;

  // Water buoyancy vs Zero-G vs Ghost Phase float vs normal/inverted gravity & jump
  let jumped = false;
  if (a.inWater) {
    a.vy = clamp(a.vy + 0.15 * gravityDir, -4.6, 3.4);
    if (input.jump) {
      a.vy = gravityDir === 1 ? Math.max(-4.6, a.vy - 0.65) : Math.min(4.6, a.vy + 0.65);
      a.jumpBuffer = 0;
      jumped = true;
    }
  } else {
    const grav = baseGravity * (a.inZeroG ? 0.24 : phaseFloatScale);
    a.vy = clamp(a.vy + grav * gravityDir, -20, maxFall);
    if ((a.inZeroG || a.phaseTimer > 0) && input.jump) {
      a.vy = gravityDir === 1 ? Math.max(-5.2, a.vy - 0.34) : Math.min(5.2, a.vy + 0.34);
    }
    if ((a.jumpBuffer ?? 0) > 0 && a.coyote > 0) {
      a.vy = (a.touchingSlime ? baseJump * 0.66 : baseJump) * gravityDir;
      a.grounded = false;
      a.coyote = 0;
      a.jumpBuffer = 0;
      a.squashX = 0.72;
      a.squashY = 1.35;
      jumped = true;
    }
  }

  // Wind Fan forces
  for (let wf = 0; wf < compiled.windFans.length; wf++) {
    const el = compiled.windFans[wf];
    const wDir = el.windDir || 'up';
    const zone = getWindZoneRect(el.x, el.y, el.width || 32, el.height || 32, wDir, el.windRange ?? 180);
    if (overlaps(a.x, a.y, pw, ph, zone.x, zone.y, zone.width, zone.height)) {
      const power = (el.windStrength ?? 100) / 100;
      if (wDir === 'up') {
        a.vy = Math.max(-9.6 * power, a.vy - 0.88 * power);
        a.grounded = false;
      } else if (wDir === 'down') {
        a.vy = Math.min(12 * power, a.vy + 0.72 * power);
      } else if (wDir === 'left') {
        a.vx = Math.max(-9.6 * power, a.vx - 0.78 * power);
      } else {
        a.vx = Math.min(9.6 * power, a.vx + 0.78 * power);
      }
      recordPropEvent(a, 'Caught in a wind fan stream!');
    }
  }

  // Black Hole pull & singularity core hazard
  let hitHazard = spiderKilled;
  for (let bh = 0; bh < compiled.blackHoles.length; bh++) {
    const el = compiled.blackHoles[bh];
    const bw = el.width || 48;
    const bhH = el.height || 48;
    const bhCx = el.x + bw / 2;
    const bhCy = el.y + bhH / 2;
    const dx = bhCx - (a.x + pw / 2);
    const dy = bhCy - (a.y + ph / 2);
    const dist = Math.hypot(dx, dy);
    const coreRadius = Math.min(bw, bhH) * 0.34 + 6;
    if (dist <= coreRadius && a.phaseTimer <= 0) {
      hitHazard = true;
      break;
    }
    const pullRadius = Math.max(60, el.blackHoleRadius ?? 160);
    if (dist > 4 && dist <= pullRadius) {
      const strength = Math.max(80, el.blackHoleStrength ?? 420);
      const falloff = 1 - dist / pullRadius;
      const pullAccel = (strength / 420) * 0.56 * (0.32 + 0.68 * falloff * falloff);
      a.vx += (dx / dist) * pullAccel;
      a.vy += (dy / dist) * pullAccel;
      if ((dy / dist) * pullAccel * gravityDir < -0.18) a.grounded = false;
      recordPropEvent(a, 'Fighting black hole pull!');
    }
  }

  // Levers & Pressure Plates interaction!
  for (let li = 0; li < compiled.levers.length; li++) {
    const el = compiled.levers[li];
    if ((a.leverCooldowns.get(el.id) || 0) > 0) continue;
    const lw = el.width || 32;
    const lh = el.height || 36;
    if (overlaps(a.x - 10, a.y - 8, pw + 20, ph + 16, el.x, el.y, lw, lh)) {
      const alreadyOn = live?.logic?.activeLeverIds.has(el.id) ?? a.interactedLeverIds.has(el.id);
      if (!alreadyOn) {
        live?.onToggleLever?.(el.id);
        a.interactedLeverIds.add(el.id);
        a.leverCooldowns.set(el.id, 60);
        recordPropEvent(a, 'Flipped a lever to activate linked props!');
      }
    }
  }
  for (let ppi = 0; ppi < compiled.pressurePlates.length; ppi++) {
    const el = compiled.pressurePlates[ppi];
    if (overlaps(a.x, a.y, pw, ph, el.x + 2, el.y - 6, Math.max(4, (el.width || 36) - 4), (el.height || 14) + 8)) {
      if (!a.pressedPlateIds.has(el.id)) {
        a.pressedPlateIds.add(el.id);
        recordPropEvent(a, 'Pressed a pressure plate!');
      }
    }
  }

  // Keys, Locked Doors, Switches, Shield Orbs, Scale Blocks, Expansion Blocks, Checkpoints
  for (let k = 0; k < compiled.keys.length; k++) {
    const el = compiled.keys[k];
    if (a.collectedKeyIds.has(el.id)) continue;
    if (overlaps(a.x, a.y, pw, ph, el.x, el.y, el.width || 24, el.height || 24)) {
      a.collectedKeyIds.add(el.id);
      const kc = resolveKeyColor(el.keyColor);
      a.heldKeysByColor[kc] = (a.heldKeysByColor[kc] || 0) + 1;
      recordPropEvent(a, `Picked up a ${kc} key!`);
    }
  }
  for (let d = 0; d < compiled.lockedDoors.length; d++) {
    const el = compiled.lockedDoors[d];
    if (a.unlockedDoorIds.has(el.id)) continue;
    if (overlaps(a.x + a.vx - 4, a.y - 4, pw + 8, ph + 8, el.x, el.y, el.width || 32, el.height || 48)) {
      const dc = resolveKeyColor(el.keyColor);
      if ((a.heldKeysByColor[dc] || 0) > 0) {
        a.heldKeysByColor[dc] -= 1;
        a.unlockedDoorIds.add(el.id);
        recordPropEvent(a, `Unlocked a ${dc} door!`);
      }
    }
  }
  for (let sw = 0; sw < compiled.switchBlocks.length; sw++) {
    const el = compiled.switchBlocks[sw];
    if (overlaps(a.x, a.y, pw, ph, el.x, el.y, el.width || 32, el.height || 32)) {
      const scName = String(el.switchColor || 'red').toLowerCase();
      if (!a.toggledSwitchColors.has(scName)) {
        a.toggledSwitchColors.add(scName);
        recordPropEvent(a, `Flipped a ${scName} switch!`);
      }
    }
  }
  for (let so = 0; so < compiled.shieldOrbs.length; so++) {
    const el = compiled.shieldOrbs[so];
    if (overlaps(a.x, a.y, pw, ph, el.x, el.y, el.width || 26, el.height || 26)) {
      if (a.shieldTimer < 300) {
        a.shieldTimer = 480;
        recordPropEvent(a, 'Shield orb active!');
      }
    }
  }
  for (let scb = 0; scb < compiled.scaleBlocks.length; scb++) {
    const el = compiled.scaleBlocks[scb];
    if (a.scaleCooldown <= 0 && overlaps(a.x, a.y, pw, ph, el.x, el.y, el.width || 32, el.height || 32)) {
      const sMode = el.scaleMode || 'grow';
      const targetScale = sMode === 'shrink' ? 0.5 : sMode === 'reset' ? 1 : 2;
      if (a.scaleFactor !== targetScale) {
        applyLabScaleTo(a, targetScale);
        recordPropEvent(a, targetScale === 0.5 ? 'Shrunk to 0.5x at scale block!' : targetScale === 2 ? 'Grew to 2x at scale block!' : 'Reset to 1x size!');
      }
    }
  }
  // Expansion Pack: 3x Giant Block
  for (let eg = 0; eg < compiled.expGiant3x.length; eg++) {
    const el = compiled.expGiant3x[eg];
    if (a.scaleCooldown <= 0 && overlaps(a.x, a.y, pw, ph, el.x, el.y, el.width || 32, el.height || 32)) {
      if (a.scaleFactor !== 3) {
        applyLabScaleTo(a, 3);
        a.usedExpIds.add(el.id);
        recordPropEvent(a, '3x Giant Power active!');
      }
    }
  }
  // Expansion Pack: Enemy Morph, Coin Magnet, Time Slow, Ghost Phase
  for (let et = 0; et < compiled.expTokens.length; et++) {
    const el = compiled.expTokens[et];
    if (a.usedExpIds.has(el.id)) continue;
    if (overlaps(a.x, a.y, pw, ph, el.x, el.y, el.width || 28, el.height || 28)) {
      a.usedExpIds.add(el.id);
      if (el.type === 'exp_enemy_morph') {
        const dur = Math.max(2, Number(el.morphDurationSec ?? 12));
        a.morphTimer = Math.round(dur * 60);
        a.morphKind = el.morphEnemyType || 'chaser';
        recordPropEvent(a, `Morphed into ${a.morphKind}!`);
      } else if (el.type === 'exp_magnet') {
        const dur = Math.max(2, Number(el.powerupDurationSec ?? 14));
        a.magnetTimer = Math.round(dur * 60);
        recordPropEvent(a, 'Coin Magnet active!');
      } else if (el.type === 'exp_slowmo') {
        const dur = Math.max(2, Number(el.powerupDurationSec ?? 10));
        a.slowmoTimer = Math.round(dur * 60);
        recordPropEvent(a, 'Time Slow active!');
      } else if (el.type === 'exp_phase') {
        const dur = Math.max(2, Number(el.powerupDurationSec ?? 6));
        a.phaseTimer = Math.round(dur * 60);
        recordPropEvent(a, 'Ghost Phase active — passing through threats!');
      }
    }
  }

  for (let cp = 0; cp < compiled.checkpoints.length; cp++) {
    const el = compiled.checkpoints[cp];
    if (!a.reachedCheckpoints.has(el.id) && overlaps(a.x, a.y, pw, ph, el.x, el.y, el.width || 28, el.height || 44)) {
      a.reachedCheckpoints.add(el.id);
      a.checkpointX = el.x;
      a.checkpointY = el.y + (el.height || 44) - ph - 2;
      recordPropEvent(a, 'Reached a checkpoint!');
    }
  }

  // Recompute hitbox dimensions in case scale block changed size
  const curSc = a.scaleFactor || 1;
  const curW = PLAYER_W * curSc;
  const curH = PLAYER_H * curSc;

  // Bumper Orbs
  let bounced = false;
  for (let bo = 0; bo < compiled.bumperOrbs.length; bo++) {
    const el = compiled.bumperOrbs[bo];
    if ((a.bumperCooldowns.get(el.id) || 0) > 0) continue;
    const bw = el.width || 36;
    const bh = el.height || 36;
    const ocx = el.x + bw / 2;
    const ocy = el.y + bh / 2;
    const orbR = Math.max(8, Math.min(bw, bh) / 2);
    const nearX = Math.max(a.x, Math.min(ocx, a.x + curW));
    const nearY = Math.max(a.y, Math.min(ocy, a.y + curH));
    const ddx = nearX - ocx;
    const ddy = nearY - ocy;
    if (ddx * ddx + ddy * ddy <= orbR * orbR) {
      let nx = a.x + curW / 2 - ocx;
      let ny = a.y + curH / 2 - ocy;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      if (Math.abs(ny) < 0.2) {
        ny = -0.35 * gravityDir;
        const nLen = Math.hypot(nx, ny) || 1;
        nx /= nLen;
        ny /= nLen;
      }
      a.vx = nx * 11.8;
      a.vy = ny * 11.8;
      a.grounded = false;
      a.boostMomentumTimer = 15;
      a.bumperCooldowns.set(el.id, 10);
      a.squashX = 0.68;
      a.squashY = 1.38;
      bounced = true;
      recordPropEvent(a, 'Launched off a bumper orb!');
    }
  }

  // Boost Pads
  for (let bp = 0; bp < compiled.boostPads.length; bp++) {
    const el = compiled.boostPads[bp];
    if (a.boostPadCooldown <= 0 && overlaps(a.x, a.y, curW, curH, el.x, el.y - 4, el.width || 48, (el.height || 16) + 8)) {
      const dirSign = el.boostDir === 'left' ? -1 : 1;
      a.vx = dirSign * 13.5 * speedScale;
      a.facing = dirSign;
      a.boostMomentumTimer = 23;
      a.boostPadCooldown = 13;
      a.squashX = 1.38;
      a.squashY = 0.7;
      recordPropEvent(a, 'Blasted off a boost pad!');
    }
  }

  // Dash Rings
  for (let dr = 0; dr < compiled.dashRings.length; dr++) {
    const el = compiled.dashRings[dr];
    if (a.dashRingCooldown <= 0 && overlaps(a.x, a.y, curW, curH, el.x, el.y, el.width || 36, el.height || 48)) {
      const dirSign = el.boostDir === 'left' ? -1 : 1;
      a.vx = dirSign * 12.2 * speedScale;
      a.vy = -8.2 * gravityDir;
      a.grounded = false;
      a.facing = dirSign;
      a.boostMomentumTimer = 21;
      a.dashRingCooldown = 15;
      recordPropEvent(a, 'Boosted through a dash ring!');
    }
  }

  // Carry rider with moving platform delta BEFORE horizontal step
  const livePlats = live?.movingPlatforms || null;
  if (livePlats && a.standingPlatformId) {
    const plat = livePlats.find((mp) => mp.id === a.standingPlatformId && mp.solid);
    if (plat) {
      a.x += plat.dx;
      a.y += plat.dy;
    }
  }

  // Horizontal movement & collision (wood is pass-through via ONE_WAY_PLATFORM_TYPES; Ghost Phase can pass through thin blocks!)
  let touchingSlimeNow = false;
  a.x += a.vx;

  // Bounce Walls
  for (let bw = 0; bw < compiled.bounceWalls.length; bw++) {
    const el = compiled.bounceWalls[bw];
    const sw = el.width || 24;
    const sh = el.height || 64;
    if (overlaps(a.x, a.y, curW, curH, el.x, el.y, sw, sh)) {
      const hitFromLeft = a.vx > 0 || a.x + curW / 2 < el.x + sw / 2;
      if (hitFromLeft) {
        a.x = el.x - curW;
        a.vx = -9.0;
        a.facing = -1;
      } else {
        a.x = el.x + sw;
        a.vx = 9.0;
        a.facing = 1;
      }
      a.vy = -8.6 * gravityDir;
      a.grounded = false;
      a.boostMomentumTimer = 17;
      a.squashX = 0.65;
      a.squashY = 1.4;
      bounced = true;
      recordPropEvent(a, 'Bounced off a bounce wall!');
    }
  }

  // Locked doors horizontal collision
  for (let d = 0; d < compiled.lockedDoors.length; d++) {
    const el = compiled.lockedDoors[d];
    if (a.unlockedDoorIds.has(el.id)) continue;
    const sw = el.width || 32;
    const sh = el.height || 48;
    if (overlaps(a.x, a.y, curW, curH, el.x, el.y, sw, sh)) {
      if (a.vx > 0) a.x = el.x - curW;
      else if (a.vx < 0) a.x = el.x + sw;
      a.vx = 0;
    }
  }

  // Solid blocks horizontal collision (skip live crumble managed separately; ghost phase ignores thin walls)
  for (let s = 0; s < compiled.solids.length; s++) {
    const el = compiled.solids[s];
    if (livePlats && el.type === 'crumble') continue;
    if (!isSolidCurrently(el, simTimeSec, a.unlockedDoorIds, a.toggledSwitchColors, live?.logic)) continue;
    if (a.phaseTimer > 0 && (el.width || 32) <= 48 && el.type !== 'ground' && el.type !== 'grass') continue;
    const sw = el.width || 32;
    const sh = el.height || 32;
    if (overlaps(a.x, a.y, curW, curH, el.x, el.y, sw, sh)) {
      if (el.type === 'slime') touchingSlimeNow = true;
      if (a.vx > 0) a.x = el.x - curW;
      else if (a.vx < 0) a.x = el.x + sw;
      a.vx = 0;
    }
  }

  // Vertical movement & collision + surface tracking
  const wasGrounded = a.grounded;
  const prevVy = a.vy;
  a.grounded = false;
  a.standingOnIce = false;
  a.standingOnTurboIce = false;
  a.onConveyor = false;
  a.standingPlatformId = null;
  a.y += a.vy;

  const resolveVerticalRect = (
    x: number,
    y: number,
    sw: number,
    sh: number,
    elType: string,
    isOneWay: boolean,
    elId: string,
    boostDir?: string
  ) => {
    if (!overlaps(a.x, a.y, curW, curH, x, y, sw, sh)) return;
    if (isOneWay) {
      if (gravityDir === 1 && a.vy >= 0 && a.y + curH - a.vy <= y + 14) {
        a.y = y - curH;
        a.vy = 0;
        a.grounded = true;
        if (livePlats && compiled.movingPlatformIds.has(elId)) {
          a.standingPlatformId = elId;
          if (a.rodePlatformIds && !a.rodePlatformIds.has(elId)) {
            a.rodePlatformIds.add(elId);
            recordPropEvent(a, 'Standing on a moving platform!');
          }
        }
        if (!wasGrounded && prevVy > 3.2) {
          a.squashX = 1.24;
          a.squashY = 0.78;
        }
      } else if (gravityDir === -1 && a.vy <= 0 && a.y - a.vy >= y + sh - 14) {
        a.y = y + sh;
        a.vy = 0;
        a.grounded = true;
        if (livePlats && compiled.movingPlatformIds.has(elId)) {
          a.standingPlatformId = elId;
        }
      }
      return;
    }
    if (elType === 'slime') touchingSlimeNow = true;
    const landing = gravityDir === 1 ? a.vy >= 0 : a.vy <= 0;
    if (landing) {
      a.y = gravityDir === 1 ? y - curH : y + sh;
      a.vy = 0;
      a.grounded = true;
      if (!wasGrounded && Math.abs(prevVy) > 3.2) {
        a.squashX = 1.24;
        a.squashY = 0.78;
      }
      if (elType === 'ice') a.standingOnIce = true;
      else if (elType === 'exp_turbo_ice') {
        a.standingOnIce = true;
        a.standingOnTurboIce = true;
      } else if (elType === 'conveyor') {
        a.onConveyor = true;
        const beltDir = boostDir === 'left' ? -1 : 1;
        a.x += beltDir * 2.1 * speedScale;
      }
    } else {
      a.y = gravityDir === 1 ? y + sh : y - curH;
      a.vy = 0;
    }
  };

  for (let s = 0; s < compiled.solids.length; s++) {
    const el = compiled.solids[s];
    if (livePlats && el.type === 'crumble') continue;
    if (!isSolidCurrently(el, simTimeSec, a.unlockedDoorIds, a.toggledSwitchColors, live?.logic)) continue;
    resolveVerticalRect(el.x, el.y, el.width || 32, el.height || 32, el.type, false, el.id, el.boostDir);
  }
  for (let bw = 0; bw < compiled.bounceWalls.length; bw++) {
    const el = compiled.bounceWalls[bw];
    resolveVerticalRect(el.x, el.y, el.width || 24, el.height || 64, el.type, false, el.id);
  }
  for (let d = 0; d < compiled.lockedDoors.length; d++) {
    const el = compiled.lockedDoors[d];
    if (!a.unlockedDoorIds.has(el.id)) {
      resolveVerticalRect(el.x, el.y, el.width || 32, el.height || 48, el.type, false, el.id);
    }
  }
  // Static one-way platforms (including wood pass-through!)
  for (let p = 0; p < compiled.oneWayPlatforms.length; p++) {
    const el = compiled.oneWayPlatforms[p];
    if (livePlats && compiled.movingPlatformIds.has(el.id)) continue;
    resolveVerticalRect(el.x, el.y, el.width || 32, el.height || 20, el.type, true, el.id);
  }
  // Live moving / falling / crumble platforms from GameCanvas!
  if (livePlats) {
    for (let mp = 0; mp < livePlats.length; mp++) {
      const plat = livePlats[mp];
      if (!plat.solid) continue;
      resolveVerticalRect(plat.x, plat.y, plat.width, plat.height, plat.type, true, plat.id);
    }
  }

  a.touchingSlime = touchingSlimeNow;

  // Bounce Pads / Springs / Rainbow Bounce / Cloud Pads
  for (let b = 0; b < compiled.bounces.length; b++) {
    const el = compiled.bounces[b];
    const bw = el.width || 32;
    const bh = el.height || 24;
    if (el.type === 'cloudpad') {
      if (
        gravityDir === 1 &&
        a.x < el.x + bw &&
        a.x + curW > el.x &&
        a.y + curH >= el.y - 2 &&
        a.y + curH <= el.y + 18 &&
        a.vy >= 0
      ) {
        a.y = el.y - curH;
        a.vy = -11.5;
        a.grounded = false;
        a.squashX = 0.78;
        a.squashY = 1.28;
        bounced = true;
        recordPropEvent(a, 'Bounced on a cloud pad!');
      }
      continue;
    }
    if (overlaps(a.x, a.y, curW, curH, el.x, el.y, bw, bh)) {
      if (el.type === 'exp_rainbow_bounce') {
        a.vy = (input.jump ? -17.0 : -14.8) * gravityDir;
        recordPropEvent(a, 'Rainbow super bounce!');
      } else {
        a.vy = springVy * gravityDir;
        recordPropEvent(a, 'Sprung off a spring!');
      }
      a.grounded = false;
      a.coyote = 0;
      a.squashX = 0.6;
      a.squashY = 1.45;
      bounced = true;
    }
  }

  // Portals (teleport between matching channels A/B/C/D)
  if (a.portalCooldown <= 0 && compiled.portals.length >= 2) {
    for (let pi = 0; pi < compiled.portals.length; pi++) {
      const el = compiled.portals[pi];
      if (a.portalLockId === el.id) continue;
      if (overlaps(a.x, a.y, curW, curH, el.x, el.y, el.width || 32, el.height || 52)) {
        const channel = el.portalChannel || 'A';
        const same = compiled.portals.filter(
          (p) => (p.portalChannel || 'A') === channel && (!el.portalScopeId || p.portalScopeId === el.portalScopeId)
        );
        if (same.length >= 2) {
          const idx = same.findIndex((p) => p.id === el.id);
          const target = same[(idx + 1) % same.length];
          a.x = target.x + (target.width || 32) / 2 - curW / 2;
          a.y = target.y + (target.height || 52) / 2 - curH / 2;
          a.portalLockId = target.id;
          a.portalCooldown = 14;
          a.squashX = 0.68;
          a.squashY = 1.38;
          a.usedPortalIds.add(el.id);
          a.usedPortalIds.add(target.id);
          recordPropEvent(a, `Warped through portal ${channel}!`);
          break;
        }
      }
    }
  }
  if (a.portalCooldown === 0 && a.portalLockId) {
    const lockedPortal = compiled.portals.find((p) => p.id === a.portalLockId);
    if (!lockedPortal || !overlaps(a.x, a.y, curW, curH, lockedPortal.x, lockedPortal.y, lockedPortal.width || 32, lockedPortal.height || 52)) {
      a.portalLockId = null;
    }
  }

  // Gravity Flip Blocks
  if (a.gravityFlipCooldown <= 0) {
    for (let gf = 0; gf < compiled.gravityFlips.length; gf++) {
      const el = compiled.gravityFlips[gf];
      if (overlaps(a.x, a.y, curW, curH, el.x, el.y, el.width || 32, el.height || 32)) {
        const mode = el.flipDirection || 'toggle';
        const nextDir: 1 | -1 = mode === 'up' ? -1 : mode === 'down' ? 1 : gravityDir === 1 ? -1 : 1;
        if (nextDir !== gravityDir) {
          a.gravityDir = nextDir;
          a.gravityFlipCooldown = 25;
          a.vy = Math.abs(a.vy) > 2 ? a.vy * 0.25 : 2.2 * nextDir;
          a.grounded = false;
          a.squashX = 0.72;
          a.squashY = 1.35;
          recordPropEvent(a, nextDir === -1 ? 'Gravity flipped upside down!' : 'Gravity back to normal!');
          break;
        }
      }
    }
  }

  // Coins & surprise boxes (with Coin Magnet pull when active!)
  if (a.collectedCoinIds) {
    const grabRange = a.magnetTimer > 0 ? 140 : 0;
    for (let c = 0; c < compiled.coins.length; c++) {
      const el = compiled.coins[c];
      if (a.collectedCoinIds.has(el.id)) continue;
      if (
        overlaps(
          a.x - grabRange,
          a.y - grabRange,
          curW + grabRange * 2,
          curH + grabRange * 2,
          el.x,
          el.y,
          el.width || 24,
          el.height || 24
        )
      ) {
        a.collectedCoinIds.add(el.id);
        a.coinsCollected = (a.coinsCollected || 0) + (el.type === 'exp_surprise_box' ? 3 : 1);
      }
    }
  }

  // Static hazards (respect wired laserbeams & Ghost Phase immunity!)
  const liveEnemies = live?.enemies || null;
  if (!hitHazard && a.phaseTimer <= 0) {
    for (let h = 0; h < compiled.hazards.length; h++) {
      const el = compiled.hazards[h];
      if (liveEnemies && compiled.enemyIds.has(el.id)) continue;
      if (
        el.type === 'laserbeam' &&
        live?.logic?.wiredTargetIds.has(el.id) &&
        !live.logic.poweredTargetIds.has(el.id)
      ) {
        continue;
      }
      const pad = el.type === 'spike' ? 4 : 2;
      if (
        overlaps(
          a.x + 2,
          a.y + 2,
          Math.max(6, curW - 4),
          Math.max(6, curH - 4),
          el.x + pad,
          el.y + pad,
          Math.max(8, (el.width || 24) - pad * 2),
          Math.max(8, (el.height || 24) - pad * 2)
        )
      ) {
        hitHazard = true;
        break;
      }
    }
  }

  // Live moving enemies from GameCanvas! (Spiders drop & latch instead of instant kill!)
  let hitEnemy = false;
  if (liveEnemies && a.phaseTimer <= 0 && a.morphTimer <= 0) {
    for (let e = 0; e < liveEnemies.length; e++) {
      const en = liveEnemies[e];
      if (en.isSquished) continue;
      // Spiders hidden on the ceiling wait to fall down — never kill from spawn position!
      if (en.kind === 'spider' && en.spiderState === 'ceiling_hidden') continue;
      if (
        overlaps(
          a.x + 2,
          a.y + 2,
          Math.max(6, curW - 4),
          Math.max(6, curH - 4),
          en.x + 2,
          en.y + 2,
          Math.max(10, en.width - 4),
          Math.max(10, en.height - 4)
        )
      ) {
        if (en.kind === 'spider') {
          if (!a.latchedSpiderId && (en.spiderState === 'dropping' || en.spiderState === 'latched' || !en.spiderState)) {
            a.latchedSpiderId = en.id;
            a.spiderLatchTicks = 120;
            a.spiderEscapePresses = 0;
            recordPropEvent(a, 'Spider fell on me! Jumping to shake it off!');
          }
          continue;
        }
        const canStomp =
          en.kind !== 'spikeball' &&
          en.kind !== 'turret' &&
          ((gravityDir === 1 && a.vy > 0.6 && a.y + curH - a.vy <= en.y + 14) ||
            (gravityDir === -1 && a.vy < -0.6 && a.y - a.vy >= en.y + en.height - 14));
        if (canStomp || curSc >= 3) {
          a.vy = -9.8 * gravityDir;
          a.grounded = false;
          a.squashX = 0.68;
          a.squashY = 1.38;
          bounced = true;
          recordPropEvent(a, curSc >= 3 ? `Giant stomp on a ${en.kind}!` : `Bounced over a ${en.kind}!`);
        } else {
          hitEnemy = true;
          break;
        }
      }
    }
  }

  // Live enemy projectiles
  if (!hitEnemy && a.phaseTimer <= 0 && live?.projectiles && live.projectiles.length > 0) {
    const pcx = a.x + curW / 2;
    const pcy = a.y + curH / 2;
    for (let pi = 0; pi < live.projectiles.length; pi++) {
      const b = live.projectiles[pi];
      if (Math.hypot(pcx - b.x, pcy - b.y) < b.radius + curW * 0.42) {
        hitEnemy = true;
        break;
      }
    }
  }

  // Shield absorbs 1 hazard/enemy hit!
  if ((hitHazard || hitEnemy) && a.shieldTimer > 0) {
    a.shieldTimer = 0;
    a.vy = -6.5 * gravityDir;
    a.vx = -a.facing * 5.0;
    hitHazard = false;
    hitEnemy = false;
    recordPropEvent(a, 'Shield blocked an attack!');
  }

  // Respect disableBottomDeathLine map setting exactly like GameCanvas.tsx!
  const fell =
    gravityDir === 1
      ? !compiled.disableBottomDeathLine && a.y > compiled.deathY
      : a.y < -2200;
  return { hitHazard, hitEnemy, fell, bounced, jumped };
}

export function stepLabSimulation(
  agents: LabAgent[],
  compiled: CompiledLabMap,
  maxTicks = 780,
  live?: LabLiveWorldContext
): { aliveCount: number; wonCount: number; bestProgressPct: number; newlyWon: LabAgent[] } {
  let aliveCount = 0;
  let wonCount = 0;
  let bestProgress = 0;
  const newlyWon: LabAgent[] = [];
  const goalCx = compiled.goalX + compiled.goalW / 2;
  const goalCy = compiled.goalY + compiled.goalH / 2;

  for (let i = 0; i < agents.length; i++) {
    const a = agents[i];
    if (a.won) {
      wonCount += 1;
      bestProgress = 1;
      continue;
    }
    if (!a.alive) {
      if (a.maxProgress > bestProgress) bestProgress = a.maxProgress;
      continue;
    }

    a.ticksAlive += 1;
    const sensors = buildAgentSensors(a, compiled, live);
    let act = evaluateGenome(a.genome, sensors);

    // If a spider is latched on, furiously struggle-jump to shake it off!
    if (a.latchedSpiderId) {
      act = {
        ...act,
        jump: a.ticksAlive % 4 === 0,
      };
    } else if (a.stalledActionTimer > 0) {
      // Escape local traps by actually trying a different direction & jump instead of freezing on a wall!
      a.stalledActionTimer -= 1;
      act = {
        moveLeft: a.stalledDirFlip === -1,
        moveRight: a.stalledDirFlip === 1,
        jump: a.stalledActionTimer % 12 < 5,
      };
    }

    const res = stepEntityPhysics(a, act, compiled, live);
    if (res.jumped) {
      a.lastJumpTick = a.ticksAlive;
      a.lastJumpPos = { x: a.x + PLAYER_W / 2, y: a.y + PLAYER_H };
      a.recordedJumpSuccess = false;
    }

    // Track visited cells for curiosity reward
    const cellKey = `${Math.floor(a.x / 48)},${Math.floor(a.y / 48)}`;
    a.visitedCells.add(cellKey);

    // Local stall detection -> try new things instead of doing the exact same thing!
    if (Math.hypot(a.x - a.lastPosX, a.y - a.lastPosY) < 6) {
      a.localStallTicks += 1;
      if (a.localStallTicks >= 34 && a.stalledActionTimer <= 0) {
        a.stalledDirFlip = (a.facing === 1 ? -1 : 1) as 1 | -1;
        a.stalledActionTimer = 24 + Math.floor(Math.random() * 18);
        a.localStallTicks = 0;
        recordPropEvent(
          a,
          a.stalledDirFlip === -1
            ? 'Stalled — trying a new route back left!'
            : 'Stalled — jumping forward to try a new route!'
        );
      }
    } else {
      a.localStallTicks = 0;
      a.lastPosX = a.x;
      a.lastPosY = a.y;
    }

    const sc = a.scaleFactor || 1;
    const curW = PLAYER_W * sc;
    const curH = PLAYER_H * sc;

    // Goal check
    if (
      overlaps(
        a.x,
        a.y,
        curW,
        curH,
        compiled.goalX - 6,
        compiled.goalY - 8,
        compiled.goalW + 12,
        compiled.goalH + 12
      )
    ) {
      a.won = true;
      a.alive = false;
      a.maxProgress = 1;
      a.bestDist = 0;
      a.genome.fitness = Math.round(
        3000 +
          (maxTicks - a.ticksAlive) * 2.2 +
          a.coinsCollected * 35 +
          a.interactedLeverIds.size * 260 +
          a.usedPortalIds.size * 180 +
          a.visitedCells.size * 6
      );
      wonCount += 1;
      bestProgress = 1;
      newlyWon.push(a);
      continue;
    }

    // Progress tracking
    const cx = a.x + curW / 2;
    const cy = a.y + curH / 2;
    const dist = Math.hypot(goalCx - cx, goalCy - cy);
    const prog = clamp(1 - dist / compiled.goalDist, 0, 0.99);
    if (dist < a.bestDist - 2) {
      a.bestDist = dist;
      a.staleTicks = 0;
      if (prog > a.maxProgress) a.maxProgress = prog;
      if (
        a.lastJumpPos &&
        !a.recordedJumpSuccess &&
        a.ticksAlive - a.lastJumpTick > 8 &&
        a.ticksAlive - a.lastJumpTick < 42
      ) {
        a.recordedJumpSuccess = true;
      }
    } else {
      a.staleTicks += 1;
    }
    if (a.maxProgress > bestProgress) bestProgress = a.maxProgress;

    if (a.ticksAlive % 4 === 0) {
      a.trail.push({ x: cx, y: cy });
      if (a.trail.length > 26) a.trail.shift();
    }

    if (res.hitEnemy) {
      a.alive = false;
      a.deathReason = 'enemy';
    } else if (res.hitHazard) {
      a.alive = false;
      a.deathReason = 'hazard';
    } else if (res.fell) {
      a.alive = false;
      a.deathReason = 'fall';
    } else if (a.staleTicks > 195 && a.visitedCells.size < 4) {
      a.alive = false;
      a.deathReason = 'stuck';
    } else if (a.ticksAlive >= maxTicks) {
      a.alive = false;
      a.deathReason = 'timeout';
    } else {
      aliveCount += 1;
    }

    const curiosityBonus =
      a.interactedLeverIds.size * 260 +
      a.pressedPlateIds.size * 180 +
      a.rodePlatformIds.size * 140 +
      a.usedPortalIds.size * 120 +
      a.collectedKeyIds.size * 240 +
      a.unlockedDoorIds.size * 320 +
      a.usedExpIds.size * 140 +
      Math.min(240, a.visitedCells.size * 8);

    a.genome.fitness = Math.round(
      a.maxProgress * 1000 +
        curiosityBonus +
        a.coinsCollected * 35 +
        (a.deathReason === 'hazard' || a.deathReason === 'enemy' ? -45 : a.deathReason === 'stuck' ? -60 : 0) +
        Math.min(80, a.ticksAlive * 0.08)
    );
  }

  return {
    aliveCount,
    wonCount,
    bestProgressPct: Math.round(bestProgress * 100),
    newlyWon,
  };
}

export function commitGenerationResults(
  compiled: CompiledLabMap,
  mapSource: 'curriculum' | 'prebuilt' | 'community',
  agents: LabAgent[]
): { state: LabTrainingState; record: LabMapRecord; genBestProgressPct: number; genBeaten: boolean; newNote: LabSharedNote | null } {
  const state = loadLabState();
  const map = compiled.map;
  const existing: LabMapRecord = state.mapRecords[map.id] || {
    mapId: map.id,
    mapTitle: map.title || 'Map',
    mapSource,
    theme: String(map.theme || 'Grassland'),
    difficulty: String(map.difficulty || 'Normal'),
    generations: 0,
    bestProgressPct: 0,
    bestTimeMs: null,
    timesBeaten: 0,
    beaten: false,
    bestFitness: 0,
    bestGenome: null,
    progressHistory: [],
    deathHotspots: [],
    jumpSuccessSpots: [],
    lastTrainedAt: new Date().toISOString(),
  };

  const sorted = agents.slice().sort((a, b) => b.genome.fitness - a.genome.fitness);
  const topAgent = sorted[0];
  const genBestProgressPct = Math.round((topAgent?.maxProgress || 0) * 100);
  const winners = agents.filter((a) => a.won);
  const genBeaten = winners.length > 0;
  const prevBestPct = existing.bestProgressPct;
  const prevBeaten = existing.beaten;

  let deathHotspots = existing.deathHotspots.slice();
  let jumpSuccessSpots = existing.jumpSuccessSpots.slice();
  let hazardDeaths = 0;
  let fallDeaths = 0;
  let stuckDeaths = 0;
  for (const a of agents) {
    if (a.deathReason === 'hazard' || a.deathReason === 'enemy') {
      hazardDeaths += 1;
      deathHotspots = addHotspot(deathHotspots, a.x, a.y, 24);
    } else if (a.deathReason === 'fall') {
      fallDeaths += 1;
      deathHotspots = addHotspot(deathHotspots, a.x, a.y, 24);
    } else if (a.deathReason === 'stuck') {
      stuckDeaths += 1;
    }
    if (a.recordedJumpSuccess && a.lastJumpPos) {
      jumpSuccessSpots = addHotspot(jumpSuccessSpots, a.lastJumpPos.x, a.lastJumpPos.y, 20);
    }
  }

  let bestTimeMs = existing.bestTimeMs;
  let beatTimeImproved = false;
  if (winners.length > 0) {
    const fastestTicks = Math.min(...winners.map((w) => w.ticksAlive));
    const fastestMs = Math.round((fastestTicks / 60) * 1000);
    if (bestTimeMs === null || fastestMs < bestTimeMs) {
      bestTimeMs = fastestMs;
      beatTimeImproved = true;
    }
  }

  const nextBestGenome =
    topAgent && (!existing.bestGenome || topAgent.genome.fitness >= existing.bestFitness)
      ? cloneGenome(topAgent.genome)
      : existing.bestGenome;

  const improved = genBeaten || genBestProgressPct > prevBestPct;
  const nextStagnation = improved ? 0 : (existing.stagnationCount || 0) + 1;

  const updatedRecord: LabMapRecord = {
    ...existing,
    mapTitle: map.title || existing.mapTitle,
    mapSource,
    theme: String(map.theme || existing.theme),
    difficulty: String(map.difficulty || existing.difficulty),
    generations: existing.generations + 1,
    bestProgressPct: Math.max(existing.bestProgressPct, genBestProgressPct),
    bestTimeMs,
    timesBeaten: existing.timesBeaten + winners.length,
    beaten: existing.beaten || genBeaten,
    bestFitness: Math.max(existing.bestFitness, topAgent?.genome.fitness || 0),
    bestGenome: nextBestGenome,
    progressHistory: [...existing.progressHistory, genBestProgressPct].slice(-40),
    deathHotspots,
    jumpSuccessSpots,
    stagnationCount: nextStagnation,
    lastTrainedAt: new Date().toISOString(),
  };

  state.mapRecords[map.id] = updatedRecord;
  state.totalGenerations += 1;
  state.totalEpisodes += agents.length;
  if (genBeaten) state.totalBeatenCount += winners.length;

  // Choose one meaningful insight for the AI Cubios to share with the group & Cubio.ai
  const nextGen = updatedRecord.generations;
  const authorNum = Math.max(1, (sorted.findIndex((a) => a === topAgent) + 1) || 1);
  const authorLabel = `Cubio #${((topAgent?.genome.hue || 0) % Math.max(2, agents.length)) + authorNum}`;
  let newNote: LabSharedNote | null = null;
  if (genBeaten && !prevBeaten) {
    newNote = {
      id: makeGenomeId(),
      author: authorLabel,
      kind: 'milestone',
      text: `Cleared ${map.title} for the first time in ${((bestTimeMs || 0) / 1000).toFixed(2)}s. Sharing winning jump timing with the squad.`,
      mapTitle: map.title,
      gen: nextGen,
      at: new Date().toISOString(),
    };
  } else if (genBeaten && beatTimeImproved && bestTimeMs !== null) {
    newNote = {
      id: makeGenomeId(),
      author: authorLabel,
      kind: 'strategy',
      text: `Found a faster route on ${map.title}: ${(bestTimeMs / 1000).toFixed(2)}s. Sharing tighter movement weights.`,
      mapTitle: map.title,
      gen: nextGen,
      at: new Date().toISOString(),
    };
  } else if (genBestProgressPct >= prevBestPct + 8) {
    newNote = {
      id: makeGenomeId(),
      author: authorLabel,
      kind: 'tip',
      text: `Reached ${genBestProgressPct}% (+${genBestProgressPct - prevBestPct}% gain). Jumping earlier before gaps helped.`,
      mapTitle: map.title,
      gen: nextGen,
      at: new Date().toISOString(),
    };
  } else if (hazardDeaths >= Math.max(2, Math.floor(agents.length * 0.45))) {
    const worst = deathHotspots[0];
    newNote = {
      id: makeGenomeId(),
      author: authorLabel,
      kind: 'warning',
      text: `Marked hazard cluster near x=${worst ? worst.x : 0}. Recommending extra jump weight ahead of spikes.`,
      mapTitle: map.title,
      gen: nextGen,
      at: new Date().toISOString(),
    };
  } else if (fallDeaths >= Math.max(2, Math.floor(agents.length * 0.45))) {
    newNote = {
      id: makeGenomeId(),
      author: authorLabel,
      kind: 'warning',
      text: `Too many falls into gaps on ${map.title}. Increasing gap sensor priority for next group.`,
      mapTitle: map.title,
      gen: nextGen,
      at: new Date().toISOString(),
    };
  } else if (stuckDeaths >= Math.max(2, Math.floor(agents.length * 0.5)) && nextGen % 2 === 0) {
    newNote = {
      id: makeGenomeId(),
      author: authorLabel,
      kind: 'strategy',
      text: `Group stalled against a block wall. Sharing wall-jump recovery variation.`,
      mapTitle: map.title,
      gen: nextGen,
      at: new Date().toISOString(),
    };
  }

  if (newNote) {
    state.sharedNotes = [newNote, ...(state.sharedNotes || [])].slice(0, 40);
  }

  // Update Hall of Fame & global best genome
  if (topAgent) {
    const candidate = cloneGenome(topAgent.genome);
    if (!state.globalBestGenome || candidate.fitness >= state.globalBestGenome.fitness) {
      state.globalBestGenome = candidate;
    }
    const mergedHof = [...state.hallOfFame, candidate]
      .sort((a, b) => b.fitness - a.fitness)
      .slice(0, 8);
    state.hallOfFame = mergedHof;
  }

  state.defaultGroupSize = clamp(agents.length, 2, 60);
  saveLabState(state);

  return {
    state,
    record: updatedRecord,
    genBestProgressPct,
    genBeaten,
    newNote,
  };
}

export function getSeedGenomesForMap(mapId: string): LabGenome[] {
  const state = loadLabState();
  const seeds: LabGenome[] = [];
  const rec = state.mapRecords[mapId];
  if (rec?.bestGenome) seeds.push(rec.bestGenome);
  if (state.globalBestGenome) seeds.push(state.globalBestGenome);
  for (const g of state.hallOfFame) {
    seeds.push(g);
  }
  return seeds;
}

export function getBestRaceGenome(mapId: string): LabGenome {
  const seeds = getSeedGenomesForMap(mapId);
  if (seeds.length > 0) return cloneGenome(seeds[0]);
  return createRandomGenome(280);
}

export function recordLabRaceResult(
  mapTitle: string,
  playerWon: boolean,
  timeDiffMs: number
): LabTrainingState {
  const state = loadLabState();
  if (playerWon) state.raceWins = (state.raceWins || 0) + 1;
  else state.raceLosses = (state.raceLosses || 0) + 1;
  const note: LabSharedNote = {
    id: makeGenomeId(),
    author: 'Race Bot',
    kind: 'race',
    text: playerWon
      ? `You beat the AI on ${mapTitle} by ${(Math.abs(timeDiffMs) / 1000).toFixed(2)}s. Studying faster jumps.`
      : `AI won the 1v1 race on ${mapTitle}${timeDiffMs ? ` by ${(Math.abs(timeDiffMs) / 1000).toFixed(2)}s` : ''}.`,
    mapTitle,
    gen: state.mapRecords[mapTitle]?.generations || state.totalGenerations,
    at: new Date().toISOString(),
  };
  state.sharedNotes = [note, ...(state.sharedNotes || [])].slice(0, 40);
  saveLabState(state);
  return state;
}

export function describeAgentThought(
  agent: LabAgent,
  compiled: CompiledLabMap,
  live?: LabLiveWorldContext
): string {
  if (agent.won) return 'Reached the flag! Saving winning weights for the team.';
  if (!agent.alive) {
    if (agent.deathReason === 'enemy') return 'Attacked by an enemy. Marking threat zone for next group.';
    if (agent.deathReason === 'hazard') return 'Hit a hazard. Marking this spot for the next group.';
    if (agent.deathReason === 'fall') return 'Fell in a gap. Need to jump sooner next run.';
    if (agent.deathReason === 'stuck') return 'Got stuck on a block. Trying higher jump bias.';
    return 'Ran out of time. Need to keep pushing right faster.';
  }
  const pct = Math.round(agent.maxProgress * 100);
  if (agent.latchedSpiderId) {
    return `Spider fell on me! Shaking it off (${agent.spiderEscapePresses || 0}/5) (${pct}%)`;
  }
  if (agent.lastPropEvent && agent.ticksAlive - agent.lastPropEventTick <= 48) {
    return `${agent.lastPropEvent} (${pct}%)`;
  }
  if (agent.phaseTimer > 0) return `Ghost Phase active — gliding safely (${pct}%)`;
  if (agent.magnetTimer > 0) return `Coin Magnet active — pulling nearby coins (${pct}%)`;
  if (agent.slowmoTimer > 0) return `Time Slow active — lining up precision jumps (${pct}%)`;
  if (agent.scaleFactor >= 3) return `3x Giant mode — crushing enemies! (${pct}%)`;
  if (agent.scaleFactor === 0.5) return `Shrunk small — fitting through narrow paths (${pct}%)`;
  if (agent.standingPlatformId) return `Riding a moving platform toward the goal (${pct}%)`;
  if (agent.standingOnTurboIce) return `Turbo ice boost! Flying across (${pct}%)`;
  if (agent.standingOnIce) return `Slipping on ice -> balancing momentum (${pct}%)`;
  if (agent.touchingSlime) return `Slowed down by slime -> pushing through (${pct}%)`;
  if (agent.inZeroG) return `Floating in zero-gravity zone (${pct}%)`;
  if (agent.inWater) return `Swimming through water (${pct}%)`;
  if (agent.onConveyor) return `Riding a conveyor belt (${pct}%)`;
  if (agent.gravityDir === -1) return `Upside-down gravity! Navigating ceiling (${pct}%)`;
  if (agent.lastGoalNote) return `${agent.lastGoalNote} (${pct}%)`;
  const sensors = buildAgentSensors(agent, compiled, live);
  const act = evaluateGenome(agent.genome, sensors);
  if (sensors[7] > 0.5) return `Enemy or hazard close ahead -> ${act.jump ? 'dodging over' : 'backing off'} (${pct}%)`;
  if (sensors[9] > 0.5) return `Interactive prop or lever ahead -> aiming right at it (${pct}%)`;
  if (sensors[3] === 0 && agent.grounded) return `Gap detected right ahead -> ${act.jump ? 'leaping across' : 'checking edge'} (${pct}%)`;
  if (sensors[5] > 0.5) return `Wall block in front -> ${act.jump ? 'jumping up onto it' : 'backing up'} (${pct}%)`;
  if (sensors[13] > 0.5) return `Bonus, key, or extension ahead -> steering toward it (${pct}%)`;
  if (!agent.grounded && agent.vy * agent.gravityDir < 0) return `Airborne heading toward goal (${pct}%)`;
  if (act.moveRight && act.jump) return `Sprint-jump forward toward flag (${pct}%)`;
  if (act.moveRight) return `Clear path ahead -> running right (${pct}%)`;
  if (act.moveLeft) return `Stepping back to re-align or explore (${pct}%)`;
  return `Analyzing blocks ahead (${pct}%)`;
}

export function stepSinglePlayerRaceAgent(
  p: LabPhysicsEntity,
  input: { left: boolean; right: boolean; jump: boolean },
  compiled: CompiledLabMap,
  live?: LabLiveWorldContext
): { hitHazard: boolean; hitEnemy: boolean; fell: boolean } {
  if (p.won) return { hitHazard: false, hitEnemy: false, fell: false };
  p.ticksAlive += 1;

  const res = stepEntityPhysics(
    p,
    { moveLeft: input.left, moveRight: input.right, jump: input.jump },
    compiled,
    live
  );

  const sc = p.scaleFactor || 1;
  const curW = PLAYER_W * sc;
  const curH = PLAYER_H * sc;

  if (
    overlaps(
      p.x,
      p.y,
      curW,
      curH,
      compiled.goalX - 6,
      compiled.goalY - 8,
      compiled.goalW + 12,
      compiled.goalH + 12
    )
  ) {
    p.won = true;
    p.maxProgress = 1;
    return { hitHazard: false, hitEnemy: false, fell: false };
  }

  const goalCx = compiled.goalX + compiled.goalW / 2;
  const goalCy = compiled.goalY + compiled.goalH / 2;
  const dist = Math.hypot(goalCx - (p.x + curW / 2), goalCy - (p.y + curH / 2));
  p.maxProgress = Math.max(p.maxProgress, clamp(1 - dist / compiled.goalDist, 0, 0.99));

  return { hitHazard: res.hitHazard, hitEnemy: res.hitEnemy, fell: res.fell };
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function getAiLabCurriculumLevel(levelNum: number): GameMap {
  const lv = clamp(Math.round(levelNum), 1, AI_LAB_CURRICULUM_COUNT);
  const rand = seededRand(133700 + lv * 7919);

  const elements: LevelElement[] = [];
  let idCounter = 1;
  const push = (
    type: LevelElement['type'],
    x: number,
    y: number,
    width: number,
    height: number
  ) => {
    elements.push({
      id: `lab_${lv}_${idCounter++}`,
      type,
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    });
  };

  // Pick progressive theme & difficulty using normal Cubio blocks
  const difficulty: GameMap['difficulty'] =
    lv <= 25 ? 'Easy' : lv <= 55 ? 'Normal' : lv <= 85 ? 'Hard' : 'Insane';
  const theme: GameMap['theme'] =
    lv <= 20
      ? 'Grassland'
      : lv <= 40
      ? 'Underground'
      : lv <= 60
      ? 'Grassland'
      : lv <= 80
      ? 'Volcano'
      : 'Cyber';

  const baseY = 360;
  let curX = 0;
  let curY = baseY;

  // Safe starting runway + spawn
  push('grass', curX, curY, 224, 96);
  push('spawn', curX + 48, curY - 40, 32, 40);
  curX += 224;

  const segments = Math.min(12, 3 + Math.floor(lv / 9));

  for (let s = 0; s < segments; s++) {
    const roll = rand();

    // Progressive gap size
    const minGap = lv <= 10 ? 48 : lv <= 30 ? 64 : lv <= 65 ? 80 : 88;
    const maxGap = lv <= 10 ? 72 : lv <= 30 ? 104 : lv <= 65 ? 128 : 144;
    const gap = Math.round(minGap + rand() * (maxGap - minGap));

    // Optional lava under pit on mid/late levels
    if (lv >= 26 && roll > 0.55) {
      push('lava', curX, Math.max(curY + 80, baseY + 64), gap, 40);
    }

    // Elevation shift
    let dy = 0;
    if (lv >= 8) {
      const maxStep = lv <= 25 ? 48 : 80;
      dy = Math.round((rand() * 2 - 1) * maxStep);
      curY = clamp(curY + dy, 210, 400);
    }

    // Optional spring boost if climbing high
    if (dy < -52 && lv >= 18) {
      push('spring', curX - 40, curY - dy - 20, 32, 20);
    }

    curX += gap;

    // Platform material (normal blocks)
    const platW = Math.round((lv <= 15 ? 160 : 120) + rand() * (lv <= 15 ? 110 : 120));
    let blockType: LevelElement['type'] = 'grass';
    if (lv >= 46 && roll < 0.2) blockType = 'ice';
    else if (lv >= 46 && roll < 0.34) blockType = 'slime';
    else if (lv >= 30 && roll < 0.52) blockType = 'stone';
    else if (lv >= 20 && roll < 0.68) blockType = 'wood';
    else if (lv >= 12 && roll < 0.82) blockType = 'brick';
    else if (s % 2 === 1 && lv >= 10) blockType = 'platform';

    const blockH = blockType === 'platform' ? 24 : 96;
    push(blockType, curX, curY, platW, blockH);

    // Coins guiding the jump arc
    push('coin', curX - gap / 2 - 12, curY - 46, 24, 24);
    if (platW >= 120) {
      push('coin', curX + platW / 2 - 12, curY - 38, 24, 24);
    }

    // Progressive spike / hazard placement on wide segments
    if (lv >= 11 && platW >= 136 && s > 0 && rand() < 0.35 + lv / 220) {
      const spikeCount = lv >= 60 && platW >= 190 ? 2 : 1;
      const sx = curX + platW * 0.45;
      for (let k = 0; k < spikeCount; k++) {
        push('spike', sx + k * 24, curY - 24, 24, 24);
      }
    }

    // Elevated bonus platform on later levels
    if (lv >= 22 && s % 3 === 1) {
      push('platform', curX + 24, curY - 76, 88, 20);
      push('coin', curX + 56, curY - 108, 24, 24);
    }

    // Checkpoint halfway through long levels
    if (segments >= 7 && s === Math.floor(segments / 2)) {
      push('checkpoint', curX + 24, curY - 44, 28, 44);
    }

    curX += platW;
  }

  // Final landing + flag
  curX += lv <= 10 ? 52 : 72;
  push('grass', curX, curY, 192, 96);
  push('flag', curX + 112, curY - 64, 32, 64);

  return {
    id: `ailab_lvl_${String(lv).padStart(3, '0')}`,
    title: `Lab Level ${lv}`,
    description: `Training level ${lv} of ${AI_LAB_CURRICULUM_COUNT} built with normal blocks.`,
    authorName: 'Cubio AI Lab',
    authorId: 'cubio-ai-lab',
    theme,
    difficulty,
    gameMode: 'classic',
    verified: true,
    isAiGenerated: false,
    playCount: 0,
    clearCount: 0,
    likesCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    elements,
  };
}

let cachedCurriculum: GameMap[] | null = null;
export function getAllAiLabCurriculumLevels(): GameMap[] {
  if (!cachedCurriculum) {
    cachedCurriculum = Array.from({ length: AI_LAB_CURRICULUM_COUNT }, (_, i) =>
      getAiLabCurriculumLevel(i + 1)
    );
  }
  return cachedCurriculum;
}

