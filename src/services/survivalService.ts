import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { AvatarConfig } from '../types';
import { getMyCreatorId, getCurrentUsername } from './mapStorage';
import { stripLocalSkinFromAvatar } from './avatarStyle';
import {
  BLOCK_SIZE,
  CHUNK_WIDTH,
  DAY_CYCLE_SECONDS,
  DEFAULT_SURVIVAL_RULES,
  SEA_LEVEL,
  WORLD_HEIGHT,
  BIOME_LABELS,
  NON_SOLID_BLOCKS,
  MOB_KIND_PROFILES,
  isSolidBlockId,
  getBiomeBlendAtWorldX,
  getBiomeForWorldX,
  getBlendedSkyColor,
  getDepthDarkness,
  getSurfaceHeight,
  generateSurvivalChunk,
  pickMobForSpawn,
  getMobDefeatReward,
  type SurvivalBiomeId,
  type SurvivalBlockId,
  type SurvivalRuleKey,
  type SurvivalRules,
  type SurvivalChunk,
  type SurvivalMob,
  type SurvivalMobKind,
  type SurvivalMobMoveProfile,
  type SurvivalAnimal,
  type SurvivalSavedPlayerState,
} from './survivalWorldGen';

export {
  BLOCK_SIZE,
  CHUNK_WIDTH,
  DAY_CYCLE_SECONDS,
  DEFAULT_SURVIVAL_RULES,
  SEA_LEVEL,
  WORLD_HEIGHT,
  BIOME_LABELS,
  NON_SOLID_BLOCKS,
  MOB_KIND_PROFILES,
  isSolidBlockId,
  getBiomeBlendAtWorldX,
  getBiomeForWorldX,
  getBlendedSkyColor,
  getDepthDarkness,
  getSurfaceHeight,
  generateSurvivalChunk,
  pickMobForSpawn,
  getMobDefeatReward,
  type SurvivalBiomeId,
  type SurvivalBlockId,
  type SurvivalRuleKey,
  type SurvivalRules,
  type SurvivalChunk,
  type SurvivalMob,
  type SurvivalMobKind,
  type SurvivalMobMoveProfile,
  type SurvivalAnimal,
  type SurvivalSavedPlayerState,
};

export type SurvivalItemId =
  | Exclude<SurvivalBlockId, 'air' | 'door_open' | 'water'>
  | 'stick'
  | 'coal'
  | 'iron_ingot'
  | 'gold_ingot'
  | 'crystal'
  | 'ruby'
  | 'raw_meat'
  | 'cooked_roast'
  | 'raw_fish'
  | 'cooked_fish'
  | 'wood_pickaxe'
  | 'stone_pickaxe'
  | 'iron_pickaxe'
  | 'gold_pickaxe'
  | 'crystal_pickaxe'
  | 'wood_sword'
  | 'stone_sword'
  | 'iron_sword'
  | 'gold_sword'
  | 'crystal_sword';

export const SURVIVAL_RULE_INFO: Record<
  SurvivalRuleKey,
  { label: string; description: string }
> = {
  pvp: {
    label: 'PvP Combat',
    description: 'Allow survivors to hit each other with weapons.',
  },
  nightmobs: {
    label: 'Night Bad Guys',
    description: 'Spawn hostile biome creatures during nighttime.',
  },
  keepinventory: {
    label: 'Keep Inventory',
    description: 'Keep all items in your bag if you are defeated.',
  },
  fastmine: {
    label: 'Fast Mine',
    description: 'Multiply mining speed for quick building.',
  },
  daylightcycle: {
    label: 'Daylight Cycle',
    description: 'Advance time automatically between day and night.',
  },
};

export interface SurvivalItemDef {
  id: SurvivalItemId;
  name: string;
  category: 'block' | 'material' | 'tool' | 'weapon' | 'food' | 'station';
  placeableBlock?: SurvivalBlockId;
  hardness?: number; // seconds with bare hand
  dropItem?: SurvivalItemId;
  dropCount?: number;
  pickaxePower?: number;
  attackDamage?: number;
  healAmount?: number;
  foodAmount?: number;
  fuelSeconds?: number;
  color: string;
  accentColor: string;
  glowColor?: string;
  lightRadius?: number;
  isSolid?: boolean;
}

export const SURVIVAL_ITEMS: Record<SurvivalItemId, SurvivalItemDef> = {
  grass: {
    id: 'grass',
    name: 'Grass Block',
    category: 'block',
    placeableBlock: 'grass',
    hardness: 0.55,
    dropItem: 'dirt',
    color: '#65a30d',
    accentColor: '#78350f',
    isSolid: true,
  },
  dirt: {
    id: 'dirt',
    name: 'Dirt Block',
    category: 'block',
    placeableBlock: 'dirt',
    hardness: 0.48,
    dropItem: 'dirt',
    color: '#92400e',
    accentColor: '#78350f',
    isSolid: true,
  },
  sand: {
    id: 'sand',
    name: 'Sand Cube',
    category: 'block',
    placeableBlock: 'sand',
    hardness: 0.45,
    dropItem: 'sand',
    color: '#fcd34d',
    accentColor: '#d97706',
    isSolid: true,
  },
  cactus: {
    id: 'cactus',
    name: 'Cactus Block',
    category: 'block',
    placeableBlock: 'cactus',
    hardness: 0.55,
    dropItem: 'cactus',
    color: '#16a34a',
    accentColor: '#14532d',
    isSolid: true,
  },
  snow: {
    id: 'snow',
    name: 'Snow Block',
    category: 'block',
    placeableBlock: 'snow',
    hardness: 0.42,
    dropItem: 'snow',
    color: '#f8fafc',
    accentColor: '#bae6fd',
    isSolid: true,
  },
  ice: {
    id: 'ice',
    name: 'Glacier Ice',
    category: 'block',
    placeableBlock: 'ice',
    hardness: 0.65,
    dropItem: 'ice',
    color: '#7dd3fc',
    accentColor: '#0284c7',
    glowColor: 'rgba(125,211,252,0.45)',
    isSolid: true,
  },
  jungle_grass: {
    id: 'jungle_grass',
    name: 'Jungle Turf',
    category: 'block',
    placeableBlock: 'jungle_grass',
    hardness: 0.55,
    dropItem: 'dirt',
    color: '#10b981',
    accentColor: '#065f46',
    isSolid: true,
  },
  stone: {
    id: 'stone',
    name: 'Stone Block',
    category: 'block',
    placeableBlock: 'stone',
    hardness: 1.25,
    dropItem: 'stone',
    color: '#94a3b8',
    accentColor: '#475569',
    isSolid: true,
  },
  wood: {
    id: 'wood',
    name: 'Timber Log',
    category: 'block',
    placeableBlock: 'wood',
    hardness: 0.85,
    dropItem: 'wood',
    fuelSeconds: 8,
    color: '#b45309',
    accentColor: '#78350f',
    isSolid: true,
  },
  leaves: {
    id: 'leaves',
    name: 'Canopy Leaves',
    category: 'block',
    placeableBlock: 'leaves',
    hardness: 0.3,
    dropItem: 'leaves',
    color: '#22c55e',
    accentColor: '#15803d',
    isSolid: false,
  },
  palm_wood: {
    id: 'palm_wood',
    name: 'Palm Trunk',
    category: 'block',
    placeableBlock: 'palm_wood',
    hardness: 0.78,
    dropItem: 'palm_wood',
    fuelSeconds: 8,
    color: '#ca8a04',
    accentColor: '#713f12',
    isSolid: true,
  },
  palm_leaves: {
    id: 'palm_leaves',
    name: 'Palm Fronds',
    category: 'block',
    placeableBlock: 'palm_leaves',
    hardness: 0.25,
    dropItem: 'palm_leaves',
    color: '#4ade80',
    accentColor: '#16a34a',
    isSolid: false,
  },
  coral: {
    id: 'coral',
    name: 'Reef Coral',
    category: 'block',
    placeableBlock: 'coral',
    hardness: 0.35,
    dropItem: 'coral',
    color: '#f472b6',
    accentColor: '#fb7185',
    glowColor: 'rgba(244,114,182,0.45)',
    lightRadius: 2.2,
    isSolid: false,
  },
  moss_stone: {
    id: 'moss_stone',
    name: 'Mossy Cavern Stone',
    category: 'block',
    placeableBlock: 'moss_stone',
    hardness: 1.2,
    dropItem: 'moss_stone',
    color: '#64748b',
    accentColor: '#10b981',
    isSolid: true,
  },
  glow_shroom: {
    id: 'glow_shroom',
    name: 'Glow Mushroom',
    category: 'block',
    placeableBlock: 'glow_shroom',
    hardness: 0.2,
    dropItem: 'glow_shroom',
    color: '#22d3ee',
    accentColor: '#a855f7',
    glowColor: 'rgba(34,211,238,0.85)',
    lightRadius: 4.2,
    isSolid: false,
  },
  obsidian: {
    id: 'obsidian',
    name: 'Deep Obsidian',
    category: 'block',
    placeableBlock: 'obsidian',
    hardness: 3.1,
    dropItem: 'obsidian',
    color: '#1e1b4b',
    accentColor: '#7e22ce',
    isSolid: true,
  },
  planks: {
    id: 'planks',
    name: 'Crafted Planks',
    category: 'block',
    placeableBlock: 'planks',
    hardness: 0.65,
    dropItem: 'planks',
    fuelSeconds: 6,
    color: '#d97706',
    accentColor: '#92400e',
    isSolid: true,
  },
  glass: {
    id: 'glass',
    name: 'Crystal Glass',
    category: 'block',
    placeableBlock: 'glass',
    hardness: 0.4,
    dropItem: 'glass',
    color: '#e0f2fe',
    accentColor: '#38bdf8',
    glowColor: 'rgba(224,242,254,0.6)',
    isSolid: true,
  },
  brick: {
    id: 'brick',
    name: 'Stone Brick',
    category: 'block',
    placeableBlock: 'brick',
    hardness: 1.4,
    dropItem: 'brick',
    color: '#fb7185',
    accentColor: '#9f1239',
    isSolid: true,
  },
  coal_ore: {
    id: 'coal_ore',
    name: 'Coal Ore',
    category: 'block',
    placeableBlock: 'coal_ore',
    hardness: 1.4,
    dropItem: 'coal',
    dropCount: 2,
    color: '#475569',
    accentColor: '#0f172a',
    isSolid: true,
  },
  iron_ore: {
    id: 'iron_ore',
    name: 'Iron Ore',
    category: 'block',
    placeableBlock: 'iron_ore',
    hardness: 1.75,
    dropItem: 'iron_ore',
    color: '#64748b',
    accentColor: '#fdba74',
    glowColor: 'rgba(253,186,116,0.35)',
    isSolid: true,
  },
  gold_ore: {
    id: 'gold_ore',
    name: 'Gold Ore',
    category: 'block',
    placeableBlock: 'gold_ore',
    hardness: 2.0,
    dropItem: 'gold_ore',
    color: '#64748b',
    accentColor: '#facc15',
    glowColor: 'rgba(250,204,21,0.45)',
    isSolid: true,
  },
  crystal_ore: {
    id: 'crystal_ore',
    name: 'Crystal Ore',
    category: 'block',
    placeableBlock: 'crystal_ore',
    hardness: 2.35,
    dropItem: 'crystal',
    color: '#334155',
    accentColor: '#38bdf8',
    glowColor: 'rgba(56,189,248,0.65)',
    lightRadius: 2.5,
    isSolid: true,
  },
  ruby_ore: {
    id: 'ruby_ore',
    name: 'Ruby Ore',
    category: 'block',
    placeableBlock: 'ruby_ore',
    hardness: 2.5,
    dropItem: 'ruby',
    color: '#334155',
    accentColor: '#f43f5e',
    glowColor: 'rgba(244,63,94,0.6)',
    lightRadius: 2.2,
    isSolid: true,
  },
  torch: {
    id: 'torch',
    name: 'Torch',
    category: 'block',
    placeableBlock: 'torch',
    hardness: 0.2,
    dropItem: 'torch',
    color: '#fb923c',
    accentColor: '#fef08a',
    glowColor: 'rgba(251,146,60,0.85)',
    lightRadius: 5.8,
    isSolid: false,
  },
  crafter: {
    id: 'crafter',
    name: 'Crafter',
    category: 'station',
    placeableBlock: 'crafter',
    hardness: 0.75,
    dropItem: 'crafter',
    color: '#f59e0b',
    accentColor: '#78350f',
    glowColor: 'rgba(245,158,11,0.35)',
    isSolid: true,
  },
  cooker: {
    id: 'cooker',
    name: 'Cooker',
    category: 'station',
    placeableBlock: 'cooker',
    hardness: 0.95,
    dropItem: 'cooker',
    color: '#64748b',
    accentColor: '#ef4444',
    glowColor: 'rgba(239,68,68,0.45)',
    lightRadius: 3.2,
    isSolid: true,
  },
  bed: {
    id: 'bed',
    name: 'Cozy Bed',
    category: 'station',
    placeableBlock: 'bed',
    hardness: 0.55,
    dropItem: 'bed',
    color: '#e11d48',
    accentColor: '#92400e',
    isSolid: false,
  },
  ladder: {
    id: 'ladder',
    name: 'Wood Ladder',
    category: 'block',
    placeableBlock: 'ladder',
    hardness: 0.35,
    dropItem: 'ladder',
    fuelSeconds: 3,
    color: '#d97706',
    accentColor: '#78350f',
    isSolid: false,
  },
  door: {
    id: 'door',
    name: 'Wood Door',
    category: 'block',
    placeableBlock: 'door',
    hardness: 0.65,
    dropItem: 'door',
    fuelSeconds: 4,
    color: '#b45309',
    accentColor: '#78350f',
    isSolid: true,
  },
  fence: {
    id: 'fence',
    name: 'Wood Fence',
    category: 'block',
    placeableBlock: 'fence',
    hardness: 0.5,
    dropItem: 'fence',
    fuelSeconds: 3,
    color: '#d97706',
    accentColor: '#92400e',
    isSolid: false,
  },
  window_pane: {
    id: 'window_pane',
    name: 'Glass Window',
    category: 'block',
    placeableBlock: 'window_pane',
    hardness: 0.3,
    dropItem: 'window_pane',
    color: '#bae6fd',
    accentColor: '#38bdf8',
    isSolid: false,
  },
  stone_slab: {
    id: 'stone_slab',
    name: 'Carved Stone',
    category: 'block',
    placeableBlock: 'stone_slab',
    hardness: 1.15,
    dropItem: 'stone_slab',
    color: '#cbd5e1',
    accentColor: '#64748b',
    isSolid: true,
  },
  crystal_lamp: {
    id: 'crystal_lamp',
    name: 'Crystal Lantern',
    category: 'block',
    placeableBlock: 'crystal_lamp',
    hardness: 0.45,
    dropItem: 'crystal_lamp',
    color: '#38bdf8',
    accentColor: '#a855f7',
    glowColor: 'rgba(56,189,248,0.85)',
    lightRadius: 7.5,
    isSolid: false,
  },
  campfire: {
    id: 'campfire',
    name: 'Campfire',
    category: 'station',
    placeableBlock: 'campfire',
    hardness: 0.5,
    dropItem: 'campfire',
    color: '#f97316',
    accentColor: '#78350f',
    glowColor: 'rgba(251,146,60,0.85)',
    lightRadius: 6.4,
    isSolid: false,
  },
  iron_block: {
    id: 'iron_block',
    name: 'Iron Block',
    category: 'block',
    placeableBlock: 'iron_block',
    hardness: 1.6,
    dropItem: 'iron_block',
    color: '#f1f5f9',
    accentColor: '#64748b',
    isSolid: true,
  },
  gold_block: {
    id: 'gold_block',
    name: 'Gold Block',
    category: 'block',
    placeableBlock: 'gold_block',
    hardness: 1.6,
    dropItem: 'gold_block',
    color: '#fde047',
    accentColor: '#ca8a04',
    isSolid: true,
  },
  crystal_block: {
    id: 'crystal_block',
    name: 'Sky Crystal Block',
    category: 'block',
    placeableBlock: 'crystal_block',
    hardness: 1.85,
    dropItem: 'crystal_block',
    color: '#38bdf8',
    accentColor: '#8b5cf6',
    glowColor: 'rgba(56,189,248,0.65)',
    lightRadius: 3.6,
    isSolid: true,
  },
  bookshelf: {
    id: 'bookshelf',
    name: 'Bookshelf',
    category: 'block',
    placeableBlock: 'bookshelf',
    hardness: 0.75,
    dropItem: 'bookshelf',
    fuelSeconds: 5,
    color: '#b45309',
    accentColor: '#3b82f6',
    isSolid: true,
  },
  crate: {
    id: 'crate',
    name: 'Storage Crate',
    category: 'block',
    placeableBlock: 'crate',
    hardness: 0.75,
    dropItem: 'crate',
    fuelSeconds: 5,
    color: '#d97706',
    accentColor: '#78350f',
    isSolid: true,
  },
  sandstone: {
    id: 'sandstone',
    name: 'Sandstone Brick',
    category: 'block',
    placeableBlock: 'sandstone',
    hardness: 0.95,
    dropItem: 'sandstone',
    color: '#fde68a',
    accentColor: '#b45309',
    isSolid: true,
  },
  snow_brick: {
    id: 'snow_brick',
    name: 'Frost Brick',
    category: 'block',
    placeableBlock: 'snow_brick',
    hardness: 0.85,
    dropItem: 'snow_brick',
    color: '#f8fafc',
    accentColor: '#7dd3fc',
    isSolid: true,
  },
  mossy_brick: {
    id: 'mossy_brick',
    name: 'Mossy Brick',
    category: 'block',
    placeableBlock: 'mossy_brick',
    hardness: 1.35,
    dropItem: 'mossy_brick',
    color: '#64748b',
    accentColor: '#22c55e',
    isSolid: true,
  },
  blossom_grass: {
    id: 'blossom_grass',
    name: 'Blossom Turf',
    category: 'block',
    placeableBlock: 'blossom_grass',
    hardness: 0.55,
    dropItem: 'dirt',
    color: '#f472b6',
    accentColor: '#78350f',
    isSolid: true,
  },
  cherry_wood: {
    id: 'cherry_wood',
    name: 'Cherry Log',
    category: 'block',
    placeableBlock: 'cherry_wood',
    hardness: 0.85,
    dropItem: 'cherry_wood',
    fuelSeconds: 8,
    color: '#7f1d1d',
    accentColor: '#fda4af',
    isSolid: true,
  },
  cherry_leaves: {
    id: 'cherry_leaves',
    name: 'Cherry Petals',
    category: 'block',
    placeableBlock: 'cherry_leaves',
    hardness: 0.25,
    dropItem: 'cherry_leaves',
    color: '#f9a8d4',
    accentColor: '#ec4899',
    isSolid: false,
  },
  bamboo: {
    id: 'bamboo',
    name: 'Bamboo Stalk',
    category: 'block',
    placeableBlock: 'bamboo',
    hardness: 0.35,
    dropItem: 'bamboo',
    fuelSeconds: 4,
    color: '#22c55e',
    accentColor: '#15803d',
    isSolid: false,
  },
  mud: {
    id: 'mud',
    name: 'Marsh Mud',
    category: 'block',
    placeableBlock: 'mud',
    hardness: 0.45,
    dropItem: 'mud',
    color: '#44403c',
    accentColor: '#1c1917',
    isSolid: true,
  },
  swamp_wood: {
    id: 'swamp_wood',
    name: 'Marsh Log',
    category: 'block',
    placeableBlock: 'swamp_wood',
    hardness: 0.85,
    dropItem: 'swamp_wood',
    fuelSeconds: 8,
    color: '#3f6212',
    accentColor: '#1a2e05',
    isSolid: true,
  },
  swamp_leaves: {
    id: 'swamp_leaves',
    name: 'Willow Leaves',
    category: 'block',
    placeableBlock: 'swamp_leaves',
    hardness: 0.28,
    dropItem: 'swamp_leaves',
    color: '#115e59',
    accentColor: '#042f2e',
    isSolid: false,
  },
  basalt: {
    id: 'basalt',
    name: 'Volcanic Basalt',
    category: 'block',
    placeableBlock: 'basalt',
    hardness: 1.55,
    dropItem: 'basalt',
    color: '#334155',
    accentColor: '#0f172a',
    isSolid: true,
  },
  ash_sand: {
    id: 'ash_sand',
    name: 'Volcanic Ash',
    category: 'block',
    placeableBlock: 'ash_sand',
    hardness: 0.48,
    dropItem: 'ash_sand',
    color: '#64748b',
    accentColor: '#334155',
    isSolid: true,
  },
  magma_stone: {
    id: 'magma_stone',
    name: 'Magma Stone',
    category: 'block',
    placeableBlock: 'magma_stone',
    hardness: 1.75,
    dropItem: 'magma_stone',
    fuelSeconds: 18,
    color: '#292524',
    accentColor: '#f97316',
    glowColor: 'rgba(249,115,22,0.85)',
    lightRadius: 3.4,
    isSolid: true,
  },
  mycelium: {
    id: 'mycelium',
    name: 'Mycelium Turf',
    category: 'block',
    placeableBlock: 'mycelium',
    hardness: 0.55,
    dropItem: 'mycelium',
    color: '#8b5cf6',
    accentColor: '#4c1d95',
    glowColor: 'rgba(167,139,250,0.4)',
    isSolid: true,
  },
  shroom_stem: {
    id: 'shroom_stem',
    name: 'Mushroom Stem',
    category: 'block',
    placeableBlock: 'shroom_stem',
    hardness: 0.45,
    dropItem: 'shroom_stem',
    color: '#f1f5f9',
    accentColor: '#cbd5e1',
    isSolid: false,
  },
  shroom_cap: {
    id: 'shroom_cap',
    name: 'Luminous Cap',
    category: 'block',
    placeableBlock: 'shroom_cap',
    hardness: 0.65,
    dropItem: 'shroom_cap',
    color: '#7c3aed',
    accentColor: '#38bdf8',
    glowColor: 'rgba(124,58,237,0.75)',
    lightRadius: 3.0,
    isSolid: true,
  },
  packed_ice: {
    id: 'packed_ice',
    name: 'Packed Glacier Ice',
    category: 'block',
    placeableBlock: 'packed_ice',
    hardness: 0.95,
    dropItem: 'packed_ice',
    color: '#38bdf8',
    accentColor: '#0369a1',
    glowColor: 'rgba(56,189,248,0.45)',
    isSolid: true,
  },
  stick: {
    id: 'stick',
    name: 'Wood Stick',
    category: 'material',
    fuelSeconds: 2,
    color: '#b45309',
    accentColor: '#fde68a',
  },
  coal: {
    id: 'coal',
    name: 'Coal Lump',
    category: 'material',
    fuelSeconds: 20,
    color: '#1e293b',
    accentColor: '#64748b',
  },
  iron_ingot: {
    id: 'iron_ingot',
    name: 'Iron Ingot',
    category: 'material',
    color: '#e2e8f0',
    accentColor: '#94a3b8',
  },
  gold_ingot: {
    id: 'gold_ingot',
    name: 'Gold Ingot',
    category: 'material',
    color: '#facc15',
    accentColor: '#ca8a04',
  },
  crystal: {
    id: 'crystal',
    name: 'Sky Crystal',
    category: 'material',
    color: '#38bdf8',
    accentColor: '#a855f7',
    glowColor: 'rgba(56,189,248,0.6)',
  },
  ruby: {
    id: 'ruby',
    name: 'Cavern Ruby',
    category: 'material',
    color: '#f43f5e',
    accentColor: '#be123c',
    glowColor: 'rgba(244,63,94,0.55)',
  },
  raw_meat: {
    id: 'raw_meat',
    name: 'Raw Cutlet',
    category: 'food',
    healAmount: 8,
    foodAmount: 18,
    color: '#fb7185',
    accentColor: '#be123c',
  },
  cooked_roast: {
    id: 'cooked_roast',
    name: 'Cooked Roast',
    category: 'food',
    healAmount: 38,
    foodAmount: 55,
    color: '#ea580c',
    accentColor: '#fde68a',
  },
  raw_fish: {
    id: 'raw_fish',
    name: 'Fresh Fish',
    category: 'food',
    healAmount: 10,
    foodAmount: 20,
    color: '#38bdf8',
    accentColor: '#0284c7',
  },
  cooked_fish: {
    id: 'cooked_fish',
    name: 'Grilled Fish',
    category: 'food',
    healAmount: 36,
    foodAmount: 52,
    color: '#f59e0b',
    accentColor: '#b45309',
  },
  wood_pickaxe: {
    id: 'wood_pickaxe',
    name: 'Wood Pickaxe',
    category: 'tool',
    pickaxePower: 1.9,
    attackDamage: 10,
    color: '#d97706',
    accentColor: '#78350f',
  },
  stone_pickaxe: {
    id: 'stone_pickaxe',
    name: 'Stone Pickaxe',
    category: 'tool',
    pickaxePower: 2.8,
    attackDamage: 14,
    color: '#94a3b8',
    accentColor: '#334155',
  },
  iron_pickaxe: {
    id: 'iron_pickaxe',
    name: 'Iron Pickaxe',
    category: 'tool',
    pickaxePower: 4.1,
    attackDamage: 18,
    color: '#e2e8f0',
    accentColor: '#475569',
  },
  gold_pickaxe: {
    id: 'gold_pickaxe',
    name: 'Gold Pickaxe',
    category: 'tool',
    pickaxePower: 5.8,
    attackDamage: 20,
    color: '#facc15',
    accentColor: '#a16207',
  },
  crystal_pickaxe: {
    id: 'crystal_pickaxe',
    name: 'Sky Crystal Pickaxe',
    category: 'tool',
    pickaxePower: 8.8,
    attackDamage: 26,
    color: '#38bdf8',
    accentColor: '#a855f7',
    glowColor: 'rgba(56,189,248,0.65)',
  },
  wood_sword: {
    id: 'wood_sword',
    name: 'Wood Sword',
    category: 'weapon',
    attackDamage: 18,
    color: '#d97706',
    accentColor: '#92400e',
  },
  stone_sword: {
    id: 'stone_sword',
    name: 'Stone Sword',
    category: 'weapon',
    attackDamage: 26,
    color: '#cbd5e1',
    accentColor: '#475569',
  },
  iron_sword: {
    id: 'iron_sword',
    name: 'Iron Sword',
    category: 'weapon',
    attackDamage: 38,
    color: '#f8fafc',
    accentColor: '#38bdf8',
  },
  gold_sword: {
    id: 'gold_sword',
    name: 'Gold Sword',
    category: 'weapon',
    attackDamage: 52,
    color: '#fde047',
    accentColor: '#f59e0b',
  },
  crystal_sword: {
    id: 'crystal_sword',
    name: 'Sky Crystal Sword',
    category: 'weapon',
    attackDamage: 76,
    color: '#38bdf8',
    accentColor: '#a855f7',
    glowColor: 'rgba(168,85,247,0.65)',
  },
};

export interface CrafterRecipe {
  id: string;
  output: SurvivalItemId;
  count: number;
  ingredients: Array<{ item: SurvivalItemId; count: number }>;
  requiresCrafterBlock: boolean;
}

export const CRAFTER_RECIPES: CrafterRecipe[] = [
  {
    id: 'rcp_planks',
    output: 'planks',
    count: 4,
    ingredients: [{ item: 'wood', count: 1 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_palm_planks',
    output: 'planks',
    count: 4,
    ingredients: [{ item: 'palm_wood', count: 1 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_cherry_planks',
    output: 'planks',
    count: 4,
    ingredients: [{ item: 'cherry_wood', count: 1 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_swamp_planks',
    output: 'planks',
    count: 4,
    ingredients: [{ item: 'swamp_wood', count: 1 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_bamboo_sticks',
    output: 'stick',
    count: 2,
    ingredients: [{ item: 'bamboo', count: 2 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_sticks',
    output: 'stick',
    count: 4,
    ingredients: [{ item: 'planks', count: 2 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_crafter',
    output: 'crafter',
    count: 1,
    ingredients: [{ item: 'planks', count: 4 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_cooker',
    output: 'cooker',
    count: 1,
    ingredients: [{ item: 'stone', count: 6 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_bed',
    output: 'bed',
    count: 1,
    ingredients: [
      { item: 'planks', count: 4 },
      { item: 'leaves', count: 4 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_ladder',
    output: 'ladder',
    count: 4,
    ingredients: [{ item: 'stick', count: 6 }],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_torch',
    output: 'torch',
    count: 4,
    ingredients: [
      { item: 'coal', count: 1 },
      { item: 'stick', count: 1 },
    ],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_campfire',
    output: 'campfire',
    count: 1,
    ingredients: [
      { item: 'wood', count: 3 },
      { item: 'coal', count: 1 },
      { item: 'stone', count: 3 },
    ],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_crystal_lamp',
    output: 'crystal_lamp',
    count: 2,
    ingredients: [
      { item: 'crystal', count: 1 },
      { item: 'iron_ingot', count: 1 },
      { item: 'torch', count: 1 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_wood_pick',
    output: 'wood_pickaxe',
    count: 1,
    ingredients: [
      { item: 'planks', count: 3 },
      { item: 'stick', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_stone_pick',
    output: 'stone_pickaxe',
    count: 1,
    ingredients: [
      { item: 'stone', count: 3 },
      { item: 'stick', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_iron_pick',
    output: 'iron_pickaxe',
    count: 1,
    ingredients: [
      { item: 'iron_ingot', count: 3 },
      { item: 'stick', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_gold_pick',
    output: 'gold_pickaxe',
    count: 1,
    ingredients: [
      { item: 'gold_ingot', count: 3 },
      { item: 'stick', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_crystal_pick',
    output: 'crystal_pickaxe',
    count: 1,
    ingredients: [
      { item: 'crystal', count: 3 },
      { item: 'gold_ingot', count: 1 },
      { item: 'stick', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_wood_sword',
    output: 'wood_sword',
    count: 1,
    ingredients: [
      { item: 'planks', count: 2 },
      { item: 'stick', count: 1 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_stone_sword',
    output: 'stone_sword',
    count: 1,
    ingredients: [
      { item: 'stone', count: 2 },
      { item: 'stick', count: 1 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_iron_sword',
    output: 'iron_sword',
    count: 1,
    ingredients: [
      { item: 'iron_ingot', count: 2 },
      { item: 'stick', count: 1 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_gold_sword',
    output: 'gold_sword',
    count: 1,
    ingredients: [
      { item: 'gold_ingot', count: 2 },
      { item: 'stick', count: 1 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_crystal_sword',
    output: 'crystal_sword',
    count: 1,
    ingredients: [
      { item: 'crystal', count: 3 },
      { item: 'gold_ingot', count: 1 },
      { item: 'stick', count: 1 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_door',
    output: 'door',
    count: 2,
    ingredients: [{ item: 'planks', count: 6 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_fence',
    output: 'fence',
    count: 4,
    ingredients: [
      { item: 'planks', count: 3 },
      { item: 'stick', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_window_pane',
    output: 'window_pane',
    count: 4,
    ingredients: [{ item: 'glass', count: 2 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_crate',
    output: 'crate',
    count: 1,
    ingredients: [{ item: 'planks', count: 8 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_bookshelf',
    output: 'bookshelf',
    count: 1,
    ingredients: [
      { item: 'planks', count: 6 },
      { item: 'wood', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_brick',
    output: 'brick',
    count: 4,
    ingredients: [{ item: 'stone', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_stone_slab',
    output: 'stone_slab',
    count: 4,
    ingredients: [{ item: 'stone', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_sandstone',
    output: 'sandstone',
    count: 4,
    ingredients: [{ item: 'sand', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_snow_brick',
    output: 'snow_brick',
    count: 4,
    ingredients: [{ item: 'snow', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_mossy_brick',
    output: 'mossy_brick',
    count: 2,
    ingredients: [
      { item: 'brick', count: 2 },
      { item: 'leaves', count: 2 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_iron_block',
    output: 'iron_block',
    count: 1,
    ingredients: [{ item: 'iron_ingot', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_gold_block',
    output: 'gold_block',
    count: 1,
    ingredients: [{ item: 'gold_ingot', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_crystal_block',
    output: 'crystal_block',
    count: 1,
    ingredients: [{ item: 'crystal', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_moss_stone',
    output: 'moss_stone',
    count: 4,
    ingredients: [
      { item: 'stone', count: 3 },
      { item: 'leaves', count: 1 },
    ],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_shroom_torch',
    output: 'torch',
    count: 6,
    ingredients: [
      { item: 'glow_shroom', count: 2 },
      { item: 'stick', count: 2 },
    ],
    requiresCrafterBlock: false,
  },
  {
    id: 'rcp_basalt_slab',
    output: 'stone_slab',
    count: 4,
    ingredients: [{ item: 'basalt', count: 4 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_packed_ice_brick',
    output: 'snow_brick',
    count: 4,
    ingredients: [{ item: 'packed_ice', count: 2 }],
    requiresCrafterBlock: true,
  },
  {
    id: 'rcp_magma_campfire',
    output: 'campfire',
    count: 1,
    ingredients: [
      { item: 'magma_stone', count: 2 },
      { item: 'basalt', count: 2 },
    ],
    requiresCrafterBlock: false,
  },
];

export interface CookerRecipe {
  input: SurvivalItemId;
  output: SurvivalItemId;
  outputCount: number;
  cookSeconds: number;
}

export const COOKER_RECIPES: CookerRecipe[] = [
  { input: 'raw_meat', output: 'cooked_roast', outputCount: 1, cookSeconds: 3.0 },
  { input: 'raw_fish', output: 'cooked_fish', outputCount: 1, cookSeconds: 2.6 },
  { input: 'iron_ore', output: 'iron_ingot', outputCount: 1, cookSeconds: 3.5 },
  { input: 'gold_ore', output: 'gold_ingot', outputCount: 1, cookSeconds: 4.2 },
  { input: 'sand', output: 'glass', outputCount: 1, cookSeconds: 2.2 },
  { input: 'ash_sand', output: 'glass', outputCount: 1, cookSeconds: 2.2 },
  { input: 'stone', output: 'brick', outputCount: 1, cookSeconds: 2.4 },
  { input: 'basalt', output: 'obsidian', outputCount: 1, cookSeconds: 4.5 },
];

export function getCookerRecipe(input: SurvivalItemId | null): CookerRecipe | null {
  if (!input) return null;
  return COOKER_RECIPES.find((r) => r.input === input) || null;
}

export interface SurvivalServerRecord {
  id: string;
  name: string;
  code: string;
  ownerId: string;
  ownerName: string;
  seed: number;
  isPublic: boolean;
  worldTimeSec: number;
  rules: SurvivalRules;
  edits: Record<string, SurvivalBlockId>;
  playerStates?: Record<string, SurvivalSavedPlayerState>;
  playerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SurvivalPeerState {
  playerId: string;
  name: string;
  avatar: AvatarConfig;
  x: number;
  y: number;
  vx: number;
  vy: number;
  faceRight: boolean;
  hp: number;
  heldItem: string;
  updatedAt: number;
}

export interface SurvivalChatMessage {
  id: string;
  playerId: string;
  name: string;
  text: string;
  system?: boolean;
  ts: number;
}

// =========================================================================
// Cloud Server Persistence (Firestore `survival_servers` + localStorage cache)
// =========================================================================

const LOCAL_SERVERS_KEY = 'cag_survival_servers';

function loadLocalServers(): SurvivalServerRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_SERVERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveLocalServer(server: SurvivalServerRecord): void {
  try {
    const existing = loadLocalServers().filter((s) => s.id !== server.id);
    existing.unshift(server);
    localStorage.setItem(LOCAL_SERVERS_KEY, JSON.stringify(existing.slice(0, 30)));
  } catch {}
}

function removeLocalServer(serverId: string): void {
  try {
    const existing = loadLocalServers().filter((s) => s.id !== serverId);
    localStorage.setItem(LOCAL_SERVERS_KEY, JSON.stringify(existing));
  } catch {}
}

function generateServerCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'SRV-';
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function hydrateServerDoc(id: string, data: Record<string, any>): SurvivalServerRecord {
  let rules: SurvivalRules = { ...DEFAULT_SURVIVAL_RULES };
  if (typeof data.rulesJson === 'string') {
    try {
      const parsed = JSON.parse(data.rulesJson);
      if (parsed && typeof parsed === 'object') {
        rules = { ...DEFAULT_SURVIVAL_RULES, ...parsed };
      }
    } catch {}
  }

  let edits: Record<string, SurvivalBlockId> = {};
  if (typeof data.editsJson === 'string') {
    try {
      const parsed = JSON.parse(data.editsJson);
      if (parsed && typeof parsed === 'object') {
        edits = parsed;
      }
    } catch {}
  }

  let playerStates: Record<string, SurvivalSavedPlayerState> = {};
  if (data.playerStates && typeof data.playerStates === 'object') {
    for (const [k, v] of Object.entries(data.playerStates)) {
      if (v && typeof v === 'object' && Number.isFinite(Number((v as any).x))) {
        playerStates[k] = v as SurvivalSavedPlayerState;
      }
    }
  }

  return {
    id,
    name: String(data.name || 'Survival World').slice(0, 48),
    code: String(data.code || id.slice(0, 8).toUpperCase()),
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Survivor'),
    seed: Number(data.seed || 4242),
    isPublic: data.isPublic !== false,
    worldTimeSec: Number(data.worldTimeSec || 25),
    rules,
    edits,
    playerStates,
    playerCount: Number(data.playerCount || 1),
    createdAt: String(data.createdAt || new Date().toISOString()),
    updatedAt: String(data.updatedAt || new Date().toISOString()),
  };
}

export async function createSurvivalServer(options: {
  name: string;
  isPublic?: boolean;
  seed?: number;
  ownerName?: string;
}): Promise<SurvivalServerRecord> {
  const now = new Date().toISOString();
  const id = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const server: SurvivalServerRecord = {
    id,
    name: (options.name || 'New Survival Server').trim().slice(0, 48) || 'New Survival Server',
    code: generateServerCode(),
    ownerId: getMyCreatorId(),
    ownerName: (options.ownerName || getCurrentUsername() || 'Survivor').trim().slice(0, 32),
    seed: options.seed ?? Math.floor(1000 + Math.random() * 900000),
    isPublic: options.isPublic !== false,
    worldTimeSec: 25,
    rules: { ...DEFAULT_SURVIVAL_RULES },
    edits: {},
    playerCount: 1,
    createdAt: now,
    updatedAt: now,
  };

  saveLocalServer(server);
  try {
    await setDoc(doc(db, 'survival_servers', server.id), {
      id: server.id,
      name: server.name,
      code: server.code,
      ownerId: server.ownerId,
      ownerName: server.ownerName,
      seed: server.seed,
      isPublic: server.isPublic,
      worldTimeSec: server.worldTimeSec,
      rulesJson: JSON.stringify(server.rules),
      editsJson: JSON.stringify(server.edits),
      chestsJson: '{}',
      playerCount: 1,
      createdAt: server.createdAt,
      updatedAt: server.updatedAt,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `survival_servers/${server.id}`);
  }
  return server;
}

export async function listSurvivalServers(): Promise<SurvivalServerRecord[]> {
  const local = loadLocalServers();
  const byId = new Map<string, SurvivalServerRecord>();
  for (const s of local) byId.set(s.id, s);

  try {
    const q = query(
      collection(db, 'survival_servers'),
      orderBy('updatedAt', 'desc'),
      limit(25)
    );
    const snap = await getDocs(q);
    snap.forEach((d) => {
      const rec = hydrateServerDoc(d.id, d.data());
      byId.set(rec.id, rec);
      saveLocalServer(rec);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'survival_servers');
  }

  return Array.from(byId.values()).sort((a, b) =>
    a.updatedAt < b.updatedAt ? 1 : -1
  );
}

export async function fetchSurvivalServerById(
  serverId: string
): Promise<SurvivalServerRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'survival_servers', serverId));
    if (snap.exists()) {
      const rec = hydrateServerDoc(snap.id, snap.data());
      saveLocalServer(rec);
      return rec;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `survival_servers/${serverId}`);
  }
  return loadLocalServers().find((s) => s.id === serverId) || null;
}

export async function joinSurvivalServerByCode(
  codeInput: string
): Promise<SurvivalServerRecord | null> {
  const clean = codeInput.trim().toUpperCase();
  if (!clean) return null;

  try {
    const q = query(
      collection(db, 'survival_servers'),
      where('code', '==', clean),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const d = snap.docs[0];
      const rec = hydrateServerDoc(d.id, d.data());
      saveLocalServer(rec);
      return rec;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'survival_servers');
  }

  return (
    loadLocalServers().find(
      (s) => s.code.toUpperCase() === clean || s.id.toUpperCase() === clean
    ) || null
  );
}

export async function saveSurvivalServerState(
  server: SurvivalServerRecord
): Promise<void> {
  const updated: SurvivalServerRecord = {
    ...server,
    updatedAt: new Date().toISOString(),
  };
  saveLocalServer(updated);
  try {
    await setDoc(
      doc(db, 'survival_servers', server.id),
      {
        id: updated.id,
        name: updated.name,
        code: updated.code,
        ownerId: updated.ownerId,
        ownerName: updated.ownerName,
        seed: updated.seed,
        isPublic: updated.isPublic,
        worldTimeSec: Math.round(updated.worldTimeSec),
        rulesJson: JSON.stringify(updated.rules),
        editsJson: JSON.stringify(updated.edits),
        playerCount: updated.playerCount,
        updatedAt: updated.updatedAt,
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `survival_servers/${server.id}`);
  }
}

export async function deleteSurvivalServer(serverId: string): Promise<void> {
  removeLocalServer(serverId);
  try {
    await deleteDoc(doc(db, 'survival_servers', serverId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `survival_servers/${serverId}`);
  }
}

// =========================================================================
// Player Inventory Persistence (Local per Server + User)
// =========================================================================

export const HOTBAR_SLOT_COUNT = 9;
export const BAG_SLOT_COUNT = 27;

export interface SurvivalSlot {
  item: SurvivalItemId;
  count: number;
}

export interface SurvivalStorage {
  hotbar: Array<SurvivalSlot | null>;
  bag: Array<SurvivalSlot | null>;
}

export interface SurvivalSlotRef {
  zone: 'hotbar' | 'bag';
  index: number;
}

export function createDefaultSurvivalStorage(): SurvivalStorage {
  const hotbar: Array<SurvivalSlot | null> = new Array(HOTBAR_SLOT_COUNT).fill(null);
  const bag: Array<SurvivalSlot | null> = new Array(BAG_SLOT_COUNT).fill(null);
  hotbar[0] = { item: 'wood_pickaxe', count: 1 };
  hotbar[1] = { item: 'wood_sword', count: 1 };
  hotbar[2] = { item: 'torch', count: 6 };
  hotbar[3] = { item: 'planks', count: 8 };
  hotbar[4] = { item: 'crafter', count: 1 };
  return { hotbar, bag };
}

function normalizeSlotArray(
  arr: unknown,
  targetLen: number
): Array<SurvivalSlot | null> {
  const out: Array<SurvivalSlot | null> = new Array(targetLen).fill(null);
  if (!Array.isArray(arr)) return out;
  for (let i = 0; i < Math.min(arr.length, targetLen); i++) {
    const raw = arr[i];
    if (
      raw &&
      typeof raw === 'object' &&
      typeof (raw as any).item === 'string' &&
      (((raw as any).item in SURVIVAL_ITEMS) || String((raw as any).item).startsWith('mod_')) &&
      Number((raw as any).count) > 0
    ) {
      out[i] = {
        item: (raw as any).item as SurvivalItemId,
        count: Math.round(Number((raw as any).count)),
      };
    }
  }
  return out;
}

export function getStorageItemCounts(
  storage: SurvivalStorage
): Partial<Record<SurvivalItemId, number>> {
  const counts: Partial<Record<SurvivalItemId, number>> = {};
  for (const s of storage.hotbar) {
    if (s && s.count > 0) counts[s.item] = (counts[s.item] || 0) + s.count;
  }
  for (const s of storage.bag) {
    if (s && s.count > 0) counts[s.item] = (counts[s.item] || 0) + s.count;
  }
  return counts;
}

export function addItemToStorage(
  storage: SurvivalStorage,
  item: SurvivalItemId,
  qty = 1
): SurvivalStorage {
  if (qty <= 0) return storage;
  const hotbar = storage.hotbar.map((s) => (s ? { ...s } : null));
  const bag = storage.bag.map((s) => (s ? { ...s } : null));

  // 1. Stack onto existing hotbar slot
  const existingHotbarIdx = hotbar.findIndex((s) => s && s.item === item);
  if (existingHotbarIdx !== -1 && hotbar[existingHotbarIdx]) {
    hotbar[existingHotbarIdx]!.count += qty;
    return { hotbar, bag };
  }

  // 2. Stack onto existing bag slot
  const existingBagIdx = bag.findIndex((s) => s && s.item === item);
  if (existingBagIdx !== -1 && bag[existingBagIdx]) {
    bag[existingBagIdx]!.count += qty;
    return { hotbar, bag };
  }

  // 3. Place new item into first empty hotbar slot if hotbar is NOT full
  const emptyHotbarIdx = hotbar.findIndex((s) => s === null);
  if (emptyHotbarIdx !== -1) {
    hotbar[emptyHotbarIdx] = { item, count: qty };
    return { hotbar, bag };
  }

  // 4. Hotbar (inventory) is full -> add directly to Bag without touching hotbar
  const emptyBagIdx = bag.findIndex((s) => s === null);
  if (emptyBagIdx !== -1) {
    bag[emptyBagIdx] = { item, count: qty };
  }
  return { hotbar, bag };
}

export function consumeItemFromStorage(
  storage: SurvivalStorage,
  item: SurvivalItemId,
  qty = 1,
  preferredHotbarIdx?: number
): { storage: SurvivalStorage; ok: boolean } {
  if (qty <= 0) return { storage, ok: true };
  const total = getStorageItemCounts(storage)[item] || 0;
  if (total < qty) return { storage, ok: false };

  const hotbar = storage.hotbar.map((s) => (s ? { ...s } : null));
  const bag = storage.bag.map((s) => (s ? { ...s } : null));
  let remaining = qty;

  const takeFromSlot = (arr: Array<SurvivalSlot | null>, idx: number) => {
    const slot = arr[idx];
    if (!slot || slot.item !== item || remaining <= 0) return;
    const take = Math.min(slot.count, remaining);
    slot.count -= take;
    remaining -= take;
    if (slot.count <= 0) arr[idx] = null;
  };

  if (
    typeof preferredHotbarIdx === 'number' &&
    preferredHotbarIdx >= 0 &&
    preferredHotbarIdx < hotbar.length
  ) {
    takeFromSlot(hotbar, preferredHotbarIdx);
  }
  for (let i = 0; i < hotbar.length && remaining > 0; i++) {
    takeFromSlot(hotbar, i);
  }
  for (let i = 0; i < bag.length && remaining > 0; i++) {
    takeFromSlot(bag, i);
  }

  return { storage: { hotbar, bag }, ok: true };
}

export function moveStorageSlot(
  storage: SurvivalStorage,
  from: SurvivalSlotRef,
  to: SurvivalSlotRef
): SurvivalStorage {
  if (from.zone === to.zone && from.index === to.index) return storage;
  const hotbar = storage.hotbar.map((s) => (s ? { ...s } : null));
  const bag = storage.bag.map((s) => (s ? { ...s } : null));

  const srcArr = from.zone === 'hotbar' ? hotbar : bag;
  const dstArr = to.zone === 'hotbar' ? hotbar : bag;
  if (
    from.index < 0 ||
    from.index >= srcArr.length ||
    to.index < 0 ||
    to.index >= dstArr.length
  ) {
    return storage;
  }

  const srcSlot = srcArr[from.index];
  const dstSlot = dstArr[to.index];
  if (!srcSlot) return storage;

  if (dstSlot && dstSlot.item === srcSlot.item) {
    dstArr[to.index] = {
      item: dstSlot.item,
      count: dstSlot.count + srcSlot.count,
    };
    srcArr[from.index] = null;
  } else {
    dstArr[to.index] = srcSlot;
    srcArr[from.index] = dstSlot;
  }

  return { hotbar, bag };
}

export function loadSurvivalInventory(
  serverId: string,
  playerName: string
): SurvivalStorage {
  const key = `cag_surv_inv_${serverId}_${(playerName || 'player').toLowerCase()}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.hotbar) && Array.isArray(parsed.bag)) {
          return {
            hotbar: normalizeSlotArray(parsed.hotbar, HOTBAR_SLOT_COUNT),
            bag: normalizeSlotArray(parsed.bag, BAG_SLOT_COUNT),
          };
        }
        // Migrate legacy flat record format
        let migrated: SurvivalStorage = {
          hotbar: new Array(HOTBAR_SLOT_COUNT).fill(null),
          bag: new Array(BAG_SLOT_COUNT).fill(null),
        };
        for (const [k, v] of Object.entries(parsed)) {
          if (k in SURVIVAL_ITEMS && Number(v) > 0) {
            migrated = addItemToStorage(
              migrated,
              k as SurvivalItemId,
              Math.round(Number(v))
            );
          }
        }
        return migrated;
      }
    }
  } catch {}
  return createDefaultSurvivalStorage();
}

export function saveSurvivalInventory(
  serverId: string,
  playerName: string,
  storage: SurvivalStorage
): void {
  const key = `cag_surv_inv_${serverId}_${(playerName || 'player').toLowerCase()}`;
  try {
    localStorage.setItem(key, JSON.stringify(storage));
  } catch {}
}

// =========================================================================
// Player Position & Survival State Persistence (Rejoin at Exact Same Spot)
// =========================================================================

export function loadLocalSurvivalPlayerState(
  serverId: string
): SurvivalSavedPlayerState | null {
  const creatorKey = getMyCreatorId();
  const storageKey = `cag_surv_pos_${serverId}_${creatorKey}`;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      Number.isFinite(Number(parsed.x)) &&
      Number.isFinite(Number(parsed.y))
    ) {
      return {
        x: Number(parsed.x),
        y: Number(parsed.y),
        faceRight: parsed.faceRight !== false,
        hp: Math.max(1, Math.min(100, Number(parsed.hp ?? 100))),
        food: Math.max(0, Math.min(100, Number(parsed.food ?? 100))),
        respawnPoint: parsed.respawnPoint || null,
        updatedAt: Number(parsed.updatedAt || 0),
      };
    }
  } catch {}
  return null;
}

export function resolveJoinedPlayerState(
  server: SurvivalServerRecord
): SurvivalSavedPlayerState | null {
  const creatorKey = getMyCreatorId();
  const localState = loadLocalSurvivalPlayerState(server.id);
  const cloudState = server.playerStates?.[creatorKey] || null;
  if (localState && cloudState) {
    return localState.updatedAt >= (cloudState.updatedAt || 0)
      ? localState
      : cloudState;
  }
  return localState || cloudState;
}

export async function saveSurvivalPlayerState(
  serverId: string,
  state: SurvivalSavedPlayerState,
  syncCloud = false
): Promise<void> {
  const creatorKey = getMyCreatorId();
  const storageKey = `cag_surv_pos_${serverId}_${creatorKey}`;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {}

  // Update cached local server record as well
  try {
    const cached = loadLocalServers();
    const idx = cached.findIndex((s) => s.id === serverId);
    if (idx !== -1) {
      cached[idx] = {
        ...cached[idx],
        playerStates: {
          ...(cached[idx].playerStates || {}),
          [creatorKey]: state,
        },
      };
      localStorage.setItem(LOCAL_SERVERS_KEY, JSON.stringify(cached));
    }
  } catch {}

  if (!syncCloud) return;
  try {
    await setDoc(
      doc(db, 'survival_servers', serverId),
      {
        playerStates: {
          [creatorKey]: state,
        },
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `survival_servers/${serverId}`);
  }
}

// =========================================================================
// Real-Time WebSocket Client (/ws/survival)
// =========================================================================

export interface SurvivalWsHandlers {
  onState?: (payload: {
    rules: SurvivalRules;
    blockEdits: Record<string, SurvivalBlockId>;
    players: SurvivalPeerState[];
    chat: SurvivalChatMessage[];
    mobs: SurvivalMob[];
    animals: SurvivalAnimal[];
    worldTime: number;
  }) => void;
  onPeerJoin?: (player: SurvivalPeerState) => void;
  onPeerLeave?: (playerId: string) => void;
  onPeerPos?: (player: SurvivalPeerState) => void;
  onBlockEdit?: (x: number, y: number, blockId: SurvivalBlockId) => void;
  onMobSync?: (mobs: SurvivalMob[], animals: SurvivalAnimal[], worldTime: number) => void;
  onReward?: (payload: {
    coins: number;
    items: Array<{ item: SurvivalItemId; count: number }>;
  }) => void;
  onChat?: (entry: SurvivalChatMessage) => void;
  onRule?: (rule: SurvivalRuleKey, enabled: boolean, rules: SurvivalRules, entry?: SurvivalChatMessage) => void;
}

export class SurvivalWsClient {
  private ws: WebSocket | null = null;
  private pingTimer: number | null = null;
  private closed = false;

  constructor(
    private serverId: string,
    private playerId: string,
    private name: string,
    private avatar: AvatarConfig,
    private seed: number,
    private initialWorldTimeSec: number,
    private initialX: number,
    private initialY: number,
    private initialHp: number,
    private initialRules: SurvivalRules,
    private initialEdits: Record<string, SurvivalBlockId>,
    private handlers: SurvivalWsHandlers
  ) {
    this.connect();
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws/survival`;
  }

  private connect() {
    if (this.closed) return;
    try {
      const socket = new WebSocket(this.getWsUrl());
      this.ws = socket;

      socket.onopen = () => {
        this.send({
          type: 'survival_join',
          serverId: this.serverId,
          playerId: this.playerId,
          name: this.name,
          avatar: stripLocalSkinFromAvatar(this.avatar),
          seed: this.seed,
          worldTimeSec: this.initialWorldTimeSec,
          rules: this.initialRules,
          blockEdits: this.initialEdits,
          x: this.initialX,
          y: this.initialY,
          hp: this.initialHp,
        });
        if (this.pingTimer) window.clearInterval(this.pingTimer);
        this.pingTimer = window.setInterval(() => {
          this.send({ type: 'ping' });
        }, 12_000);
      };

      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data || ''));
          if (!msg || typeof msg.type !== 'string') return;
          if (msg.type === 'survival_state') {
            this.handlers.onState?.({
              rules: { ...DEFAULT_SURVIVAL_RULES, ...(msg.rules || {}) },
              blockEdits: msg.blockEdits || {},
              players: Array.isArray(msg.players) ? msg.players : [],
              chat: Array.isArray(msg.chat) ? msg.chat : [],
              mobs: Array.isArray(msg.mobs) ? msg.mobs : [],
              animals: Array.isArray(msg.animals) ? msg.animals : [],
              worldTime: Number(msg.worldTime ?? this.initialWorldTimeSec),
            });
          } else if (msg.type === 'survival_peer_join' && msg.player) {
            this.handlers.onPeerJoin?.(msg.player);
          } else if (msg.type === 'survival_peer_leave' && msg.playerId) {
            this.handlers.onPeerLeave?.(String(msg.playerId));
          } else if (msg.type === 'survival_peer_pos' && msg.player) {
            this.handlers.onPeerPos?.(msg.player);
          } else if (msg.type === 'survival_block_edit') {
            this.handlers.onBlockEdit?.(
              Number(msg.x),
              Number(msg.y),
              (msg.blockId || 'air') as SurvivalBlockId
            );
          } else if (msg.type === 'survival_mob_sync') {
            this.handlers.onMobSync?.(
              Array.isArray(msg.mobs) ? msg.mobs : [],
              Array.isArray(msg.animals) ? msg.animals : [],
              Number(msg.worldTime || 0)
            );
          } else if (msg.type === 'survival_reward') {
            this.handlers.onReward?.({
              coins: Number(msg.coins || 0),
              items: Array.isArray(msg.items) ? msg.items : [],
            });
          } else if (msg.type === 'survival_chat' && msg.entry) {
            this.handlers.onChat?.(msg.entry);
          } else if (msg.type === 'survival_rule' && msg.rule) {
            this.handlers.onRule?.(
              msg.rule as SurvivalRuleKey,
              Boolean(msg.enabled),
              { ...DEFAULT_SURVIVAL_RULES, ...(msg.rules || {}) },
              msg.entry
            );
          }
        } catch {}
      };

      socket.onclose = () => {
        if (this.pingTimer) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (!this.closed) {
          window.setTimeout(() => this.connect(), 2500);
        }
      };
    } catch {}
  }

  private send(payload: Record<string, any>) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify(payload));
      } catch {}
    }
  }

  isConnected(): boolean {
    return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
  }

  sendPos(pos: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    faceRight: boolean;
    hp: number;
    heldItem: string;
  }) {
    this.send({ type: 'survival_player_pos', ...pos });
  }

  sendBlockEdit(x: number, y: number, blockId: SurvivalBlockId) {
    this.send({ type: 'survival_block_edit', x, y, blockId });
  }

  sendAttack(payload: {
    x: number;
    y: number;
    damage: number;
    targetMobId?: string;
    targetAnimalId?: string;
    fishFromWater?: boolean;
  }) {
    this.send({ type: 'survival_attack', ...payload });
  }

  sendSetTime(worldTimeSec: number) {
    this.send({ type: 'survival_set_time', worldTimeSec });
  }

  sendChat(text: string, system = false) {
    this.send({ type: 'survival_chat', text, system });
  }

  sendRule(rule: SurvivalRuleKey, enabled: boolean) {
    this.send({ type: 'survival_rule', rule, enabled });
  }

  disconnect() {
    this.closed = true;
    if (this.pingTimer) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    this.send({ type: 'survival_leave' });
    try {
      this.ws?.close();
    } catch {}
    this.ws = null;
  }
}
