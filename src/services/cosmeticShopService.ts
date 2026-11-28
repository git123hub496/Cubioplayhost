import { EyeStyle, HatStyle, TrailStyle } from '../types';

export type ShopTier = 'daily' | 'threeday' | 'weekly';
export type ShopRarity = 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
export type ShopCosmeticKind = 'hat' | 'trail' | 'eye';

export interface ShopCosmeticItem {
  id: string;
  kind: ShopCosmeticKind;
  cosmeticKey: HatStyle | TrailStyle | EyeStyle;
  name: string;
  description: string;
  rarity: ShopRarity;
  tier: ShopTier;
  price: number;
  previewColor: string;
  accentColor: string;
}

export const SHOP_COSMETIC_CATALOG: ShopCosmeticItem[] = [
  // ======================== 1-DAY DAILY SHOWCASE POOL (16 UNIQUE ITEMS) ========================
  {
    id: 'shop_hat_frostcrown',
    kind: 'hat',
    cosmeticKey: 'frostcrown',
    name: 'Frost Crown',
    description: 'Crystalline winter sovereign crown with icy prism spires.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 950,
    previewColor: '#67e8f9',
    accentColor: '#e0f2fe',
  },
  {
    id: 'shop_hat_dragonhelm',
    kind: 'hat',
    cosmeticKey: 'dragonhelm',
    name: 'Dragon Crest Helm',
    description: 'Forged crimson-gold wyrm helm worn by elite champions.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 1100,
    previewColor: '#ef4444',
    accentColor: '#fbbf24',
  },
  {
    id: 'shop_hat_celestialcrown',
    kind: 'hat',
    cosmeticKey: 'celestialcrown',
    name: 'Celestial Eclipse Crown',
    description: 'Orbiting astral rings and radiant eclipse crest.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 1050,
    previewColor: '#818cf8',
    accentColor: '#fde047',
  },
  {
    id: 'shop_hat_voidhood',
    kind: 'hat',
    cosmeticKey: 'voidhood',
    name: 'Void Shadow Hood',
    description: 'Deep star-rift cowl lined with glowing violet runes.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 980,
    previewColor: '#312e81',
    accentColor: '#c084fc',
  },
  {
    id: 'shop_hat_phoenixplume',
    kind: 'hat',
    cosmeticKey: 'phoenixplume',
    name: 'Phoenix Plume',
    description: 'Blazing solar crest feathers radiating ember light.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 850,
    previewColor: '#f97316',
    accentColor: '#fde047',
  },
  {
    id: 'shop_hat_diamondhelm',
    kind: 'hat',
    cosmeticKey: 'diamondhelm',
    name: 'Diamond Glass Helm',
    description: 'Faceted translucent crystal helmet gleaming in motion.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 820,
    previewColor: '#38bdf8',
    accentColor: '#bae6fd',
  },
  {
    id: 'shop_hat_steampunk',
    kind: 'hat',
    cosmeticKey: 'steampunk',
    name: 'Clockwork Top Hat',
    description: 'Brass gears and tinted explorer goggles perched on felt.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 790,
    previewColor: '#92400e',
    accentColor: '#fbbf24',
  },
  {
    id: 'shop_hat_stormhelm',
    kind: 'hat',
    cosmeticKey: 'stormhelm',
    name: 'Tempest Winged Helm',
    description: 'Aerodynamic sky-steel helmet with lightning wings.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 860,
    previewColor: '#0284c7',
    accentColor: '#facc15',
  },
  {
    id: 'shop_trail_cosmic',
    kind: 'trail',
    cosmeticKey: 'cosmic',
    name: 'Cosmic Rift Trail',
    description: 'Swirling nebula stardust and violet warp orbs behind every dash.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 900,
    previewColor: '#a855f7',
    accentColor: '#38bdf8',
  },
  {
    id: 'shop_trail_solarflare',
    kind: 'trail',
    cosmeticKey: 'solarflare',
    name: 'Solar Flare Trail',
    description: 'Blazing sun-corona rings and golden plasma arcs.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 940,
    previewColor: '#f97316',
    accentColor: '#fef08a',
  },
  {
    id: 'shop_trail_voidmist',
    kind: 'trail',
    cosmeticKey: 'voidmist',
    name: 'Void Mist Trail',
    description: 'Twilight nebula wisps drifting cleanly through midair.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 920,
    previewColor: '#4c1d95',
    accentColor: '#e879f9',
  },
  {
    id: 'shop_trail_aurora',
    kind: 'trail',
    cosmeticKey: 'aurora',
    name: 'Aurora Ribbon Trail',
    description: 'Shimmering polar emerald and cyan northern-lights wake.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 780,
    previewColor: '#2dd4bf',
    accentColor: '#818cf8',
  },
  {
    id: 'shop_trail_prism',
    kind: 'trail',
    cosmeticKey: 'prism',
    name: 'Prism Glass Trail',
    description: 'Refracted spectral diamonds trailing every leap.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 810,
    previewColor: '#f472b6',
    accentColor: '#38bdf8',
  },
  {
    id: 'shop_eye_laser',
    kind: 'eye',
    cosmeticKey: 'laser',
    name: 'Laser Beam Visor',
    description: 'High-energy crimson optical scanner glowing through dark glass.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 960,
    previewColor: '#ef4444',
    accentColor: '#fca5a5',
  },
  {
    id: 'shop_eye_galaxy',
    kind: 'eye',
    cosmeticKey: 'galaxy',
    name: 'Nebula Galaxy Eyes',
    description: 'Deep cosmic irises shimmering with miniature starlight.',
    rarity: 'Mythic',
    tier: 'daily',
    price: 990,
    previewColor: '#7c3aed',
    accentColor: '#fde047',
  },
  {
    id: 'shop_eye_flameeyes',
    kind: 'eye',
    cosmeticKey: 'flameeyes',
    name: 'Ember Glow Eyes',
    description: 'Fierce molten-amber eyes burning with steady heat.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 740,
    previewColor: '#f97316',
    accentColor: '#fef08a',
  },
  {
    id: 'shop_eye_lightningeyes',
    kind: 'eye',
    cosmeticKey: 'lightningeyes',
    name: 'Storm Bolt Eyes',
    description: 'Charged electric cyan irises crackling with voltage.',
    rarity: 'Legendary',
    tier: 'daily',
    price: 760,
    previewColor: '#06b6d4',
    accentColor: '#fde047',
  },

  // ======================== 3-DAY ROTATION POOL (15 UNIQUE ITEMS) ========================
  {
    id: 'shop_hat_angelwings',
    kind: 'hat',
    cosmeticKey: 'angelwings',
    name: 'Seraph Wing Band',
    description: 'Twin feathered sky wings framing a luminous gold crest.',
    rarity: 'Legendary',
    tier: 'threeday',
    price: 640,
    previewColor: '#f8fafc',
    accentColor: '#fbbf24',
  },
  {
    id: 'shop_hat_neonvisor',
    kind: 'hat',
    cosmeticKey: 'neonvisor',
    name: 'Neon Cyber Visor',
    description: 'Sleek tinted glass visor with glowing cyan edge optics.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 420,
    previewColor: '#22d3ee',
    accentColor: '#0f172a',
  },
  {
    id: 'shop_hat_samurai',
    kind: 'hat',
    cosmeticKey: 'samurai',
    name: 'Shogun Kabuto',
    description: 'Lacquered armor crest with twin golden crescent horns.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 460,
    previewColor: '#dc2626',
    accentColor: '#facc15',
  },
  {
    id: 'shop_hat_pirate',
    kind: 'hat',
    cosmeticKey: 'pirate',
    name: 'Pirate Captain Tricorne',
    description: 'Sea-rover hat trimmed in gold bullion for treasure hunters.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 380,
    previewColor: '#78350f',
    accentColor: '#fbbf24',
  },
  {
    id: 'shop_hat_cyberhelm',
    kind: 'hat',
    cosmeticKey: 'cyberhelm',
    name: 'Mech Core Helmet',
    description: 'Armored synth helmet with a pulsing emerald power visor.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 490,
    previewColor: '#334155',
    accentColor: '#34d399',
  },
  {
    id: 'shop_hat_jester',
    kind: 'hat',
    cosmeticKey: 'jester',
    name: 'Prism Jester Cap',
    description: 'Two-tone festival bells built for acrobatic runs.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 410,
    previewColor: '#a855f7',
    accentColor: '#facc15',
  },
  {
    id: 'shop_trail_frostfire',
    kind: 'trail',
    cosmeticKey: 'frostfire',
    name: 'Frostfire Dual Trail',
    description: 'Alternating glacier ice and blazing ember sparks.',
    rarity: 'Legendary',
    tier: 'threeday',
    price: 620,
    previewColor: '#38bdf8',
    accentColor: '#f97316',
  },
  {
    id: 'shop_trail_plasma',
    kind: 'trail',
    cosmeticKey: 'plasma',
    name: 'Plasma Surge Trail',
    description: 'Electric magenta-cyan energy spheres trailing your leaps.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 400,
    previewColor: '#ec4899',
    accentColor: '#22d3ee',
  },
  {
    id: 'shop_trail_toxic',
    kind: 'trail',
    cosmeticKey: 'toxic',
    name: 'Neon Acid Trail',
    description: 'Luminous lime bubbles and bio-glow droplets behind you.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 390,
    previewColor: '#84cc16',
    accentColor: '#bef264',
  },
  {
    id: 'shop_trail_glacier',
    kind: 'trail',
    cosmeticKey: 'glacier',
    name: 'Glacier Shard Trail',
    description: 'Crisp frosted ice crystals drifting smoothly through the air.',
    rarity: 'Rare',
    tier: 'threeday',
    price: 340,
    previewColor: '#93c5fd',
    accentColor: '#f0f9ff',
  },
  {
    id: 'shop_trail_emerald',
    kind: 'trail',
    cosmeticKey: 'emerald',
    name: 'Emerald Pulse Trail',
    description: 'Luminous jade shards that shimmer cleanly behind you.',
    rarity: 'Rare',
    tier: 'threeday',
    price: 320,
    previewColor: '#10b981',
    accentColor: '#a7f3d0',
  },
  {
    id: 'shop_eye_goldeneyes',
    kind: 'eye',
    cosmeticKey: 'goldeneyes',
    name: 'Midas Gold Eyes',
    description: 'Polished bullion irises with brilliant starburst glint.',
    rarity: 'Legendary',
    tier: 'threeday',
    price: 580,
    previewColor: '#eab308',
    accentColor: '#fef9c3',
  },
  {
    id: 'shop_eye_cyberlens',
    kind: 'eye',
    cosmeticKey: 'cyberlens',
    name: 'Cyber Target Lens',
    description: 'Precision optical crosshair monocle paired with a sleek smirk.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 370,
    previewColor: '#06b6d4',
    accentColor: '#f43f5e',
  },
  {
    id: 'shop_eye_hypno',
    kind: 'eye',
    cosmeticKey: 'hypno',
    name: 'Hypno Spiral Eyes',
    description: 'Mesmerizing violet-and-gold optical rings.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 410,
    previewColor: '#9333ea',
    accentColor: '#fde047',
  },
  {
    id: 'shop_eye_emeraldgaze',
    kind: 'eye',
    cosmeticKey: 'emeraldgaze',
    name: 'Jade Mystic Eyes',
    description: 'Bright jewel-cut emerald irises with sharp focus.',
    rarity: 'Epic',
    tier: 'threeday',
    price: 360,
    previewColor: '#10b981',
    accentColor: '#a7f3d0',
  },

  // ======================== 7-DAY WEEKLY VAULT POOL (16 UNIQUE ITEMS) ========================
  {
    id: 'shop_hat_obsidianhorn',
    kind: 'hat',
    cosmeticKey: 'obsidianhorn',
    name: 'Obsidian Horns',
    description: 'Volcanic dark-glass horns with subtle amber core glow.',
    rarity: 'Epic',
    tier: 'weekly',
    price: 300,
    previewColor: '#334155',
    accentColor: '#f59e0b',
  },
  {
    id: 'shop_hat_starlight',
    kind: 'hat',
    cosmeticKey: 'starlight',
    name: 'Starlight Diadem',
    description: 'Floating celestial halo set with twin golden star points.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 240,
    previewColor: '#fde047',
    accentColor: '#60a5fa',
  },
  {
    id: 'shop_hat_holocap',
    kind: 'hat',
    cosmeticKey: 'holocap',
    name: 'Holo Glass Cap',
    description: 'Translucent iridescent street cap built for workshop runs.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 190,
    previewColor: '#818cf8',
    accentColor: '#f472b6',
  },
  {
    id: 'shop_hat_royalberet',
    kind: 'hat',
    cosmeticKey: 'royalberet',
    name: 'Velvet Royal Beret',
    description: 'Plush crimson artist beret pinned with a golden crest.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 210,
    previewColor: '#be123c',
    accentColor: '#fde047',
  },
  {
    id: 'shop_hat_flowerwreath',
    kind: 'hat',
    cosmeticKey: 'flowerwreath',
    name: 'Blossom Crown',
    description: 'Woven meadow vines blooming with pastel petals.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 230,
    previewColor: '#f472b6',
    accentColor: '#4ade80',
  },
  {
    id: 'shop_hat_chefhat',
    kind: 'hat',
    cosmeticKey: 'chefhat',
    name: 'Master Baker Toque',
    description: 'Crisp tall kitchen hat for speedrunners who cook.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 180,
    previewColor: '#f8fafc',
    accentColor: '#94a3b8',
  },
  {
    id: 'shop_trail_golden',
    kind: 'trail',
    cosmeticKey: 'golden',
    name: 'Gilded Bullion Trail',
    description: 'Gleaming gold flakes shimmering behind every jump.',
    rarity: 'Epic',
    tier: 'weekly',
    price: 310,
    previewColor: '#f59e0b',
    accentColor: '#fef08a',
  },
  {
    id: 'shop_trail_shadowstep',
    kind: 'trail',
    cosmeticKey: 'shadowstep',
    name: 'Shadow Echo Trail',
    description: 'Smoky slate-violet afterimages trailing high-speed dashes.',
    rarity: 'Epic',
    tier: 'weekly',
    price: 290,
    previewColor: '#475569',
    accentColor: '#a855f7',
  },
  {
    id: 'shop_trail_stardust',
    kind: 'trail',
    cosmeticKey: 'stardust',
    name: 'Stardust Drift Trail',
    description: 'Warm golden sparkles spinning gently along your jump arc.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 220,
    previewColor: '#fbbf24',
    accentColor: '#fef08a',
  },
  {
    id: 'shop_trail_crimson',
    kind: 'trail',
    cosmeticKey: 'crimson',
    name: 'Crimson Flash Trail',
    description: 'Sharp ruby kinetic streaks highlighting high-speed runs.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 210,
    previewColor: '#f43f5e',
    accentColor: '#fda4af',
  },
  {
    id: 'shop_trail_cybergrid',
    kind: 'trail',
    cosmeticKey: 'cybergrid',
    name: 'Cyber Grid Trail',
    description: 'Holographic cyan pixel squares fading cleanly behind you.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 260,
    previewColor: '#06b6d4',
    accentColor: '#a5f3fc',
  },
  {
    id: 'shop_trail_petal',
    kind: 'trail',
    cosmeticKey: 'petal',
    name: 'Blossom Petal Trail',
    description: 'Soft cherry-blossom petals floating behind every step.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 230,
    previewColor: '#fb7185',
    accentColor: '#fbcfe8',
  },
  {
    id: 'shop_eye_mask',
    kind: 'eye',
    cosmeticKey: 'mask',
    name: 'Midnight Domino Mask',
    description: 'Stealthy masquerade eye mask with sharp white highlights.',
    rarity: 'Epic',
    tier: 'weekly',
    price: 280,
    previewColor: '#1e293b',
    accentColor: '#38bdf8',
  },
  {
    id: 'shop_eye_iceeyes',
    kind: 'eye',
    cosmeticKey: 'iceeyes',
    name: 'Frost Crystal Eyes',
    description: 'Cool glacial-blue irises with crisp crystalline shine.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 240,
    previewColor: '#38bdf8',
    accentColor: '#e0f2fe',
  },
  {
    id: 'shop_eye_pixel',
    kind: 'eye',
    cosmeticKey: 'pixel',
    name: 'Retro Pixel Eyes',
    description: '8-bit arcade block eyes for classic platformer charm.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 200,
    previewColor: '#1e293b',
    accentColor: '#4ade80',
  },
  {
    id: 'shop_eye_sleepyblush',
    kind: 'eye',
    cosmeticKey: 'sleepyblush',
    name: 'Cozy Cloud Eyes',
    description: 'Dreamy relaxed eyes with warm rosy cheek glow.',
    rarity: 'Rare',
    tier: 'weekly',
    price: 190,
    previewColor: '#fb7185',
    accentColor: '#fde68a',
  },
];

export const ALL_SHOP_HAT_KEYS: HatStyle[] = Array.from(
  new Set(
    SHOP_COSMETIC_CATALOG.filter((item) => item.kind === 'hat').map(
      (item) => item.cosmeticKey as HatStyle
    )
  )
);

export const ALL_SHOP_TRAIL_KEYS: TrailStyle[] = Array.from(
  new Set(
    SHOP_COSMETIC_CATALOG.filter((item) => item.kind === 'trail').map(
      (item) => item.cosmeticKey as TrailStyle
    )
  )
);

export const ALL_SHOP_EYE_KEYS: EyeStyle[] = Array.from(
  new Set(
    SHOP_COSMETIC_CATALOG.filter((item) => item.kind === 'eye').map(
      (item) => item.cosmeticKey as EyeStyle
    )
  )
);

export function getShopItemById(id: string): ShopCosmeticItem | undefined {
  return SHOP_COSMETIC_CATALOG.find((item) => item.id === id);
}

export function getShopCosmeticByKey(
  kind: ShopCosmeticKind,
  key: string
): ShopCosmeticItem | undefined {
  return SHOP_COSMETIC_CATALOG.find(
    (item) => item.kind === kind && item.cosmeticKey === key
  );
}

export function isShopExclusiveCosmetic(kind: ShopCosmeticKind, key: string): boolean {
  return SHOP_COSMETIC_CATALOG.some(
    (item) => item.kind === kind && item.cosmeticKey === key
  );
}

function getLocalDayIndex(now = new Date()): number {
  const localMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor(
    Date.UTC(localMidnight.getFullYear(), localMidnight.getMonth(), localMidnight.getDate()) /
      86400000
  );
}

/** Next local 12:00 AM (midnight) */
export function getDailyResetMs(now = new Date()): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - now.getTime());
}

/** Every 3 local calendar days at 12:00 AM */
export function getThreeDayPeriodIndex(now = new Date()): number {
  return Math.floor(getLocalDayIndex(now) / 3);
}

export function getThreeDayResetMs(now = new Date()): number {
  const dayIdx = getLocalDayIndex(now);
  const daysIntoCycle = ((dayIdx % 3) + 3) % 3;
  const daysRemaining = 3 - daysIntoCycle;
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysRemaining,
    0,
    0,
    0,
    0
  );
  return Math.max(0, next.getTime() - now.getTime());
}

/**
 * 7-day weekly cycle resetting once a week on Sunday night at midnight (Sunday 24:00 -> Monday 00:00).
 */
export function getWeeklyPeriodIndex(now = new Date()): number {
  const dayIdx = getLocalDayIndex(now);
  const dow = now.getDay();
  const daysSinceMonday = (dow + 6) % 7;
  const mondayDayIdx = dayIdx - daysSinceMonday;
  return Math.floor(mondayDayIdx / 7);
}

export function getWeeklyResetMs(now = new Date()): number {
  const dow = now.getDay();
  const daysUntilEndOfSunday = dow === 0 ? 1 : 8 - dow;
  const nextSundayMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysUntilEndOfSunday,
    0,
    0,
    0,
    0
  );
  return Math.max(0, nextSundayMidnight.getTime() - now.getTime());
}

function resolveShopPlayerKey(playerKeyOverride?: string): string {
  const explicit = (playerKeyOverride || '').trim();
  if (explicit) return explicit.toLowerCase();
  try {
    const rawAuth = localStorage.getItem('cag_account_auth');
    if (rawAuth) {
      const parsedAuth = JSON.parse(rawAuth);
      if (parsedAuth?.profileId) return String(parsedAuth.profileId).trim().toLowerCase();
      if (parsedAuth?.username) return String(parsedAuth.username).trim().toLowerCase();
    }
  } catch {}
  try {
    const rawProfile = localStorage.getItem('cag_player_profile');
    if (rawProfile) {
      const parsed = JSON.parse(rawProfile);
      if (parsed?.id) return String(parsed.id).trim().toLowerCase();
      if (parsed?.name) return String(parsed.name).trim().toLowerCase();
    }
  } catch {}
  try {
    const partyId = localStorage.getItem('cag_party_player_id');
    if (partyId) return partyId.trim().toLowerCase();
    const creatorId = localStorage.getItem('cag_my_creator_id');
    if (creatorId) return creatorId.trim().toLowerCase();
  } catch {}
  return 'default_player';
}

function hashString32(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function deterministicPickForSeed<T>(pool: T[], count: number, seedKey: string): T[] {
  if (pool.length <= count) return [...pool];
  const copy = [...pool];
  const rng = mulberry32(hashString32(seedKey));
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy.slice(0, count);
}

export interface RotatingShopShelves {
  daily: ShopCosmeticItem[];
  threeday: ShopCosmeticItem[];
  weekly: ShopCosmeticItem[];
  dailyResetMs: number;
  threeDayResetMs: number;
  weeklyResetMs: number;
}

export function getRotatingShopShelves(
  now = new Date(),
  playerKeyOverride?: string
): RotatingShopShelves {
  const playerKey = resolveShopPlayerKey(playerKeyOverride);
  const dailyPool = SHOP_COSMETIC_CATALOG.filter((i) => i.tier === 'daily');
  const threeDayPool = SHOP_COSMETIC_CATALOG.filter((i) => i.tier === 'threeday');
  const weeklyPool = SHOP_COSMETIC_CATALOG.filter((i) => i.tier === 'weekly');

  const dayIdx = getLocalDayIndex(now);
  const threeDayIdx = getThreeDayPeriodIndex(now);
  const weekIdx = getWeeklyPeriodIndex(now);

  return {
    daily: deterministicPickForSeed(dailyPool, 10, `${playerKey}|daily|${dayIdx}`),
    threeday: deterministicPickForSeed(threeDayPool, 8, `${playerKey}|threeday|${threeDayIdx}`),
    weekly: deterministicPickForSeed(weeklyPool, 10, `${playerKey}|weekly|${weekIdx}`),
    dailyResetMs: getDailyResetMs(now),
    threeDayResetMs: getThreeDayResetMs(now),
    weeklyResetMs: getWeeklyResetMs(now),
  };
}

export function formatShopCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}
