import { ElementType, PluginWordBlock } from '../types';

export interface PaletteItem {
  type: ElementType;
  label: string;
  defaultW: number;
  defaultH: number;
  color: string;
  desc: string;
  customImg?: string;
  behavior?: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  pluginId?: string;
  pluginItemId?: string;
  pluginBlocks?: PluginWordBlock[];
  pluginCode?: string;
  pluginUseCustomCode?: boolean;
  pluginBaseBehavior?: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
}

export const ELEMENT_PALETTE: PaletteItem[] = [
  { type: 'grass', label: 'Grass Block', defaultW: 160, defaultH: 64, color: '#22c55e', desc: 'Solid terrain with grassy top' },
  { type: 'ground', label: 'Ground Block', defaultW: 160, defaultH: 64, color: '#78350f', desc: 'Solid dirt/stone block' },
  { type: 'ice', label: 'Ice Block', defaultW: 160, defaultH: 64, color: '#38bdf8', desc: 'Slippery translucent ice terrain with low friction' },
  { type: 'slime', label: 'Slime Block', defaultW: 96, defaultH: 64, color: '#22c55e', desc: 'Giggles when touched, slows movement & reduces jump height' },
  { type: 'beatblock', label: 'Beat Block', defaultW: 64, defaultH: 64, color: '#ef4444', desc: 'Swaps every 3s between solid & hollow (Red/Blue or Green/Purple)' },
  { type: 'water', label: 'Water / Swim Zone', defaultW: 160, defaultH: 96, color: '#0ea5e9', desc: 'Translucent buoyant swim zone (hold jump to swim up)' },
  { type: 'platform', label: 'Floating Platform', defaultW: 120, defaultH: 24, color: '#b45309', desc: 'Pass through from below' },
  { type: 'movingplatform', label: 'Moving Platform', defaultW: 120, defaultH: 24, color: '#0ea5e9', desc: 'Glides along a horizontal or vertical path' },
  { type: 'fallingplatform', label: 'Falling Platform', defaultW: 96, defaultH: 24, color: '#f59e0b', desc: 'Shakes and drops after you step on it, then respawns' },
  { type: 'crumble', label: 'Crumble Tile', defaultW: 64, defaultH: 32, color: '#a8a29e', desc: 'Cracks and shatters shortly after standing on it' },
  { type: 'gravitypipe', label: 'Gravity Pipe', defaultW: 128, defaultH: 32, color: '#64748b', desc: 'Bends slightly for normal players; creaks, cracks & collapses when big or overloaded with enemies' },
  { type: 'trapdoor', label: 'Trapdoor', defaultW: 64, defaultH: 16, color: '#92400e', desc: 'Hinged hatch that swings open when stepped on so players fall through' },
  { type: 'spike', label: 'Spikes', defaultW: 96, defaultH: 32, color: '#ef4444', desc: 'Scalable sharp spikes hazard' },
  { type: 'lava', label: 'Lava Pool', defaultW: 192, defaultH: 64, color: '#f97316', desc: 'Scalable sizzling deadly magma' },
  { type: 'sawblade', label: 'Moving Sawblade', defaultW: 44, defaultH: 44, color: '#f43f5e', desc: 'Spinning circular sawblade gliding along a track' },
  { type: 'blackhole', label: 'Black Hole', defaultW: 48, defaultH: 48, color: '#a855f7', desc: 'Gravitational singularity that pulls players, crates, and enemies toward its lethal core' },
  { type: 'chaser', label: 'Chaser Enemy', defaultW: 30, defaultH: 30, color: '#dc2626', desc: 'Patrols and chases the player on sight' },
  { type: 'hopper', label: 'Hopper Enemy', defaultW: 30, defaultH: 30, color: '#10b981', desc: 'Leaps toward you; stomp top to defeat' },
  { type: 'flyer', label: 'Flyer Drone', defaultW: 34, defaultH: 26, color: '#9333ea', desc: 'Airborne swooper; stomp top to defeat' },
  { type: 'turret', label: 'Plasma Turret', defaultW: 32, defaultH: 34, color: '#ea580c', desc: 'Aims & shoots plasma bolts; stomp to disable' },
  { type: 'boss', label: 'Boss Enemy', defaultW: 64, defaultH: 64, color: '#991b1b', desc: 'Armored boss (1 per map max); leaps, fires plasma & takes multiple stomps' },
  { type: 'spikeball', label: 'Saw Spikeball', defaultW: 32, defaultH: 32, color: '#f43f5e', desc: 'Fast rolling saw hazard (do not stomp!)' },
  { type: 'shieldguard', label: 'Shield Guard', defaultW: 34, defaultH: 34, color: '#64748b', desc: 'Armored knight with a heavy front shield; jump behind it or hit with a crate to defeat' },
  { type: 'spider', label: 'Spider', defaultW: 32, defaultH: 26, color: '#581c87', desc: 'Hides on the ceiling until you walk underneath, then drops on your head — spam E 5x in 2s to kill it!' },
  { type: 'dragonegg', label: 'Dragon Egg', defaultW: 38, defaultH: 44, color: '#f97316', desc: 'Hatches after a countdown into a flying dragon that breathes Ice, Fire, or Rock' },
  { type: 'flag', label: 'Checkered Flag', defaultW: 40, defaultH: 80, color: '#facc15', desc: 'The goal finish line' },
  { type: 'coinvault', label: 'Coin Vault', defaultW: 48, defaultH: 64, color: '#facc15', desc: 'Unlocks only once all coins are collected' },
  { type: 'spawn', label: 'Spawn Point', defaultW: 32, defaultH: 32, color: '#38bdf8', desc: 'Player start location' },
  { type: 'spring', label: 'Spring Pad', defaultW: 32, defaultH: 32, color: '#ec4899', desc: 'Super bounce launch' },
  { type: 'bouncewall', label: 'Bounce Wall', defaultW: 32, defaultH: 96, color: '#ec4899', desc: 'Elastic wall that kicks players away & up for wall jumps' },
  { type: 'boostpad', label: 'Boost Pad', defaultW: 64, defaultH: 18, color: '#22d3ee', desc: 'High-speed directional launcher strip' },
  { type: 'windfan', label: 'Wind Fan', defaultW: 48, defaultH: 32, color: '#38bdf8', desc: 'Blows an air updraft or directional wind stream across gaps' },
  { type: 'bumperorb', label: 'Bumper Orb', defaultW: 42, defaultH: 42, color: '#ec4899', desc: 'Circular pinball bumper that knocks players away on contact' },
  { type: 'switchblock', label: 'Floor Switch', defaultW: 44, defaultH: 18, color: '#ef4444', desc: 'Color-coded switch that toggles matching Bridge Blocks open/solid' },
  { type: 'bridgeblock', label: 'Bridge Block', defaultW: 96, defaultH: 24, color: '#ef4444', desc: 'Retractable bridge/gate toggled solid or hollow by matching Switches' },
  { type: 'pressureplate', label: 'Pressure Plate', defaultW: 52, defaultH: 16, color: '#f59e0b', desc: 'Pressed by players or crates; wire to doors, moving platforms, bridges, trapdoors, or lasers' },
  { type: 'lever', label: 'Lever', defaultW: 36, defaultH: 44, color: '#06b6d4', desc: 'Press E to flip ON/OFF; wire to doors, moving platforms, bridges, trapdoors, or lasers' },
  { type: 'logictimer', label: 'Logic Timer', defaultW: 44, defaultH: 44, color: '#8b5cf6', desc: 'Pulse, delay, or countdown timer block for timed escape rooms and puzzle doors' },
  { type: 'logicgate', label: 'Logic Gate', defaultW: 46, defaultH: 36, color: '#10b981', desc: 'Combine multiple switches/plates using AND, OR, NOT, or XOR logic' },
  { type: 'trigger', label: 'Trigger', defaultW: 64, defaultH: 64, color: '#38bdf8', desc: 'Hidden in-game logic block with shape, event trigger, and outputs' },
  { type: 'spawner', label: 'Enemy Spawner', defaultW: 48, defaultH: 48, color: '#ef4444', desc: 'Spawns chosen enemies every N seconds forever or up to 1-100 max' },
  { type: 'portal', label: 'Portal', defaultW: 36, defaultH: 56, color: '#06b6d4', desc: 'Teleports to matching channel portal' },
  { type: 'gravityflip', label: 'Gravity Flip', defaultW: 36, defaultH: 36, color: '#8b5cf6', desc: 'Flips player gravity upside-down or back' },
  { type: 'scaleblock', label: 'Scale Block', defaultW: 48, defaultH: 48, color: '#10b981', desc: 'Resizes players and enemies 2x bigger, 2x smaller, or back to 1x' },
  { type: 'invisibilitytoken', label: 'Invisibility Token', defaultW: 32, defaultH: 32, color: '#38bdf8', desc: 'Collectible token that turns the player invisible for a chosen duration' },
  { type: 'key', label: 'Key', defaultW: 26, defaultH: 26, color: '#facc15', desc: 'Collect to unlock a matching Locked Door or Treasure Chest' },
  { type: 'lockeddoor', label: 'Locked Door', defaultW: 36, defaultH: 64, color: '#eab308', desc: 'Solid barrier opened with a matching colored Key' },
  { type: 'chest', label: 'Treasure Chest', defaultW: 48, defaultH: 40, color: '#b45309', desc: 'Unlocked with a Pirate Key to burst out a rain of collectible coins' },
  { type: 'coin', label: 'Coin', defaultW: 24, defaultH: 24, color: '#eab308', desc: 'Collectible bonus coin' },
  { type: 'starcoin', label: 'Star Coin', defaultW: 44, defaultH: 44, color: '#f59e0b', desc: 'Big secret Star Coin (must place 3 if used)' },
  { type: 'crate', label: 'Pushable Crate', defaultW: 40, defaultH: 40, color: '#b45309', desc: 'Pushable & stackable physics crate; presses switches & blocks bolts' },
  { type: 'checkpoint', label: 'Checkpoint', defaultW: 32, defaultH: 60, color: '#10b981', desc: 'Mid-stage respawn point' },
  { type: 'text', label: 'Floating Text', defaultW: 140, defaultH: 40, color: '#38bdf8', desc: 'Rotatable pass-through text' },
  { type: 'arrow', label: 'Arrow', defaultW: 48, defaultH: 48, color: '#38bdf8', desc: 'Rotatable pass-through arrow' },
  { type: 'fogzone', label: 'Fog Zone', defaultW: 520, defaultH: 360, color: '#475569', desc: 'Dark mist zone lit up by players, lanterns, jack-o-lanterns, and lava' },
  { type: 'tree', label: 'Adaptive Tree', defaultW: 80, defaultH: 112, color: '#22c55e', desc: 'Lush tree whose leaves adapt to your grass & theme color' },
  { type: 'pinetree', label: 'Pine Tree', defaultW: 64, defaultH: 112, color: '#16a34a', desc: 'Tall pine tree that adapts to the grass & theme color' },
  { type: 'bush', label: 'Foliage Bush', defaultW: 64, defaultH: 36, color: '#22c55e', desc: 'Adaptive foliage bush with theme-colored blossoms' },
  { type: 'flower', label: 'Wildflowers', defaultW: 36, defaultH: 32, color: '#f472b6', desc: 'Decorative blossoms adapting to grass & accent colors' },
  { type: 'rock', label: 'Mossy Rock', defaultW: 48, defaultH: 34, color: '#64748b', desc: 'Sculpted boulder topped with theme-matching moss' },
  { type: 'lantern', label: 'Street Lantern', defaultW: 32, defaultH: 72, color: '#fde047', desc: 'Glowing iron lamp post tinted by the zone theme' },
  { type: 'fence', label: 'Wooden Fence', defaultW: 80, defaultH: 36, color: '#b45309', desc: 'Pass-through wooden fence matching theme wood' },
  { type: 'signpost', label: 'Signpost', defaultW: 40, defaultH: 48, color: '#b45309', desc: 'Wooden trail sign matching theme platforms' },
  { type: 'conveyor', label: 'Conveyor Belt', defaultW: 128, defaultH: 24, color: '#38bdf8', desc: 'Rolling solid belt that pushes players left or right' },
  { type: 'glassblock', label: 'Glass Block', defaultW: 96, defaultH: 48, color: '#bae6fd', desc: 'Frosted blurred transparent glass solid block' },
  { type: 'dashring', label: 'Dash Ring', defaultW: 44, defaultH: 44, color: '#0ea5e9', desc: 'Aerial boost ring that rockets players forward and up' },
  { type: 'laserbeam', label: 'Laser Emitter', defaultW: 32, defaultH: 96, color: '#f43f5e', desc: 'Cycling laser hazard beam that pulses on and off' },
  { type: 'shieldorb', label: 'Shield Orb', defaultW: 32, defaultH: 32, color: '#fde047', desc: 'Collectible energy shield that absorbs 1 hazard hit' },
  { type: 'cloudpad', label: 'Bouncy Cloud', defaultW: 96, defaultH: 24, color: '#ffffff', desc: 'Soft floating cloud platform that bounces players upward' },
  { type: 'metal', label: 'Metal Block', defaultW: 96, defaultH: 48, color: '#94a3b8', desc: 'Riveted brushed steel solid structural block' },
  { type: 'brick', label: 'Brick Block', defaultW: 96, defaultH: 48, color: '#b91c1c', desc: 'Classic masonry brick solid building block' },
  { type: 'wood', label: 'Wood Block', defaultW: 96, defaultH: 48, color: '#92400e', desc: 'Sturdy timber plank solid building block' },
  { type: 'stone', label: 'Stone Block', defaultW: 96, defaultH: 48, color: '#64748b', desc: 'Carved ashlar stone solid castle block' },
  { type: 'girder', label: 'Steel Girder', defaultW: 128, defaultH: 24, color: '#475569', desc: 'Solid industrial steel cross-brace beam' },
  { type: 'scaffold', label: 'Scaffold', defaultW: 96, defaultH: 48, color: '#d97706', desc: 'Pass-through frame deck you can jump onto from below' },
  { type: 'pillar', label: 'Pillar', defaultW: 32, defaultH: 128, color: '#cbd5e1', desc: 'Pass-through architectural column for buildings and temples' },
  { type: 'particleemitter', label: 'Particle Emitter', defaultW: 32, defaultH: 32, color: '#38bdf8', desc: 'Emits sparks, embers, snow, bubbles, stars, smoke, or confetti' },
  { type: 'door', label: 'Door', defaultW: 36, defaultH: 64, color: '#b45309', desc: 'Interactive base-game door: press E to open/close or warp to a matching channel' },
  { type: 'cubio_npc', label: 'Cubio NPC', defaultW: 36, defaultH: 40, color: '#38bdf8', desc: 'NPC Extension: Press E to chat or talk with voice powered by cubio-v3' },
  { type: 'npc_car', label: 'NPC Car', defaultW: 64, defaultH: 34, color: '#38bdf8', desc: 'Car Extension: CubioAI cruising car with rideable roof' },
  { type: 'car_truck', label: 'Truck', defaultW: 96, defaultH: 46, color: '#f59e0b', desc: 'Car Extension: Heavy CubioAI cargo truck with wide trailer roof' },
  { type: 'car_sportscar', label: 'Sports Car', defaultW: 68, defaultH: 28, color: '#ef4444', desc: 'Car Extension: High-speed CubioAI sports coupe' },
  { type: 'car_bus', label: 'Bus', defaultW: 118, defaultH: 48, color: '#eab308', desc: 'Car Extension: Long passenger bus acting as a moving bridge' },
  { type: 'car_train', label: 'Train Obstacle', defaultW: 156, defaultH: 52, color: '#dc2626', desc: 'Car Extension: High-speed locomotive and railcars obstacle on tracks or crossings' },
  { type: 'car_train_track', label: 'Train Track', defaultW: 128, defaultH: 16, color: '#64748b', desc: 'Car Extension: Steel rail segment that directs nearby Trains where to travel' },
  { type: 'exp_giant_3x', label: '3x Bigger', defaultW: 38, defaultH: 38, color: '#f97316', desc: 'Expansion Pack: Grow 3x bigger and crush crumble blocks and regular foes on stomp' },
  { type: 'exp_enemy_morph', label: 'Enemy Morph', defaultW: 36, defaultH: 36, color: '#a855f7', desc: 'Expansion Pack: Disguise yourself as an enemy so enemies ignore you' },
  { type: 'exp_magnet', label: 'Coin Magnet', defaultW: 34, defaultH: 34, color: '#ef4444', desc: 'Expansion Pack: Pull nearby coins and star coins smoothly toward you' },
  { type: 'exp_slowmo', label: 'Time Slow', defaultW: 34, defaultH: 34, color: '#06b6d4', desc: 'Expansion Pack: Slow down enemies and hazards while keeping crisp control' },
  { type: 'exp_phase', label: 'Ghost Phase', defaultW: 34, defaultH: 34, color: '#e2e8f0', desc: 'Expansion Pack: Brief ghost float with temporary hazard and enemy immunity' },
  { type: 'exp_rainbow_bounce', label: 'Rainbow Bounce Block', defaultW: 64, defaultH: 32, color: '#ec4899', desc: 'Expansion Pack: Solid prism block that launches players sky-high with rainbow sparks' },
  { type: 'exp_surprise_box', label: 'Mystery Surprise Box', defaultW: 40, defaultH: 40, color: '#facc15', desc: 'Expansion Pack: Solid ? box — bonk or stomp it to pop confetti and +3 bonus coins' },
  { type: 'exp_turbo_ice', label: 'Turbo Slide Block', defaultW: 96, defaultH: 32, color: '#22d3ee', desc: 'Expansion Pack: High-speed neon slide block that surges horizontal speed with spark trails' },
  { type: 'exp_zero_g_zone', label: 'Moon Bubble Block', defaultW: 96, defaultH: 96, color: '#818cf8', desc: 'Expansion Pack: Translucent zero-gravity glass bubble for weightless midair floating' },
];

export const CORE_PALETTE_CATEGORIES: Array<{
  id: string;
  label: string;
  types: ElementType[];
}> = [
  {
    id: 'cat_terrain',
    label: 'Terrain & Building',
    types: ['grass', 'ground', 'ice', 'slime', 'glassblock', 'metal', 'brick', 'wood', 'stone', 'girder', 'scaffold', 'beatblock', 'water', 'platform', 'movingplatform', 'fallingplatform', 'crumble', 'conveyor', 'cloudpad', 'gravitypipe', 'trapdoor'],
  },
  {
    id: 'cat_hazards',
    label: 'Hazards',
    types: ['spike', 'lava', 'sawblade', 'spikeball', 'laserbeam', 'blackhole'],
  },
  {
    id: 'cat_enemies',
    label: 'Enemies',
    types: ['chaser', 'hopper', 'flyer', 'turret', 'shieldguard', 'spider', 'boss', 'dragonegg'],
  },
  {
    id: 'cat_interactive',
    label: 'Interactive & Goals',
    types: ['spawn', 'door', 'crate', 'pressureplate', 'lever', 'logictimer', 'logicgate', 'spring', 'bouncewall', 'boostpad', 'dashring', 'windfan', 'bumperorb', 'switchblock', 'bridgeblock', 'trigger', 'spawner', 'portal', 'gravityflip', 'scaleblock', 'invisibilitytoken', 'shieldorb', 'key', 'lockeddoor', 'chest', 'coin', 'starcoin', 'checkpoint', 'flag', 'coinvault'],
  },
  {
    id: 'cat_props',
    label: 'Props & Visuals',
    types: ['particleemitter', 'pillar', 'fogzone', 'tree', 'pinetree', 'bush', 'flower', 'rock', 'lantern', 'fence', 'signpost', 'text', 'arrow'],
  },
];
