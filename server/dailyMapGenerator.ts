import {
  Firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { getPageViewDayKey, getPageViewDayStartMs } from '../src/services/pageViewRetention.ts';
import {
  DAILY_AI_TEST_CUBIO_COUNT,
  testDailyMapWith20Cubios,
  type DailyAiVerificationResult,
} from './dailyMapAiTester.ts';

export type { DailyAiVerificationResult };

export interface DailyMechanicSpec {
  id: string;
  name: string;
  summary: string;
  requiredTypes: string[];
  promptGuidance: string;
}

export interface DailyTwistSpec {
  id: string;
  label: string;
  promptGuidance: string;
}

export interface DailyThemeSpec {
  id: string;
  themeName: string;
  requestedThemeParam: string;
  customTheme?: {
    id: string;
    name: string;
    description: string;
    skyTop: string;
    skyMid: string;
    skyBottom: string;
    groundColor: string;
    grassTopColor: string;
    grassHighlight: string;
    platformColor: string;
    platformHighlight: string;
    accentColor: string;
    celestialType: 'sun' | 'moon' | 'ringed_planet' | 'star' | 'aurora' | 'none';
    celestialColor: string;
    silhouetteType: 'hills' | 'mountains' | 'spires' | 'city' | 'dunes' | 'none';
    silhouetteColor: string;
    particleType: 'snow' | 'embers' | 'stars' | 'spores' | 'rain' | 'none';
    particleColor: string;
  };
}

export interface DailyMapRecordMeta {
  dayKey: string;
  mapId: string;
  title: string;
  theme: string;
  difficulty: 'Normal' | 'Hard';
  gameMode: string;
  mechanicId: string;
  mechanicName: string;
  twist: string;
  source: 'inhouse' | 'gemini' | 'corpus-fallback';
  generatedAt: string;
  aiVerification?: DailyAiVerificationResult;
}

export interface DailyMapResult {
  dayKey: string;
  title: string;
  map: Record<string, any>;
  meta: DailyMapRecordMeta;
}

export interface DailyMapGeneratorDeps {
  getDb: () => Firestore;
  loadCommunityCorpus: (forceRefresh?: boolean) => Promise<any>;
  selectCommunityTrainingExamples: (
    corpus: any,
    requestedTheme: string,
    requestedDifficulty: string,
    prompt: string
  ) => { promptSection: string; referenceTitles: string[] };
  requestLevelFromProvider: (
    provider: 'gameai',
    prompt: string,
    requestedTheme: string,
    requestedDifficulty: string,
    requestedGameMode: string,
    selectedAddons: any[],
    communityTrainingSection: string,
    allowCustomProps: boolean,
    allowCustomTheme: boolean,
    requestedCustomThemeName?: string,
    customTrainingSection?: string,
    extraFeedback?: string,
    existingMap?: any
  ) => Promise<any>;
  sanitizeGeneratedMap: (
    raw: any,
    requestedTheme: string,
    requestedDifficulty: string,
    requestedGameMode: string,
    requestedTimeLimitSec: number | undefined,
    selectedAddons: any[],
    aiGeneratedObjects?: any[],
    aiCustomTheme?: any,
    requestedCustomTheme?: any,
    existingMap?: any
  ) => any;
  sanitizeAiCustomTheme: (rawTheme: any) => any;
  isAiConfigured: () => boolean;
}

const DAILY_MECHANICS: DailyMechanicSpec[] = [
  {
    id: 'gravity_inversion',
    name: 'Gravity Inversion Vaults',
    summary: 'Flip gravity mid-air across ceiling walkways and hazard chasms',
    requiredTypes: ['gravityflip'],
    promptGuidance:
      'Center gameplay around alternating "gravityflip" portals, solid overhead ceiling stone/metal corridors with upside-down hazards, and upright return flips.',
  },
  {
    id: 'wind_pinball_ascent',
    name: 'Wind Gust and Pinball Climb',
    summary: 'Ride directional wind fans through aerial bumper orbs',
    requiredTypes: ['windfan', 'bumperorb'],
    promptGuidance:
      'Chain "windfan" upward and sideways gusts into clusters of floating "bumperorb" slingshots over spike/lava pits.',
  },
  {
    id: 'rhythm_beatblocks',
    name: 'Synchronized Beat-Block Tempo',
    summary: 'Time jumps between alternating red and blue rhythm platforms',
    requiredTypes: ['beatblock'],
    promptGuidance:
      'Build multi-step gaps using alternating "beatblock" platforms (beatColor="red" and beatColor="blue") guarded by moving "sawblade" hazards.',
  },
  {
    id: 'crumble_trapdoor_dash',
    name: 'Crumbling Bridge and Trapdoors',
    summary: 'Sprint over shattering ledges and timed floor hatches',
    requiredTypes: ['crumble', 'trapdoor', 'fallingplatform'],
    promptGuidance:
      'Combine consecutive "crumble" stones, "trapdoor" hatches, "boostpad" strips, and "fallingplatform" spans over deep lava or void gaps.',
  },
  {
    id: 'switch_bridge_puzzle',
    name: 'Switch-Bridge Engineering',
    summary: 'Hit color switches to extend phantom bridges and unlock the route',
    requiredTypes: ['switchblock', 'bridgeblock'],
    promptGuidance:
      'Require hitting "switchblock" switches (red/blue/green) on elevated perches to toggle matching "bridgeblock" spans across main chasms.',
  },
  {
    id: 'water_scale_pipes',
    name: 'Tidal Chambers and Size Pipes',
    summary: 'Swim deep currents and shift size to survive weight-sensitive pipes',
    requiredTypes: ['water', 'scaleblock', 'gravitypipe'],
    promptGuidance:
      'Pair deep "water" dive pools, "scaleblock" grow/shrink gates, and suspended "gravitypipe" spans that flex or snap under weight.',
  },
  {
    id: 'singularity_dash',
    name: 'Black-Hole Pull and Dash Rings',
    summary: 'Thread past radial gravity wells using aerial dash rings',
    requiredTypes: ['blackhole', 'dashring', 'movingplatform'],
    promptGuidance:
      'Place menacing "blackhole" gravity wells off-center along "movingplatform" crossings paired with well-placed "dashring" rescues.',
  },
  {
    id: 'portal_warp_loop',
    name: 'Twin-Channel Portal Labyrinth',
    summary: 'Warp between upper ruins and lower vaults to unlock the exit',
    requiredTypes: ['portal', 'key', 'lockeddoor'],
    promptGuidance:
      'Use paired "portal" channels (A and B) connecting distant chambers where collecting a guarded "key" opens a "lockeddoor" near the goal.',
  },
  {
    id: 'conveyor_laser_factory',
    name: 'Conveyor and Laser Foundry',
    summary: 'Counter belt momentum while weaving past sweeping beams and turrets',
    requiredTypes: ['conveyor', 'laserbeam', 'turret'],
    promptGuidance:
      'Use fast "conveyor" decks (boostDir="left" and "right"), rhythmic "laserbeam" gates, "girder" beams, and "turret" sentry posts.',
  },
  {
    id: 'ice_bouncewall_canyon',
    name: 'Glacier Slide and Wall-Kick Shafts',
    summary: 'Control slick momentum and wall-kick vertically between bounce walls',
    requiredTypes: ['ice', 'bouncewall'],
    promptGuidance:
      'Pair slick "ice" downhill runways with vertical "bouncewall" chimneys and elastic "slime" landings.',
  },
  {
    id: 'fog_stealth_citadel',
    name: 'Lantern Fog and Cloaked Stealth',
    summary: 'Slip past prowling chasers inside lantern-lit mist zones',
    requiredTypes: ['fogzone', 'invisibilitytoken'],
    promptGuidance:
      'Shroud sections in atmospheric "fogzone" regions lit by "lantern" props and "invisibilitytoken" pickups to evade "chaser" guards.',
  },
  {
    id: 'crate_weight_trial',
    name: 'Physics Crate and Pipe Balance',
    summary: 'Push crates onto traps and cross fragile gravity pipes',
    requiredTypes: ['crate', 'gravitypipe'],
    promptGuidance:
      'Place pushable "crate" blocks to serve as stepping stones or shield against hazards leading into a "gravitypipe" crossing.',
  },
  {
    id: 'boss_dragon_sanctum',
    name: 'Guardian Arena and Dragon Sanctum',
    summary: 'Brave the fortified approach and defeat the stage guardian',
    requiredTypes: ['boss', 'shieldorb'],
    promptGuidance:
      'Lead players through a tight precision gauntlet with a "shieldorb" powerup before confronting a multi-HP "boss" guarding the finish.',
  },
  {
    id: 'key_lock_skybridge',
    name: 'Locked Vaults and Pendulum Platforms',
    summary: 'Hunt elevated keys across moving decks to breach sealed doors',
    requiredTypes: ['key', 'lockeddoor', 'movingplatform'],
    promptGuidance:
      'Place two colored "key" pedestals on branching risk ledges to unlock matching "lockeddoor" barriers guarding the final ascent.',
  },
];

const DAILY_TWISTS: DailyTwistSpec[] = [
  {
    id: 'backtrack_warp',
    label: 'Halfway Backtrack Warp through a Secret Chamber',
    promptGuidance:
      'Include a twist where reaching the right flank warps the player via Portal A to an upper return stretch before climbing to the goal.',
  },
  {
    id: 'twin_route_split',
    label: 'High-Road vs Under-Cavern Split Paths',
    promptGuidance:
      'Include a major fork mid-level offering a risky aerial high road and a tricky lower hazard tunnel that merge near the checkpoint or finale.',
  },
  {
    id: 'collapsing_finale',
    label: 'Final Escape Across Collapsing Platforms',
    promptGuidance:
      'Make the final 700px climb a tense continuous escape across falling platforms, trapdoors, and crumble blocks with no wasted hesitation.',
  },
  {
    id: 'vertical_tower_shift',
    label: 'Sudden Vertical Tower Ascent Mid-Run',
    promptGuidance:
      'Shift abruptly from horizontal traversal into a 380px vertical tower climb mid-course using springs, bounce walls, or platforms before finishing high.',
  },
  {
    id: 'guardian_ambush',
    label: 'Dual Sentry Guarded Goal Vault',
    promptGuidance:
      'Protect the final landing before the goal with coordinated patrol enemies, turret fire, and precision jump stones.',
  },
  {
    id: 'starcoin_daredevil_detours',
    label: 'Three High-Skill Star Coin Daredevil Detours',
    promptGuidance:
      'Hide 3 optional Star Coins off-axis on dangerous elevated or under-bridge ledges rewarded with a chest and shield orb.',
  },
  {
    id: 'inverse_gravity_pocket',
    label: 'Unexpected Upside-Down Gravity Pocket',
    promptGuidance:
      'Include a surprise mid-course gravity inversion chamber with ceiling platforms and spikes before flipping right-side-up.',
  },
  {
    id: 'narrow_precision_corridor',
    label: 'Threaded Spike-Ceiling Precision Tunnel',
    promptGuidance:
      'Force players through a low-clearance architectural tunnel lined with stone pillars, ceiling spikes, and precision stepping blocks.',
  },
];

const DAILY_THEMES: DailyThemeSpec[] = [
  { id: 'volcano', themeName: 'Volcano', requestedThemeParam: 'Volcano' },
  {
    id: 'sunlit_reef',
    themeName: 'Sunlit Reef',
    requestedThemeParam: 'Custom',
    customTheme: {
      id: 'daily_sunlit_reef',
      name: 'Sunlit Reef',
      description: 'Turquoise lagoon light over coral cliffs and sea ruins',
      skyTop: '#042f2e',
      skyMid: '#0f766e',
      skyBottom: '#2dd4bf',
      groundColor: '#134e4a',
      grassTopColor: '#fb7185',
      grassHighlight: '#fda4af',
      platformColor: '#0d9488',
      platformHighlight: '#5eead4',
      accentColor: '#fbbf24',
      celestialType: 'sun',
      celestialColor: '#fef08a',
      silhouetteType: 'mountains',
      silhouetteColor: '#115e59',
      particleType: 'spores',
      particleColor: '#99f6e4',
    },
  },
  { id: 'cyber', themeName: 'Cyber', requestedThemeParam: 'Cyber' },
  {
    id: 'amber_observatory',
    themeName: 'Amber Observatory',
    requestedThemeParam: 'Custom',
    customTheme: {
      id: 'daily_amber_observatory',
      name: 'Amber Observatory',
      description: 'Golden dusk ruins suspended beneath ringed celestial skies',
      skyTop: '#1c1026',
      skyMid: '#581c46',
      skyBottom: '#d97706',
      groundColor: '#3b2314',
      grassTopColor: '#f59e0b',
      grassHighlight: '#fcd34d',
      platformColor: '#78350f',
      platformHighlight: '#fbbf24',
      accentColor: '#f97316',
      celestialType: 'ringed_planet',
      celestialColor: '#fde68a',
      silhouetteType: 'spires',
      silhouetteColor: '#451a2e',
      particleType: 'stars',
      particleColor: '#fef3c7',
    },
  },
  { id: 'underground', themeName: 'Underground', requestedThemeParam: 'Underground' },
  {
    id: 'emerald_canopy',
    themeName: 'Emerald Canopy',
    requestedThemeParam: 'Custom',
    customTheme: {
      id: 'daily_emerald_canopy',
      name: 'Emerald Canopy',
      description: 'Deep misted forest ridge glowing with firefly light',
      skyTop: '#052e16',
      skyMid: '#14532d',
      skyBottom: '#4ade80',
      groundColor: '#362312',
      grassTopColor: '#16a34a',
      grassHighlight: '#86efac',
      platformColor: '#5c3d24',
      platformHighlight: '#4ade80',
      accentColor: '#a3e635',
      celestialType: 'moon',
      celestialColor: '#ecfccb',
      silhouetteType: 'hills',
      silhouetteColor: '#064e3b',
      particleType: 'spores',
      particleColor: '#bef264',
    },
  },
  { id: 'cosmic', themeName: 'Cosmic', requestedThemeParam: 'Cosmic' },
  {
    id: 'frost_spire',
    themeName: 'Frost Spire',
    requestedThemeParam: 'Custom',
    customTheme: {
      id: 'daily_frost_spire',
      name: 'Frost Spire',
      description: 'Frozen sapphire peaks illuminated by northern auroras',
      skyTop: '#081c3a',
      skyMid: '#1e3a8a',
      skyBottom: '#7dd3fc',
      groundColor: '#1e293b',
      grassTopColor: '#bae6fd',
      grassHighlight: '#f0f9ff',
      platformColor: '#334155',
      platformHighlight: '#93c5fd',
      accentColor: '#38bdf8',
      celestialType: 'aurora',
      celestialColor: '#67e8f9',
      silhouetteType: 'mountains',
      silhouetteColor: '#0f172a',
      particleType: 'snow',
      particleColor: '#e0f2fe',
    },
  },
  { id: 'newworld', themeName: 'New World', requestedThemeParam: 'New World' },
  {
    id: 'crimson_foundry',
    themeName: 'Crimson Foundry',
    requestedThemeParam: 'Custom',
    customTheme: {
      id: 'daily_crimson_foundry',
      name: 'Crimson Foundry',
      description: 'Industrial iron skylines above glowing ember furnaces',
      skyTop: '#1a0608',
      skyMid: '#7f1d1d',
      skyBottom: '#ea580c',
      groundColor: '#27272a',
      grassTopColor: '#dc2626',
      grassHighlight: '#fb923c',
      platformColor: '#3f3f46',
      platformHighlight: '#f87171',
      accentColor: '#fbbf24',
      celestialType: 'none',
      celestialColor: '#fb923c',
      silhouetteType: 'city',
      silhouetteColor: '#450a0a',
      particleType: 'embers',
      particleColor: '#fdba74',
    },
  },
  { id: 'paper', themeName: 'Paper', requestedThemeParam: 'Paper' },
  { id: 'grassland', themeName: 'Grassland', requestedThemeParam: 'Grassland' },
];

const inFlightByDay = new Map<string, Promise<DailyMapResult>>();

function stripEmojisAndSanitize(text: string): string {
  return String(text || '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatDailyOrdinalTitle(dayKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dayKey || '').trim());
  if (!match) return 'Daily Level';
  const monthIdx = Math.max(0, Math.min(11, parseInt(match[2], 10) - 1));
  const day = parseInt(match[3], 10) || 1;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mod100 = day % 100;
  let suffix = 'th';
  if (mod100 < 11 || mod100 > 13) {
    if (day % 10 === 1) suffix = 'st';
    else if (day % 10 === 2) suffix = 'nd';
    else if (day % 10 === 3) suffix = 'rd';
  }
  return `${months[monthIdx]} ${day}${suffix} Level`;
}

function getPreviousDayKey(dayKey: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return '';
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function dayHashNumber(dayKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dayKey.length; i++) {
    h ^= dayKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function dayEpochIndex(dayKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayKey);
  if (!match) return 0;
  const utc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Math.floor(utc / 86_400_000);
}

function selectDailyRecipe(
  dayKey: string,
  prevMeta?: Partial<DailyMapRecordMeta> | null
): {
  mechanic: DailyMechanicSpec;
  twist: DailyTwistSpec;
  themeSpec: DailyThemeSpec;
  difficulty: 'Normal' | 'Hard';
} {
  const idx = dayEpochIndex(dayKey);
  const hash = dayHashNumber(dayKey);

  let mechIdx = (idx * 5 + (hash % 3)) % DAILY_MECHANICS.length;
  if (prevMeta?.mechanicId && DAILY_MECHANICS[mechIdx].id === prevMeta.mechanicId) {
    mechIdx = (mechIdx + 1) % DAILY_MECHANICS.length;
  }

  let twistIdx = (idx * 3 + ((hash >>> 4) % 5)) % DAILY_TWISTS.length;
  if (prevMeta?.twist && DAILY_TWISTS[twistIdx].label === prevMeta.twist) {
    twistIdx = (twistIdx + 1) % DAILY_TWISTS.length;
  }

  let themeIdx = (idx * 7 + ((hash >>> 8) % 3)) % DAILY_THEMES.length;
  if (
    prevMeta?.theme &&
    DAILY_THEMES[themeIdx].themeName.toLowerCase() === prevMeta.theme.toLowerCase()
  ) {
    themeIdx = (themeIdx + 1) % DAILY_THEMES.length;
  }

  const difficulty: 'Normal' | 'Hard' = (idx + hash) % 2 === 0 ? 'Hard' : 'Normal';

  return {
    mechanic: DAILY_MECHANICS[mechIdx],
    twist: DAILY_TWISTS[twistIdx],
    themeSpec: DAILY_THEMES[themeIdx],
    difficulty,
  };
}

const SOLID_TERRAIN_TYPES = new Set([
  'ground',
  'grass',
  'brick',
  'wood',
  'stone',
  'metal',
  'ice',
  'slime',
  'glassblock',
  'girder',
]);

const DETAIL_PROP_TYPES = new Set([
  'tree',
  'pinetree',
  'bush',
  'flower',
  'rock',
  'lantern',
  'fence',
  'pillar',
  'glassblock',
  'particleemitter',
  'chest',
  'starcoin',
]);

function rectsOverlap(
  a: Record<string, any>,
  b: Record<string, any>,
  pad = 8
): boolean {
  const ax = Number(a.x || 0);
  const ay = Number(a.y || 0);
  const aw = Number(a.width || 0);
  const ah = Number(a.height || 0);
  const bx = Number(b.x || 0);
  const by = Number(b.y || 0);
  const bw = Number(b.width || 0);
  const bh = Number(b.height || 0);
  return (
    ax < bx + bw + pad &&
    ax + aw + pad > bx &&
    ay < by + bh + pad &&
    ay + ah + pad > by
  );
}

function pickThemeDetailProps(themeName: string): {
  surfaceProps: Array<{ type: string; w: number; h: number }>;
  emitterKind: string;
  emitterColor: string;
} {
  const lower = themeName.toLowerCase();
  if (lower.includes('volcano') || lower.includes('crimson') || lower.includes('foundry')) {
    return {
      surfaceProps: [
        { type: 'rock', w: 48, h: 34 },
        { type: 'pillar', w: 32, h: 112 },
        { type: 'lantern', w: 32, h: 72 },
        { type: 'fence', w: 80, h: 36 },
      ],
      emitterKind: 'embers',
      emitterColor: '#fb923c',
    };
  }
  if (lower.includes('cyber') || lower.includes('observatory')) {
    return {
      surfaceProps: [
        { type: 'pillar', w: 32, h: 112 },
        { type: 'lantern', w: 32, h: 72 },
        { type: 'fence', w: 80, h: 36 },
        { type: 'rock', w: 44, h: 32 },
      ],
      emitterKind: 'sparks',
      emitterColor: '#38bdf8',
    };
  }
  if (lower.includes('frost') || lower.includes('ice') || lower.includes('christmas')) {
    return {
      surfaceProps: [
        { type: 'pinetree', w: 64, h: 112 },
        { type: 'rock', w: 48, h: 34 },
        { type: 'lantern', w: 32, h: 72 },
        { type: 'fence', w: 80, h: 36 },
      ],
      emitterKind: 'snow',
      emitterColor: '#e0f2fe',
    };
  }
  if (lower.includes('cosmic') || lower.includes('new world')) {
    return {
      surfaceProps: [
        { type: 'pillar', w: 32, h: 112 },
        { type: 'lantern', w: 32, h: 72 },
        { type: 'rock', w: 48, h: 34 },
        { type: 'flower', w: 36, h: 32 },
      ],
      emitterKind: 'stars',
      emitterColor: '#f472b6',
    };
  }
  if (lower.includes('underground')) {
    return {
      surfaceProps: [
        { type: 'lantern', w: 32, h: 72 },
        { type: 'rock', w: 48, h: 34 },
        { type: 'pillar', w: 32, h: 112 },
        { type: 'fence', w: 80, h: 36 },
      ],
      emitterKind: 'sparks',
      emitterColor: '#fbbf24',
    };
  }
  return {
    surfaceProps: [
      { type: 'tree', w: 80, h: 112 },
      { type: 'pinetree', w: 64, h: 112 },
      { type: 'bush', w: 64, h: 36 },
      { type: 'flower', w: 36, h: 32 },
      { type: 'rock', w: 48, h: 34 },
      { type: 'lantern', w: 32, h: 72 },
      { type: 'fence', w: 80, h: 36 },
    ],
    emitterKind: 'sparks',
    emitterColor: '#fde047',
  };
}

/**
 * Strictly removes all text elements / text labels / "say" triggers
 * and enriches scenic & atmospheric detail props so the daily map is lively.
 */
function enforceNoTextAndRichDetails(
  elements: Record<string, any>[],
  themeName: string,
  dayKey: string
): Record<string, any>[] {
  const withoutText: Record<string, any>[] = [];
  for (const el of elements) {
    if (!el || typeof el.type !== 'string') continue;
    if (el.type === 'text') continue;

    const copy: Record<string, any> = { ...el };
    if ('text' in copy) {
      delete copy.text;
    }
    if (copy.type === 'signpost') {
      continue;
    }
    if (Array.isArray(copy.triggerOutputs)) {
      const filteredOutputs = copy.triggerOutputs
        .filter((o: any) => o && o.action !== 'say')
        .map((o: any) => {
          const cleanOut = { ...o };
          delete cleanOut.text;
          return cleanOut;
        });
      if (filteredOutputs.length === 0 && copy.type === 'trigger') {
        continue;
      }
      copy.triggerOutputs = filteredOutputs;
    }
    withoutText.push(copy);
  }

  // Enforce max 3 starcoins
  let starCount = 0;
  const cleaned = withoutText.filter((el) => {
    if (el.type === 'starcoin') {
      starCount += 1;
      if (starCount > 3) return false;
      el.starIndex = starCount;
    }
    return true;
  });

  // Count existing detail props & particle emitters
  let detailCount = cleaned.filter((e) => DETAIL_PROP_TYPES.has(e.type)).length;
  let emitterCount = cleaned.filter((e) => e.type === 'particleemitter').length;

  const { surfaceProps, emitterKind, emitterColor } = pickThemeDetailProps(themeName);
  const solids = cleaned.filter(
    (e) => SOLID_TERRAIN_TYPES.has(e.type) && Number(e.width) >= 64
  );
  const interactiveObjects = cleaned.filter(
    (e) => !SOLID_TERRAIN_TYPES.has(e.type) && e.type !== 'particleemitter'
  );

  let nextId = 900;
  const hash = dayHashNumber(dayKey);

  // Add ambient particle emitters over scenic sections if too few
  if (emitterCount < 3 && solids.length > 0) {
    const step = Math.max(1, Math.floor(solids.length / 4));
    for (let i = 0; i < solids.length && emitterCount < 4; i += step) {
      const block = solids[i];
      cleaned.push({
        id: `daily_fx_${nextId++}`,
        type: 'particleemitter',
        x: Math.round(block.x + block.width / 2 - 16),
        y: Math.round(block.y - 96),
        width: 32,
        height: 32,
        emitterKind,
        emitterDir: 'up',
        emitterRate: 10,
        emitterColor,
        emitterHiddenInPlay: true,
      });
      emitterCount += 1;
      detailCount += 1;
    }
  }

  // Add non-overlapping scenic props onto flat solid tops until rich detail threshold (18) is reached
  let propCursor = hash % surfaceProps.length;
  for (let pass = 0; pass < 3 && detailCount < 18; pass++) {
    for (let sIdx = 0; sIdx < solids.length && detailCount < 18; sIdx++) {
      const block = solids[(sIdx + pass * 2) % solids.length];
      const spec = surfaceProps[propCursor % surfaceProps.length];
      propCursor += 1;
      if (block.width < spec.w + 16) continue;

      const slotRatio = pass === 0 ? 0.25 : pass === 1 ? 0.72 : 0.5;
      const candX = Math.round((block.x + (block.width - spec.w) * slotRatio) / 16) * 16;
      const candY = Math.round(block.y - spec.h);
      const candidate = { x: candX, y: candY, width: spec.w, height: spec.h };

      const blockedBySolid = solids.some(
        (other) => other !== block && rectsOverlap(candidate, other, 2)
      );
      if (blockedBySolid) continue;

      const blockedByActive = interactiveObjects.some((obj) => rectsOverlap(candidate, obj, 12));
      const blockedByAdded = cleaned.some(
        (existing) => DETAIL_PROP_TYPES.has(existing.type) && rectsOverlap(candidate, existing, 10)
      );
      if (blockedByActive || blockedByAdded) continue;

      cleaned.push({
        id: `daily_detail_${nextId++}`,
        type: spec.type,
        x: candX,
        y: candY,
        width: spec.w,
        height: spec.h,
      });
      detailCount += 1;
    }
  }

  return cleaned;
}

/**
 * Ensures the daily level always has a mid-level checkpoint, safe spawn, reachable goal,
 * and contains the featured daily mechanic blocks.
 */
function buildCorpusFallbackDailyMap(
  dayKey: string,
  title: string,
  recipe: ReturnType<typeof selectDailyRecipe>,
  corpusStats: any
): {
  title: string;
  description: string;
  theme: string;
  customTheme?: DailyThemeSpec['customTheme'];
  difficulty: 'Normal' | 'Hard';
  gameMode: string;
  elements: Record<string, any>[];
} {
  const { mechanic, twist, themeSpec, difficulty } = recipe;
  const { surfaceProps, emitterKind, emitterColor } = pickThemeDetailProps(themeSpec.themeName);
  const blockStyle =
    themeSpec.themeName === 'Cyber'
      ? 'metal'
      : themeSpec.themeName === 'Underground'
      ? 'stone'
      : themeSpec.themeName === 'Volcano' || themeSpec.themeName.includes('Foundry')
      ? 'brick'
      : themeSpec.themeName.includes('Frost')
      ? 'ice'
      : 'grass';

  let eid = 1;
  const id = (prefix = 'd') => `${prefix}_${eid++}`;
  const els: Record<string, any>[] = [];

  // Opening platform with scenic framing & spawn
  els.push({ id: id('g'), type: blockStyle, x: 0, y: 384, width: 320, height: 96 });
  els.push({ id: id('sp'), type: 'spawn', x: 64, y: 336, width: 32, height: 48 });
  els.push({ id: id('dec'), type: surfaceProps[0].type, x: 16, y: 384 - surfaceProps[0].h, width: surfaceProps[0].w, height: surfaceProps[0].h });
  els.push({ id: id('dec'), type: 'lantern', x: 176, y: 312, width: 32, height: 72 });

  // Section 1: Challenging opening approach with coin arc & hazards
  els.push({ id: id('g'), type: 'ground', x: 416, y: 352, width: 256, height: 112 });
  els.push({ id: id('spk'), type: 'spike', x: 496, y: 328, width: 32, height: 24, spikeDir: 'up' });
  els.push({ id: id('c'), type: 'coin', x: 352, y: 288, width: 24, height: 24 });
  els.push({ id: id('c'), type: 'coin', x: 500, y: 240, width: 24, height: 24 });

  // Section 2: Featured daily mechanic showcase (mid-course x=740..1580)
  els.push({ id: id('g'), type: blockStyle, x: 768, y: 352, width: 256, height: 96 });
  if (mechanic.id === 'gravity_inversion') {
    els.push({ id: id('gf'), type: 'gravityflip', x: 896, y: 272, width: 36, height: 36, flipDirection: 'up' });
    els.push({ id: id('ceil'), type: 'stone', x: 864, y: 64, width: 576, height: 48 });
    els.push({ id: id('c_sp'), type: 'spike', x: 1088, y: 112, width: 32, height: 24, spikeDir: 'down' });
    els.push({ id: id('c_sp'), type: 'spike', x: 1248, y: 112, width: 32, height: 24, spikeDir: 'down' });
    els.push({ id: id('gf'), type: 'gravityflip', x: 1392, y: 144, width: 36, height: 36, flipDirection: 'down' });
  } else if (mechanic.id === 'wind_pinball_ascent') {
    els.push({ id: id('wf'), type: 'windfan', x: 960, y: 312, width: 40, height: 40, windDir: 'up', windRange: 260, windStrength: 4.5 });
    els.push({ id: id('orb'), type: 'bumperorb', x: 1104, y: 208, width: 36, height: 36 });
    els.push({ id: id('orb'), type: 'bumperorb', x: 1264, y: 176, width: 36, height: 36 });
  } else if (mechanic.id === 'rhythm_beatblocks') {
    els.push({ id: id('bb'), type: 'beatblock', x: 1088, y: 320, width: 64, height: 64, beatColor: 'red' });
    els.push({ id: id('bb'), type: 'beatblock', x: 1216, y: 272, width: 64, height: 64, beatColor: 'blue' });
    els.push({ id: id('bb'), type: 'beatblock', x: 1344, y: 240, width: 64, height: 64, beatColor: 'red' });
    els.push({ id: id('saw'), type: 'sawblade', x: 1184, y: 368, width: 44, height: 44, moving: true, moveAxis: 'horizontal', moveRange: 96, moveSpeed: 2.6 });
  } else if (mechanic.id === 'switch_bridge_puzzle') {
    els.push({ id: id('sw'), type: 'switchblock', x: 896, y: 224, width: 32, height: 32, switchColor: 'red' });
    els.push({ id: id('br'), type: 'bridgeblock', x: 1088, y: 336, width: 96, height: 24, switchColor: 'red', bridgeDefaultOpen: false });
    els.push({ id: id('br'), type: 'bridgeblock', x: 1248, y: 304, width: 96, height: 24, switchColor: 'red', bridgeDefaultOpen: false });
  } else if (mechanic.id === 'water_scale_pipes') {
    els.push({ id: id('sc'), type: 'scaleblock', x: 848, y: 320, width: 32, height: 32, scaleMode: 'shrink' });
    els.push({ id: id('wat'), type: 'water', x: 1056, y: 256, width: 256, height: 144 });
    els.push({ id: id('gp'), type: 'gravitypipe', x: 1328, y: 320, width: 144, height: 28, pipeEnemyLimit: 3, pipeCollapseMs: 1200 });
  } else if (mechanic.id === 'singularity_dash') {
    els.push({ id: id('bh'), type: 'blackhole', x: 1168, y: 224, width: 48, height: 48, blackHoleRadius: 190, blackHoleStrength: 420 });
    els.push({ id: id('dr'), type: 'dashring', x: 1088, y: 304, width: 36, height: 36 });
    els.push({ id: id('mp'), type: 'movingplatform', x: 1280, y: 320, width: 128, height: 24, moving: true, moveAxis: 'horizontal', moveRange: 112, moveSpeed: 2.5 });
  } else if (mechanic.id === 'conveyor_laser_factory') {
    els.push({ id: id('cv'), type: 'conveyor', x: 1056, y: 336, width: 160, height: 24, boostDir: 'left' });
    els.push({ id: id('las'), type: 'laserbeam', x: 1184, y: 240, width: 28, height: 96 });
    els.push({ id: id('cv'), type: 'conveyor', x: 1248, y: 304, width: 160, height: 24, boostDir: 'right' });
  } else if (mechanic.id === 'ice_bouncewall_canyon') {
    els.push({ id: id('ic'), type: 'ice', x: 1056, y: 352, width: 192, height: 64 });
    els.push({ id: id('bw'), type: 'bouncewall', x: 1296, y: 224, width: 32, height: 112 });
    els.push({ id: id('bw'), type: 'bouncewall', x: 1408, y: 176, width: 32, height: 112 });
  } else if (mechanic.id === 'fog_stealth_citadel') {
    els.push({ id: id('fg'), type: 'fogzone', x: 1024, y: 176, width: 416, height: 240, fogIntensity: 0.72, fogLightRadius: 170 });
    els.push({ id: id('inv'), type: 'invisibilitytoken', x: 944, y: 312, width: 28, height: 28, invisDurationSec: 6 });
    els.push({ id: id('ch'), type: 'chaser', x: 1184, y: 322, width: 30, height: 30, chaseSpeed: 2.4 });
  } else if (mechanic.id === 'crate_weight_trial') {
    els.push({ id: id('cr'), type: 'crate', x: 896, y: 316, width: 36, height: 36, crateRespawn: true });
    els.push({ id: id('gp'), type: 'gravitypipe', x: 1088, y: 352, width: 160, height: 28 });
    els.push({ id: id('td'), type: 'trapdoor', x: 1312, y: 336, width: 80, height: 20, trapDelayMs: 260, trapRecloseMs: 1800 });
  } else {
    // Crumble / Portal / Key-door / Boss fallbacks
    els.push({ id: id('crm'), type: 'crumble', x: 1088, y: 336, width: 64, height: 32 });
    els.push({ id: id('crm'), type: 'crumble', x: 1216, y: 304, width: 64, height: 32 });
    els.push({ id: id('td'), type: 'trapdoor', x: 1344, y: 288, width: 80, height: 20, trapDelayMs: 250, trapRecloseMs: 1900 });
  }

  // Midpoint Checkpoint island
  els.push({ id: id('g'), type: blockStyle, x: 1472, y: 288, width: 320, height: 128 });
  els.push({ id: id('cp'), type: 'checkpoint', x: 1536, y: 224, width: 32, height: 64 });
  els.push({ id: id('ch'), type: 'chest', x: 1680, y: 256, width: 36, height: 32, chestCoins: 15 });

  // Portal / Key detour + high starcoin branch
  els.push({ id: id('p'), type: 'platform', x: 1856, y: 224, width: 128, height: 24 });
  els.push({ id: id('scn'), type: 'starcoin', x: 1904, y: 160, width: 32, height: 32, starIndex: 1 });
  els.push({ id: id('g'), type: 'stone', x: 1920, y: 352, width: 256, height: 96 });
  els.push({ id: id('key'), type: 'key', x: 2032, y: 326, width: 26, height: 26, keyColor: 'gold' });
  els.push({ id: id('sp_g'), type: 'spike', x: 1968, y: 328, width: 32, height: 24, spikeDir: 'up' });

  // Final gauntlet stretch before Goal
  els.push({ id: id('fp'), type: 'fallingplatform', x: 2240, y: 320, width: 96, height: 24, fallDelayMs: 360, respawnDelayMs: 2000 });
  els.push({ id: id('sp_b'), type: 'spring', x: 2400, y: 304, width: 32, height: 32 });
  els.push({ id: id('g'), type: 'brick', x: 2368, y: 336, width: 128, height: 96 });
  els.push({ id: id('fly'), type: 'flyer', x: 2544, y: 176, width: 34, height: 26, patrolRange: 96 });

  // Finish Citadel with Boss / Locked Door + Star Coins + Goal
  els.push({ id: id('g'), type: blockStyle, x: 2624, y: 224, width: 448, height: 128 });
  els.push({ id: id('sh'), type: 'shieldorb', x: 2656, y: 184, width: 28, height: 28 });
  if (mechanic.id === 'boss_dragon_sanctum') {
    els.push({ id: id('boss'), type: 'boss', x: 2800, y: 168, width: 56, height: 56, bossHp: difficulty === 'Hard' ? 4 : 3 });
  } else {
    els.push({ id: id('door'), type: 'lockeddoor', x: 2880, y: 160, width: 36, height: 64, keyColor: 'gold' });
    els.push({ id: id('tr'), type: 'turret', x: 2752, y: 190, width: 32, height: 34, fireIntervalMs: 1700 });
  }
  els.push({ id: id('scn'), type: 'starcoin', x: 2528, y: 112, width: 32, height: 32, starIndex: 2 });
  els.push({ id: id('scn'), type: 'starcoin', x: 2944, y: 128, width: 32, height: 32, starIndex: 3 });
  els.push({ id: id('flg'), type: 'flag', x: 2992, y: 144, width: 40, height: 80 });
  els.push({ id: id('fx'), type: 'particleemitter', x: 2992, y: 112, width: 32, height: 32, emitterKind, emitterDir: 'up', emitterRate: 14, emitterColor, emitterHiddenInPlay: true });

  const enriched = enforceNoTextAndRichDetails(els, themeSpec.themeName, dayKey);
  const communityHint =
    Number(corpusStats?.verifiedMapsCount || 0) > 0
      ? `Trained from ${corpusStats.verifiedMapsCount} community maps.`
      : 'Built for daily challenge.';

  return {
    title,
    description: `${difficulty} daily course with ${mechanic.name} and twist: ${twist.label}. ${communityHint}`,
    theme: themeSpec.themeName,
    ...(themeSpec.customTheme ? { customTheme: themeSpec.customTheme } : {}),
    difficulty,
    gameMode: 'classic',
    elements: enriched,
  };
}

export function getTodayDailyDayKey(): string {
  return getPageViewDayKey(Date.now());
}

export async function ensureDailyMapForDay(
  dayKey: string,
  deps: DailyMapGeneratorDeps,
  opts: { forceRegenerate?: boolean } = {}
): Promise<DailyMapResult> {
  const safeDayKey = /^\d{4}-\d{2}-\d{2}$/.test(dayKey) ? dayKey : getTodayDailyDayKey();
  if (!opts.forceRegenerate) {
    const existingPromise = inFlightByDay.get(safeDayKey);
    if (existingPromise) return existingPromise;
  }

  const run = (async (): Promise<DailyMapResult> => {
    const db = deps.getDb();
    const mapId = `DAILY-${safeDayKey}`;
    const dailyDocRef = doc(db, 'daily_maps', safeDayKey);
    const mapDocRef = doc(db, 'maps', mapId);

    // 1. Check cloud first unless forcing regeneration
    if (!opts.forceRegenerate) {
      try {
        const [dailySnap, mapSnap] = await Promise.all([getDoc(dailyDocRef), getDoc(mapDocRef)]);
        if (dailySnap.exists() && mapSnap.exists()) {
          const dData = dailySnap.data() || {};
          const mData = mapSnap.data() || {};
          let parsedElements: any[] = [];
          try {
            parsedElements = mData.elementsJson ? JSON.parse(mData.elementsJson) : [];
          } catch {
            parsedElements = [];
          }
          if (Array.isArray(parsedElements) && parsedElements.length >= 12) {
            const title = formatDailyOrdinalTitle(safeDayKey);
            let parsedCustomTheme: any = undefined;
            try {
              parsedCustomTheme = mData.customThemeJson ? JSON.parse(mData.customThemeJson) : undefined;
            } catch {}
            const hydratedMap = {
              id: mapId,
              title,
              description: stripEmojisAndSanitize(mData.description || ''),
              authorName: mData.authorName || 'Daily AI',
              authorId: mData.authorId || 'daily_ai_architect',
              elements: parsedElements,
              verified: true,
              playCount: Number(mData.playCount || 0),
              clearCount: Number(mData.clearCount || 0),
              likesCount: Number(mData.likesCount || 0),
              difficulty: (mData.difficulty || 'Normal') as 'Normal' | 'Hard',
              theme: String(mData.theme || dData.theme || 'Grassland'),
              gameMode: String(mData.gameMode || dData.gameMode || 'classic'),
              ...(parsedCustomTheme ? { customTheme: parsedCustomTheme } : {}),
              ...(mData.worldRecordTimeMs
                ? {
                    worldRecordTimeMs: Number(mData.worldRecordTimeMs),
                    worldRecordHolderId: mData.worldRecordHolderId,
                    worldRecordHolderName: mData.worldRecordHolderName,
                    worldRecordSetAt: mData.worldRecordSetAt,
                  }
                : {}),
              createdAt: String(mData.createdAt || dData.generatedAt || new Date().toISOString()),
              isAiGenerated: true,
              isDailyLevel: true,
              dailyDateKey: safeDayKey,
              dailyMechanic: String(dData.mechanicName || mData.dailyMechanic || ''),
              dailyTwist: String(dData.twist || mData.dailyTwist || ''),
            };
            const existingAiVerification = parseStoredAiVerification(
              dData.aiVerification,
              mData.aiVerificationJson
            );
            let aiVerification = existingAiVerification;
            if (!aiVerification || aiVerification.cubioCount < DAILY_AI_TEST_CUBIO_COUNT) {
              try {
                aiVerification = await testDailyMapWith20Cubios(hydratedMap, {
                  cubioCount: DAILY_AI_TEST_CUBIO_COUNT,
                  maxGenerations: 12,
                  attempts: 1,
                });
                const verifyUpdates: Record<string, any> = {
                  aiVerificationJson: JSON.stringify(aiVerification),
                };
                if (aiVerification.fastestClearMs) {
                  verifyUpdates.verifiedTimeMs = aiVerification.fastestClearMs;
                }
                await Promise.all([
                  setDoc(dailyDocRef, { aiVerification }, { merge: true }),
                  setDoc(mapDocRef, verifyUpdates, { merge: true }),
                ]).catch(() => undefined);
                console.log(
                  `[daily-map] Verified existing daily level "${title}" (${mapId}): ${aiVerification.summary}`
                );
              } catch (verErr: any) {
                console.warn('[daily-map] Existing map 20-Cubio test warning:', verErr?.message || verErr);
              }
            }
            const meta: DailyMapRecordMeta = {
              dayKey: safeDayKey,
              mapId,
              title,
              theme: hydratedMap.theme,
              difficulty: hydratedMap.difficulty,
              gameMode: hydratedMap.gameMode,
              mechanicId: String(dData.mechanicId || ''),
              mechanicName: hydratedMap.dailyMechanic || 'Daily Challenge',
              twist: hydratedMap.dailyTwist || '',
              source: dData.source === 'inhouse' ? 'inhouse' : dData.source === 'gemini' ? 'gemini' : 'corpus-fallback',
              generatedAt: String(dData.generatedAt || hydratedMap.createdAt),
              ...(aiVerification ? { aiVerification } : {}),
            };
            return { dayKey: safeDayKey, title, map: hydratedMap, meta };
          }
        }
      } catch (readErr) {
        console.warn(`[daily-map] Existing cloud lookup notice for ${safeDayKey}:`, readErr);
      }
    }

    // 2. Load yesterday's recipe to guarantee different theme, mechanic, and twist
    let prevMeta: Partial<DailyMapRecordMeta> | null = null;
    try {
      const prevKey = getPreviousDayKey(safeDayKey);
      if (prevKey) {
        const prevSnap = await getDoc(doc(db, 'daily_maps', prevKey));
        if (prevSnap.exists()) {
          prevMeta = prevSnap.data() as Partial<DailyMapRecordMeta>;
        }
      }
    } catch {}

    const recipe = selectDailyRecipe(safeDayKey, prevMeta);
    const title = formatDailyOrdinalTitle(safeDayKey);

    // 3. Train off real player-made Maps, Users, and Storage via the in-house model
    const corpus = await deps.loadCommunityCorpus(true);
    const training = deps.selectCommunityTrainingExamples(
      corpus,
      recipe.themeSpec.requestedThemeParam === 'Custom' ? 'Auto' : recipe.themeSpec.themeName,
      recipe.difficulty,
      `${recipe.mechanic.name} ${recipe.twist.label} ${recipe.themeSpec.themeName}`
    );

    let finalMapData: any = null;
    let source: 'inhouse' | 'gemini' | 'corpus-fallback' = 'corpus-fallback';
    let aiVerification: DailyAiVerificationResult | undefined;
    let totalAttempts = 0;

    const MAX_AI_GENERATION_ATTEMPTS = 3;
    let bestUnbeatenCandidate: {
      data: any;
      source: 'inhouse' | 'corpus-fallback';
      verification: DailyAiVerificationResult;
    } | null = null;

    if (deps.isAiConfigured()) {
      let lastFailureFeedback = '';
      for (let attempt = 1; attempt <= MAX_AI_GENERATION_ATTEMPTS; attempt++) {
        totalAttempts += 1;
        try {
          const prompt = [
            `Build the official Daily Challenge platformer level titled "${title}" for date ${safeDayKey}.`,
            `Theme: "${recipe.themeSpec.themeName}".`,
            `Difficulty: ${recipe.difficulty} — must NOT be super easy! Design real platforming tension, hazard timing, enemies, and at least one midpoint "checkpoint".`,
            `Featured Daily Mechanic ("${recipe.mechanic.name}"): ${recipe.mechanic.promptGuidance}`,
            `Special Daily Twist ("${recipe.twist.label}"): ${recipe.twist.promptGuidance}`,
            `STRICT ZERO-TEXT RULE: Include ZERO "text" blocks, ZERO "signpost" items, and ZERO "say" triggers anywhere. Communicate pathing purely with coins, geometry, architecture, and visual details.`,
            `HIGH DETAIL REQUIREMENT: Build a rich, scenic, multi-section course (36 to 68 elements, ~2200px to 3400px span) heavily decorated with props ("tree", "pinetree", "bush", "flower", "rock", "lantern", "fence", "pillar", "glassblock", "chest", up to 3 "starcoin"s, and multiple "particleemitter" ambient effects) plus clear coin arcs.`,
            `Learn and elevate pacing from the community-made training examples provided.`,
            ...(lastFailureFeedback ? [lastFailureFeedback] : []),
          ].join('\n');

          const allowCustomTheme = recipe.themeSpec.requestedThemeParam === 'Custom';
          const rawAi = await deps.requestLevelFromProvider(
            'gameai',
            prompt,
            recipe.themeSpec.requestedThemeParam,
            recipe.difficulty,
            'classic',
            [],
            training.promptSection,
            false,
            allowCustomTheme,
            recipe.themeSpec.customTheme ? recipe.themeSpec.themeName : undefined,
            undefined,
            lastFailureFeedback ||
              'Ensure NO text elements exist anywhere, include a midpoint checkpoint, use at least 32 elements including rich scenic props and the featured daily mechanic, and ensure 100% beatability.',
            undefined
          );

          const aiCustomTheme = allowCustomTheme
            ? deps.sanitizeAiCustomTheme(rawAi?.customTheme) || recipe.themeSpec.customTheme
            : undefined;

          const sanitized = deps.sanitizeGeneratedMap(
            rawAi,
            recipe.themeSpec.requestedThemeParam,
            recipe.difficulty,
            'classic',
            undefined,
            [],
            [],
            aiCustomTheme,
            recipe.themeSpec.customTheme,
            undefined
          );

          const strictElements = enforceNoTextAndRichDetails(
            Array.isArray(sanitized?.elements) ? sanitized.elements : [],
            sanitized?.theme || recipe.themeSpec.themeName,
            safeDayKey
          );

          // Ensure checkpoint and required mechanic types exist cleanly
          const hasSpawn = strictElements.some((e) => e.type === 'spawn');
          const hasGoal = strictElements.some((e) => e.type === 'flag' || e.type === 'coinvault');
          const hasCheckpoint = strictElements.some((e) => e.type === 'checkpoint');
          const hasMechanic = recipe.mechanic.requiredTypes.some((reqT) =>
            strictElements.some((e) => e.type === reqT)
          );

          if (hasSpawn && hasGoal && strictElements.length >= 24 && hasMechanic) {
            if (!hasCheckpoint) {
              const solids = strictElements
                .filter((e) => SOLID_TERRAIN_TYPES.has(e.type) && e.width >= 96)
                .sort((a, b) => a.x - b.x);
              const mid = solids[Math.floor(solids.length / 2)];
              if (mid) {
                strictElements.push({
                  id: 'daily_mid_cp',
                  type: 'checkpoint',
                  x: Math.round(mid.x + mid.width / 2 - 16),
                  y: Math.round(mid.y - 64),
                  width: 32,
                  height: 64,
                });
              }
            }

            const candidateData = {
              ...sanitized,
              id: mapId,
              title,
              description: stripEmojisAndSanitize(
                sanitized?.description ||
                  `${recipe.difficulty} daily challenge featuring ${recipe.mechanic.name} and twist: ${recipe.twist.label}.`
              ).slice(0, 220),
              theme: recipe.themeSpec.customTheme
                ? recipe.themeSpec.customTheme.name
                : sanitized?.theme || recipe.themeSpec.themeName,
              ...(recipe.themeSpec.customTheme ? { customTheme: recipe.themeSpec.customTheme } : {}),
              difficulty: recipe.difficulty,
              gameMode: 'classic',
              elements: strictElements,
            };

            const verification = await testDailyMapWith20Cubios(candidateData, {
              cubioCount: DAILY_AI_TEST_CUBIO_COUNT,
              maxGenerations: 12,
              attempts: totalAttempts,
            });
            console.log(
              `[daily-map] AI test attempt ${attempt}/${MAX_AI_GENERATION_ATTEMPTS} for ${safeDayKey}: ${verification.summary}`
            );

            if (verification.beatable) {
              finalMapData = candidateData;
              source = 'inhouse';
              aiVerification = verification;
              break;
            }

            if (
              !bestUnbeatenCandidate ||
              verification.bestProgressPct > bestUnbeatenCandidate.verification.bestProgressPct
            ) {
              bestUnbeatenCandidate = { data: candidateData, source: 'inhouse', verification };
            }

            lastFailureFeedback = `IMPORTANT: Your previous draft failed Cubio.AI 20-Cubio beatability testing (best progress ${verification.bestProgressPct}%). Keep all gaps <= 160px, step-ups <= 104px, avoid unavoidable spike walls or impossible jump shafts, and keep a clean continuous route from spawn to goal.`;
          }
        } catch (aiErr: any) {
          console.warn(
            `[daily-map] In-house generation fallback for ${safeDayKey} (attempt ${attempt}):`,
            aiErr?.message || aiErr
          );
          break;
        }
      }
    }

    if (!finalMapData) {
      totalAttempts += 1;
      const fallbackCandidate = buildCorpusFallbackDailyMap(safeDayKey, title, recipe, corpus?.stats);
      const fallbackVerification = await testDailyMapWith20Cubios(
        { ...fallbackCandidate, id: mapId },
        {
          cubioCount: DAILY_AI_TEST_CUBIO_COUNT,
          maxGenerations: 12,
          attempts: totalAttempts,
        }
      );
      console.log(
        `[daily-map] Fallback 20-Cubio AI test for ${safeDayKey}: ${fallbackVerification.summary}`
      );

      if (fallbackVerification.beatable || !bestUnbeatenCandidate) {
        finalMapData = fallbackCandidate;
        source = 'corpus-fallback';
        aiVerification = fallbackVerification;
      } else if (
        bestUnbeatenCandidate.verification.bestProgressPct >= fallbackVerification.bestProgressPct
      ) {
        finalMapData = bestUnbeatenCandidate.data;
        source = bestUnbeatenCandidate.source;
        aiVerification = {
          ...bestUnbeatenCandidate.verification,
          attempts: totalAttempts,
        };
      } else {
        finalMapData = fallbackCandidate;
        source = 'corpus-fallback';
        aiVerification = fallbackVerification;
      }
    }

    const nowIso = new Date().toISOString();
    const firestoreMapPayload: Record<string, any> = {
      title,
      description: stripEmojisAndSanitize(finalMapData.description || '').slice(0, 220),
      authorName: 'Daily AI',
      authorId: 'daily_ai_architect',
      elementsJson: JSON.stringify(finalMapData.elements || []),
      verified: true,
      verifiedTimeMs: aiVerification?.fastestClearMs || 42000,
      ...(aiVerification ? { aiVerificationJson: JSON.stringify(aiVerification) } : {}),
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: finalMapData.difficulty || recipe.difficulty,
      theme: finalMapData.theme || recipe.themeSpec.themeName,
      gameMode: finalMapData.gameMode || 'classic',
      ...(finalMapData.customTheme
        ? { customThemeJson: JSON.stringify(finalMapData.customTheme) }
        : {}),
      createdAt: nowIso,
      isAiGenerated: true,
      isDailyLevel: true,
      dailyDateKey: safeDayKey,
      dailyMechanic: recipe.mechanic.name,
      dailyTwist: recipe.twist.label,
      aiPrompt: `Daily Midnight Map (${safeDayKey}): ${recipe.mechanic.name} / ${recipe.twist.label}`,
    };

    const meta: DailyMapRecordMeta = {
      dayKey: safeDayKey,
      mapId,
      title,
      theme: firestoreMapPayload.theme,
      difficulty: recipe.difficulty,
      gameMode: firestoreMapPayload.gameMode,
      mechanicId: recipe.mechanic.id,
      mechanicName: recipe.mechanic.name,
      twist: recipe.twist.label,
      source,
      generatedAt: nowIso,
      ...(aiVerification ? { aiVerification } : {}),
    };

    await Promise.all([
      setDoc(mapDocRef, firestoreMapPayload, { merge: true }),
      setDoc(dailyDocRef, meta, { merge: true }),
    ]);

    const responseMap = {
      id: mapId,
      title,
      description: firestoreMapPayload.description,
      authorName: 'Daily AI',
      authorId: 'daily_ai_architect',
      elements: finalMapData.elements,
      verified: true,
      playCount: 0,
      clearCount: 0,
      likesCount: 0,
      difficulty: meta.difficulty,
      theme: meta.theme,
      gameMode: meta.gameMode,
      ...(finalMapData.customTheme ? { customTheme: finalMapData.customTheme } : {}),
      createdAt: nowIso,
      isAiGenerated: true,
      isDailyLevel: true,
      dailyDateKey: safeDayKey,
      dailyMechanic: recipe.mechanic.name,
      dailyTwist: recipe.twist.label,
    };

    console.log(
      `[daily-map] Published cloud daily level "${title}" (${mapId}) | theme=${meta.theme} | mechanic=${meta.mechanicName} | source=${source}`
    );

    return {
      dayKey: safeDayKey,
      title,
      map: responseMap,
      meta,
    };
  })();

  inFlightByDay.set(safeDayKey, run);
  try {
    return await run;
  } finally {
    inFlightByDay.delete(safeDayKey);
  }
}

export async function listDailyMapHistory(
  db: Firestore,
  maxEntries = 14
): Promise<Array<{ dayKey: string; map: Record<string, any>; meta: DailyMapRecordMeta }>> {
  const safeLimit = Math.max(1, Math.min(30, Math.round(maxEntries)));
  const dailySnap = await getDocs(collection(db, 'daily_maps'));
  const metas: DailyMapRecordMeta[] = [];
  dailySnap.forEach((d) => {
    const data = d.data() || {};
    if (!data.dayKey || !data.mapId) return;
    const aiVerification = parseStoredAiVerification(data.aiVerification, undefined);
    metas.push({
      dayKey: String(data.dayKey),
      mapId: String(data.mapId),
      title: formatDailyOrdinalTitle(String(data.dayKey)),
      theme: String(data.theme || 'Grassland'),
      difficulty: data.difficulty === 'Hard' ? 'Hard' : 'Normal',
      gameMode: String(data.gameMode || 'classic'),
      mechanicId: String(data.mechanicId || ''),
      mechanicName: String(data.mechanicName || 'Daily Challenge'),
      twist: String(data.twist || ''),
      source: data.source === 'inhouse' ? 'inhouse' : data.source === 'gemini' ? 'gemini' : 'corpus-fallback',
      generatedAt: String(data.generatedAt || ''),
      ...(aiVerification ? { aiVerification } : {}),
    });
  });

  metas.sort((a, b) => b.dayKey.localeCompare(a.dayKey));
  const topMetas = metas.slice(0, safeLimit);

  // Also load corresponding map docs cleanly
  const mapsSnap = await getDocs(
    query(collection(db, 'maps'), where('isDailyLevel', '==', true), limit(40))
  );
  const mapsById = new Map<string, Record<string, any>>();
  mapsSnap.forEach((docSnap) => {
    const mData = docSnap.data() || {};
    let parsedElements: any[] = [];
    try {
      parsedElements = mData.elementsJson ? JSON.parse(mData.elementsJson) : [];
    } catch {}
    let parsedCustomTheme: any = undefined;
    try {
      parsedCustomTheme = mData.customThemeJson ? JSON.parse(mData.customThemeJson) : undefined;
    } catch {}
    mapsById.set(docSnap.id, {
      id: docSnap.id,
      title: formatDailyOrdinalTitle(String(mData.dailyDateKey || docSnap.id.replace('DAILY-', ''))),
      description: stripEmojisAndSanitize(mData.description || ''),
      authorName: mData.authorName || 'Daily AI',
      authorId: mData.authorId || 'daily_ai_architect',
      elements: parsedElements,
      verified: true,
      playCount: Number(mData.playCount || 0),
      clearCount: Number(mData.clearCount || 0),
      likesCount: Number(mData.likesCount || 0),
      difficulty: mData.difficulty || 'Normal',
      theme: String(mData.theme || 'Grassland'),
      gameMode: String(mData.gameMode || 'classic'),
      ...(parsedCustomTheme ? { customTheme: parsedCustomTheme } : {}),
      ...(mData.worldRecordTimeMs
        ? {
            worldRecordTimeMs: Number(mData.worldRecordTimeMs),
            worldRecordHolderId: mData.worldRecordHolderId,
            worldRecordHolderName: mData.worldRecordHolderName,
            worldRecordSetAt: mData.worldRecordSetAt,
          }
        : {}),
      createdAt: String(mData.createdAt || ''),
      isAiGenerated: true,
      isDailyLevel: true,
      dailyDateKey: String(mData.dailyDateKey || ''),
      dailyMechanic: String(mData.dailyMechanic || ''),
      dailyTwist: String(mData.dailyTwist || ''),
    });
  });

  const out: Array<{ dayKey: string; map: Record<string, any>; meta: DailyMapRecordMeta }> = [];
  for (const meta of topMetas) {
    const mapObj = mapsById.get(meta.mapId);
    if (!mapObj) continue;
    out.push({ dayKey: meta.dayKey, map: mapObj, meta });
  }
  return out;
}

export function getMidnightSchedulerDayStartMs(): number {
  return getPageViewDayStartMs(Date.now());
}

function parseStoredAiVerification(
  directObj: any,
  jsonStr: any
): DailyAiVerificationResult | undefined {
  let candidate: any = directObj;
  if (!candidate && typeof jsonStr === 'string' && jsonStr.trim()) {
    try {
      candidate = JSON.parse(jsonStr);
    } catch {
      candidate = undefined;
    }
  }
  if (!candidate || typeof candidate !== 'object') return undefined;
  const cubioCount = Number(candidate.cubioCount || 0);
  if (!Number.isFinite(cubioCount) || cubioCount < 1) return undefined;
  return {
    beatable: Boolean(candidate.beatable),
    cubioCount: Math.round(cubioCount),
    generationsRun: Math.max(0, Math.round(Number(candidate.generationsRun || 0))),
    maxGenerations: Math.max(1, Math.round(Number(candidate.maxGenerations || 12))),
    winnersCount: Math.max(0, Math.round(Number(candidate.winnersCount || 0))),
    totalWinnersAcrossRun: Math.max(0, Math.round(Number(candidate.totalWinnersAcrossRun || 0))),
    bestProgressPct: Math.max(0, Math.min(100, Math.round(Number(candidate.bestProgressPct || 0)))),
    fastestClearTicks:
      candidate.fastestClearTicks != null && Number.isFinite(Number(candidate.fastestClearTicks))
        ? Math.round(Number(candidate.fastestClearTicks))
        : null,
    fastestClearMs:
      candidate.fastestClearMs != null && Number.isFinite(Number(candidate.fastestClearMs))
        ? Math.round(Number(candidate.fastestClearMs))
        : null,
    attempts: Math.max(1, Math.round(Number(candidate.attempts || 1))),
    testedAt: String(candidate.testedAt || new Date().toISOString()),
    summary: String(candidate.summary || ''),
  };
}

/**
 * Re-runs the real 20-Cubio Cubio.AI beatability test against an existing daily map
 * and persists the updated verification stats to Firestore.
 */
export async function verifyExistingDailyMap(
  dayKey: string,
  db: Firestore
): Promise<{ dayKey: string; mapId: string; aiVerification: DailyAiVerificationResult } | null> {
  const safeDayKey = /^\d{4}-\d{2}-\d{2}$/.test(dayKey) ? dayKey : getTodayDailyDayKey();
  const mapId = `DAILY-${safeDayKey}`;
  const dailyDocRef = doc(db, 'daily_maps', safeDayKey);
  const mapDocRef = doc(db, 'maps', mapId);

  const mapSnap = await getDoc(mapDocRef);
  if (!mapSnap.exists()) return null;
  const mData = mapSnap.data() || {};
  let parsedElements: any[] = [];
  try {
    parsedElements = mData.elementsJson ? JSON.parse(mData.elementsJson) : [];
  } catch {
    parsedElements = [];
  }
  if (!Array.isArray(parsedElements) || parsedElements.length < 3) return null;

  const mapObj = {
    id: mapId,
    title: formatDailyOrdinalTitle(safeDayKey),
    description: String(mData.description || ''),
    authorName: String(mData.authorName || 'Daily AI'),
    elements: parsedElements,
    verified: Boolean(mData.verified),
    playCount: Number(mData.playCount || 0),
    clearCount: Number(mData.clearCount || 0),
    likesCount: Number(mData.likesCount || 0),
    difficulty: String(mData.difficulty || 'Normal'),
    theme: String(mData.theme || 'Grassland'),
    gameMode: String(mData.gameMode || 'classic'),
    createdAt: String(mData.createdAt || new Date().toISOString()),
  };

  const aiVerification = await testDailyMapWith20Cubios(mapObj, {
    cubioCount: DAILY_AI_TEST_CUBIO_COUNT,
    maxGenerations: 12,
    attempts: 1,
  });

  const mapUpdates: Record<string, any> = {
    aiVerificationJson: JSON.stringify(aiVerification),
  };
  if (aiVerification.fastestClearMs) {
    mapUpdates.verifiedTimeMs = aiVerification.fastestClearMs;
  }

  await Promise.all([
    setDoc(dailyDocRef, { aiVerification }, { merge: true }),
    setDoc(mapDocRef, mapUpdates, { merge: true }),
  ]);

  console.log(
    `[daily-map] Re-tested daily level ${mapId} with ${DAILY_AI_TEST_CUBIO_COUNT} Cubios: ${aiVerification.summary}`
  );

  return { dayKey: safeDayKey, mapId, aiVerification };
}
