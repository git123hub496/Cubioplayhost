import { censorMapTitleForDisplay } from '../src/services/profanityFilter.ts';

export interface CorpusMapInput {
  id: string;
  title: string;
  description: string;
  theme: string;
  difficulty: string;
  gameMode?: string;
  verified: boolean;
  isAiGenerated: boolean;
  playCount: number;
  clearCount: number;
  likesCount: number;
  createdAt: string;
  elements: Array<Record<string, any>>;
  span: number;
  source?: 'cloud' | 'storage';
}

export interface CorpusUserSummary {
  usersAnalyzed: number;
  profilesCount: number;
  accountsCount: number;
  publicUsersCount: number;
  totalClears: number;
  totalMapsCreated: number;
  totalAddonsCreated: number;
  totalPartiesPlayed: number;
  topCreators: Array<{
    name: string;
    mapsCreated: number;
    mapsCleared: number;
  }>;
}

export interface StorageLocalMapSummary {
  id?: string;
  title?: string;
  theme?: string;
  difficulty?: string;
  gameMode?: string;
  elements?: Array<Record<string, any>>;
}

export interface StorageTrainingContext {
  localMapsCount: number;
  localMaps: StorageLocalMapSummary[];
  localWorldsCount: number;
  localWorldThemes: string[];
  localAddonsCount: number;
  localPluginsCount: number;
  installedPluginsCount: number;
  preferredDifficulty?: string;
  preferredLength?: string;
  preferredThemes?: string[];
  preferredStyles?: string[];
  storageKeysCount: number;
  storageBytes: number;
  updatedAt?: string;
}

export interface LearnedMotifSegment {
  id: string;
  category: 'gap' | 'climb' | 'hazard' | 'puzzle' | 'coins' | 'enemy' | 'portal';
  theme: string;
  difficulty: string;
  score: number;
  source: 'cloud' | 'storage';
  sourceTitle: string;
  spanPx: number;
  elements: Array<Record<string, any>>;
}

export interface InHouseTrainingStats {
  modelName: string;
  engineType: 'in-house';
  trainedSources: ['maps', 'users', 'storage'];
  totalMapsCount: number;
  cloudMapsCount: number;
  localStorageMapsCount: number;
  verifiedMapsCount: number;
  humanVerifiedCount: number;
  usersAnalyzedCount: number;
  publicUsersCount: number;
  totalUserClears: number;
  totalUserMapsCreated: number;
  localWorldsCount: number;
  localAddonsCount: number;
  localPluginsCount: number;
  storageKeysCount: number;
  storageBytes: number;
  motifsLearnedCount: number;
  transitionsLearnedCount: number;
  avgElementCount: number;
  avgSpanPx: number;
  checkpointRatePct: number;
  themeCounts: Record<string, number>;
  topElements: Array<{ type: string; count: number }>;
  sampleMapTitles: string[];
  preferredThemes: string[];
  preferredDifficulty: string;
  updatedAt: string;
}

export interface TrainedCorpusModel {
  maps: CorpusMapInput[];
  users: CorpusUserSummary;
  storage: StorageTrainingContext;
  motifs: LearnedMotifSegment[];
  transitions: Record<string, Array<{ type: string; weight: number }>>;
  themeMechanicAffinity: Record<string, Record<string, number>>;
  stats: InHouseTrainingStats;
  fetchedAt: number;
}

export interface AddonElementSpec {
  id: string;
  name: string;
  desc?: string;
  behavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  defaultW: number;
  defaultH: number;
}

export interface SelectedAddonSpec {
  id: string;
  title: string;
  elements: AddonElementSpec[];
}

function stripEmojisLocal(str: string): string {
  return String(str || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function snap16(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.round(v / 16) * 16;
}

function clampNum(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.max(min, Math.min(max, v));
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seedStr: string): () => number {
  let s = hashSeed(seedStr) || 1337;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function normalizeStorageTrainingContext(raw: any): StorageTrainingContext {
  const empty: StorageTrainingContext = {
    localMapsCount: 0,
    localMaps: [],
    localWorldsCount: 0,
    localWorldThemes: [],
    localAddonsCount: 0,
    localPluginsCount: 0,
    installedPluginsCount: 0,
    preferredDifficulty: 'Normal',
    preferredLength: 'medium',
    preferredThemes: [],
    preferredStyles: [],
    storageKeysCount: 0,
    storageBytes: 0,
    updatedAt: new Date().toISOString(),
  };
  if (!raw || typeof raw !== 'object') return empty;

  const localMaps: StorageLocalMapSummary[] = Array.isArray(raw.localMaps)
    ? raw.localMaps
        .slice(0, 16)
        .filter((m: any) => m && typeof m === 'object' && Array.isArray(m.elements))
        .map((m: any) => ({
          id: typeof m.id === 'string' ? m.id.slice(0, 80) : undefined,
          title: stripEmojisLocal(String(m.title || 'Local Map')).slice(0, 50),
          theme: stripEmojisLocal(String(m.theme || 'Grassland')).slice(0, 32),
          difficulty: String(m.difficulty || 'Normal'),
          gameMode: String(m.gameMode || 'classic'),
          elements: m.elements
            .slice(0, 120)
            .filter((e: any) => e && typeof e.type === 'string')
            .map((e: any) => ({
              type: String(e.type).slice(0, 36),
              x: Math.round(Number(e.x || 0)),
              y: Math.round(Number(e.y || 0)),
              width: Math.round(Number(e.width || 32)),
              height: Math.round(Number(e.height || 32)),
              ...(e.spikeDir ? { spikeDir: String(e.spikeDir) } : {}),
              ...(e.portalChannel ? { portalChannel: String(e.portalChannel) } : {}),
              ...(e.moveAxis ? { moveAxis: String(e.moveAxis) } : {}),
              ...(e.moveRange ? { moveRange: Number(e.moveRange) } : {}),
              ...(e.moveSpeed ? { moveSpeed: Number(e.moveSpeed) } : {}),
              ...(e.keyColor ? { keyColor: String(e.keyColor) } : {}),
            })),
        }))
    : [];

  return {
    localMapsCount: Math.max(localMaps.length, clampNum(Number(raw.localMapsCount || 0), 0, 500)),
    localMaps,
    localWorldsCount: clampNum(Number(raw.localWorldsCount || 0), 0, 200),
    localWorldThemes: Array.isArray(raw.localWorldThemes)
      ? raw.localWorldThemes.map((t: any) => stripEmojisLocal(String(t || '')).slice(0, 32)).filter(Boolean).slice(0, 12)
      : [],
    localAddonsCount: clampNum(Number(raw.localAddonsCount || 0), 0, 200),
    localPluginsCount: clampNum(Number(raw.localPluginsCount || 0), 0, 200),
    installedPluginsCount: clampNum(Number(raw.installedPluginsCount || 0), 0, 200),
    preferredDifficulty:
      ['Easy', 'Normal', 'Hard', 'Insane'].includes(String(raw.preferredDifficulty || ''))
        ? String(raw.preferredDifficulty)
        : 'Normal',
    preferredLength:
      ['short', 'medium', 'long'].includes(String(raw.preferredLength || ''))
        ? String(raw.preferredLength)
        : 'medium',
    preferredThemes: Array.isArray(raw.preferredThemes)
      ? raw.preferredThemes.map((t: any) => stripEmojisLocal(String(t || '')).slice(0, 32)).filter(Boolean).slice(0, 8)
      : [],
    preferredStyles: Array.isArray(raw.preferredStyles)
      ? raw.preferredStyles.map((s: any) => stripEmojisLocal(String(s || '')).slice(0, 24)).filter(Boolean).slice(0, 6)
      : [],
    storageKeysCount: clampNum(Number(raw.storageKeysCount || 0), 0, 1000),
    storageBytes: clampNum(Number(raw.storageBytes || 0), 0, 50_000_000),
    updatedAt: new Date().toISOString(),
  };
}

const SOLID_FOR_MOTIF = new Set([
  'grass', 'ground', 'ice', 'slime', 'metal', 'brick', 'wood', 'stone',
  'girder', 'scaffold', 'glassblock', 'conveyor', 'beatblock', 'platform',
  'movingplatform', 'fallingplatform', 'crumble', 'gravitypipe', 'trapdoor',
  'bridgeblock', 'haybale', 'bouncewall',
]);

function extractMotifsFromMap(map: CorpusMapInput): LearnedMotifSegment[] {
  const els = (map.elements || [])
    .filter((e) => e && typeof e.type === 'string' && e.type !== 'spawn' && e.type !== 'flag' && e.type !== 'coinvault')
    .slice()
    .sort((a, b) => Number(a.x || 0) - Number(b.x || 0));

  if (els.length < 4) return [];

  const solids = els.filter((e) => SOLID_FOR_MOTIF.has(e.type) && Number(e.width || 0) >= 48);
  if (solids.length < 2) return [];

  const scoreBase =
    (map.verified ? 8 : 2) +
    (!map.isAiGenerated ? 6 : 1) +
    (map.source === 'storage' ? 4 : 0) +
    Math.min(10, Math.round(map.likesCount * 2 + map.clearCount * 0.4 + map.playCount * 0.05));

  const out: LearnedMotifSegment[] = [];
  const step = Math.max(1, Math.floor(solids.length / 4));

  for (let i = 0; i < solids.length - 1 && out.length < 3; i += step) {
    const first = solids[i];
    const windowRight = Number(first.x || 0) + 480;
    const baseX = Number(first.x || 0);
    const baseY = Number(first.y || 384);

    const segmentEls = els.filter((e) => {
      const ex = Number(e.x || 0);
      const ey = Number(e.y || 0);
      return ex >= baseX - 16 && ex <= windowRight && Math.abs(ey - baseY) <= 280;
    });

    if (segmentEls.length < 3 || segmentEls.length > 16) continue;
    const segSolids = segmentEls.filter((e) => SOLID_FOR_MOTIF.has(e.type));
    if (segSolids.length < 2) continue;

    let maxRight = 0;
    const normalized = segmentEls.map((e) => {
      const rx = snap16(Number(e.x || 0) - baseX);
      const ry = snap16(Number(e.y || 0) - baseY);
      const rw = Math.max(16, Math.round(Number(e.width || 32)));
      const rh = Math.max(16, Math.round(Number(e.height || 32)));
      maxRight = Math.max(maxRight, rx + rw);
      const copy: Record<string, any> = {
        type: String(e.type),
        dx: rx,
        dy: ry,
        width: rw,
        height: rh,
      };
      if (e.spikeDir) copy.spikeDir = e.spikeDir;
      if (e.moveAxis) copy.moveAxis = e.moveAxis;
      if (e.moveRange) copy.moveRange = e.moveRange;
      if (e.moveSpeed) copy.moveSpeed = e.moveSpeed;
      if (e.moving) copy.moving = true;
      if (e.boostDir) copy.boostDir = e.boostDir;
      if (e.keyColor) copy.keyColor = e.keyColor;
      if (e.beatColor) copy.beatColor = e.beatColor;
      return copy;
    });

    const spanPx = clampNum(snap16(maxRight), 192, 544);
    const hasPortal = normalized.some((e) => e.type === 'portal');
    const hasPuzzle = normalized.some((e) =>
      ['key', 'lockeddoor', 'switchblock', 'bridgeblock', 'crate', 'gravityflip'].includes(e.type)
    );
    const hasEnemy = normalized.some((e) =>
      ['chaser', 'hopper', 'flyer', 'turret', 'spikeball', 'boss'].includes(e.type)
    );
    const hasClimb = normalized.some((e) => Number(e.dy || 0) <= -80 || e.type === 'spring' || e.type === 'windfan');
    const hasHazard = normalized.some((e) => ['spike', 'lava', 'sawblade', 'blackhole'].includes(e.type));

    const category: LearnedMotifSegment['category'] = hasPortal
      ? 'portal'
      : hasPuzzle
      ? 'puzzle'
      : hasEnemy
      ? 'enemy'
      : hasClimb
      ? 'climb'
      : hasHazard
      ? 'hazard'
      : normalized.some((e) => e.type === 'coin' || e.type === 'starcoin')
      ? 'coins'
      : 'gap';

    out.push({
      id: `${map.id}_seg_${i}`,
      category,
      theme: map.theme || 'Grassland',
      difficulty: map.difficulty || 'Normal',
      score: scoreBase,
      source: map.source || 'cloud',
      sourceTitle: map.title || 'Map',
      spanPx,
      elements: normalized,
    });
  }

  return out;
}

export function trainInHouseModel(
  cloudMaps: CorpusMapInput[],
  users: CorpusUserSummary,
  rawStorageContext?: StorageTrainingContext
): TrainedCorpusModel {
  const storage = normalizeStorageTrainingContext(rawStorageContext);

  const storageMaps: CorpusMapInput[] = storage.localMaps
    .filter((m) => Array.isArray(m.elements) && m.elements.length >= 3)
    .map((m, idx) => {
      const els = m.elements || [];
      const spawn = els.find((e) => e.type === 'spawn');
      const flag = els.find((e) => e.type === 'flag' || e.type === 'coinvault');
      const span = spawn && flag ? Math.abs(Math.round(Number(flag.x || 0) - Number(spawn.x || 0))) : 800;
      return {
        id: String(m.id || `storage_map_${idx}`),
        title: m.title || `Local Map ${idx + 1}`,
        description: '',
        theme: m.theme || 'Grassland',
        difficulty: m.difficulty || 'Normal',
        gameMode: m.gameMode || 'classic',
        verified: true,
        isAiGenerated: false,
        playCount: 5,
        clearCount: 3,
        likesCount: 2,
        createdAt: new Date().toISOString(),
        elements: els,
        span,
        source: 'storage' as const,
      };
    });

  const combinedMapMap = new Map<string, CorpusMapInput>();
  for (const cm of cloudMaps) {
    combinedMapMap.set(cm.id, { ...cm, source: 'cloud' });
  }
  for (const sm of storageMaps) {
    if (!combinedMapMap.has(sm.id)) {
      combinedMapMap.set(sm.id, sm);
    }
  }
  const allMaps = Array.from(combinedMapMap.values());

  const themeCounts: Record<string, number> = {};
  const elementFreq = new Map<string, number>();
  const transitionCounts = new Map<string, Map<string, number>>();
  const themeMechanicAffinity: Record<string, Record<string, number>> = {};
  const motifs: LearnedMotifSegment[] = [];

  let verifiedMapsCount = 0;
  let humanVerifiedCount = 0;
  let elementCountSum = 0;
  let spanSum = 0;
  let spanCount = 0;
  let checkpointMaps = 0;

  for (const m of allMaps) {
    const theme = String(m.theme || 'Grassland');
    themeCounts[theme] = (themeCounts[theme] || 0) + 1;
    if (!themeMechanicAffinity[theme]) themeMechanicAffinity[theme] = {};

    if (m.verified) verifiedMapsCount++;
    if (m.verified && !m.isAiGenerated) {
      humanVerifiedCount++;
      elementCountSum += m.elements.length;
      if (m.span > 100 && m.span < 6000) {
        spanSum += m.span;
        spanCount++;
      }
      if (m.elements.some((e) => e.type === 'checkpoint')) {
        checkpointMaps++;
      }
    }

    const sortedEls = m.elements
      .filter((e) => e && typeof e.type === 'string')
      .slice()
      .sort((a, b) => Number(a.x || 0) - Number(b.x || 0));

    for (let i = 0; i < sortedEls.length; i++) {
      const t = String(sortedEls[i].type);
      elementFreq.set(t, (elementFreq.get(t) || 0) + 1);
      themeMechanicAffinity[theme][t] = (themeMechanicAffinity[theme][t] || 0) + 1;

      if (i + 1 < sortedEls.length) {
        const nextT = String(sortedEls[i + 1].type);
        if (!transitionCounts.has(t)) transitionCounts.set(t, new Map());
        const mNext = transitionCounts.get(t)!;
        mNext.set(nextT, (mNext.get(nextT) || 0) + 1);
      }
    }

    const mapMotifs = extractMotifsFromMap(m);
    for (const seg of mapMotifs) {
      motifs.push(seg);
    }
  }

  // Boost theme affinity from User Worlds & Storage Feed Preferences
  for (const wt of storage.localWorldThemes) {
    themeCounts[wt] = (themeCounts[wt] || 0) + 2;
  }
  for (const pt of storage.preferredThemes || []) {
    themeCounts[pt] = (themeCounts[pt] || 0) + 3;
  }

  motifs.sort((a, b) => b.score - a.score);
  const topMotifs = motifs.slice(0, 140);

  const transitions: Record<string, Array<{ type: string; weight: number }>> = {};
  for (const [fromType, nextMap] of transitionCounts.entries()) {
    transitions[fromType] = Array.from(nextMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([type, weight]) => ({ type, weight }));
  }

  const topElements = Array.from(elementFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 14)
    .map(([type, count]) => ({ type, count }));

  const sampleMapTitles = allMaps
    .filter((m) => m.verified && m.elements.length >= 10)
    .sort((a, b) => b.likesCount * 20 + b.playCount - (a.likesCount * 20 + a.playCount))
    .slice(0, 8)
    .map((m) => m.title);

  const stats: InHouseTrainingStats = {
    modelName: 'cubio-inhouse-v1',
    engineType: 'in-house',
    trainedSources: ['maps', 'users', 'storage'],
    totalMapsCount: allMaps.length,
    cloudMapsCount: cloudMaps.length,
    localStorageMapsCount: storageMaps.length,
    verifiedMapsCount,
    humanVerifiedCount,
    usersAnalyzedCount: users.usersAnalyzed,
    publicUsersCount: users.publicUsersCount,
    totalUserClears: users.totalClears,
    totalUserMapsCreated: users.totalMapsCreated,
    localWorldsCount: storage.localWorldsCount,
    localAddonsCount: storage.localAddonsCount,
    localPluginsCount: storage.localPluginsCount + storage.installedPluginsCount,
    storageKeysCount: storage.storageKeysCount,
    storageBytes: storage.storageBytes,
    motifsLearnedCount: topMotifs.length,
    transitionsLearnedCount: Object.keys(transitions).length,
    avgElementCount: humanVerifiedCount > 0 ? Math.round(elementCountSum / humanVerifiedCount) : 28,
    avgSpanPx: spanCount > 0 ? Math.round(spanSum / spanCount) : 1480,
    checkpointRatePct: humanVerifiedCount > 0 ? Math.round((checkpointMaps / humanVerifiedCount) * 100) : 65,
    themeCounts,
    topElements,
    sampleMapTitles,
    preferredThemes: storage.preferredThemes || [],
    preferredDifficulty: storage.preferredDifficulty || 'Normal',
    updatedAt: new Date().toISOString(),
  };

  return {
    maps: allMaps,
    users,
    storage,
    motifs: topMotifs,
    transitions,
    themeMechanicAffinity,
    stats,
    fetchedAt: Date.now(),
  };
}

interface PromptIntent {
  theme: string;
  difficulty: 'Easy' | 'Normal' | 'Hard' | 'Insane';
  gameMode: 'classic' | 'coin_hunt' | 'speed_trial' | 'hardcore' | 'low_gravity';
  direction: 'forward' | 'backwards' | 'vertical' | 'branching';
  length: 'short' | 'medium' | 'long';
  wantsNoText: boolean;
  wantsNoEnemies: boolean;
  wantsNoSpikes: boolean;
  wantsCheckpoint: boolean;
  mechanics: Set<string>;
  keywords: string[];
}

function analyzePromptIntent(
  prompt: string,
  requestedTheme: string,
  requestedDifficulty: string,
  requestedGameMode: string,
  model: TrainedCorpusModel
): PromptIntent {
  const lower = stripEmojisLocal(prompt).toLowerCase();
  const keywords = lower.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);

  let theme = 'Grassland';
  if (
    requestedTheme &&
    requestedTheme !== 'Auto' &&
    requestedTheme !== 'Custom'
  ) {
    theme = requestedTheme;
  } else if (/\b(volcano|lava|magma|fire|inferno|ember)\b/.test(lower)) {
    theme = 'Volcano';
  } else if (/\b(cyber|neon|tech|robot|laser|factory|city|matrix|synth|futur)\b/.test(lower)) {
    theme = 'Cyber';
  } else if (/\b(cosmic|space|galaxy|star|moon|planet|astro|void|orbit|black\s*hole)\b/.test(lower)) {
    theme = 'Cosmic';
  } else if (/\b(underground|cave|cavern|dungeon|mine|crypt|deep|tunnel)\b/.test(lower)) {
    theme = 'Underground';
  } else if (/\b(halloween|spooky|ghost|pumpkin|haunted|witch|scary)\b/.test(lower)) {
    theme = 'Halloween';
  } else if (/\b(christmas|xmas|snow|winter|santa|holiday|candycane|ice|frost|arctic)\b/.test(lower)) {
    theme = 'Christmas';
  } else if (/\b(thanksgiving|autumn|fall|harvest|turkey|hay)\b/.test(lower)) {
    theme = 'Thanksgiving';
  } else if ((model.storage.preferredThemes || []).length > 0) {
    theme = model.storage.preferredThemes![0];
  } else {
    const rankedThemes = Object.entries(model.stats.themeCounts).sort((a, b) => b[1] - a[1]);
    if (rankedThemes.length > 0) theme = rankedThemes[0][0];
  }

  let difficulty: PromptIntent['difficulty'] = 'Normal';
  if (['Easy', 'Normal', 'Hard', 'Insane'].includes(requestedDifficulty)) {
    difficulty = requestedDifficulty as PromptIntent['difficulty'];
  } else if (/\b(insane|extreme|kaizo|impossible|brutal|nightmare)\b/.test(lower)) {
    difficulty = 'Insane';
  } else if (/\b(hard|tough|challenge|tricky|expert|difficult)\b/.test(lower)) {
    difficulty = 'Hard';
  } else if (/\b(easy|chill|relax|beginner|casual|simple)\b/.test(lower)) {
    difficulty = 'Easy';
  } else if (['Easy', 'Normal', 'Hard', 'Insane'].includes(model.storage.preferredDifficulty || '')) {
    difficulty = model.storage.preferredDifficulty as PromptIntent['difficulty'];
  }

  let gameMode: PromptIntent['gameMode'] = 'classic';
  if (['classic', 'coin_hunt', 'speed_trial', 'hardcore', 'low_gravity'].includes(requestedGameMode)) {
    gameMode = requestedGameMode as PromptIntent['gameMode'];
  } else if (/\b(coin\s*hunt|vault|collect all|all coins|treasure hunt)\b/.test(lower)) {
    gameMode = 'coin_hunt';
  } else if (/\b(speed\s*trial|speedrun|timed|countdown|rush|time attack)\b/.test(lower)) {
    gameMode = 'speed_trial';
  } else if (/\b(hardcore|one life|no checkpoint|permadeath)\b/.test(lower)) {
    gameMode = 'hardcore';
  } else if (/\b(low\s*gravity|moon gravity|floaty|zero g)\b/.test(lower)) {
    gameMode = 'low_gravity';
  }

  let direction: PromptIntent['direction'] = 'forward';
  if (/\b(backward|backwards|right to left|right-to-left|reverse)\b/.test(lower)) {
    direction = 'backwards';
  } else if (/\b(vertical|tower|climb|skyward|ascend|shaft|tall)\b/.test(lower)) {
    direction = 'vertical';
  } else if (/\b(branch|branching|split|secret|hub|maze|alternate|multi)\b/.test(lower)) {
    direction = 'branching';
  }

  let length: PromptIntent['length'] = 'medium';
  if (/\b(tiny|short|mini|quick|compact|small)\b/.test(lower)) {
    length = 'short';
  } else if (/\b(long|huge|giant|epic|mega|massive|marathon|big)\b/.test(lower)) {
    length = 'long';
  } else if (model.storage.preferredLength === 'short' || model.storage.preferredLength === 'long') {
    length = model.storage.preferredLength;
  }

  const mechanics = new Set<string>();
  const checks: Array<[RegExp, string]> = [
    [/\b(portal|teleporter|warp)\b/, 'portal'],
    [/\b(gravity\s*flip|upside\s*down|invert gravity|anti\s*gravity)\b/, 'gravityflip'],
    [/\b(gravity\s*pipe|bend pipe|pipe)\b/, 'gravitypipe'],
    [/\b(trap\s*door|hatch)\b/, 'trapdoor'],
    [/\b(crate|box|push)\b/, 'crate'],
    [/\b(fog|dark|mist|shadow)\b/, 'fogzone'],
    [/\b(black\s*hole|singularity|vortex)\b/, 'blackhole'],
    [/\b(key|locked\s*door|lock)\b/, 'key_door'],
    [/\b(switch|bridge)\b/, 'switch_bridge'],
    [/\b(wind|fan|gust)\b/, 'windfan'],
    [/\b(bumper|pinball|orb)\b/, 'bumperorb'],
    [/\b(scale|shrink|grow|giant|tiny)\b/, 'scaleblock'],
    [/\b(invisib|stealth|ghost)\b/, 'invisibilitytoken'],
    [/\b(moving\s*platform|glider|elevator)\b/, 'movingplatform'],
    [/\b(falling\s*platform|drop\s*platform)\b/, 'fallingplatform'],
    [/\b(crumble|breakable|fragile)\b/, 'crumble'],
    [/\b(beat\s*block|rhythm|tempo)\b/, 'beatblock'],
    [/\b(ice|slippery|frost|glacier)\b/, 'ice'],
    [/\b(slime|bouncy|elastic)\b/, 'slime'],
    [/\b(water|swim|ocean|pool|underwater)\b/, 'water'],
    [/\b(conveyor|belt|factory)\b/, 'conveyor'],
    [/\b(saw|sawblade|blade)\b/, 'sawblade'],
    [/\b(lava|magma|volcano|pit)\b/, 'lava'],
    [/\b(spike|spikes|thorn|precision)\b/, 'spike'],
    [/\b(star\s*coin|secret)\b/, 'starcoin'],
    [/\b(chest|treasure|loot)\b/, 'chest'],
    [/\b(boss)\b/, 'boss'],
    [/\b(turret|cannon|blaster)\b/, 'turret'],
    [/\b(flyer|flying|bat|drone)\b/, 'flyer'],
    [/\b(hopper|frog|jumper)\b/, 'hopper'],
    [/\b(spikeball|roller)\b/, 'spikeball'],
    [/\b(enemy|enemies|chaser|monster|bad guy|bad guys|patrol)\b/, 'chaser'],
    [/\b(dash\s*ring|dash)\b/, 'dashring'],
    [/\b(laser|beam)\b/, 'laserbeam'],
    [/\b(shield)\b/, 'shieldorb'],
    [/\b(cloud)\b/, 'cloudpad'],
    [/\b(spring|bounce|trampoline)\b/, 'spring'],
    [/\b(boost|speed\s*pad|turbo)\b/, 'boostpad'],
    [/\b(pillar|temple|castle|ruin)\b/, 'pillar'],
  ];
  for (const [re, mech] of checks) {
    if (re.test(lower)) mechanics.add(mech);
  }

  // Enrich with theme & corpus learned affinities when prompt doesn't specify everything
  if (theme === 'Volcano') mechanics.add('lava');
  if (theme === 'Cyber') {
    mechanics.add('conveyor');
    mechanics.add('laserbeam');
  }
  if (theme === 'Cosmic') {
    mechanics.add('bumperorb');
    mechanics.add('starcoin');
  }
  if (theme === 'Underground') {
    mechanics.add('crate');
    mechanics.add('fogzone');
  }

  const wantsNoText = /\b(no text|zero text|without text|no signpost)\b/.test(lower);
  const wantsNoEnemies = /\b(no enemies|no monsters|peaceful|no bad guys)\b/.test(lower);
  const wantsNoSpikes = /\b(no spikes|without spikes)\b/.test(lower);
  const wantsCheckpoint =
    gameMode !== 'hardcore' &&
    !/\b(no checkpoint|zero checkpoint)\b/.test(lower);

  return {
    theme,
    difficulty,
    gameMode,
    direction,
    length,
    wantsNoText,
    wantsNoEnemies,
    wantsNoSpikes,
    wantsCheckpoint,
    mechanics,
    keywords,
  };
}

function buildProceduralCustomTheme(prompt: string, themeNameHint?: string) {
  const lower = `${prompt} ${themeNameHint || ''}`.toLowerCase();
  let palette: {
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
  } = {
    name: themeNameHint || 'Prism Horizon',
    description: 'Custom atmosphere synthesized by Cubio.ai in-house engine.',
    skyTop: '#0f172a',
    skyMid: '#1e1b4b',
    skyBottom: '#312e81',
    groundColor: '#1e293b',
    grassTopColor: '#38bdf8',
    grassHighlight: '#7dd3fc',
    platformColor: '#3730a3',
    platformHighlight: '#818cf8',
    accentColor: '#38bdf8',
    celestialType: 'moon',
    celestialColor: '#fef08a',
    silhouetteType: 'mountains',
    silhouetteColor: '#0f172a',
    particleType: 'stars',
    particleColor: '#bae6fd',
  };

  if (/\b(sakura|cherry|blossom|pink|candy|pastel)\b/.test(lower)) {
    palette = {
      name: themeNameHint || 'Sakura Dusk',
      description: 'Warm twilight cherry blossom skyline.',
      skyTop: '#3b0764',
      skyMid: '#9d174d',
      skyBottom: '#fbcfe8',
      groundColor: '#4c1d95',
      grassTopColor: '#f472b6',
      grassHighlight: '#fbcfe8',
      platformColor: '#831843',
      platformHighlight: '#f9a8d4',
      accentColor: '#f472b6',
      celestialType: 'moon',
      celestialColor: '#fdf2f8',
      silhouetteType: 'hills',
      silhouetteColor: '#500724',
      particleType: 'spores',
      particleColor: '#fbcfe8',
    };
  } else if (/\b(ocean|deep|aqua|reef|water|sea|coral)\b/.test(lower)) {
    palette = {
      name: themeNameHint || 'Abyssal Reef',
      description: 'Bioluminescent deep sea cavern.',
      skyTop: '#042f2e',
      skyMid: '#0f766e',
      skyBottom: '#155e75',
      groundColor: '#134e4a',
      grassTopColor: '#2dd4bf',
      grassHighlight: '#99f6e4',
      platformColor: '#0e7490',
      platformHighlight: '#67e8f9',
      accentColor: '#22d3ee',
      celestialType: 'aurora',
      celestialColor: '#5eead4',
      silhouetteType: 'spires',
      silhouetteColor: '#042f2e',
      particleType: 'spores',
      particleColor: '#a5f3fc',
    };
  } else if (/\b(neon|cyber|synth|arcade|retro|grid|laser)\b/.test(lower)) {
    palette = {
      name: themeNameHint || 'Neon Grid',
      description: 'Electric cyber skyline.',
      skyTop: '#09090b',
      skyMid: '#1e1b4b',
      skyBottom: '#4c1d95',
      groundColor: '#18181b',
      grassTopColor: '#06b6d4',
      grassHighlight: '#67e8f9',
      platformColor: '#312e81',
      platformHighlight: '#c084fc',
      accentColor: '#22d3ee',
      celestialType: 'ringed_planet',
      celestialColor: '#f472b6',
      silhouetteType: 'city',
      silhouetteColor: '#09090b',
      particleType: 'stars',
      particleColor: '#67e8f9',
    };
  } else if (/\b(toxic|slime|acid|swamp|poison|emerald|jade)\b/.test(lower)) {
    palette = {
      name: themeNameHint || 'Toxic Cavern',
      description: 'Glowing emerald underground depths.',
      skyTop: '#052e16',
      skyMid: '#14532d',
      skyBottom: '#166534',
      groundColor: '#1c1917',
      grassTopColor: '#4ade80',
      grassHighlight: '#bbf7d0',
      platformColor: '#15803d',
      platformHighlight: '#86efac',
      accentColor: '#4ade80',
      celestialType: 'aurora',
      celestialColor: '#86efac',
      silhouetteType: 'spires',
      silhouetteColor: '#052e16',
      particleType: 'spores',
      particleColor: '#bef264',
    };
  } else if (/\b(sunset|golden|desert|sand|dune|amber)\b/.test(lower)) {
    palette = {
      name: themeNameHint || 'Golden Dunes',
      description: 'Sunlit canyon and desert ridge.',
      skyTop: '#7c2d12',
      skyMid: '#ea580c',
      skyBottom: '#fde047',
      groundColor: '#78350f',
      grassTopColor: '#f59e0b',
      grassHighlight: '#fde68a',
      platformColor: '#92400e',
      platformHighlight: '#fbbf24',
      accentColor: '#fbbf24',
      celestialType: 'sun',
      celestialColor: '#fef08a',
      silhouetteType: 'dunes',
      silhouetteColor: '#451a03',
      particleType: 'embers',
      particleColor: '#fde68a',
    };
  }

  return {
    customTheme: {
      id: `theme_ih_${Date.now()}`,
      ...palette,
    },
    customColors: [
      { id: `col_ih_${Date.now()}_1`, name: `${palette.name} Primary`, hex: palette.accentColor },
      { id: `col_ih_${Date.now()}_2`, name: `${palette.name} Glow`, hex: palette.grassHighlight },
    ],
  };
}

function buildProceduralCustomObjects(prompt: string, theme: string, rng: () => number) {
  const lower = prompt.toLowerCase();
  const stamp = Date.now();
  const accent =
    theme === 'Volcano'
      ? '#f97316'
      : theme === 'Cyber'
      ? '#22d3ee'
      : theme === 'Cosmic'
      ? '#a855f7'
      : theme === 'Christmas'
      ? '#38bdf8'
      : theme === 'Halloween'
      ? '#f59e0b'
      : '#34d399';

  const objects: Array<Record<string, any>> = [];
  const wantsEnemy = /\b(bad guy|bad guys|enemy|enemies|boss|monster|minion|guard|bot|slime)\b/.test(lower);

  // 1. Stompable Bad Guy / Sentry (with real Word Blocks + JS code)
  const enemyName =
    theme === 'Cyber'
      ? 'Cyber Drone'
      : theme === 'Volcano'
      ? 'Magma Imp'
      : theme === 'Cosmic'
      ? 'Void Stalker'
      : 'Shadow Sentinel';
  objects.push({
    id: 'ai_obj_1',
    name: enemyName,
    desc: wantsEnemy ? 'Stompable patrol guard coded by Cubio.ai' : 'Coded patrolling guardian',
    behavior: 'hazard',
    width: 36,
    height: 36,
    svgCode: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><defs><linearGradient id="g1_${stamp}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${accent}"/><stop offset="100%" stop-color="#1e1b4b"/></linearGradient></defs><polygon points="14,22 22,6 30,20" fill="${accent}"/><polygon points="50,22 42,6 34,20" fill="${accent}"/><rect x="10" y="16" width="44" height="38" rx="14" fill="url(#g1_${stamp})" stroke="#ffffff" stroke-width="2.5"/><circle cx="24" cy="34" r="5" fill="#fef08a"/><circle cx="40" cy="34" r="5" fill="#fef08a"/><circle cx="24" cy="34" r="2" fill="#0f172a"/><circle cx="40" cy="34" r="2" fill="#0f172a"/><path d="M22 45 L32 41 L42 45" stroke="#ffffff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
    blocks: [
      {
        type: 'on_tick',
        children: [
          { type: 'oscillate_item', axis: 'horizontal', range: 96, speed: 2.2 },
          {
            type: 'if_then_else',
            condition: 'player_falling',
            children: [{ type: 'spawn_particles', color: accent, amount: 10 }],
            elseChildren: [],
          },
        ],
      },
    ],
    useCustomCode: true,
    code: [
      'function onTick(api) {',
      '  if (!api.isVisible()) return;',
      "  api.oscillate('horizontal', 96, 2.2);",
      '  if (api.touchingPlayer()) {',
      '    if (api.stompCheck()) {',
      '      api.bouncePlayer(-13);',
      "      api.spawnParticles('#fef08a', 14);",
      "      api.playSound('coin');",
      '      api.hideItem();',
      '    } else {',
      '      api.hurtPlayer();',
      '    }',
      '  }',
      '}',
    ].join('\n'),
  });

  // 2. Custom Spring / Boost Pad
  objects.push({
    id: 'ai_obj_2',
    name: 'Pulse Geyser',
    desc: 'High-energy launcher pad',
    behavior: 'spring',
    width: 36,
    height: 32,
    svgCode: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect x="8" y="42" width="48" height="14" rx="6" fill="#334155" stroke="#ffffff" stroke-width="2"/><ellipse cx="32" cy="34" rx="22" ry="12" fill="${accent}" stroke="#e0f2fe" stroke-width="2.5"/><path d="M22 24 L32 10 L42 24" fill="#fef08a" stroke="#ffffff" stroke-width="2"/></svg>`,
    blocks: [
      {
        type: 'on_touch',
        children: [
          { type: 'launch_player', vx: 0, vy: -17 },
          { type: 'spawn_particles', color: accent, amount: 14 },
          { type: 'play_sound', soundName: 'spring' },
        ],
      },
    ],
  });

  // 3. Custom Collectible Relic
  objects.push({
    id: 'ai_obj_3',
    name: 'Prism Shard',
    desc: 'Collectible energy crystal',
    behavior: 'coin',
    width: 28,
    height: 28,
    svgCode: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><polygon points="32,4 54,28 32,60 10,28" fill="#facc15" stroke="#ffffff" stroke-width="3"/><polygon points="32,12 44,28 32,48 20,28" fill="#fef08a"/></svg>`,
  });

  // 4. Custom Solid Block / Pillar Prop
  if (rng() > 0.25) {
    objects.push({
      id: 'ai_obj_4',
      name: 'Rune Pillar',
      desc: 'Decorative glowing monument',
      behavior: 'decor',
      width: 40,
      height: 64,
      svgCode: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect x="16" y="8" width="32" height="50" rx="4" fill="#1e293b" stroke="${accent}" stroke-width="2.5"/><circle cx="32" cy="26" r="7" fill="${accent}"/><rect x="26" y="40" width="12" height="10" rx="2" fill="#94a3b8"/></svg>`,
    });
  }

  return objects;
}

function buildTitleFromPrompt(prompt: string, intent: PromptIntent, model: TrainedCorpusModel): string {
  const words = stripEmojisLocal(prompt)
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['make', 'create', 'build', 'level', 'with', 'that', 'this', 'from', 'into', 'want', 'please', 'game', 'cubio'].includes(w.toLowerCase()));

  const picked = words
    .slice(0, 3)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

  let candidate = picked.length >= 2 ? picked.join(' ') : `${intent.theme} ${picked[0] || 'Run'}`;
  if (intent.direction === 'backwards' && !/reverse|back/i.test(candidate)) {
    candidate = `Reverse ${candidate}`;
  } else if (intent.direction === 'vertical' && !/tower|climb|sky/i.test(candidate)) {
    candidate = `${candidate} Tower`;
  }
  const safe = censorMapTitleForDisplay(candidate.slice(0, 48), `${intent.theme} Course`);
  // Avoid colliding verbatim with top community map titles
  if (model.stats.sampleMapTitles.some((t) => t.toLowerCase() === safe.toLowerCase())) {
    return `${safe} II`.slice(0, 48);
  }
  return safe;
}

function getSolidTypeForTheme(theme: string, intent: PromptIntent): { groundType: string; topType: string; platformType: string } {
  if (intent.mechanics.has('ice')) return { groundType: 'ice', topType: 'ice', platformType: 'platform' };
  if (intent.mechanics.has('slime')) return { groundType: 'slime', topType: 'slime', platformType: 'platform' };
  switch (theme) {
    case 'Cyber':
      return { groundType: 'metal', topType: 'metal', platformType: 'scaffold' };
    case 'Volcano':
      return { groundType: 'stone', topType: 'stone', platformType: 'girder' };
    case 'Underground':
      return { groundType: 'brick', topType: 'stone', platformType: 'wood' };
    case 'Cosmic':
      return { groundType: 'glassblock', topType: 'metal', platformType: 'platform' };
    case 'Christmas':
      return { groundType: 'ice', topType: 'grass', platformType: 'platform' };
    case 'Thanksgiving':
      return { groundType: 'wood', topType: 'grass', platformType: 'platform' };
    default:
      return { groundType: 'ground', topType: 'grass', platformType: 'platform' };
  }
}

function modifyExistingMapInHouse(
  existingMap: any,
  prompt: string,
  intent: PromptIntent,
  model: TrainedCorpusModel,
  selectedAddons: SelectedAddonSpec[],
  allowCustomProps: boolean,
  allowCustomTheme: boolean,
  requestedCustomThemeName?: string
) {
  const rng = createRng(`${prompt}:${Date.now()}`);
  const elements: Array<Record<string, any>> = (Array.isArray(existingMap.elements) ? existingMap.elements : []).map(
    (e: any) => ({ ...e })
  );
  const stamp = Date.now();
  let customObjects: Array<Record<string, any>> = [];

  if (allowCustomProps) {
    customObjects = buildProceduralCustomObjects(prompt, intent.theme, rng);
  }

  let customTheme: any = existingMap.customTheme;
  let customColors: any[] = [];
  if (allowCustomTheme) {
    const built = buildProceduralCustomTheme(prompt, requestedCustomThemeName);
    customTheme = built.customTheme;
    customColors = built.customColors;
  }

  // Filter removals if requested
  let workingEls = elements.filter((e) => {
    if (intent.wantsNoText && (e.type === 'text' || e.type === 'signpost')) return false;
    if (intent.wantsNoEnemies && ['chaser', 'hopper', 'flyer', 'turret', 'spikeball', 'boss'].includes(e.type)) {
      return false;
    }
    if (intent.wantsNoSpikes && e.type === 'spike') return false;
    return true;
  });

  const solids = workingEls
    .filter((e) => SOLID_FOR_MOTIF.has(e.type) && Number(e.width || 0) >= 48)
    .sort((a, b) => Number(a.x || 0) - Number(b.x || 0));

  const lower = prompt.toLowerCase();

  // Reverse spawn & flag if asked
  if (intent.direction === 'backwards') {
    const sp = workingEls.find((e) => e.type === 'spawn');
    const gl = workingEls.find((e) => e.type === 'flag' || e.type === 'coinvault');
    if (sp && gl && sp.x < gl.x) {
      const sx = sp.x;
      const sy = sp.y;
      sp.x = gl.x;
      sp.y = gl.y + gl.height - sp.height;
      gl.x = sx;
      gl.y = sy + sp.height - gl.height;
    }
  }

  // Add requested enemies / boss / custom objects onto existing surfaces
  const spawn = workingEls.find((e) => e.type === 'spawn');
  const candidateSolids = solids.filter((s) => {
    if (!spawn) return true;
    return Math.abs(s.x + s.width / 2 - (spawn.x + 16)) > 140;
  });

  const addOnSolid = (solid: any, type: string, w: number, h: number, extra: Record<string, any> = {}, idx = 0) => {
    workingEls.push({
      id: `ih_mod_${stamp}_${idx}_${workingEls.length}`,
      type,
      x: snap16(solid.x + Math.max(16, solid.width / 2 - w / 2)),
      y: Math.round(solid.y - h),
      width: w,
      height: h,
      ...extra,
    });
  };

  if (intent.mechanics.has('boss') && candidateSolids.length > 0) {
    const bossBlock = candidateSolids[candidateSolids.length - 1];
    addOnSolid(bossBlock, 'boss', 56, 56, { bossHp: 140, chaseSpeed: 2.3 }, 1);
  }
  if ((intent.mechanics.has('chaser') || /\b(add enemies|more enemies|harder|bad guy)\b/.test(lower)) && !intent.wantsNoEnemies) {
    candidateSolids.slice(0, 3).forEach((b, i) => {
      const eType = i % 2 === 1 && intent.mechanics.has('hopper') ? 'hopper' : 'chaser';
      addOnSolid(b, eType, 30, 30, { chaseSpeed: 2.4 }, i + 10);
    });
  }
  if (intent.mechanics.has('flyer') && !intent.wantsNoEnemies) {
    candidateSolids.slice(0, 2).forEach((b, i) => {
      workingEls.push({
        id: `ih_mod_fly_${stamp}_${i}`,
        type: 'flyer',
        x: snap16(b.x + b.width / 2),
        y: snap16(b.y - 128),
        width: 34,
        height: 26,
        chaseSpeed: 2.4,
      });
    });
  }
  if (intent.mechanics.has('turret') && candidateSolids.length > 0 && !intent.wantsNoEnemies) {
    addOnSolid(candidateSolids[Math.floor(candidateSolids.length / 2)], 'turret', 32, 34, { fireIntervalMs: 1700 }, 20);
  }
  if ((intent.mechanics.has('spike') || /\b(harder)\b/.test(lower)) && !intent.wantsNoSpikes) {
    candidateSolids.slice(0, 3).forEach((b, i) => {
      if (b.width >= 96) {
        addOnSolid(b, 'spike', 32, 32, { spikeDir: 'up' }, 30 + i);
      }
    });
  }
  if (intent.mechanics.has('sawblade')) {
    candidateSolids.slice(0, 2).forEach((b, i) => {
      workingEls.push({
        id: `ih_mod_saw_${stamp}_${i}`,
        type: 'sawblade',
        x: snap16(b.x + b.width / 2 - 22),
        y: snap16(b.y - 96),
        width: 44,
        height: 44,
        moveAxis: 'horizontal',
        moveRange: 112,
        moveSpeed: 2.4,
      });
    });
  }
  if (intent.mechanics.has('portal') && candidateSolids.length >= 2) {
    addOnSolid(candidateSolids[0], 'portal', 36, 56, { portalChannel: 'A' }, 40);
    addOnSolid(candidateSolids[candidateSolids.length - 1], 'portal', 36, 56, { portalChannel: 'A' }, 41);
  }
  if (intent.mechanics.has('checkpoint') || /\b(easier|checkpoint)\b/.test(lower)) {
    const mid = candidateSolids[Math.floor(candidateSolids.length / 2)];
    if (mid) addOnSolid(mid, 'checkpoint', 32, 60, {}, 50);
  }
  if (/\b(coin|coins|reward)\b/.test(lower)) {
    candidateSolids.slice(0, 5).forEach((b, i) => {
      addOnSolid(b, 'coin', 24, 24, { y: b.y - 48 }, 60 + i);
    });
  }
  if (intent.mechanics.has('fogzone') && candidateSolids.length > 0) {
    const mid = candidateSolids[Math.floor(candidateSolids.length / 2)];
    workingEls.push({
      id: `ih_mod_fog_${stamp}`,
      type: 'fogzone',
      x: snap16(mid.x - 64),
      y: snap16(mid.y - 192),
      width: 320,
      height: 224,
      fogIntensity: 0.85,
      fogLightRadius: 185,
      fogColor: '#020617',
    });
  }
  if (customObjects.length > 0 && candidateSolids.length > 0) {
    customObjects.forEach((co, idx) => {
      const target = candidateSolids[idx % candidateSolids.length];
      addOnSolid(target, co.id, co.width, co.height, {}, 80 + idx);
    });
  }
  for (const addon of selectedAddons) {
    const firstEl = (addon.elements || [])[0];
    if (firstEl && candidateSolids.length > 0) {
      addOnSolid(
        candidateSolids[0],
        firstEl.id,
        firstEl.defaultW || 36,
        firstEl.defaultH || 36,
        {},
        95
      );
    }
  }

  // Extend level further if requested
  if (/\b(extend|longer|more sections|add section|expand)\b/.test(lower) && solids.length > 0) {
    const last = solids[solids.length - 1];
    const mat = getSolidTypeForTheme(intent.theme, intent);
    let cursorX = last.x + last.width + 96;
    const baseY = last.y;
    for (let s = 0; s < 3; s++) {
      const w = 192;
      const y = baseY - (s % 2 === 1 ? 48 : 0);
      workingEls.push({
        id: `ih_ext_${stamp}_${s}`,
        type: mat.topType,
        x: snap16(cursorX),
        y: snap16(y),
        width: w,
        height: 128,
      });
      workingEls.push({
        id: `ih_ext_coin_${stamp}_${s}`,
        type: 'coin',
        x: snap16(cursorX + 80),
        y: snap16(y - 48),
        width: 24,
        height: 24,
      });
      cursorX += w + 96;
    }
    const goal = workingEls.find((e) => e.type === 'flag' || e.type === 'coinvault');
    if (goal) {
      goal.x = snap16(cursorX - 160);
      goal.y = snap16(baseY - goal.height);
    }
  }

  const nextDesc = stripEmojisLocal(
    existingMap.description || `Updated with Cubio.ai (${model.stats.totalMapsCount} maps trained)`
  ).slice(0, 200);

  return {
    title: stripEmojisLocal(String(existingMap.title || buildTitleFromPrompt(prompt, intent, model))).slice(0, 48),
    description: nextDesc,
    theme: customTheme?.name || (intent.theme !== 'Grassland' || requestedCustomThemeName ? intent.theme : existingMap.theme || intent.theme),
    ...(customTheme ? { customTheme } : {}),
    ...(customColors.length > 0 ? { customColors } : {}),
    difficulty: intent.difficulty || existingMap.difficulty || 'Normal',
    gameMode: intent.gameMode || existingMap.gameMode || 'classic',
    ...(intent.gameMode === 'speed_trial' ? { timeLimitSec: Number(existingMap.timeLimitSec || 55) } : {}),
    elements: workingEls,
    ...(customObjects.length > 0 ? { customObjects } : {}),
  };
}

export function generateInHouseMap(params: {
  prompt: string;
  requestedTheme: string;
  requestedDifficulty: string;
  requestedGameMode: string;
  selectedAddons: SelectedAddonSpec[];
  model: TrainedCorpusModel;
  allowCustomProps: boolean;
  allowCustomTheme: boolean;
  requestedCustomThemeName?: string;
  existingMap?: any;
}) {
  const {
    prompt,
    requestedTheme,
    requestedDifficulty,
    requestedGameMode,
    selectedAddons,
    model,
    allowCustomProps,
    allowCustomTheme,
    requestedCustomThemeName,
    existingMap,
  } = params;

  const intent = analyzePromptIntent(
    prompt,
    requestedTheme,
    requestedDifficulty,
    requestedGameMode,
    model
  );

  if (existingMap && Array.isArray(existingMap.elements)) {
    return modifyExistingMapInHouse(
      existingMap,
      prompt,
      intent,
      model,
      selectedAddons,
      allowCustomProps,
      allowCustomTheme,
      requestedCustomThemeName
    );
  }

  const rng = createRng(`${prompt}|${intent.theme}|${intent.difficulty}|${Date.now()}`);
  const stamp = Date.now();
  const elements: Array<Record<string, any>> = [];
  let seq = 0;
  const add = (el: Record<string, any>) => {
    seq++;
    elements.push({ id: `ih_${stamp}_${seq}`, ...el });
  };

  let customTheme: any = undefined;
  let customColors: any[] = [];
  if (allowCustomTheme || requestedTheme === 'Custom') {
    const built = buildProceduralCustomTheme(prompt, requestedCustomThemeName);
    customTheme = built.customTheme;
    customColors = built.customColors;
  }

  const customObjects = allowCustomProps
    ? buildProceduralCustomObjects(prompt, intent.theme, rng)
    : [];

  const mat = getSolidTypeForTheme(intent.theme, intent);
  const gapBase =
    intent.difficulty === 'Easy'
      ? 64
      : intent.difficulty === 'Normal'
      ? 96
      : intent.difficulty === 'Hard'
      ? 112
      : 128;

  const sectionCount =
    intent.length === 'short'
      ? 4
      : intent.length === 'long'
      ? 9
      : Math.max(5, Math.min(8, Math.round(model.stats.avgSpanPx / 260) || 6));

  // Filter candidate corpus motifs (learned strictly from Maps + Users + Storage)
  const matchingMotifs = model.motifs.filter(
    (m) =>
      (m.theme === intent.theme || rng() > 0.45) &&
      (!intent.wantsNoEnemies || m.category !== 'enemy') &&
      (!intent.wantsNoSpikes || m.category !== 'hazard')
  );

  const pickAddonDecor = () => {
    for (const addon of selectedAddons) {
      if (addon.id === 'builtin_christmas' || addon.id === 'christmas') return 'christmastree';
      if (addon.id === 'builtin_halloween' || addon.id === 'halloween') return 'jackolantern';
      if (addon.id === 'builtin_thanksgiving' || addon.id === 'thanksgiving') return 'turkey';
      const decor = (addon.elements || []).find((e) => e.behavior === 'decor' || e.behavior === 'coin');
      if (decor) return decor;
    }
    return null;
  };

  const decorSpec = pickAddonDecor();

  const decorateSurface = (bx: number, by: number, bw: number, sectionIdx: number) => {
    if (decorSpec && typeof decorSpec === 'string') {
      const h = decorSpec === 'christmastree' ? 56 : decorSpec === 'turkey' ? 38 : 26;
      const w = decorSpec === 'christmastree' ? 40 : decorSpec === 'turkey' ? 36 : 26;
      add({ type: decorSpec, x: snap16(bx + 16), y: by - h, width: w, height: h });
    } else if (decorSpec && typeof decorSpec === 'object') {
      add({
        type: decorSpec.id,
        x: snap16(bx + 16),
        y: by - (decorSpec.defaultH || 36),
        width: decorSpec.defaultW || 36,
        height: decorSpec.defaultH || 36,
      });
    } else if (sectionIdx % 2 === 0 && bw >= 160) {
      const prop =
        intent.theme === 'Cyber' || intent.theme === 'Underground'
          ? 'lantern'
          : intent.theme === 'Christmas'
          ? 'pinetree'
          : intent.theme === 'Volcano'
          ? 'rock'
          : 'tree';
      const dims =
        prop === 'lantern'
          ? [32, 72]
          : prop === 'pinetree'
          ? [64, 112]
          : prop === 'rock'
          ? [48, 34]
          : [80, 112];
      add({
        type: prop,
        x: snap16(bx + 16),
        y: by - dims[1],
        width: dims[0],
        height: dims[1],
      });
    }
    if (intent.mechanics.has('particleemitter') || sectionIdx === 1) {
      add({
        type: 'particleemitter',
        x: snap16(bx + bw / 2 - 16),
        y: by - 48,
        width: 32,
        height: 32,
        emitterKind: intent.theme === 'Volcano' ? 'embers' : intent.theme === 'Christmas' ? 'snow' : 'sparks',
        emitterDir: 'up',
        emitterRate: 12,
        emitterColor: intent.theme === 'Volcano' ? '#f97316' : '#38bdf8',
        emitterHiddenInPlay: true,
      });
    }
  };

  if (intent.direction === 'vertical') {
    // Vertical Tower Layout (Bottom-to-Top)
    add({ type: mat.topType, x: 64, y: 448, width: 320, height: 144 });
    add({ type: 'spawn', x: 112, y: 400, width: 32, height: 32 });
    add({ type: 'spring', x: 304, y: 416, width: 32, height: 32 });

    let curY = 448;
    for (let i = 0; i < sectionCount; i++) {
      const goRight = i % 2 === 0;
      const stepUp = i % 2 === 0 ? 128 : 80;
      curY -= stepUp;
      const platX = goRight ? 256 : 64;
      const platW = 192;
      add({
        type: i % 3 === 1 && intent.mechanics.has('movingplatform') ? 'movingplatform' : mat.platformType,
        x: platX,
        y: curY,
        width: platW,
        height: 24,
        ...(i % 3 === 1 && intent.mechanics.has('movingplatform')
          ? { moving: true, moveAxis: 'horizontal', moveRange: 80, moveSpeed: 2 }
          : {}),
      });
      add({ type: 'coin', x: platX + 48, y: curY - 40, width: 24, height: 24 });
      add({ type: 'coin', x: platX + 112, y: curY - 40, width: 24, height: 24 });

      if (i % 2 === 0) {
        add({ type: 'spring', x: platX + platW - 48, y: curY - 32, width: 32, height: 32 });
      }
      if (intent.wantsCheckpoint && i === Math.floor(sectionCount / 2)) {
        add({ type: 'checkpoint', x: platX + 80, y: curY - 60, width: 32, height: 60 });
      }
      if (!intent.wantsNoEnemies && i > 0 && i < sectionCount - 1 && (intent.mechanics.has('flyer') || rng() > 0.55)) {
        add({
          type: 'flyer',
          x: goRight ? 128 : 304,
          y: curY - 48,
          width: 34,
          height: 26,
          chaseSpeed: 2.2,
        });
      }
    }

    const topY = curY - 80;
    add({ type: mat.topType, x: 112, y: topY, width: 256, height: 96 });
    add({
      type: intent.gameMode === 'coin_hunt' ? 'coinvault' : 'flag',
      x: 224,
      y: topY - (intent.gameMode === 'coin_hunt' ? 64 : 80),
      width: intent.gameMode === 'coin_hunt' ? 48 : 40,
      height: intent.gameMode === 'coin_hunt' ? 64 : 80,
    });
  } else {
    // Horizontal / Backwards / Branching Course
    const dir = intent.direction === 'backwards' ? -1 : 1;
    let curX = dir === 1 ? 32 : 1600;
    let curY = 448;

    // Start Pad
    const startW = 288;
    const startBlockX = dir === 1 ? curX : curX - startW;
    add({ type: mat.topType, x: startBlockX, y: curY, width: startW, height: 160 });
    add({
      type: 'spawn',
      x: dir === 1 ? startBlockX + 48 : startBlockX + startW - 80,
      y: curY - 32,
      width: 32,
      height: 32,
    });
    decorateSurface(startBlockX, curY, startW, 0);
    curX = dir === 1 ? startBlockX + startW : startBlockX;

    let starCoinPlaced = 0;
    let portalPlaced = false;
    let keyDoorPlaced = false;

    for (let s = 1; s <= sectionCount; s++) {
      const gap = gapBase + (rng() > 0.65 ? 16 : 0);
      curX += dir * gap;
      const dy = rng() > 0.5 ? -48 : rng() > 0.4 ? 32 : 0;
      curY = clampNum(snap16(curY + dy), 160, 512);

      // Coin arc over jump gap
      add({
        type: 'coin',
        x: snap16(curX - dir * Math.round(gap / 2) - 12),
        y: curY - 64,
        width: 24,
        height: 24,
      });

      // Try adapting a learned community/storage motif in forward mode
      const motif =
        dir === 1 && matchingMotifs.length > 0 && s % 2 === 1
          ? matchingMotifs[Math.floor(rng() * Math.min(matchingMotifs.length, 12))]
          : null;

      if (motif && motif.spanPx >= 192 && motif.spanPx <= 480) {
        for (const mel of motif.elements) {
          if (intent.wantsNoSpikes && mel.type === 'spike') continue;
          if (intent.wantsNoEnemies && ['chaser', 'hopper', 'flyer', 'turret', 'spikeball', 'boss'].includes(mel.type)) continue;
          const mappedType =
            mel.type === 'grass' || mel.type === 'ground'
              ? mat.topType
              : mel.type === 'platform'
              ? mat.platformType
              : mel.type;
          add({
            ...mel,
            type: mappedType,
            x: snap16(curX + Number(mel.dx || 0)),
            y: clampNum(snap16(curY + Number(mel.dy || 0)), -400, 640),
          });
          delete elements[elements.length - 1].dx;
          delete elements[elements.length - 1].dy;
        }
        curX += motif.spanPx;
        continue;
      }

      const blockW = intent.difficulty === 'Easy' ? 256 : 224;
      const bx = dir === 1 ? curX : curX - blockW;

      // Special mechanic showcase per section
      if (intent.mechanics.has('lava')) {
        add({ type: 'lava', x: bx - 48, y: curY + 48, width: blockW + 96, height: 80 });
      }

      const blockType =
        s % 3 === 2 && intent.mechanics.has('movingplatform')
          ? 'movingplatform'
          : s % 3 === 1 && intent.mechanics.has('fallingplatform')
          ? 'fallingplatform'
          : s % 3 === 2 && intent.mechanics.has('crumble')
          ? 'crumble'
          : s % 2 === 0 && intent.mechanics.has('conveyor')
          ? 'conveyor'
          : s % 2 === 1 && intent.mechanics.has('beatblock')
          ? 'beatblock'
          : mat.topType;

      const isThin = ['movingplatform', 'fallingplatform', 'platform', 'scaffold', 'conveyor', 'girder'].includes(blockType);
      add({
        type: blockType,
        x: bx,
        y: curY,
        width: blockW,
        height: isThin ? 24 : 160,
        ...(blockType === 'movingplatform' ? { moving: true, moveAxis: 'horizontal', moveRange: 96, moveSpeed: 2.2 } : {}),
        ...(blockType === 'conveyor' ? { boostDir: dir === 1 ? 'right' : 'left' } : {}),
        ...(blockType === 'beatblock' ? { beatColor: s % 2 === 0 ? 'blue' : 'red' } : {}),
      });

      // Midpoint Checkpoint
      if (intent.wantsCheckpoint && s === Math.floor(sectionCount / 2)) {
        add({ type: 'checkpoint', x: snap16(bx + 32), y: curY - 60, width: 32, height: 60 });
      }

      // Coins & Star Coins
      add({ type: 'coin', x: snap16(bx + blockW / 2 - 12), y: curY - 44, width: 24, height: 24 });
      if ((intent.direction === 'branching' || intent.mechanics.has('starcoin')) && s % 2 === 0 && starCoinPlaced < 3) {
        add({ type: mat.platformType, x: snap16(bx + 48), y: curY - 96, width: 120, height: 24 });
        add({ type: 'spring', x: snap16(bx + 16), y: curY - 32, width: 32, height: 32 });
        starCoinPlaced++;
        add({ type: 'starcoin', x: snap16(bx + 92), y: curY - 136, width: 32, height: 32, starIndex: starCoinPlaced });
      }

      // Requested mechanics
      if (intent.mechanics.has('portal') && !portalPlaced && s === 2) {
        portalPlaced = true;
        add({ type: 'portal', x: snap16(bx + blockW - 56), y: curY - 56, width: 36, height: 56, portalChannel: 'A' });
        add({ type: mat.platformType, x: snap16(bx + 24), y: curY - 192, width: 192, height: 24 });
        add({ type: 'portal', x: snap16(bx + 40), y: curY - 248, width: 36, height: 56, portalChannel: 'A' });
        add({ type: 'chest', x: snap16(bx + 136), y: curY - 224, width: 36, height: 32, chestCoins: 20 });
      }

      if (intent.mechanics.has('key_door') && !keyDoorPlaced && s === 2) {
        keyDoorPlaced = true;
        add({ type: 'key', x: snap16(bx + 48), y: curY - 96, width: 26, height: 26, keyColor: 'gold' });
        add({ type: 'lockeddoor', x: snap16(bx + blockW - 52), y: curY - 64, width: 36, height: 64, keyColor: 'gold' });
      }

      if (intent.mechanics.has('gravitypipe') && s === 2) {
        add({ type: 'gravitypipe', x: snap16(bx + 40), y: curY - 80, width: 144, height: 28, pipeEnemyLimit: 3, pipeCollapseMs: 1300 });
      }
      if (intent.mechanics.has('trapdoor') && s === 3) {
        add({ type: 'trapdoor', x: snap16(bx + 64), y: curY - 64, width: 80, height: 18, trapDelayMs: 220, trapRecloseMs: 2000 });
      }
      if (intent.mechanics.has('fogzone') && s === Math.floor(sectionCount / 2)) {
        add({ type: 'fogzone', x: bx - 32, y: curY - 208, width: 320, height: 224, fogIntensity: 0.85, fogLightRadius: 185, fogColor: '#020617' });
      }
      if (intent.mechanics.has('blackhole') && s === sectionCount - 1) {
        add({ type: 'blackhole', x: snap16(bx + blockW / 2 - 24), y: curY - 160, width: 48, height: 48, blackHoleRadius: 160, blackHoleStrength: 380 });
      }
      if (intent.mechanics.has('windfan') && s === 1) {
        add({ type: 'windfan', x: snap16(bx + blockW / 2 - 20), y: curY - 40, width: 40, height: 40, windDir: 'up', windRange: 200, windStrength: 4 });
      }

      // Hazards / Enemies (avoiding checkpoint pad)
      const isCheckpointSec = intent.wantsCheckpoint && s === Math.floor(sectionCount / 2);
      if (!isCheckpointSec) {
        if (!intent.wantsNoSpikes && (intent.mechanics.has('spike') || (intent.difficulty !== 'Easy' && s % 2 === 1))) {
          add({ type: 'spike', x: snap16(bx + blockW / 2 - 16), y: curY - 32, width: 32, height: 32, spikeDir: 'up' });
        }
        if (!intent.wantsNoEnemies && s % 2 === 0) {
          const enemyType = intent.mechanics.has('turret')
            ? 'turret'
            : intent.mechanics.has('hopper')
            ? 'hopper'
            : intent.mechanics.has('spikeball')
            ? 'spikeball'
            : 'chaser';
          add({
            type: enemyType,
            x: snap16(bx + blockW - 56),
            y: curY - (enemyType === 'turret' ? 34 : 32),
            width: enemyType === 'turret' ? 32 : enemyType === 'spikeball' ? 32 : 30,
            height: enemyType === 'turret' ? 34 : enemyType === 'spikeball' ? 32 : 30,
            chaseSpeed: intent.difficulty === 'Insane' ? 3.2 : 2.3,
          });
        }
        if (customObjects.length > 0) {
          const obj = customObjects[(s - 1) % customObjects.length];
          add({
            type: obj.id,
            x: snap16(bx + 64),
            y: curY - (obj.height || 36),
            width: obj.width || 36,
            height: obj.height || 36,
          });
        }
      }

      // Custom selected addons
      if (selectedAddons.length > 0 && s <= selectedAddons.length) {
        const addon = selectedAddons[s - 1];
        const aEl = (addon.elements || [])[0];
        if (aEl) {
          add({
            type: aEl.id,
            x: snap16(bx + 32),
            y: curY - (aEl.defaultH || 36),
            width: aEl.defaultW || 36,
            height: aEl.defaultH || 36,
          });
        }
      }

      decorateSurface(bx, curY, blockW, s);
      curX += dir * blockW;
    }

    // Goal Pad (with Boss if requested!)
    curX += dir * gapBase;
    const goalW = intent.mechanics.has('boss') ? 352 : 288;
    const goalBx = dir === 1 ? curX : curX - goalW;
    add({ type: mat.topType, x: goalBx, y: curY, width: goalW, height: 160 });
    if (intent.mechanics.has('boss') && !intent.wantsNoEnemies) {
      add({ type: 'boss', x: snap16(goalBx + 96), y: curY - 56, width: 56, height: 56, bossHp: 120, chaseSpeed: 2.2 });
    }
    add({
      type: intent.gameMode === 'coin_hunt' ? 'coinvault' : 'flag',
      x: dir === 1 ? goalBx + goalW - 80 : goalBx + 32,
      y: curY - (intent.gameMode === 'coin_hunt' ? 64 : 80),
      width: intent.gameMode === 'coin_hunt' ? 48 : 40,
      height: intent.gameMode === 'coin_hunt' ? 64 : 80,
    });
  }

  const title = buildTitleFromPrompt(prompt, intent, model);
  const description = stripEmojisLocal(
    `Built by Cubio.ai (${model.stats.modelName}) trained on ${model.stats.totalMapsCount} maps, ${model.stats.usersAnalyzedCount} users, and local storage.`
  ).slice(0, 210);

  return {
    title,
    description,
    theme: customTheme?.name || intent.theme,
    ...(customTheme ? { customTheme } : {}),
    ...(customColors.length > 0 ? { customColors } : {}),
    difficulty: intent.difficulty,
    gameMode: intent.gameMode,
    ...(intent.gameMode === 'speed_trial' ? { timeLimitSec: 50 } : {}),
    elements,
    ...(customObjects.length > 0 ? { customObjects } : {}),
  };
}

export function generateInHousePlugin(prompt: string, model: TrainedCorpusModel): {
  pluginTitle: string;
  pluginDescription: string;
  itemName: string;
  itemDescription: string;
  baseBehavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin';
  shapes: Array<{
    id: string;
    kind: string;
    x: number;
    y: number;
    width: number;
    height: number;
    radius: number;
    color: string;
    strokeColor: string;
    strokeWidth: number;
    opacity: number;
    rotation: number;
  }>;
  blocks: any[];
  code?: string;
  useCustomCode: boolean;
} {
  const cleanPrompt = stripEmojisLocal(prompt).trim();
  const lower = cleanPrompt.toLowerCase();

  const words = cleanPrompt
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['make', 'create', 'build', 'plugin', 'item', 'with', 'that', 'when', 'player'].includes(w.toLowerCase()));
  const titleBase =
    words.slice(0, 2).map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') || 'Custom Relic';

  const isEnemy = /\b(enemy|bad guy|boss|monster|guard|patrol|stomp|chase|slime|bot|drone)\b/.test(lower);
  const isSpring = /\b(spring|bounce|jump|launch|geyser|trampoline|orb)\b/.test(lower);
  const isCoin = /\b(coin|gem|crystal|star|treasure|reward|loot|magnet)\b/.test(lower);
  const isShield = /\b(shield|armor|protect|invincib)\b/.test(lower);
  const isGravity = /\b(gravity|float|low g|moon)\b/.test(lower);
  const isKeyAction = /\b(key|press|space|shift|dash|ability|e key|f key)\b/.test(lower);
  const isSolid = /\b(block|platform|wall|bridge|brick|crate)\b/.test(lower);

  let baseBehavior: 'solid' | 'hazard' | 'spring' | 'decor' | 'coin' = 'decor';
  if (isEnemy) baseBehavior = 'hazard';
  else if (isSpring) baseBehavior = 'spring';
  else if (isCoin) baseBehavior = 'coin';
  else if (isSolid) baseBehavior = 'solid';

  const primaryColor = isEnemy
    ? '#ef4444'
    : isSpring
    ? '#38bdf8'
    : isCoin
    ? '#facc15'
    : isShield
    ? '#22d3ee'
    : isGravity
    ? '#a855f7'
    : '#6366f1';

  const stamp = Date.now();
  const shapes = isEnemy
    ? [
        { id: `shp_${stamp}_1`, kind: 'rect', x: 50, y: 54, width: 58, height: 52, radius: 26, color: '#991b1b', strokeColor: '#fca5a5', strokeWidth: 3, opacity: 1, rotation: 0 },
        { id: `shp_${stamp}_2`, kind: 'triangle', x: 28, y: 22, width: 18, height: 18, radius: 10, color: primaryColor, strokeColor: '#ffffff', strokeWidth: 2, opacity: 1, rotation: 0 },
        { id: `shp_${stamp}_3`, kind: 'triangle', x: 72, y: 22, width: 18, height: 18, radius: 10, color: primaryColor, strokeColor: '#ffffff', strokeWidth: 2, opacity: 1, rotation: 0 },
        { id: `shp_${stamp}_4`, kind: 'circle', x: 38, y: 48, width: 14, height: 14, radius: 7, color: '#fef08a', strokeColor: '#0f172a', strokeWidth: 2, opacity: 1, rotation: 0 },
        { id: `shp_${stamp}_5`, kind: 'circle', x: 62, y: 48, width: 14, height: 14, radius: 7, color: '#fef08a', strokeColor: '#0f172a', strokeWidth: 2, opacity: 1, rotation: 0 },
      ]
    : isCoin || isShield || isGravity
    ? [
        { id: `shp_${stamp}_1`, kind: 'ring', x: 50, y: 50, width: 72, height: 72, radius: 36, color: primaryColor, strokeColor: '#ffffff', strokeWidth: 3, opacity: 0.9, rotation: 0 },
        { id: `shp_${stamp}_2`, kind: 'star', x: 50, y: 50, width: 46, height: 46, radius: 23, color: '#fef08a', strokeColor: primaryColor, strokeWidth: 2, opacity: 1, rotation: 0 },
      ]
    : isSolid
    ? [
        { id: `shp_${stamp}_1`, kind: 'rect', x: 50, y: 50, width: 76, height: 76, radius: 38, color: '#334155', strokeColor: primaryColor, strokeWidth: 4, opacity: 1, rotation: 0 },
        { id: `shp_${stamp}_2`, kind: 'star', x: 50, y: 50, width: 32, height: 32, radius: 16, color: primaryColor, strokeColor: '#ffffff', strokeWidth: 2, opacity: 0.95, rotation: 0 },
      ]
    : [
        { id: `shp_${stamp}_1`, kind: 'circle', x: 50, y: 50, width: 68, height: 68, radius: 34, color: primaryColor, strokeColor: '#e0f2fe', strokeWidth: 3, opacity: 1, rotation: 0 },
        { id: `shp_${stamp}_2`, kind: 'triangle', x: 50, y: 46, width: 34, height: 34, radius: 17, color: '#fef08a', strokeColor: '#ffffff', strokeWidth: 2, opacity: 1, rotation: 0 },
      ];

  const blocks: any[] = [];
  let code = '';
  let useCustomCode = false;

  if (isEnemy) {
    useCustomCode = true;
    blocks.push({
      type: 'on_tick',
      children: [
        { type: 'chase_player', speed: 2.2 },
        {
          type: 'if_then_else',
          condition: 'player_falling',
          children: [{ type: 'spawn_particles', color: '#fef08a', amount: 12 }],
          elseChildren: [{ type: 'spawn_particles', color: primaryColor, amount: 4 }],
        },
      ],
    });
    code = [
      'function onTick(api) {',
      '  if (!api.isVisible()) return;',
      '  if (api.distanceToPlayer() < 320) {',
      '    api.chasePlayer(2.2);',
      '  } else {',
      "    api.oscillate('horizontal', 80, 1.8);",
      '  }',
      '  if (api.touchingPlayer()) {',
      '    if (api.stompCheck()) {',
      '      api.bouncePlayer(-13);',
      '      api.giveCoin(2);',
      "      api.spawnParticles('#fef08a', 16);",
      "      api.playSound('coin');",
      '      api.hideItem();',
      '    } else {',
      '      api.hurtPlayer();',
      '    }',
      '  }',
      '}',
    ].join('\n');
  } else if (isKeyAction) {
    const keyCode = /\bspace\b/.test(lower)
      ? 'Space'
      : /\bshift\b/.test(lower)
      ? 'ShiftLeft'
      : /\bf\b/.test(lower)
      ? 'KeyF'
      : 'KeyE';
    blocks.push({
      type: 'on_tick',
      children: [
        {
          type: 'if_key_pressed',
          keyCode,
          children: [
            {
              type: 'if_then',
              condition: 'player_near',
              conditionValue: 180,
              children: [
                { type: 'launch_player', vx: 6, vy: -14 },
                { type: 'spawn_particles', color: primaryColor, amount: 14 },
                { type: 'play_sound', soundName: 'spring' },
              ],
            },
          ],
        },
      ],
    });
  } else if (isShield) {
    blocks.push({
      type: 'on_touch',
      children: [
        { type: 'grant_shield', seconds: 6 },
        { type: 'spawn_particles', color: primaryColor, amount: 16 },
        { type: 'play_sound', soundName: 'checkpoint' },
        { type: 'hide_item' },
      ],
    });
  } else if (isGravity) {
    blocks.push({
      type: 'on_touch',
      children: [
        { type: 'set_gravity', scale: 0.55 },
        { type: 'spawn_particles', color: primaryColor, amount: 14 },
        { type: 'play_sound', soundName: 'spring' },
      ],
    });
  } else if (isCoin) {
    blocks.push({
      type: 'on_touch',
      children: [
        { type: 'give_coin', amount: 3 },
        { type: 'spawn_particles', color: '#facc15', amount: 14 },
        { type: 'play_sound', soundName: 'coin' },
        { type: 'hide_item' },
      ],
    });
  } else {
    blocks.push({
      type: 'on_touch',
      children: [
        { type: 'launch_player', vx: 0, vy: -16 },
        { type: 'spawn_particles', color: primaryColor, amount: 14 },
        { type: 'play_sound', soundName: 'spring' },
      ],
    });
  }

  return {
    pluginTitle: `${titleBase} Plugin`.slice(0, 48),
    pluginDescription: `In-house plugin built from ${model.stats.totalMapsCount} maps & storage data for: ${cleanPrompt}`.slice(0, 180),
    itemName: titleBase.slice(0, 32),
    itemDescription: cleanPrompt.slice(0, 140),
    baseBehavior,
    shapes,
    blocks,
    ...(code ? { code, useCustomCode } : { useCustomCode: false }),
  };
}
