import { DifficultyType, GameMap, LevelElement } from '../types';
import { RetroBossVariant } from './retroStyleRenderer';

export const RETRO_TOTAL_LEVELS = 25;
export const RETRO_WORLDS_COUNT = 5;
export const RETRO_STAGES_PER_WORLD = 5;
const PROGRESS_STORAGE_KEY = 'cag_retro_progress_v1';

export interface RetroLevelClearEntry {
  bestTimeMs: number;
  bestStarCoins: number;
  clearedAt: string;
}

export interface RetroProgress {
  clearedLevels: Record<number, RetroLevelClearEntry>;
}

export interface RetroWorldInfo {
  world: number;
  title: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
  bossName: string;
  bossVariant: RetroBossVariant;
  bossDesc: string;
}

export const RETRO_WORLDS: RetroWorldInfo[] = [
  {
    world: 1,
    title: 'Pixel Plains',
    subtitle: 'Classic handheld meadows, spring towers & hidden coin alcoves',
    startLevel: 1,
    endLevel: 5,
    bossName: 'King Blobby',
    bossVariant: 'slime_king',
    bossDesc: 'Giant crowned pixel slime that launches shockwave droplets on impact.',
  },
  {
    world: 2,
    title: 'Dot-Matrix Caverns',
    subtitle: 'Underground shrink tunnels, portal shortcuts & crumbling stone bridges',
    startLevel: 6,
    endLevel: 10,
    bossName: 'Quarry Titan',
    bossVariant: 'cave_golem',
    bossDesc: 'Armored stone golem that charges across the cavern and hurls boulders.',
  },
  {
    world: 3,
    title: 'Circuit Fortress',
    subtitle: 'Conveyor lines, switch bridges, locked gates & turret corridors',
    startLevel: 11,
    endLevel: 15,
    bossName: 'Circuit Tank',
    bossVariant: 'circuit_tank',
    bossDesc: 'Armored tread cruiser firing twin pixel laser bursts across the deck.',
  },
  {
    world: 4,
    title: 'Cartridge Skyway',
    subtitle: 'Cloud trampolines, dash rings, wind lifts & ceiling gravity flips',
    startLevel: 16,
    endLevel: 20,
    bossName: 'Nimbus Wraith',
    bossVariant: 'nimbus_wraith',
    bossDesc: 'Hovering winged phantom swooping overhead with 3-way plasma volleys.',
  },
  {
    world: 5,
    title: 'Monochrome Citadel',
    subtitle: 'Extended endgame gauntlets combining pipes, portals & dual checkpoints',
    startLevel: 21,
    endLevel: 25,
    bossName: 'Cartridge Overlord',
    bossVariant: 'cartridge_overlord',
    bossDesc: 'Multi-phase pixel ruler with sky-slam leaps and Phase 2 overdrive fan shots.',
  },
];

export function isRetroMapId(mapId?: string): boolean {
  return Boolean(mapId && /^RETRO-\d{3}$/.test(mapId));
}

export function getRetroLevelNumber(mapId?: string): number | null {
  if (!mapId) return null;
  const match = mapId.match(/^RETRO-(\d{3})$/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 1 && num <= RETRO_TOTAL_LEVELS ? num : null;
}

export function getRetroStageCode(levelNum: number): string {
  const safe = Math.max(1, Math.min(RETRO_TOTAL_LEVELS, Math.floor(levelNum)));
  const world = Math.floor((safe - 1) / RETRO_STAGES_PER_WORLD) + 1;
  const stage = ((safe - 1) % RETRO_STAGES_PER_WORLD) + 1;
  return `${world}-${stage}`;
}

export function getRetroWorldForLevel(levelNum: number): RetroWorldInfo {
  const idx = Math.min(
    RETRO_WORLDS.length - 1,
    Math.max(0, Math.floor((levelNum - 1) / RETRO_STAGES_PER_WORLD))
  );
  return RETRO_WORLDS[idx];
}

export function getRetroProgress(): RetroProgress {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return { clearedLevels: {} };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.clearedLevels === 'object' && parsed.clearedLevels !== null) {
      return { clearedLevels: parsed.clearedLevels };
    }
  } catch {}
  return { clearedLevels: {} };
}

export function markRetroLevelCleared(
  levelNum: number,
  clearTimeMs: number,
  starCoinsCollected = 0
): RetroProgress {
  const prev = getRetroProgress();
  const existing = prev.clearedLevels[levelNum];
  const bestTimeMs =
    existing && existing.bestTimeMs > 0
      ? Math.min(existing.bestTimeMs, Math.max(1, clearTimeMs))
      : Math.max(1, clearTimeMs);
  const bestStarCoins = Math.max(
    existing?.bestStarCoins ?? 0,
    Math.min(3, Math.max(0, starCoinsCollected))
  );
  const next: RetroProgress = {
    clearedLevels: {
      ...prev.clearedLevels,
      [levelNum]: {
        bestTimeMs,
        bestStarCoins,
        clearedAt: new Date().toISOString(),
      },
    },
  };
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('cag_retro_progress_updated'));
  } catch {}
  return next;
}

function seededRandom(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function getDifficultyForLevel(level: number): DifficultyType {
  if (level <= 5) return 'Easy';
  if (level <= 13) return 'Normal';
  if (level <= 20) return 'Hard';
  return 'Insane';
}

const RETRO_STAGE_NAMES = [
  'Green Pixel Start',
  'Brick Alley',
  'Spring Alcove',
  'Crate & Cloud',
  'Boss: King Blobby',
  'Cavern Descent',
  'Shrink Water Tunnel',
  'Crumble Shaft',
  'Portal A-B Deep',
  'Boss: Quarry Titan',
  'Conveyor Works',
  'Switch Gate Keep',
  'Laser Timing Deck',
  'Submerged Canal',
  'Boss: Circuit Tank',
  'Skyway Launch',
  'Dash Ring Cloud',
  'Gravity Ceiling',
  'Phantom Spire',
  'Boss: Nimbus Wraith',
  'Citadel Crossing',
  'Pipe & Portal Loop',
  'Twin Shrink Vault',
  'Final Guard Tower',
  'Finale: Cartridge Overlord',
];

type RetroChunkKind =
  | 'meadow_run'
  | 'secret_spring_alcove'
  | 'crate_puzzle_wall'
  | 'chaser_bridge'
  | 'hopper_step'
  | 'water_shrink_tunnel'
  | 'portal_warp_room'
  | 'crumble_chasm'
  | 'spike_corridor'
  | 'slime_tower'
  | 'conveyor_sprint'
  | 'switch_gate_bridge'
  | 'key_treasure_door'
  | 'turret_bunker'
  | 'laser_corridor'
  | 'cloud_skyway'
  | 'dash_ring_gauntlet'
  | 'wind_updraft_shaft'
  | 'gravity_flip_hall'
  | 'bumper_pinball'
  | 'moving_elevator_pair'
  | 'sawblade_bridge'
  | 'trapdoor_drop'
  | 'pipe_crossing'
  | 'dragon_egg_nest';

function getChunkPoolForWorld(world: number): RetroChunkKind[] {
  switch (world) {
    case 1:
      return [
        'meadow_run',
        'secret_spring_alcove',
        'crate_puzzle_wall',
        'chaser_bridge',
        'hopper_step',
        'cloud_skyway',
        'bumper_pinball',
      ];
    case 2:
      return [
        'water_shrink_tunnel',
        'portal_warp_room',
        'crumble_chasm',
        'spike_corridor',
        'slime_tower',
        'moving_elevator_pair',
        'secret_spring_alcove',
      ];
    case 3:
      return [
        'conveyor_sprint',
        'switch_gate_bridge',
        'key_treasure_door',
        'turret_bunker',
        'laser_corridor',
        'water_shrink_tunnel',
        'crate_puzzle_wall',
      ];
    case 4:
      return [
        'cloud_skyway',
        'dash_ring_gauntlet',
        'wind_updraft_shaft',
        'gravity_flip_hall',
        'bumper_pinball',
        'trapdoor_drop',
        'dragon_egg_nest',
      ];
    default:
      return [
        'pipe_crossing',
        'portal_warp_room',
        'water_shrink_tunnel',
        'sawblade_bridge',
        'gravity_flip_hall',
        'dash_ring_gauntlet',
        'laser_corridor',
        'turret_bunker',
        'switch_gate_bridge',
      ];
  }
}

function buildRetroLevelElements(level: number): LevelElement[] {
  const rand = seededRandom(level * 265443 + 8191);
  const worldInfo = getRetroWorldForLevel(level);
  const stageInWorld = ((level - 1) % RETRO_STAGES_PER_WORLD) + 1;
  const isBossLevel = stageInWorld === RETRO_STAGES_PER_WORLD;
  const stageCode = getRetroStageCode(level);

  const elements: LevelElement[] = [];
  let idSeq = 1;
  const rid = (prefix: string) => `rt_${level}_${prefix}_${idSeq++}`;

  const clampY = (y: number) => Math.max(210, Math.min(485, y));
  let curY = 440;
  let cursorX = 40;

  // Starting plaza with retro marker & bonus chest on every world opener
  const startW = 260;
  elements.push({ id: rid('start_g'), type: 'grass', x: cursorX, y: curY, width: startW, height: 190 });
  elements.push({ id: 'spawn', type: 'spawn', x: cursorX + 44, y: curY - 40, width: 32, height: 32 });
  elements.push({
    id: rid('stage_sign'),
    type: 'text',
    x: cursorX + 104,
    y: curY - 76,
    width: 140,
    height: 24,
    text: `STAGE ${stageCode}`,
    color: '#0f380f',
    fontSize: 14,
  });
  elements.push({ id: rid('signpost'), type: 'signpost', x: cursorX + 122, y: curY - 44, width: 34, height: 44 });
  if (stageInWorld === 1) {
    elements.push({ id: rid('start_chest'), type: 'chest', x: cursorX + 190, y: curY - 34, width: 36, height: 34, chestCoins: 5 });
  }
  cursorX += startW;

  // Longer handheld levels: 9-13 chunks on regular stages, 7 chunks + epic Boss Arena on x-5 stages!
  const chunkCount = isBossLevel ? 7 : 10 + Math.min(4, Math.floor(level / 6));
  const cp1Idx = Math.floor(chunkCount / 3);
  const cp2Idx = Math.floor((chunkCount * 2) / 3);
  const pool = getChunkPoolForWorld(worldInfo.world);

  // Place 3 Star Coins distributed cleanly across the level
  const starChunkIndices = new Set<number>([
    Math.max(1, Math.floor(chunkCount * 0.25)),
    Math.max(2, Math.floor(chunkCount * 0.55)),
    Math.max(3, chunkCount - 1),
  ]);
  let starIndexCounter = 1;

  for (let c = 0; c < chunkCount; c++) {
    // Showcase signature world mechanics on early chunks
    let mech: RetroChunkKind;
    if (level === 7 && c === 1) {
      mech = 'water_shrink_tunnel';
    } else if (level === 9 && c === 1) {
      mech = 'portal_warp_room';
    } else if (c === 0) {
      mech = pool[(level - 1) % pool.length];
    } else {
      mech = pool[Math.floor(rand() * pool.length)];
    }

    if (!isBossLevel && (c === cp1Idx || c === cp2Idx)) {
      elements.push({ id: rid('cp_base'), type: 'grass', x: cursorX + 36, y: curY, width: 132, height: 190 });
      elements.push({ id: rid('cp'), type: 'checkpoint', x: cursorX + 86, y: curY - 56, width: 32, height: 56 });
      cursorX += 168;
    }

    const dropStarCoin = starChunkIndices.has(c);

    if (mech === 'meadow_run') {
      const gap = 82 + Math.floor(rand() * 28);
      const nextY = clampY(curY + (rand() > 0.5 ? -34 : 26));
      elements.push({ id: rid('m_spk'), type: 'spike', x: cursorX + 10, y: curY + 76, width: Math.max(48, gap - 20), height: 24, spikeDir: 'up' });
      elements.push({ id: rid('m_pit'), type: 'ground', x: cursorX, y: curY + 100, width: gap, height: 120 });
      elements.push({ id: rid('m_c1'), type: 'coin', x: cursorX + gap * 0.5 - 12, y: Math.min(curY, nextY) - 48, width: 24, height: 24 });
      cursorX += gap;

      const landW = 240;
      elements.push({ id: rid('m_land'), type: 'grass', x: cursorX, y: nextY, width: landW, height: 210 });
      elements.push({ id: rid('m_hi'), type: 'platform', x: cursorX + 70, y: nextY - 82, width: 100, height: 22 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 104, y: nextY - 122, width: 32, height: 32, starIndex: starIndexCounter++ });
      } else {
        elements.push({ id: rid('m_c2'), type: 'coin', x: cursorX + 108, y: nextY - 118, width: 24, height: 24 });
      }
      curY = nextY;
      cursorX += landW;
    } else if (mech === 'secret_spring_alcove') {
      elements.push({ id: rid('sa_g1'), type: 'stone', x: cursorX + 42, y: curY, width: 160, height: 200 });
      elements.push({ id: rid('sa_sp'), type: 'spring', x: cursorX + 102, y: curY - 32, width: 34, height: 32 });
      const topY = clampY(curY - 134);
      elements.push({ id: rid('sa_sky'), type: 'platform', x: cursorX + 190, y: topY, width: 170, height: 22 });
      elements.push({ id: rid('sa_chest'), type: 'chest', x: cursorX + 224, y: topY - 34, width: 36, height: 34, chestCoins: 4 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 298, y: topY - 40, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      const lowY = clampY(curY);
      elements.push({ id: rid('sa_g2'), type: 'grass', x: cursorX + 240, y: lowY, width: 210, height: 210 });
      elements.push({ id: rid('sa_c'), type: 'coin', x: cursorX + 332, y: lowY - 38, width: 24, height: 24 });
      curY = lowY;
      cursorX += 450;
    } else if (mech === 'crate_puzzle_wall') {
      const w = 360;
      elements.push({ id: rid('cp_g'), type: 'grass', x: cursorX + 40, y: curY, width: w, height: 200 });
      elements.push({ id: rid('cp_crate'), type: 'crate', x: cursorX + 108, y: curY - 36, width: 36, height: 36, crateRespawn: true });
      elements.push({ id: rid('cp_wall'), type: 'brick', x: cursorX + 248, y: curY - 96, width: 44, height: 96 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 254, y: curY - 140, width: 32, height: 32, starIndex: starIndexCounter++ });
      } else {
        elements.push({ id: rid('cp_c'), type: 'coin', x: cursorX + 258, y: curY - 134, width: 24, height: 24 });
      }
      cursorX += 40 + w;
    } else if (mech === 'chaser_bridge') {
      const w = 360;
      elements.push({ id: rid('cb_g'), type: 'grass', x: cursorX + 44, y: curY, width: w, height: 200 });
      elements.push({ id: rid('cb_p'), type: 'platform', x: cursorX + 150, y: curY - 76, width: 112, height: 22 });
      elements.push({ id: rid('cb_ch'), type: 'chaser', x: cursorX + 220, y: curY - 30, width: 30, height: 30, patrolRange: 120, chaseSpeed: 2.1 + worldInfo.world * 0.2 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 190, y: curY - 118, width: 32, height: 32, starIndex: starIndexCounter++ });
      } else {
        elements.push({ id: rid('cb_c'), type: 'coin', x: cursorX + 194, y: curY - 114, width: 24, height: 24 });
      }
      cursorX += 44 + w;
    } else if (mech === 'hopper_step') {
      const w = 340;
      elements.push({ id: rid('hs_g'), type: 'grass', x: cursorX + 44, y: curY, width: w, height: 200 });
      elements.push({ id: rid('hs_h'), type: 'hopper', x: cursorX + 200, y: curY - 30, width: 30, height: 30, patrolRange: 110 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 196, y: curY - 112, width: 32, height: 32, starIndex: starIndexCounter++ });
      } else {
        elements.push({ id: rid('hs_c'), type: 'coin', x: cursorX + 200, y: curY - 102, width: 24, height: 24 });
      }
      cursorX += 44 + w;
    } else if (mech === 'water_shrink_tunnel') {
      // Showcase water crouch-shrink! A pool with a low ceiling tunnel (22px clearance) + an upper platform shortcut
      const poolW = 330;
      const poolY = clampY(curY - 10);
      elements.push({ id: rid('wt_g1'), type: 'stone', x: cursorX + 40, y: poolY, width: 92, height: 220 });
      elements.push({ id: rid('wt_floor'), type: 'stone', x: cursorX + 132, y: poolY + 96, width: poolW, height: 130 });
      elements.push({ id: rid('wt_zone'), type: 'water', x: cursorX + 132, y: poolY + 6, width: poolW, height: 90 });
      // Low submerged barrier leaving 24px gap underneath (requires crouch-shrink in water!)
      elements.push({ id: rid('wt_gate'), type: 'brick', x: cursorX + 258, y: poolY - 6, width: 64, height: 78 });
      // Star coin / bonus inside the shrink tunnel
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 274, y: poolY + 64, width: 32, height: 32, starIndex: starIndexCounter++ });
      } else {
        elements.push({ id: rid('wt_c1'), type: 'coin', x: cursorX + 278, y: poolY + 68, width: 24, height: 24 });
      }
      elements.push({ id: rid('wt_hint'), type: 'text', x: cursorX + 148, y: poolY - 34, width: 150, height: 20, text: 'CROUCH IN WATER', color: '#0f380f', fontSize: 11 });
      elements.push({ id: rid('wt_g2'), type: 'grass', x: cursorX + 132 + poolW, y: poolY, width: 140, height: 220 });
      curY = poolY;
      cursorX += 132 + poolW + 140;
    } else if (mech === 'portal_warp_room') {
      const ch = c % 2 === 0 ? 'A' : 'B';
      elements.push({ id: rid('pw_g1'), type: 'stone', x: cursorX + 44, y: curY, width: 180, height: 200 });
      elements.push({ id: rid('pw_in'), type: 'portal', x: cursorX + 162, y: curY - 64, width: 38, height: 64, portalChannel: ch });
      elements.push({ id: rid('pw_wall'), type: 'brick', x: cursorX + 240, y: curY - 190, width: 42, height: 220 });
      const exitY = clampY(curY - 36);
      elements.push({ id: rid('pw_g2'), type: 'grass', x: cursorX + 310, y: exitY, width: 220, height: 240 });
      elements.push({ id: rid('pw_out'), type: 'portal', x: cursorX + 340, y: exitY - 64, width: 38, height: 64, portalChannel: ch });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 440, y: exitY - 46, width: 32, height: 32, starIndex: starIndexCounter++ });
      } else {
        elements.push({ id: rid('pw_c'), type: 'coin', x: cursorX + 444, y: exitY - 40, width: 24, height: 24 });
      }
      curY = exitY;
      cursorX += 530;
    } else if (mech === 'crumble_chasm') {
      elements.push({ id: rid('cc_1'), type: 'crumble', x: cursorX + 58, y: curY - 6, width: 88, height: 22 });
      elements.push({ id: rid('cc_2'), type: 'crumble', x: cursorX + 198, y: curY - 26, width: 88, height: 22 });
      elements.push({ id: rid('cc_3'), type: 'crumble', x: cursorX + 338, y: curY - 14, width: 88, height: 22 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 226, y: curY - 72, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('cc_g'), type: 'grass', x: cursorX + 478, y: curY, width: 170, height: 200 });
      cursorX += 648;
    } else if (mech === 'spike_corridor') {
      const w = 310;
      elements.push({ id: rid('sk_f'), type: 'stone', x: cursorX + 44, y: curY, width: w, height: 200 });
      elements.push({ id: rid('sk_roof'), type: 'stone', x: cursorX + 94, y: curY - 134, width: 210, height: 32 });
      elements.push({ id: rid('sk_dn'), type: 'spike', x: cursorX + 114, y: curY - 102, width: 160, height: 24, spikeDir: 'down' });
      elements.push({ id: rid('sk_up'), type: 'spike', x: cursorX + 178, y: curY - 24, width: 48, height: 24, spikeDir: 'up' });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 292, y: curY - 46, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      cursorX += 44 + w;
    } else if (mech === 'slime_tower') {
      elements.push({ id: rid('sl_pad'), type: 'slime', x: cursorX + 52, y: curY, width: 130, height: 34 });
      const hiY = clampY(curY - 82);
      elements.push({ id: rid('sl_plat'), type: 'platform', x: cursorX + 236, y: hiY, width: 118, height: 22 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 278, y: hiY - 44, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('sl_g'), type: 'grass', x: cursorX + 408, y: curY, width: 160, height: 200 });
      cursorX += 568;
    } else if (mech === 'conveyor_sprint') {
      elements.push({ id: rid('cv_1'), type: 'conveyor', x: cursorX + 48, y: curY, width: 180, height: 28, boostDir: 'right' });
      elements.push({ id: rid('cv_2'), type: 'conveyor', x: cursorX + 276, y: curY, width: 160, height: 28, boostDir: 'left' });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 236, y: curY - 76, width: 32, height: 32, starIndex: starIndexCounter++ });
      } else {
        elements.push({ id: rid('cv_c'), type: 'coin', x: cursorX + 240, y: curY - 68, width: 24, height: 24 });
      }
      elements.push({ id: rid('cv_g'), type: 'grass', x: cursorX + 486, y: curY, width: 160, height: 200 });
      cursorX += 646;
    } else if (mech === 'switch_gate_bridge') {
      elements.push({ id: rid('sg_g1'), type: 'stone', x: cursorX + 44, y: curY, width: 160, height: 200 });
      elements.push({ id: rid('sg_sw'), type: 'switchblock', x: cursorX + 128, y: curY - 22, width: 36, height: 22, switchColor: 'red' });
      elements.push({ id: rid('sg_br'), type: 'bridgeblock', x: cursorX + 230, y: curY, width: 160, height: 24, switchColor: 'red', bridgeDefaultOpen: true });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 294, y: curY - 58, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('sg_g2'), type: 'grass', x: cursorX + 416, y: curY, width: 160, height: 200 });
      cursorX += 576;
    } else if (mech === 'key_treasure_door') {
      elements.push({ id: rid('kd_g'), type: 'stone', x: cursorX + 42, y: curY, width: 340, height: 200 });
      elements.push({ id: rid('kd_p'), type: 'platform', x: cursorX + 110, y: curY - 78, width: 100, height: 22 });
      elements.push({ id: rid('kd_k'), type: 'key', x: cursorX + 146, y: curY - 116, width: 28, height: 28, keyColor: 'gold' });
      elements.push({ id: rid('kd_top'), type: 'stone', x: cursorX + 286, y: curY - 180, width: 64, height: 84 });
      elements.push({ id: rid('kd_door'), type: 'lockeddoor', x: cursorX + 302, y: curY - 96, width: 32, height: 96, keyColor: 'gold' });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 216, y: curY - 122, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      cursorX += 382;
    } else if (mech === 'turret_bunker') {
      elements.push({ id: rid('tb_g'), type: 'stone', x: cursorX + 44, y: curY, width: 360, height: 200 });
      elements.push({ id: rid('tb_p'), type: 'platform', x: cursorX + 132, y: curY - 76, width: 112, height: 22 });
      elements.push({ id: rid('tb_tu'), type: 'turret', x: cursorX + 324, y: curY - 34, width: 32, height: 34, fireIntervalMs: 1750 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 172, y: curY - 118, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      cursorX += 404;
    } else if (mech === 'laser_corridor') {
      elements.push({ id: rid('lc_g'), type: 'metal', x: cursorX + 44, y: curY, width: 310, height: 200 });
      elements.push({ id: rid('lc_top'), type: 'metal', x: cursorX + 180, y: curY - 152, width: 48, height: 32 });
      elements.push({ id: rid('lc_lz'), type: 'laserbeam', x: cursorX + 186, y: curY - 120, width: 36, height: 120 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 266, y: curY - 56, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      cursorX += 354;
    } else if (mech === 'cloud_skyway') {
      elements.push({ id: rid('cs_1'), type: 'cloudpad', x: cursorX + 62, y: curY - 10, width: 90, height: 26 });
      elements.push({ id: rid('cs_2'), type: 'cloudpad', x: cursorX + 210, y: curY - 56, width: 90, height: 26 });
      elements.push({ id: rid('cs_3'), type: 'cloudpad', x: cursorX + 356, y: curY - 96, width: 90, height: 26 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 386, y: curY - 148, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      const nextY = clampY(curY - 40);
      elements.push({ id: rid('cs_g'), type: 'grass', x: cursorX + 498, y: nextY, width: 170, height: 240 });
      curY = nextY;
      cursorX += 668;
    } else if (mech === 'dash_ring_gauntlet') {
      elements.push({ id: rid('dr_g1'), type: 'grass', x: cursorX + 42, y: curY, width: 120, height: 200 });
      elements.push({ id: rid('dr_1'), type: 'dashring', x: cursorX + 216, y: curY - 56, width: 42, height: 42, boostDir: 'right' });
      elements.push({ id: rid('dr_2'), type: 'dashring', x: cursorX + 368, y: curY - 68, width: 42, height: 42, boostDir: 'right' });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 292, y: curY - 92, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('dr_g2'), type: 'grass', x: cursorX + 480, y: curY, width: 160, height: 200 });
      cursorX += 640;
    } else if (mech === 'wind_updraft_shaft') {
      elements.push({ id: rid('wu_g1'), type: 'stone', x: cursorX + 42, y: curY + 24, width: 110, height: 190 });
      elements.push({ id: rid('wu_fan'), type: 'windfan', x: cursorX + 76, y: curY - 8, width: 44, height: 32, windDir: 'up', windRange: 215, windStrength: 124 });
      const topY = clampY(curY - 122);
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 82, y: topY - 44, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('wu_g2'), type: 'grass', x: cursorX + 214, y: topY, width: 180, height: 260 });
      curY = topY;
      cursorX += 394;
    } else if (mech === 'gravity_flip_hall') {
      elements.push({ id: rid('gf_g1'), type: 'stone', x: cursorX + 42, y: curY, width: 140, height: 200 });
      elements.push({ id: rid('gf_up'), type: 'gravityflip', x: cursorX + 118, y: curY - 38, width: 38, height: 38, flipDirection: 'up' });
      elements.push({ id: rid('gf_ceil'), type: 'stone', x: cursorX + 104, y: curY - 174, width: 270, height: 32 });
      elements.push({ id: rid('gf_dn'), type: 'gravityflip', x: cursorX + 306, y: curY - 142, width: 38, height: 38, flipDirection: 'down' });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 216, y: curY - 134, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('gf_g2'), type: 'grass', x: cursorX + 264, y: curY, width: 180, height: 200 });
      cursorX += 444;
    } else if (mech === 'bumper_pinball') {
      elements.push({ id: rid('bp_g1'), type: 'grass', x: cursorX + 40, y: curY, width: 120, height: 200 });
      elements.push({ id: rid('bp_1'), type: 'bumperorb', x: cursorX + 218, y: curY - 36, width: 42, height: 42 });
      elements.push({ id: rid('bp_2'), type: 'bumperorb', x: cursorX + 324, y: curY - 56, width: 42, height: 42 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 272, y: curY - 108, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('bp_g2'), type: 'grass', x: cursorX + 420, y: curY, width: 160, height: 200 });
      cursorX += 580;
    } else if (mech === 'moving_elevator_pair') {
      const targetY = clampY(curY - 64);
      elements.push({ id: rid('me_1'), type: 'movingplatform', x: cursorX + 110, y: curY - 18, width: 96, height: 22, moveAxis: 'horizontal', moveRange: 64, moveSpeed: 1.8 });
      elements.push({ id: rid('me_2'), type: 'movingplatform', x: cursorX + 286, y: targetY + 12, width: 96, height: 22, moveAxis: 'vertical', moveRange: 54, moveSpeed: 1.9 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 318, y: targetY - 64, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('me_g'), type: 'grass', x: cursorX + 438, y: targetY, width: 170, height: 240 });
      curY = targetY;
      cursorX += 608;
    } else if (mech === 'sawblade_bridge') {
      const w = 340;
      elements.push({ id: rid('sb_g'), type: 'stone', x: cursorX + 44, y: curY, width: w, height: 200 });
      elements.push({ id: rid('sb_1'), type: 'sawblade', x: cursorX + 210, y: curY - 22, width: 44, height: 44, moveAxis: 'horizontal', moveRange: 86, moveSpeed: 2.2 });
      elements.push({ id: rid('sb_p'), type: 'platform', x: cursorX + 168, y: curY - 82, width: 102, height: 20 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 202, y: curY - 124, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      cursorX += 44 + w;
    } else if (mech === 'trapdoor_drop') {
      elements.push({ id: rid('td_g1'), type: 'stone', x: cursorX + 44, y: curY, width: 120, height: 200 });
      elements.push({ id: rid('td_1'), type: 'trapdoor', x: cursorX + 186, y: curY, width: 96, height: 22 });
      elements.push({ id: rid('td_2'), type: 'trapdoor', x: cursorX + 306, y: curY - 16, width: 96, height: 22 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 244, y: curY - 64, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('td_g2'), type: 'grass', x: cursorX + 428, y: curY, width: 160, height: 200 });
      cursorX += 588;
    } else if (mech === 'pipe_crossing') {
      elements.push({ id: rid('gp_g1'), type: 'stone', x: cursorX + 42, y: curY, width: 120, height: 200 });
      elements.push({ id: rid('gp_1'), type: 'gravitypipe', x: cursorX + 172, y: curY, width: 150, height: 28 });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 230, y: curY - 52, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      elements.push({ id: rid('gp_g2'), type: 'grass', x: cursorX + 332, y: curY, width: 160, height: 200 });
      cursorX += 492;
    } else {
      // dragon_egg_nest
      elements.push({ id: rid('de_g'), type: 'grass', x: cursorX + 44, y: curY, width: 340, height: 200 });
      elements.push({ id: rid('de_p'), type: 'platform', x: cursorX + 128, y: curY - 78, width: 100, height: 22 });
      elements.push({ id: rid('de_egg'), type: 'dragonegg', x: cursorX + 266, y: curY - 44, width: 38, height: 44, dragonHatchSec: 3.2, dragonBreath: 'rock' });
      if (dropStarCoin) {
        elements.push({ id: rid('star'), type: 'starcoin', x: cursorX + 162, y: curY - 122, width: 32, height: 32, starIndex: starIndexCounter++ });
      }
      cursorX += 384;
    }
  }

  // Unique World Boss Arena every x-5 stage (1-5, 2-5, 3-5, 4-5, 5-5)
  if (isBossLevel) {
    const arenaY = clampY(curY);
    elements.push({ id: rid('boss_cp_g'), type: 'grass', x: cursorX + 40, y: arenaY, width: 140, height: 210 });
    elements.push({ id: rid('boss_cp'), type: 'checkpoint', x: cursorX + 94, y: arenaY - 56, width: 32, height: 56 });
    cursorX += 180;

    const arenaX = cursorX + 44;
    const arenaW = 540;
    elements.push({ id: rid('arena_floor'), type: 'stone', x: arenaX, y: arenaY, width: arenaW, height: 220 });
    elements.push({ id: rid('arena_l_step'), type: 'platform', x: arenaX + 54, y: arenaY - 76, width: 104, height: 22 });
    elements.push({ id: rid('arena_r_step'), type: 'platform', x: arenaX + arenaW - 158, y: arenaY - 76, width: 104, height: 22 });

    if (worldInfo.bossVariant === 'nimbus_wraith' || worldInfo.bossVariant === 'cartridge_overlord') {
      // Extra sky bounce pads & high platform to reach airborne / tall bosses cleanly
      elements.push({ id: rid('arena_spring_l'), type: 'spring', x: arenaX + 190, y: arenaY - 32, width: 32, height: 32 });
      elements.push({ id: rid('arena_spring_r'), type: 'spring', x: arenaX + arenaW - 222, y: arenaY - 32, width: 32, height: 32 });
      elements.push({ id: rid('arena_mid_high'), type: 'platform', x: arenaX + arenaW * 0.5 - 56, y: arenaY - 134, width: 112, height: 22 });
    } else if (worldInfo.world >= 2) {
      elements.push({ id: rid('arena_mid_spring'), type: 'spring', x: arenaX + arenaW * 0.5 - 16, y: arenaY - 32, width: 32, height: 32 });
    }

    // Treasure-key locked victory door at far edge of boss chamber
    elements.push({ id: rid('arena_wall_top'), type: 'stone', x: arenaX + arenaW - 44, y: arenaY - 230, width: 44, height: 134 });
    elements.push({ id: rid('arena_boss_door'), type: 'lockeddoor', x: arenaX + arenaW - 38, y: arenaY - 96, width: 32, height: 96, keyColor: 'treasure' });

    const bossSizes: Record<RetroBossVariant, { w: number; h: number; hp: number; spd: number; fire: number; offsetY: number }> = {
      slime_king: { w: 72, h: 64, hp: 120, spd: 2.3, fire: 2000, offsetY: 64 },
      cave_golem: { w: 74, h: 74, hp: 150, spd: 2.6, fire: 1850, offsetY: 74 },
      circuit_tank: { w: 82, h: 58, hp: 180, spd: 3.1, fire: 1650, offsetY: 58 },
      nimbus_wraith: { w: 68, h: 68, hp: 180, spd: 2.8, fire: 1600, offsetY: 132 },
      cartridge_overlord: { w: 82, h: 82, hp: 240, spd: 3.2, fire: 1450, offsetY: 82 },
    };
    const cfg = bossSizes[worldInfo.bossVariant];

    elements.push({
      id: rid('boss'),
      type: 'boss',
      x: arenaX + arenaW * 0.56,
      y: arenaY - cfg.offsetY,
      width: cfg.w,
      height: cfg.h,
      bossHp: cfg.hp,
      bossVariant: worldInfo.bossVariant,
      bossTitle: worldInfo.bossName,
      hasKey: true,
      chaseSpeed: cfg.spd,
      fireIntervalMs: cfg.fire,
      patrolRange: 210,
      detectionRange: 520,
    });

    cursorX = arenaX + arenaW;
    curY = arenaY;
  }

  // Final Victory Flag Pad
  const goalX = cursorX + 52;
  elements.push({ id: rid('end_g'), type: 'grass', x: goalX, y: curY, width: 230, height: 210 });
  if (isBossLevel) {
    elements.push({ id: rid('boss_chest'), type: 'chest', x: goalX + 42, y: curY - 34, width: 36, height: 34, chestCoins: 8 });
  }
  elements.push({ id: rid('flag'), type: 'flag', x: goalX + 132, y: curY - 80, width: 40, height: 80 });

  return elements;
}

const cachedRetroLevels: GameMap[] = [];

export function getRetroLevels(): GameMap[] {
  if (cachedRetroLevels.length === RETRO_TOTAL_LEVELS) {
    return cachedRetroLevels;
  }
  cachedRetroLevels.length = 0;
  for (let lvl = 1; lvl <= RETRO_TOTAL_LEVELS; lvl++) {
    const worldInfo = getRetroWorldForLevel(lvl);
    const stageCode = getRetroStageCode(lvl);
    const id = `RETRO-${String(lvl).padStart(3, '0')}`;
    const subtitle = RETRO_STAGE_NAMES[lvl - 1] || `Stage ${stageCode}`;
    const isBoss = lvl % RETRO_STAGES_PER_WORLD === 0;
    cachedRetroLevels.push({
      id,
      title: `Retro ${stageCode}: ${subtitle}`,
      description: isBoss
        ? `${worldInfo.title} Boss (${worldInfo.bossName}) — ${worldInfo.bossDesc}`
        : `${worldInfo.title} · Stage ${stageCode} in Cubio Retro.`,
      authorName: 'Cubio',
      authorId: 'cubio_official',
      verified: true,
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: getDifficultyForLevel(lvl),
      theme: 'Retro',
      gameMode: 'classic',
      createdAt: '2026-12-07T00:00:00.000Z',
      elements: buildRetroLevelElements(lvl),
    });
  }
  return cachedRetroLevels;
}

export function getRetroMapByLevel(levelNum: number): GameMap | null {
  if (levelNum < 1 || levelNum > RETRO_TOTAL_LEVELS) return null;
  const levels = getRetroLevels();
  return levels[levelNum - 1] || null;
}
