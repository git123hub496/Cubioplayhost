import { GameMap, LevelElement, ThemeType, ThemeZone } from '../types';
import { DEFAULT_MAPS } from './defaultMaps';
import { fetchAllExploreMaps, getCachedExploreMaps, getLocalMaps } from './mapStorage';
import {
  isChristmasEnabled,
  isHalloweenEnabled,
  isThanksgivingEnabled,
} from './addonService';

// Exact Cubio physics constants from GameCanvas.tsx
const PLAYER_HEIGHT = 30;
const GRAVITY = 0.52;
const JUMP_VY = -11.2;
const SPRING_VY = -16.5;
const RUN_MAX_VX = 5.6;

// Conservative player-comfort limits (well inside physical maxes so transitions never feel tight)
const COMFORT_SINGLE_GAP_X = 86;
const COMFORT_STEP_GAP_X = 82;
const COMFORT_STEP_RISE = 64;
const COMFORT_SAFE_DROP_Y = 140;
const SAFE_WORLD_MIN_Y = -1400;
const SAFE_WORLD_MAX_Y = 1280; // safely inside GameCanvas kill bounds (-2200 .. 1800)

// Full solid blocks (matches GameCanvas.tsx solid + platform physics)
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

// Transient / moving surfaces that a map author may place spawn/flag/springs upon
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
  'boss',
  'dragonegg',
  'dragon',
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

interface AnalyzedMap {
  elements: LevelElement[];
  themeZones: ThemeZone[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  entryX: number;
  entryLandingX: number; // left edge of the solid entry landing pad
  entryFloorY: number;
  exitX: number;
  exitTakeoffX: number; // right edge of the solid exit takeoff ledge
  exitFloorY: number;
  hasGravityFlip: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function computeJumpComfortReachX(dy: number): number {
  // Solve 0.5 * g * t^2 + JUMP_VY * t - dy = 0 for positive landing time t
  const disc = JUMP_VY * JUMP_VY + 2 * GRAVITY * dy;
  if (disc < 0) return 0;
  const tAir = (-JUMP_VY + Math.sqrt(disc)) / GRAVITY;
  // Use conservative 65% of max horizontal run velocity for reliable player comfort
  return Math.max(0, tAir * RUN_MAX_VX * 0.65);
}

function canCubioComfortablyReach(gapX: number, dy: number): boolean {
  if (gapX < -30) return true;
  if (dy < -COMFORT_STEP_RISE) return false;
  if (dy > COMFORT_SAFE_DROP_Y) return false;
  if (gapX > COMFORT_SINGLE_GAP_X) return false;
  return gapX <= computeJumpComfortReachX(dy);
}

function mapNeedsDisabledAddon(map: GameMap): boolean {
  const requiresHalloween =
    map.theme === 'Halloween' ||
    Boolean(map.themeZones?.some((z) => z.theme === 'Halloween')) ||
    Boolean(map.elements?.some((e) => e.type === 'pumpkin' || e.type === 'jackolantern'));

  const requiresChristmas =
    map.theme === 'Christmas' ||
    Boolean(map.themeZones?.some((z) => z.theme === 'Christmas')) ||
    Boolean(
      map.elements?.some(
        (e) =>
          e.type === 'snowman' ||
          e.type === 'present' ||
          e.type === 'christmastree' ||
          e.type === 'candycane'
      )
    );

  const requiresThanksgiving =
    map.theme === 'Thanksgiving' ||
    Boolean(map.themeZones?.some((z) => z.theme === 'Thanksgiving')) ||
    Boolean(
      map.elements?.some(
        (e) =>
          e.type === 'turkey' ||
          e.type === 'cornucopia' ||
          e.type === 'pumpkinpie' ||
          e.type === 'haybale'
      )
    );

  return (
    (requiresHalloween && !isHalloweenEnabled()) ||
    (requiresChristmas && !isChristmasEnabled()) ||
    (requiresThanksgiving && !isThanksgivingEnabled())
  );
}

export function isValidEndlessSourceMap(map: GameMap | null | undefined): map is GameMap {
  if (!map || !Array.isArray(map.elements) || map.elements.length === 0) return false;
  if (map.id.startsWith('endless_')) return false;
  if (mapNeedsDisabledAddon(map)) return false;
  let solidCount = 0;
  for (const el of map.elements) {
    if (el && ALL_STANDABLE_TYPES.has(el.type) && Number(el.width) > 10 && Number(el.height) > 6) {
      solidCount++;
    }
  }
  return solidCount >= 1;
}

export function getOfflineCapableEndlessPool(preferredMaps?: GameMap[]): GameMap[] {
  const byId = new Map<string, GameMap>();
  const addAll = (list: GameMap[] | undefined | null) => {
    if (!Array.isArray(list)) return;
    for (const m of list) {
      if (isValidEndlessSourceMap(m) && !byId.has(m.id)) {
        byId.set(m.id, m);
      }
    }
  };

  addAll(preferredMaps);
  addAll(getCachedExploreMaps());
  addAll(getLocalMaps());
  addAll(DEFAULT_MAPS);

  const result = Array.from(byId.values());
  return result.length > 0 ? result : DEFAULT_MAPS.filter(isValidEndlessSourceMap);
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
        window.setTimeout(() => resolve(offlinePool), timeoutMs);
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

function pickNextMapFromSession(session: EndlessRunSession): GameMap {
  if (session.pool.length === 0) {
    session.pool = getOfflineCapableEndlessPool();
  }
  if (session.queueIds.length === 0) {
    const lastId = session.chunks[session.chunks.length - 1]?.sourceMapId;
    session.queueIds = buildShuffledQueue(session.pool, lastId);
  }
  const nextId = session.queueIds.shift();
  const found = session.pool.find((m) => m.id === nextId);
  if (found) return found;
  return session.pool[Math.floor(Math.random() * session.pool.length)] || DEFAULT_MAPS[0];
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
    // Strongly prefer surfaces directly beneath or touching the target's bottom edge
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

/**
 * Walks forward along connected/jumpable platforms near the goal so exitTakeoffX lands on
 * the true outer ledge of the exit island rather than inside the middle of a block.
 */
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

  // Step forward up to 4 hops if the author placed small continuation platforms/caps after the flag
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
      // Only follow right-edge extensions that sit comfortably reachable and close to exit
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

function analyzeAndNormalizeMap(sourceMap: GameMap): AnalyzedMap {
  const cloned: LevelElement[] = JSON.parse(JSON.stringify(sourceMap.elements || []));
  const zones: ThemeZone[] = Array.isArray(sourceMap.themeZones)
    ? JSON.parse(JSON.stringify(sourceMap.themeZones))
    : [];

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

  // Guarantee solid permanent entry pad so players don't land onto falling/crumbling entry blocks
  const needsEntryPad =
    !entrySupport ||
    FRAGILE_SURFACE_TYPES.has(entrySupport.type) ||
    !hasSupportBeneath(permanentSolids, entryX - 10, 32, entryFloorY);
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
  const activeExitSurface = ledge.surface || exitSupport;

  // Guarantee solid permanent takeoff pad at the exit (never leave player taking off from falling/crumble/floating goal)
  const needsExitPad =
    !activeExitSurface ||
    FRAGILE_SURFACE_TYPES.has(activeExitSurface.type) ||
    !hasSupportBeneath(permanentSolids, exitX - 10, 32, exitFloorY);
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
    exitTakeoffX = Math.max(exitTakeoffX, padX + padW);
  }

  // Compute main play band so orphan abyss springs / floating debris don't create confusing visual junk
  const sortedY = allStandable.map((s) => s.y).sort((a, b) => a - b);
  const medianY = sortedY.length > 0 ? sortedY[Math.floor(sortedY.length / 2)] : exitFloorY;
  const playLowY = Math.max(entryFloorY, exitFloorY, medianY);

  // Sanitize hazards near entry/exit, clear enclosing walls, ground floating springs, prune abyss orphan springs
  const sanitized: LevelElement[] = [];
  const addedSupportPads: LevelElement[] = [];

  for (const el of cloned) {
    // Discard trailing post-goal elements so they never overlap seam bridges or the checkpoint island
    if (normGoal && el.x > exitTakeoffX + 140) {
      continue;
    }

    // Ground or prune ungrounded springs (prevents springs floating midair in empty sky)
    if (el.type === 'spring') {
      const springBottom = el.y + el.height;
      const supported = hasSupportBeneath(allStandable, el.x, el.width, springBottom);
      if (!supported) {
        // If isolated way below the whole level's play band with no platform beneath it, remove the orphan spring
        if (springBottom > playLowY + 320) {
          continue;
        }
        // Otherwise synthesize a solid platform right underneath the spring base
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

    // Strip traps / enemies very close to spawn, entry landing edge, goal, or exit takeoff edge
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

    // Carve doorway out of solid vertical walls blocking entry approach or exit departure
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

  bbox = computeBoundingBox(sanitized);
  const hasGravityFlip = sanitized.some((e) => e.type === 'gravityflip');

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
  };
}

/**
 * Pure physics-based bridge synthesizer.
 * Measures TRUE ledge-edge to ledge-edge distance, tests ballistic jump comfort,
 * builds guaranteed reachable stepping platforms (and well-supported springs for steep climbs),
 * and adds guiding coins so players always see the route forward.
 */
function buildReachableBridge(
  prefix: string,
  fromEdgeX: number,
  fromY: number,
  toEdgeX: number,
  toY: number,
  includeCoins: boolean
): LevelElement[] {
  const result: LevelElement[] = [];
  const gapX = Math.max(0, toEdgeX - fromEdgeX);
  const dy = toY - fromY; // negative = climb upward

  // Only skip platforms if a normal casual jump comfortably crosses edge-to-edge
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

  // Steep upward climb (> 130px climb) over short/medium span -> anchored spring takeoff + catch shelves
  if (dy < -130) {
    const springBaseW = 92;
    const springTakeoffGap = clamp(Math.round(gapX * 0.16), 24, 56);
    const springBaseX = Math.round(fromEdgeX + springTakeoffGap);
    // Keep spring base close to takeoff Y (within easy step-down or level!) — NEVER far below in abyss
    const springBaseY = Math.round(fromY + Math.min(20, Math.max(0, gapX > 120 ? 12 : 0)));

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

    // Spring apex = SPRING_VY^2 / (2 * GRAVITY) ~= 261px; place catch steps every <= 190px climb
    const climbNeeded = Math.max(1, springBaseY - toY);
    const maxSafeSpringRise = Math.min(190, Math.round((SPRING_VY * SPRING_VY) / (2 * GRAVITY) * 0.72));
    const segments = Math.max(1, Math.ceil(climbNeeded / maxSafeSpringRise));
    const startLaunchX = springBaseX + springBaseW;

    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const padW = 114;
      const cx = Math.round(lerp(startLaunchX + 24, toEdgeX - 42, t));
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
        y: springBaseY - 96,
        width: 22,
        height: 22,
      });
    }
    return result;
  }

  // Standard or descending / gentle-climbing stepping bridge:
  // Ensure EVERY gap between consecutive pads <= COMFORT_STEP_GAP_X (82px) & climb <= COMFORT_STEP_RISE (64px)
  const padWidth = 112;
  const horizontalPadsNeeded = Math.max(
    1,
    Math.ceil(Math.max(0, gapX - COMFORT_STEP_GAP_X) / (padWidth + COMFORT_STEP_GAP_X))
  );
  const verticalClimbPads = dy < 0 ? Math.max(1, Math.ceil(Math.abs(dy) / COMFORT_STEP_RISE) - 1) : 0;
  const verticalDropPads = dy > COMFORT_SAFE_DROP_Y ? Math.max(1, Math.ceil(dy / COMFORT_SAFE_DROP_Y) - 1) : 0;
  const padCount = Math.max(1, horizontalPadsNeeded, verticalClimbPads, verticalDropPads);

  // Place pads evenly between fromEdgeX and toEdgeX so gaps on BOTH ends stay <= 82px
  for (let i = 1; i <= padCount; i++) {
    const t = i / (padCount + 1);
    const centerX = lerp(fromEdgeX, toEdgeX, t);
    const easeT = 0.5 - 0.5 * Math.cos(Math.PI * t);
    const padY = Math.round(lerp(fromY, toY, easeT));
    const padX = Math.round(centerX - padWidth * 0.5);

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

function stitchSourceMapChunk(
  sourceMap: GameMap,
  chunkIndex: number,
  prevExitEdgeX: number,
  prevExitY: number,
  prevContentMaxX: number,
  prevHadGravityFlip: boolean
): EndlessChunkAppendResult {
  const chunkPrefix = `endless_${chunkIndex}`;
  const analyzed = analyzeAndNormalizeMap(sourceMap);

  const addedElements: LevelElement[] = [];
  const addedThemeZones: ThemeZone[] = [];

  let seamX = 80;
  let seamY = 460;
  let checkpointId: string | undefined;
  let checkpointX = 100;
  let checkpointY = 460 - PLAYER_HEIGHT;

  if (chunkIndex === 0) {
    // Anchor Chunk 0 cleanly near world X ~ 100..220, safe Y range
    const desiredEntryY = clamp(analyzed.entryFloorY, 220, 580);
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
    };
  }

  // CHUNK >= 1: True Edge Takeoff + Physics Bridge + Checkpoint Island + Incoming Landing Bridge
  const islandWidth = 184;
  const islandHeight = 40;
  // Pull seamY cleanly toward prevExitY (with mild central drift) so seams never create sudden vertical cliffs
  seamY = Math.round(clamp(lerp(prevExitY, 420, 0.18), 160, 640));

  // Ensure takeoff is truly clear of any unused trailing scenery but close enough for natural flow
  const maxUsefulTailX = Math.min(prevContentMaxX, prevExitEdgeX + 180);
  seamX = Math.round(Math.max(prevExitEdgeX + 120, maxUsefulTailX + 95));

  // Bridge from TRUE outgoing ledge edge -> seam checkpoint island left edge
  const incomingBridge = buildReachableBridge(
    `${chunkPrefix}_in`,
    Math.round(prevExitEdgeX),
    Math.round(prevExitY),
    seamX,
    seamY,
    true
  );
  addedElements.push(...incomingBridge);

  // Reset gravity cleanly at the seam if the previous map used gravity flips
  if (prevHadGravityFlip) {
    addedElements.push({
      id: `${chunkPrefix}_grav_reset`,
      type: 'gravityflip',
      x: seamX - 18,
      y: seamY - 120,
      width: 34,
      height: 120,
      flipDirection: 'down',
    });
  }

  // Seam Checkpoint Island
  addedElements.push({
    id: `${chunkPrefix}_seam_pad`,
    type: 'grass',
    x: seamX,
    y: seamY,
    width: islandWidth,
    height: islandHeight,
  });

  checkpointId = `${chunkPrefix}_checkpoint`;
  checkpointX = seamX + Math.round(islandWidth * 0.5 - 20);
  checkpointY = seamY - 48;
  addedElements.push({
    id: checkpointId,
    type: 'checkpoint',
    x: checkpointX,
    y: checkpointY,
    width: 40,
    height: 48,
  });

  // Compute alignment for the incoming stitched map past the checkpoint island
  const chunkDesiredMinX = seamX + islandWidth + 115;
  const shiftX = chunkDesiredMinX - analyzed.minX;

  const desiredShiftY = seamY - analyzed.entryFloorY;
  const minAllowedShiftY = SAFE_WORLD_MIN_Y - analyzed.minY;
  const maxAllowedShiftY = SAFE_WORLD_MAX_Y - analyzed.maxY;
  const shiftY =
    minAllowedShiftY <= maxAllowedShiftY
      ? clamp(desiredShiftY, minAllowedShiftY, maxAllowedShiftY)
      : (SAFE_WORLD_MIN_Y + SAFE_WORLD_MAX_Y) * 0.5 - (analyzed.minY + analyzed.maxY) * 0.5;

  const transformedLandingEdgeX = Math.round(analyzed.entryLandingX + shiftX);
  const transformedEntryY = Math.round(analyzed.entryFloorY + shiftY);

  // Bridge from checkpoint island right edge -> TRUE incoming map landing left edge
  const outgoingBridge = buildReachableBridge(
    `${chunkPrefix}_out`,
    seamX + islandWidth,
    seamY,
    Math.max(seamX + islandWidth + 40, transformedLandingEdgeX),
    transformedEntryY,
    true
  );
  addedElements.push(...outgoingBridge);

  // Remap all elements of source map cleanly
  const idMap = new Map<string, string>();
  for (const el of analyzed.elements) {
    idMap.set(el.id, `${chunkPrefix}_${el.id}`);
  }

  // Collect hazards clearance bounds around checkpoint island
  const cpSafeLeft = seamX - 64;
  const cpSafeRight = seamX + islandWidth + 64;
  const cpSafeTop = seamY - 120;
  const cpSafeBottom = seamY + 90;

  for (const el of analyzed.elements) {
    if (el.type === 'spawn') continue;

    const nx = Math.round(el.x + shiftX);
    const ny = Math.round(el.y + shiftY);

    // Prevent hazards from intruding onto Checkpoint Island zone
    if (
      HAZARD_TYPES.has(el.type) &&
      nx < cpSafeRight &&
      nx + el.width > cpSafeLeft &&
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

  // Push seam theme transition right at the checkpoint island
  addedThemeZones.push({
    id: `${chunkPrefix}_seam_theme`,
    x: seamX,
    fadeWidth: 320,
    theme: sourceMap.theme,
    ...(sourceMap.customTheme ? { customTheme: sourceMap.customTheme } : {}),
  });

  // Preserve any internal mid-level theme zones shifted forward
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

  const endX = Math.round(analyzed.maxX + shiftX);
  const nextExitEdgeX = Math.round(analyzed.exitTakeoffX + shiftX);
  const nextExitY = Math.round(analyzed.exitFloorY + shiftY);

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
  };
}

export function createInitialEndlessSession(sourcePool: GameMap[]): EndlessRunSession {
  const pool = getOfflineCapableEndlessPool(sourcePool);
  const runId = `endless_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const queueIds = buildShuffledQueue(pool);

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
      title: 'Endless Mode',
      description: 'Continuous math-stitched endless run across community and classic courses.',
      authorName: 'Endless Engine',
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

  // Pre-build Chunk 0 and Chunk 1 upfront so gameplay starts with zero seam popping
  const firstMap = pickNextMapFromSession(session);
  const r0 = stitchSourceMapChunk(firstMap, 0, 120, 460, 120, false);
  session.chunks.push(r0.chunk);
  session.chunkIndex = 1;
  session.currentExitX = r0.nextExitX;
  session.currentExitY = r0.nextExitY;
  session.currentContentMaxX = r0.nextContentMaxX;
  session.prevHadGravityFlip = r0.hadGravityFlip;

  const secondMap = pickNextMapFromSession(session);
  const r1 = stitchSourceMapChunk(
    secondMap,
    1,
    session.currentExitX,
    session.currentExitY,
    session.currentContentMaxX,
    session.prevHadGravityFlip
  );
  session.chunks.push(r1.chunk);
  session.chunkIndex = 2;
  session.currentExitX = r1.nextExitX;
  session.currentExitY = r1.nextExitY;
  session.currentContentMaxX = r1.nextContentMaxX;
  session.prevHadGravityFlip = r1.hadGravityFlip;

  const initialZones: ThemeZone[] = [
    {
      id: 'endless_0_base_theme',
      x: -200000,
      fadeWidth: 320,
      theme: firstMap.theme,
      ...(firstMap.customTheme ? { customTheme: firstMap.customTheme } : {}),
    },
    ...r0.addedThemeZones,
    ...r1.addedThemeZones,
  ].sort((a, b) => a.x - b.x);

  session.initialMap = {
    ...session.initialMap,
    theme: firstMap.theme,
    ...(firstMap.customTheme ? { customTheme: firstMap.customTheme } : {}),
    themeZones: initialZones,
    elements: [...r0.addedElements, ...r1.addedElements],
  };

  return session;
}

export function appendNextEndlessChunk(session: EndlessRunSession): EndlessChunkAppendResult {
  const nextSource = pickNextMapFromSession(session);
  const idx = session.chunkIndex;
  const res = stitchSourceMapChunk(
    nextSource,
    idx,
    session.currentExitX,
    session.currentExitY,
    session.currentContentMaxX,
    session.prevHadGravityFlip
  );
  session.chunks.push(res.chunk);
  session.chunkIndex = idx + 1;
  session.currentExitX = res.nextExitX;
  session.currentExitY = res.nextExitY;
  session.currentContentMaxX = res.nextContentMaxX;
  session.prevHadGravityFlip = res.hadGravityFlip;
  return res;
}
