import { GameMap, LevelElement, ThemeType, ThemeZone } from '../types';
import { DEFAULT_MAPS } from './defaultMaps';
import { fetchAllExploreMaps, getCachedExploreMaps, getLocalMaps } from './mapStorage';
import {
  isChristmasEnabled,
  isHalloweenEnabled,
  isThanksgivingEnabled,
} from './addonService';
import {
  planProjectStitchWithCubioAi,
  type StitchSequencePlanResult,
} from './cubioAiEngine';
import { planStitchWithGameAi } from './gameAiService';

// Exact Cubio physics constants from GameCanvas.tsx
const PLAYER_WIDTH = 30;
const PLAYER_HEIGHT = 30;
const GRAVITY = 0.52;
const JUMP_VY = -11.2;
const SPRING_VY = -16.5;
const RUN_MAX_VX = 5.6;

// Conservative comfort limits for newly synthesized seam/rescue bridges
const COMFORT_SINGLE_GAP_X = 84;
const COMFORT_STEP_GAP_X = 80;
const COMFORT_STEP_RISE = 62;
const COMFORT_SAFE_DROP_Y = 135;
const SAFE_WORLD_MIN_Y = -1400;
const SAFE_WORLD_MAX_Y = 1280; // safely inside GameCanvas kill bounds (-2200 .. 1800)

// Full solid blocks & top-standable platforms matching GameCanvas.tsx physics
const SOLID_SURFACE_TYPES = new Set<string>([
  'ground',
  'grass',
  'platform',
  'stone',
  'brick',
  'wood',
  'metal',
  'girder',
  'scaffold',
  'glassblock',
  'ice',
  'slime',
  'haybale',
  'cloudpad',
  'conveyor',
]);

const FULL_BLOCKER_WALL_TYPES = new Set<string>([
  'ground',
  'grass',
  'ice',
  'slime',
  'haybale',
  'bouncewall',
  'windfan',
  'conveyor',
  'glassblock',
  'metal',
  'brick',
  'wood',
  'stone',
  'girder',
]);

const ALL_STANDABLE_TYPES = new Set<string>([
  ...SOLID_SURFACE_TYPES,
  'movingplatform',
  'fallingplatform',
  'crumble',
  'gravitypipe',
  'trapdoor',
]);

const FRAGILE_SURFACE_TYPES = new Set<string>([
  'movingplatform',
  'fallingplatform',
  'crumble',
  'gravitypipe',
  'trapdoor',
]);

const HAZARD_TYPES = new Set<string>([
  'spike',
  'lava',
  'sawblade',
  'laserbeam',
  'blackhole',
  'chaser',
  'hopper',
  'flyer',
  'turret',
  'spikeball',
  'shieldguard',
  'spider',
  'boss',
  'dragonegg',
  'dragon',
]);

const MOBILITY_BOOSTER_TYPES = new Set<string>([
  'dashring',
  'boostpad',
  'windfan',
  'bouncewall',
  'bumperorb',
  'gravityflip',
]);

export interface EndlessChunkRecord {
  chunkIndex: number;
  sourceMapId: string;
  sourceTitle: string;
  sourceAuthor: string;
  theme: ThemeType;
  startX: number;
  endX: number;
  checkpointId?: string;
  checkpointX: number;
  checkpointY: number;
}

export interface EndlessChunkAppendResult {
  chunk: EndlessChunkRecord;
  addedElements: LevelElement[];
  addedThemeZones: ThemeZone[];
  nextExitX: number;
  nextExitY: number;
  nextContentMaxX: number;
  hadGravityFlip: boolean;
}

export interface EndlessRunSession {
  runId: string;
  pool: GameMap[];
  queueIds: string[];
  chunkIndex: number;
  currentExitX: number;
  currentExitY: number;
  currentContentMaxX: number;
  prevHadGravityFlip: boolean;
  chunks: EndlessChunkRecord[];
  initialMap: GameMap;
}

export interface EndlessRunSummary {
  runId: string;
  mapsCleared: number;
  mapsSeen: string[];
  coinsCollected: number;
  deaths: number;
  elapsedMs: number;
  distancePx: number;
}

interface WaterExitDock {
  waterId: string;
  leftX: number;
  rightX: number;
  y: number;
}

interface AnalyzedMap {
  elements: LevelElement[];
  themeZones: ThemeZone[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  entryX: number;
  entryLandingX: number;
  entryFloorY: number;
  exitX: number;
  exitTakeoffX: number;
  exitFloorY: number;
  hasGravityFlip: boolean;
  hasRealEntrySupport: boolean;
  hasRealExitSupport: boolean;
  isSensical: boolean;
  waterExitDocks: WaterExitDock[];
  isPlayable: boolean;
}

interface ReachNode {
  id: string;
  x1: number;
  x2: number;
  y1: number; // highest top Y (for vertical moving platforms)
  y2: number; // lowest top Y
  baseY: number;
  hasSpring: boolean;
  hasMobilityBoost: boolean;
  isWaterDock: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function computeJumpReachX(dy: number, launchVy: number, speedScale: number): number {
  const disc = launchVy * launchVy + 2 * GRAVITY * dy;
  if (disc < 0) return 0;
  const tAir = (-launchVy + Math.sqrt(disc)) / GRAVITY;
  return Math.max(0, tAir * RUN_MAX_VX * speedScale);
}

function canCubioComfortablyReach(gapX: number, dy: number): boolean {
  if (gapX < -24) return true;
  if (dy < -COMFORT_STEP_RISE) return false;
  if (dy > COMFORT_SAFE_DROP_Y) return false;
  if (gapX > COMFORT_SINGLE_GAP_X) return false;
  return gapX <= computeJumpReachX(dy, JUMP_VY, 0.65);
}

function mapNeedsDisabledAddon(map: GameMap): boolean {
  const requiresHalloween =
    map.theme === 'Halloween' ||
    Boolean(map.themeZones?.some((z) => z && z.theme === 'Halloween')) ||
    Boolean(map.elements?.some((e) => e && (e.type === 'pumpkin' || e.type === 'jackolantern')));

  const requiresChristmas =
    map.theme === 'Christmas' ||
    Boolean(map.themeZones?.some((z) => z && z.theme === 'Christmas')) ||
    Boolean(
      map.elements?.some(
        (e) =>
          e &&
          (e.type === 'snowman' ||
            e.type === 'present' ||
            e.type === 'christmastree' ||
            e.type === 'candycane')
      )
    );

  const requiresThanksgiving =
    map.theme === 'Thanksgiving' ||
    Boolean(map.themeZones?.some((z) => z && z.theme === 'Thanksgiving')) ||
    Boolean(
      map.elements?.some(
        (e) =>
          e &&
          (e.type === 'turkey' ||
            e.type === 'cornucopia' ||
            e.type === 'pumpkinpie' ||
            e.type === 'haybale')
      )
    );

  return (
    (requiresHalloween && !isHalloweenEnabled()) ||
    (requiresChristmas && !isChristmasEnabled()) ||
    (requiresThanksgiving && !isThanksgivingEnabled())
  );
}

export function isValidEndlessSourceMap(map: GameMap | null | undefined): map is GameMap {
  if (!map || typeof map.id !== 'string' || !Array.isArray(map.elements) || map.elements.length === 0) {
    return false;
  }
  if (map.id.startsWith('endless_')) return false;
  if (mapNeedsDisabledAddon(map)) return false;
  let solidCount = 0;
  for (const el of map.elements) {
    if (
      el &&
      typeof el.type === 'string' &&
      ALL_STANDABLE_TYPES.has(el.type) &&
      Number.isFinite(Number(el.x)) &&
      Number.isFinite(Number(el.y)) &&
      Number(el.width) > 10 &&
      Number(el.height) > 6
    ) {
      solidCount++;
    }
  }
  return solidCount >= 2;
}

const analyzedMapCache = new WeakMap<GameMap, AnalyzedMap | null>();
const MAX_STITCH_SYNC_ELEMENTS = 450;
const MAX_STITCH_SYNC_ANALYSES = 40;

function getAnalyzedCached(map: GameMap): AnalyzedMap {
  const cached = analyzedMapCache.get(map);
  if (cached) return cached;
  if (cached === null) {
    throw new Error(`Map ${map.id} previously failed stitch analysis`);
  }
  try {
    const computed = analyzeAndNormalizeMap(map);
    analyzedMapCache.set(map, computed);
    return computed;
  } catch (err) {
    analyzedMapCache.set(map, null);
    throw err;
  }
}

export function isSensicalEndlessSourceMap(map: GameMap | null | undefined): map is GameMap {
  if (!isValidEndlessSourceMap(map)) return false;
  if (map.elements.length > MAX_STITCH_SYNC_ELEMENTS) return false;
  try {
    const analyzed = getAnalyzedCached(map);
    return analyzed.isPlayable && analyzed.isSensical;
  } catch {
    return false;
  }
}

export function getOfflineCapableEndlessPool(
  preferredMaps?: GameMap[],
  maxCount: number = MAX_STITCH_SYNC_ANALYSES
): GameMap[] {
  const byId = new Map<string, GameMap>();
  let analyzedCount = 0;

  const addAll = (list: GameMap[] | undefined | null) => {
    if (!Array.isArray(list)) return;
    for (const m of list) {
      if (byId.size >= maxCount || analyzedCount >= maxCount * 2) return;
      if (!m || typeof m.id !== 'string' || byId.has(m.id)) continue;
      if (!isValidEndlessSourceMap(m)) continue;
      if (m.elements.length > MAX_STITCH_SYNC_ELEMENTS) continue;
      const alreadyCached = analyzedMapCache.get(m);
      if (alreadyCached === null) continue;
      if (!alreadyCached) {
        analyzedCount++;
      }
      if (isSensicalEndlessSourceMap(m)) {
        byId.set(m.id, m);
      }
    }
  };

  // Always seed verified built-in maps first for instant, reliable launch
  addAll(DEFAULT_MAPS);
  addAll(preferredMaps);
  addAll(getCachedExploreMaps());
  addAll(getLocalMaps());

  const result = Array.from(byId.values());
  if (result.length > 0) return result;
  const defaultSensical = DEFAULT_MAPS.filter(isSensicalEndlessSourceMap);
  if (defaultSensical.length > 0) return defaultSensical;
  const validDefaults = DEFAULT_MAPS.filter(isValidEndlessSourceMap);
  return validDefaults.length > 0 ? validDefaults : DEFAULT_MAPS.slice(0, 1);
}

export async function loadEndlessMapPool(
  preferredMaps?: GameMap[],
  timeoutMs = 2600
): Promise<GameMap[]> {
  const offlinePool = getOfflineCapableEndlessPool(preferredMaps);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return offlinePool;
  }

  try {
    const cloudOrMerged = await Promise.race<GameMap[]>([
      fetchAllExploreMaps(false),
      new Promise<GameMap[]>((resolve) => {
        setTimeout(() => resolve(offlinePool), timeoutMs);
      }),
    ]);
    return getOfflineCapableEndlessPool(
      preferredMaps && preferredMaps.length > 0
        ? [...preferredMaps, ...cloudOrMerged]
        : cloudOrMerged
    );
  } catch {
    return offlinePool;
  }
}

function buildShuffledQueue(pool: GameMap[], lastId?: string): string[] {
  const ids = pool.map((m) => m.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = ids[i];
    ids[i] = ids[j];
    ids[j] = tmp;
  }
  if (lastId && ids.length > 1 && ids[0] === lastId) {
    const swapIdx = 1 + Math.floor(Math.random() * (ids.length - 1));
    const tmp = ids[0];
    ids[0] = ids[swapIdx];
    ids[swapIdx] = tmp;
  }
  return ids;
}

function isSolidStandable(el: LevelElement): boolean {
  return ALL_STANDABLE_TYPES.has(el.type) && Number(el.width) >= 12 && Number(el.height) >= 6;
}

function isPermanentSolid(el: LevelElement): boolean {
  return SOLID_SURFACE_TYPES.has(el.type) && Number(el.width) >= 12 && Number(el.height) >= 6;
}

function hasSupportBeneath(
  surfaces: LevelElement[],
  targetX: number,
  targetW: number,
  targetBottomY: number
): boolean {
  const left = targetX - 6;
  const right = targetX + targetW + 6;
  return surfaces.some((s) => {
    const overlapX = Math.min(right, s.x + s.width) - Math.max(left, s.x);
    if (overlapX <= 4) return false;
    return s.y >= targetBottomY - 8 && s.y <= targetBottomY + 24;
  });
}

function findSupportingSurface(
  solids: LevelElement[],
  targetX: number,
  targetBottomY: number
): LevelElement | null {
  let best: LevelElement | null = null;
  let bestScore = Infinity;

  for (const s of solids) {
    const left = s.x;
    const right = s.x + s.width;
    const top = s.y;
    const dx = targetX < left ? left - targetX : targetX > right ? targetX - right : 0;
    const dy = top - targetBottomY;
    if (dx > 200) continue;
    const verticalPenalty = dy >= -18 && dy <= 160 ? Math.abs(dy) : Math.abs(dy) * 3.5 + 160;
    const fragilePenalty = FRAGILE_SURFACE_TYPES.has(s.type) ? 35 : 0;
    const score = dx * 2.4 + verticalPenalty + fragilePenalty;
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}

function mirrorHorizontalDir(dir: 'left' | 'right' | undefined): 'left' | 'right' | undefined {
  if (dir === 'left') return 'right';
  if (dir === 'right') return 'left';
  return dir;
}

function mirrorDirection<T extends 'left' | 'right' | 'up' | 'down' | 'burst'>(
  dir: T | undefined
): T | undefined {
  if (dir === 'left') return 'right' as T;
  if (dir === 'right') return 'left' as T;
  return dir;
}

function computeBoundingBox(elements: LevelElement[]): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const el of elements) {
    const w = Math.max(0, Number(el.width || 0));
    const h = Math.max(0, Number(el.height || 0));
    if (el.x < minX) minX = el.x;
    if (el.x + w > maxX) maxX = el.x + w;
    if (el.y < minY) minY = el.y;
    if (el.y + h > maxY) maxY = el.y + h;
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 600, minY: 0, maxY: 500 };
  }
  return { minX, maxX, minY, maxY };
}

function findExitIslandLedge(
  solids: LevelElement[],
  anchor: LevelElement | null,
  fallbackX: number,
  fallbackY: number
): { takeoffX: number; takeoffY: number; surface: LevelElement | null } {
  if (!anchor) {
    return { takeoffX: fallbackX, takeoffY: fallbackY, surface: null };
  }

  let current = anchor;
  const visited = new Set<string>([current.id]);

  for (let step = 0; step < 4; step++) {
    const curRight = current.x + current.width;
    const curTop = current.y;
    let nextCandidate: LevelElement | null = null;
    let bestRight = curRight;

    for (const s of solids) {
      if (visited.has(s.id)) continue;
      if (FRAGILE_SURFACE_TYPES.has(s.type)) continue;
      const sLeft = s.x;
      const sRight = s.x + s.width;
      const gapX = sLeft - curRight;
      const dy = s.y - curTop;
      if (sRight > bestRight && gapX >= -40 && gapX <= 90 && dy >= -65 && dy <= 95) {
        bestRight = sRight;
        nextCandidate = s;
      }
    }

    if (!nextCandidate) break;
    visited.add(nextCandidate.id);
    current = nextCandidate;
  }

  return {
    takeoffX: Math.round(current.x + current.width),
    takeoffY: Math.round(current.y),
    surface: current,
  };
}

/**
 * Pure physics-based bridge synthesizer.
 * Measures edge-to-edge distance & elevation change, checks for existing overhead blockers,
 * builds guaranteed reachable stepping platforms (and well-supported springs for steep climbs),
 * and adds guiding coins so players always see the route forward.
 */
function buildReachableBridge(
  prefix: string,
  fromEdgeX: number,
  fromY: number,
  toEdgeX: number,
  toY: number,
  includeCoins: boolean,
  blockingWalls: LevelElement[] = []
): LevelElement[] {
  const result: LevelElement[] = [];
  const gapX = Math.max(0, toEdgeX - fromEdgeX);
  const dy = toY - fromY; // negative = climb upward

  if (canCubioComfortablyReach(gapX, dy)) {
    if (includeCoins && gapX > 22) {
      const midX = (fromEdgeX + toEdgeX) * 0.5;
      const peakY = Math.min(fromY, toY) - 46;
      result.push({
        id: `${prefix}_coin_mid`,
        type: 'coin',
        x: Math.round(midX - 11),
        y: Math.round(peakY),
        width: 22,
        height: 22,
      });
    }
    return result;
  }

  // Steep upward climb (> 125px) -> anchored spring takeoff + catch shelves
  if (dy < -125) {
    const springBaseW = 94;
    const springTakeoffGap = clamp(Math.round(gapX * 0.16), 18, 56);
    const springBaseX = Math.round(fromEdgeX + springTakeoffGap);
    const springBaseY = Math.round(fromY + Math.min(18, Math.max(0, gapX > 120 ? 10 : 0)));

    result.push({
      id: `${prefix}_spring_base`,
      type: 'platform',
      x: springBaseX,
      y: springBaseY,
      width: springBaseW,
      height: 22,
    });
    result.push({
      id: `${prefix}_spring_pad`,
      type: 'spring',
      x: springBaseX + Math.round(springBaseW * 0.5 - 18),
      y: springBaseY - 18,
      width: 36,
      height: 18,
    });

    const climbNeeded = Math.max(1, springBaseY - toY);
    const maxSafeSpringRise = Math.min(
      185,
      Math.round(((SPRING_VY * SPRING_VY) / (2 * GRAVITY)) * 0.7)
    );
    const segments = Math.max(1, Math.ceil(climbNeeded / maxSafeSpringRise));
    const startLaunchX = springBaseX + springBaseW;

    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const padW = 114;
      const cx = Math.round(lerp(startLaunchX + 20, toEdgeX - 42, t));
      const cy = Math.round(lerp(springBaseY, toY, t));
      result.push({
        id: `${prefix}_climb_${i}`,
        type: 'platform',
        x: Math.round(cx - padW * 0.5),
        y: cy,
        width: padW,
        height: 22,
      });
      if (i < segments - 1) {
        result.push({
          id: `${prefix}_climb_sp_${i}`,
          type: 'spring',
          x: Math.round(cx - 18),
          y: cy - 18,
          width: 36,
          height: 18,
        });
      }
    }

    if (includeCoins) {
      result.push({
        id: `${prefix}_spring_coin`,
        type: 'coin',
        x: springBaseX + Math.round(springBaseW * 0.5 - 11),
        y: springBaseY - 92,
        width: 22,
        height: 22,
      });
    }
    return result;
  }

  // Standard / descending / gentle-climbing stepping bridge
  const padWidth = 112;
  const horizontalPadsNeeded = Math.max(
    1,
    Math.ceil(Math.max(0, gapX - COMFORT_STEP_GAP_X) / (padWidth + COMFORT_STEP_GAP_X))
  );
  const verticalClimbPads =
    dy < 0 ? Math.max(1, Math.ceil(Math.abs(dy) / COMFORT_STEP_RISE) - 1) : 0;
  const verticalDropPads =
    dy > COMFORT_SAFE_DROP_Y ? Math.max(1, Math.ceil(dy / COMFORT_SAFE_DROP_Y) - 1) : 0;
  const padCount = Math.max(1, horizontalPadsNeeded, verticalClimbPads, verticalDropPads);

  for (let i = 1; i <= padCount; i++) {
    const t = i / (padCount + 1);
    const centerX = lerp(fromEdgeX, toEdgeX, t);
    const easeT = 0.5 - 0.5 * Math.cos(Math.PI * t);
    let padY = Math.round(lerp(fromY, toY, easeT));
    const padX = Math.round(centerX - padWidth * 0.5);

    // Ensure at least 46px vertical headroom below any solid overhang so player never gets wedged
    for (const wall of blockingWalls) {
      if (
        padX < wall.x + wall.width &&
        padX + padWidth > wall.x &&
        wall.y + wall.height <= padY &&
        wall.y + wall.height > padY - 48
      ) {
        padY = Math.round(wall.y + wall.height + 48);
      }
    }

    result.push({
      id: `${prefix}_step_${i}`,
      type: 'platform',
      x: padX,
      y: padY,
      width: padWidth,
      height: 22,
    });

    if (includeCoins) {
      result.push({
        id: `${prefix}_bcoin_${i}`,
        type: 'coin',
        x: Math.round(centerX - 11),
        y: padY - 40,
        width: 22,
        height: 22,
      });
    }
  }

  return result;
}

function buildReachNodes(elements: LevelElement[]): ReachNode[] {
  const standables = elements.filter(isSolidStandable);
  const springs = elements.filter((e) => e.type === 'spring');
  const boosters = elements.filter((e) => MOBILITY_BOOSTER_TYPES.has(e.type));

  return standables.map((s) => {
    const isMoving = s.type === 'movingplatform' || (s.type === 'platform' && Boolean(s.moving));
    const range = isMoving ? Math.max(16, Number(s.moveRange ?? 120)) : 0;
    const isVert = isMoving && s.moveAxis === 'vertical';
    const x1 = isMoving && !isVert ? s.x - range : s.x;
    const x2 = (isMoving && !isVert ? s.x + s.width + range : s.x + s.width);
    const y1 = isVert ? s.y - range : s.y;
    const y2 = isVert ? s.y + range : s.y;

    const hasSpring = springs.some(
      (sp) =>
        sp.x + sp.width > x1 - 12 &&
        sp.x < x2 + 12 &&
        sp.y + sp.height >= y1 - 16 &&
        sp.y <= y2 + 24
    );

    const hasMobilityBoost = boosters.some(
      (b) =>
        b.x + b.width > x1 - 110 &&
        b.x < x2 + 110 &&
        b.y + b.height > y1 - 140 &&
        b.y < y2 + 110
    );

    return {
      id: s.id,
      x1,
      x2,
      y1,
      y2,
      baseY: s.y,
      hasSpring,
      hasMobilityBoost,
      isWaterDock: String(s.id || '').startsWith('endless_wdock_'),
    };
  });
}

function findPortalLinks(elements: LevelElement[], nodes: ReachNode[]): Map<string, string[]> {
  const portals = elements.filter((e) => e.type === 'portal');
  const byCh = new Map<string, LevelElement[]>();
  for (const p of portals) {
    const ch = p.portalChannel || 'A';
    const arr = byCh.get(ch) || [];
    arr.push(p);
    byCh.set(ch, arr);
  }

  const adj = new Map<string, string[]>();
  if (portals.length < 2) return adj;

  const nodeForPortal = new Map<string, string>();
  for (const p of portals) {
    const px = p.x + p.width * 0.5;
    const pb = p.y + p.height;
    let bestId: string | null = null;
    let bestScore = Infinity;
    for (const n of nodes) {
      const dx = px < n.x1 ? n.x1 - px : px > n.x2 ? px - n.x2 : 0;
      const dy = Math.abs(n.baseY - pb);
      if (dx <= 130 && dy <= 160) {
        const sc = dx + dy;
        if (sc < bestScore) {
          bestScore = sc;
          bestId = n.id;
        }
      }
    }
    if (bestId) nodeForPortal.set(p.id, bestId);
  }

  for (const group of byCh.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length; i++) {
      const fromN = nodeForPortal.get(group[i].id);
      const toN = nodeForPortal.get(group[(i + 1) % group.length].id);
      if (fromN && toN && fromN !== toN) {
        const list = adj.get(fromN) || [];
        list.push(toN);
        adj.set(fromN, list);
      }
    }
  }
  return adj;
}

function isBlockedByWallBetween(
  a: ReachNode,
  b: ReachNode,
  walls: LevelElement[]
): boolean {
  const gapLeft = a.x2 < b.x1 ? a.x2 : b.x2;
  const gapRight = a.x2 < b.x1 ? b.x1 : a.x1;

  // Overhead ceiling check when climbing significantly upward from a -> b
  if (b.y1 < a.y2 - 36) {
    const coverLeft = a.x1 + 16;
    const coverRight = a.x2 - 16;
    const toRight = b.x1 >= a.x2 - 40;
    for (const w of walls) {
      if (w.id === a.id || w.id === b.id) continue;
      if (w.width < 24 || w.height < 16) continue;
      const wRight = w.x + w.width;
      const wBottom = w.y + w.height;
      // Must lie vertically above surface a and low enough to block reaching surface b
      if (wBottom <= a.y2 - 24 && w.y >= b.y1 - 36 && w.y <= a.y2 - 40) {
        // Blocks if ceiling spans almost all of surface a, OR roofs the takeoff corridor to b
        const roofsWholeA = w.x <= coverLeft && wRight >= coverRight;
        const roofsTakeoffRight = toRight && w.x <= a.x2 - 16 && wRight >= Math.min(b.x1 + 16, a.x2 + 24);
        const roofsTakeoffLeft = !toRight && wRight >= a.x1 + 16 && w.x <= Math.max(b.x2 - 16, a.x1 - 24);
        if (roofsWholeA || roofsTakeoffRight || roofsTakeoffLeft) {
          return true;
        }
      }
    }
  }

  if (a.x2 >= b.x1 && a.x1 <= b.x2) return false;
  if (gapRight - gapLeft < 8) return false;

  const ceilingClearY = Math.min(a.y1, b.y1) - PLAYER_HEIGHT - 8;
  const floorBandY = Math.max(a.y2, b.y2) - 10;

  for (const w of walls) {
    if (w.id === a.id || w.id === b.id) continue;
    if (w.width < 12 || w.height < 24) continue;
    if (w.x + w.width <= gapLeft + 4 || w.x >= gapRight - 4) continue;
    // Only blocks if tall enough to cut off jump arc across both surfaces
    if (w.y <= ceilingClearY && w.y + w.height >= floorBandY) {
      return true;
    }
  }
  return false;
}

function canTraverseNodes(a: ReachNode, b: ReachNode, walls: LevelElement[]): boolean {
  if (a.id === b.id) return true;
  const gapX = b.x1 > a.x2 ? b.x1 - a.x2 : a.x1 > b.x2 ? a.x1 - b.x2 : 0;
  // Minimum elevation delta (b above a is negative)
  const dy = b.y1 - a.y2;
  const maxUp = a.hasMobilityBoost ? 280 : a.hasSpring ? 245 : 114;
  if (dy < -maxUp) return false;

  const launchVy = a.hasMobilityBoost ? SPRING_VY * 1.15 : a.hasSpring ? SPRING_VY : JUMP_VY;
  const speedScale = a.hasMobilityBoost ? 1.55 : 0.9;
  const maxReachX = computeJumpReachX(Math.max(-maxUp, dy), launchVy, speedScale) + 28;
  if (gapX > maxReachX) return false;

  if (isBlockedByWallBetween(a, b, walls)) return false;
  return true;
}

function computeReachableSet(
  startIds: string[],
  nodes: ReachNode[],
  walls: LevelElement[],
  portalAdj: Map<string, string[]>
): Set<string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<string>();
  const queue: string[] = [];

  for (const id of startIds) {
    if (byId.has(id) && !visited.has(id)) {
      visited.add(id);
      queue.push(id);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const curId = queue[head++];
    const cur = byId.get(curId);
    if (!cur) continue;

    const pLinks = portalAdj.get(curId);
    if (pLinks) {
      for (const nxtId of pLinks) {
        if (!visited.has(nxtId)) {
          visited.add(nxtId);
          queue.push(nxtId);
        }
      }
    }

    for (const cand of nodes) {
      if (visited.has(cand.id)) continue;
      if (canTraverseNodes(cur, cand, walls)) {
        visited.add(cand.id);
        queue.push(cand.id);
      }
    }
  }

  return visited;
}

function canReachAnyTargetFromNode(
  startId: string,
  targetIds: Set<string>,
  nodes: ReachNode[],
  walls: LevelElement[],
  portalAdj: Map<string, string[]>
): boolean {
  if (targetIds.has(startId)) return true;
  const reached = computeReachableSet([startId], nodes, walls, portalAdj);
  for (const t of targetIds) {
    if (reached.has(t)) return true;
  }
  return false;
}

function analyzeAndNormalizeMap(sourceMap: GameMap): AnalyzedMap {
  const rawElements: any[] = Array.isArray(sourceMap.elements)
    ? JSON.parse(JSON.stringify(sourceMap.elements))
    : [];
  const usedElementIds = new Set<string>();
  const cloned: LevelElement[] = [];
  for (let idx = 0; idx < rawElements.length; idx++) {
    const rawEl = rawElements[idx];
    if (!rawEl || typeof rawEl !== 'object' || typeof rawEl.type !== 'string') continue;
    const x = Number(rawEl.x);
    const y = Number(rawEl.y);
    const width = Number(rawEl.width);
    const height = Number(rawEl.height);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(width) || !Number.isFinite(height)) {
      continue;
    }
    let eid = typeof rawEl.id === 'string' && rawEl.id.trim() ? rawEl.id.trim() : `src_el_${idx}`;
    while (usedElementIds.has(eid)) {
      eid = `${eid}_${idx}`;
    }
    usedElementIds.add(eid);
    cloned.push({
      ...rawEl,
      id: eid,
      x,
      y,
      width: Math.max(1, width),
      height: Math.max(1, height),
    });
  }

  const rawZones: any[] = Array.isArray(sourceMap.themeZones)
    ? JSON.parse(JSON.stringify(sourceMap.themeZones))
    : [];
  const zones: ThemeZone[] = rawZones
    .filter((z) => z && typeof z === 'object' && typeof z.theme === 'string' && Number.isFinite(Number(z.x)))
    .map((z, idx) => ({
      ...z,
      id: typeof z.id === 'string' && z.id.trim() ? z.id.trim() : `src_zone_${idx}`,
      x: Number(z.x),
    }));

  let bbox = computeBoundingBox(cloned);
  const spawnEl = cloned.find((e) => e.type === 'spawn');
  const goalEl =
    cloned.find((e) => e.type === 'flag') || cloned.find((e) => e.type === 'coinvault');

  const rawStartX = spawnEl ? spawnEl.x + spawnEl.width * 0.5 : bbox.minX + 60;
  const rawGoalX = goalEl ? goalEl.x + goalEl.width * 0.5 : bbox.maxX - 60;

  // Mirror right-to-left maps horizontally so Endless flow always advances forward (+X)
  if (rawGoalX < rawStartX - 60) {
    const spanSum = bbox.minX + bbox.maxX;
    for (const el of cloned) {
      const w = Math.max(0, Number(el.width || 0));
      el.x = spanSum - (el.x + w);
      if (el.boostDir) el.boostDir = mirrorHorizontalDir(el.boostDir);
      if (el.windDir) el.windDir = mirrorDirection(el.windDir);
      if (el.emitterDir) el.emitterDir = mirrorDirection(el.emitterDir);
    }
    for (const z of zones) {
      z.x = spanSum - z.x;
    }
    zones.sort((a, b) => a.x - b.x);
    bbox = computeBoundingBox(cloned);
  }

  // Strip un-openable locked doors if no matching key exists anywhere in this chunk
  const presentKeys = new Set<string>(
    cloned.filter((e) => e.type === 'key').map((k) => k.keyColor || 'gold')
  );
  for (let i = cloned.length - 1; i >= 0; i--) {
    const el = cloned[i];
    if (el.type === 'lockeddoor' && !presentKeys.has(el.keyColor || 'gold')) {
      cloned.splice(i, 1);
    }
  }

  const allStandable = cloned.filter(isSolidStandable);
  const permanentSolids = cloned.filter(isPermanentSolid);
  const normSpawn = cloned.find((e) => e.type === 'spawn');
  const normGoal =
    cloned.find((e) => e.type === 'flag') || cloned.find((e) => e.type === 'coinvault');

  // Entry Anchor + true left landing edge
  let entryX = bbox.minX + 32;
  let entryFloorY = 480;
  let entrySupport: LevelElement | null = null;
  if (normSpawn) {
    const spBottom = normSpawn.y + normSpawn.height;
    entrySupport = findSupportingSurface(allStandable, normSpawn.x + normSpawn.width * 0.5, spBottom);
    if (entrySupport) {
      entryFloorY = entrySupport.y;
      entryX = clamp(
        normSpawn.x,
        entrySupport.x + 12,
        Math.max(entrySupport.x + 12, entrySupport.x + entrySupport.width - 20)
      );
    } else {
      entryFloorY = spBottom;
      entryX = normSpawn.x;
    }
  } else if (allStandable.length > 0) {
    entrySupport = [...allStandable].sort((a, b) => a.x - b.x)[0];
    entryX = entrySupport.x + 24;
    entryFloorY = entrySupport.y;
  }

  let entryLandingX = entrySupport ? Math.round(entrySupport.x) : Math.round(entryX - 50);

  const hasRealEntrySupport = Boolean(
    entrySupport &&
      !FRAGILE_SURFACE_TYPES.has(entrySupport.type) &&
      hasSupportBeneath(permanentSolids, entryX - 10, 32, entryFloorY)
  );
  const needsEntryPad = !hasRealEntrySupport;
  if (needsEntryPad) {
    const padX = Math.round(Math.min(entryLandingX, entryX - 48));
    const padW = Math.max(120, Math.round(entryX - padX + 56));
    const entryPad: LevelElement = {
      id: `endless_entry_pad_${Math.round(entryX)}`,
      type: 'platform',
      x: padX,
      y: entryFloorY,
      width: padW,
      height: 24,
    };
    cloned.push(entryPad);
    permanentSolids.push(entryPad);
    allStandable.push(entryPad);
    if (!entrySupport) entrySupport = entryPad;
    entryLandingX = Math.min(entryLandingX, padX);
  }

  // Exit Anchor + true right takeoff ledge
  let exitX = bbox.maxX - 32;
  let exitFloorY = entryFloorY;
  let exitSupport: LevelElement | null = null;
  if (normGoal) {
    const glCenter = normGoal.x + normGoal.width * 0.5;
    const glBottom = normGoal.y + normGoal.height;
    exitSupport = findSupportingSurface(allStandable, glCenter, glBottom);
    if (exitSupport) {
      exitFloorY = exitSupport.y;
      exitX = clamp(
        glCenter,
        exitSupport.x + 12,
        Math.max(exitSupport.x + 12, exitSupport.x + exitSupport.width - 12)
      );
    } else {
      exitFloorY = glBottom;
      exitX = glCenter;
    }
  } else if (allStandable.length > 0) {
    exitSupport = [...allStandable].sort((a, b) => b.x + b.width - (a.x + a.width))[0];
    exitX = exitSupport.x + exitSupport.width - 24;
    exitFloorY = exitSupport.y;
  }

  const ledge = findExitIslandLedge(allStandable, exitSupport, exitX + 40, exitFloorY);
  let exitTakeoffX = ledge.takeoffX;
  exitFloorY = ledge.takeoffY;
  let activeExitSurface = ledge.surface || exitSupport;

  const hasRealExitSupport = Boolean(
    activeExitSurface &&
      !FRAGILE_SURFACE_TYPES.has(activeExitSurface.type) &&
      hasSupportBeneath(permanentSolids, exitX - 10, 32, exitFloorY)
  );
  const needsExitPad = !hasRealExitSupport;
  if (needsExitPad) {
    const padX = Math.round(exitX - 36);
    const padW = Math.max(120, Math.round(exitTakeoffX - padX + 20));
    const exitPad: LevelElement = {
      id: `endless_exit_pad_${Math.round(exitX)}`,
      type: 'platform',
      x: padX,
      y: exitFloorY,
      width: padW,
      height: 24,
    };
    cloned.push(exitPad);
    permanentSolids.push(exitPad);
    allStandable.push(exitPad);
    if (!activeExitSurface) activeExitSurface = exitPad;
    exitTakeoffX = Math.max(exitTakeoffX, padX + padW);
  }

  // Ensure every water pool has a solid Exit Dock at water.y + 4 so players never trap inside water (since water breach height is only 24px!)
  const waterExitDocks: WaterExitDock[] = [];
  for (const el of [...cloned]) {
    if (el.type !== 'water') continue;
    const dockY = Math.round(el.y + 4);
    const waterRight = Math.round(el.x + el.width);
    const waterLeft = Math.round(el.x);

    const hasRightDock = permanentSolids.some(
      (s) =>
        s.x <= waterRight + 16 &&
        s.x + s.width >= waterRight - 72 &&
        s.y >= el.y - 18 &&
        s.y <= el.y + 26
    );

    if (!hasRightDock) {
      const dockW = Math.min(96, Math.max(64, Math.round(el.width * 0.45)));
      const dockX = Math.round(Math.max(waterLeft, waterRight - dockW - 2));
      const dockEl: LevelElement = {
        id: `endless_wdock_${el.id}`,
        type: 'platform',
        x: dockX,
        y: dockY,
        width: dockW,
        height: 22,
      };
      cloned.push(dockEl);
      permanentSolids.push(dockEl);
      allStandable.push(dockEl);
      waterExitDocks.push({
        waterId: el.id,
        leftX: dockX,
        rightX: dockX + dockW,
        y: dockY,
      });
    } else {
      waterExitDocks.push({
        waterId: el.id,
        leftX: Math.max(waterLeft, waterRight - 80),
        rightX: waterRight,
        y: dockY,
      });
    }
  }

  // Compute main play band for abyss outlier cleanup
  const sortedY = allStandable.map((s) => s.y).sort((a, b) => a - b);
  const medianY = sortedY.length > 0 ? sortedY[Math.floor(sortedY.length / 2)] : exitFloorY;
  const playLowY = Math.max(entryFloorY, exitFloorY, medianY);

  // Sanitize hazards near entry/exit, clear enclosing walls, ground floating springs, prune trailing post-goal objects
  const sanitized: LevelElement[] = [];
  const addedSupportPads: LevelElement[] = [];

  for (const el of cloned) {
    if (normGoal && el.x > exitTakeoffX + 140) {
      continue;
    }

    // Ground or prune ungrounded springs
    if (el.type === 'spring') {
      const springBottom = el.y + el.height;
      const supported = hasSupportBeneath(allStandable, el.x, el.width, springBottom);
      if (!supported) {
        if (springBottom > playLowY + 320) {
          continue;
        }
        const padW = Math.max(76, Math.round(el.width + 40));
        const padX = Math.round(el.x + el.width * 0.5 - padW * 0.5);
        addedSupportPads.push({
          id: `endless_sp_pad_${el.id}`,
          type: 'platform',
          x: padX,
          y: Math.round(springBottom),
          width: padW,
          height: 22,
        });
      }
    }

    // Strip hazards near spawn, entry landing edge, goal, or exit takeoff edge
    if (HAZARD_TYPES.has(el.type)) {
      const cx = el.x + el.width * 0.5;
      const cy = el.y + el.height * 0.5;
      const nearEntry =
        (Math.abs(cx - entryX) < 76 || Math.abs(cx - entryLandingX) < 76) &&
        Math.abs(cy - (entryFloorY - 16)) < 85;
      const nearExit =
        (Math.abs(cx - exitX) < 76 || Math.abs(cx - exitTakeoffX) < 84) &&
        Math.abs(cy - (exitFloorY - 16)) < 85;
      if (nearEntry || nearExit) {
        continue;
      }
    }

    // Carve doorway out of solid walls blocking entry approach or exit departure
    if (isSolidStandable(el) && el.type !== 'platform' && el.type !== 'cloudpad') {
      const elRight = el.x + el.width;
      const elBottom = el.y + el.height;
      const blocksExitCorridor =
        el.x >= exitTakeoffX - 24 &&
        el.x <= exitTakeoffX + 180 &&
        el.y < exitFloorY - 26 &&
        elBottom > exitFloorY - 100;
      const blocksEntryCorridor =
        elRight >= entryLandingX - 160 &&
        elRight <= entryX + 8 &&
        el.y < entryFloorY - 26 &&
        elBottom > entryFloorY - 100;

      if (blocksExitCorridor || blocksEntryCorridor) {
        const corridorY = blocksExitCorridor ? exitFloorY : entryFloorY;
        if (elBottom >= corridorY) {
          const remainingH = elBottom - corridorY;
          if (remainingH >= 16) {
            el.y = corridorY;
            el.height = remainingH;
          } else {
            continue;
          }
        } else {
          continue;
        }
      }
    }

    sanitized.push(el);
  }

  for (const pad of addedSupportPads) {
    sanitized.push(pad);
  }

  // Physics BFS Reachability Check & Auto-Repair (zero AI, <2ms pure graph search)
  let isPlayable = true;
  const entryNodeId = entrySupport?.id;
  const exitNodeId = activeExitSurface?.id;

  if (entryNodeId && exitNodeId && entryNodeId !== exitNodeId) {
    for (let repairAttempt = 0; repairAttempt < 3; repairAttempt++) {
      const walls = sanitized.filter((e) => FULL_BLOCKER_WALL_TYPES.has(e.type));
      const nodes = buildReachNodes(sanitized);
      const portalAdj = findPortalLinks(sanitized, nodes);
      const reachedIds = computeReachableSet([entryNodeId], nodes, walls, portalAdj);

      if (reachedIds.has(exitNodeId)) {
        break;
      }

      // Find closest reachable node -> unreachable node pair advancing toward exit
      const reachedNodes = nodes.filter((n) => reachedIds.has(n.id));
      const unreachedNodes = nodes.filter((n) => !reachedIds.has(n.id));
      if (reachedNodes.length === 0 || unreachedNodes.length === 0) {
        isPlayable = false;
        break;
      }

      let bestFrom: ReachNode | null = null;
      let bestTo: ReachNode | null = null;
      let bestDist = Infinity;

      for (const a of reachedNodes) {
        for (const b of unreachedNodes) {
          if (b.x1 < a.x1 - 120) continue; // prefer repairing forward progress
          const dx = Math.max(0, b.x1 - a.x2, a.x1 - b.x2);
          const dy = Math.abs(b.baseY - a.baseY);
          const dist = dx + dy * 1.15;
          if (dist < bestDist && !isBlockedByWallBetween(a, b, walls)) {
            bestDist = dist;
            bestFrom = a;
            bestTo = b;
          }
        }
      }

      if (!bestFrom || !bestTo || bestDist > 1200) {
        isPlayable = false;
        break;
      }

      const fromEdge = bestFrom.x2 <= bestTo.x1 ? bestFrom.x2 : bestFrom.x1;
      const toEdge = bestFrom.x2 <= bestTo.x1 ? bestTo.x1 : bestTo.x2;
      const bridgeEls = buildReachableBridge(
        `endless_fix_${repairAttempt}`,
        Math.round(Math.min(fromEdge, toEdge)),
        Math.round(fromEdge <= toEdge ? bestFrom.baseY : bestTo.baseY),
        Math.round(Math.max(fromEdge, toEdge)),
        Math.round(fromEdge <= toEdge ? bestTo.baseY : bestFrom.baseY),
        false,
        walls
      );
      if (bridgeEls.length === 0) {
        isPlayable = false;
        break;
      }
      sanitized.push(...bridgeEls);
    }

    // Final playability check & anti-soft-lock water/pit escape repair
    if (isPlayable) {
      const walls = sanitized.filter((e) => FULL_BLOCKER_WALL_TYPES.has(e.type));
      const nodes = buildReachNodes(sanitized);
      const portalAdj = findPortalLinks(sanitized, nodes);
      const reachedIds = computeReachableSet([entryNodeId], nodes, walls, portalAdj);
      if (!reachedIds.has(exitNodeId)) {
        isPlayable = false;
      } else {
        // Check if any reachable water dock or deep pit is a dead-end trap that cannot reach exitNodeId
        const exitSet = new Set([exitNodeId]);
        const escapeCandidates = nodes.filter(
          (n) =>
            reachedIds.has(n.id) &&
            n.id !== exitNodeId &&
            (n.isWaterDock || (n.baseY > Math.max(entryFloorY, exitFloorY) + 55 && n.x2 < exitTakeoffX - 60))
        );
        const canEscapeNodes = nodes.filter(
          (n) => n.id === exitNodeId || canReachAnyTargetFromNode(n.id, exitSet, nodes, walls, portalAdj)
        );
        for (const trap of escapeCandidates) {
          if (canReachAnyTargetFromNode(trap.id, exitSet, nodes, walls, portalAdj)) continue;
          let nearestSafe: ReachNode | null = null;
          let bestScore = Infinity;
          for (const safe of canEscapeNodes) {
            if (safe.id === trap.id) continue;
            if (safe.x2 < trap.x1 - 140) continue;
            const dx = Math.max(0, safe.x1 - trap.x2, trap.x1 - safe.x2);
            const dy = trap.baseY - safe.baseY; // positive when safe is higher
            if (dy < -40) continue;
            const sc = dx + Math.abs(dy) * 1.1;
            if (sc < bestScore && !isBlockedByWallBetween(trap, safe, walls)) {
              bestScore = sc;
              nearestSafe = safe;
            }
          }
          if (nearestSafe) {
            const climb = trap.baseY - nearestSafe.baseY;
            if (climb > 68 && climb <= 235 && Math.abs(nearestSafe.x1 - trap.x2) <= 130) {
              // Add an anchored escape spring right on top/edge of the water dock or pit floor
              const spX = Math.round(clamp(trap.x2 - 26, trap.x1 + 4, trap.x2 - 36));
              const spBaseY = Math.round(trap.baseY);
              sanitized.push({
                id: `endless_escape_pad_${trap.id}`,
                type: 'platform',
                x: spX - 18,
                y: spBaseY,
                width: 72,
                height: 22,
              });
              sanitized.push({
                id: `endless_escape_sp_${trap.id}`,
                type: 'spring',
                x: spX,
                y: spBaseY - 18,
                width: 36,
                height: 18,
              });
            } else {
              const fromX = Math.round(trap.x2);
              const toX = Math.round(Math.max(trap.x2 + 40, nearestSafe.x1));
              const escapeEls = buildReachableBridge(
                `endless_escape_${trap.id}`,
                fromX,
                Math.round(trap.baseY),
                toX,
                Math.round(nearestSafe.baseY),
                false,
                walls
              );
              sanitized.push(...escapeEls);
            }
          }
        }
      }
    }
  }

  // Trim any disconnected clutter strictly left of entryLandingX so merged chunks butt cleanly
  for (let i = sanitized.length - 1; i >= 0; i--) {
    const el = sanitized[i];
    if (String(el.id || '').startsWith('endless_')) continue;
    if (el.x + el.width < entryLandingX - 20) {
      sanitized.splice(i, 1);
    }
  }

  bbox = computeBoundingBox(sanitized);
  const hasGravityFlip = sanitized.some((e) => e.type === 'gravityflip');

  // Evaluate whether this map makes structural sense for Project Stitch:
  // eliminate maps with missing start/goal support, huge vertical drops right at spawn,
  // wild vertical shaft scatter, or dead-end underground/split sections.
  let isSensical = isPlayable && hasRealEntrySupport && hasRealExitSupport;
  if (isSensical) {
    const horizontalSpan = exitTakeoffX - entryLandingX;
    const verticalSpan = bbox.maxY - bbox.minY;
    const startToGoalDy = Math.abs(exitFloorY - entryFloorY);
    const sanitizedStandables = sanitized.filter(isSolidStandable);

    if (horizontalSpan < 220 || bbox.maxX - bbox.minX < 250 || sanitizedStandables.length < 2) {
      isSensical = false;
    } else if (verticalSpan > 640 || startToGoalDy > 260) {
      isSensical = false;
    } else if (entryFloorY - bbox.minY > 420 && bbox.maxY - entryFloorY > 240) {
      isSensical = false;
    } else {
      // Check immediate continuity after spawn (no sudden plummet into void right off start)
      const nearStartFollowup = sanitizedStandables.some(
        (s) =>
          s.x + s.width > entryX + 24 &&
          s.x <= entryX + 260 &&
          s.y >= entryFloorY - 150 &&
          s.y <= entryFloorY + 155
      );
      if (!nearStartFollowup && exitTakeoffX > entryX + 260) {
        isSensical = false;
      }
    }

    if (isSensical && entryNodeId && exitNodeId) {
      // Evaluate original structure without synthetic endless_fix_ / endless_escape_ patches
      const origElements = sanitized.filter(
        (e) =>
          !String(e.id || '').startsWith('endless_escape_') &&
          !String(e.id || '').startsWith('endless_fix_')
      );
      const origStandables = origElements.filter(isSolidStandable);
      const walls = origElements.filter((e) => FULL_BLOCKER_WALL_TYPES.has(e.type));
      const nodes = buildReachNodes(origElements);
      const portalAdj = findPortalLinks(origElements, nodes);
      const reachedFromStart = computeReachableSet([entryNodeId], nodes, walls, portalAdj);
      const exitSet = new Set([exitNodeId]);
      const mainFloorBandY = Math.max(entryFloorY, exitFloorY);

      if (!reachedFromStart.has(exitNodeId)) {
        isSensical = false;
      }

      if (isSensical) {
        for (const n of nodes) {
          if (!reachedFromStart.has(n.id) || n.id === exitNodeId) continue;
          const width = n.x2 - n.x1;
          if (width < 56) continue;
          const isDeepLowerSection = n.baseY > mainFloorBandY + 105;
          const hasOverheadCeiling = origStandables.some(
            (ceil) =>
              ceil.id !== n.id &&
              ceil.x < n.x2 - 12 &&
              ceil.x + ceil.width > n.x1 + 12 &&
              ceil.y + ceil.height <= n.baseY - 40 &&
              ceil.y >= n.baseY - 260
          );
          if ((isDeepLowerSection || hasOverheadCeiling) && !canReachAnyTargetFromNode(n.id, exitSet, nodes, walls, portalAdj)) {
            isSensical = false;
            break;
          }
        }
      }
    }
  }

  return {
    elements: sanitized,
    themeZones: zones,
    minX: bbox.minX,
    maxX: bbox.maxX,
    minY: bbox.minY,
    maxY: bbox.maxY,
    entryX,
    entryLandingX,
    entryFloorY,
    exitX,
    exitTakeoffX,
    exitFloorY,
    hasGravityFlip,
    hasRealEntrySupport,
    hasRealExitSupport,
    isSensical,
    waterExitDocks,
    isPlayable,
  };
}

function stitchSourceMapChunk(
  sourceMap: GameMap,
  chunkIndex: number,
  prevExitEdgeX: number,
  prevExitY: number,
  prevContentMaxX: number,
  prevHadGravityFlip: boolean,
  prevTailRescueAnchors: { x: number; y: number }[] = [],
  preAnalyzed?: AnalyzedMap,
  aiSeamDirective?: StitchSequencePlanResult['seamDirectives'][number],
  prevTheme?: ThemeType
): EndlessChunkAppendResult & {
  tailRescueAnchors: { x: number; y: number }[];
} {
  const chunkPrefix = `endless_${chunkIndex}`;
  const analyzed = preAnalyzed || analyzeAndNormalizeMap(sourceMap);

  const addedElements: LevelElement[] = [];
  const addedThemeZones: ThemeZone[] = [];

  let seamX = 80;
  let seamY = 460;
  let checkpointId: string | undefined;
  let checkpointX = 100;
  let checkpointY = 460 - PLAYER_HEIGHT;

  if (chunkIndex === 0) {
    const desiredEntryY = clamp(analyzed.entryFloorY, 220, 560);
    const rawShiftY = desiredEntryY - analyzed.entryFloorY;
    const minShiftY = SAFE_WORLD_MIN_Y - analyzed.minY;
    const maxShiftY = SAFE_WORLD_MAX_Y - analyzed.maxY;
    const shiftY =
      minShiftY <= maxShiftY
        ? clamp(rawShiftY, minShiftY, maxShiftY)
        : (SAFE_WORLD_MIN_Y + SAFE_WORLD_MAX_Y) * 0.5 - (analyzed.minY + analyzed.maxY) * 0.5;
    const shiftX = 120 - analyzed.minX;

    const idMap = new Map<string, string>();
    for (const el of analyzed.elements) {
      idMap.set(el.id, `${chunkPrefix}_${el.id}`);
    }

    for (const el of analyzed.elements) {
      if (el.type === 'flag' || el.type === 'coinvault') {
        for (let c = 0; c < 3; c++) {
          addedElements.push({
            id: `${chunkPrefix}_goalcoin_${el.id}_${c}`,
            type: 'coin',
            x: Math.round(el.x + shiftX + c * 28),
            y: Math.round(el.y + shiftY + Math.max(0, el.height - 46)),
            width: 22,
            height: 22,
          });
        }
        continue;
      }

      const nextEl: LevelElement = {
        ...el,
        id: idMap.get(el.id) || `${chunkPrefix}_${el.id}`,
        x: Math.round(el.x + shiftX),
        y: Math.round(el.y + shiftY),
        ...(el.type === 'portal' ? { portalScopeId: chunkPrefix } : {}),
        ...(el.triggerTargetBlockId
          ? {
              triggerTargetBlockId:
                idMap.get(el.triggerTargetBlockId) ||
                `${chunkPrefix}_${el.triggerTargetBlockId}`,
            }
          : {}),
        ...(Array.isArray(el.triggerOutputs)
          ? {
              triggerOutputs: el.triggerOutputs.map((out) => ({
                ...out,
                ...(out.targetElementId
                  ? {
                      targetElementId:
                        idMap.get(out.targetElementId) || `${chunkPrefix}_${out.targetElementId}`,
                    }
                  : {}),
              })),
            }
          : {}),
      };
      addedElements.push(nextEl);
    }

    for (const z of analyzed.themeZones) {
      addedThemeZones.push({
        ...z,
        id: `${chunkPrefix}_z_${z.id}`,
        x: Math.round(z.x + shiftX),
      });
    }

    const transformedSpawn = addedElements.find((e) => e.type === 'spawn');
    if (!transformedSpawn) {
      addedElements.unshift({
        id: `${chunkPrefix}_spawn`,
        type: 'spawn',
        x: Math.round(analyzed.entryX + shiftX),
        y: Math.round(analyzed.entryFloorY + shiftY - PLAYER_HEIGHT - 4),
        width: 30,
        height: 30,
      });
    }

    seamX = Math.round(analyzed.minX + shiftX);
    seamY = Math.round(analyzed.entryFloorY + shiftY);
    checkpointX = transformedSpawn ? transformedSpawn.x : seamX;
    checkpointY = transformedSpawn ? transformedSpawn.y : seamY - PLAYER_HEIGHT;

    const endX = Math.round(analyzed.maxX + shiftX);
    const nextExitEdgeX = Math.round(analyzed.exitTakeoffX + shiftX);
    const nextExitY = Math.round(analyzed.exitFloorY + shiftY);

    // Collect any lower/water exit docks near the end of Chunk 0 that might be trapped below next seamY
    const tailRescueAnchors = collectLowerTailAnchors(
      addedElements,
      nextExitEdgeX,
      nextExitY,
      analyzed.waterExitDocks.map((d) => ({
        x: Math.round(d.rightX + shiftX),
        y: Math.round(d.y + shiftY),
      }))
    );

    return {
      chunk: {
        chunkIndex,
        sourceMapId: sourceMap.id,
        sourceTitle: sourceMap.title,
        sourceAuthor: sourceMap.authorName || 'Creator',
        theme: sourceMap.theme,
        startX: seamX,
        endX,
        checkpointX,
        checkpointY,
      },
      addedElements,
      addedThemeZones,
      nextExitX: nextExitEdgeX,
      nextExitY,
      nextContentMaxX: endX,
      hadGravityFlip: analyzed.hasGravityFlip,
      tailRescueAnchors,
    };
  }

  // CHUNK >= 1: Direct Flush Merge (no wooden blocks or floating bridge gaps between parts)
  const desiredShiftY = prevExitY - analyzed.entryFloorY;
  const minAllowedShiftY = SAFE_WORLD_MIN_Y - analyzed.minY;
  const maxAllowedShiftY = SAFE_WORLD_MAX_Y - analyzed.maxY;
  const shiftY =
    minAllowedShiftY <= maxAllowedShiftY
      ? clamp(desiredShiftY, minAllowedShiftY, maxAllowedShiftY)
      : (SAFE_WORLD_MIN_Y + SAFE_WORLD_MAX_Y) * 0.5 - (analyzed.minY + analyzed.maxY) * 0.5;

  // Merge Chunk N's entry edge flush directly against Chunk N-1's exit edge
  seamX = Math.round(prevExitEdgeX);
  const shiftX = seamX - analyzed.entryLandingX;
  const transformedEntryY = Math.round(analyzed.entryFloorY + shiftY);
  seamY = transformedEntryY;

  if (prevHadGravityFlip) {
    addedElements.push({
      id: `${chunkPrefix}_grav_reset`,
      type: 'gravityflip',
      x: seamX - 16,
      y: Math.min(prevExitY, transformedEntryY) - 120,
      width: 34,
      height: 120,
      flipDirection: 'down',
    });
  }

  // Only add a theme-matched solid seam cap (never wood) if vertical clamping caused an elevation step
  const seamMaterial =
    aiSeamDirective?.bridgeMaterial && aiSeamDirective.bridgeMaterial !== 'wood'
      ? aiSeamDirective.bridgeMaterial
      : sourceMap.theme === 'Cyber'
      ? 'metal'
      : sourceMap.theme === 'Volcano'
      ? 'stone'
      : sourceMap.theme === 'Underground'
      ? 'brick'
      : sourceMap.theme === 'Cosmic'
      ? 'glassblock'
      : sourceMap.theme === 'Christmas'
      ? 'ice'
      : 'grass';

  if (Math.abs(transformedEntryY - prevExitY) > 10) {
    const stepTop = Math.max(prevExitY, transformedEntryY);
    addedElements.push({
      id: `${chunkPrefix}_seam_cap`,
      type: seamMaterial,
      x: seamX - 24,
      y: stepTop,
      width: 64,
      height: Math.max(36, Math.abs(transformedEntryY - prevExitY) + 32),
    });
  }

  checkpointId = `${chunkPrefix}_checkpoint`;
  checkpointX = Math.max(seamX + 6, Math.round(analyzed.entryX + shiftX - 20));
  checkpointY = transformedEntryY - 48;
  addedElements.push({
    id: checkpointId,
    type: 'checkpoint',
    x: checkpointX,
    y: checkpointY,
    width: 40,
    height: 48,
  });

  const idMap = new Map<string, string>();
  for (const el of analyzed.elements) {
    idMap.set(el.id, `${chunkPrefix}_${el.id}`);
  }

  const cpSafeLeft = checkpointX - 54;
  const cpSafeRight = checkpointX + 94;
  const cpSafeTop = checkpointY - 72;
  const cpSafeBottom = transformedEntryY + 48;

  const chunkWorldElements: LevelElement[] = [];

  for (const el of analyzed.elements) {
    if (el.type === 'spawn') continue;

    let nx = Math.round(el.x + shiftX);
    let nWidth = el.width;
    const ny = Math.round(el.y + shiftY);

    // Prevent incoming decor/blocks from spilling backward over the previous chunk's exit zone
    if (nx < seamX) {
      if (nx + nWidth <= seamX + 4) continue;
      nWidth = nx + nWidth - seamX;
      nx = seamX;
    }

    if (
      HAZARD_TYPES.has(el.type) &&
      nx < cpSafeRight &&
      nx + nWidth > cpSafeLeft &&
      ny < cpSafeBottom &&
      ny + el.height > cpSafeTop
    ) {
      continue;
    }

    if (el.type === 'flag' || el.type === 'coinvault') {
      for (let c = 0; c < 3; c++) {
        addedElements.push({
          id: `${chunkPrefix}_goalcoin_${el.id}_${c}`,
          type: 'coin',
          x: nx + c * 28,
          y: ny + Math.max(0, el.height - 46),
          width: 22,
          height: 22,
        });
      }
      continue;
    }

    const nextEl: LevelElement = {
      ...el,
      id: idMap.get(el.id) || `${chunkPrefix}_${el.id}`,
      x: nx,
      y: ny,
      width: nWidth,
      ...(el.type === 'portal' ? { portalScopeId: chunkPrefix } : {}),
      ...(el.triggerTargetBlockId
        ? {
            triggerTargetBlockId:
              idMap.get(el.triggerTargetBlockId) ||
              `${chunkPrefix}_${el.triggerTargetBlockId}`,
          }
        : {}),
      ...(Array.isArray(el.triggerOutputs)
        ? {
            triggerOutputs: el.triggerOutputs.map((out) => ({
              ...out,
              ...(out.targetElementId
                ? {
                    targetElementId:
                      idMap.get(out.targetElementId) || `${chunkPrefix}_${out.targetElementId}`,
                  }
                : {}),
            })),
          }
        : {}),
    };
    addedElements.push(nextEl);
    chunkWorldElements.push(nextEl);
  }

  addedThemeZones.push({
    id: `${chunkPrefix}_seam_theme`,
    x: seamX,
    fadeWidth: 320,
    theme: sourceMap.theme,
    ...(sourceMap.customTheme ? { customTheme: sourceMap.customTheme } : {}),
  });

  for (const z of analyzed.themeZones) {
    const zx = Math.round(z.x + shiftX);
    if (zx > seamX + 40) {
      addedThemeZones.push({
        ...z,
        id: `${chunkPrefix}_z_${z.id}`,
        x: zx,
      });
    }
  }

  const endX = Math.max(seamX + 120, Math.round(analyzed.maxX + shiftX));
  const nextExitEdgeX = Math.max(seamX + 120, Math.round(analyzed.exitTakeoffX + shiftX));
  const nextExitY = Math.round(analyzed.exitFloorY + shiftY);

  const tailRescueAnchors = collectLowerTailAnchors(
    chunkWorldElements,
    nextExitEdgeX,
    nextExitY,
    analyzed.waterExitDocks.map((d) => ({
      x: Math.round(d.rightX + shiftX),
      y: Math.round(d.y + shiftY),
    }))
  );

  return {
    chunk: {
      chunkIndex,
      sourceMapId: sourceMap.id,
      sourceTitle: sourceMap.title,
      sourceAuthor: sourceMap.authorName || 'Creator',
      theme: sourceMap.theme,
      startX: seamX,
      endX,
      checkpointId,
      checkpointX,
      checkpointY,
    },
    addedElements,
    addedThemeZones,
    nextExitX: nextExitEdgeX,
    nextExitY,
    nextContentMaxX: endX,
    hadGravityFlip: analyzed.hasGravityFlip,
    tailRescueAnchors,
  };
}

/**
 * Finds lower water docks or lower exit-zone platforms that cannot reach the main exit
 * so a player who takes a lower route / falls into water never gets soft-locked before a seam!
 */
function collectLowerTailAnchors(
  worldElements: LevelElement[],
  exitEdgeX: number,
  exitY: number,
  waterDockEdges: { x: number; y: number }[]
): { x: number; y: number }[] {
  const anchors: { x: number; y: number }[] = [];
  const walls = worldElements.filter((e) => FULL_BLOCKER_WALL_TYPES.has(e.type));
  const nodes = buildReachNodes(worldElements);
  const portalAdj = findPortalLinks(worldElements, nodes);

  const exitTargets = new Set(
    nodes
      .filter((n) => n.x2 >= exitEdgeX - 60 && Math.abs(n.baseY - exitY) <= 50)
      .map((n) => n.id)
  );

  // Include ALL water docks near the exit half of the map that can't already reach exitTargets
  for (const wd of waterDockEdges) {
    if (wd.x < exitEdgeX - 520) continue;
    anchors.push(wd);
  }

  // Include any lower standable floor near the tail end that sits >= 55px below exitY and cannot climb back up to exitTargets
  for (const n of nodes) {
    if (n.x2 < exitEdgeX - 420) continue;
    if (n.baseY <= exitY + 55) continue;
    if (n.isWaterDock) continue; // already tracked above
    if (exitTargets.size > 0 && canReachAnyTargetFromNode(n.id, exitTargets, nodes, walls, portalAdj)) {
      continue;
    }
    const duplicate = anchors.some(
      (a) => Math.abs(a.x - Math.round(n.x2)) < 90 && Math.abs(a.y - Math.round(n.baseY)) < 60
    );
    if (!duplicate) {
      anchors.push({ x: Math.round(n.x2), y: Math.round(n.baseY) });
    }
  }

  return anchors.slice(0, 3);
}

// Track tail rescue anchors & Cubio.ai Stitch directives per EndlessRunSession cleanly
const sessionRescueAnchorsMap = new WeakMap<EndlessRunSession, { x: number; y: number }[]>();
const sessionStitchDirectivesMap = new WeakMap<
  EndlessRunSession,
  Map<string, StitchSequencePlanResult['seamDirectives'][number]>
>();

function indexDirectives(plan?: StitchSequencePlanResult) {
  const map = new Map<string, StitchSequencePlanResult['seamDirectives'][number]>();
  for (const d of plan?.seamDirectives || []) {
    map.set(`${d.fromMapId}::${d.toMapId}`, d);
    map.set(`*::${d.toMapId}`, d);
  }
  return map;
}

let lastStitchRunStartMapId: string | undefined;

function shuffleMapsCopy(maps: GameMap[]): GameMap[] {
  const copy = [...maps];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function buildAiOrderedQueueFromPool(
  pool: GameMap[],
  lastId?: string,
  plan?: StitchSequencePlanResult
): string[] {
  if (plan && Array.isArray(plan.orderedMapIds) && plan.orderedMapIds.length > 0) {
    const validSet = new Set(pool.map((m) => m.id));
    const ordered = plan.orderedMapIds.filter((id) => validSet.has(id));
    const orderedSet = new Set(ordered);
    const missing = buildShuffledQueue(
      pool.filter((m) => !orderedSet.has(m.id)),
      ordered[ordered.length - 1] || lastId
    );
    const combined = [...ordered, ...missing];
    if (lastId && combined.length > 1 && combined[0] === lastId) {
      const swapIdx = 1 + Math.floor(Math.random() * (combined.length - 1));
      const tmp = combined[0];
      combined[0] = combined[swapIdx];
      combined[swapIdx] = tmp;
    }
    return combined;
  }

  const shuffledPool = shuffleMapsCopy(pool);
  const syncPlan = planProjectStitchWithCubioAi({
    candidates: shuffledPool.slice(0, 80).map((m) => ({
      id: m.id,
      title: m.title,
      theme: m.theme,
      difficulty: m.difficulty,
      playCount: m.playCount,
      clearCount: m.clearCount,
      likesCount: m.likesCount,
      elementTypes: Array.from(
        new Set((m.elements || []).map((e) => e?.type).filter((t): t is LevelElement['type'] => Boolean(t)))
      ).slice(0, 20),
      hasGravityFlip: Boolean(m.elements?.some((e) => e && e.type === 'gravityflip')),
    })),
    lastMapId: lastId,
    seed: `sync_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
  });
  const validSet = new Set(pool.map((m) => m.id));
  const ordered = syncPlan.orderedMapIds.filter((id) => validSet.has(id));
  const orderedSet = new Set(ordered);
  const missing = buildShuffledQueue(
    pool.filter((m) => !orderedSet.has(m.id)),
    ordered[ordered.length - 1] || lastId
  );
  return [...ordered, ...missing];
}

function pickPlayableNextMap(session: EndlessRunSession): {
  map: GameMap;
  analyzed: AnalyzedMap;
} {
  if (session.pool.length === 0) {
    session.pool = getOfflineCapableEndlessPool();
  }

  const maxTries = Math.max(4, session.pool.length);
  for (let attempt = 0; attempt < maxTries; attempt++) {
    if (session.queueIds.length === 0) {
      const lastId = session.chunks[session.chunks.length - 1]?.sourceMapId;
      session.queueIds = buildAiOrderedQueueFromPool(session.pool, lastId);
    }
    const nextId = session.queueIds.shift();
    const cand = session.pool.find((m) => m.id === nextId);
    if (!cand) continue;

    try {
      const analyzed = getAnalyzedCached(cand);
      if (analyzed.isPlayable && analyzed.isSensical) {
        return { map: cand, analyzed };
      }
    } catch {
      continue;
    }
  }

  // Fallback to guaranteed verified DEFAULT_MAPS
  const safeDefaults = DEFAULT_MAPS.filter(isSensicalEndlessSourceMap);
  const poolFallback = safeDefaults.length > 0 ? safeDefaults : DEFAULT_MAPS;
  for (let i = 0; i < poolFallback.length; i++) {
    const cand = poolFallback[(Math.floor(Math.random() * poolFallback.length) + i) % poolFallback.length];
    if (!cand) continue;
    try {
      return { map: cand, analyzed: getAnalyzedCached(cand) };
    } catch {
      continue;
    }
  }
  const fallback = DEFAULT_MAPS[0];
  return { map: fallback, analyzed: analyzeAndNormalizeMap(fallback) };
}

function createEndlessSessionWithPlan(
  sourcePool: GameMap[],
  aiPlan?: StitchSequencePlanResult,
  preFiltered: boolean = false
): EndlessRunSession {
  const pool =
    preFiltered && Array.isArray(sourcePool) && sourcePool.length > 0
      ? sourcePool
      : getOfflineCapableEndlessPool(sourcePool);
  const runId = `endless_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const queueIds = buildAiOrderedQueueFromPool(pool, lastStitchRunStartMapId, aiPlan);
  const directivesMap = indexDirectives(aiPlan);

  const session: EndlessRunSession = {
    runId,
    pool,
    queueIds,
    chunkIndex: 0,
    currentExitX: 120,
    currentExitY: 460,
    currentContentMaxX: 120,
    prevHadGravityFlip: false,
    chunks: [],
    initialMap: {
      id: runId,
      title: 'Project Stitch',
      description: 'Continuous Cubio.ai stitched run across community and classic courses.',
      authorName: 'Cubio.ai Project Stitch',
      authorId: 'endless',
      elements: [],
      verified: true,
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: 'Normal',
      theme: 'Grassland',
      gameMode: 'classic',
      createdAt: new Date().toISOString(),
    },
  };
  sessionStitchDirectivesMap.set(session, directivesMap);

  const firstPick = pickPlayableNextMap(session);
  lastStitchRunStartMapId = firstPick.map.id;
  const r0 = stitchSourceMapChunk(
    firstPick.map,
    0,
    120,
    460,
    120,
    false,
    [],
    firstPick.analyzed
  );
  session.chunks.push(r0.chunk);
  session.chunkIndex = 1;
  session.currentExitX = r0.nextExitX;
  session.currentExitY = r0.nextExitY;
  session.currentContentMaxX = r0.nextContentMaxX;
  session.prevHadGravityFlip = r0.hadGravityFlip;

  const secondPick = pickPlayableNextMap(session);
  const d01 =
    directivesMap.get(`${firstPick.map.id}::${secondPick.map.id}`) ||
    directivesMap.get(`*::${secondPick.map.id}`);
  const r1 = stitchSourceMapChunk(
    secondPick.map,
    1,
    session.currentExitX,
    session.currentExitY,
    session.currentContentMaxX,
    session.prevHadGravityFlip,
    r0.tailRescueAnchors,
    secondPick.analyzed,
    d01,
    firstPick.map.theme
  );
  session.chunks.push(r1.chunk);
  session.chunkIndex = 2;
  session.currentExitX = r1.nextExitX;
  session.currentExitY = r1.nextExitY;
  session.currentContentMaxX = r1.nextContentMaxX;
  session.prevHadGravityFlip = r1.hadGravityFlip;
  sessionRescueAnchorsMap.set(session, r1.tailRescueAnchors);

  const initialZones: ThemeZone[] = [
    {
      id: 'endless_0_base_theme',
      x: -200000,
      fadeWidth: 320,
      theme: firstPick.map.theme,
      ...(firstPick.map.customTheme ? { customTheme: firstPick.map.customTheme } : {}),
    },
    ...r0.addedThemeZones,
    ...r1.addedThemeZones,
  ].sort((a, b) => a.x - b.x);

  session.initialMap = {
    ...session.initialMap,
    theme: firstPick.map.theme,
    ...(firstPick.map.customTheme ? { customTheme: firstPick.map.customTheme } : {}),
    themeZones: initialZones,
    elements: [...r0.addedElements, ...r1.addedElements],
  };

  return session;
}

export function createInitialEndlessSession(
  sourcePool: GameMap[],
  preFiltered: boolean = false
): EndlessRunSession {
  return createEndlessSessionWithPlan(sourcePool, undefined, preFiltered);
}

/**
 * Calls Cubio.ai Project Stitch Backend (/api/cubio-ai/stitch) to sequence courses and generate
 * smooth seam directives, transparently falling back in browser on GitHub Pages / cubioplay.com.
 */
export async function createAiAssistedEndlessSession(
  sourcePool: GameMap[],
  preFiltered: boolean = false
): Promise<EndlessRunSession> {
  const pool =
    preFiltered && Array.isArray(sourcePool) && sourcePool.length > 0
      ? sourcePool
      : getOfflineCapableEndlessPool(sourcePool);
  try {
    const aiPlan = await planStitchWithGameAi({
      maps: pool,
      lastMapId: lastStitchRunStartMapId,
      seed: `stitch_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    });
    return createEndlessSessionWithPlan(pool, aiPlan, true);
  } catch {
    return createEndlessSessionWithPlan(pool, undefined, true);
  }
}

export function appendNextEndlessChunk(session: EndlessRunSession): EndlessChunkAppendResult {
  const idx = session.chunkIndex;
  const prevRescueAnchors = sessionRescueAnchorsMap.get(session) || [];
  const prevChunk = session.chunks[session.chunks.length - 1];
  const directivesMap = sessionStitchDirectivesMap.get(session);

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const nextPick = pickPlayableNextMap(session);
    const directive =
      (prevChunk && directivesMap?.get(`${prevChunk.sourceMapId}::${nextPick.map.id}`)) ||
      directivesMap?.get(`*::${nextPick.map.id}`);
    try {
      const res = stitchSourceMapChunk(
        nextPick.map,
        idx,
        session.currentExitX,
        session.currentExitY,
        session.currentContentMaxX,
        session.prevHadGravityFlip,
        prevRescueAnchors,
        nextPick.analyzed,
        directive,
        prevChunk?.theme
      );
      session.chunks.push(res.chunk);
      session.chunkIndex = idx + 1;
      session.currentExitX = res.nextExitX;
      session.currentExitY = res.nextExitY;
      session.currentContentMaxX = res.nextContentMaxX;
      session.prevHadGravityFlip = res.hadGravityFlip;
      sessionRescueAnchorsMap.set(session, res.tailRescueAnchors);
      return res;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Failed to stitch next chunk');
}

