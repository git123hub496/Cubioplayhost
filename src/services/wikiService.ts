import { ELEMENT_PALETTE, CORE_PALETTE_CATEGORIES } from './elementCatalog';
import { OFFICIAL_EXTENSIONS, getExtensionIdForElementType } from './extensionService';
import {
  BUILTIN_CHRISTMAS_ADDON,
  BUILTIN_HALLOWEEN_ADDON,
  BUILTIN_THANKSGIVING_ADDON,
} from './addonService';
import { ElementType } from '../types';

export type WikiCategoryId =
  | 'characters-campaigns'
  | 'terrain-platforms'
  | 'hazards-enemies'
  | 'gameplay-goals'
  | 'scenery-decor'
  | 'seasonal-addons'
  | 'extensions-vehicles'
  | 'systems-modes'
  | 'apps-community';

export type WikiSpecialKind =
  | 'standard'
  | 'character'
  | 'campaign'
  | 'element'
  | 'custom-visual'
  | 'extensions-list'
  | 'themes-list'
  | 'gamemodes-list'
  | 'downloads-list'
  | 'versions-list'
  | 'world-records-live'
  | 'pet-records-live'
  | 'cubio-beta'
  | 'trailer'
  | 'cubiofest-list'
  | 'addons-list'
  | 'pets-list'
  | 'feed-list'
  | 'coins-list'
  | 'survive-list'
  | 'editor-list'
  | 'other-links';

export interface WikiCategoryMeta {
  id: WikiCategoryId;
  title: string;
  subtitle: string;
  accentColor: string;
}

export interface WikiPageEntry {
  slug: string;
  title: string;
  category: WikiCategoryId;
  summary: string;
  description: string;
  elementType?: ElementType;
  customVisualId?:
    | 'rainbow-block'
    | 'rainbow-coin'
    | 'blueboin'
    | 'rocket-thruster'
    | 'alien-drone'
    | 'fuel-cell';
  characterId?: 'cubio' | 'zubio' | 'twin';
  campaignId?: 'paperwhite' | 'newworld' | 'retro' | 'zubio';
  specialKind: WikiSpecialKind;
  facts: string[];
  aliases?: string[];
  relatedSlugs?: string[];
  externalUrl?: string;
  appAction?: {
    label: string;
    path: string;
  };
  autoDiscovered?: boolean;
}

export const WIKI_CATEGORIES: WikiCategoryMeta[] = [
  {
    id: 'characters-campaigns',
    title: 'Characters & Campaigns',
    subtitle: 'Heroes, twin adventures, and official stage campaigns',
    accentColor: '#f97316',
  },
  {
    id: 'terrain-platforms',
    title: 'Terrain & Platforms',
    subtitle: 'Solid blocks, interactive tiles, liquids, and moving decks',
    accentColor: '#22c55e',
  },
  {
    id: 'hazards-enemies',
    title: 'Hazards & Enemies',
    subtitle: 'Traps, environmental dangers, patrolling foes, and bosses',
    accentColor: '#ef4444',
  },
  {
    id: 'gameplay-goals',
    title: 'Gameplay, Interactive & Goals',
    subtitle: 'Switches, portals, keys, powerups, checkpoints, and finish goals',
    accentColor: '#0ea5e9',
  },
  {
    id: 'scenery-decor',
    title: 'Scenery & Decor',
    subtitle: 'Adaptive nature, architecture, lighting, fog, and markers',
    accentColor: '#10b981',
  },
  {
    id: 'seasonal-addons',
    title: 'Seasonal & Event Items',
    subtitle: 'Thanksgiving, Halloween, and Christmas add-on elements',
    accentColor: '#f59e0b',
  },
  {
    id: 'extensions-vehicles',
    title: 'Extensions, Powers & Vehicles',
    subtitle: 'Official extension blocks, major powerups, NPCs, cars, and trains',
    accentColor: '#a855f7',
  },
  {
    id: 'systems-modes',
    title: 'Modes, Events & Systems',
    subtitle: 'Game Modes, Themes, Cubio AI, Extensions, Addons, Plugins, Pets, and Survive',
    accentColor: '#06b6d4',
  },
  {
    id: 'apps-community',
    title: 'Apps, Community & Links',
    subtitle: 'World Records, Chat, Forums, Downloads, Trailer, Servers, and Links',
    accentColor: '#6366f1',
  },
];

export function slugifyWikiTitle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const RAW_WIKI_PAGES: Omit<WikiPageEntry, 'slug'>[] = [
  // =========================================================
  // 1. CHARACTERS & CAMPAIGNS
  // =========================================================
  {
    title: 'Cubio',
    category: 'characters-campaigns',
    summary: 'The signature orange square hero and official mascot of CubioWorkshop.',
    description:
      'Cubio is the bright orange hero who stars across community levels, official campaigns, and the Level Editor. Alongside twin brother Zubio in Cubio & Zubio, Cubio dashes across Grass Block plains, dodges Spikes and Lava Pool traps, collects Coins and Star Coins, raises Pets, and races for top World Records.',
    characterId: 'cubio',
    specialKind: 'character',
    facts: [
      'Signature color: vibrant orange (#f97316) with happy eyes and sparkle trail',
      'Curates official featured showcase courses inside the Cubio Showcase tab',
      'Stars across Cubio PaperWhite, Cubio New World, Cubio Retro, and Project Stitch',
      'Can team up with Zubio in split-screen twin co-op runs',
    ],
    appAction: { label: 'Open Cubio Showcase', path: '/cubio' },
  },
  {
    title: 'Zubio',
    category: 'characters-campaigns',
    summary: "Cubio's purple twin brother and star of the 10-stage Zubio World adventure.",
    description:
      'Zubio is the purple twin brother of Cubio, featuring stardust trails and a dedicated 10-stage campaign trail called Zubio World. Players can explore each landmark solo as Zubio or switch into co-op Cubio & Zubio twin mode to unlock stages, climb World Records, and practice precision platforming across varied Themes.',
    characterId: 'zubio',
    campaignId: 'zubio',
    specialKind: 'character',
    facts: [
      'Signature color: royal purple (#9333ea) with stardust trail',
      'Includes 10 ordered adventure stages from Twilight Meadow onward',
      'Supports both solo runs and twin shared-screen runs with Cubio',
      'Uses Underground, Cosmic, Volcano, Cyber, and New World Themes',
    ],
    appAction: { label: 'Open Zubio Campaign', path: '/zubio' },
  },
  {
    title: 'Cubio PaperWhite',
    category: 'characters-campaigns',
    summary: '100-stage minimalist ink gauntlet campaign featuring 10 boss battles.',
    description:
      'Cubio PaperWhite strips stages down to crisp monochrome sketchPaper visuals and tight platforming challenges. Spanning 100 handcrafted stages—including dedicated Boss Enemy encounters every tenth level—Cubio PaperWhite also serves as core layout grammar training data for Cubio AI when building Project Stitch and AI-generated courses.',
    campaignId: 'paperwhite',
    specialKind: 'campaign',
    facts: [
      '100 progressive stages organized in batches of 20 plus 10 Boss battles',
      'Rendered in the high-contrast Paper ink aesthetic under Themes',
      'Tracks stage clear status and best time per level',
      'Teaches clean jump spacing with Crumble Tile, Spring Pad, and Moving Platform hazards',
    ],
    aliases: ['PaperWhite', 'PaperWhite Campaign'],
  },
  {
    title: 'Cubio New World',
    category: 'characters-campaigns',
    summary: '50-level cosmic expedition divided into 5 thematic chapters and 5 boss stages.',
    description:
      'Cubio New World launches Cubio out of docked spaceships into a 50-level story expedition split across 5 distinct chapters. Each chapter escalates mechanics using Portals, Gravity Flip switches, Black Holes, Dragon Eggs, and Boss Enemy encounters under the neon magenta-violet New World theme.',
    campaignId: 'newworld',
    specialKind: 'campaign',
    facts: [
      '50 handcrafted levels grouped into 5 named story chapters',
      'Includes 5 signature Boss Enemy showdowns',
      'Opens with a custom cutscene and docked spaceship launch pad',
      'Introduces Cosmic and New World Themes with ring planets and glowing spires',
    ],
    aliases: ['New World Campaign'],
  },
  {
    title: 'Cubio Retro',
    category: 'characters-campaigns',
    summary: '25-stage 4-shade handheld pixel-grid campaign across 5 classic worlds.',
    description:
      'Cubio Retro pays tribute to classic pocket handhelds with a crisp 4-tone olive-green palette and pixelated tile borders. Accessible directly at /retro or from the home campaign picker, Cubio Retro offers 25 tightly tuned stages across 5 worlds culminating in 5 retro Boss Enemy duels.',
    campaignId: 'retro',
    specialKind: 'campaign',
    facts: [
      '25 stages divided across 5 worlds (1-1 through 5-5)',
      'Authentic 4-color olive handheld palette in Themes',
      'Tracks Star Coins collected and per-stage best times',
      'Includes retro cutscenes and a direct /retro route',
    ],
    appAction: { label: 'Open /retro', path: '/retro' },
  },
  {
    title: 'Cubio & Zubio',
    category: 'characters-campaigns',
    summary: 'Two-player co-op and split-screen pairing featuring both orange Cubio and purple Zubio.',
    description:
      'Cubio & Zubio brings both mascot brothers together in Split-Screen play and Zubio Twin mode. One player controls Cubio while the second player pilots Zubio across shared obstacles, coordinating Floor Switches, Keys, Locked Doors, and shared Checkpoints on the way to the Checkered Flag.',
    characterId: 'twin',
    specialKind: 'character',
    facts: [
      'Pairs orange Cubio (Player 1) and purple Zubio (Player 2)',
      'Supports two-player Split-Screen and Zubio Twin campaign runs',
      'Players can activate Floor Switches and collect Keys cooperatively',
      'Available on local keyboards, dual controllers, or online Parties',
    ],
    aliases: ['Cubio and Zubio', 'Split-Screen', 'Twin Mode'],
  },

  // =========================================================
  // 2. TERRAIN & PLATFORMS
  // =========================================================
  {
    title: 'Grass Block',
    category: 'terrain-platforms',
    summary: 'Solid terrain block topped with theme-adaptive grass, snow, or crystals.',
    description:
      'Grass Block is the primary solid ground piece in the Level Editor. Its top cap automatically adapts to whichever theme is active in Themes—lush green turf in Grassland, snow drifts in Christmas, ink outlines in Paper, pixel tiles in Retro, and sparse glowing crystals embedded inside the turf and dirt when placed in the Underground theme.',
    elementType: 'grass',
    specialKind: 'element',
    facts: [
      'Default size: 160 x 64 px (freely scalable in Level Editor)',
      'Solid collision on all four sides for players, crates, and enemies',
      'Grows glowing Underground crystals and surface tufts automatically by theme',
      'Works cleanly as floor, step ledges, and walled corridors',
    ],
    aliases: ['Grass Blocks', 'grass'],
  },
  {
    title: 'Ground Block',
    category: 'terrain-platforms',
    summary: 'Solid earth and rock terrain block for subterranean walls, floors, and cliffs.',
    description:
      'Ground Block provides full-body solid earth beneath Grass Blocks or inside caverns. In the Underground theme, Ground Blocks sparkle with embedded multi-colored glowing crystals scattered inside the dirt texture, giving cave maps organic mineral highlights.',
    elementType: 'ground',
    specialKind: 'element',
    facts: [
      'Default size: 160 x 64 px',
      'Solid subterranean fill beneath Grass Block layers or standalone rock walls',
      'Generates subtle multi-colored glowing crystals in Underground Themes',
      'Supports theme zone blending in multi-biome levels',
    ],
    aliases: ['Ground Blocks', 'ground', 'Dirt Block'],
  },
  {
    title: 'Ice Block',
    category: 'terrain-platforms',
    summary: 'Low-friction slippery ice terrain block that builds momentum while sliding.',
    description:
      'Ice Block is a translucent crystal-blue solid block with greatly reduced surface friction. Players maintain horizontal momentum after landing, letting speedrunners chain long jumps across Spikes and Lava Pools—or pair it with Turbo Slide Block for extreme velocity.',
    elementType: 'ice',
    specialKind: 'element',
    facts: [
      'Default size: 160 x 64 px',
      'Full solid collision with slick icy deceleration',
      'Pairs naturally with Speed Trial under Game Modes and Slope/Boost setups',
      'Frosted highlights and diagonal ice sheen adapt cleanly across themes',
    ],
    aliases: ['Ice Blocks', 'ice'],
  },
  {
    title: 'Slime Block',
    category: 'terrain-platforms',
    summary: 'Squishy green gel block that slows movement and dampens jump height.',
    description:
      'Slime Block jiggles visibly upon player contact while cutting horizontal run speed and reducing jump impulse. Builders use Slime Blocks for sticky traps near Plasma Turrets, careful precision landings, or comedic obstacle gauntlets.',
    elementType: 'slime',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 64 px',
      'Reduces movement speed and limits jump height on top surface',
      'Jiggles dynamically with translucent gel bubbles when touched',
      'Can be combined with Spring Pad or Dash Ring for contrast pacing',
    ],
    aliases: ['Slime Blocks', 'slime'],
  },
  {
    title: 'Glass Block',
    category: 'terrain-platforms',
    summary: 'Blurred transparent glass solid block matching Cubio frosted glass UI.',
    description:
      'Glass Block is a crisp translucent structural block that blocks movement solidly while letting background scenery, Themes, Fog Zone glow, and hidden routes remain clearly visible behind it.',
    elementType: 'glassblock',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 48 px',
      'Fully solid on all sides while keeping the sky and scenery visible behind',
      'Features diagonal sheen reflections and optional custom tint colors',
      'Popular for modern skybridges, domes, and secret-route windows',
    ],
    aliases: ['Glass Blocks', 'glassblock'],
  },
  {
    title: 'Metal Block',
    category: 'terrain-platforms',
    summary: 'Riveted brushed-steel structural block built for factories and spaceships.',
    description:
      'Metal Block is a heavy industrial solid block lined with corner rivets and brushed metallic sheen. Builders use Metal Block alongside Steel Girder, Scaffold, and Conveyor Belt to construct Cyber factories, fortresses, and space stations.',
    elementType: 'metal',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 48 px',
      'Full solid collision with corner rivets and metallic bevels',
      'Matches Cyber and industrial maps cleanly',
      'Ideal frame around Laser Emitter and Plasma Turret setups',
    ],
    aliases: ['Metal Blocks', 'metal'],
  },
  {
    title: 'Brick Block',
    category: 'terrain-platforms',
    summary: 'Classic masonry brick solid block for retro castles and village walls.',
    description:
      'Brick Block renders classic staggered terracotta-and-mortar brickwork for traditional platformer castles, towers, and city buildings. Pair it with Door, Window gaps, Street Lantern, and Wood Block.',
    elementType: 'brick',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 48 px',
      'Staggered masonry brick pattern with full solid collision',
      'Classic companion to Cubio Retro style buildings and towers',
      'Works with Floor Switch, Locked Door, and Coin vaults',
    ],
    aliases: ['Brick Blocks', 'brick'],
  },
  {
    title: 'Wood Block',
    category: 'terrain-platforms',
    summary: 'Timber plank solid building block suited for cabins, docks, and bridges.',
    description:
      'Wood Block creates warm timber plank walls, log cabins, bridges, and crates. Combine it with Wooden Fence, Signpost, and Treasure Chest for rustic Grassland or Thanksgiving scenes.',
    elementType: 'wood',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 48 px',
      'Grain-textured horizontal plank solid block',
      'Pairs naturally with Door, Wooden Fence, and Pushable Crate',
      'Great for villages, ships, and treehouses',
    ],
    aliases: ['Wood Blocks', 'wood'],
  },
  {
    title: 'Stone Block',
    category: 'terrain-platforms',
    summary: 'Carved ashlar stone block for temples, dungeons, and fortified keeps.',
    description:
      'Stone Block builds chiseled dungeon rooms, ancient temple walls, and castle ramparts. Its neutral slate color shifts gently toward your active theme palette so ruins always blend naturally into Volcano, Underground, or Cosmic zones.',
    elementType: 'stone',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 48 px',
      'Ashlar carved masonry with theme-tinted mortar and highlights',
      'Commonly paired with Pillar, Trapdoor, and Locked Door',
      'Used inside Cubio PaperWhite and Cubio Retro castles',
    ],
    aliases: ['Stone Blocks', 'stone'],
  },
  {
    title: 'Steel Girder',
    category: 'terrain-platforms',
    summary: 'Industrial cross-braced steel truss beam for bridges and docking bays.',
    description:
      'Steel Girder provides a thin, wide cross-braced iron beam that acts as a solid structural bridge or frame. In Cubio New World, colored Steel Girders also form thruster housings on docked rockets.',
    elementType: 'girder',
    specialKind: 'element',
    facts: [
      'Default size: 128 x 24 px',
      'Cross-truss steel silhouette with solid collision',
      'Supports custom color tinting inside the Level Editor',
      'Used for bridges, towers, and mechanical structures',
    ],
    aliases: ['Steel Girders', 'girder'],
  },
  {
    title: 'Scaffold',
    category: 'terrain-platforms',
    summary: 'Semi-solid steel deck that players can jump up through from below.',
    description:
      'Scaffold combines a wooden top deck with cross-braced metal legs. Unlike full solid blocks, Scaffold is one-way from below—meaning you can jump straight upward through the deck and land securely on top.',
    elementType: 'scaffold',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 48 px',
      'Pass-through from underneath; solid when landing from above',
      'Ideal for multi-floor Boss Enemy arenas and vertical climbs',
      'Matches Metal Block and Steel Girder construction areas',
    ],
    aliases: ['Scaffolds', 'scaffold'],
  },
  {
    title: 'Beat Block',
    category: 'terrain-platforms',
    summary: 'Rhythmic toggling block that alternates solid and hollow every 3 seconds.',
    description:
      'Beat Block comes in paired color channels—Red vs Blue or Green vs Purple. Every three seconds, active blocks turn solid while their opposing pair phases out into dashed wireframe ghosts, turning levels into timed rhythm obstacle courses.',
    elementType: 'beatblock',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 64 px',
      'Cycles on a steady 3-second rhythm beat',
      'Supports Red/Blue and Green/Purple alternating pairs',
      'Audio pulse cues help time jumps smoothly across midair gaps',
    ],
    aliases: ['Beat Blocks', 'beatblock'],
  },
  {
    title: 'Water / Swim Zone',
    category: 'terrain-platforms',
    summary: 'Buoyant translucent liquid zone where holding Jump swims upward.',
    description:
      'Water / Swim Zone lets players submerge and swim freely in 2D. Gravity slows gently underwater and holding Jump kicks Cubio upward toward the surface, while animated waves ripple across the top edge.',
    elementType: 'water',
    specialKind: 'element',
    facts: [
      'Default size: 160 x 96 px (scalable to any pool or ocean size)',
      'Hold Jump to stroke upward; sink slowly when released',
      'Tint adapts cleanly across Themes (ocean blue, cyber neon, dark cavern)',
      'Can conceal underwater Coins, Star Coins, or hidden Door warps',
    ],
    aliases: ['Water', 'Swim Zone', 'Water Zone', 'water'],
  },
  {
    title: 'Floating Platform',
    category: 'terrain-platforms',
    summary: 'Classic one-way timber ledge that lets players jump up from underneath.',
    description:
      'Floating Platform is the fundamental midair deck in Cubio. Players pass smoothly upward through the underside and land on its top edge, making stacked vertical towers and safe rest ledges easy to navigate.',
    elementType: 'platform',
    specialKind: 'element',
    facts: [
      'Default size: 120 x 24 px',
      'One-way top collision lets you jump up from underneath',
      'Top highlight and plank colors automatically adapt to the active theme',
      'Can carry Coins, Checkpoints, or Enemies above open voids',
    ],
    aliases: ['Floating Platforms', 'platform'],
  },
  {
    title: 'Moving Platform',
    category: 'terrain-platforms',
    summary: 'Motorized glide platform traveling back and forth horizontally or vertically.',
    description:
      'Moving Platform travels smoothly along an adjustable horizontal or vertical track at configurable range and speed. Carrying players smoothly with its motion, it bridges wide chasms over Lava Pools or Spikes.',
    elementType: 'movingplatform',
    specialKind: 'element',
    facts: [
      'Default size: 120 x 24 px',
      'Configurable move axis (horizontal or vertical), range, and speed',
      'Predictable dotted track indicators help players time jumps',
      'Works seamlessly with World Records speedrun optimization',
    ],
    aliases: ['Moving Platforms', 'movingplatform'],
  },
  {
    title: 'Falling Platform',
    category: 'terrain-platforms',
    summary: 'Unstable suspended plank that shakes and drops briefly after you step on it.',
    description:
      'Falling Platform trembles with downward warning chevrons as soon as you stand on it, then plummets out from beneath your feet after a short delay. A few seconds later, it respawns cleanly back at its starting anchor.',
    elementType: 'fallingplatform',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 24 px',
      'Configurable fallDelayMs and respawnDelayMs timing',
      'Encourages brisk forward momentum over drops',
      'Safe to use in repeatable Checkpoint gauntlets because it respawns',
    ],
    aliases: ['Falling Platforms', 'fallingplatform'],
  },
  {
    title: 'Crumble Tile',
    category: 'terrain-platforms',
    summary: 'Fragile stone tile that fractures, shatters, and turns into falling glowing crystals underground.',
    description:
      'Crumble Tile cracks open shortly after a player steps onto it and breaks apart into falling debris before later regenerating. In the Underground theme, stepping on a Crumble Tile transforms it into glowing falling crystal shards with luminous burst particles; 3x Bigger powerups also smash Crumble Tiles immediately.',
    elementType: 'crumble',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 32 px',
      'Transforms into glowing crystal shards when falling in Underground Themes',
      'Crushed instantly by 3x Bigger powerup players',
      'Includes brittle ice skin option for winter or glacier maps',
    ],
    aliases: ['Crumble Tiles', 'crumble'],
  },
  {
    title: 'Conveyor Belt',
    category: 'terrain-platforms',
    summary: 'Rolling solid belt that continuously carries players left or right.',
    description:
      'Conveyor Belt is a solid mechanical track lined with animated chevrons that push standing players—and Pushable Crates—either left or right. Ride with the belt for extra sprint speed or fight against it to dodge Moving Sawblades.',
    elementType: 'conveyor',
    specialKind: 'element',
    facts: [
      'Default size: 128 x 24 px',
      'Configurable push direction (left or right)',
      'Moves both players and Pushable Crates cleanly',
      'Useful in Cyber, factory, and speed-boosting obstacle rooms',
    ],
    aliases: ['Conveyor Belts', 'conveyor'],
  },
  {
    title: 'Bouncy Cloud',
    category: 'terrain-platforms',
    summary: 'Fluffy sky platform that compresses softly and springs players upward.',
    description:
      'Bouncy Cloud acts like a forgiving aerial trampoline floating high in the sky. Touching its soft top surface cushions landings and bounces Cubio upward without needing strict Spring Pad timing.',
    elementType: 'cloudpad',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 24 px',
      'Delivers an automatic upward bounce on landing',
      'Blends naturally with sky stages, Wind Fans, and Dash Rings',
      'Soft white puff silhouette stands out against dark or bright skies',
    ],
    aliases: ['Bouncy Clouds', 'cloudpad'],
  },
  {
    title: 'Gravity Pipe',
    category: 'terrain-platforms',
    summary: 'Flexible bridge pipe that bends under normal weight and snaps under heavy load.',
    description:
      'Gravity Pipe spans across chasms and bends visibly as you walk across. While regular-sized players cross safely with slight flex, players enlarged by Scale Block or 3x Bigger—or piles of Enemies and Pushable Crates—crack and collapse the pipe!',
    elementType: 'gravitypipe',
    specialKind: 'element',
    facts: [
      'Default size: 128 x 32 px',
      'Dynamic sag physics react to player weight and scale',
      'Collapses when overloaded by heavy enemies, crates, or enlarged players',
      'Configurable collapse delay and overload threshold',
    ],
    aliases: ['Gravity Pipes', 'gravitypipe'],
  },
  {
    title: 'Trapdoor',
    category: 'terrain-platforms',
    summary: 'Hinged hatch floor that swings open under foot to drop players below.',
    description:
      'Trapdoor stays flat and walkable until stepped on, then releases its latch after a brief moment so players drop cleanly into a lower chamber or secret basement before the hatch swings shut again.',
    elementType: 'trapdoor',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 16 px',
      'Configurable open trigger delay (trapDelayMs) and auto-reclose timer',
      'Can reveal secret Coin stashes or ambush rooms below',
      'Clean metallic hinge visuals alert attentive runners',
    ],
    aliases: ['Trapdoors', 'trapdoor'],
  },
  {
    title: 'Rainbow block',
    category: 'terrain-platforms',
    summary: 'Vibrant prism-striped platformer block from Cubio’s early Cubio Beta builds and colorful stages.',
    description:
      'Rainbow block is a multi-spectrum solid block radiating red-to-violet prism gradients across its frame. Originating in the early Cubio Beta builds when Cubio was first made and inspiring the Rainbow Bounce Block in Extensions, Rainbow blocks pair conceptually with Rainbow coin and celebratory finish plazas.',
    customVisualId: 'rainbow-block',
    specialKind: 'custom-visual',
    facts: [
      'Full-spectrum prism gradient cycling through red, gold, emerald, cyan, and violet',
      'Inspired the Rainbow Bounce Block from the Cubio Expansion Pack',
      'Pairs naturally with Rainbow coin trails and celebratory Checkered Flag plazas',
      'Originates from the earliest Cubio Beta legacy builds and colorful Addons',
    ],
    aliases: ['Rainbow Block', 'Rainbow blocks'],
  },

  // =========================================================
  // 3. HAZARDS & ENEMIES
  // =========================================================
  {
    title: 'Spikes',
    category: 'hazards-enemies',
    summary: 'Scalable razor-sharp hazards rotatable up, down, left, or right.',
    description:
      'Spikes are Cubio’s most recognizable instant-defeat hazard unless protected by a Shield Orb or Ghost Phase. Builders can point Spikes upward on floors, downward on ceilings, or sideways along vertical walls to create tight precision challenges.',
    elementType: 'spike',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 32 px; can be stretched wide or tall',
      '4 orientations: up, down, left, and right wall spikes',
      'Blocked once by an active Shield Orb or bypassed during Ghost Phase',
      'Red danger tips clearly signal lethal collision hitboxes',
    ],
    aliases: ['Spike', 'spike'],
  },
  {
    title: 'Lava Pool',
    category: 'hazards-enemies',
    summary: 'Scalable pit of bubbling molten magma that defeats players on contact and illuminates Fog Zones.',
    description:
      'Lava Pool fills valleys and caverns with glowing animated magma and rising embers. Beyond acting as a dangerous pit hazard beneath Moving Platforms and Falling Platforms, Lava Pools also cast warm orange light inside dark Fog Zones.',
    elementType: 'lava',
    specialKind: 'element',
    facts: [
      'Default size: 192 x 64 px; scales smoothly to wide volcanic lakes',
      'Emits ambient orange light inside Fog Zone darkness',
      'Animated bubbling surface waves with glowing yellow magma pockets',
      'Defeats enemies and players that drop into the molten pool',
    ],
    aliases: ['Lava Pools', 'lava', 'Lava'],
  },
  {
    title: 'Moving Sawblade',
    category: 'hazards-enemies',
    summary: 'High-speed spinning steel saw gliding along an automated track.',
    description:
      'Moving Sawblade rotates rapidly back and forth across a dashed rail track. Unlike Hopper Enemy or Flyer Drone, a Moving Sawblade cannot be stomped safely and must be leaped over cleanly or blocked with Shield Orb.',
    elementType: 'sawblade',
    specialKind: 'element',
    facts: [
      'Default size: 44 x 44 px',
      'Configurable track axis, patrol distance, and spin travel speed',
      'Lethal on all sides—cannot be stomped from above',
      'Slows down dramatically when Time Slow is active',
    ],
    aliases: ['Moving Sawblades', 'Sawblade', 'sawblade'],
  },
  {
    title: 'Saw Spikeball',
    category: 'hazards-enemies',
    summary: 'Mobile rolling spiked hazard patrolling platforms without needing a track.',
    description:
      'Saw Spikeball patrols along floors and turns around at edges or walls with jagged metallic teeth. Remember the core rule: never try to stomp a Saw Spikeball—jump clear over it or pass safely disguised with Enemy Morph or Ghost Phase.',
    elementType: 'spikeball',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 32 px',
      'Rolls along solid platforms and bounces cleanly off walls',
      'Immune to stomping from above; avoid all edges',
      'Can be spawned dynamically by Enemy Spawner or Trigger actions',
    ],
    aliases: ['Saw Spikeballs', 'Spikeball', 'spikeball'],
  },
  {
    title: 'Laser Emitter',
    category: 'hazards-enemies',
    summary: 'Cycling energy barrier that alternates between warning beam and active lethal laser.',
    description:
      'Laser Emitter mounts twin emitter caps that fire a pulsing crimson beam across corridors and doorways. Players watch the rhythmic on/off telegraph cycle to dash through during safe off-beats, or combine them with Boost Pads and Dash Rings.',
    elementType: 'laserbeam',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 96 px; stretchable across tall shafts',
      'Pulses rhythmically between active beam and safe cooldown window',
      'Lethal core while active; harmless between cycles',
      'Great for Cyber security vaults and timed speedrun corridors',
    ],
    aliases: ['Laser Emitters', 'laserbeam'],
  },
  {
    title: 'Black Hole',
    category: 'hazards-enemies',
    summary: 'Gravitational singularity that bends trajectories and pulls players, crates, and enemies inward.',
    description:
      'Black Hole warps space around itself with swirling purple accretion rings. Any player, Pushable Crate, or enemy entering its pull radius feels steady gravitational tug toward its lethal event-horizon core—forcing clever counter-jumps and Boost Pad escapes.',
    elementType: 'blackhole',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 48 px with customizable gravity pull radius and strength',
      'Pulls players, Pushable Crates, and enemies simultaneously',
      'Touching the dark inner event horizon defeats the player',
      'Signature mechanic in Cosmic and Cubio New World levels',
    ],
    aliases: ['Black Holes', 'blackhole'],
  },
  {
    title: 'Chaser Enemy',
    category: 'hazards-enemies',
    summary: 'Spiky crimson ground enemy that patrols calmly until it spots you and charges.',
    description:
      'Chaser Enemy marches across platforms keeping watch for nearby players. Once you step within sight range (and are not hidden by Invisibility Token or disguised by Enemy Morph), its angry eyes lock on and it sprints to intercept—unless you bounce off its head with a crisp stomp.',
    elementType: 'chaser',
    specialKind: 'element',
    facts: [
      'Default size: 30 x 30 px',
      'Configurable patrol range, chase speed, and detection sight radius',
      'Ignores players wearing Invisibility Token or Enemy Morph disguises',
      'Can be spawned mid-match by Enemy Spawner or Trigger scripts',
    ],
    aliases: ['Chaser', 'Chasers', 'chaser'],
  },
  {
    title: 'Hopper Enemy',
    category: 'hazards-enemies',
    summary: 'Spring-footed emerald slime that leaps in high arcs and can be defeated by stomping.',
    description:
      'Hopper Enemy bounces toward the player on spring-loaded feet. Landing cleanly on top of its soft green dome defeats it with a satisfying bounce that launches Cubio higher toward elevated Coins or platforms.',
    elementType: 'hopper',
    specialKind: 'element',
    facts: [
      'Default size: 30 x 30 px',
      'Spring-assisted jump arc closes distance across uneven terrain',
      'Defeat by stomping cleanly on its top surface',
      'Players morphed as a Hopper via Enemy Morph gain extra jump height',
    ],
    aliases: ['Hopper', 'Hoppers', 'hopper'],
  },
  {
    title: 'Flyer Drone',
    category: 'hazards-enemies',
    summary: 'Winged purple aerial enemy that swoops in midair and can be stomped for high jumps.',
    description:
      'Flyer Drone patrols open air lanes above gaps and Lava Pools. Skilled players chain midair bounces across rows of Flyer Drones—stomping each one on top resets downward momentum and vaults Cubio to secret upper routes.',
    elementType: 'flyer',
    specialKind: 'element',
    facts: [
      'Default size: 34 x 26 px',
      'Hovers and swoops dynamically in midair without floor support',
      'Stomp the top to eliminate it and bounce skyward',
      'Blocked by Pushable Crates and slows down under Time Slow',
    ],
    aliases: ['Flyer Drones', 'Flyer', 'flyer'],
  },
  {
    title: 'Plasma Turret',
    category: 'hazards-enemies',
    summary: 'Aiming blaster cannon that fires timed plasma bolts until stomped.',
    description:
      'Plasma Turret tracks nearby players and launches glowing energy bolts along straight firing lines. Pushable Crates can shield you from incoming plasma fire, or you can vault overhead and stomp the turret housing to shut it down.',
    elementType: 'turret',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 34 px',
      'Configurable detection radius and fireIntervalMs cooldown',
      'Bolts are blocked solidly by walls and Pushable Crates',
      'Disabled by landing directly on top of the turret cap',
    ],
    aliases: ['Plasma Turrets', 'Turret', 'turret'],
  },
  {
    title: 'Shield Guard',
    category: 'hazards-enemies',
    summary: 'Armored knight patrol carrying a front steel shield that blocks frontal hits.',
    description:
      'Shield Guard patrols ground lanes and advances alertly with a heavy steel shield raised in front. Any frontal attack or head-on stomp clangs harmlessly off the shield in sparks and locks its facing briefly—forcing you to vault over its head and strike or stomp its unshielded back, or smash it with a Pushable Crate.',
    elementType: 'shieldguard',
    specialKind: 'element',
    facts: [
      'Default size: 34 x 34 px',
      'Front steel shield deflects frontal stomps and pet strikes with metallic sparks',
      'Briefly locks facing direction after a shield block so players can jump behind it',
      'Defeated by attacking or stomping from behind, or slamming with a Pushable Crate',
    ],
    aliases: ['Guard', 'Shield Guards', 'Guards', 'shieldguard'],
  },
  {
    title: 'Spider',
    category: 'hazards-enemies',
    summary: 'Ceiling ambush predator that drops onto your head unless you spam E 5 times in 2 seconds.',
    description:
      'Spider anchors automatically to the ceiling directly above its placement and tucks out of sight until a player walks underneath. The moment you pass beneath, it drops down fast on a silk web onto your head—if you do not spam E 5 times within 2 seconds to shake it off and kill it, you suffer a defeat and trigger the Death Animation.',
    elementType: 'spider',
    specialKind: 'element',
    facts: [
      'Default size: 30 x 30 px; snaps automatically onto overhead ceilings',
      'Stays hidden tucked on the ceiling until a player walks underneath its lane',
      'Latches onto the player head for 2.0 seconds—spam E 5 times (or tap the struggle prompt) to kill the Spider',
      'Failing to escape in 2 seconds kills the player; Shield Orbs block and defeat it on contact',
    ],
    aliases: ['Ceiling Spider', 'Spiders', 'Ceiling Spiders', 'spider'],
  },
  {
    title: 'Death Animation',
    category: 'systems-modes',
    summary: 'Classic Mario-style defeat sequence with spinning knockoff off the screen edge and closing black borders.',
    description:
      'Introduced in Version 7.0, every defeat against Spikes, Lava Pool, Spider, or enemy hazards triggers a dramatic Mario-style Death Animation: after a quick shock freeze-frame, Cubio pops upward, spins through the air off the bottom edge of the viewport, and thick black borders close inward from all four edges before respawning at Spawn Point or Checkpoint. Players can also switch back to the Classic particle-burst death animation anytime in Settings or during the Tutorial setup with live previews.',
    specialKind: 'standard',
    facts: [
      'Works consistently at 60Hz fixed physics across all Themes including Paper and Retro',
      'Triggered by Spikes, Lava Pool, Laser Emitter, Black Hole, Shield Guard, or Spider',
      'Closes black viewport borders inward around the spinning falling player',
      'Switch between Mario Style and Classic burst anytime in Settings or the Tutorial setup',
      'Respawns cleanly at Spawn Point or your latest activated Checkpoint',
    ],
    aliases: ['Mario Death Animation', 'Dying Animation', 'Dieing Animation', 'Classic Death Animation'],
  },
  {
    title: 'Boss Enemy',
    category: 'hazards-enemies',
    summary: 'Crowned multi-HP arena boss with multiple visual variants and plasma attacks.',
    description:
      'Boss Enemy is the heavyweight guardian capped at one per level. Featuring selectable variants—Slime King, Cave Golem, Circuit Tank, Nimbus Wraith, and Cartridge Overlord—each Boss Enemy leaps, fires plasma barrages, and absorbs multiple stomps before dropping victory.',
    elementType: 'boss',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 64 px (limit 1 Boss Enemy per map)',
      '5 distinct variants: Slime King, Cave Golem, Circuit Tank, Nimbus Wraith, Cartridge Overlord',
      'Version 7.0 attack combo: telegraphed Ground Slam shockwaves that summon a Shield Guard or ceiling Spider',
      'Customizable Boss Title and Hit Points (HP) counter',
      'Powers boss stages in Cubio PaperWhite, Cubio New World, and Cubio Retro',
    ],
    aliases: ['Boss', 'Boss Enemies', 'boss'],
  },
  {
    title: 'Dragon Egg',
    category: 'hazards-enemies',
    summary: 'Pulsing mythical egg that hatches into an airborne dragon breathing Ice, Fire, or Rock.',
    description:
      'Dragon Egg counts down after the stage begins (or can be spawned directly) before cracking open into a winged flying dragon. Each hatched dragon breathes elemental hazards—Ice, Fire, Rock, or Random—turning open skies into dramatic aerial duels.',
    elementType: 'dragonegg',
    specialKind: 'element',
    facts: [
      'Default size: 38 x 44 px',
      'Configurable countdown hatch timer (dragonHatchSec)',
      'Selectable breath element: Ice, Fire, Rock, or Random',
      'Defeatable by dodging elemental attacks and timing counter-stomps',
    ],
    aliases: ['Dragon Eggs', 'Dragon', 'dragonegg'],
  },
  {
    title: 'Alien Drone',
    category: 'hazards-enemies',
    summary: 'Extraterrestrial saucer scout patrolling high-orbit zones and Cosmic sectors.',
    description:
      'Alien Drone is an otherworldly flying sentry unit closely related to Flyer Drone and Plasma Turret concepts in Cosmic and space-themed courses. Sweeping above Moon Bubble Blocks and patrolling near Fuel Cell and Rocket Thruster launch pads, Alien Drones guard high-altitude shortcuts.',
    customVisualId: 'alien-drone',
    specialKind: 'custom-visual',
    facts: [
      'Hovers with glowing cyan dome and pulsing under-beam scanner',
      'Built for Cosmic Themes, Moon Bubble Block zones, and space missions',
      'Shares aerial dodge-and-stomp pacing with Flyer Drone',
      'Pairs with Rocket Thruster, Fuel Cell, and Black Hole obstacles',
    ],
    aliases: ['Alien Drones'],
  },

  // =========================================================
  // 4. GAMEPLAY, INTERACTIVE & GOALS
  // =========================================================
  {
    title: 'Spawn Point',
    category: 'gameplay-goals',
    summary: 'Cyan beacon marking the exact starting coordinates where players enter a level.',
    description:
      'Spawn Point defines the starting spot for Cubio, Zubio, and Party racers when a level begins. Placing a Spawn Point safely on a flat Grass Block or Ground Block without immediate hazards ensures smooth verified runs and fair World Records.',
    elementType: 'spawn',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 32 px',
      'Every playable level uses a Spawn Point (falls back to safe ground if omitted)',
      'In One-Life Hardcore under Game Modes, all respawns return to the Spawn Point',
      'Shown in the Level Editor as a glowing cyan target beacon',
    ],
    aliases: ['Spawn Points', 'Spawn', 'spawn'],
  },
  {
    title: 'Door',
    category: 'gameplay-goals',
    summary: 'Interactive base-game wooden door pressed with E to toggle open or warp across channels.',
    description:
      'Door is a built-in interactive entrance added in Version 5.0 of Version History. Builders can configure a Door either in toggle mode (press E to swing it open and closed as a barrier) or warp mode (press E at Door A to step instantly through a matching Door channel across the map).',
    elementType: 'door',
    specialKind: 'element',
    facts: [
      'Default size: 36 x 64 px',
      'Two modes: toggle (open/close barrier) or warp (channel teleport via E)',
      'Supports channels A, B, C, and D plus custom door frame tint',
      'Works right in base maps without requiring any Extensions',
    ],
    aliases: ['Doors', 'door'],
  },
  {
    title: 'Pushable Crate',
    category: 'gameplay-goals',
    summary: 'Heavy stackable wooden box that slides, presses switches, and blocks enemy plasma.',
    description:
      'Pushable Crate obeys full 2D gravity, friction, and Water / Swim Zone buoyancy. Push crates across bridges to hold down Floor Switches, stack them to reach high ledges, drop them down Trapdoors, or stand behind them to block Plasma Turret shots.',
    elementType: 'crate',
    specialKind: 'element',
    facts: [
      'Default size: 40 x 40 px',
      'Pushable left/right, stackable, and pulled by Black Holes',
      'Holds down Floor Switches automatically when resting on top',
      'Optional auto-respawn toggle so puzzle softlocks are easy to avoid',
    ],
    aliases: ['Pushable Crates', 'Crate', 'crate'],
  },
  {
    title: 'Spring Pad',
    category: 'gameplay-goals',
    summary: 'High-tension crimson bounce coil that launches players high into the air.',
    description:
      'Spring Pad compresses on impact and fires Cubio skyward with a lively boing sound. Essential for vertical shortcuts, climbing out of deep pits, and reaching elevated Star Coins.',
    elementType: 'spring',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 32 px',
      'Instant vertical launch velocity far exceeding a standard jump',
      'Pairs with Dash Ring, Wind Fan, and Bouncy Cloud for aerial chains',
      'Appears across almost every Cubio campaign from Stage 1 onward',
    ],
    aliases: ['Spring Pads', 'Spring', 'spring'],
  },
  {
    title: 'Bounce Wall',
    category: 'gameplay-goals',
    summary: 'Elastic neon wall bumper that kicks players horizontally and upward on side impact.',
    description:
      'Bounce Wall turns vertical shafts into rapid pinball climbs. Touching its glowing pink bumper strips rebounds the player outward and upward automatically so you can ping-pong swiftly between opposing walls.',
    elementType: 'bouncewall',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 96 px (stretch vertically for tall shafts)',
      'Automatic directional rebound + upward lift on left/right impact',
      'Makes rhythmic wall-jump chimneys effortless to climb',
      'Glows brightly even in low-light Themes',
    ],
    aliases: ['Bounce Walls', 'bouncewall'],
  },
  {
    title: 'Boost Pad',
    category: 'gameplay-goals',
    summary: 'Flat cyan directional strip that rockets runners sideways at maximum dash velocity.',
    description:
      'Boost Pad sits flush along floors and launches any player stepping across it rapidly left or right. Ideal for long jumps over Lava Pools, speedrun straightaways, and shaving tenths of a second off World Records.',
    elementType: 'boostpad',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 18 px',
      'Configurable boost direction: left or right',
      'Stacks cleanly with Ice Block and Turbo Slide Block momentum',
      'Animated neon chevrons point toward the launch direction',
    ],
    aliases: ['Boost Pads', 'boostpad'],
  },
  {
    title: 'Dash Ring',
    category: 'gameplay-goals',
    summary: 'Floating sky ring that propels airborne players forward and upward mid-flight.',
    description:
      'Dash Ring hangs in midair along sweeping aerial paths. Touching the ring gives an immediate forward-upward burst that lets you clear impossible voids between Floating Platforms or dodge Black Holes mid-leap.',
    elementType: 'dashring',
    specialKind: 'element',
    facts: [
      'Default size: 44 x 44 px',
      'Selectable directional thrust (left or right) with brief recharge flash',
      'Resets fall speed smoothly mid-jump',
      'Commonly chained after Spring Pads and Wind Fans',
    ],
    aliases: ['Dash Rings', 'dashring'],
  },
  {
    title: 'Wind Fan',
    category: 'gameplay-goals',
    summary: 'Turbo blower fan creating continuous updrafts or directional air currents.',
    description:
      'Wind Fan pushes a steady visible stream of air upward, downward, left, or right across a configurable range and strength. Hover smoothly across hazards, glide upward into sky gardens, or fight headwinds on hard courses.',
    elementType: 'windfan',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 32 px',
      'Configurable direction (up, down, left, right), windRange, and windStrength',
      'Sustains continuous hover lift while inside the airflow stream',
      'Animated wind ribbons show the exact push zone during gameplay',
    ],
    aliases: ['Wind Fans', 'windfan'],
  },
  {
    title: 'Bumper Orb',
    category: 'gameplay-goals',
    summary: 'Circular pinball-style orb that rebounds players forcefully along impact angles.',
    description:
      'Bumper Orb bounces players away radially whenever touched—below, sideways, or from above. Cluster multiple Bumper Orbs together for arcade pinball chambers or risky shortcut bounces.',
    elementType: 'bumperorb',
    specialKind: 'element',
    facts: [
      'Default size: 42 x 42 px',
      '360-degree radial pinball knockback impulse',
      'Can rescue falling runners or deflect careless jumps',
      'Flashes with bright pink-and-gold rings on impact',
    ],
    aliases: ['Bumper Orbs', 'bumperorb'],
  },
  {
    title: 'Floor Switch',
    category: 'gameplay-goals',
    summary: 'Color-coded pressure button that toggles matching Bridge Blocks open or solid.',
    description:
      'Floor Switch connects wirelessly by color channel (Red, Blue, Green, or Purple) to Bridge Blocks of the matching hue. Step onto a Floor Switch or rest a Pushable Crate on top to reshape bridges, gates, and enemy traps.',
    elementType: 'switchblock',
    specialKind: 'element',
    facts: [
      'Default size: 44 x 18 px',
      '4 channels: red, blue, green, and purple',
      'Activated by players or Pushable Crates',
      'Instantly flips every Bridge Block sharing its color',
    ],
    aliases: ['Floor Switches', 'Switch', 'switchblock'],
  },
  {
    title: 'Bridge Block',
    category: 'gameplay-goals',
    summary: 'Retractable solid/hollow gate controlled by matching color-coded Floor Switches.',
    description:
      'Bridge Block links directly to Floor Switches of the same Red, Blue, Green, or Purple channel. Depending on bridgeDefaultOpen, a bridge starts either solid or wireframe-hollow and flips state whenever its Floor Switch is triggered.',
    elementType: 'bridgeblock',
    specialKind: 'element',
    facts: [
      'Default size: 96 x 24 px',
      'Shares 4 color channels with Floor Switch (red, blue, green, purple)',
      'Supports starting open/hollow or starting closed/solid',
      'Powers laser-free puzzle gates and cooperative Cubio & Zubio doors',
    ],
    aliases: ['Bridge Blocks', 'bridgeblock'],
  },
  {
    title: 'Trigger',
    category: 'gameplay-goals',
    summary: 'Invisible-in-play logic node running event-driven messages, spawns, deletes, and music swaps.',
    description:
      'Trigger lets creators script dynamic level events visually inside the Level Editor. Choose an activation event (such as on touch, on start, near trigger, all coins collected, or on jump) and chain outputs that display dialogue, spawn enemies, delete blocks, or swap Sound Editor tracks.',
    elementType: 'trigger',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 64 px (hidden cleanly during live play)',
      '6 trigger events: on_touch_trigger, on_start, on_touch_block, on_near_trigger, on_collect_all_coins, on_jump',
      '4 output actions: say message, spawn enemies, delete target block, or change music',
      'Supports one-time firing (triggerOnce) and custom editor shapes',
    ],
    aliases: ['Triggers', 'trigger'],
  },
  {
    title: 'Enemy Spawner',
    category: 'gameplay-goals',
    summary: 'Automated portal cage that continuously deploys chosen enemies on an interval.',
    description:
      'Enemy Spawner summons Chaser Enemy, Hopper Enemy, Flyer Drone, Plasma Turret, Saw Spikeball, Boss Enemy, or Dragon waves every N seconds—either endlessly or capped between 1 and 100 total spawns.',
    elementType: 'spawner',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 48 px',
      'Choose enemy type, interval seconds, and forever vs max-count cap (1–100)',
      'Great for survival arenas, boss add waves, and dynamic obstacle climbs',
      'Visible steel-and-crimson reactor cage signals incoming threats',
    ],
    aliases: ['Enemy Spawners', 'Spawner', 'spawner'],
  },
  {
    title: 'Portal',
    category: 'gameplay-goals',
    summary: 'Swirling warp doorway that teleports players between matching A, B, C, or D channels.',
    description:
      'Portal links distant areas of a map instantly across four vivid color-coded channels: Cyan (A), Magenta (B), Gold (C), and Emerald (D). Step into one Portal to emerge smoothly at its paired destination Portal.',
    elementType: 'portal',
    specialKind: 'element',
    facts: [
      'Default size: 36 x 56 px',
      '4 color channels: A (Cyan), B (Magenta), C (Gold), D (Emerald)',
      'Can link back-and-forth across sub-areas or project across long worlds',
      'Essential tool for puzzle mazes and non-linear exploration',
    ],
    aliases: ['Portals', 'portal'],
  },
  {
    title: 'Gravity Flip',
    category: 'gameplay-goals',
    summary: 'Violet inversion orb that reverses gravity to walk along ceilings or restore normal ground.',
    description:
      'Gravity Flip flips player vertical physics upside-down (or snaps explicitly Up or Down), letting Cubio run across ceiling Grass Blocks and jump downward toward reversed Spikes before flipping back.',
    elementType: 'gravityflip',
    specialKind: 'element',
    facts: [
      'Default size: 36 x 36 px',
      'Three modes: toggle gravity, force upside-down (up), or restore normal (down)',
      'Reverses jump direction cleanly as well as Spring Pad kicks',
      'Signature high-skill mechanic in Cyber and Cubio New World chapters',
    ],
    aliases: ['Gravity Flips', 'gravityflip'],
  },
  {
    title: 'Scale Block',
    category: 'gameplay-goals',
    summary: 'Emerald modifier block resizing players and enemies to 2x giant, 2x tiny, or 1x normal.',
    description:
      'Scale Block changes character proportions on contact—doubling height to smash through tall jumps and crack Gravity Pipes, shrinking down to slip through narrow 1-block tunnels, or resetting back to standard 1x scale.',
    elementType: 'scaleblock',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 48 px',
      'Three modes: grow (2x), shrink (0.5x), or reset (1x)',
      'Giant scale triggers Gravity Pipe overload physics',
      'Stacks cleanly alongside puzzle corridors and 3x Bigger pickups',
    ],
    aliases: ['Scale Blocks', 'scaleblock'],
  },
  {
    title: 'Invisibility Token',
    category: 'gameplay-goals',
    summary: 'Collectible cloak token that renders the player translucent so Chaser Enemies lose track.',
    description:
      'Invisibility Token hides the player in stealth shimmer for a customizable duration, allowing sneaky passage directly past patrolling Chaser Enemies and watchful guards.',
    elementType: 'invisibilitytoken',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 32 px',
      'Configurable invisibility duration in seconds',
      'Prevents enemy sight detection while active',
      'Renders the player with a sleek translucent stealth shimmer',
    ],
    aliases: ['Invisibility Tokens', 'invisibilitytoken'],
  },
  {
    title: 'Shield Orb',
    category: 'gameplay-goals',
    summary: 'Golden energy barrier pickup that absorbs one lethal hazard or enemy hit.',
    description:
      'Shield Orb surrounds Cubio in a protective golden ring that absorbs one hit from Spikes, Lava Pool contact, Saw Spikeballs, or enemies—shattering safely with brief invulnerability frames instead of resetting you to a Checkpoint.',
    elementType: 'shieldorb',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 32 px',
      'Absorbs 1 lethal hazard hit before breaking',
      'Crucial safety net in One-Life Hardcore under Game Modes',
      'Displayed as an orbiting golden shield aura around your avatar',
    ],
    aliases: ['Shield Orbs', 'Shield', 'shieldorb'],
  },
  {
    title: 'Key',
    category: 'gameplay-goals',
    summary: 'Color-matched collectible key used to unlock Locked Doors or Treasure Chests.',
    description:
      'Key floats along side paths and secret ledges until picked up, trailing behind the player until brought to a Locked Door of the matching keyColor (gold, red, blue, green, purple, or treasure).',
    elementType: 'key',
    specialKind: 'element',
    facts: [
      'Default size: 26 x 26 px',
      'Supports 6 colors: gold, red, blue, green, purple, and treasure',
      'Follows smoothly behind the player once collected',
      'Automatically unlocks the matching Locked Door or Treasure Chest on touch',
    ],
    aliases: ['Keys', 'key'],
  },
  {
    title: 'Locked Door',
    category: 'gameplay-goals',
    summary: 'Armored barrier gate opened permanently once you bring its matching colored Key.',
    description:
      'Locked Door blocks progress solidly until touched while carrying a Key of the matching color. Unlike the base-game toggle Door, Locked Doors require key-hunting exploration across branching rooms.',
    elementType: 'lockeddoor',
    specialKind: 'element',
    facts: [
      'Default size: 36 x 64 px',
      'Matches the 6 color channels of Key collectibles',
      'Opens with a crisp unlock effect and stays open for the run',
      'Great for Metroidvania-style dungeons and puzzle maps',
    ],
    aliases: ['Locked Doors', 'lockeddoor'],
  },
  {
    title: 'Treasure Chest',
    category: 'gameplay-goals',
    summary: 'Locked chest unlocked with a Treasure Key that erupts into a shower of bonus Coins.',
    description:
      'Treasure Chest hides high-value stashes of Coins inside levels. Pair a Treasure Chest with a treasure-tinted Key tucked in an optional challenge room to shower the player in collectible gold Coins upon unlocking.',
    elementType: 'chest',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 40 px',
      'Configurable coin payout (chestCoins) upon unlocking',
      'Unlocked with matching treasure Key',
      'Launches celebratory golden coins in an arc',
    ],
    aliases: ['Treasure Chests', 'Chest', 'chest'],
  },
  {
    title: 'Coin',
    category: 'gameplay-goals',
    summary: 'Classic spinning gold token collected for score, wallet Coins, and unlocking Coin Vaults.',
    description:
      'Coin is the classic golden pickup placed along jump arcs to guide players and reward exploration. In Coin Vault Hunt mode—or on any map with a Coin Vault—every Coin in the stage must be collected before the finish vault opens. Coins also contribute toward your global Coins balance.',
    elementType: 'coin',
    specialKind: 'element',
    facts: [
      'Default size: 24 x 24 px',
      'Tracked live on the gameplay HUD counter',
      'Required in full to unlock Coin Vault finishes and Coin Hunt victories',
      'Magnetic Coins get pulled in automatically by Coin Magnet',
    ],
    aliases: ['Coins Collectible', 'coin'],
  },
  {
    title: 'Star Coin',
    category: 'gameplay-goals',
    summary: 'Giant secret three-per-map collectible star medallions placed off the main path.',
    description:
      'Star Coin is a large gleaming star medallion placed in sets of 3 per stage inside tricky alcoves or high challenges. Finding all three Star Coins in Cubio Retro or community maps proves complete mastery of a level.',
    elementType: 'starcoin',
    specialKind: 'element',
    facts: [
      'Default size: 44 x 44 px (standard rule: place 3 per level when used)',
      'Tracks individual collection slots (1, 2, 3) across HUD and Victory summary',
      'Grants bonus recognition in Cubio Retro and level victory summaries',
      'Works with Coin Magnet attraction too',
    ],
    aliases: ['Star Coins', 'starcoin'],
  },
  {
    title: 'Checkpoint',
    category: 'gameplay-goals',
    summary: 'Mid-level emerald respawn banner that saves your progress if defeated later.',
    description:
      'Checkpoint raises its emerald banner when touched, moving your respawn anchor from the Spawn Point to the Checkpoint location (while preserving clear timers). Note that Checkpoints are disabled in One-Life Hardcore mode under Game Modes.',
    elementType: 'checkpoint',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 60 px',
      'Automatically disabled and visually locked in One-Life Hardcore mode',
      'Triggers emerald wave and chimes on first touch',
      'Essential for longer Worlds, Boss Enemy runs, and multi-stage levels',
    ],
    aliases: ['Checkpoints', 'checkpoint'],
  },
  {
    title: 'Checkered Flag',
    category: 'gameplay-goals',
    summary: 'Classic black-and-white goal pole marking the finish line of standard levels.',
    description:
      'Checkered Flag ends the stage immediately upon contact, stopping the official speedrun timer, recording World Records and Pet world records, and opening the Victory screen. In Coin Hunt mode, Checkered Flag transforms automatically into a Coin Vault.',
    elementType: 'flag',
    specialKind: 'element',
    facts: [
      'Default size: 40 x 80 px',
      'Completes the map and records exact simulation clear time',
      'Automatically converts into a Coin Vault if Coin Vault Hunt Game Mode is active',
      'Required to verify maps before publishing to Community Explore',
    ],
    aliases: ['Checkered Flags', 'Flag', 'flag'],
  },
  {
    title: 'Coin Vault',
    category: 'gameplay-goals',
    summary: 'Armored golden goal vault that stays sealed until every Coin in the level is collected.',
    description:
      'Coin Vault replaces the standard Checkered Flag whenever Coin Hunt mode is chosen—or can be placed directly in any Classic stage. Reaching it early shows how many Coins remain before its vault door unlocks to finish the course.',
    elementType: 'coinvault',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 64 px',
      'Displays live remaining Coin count lock indicator until all coins are gathered',
      'Turns any level into an exploration scavenger challenge',
      'Eligible for full World Records & Pet world records verification',
    ],
    aliases: ['Coin Vaults', 'coinvault'],
  },
  {
    title: 'Rainbow coin',
    category: 'gameplay-goals',
    summary: 'Prismatic high-value bonus coin from Cubio’s early builds shimmering across every color of the spectrum.',
    description:
      'Rainbow coin is a multi-hued prism medallion celebrating mastery alongside standard Coins and Star Coins. Paired visually with Rainbow block and Rainbow Bounce Block, it represents high-value bonus pickups originating in the earliest Cubio Beta builds and custom showcase courses.',
    customVisualId: 'rainbow-coin',
    specialKind: 'custom-visual',
    facts: [
      'Cycles through iridescent spectrum highlights instead of plain gold',
      'Companion collectible to Coin and Star Coin milestones',
      'Frequently paired with Rainbow block, Blueboin, and original Cubio Beta builds',
      'Collectible bonus reward contributing to Coins stashes',
    ],
    aliases: ['Rainbow Coin', 'Rainbow coins'],
  },
  {
    title: 'Blueboin',
    category: 'gameplay-goals',
    summary: 'Distinctive cobalt-blue bonus orb collectible from Cubio’s original early builds.',
    description:
      'Blueboin is a vivid sapphire-blue orb token distinct from gold Coins and Rainbow coins. Featured in the original early Cubio Beta builds when the game was first made alongside custom creator challenges, spotting a Blueboin signals an alternate route or high-tier reward.',
    customVisualId: 'blueboin',
    specialKind: 'custom-visual',
    facts: [
      'Vibrant electric-blue coin/orb silhouette with inner white core gleam',
      'Stands out visually from golden Coins and red-tipped hazards',
      'Connected to Rainbow coin, Fuel Cell, and original Cubio Beta collectibles',
      'Rewards curiosity on off-beat sky ledges and hidden alcoves',
    ],
    aliases: ['Blueboins'],
  },
  {
    title: 'Rocket Thruster',
    category: 'gameplay-goals',
    summary: 'High-thrust booster engine unit used for vertical rocketry and space-age stages.',
    description:
      'Rocket Thruster represents the propulsion engine powering Cubio spacecraft, docked rockets in Cubio New World, and vertical thrust mechanics powered by Fuel Cells. Firing up with fiery exhaust plumes, Rocket Thrusters launch builds far above normal Jump and Spring Pad altitudes.',
    customVisualId: 'rocket-thruster',
    specialKind: 'custom-visual',
    facts: [
      'Industrial thruster nozzle housing with glowing plasma exhaust',
      'Inspired by docked rocket thrusters seen in Cubio New World cutscenes and levels',
      'Designed conceptually to consume or pair with Fuel Cell pickups',
      'Pairs with Alien Drone, Black Hole, and Moon Bubble Block in space levels',
    ],
    aliases: ['Rocket Thrusters'],
  },
  {
    title: 'Fuel Cell',
    category: 'gameplay-goals',
    summary: 'Pressurized emerald-cyan energy canister powering Rocket Thrusters and survival tech.',
    description:
      'Fuel Cell is a glowing sci-fi energy battery cell designed to refuel Rocket Thruster launches, power space-station mechanisms, and sustain high-altitude exploration past Alien Drones. Its glowing liquid core makes it easy to spot against dark Cosmic or Cyber backdrops.',
    customVisualId: 'fuel-cell',
    specialKind: 'custom-visual',
    facts: [
      'Glowing cyan-emerald glass cylinder capped with metallic electrodes',
      'Recharges propulsion concepts like Rocket Thruster and jet climbs',
      'Shares thematic synergy with Cosmic Themes, Survive fuel timers, and Alien Drone stages',
      'High visibility in dark Fog Zones and space stages',
    ],
    aliases: ['Fuel Cells'],
  },

  // =========================================================
  // 5. SCENERY & DECOR
  // =========================================================
  {
    title: 'Particle Emitter',
    category: 'scenery-decor',
    summary: 'Configurable effects node spawning sparks, embers, snow, bubbles, stars, smoke, or confetti.',
    description:
      'Particle Emitter lets creators add atmospheric motion anywhere in a map without hurting performance. Pick from 7 particle kinds—sparks, embers, snow, bubbles, stars, smoke, or confetti—adjust spray direction and emission rate, and optionally hide the emitter icon during live play.',
    elementType: 'particleemitter',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 32 px (emitterHiddenInPlay hides box during gameplay)',
      '7 built-in particle types: sparks, embers, snow, bubbles, stars, smoke, confetti',
      '5 directional modes: up, down, left, right, or radial burst',
      'Custom tint color and configurable emission rate',
    ],
    aliases: ['Particle Emitters', 'particleemitter'],
  },
  {
    title: 'Pillar',
    category: 'scenery-decor',
    summary: 'Classical fluted stone column that stays in the background without blocking movement.',
    description:
      'Pillar adds monumental temple, palace, and ruin architecture behind your playable paths. Because it is pass-through decor, Cubio can run freely in front of Pillars while framing Stone Block halls and Boss Enemy chambers.',
    elementType: 'pillar',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 128 px; stretches tall for grand halls',
      'Non-blocking architectural background prop',
      'Pairs naturally with Stone Block, Lantern, and Fog Zone interiors',
      'Supports custom color tinting inside the Level Editor',
    ],
    aliases: ['Pillars', 'pillar'],
  },
  {
    title: 'Fog Zone',
    category: 'scenery-decor',
    summary: 'Atmospheric darkness veil dynamically illuminated by players, lanterns, jack-o-lanterns, and lava.',
    description:
      'Fog Zone wraps caves, haunted woods, or deep mines in thick atmospheric darkness. Real dynamic light halos cut smoothly through the fog around your player, Street Lanterns, Jack-o-lanterns, and Lava Pools—creating dramatic exploration ambiance.',
    elementType: 'fogzone',
    specialKind: 'element',
    facts: [
      'Default size: 520 x 360 px (freely scalable across whole rooms)',
      'Configurable fog darkness intensity, light radius, and mist color',
      'Automatically lit up by Players, Street Lantern, Jack-o-lantern, and Lava Pool',
      'Pairs strongly with Underground and Halloween Themes',
    ],
    aliases: ['Fog Zones', 'fogzone'],
  },
  {
    title: 'Adaptive Tree',
    category: 'scenery-decor',
    summary: 'Lush rounded tree whose canopy adapts across themes—and turns into glowing crystal spikes underground.',
    description:
      'Adaptive Tree automatically matches its foliage and trunk to your map theme: leafy green in Grassland, autumnal orange in Thanksgiving, snowy pine highlights in Christmas, stark ink outlines in Paper, and razor-like glowing multi-colored crystal spikes in the Underground theme.',
    elementType: 'tree',
    specialKind: 'element',
    facts: [
      'Default size: 80 x 112 px',
      'Non-solid background scenery prop',
      'Transforms into tall glowing crystal spikes inside the Underground theme',
      'Blends seamlessly across theme transition zones',
    ],
    aliases: ['Adaptive Trees', 'Tree', 'tree'],
  },
  {
    title: 'Pine Tree',
    category: 'scenery-decor',
    summary: 'Layered evergreen pine that shifts into glowing crystal spires inside Underground caverns.',
    description:
      'Pine Tree lines alpine slopes, forests, and wintry peaks with crisp evergreen tiers. Just like Adaptive Tree, placing a Pine Tree inside an Underground biome turns it into towering glowing crystal spikes emerging from the cavern floor.',
    elementType: 'pinetree',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 112 px',
      'Adapts canopy color to active Grass & Theme palette',
      'Turns into jagged glowing crystal spires in Underground Themes',
      'Complements Snowman and Christmas Tree in snowy vistas',
    ],
    aliases: ['Pine Trees', 'pinetree'],
  },
  {
    title: 'Foliage Bush',
    category: 'scenery-decor',
    summary: 'Decorative shrub dotted with tiny blossoms tinted to your active theme accent color.',
    description:
      'Foliage Bush adds soft low-lying greenery and subtle berry/blossom accents along Grass Block paths without obstructing jumps or sightlines.',
    elementType: 'bush',
    specialKind: 'element',
    facts: [
      'Default size: 64 x 36 px',
      'Leaves and blossoms automatically sync with your chosen Theme',
      'Pass-through foreground/background foliage detail',
      'Pairs with Wildflowers and Mossy Rock',
    ],
    aliases: ['Bush', 'bush'],
  },
  {
    title: 'Wildflowers',
    category: 'scenery-decor',
    summary: 'Two-stem decorative blossoms colored harmoniously by your stage theme.',
    description:
      'Wildflowers bring tiny splashes of life to Grass Block meadows, parkour islands, and calm intro zones before treacherous obstacles begin.',
    elementType: 'flower',
    specialKind: 'element',
    facts: [
      'Default size: 36 x 32 px',
      'Petals blend grass highlight colors with theme accent colors',
      'Purely decorative pass-through detail',
      'Looks sharp in Paper and Grassland Themes alike',
    ],
    aliases: ['Flower', 'Flowers', 'flower'],
  },
  {
    title: 'Mossy Rock',
    category: 'scenery-decor',
    summary: 'Faceted boulder capped with theme-matching moss for scenic terrain framing.',
    description:
      'Mossy Rock sits cleanly atop Ground Blocks, cave ledges, and riverbeds, softening flat edges with carved rock facets and adaptive moss.',
    elementType: 'rock',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 34 px',
      'Slate body adapts subtly toward ground tone; top moss matches grass color',
      'Pass-through background prop',
      'Fits caves, forests, and ruins',
    ],
    aliases: ['Rock', 'Mossy Rocks', 'rock'],
  },
  {
    title: 'Street Lantern',
    category: 'scenery-decor',
    summary: 'Iron lamp post casting a warm glow that cuts cleanly through Fog Zones.',
    description:
      'Street Lantern illuminates town squares, bridges, and dark corridors. Whenever placed inside a Fog Zone, each Street Lantern creates a clear glowing pool of light showing nearby platforms and hazards.',
    elementType: 'lantern',
    specialKind: 'element',
    facts: [
      'Default size: 32 x 72 px',
      'Real dynamic light source inside Fog Zones',
      'Iron pole frame with warm glowing glass housing',
      'Pairs well with Brick Block towns, Signposts, and Wooden Fences',
    ],
    aliases: ['Lantern', 'Street Lanterns', 'lantern'],
  },
  {
    title: 'Wooden Fence',
    category: 'scenery-decor',
    summary: 'Pass-through picket rail fence crafted from theme-matched timber.',
    description:
      'Wooden Fence outlines farms, garden walkways, cliffs, and starting areas without impeding player movement. Wood tones automatically shift across Themes.',
    elementType: 'fence',
    specialKind: 'element',
    facts: [
      'Default size: 80 x 36 px',
      'Pass-through rustic border prop',
      'Matches the wood and platform colors of your current Theme',
      'Common companion to Signpost and Wood Block',
    ],
    aliases: ['Fence', 'Wooden Fences', 'fence'],
  },
  {
    title: 'Signpost',
    category: 'scenery-decor',
    summary: 'Trail wooden sign marking forks, warnings, and level directions.',
    description:
      'Signpost sits alongside Spawn Points and branching routes, visually signaling direction or custom Floating Text labels nearby.',
    elementType: 'signpost',
    specialKind: 'element',
    facts: [
      'Default size: 40 x 48 px',
      'Pass-through trail sign adapting to theme plank hues',
      'Pairs frequently with Floating Text and Arrow markers',
      'Common landmark near Doors and Checkpoints',
    ],
    aliases: ['Signposts', 'signpost'],
  },
  {
    title: 'Floating Text',
    category: 'scenery-decor',
    summary: 'Custom rotatable in-world typography for tutorials, dialogue, lore, and signage.',
    description:
      'Floating Text places clean, scalable, rotatable strings anywhere inside your map—ideal for teaching mechanics, writing story hints, labeling Portals, or signing creator credits.',
    elementType: 'text',
    specialKind: 'element',
    facts: [
      'Default size: 140 x 40 px with custom fontSize, color, and rotation angle',
      'Non-solid overlay text visible in both Editor and Play modes',
      'Subject to kid-safe profanity filtering for Cubio Parental Service safety',
      'Often paired with Arrow and Trigger dialogue outputs',
    ],
    aliases: ['Text', 'text'],
  },
  {
    title: 'Arrow',
    category: 'scenery-decor',
    summary: 'Rotatable pass-through directional pointer guiding jumps and secret paths.',
    description:
      'Arrow points runners cleanly toward blind drops, Wind Fan updrafts, hidden Doors, or quick speedrun turns at any custom angle and color.',
    elementType: 'arrow',
    specialKind: 'element',
    facts: [
      'Default size: 48 x 48 px with full 360-degree rotation & custom tint',
      'Purely visual guide—does not block movement',
      'Helps avoid blind leaps in fast Speed Trial levels',
      'Pairs naturally with Dash Ring and Floating Text',
    ],
    aliases: ['Arrows', 'arrow'],
  },

  // =========================================================
  // 6. SEASONAL & EVENT ITEMS
  // =========================================================
  {
    title: 'Tom Turkey',
    category: 'seasonal-addons',
    summary: 'Festive fanned-tail turkey decor from the official Thanksgiving Harvest Pack.',
    description:
      'Tom Turkey belongs to the built-in Thanksgiving Harvest Add-on pack in Addons. Standing cheerfully with bright autumn tail feathers, Tom Turkey brings seasonal harvest charm to autumn meadows and Thanksgiving stages.',
    elementType: 'turkey',
    specialKind: 'element',
    facts: [
      'Part of the official Thanksgiving Harvest Pack in Addons',
      'Default size: 36 x 38 px (decorative pass-through)',
      'Automatically unlocks alongside Pumpkin Pie, Cornucopia, and Hay Bale',
      'Matches the sunset palette of the Thanksgiving Theme',
    ],
    aliases: ['Turkey', 'turkey'],
  },
  {
    title: 'Cornucopia',
    category: 'seasonal-addons',
    summary: 'Woven horn of plenty overflowing with autumn produce from the Thanksgiving Add-on.',
    description:
      'Cornucopia decorates harvest plazas and feast stages in the Thanksgiving Harvest Pack, spilling pumpkins, fruit, and greens from its woven wicker basket.',
    elementType: 'cornucopia',
    specialKind: 'element',
    facts: [
      'Part of the official Thanksgiving Harvest Pack in Addons',
      'Default size: 40 x 34 px',
      'Non-blocking seasonal scenery prop',
      'Pairs with Tom Turkey, Hay Bale, and Pumpkin Pie',
    ],
    aliases: ['Cornucopias', 'cornucopia'],
  },
  {
    title: 'Pumpkin Pie',
    category: 'seasonal-addons',
    summary: 'Collectible whipped-cream pumpkin pie slice that counts directly as a Coin.',
    description:
      'Pumpkin Pie acts as a seasonal Thanksgiving collectible item: touching a slice awards +1 Coin on your level counter—even counting toward unlocking Coin Vaults and completing Coin Hunt maps!',
    elementType: 'pumpkinpie',
    specialKind: 'element',
    facts: [
      'Part of the official Thanksgiving Harvest Pack in Addons',
      'Default size: 26 x 26 px',
      'Collectible behavior: increments your Coin counter and unlocks Coin Vaults',
      'Features golden crust, orange filling, and whipped-cream dollop',
    ],
    aliases: ['Pumpkin Pies', 'pumpkinpie'],
  },
  {
    title: 'Hay Bale',
    category: 'seasonal-addons',
    summary: 'Walkable golden autumn hay block from the Thanksgiving Harvest Add-on.',
    description:
      'Hay Bale is a solid bound golden straw block usable as farm stairs, barn walls, and country obstacles alongside Wood Blocks and Wooden Fences.',
    elementType: 'haybale',
    specialKind: 'element',
    facts: [
      'Part of the official Thanksgiving Harvest Pack in Addons',
      'Default size: 36 x 36 px',
      'Full solid walkable physics block',
      'Featured in official Thanksgiving autumn obstacle courses',
    ],
    aliases: ['Hay Bales', 'haybale'],
  },
  {
    title: 'Pumpkin',
    category: 'seasonal-addons',
    summary: 'Decorative orange harvest pumpkin from the Halloween Spook Pack Add-on.',
    description:
      'Pumpkin adds classic autumn and spooky patch flair to Halloween stages without blocking movement. Pairs directly with glowing Jack-o-lanterns inside dark Fog Zones.',
    elementType: 'pumpkin',
    specialKind: 'element',
    facts: [
      'Part of the official Halloween Spook Pack in Addons',
      'Default size: 24 x 24 px',
      'Pass-through seasonal decoration',
      'Included alongside Witch, Bat, and Skull avatar hats',
    ],
    aliases: ['Pumpkins', 'pumpkin'],
  },
  {
    title: 'Jack-o-lantern',
    category: 'seasonal-addons',
    summary: 'Candle-lit carved pumpkin from the Halloween Add-on that illuminates dark Fog Zones.',
    description:
      'Jack-o-lantern glows warmly from its carved eyes and grin. Better yet, just like Street Lanterns and Lava Pools, Jack-o-lanterns actively pierce through Fog Zone darkness to reveal hidden ledges around you.',
    elementType: 'jackolantern',
    specialKind: 'element',
    facts: [
      'Part of the official Halloween Spook Pack in Addons',
      'Default size: 26 x 26 px',
      'Real glowing light source inside dark Fog Zones',
      'Complements the eerie dusk gradient of the Halloween Theme',
    ],
    aliases: ['Jack-o-lanterns', 'Jack o lantern', 'jackolantern'],
  },
  {
    title: 'Snowman',
    category: 'seasonal-addons',
    summary: 'Top-hatted cheerful snowman from the Christmas & Winter Wonderland Add-on.',
    description:
      'Snowman stands bundled in a festive red scarf, carrot nose, and top hat across wintry Christmas levels and Cubiofest 2026 event grounds.',
    elementType: 'snowman',
    specialKind: 'element',
    facts: [
      'Part of the official Christmas & Winter Wonderland Pack in Addons',
      'Default size: 32 x 48 px',
      'Non-blocking seasonal scenery figure',
      'Paired with Christmas Tree, Candy Cane, and Ice Blocks',
    ],
    aliases: ['Snowmen', 'snowman'],
  },
  {
    title: 'Christmas Present',
    category: 'seasonal-addons',
    summary: 'Golden-ribbon wrapped gift collectible from the Christmas Add-on that counts as a Coin.',
    description:
      'Christmas Present rewards exploration just like Coins and Pumpkin Pies: collecting one increments the stage Coin tally, helps unlock Coin Vaults, and spreads holiday cheer across Cubiofest 2026 maps.',
    elementType: 'present',
    specialKind: 'element',
    facts: [
      'Part of the official Christmas & Winter Wonderland Pack in Addons',
      'Default size: 26 x 26 px',
      'Collectible reward behavior (counts toward Coin total)',
      'Wrapped in crimson paper and golden bow',
    ],
    aliases: ['Christmas Presents', 'Present', 'present'],
  },
  {
    title: 'Christmas Tree',
    category: 'seasonal-addons',
    summary: 'Star-topped decorated holiday evergreen from the Christmas Add-on.',
    description:
      'Christmas Tree towers over festive villages adorned with colorful glowing ornaments and a golden star finial, illuminating winter nights under falling snow.',
    elementType: 'christmastree',
    specialKind: 'element',
    facts: [
      'Part of the official Christmas & Winter Wonderland Pack in Addons',
      'Default size: 40 x 56 px',
      'Decorated evergreen pine with twinkling colored baubles',
      'Featured prominently in Christmas Theme levels and Cubiofest 2026',
    ],
    aliases: ['Christmas Trees', 'christmastree'],
  },
  {
    title: 'Candy Cane',
    category: 'seasonal-addons',
    summary: 'Peppermint striped candy arch prop from the Christmas Add-on.',
    description:
      'Candy Cane curves in classic red-and-white peppermint stripes along snowy paths, cozy cottages, and holiday parkour climbs.',
    elementType: 'candycane',
    specialKind: 'element',
    facts: [
      'Part of the official Christmas & Winter Wonderland Pack in Addons',
      'Default size: 24 x 36 px',
      'Pass-through peppermint holiday scenery prop',
      'Pairs with Christmas Present, Snowman, and snow-drifted Grass Blocks',
    ],
    aliases: ['Candy Canes', 'candycane'],
  },

  // =========================================================
  // 7. EXTENSIONS, POWERS & VEHICLES
  // =========================================================
  {
    title: 'Rainbow Bounce Block',
    category: 'extensions-vehicles',
    summary: 'Cubio Expansion Pack solid prism block that rockets players sky-high with rainbow sparks.',
    description:
      'Rainbow Bounce Block is part of the official Cubio Expansion Pack inside Extensions. Standing on top of this solid shimmering prism block automatically launches Cubio skyward in a burst of rainbow sparks—holding Jump increases launch altitude even further.',
    elementType: 'exp_rainbow_bounce',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 64 x 32 px; solid block with automatic bounce on top landing',
      'Emits vivid multi-colored prism spark trails on every launch',
      'Hold Jump during bounce contact for maximum height',
    ],
    aliases: ['Rainbow Bounce', 'exp_rainbow_bounce'],
  },
  {
    title: 'Mystery Surprise Box',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack ? block that bursts out confetti and +3 bonus Coins when bonked or stomped.',
    description:
      'Mystery Surprise Box brings classic question-mark prize blocks to the Cubio Expansion Pack in Extensions. Bump it cleanly from underneath or stomp down onto its top face to erupt celebratory confetti and collect +3 instant Coins.',
    elementType: 'exp_surprise_box',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 40 x 40 px; solid block collision',
      'Activated from below OR above for instant +3 Coins + confetti burst',
      'Transitions to spent state cleanly after delivering its prize',
    ],
    aliases: ['Mystery Surprise Boxes', 'Surprise Box', 'exp_surprise_box'],
  },
  {
    title: 'Turbo Slide Block',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack neon cyan ice block that surges horizontal dash speed with spark trails.',
    description:
      'Turbo Slide Block upgrades classic Ice Blocks inside the Cubio Expansion Pack. Touching its slick neon cyan surface accelerates horizontal movement drastically while kicking up bright cyan speed sparks—ideal for clearing colossal chasm leaps.',
    elementType: 'exp_turbo_ice',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 96 x 32 px',
      'Massively boosts horizontal run velocity across low-friction ice',
      'Combines nicely with Dash Rings and Boost Pads',
    ],
    aliases: ['Turbo Slide', 'exp_turbo_ice'],
  },
  {
    title: 'Moon Bubble Block',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack zero-gravity glass field allowing weightless midair floating and swimming.',
    description:
      'Moon Bubble Block fills a translucent indigo-violet glass region with zero-gravity space physics. Step inside the bubble from any edge to float weightlessly, change vertical elevation smoothly, and thread carefully past Floating hazards.',
    elementType: 'exp_zero_g_zone',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 96 x 96 px (scalable to large anti-gravity chambers)',
      'Enables smooth weightless 2D floating and steering in midair',
      'Leaves crisp glowing dust specks drifting inside the glass zone',
    ],
    aliases: ['Moon Bubble', 'Moon Bubble Zone', 'Zero G Zone', 'exp_zero_g_zone'],
  },
  {
    title: '3x Bigger',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack powerup expanding Cubio to 3x size to crush Crumble Tiles and enemies.',
    description:
      '3x Bigger transforms your character into a towering 3x giant for its active duration. While giant, simply jumping down onto regular enemies or touching Crumble Tiles shatters them cleanly—and heavy steps overload Gravity Pipes!',
    elementType: 'exp_giant_3x',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 38 x 38 px; configurable powerupDurationSec',
      'Shatters Crumble Tiles and crushes standard enemies effortlessly',
      'Distinct from Scale Block which provides 2x/0.5x permanent toggles',
    ],
    aliases: ['3x Giant', 'Giant Elixir', 'exp_giant_3x'],
  },
  {
    title: 'Enemy Morph',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack disguise powerup transforming you into a Chaser, Hopper, or Flyer.',
    description:
      'Enemy Morph lets builders choose a disguise form—Chaser Enemy, Hopper Enemy, or Flyer Drone—that players morph into upon collection. Disguised players fool enemy sightlines and inherit special traits like higher Hopper jumps or swooping air grace!',
    elementType: 'exp_enemy_morph',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 36 x 36 px',
      'Selectable morph form: chaser, hopper, or flyer',
      'Enemy guards ignore morphed players while active',
    ],
    aliases: ['exp_enemy_morph'],
  },
  {
    title: 'Coin Magnet',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack aura pickup pulling nearby Coins and Star Coins straight toward you.',
    description:
      'Coin Magnet projects an electromagnetic pull field around Cubio, vacuuming Coins, Star Coins, Pumpkin Pies, and Christmas Presents right off dangerous Spike ledges directly into your inventory.',
    elementType: 'exp_magnet',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 34 x 34 px',
      'Pulls Coins and Star Coins smoothly through air toward the player',
      'Makes Coin Vault Hunt stages noticeably faster and safer',
    ],
    aliases: ['Magnet', 'exp_magnet'],
  },
  {
    title: 'Time Slow',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack chronometer slowing Moving Sawblades, turrets, and enemies while keeping crisp player speed.',
    description:
      'Time Slow bends obstacle pacing by slowing Chaser Enemies, Hopper Enemies, Flyer Drones, Plasma Turrets, and Moving Sawblades while letting your movement stay responsive—giving you bullet-time precision over dense traps.',
    elementType: 'exp_slowmo',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 34 x 34 px',
      'Slows moving hazards, projectiles, and enemy AI speed',
      'Preserves sharp player jump and dash control',
    ],
    aliases: ['Slowmo', 'Time Slowmo', 'exp_slowmo'],
  },
  {
    title: 'Ghost Phase',
    category: 'extensions-vehicles',
    summary: 'Expansion Pack spectral powerup granting brief float plus temporary hazard and enemy immunity.',
    description:
      'Ghost Phase turns Cubio into a glowing translucent spirit for a short duration, granting gentle ghostly float alongside temporary immunity to Spikes, Plasma Turret bolts, and patrolling enemies.',
    elementType: 'exp_phase',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Cubio Expansion Pack (ext_expansion)',
      'Default size: 34 x 34 px',
      'Reduces gravity drag into smooth spectral float',
      'Grants temporary invulnerability against hazards and foes',
    ],
    aliases: ['Phase Ghost', 'exp_phase'],
  },
  {
    title: 'Cubio NPC',
    category: 'extensions-vehicles',
    summary: 'Autonomous cubio-v3 character with real gravity, solid collisions, and press-E text & voice chat.',
    description:
      'Cubio NPC comes from the official NPC Extension (ext_npc) inside Extensions. Powered autonomously by Cubio AI (cubio-v3), each Cubio NPC stands solidly on floors with real gravity and opens interactive text or voice conversations directly when you walk close and press E.',
    elementType: 'cubio_npc',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: NPC Extension (ext_npc)',
      'Default size: 36 x 40 px; custom npcName, npcPrompt, npcColor, and npcHat',
      'Press E nearby for live cubio-v3 text replies and optional voice speech',
      'Obeys real floor gravity and wall collision physics',
    ],
    aliases: ['Cubio NPCs', 'NPC', 'NPCs', 'cubio_npc'],
  },
  {
    title: 'NPC Car',
    category: 'extensions-vehicles',
    summary: 'CubioAI-driven sedan from the Car Extension with a solid rideable roof.',
    description:
      'NPC Car is an autonomous sedan vehicle unlocked by the official Car Extension. Cruising smoothly along streets and platforms, players can hop straight onto the car roof and ride it safely across hazards or set vehicleHazard for classic traffic-dodging maps.',
    elementType: 'npc_car',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Car Extension (ext_cars)',
      'Default size: 64 x 34 px; configurable speed, direction, color, and hazard mode',
      'Players can stand and jump cleanly off the vehicle roof',
      'Driven autonomously by cubio-v3 traffic AI',
    ],
    aliases: ['NPC Cars', 'npc_car'],
  },
  {
    title: 'Truck',
    category: 'extensions-vehicles',
    summary: 'Heavy cargo hauler from the Car Extension featuring a long flat trailer roof.',
    description:
      'Truck brings big-rig highway platforming to the Car Extension. Its long, flat cargo trailer provides generous footing to ride across wide crossings or hop onto adjacent Bus and Sports Car roofs.',
    elementType: 'car_truck',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Car Extension (ext_cars)',
      'Default size: 96 x 46 px',
      'Tall elevated trailer roof ideal as a moving mobile bridge',
      'Supports custom paint colors and directional cruising speed',
    ],
    aliases: ['Trucks', 'car_truck'],
  },
  {
    title: 'Sports Car',
    category: 'extensions-vehicles',
    summary: 'Sleek high-speed turbo coupe from the Car Extension that zips rapidly across flat lanes.',
    description:
      'Sports Car dashes fast down highways and factory lanes in the Car Extension. Because of its blazing top speed and low aerodynamic wedge shape, Sports Cars test reaction timing in vehicle-dodging or rapid hitchhiking stages.',
    elementType: 'car_sportscar',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Car Extension (ext_cars)',
      'Default size: 68 x 28 px',
      'High horizontal travel speed compared to Bus and Truck',
      'Supports hazard toggle or friendly roof-ride platforming',
    ],
    aliases: ['Sports Cars', 'car_sportscar'],
  },
  {
    title: 'Bus',
    category: 'extensions-vehicles',
    summary: 'Long multi-window passenger bus from the Car Extension acting as a moving elevated bridge.',
    description:
      'Bus stretches 118 pixels long in the Car Extension, giving runners an extra-long rolling platform across busy city lanes, bridges, and multi-vehicle highways.',
    elementType: 'car_bus',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Car Extension (ext_cars)',
      'Default size: 118 x 48 px',
      'Widest road vehicle roof for forgiving landings and multi-jump runs',
      'Cruises smoothly alongside NPC Cars, Trucks, and Sports Cars',
    ],
    aliases: ['Buses', 'car_bus'],
  },
  {
    title: 'Train Obstacle',
    category: 'extensions-vehicles',
    summary: 'High-speed locomotive with trailing railcars from the Car Extension that follows Train Tracks.',
    description:
      'Train Obstacle unleashes a roaring red locomotive pulling trailing railcars across crossings or along placed Train Tracks. Builders control train arrival intervals and car counts while players dodge level crossings or dash overhead.',
    elementType: 'car_train',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Car Extension (ext_cars)',
      'Default size: 156 x 52 px with configurable trainCars & trainIntervalMs',
      'Follows placed Train Track routes across horizontal and elevated paths',
      'Powerful boss-tier crossing obstacle',
    ],
    aliases: ['Train Obstacles', 'Train', 'Trains', 'car_train'],
  },
  {
    title: 'Train Track',
    category: 'extensions-vehicles',
    summary: 'Steel rail path from the Car Extension guiding exactly where Train Obstacles travel.',
    description:
      'Train Track was introduced in Version 6.0 of the Car Extension so map makers can design custom railway lines, bridges, and multi-elevation rail corridors. Any nearby Train Obstacle locks cleanly onto placed Train Tracks.',
    elementType: 'car_train_track',
    specialKind: 'element',
    facts: [
      'Included in Official Extension: Car Extension (ext_cars)',
      'Default size: 128 x 16 px',
      'Tells Train Obstacles the exact route and elevation to ride',
      'Wood ties + brushed steel rail silhouette',
    ],
    aliases: ['Train Tracks', 'car_train_track'],
  },

  // =========================================================
  // 8. SYSTEMS, MODES & EVENTS
  // =========================================================
  {
    title: 'Cubio AI',
    category: 'systems-modes',
    summary: 'In-house reasoning and level-synthesis engine (cubio-v3) powering maps, NPCs, and Project Stitch.',
    description:
      'Cubio AI (currently model cubio-v3) is an in-house AI engine trained natively on Cubio maps, community patterns, user storage, Cubio PaperWhite, and Cubio Retro level grammar—requiring zero external API keys. Inside the Level Editor, Cubio AI generates new courses or edits existing levels cleanly; inside gameplay, it powers autonomous Cubio NPC conversations and Project Stitch level sequencing.',
    specialKind: 'standard',
    facts: [
      'Current engine version: cubio-v3 (in-house, zero external API key required)',
      'Synthesizes full themed levels from natural-language prompts in Level Editor',
      'Follows explicit element, count, theme, Game Mode, and negative constraints',
      'Drives smart press-E voice & text chat inside Cubio NPCs and smart Project Stitch ordering',
    ],
    aliases: ['CubioAI', 'cubio-v3', 'cubio-v2'],
  },
  {
    title: 'Modes',
    category: 'systems-modes',
    summary: 'Hub overview of every way to play Cubio—campaigns, Project Stitch, Survive, Mini Mashups, and Parties.',
    description:
      'Beyond individual stage rules in Game Modes, Cubio offers major play Modes across the platform: solo Explore Maps & Worlds, endless Project Stitch runs, 2D block-mining Survive multiplayer, real-time 1v1 Mini Mashups races, Wi-Fi & Online Parties, local Split-Screen, and the four story campaigns (Cubio PaperWhite, Cubio New World, Cubio Retro, and Zubio).',
    specialKind: 'gamemodes-list',
    facts: [
      'Endless & Solo: Project Stitch, Explore Community Maps, Play Random, and 4 Official Campaigns',
      'Multiplayer: Online & Wi-Fi Parties, Mini Mashups 1v1 matchmaking, and Split-Screen',
      'Sandbox Survival: 2D Cloud Survive mode with mining, crafting, biomes, and survival mods',
      'Per-level Rules: see Game Modes for Classic, Coin Vault Hunt, Speed Trial, Hardcore, and Low Gravity',
    ],
    aliases: ['Play Modes'],
  },
  {
    title: 'Game Modes',
    category: 'systems-modes',
    summary: 'Per-map rule presets configuring win conditions, timers, respawn rules, and gravity physics.',
    description:
      'Every level in the Level Editor selects one of five official Game Modes—changing HUD indicators, Checkpoints, goals, and physics automatically without writing any Plugins code.',
    specialKind: 'gamemodes-list',
    facts: [
      'Classic: reach the Checkered Flag at your own pace with Checkpoints enabled',
      'Coin Vault Hunt: Checkered Flag locks into a Coin Vault until every Coin is gathered',
      'Speed Trial: strict countdown clock requires reaching the goal before time runs out',
      'One-Life Hardcore: disables all Checkpoints—any defeat resets to Spawn Point',
      'Low Gravity: reduces downward gravity to floatier moon-jump physics',
    ],
    aliases: ['Game Mode', 'Classic Mode', 'Coin Vault Hunt', 'Speed Trial', 'One-Life Hardcore', 'Low Gravity'],
  },
  {
    title: 'Project Stitch',
    category: 'systems-modes',
    summary: 'Endless randomized marathon combining verified stages seamlessly into one continuous run.',
    description:
      'Project Stitch chains verified community and built-in maps together into an endless non-stop platforming marathon powered by Cubio AI. Each new run shuffles random maps in random order directly flush end-to-end without wood seams, tracking total stages cleared and survival streak.',
    specialKind: 'standard',
    facts: [
      'Shuffles verified maps in a randomized order every run',
      'Merges maps flush without artificial bridge gaps and filters unplayable seams',
      'Tracks stages stitched, distance traveled, and best marathon runs',
      'Available solo directly from the Cubio Home Screen',
    ],
    aliases: ['Endless Mode'],
  },
  {
    title: 'Cubiofest 2026',
    category: 'systems-modes',
    summary: 'Special Cubiofest village celebration event unlocking exclusive hat and pet rewards.',
    description:
      'Cubiofest 2026 is a seasonal celebration accessible from /cubiofest (with /cubiomas as an alias) and the Home Screen. Completing the village event awards the exclusive Cubiofest 2026 hat and unlocks the festive Frostbell Reindeer companion.',
    specialKind: 'standard',
    facts: [
      'Dedicated seasonal interactive event hosted at /cubiofest',
      'Unlocks the exclusive Cubiofest 2026 Avatar Hat and companion Pet',
      'Features festive village missions with presents, lanterns, and cocoa',
      'Syncs completion reward directly to your profile and Pet Wallet',
    ],
    aliases: ['Cubiofest', 'Cubiomas', 'Cubiomas 2026'],
    appAction: { label: 'Open /cubiofest', path: '/cubiofest' },
  },
  {
    title: '12 days of Cubiofest',
    category: 'systems-modes',
    summary: 'October mystery gift calendar (Oct 13–25) during the Cubio Event with cloud-saved opens.',
    description:
      '12 days of Cubiofest runs during the Cubio Event from October 13 through October 25. This is a time when the Devs will add lots of things. Each day unlocks one mystery gift box with no previews, and every box you open is saved directly to your cloud account.',
    specialKind: 'cubiofest-list',
    facts: [
      '12 daily mystery gifts spanning October 13 to October 25',
      'Contents stay hidden with no previews until you open each day',
      'All opened days sync and save automatically to the cloud',
      'Runs alongside the Cubio Event birthday theme (yellow grass, purple sky, balloons, and stars)',
    ],
    aliases: ['12 Days of Cubiofest', 'Cubio Event'],
  },
  {
    title: 'Mini Mashups',
    category: 'systems-modes',
    summary: 'One-click online 1v1 matchmaking sprint across fast community and starter race tracks.',
    description:
      'Mini Mashups pairs two online players instantly in a live matchmaking queue, drops both racers onto a brisk under-one-minute course, and runs a real-time head-to-head race with instant Rematch and New Opponent buttons at the finish.',
    specialKind: 'standard',
    facts: [
      'Dedicated /mashups view for one-click 1v1 opponent matchmaking',
      'Races curated short-duration obstacle stages under 60 seconds',
      'Shows live opponent tracking, exact millisecond finish spread, and rematch voting',
      'Automatically honors Cubio Parental Service party restrictions',
    ],
    aliases: ['Mashups'],
    appAction: { label: 'Open /mashups', path: '/mashups' },
  },
  {
    title: 'Addons',
    category: 'systems-modes',
    summary: 'Built-in seasonal packs and user-crafted custom blocks, hats, colors, and Themes from Add-on Studio.',
    description:
      'Addons expand Cubio with seasonal built-in packs—Thanksgiving Harvest Pack, Halloween Spook Pack, and Christmas & Winter Wonderland—plus thousands of community-created Addons built in the Add-on Studio (/Addon/studio). Maps automatically verify required Addons before launch and offer one-click in-app install.',
    specialKind: 'addons-list',
    facts: [
      '3 Official Seasonal Packs: Thanksgiving, Halloween, and Christmas',
      'Add-on Studio lets creators draw custom blocks, hats, colors, and custom Themes',
      'Zero external files: Addons toggle Enable/Disable cleanly right inside /Addon',
      'Blocked safely when Cubio Parental Service restricts Add-ons & Plugins',
    ],
    aliases: ['Add-ons', 'Add-on Studio', 'Halloween Pack', 'Christmas Pack', 'Thanksgiving Pack'],
    appAction: { label: 'Open /Addon', path: '/Addon' },
  },
  {
    title: 'Plugins',
    category: 'systems-modes',
    summary: 'Visual block-coding & JavaScript automation studio (/Plugins) creating custom interactive elements.',
    description:
      'Plugins power custom logic inside Cubio through the Plugins Hub (/Plugins) and Visual Plugin Design Studio (/Plugins/studio). Builders snap Scratch-style event, condition (If / Then / Else, If Key Pressed), and 15 motion blocks together—or write JavaScript directly—to invent entirely new interactive blocks and behaviors.',
    specialKind: 'standard',
    facts: [
      'Visual block coding + live JavaScript compiler inside Plugin Design Studio',
      'Supports 15 motion blocks (steps, glide, rotate, go-to, edge bounce, X/Y) + conditional logic',
      'Plugins automatically count toward Addons Made leaderboard rankings',
      'Requires Advanced Plugins toggle & honors Cubio Parental Service rules',
    ],
    aliases: ['Plugin Design Studio', 'Plugin Studio'],
    appAction: { label: 'Open /Plugins', path: '/Plugins' },
  },
  {
    title: 'Extensions',
    category: 'systems-modes',
    summary: 'Official first-party expansion packs (/extensions) adding AI NPCs, Vehicles, Powers, and Fun Blocks.',
    description:
      'Extensions are first-party cubio-v3 feature packs hosted natively inside /extensions. With instant Enable, Disable, and Remove toggles (requiring no computer downloads), the three official packs—NPC Extension, Car Extension, and Cubio Expansion Pack—unlock autonomous Cubio NPCs, drivable-roof Cars & Trains, and 9 playful powerups and fun blocks.',
    specialKind: 'extensions-list',
    facts: [
      '3 Official Packs: NPC Extension, Car Extension, and Cubio Expansion Pack',
      'Works cleanly inside the browser just like official Addons—no downloads needed',
      'Map play checks auto-detect required Extensions and prompt quick activation',
      'New official Extensions and items added to extensionService auto-appear here',
    ],
    aliases: ['Extension', 'Official Extensions'],
    appAction: { label: 'Open /extensions', path: '/extensions' },
  },
  {
    title: 'Cubio Parental Service',
    category: 'systems-modes',
    summary: 'PIN-protected family safety suite managing screen time, bedtime curfews, kid-safe maps, and social filters.',
    description:
      'Cubio Parental Service empowers parents and guardians with a dedicated PIN-protected safety dashboard inside Settings or linked parent profiles. Guardians can enforce daily playtime limits, schedule bedtime lock hours, filter maps to kid-safe only, and toggle permissions for Parties, Cubio Chat, The forums, Addons, and Plugins.',
    specialKind: 'standard',
    facts: [
      'PIN-protected locks with cloud parent-child account linking',
      'Daily screen-time budget tracking with optional extra-minute grants',
      'Scheduled Bedtime lock curfew and real-time activity log audit',
      'Independent toggles for Parties, Chat & Forums, Add-ons & Plugins, and Kid-Safe Maps Only',
    ],
    aliases: ['Parental Control', 'Parental Service'],
  },
  {
    title: 'Pets',
    category: 'systems-modes',
    summary: 'Collectible companion creatures hatched from themed Eggs with combat, speed, and Pet World Record synergy.',
    description:
      'Pets follow closely behind your cube across levels, cheering you on and competing for dedicated Pet world records! Save up Coins to hatch themed Eggs—Grasslands, Ocean, Jungle, Volcano, and beyond—manage your Pet squad in /pets, trade or buy in Pet Market, and claim seasonal holiday companions.',
    specialKind: 'pets-list',
    facts: [
      'Dedicated Hatchery Eggs catalog funded with earned Coins',
      'Manage equipped pets, view stats, and gift companions at /pets',
      'Beating verified levels with equipped Pets sets separate Pet world records',
      'Includes exclusive Pets from Cubiofest 2026 and 12 days of Cubiofest',
    ],
    aliases: ['Pet', 'Hatchery Eggs'],
    appAction: { label: 'Open /pets', path: '/pets' },
  },
  {
    title: 'Survive',
    category: 'systems-modes',
    summary: 'Open-world 2D block-mining & crafting survival mode (/survive) with day/night cycles, biomes, and mods.',
    description:
      'Survive shifts Cubio into a side-scrolling 2D sandbox survival world hosted at /survive. Chop wood, mine stone, coal, iron, gold, and crystals, craft pickaxes and swords, build shelters with doors, defend against night creatures across distinct biomes, and customize server rules or Survival Mods.',
    specialKind: 'survive-list',
    facts: [
      'Procedural chunk-based 2D world with multiple blended biomes and caves',
      'Complete crafting tiers from Wood up to Crystal pickaxes & swords',
      'Day/night cycle with toggleable Night Bad Guys, PvP, Fast Mine, and Keep Inventory rules',
      'Supports multiplayer cloud worlds and custom Survival Mods',
    ],
    aliases: ['Survival', 'Survival Mode'],
    appAction: { label: 'Open /survive', path: '/survive' },
  },
  {
    title: 'Themes',
    category: 'systems-modes',
    summary: 'Visual atmosphere presets transforming skies, lighting, grass, platforms, Underground crystals, and the Moon Light Hills Developer Theme.',
    description:
      'Themes instantly restyle a level’s sky gradient, clouds, celestial bodies (suns, moons, ringed planets, auroras), silhouettes, platform wood/stone colors, and ambient particles. Every theme below includes its live color palette and signature atmosphere—including Underground’s glowing crystals and crystal-spike trees, plus the Moon Light Hills Developer Theme (exclusive to the devs of the game, Adrian_ and Cubio) with moving parallax night hills, black outlines, and physics-reactive grass!',
    specialKind: 'themes-list',
    facts: [
      '12 Built-in Themes: Grassland, Volcano, Cyber, Underground, Halloween, Christmas, Thanksgiving, Cosmic, New World, Paper, Retro, and Moon Light Hills',
      'Moon Light Hills is a Developer Theme usable in the Level Editor only by the game devs (Adrian_ and Cubio), while anyone can play published maps featuring it',
      'Underground theme injects random-colored glowing crystals into grass, dirt, falling Crumble Tiles, and turns trees into crystal spikes',
      'Theme Zones let creators smoothly blend multiple Themes inside a single map',
      'Custom Themes can also be designed directly or bundled inside Addons',
    ],
    aliases: ['Theme', 'Theme Zones', 'Underground theme', 'Moon Light Hills', 'Moon Light HIlls', 'Developer Theme'],
  },
  {
    title: 'Level Editor',
    category: 'systems-modes',
    summary: 'Full-featured visual map maker (/edit) with drag-scale blocks, Cubio AI generation, music, and verification playtesting.',
    description:
      'Level Editor is Cubio’s creative heart at /edit. Place terrain, enemies, interactive switches, triggers, seasonal Addons, Plugins, and Extensions onto a snappy zoomable canvas; customize per-element physics; attach Sound Editor music tracks; test-verify clears cleanly; or ask Cubio AI to build and modify rooms directly.',
    specialKind: 'editor-list',
    facts: [
      'Intuitive click, drag, resize-edge, rotate, multi-select, and grid-snap canvas controls',
      'Built-in Cubio AI assistant generates or edits maps on command',
      'Supports 5 Game Modes, Theme Zones, Map Collaborators, and Remix Trees',
      'Play-verification run automatically stamps a verified World Record time before publishing',
    ],
    aliases: ['Map Editor', 'Map Maker', 'Editor'],
    appAction: { label: 'Open Level Editor', path: '/edit' },
  },
  {
    title: 'Tutorial',
    category: 'systems-modes',
    summary: 'Interactive onboarding guide covering movement controls, map building, verification, and the Cubio Trailer.',
    description:
      'Tutorial teaches new builders and runners the essentials: moving with WASD or Arrow Keys, jumping with Space/Up/W, resetting instantly with R, navigating the Level Editor palette, watching the official Trailer, and verifying maps at the Checkered Flag before publishing.',
    specialKind: 'standard',
    facts: [
      'Explains standard keyboard, mobile analog touch, and console gamepad controls',
      'Includes the official Cubio Trailer on the opening step',
      'Accessible anytime from Settings or Home Screen shortcuts',
      'Paired with the starter Tutorial course (CAG-TUTORIAL)',
    ],
  },

  // =========================================================
  // 9. APPS, COMMUNITY, RECORDS & LINKS
  // =========================================================
  {
    title: 'Cubio Servers',
    category: 'apps-community',
    summary: 'Local network & online server browser (/servers) for hosting and joining live Cubio hubs.',
    description:
      'Cubio Servers lets players discover active community servers, see live player counts and current activities (who is building in Level Editor or racing in Survive), and host shared rooms across local Wi-Fi or web sessions.',
    specialKind: 'standard',
    facts: [
      'Accessible at /servers and from the Home Screen app grid',
      'Broadcasts live player activity statuses and map titles',
      'Allows one-click hosting or joining of community multiplayer spaces',
      'Respects Cubio Parental Service multiplayer restrictions',
    ],
    aliases: ['Servers'],
    appAction: { label: 'Open /servers', path: '/servers' },
  },
  {
    title: 'Download Cubio',
    category: 'apps-community',
    summary: 'Official installers and Android APK download for Windows, macOS, Linux, and mobile.',
    description:
      'Download Cubio lets you install and launch Cubio like a standalone native app across Windows, macOS, Linux, and Android (via Cubio-debug.apk)—or check archived release versions directly from this Wikipedia page. Choose your operating system installer below or browse every release listed in Version History.',
    specialKind: 'downloads-list',
    facts: [
      'Windows 10/11 one-click Install-Cubio.bat installer (no admin password needed)',
      'macOS terminal command & install-cubio-mac.command script for ~/Applications',
      'Linux desktop curl installer & install-cubio-linux.sh',
      'Android debug APK download (Cubio-debug.apk, ~21 MB)',
      'Full PWA mobile install support plus downloadable version manifest snapshots below',
    ],
    aliases: ['Download', 'Install Cubio', 'Android APK', 'APK'],
  },
  {
    title: 'Sound Editor',
    category: 'apps-community',
    summary: 'In-browser multi-track synthesizer & chiptune sequencer (/sound-editor) for custom level music.',
    description:
      'Sound Editor empowers creators to compose original looping soundtracks and retro sound effects directly inside Cubio without third-party audio tools. Published tracks can be applied straight onto any Level Editor course or triggered mid-stage via Trigger scripts.',
    specialKind: 'standard',
    facts: [
      'Accessible at /sound-editor or directly from Music settings in Level Editor',
      'Multi-instrument WebAudio pattern grid with adjustable BPM and volume',
      'Supports saving, publishing, and attaching tracks to community levels',
      'Tracks update creator credits automatically upon username changes',
    ],
    appAction: { label: 'Open /sound-editor', path: '/sound-editor' },
  },
  {
    title: 'Cubio Mini Games',
    category: 'apps-community',
    summary: 'Quick arcade game hub (/minigames) featuring front-view Square Soccer Keeper with infinite lives, a 2-minute timer, and a global leaderboard.',
    description:
      'Cubio Mini Games replaces Passport on the Home screen and app grid as a fast arcade hub powered by the Cubio avatar renderer. Its launch game, Square Soccer Keeper, puts you inside a wide front-facing goal with infinite lives for a full 2:00 match as random Cubio characters—including Batman—kick a spinning square soccer ball straight toward you from across the entire goal frame, with top scores ranked on the Global Leaderboard.',
    specialKind: 'standard',
    facts: [
      'Open at /minigames or from the Home screen and app grid Cubio Mini Games button',
      'Full front-facing goal view with depth-scaled square soccer balls coming directly toward you',
      'Includes a 3-2-1-GO countdown, 2:00 match timer, infinite lives, flat grass pitch, goal frame, and rounded-square soccer ball icon',
      'Global Leaderboard ranks top high scores, saves, and best streaks across all players',
      'Controls: W / Up Arrow / Space for a smooth full-goal jump, A / D or Left / Right Arrows to move, and S / Down Arrow to drop fast',
      'Awards quality-based points (Clean Save, Jump Save, Corner Save, Perfect Save) plus streak bonuses',
    ],
    aliases: ['Mini Games', 'Square Soccer Keeper', 'Soccer Mini Game'],
    appAction: { label: 'Open /minigames', path: '/minigames' },
  },
  {
    title: 'Daily Maps & Cubio.AI Playtesting',
    category: 'apps-community',
    summary: 'Featured Daily Cloud Maps automatically playtested by 20 Cubio.AI bots to check beatability.',
    description:
      'Every day a fresh Daily Cloud Map is generated for Explore with a unique theme, featured mechanic, and twist. Before publishing, Cubio.AI runs a real physics playtest swarm of 20 AI Cubios across up to 12 evolutionary generations to verify the course can be beaten. If a draft cannot be beaten, the generator retries with reachability feedback, and players can view the verification stats or run a fresh Re-test (20 Cubios) right from the Daily Cloud Map card.',
    specialKind: 'standard',
    facts: [
      'Each Daily Cloud Map is tested by 20 Cubio.AI bots using the real Cubio physics engine',
      'Tracks beatable status, how many of the 20 bots cleared it, generation reached, and fastest clear time',
      'Automatically retries generation up to 3 times if a draft fails the 20-Cubio beatability test',
      'Includes a Re-test (20 Cubios) button on the Daily Cloud Map card inside Explore',
    ],
    aliases: ['Daily Maps', 'Daily Cloud Map', '20 Cubios', 'Daily AI Verification'],
    appAction: { label: 'Open /explore', path: '/explore' },
  },
  {
    title: 'Achievements',
    category: 'apps-community',
    summary: 'Earn 40 collectible SVG badges (/achievements) based on your real Cubio stats and milestones.',
    description:
      'Achievements automatically scans your stats across map building, likes, world records, clears, Worlds, add-ons, Coins, multiplayer parties, Daily Cloud Maps, Cubio Soccer, Mini Mashups, Cubiofest, Chat, and the guided Tutorial. Newly unlocked badges appear in a blurred full-screen celebration lasting 3 seconds per badge (or click through immediately), and earned badges display right below your avatar on /user/<username> profiles.',
    specialKind: 'standard',
    facts: [
      'Open at /achievements or from the Achievements tile on the app grid and profile pages',
      'Features 40 unique SVG badges including First Map, Studio Legend (25 maps), World Record!, Untouchable (10 records), Soccer Legend (5,000+), Unstoppable Keeper (10,000+), Daily Challenger, Played Mini Mashups!, Completed the Tutorial!, Got 100 Likes!, Played Cubiofest!, and Coin Tycoon',
      'Blurred celebration overlay displays each new badge for 3 seconds with click-to-advance controls',
      'Use Check My Stats anytime to re-scan your cloud and local stats for newly earned badges',
      'Synced to player profiles so unlocked badges appear right beneath avatars',
    ],
    aliases: ['Badges', 'Trophies', '/achievements', '/achevemtns'],
    appAction: { label: 'Open /achievements', path: '/achievements' },
  },
  {
    title: 'Interactive Guided Tutorial',
    category: 'apps-community',
    summary: 'Visual walkthrough covering how to play, shortcuts, creating maps, parental controls, and Cubio Chat.',
    description:
      'The upgraded Tutorial replaces plain text with visual step cards for movement controls, keyboard shortcuts, parental controls, and Cubio Chat, plus a live spotlight Editor Tour that points directly around the real Level Editor Palette, Canvas, Practice, Verify, and Publish buttons. Finishing the tour unlocks the Completed the Tutorial! badge.',
    specialKind: 'standard',
    facts: [
      'Includes visual keycaps for gameplay and Level Editor keyboard shortcuts',
      'Launch the live spotlight tour directly inside the Level Editor from the Creating Maps step',
      'Covers PIN-protected Parental Controls, screen-time limits, bedtime curfew, and Kid-Safe filters',
      'Previews Direct Messages, group rooms, map sharing, and Quick Party invites in Cubio Chat',
    ],
    aliases: ['Tutorial', 'Editor Tour', 'Guided Tour'],
  },
  {
    title: 'Version History',
    category: 'apps-community',
    summary: 'Complete chronological release log documenting every update from Version 1.0 to Version 8.0.',
    description:
      'Version History tracks every major milestone in Cubio’s evolution—from the initial 1.0 release through Addons, Worlds, Studio tools, Cubio.AI 4.0, Extensions & Vehicles 5.0, Cubio AI v3 & Expansion Pack 6.0, Version 7.0 through Version 7.9, and Version 8.0 expanding Achievements to 40 badges and adding the official read-only Cubio Announcements broadcast channel.',
    specialKind: 'versions-list',
    facts: [
      'Synced live with the in-app Version History modal (currently Version 8.0)',
      'Highlights exact release dates and feature breakdowns per version',
      'Automatically updates whenever new builds are shipped to versionService',
      'Shows live outdated-version refresh banner when new updates arrive',
    ],
  },
  {
    title: 'Pet Market',
    category: 'apps-community',
    summary: 'Player-driven marketplace (/market) to buy, sell, and list hatched Pets for Coins.',
    description:
      'Pet Market connects collectors across Cubio so you can list duplicate or rare Pets for sale at custom Coin prices—or browse live listings from other players to complete your dream companion roster.',
    specialKind: 'standard',
    facts: [
      'Dedicated live marketplace hosted at /market',
      'Uses your unified Coins balance synced to Pet Wallet',
      'Supports instant listings, buying, and seller payouts',
      'Includes companion rarity badges and animated pet previews',
    ],
    aliases: ['Market'],
    appAction: { label: 'Open /market', path: '/market' },
  },
  {
    title: 'Cubio Chat',
    category: 'apps-community',
    summary: 'Real-time direct messaging, group rooms, pause-menu chat, and official Cubio Announcements (/chat).',
    description:
      'Cubio Chat keeps friends connected across direct messages, multi-user chat groups, and an in-game pause-menu chat drawer. It also features the pinned Cubio Announcements broadcast channel, where the official Cubio account sends permanent one-way updates to all players with replies and reactions turned off. Unread notifications pop gently, username renames announce clearly ("old name" is now "new name"), and Cubio Parental Service safely guards chat when restricted.',
    specialKind: 'standard',
    facts: [
      'Available at /chat and inside the gameplay Pause Menu chat panel',
      'Includes the pinned Cubio Announcements read-only broadcast channel sent by the official Cubio account',
      'Announcements stay visible permanently and are not cleared during the nightly midnight reset',
      'Supports both 1-on-1 direct threads and group chat rooms',
      'Automatically announces username updates clearly in active chat history',
      'Protected by profanity filtering and Cubio Parental Service permissions',
    ],
    aliases: ['Chat', 'Messenger', 'Cubio Announcements', 'Broadcast'],
    appAction: { label: 'Open /chat', path: '/chat' },
  },
  {
    title: 'Cubio Links',
    category: 'apps-community',
    summary: 'Directory of deep-link URLs, shareable /play, /edit, /world, /embed, and wiki paths across Cubio.',
    description:
      'Cubio Links connect every part of the platform directly via clean URLs—so players can bookmark /wiki, jump into /retro or /zubio, share individual /play/<id> or /world/<id> stages, collaborate via /edit/<id>, host /room/<code> lobbies, or drop /embed/<code > players onto external sites.',
    specialKind: 'other-links',
    facts: [
      'App routes: /, /home, /explore, /explore/worlds, /edit, /survive, /pets, /market, /wiki',
      'Campaign & community routes: /retro, /Zubio, /cubio, /cubiofest, /chat, /forums, /leaderboards',
      'Direct shareable links: /play/<id>, /world/<id>, /room/<code>, /embed/<code>',
      'Hosted mirrors & Beta: see Other Links and Cubio Beta',
    ],
  },
  {
    title: 'My Cubio Feed',
    category: 'apps-community',
    summary: 'Personalized recommendation engine curating courses across 7 categories as you play, like, and skip.',
    description:
      'My Cubio Feed learns your taste passively from the maps you complete, replay, favorite, or skip (including K-skip shortcuts), surfacing fresh unplayed levels right on your Home Screen and Explore tabs so there is always something new to beat.',
    specialKind: 'feed-list',
    facts: [
      '7 adaptive recommendation feeds including My Feed, Trending, Hidden Gems, and Top Creators',
      'Filters out already-completed levels automatically so fresh picks stay on top',
      'Supports favorite heart toggles and quick K-skip preference learning',
      'Synced seamlessly across sessions to your profile preferences',
    ],
    aliases: ['My Feed'],
  },
  {
    title: 'Cubio Beta',
    category: 'apps-community',
    summary: 'Archived original early beta builds from when Cubio was first made—old code hosted on GitHub at https://git123hub496.github.io/CubioBeta/.',
    description:
      'Cubio Beta is the preserved archive of the original beta builds from when Cubio was first made. It is NOT a beta test of the current Version 7.0 game—rather, it is the original old codebase hosted on GitHub so players can revisit Cubio’s earliest prototypes and history anytime.',
    specialKind: 'cubio-beta',
    externalUrl: 'https://git123hub496.github.io/CubioBeta/',
    facts: [
      'Archived original URL: https://git123hub496.github.io/CubioBeta/',
      'Contains the earliest beta builds of the game when Cubio was first created',
      'Old legacy code hosted on GitHub—not a beta version of the new Version 7.0 game',
      'Home to original early-build collectibles like Rainbow block, Rainbow coin, and Blueboin',
    ],
  },
  {
    title: 'Trailer',
    category: 'apps-community',
    summary: 'Official Cubio gameplay showcase video visible on the landing screen and inside Settings.',
    description:
      'The official Cubio Trailer highlights fast platforming movement, custom map creation, boss fights, and vibrant Themes in action. Watch the full Trailer directly inside this wiki page below, inside Settings, or on the welcome screen.',
    specialKind: 'trailer',
    facts: [
      'Embedded natively inside the Landing Screen, Settings General tab, Tutorial, and this Wiki page',
      'Uses the local bundled high-definition MP4 asset with full playback controls',
      'Demonstrates platforming physics, level building, and adventure variety',
    ],
    aliases: ['Cubio Trailer'],
  },
  {
    title: 'Merge Accounts',
    category: 'apps-community',
    summary: 'Account utility combining maps, worlds, Pets, Coins, likes, and stats from a secondary account into your main profile.',
    description:
      'Merge Accounts (found in Settings) safely consolidates progress if you previously played on two accounts. After verifying both usernames and passwords, it transfers published maps, worlds, Addons, Plugins, Coins, Pets, and clear milestones into your primary account.',
    specialKind: 'standard',
    facts: [
      'Requires credentials for both Primary and Secondary accounts',
      'Consolidates Maps, Worlds, Addons, Plugins, Coins, Pets, and clears',
      'Shows live step-by-step merge progress inside Settings',
      'Helpful after switching devices or unifying local & cloud accounts',
    ],
  },
  {
    title: 'Transfer maps',
    category: 'apps-community',
    summary: 'Ownership transfer tool inside Settings to hand over selected maps to another creator username.',
    description:
      'Transfer maps allows creators to pass full authorship and edit rights of one or more maps to another verified Cubio username—updating cloud ownership cleanly so collaborators or new maintainers can continue editing and updating.',
    specialKind: 'standard',
    facts: [
      'Available inside Settings with search and multi-select checkboxes',
      'Live username existence check before transferring ownership',
      'Moves full map authorship & Level Editor permissions cleanly',
      'Ideal for handing off community projects or team builds',
    ],
    aliases: ['Transfer Maps'],
  },
  {
    title: 'Parties',
    category: 'apps-community',
    summary: 'Real-time multiplayer lobbies supporting Race, Co-op, and Free Play across Wi-Fi or Online codes.',
    description:
      'Parties let groups of friends join shared lobby codes to play community maps or multi-stage Worlds together. Hosts pick Race mode (timed competition to the Checkered Flag), Co-op mode, or Free Play—seeing live avatars jumping together on screen.',
    specialKind: 'standard',
    facts: [
      'Two connection scopes: local Wi-Fi / LAN Parties and Global Online Parties',
      '3 match modes: Race, Co-op, and Free Play',
      'Live countdown starts, stage switching, and lobby return controlled by Host',
      'Also powers real-time 1v1 races inside Mini Mashups and Console Sidebar party cards',
    ],
    aliases: ['Party', 'Wi-Fi Party', 'Online Party'],
  },
  {
    title: 'Rooms',
    category: 'apps-community',
    summary: 'Room codes (/room/<code>) enabling instant lobby joins and Phone Controller pairing.',
    description:
      'Rooms provide short joinable room URLs (/room/CODE) and phone-as-controller sessions so nearby players can scan or enter a code to hop directly into active Parties or pair mobile touch controls to a big display.',
    specialKind: 'standard',
    facts: [
      'Shareable deep-link routing via /room/<ROOM_CODE>',
      'Supports Phone Controller mode turning smartphones into wireless gamepads',
      'Normalizes room codes automatically for typo-free joins',
      'Works seamlessly alongside Parties and Cubio Servers',
    ],
    aliases: ['Room', 'Phone Controller'],
  },
  {
    title: 'Cubio Search',
    category: 'apps-community',
    summary: 'Universal search bar on the Home Screen, Explore, Leaderboards, and Wiki finding maps, apps, and players.',
    description:
      'Cubio Search lets you track down anything quickly across Cubio: filter Apps, Campaigns, and Maps instantaneously from the Home Screen search box, filter community maps & creators inside Explore, search creators on World Records, or filter all articles inside the Wiki sidebar.',
    specialKind: 'standard',
    facts: [
      'Home Screen search matches Apps, Campaigns, Your Maps, and Community Maps',
      'Respects Cubio Parental Service Kid-Safe Maps filtering',
      'Works across Explore, Leaderboards, Transfer maps, and Cubio Wiki',
      'Instant client-side filtering with keyboard support',
    ],
  },
  {
    title: 'Coins',
    category: 'apps-community',
    summary: 'Dual-purpose currency: in-stage collectible Coins and your persistent Pet Wallet Coins balance.',
    description:
      'Coins fuel progression both inside individual maps and across your global account. In gameplay, grabbing gold Coins, Pumpkin Pies, and Christmas Presents boosts stage tallies and unlocks Coin Vaults; in your persistent wallet, clearing levels, opening Mystery Surprise Boxes, claiming Daily Rewards, and visiting 12 days of Cubiofest earn Coins to hatch Eggs and trade in Pet Market.',
    specialKind: 'coins-list',
    facts: [
      'Stage Coins: gold Coins, Star Coins, Pumpkin Pies, and Christmas Presents',
      'Global Wallet Coins: earned via clears, daily login calendar rewards, and Cubiofest gifts',
      'Spent on Pet Hatchery Eggs and live player listings in Pet Market',
      'Consolidated safely when using Merge Accounts',
    ],
  },
  {
    title: 'World Records',
    category: 'apps-community',
    summary: 'Live global speedrun leaderboards tracking the fastest verified clear times across every Cubio level.',
    description:
      'World Records crown the fastest verified runner on every published map. Using a strict 60Hz deterministic simulation clock—so fast and slow computers count time identically and fairly—claiming a faster clear updates the map World Record immediately and climbs the live Leaderboards shown below.',
    specialKind: 'world-records-live',
    facts: [
      'Timed by a deterministic 60Hz simulation tick clock fair across all frame rates',
      'Tracked per verified map and aggregated onto global Leaderboards',
      'Propagates username updates automatically across all record holders',
      'Live Firestore World Record statistics update directly inside the panel below',
    ],
    aliases: ['World Record', 'Leaderboards'],
    appAction: { label: 'Open /leaderboards', path: '/leaderboards' },
  },
  {
    title: 'Pet world records',
    category: 'apps-community',
    summary: 'Live companion speedrun records earned specifically while running alongside equipped Pets.',
    description:
      'Pet world records track a dedicated speedrun crown on every verified map specifically for runs completed with one or more Pets equipped! Each record stores both the fastest clear time and the exact Pet team label alongside the runner, with live leaderboard stats pulled directly below.',
    specialKind: 'pet-records-live',
    facts: [
      'Separate speedrun category alongside standard World Records',
      'Records the exact equipped Pets label alongside clear time in milliseconds',
      'Requires at least one equipped companion from Pets during the verified run',
      'Displays live verified Pet WR counts and holders in the panel below',
    ],
    aliases: ['Pet World Records', 'Pet WR'],
    appAction: { label: 'Open /leaderboards', path: '/leaderboards' },
  },
  {
    title: 'The forums',
    category: 'apps-community',
    summary: 'Community Q&A and discussion boards (/forums) for sharing strategies, showcases, and help threads.',
    description:
      'The forums give builders and players a structured discussion board at /forums to post questions, showcase new creations, debate obstacle techniques, and exchange creator tips.',
    specialKind: 'standard',
    facts: [
      'Hosted inside /forums with threaded community posts and replies',
      'Updates author usernames automatically when profiles rename',
      'Protected by profanity filtering and Cubio Parental Service chat toggles',
      'Accessible from Home Screen shortcuts',
    ],
    aliases: ['Forums'],
    appAction: { label: 'Open /forums', path: '/forums' },
  },
  {
    title: 'Other Links',
    category: 'apps-community',
    summary: 'Official Cubio web mirrors, companion hosts, and the archived original Cubio Beta build.',
    description:
      'Other Links (found at the bottom of Settings) collects every official hosted mirror of Cubio—including cubioplay.com, Vercel, LevelCraft AI Studio, Render, and Netlify—alongside the legacy GitHub archive of Cubio Beta.',
    specialKind: 'other-links',
    facts: [
      'Primary site: https://cubioplay.com',
      'Vercel mirror: https://cubioplay.vercel.app',
      'LevelCraft AI Studio: https://levelcraft.ai.studio',
      'Render & Netlify mirrors plus original legacy Cubio Beta archive (git123hub496.github.io/CubioBeta/)',
    ],
  },
];

function inferCategoryForElementType(type: ElementType): WikiCategoryId {
  const extId = getExtensionIdForElementType(type);
  if (extId) return 'extensions-vehicles';

  for (const cat of CORE_PALETTE_CATEGORIES) {
    if (cat.types.includes(type)) {
      if (cat.id === 'cat_terrain') return 'terrain-platforms';
      if (cat.id === 'cat_hazards' || cat.id === 'cat_enemies') return 'hazards-enemies';
      if (cat.id === 'cat_interactive') return 'gameplay-goals';
      if (cat.id === 'cat_props') return 'scenery-decor';
    }
  }
  return 'gameplay-goals';
}

let cachedAllPages: WikiPageEntry[] | null = null;

/**
 * Builds the full Wiki registry combining curated entries + automatic discovery
 * from ELEMENT_PALETTE, OFFICIAL_EXTENSIONS, and built-in seasonal Addons so
 * newly added blocks, extensions, or items automatically appear on /wiki.
 */
export function getWikiPages(): WikiPageEntry[] {
  if (cachedAllPages) return cachedAllPages;

  const pages: WikiPageEntry[] = [];
  const usedSlugs = new Set<string>();
  const coveredElementTypes = new Set<string>();

  const registerPage = (entry: Omit<WikiPageEntry, 'slug'> & { slug?: string }) => {
    const slug = entry.slug || slugifyWikiTitle(entry.title);
    if (!slug || usedSlugs.has(slug)) return;
    usedSlugs.add(slug);
    if (entry.elementType) {
      coveredElementTypes.add(entry.elementType);
    }
    pages.push({
      ...entry,
      slug,
    });
  };

  for (const raw of RAW_WIKI_PAGES) {
    registerPage(raw);
  }

  // Auto-discover any newly added ELEMENT_PALETTE items
  for (const item of ELEMENT_PALETTE) {
    if (coveredElementTypes.has(item.type)) continue;
    const cat = inferCategoryForElementType(item.type);
    const extId = getExtensionIdForElementType(item.type);
    const extDef = extId ? OFFICIAL_EXTENSIONS.find((e) => e.id === extId) : undefined;
    registerPage({
      title: item.label,
      category: cat,
      summary: item.desc,
      description: `${item.label} is an automatically indexed Level Editor element (${item.type}). ${item.desc}.${extDef ? ` Requires the ${extDef.title} inside Extensions.` : ''}`,
      elementType: item.type,
      specialKind: 'element',
      facts: [
        `Default dimensions: ${item.defaultW} x ${item.defaultH} px`,
        `Behavior category: ${item.behavior || 'standard'}`,
        ...(extDef ? [`Unlocked by Official Extension: ${extDef.title}`] : ['Built into base Level Editor']),
      ],
      aliases: [item.type],
      autoDiscovered: true,
    });
  }

  // Auto-discover any newly added Official Extension packs or items
  for (const ext of OFFICIAL_EXTENSIONS) {
    const extSlug = slugifyWikiTitle(ext.title);
    if (!usedSlugs.has(extSlug)) {
      registerPage({
        title: ext.title,
        category: 'extensions-vehicles',
        summary: ext.summary,
        description: `${ext.description} Manage or enable this official pack anytime inside Extensions.`,
        specialKind: 'extensions-list',
        facts: [
          `Version ${ext.version} · Model ${ext.aiModel}`,
          `Adds ${ext.items.length} official element${ext.items.length === 1 ? '' : 's'}`,
          ...ext.items.map((it) => it.label),
        ],
        autoDiscovered: true,
      });
    }
    for (const item of ext.items) {
      if (coveredElementTypes.has(item.type)) continue;
      registerPage({
        title: item.label,
        category: 'extensions-vehicles',
        summary: item.description,
        description: `${item.label} is part of ${ext.title} inside Extensions. ${item.description}`,
        elementType: item.type,
        specialKind: 'element',
        facts: [
          `Extension Pack: ${ext.title} (v${ext.version})`,
          `Default size: ${item.defaultW} x ${item.defaultH} px`,
        ],
        aliases: [item.type],
        autoDiscovered: true,
      });
    }
  }

  // Auto-discover any new built-in seasonal Addon elements
  const builtinAddons = [
    BUILTIN_HALLOWEEN_ADDON,
    BUILTIN_CHRISTMAS_ADDON,
    BUILTIN_THANKSGIVING_ADDON,
  ];
  for (const addon of builtinAddons) {
    for (const el of addon.elements) {
      if (coveredElementTypes.has(el.id)) continue;
      registerPage({
        title: el.name,
        category: 'seasonal-addons',
        summary: el.desc || `${el.name} from ${addon.title}`,
        description: `${el.name} is an official seasonal item included in ${addon.title} inside Addons. ${el.desc || ''}`,
        elementType: el.id,
        specialKind: 'element',
        facts: [
          `Add-on Pack: ${addon.title}`,
          `Behavior: ${el.behavior} (${el.defaultW} x ${el.defaultH} px)`,
        ],
        aliases: [el.id],
        autoDiscovered: true,
      });
    }
  }

  cachedAllPages = pages;
  return pages;
}

export function getWikiCategoriesWithPages(): Array<{
  meta: WikiCategoryMeta;
  pages: WikiPageEntry[];
}> {
  const all = getWikiPages();
  return WIKI_CATEGORIES.map((meta) => ({
    meta,
    pages: all.filter((p) => p.category === meta.id),
  })).filter((g) => g.pages.length > 0);
}

export function findWikiPageBySlug(rawSlug?: string | null): WikiPageEntry | null {
  if (!rawSlug) return null;
  let decoded = rawSlug.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {}
  decoded = decoded.replace(/^\/+|\/+$/g, '');
  if (!decoded) return null;

  const lower = decoded.toLowerCase();
  const normalizedSlug = slugifyWikiTitle(decoded);
  const compact = lower.replace(/[^a-z0-9]/g, '');

  const pages = getWikiPages();

  // 1. Exact slug or normalized slug
  for (const p of pages) {
    if (p.slug === lower || p.slug === normalizedSlug) return p;
  }

  // 2. Compact/alias match (e.g. /wiki/Grass%20Block or /wiki/grass or /wiki/exp_rainbow_bounce)
  for (const p of pages) {
    if (p.title.toLowerCase() === lower) return p;
    if (p.slug.replace(/-/g, '') === compact) return p;
    if (p.elementType && p.elementType.toLowerCase() === lower) return p;
    if (p.aliases?.some((a) => slugifyWikiTitle(a) === normalizedSlug || a.toLowerCase() === lower)) {
      return p;
    }
  }

  return null;
}

export interface WikiTextToken {
  type: 'text' | 'link';
  value: string;
  targetSlug?: string;
}

interface LinkMatcherCache {
  entries: Array<{ phraseLower: string; slug: string }>;
  regex: RegExp;
}

let cachedMatcher: LinkMatcherCache | null = null;

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getLinkMatcher(): LinkMatcherCache {
  if (cachedMatcher) return cachedMatcher;

  const pages = getWikiPages();
  const phraseToSlug = new Map<string, string>();

  // Register explicit titles first (preferred targets)
  for (const page of pages) {
    const clean = page.title.trim();
    if (clean.length >= 2) {
      phraseToSlug.set(clean.toLowerCase(), page.slug);
    }
  }

  // Curated safe plural/nickname aliases (avoid short ambiguous single words like "text", "door" collision, etc.)
  for (const page of pages) {
    if (page.aliases) {
      for (const alias of page.aliases) {
        const clean = alias.trim();
        // Skip raw snake_case element ids unless multi-char clear
        if (clean.length < 4 || clean.includes('_')) continue;
        if (!phraseToSlug.has(clean.toLowerCase())) {
          phraseToSlug.set(clean.toLowerCase(), page.slug);
        }
      }
    }
  }

  // Sort longest phrase first so "Pet world records" beats "World Records",
  // "Rainbow Bounce Block" beats "Rainbow block", and "Checkered Flag" beats "Flag".
  const sortedPhrases = Array.from(phraseToSlug.keys()).sort((a, b) => b.length - a.length);
  const pattern = sortedPhrases.map((p) => escapeRegex(p)).join('|');
  const regex = new RegExp(`(?<![A-Za-z0-9])(${pattern})(?![A-Za-z0-9])`, 'gi');

  cachedMatcher = {
    entries: sortedPhrases.map((p) => ({
      phraseLower: p,
      slug: phraseToSlug.get(p)!,
    })),
    regex,
  };
  return cachedMatcher;
}

/**
 * Splits a plain-text paragraph into plain segments and bright-orange internal /wiki/<slug> links,
 * avoiding self-links to `currentSlug`.
 */
export function tokenizeWikiLinks(text: string, currentSlug?: string): WikiTextToken[] {
  if (!text) return [];
  const { regex } = getLinkMatcher();
  const pages = getWikiPages();
  const titleMap = new Map<string, string>();

  for (const p of pages) {
    titleMap.set(p.title.toLowerCase(), p.slug);
    if (p.aliases) {
      for (const a of p.aliases) {
        const clean = a.trim();
        if (clean.length >= 4 && !clean.includes('_') && !titleMap.has(clean.toLowerCase())) {
          titleMap.set(clean.toLowerCase(), p.slug);
        }
      }
    }
  }

  regex.lastIndex = 0;
  const tokens: WikiTextToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const matchedText = match[0];
    const start = match.index;
    const end = start + matchedText.length;
    const targetSlug = titleMap.get(matchedText.toLowerCase());

    if (!targetSlug || targetSlug === currentSlug) {
      continue;
    }

    if (start > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, start) });
    }
    tokens.push({ type: 'link', value: matchedText, targetSlug });
    lastIndex = end;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return tokens;
}
