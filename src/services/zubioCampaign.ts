import { DifficultyType, GameMap, LevelElement, ThemeType } from '../types';

export const ZUBIO_TOTAL_STAGES = 10;

export type ZubioPlayMode = 'solo' | 'twin';

const SOLO_PROGRESS_KEY = 'cag_zubio_solo_progress_v1';
const TWIN_PROGRESS_KEY = 'cag_zubio_twin_progress_v1';

export interface ZubioStageClearEntry {
  bestTimeMs: number;
  clearedAt: string;
}

export interface ZubioProgress {
  clearedStages: Record<number, ZubioStageClearEntry>;
}

export interface ZubioWorldNodeMeta {
  stage: number;
  mapId: string;
  placeTitle: string;
  landmark: string;
  subtitle: string;
  theme: ThemeType;
  difficulty: DifficultyType;
  xPercent: number;
  yPercent: number;
}

export const ZUBIO_WORLD_NODES: ZubioWorldNodeMeta[] = [
  {
    stage: 1,
    mapId: 'ZUBIO-001',
    placeTitle: 'Twilight Meadow',
    landmark: 'Place 1 · Meadow Gate',
    subtitle: 'Gentle green hills, first violet coin arcs, and a welcoming spring step.',
    theme: 'Grassland',
    difficulty: 'Easy',
    xPercent: 8,
    yPercent: 72,
  },
  {
    stage: 2,
    mapId: 'ZUBIO-002',
    placeTitle: 'Amethyst Brook',
    landmark: 'Place 2 · Stepping Stones',
    subtitle: 'Cross rushing water gaps across elevated stone pillars and bounce pads.',
    theme: 'Grassland',
    difficulty: 'Easy',
    xPercent: 18,
    yPercent: 40,
  },
  {
    stage: 3,
    mapId: 'ZUBIO-003',
    placeTitle: 'Echo Crystal Cavern',
    landmark: 'Place 3 · Underground Vault',
    subtitle: 'Explore echoing subterranean ledges with moving bridges and crystal spires.',
    theme: 'Underground',
    difficulty: 'Easy',
    xPercent: 28,
    yPercent: 72,
  },
  {
    stage: 4,
    mapId: 'ZUBIO-004',
    placeTitle: 'Cloudbounce Ridge',
    landmark: 'Place 4 · Sky Trampolines',
    subtitle: 'Chain high cloud pads and wind lifts above the canyon rim.',
    theme: 'New World',
    difficulty: 'Normal',
    xPercent: 39,
    yPercent: 32,
  },
  {
    stage: 5,
    mapId: 'ZUBIO-005',
    placeTitle: 'Prism Relay Crossing',
    landmark: 'Place 5 · Neon Causeway',
    subtitle: 'Dash through luminous cyber boost lanes and dodge rhythmic laser gates.',
    theme: 'Cyber',
    difficulty: 'Normal',
    xPercent: 49,
    yPercent: 68,
  },
  {
    stage: 6,
    mapId: 'ZUBIO-006',
    placeTitle: 'Emberforge Bastion',
    landmark: 'Place 6 · Magma Foundry',
    subtitle: 'Scale obsidian cliffs over bubbling lava basins with spring shortcuts.',
    theme: 'Volcano',
    difficulty: 'Normal',
    xPercent: 60,
    yPercent: 30,
  },
  {
    stage: 7,
    mapId: 'ZUBIO-007',
    placeTitle: 'Twinbeam Spire',
    landmark: 'Place 7 · Gravity Tower',
    subtitle: 'Ride alternating dash rings and moving steel platforms skyward.',
    theme: 'Cyber',
    difficulty: 'Hard',
    xPercent: 70,
    yPercent: 72,
  },
  {
    stage: 8,
    mapId: 'ZUBIO-008',
    placeTitle: 'Starlight Aqueduct',
    landmark: 'Place 8 · Orbit Ruins',
    subtitle: 'Leap across floating cosmic arches framed by chasers and shield orbs.',
    theme: 'Cosmic',
    difficulty: 'Hard',
    xPercent: 80,
    yPercent: 36,
  },
  {
    stage: 9,
    mapId: 'ZUBIO-009',
    placeTitle: 'Obsidian Rift',
    landmark: 'Place 9 · Twin Peaks',
    subtitle: 'Weave through multi-tier lava vaults, falling tiles, and fast conveyors.',
    theme: 'Volcano',
    difficulty: 'Hard',
    xPercent: 89,
    yPercent: 68,
  },
  {
    stage: 10,
    mapId: 'ZUBIO-010',
    placeTitle: 'Crown of Zubio',
    landmark: 'Place 10 · Finale Citadel',
    subtitle: 'The grand finale palace uniting every mechanic before the twin crown flag.',
    theme: 'Cosmic',
    difficulty: 'Insane',
    xPercent: 94,
    yPercent: 28,
  },
];

export function isZubioMapId(mapId?: string): boolean {
  return Boolean(mapId && /^ZUBIO-\d{3}$/.test(mapId));
}

export function getZubioStageNumber(mapId?: string): number | null {
  if (!mapId) return null;
  const match = mapId.match(/^ZUBIO-(\d{3})$/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 1 && num <= ZUBIO_TOTAL_STAGES ? num : null;
}

export function getZubioProgress(mode: ZubioPlayMode = 'solo'): ZubioProgress {
  const key = mode === 'twin' ? TWIN_PROGRESS_KEY : SOLO_PROGRESS_KEY;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { clearedStages: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.clearedStages === 'object' && parsed.clearedStages !== null) {
      return { clearedStages: parsed.clearedStages };
    }
  } catch {}
  return { clearedStages: {} };
}

export function getHighestUnlockedZubioStage(mode: ZubioPlayMode = 'solo'): number {
  const progress = getZubioProgress(mode);
  let highest = 1;
  for (let i = 1; i <= ZUBIO_TOTAL_STAGES; i++) {
    if (progress.clearedStages[i]) {
      highest = Math.min(ZUBIO_TOTAL_STAGES, i + 1);
    } else {
      break;
    }
  }
  return highest;
}

export function isZubioStageUnlocked(stageNum: number, mode: ZubioPlayMode = 'solo'): boolean {
  if (stageNum <= 1) return true;
  const progress = getZubioProgress(mode);
  return Boolean(progress.clearedStages[stageNum - 1]);
}

export function markZubioStageCleared(
  mode: ZubioPlayMode,
  stageNum: number,
  clearTimeMs: number
): ZubioProgress {
  const key = mode === 'twin' ? TWIN_PROGRESS_KEY : SOLO_PROGRESS_KEY;
  const prev = getZubioProgress(mode);
  const existing = prev.clearedStages[stageNum];
  const bestTimeMs =
    existing && existing.bestTimeMs > 0
      ? Math.min(existing.bestTimeMs, Math.max(100, Math.round(clearTimeMs)))
      : Math.max(100, Math.round(clearTimeMs));
  const next: ZubioProgress = {
    clearedStages: {
      ...prev.clearedStages,
      [stageNum]: {
        bestTimeMs,
        clearedAt: existing?.clearedAt || new Date().toISOString(),
      },
    },
  };
  try {
    localStorage.setItem(key, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('cag_zubio_progress_updated', { detail: { mode } }));
  } catch {}
  return next;
}

function makeMap(
  meta: ZubioWorldNodeMeta,
  elements: LevelElement[],
  verifiedTimeMs: number
): GameMap {
  return {
    id: meta.mapId,
    title: `${meta.stage}. ${meta.placeTitle}`,
    description: meta.subtitle,
    authorName: 'Zubio',
    authorId: 'zubio',
    verified: true,
    verifiedTimeMs,
    playCount: 0,
    clearCount: 0,
    likesCount: 0,
    difficulty: meta.difficulty,
    theme: meta.theme,
    createdAt: '2026-12-11T00:00:00.000Z',
    elements,
  };
}

function buildZubioStage1(): GameMap {
  const meta = ZUBIO_WORLD_NODES[0];
  return makeMap(
    meta,
    [
      { id: 'z1_spawn', type: 'spawn', x: 70, y: 380, width: 32, height: 32 },
      { id: 'z1_g1', type: 'grass', x: 30, y: 440, width: 380, height: 180 },
      { id: 'z1_tree1', type: 'tree', x: 140, y: 340, width: 56, height: 100 },
      { id: 'z1_c1', type: 'coin', x: 240, y: 390, width: 24, height: 24 },
      { id: 'z1_c2', type: 'coin', x: 290, y: 390, width: 24, height: 24 },
      { id: 'z1_p1', type: 'platform', x: 450, y: 390, width: 140, height: 24 },
      { id: 'z1_c3', type: 'coin', x: 508, y: 345, width: 24, height: 24 },
      { id: 'z1_g2', type: 'grass', x: 640, y: 440, width: 340, height: 180 },
      { id: 'z1_bush', type: 'bush', x: 710, y: 404, width: 48, height: 36 },
      { id: 'z1_sp1', type: 'spring', x: 860, y: 408, width: 32, height: 32 },
      { id: 'z1_cp1', type: 'checkpoint', x: 760, y: 380, width: 32, height: 60 },
      { id: 'z1_g3', type: 'grass', x: 960, y: 300, width: 260, height: 320 },
      { id: 'z1_star1', type: 'starcoin', x: 1045, y: 245, width: 28, height: 28 },
      { id: 'z1_p2', type: 'platform', x: 1270, y: 340, width: 130, height: 24 },
      { id: 'z1_g4', type: 'grass', x: 1450, y: 400, width: 320, height: 220 },
      { id: 'z1_flag', type: 'flag', x: 1660, y: 320, width: 40, height: 80 },
    ],
    14500
  );
}

function buildZubioStage2(): GameMap {
  const meta = ZUBIO_WORLD_NODES[1];
  return makeMap(
    meta,
    [
      { id: 'z2_spawn', type: 'spawn', x: 70, y: 380, width: 32, height: 32 },
      { id: 'z2_g1', type: 'grass', x: 20, y: 440, width: 240, height: 180 },
      { id: 'z2_water1', type: 'water', x: 260, y: 500, width: 920, height: 120 },
      { id: 'z2_s1', type: 'stone', x: 320, y: 430, width: 120, height: 90 },
      { id: 'z2_c1', type: 'coin', x: 368, y: 380, width: 24, height: 24 },
      { id: 'z2_s2', type: 'stone', x: 520, y: 380, width: 120, height: 140 },
      { id: 'z2_sp1', type: 'spring', x: 564, y: 348, width: 32, height: 32 },
      { id: 'z2_p1', type: 'platform', x: 690, y: 260, width: 140, height: 24 },
      { id: 'z2_star1', type: 'starcoin', x: 746, y: 210, width: 28, height: 28 },
      { id: 'z2_s3', type: 'stone', x: 890, y: 360, width: 160, height: 160 },
      { id: 'z2_cp1', type: 'checkpoint', x: 954, y: 300, width: 32, height: 60 },
      { id: 'z2_p2', type: 'movingplatform', x: 1120, y: 340, width: 110, height: 24, moveAxis: 'horizontal', moveRange: 100, moveSpeed: 2.2 },
      { id: 'z2_g2', type: 'grass', x: 1320, y: 380, width: 260, height: 240 },
      { id: 'z2_spk1', type: 'spike', x: 1420, y: 348, width: 48, height: 32, spikeDir: 'up' },
      { id: 'z2_g3', type: 'grass', x: 1630, y: 380, width: 280, height: 240 },
      { id: 'z2_flag', type: 'flag', x: 1800, y: 300, width: 40, height: 80 },
    ],
    18200
  );
}

function buildZubioStage3(): GameMap {
  const meta = ZUBIO_WORLD_NODES[2];
  return makeMap(
    meta,
    [
      { id: 'z3_spawn', type: 'spawn', x: 70, y: 380, width: 32, height: 32 },
      { id: 'z3_g1', type: 'ground', x: 20, y: 440, width: 260, height: 180 },
      { id: 'z3_ceil1', type: 'stone', x: 20, y: 100, width: 1960, height: 60 },
      { id: 'z3_lan1', type: 'lantern', x: 180, y: 396, width: 24, height: 44 },
      { id: 'z3_p1', type: 'platform', x: 340, y: 390, width: 120, height: 24 },
      { id: 'z3_p2', type: 'platform', x: 520, y: 340, width: 120, height: 24 },
      { id: 'z3_c1', type: 'coin', x: 568, y: 292, width: 24, height: 24 },
      { id: 'z3_g2', type: 'ground', x: 700, y: 420, width: 320, height: 200 },
      { id: 'z3_hop1', type: 'hopper', x: 840, y: 384, width: 32, height: 36, patrolRange: 90 },
      { id: 'z3_cp1', type: 'checkpoint', x: 960, y: 360, width: 32, height: 60 },
      { id: 'z3_mp1', type: 'movingplatform', x: 1080, y: 370, width: 120, height: 24, moveAxis: 'vertical', moveRange: 80, moveSpeed: 2.3 },
      { id: 'z3_g3', type: 'ground', x: 1260, y: 310, width: 220, height: 310 },
      { id: 'z3_star1', type: 'starcoin', x: 1356, y: 254, width: 28, height: 28 },
      { id: 'z3_p3', type: 'platform', x: 1540, y: 340, width: 130, height: 24 },
      { id: 'z3_g4', type: 'ground', x: 1730, y: 390, width: 260, height: 230 },
      { id: 'z3_flag', type: 'flag', x: 1880, y: 310, width: 40, height: 80 },
    ],
    20500
  );
}

function buildZubioStage4(): GameMap {
  const meta = ZUBIO_WORLD_NODES[3];
  return makeMap(
    meta,
    [
      { id: 'z4_spawn', type: 'spawn', x: 70, y: 420, width: 32, height: 32 },
      { id: 'z4_g1', type: 'grass', x: 20, y: 480, width: 240, height: 160 },
      { id: 'z4_cpad1', type: 'cloudpad', x: 310, y: 450, width: 110, height: 28 },
      { id: 'z4_c1', type: 'coin', x: 353, y: 375, width: 24, height: 24 },
      { id: 'z4_cpad2', type: 'cloudpad', x: 480, y: 370, width: 110, height: 28 },
      { id: 'z4_cpad3', type: 'cloudpad', x: 660, y: 310, width: 110, height: 28 },
      { id: 'z4_g2', type: 'grass', x: 840, y: 340, width: 260, height: 300 },
      { id: 'z4_cp1', type: 'checkpoint', x: 920, y: 280, width: 32, height: 60 },
      { id: 'z4_wind1', type: 'windfan', x: 1160, y: 430, width: 48, height: 48, windDir: 'up', windRange: 250, windStrength: 1.3 },
      { id: 'z4_p1', type: 'platform', x: 1130, y: 478, width: 110, height: 24 },
      { id: 'z4_star1', type: 'starcoin', x: 1170, y: 245, width: 28, height: 28 },
      { id: 'z4_cpad4', type: 'cloudpad', x: 1320, y: 320, width: 110, height: 28 },
      { id: 'z4_p2', type: 'platform', x: 1500, y: 290, width: 130, height: 24 },
      { id: 'z4_g3', type: 'grass', x: 1690, y: 330, width: 280, height: 290 },
      { id: 'z4_flag', type: 'flag', x: 1860, y: 250, width: 40, height: 80 },
    ],
    22000
  );
}

function buildZubioStage5(): GameMap {
  const meta = ZUBIO_WORLD_NODES[4];
  return makeMap(
    meta,
    [
      { id: 'z5_spawn', type: 'spawn', x: 70, y: 380, width: 32, height: 32 },
      { id: 'z5_g1', type: 'metal', x: 20, y: 440, width: 340, height: 180 },
      { id: 'z5_bp1', type: 'boostpad', x: 240, y: 416, width: 70, height: 24, boostDir: 'right' },
      { id: 'z5_p1', type: 'glassblock', x: 430, y: 400, width: 140, height: 28 },
      { id: 'z5_c1', type: 'coin', x: 488, y: 350, width: 24, height: 24 },
      { id: 'z5_p2', type: 'glassblock', x: 640, y: 350, width: 140, height: 28 },
      { id: 'z5_g2', type: 'metal', x: 840, y: 380, width: 320, height: 240 },
      { id: 'z5_cp1', type: 'checkpoint', x: 900, y: 320, width: 32, height: 60 },
      { id: 'z5_spk1', type: 'spike', x: 1000, y: 348, width: 64, height: 32, spikeDir: 'up' },
      { id: 'z5_dr1', type: 'dashring', x: 1230, y: 320, width: 44, height: 44 },
      { id: 'z5_star1', type: 'starcoin', x: 1320, y: 290, width: 28, height: 28 },
      { id: 'z5_g3', type: 'metal', x: 1410, y: 360, width: 280, height: 260 },
      { id: 'z5_fly1', type: 'flyer', x: 1530, y: 250, width: 32, height: 32, patrolRange: 90 },
      { id: 'z5_g4', type: 'metal', x: 1750, y: 340, width: 280, height: 280 },
      { id: 'z5_flag', type: 'flag', x: 1920, y: 260, width: 40, height: 80 },
    ],
    24100
  );
}

function buildZubioStage6(): GameMap {
  const meta = ZUBIO_WORLD_NODES[5];
  return makeMap(
    meta,
    [
      { id: 'z6_spawn', type: 'spawn', x: 70, y: 380, width: 32, height: 32 },
      { id: 'z6_g1', type: 'stone', x: 20, y: 440, width: 240, height: 180 },
      { id: 'z6_lava', type: 'lava', x: 260, y: 520, width: 1400, height: 120 },
      { id: 'z6_p1', type: 'stone', x: 320, y: 420, width: 110, height: 40 },
      { id: 'z6_sp1', type: 'spring', x: 359, y: 388, width: 32, height: 32 },
      { id: 'z6_p2', type: 'platform', x: 490, y: 290, width: 130, height: 24 },
      { id: 'z6_c1', type: 'coin', x: 543, y: 240, width: 24, height: 24 },
      { id: 'z6_p3', type: 'stone', x: 690, y: 360, width: 150, height: 60 },
      { id: 'z6_cp1', type: 'checkpoint', x: 749, y: 300, width: 32, height: 60 },
      { id: 'z6_mp1', type: 'movingplatform', x: 920, y: 350, width: 110, height: 24, moveAxis: 'horizontal', moveRange: 110, moveSpeed: 2.6 },
      { id: 'z6_p4', type: 'stone', x: 1160, y: 340, width: 140, height: 60 },
      { id: 'z6_star1', type: 'starcoin', x: 1216, y: 282, width: 28, height: 28 },
      { id: 'z6_p5', type: 'fallingplatform', x: 1370, y: 320, width: 110, height: 24, fallDelayMs: 650, respawnDelayMs: 2200 },
      { id: 'z6_p6', type: 'fallingplatform', x: 1540, y: 300, width: 110, height: 24, fallDelayMs: 650, respawnDelayMs: 2200 },
      { id: 'z6_g2', type: 'stone', x: 1710, y: 320, width: 280, height: 300 },
      { id: 'z6_flag', type: 'flag', x: 1870, y: 240, width: 40, height: 80 },
    ],
    26400
  );
}

function buildZubioStage7(): GameMap {
  const meta = ZUBIO_WORLD_NODES[6];
  return makeMap(
    meta,
    [
      { id: 'z7_spawn', type: 'spawn', x: 70, y: 420, width: 32, height: 32 },
      { id: 'z7_g1', type: 'girder', x: 20, y: 480, width: 260, height: 140 },
      { id: 'z7_sp1', type: 'spring', x: 220, y: 448, width: 32, height: 32 },
      { id: 'z7_p1', type: 'platform', x: 340, y: 340, width: 130, height: 24 },
      { id: 'z7_dr1', type: 'dashring', x: 540, y: 290, width: 44, height: 44 },
      { id: 'z7_p2', type: 'metal', x: 640, y: 320, width: 220, height: 100 },
      { id: 'z7_cp1', type: 'checkpoint', x: 730, y: 260, width: 32, height: 60 },
      { id: 'z7_mp1', type: 'movingplatform', x: 920, y: 320, width: 110, height: 24, moveAxis: 'vertical', moveRange: 100, moveSpeed: 2.7 },
      { id: 'z7_p3', type: 'platform', x: 1100, y: 240, width: 140, height: 24 },
      { id: 'z7_star1', type: 'starcoin', x: 1156, y: 186, width: 28, height: 28 },
      { id: 'z7_dr2', type: 'dashring', x: 1320, y: 220, width: 44, height: 44 },
      { id: 'z7_p4', type: 'metal', x: 1430, y: 280, width: 200, height: 80 },
      { id: 'z7_tur1', type: 'turret', x: 1560, y: 244, width: 32, height: 36, fireIntervalMs: 2300 },
      { id: 'z7_g2', type: 'girder', x: 1710, y: 300, width: 300, height: 320 },
      { id: 'z7_flag', type: 'flag', x: 1880, y: 220, width: 40, height: 80 },
    ],
    27900
  );
}

function buildZubioStage8(): GameMap {
  const meta = ZUBIO_WORLD_NODES[7];
  return makeMap(
    meta,
    [
      { id: 'z8_spawn', type: 'spawn', x: 70, y: 380, width: 32, height: 32 },
      { id: 'z8_g1', type: 'glassblock', x: 20, y: 440, width: 260, height: 180 },
      { id: 'z8_sh1', type: 'shieldorb', x: 210, y: 394, width: 28, height: 28 },
      { id: 'z8_cpad1', type: 'cloudpad', x: 340, y: 400, width: 105, height: 28 },
      { id: 'z8_p1', type: 'platform', x: 510, y: 330, width: 140, height: 24 },
      { id: 'z8_spk1', type: 'spikeball', x: 690, y: 290, width: 34, height: 34 },
      { id: 'z8_g2', type: 'glassblock', x: 770, y: 340, width: 260, height: 260 },
      { id: 'z8_ch1', type: 'chaser', x: 920, y: 304, width: 32, height: 36, chaseSpeed: 2.1 },
      { id: 'z8_cp1', type: 'checkpoint', x: 830, y: 280, width: 32, height: 60 },
      { id: 'z8_dr1', type: 'dashring', x: 1100, y: 290, width: 44, height: 44 },
      { id: 'z8_star1', type: 'starcoin', x: 1200, y: 255, width: 28, height: 28 },
      { id: 'z8_mp1', type: 'movingplatform', x: 1260, y: 320, width: 120, height: 24, moveAxis: 'horizontal', moveRange: 100, moveSpeed: 2.8 },
      { id: 'z8_cpad2', type: 'cloudpad', x: 1490, y: 310, width: 105, height: 28 },
      { id: 'z8_g3', type: 'glassblock', x: 1680, y: 290, width: 290, height: 330 },
      { id: 'z8_flag', type: 'flag', x: 1860, y: 210, width: 40, height: 80 },
    ],
    29500
  );
}

function buildZubioStage9(): GameMap {
  const meta = ZUBIO_WORLD_NODES[8];
  return makeMap(
    meta,
    [
      { id: 'z9_spawn', type: 'spawn', x: 70, y: 380, width: 32, height: 32 },
      { id: 'z9_g1', type: 'brick', x: 20, y: 440, width: 260, height: 180 },
      { id: 'z9_lava', type: 'lava', x: 280, y: 530, width: 1520, height: 110 },
      { id: 'z9_conv1', type: 'conveyor', x: 330, y: 410, width: 160, height: 26, boostDir: 'right' },
      { id: 'z9_p1', type: 'fallingplatform', x: 550, y: 370, width: 110, height: 24, fallDelayMs: 550, respawnDelayMs: 2100 },
      { id: 'z9_sp1', type: 'spring', x: 720, y: 400, width: 32, height: 32 },
      { id: 'z9_s1', type: 'brick', x: 700, y: 432, width: 100, height: 100 },
      { id: 'z9_g2', type: 'brick', x: 860, y: 320, width: 260, height: 210 },
      { id: 'z9_cp1', type: 'checkpoint', x: 940, y: 260, width: 32, height: 60 },
      { id: 'z9_spk1', type: 'spike', x: 1020, y: 288, width: 48, height: 32, spikeDir: 'up' },
      { id: 'z9_dr1', type: 'dashring', x: 1190, y: 270, width: 44, height: 44 },
      { id: 'z9_p2', type: 'crumble', x: 1300, y: 300, width: 110, height: 26, fallDelayMs: 520, respawnDelayMs: 2000 },
      { id: 'z9_star1', type: 'starcoin', x: 1341, y: 244, width: 28, height: 28 },
      { id: 'z9_mp1', type: 'movingplatform', x: 1470, y: 300, width: 110, height: 24, moveAxis: 'vertical', moveRange: 85, moveSpeed: 2.9 },
      { id: 'z9_g3', type: 'brick', x: 1650, y: 280, width: 320, height: 340 },
      { id: 'z9_saw1', type: 'sawblade', x: 1755, y: 256, width: 36, height: 36 },
      { id: 'z9_flag', type: 'flag', x: 1875, y: 200, width: 40, height: 80 },
    ],
    31800
  );
}

function buildZubioStage10(): GameMap {
  const meta = ZUBIO_WORLD_NODES[9];
  return makeMap(
    meta,
    [
      { id: 'z10_spawn', type: 'spawn', x: 70, y: 400, width: 32, height: 32 },
      { id: 'z10_g1', type: 'stone', x: 20, y: 460, width: 260, height: 160 },
      { id: 'z10_bp1', type: 'boostpad', x: 190, y: 436, width: 70, height: 24, boostDir: 'right' },
      { id: 'z10_cpad1', type: 'cloudpad', x: 350, y: 410, width: 105, height: 28 },
      { id: 'z10_dr1', type: 'dashring', x: 520, y: 340, width: 44, height: 44 },
      { id: 'z10_p1', type: 'glassblock', x: 640, y: 360, width: 150, height: 28 },
      { id: 'z10_sh1', type: 'shieldorb', x: 700, y: 312, width: 28, height: 28 },
      { id: 'z10_g2', type: 'stone', x: 860, y: 340, width: 260, height: 280 },
      { id: 'z10_cp1', type: 'checkpoint', x: 920, y: 280, width: 32, height: 60 },
      { id: 'z10_hop1', type: 'hopper', x: 1030, y: 304, width: 32, height: 36, patrolRange: 80 },
      { id: 'z10_mp1', type: 'movingplatform', x: 1180, y: 320, width: 110, height: 24, moveAxis: 'horizontal', moveRange: 100, moveSpeed: 3.0 },
      { id: 'z10_dr2', type: 'dashring', x: 1410, y: 270, width: 44, height: 44 },
      { id: 'z10_p2', type: 'fallingplatform', x: 1520, y: 290, width: 110, height: 24, fallDelayMs: 550, respawnDelayMs: 2100 },
      { id: 'z10_star1', type: 'starcoin', x: 1561, y: 236, width: 28, height: 28 },
      { id: 'z10_sp1', type: 'spring', x: 1700, y: 348, width: 32, height: 32 },
      { id: 'z10_s2', type: 'stone', x: 1680, y: 380, width: 80, height: 240 },
      { id: 'z10_g3', type: 'stone', x: 1830, y: 240, width: 320, height: 380 },
      { id: 'z10_spk1', type: 'spike', x: 1915, y: 208, width: 48, height: 32, spikeDir: 'up' },
      { id: 'z10_flag', type: 'flag', x: 2050, y: 160, width: 40, height: 80 },
    ],
    35200
  );
}

const BUILT_ZUBIO_STAGES: GameMap[] = [
  buildZubioStage1(),
  buildZubioStage2(),
  buildZubioStage3(),
  buildZubioStage4(),
  buildZubioStage5(),
  buildZubioStage6(),
  buildZubioStage7(),
  buildZubioStage8(),
  buildZubioStage9(),
  buildZubioStage10(),
];

export function getZubioStages(): GameMap[] {
  return BUILT_ZUBIO_STAGES;
}

export function getZubioStageByNumber(stageNum: number): GameMap {
  const safe = Math.max(1, Math.min(ZUBIO_TOTAL_STAGES, Math.floor(stageNum)));
  return BUILT_ZUBIO_STAGES[safe - 1];
}
