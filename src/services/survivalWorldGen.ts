export const CHUNK_WIDTH = 16;
export const WORLD_HEIGHT = 110;
export const SEA_LEVEL = 40;
export const BLOCK_SIZE = 36;
export const DAY_CYCLE_SECONDS = 1200; // 10 minutes day + 10 minutes night = 20 minutes full cycle

export type SurvivalBiomeId =
  | 'grassland'
  | 'beach'
  | 'ocean'
  | 'desert'
  | 'tundra'
  | 'jungle'
  | 'highlands'
  | 'mesa'
  | 'cherry_blossom'
  | 'bamboo_grove'
  | 'swamp'
  | 'volcano'
  | 'fungal_wilds'
  | 'glacial_peaks';

export type SurvivalBlockId =
  | 'air'
  | 'water'
  | 'grass'
  | 'dirt'
  | 'sand'
  | 'cactus'
  | 'snow'
  | 'ice'
  | 'jungle_grass'
  | 'stone'
  | 'wood'
  | 'leaves'
  | 'palm_wood'
  | 'palm_leaves'
  | 'coral'
  | 'moss_stone'
  | 'glow_shroom'
  | 'obsidian'
  | 'planks'
  | 'glass'
  | 'brick'
  | 'coal_ore'
  | 'iron_ore'
  | 'gold_ore'
  | 'crystal_ore'
  | 'ruby_ore'
  | 'torch'
  | 'crafter'
  | 'cooker'
  | 'bed'
  | 'ladder'
  | 'door'
  | 'door_open'
  | 'fence'
  | 'window_pane'
  | 'stone_slab'
  | 'crystal_lamp'
  | 'campfire'
  | 'iron_block'
  | 'gold_block'
  | 'crystal_block'
  | 'bookshelf'
  | 'crate'
  | 'sandstone'
  | 'snow_brick'
  | 'mossy_brick'
  | 'blossom_grass'
  | 'cherry_wood'
  | 'cherry_leaves'
  | 'bamboo'
  | 'mud'
  | 'swamp_wood'
  | 'swamp_leaves'
  | 'basalt'
  | 'ash_sand'
  | 'magma_stone'
  | 'mycelium'
  | 'shroom_stem'
  | 'shroom_cap'
  | 'packed_ice';

export type SurvivalRuleKey =
  | 'pvp'
  | 'nightmobs'
  | 'keepinventory'
  | 'fastmine'
  | 'daylightcycle';

export type SurvivalRules = Record<SurvivalRuleKey, boolean>;

export const DEFAULT_SURVIVAL_RULES: SurvivalRules = {
  pvp: false,
  nightmobs: true,
  keepinventory: false,
  fastmine: false,
  daylightcycle: true,
};

export interface SurvivalChunk {
  chunkX: number;
  biome: SurvivalBiomeId;
  blocks: SurvivalBlockId[][];
  visible: boolean;
  paused: boolean;
  lastVisibleAt: number;
}

export type SurvivalMobKind =
  | 'stalker'
  | 'wraith'
  | 'frost_brute'
  | 'shadow_slime'
  | 'cave_bat'
  | 'magma_golem'
  | 'spore_crawler'
  | 'dune_scorpion'
  | 'marsh_lurker'
  | 'bamboo_spirit'
  | 'petal_phantom'
  | 'ice_elemental'
  | 'abyss_reaper';

export interface SurvivalMob {
  id: string;
  kind: SurvivalMobKind;
  name: string;
  biome: SurvivalBiomeId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  faceRight: boolean;
  hitFlashUntil?: number;
  underground?: boolean;
}

export interface SurvivalMobMoveProfile {
  width: number;
  height: number;
  speed: number;
  flying?: boolean;
  hopper?: boolean;
}

export const MOB_KIND_PROFILES: Record<SurvivalMobKind, SurvivalMobMoveProfile> = {
  stalker: { width: 28, height: 30, speed: 104 },
  wraith: { width: 28, height: 30, speed: 108, flying: true },
  frost_brute: { width: 32, height: 32, speed: 82 },
  shadow_slime: { width: 28, height: 24, speed: 116, hopper: true },
  cave_bat: { width: 26, height: 20, speed: 132, flying: true },
  magma_golem: { width: 34, height: 34, speed: 76 },
  spore_crawler: { width: 28, height: 26, speed: 116, hopper: true },
  dune_scorpion: { width: 30, height: 24, speed: 122 },
  marsh_lurker: { width: 30, height: 28, speed: 106 },
  bamboo_spirit: { width: 26, height: 28, speed: 114, flying: true },
  petal_phantom: { width: 26, height: 28, speed: 120, flying: true },
  ice_elemental: { width: 30, height: 30, speed: 98, flying: true },
  abyss_reaper: { width: 32, height: 34, speed: 112, flying: true },
};

interface MobSpawnEntry {
  kind: SurvivalMobKind;
  name: string;
  hp: number;
  dmg: number;
  weight?: number;
}

const BIOME_MOB_POOLS: Record<SurvivalBiomeId, MobSpawnEntry[]> = {
  grassland: [
    { kind: 'stalker', name: 'Night Stalker', hp: 45, dmg: 12, weight: 3 },
    { kind: 'shadow_slime', name: 'Dusk Slime', hp: 38, dmg: 10, weight: 2 },
    { kind: 'cave_bat', name: 'Dusk Bat', hp: 32, dmg: 9, weight: 1 },
  ],
  beach: [
    { kind: 'wraith', name: 'Tide Wraith', hp: 42, dmg: 11, weight: 2 },
    { kind: 'marsh_lurker', name: 'Reef Lurker', hp: 50, dmg: 13, weight: 2 },
  ],
  ocean: [
    { kind: 'marsh_lurker', name: 'Abyss Lurker', hp: 54, dmg: 13, weight: 3 },
    { kind: 'shadow_slime', name: 'Abyss Slime', hp: 44, dmg: 12, weight: 2 },
  ],
  desert: [
    { kind: 'dune_scorpion', name: 'Dune Scorpion', hp: 54, dmg: 15, weight: 3 },
    { kind: 'wraith', name: 'Sand Wraith', hp: 48, dmg: 14, weight: 2 },
  ],
  tundra: [
    { kind: 'frost_brute', name: 'Frost Brute', hp: 72, dmg: 16, weight: 3 },
    { kind: 'ice_elemental', name: 'Rime Elemental', hp: 62, dmg: 15, weight: 2 },
  ],
  jungle: [
    { kind: 'shadow_slime', name: 'Shadow Slime', hp: 42, dmg: 11, weight: 2 },
    { kind: 'bamboo_spirit', name: 'Canopy Spirit', hp: 48, dmg: 13, weight: 2 },
    { kind: 'stalker', name: 'Vine Stalker', hp: 50, dmg: 13, weight: 1 },
  ],
  highlands: [
    { kind: 'stalker', name: 'Crystal Stalker', hp: 65, dmg: 15, weight: 2 },
    { kind: 'cave_bat', name: 'Highland Bat', hp: 38, dmg: 12, weight: 2 },
    { kind: 'wraith', name: 'Aether Wraith', hp: 56, dmg: 14, weight: 1 },
  ],
  mesa: [
    { kind: 'dune_scorpion', name: 'Canyon Scorpion', hp: 58, dmg: 15, weight: 3 },
    { kind: 'wraith', name: 'Canyon Wraith', hp: 54, dmg: 14, weight: 2 },
  ],
  cherry_blossom: [
    { kind: 'petal_phantom', name: 'Petal Phantom', hp: 46, dmg: 12, weight: 3 },
    { kind: 'bamboo_spirit', name: 'Sakura Wisp', hp: 44, dmg: 11, weight: 2 },
  ],
  bamboo_grove: [
    { kind: 'bamboo_spirit', name: 'Jade Spirit', hp: 50, dmg: 13, weight: 3 },
    { kind: 'stalker', name: 'Grove Stalker', hp: 48, dmg: 13, weight: 2 },
  ],
  swamp: [
    { kind: 'marsh_lurker', name: 'Marsh Lurker', hp: 60, dmg: 14, weight: 3 },
    { kind: 'spore_crawler', name: 'Bog Crawler', hp: 46, dmg: 12, weight: 2 },
    { kind: 'shadow_slime', name: 'Mire Slime', hp: 44, dmg: 12, weight: 1 },
  ],
  volcano: [
    { kind: 'magma_golem', name: 'Magma Golem', hp: 92, dmg: 19, weight: 3 },
    { kind: 'wraith', name: 'Cinder Wraith', hp: 60, dmg: 16, weight: 2 },
  ],
  fungal_wilds: [
    { kind: 'spore_crawler', name: 'Spore Crawler', hp: 52, dmg: 13, weight: 3 },
    { kind: 'petal_phantom', name: 'Glow Spore Wisp', hp: 48, dmg: 13, weight: 1 },
    { kind: 'shadow_slime', name: 'Mycelial Slime', hp: 46, dmg: 12, weight: 1 },
  ],
  glacial_peaks: [
    { kind: 'ice_elemental', name: 'Glacier Elemental', hp: 78, dmg: 17, weight: 3 },
    { kind: 'frost_brute', name: 'Alpine Brute', hp: 84, dmg: 18, weight: 2 },
  ],
};

export function pickMobForSpawn(
  biome: SurvivalBiomeId,
  isUnderground: boolean,
  depthBelowSurface: number,
  roll: number = Math.random()
): { kind: SurvivalMobKind; name: string; hp: number; dmg: number } {
  if (isUnderground) {
    if (depthBelowSurface >= 20 && roll > 0.84) {
      return { kind: 'abyss_reaper', name: 'Abyss Reaper', hp: 115, dmg: 22 };
    }
    if (biome === 'volcano' && roll > 0.48) {
      return { kind: 'magma_golem', name: 'Deep Magma Golem', hp: 96, dmg: 20 };
    }
    if ((biome === 'glacial_peaks' || biome === 'tundra') && roll > 0.55) {
      return { kind: 'ice_elemental', name: 'Cavern Ice Elemental', hp: 74, dmg: 17 };
    }
    if (biome === 'fungal_wilds' && roll > 0.45) {
      return { kind: 'spore_crawler', name: 'Cavern Spore Crawler', hp: 54, dmg: 14 };
    }
    if (roll < 0.42) {
      return { kind: 'cave_bat', name: 'Cavern Bat', hp: 36, dmg: 11 };
    }
    if (roll < 0.65) {
      return { kind: 'spore_crawler', name: 'Deep Crawler', hp: 50, dmg: 13 };
    }
  }

  const pool = BIOME_MOB_POOLS[biome] || BIOME_MOB_POOLS.grassland;
  const totalWeight = pool.reduce((sum, entry) => sum + (entry.weight ?? 1), 0);
  let target = (roll % 1) * totalWeight;
  let picked = pool[0];
  for (const entry of pool) {
    target -= entry.weight ?? 1;
    if (target <= 0) {
      picked = entry;
      break;
    }
  }
  return {
    kind: picked.kind,
    name: isUnderground ? `Cave ${picked.name}` : picked.name,
    hp: picked.hp,
    dmg: picked.dmg,
  };
}

export function getMobDefeatReward(
  kind: SurvivalMobKind
): { coins: number; items: Array<{ item: string; count: number }> } {
  const items: Array<{ item: string; count: number }> = [];
  let coins = 5;

  switch (kind) {
    case 'abyss_reaper':
      coins = 18;
      items.push({ item: 'crystal', count: 1 });
      if (Math.random() < 0.6) items.push({ item: 'ruby', count: 1 });
      break;
    case 'magma_golem':
      coins = 10;
      items.push({ item: 'magma_stone', count: 2 });
      if (Math.random() < 0.45) items.push({ item: 'ruby', count: 1 });
      else if (Math.random() < 0.7) items.push({ item: 'coal', count: 2 });
      break;
    case 'ice_elemental':
      coins = 8;
      items.push({ item: 'packed_ice', count: 2 });
      if (Math.random() < 0.35) items.push({ item: 'crystal', count: 1 });
      break;
    case 'frost_brute':
      coins = 8;
      items.push({ item: 'raw_meat', count: 1 });
      items.push({ item: 'ice', count: 2 });
      break;
    case 'spore_crawler':
      coins = 6;
      items.push({ item: 'glow_shroom', count: 2 });
      if (Math.random() < 0.35) items.push({ item: 'shroom_cap', count: 1 });
      break;
    case 'cave_bat':
      coins = 4;
      if (Math.random() < 0.7) items.push({ item: 'coal', count: 1 });
      if (Math.random() < 0.25) items.push({ item: 'glow_shroom', count: 1 });
      break;
    case 'dune_scorpion':
      coins = 7;
      items.push({ item: 'raw_meat', count: 1 });
      if (Math.random() < 0.5) items.push({ item: 'sandstone', count: 2 });
      break;
    case 'marsh_lurker':
      coins = 7;
      items.push({ item: 'raw_fish', count: 1 });
      if (Math.random() < 0.4) items.push({ item: 'mud', count: 2 });
      break;
    case 'bamboo_spirit':
      coins = 6;
      items.push({ item: 'bamboo', count: 2 });
      if (Math.random() < 0.25) items.push({ item: 'crystal', count: 1 });
      break;
    case 'petal_phantom':
      coins = 6;
      items.push({ item: 'cherry_leaves', count: 2 });
      if (Math.random() < 0.3) items.push({ item: 'glow_shroom', count: 1 });
      break;
    default:
      items.push({ item: 'raw_meat', count: 1 });
      if (Math.random() < 0.65) items.push({ item: 'coal', count: 1 });
      break;
  }

  return { coins, items };
}

export interface SurvivalAnimal {
  id: string;
  kind: 'cow' | 'sheep' | 'chicken' | 'fish';
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  faceRight: boolean;
  herdId?: string;
  anchorX: number;
  aiTimer: number;
  hitFlashUntil?: number;
}

export interface SurvivalSavedPlayerState {
  x: number;
  y: number;
  faceRight: boolean;
  hp: number;
  food: number;
  respawnPoint?: { x: number; y: number } | null;
  updatedAt: number;
}

export const NON_SOLID_BLOCKS = new Set<SurvivalBlockId>([
  'air',
  'door_open',
  'water',
  'leaves',
  'palm_leaves',
  'cherry_leaves',
  'swamp_leaves',
  'bamboo',
  'shroom_stem',
  'coral',
  'glow_shroom',
  'torch',
  'bed',
  'ladder',
  'fence',
  'window_pane',
  'crystal_lamp',
  'campfire',
]);

export function isSolidBlockId(block: SurvivalBlockId): boolean {
  return !NON_SOLID_BLOCKS.has(block);
}

export const BIOME_LABELS: Record<
  SurvivalBiomeId,
  { name: string; skyTint: string; accent: string }
> = {
  grassland: { name: 'Glassland Meadows', skyTint: '#38bdf8', accent: '#65a30d' },
  beach: { name: 'Palm Cove Beach', skyTint: '#22d3ee', accent: '#f59e0b' },
  ocean: { name: 'Coral Lagoon', skyTint: '#0284c7', accent: '#38bdf8' },
  desert: { name: 'Amber Dunes', skyTint: '#fbbf24', accent: '#d97706' },
  tundra: { name: 'Frost Tundra', skyTint: '#bae6fd', accent: '#0284c7' },
  jungle: { name: 'Emerald Canopy', skyTint: '#34d399', accent: '#059669' },
  highlands: { name: 'Crystal Highlands', skyTint: '#818cf8', accent: '#6366f1' },
  mesa: { name: 'Sunset Canyon', skyTint: '#fb923c', accent: '#c2410c' },
  cherry_blossom: { name: 'Cherry Blossom Valley', skyTint: '#f9a8d4', accent: '#ec4899' },
  bamboo_grove: { name: 'Bamboo Sanctuary', skyTint: '#6ee7b7', accent: '#10b981' },
  swamp: { name: 'Misty Marshlands', skyTint: '#2dd4bf', accent: '#0f766e' },
  volcano: { name: 'Basalt Caldera', skyTint: '#f97316', accent: '#dc2626' },
  fungal_wilds: { name: 'Luminous Mycelia', skyTint: '#a78bfa', accent: '#c084fc' },
  glacial_peaks: { name: 'Alpine Glacier', skyTint: '#7dd3fc', accent: '#0ea5e9' },
};

function seededHash(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function seeded2D(seed: number, x: number, y: number): number {
  return seededHash(seed * 0.137 + x * 19.19 + y * 97.73);
}

const BIOME_LIST: SurvivalBiomeId[] = [
  'grassland',
  'beach',
  'ocean',
  'desert',
  'tundra',
  'jungle',
  'highlands',
  'mesa',
  'cherry_blossom',
  'bamboo_grove',
  'swamp',
  'volcano',
  'fungal_wilds',
  'glacial_peaks',
];

const BIOME_BASE_HEIGHT: Record<SurvivalBiomeId, number> = {
  grassland: 36,
  beach: 40,
  ocean: 48,
  desert: 38,
  tundra: 35,
  jungle: 35,
  highlands: 29,
  mesa: 33,
  cherry_blossom: 35,
  bamboo_grove: 36,
  swamp: 40,
  volcano: 31,
  fungal_wilds: 37,
  glacial_peaks: 25,
};

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function getBiomeForRegionIndex(seed: number, regionIdx: number): SurvivalBiomeId {
  if (regionIdx === 0) return 'grassland';
  if (regionIdx === 1) return 'beach';
  if (regionIdx === 2) return 'ocean';
  const idx = Math.floor(
    seededHash(seed * 0.71 + regionIdx * 43.17) * BIOME_LIST.length
  );
  return BIOME_LIST[Math.abs(idx) % BIOME_LIST.length];
}

export function getBiomeBlendAtWorldX(
  seed: number,
  worldX: number
): {
  primary: SurvivalBiomeId;
  secondary: SurvivalBiomeId;
  blend: number;
} {
  const REGION_SPAN = 52;
  const TRANSITION_WIDTH = 14;
  const scaled = worldX / REGION_SPAN;
  const regionA = Math.floor(scaled);
  const localT = scaled - regionA;
  const halfZone = TRANSITION_WIDTH / REGION_SPAN;

  const primary = getBiomeForRegionIndex(seed, regionA);
  const nextBiome = getBiomeForRegionIndex(seed, regionA + 1);
  const prevBiome = getBiomeForRegionIndex(seed, regionA - 1);

  if (localT > 1 - halfZone && nextBiome !== primary) {
    const t = (localT - (1 - halfZone)) / (halfZone * 2);
    return { primary, secondary: nextBiome, blend: smoothstep01(t) };
  }
  if (localT < halfZone && prevBiome !== primary) {
    const t = (halfZone - localT) / (halfZone * 2);
    return { primary, secondary: prevBiome, blend: smoothstep01(t) };
  }
  return { primary, secondary: primary, blend: 0 };
}

export function getBiomeForWorldX(seed: number, worldX: number): SurvivalBiomeId {
  const info = getBiomeBlendAtWorldX(seed, worldX);
  return info.blend >= 0.5 ? info.secondary : info.primary;
}

function parseHexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function getBlendedSkyColor(seed: number, worldX: number): string {
  const { primary, secondary, blend } = getBiomeBlendAtWorldX(seed, worldX);
  const [r1, g1, b1] = parseHexRgb(BIOME_LABELS[primary].skyTint);
  const [r2, g2, b2] = parseHexRgb(BIOME_LABELS[secondary].skyTint);
  const r = Math.round(r1 + (r2 - r1) * blend);
  const g = Math.round(g1 + (g2 - g1) * blend);
  const b = Math.round(b1 + (b2 - b1) * blend);
  return `rgb(${r}, ${g}, ${b})`;
}

export function getDepthDarkness(depthBelowSurface: number): number {
  if (depthBelowSurface <= 2) return 0;
  return Math.min(0.97, ((depthBelowSurface - 2) / 22) * 0.97);
}

export function getSurfaceHeight(
  seed: number,
  worldX: number,
  _biome?: SurvivalBiomeId
): number {
  const { primary, secondary, blend } = getBiomeBlendAtWorldX(seed, worldX);
  const h1 = BIOME_BASE_HEIGHT[primary];
  const h2 = BIOME_BASE_HEIGHT[secondary];
  const blendedOffset = h1 + (h2 - h1) * blend;

  const baseWave =
    Math.sin((worldX + (seed % 500)) * 0.065) * 2.6 +
    Math.cos((worldX - (seed % 300)) * 0.024) * 3.4;
  const h = Math.round(blendedOffset + baseWave);
  return Math.max(18, Math.min(54, h));
}

function isSurfaceCaveOrRavineCarve(
  seed: number,
  wx: number,
  y: number,
  surfaceY: number,
  isWaterColumn: boolean
): { carved: boolean; isDeepCavern: boolean } {
  const depth = y - surfaceY;
  if (y >= WORLD_HEIGHT - 3) return { carved: false, isDeepCavern: false };

  // 1. Dramatic surface-opening ravines (avoid underwater ocean columns)
  if (!isWaterColumn) {
    const ravSpan = 92;
    const ravRegion = Math.floor(wx / ravSpan);
    if (ravRegion !== 0 && seededHash(seed * 2.7 + ravRegion * 83.1) > 0.35) {
      const ravCenter =
        ravRegion * ravSpan + 25 + Math.floor(seededHash(seed + ravRegion * 13.7) * 42);
      const ravMaxDepth = 26 + Math.floor(seededHash(seed + ravRegion * 31.3) * 16);
      const wobble = Math.round(Math.sin(y * 0.24 + ravRegion) * 1.4);
      const distFromCenter = Math.abs(wx - (ravCenter + wobble));
      const halfWidth = depth < 6 ? 2.1 : depth < ravMaxDepth - 4 ? 1.8 : 1.1;
      if (depth >= 0 && depth <= ravMaxDepth && distFromCenter <= halfWidth) {
        return { carved: true, isDeepCavern: depth > 12 };
      }
    }
  }

  // 2. Winding surface cave entrances descending into underground caves
  if (!isWaterColumn) {
    const caveSpan = 64;
    const caveRegion = Math.floor(wx / caveSpan);
    if (seededHash(seed * 4.1 + caveRegion * 59.3) > 0.3) {
      const mouthX =
        caveRegion * caveSpan + 16 + Math.floor(seededHash(seed * 1.3 + caveRegion * 17) * 30);
      if (Math.abs(mouthX - 8) > 10) {
        const slopeDir = seededHash(seed + caveRegion * 29) > 0.5 ? 1 : -1;
        const expectedX = mouthX + slopeDir * depth * 0.85 + Math.sin(depth * 0.22) * 2.2;
        if (depth >= 0 && depth <= 34 && Math.abs(wx - expectedX) <= 1.85) {
          return { carved: true, isDeepCavern: depth > 10 };
        }
      }
    }
  }

  // 3. Winding deep underground tunnel & large cavern network
  if (depth >= 5) {
    const tunnelWave =
      Math.sin((wx + (seed % 199)) * 0.14 + Math.cos((y + (seed % 89)) * 0.18) * 1.7) *
      Math.cos((y + (seed % 113)) * 0.16);
    const bigChamber =
      Math.sin((wx - (seed % 211)) * 0.085) * Math.sin((y + (seed % 157)) * 0.115);

    if (tunnelWave > 0.58 || (depth >= 16 && bigChamber > 0.64)) {
      return { carved: true, isDeepCavern: true };
    }
  }

  return { carved: false, isDeepCavern: false };
}

export function generateSurvivalChunk(
  seed: number,
  chunkX: number,
  edits: Record<string, SurvivalBlockId>
): SurvivalChunk {
  const startX = chunkX * CHUNK_WIDTH;
  const centerBiome = getBiomeForWorldX(seed, startX + CHUNK_WIDTH / 2);
  const blocks: SurvivalBlockId[][] = [];

  for (let lx = 0; lx < CHUNK_WIDTH; lx++) {
    const wx = startX + lx;
    const blendInfo = getBiomeBlendAtWorldX(seed, wx);
    const mixRoll = seededHash(seed * 3.1 + wx * 17.7);
    const biome =
      mixRoll < blendInfo.blend ? blendInfo.secondary : blendInfo.primary;
    const surfaceY = getSurfaceHeight(seed, wx, biome);
    const isWaterColumn = surfaceY > SEA_LEVEL;
    const col: SurvivalBlockId[] = new Array(WORLD_HEIGHT).fill('air');

    if (isWaterColumn) {
      for (let wy = SEA_LEVEL; wy < surfaceY; wy++) {
        col[wy] = 'water';
      }
      if (
        (biome === 'ocean' || biome === 'beach') &&
        seededHash(seed * 5.7 + wx * 23.1) > 0.78 &&
        surfaceY - 1 >= SEA_LEVEL + 1
      ) {
        col[surfaceY - 1] = 'coral';
      }
    }

    for (let y = surfaceY; y < WORLD_HEIGHT; y++) {
      const depth = y - surfaceY;
      const carve = isSurfaceCaveOrRavineCarve(seed, wx, y, surfaceY, isWaterColumn);
      if (carve.carved) {
        col[y] = y >= WORLD_HEIGHT - 14 && depth >= 42 ? 'water' : 'air';
        continue;
      }

      if (depth === 0) {
        if (isWaterColumn || biome === 'desert' || biome === 'beach' || biome === 'ocean') {
          col[y] = biome === 'swamp' ? 'mud' : 'sand';
        } else if (biome === 'tundra') {
          col[y] = 'snow';
        } else if (biome === 'glacial_peaks') {
          col[y] = seededHash(seed + wx * 11.3) > 0.42 ? 'snow' : 'packed_ice';
        } else if (biome === 'jungle' || biome === 'bamboo_grove') {
          col[y] = 'jungle_grass';
        } else if (biome === 'cherry_blossom') {
          col[y] = 'blossom_grass';
        } else if (biome === 'swamp') {
          col[y] = 'mud';
        } else if (biome === 'volcano') {
          col[y] = seededHash(seed + wx * 9.7) > 0.35 ? 'ash_sand' : 'basalt';
        } else if (biome === 'fungal_wilds') {
          col[y] = 'mycelium';
        } else if (biome === 'highlands') {
          col[y] = 'stone';
        } else if (biome === 'mesa') {
          col[y] = 'sandstone';
        } else {
          col[y] = 'grass';
        }
      } else if (depth <= 3) {
        if (isWaterColumn || biome === 'desert' || biome === 'beach' || biome === 'ocean') {
          col[y] = biome === 'swamp' ? 'mud' : 'sand';
        } else if (biome === 'tundra') {
          col[y] = depth === 1 ? 'ice' : 'stone';
        } else if (biome === 'glacial_peaks') {
          col[y] = depth <= 2 ? 'packed_ice' : 'ice';
        } else if (biome === 'swamp') {
          col[y] = 'mud';
        } else if (biome === 'volcano') {
          col[y] = depth === 2 && seeded2D(seed + 4, wx, y) > 0.8 ? 'magma_stone' : 'basalt';
        } else if (biome === 'highlands') {
          col[y] = 'stone';
        } else if (biome === 'mesa') {
          col[y] = depth === 2 ? 'brick' : 'sandstone';
        } else {
          col[y] = 'dirt';
        }
      } else {
        const oreRoll = seeded2D(seed, wx, y);
        if (y >= WORLD_HEIGHT - 12 && oreRoll > 0.72) {
          col[y] = 'obsidian';
        } else if (biome === 'volcano' && depth >= 16 && oreRoll > 0.91 && oreRoll <= 0.945) {
          col[y] = 'magma_stone';
        } else if (
          (biome === 'volcano' ? depth >= 18 && oreRoll > 0.955 : depth >= 26 && oreRoll > 0.968)
        ) {
          col[y] = 'ruby_ore';
        } else if (
          (biome === 'glacial_peaks' || biome === 'highlands'
            ? depth >= 13 && oreRoll > 0.935
            : depth >= 18 && oreRoll > 0.95)
        ) {
          col[y] = 'crystal_ore';
        } else if (depth >= 13 && oreRoll > 0.93) {
          col[y] = 'gold_ore';
        } else if (depth >= 7 && oreRoll > 0.9) {
          col[y] = 'iron_ore';
        } else if (depth >= 4 && oreRoll > 0.875) {
          col[y] = 'coal_ore';
        } else if (depth >= 10 && oreRoll < 0.09) {
          col[y] = biome === 'volcano' ? 'basalt' : 'moss_stone';
        } else {
          col[y] = biome === 'volcano' && depth < 18 ? 'basalt' : 'stone';
        }
      }
    }

    for (let y = surfaceY + 8; y < WORLD_HEIGHT - 4; y++) {
      const shroomThreshold = biome === 'fungal_wilds' ? 0.84 : 0.91;
      if (
        col[y] === 'air' &&
        col[y + 1] !== 'air' &&
        col[y + 1] !== 'water' &&
        seeded2D(seed + 9, wx, y) > shroomThreshold
      ) {
        col[y] = 'glow_shroom';
      }
    }

    if (!isWaterColumn && col[surfaceY] !== 'air' && lx >= 2 && lx <= CHUNK_WIDTH - 3) {
      const treeRoll = seededHash(seed * 1.9 + wx * 31.7);
      if (biome === 'beach' && treeRoll > 0.87) {
        const trunkH = 4 + Math.floor(seededHash(wx * 5.3) * 2);
        for (let t = 1; t <= trunkH; t++) {
          if (surfaceY - t >= 4) col[surfaceY - t] = 'palm_wood';
        }
        const crownY = surfaceY - trunkH;
        if (crownY >= 3) {
          col[crownY - 1] = 'palm_leaves';
        }
      } else if (biome === 'desert' && treeRoll > 0.91) {
        const ch = 2 + Math.floor(seededHash(wx * 7.3) * 2);
        for (let t = 1; t <= ch; t++) {
          if (surfaceY - t >= 2) col[surfaceY - t] = 'cactus';
        }
      } else if (biome === 'bamboo_grove' && treeRoll > 0.56) {
        const bh = 4 + Math.floor(seededHash(wx * 8.1) * 4);
        for (let t = 1; t <= bh; t++) {
          if (surfaceY - t >= 2) col[surfaceY - t] = 'bamboo';
        }
      } else if (biome === 'cherry_blossom' && treeRoll > 0.85) {
        const trunkH = 4 + Math.floor(seededHash(wx * 6.7) * 2);
        for (let t = 1; t <= trunkH; t++) {
          if (surfaceY - t >= 4) col[surfaceY - t] = 'cherry_wood';
        }
        const crownY = surfaceY - trunkH;
        if (crownY >= 3) {
          col[crownY - 1] = 'cherry_leaves';
          col[crownY - 2] = 'cherry_leaves';
        }
      } else if (biome === 'swamp' && treeRoll > 0.86) {
        const trunkH = 4;
        for (let t = 1; t <= trunkH; t++) {
          if (surfaceY - t >= 4) col[surfaceY - t] = 'swamp_wood';
        }
        const crownY = surfaceY - trunkH;
        if (crownY >= 3) {
          col[crownY - 1] = 'swamp_leaves';
          col[crownY - 2] = 'swamp_leaves';
        }
      } else if (biome === 'swamp' && treeRoll > 0.72 && treeRoll <= 0.78) {
        if (surfaceY - 1 >= 2) col[surfaceY - 1] = 'glow_shroom';
      } else if (biome === 'fungal_wilds' && treeRoll > 0.84) {
        const stemH = 3 + Math.floor(seededHash(wx * 9.3) * 3);
        for (let t = 1; t <= stemH; t++) {
          if (surfaceY - t >= 4) col[surfaceY - t] = 'shroom_stem';
        }
        const capY = surfaceY - stemH - 1;
        if (capY >= 3) {
          col[capY] = 'shroom_cap';
        }
      } else if (biome === 'fungal_wilds' && treeRoll > 0.65 && treeRoll <= 0.78) {
        if (surfaceY - 1 >= 2) col[surfaceY - 1] = 'glow_shroom';
      } else if (biome === 'volcano' && treeRoll > 0.88) {
        const spireH = 2 + Math.floor(seededHash(wx * 4.7) * 3);
        for (let t = 1; t <= spireH; t++) {
          if (surfaceY - t >= 2) {
            col[surfaceY - t] = t === 1 && treeRoll > 0.94 ? 'magma_stone' : 'basalt';
          }
        }
      } else if (biome === 'glacial_peaks' && treeRoll > 0.88) {
        const spireH = 2 + Math.floor(seededHash(wx * 6.1) * 3);
        for (let t = 1; t <= spireH; t++) {
          if (surfaceY - t >= 2) col[surfaceY - t] = 'packed_ice';
        }
      } else if (
        (biome === 'grassland' || biome === 'jungle' || biome === 'tundra') &&
        treeRoll > (biome === 'jungle' ? 0.84 : 0.9)
      ) {
        const trunkH = biome === 'jungle' ? 5 : 4;
        for (let t = 1; t <= trunkH; t++) {
          if (surfaceY - t >= 4) col[surfaceY - t] = 'wood';
        }
        const crownY = surfaceY - trunkH;
        if (crownY >= 3) {
          col[crownY - 1] = 'leaves';
          col[crownY - 2] = 'leaves';
        }
      }
    }

    blocks.push(col);
  }

  for (let lx = 1; lx < CHUNK_WIDTH - 1; lx++) {
    for (let y = 3; y < WORLD_HEIGHT - 2; y++) {
      if (blocks[lx][y] === 'wood' && blocks[lx][y - 1] === 'leaves') {
        if (blocks[lx - 1][y] === 'air') blocks[lx - 1][y] = 'leaves';
        if (blocks[lx + 1][y] === 'air') blocks[lx + 1][y] = 'leaves';
        if (blocks[lx - 1][y - 1] === 'air') blocks[lx - 1][y - 1] = 'leaves';
        if (blocks[lx + 1][y - 1] === 'air') blocks[lx + 1][y - 1] = 'leaves';
      }
      if (blocks[lx][y] === 'cherry_wood' && blocks[lx][y - 1] === 'cherry_leaves') {
        if (blocks[lx - 1][y] === 'air') blocks[lx - 1][y] = 'cherry_leaves';
        if (blocks[lx + 1][y] === 'air') blocks[lx + 1][y] = 'cherry_leaves';
        if (blocks[lx - 1][y - 1] === 'air') blocks[lx - 1][y - 1] = 'cherry_leaves';
        if (blocks[lx + 1][y - 1] === 'air') blocks[lx + 1][y - 1] = 'cherry_leaves';
      }
      if (blocks[lx][y] === 'swamp_wood' && blocks[lx][y - 1] === 'swamp_leaves') {
        if (blocks[lx - 1][y] === 'air') blocks[lx - 1][y] = 'swamp_leaves';
        if (blocks[lx + 1][y] === 'air') blocks[lx + 1][y] = 'swamp_leaves';
        if (blocks[lx - 1][y - 1] === 'air') blocks[lx - 1][y - 1] = 'swamp_leaves';
        if (blocks[lx + 1][y - 1] === 'air') blocks[lx + 1][y - 1] = 'swamp_leaves';
        if (blocks[lx - 1][y + 1] === 'air') blocks[lx - 1][y + 1] = 'swamp_leaves';
        if (blocks[lx + 1][y + 1] === 'air') blocks[lx + 1][y + 1] = 'swamp_leaves';
      }
      if (blocks[lx][y] === 'shroom_stem' && blocks[lx][y - 1] === 'shroom_cap') {
        if (blocks[lx - 1][y - 1] === 'air') blocks[lx - 1][y - 1] = 'shroom_cap';
        if (blocks[lx + 1][y - 1] === 'air') blocks[lx + 1][y - 1] = 'shroom_cap';
      }
      if (blocks[lx][y] === 'palm_wood' && blocks[lx][y - 1] === 'palm_leaves') {
        if (blocks[lx - 1][y - 1] === 'air') blocks[lx - 1][y - 1] = 'palm_leaves';
        if (blocks[lx + 1][y - 1] === 'air') blocks[lx + 1][y - 1] = 'palm_leaves';
        if (lx - 2 >= 0 && blocks[lx - 2][y] === 'air') blocks[lx - 2][y] = 'palm_leaves';
        if (lx + 2 < CHUNK_WIDTH && blocks[lx + 2][y] === 'air') {
          blocks[lx + 2][y] = 'palm_leaves';
        }
      }
    }
  }

  for (let lx = 0; lx < CHUNK_WIDTH; lx++) {
    const wx = startX + lx;
    for (let y = 0; y < WORLD_HEIGHT; y++) {
      const edited = edits[`${wx},${y}`];
      if (edited) {
        blocks[lx][y] = edited;
      }
    }
  }

  return {
    chunkX,
    biome: centerBiome,
    blocks,
    visible: true,
    paused: false,
    lastVisibleAt: Date.now(),
  };
}
