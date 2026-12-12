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
const JUMP_VEL = 11.2;
const SAFE_STEP_RISE = 70; // comfortable upward climb per jump without spring
const SAFE_STEP_GAP_X = 110; // comfortable horizontal gap between ledges
const SAFE_WORLD_MIN_Y = -1400;
const SAFE_WORLD_MAX_Y = 1280; // well inside GameCanvas kill bounds (-2200 .. 1800)

const SOLID_SURFACE_TYPES = new Set<string>([
  'ground',
  'grass',
  'platform',
  'stone',
  'brick',
  'wood',
  'metal',
  'glass',
  'ice',
  'cloud',
  'conveyor',
]);

const HAZARD_TYPES = new Set<string>([
  'spike',
  'sawblade',
  'laserbeam',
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
  entryFloorY: number;
  exitX: number;
  exitFloorY: number;
  hasGravityFlip: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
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
    if (el && SOLID_SURFACE_TYPES.has(el.type) && Number(el.width) > 10 && Number(el.height) > 6) {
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
  return SOLID_SURFACE_TYPES.has(el.type) && Number(el.width) >= 12 && Number(el.height) >= 6;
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
    const dx =
      targetX < left ? left - targetX : targetX > right ? targetX - right : 0;
    const dy = top - targetBottomY;
    // Prefer surfaces underneath or directly adjacent vertically to anchor
    if (dx > 240) continue;
    const verticalPenalty = dy >= -18 ? dy : Math.abs(dy) * 3.5 + 140;
    const score = dx * 2.2 + Math.max(0, verticalPenalty);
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

  const solids = cloned.filter(isSolidStandable);
  const normSpawn = cloned.find((e) => e.type === 'spawn');
  const normGoal =
    cloned.find((e) => e.type === 'flag') || cloned.find((e) => e.type === 'coinvault');

  // Entry Anchor
  let entryX = bbox.minX + 32;
  let entryFloorY = 480;
  if (normSpawn) {
    const spBottom = normSpawn.y + normSpawn.height;
    const support = findSupportingSurface(solids, normSpawn.x + normSpawn.width * 0.5, spBottom);
    if (support) {
      entryFloorY = support.y;
      entryX = Math.max(support.x + 16, Math.min(normSpawn.x, support.x + support.width - 20));
    } else {
      entryFloorY = spBottom;
      entryX = normSpawn.x;
    }
  } else if (solids.length > 0) {
    const leftmost = [...solids].sort((a, b) => a.x - b.x)[0];
    entryX = leftmost.x + 24;
    entryFloorY = leftmost.y;
  }

  // Exit Anchor
  let exitX = bbox.maxX - 32;
  let exitFloorY = entryFloorY;
  if (normGoal) {
    const glCenter = normGoal.x + normGoal.width * 0.5;
    const glBottom = normGoal.y + normGoal.height;
    const support = findSupportingSurface(solids, glCenter, glBottom);
    if (support) {
      exitFloorY = support.y;
      exitX = clamp(glCenter, support.x + 12, support.x + support.width - 12);
    } else {
      exitFloorY = glBottom;
      exitX = glCenter;
    }
  } else if (solids.length > 0) {
    const rightmost = [...solids].sort((a, b) => b.x + b.width - (a.x + a.width))[0];
    exitX = rightmost.x + rightmost.width - 24;
    exitFloorY = rightmost.y;
  }

  // Ensure a clean exit platform exists under exitX if the flag was floating in mid-air
  const hasExitSupport = solids.some(
    (s) =>
      exitX >= s.x - 10 &&
      exitX <= s.x + s.width + 10 &&
      Math.abs(s.y - exitFloorY) <= 44
  );
  if (!hasExitSupport) {
    cloned.push({
      id: `endless_exit_pad_${Math.round(exitX)}`,
      type: 'platform',
      x: exitX - 60,
      y: exitFloorY,
      width: 120,
      height: 24,
    });
  }

  // Ensure a clean entry platform exists under entryX if spawn floated
  const hasEntrySupport = solids.some(
    (s) =>
      entryX >= s.x - 10 &&
      entryX <= s.x + s.width + 10 &&
      Math.abs(s.y - entryFloorY) <= 44
  );
  if (!hasEntrySupport) {
    cloned.push({
      id: `endless_entry_pad_${Math.round(entryX)}`,
      type: 'platform',
      x: entryX - 50,
      y: entryFloorY,
      width: 120,
      height: 24,
    });
  }

  // Carve safe entry & exit corridors so tall enclosing walls / traps never soft-lock a stitch
  const sanitized: LevelElement[] = [];
  for (const el of cloned) {
    // Strip traps / enemies very close to spawn or goal seams
    if (HAZARD_TYPES.has(el.type)) {
      const cx = el.x + el.width * 0.5;
      const cy = el.y + el.height * 0.5;
      const nearEntry =
        Math.abs(cx - entryX) < 68 && Math.abs(cy - (entryFloorY - 16)) < 75;
      const nearExit =
        Math.abs(cx - exitX) < 68 && Math.abs(cy - (exitFloorY - 16)) < 75;
      if (nearEntry || nearExit) {
        continue;
      }
    }

    // Carve doorway out of solid vertical walls blocking the entry approach (from left) or exit departure (to right)
    if (isSolidStandable(el) && el.type !== 'platform' && el.type !== 'cloud') {
      const elRight = el.x + el.width;
      const elBottom = el.y + el.height;
      const blocksExitCorridor =
        el.x >= exitX - 8 &&
        el.x <= bbox.maxX + 10 &&
        el.y < exitFloorY - 26 &&
        elBottom > exitFloorY - 96;
      const blocksEntryCorridor =
        elRight >= bbox.minX - 10 &&
        elRight <= entryX + 8 &&
        el.y < entryFloorY - 26 &&
        elBottom > entryFloorY - 96;

      if (blocksExitCorridor || blocksEntryCorridor) {
        const corridorY = blocksExitCorridor ? exitFloorY : entryFloorY;
        // If wall runs down below floor, lower its top to leave an open doorway (>= 96px tall)
        if (elBottom >= corridorY) {
          const cutTop = corridorY;
          const remainingH = elBottom - cutTop;
          if (remainingH >= 16) {
            el.y = cutTop;
            el.height = remainingH;
          } else {
            continue;
          }
        } else {
          // Wall sits completely above floor blocking head clearance; drop it from corridor zone
          continue;
        }
      }
    }

    sanitized.push(el);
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
    entryFloorY,
    exitX,
    exitFloorY,
    hasGravityFlip,
  };
}

/**
 * Pure physics-based bridge synthesizer.
 * Solves step count using Cubio's jump parabola (v = 11.2, g = 0.52, max rise ~120px)
 * and builds reachable intermediate platforms (+ springs when climbing high gaps).
 */
function buildReachableBridge(
  prefix: string,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  includeCoins: boolean
): LevelElement[] {
  const result: LevelElement[] = [];
  const dx = Math.max(0, toX - fromX);
  const dy = toY - fromY; // negative = climb upward

  // If practically touching with safe step, no intermediate stepping pads needed
  if (dx <= SAFE_STEP_GAP_X && dy >= -SAFE_STEP_RISE && dy <= 240) {
    if (includeCoins && dx > 30) {
      const midX = (fromX + toX) * 0.5;
      const midY = Math.min(fromY, toY) - 42;
      result.push({
        id: `${prefix}_coin_mid`,
        type: 'coin',
        x: midX - 10,
        y: midY,
        width: 20,
        height: 20,
      });
    }
    return result;
  }

  // If steep upward climb (> 180px climb) over short/medium distance, place a Spring launch pad at takeoff
  if (dy < -180) {
    const springBaseX = fromX + 18;
    const springPadW = 76;
    result.push({
      id: `${prefix}_spring_base`,
      type: 'platform',
      x: springBaseX,
      y: fromY,
      width: springPadW,
      height: 20,
    });
    result.push({
      id: `${prefix}_spring_pad`,
      type: 'spring',
      x: springBaseX + 20,
      y: fromY - 18,
      width: 36,
      height: 18,
    });
    // One spring gives vy = -16.5 => apex ~261px. Add catch platforms upward if climb is even larger.
    const climbNeeded = Math.abs(dy);
    const steps = Math.max(1, Math.ceil(climbNeeded / 210));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = lerp(springBaseX + springPadW, toX - 50, t);
      const py = lerp(fromY, toY, t);
      result.push({
        id: `${prefix}_climb_${i}`,
        type: 'platform',
        x: px - 55,
        y: py,
        width: 110,
        height: 22,
      });
      if (i < steps - 1) {
        result.push({
          id: `${prefix}_climb_sp_${i}`,
          type: 'spring',
          x: px - 18,
          y: py - 18,
          width: 36,
          height: 18,
        });
      }
    }
    if (includeCoins) {
      result.push({
        id: `${prefix}_spring_coin`,
        type: 'coin',
        x: springBaseX + 28,
        y: fromY - 96,
        width: 20,
        height: 20,
      });
    }
    return result;
  }

  // Otherwise solve step count from BOTH horizontal span and upward climb constraints
  const padWidth = 104;
  const horizontalSteps = Math.ceil(Math.max(0, dx - 70) / (padWidth + SAFE_STEP_GAP_X));
  const verticalSteps = dy < 0 ? Math.ceil(Math.abs(dy) / SAFE_STEP_RISE) : 1;
  const totalSegments = Math.max(2, horizontalSteps + 1, verticalSteps);
  const padCount = Math.max(1, totalSegments - 1);

  for (let i = 1; i <= padCount; i++) {
    const t = i / (padCount + 1);
    const centerX = lerp(fromX, toX, t);
    // Smooth cosine ease for elevation interpolation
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

    if (includeCoins && (i % 2 === 1 || padCount <= 2)) {
      result.push({
        id: `${prefix}_bcoin_${i}`,
        type: 'coin',
        x: Math.round(centerX - 10),
        y: padY - 38,
        width: 20,
        height: 20,
      });
    }
  }

  return result;
}

function stitchSourceMapChunk(
  sourceMap: GameMap,
  chunkIndex: number,
  prevExitX: number,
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
    // Anchor Chunk 0 cleanly so spawn starts near world X ~ 100..220, safe Y range
    const desiredEntryY = clamp(analyzed.entryFloorY, 220, 620);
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
        // Convert goal into a burst of 3 reward coins so the player keeps running forward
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

    // Add Chunk 0's checkpoint near its exit if none was authored near the end, or keep chunk start clean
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
    const nextExitX = Math.round(analyzed.exitX + shiftX);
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
      nextExitX,
      nextExitY,
      nextContentMaxX: endX,
      hadGravityFlip: analyzed.hasGravityFlip,
    };
  }

  // CHUNK >= 1: Math Seam + Checkpoint Island + Physics Bridge + Normalized Map
  const islandWidth = 176;
  const islandHeight = 40;
  // Pull vertical drift smoothly back toward the middle comfort band so infinite runs stay balanced
  seamY = Math.round(clamp(lerp(prevExitY, 440, 0.25), 160, 660));
  seamX = Math.round(Math.max(prevExitX + 100, prevContentMaxX + 95));

  // If the outgoing map was wider past its flag, ensure the bridge takeoff sits right at the rightmost solid ground or exitX
  const takeoffX = Math.round(prevExitX);
  const takeoffY = Math.round(prevExitY);

  // Bridge from previous map's exit anchor -> seam checkpoint island left edge
  const incomingBridge = buildReachableBridge(
    `${chunkPrefix}_in`,
    takeoffX,
    takeoffY,
    seamX,
    seamY,
    true
  );
  addedElements.push(...incomingBridge);

  // Reset gravity cleanly at the seam if the previous map had gravity flips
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

  // Compute target alignment for the incoming stitched map after the checkpoint island
  const chunkDesiredMinX = seamX + islandWidth + 95;
  const shiftX = chunkDesiredMinX - analyzed.minX;

  // Target aligning incoming map's entry floor to seamY, clamped within global safe vertical bounds
  const desiredShiftY = seamY - analyzed.entryFloorY;
  const minAllowedShiftY = SAFE_WORLD_MIN_Y - analyzed.minY;
  const maxAllowedShiftY = SAFE_WORLD_MAX_Y - analyzed.maxY;
  const shiftY =
    minAllowedShiftY <= maxAllowedShiftY
      ? clamp(desiredShiftY, minAllowedShiftY, maxAllowedShiftY)
      : (SAFE_WORLD_MIN_Y + SAFE_WORLD_MAX_Y) * 0.5 - (analyzed.minY + analyzed.maxY) * 0.5;

  const transformedEntryX = Math.round(analyzed.entryX + shiftX);
  const transformedEntryY = Math.round(analyzed.entryFloorY + shiftY);

  // Bridge from seam island right edge -> next map's transformed entry anchor
  const outgoingBridge = buildReachableBridge(
    `${chunkPrefix}_out`,
    seamX + islandWidth,
    seamY,
    transformedEntryX,
    transformedEntryY,
    true
  );
  addedElements.push(...outgoingBridge);

  // Remap all elements of source map cleanly
  const idMap = new Map<string, string>();
  for (const el of analyzed.elements) {
    idMap.set(el.id, `${chunkPrefix}_${el.id}`);
  }

  for (const el of analyzed.elements) {
    if (el.type === 'spawn') continue; // only chunk 0 has spawn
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
  const nextExitX = Math.round(analyzed.exitX + shiftX);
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
    nextExitX,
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
