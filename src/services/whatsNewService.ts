import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { EGG_CATALOG } from './petCatalog';
import { BUILTIN_MUSIC_TRACKS } from './musicEngine';
import {
  BUILTIN_CHRISTMAS_ADDON,
  BUILTIN_HALLOWEEN_ADDON,
  BUILTIN_THANKSGIVING_ADDON,
} from './addonService';

export interface CatalogBlockEntry {
  type: string;
  label: string;
  category: string;
  description: string;
  details?: string;
  whereToFind?: string;
  baseline?: boolean;
}

export type UpdateIconKey =
  | 'sparkles'
  | 'globe'
  | 'message'
  | 'layers'
  | 'music'
  | 'package'
  | 'shield'
  | 'sliders'
  | 'gamepad';

export interface UpdateCatalogItem {
  id: string;
  label: string;
  category: string;
  kindLabel: string;
  description: string;
  details: string;
  whereToFind?: string;
  elementType?: string;
  eggColors?: {
    primary: string;
    secondary: string;
    accent: string;
  };
  iconKey?: UpdateIconKey;
  baseline: boolean;
}

/**
 * Single source of truth for all built-in editor blocks and mechanics.
 * Any newly added block (without baseline: true) is automatically detected
 * and shown in the "Since you were gone, the Cubio Team added" popup.
 */
export const BUILTIN_BLOCKS_CATALOG: CatalogBlockEntry[] = [
  { type: 'grass', label: 'Grass Block', category: 'Terrain', description: 'Solid terrain with grassy top', baseline: true },
  { type: 'ground', label: 'Ground Block', category: 'Terrain', description: 'Solid dirt/stone block', baseline: true },
  { type: 'ice', label: 'Ice Block', category: 'Terrain', description: 'Slippery translucent ice terrain with low friction', baseline: true },
  { type: 'slime', label: 'Slime Block', category: 'Terrain', description: 'Custom-colored sticky jiggling block', baseline: true },
  { type: 'beatblock', label: 'Beat Block', category: 'Terrain', description: 'Alternates between solid and hollow', baseline: true },
  { type: 'water', label: 'Water / Swim Zone', category: 'Terrain', description: 'Buoyant customizable color swim zone', baseline: true },
  { type: 'platform', label: 'Floating Platform', category: 'Terrain', description: 'Pass-through from below', baseline: true },
  { type: 'movingplatform', label: 'Moving Platform', category: 'Terrain', description: 'Glides horizontally or vertically', baseline: true },
  { type: 'fallingplatform', label: 'Falling Platform', category: 'Terrain', description: 'Drops after stepped on, then respawns', baseline: true },
  { type: 'crumble', label: 'Crumble Tile', category: 'Terrain', description: 'Shatters after standing on it', baseline: true },
  { type: 'spike', label: 'Spikes', category: 'Hazards', description: 'Rotatable sharp spikes', baseline: true },
  { type: 'lava', label: 'Lava Pool', category: 'Hazards', description: 'Custom-colored boiling magma hazard', baseline: true },
  { type: 'sawblade', label: 'Moving Sawblade', category: 'Hazards', description: 'Spinning circular sawblade on a track', baseline: true },
  { type: 'spikeball', label: 'Saw Spikeball', category: 'Hazards', description: 'Rolling saw hazard', baseline: true },
  {
    type: 'blackhole',
    label: 'Black Hole',
    category: 'Hazards',
    description: 'Gravitational singularity that pulls nearby players, enemies, and crates into its core',
    details:
      'Creates a warping Cosmic event horizon with customizable Pull Radius and Pull Strength. Anything wandering near is dragged inward toward the lethal singularity core.',
    whereToFind: 'Level Editor -> Hazards',
  },
  { type: 'chaser', label: 'Chaser Enemy', category: 'Enemies', description: 'Patrols and chases on sight', baseline: true },
  { type: 'hopper', label: 'Hopper Enemy', category: 'Enemies', description: 'Leaps toward the player', baseline: true },
  { type: 'flyer', label: 'Flyer Drone', category: 'Enemies', description: 'Airborne swooping drone', baseline: true },
  { type: 'turret', label: 'Plasma Turret', category: 'Enemies', description: 'Aims and fires plasma bolts', baseline: true },
  {
    type: 'shieldguard',
    label: 'Shield Guard',
    category: 'Enemies',
    description: 'Armored front shield blocks head-on hits; jump behind to defeat',
    details:
      'Patrols carrying a heavy steel shield that deflects frontal stomps and pet strikes with sparks. Leap over its back or smash it with a Pushable Crate to take it down.',
    whereToFind: 'Level Editor -> Enemies',
  },
  {
    type: 'spider',
    label: 'Spider',
    category: 'Enemies',
    description: 'Hides on the ceiling until you walk underneath, then drops onto your head',
    details:
      'Snaps up onto the ceiling overhead and drops down on a silk web when you pass underneath. Once latched onto your head, spam E 5 times within 2 seconds to defeat it before it kills you.',
    whereToFind: 'Level Editor -> Enemies',
  },
  { type: 'boss', label: 'Boss Enemy', category: 'Enemies', description: 'Multi-HP armored boss', baseline: true },
  {
    type: 'dragonegg',
    label: 'Dragon Egg',
    category: 'Enemies',
    description: 'Hatches after a countdown into a winged dragon breathing Ice, Fire, or Rock',
    details:
      'Places an incubating Dragon Egg with customizable hatch timer and breath type (Random, Ice, Fire, or Rock). Once hatched, the flying dragon hunts nearby players and breathes elemental attacks.',
    whereToFind: 'Level Editor -> Enemies',
  },
  { type: 'spawn', label: 'Spawn Point', category: 'Interactive', description: 'Player starting location', baseline: true },
  { type: 'spring', label: 'Spring Pad', category: 'Interactive', description: 'High-bounce pad', baseline: true },
  { type: 'bouncewall', label: 'Bounce Wall', category: 'Interactive', description: 'Elastic wall-jump launcher', baseline: true },
  { type: 'boostpad', label: 'Boost Pad', category: 'Interactive', description: 'High-speed directional launcher', baseline: true },
  { type: 'windfan', label: 'Wind Fan', category: 'Interactive', description: 'Directional air stream', baseline: true },
  { type: 'bumperorb', label: 'Bumper Orb', category: 'Interactive', description: 'Pinball knockback bumper', baseline: true },
  { type: 'switchblock', label: 'Floor Switch', category: 'Interactive', description: 'Toggles matching Bridge Blocks', baseline: true },
  { type: 'bridgeblock', label: 'Bridge Block', category: 'Interactive', description: 'Retractable bridge controlled by switches', baseline: true },
  { type: 'trigger', label: 'Trigger', category: 'Interactive', description: 'Hidden logic trigger block', baseline: true },
  { type: 'spawner', label: 'Enemy Spawner', category: 'Interactive', description: 'Spawns enemies on interval', baseline: true },
  { type: 'portal', label: 'Portal', category: 'Interactive', description: 'Channel-paired teleporter', baseline: true },
  { type: 'gravityflip', label: 'Gravity Flip', category: 'Interactive', description: 'Reverses gravity', baseline: true },
  { type: 'scaleblock', label: 'Scale Block', category: 'Interactive', description: 'Resizes players and enemies 2x bigger, 2x smaller, or 1x normal', baseline: true },
  { type: 'invisibilitytoken', label: 'Invisibility Token', category: 'Interactive', description: 'Grants timed invisibility for a map-maker chosen duration', baseline: true },
  { type: 'key', label: 'Key', category: 'Interactive', description: 'Unlocks matching Doors & Chests', baseline: true },
  { type: 'lockeddoor', label: 'Locked Door', category: 'Interactive', description: 'Solid barrier requiring a key', baseline: true },
  {
    type: 'door',
    label: 'Interactive Door',
    category: 'Interactive',
    description: 'Base-game doorway you can toggle open/closed or warp through with E',
    details:
      'Press E next to an Interactive Door to swing it open or shut, or set Door Mode to Warp to teleport between matching Channel doors.',
    whereToFind: 'Level Editor -> Interactive & Goals',
  },
  {
    type: 'cubio_npc',
    label: 'Cubio NPC',
    category: 'NPC Extension',
    description: 'Autonomous CubioAI character powered by cubio-v3 with gravity, text chat, and voice conversation',
    details:
      'Give your Cubio NPC any name and optional personality, or leave instructions blank so cubio-v3 runs conversations autonomously. NPCs now fall with gravity onto floors and respond to E text or microphone voice.',
    whereToFind: 'Level Editor -> Extensions (requires NPC Extension)',
  },
  {
    type: 'npc_car',
    label: 'NPC Car',
    category: 'Car Extension',
    description: 'Cruising CubioAI car that patrols flat routes and carries players on its roof',
    details: 'Requires the Car Extension. Powered by cubio-v3 autonomous navigation.',
    whereToFind: 'Level Editor -> Extensions (requires Car Extension)',
  },
  {
    type: 'car_truck',
    label: 'Truck',
    category: 'Car Extension',
    description: 'Wide cargo truck moving across terrain with a tall rideable trailer',
    details: 'Requires the Car Extension. Useful as a moving bridge or traffic hazard.',
    whereToFind: 'Level Editor -> Extensions (requires Car Extension)',
  },
  {
    type: 'car_sportscar',
    label: 'Sports Car',
    category: 'Car Extension',
    description: 'High-speed turbo coupe cruising rapidly along tracks',
    details: 'Requires the Car Extension.',
    whereToFind: 'Level Editor -> Extensions (requires Car Extension)',
  },
  {
    type: 'car_bus',
    label: 'Bus',
    category: 'Car Extension',
    description: 'Long passenger bus creating a wide rolling platform',
    details: 'Requires the Car Extension.',
    whereToFind: 'Level Editor -> Extensions (requires Car Extension)',
  },
  {
    type: 'car_train',
    label: 'Train Obstacle',
    category: 'Car Extension',
    description: 'Fast locomotive and railcars sweeping across crossings on a timer',
    details: 'Requires the Car Extension. Watch the warning beacon and clear the track before the train sweeps past, or lay Train Tracks to guide its route.',
    whereToFind: 'Level Editor -> Extensions (requires Car Extension)',
  },
  {
    type: 'car_train_track',
    label: 'Train Track',
    category: 'Car Extension',
    description: 'Placeable rail track segment that controls where trains travel',
    details: 'Requires the Car Extension. Chain Train Track segments together near a Train Obstacle so it follows your exact path and elevation.',
    whereToFind: 'Level Editor -> Extensions (requires Car Extension)',
  },
  {
    type: 'exp_giant_3x',
    label: '3x Giant Elixir',
    category: 'Cubio Expansion Pack',
    description: 'Temporarily grows Cubio 3x larger and smashes crumble blocks and enemies',
    details: 'Requires the Cubio Expansion Pack. Become 3x giant to stomp enemies and break right through crumble tiles.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_enemy_morph',
    label: 'Enemy Morph Mask',
    category: 'Cubio Expansion Pack',
    description: 'Disguises Cubio as a Chaser, Hopper, or Flyer so enemies leave you alone',
    details: 'Requires the Cubio Expansion Pack. Morph into Chaser, Hopper (extra jump height), or Flyer (midair glide) while blending past enemies.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_magnet',
    label: 'Coin Magnet',
    category: 'Cubio Expansion Pack',
    description: 'Pulls nearby Coins and Star Coins straight to Cubio',
    details: 'Requires the Cubio Expansion Pack. Creates a magnetic field around your player that attracts coins from afar.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_slowmo',
    label: 'Time Slowmo',
    category: 'Cubio Expansion Pack',
    description: 'Slows down enemies and turrets while keeping Cubio at full speed',
    details: 'Requires the Cubio Expansion Pack. Temporarily slows chasers, hoppers, flyers, spikeballs, and turrets.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_phase',
    label: 'Phase Ghost',
    category: 'Cubio Expansion Pack',
    description: 'Turns translucent with gentle hover and passes safely through spikes and enemies',
    details: 'Requires the Cubio Expansion Pack. Glide safely past spikes, lasers, sawblades, and enemies.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_rainbow_bounce',
    label: 'Rainbow Bounce Block',
    category: 'Cubio Expansion Pack',
    description: 'Solid prism glass block that launches Cubio sky-high with rainbow sparks',
    details: 'Requires the Cubio Expansion Pack. Stand on top to launch upward automatically, or hold Jump for an extra-high prism boost.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_surprise_box',
    label: 'Mystery Surprise Box',
    category: 'Cubio Expansion Pack',
    description: 'Solid ? prize block that bursts confetti and awards +3 bonus coins on bump or step',
    details: 'Requires the Cubio Expansion Pack. Bonk from underneath or step on top to pop confetti and earn +3 bonus coins.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_turbo_ice',
    label: 'Turbo Slide Block',
    category: 'Cubio Expansion Pack',
    description: 'Neon cyan speed-slide glass surface for super-fast momentum and spark trails',
    details: 'Requires the Cubio Expansion Pack. Sprint across Turbo Slide Blocks for boosted acceleration, top speed, and cyan spark trails.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  {
    type: 'exp_zero_g_zone',
    label: 'Moon Bubble Block',
    category: 'Cubio Expansion Pack',
    description: 'Translucent zero-gravity glass field where Cubio floats and glides in midair',
    details: 'Requires the Cubio Expansion Pack. Drift weightlessly inside Moon Bubble fields and steer up or down smoothly with Jump and Down.',
    whereToFind: 'Level Editor -> Extensions (requires Cubio Expansion Pack)',
  },
  { type: 'chest', label: 'Treasure Chest', category: 'Interactive', description: 'Bursts coins when unlocked', baseline: true },
  { type: 'coin', label: 'Coin', category: 'Interactive', description: 'Collectible currency coin', baseline: true },
  {
    type: 'starcoin',
    label: 'Star Coin',
    category: 'Interactive',
    description: 'Large secret Star Coin (maps using Star Coins require 3)',
    details:
      'Place 3 Star Coins in your level as optional secret challenges. Each Star Coin collected awards +5 bonus wallet coins, fills one of the 3 slots on the gameplay HUD, and is tracked on the Victory screen. Any level using Star Coins must contain all 3 before verifying or publishing.',
    whereToFind: 'Level Editor -> Interactive & Goals',
  },
  {
    type: 'crate',
    label: 'Pushable Crate',
    category: 'Interactive',
    description: 'Physics box you can push, stack, hold switches with, or block bolts',
    details:
      'Push crates horizontally across floors, jump onto or stack them to reach high ledges, ride moving platforms with them, hold down Floor Switches, and shield yourself from Plasma Turret and Boss bolts. If knocked into lava or the void, crates respawn automatically when respawn is enabled.',
    whereToFind: 'Level Editor -> Interactive & Goals',
  },
  {
    type: 'fogzone',
    label: 'Fog Zone',
    category: 'Props',
    description: 'Dark mist zone lit by players, lanterns, jack-o-lanterns, and lava',
    details:
      'Covers an area in atmospheric darkness with adjustable density, tint color, and light radius. Players, Street Lanterns, Jack-o-Lanterns, Lava, Star Coins, Goals, and Portals carve glowing radial light circles through the fog as you explore.',
    whereToFind: 'Level Editor -> Props & Visuals',
  },
  {
    type: 'gravitypipe',
    label: 'Gravity Pipe',
    category: 'Interactive',
    description: 'Bends slightly for normal players, creaks and collapses under big players or too many enemies',
    details:
      'Weight-sensitive steel pipe platform. Normal players make it sag gently; if a giant scaled player stands on it or too many enemies pile onto it, it creaks, cracks, and collapses before repairing itself.',
    whereToFind: 'Level Editor -> Terrain & Platforms',
  },
  {
    type: 'trapdoor',
    label: 'Trapdoor',
    category: 'Interactive',
    description: 'Hinged hatch that swings open so players can fall through',
    details:
      'Stepping onto a Trapdoor unlatches it and swings the hatch open downward so players drop through (press Down to drop immediately). It closes again automatically after a short delay.',
    whereToFind: 'Level Editor -> Terrain & Platforms',
  },
  { type: 'checkpoint', label: 'Checkpoint', category: 'Interactive', description: 'Mid-level respawn point', baseline: true },
  { type: 'flag', label: 'Checkered Flag', category: 'Interactive', description: 'Goal finish line', baseline: true },
  { type: 'coinvault', label: 'Coin Vault', category: 'Interactive', description: 'Unlocks after all coins collected', baseline: true },
  { type: 'tree', label: 'Adaptive Tree', category: 'Props', description: 'Theme-adaptive tree', baseline: true },
  { type: 'pinetree', label: 'Pine Tree', category: 'Props', description: 'Theme-adaptive pine tree', baseline: true },
  { type: 'bush', label: 'Foliage Bush', category: 'Props', description: 'Decorative bush', baseline: true },
  { type: 'flower', label: 'Wildflowers', category: 'Props', description: 'Theme-matched blossoms', baseline: true },
  { type: 'rock', label: 'Mossy Rock', category: 'Props', description: 'Rock boulder prop', baseline: true },
  { type: 'lantern', label: 'Street Lantern', category: 'Props', description: 'Glowing lamp post', baseline: true },
  { type: 'fence', label: 'Wooden Fence', category: 'Props', description: 'Pass-through wooden fence', baseline: true },
  { type: 'signpost', label: 'Signpost', category: 'Props', description: 'Trail sign prop', baseline: true },
  { type: 'text', label: 'Floating Text', category: 'Props', description: 'Rotatable text prop', baseline: true },
  { type: 'arrow', label: 'Arrow', category: 'Props', description: 'Rotatable directional arrow', baseline: true },
];

interface PlatformFeatureEntry {
  id: string;
  label: string;
  category: string;
  description: string;
  details: string;
  whereToFind?: string;
  iconKey: UpdateIconKey;
  baseline?: boolean;
}

/**
 * Platform-level capabilities & updates outside of individual editor blocks.
 * Adding a new entry here (without baseline: true) automatically triggers the update popup.
 */
export const PLATFORM_FEATURES_CATALOG: PlatformFeatureEntry[] = [
  {
    id: 'embed_maps',
    label: 'Map Embedding (/embed)',
    category: 'Sharing',
    description: 'Embed any Cubio map on external websites',
    details:
      'Use /embed/{mapCode} to embed playable Cubio maps on another site while keeping main Cubio pages protected from framing.',
    whereToFind: 'Explore / Share Map -> /embed/{code}',
    iconKey: 'globe',
    baseline: true,
  },
  {
    id: 'chat_enhancements',
    label: 'Chat Reactions & Map Previews',
    category: 'Social',
    description: 'Share map cards, send invites, react to messages, and clear daily at midnight',
    details:
      'Attach interactive map previews in chat rooms, send instant party invites, react to messages, and enjoy clean rooms with automatic midnight resets.',
    whereToFind: 'Home -> Chat',
    iconKey: 'message',
    baseline: true,
  },
  {
    id: 'liquid_glass_settings',
    label: 'Liquid Glass & Apple Glass Mode',
    category: 'Display',
    description: 'Adaptive Liquid Glass visuals with a Settings toggle',
    details:
      'Enables translucent Liquid Glass refraction on supported Apple devices with clean frosted glass fallbacks elsewhere, plus a toggle in Settings.',
    whereToFind: 'Home -> Settings',
    iconKey: 'sliders',
    baseline: true,
  },
  {
    id: 'terms_and_accounts',
    label: 'Required Accounts & Terms of Service',
    category: 'Account',
    description: 'Sign-in flow with playable tutorial lander and /terms agreement',
    details:
      'First-time visitors can test the tutorial map before creating an account or signing in and accepting the Terms of Service.',
    whereToFind: '/terms',
    iconKey: 'shield',
    baseline: true,
  },
  {
    id: 'cosmic_theme',
    label: 'Cosmic Theme & Black Holes',
    category: 'Themes',
    description: 'Deep nebula skybox, twinkling parallax starfields, and gravitational Black Hole hazards',
    details:
      'Switch any level or theme zone to the new Cosmic theme for deep-space nebula gradients and starry atmosphere, and drop Black Holes that warp trajectories.',
    whereToFind: 'Level Editor -> Settings / Theme',
    iconKey: 'sparkles',
  },
  {
    id: 'extensions_hub_v5',
    label: 'Official Extensions (/extensions)',
    category: 'Extensions',
    description: 'Official add-on packs you can enable right inside Cubio — zero computer downloads',
    details:
      'Open /extensions from the App Grid to add and toggle official-only Extension packs just like built-in Add-ons. Maps using an extension ask players to enable that official pack before playing.',
    whereToFind: 'Home App Grid -> Extensions (/extensions)',
    iconKey: 'package',
  },
  {
    id: 'cubio_ai_v3_expansion_v6',
    label: 'Cubio AI v3 & Expansion Pack',
    category: 'Version 6.0',
    description: 'Upgraded cubio-v3 engine, Cubio Expansion Pack powerups & fun blocks, Train Tracks, NPC gravity, and flush Project Stitch merging',
    details:
      'Enable the official Cubio Expansion Pack in /extensions for 3x Giant, Enemy Morph, Magnet, Slowmo, Phase Ghost, Rainbow Bounce, Mystery Surprise Box, Turbo Slide, and Moon Bubble blocks. Cubio AI v3 synthesizes varied layouts trained on PaperWhite & Retro design grammar, merges Project Stitch courses smoothly without wood seams, and makes NPCs genuinely smart.',
    whereToFind: 'App Grid -> Extensions (/extensions) & Editor -> Create with Cubio.ai',
    iconKey: 'sparkles',
  },
];

// Existing baseline IDs so new eggs, tracks, or addons added in future updates are detected automatically.
const BASELINE_EGG_IDS = new Set([
  'grasslands',
  'ocean',
  'jungle',
  'volcano',
  'thanksgiving',
  'holiday',
  'halloween',
  'cosmic',
  'ice',
]);

const BASELINE_MUSIC_IDS = new Set([
  'sunny_meadow',
  'sky_cloud',
  'neon_dash',
  'midnight_boss',
  'crystal_cavern',
  'retro_arcade',
  'haunted_manor',
  'winter_frost',
  'pumpkin_carnival',
  'starlight_ambient',
]);

const BASELINE_ADDON_IDS = new Set([
  BUILTIN_HALLOWEEN_ADDON.id,
  BUILTIN_CHRISTMAS_ADDON.id,
  BUILTIN_THANKSGIVING_ADDON.id,
]);

/**
 * Dynamically gathers all live items across blocks, platform features, eggs, music tracks,
 * and built-in seasonal addons. Anything newly added to any catalog is discovered automatically.
 */
export function getAllCatalogUpdateItems(): UpdateCatalogItem[] {
  const items: UpdateCatalogItem[] = [];

  for (const block of BUILTIN_BLOCKS_CATALOG) {
    items.push({
      id: `block:${block.type}`,
      label: block.label,
      category: block.category,
      kindLabel: 'Level Block',
      description: block.description,
      details:
        block.details ||
        `${block.description}. Place this block inside the Level Editor under ${block.category} and customize its properties in the inspector.`,
      whereToFind: block.whereToFind || `Level Editor -> ${block.category}`,
      elementType: block.type,
      baseline: Boolean(block.baseline),
    });
  }

  for (const feat of PLATFORM_FEATURES_CATALOG) {
    items.push({
      id: `feature:${feat.id}`,
      label: feat.label,
      category: feat.category,
      kindLabel: 'Feature',
      description: feat.description,
      details: feat.details,
      whereToFind: feat.whereToFind,
      iconKey: feat.iconKey,
      baseline: Boolean(feat.baseline),
    });
  }

  for (const egg of EGG_CATALOG) {
    items.push({
      id: `egg:${egg.id}`,
      label: egg.name,
      category: 'Pets',
      kindLabel: 'Pet Egg',
      description: egg.description,
      details: `${egg.description} Costs ${egg.cost} coins in the Pets Hatchery and can hatch ${egg.petIds.length} unique companions.`,
      whereToFind: 'Pets -> Hatch Eggs',
      eggColors: {
        primary: egg.primaryColor,
        secondary: egg.secondaryColor,
        accent: egg.accentColor,
      },
      baseline: BASELINE_EGG_IDS.has(egg.id),
    });
  }

  for (const track of BUILTIN_MUSIC_TRACKS) {
    items.push({
      id: `music:${track.id}`,
      label: track.title,
      category: 'Audio',
      kindLabel: 'Music Track',
      description: `${track.mood} built-in soundtrack`,
      details: `"${track.title}" (${track.mood}, ${track.track.bpm} BPM) can be selected as background music for any level in the Level Editor music picker.`,
      whereToFind: 'Level Editor -> Map Music',
      iconKey: 'music',
      baseline: BASELINE_MUSIC_IDS.has(track.id),
    });
  }

  for (const addon of [
    BUILTIN_HALLOWEEN_ADDON,
    BUILTIN_CHRISTMAS_ADDON,
    BUILTIN_THANKSGIVING_ADDON,
  ]) {
    items.push({
      id: `addon:${addon.id}`,
      label: addon.title,
      category: 'Addons',
      kindLabel: 'Addon Pack',
      description: addon.description,
      details: `${addon.description} Toggle this pack anytime inside the Addon Hub to unlock its themed props and visuals.`,
      whereToFind: 'Home -> Addons',
      iconKey: 'package',
      baseline: BASELINE_ADDON_IDS.has(addon.id),
    });
  }

  return items;
}

const SEEN_UPDATES_STORAGE_PREFIX = 'cubio_seen_update_ids_v1:';

function readLocalSeenIds(profileId: string): string[] | null {
  try {
    const raw = localStorage.getItem(`${SEEN_UPDATES_STORAGE_PREFIX}${profileId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((v): v is string => typeof v === 'string');
    }
  } catch {}
  return null;
}

function writeLocalSeenIds(profileId: string, ids: string[]): void {
  try {
    localStorage.setItem(`${SEEN_UPDATES_STORAGE_PREFIX}${profileId}`, JSON.stringify(ids));
  } catch {}
}

/**
 * Checks whether any new blocks, eggs, music tracks, addons, or platform features have been
 * added since the user's last acknowledged session (checking both localStorage and Firestore).
 */
export async function checkPendingCubioUpdates(profileId: string): Promise<UpdateCatalogItem[]> {
  if (!profileId) return [];
  const allItems = getAllCatalogUpdateItems();
  const localSeen = readLocalSeenIds(profileId);

  let cloudSeen: string[] | null = null;
  const profilePath = `profiles/${profileId}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', profileId));
    if (snap.exists()) {
      const data = snap.data();
      if (typeof data?.seenUpdateIdsJson === 'string' && data.seenUpdateIdsJson.trim()) {
        const parsed = JSON.parse(data.seenUpdateIdsJson);
        if (Array.isArray(parsed)) {
          cloudSeen = parsed.filter((v): v is string => typeof v === 'string');
        }
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, profilePath);
  }

  // First time tracking updates for this account: show the latest additions (non-baseline items).
  if (localSeen === null && cloudSeen === null) {
    return allItems.filter((item) => !item.baseline);
  }

  const mergedSeen = new Set<string>([...(localSeen || []), ...(cloudSeen || [])]);
  if (cloudSeen && (!localSeen || mergedSeen.size > localSeen.length)) {
    writeLocalSeenIds(profileId, Array.from(mergedSeen));
  }

  return allItems.filter((item) => !mergedSeen.has(item.id));
}

/**
 * Marks all currently known catalog items as seen for this player so only future additions
 * trigger the "Since you were gone, the Cubio Team added" popup again.
 */
export async function acknowledgeCubioUpdates(profileId: string): Promise<void> {
  if (!profileId) return;
  const allIds = getAllCatalogUpdateItems().map((item) => item.id);
  const existingLocal = readLocalSeenIds(profileId) || [];
  const merged = Array.from(new Set<string>([...existingLocal, ...allIds]));

  writeLocalSeenIds(profileId, merged);

  const profilePath = `profiles/${profileId}`;
  try {
    await setDoc(
      doc(db, 'profiles', profileId),
      {
        id: profileId,
        seenUpdateIdsJson: JSON.stringify(merged),
        lastSeenUpdateAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, profilePath);
  }
}
